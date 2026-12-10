import { getTodayJakartaIso } from '../data/examSchedule';
import { SUNDAY_EVENT_ID } from '../data/sundayEvent';
import type { QuestHistoryEntry, QuestItem, QuestStatus } from '../types/platform';
import type { QuizResultRecord } from '../types/quiz';

export function getJakartaWeekKey(now: Date = new Date()): string {
  const iso = getTodayJakartaIso(now);
  const d = new Date(`${iso}T12:00:00+07:00`);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return `week-${d.toISOString().slice(0, 10)}`;
}

function addDaysIso(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatShortWibDate(dateIso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
    }).format(new Date(`${dateIso}T12:00:00+07:00`));
  } catch {
    return dateIso;
  }
}

export interface QuestDefinition {
  id: string;
  cycle: 'daily' | 'weekly';
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
}

export const QUEST_CATALOG: QuestDefinition[] = [
  {
    id: 'daily_1_quiz',
    cycle: 'daily',
    title: 'Misi Harian: 1 Sesi Belajar',
    description: 'Selesaikan minimal 1 sesi kuis atau simulasi ujian hari ini.',
    target: 1,
    rewardCoins: 60,
  },
  {
    id: 'daily_score_80',
    cycle: 'daily',
    title: 'Bintang Fokus Hari Ini',
    description: 'Raih nilai minimal 80 pada salah satu sesi belajar hari ini.',
    target: 1,
    rewardCoins: 90,
  },
  {
    id: 'daily_combo_5',
    cycle: 'daily',
    title: 'Combo Akurat 5x',
    description: 'Catat minimal 5 jawaban benar beruntun dalam satu sesi hari ini.',
    target: 1,
    rewardCoins: 75,
  },
  {
    id: 'daily_academy_lesson',
    cycle: 'daily',
    title: 'Penjelajah PintarVerse Academy',
    description: 'Tuntaskan minimal 1 materi konsep di PintarVerse Academy.',
    target: 1,
    rewardCoins: 50,
  },
  {
    id: 'weekly_3_subjects',
    cycle: 'weekly',
    title: 'Misi Mingguan: 3 Mapel Berbeda',
    description: 'Latih minimal 3 mata pelajaran berbeda dalam minggu ini.',
    target: 3,
    rewardCoins: 200,
  },
  {
    id: 'weekly_sunday_event',
    cycle: 'weekly',
    title: 'Pejuang Minggu Berkah',
    description: 'Ikuti dan selesaikan minimal 1 Pos pada Event Minggu Berkah Koin.',
    target: 1,
    rewardCoins: 250,
  },
];

export function evaluateQuests(params: {
  studentResults: QuizResultRecord[];
  completedAcademyTopics: string[];
  claimedQuests: Record<string, string[]>;
  gradeId?: string | null;
  dailyBonusMultiplier?: number;
  now?: Date;
}): QuestItem[] {
  const {
    studentResults,
    completedAcademyTopics,
    claimedQuests,
    gradeId,
    dailyBonusMultiplier = 1,
    now = new Date(),
  } = params;
  const isSmp = String(gradeId || '').toLowerCase().startsWith('smp');
  const todayIso = getTodayJakartaIso(now);
  const weekKey = getJakartaWeekKey(now);
  const safeMultiplier = Math.max(1, Math.min(3, Number(dailyBonusMultiplier) || 1));

  // Determine Monday..Sunday range for current Jakarta week
  const weekStartIso = weekKey.replace('week-', '');
  const weekEndIso = addDaysIso(weekStartIso, 6);

  const dailyStartsAt = `${todayIso}T00:00:00+07:00`;
  const dailyEndsAt = `${todayIso}T23:59:59+07:00`;
  const weeklyStartsAt = `${weekStartIso}T00:00:00+07:00`;
  const weeklyEndsAt = `${weekEndIso}T23:59:59+07:00`;

  const todayResults = studentResults.filter((r) => {
    const d = r.completedAt ? new Date(r.completedAt) : null;
    return d && !Number.isNaN(d.getTime()) && getTodayJakartaIso(d) === todayIso;
  });

  const weekResults = studentResults.filter((r) => {
    const d = r.completedAt ? new Date(r.completedAt) : null;
    if (!d || Number.isNaN(d.getTime())) return false;
    return getTodayJakartaIso(d) >= weekStartIso;
  });

  const weeklyDistinctSubjects = new Set(
    weekResults
      .filter((r) => r.subjectId !== SUNDAY_EVENT_ID && r.subjectId !== 'misi-jumat')
      .map((r) => r.subjectId),
  );
  const sundayClearsThisWeek = weekResults.filter(
    (r) => r.subjectId === SUNDAY_EVENT_ID && r.score >= 60,
  ).length;

  return QUEST_CATALOG.filter((def) => (isSmp ? def.id !== 'weekly_sunday_event' : true)).map((def) => {
    const cycleKey = def.cycle === 'daily' ? todayIso : weekKey;
    const claimedList = claimedQuests[cycleKey] || [];
    const claimed = claimedList.includes(def.id);

    let progress = 0;
    if (def.id === 'daily_1_quiz') {
      progress = Math.min(1, todayResults.length);
    } else if (def.id === 'daily_score_80') {
      progress = todayResults.some((r) => r.score >= 80) ? 1 : 0;
    } else if (def.id === 'daily_combo_5') {
      progress = todayResults.some((r) => (r.maxStreak || 0) >= 5) ? 1 : 0;
    } else if (def.id === 'daily_academy_lesson') {
      progress = completedAcademyTopics.length > 0 ? 1 : 0;
    } else if (def.id === 'weekly_3_subjects') {
      progress = Math.min(isSmp ? 2 : 3, weeklyDistinctSubjects.size);
    } else if (def.id === 'weekly_sunday_event') {
      progress = Math.min(1, sundayClearsThisWeek);
    }

    const effectiveTarget = isSmp && def.id === 'weekly_3_subjects' ? 2 : def.target;
    const completed = progress >= effectiveTarget;
    const appliedMultiplier = def.cycle === 'daily' ? safeMultiplier : 1;
    const effectiveRewardCoins = Math.round(def.rewardCoins * appliedMultiplier);

    const status: QuestStatus = claimed
      ? 'claimed'
      : completed
        ? 'completed'
        : progress > 0
          ? 'in_progress'
          : 'not_started';

    const localizedTitle =
      isSmp && def.id === 'daily_academy_lesson'
        ? 'Penjelajah Akademi Sains'
        : isSmp && def.id === 'weekly_3_subjects'
          ? 'Misi Mingguan: 2 Modul Sains Berbeda'
          : def.title;
    const localizedDesc =
      isSmp && def.id === 'daily_academy_lesson'
        ? 'Tuntaskan minimal 1 materi konsep di Akademi Sains.'
        : isSmp && def.id === 'weekly_3_subjects'
          ? 'Latih minimal 2 modul OSN IPA SMP berbeda dalam minggu ini.'
          : def.description;

    const windowLabel =
      def.cycle === 'daily'
        ? `Hari ini (${formatShortWibDate(todayIso)}) · 00:00–23:59 WIB`
        : `${formatShortWibDate(weekStartIso)} – ${formatShortWibDate(weekEndIso)} WIB`;

    return {
      ...def,
      title: localizedTitle,
      description: localizedDesc,
      target: effectiveTarget,
      rewardCoins: effectiveRewardCoins,
      cycleKey,
      progress,
      completed,
      claimed,
      startsAt: def.cycle === 'daily' ? dailyStartsAt : weeklyStartsAt,
      endsAt: def.cycle === 'daily' ? dailyEndsAt : weeklyEndsAt,
      windowLabel,
      status,
      bonusMultiplier: appliedMultiplier,
    };
  });
}

export const SYNC_APOLOGY_CYCLE_KEY = 'compensation-2026-12-01';
export const SYNC_APOLOGY_QUEST_ID = 'sync_apology_1000';
export const SYNC_APOLOGY_REWARD_COINS = 1000;
export const SYNC_APOLOGY_CUTOFF_ISO = '2026-12-10T00:00:00.000Z';

const QUEST_REWARD_BY_ID: Record<string, number> = {
  ...Object.fromEntries(QUEST_CATALOG.map((q) => [q.id, q.rewardCoins])),
  [SYNC_APOLOGY_QUEST_ID]: SYNC_APOLOGY_REWARD_COINS,
};

export function getQuestHistory(params: {
  claimedQuests?: Record<string, string[]>;
  claimedQuestRewards?: Record<string, number>;
  gradeId?: string | null;
}): QuestHistoryEntry[] {
  const { claimedQuests = {}, claimedQuestRewards = {}, gradeId } = params;
  const isSmp = String(gradeId || '').toLowerCase().startsWith('smp');
  const entries: QuestHistoryEntry[] = [];

  for (const [cycleKey, questIds] of Object.entries(claimedQuests)) {
    if (!Array.isArray(questIds)) continue;
    for (const questId of Array.from(new Set(questIds.map(String)))) {
      const rewardOverride = claimedQuestRewards[`${cycleKey}:${questId}`];
      const rewardCoins =
        typeof rewardOverride === 'number' && Number.isFinite(rewardOverride)
          ? Math.max(0, Math.round(rewardOverride))
          : QUEST_REWARD_BY_ID[questId] || 0;

      if (questId === SYNC_APOLOGY_QUEST_ID || cycleKey === SYNC_APOLOGY_CYCLE_KEY) {
        entries.push({
          id: `${cycleKey}:${questId}`,
          cycleKey,
          questId,
          title: 'Kompensasi Resmi Sinkronisasi Server',
          cycle: 'compensation',
          rewardCoins,
          cycleLabel: '01 Des 2026',
        });
        continue;
      }

      const def = QUEST_CATALOG.find((q) => q.id === questId);
      const isWeekly = cycleKey.startsWith('week-') || def?.cycle === 'weekly';
      const title =
        isSmp && questId === 'daily_academy_lesson'
          ? 'Penjelajah Akademi Sains'
          : isSmp && questId === 'weekly_3_subjects'
            ? 'Misi Mingguan: 2 Modul Sains Berbeda'
            : def?.title || questId;

      const cycleLabel = isWeekly
        ? `Pekan ${formatShortWibDate(cycleKey.replace('week-', ''))}`
        : formatShortWibDate(cycleKey);

      entries.push({
        id: `${cycleKey}:${questId}`,
        cycleKey,
        questId,
        title,
        cycle: isWeekly ? 'weekly' : 'daily',
        rewardCoins,
        cycleLabel,
      });
    }
  }

  return entries.sort((a, b) => b.cycleKey.localeCompare(a.cycleKey));
}

export function hasSyncApologyCompensation(
  progress?: {
    claimedQuests?: Record<string, string[]>;
    claimedQuestRewards?: Record<string, number>;
  } | null,
): boolean {
  if (!progress) return false;
  const claimedInCycle = progress.claimedQuests?.[SYNC_APOLOGY_CYCLE_KEY];
  if (Array.isArray(claimedInCycle) && claimedInCycle.includes(SYNC_APOLOGY_QUEST_ID)) {
    return true;
  }
  const rewardKey = `${SYNC_APOLOGY_CYCLE_KEY}:${SYNC_APOLOGY_QUEST_ID}`;
  const rewardVal = progress.claimedQuestRewards?.[rewardKey];
  return typeof rewardVal === 'number' && rewardVal >= SYNC_APOLOGY_REWARD_COINS;
}

export function computeClaimedQuestCoins(
  progress?: {
    claimedQuests?: Record<string, string[]>;
    claimedQuestRewards?: Record<string, number>;
  } | null,
): number {
  if (!progress || !progress.claimedQuests || typeof progress.claimedQuests !== 'object') {
    return 0;
  }
  let total = 0;
  const rewardOverrides =
    progress.claimedQuestRewards && typeof progress.claimedQuestRewards === 'object'
      ? progress.claimedQuestRewards
      : {};

  for (const [cycleKey, questIds] of Object.entries(progress.claimedQuests)) {
    if (!Array.isArray(questIds)) continue;
    for (const questId of new Set(questIds.map(String))) {
      const overrideVal = rewardOverrides[`${cycleKey}:${questId}`];
      if (typeof overrideVal === 'number' && Number.isFinite(overrideVal) && overrideVal >= 0) {
        total += Math.round(overrideVal);
      } else {
        total += QUEST_REWARD_BY_ID[questId] || 0;
      }
    }
  }
  return Math.max(0, Math.round(total));
}
