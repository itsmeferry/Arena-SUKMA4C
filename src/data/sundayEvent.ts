import { EXAM_SCHEDULE, getTodayJakartaIso } from './examSchedule';
import { SUBJECTS } from './subjects';
import type {
  EventSubjectId,
  LevelId,
  LevelStage,
  QuizQuestion,
  QuizResultRecord,
  SubjectConfig,
  SubjectId,
} from '../types/quiz';

export const SUNDAY_EVENT_ID: EventSubjectId = 'event-minggu';
export const SUNDAY_EVENT_TITLE = 'Event Spesial Minggu Berkah Koin';
export const SUNDAY_EVENT_SHORT_TITLE = 'Minggu Berkah Koin';
export const SUNDAY_EVENT_MAX_COINS = 5000;
export const SUNDAY_EVENT_MAX_QUESTIONS = 60;
export const SUNDAY_EVENT_MAX_STAGES = 5;
export const SUNDAY_EVENT_START_HOUR = 6; // 06:00 WIB
export const SUNDAY_EVENT_END_HOUR = 17; // 17:00 WIB (berakhir tepat pukul 17:00:00)
export const SUNDAY_EVENT_WINDOW_LABEL = 'Minggu, 06:00 – 17:00 WIB';
export const SUNDAY_EVENT_MIN_SUBJECT_BADGES = 6;
export const SUNDAY_EVENT_REWARD_FRAME_ID = 'frame_sunday_champion' as const;
export const SUNDAY_EVENT_REWARD_PET_ID = 'av_pet_golden_lion' as const;
export const SUNDAY_EVENT_ACHIEVEMENT_ID = 'sunday-champion';
export const SUNDAY_FULL_STAGE_IDS: Extract<LevelId, 'pos-1' | 'pos-2' | 'pos-3' | 'pos-4' | 'boss'>[] = [
  'pos-1',
  'pos-2',
  'pos-3',
  'pos-4',
  'boss',
];
export const SUNDAY_EVEN_WEEK_REWARD_IDS: string[] = [
  'av_emote_samba_juara',
  'av_bg_palace_garden',
];

export function isSundayAllStagesCleared(clearedLevels?: string[] | null): boolean {
  if (!Array.isArray(clearedLevels) || clearedLevels.length === 0) return false;
  return SUNDAY_FULL_STAGE_IDS.every((stageId) => clearedLevels.includes(stageId));
}

const SUNDAY_ANCHOR_DATE_ISO = '2026-11-29';

export function getSundayWeekIndex(eventDateIso: string): number {
  const anchorMs = new Date(`${SUNDAY_ANCHOR_DATE_ISO}T12:00:00+07:00`).getTime();
  const targetMs = new Date(`${eventDateIso}T12:00:00+07:00`).getTime();
  if (Number.isNaN(anchorMs) || Number.isNaN(targetMs)) return 1;
  const diffWeeks = Math.round((targetMs - anchorMs) / (7 * 86400 * 1000));
  return Math.max(1, diffWeeks + 1);
}

export interface SundayWeeklyRewardBundle {
  weekIndex: number;
  isEvenWeek: boolean;
  title: string;
  subtitle: string;
  itemIds: string[];
  primaryFrameId?: 'frame_sunday_champion';
  primaryPetItemId?: 'av_pet_golden_lion';
}

export function getSundayRewardBundle(weekIndex: number): SundayWeeklyRewardBundle {
  const safeWeek = Math.max(1, Math.round(Number(weekIndex) || 1));
  const isEvenWeek = safeWeek % 2 === 0;
  if (isEvenWeek) {
    return {
      weekIndex: safeWeek,
      isEvenWeek: true,
      title: 'Paket Koleksi Langka Minggu Genap',
      subtitle: 'Pet Singa Emas + Bingkai Juara + Joget Samba Juara + Latar Taman Istana!',
      itemIds: [
        SUNDAY_EVENT_REWARD_FRAME_ID,
        SUNDAY_EVENT_REWARD_PET_ID,
        ...SUNDAY_EVEN_WEEK_REWARD_IDS,
      ],
      primaryFrameId: SUNDAY_EVENT_REWARD_FRAME_ID,
      primaryPetItemId: SUNDAY_EVENT_REWARD_PET_ID,
    };
  }
  return {
    weekIndex: safeWeek,
    isEvenWeek: false,
    title: 'Bingkai & Pet Singa Emas Minggu Berkah',
    subtitle: 'Bingkai Langka + Pet Singa Emas 3D eksklusif penakluk 5/5 Pos Event Minggu!',
    itemIds: [SUNDAY_EVENT_REWARD_FRAME_ID, SUNDAY_EVENT_REWARD_PET_ID],
    primaryFrameId: SUNDAY_EVENT_REWARD_FRAME_ID,
    primaryPetItemId: SUNDAY_EVENT_REWARD_PET_ID,
  };
}

export function getEarnedSundayRewardBundles(
  results: Array<Pick<QuizResultRecord, 'subjectId' | 'score' | 'completedAt'>>,
  clearedSundayStages?: string[] | null,
): {
  clearedAll: boolean;
  earnedWeekIndices: number[];
  earnedItemIds: string[];
  hasEvenWeekClear: boolean;
} {
  const clearedAll = isSundayAllStagesCleared(clearedSundayStages);
  if (!clearedAll) {
    return {
      clearedAll: false,
      earnedWeekIndices: [],
      earnedItemIds: [],
      hasEvenWeekClear: false,
    };
  }

  const weekSet = new Set<number>();
  for (const r of results) {
    if (r.subjectId !== SUNDAY_EVENT_ID || (Number(r.score) || 0) < 60) continue;
    const d = r.completedAt ? new Date(r.completedAt) : null;
    if (!d || Number.isNaN(d.getTime())) continue;
    const dateIso = getTodayJakartaIso(d);
    weekSet.add(getSundayWeekIndex(dateIso));
  }
  if (weekSet.size === 0) {
    weekSet.add(1);
  }

  const earnedWeekIndices = Array.from(weekSet).sort((a, b) => a - b);
  const itemSet = new Set<string>();
  let hasEvenWeekClear = false;
  for (const w of earnedWeekIndices) {
    const bundle = getSundayRewardBundle(w);
    if (bundle.isEvenWeek) hasEvenWeekClear = true;
    for (const id of bundle.itemIds) {
      itemSet.add(id);
    }
  }

  return {
    clearedAll: true,
    earnedWeekIndices,
    earnedItemIds: Array.from(itemSet),
    hasEvenWeekClear,
  };
}

export interface SundayEventEligibility {
  eligible: boolean;
  completedCount: number;
  requiredCount: number;
  remainingCount: number;
}

export function getSundayEventEligibility(
  completedMainSubjectsCount: number,
  requiredCount: number = SUNDAY_EVENT_MIN_SUBJECT_BADGES,
): SundayEventEligibility {
  const safeCompleted = Math.max(0, Math.round(Number(completedMainSubjectsCount) || 0));
  const safeReq = Math.max(1, Math.round(Number(requiredCount) || SUNDAY_EVENT_MIN_SUBJECT_BADGES));
  const remainingCount = Math.max(0, safeReq - safeCompleted);
  return {
    eligible: safeCompleted >= safeReq,
    completedCount: safeCompleted,
    requiredCount: safeReq,
    remainingCount,
  };
}

export interface ShopDiscountTier {
  id: string;
  label: string;
  levelRangeLabel: string;
  minLevel: number;
  maxLevel: number | null;
  discountPct: number;
  badgeClass: string;
}

export const SHOP_DISCOUNT_TIERS: ShopDiscountTier[] = [
  {
    id: 'tier-1-4',
    label: 'Pejuang Awal',
    levelRangeLabel: 'Level 1 – 4',
    minLevel: 1,
    maxLevel: 4,
    discountPct: 10,
    badgeClass: 'border-sky-300 bg-sky-100 text-sky-900',
  },
  {
    id: 'tier-5-8',
    label: 'Bintang Kelas',
    levelRangeLabel: 'Level 5 – 8',
    minLevel: 5,
    maxLevel: 8,
    discountPct: 25,
    badgeClass: 'border-violet-300 bg-violet-100 text-violet-900',
  },
  {
    id: 'tier-9-plus',
    label: 'Master & Legenda',
    levelRangeLabel: 'Level 9 – 10+',
    minLevel: 9,
    maxLevel: null,
    discountPct: 50,
    badgeClass: 'border-amber-400 bg-amber-100 text-amber-950',
  },
];

export interface JakartaClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekdayShort: string; // 'Sun', 'Mon', ...
  isSunday: boolean;
  dateIso: string; // YYYY-MM-DD
  wibTimeLabel: string; // HH:MM:SS
  indonesianDateLabel: string;
}

export function getJakartaClockParts(now: Date = new Date()): JakartaClockParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value || '';

  const year = Number(pick('year')) || 2026;
  const month = Number(pick('month')) || 1;
  const day = Number(pick('day')) || 1;
  let hour = Number(pick('hour')) || 0;
  if (hour === 24) hour = 0;
  const minute = Number(pick('minute')) || 0;
  const second = Number(pick('second')) || 0;
  const weekdayShort = pick('weekday');
  const isSunday = weekdayShort === 'Sun';

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');
  const sec = String(second).padStart(2, '0');
  const dateIso = `${year}-${mm}-${dd}`;

  const indonesianDateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekdayShort,
    isSunday,
    dateIso,
    wibTimeLabel: `${hh}:${min}:${sec}`,
    indonesianDateLabel,
  };
}

function addDaysToIso(dateIso: string, daysToAdd: number): string {
  const base = new Date(`${dateIso}T12:00:00+07:00`);
  base.setUTCDate(base.getUTCDate() + daysToAdd);
  return getTodayJakartaIso(base);
}

const WEEKDAY_OFFSET_TO_NEXT_SUNDAY: Record<string, number> = {
  Sun: 7,
  Mon: 6,
  Tue: 5,
  Wed: 4,
  Thu: 3,
  Fri: 2,
  Sat: 1,
};

export type SundayEventPhase =
  | 'active'
  | 'before_open_today'
  | 'closed_after_today'
  | 'upcoming_sunday';

export interface SundayEventStatus {
  isSunday: boolean;
  isActive: boolean;
  phase: SundayEventPhase;
  todayIso: string;
  eventDateIso: string; // Active Sunday date (or upcoming Sunday date for preview/countdown)
  eventDateLabel: string;
  weekIndex: number;
  rewardBundle: SundayWeeklyRewardBundle;
  clockWibLabel: string;
  windowLabel: string;
  secondsUntilChange: number;
  countdownTitle: string;
  statusHeadline: string;
  statusSubtext: string;
}

export function getSundayEventStatus(now: Date = new Date()): SundayEventStatus {
  const clk = getJakartaClockParts(now);
  const secondsOfDay = clk.hour * 3600 + clk.minute * 60 + clk.second;
  const openSec = SUNDAY_EVENT_START_HOUR * 3600;
  const closeSec = SUNDAY_EVENT_END_HOUR * 3600;

  let phase: SundayEventPhase;
  let isActive = false;
  let eventDateIso = clk.dateIso;
  let secondsUntilChange = 0;
  let countdownTitle = '';
  let statusHeadline = '';
  let statusSubtext = '';

  if (clk.isSunday && clk.hour >= SUNDAY_EVENT_START_HOUR && clk.hour < SUNDAY_EVENT_END_HOUR) {
    phase = 'active';
    isActive = true;
    eventDateIso = clk.dateIso;
    secondsUntilChange = Math.max(0, closeSec - secondsOfDay);
    countdownTitle = 'Sisa Waktu Event Hari Ini';
    statusHeadline = 'SEDANG BERLANGSUNG! Serbu 5.000 Koin & Diskon Toko Avatar!';
    statusSubtext =
      'Event Minggu Berkah Koin terbuka sampai pukul 17:00 WIB. Semua mapel sebelumnya diacak hingga 60 soal dalam 5 Pos!';
  } else if (clk.isSunday && clk.hour < SUNDAY_EVENT_START_HOUR) {
    phase = 'before_open_today';
    eventDateIso = clk.dateIso;
    secondsUntilChange = Math.max(0, openSec - secondsOfDay);
    countdownTitle = 'Dibuka Pukul 06:00 WIB Dalam';
    statusHeadline = 'Hari Minggu Tiba! Event Dibuka Pukul 06:00 WIB';
    statusSubtext =
      'Bersiaplah jam 06:00 – 17:00 WIB untuk koin berlipat maksimal 5.000 koin dan diskon Toko Avatar sesuai Level!';
  } else if (clk.isSunday) {
    phase = 'closed_after_today';
    eventDateIso = addDaysToIso(clk.dateIso, 7);
    const nextOpenDate = new Date(`${eventDateIso}T06:00:00+07:00`);
    secondsUntilChange = Math.max(0, Math.floor((nextOpenDate.getTime() - now.getTime()) / 1000));
    countdownTitle = 'Event Minggu Berikutnya Dalam';
    statusHeadline = 'Event Minggu Hari Ini Telah Berakhir (17:00 WIB)';
    statusSubtext =
      'Pengerjaan soal & diskon Minggu sudah ditutup tepat jam 17:00 WIB. Sampai jumpa di Minggu depan!';
  } else {
    phase = 'upcoming_sunday';
    const offset = WEEKDAY_OFFSET_TO_NEXT_SUNDAY[clk.weekdayShort] ?? 1;
    eventDateIso = addDaysToIso(clk.dateIso, offset);
    const nextOpenDate = new Date(`${eventDateIso}T06:00:00+07:00`);
    secondsUntilChange = Math.max(0, Math.floor((nextOpenDate.getTime() - now.getTime()) / 1000));
    countdownTitle = offset === 1 ? 'Besok Minggu 06:00 WIB Dalam' : 'Dibuka Hari Minggu Dalam';
    statusHeadline =
      offset === 1
        ? 'BESOK MINGGU! Event Spesial Berkah Koin & Diskon Level!'
        : 'Event Spesial Hari Minggu · Berkah Koin & Diskon Level!';
    statusSubtext =
      'Latihan acak maksimal 60 soal (5 Pos + Bos) dari semua mapel sebelumnya untuk panen hingga 5.000 Koin + Diskon Toko s/d 50%!';
  }

  const eventDateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${eventDateIso}T12:00:00+07:00`));

  const weekIndex = getSundayWeekIndex(eventDateIso);
  const rewardBundle = getSundayRewardBundle(weekIndex);

  return {
    isSunday: clk.isSunday,
    isActive,
    phase,
    todayIso: clk.dateIso,
    eventDateIso,
    eventDateLabel,
    weekIndex,
    rewardBundle,
    clockWibLabel: clk.wibTimeLabel,
    windowLabel: SUNDAY_EVENT_WINDOW_LABEL,
    secondsUntilChange,
    countdownTitle,
    statusHeadline,
    statusSubtext,
  };
}

export function formatCountdownWib(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');

  if (days > 0) {
    return `${days}h ${hh}j ${mm}m ${ss}d`;
  }
  return `${hh}j ${mm}m ${ss}d`;
}

export function getDiscountTierForLevel(level: number): ShopDiscountTier {
  const safeLevel = Math.max(1, Math.round(Number(level) || 1));
  if (safeLevel >= 9) return SHOP_DISCOUNT_TIERS[2];
  if (safeLevel >= 5) return SHOP_DISCOUNT_TIERS[1];
  return SHOP_DISCOUNT_TIERS[0];
}

export function getLevelShopDiscountPct(level: number, isEventActive: boolean): number {
  if (!isEventActive) return 0;
  return getDiscountTierForLevel(level).discountPct;
}

export function getDiscountedShopPrice(basePrice: number, discountPct: number): number {
  const safePrice = Math.max(0, Math.round(Number(basePrice) || 0));
  if (safePrice === 0 || discountPct <= 0) return safePrice;
  const clampedPct = Math.max(0, Math.min(90, discountPct));
  return Math.max(1, Math.round((safePrice * (100 - clampedPct)) / 100));
}

export function getEligiblePastSubjectsForSundayEvent(
  eventDateIso: string = getSundayEventStatus().eventDateIso,
): SubjectConfig[] {
  const weekIndex = getSundayWeekIndex(eventDateIso);
  const eligibleIds = new Set<SubjectId>();
  for (const day of EXAM_SCHEDULE) {
    if (day.examDate < eventDateIso) {
      for (const sid of day.subjects) {
        eligibleIds.add(sid);
      }
    }
  }
  if (eligibleIds.size === 0) {
    for (const sid of EXAM_SCHEDULE[0].subjects) {
      eligibleIds.add(sid);
    }
  }
  const pool = SUBJECTS.filter((s) => eligibleIds.has(s.id));
  if (weekIndex > 1 && pool.length > 4) {
    return seededShuffle(pool, `${eventDateIso}:week-${weekIndex}:rotate`);
  }
  return pool;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  const rng = createMulberry32(hashSeed(seedStr));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface SundayStageBlueprint {
  id: Extract<LevelId, 'pos-1' | 'pos-2' | 'pos-3' | 'pos-4' | 'boss'>;
  order: number;
  title: string;
  subtitle: string;
  isBoss: boolean;
  questionQuota: number;
  coinPerCorrect: number;
  streakBonus3: number;
  streakBonus6: number;
  clearBonus: number;
  perfectBonus: number;
}

export const SUNDAY_STAGE_BLUEPRINTS: SundayStageBlueprint[] = [
  {
    id: 'pos-1',
    order: 1,
    title: 'Pos 1 · Pemanasan Berkah Koin',
    subtitle: '10 soal campuran cepat dari mapel sebelumnya · 50 Koin/benar',
    isBoss: false,
    questionQuota: 10,
    coinPerCorrect: 50,
    streakBonus3: 60,
    streakBonus6: 120,
    clearBonus: 180,
    perfectBonus: 100,
  },
  {
    id: 'pos-2',
    order: 2,
    title: 'Pos 2 · Jelajah Mapel Lampau',
    subtitle: '10 soal acak lintas pelajaran · 50 Koin/benar + Bonus Combo',
    isBoss: false,
    questionQuota: 10,
    coinPerCorrect: 50,
    streakBonus3: 60,
    streakBonus6: 120,
    clearBonus: 180,
    perfectBonus: 100,
  },
  {
    id: 'pos-3',
    order: 3,
    title: 'Pos 3 · Lembah Harta Karun',
    subtitle: '12 soal menantang · 55 Koin/benar + Bonus Tuntas 220 Koin',
    isBoss: false,
    questionQuota: 12,
    coinPerCorrect: 55,
    streakBonus3: 70,
    streakBonus6: 140,
    clearBonus: 220,
    perfectBonus: 120,
  },
  {
    id: 'pos-4',
    order: 4,
    title: 'Pos 4 · Gerbang Raja Koin',
    subtitle: '13 soal penguji ketelitian · 55 Koin/benar + Bonus Tuntas 220 Koin',
    isBoss: false,
    questionQuota: 13,
    coinPerCorrect: 55,
    streakBonus3: 70,
    streakBonus6: 140,
    clearBonus: 220,
    perfectBonus: 120,
  },
  {
    id: 'boss',
    order: 5,
    title: 'Pos 5 (Bos) · Raja Minggu Berkah',
    subtitle: '15 soal pamungkas! 65 Koin/benar + Bonus Bos 400 Koin!',
    isBoss: true,
    questionQuota: 15,
    coinPerCorrect: 65,
    streakBonus3: 100,
    streakBonus6: 200,
    clearBonus: 400,
    perfectBonus: 200,
  },
];

export function getSundayStageBlueprint(stageId: string | undefined): SundayStageBlueprint {
  return (
    SUNDAY_STAGE_BLUEPRINTS.find((s) => s.id === stageId) || SUNDAY_STAGE_BLUEPRINTS[0]
  );
}

/**
 * Selects up to 60 unique randomized objective questions balanced across all
 * past/already-opened subjects and partitions them into max 5 Pos (pos-1..pos-4 + boss).
 */
export function buildSundayEventStages(
  eventDateIso: string,
  seedKey: string = 'global',
): {
  eligibleSubjects: SubjectConfig[];
  totalQuestions: number;
  stages: LevelStage[];
} {
  const eligibleSubjects = getEligiblePastSubjectsForSundayEvent(eventDateIso);
  const perSubjectBuckets = eligibleSubjects.map((subj) => {
    const objective = subj.questions
      .filter((q) => q.type !== 'uraian_panduan')
      .map((q) => ({
        ...q,
        id: `sun-${subj.id}-${q.id}`,
        topic: `[${subj.shortTitle}] ${q.topic}`,
      }));
    return seededShuffle(objective, `${eventDateIso}:${seedKey}:${subj.id}`);
  });

  // Round-robin pick across subjects so all past subjects are evenly represented, up to 60
  const selectedPool: QuizQuestion[] = [];
  const cursors = perSubjectBuckets.map(() => 0);
  while (selectedPool.length < SUNDAY_EVENT_MAX_QUESTIONS) {
    let pickedAny = false;
    for (let sIdx = 0; sIdx < perSubjectBuckets.length; sIdx++) {
      if (selectedPool.length >= SUNDAY_EVENT_MAX_QUESTIONS) break;
      const bucket = perSubjectBuckets[sIdx];
      const cursor = cursors[sIdx];
      if (cursor < bucket.length) {
        selectedPool.push(bucket[cursor]);
        cursors[sIdx] = cursor + 1;
        pickedAny = true;
      }
    }
    if (!pickedAny) break;
  }

  // Final shuffle so consecutive questions jump playfully across past subjects
  const mixedPool = seededShuffle(selectedPool, `${eventDateIso}:${seedKey}:mix`).slice(
    0,
    SUNDAY_EVENT_MAX_QUESTIONS,
  );

  // Partition sequentially into up to 5 Pos according to quotas (10+10+12+13+15 = 60)
  const stages: LevelStage[] = [];
  let offset = 0;
  for (const bp of SUNDAY_STAGE_BLUEPRINTS) {
    if (offset >= mixedPool.length) break;
    const slice = mixedPool
      .slice(offset, offset + bp.questionQuota)
      .map((q, idx) => ({ ...q, number: idx + 1 }));
    offset += slice.length;
    if (slice.length === 0) break;

    stages.push({
      id: bp.id,
      order: bp.order,
      title: bp.title,
      subtitle: bp.subtitle,
      isBoss: bp.isBoss,
      hasHearts: true,
      maxHearts: 3,
      rewardCoins: bp.clearBonus,
      questions: slice,
    });
  }

  return {
    eligibleSubjects,
    totalQuestions: mixedPool.length,
    stages,
  };
}

export function buildSundayEventSubjectConfig(
  eventDateIso: string,
  seedKey: string = 'global',
): {
  subject: Omit<SubjectConfig, 'id'> & { id: EventSubjectId };
  eligibleSubjects: SubjectConfig[];
  stages: LevelStage[];
} {
  const { eligibleSubjects, totalQuestions, stages } = buildSundayEventStages(
    eventDateIso,
    seedKey,
  );
  const allQuestions = stages.flatMap((s) => s.questions);
  const eligibleNames = eligibleSubjects.map((s) => s.shortTitle);

  return {
    eligibleSubjects,
    stages,
    subject: {
      id: SUNDAY_EVENT_ID,
      slug: SUNDAY_EVENT_ID,
      category: 'umum',
      title: SUNDAY_EVENT_TITLE,
      shortTitle: SUNDAY_EVENT_SHORT_TITLE,
      subtitle: `${totalQuestions} Soal Acak · ${eligibleNames.join(', ')}`,
      sourceLabel: `Event Khusus Minggu · 06:00–17:00 WIB (Maks ${SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin)`,
      accentHex: '#D97706',
      accentBgClass: 'bg-amber-600',
      accentTextClass: 'text-amber-700',
      accentBorderClass: 'border-amber-200',
      softBgClass: 'bg-amber-50',
      bannerImage: '/src/assets/images/mascot_owl_hero_1795600924526.jpg',
      kisiKisi: eligibleSubjects.map((s, idx) => ({
        code: `M${idx + 1}`,
        topic: s.shortTitle,
        summary: `Soal pilihan acak dari materi ${s.shortTitle} yang sudah terbuka sebelumnya.`,
        questionRange: `${stages.length} Pos · Maks ${totalQuestions} Soal`,
      })),
      questions: allQuestions,
    },
  };
}

export function getStudentSundayEventEarnedCoins(
  results: Pick<QuizResultRecord, 'subjectId' | 'coinsEarned' | 'completedAt'>[],
  eventDateIso: string = getSundayEventStatus().eventDateIso,
  maxDailyCoins: number = SUNDAY_EVENT_MAX_COINS,
): number {
  const safeMax = Math.max(500, Math.min(20000, Math.round(Number(maxDailyCoins) || SUNDAY_EVENT_MAX_COINS)));
  let sum = 0;
  for (const r of results) {
    if (r.subjectId !== SUNDAY_EVENT_ID) continue;
    const d = r.completedAt ? new Date(r.completedAt) : new Date();
    const recDateIso = Number.isNaN(d.getTime()) ? '' : getTodayJakartaIso(d);
    if (recDateIso === eventDateIso) {
      sum += Math.max(0, Math.round(Number(r.coinsEarned) || 0));
    }
  }
  return Math.min(safeMax, sum);
}

export function computeSundayEventAttemptCoins(params: {
  correctCount: number;
  maxStreak: number;
  score: number;
  stageId: LevelId | string;
  earnedTodaySoFar: number;
  maxDailyCoins?: number;
}): {
  rawEventCoins: number;
  coinsEarned: number;
  cappedByLimit: boolean;
  remainingAfter: number;
} {
  const {
    correctCount,
    maxStreak,
    score,
    stageId,
    earnedTodaySoFar,
    maxDailyCoins = SUNDAY_EVENT_MAX_COINS,
  } = params;
  const safeMax = Math.max(500, Math.min(20000, Math.round(Number(maxDailyCoins) || SUNDAY_EVENT_MAX_COINS)));
  const bp = getSundayStageBlueprint(stageId);

  let rawEventCoins = Math.max(0, Math.round(correctCount)) * bp.coinPerCorrect;
  if (maxStreak >= 6) {
    rawEventCoins += bp.streakBonus6;
  } else if (maxStreak >= 3) {
    rawEventCoins += bp.streakBonus3;
  }
  if (score >= 60) {
    rawEventCoins += bp.clearBonus;
  }
  if (score === 100) {
    rawEventCoins += bp.perfectBonus;
  }

  // Cap single result <= 2000 to satisfy Firestore rule ceiling, and total Sunday coins <= safeMax
  const singleAttemptClamped = Math.min(2000, Math.max(0, rawEventCoins));
  const safeEarnedBefore = Math.max(0, Math.round(earnedTodaySoFar));
  const remainingBefore = Math.max(0, safeMax - safeEarnedBefore);
  const coinsEarned = Math.min(singleAttemptClamped, remainingBefore);
  const cappedByLimit = singleAttemptClamped > remainingBefore;

  return {
    rawEventCoins: singleAttemptClamped,
    coinsEarned,
    cappedByLimit,
    remainingAfter: Math.max(0, remainingBefore - coinsEarned),
  };
}
