import { randomBytes } from 'node:crypto';
import type express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AcademicClassRecord,
  AiGeneratedQuestionDraft,
  CmsExamScheduleItem,
  CmsStore,
  LearningProgressStore,
  PortalAccountPublic,
  PortalRole,
  StudentLearningProgress,
} from '../src/types/platform';
import {
  buildSafeResultsCsvExport,
  filterCmsForPublic,
  parseAndValidateImportBundle,
  sanitizeCmsStoreInput,
} from './cmsValidation';
import {
  appendRbacAuditLog,
  canTeacherManageSchedule,
  getDeveloperAdminEmail,
  getParentAuthorizedStudentIds,
  getTeacherAuthorizedClassRecords,
  getTeacherAuthorizedStudentIds,
  hashPasscode,
  makeUniqueJoinCode,
  type PortalAccountInternal,
  readRbacStore,
  resolvePortalAccountFromRequest,
  signPortalSessionToken,
  timingSafeEqualStr,
  toPublicAccount,
  verifyFirebaseTokenIdentity,
  verifyPasscode,
  writeRbacStore,
} from './rbac';
import {
  addDeletedUsernameTombstone,
  DEVELOPER_STUDENT_ID,
  DEVELOPER_USERNAME_KEY,
  getUsernameKey,
  isDeveloperStudent,
  makeCanonicalStudentId,
  makeResultDedupSignature,
  readDeletedUsernames,
  syncStudentsAndResultsByUsername,
  type Avatar3DRecord,
  type QuizResultPayload,
  type StudentProfileRecord,
} from './usernameSync';

export interface PortalParentConfig {
  parentName: string;
  targetScore: number;
  encouragementNote: string;
  enforceSchedule: boolean;
}

export interface PortalRoutesDeps {
  rootDir: string;
  readStudents: () => StudentProfileRecord[];
  writeStudents: (items: StudentProfileRecord[]) => void;
  readResults: () => QuizResultPayload[];
  writeResults: (items: QuizResultPayload[]) => void;
  readConfig: () => PortalParentConfig;
  writeConfig: (next: PortalParentConfig) => void;
  readCmsStore: () => CmsStore;
  writeCmsStore: (next: CmsStore) => void;
  readLearningStore: () => LearningProgressStore;
  writeLearningStore: (next: LearningProgressStore) => void;
  stripSecretStudentFields: (
    stu: StudentProfileRecord,
  ) => Omit<StudentProfileRecord, 'lockToken'> & { isDeveloper?: boolean };
  generateLockToken: () => string;
  normalizeStudentName: (raw: string) => string;
  makeStudentSlug: (name: string) => string;
  getPublicStudents: (items: StudentProfileRecord[]) => StudentProfileRecord[];
  getPublicResults: (items: QuizResultPayload[]) => QuizResultPayload[];
  resolveAvatar3d: (name: string, partial?: Partial<Avatar3DRecord> | null) => Avatar3DRecord;
  minBadgesDefault: number;
  maxCoinsDefault: number;
}

export function registerPortalRoutes(app: express.Express, deps: PortalRoutesDeps) {
  const {
    rootDir,
    readStudents,
    writeStudents,
    readResults,
    writeResults,
    readConfig,
    writeConfig,
    readCmsStore,
    writeCmsStore,
    readLearningStore,
    writeLearningStore,
    stripSecretStudentFields,
    generateLockToken,
    normalizeStudentName,
    makeStudentSlug,
    getPublicStudents,
    getPublicResults,
    resolveAvatar3d,
    minBadgesDefault,
    maxCoinsDefault,
  } = deps;

  async function requireRoles(
    req: express.Request,
    res: express.Response,
    allowedRoles: PortalRole[],
  ): Promise<PortalAccountPublic | null> {
    const account = await resolvePortalAccountFromRequest(req, rootDir, readStudents());
    if (!account) {
      res.status(401).json({
        error: 'Autentikasi Portal diperlukan. Silakan masuk terlebih dahulu.',
      });
      return null;
    }
    if (!allowedRoles.includes(account.role)) {
      res.status(403).json({
        error: `Peran "${account.role}" tidak memiliki izin mengakses fitur ini.`,
      });
      return null;
    }
    return account;
  }

  // ==================== 1. AUTH & SETUP ====================

  app.get('/api/portal/auth/status', (_req, res) => {
    const students = readStudents();
    const store = readRbacStore(rootDir, students);
    const activeAccounts = store.accounts.filter((a) => a.active !== false);
    const hasAdmin = activeAccounts.some((a) => a.role === 'admin');
    res.json({
      initialized: activeAccounts.length > 0,
      hasAdmin,
      accountCount: activeAccounts.length,
      classCount: store.classes.length,
    });
  });

  app.post('/api/portal/auth/setup', async (req, res) => {
    const students = readStudents();
    const store = readRbacStore(rootDir, students);
    const hasAdmin = store.accounts.some((a) => a.active !== false && a.role === 'admin');

    // If Admin already exists, require either an authenticated Admin session or env setup secret
    if (hasAdmin) {
      const currentAdmin = await resolvePortalAccountFromRequest(req, rootDir, students);
      const envCode = process.env.PORTAL_ADMIN_PASSCODE?.trim() || process.env.DEVELOPER_ACCESS_CODE?.trim() || '';
      const candidateSecret = typeof req.body?.adminAccessCode === 'string' ? req.body.adminAccessCode.trim() : '';
      const authorizedByAdmin = currentAdmin?.role === 'admin';
      const authorizedByEnvCode = Boolean(
        envCode && candidateSecret && timingSafeEqualStr(envCode, candidateSecret),
      );
      if (!authorizedByAdmin && !authorizedByEnvCode) {
        res.status(403).json({
          error: 'Akun Admin sudah aktif. Masuk sebagai Admin terlebih dahulu untuk membuat akun baru.',
        });
        return;
      }
    }

    const username = String(req.body?.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const displayName = String(req.body?.displayName || '').trim().slice(0, 80);
    const passcode = String(req.body?.passcode || '');
    const email = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : undefined;

    if (username.length < 3) {
      res.status(400).json({ error: 'Username minimal 3 karakter (huruf/angka/titik/garis).' });
      return;
    }
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Kata sandi/kode akses minimal 6 karakter.' });
      return;
    }
    if (store.accounts.some((a) => a.username === username)) {
      res.status(409).json({ error: `Username "${username}" sudah terdaftar.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPasscode(passcode);
    const newAdmin: PortalAccountInternal = {
      id: `acc-admin-${Date.now()}-${randomBytes(3).toString('hex')}`,
      username,
      displayName: displayName || 'Admin Studio PintarVerse',
      role: 'admin',
      ...(email ? { email } : {}),
      passcodeHash: hash,
      passcodeSalt: salt,
      linkedStudentIds: [],
      assignedClassIds: store.classes.map((c) => c.id),
      assignedSubjectIds: [],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextStore = appendRbacAuditLog(
      {
        ...store,
        accounts: [...store.accounts, newAdmin],
      },
      toPublicAccount(newAdmin),
      'portal.setup_admin',
      `Akun Admin "${newAdmin.username}" diinisialisasi.`,
    );
    writeRbacStore(rootDir, nextStore);

    const pub = toPublicAccount(newAdmin);
    const session = signPortalSessionToken(rootDir, pub);
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      account: pub,
    });
  });

  app.post('/api/portal/auth/login', (req, res) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const passcode = String(req.body?.passcode || '');
    if (!username || !passcode) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const store = readRbacStore(rootDir, readStudents());
    const account = store.accounts.find((a) => a.username === username);
    if (!account || account.active === false) {
      res.status(401).json({ error: 'Username tidak ditemukan atau akun dinonaktifkan.' });
      return;
    }

    if (!verifyPasscode(passcode, account.passcodeSalt, account.passcodeHash)) {
      res.status(401).json({ error: 'Kata sandi salah.' });
      return;
    }

    const pub = toPublicAccount(account);
    const session = signPortalSessionToken(rootDir, pub);
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      account: pub,
    });
  });

  app.post('/api/portal/auth/firebase', async (req, res) => {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const idToken = bearer || String(req.body?.idToken || '').trim();
    if (!idToken) {
      res.status(400).json({ error: 'Token Google Firebase diperlukan.' });
      return;
    }

    const identity = await verifyFirebaseTokenIdentity(idToken, rootDir);
    if (!identity) {
      res.status(401).json({ error: 'Token Google tidak valid atau email belum terverifikasi.' });
      return;
    }

    const students = readStudents();
    const store = readRbacStore(rootDir, students);

    if (identity.email === getDeveloperAdminEmail()) {
      const virtualAdmin: PortalAccountPublic = {
        id: 'firebase-admin',
        username: 'admin-google',
        displayName: identity.displayName || 'Admin Utama',
        role: 'admin',
        email: identity.email,
        linkedStudentIds: [],
        assignedClassIds: store.classes.map((c) => c.id),
        assignedSubjectIds: [],
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      res.json({
        ok: true,
        authProvider: 'google',
        token: idToken,
        expiresAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
        account: virtualAdmin,
      });
      return;
    }

    const matched = store.accounts.find(
      (a) => a.active !== false && a.email && a.email.trim().toLowerCase() === identity.email,
    );
    if (!matched) {
      res.status(403).json({
        error: `Email ${identity.email} belum terdaftar pada akun Orang Tua, Guru, atau Admin di Portal ini.`,
      });
      return;
    }

    const pub = toPublicAccount(matched);
    res.json({
      ok: true,
      authProvider: 'google',
      token: idToken,
      expiresAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
      account: pub,
    });
  });

  app.get('/api/portal/auth/me', async (req, res) => {
    const account = await resolvePortalAccountFromRequest(req, rootDir, readStudents());
    if (!account) {
      res.status(401).json({ error: 'Sesi Portal tidak valid atau sudah berakhir.' });
      return;
    }
    res.json({ ok: true, account });
  });

  app.post('/api/portal/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // ==================== 2. PARENT PORTAL (STRICT LINKED CHILDREN) ====================

  app.get('/api/portal/parent/overview', async (req, res) => {
    const account = await requireRoles(req, res, ['parent', 'admin']);
    if (!account) return;

    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents);
    const allowedIds = getParentAuthorizedStudentIds(account, publicStudents);

    const scopedStudents = publicStudents
      .filter((s) => allowedIds.has(s.id))
      .map(stripSecretStudentFields);

    const scopedResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return allowedIds.has(sid);
    });

    const fullLearning = readLearningStore();
    const scopedLearning: Record<string, StudentLearningProgress> = {};
    for (const [sid, prog] of Object.entries(fullLearning.byStudentId)) {
      if (sid !== DEVELOPER_STUDENT_ID && allowedIds.has(sid)) {
        scopedLearning[sid] = prog;
      }
    }

    const publicCms = filterCmsForPublic(readCmsStore());
    const rbac = readRbacStore(rootDir, allStudents);
    const relevantClasses =
      account.role === 'admin'
        ? rbac.classes
        : rbac.classes.filter((c) => c.studentIds.some((sid) => allowedIds.has(sid)));

    res.json({
      ok: true,
      account,
      students: scopedStudents,
      results: scopedResults,
      learningByStudentId: scopedLearning,
      config: readConfig(),
      publishedSchedules: publicCms.examSchedules,
      publishedChapters: publicCms.chapters,
      publishedSubjects: publicCms.subjects,
      classes: relevantClasses,
    });
  });

  app.get('/api/portal/parent/students/:id', async (req, res) => {
    const account = await requireRoles(req, res, ['parent', 'admin']);
    if (!account) return;

    const studentId = String(req.params.id || '').trim();
    const publicStudents = getPublicStudents(readStudents());
    const allowedIds = getParentAuthorizedStudentIds(account, publicStudents);

    if (!allowedIds.has(studentId)) {
      res.status(403).json({
        error: 'Anda tidak memiliki izin mengakses laporan anak ini.',
      });
      return;
    }

    const stu = publicStudents.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    const stuKey = getUsernameKey(stu.name);
    const stuResults = getPublicResults(readResults()).filter(
      (r) => r.studentId === stu.id || getUsernameKey(r.studentName) === stuKey,
    );
    const learning = readLearningStore().byStudentId[stu.id] || {
      gradeLevel: stu.gradeId || 'sd-4',
      completedTopics: [],
      claimedQuests: {},
      updatedAt: new Date().toISOString(),
    };

    res.json({
      ok: true,
      student: stripSecretStudentFields(stu),
      results: stuResults,
      learning,
      config: readConfig(),
    });
  });

  app.put('/api/portal/parent/config', async (req, res) => {
    const account = await requireRoles(req, res, ['parent', 'admin']);
    if (!account) return;

    const current = readConfig();
    const parentName =
      typeof req.body?.parentName === 'string' && req.body.parentName.trim()
        ? req.body.parentName.trim().slice(0, 60)
        : current.parentName;
    const rawTarget = Number(req.body?.targetScore);
    const targetScore =
      !Number.isNaN(rawTarget) && rawTarget >= 50 && rawTarget <= 100
        ? Math.round(rawTarget)
        : current.targetScore;
    const encouragementNote =
      typeof req.body?.encouragementNote === 'string'
        ? req.body.encouragementNote.trim().slice(0, 200)
        : current.encouragementNote;
    const enforceSchedule =
      typeof req.body?.enforceSchedule === 'boolean'
        ? req.body.enforceSchedule
        : current.enforceSchedule;

    const updated: PortalParentConfig = {
      parentName,
      targetScore,
      encouragementNote,
      enforceSchedule,
    };
    writeConfig(updated);
    res.json({ ok: true, config: updated });
  });

  app.get('/api/portal/parent/export', async (req, res) => {
    const account = await requireRoles(req, res, ['parent', 'admin']);
    if (!account) return;

    const format = String(req.query.format || 'csv').toLowerCase() === 'json' ? 'json' : 'csv';
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId.trim() : '';

    const publicStudents = getPublicStudents(readStudents());
    const allowedIds = getParentAuthorizedStudentIds(account, publicStudents);

    if (studentId && !allowedIds.has(studentId)) {
      res.status(403).json({ error: 'Tidak memiliki izin mengekspor laporan anak ini.' });
      return;
    }

    const targetIds = studentId ? new Set([studentId]) : allowedIds;
    const scopedStudents = publicStudents
      .filter((s) => targetIds.has(s.id))
      .map(stripSecretStudentFields);
    const scopedResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return targetIds.has(sid);
    });

    if (format === 'json') {
      res.json({
        exportedAt: new Date().toISOString(),
        scope: 'parent',
        students: scopedStudents,
        results: scopedResults,
      });
      return;
    }

    const csv = buildSafeResultsCsvExport(scopedResults);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-orang-tua-pintarverse.csv"');
    res.send(csv);
  });

  // ==================== 3. TEACHER PORTAL (STRICT ASSIGNED CLASSES) ====================

  app.get('/api/portal/teacher/overview', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents);
    const rbac = readRbacStore(rootDir, allStudents);

    const allowedClasses = getTeacherAuthorizedClassRecords(account, rbac);
    const allowedStudentIds = getTeacherAuthorizedStudentIds(account, rbac, publicStudents);

    const scopedStudents = publicStudents
      .filter((s) => allowedStudentIds.has(s.id))
      .map(stripSecretStudentFields);

    const scopedResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return allowedStudentIds.has(sid);
    });

    const fullLearning = readLearningStore();
    const scopedLearning: Record<string, StudentLearningProgress> = {};
    for (const [sid, prog] of Object.entries(fullLearning.byStudentId)) {
      if (sid !== DEVELOPER_STUDENT_ID && allowedStudentIds.has(sid)) {
        scopedLearning[sid] = prog;
      }
    }

    const cms = readCmsStore();
    const allowedClassIdSet = new Set(allowedClasses.map((c) => c.id));
    const allowedGradeSet = new Set(allowedClasses.map((c) => c.gradeId));
    const scopedPackages =
      account.role === 'admin'
        ? cms.examSchedules
        : cms.examSchedules.filter((pkg) => {
            if (Array.isArray(pkg.targetClassIds) && pkg.targetClassIds.length > 0) {
              return pkg.targetClassIds.some((cid) => allowedClassIdSet.has(cid));
            }
            return pkg.status === 'published' && allowedGradeSet.has(pkg.gradeId);
          });

    // Aggregate weak topics across assigned students
    const weakCountMap = new Map<string, { topic: string; subjectTitle: string; count: number }>();
    for (const r of scopedResults) {
      for (const wt of r.weakTopics || []) {
        const clean = String(wt || '').trim();
        if (!clean) continue;
        const key = `${r.subjectId}::${clean.toLowerCase()}`;
        const prev = weakCountMap.get(key);
        if (prev) prev.count += 1;
        else weakCountMap.set(key, { topic: clean, subjectTitle: r.subjectTitle, count: 1 });
      }
    }
    const weakTopicsSummary = Array.from(weakCountMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    res.json({
      ok: true,
      account,
      classes: allowedClasses,
      students: scopedStudents,
      results: scopedResults,
      learningByStudentId: scopedLearning,
      packages: scopedPackages,
      publishedChapters: filterCmsForPublic(cms).chapters,
      publishedSubjects: filterCmsForPublic(cms).subjects,
      weakTopicsSummary,
      config: readConfig(),
      readOnlyEconomyNotice:
        'Guru hanya dapat memantau progres belajar dan mengelola paket latihan kelas; XP, koin, dan item hadiah siswa tidak dapat dimodifikasi.',
    });
  });

  app.get('/api/portal/teacher/classes/:classId', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const classId = String(req.params.classId || '').trim();
    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents);
    const rbac = readRbacStore(rootDir, allStudents);
    const allowedClasses = getTeacherAuthorizedClassRecords(account, rbac);
    const targetClass = allowedClasses.find((c) => c.id === classId);

    if (!targetClass) {
      res.status(403).json({
        error: 'Anda tidak memiliki akses ke kelas ini.',
      });
      return;
    }

    const memberSet = new Set(targetClass.studentIds);
    const classStudents = publicStudents
      .filter((s) => memberSet.has(s.id))
      .map(stripSecretStudentFields);
    const classResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return memberSet.has(sid);
    });

    res.json({
      ok: true,
      classInfo: targetClass,
      students: classStudents,
      results: classResults,
    });
  });

  app.get('/api/portal/teacher/students/:id', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const studentId = String(req.params.id || '').trim();
    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents);
    const rbac = readRbacStore(rootDir, allStudents);
    const allowedIds = getTeacherAuthorizedStudentIds(account, rbac, publicStudents);

    if (!allowedIds.has(studentId)) {
      res.status(403).json({
        error: 'Siswa ini tidak berada dalam kelas yang Anda ampu.',
      });
      return;
    }

    const stu = publicStudents.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const stuKey = getUsernameKey(stu.name);
    const stuResults = getPublicResults(readResults()).filter(
      (r) => r.studentId === stu.id || getUsernameKey(r.studentName) === stuKey,
    );
    const learning = readLearningStore().byStudentId[stu.id] || null;

    res.json({
      ok: true,
      student: stripSecretStudentFields(stu),
      results: stuResults,
      learning,
    });
  });

  app.post('/api/portal/teacher/packages', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const allStudents = readStudents();
    const rbac = readRbacStore(rootDir, allStudents);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const allowedClasses = getTeacherAuthorizedClassRecords(account, rbac);

    const requestedTargetClasses = Array.isArray(body.targetClassIds)
      ? body.targetClassIds.map((c) => String(c || '').trim()).filter(Boolean)
      : account.role === 'teacher' && allowedClasses.length === 1
        ? [allowedClasses[0].id]
        : [];

    const candidate: Partial<CmsExamScheduleItem> = {
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `pkg-${Date.now()}`,
      title: String(body.title || '').trim(),
      gradeId: String(body.gradeId || allowedClasses[0]?.gradeId || 'sd-4').trim(),
      subjectId: String(body.subjectId || 'matematika').trim(),
      examDate: String(body.examDate || new Date().toISOString().slice(0, 10)).trim(),
      startsAtWib: typeof body.startsAtWib === 'string' ? body.startsAtWib : undefined,
      endsAtWib: typeof body.endsAtWib === 'string' ? body.endsAtWib : undefined,
      mode: (['practice', 'challenge', 'exam'].includes(String(body.mode || 'practice'))
        ? String(body.mode)
        : 'practice') as CmsExamScheduleItem['mode'],
      durationMinutes: Math.max(5, Math.min(180, Math.round(Number(body.durationMinutes) || 20))),
      questionCount: Math.max(3, Math.min(100, Math.round(Number(body.questionCount) || 15))),
      maxAttempts: Math.max(1, Math.min(20, Math.round(Number(body.maxAttempts) || 3))),
      showExplanationAfter: typeof body.showExplanationAfter === 'boolean' ? body.showExplanationAfter : true,
      targetClassIds: requestedTargetClasses,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 300) : undefined,
      createdByRole: account.role === 'teacher' ? 'teacher' : 'admin',
      createdByAccountId: account.id,
      status: body.status === 'published' ? 'published' : body.status === 'archived' ? 'archived' : 'draft',
    };

    if (!candidate.title) {
      res.status(400).json({ error: 'Judul paket/tugas kelas wajib diisi.' });
      return;
    }
    if (!canTeacherManageSchedule(account, candidate, rbac)) {
      res.status(403).json({
        error: 'Anda hanya dapat membuat paket latihan/ujian untuk kelas dan mata pelajaran yang Anda ampu.',
      });
      return;
    }

    const prevCms = readCmsStore();
    const existingIds = new Set((prevCms.examSchedules || []).map((e) => e.id));
    let resolvedId = candidate.id || `pkg-${Date.now()}-${randomBytes(3).toString('hex')}`;
    if (existingIds.has(resolvedId)) {
      resolvedId = `pkg-${Date.now()}-${randomBytes(3).toString('hex')}`;
    }
    candidate.id = resolvedId;
    if (Array.isArray(body.questionIds)) {
      candidate.questionIds = body.questionIds.map((q) => String(q || '').trim()).filter(Boolean);
    }

    const sanitized = sanitizeCmsStoreInput(
      {
        ...prevCms,
        examSchedules: [...(prevCms.examSchedules || []), candidate],
      } as unknown as Record<string, unknown>,
      prevCms,
      account.displayName,
      { minBadgesDefault, maxCoinsDefault },
    );

    if (!sanitized.ok) {
      res.status(400).json({ error: sanitized.error });
      return;
    }

    writeCmsStore(sanitized.cms);
    const saved = sanitized.cms.examSchedules.find((e) => e.id === candidate.id) || candidate;
    res.json({ ok: true, package: saved });
  });

  app.patch('/api/portal/teacher/packages/:id', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const pkgId = String(req.params.id || '').trim();
    const prevCms = readCmsStore();
    const idx = (prevCms.examSchedules || []).findIndex((e) => e.id === pkgId);
    if (idx === -1) {
      res.status(404).json({ error: 'Paket latihan/ujian tidak ditemukan.' });
      return;
    }

    const existing = prevCms.examSchedules[idx];
    const rbac = readRbacStore(rootDir, readStudents());
    if (!canTeacherManageSchedule(account, existing, rbac)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah paket kelas ini.' });
      return;
    }

    const patch = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const merged: CmsExamScheduleItem = {
      ...existing,
      ...(typeof patch.title === 'string' && patch.title.trim() ? { title: patch.title.trim() } : {}),
      ...(typeof patch.subjectId === 'string' && patch.subjectId.trim()
        ? { subjectId: patch.subjectId.trim() }
        : {}),
      ...(typeof patch.gradeId === 'string' && patch.gradeId.trim()
        ? { gradeId: patch.gradeId.trim() }
        : {}),
      ...(patch.mode === 'practice' || patch.mode === 'challenge' || patch.mode === 'exam'
        ? { mode: patch.mode }
        : {}),
      ...(typeof patch.examDate === 'string' ? { examDate: patch.examDate.trim() } : {}),
      ...(typeof patch.startsAtWib === 'string' ? { startsAtWib: patch.startsAtWib.trim() } : {}),
      ...(typeof patch.endsAtWib === 'string' ? { endsAtWib: patch.endsAtWib.trim() } : {}),
      ...(typeof patch.durationMinutes === 'number'
        ? { durationMinutes: Math.max(5, Math.min(180, Math.round(patch.durationMinutes))) }
        : {}),
      ...(typeof patch.questionCount === 'number'
        ? { questionCount: Math.max(3, Math.min(100, Math.round(patch.questionCount))) }
        : {}),
      ...(typeof patch.maxAttempts === 'number'
        ? { maxAttempts: Math.max(1, Math.min(20, Math.round(patch.maxAttempts))) }
        : {}),
      ...(typeof patch.showExplanationAfter === 'boolean'
        ? { showExplanationAfter: patch.showExplanationAfter }
        : {}),
      ...(typeof patch.notes === 'string' ? { notes: patch.notes.slice(0, 300) } : {}),
      ...(Array.isArray(patch.targetClassIds)
        ? { targetClassIds: patch.targetClassIds.map((c) => String(c || '').trim()).filter(Boolean) }
        : {}),
      ...(Array.isArray(patch.questionIds)
        ? { questionIds: patch.questionIds.map((q) => String(q || '').trim()).filter(Boolean) }
        : {}),
      ...(patch.status === 'published' || patch.status === 'draft' || patch.status === 'archived'
        ? { status: patch.status }
        : {}),
    };

    if (!canTeacherManageSchedule(account, merged, rbac)) {
      res.status(403).json({ error: 'Perubahan melampaui cakupan kelas/mapel yang diampu.' });
      return;
    }

    const nextSchedules = [...prevCms.examSchedules];
    nextSchedules[idx] = merged;
    const sanitized = sanitizeCmsStoreInput(
      { ...prevCms, examSchedules: nextSchedules } as unknown as Record<string, unknown>,
      prevCms,
      account.displayName,
      { minBadgesDefault, maxCoinsDefault },
    );
    if (!sanitized.ok) {
      res.status(400).json({ error: sanitized.error });
      return;
    }

    writeCmsStore(sanitized.cms);
    res.json({
      ok: true,
      package: sanitized.cms.examSchedules.find((e) => e.id === pkgId) || merged,
    });
  });

  app.delete('/api/portal/teacher/packages/:id', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const pkgId = String(req.params.id || '').trim();
    const prevCms = readCmsStore();
    const existing = (prevCms.examSchedules || []).find((e) => e.id === pkgId);
    if (!existing) {
      res.status(404).json({ error: 'Paket latihan/ujian tidak ditemukan.' });
      return;
    }

    const rbac = readRbacStore(rootDir, readStudents());
    if (!canTeacherManageSchedule(account, existing, rbac)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus paket kelas ini.' });
      return;
    }

    const nextSchedules = prevCms.examSchedules.filter((e) => e.id !== pkgId);
    const sanitized = sanitizeCmsStoreInput(
      { ...prevCms, examSchedules: nextSchedules } as unknown as Record<string, unknown>,
      prevCms,
      account.displayName,
      { minBadgesDefault, maxCoinsDefault },
    );
    if (!sanitized.ok) {
      res.status(400).json({ error: sanitized.error });
      return;
    }

    writeCmsStore(sanitized.cms);
    res.json({ ok: true, deletedId: pkgId });
  });

  // Explicit guard against teacher modifying XP/coins/rewards/items
  app.post('/api/portal/teacher/students/:id/mutate-economy', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;
    res.status(403).json({
      error: 'Akses ditolak: Guru tidak diizinkan memodifikasi XP, koin, atau item hadiah siswa.',
    });
  });

  app.get('/api/portal/teacher/export', async (req, res) => {
    const account = await requireRoles(req, res, ['teacher', 'admin']);
    if (!account) return;

    const format = String(req.query.format || 'csv').toLowerCase() === 'json' ? 'json' : 'csv';
    const classId = typeof req.query.classId === 'string' ? req.query.classId.trim() : '';

    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents);
    const rbac = readRbacStore(rootDir, allStudents);
    const allowedClasses = getTeacherAuthorizedClassRecords(account, rbac);

    let targetStudentIds: Set<string>;
    if (classId) {
      const targetClass = allowedClasses.find((c) => c.id === classId);
      if (!targetClass) {
        res.status(403).json({ error: 'Tidak memiliki izin mengekspor laporan kelas ini.' });
        return;
      }
      targetStudentIds = new Set(targetClass.studentIds);
    } else {
      targetStudentIds = getTeacherAuthorizedStudentIds(account, rbac, publicStudents);
    }

    const scopedStudents = publicStudents
      .filter((s) => targetStudentIds.has(s.id))
      .map(stripSecretStudentFields);
    const scopedResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return targetStudentIds.has(sid);
    });

    if (format === 'json') {
      res.json({
        exportedAt: new Date().toISOString(),
        scope: classId ? `class:${classId}` : 'teacher_assigned_classes',
        students: scopedStudents,
        results: scopedResults,
      });
      return;
    }

    const csv = buildSafeResultsCsvExport(scopedResults);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-kelas-guru-pintarverse.csv"');
    res.send(csv);
  });

  // ==================== 4. ADMIN CONTENT STUDIO, RBAC & IMPORT/EXPORT ====================

  app.get('/api/portal/admin/cms', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const allStudents = readStudents();
    const rbac = readRbacStore(rootDir, allStudents);
    res.json({
      ok: true,
      cms: readCmsStore(),
      classes: rbac.classes,
      studentCount: getPublicStudents(allStudents).length,
    });
  });

  app.put('/api/portal/admin/cms', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const prev = readCmsStore();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const sanitized = sanitizeCmsStoreInput(body, prev, account.displayName, {
      minBadgesDefault,
      maxCoinsDefault,
    });
    if (!sanitized.ok) {
      res.status(400).json({ error: sanitized.error });
      return;
    }

    writeCmsStore(sanitized.cms);
    const rbac = readRbacStore(rootDir);
    const nextRbac = appendRbacAuditLog(
      rbac,
      account,
      'admin.cms_save',
      `Menyimpan Studio Konten v${sanitized.cms.version} (${sanitized.cms.chapters.length} materi, ${sanitized.cms.questions.length} soal, ${sanitized.cms.examSchedules.length} paket).`,
    );
    writeRbacStore(rootDir, nextRbac);

    res.json({ ok: true, cms: sanitized.cms });
  });

  app.post('/api/portal/admin/import/preview', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const format = String(req.body?.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';
    const contentText = typeof req.body?.contentText === 'string' ? req.body.contentText : '';
    const parsed = parseAndValidateImportBundle({
      format,
      contentText,
      existingStudents: getPublicStudents(readStudents()),
      existingResults: getPublicResults(readResults()),
      existingCms: readCmsStore(),
    });

    res.json(parsed.preview);
  });

  app.post('/api/portal/admin/import/apply', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const format = String(req.body?.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';
    const contentText = typeof req.body?.contentText === 'string' ? req.body.contentText : '';
    const confirmOverwrite = req.body?.confirmOverwrite === true;

    const existingStudents = getPublicStudents(readStudents());
    const existingResults = getPublicResults(readResults());
    const existingCms = readCmsStore();

    const parsed = parseAndValidateImportBundle({
      format,
      contentText,
      existingStudents,
      existingResults,
      existingCms,
    });

    if (parsed.preview.errorCount > 0 || !parsed.preview.ok) {
      res.status(400).json({
        error: 'Data impor masih memiliki error validasi. Perbaiki terlebih dahulu.',
        preview: parsed.preview,
      });
      return;
    }

    if (parsed.preview.requiresOverwriteConfirmation && !confirmOverwrite) {
      res.status(409).json({
        error: 'Ditemukan data duplikat/timpaan. Centang konfirmasi overwrite terlebih dahulu.',
        requiresOverwriteConfirmation: true,
        preview: parsed.preview,
      });
      return;
    }

    const rbac = readRbacStore(rootDir);

    if (parsed.preview.detectedKind === 'cms_json' && parsed.cmsPayload) {
      const mergedBody: Record<string, unknown> = {
        ...existingCms,
        ...parsed.cmsPayload,
        chapters: Array.isArray(parsed.cmsPayload.chapters)
          ? [
              ...existingCms.chapters.filter(
                (c) => !parsed.cmsPayload!.chapters!.some((nc) => nc.id === c.id),
              ),
              ...parsed.cmsPayload.chapters,
            ]
          : existingCms.chapters,
        questions: Array.isArray(parsed.cmsPayload.questions)
          ? [
              ...existingCms.questions.filter(
                (q) => !parsed.cmsPayload!.questions!.some((nq) => nq.id === q.id),
              ),
              ...parsed.cmsPayload.questions,
            ]
          : existingCms.questions,
        examSchedules: Array.isArray(parsed.cmsPayload.examSchedules)
          ? [
              ...existingCms.examSchedules.filter(
                (e) => !parsed.cmsPayload!.examSchedules!.some((ne) => ne.id === e.id),
              ),
              ...parsed.cmsPayload.examSchedules,
            ]
          : existingCms.examSchedules,
      };
      const sanitized = sanitizeCmsStoreInput(mergedBody, existingCms, account.displayName, {
        minBadgesDefault,
        maxCoinsDefault,
      });
      if (!sanitized.ok) {
        res.status(400).json({ error: sanitized.error });
        return;
      }
      writeCmsStore(sanitized.cms);
      writeRbacStore(
        rootDir,
        appendRbacAuditLog(
          rbac,
          account,
          'admin.import_cms',
          `Impor CMS JSON diterapkan (${parsed.preview.validCount} item).`,
        ),
      );
      res.json({ ok: true, kind: 'cms_json', cms: sanitized.cms, preview: parsed.preview });
      return;
    }

    if (parsed.preview.detectedKind === 'csv_results' && parsed.csvResults) {
      const allResults = readResults();
      const allStudents = readStudents();
      const existingSigs = new Set(allResults.map((r) => makeResultDedupSignature(r)));
      const nextResults = [...allResults];
      const nextStudents = [...allStudents];
      let inserted = 0;

      for (const r of parsed.csvResults) {
        if (isDeveloperStudent(r)) continue;
        const sig = makeResultDedupSignature(r);
        if (existingSigs.has(sig) && !confirmOverwrite) continue;
        if (!existingSigs.has(sig)) {
          existingSigs.add(sig);
          nextResults.unshift(r);
          inserted++;
        }
        const stuKey = getUsernameKey(r.studentName);
        if (!nextStudents.some((s) => getUsernameKey(s.name) === stuKey)) {
          const cleanName = normalizeStudentName(r.studentName);
          nextStudents.push({
            id: makeStudentSlug(cleanName),
            name: cleanName,
            coins: r.coinsEarned || 40,
            totalCoinsEarned: r.coinsEarned || 40,
            totalXp: r.xpEarned || 0,
            unlockedItems: [],
            equippedAccessory: 'none',
            equippedFrame: 'frame_default',
            avatar3d: resolveAvatar3d(cleanName, null),
            clearedLevels: {},
            gradeId: r.subjectId.startsWith('smp8-') ? 'smp-8' : 'sd-4',
            gradeLocked: true,
            lockToken: generateLockToken(),
            createdAt: r.completedAt,
          });
        }
      }

      writeResults(nextResults);
      writeStudents(nextStudents);
      syncStudentsAndResultsByUsername(rootDir);
      writeRbacStore(
        rootDir,
        appendRbacAuditLog(
          rbac,
          account,
          'admin.import_csv',
          `Impor CSV diterapkan (${inserted} baris baru ditambahkan).`,
        ),
      );
      res.json({
        ok: true,
        kind: 'csv_results',
        inserted,
        preview: parsed.preview,
      });
      return;
    }

    if (parsed.preview.detectedKind === 'backup_json' && parsed.backupPayload) {
      const existingDevStudents = readStudents().filter((s) => isDeveloperStudent(s));
      const existingDevResults = readResults().filter((r) => isDeveloperStudent(r));

      const sanitizedStudents: StudentProfileRecord[] = parsed.backupPayload.students
        .filter((s) => !isDeveloperStudent({ id: String(s.id || ''), name: String(s.name || '') }))
        .map((s) => {
          const cleanName = normalizeStudentName(String(s.name || 'Juara'));
          return {
            id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeStudentSlug(cleanName),
            name: cleanName,
            coins: typeof s.coins === 'number' && Number.isFinite(s.coins) ? Math.max(0, Math.round(s.coins)) : 0,
            totalCoinsEarned:
              typeof s.totalCoinsEarned === 'number' && Number.isFinite(s.totalCoinsEarned)
                ? Math.max(0, Math.round(s.totalCoinsEarned))
                : 0,
            shopDiscountSaved:
              typeof s.shopDiscountSaved === 'number' && Number.isFinite(s.shopDiscountSaved)
                ? Math.max(0, Math.round(s.shopDiscountSaved))
                : 0,
            totalXp: typeof s.totalXp === 'number' && Number.isFinite(s.totalXp) ? Math.max(0, Math.round(s.totalXp)) : 0,
            unlockedItems: Array.isArray(s.unlockedItems) ? s.unlockedItems.map(String) : [],
            equippedAccessory: typeof s.equippedAccessory === 'string' ? s.equippedAccessory : 'none',
            equippedFrame: typeof s.equippedFrame === 'string' ? s.equippedFrame : 'frame_default',
            avatar3d: resolveAvatar3d(cleanName, s.avatar3d as Partial<Avatar3DRecord> | undefined),
            clearedLevels:
              s.clearedLevels && typeof s.clearedLevels === 'object' && !Array.isArray(s.clearedLevels)
                ? (s.clearedLevels as Record<string, string[]>)
                : {},
            achievements: Array.isArray(s.achievements)
              ? Array.from(new Set(s.achievements.map(String).filter(Boolean)))
              : [],
            gradeId:
              typeof s.gradeId === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(s.gradeId)
                ? s.gradeId
                : 'sd-4',
            gradeLocked: typeof s.gradeLocked === 'boolean' ? s.gradeLocked : true,
            lockToken:
              typeof s.lockToken === 'string' && s.lockToken.trim()
                ? s.lockToken.trim()
                : generateLockToken(),
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
          };
        });

      const sanitizedResults = parsed.backupPayload.results.filter(
        (r) => r && !isDeveloperStudent(r),
      );
      writeResults([...existingDevResults, ...sanitizedResults]);
      writeStudents([...existingDevStudents, ...sanitizedStudents]);
      syncStudentsAndResultsByUsername(rootDir);

      writeRbacStore(
        rootDir,
        appendRbacAuditLog(
          rbac,
          account,
          'admin.import_backup',
          `Impor Backup JSON diterapkan (${sanitizedStudents.length} siswa, ${sanitizedResults.length} hasil).`,
        ),
      );
      res.json({
        ok: true,
        kind: 'backup_json',
        restoredStudents: sanitizedStudents.length,
        restoredResults: sanitizedResults.length,
        preview: parsed.preview,
      });
      return;
    }

    res.status(400).json({ error: 'Format data impor tidak didukung.' });
  });

  app.get('/api/portal/admin/export', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const scope = String(req.query.scope || 'all').toLowerCase();
    const format = String(req.query.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';
    const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : '';

    const publicStudents = getPublicStudents(readStudents()).filter(
      (s) => !gradeId || (s.gradeId || 'sd-4') === gradeId,
    );
    const allowedIds = new Set(publicStudents.map((s) => s.id));
    const publicResults = getPublicResults(readResults()).filter((r) => {
      const sid = r.studentId || makeCanonicalStudentId(r.studentName);
      return !gradeId || allowedIds.has(sid);
    });

    if (format === 'csv') {
      const csv = buildSafeResultsCsvExport(publicResults);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ekspor-admin-pintarverse.csv"');
      res.send(csv);
      return;
    }

    if (scope === 'cms') {
      res.json({
        exportedAt: new Date().toISOString(),
        scope: 'cms',
        ...readCmsStore(),
      });
      return;
    }

    const includeTokens = req.query.includeTokens === '1';
    const fullLearning = readLearningStore();
    const publicLearningByStudentId: Record<string, StudentLearningProgress> = {};
    for (const [sid, prog] of Object.entries(fullLearning.byStudentId)) {
      if (sid !== DEVELOPER_STUDENT_ID && allowedIds.has(sid)) {
        publicLearningByStudentId[sid] = prog;
      }
    }

    res.json({
      exportedAt: new Date().toISOString(),
      version: 2,
      scope,
      config: readConfig(),
      students: includeTokens ? publicStudents : publicStudents.map(stripSecretStudentFields),
      results: publicResults,
      learning: { byStudentId: publicLearningByStudentId },
      cms: readCmsStore(),
    });
  });

  // ==================== 5. ADMIN RBAC & CLASS MANAGEMENT ====================

  app.get('/api/portal/admin/rbac', async (req, res) => {
    const account = await requireRoles(req, res, ['admin']);
    if (!account) return;

    const allStudents = readStudents();
    const publicStudents = getPublicStudents(allStudents).map(stripSecretStudentFields);
    const store = readRbacStore(rootDir, allStudents);
    res.json({
      ok: true,
      accounts: store.accounts.map(toPublicAccount),
      classes: store.classes,
      students: publicStudents,
      auditLogs: (store.auditLogs || []).slice(0, 60),
    });
  });

  app.post('/api/portal/admin/accounts', async (req, res) => {
    const adminAccount = await requireRoles(req, res, ['admin']);
    if (!adminAccount) return;

    const roleRaw = String(req.body?.role || 'parent') as PortalRole;
    if (roleRaw !== 'parent' && roleRaw !== 'teacher' && roleRaw !== 'admin') {
      res.status(400).json({ error: 'Peran akun harus parent, teacher, atau admin.' });
      return;
    }

    const username = String(req.body?.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const displayName = String(req.body?.displayName || '').trim().slice(0, 80);
    const passcode = String(req.body?.passcode || '');
    const email = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : undefined;

    if (username.length < 3) {
      res.status(400).json({ error: 'Username minimal 3 karakter.' });
      return;
    }
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const store = readRbacStore(rootDir, readStudents());
    if (store.accounts.some((a) => a.username === username)) {
      res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPasscode(passcode);
    const linkedStudentIds = Array.isArray(req.body?.linkedStudentIds)
      ? req.body.linkedStudentIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : [];
    const assignedClassIds = Array.isArray(req.body?.assignedClassIds)
      ? req.body.assignedClassIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : [];
    const assignedSubjectIds = Array.isArray(req.body?.assignedSubjectIds)
      ? req.body.assignedSubjectIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : [];

    const newAcc: PortalAccountInternal = {
      id: `acc-${roleRaw}-${Date.now()}-${randomBytes(3).toString('hex')}`,
      username,
      displayName: displayName || username,
      role: roleRaw,
      ...(email ? { email } : {}),
      passcodeHash: hash,
      passcodeSalt: salt,
      linkedStudentIds: roleRaw === 'parent' ? linkedStudentIds : [],
      assignedClassIds: roleRaw === 'teacher' ? assignedClassIds : [],
      assignedSubjectIds: roleRaw === 'teacher' ? assignedSubjectIds : [],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextStore = appendRbacAuditLog(
      { ...store, accounts: [...store.accounts, newAcc] },
      adminAccount,
      'admin.account_create',
      `Membuat akun ${roleRaw} "${username}" (${newAcc.displayName}).`,
    );
    writeRbacStore(rootDir, nextStore);

    res.json({
      ok: true,
      account: toPublicAccount(newAcc),
      accounts: nextStore.accounts.map(toPublicAccount),
    });
  });

  app.patch('/api/portal/admin/accounts/:id', async (req, res) => {
    const adminAccount = await requireRoles(req, res, ['admin']);
    if (!adminAccount) return;

    const targetId = String(req.params.id || '').trim();
    const store = readRbacStore(rootDir, readStudents());
    const idx = store.accounts.findIndex((a) => a.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Akun portal tidak ditemukan.' });
      return;
    }

    const existing = store.accounts[idx];
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    let nextHash = existing.passcodeHash;
    let nextSalt = existing.passcodeSalt;
    if (typeof body.passcode === 'string' && body.passcode.length > 0) {
      if (body.passcode.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      const hashed = hashPasscode(body.passcode);
      nextHash = hashed.hash;
      nextSalt = hashed.salt;
    }

    const updated: PortalAccountInternal = {
      ...existing,
      displayName:
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 80)
          : existing.displayName,
      email:
        typeof body.email === 'string'
          ? body.email.trim().toLowerCase() || undefined
          : existing.email,
      linkedStudentIds: Array.isArray(body.linkedStudentIds)
        ? body.linkedStudentIds.map((id) => String(id || '').trim()).filter(Boolean)
        : existing.linkedStudentIds,
      assignedClassIds: Array.isArray(body.assignedClassIds)
        ? body.assignedClassIds.map((id) => String(id || '').trim()).filter(Boolean)
        : existing.assignedClassIds,
      assignedSubjectIds: Array.isArray(body.assignedSubjectIds)
        ? body.assignedSubjectIds.map((id) => String(id || '').trim()).filter(Boolean)
        : existing.assignedSubjectIds,
      active: typeof body.active === 'boolean' ? body.active : existing.active,
      passcodeHash: nextHash,
      passcodeSalt: nextSalt,
      updatedAt: new Date().toISOString(),
    };

    const nextAccounts = [...store.accounts];
    nextAccounts[idx] = updated;
    const nextStore = appendRbacAuditLog(
      { ...store, accounts: nextAccounts },
      adminAccount,
      'admin.account_update',
      `Memperbarui akun "${updated.username}" (${updated.role}).`,
    );
    writeRbacStore(rootDir, nextStore);

    res.json({
      ok: true,
      account: toPublicAccount(updated),
      accounts: nextStore.accounts.map(toPublicAccount),
    });
  });

  app.put('/api/portal/admin/classes', async (req, res) => {
    const adminAccount = await requireRoles(req, res, ['admin']);
    if (!adminAccount) return;

    const rawClasses = Array.isArray(req.body?.classes) ? req.body.classes : null;
    if (!rawClasses) {
      res.status(400).json({ error: 'Payload classes array wajib diisi.' });
      return;
    }

    const publicStudents = getPublicStudents(readStudents());
    const validIds = new Set(publicStudents.map((s) => s.id));
    const cleanedClasses: AcademicClassRecord[] = rawClasses
      .filter((c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .slice(0, 80)
      .map((c: Record<string, unknown>, idx: number) => ({
        id: String(c.id || `cls-${Date.now()}-${idx}`).trim().slice(0, 48),
        name: String(c.name || `Kelas ${idx + 1}`).trim().slice(0, 80),
        gradeId: String(c.gradeId || 'sd-4').trim().slice(0, 24),
        academicYear: String(c.academicYear || '2026/2027').trim().slice(0, 24),
        curriculum: String(c.curriculum || 'Kurikulum Merdeka').trim().slice(0, 80),
        studentIds: Array.isArray(c.studentIds)
          ? Array.from(new Set(c.studentIds.map(String).filter((sid) => sid !== DEVELOPER_STUDENT_ID && validIds.has(sid))))
          : [],
        teacherIds: Array.isArray(c.teacherIds)
          ? Array.from(new Set(c.teacherIds.map(String).filter(Boolean)))
          : [],
        active: typeof c.active === 'boolean' ? c.active : true,
      }));

    const store = readRbacStore(rootDir);
    const nextStore = appendRbacAuditLog(
      { ...store, classes: cleanedClasses },
      adminAccount,
      'admin.classes_update',
      `Memperbarui daftar kelas/rombel (${cleanedClasses.length} kelas aktif).`,
    );
    writeRbacStore(rootDir, nextStore);

    res.json({ ok: true, classes: nextStore.classes });
  });

  // ==================== SELF-SERVICE REGISTRATION, JOIN CODES & AI QUIZ DRAFT ====================

  app.post('/api/portal/auth/register-teacher', (req, res) => {
    const username = String(req.body?.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    const displayName = String(req.body?.displayName || '').trim().slice(0, 80);
    const schoolName = String(req.body?.schoolName || '').trim().slice(0, 80);
    const className = String(req.body?.className || '').trim().slice(0, 80);
    const gradeId = String(req.body?.gradeId || 'sd-4').trim();
    const passcode = String(req.body?.passcode || '');
    const email =
      typeof req.body?.email === 'string' && req.body.email.trim()
        ? req.body.email.trim().toLowerCase()
        : undefined;

    if (username.length < 3) {
      res.status(400).json({ error: 'Username Guru minimal 3 karakter.' });
      return;
    }
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (!/^(sd|smp|sma)-\d{1,2}$/.test(gradeId)) {
      res.status(400).json({ error: 'Jenjang kelas awal tidak valid.' });
      return;
    }

    const students = readStudents();
    const store = readRbacStore(rootDir, students);
    if (store.accounts.some((a) => a.username === username)) {
      res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPasscode(passcode);
    const teacherId = `acc-teacher-${Date.now()}-${randomBytes(3).toString('hex')}`;
    const classId = `cls-custom-${Date.now()}-${randomBytes(2).toString('hex')}`;
    const joinCode = makeUniqueJoinCode(store.classes);

    const starterClass: AcademicClassRecord = {
      id: classId,
      name:
        className ||
        `${schoolName ? `${schoolName} · ` : ''}Kelas ${gradeId.toUpperCase()} (${displayName || username})`,
      gradeId,
      academicYear: '2026/2027',
      curriculum: 'Kurikulum Merdeka',
      joinCode,
      ...(schoolName ? { schoolName } : {}),
      studentIds: [],
      teacherIds: [teacherId],
      active: true,
    };

    const newTeacher: PortalAccountInternal = {
      id: teacherId,
      username,
      displayName: displayName || `Guru ${username}`,
      role: 'teacher',
      ...(email ? { email } : {}),
      passcodeHash: hash,
      passcodeSalt: salt,
      linkedStudentIds: [],
      assignedClassIds: [classId],
      assignedSubjectIds: [],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextStore = appendRbacAuditLog(
      {
        ...store,
        accounts: [...store.accounts, newTeacher],
        classes: [...store.classes, starterClass],
      },
      toPublicAccount(newTeacher),
      'portal.register_teacher',
      `Guru "${newTeacher.username}" mendaftar mandiri dengan kode kelas ${joinCode}.`,
    );
    writeRbacStore(rootDir, nextStore);

    const pub = toPublicAccount(newTeacher);
    const session = signPortalSessionToken(rootDir, pub);
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      account: pub,
      createdClass: starterClass,
    });
  });

  app.post('/api/portal/auth/register-parent', (req, res) => {
    const username = String(req.body?.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    const displayName = String(req.body?.displayName || '').trim().slice(0, 80);
    const passcode = String(req.body?.passcode || '');
    const inviteCode = String(req.body?.inviteCode || '').trim().toUpperCase();
    const email =
      typeof req.body?.email === 'string' && req.body.email.trim()
        ? req.body.email.trim().toLowerCase()
        : undefined;

    if (username.length < 3) {
      res.status(400).json({ error: 'Username Orang Tua minimal 3 karakter.' });
      return;
    }
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const students = readStudents();
    const store = readRbacStore(rootDir, students);
    if (store.accounts.some((a) => a.username === username)) {
      res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const linkedStudentIds: string[] = [];
    let invites = [...(store.parentInvites || [])];

    if (inviteCode) {
      const invIdx = invites.findIndex(
        (i) => i.code.toUpperCase() === inviteCode && !i.usedAt && Date.parse(i.expiresAt) > nowMs,
      );
      if (invIdx === -1) {
        res.status(400).json({
          error: 'Kode tautan anak tidak valid, sudah dipakai, atau kedaluwarsa.',
        });
        return;
      }
      linkedStudentIds.push(invites[invIdx].studentId);
      invites[invIdx] = { ...invites[invIdx], usedAt: nowIso };
    }

    const { salt, hash } = hashPasscode(passcode);
    const parentId = `acc-parent-${Date.now()}-${randomBytes(3).toString('hex')}`;
    const newParent: PortalAccountInternal = {
      id: parentId,
      username,
      displayName: displayName || `Orang Tua ${username}`,
      role: 'parent',
      ...(email ? { email } : {}),
      passcodeHash: hash,
      passcodeSalt: salt,
      linkedStudentIds,
      assignedClassIds: [],
      assignedSubjectIds: [],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (inviteCode) {
      invites = invites.map((i) =>
        i.code.toUpperCase() === inviteCode && !i.usedByAccountId
          ? { ...i, usedByAccountId: parentId }
          : i,
      );
    }

    const nextStore = appendRbacAuditLog(
      {
        ...store,
        accounts: [...store.accounts, newParent],
        parentInvites: invites,
      },
      toPublicAccount(newParent),
      'portal.register_parent',
      `Orang Tua "${newParent.username}" mendaftar mandiri (${linkedStudentIds.length} anak tertaut).`,
    );
    writeRbacStore(rootDir, nextStore);

    const pub = toPublicAccount(newParent);
    const session = signPortalSessionToken(rootDir, pub);
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      account: pub,
    });
  });

  app.post('/api/portal/parent/redeem-invite', async (req, res) => {
    const actor = await requireRoles(req, res, ['parent', 'admin']);
    if (!actor) return;

    const code = String(req.body?.inviteCode || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Masukkan kode tautan anak (contoh: LINK-XXXXXX).' });
      return;
    }

    const store = readRbacStore(rootDir, readStudents());
    const invites = [...(store.parentInvites || [])];
    const nowMs = Date.now();
    const invIdx = invites.findIndex(
      (i) => i.code.toUpperCase() === code && !i.usedAt && Date.parse(i.expiresAt) > nowMs,
    );
    if (invIdx === -1) {
      res.status(400).json({ error: 'Kode tautan tidak ditemukan, sudah digunakan, atau kedaluwarsa.' });
      return;
    }

    const inv = invites[invIdx];
    const accIdx = store.accounts.findIndex((a) => a.id === actor.id);
    if (accIdx === -1 && actor.id !== 'firebase-admin') {
      res.status(404).json({ error: 'Akun portal tidak ditemukan.' });
      return;
    }

    const nowIso = new Date(nowMs).toISOString();
    invites[invIdx] = {
      ...inv,
      usedAt: nowIso,
      usedByAccountId: actor.id,
    };

    const nextAccounts = [...store.accounts];
    let updatedAccount = actor;
    if (accIdx !== -1) {
      const targetAcc = nextAccounts[accIdx];
      const nextLinked = Array.from(new Set([...(targetAcc.linkedStudentIds || []), inv.studentId]));
      const patched: PortalAccountInternal = {
        ...targetAcc,
        linkedStudentIds: nextLinked,
        updatedAt: nowIso,
      };
      nextAccounts[accIdx] = patched;
      updatedAccount = toPublicAccount(patched);
    }

    const nextStore = appendRbacAuditLog(
      { ...store, accounts: nextAccounts, parentInvites: invites },
      actor,
      'parent.redeem_invite',
      `Menautkan profil siswa "${inv.studentName}" melalui kode undangan.`,
    );
    writeRbacStore(rootDir, nextStore);

    res.json({
      ok: true,
      linkedStudentId: inv.studentId,
      linkedStudentName: inv.studentName,
      account: updatedAccount,
    });
  });

  app.post('/api/portal/teacher/classes', async (req, res) => {
    const actor = await requireRoles(req, res, ['teacher', 'admin']);
    if (!actor) return;

    const name = String(req.body?.name || '').trim().slice(0, 80);
    const gradeId = String(req.body?.gradeId || 'sd-4').trim();
    const curriculum = String(req.body?.curriculum || 'Kurikulum Merdeka').trim().slice(0, 80);
    const schoolName = String(req.body?.schoolName || '').trim().slice(0, 80);

    if (name.length < 3) {
      res.status(400).json({ error: 'Nama kelas minimal 3 karakter.' });
      return;
    }
    if (!/^(sd|smp|sma)-\d{1,2}$/.test(gradeId)) {
      res.status(400).json({ error: 'Format jenjang kelas tidak valid.' });
      return;
    }

    const store = readRbacStore(rootDir, readStudents());
    const joinCode = makeUniqueJoinCode(store.classes);
    const newClass: AcademicClassRecord = {
      id: `cls-${Date.now()}-${randomBytes(2).toString('hex')}`,
      name,
      gradeId,
      academicYear: '2026/2027',
      curriculum,
      joinCode,
      ...(schoolName ? { schoolName } : {}),
      studentIds: [],
      teacherIds: actor.role === 'teacher' ? [actor.id] : [],
      active: true,
    };

    const nextAccounts = store.accounts.map((a) =>
      a.id === actor.id
        ? { ...a, assignedClassIds: Array.from(new Set([...(a.assignedClassIds || []), newClass.id])) }
        : a,
    );

    const nextStore = appendRbacAuditLog(
      {
        ...store,
        accounts: nextAccounts,
        classes: [...store.classes, newClass],
      },
      actor,
      'teacher.create_class',
      `Membuat kelas baru "${newClass.name}" (${newClass.gradeId}) dengan kode gabung ${joinCode}.`,
    );
    writeRbacStore(rootDir, nextStore);

    res.json({ ok: true, classInfo: newClass });
  });

  app.post('/api/portal/teacher/classes/:classId/regenerate-code', async (req, res) => {
    const actor = await requireRoles(req, res, ['teacher', 'admin']);
    if (!actor) return;

    const classId = String(req.params.classId || '').trim();
    const store = readRbacStore(rootDir, readStudents());
    const allowedClasses = getTeacherAuthorizedClassRecords(actor, store);
    if (!allowedClasses.some((c) => c.id === classId)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke kelas ini.' });
      return;
    }

    const nextCode = makeUniqueJoinCode(store.classes);
    const nextClasses = store.classes.map((c) =>
      c.id === classId ? { ...c, joinCode: nextCode } : c,
    );
    const nextStore = appendRbacAuditLog(
      { ...store, classes: nextClasses },
      actor,
      'teacher.regenerate_join_code',
      `Memperbarui kode gabung kelas ${classId} menjadi ${nextCode}.`,
    );
    writeRbacStore(rootDir, nextStore);
    const updatedClass = nextClasses.find((c) => c.id === classId);
    res.json({ ok: true, joinCode: nextCode, classInfo: updatedClass });
  });

  const aiDraftRateWindow = new Map<string, { count: number; windowStart: number; lastAt: number }>();

  app.post('/api/portal/ai/generate-questions', async (req, res) => {
    const actor = await requireRoles(req, res, ['teacher', 'admin']);
    if (!actor) return;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Generator Soal AI belum aktif (GEMINI_API_KEY belum tersedia di Settings > Secrets).',
      });
      return;
    }

    const nowMs = Date.now();
    const rateEntry = aiDraftRateWindow.get(actor.id);
    if (rateEntry) {
      if (nowMs - rateEntry.lastAt < 3_000) {
        res.status(429).json({ error: 'Tunggu beberapa detik sebelum membuat draft soal lagi.' });
        return;
      }
      if (nowMs - rateEntry.windowStart < 10 * 60_000) {
        if (rateEntry.count >= 15) {
          res.status(429).json({ error: 'Batas pembuatan draft soal sementara tercapai.' });
          return;
        }
        rateEntry.count += 1;
        rateEntry.lastAt = nowMs;
      } else {
        aiDraftRateWindow.set(actor.id, { count: 1, windowStart: nowMs, lastAt: nowMs });
      }
    } else {
      aiDraftRateWindow.set(actor.id, { count: 1, windowStart: nowMs, lastAt: nowMs });
    }

    const gradeId = String(req.body?.gradeId || 'sd-4').trim().slice(0, 16);
    const subjectId = String(req.body?.subjectId || 'matematika').trim().slice(0, 48);
    const topic = String(req.body?.topic || 'Latihan Konsep Inti')
      .replace(/[\r\n\t<>`]/g, ' ')
      .trim()
      .slice(0, 100);
    const difficulty =
      req.body?.difficulty === 'mudah' || req.body?.difficulty === 'sulit'
        ? req.body.difficulty
        : 'sedang';
    const count = Math.max(2, Math.min(5, Math.round(Number(req.body?.count) || 3)));

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Buatkan ${count} soal latihan Pilihan Ganda berkualitas untuk siswa Indonesia.`,
      `Jenjang: ${gradeId.toUpperCase()}, Mata Pelajaran: ${subjectId}, Topik: ${topic}, Tingkat Kesulitan: ${difficulty}.`,
      'Setiap soal harus memiliki 4 pilihan (A, B, C, D), 1 kunci jawaban pasti, petunjuk singkat, dan pembahasan langkah demi langkah yang jelas dalam Bahasa Indonesia.',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Kamu adalah penyusun soal kurikulum pendidikan Indonesia (SD/SMP/SMA). Pastikan soal akurat secara keilmuan, bebas ambiguitas, santun, dan sesuai tingkat kelas yang diminta.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    optionA: { type: Type.STRING },
                    optionB: { type: Type.STRING },
                    optionC: { type: Type.STRING },
                    optionD: { type: Type.STRING },
                    correctOptionId: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: [
                    'topic',
                    'prompt',
                    'optionA',
                    'optionB',
                    'optionC',
                    'optionD',
                    'correctOptionId',
                    'hint',
                    'explanation',
                  ],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as {
        questions?: Array<{
          topic?: string;
          prompt?: string;
          optionA?: string;
          optionB?: string;
          optionC?: string;
          optionD?: string;
          correctOptionId?: string;
          hint?: string;
          explanation?: string;
        }>;
      };

      const drafts: AiGeneratedQuestionDraft[] = (parsed.questions || []).map((q, idx) => {
        const cleanCorrect = ['A', 'B', 'C', 'D'].includes(String(q.correctOptionId || '').toUpperCase())
          ? String(q.correctOptionId).toUpperCase()
          : 'A';
        return {
          id: `ai-q-${Date.now()}-${idx}`,
          gradeId,
          subjectId,
          topic: String(q.topic || topic).trim().slice(0, 80),
          difficulty,
          type: 'pilihan_ganda',
          prompt: String(q.prompt || '').trim(),
          options: [
            { id: 'A', text: String(q.optionA || 'Pilihan A').trim() },
            { id: 'B', text: String(q.optionB || 'Pilihan B').trim() },
            { id: 'C', text: String(q.optionC || 'Pilihan C').trim() },
            { id: 'D', text: String(q.optionD || 'Pilihan D').trim() },
          ],
          correctOptionId: cleanCorrect,
          hint: String(q.hint || 'Baca kembali kata kunci pada soal.').trim(),
          explanation: String(q.explanation || 'Periksa langkah penyelesaian konsep.').trim(),
        };
      });

      if (drafts.length === 0) {
        res.status(502).json({ error: 'Draft soal dari AI kosong. Silakan coba lagi.' });
        return;
      }

      res.json({ ok: true, drafts });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat draft soal AI.';
      res.status(502).json({ error: msg });
    }
  });

  // Expose tombstone helper cleanly in Admin RBAC delete when needed
  void addDeletedUsernameTombstone;
  void readDeletedUsernames;
  void DEVELOPER_USERNAME_KEY;
}
