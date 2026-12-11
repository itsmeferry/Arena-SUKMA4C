export const DAILY_STREAK_REWARDS: Array<{
  day: number;
  coins: number;
  bonusLabel: string;
}> = [
  { day: 1, coins: 35, bonusLabel: 'Bekal Hari 1' },
  { day: 2, coins: 55, bonusLabel: 'Semangat +55' },
  { day: 3, coins: 80, bonusLabel: 'Bonus Tekun' },
  { day: 4, coins: 110, bonusLabel: 'Paket Rajin' },
  { day: 5, coins: 145, bonusLabel: 'Api Konsisten' },
  { day: 6, coins: 185, bonusLabel: 'Juara Harian' },
  { day: 7, coins: 280, bonusLabel: 'Peti Streak 7 Hari!' },
];

export const PET_FEED_COST_COINS = 40;
export const PET_FEED_XP_GAIN = 35;
export const PET_SEASON_POINTS_PER_FEED = 25;

export const PET_MAX_LEVEL = 15;
export const PET_XP_PER_LEVEL = 70;
export const PET_ULTIMATE_XP = (PET_MAX_LEVEL - 1) * PET_XP_PER_LEVEL;
export const PET_EVOLUTION_MILESTONE_LEVELS = [3, 5, 8, 11, 15] as const;

export type PetEvolutionStageId =
  | 'starter'
  | 'youngling'
  | 'awakened'
  | 'ascendant'
  | 'elite'
  | 'radiant'
  | 'ultimate';

export interface PetEvolutionStage {
  level: number;
  stageId: PetEvolutionStageId;
  stageName: string;
  label: string;
  auraLabel: string;
  currentLevelXp: number;
  nextLevelXp: number | null;
  progressPct: number;
  nextMilestoneLevel: number | null;
  unlockedMilestoneLevels: number[];
  isUltimate: boolean;
}

/** Pet XP is cumulative. Feeding rewards remain defined separately and unchanged. */
export function getPetEvolutionStage(xp: number): PetEvolutionStage {
  const safeXp = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const progressXp = Math.min(safeXp, PET_ULTIMATE_XP);
  const level = Math.min(PET_MAX_LEVEL, Math.floor(progressXp / PET_XP_PER_LEVEL) + 1);
  const stage =
    level >= 15
      ? { stageId: 'ultimate' as const, stageName: 'Ultimate', auraLabel: 'Astra Ultima · Aura Puncak' }
      : level >= 13
        ? { stageId: 'radiant' as const, stageName: 'Radiant', auraLabel: 'Aura Prisma Radiant' }
        : level >= 11
          ? { stageId: 'elite' as const, stageName: 'Elite', auraLabel: 'Aura Mahkota Elite' }
          : level >= 8
            ? { stageId: 'ascendant' as const, stageName: 'Ascendant', auraLabel: 'Aura Ascendant' }
            : level >= 5
              ? { stageId: 'awakened' as const, stageName: 'Awakened', auraLabel: 'Aura Kebangkitan' }
              : level >= 3
                ? { stageId: 'youngling' as const, stageName: 'Youngling', auraLabel: 'Aura Tunas Bercahaya' }
                : { stageId: 'starter' as const, stageName: 'Starter', auraLabel: 'Aura Sahabat Baru' };
  const currentLevelXp = (level - 1) * PET_XP_PER_LEVEL;
  const nextLevelXp = level >= PET_MAX_LEVEL ? null : level * PET_XP_PER_LEVEL;
  const nextMilestoneLevel =
    PET_EVOLUTION_MILESTONE_LEVELS.find((milestone) => milestone > level) ?? null;

  return {
    level,
    ...stage,
    label: `Lv.${level} · ${stage.stageName}`,
    currentLevelXp,
    nextLevelXp,
    progressPct:
      nextLevelXp === null
        ? 100
        : Math.max(0, Math.min(100, ((progressXp - currentLevelXp) / PET_XP_PER_LEVEL) * 100)),
    nextMilestoneLevel,
    unlockedMilestoneLevels: PET_EVOLUTION_MILESTONE_LEVELS.filter((milestone) => milestone <= level),
    isUltimate: level >= PET_MAX_LEVEL,
  };
}

/** Returns the server-authoritative Pet XP grant for one feed, never exceeding Ultimate XP. */
export function getPetFeedXpGain(currentXp: number): number {
  const safeCurrentXp = Math.max(0, Number.isFinite(currentXp) ? currentXp : 0);
  if (getPetEvolutionStage(safeCurrentXp).isUltimate) return 0;
  return Math.max(0, Math.min(PET_ULTIMATE_XP, safeCurrentXp + PET_FEED_XP_GAIN) - safeCurrentXp);
}

export interface SeasonTierReward {
  tier: number;
  requiredPoints: number;
  title: string;
  rewardCoins: number;
  unlockTitleId?: string;
}

export const CURRENT_SEASON_KEY = '2026-12';
export const CURRENT_SEASON_NAME = 'Musim Nusantara Cerdas';

export const SEASON_PASS_TIERS: SeasonTierReward[] = [
  { tier: 1, requiredPoints: 50, title: 'Langkah Musim', rewardCoins: 50 },
  { tier: 2, requiredPoints: 140, title: 'Bintang Harian', rewardCoins: 80 },
  {
    tier: 3,
    requiredPoints: 260,
    title: 'Penjelajah Tekun',
    rewardCoins: 110,
    unlockTitleId: 'title_penjelajah',
  },
  { tier: 4, requiredPoints: 400, title: 'Pejuang Kuis', rewardCoins: 150 },
  {
    tier: 5,
    requiredPoints: 580,
    title: 'Pawang Pet Setia',
    rewardCoins: 190,
    unlockTitleId: 'title_pawang_pet',
  },
  { tier: 6, requiredPoints: 780, title: 'Pemenang Mabar', rewardCoins: 240 },
  {
    tier: 7,
    requiredPoints: 1000,
    title: 'Grandmaster Arena',
    rewardCoins: 300,
    unlockTitleId: 'title_grandmaster',
  },
  {
    tier: 8,
    requiredPoints: 1300,
    title: 'Mahkota Musim Ini',
    rewardCoins: 450,
    unlockTitleId: 'title_legenda_musim',
  },
];

export interface DynamicTitleDefinition {
  id: string;
  label: string;
  badgeColorClass: string;
  requirementText: string;
}

export const DYNAMIC_TITLES: DynamicTitleDefinition[] = [
  {
    id: 'title_starter',
    label: 'Penantang Baru',
    badgeColorClass: 'bg-sky-100 text-sky-800 border-sky-200',
    requirementText: 'Gelar awal untuk semua pelajar.',
  },
  {
    id: 'title_streak_api',
    label: 'Api Konsisten',
    badgeColorClass: 'bg-amber-100 text-amber-900 border-amber-300',
    requirementText: 'Check-in streak 3 hari berturut-turut.',
  },
  {
    id: 'title_penakluk_duel',
    label: 'Penakluk Duel',
    badgeColorClass: 'bg-rose-100 text-rose-800 border-rose-300',
    requirementText: 'Menangkan minimal 1 pertandingan Duel Mabar.',
  },
  {
    id: 'title_raid_slayer',
    label: 'Penakluk Boss Raid',
    badgeColorClass: 'bg-violet-100 text-violet-800 border-violet-300',
    requirementText: 'Kalahkan Co-Op Arena Boss Level 3+.',
  },
  {
    id: 'title_juara_kilat',
    label: 'Master Mini Game',
    badgeColorClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    requirementText: 'Raih skor >= 60 pada Mini Game Arcade.',
  },
  {
    id: 'title_penjelajah',
    label: 'Penjelajah Nusantara',
    badgeColorClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    requirementText: 'Capai Tier 3 Season Pass.',
  },
  {
    id: 'title_pawang_pet',
    label: 'Pawang Pet Sejati',
    badgeColorClass: 'bg-orange-100 text-orange-800 border-orange-300',
    requirementText: 'Rawat Pet hingga Lv.2 atau Tier 5 Season Pass.',
  },
  {
    id: 'title_grandmaster',
    label: 'Grandmaster Sains',
    badgeColorClass: 'bg-violet-100 text-violet-800 border-violet-300',
    requirementText: 'Capai Tier 7 Season Pass.',
  },
  {
    id: 'title_legenda_musim',
    label: 'Legenda Musim',
    badgeColorClass: 'bg-amber-400 text-slate-950 border-amber-500',
    requirementText: 'Selesaikan seluruh Tier 8 Season Pass.',
  },
];

export function getDynamicTitleById(id?: string | null): DynamicTitleDefinition {
  return DYNAMIC_TITLES.find((t) => t.id === id) || DYNAMIC_TITLES[0];
}

// ==================== 07:00 WIB DAILY CHECK-IN CYCLE HELPERS ====================

const CHECKIN_RESET_HOUR_WIB = 7;

/**
 * Computes the Daily Check-In cycle date key (YYYY-MM-DD) anchored at 07:00 WIB (Asia/Jakarta).
 * Example:
 *  - 2026-12-09 06:59 WIB -> '2026-12-08'
 *  - 2026-12-09 07:00 WIB -> '2026-12-09'
 *  - 2026-12-10 06:59 WIB -> '2026-12-09'
 *  - 2026-12-10 07:00 WIB -> '2026-12-10'
 */
export function getCheckinCycleKeyWib(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() - CHECKIN_RESET_HOUR_WIB * 60 * 60 * 1000);
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(shifted);
  } catch {
    const wibMs = shifted.getTime() + 7 * 60 * 60 * 1000;
    return new Date(wibMs).toISOString().slice(0, 10);
  }
}

export function getPreviousCheckinCycleKeyWib(cycleKey: string): string {
  const [y, m, d] = cycleKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns the exact epoch timestamp (ms) for the upcoming 07:00 WIB reset.
 */
export function getNextCheckinResetAtMs(now: Date = new Date()): number {
  let todayWibDate = '';
  try {
    todayWibDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    todayWibDate = new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }
  const today07WibMs = Date.parse(`${todayWibDate}T07:00:00+07:00`);
  if (!Number.isFinite(today07WibMs)) {
    return now.getTime() + 24 * 60 * 60 * 1000;
  }
  return now.getTime() >= today07WibMs
    ? today07WibMs + 24 * 60 * 60 * 1000
    : today07WibMs;
}

export function formatCheckinResetCountdown(now: Date = new Date()): string {
  const diffSec = Math.max(0, Math.floor((getNextCheckinResetAtMs(now) - now.getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hours).padStart(2, '0')}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
}

// ==================== CO-OP ARENA ESCALATING BOSS TIERS ====================

export interface RaidBossTierSpec {
  level: number;
  name: string;
  subtitle: string;
  difficultyLabel: 'Pemula' | 'Menengah' | 'Sulit' | 'Ahli' | 'Legenda' | 'Apex';
  maxHp: number;
  baseDamage: number;
  counterHealOnWrong: number;
  questionTimeLimitSec: number | null;
  rewardCoins: number;
  seasonPoints: number;
  badgeClass: string;
}

const BASE_RAID_BOSS_TIERS: RaidBossTierSpec[] = [
  {
    level: 1,
    name: 'Penjaga Labirin Angka',
    subtitle: 'Boss Pemula · Pemanasan Lintas Mapel',
    difficultyLabel: 'Pemula',
    maxHp: 120,
    baseDamage: 24,
    counterHealOnWrong: 0,
    questionTimeLimitSec: null,
    rewardCoins: 35,
    seasonPoints: 35,
    badgeClass: 'bg-emerald-500/25 text-emerald-100 border-emerald-300/40',
  },
  {
    level: 2,
    name: 'Golem Sains Kristal',
    subtitle: 'Boss Menengah · Perisai Pemulih (+10 HP jika meleset)',
    difficultyLabel: 'Menengah',
    maxHp: 180,
    baseDamage: 22,
    counterHealOnWrong: 10,
    questionTimeLimitSec: 30,
    rewardCoins: 50,
    seasonPoints: 45,
    badgeClass: 'bg-sky-500/25 text-sky-100 border-sky-300/40',
  },
  {
    level: 3,
    name: 'Ksatria Sejarah Nusantara',
    subtitle: 'Boss Sulit · Soal Analitis + Batas Waktu 24 dtk',
    difficultyLabel: 'Sulit',
    maxHp: 250,
    baseDamage: 20,
    counterHealOnWrong: 12,
    questionTimeLimitSec: 24,
    rewardCoins: 65,
    seasonPoints: 60,
    badgeClass: 'bg-amber-500/25 text-amber-100 border-amber-300/40',
  },
  {
    level: 4,
    name: 'Naga Logika Emas',
    subtitle: 'Boss Ahli · Tantangan HOTS & Kecepatan 20 dtk',
    difficultyLabel: 'Ahli',
    maxHp: 340,
    baseDamage: 20,
    counterHealOnWrong: 15,
    questionTimeLimitSec: 20,
    rewardCoins: 85,
    seasonPoints: 75,
    badgeClass: 'bg-rose-500/25 text-rose-100 border-rose-300/40',
  },
  {
    level: 5,
    name: 'Maharaja Multiverse PintarVerse',
    subtitle: 'Boss Legenda · Gabungan Master Tersulit 18 dtk',
    difficultyLabel: 'Legenda',
    maxHp: 440,
    baseDamage: 20,
    counterHealOnWrong: 18,
    questionTimeLimitSec: 18,
    rewardCoins: 110,
    seasonPoints: 95,
    badgeClass: 'bg-fuchsia-500/30 text-fuchsia-100 border-fuchsia-300/50',
  },
];

export function getRaidBossSpec(bossLevel: number): RaidBossTierSpec {
  const safeLv = Math.max(1, Math.round(Number(bossLevel) || 1));
  const preset = BASE_RAID_BOSS_TIERS.find((b) => b.level === safeLv);
  if (preset) return preset;

  const extra = safeLv - 5;
  return {
    level: safeLv,
    name: `Titan Apex Multiverse Lv.${safeLv}`,
    subtitle: `Boss Apex Tanpa Batas · Serangan Cepat ${Math.max(12, 18 - extra)} dtk`,
    difficultyLabel: 'Apex',
    maxHp: 440 + extra * 100,
    baseDamage: 20,
    counterHealOnWrong: Math.min(30, 18 + extra * 3),
    questionTimeLimitSec: Math.max(12, 18 - extra),
    rewardCoins: Math.min(150, 110 + extra * 10),
    seasonPoints: Math.min(140, 95 + extra * 10),
    badgeClass: 'bg-amber-400/30 text-amber-100 border-amber-200/60',
  };
}

