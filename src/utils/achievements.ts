import { SMP8_SUBJECTS, SUBJECTS, isSmpGrade } from '../data/subjects';
import { SUNDAY_FULL_STAGE_IDS, isSundayAllStagesCleared } from '../data/sundayEvent';
import type { StudentEngagementState } from '../types/platform';
import type { QuizResultRecord, StudentProfile, SubjectId } from '../types/quiz';
import {
  computeFairSubjectXpSummary,
  computeTotalFairArenaXp,
  getLevelInfo,
} from './leveling';

export type BadgeKind = 'medal' | 'sticker';

export type BadgePalette =
  | 'amber'
  | 'sky'
  | 'emerald'
  | 'indigo'
  | 'rose'
  | 'violet';

export interface AchievementBadge {
  id: string;
  kind: BadgeKind;
  title: string;
  criteria: string;
  earned: boolean;
  currentProgress: number;
  targetProgress: number;
  progressLabel: string;
  unlockedAt: string | null;
  palette: BadgePalette;
  iconKey:
    | 'rocket'
    | 'crown'
    | 'flame'
    | 'bolt'
    | 'book'
    | 'lantern'
    | 'star_medal'
    | 'ribbon'
    | 'grad_cap'
    | 'trophy'
    | 'trending'
    | 'sword'
    | 'timer'
    | 'map_flag'
    | 'target'
    | 'paw'
    | 'gem'
    | 'shield_star'
    | 'stars_five'
    | 'music'
    | 'sprout';
}

const UMUM_IDS = new Set<SubjectId>(
  SUBJECTS.filter((s) => s.category === 'umum').map((s) => s.id),
);
const PAI_MULOK_IDS = new Set<SubjectId>(
  SUBJECTS.filter((s) => s.category === 'pai-mulok').map((s) => s.id),
);

function findFirstUnlockTime(
  chronological: QuizResultRecord[],
  predicate: (item: QuizResultRecord, accIndex: number, seen: QuizResultRecord[]) => boolean,
): string | null {
  const seen: QuizResultRecord[] = [];
  for (let i = 0; i < chronological.length; i++) {
    seen.push(chronological[i]);
    if (predicate(chronological[i], i, seen)) {
      return chronological[i].completedAt;
    }
  }
  return null;
}

export function evaluateAchievements(
  results: QuizResultRecord[],
  targetScore: number = 80,
  student?: StudentProfile | null,
  gradeIdOverride?: string | null,
  engagement?: StudentEngagementState | null,
  completedTopicsCount: number = 0,
): AchievementBadge[] {
  const isSmp = isSmpGrade(gradeIdOverride ?? student?.gradeId);
  const chronological = [...results].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  );

  const totalSessions = chronological.length;
  const fairSummary = computeFairSubjectXpSummary(chronological);
  const combinedArenaXp = computeTotalFairArenaXp(chronological, engagement, completedTopicsCount);
  const fairTotalXp =
    totalSessions > 0 || engagement || completedTopicsCount > 0
      ? Math.max(combinedArenaXp, Math.max(0, student?.totalXp || 0))
      : Math.max(0, student?.totalXp || 0);
  const totalXp = fairTotalXp;
  const levelInfo = getLevelInfo(fairTotalXp, isSmp ? 'smp-8' : 'sd-4');
  const completedXpSubjectCount = fairSummary.completedXpSubjects.length;

  const findFairXpUnlockTime = (minXp: number): string | null => {
    const seen: QuizResultRecord[] = [];
    for (let i = 0; i < chronological.length; i++) {
      seen.push(chronological[i]);
      if (computeFairSubjectXpSummary(seen).totalFairXp >= minXp) {
        return chronological[i].completedAt;
      }
    }
    return fairTotalXp >= minXp ? student?.createdAt ?? null : null;
  };

  const findCompletedSubjectsUnlockTime = (minSubjects: number): string | null => {
    const seen: QuizResultRecord[] = [];
    for (let i = 0; i < chronological.length; i++) {
      seen.push(chronological[i]);
      if (computeFairSubjectXpSummary(seen).completedXpSubjects.length >= minSubjects) {
        return chronological[i].completedAt;
      }
    }
    return null;
  };

  const bestScore = chronological.reduce((mx, r) => Math.max(mx, r.score), 0);
  const bestStreak = chronological.reduce((mx, r) => Math.max(mx, r.maxStreak), 0);
  const bestImprovement = chronological.reduce(
    (mx, r) => Math.max(mx, r.improvementDelta || 0),
    0,
  );
  const bossClears = chronological.filter(
    (r) => r.levelId === 'boss' && r.score >= 60,
  );

  const regularChronological = chronological.filter(
    (r) => r.subjectId !== 'event-minggu' && r.subjectId !== 'misi-jumat',
  );
  const passedSubjects = new Set(
    regularChronological
      .filter((r) => r.score >= 75)
      .map((r) => r.subjectId as SubjectId),
  );
  const attemptedSubjects = new Set(
    regularChronological.map((r) => r.subjectId as SubjectId),
  );
  const umumPassed = [...passedSubjects].filter((id) => UMUM_IDS.has(id));
  const paiPassed = [...passedSubjects].filter((id) => PAI_MULOK_IDS.has(id));
  const targetHits = chronological.filter((r) => r.score >= targetScore);
  const completeModeCount = chronological.filter((r) => r.mode === 'lengkap').length;
  const fastHighScoreSession = chronological.find(
    (r) => r.durationSeconds > 0 && r.durationSeconds <= 90 && r.score >= 85,
  );
  const fastPerfectSession = chronological.find(
    (r) => r.durationSeconds > 0 && r.durationSeconds <= 180 && r.score === 100,
  );
  const highAccuracyHits = chronological.filter((r) => r.score >= 90);
  const maxPosClearedInSubject = Object.entries(student?.clearedLevels || {}).reduce(
    (mx, [subjKey, arr]) =>
      subjKey === 'event-minggu'
        ? mx
        : Math.max(mx, Array.isArray(arr) ? arr.length : 0),
    0,
  );
  const persistedAchievementSet = new Set(student?.achievements || []);
  const unlockedSet = new Set(student?.unlockedItems || []);
  const unlockedPetCount = (student?.unlockedItems || []).filter((id) =>
    id.startsWith('av_pet_'),
  ).length;
  const shopItemCount = (student?.unlockedItems || []).length;

  const EXCLUSIVE_BADGE_ITEM_IDS = [
    'av_hat_astro',
    'av_glasses_vr',
    'av_shirt_sukma_batik',
    'av_shirt_sukma_pramuka',
    'av_shirt_batik_gold',
    'av_shirt_superhero',
    'av_shirt_astronaut',
    'av_back_wings',
    'av_bg_galaxy_stars',
    'av_bg_gold_podium',
    'av_pet_garuda_pkn',
    'av_pet_camel_pai',
    'av_emote_jedag_jedug',
    'frame_sukma_batik',
    'frame_sukma_pramuka',
    'frame_neon_cyber',
    'frame_royal_batik',
  ];
  const RARE_BADGE_ITEM_IDS = [
    'av_hat_crown',
    'av_back_jetpack',
    'av_bg_dragon_lair',
    'av_pet_dragon_fire',
    'av_emote_viral_hop',
    'frame_champion',
    'frame_dragon_fire',
  ];
  const VIRAL_EMOTE_ITEM_IDS = [
    'av_emote_kicau_mania',
    'av_emote_pacu_aura',
    'av_emote_jedag_jedug',
    'av_emote_viral_hop',
  ];
  const exclusiveCount = EXCLUSIVE_BADGE_ITEM_IDS.filter((id) => unlockedSet.has(id)).length;
  const rareCount = RARE_BADGE_ITEM_IDS.filter((id) => unlockedSet.has(id)).length;
  const hasDragonFire = unlockedSet.has('av_pet_dragon_fire') || student?.avatar3d?.pet === 'pet_dragon_fire';
  const hasTurboJetpack = unlockedSet.has('av_back_jetpack') || student?.avatar3d?.backItem === 'back_jetpack';
  const monarchCount = [
    'av_hat_crown',
    'frame_champion',
    'frame_dragon_fire',
    'av_bg_gold_podium',
    'frame_royal_batik',
  ].filter((id) => unlockedSet.has(id)).length;
  const viralEmoteCount = VIRAL_EMOTE_ITEM_IDS.filter((id) => unlockedSet.has(id)).length;
  const sundayClearedArr = student?.clearedLevels?.['event-minggu'] || [];
  const passedSundayStagesCount = SUNDAY_FULL_STAGE_IDS.filter(
    (stageId) =>
      sundayClearedArr.includes(stageId) ||
      chronological.some(
        (r) => r.subjectId === 'event-minggu' && r.levelId === stageId && r.score >= 60,
      ),
  ).length;
  const allSundayStagesCleared =
    passedSundayStagesCount >= SUNDAY_FULL_STAGE_IDS.length ||
    isSundayAllStagesCleared(sundayClearedArr);

  const badges: AchievementBadge[] = [
    {
      id: 'first-step',
      kind: 'sticker',
      title: 'Langkah Pertama',
      criteria: 'Selesaikan 1 sesi quiz pertama di mapel mana saja.',
      earned: totalSessions >= 1 || persistedAchievementSet.has('first-step'),
      currentProgress: Math.min(1, totalSessions),
      targetProgress: 1,
      progressLabel: `${Math.min(1, totalSessions)}/1 sesi`,
      unlockedAt: chronological[0]?.completedAt ?? null,
      palette: 'sky',
      iconKey: 'rocket',
    },
    {
      id: 'tunas-penjelajah',
      kind: 'sticker',
      title: 'Tunas Penjelajah',
      criteria: 'Mulai petualangan arena kisi-kisi & taklukkan minimal 1 mapel pertama.',
      earned: totalSessions >= 1 || persistedAchievementSet.has('tunas-penjelajah'),
      currentProgress: Math.min(1, totalSessions),
      targetProgress: 1,
      progressLabel: `${Math.min(1, totalSessions)}/1 petualangan`,
      unlockedAt: chronological[0]?.completedAt ?? null,
      palette: 'emerald',
      iconKey: 'sprout',
    },
    {
      id: 'kilat-sempurna',
      kind: 'medal',
      title: 'Kilat Sempurna',
      criteria: 'Selesaikan kuis di bawah 3 menit (< 180 dtk) dengan skor sempurna 100/100.',
      earned: Boolean(fastPerfectSession) || persistedAchievementSet.has('kilat-sempurna'),
      currentProgress: fastPerfectSession || persistedAchievementSet.has('kilat-sempurna') ? 1 : 0,
      targetProgress: 1,
      progressLabel: fastPerfectSession
        ? `${fastPerfectSession.durationSeconds} dtk · 100`
        : persistedAchievementSet.has('kilat-sempurna')
          ? 'Diraih ✓'
          : '0/1 kilat 100',
      unlockedAt: fastPerfectSession?.completedAt ?? null,
      palette: 'amber',
      iconKey: 'bolt',
    },
    {
      id: 'improvement-hero',
      kind: 'sticker',
      title: 'Makin Jago!',
      criteria: 'Tingkatkan nilai minimal +10 poin dibanding percobaan sebelumnya.',
      earned: bestImprovement >= 10,
      currentProgress: Math.min(10, bestImprovement),
      targetProgress: 10,
      progressLabel: `Terbaik +${bestImprovement} poin`,
      unlockedAt: findFirstUnlockTime(
        chronological,
        (r) => (r.improvementDelta || 0) >= 10,
      ),
      palette: 'emerald',
      iconKey: 'trending',
    },
    {
      id: 'boss-slayer',
      kind: 'medal',
      title: 'Penakluk Bos Akhir',
      criteria: 'Taklukkan minimal 1 Pos Bos Akhir dengan nilai >= 60.',
      earned: bossClears.length >= 1,
      currentProgress: Math.min(1, bossClears.length),
      targetProgress: 1,
      progressLabel: `${Math.min(1, bossClears.length)}/1 bos`,
      unlockedAt: bossClears[0]?.completedAt ?? null,
      palette: 'rose',
      iconKey: 'sword',
    },
    {
      id: 'combo-5',
      kind: 'sticker',
      title: 'Api Combo 5x',
      criteria: 'Jawab 5 soal benar berturut-turut tanpa putus.',
      earned: bestStreak >= 5,
      currentProgress: Math.min(5, bestStreak),
      targetProgress: 5,
      progressLabel: `${Math.min(5, bestStreak)}/5 combo`,
      unlockedAt: findFirstUnlockTime(chronological, (r) => r.maxStreak >= 5),
      palette: 'amber',
      iconKey: 'flame',
    },
    {
      id: 'mega-streak-10',
      kind: 'medal',
      title: 'Medali Petir 10x',
      criteria: 'Raih minimal 10x combo benar berturut-turut.',
      earned: bestStreak >= 10,
      currentProgress: Math.min(10, bestStreak),
      targetProgress: 10,
      progressLabel: `${Math.min(10, bestStreak)}/10 combo`,
      unlockedAt: findFirstUnlockTime(chronological, (r) => r.maxStreak >= 10),
      palette: 'indigo',
      iconKey: 'bolt',
    },
    {
      id: 'perfect-100',
      kind: 'medal',
      title: 'Medali Nilai Sempurna',
      criteria: 'Cetak skor 100/100 pada salah satu mata pelajaran.',
      earned: bestScore === 100,
      currentProgress: bestScore,
      targetProgress: 100,
      progressLabel: `Terbaik ${bestScore}/100`,
      unlockedAt: findFirstUnlockTime(chronological, (r) => r.score === 100),
      palette: 'amber',
      iconKey: 'star_medal',
    },
    {
      id: 'consistent-target',
      kind: 'medal',
      title: 'Juara Konsisten',
      criteria: `Capai target nilai (${targetScore}+) sebanyak 3 kali sesi.`,
      earned: targetHits.length >= 3,
      currentProgress: Math.min(3, targetHits.length),
      targetProgress: 3,
      progressLabel: `${Math.min(3, targetHits.length)}/3 sesi lulus`,
      unlockedAt: findFirstUnlockTime(
        chronological,
        (_r, _i, seen) => seen.filter((x) => x.score >= targetScore).length >= 3,
      ),
      palette: 'emerald',
      iconKey: 'ribbon',
    },
    {
      id: 'umum-explorer',
      kind: 'sticker',
      title: 'Penjelajah Mapel Umum',
      criteria: 'Raih nilai 75+ di minimal 3 mapel umum berbeda.',
      earned: umumPassed.length >= 3,
      currentProgress: Math.min(3, umumPassed.length),
      targetProgress: 3,
      progressLabel: `${Math.min(3, umumPassed.length)}/3 mapel`,
      unlockedAt: findFirstUnlockTime(chronological, (_r, _i, seen) => {
        const s = new Set(
          seen
            .filter((x) => x.score >= 75 && x.subjectId !== 'event-minggu' && UMUM_IDS.has(x.subjectId as SubjectId))
            .map((x) => x.subjectId),
        );
        return s.size >= 3;
      }),
      palette: 'sky',
      iconKey: 'book',
    },
    {
      id: 'pai-mulok-star',
      kind: 'medal',
      title: 'Lentera PAI & Mulok',
      criteria: 'Raih nilai 75+ di minimal 3 mapel PAI & Mulok berbeda.',
      earned: paiPassed.length >= 3,
      currentProgress: Math.min(3, paiPassed.length),
      targetProgress: 3,
      progressLabel: `${Math.min(3, paiPassed.length)}/3 mapel`,
      unlockedAt: findFirstUnlockTime(chronological, (_r, _i, seen) => {
        const s = new Set(
          seen
            .filter((x) => x.score >= 75 && x.subjectId !== 'event-minggu' && PAI_MULOK_IDS.has(x.subjectId as SubjectId))
            .map((x) => x.subjectId),
        );
        return s.size >= 3;
      }),
      palette: 'emerald',
      iconKey: 'lantern',
    },
    {
      id: 'xp-hunter-500',
      kind: 'sticker',
      title: 'Kolektor 500 XP',
      criteria: 'Kumpulkan total 500 XP adil (1x per tahap mapel) dari seluruh sesi latihan.',
      earned: totalXp >= 500,
      currentProgress: Math.min(500, totalXp),
      targetProgress: 500,
      progressLabel: `${Math.min(500, totalXp)}/500 XP`,
      unlockedAt: findFairXpUnlockTime(500),
      palette: 'violet',
      iconKey: 'crown',
    },
    {
      id: 'komplit-finisher',
      kind: 'sticker',
      title: 'Penakluk Paket Komplit',
      criteria: 'Tuntaskan minimal 1 sesi mode Paket Komplit (Isian & Uraian).',
      earned: completeModeCount >= 1,
      currentProgress: Math.min(1, completeModeCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, completeModeCount)}/1 paket`,
      unlockedAt: findFirstUnlockTime(chronological, (r) => r.mode === 'lengkap'),
      palette: 'rose',
      iconKey: 'grad_cap',
    },
    {
      id: 'grand-champion-14',
      kind: 'medal',
      title: 'Piala Agung 14 Mapel',
      criteria: 'Raih nilai minimal 75 di seluruh 14 mata pelajaran kelas 4.',
      earned: passedSubjects.size >= SUBJECTS.length,
      currentProgress: Math.min(SUBJECTS.length, passedSubjects.size),
      targetProgress: SUBJECTS.length,
      progressLabel: `${Math.min(SUBJECTS.length, passedSubjects.size)}/${SUBJECTS.length} mapel`,
      unlockedAt: findFirstUnlockTime(chronological, (_r, _i, seen) => {
        const s = new Set(seen.filter((x) => x.score >= 75).map((x) => x.subjectId));
        return s.size >= SUBJECTS.length;
      }),
      palette: 'amber',
      iconKey: 'trophy',
    },
    {
      id: 'speed-scholar',
      kind: 'sticker',
      title: 'Kilat Cermat',
      criteria: 'Selesaikan sesi quiz di bawah 90 detik dengan nilai minimal 85.',
      earned: Boolean(fastHighScoreSession),
      currentProgress: fastHighScoreSession ? 1 : 0,
      targetProgress: 1,
      progressLabel: fastHighScoreSession
        ? `${fastHighScoreSession.durationSeconds} dtk · ${fastHighScoreSession.score}`
        : '0/1 sesi kilat',
      unlockedAt: fastHighScoreSession?.completedAt ?? null,
      palette: 'sky',
      iconKey: 'timer',
    },
    {
      id: 'all-rounder-5',
      kind: 'sticker',
      title: 'Penjelajah 5 Mapel',
      criteria: 'Berlatih di minimal 5 mata pelajaran berbeda untuk memperluas wawasan.',
      earned: attemptedSubjects.size >= 5,
      currentProgress: Math.min(5, attemptedSubjects.size),
      targetProgress: 5,
      progressLabel: `${Math.min(5, attemptedSubjects.size)}/5 mapel`,
      unlockedAt: findFirstUnlockTime(chronological, (_r, _i, seen) => {
        const s = new Set(seen.map((x) => x.subjectId));
        return s.size >= 5;
      }),
      palette: 'indigo',
      iconKey: 'map_flag',
    },
    {
      id: 'subject-full-pos',
      kind: 'medal',
      title: 'Master 4 Pos Mapel',
      criteria: 'Tuntaskan seluruh Pos 1, Pos 2, Pos 3, dan Boss di salah satu mapel.',
      earned: maxPosClearedInSubject >= 4,
      currentProgress: Math.min(4, maxPosClearedInSubject),
      targetProgress: 4,
      progressLabel: `${Math.min(4, maxPosClearedInSubject)}/4 pos`,
      unlockedAt: maxPosClearedInSubject >= 4 ? chronological[chronological.length - 1]?.completedAt ?? null : null,
      palette: 'emerald',
      iconKey: 'shield_star',
    },
    {
      id: 'accuracy-90-club',
      kind: 'medal',
      title: 'Penembak Jitu 90+',
      criteria: 'Cetak nilai 90 ke atas sebanyak 5 sesi berbeda.',
      earned: highAccuracyHits.length >= 5,
      currentProgress: Math.min(5, highAccuracyHits.length),
      targetProgress: 5,
      progressLabel: `${Math.min(5, highAccuracyHits.length)}/5 sesi`,
      unlockedAt: findFirstUnlockTime(
        chronological,
        (_r, _i, seen) => seen.filter((x) => x.score >= 90).length >= 5,
      ),
      palette: 'rose',
      iconKey: 'target',
    },
    {
      id: 'unstoppable-streak-15',
      kind: 'medal',
      title: 'Super Streak 15x',
      criteria: 'Jawab 15 soal benar berturut-turut tanpa salah sekalipun!',
      earned: bestStreak >= 15,
      currentProgress: Math.min(15, bestStreak),
      targetProgress: 15,
      progressLabel: `${Math.min(15, bestStreak)}/15 combo`,
      unlockedAt: findFirstUnlockTime(chronological, (r) => r.maxStreak >= 15),
      palette: 'amber',
      iconKey: 'stars_five',
    },
    {
      id: 'xp-legend-1500',
      kind: 'medal',
      title: 'Legenda 1.500 XP',
      criteria: 'Kumpulkan total 1.500 XP adil dari penyelesaian tahap mapel yang berbeda.',
      earned: totalXp >= 1500,
      currentProgress: Math.min(1500, totalXp),
      targetProgress: 1500,
      progressLabel: `${Math.min(1500, totalXp)}/1500 XP`,
      unlockedAt: findFairXpUnlockTime(1500),
      palette: 'violet',
      iconKey: 'crown',
    },
    {
      id: 'pet-tamer',
      kind: 'sticker',
      title: 'Sahabat Pet Nusantara',
      criteria: 'Miliki minimal 1 Pet Sahabat 3D dari Toko Koin Belajar.',
      earned: unlockedPetCount >= 1,
      currentProgress: Math.min(1, unlockedPetCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, unlockedPetCount)}/1 pet`,
      unlockedAt: unlockedPetCount >= 1 ? student?.createdAt ?? null : null,
      palette: 'emerald',
      iconKey: 'paw',
    },
    {
      id: 'shop-collector-5',
      kind: 'sticker',
      title: 'Kolektor Gaya 5 Item',
      criteria: 'Kumpulkan minimal 5 item keren dari Toko Koin untuk Avatar 3D kamu.',
      earned: shopItemCount >= 5,
      currentProgress: Math.min(5, shopItemCount),
      targetProgress: 5,
      progressLabel: `${Math.min(5, shopItemCount)}/5 item`,
      unlockedAt: shopItemCount >= 5 ? student?.createdAt ?? null : null,
      palette: 'indigo',
      iconKey: 'gem',
    },
    {
      id: 'exclusive-stylist',
      kind: 'sticker',
      title: 'Kolektor Item Eksklusif',
      criteria: 'Miliki minimal 1 item Eksklusif (1.000+ Koin) untuk tampil beda di Papan Peringkat.',
      earned: exclusiveCount >= 1,
      currentProgress: Math.min(1, exclusiveCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, exclusiveCount)}/1 eksklusif`,
      unlockedAt: exclusiveCount >= 1 ? student?.createdAt ?? null : null,
      palette: 'amber',
      iconKey: 'gem',
    },
    {
      id: 'rare-legend',
      kind: 'medal',
      title: 'Pemilik Koleksi Langka',
      criteria: 'Buka minimal 1 artefak Langka (1.500+ Koin) dengan efek animasi 3D megah.',
      earned: rareCount >= 1,
      currentProgress: Math.min(1, rareCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, rareCount)}/1 langka`,
      unlockedAt: rareCount >= 1 ? student?.createdAt ?? null : null,
      palette: 'rose',
      iconKey: 'stars_five',
    },
    {
      id: 'dragon-tamer',
      kind: 'medal',
      title: 'Penjinak Naga Api',
      criteria: 'Miliki Pet Langka Naga Api Legendaris beserta Latar Sarang Naga Vulkanik.',
      earned: hasDragonFire,
      currentProgress: hasDragonFire ? 1 : 0,
      targetProgress: 1,
      progressLabel: hasDragonFire ? '1/1 naga' : '0/1 naga',
      unlockedAt: hasDragonFire ? student?.createdAt ?? null : null,
      palette: 'rose',
      iconKey: 'flame',
    },
    {
      id: 'turbo-ace',
      kind: 'sticker',
      title: 'Pilot Jetpack Turbo',
      criteria: 'Miliki Jetpack Roket Turbo 3D dan terbang melintasi arena profilmu!',
      earned: hasTurboJetpack,
      currentProgress: hasTurboJetpack ? 1 : 0,
      targetProgress: 1,
      progressLabel: hasTurboJetpack ? '1/1 jetpack' : '0/1 jetpack',
      unlockedAt: hasTurboJetpack ? student?.createdAt ?? null : null,
      palette: 'sky',
      iconKey: 'rocket',
    },
    {
      id: 'crown-monarch',
      kind: 'medal',
      title: isSmp ? 'Bangsawan Podium Juara' : 'Bangsawan Podium PintarVerse',
      criteria: isSmp
        ? 'Kumpulkan minimal 2 koleksi kerajaan: Mahkota Raja, Bingkai Agung, atau Bingkai Batik Emas.'
        : 'Kumpulkan minimal 2 koleksi kerajaan: Mahkota Raja, Bingkai Agung, atau Panggung Emas.',
      earned: monarchCount >= 2,
      currentProgress: Math.min(2, monarchCount),
      targetProgress: 2,
      progressLabel: `${Math.min(2, monarchCount)}/2 koleksi`,
      unlockedAt: monarchCount >= 2 ? student?.createdAt ?? null : null,
      palette: 'amber',
      iconKey: 'crown',
    },
    {
      id: 'viral-dancer',
      kind: 'sticker',
      title: 'Bintang Joget Viral',
      criteria: 'Miliki minimal 1 Joget Viral TikTok (Kicau Mania, Pacu Jalur, Jedag-Jedug, atau Super).',
      earned: viralEmoteCount >= 1,
      currentProgress: Math.min(1, viralEmoteCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, viralEmoteCount)}/1 joget`,
      unlockedAt: viralEmoteCount >= 1 ? student?.createdAt ?? null : null,
      palette: 'violet',
      iconKey: 'music',
    },
    {
      id: 'subject-all-questions-1',
      kind: 'sticker',
      title: 'Penuntas 1 Mapel Penuh',
      criteria: 'Selesaikan seluruh isi soal (Paket Komplit atau 4 Pos lengkap) pada 1 mata pelajaran.',
      earned: completedXpSubjectCount >= 1,
      currentProgress: Math.min(1, completedXpSubjectCount),
      targetProgress: 1,
      progressLabel: `${Math.min(1, completedXpSubjectCount)}/1 mapel`,
      unlockedAt: findCompletedSubjectsUnlockTime(1),
      palette: 'emerald',
      iconKey: 'book',
    },
    {
      id: 'subject-all-questions-4',
      kind: 'medal',
      title: 'Pejuang 4 Mapel Tuntas',
      criteria: 'Tuntaskan seluruh isi soal di 4 mata pelajaran berbeda (XP 1x adil per mapel).',
      earned: completedXpSubjectCount >= 4,
      currentProgress: Math.min(4, completedXpSubjectCount),
      targetProgress: 4,
      progressLabel: `${Math.min(4, completedXpSubjectCount)}/4 mapel`,
      unlockedAt: findCompletedSubjectsUnlockTime(4),
      palette: 'sky',
      iconKey: 'grad_cap',
    },
    {
      id: 'subject-all-questions-7',
      kind: 'medal',
      title: 'Penjelajah Setengah ASAS',
      criteria: 'Tuntaskan seluruh isi soal di 7 mata pelajaran berbeda (50% jadwal ujian).',
      earned: completedXpSubjectCount >= 7,
      currentProgress: Math.min(7, completedXpSubjectCount),
      targetProgress: 7,
      progressLabel: `${Math.min(7, completedXpSubjectCount)}/7 mapel`,
      unlockedAt: findCompletedSubjectsUnlockTime(7),
      palette: 'indigo',
      iconKey: 'map_flag',
    },
    {
      id: 'subject-all-questions-14',
      kind: 'medal',
      title: 'Penakluk 14 Mapel ASAS',
      criteria: 'Tuntaskan seluruh soal di semua 14 mata pelajaran kelas 4 (100% tuntas XP).',
      earned: completedXpSubjectCount >= SUBJECTS.length,
      currentProgress: Math.min(SUBJECTS.length, completedXpSubjectCount),
      targetProgress: SUBJECTS.length,
      progressLabel: `${Math.min(SUBJECTS.length, completedXpSubjectCount)}/${SUBJECTS.length} mapel`,
      unlockedAt: findCompletedSubjectsUnlockTime(SUBJECTS.length),
      palette: 'amber',
      iconKey: 'trophy',
    },
    {
      id: 'level-4-bronze',
      kind: 'medal',
      title: 'Lencana Perunggu Lv.4',
      criteria: 'Naik ke Level 4 (Penakluk Mapel Pertama) dengan minimal 850 XP adil.',
      earned: levelInfo.level >= 4,
      currentProgress: Math.min(850, totalXp),
      targetProgress: 850,
      progressLabel: `${Math.min(850, totalXp)}/850 XP`,
      unlockedAt: findFairXpUnlockTime(850),
      palette: 'amber',
      iconKey: 'shield_star',
    },
    {
      id: 'level-7-silver',
      kind: 'medal',
      title: 'Lencana Perak Lv.7',
      criteria: 'Naik ke Level 7 (Panglima 4 Mapel) dengan minimal 3.100 XP adil.',
      earned: levelInfo.level >= 7,
      currentProgress: Math.min(3100, totalXp),
      targetProgress: 3100,
      progressLabel: `${Math.min(3100, totalXp)}/3.100 XP`,
      unlockedAt: findFairXpUnlockTime(3100),
      palette: 'sky',
      iconKey: 'star_medal',
    },
    {
      id: 'level-10-gold',
      kind: 'medal',
      title: 'Lencana Emas Lv.10',
      criteria: 'Naik ke Level 10 (Master Setengah Arena) dengan minimal 6.300 XP adil.',
      earned: levelInfo.level >= 10,
      currentProgress: Math.min(6300, totalXp),
      targetProgress: 6300,
      progressLabel: `${Math.min(6300, totalXp)}/6.300 XP`,
      unlockedAt: findFairXpUnlockTime(6300),
      palette: 'amber',
      iconKey: 'trophy',
    },
    {
      id: 'level-13-diamond',
      kind: 'medal',
      title: 'Lencana Berlian Lv.13',
      criteria: isSmp
        ? 'Naik ke Level 13 (Mahaguru Kelas 8) dengan minimal 9.500 XP adil.'
        : 'Naik ke Level 13 (Mahaguru Kelas 4) dengan minimal 9.500 XP adil.',
      earned: levelInfo.level >= 13,
      currentProgress: Math.min(9500, totalXp),
      targetProgress: 9500,
      progressLabel: `${Math.min(9500, totalXp)}/9.500 XP`,
      unlockedAt: findFairXpUnlockTime(9500),
      palette: 'indigo',
      iconKey: 'gem',
    },
    {
      id: 'level-15-legend',
      kind: 'medal',
      title: 'Mahkota Legenda Lv.15',
      criteria: 'Capai Level puncak Lv.15 (Legenda Para Juara Arena) dengan 11.000+ XP adil.',
      earned: levelInfo.level >= 15,
      currentProgress: Math.min(11000, totalXp),
      targetProgress: 11000,
      progressLabel: `${Math.min(11000, totalXp)}/11.000 XP`,
      unlockedAt: findFairXpUnlockTime(11000),
      palette: 'rose',
      iconKey: 'crown',
    },
    {
      id: 'sunday-champion',
      kind: 'medal',
      title: 'Penakluk Minggu Berkah',
      criteria:
        'Selesaikan seluruh Pos 1 sampai Pos 5 (Bos) pada Event Spesial Minggu Berkah Koin (nilai >= 60) untuk membuka hadiah langka mingguan.',
      earned: allSundayStagesCleared,
      currentProgress: Math.min(SUNDAY_FULL_STAGE_IDS.length, passedSundayStagesCount),
      targetProgress: SUNDAY_FULL_STAGE_IDS.length,
      progressLabel: `${Math.min(SUNDAY_FULL_STAGE_IDS.length, passedSundayStagesCount)}/${SUNDAY_FULL_STAGE_IDS.length} Pos Minggu`,
      unlockedAt: allSundayStagesCleared
        ? findFirstUnlockTime(
            chronological,
            (r) => r.subjectId === 'event-minggu' && r.levelId === 'boss' && r.score >= 60,
          ) || student?.createdAt || null
        : null,
      palette: 'amber',
      iconKey: 'crown',
    },
    {
      id: 'checkin-first',
      kind: 'sticker',
      title: 'Sapa Pagi Arena',
      criteria: 'Lakukan Check-in Harian pertama kali (siklus reset jam 07.00 WIB).',
      earned:
        (engagement?.totalCheckins || 0) >= 1 ||
        (engagement?.streakDays || 0) >= 1 ||
        Boolean(engagement?.lastCheckinDate),
      currentProgress:
        (engagement?.totalCheckins || 0) >= 1 ||
        (engagement?.streakDays || 0) >= 1 ||
        Boolean(engagement?.lastCheckinDate)
          ? 1
          : 0,
      targetProgress: 1,
      progressLabel:
        (engagement?.totalCheckins || 0) >= 1 ||
        (engagement?.streakDays || 0) >= 1 ||
        Boolean(engagement?.lastCheckinDate)
          ? '1/1 check-in'
          : '0/1 check-in',
      unlockedAt:
        engagement?.lastCheckinDate || engagement?.streakDays
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'amber',
      iconKey: 'flame',
    },
    {
      id: 'checkin-3-days',
      kind: 'sticker',
      title: 'Penjaga Api 3 Hari',
      criteria: 'Pertahankan Streak Check-in Harian selama 3 hari berturut-turut.',
      earned: (engagement?.streakDays || 0) >= 3,
      currentProgress: Math.min(3, engagement?.streakDays || 0),
      targetProgress: 3,
      progressLabel: `${Math.min(3, engagement?.streakDays || 0)}/3 hari`,
      unlockedAt:
        (engagement?.streakDays || 0) >= 3
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'emerald',
      iconKey: 'flame',
    },
    {
      id: 'checkin-7-days',
      kind: 'medal',
      title: 'Legenda Disiplin 7 Hari',
      criteria: 'Kumpulkan Streak Check-in Harian 7 hari penuh tanpa putus jam 07.00 WIB.',
      earned: (engagement?.streakDays || 0) >= 7,
      currentProgress: Math.min(7, engagement?.streakDays || 0),
      targetProgress: 7,
      progressLabel: `${Math.min(7, engagement?.streakDays || 0)}/7 hari`,
      unlockedAt:
        (engagement?.streakDays || 0) >= 7
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'rose',
      iconKey: 'flame',
    },
    {
      id: 'raid-boss-1',
      kind: 'sticker',
      title: 'Pemburu Raid Boss Lv.1',
      criteria: 'Tumbangkan minimal 1 Raid Boss di mode Co-Op Raid Sekolah.',
      earned: (engagement?.raidClears || 0) >= 1 || (engagement?.highestRaidBossLevel || 0) >= 1,
      currentProgress: Math.min(
        1,
        Math.max(engagement?.raidClears || 0, engagement?.highestRaidBossLevel || 0),
      ),
      targetProgress: 1,
      progressLabel: `${Math.min(1, Math.max(engagement?.raidClears || 0, engagement?.highestRaidBossLevel || 0))}/1 boss`,
      unlockedAt:
        (engagement?.raidClears || 0) >= 1 || (engagement?.highestRaidBossLevel || 0) >= 1
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'rose',
      iconKey: 'sword',
    },
    {
      id: 'raid-boss-3',
      kind: 'medal',
      title: 'Penakluk Boss Elite Lv.3',
      criteria: 'Naik tangga kesulitan Co-Op Raid dan tumbangkan Boss Level 3 atau lebih tinggi.',
      earned: (engagement?.highestRaidBossLevel || 0) >= 3,
      currentProgress: Math.min(3, engagement?.highestRaidBossLevel || 0),
      targetProgress: 3,
      progressLabel: `Lv.${Math.min(3, engagement?.highestRaidBossLevel || 0)}/3`,
      unlockedAt:
        (engagement?.highestRaidBossLevel || 0) >= 3
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'violet',
      iconKey: 'shield_star',
    },
    {
      id: 'raid-boss-5',
      kind: 'medal',
      title: 'Penumpas Naga Raid Lv.5',
      criteria: 'Taklukkan Boss Level 5 dengan tantangan cepat & soal tingkat tinggi di Co-Op Raid!',
      earned: (engagement?.highestRaidBossLevel || 0) >= 5,
      currentProgress: Math.min(5, engagement?.highestRaidBossLevel || 0),
      targetProgress: 5,
      progressLabel: `Lv.${Math.min(5, engagement?.highestRaidBossLevel || 0)}/5`,
      unlockedAt:
        (engagement?.highestRaidBossLevel || 0) >= 5
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'amber',
      iconKey: 'crown',
    },
    {
      id: 'duel-first',
      kind: 'sticker',
      title: 'Penantang Duel 1v1',
      criteria: 'Selesaikan 1 pertandingan Duel Mabar 1v1 (vs Teman atau Bot Kiko).',
      earned: (engagement?.duelMatches || 0) >= 1,
      currentProgress: Math.min(1, engagement?.duelMatches || 0),
      targetProgress: 1,
      progressLabel: `${Math.min(1, engagement?.duelMatches || 0)}/1 duel`,
      unlockedAt:
        (engagement?.duelMatches || 0) >= 1
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'sky',
      iconKey: 'bolt',
    },
    {
      id: 'duel-champion-3',
      kind: 'medal',
      title: 'Jawara Mabar 3 Kemenangan',
      criteria: 'Menangkan 3 pertandingan Duel 1v1 / Mabar bersama teman atau bot arena.',
      earned: (engagement?.duelWins || 0) >= 3,
      currentProgress: Math.min(3, engagement?.duelWins || 0),
      targetProgress: 3,
      progressLabel: `${Math.min(3, engagement?.duelWins || 0)}/3 menang`,
      unlockedAt:
        (engagement?.duelWins || 0) >= 3
          ? engagement?.updatedAt || student?.createdAt || null
          : null,
      palette: 'indigo',
      iconKey: 'sword',
    },
    (() => {
      const bestMiniScore = Math.max(
        0,
        ...Object.values(engagement?.miniGameBestScores || {}).map((v) => Number(v) || 0),
      );
      const miniPlayedCount = Math.max(
        engagement?.miniGamesPlayed || 0,
        Object.keys(engagement?.miniGameBestScores || {}).length,
      );
      const earnedMini = bestMiniScore >= 80 || miniPlayedCount >= 3;
      return {
        id: 'minigame-master',
        kind: 'sticker' as const,
        title: 'Bintang Arcade Mini Game',
        criteria: 'Raih skor 80+ atau mainkan minimal 3 sesi Mini Game Edukatif (Speed Run / Match).',
        earned: earnedMini,
        currentProgress: Math.min(3, miniPlayedCount),
        targetProgress: 3,
        progressLabel:
          bestMiniScore >= 80
            ? `Skor ${bestMiniScore}`
            : `${Math.min(3, miniPlayedCount)}/3 main`,
        unlockedAt: earnedMini ? engagement?.updatedAt || student?.createdAt || null : null,
        palette: 'emerald' as const,
        iconKey: 'rocket' as const,
      };
    })(),
    {
      id: 'academy-explorer',
      kind: 'sticker',
      title: 'Sarjana Kampus Belajar',
      criteria: 'Pelajari & selesaikan 5 topik rangkuman materi di Kampus PintarVerse.',
      earned: completedTopicsCount >= 5,
      currentProgress: Math.min(5, completedTopicsCount),
      targetProgress: 5,
      progressLabel: `${Math.min(5, completedTopicsCount)}/5 topik`,
      unlockedAt: completedTopicsCount >= 5 ? student?.createdAt || null : null,
      palette: 'sky',
      iconKey: 'book',
    },
    (() => {
      const maxPetLevel = Math.max(
        1,
        ...Object.values(engagement?.petCareByPetId || {}).map((p) => Number(p?.level) || 1),
      );
      return {
        id: 'pet-partner-evo',
        kind: 'sticker' as const,
        title: 'Pelatih Pet Evolusi Lv.2+',
        criteria: 'Rawat & beri makan Pet 3D di Hub Streak hingga berevolusi mencapai Level 2.',
        earned: maxPetLevel >= 2,
        currentProgress: Math.min(2, maxPetLevel),
        targetProgress: 2,
        progressLabel: `Lv.${maxPetLevel}/2`,
        unlockedAt: maxPetLevel >= 2 ? engagement?.updatedAt || student?.createdAt || null : null,
        palette: 'emerald' as const,
        iconKey: 'paw' as const,
      };
    })(),
    {
      id: 'level-18-mythic',
      kind: 'medal',
      title: 'Lencana Mitik Lv.18',
      criteria: 'Capai Level 18 dengan mengumpulkan 14.000+ Total XP lintas mapel & mode arena.',
      earned: levelInfo.level >= 18,
      currentProgress: Math.min(14000, totalXp),
      targetProgress: 14000,
      progressLabel: `${Math.min(14000, totalXp).toLocaleString('id-ID')}/14.000 XP`,
      unlockedAt: levelInfo.level >= 18 ? findFairXpUnlockTime(14000) || student?.createdAt || null : null,
      palette: 'violet',
      iconKey: 'gem',
    },
    {
      id: 'level-20-supreme',
      kind: 'medal',
      title: 'Mahkota Supreme Lv.20',
      criteria: 'Capai Level Puncak Lv.20 (Dewa Kebijaksanaan) dengan 17.200+ Total XP Arena!',
      earned: levelInfo.level >= 20,
      currentProgress: Math.min(17200, totalXp),
      targetProgress: 17200,
      progressLabel: `${Math.min(17200, totalXp).toLocaleString('id-ID')}/17.200 XP`,
      unlockedAt: levelInfo.level >= 20 ? findFairXpUnlockTime(17200) || student?.createdAt || null : null,
      palette: 'amber',
      iconKey: 'crown',
    },
  ];

  if (isSmp) {
    const SMP_HIDDEN_IDS = new Set([
      'pai-mulok-star',
      'grand-champion-14',
      'sunday-champion',
      'subject-all-questions-7',
      'subject-all-questions-14',
      'all-rounder-5',
      'umum-explorer',
    ]);
    const smpFiltered = badges
      .filter((b) => !SMP_HIDDEN_IDS.has(b.id))
      .map((b) => {
        if (b.id === 'subject-all-questions-4') {
          return {
            ...b,
            title: 'Juara 4 Modul OSN IPA SMP',
            criteria: `Tuntaskan seluruh 4 Modul OSN IPA SMP (${SMP8_SUBJECTS.length} Modul lengkap).`,
          };
        }
        return b;
      });
    return smpFiltered;
  }

  return badges;
}

/**
 * Evaluates all earned achievement IDs after a result or engagement update is saved.
 */
export function detectEarnedAchievementIds(
  results: QuizResultRecord[],
  targetScore: number = 80,
  student?: StudentProfile | null,
  latestRecord?: QuizResultRecord | null,
  engagement?: StudentEngagementState | null,
  completedTopicsCount: number = 0,
): string[] {
  const mergedResults = latestRecord
    ? [latestRecord, ...results.filter((r) => r.id !== latestRecord.id)]
    : results;
  const evaluated = evaluateAchievements(
    mergedResults,
    targetScore,
    student,
    null,
    engagement,
    completedTopicsCount,
  );
  const idSet = new Set<string>(evaluated.filter((b) => b.earned).map((b) => b.id));

  if (student?.achievements) {
    for (const id of student.achievements) {
      if (id && id !== 'sunday-champion') idSet.add(id);
    }
  }
  if (latestRecord) {
    if (latestRecord.durationSeconds > 0 && latestRecord.durationSeconds <= 180 && latestRecord.score === 100) {
      idSet.add('kilat-sempurna');
    }
    if (latestRecord.score === 100) {
      idSet.add('perfect-100');
    }
    if (isSundayAllStagesCleared(student?.clearedLevels?.['event-minggu'])) {
      idSet.add('sunday-champion');
    }
    idSet.add('tunas-penjelajah');
    idSet.add('first-step');
  }
  return Array.from(idSet);
}

