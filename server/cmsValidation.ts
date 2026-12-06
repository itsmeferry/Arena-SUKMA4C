import type {
  CmsAcademicYearRecord,
  CmsContentStatus,
  CmsCurriculumRecord,
  CmsCustomChapter,
  CmsCustomQuestion,
  CmsEducationLevelRecord,
  CmsExamScheduleItem,
  CmsGameSettings,
  CmsQuestionDifficulty,
  CmsQuestionType,
  CmsSemesterRecord,
  CmsStore,
  CmsSubChapterRecord,
  CmsSubjectOverride,
  CmsTopicRecord,
  ExamMode,
  PortalImportDuplicateInfo,
  PortalImportPreviewResponse,
  PortalImportRowError,
  WorldZoneId,
} from '../src/types/platform';
import {
  getUsernameKey,
  makeCanonicalStudentId,
  makeResultDedupSignature,
  mapSubjectTitleToId,
  parseCsvLine,
  type QuizResultPayload,
  type StudentProfileRecord,
} from './usernameSync';

const VALID_STATUSES = new Set<CmsContentStatus>(['published', 'draft', 'archived']);
const VALID_QUESTION_TYPES = new Set<CmsQuestionType>([
  'pilihan_ganda',
  'pilihan_ganda_kompleks',
  'benar_salah',
  'menjodohkan',
  'isian',
  'uraian_panduan',
]);
const VALID_DIFFICULTIES = new Set<CmsQuestionDifficulty>(['mudah', 'sedang', 'sulit']);
const VALID_EXAM_MODES = new Set<ExamMode>(['practice', 'challenge', 'exam', 'boss']);
const VALID_ZONES = new Set<WorldZoneId>([
  'math-kingdom',
  'literacy-forest',
  'science-galaxy',
  'culture-kingdom',
  'skill-arena',
  'exam-citadel',
  'smp-bio-sel',
  'smp-biotech-lab',
  'smp-mechanics-tower',
  'smp-optics-cosmos',
]);

export function sanitizeStatus(raw: unknown, fallback: CmsContentStatus = 'draft'): CmsContentStatus {
  const s = String(raw || '').trim().toLowerCase() as CmsContentStatus;
  return VALID_STATUSES.has(s) ? s : fallback;
}

export function isValidSafeMediaUrl(raw: unknown): boolean {
  if (raw === undefined || raw === null || raw === '') return true;
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/html') ||
    lower.includes('<script')
  ) {
    return false;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeMediaUrlOrEmpty(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return isValidSafeMediaUrl(trimmed) ? trimmed : undefined;
}

export function normalizeCmsStoreShape(raw: Partial<CmsStore> | null | undefined, defaults: CmsStore): CmsStore {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: typeof src.version === 'number' ? src.version : defaults.version,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : defaults.updatedAt,
    educationLevels: Array.isArray(src.educationLevels) ? src.educationLevels : defaults.educationLevels || [
      { id: 'sd', code: 'SD', name: 'Sekolah Dasar', description: 'Jenjang SD Kelas 1–6', order: 1, status: 'published' },
      { id: 'smp', code: 'SMP', name: 'Sekolah Menengah Pertama', description: 'Jenjang SMP Kelas 7–9', order: 2, status: 'published' },
      { id: 'sma', code: 'SMA', name: 'Sekolah Menengah Atas', description: 'Jenjang SMA Kelas 10–12', order: 3, status: 'draft' },
    ],
    academicYears: Array.isArray(src.academicYears) ? src.academicYears : defaults.academicYears || [
      { id: 'ay-2026-2027', label: '2026/2027', isActive: true, startsAt: '2026-07-13', endsAt: '2027-06-20' },
    ],
    curricula: Array.isArray(src.curricula) ? src.curricula : defaults.curricula || [
      { id: 'cur-merdeka', code: 'MERDEKA', name: 'Kurikulum Merdeka', description: 'Kurikulum standar nasional + pengayaan', status: 'published' },
      { id: 'cur-osn', code: 'OSN', name: 'OSN Sains Terpadu', description: 'Track pembinaan Olimpiade Sains Nasional', status: 'published' },
    ],
    semesters: Array.isArray(src.semesters) ? src.semesters : defaults.semesters || [
      { id: 'sem-2026-1', academicYearId: 'ay-2026-2027', number: 1, label: 'Semester 1 (Ganjil)', status: 'published' },
      { id: 'sem-2026-2', academicYearId: 'ay-2026-2027', number: 2, label: 'Semester 2 (Genap)', status: 'published' },
    ],
    subChapters: Array.isArray(src.subChapters) ? src.subChapters : defaults.subChapters || [],
    topics: Array.isArray(src.topics) ? src.topics : defaults.topics || [],
    subjects: Array.isArray(src.subjects) ? src.subjects : defaults.subjects || [],
    chapters: Array.isArray(src.chapters) ? src.chapters : defaults.chapters || [],
    questions: Array.isArray(src.questions) ? src.questions : defaults.questions || [],
    examSchedules: Array.isArray(src.examSchedules) ? src.examSchedules : defaults.examSchedules || [],
    gameSettings: src.gameSettings && typeof src.gameSettings === 'object' ? src.gameSettings : defaults.gameSettings,
  };
}

export function sanitizeCmsStoreInput(
  body: Record<string, unknown>,
  prev: CmsStore,
  actorName: string,
  limits: { minBadgesDefault: number; maxCoinsDefault: number },
): { ok: true; cms: CmsStore } | { ok: false; error: string } {
  const nowIso = new Date().toISOString();

  const validateAndMapLevels = (arr: unknown): CmsEducationLevelRecord[] => {
    if (!Array.isArray(arr)) return prev.educationLevels || [];
    return arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 20)
      .map((x, idx) => ({
        id: String(x.id || `lvl-${idx + 1}`).trim().slice(0, 32),
        code: String(x.code || 'UMUM').trim().toUpperCase().slice(0, 12),
        name: String(x.name || 'Jenjang Baru').trim().slice(0, 80),
        description: String(x.description || '').trim().slice(0, 200),
        order: Math.max(1, Math.round(Number(x.order) || idx + 1)),
        status: sanitizeStatus(x.status, 'published'),
      }));
  };

  const validateAndMapYears = (arr: unknown): CmsAcademicYearRecord[] => {
    if (!Array.isArray(arr)) return prev.academicYears || [];
    return arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 20)
      .map((x, idx) => ({
        id: String(x.id || `ay-${idx + 1}`).trim().slice(0, 40),
        label: String(x.label || '2026/2027').trim().slice(0, 24),
        isActive: Boolean(x.isActive),
        startsAt: typeof x.startsAt === 'string' ? x.startsAt.slice(0, 20) : undefined,
        endsAt: typeof x.endsAt === 'string' ? x.endsAt.slice(0, 20) : undefined,
      }));
  };

  const validateAndMapCurricula = (arr: unknown): CmsCurriculumRecord[] => {
    if (!Array.isArray(arr)) return prev.curricula || [];
    return arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 20)
      .map((x, idx) => ({
        id: String(x.id || `cur-${idx + 1}`).trim().slice(0, 40),
        code: String(x.code || 'KUR').trim().toUpperCase().slice(0, 16),
        name: String(x.name || 'Kurikulum Baru').trim().slice(0, 80),
        description: String(x.description || '').trim().slice(0, 200),
        status: sanitizeStatus(x.status, 'published'),
      }));
  };

  const validateAndMapSemesters = (arr: unknown): CmsSemesterRecord[] => {
    if (!Array.isArray(arr)) return prev.semesters || [];
    return arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 30)
      .map((x, idx) => ({
        id: String(x.id || `sem-${idx + 1}`).trim().slice(0, 40),
        academicYearId: String(x.academicYearId || 'ay-2026-2027').trim().slice(0, 40),
        number: Number(x.number) === 2 ? 2 : 1,
        label: String(x.label || (Number(x.number) === 2 ? 'Semester 2' : 'Semester 1')).trim().slice(0, 60),
        status: sanitizeStatus(x.status, 'published'),
      }));
  };

  const validateAndMapSubjects = (arr: unknown): CmsSubjectOverride[] => {
    if (!Array.isArray(arr)) return prev.subjects || [];
    return arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 120)
      .map((x, idx) => {
        const title = String(x.title || 'Mata Pelajaran Baru').trim().slice(0, 80);
        const zoneRaw = String(x.worldZoneId || 'math-kingdom') as WorldZoneId;
        return {
          id: String(x.id || `subj-${idx + 1}`).trim().toLowerCase().slice(0, 48),
          gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
          title,
          shortTitle: String(x.shortTitle || title.slice(0, 18)).trim().slice(0, 24),
          worldZoneId: VALID_ZONES.has(zoneRaw) ? zoneRaw : 'math-kingdom',
          semester: Number(x.semester) === 2 ? 2 : 1,
          description: String(x.description || '').trim().slice(0, 240),
          accentHex: /^#[0-9a-fA-F]{6}$/.test(String(x.accentHex || '')) ? String(x.accentHex) : '#0284C7',
          academicYear: typeof x.academicYear === 'string' ? x.academicYear.slice(0, 24) : undefined,
          curriculumId: typeof x.curriculumId === 'string' ? x.curriculumId.slice(0, 40) : undefined,
          order: Math.max(1, Math.round(Number(x.order) || idx + 1)),
          status: sanitizeStatus(x.status, 'published'),
        };
      });
  };

  let chapters: CmsCustomChapter[] = prev.chapters || [];
  if (Array.isArray(body.chapters)) {
    const mapped: CmsCustomChapter[] = [];
    for (let i = 0; i < Math.min(body.chapters.length, 300); i++) {
      const raw = body.chapters[i];
      if (!raw || typeof raw !== 'object') continue;
      const x = raw as Record<string, unknown>;
      if (!isValidSafeMediaUrl(x.mediaUrl)) {
        return { ok: false, error: `URL media pada materi "${String(x.title || i + 1)}" tidak valid atau tidak aman.` };
      }
      const title = String(x.title || '').trim().slice(0, 120);
      if (!title) {
        return { ok: false, error: `Judul materi ke-${i + 1} wajib diisi.` };
      }
      mapped.push({
        id: String(x.id || `cms-chap-${Date.now()}-${i}`).trim().slice(0, 64),
        gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
        subjectId: String(x.subjectId || 'matematika').trim().slice(0, 48),
        semester: Number(x.semester) === 2 ? 2 : 1,
        academicYear: typeof x.academicYear === 'string' ? x.academicYear.slice(0, 24) : '2026/2027',
        curriculumId: typeof x.curriculumId === 'string' ? x.curriculumId.slice(0, 40) : undefined,
        subChapterTitle: typeof x.subChapterTitle === 'string' ? x.subChapterTitle.trim().slice(0, 120) : undefined,
        topicTitle: typeof x.topicTitle === 'string' ? x.topicTitle.trim().slice(0, 120) : undefined,
        order: Math.max(1, Math.round(Number(x.order) || i + 1)),
        title,
        summary: String(x.summary || '').trim().slice(0, 2000),
        keyPoints: Array.isArray(x.keyPoints)
          ? x.keyPoints.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 12)
          : [],
        exampleQuestion: String(x.exampleQuestion || '').trim().slice(0, 1000),
        exampleSteps: Array.isArray(x.exampleSteps)
          ? x.exampleSteps.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12)
          : [],
        exampleAnswer: String(x.exampleAnswer || '').trim().slice(0, 500),
        mediaUrl: sanitizeMediaUrlOrEmpty(x.mediaUrl),
        mediaCaption: typeof x.mediaCaption === 'string' ? x.mediaCaption.trim().slice(0, 180) : undefined,
        linkedPackageId: typeof x.linkedPackageId === 'string' && x.linkedPackageId.trim() ? x.linkedPackageId.trim().slice(0, 64) : undefined,
        updatedAt: nowIso,
        updatedBy: actorName.slice(0, 60),
        status: sanitizeStatus(x.status, 'draft'),
      });
    }
    chapters = mapped;
  }

  let questions: CmsCustomQuestion[] = prev.questions || [];
  if (Array.isArray(body.questions)) {
    const mapped: CmsCustomQuestion[] = [];
    for (let i = 0; i < Math.min(body.questions.length, 600); i++) {
      const raw = body.questions[i];
      if (!raw || typeof raw !== 'object') continue;
      const x = raw as Record<string, unknown>;
      if (!isValidSafeMediaUrl(x.imageUrl)) {
        return { ok: false, error: `URL gambar soal ke-${i + 1} tidak valid atau tidak aman.` };
      }
      const typeRaw = String(x.type || 'pilihan_ganda') as CmsQuestionType;
      const qType: CmsQuestionType = VALID_QUESTION_TYPES.has(typeRaw) ? typeRaw : 'pilihan_ganda';
      const prompt = String(x.prompt || '').trim().slice(0, 2000);
      if (!prompt) {
        return { ok: false, error: `Pertanyaan soal ke-${i + 1} wajib diisi.` };
      }
      const diffRaw = String(x.difficulty || 'sedang') as CmsQuestionDifficulty;
      const difficulty: CmsQuestionDifficulty = VALID_DIFFICULTIES.has(diffRaw) ? diffRaw : 'sedang';

      const options = Array.isArray(x.options)
        ? x.options
            .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
            .slice(0, 8)
            .map((o, idx) => ({
              id: String(o.id || String.fromCharCode(65 + idx)).trim().slice(0, 8),
              text: String(o.text || '').trim().slice(0, 500),
            }))
        : undefined;

      const matchingPairs = Array.isArray(x.matchingPairs)
        ? x.matchingPairs
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .slice(0, 8)
            .map((p, idx) => ({
              id: String(p.id || `pair-${idx + 1}`).trim().slice(0, 16),
              left: String(p.left || '').trim().slice(0, 240),
              right: String(p.right || '').trim().slice(0, 240),
            }))
        : undefined;

      mapped.push({
        id: String(x.id || `cms-q-${Date.now()}-${i}`).trim().slice(0, 64),
        gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
        subjectId: String(x.subjectId || 'matematika').trim().slice(0, 48),
        chapterId: typeof x.chapterId === 'string' && x.chapterId.trim() ? x.chapterId.trim().slice(0, 64) : undefined,
        subChapterId: typeof x.subChapterId === 'string' && x.subChapterId.trim() ? x.subChapterId.trim().slice(0, 64) : undefined,
        topic: String(x.topic || 'Topik Umum').trim().slice(0, 120),
        difficulty,
        type: qType,
        prompt,
        imageUrl: sanitizeMediaUrlOrEmpty(x.imageUrl),
        options,
        correctOptionId: typeof x.correctOptionId === 'string' ? x.correctOptionId.trim().slice(0, 8) : undefined,
        correctOptionIds: Array.isArray(x.correctOptionIds)
          ? x.correctOptionIds.map((id) => String(id || '').trim()).filter(Boolean).slice(0, 8)
          : undefined,
        correctBoolean: typeof x.correctBoolean === 'boolean' ? x.correctBoolean : undefined,
        matchingPairs,
        acceptedAnswers: Array.isArray(x.acceptedAnswers)
          ? x.acceptedAnswers.map((a) => String(a || '').trim()).filter(Boolean).slice(0, 20)
          : undefined,
        rubricKeywords: Array.isArray(x.rubricKeywords)
          ? x.rubricKeywords.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 20)
          : undefined,
        modelAnswer: typeof x.modelAnswer === 'string' ? x.modelAnswer.trim().slice(0, 1500) : undefined,
        hint: String(x.hint || 'Baca soal dengan cermat.').trim().slice(0, 500),
        explanation: String(x.explanation || 'Sesuai materi pokok.').trim().slice(0, 2000),
        updatedAt: nowIso,
        status: sanitizeStatus(x.status, 'draft'),
      });
    }
    questions = mapped;
  }

  let examSchedules: CmsExamScheduleItem[] = prev.examSchedules || [];
  if (Array.isArray(body.examSchedules)) {
    const mapped: CmsExamScheduleItem[] = [];
    for (let i = 0; i < Math.min(body.examSchedules.length, 200); i++) {
      const raw = body.examSchedules[i];
      if (!raw || typeof raw !== 'object') continue;
      const x = raw as Record<string, unknown>;
      const title = String(x.title || '').trim().slice(0, 120);
      if (!title) {
        return { ok: false, error: `Judul paket/jadwal ujian ke-${i + 1} wajib diisi.` };
      }
      const modeRaw = String(x.mode || 'exam') as ExamMode;
      const mode: ExamMode = VALID_EXAM_MODES.has(modeRaw) ? modeRaw : 'exam';
      mapped.push({
        id: String(x.id || `cms-exam-${Date.now()}-${i}`).trim().slice(0, 64),
        title,
        gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
        subjectId: String(x.subjectId || 'matematika').trim().slice(0, 48),
        examDate: String(x.examDate || nowIso.slice(0, 10)).trim().slice(0, 20),
        startsAtWib: typeof x.startsAtWib === 'string' && x.startsAtWib.trim() ? x.startsAtWib.trim().slice(0, 32) : undefined,
        endsAtWib: typeof x.endsAtWib === 'string' && x.endsAtWib.trim() ? x.endsAtWib.trim().slice(0, 32) : undefined,
        mode,
        durationMinutes: Math.max(5, Math.min(180, Math.round(Number(x.durationMinutes) || 20))),
        questionCount: Math.max(3, Math.min(100, Math.round(Number(x.questionCount) || 15))),
        questionIds: Array.isArray(x.questionIds)
          ? x.questionIds.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 100)
          : undefined,
        maxAttempts: Math.max(1, Math.min(99, Math.round(Number(x.maxAttempts) || 3))),
        showExplanationAfter: typeof x.showExplanationAfter === 'boolean' ? x.showExplanationAfter : true,
        targetClassIds: Array.isArray(x.targetClassIds)
          ? x.targetClassIds.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 40)
          : undefined,
        targetGradeIds: Array.isArray(x.targetGradeIds)
          ? x.targetGradeIds.map((g) => String(g || '').trim()).filter(Boolean).slice(0, 20)
          : undefined,
        curriculumId: typeof x.curriculumId === 'string' ? x.curriculumId.slice(0, 40) : undefined,
        semester: Number(x.semester) === 2 ? 2 : 1,
        notes: typeof x.notes === 'string' ? x.notes.trim().slice(0, 300) : undefined,
        createdByRole: x.createdByRole === 'teacher' ? 'teacher' : 'admin',
        createdByAccountId: typeof x.createdByAccountId === 'string' ? x.createdByAccountId.slice(0, 64) : undefined,
        status: sanitizeStatus(x.status, 'draft'),
      });
    }
    examSchedules = mapped;
  }

  const subChapters: CmsSubChapterRecord[] = Array.isArray(body.subChapters)
    ? (body.subChapters as Record<string, unknown>[])
        .filter((x) => x && typeof x === 'object')
        .slice(0, 300)
        .map((x, idx) => ({
          id: String(x.id || `sub-${idx + 1}`).trim().slice(0, 64),
          chapterId: String(x.chapterId || '').trim().slice(0, 64),
          subjectId: String(x.subjectId || 'matematika').trim().slice(0, 48),
          gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
          title: String(x.title || 'Sub-bab Baru').trim().slice(0, 120),
          order: Math.max(1, Math.round(Number(x.order) || idx + 1)),
          status: sanitizeStatus(x.status, 'published'),
        }))
    : prev.subChapters || [];

  const topics: CmsTopicRecord[] = Array.isArray(body.topics)
    ? (body.topics as Record<string, unknown>[])
        .filter((x) => x && typeof x === 'object')
        .slice(0, 500)
        .map((x, idx) => ({
          id: String(x.id || `topic-${idx + 1}`).trim().slice(0, 64),
          chapterId: String(x.chapterId || '').trim().slice(0, 64),
          subChapterId: typeof x.subChapterId === 'string' ? x.subChapterId.trim().slice(0, 64) : undefined,
          subjectId: String(x.subjectId || 'matematika').trim().slice(0, 48),
          gradeId: String(x.gradeId || 'sd-4').trim().slice(0, 24),
          title: String(x.title || 'Topik Baru').trim().slice(0, 120),
          order: Math.max(1, Math.round(Number(x.order) || idx + 1)),
          practicePackageId: typeof x.practicePackageId === 'string' ? x.practicePackageId.trim().slice(0, 64) : undefined,
          status: sanitizeStatus(x.status, 'published'),
        }))
    : prev.topics || [];

  const gsRaw =
    body.gameSettings && typeof body.gameSettings === 'object'
      ? (body.gameSettings as Record<string, unknown>)
      : null;

  const gameSettings: CmsGameSettings = gsRaw
    ? {
        academicYear: String(gsRaw.academicYear || prev.gameSettings.academicYear).slice(0, 20),
        sundayEventEnabled:
          typeof gsRaw.sundayEventEnabled === 'boolean'
            ? gsRaw.sundayEventEnabled
            : prev.gameSettings.sundayEventEnabled,
        sundayMinBadges: Math.max(
          1,
          Math.min(14, Math.round(Number(gsRaw.sundayMinBadges) || limits.minBadgesDefault)),
        ),
        sundayMaxCoins: Math.max(
          500,
          Math.min(20000, Math.round(Number(gsRaw.sundayMaxCoins) || limits.maxCoinsDefault)),
        ),
        dailyQuestBonusMultiplier: Math.max(
          1,
          Math.min(3, Number(gsRaw.dailyQuestBonusMultiplier) || 1),
        ),
      }
    : prev.gameSettings;

  return {
    ok: true,
    cms: {
      version: Math.max(2, (prev.version || 1) + 1),
      updatedAt: nowIso,
      educationLevels: validateAndMapLevels(body.educationLevels),
      academicYears: validateAndMapYears(body.academicYears),
      curricula: validateAndMapCurricula(body.curricula),
      semesters: validateAndMapSemesters(body.semesters),
      subChapters,
      topics,
      subjects: validateAndMapSubjects(body.subjects),
      chapters,
      questions,
      examSchedules,
      gameSettings,
    },
  };
}

export function filterCmsForPublic(cms: CmsStore): CmsStore {
  return {
    ...cms,
    educationLevels: (cms.educationLevels || []).filter((l) => l.status === 'published'),
    curricula: (cms.curricula || []).filter((c) => c.status === 'published'),
    semesters: (cms.semesters || []).filter((s) => s.status === 'published'),
    subChapters: (cms.subChapters || []).filter((s) => s.status === 'published'),
    topics: (cms.topics || []).filter((t) => t.status === 'published'),
    subjects: (cms.subjects || []).filter((s) => s.status === 'published'),
    chapters: (cms.chapters || [])
      .filter((c) => c.status === 'published')
      .sort((a, b) => (a.order || 999) - (b.order || 999)),
    questions: (cms.questions || []).filter((q) => q.status === 'published'),
    examSchedules: (cms.examSchedules || []).filter((e) => e.status === 'published'),
  };
}

export interface ParsedImportBundle {
  preview: PortalImportPreviewResponse;
  csvResults?: QuizResultPayload[];
  backupPayload?: {
    students: Record<string, unknown>[];
    results: QuizResultPayload[];
    config?: Record<string, unknown>;
    learning?: { byStudentId?: Record<string, unknown> };
  };
  cmsPayload?: Partial<CmsStore>;
}

export function parseAndValidateImportBundle(params: {
  format: 'csv' | 'json';
  contentText: string;
  existingStudents: StudentProfileRecord[];
  existingResults: QuizResultPayload[];
  existingCms: CmsStore;
}): ParsedImportBundle {
  const { format, contentText, existingStudents, existingResults, existingCms } = params;
  const trimmed = String(contentText || '').trim();
  const rowErrors: PortalImportRowError[] = [];
  const duplicates: PortalImportDuplicateInfo[] = [];

  if (!trimmed) {
    return {
      preview: {
        ok: false,
        format,
        detectedKind: format === 'csv' ? 'csv_results' : 'backup_json',
        totalRows: 0,
        validCount: 0,
        newCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        requiresOverwriteConfirmation: false,
        rowErrors: [{ rowNumber: 0, field: 'file', message: 'File impor kosong.' }],
        duplicates: [],
        summaryLines: ['File tidak berisi data apa pun.'],
      },
    };
  }

  if (format === 'csv') {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        preview: {
          ok: false,
          format: 'csv',
          detectedKind: 'csv_results',
          totalRows: 0,
          validCount: 0,
          newCount: 0,
          duplicateCount: 0,
          errorCount: 1,
          requiresOverwriteConfirmation: false,
          rowErrors: [{ rowNumber: 1, field: 'header', message: 'CSV harus memiliki baris header dan minimal 1 baris data.' }],
          duplicates: [],
          summaryLines: ['Header CSV tidak lengkap.'],
        },
      };
    }

    const header: string[] = parseCsvLine(lines[0]).map((h: string) => h.trim().toLowerCase());
    const idxDate = header.findIndex((h: string) => h.includes('tanggal') || h.includes('waktu') || h.includes('date'));
    const idxName = header.findIndex((h: string) => h.includes('nama') || h.includes('student'));
    const idxSubject = header.findIndex((h: string) => h.includes('mapel') || h.includes('pelajaran') || h.includes('subject'));
    const idxScore = header.findIndex((h: string) => h.includes('skor') || h.includes('nilai') || h.includes('score'));
    const idxCorrect = header.findIndex((h: string) => h.includes('benar') || h.includes('correct'));
    const idxTotal = header.findIndex((h: string) => h.includes('total') || h.includes('soal'));
    const idxXp = header.findIndex((h: string) => h === 'xp' || h.includes('xp'));
    const idxCoins = header.findIndex((h: string) => h.includes('koin') || h.includes('coin'));
    const idxMode = header.findIndex((h: string) => h.includes('mode') || h.includes('level') || h.includes('pos'));

    if (idxName === -1 || idxSubject === -1 || idxScore === -1) {
      return {
        preview: {
          ok: false,
          format: 'csv',
          detectedKind: 'csv_results',
          totalRows: lines.length - 1,
          validCount: 0,
          newCount: 0,
          duplicateCount: 0,
          errorCount: 1,
          requiresOverwriteConfirmation: false,
          rowErrors: [
            {
              rowNumber: 1,
              field: 'header',
              message: 'Kolom wajib CSV (Nama Siswa, Mata Pelajaran, Skor/Nilai) tidak ditemukan.',
              rawPreview: lines[0].slice(0, 120),
            },
          ],
          duplicates: [],
          summaryLines: ['Format kolom CSV tidak dikenali.'],
        },
      };
    }

    const existingSigs = new Set(existingResults.map((r) => makeResultDedupSignature(r)));
    const parsedResults: QuizResultPayload[] = [];
    let newCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const studentName = String(cols[idxName] || '').trim().replace(/\s+/g, ' ');
      const subjectTitle = String(cols[idxSubject] || '').trim();
      const scoreNum = Number(String(cols[idxScore] || '').replace(/[^\d.-]/g, ''));

      if (studentName.length < 2) {
        rowErrors.push({
          rowNumber: i + 1,
          field: 'nama',
          message: 'Nama siswa minimal 2 karakter.',
          rawPreview: lines[i].slice(0, 100),
        });
        continue;
      }
      if (!subjectTitle) {
        rowErrors.push({
          rowNumber: i + 1,
          field: 'mapel',
          message: 'Mata pelajaran kosong.',
          rawPreview: lines[i].slice(0, 100),
        });
        continue;
      }
      if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > 100) {
        rowErrors.push({
          rowNumber: i + 1,
          field: 'skor',
          message: `Nilai skor "${cols[idxScore]}" harus antara 0–100.`,
          rawPreview: lines[i].slice(0, 100),
        });
        continue;
      }

      const subjectId = mapSubjectTitleToId(subjectTitle);
      const rawDate = idxDate !== -1 ? String(cols[idxDate] || '').trim() : '';
      let completedAt = new Date().toISOString();
      if (rawDate) {
        const directMs = Date.parse(rawDate);
        if (Number.isFinite(directMs)) {
          completedAt = new Date(directMs).toISOString();
        } else {
          const m = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,]+(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?)?$/);
          if (m) {
            const [, dd, mm, yyyy, hh = '12', mi = '00', ss = '00'] = m;
            const iso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${hh.padStart(2, '0')}:${mi.padStart(2, '0')}:${ss.padStart(2, '0')}+07:00`;
            if (Number.isFinite(Date.parse(iso))) {
              completedAt = new Date(iso).toISOString();
            }
          }
        }
      }

      const modeText = idxMode !== -1 ? String(cols[idxMode] || '').toLowerCase() : '';
      const mode: 'inti' | 'lengkap' = modeText.includes('lengkap') || modeText.includes('komplit') ? 'lengkap' : 'inti';
      const xpEarned = idxXp !== -1 ? Math.max(0, Math.round(Number(cols[idxXp]) || 0)) : Math.round(scoreNum * 2);
      const coinsEarned = idxCoins !== -1 ? Math.max(0, Math.round(Number(cols[idxCoins]) || 0)) : Math.round(scoreNum / 2);
      const totalGraded = idxTotal !== -1 ? Math.max(1, Math.round(Number(cols[idxTotal]) || 10)) : 10;
      const correctCount = idxCorrect !== -1 ? Math.max(0, Math.min(totalGraded, Math.round(Number(cols[idxCorrect]) || 0))) : Math.round((scoreNum / 100) * totalGraded);

      const rec: QuizResultPayload = {
        id: `res-imp-${Date.parse(completedAt)}-${i}`,
        studentId: makeCanonicalStudentId(studentName),
        studentName,
        subjectId,
        subjectTitle,
        mode,
        levelId: mode === 'lengkap' ? 'komplit' : 'pos-1',
        levelTitle: idxMode !== -1 && cols[idxMode] ? String(cols[idxMode]).trim() : 'Impor CSV',
        score: Math.round(scoreNum),
        correctCount,
        totalGraded,
        stars: scoreNum >= 85 ? 3 : scoreNum >= 65 ? 2 : 1,
        xpEarned,
        coinsEarned,
        improvementDelta: 0,
        rankingPoints: Math.round(scoreNum),
        maxStreak: 0,
        durationSeconds: 180,
        weakTopics: [],
        strongTopics: [],
        uraianCount: 0,
        completedAt,
      };

      const sig = makeResultDedupSignature(rec);
      if (existingSigs.has(sig)) {
        duplicates.push({
          kind: 'result',
          key: sig,
          label: `${studentName} · ${subjectTitle} (${Math.round(scoreNum)})`,
        });
      } else {
        newCount++;
      }
      parsedResults.push(rec);
    }

    return {
      preview: {
        ok: rowErrors.length === 0,
        format: 'csv',
        detectedKind: 'csv_results',
        totalRows: lines.length - 1,
        validCount: parsedResults.length,
        newCount,
        duplicateCount: duplicates.length,
        errorCount: rowErrors.length,
        requiresOverwriteConfirmation: duplicates.length > 0,
        rowErrors: rowErrors.slice(0, 30),
        duplicates: duplicates.slice(0, 30),
        summaryLines: [
          `Total baris data CSV: ${lines.length - 1}`,
          `Baris valid: ${parsedResults.length} (${newCount} baru, ${duplicates.length} duplikat terdeteksi)`,
          `Baris error validasi: ${rowErrors.length}`,
        ],
      },
      csvResults: parsedResults,
    };
  }

  // JSON branch
  let parsedJson: Record<string, unknown>;
  try {
    const rawObj = JSON.parse(trimmed);
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
      throw new Error('Root JSON harus berupa object.');
    }
    parsedJson = rawObj as Record<string, unknown>;
  } catch (err) {
    return {
      preview: {
        ok: false,
        format: 'json',
        detectedKind: 'backup_json',
        totalRows: 0,
        validCount: 0,
        newCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        requiresOverwriteConfirmation: false,
        rowErrors: [
          {
            rowNumber: 1,
            field: 'json',
            message: err instanceof Error ? `JSON tidak valid: ${err.message}` : 'File JSON rusak.',
          },
        ],
        duplicates: [],
        summaryLines: ['Gagal membaca struktur JSON.'],
      },
    };
  }

  // Detect CMS JSON vs Backup JSON
  const looksLikeCms =
    (Array.isArray(parsedJson.chapters) ||
      Array.isArray(parsedJson.questions) ||
      Array.isArray(parsedJson.examSchedules)) &&
    !Array.isArray(parsedJson.students);

  if (looksLikeCms) {
    const existingIds = new Set([
      ...(existingCms.chapters || []).map((c) => c.id),
      ...(existingCms.questions || []).map((q) => q.id),
      ...(existingCms.examSchedules || []).map((e) => e.id),
    ]);
    const incomingChapters = Array.isArray(parsedJson.chapters) ? parsedJson.chapters : [];
    const incomingQuestions = Array.isArray(parsedJson.questions) ? parsedJson.questions : [];
    const incomingSchedules = Array.isArray(parsedJson.examSchedules) ? parsedJson.examSchedules : [];
    const total = incomingChapters.length + incomingQuestions.length + incomingSchedules.length;

    let validCount = 0;
    let newCount = 0;
    [...incomingChapters, ...incomingQuestions, ...incomingSchedules].forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        rowErrors.push({ rowNumber: idx + 1, field: 'item', message: 'Entri CMS bukan object.' });
        return;
      }
      const rec = item as Record<string, unknown>;
      if (!isValidSafeMediaUrl(rec.mediaUrl) || !isValidSafeMediaUrl(rec.imageUrl)) {
        rowErrors.push({ rowNumber: idx + 1, field: 'mediaUrl', message: 'URL media/gambar tidak aman atau tidak valid.' });
        return;
      }
      validCount++;
      const id = String(rec.id || '').trim();
      if (id && existingIds.has(id)) {
        duplicates.push({ kind: 'cms_item', key: id, label: String(rec.title || rec.prompt || id).slice(0, 60) });
      } else {
        newCount++;
      }
    });

    return {
      preview: {
        ok: rowErrors.length === 0,
        format: 'json',
        detectedKind: 'cms_json',
        totalRows: total,
        validCount,
        newCount,
        duplicateCount: duplicates.length,
        errorCount: rowErrors.length,
        requiresOverwriteConfirmation: duplicates.length > 0,
        rowErrors: rowErrors.slice(0, 30),
        duplicates: duplicates.slice(0, 30),
        summaryLines: [
          `Paket Konten CMS JSON terdeteksi (${incomingChapters.length} materi, ${incomingQuestions.length} soal, ${incomingSchedules.length} paket ujian).`,
          `Item valid: ${validCount}, Duplikat ID: ${duplicates.length}, Error: ${rowErrors.length}`,
        ],
      },
      cmsPayload: parsedJson as Partial<CmsStore>,
    };
  }

  // Backup JSON branch
  const rawStudents = Array.isArray(parsedJson.students) ? parsedJson.students : [];
  const rawResults = Array.isArray(parsedJson.results) ? parsedJson.results : [];
  if (rawStudents.length === 0 && rawResults.length === 0) {
    return {
      preview: {
        ok: false,
        format: 'json',
        detectedKind: 'backup_json',
        totalRows: 0,
        validCount: 0,
        newCount: 0,
        duplicateCount: 0,
        errorCount: 1,
        requiresOverwriteConfirmation: false,
        rowErrors: [{ rowNumber: 1, field: 'students/results', message: 'JSON harus memuat array students atau results.' }],
        duplicates: [],
        summaryLines: ['Struktur JSON cadangan tidak dikenali.'],
      },
    };
  }

  const existingStuKeys = new Set(existingStudents.map((s) => getUsernameKey(s.name)));
  const existingResSigs = new Set(existingResults.map((r) => makeResultDedupSignature(r)));

  const validStudents: Record<string, unknown>[] = [];
  const validResults: QuizResultPayload[] = [];
  let newCount = 0;

  rawStudents.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rowErrors.push({ rowNumber: idx + 1, field: 'student', message: 'Entri siswa bukan object.' });
      return;
    }
    const obj = raw as Record<string, unknown>;
    const name = String(obj.name || '').trim();
    if (name.length < 2) {
      rowErrors.push({ rowNumber: idx + 1, field: 'students.name', message: 'Nama siswa minimal 2 huruf.' });
      return;
    }
    validStudents.push(obj);
    const k = getUsernameKey(name);
    if (existingStuKeys.has(k)) {
      duplicates.push({ kind: 'student', key: k, label: `Siswa: ${name}` });
    } else {
      newCount++;
    }
  });

  rawResults.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rowErrors.push({ rowNumber: idx + 1, field: 'result', message: 'Entri hasil kuis bukan object.' });
      return;
    }
    const r = raw as QuizResultPayload;
    if (!r.studentName || !r.subjectId || typeof r.score !== 'number') {
      rowErrors.push({ rowNumber: idx + 1, field: 'results', message: 'Hasil kuis wajib memiliki studentName, subjectId, dan score.' });
      return;
    }
    validResults.push(r);
    const sig = makeResultDedupSignature(r);
    if (existingResSigs.has(sig)) {
      duplicates.push({ kind: 'result', key: sig, label: `${r.studentName} · ${r.subjectTitle || r.subjectId}` });
    } else {
      newCount++;
    }
  });

  return {
    preview: {
      ok: rowErrors.length === 0,
      format: 'json',
      detectedKind: 'backup_json',
      totalRows: rawStudents.length + rawResults.length,
      validCount: validStudents.length + validResults.length,
      newCount,
      duplicateCount: duplicates.length,
      errorCount: rowErrors.length,
      requiresOverwriteConfirmation: duplicates.length > 0 || validStudents.length > 0,
      rowErrors: rowErrors.slice(0, 30),
      duplicates: duplicates.slice(0, 30),
      summaryLines: [
        `Backup JSON: ${validStudents.length} profil siswa & ${validResults.length} riwayat sesi kuis.`,
        `Duplikat terdeteksi: ${duplicates.length}. Error validasi: ${rowErrors.length}.`,
      ],
    },
    backupPayload: {
      students: validStudents,
      results: validResults,
      config: parsedJson.config && typeof parsedJson.config === 'object' ? (parsedJson.config as Record<string, unknown>) : undefined,
      learning: parsedJson.learning && typeof parsedJson.learning === 'object' ? (parsedJson.learning as { byStudentId?: Record<string, unknown> }) : undefined,
    },
  };
}

function escapeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildSafeResultsCsvExport(results: QuizResultPayload[]): string {
  const headers = [
    'Tanggal (WIB)',
    'Nama Siswa',
    'Mata Pelajaran',
    'Mode',
    'Pos / Paket',
    'Skor',
    'Benar',
    'Total Soal',
    'XP Didapat',
    'Koin Didapat',
    'Durasi (Detik)',
  ];
  const rows = results.map((r) => {
    const wib = new Date(r.completedAt).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return [
      escapeCsvCell(wib),
      escapeCsvCell(r.studentName),
      escapeCsvCell(r.subjectTitle),
      escapeCsvCell(r.mode),
      escapeCsvCell(r.levelTitle || r.levelId || '-'),
      escapeCsvCell(r.score),
      escapeCsvCell(r.correctCount),
      escapeCsvCell(r.totalGraded),
      escapeCsvCell(r.xpEarned),
      escapeCsvCell(r.coinsEarned),
      escapeCsvCell(r.durationSeconds),
    ].join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
