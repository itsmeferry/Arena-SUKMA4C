import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookCheck,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudOff,
  Coins,
  Flag,
  Flame,
  Gift,
  GraduationCap,
  Heart,
  HelpCircle,
  Home,
  Lightbulb,
  Lock,
  MapPin,
  Moon,
  Palette,
  Percent,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Sword,
  Target,
  TrendingUp,
  Trophy,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  getStudentCompletedSubjects,
  getStudentResults,
  getSubjectScheduleStatus,
} from '../data/examSchedule';
import {
  FRIDAY_MISSION_ID,
  FRIDAY_MISSION_MIN_PASS_SCORE,
  getFridayDropStatus,
} from '../data/fridayDrop';
import {
  DEFAULT_AVATAR_3D,
  FRAME_STYLES,
  FREE_AVATAR_OPTIONS,
  SKIN_TONE_OPTIONS,
  hasEquippedSukmaItem,
  isDarkThemedFrame,
  isFemaleAvatarConfig,
  resolveStudentAvatar3d,
  stripSkinToneGender,
  withSkinToneGender,
} from '../data/shopCatalog';
import {
  MASCOT_OWL_IMAGE,
  SMP8_MODULES,
  SUBJECTS,
  getSubjectById,
  isSmpGrade,
} from '../data/subjects';
import {
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_MAX_COINS,
  SUNDAY_EVENT_MAX_QUESTIONS,
  SUNDAY_EVENT_MAX_STAGES,
  SUNDAY_EVENT_MIN_SUBJECT_BADGES,
  formatCountdownWib,
  getDiscountTierForLevel,
  getStudentSundayEventEarnedCoins,
  getSundayEventEligibility,
  getSundayEventStatus,
  getSundayStageBlueprint,
  isSundayAllStagesCleared,
} from '../data/sundayEvent';
import type { CmsStore, ExamMode, KakKikoTutorResponse } from '../types/platform';
import type {
  AddStudentResult,
  AnySubjectConfig,
  Avatar3DConfig,
  LevelId,
  LevelStage,
  ParentConfig,
  QuizQuestion,
  QuizResultRecord,
  StudentProfile,
  SubjectConfig,
  SubjectId,
} from '../types/quiz';
import { evaluateAchievements, type AchievementBadge } from '../utils/achievements';
import { apiFetch } from '../utils/apiBase';
import {
  fireNewBadgeConfetti,
  firePassConfetti,
  firePerfectScoreConfetti,
  getNewEarnedAchievementBadges,
} from '../utils/celebration';
import { isDeveloperStudent } from '../utils/developer';
import { areSetsEqual, isIsianCorrect } from '../utils/grading';
import { buildSubjectLevelMap, isLevelUnlocked } from '../utils/levelMap';
import {
  checkXpEligibilityForAttempt,
  computeFairSubjectXpSummary,
  getLevelInfo,
} from '../utils/leveling';
import {
  clearQuizDraft,
  loadQuizDraft,
  saveQuizDraft,
  syncSingleQuizResult,
  type ExamAnswerDraft,
  type QuizSessionDraft,
} from '../utils/pendingSyncQueue';
import { sfx } from '../utils/sound';
import { useQuizEngine } from '../hooks/useQuizEngine';
import { CoinShopModal } from './CoinShopModal';
import { InteractiveVideoExplanationModal } from './InteractiveVideoExplanationModal';
import { FrameMiniEmblem, KakKikoAvatar } from './KakKikoAvatar';
import { RankShare3DModal } from './RankShare3DModal';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { SubjectLeaderboard } from './SubjectLeaderboard';
import { SukmaLogoBadge } from './SukmaLogoBadge';
import { VisualAidDiagram } from './VisualAidDiagram';

interface QuizSessionProps {
  subject: AnySubjectConfig;
  isSundayEvent?: boolean;
  isFridayMission?: boolean;
  customStages?: LevelStage[];
  initialExamMode?: ExamMode;
  lockBackNavigation?: boolean;
  cmsQuestions?: QuizQuestion[];
  cmsStore?: CmsStore | null;
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  studentLockToken?: string | null;
  guestMode?: boolean;
  onGuestQuizComplete?: (info: { score: number; coinsEarned: number }) => void;
  onRequestSaveGuestProfile?: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
    options?: { recoveryPin?: string; initialRecoveryPin?: string },
  ) => Promise<AddStudentResult>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onGoHome: (hash?: string) => void;
  onSwitchSubject?: (subjectId: SubjectId) => void;
  onOpenAcademyTopic?: (subjectId: SubjectId, weakTopic?: string) => void;
  onResultSaved: (record: QuizResultRecord, updatedStudent?: StudentProfile) => void;
}

type Stage = 'START' | 'PLAYING' | 'OUT_OF_HEARTS' | 'FINISHED';

interface TopicStat {
  correct: number;
  total: number;
}

const PAIR_BADGE_STYLES = [
  'bg-sky-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-violet-600 text-white',
  'bg-rose-600 text-white',
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface ExamReviewEntry {
  question: QuizQuestion;
  userSummary: string;
  correctSummary: string;
  isCorrect: boolean;
  earned: number;
  possible: number;
}

function getQuestionCorrectSummary(q: QuizQuestion): string {
  if (q.type === 'pilihan_ganda' && q.options) {
    const found = q.options.find((o) => o.id === q.correctOptionId);
    return found ? `${found.id}. ${found.text}` : q.correctOptionId || '';
  }
  if (q.type === 'pilihan_ganda_kompleks' && q.options) {
    const ids = q.correctOptionIds || [];
    return q.options
      .filter((o) => ids.includes(o.id))
      .map((o) => `${o.id}. ${o.text}`)
      .join(' · ');
  }
  if (q.type === 'benar_salah') {
    return q.correctBoolean ? 'BENAR (B)' : 'SALAH (S)';
  }
  if (q.type === 'menjodohkan' && q.pairs) {
    return q.pairs.map((p, idx) => `(${idx + 1}) ${p.right}`).join(' · ');
  }
  if (q.type === 'isian' && q.acceptedAnswers) {
    return q.acceptedAnswers[0] || '';
  }
  if (q.type === 'uraian_panduan') {
    return q.sampleAnswer || '';
  }
  return '';
}

function isDraftQuestionAnswered(q: QuizQuestion, draft?: ExamAnswerDraft): boolean {
  if (!draft) return false;
  if (q.type === 'pilihan_ganda') return Boolean(draft.selectedSingle);
  if (q.type === 'pilihan_ganda_kompleks') return (draft.selectedMulti?.length || 0) > 0;
  if (q.type === 'benar_salah') return typeof draft.selectedBool === 'boolean';
  if (q.type === 'menjodohkan') {
    return Object.keys(draft.matchedPairs || {}).length >= (q.pairs?.length || 1);
  }
  if (q.type === 'isian') return Boolean(draft.isianText?.trim());
  if (q.type === 'uraian_panduan') return Boolean(draft.uraianText?.trim());
  return false;
}

export function QuizSession({
  subject,
  isSundayEvent = false,
  isFridayMission = false,
  customStages,
  initialExamMode,
  lockBackNavigation = false,
  cmsQuestions,
  cmsStore,
  parentConfig,
  results,
  students,
  selectedStudent,
  studentLockToken,
  guestMode = false,
  onGuestQuizComplete,
  onRequestSaveGuestProfile,
  isDarkMode = false,
  onToggleDarkMode,
  onAddStudent,
  onStudentUpdated,
  onGoHome,
  onSwitchSubject,
  onOpenAcademyTopic,
  onResultSaved,
}: QuizSessionProps) {
  const effectiveIsFridayMission = isFridayMission || subject.id === FRIDAY_MISSION_ID;
  const effectiveIsSundayEvent = isSundayEvent || subject.id === SUNDAY_EVENT_ID;
  const isDeveloper = useMemo(() => isDeveloperStudent(selectedStudent), [selectedStudent]);
  const isSmpModule = subject.id.startsWith('smp8-');
  const isSmp = useMemo(
    () => isSmpGrade(subject.gradeId) || isSmpGrade(selectedStudent?.gradeId),
    [subject.gradeId, selectedStudent?.gradeId],
  );

  const [sundayClockMs, setSundayClockMs] = useState(() => Date.now());

  useEffect(() => {
    if (!effectiveIsSundayEvent && !effectiveIsFridayMission) return;
    const timer = window.setInterval(() => {
      setSundayClockMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [effectiveIsSundayEvent, effectiveIsFridayMission]);

  const sundayStatus = useMemo(
    () => getSundayEventStatus(new Date(sundayClockMs)),
    [sundayClockMs],
  );
  const fridayStatus = useMemo(
    () => getFridayDropStatus(new Date(sundayClockMs)),
    [sundayClockMs],
  );

  const levelStages = useMemo(
    () =>
      (effectiveIsSundayEvent || effectiveIsFridayMission) &&
      customStages &&
      customStages.length > 0
        ? customStages
        : buildSubjectLevelMap(subject as SubjectConfig),
    [effectiveIsSundayEvent, effectiveIsFridayMission, customStages, subject],
  );
  const clearedForSubject = useMemo(
    () => selectedStudent?.clearedLevels?.[subject.id] || [],
    [selectedStudent, subject.id],
  );
  const studentOnlyResults = useMemo(
    () => getStudentResults(selectedStudent?.name, selectedStudent?.id, results),
    [selectedStudent, results],
  );
  const completedSubjects = useMemo(
    () => getStudentCompletedSubjects(selectedStudent?.name, selectedStudent?.id, results),
    [selectedStudent, results],
  );

  const smpPrereqMissing = useMemo(() => {
    if (!isSmpModule) return [] as SubjectConfig[];
    const modIdx = SMP8_MODULES.findIndex((m) => m.id === subject.id);
    if (modIdx <= 0) return [];
    const missing: SubjectConfig[] = [];
    for (let i = 0; i < modIdx; i++) {
      const prevMod = SMP8_MODULES[i];
      const clearedArr = selectedStudent?.clearedLevels?.[prevMod.id] || [];
      const passed =
        clearedArr.length > 0 ||
        studentOnlyResults.some((r) => r.subjectId === prevMod.id && r.score >= 60);
      if (!passed) {
        missing.push(prevMod);
      }
    }
    return missing;
  }, [isSmpModule, subject.id, selectedStudent, studentOnlyResults]);

  const scheduleStatus = useMemo(() => {
    if (effectiveIsSundayEvent) {
      return {
        subjectId: 'matematika' as SubjectId,
        scheduleDay: {
          dayIndex: -1,
          examDate: sundayStatus.eventDateIso,
          unlockDate: sundayStatus.eventDateIso,
          dayLabel: 'Minggu Spesial · 06:00–17:00 WIB',
          shortDateLabel: 'Minggu',
          subjects: [],
        },
        isDateUnlocked: true,
        isDateReached: isDeveloper || sundayStatus.isActive,
        isCompleted: false,
        missingPrereqs: [] as SubjectId[],
        isUnlocked: isDeveloper || sundayStatus.isActive,
        statusKind: (isDeveloper || sundayStatus.isActive ? 'ready' : 'date_locked') as
          | 'completed'
          | 'ready'
          | 'prereq_locked'
          | 'date_locked',
      };
    }
    if (effectiveIsFridayMission) {
      return {
        subjectId: 'matematika' as SubjectId,
        scheduleDay: {
          dayIndex: -1,
          examDate: fridayStatus.fridayDateIso,
          unlockDate: fridayStatus.fridayDateIso,
          dayLabel: 'Event Mingguan Jum’at · 00:00–23:59 WIB',
          shortDateLabel: 'Jum’at',
          subjects: [],
        },
        isDateUnlocked: true,
        isDateReached: isDeveloper || fridayStatus.isActive,
        isCompleted: false,
        missingPrereqs: [] as SubjectId[],
        isUnlocked: isDeveloper || fridayStatus.isActive,
        statusKind: (isDeveloper || fridayStatus.isActive ? 'ready' : 'date_locked') as
          | 'completed'
          | 'ready'
          | 'prereq_locked'
          | 'date_locked',
      };
    }
    if (isSmpModule) {
      const unlocked = isDeveloper || smpPrereqMissing.length === 0;
      return {
        subjectId: subject.id as SubjectId,
        scheduleDay: {
          dayIndex: Math.max(0, SMP8_MODULES.findIndex((m) => m.id === subject.id)),
          examDate: '2026-11-30',
          unlockDate: '2026-11-30',
          dayLabel: 'Jalur Berurutan OSN IPA SMP Kelas 8',
          shortDateLabel: 'OSN IPA SMP',
          subjects: SMP8_MODULES.map((m) => m.id),
        },
        isDateUnlocked: true,
        isDateReached: true,
        isCompleted: completedSubjects.has(subject.id as SubjectId),
        missingPrereqs: isDeveloper ? ([] as SubjectId[]) : smpPrereqMissing.map((m) => m.id),
        isUnlocked: unlocked,
        statusKind: (unlocked ? 'ready' : 'prereq_locked') as
          | 'completed'
          | 'ready'
          | 'prereq_locked'
          | 'date_locked',
      };
    }
    if (subject.gradeId && subject.gradeId !== 'sd-4' && !isSmpModule) {
      return {
        subjectId: subject.id as SubjectId,
        scheduleDay: {
          dayIndex: 0,
          examDate: new Date().toISOString().slice(0, 10),
          unlockDate: new Date().toISOString().slice(0, 10),
          dayLabel: `Latihan Terbuka · ${subject.gradeId.toUpperCase()}`,
          shortDateLabel: 'Terbuka',
          subjects: [subject.id as SubjectId],
        },
        isDateUnlocked: true,
        isDateReached: true,
        isCompleted: completedSubjects.has(subject.id as SubjectId),
        missingPrereqs: [] as SubjectId[],
        isUnlocked: true,
        statusKind: (completedSubjects.has(subject.id as SubjectId) ? 'completed' : 'ready') as
          | 'completed'
          | 'ready'
          | 'prereq_locked'
          | 'date_locked',
      };
    }
    const sdStatus = getSubjectScheduleStatus(
      subject.id as SubjectId,
      completedSubjects,
      !isDeveloper && parentConfig.enforceSchedule !== false,
    );
    if (isDeveloper) {
      return { ...sdStatus, isUnlocked: true, missingPrereqs: [] as SubjectId[], statusKind: 'ready' as const };
    }
    return sdStatus;
  }, [
    effectiveIsSundayEvent,
    effectiveIsFridayMission,
    isSmpModule,
    isDeveloper,
    subject.id,
    subject.gradeId,
    sundayStatus,
    fridayStatus,
    smpPrereqMissing,
    completedSubjects,
    parentConfig.enforceSchedule,
  ]);

  const configuredSundayMaxCoins = useMemo(() => {
    const raw = cmsStore?.gameSettings?.sundayMaxCoins;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return Math.max(500, Math.min(20000, Math.round(raw)));
    }
    return SUNDAY_EVENT_MAX_COINS;
  }, [cmsStore?.gameSettings?.sundayMaxCoins]);

  const sundayEarnedCoins = useMemo(
    () =>
      getStudentSundayEventEarnedCoins(
        studentOnlyResults,
        sundayStatus.eventDateIso,
        configuredSundayMaxCoins,
      ),
    [studentOnlyResults, sundayStatus.eventDateIso, configuredSundayMaxCoins],
  );
  const sundayRemainingCoins = Math.max(0, configuredSundayMaxCoins - sundayEarnedCoins);
  const studentEarnedBadges = useMemo(
    () =>
      selectedStudent
        ? evaluateAchievements(studentOnlyResults, parentConfig.targetScore, selectedStudent).filter((b) => b.earned)
        : [],
    [selectedStudent, studentOnlyResults, parentConfig.targetScore],
  );

  const completedMainBadgeCount = useMemo(() => {
    const set = new Set<string>();
    completedSubjects.forEach((sid) => {
      if ((sid as string) !== SUNDAY_EVENT_ID && (sid as string) !== FRIDAY_MISSION_ID) {
        set.add(sid);
      }
    });
    if (selectedStudent?.clearedLevels) {
      for (const [sid, arr] of Object.entries(selectedStudent.clearedLevels)) {
        if (
          sid !== SUNDAY_EVENT_ID &&
          sid !== FRIDAY_MISSION_ID &&
          Array.isArray(arr) &&
          arr.length > 0
        ) {
          set.add(sid);
        }
      }
    }
    return set.size;
  }, [completedSubjects, selectedStudent]);

  const sundayBadgeEligibility = useMemo(
    () => getSundayEventEligibility(completedMainBadgeCount, SUNDAY_EVENT_MIN_SUBJECT_BADGES),
    [completedMainBadgeCount],
  );
  const isSundayGateLocked =
    effectiveIsSundayEvent &&
    !isDeveloper &&
    (!scheduleStatus.isUnlocked || !sundayBadgeEligibility.eligible);

  const recommendedLevelId = useMemo<LevelId>(() => {
    if (effectiveIsFridayMission) {
      return levelStages[0]?.id || 'komplit';
    }
    for (const st of levelStages) {
      if (
        (isDeveloper || isLevelUnlocked(st.id, clearedForSubject, effectiveIsSundayEvent)) &&
        !clearedForSubject.includes(st.id)
      ) {
        return st.id;
      }
    }
    if (effectiveIsSundayEvent) {
      return clearedForSubject.includes('pos-4') ? 'boss' : 'pos-1';
    }
    return clearedForSubject.includes('pos-3') ? 'boss' : 'pos-1';
  }, [effectiveIsFridayMission, levelStages, clearedForSubject, effectiveIsSundayEvent, isDeveloper]);

  const [stage, setStage] = useState<Stage>('START');
  const [examMode, setExamMode] = useState<ExamMode>(initialExamMode || 'challenge');
  const [selectedLevelId, setSelectedLevelId] = useState<LevelId>(() => {
    if (effectiveIsFridayMission) return levelStages[0]?.id || 'komplit';
    if (!effectiveIsSundayEvent && initialExamMode === 'practice') return 'komplit';
    if (
      !effectiveIsSundayEvent &&
      initialExamMode === 'boss' &&
      (isDeveloper || clearedForSubject.includes('pos-3'))
    ) {
      return 'boss';
    }
    return recommendedLevelId;
  });
  const [examSecondsLeft, setExamSecondsLeft] = useState<number>(0);
  const [showKisiPreview, setShowKisiPreview] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [nameWarning, setNameWarning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineAvatar, setInlineAvatar] = useState<Avatar3DConfig>({ ...DEFAULT_AVATAR_3D });
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [inlineResumePin, setInlineResumePin] = useState('');
  const [pendingInlineConfirm, setPendingInlineConfirm] = useState<{
    name: string;
    preview: NonNullable<AddStudentResult['existingPreview']>;
    pinRequired?: boolean;
    recoveryRequired?: boolean;
  } | null>(null);
  const [sessionLevelTransition, setSessionLevelTransition] = useState<{
    before: number;
    after: number;
    title: string;
    badgeName: string;
  } | null>(null);

  const fairXpSummary = useMemo(
    () => computeFairSubjectXpSummary(studentOnlyResults),
    [studentOnlyResults],
  );
  const studentFairXp = selectedStudent
    ? studentOnlyResults.length > 0
      ? fairXpSummary.totalFairXp
      : selectedStudent.totalXp || 0
    : 0;
  const studentLevelInfo = useMemo(
    () => getLevelInfo(studentFairXp, selectedStudent?.gradeId || subject.gradeId),
    [studentFairXp, selectedStudent?.gradeId, subject.gradeId],
  );
  const sundayDiscountTier = useMemo(
    () => getDiscountTierForLevel(studentLevelInfo.level),
    [studentLevelInfo.level],
  );

  // Sync recommended level when switching child roster if current choice is locked
  useEffect(() => {
    if (!isDeveloper && !isLevelUnlocked(selectedLevelId, clearedForSubject, effectiveIsSundayEvent)) {
      setSelectedLevelId(recommendedLevelId);
    }
  }, [clearedForSubject, recommendedLevelId, selectedLevelId, effectiveIsSundayEvent, isDeveloper]);

  const [selectedPracticeTopic, setSelectedPracticeTopic] = useState<string>('ALL');
  const [practiceRevealTiming, setPracticeRevealTiming] = useState<'immediate' | 'end'>('immediate');
  const [examDraftAnswers, setExamDraftAnswers] = useState<Record<string, ExamAnswerDraft>>({});
  const examDraftAnswersRef = useRef<Record<string, ExamAnswerDraft>>({});
  examDraftAnswersRef.current = examDraftAnswers;
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<string[]>([]);
  const [showExamSubmitModal, setShowExamSubmitModal] = useState(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);
  const [resumableDraft, setResumableDraft] = useState<QuizSessionDraft | null>(null);
  const [examReviewItems, setExamReviewItems] = useState<ExamReviewEntry[]>([]);
  const [showPostExamReview, setShowPostExamReview] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'confirmed' | 'pending_local' | 'rejected'
  >('idle');
  const lastNewlyUnlockedTitlesRef = useRef<string[]>([]);

  const activeCmsExam = useMemo(() => {
    if (effectiveIsSundayEvent || effectiveIsFridayMission || !cmsStore?.examSchedules) return null;
    const gradeKey = selectedStudent?.gradeId || subject.gradeId || 'sd-4';
    const nowMs = Date.now();
    return (
      cmsStore.examSchedules.find((e) => {
        if (e.status !== 'published' || e.subjectId !== subject.id || e.mode !== 'exam') return false;
        if (e.gradeId && e.gradeId !== gradeKey) return false;
        if (e.startsAtWib) {
          const startIso = /[zZ]|[+-]\d{2}:\d{2}$/.test(e.startsAtWib)
            ? e.startsAtWib
            : `${e.startsAtWib}:00+07:00`;
          const startMs = Date.parse(startIso);
          if (!Number.isNaN(startMs) && nowMs < startMs) return false;
        }
        if (e.endsAtWib) {
          const endIso = /[zZ]|[+-]\d{2}:\d{2}$/.test(e.endsAtWib)
            ? e.endsAtWib
            : `${e.endsAtWib}:00+07:00`;
          const endMs = Date.parse(endIso);
          if (!Number.isNaN(endMs) && nowMs > endMs) return false;
        }
        return true;
      }) || null
    );
  }, [cmsStore, effectiveIsSundayEvent, effectiveIsFridayMission, selectedStudent?.gradeId, subject.id, subject.gradeId]);

  const cmsExamAttemptsUsed = useMemo(() => {
    if (!activeCmsExam) return 0;
    const targetTitle = activeCmsExam.title.trim().toLowerCase();
    return studentOnlyResults.filter(
      (r) =>
        r.subjectId === subject.id &&
        (r.levelTitle || '').trim().toLowerCase().includes(targetTitle),
    ).length;
  }, [activeCmsExam, studentOnlyResults, subject.id]);

  const isCmsExamAttemptCapped = Boolean(
    !isDeveloper &&
      examMode === 'exam' &&
      activeCmsExam &&
      typeof activeCmsExam.maxAttempts === 'number' &&
      activeCmsExam.maxAttempts > 0 &&
      cmsExamAttemptsUsed >= activeCmsExam.maxAttempts,
  );

  const mergedSubjectQuestions = useMemo(
    () =>
      !effectiveIsSundayEvent &&
      !effectiveIsFridayMission &&
      cmsQuestions &&
      cmsQuestions.length > 0
        ? [...subject.questions, ...cmsQuestions]
        : subject.questions,
    [effectiveIsSundayEvent, effectiveIsFridayMission, cmsQuestions, subject.questions],
  );

  const practiceTopics = useMemo(
    () => Array.from(new Set(mergedSubjectQuestions.map((q) => q.topic).filter(Boolean))),
    [mergedSubjectQuestions],
  );

  const activeStageMeta = useMemo(
    () => levelStages.find((l) => l.id === selectedLevelId) || null,
    [levelStages, selectedLevelId],
  );

  const activeMode: 'inti' | 'lengkap' =
    selectedLevelId === 'komplit' || selectedLevelId === 'boss' ? 'lengkap' : 'inti';

  const activeStageTitle = effectiveIsFridayMission
    ? activeStageMeta?.title || `Misi Mystery Drop Jum’at (${subject.questions.length} Soal)`
    : examMode === 'exam'
      ? activeCmsExam?.title || `Simulasi Ujian · ${activeStageMeta?.title || 'Paket Ujian'}`
      : selectedLevelId === 'komplit'
        ? selectedPracticeTopic !== 'ALL'
          ? `Latihan Topik · ${selectedPracticeTopic}`
          : `Paket Komplit (${mergedSubjectQuestions.length} Soal)`
        : activeStageMeta?.title || 'Pos 1 · Gerbang Kisi-Kisi';

  const hasHearts =
    effectiveIsFridayMission ||
    (examMode !== 'practice' && examMode !== 'exam' && selectedLevelId !== 'komplit');

  const activeSessionRevealDeferred =
    !effectiveIsSundayEvent &&
    !effectiveIsFridayMission &&
    (examMode === 'exam' || (examMode === 'practice' && practiceRevealTiming === 'end'));

  const xpEligibility = useMemo(() => {
    if (effectiveIsSundayEvent) {
      return {
        eligible: false,
        reason: 'subject_completed' as const,
        message:
          `Event Minggu khusus panen KOIN ekstra (maks. ${configuredSundayMaxCoins.toLocaleString('id-ID')} koin/anak) tanpa tambahan XP agar persaingan Level kelas tetap adil!`,
      };
    }
    if (effectiveIsFridayMission) {
      return {
        eligible: false,
        reason: 'subject_completed' as const,
        message:
          'Misi Mystery Drop Jum’at berhadiah item Langka / Eksklusif mingguan & koin bonus (0 XP agar ranking kelas tetap adil).',
      };
    }
    return selectedStudent
      ? checkXpEligibilityForAttempt(studentOnlyResults, subject.id, selectedLevelId)
      : { eligible: true, reason: 'ok' as const, message: '' };
  }, [
    effectiveIsSundayEvent,
    effectiveIsFridayMission,
    configuredSundayMaxCoins,
    selectedStudent,
    studentOnlyResults,
    subject.id,
    selectedLevelId,
  ]);

  // Active gameplay state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctPoints, setCorrectPoints] = useState(0);
  const [totalPossiblePoints, setTotalPossiblePoints] = useState(0);
  const [topicStats, setTopicStats] = useState<Record<string, TopicStat>>({});
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [durationSeconds, setDurationSeconds] = useState(0);

  // Power-ups (2 each per session; hidden in formal exam simulation)
  const [fiftyLeft, setFiftyLeft] = useState(2);
  const [hintLeft, setHintLeft] = useState(2);
  const [hiddenOptionIds, setHiddenOptionIds] = useState<string[]>([]);
  const [hintVisible, setHintVisible] = useState(false);
  const { socraticState, requestSocraticHint, resetSocraticHint } = useQuizEngine(
    selectedStudent?.gradeId || subject.gradeId,
  );

  // Per-question answer states
  const [selectedSingle, setSelectedSingle] = useState<string | null>(null);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [selectedBool, setSelectedBool] = useState<boolean | null>(null);
  const [isianText, setIsianText] = useState('');
  const [uraianText, setUraianText] = useState('');
  const [uraianRevealed, setUraianRevealed] = useState(false);

  // Menjodohkan state
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});

  // Feedback state
  const [answered, setAnswered] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [lostHeartThisTurn, setLostHeartThisTurn] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [lastSelectedSummary, setLastSelectedSummary] = useState('');

  // Result persistence & rank state
  const finishLockRef = useRef(false);
  const examTimerArmedRef = useRef(false);
  const batchGradeAndFinishRef = useRef<() => void>(() => {});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<QuizResultRecord | null>(null);
  const [achievedRank, setAchievedRank] = useState<number | null>(null);
  const [showRankShareModal, setShowRankShareModal] = useState(false);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<AchievementBadge[]>([]);
  const [sessionCelebration, setSessionCelebration] = useState<{
    newSubjectBadge: boolean;
    passedPos: boolean;
    isBossCleared: boolean;
    levelTitle: string;
  } | null>(null);
  const [aiMotivation, setAiMotivation] = useState<string | null>(null);
  const [aiMotivationLoading, setAiMotivationLoading] = useState(false);
  const [aiMotivationError, setAiMotivationError] = useState<string | null>(null);
  const [aiTutorState, setAiTutorState] = useState<{
    loading: boolean;
    error: string | null;
    data: KakKikoTutorResponse | null;
    warmupPicked: string | null;
  }>({ loading: false, error: null, data: null, warmupPicked: null });

  const isNavigationLocked = Boolean(lockBackNavigation && !isDeveloper && (!savedRecord || submitting));

  const activeQuestions: QuizQuestion[] = useMemo(() => {
    if (effectiveIsFridayMission) {
      return activeStageMeta?.questions || subject.questions;
    }
    if (!effectiveIsSundayEvent && examMode === 'practice' && selectedPracticeTopic !== 'ALL') {
      const topicFiltered = mergedSubjectQuestions.filter((q) => q.topic === selectedPracticeTopic);
      if (topicFiltered.length > 0) return topicFiltered;
    }
    if (!effectiveIsSundayEvent && examMode === 'exam' && activeCmsExam) {
      if (Array.isArray(activeCmsExam.questionIds) && activeCmsExam.questionIds.length > 0) {
        const byId = new Map(mergedSubjectQuestions.map((q) => [q.id, q]));
        const selectedById = activeCmsExam.questionIds
          .map((qid) => byId.get(qid))
          .filter((q): q is QuizQuestion => Boolean(q));
        if (selectedById.length > 0) {
          return activeCmsExam.questionCount && activeCmsExam.questionCount > 0
            ? selectedById.slice(0, activeCmsExam.questionCount)
            : selectedById;
        }
      }
      if (activeCmsExam.questionCount && activeCmsExam.questionCount > 0) {
        const pool =
          selectedLevelId === 'komplit'
            ? mergedSubjectQuestions
            : activeStageMeta?.questions || mergedSubjectQuestions;
        return pool.slice(0, Math.min(pool.length, activeCmsExam.questionCount));
      }
    }
    if (selectedLevelId === 'komplit') {
      return mergedSubjectQuestions;
    }
    const base = activeStageMeta?.questions || subject.questions;
    if (!effectiveIsSundayEvent && selectedLevelId === 'boss' && cmsQuestions && cmsQuestions.length > 0) {
      return [...base, ...cmsQuestions];
    }
    return base;
  }, [
    effectiveIsFridayMission,
    effectiveIsSundayEvent,
    examMode,
    selectedPracticeTopic,
    activeCmsExam,
    mergedSubjectQuestions,
    subject.questions,
    selectedLevelId,
    activeStageMeta,
    cmsQuestions,
  ]);

  const currentQuestion = activeQuestions[currentIndex];

  const shuffledRightItems = useMemo(() => {
    if (!currentQuestion || currentQuestion.type !== 'menjodohkan' || !currentQuestion.pairs) {
      return [];
    }
    return shuffleArray(currentQuestion.pairs.map((p) => p.right));
  }, [currentQuestion]);

  useEffect(() => {
    sfx.muted = muted;
  }, [muted]);

  // Detect recoverable quiz draft on START screen
  useEffect(() => {
    if (stage !== 'START' || !selectedStudent?.id) {
      setResumableDraft(null);
      return;
    }
    setResumableDraft(loadQuizDraft(selectedStudent.id, subject.id));
  }, [stage, selectedStudent?.id, subject.id]);

  // Persist active gameplay draft checkpoint
  const examSecondsRef = useRef(examSecondsLeft);
  examSecondsRef.current = examSecondsLeft;
  useEffect(() => {
    if (stage !== 'PLAYING' || !selectedStudent?.id) return;
    saveQuizDraft({
      studentId: selectedStudent.id,
      subjectId: subject.id,
      levelId: selectedLevelId,
      examMode,
      selectedPracticeTopic,
      practiceRevealTiming,
      currentIndex,
      startedAt,
      hearts,
      xp,
      streak,
      maxStreak,
      correctPoints,
      totalPossiblePoints,
      topicStats,
      examSecondsLeft: examSecondsRef.current,
      examDraftAnswers,
      flaggedQuestionIds,
      savedAt: new Date().toISOString(),
    });
  }, [
    stage,
    selectedStudent?.id,
    subject.id,
    selectedLevelId,
    examMode,
    selectedPracticeTopic,
    practiceRevealTiming,
    currentIndex,
    startedAt,
    hearts,
    xp,
    streak,
    maxStreak,
    correctPoints,
    totalPossiblePoints,
    topicStats,
    examDraftAnswers,
    flaggedQuestionIds,
  ]);

  const resetQuestionInputs = (hydrateDraft?: ExamAnswerDraft) => {
    setSelectedSingle(hydrateDraft?.selectedSingle ?? null);
    setSelectedMulti(hydrateDraft?.selectedMulti ?? []);
    setSelectedBool(
      typeof hydrateDraft?.selectedBool === 'boolean' ? hydrateDraft.selectedBool : null,
    );
    setIsianText(hydrateDraft?.isianText ?? '');
    setUraianText(hydrateDraft?.uraianText ?? '');
    setUraianRevealed(false);
    setActiveLeftId(null);
    setMatchedPairs(hydrateDraft?.matchedPairs ?? {});
    setHiddenOptionIds([]);
    setHintVisible(false);
    setAnswered(false);
    setLastCorrect(false);
    setLastPointsEarned(0);
    setLostHeartThisTurn(false);
    setShowVideoModal(false);
    setLastSelectedSummary('');
    setAiTutorState({ loading: false, error: null, data: null, warmupPicked: null });
    resetSocraticHint();
  };

  const requestKakKikoTutor = async (question: QuizQuestion, studentAns: string, answerKey: string) => {
    setAiTutorState({ loading: true, error: null, data: null, warmupPicked: null });
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;
      const res = await apiFetch('/api/ai/tutor', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          studentId: selectedStudent?.id,
          guestTrial: guestMode && !selectedStudent,
          subjectTitle: subject.shortTitle,
          gradeId: selectedStudent?.gradeId || subject.gradeId || 'sd-4',
          topic: question.topic,
          questionPrompt: question.prompt,
          studentAnswer: studentAns || 'Belum dijawab',
          correctAnswer: answerKey || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.tutor) {
        setAiTutorState({
          loading: false,
          error: json.error || 'Tutor Kak Kiko belum tersedia saat ini.',
          data: null,
          warmupPicked: null,
        });
        return;
      }
      setAiTutorState({
        loading: false,
        error: null,
        data: json.tutor as KakKikoTutorResponse,
        warmupPicked: null,
      });
    } catch {
      setAiTutorState({
        loading: false,
        error: 'Koneksi gagal saat menghubungi Kak Kiko.',
        data: null,
        warmupPicked: null,
      });
    }
  };

  const launchLevel = (overrideLevelId?: LevelId, overrideExamMode?: ExamMode) => {
    if (!selectedStudent && !guestMode) {
      setNameWarning(true);
      sfx.playWrong();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (effectiveIsSundayEvent && !isDeveloper && !sundayBadgeEligibility.eligible) {
      sfx.playWrong();
      return;
    }
    if (!isDeveloper && !scheduleStatus.isUnlocked) {
      sfx.playWrong();
      return;
    }
    const effectiveMode = overrideExamMode || examMode;
    if (
      !isDeveloper &&
      effectiveMode === 'exam' &&
      activeCmsExam &&
      typeof activeCmsExam.maxAttempts === 'number' &&
      activeCmsExam.maxAttempts > 0 &&
      cmsExamAttemptsUsed >= activeCmsExam.maxAttempts
    ) {
      sfx.playWrong();
      return;
    }
    setNameWarning(false);
    if (overrideExamMode) {
      setExamMode(overrideExamMode);
    }
    const targetLevel = overrideLevelId || selectedLevelId;
    if (overrideLevelId) {
      setSelectedLevelId(overrideLevelId);
    }

    const stageBaseCount =
      (levelStages.find((l) => l.id === targetLevel)?.questions.length || subject.questions.length) +
      (!effectiveIsSundayEvent && targetLevel === 'boss' && cmsQuestions ? cmsQuestions.length : 0);

    const cmsExamCount =
      !effectiveIsSundayEvent && effectiveMode === 'exam' && activeCmsExam
        ? Array.isArray(activeCmsExam.questionIds) && activeCmsExam.questionIds.length > 0
          ? activeCmsExam.questionCount && activeCmsExam.questionCount > 0
            ? Math.min(activeCmsExam.questionIds.length, activeCmsExam.questionCount)
            : activeCmsExam.questionIds.length
          : activeCmsExam.questionCount && activeCmsExam.questionCount > 0
            ? activeCmsExam.questionCount
            : targetLevel === 'komplit'
              ? mergedSubjectQuestions.length
              : stageBaseCount
        : 0;

    const qCount = effectiveIsFridayMission
      ? levelStages.find((l) => l.id === targetLevel)?.questions.length || subject.questions.length
      : effectiveMode === 'practice' && !effectiveIsSundayEvent && selectedPracticeTopic !== 'ALL'
        ? Math.max(1, mergedSubjectQuestions.filter((q) => q.topic === selectedPracticeTopic).length)
        : cmsExamCount > 0
          ? cmsExamCount
          : targetLevel === 'komplit'
            ? mergedSubjectQuestions.length
            : stageBaseCount;

    if (effectiveMode === 'exam') {
      const cmsSeconds = activeCmsExam?.durationMinutes ? activeCmsExam.durationMinutes * 60 : 0;
      setExamSecondsLeft(cmsSeconds > 0 ? cmsSeconds : Math.max(120, qCount * 45));
      examTimerArmedRef.current = true;
    } else {
      examTimerArmedRef.current = false;
      setExamSecondsLeft(0);
    }

    clearQuizDraft();
    setResumableDraft(null);
    sfx.playTap();
    setCurrentIndex(0);
    setHearts(3);
    setXp(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectPoints(0);
    setTotalPossiblePoints(0);
    setTopicStats({});
    setExamDraftAnswers({});
    examDraftAnswersRef.current = {};
    setFlaggedQuestionIds([]);
    setExamReviewItems([]);
    setShowPostExamReview(false);
    setShowExamSubmitModal(false);
    setShowExitConfirmModal(false);
    setFiftyLeft(2);
    setHintLeft(2);
    setStartedAt(Date.now());
    setSavedRecord(null);
    finishLockRef.current = false;
    setSubmitError(null);
    setSyncStatus('idle');
    setAchievedRank(null);
    setSessionLevelTransition(null);
    resetQuestionInputs();
    if (targetLevel === 'komplit') {
      setHearts(3);
    }
    setStage('PLAYING');

    // Broadcast real-time live ticker notification when a regular student starts practicing
    if (!isDeveloper && selectedStudent) {
      const stageTitleForLive =
        effectiveMode === 'exam'
          ? activeCmsExam?.title || 'Simulasi Ujian'
          : targetLevel === 'komplit'
            ? effectiveIsFridayMission
              ? activeStageTitle
              : `Paket Komplit (${mergedSubjectQuestions.length} Soal)`
            : levelStages.find((l) => l.id === targetLevel)?.title || 'Pos 1';
      const liveHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) {
        liveHeaders['x-student-token'] = studentLockToken;
      }
      apiFetch('/api/live-activity/quiz-start', {
        method: 'POST',
        headers: liveHeaders,
        body: JSON.stringify({
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          subjectId: subject.id,
          subjectTitle: subject.shortTitle,
          levelTitle: stageTitleForLive,
        }),
      }).catch(() => {});
    }
  };

  const resumeFromDraft = (draft: QuizSessionDraft) => {
    sfx.playTap();
    setExamMode(draft.examMode);
    setSelectedLevelId(draft.levelId);
    setSelectedPracticeTopic(draft.selectedPracticeTopic || 'ALL');
    setPracticeRevealTiming(draft.practiceRevealTiming || 'immediate');
    setCurrentIndex(draft.currentIndex || 0);
    setStartedAt(draft.startedAt || Date.now());
    setHearts(draft.hearts ?? 3);
    setXp(draft.xp ?? 0);
    setStreak(draft.streak ?? 0);
    setMaxStreak(draft.maxStreak ?? 0);
    setCorrectPoints(draft.correctPoints ?? 0);
    setTotalPossiblePoints(draft.totalPossiblePoints ?? 0);
    setTopicStats(draft.topicStats || {});
    const restoredSeconds = draft.examSecondsLeft ?? 0;
    setExamSecondsLeft(restoredSeconds);
    examTimerArmedRef.current = draft.examMode === 'exam' && restoredSeconds > 0;
    const drafts = draft.examDraftAnswers || {};
    setExamDraftAnswers(drafts);
    examDraftAnswersRef.current = drafts;
    setFlaggedQuestionIds(draft.flaggedQuestionIds || []);
    setExamReviewItems([]);
    setShowPostExamReview(false);
    setShowExamSubmitModal(false);
    setShowExitConfirmModal(false);
    setSavedRecord(null);
    finishLockRef.current = false;
    setSubmitError(null);
    setSyncStatus('idle');
    setResumableDraft(null);
    let resumePool = mergedSubjectQuestions;
    if (effectiveIsFridayMission) {
      resumePool = levelStages.find((l) => l.id === draft.levelId)?.questions || subject.questions;
    } else if (!effectiveIsSundayEvent && draft.examMode === 'practice' && draft.selectedPracticeTopic && draft.selectedPracticeTopic !== 'ALL') {
      const f = mergedSubjectQuestions.filter((q) => q.topic === draft.selectedPracticeTopic);
      if (f.length > 0) resumePool = f;
    } else if (!effectiveIsSundayEvent && draft.examMode === 'exam' && activeCmsExam) {
      let resolvedById: QuizQuestion[] | null = null;
      if (Array.isArray(activeCmsExam.questionIds) && activeCmsExam.questionIds.length > 0) {
        const byId = new Map(mergedSubjectQuestions.map((q) => [q.id, q]));
        const selectedById = activeCmsExam.questionIds
          .map((qid) => byId.get(qid))
          .filter((q): q is QuizQuestion => Boolean(q));
        if (selectedById.length > 0) {
          resolvedById =
            activeCmsExam.questionCount && activeCmsExam.questionCount > 0
              ? selectedById.slice(0, activeCmsExam.questionCount)
              : selectedById;
        }
      }
      if (resolvedById) {
        resumePool = resolvedById;
      } else if (activeCmsExam.questionCount && activeCmsExam.questionCount > 0) {
        const basePool =
          draft.levelId === 'komplit'
            ? mergedSubjectQuestions
            : levelStages.find((l) => l.id === draft.levelId)?.questions || mergedSubjectQuestions;
        resumePool = basePool.slice(0, Math.min(basePool.length, activeCmsExam.questionCount));
      } else if (draft.levelId !== 'komplit') {
        const base = levelStages.find((l) => l.id === draft.levelId)?.questions || subject.questions;
        resumePool =
          draft.levelId === 'boss' && cmsQuestions && cmsQuestions.length > 0
            ? [...base, ...cmsQuestions]
            : base;
      }
    } else if (draft.levelId !== 'komplit') {
      const base = levelStages.find((l) => l.id === draft.levelId)?.questions || subject.questions;
      resumePool =
        !effectiveIsSundayEvent && draft.levelId === 'boss' && cmsQuestions && cmsQuestions.length > 0
          ? [...base, ...cmsQuestions]
          : base;
    }
    const qAt = resumePool[draft.currentIndex] || resumePool[0];
    resetQuestionInputs(qAt ? drafts[qAt.id] : undefined);
    setStage('PLAYING');
  };

  const updateQuestionDraft = (qId: string, patch: Partial<ExamAnswerDraft>) => {
    const prevMap = examDraftAnswersRef.current;
    const nextDraft: ExamAnswerDraft = { ...(prevMap[qId] || {}), ...patch };
    const nextMap = { ...prevMap, [qId]: nextDraft };
    examDraftAnswersRef.current = nextMap;
    setExamDraftAnswers(nextMap);
  };

  const recordOutcome = (
    topic: string,
    earned: number,
    possible: number,
    selectedLabel?: string,
  ) => {
    const isSuccess = earned === possible;
    if (selectedLabel !== undefined) {
      setLastSelectedSummary(selectedLabel);
    }
    setCorrectPoints((prev) => prev + earned);
    setTotalPossiblePoints((prev) => prev + possible);
    setLastPointsEarned(earned);

    setTopicStats((prev) => {
      const existing = prev[topic] || { correct: 0, total: 0 };
      return {
        ...prev,
        [topic]: {
          correct: existing.correct + earned,
          total: existing.total + possible,
        },
      };
    });

    if (isSuccess) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((prev) => Math.max(prev, nextStreak));
      const bonus = nextStreak >= 3 ? 15 : 10;
      if (xpEligibility.eligible) {
        setXp((prev) => prev + earned * 10 + bonus);
      }
      setLastCorrect(true);
      setLostHeartThisTurn(false);
      sfx.playCorrect(nextStreak);
    } else if (earned > 0) {
      setStreak(0);
      if (xpEligibility.eligible) {
        setXp((prev) => prev + earned * 10);
      }
      setLastCorrect(false);
      setLostHeartThisTurn(false);
      sfx.playTap();
    } else {
      setStreak(0);
      setLastCorrect(false);
      if (hasHearts) {
        setHearts((prev) => Math.max(0, prev - 1));
        setLostHeartThisTurn(true);
      }
      sfx.playWrong();
    }
    setAnswered(true);
    if (currentQuestion?.videoScene) {
      setShowVideoModal(true);
    }
  };

  const handleSelectSingle = (optionId: string) => {
    if (!currentQuestion) return;
    if (activeSessionRevealDeferred) {
      sfx.playTap();
      setSelectedSingle(optionId);
      updateQuestionDraft(currentQuestion.id, { selectedSingle: optionId });
      return;
    }
    if (answered) return;
    setSelectedSingle(optionId);
    const picked = currentQuestion.options?.find((o) => o.id === optionId);
    const label = picked ? `${picked.id}. ${picked.text}` : optionId;
    const isCorrect = optionId === currentQuestion.correctOptionId;
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1, label);
  };

  const handleToggleMulti = (optionId: string) => {
    if (answered || !currentQuestion) return;
    sfx.playTap();
    const next = selectedMulti.includes(optionId)
      ? selectedMulti.filter((id) => id !== optionId)
      : [...selectedMulti, optionId];
    setSelectedMulti(next);
    if (activeSessionRevealDeferred) {
      updateQuestionDraft(currentQuestion.id, { selectedMulti: next });
    }
  };

  const handleSubmitMulti = () => {
    if (answered || !currentQuestion || selectedMulti.length === 0) return;
    const isCorrect = areSetsEqual(selectedMulti, currentQuestion.correctOptionIds || []);
    const pickedLabels = (currentQuestion.options || [])
      .filter((o) => selectedMulti.includes(o.id))
      .map((o) => `${o.id}. ${o.text}`)
      .join(' · ');
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1, pickedLabels);
  };

  const handleSelectBool = (val: boolean) => {
    if (!currentQuestion) return;
    if (activeSessionRevealDeferred) {
      sfx.playTap();
      setSelectedBool(val);
      updateQuestionDraft(currentQuestion.id, { selectedBool: val });
      return;
    }
    if (answered) return;
    setSelectedBool(val);
    const isCorrect = val === currentQuestion.correctBoolean;
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1, val ? 'BENAR (B)' : 'SALAH (S)');
  };

  const handleTapLeftPair = (leftId: string) => {
    if (answered || !currentQuestion) return;
    sfx.playTap();
    if (matchedPairs[leftId]) {
      const next = { ...matchedPairs };
      delete next[leftId];
      setMatchedPairs(next);
      if (activeSessionRevealDeferred) {
        updateQuestionDraft(currentQuestion.id, { matchedPairs: next });
      }
      setActiveLeftId(leftId);
      return;
    }
    setActiveLeftId((prev) => (prev === leftId ? null : leftId));
  };

  const handleTapRightPair = (rightText: string) => {
    if (answered || !currentQuestion) return;
    sfx.playTap();
    const existingOwner = Object.entries(matchedPairs).find(([, r]) => r === rightText)?.[0];
    if (!activeLeftId) {
      if (existingOwner) {
        const next = { ...matchedPairs };
        delete next[existingOwner];
        setMatchedPairs(next);
        if (activeSessionRevealDeferred) {
          updateQuestionDraft(currentQuestion.id, { matchedPairs: next });
        }
      }
      return;
    }
    const next = { ...matchedPairs };
    if (existingOwner) {
      delete next[existingOwner];
    }
    next[activeLeftId] = rightText;
    setMatchedPairs(next);
    if (activeSessionRevealDeferred) {
      updateQuestionDraft(currentQuestion.id, { matchedPairs: next });
    }
    setActiveLeftId(null);
  };

  const handleSubmitMatching = () => {
    if (answered || !currentQuestion?.pairs) return;
    let correctCount = 0;
    for (const pair of currentQuestion.pairs) {
      if (matchedPairs[pair.id] === pair.right) {
        correctCount++;
      }
    }
    recordOutcome(
      currentQuestion.topic,
      correctCount,
      currentQuestion.pairs.length,
      `${correctCount}/${currentQuestion.pairs.length} pasangan cocok`,
    );
  };

  const handleSubmitIsian = (overrideText?: string) => {
    if (!currentQuestion) return;
    const val = overrideText !== undefined ? overrideText : isianText;
    if (activeSessionRevealDeferred) {
      sfx.playTap();
      setIsianText(val);
      updateQuestionDraft(currentQuestion.id, { isianText: val });
      return;
    }
    if (answered) return;
    if (!val.trim()) return;
    setIsianText(val);
    const isCorrect = isIsianCorrect(val, currentQuestion.acceptedAnswers);
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1, val);
  };

  const handleUraianSelfCheck = (understood: boolean) => {
    if (answered || !currentQuestion) return;
    recordOutcome(
      currentQuestion.topic,
      understood ? 1 : 0,
      1,
      uraianText.trim() || (understood ? 'Sesuai kunci' : 'Perlu latihan'),
    );
  };

  const useFiftyFifty = () => {
    if (
      examMode === 'exam' ||
      answered ||
      fiftyLeft <= 0 ||
      !currentQuestion ||
      currentQuestion.type !== 'pilihan_ganda'
    ) {
      return;
    }
    const wrongIds = (currentQuestion.options || [])
      .filter((o) => o.id !== currentQuestion.correctOptionId)
      .map((o) => o.id);
    const toHide = shuffleArray(wrongIds).slice(0, 2);
    setHiddenOptionIds(toHide);
    setFiftyLeft((prev) => prev - 1);
    sfx.playTap();
  };

  const useHint = () => {
    if (examMode === 'exam' || hintVisible || hintLeft <= 0) return;
    setHintVisible(true);
    setHintLeft((prev) => prev - 1);
    sfx.playTap();
  };

  const submitQuizResultToServer = useCallback(
    async (recordToSync: QuizResultRecord, badgeTitles: string[]) => {
      setSubmitting(true);
      setSyncStatus('syncing');
      setSubmitError(null);
      const out = await syncSingleQuizResult({
        result: recordToSync,
        newlyUnlockedBadgeTitles: badgeTitles,
        lockToken: studentLockToken,
      });
      setSubmitting(false);

      if (out.ok && out.json) {
        const authoritativeRecord: QuizResultRecord = out.json.savedResult || recordToSync;
        setSavedRecord(authoritativeRecord);
        setSyncStatus('confirmed');
        if (typeof out.json.subjectRank === 'number') {
          setAchievedRank(out.json.subjectRank);
        }
        if (
          out.json.levelBefore &&
          out.json.levelInfo &&
          out.json.levelInfo.level > out.json.levelBefore.level
        ) {
          setSessionLevelTransition({
            before: out.json.levelBefore.level,
            after: out.json.levelInfo.level,
            title: out.json.levelInfo.title,
            badgeName: out.json.levelInfo.badgeName,
          });
        }
        onResultSaved(authoritativeRecord, out.json.student);
        return authoritativeRecord;
      }

      if (!out.retryable) {
        setSyncStatus('rejected');
        setSubmitError(
          out.error ||
            'Waktu Event atau aturan sesi tidak valid. Sesi ini tidak dapat disimpan ke server.',
        );
      } else {
        setSyncStatus('pending_local');
        setSubmitError(
          out.error ||
            'Belum terkonfirmasi server. Hasil disimpan di antrean lokal untuk dikirim ulang.',
        );
      }
      return recordToSync;
    },
    [studentLockToken, onResultSaved],
  );

  const handleRetrySync = async () => {
    if (!savedRecord || submitting) return;
    sfx.playTap();
    await submitQuizResultToServer(savedRecord, lastNewlyUnlockedTitlesRef.current);
  };

  const finishQuiz = async (overrideTotals?: {
    correctPoints: number;
    totalPossiblePoints: number;
    topicStats: Record<string, TopicStat>;
    maxStreak: number;
    xp: number;
  }) => {
    if (finishLockRef.current) return;
    finishLockRef.current = true;
    clearQuizDraft();
    setResumableDraft(null);
    setShowExamSubmitModal(false);
    setShowExitConfirmModal(false);

    const effCorrect = overrideTotals ? overrideTotals.correctPoints : correctPoints;
    const effTotal = overrideTotals ? overrideTotals.totalPossiblePoints : totalPossiblePoints;
    const effTopicStats = overrideTotals ? overrideTotals.topicStats : topicStats;
    const effMaxStreak = overrideTotals ? overrideTotals.maxStreak : maxStreak;
    const effXp = overrideTotals ? overrideTotals.xp : xp;

    const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    setDurationSeconds(elapsed);
    setStage('FINISHED');
    sfx.playVictory();

    const safeTotal = Math.max(1, effTotal);
    const finalScore = Math.round((effCorrect / safeTotal) * 100);
    const stars = finalScore >= 85 ? 3 : finalScore >= 60 ? 2 : 1;
    const wasSubjectCompletedBefore =
      effectiveIsSundayEvent || effectiveIsFridayMission
        ? false
        : completedSubjects.has(subject.id as SubjectId);
    const isPassedPos = finalScore >= 60;
    const isBossCleared = selectedLevelId === 'boss' && isPassedPos;

    setSessionCelebration({
      newSubjectBadge:
        !wasSubjectCompletedBefore && !effectiveIsSundayEvent && !effectiveIsFridayMission,
      passedPos: isPassedPos,
      isBossCleared,
      levelTitle: activeStageTitle,
    });

    const strongTopics: string[] = [];
    const weakTopics: string[] = [];
    Object.entries(effTopicStats).forEach(([topic, stat]) => {
      const ratio = stat.total > 0 ? stat.correct / stat.total : 1;
      if (ratio >= 0.75) {
        strongTopics.push(topic);
      } else {
        weakTopics.push(topic);
      }
    });

    const uraianCount = activeQuestions.filter((q) => q.type === 'uraian_panduan').length;
    const playerName =
      selectedStudent?.name || (isSmp ? 'Penjelajah Sains' : 'Petualang PintarVerse');

    const effectiveLocalXp = xpEligibility.eligible ? effXp : 0;
    const localRecord: QuizResultRecord = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: selectedStudent?.id,
      studentName: playerName,
      subjectId: subject.id,
      subjectTitle: subject.title,
      mode: activeMode,
      levelId: selectedLevelId,
      levelTitle: activeStageTitle,
      score: finalScore,
      correctCount: effCorrect,
      totalGraded: safeTotal,
      stars,
      xpEarned: effectiveLocalXp,
      xpStatus: xpEligibility.eligible ? 'completed_first_attempt' : 'repeat_no_xp',
      xpCappedReason:
        isSundayEvent || xpEligibility.eligible || xpEligibility.reason === 'ok'
          ? undefined
          : xpEligibility.reason,
      maxStreak: effMaxStreak,
      durationSeconds: elapsed,
      weakTopics,
      strongTopics,
      uraianCount,
      completedAt: new Date().toISOString(),
    };

    const newlyEarned = selectedStudent
      ? getNewEarnedAchievementBadges(
          studentOnlyResults,
          [localRecord, ...studentOnlyResults],
          parentConfig.targetScore,
          selectedStudent,
        )
      : [];
    setNewlyUnlockedBadges(newlyEarned);
    const badgeTitles = newlyEarned.map((b) => b.title);
    lastNewlyUnlockedTitlesRef.current = badgeTitles;

    if (finalScore === 100) {
      firePerfectScoreConfetti();
    } else if (!wasSubjectCompletedBefore || newlyEarned.length > 0 || isBossCleared) {
      fireNewBadgeConfetti();
    } else if (isPassedPos) {
      firePassConfetti();
    }

    setSavedRecord(localRecord);
    setAiMotivation(null);
    setAiMotivationError(null);
    setAiMotivationLoading(true);

    if (guestMode && !selectedStudent) {
      const guestCoins = Math.max(15, effCorrect * 10);
      const guestRecord: QuizResultRecord = {
        ...localRecord,
        coinsEarned: guestCoins,
      };
      setSavedRecord(guestRecord);
      setSyncStatus('confirmed');
      onGuestQuizComplete?.({ score: finalScore, coinsEarned: guestCoins });
      setAiMotivation(
        `Mantap! Kamu meraih nilai ${finalScore}/100 dan +${guestCoins} Koin Tamu. Buat profil permanen sekarang agar koin & peringkatmu tersimpan aman!`,
      );
      setAiMotivationLoading(false);
      return;
    }

    const resolvedRecord = await submitQuizResultToServer(localRecord, badgeTitles);

    // Request personalized AI motivation message based on final score & progress
    try {
      const aiHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) aiHeaders['x-student-token'] = studentLockToken;
      const aiRes = await apiFetch('/api/ai/motivation', {
        method: 'POST',
        headers: aiHeaders,
        body: JSON.stringify({
          studentId: selectedStudent?.id,
          studentName: playerName,
          subjectTitle: subject.shortTitle,
          levelTitle: activeStageTitle,
          score: finalScore,
          correctCount: effCorrect,
          totalGraded: safeTotal,
          maxStreak: effMaxStreak,
          improvementDelta: resolvedRecord.improvementDelta || 0,
          coinsEarned: resolvedRecord.coinsEarned || 0,
          strongTopics,
          weakTopics,
        }),
      });
      const aiJson = await aiRes.json().catch(() => ({}));
      if (aiRes.ok && typeof aiJson.message === 'string' && aiJson.message.trim()) {
        setAiMotivation(aiJson.message.trim());
      } else {
        setAiMotivationError(aiJson?.error || 'Pesan semangat AI belum dapat dimuat saat ini.');
      }
    } catch {
      setAiMotivationError('Gagal memuat pesan semangat AI.');
    } finally {
      setAiMotivationLoading(false);
    }
  };

  const batchGradeAndFinishDeferred = () => {
    const drafts = examDraftAnswersRef.current;
    let totalCorrect = 0;
    let totalPossible = 0;
    let curStreak = 0;
    let bestStreak = 0;
    let totalXpEarned = 0;
    const computedTopicStats: Record<string, TopicStat> = {};
    const reviewList: ExamReviewEntry[] = [];

    for (const q of activeQuestions) {
      const d = drafts[q.id];
      let earned = 0;
      let possible = 1;
      let userSummary = 'Tidak dijawab';

      if (q.type === 'pilihan_ganda') {
        if (d?.selectedSingle) {
          const picked = q.options?.find((o) => o.id === d.selectedSingle);
          userSummary = picked ? `${picked.id}. ${picked.text}` : d.selectedSingle;
          earned = d.selectedSingle === q.correctOptionId ? 1 : 0;
        }
      } else if (q.type === 'pilihan_ganda_kompleks') {
        const chosen = d?.selectedMulti || [];
        if (chosen.length > 0) {
          userSummary = (q.options || [])
            .filter((o) => chosen.includes(o.id))
            .map((o) => `${o.id}. ${o.text}`)
            .join(' · ');
          earned = areSetsEqual(chosen, q.correctOptionIds || []) ? 1 : 0;
        }
      } else if (q.type === 'benar_salah') {
        if (typeof d?.selectedBool === 'boolean') {
          userSummary = d.selectedBool ? 'BENAR (B)' : 'SALAH (S)';
          earned = d.selectedBool === q.correctBoolean ? 1 : 0;
        }
      } else if (q.type === 'menjodohkan') {
        const pairs = q.pairs || [];
        possible = Math.max(1, pairs.length);
        const mapped = d?.matchedPairs || {};
        let matchCorrect = 0;
        for (const pair of pairs) {
          if (mapped[pair.id] === pair.right) matchCorrect++;
        }
        earned = matchCorrect;
        userSummary = `${matchCorrect}/${pairs.length} pasangan cocok`;
      } else if (q.type === 'isian') {
        const txt = d?.isianText?.trim() || '';
        if (txt) {
          userSummary = txt;
          earned = isIsianCorrect(txt, q.acceptedAnswers) ? 1 : 0;
        }
      } else if (q.type === 'uraian_panduan') {
        const txt = d?.uraianText?.trim() || '';
        if (txt) {
          userSummary = txt;
          earned = 1;
        }
      }

      totalCorrect += earned;
      totalPossible += possible;

      const prevTopic = computedTopicStats[q.topic] || { correct: 0, total: 0 };
      computedTopicStats[q.topic] = {
        correct: prevTopic.correct + earned,
        total: prevTopic.total + possible,
      };

      const isFullCorrect = earned === possible;
      if (isFullCorrect) {
        curStreak += 1;
        bestStreak = Math.max(bestStreak, curStreak);
        if (xpEligibility.eligible) {
          totalXpEarned += earned * 10 + (curStreak >= 3 ? 15 : 10);
        }
      } else {
        curStreak = 0;
        if (earned > 0 && xpEligibility.eligible) {
          totalXpEarned += earned * 10;
        }
      }

      reviewList.push({
        question: q,
        userSummary,
        correctSummary: getQuestionCorrectSummary(q),
        isCorrect: isFullCorrect,
        earned,
        possible,
      });
    }

    setCorrectPoints(totalCorrect);
    setTotalPossiblePoints(totalPossible);
    setTopicStats(computedTopicStats);
    setMaxStreak(bestStreak);
    setXp(totalXpEarned);
    setExamReviewItems(reviewList);

    void finishQuiz({
      correctPoints: totalCorrect,
      totalPossiblePoints: totalPossible,
      topicStats: computedTopicStats,
      maxStreak: bestStreak,
      xp: totalXpEarned,
    });
  };

  const goToQuestionIndex = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= activeQuestions.length) return;
    sfx.playTap();
    setCurrentIndex(targetIndex);
    const targetQ = activeQuestions[targetIndex];
    resetQuestionInputs(targetQ ? examDraftAnswersRef.current[targetQ.id] : undefined);
  };

  const toggleFlagCurrentQuestion = () => {
    if (!currentQuestion) return;
    sfx.playTap();
    setFlaggedQuestionIds((prev) =>
      prev.includes(currentQuestion.id)
        ? prev.filter((id) => id !== currentQuestion.id)
        : [...prev, currentQuestion.id],
    );
  };

  const handleNextQuestion = () => {
    sfx.playTap();
    if (activeSessionRevealDeferred) {
      if (currentIndex + 1 < activeQuestions.length) {
        goToQuestionIndex(currentIndex + 1);
      } else {
        setShowExamSubmitModal(true);
      }
      return;
    }
    if (hasHearts && hearts <= 0) {
      clearQuizDraft();
      setStage('OUT_OF_HEARTS');
      return;
    }
    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      resetQuestionInputs();
    } else {
      void finishQuiz();
    }
  };

  batchGradeAndFinishRef.current = batchGradeAndFinishDeferred;

  useEffect(() => {
    if (stage !== 'PLAYING' || examMode !== 'exam' || examSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setExamSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, examMode, examSecondsLeft > 0]);

  useEffect(() => {
    if (
      stage === 'PLAYING' &&
      examMode === 'exam' &&
      examSecondsLeft === 0 &&
      examTimerArmedRef.current
    ) {
      examTimerArmedRef.current = false;
      batchGradeAndFinishRef.current();
    }
  }, [stage, examMode, examSecondsLeft]);

  // ==================== STAGE: START (Roster + Peta Level + Subject Leaderboard) ====================
  if (stage === 'START') {
    return (
      <div className="min-h-screen bg-[#F7F9FC] pb-14">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            {isNavigationLocked ? (
              <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 shrink-0">
                <Lock className="h-3.5 w-3.5 text-amber-600" />
                <span>Misi Pertama Wajib</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onGoHome()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.98] transition"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="whitespace-nowrap">Semua Mapel</span>
              </button>
            )}

            <span className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              {subject.shortTitle} · {isSmp ? 'PINTARVERSE SAINS' : 'PINTARVERSE'}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              {selectedStudent && (
                <button
                  type="button"
                  onClick={() => setShowShopModal(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-amber-900 hover:bg-amber-100"
                >
                  <Coins className="h-3.5 w-3.5 text-amber-600" />
                  <span>{selectedStudent.coins}</span>
                </button>
              )}
              {onToggleDarkMode && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDarkMode}
                  aria-label={isDarkMode ? 'Pindah ke Mode Terang' : 'Pindah ke Mode Gelap'}
                  onClick={() => {
                    sfx.playTap();
                    onToggleDarkMode();
                  }}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  {isDarkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 sm:pt-8 space-y-6">
          {/* Subject Hero + Student Roster Selector */}
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className={`md:col-span-4 relative ${subject.softBgClass} flex items-center justify-center p-5 border-b md:border-b-0 md:border-r border-slate-200`}>
                <img
                  src={subject.bannerImage}
                  alt={subject.title}
                  referrerPolicy="no-referrer"
                  className="h-48 w-full rounded-2xl object-cover shadow-sm md:h-full md:min-h-[260px]"
                />
              </div>

              <div className="md:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                    <span>{subject.sourceLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Target {parentConfig.targetScore}/100</span>
                    <span aria-hidden="true">·</span>
                    <span>Ramah iPad</span>
                  </div>
                  <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                    {subject.title}
                  </h1>
                  <p className="mt-1.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {subject.subtitle}
                  </p>
                </div>

                {/* Mascot dialogue */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <KakKikoAvatar
                    frame={selectedStudent?.equippedFrame}
                    size="sm"
                  />
                  <div className="text-sm text-slate-700 leading-snug space-y-1">
                    <p>
                      <span className="font-bold text-slate-900">
                        {isSmp ? 'Pembina OSN:' : 'Kak Kiko:'}
                      </span>{' '}
                      {isSmp
                        ? '“Selesaikan setiap soal modul secara berurutan, lalu tonton Video Penjelasan 3D interaktif yang langsung muncul setelah jawabanmu untuk menguasai konsepnya!”'
                        : '“Taklukkan Pos 1 sampai Bos Akhir pakai 3 nyawa hati, lalu kumpulkan koin untuk menghias Avatar 3D & bingkai eksklusifmu!”'}
                    </p>
                    {parentConfig.encouragementNote && (
                      <p className="text-xs font-semibold text-sky-800">
                        Pesan {parentConfig.parentName}: “{parentConfig.encouragementNote}”
                      </p>
                    )}
                  </div>
                </div>

                {/* Locked Player Profile Card OR New-User Locked Registration */}
                <div
                  className={`rounded-2xl transition ${
                    nameWarning ? 'ring-2 ring-rose-500 bg-rose-50/40 p-3' : ''
                  }`}
                >
                  {selectedStudent ? (() => {
                    const activeFrame =
                      FRAME_STYLES[selectedStudent.equippedFrame] || FRAME_STYLES.frame_default;
                    const isDarkFrame = isDarkThemedFrame(selectedStudent.equippedFrame);
                    return (
                      <div
                        className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${activeFrame.borderClass} ${activeFrame.bgClass}`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <RobloxAvatarSnapshot
                            config={resolveStudentAvatar3d(selectedStudent)}
                            frame={selectedStudent.equippedFrame}
                            size="md"
                            level={studentLevelInfo.level}
                            hideSukmaBranding={isSmp}
                            alt={`Avatar 3D ${selectedStudent.name}`}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-display text-lg font-bold truncate ${
                                  isDarkFrame ? 'text-white' : 'text-slate-900'
                                }`}
                              >
                                {selectedStudent.name}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                                  isDarkFrame
                                    ? 'bg-cyan-950/60 text-cyan-200 border border-cyan-300/40'
                                    : 'bg-sky-50 text-sky-800 border border-sky-200'
                                }`}
                              >
                                Lv.{studentLevelInfo.level}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                                  isDarkFrame ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>Username Terkunci</span>
                              </span>
                            </div>
                            <div
                              className={`mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold ${
                                isDarkFrame ? 'text-slate-200' : 'text-slate-700'
                              }`}
                            >
                              <span
                                className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                                  isDarkFrame ? 'text-amber-300' : 'text-amber-800'
                                }`}
                              >
                                <Coins className="h-3.5 w-3.5 text-amber-500" />
                                {selectedStudent.coins} Koin
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                                  isDarkFrame ? 'text-cyan-200' : 'text-sky-800'
                                }`}
                              >
                                <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                                {studentFairXp} XP
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                                  isDarkFrame ? 'text-emerald-300' : 'text-emerald-800'
                                }`}
                              >
                                <Award className="h-3.5 w-3.5 text-emerald-500" />
                                {studentEarnedBadges.length} Lencana
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setShowShopModal(true);
                          }}
                          className="min-h-[46px] rounded-xl bg-amber-500 border-b-4 border-amber-700 px-4 py-2 font-display text-sm font-bold text-white hover:bg-amber-400 active:translate-y-0.5 transition inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
                        >
                          <Palette className="h-4 w-4" />
                          <span>Desain Avatar &amp; Toko ({selectedStudent.coins})</span>
                        </button>
                      </div>
                    );
                  })() : guestMode ? (
                    <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-sky-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-display text-sm sm:text-base font-bold text-slate-900">
                          Mode Tamu Aktif · Uji Coba Gratis Tanpa Daftar
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          Kamu bebas mencoba semua soal latihan dan game sekarang. Ingin menyimpan koin &amp; masuk Papan Peringkat? Buat profil kapan saja.
                        </p>
                      </div>
                      {onRequestSaveGuestProfile && (
                        <button
                          type="button"
                          onClick={onRequestSaveGuestProfile}
                          className="min-h-[42px] shrink-0 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <UserPlus className="h-4 w-4" />
                          <span>Buat Profil &amp; Simpan</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const cleaned = inlineName.trim();
                        if (cleaned.length < 2) {
                          setRegisterError('Ketik minimal 2 huruf nama panggilanmu ya.');
                          return;
                        }
                        setRegistering(true);
                        setRegisterError(null);
                        const res = await onAddStudent(cleaned, inlineAvatar, false);
                        setRegistering(false);
                        if (
                          (res.needsConfirm || res.pinRequired || res.recoveryRequired) &&
                          res.existingPreview
                        ) {
                          sfx.playTap();
                          setPendingInlineConfirm({
                            name: cleaned,
                            preview: res.existingPreview,
                            pinRequired: Boolean(
                              res.pinRequired || res.existingPreview.hasRecoveryPin,
                            ),
                            recoveryRequired: Boolean(res.recoveryRequired),
                          });
                          if (res.recoveryRequired && res.error) {
                            setRegisterError(res.error);
                          }
                          return;
                        }
                        if (res.student) {
                          sfx.playVictory();
                          setPendingInlineConfirm(null);
                          setInlineResumePin('');
                          setInlineName('');
                          setNameWarning(false);
                        } else {
                          sfx.playWrong();
                          setRegisterError(res.error || 'Gagal membuat profil anak.');
                        }
                      }}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-bold text-slate-900">
                            Buat Profil &amp; Kunci Username
                          </div>
                          <div className="text-xs text-slate-600">
                            Masukkan namamu dan pilih warna Avatar 3D awalmu. Setelah masuk, username langsung terkunci aman di perangkat ini!
                          </div>
                        </div>
                        <RobloxAvatarSnapshot
                          config={inlineAvatar}
                          size="sm"
                          alt="Preview Avatar 3D"
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setInlineAvatar((prev) => ({
                              ...prev,
                              skinTone: withSkinToneGender(prev.skinTone, false),
                              hairOrHat: 'hair_spiky',
                              face: 'face_happy',
                              pants: 'pants_navy',
                            }));
                          }}
                          className={`min-h-[30px] rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            !isFemaleAvatarConfig(inlineAvatar)
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          Putra
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setInlineAvatar((prev) => ({
                              ...prev,
                              skinTone: withSkinToneGender(prev.skinTone, true),
                              hairOrHat: 'hair_ponytail',
                              face: 'face_girl_sweet',
                              pants: 'pants_skirt_denim',
                            }));
                          }}
                          className={`min-h-[30px] rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            isFemaleAvatarConfig(inlineAvatar)
                              ? 'border-pink-600 bg-pink-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          Putri
                        </button>
                        {SKIN_TONE_OPTIONS.map((tone) => (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setInlineAvatar((prev) => ({
                                ...prev,
                                skinTone: withSkinToneGender(tone.id, isFemaleAvatarConfig(prev)),
                              }));
                            }}
                            className={`min-h-[30px] rounded-lg border px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
                              stripSkinToneGender(inlineAvatar.skinTone) === tone.id
                                ? 'border-sky-600 bg-white text-slate-900 ring-1 ring-sky-400'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-slate-300"
                              style={{ backgroundColor: tone.hex }}
                            />
                            <span>{tone.label}</span>
                          </button>
                        ))}
                        {FREE_AVATAR_OPTIONS.shirt.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setInlineAvatar((prev) => ({ ...prev, shirt: opt.value }));
                            }}
                            className={`min-h-[30px] rounded-lg border px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
                              inlineAvatar.shirt === opt.value
                                ? 'border-sky-600 bg-sky-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {opt.hex && (
                              <span
                                className="h-2.5 w-2.5 rounded-full border border-black/20"
                                style={{ backgroundColor: opt.hex }}
                              />
                            )}
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={inlineName}
                          onChange={(e) => {
                            setInlineName(e.target.value);
                            if (pendingInlineConfirm) setPendingInlineConfirm(null);
                          }}
                          placeholder="Ketik namamu di sini..."
                          className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={registering}
                          className="min-h-[46px] rounded-xl bg-sky-600 border-b-4 border-sky-800 px-4 py-2 font-display text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <UserPlus className="h-4 w-4" />
                          <span>{registering ? 'Memeriksa...' : 'Masuk & Kunci'}</span>
                        </button>
                      </div>
                      {pendingInlineConfirm && (
                        <div className="rounded-xl border border-sky-300 bg-sky-50 p-3 space-y-2">
                          <div className="text-xs font-bold text-slate-900">
                            Akun <strong>{pendingInlineConfirm.preview.name}</strong> ditemukan (Lv.
                            {pendingInlineConfirm.preview.level} ·{' '}
                            {pendingInlineConfirm.preview.totalXp.toLocaleString('id-ID')} XP ·{' '}
                            {pendingInlineConfirm.preview.coins} Koin). Lanjutkan?
                          </div>
                          {pendingInlineConfirm.recoveryRequired ? (
                            <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-900 space-y-2">
                              <div>
                                Akun ini keluar sebelum memiliki PIN Login. Minta Orang Tua/Admin mengatur PIN baru atau membuat tautan masuk lewat <strong>Portal Pantau (/pantau)</strong>, lalu masukkan PIN baru di bawah:
                              </div>
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={6}
                                value={inlineResumePin}
                                onChange={(e) =>
                                  setInlineResumePin(e.target.value.replace(/\D/g, '').slice(0, 6))
                                }
                                placeholder="PIN baru dari Ortu/Admin (4–6 digit)"
                                className="w-56 min-h-[36px] rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-900"
                              />
                            </div>
                          ) : pendingInlineConfirm.pinRequired ? (
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              value={inlineResumePin}
                              onChange={(e) =>
                                setInlineResumePin(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                              placeholder="Masukkan PIN Pemulihan (4–6 digit)"
                              className="w-56 min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-900"
                            />
                          ) : null}
                          <div className="flex flex-wrap gap-2">
                            {(!pendingInlineConfirm.recoveryRequired || inlineResumePin.trim().length >= 4) && (
                              <button
                                type="button"
                                disabled={registering}
                                onClick={async () => {
                                  if (
                                    (pendingInlineConfirm.pinRequired || pendingInlineConfirm.recoveryRequired) &&
                                    !/^\d{4,6}$/.test(inlineResumePin.trim())
                                  ) {
                                    setRegisterError(
                                      'Masukkan PIN Login 4–6 digit angka terlebih dahulu.',
                                    );
                                    return;
                                  }
                                  setRegistering(true);
                                  setRegisterError(null);
                                  const confirmRes = await onAddStudent(
                                    pendingInlineConfirm.name,
                                    inlineAvatar,
                                    true,
                                    inlineResumePin.trim()
                                      ? { recoveryPin: inlineResumePin.trim() }
                                      : undefined,
                                  );
                                  setRegistering(false);
                                  if (confirmRes.student) {
                                    sfx.playVictory();
                                    setPendingInlineConfirm(null);
                                    setInlineResumePin('');
                                    setInlineName('');
                                    setNameWarning(false);
                                  } else {
                                    if (confirmRes.recoveryRequired) {
                                      setPendingInlineConfirm((prev) =>
                                        prev ? { ...prev, recoveryRequired: true } : prev,
                                      );
                                    }
                                    setRegisterError(
                                      confirmRes.error || 'Gagal melanjutkan profil.',
                                    );
                                  }
                                }}
                                className="min-h-[36px] rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                              >
                                {pendingInlineConfirm.recoveryRequired
                                  ? 'Masuk dengan PIN Baru'
                                  : pendingInlineConfirm.pinRequired
                                    ? 'Verifikasi PIN & Lanjutkan'
                                    : 'Ya, Lanjutkan!'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setPendingInlineConfirm(null);
                                setInlineResumePin('');
                                setRegisterError(null);
                              }}
                              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700"
                            >
                              Ganti Nama
                            </button>
                          </div>
                        </div>
                      )}
                      {registerError && (
                        <p className="text-xs font-bold text-rose-600">{registerError}</p>
                      )}
                    </form>
                  )}
                  {nameWarning && (
                    <p className="mt-2 text-xs font-bold text-rose-700">
                      Daftarkan nama kamu terlebih dahulu sebelum mulai petualangan ya!
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Schedule Gate OR Peta Level Kisi-Kisi */}
          {(!selectedStudent && !guestMode) || isSundayGateLocked || !scheduleStatus.isUnlocked ? (
            <section className="rounded-3xl border-2 border-amber-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                  {!selectedStudent ? (
                    <CalendarDays className="h-6 w-6" />
                  ) : (
                    <Lock className="h-6 w-6" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-amber-700">
                    {effectiveIsSundayEvent
                      ? `Event Spesial Minggu · Syarat ${sundayBadgeEligibility.completedCount}/${sundayBadgeEligibility.requiredCount} Badge Mapel · 06:00–17:00 WIB`
                      : effectiveIsFridayMission
                        ? `Misi Mystery Drop Jum’at · Hadiah ${fridayStatus.featuredItem?.name || 'Item Rahasia'} · 00:00–23:59 WIB`
                        : isSmpModule
                          ? 'Jalur Berurutan OSN IPA SMP Kelas 8 · Tanpa Batas Tanggal'
                          : `Jadwal Resmi ASAS · ${scheduleStatus.scheduleDay.dayLabel}`}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {!selectedStudent
                      ? `Masukkan Namamu Dulu untuk Membuka ${subject.shortTitle}`
                      : effectiveIsSundayEvent && !sundayBadgeEligibility.eligible
                        ? `Wajib Tuntaskan ${sundayBadgeEligibility.requiredCount} Badge Mapel Utama Dulu!`
                        : effectiveIsSundayEvent
                          ? sundayStatus.phase === 'closed_after_today'
                            ? 'Event Minggu Hari Ini Sudah Berakhir (17:00 WIB)'
                            : `Event Minggu Berkah Koin Belum Dibuka, ${selectedStudent.name}`
                          : effectiveIsFridayMission
                            ? `Misi Mystery Drop Jum’at Belum Dibuka, ${selectedStudent.name}`
                            : isSmpModule && scheduleStatus.missingPrereqs.length > 0
                              ? `Selesaikan Modul Sebelumnya Dulu ya, ${selectedStudent.name}!`
                              : scheduleStatus.missingPrereqs.length > 0
                                ? `Selesaikan Mapel Jadwal Sebelumnya Dulu ya, ${selectedStudent.name}!`
                                : `${subject.shortTitle} Belum Masuk Jadwal Ujian Besok`}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {!selectedStudent
                      ? 'Ketik namamu atau pilih namamu di kartu atas supaya profil koin, medali, dan progresmu tersimpan rapi.'
                      : effectiveIsSundayEvent && !sundayBadgeEligibility.eligible
                        ? `Untuk mengikuti Event Minggu Berkah Koin, kamu wajib sudah menaklukkan minimal ${sundayBadgeEligibility.requiredCount} badge mata pelajaran utama (progresmu saat ini: ${sundayBadgeEligibility.completedCount}/${sundayBadgeEligibility.requiredCount}, kurang ${sundayBadgeEligibility.remainingCount} mapel lagi).`
                        : effectiveIsSundayEvent
                          ? `Event spesial ini berlangsung khusus setiap hari Minggu pukul 06:00 – 17:00 WIB (maksimal 60 soal acak dalam 5 Pos, bonus hingga 5.000 koin + diskon Toko Avatar Lv.1-4: 10%, Lv.5-8: 25%, Lv.9-10+: 50%).`
                          : effectiveIsFridayMission
                            ? `Event Mystery Drop hanya terbuka setiap hari Jum’at pukul 00:00 – 23:59 WIB. Kerjakan ${fridayStatus.questionCount} soal acak (nilai minimal ${FRIDAY_MISSION_MIN_PASS_SCORE}) untuk langsung membuka ${fridayStatus.featuredItem?.name || 'Item Rahasia'} + koin bonus!`
                            : isSmpModule && scheduleStatus.missingPrereqs.length > 0
                              ? 'Modul OSN IPA SMP dikerjakan secara berurutan. Tuntaskan modul sebelumnya dengan nilai minimal 60 agar modul ini langsung terbuka.'
                              : scheduleStatus.missingPrereqs.length > 0
                                ? 'Sesuai aturan jadwal ujian harian, kamu wajib menyelesaikan mapel dari hari sebelumnya terlebih dahulu sebelum melanjutkan ke mapel berikutnya.'
                                : `Mapel ${subject.shortTitle} dijadwalkan pada ${scheduleStatus.scheduleDay.dayLabel} dan otomatis terbuka mulai H-1 (${scheduleStatus.scheduleDay.unlockDate}).`}
                  </p>
                  {effectiveIsSundayEvent && sundayBadgeEligibility.eligible && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 font-mono text-xs font-bold text-amber-900 mt-1">
                      <Clock className="h-4 w-4 text-amber-600" />
                      <span>
                        {sundayStatus.phase === 'closed_after_today'
                          ? 'Sesi Minggu Berikutnya dibuka dalam '
                          : 'Dibuka otomatis dalam '}
                        {formatCountdownWib(sundayStatus.secondsUntilChange)}
                      </span>
                    </div>
                  )}
                  {effectiveIsFridayMission && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 font-mono text-xs font-bold text-sky-900 mt-1">
                      <Clock className="h-4 w-4 text-sky-600" />
                      <span>
                        {fridayStatus.countdownTitle} {formatCountdownWib(fridayStatus.secondsUntilChange)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {effectiveIsSundayEvent && selectedStudent && !sundayBadgeEligibility.eligible && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-700">
                    Pilih mapel utama berikut untuk melengkapi {sundayBadgeEligibility.remainingCount} badge lagi:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SUBJECTS.filter((s) => !completedSubjects.has(s.id))
                      .slice(0, 4)
                      .map((subj) => (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            if (onSwitchSubject) {
                              onSwitchSubject(subj.id);
                            } else {
                              onGoHome('#daftar-mapel');
                            }
                          }}
                          className={`min-h-[42px] rounded-xl ${subj.accentBgClass} px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-white hover:brightness-105 inline-flex items-center gap-1.5`}
                        >
                          <span>{subj.shortTitle}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {!effectiveIsSundayEvent &&
                !effectiveIsFridayMission &&
                selectedStudent &&
                scheduleStatus.missingPrereqs.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-700">
                    {isSmpModule
                      ? 'Modul yang wajib kamu selesaikan terlebih dahulu:'
                      : 'Mapel yang wajib kamu selesaikan terlebih dahulu:'}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {scheduleStatus.missingPrereqs.map((reqId) => {
                      const reqSubj = getSubjectById(reqId);
                      if (!reqSubj) return null;
                      return (
                        <button
                          key={reqId}
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            if (onSwitchSubject) {
                              onSwitchSubject(reqId);
                            } else {
                              onGoHome();
                            }
                          }}
                          className={`min-h-[46px] rounded-xl ${reqSubj.accentBgClass} border-b-4 border-black/25 px-4 py-2 font-display text-sm font-bold text-white hover:brightness-105 inline-flex items-center gap-2`}
                        >
                          <span>Kerjakan {reqSubj.shortTitle}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!isNavigationLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onGoHome(
                      effectiveIsSundayEvent || effectiveIsFridayMission || isSmpModule
                        ? undefined
                        : '#jadwal-ujian',
                    )
                  }
                  className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>
                    {effectiveIsSundayEvent || effectiveIsFridayMission || isSmpModule
                      ? 'Kembali ke Beranda Arena'
                      : 'Lihat Peta Jadwal Ujian'}
                  </span>
                </button>
              )}
            </section>
          ) : (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {effectiveIsSundayEvent
                      ? `Peta Event Minggu · ${SUNDAY_EVENT_MAX_STAGES} Pos (${subject.questions.length}/${SUNDAY_EVENT_MAX_QUESTIONS} Soal Acak)`
                      : effectiveIsFridayMission
                        ? `Misi Mystery Drop Jum’at · ${subject.questions.length} Soal Acak`
                        : isSmpModule
                          ? `Peta Tantangan ${subject.shortTitle} (${subject.questions.length} Soal + Video 3D)`
                          : `Peta Petualangan Kisi-Kisi ${subject.shortTitle}`}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {effectiveIsSundayEvent
                      ? `Selesaikan tiap Pos untuk memanen koin melimpah (maks. ${configuredSundayMaxCoins.toLocaleString('id-ID')} Koin)! Tutup ${formatCountdownWib(sundayStatus.secondsUntilChange)}.`
                      : effectiveIsFridayMission
                        ? `Raih nilai minimal ${FRIDAY_MISSION_MIN_PASS_SCORE} untuk membuka hadiah ${fridayStatus.featuredItem?.name || 'Item Rahasia'}! Berakhir dalam ${formatCountdownWib(fridayStatus.secondsUntilChange)}.`
                        : isSmpModule
                          ? 'Setiap selesai menjawab akan muncul Video Animasi Penjelasan 3D agar konsep cepat dipahami.'
                          : 'Selesaikan tiap Pos dengan nilai minimal 60 untuk membuka Pos berikutnya & menantang Bos Akhir!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowKisiPreview((v) => !v)}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 self-start whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>
                    {showKisiPreview
                      ? effectiveIsSundayEvent || effectiveIsFridayMission
                        ? 'Tutup Daftar Mapel'
                        : 'Tutup Kisi-Kisi'
                      : effectiveIsSundayEvent || effectiveIsFridayMission
                        ? 'Lihat Mapel Acak'
                        : 'Lihat Kisi-Kisi'}
                  </span>
                </button>
              </div>

              {resumableDraft && (
                <div className="rounded-2xl border-2 border-sky-300 bg-sky-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Clock className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-slate-800">
                      <div className="font-display font-bold text-slate-900">
                        Sesi Belum Selesai Ditemukan
                      </div>
                      <p className="text-slate-600">
                        Kamu terakhir berada di Soal #{(resumableDraft.currentIndex || 0) + 1} (Mode{' '}
                        <span className="font-bold uppercase">{resumableDraft.examMode}</span>).
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => resumeFromDraft(resumableDraft)}
                      className="min-h-[40px] rounded-xl bg-sky-600 border-b-4 border-sky-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-500"
                    >
                      Lanjutkan Sesi Terakhir
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearQuizDraft();
                        setResumableDraft(null);
                      }}
                      className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Abaikan
                    </button>
                  </div>
                </div>
              )}

              {(effectiveIsSundayEvent || effectiveIsFridayMission) && selectedStudent && (() => {
                const eventHistory = studentOnlyResults
                  .filter((r) => r.subjectId === subject.id)
                  .slice(0, 5);
                return (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-xs sm:text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                        <CalendarDays className="h-4 w-4 text-amber-600" />
                        <span>
                          {effectiveIsSundayEvent
                            ? 'Aturan & Riwayat Event Minggu'
                            : 'Aturan & Riwayat Misi Jum’at'}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {effectiveIsSundayEvent
                          ? `Batas Harian ${configuredSundayMaxCoins.toLocaleString('id-ID')} Koin · 06:00–17:00 WIB`
                          : `Nilai Min. ${FRIDAY_MISSION_MIN_PASS_SCORE} · 00:00–23:59 WIB`}
                      </span>
                    </div>
                    {eventHistory.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        Belum ada riwayat keikutsertaanmu di event ini. Selesaikan tantangan pertama untuk melihat riwayat hasil &amp; perolehan koinmu!
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {eventHistory.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                          >
                            <div className="font-semibold text-slate-800 truncate">
                              {item.levelTitle} ·{' '}
                              <span className="text-slate-500 font-normal">
                                {new Date(item.completedAt).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono font-bold shrink-0">
                              <span className="text-sky-700">{item.score}/100</span>
                              <span className="text-amber-700">+{item.coinsEarned || 0} Koin</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {isSundayEvent && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-amber-600" />
                      <span>
                        Kuota Koin Event Minggu Hari Ini: {sundayEarnedCoins.toLocaleString('id-ID')} /{' '}
                        {configuredSundayMaxCoins.toLocaleString('id-ID')} Koin
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-emerald-900 font-mono">
                      <Percent className="h-3.5 w-3.5" />
                      Diskon Toko Aktif Lv.{studentLevelInfo.level}: -{sundayDiscountTier.discountPct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            sundayEarnedCoins > 0 ? 4 : 0,
                            Math.round((sundayEarnedCoins / configuredSundayMaxCoins) * 100),
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                  {sundayRemainingCoins === 0 && (
                    <p className="text-xs font-bold text-amber-900">
                      Hebat! Kamu sudah mencapai batas maksimal {configuredSundayMaxCoins.toLocaleString('id-ID')} Koin untuk Event Minggu ini. Jangan lupa gunakan diskon -{sundayDiscountTier.discountPct}% di Toko Avatar sebelum pukul 17:00 WIB!
                    </p>
                  )}
                </div>
              )}

              {!isSundayEvent && (completedSubjects.has(subject.id as SubjectId) || sessionCelebration?.passedPos) && (
                <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-badge-pop">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${subject.accentBgClass} text-white shadow-sm`}
                    >
                      {sessionCelebration?.isBossCleared ? (
                        <Trophy className="h-6 w-6" />
                      ) : (
                        <BookCheck className="h-6 w-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm sm:text-base font-bold text-emerald-950">
                        {sessionCelebration?.isBossCleared
                          ? `Bos Akhir ${subject.shortTitle} Berhasil Dikalahkan!`
                          : sessionCelebration?.newSubjectBadge
                            ? `Selamat! Badge Mapel ${subject.shortTitle} Baru Terbuka!`
                            : `Badge Mapel ${subject.shortTitle} Sudah Aktif di Profilmu!`}
                      </div>
                      <p className="text-xs text-emerald-800">
                        {clearedForSubject.length >= 4
                          ? `Seluruh 4 tahapan Peta Level ${subject.shortTitle} sudah tuntas.`
                          : `${clearedForSubject.length}/4 Pos Peta Level tuntas · Badge tampil berdampingan dengan Avatar 3D di Papan Peringkat.`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playVictory();
                      fireNewBadgeConfetti();
                    }}
                    className="shrink-0 min-h-[38px] rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1.5 self-start sm:self-center"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>Rayakan!</span>
                  </button>
                </div>
              )}

              {showKisiPreview && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {subject.kisiKisi.map((item) => (
                      <div key={item.code} className="rounded-xl border border-slate-200 bg-white p-3.5">
                        <div className="text-xs font-mono font-bold text-slate-500">
                          {item.code}. {item.questionRange}
                        </div>
                        <div className="mt-0.5 font-display text-sm font-bold text-slate-900">
                          {item.topic}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Stepped Adventure Map Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {levelStages.map((lvl) => {
                  const unlocked =
                    isDeveloper || isLevelUnlocked(lvl.id, clearedForSubject, effectiveIsSundayEvent);
                  const cleared = clearedForSubject.includes(lvl.id);
                  const isSelected = selectedLevelId === lvl.id;

                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sfx.playTap();
                        setSelectedLevelId(lvl.id);
                      }}
                      className={`relative rounded-2xl border-2 p-4 text-left transition flex flex-col justify-between gap-3 ${
                        !unlocked
                          ? 'border-slate-200 bg-slate-50/80 opacity-65 cursor-not-allowed'
                          : isSelected
                            ? lvl.isBoss
                              ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-400/35'
                              : `${subject.accentBorderClass} ${subject.softBgClass} ring-2 ring-sky-500/25`
                            : lvl.isBoss
                              ? 'border-amber-200 bg-amber-50/30 hover:border-amber-400'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                              !unlocked
                                ? 'bg-slate-200 text-slate-500'
                                : cleared
                                  ? 'bg-emerald-600 text-white'
                                  : lvl.isBoss
                                    ? 'bg-amber-500 text-white'
                                    : `${subject.accentBgClass} text-white`
                            }`}
                          >
                            {!unlocked ? (
                              <Lock className="h-4 w-4" />
                            ) : cleared ? (
                              <Check className="h-4 w-4" />
                            ) : lvl.isBoss ? (
                              <Sword className="h-4 w-4" />
                            ) : (
                              <MapPin className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display text-base font-bold text-slate-900 truncate">
                              {lvl.title}
                            </div>
                            <div className="text-xs text-slate-600 line-clamp-1">{lvl.subtitle}</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 pt-1 border-t border-slate-200/70">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-slate-800">
                            {lvl.questions.length} Soal
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-rose-600 font-bold">
                            <Heart className="h-3.5 w-3.5 fill-rose-500" />
                            3 Nyawa
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-700">
                          <Coins className="h-3.5 w-3.5 text-amber-500" />
                          +{lvl.rewardCoins} Koin
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 4-Mode Exam Arena Selector + Mode-Specific Configuration */}
              {!effectiveIsSundayEvent && !effectiveIsFridayMission && (
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Pilih Mode Tantangan Arena Ujian
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        {
                          id: 'practice' as ExamMode,
                          title: 'Mode Latihan',
                          desc: 'Filter topik, pilih pembahasan langsung/akhir, 0 nyawa',
                        },
                        {
                          id: 'challenge' as ExamMode,
                          title: 'Mode Tantangan',
                          desc: 'Petualangan Pos 1–3 dengan 3 nyawa & combo',
                        },
                        {
                          id: 'exam' as ExamMode,
                          title: 'Simulasi Ujian',
                          desc: 'Timer resmi, navigasi nomor & evaluasi akhir',
                        },
                        {
                          id: 'boss' as ExamMode,
                          title: 'Tantangan Bos',
                          desc: 'Tantangan Bos Akhir tingkat tinggi',
                        },
                      ] as const
                    ).map((m) => {
                      const bossLocked =
                        !isDeveloper &&
                        m.id === 'boss' &&
                        !isLevelUnlocked('boss', clearedForSubject, false);
                      const isActiveMode = examMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={bossLocked}
                          onClick={() => {
                            sfx.playTap();
                            setExamMode(m.id);
                            if (m.id === 'practice') {
                              setSelectedLevelId('komplit');
                            } else if (m.id === 'boss') {
                              setSelectedLevelId('boss');
                            } else if (selectedLevelId === 'komplit' && m.id === 'challenge') {
                              setSelectedLevelId(recommendedLevelId);
                            }
                          }}
                          className={`rounded-2xl border p-3 text-left transition ${
                            bossLocked
                              ? 'border-slate-200 bg-slate-100 opacity-55 cursor-not-allowed'
                              : isActiveMode
                                ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-500/20'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="font-display text-xs sm:text-sm font-bold text-slate-900">
                            {m.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600 leading-snug">
                            {bossLocked ? 'Selesaikan Pos 1–3 lebih dulu' : m.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {examMode === 'practice' && (
                    <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-display text-sm font-bold text-slate-900">
                          Pengaturan Mode Latihan Bebas
                        </div>
                        <span className="text-[11px] font-mono font-bold text-sky-800">
                          Tanpa Nyawa · 0 Farming XP
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-700">
                          Filter Topik / Bab ({activeQuestions.length} Soal Aktif):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setSelectedPracticeTopic('ALL');
                            }}
                            className={`min-h-[32px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                              selectedPracticeTopic === 'ALL'
                                ? 'border-sky-600 bg-sky-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            Semua Topik ({mergedSubjectQuestions.length})
                          </button>
                          {practiceTopics.map((topicName) => {
                            const count = mergedSubjectQuestions.filter(
                              (q) => q.topic === topicName,
                            ).length;
                            const active = selectedPracticeTopic === topicName;
                            return (
                              <button
                                key={topicName}
                                type="button"
                                onClick={() => {
                                  sfx.playTap();
                                  setSelectedPracticeTopic(topicName);
                                }}
                                className={`min-h-[32px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                                  active
                                    ? 'border-sky-600 bg-sky-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {topicName} ({count})
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-700">
                          Waktu Tampil Pembahasan:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setPracticeRevealTiming('immediate');
                            }}
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                              practiceRevealTiming === 'immediate'
                                ? 'border-sky-600 bg-white text-sky-900 ring-1 ring-sky-400'
                                : 'border-slate-200 bg-white/70 text-slate-600'
                            }`}
                          >
                            Pembahasan Langsung per Soal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setPracticeRevealTiming('end');
                            }}
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                              practiceRevealTiming === 'end'
                                ? 'border-sky-600 bg-white text-sky-900 ring-1 ring-sky-400'
                                : 'border-slate-200 bg-white/70 text-slate-600'
                            }`}
                          >
                            Kumpulkan &amp; Bahas di Akhir Sesi
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {examMode === 'exam' && (
                    <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-display text-sm sm:text-base font-bold text-indigo-950">
                          Briefing {activeCmsExam?.title || 'Simulasi Ujian Formal'}
                        </div>
                        <span className="font-mono text-xs font-bold text-indigo-800">
                          {activeQuestions.length} Soal ·{' '}
                          {activeCmsExam?.durationMinutes
                            ? `${activeCmsExam.durationMinutes} Menit`
                            : `${Math.max(2, Math.ceil((activeQuestions.length * 45) / 60))} Menit`}{' '}
                          · KKM {parentConfig.targetScore}
                        </span>
                      </div>
                      <ul className="space-y-1 text-xs text-indigo-900/90 leading-relaxed">
                        <li>
                          • Mode ujian menonaktifkan bantuan <strong>50:50</strong> &amp; <strong>Petunjuk</strong> dan tidak memotong nyawa hati di tengah ujian.
                        </li>
                        <li>
                          • Kamu bebas berpindah nomor lewat <strong>Peta Navigasi Soal</strong> dan menandai soal <strong>Ragu-ragu</strong> sebelum menekan Kumpulkan.
                        </li>
                        <li>
                          • Kunci &amp;{' '}
                          {activeCmsExam?.showExplanationAfter === false
                            ? 'evaluasi nilai'
                            : 'pembahasan lengkap pasca-ujian'}{' '}
                          ditampilkan setelah kamu mengumpulkan seluruh jawaban atau waktu berakhir.
                        </li>
                        {activeCmsExam?.maxAttempts ? (
                          <li>
                            • Kuota percobaan ujian ini: <strong>{cmsExamAttemptsUsed}/{activeCmsExam.maxAttempts}</strong> kali.
                            {isCmsExamAttemptCapped ? ' (Batas percobaan telah tercapai)' : ''}
                          </li>
                        ) : null}
                      </ul>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setExamMode('practice');
                      setSelectedLevelId('komplit');
                    }}
                    className={`w-full rounded-2xl border-2 p-4 text-left transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      selectedLevelId === 'komplit'
                        ? `${subject.accentBorderClass} ${subject.softBgClass} ring-2 ring-sky-500/25`
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-display text-base font-bold text-slate-900">
                        Mode Santai · Paket Komplit ({mergedSubjectQuestions.length} Soal)
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Latih seluruh soal termasuk Isian Singkat, Uraian Panduan &amp; bank soal tambahan guru tanpa batas nyawa hati.
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-sky-700 shrink-0">
                      Tanpa Batas Nyawa ✓
                    </span>
                  </button>
                </div>
              )}

              {(() => {
                const eligibility = checkXpEligibilityForAttempt(
                  studentOnlyResults,
                  subject.id,
                  selectedLevelId,
                );
                return (
                  <div
                    className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold flex items-start gap-2.5 ${
                      eligibility.eligible
                        ? 'border-sky-200 bg-sky-50/70 text-sky-900'
                        : 'border-amber-200 bg-amber-50/80 text-amber-950'
                    }`}
                  >
                    <Sparkles
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        eligibility.eligible ? 'text-sky-600' : 'text-amber-600'
                      }`}
                    />
                    <span>{eligibility.message}</span>
                  </div>
                );
              })()}

              <button
                type="button"
                disabled={isCmsExamAttemptCapped}
                onClick={() => launchLevel()}
                className={`w-full min-h-[58px] rounded-2xl ${
                  selectedLevelId === 'boss' ? 'bg-amber-500 hover:bg-amber-400' : subject.accentBgClass
                } border-b-4 border-black/25 px-6 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2`}
              >
                <span>
                  {isCmsExamAttemptCapped
                    ? 'Batas Percobaan Ujian Tercapai'
                    : `Mulai ${activeStageTitle}`}
                </span>
                {!isCmsExamAttemptCapped && <ArrowRight className="h-5 w-5" />}
              </button>
            </section>
          )}

          {/* Per-Subject Leaderboard displayed directly when clicking/opening the subject */}
          <SubjectLeaderboard
            subject={subject}
            results={results}
            students={students}
            currentStudentName={selectedStudent?.name || ''}
            gradeId={subject.gradeId || selectedStudent?.gradeId}
          />
        </main>

        {showShopModal && selectedStudent && (
          <CoinShopModal
            student={selectedStudent}
            results={results}
            studentLockToken={studentLockToken}
            onClose={() => setShowShopModal(false)}
            onStudentUpdated={onStudentUpdated}
          />
        )}
      </div>
    );
  }

  // ==================== STAGE: OUT OF HEARTS ====================
  if (stage === 'OUT_OF_HEARTS') {
    return (
      <div className="min-h-screen bg-[#F7F9FC] pb-14">
        <header className="border-b border-slate-200 bg-white pt-safe">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
            {isNavigationLocked ? (
              <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5 text-amber-600" />
                <span>Misi Pertama Wajib</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setStage('START')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Peta Level</span>
              </button>
            )}
            <span className="font-display text-base font-bold text-slate-900">
              {subject.shortTitle} · {activeStageTitle}
            </span>
            <div className="w-16" />
          </div>
        </header>

        <main className="mx-auto max-w-xl px-4 pt-10 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 text-center shadow-sm space-y-5">
            <div className="flex justify-center">
              <KakKikoAvatar
                frame={selectedStudent?.equippedFrame}
                size="lg"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-1.5 text-xs font-bold text-rose-700">
              <ShieldAlert className="h-4 w-4" />
              <span>3 Nyawa Hati Habis di Pos Ini</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Hebat Sudah Berjuang, {selectedStudent?.name || 'Jagoan'}!
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Kamu berhasil menjawab <strong className="text-slate-900">{correctPoints} poin</strong> dengan benar dan sudah mempelajari cara pengerjaannya. Yuk isi ulang 3 nyawa hati dan coba lagi!
            </p>

            <div className="flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={() => launchLevel(selectedLevelId)}
                className={`w-full min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white flex items-center justify-center gap-2 hover:brightness-105`}
              >
                <RotateCcw className="h-5 w-5" />
                <span>Coba Ulang Pos Ini (3 Nyawa Baru)</span>
              </button>

              {!effectiveIsSundayEvent && !effectiveIsFridayMission && (
                <button
                  type="button"
                  onClick={() => launchLevel('komplit', 'practice')}
                  className="w-full min-h-[50px] rounded-2xl border-2 border-slate-200 bg-white px-5 py-3 font-display text-sm font-bold text-slate-800 hover:bg-slate-50"
                >
                  Beralih ke Mode Santai (Tanpa Nyawa Hati)
                </button>
              )}

              {!isNavigationLocked && (
                <button
                  type="button"
                  onClick={() => setStage('START')}
                  className="min-h-[44px] text-sm font-semibold text-slate-500 hover:text-slate-800"
                >
                  Kembali ke Peta Level
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==================== STAGE: FINISHED (Child Profile Card + Subject Leaderboard Only) ====================
  if (stage === 'FINISHED') {
    const safeTotal = Math.max(1, totalPossiblePoints);
    const finalScore = Math.round((correctPoints / safeTotal) * 100);
    const stars = finalScore >= 85 ? 3 : finalScore >= 60 ? 2 : 1;
    const mins = Math.floor(durationSeconds / 60);
    const secs = durationSeconds % 60;
    const metTarget = finalScore >= parentConfig.targetScore;

    const coinsEarned = savedRecord?.coinsEarned ?? 0;
    const improvementDelta = savedRecord?.improvementDelta ?? 0;
    const activeFrame = selectedStudent
      ? FRAME_STYLES[selectedStudent.equippedFrame] || FRAME_STYLES.frame_default
      : FRAME_STYLES.frame_default;

    // Determine next level if cleared current pos
    const currentPosIdx = levelStages.findIndex((l) => l.id === selectedLevelId);
    const nextLevelStage =
      currentPosIdx >= 0 && currentPosIdx + 1 < levelStages.length && finalScore >= 60
        ? levelStages[currentPosIdx + 1]
        : null;

    return (
      <div className="min-h-screen bg-[#F7F9FC] pb-14">
        <header className="border-b border-slate-200 bg-white pt-safe">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setStage('START')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Peta Level</span>
            </button>
            <span className="font-display text-base font-bold text-slate-900 truncate">
              Selesai · {subject.shortTitle}
            </span>
            {selectedStudent ? (
              <button
                type="button"
                onClick={() => setShowShopModal(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-amber-900 hover:bg-amber-100"
              >
                <Coins className="h-3.5 w-3.5 text-amber-600" />
                <span>{selectedStudent.coins}</span>
              </button>
            ) : (
              <div className="w-14" />
            )}
          </div>
        </header>

        <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 space-y-6">
          {/* Child Profile Card + 3D Avatar + Session Score & Rewards */}
          <section className={`rounded-3xl border-2 p-6 sm:p-8 shadow-sm ${activeFrame.borderClass} ${activeFrame.bgClass}`}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pb-5 border-b border-slate-200/80">
              <div className="md:col-span-5">
                <RobloxAvatar3D
                  config={resolveStudentAvatar3d(
                    selectedStudent || { name: savedRecord?.studentName || 'Juara' },
                  )}
                  frame={selectedStudent?.equippedFrame}
                  emote={finalScore >= 85 ? 'cheer' : 'dance'}
                  orbitBadges={
                    effectiveIsSundayEvent || effectiveIsFridayMission
                      ? Array.from(completedSubjects)
                      : Array.from(new Set([...Array.from(completedSubjects), subject.id as SubjectId]))
                  }
                  levelBadge={{
                    level: studentLevelInfo.level,
                    title: studentLevelInfo.title,
                    badgeName: studentLevelInfo.badgeName,
                    colorHex: studentLevelInfo.colorHex,
                  }}
                  hideSukmaBranding={isSmp}
                  heightClass="h-52 sm:h-56"
                />
              </div>

              <div className="md:col-span-7 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${activeFrame.badgeClass}`}
                    title={activeFrame.label}
                  >
                    <FrameMiniEmblem
                      frame={selectedStudent?.equippedFrame || 'frame_default'}
                      className="h-6 w-6"
                    />
                  </div>
                  <div className="text-left min-w-0">
                    <div
                      className={`flex flex-wrap items-center gap-1.5 text-xs font-bold ${
                        isDarkThemedFrame(selectedStudent?.equippedFrame)
                          ? 'text-cyan-200'
                          : 'text-slate-500'
                      }`}
                    >
                      <span>Kartu Profil Juara · {activeFrame.label}</span>
                      {!isSmp &&
                        hasEquippedSukmaItem(
                          resolveStudentAvatar3d(
                            selectedStudent || { name: savedRecord?.studentName || 'Juara' },
                          ),
                          selectedStudent?.equippedFrame,
                        ) && (
                          <span
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900"
                            title="Atribut Resmi SUKMA"
                          >
                            <SukmaLogoBadge size={16} showText={false} />
                            <span>SUKMA</span>
                          </span>
                        )}
                    </div>
                    <h1
                      className={`font-display text-2xl sm:text-3xl font-bold truncate ${
                        isDarkThemedFrame(selectedStudent?.equippedFrame)
                          ? 'text-white'
                          : 'text-slate-900'
                      }`}
                    >
                      {selectedStudent?.name ||
                        savedRecord?.studentName ||
                        (isSmp ? 'Penjelajah Sains' : 'Petualang PintarVerse')}
                    </h1>
                    <div
                      className={`mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold ${
                        isDarkThemedFrame(selectedStudent?.equippedFrame)
                          ? 'text-slate-200'
                          : 'text-slate-600'
                      }`}
                    >
                      <span>{subject.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeStageTitle}</span>
                      {achievedRank && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-mono font-bold ${
                              isDarkThemedFrame(selectedStudent?.equippedFrame)
                                ? 'text-cyan-300'
                                : 'text-sky-600'
                            }`}
                          >
                            Peringkat Sesi #{achievedRank}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-9 w-9 ${
                        s <= stars
                          ? 'fill-amber-400 text-amber-500 drop-shadow-sm'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  className={`font-display text-xl sm:text-2xl font-bold ${
                    isDarkThemedFrame(selectedStudent?.equippedFrame)
                      ? 'text-white'
                      : 'text-slate-900'
                  }`}
                >
                  {finalScore >= 85
                    ? 'Luar Biasa, Juara Hebat!'
                    : finalScore >= 60
                      ? 'Pos Berhasil Ditaklukkan!'
                      : 'Hebat Sudah Berusaha! Yuk Pelajari Lagi!'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 border border-amber-300 px-3 py-1 font-mono text-xs font-bold text-amber-900">
                    <Coins className="h-3.5 w-3.5 text-amber-600" />
                    +{coinsEarned} Koin
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1 font-mono text-xs font-bold ${
                      effectiveIsSundayEvent ||
                      effectiveIsFridayMission ||
                      savedRecord?.xpCappedReason ||
                      !xpEligibility.eligible
                        ? 'bg-slate-100 border-slate-300 text-slate-700'
                        : 'bg-sky-100 border-sky-200 text-sky-900'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5 text-sky-600" />
                    +
                    {effectiveIsSundayEvent || effectiveIsFridayMission
                      ? 0
                      : savedRecord?.xpEarned ?? (xpEligibility.eligible ? xp : 0)}{' '}
                    XP
                    {effectiveIsSundayEvent
                      ? ' (Event Koin Minggu)'
                      : effectiveIsFridayMission
                        ? ' (Mystery Drop Jum’at)'
                        : savedRecord?.xpCappedReason || !xpEligibility.eligible
                          ? ' (Sudah Diklaim 1x)'
                          : ''}
                  </span>
                </div>
              </div>

              {syncStatus === 'syncing' && (
                <div className="rounded-2xl border border-sky-300 bg-sky-50 px-4 py-3 text-xs sm:text-sm font-bold text-sky-900 flex items-center gap-2.5">
                  <RefreshCw className="h-4 w-4 text-sky-600 animate-spin shrink-0" />
                  <span>Menunggu Konfirmasi Server... Sedang mengamankan nilai &amp; koinmu.</span>
                </div>
              )}

              {syncStatus === 'confirmed' && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      {guestMode && !selectedStudent
                        ? 'Sesi Mode Tamu Selesai · Koin uji coba ditambahkan sementara. Buat profil permanen agar progres tidak hilang!'
                        : 'Terkonfirmasi Server ✓ · Hasil & koin tersimpan permanen.'}
                    </span>
                  </span>
                  {savedRecord?.id && !(guestMode && !selectedStudent) && (
                    <span className="font-mono text-[11px] text-emerald-700">{savedRecord.id}</span>
                  )}
                </div>
              )}

              {syncStatus === 'pending_local' && (
                <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CloudOff className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Tersimpan Lokal · Belum Tersinkron ke Server</div>
                      <p className="text-xs text-amber-900 mt-0.5">
                        {submitError || 'Koneksi terputus sebelum server mengonfirmasi.'} Koin baru masuk setelah sinkron berhasil.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleRetrySync}
                    className="min-h-[40px] rounded-xl bg-amber-600 border-b-4 border-amber-800 px-3.5 py-1.5 font-display text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Kirim Ulang (Retry)</span>
                  </button>
                </div>
              )}

              {syncStatus === 'rejected' && submitError && (
                <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-bold text-rose-900">
                  {submitError}
                </div>
              )}

              {effectiveIsSundayEvent && (
                <div className="space-y-2">
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
                    {savedRecord?.coinsCappedReason === 'event_cap_5000'
                      ? `Kuota maksimal ${configuredSundayMaxCoins.toLocaleString('id-ID')} Koin Event Minggu sudah terpenuhi! Gunakan diskon Toko Avatar sebelum pukul 17:00 WIB.`
                      : `Total perolehan Koin Event Minggu hari ini: ${sundayEarnedCoins.toLocaleString('id-ID')} / ${configuredSundayMaxCoins.toLocaleString('id-ID')} Koin (0 XP agar ranking kelas tetap adil).`}
                  </div>
                  {isSundayAllStagesCleared(selectedStudent?.clearedLevels?.[SUNDAY_EVENT_ID]) && (
                    <div className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 to-amber-50 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-2.5">
                      <Gift className="h-5 w-5 text-emerald-600 shrink-0" />
                      <span>
                        Selamat! 5/5 Pos Event Minggu tuntas — {sundayStatus.rewardBundle.title} ({sundayStatus.rewardBundle.subtitle}) resmi terbuka di koleksimu!
                      </span>
                    </div>
                  )}
                </div>
              )}

              {effectiveIsFridayMission && (
                <div
                  className={`rounded-2xl border-2 px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2.5 ${
                    finalScore >= FRIDAY_MISSION_MIN_PASS_SCORE
                      ? 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-sky-50 text-emerald-950'
                      : 'border-amber-300 bg-amber-50 text-amber-950'
                  }`}
                >
                  <Gift className="h-5 w-5 shrink-0 text-rose-600" />
                  <span>
                    {finalScore >= FRIDAY_MISSION_MIN_PASS_SCORE
                      ? `Luar Biasa! Hadiah Misi Jum’at "${fridayStatus.featuredItem?.name || 'Item Rahasia'}" (+${coinsEarned} Koin) otomatis terbuka & tersimpan di Koleksi Avatar 3D kamu!`
                      : `Nilai minimal ${FRIDAY_MISSION_MIN_PASS_SCORE}/100 untuk membuka hadiah "${fridayStatus.featuredItem?.name || 'Item Rahasia'}". Yuk coba lagi sekarang!`}
                  </span>
                </div>
              )}

              {!effectiveIsSundayEvent &&
                !effectiveIsFridayMission &&
                (savedRecord?.xpCappedReason || !xpEligibility.eligible) && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
                  Agar peringkat kelas tetap adil, tambahan XP hanya diberikan 1x setelah menyelesaikan mapel/tahap ini. Nilai terbaik &amp; bonus koin latihan tetap aktif!
                </div>
              )}

              {sessionLevelTransition && (
                <div className="rounded-2xl border-2 border-sky-300 bg-sky-50 px-4 py-3 flex items-center gap-3 text-sky-950 animate-badge-pop">
                  <Sparkles className="h-5 w-5 text-sky-600 shrink-0" />
                  <div className="text-sm font-bold">
                    Naik Level! Kamu naik dari Lv.{sessionLevelTransition.before} ke Lv.
                    {sessionLevelTransition.after} ({sessionLevelTransition.title}) · Lencana{' '}
                    {sessionLevelTransition.badgeName} terbuka!
                  </div>
                </div>
              )}

              {(finalScore === 100 ||
                newlyUnlockedBadges.length > 0 ||
                (sessionCelebration &&
                  (sessionCelebration.newSubjectBadge || sessionCelebration.passedPos))) && (
                <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 animate-badge-pop">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                        finalScore === 100 ? 'bg-amber-500' : subject.accentBgClass
                      } text-white shadow-sm`}
                    >
                      {sessionCelebration?.isBossCleared || finalScore === 100 ? (
                        <Trophy className="h-6 w-6" />
                      ) : (
                        <BookCheck className="h-6 w-6" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-display text-base font-bold text-slate-900">
                        {finalScore === 100
                          ? 'Skor Sempurna 100/100!'
                          : sessionCelebration?.newSubjectBadge
                            ? `Badge Mapel ${subject.shortTitle} Terbuka!`
                            : newlyUnlockedBadges.length > 0
                              ? `Lencana Baru Terbuka: ${newlyUnlockedBadges.map((b) => b.title).join(', ')}!`
                              : sessionCelebration?.isBossCleared
                                ? `Bos Akhir ${subject.shortTitle} Takluk!`
                                : `${sessionCelebration?.levelTitle} Tuntas!`}
                      </div>
                      <p className="text-xs text-slate-700">
                        {newlyUnlockedBadges.length > 0
                          ? `Lencana baru: ${newlyUnlockedBadges.map((b) => b.title).join(' · ')}. `
                          : ''}
                        {sessionCelebration?.newSubjectBadge
                          ? `Badge ${subject.shortTitle} sekarang terpajang di samping Avatar 3D kamu di Papan Peringkat.`
                          : 'Pencapaian hebat! Terus pertahankan semangat belajarmu.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playVictory();
                      if (finalScore === 100) {
                        firePerfectScoreConfetti();
                      } else {
                        fireNewBadgeConfetti();
                      }
                    }}
                    className="shrink-0 min-h-[38px] rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>Rayakan Lagi!</span>
                  </button>
                </div>
              )}

              {improvementDelta > 0 && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 flex items-center gap-3 text-emerald-950">
                  <TrendingUp className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div className="text-sm font-bold">
                    Makin Jago! Nilai kamu naik +{improvementDelta} poin dari rekor terbaik sebelumnya (+30 Koin Bonus)!
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs font-semibold text-slate-500">Nilai Akhir</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {finalScore}/100
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs font-semibold text-slate-500">Skor Benar</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                    {correctPoints}/{safeTotal}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs font-semibold text-slate-500">Combo Terbaik</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600">
                    {maxStreak}x
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs font-semibold text-slate-500">Waktu</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-800">
                    {mins}m {secs}d
                  </div>
                </div>
              </div>

              <div
                className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
                  metTarget
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-amber-200 bg-amber-50/70 text-amber-950'
                }`}
              >
                <Target className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm space-y-0.5">
                  <div className="font-bold">
                    {submitting
                      ? 'Menunggu konfirmasi server untuk koin, progres level, dan papan peringkat...'
                      : syncStatus === 'pending_local'
                        ? `Hasil (${finalScore}/100) tersimpan di antrean lokal. Ketuk "Kirim Ulang (Retry)" saat koneksi stabil agar tersinkron ke ${parentConfig.parentName}.`
                        : syncStatus === 'rejected'
                          ? 'Sesi tidak dapat dicatat karena melewati aturan jadwal/event server.'
                          : metTarget
                            ? `Selamat! Nilai ${finalScore}/100 melampaui target belajar (${parentConfig.targetScore}/100) & terkonfirmasi tersimpan untuk ${parentConfig.parentName}.`
                            : `Nilai ${finalScore}/100 hampir mencapai target (${parentConfig.targetScore}/100). Yuk ulang topik yang masih perlu dilatih!`}
                  </div>
                  {parentConfig.encouragementNote && (
                    <p className="text-xs opacity-90">
                      Pesan {parentConfig.parentName}: “{parentConfig.encouragementNote}”
                    </p>
                  )}
                </div>
              </div>

              {/* Kak Kiko AI Personalized Motivation Card */}
              <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/65 p-4 flex items-start gap-3.5">
                <img
                  src={MASCOT_OWL_IMAGE}
                  alt="Kak Kiko"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-2xl border border-sky-200 bg-white object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800">
                      <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                      <span>{isSmp ? 'Catatan Pembina Sains AI' : 'Pesan Semangat Kak Kiko'}</span>
                    </span>
                    {!aiMotivationLoading && (
                      <button
                        type="button"
                        onClick={async () => {
                          sfx.playTap();
                          setAiMotivationLoading(true);
                          setAiMotivationError(null);
                          try {
                            const retryHeaders: Record<string, string> = {
                              'Content-Type': 'application/json',
                            };
                            if (studentLockToken) retryHeaders['x-student-token'] = studentLockToken;
                            const r = await apiFetch('/api/ai/motivation', {
                              method: 'POST',
                              headers: retryHeaders,
                              body: JSON.stringify({
                                studentId: selectedStudent?.id,
                                studentName:
                                  selectedStudent?.name ||
                                  (isSmp ? 'Penjelajah Sains' : 'Petualang PintarVerse'),
                                subjectTitle: subject.shortTitle,
                                levelTitle: activeStageTitle,
                                score: finalScore,
                                correctCount: correctPoints,
                                totalGraded: safeTotal,
                                maxStreak,
                                improvementDelta,
                                coinsEarned,
                                strongTopics: savedRecord?.strongTopics || [],
                                weakTopics: savedRecord?.weakTopics || [],
                              }),
                            });
                            const j = await r.json().catch(() => ({}));
                            if (r.ok && typeof j.message === 'string' && j.message.trim()) {
                              setAiMotivation(j.message.trim());
                            } else {
                              setAiMotivationError(j?.error || 'Gagal memuat pesan AI.');
                            }
                          } catch {
                            setAiMotivationError('Gagal memuat pesan AI.');
                          } finally {
                            setAiMotivationLoading(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-50 shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Pesan Baru</span>
                      </button>
                    )}
                  </div>

                  {aiMotivationLoading ? (
                    <div className="space-y-1.5 py-1">
                      <div className="h-3.5 w-5/6 rounded bg-sky-200/60 animate-pulse" />
                      <div className="h-3.5 w-3/4 rounded bg-sky-200/50 animate-pulse" />
                    </div>
                  ) : aiMotivation ? (
                    <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed">
                      “{aiMotivation}”
                    </p>
                  ) : aiMotivationError ? (
                    <p className="text-xs text-slate-600">{aiMotivationError}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {guestMode && !selectedStudent && onRequestSaveGuestProfile && (
                  <button
                    type="button"
                    onClick={onRequestSaveGuestProfile}
                    className="min-h-[48px] rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 border-b-4 border-indigo-900 px-4 py-2.5 font-display text-sm font-bold text-white hover:brightness-105 flex items-center gap-2 transition whitespace-nowrap"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" />
                    <span>Buat Profil Permanen &amp; Simpan Koin</span>
                  </button>
                )}

                {selectedStudent && (
                  <button
                    type="button"
                    onClick={() => setShowRankShareModal(true)}
                    className="min-h-[48px] rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 border-b-4 border-rose-700 px-4 py-2.5 font-display text-sm font-bold text-white hover:brightness-105 flex items-center gap-2 transition whitespace-nowrap"
                  >
                    <Gift className="h-4 w-4 shrink-0" />
                    <span>
                      Kado Share Peringkat {achievedRank ? `(#${achievedRank})` : ''}
                    </span>
                  </button>
                )}

                {selectedStudent && (
                  <button
                    type="button"
                    onClick={() => setShowShopModal(true)}
                    className="min-h-[48px] rounded-xl bg-amber-500 border-b-4 border-amber-700 px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-amber-400 flex items-center gap-2 transition whitespace-nowrap"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" />
                    <span>Desain Avatar 3D &amp; Toko ({selectedStudent.coins})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onGoHome('#koleksi-lencana')}
                  className="min-h-[48px] rounded-xl bg-slate-900 px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-slate-800 flex items-center gap-2 transition whitespace-nowrap"
                >
                  <Award className="h-4 w-4 shrink-0" />
                  <span>Koleksi Badge &amp; Medali ({studentEarnedBadges.length})</span>
                </button>
              </div>
            </div>
          </section>

          {showRankShareModal && (
            <RankShare3DModal
              isOpen={showRankShareModal}
              subjectLabel={`Peringkat ${subject.shortTitle}`}
              results={results}
              student={selectedStudent}
              targetScore={parentConfig.targetScore}
              onClose={() => setShowRankShareModal(false)}
              entry={{
                rank: achievedRank || 1,
                id: savedRecord?.id || 'session-rank',
                studentId: selectedStudent?.id,
                studentName:
                  selectedStudent?.name ||
                  savedRecord?.studentName ||
                  (isSmp ? 'Penjelajah Sains' : 'Petualang PintarVerse'),
                subjectId: subject.id,
                subjectTitle: subject.shortTitle,
                mode: activeMode,
                levelId: selectedLevelId,
                levelTitle: activeStageTitle,
                score: finalScore,
                rankingPoints:
                  savedRecord?.rankingPoints ??
                  finalScore + Math.min(20, Math.max(0, maxStreak) * 2),
                improvementDelta,
                coinsEarned,
                correctCount: correctPoints,
                totalGraded: safeTotal,
                xpEarned: xp,
                maxStreak,
                durationSeconds,
                stars,
                completedAt: savedRecord?.completedAt || new Date().toISOString(),
                equippedFrame: selectedStudent?.equippedFrame,
                avatar3d: resolveStudentAvatar3d(
                  selectedStudent || { name: savedRecord?.studentName || 'Juara' },
                ),
                completedSubjects:
                  effectiveIsSundayEvent || effectiveIsFridayMission
                    ? Array.from(completedSubjects)
                    : Array.from(new Set([...Array.from(completedSubjects), subject.id as SubjectId])),
                earnedBadgeCount: (effectiveIsSundayEvent || effectiveIsFridayMission
                  ? completedSubjects
                  : new Set([...Array.from(completedSubjects), subject.id as SubjectId])
                ).size,
              }}
            />
          )}

          {/* Updated Subject Leaderboard */}
          <SubjectLeaderboard
            subject={subject}
            results={results}
            students={students}
            currentStudentName={selectedStudent?.name || savedRecord?.studentName || ''}
            highlightResultId={savedRecord?.id}
            gradeId={subject.gradeId || selectedStudent?.gradeId}
            compact
          />

          {/* Post-Exam / Deferred Practice Explanation Accordion */}
          {examReviewItems.length > 0 &&
            (examMode === 'practice' || activeCmsExam?.showExplanationAfter !== false) && (
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Pembahasan Lengkap Pasca-Ujian / Akhir Sesi
                    </h2>
                    <p className="text-xs text-slate-600">
                      Bandingkan jawabanmu dengan kunci jawaban dan langkah penyelesaian tiap nomor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setShowPostExamReview((v) => !v);
                    }}
                    className="min-h-[40px] rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100 inline-flex items-center gap-1.5"
                  >
                    <span>
                      {showPostExamReview
                        ? 'Tutup Pembahasan'
                        : `Lihat Pembahasan (${examReviewItems.length} Soal)`}
                    </span>
                    {showPostExamReview ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {showPostExamReview && (
                  <div className="space-y-3 pt-1">
                    {examReviewItems.map((item, idx) => (
                      <div
                        key={item.question.id}
                        className={`rounded-2xl border p-4 space-y-2 ${
                          item.isCorrect
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-amber-200 bg-amber-50/50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                          <span className="text-slate-700">
                            No. {idx + 1} · {item.question.topic}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 ${
                              item.isCorrect
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.isCorrect ? 'Benar ✓' : `Skor ${item.earned}/${item.possible}`}
                          </span>
                        </div>
                        <p className="font-display text-sm font-bold text-slate-900">
                          {item.question.prompt}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                            <span className="font-bold text-slate-500">Jawaban Kamu: </span>
                            <span className="font-semibold text-slate-900">{item.userSummary}</span>
                          </div>
                          <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2">
                            <span className="font-bold text-emerald-700">Kunci Jawaban: </span>
                            <span className="font-semibold text-slate-900">{item.correctSummary}</span>
                          </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs text-slate-700 leading-relaxed">
                          <span className="font-bold text-slate-900">Pembahasan: </span>
                          {item.question.steps && item.question.steps.length > 0
                            ? item.question.steps.join(' → ')
                            : item.question.explanation}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

          {/* Topic breakdown + Academy recommendation */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 mb-3">
              Rincian Penguasaan Kisi-Kisi
            </h2>
            <div className="space-y-2.5">
              {Object.entries(topicStats).map(([topic, stat]) => {
                const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 100;
                const isGood = pct >= 75;
                return (
                  <div
                    key={topic}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isGood ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-amber-600" />
                      )}
                      <span className="text-sm font-semibold text-slate-800 truncate">{topic}</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 font-mono text-sm font-bold tabular-nums">
                      <span className={isGood ? 'text-emerald-700' : 'text-amber-700'}>
                        {stat.correct}/{stat.total} ({pct}%)
                      </span>
                      {!isGood && !effectiveIsSundayEvent && !effectiveIsFridayMission && onOpenAcademyTopic && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            onOpenAcademyTopic(subject.id as SubjectId, topic);
                          }}
                          className="font-sans inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100"
                        >
                          <GraduationCap className="h-3.5 w-3.5" />
                          <span>Pelajari di Academy</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Replay & Next Level actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            {nextLevelStage && (
              <button
                type="button"
                onClick={() => launchLevel(nextLevelStage.id)}
                className="flex-1 min-h-[54px] rounded-2xl bg-emerald-600 border-b-4 border-emerald-800 px-6 py-3 font-display text-base font-bold text-white flex items-center justify-center gap-2 hover:bg-emerald-500"
              >
                <span>Lanjut {nextLevelStage.title}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => launchLevel(selectedLevelId)}
              className={`flex-1 min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white flex items-center justify-center gap-2`}
            >
              <RotateCcw className="h-5 w-5" />
              <span>Mainkan Lagi</span>
            </button>
            <button
              type="button"
              disabled={isNavigationLocked}
              onClick={() => onGoHome()}
              className="flex-1 min-h-[54px] rounded-2xl border-2 border-slate-200 bg-white px-6 py-3 font-display text-base font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Home className="h-5 w-5" />
              <span>{submitting ? 'Menyimpan...' : 'Kembali ke Arena'}</span>
            </button>
          </div>
        </main>

        {showShopModal && selectedStudent && (
          <CoinShopModal
            student={selectedStudent}
            results={results}
            studentLockToken={studentLockToken}
            onClose={() => setShowShopModal(false)}
            onStudentUpdated={onStudentUpdated}
          />
        )}
      </div>
    );
  }

  // ==================== STAGE: PLAYING ====================
  const deferredAnsweredCount = activeSessionRevealDeferred
    ? activeQuestions.filter((q) => isDraftQuestionAnswered(q, examDraftAnswers[q.id])).length
    : currentIndex + (answered ? 1 : 0);
  const progressPct = Math.round((deferredAnsweredCount / Math.max(1, activeQuestions.length)) * 100);
  const isCurrentFlagged = Boolean(
    currentQuestion && flaggedQuestionIds.includes(currentQuestion.id),
  );
  const typeLabelMap: Record<QuizQuestion['type'], string> = {
    pilihan_ganda: 'Pilihan Ganda',
    pilihan_ganda_kompleks: 'Pilihan Ganda Kompleks',
    benar_salah: 'Benar atau Salah',
    menjodohkan: 'Menjodohkan 5 Pasang',
    isian: 'Isian Singkat',
    uraian_panduan: 'Tantangan Uraian',
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] pb-16">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto max-w-4xl px-4 py-2.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            {isNavigationLocked ? (
              <span
                title="Selesaikan misi pertamamu terlebih dahulu"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-amber-50 text-amber-700"
              >
                <Lock className="h-4 w-4" />
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowExitConfirmModal(true)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                aria-label="Keluar dari sesi"
              >
                <X className="h-5 w-5" />
              </button>
            )}

            <div className="flex-1 max-w-md">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                <span className="truncate">
                  {subject.shortTitle} ·{' '}
                  {examMode === 'exam'
                    ? 'Simulasi Ujian'
                    : examMode === 'practice'
                      ? 'Latihan'
                      : selectedLevelId === 'komplit'
                        ? 'Komplit'
                        : selectedLevelId === 'boss'
                          ? 'Bos Akhir'
                          : selectedLevelId.toUpperCase()}
                </span>
                <span className="font-mono tabular-nums">
                  {currentIndex + 1}/{activeQuestions.length}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${
                    selectedLevelId === 'boss' ? 'bg-amber-500' : subject.accentBgClass
                  } transition-all duration-300`}
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0 font-mono text-xs sm:text-sm font-bold tabular-nums">
              {examMode === 'exam' && examSecondsLeft > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 border ${
                    examSecondsLeft <= 60
                      ? 'border-rose-300 bg-rose-50 text-rose-700 animate-pulse'
                      : 'border-sky-200 bg-sky-50 text-sky-800'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {String(Math.floor(examSecondsLeft / 60)).padStart(2, '0')}:
                  {String(examSecondsLeft % 60).padStart(2, '0')}
                </span>
              )}
              {hasHearts && (
                <div className="flex items-center gap-0.5" title={`Nyawa hati tersisa: ${hearts}/3`}>
                  {[1, 2, 3].map((h) => (
                    <Heart
                      key={h}
                      className={`h-4 w-4 transition ${
                        h <= hearts
                          ? 'fill-rose-500 text-rose-600'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  ))}
                </div>
              )}
              <span className="inline-flex items-center gap-1 text-amber-600" title="Combo Beruntun">
                <Flame className="h-4 w-4 fill-amber-500 text-amber-600" />
                {streak}x
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1 text-sky-700"
                title={
                  xpEligibility.eligible
                    ? 'XP Sesi Ini'
                    : 'XP mapel/tahap ini sudah diklaim 1x (latihan tetap adil)'
                }
              >
                <Sparkles className="h-4 w-4 text-sky-600" />
                {xpEligibility.eligible ? xp : '0 (1x/Mapel)'}
              </span>
              {onToggleDarkMode && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDarkMode}
                  aria-label={isDarkMode ? 'Pindah ke Mode Terang' : 'Pindah ke Mode Gelap'}
                  onClick={() => {
                    sfx.playTap();
                    onToggleDarkMode();
                  }}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                >
                  {isDarkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-5 sm:px-6 sm:pt-7 space-y-4">
        {activeSessionRevealDeferred && (
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-display font-bold text-slate-900">
                Navigasi Nomor Soal ({deferredAnsweredCount}/{activeQuestions.length} Dijawab
                {flaggedQuestionIds.length > 0 ? ` · ${flaggedQuestionIds.length} Ragu-ragu` : ''})
              </div>
              <button
                type="button"
                onClick={() => setShowExamSubmitModal(true)}
                className="min-h-[34px] rounded-xl bg-emerald-600 border-b-2 border-emerald-800 px-3 py-1 font-display text-xs font-bold text-white hover:bg-emerald-500 inline-flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Kumpulkan &amp; Nilai</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeQuestions.map((qItem, qIdx) => {
                const isDone = isDraftQuestionAnswered(qItem, examDraftAnswers[qItem.id]);
                const isFlagged = flaggedQuestionIds.includes(qItem.id);
                const isHere = qIdx === currentIndex;
                return (
                  <button
                    key={qItem.id}
                    type="button"
                    onClick={() => goToQuestionIndex(qIdx)}
                    className={`h-8 min-w-[34px] rounded-lg border px-2 font-mono text-xs font-bold transition ${
                      isHere
                        ? 'border-sky-600 bg-sky-600 text-white ring-2 ring-sky-300'
                        : isFlagged
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : isDone
                            ? 'border-emerald-400 bg-emerald-100 text-emerald-900'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                    title={
                      isFlagged
                        ? `No. ${qIdx + 1} (Ditandai Ragu-ragu)`
                        : isDone
                          ? `No. ${qIdx + 1} (Sudah Dijawab)`
                          : `No. ${qIdx + 1} (Belum Dijawab)`
                    }
                  >
                    {qIdx + 1}
                    {isFlagged ? '*' : ''}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <div className="flex items-center gap-2">
              <span>Soal No. {currentQuestion.number}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700">{typeLabelMap[currentQuestion.type]}</span>
            </div>

            {!answered && examMode !== 'exam' && (
              <div className="flex items-center gap-2">
                {currentQuestion.type === 'pilihan_ganda' && (
                  <button
                    type="button"
                    disabled={fiftyLeft <= 0 || hiddenOptionIds.length > 0}
                    onClick={useFiftyFifty}
                    className="min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                  >
                    50:50 ({fiftyLeft})
                  </button>
                )}
                <button
                  type="button"
                  disabled={hintLeft <= 0 || hintVisible}
                  onClick={useHint}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-40 whitespace-nowrap"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Petunjuk ({hintLeft})</span>
                </button>
              </div>
            )}
          </div>

          {currentQuestion.storyPassage && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-amber-50/50 p-4">
              <div className="font-display text-sm font-bold text-slate-900">
                {currentQuestion.storyPassage.title}
              </div>
              <p className="mt-1.5 text-sm sm:text-base text-slate-700 leading-relaxed">
                {currentQuestion.storyPassage.text}
              </p>
            </div>
          )}

          <VisualAidDiagram type={currentQuestion.visualAid} />

          {currentQuestion.imageUrl && /^(https?:\/\/|\/assets\/)/i.test(currentQuestion.imageUrl) && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <img
                src={currentQuestion.imageUrl}
                alt={`Ilustrasi soal ${currentQuestion.number}`}
                className="max-h-72 w-full rounded-xl object-contain bg-white"
              />
            </div>
          )}

          <h2 className="mt-4 font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          {hintVisible && (
            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              <HelpCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-bold">
                  {isSmp ? 'Petunjuk Sains: ' : 'Petunjuk Kak Kiko: '}
                </span>
                {currentQuestion.hint}
              </div>
            </div>
          )}

          {!activeSessionRevealDeferred && !answered && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  void requestSocraticHint(currentQuestion);
                }}
                disabled={socraticState.loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {socraticState.loading ? 'Tutor AI sedang berpikir...' : 'Tanya Tutor AI (Petunjuk Bertahap)'}
              </button>
              {socraticState.questionId === currentQuestion.id && socraticState.hintText && (
                <button
                  type="button"
                  onClick={resetSocraticHint}
                  className="text-[11px] font-semibold text-slate-400 hover:text-slate-600"
                >
                  Tutup
                </button>
              )}
            </div>
          )}

          {socraticState.questionId === currentQuestion.id && socraticState.hintText && (
            <div className="mt-2.5 flex items-start gap-2.5 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 p-3.5 text-sm text-indigo-950 dark:text-indigo-100">
              <Sparkles className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
              <div>
                <span className="font-bold">Tutor AI Kak Kiko: </span>
                {socraticState.hintText}
              </div>
            </div>
          )}

          <div className="mt-6">
            {currentQuestion.type === 'pilihan_ganda' && currentQuestion.options && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.options.map((opt) => {
                  const isHidden = hiddenOptionIds.includes(opt.id);
                  const isSelected = selectedSingle === opt.id;
                  const isRightOpt = opt.id === currentQuestion.correctOptionId;

                  let tileStyle =
                    activeSessionRevealDeferred && isSelected
                      ? 'border-sky-600 bg-sky-50 text-sky-950 ring-2 ring-sky-400/30'
                      : 'border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-800';
                  if (answered) {
                    if (isRightOpt) {
                      tileStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                    } else if (isSelected && !isRightOpt) {
                      tileStyle = 'border-rose-500 bg-rose-50 text-rose-950';
                    } else {
                      tileStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={(!activeSessionRevealDeferred && answered) || isHidden}
                      onClick={() => handleSelectSingle(opt.id)}
                      className={`min-h-[64px] rounded-2xl border-2 border-b-4 p-4 text-left flex items-center gap-3.5 transition active:translate-y-0.5 ${tileStyle} ${
                        isHidden ? 'opacity-20 pointer-events-none' : ''
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                          answered && isRightOpt
                            ? 'bg-emerald-600 text-white'
                            : answered && isSelected && !isRightOpt
                              ? 'bg-rose-600 text-white'
                              : activeSessionRevealDeferred && isSelected
                                ? 'bg-sky-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="text-base font-semibold leading-snug">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQuestion.type === 'pilihan_ganda_kompleks' && currentQuestion.options && (
              <div className="space-y-4">
                <p className="text-xs font-bold text-slate-500">
                  Ketuk semua pilihan yang benar (bisa lebih dari satu), lalu tekan Cek Jawaban!
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuestion.options.map((opt) => {
                    const isPicked = selectedMulti.includes(opt.id);
                    const isCorrectOpt = (currentQuestion.correctOptionIds || []).includes(opt.id);

                    let tileStyle = isPicked
                      ? 'border-sky-500 bg-sky-50 text-sky-950'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800';

                    if (answered) {
                      if (isCorrectOpt) {
                        tileStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                      } else if (isPicked && !isCorrectOpt) {
                        tileStyle = 'border-rose-500 bg-rose-50 text-rose-950';
                      } else {
                        tileStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={answered}
                        onClick={() => handleToggleMulti(opt.id)}
                        className={`min-h-[64px] rounded-2xl border-2 border-b-4 p-4 text-left flex items-center gap-3.5 transition ${tileStyle}`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 ${
                            isPicked || (answered && isCorrectOpt)
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                        <span className="text-base font-semibold leading-snug">
                          <span className="font-mono mr-1.5 text-slate-500">{opt.id}.</span>
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {!answered && !activeSessionRevealDeferred && (
                  <button
                    type="button"
                    disabled={selectedMulti.length === 0}
                    onClick={handleSubmitMulti}
                    className={`w-full min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white disabled:opacity-40 transition`}
                  >
                    Cek Jawaban ({selectedMulti.length} dipilih)
                  </button>
                )}
              </div>
            )}

            {currentQuestion.type === 'benar_salah' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { value: true, label: 'BENAR (B)', Icon: CheckCircle2 },
                  { value: false, label: 'SALAH (S)', Icon: XCircle },
                ].map(({ value, label, Icon }) => {
                  const isPicked = selectedBool === value;
                  const isRight = currentQuestion.correctBoolean === value;
                  let style =
                    activeSessionRevealDeferred && isPicked
                      ? 'border-sky-600 bg-sky-50 text-sky-950 ring-2 ring-sky-400/30'
                      : 'border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-800';
                  if (answered) {
                    if (isRight) style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                    else if (isPicked) style = 'border-rose-500 bg-rose-50 text-rose-900';
                    else style = 'border-slate-200 bg-slate-50 text-slate-400';
                  }

                  return (
                    <button
                      key={String(value)}
                      type="button"
                      disabled={!activeSessionRevealDeferred && answered}
                      onClick={() => handleSelectBool(value)}
                      className={`min-h-[84px] rounded-2xl border-2 border-b-4 p-5 flex items-center justify-center gap-3 font-display text-xl font-bold transition active:translate-y-0.5 ${style}`}
                    >
                      <Icon className="h-7 w-7 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQuestion.type === 'menjodohkan' && currentQuestion.pairs && (
              <div className="space-y-4">
                <p className="text-xs font-bold text-slate-500">
                  Ketuk satu kartu di kiri, lalu ketuk pasangannya di kanan! (Ketuk lagi jika ingin mengubah)
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2.5">
                    {currentQuestion.pairs.map((pair, idx) => {
                      const assignedRight = matchedPairs[pair.id];
                      const isActive = activeLeftId === pair.id;
                      const isRightMatch = answered && assignedRight === pair.right;
                      const isWrongMatch = answered && assignedRight !== pair.right;

                      return (
                        <button
                          key={pair.id}
                          type="button"
                          disabled={answered}
                          onClick={() => handleTapLeftPair(pair.id)}
                          className={`w-full min-h-[58px] rounded-2xl border-2 p-3.5 text-left flex items-center justify-between gap-3 transition ${
                            isRightMatch
                              ? 'border-emerald-500 bg-emerald-50'
                              : isWrongMatch
                                ? 'border-rose-500 bg-rose-50'
                                : isActive
                                  ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-400/40'
                                  : assignedRight
                                    ? 'border-slate-300 bg-slate-50'
                                    : 'border-slate-200 bg-white hover:border-sky-300'
                          }`}
                        >
                          <span className="text-sm font-semibold text-slate-800 leading-snug">
                            {pair.left}
                          </span>
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                              assignedRight ? PAIR_BADGE_STYLES[idx % PAIR_BADGE_STYLES.length] : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    {shuffledRightItems.map((rightText) => {
                      const ownerIdx = currentQuestion.pairs!.findIndex(
                        (p) => matchedPairs[p.id] === rightText,
                      );
                      const ownerPair = ownerIdx >= 0 ? currentQuestion.pairs![ownerIdx] : null;
                      const isCorrectOwner = answered && ownerPair?.right === rightText;

                      return (
                        <button
                          key={rightText}
                          type="button"
                          disabled={answered}
                          onClick={() => handleTapRightPair(rightText)}
                          className={`w-full min-h-[58px] rounded-2xl border-2 p-3.5 text-left flex items-center justify-between gap-3 transition ${
                            answered && isCorrectOwner
                              ? 'border-emerald-500 bg-emerald-50'
                              : answered && ownerPair && !isCorrectOwner
                                ? 'border-rose-500 bg-rose-50'
                                : activeLeftId
                                  ? 'border-sky-300 bg-white hover:bg-sky-50'
                                  : ownerPair
                                    ? 'border-slate-300 bg-slate-50'
                                    : 'border-slate-200 bg-white'
                          }`}
                        >
                          <span className="text-sm font-bold text-slate-900 leading-snug">
                            {rightText}
                          </span>
                          {ownerIdx >= 0 && (
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                PAIR_BADGE_STYLES[ownerIdx % PAIR_BADGE_STYLES.length]
                              }`}
                            >
                              {ownerIdx + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!answered && !activeSessionRevealDeferred && (
                  <button
                    type="button"
                    disabled={Object.keys(matchedPairs).length < currentQuestion.pairs.length}
                    onClick={handleSubmitMatching}
                    className={`w-full min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white disabled:opacity-40 transition`}
                  >
                    Cek Semua Pasangan ({Object.keys(matchedPairs).length}/{currentQuestion.pairs.length})
                  </button>
                )}
              </div>
            )}

            {currentQuestion.type === 'isian' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    inputMode={currentQuestion.inputMode || 'text'}
                    disabled={answered}
                    value={isianText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIsianText(val);
                      if (activeSessionRevealDeferred && currentQuestion) {
                        updateQuestionDraft(currentQuestion.id, { isianText: val });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !answered && !activeSessionRevealDeferred) handleSubmitIsian();
                    }}
                    placeholder={currentQuestion.placeholder || 'Ketik jawabanmu...'}
                    className="flex-1 min-h-[54px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:bg-slate-50"
                  />
                  {!answered && !activeSessionRevealDeferred && (
                    <button
                      type="button"
                      disabled={!isianText.trim()}
                      onClick={() => handleSubmitIsian()}
                      className={`min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white disabled:opacity-40 whitespace-nowrap`}
                    >
                      Kirim Jawaban
                    </button>
                  )}
                </div>

                {!answered && currentQuestion.quickChips && currentQuestion.quickChips.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-500 mb-2">
                      Atau ketuk pilihan cepat di iPad:
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {currentQuestion.quickChips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleSubmitIsian(chip)}
                          className="min-h-[46px] rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-800 hover:border-sky-400 hover:bg-sky-50 active:scale-[0.98] transition"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentQuestion.type === 'uraian_panduan' && (
              <div className="space-y-4">
                <textarea
                  rows={3}
                  disabled={answered}
                  value={uraianText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUraianText(val);
                    if (activeSessionRevealDeferred && currentQuestion) {
                      updateQuestionDraft(currentQuestion.id, { uraianText: val });
                    }
                  }}
                  placeholder="Tuliskan jawaban atau langkahmu di sini (boleh singkat)..."
                  className="w-full rounded-2xl border-2 border-slate-200 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:bg-slate-50"
                />

                {!uraianRevealed && !answered && !activeSessionRevealDeferred && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setUraianRevealed(true);
                    }}
                    className={`w-full min-h-[54px] rounded-2xl ${subject.accentBgClass} border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white`}
                  >
                    Lihat Kunci & Cocokkan Jawabanku
                  </button>
                )}

                {uraianRevealed && !answered && (
                  <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/70 p-4 space-y-3">
                    <div className="text-sm font-bold text-slate-900">Contoh Jawaban Tepat:</div>
                    <p className="text-sm text-slate-800 leading-relaxed bg-white rounded-xl p-3 border border-slate-200">
                      {currentQuestion.sampleAnswer}
                    </p>
                    {currentQuestion.keyChecklist && (
                      <ul className="space-y-1 text-xs sm:text-sm text-slate-700">
                        {currentQuestion.keyChecklist.map((chk) => (
                          <li key={chk} className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>{chk}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleUraianSelfCheck(true)}
                        className="min-h-[50px] rounded-xl bg-emerald-600 border-b-4 border-emerald-800 px-4 py-2.5 font-display text-sm font-bold text-white"
                      >
                        Jawabanku Sudah Sesuai ✓
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUraianSelfCheck(false)}
                        className="min-h-[50px] rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 font-display text-sm font-bold text-slate-700"
                      >
                        Masih Perlu Belajar Lagi
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {answered && (() => {
            let answerSummary = '';
            if (currentQuestion.type === 'pilihan_ganda' && currentQuestion.options) {
              const found = currentQuestion.options.find((o) => o.id === currentQuestion.correctOptionId);
              answerSummary = found ? `${found.id}. ${found.text}` : currentQuestion.correctOptionId || '';
            } else if (currentQuestion.type === 'pilihan_ganda_kompleks' && currentQuestion.options) {
              const ids = currentQuestion.correctOptionIds || [];
              answerSummary = currentQuestion.options
                .filter((o) => ids.includes(o.id))
                .map((o) => `${o.id}. ${o.text}`)
                .join(' · ');
            } else if (currentQuestion.type === 'benar_salah') {
              answerSummary = currentQuestion.correctBoolean ? 'BENAR (B)' : 'SALAH (S)';
            } else if (currentQuestion.type === 'menjodohkan' && currentQuestion.pairs) {
              answerSummary = currentQuestion.pairs
                .map((p, idx) => `(${idx + 1}) ${p.right}`)
                .join(' · ');
            } else if (currentQuestion.type === 'isian' && currentQuestion.acceptedAnswers) {
              answerSummary = currentQuestion.acceptedAnswers[0];
            } else if (currentQuestion.type === 'uraian_panduan') {
              answerSummary = currentQuestion.sampleAnswer || '';
            }

            return (
              <div
                className={`mt-6 rounded-2xl border-2 p-4 sm:p-5 ${
                  lastCorrect
                    ? 'border-emerald-300 bg-emerald-50/80'
                    : 'border-amber-300 bg-amber-50/80'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <KakKikoAvatar
                    frame={selectedStudent?.equippedFrame}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-slate-900">
                        {lastCorrect ? (
                          <>
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                            <span>
                              {effectiveIsSundayEvent
                                ? `Benar! (+${getSundayStageBlueprint(selectedLevelId).coinPerCorrect} Koin Minggu · 0 XP)`
                                : effectiveIsFridayMission
                                  ? 'Benar! (Misi Jum’at · 0 XP)'
                                  : `Benar! (+${lastPointsEarned * 10} XP · +5 Koin)`}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-5 w-5 text-amber-600 shrink-0" />
                            <span>
                              {currentQuestion.type === 'menjodohkan'
                                ? `Cocok ${lastPointsEarned} dari ${currentQuestion.pairs?.length} pasang!`
                                : 'Hampir tepat! Yuk pelajari cara pengerjaannya:'}
                            </span>
                          </>
                        )}
                      </div>

                      {lostHeartThisTurn && hasHearts && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700">
                          <Heart className="h-3.5 w-3.5 fill-rose-500" />
                          <span>-1 Nyawa ({hearts}/3 tersisa)</span>
                        </span>
                      )}
                    </div>

                    {(lastCorrect ? currentQuestion.funReactionCorrect : currentQuestion.funReactionWrong) && (
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        “{lastCorrect ? currentQuestion.funReactionCorrect : currentQuestion.funReactionWrong}”
                      </p>
                    )}

                    {answerSummary && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                        <span className="font-bold text-emerald-700">Kunci Jawaban: </span>
                        <span className="font-semibold text-slate-900">{answerSummary}</span>
                      </div>
                    )}

                    <div className="mt-3 rounded-xl border border-slate-200 bg-white/90 p-3.5">
                      <div className="font-display text-sm font-bold text-slate-900 mb-1.5">
                        Cara Pengerjaan & Penyelesaian:
                      </div>
                      {currentQuestion.steps && currentQuestion.steps.length > 0 ? (
                        <ol className="space-y-1.5 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
                          {currentQuestion.steps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {currentQuestion.explanation}
                        </p>
                      )}
                    </div>

                    {currentQuestion.videoScene && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setShowVideoModal(true);
                        }}
                        className="mt-3 w-full sm:w-auto min-h-[44px] rounded-xl bg-gradient-to-r from-indigo-600 via-sky-600 to-cyan-600 border-b-4 border-indigo-900 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white shadow-sm hover:brightness-105 active:translate-y-0.5 transition inline-flex items-center justify-center gap-2"
                      >
                        <Play className="h-4 w-4 fill-white shrink-0" />
                        <span>Tonton Video Animasi Penjelasan 3D</span>
                      </button>
                    )}

                    {!lastCorrect && !activeSessionRevealDeferred && (
                      <div className="mt-3 space-y-2.5">
                        {!aiTutorState.data && (
                          <button
                            type="button"
                            disabled={aiTutorState.loading}
                            onClick={() => {
                              sfx.playTap();
                              void requestKakKikoTutor(
                                currentQuestion,
                                lastSelectedSummary,
                                answerSummary,
                              );
                            }}
                            className="w-full sm:w-auto min-h-[44px] rounded-xl border border-sky-300 bg-white px-4 py-2 font-display text-xs sm:text-sm font-bold text-sky-800 shadow-sm hover:bg-sky-50 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition"
                          >
                            <Sparkles className="h-4 w-4 text-sky-600 shrink-0" />
                            <span>
                              {aiTutorState.loading
                                ? 'Kak Kiko sedang membedah soal...'
                                : 'Tanya Kak Kiko (Bedah Soal + Latihan Mirip)'}
                            </span>
                          </button>
                        )}

                        {aiTutorState.error && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                            {aiTutorState.error}
                          </div>
                        )}

                        {aiTutorState.data && (
                          <div className="rounded-2xl border-2 border-sky-200 bg-white p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 font-display text-sm font-bold text-sky-900">
                                <Sparkles className="h-4 w-4 text-sky-600" />
                                <span>Bedah Langkah Kak Kiko AI</span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm font-semibold text-slate-800">
                              {aiTutorState.data.encouragement}
                            </p>

                            {aiTutorState.data.steps.length > 0 && (
                              <ol className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-decimal list-inside bg-sky-50/70 rounded-xl p-3">
                                {aiTutorState.data.steps.map((st, idx) => (
                                  <li key={idx}>{st}</li>
                                ))}
                              </ol>
                            )}

                            {aiTutorState.data.tip && (
                              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                                Tips Cepat: {aiTutorState.data.tip}
                              </div>
                            )}

                            {aiTutorState.data.warmupQuestion && (
                              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2">
                                <div className="text-xs font-bold text-indigo-900">
                                  Coba Soal Pemanasan Mirip:
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                                  {aiTutorState.data.warmupQuestion.prompt}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {aiTutorState.data.warmupQuestion.options.map((opt) => {
                                    const picked = aiTutorState.warmupPicked;
                                    const isPicked = picked === opt.id;
                                    const isAns =
                                      opt.id === aiTutorState.data?.warmupQuestion?.correctOptionId;
                                    const cls = picked
                                      ? isAns
                                        ? 'border-emerald-400 bg-emerald-100 text-emerald-950 font-bold'
                                        : isPicked
                                          ? 'border-rose-400 bg-rose-100 text-rose-950'
                                          : 'border-slate-200 bg-white text-slate-500'
                                      : 'border-indigo-200 bg-white text-slate-800 hover:bg-indigo-100';
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        disabled={Boolean(picked)}
                                        onClick={() => {
                                          sfx.playTap();
                                          setAiTutorState((prev) => ({
                                            ...prev,
                                            warmupPicked: opt.id,
                                          }));
                                        }}
                                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${cls}`}
                                      >
                                        <span className="font-bold mr-1.5">{opt.id}.</span>
                                        {opt.text}
                                      </button>
                                    );
                                  })}
                                </div>
                                {aiTutorState.warmupPicked && (
                                  <div className="text-xs font-semibold text-indigo-900 pt-1">
                                    {aiTutorState.warmupPicked ===
                                    aiTutorState.data.warmupQuestion.correctOptionId
                                      ? 'Benar! '
                                      : `Belum tepat (kunci: ${aiTutorState.data.warmupQuestion.correctOptionId}). `}
                                    {aiTutorState.data.warmupQuestion.explanation}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className={`mt-4 w-full min-h-[54px] rounded-2xl ${
                    hasHearts && hearts <= 0 ? 'bg-rose-600' : subject.accentBgClass
                  } border-b-4 border-black/25 px-6 py-3 font-display text-base font-bold text-white flex items-center justify-center gap-2 hover:brightness-105 active:translate-y-0.5 transition`}
                >
                  <span>
                    {hasHearts && hearts <= 0
                      ? 'Nyawa Hati Habis · Lihat Ringkasan Pos'
                      : currentIndex + 1 < activeQuestions.length
                        ? 'Lanjut ke Soal Berikutnya'
                        : 'Lihat Kartu Profil & Papan Peringkat!'}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            );
          })()}
          {activeSessionRevealDeferred && (
            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => goToQuestionIndex(currentIndex - 1)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFlagCurrentQuestion}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition ${
                    isCurrentFlagged
                      ? 'border-amber-400 bg-amber-100 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="h-4 w-4" />
                  <span>{isCurrentFlagged ? 'Ditandai Ragu' : 'Ragu-ragu'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleNextQuestion}
                className={`min-h-[46px] rounded-xl ${
                  currentIndex + 1 < activeQuestions.length
                    ? subject.accentBgClass
                    : 'bg-emerald-600'
                } border-b-4 border-black/25 px-5 py-2 font-display text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 hover:brightness-105`}
              >
                <span>
                  {currentIndex + 1 < activeQuestions.length
                    ? 'Soal Berikutnya'
                    : 'Kumpulkan & Nilai'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </main>

      {showExitConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Keluar Sesi"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Keluar dari Sesi Sekarang?
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Progres sesi ini belum dikirim ke server. Jika keluar, jawaban sesi ini akan direset.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirmModal(false)}
                className="min-h-[42px] rounded-xl bg-sky-600 border-b-4 border-sky-800 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-sky-500"
              >
                Lanjutkan Mengerjakan
              </button>
              <button
                type="button"
                onClick={() => {
                  clearQuizDraft();
                  setShowExitConfirmModal(false);
                  setStage('START');
                }}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Keluar ke Peta
              </button>
            </div>
          </div>
        </div>
      )}

      {showExamSubmitModal && (() => {
        const totalCount = activeQuestions.length;
        const unansweredCount = Math.max(0, totalCount - deferredAnsweredCount);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Kumpulkan Jawaban"
          >
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
              <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Kumpulkan &amp; Nilai Sekarang?
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
                  <div className="font-mono text-lg font-bold text-emerald-700">
                    {deferredAnsweredCount}
                  </div>
                  <div className="font-semibold text-emerald-900">Dijawab</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                  <div className="font-mono text-lg font-bold text-amber-700">
                    {flaggedQuestionIds.length}
                  </div>
                  <div className="font-semibold text-amber-900">Ragu-ragu</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <div className="font-mono text-lg font-bold text-slate-700">
                    {unansweredCount}
                  </div>
                  <div className="font-semibold text-slate-700">Kosong</div>
                </div>
              </div>
              {(unansweredCount > 0 || flaggedQuestionIds.length > 0) && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                  Masih ada {unansweredCount} soal kosong dan {flaggedQuestionIds.length} soal ditandai ragu-ragu. Kamu masih bisa memeriksa ulang sebelum nilai dikunci.
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowExamSubmitModal(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Periksa Kembali
                </button>
                <button
                  type="button"
                  onClick={batchGradeAndFinishDeferred}
                  className="min-h-[44px] rounded-xl bg-emerald-600 border-b-4 border-emerald-800 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-emerald-500"
                >
                  Ya, Kumpulkan Sekarang
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {currentQuestion && (
        <InteractiveVideoExplanationModal
          open={showVideoModal}
          question={currentQuestion}
          selectedLabel={lastSelectedSummary}
          isCorrect={lastCorrect}
          onClose={() => setShowVideoModal(false)}
        />
      )}
    </div>
  );
}
