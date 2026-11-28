import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Lock,
  Moon,
  Play,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import {
  EXAM_SCHEDULE,
  getStudentCompletedSubjects,
  getStudentResults,
  getSubjectScheduleStatus,
  getTodayJakartaIso,
} from '../data/examSchedule';
import {
  DEFAULT_AVATAR_3D,
  FREE_AVATAR_OPTIONS,
  SKIN_TONE_OPTIONS,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { SUBJECTS, getSubjectById } from '../data/subjects';
import type {
  AddStudentResult,
  Avatar3DConfig,
  AvatarEmote,
  LeaderboardEntry,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { apiFetch } from '../utils/apiBase';
import { fireNewBadgeConfetti, firePerfectScoreConfetti } from '../utils/celebration';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { sfx } from '../utils/sound';
import { PWAInstallButton } from './PWAInstallButton';
import { AchievementBadges } from './AchievementBadges';
import { CoinShopModal, type ShopModalTab } from './CoinShopModal';
import { RankShare3DModal } from './RankShare3DModal';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { StudentPersonalProfile } from './StudentPersonalProfile';
import { StudentWalkthrough } from './StudentWalkthrough';
import { SubjectLeaderboard } from './SubjectLeaderboard';
import { SundayEventBanner } from './SundayEventBanner';

interface StudentArenaProps {
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  studentLockToken?: string | null;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
  ) => Promise<AddStudentResult>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onStartSubject: (id: SubjectId) => void;
  onStartSundayEvent?: () => void;
}

type CategoryFilter = 'semua' | 'umum' | 'pai-mulok';

function formatShortIndoDate(iso: string): string {
  const [, month, day] = iso.split('-');
  const m = month === '11' ? 'Nov' : month === '12' ? 'Des' : month;
  return `${Number(day)} ${m}`;
}

export function StudentArena({
  parentConfig,
  results,
  students,
  selectedStudent,
  studentLockToken,
  isDarkMode,
  onToggleDarkMode,
  onAddStudent,
  onStudentUpdated,
  onStartSubject,
  onStartSundayEvent,
}: StudentArenaProps) {
  const [nameInput, setNameInput] = useState('');
  const [starterAvatar, setStarterAvatar] = useState<Avatar3DConfig>({ ...DEFAULT_AVATAR_3D });
  const [onboardingEmote, setOnboardingEmote] = useState<AvatarEmote>('wave');
  const [registering, setRegistering] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [pendingConfirmPreview, setPendingConfirmPreview] = useState<
    AddStudentResult['existingPreview'] | null
  >(null);
  const [pendingConfirmName, setPendingConfirmName] = useState('');
  const [showShopModal, setShowShopModal] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<ShopModalTab>('hat_glasses');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('semua');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [displayCoins, setDisplayCoins] = useState<number>(selectedStudent?.coins ?? 0);
  const [coinGainDelta, setCoinGainDelta] = useState<number | null>(null);
  const [shareRankEntry, setShareRankEntry] = useState<LeaderboardEntry | null>(null);
  const [celebrationBanner, setCelebrationBanner] = useState<string | null>(null);
  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('kisi4_walkthrough_done_v1') !== '1';
    } catch {
      return false;
    }
  });

  const handleCloseWalkthrough = () => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem('kisi4_walkthrough_done_v1', '1');
    } catch {
      // ignore
    }
  };

  const enforceSchedule = parentConfig.enforceSchedule !== false;
  const todayIso = useMemo(() => getTodayJakartaIso(), []);

  // Strict per-child isolation for medals, stickers, points, and schedule completion
  const studentOnlyResults = useMemo(
    () => getStudentResults(selectedStudent?.name, selectedStudent?.id, results),
    [selectedStudent, results],
  );

  // Detect coin increase (e.g. after returning from QuizSession) and animate count-up + burst
  useEffect(() => {
    if (!selectedStudent) {
      setDisplayCoins(0);
      setCoinGainDelta(null);
      return;
    }

    const storageKey = `kisi4_seen_coins_${selectedStudent.id}`;
    let prevSeen: number | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw !== null) {
        const parsed = Number(raw);
        if (!Number.isNaN(parsed)) prevSeen = parsed;
      }
    } catch {
      prevSeen = null;
    }

    // If first time tracking on this device and student has recent earned coins, infer previous balance
    if (prevSeen === null) {
      const latestGain = studentOnlyResults[0]?.coinsEarned || 0;
      prevSeen =
        selectedStudent.coins > 0 && latestGain > 0
          ? Math.max(0, selectedStudent.coins - latestGain)
          : selectedStudent.coins;
    }

    const targetCoins = selectedStudent.coins;
    if (targetCoins > prevSeen) {
      const delta = targetCoins - prevSeen;
      setCoinGainDelta(delta);
      try {
        localStorage.setItem(storageKey, String(targetCoins));
      } catch {
        // ignore
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        setDisplayCoins(targetCoins);
      } else {
        const startVal = prevSeen;
        const durationMs = 950;
        const startedAt = performance.now();
        let rafId = 0;
        const step = (now: number) => {
          const t = Math.min(1, (now - startedAt) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplayCoins(Math.round(startVal + (targetCoins - startVal) * eased));
          if (t < 1) {
            rafId = requestAnimationFrame(step);
          }
        };
        rafId = requestAnimationFrame(step);
        const timer = setTimeout(() => setCoinGainDelta(null), 3200);
        return () => {
          cancelAnimationFrame(rafId);
          clearTimeout(timer);
        };
      }

      const timer = setTimeout(() => setCoinGainDelta(null), 3200);
      return () => clearTimeout(timer);
    }

    setDisplayCoins(targetCoins);
    try {
      localStorage.setItem(storageKey, String(targetCoins));
    } catch {
      // ignore
    }
  }, [selectedStudent, studentOnlyResults]);

  const completedSubjects = useMemo(
    () => getStudentCompletedSubjects(selectedStudent?.name, selectedStudent?.id, results),
    [selectedStudent, results],
  );

  // Celebrate newly earned badges / medals or new perfect scores when viewing StudentArena
  useEffect(() => {
    if (!selectedStudent) {
      setCelebrationBanner(null);
      return;
    }

    const earnedBadgeIds = evaluateAchievements(
      studentOnlyResults,
      parentConfig.targetScore,
      selectedStudent,
    )
      .filter((b) => b.earned)
      .map((b) => b.id);
    const perfectResultIds = studentOnlyResults
      .filter((r) => r.score === 100)
      .map((r) => r.id);
    const completedSubIds = Array.from(completedSubjects);

    const storageKey = `kisi4_seen_celebrations_${selectedStudent.id}`;
    let prevSeen: {
      badges: string[];
      perfects: string[];
      subjects: string[];
    } | null = null;

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          prevSeen = {
            badges: Array.isArray(parsed.badges) ? parsed.badges : [],
            perfects: Array.isArray(parsed.perfects) ? parsed.perfects : [],
            subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
          };
        }
      }
    } catch {
      prevSeen = null;
    }

    if (prevSeen) {
      const newBadges = earnedBadgeIds.filter((id) => !prevSeen!.badges.includes(id));
      const newPerfects = perfectResultIds.filter((id) => !prevSeen!.perfects.includes(id));
      const newSubjects = completedSubIds.filter((id) => !prevSeen!.subjects.includes(id));

      if (newPerfects.length > 0) {
        firePerfectScoreConfetti();
        setCelebrationBanner(`Selamat ${selectedStudent.name}! Kamu baru meraih Skor Sempurna 100!`);
      } else if (newBadges.length > 0 || newSubjects.length > 0) {
        fireNewBadgeConfetti();
        setCelebrationBanner(
          `Hebat ${selectedStudent.name}! Kamu baru membuka lencana prestasi baru!`,
        );
      }
    }

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          badges: earnedBadgeIds,
          perfects: perfectResultIds,
          subjects: completedSubIds,
        }),
      );
    } catch {
      // ignore
    }
  }, [selectedStudent, studentOnlyResults, completedSubjects, parentConfig.targetScore]);

  // Compute current student's combined leaderboard entry for quick 3D Rank Sharing on profile
  const currentStudentRankEntry = useMemo<LeaderboardEntry | null>(() => {
    if (!selectedStudent) return null;

    const byStudent = new Map<string, QuizResultRecord[]>();
    for (const r of results) {
      const key = r.studentName.trim().toLowerCase();
      if (!key) continue;
      const arr = byStudent.get(key);
      if (arr) arr.push(r);
      else byStudent.set(key, [r]);
    }

    const computePts = (r: QuizResultRecord) => {
      if (typeof r.rankingPoints === 'number') return r.rankingPoints;
      const streakB = Math.min(20, Math.max(0, r.maxStreak) * 2);
      const impB = r.improvementDelta && r.improvementDelta > 0 ? Math.min(25, Math.round(r.improvementDelta * 0.5)) : 0;
      return r.score + streakB + impB;
    };

    const rankedRows: LeaderboardEntry[] = [];
    const seenKeys = new Set<string>();

    for (const [nameKey, attempts] of byStudent.entries()) {
      seenKeys.add(nameKey);
      const bestBySub = new Map<SubjectId, QuizResultRecord>();
      for (const att of [...attempts].sort((a, b) => computePts(b) - computePts(a) || b.score - a.score)) {
        if (att.subjectId === 'event-minggu') continue;
        const subId = att.subjectId as SubjectId;
        if (!bestBySub.has(subId)) bestBySub.set(subId, att);
      }
      const bestList = Array.from(bestBySub.values());
      const stu = students.find((s) => s.name.trim().toLowerCase() === nameKey);
      const avgScore = bestList.length
        ? Math.round(bestList.reduce((sum, b) => sum + b.score, 0) / bestList.length)
        : 0;
      const fairXp = computeFairSubjectXpSummary(attempts).totalFairXp;
      const lvl = getLevelInfo(fairXp);
      rankedRows.push({
        rank: 1,
        id: `combined-${stu?.id || nameKey}`,
        studentId: stu?.id,
        studentName: stu?.name || attempts[0].studentName,
        subjectId: 'all',
        subjectTitle: `Gabungan ${bestList.length} Mapel`,
        mode: 'inti',
        levelTitle: `Gabungan ${bestList.length} Mapel`,
        score: avgScore,
        rankingPoints: bestList.reduce((sum, b) => sum + computePts(b), 0),
        improvementDelta: attempts.reduce((sum, r) => sum + (r.improvementDelta || 0), 0),
        coinsEarned: bestList.reduce((sum, b) => sum + (b.coinsEarned || 0), 0),
        correctCount: bestList.reduce((sum, b) => sum + (b.correctCount || 0), 0),
        totalGraded: bestList.reduce((sum, b) => sum + (b.totalGraded || 0), 0) || 1,
        xpEarned: fairXp,
        maxStreak: attempts.reduce((m, r) => Math.max(m, r.maxStreak || 0), 0),
        durationSeconds: bestList.reduce((sum, b) => sum + (b.durationSeconds || 0), 0),
        stars: avgScore >= 85 ? 3 : avgScore >= 70 ? 2 : 1,
        completedAt: attempts[0]?.completedAt || new Date().toISOString(),
        equippedFrame: stu?.equippedFrame,
        avatar3d: resolveStudentAvatar3d(stu || { name: attempts[0].studentName }),
        completedSubjects: Array.from(bestBySub.keys()),
        earnedBadgeCount: bestBySub.size,
        completedSubjectCount: bestBySub.size,
        level: lvl.level,
        levelRankTitle: lvl.title,
        levelBadgeName: lvl.badgeName,
      });
    }

    rankedRows.sort((a, b) => b.rankingPoints - a.rankingPoints || b.score - a.score);

    for (const s of [...students].sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0))) {
      const k = s.name.trim().toLowerCase();
      if (seenKeys.has(k)) continue;
      const lvl = getLevelInfo(s.totalXp || 0);
      rankedRows.push({
        rank: rankedRows.length + 1,
        id: `registered-${s.id}`,
        studentId: s.id,
        studentName: s.name,
        subjectId: 'all',
        subjectTitle: 'Belum ikut kuis',
        mode: 'inti',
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
        equippedFrame: s.equippedFrame,
        avatar3d: resolveStudentAvatar3d(s),
        completedSubjects: [],
        earnedBadgeCount: 0,
        completedSubjectCount: 0,
        level: lvl.level,
        levelRankTitle: lvl.title,
        levelBadgeName: lvl.badgeName,
      });
    }

    const idx = rankedRows.findIndex(
      (r) => r.studentName.trim().toLowerCase() === selectedStudent.name.trim().toLowerCase(),
    );
    if (idx === -1) return null;
    return { ...rankedRows[idx], rank: idx + 1 };
  }, [selectedStudent, results, students]);

  const studentBestBySubject = useMemo(() => {
    const map = new Map<SubjectId, QuizResultRecord>();
    for (const r of studentOnlyResults) {
      if (r.subjectId === 'event-minggu') continue;
      const subId = r.subjectId as SubjectId;
      const prev = map.get(subId);
      if (!prev || r.score > prev.score) {
        map.set(subId, r);
      }
    }
    return map;
  }, [studentOnlyResults]);

  const scheduleStatusMap = useMemo(() => {
    const map = new Map<SubjectId, ReturnType<typeof getSubjectScheduleStatus>>();
    for (const subj of SUBJECTS) {
      map.set(
        subj.id,
        getSubjectScheduleStatus(subj.id, completedSubjects, enforceSchedule, todayIso),
      );
    }
    return map;
  }, [completedSubjects, enforceSchedule, todayIso]);

  // First ready subject to power the Top Bar CTA
  const nextReadySubject = useMemo(() => {
    for (const day of EXAM_SCHEDULE) {
      for (const sid of day.subjects) {
        const st = scheduleStatusMap.get(sid);
        if (st && st.isUnlocked && !st.isCompleted) {
          return getSubjectById(sid) || SUBJECTS[0];
        }
      }
    }
    for (const day of EXAM_SCHEDULE) {
      for (const sid of day.subjects) {
        const st = scheduleStatusMap.get(sid);
        if (st && st.isUnlocked) {
          return getSubjectById(sid) || SUBJECTS[0];
        }
      }
    }
    return SUBJECTS[0];
  }, [scheduleStatusMap]);

  const handleRandomizeStarterAvatar = () => {
    sfx.playTap();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    setStarterAvatar({
      skinTone: pick(SKIN_TONE_OPTIONS).id,
      hairOrHat: pick(FREE_AVATAR_OPTIONS.hairOrHat).value,
      glasses: 'glasses_none',
      face: pick(FREE_AVATAR_OPTIONS.face).value,
      shirt: pick(FREE_AVATAR_OPTIONS.shirt).value,
      pants: pick(FREE_AVATAR_OPTIONS.pants).value,
      backItem: 'back_none',
      background: pick(FREE_AVATAR_OPTIONS.background).value,
    });
  };

  const handleRegisterOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (cleaned.length < 2) {
      setNameError('Ketik minimal 2 huruf nama panggilanmu ya.');
      return;
    }
    setRegistering(true);
    setNameError(null);
    const res = await onAddStudent(cleaned, starterAvatar, false);
    setRegistering(false);
    if (res.needsConfirm && res.existingPreview) {
      sfx.playTap();
      setPendingConfirmPreview(res.existingPreview);
      setPendingConfirmName(cleaned);
      return;
    }
    if (res.student) {
      sfx.playVictory();
      setPendingConfirmPreview(null);
      setPendingConfirmName('');
      setNameInput('');
      setLockedNotice(null);
    } else {
      sfx.playWrong();
      setNameError(res.error || 'Gagal masuk profil. Coba ulangi sesaat lagi.');
    }
  };

  const handleConfirmResumeExisting = async () => {
    if (!pendingConfirmName) return;
    setRegistering(true);
    setNameError(null);
    const res = await onAddStudent(pendingConfirmName, starterAvatar, true);
    setRegistering(false);
    if (res.student) {
      sfx.playVictory();
      setPendingConfirmPreview(null);
      setPendingConfirmName('');
      setNameInput('');
      setLockedNotice(null);
    } else {
      sfx.playWrong();
      setNameError(res.error || 'Gagal melanjutkan akun.');
    }
  };

  const openShopAt = (tab: ShopModalTab = 'hat_glasses') => {
    setShopInitialTab(tab);
    setShowShopModal(true);
  };

  const handleEquipProfileEmote = async (nextEmote: AvatarEmote) => {
    if (!selectedStudent) return;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;
      const res = await apiFetch(
        `/api/students/${encodeURIComponent(selectedStudent.id)}/shop/equip`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            itemId: nextEmote === 'idle' ? 'idle' : `av_${nextEmote}`,
            slot: 'avatar',
            avatarPart: 'emote',
            avatarValue: nextEmote,
          }),
        },
      );
      if (res.ok) {
        const json = await res.json();
        if (json.student) onStudentUpdated(json.student);
      }
    } catch {
      // keep local preview even if offline
    }
  };

  const handleAttemptSubject = (subjId: SubjectId) => {
    if (!selectedStudent) {
      sfx.playWrong();
      setLockedNotice('Masukkan atau pilih namamu dulu di atas untuk mulai bermain!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const status = scheduleStatusMap.get(subjId);
    if (status && !status.isUnlocked) {
      sfx.playWrong();
      if (status.missingPrereqs.length > 0) {
        const reqNames = status.missingPrereqs
          .slice(0, 3)
          .map((id) => getSubjectById(id)?.shortTitle || id)
          .join(', ');
        setLockedNotice(
          `Selesaikan dulu jadwal sebelumnya (${reqNames}) supaya ${getSubjectById(subjId)?.shortTitle} terbuka!`,
        );
      } else {
        setLockedNotice(
          `${getSubjectById(subjId)?.shortTitle} dijadwalkan untuk ${status.scheduleDay.dayLabel} dan terbuka mulai ${formatShortIndoDate(status.scheduleDay.unlockDate)}.`,
        );
      }
      return;
    }
    sfx.playTap();
    setLockedNotice(null);
    onStartSubject(subjId);
  };

  const umumCount = SUBJECTS.filter((s) => s.category === 'umum').length;
  const paiMulokCount = SUBJECTS.filter((s) => s.category === 'pai-mulok').length;
  const visibleSubjects =
    categoryFilter === 'semua'
      ? SUBJECTS
      : SUBJECTS.filter((s) => s.category === categoryFilter);

  return (
    <div className="min-h-screen bg-[#F4F7FC] text-slate-900 pb-16">
      {/* Top Bar Contract: Android 17 Flat Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-6 px-3.5 py-3.5 sm:px-6">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <img
              src="/pwa-192x192.png"
              alt="Arena SUKMA4"
              referrerPolicy="no-referrer"
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl shadow-xs ring-1 ring-sky-200/80 object-cover shrink-0"
            />
            <span>Arena SUKMA4</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#jadwal-ujian" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Jadwal Ujian
            </a>
            <a href="#daftar-mapel" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Daftar Mapel
            </a>
            <a href="#koleksi-lencana" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Koleksi Lencana
            </a>
            <a href="#papan-peringkat" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Peringkat
            </a>
          </nav>

          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2 relative">
            <PWAInstallButton />
            <button
              id="btn-theme-toggle"
              type="button"
              role="switch"
              aria-checked={isDarkMode}
              aria-label={isDarkMode ? 'Pindah ke Mode Terang' : 'Pindah ke Mode Gelap'}
              title={isDarkMode ? 'Mode Malam Aktif — Klik untuk Mode Terang' : 'Mode Terang Aktif — Klik untuk Mode Gelap'}
              onClick={() => {
                sfx.playTap();
                onToggleDarkMode();
              }}
              className={`min-h-[44px] rounded-xl border px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                isDarkMode
                  ? 'border-amber-400/50 bg-slate-800 text-amber-300 hover:bg-slate-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isDarkMode ? (
                <>
                  <Sun className="h-4 w-4 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600 shrink-0" />
                  <span className="hidden sm:inline">Gelap</span>
                </>
              )}
            </button>

            {selectedStudent ? (
              <div className="relative inline-flex items-center">
                {coinGainDelta && coinGainDelta > 0 && (
                  <span className="pointer-events-none absolute -bottom-6 right-1 z-20 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white shadow-sm animate-coin-float whitespace-nowrap">
                    <Sparkles className="h-3 w-3" />
                    +{coinGainDelta} Koin!
                  </span>
                )}
                <button
                  id="btn-toko-koin"
                  type="button"
                  onClick={() => openShopAt('hat_glasses')}
                  className={`min-h-[44px] rounded-xl bg-amber-500 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-amber-400 transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    coinGainDelta ? 'animate-coin-pulse ring-2 ring-amber-300' : ''
                  }`}
                >
                  <Coins className={`h-4 w-4 ${coinGainDelta ? 'animate-bounce' : ''}`} />
                  <span className="font-mono tabular-nums">Toko Avatar ({displayCoins})</span>
                </button>
              </div>
            ) : (
              <a
                href="#profil-pemain"
                className="min-h-[44px] rounded-xl bg-sky-600 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-sky-700 transition inline-flex items-center whitespace-nowrap shrink-0"
              >
                Buat Profil 3D
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10 pt-8">
        {/* ==================== PLAYER PERSONAL PROFILE / NAME-ONLY ENTRY ==================== */}
        <section id="profil-pemain" className="scroll-mt-20">
          {!selectedStudent ? (
            <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-8 shadow-sm space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                {/* Live Moving 3D Profile Photo Preview */}
                <div className="lg:col-span-5 space-y-3">
                  <RobloxAvatar3D
                    config={starterAvatar}
                    emote={onboardingEmote}
                    onEmoteChange={setOnboardingEmote}
                    heightClass="h-64 sm:h-72"
                    label={
                      nameInput.trim()
                        ? `Profil 3D · ${nameInput.trim()}`
                        : 'Foto Profil 3D Kamu'
                    }
                  />
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-sky-50/70 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-700">
                      Avatar 3D bergerak ini akan jadi foto profil & tampil di Papan Peringkat!
                    </span>
                    <button
                      type="button"
                      onClick={handleRandomizeStarterAvatar}
                      className="shrink-0 rounded-xl border border-sky-300 bg-white px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-50 whitespace-nowrap"
                    >
                      Acak Gaya
                    </button>
                  </div>
                </div>

                {/* Name Input + Starter 3D Avatar Designer */}
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
                      <span>Petualangan Kisi-Kisi Kelas 4</span>
                      <span aria-hidden="true">·</span>
                      <span>Avatar 3D Pribadi</span>
                      <span aria-hidden="true">·</span>
                      <span>Sesuai Jadwal ASAS</span>
                    </div>
                    <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
                      Masukkan Namamu & Kustom Avatar 3D-mu!
                    </h1>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      Buat profilmu dengan namamu dan atur gaya karakter 3D-mu sebagai foto profil bergerak, lalu kumpulkan koin untuk membuka topi, kacamata 3D, baju keren & bingkai eksklusif!
                    </p>
                  </div>

                  {/* Starter Customization Controls */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-600">Warna Karakter:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {SKIN_TONE_OPTIONS.map((tone) => {
                          const active = starterAvatar.skinTone === tone.id;
                          return (
                            <button
                              key={tone.id}
                              type="button"
                              onClick={() => {
                                sfx.playTap();
                                setStarterAvatar((prev) => ({ ...prev, skinTone: tone.id }));
                              }}
                              className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                                active
                                  ? 'border-sky-600 bg-white text-slate-900 ring-2 ring-sky-400/30'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
                                style={{ backgroundColor: tone.hex }}
                              />
                              <span>{tone.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(
                        [
                          { slot: 'hairOrHat', title: 'Gaya Rambut' },
                          { slot: 'face', title: 'Ekspresi Wajah' },
                          { slot: 'shirt', title: 'Warna Kaos' },
                          { slot: 'pants', title: 'Warna Celana' },
                          { slot: 'background', title: 'Latar Belakang Profil' },
                        ] as const
                      ).map((group) => (
                        <div
                          key={group.slot}
                          className={`space-y-1 ${group.slot === 'background' ? 'sm:col-span-2' : ''}`}
                        >
                          <div className="text-xs font-bold text-slate-600">{group.title}:</div>
                          <div className="flex flex-wrap gap-1.5">
                            {FREE_AVATAR_OPTIONS[group.slot].map((opt) => {
                              const active = starterAvatar[group.slot] === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => {
                                    sfx.playTap();
                                    setStarterAvatar((prev) => ({
                                      ...prev,
                                      [group.slot]: opt.value,
                                    }));
                                  }}
                                  className={`min-h-[32px] rounded-xl border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                                    active
                                      ? 'border-sky-600 bg-sky-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.hex && (
                                    <span
                                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                                      style={{ backgroundColor: opt.hex }}
                                    />
                                  )}
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Name Form */}
                  <form onSubmit={handleRegisterOrLogin} className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => {
                          setNameInput(e.target.value);
                          if (pendingConfirmPreview) setPendingConfirmPreview(null);
                        }}
                        placeholder="Ketik nama kamu di sini..."
                        className="flex-1 min-h-[52px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={registering}
                        className="min-h-[52px] rounded-2xl bg-sky-600 px-6 py-3 font-display text-base font-bold text-white hover:bg-sky-500 transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        <UserPlus className="h-5 w-5" />
                        <span>{registering ? 'Memeriksa...' : 'Masuk / Buat Profil'}</span>
                      </button>
                    </div>
                    {nameError && <p className="text-xs font-bold text-rose-600">{nameError}</p>}
                  </form>

                  {pendingConfirmPreview && (
                    <div className="rounded-2xl border-2 border-sky-400 bg-sky-50/90 p-4 space-y-3 animate-badge-pop">
                      <div className="flex items-center gap-3.5">
                        <RobloxAvatarSnapshot
                          config={resolveStudentAvatar3d({
                            name: pendingConfirmPreview.name,
                            avatar3d: pendingConfirmPreview.avatar3d,
                          })}
                          frame={pendingConfirmPreview.equippedFrame}
                          size="md"
                          level={pendingConfirmPreview.level}
                          alt={pendingConfirmPreview.name}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-sky-800">
                            Akun Username Ditemukan di Data Kelas!
                          </div>
                          <div className="font-display text-lg font-bold text-slate-900 truncate">
                            Lanjutkan Progres {pendingConfirmPreview.name}?
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-slate-700 tabular-nums">
                            <span className="text-sky-700">
                              Lv.{pendingConfirmPreview.level} · {pendingConfirmPreview.levelTitle}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{pendingConfirmPreview.totalXp.toLocaleString('id-ID')} XP</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700">{pendingConfirmPreview.coins} Koin</span>
                            <span aria-hidden="true">·</span>
                            <span>{pendingConfirmPreview.sessionsCount} Sesi</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={registering}
                          onClick={handleConfirmResumeExisting}
                          className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2 font-display text-sm font-bold text-white hover:bg-emerald-500 transition inline-flex items-center gap-1.5"
                        >
                          <Check className="h-4 w-4" />
                          <span>{registering ? 'Menyinkronkan...' : 'Ya, Ini Aku & Lanjutkan!'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingConfirmPreview(null);
                            setPendingConfirmName('');
                          }}
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Bukan, Ganti Nama Lain
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    <Lock className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      Setelah profil dibuat atau dilanjutkan, username kamu akan <strong className="text-slate-800">otomatis tersinkron</strong> lintas perangkat/domain dan terkunci aman agar tidak dipakai anak lain.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <StudentPersonalProfile
              student={selectedStudent}
              studentResults={studentOnlyResults}
              completedSubjects={completedSubjects}
              parentConfig={parentConfig}
              nextReadySubject={nextReadySubject}
              displayCoins={displayCoins}
              coinGainDelta={coinGainDelta}
              currentRankEntry={currentStudentRankEntry}
              onShareRank={(entry) => setShareRankEntry(entry)}
              onEquipEmote={handleEquipProfileEmote}
              onStartSubject={handleAttemptSubject}
              onOpenShop={openShopAt}
            />
          )}

          {celebrationBanner && (
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-slate-900">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                <span>{celebrationBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setCelebrationBanner(null)}
                className="self-start sm:self-center text-xs font-bold text-slate-600 hover:text-slate-900 underline"
              >
                Tutup
              </button>
            </div>
          )}

          {lockedNotice && (
            <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950">
              {lockedNotice}
            </div>
          )}
        </section>

        {/* ==================== EVENT SPESIAL MINGGU BERKAH KOIN & DISKON LEVEL ==================== */}
        <SundayEventBanner
          student={selectedStudent}
          studentResults={studentOnlyResults}
          onOpenEvent={() => {
            if (onStartSundayEvent) {
              onStartSundayEvent();
            }
          }}
          onOpenShop={() => openShopAt('hat_glasses')}
        />

        {/* ==================== JADWAL UJIAN HARIAN & PREREQUISITE MAP ==================== */}
        <section id="jadwal-ujian" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
                <CalendarDays className="h-4 w-4" />
                <span>Jadwal Resmi ASAS Kelas 4 · Hari ini {formatShortIndoDate(todayIso)}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Peta Misi Sesuai Jadwal Ujian Harian
              </h2>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                {enforceSchedule
                  ? 'Mapel ujian hari ini dan besok sudah disiapkan. Selesaikan mapel jadwal sebelumnya terlebih dahulu untuk membuka ujian hari berikutnya!'
                  : 'Seluruh 14 mata pelajaran saat ini sedang terbuka bebas untuk latihan.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setShowWalkthrough(true);
              }}
              className="min-h-[42px] rounded-xl border border-sky-200 bg-white px-4 py-2 font-display text-xs sm:text-sm font-bold text-sky-700 hover:bg-sky-50 inline-flex items-center gap-1.5 shrink-0 transition"
            >
              <Compass className="h-4 w-4 text-sky-600" />
              <span>Tur Panduan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EXAM_SCHEDULE.map((day) => {
              const isTodayExam = day.examDate === todayIso;
              const isTomorrowExam = day.unlockDate === todayIso && day.examDate !== todayIso;
              const allDoneInDay = day.subjects.every((sid) => completedSubjects.has(sid));
              const isDateOpen = !enforceSchedule || todayIso >= day.unlockDate;

              return (
                <div
                  key={day.examDate}
                  className={`rounded-3xl border p-5 space-y-3.5 transition ${
                    isTodayExam
                      ? 'border-sky-400 bg-white ring-2 ring-sky-500/20 shadow-sm'
                      : isTomorrowExam
                        ? 'border-amber-300 bg-white shadow-sm'
                        : allDoneInDay
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="font-mono text-slate-500">Hari {day.dayIndex + 1}</span>
                        {isTodayExam && (
                          <span className="text-sky-700">· Jadwal Ujian Hari Ini</span>
                        )}
                        {isTomorrowExam && (
                          <span className="text-amber-700">· Ujian Besok (Sudah Terbuka H-1)</span>
                        )}
                        {!isDateOpen && (
                          <span className="text-slate-500">
                            · Terbuka mulai {formatShortIndoDate(day.unlockDate)}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                        {day.dayLabel}
                      </h3>
                    </div>

                    {allDoneInDay && selectedStudent && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Selesai</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {day.subjects.map((sid) => {
                      const subj = getSubjectById(sid);
                      const status = scheduleStatusMap.get(sid);
                      if (!subj || !status) return null;

                      const best = studentBestBySubject.get(sid);
                      const missingNames = status.missingPrereqs
                        .slice(0, 2)
                        .map((id) => getSubjectById(id)?.shortTitle || id);

                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => handleAttemptSubject(sid)}
                          className={`w-full min-h-[56px] rounded-2xl border p-3.5 text-left flex items-center justify-between gap-3 transition ${
                            status.isCompleted
                              ? 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50'
                              : status.isUnlocked
                                ? 'border-slate-200 bg-slate-50/80 hover:border-sky-400 hover:bg-sky-50/60'
                                : 'border-slate-200 bg-slate-100/70 opacity-80'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-display text-base font-bold text-slate-900 truncate">
                              {subj.shortTitle}
                            </div>
                            <div className="text-xs text-slate-600 truncate">
                              {status.isCompleted && best
                                ? `Sudah dikerjakan · Terbaik ${best.score}/100`
                                : status.statusKind === 'ready'
                                  ? `${subj.questions.length} soal · Siap dikerjakan`
                                  : status.statusKind === 'prereq_locked'
                                    ? `Selesaikan dulu: ${missingNames.join(', ')}${status.missingPrereqs.length > 2 ? '...' : ''}`
                                    : `Terbuka ${formatShortIndoDate(day.unlockDate)} (H-1 ujian)`}
                            </div>
                          </div>

                          <div className="shrink-0">
                            {status.isCompleted ? (
                              <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                                <Check className="h-3.5 w-3.5" />
                                <span>Ulangi</span>
                              </span>
                            ) : status.isUnlocked ? (
                              <span
                                className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl ${subj.accentBgClass} px-3.5 py-1.5 text-xs font-bold text-white`}
                              >
                                <span>Main</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            ) : (
                              <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600">
                                <Lock className="h-3.5 w-3.5" />
                                <span>Terkunci</span>
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================== 14 SUBJECT CARDS (CHILD VIEW - NO SHARE LINKS) ==================== */}
        <section id="daftar-mapel" className="space-y-6 scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Semua {SUBJECTS.length} Mata Pelajaran
              </h2>
              <p className="mt-1 text-sm sm:text-base text-slate-600">
                Ketuk mata pelajaran yang sudah terbuka untuk mulai menaklukkan Pos 1 sampai Bos Akhir dan cek papan peringkat!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/75 rounded-xl w-fit shrink-0">
              <button
                type="button"
                onClick={() => setCategoryFilter('semua')}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
                  categoryFilter === 'semua'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({SUBJECTS.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('umum')}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
                  categoryFilter === 'umum'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mapel Umum ({umumCount})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('pai-mulok')}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
                  categoryFilter === 'pai-mulok'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PAI & Mulok ({paiMulokCount})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleSubjects.map((subj) => {
              const status = scheduleStatusMap.get(subj.id)!;
              const best = studentBestBySubject.get(subj.id);

              return (
                <article
                  key={subj.id}
                  className={`flex flex-col overflow-hidden rounded-3xl border bg-white shadow-sm transition ${
                    status.isUnlocked ? 'border-slate-200' : 'border-slate-200 opacity-85'
                  }`}
                >
                  <div className={`${subj.softBgClass} border-b border-slate-200 p-3 relative`}>
                    <img
                      src={subj.bannerImage}
                      alt={subj.title}
                      referrerPolicy="no-referrer"
                      className={`aspect-[4/3] w-full rounded-2xl object-cover ${
                        status.isUnlocked ? '' : 'grayscale-[40%]'
                      }`}
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5 gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <span>Jadwal: {status.scheduleDay.shortDateLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{subj.questions.length} Soal</span>
                        {best && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-bold text-emerald-700 tabular-nums">
                              Skormu: {best.score}/100
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                        {subj.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        {subj.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAttemptSubject(subj.id)}
                      className={`w-full min-h-[46px] rounded-2xl px-4 py-2.5 font-display text-sm font-bold flex items-center justify-center gap-2 transition ${
                        status.isUnlocked
                          ? `${subj.accentBgClass} text-white hover:brightness-105`
                          : 'border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {status.isUnlocked ? (
                        <>
                          <Play className="h-4 w-4 fill-white shrink-0" />
                          <span>{status.isCompleted ? 'Mainkan Lagi & Peringkat' : 'Mulai Petualangan'}</span>
                        </>
                      ) : status.statusKind === 'prereq_locked' ? (
                        <>
                          <Lock className="h-4 w-4 shrink-0" />
                          <span className="truncate">Selesaikan Jadwal Sebelumnya</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4 shrink-0" />
                          <span>Terbuka {formatShortIndoDate(status.scheduleDay.unlockDate)}</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ==================== PER-STUDENT ACHIEVEMENT MEDALS ==================== */}
        <section id="koleksi-lencana" className="scroll-mt-20 space-y-3">
          {selectedStudent ? (
            <AchievementBadges
              results={studentOnlyResults}
              targetScore={parentConfig.targetScore}
              student={selectedStudent}
            />
          ) : (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-2">
              <Award className="mx-auto h-9 w-9 text-amber-500" />
              <h2 className="font-display text-xl font-bold text-slate-900">
                Koleksi Badge Mapel & Medali Prestasi Pribadi
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Masukkan namamu & buat Avatar 3D di atas agar kamu bisa mengoleksi badge setiap mata pelajaran dan medali prestasimu sendiri!
              </p>
            </div>
          )}
        </section>

        {/* ==================== LEADERBOARD EXPLORER (COMBINED + PER SUBJECT DROPDOWN) ==================== */}
        <div id="papan-peringkat" className="scroll-mt-20">
          <SubjectLeaderboard
            defaultFilter="all"
            results={results}
            students={students}
            currentStudentName={selectedStudent?.name || ''}
            compact
          />
        </div>
      </main>

      {showShopModal && selectedStudent && (
        <CoinShopModal
          student={selectedStudent}
          results={results}
          initialTab={shopInitialTab}
          studentLockToken={studentLockToken}
          onClose={() => setShowShopModal(false)}
          onStudentUpdated={onStudentUpdated}
        />
      )}

      {shareRankEntry && (
        <RankShare3DModal
          isOpen={Boolean(shareRankEntry)}
          entry={shareRankEntry}
          results={results}
          student={selectedStudent}
          targetScore={parentConfig.targetScore}
          subjectLabel="Peringkat Gabungan Semua Mapel"
          onClose={() => setShareRankEntry(null)}
        />
      )}

      <StudentWalkthrough
        isOpen={showWalkthrough}
        isRegistered={Boolean(selectedStudent)}
        onClose={handleCloseWalkthrough}
        onOpenShop={() => openShopAt('hat_glasses')}
      />
    </div>
  );
}
