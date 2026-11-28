import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import {
  computeFairRankingPoints,
  computeFairSubjectXpSummary,
  getLevelInfo,
  inferStageIdFromResult,
  normalizeStudentAttemptsFairXpAndCoins,
} from '../src/utils/leveling';
import { SHOP_CATALOG } from '../src/data/shopCatalog';
import { detectEarnedAchievementIds } from '../src/utils/achievements';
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

export const LATEST_CSV_FILENAME = 'rapor-belajar-kelas4-2026-11-28.csv';
export const DELETED_STUDENTS_FILENAME = 'deleted-students.json';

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
  lockToken: string;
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
  equippedFrame: string;
  avatar3d: Avatar3DRecord;
}

export interface UsernameSyncSummary {
  csvPath: string | null;
  csvRowsParsed: number;
  addedCsvResults: number;
  mergedDuplicateStudents: number;
  reboundResults: number;
  xpNormalizedCount: number;
  coinsNormalizedCount: number;
  totalStudents: number;
  totalResults: number;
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

function parseCsvLine(line: string): string[] {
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

export function resolveLatestCsvPath(rootDir: string, explicitPath?: string): string | null {
  if (explicitPath && fs.existsSync(explicitPath)) {
    return explicitPath;
  }
  const assetsDir = path.join(rootDir, 'public', 'assets', 'aistudio');
  const preferred = path.join(assetsDir, LATEST_CSV_FILENAME);
  if (fs.existsSync(preferred)) {
    return preferred;
  }
  if (!fs.existsSync(assetsDir)) return null;
  const csvFiles = fs
    .readdirSync(assetsDir)
    .filter((f) => f.toLowerCase().endsWith('.csv') && f.startsWith('rapor-belajar-kelas4'))
    .map((f) => {
      const full = path.join(assetsDir, f);
      return { full, mtimeMs: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return csvFiles[0]?.full || null;
}

function makeResultDedupSignature(r: {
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
  fs.writeFileSync(
    path.join(dataDir, DELETED_STUDENTS_FILENAME),
    JSON.stringify(unique, null, 2),
    'utf8',
  );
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
  const lvl = getLevelInfo(effectiveXp);
  return {
    id: stu.id,
    name: stu.name,
    level: lvl.level,
    levelTitle: lvl.title,
    totalXp: effectiveXp,
    coins: stu.coins,
    sessionsCount: stuResults.length,
    equippedFrame: stu.equippedFrame || 'frame_default',
    avatar3d: resolveAvatar3d(stu.name, stu.avatar3d),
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
    if (!fs.existsSync(studentsFile)) fs.writeFileSync(studentsFile, '[]', 'utf8');
    if (!fs.existsSync(resultsFile)) fs.writeFileSync(resultsFile, '[]', 'utf8');
  }

  const rawStudents = readJsonArray<StudentProfileRecord>(studentsFile);
  const rawResults = readJsonArray<QuizResultPayload>(resultsFile);
  const deletedSet = new Set(readDeletedUsernames(rootDir));

  // 1. Normalize & merge duplicate student records by username key (excluding deleted tombstones)
  const byUsername = new Map<string, StudentProfileRecord>();
  let mergedDuplicateStudents = 0;

  for (const raw of rawStudents) {
    const cleanName = normalizeStudentName(raw.name || '');
    if (!cleanName) continue;
    const key = getUsernameKey(cleanName);
    if (deletedSet.has(key)) continue;
    const canonicalId = makeCanonicalStudentId(cleanName);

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
      lockToken:
        typeof raw.lockToken === 'string' && raw.lockToken.trim()
          ? raw.lockToken.trim()
          : generateLockToken(),
      createdAt:
        typeof raw.createdAt === 'string' && raw.createdAt
          ? raw.createdAt
          : new Date().toISOString(),
    };

    const existing = byUsername.get(key);
    if (!existing) {
      byUsername.set(key, normalized);
    } else {
      mergedDuplicateStudents++;
      const mergedItems = Array.from(
        new Set([...existing.unlockedItems, ...normalized.unlockedItems]),
      );
      const preferIncomingAvatar =
        isCustomAvatar(normalized.avatar3d) && !isCustomAvatar(existing.avatar3d);
      const preferIncomingFrame =
        normalized.equippedFrame !== 'frame_default' &&
        existing.equippedFrame === 'frame_default';
      const olderCreated =
        new Date(normalized.createdAt).getTime() < new Date(existing.createdAt).getTime()
          ? normalized.createdAt
          : existing.createdAt;

      byUsername.set(key, {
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
        lockToken: existing.lockToken || normalized.lockToken,
        createdAt: olderCreated,
      });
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
      } else if (levelLower.includes('pos bos')) {
        mode = 'lengkap';
        levelId = 'boss';
      } else if (levelLower.includes('pos 3')) {
        levelId = 'pos-3';
      } else if (levelLower.includes('pos 2')) {
        levelId = 'pos-2';
      }

      let completedAt = new Date().toISOString();
      const dtMatch = /^(\d{2})\/(\d{2})\/(\d{4}),\s*(\d{2})\.(\d{2})\.(\d{2})$/.exec(
        (dateStr || '').trim(),
      );
      if (dtMatch) {
        const [, dd, mm, yyyy, hh, min, ss] = dtMatch;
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

    const spentCoins = computeUnlockedSpendCoins(
      stu.unlockedItems || [],
      stu.shopDiscountSaved || 0,
    );
    const fairTotalCoinsEarned =
      audit.normalizedAttempts.length > 0
        ? audit.totalFairCoinsEarned
        : Math.max(0, stu.totalCoinsEarned || stu.coins || 0);
    const fairCurrentCoins =
      audit.normalizedAttempts.length > 0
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

    const baseStu: StudentProfileRecord = {
      ...stu,
      coins: fairCurrentCoins,
      totalCoinsEarned: fairTotalCoinsEarned,
      totalXp: fairXp,
      clearedLevels: nextCleared,
    };

    const earnedAchievementIds = detectEarnedAchievementIds(
      audit.normalizedAttempts as unknown as QuizResultRecord[],
      80,
      baseStu as unknown as StudentProfile,
    );

    const updatedStu: StudentProfileRecord = {
      ...baseStu,
      achievements: Array.from(
        new Set([...(stu.achievements || []), ...earnedAchievementIds]),
      ),
    };
    finalStudents.push(updatedStu);

    const lvl = getLevelInfo(fairXp);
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

  const sortedResults = normalizedAllResults.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );

  studentsSummary.sort((a, b) => b.totalXp - a.totalXp || b.coins - a.coins);

  if (!options?.dryRun) {
    fs.writeFileSync(studentsFile, JSON.stringify(finalStudents, null, 2), 'utf8');
    fs.writeFileSync(
      resultsFile,
      JSON.stringify(sortedResults.slice(0, 2500), null, 2),
      'utf8',
    );
  }

  return {
    csvPath,
    csvRowsParsed,
    addedCsvResults,
    mergedDuplicateStudents,
    reboundResults,
    xpNormalizedCount,
    coinsNormalizedCount,
    totalStudents: finalStudents.length,
    totalResults: sortedResults.length,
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
    confirmSync?: boolean;
    autoResume?: boolean;
  },
): {
  status: 'synced' | 'created' | 'needs_confirm' | 'deleted';
  student: StudentProfileRecord | null;
  lockToken: string;
  students: StudentProfileRecord[];
  results: QuizResultPayload[];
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
        (r) => r && typeof r === 'object' && getUsernameKey(r.studentName || '') === key,
      )
    : [];

  let updatedResults = [...results];
  const seenSigs = new Set(updatedResults.map((r) => makeResultDedupSignature(r)));
  let addedFromPassport = 0;

  if (passportMatchesUser || params.confirmSync) {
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

  if (idx !== -1) {
    const existing = students[idx];
    const tokenMatches =
      Boolean(params.passport?.lockToken) && params.passport?.lockToken === existing.lockToken;
    const allowSync = Boolean(params.confirmSync || tokenMatches || params.autoResume);

    if (!allowSync) {
      return {
        status: 'needs_confirm',
        student: existing,
        lockToken: existing.lockToken,
        students,
        results: updatedResults,
        preview: buildStudentSyncPreview(existing, updatedResults),
      };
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

    const nextTotalXp =
      audit.normalizedAttempts.length > 0
        ? audit.totalFairXp
        : Math.max(0, existing.totalXp || 0);
    const mergedDiscountSaved = Math.max(
      existing.shopDiscountSaved || 0,
      passportMatchesUser ? Math.max(0, Math.round(Number(passportStu?.shopDiscountSaved) || 0)) : 0,
    );
    const spentCoins = computeUnlockedSpendCoins(mergedItems, mergedDiscountSaved);
    const fairTotalCoinsEarned =
      audit.normalizedAttempts.length > 0
        ? audit.totalFairCoinsEarned
        : Math.max(
            existing.totalCoinsEarned,
            passportMatchesUser ? Math.round(Number(passportStu?.totalCoinsEarned) || 0) : 0,
            existing.coins,
          );
    const fairCoins =
      audit.normalizedAttempts.length > 0
        ? Math.max(0, fairTotalCoinsEarned - spentCoins)
        : existing.coins;

    const baseSynced: StudentProfileRecord = {
      ...existing,
      id: canonicalId,
      unlockedItems: mergedItems,
      equippedFrame: shouldTakePassportFrame
        ? String(passportStu!.equippedFrame)
        : existing.equippedFrame,
      avatar3d: shouldTakePassportAvatar
        ? resolveAvatar3d(existing.name, passportStu!.avatar3d)
        : existing.avatar3d,
      coins: fairCoins,
      totalCoinsEarned: fairTotalCoinsEarned,
      shopDiscountSaved: mergedDiscountSaved,
      clearedLevels: mergeClearedLevels(
        existing.clearedLevels,
        passportMatchesUser ? passportStu?.clearedLevels : undefined,
      ),
      totalXp: nextTotalXp,
      achievements: Array.from(
        new Set([
          ...(existing.achievements || []),
          ...(passportMatchesUser && Array.isArray(passportStu?.achievements)
            ? passportStu!.achievements.map(String)
            : []),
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

    fs.writeFileSync(studentsFile, JSON.stringify(students, null, 2), 'utf8');
    if (addedFromPassport > 0 || audit.xpNormalizedCount > 0 || audit.coinsNormalizedCount > 0) {
      fs.writeFileSync(
        resultsFile,
        JSON.stringify(updatedResults.slice(0, 2500), null, 2),
        'utf8',
      );
    }

    return {
      status: 'synced',
      student: syncedStudent,
      lockToken: syncedStudent.lockToken,
      students,
      results: updatedResults,
    };
  }

  // Student does not exist on this host yet -> create from passport (if migrating hosts) or starter avatar
  const stuResults = updatedResults.filter(
    (r) => r.studentId === canonicalId || getUsernameKey(r.studentName) === key,
  );
  const fairSummary = computeFairSubjectXpSummary(stuResults);

  const created: StudentProfileRecord = {
    id: canonicalId,
    name: cleanName,
    coins: passportMatchesUser
      ? Math.max(0, Math.round(Number(passportStu?.coins) || 0))
      : 0,
    totalCoinsEarned: passportMatchesUser
      ? Math.max(0, Math.round(Number(passportStu?.totalCoinsEarned ?? passportStu?.coins) || 0))
      : 0,
    totalXp:
      stuResults.length > 0
        ? fairSummary.totalFairXp
        : passportMatchesUser
          ? Math.max(0, Math.round(Number(passportStu?.totalXp) || 0))
          : 0,
    unlockedItems:
      passportMatchesUser && Array.isArray(passportStu?.unlockedItems)
        ? Array.from(new Set(passportStu!.unlockedItems.map(String)))
        : [],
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
    lockToken: generateLockToken(),
    createdAt:
      passportMatchesUser && typeof passportStu?.createdAt === 'string'
        ? passportStu.createdAt
        : new Date().toISOString(),
  };

  const nextStudents = [...students, created];
  updatedResults.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );
  fs.writeFileSync(studentsFile, JSON.stringify(nextStudents, null, 2), 'utf8');
  if (addedFromPassport > 0) {
    fs.writeFileSync(
      resultsFile,
      JSON.stringify(updatedResults.slice(0, 2500), null, 2),
      'utf8',
    );
  }

  return {
    status: passportMatchesUser ? 'synced' : 'created',
    student: created,
    lockToken: created.lockToken,
    students: nextStudents,
    results: updatedResults,
  };
}
