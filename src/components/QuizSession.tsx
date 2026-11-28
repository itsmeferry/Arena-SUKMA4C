import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookCheck,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  Heart,
  HelpCircle,
  Home,
  Lightbulb,
  Lock,
  MapPin,
  Moon,
  Palette,
  Percent,
  RotateCcw,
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
  DEFAULT_AVATAR_3D,
  FRAME_STYLES,
  FREE_AVATAR_OPTIONS,
  SKIN_TONE_OPTIONS,
  hasEquippedSukmaItem,
  isDarkThemedFrame,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { MASCOT_OWL_IMAGE, getSubjectById } from '../data/subjects';
import {
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_MAX_COINS,
  SUNDAY_EVENT_MAX_QUESTIONS,
  SUNDAY_EVENT_MAX_STAGES,
  formatCountdownWib,
  getDiscountTierForLevel,
  getStudentSundayEventEarnedCoins,
  getSundayEventStatus,
  getSundayStageBlueprint,
} from '../data/sundayEvent';
import type {
  AddStudentResult,
  AnySubjectConfig,
  Avatar3DConfig,
  LeaderboardEntry,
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
import { areSetsEqual, isIsianCorrect } from '../utils/grading';
import { buildSubjectLevelMap, isLevelUnlocked } from '../utils/levelMap';
import {
  checkXpEligibilityForAttempt,
  computeFairSubjectXpSummary,
  getLevelInfo,
} from '../utils/leveling';
import { sfx } from '../utils/sound';
import { CoinShopModal } from './CoinShopModal';
import { FrameMiniEmblem, KakKikoAvatar } from './KakKikoAvatar';
import { RankShare3DModal } from './RankShare3DModal';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { SubjectLeaderboard } from './SubjectLeaderboard';
import { SukmaLogoBadge } from './SukmaLogoBadge';
import { VisualAidDiagram } from './VisualAidDiagram';

interface QuizSessionProps {
  subject: AnySubjectConfig;
  isSundayEvent?: boolean;
  customStages?: LevelStage[];
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  studentLockToken?: string | null;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
  ) => Promise<AddStudentResult>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onGoHome: (hash?: string) => void;
  onSwitchSubject?: (subjectId: SubjectId) => void;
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

export function QuizSession({
  subject,
  isSundayEvent = false,
  customStages,
  parentConfig,
  results,
  students,
  selectedStudent,
  studentLockToken,
  isDarkMode = false,
  onToggleDarkMode,
  onAddStudent,
  onStudentUpdated,
  onGoHome,
  onSwitchSubject,
  onResultSaved,
}: QuizSessionProps) {
  const [sundayClockMs, setSundayClockMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isSundayEvent) return;
    const timer = window.setInterval(() => {
      setSundayClockMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSundayEvent]);

  const sundayStatus = useMemo(
    () => getSundayEventStatus(new Date(sundayClockMs)),
    [sundayClockMs],
  );

  const levelStages = useMemo(
    () =>
      isSundayEvent && customStages && customStages.length > 0
        ? customStages
        : buildSubjectLevelMap(subject as SubjectConfig),
    [isSundayEvent, customStages, subject],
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
  const scheduleStatus = useMemo(() => {
    if (isSundayEvent || subject.id === SUNDAY_EVENT_ID) {
      return {
        subjectId: 'matematika' as SubjectId,
        scheduleDay: {
          dayIndex: -1,
          examDate: sundayStatus.eventDateIso,
          unlockDate: sundayStatus.eventDateIso,
          dayLabel: 'Minggu Spesial · 06:00–17:00 WIB',
          subjects: [],
        },
        isDateReached: sundayStatus.isActive,
        isCompleted: false,
        missingPrereqs: [] as SubjectId[],
        isUnlocked: sundayStatus.isActive,
        statusKind: (sundayStatus.isActive ? 'ready' : 'date_locked') as
          | 'completed'
          | 'ready'
          | 'prereq_locked'
          | 'date_locked',
      };
    }
    return getSubjectScheduleStatus(
      subject.id as SubjectId,
      completedSubjects,
      parentConfig.enforceSchedule !== false,
    );
  }, [isSundayEvent, subject.id, sundayStatus, completedSubjects, parentConfig.enforceSchedule]);

  const sundayEarnedCoins = useMemo(
    () => getStudentSundayEventEarnedCoins(studentOnlyResults, sundayStatus.eventDateIso),
    [studentOnlyResults, sundayStatus.eventDateIso],
  );
  const sundayRemainingCoins = Math.max(0, SUNDAY_EVENT_MAX_COINS - sundayEarnedCoins);
  const studentEarnedBadges = useMemo(
    () =>
      selectedStudent
        ? evaluateAchievements(studentOnlyResults, parentConfig.targetScore, selectedStudent).filter((b) => b.earned)
        : [],
    [selectedStudent, studentOnlyResults, parentConfig.targetScore],
  );

  const recommendedLevelId = useMemo<LevelId>(() => {
    for (const st of levelStages) {
      if (isLevelUnlocked(st.id, clearedForSubject, isSundayEvent) && !clearedForSubject.includes(st.id)) {
        return st.id;
      }
    }
    if (isSundayEvent) {
      return clearedForSubject.includes('pos-4') ? 'boss' : 'pos-1';
    }
    return clearedForSubject.includes('pos-3') ? 'boss' : 'pos-1';
  }, [levelStages, clearedForSubject, isSundayEvent]);

  const [stage, setStage] = useState<Stage>('START');
  const [selectedLevelId, setSelectedLevelId] = useState<LevelId>(recommendedLevelId);
  const [showKisiPreview, setShowKisiPreview] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [nameWarning, setNameWarning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineAvatar, setInlineAvatar] = useState<Avatar3DConfig>({ ...DEFAULT_AVATAR_3D });
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [pendingInlineConfirm, setPendingInlineConfirm] = useState<{
    name: string;
    preview: NonNullable<AddStudentResult['existingPreview']>;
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
  const studentLevelInfo = useMemo(() => getLevelInfo(studentFairXp), [studentFairXp]);
  const sundayDiscountTier = useMemo(
    () => getDiscountTierForLevel(studentLevelInfo.level),
    [studentLevelInfo.level],
  );

  // Sync recommended level when switching child roster if current choice is locked
  useEffect(() => {
    if (!isLevelUnlocked(selectedLevelId, clearedForSubject, isSundayEvent)) {
      setSelectedLevelId(recommendedLevelId);
    }
  }, [clearedForSubject, recommendedLevelId, selectedLevelId, isSundayEvent]);

  const activeStageMeta = useMemo(
    () => levelStages.find((l) => l.id === selectedLevelId) || null,
    [levelStages, selectedLevelId],
  );

  const activeMode: 'inti' | 'lengkap' =
    selectedLevelId === 'komplit' || selectedLevelId === 'boss' ? 'lengkap' : 'inti';

  const activeStageTitle =
    selectedLevelId === 'komplit'
      ? `Paket Komplit (${subject.questions.length} Soal)`
      : activeStageMeta?.title || 'Pos 1 · Gerbang Kisi-Kisi';

  const hasHearts = selectedLevelId !== 'komplit';

  const xpEligibility = useMemo(() => {
    if (isSundayEvent) {
      return {
        eligible: false,
        reason: 'subject_completed' as const,
        message:
          'Event Minggu khusus panen KOIN ekstra (maks. 5.000 koin/anak) tanpa tambahan XP agar persaingan Level kelas tetap adil!',
      };
    }
    return selectedStudent
      ? checkXpEligibilityForAttempt(studentOnlyResults, subject.id, selectedLevelId)
      : { eligible: true, reason: 'ok' as const, message: '' };
  }, [isSundayEvent, selectedStudent, studentOnlyResults, subject.id, selectedLevelId]);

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

  // Power-ups (2 each per session)
  const [fiftyLeft, setFiftyLeft] = useState(2);
  const [hintLeft, setHintLeft] = useState(2);
  const [hiddenOptionIds, setHiddenOptionIds] = useState<string[]>([]);
  const [hintVisible, setHintVisible] = useState(false);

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

  // Result persistence & rank state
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

  const activeQuestions: QuizQuestion[] = useMemo(() => {
    if (selectedLevelId === 'komplit') {
      return subject.questions;
    }
    return activeStageMeta?.questions || subject.questions;
  }, [subject.questions, selectedLevelId, activeStageMeta]);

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

  const resetQuestionInputs = () => {
    setSelectedSingle(null);
    setSelectedMulti([]);
    setSelectedBool(null);
    setIsianText('');
    setUraianText('');
    setUraianRevealed(false);
    setActiveLeftId(null);
    setMatchedPairs({});
    setHiddenOptionIds([]);
    setHintVisible(false);
    setAnswered(false);
    setLastCorrect(false);
    setLastPointsEarned(0);
    setLostHeartThisTurn(false);
  };

  const launchLevel = (overrideLevelId?: LevelId) => {
    if (!selectedStudent) {
      setNameWarning(true);
      sfx.playWrong();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!scheduleStatus.isUnlocked) {
      sfx.playWrong();
      return;
    }
    setNameWarning(false);
    const targetLevel = overrideLevelId || selectedLevelId;
    if (overrideLevelId) {
      setSelectedLevelId(overrideLevelId);
    }

    sfx.playTap();
    setCurrentIndex(0);
    setHearts(3);
    setXp(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectPoints(0);
    setTotalPossiblePoints(0);
    setTopicStats({});
    setFiftyLeft(2);
    setHintLeft(2);
    setStartedAt(Date.now());
    setSavedRecord(null);
    setSubmitError(null);
    setAchievedRank(null);
    setSessionLevelTransition(null);
    resetQuestionInputs();
    if (targetLevel === 'komplit') {
      setHearts(3);
    }
    setStage('PLAYING');

    // Broadcast real-time live ticker notification when a child starts practicing a subject
    const stageTitleForLive =
      targetLevel === 'komplit'
        ? `Paket Komplit (${subject.questions.length} Soal)`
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
  };

  const recordOutcome = (topic: string, earned: number, possible: number) => {
    const isSuccess = earned === possible;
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
  };

  const handleSelectSingle = (optionId: string) => {
    if (answered || !currentQuestion) return;
    setSelectedSingle(optionId);
    const isCorrect = optionId === currentQuestion.correctOptionId;
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1);
  };

  const handleToggleMulti = (optionId: string) => {
    if (answered) return;
    sfx.playTap();
    setSelectedMulti((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
    );
  };

  const handleSubmitMulti = () => {
    if (answered || !currentQuestion || selectedMulti.length === 0) return;
    const isCorrect = areSetsEqual(selectedMulti, currentQuestion.correctOptionIds || []);
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1);
  };

  const handleSelectBool = (val: boolean) => {
    if (answered || !currentQuestion) return;
    setSelectedBool(val);
    const isCorrect = val === currentQuestion.correctBoolean;
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1);
  };

  const handleTapLeftPair = (leftId: string) => {
    if (answered) return;
    sfx.playTap();
    if (matchedPairs[leftId]) {
      const next = { ...matchedPairs };
      delete next[leftId];
      setMatchedPairs(next);
      setActiveLeftId(leftId);
      return;
    }
    setActiveLeftId((prev) => (prev === leftId ? null : leftId));
  };

  const handleTapRightPair = (rightText: string) => {
    if (answered) return;
    sfx.playTap();
    const existingOwner = Object.entries(matchedPairs).find(([, r]) => r === rightText)?.[0];
    if (!activeLeftId) {
      if (existingOwner) {
        const next = { ...matchedPairs };
        delete next[existingOwner];
        setMatchedPairs(next);
      }
      return;
    }
    const next = { ...matchedPairs };
    if (existingOwner) {
      delete next[existingOwner];
    }
    next[activeLeftId] = rightText;
    setMatchedPairs(next);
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
    recordOutcome(currentQuestion.topic, correctCount, currentQuestion.pairs.length);
  };

  const handleSubmitIsian = (overrideText?: string) => {
    if (answered || !currentQuestion) return;
    const val = overrideText !== undefined ? overrideText : isianText;
    if (!val.trim()) return;
    setIsianText(val);
    const isCorrect = isIsianCorrect(val, currentQuestion.acceptedAnswers);
    recordOutcome(currentQuestion.topic, isCorrect ? 1 : 0, 1);
  };

  const handleUraianSelfCheck = (understood: boolean) => {
    if (answered || !currentQuestion) return;
    recordOutcome(currentQuestion.topic, understood ? 1 : 0, 1);
  };

  const useFiftyFifty = () => {
    if (answered || fiftyLeft <= 0 || !currentQuestion || currentQuestion.type !== 'pilihan_ganda') return;
    const wrongIds = (currentQuestion.options || [])
      .filter((o) => o.id !== currentQuestion.correctOptionId)
      .map((o) => o.id);
    const toHide = shuffleArray(wrongIds).slice(0, 2);
    setHiddenOptionIds(toHide);
    setFiftyLeft((prev) => prev - 1);
    sfx.playTap();
  };

  const useHint = () => {
    if (hintVisible || hintLeft <= 0) return;
    setHintVisible(true);
    setHintLeft((prev) => prev - 1);
    sfx.playTap();
  };

  const finishQuiz = async () => {
    const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    setDurationSeconds(elapsed);
    setStage('FINISHED');
    sfx.playVictory();

    const safeTotal = Math.max(1, totalPossiblePoints);
    const finalScore = Math.round((correctPoints / safeTotal) * 100);
    const stars = finalScore >= 85 ? 3 : finalScore >= 60 ? 2 : 1;
    const wasSubjectCompletedBefore = isSundayEvent
      ? false
      : completedSubjects.has(subject.id as SubjectId);
    const isPassedPos = finalScore >= 60;
    const isBossCleared = selectedLevelId === 'boss' && isPassedPos;

    setSessionCelebration({
      newSubjectBadge: !wasSubjectCompletedBefore && !isSundayEvent,
      passedPos: isPassedPos,
      isBossCleared,
      levelTitle: activeStageTitle,
    });

    const strongTopics: string[] = [];
    const weakTopics: string[] = [];
    Object.entries(topicStats).forEach(([topic, stat]) => {
      const ratio = stat.total > 0 ? stat.correct / stat.total : 1;
      if (ratio >= 0.75) {
        strongTopics.push(topic);
      } else {
        weakTopics.push(topic);
      }
    });

    const uraianCount = activeQuestions.filter((q) => q.type === 'uraian_panduan').length;
    const playerName = selectedStudent?.name || 'Juara Kelas 4';

    const effectiveLocalXp = xpEligibility.eligible ? xp : 0;
    const localRecord: QuizResultRecord = {
      id: `res-${Date.now()}`,
      studentId: selectedStudent?.id,
      studentName: playerName,
      subjectId: subject.id,
      subjectTitle: subject.title,
      mode: activeMode,
      levelId: selectedLevelId,
      levelTitle: activeStageTitle,
      score: finalScore,
      correctCount: correctPoints,
      totalGraded: safeTotal,
      stars,
      xpEarned: effectiveLocalXp,
      xpStatus: xpEligibility.eligible ? 'completed_first_attempt' : 'repeat_no_xp',
      xpCappedReason:
        isSundayEvent || xpEligibility.eligible || xpEligibility.reason === 'ok'
          ? undefined
          : xpEligibility.reason,
      maxStreak,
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

    if (finalScore === 100) {
      firePerfectScoreConfetti();
    } else if (!wasSubjectCompletedBefore || newlyEarned.length > 0 || isBossCleared) {
      fireNewBadgeConfetti();
    } else if (isPassedPos) {
      firePassConfetti();
    }

    setSavedRecord(localRecord);
    setSubmitting(true);
    setAiMotivation(null);
    setAiMotivationError(null);
    setAiMotivationLoading(true);

    let resolvedRecord = localRecord;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) {
        headers['x-student-token'] = studentLockToken;
      }
      const res = await apiFetch('/api/results', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...localRecord,
          newlyUnlockedBadgeTitles: newlyEarned.map((b) => b.title),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const authoritativeRecord: QuizResultRecord = json.savedResult || localRecord;
        resolvedRecord = authoritativeRecord;
        setSavedRecord(authoritativeRecord);
        if (typeof json.subjectRank === 'number') {
          setAchievedRank(json.subjectRank);
        }
        if (json.levelBefore && json.levelInfo && json.levelInfo.level > json.levelBefore.level) {
          setSessionLevelTransition({
            before: json.levelBefore.level,
            after: json.levelInfo.level,
            title: json.levelInfo.title,
            badgeName: json.levelInfo.badgeName,
          });
        }
        onResultSaved(authoritativeRecord, json.student);
      } else if (res.status === 403) {
        const errJson = await res.json().catch(() => ({}));
        setSubmitError(
          errJson?.error ||
            'Waktu Event Spesial Minggu (06:00–17:00 WIB) sudah berakhir. Sesi ini tidak dapat disimpan.',
        );
      } else {
        onResultSaved(localRecord);
      }
    } catch {
      onResultSaved(localRecord);
    } finally {
      setSubmitting(false);
    }

    // Request personalized AI motivation message based on final score & progress
    try {
      const aiRes = await apiFetch('/api/ai/motivation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: playerName,
          subjectTitle: subject.shortTitle,
          levelTitle: activeStageTitle,
          score: finalScore,
          correctCount: correctPoints,
          totalGraded: safeTotal,
          maxStreak,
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

  const handleNextQuestion = () => {
    sfx.playTap();
    if (hasHearts && hearts <= 0) {
      setStage('OUT_OF_HEARTS');
      return;
    }
    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      resetQuestionInputs();
    } else {
      finishQuiz();
    }
  };

  // ==================== STAGE: START (Roster + Peta Level + Subject Leaderboard) ====================
  if (stage === 'START') {
    return (
      <div className="min-h-screen bg-[#F7F9FC] pb-14">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => onGoHome()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.98] transition"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="whitespace-nowrap">Semua Mapel</span>
            </button>

            <span className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              {subject.shortTitle} · Kelas 4 SD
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
                      <span className="font-bold text-slate-900">Kak Kiko:</span> “Taklukkan Pos 1 sampai Bos Akhir pakai 3 nyawa hati, lalu kumpulkan koin untuk menghias Avatar 3D &amp; bingkai eksklusifmu!”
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
                  })() : (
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
                        if (res.needsConfirm && res.existingPreview) {
                          sfx.playTap();
                          setPendingInlineConfirm({ name: cleaned, preview: res.existingPreview });
                          return;
                        }
                        if (res.student) {
                          sfx.playVictory();
                          setPendingInlineConfirm(null);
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
                        {SKIN_TONE_OPTIONS.map((tone) => (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setInlineAvatar((prev) => ({ ...prev, skinTone: tone.id }));
                            }}
                            className={`min-h-[30px] rounded-lg border px-2 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
                              inlineAvatar.skinTone === tone.id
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
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={registering}
                              onClick={async () => {
                                setRegistering(true);
                                const confirmRes = await onAddStudent(
                                  pendingInlineConfirm.name,
                                  inlineAvatar,
                                  true,
                                );
                                setRegistering(false);
                                if (confirmRes.student) {
                                  sfx.playVictory();
                                  setPendingInlineConfirm(null);
                                  setInlineName('');
                                  setNameWarning(false);
                                } else {
                                  setRegisterError(confirmRes.error || 'Gagal melanjutkan profil.');
                                }
                              }}
                              className="min-h-[36px] rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                            >
                              Ya, Lanjutkan!
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingInlineConfirm(null)}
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
          {!selectedStudent || !scheduleStatus.isUnlocked ? (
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
                    {isSundayEvent
                      ? 'Event Spesial Minggu · Buka Pukul 06:00 – 17:00 WIB'
                      : `Jadwal Resmi ASAS · ${scheduleStatus.scheduleDay.dayLabel}`}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {!selectedStudent
                      ? `Masukkan Namamu Dulu untuk Membuka ${subject.shortTitle}`
                      : isSundayEvent
                        ? sundayStatus.phase === 'closed_after_today'
                          ? 'Event Minggu Hari Ini Sudah Berakhir (17:00 WIB)'
                          : `Event Minggu Berkah Koin Belum Dibuka, ${selectedStudent.name}`
                        : scheduleStatus.missingPrereqs.length > 0
                          ? `Selesaikan Mapel Jadwal Sebelumnya Dulu ya, ${selectedStudent.name}!`
                          : `${subject.shortTitle} Belum Masuk Jadwal Ujian Besok`}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {!selectedStudent
                      ? 'Ketik namamu atau pilih namamu di kartu atas supaya profil koin, medali, dan progresmu tersimpan rapi.'
                      : isSundayEvent
                        ? `Event spesial ini berlangsung khusus setiap hari Minggu pukul 06:00 – 17:00 WIB (maksimal 60 soal acak dalam 5 Pos, bonus hingga 5.000 koin + diskon Toko Avatar Lv.1-4: 10%, Lv.5-8: 25%, Lv.9-10+: 50%).`
                        : scheduleStatus.missingPrereqs.length > 0
                          ? 'Sesuai aturan jadwal ujian harian, kamu wajib menyelesaikan mapel dari hari sebelumnya terlebih dahulu sebelum melanjutkan ke mapel berikutnya.'
                          : `Mapel ${subject.shortTitle} dijadwalkan pada ${scheduleStatus.scheduleDay.dayLabel} dan otomatis terbuka mulai H-1 (${scheduleStatus.scheduleDay.unlockDate}).`}
                  </p>
                  {isSundayEvent && (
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
                </div>
              </div>

              {!isSundayEvent && selectedStudent && scheduleStatus.missingPrereqs.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-700">
                    Mapel yang wajib kamu selesaikan terlebih dahulu:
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

              <button
                type="button"
                onClick={() => onGoHome(isSundayEvent ? undefined : '#jadwal-ujian')}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{isSundayEvent ? 'Kembali ke Beranda Arena' : 'Lihat Peta Jadwal Ujian'}</span>
              </button>
            </section>
          ) : (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {isSundayEvent
                      ? `Peta Event Minggu · ${SUNDAY_EVENT_MAX_STAGES} Pos (${subject.questions.length}/${SUNDAY_EVENT_MAX_QUESTIONS} Soal Acak)`
                      : `Peta Petualangan Kisi-Kisi ${subject.shortTitle}`}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {isSundayEvent
                      ? `Selesaikan tiap Pos untuk memanen koin melimpah (maks. ${SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin)! Tutup ${formatCountdownWib(sundayStatus.secondsUntilChange)}.`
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
                      ? isSundayEvent
                        ? 'Tutup Daftar Mapel'
                        : 'Tutup Kisi-Kisi'
                      : isSundayEvent
                        ? 'Lihat Mapel Acak'
                        : 'Lihat Kisi-Kisi'}
                  </span>
                </button>
              </div>

              {isSundayEvent && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-amber-600" />
                      <span>
                        Kuota Koin Event Minggu Hari Ini: {sundayEarnedCoins.toLocaleString('id-ID')} /{' '}
                        {SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin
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
                            Math.round((sundayEarnedCoins / SUNDAY_EVENT_MAX_COINS) * 100),
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                  {sundayRemainingCoins === 0 && (
                    <p className="text-xs font-bold text-amber-900">
                      Hebat! Kamu sudah mencapai batas maksimal {SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin untuk Event Minggu ini. Jangan lupa gunakan diskon -{sundayDiscountTier.discountPct}% di Toko Avatar sebelum pukul 17:00 WIB!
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
                  const unlocked = isLevelUnlocked(lvl.id, clearedForSubject, isSundayEvent);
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

              {/* Optional Full-Review Safe Mode (regular subjects only; Sunday Event is capped at 5 Pos / 60 random questions) */}
              {!isSundayEvent && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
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
                      Mode Santai · Paket Komplit ({subject.questions.length} Soal)
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Latih seluruh soal termasuk Isian Singkat & Uraian Panduan tanpa batas nyawa hati.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-sky-700 shrink-0">
                    Tanpa Batas Nyawa ✓
                  </span>
                </button>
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
                onClick={() => launchLevel()}
                className={`w-full min-h-[58px] rounded-2xl ${
                  selectedLevelId === 'boss' ? 'bg-amber-500 hover:bg-amber-400' : subject.accentBgClass
                } border-b-4 border-black/25 px-6 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:brightness-105 active:translate-y-0.5 transition flex items-center justify-center gap-2`}
              >
                <span>Mulai {activeStageTitle}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </section>
          )}

          {/* Per-Subject Leaderboard displayed directly when clicking/opening the subject */}
          <SubjectLeaderboard
            subject={subject}
            results={results}
            students={students}
            currentStudentName={selectedStudent?.name || ''}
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
            <button
              type="button"
              onClick={() => setStage('START')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Peta Level</span>
            </button>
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

              {!isSundayEvent && (
                <button
                  type="button"
                  onClick={() => launchLevel('komplit')}
                  className="w-full min-h-[50px] rounded-2xl border-2 border-slate-200 bg-white px-5 py-3 font-display text-sm font-bold text-slate-800 hover:bg-slate-50"
                >
                  Beralih ke Mode Santai (Tanpa Nyawa Hati)
                </button>
              )}

              <button
                type="button"
                onClick={() => setStage('START')}
                className="min-h-[44px] text-sm font-semibold text-slate-500 hover:text-slate-800"
              >
                Kembali ke Peta Level
              </button>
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
                    isSundayEvent
                      ? Array.from(completedSubjects)
                      : Array.from(new Set([...Array.from(completedSubjects), subject.id as SubjectId]))
                  }
                  levelBadge={{
                    level: studentLevelInfo.level,
                    title: studentLevelInfo.title,
                    badgeName: studentLevelInfo.badgeName,
                    colorHex: studentLevelInfo.colorHex,
                  }}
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
                      {hasEquippedSukmaItem(
                        resolveStudentAvatar3d(
                          selectedStudent || { name: savedRecord?.studentName || 'Juara' },
                        ),
                        selectedStudent?.equippedFrame,
                      ) && (
                        <span
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900"
                          title="Atribut Resmi SUKMA Malang"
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
                      {selectedStudent?.name || savedRecord?.studentName || 'Juara Kelas 4'}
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
                      isSundayEvent || savedRecord?.xpCappedReason || !xpEligibility.eligible
                        ? 'bg-slate-100 border-slate-300 text-slate-700'
                        : 'bg-sky-100 border-sky-200 text-sky-900'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5 text-sky-600" />
                    +{isSundayEvent ? 0 : savedRecord?.xpEarned ?? (xpEligibility.eligible ? xp : 0)} XP
                    {isSundayEvent
                      ? ' (Event Koin Minggu)'
                      : savedRecord?.xpCappedReason || !xpEligibility.eligible
                        ? ' (Sudah Diklaim 1x)'
                        : ''}
                  </span>
                </div>
              </div>

              {submitError && (
                <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-bold text-rose-900">
                  {submitError}
                </div>
              )}

              {isSundayEvent && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
                  {savedRecord?.coinsCappedReason === 'event_cap_5000'
                    ? `Kuota maksimal ${SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin Event Minggu sudah terpenuhi! Gunakan diskon Toko Avatar sebelum pukul 17:00 WIB.`
                    : `Total perolehan Koin Event Minggu hari ini: ${sundayEarnedCoins.toLocaleString('id-ID')} / ${SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin (0 XP agar ranking kelas tetap adil).`}
                </div>
              )}

              {!isSundayEvent && (savedRecord?.xpCappedReason || !xpEligibility.eligible) && (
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
                      ? 'Menyimpan koin, progres level, dan pembaruan papan peringkat...'
                      : metTarget
                        ? `Selamat! Nilai ${finalScore}/100 melampaui target belajar (${parentConfig.targetScore}/100) & otomatis tersimpan untuk ${parentConfig.parentName}.`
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
                      <span>Pesan Semangat Kak Kiko</span>
                    </span>
                    {!aiMotivationLoading && (
                      <button
                        type="button"
                        onClick={async () => {
                          sfx.playTap();
                          setAiMotivationLoading(true);
                          setAiMotivationError(null);
                          try {
                            const r = await apiFetch('/api/ai/motivation', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                studentName: selectedStudent?.name || 'Juara Kelas 4',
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
                studentName: selectedStudent?.name || savedRecord?.studentName || 'Juara Kelas 4',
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
                completedSubjects: isSundayEvent
                  ? Array.from(completedSubjects)
                  : Array.from(new Set([...Array.from(completedSubjects), subject.id as SubjectId])),
                earnedBadgeCount: (isSundayEvent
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
            compact
          />

          {/* Topic breakdown */}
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
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isGood ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-amber-600" />
                      )}
                      <span className="text-sm font-semibold text-slate-800 truncate">{topic}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono text-sm font-bold tabular-nums">
                      <span className={isGood ? 'text-emerald-700' : 'text-amber-700'}>
                        {stat.correct}/{stat.total} ({pct}%)
                      </span>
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
              onClick={() => onGoHome()}
              className="flex-1 min-h-[54px] rounded-2xl border-2 border-slate-200 bg-white px-6 py-3 font-display text-base font-bold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-2"
            >
              <Home className="h-5 w-5" />
              <span>Pilih Mapel Lain</span>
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
  const progressPct = Math.round(((currentIndex + (answered ? 1 : 0)) / activeQuestions.length) * 100);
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
            <button
              type="button"
              onClick={() => setStage('START')}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Kembali ke peta level"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex-1 max-w-md">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                <span className="truncate">
                  {subject.shortTitle} · {selectedLevelId === 'komplit' ? 'Komplit' : selectedLevelId === 'boss' ? 'Bos Akhir' : selectedLevelId.toUpperCase()}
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

      <main className="mx-auto max-w-3xl px-4 pt-5 sm:px-6 sm:pt-7">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <div className="flex items-center gap-2">
              <span>Soal No. {currentQuestion.number}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700">{typeLabelMap[currentQuestion.type]}</span>
            </div>

            {!answered && (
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

          <h2 className="mt-4 font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          {hintVisible && (
            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              <HelpCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-bold">Petunjuk Kak Kiko: </span>
                {currentQuestion.hint}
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
                    'border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-800';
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
                      disabled={answered || isHidden}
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
                {!answered && (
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
                    'border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-800';
                  if (answered) {
                    if (isRight) style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                    else if (isPicked) style = 'border-rose-500 bg-rose-50 text-rose-900';
                    else style = 'border-slate-200 bg-slate-50 text-slate-400';
                  }

                  return (
                    <button
                      key={String(value)}
                      type="button"
                      disabled={answered}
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

                {!answered && (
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
                    onChange={(e) => setIsianText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !answered) handleSubmitIsian();
                    }}
                    placeholder={currentQuestion.placeholder || 'Ketik jawabanmu...'}
                    className="flex-1 min-h-[54px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:bg-slate-50"
                  />
                  {!answered && (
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
                  onChange={(e) => setUraianText(e.target.value)}
                  placeholder="Tuliskan jawaban atau langkahmu di sini (boleh singkat)..."
                  className="w-full rounded-2xl border-2 border-slate-200 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:bg-slate-50"
                />

                {!uraianRevealed && !answered && (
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
                              {isSundayEvent
                                ? `Benar! (+${getSundayStageBlueprint(selectedLevelId).coinPerCorrect} Koin Minggu · 0 XP)`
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
        </div>
      </main>
    </div>
  );
}
