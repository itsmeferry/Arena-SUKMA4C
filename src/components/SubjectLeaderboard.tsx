import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookCheck,
  ChevronDown,
  Clock,
  Filter,
  Flame,
  Gift,
  Medal,
  Music,
  PawPrint,
  RotateCcw,
  Star,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  EMOTE_META,
  FRAME_STYLES,
  PET_META,
  getLoadoutRarityVisuals,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { FRIDAY_MISSION_ID, buildFridayMissionSubjectConfig } from '../data/fridayDrop';
import { SUBJECTS, getSubjectById, getSubjectsForGrade, isSmpGrade } from '../data/subjects';
import {
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_SHORT_TITLE,
  buildSundayEventSubjectConfig,
  getSundayEventStatus,
} from '../data/sundayEvent';
import type {
  AnySubjectConfig,
  LeaderboardEntry,
  QuizResultRecord,
  QuizSubjectId,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { serializeAvatarKey } from '../utils/avatarSnapshotCache';
import { isDeveloperStudent } from '../utils/developer';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { RankShare3DModal } from './RankShare3DModal';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { RobloxPodium3D } from './RobloxPodium3D';

export type LeaderboardSubjectFilter = 'all' | QuizSubjectId;

interface SubjectLeaderboardProps {
  subject?: AnySubjectConfig;
  gradeId?: string;
  defaultFilter?: LeaderboardSubjectFilter;
  onFilterChange?: (next: LeaderboardSubjectFilter) => void;
  results: QuizResultRecord[];
  students?: StudentProfile[];
  studentClasses?: Array<{ id: string; name: string; joinCode?: string }>;
  currentStudentName?: string;
  highlightResultId?: string;
  compact?: boolean;
}

type ModeFilter = 'all' | 'inti' | 'lengkap';
type ScopeFilter = 'best' | 'attempts';

const SUBJECT_BADGE_CODES: Record<string, string> = {
  matematika: 'MTK',
  'bahasa-indonesia': 'IND',
  ipas: 'IPA',
  'bahasa-inggris': 'ING',
  'pendidikan-pancasila': 'PKN',
  pjok: 'PJK',
  'seni-musik': 'SNI',
  'bahasa-jawa': 'JWA',
  'akidah-akhlak': 'AKD',
  fikih: 'FKH',
  'quran-hadis': 'QHD',
  'bahasa-arab': 'ARB',
  ski: 'SKI',
  aswaja: 'ASW',
  'smp8-biologi-sel': 'BIO1',
  'smp8-ekologi-biotek': 'BIO2',
  'smp8-mekanika-fluida': 'FIS1',
  'smp8-listrik-optik-antariksa': 'FIS2',
};

function formatShortDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}d` : `${s}d`;
}

function computeClientRankingPoints(r: QuizResultRecord): number {
  if (typeof r.rankingPoints === 'number') return r.rankingPoints;
  const streakBonus = Math.min(20, Math.max(0, r.maxStreak) * 2);
  return r.score + streakBonus;
}

function sortResultsDesc(items: QuizResultRecord[]): QuizResultRecord[] {
  return [...items].sort((a, b) => {
    const ptsB = computeClientRankingPoints(b);
    const ptsA = computeClientRankingPoints(a);
    if (ptsB !== ptsA) return ptsB - ptsA;
    if (b.score !== a.score) return b.score - a.score;
    if (b.xpEarned !== a.xpEarned) return b.xpEarned - a.xpEarned;
    if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds - b.durationSeconds;
    return new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime();
  });
}

export function SubjectLeaderboard({
  subject,
  gradeId,
  defaultFilter,
  onFilterChange,
  results,
  students = [],
  studentClasses = [],
  currentStudentName,
  highlightResultId,
  compact = false,
}: SubjectLeaderboardProps) {
  const effectiveGradeId = gradeId || subject?.gradeId || 'sd-4';
  const isSmp = isSmpGrade(effectiveGradeId);
  const isCoreSd4 = effectiveGradeId === 'sd-4';
  const isCoreSmp8 = effectiveGradeId === 'smp-8';
  const gradeSubjects = useMemo(() => getSubjectsForGrade(effectiveGradeId), [effectiveGradeId]);
  const gradeSubjectIdSet = useMemo(
    () => new Set<string>(gradeSubjects.map((s) => s.id)),
    [gradeSubjects],
  );

  const publicStudents = useMemo(
    () =>
      students.filter((s) => {
        if (isDeveloperStudent(s)) return false;
        if (isCoreSmp8) return (s.gradeId || 'sd-4') === 'smp-8';
        if (isCoreSd4) return (s.gradeId || 'sd-4') === 'sd-4';
        return (s.gradeId || 'sd-4') === effectiveGradeId;
      }),
    [students, isCoreSmp8, isCoreSd4, effectiveGradeId],
  );

  const publicResults = useMemo(
    () =>
      results.filter((r) => {
        if (isDeveloperStudent(r)) return false;
        const owner = students.find(
          (s) =>
            (r.studentId && s.id === r.studentId) ||
            s.name.trim().toLowerCase() === r.studentName.trim().toLowerCase(),
        );
        if (owner) {
          return (owner.gradeId || 'sd-4') === effectiveGradeId;
        }
        if (r.subjectId === FRIDAY_MISSION_ID) {
          return !isSmp && isCoreSd4;
        }
        if (isCoreSmp8) return r.subjectId.startsWith('smp8-');
        if (isCoreSd4) return !r.subjectId.startsWith('smp8-');
        return gradeSubjectIdSet.has(r.subjectId);
      }),
    [results, students, effectiveGradeId, isSmp, isCoreSd4, isCoreSmp8, gradeSubjectIdSet],
  );

  const resolvedDefault: LeaderboardSubjectFilter = defaultFilter ?? subject?.id ?? 'all';
  const [subjectFilter, setSubjectFilter] = useState<LeaderboardSubjectFilter>(resolvedDefault);
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('best');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [serverEntries, setServerEntries] = useState<LeaderboardEntry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [selectedShareEntry, setSelectedShareEntry] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    setSubjectFilter(defaultFilter ?? subject?.id ?? 'all');
  }, [defaultFilter, subject?.id]);

  const activeSubjectMeta = useMemo(
    () =>
      subjectFilter === 'all'
        ? null
        : subjectFilter === SUNDAY_EVENT_ID
          ? subject?.id === SUNDAY_EVENT_ID
            ? subject
            : buildSundayEventSubjectConfig(getSundayEventStatus().eventDateIso).subject
          : subjectFilter === FRIDAY_MISSION_ID
            ? subject?.id === FRIDAY_MISSION_ID
              ? subject
              : buildFridayMissionSubjectConfig({ gradeId: effectiveGradeId }).subject
            : getSubjectById(subjectFilter) || subject || null,
    [subjectFilter, subject, effectiveGradeId],
  );

  const handleSubjectDropdownChange = (nextValue: string) => {
    const nextFilter: LeaderboardSubjectFilter =
      nextValue === 'all'
        ? 'all'
        : nextValue === SUNDAY_EVENT_ID
          ? SUNDAY_EVENT_ID
          : nextValue === FRIDAY_MISSION_ID
            ? FRIDAY_MISSION_ID
            : (getSubjectById(nextValue)?.id ?? 'all');
    setSubjectFilter(nextFilter);
    setServerEntries(null);
    onFilterChange?.(nextFilter);
  };

  const studentAvatarStamp = useMemo(
    () =>
      publicStudents
        .map(
          (s) =>
            `${s.id}:${s.equippedFrame}:${serializeAvatarKey(
              resolveStudentAvatar3d(s),
            )}`,
        )
        .join('|'),
    [publicStudents],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFetchError(null);
    setServerEntries(null);

    const fetchBoard = async () => {
      try {
        const classQuery =
          selectedClassId && selectedClassId !== 'all'
            ? `&classId=${encodeURIComponent(selectedClassId)}`
            : '';
        const res = await apiFetch(
          `/api/leaderboard/${encodeURIComponent(subjectFilter)}?mode=${modeFilter}&scope=${scopeFilter}&grade=${encodeURIComponent(effectiveGradeId)}${classQuery}`,
        );
        if (!res.ok) {
          if (active) {
            setFetchError(
              'Gagal menyinkronkan peringkat terbaru dari server. Menampilkan rekaman lokal terverifikasi.',
            );
          }
          return;
        }
        if (active) {
          const data = await res.json();
          if (Array.isArray(data.entries)) {
            setServerEntries(
              (data.entries as LeaderboardEntry[]).filter((e) => !isDeveloperStudent(e)),
            );
          }
        }
      } catch {
        if (active) {
          setFetchError(
            'Koneksi ke server peringkat terganggu. Menampilkan data terverifikasi sementara.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchBoard();
    return () => {
      active = false;
    };
  }, [
    subjectFilter,
    modeFilter,
    scopeFilter,
    selectedClassId,
    effectiveGradeId,
    publicResults.length,
    studentAvatarStamp,
    retryNonce,
  ]);

  const studentByName = useMemo(() => {
    const map = new Map<string, StudentProfile>();
    for (const s of publicStudents) {
      map.set(s.name.trim().toLowerCase(), s);
    }
    return map;
  }, [publicStudents]);

  const completedSubjectsByStudent = useMemo(() => {
    const map = new Map<string, SubjectId[]>();
    const setMap = new Map<string, Set<SubjectId>>();
    for (const r of publicResults) {
      if (r.subjectId === SUNDAY_EVENT_ID || r.subjectId === FRIDAY_MISSION_ID) continue;
      if (!gradeSubjectIdSet.has(r.subjectId)) continue;
      const key = r.studentName.trim().toLowerCase();
      if (!key) continue;
      let s = setMap.get(key);
      if (!s) {
        s = new Set<SubjectId>();
        setMap.set(key, s);
      }
      s.add(r.subjectId as SubjectId);
    }
    setMap.forEach((set, key) => {
      map.set(key, Array.from(set));
    });
    return map;
  }, [publicResults, gradeSubjectIdSet]);

  const entries: LeaderboardEntry[] = useMemo(() => {
    const fairXpByStudentKey = new Map<string, number>();
    const resultsByStudentKey = new Map<string, QuizResultRecord[]>();
    for (const r of publicResults) {
      const k = r.studentName.trim().toLowerCase();
      if (!k) continue;
      const arr = resultsByStudentKey.get(k);
      if (arr) arr.push(r);
      else resultsByStudentKey.set(k, [r]);
    }
    resultsByStudentKey.forEach((list, k) => {
      fairXpByStudentKey.set(k, computeFairSubjectXpSummary(list).totalFairXp);
    });

    const mergeLiveProfile = (entry: LeaderboardEntry): LeaderboardEntry => {
      const key = entry.studentName.trim().toLowerCase();
      const live = studentByName.get(key);
      const localCompleted = completedSubjectsByStudent.get(key) || [];
      const mergedBadges =
        entry.completedSubjects && entry.completedSubjects.length >= localCompleted.length
          ? entry.completedSubjects.filter((sid) => gradeSubjectIdSet.has(sid))
          : localCompleted;
      const fairXp = fairXpByStudentKey.get(key) ?? live?.totalXp ?? entry.xpEarned ?? 0;
      const lvl = getLevelInfo(fairXp, effectiveGradeId);

      if (!live) {
        return {
          ...entry,
          avatar3d: resolveStudentAvatar3d({ name: entry.studentName, avatar3d: entry.avatar3d }),
          completedSubjects: mergedBadges,
          earnedBadgeCount: mergedBadges.length,
          level: entry.level ?? lvl.level,
          levelRankTitle: entry.levelRankTitle ?? lvl.title,
          levelBadgeName: entry.levelBadgeName ?? lvl.badgeName,
        };
      }
      return {
        ...entry,
        equippedFrame: live.equippedFrame,
        avatar3d: resolveStudentAvatar3d(live),
        completedSubjects: mergedBadges,
        earnedBadgeCount: mergedBadges.length,
        level: entry.level ?? lvl.level,
        levelRankTitle: entry.levelRankTitle ?? lvl.title,
        levelBadgeName: entry.levelBadgeName ?? lvl.badgeName,
      };
    };

    if (serverEntries && serverEntries.length > 0) {
      return serverEntries.filter((e) => !isDeveloperStudent(e)).map(mergeLiveProfile);
    }

    const isCombined = subjectFilter === 'all';
    const filtered = publicResults.filter((r) => {
      if (
        isCombined &&
        (r.subjectId === SUNDAY_EVENT_ID || r.subjectId === FRIDAY_MISSION_ID)
      ) {
        return false;
      }
      if (!isCombined && r.subjectId !== subjectFilter) return false;
      if (modeFilter !== 'all' && r.mode !== modeFilter) return false;
      return true;
    });

    if (isCombined && scopeFilter === 'best') {
      const byStudent = new Map<string, QuizResultRecord[]>();
      for (const item of filtered) {
        const key = item.studentName.trim().toLowerCase();
        if (!key) continue;
        const arr = byStudent.get(key);
        if (arr) arr.push(item);
        else byStudent.set(key, [item]);
      }

      const aggregated: LeaderboardEntry[] = Array.from(byStudent.entries()).map(
        ([nameKey, attempts]) => {
          const sortedAttempts = sortResultsDesc(attempts);
          const bestPerSubject = new Map<SubjectId, QuizResultRecord>();
          for (const att of sortedAttempts) {
            if (att.subjectId === SUNDAY_EVENT_ID || att.subjectId === FRIDAY_MISSION_ID) continue;
            const subId = att.subjectId as SubjectId;
            if (!bestPerSubject.has(subId)) {
              bestPerSubject.set(subId, att);
            }
          }
          const bestList = Array.from(bestPerSubject.values());
          const totalRankingPoints = bestList.reduce(
            (sum, b) => sum + computeClientRankingPoints(b),
            0,
          );
          const avgScore =
            bestList.length > 0
              ? Math.round(bestList.reduce((sum, b) => sum + b.score, 0) / bestList.length)
              : 0;
          const fairSummary = computeFairSubjectXpSummary(attempts);
          const totalXp = fairSummary.totalFairXp;
          const maxStreak = attempts.reduce((m, r) => Math.max(m, r.maxStreak || 0), 0);
          const totalDuration = bestList.reduce((sum, b) => sum + (b.durationSeconds || 0), 0);
          const totalImprovement = attempts.reduce((sum, r) => sum + (r.improvementDelta || 0), 0);
          const totalCoins = bestList.reduce((sum, b) => sum + (b.coinsEarned || 0), 0);
          const totalCorrect = bestList.reduce((sum, b) => sum + (b.correctCount || 0), 0);
          const totalGraded = bestList.reduce((sum, b) => sum + (b.totalGraded || 0), 0) || 1;
          const latestCompletedAt = attempts.reduce(
            (latest, r) =>
              new Date(r.completedAt).getTime() > new Date(latest).getTime()
                ? r.completedAt
                : latest,
            attempts[0]?.completedAt || new Date().toISOString(),
          );
          const live = studentByName.get(nameKey);

          return mergeLiveProfile({
            rank: 1,
            id: `combined-${live?.id || nameKey}`,
            studentName: live?.name || attempts[0].studentName,
            subjectId: 'all',
            subjectTitle: isSmp
              ? `Gabungan ${bestList.length} Modul`
              : `Gabungan ${bestList.length} Mapel`,
            mode: modeFilter === 'lengkap' ? 'lengkap' : 'inti',
            levelTitle: isSmp
              ? `Gabungan ${bestList.length} Modul`
              : `Gabungan ${bestList.length} Mapel`,
            score: avgScore,
            rankingPoints: totalRankingPoints,
            improvementDelta: totalImprovement,
            coinsEarned: totalCoins,
            correctCount: totalCorrect,
            totalGraded,
            xpEarned: totalXp,
            maxStreak,
            durationSeconds: totalDuration,
            stars: avgScore >= 85 ? 3 : avgScore >= 70 ? 2 : 1,
            completedSubjectCount: bestList.length,
            completedAt: latestCompletedAt,
          });
        },
      );

      aggregated.sort((a, b) => {
        if (b.rankingPoints !== a.rankingPoints) return b.rankingPoints - a.rankingPoints;
        if ((b.completedSubjectCount || 0) !== (a.completedSubjectCount || 0)) {
          return (b.completedSubjectCount || 0) - (a.completedSubjectCount || 0);
        }
        if (b.score !== a.score) return b.score - a.score;
        if (b.xpEarned !== a.xpEarned) return b.xpEarned - a.xpEarned;
        return a.durationSeconds - b.durationSeconds;
      });

      const seenNames = new Set(
        aggregated.map((e) => e.studentName.trim().toLowerCase()),
      );
      const remainingStudents = [...publicStudents]
        .filter((s) => !seenNames.has(s.name.trim().toLowerCase()))
        .sort(
          (a, b) =>
            (b.totalXp || 0) - (a.totalXp || 0) ||
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );
      for (const s of remainingStudents) {
        aggregated.push(
          mergeLiveProfile({
            rank: 1,
            id: `registered-${s.id}`,
            studentName: s.name,
            subjectId: 'all',
            subjectTitle: 'Belum ikut kuis',
            mode: modeFilter === 'lengkap' ? 'lengkap' : 'inti',
            levelTitle: 'Menunggu kuis pertama',
            score: 0,
            rankingPoints: 0,
            improvementDelta: 0,
            coinsEarned: 0,
            correctCount: 0,
            totalGraded: 0,
            xpEarned: s.totalXp || 0,
            maxStreak: 0,
            durationSeconds: 0,
            stars: 0,
            completedSubjectCount: 0,
            completedAt: s.createdAt,
          }),
        );
      }

      return aggregated.slice(0, 250).map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      }));
    }

    const sorted = sortResultsDesc(filtered);

    let chosen = sorted;
    if (scopeFilter === 'best') {
      const seen = new Set<string>();
      chosen = [];
      for (const item of sorted) {
        const key = item.studentName.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          chosen.push(item);
        }
      }
    }

    const mapped = chosen.slice(0, 250).map((item, idx) =>
      mergeLiveProfile({
        rank: idx + 1,
        id: item.id,
        studentName: item.studentName,
        subjectId: item.subjectId,
        subjectTitle: item.subjectTitle,
        mode: item.mode,
        levelId: item.levelId,
        levelTitle: item.levelTitle,
        score: item.score,
        rankingPoints: computeClientRankingPoints(item),
        improvementDelta: item.improvementDelta || 0,
        coinsEarned: item.coinsEarned || 0,
        correctCount: item.correctCount,
        totalGraded: item.totalGraded,
        xpEarned: item.xpEarned,
        maxStreak: item.maxStreak,
        durationSeconds: item.durationSeconds,
        stars: item.stars,
        completedAt: item.completedAt,
      }),
    );

    if (scopeFilter === 'best') {
      const seenNames = new Set(
        mapped.map((e) => e.studentName.trim().toLowerCase()),
      );
      const remainingStudents = [...publicStudents]
        .filter((s) => !seenNames.has(s.name.trim().toLowerCase()))
        .sort(
          (a, b) =>
            (b.totalXp || 0) - (a.totalXp || 0) ||
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );
      for (const s of remainingStudents) {
        mapped.push(
          mergeLiveProfile({
            rank: mapped.length + 1,
            id: `registered-${s.id}`,
            studentName: s.name,
            subjectId: subjectFilter,
            subjectTitle: 'Belum ikut kuis',
            mode: modeFilter === 'lengkap' ? 'lengkap' : 'inti',
            levelTitle: 'Menunggu kuis pertama',
            score: 0,
            rankingPoints: 0,
            improvementDelta: 0,
            coinsEarned: 0,
            correctCount: 0,
            totalGraded: 0,
            xpEarned: s.totalXp || 0,
            maxStreak: 0,
            durationSeconds: 0,
            stars: 0,
            completedAt: s.createdAt,
          }),
        );
      }
    }

    return mapped.slice(0, 250).map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
  }, [
    serverEntries,
    publicResults,
    publicStudents,
    subjectFilter,
    modeFilter,
    scopeFilter,
    effectiveGradeId,
    isSmp,
    gradeSubjectIdSet,
    studentByName,
    completedSubjectsByStudent,
  ]);

  const top3PodiumEntries = entries.slice(0, 3);
  const remainingEntries = entries.slice(3);
  const normalizedStudent = currentStudentName?.trim().toLowerCase() || '';
  const currentUserEntry = useMemo(
    () =>
      normalizedStudent
        ? entries.find((e) => e.studentName.trim().toLowerCase() === normalizedStudent) || null
        : null,
    [entries, normalizedStudent],
  );
  const isCombinedBest = subjectFilter === 'all' && scopeFilter === 'best';

  const headerTitle = activeSubjectMeta
    ? `Papan Peringkat ${activeSubjectMeta.shortTitle}`
    : isSmp
      ? 'Papan Peringkat Gabungan Modul OSN IPA'
      : 'Papan Peringkat Gabungan Semua Mapel';

  const headerSubtitle =
    subjectFilter === 'all'
      ? isCombinedBest
        ? isSmp
          ? 'Akumulasi skor sehat terbaik dari modul sains SMP yang sudah diselesaikan'
          : 'Akumulasi skor sehat terbaik dari seluruh mapel yang sudah diselesaikan'
        : isSmp
          ? 'Seluruh sesi pengerjaan dari semua modul Sains SMP'
          : 'Seluruh sesi pengerjaan dari semua mata pelajaran'
      : 'Peringkat sehat = Nilai Akhir + Bonus Streak (maks +20)';

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                activeSubjectMeta
                  ? `${activeSubjectMeta.softBgClass} ${activeSubjectMeta.accentTextClass} ${activeSubjectMeta.accentBorderClass}`
                  : 'bg-amber-50 text-amber-600 border-amber-200'
              }`}
            >
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                {headerTitle}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                {headerSubtitle} ·{' '}
                <span className="font-mono font-semibold tabular-nums text-slate-800">
                  {entries.length} peserta terdaftar
                </span>
              </p>
            </div>
          </div>

          {/* Subject Dropdown Filter */}
          <div className="w-full lg:w-auto lg:min-w-[260px]">
            <label htmlFor="leaderboard-subject-filter" className="sr-only">
              {isSmp
                ? 'Filter Papan Peringkat berdasarkan Modul Sains'
                : 'Filter Papan Peringkat berdasarkan Mata Pelajaran'}
            </label>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-600" />
              <select
                id="leaderboard-subject-filter"
                aria-label={
                  isSmp
                    ? 'Filter Modul Sains Papan Peringkat'
                    : 'Filter Mata Pelajaran Papan Peringkat'
                }
                value={subjectFilter}
                onChange={(e) => handleSubjectDropdownChange(e.target.value)}
                className="w-full min-h-[44px] appearance-none rounded-xl border-2 border-slate-200 bg-slate-50 pl-10 pr-10 py-2 font-display text-xs sm:text-sm font-bold text-slate-900 hover:border-sky-300 hover:bg-white focus:border-sky-500 focus:bg-white focus:outline-none transition cursor-pointer"
              >
                <option value="all">
                  {isSmp ? 'Semua Modul OSN (Gabungan)' : 'Semua Mapel (Gabungan)'}
                </option>
                {!isSmp && <option value={SUNDAY_EVENT_ID}>Event: {SUNDAY_EVENT_SHORT_TITLE}</option>}
                <option value={FRIDAY_MISSION_ID}>Event: Misi Mystery Drop Jum’at</option>
                {gradeSubjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {isSmp ? 'Modul' : 'Mapel'}: {subj.shortTitle}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            </div>
          </div>
        </div>

        {/* Mode & Scope Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'inti', label: 'Petualangan' },
                { id: 'lengkap', label: 'Komplit' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModeFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  modeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setScopeFilter('best')}
              className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                scopeFilter === 'best'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Terbaik/Anak
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('attempts')}
              className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                scopeFilter === 'attempts'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Sesi
            </button>
          </div>

          {studentClasses.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-sky-600 shrink-0" />
              <select
                aria-label="Filter Peringkat per Kelas"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
              >
                <option value="all">Semua Peserta ({effectiveGradeId.toUpperCase()})</option>
                {studentClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Kelas: {cls.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {currentUserEntry && (
            <button
              type="button"
              onClick={() => setSelectedShareEntry(currentUserEntry)}
              className="min-h-[36px] rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition inline-flex items-center gap-1.5 whitespace-nowrap ml-auto"
            >
              <Gift className="h-3.5 w-3.5 shrink-0" />
              <span>Kado Share Peringkat (#{currentUserEntry.rank})</span>
            </button>
          )}
        </div>

        <div className="flex justify-end px-1 text-[11px] font-semibold text-emerald-700">
          <span>Data publik resmi &amp; bebas akun Developer</span>
        </div>

        {fetchError && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-950">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="rounded-xl border border-amber-400 bg-white px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Muat Ulang Peringkat</span>
            </button>
          </div>
        )}
      </div>

      {loading && entries.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 sm:p-8 text-center space-y-2">
          <Users className="mx-auto h-8 w-8 text-slate-400" />
          <div className="font-display text-base sm:text-lg font-bold text-slate-800">
            {activeSubjectMeta
              ? `Belum Ada Skor di Papan Peringkat ${activeSubjectMeta.shortTitle}`
              : 'Belum Ada Skor di Papan Peringkat Gabungan'}
          </div>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Daftarkan namamu di atas dan selesaikan Pos 1 untuk mencetak skor perdana di Peringkat #1!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <RobloxPodium3D
            entries={top3PodiumEntries}
            accentHex={activeSubjectMeta?.accentHex || (isSmp ? '#06B6D4' : '#F59E0B')}
            currentStudentName={currentStudentName}
            variant={isSmp ? 'smp' : 'sd'}
            onShareEntry={setSelectedShareEntry}
          />

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                Peringkat Seluruh Peserta ({entries.length} Terdaftar)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                  #4–#5: Masuk 5 Besar
                </span>
                <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
                  #6–#10: Masuk 10 Besar
                </span>
              </div>
            </div>

            {remainingEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs sm:text-sm text-slate-600">
                Peringkat lanjutan akan terisi otomatis ketika teman lain membuat akun atau menyelesaikan kuis.
              </div>
            ) : (
              remainingEntries.map((entry) => {
                const isHighlighted =
                  (highlightResultId && entry.id === highlightResultId) ||
                  (normalizedStudent && entry.studentName.trim().toLowerCase() === normalizedStudent);
                const isWaitingFirstQuiz = entry.rankingPoints === 0 && entry.totalGraded === 0;

                const frameStyle = entry.equippedFrame
                  ? FRAME_STYLES[entry.equippedFrame]
                  : FRAME_STYLES.frame_default;

                const avatarCfg = resolveStudentAvatar3d({
                  name: entry.studentName,
                  avatar3d: entry.avatar3d,
                });
                const activePetMeta =
                  avatarCfg.pet && avatarCfg.pet !== 'pet_none'
                    ? PET_META[avatarCfg.pet]
                    : undefined;
                const activeEmoteMeta =
                  avatarCfg.equippedEmote && avatarCfg.equippedEmote.startsWith('emote_')
                    ? EMOTE_META[avatarCfg.equippedEmote]
                    : undefined;
                const earnedSubjectIds = entry.completedSubjects || [];
                const entrySubjectMeta =
                  entry.subjectId === 'all'
                    ? null
                    : entry.subjectId === SUNDAY_EVENT_ID
                      ? { shortTitle: SUNDAY_EVENT_SHORT_TITLE }
                      : entry.subjectId === FRIDAY_MISSION_ID
                        ? { shortTitle: 'Misi Jum’at' }
                        : getSubjectById(entry.subjectId);
                const rarityVis = getLoadoutRarityVisuals(avatarCfg, entry.equippedFrame);
                const isOwnEntry = Boolean(
                  normalizedStudent &&
                    entry.studentName.trim().toLowerCase() === normalizedStudent,
                );

                const isTop5Tier = entry.rank >= 4 && entry.rank <= 5;
                const isTop10Tier = entry.rank >= 6 && entry.rank <= 10;

                const effectiveRowSurface = rarityVis.hasSpecialBackground
                  ? rarityVis.rowClass
                  : isTop5Tier
                    ? 'border-emerald-300 bg-emerald-50/35 text-slate-900'
                    : isTop10Tier
                      ? 'border-sky-300 bg-sky-50/35 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-900';

                const rankBoxClass = rarityVis.isDarkRow
                  ? 'bg-white/15 text-amber-200 border border-white/20'
                  : isTop5Tier
                    ? 'bg-emerald-600 text-white'
                    : isTop10Tier
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 text-slate-700';

                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col md:flex-row md:items-center justify-between gap-3.5 rounded-2xl border p-3.5 sm:p-4 transition ${effectiveRowSurface} ${
                      isHighlighted ? 'ring-2 ring-sky-500/60 border-sky-500' : ''
                    }`}
                  >
                    {/* Side-by-side Rank + Avatar 3D with Overhead Rank + User Name + Earned Subject Badges */}
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums ${rankBoxClass}`}
                      >
                        #{entry.rank}
                      </div>

                      {/* Avatar 3D berdampingan dengan Nama User & Perolehan Badge Mapel */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <RobloxAvatarSnapshot
                          config={avatarCfg}
                          frame={entry.equippedFrame}
                          size="md"
                          hideSukmaBranding={isSmp}
                          alt={`Avatar 3D ${entry.studentName}`}
                        />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.equippedFrame && entry.equippedFrame !== 'frame_default' && (
                              <span
                                className={`inline-flex h-5 w-5 items-center justify-center rounded-full shrink-0 ${frameStyle.badgeClass}`}
                                title={frameStyle.label}
                              >
                                <FrameMiniEmblem frame={entry.equippedFrame} className="h-3 w-3" />
                              </span>
                            )}
                            <span
                              className={`font-display text-base sm:text-lg font-bold truncate ${
                                rarityVis.isDarkRow ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              {entry.studentName}
                            </span>
                            {isTop5Tier && (
                              <span className="inline-flex items-center rounded-md border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-800">
                                Masuk 5 Besar
                              </span>
                            )}
                            {isTop10Tier && (
                              <span className="inline-flex items-center rounded-md border border-sky-300 bg-sky-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-sky-800">
                                Masuk 10 Besar
                              </span>
                            )}
                            {rarityVis.hasSpecialBackground && rarityVis.tagLabel && (
                              <span
                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${rarityVis.tagClass}`}
                              >
                                {rarityVis.tagLabel}
                              </span>
                            )}
                            {activePetMeta && (
                              <span
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: activePetMeta.badgeHex }}
                                title={activePetMeta.name}
                              >
                                {activePetMeta.id === 'pet_dragon_fire' ? (
                                  <Flame className="h-2.5 w-2.5 text-amber-200" />
                                ) : (
                                  <PawPrint className="h-2.5 w-2.5" />
                                )}
                                <span>{activePetMeta.shortLabel}</span>
                              </span>
                            )}
                            {activeEmoteMeta && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                <Music className="h-2.5 w-2.5" />
                                <span>{activeEmoteMeta.shortLabel}</span>
                              </span>
                            )}
                            {entry.improvementDelta > 0 && (
                              <span
                                className={`inline-flex items-center gap-0.5 text-xs font-bold whitespace-nowrap ${
                                  rarityVis.isDarkRow ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                <TrendingUp className="h-3.5 w-3.5" />
                                Naik +{entry.improvementDelta}
                              </span>
                            )}
                            {isHighlighted && (
                              <span
                                className={`text-xs font-bold whitespace-nowrap ${
                                  rarityVis.isDarkRow ? 'text-cyan-300' : 'text-sky-700'
                                }`}
                              >
                                · Posisimu
                              </span>
                            )}
                          </div>

                          {/* Earned Subject Badges right beside the 3D Avatar */}
                          <div
                            className={`flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 ${
                              rarityVis.isDarkRow
                                ? 'border-white/20 bg-slate-950/45'
                                : 'border-slate-200/80 bg-white/85'
                            }`}
                          >
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 ${
                                rarityVis.isDarkRow ? 'text-slate-100' : 'text-slate-700'
                              }`}
                            >
                              <BookCheck
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  rarityVis.isDarkRow ? 'text-emerald-300' : 'text-emerald-600'
                                }`}
                              />
                              <span className="font-mono tabular-nums">
                                {earnedSubjectIds.length}/{gradeSubjects.length} Badge
                              </span>
                            </span>
                            {earnedSubjectIds.length === 0 ? (
                              <span
                                className={`text-[11px] ${
                                  rarityVis.isDarkRow ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                Belum ada badge
                              </span>
                            ) : (
                              <>
                                {earnedSubjectIds.slice(0, compact ? 5 : 8).map((sid) => {
                                  const sMeta = getSubjectById(sid);
                                  if (!sMeta) return null;
                                  return (
                                    <span
                                      key={sid}
                                      title={`Badge ${sMeta.shortTitle}`}
                                      className={`inline-flex h-5 items-center justify-center rounded-md px-1.5 font-mono text-[10px] font-bold text-white ${sMeta.accentBgClass}`}
                                    >
                                      {SUBJECT_BADGE_CODES[sid] || sMeta.shortTitle.slice(0, 3).toUpperCase()}
                                    </span>
                                  );
                                })}
                                {earnedSubjectIds.length > (compact ? 5 : 8) && (
                                  <span
                                    className={`font-mono text-[11px] font-bold ${
                                      rarityVis.isDarkRow ? 'text-slate-200' : 'text-slate-600'
                                    }`}
                                  >
                                    +{earnedSubjectIds.length - (compact ? 5 : 8)}
                                  </span>
                                )}
                              </>
                            )}
                          </div>

                          <div
                            className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs ${
                              rarityVis.isDarkRow ? 'text-slate-200' : 'text-slate-600'
                            }`}
                          >
                            {isWaitingFirstQuiz ? (
                              <>
                                <span
                                  className={`font-semibold ${
                                    rarityVis.isDarkRow ? 'text-white' : 'text-slate-700'
                                  }`}
                                >
                                  Akun Terdaftar · Menunggu kuis pertama
                                </span>
                                {entry.xpEarned > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                      <Award className="h-3.5 w-3.5 text-sky-400" />
                                      {entry.xpEarned} XP
                                    </span>
                                  </>
                                )}
                              </>
                            ) : (
                              <>
                                {subjectFilter === 'all' && scopeFilter === 'attempts' && entrySubjectMeta && (
                                  <>
                                    <span
                                      className={`font-bold ${
                                        rarityVis.isDarkRow ? 'text-white' : 'text-slate-800'
                                      }`}
                                    >
                                      {entrySubjectMeta.shortTitle}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>
                                  {isCombinedBest
                                    ? isSmp
                                      ? `Gabungan ${entry.completedSubjectCount || earnedSubjectIds.length} Modul`
                                      : `Gabungan ${entry.completedSubjectCount || earnedSubjectIds.length} Mapel`
                                    : entry.levelTitle || (entry.mode === 'lengkap' ? 'Paket Komplit' : 'Petualangan')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-mono font-semibold tabular-nums ${
                                    rarityVis.isDarkRow ? 'text-white' : 'text-slate-800'
                                  }`}
                                >
                                  {isCombinedBest ? `Rata-rata ${entry.score}/100` : `Nilai ${entry.score}/100`}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                                  {entry.maxStreak}x
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Award className="h-3.5 w-3.5 text-sky-500" />
                                  {entry.xpEarned} XP
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="h-3.5 w-3.5 opacity-75" />
                                  {formatShortDuration(entry.durationSeconds)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right side: Stars, Skor Sehat & Own-Profile Share button only */}
                    <div
                      className={`flex items-center justify-between md:justify-end gap-3 shrink-0 border-t pt-2.5 md:border-t-0 md:pt-0 ${
                        rarityVis.isDarkRow ? 'border-white/15' : 'border-slate-200/70'
                      }`}
                    >
                      <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${entry.stars} bintang`}>
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-4 w-4 ${
                              s <= entry.stars
                                ? 'fill-amber-400 text-amber-500'
                                : rarityVis.isDarkRow
                                  ? 'text-white/25'
                                  : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                      <div
                        className={`rounded-xl border px-3 py-1.5 text-right ${
                          rarityVis.isDarkRow
                            ? 'border-white/20 bg-slate-950/60 text-white'
                            : 'border-slate-200 bg-white text-slate-900'
                        }`}
                      >
                        <div className="font-mono text-sm font-bold tabular-nums">
                          {entry.rankingPoints} pts
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            rarityVis.isDarkRow ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {isWaitingFirstQuiz ? 'Baru Gabung' : isCombinedBest ? 'Total Skor' : 'Skor Sehat'}
                        </div>
                      </div>
                      {isOwnEntry && (
                        <button
                          type="button"
                          onClick={() => setSelectedShareEntry(entry)}
                          aria-label={`Bagikan kado peringkat 3D ${entry.studentName}`}
                          className="min-h-[38px] rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1 transition whitespace-nowrap"
                        >
                          <Gift className="h-3.5 w-3.5 shrink-0" />
                          <span>Kado Share</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {selectedShareEntry && (
        <RankShare3DModal
          isOpen={Boolean(selectedShareEntry)}
          entry={selectedShareEntry}
          results={publicResults}
          student={studentByName.get(selectedShareEntry.studentName.trim().toLowerCase()) || null}
          subjectLabel={
            activeSubjectMeta
              ? `Papan Peringkat ${activeSubjectMeta.shortTitle}`
              : isSmp
                ? 'Peringkat Gabungan Modul OSN IPA'
                : 'Peringkat Gabungan Semua Mapel'
          }
          onClose={() => setSelectedShareEntry(null)}
        />
      )}
    </section>
  );
}
