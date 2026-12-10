import fs from 'fs';
import path from 'path';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { writeJsonAtomic } from './atomicFs';
import {
  computeFairRankingPoints,
  computeFairSubjectXpSummary,
  getLevelInfo,
  inferStageIdFromResult,
  normalizeStudentAttemptsFairXpAndCoins,
} from '../src/utils/leveling';
import { SHOP_CATALOG } from '../src/data/shopCatalog';
import {
  SUNDAY_EVEN_WEEK_REWARD_IDS,
  SUNDAY_EVENT_ACHIEVEMENT_ID,
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_REWARD_FRAME_ID,
  getEarnedSundayRewardBundles,
} from '../src/data/sundayEvent';
import { detectEarnedAchievementIds } from '../src/utils/achievements';
import {
  DEVELOPER_STUDENT_ID,
  DEVELOPER_USERNAME_KEY,
  isDeveloperStudent,
} from '../src/utils/developer';
export { DEVELOPER_STUDENT_ID, DEVELOPER_USERNAME_KEY, isDeveloperStudent };
import {
  SYNC_APOLOGY_CUTOFF_ISO,
  SYNC_APOLOGY_CYCLE_KEY,
  SYNC_APOLOGY_QUEST_ID,
  SYNC_APOLOGY_REWARD_COINS,
  computeClaimedQuestCoins,
} from '../src/utils/quests';
import type { LearningProgressStore, StudentLearningProgress } from '../src/types/platform';
import type { QuizResultRecord, StudentProfile } from '../src/types/quiz';

const SHOP_PRICE_MAP: Record<string, number> = Object.fromEntries(
  SHOP_CATALOG.map((item) => [item.id, item.price]),
);

export function computeUnlockedSpendCoins(
  unlockedItems: string[],
  shopDiscountSaved: number = 0,
): number {
  const set = new Set(unlockedItems);
  let total = 0;
  for (const id of set) {
    if (id === 'av_bg_dragon_lair' && set.has('av_pet_dragon_fire')) {
      continue; // auto-unlocked free bonus with Dragon Fire Pet
    }
    total += SHOP_PRICE_MAP[id] || 0;
  }
  return Math.max(0, total - Math.max(0, Math.round(Number(shopDiscountSaved) || 0)));
}

export const LATEST_CSV_FILENAME = 'rapor-belajar-kelas4-2026-12-05_91ec6242.csv';
export const DELETED_STUDENTS_FILENAME = 'deleted-students.json';
export const BASELINE_NORMALIZED_SYNC_ISO = '2026-12-05T05:31:29.047Z';
export const BASELINE_NORMALIZED_SYNC_WIB = '05 Desember 2026 · 12:31 WIB';

export interface Avatar3DRecord {
  skinTone: string;
  hairOrHat: string;
  glasses: string;
  face: string;
  shirt: string;
  pants: string;
  backItem: string;
  background: string;
  pet: string;
  equippedEmote: string;
}

export interface StudentProfileRecord {
  id: string;
  name: string;
  coins: number;
  totalCoinsEarned: number;
  shopDiscountSaved?: number;
  totalXp: number;
  unlockedItems: string[];
  equippedAccessory: string;
  equippedFrame: string;
  avatar3d: Avatar3DRecord;
  clearedLevels: Record<string, string[]>;
  achievements?: string[];
  gradeId?: string;
  gradeLocked?: boolean;
  lockToken: string;
  recoveryPinSalt?: string;
  recoveryPinHash?: string;
  createdAt: string;
}

export interface QuizResultPayload {
  id: string;
  studentId?: string;
  studentName: string;
  subjectId: string;
  subjectTitle: string;
  mode: 'inti' | 'lengkap';
  levelId?: string;
  levelTitle?: string;
  score: number;
  correctCount: number;
  totalGraded: number;
  stars: number;
  xpEarned: number;
  baseXpAttempted?: number;
  xpStatus?: 'completed_first_attempt' | 'repeat_no_xp';
  xpCappedReason?: 'stage_claimed' | 'subject_completed';
  coinsEarned?: number;
  coinsCappedReason?: 'repeat_stage_no_farm' | 'event_cap_5000';
  improvementDelta?: number;
  rankingPoints?: number;
  maxStreak: number;
  durationSeconds: number;
  weakTopics: string[];
  strongTopics: string[];
  uraianCount: number;
  completedAt: string;
}

export interface StudentSyncPreview {
  id: string;
  name: string;
  level: number;
  levelTitle: string;
  totalXp: number;
  coins: number;
  sessionsCount: number;
  gradeId?: string;
  equippedFrame: string;
  avatar3d: Avatar3DRecord;
  hasRecoveryPin?: boolean;
}

export interface UsernameSyncSummary {
  csvPath: string | null;
  csvRowsParsed: number;
  addedCsvResults: number;
  backupFilesMerged: number;
  addedBackupResults: number;
  mergedDuplicateStudents: number;
  reboundResults: number;
  xpNormalizedCount: number;
  coinsNormalizedCount: number;
  totalStudents: number;
  totalResults: number;
  baselineNormalizedAt: string;
  baselineNormalizedWib: string;
  syncedAt: string;
  studentsSummary: Array<{
    id: string;
    name: string;
    totalXp: number;
    level: number;
    levelTitle: string;
    coins: number;
    sessionsCount: number;
    completedXpSubjects: number;
    achievementsCount: number;
  }>;
}

export interface StudentPassportPayload {
  student?: Partial<StudentProfileRecord> | null;
  results?: QuizResultPayload[];
  learning?: Partial<StudentLearningProgress> | null;
  lockToken?: string;
}

export function normalizeStudentName(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 40);
}

export function getUsernameKey(raw: string): string {
  return normalizeStudentName(raw).toLowerCase();
}

export function makeCanonicalStudentId(name: string): string {
  const cleaned = normalizeStudentName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `stu-${cleaned || Date.now()}`;
}

export function generateLockToken(): string {
  return randomBytes(16).toString('hex');
}

function timingSafeEqualToken(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = createHash('sha256').update(a, 'utf8').digest();
  const hashB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

export function hashRecoveryPin(pin: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(pin, salt, 32).toString('hex');
  return { salt, hash };
}

export function verifyRecoveryPin(pin: string, salt?: string, hash?: string): boolean {
  if (!pin || !salt || !hash) return false;
  try {
    const derived = scryptSync(pin, salt, 32);
    const expected = Buffer.from(hash, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function getDefaultAvatarForName(name: string): Avatar3DRecord {
  const shirts = ['shirt_sky', 'shirt_emerald', 'shirt_amber', 'shirt_rose'];
  const hairs = ['hair_spiky', 'hair_bob', 'hair_curly'];
  const tones = ['tone_warm', 'tone_fair', 'tone_tan'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  return {
    skinTone: tones[abs % tones.length],
    hairOrHat: hairs[abs % hairs.length],
    glasses: 'glasses_none',
    face: 'face_happy',
    shirt: shirts[abs % shirts.length],
    pants: 'pants_navy',
    backItem: 'back_none',
    background: 'bg_sky_arena',
    pet: 'pet_none',
    equippedEmote: 'idle',
  };
}

export function resolveAvatar3d(
  name: string,
  partial?: Partial<Avatar3DRecord> | null,
): Avatar3DRecord {
  const fallback = getDefaultAvatarForName(name || 'Juara');
  if (!partial || typeof partial !== 'object') return fallback;
  return {
    skinTone: typeof partial.skinTone === 'string' ? partial.skinTone : fallback.skinTone,
    hairOrHat: typeof partial.hairOrHat === 'string' ? partial.hairOrHat : fallback.hairOrHat,
    glasses: typeof partial.glasses === 'string' ? partial.glasses : fallback.glasses,
    face: typeof partial.face === 'string' ? partial.face : fallback.face,
    shirt: typeof partial.shirt === 'string' ? partial.shirt : fallback.shirt,
    pants: typeof partial.pants === 'string' ? partial.pants : fallback.pants,
    backItem: typeof partial.backItem === 'string' ? partial.backItem : fallback.backItem,
    background:
      typeof partial.background === 'string' ? partial.background : fallback.background,
    pet: typeof partial.pet === 'string' ? partial.pet : fallback.pet,
    equippedEmote:
      typeof partial.equippedEmote === 'string'
        ? partial.equippedEmote
        : fallback.equippedEmote,
  };
}

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function mapSubjectTitleToId(title: string): string {
  const lower = String(title || '').toLowerCase();
  if (lower.includes('misi mystery drop') || lower.includes('misi jum')) return 'misi-jumat';
  if (lower.includes('event') || lower.includes('minggu berkah')) return 'event-minggu';
  if (
    lower.includes('modul 1') ||
    lower.includes('fisiologi & genetika') ||
    lower.includes('biologi sel')
  ) {
    return 'smp8-biologi-sel';
  }
  if (
    lower.includes('modul 2') ||
    lower.includes('klasifikasi, dna') ||
    lower.includes('bioteknologi')
  ) {
    return 'smp8-ekologi-biotek';
  }
  if (lower.includes('modul 3') || lower.includes('mekanika, fluida')) {
    return 'smp8-mekanika-fluida';
  }
  if (lower.includes('modul 4') || lower.includes('optik, induksi')) {
    return 'smp8-listrik-optik-antariksa';
  }
  if (lower.includes('osn ipa smp')) return 'smp8-biologi-sel';
  if (lower.includes('matematika')) return 'matematika';
  if (lower.includes('bahasa indonesia')) return 'bahasa-indonesia';
  if (lower.includes('ipas')) return 'ipas';
  if (lower.includes('bahasa inggris')) return 'bahasa-inggris';
  if (lower.includes('pancasila')) return 'pendidikan-pancasila';
  if (lower.includes('pjok')) return 'pjok';
  if (lower.includes('seni musik')) return 'seni-musik';
  if (lower.includes('bahasa jawa')) return 'bahasa-jawa';
  if (lower.includes('akidah')) return 'akidah-akhlak';
  if (lower.includes('fikih')) return 'fikih';
  if (lower.includes('hadis') || lower.includes('qur')) return 'quran-hadis';
  if (lower.includes('arab')) return 'bahasa-arab';
  if (lower.includes('ski')) return 'ski';
  if (lower.includes('aswaja')) return 'aswaja';
  return 'matematika';
}

function extractDateStampScore(filename: string): number {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(filename);
  if (!m) return 0;
  return Number(`${m[1]}${m[2]}${m[3]}`) || 0;
}

export function resolveLatestCsvPath(rootDir: string, explicitPath?: string): string | null {
  if (explicitPath && fs.existsSync(explicitPath)) {
    return explicitPath;
  }
  const candidateDirs = [
    path.join(rootDir, 'public', 'assets', 'aistudio'),
    path.join(rootDir, 'data'),
  ];
  const entries: Array<{ full: string; dateScore: number; mtimeMs: number; size: number }> = [];
  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const lower = f.toLowerCase();
      if (!lower.endsWith('.csv') || !lower.startsWith('rapor-belajar')) continue;
      const full = path.join(dir, f);
      try {
        const st = fs.statSync(full);
        if (!st.isFile()) continue;
        entries.push({
          full,
          dateScore: extractDateStampScore(f),
          mtimeMs: st.mtimeMs,
          size: st.size,
        });
      } catch {
        // ignore stat errors
      }
    }
  }
  if (entries.length > 0) {
    entries.sort(
      (a, b) =>
        b.dateScore - a.dateScore || b.mtimeMs - a.mtimeMs || b.size - a.size,
    );
    return entries[0].full;
  }
  const fallback = path.join(rootDir, 'public', 'assets', 'aistudio', LATEST_CSV_FILENAME);
  return fs.existsSync(fallback) ? fallback : null;
}

export function resolveBackupJsonPaths(rootDir: string): string[] {
  const candidateDirs = [
    path.join(rootDir, 'public', 'assets', 'aistudio'),
    path.join(rootDir, 'data'),
  ];
  const ignoredNames = new Set([
    'cms.json',
    'config.json',
    'students.json',
    'results.json',
    'learning.json',
    DELETED_STUDENTS_FILENAME,
  ]);
  const entries: Array<{ full: string; dateScore: number; mtimeMs: number }> = [];
  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const lower = f.toLowerCase();
      if (!lower.endsWith('.json') || ignoredNames.has(lower)) continue;
      if (!lower.startsWith('backup-')) continue;
      const full = path.join(dir, f);
      try {
        const st = fs.statSync(full);
        if (!st.isFile()) continue;
        entries.push({
          full,
          dateScore: extractDateStampScore(f),
          mtimeMs: st.mtimeMs,
        });
      } catch {
        // ignore stat errors
      }
    }
  }
  entries.sort((a, b) => a.dateScore - b.dateScore || a.mtimeMs - b.mtimeMs);
  return entries.map((e) => e.full);
}

export function makeResultDedupSignature(r: {
  studentName: string;
  subjectId: string;
  score: number;
  durationSeconds: number;
  levelTitle?: string;
  completedAt?: string;
}): string {
  const tsMs = r.completedAt ? Date.parse(r.completedAt) : NaN;
  const tsSec = Number.isFinite(tsMs) ? Math.floor(tsMs / 1000) : 0;
  return `${getUsernameKey(r.studentName)}|${r.subjectId}|${Math.round(Number(r.score) || 0)}|${Math.round(Number(r.durationSeconds) || 0)}|${String(r.levelTitle || '').trim()}|${tsSec}`;
}

function mergeClearedLevels(
  base: Record<string, string[]>,
  extra?: Record<string, string[]> | null,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [subId, arr] of Object.entries(base || {})) {
    out[subId] = Array.from(new Set(Array.isArray(arr) ? arr.map(String) : []));
  }
  for (const [subId, arr] of Object.entries(extra || {})) {
    if (!Array.isArray(arr)) continue;
    out[subId] = Array.from(new Set([...(out[subId] || []), ...arr.map(String)]));
  }
  return out;
}

export function isCustomAvatar(av?: Partial<Avatar3DRecord> | null): boolean {
  if (!av) return false;
  return Boolean(
    (av.pet && av.pet !== 'pet_none') ||
      (av.background && av.background !== 'bg_sky_arena') ||
      (av.backItem && av.backItem !== 'back_none') ||
      (av.glasses && av.glasses !== 'glasses_none') ||
      (av.equippedEmote && av.equippedEmote !== 'idle'),
  );
}

function readJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readLearningStoreFile(rootDir: string): LearningProgressStore {
  const file = path.join(rootDir, 'data', 'learning.json');
  if (!fs.existsSync(file)) return { byStudentId: {} };
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LearningProgressStore>;
    if (parsed && parsed.byStudentId && typeof parsed.byStudentId === 'object') {
      return { byStudentId: parsed.byStudentId };
    }
  } catch {
    // ignore parse error
  }
  return { byStudentId: {} };
}

function mergeLearningProgressEntry(
  base: StudentLearningProgress | undefined,
  extra: Partial<StudentLearningProgress> | undefined | null,
  fallbackGradeId: string = 'sd-4',
): StudentLearningProgress {
  const mergedTopics = Array.from(
    new Set([
      ...(Array.isArray(base?.completedTopics) ? base!.completedTopics.map(String) : []),
      ...(Array.isArray(extra?.completedTopics) ? extra!.completedTopics.map(String) : []),
    ]),
  );

  const mergedClaimedQuests: Record<string, string[]> = {};
  for (const src of [base?.claimedQuests, extra?.claimedQuests]) {
    if (!src || typeof src !== 'object') continue;
    for (const [cycleKey, list] of Object.entries(src)) {
      if (!Array.isArray(list)) continue;
      mergedClaimedQuests[cycleKey] = Array.from(
        new Set([...(mergedClaimedQuests[cycleKey] || []), ...list.map(String)]),
      );
    }
  }

  const mergedRewards: Record<string, number> = {
    ...(base?.claimedQuestRewards && typeof base.claimedQuestRewards === 'object'
      ? base.claimedQuestRewards
      : {}),
  };
  if (extra?.claimedQuestRewards && typeof extra.claimedQuestRewards === 'object') {
    for (const [k, v] of Object.entries(extra.claimedQuestRewards)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        mergedRewards[k] = Math.max(mergedRewards[k] || 0, Math.round(v));
      }
    }
  }

  const baseTs = base?.updatedAt ? Date.parse(base.updatedAt) : 0;
  const extraTs = extra?.updatedAt ? Date.parse(extra.updatedAt) : 0;
  const updatedAt =
    extraTs > baseTs && extra?.updatedAt
      ? extra.updatedAt
      : base?.updatedAt || extra?.updatedAt || new Date().toISOString();

  return {
    gradeLevel:
      (typeof base?.gradeLevel === 'string' && base.gradeLevel) ||
      (typeof extra?.gradeLevel === 'string' && extra.gradeLevel) ||
      fallbackGradeId,
    completedTopics: mergedTopics,
    claimedQuests: mergedClaimedQuests,
    ...(Object.keys(mergedRewards).length > 0 ? { claimedQuestRewards: mergedRewards } : {}),
    updatedAt,
  };
}

function ensureSyncApologyCompensationEntry(
  store: LearningProgressStore,
  studentId: string,
  gradeId: string = 'sd-4',
  createdAt?: string,
): boolean {
  if (!studentId || isDeveloperStudent({ id: studentId })) return false;
  if (createdAt) {
    const createdMs = Date.parse(createdAt);
    const cutoffMs = Date.parse(SYNC_APOLOGY_CUTOFF_ISO);
    if (!Number.isNaN(createdMs) && !Number.isNaN(cutoffMs) && createdMs > cutoffMs) {
      return false;
    }
  }

  const current: StudentLearningProgress = store.byStudentId[studentId] || {
    gradeLevel: /^(sd|smp|sma)-\d{1,2}$/.test(gradeId) ? gradeId : 'sd-4',
    completedTopics: [],
    claimedQuests: {},
    updatedAt: new Date().toISOString(),
  };

  const cycleList = Array.isArray(current.claimedQuests?.[SYNC_APOLOGY_CYCLE_KEY])
    ? current.claimedQuests[SYNC_APOLOGY_CYCLE_KEY]
    : [];
  const rewardKey = `${SYNC_APOLOGY_CYCLE_KEY}:${SYNC_APOLOGY_QUEST_ID}`;
  const hasQuest = cycleList.includes(SYNC_APOLOGY_QUEST_ID);
  const hasReward = current.claimedQuestRewards?.[rewardKey] === SYNC_APOLOGY_REWARD_COINS;

  if (hasQuest && hasReward) {
    return false;
  }

  store.byStudentId[studentId] = {
    ...current,
    gradeLevel:
      typeof current.gradeLevel === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(current.gradeLevel)
        ? current.gradeLevel
        : /^(sd|smp|sma)-\d{1,2}$/.test(gradeId)
          ? gradeId
          : 'sd-4',
    claimedQuests: {
      ...(current.claimedQuests || {}),
      [SYNC_APOLOGY_CYCLE_KEY]: Array.from(new Set([...cycleList, SYNC_APOLOGY_QUEST_ID])),
    },
    claimedQuestRewards: {
      ...(current.claimedQuestRewards || {}),
      [rewardKey]: SYNC_APOLOGY_REWARD_COINS,
    },
    updatedAt: new Date().toISOString(),
  };
  return true;
}

export function readDeletedUsernames(rootDir: string): string[] {
  const file = path.join(rootDir, 'data', DELETED_STUDENTS_FILENAME);
  const raw = readJsonArray<string | { usernameKey?: string; name?: string }>(file);
  const out = new Set<string>();
  for (const entry of raw) {
    const str =
      typeof entry === 'string'
        ? entry
        : String(entry?.usernameKey || entry?.name || '');
    const key = getUsernameKey(str);
    if (key) out.add(key);
  }
  return Array.from(out);
}

export function writeDeletedUsernames(rootDir: string, keys: string[]): string[] {
  const dataDir = path.join(rootDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const unique = Array.from(
    new Set(keys.map((k) => getUsernameKey(k)).filter(Boolean)),
  );
  writeJsonAtomic(path.join(dataDir, DELETED_STUDENTS_FILENAME), unique);
  return unique;
}

export function addDeletedUsernameTombstone(rootDir: string, username: string): string[] {
  const key = getUsernameKey(username);
  const current = readDeletedUsernames(rootDir);
  if (!key || current.includes(key)) return current;
  return writeDeletedUsernames(rootDir, [...current, key]);
}

export function removeDeletedUsernameTombstone(rootDir: string, username: string): string[] {
  const key = getUsernameKey(username);
  const current = readDeletedUsernames(rootDir);
  if (!key || !current.includes(key)) return current;
  return writeDeletedUsernames(
    rootDir,
    current.filter((k) => k !== key),
  );
}

export function buildStudentSyncPreview(
  stu: StudentProfileRecord,
  allResults: QuizResultPayload[],
): StudentSyncPreview {
  const key = getUsernameKey(stu.name);
  const stuResults = allResults.filter(
    (r) => r.studentId === stu.id || getUsernameKey(r.studentName) === key,
  );
  const fair = computeFairSubjectXpSummary(stuResults);
  const effectiveXp = stuResults.length > 0 ? fair.totalFairXp : stu.totalXp || 0;
  const gradeId = stu.gradeId || 'sd-4';
  const lvl = getLevelInfo(effectiveXp, gradeId);
  return {
    id: stu.id,
    name: stu.name,
    level: lvl.level,
    levelTitle: lvl.title,
    totalXp: effectiveXp,
    coins: stu.coins,
    sessionsCount: stuResults.length,
    gradeId,
    equippedFrame: stu.equippedFrame || 'frame_default',
    avatar3d: resolveAvatar3d(stu.name, stu.avatar3d),
    hasRecoveryPin: Boolean(stu.recoveryPinHash),
  };
}

/**
 * Portable Username-Based Sync Engine:
 * 1. Normalizes & deduplicates student accounts by username (canonical ID `stu-<slug>`).
 * 2. Imports any missing sessions from the latest attached ASAS CSV idempotently (no double coins).
 * 3. Rebinds all historical quiz results to each student's canonical username ID.
 * 4. Recomputes fair 1x-per-stage/subject XP so level & ranking progression stay 100% fair across hosts.
 */
export function syncStudentsAndResultsByUsername(
  rootDir: string,
  options?: { csvPath?: string; dryRun?: boolean },
): UsernameSyncSummary {
  const dataDir = path.join(rootDir, 'data');
  const studentsFile = path.join(dataDir, 'students.json');
  const resultsFile = path.join(dataDir, 'results.json');

  if (!options?.dryRun) {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(studentsFile)) writeJsonAtomic(studentsFile, []);
    if (!fs.existsSync(resultsFile)) writeJsonAtomic(resultsFile, []);
  }

  const rawStudents = readJsonArray<StudentProfileRecord>(studentsFile);
  const rawResults = readJsonArray<QuizResultPayload>(resultsFile);
  const deletedSet = new Set(readDeletedUsernames(rootDir));
  const learningStore = readLearningStoreFile(rootDir);

  // Clean tombstoned student keys from learningStore
  let learningChanged = false;
  for (const lKey of Object.keys(learningStore.byStudentId)) {
    const bareNameKey = lKey.replace(/^stu-/, '').replace(/-/g, ' ');
    if (deletedSet.has(getUsernameKey(bareNameKey)) || deletedSet.has(getUsernameKey(lKey))) {
      delete learningStore.byStudentId[lKey];
      learningChanged = true;
    }
  }

  const mergeStudentRecordIntoMap = (
    map: Map<string, StudentProfileRecord>,
    raw: Partial<StudentProfileRecord>,
    optionsMerge?: { fromBackup?: boolean },
  ): boolean => {
    const cleanName = normalizeStudentName(raw.name || '');
    if (!cleanName) return false;
    const key = getUsernameKey(cleanName);
    if (deletedSet.has(key)) return false;
    const canonicalId = makeCanonicalStudentId(cleanName);
    const isDevRecord = isDeveloperStudent({ id: canonicalId, name: cleanName });

    const resolvedGradeId =
      typeof raw.gradeId === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(raw.gradeId)
        ? raw.gradeId
        : 'sd-4';
    const resolvedGradeLocked = isDevRecord ? false : raw.gradeLocked !== false;

    const normalized: StudentProfileRecord = {
      id: canonicalId,
      name: cleanName,
      coins: Math.max(0, Math.round(Number(raw.coins) || 0)),
      totalCoinsEarned: Math.max(
        0,
        Math.round(Number(raw.totalCoinsEarned ?? raw.coins) || 0),
      ),
      shopDiscountSaved: Math.max(0, Math.round(Number(raw.shopDiscountSaved) || 0)),
      totalXp: Math.max(0, Math.round(Number(raw.totalXp) || 0)),
      unlockedItems: Array.from(
        new Set(Array.isArray(raw.unlockedItems) ? raw.unlockedItems.map(String) : []),
      ),
      equippedAccessory:
        typeof raw.equippedAccessory === 'string' ? raw.equippedAccessory : 'none',
      equippedFrame:
        typeof raw.equippedFrame === 'string' && raw.equippedFrame
          ? raw.equippedFrame
          : 'frame_default',
      avatar3d: resolveAvatar3d(cleanName, raw.avatar3d),
      clearedLevels: mergeClearedLevels({}, raw.clearedLevels),
      achievements: Array.isArray(raw.achievements)
        ? Array.from(new Set(raw.achievements.map(String).filter(Boolean)))
        : [],
      gradeId: resolvedGradeId,
      gradeLocked: resolvedGradeLocked,
      lockToken:
        typeof raw.lockToken === 'string' && raw.lockToken.trim()
          ? raw.lockToken.trim()
          : generateLockToken(),
      ...(typeof raw.recoveryPinSalt === 'string' &&
      raw.recoveryPinSalt &&
      typeof raw.recoveryPinHash === 'string' &&
      raw.recoveryPinHash
        ? {
            recoveryPinSalt: raw.recoveryPinSalt,
            recoveryPinHash: raw.recoveryPinHash,
          }
        : {}),
      createdAt:
        typeof raw.createdAt === 'string' && raw.createdAt
          ? raw.createdAt
          : new Date().toISOString(),
    };

    const existing = map.get(key);
    if (!existing) {
      map.set(key, normalized);
      return false;
    }

    // Never downgrade active Developer customization/lockToken from backup snapshots
    if (isDevRecord && optionsMerge?.fromBackup) {
      return false;
    }

    const mergedItems = Array.from(
      new Set([...existing.unlockedItems, ...normalized.unlockedItems]),
    );
    const incomingRicherProgress =
      optionsMerge?.fromBackup &&
      normalized.unlockedItems.length > existing.unlockedItems.length;
    const preferIncomingAvatar =
      incomingRicherProgress ||
      (isCustomAvatar(normalized.avatar3d) && !isCustomAvatar(existing.avatar3d));
    const preferIncomingFrame =
      (incomingRicherProgress && normalized.equippedFrame !== 'frame_default') ||
      (normalized.equippedFrame !== 'frame_default' &&
        existing.equippedFrame === 'frame_default');
    const olderCreated =
      new Date(normalized.createdAt).getTime() < new Date(existing.createdAt).getTime()
        ? normalized.createdAt
        : existing.createdAt;

    const resolvedPinSalt = existing.recoveryPinSalt || normalized.recoveryPinSalt;
    const resolvedPinHash = existing.recoveryPinHash || normalized.recoveryPinHash;

    map.set(key, {
      ...existing,
      id: canonicalId,
      name: existing.name.length >= normalized.name.length ? existing.name : normalized.name,
      coins: Math.max(existing.coins, normalized.coins),
      totalCoinsEarned: Math.max(existing.totalCoinsEarned, normalized.totalCoinsEarned),
      shopDiscountSaved: Math.max(
        existing.shopDiscountSaved || 0,
        normalized.shopDiscountSaved || 0,
      ),
      unlockedItems: mergedItems,
      equippedFrame: preferIncomingFrame ? normalized.equippedFrame : existing.equippedFrame,
      avatar3d: preferIncomingAvatar ? normalized.avatar3d : existing.avatar3d,
      clearedLevels: mergeClearedLevels(existing.clearedLevels, normalized.clearedLevels),
      achievements: Array.from(
        new Set([...(existing.achievements || []), ...(normalized.achievements || [])]),
      ),
      gradeId: existing.gradeId || normalized.gradeId || 'sd-4',
      gradeLocked: isDevRecord
        ? false
        : (existing.gradeLocked ?? normalized.gradeLocked ?? true),
      lockToken: existing.lockToken || normalized.lockToken,
      ...(resolvedPinSalt && resolvedPinHash
        ? { recoveryPinSalt: resolvedPinSalt, recoveryPinHash: resolvedPinHash }
        : {}),
      createdAt: olderCreated,
    });
    return true;
  };

  // 1. Normalize & merge duplicate student records by username key (excluding deleted tombstones)
  const byUsername = new Map<string, StudentProfileRecord>();
  let mergedDuplicateStudents = 0;

  for (const raw of rawStudents) {
    if (mergeStudentRecordIntoMap(byUsername, raw)) {
      mergedDuplicateStudents++;
    }
  }

  // 2. Deduplicate existing results and collect signatures (skip tombstoned usernames)
  const dedupedResults: QuizResultPayload[] = [];
  const seenSignatures = new Set<string>();
  const seenIds = new Set<string>();

  for (const r of rawResults) {
    const cleanName = normalizeStudentName(r.studentName || '');
    if (!cleanName) continue;
    if (deletedSet.has(getUsernameKey(cleanName))) continue;
    const sig = makeResultDedupSignature({ ...r, studentName: cleanName });
    if (seenSignatures.has(sig) || (r.id && seenIds.has(r.id))) continue;
    seenSignatures.add(sig);
    if (r.id) seenIds.add(r.id);
    dedupedResults.push({
      ...r,
      studentName: cleanName,
      studentId: makeCanonicalStudentId(cleanName),
    });
  }

  // 2b. Auto-integrate attached backup JSON files from public/assets/aistudio & data/ (oldest -> newest)
  const backupJsonPaths = resolveBackupJsonPaths(rootDir);
  let backupFilesMerged = 0;
  let addedBackupResults = 0;

  for (const bPath of backupJsonPaths) {
    try {
      const rawJson = fs.readFileSync(bPath, 'utf8');
      const parsed = JSON.parse(rawJson) as {
        students?: Partial<StudentProfileRecord>[];
        results?: QuizResultPayload[];
        learning?: Partial<LearningProgressStore>;
        deletedUsernames?: string[];
      };
      if (!parsed || typeof parsed !== 'object') continue;
      backupFilesMerged++;
      if (Array.isArray(parsed.deletedUsernames)) {
        for (const del of parsed.deletedUsernames) {
          const dk = getUsernameKey(String(del || ''));
          if (dk && dk !== DEVELOPER_USERNAME_KEY) {
            deletedSet.add(dk);
          }
        }
      }

      if (Array.isArray(parsed.students)) {
        for (const bs of parsed.students) {
          if (!bs || typeof bs !== 'object') continue;
          mergeStudentRecordIntoMap(byUsername, bs, { fromBackup: true });
        }
      }

      if (Array.isArray(parsed.results)) {
        for (const br of parsed.results) {
          if (!br || typeof br !== 'object') continue;
          const cleanName = normalizeStudentName(br.studentName || '');
          if (!cleanName || !br.subjectId) continue;
          const key = getUsernameKey(cleanName);
          if (deletedSet.has(key)) continue;
          if (isDeveloperStudent({ id: br.studentId, name: cleanName })) continue;
          const sig = makeResultDedupSignature({ ...br, studentName: cleanName });
          if (seenSignatures.has(sig) || (br.id && seenIds.has(br.id))) continue;
          seenSignatures.add(sig);
          if (br.id) seenIds.add(br.id);
          dedupedResults.push({
            ...br,
            studentName: cleanName,
            studentId: makeCanonicalStudentId(cleanName),
          });
          addedBackupResults++;
        }
      }

      if (parsed.learning?.byStudentId && typeof parsed.learning.byStudentId === 'object') {
        for (const [sid, lEntry] of Object.entries(parsed.learning.byStudentId)) {
          if (!lEntry || typeof lEntry !== 'object') continue;
          const bareNameKey = sid.replace(/^stu-/, '').replace(/-/g, ' ');
          if (deletedSet.has(getUsernameKey(bareNameKey)) || deletedSet.has(getUsernameKey(sid))) {
            continue;
          }
          const stuMatch = Array.from(byUsername.values()).find(
            (s) => s.id === sid || getUsernameKey(s.name) === getUsernameKey(bareNameKey),
          );
          const targetId = stuMatch?.id || sid;
          learningStore.byStudentId[targetId] = mergeLearningProgressEntry(
            learningStore.byStudentId[targetId],
            lEntry,
            stuMatch?.gradeId || 'sd-4',
          );
          learningChanged = true;
        }
      }
    } catch {
      // ignore malformed backup JSON
    }
  }

  // Ensure any active student appearing in results.json has a profile
  for (const r of dedupedResults) {
    const key = getUsernameKey(r.studentName);
    if (deletedSet.has(key)) continue;
    if (!byUsername.has(key)) {
      const cleanName = normalizeStudentName(r.studentName);
      byUsername.set(key, {
        id: makeCanonicalStudentId(cleanName),
        name: cleanName,
        coins: Math.max(0, Math.round(Number(r.coinsEarned) || 0)),
        totalCoinsEarned: Math.max(0, Math.round(Number(r.coinsEarned) || 0)),
        totalXp: 0,
        unlockedItems: [],
        equippedAccessory: 'none',
        equippedFrame: 'frame_default',
        avatar3d: getDefaultAvatarForName(cleanName),
        clearedLevels: {},
        gradeId: r.subjectId.startsWith('smp8-') ? 'smp-8' : 'sd-4',
        gradeLocked: true,
        lockToken: generateLockToken(),
        createdAt: r.completedAt || new Date().toISOString(),
      });
    }
  }

  // 3. Parse latest CSV and import missing sessions idempotently
  const csvPath = resolveLatestCsvPath(rootDir, options?.csvPath);
  let csvRowsParsed = 0;
  let addedCsvResults = 0;

  if (csvPath && fs.existsSync(csvPath)) {
    const rawCsv = fs.readFileSync(csvPath, 'utf8');
    const lines = rawCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 12) continue;
      csvRowsParsed++;

      const [
        dateStr,
        rawName,
        subjectTitle,
        levelTitle,
        scoreStr,
        rankPtsStr,
        coinsStr,
        correctStr,
        totalStr,
        xpStr,
        streakStr,
        durationStr,
        weakStr,
      ] = cols;

      const cleanName = normalizeStudentName(rawName || '');
      if (!cleanName) continue;
      const key = getUsernameKey(cleanName);
      if (deletedSet.has(key)) continue;

      const subjectId = mapSubjectTitleToId(subjectTitle);
      const score = Math.max(0, Math.min(100, Math.round(Number(scoreStr) || 0)));
      const maxStreak = Math.max(0, Math.round(Number(streakStr) || 0));
      const rankingPoints = computeFairRankingPoints(score, maxStreak);
      const coinsEarned = Math.max(0, Math.round(Number(coinsStr) || 0));
      const correctCount = Math.max(0, Math.round(Number(correctStr) || 0));
      const totalGraded = Math.max(1, Math.round(Number(totalStr) || 1));
      const xpEarned = Math.max(0, Math.round(Number(xpStr) || 0));
      const _ignoredCsvRank = rankPtsStr;
      const durationSeconds = Math.max(0, Math.round(Number(durationStr) || 0));
      const weakTopics = (weakStr || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

      const levelLower = (levelTitle || '').toLowerCase();
      let mode: 'inti' | 'lengkap' = 'inti';
      let levelId = 'pos-1';
      if (levelLower.includes('paket komplit')) {
        mode = 'lengkap';
        levelId = 'komplit';
      } else if (levelLower.includes('pos bos') || levelLower.includes('pos 5')) {
        mode = 'lengkap';
        levelId = 'boss';
      } else if (levelLower.includes('pos 4')) {
        levelId = 'pos-4';
      } else if (levelLower.includes('pos 3')) {
        levelId = 'pos-3';
      } else if (levelLower.includes('pos 2')) {
        levelId = 'pos-2';
      }

      let completedAt = new Date().toISOString();
      const dtMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4}),\s*(\d{1,2})[.:](\d{2})[.:](\d{2})$/.exec(
        (dateStr || '').trim(),
      );
      if (dtMatch) {
        const [, rawDd, rawMm, yyyy, rawHh, min, ss] = dtMatch;
        const dd = rawDd.padStart(2, '0');
        const mm = rawMm.padStart(2, '0');
        const hh = rawHh.padStart(2, '0');
        const parsed = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}+07:00`);
        if (!Number.isNaN(parsed.getTime())) {
          completedAt = parsed.toISOString();
        }
      }

      const sig = makeResultDedupSignature({
        studentName: cleanName,
        subjectId,
        score,
        durationSeconds,
        levelTitle,
        completedAt,
      });
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      let stu = byUsername.get(key);
      if (!stu) {
        stu = {
          id: makeCanonicalStudentId(cleanName),
          name: cleanName,
          coins: 0,
          totalCoinsEarned: 0,
          totalXp: 0,
          unlockedItems: [],
          equippedAccessory: 'none',
          equippedFrame: 'frame_default',
          avatar3d: getDefaultAvatarForName(cleanName),
          clearedLevels: {},
          gradeId: subjectId.startsWith('smp8-') ? 'smp-8' : 'sd-4',
          gradeLocked: true,
          lockToken: generateLockToken(),
          createdAt: completedAt,
        };
        byUsername.set(key, stu);
      }

      stu.coins += coinsEarned;
      stu.totalCoinsEarned += coinsEarned;
      if (score >= 60) {
        const prev = stu.clearedLevels[subjectId] || [];
        if (!prev.includes(levelId)) {
          stu.clearedLevels = {
            ...stu.clearedLevels,
            [subjectId]: [...prev, levelId],
          };
        }
      }

      dedupedResults.push({
        id: `res-csv-${Date.parse(completedAt)}-${i}`,
        studentId: stu.id,
        studentName: stu.name,
        subjectId,
        subjectTitle,
        mode,
        levelId,
        levelTitle,
        score,
        correctCount,
        totalGraded,
        stars: score >= 85 ? 3 : score >= 65 ? 2 : 1,
        xpEarned,
        coinsEarned,
        improvementDelta: Math.max(0, rankingPoints - score - Math.min(20, maxStreak * 2)),
        rankingPoints,
        maxStreak,
        durationSeconds,
        weakTopics,
        strongTopics: [],
        uraianCount: mode === 'lengkap' ? 1 : 0,
        completedAt,
      });
      addedCsvResults++;
    }
  }

  // 4. Rebind every result strictly to canonical username profile, audit repeat farming & normalize fair XP + Coins
  let reboundResults = 0;
  let xpNormalizedCount = 0;
  let coinsNormalizedCount = 0;
  const resultsByUsername = new Map<string, QuizResultPayload[]>();

  for (const r of dedupedResults) {
    const key = getUsernameKey(r.studentName);
    const stu = byUsername.get(key);
    const canonicalId = stu?.id || makeCanonicalStudentId(r.studentName);
    const canonicalName = stu?.name || normalizeStudentName(r.studentName);
    if (r.studentId !== canonicalId || r.studentName !== canonicalName) {
      reboundResults++;
    }
    const nextRec: QuizResultPayload = {
      ...r,
      studentId: canonicalId,
      studentName: canonicalName,
    };
    const arr = resultsByUsername.get(key);
    if (arr) arr.push(nextRec);
    else resultsByUsername.set(key, [nextRec]);
  }

  const normalizedAllResults: QuizResultPayload[] = [];
  const finalStudents: StudentProfileRecord[] = [];
  const studentsSummary: UsernameSyncSummary['studentsSummary'] = [];

  for (const [key, stu] of byUsername.entries()) {
    const stuResults = resultsByUsername.get(key) || [];
    const audit = normalizeStudentAttemptsFairXpAndCoins(stuResults);
    xpNormalizedCount += audit.xpNormalizedCount;
    coinsNormalizedCount += audit.coinsNormalizedCount;
    normalizedAllResults.push(...audit.normalizedAttempts);

    const fairSummary = computeFairSubjectXpSummary(audit.normalizedAttempts);
    const fairXp =
      audit.normalizedAttempts.length > 0
        ? audit.totalFairXp
        : Math.max(0, stu.totalXp || 0);

    const isDev = isDeveloperStudent(stu);
    if (!isDev && ensureSyncApologyCompensationEntry(learningStore, stu.id, stu.gradeId || 'sd-4', stu.createdAt)) {
      learningChanged = true;
    }
    const stuLearning = learningStore.byStudentId[stu.id];
    const claimedQuestCoins = computeClaimedQuestCoins(stuLearning);
    const spentCoins = computeUnlockedSpendCoins(
      stu.unlockedItems || [],
      stu.shopDiscountSaved || 0,
    );
    const quizFairCoins =
      audit.normalizedAttempts.length > 0 ? audit.totalFairCoinsEarned : 0;
    const fairTotalCoinsEarned = isDev
      ? Math.max(0, stu.totalCoinsEarned || stu.coins || 0)
      : audit.normalizedAttempts.length > 0 || claimedQuestCoins > 0
        ? quizFairCoins + claimedQuestCoins
        : Math.max(0, stu.totalCoinsEarned || stu.coins || 0);
    const fairCurrentCoins = isDev
      ? Math.max(0, stu.coins || 0)
      : audit.normalizedAttempts.length > 0 || claimedQuestCoins > 0 || spentCoins > 0
        ? Math.max(0, fairTotalCoinsEarned - spentCoins)
        : Math.max(0, stu.coins || 0);

    // Ensure clearedLevels reflects all passing sessions
    const nextCleared: Record<string, string[]> = mergeClearedLevels({}, stu.clearedLevels);
    for (const r of audit.normalizedAttempts) {
      if (r.score >= 60) {
        const stg = inferStageIdFromResult(r);
        const list = nextCleared[r.subjectId] || [];
        if (!list.includes(stg)) {
          nextCleared[r.subjectId] = [...list, stg];
        }
      }
    }

    const sundayRewardInfo = getEarnedSundayRewardBundles(
      audit.normalizedAttempts as unknown as QuizResultRecord[],
      nextCleared[SUNDAY_EVENT_ID],
    );
    const clearedAllSundayStages = sundayRewardInfo.clearedAll;
    const baseItemsWithoutPrematureEvenSunday = isDev
      ? stu.unlockedItems || []
      : (stu.unlockedItems || []).filter(
          (id) =>
            sundayRewardInfo.hasEvenWeekClear || !SUNDAY_EVEN_WEEK_REWARD_IDS.includes(id),
        );
    const nextUnlockedItems = clearedAllSundayStages
      ? Array.from(
          new Set([...baseItemsWithoutPrematureEvenSunday, ...sundayRewardInfo.earnedItemIds]),
        )
      : baseItemsWithoutPrematureEvenSunday;
    const resolvedFrame =
      clearedAllSundayStages && (!stu.equippedFrame || stu.equippedFrame === 'frame_default')
        ? SUNDAY_EVENT_REWARD_FRAME_ID
        : stu.equippedFrame;

    const baseStu: StudentProfileRecord = {
      ...stu,
      coins: fairCurrentCoins,
      totalCoinsEarned: fairTotalCoinsEarned,
      totalXp: fairXp,
      unlockedItems: nextUnlockedItems,
      equippedFrame: resolvedFrame,
      clearedLevels: nextCleared,
      gradeId: stu.gradeId || 'sd-4',
      gradeLocked: isDev ? false : (stu.gradeLocked !== false),
    };

    const earnedAchievementIds = detectEarnedAchievementIds(
      audit.normalizedAttempts as unknown as QuizResultRecord[],
      80,
      baseStu as unknown as StudentProfile,
    );

    const updatedStu: StudentProfileRecord = {
      ...baseStu,
      achievements: Array.from(
        new Set([
          ...(stu.achievements || []),
          ...earnedAchievementIds,
          ...(clearedAllSundayStages ? [SUNDAY_EVENT_ACHIEVEMENT_ID] : []),
        ]),
      ),
    };
    finalStudents.push(updatedStu);

    if (!isDev) {
      const lvl = getLevelInfo(fairXp, updatedStu.gradeId);
      studentsSummary.push({
        id: updatedStu.id,
        name: updatedStu.name,
        totalXp: fairXp,
        level: lvl.level,
        levelTitle: lvl.title,
        coins: updatedStu.coins,
        sessionsCount: audit.normalizedAttempts.length,
        completedXpSubjects: fairSummary.completedXpSubjects.length,
        achievementsCount: updatedStu.achievements?.length || 0,
      });
    }
  }

  const sortedResults = normalizedAllResults.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );

  studentsSummary.sort((a, b) => b.totalXp - a.totalXp || b.coins - a.coins);

  if (!options?.dryRun) {
    writeJsonAtomic(studentsFile, finalStudents);
    writeJsonAtomic(resultsFile, sortedResults.slice(0, 2500));
    if (learningChanged) {
      writeJsonAtomic(path.join(dataDir, 'learning.json'), learningStore);
    }
  }

  return {
    csvPath,
    csvRowsParsed,
    addedCsvResults,
    backupFilesMerged,
    addedBackupResults,
    mergedDuplicateStudents,
    reboundResults,
    xpNormalizedCount,
    coinsNormalizedCount,
    totalStudents: finalStudents.length,
    totalResults: sortedResults.length,
    baselineNormalizedAt: BASELINE_NORMALIZED_SYNC_ISO,
    baselineNormalizedWib: BASELINE_NORMALIZED_SYNC_WIB,
    syncedAt: new Date().toISOString(),
    studentsSummary,
  };
}

/**
 * Merges a portable client username passport (saved in browser localStorage) into the server
 * whenever a student opens the app on a fresh host or switches devices by username.
 */
export function mergeStudentPassportByUsername(
  rootDir: string,
  params: {
    username: string;
    passport?: StudentPassportPayload | null;
    starterAvatar?: Partial<Avatar3DRecord> | null;
    gradeId?: string | null;
    confirmSync?: boolean;
    autoResume?: boolean;
    isAuthorizedActor?: boolean;
    recoveryPin?: string;
    initialRecoveryPin?: string;
    loginOnly?: boolean;
  },
): {
  status:
    | 'synced'
    | 'created'
    | 'needs_confirm'
    | 'pin_required'
    | 'pin_invalid'
    | 'recovery_required'
    | 'not_found'
    | 'deleted'
    | 'locked';
  student: StudentProfileRecord | null;
  lockToken: string;
  students: StudentProfileRecord[];
  results: QuizResultPayload[];
  learning?: StudentLearningProgress;
  preview?: StudentSyncPreview;
} {
  // Always ensure baseline CSV & canonical IDs are synchronized first
  syncStudentsAndResultsByUsername(rootDir);

  const dataDir = path.join(rootDir, 'data');
  const studentsFile = path.join(dataDir, 'students.json');
  const resultsFile = path.join(dataDir, 'results.json');

  const students = readJsonArray<StudentProfileRecord>(studentsFile);
  const results = readJsonArray<QuizResultPayload>(resultsFile);

  const cleanName = normalizeStudentName(params.username);
  const key = getUsernameKey(cleanName);
  const canonicalId = makeCanonicalStudentId(cleanName);

  // Hard lock Developer username against public registration, resume, or preview inspection
  if (key === DEVELOPER_USERNAME_KEY || isDeveloperStudent({ id: canonicalId, name: cleanName })) {
    return {
      status: 'locked',
      student: null,
      lockToken: '',
      students: students.filter((s) => !isDeveloperStudent(s)),
      results: results.filter((r) => !isDeveloperStudent(r)),
    };
  }

  const deletedSet = new Set(readDeletedUsernames(rootDir));
  const idx = students.findIndex((s) => s.id === canonicalId || getUsernameKey(s.name) === key);

  if (idx === -1 && deletedSet.has(key)) {
    if (params.autoResume) {
      return {
        status: 'deleted',
        student: null,
        lockToken: '',
        students,
        results,
      };
    }
    // User explicitly re-created a fresh account with this username
    removeDeletedUsernameTombstone(rootDir, cleanName);
  }

  const passportStu = params.passport?.student;
  const passportMatchesUser =
    passportStu &&
    ((passportStu.id && passportStu.id === canonicalId) ||
      (passportStu.name && getUsernameKey(passportStu.name) === key));

  const passportResults = Array.isArray(params.passport?.results)
    ? params.passport!.results.filter(
        (r) =>
          r &&
          typeof r === 'object' &&
          (getUsernameKey(r.studentName || '') === key ||
            r.studentId === canonicalId ||
            (passportStu?.id && r.studentId === passportStu.id)),
      )
    : [];

  let updatedResults = [...results];
  const seenSigs = new Set(updatedResults.map((r) => makeResultDedupSignature(r)));
  let addedFromPassport = 0;

  if (idx !== -1) {
    const existing = students[idx];
    const tokenMatches =
      Boolean(params.passport?.lockToken) &&
      timingSafeEqualToken(String(params.passport?.lockToken || ''), existing.lockToken);
    const trimmedPin = typeof params.recoveryPin === 'string' ? params.recoveryPin.trim() : '';
    const pinMatches = Boolean(
      trimmedPin &&
        existing.recoveryPinHash &&
        verifyRecoveryPin(trimmedPin, existing.recoveryPinSalt, existing.recoveryPinHash),
    );
    const allowSync = Boolean(params.isAuthorizedActor || tokenMatches || pinMatches);

    if (!allowSync) {
      const preview = buildStudentSyncPreview(existing, updatedResults);
      if (trimmedPin) {
        return {
          status: existing.recoveryPinHash ? 'pin_invalid' : 'recovery_required',
          student: null,
          lockToken: '',
          students,
          results: updatedResults,
          preview,
        };
      }
      if (params.confirmSync) {
        return {
          status: existing.recoveryPinHash ? 'pin_required' : 'recovery_required',
          student: null,
          lockToken: '',
          students,
          results: updatedResults,
          preview,
        };
      }
      return {
        status: 'needs_confirm',
        student: null,
        lockToken: '',
        students,
        results: updatedResults,
        preview,
      };
    }

    if (passportMatchesUser) {
      for (const pr of passportResults) {
        const normalizedRec: QuizResultPayload = {
          ...pr,
          studentId: canonicalId,
          studentName: cleanName,
        };
        const sig = makeResultDedupSignature(normalizedRec);
        if (!seenSigs.has(sig)) {
          seenSigs.add(sig);
          updatedResults.unshift(normalizedRec);
          addedFromPassport++;
        }
      }
    }

    // Merge optional client avatar/items safely when migrating from an older host where server had fresher or blank customization
    const mergedItems =
      passportMatchesUser && Array.isArray(passportStu?.unlockedItems)
        ? Array.from(new Set([...existing.unlockedItems, ...passportStu!.unlockedItems.map(String)]))
        : existing.unlockedItems;

    const shouldTakePassportAvatar =
      passportMatchesUser &&
      isCustomAvatar(passportStu?.avatar3d) &&
      !isCustomAvatar(existing.avatar3d);

    const shouldTakePassportFrame =
      passportMatchesUser &&
      passportStu?.equippedFrame &&
      passportStu.equippedFrame !== 'frame_default' &&
      existing.equippedFrame === 'frame_default';

    const stuResultsRaw = updatedResults.filter(
      (r) => r.studentId === existing.id || getUsernameKey(r.studentName) === key,
    );
    const audit = normalizeStudentAttemptsFairXpAndCoins(stuResultsRaw);
    const auditById = new Map(audit.normalizedAttempts.map((a) => [a.id, a]));
    updatedResults = updatedResults.map((r) => auditById.get(r.id) || r);

    const learningStore = readLearningStoreFile(rootDir);
    let learningEntry = learningStore.byStudentId[existing.id];
    let learningUpdatedInMerge = false;
    if (passportMatchesUser && params.passport?.learning) {
      learningEntry = mergeLearningProgressEntry(
        learningEntry,
        params.passport.learning,
        existing.gradeId || 'sd-4',
      );
      learningStore.byStudentId[existing.id] = learningEntry;
      learningUpdatedInMerge = true;
    }
    if (
      !isDeveloperStudent(existing) &&
      ensureSyncApologyCompensationEntry(
        learningStore,
        existing.id,
        existing.gradeId || 'sd-4',
        existing.createdAt,
      )
    ) {
      learningEntry = learningStore.byStudentId[existing.id];
      learningUpdatedInMerge = true;
    }
    if (learningUpdatedInMerge) {
      writeJsonAtomic(path.join(dataDir, 'learning.json'), learningStore);
    }
    const claimedQuestCoins = computeClaimedQuestCoins(learningEntry);

    const nextTotalXp =
      audit.normalizedAttempts.length > 0
        ? audit.totalFairXp
        : Math.max(0, existing.totalXp || 0);
    const mergedDiscountSaved = Math.max(
      existing.shopDiscountSaved || 0,
      passportMatchesUser ? Math.max(0, Math.round(Number(passportStu?.shopDiscountSaved) || 0)) : 0,
    );
    const spentCoins = computeUnlockedSpendCoins(mergedItems, mergedDiscountSaved);
    const quizFairCoins =
      audit.normalizedAttempts.length > 0 ? audit.totalFairCoinsEarned : 0;
    const fairTotalCoinsEarned =
      audit.normalizedAttempts.length > 0 || claimedQuestCoins > 0
        ? quizFairCoins + claimedQuestCoins
        : Math.max(
            existing.totalCoinsEarned,
            passportMatchesUser ? Math.round(Number(passportStu?.totalCoinsEarned) || 0) : 0,
            existing.coins,
          );
    const fairCoins =
      audit.normalizedAttempts.length > 0 || claimedQuestCoins > 0 || spentCoins > 0
        ? Math.max(0, fairTotalCoinsEarned - spentCoins)
        : Math.max(0, existing.coins || 0);

    const mergedCleared = mergeClearedLevels(
      existing.clearedLevels,
      passportMatchesUser ? passportStu?.clearedLevels : undefined,
    );
    const isDevMerge = isDeveloperStudent(existing);
    const sundayRewardInfo = getEarnedSundayRewardBundles(
      audit.normalizedAttempts as unknown as QuizResultRecord[],
      mergedCleared[SUNDAY_EVENT_ID],
    );
    const clearedAllSundayStages = sundayRewardInfo.clearedAll;
    const cleanedMergedItems = isDevMerge
      ? mergedItems
      : mergedItems.filter(
          (id) =>
            sundayRewardInfo.hasEvenWeekClear || !SUNDAY_EVEN_WEEK_REWARD_IDS.includes(id),
        );
    const finalMergedItems = clearedAllSundayStages
      ? Array.from(new Set([...cleanedMergedItems, ...sundayRewardInfo.earnedItemIds]))
      : cleanedMergedItems;

    const baseSynced: StudentProfileRecord = {
      ...existing,
      id: canonicalId,
      unlockedItems: finalMergedItems,
      equippedFrame:
        clearedAllSundayStages &&
        (!shouldTakePassportFrame && (!existing.equippedFrame || existing.equippedFrame === 'frame_default'))
          ? SUNDAY_EVENT_REWARD_FRAME_ID
          : shouldTakePassportFrame
            ? String(passportStu!.equippedFrame)
            : existing.equippedFrame,
      avatar3d: shouldTakePassportAvatar
        ? resolveAvatar3d(existing.name, passportStu!.avatar3d)
        : existing.avatar3d,
      coins: fairCoins,
      totalCoinsEarned: fairTotalCoinsEarned,
      shopDiscountSaved: mergedDiscountSaved,
      clearedLevels: mergedCleared,
      totalXp: nextTotalXp,
      gradeId: existing.gradeId || 'sd-4',
      gradeLocked: isDeveloperStudent(existing) ? false : (existing.gradeLocked !== false),
      achievements: Array.from(
        new Set([
          ...(existing.achievements || []),
          ...(passportMatchesUser && Array.isArray(passportStu?.achievements)
            ? passportStu!.achievements.map(String)
            : []),
          ...(clearedAllSundayStages ? [SUNDAY_EVENT_ACHIEVEMENT_ID] : []),
        ]),
      ),
      lockToken: existing.lockToken || generateLockToken(),
    };

    const evaluatedAchievements = detectEarnedAchievementIds(
      audit.normalizedAttempts as unknown as QuizResultRecord[],
      80,
      baseSynced as unknown as StudentProfile,
    );
    const syncedStudent: StudentProfileRecord = {
      ...baseSynced,
      achievements: Array.from(
        new Set([...(baseSynced.achievements || []), ...evaluatedAchievements]),
      ),
    };

    students[idx] = syncedStudent;
    updatedResults.sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );

    writeJsonAtomic(studentsFile, students);
    if (addedFromPassport > 0 || audit.xpNormalizedCount > 0 || audit.coinsNormalizedCount > 0) {
      writeJsonAtomic(resultsFile, updatedResults.slice(0, 2500));
    }

    return {
      status: 'synced',
      student: syncedStudent,
      lockToken: syncedStudent.lockToken,
      students,
      results: updatedResults,
      learning: learningEntry,
    };
  }

  // Student does not exist on this host yet -> in loginOnly mode do NOT create a duplicate account!
  if (params.loginOnly) {
    return {
      status: 'not_found',
      student: null,
      lockToken: '',
      students,
      results: updatedResults,
    };
  }

  // Create from passport (if migrating hosts) or starter avatar
  if (passportMatchesUser) {
    for (const pr of passportResults) {
      const normalizedRec: QuizResultPayload = {
        ...pr,
        studentId: canonicalId,
        studentName: cleanName,
      };
      const sig = makeResultDedupSignature(normalizedRec);
      if (!seenSigs.has(sig)) {
        seenSigs.add(sig);
        updatedResults.unshift(normalizedRec);
        addedFromPassport++;
      }
    }
  }
  const stuResults = updatedResults.filter(
    (r) => r.studentId === canonicalId || getUsernameKey(r.studentName) === key,
  );
  const fairSummary = computeFairSubjectXpSummary(stuResults);

  const requestedGradeId =
    typeof params.gradeId === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(params.gradeId)
      ? params.gradeId
      : passportMatchesUser &&
          typeof passportStu?.gradeId === 'string' &&
          /^(sd|smp|sma)-\d{1,2}$/.test(passportStu.gradeId)
        ? passportStu.gradeId
        : 'sd-4';

  const createdCreatedAt =
    passportMatchesUser && typeof passportStu?.createdAt === 'string'
      ? passportStu.createdAt
      : new Date().toISOString();

  const createdLearningStore = readLearningStoreFile(rootDir);
  let createdLearning: StudentLearningProgress | undefined = createdLearningStore.byStudentId[canonicalId];
  let createdLearningDirty = false;
  if (passportMatchesUser && params.passport?.learning) {
    createdLearning = mergeLearningProgressEntry(
      createdLearning,
      params.passport.learning,
      requestedGradeId,
    );
    createdLearningStore.byStudentId[canonicalId] = createdLearning;
    createdLearningDirty = true;
  }
  if (
    passportMatchesUser &&
    ensureSyncApologyCompensationEntry(
      createdLearningStore,
      canonicalId,
      requestedGradeId,
      createdCreatedAt,
    )
  ) {
    createdLearning = createdLearningStore.byStudentId[canonicalId];
    createdLearningDirty = true;
  }
  if (createdLearningDirty) {
    writeJsonAtomic(path.join(dataDir, 'learning.json'), createdLearningStore);
  }
  const createdClaimedQuestCoins = computeClaimedQuestCoins(createdLearning);
  const createdDiscountSaved = passportMatchesUser
    ? Math.max(0, Math.round(Number(passportStu?.shopDiscountSaved) || 0))
    : 0;
  const createdUnlockedItems =
    passportMatchesUser && Array.isArray(passportStu?.unlockedItems)
      ? Array.from(new Set(passportStu!.unlockedItems.map(String)))
      : [];
  const createdAudit = normalizeStudentAttemptsFairXpAndCoins(stuResults);
  const createdQuizCoins =
    createdAudit.normalizedAttempts.length > 0 ? createdAudit.totalFairCoinsEarned : 0;
  const createdEarned =
    createdAudit.normalizedAttempts.length > 0 || createdClaimedQuestCoins > 0
      ? createdQuizCoins + createdClaimedQuestCoins
      : passportMatchesUser
        ? Math.max(0, Math.round(Number(passportStu?.totalCoinsEarned ?? passportStu?.coins) || 0))
        : 0;
  const createdSpent = computeUnlockedSpendCoins(createdUnlockedItems, createdDiscountSaved);
  const createdCoins =
    createdAudit.normalizedAttempts.length > 0 || createdClaimedQuestCoins > 0 || createdSpent > 0
      ? Math.max(0, createdEarned - createdSpent)
      : passportMatchesUser
        ? Math.max(0, Math.round(Number(passportStu?.coins) || 0))
        : 0;

  const trimmedInitialPin =
    typeof params.initialRecoveryPin === 'string' && /^\d{4,6}$/.test(params.initialRecoveryPin.trim())
      ? params.initialRecoveryPin.trim()
      : '';
  const initialPinCreds = trimmedInitialPin ? hashRecoveryPin(trimmedInitialPin) : null;

  const created: StudentProfileRecord = {
    id: canonicalId,
    name: cleanName,
    coins: createdCoins,
    totalCoinsEarned: createdEarned,
    shopDiscountSaved: createdDiscountSaved,
    totalXp:
      stuResults.length > 0
        ? fairSummary.totalFairXp
        : passportMatchesUser
          ? Math.max(0, Math.round(Number(passportStu?.totalXp) || 0))
          : 0,
    unlockedItems: createdUnlockedItems,
    equippedAccessory: 'none',
    equippedFrame:
      passportMatchesUser && typeof passportStu?.equippedFrame === 'string'
        ? passportStu.equippedFrame
        : 'frame_default',
    avatar3d: resolveAvatar3d(
      cleanName,
      passportMatchesUser ? passportStu?.avatar3d : params.starterAvatar,
    ),
    clearedLevels: passportMatchesUser
      ? mergeClearedLevels({}, passportStu?.clearedLevels)
      : {},
    achievements:
      passportMatchesUser && Array.isArray(passportStu?.achievements)
        ? Array.from(new Set(passportStu!.achievements.map(String)))
        : [],
    gradeId: requestedGradeId,
    gradeLocked: true,
    lockToken: generateLockToken(),
    ...(initialPinCreds
      ? { recoveryPinSalt: initialPinCreds.salt, recoveryPinHash: initialPinCreds.hash }
      : {}),
    createdAt: createdCreatedAt,
  };

  const nextStudents = [...students, created];
  updatedResults.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );
  writeJsonAtomic(studentsFile, nextStudents);
  if (addedFromPassport > 0) {
    writeJsonAtomic(resultsFile, updatedResults.slice(0, 2500));
  }

  return {
    status: passportMatchesUser ? 'synced' : 'created',
    student: created,
    lockToken: created.lockToken,
    students: nextStudents,
    results: updatedResults,
    learning: createdLearning,
  };
}
