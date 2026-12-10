import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type {
  AcademicClassRecord,
  CmsExamScheduleItem,
  ParentInviteRecord,
  PortalAccountPublic,
  PortalAuditLogEntry,
  PortalRole,
} from '../src/types/platform';
import { writeJsonAtomic } from './atomicFs';
import { DEVELOPER_STUDENT_ID, isDeveloperStudent, type StudentProfileRecord } from './usernameSync';

export interface PortalAccountInternal extends PortalAccountPublic {
  passcodeHash?: string;
  passcodeSalt?: string;
}

export interface RbacStore {
  version: number;
  updatedAt: string;
  accounts: PortalAccountInternal[];
  classes: AcademicClassRecord[];
  parentInvites?: ParentInviteRecord[];
  auditLogs: PortalAuditLogEntry[];
}

export function makeUniqueJoinCode(existingClasses: AcademicClassRecord[], prefix = 'JOIN'): string {
  const used = new Set(
    existingClasses.map((c) => (c.joinCode || '').trim().toUpperCase()).filter(Boolean),
  );
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let suffix = '';
    const bytes = randomBytes(4);
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `${prefix}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${prefix}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

export function makeParentInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `LINK-${suffix}`;
}

export interface PortalTokenPayload {
  accountId: string;
  role: PortalRole;
  username: string;
  iat: number;
  exp: number;
}

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const EPHEMERAL_PORTAL_SECRET = randomBytes(32).toString('hex');

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = createHash('sha256').update(a, 'utf8').digest();
  const hashB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

function getRbacFilePath(rootDir: string): string {
  return path.join(rootDir, 'data', 'rbac.json');
}

export function removeLegacySecretFile(rootDir: string) {
  const secretPath = path.join(rootDir, 'data', '.portal-secret');
  try {
    if (fs.existsSync(secretPath)) {
      fs.unlinkSync(secretPath);
    }
  } catch {
    // ignore cleanup failure
  }
}

function getPortalAuthSecret(): string {
  const fromEnv = process.env.PORTAL_AUTH_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return EPHEMERAL_PORTAL_SECRET;
}

export function hashPasscode(passcode: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscode(passcode: string, salt?: string, hash?: string): boolean {
  if (!passcode || !salt || !hash) return false;
  try {
    const derived = scryptSync(passcode, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function toPublicAccount(acc: PortalAccountInternal): PortalAccountPublic {
  const { passcodeHash: _h, passcodeSalt: _s, ...pub } = acc;
  return pub;
}

export function getDeveloperAdminEmail(): string {
  return (process.env.DEVELOPER_ADMIN_EMAIL || 'fsurya.windy@gmail.com').trim().toLowerCase();
}

export function readFirebaseWebApiKeyFromDisk(rootDir: string): string {
  const fromEnv = process.env.FIREBASE_WEB_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.join(rootDir, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed && typeof parsed.apiKey === 'string') {
        return parsed.apiKey.trim();
      }
    }
  } catch {
    // ignore
  }
  return '';
}

export async function verifyFirebaseTokenIdentity(
  idToken: string,
  rootDir: string,
): Promise<{ email: string; displayName?: string } | null> {
  const token = idToken.trim();
  if (!token || token.length < 20 || token.length > 8192) return null;
  const apiKey = readFirebaseWebApiKeyFromDisk(rootDir);
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json().catch(() => null)) as {
      users?: Array<{ email?: string; emailVerified?: boolean; displayName?: string }>;
    } | null;
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user || user.emailVerified !== true || typeof user.email !== 'string') {
      return null;
    }
    return {
      email: user.email.trim().toLowerCase(),
      displayName: typeof user.displayName === 'string' ? user.displayName.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export function readRbacStore(rootDir: string, studentsForSync?: StudentProfileRecord[]): RbacStore {
  const filePath = getRbacFilePath(rootDir);
  let store: RbacStore = {
    version: 1,
    updatedAt: new Date().toISOString(),
    accounts: [],
    classes: [],
    parentInvites: [],
    auditLogs: [],
  };

  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<RbacStore>;
      if (parsed && typeof parsed === 'object') {
        store = {
          version: typeof parsed.version === 'number' ? parsed.version : 1,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
          accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
          classes: Array.isArray(parsed.classes) ? parsed.classes : [],
          parentInvites: Array.isArray(parsed.parentInvites) ? parsed.parentInvites : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
      }
    } catch {
      // keep default
    }
  }

  if (Array.isArray(studentsForSync)) {
    const updated = syncDefaultClassesWithStudents(store, studentsForSync);
    if (updated.changed) {
      store = updated.store;
    }
  }

  return store;
}

export function syncRbacStoreWithStudents(rootDir: string, studentsForSync: StudentProfileRecord[]): RbacStore {
  const filePath = getRbacFilePath(rootDir);
  const base = readRbacStore(rootDir);
  const updated = syncDefaultClassesWithStudents(base, studentsForSync);
  if (updated.changed || !fs.existsSync(filePath)) {
    writeRbacStore(rootDir, updated.store);
    return updated.store;
  }
  return base;
}

export function writeRbacStore(rootDir: string, store: RbacStore) {
  const dataDir = path.join(rootDir, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const normalized: RbacStore = {
    ...store,
    updatedAt: new Date().toISOString(),
    auditLogs: (store.auditLogs || []).slice(0, 200),
  };
  writeJsonAtomic(getRbacFilePath(rootDir), normalized);
}

function syncDefaultClassesWithStudents(
  store: RbacStore,
  students: StudentProfileRecord[],
): { store: RbacStore; changed: boolean } {
  let changed = false;
  const publicStudents = students.filter((s) => !isDeveloperStudent(s));
  const publicIds = new Set(publicStudents.map((s) => s.id));
  const classes = [...(store.classes || [])].map((c) => {
    const cleanStudents = Array.from(
      new Set((c.studentIds || []).filter((sid) => sid !== DEVELOPER_STUDENT_ID && publicIds.has(sid))),
    );
    if (cleanStudents.length !== (c.studentIds || []).length) {
      changed = true;
    }
    return { ...c, studentIds: cleanStudents };
  });

  const ensureClass = (def: Omit<AcademicClassRecord, 'studentIds'>) => {
    let idx = classes.findIndex((c) => c.id === def.id);
    if (idx === -1) {
      const joinCode = def.joinCode || makeUniqueJoinCode(classes);
      classes.push({ ...def, joinCode, studentIds: [] });
      idx = classes.length - 1;
      changed = true;
    } else if (!classes[idx].joinCode) {
      classes[idx] = { ...classes[idx], joinCode: makeUniqueJoinCode(classes) };
      changed = true;
    }
    return idx;
  };

  ensureClass({
    id: 'cls-sd-4a',
    name: 'Kelas 4 SD · Reguler & Kisi-Kisi',
    gradeId: 'sd-4',
    academicYear: '2026/2027',
    curriculum: 'Kurikulum Merdeka',
    joinCode: 'JOIN-SD4A',
    teacherIds: [],
    active: true,
  });

  ensureClass({
    id: 'cls-smp-8-osn',
    name: 'Kelas 8 SMP · Arena Sains OSN IPA',
    gradeId: 'smp-8',
    academicYear: '2026/2027',
    curriculum: 'OSN IPA Terpadu',
    joinCode: 'JOIN-SMP8',
    teacherIds: [],
    active: true,
  });

  const assignedStudentIds = new Set<string>();
  for (const c of classes) {
    for (const sid of c.studentIds) {
      assignedStudentIds.add(sid);
    }
  }

  for (const stu of publicStudents) {
    if (assignedStudentIds.has(stu.id)) continue;
    const gradeId = stu.gradeId || 'sd-4';
    const targetClassId =
      gradeId === 'smp-8'
        ? 'cls-smp-8-osn'
        : gradeId === 'sd-4'
          ? 'cls-sd-4a'
          : `cls-${gradeId}`;
    const idx = ensureClass({
      id: targetClassId,
      name: `Kelas ${gradeId.toUpperCase()}`,
      gradeId,
      academicYear: '2026/2027',
      curriculum: 'Kurikulum Merdeka',
      teacherIds: [],
      active: true,
    });
    classes[idx].studentIds.push(stu.id);
    assignedStudentIds.add(stu.id);
    changed = true;
  }

  if (!changed) return { store, changed: false };
  return {
    store: {
      ...store,
      classes,
    },
    changed: true,
  };
}

export function signPortalSessionToken(
  _rootDir: string,
  account: Pick<PortalAccountPublic, 'id' | 'role' | 'username'>,
): { token: string; expiresAt: string } {
  const now = Date.now();
  const exp = now + TOKEN_TTL_MS;
  const payload: PortalTokenPayload = {
    accountId: account.id,
    role: account.role,
    username: account.username,
    iat: now,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getPortalAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyPortalSessionToken(_rootDir: string, rawToken: string): PortalTokenPayload | null {
  const token = rawToken.trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, rawSig] = parts;
  if (!encodedPayload || !rawSig) return null;
  try {
    const expectedSig = createHmac('sha256', getPortalAuthSecret())
      .update(encodedPayload)
      .digest('base64url');
    const bufA = Buffer.from(rawSig, 'utf8');
    const bufB = Buffer.from(expectedSig, 'utf8');
    if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as PortalTokenPayload;
    if (!decoded || typeof decoded.accountId !== 'string' || typeof decoded.exp !== 'number') {
      return null;
    }
    if (Date.now() > decoded.exp) {
      return null;
    }
    if (decoded.role !== 'parent' && decoded.role !== 'teacher' && decoded.role !== 'admin') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: express.Request): string {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const portalHeader = typeof req.headers['x-portal-token'] === 'string' ? req.headers['x-portal-token'] : '';
  return portalHeader.trim();
}

export async function resolvePortalAccountFromRequest(
  req: express.Request,
  rootDir: string,
  students?: StudentProfileRecord[],
): Promise<PortalAccountPublic | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const store = readRbacStore(rootDir, students);

  // 1. Check signed Portal Session Token
  const verifiedPayload = verifyPortalSessionToken(rootDir, token);
  if (verifiedPayload) {
    if (verifiedPayload.accountId === 'firebase-admin') {
      return {
        id: 'firebase-admin',
        username: verifiedPayload.username || 'admin-google',
        displayName: 'Admin Utama (Google Terverifikasi)',
        role: 'admin',
        email: getDeveloperAdminEmail(),
        linkedStudentIds: [],
        assignedClassIds: store.classes.map((c) => c.id),
        assignedSubjectIds: [],
        active: true,
        createdAt: new Date(verifiedPayload.iat).toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    const found = store.accounts.find((a) => a.id === verifiedPayload.accountId && a.active !== false);
    if (!found) return null;
    return toPublicAccount(found);
  }

  // 2. Fallback: Check Firebase ID Token (3-segment JWT)
  if (token.split('.').length === 3 && token.length > 100) {
    const identity = await verifyFirebaseTokenIdentity(token, rootDir);
    if (!identity) return null;
    if (identity.email === getDeveloperAdminEmail()) {
      return {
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
    }
    const matched = store.accounts.find(
      (a) => a.active !== false && a.email && a.email.trim().toLowerCase() === identity.email,
    );
    if (matched) {
      return toPublicAccount(matched);
    }
  }

  return null;
}

export function getParentAuthorizedStudentIds(
  account: PortalAccountPublic,
  publicStudents: StudentProfileRecord[],
): Set<string> {
  if (account.role === 'admin') {
    return new Set(publicStudents.map((s) => s.id));
  }
  if (account.role === 'parent') {
    const publicIds = new Set(publicStudents.map((s) => s.id));
    return new Set((account.linkedStudentIds || []).filter((id) => publicIds.has(id)));
  }
  return new Set();
}

export function getTeacherAuthorizedClassRecords(
  account: PortalAccountPublic,
  store: RbacStore,
): AcademicClassRecord[] {
  if (account.role === 'admin') {
    return store.classes;
  }
  if (account.role === 'teacher') {
    const allowed = new Set(account.assignedClassIds || []);
    return store.classes.filter((c) => allowed.has(c.id) || (c.teacherIds || []).includes(account.id));
  }
  return [];
}

export function getTeacherAuthorizedStudentIds(
  account: PortalAccountPublic,
  store: RbacStore,
  publicStudents: StudentProfileRecord[],
): Set<string> {
  if (account.role === 'admin') {
    return new Set(publicStudents.map((s) => s.id));
  }
  if (account.role !== 'teacher') {
    return new Set();
  }
  const publicIds = new Set(publicStudents.map((s) => s.id));
  const ids = new Set<string>();
  for (const cls of getTeacherAuthorizedClassRecords(account, store)) {
    for (const sid of cls.studentIds || []) {
      if (publicIds.has(sid)) {
        ids.add(sid);
      }
    }
  }
  return ids;
}

export function canTeacherManageSchedule(
  account: PortalAccountPublic,
  schedule: Partial<CmsExamScheduleItem>,
  store: RbacStore,
): boolean {
  if (account.role === 'admin') return true;
  if (account.role !== 'teacher') return false;
  if (schedule.mode === 'boss') return false;

  const allowedClassIds = new Set(getTeacherAuthorizedClassRecords(account, store).map((c) => c.id));
  const targetClassIds = Array.isArray(schedule.targetClassIds) ? schedule.targetClassIds : [];
  if (targetClassIds.length === 0) return false;
  if (!targetClassIds.every((cid) => allowedClassIds.has(cid))) return false;

  const allowedSubjects = account.assignedSubjectIds || [];
  if (allowedSubjects.length > 0 && schedule.subjectId && !allowedSubjects.includes(schedule.subjectId)) {
    return false;
  }
  return true;
}

export function appendRbacAuditLog(
  store: RbacStore,
  actor: { id: string; role: PortalRole | 'system'; displayName: string },
  action: string,
  detail: string,
): RbacStore {
  const entry: PortalAuditLogEntry = {
    id: `audit-${Date.now()}-${randomBytes(3).toString('hex')}`,
    actorId: actor.id,
    actorRole: actor.role,
    actorName: actor.displayName,
    action: action.slice(0, 64),
    detail: detail.slice(0, 240),
    createdAt: new Date().toISOString(),
  };
  return {
    ...store,
    auditLogs: [entry, ...(store.auditLogs || [])].slice(0, 200),
  };
}
