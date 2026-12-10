import type { LevelId, QuizResultRecord } from '../types/quiz';
import type { StudentEngagementState } from '../types/platform';
import { getTodayJakartaIso } from '../data/examSchedule';
import { SUNDAY_EVENT_ID, SUNDAY_EVENT_MAX_COINS } from '../data/sundayEvent';

const FRIDAY_EVENT_ID = 'misi-jumat';

export type LevelBadgeTier =
  | 'starter'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'diamond'
  | 'legend';

export interface LevelTierMeta {
  level: number;
  minXp: number;
  title: string;
  badgeName: string;
  badgeTier: LevelBadgeTier;
  colorHex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

/**
 * 15-Level ASAS Grade 4 Progression calibrated against:
 * - 14 total exam subjects over an 8-day schedule (26 Nov - 4 Des 2026)
 * - Fair 1x-per-subject XP cap (~805 XP via Paket Komplit or ~925 XP via Pos 1-4 per subject)
 * - Total fair XP across 14 subjects: ~11,270 XP (Paket Komplit) to ~12,950 XP (Pos 1-4)
 * - Dedicated students reach Level 15 cleanly by finishing all 14 subjects without replay farming.
 */
export const LEVEL_TIERS: LevelTierMeta[] = [
  {
    level: 1,
    minXp: 0,
    title: 'Langkah Awal',
    badgeName: 'Lencana Pembuka Lv.1',
    badgeTier: 'starter',
    colorHex: '#64748B',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300',
  },
  {
    level: 2,
    minXp: 200,
    title: 'Ksatria Pos 1',
    badgeName: 'Lencana Pos Pertama',
    badgeTier: 'starter',
    colorHex: '#0284C7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    borderClass: 'border-sky-200',
  },
  {
    level: 3,
    minXp: 500,
    title: 'Pengelana Kisi-Kisi',
    badgeName: 'Lencana Pelajar Aktif',
    badgeTier: 'starter',
    colorHex: '#0EA5E9',
    bgClass: 'bg-sky-100',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-300',
  },
  {
    level: 4,
    minXp: 850,
    title: 'Penakluk Mapel Pertama',
    badgeName: 'Lencana Perunggu Lv.4',
    badgeTier: 'bronze',
    colorHex: '#B45309',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-300',
  },
  {
    level: 5,
    minXp: 1500,
    title: 'Pelajar Tangguh',
    badgeName: 'Lencana Tekun Lv.5',
    badgeTier: 'bronze',
    colorHex: '#D97706',
    bgClass: 'bg-amber-100',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-400',
  },
  {
    level: 6,
    minXp: 2250,
    title: 'Bintang Harian ASAS',
    badgeName: 'Lencana Bintang Harian',
    badgeTier: 'silver',
    colorHex: '#475569',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-800',
    borderClass: 'border-slate-300',
  },
  {
    level: 7,
    minXp: 3100,
    title: 'Panglima 4 Mapel',
    badgeName: 'Lencana Perak Lv.7',
    badgeTier: 'silver',
    colorHex: '#0369A1',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-900',
    borderClass: 'border-sky-300',
  },
  {
    level: 8,
    minXp: 4100,
    title: 'Cendekiawan Muda',
    badgeName: 'Lencana Cendekia Lv.8',
    badgeTier: 'silver',
    colorHex: '#0284C7',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-900',
    borderClass: 'border-cyan-300',
  },
  {
    level: 9,
    minXp: 5200,
    title: 'Jagoan Nusantara',
    badgeName: 'Lencana Nusantara Lv.9',
    badgeTier: 'gold',
    colorHex: '#CA8A04',
    bgClass: 'bg-yellow-50',
    textClass: 'text-yellow-900',
    borderClass: 'border-yellow-300',
  },
  {
    level: 10,
    minXp: 6300,
    title: 'Master Setengah Arena',
    badgeName: 'Lencana Emas Lv.10',
    badgeTier: 'gold',
    colorHex: '#D97706',
    bgClass: 'bg-amber-100',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-400',
  },
  {
    level: 11,
    minXp: 7400,
    title: 'Kesatria PintarVerse',
    badgeName: 'Lencana Kesatria PintarVerse',
    badgeTier: 'gold',
    colorHex: '#15803D',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-300',
  },
  {
    level: 12,
    minXp: 8500,
    title: 'Adipati Ilmu',
    badgeName: 'Lencana Adipati Lv.12',
    badgeTier: 'diamond',
    colorHex: '#059669',
    bgClass: 'bg-emerald-100',
    textClass: 'text-emerald-900',
    borderClass: 'border-emerald-400',
  },
  {
    level: 13,
    minXp: 9500,
    title: 'Mahaguru Kelas 4',
    badgeName: 'Lencana Berlian Lv.13',
    badgeTier: 'diamond',
    colorHex: '#4F46E5',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-300',
  },
  {
    level: 14,
    minXp: 10300,
    title: 'Grandmaster ASAS',
    badgeName: 'Lencana Grandmaster Lv.14',
    badgeTier: 'diamond',
    colorHex: '#7C3AED',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-800',
    borderClass: 'border-violet-300',
  },
  {
    level: 15,
    minXp: 11000,
    title: 'Legenda Para Juara',
    badgeName: 'Mahkota Legenda Lv.15',
    badgeTier: 'legend',
    colorHex: '#E11D48',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-300',
  },
  {
    level: 16,
    minXp: 11800,
    title: 'Jawara Nusantara',
    badgeName: 'Lencana Safir Lv.16',
    badgeTier: 'diamond',
    colorHex: '#0284C7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-900',
    borderClass: 'border-sky-300',
  },
  {
    level: 17,
    minXp: 12800,
    title: 'Panglima Duel Mabar',
    badgeName: 'Lencana Rubi Lv.17',
    badgeTier: 'diamond',
    colorHex: '#DC2626',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-900',
    borderClass: 'border-rose-300',
  },
  {
    level: 18,
    minXp: 14000,
    title: 'Arsitek Multiverse',
    badgeName: 'Lencana Mitik Lv.18',
    badgeTier: 'legend',
    colorHex: '#7C3AED',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-900',
    borderClass: 'border-violet-300',
  },
  {
    level: 19,
    minXp: 15500,
    title: 'Guardian PintarVerse',
    badgeName: 'Lencana Abadi Lv.19',
    badgeTier: 'legend',
    colorHex: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-900',
    borderClass: 'border-emerald-300',
  },
  {
    level: 20,
    minXp: 17200,
    title: 'Dewa Kebijaksanaan',
    badgeName: 'Mahkota Supreme Lv.20',
    badgeTier: 'legend',
    colorHex: '#D97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-400',
  },
];

export interface StudentLevelInfo {
  level: number;
  title: string;
  badgeName: string;
  badgeTier: LevelBadgeTier;
  currentXp: number;
  currentMinXp: number;
  nextLevel: LevelTierMeta | null;
  xpIntoLevel: number;
  xpNeededForNext: number;
  xpRemainingToNext: number;
  progressPct: number;
  isMaxLevel: boolean;
  maxTierMinXp: number;
  bankedOverflowXp: number;
  colorHex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  unlockedLevelBadges: LevelTierMeta[];
}

const SMP_TIER_OVERRIDES: Record<number, { title: string; badgeName: string }> = {
  6: { title: 'Bintang Fokus Sains', badgeName: 'Lencana Bintang Fokus' },
  7: { title: 'Panglima 2 Modul Sains', badgeName: 'Lencana Perak Lv.7' },
  11: { title: 'Kesatria Sains', badgeName: 'Lencana Kesatria Sains' },
  13: { title: 'Mahaguru Kelas 8', badgeName: 'Lencana Berlian Lv.13' },
  14: { title: 'Grandmaster Sains', badgeName: 'Lencana Grandmaster Lv.14' },
  18: { title: 'Arsitek Sains Multiverse', badgeName: 'Lencana Mitik Lv.18' },
  19: { title: 'Guardian Sains Nusantara', badgeName: 'Lencana Abadi Lv.19' },
  20: { title: 'Supremo OSN Nusantara', badgeName: 'Mahkota Supreme Lv.20' },
};

function resolveTierForGrade(tier: LevelTierMeta, gradeId?: string | null): LevelTierMeta {
  const isSmp = String(gradeId || '').toLowerCase().startsWith('smp');
  if (!isSmp) return tier;
  const ov = SMP_TIER_OVERRIDES[tier.level];
  return ov ? { ...tier, title: ov.title, badgeName: ov.badgeName } : tier;
}

export function getLevelInfo(rawXp: number, gradeId?: string | null): StudentLevelInfo {
  const currentXp = Math.max(0, Math.round(Number(rawXp) || 0));
  let activeTier = LEVEL_TIERS[0];
  for (const tier of LEVEL_TIERS) {
    if (currentXp >= tier.minXp) {
      activeTier = tier;
    } else {
      break;
    }
  }
  activeTier = resolveTierForGrade(activeTier, gradeId);

  const rawNextLevel = LEVEL_TIERS.find((t) => t.level === activeTier.level + 1) || null;
  const nextLevel = rawNextLevel ? resolveTierForGrade(rawNextLevel, gradeId) : null;
  const isMaxLevel = !nextLevel;
  const maxTierMinXp = LEVEL_TIERS[LEVEL_TIERS.length - 1].minXp;
  const bankedOverflowXp = isMaxLevel ? Math.max(0, currentXp - activeTier.minXp) : 0;
  const xpIntoLevel = Math.max(0, currentXp - activeTier.minXp);
  const xpNeededForNext = nextLevel ? Math.max(1, nextLevel.minXp - activeTier.minXp) : 1;
  const xpRemainingToNext = nextLevel ? Math.max(0, nextLevel.minXp - currentXp) : 0;
  const progressPct = isMaxLevel
    ? 100
    : Math.max(4, Math.min(100, Math.round((xpIntoLevel / xpNeededForNext) * 100)));

  return {
    level: activeTier.level,
    title: activeTier.title,
    badgeName: activeTier.badgeName,
    badgeTier: activeTier.badgeTier,
    currentXp,
    currentMinXp: activeTier.minXp,
    nextLevel,
    xpIntoLevel,
    xpNeededForNext,
    xpRemainingToNext,
    progressPct,
    isMaxLevel,
    maxTierMinXp,
    bankedOverflowXp,
    colorHex: activeTier.colorHex,
    bgClass: activeTier.bgClass,
    textClass: activeTier.textClass,
    borderClass: activeTier.borderClass,
    unlockedLevelBadges: LEVEL_TIERS.filter((t) => currentXp >= t.minXp).map((t) =>
      resolveTierForGrade(t, gradeId),
    ),
  };
}

export interface FairXpAttemptInput {
  subjectId: string;
  levelId?: string;
  levelTitle?: string;
  mode?: 'inti' | 'lengkap';
  xpEarned?: number;
  completedAt?: string;
}

export function inferStageIdFromResult(r: FairXpAttemptInput): LevelId {
  if (
    r.levelId === 'pos-1' ||
    r.levelId === 'pos-2' ||
    r.levelId === 'pos-3' ||
    r.levelId === 'pos-4' ||
    r.levelId === 'boss' ||
    r.levelId === 'komplit'
  ) {
    return r.levelId;
  }
  const lower = (r.levelTitle || '').toLowerCase();
  if (lower.includes('paket komplit')) return 'komplit';
  if (lower.includes('pos bos') || lower.includes('pos 5') || lower.includes('boss')) return 'boss';
  if (lower.includes('pos 4')) return 'pos-4';
  if (lower.includes('pos 3')) return 'pos-3';
  if (lower.includes('pos 2')) return 'pos-2';
  if (r.mode === 'lengkap') return 'komplit';
  return 'pos-1';
}

export interface FairSubjectXpSummary {
  totalFairXp: number;
  awardedStagesBySubject: Record<string, LevelId[]>;
  completedXpSubjects: string[];
}

const ALL_POS_STAGES: LevelId[] = ['pos-1', 'pos-2', 'pos-3', 'boss'];

/**
 * Computes fair 1x-only XP per stage & subject:
 * - Each stage (pos-1, pos-2, pos-3, boss, komplit) grants XP only on its first completion.
 * - Once all questions of a subject are completed (either via Paket Komplit OR all 4 Pos),
 *   the subject is marked complete for XP so repeat sessions earn 0 additional XP.
 * - Sunday Special Event ('event-minggu') never awards XP so 1x regular-subject leveling stays fair.
 */
export function computeFairSubjectXpSummary(
  results: FairXpAttemptInput[],
): FairSubjectXpSummary {
  const chronological = [...results].sort(
    (a, b) =>
      new Date(a.completedAt || 0).getTime() - new Date(b.completedAt || 0).getTime(),
  );

  let totalFairXp = 0;
  const awardedStagesBySubject: Record<string, LevelId[]> = {};
  const completedSet = new Set<string>();

  for (const r of chronological) {
    if (
      !r.subjectId ||
      r.subjectId === SUNDAY_EVENT_ID ||
      r.subjectId === FRIDAY_EVENT_ID ||
      completedSet.has(r.subjectId)
    )
      continue;
    const stageId = inferStageIdFromResult(r);
    const list = awardedStagesBySubject[r.subjectId] || [];
    if (list.includes(stageId)) continue;

    const gained = Math.max(0, Math.round(Number(r.xpEarned) || 0));
    totalFairXp += gained;
    const nextList = [...list, stageId];
    awardedStagesBySubject[r.subjectId] = nextList;

    if (
      stageId === 'komplit' ||
      ALL_POS_STAGES.every((reqStage) => nextList.includes(reqStage))
    ) {
      completedSet.add(r.subjectId);
    }
  }

  return {
    totalFairXp,
    awardedStagesBySubject,
    completedXpSubjects: Array.from(completedSet),
  };
}

/**
 * Computes capped cross-mode Bonus XP from Daily Check-In, Co-Op Raid Bosses,
 * 1v1 Duel / Mabar, Mini Games, Academy Topics, and Season Points so students
 * engaging across all new Arena menus can progress cleanly from Lv.15 to Lv.20
 * without replay-farming regular quiz subjects.
 */
export function computeModeBonusXp(
  engagement?: Partial<StudentEngagementState> | null,
  completedTopicsCount: number = 0,
): number {
  const checkins = Math.max(
    0,
    Math.round(Number(engagement?.totalCheckins ?? engagement?.streakDays ?? 0) || 0),
  );
  const checkinXp = Math.min(1000, checkins * 80);

  const raidClears = Math.max(0, Math.round(Number(engagement?.raidClears ?? 0) || 0));
  const highestBoss = Math.max(
    0,
    Math.round(Number(engagement?.highestRaidBossLevel ?? 0) || 0),
  );
  const raidXp = Math.min(1800, raidClears * 200 + highestBoss * 120);

  const duelPlayed = Math.max(0, Math.round(Number(engagement?.duelMatches ?? 0) || 0));
  const duelWins = Math.max(0, Math.round(Number(engagement?.duelWins ?? 0) || 0));
  const duelXp = Math.min(1200, duelPlayed * 75 + duelWins * 125);

  const miniPlayed = Math.max(
    0,
    Math.round(
      Number(
        engagement?.miniGamesPlayed ??
          Object.keys(engagement?.miniGameBestScores || {}).length,
      ) || 0,
    ),
  );
  const miniGameXp = Math.min(800, miniPlayed * 50);

  const topicsXp = Math.min(800, Math.max(0, Math.round(Number(completedTopicsCount) || 0)) * 40);

  const seasonPts = Math.max(0, Math.round(Number(engagement?.seasonPoints ?? 0) || 0));
  const seasonXp = Math.min(400, Math.floor(seasonPts / 100) * 40);

  return checkinXp + raidXp + duelXp + miniGameXp + topicsXp + seasonXp;
}

export function computeTotalFairArenaXp(
  results: FairXpAttemptInput[],
  engagement?: Partial<StudentEngagementState> | null,
  completedTopicsCount: number = 0,
): number {
  return (
    computeFairSubjectXpSummary(results).totalFairXp +
    computeModeBonusXp(engagement, completedTopicsCount)
  );
}

export interface XpEligibilityResult {
  eligible: boolean;
  reason: 'ok' | 'stage_claimed' | 'subject_completed';
  message: string;
}

export function checkXpEligibilityForAttempt(
  studentResults: FairXpAttemptInput[],
  subjectId: string,
  levelId: LevelId,
): XpEligibilityResult {
  if (subjectId === SUNDAY_EVENT_ID) {
    return {
      eligible: false,
      reason: 'subject_completed',
      message:
        'Event Minggu fokus panen Koin (maks 5.000 koin) & Diskon Toko Avatar sesuai Level tanpa menambah XP.',
    };
  }
  if (subjectId === FRIDAY_EVENT_ID) {
    return {
      eligible: false,
      reason: 'subject_completed',
      message:
        'Misi Mystery Drop Jum’at fokus membuka hadiah Langka / Eksklusif mingguan & koin bonus.',
    };
  }
  const summary = computeFairSubjectXpSummary(studentResults);
  if (summary.completedXpSubjects.includes(subjectId)) {
    return {
      eligible: false,
      reason: 'subject_completed',
      message:
        'Semua soal mapel ini sudah kamu selesaikan! Agar adil untuk peringkat, XP hanya diberikan 1x per mapel. Latihan ulang tetap bisa meningkatkan nilai terbaik & koin.',
    };
  }
  const claimed = summary.awardedStagesBySubject[subjectId] || [];
  if (claimed.includes(levelId)) {
    return {
      eligible: false,
      reason: 'stage_claimed',
      message:
        'XP untuk tahap ini sudah diklaim 1x sebelumnya. Kamu tetap bisa berlatih ulang untuk menaikkan nilai terbaik tanpa tambahan XP.',
    };
  }
  return {
    eligible: true,
    reason: 'ok',
    message: 'XP aktif — selesaikan tahap ini untuk menambah XP & naik Level!',
  };
}

export function buildFairXpMapByStudent(
  results: Pick<
    QuizResultRecord,
    'studentName' | 'subjectId' | 'levelId' | 'levelTitle' | 'mode' | 'xpEarned' | 'completedAt'
  >[],
): Map<string, FairSubjectXpSummary> {
  const grouped = new Map<string, FairXpAttemptInput[]>();
  for (const r of results) {
    const key = (r.studentName || '').trim().toLowerCase();
    if (!key) continue;
    const arr = grouped.get(key);
    if (arr) arr.push(r);
    else grouped.set(key, [r]);
  }
  const out = new Map<string, FairSubjectXpSummary>();
  grouped.forEach((list, key) => {
    out.set(key, computeFairSubjectXpSummary(list));
  });
  return out;
}

export interface FairAnnotatedAttempt {
  subjectId: string;
  levelId?: string;
  levelTitle?: string;
  mode?: 'inti' | 'lengkap';
  score?: number;
  correctCount?: number;
  maxStreak?: number;
  xpEarned?: number;
  baseXpAttempted?: number;
  xpStatus?: 'completed_first_attempt' | 'repeat_no_xp';
  xpCappedReason?: 'stage_claimed' | 'subject_completed';
  coinsEarned?: number;
  coinsCappedReason?: 'repeat_stage_no_farm' | 'event_cap_5000';
  improvementDelta?: number;
  rankingPoints?: number;
  completedAt?: string;
}

/**
 * Fair ranking formula: Base Score (0-100) + Streak Bonus (up to +20).
 * Does NOT award extra ranking points for improvementDelta so failing intentionally
 * on the 1st try cannot leapfrog a 1st-try perfect 100 student.
 */
export function computeFairRankingPoints(score: number, maxStreak: number): number {
  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const streakBonus = Math.min(20, Math.max(0, Math.round(Number(maxStreak) || 0)) * 2);
  return safeScore + streakBonus;
}

export function computeLegitimateAttemptCoins(params: {
  correctCount: number;
  maxStreak: number;
  score: number;
  stageId: LevelId;
  improvementDelta: number;
  isRepeatStageAttempt: boolean;
}): number {
  const { correctCount, maxStreak, score, stageId, improvementDelta, isRepeatStageAttempt } = params;
  if (isRepeatStageAttempt) {
    return improvementDelta > 0 ? 30 : 0;
  }
  let coins = Math.max(0, Math.round(correctCount)) * 5;
  if (maxStreak >= 6) coins += 20;
  else if (maxStreak >= 3) coins += 10;
  if (score >= 60) {
    coins += stageId === 'boss' ? 50 : 20;
  }
  if (improvementDelta > 0) {
    coins += 30;
  }
  return coins;
}

/**
 * Chronologically audits a single student's attempts to:
 * 1. Mark each attempt as 'completed_first_attempt' (awards 1x XP) or 'repeat_no_xp' (XP = 0).
 * 2. Normalize repeat-stage coin farming so only the 1st attempt of each (subjectId:stageId)
 *    earns full coins, and repeat runs on the same stage only earn +30 when beating best score.
 */
export function normalizeStudentAttemptsFairXpAndCoins<T extends FairAnnotatedAttempt>(
  studentAttempts: T[],
): {
  normalizedAttempts: T[];
  totalFairXp: number;
  totalFairCoinsEarned: number;
  xpNormalizedCount: number;
  coinsNormalizedCount: number;
} {
  const indexed = studentAttempts.map((item, originalIdx) => ({ item, originalIdx }));
  indexed.sort(
    (a, b) =>
      new Date(a.item.completedAt || 0).getTime() - new Date(b.item.completedAt || 0).getTime(),
  );

  const awardedStagesBySubject: Record<string, LevelId[]> = {};
  const completedXpSubjects = new Set<string>();
  const seenCoinStages = new Set<string>();
  const bestScoreBySubject = new Map<string, number>();
  const sundayCoinsByDate = new Map<string, number>();

  let totalFairXp = 0;
  let totalFairCoinsEarned = 0;
  let xpNormalizedCount = 0;
  let coinsNormalizedCount = 0;

  const updatedByIdx = new Map<number, T>();

  for (const { item, originalIdx } of indexed) {
    const stageId = inferStageIdFromResult(item);
    const subjId = item.subjectId || '';
    const isSundayEvent = subjId === SUNDAY_EVENT_ID;
    const isFridayEvent = subjId === FRIDAY_EVENT_ID;
    const score = Math.max(0, Math.min(100, Math.round(Number(item.score) || 0)));

    // XP status evaluation
    const rawAttemptXp = Math.max(
      0,
      Math.round(Number(item.baseXpAttempted ?? item.xpEarned) || 0),
    );
    const subjectCompleted = completedXpSubjects.has(subjId);
    const stageList = awardedStagesBySubject[subjId] || [];
    const stageClaimed = stageList.includes(stageId);

    let nextXp = 0;
    let xpStatus: 'completed_first_attempt' | 'repeat_no_xp' = 'completed_first_attempt';
    let xpCappedReason: 'stage_claimed' | 'subject_completed' | undefined;

    if (isSundayEvent || isFridayEvent) {
      xpStatus = 'repeat_no_xp';
      xpCappedReason = 'subject_completed';
      if ((item.xpEarned || 0) !== 0) xpNormalizedCount++;
    } else if (subjectCompleted) {
      xpStatus = 'repeat_no_xp';
      xpCappedReason = 'subject_completed';
      if ((item.xpEarned || 0) !== 0) xpNormalizedCount++;
    } else if (stageClaimed) {
      xpStatus = 'repeat_no_xp';
      xpCappedReason = 'stage_claimed';
      if ((item.xpEarned || 0) !== 0) xpNormalizedCount++;
    } else {
      nextXp = rawAttemptXp;
      totalFairXp += nextXp;
      const nextStageList = [...stageList, stageId];
      awardedStagesBySubject[subjId] = nextStageList;
      if (
        stageId === 'komplit' ||
        ALL_POS_STAGES.every((reqStage) => nextStageList.includes(reqStage))
      ) {
        completedXpSubjects.add(subjId);
      }
    }

    // Anti-cheat Coin normalization
    const priorBest = bestScoreBySubject.get(subjId);
    const improvementDelta =
      typeof item.improvementDelta === 'number' && item.improvementDelta > 0
        ? item.improvementDelta
        : priorBest !== undefined && score > priorBest
          ? score - priorBest
          : 0;
    bestScoreBySubject.set(subjId, priorBest === undefined ? score : Math.max(priorBest, score));

    const recordedCoins = Math.max(0, Math.round(Number(item.coinsEarned) || 0));
    let fairCoins = recordedCoins;
    let coinsCappedReason: 'repeat_stage_no_farm' | 'event_cap_5000' | undefined;

    if (isSundayEvent) {
      const dt = item.completedAt ? new Date(item.completedAt) : new Date();
      const dateKey = Number.isNaN(dt.getTime()) ? 'sunday' : getTodayJakartaIso(dt);
      const usedToday = sundayCoinsByDate.get(dateKey) || 0;
      const remainingCap = Math.max(0, SUNDAY_EVENT_MAX_COINS - usedToday);
      const allowedAttemptCoins = Math.min(recordedCoins, 2000, remainingCap);
      fairCoins = allowedAttemptCoins;
      sundayCoinsByDate.set(dateKey, usedToday + fairCoins);
      if (recordedCoins > allowedAttemptCoins) {
        coinsCappedReason = 'event_cap_5000';
        coinsNormalizedCount++;
      } else if (item.coinsCappedReason === 'event_cap_5000' || usedToday + fairCoins >= SUNDAY_EVENT_MAX_COINS) {
        coinsCappedReason = 'event_cap_5000';
      }
    } else if (isFridayEvent) {
      fairCoins = Math.min(recordedCoins, 300);
    } else {
      const stageCoinKey = `${subjId}:${stageId}`;
      const hasKomplitCoin = seenCoinStages.has(`${subjId}:komplit`);
      const allPosClaimed = ALL_POS_STAGES.every((st) => seenCoinStages.has(`${subjId}:${st}`));
      const isRepeatStage =
        seenCoinStages.has(stageCoinKey) ||
        (stageId === 'komplit' && allPosClaimed) ||
        (stageId !== 'komplit' && hasKomplitCoin);

      if (!isRepeatStage) {
        seenCoinStages.add(stageCoinKey);
      } else {
        const allowedRepeatCoins = improvementDelta > 0 ? 30 : 0;
        if (recordedCoins > allowedRepeatCoins) {
          fairCoins = allowedRepeatCoins;
          coinsCappedReason = 'repeat_stage_no_farm';
          coinsNormalizedCount++;
        } else {
          coinsCappedReason = 'repeat_stage_no_farm';
        }
      }
    }
    totalFairCoinsEarned += fairCoins;

    const fairRankingPoints = computeFairRankingPoints(
      score,
      Number(item.maxStreak) || 0,
    );

    const cloned: T = {
      ...item,
      xpEarned: nextXp,
      baseXpAttempted: rawAttemptXp,
      xpStatus,
      coinsEarned: fairCoins,
      rankingPoints: fairRankingPoints,
    };
    if (xpCappedReason) {
      cloned.xpCappedReason = xpCappedReason;
    } else {
      delete cloned.xpCappedReason;
    }
    if (coinsCappedReason) {
      cloned.coinsCappedReason = coinsCappedReason;
    } else {
      delete cloned.coinsCappedReason;
    }
    updatedByIdx.set(originalIdx, cloned);
  }

  const normalizedAttempts = studentAttempts.map((_, idx) => updatedByIdx.get(idx)!);
  return {
    normalizedAttempts,
    totalFairXp,
    totalFairCoinsEarned,
    xpNormalizedCount,
    coinsNormalizedCount,
  };
}

