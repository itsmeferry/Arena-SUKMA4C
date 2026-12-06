import { getTodayJakartaIso } from './examSchedule';
import { FRIDAY_DROP_ITEMS } from './shopCatalog';
import { getSubjectsForGrade } from './subjects';
import { getJakartaClockParts, seededShuffle } from './sundayEvent';
import type {
  AnySubjectConfig,
  EventSubjectId,
  QuizQuestion,
  ShopItem,
  SubjectConfig,
} from '../types/quiz';

export const FRIDAY_MISSION_ID: EventSubjectId = 'misi-jumat';
export const FRIDAY_MISSION_MIN_PASS_SCORE = 60;
export const FRIDAY_RARE_QUESTION_COUNT = 15;
export const FRIDAY_EXCLUSIVE_QUESTION_COUNT = 25;

const FRIDAY_WEEK_OFFSET: Record<string, number> = {
  Fri: 0,
  Sat: 6,
  Sun: 5,
  Mon: 4,
  Tue: 3,
  Wed: 2,
  Thu: 1,
};

function addDaysIso(dateIso: string, daysToAdd: number): string {
  const base = new Date(`${dateIso}T12:00:00+07:00`);
  base.setUTCDate(base.getUTCDate() + daysToAdd);
  return getTodayJakartaIso(base);
}

const FRIDAY_ANCHOR_ISO = '2026-11-27';

export function getFridayWeekIndex(fridayDateIso: string): number {
  const anchorMs = new Date(`${FRIDAY_ANCHOR_ISO}T12:00:00+07:00`).getTime();
  const targetMs = new Date(`${fridayDateIso}T12:00:00+07:00`).getTime();
  if (Number.isNaN(anchorMs) || Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.round((targetMs - anchorMs) / (7 * 86400 * 1000)));
}

export interface FridayDropStatus {
  isFriday: boolean;
  isActive: boolean;
  todayIso: string;
  fridayDateIso: string;
  fridayDateLabel: string;
  weekIndex: number;
  featuredItem: ShopItem;
  rarity: 'rare' | 'exclusive';
  questionCount: number;
  secondsUntilChange: number;
  countdownTitle: string;
  clockWibLabel: string;
}

export function getFridayDropStatus(now: Date = new Date()): FridayDropStatus {
  const clk = getJakartaClockParts(now);
  const isFriday = clk.weekdayShort === 'Fri';
  const offset = FRIDAY_WEEK_OFFSET[clk.weekdayShort] ?? 0;
  const fridayDateIso = isFriday ? clk.dateIso : addDaysIso(clk.dateIso, offset);
  const weekIndex = getFridayWeekIndex(fridayDateIso);

  const pool = FRIDAY_DROP_ITEMS.length > 0 ? FRIDAY_DROP_ITEMS : [];
  const featuredItem = pool[weekIndex % Math.max(1, pool.length)];
  const rarity: 'rare' | 'exclusive' = featuredItem?.rarity === 'rare' ? 'rare' : 'exclusive';
  const questionCount =
    rarity === 'rare' ? FRIDAY_RARE_QUESTION_COUNT : FRIDAY_EXCLUSIVE_QUESTION_COUNT;

  const targetIso = isFriday ? addDaysIso(clk.dateIso, 1) : fridayDateIso;
  const targetDate = new Date(`${targetIso}T00:00:00+07:00`);
  const secondsUntilChange = Math.max(0, Math.floor((targetDate.getTime() - now.getTime()) / 1000));

  const fridayDateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${fridayDateIso}T12:00:00+07:00`));

  return {
    isFriday,
    isActive: isFriday,
    todayIso: clk.dateIso,
    fridayDateIso,
    fridayDateLabel,
    weekIndex,
    featuredItem,
    rarity,
    questionCount,
    secondsUntilChange,
    countdownTitle: isFriday ? 'Misi Jum’at Berakhir Dalam' : 'Misi Jum’at Dibuka Dalam',
    clockWibLabel: clk.wibTimeLabel,
  };
}

export function buildFridayMissionSubjectConfig(params: {
  gradeId?: string | null;
  unlockedSubjectIds?: string[];
  seedKey?: string;
  now?: Date;
}): {
  status: FridayDropStatus;
  subject: AnySubjectConfig;
  questions: QuizQuestion[];
} {
  const { gradeId, unlockedSubjectIds, seedKey = 'global', now = new Date() } = params;
  const status = getFridayDropStatus(now);
  const gradeSubjects: SubjectConfig[] = getSubjectsForGrade(gradeId);

  const unlockedPool =
    Array.isArray(unlockedSubjectIds) && unlockedSubjectIds.length > 0
      ? gradeSubjects.filter((s) => unlockedSubjectIds.includes(s.id))
      : gradeSubjects;
  const sourceSubjects = unlockedPool.length > 0 ? unlockedPool : gradeSubjects;

  const perSubjectBuckets = sourceSubjects.map((subj) => {
    const objective = subj.questions
      .filter((q) => q.type !== 'uraian_panduan')
      .map((q) => ({
        ...q,
        id: `fri-${subj.id}-${q.id}`,
        topic: `[${subj.shortTitle}] ${q.topic}`,
      }));
    return seededShuffle(objective, `friday:${status.fridayDateIso}:${seedKey}:${subj.id}`);
  });

  const selected: QuizQuestion[] = [];
  const cursors = perSubjectBuckets.map(() => 0);
  while (selected.length < status.questionCount) {
    let picked = false;
    for (let i = 0; i < perSubjectBuckets.length; i++) {
      if (selected.length >= status.questionCount) break;
      const bucket = perSubjectBuckets[i];
      if (cursors[i] < bucket.length) {
        selected.push(bucket[cursors[i]]);
        cursors[i] += 1;
        picked = true;
      }
    }
    if (!picked) break;
  }

  // If still fewer than target (e.g. only 1 module unlocked), pad from remaining gradeSubjects
  if (selected.length < status.questionCount) {
    const existingIds = new Set(selected.map((q) => q.id));
    for (const subj of gradeSubjects) {
      const extra = seededShuffle(
        subj.questions.filter((q) => q.type !== 'uraian_panduan'),
        `friday-pad:${status.fridayDateIso}:${seedKey}:${subj.id}`,
      );
      for (const q of extra) {
        if (selected.length >= status.questionCount) break;
        const fid = `fri-${subj.id}-${q.id}`;
        if (!existingIds.has(fid)) {
          existingIds.add(fid);
          selected.push({ ...q, id: fid, topic: `[${subj.shortTitle}] ${q.topic}` });
        }
      }
      if (selected.length >= status.questionCount) break;
    }
  }

  const finalQuestions = seededShuffle(
    selected,
    `friday-mix:${status.fridayDateIso}:${seedKey}`,
  )
    .slice(0, status.questionCount)
    .map((q, idx) => ({ ...q, number: idx + 1 }));

  const rarityLabel = status.rarity === 'rare' ? 'Item Langka' : 'Item Eksklusif';
  const subject: AnySubjectConfig = {
    id: FRIDAY_MISSION_ID,
    slug: FRIDAY_MISSION_ID,
    gradeId: String(gradeId || '').startsWith('smp') ? 'smp-8' : 'sd-4',
    category: 'umum',
    title: `Misi Mystery Drop Jum’at · ${status.featuredItem?.name || 'Hadiah Rahasia'}`,
    shortTitle: 'Misi Jum’at',
    subtitle: `${finalQuestions.length} Soal Acak (${rarityLabel}) · Minimal Nilai ${FRIDAY_MISSION_MIN_PASS_SCORE}`,
    sourceLabel: `Event Mingguan Khusus Hari Jum’at · 00:00–23:59 WIB`,
    accentHex: status.rarity === 'rare' ? '#E11D48' : '#0284C7',
    accentBgClass: status.rarity === 'rare' ? 'bg-rose-600' : 'bg-sky-600',
    accentTextClass: status.rarity === 'rare' ? 'text-rose-700' : 'text-sky-700',
    accentBorderClass: status.rarity === 'rare' ? 'border-rose-200' : 'border-sky-200',
    softBgClass: status.rarity === 'rare' ? 'bg-rose-50' : 'bg-sky-50',
    bannerImage: '/src/assets/images/mascot_owl_hero_1795600924526.jpg',
    kisiKisi: sourceSubjects.slice(0, 5).map((s, idx) => ({
      code: `J${idx + 1}`,
      topic: s.shortTitle,
      summary: `Campuran soal acak ${s.shortTitle} untuk membuka hadiah ${rarityLabel}.`,
      questionRange: `Total ${finalQuestions.length} Soal Acak`,
    })),
    questions: finalQuestions,
  };

  return {
    status,
    subject,
    questions: finalQuestions,
  };
}
