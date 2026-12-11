import fs from 'node:fs';
import path from 'node:path';
import { getTodayJakartaIso } from '../src/data/examSchedule';
import {
  CURRENT_SEASON_KEY,
  DAILY_STREAK_REWARDS,
  DYNAMIC_TITLES,
  PET_FEED_COST_COINS,
  PET_FEED_XP_GAIN,
  PET_ULTIMATE_XP,
  PET_SEASON_POINTS_PER_FEED,
  SEASON_PASS_TIERS,
  getCheckinCycleKeyWib,
  getPetEvolutionStage,
  getPreviousCheckinCycleKeyWib,
  getRaidBossSpec,
} from '../src/data/engagementCatalog';
import type { PetCareRecord, StudentEngagementState } from '../src/types/platform';
import { writeJsonAtomic } from './atomicFs';

interface EngagementStore {
  version: number;
  updatedAt: string;
  byStudentId: Record<string, StudentEngagementState>;
}

const MAX_DAILY_MINIGAME_COINS = 200;
const MAX_DAILY_RAID_COINS = 400;

function getEngagementFilePath(rootDir: string): string {
  return path.join(rootDir, 'data', 'engagement.json');
}

function createDefaultEngagement(studentId: string): StudentEngagementState {
  return {
    studentId,
    streakDays: 0,
    lastCheckinDate: null,
    claimedStreakCycleDays: [],
    totalCheckins: 0,
    petCareByPetId: {},
    seasonKey: CURRENT_SEASON_KEY,
    seasonPoints: 0,
    claimedSeasonTiers: [],
    unlockedTitles: ['title_starter'],
    equippedTitle: 'title_starter',
    miniGameDailyDate: getTodayJakartaIso(),
    miniGameDailyCoins: 0,
    miniGameBestScores: {},
    miniGamesPlayed: 0,
    duelMatches: 0,
    duelWins: 0,
    raidClears: 0,
    highestRaidBossLevel: 0,
    lastRaidDate: null,
    raidDailyDate: getCheckinCycleKeyWib(),
    raidDailyCoins: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function readEngagementStore(rootDir: string): EngagementStore {
  const filePath = getEngagementFilePath(rootDir);
  if (!fs.existsSync(filePath)) {
    return { version: 1, updatedAt: new Date().toISOString(), byStudentId: {} };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<EngagementStore>;
    return {
      version: typeof raw.version === 'number' ? raw.version : 1,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      byStudentId:
        raw.byStudentId && typeof raw.byStudentId === 'object' ? raw.byStudentId : {},
    };
  } catch {
    return { version: 1, updatedAt: new Date().toISOString(), byStudentId: {} };
  }
}

export function writeEngagementStore(rootDir: string, store: EngagementStore) {
  const dataDir = path.join(rootDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  writeJsonAtomic(getEngagementFilePath(rootDir), {
    ...store,
    updatedAt: new Date().toISOString(),
  });
}

function normalizeStudentEngagement(raw: StudentEngagementState): StudentEngagementState {
  const state = { ...raw };
  if (state.seasonKey !== CURRENT_SEASON_KEY) {
    state.seasonKey = CURRENT_SEASON_KEY;
    state.seasonPoints = 0;
    state.claimedSeasonTiers = [];
  }
  if (!Array.isArray(state.unlockedTitles) || state.unlockedTitles.length === 0) {
    state.unlockedTitles = ['title_starter'];
  } else if (!state.unlockedTitles.includes('title_starter')) {
    state.unlockedTitles = ['title_starter', ...state.unlockedTitles];
  }
  if (!state.equippedTitle) state.equippedTitle = 'title_starter';
  if (!state.petCareByPetId || typeof state.petCareByPetId !== 'object') {
    state.petCareByPetId = {};
  } else {
    state.petCareByPetId = Object.fromEntries(
      Object.entries(state.petCareByPetId).map(([petId, record]) => {
        const xp = Math.max(0, Number(record?.xp) || 0);
        return [
          petId,
          {
            ...record,
            petId: typeof record?.petId === 'string' ? record.petId : petId,
            xp,
            level: getPetEvolutionStage(xp).level,
          },
        ];
      }),
    );
  }
  if (!state.miniGameBestScores || typeof state.miniGameBestScores !== 'object') {
    state.miniGameBestScores = {};
  }
  if (!Array.isArray(state.claimedStreakCycleDays)) {
    state.claimedStreakCycleDays = [];
  }
  state.totalCheckins = Math.max(
    Number(state.totalCheckins) || 0,
    state.streakDays > 0 ? state.streakDays : state.lastCheckinDate ? 1 : 0,
  );
  state.miniGamesPlayed = Math.max(
    Number(state.miniGamesPlayed) || 0,
    Object.keys(state.miniGameBestScores).length,
  );
  state.raidClears = Math.max(0, Number(state.raidClears) || 0);
  state.highestRaidBossLevel = Math.max(0, Number(state.highestRaidBossLevel) || 0);
  return state;
}

export function getStudentEngagement(rootDir: string, studentId: string): StudentEngagementState {
  const store = readEngagementStore(rootDir);
  const existing = store.byStudentId[studentId];
  return normalizeStudentEngagement(existing || createDefaultEngagement(studentId));
}

export function saveStudentEngagement(
  rootDir: string,
  state: StudentEngagementState,
): StudentEngagementState {
  const store = readEngagementStore(rootDir);
  const next: StudentEngagementState = {
    ...normalizeStudentEngagement(state),
    updatedAt: new Date().toISOString(),
  };
  store.byStudentId[state.studentId] = next;
  writeEngagementStore(rootDir, store);
  return next;
}

/**
 * Safely merges client passport engagement backup when server engagement store is empty/older
 * (e.g. after server restart or cross-domain recovery). Never grants extra coins.
 */
export function mergeStudentEngagementFromBackup(
  rootDir: string,
  studentId: string,
  backup?: Partial<StudentEngagementState> | null,
): StudentEngagementState {
  const current = getStudentEngagement(rootDir, studentId);
  if (!backup || typeof backup !== 'object') return current;

  const backupLast = typeof backup.lastCheckinDate === 'string' ? backup.lastCheckinDate : null;
  const serverLast = current.lastCheckinDate;
  const shouldTakeCheckin =
    Boolean(backupLast) &&
    (!serverLast ||
      backupLast! > serverLast ||
      (backupLast === serverLast && (Number(backup.streakDays) || 0) > current.streakDays));

  const next: StudentEngagementState = {
    ...current,
    ...(shouldTakeCheckin
      ? {
          lastCheckinDate: backupLast,
          streakDays: Math.max(current.streakDays, Number(backup.streakDays) || 1),
          claimedStreakCycleDays: Array.isArray(backup.claimedStreakCycleDays)
            ? backup.claimedStreakCycleDays.filter((d) => Number.isFinite(Number(d))).map(Number)
            : current.claimedStreakCycleDays,
          totalCheckins: Math.max(
            current.totalCheckins || 0,
            Number(backup.totalCheckins) || Number(backup.streakDays) || 1,
          ),
        }
      : {}),
    raidClears: Math.max(current.raidClears || 0, Number(backup.raidClears) || 0),
    highestRaidBossLevel: Math.max(
      current.highestRaidBossLevel || 0,
      Number(backup.highestRaidBossLevel) || 0,
    ),
    lastRaidDate: current.lastRaidDate || (typeof backup.lastRaidDate === 'string' ? backup.lastRaidDate : null),
    seasonPoints: Math.max(current.seasonPoints, Number(backup.seasonPoints) || 0),
    unlockedTitles: Array.from(
      new Set([
        ...current.unlockedTitles,
        ...(Array.isArray(backup.unlockedTitles) ? backup.unlockedTitles.map(String) : []),
      ]),
    ),
  };

  if (
    next.lastCheckinDate !== current.lastCheckinDate ||
    next.streakDays !== current.streakDays ||
    (next.raidClears || 0) !== (current.raidClears || 0) ||
    (next.highestRaidBossLevel || 0) !== (current.highestRaidBossLevel || 0) ||
    next.seasonPoints !== current.seasonPoints
  ) {
    return saveStudentEngagement(rootDir, next);
  }
  return current;
}

export function addTitleIfMissing(state: StudentEngagementState, titleId: string): StudentEngagementState {
  if (!DYNAMIC_TITLES.some((t) => t.id === titleId)) return state;
  if (state.unlockedTitles.includes(titleId)) return state;
  return {
    ...state,
    unlockedTitles: [...state.unlockedTitles, titleId],
  };
}

export function performDailyStreakCheckin(
  rootDir: string,
  studentId: string,
): {
  alreadyCheckedIn: boolean;
  rewardCoins: number;
  cycleDay: number;
  cycleKey: string;
  engagement: StudentEngagementState;
} {
  // Anchored strictly to 07:00 WIB (Asia/Jakarta) next day reset
  const currentCycleKey = getCheckinCycleKeyWib();
  const prevCycleKey = getPreviousCheckinCycleKeyWib(currentCycleKey);
  let eng = getStudentEngagement(rootDir, studentId);

  if (eng.lastCheckinDate === currentCycleKey) {
    const cycleDay = Math.max(1, ((eng.streakDays - 1) % 7) + 1);
    return {
      alreadyCheckedIn: true,
      rewardCoins: 0,
      cycleDay,
      cycleKey: currentCycleKey,
      engagement: eng,
    };
  }

  const nextStreak = eng.lastCheckinDate === prevCycleKey ? eng.streakDays + 1 : 1;
  const cycleDay = ((nextStreak - 1) % 7) + 1;
  const prevClaimed =
    cycleDay === 1 ? [] : eng.claimedStreakCycleDays.filter((d) => d < cycleDay);
  const rewardDef = DAILY_STREAK_REWARDS.find((r) => r.day === cycleDay) || DAILY_STREAK_REWARDS[0];

  eng = {
    ...eng,
    streakDays: nextStreak,
    lastCheckinDate: currentCycleKey,
    claimedStreakCycleDays: [...prevClaimed, cycleDay],
    totalCheckins: Math.max(nextStreak, (eng.totalCheckins || 0) + 1),
    seasonPoints: eng.seasonPoints + 30,
  };

  if (nextStreak >= 3) {
    eng = addTitleIfMissing(eng, 'title_streak_api');
  }

  const saved = saveStudentEngagement(rootDir, eng);
  return {
    alreadyCheckedIn: false,
    rewardCoins: rewardDef.coins,
    cycleDay,
    cycleKey: currentCycleKey,
    engagement: saved,
  };
}

export function recordRaidVictory(
  rootDir: string,
  studentId: string,
  bossLevel: number,
): {
  awardedCoins: number;
  cappedByDailyLimit: boolean;
  seasonPointsAdded: number;
  bossLevel: number;
  bossName: string;
  engagement: StudentEngagementState;
} {
  const safeBossLevel = Math.max(1, Math.min(50, Math.round(Number(bossLevel) || 1)));
  const bossSpec = getRaidBossSpec(safeBossLevel);
  const cycleKey = getCheckinCycleKeyWib();
  let eng = getStudentEngagement(rootDir, studentId);

  const dailyRaidCoinsSoFar = eng.raidDailyDate === cycleKey ? eng.raidDailyCoins || 0 : 0;
  const remainingCap = Math.max(0, MAX_DAILY_RAID_COINS - dailyRaidCoinsSoFar);
  const awardedCoins = Math.min(remainingCap, bossSpec.rewardCoins);
  const cappedByDailyLimit = awardedCoins < bossSpec.rewardCoins;

  eng = {
    ...eng,
    raidClears: (eng.raidClears || 0) + 1,
    highestRaidBossLevel: Math.max(eng.highestRaidBossLevel || 0, safeBossLevel),
    lastRaidDate: cycleKey,
    raidDailyDate: cycleKey,
    raidDailyCoins: dailyRaidCoinsSoFar + awardedCoins,
    seasonPoints: eng.seasonPoints + bossSpec.seasonPoints,
  };

  if (safeBossLevel >= 3) {
    eng = addTitleIfMissing(eng, 'title_raid_slayer');
  }

  const saved = saveStudentEngagement(rootDir, eng);
  return {
    awardedCoins,
    cappedByDailyLimit,
    seasonPointsAdded: bossSpec.seasonPoints,
    bossLevel: safeBossLevel,
    bossName: bossSpec.name,
    engagement: saved,
  };
}

export function performPetFeed(
  rootDir: string,
  studentId: string,
  petId: string,
): {
  costCoins: number;
  petRecord: PetCareRecord;
  evolvedToLevel?: number;
  xpGained: number;
  atMaxLevel: boolean;
  engagement: StudentEngagementState;
} {
  let eng = getStudentEngagement(rootDir, studentId);
  const existing = eng.petCareByPetId[petId] || {
    petId,
    level: 1 as const,
    xp: 0,
    fullness: 60,
    happiness: 65,
    feedCount: 0,
  };

  const previousStage = getPetEvolutionStage(existing.xp);
  const xpGained = previousStage.isUltimate
    ? 0
    : Math.min(PET_ULTIMATE_XP, existing.xp + PET_FEED_XP_GAIN) - existing.xp;
  const nextXp = existing.xp + xpGained;
  const nextStage = getPetEvolutionStage(nextXp);

  const updatedPet: PetCareRecord = {
    petId,
    level: nextStage.level,
    xp: nextXp,
    fullness: Math.min(100, existing.fullness + 25),
    happiness: Math.min(100, existing.happiness + 20),
    feedCount: existing.feedCount + 1,
    lastFedAt: new Date().toISOString(),
  };

  eng = {
    ...eng,
    petCareByPetId: {
      ...eng.petCareByPetId,
      [petId]: updatedPet,
    },
    seasonPoints: eng.seasonPoints + PET_SEASON_POINTS_PER_FEED,
  };

  if (nextStage.level >= 2) {
    eng = addTitleIfMissing(eng, 'title_pawang_pet');
  }

  const saved = saveStudentEngagement(rootDir, eng);
  return {
    costCoins: PET_FEED_COST_COINS,
    petRecord: updatedPet,
    evolvedToLevel: nextStage.level > previousStage.level ? nextStage.level : undefined,
    xpGained,
    atMaxLevel: nextStage.isUltimate,
    engagement: saved,
  };
}

export function performClaimSeasonTier(
  rootDir: string,
  studentId: string,
  tierNumber: number,
): {
  ok: boolean;
  error?: string;
  rewardCoins: number;
  unlockedTitleId?: string;
  engagement: StudentEngagementState;
} {
  let eng = getStudentEngagement(rootDir, studentId);
  const tierDef = SEASON_PASS_TIERS.find((t) => t.tier === tierNumber);
  if (!tierDef) {
    return { ok: false, error: 'Tier Season Pass tidak valid.', rewardCoins: 0, engagement: eng };
  }
  if (eng.claimedSeasonTiers.includes(tierNumber)) {
    return {
      ok: false,
      error: `Hadiah Tier ${tierNumber} sudah pernah diklaim.`,
      rewardCoins: 0,
      engagement: eng,
    };
  }
  if (eng.seasonPoints < tierDef.requiredPoints) {
    return {
      ok: false,
      error: `Poin Musim belum mencukupi (${eng.seasonPoints}/${tierDef.requiredPoints} poin).`,
      rewardCoins: 0,
      engagement: eng,
    };
  }

  eng = {
    ...eng,
    claimedSeasonTiers: [...eng.claimedSeasonTiers, tierNumber].sort((a, b) => a - b),
  };
  if (tierDef.unlockTitleId) {
    eng = addTitleIfMissing(eng, tierDef.unlockTitleId);
  }
  const saved = saveStudentEngagement(rootDir, eng);
  return {
    ok: true,
    rewardCoins: tierDef.rewardCoins,
    unlockedTitleId: tierDef.unlockTitleId,
    engagement: saved,
  };
}

export function awardMiniGameProgress(
  rootDir: string,
  studentId: string,
  gameMode: string,
  score: number,
  requestedCoins: number,
): {
  awardedCoins: number;
  cappedByDailyLimit: boolean;
  seasonPointsAdded: number;
  engagement: StudentEngagementState;
} {
  const today = getTodayJakartaIso();
  let eng = getStudentEngagement(rootDir, studentId);
  const dailyCoinsSoFar = eng.miniGameDailyDate === today ? eng.miniGameDailyCoins || 0 : 0;
  const remaining = Math.max(0, MAX_DAILY_MINIGAME_COINS - dailyCoinsSoFar);
  const cleanReq = Math.max(0, Math.min(80, Math.round(requestedCoins)));
  const awardedCoins = Math.min(remaining, cleanReq);
  const cappedByDailyLimit = awardedCoins < cleanReq;
  const seasonPointsAdded = Math.max(10, Math.min(60, Math.round(score / 2)));

  const prevBest = eng.miniGameBestScores[gameMode] || 0;
  eng = {
    ...eng,
    miniGameDailyDate: today,
    miniGameDailyCoins: dailyCoinsSoFar + awardedCoins,
    miniGameBestScores: {
      ...eng.miniGameBestScores,
      [gameMode]: Math.max(prevBest, Math.round(score)),
    },
    miniGamesPlayed: (eng.miniGamesPlayed || 0) + 1,
    seasonPoints: eng.seasonPoints + seasonPointsAdded,
  };

  if (score >= 60) {
    eng = addTitleIfMissing(eng, 'title_juara_kilat');
  }

  const saved = saveStudentEngagement(rootDir, eng);
  return {
    awardedCoins,
    cappedByDailyLimit,
    seasonPointsAdded,
    engagement: saved,
  };
}

export function recordDuelParticipation(
  rootDir: string,
  studentId: string,
  won: boolean,
  seasonPointsAdded: number,
): StudentEngagementState {
  let eng = getStudentEngagement(rootDir, studentId);
  eng = {
    ...eng,
    duelMatches: eng.duelMatches + 1,
    duelWins: eng.duelWins + (won ? 1 : 0),
    seasonPoints: eng.seasonPoints + seasonPointsAdded,
  };
  if (won) {
    eng = addTitleIfMissing(eng, 'title_penakluk_duel');
  }
  return saveStudentEngagement(rootDir, eng);
}

export function addQuizSeasonBonus(
  rootDir: string,
  studentId: string,
  score: number,
): StudentEngagementState {
  const eng = getStudentEngagement(rootDir, studentId);
  const pts = Math.max(15, Math.round(score * 0.45));
  return saveStudentEngagement(rootDir, {
    ...eng,
    seasonPoints: eng.seasonPoints + pts,
  });
}
