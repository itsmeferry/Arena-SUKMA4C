import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Flame,
  Gift,
  History,
  KeyRound,
  Lock,
  LogOut,
  Palette,
  Play,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  EXAM_SCHEDULE,
  getStudentCompletedSubjects,
  getStudentResults,
  getSubjectScheduleStatus,
  getTodayJakartaIso,
} from '../data/examSchedule';
import { getShopItemById, resolveStudentAvatar3d } from '../data/shopCatalog';
import { FRIDAY_MISSION_ID, getFridayDropStatus } from '../data/fridayDrop';
import { getSundayEventStatus } from '../data/sundayEvent';
import {
  SMP8_SUBJECTS,
  SUBJECTS,
  getSubjectById,
  getSubjectsForGrade,
  isSmpGrade,
} from '../data/subjects';
import {
  CURRENT_SEASON_NAME,
  DAILY_STREAK_REWARDS,
  PET_MAX_XP,
  SEASON_PASS_TIERS,
  getCheckinCycleKeyWib,
  getDynamicTitleById,
  getPetEvolutionStage,
} from '../data/engagementCatalog';
import {
  ACADEMIC_GRADES,
  getBrandIdentityForGrade,
  getGradeById,
} from '../data/worldConfig';
import { DEFAULT_SCHOOL_ID, SCHOOL_TENANTS, getSchoolById } from '../data/schools';
import type { CmsStore, PetCareRecord, StudentEngagementState } from '../types/platform';
import type {
  AddStudentResult,
  Avatar3DConfig,
  AvatarEmote,
  GradeTierId,
  LeaderboardEntry,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
  SubjectScheduleStatus,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { apiFetch } from '../utils/apiBase';
import { fireNewBadgeConfetti, firePerfectScoreConfetti } from '../utils/celebration';
import { isDeveloperStudent } from '../utils/developer';
import {
  computeFairSubjectXpSummary,
  computeTotalFairArenaXp,
  getLevelInfo,
} from '../utils/leveling';
import {
  clearPhoneNotificationTag,
  getNotificationPermissionState,
  pushPhoneNotification,
  requestPhoneNotificationPermission,
  type PhoneNotificationPermission,
} from '../utils/pushNotifications';
import { evaluateQuests, getQuestHistory, hasSyncApologyCompensation } from '../utils/quests';
import { computeWeakTopicPriorities } from '../utils/spacedRepetition';
import { sfx } from '../utils/sound';
import { AchievementBadges } from './AchievementBadges';
import { CoinShopModal, type ShopModalMode, type ShopModalTab } from './CoinShopModal';
import { EngagementHubModal, type EngagementTab } from './EngagementHubModal';
import {
  FeatureAnnouncementTicker,
  type TickerTargetAction,
} from './FeatureAnnouncementTicker';
import { FinishedEventsSection } from './FinishedEventsSection';
import { FridayDropMarquee } from './FridayDropMarquee';
import {
  ArenaHeroBanner,
  GameBottomDock,
  GameLeftSidebar,
  GameTopHud,
  MobileBottomTabBar,
  SKY_BACKDROP_IMAGE,
  type LobbyNavTab,
} from './GameLobbyChrome';
import { GameLobbyStage } from './GameLobbyStage';
import { LiveRaidModal } from './LiveRaidModal';
import { LoginPinPromptModal } from './LoginPinPromptModal';
import { MabarDuelPromoModal } from './MabarDuelPromoModal';
import { MiniGameHubModal, type MiniTab } from './MiniGameHubModal';
import { OnboardingFlow } from './OnboardingFlow';
import { RankShare3DModal } from './RankShare3DModal';
import { RewardsGiftModal, type RewardCenterTab } from './RewardsGiftModal';
import { StudentPersonalProfile } from './StudentPersonalProfile';
import { StudentWalkthrough, type WalkthroughTargetSection } from './StudentWalkthrough';
import { SubjectLeaderboard } from './SubjectLeaderboard';
import { SundayEventBanner } from './SundayEventBanner';

interface StudentArenaProps {
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  studentLockToken?: string | null;
  isDarkMode: boolean;
  activeGradeId?: string;
  isSundayPromoOpen?: boolean;
  onChangeGradeId?: (gradeId: string) => void;
  learningProgress?: {
    completedTopics: string[];
    claimedQuests: Record<string, string[]>;
    claimedQuestRewards?: Record<string, number>;
  };
  onClaimQuest?: (questId: string) => Promise<void>;
  onCompleteTopic?: (topicId: string) => Promise<void> | void;
  onOpenWorld3D?: () => void;
  onOpenAcademy?: (subjectId?: SubjectId) => void;
  onOpenParentPortal?: () => void;
  cmsStore?: CmsStore | null;
  guestSession?: {
    gradeId: GradeTierId;
    earnedCoins: number;
    sessionsCount: number;
  } | null;
  onStartGuestTrial?: (gradeId: GradeTierId) => void;
  onExitGuestTrial?: () => void;
  onUpdateGuestSession?: (
    updater: (prev: {
      gradeId: GradeTierId;
      earnedCoins: number;
      sessionsCount: number;
    }) => {
      gradeId: GradeTierId;
      earnedCoins: number;
      sessionsCount: number;
    } | null,
  ) => void;
  onToggleDarkMode: () => void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
    gradeId?: GradeTierId,
    options?: { recoveryPin?: string; initialRecoveryPin?: string; joinCode?: string; loginOnly?: boolean },
  ) => Promise<AddStudentResult>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onLogoutStudent?: () => void;
  loggedOutStudentName?: string | null;
  onDismissLoggedOutNotice?: () => void;
  onStartSubject: (id: SubjectId) => void;
  onStartSundayEvent?: () => void;
  onStartFridayMission?: () => void;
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
  activeGradeId = 'sd-4',
  isSundayPromoOpen = false,
  onChangeGradeId,
  learningProgress,
  onClaimQuest,
  onCompleteTopic,
  onOpenWorld3D,
  onOpenAcademy,
  onOpenParentPortal,
  cmsStore,
  guestSession = null,
  onStartGuestTrial,
  onExitGuestTrial,
  onUpdateGuestSession,
  onToggleDarkMode,
  onAddStudent,
  onStudentUpdated,
  onLogoutStudent,
  loggedOutStudentName,
  onDismissLoggedOutNotice,
  onStartSubject,
  onStartSundayEvent,
  onStartFridayMission,
}: StudentArenaProps) {
  const [activeTab, setActiveTab] = useState<LobbyNavTab>('beranda');
  const [homeHubTab, setHomeHubTab] = useState<
    'mapel' | 'misi' | 'event-aktif' | 'event-selesai' | 'peringkat'
  >('mapel');
  const [showAllExamDays, setShowAllExamDays] = useState(false);
  const [claimingQuestId, setClaimingQuestId] = useState<string | null>(null);
  const [questViewTab, setQuestViewTab] = useState<'active' | 'history'>('active');
  const [questClaimError, setQuestClaimError] = useState<string | null>(null);
  const [showShopModal, setShowShopModal] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [showMiniGameHub, setShowMiniGameHub] = useState(false);
  const [miniGameInitialTab, setMiniGameInitialTab] = useState<MiniTab>('speed');
  const [showLiveRaid, setShowLiveRaid] = useState(false);
  const [showMabarPromoModal, setShowMabarPromoModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState<PhoneNotificationPermission>(() =>
    getNotificationPermissionState(),
  );
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(() => {
    if (selectedStudent?.schoolId) return selectedStudent.schoolId;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('pintarverse_school_id') || DEFAULT_SCHOOL_ID;
    }
    return DEFAULT_SCHOOL_ID;
  });
  const [showEngagementHub, setShowEngagementHub] = useState(false);
  const [engagementInitialTab, setEngagementInitialTab] = useState<EngagementTab>('streak');
  const [claimingRewardKey, setClaimingRewardKey] = useState<string | null>(null);
  const [homeRewardFeedback, setHomeRewardFeedback] = useState<string | null>(null);
  const [engagementData, setEngagementData] = useState<StudentEngagementState | null>(null);
  const [studentClasses, setStudentClasses] = useState<
    Array<{
      id: string;
      name: string;
      gradeId?: string;
      schoolName?: string | null;
      joinCode?: string;
      studentCount?: number;
    }>
  >([]);
  const [shopInitialTab, setShopInitialTab] = useState<ShopModalTab>('hat_glasses');
  const [shopInitialMode, setShopInitialMode] = useState<ShopModalMode>('shop');
  const [rewardsInitialTab, setRewardsInitialTab] = useState<RewardCenterTab>('overview');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('semua');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [displayCoins, setDisplayCoins] = useState<number>(selectedStudent?.coins ?? 0);
  const [coinGainDelta, setCoinGainDelta] = useState<number | null>(null);
  const [shareRankEntry, setShareRankEntry] = useState<LeaderboardEntry | null>(null);
  const [celebrationBanner, setCelebrationBanner] = useState<string | null>(null);
  const [showApologyModal, setShowApologyModal] = useState(false);
  const [showApologyBanner, setShowApologyBanner] = useState(false);
  const [showPinPromptModal, setShowPinPromptModal] = useState(false);
  const [pinPromptCheckedId, setPinPromptCheckedId] = useState<string | null>(null);
  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState<boolean>(false);

  const handleRequestLogout = useCallback(() => {
    if (!selectedStudent || !onLogoutStudent) return;
    sfx.playTap();
    setShowLogoutConfirmModal(true);
  }, [selectedStudent, onLogoutStudent]);

  const handleConfirmLogout = useCallback(() => {
    sfx.playTap();
    setShowLogoutConfirmModal(false);
    setActiveTab('beranda');
    onLogoutStudent?.();
  }, [onLogoutStudent]);

  // Device capability check for WebGL 3D stage (falls back cleanly if WebGL unavailable)
  const canUseWebGL = useMemo(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
      const testCanvas = document.createElement('canvas');
      return Boolean(testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'));
    } catch {
      return false;
    }
  }, []);

  const handleCloseWalkthrough = () => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem('kisi4_walkthrough_done_v1', '1');
    } catch {
      // ignore
    }
  };

  const isGuestMode = !selectedStudent && Boolean(guestSession);
  const isDev = Boolean(selectedStudent?.isDeveloper || isDeveloperStudent(selectedStudent));
  const effectiveGradeId =
    selectedStudent && !isDev
      ? selectedStudent.gradeId || 'sd-4'
      : isGuestMode && guestSession?.gradeId
        ? guestSession.gradeId
        : activeGradeId;
  const isSmp = isSmpGrade(effectiveGradeId);
  const isCoreSd4 = effectiveGradeId === 'sd-4';
  const isCoreSmp8 = effectiveGradeId === 'smp-8';

  const guestProfileProxy = useMemo<StudentProfile>(
    () => ({
      id: 'guest-trial',
      name: 'Tamu',
      gradeId: (effectiveGradeId as GradeTierId) || 'sd-4',
      coins: guestSession?.earnedCoins || 0,
      totalCoinsEarned: guestSession?.earnedCoins || 0,
      totalXp: 0,
      equippedFrame: 'frame_default',
      unlockedItems: [],
      clearedLevels: {},
      createdAt: new Date().toISOString(),
    }),
    [effectiveGradeId, guestSession?.earnedCoins],
  );

  const persistEngagementLocally = useCallback(
    (stuId: string, eng: StudentEngagementState | null) => {
      if (typeof window === 'undefined' || !stuId || !eng) return;
      try {
        localStorage.setItem(`pintarverse_engagement_v1_${stuId}`, JSON.stringify(eng));
      } catch {
        // ignore storage quota errors
      }
    },
    [],
  );

  const refreshEngagementAndClasses = useCallback(async () => {
    if (!selectedStudent?.id) {
      setEngagementData(null);
      setStudentClasses([]);
      return;
    }

    const stuId = selectedStudent.id;
    let cachedEng: StudentEngagementState | null = null;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`pintarverse_engagement_v1_${stuId}`);
        if (raw) {
          cachedEng = JSON.parse(raw) as StudentEngagementState;
          setEngagementData(cachedEng);
        }
      } catch {
        cachedEng = null;
      }
    }

    try {
      const [engRes, clsRes] = await Promise.all([
        apiFetch(`/api/students/${encodeURIComponent(stuId)}/engagement`, { cache: 'no-store' }),
        apiFetch(`/api/students/${encodeURIComponent(stuId)}/classes`, { cache: 'no-store' }),
      ]);
      if (engRes.ok) {
        const engJson = await engRes.json().catch(() => null);
        if (engJson?.engagement) {
          let resolvedEng = engJson.engagement as StudentEngagementState;
          const cycleNow = getCheckinCycleKeyWib();

          // Defensively merge local petCare, season points & claimed tiers so a refresh never resets Pet XP to 0
          const mergedPetCare: Record<string, PetCareRecord> = {
            ...(resolvedEng.petCareByPetId || {}),
          };
          let petLocalAhead = false;
          if (cachedEng?.petCareByPetId) {
            for (const [petId, localPet] of Object.entries(cachedEng.petCareByPetId)) {
              if (!localPet) continue;
              const remotePet = mergedPetCare[petId];
              if (
                !remotePet ||
                (localPet.xp || 0) > (remotePet.xp || 0) ||
                (localPet.feedCount || 0) > (remotePet.feedCount || 0) ||
                (localPet.lastPatCycle === cycleNow && remotePet.lastPatCycle !== cycleNow) ||
                (localPet.dailyFeedDate === cycleNow &&
                  (localPet.dailyFeedCount || 0) >
                    (remotePet.dailyFeedDate === cycleNow ? remotePet.dailyFeedCount || 0 : 0))
              ) {
                petLocalAhead = true;
              }
              const maxXp = Math.min(PET_MAX_XP, Math.max(remotePet?.xp || 0, localPet.xp || 0));
              const maxFeeds = Math.max(remotePet?.feedCount || 0, localPet.feedCount || 0);
              const sameCycleDailyCount = Math.max(
                remotePet?.dailyFeedDate === cycleNow ? remotePet.dailyFeedCount || 0 : 0,
                localPet.dailyFeedDate === cycleNow ? localPet.dailyFeedCount || 0 : 0,
              );
              mergedPetCare[petId] = {
                petId,
                level: getPetEvolutionStage(maxXp).level,
                xp: maxXp,
                fullness: Math.min(100, Math.max(remotePet?.fullness || 65, localPet.fullness || 65)),
                happiness: Math.min(100, Math.max(remotePet?.happiness || 70, localPet.happiness || 70)),
                lastFedAt:
                  (localPet.xp || 0) >= (remotePet?.xp || 0)
                    ? localPet.lastFedAt || remotePet?.lastFedAt
                    : remotePet?.lastFedAt || localPet.lastFedAt,
                feedCount: maxFeeds,
                dailyFeedDate:
                  sameCycleDailyCount > 0 ? cycleNow : remotePet?.dailyFeedDate || localPet.dailyFeedDate,
                dailyFeedCount: sameCycleDailyCount,
                lastPatCycle:
                  localPet.lastPatCycle === cycleNow || remotePet?.lastPatCycle === cycleNow
                    ? cycleNow
                    : remotePet?.lastPatCycle || localPet.lastPatCycle,
              };
            }
          }

          const mergedSeasonTiers = Array.from(
            new Set([
              ...(resolvedEng.claimedSeasonTiers || []),
              ...(cachedEng?.claimedSeasonTiers || []),
            ]),
          ).sort((a, b) => a - b);

          const mergedSeasonPoints = Math.max(
            resolvedEng.seasonPoints || 0,
            cachedEng?.seasonPoints || 0,
          );

          const localAhead = Boolean(
            cachedEng &&
              ((cachedEng.lastCheckinDate === cycleNow && resolvedEng.lastCheckinDate !== cycleNow) ||
                (cachedEng.streakDays || 0) > (resolvedEng.streakDays || 0) ||
                (cachedEng.highestRaidBossLevel || 0) > (resolvedEng.highestRaidBossLevel || 0) ||
                (cachedEng.raidClears || 0) > (resolvedEng.raidClears || 0) ||
                mergedSeasonPoints > (resolvedEng.seasonPoints || 0) ||
                mergedSeasonTiers.length > (resolvedEng.claimedSeasonTiers?.length || 0) ||
                petLocalAhead),
          );

          if (localAhead && cachedEng) {
            resolvedEng = {
              ...resolvedEng,
              streakDays: Math.max(resolvedEng.streakDays || 0, cachedEng.streakDays || 0),
              lastCheckinDate:
                cachedEng.lastCheckinDate === cycleNow
                  ? cycleNow
                  : resolvedEng.lastCheckinDate || cachedEng.lastCheckinDate,
              highestRaidBossLevel: Math.max(
                resolvedEng.highestRaidBossLevel || 0,
                cachedEng.highestRaidBossLevel || 0,
              ),
              raidClears: Math.max(resolvedEng.raidClears || 0, cachedEng.raidClears || 0),
              seasonPoints: mergedSeasonPoints,
              claimedSeasonTiers: mergedSeasonTiers,
              petCareByPetId: mergedPetCare,
            };

            if (studentLockToken) {
              const syncRes = await apiFetch(
                `/api/students/${encodeURIComponent(stuId)}/engagement/sync-backup`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'x-student-token': studentLockToken,
                  },
                  body: JSON.stringify({ engagement: resolvedEng }),
                },
              ).catch(() => null);
              if (syncRes && syncRes.ok) {
                const syncJson = await syncRes.json().catch(() => null);
                if (syncJson?.engagement) {
                  resolvedEng = syncJson.engagement as StudentEngagementState;
                }
                if (syncJson?.student) {
                  onStudentUpdated(syncJson.student as StudentProfile);
                }
              }
            }
          }
          setEngagementData(resolvedEng);
          persistEngagementLocally(stuId, resolvedEng);
        }
      }
      if (clsRes.ok) {
        const clsJson = await clsRes.json().catch(() => null);
        if (Array.isArray(clsJson?.classes)) setStudentClasses(clsJson.classes);
      }
    } catch {
      // keep cached local engagement state when offline
    }
  }, [selectedStudent?.id, studentLockToken, onStudentUpdated, persistEngagementLocally]);

  useEffect(() => {
    void refreshEngagementAndClasses();
  }, [refreshEngagementAndClasses]);

  useEffect(() => {
    if (selectedStudent?.id && engagementData) {
      persistEngagementLocally(selectedStudent.id, engagementData);
    }
  }, [selectedStudent?.id, engagementData, persistEngagementLocally]);

  useEffect(() => {
    if (selectedStudent?.schoolId) {
      setSelectedSchoolId(selectedStudent.schoolId);
    }
  }, [selectedStudent?.id, selectedStudent?.schoolId]);

  const equippedTitleMeta = useMemo(
    () =>
      engagementData?.equippedTitle
        ? getDynamicTitleById(engagementData.equippedTitle)
        : undefined,
    [engagementData?.equippedTitle],
  );

  const enforceSchedule = isDev ? false : parentConfig.enforceSchedule !== false;
  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const activeGrade = useMemo(() => getGradeById(effectiveGradeId), [effectiveGradeId]);
  const brand = useMemo(() => getBrandIdentityForGrade(effectiveGradeId), [effectiveGradeId]);
  const gradeSubjects = useMemo(() => getSubjectsForGrade(effectiveGradeId), [effectiveGradeId]);

  const publicStudents = useMemo(
    () => students.filter((s) => !isDeveloperStudent(s)),
    [students],
  );
  const publicResults = useMemo(
    () => results.filter((r) => !isDeveloperStudent(r)),
    [results],
  );

  const studentOnlyResults = useMemo(
    () => getStudentResults(selectedStudent?.name, selectedStudent?.id, results),
    [selectedStudent, results],
  );

  const completedTopicsCount = learningProgress?.completedTopics?.length || 0;

  const fairStudentXp = useMemo(
    () =>
      selectedStudent
        ? studentOnlyResults.length > 0 || engagementData || completedTopicsCount > 0
          ? Math.max(
              computeTotalFairArenaXp(studentOnlyResults, engagementData, completedTopicsCount),
              selectedStudent.totalXp || 0,
            )
          : selectedStudent.totalXp || 0
        : 0,
    [selectedStudent, studentOnlyResults, engagementData, completedTopicsCount],
  );
  const studentLevelInfo = useMemo(
    () => getLevelInfo(fairStudentXp, effectiveGradeId),
    [fairStudentXp, effectiveGradeId],
  );
  const isFirstMissionMandatory = Boolean(
    selectedStudent && !isDev && studentLevelInfo.level === 1 && studentOnlyResults.length === 0,
  );

  useEffect(() => {
    if (!selectedStudent || isFirstMissionMandatory || isSundayPromoOpen) return;
    try {
      if (localStorage.getItem('kisi4_walkthrough_done_v1') !== '1') {
        setShowWalkthrough(true);
      }
    } catch {
      // ignore
    }
  }, [selectedStudent, isFirstMissionMandatory, isSundayPromoOpen]);

  const quests = useMemo(
    () =>
      evaluateQuests({
        studentResults: studentOnlyResults,
        completedAcademyTopics: learningProgress?.completedTopics || [],
        claimedQuests: learningProgress?.claimedQuests || {},
        gradeId: effectiveGradeId,
        dailyBonusMultiplier: cmsStore?.gameSettings?.dailyQuestBonusMultiplier || 1,
      }),
    [
      studentOnlyResults,
      learningProgress,
      effectiveGradeId,
      cmsStore?.gameSettings?.dailyQuestBonusMultiplier,
    ],
  );

  const questHistory = useMemo(
    () =>
      getQuestHistory({
        claimedQuests: learningProgress?.claimedQuests,
        claimedQuestRewards: learningProgress?.claimedQuestRewards,
        gradeId: effectiveGradeId,
      }),
    [learningProgress?.claimedQuests, learningProgress?.claimedQuestRewards, effectiveGradeId],
  );

  const claimableQuestCount = useMemo(
    () => quests.filter((q) => q.completed && !q.claimed).length,
    [quests],
  );

  const unlockedEmotes = useMemo<AvatarEmote[]>(() => {
    if (!selectedStudent) return [];
    const out: AvatarEmote[] = [];
    for (const itemId of selectedStudent.unlockedItems) {
      const item = getShopItemById(itemId);
      if (item?.avatarPart === 'emote' && item.avatarValue) {
        out.push(item.avatarValue as AvatarEmote);
      }
    }
    return out;
  }, [selectedStudent]);

  const activeEmote = useMemo<AvatarEmote>(() => {
    if (!selectedStudent) return 'idle';
    const av = resolveStudentAvatar3d(selectedStudent);
    return (av.equippedEmote as AvatarEmote) || 'idle';
  }, [selectedStudent]);

  // Detect coin increase and animate count-up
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

  const allAchievementBadges = useMemo(
    () =>
      selectedStudent
        ? evaluateAchievements(
            studentOnlyResults,
            parentConfig.targetScore,
            selectedStudent,
            null,
            engagementData,
            completedTopicsCount,
          )
        : evaluateAchievements([], parentConfig.targetScore),
    [selectedStudent, studentOnlyResults, parentConfig.targetScore, engagementData, completedTopicsCount],
  );
  const earnedMedalCount = useMemo(
    () => allAchievementBadges.filter((b) => b.earned).length,
    [allAchievementBadges],
  );

  // Celebrate newly earned badges / perfect scores
  useEffect(() => {
    if (!selectedStudent) {
      setCelebrationBanner(null);
      return;
    }

    const earnedBadgeIds = allAchievementBadges.filter((b) => b.earned).map((b) => b.id);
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
  }, [selectedStudent, studentOnlyResults, completedSubjects, allAchievementBadges]);

  const hasApologyComp = useMemo(
    () => Boolean(selectedStudent && !isDev && hasSyncApologyCompensation(learningProgress)),
    [selectedStudent, isDev, learningProgress],
  );

  useEffect(() => {
    if (!selectedStudent || isDev || !hasApologyComp || isFirstMissionMandatory) {
      setShowApologyModal(false);
      setShowApologyBanner(false);
      return;
    }

    const seenKey = `kisi4_apology_comp_20261201_seen_${selectedStudent.id}`;
    let alreadySeen = false;
    try {
      alreadySeen = localStorage.getItem(seenKey) === '1';
    } catch {
      alreadySeen = false;
    }

    if (!alreadySeen) {
      setShowApologyModal(true);
      setShowApologyBanner(true);
      fireNewBadgeConfetti();
      sfx.playVictory();
    }
  }, [selectedStudent, isDev, hasApologyComp, isFirstMissionMandatory]);

  // Prompt students who have NOT created a Login PIN yet (never nag students who already have a PIN)
  useEffect(() => {
    if (
      !selectedStudent ||
      isDev ||
      selectedStudent.hasRecoveryPin ||
      isFirstMissionMandatory ||
      isSundayPromoOpen ||
      showWalkthrough ||
      showApologyModal ||
      showShopModal ||
      showRewardsModal ||
      !studentLockToken
    ) {
      return;
    }
    if (pinPromptCheckedId === selectedStudent.id) {
      return;
    }

    let seenThisSession = false;
    try {
      seenThisSession =
        sessionStorage.getItem(`arena_sukma_pin_prompt_seen_${selectedStudent.id}`) === '1';
    } catch {
      seenThisSession = false;
    }

    if (seenThisSession) {
      setPinPromptCheckedId(selectedStudent.id);
      return;
    }

    const timer = window.setTimeout(() => {
      setPinPromptCheckedId(selectedStudent.id);
      setShowPinPromptModal(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    selectedStudent,
    isDev,
    isFirstMissionMandatory,
    isSundayPromoOpen,
    showWalkthrough,
    showApologyModal,
    showShopModal,
    showRewardsModal,
    studentLockToken,
    pinPromptCheckedId,
  ]);

  const handleDismissPinPrompt = useCallback(() => {
    if (selectedStudent) {
      try {
        sessionStorage.setItem(`arena_sukma_pin_prompt_seen_${selectedStudent.id}`, '1');
      } catch {
        // ignore
      }
      setPinPromptCheckedId(selectedStudent.id);
    }
    setShowPinPromptModal(false);
  }, [selectedStudent]);

  const dismissApologyModal = (openShopAfter: boolean = false) => {
    if (selectedStudent) {
      try {
        localStorage.setItem(`kisi4_apology_comp_20261201_seen_${selectedStudent.id}`, '1');
      } catch {
        // ignore
      }
    }
    setShowApologyModal(false);
    if (openShopAfter) {
      openShopAt('hat_glasses');
    }
  };

  const currentStudentRankEntry = useMemo<LeaderboardEntry | null>(() => {
    if (!selectedStudent || isDev) return null;

    const byStudent = new Map<string, QuizResultRecord[]>();
    for (const r of publicResults) {
      if (r.subjectId === 'event-minggu' || r.subjectId === FRIDAY_MISSION_ID) continue;
      if (isSmp ? !r.subjectId.startsWith('smp8-') : r.subjectId.startsWith('smp8-')) continue;
      const key = r.studentName.trim().toLowerCase();
      if (!key) continue;
      const arr = byStudent.get(key);
      if (arr) arr.push(r);
      else byStudent.set(key, [r]);
    }

    const computePts = (r: QuizResultRecord) => {
      if (typeof r.rankingPoints === 'number') return r.rankingPoints;
      const streakB = Math.min(20, Math.max(0, r.maxStreak) * 2);
      return r.score + streakB;
    };

    const rankedRows: LeaderboardEntry[] = [];
    const seenKeys = new Set<string>();

    for (const [nameKey, attempts] of byStudent.entries()) {
      seenKeys.add(nameKey);
      const bestBySub = new Map<SubjectId, QuizResultRecord>();
      for (const att of [...attempts].sort(
        (a, b) => computePts(b) - computePts(a) || b.score - a.score,
      )) {
        const subId = att.subjectId as SubjectId;
        if (!bestBySub.has(subId)) bestBySub.set(subId, att);
      }
      const bestList = Array.from(bestBySub.values());
      const stu = publicStudents.find((s) => s.name.trim().toLowerCase() === nameKey);
      const avgScore = bestList.length
        ? Math.round(bestList.reduce((sum, b) => sum + b.score, 0) / bestList.length)
        : 0;
      const fairXp = computeFairSubjectXpSummary(attempts).totalFairXp;
      const lvl = getLevelInfo(fairXp, effectiveGradeId);
      rankedRows.push({
        rank: 1,
        id: `combined-${stu?.id || nameKey}`,
        studentId: stu?.id,
        studentName: stu?.name || attempts[0].studentName,
        subjectId: 'all',
        subjectTitle: `Gabungan ${bestList.length} ${isSmp ? 'Modul' : 'Mapel'}`,
        mode: 'inti',
        levelTitle: `Gabungan ${bestList.length} ${isSmp ? 'Modul' : 'Mapel'}`,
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

    for (const s of [...publicStudents]
      .filter((st) => (isSmp ? isSmpGrade(st.gradeId) : !isSmpGrade(st.gradeId)))
      .sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0))) {
      const k = s.name.trim().toLowerCase();
      if (seenKeys.has(k)) continue;
      const lvl = getLevelInfo(s.totalXp || 0, effectiveGradeId);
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
  }, [selectedStudent, isDev, publicResults, publicStudents, isSmp, effectiveGradeId]);

  const studentBestBySubject = useMemo(() => {
    const map = new Map<SubjectId, QuizResultRecord>();
    for (const r of studentOnlyResults) {
      if (r.subjectId === 'event-minggu' || r.subjectId === FRIDAY_MISSION_ID) continue;
      const subId = r.subjectId as SubjectId;
      const prev = map.get(subId);
      if (!prev || r.score > prev.score) {
        map.set(subId, r);
      }
    }
    return map;
  }, [studentOnlyResults]);

  const completedCountInGrade = useMemo(
    () => gradeSubjects.filter((s) => completedSubjects.has(s.id)).length,
    [gradeSubjects, completedSubjects],
  );

  const scheduleStatusMap = useMemo(() => {
    const map = new Map<SubjectId, SubjectScheduleStatus>();
    if (isCoreSmp8) {
      SMP8_SUBJECTS.forEach((subj, idx) => {
        const prevSubj = idx > 0 ? SMP8_SUBJECTS[idx - 1] : null;
        const prevBest = prevSubj ? studentBestBySubject.get(prevSubj.id)?.score ?? 0 : 100;
        const isCompleted = completedSubjects.has(subj.id);
        const isUnlocked = isDev || idx === 0 || prevBest >= 60;
        map.set(subj.id, {
          subjectId: subj.id,
          scheduleDay: {
            dayIndex: idx,
            examDate: todayIso,
            unlockDate: todayIso,
            dayLabel: `Modul ${idx + 1} (Berurutan)`,
            shortDateLabel: `Modul ${idx + 1}`,
            subjects: [subj.id],
            note: 'Selesaikan modul sebelumnya untuk lanjut',
          },
          isDateUnlocked: true,
          missingPrereqs: !isUnlocked && prevSubj ? [prevSubj.id] : [],
          isUnlocked,
          isCompleted,
          statusKind: isCompleted ? 'completed' : isUnlocked ? 'ready' : 'prereq_locked',
        });
      });
      return map;
    }

    if (isCoreSd4) {
      for (const subj of SUBJECTS) {
        map.set(
          subj.id,
          getSubjectScheduleStatus(subj.id, completedSubjects, enforceSchedule, todayIso),
        );
      }
      return map;
    }

    gradeSubjects.forEach((subj, idx) => {
      const isCompleted = completedSubjects.has(subj.id);
      map.set(subj.id, {
        subjectId: subj.id,
        scheduleDay: {
          dayIndex: idx,
          examDate: todayIso,
          unlockDate: todayIso,
          dayLabel: `Latihan ${activeGrade.shortLabel}`,
          shortDateLabel: 'Terbuka',
          subjects: [subj.id],
        },
        isDateUnlocked: true,
        missingPrereqs: [],
        isUnlocked: true,
        isCompleted,
        statusKind: isCompleted ? 'completed' : 'ready',
      });
    });
    return map;
  }, [isCoreSmp8, isCoreSd4, isDev, studentBestBySubject, completedSubjects, enforceSchedule, todayIso, gradeSubjects, activeGrade.shortLabel]);

  const nextReadySubject = useMemo(() => {
    if (isCoreSmp8) {
      for (const s of SMP8_SUBJECTS) {
        const st = scheduleStatusMap.get(s.id);
        if (st && st.isUnlocked && !st.isCompleted) return s;
      }
      for (const s of SMP8_SUBJECTS) {
        const st = scheduleStatusMap.get(s.id);
        if (st && st.isUnlocked) return s;
      }
      return SMP8_SUBJECTS[0];
    }

    if (isCoreSd4) {
      for (const day of EXAM_SCHEDULE) {
        for (const sid of day.subjects) {
          const st = scheduleStatusMap.get(sid);
          if (st && st.isUnlocked && !st.isCompleted) {
            return getSubjectById(sid, effectiveGradeId) || SUBJECTS[0];
          }
        }
      }
      for (const day of EXAM_SCHEDULE) {
        for (const sid of day.subjects) {
          const st = scheduleStatusMap.get(sid);
          if (st && st.isUnlocked) {
            return getSubjectById(sid, effectiveGradeId) || SUBJECTS[0];
          }
        }
      }
      return SUBJECTS[0];
    }

    for (const s of gradeSubjects) {
      const st = scheduleStatusMap.get(s.id);
      if (st && st.isUnlocked && !st.isCompleted) return s;
    }
    return gradeSubjects[0] || SUBJECTS[0];
  }, [isCoreSmp8, isCoreSd4, scheduleStatusMap, gradeSubjects, effectiveGradeId]);

  const openShopAt = (tab: ShopModalTab = 'hat_glasses', mode: ShopModalMode = 'shop') => {
    setShopInitialTab(tab);
    setShopInitialMode(mode);
    setShowShopModal(true);
  };

  const openRewardsAt = (tab: RewardCenterTab = 'overview') => {
    setRewardsInitialTab(tab);
    setShowRewardsModal(true);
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
    if (!selectedStudent && !isGuestMode) {
      sfx.playWrong();
      setLockedNotice('Masukkan nama atau pilih Mode Coba Gratis di atas untuk mulai bermain!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const status = scheduleStatusMap.get(subjId);
    if (!isDev && !isGuestMode && status && !status.isUnlocked) {
      sfx.playWrong();
      if (status.missingPrereqs.length > 0) {
        const reqNames = status.missingPrereqs
          .slice(0, 3)
          .map((id) => getSubjectById(id, effectiveGradeId)?.shortTitle || id)
          .join(', ');
        setLockedNotice(
          isSmp
            ? `Selesaikan dulu ${reqNames} (minimal nilai 60) supaya ${getSubjectById(subjId, effectiveGradeId)?.shortTitle} terbuka!`
            : `Selesaikan dulu jadwal sebelumnya (${reqNames}) supaya ${getSubjectById(subjId, effectiveGradeId)?.shortTitle} terbuka!`,
        );
      } else if (status) {
        setLockedNotice(
          `${getSubjectById(subjId, effectiveGradeId)?.shortTitle} dijadwalkan untuk ${status.scheduleDay.dayLabel} dan terbuka mulai ${formatShortIndoDate(status.scheduleDay.unlockDate)}.`,
        );
      }
      return;
    }
    sfx.playTap();
    setLockedNotice(null);
    onStartSubject(subjId);
  };

  const handleSidebarOrDockNav = (tab: LobbyNavTab) => {
    if (tab === 'jelajahi') {
      if (isFirstMissionMandatory) {
        setLockedNotice('Selesaikan tugas pertamamu di Level 1 terlebih dahulu untuk membuka Peta Dunia 3D!');
        return;
      }
      onOpenWorld3D?.();
      return;
    }
    if (tab === 'belajar') {
      if (isFirstMissionMandatory) {
        setLockedNotice(
          isSmp
            ? 'Selesaikan tugas pertamamu di Level 1 terlebih dahulu untuk membuka Pusat Konsep Sains!'
            : 'Selesaikan tugas pertamamu di Level 1 terlebih dahulu untuk membuka PintarVerse Academy!',
        );
        return;
      }
      onOpenAcademy?.();
      return;
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const focusHomeHubTab = (
    tab: 'mapel' | 'misi' | 'event-aktif' | 'event-selesai' | 'peringkat',
    scrollTargetId: string = 'home-hub-tabs',
  ) => {
    setActiveTab('beranda');
    setHomeHubTab(tab);
    window.setTimeout(() => {
      document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleFocusFromWalkthrough = useCallback((section: WalkthroughTargetSection) => {
    if (section === 'mapel') {
      setActiveTab('beranda');
      setHomeHubTab('mapel');
    } else if (section === 'event-selesai') {
      setActiveTab('beranda');
      setHomeHubTab('event-selesai');
    } else if (section === 'peringkat') {
      setActiveTab('beranda');
      setHomeHubTab('peringkat');
    }
  }, []);

  const scrollToSection = (sectionId: string, fallbackTab: LobbyNavTab = 'beranda') => {
    if (fallbackTab === 'beranda') {
      if (sectionId === 'misi-harian-lengkap') {
        focusHomeHubTab('misi');
        return;
      }
      if (sectionId === 'jadwal-ujian' || sectionId === 'daftar-mapel') {
        focusHomeHubTab('mapel');
        return;
      }
      if (sectionId === 'event-minggu-spesial') {
        focusHomeHubTab('event-aktif');
        return;
      }
      if (sectionId === 'event-selesai-section') {
        focusHomeHubTab('event-selesai');
        return;
      }
      if (sectionId === 'koleksi-lencana' || sectionId === 'papan-peringkat') {
        focusHomeHubTab('peringkat');
        return;
      }
    }
    if (sectionId === 'home-unclaimed-rewards') {
      if (activeTab !== 'beranda') setActiveTab('beranda');
      window.setTimeout(() => {
        document.getElementById('home-unclaimed-rewards')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      return;
    }
    if (activeTab !== fallbackTab && activeTab !== 'beranda') {
      setActiveTab(fallbackTab);
    }
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 90);
  };

  const handleClaimQuestWithBusy = async (questId: string) => {
    if (!onClaimQuest) return;
    setClaimingQuestId(questId);
    setQuestClaimError(null);
    try {
      await onClaimQuest(questId);
      sfx.playVictory();
    } catch (err) {
      sfx.playWrong();
      const msg = err instanceof Error ? err.message : 'Gagal mengklaim hadiah misi.';
      setQuestClaimError(msg);
      setLockedNotice(msg);
    } finally {
      setClaimingQuestId(null);
    }
  };

  const xpInLevelText = studentLevelInfo.nextLevel
    ? `${fairStudentXp.toLocaleString('id-ID')} / ${studentLevelInfo.nextLevel.minXp.toLocaleString('id-ID')} XP`
    : studentLevelInfo.bankedOverflowXp > 0
      ? `${fairStudentXp.toLocaleString('id-ID')} XP (+${studentLevelInfo.bankedOverflowXp.toLocaleString('id-ID')} ditahan)`
      : `${fairStudentXp.toLocaleString('id-ID')} XP (Lv.${studentLevelInfo.level})`;

  const currentCheckinCycleKey = getCheckinCycleKeyWib();
  const hasCheckedInCurrentCycle = Boolean(
    engagementData?.lastCheckinDate === currentCheckinCycleKey,
  );
  const fridayStatus = useMemo(() => getFridayDropStatus(), []);
  const sundayStatus = useMemo(() => getSundayEventStatus(), []);

  const petLevelByPetId = useMemo<Record<string, 1 | 2 | 3 | 4 | 5>>(() => {
    const out: Record<string, 1 | 2 | 3 | 4 | 5> = {};
    if (engagementData?.petCareByPetId) {
      for (const [petId, rec] of Object.entries(engagementData.petCareByPetId)) {
        if (rec) out[petId] = getPetEvolutionStage(rec.xp || 0).level;
      }
    }
    return out;
  }, [engagementData?.petCareByPetId]);

  const equippedPetId = selectedStudent
    ? resolveStudentAvatar3d(selectedStudent).pet || 'pet_none'
    : 'pet_none';
  const equippedPetLevel: 1 | 2 | 3 | 4 | 5 =
    equippedPetId !== 'pet_none' ? petLevelByPetId[equippedPetId] || 1 : 1;

  const claimableDailyReward = useMemo(() => {
    if (!selectedStudent || hasCheckedInCurrentCycle) return null;
    const nextStreakDays = (engagementData?.streakDays || 0) + 1;
    const cycleDay = ((nextStreakDays - 1) % 7) + 1;
    const def = DAILY_STREAK_REWARDS.find((r) => r.day === cycleDay) || DAILY_STREAK_REWARDS[0];
    return {
      day: cycleDay,
      coins: def.coins,
      bonusLabel: def.bonusLabel,
    };
  }, [selectedStudent, hasCheckedInCurrentCycle, engagementData?.streakDays]);

  const claimableSeasonTiers = useMemo(() => {
    if (!selectedStudent || !engagementData) return [];
    const pts = engagementData.seasonPoints || 0;
    const claimed = engagementData.claimedSeasonTiers || [];
    return SEASON_PASS_TIERS.filter((t) => pts >= t.requiredPoints && !claimed.includes(t.tier));
  }, [selectedStudent, engagementData]);

  const claimableHomeQuests = useMemo(
    () => (selectedStudent ? quests.filter((q) => q.completed && !q.claimed) : []),
    [selectedStudent, quests],
  );

  const totalUnclaimedRewardsCount =
    (claimableDailyReward ? 1 : 0) + claimableSeasonTiers.length + claimableHomeQuests.length;

  const totalUnclaimedRewardsCoins =
    (claimableDailyReward?.coins || 0) +
    claimableSeasonTiers.reduce((sum, t) => sum + t.rewardCoins, 0) +
    claimableHomeQuests.reduce((sum, q) => sum + q.rewardCoins, 0);

  const openEngagementAt = useCallback((tab: EngagementTab = 'streak') => {
    setEngagementInitialTab(tab);
    setShowEngagementHub(true);
  }, []);

  const handleClaimDailyCheckinFromHome = useCallback(async () => {
    if (!selectedStudent) return;
    setClaimingRewardKey('daily-checkin');
    setHomeRewardFeedback(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;
      const res = await apiFetch(
        `/api/students/${encodeURIComponent(selectedStudent.id)}/streak/checkin`,
        { method: 'POST', headers, body: '{}' },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        sfx.playWrong();
        setHomeRewardFeedback(data?.error || 'Check-in harian belum dapat diklaim.');
        return;
      }
      if (data?.engagement) {
        setEngagementData(data.engagement as StudentEngagementState);
        persistEngagementLocally(selectedStudent.id, data.engagement as StudentEngagementState);
      }
      if (data?.student) onStudentUpdated(data.student as StudentProfile);
      sfx.playVictory();
      fireNewBadgeConfetti();
      const gained = data?.rewardCoins || claimableDailyReward?.coins || 0;
      setHomeRewardFeedback(`Check-In Hari ke-${claimableDailyReward?.day || 1} berhasil! +${gained} Koin masuk ke saldomu.`);
    } catch {
      sfx.playWrong();
      setHomeRewardFeedback('Gagal terhubung ke server saat mengklaim check-in.');
    } finally {
      setClaimingRewardKey(null);
    }
  }, [selectedStudent, studentLockToken, persistEngagementLocally, onStudentUpdated, claimableDailyReward]);

  const handleClaimSeasonTierFromHome = useCallback(
    async (tierNumber: number, rewardCoins: number, title: string) => {
      if (!selectedStudent) return;
      setClaimingRewardKey(`season-${tierNumber}`);
      setHomeRewardFeedback(null);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (studentLockToken) headers['x-student-token'] = studentLockToken;
        const res = await apiFetch(
          `/api/students/${encodeURIComponent(selectedStudent.id)}/season/claim`,
          { method: 'POST', headers, body: JSON.stringify({ tier: tierNumber }) },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          sfx.playWrong();
          setHomeRewardFeedback(data?.error || 'Tier Season Pass belum dapat diklaim.');
          return;
        }
        if (data?.engagement) {
          setEngagementData(data.engagement as StudentEngagementState);
          persistEngagementLocally(selectedStudent.id, data.engagement as StudentEngagementState);
        }
        if (data?.student) onStudentUpdated(data.student as StudentProfile);
        sfx.playVictory();
        fireNewBadgeConfetti();
        setHomeRewardFeedback(`Hadiah Season Pass Tier ${tierNumber} (${title}) diklaim! +${rewardCoins} Koin masuk.`);
      } catch {
        sfx.playWrong();
        setHomeRewardFeedback('Gagal terhubung ke server saat mengklaim Season Pass.');
      } finally {
        setClaimingRewardKey(null);
      }
    },
    [selectedStudent, studentLockToken, persistEngagementLocally, onStudentUpdated],
  );

  const handleClaimAllHomeRewards = useCallback(async () => {
    if (!selectedStudent || totalUnclaimedRewardsCount === 0) return;
    setClaimingRewardKey('all');
    setHomeRewardFeedback(null);
    let claimedCoins = 0;
    let claimedItems = 0;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;

      if (claimableDailyReward) {
        const res = await apiFetch(
          `/api/students/${encodeURIComponent(selectedStudent.id)}/streak/checkin`,
          { method: 'POST', headers, body: '{}' },
        );
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          if (data.engagement) {
            setEngagementData(data.engagement as StudentEngagementState);
            persistEngagementLocally(selectedStudent.id, data.engagement as StudentEngagementState);
          }
          if (data.student) onStudentUpdated(data.student as StudentProfile);
          claimedCoins += data.rewardCoins || claimableDailyReward.coins;
          claimedItems += 1;
        }
      }

      for (const tier of claimableSeasonTiers) {
        const res = await apiFetch(
          `/api/students/${encodeURIComponent(selectedStudent.id)}/season/claim`,
          { method: 'POST', headers, body: JSON.stringify({ tier: tier.tier }) },
        );
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          if (data.engagement) {
            setEngagementData(data.engagement as StudentEngagementState);
            persistEngagementLocally(selectedStudent.id, data.engagement as StudentEngagementState);
          }
          if (data.student) onStudentUpdated(data.student as StudentProfile);
          claimedCoins += tier.rewardCoins;
          claimedItems += 1;
        }
      }

      if (onClaimQuest) {
        for (const q of claimableHomeQuests) {
          try {
            await onClaimQuest(q.id);
            claimedCoins += q.rewardCoins;
            claimedItems += 1;
          } catch {
            // continue claiming remaining quests
          }
        }
      }

      if (claimedItems > 0) {
        sfx.playVictory();
        fireNewBadgeConfetti();
        setHomeRewardFeedback(
          `${claimedItems} hadiah koin (+${claimedCoins.toLocaleString('id-ID')} Koin) berhasil diklaim sekaligus!`,
        );
      }
    } finally {
      setClaimingRewardKey(null);
    }
  }, [
    selectedStudent,
    totalUnclaimedRewardsCount,
    studentLockToken,
    claimableDailyReward,
    claimableSeasonTiers,
    claimableHomeQuests,
    onClaimQuest,
    persistEngagementLocally,
    onStudentUpdated,
  ]);

  const openMiniGameAt = useCallback((tab: MiniTab = 'speed') => {
    setMiniGameInitialTab(tab);
    setShowMiniGameHub(true);
  }, []);

  const handleRequestPhoneNotifications = useCallback(async () => {
    const perm = await requestPhoneNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      void pushPhoneNotification({
        tag: 'pintarverse-welcome-push',
        title: 'Notifikasi HP PintarVerse Aktif!',
        body: 'Kamu akan menerima info Check-in, Raid Boss baru, Event, Misi Harian & Mabar 1v1!',
        url: '/',
      });
    }
  }, []);

  // Push mobile notifications when permission granted — strictly enforcing PIN rule
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedStudent?.hasRecoveryPin) {
      void clearPhoneNotificationTag('pintarverse-pin-reminder');
    }

    if (notifPermission !== 'granted') return;

    // 1. Missing PIN push: ONLY send for accounts WITHOUT a PIN (never for accounts with PIN!)
    if (selectedStudent && !isDev && !selectedStudent.hasRecoveryPin) {
      void pushPhoneNotification({
        tag: 'pintarverse-pin-reminder',
        title: `Buat PIN Login Sekarang (${selectedStudent.name})`,
        body: 'Akunmu belum punya PIN 4-6 digit. Amankan progresmu sekarang agar tidak hilang!',
        url: '/?action=create-pin',
        dedupeKey: `pin:${selectedStudent.id}:${currentCheckinCycleKey}`,
        requireInteraction: true,
      });
    }

    if (!selectedStudent || isDev) return;

    // 2. Daily Check-In reminder (reset 07:00 WIB)
    if (engagementData && engagementData.lastCheckinDate !== currentCheckinCycleKey) {
      void pushPhoneNotification({
        tag: 'pintarverse-daily-checkin',
        title: 'Check-In Harian Dibuka (Reset 07:00 WIB)!',
        body: `Ambil hadiah koin & jaga Streak ${engagementData.streakDays || 0} hari sekarang!`,
        url: '/?action=checkin',
        dedupeKey: `checkin:${selectedStudent.id}:${currentCheckinCycleKey}`,
      });
    }

    // 3. New / Escalating Raid Boss notification
    const nextBossLevel = Math.max(1, (engagementData?.highestRaidBossLevel || 0) + 1);
    void pushPhoneNotification({
      tag: 'pintarverse-raid-boss',
      title: `Co-Op Raid Boss Lv.${nextBossLevel} Menantimu!`,
      body: 'Soal & tantangan baru tiap sesi! Kalahkan Boss sekarang & naik level.',
      url: '/?action=raid',
      dedupeKey: `raid:${selectedStudent.id}:${currentCheckinCycleKey}:${nextBossLevel}`,
    });

    // 4. Event update notification
    if (sundayStatus.isActive || fridayStatus.isActive) {
      void pushPhoneNotification({
        tag: 'pintarverse-active-event',
        title: sundayStatus.isActive
          ? 'Event Minggu Berkah Koin Sedang Aktif!'
          : 'Mystery Drop Jum’at Sedang Dibuka!',
        body: 'Mainkan event spesial hari ini sebelum ditutup & panen hadiah koin!',
        url: '/?action=events',
        dedupeKey: `event:${selectedStudent.id}:${todayIso}`,
      });
    }

    // 5. Daily Mission reminder
    const hasPendingQuests = quests.some((q) => !q.claimed);
    if (hasPendingQuests) {
      void pushPhoneNotification({
        tag: 'pintarverse-daily-missions',
        title: 'Pengingat Misi Harian PintarVerse',
        body: 'Ada misi harian menunggu! Selesaikan untuk tambah Koin & XP Level.',
        url: '/?action=missions',
        dedupeKey: `missions:${selectedStudent.id}:${currentCheckinCycleKey}`,
      });
    }

    // 6. 1v1 Mabar Duel promo notification
    void pushPhoneNotification({
      tag: 'pintarverse-mabar-duel',
      title: 'Tantangan Duel 1v1 Mabar Bareng Teman!',
      body: 'Buat Kode Room atau lawan Bot Kiko sekarang — menang dapat +35 Koin & Badge!',
      url: '/?action=duel',
      dedupeKey: `duel:${selectedStudent.id}:${currentCheckinCycleKey}`,
    });

    // 7. Unclaimed Coin Rewards alert
    if (totalUnclaimedRewardsCount > 0) {
      void pushPhoneNotification({
        tag: 'pintarverse-unclaimed-rewards',
        title: `${totalUnclaimedRewardsCount} Hadiah Koin Belum Diklaim (+${totalUnclaimedRewardsCoins} Koin)!`,
        body: 'Segera klaim hadiah Check-In, Season Pass & Misi langsung di Beranda!',
        url: '/?action=rewards',
        dedupeKey: `rewards:${selectedStudent.id}:${currentCheckinCycleKey}:${totalUnclaimedRewardsCount}`,
      });
    } else {
      void clearPhoneNotificationTag('pintarverse-unclaimed-rewards');
    }
  }, [
    notifPermission,
    selectedStudent,
    isDev,
    engagementData,
    currentCheckinCycleKey,
    sundayStatus.isActive,
    fridayStatus.isActive,
    todayIso,
    quests,
    totalUnclaimedRewardsCount,
    totalUnclaimedRewardsCoins,
  ]);

  // Handle /?action=... notification deep links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (!action) return;

    if (action === 'create-pin' && selectedStudent && !selectedStudent.hasRecoveryPin) {
      setShowPinPromptModal(true);
    } else if (action === 'checkin' && selectedStudent) {
      openEngagementAt('streak');
    } else if (action === 'pet' && selectedStudent) {
      openEngagementAt('pet');
    } else if (action === 'rewards') {
      setActiveTab('beranda');
      window.setTimeout(() => {
        document.getElementById('home-unclaimed-rewards')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else if (action === 'raid') {
      setShowLiveRaid(true);
    } else if (action === 'duel') {
      openMiniGameAt('duel');
    } else if (action === 'missions') {
      setActiveTab('beranda');
      setHomeHubTab('misi');
    } else if (action === 'events') {
      setActiveTab('beranda');
      setHomeHubTab('event-aktif');
    }

    params.delete('action');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }, [selectedStudent, openMiniGameAt, openEngagementAt]);

  // Show celebratory 1v1 Mabar Duel popup once per cycle when no other onboarding/promo popup is blocking
  useEffect(() => {
    if (
      !selectedStudent ||
      isDev ||
      isFirstMissionMandatory ||
      isSundayPromoOpen ||
      showWalkthrough ||
      showApologyModal ||
      showPinPromptModal
    ) {
      return;
    }
    const seenKey = `pintarverse_mabar_promo_seen_${selectedStudent.id}_${currentCheckinCycleKey}`;
    try {
      if (localStorage.getItem(seenKey) === '1' || sessionStorage.getItem(seenKey) === '1') {
        return;
      }
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(seenKey, '1');
      } catch {
        // ignore
      }
      setShowMabarPromoModal(true);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [
    selectedStudent,
    isDev,
    isFirstMissionMandatory,
    isSundayPromoOpen,
    showWalkthrough,
    showApologyModal,
    showPinPromptModal,
    currentCheckinCycleKey,
  ]);

  const handleTickerAction = useCallback(
    (action: TickerTargetAction) => {
      if (action === 'duel') {
        openMiniGameAt('duel');
      } else if (action === 'raid') {
        setShowLiveRaid(true);
      } else if (action === 'checkin') {
        if (selectedStudent) openEngagementAt('streak');
      } else if (action === 'badges') {
        openRewardsAt('badges');
      } else if (action === 'create-pin') {
        if (selectedStudent && !selectedStudent.hasRecoveryPin) {
          setShowPinPromptModal(true);
        }
      }
    },
    [selectedStudent, openMiniGameAt, openEngagementAt],
  );
  const fridayUnlockedAlready = Boolean(
    selectedStudent &&
      fridayStatus.featuredItem &&
      selectedStudent.unlockedItems.includes(fridayStatus.featuredItem.id),
  );
  const fridayCompletedToday = useMemo(
    () =>
      studentOnlyResults.some((r) => {
        if (r.subjectId !== FRIDAY_MISSION_ID || r.score < 60) return false;
        const d = new Date(r.completedAt);
        if (Number.isNaN(d.getTime())) return false;
        return getTodayJakartaIso(d) === fridayStatus.todayIso;
      }),
    [studentOnlyResults, fridayStatus.todayIso],
  );

  const umumCount = gradeSubjects.filter((s) => s.category !== 'pai-mulok').length;
  const paiMulokCount = gradeSubjects.filter((s) => s.category === 'pai-mulok').length;
  const visibleSubjects = isCoreSmp8
    ? SMP8_SUBJECTS
    : isCoreSd4
      ? categoryFilter === 'semua'
        ? SUBJECTS
        : SUBJECTS.filter((s) => s.category === categoryFilter)
      : gradeSubjects;

  const renderExamAndSubjectsSection = (includeEventBanner: boolean = true, conciseSchedule: boolean = false) => {
    const displayedScheduleDays =
      conciseSchedule && !showAllExamDays
        ? EXAM_SCHEDULE.filter((day) => {
            const isTodayOrTomorrow = day.examDate === todayIso || day.unlockDate === todayIso;
            const hasReady = day.subjects.some((sid) => scheduleStatusMap.get(sid)?.isUnlocked);
            return isTodayOrTomorrow || hasReady;
          }).slice(0, 2)
        : EXAM_SCHEDULE;

    const visibleDaysFinal =
      displayedScheduleDays.length > 0 ? displayedScheduleDays : EXAM_SCHEDULE.slice(0, 2);

    return (
    <div className="space-y-6">
      {/* ==================== EVENT SPESIAL MINGGU BERKAH KOIN (KHUSUS SD) ==================== */}
      {includeEventBanner && !isSmp && (
        <SundayEventBanner
          student={selectedStudent}
          studentResults={studentOnlyResults}
          onOpenEvent={() => {
            onStartSundayEvent?.();
          }}
          onOpenShop={() => openShopAt('hat_glasses')}
        />
      )}

      {/* ==================== JADWAL / PETA MISI BERURUTAN ==================== */}
      {isCoreSd4 ? (
        <section id="jadwal-ujian" className="space-y-4 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
                <CalendarDays className="h-4 w-4" />
                <span>
                  Jadwal Belajar · {activeGrade.label} · Hari ini{' '}
                  {formatShortIndoDate(todayIso)}
                </span>
              </div>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#263858]">
                {conciseSchedule && !showAllExamDays
                  ? 'Jadwal Ujian Aktif Hari Ini'
                  : 'Peta Misi Sesuai Jadwal Ujian Harian'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-2xl">
                {enforceSchedule
                  ? 'Selesaikan mapel yang sudah terbuka untuk lanjut membuka ujian hari berikutnya!'
                  : 'Seluruh 14 mata pelajaran saat ini sedang terbuka bebas untuk latihan.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {conciseSchedule && EXAM_SCHEDULE.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    setShowAllExamDays((v) => !v);
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap transition"
                >
                  {showAllExamDays ? 'Ringkas Jadwal' : `Lihat Semua ${EXAM_SCHEDULE.length} Hari`}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setShowWalkthrough(true);
                }}
                className="min-h-[40px] rounded-xl border border-sky-200 bg-white px-3.5 py-2 font-display text-xs font-bold text-sky-700 hover:bg-sky-50 inline-flex items-center gap-1.5 whitespace-nowrap transition"
              >
                <Compass className="h-4 w-4 text-sky-600" />
                <span>Tur Panduan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleDaysFinal.map((day) => {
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
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="font-mono text-slate-500">Hari {day.dayIndex + 1}</span>
                      {isTodayExam && <span className="text-sky-700">· Jadwal Ujian Hari Ini</span>}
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
      ) : isCoreSmp8 ? (
        <section id="jadwal-ujian" className="rounded-3xl border-2 border-cyan-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-cyan-950 p-5 sm:p-6 text-white shadow-md space-y-3 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" />
                <span>40 SOAL PREDIKSI OSN IPA SMP TINGKAT PROVINSI</span>
              </div>
              <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
                Alur Modul Berurutan + Video Pembahasan 3D Interaktif
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-cyan-100/90 max-w-2xl">
                Tidak ada kunci tanggal! Selesaikan Modul 1 dengan skor minimal 60 untuk langsung membuka Modul 2, 3, dan 4 kapan saja. Setiap jawaban langsung menampilkan animasi Video 3D interaktif.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setShowWalkthrough(true);
              }}
              className="min-h-[40px] rounded-xl border border-white/25 bg-white/10 px-4 py-2 font-display text-xs font-bold text-white hover:bg-white/20 inline-flex items-center gap-1.5 shrink-0 transition"
            >
              <Compass className="h-4 w-4 text-cyan-300" />
              <span>Tur Panduan</span>
            </button>
          </div>
        </section>
      ) : (
        <section id="jadwal-ujian" className="rounded-3xl border-2 border-sky-200 bg-white p-5 sm:p-6 shadow-xs space-y-2 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>MODUL PUBLIK TERBUKA · {activeGrade.label.toUpperCase()}</span>
              </span>
              <h2 className="mt-1.5 font-display text-lg sm:text-xl font-bold text-[#263858]">
                Semua Paket Mapel {activeGrade.shortLabel} Siap Dimainkan Kapan Saja
              </h2>
              <p className="text-xs text-slate-600">
                Pilih mata pelajaran di bawah ini atau masuk ke Hub Mini Game untuk latihan cepat!
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ==================== SUBJECT / MODULE CARDS ==================== */}
      <section id="daftar-mapel" className="space-y-5 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#263858]">
              {isCoreSmp8
                ? `4 Modul OSN IPA SMP (${activeGrade.shortLabel})`
                : `Semua ${visibleSubjects.length} Mata Pelajaran (${activeGrade.shortLabel})`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isCoreSmp8
                ? 'Setiap modul berisi 10 soal OSN IPA interaktif + Video Pembahasan 3D otomatis setelah menjawab!'
                : 'Ketuk mata pelajaran yang sudah terbuka untuk menaklukkan Pos 1 sampai Bos Akhir!'}
            </p>
          </div>

          {isCoreSd4 && (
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
                PAI &amp; Mulok ({paiMulokCount})
              </button>
            </div>
          )}
        </div>

        <div className={`grid grid-cols-1 md:grid-cols-2 ${isSmp ? 'lg:grid-cols-2' : 'lg:grid-cols-3'} gap-5`}>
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
                      <span>{isSmp ? status.scheduleDay.shortDateLabel : `Jadwal: ${status.scheduleDay.shortDateLabel}`}</span>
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
                        <span>
                          {status.isCompleted
                            ? 'Mainkan Lagi & Peringkat'
                            : isSmp
                              ? 'Mulai Modul + Video 3D'
                              : 'Mulai Petualangan'}
                        </span>
                      </>
                    ) : status.statusKind === 'prereq_locked' ? (
                      <>
                        <Lock className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {isSmp ? 'Selesaikan Modul Sebelumnya (≥60)' : 'Selesaikan Jadwal Sebelumnya'}
                        </span>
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
    </div>
    );
  };

  const renderAllQuestsSection = () =>
    selectedStudent && (
      <section
        id="misi-harian-lengkap"
        className="rounded-3xl border-2 border-amber-200 bg-white p-5 sm:p-6 shadow-xs space-y-4 scroll-mt-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-700">
              <Target className="h-4 w-4 text-violet-600" />
              <span>Mode 2 · Tantangan Harian &amp; Mingguan (WIB)</span>
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-[#263858]">
              Selesaikan Misi untuk Memanen Koin Tambahan
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setQuestViewTab('active');
                }}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  questViewTab === 'active'
                    ? 'bg-white text-[#1554B8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Misi Aktif ({quests.filter((q) => q.claimed).length}/{quests.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setQuestViewTab('history');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  questViewTab === 'history'
                    ? 'bg-white text-[#1554B8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Riwayat ({questHistory.length})</span>
              </button>
            </div>
          </div>
        </div>

        {questClaimError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800 flex items-center justify-between gap-2">
            <span>{questClaimError}</span>
            <button
              type="button"
              onClick={() => setQuestClaimError(null)}
              className="text-rose-700 underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {questViewTab === 'active' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {quests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              const isBusy = claimingQuestId === q.id;
              const statusText =
                q.status === 'claimed'
                  ? 'Diklaim'
                  : q.status === 'completed'
                    ? 'Siap Diklaim'
                    : q.status === 'in_progress'
                      ? 'Berlangsung'
                      : q.status === 'expired'
                        ? 'Kedaluwarsa'
                        : 'Belum Dimulai';
              const statusTone =
                q.status === 'claimed'
                  ? 'bg-emerald-100 text-emerald-800'
                  : q.status === 'completed'
                    ? 'bg-amber-200 text-amber-950'
                    : q.status === 'in_progress'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-slate-200 text-slate-700';

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    q.claimed
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : q.completed
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono font-bold uppercase text-slate-500">
                          {q.cycle === 'daily' ? 'Harian' : 'Mingguan'}
                        </span>
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${statusTone}`}>
                          {statusText}
                        </span>
                        {(q.bonusMultiplier || 1) > 1 && (
                          <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-extrabold text-violet-800">
                            {q.bonusMultiplier}× Bonus
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-700 shrink-0">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />+{q.rewardCoins}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-slate-900">{q.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{q.description}</p>
                    {q.windowLabel && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{q.windowLabel}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-600 tabular-nums">
                      <span>
                        Progres: {q.progress}/{q.target}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          q.claimed ? 'bg-emerald-500' : q.completed ? 'bg-amber-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>

                    {q.claimed ? (
                      <div className="min-h-[36px] rounded-xl bg-emerald-100 text-emerald-800 px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Sudah Diklaim (1× Siklus)</span>
                      </div>
                    ) : q.completed ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          void handleClaimQuestWithBusy(q.id);
                        }}
                        className="w-full min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 text-white px-3 py-1.5 font-display text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Menyimpan ke Server...' : `Klaim +${q.rewardCoins} Koin`}</span>
                      </button>
                    ) : (
                      <div className="min-h-[34px] rounded-xl border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 flex items-center justify-center">
                        Teruskan Misi Ini
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {questHistory.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
                Belum ada riwayat klaim tantangan yang tercatat. Selesaikan misi pertamamu hari ini!
              </div>
            ) : (
              questHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="font-mono text-slate-500">{item.cycleLabel}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                          item.cycle === 'compensation'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.cycle === 'weekly'
                              ? 'bg-violet-100 text-violet-800'
                              : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {item.cycle === 'compensation'
                          ? 'Kompensasi Server'
                          : item.cycle === 'weekly'
                            ? 'Mingguan'
                            : 'Harian'}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 truncate">
                      {item.title}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-extrabold text-amber-800 shrink-0">
                    <Coins className="h-3.5 w-3.5 text-amber-500" />
                    +{item.rewardCoins.toLocaleString('id-ID')}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    );

  const renderCollectionSection = () => (
    <section id="koleksi-lencana" className="scroll-mt-20 space-y-4">
      {selectedStudent && (
        <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-white to-sky-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-display text-lg font-bold text-[#263858]">
              Studio Avatar 3D &amp; Toko Koin
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              Kamu punya{' '}
              <strong className="font-mono text-amber-700">{displayCoins.toLocaleString('id-ID')} Koin</strong>{' '}
              dan <strong className="font-mono text-sky-700">{selectedStudent.unlockedItems.length}</strong>{' '}
              item terbuka.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                openShopAt('hat_glasses', 'studio');
              }}
              className="min-h-[42px] rounded-2xl border border-sky-300 bg-white px-4 py-2 font-display text-xs sm:text-sm font-bold text-[#1554B8] hover:bg-sky-50 inline-flex items-center gap-1.5"
            >
              <Palette className="h-4 w-4 text-sky-600" />
              <span>Studio 360°</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                openShopAt('hat_glasses', 'shop');
              }}
              className="min-h-[42px] rounded-2xl arena-gold-cta px-4 py-2 font-display text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Gift className="h-4 w-4" />
              <span>Buka Toko Koin</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                openRewardsAt('badges');
              }}
              className="min-h-[42px] rounded-2xl border border-violet-300 bg-violet-50 px-4 py-2 font-display text-xs sm:text-sm font-bold text-violet-800 hover:bg-violet-100 inline-flex items-center gap-1.5"
            >
              <Award className="h-4 w-4 text-violet-600" />
              <span>Pusat Prestasi</span>
            </button>
          </div>
        </div>
      )}

      {selectedStudent ? (
        <AchievementBadges
          results={studentOnlyResults}
          targetScore={parentConfig.targetScore}
          student={selectedStudent}
          engagement={engagementData}
          completedTopicsCount={completedTopicsCount}
        />
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <Award className="mx-auto h-9 w-9 text-amber-500" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            Koleksi Badge Mapel &amp; Medali Prestasi Pribadi
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Masukkan namamu &amp; buat Avatar 3D di atas agar kamu bisa mengoleksi badge setiap mata pelajaran dan medali prestasimu sendiri!
          </p>
        </div>
      )}
    </section>
  );

  return (
    <div
      className="relative min-h-screen pb-24 md:pb-8 overflow-x-clip pt-safe"
      style={{
        background: 'linear-gradient(180deg, #35A6FF 0%, #7CD2FF 48%, #BBE8FF 100%)',
      }}
    >
      {/* Sunny 3D Cartoon Sky & Floating Islands Outer Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={SKY_BACKDROP_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-85"
        />
        <div
          className={`absolute inset-0 transition-colors ${
            isDarkMode ? 'bg-slate-950/65' : 'bg-sky-400/15'
          }`}
        />
      </div>

      {/* Top Hero Crest (SD: ARENA SUKMA | SMP: ARENA SAINS) */}
      <ArenaHeroBanner gradeId={effectiveGradeId} />

      {/* Main Glossy Royal Blue Adventure Shell */}
      <div className="relative z-10 mx-auto max-w-[1380px] md:px-4">
        <div className="arena-shell-frame md:rounded-[34px] border-0 md:border-4 border-[#73C7FF] overflow-x-clip">
          {/* Top Game HUD */}
          <GameTopHud
            student={selectedStudent}
            activeGrade={activeGrade}
            gameLevel={studentLevelInfo.level}
            xpInLevelText={xpInLevelText}
            xpProgressPct={studentLevelInfo.progressPct}
            displayCoins={selectedStudent ? displayCoins : guestSession?.earnedCoins || 0}
            coinGainDelta={coinGainDelta}
            fairTotalXp={fairStudentXp}
            isDarkMode={isDarkMode}
            onToggleDarkMode={onToggleDarkMode}
            onChangeGradeId={onChangeGradeId}
            onOpenShop={() => (selectedStudent ? openShopAt('hat_glasses', 'shop') : onExitGuestTrial?.())}
            onOpenAchievements={() => openRewardsAt('badges')}
            onOpenProfile={() => (selectedStudent ? handleSidebarOrDockNav('profil') : onExitGuestTrial?.())}
            onOpenWalkthrough={() => setShowWalkthrough(true)}
            onOpenParentPortal={onOpenParentPortal}
            onOpenSundayEvent={() => onStartSundayEvent?.()}
            onOpenEngagement={selectedStudent ? () => openEngagementAt('streak') : undefined}
            onLogoutStudent={selectedStudent && onLogoutStudent ? handleRequestLogout : undefined}
            streakDays={engagementData?.streakDays || 0}
            hasCheckedInCurrentCycle={hasCheckedInCurrentCycle}
            highestRaidBossLevel={engagementData?.highestRaidBossLevel || 0}
            unclaimedRewardsCount={totalUnclaimedRewardsCount}
            unclaimedRewardsCoins={totalUnclaimedRewardsCoins}
            onOpenUnclaimedRewards={() => scrollToSection('home-unclaimed-rewards', 'beranda')}
            notificationPermission={notifPermission}
            onRequestPhoneNotifications={handleRequestPhoneNotifications}
            onOpenCreatePin={() => {
              if (selectedStudent && !selectedStudent.hasRecoveryPin) {
                setShowPinPromptModal(true);
              }
            }}
            onOpenLiveRaid={() => setShowLiveRaid(true)}
            onOpenMabarDuel={() => openMiniGameAt('duel')}
            onOpenMissions={() => {
              setActiveTab('beranda');
              setHomeHubTab('misi');
            }}
            equippedTitleLabel={equippedTitleMeta?.label}
            guestMode={isGuestMode}
            quests={quests}
            parentConfig={parentConfig}
          />

          {/* Body: Left Sidebar + Inner Arena Stage */}
          <div className="flex flex-col lg:flex-row min-h-[540px]">
            <GameLeftSidebar
              activeTab={activeTab}
              onSelectTab={handleSidebarOrDockNav}
              onLogoutStudent={selectedStudent && onLogoutStudent ? handleRequestLogout : undefined}
            />

            <main className="flex-1 min-w-0 bg-[#EEF6FF]/95 dark:bg-slate-950/95 p-3 sm:p-5 lg:p-6 space-y-5">
              {/* Developer-only Switcher & Quick Bypass Bar (Hidden from all students) */}
              {isDev && (
                <div className="rounded-2xl border-2 border-amber-400/70 bg-slate-900 px-3.5 py-2.5 text-white flex flex-wrap items-center justify-between gap-2 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                    <span className="text-amber-300">DEV MODE AKTIF</span>
                    <span className="hidden sm:inline text-slate-300">
                      · Stealth Publik · Toko 0 Koin · Semua Misi Terbuka
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onChangeGradeId?.('sd-4');
                      }}
                      className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                        !isSmp
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      Kelas 4 SD
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onChangeGradeId?.('smp-8');
                      }}
                      className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                        isSmp
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      Kelas 8 SMP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onStartFridayMission?.();
                      }}
                      className="rounded-xl bg-rose-500/90 hover:bg-rose-400 px-2.5 py-1 text-[11px] font-bold text-white transition"
                    >
                      Test Misi Jum&apos;at
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onOpenParentPortal?.();
                      }}
                      className="rounded-xl bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white transition"
                    >
                      Portal Admin
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Mobile Grade Indicator Bar */}
              <div className="flex sm:hidden items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-white px-3 py-2">
                <span className="text-xs font-bold text-[#263858] truncate">
                  {brand.taglineId}
                </span>
                {isDev ? (
                  <select
                    aria-label="Pilih Jenjang Kelas"
                    value={activeGrade.id}
                    onChange={(e) => {
                      sfx.playTap();
                      onChangeGradeId?.(e.target.value);
                    }}
                    className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-bold text-[#1554B8]"
                  >
                    {ACADEMIC_GRADES.filter((g) => g.isLiveFull || g.id === activeGrade.id).map(
                      (g) => (
                        <option key={g.id} value={g.id}>
                          {g.shortLabel}
                        </option>
                      ),
                    )}
                  </select>
                ) : (
                  <span className="rounded-lg bg-sky-50 px-2 py-1 text-xs font-bold text-[#1554B8] shrink-0">
                    {activeGrade.shortLabel}
                  </span>
                )}
              </div>

              {/* Running Text Feature Update Ticker */}
              {!isFirstMissionMandatory && (
                <FeatureAnnouncementTicker
                  showPinReminder={Boolean(
                    selectedStudent && !isDev && !selectedStudent.hasRecoveryPin,
                  )}
                  highestRaidBossLevel={engagementData?.highestRaidBossLevel || 0}
                  streakDays={engagementData?.streakDays || 0}
                  onAction={handleTickerAction}
                />
              )}

              {/* Compact PIN Reminder Banner if student has not configured Login PIN */}
              {selectedStudent && !isDev && !isFirstMissionMandatory && !selectedStudent.hasRecoveryPin && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-sky-300 bg-sky-50/90 px-4 py-2.5 text-xs text-slate-800 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2787F5] text-white">
                      <KeyRound className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="font-bold text-[#1554B8]">Amankan Akunmu: </span>
                      <span>Kamu belum membuat PIN Login 4–6 digit agar progres aman saat masuk kembali.</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setShowPinPromptModal(true);
                    }}
                    className="min-h-[36px] rounded-xl bg-[#2787F5] hover:bg-[#1554B8] px-3.5 py-1.5 font-display text-xs font-bold text-white whitespace-nowrap transition shrink-0"
                  >
                    Buat PIN Login Sekarang
                  </button>
                </div>
              )}

              {showApologyBanner && selectedStudent && !isDev && !isFirstMissionMandatory && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-amber-50 to-sky-50 px-4 py-3 text-sm text-slate-900 shadow-xs">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-xs">
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-slate-900">
                        Mohon Maaf &amp; Hadiah +1.000 Koin Gratis!
                      </p>
                      <p className="text-xs font-medium text-slate-700">
                        Maaf atas kendala sinkronisasi server sebelumnya. Seluruh siswa menerima kompensasi{' '}
                        <span className="font-bold text-amber-700">+1.000 Koin Belajar</span> langsung ke saldo akunmu.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openShopAt('hat_glasses')}
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition"
                    >
                      Buka Toko
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowApologyBanner(false)}
                      className="rounded-xl border border-slate-300 bg-white/80 hover:bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              )}

              {celebrationBanner && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-slate-900 shadow-xs">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                    <span>{celebrationBanner}</span>
                  </div>
                  <div className="flex items-center gap-3 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        openRewardsAt('badges');
                      }}
                      className="rounded-xl bg-violet-600 hover:bg-violet-500 px-3 py-1 text-xs font-bold text-white transition"
                    >
                      Lihat di Pusat Prestasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setCelebrationBanner(null)}
                      className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              )}

              {lockedNotice && (
                <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950 shadow-xs">
                  {lockedNotice}
                </div>
              )}

              {isGuestMode && guestSession && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-sky-50 px-4 py-3 text-xs text-slate-800 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="font-bold text-emerald-800">Mode Coba Gratis (Tamu · {activeGrade.label}): </span>
                      <span>
                        Kamu sudah mengumpulkan{' '}
                        <strong className="font-mono text-amber-700">
                          {guestSession.earnedCoins.toLocaleString('id-ID')} Koin sementara
                        </strong>{' '}
                        ({guestSession.sessionsCount} sesi).
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      onExitGuestTrial?.();
                    }}
                    className="min-h-[38px] rounded-xl bg-[#2787F5] hover:bg-[#1554B8] px-3.5 py-1.5 font-display text-xs font-bold text-white whitespace-nowrap transition shrink-0"
                  >
                    Simpan Progres &amp; Buat Akun (PIN)
                  </button>
                </div>
              )}

              {/* Primary Onboarding or Active Game Lobby Content */}
              <section id="profil-pemain" className="scroll-mt-20">
                {(!selectedStudent && !isGuestMode) || isFirstMissionMandatory ? (
                    <OnboardingFlow
                      selectedStudent={selectedStudent}
                      isFirstMissionMandatory={isFirstMissionMandatory}
                      nextReadySubject={nextReadySubject}
                      completedTopics={learningProgress?.completedTopics || []}
                      guestTrialSummary={guestSession}
                      loggedOutStudentName={loggedOutStudentName}
                      onDismissLoggedOutNotice={onDismissLoggedOutNotice}
                      onStartGuestTrial={onStartGuestTrial}
                      onCompleteTopic={onCompleteTopic}
                      onAddStudent={onAddStudent}
                      onStartFirstMission={() => onStartSubject(nextReadySubject.id)}
                      onOpenInteractiveTour={() => setShowWalkthrough(true)}
                      onOpenParentPortal={onOpenParentPortal}
                    />
                ) : activeTab === 'profil' && selectedStudent ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setActiveTab('beranda');
                        }}
                        className="min-h-[40px] rounded-xl border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50 inline-flex items-center gap-1.5"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali ke Beranda</span>
                      </button>
                      <span className="text-xs font-bold text-slate-600">
                        {activeGrade.label} · Lv. {studentLevelInfo.level}
                      </span>
                    </div>
                    <StudentPersonalProfile
                      student={selectedStudent}
                      studentLockToken={studentLockToken}
                      studentResults={studentOnlyResults}
                      completedSubjects={completedSubjects}
                      parentConfig={parentConfig}
                      nextReadySubject={nextReadySubject}
                      gradeLevel={activeGrade.id}
                      displayCoins={displayCoins}
                      coinGainDelta={coinGainDelta}
                      currentRankEntry={currentStudentRankEntry}
                      engagement={engagementData}
                      completedTopicsCount={completedTopicsCount}
                      studentClasses={studentClasses}
                      onOpenEngagement={() => openEngagementAt('pet')}
                      onRefreshClasses={refreshEngagementAndClasses}
                      showSingleWebGL={
                        canUseWebGL &&
                        !showShopModal &&
                        !showRewardsModal &&
                        !showMiniGameHub &&
                        !showEngagementHub &&
                        !shareRankEntry &&
                        !showLogoutConfirmModal
                      }
                      onStudentUpdated={onStudentUpdated}
                      onShareRank={(entry) => setShareRankEntry(entry)}
                      onEquipEmote={handleEquipProfileEmote}
                      onStartSubject={handleAttemptSubject}
                      onOpenShop={(tab) => openShopAt(tab || 'hat_glasses', 'shop')}
                      onOpenStudio={(tab) => openShopAt(tab || 'hat_glasses', 'studio')}
                      onOpenRewardCenter={() => openRewardsAt('badges')}
                      onOpenSundayEvent={onStartSundayEvent}
                      onLogoutStudent={onLogoutStudent ? handleRequestLogout : undefined}
                    />
                  </div>
                ) : activeTab === 'ujian' ? (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setActiveTab('beranda');
                        }}
                        className="min-h-[40px] rounded-xl border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50 inline-flex items-center gap-1.5"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali ke Beranda</span>
                      </button>
                      <span className="text-xs font-bold text-slate-600">
                        {isSmp ? 'Arena Modul OSN IPA' : 'Arena Ujian & Misi Mapel'} · {activeGrade.label}
                      </span>
                    </div>
                    {renderExamAndSubjectsSection(true, false)}
                  </div>
                ) : activeTab === 'koleksi' ? (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setActiveTab('beranda');
                        }}
                        className="min-h-[40px] rounded-xl border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50 inline-flex items-center gap-1.5"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali ke Beranda</span>
                      </button>
                      <span className="text-xs font-bold text-slate-600">
                        {earnedMedalCount}/{allAchievementBadges.length} Badge Prestasi
                      </span>
                    </div>
                    {renderCollectionSection()}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Prominent Unclaimed Coin Rewards Claim Hub on Beranda */}
                    {selectedStudent && (totalUnclaimedRewardsCount > 0 || homeRewardFeedback) && (
                      <section
                        id="home-unclaimed-rewards"
                        aria-label="Hadiah Koin Siap Diklaim"
                        className="scroll-mt-20 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 p-4 sm:p-5 shadow-md space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
                              <Gift className="h-6 w-6" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                                  {totalUnclaimedRewardsCount > 0
                                    ? `${totalUnclaimedRewardsCount} Hadiah Menunggu`
                                    : 'Berhasil Diklaim'}
                                </span>
                                {totalUnclaimedRewardsCoins > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-800">
                                    <Coins className="h-3.5 w-3.5 text-amber-500" />
                                    Total +{totalUnclaimedRewardsCoins.toLocaleString('id-ID')} Koin
                                  </span>
                                )}
                              </div>
                              <h2 className="mt-1 font-display text-base sm:text-lg font-extrabold text-slate-900">
                                {totalUnclaimedRewardsCount > 0
                                  ? 'Hadiah Koin & Bonus Siap Diklaim!'
                                  : 'Semua Hadiah Aktif Sudah Masuk Saldomu!'}
                              </h2>
                            </div>
                          </div>

                          {totalUnclaimedRewardsCount > 1 && (
                            <button
                              type="button"
                              disabled={claimingRewardKey !== null}
                              onClick={() => void handleClaimAllHomeRewards()}
                              className="min-h-[42px] shrink-0 rounded-2xl arena-gold-cta px-4 py-2 font-display text-xs sm:text-sm font-extrabold text-[#3E1F00] shadow-sm hover:brightness-105 disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                              <Sparkles className="h-4 w-4" />
                              <span>
                                {claimingRewardKey === 'all'
                                  ? 'Mengklaim Semua...'
                                  : `Klaim Semua (+${totalUnclaimedRewardsCoins.toLocaleString('id-ID')} Koin)`}
                              </span>
                            </button>
                          )}
                        </div>

                        {homeRewardFeedback && (
                          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              <span>{homeRewardFeedback}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setHomeRewardFeedback(null)}
                              className="text-emerald-700 underline shrink-0"
                            >
                              Tutup
                            </button>
                          </div>
                        )}

                        {totalUnclaimedRewardsCount > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                            {claimableDailyReward && (
                              <div className="rounded-2xl border border-amber-300 bg-white p-3.5 flex items-center justify-between gap-3 shadow-2xs">
                                <div className="min-w-0">
                                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-rose-600">
                                    <CalendarCheck2 className="h-3.5 w-3.5" />
                                    <span>Check-In Harian (07.00 WIB)</span>
                                  </div>
                                  <p className="font-display text-sm font-extrabold text-slate-900 truncate">
                                    Absen Hari ke-{claimableDailyReward.day}
                                  </p>
                                  <p className="font-mono text-xs font-extrabold text-amber-700">
                                    +{claimableDailyReward.coins} Koin · {claimableDailyReward.bonusLabel}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={claimingRewardKey !== null}
                                  onClick={() => void handleClaimDailyCheckinFromHome()}
                                  className="shrink-0 min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 font-display text-xs font-extrabold text-slate-950 shadow-2xs disabled:opacity-50"
                                >
                                  {claimingRewardKey === 'daily-checkin' ? '...' : 'Klaim'}
                                </button>
                              </div>
                            )}

                            {claimableSeasonTiers.map((tier) => (
                              <div
                                key={`home-season-${tier.tier}`}
                                className="rounded-2xl border border-indigo-200 bg-white p-3.5 flex items-center justify-between gap-3 shadow-2xs"
                              >
                                <div className="min-w-0">
                                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-indigo-700">
                                    <Award className="h-3.5 w-3.5" />
                                    <span>{CURRENT_SEASON_NAME} · Tier {tier.tier}</span>
                                  </div>
                                  <p className="font-display text-sm font-extrabold text-slate-900 truncate">
                                    {tier.title}
                                  </p>
                                  <p className="font-mono text-xs font-extrabold text-amber-700">
                                    +{tier.rewardCoins} Koin
                                    {tier.unlockTitleId ? ' + Gelar Khusus' : ''}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={claimingRewardKey !== null}
                                  onClick={() =>
                                    void handleClaimSeasonTierFromHome(
                                      tier.tier,
                                      tier.rewardCoins,
                                      tier.title,
                                    )
                                  }
                                  className="shrink-0 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-1.5 font-display text-xs font-extrabold text-white shadow-2xs disabled:opacity-50"
                                >
                                  {claimingRewardKey === `season-${tier.tier}` ? '...' : 'Klaim'}
                                </button>
                              </div>
                            ))}

                            {claimableHomeQuests.map((q) => (
                              <div
                                key={`home-quest-${q.id}`}
                                className="rounded-2xl border border-emerald-200 bg-white p-3.5 flex items-center justify-between gap-3 shadow-2xs"
                              >
                                <div className="min-w-0">
                                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-emerald-700">
                                    <Target className="h-3.5 w-3.5" />
                                    <span>{q.cycle === 'daily' ? 'Misi Harian' : 'Misi Mingguan'}</span>
                                  </div>
                                  <p className="font-display text-sm font-extrabold text-slate-900 truncate">
                                    {q.title}
                                  </p>
                                  <p className="font-mono text-xs font-extrabold text-amber-700">
                                    +{q.rewardCoins} Koin
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={claimingQuestId === q.id || claimingRewardKey !== null}
                                  onClick={() => void handleClaimQuestWithBusy(q.id)}
                                  className="shrink-0 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 font-display text-xs font-extrabold text-white shadow-2xs disabled:opacity-50"
                                >
                                  {claimingQuestId === q.id ? '...' : 'Klaim'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {/* PintarVerse Bento Learning HUD: Multi-Sekolah, Misi Penyelamatan & Live Raid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* 1. Kampus / Sekolah Saya */}
                      <div
                        className={`rounded-2xl border p-3.5 shadow-sm transition ${
                          isSmp
                            ? 'border-teal-500/30 bg-slate-900/90 text-slate-100'
                            : 'border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            Kampus / Sekolah
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300">
                            {getSchoolById(selectedSchoolId).badgeLabel}
                          </span>
                        </div>
                        <select
                          aria-label="Pilih Sekolah PintarVerse"
                          value={selectedSchoolId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedSchoolId(nextId);
                            if (typeof window !== 'undefined') {
                              localStorage.setItem('pintarverse_school_id', nextId);
                            }
                            if (selectedStudent) {
                              const tenant = getSchoolById(nextId);
                              onStudentUpdated({
                                ...selectedStudent,
                                schoolId: tenant.id,
                                schoolName: tenant.name,
                              });
                            }
                          }}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-400"
                        >
                          {SCHOOL_TENANTS.map((sch) => (
                            <option key={sch.id} value={sch.id}>
                              {sch.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 2. Misi Penyelamatan Materi (Spaced Repetition) */}
                      {(() => {
                        const weakList = computeWeakTopicPriorities(studentOnlyResults, 2);
                        return (
                          <div
                            className={`rounded-2xl border p-3.5 shadow-sm ${
                              isSmp
                                ? 'border-amber-500/30 bg-slate-900/90 text-slate-100'
                                : 'border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                <Target className="w-3.5 h-3.5" /> Misi Penyelamatan Materi
                              </span>
                            </div>
                            {weakList.length > 0 ? (
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold truncate">{weakList[0].topic}</p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {weakList[0].subjectTitle} · Perlu diulang
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    sfx.playTap();
                                    handleAttemptSubject(weakList[0].subjectId);
                                  }}
                                  className="shrink-0 rounded-xl bg-amber-500 hover:bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition"
                                >
                                  Latih
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Semua topik aman terkendali! Kerjakan kuis baru untuk menjaga penguasaanmu.
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      {/* 3. Live Quiz Raid Escalation */}
                      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-600 to-violet-600 p-3.5 text-white shadow-sm flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-100">
                            Co-op Arena · Boss Lv.{Math.max(1, (engagementData?.highestRaidBossLevel || 0) + 1)}
                          </span>
                          <p className="text-sm font-extrabold leading-tight">Live Quiz Raid</p>
                          <p className="text-[11px] text-indigo-100/90 truncate">
                            Soal baru tiap sesi · Kalahkan Boss berurutan!
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setShowLiveRaid(true);
                          }}
                          className="shrink-0 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 px-3 py-2 text-xs font-extrabold shadow transition"
                        >
                          Masuk Raid
                        </button>
                      </div>
                    </div>

                    {/* Hero Challenge Banner: 1v1 Mabar / Duel Bareng Teman */}
                    <div className="relative overflow-hidden rounded-3xl border-2 border-fuchsia-300 bg-gradient-to-r from-indigo-700 via-fuchsia-600 to-amber-500 p-4 sm:p-5 text-white shadow-md">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/20 shadow-sm">
                            <Swords className="h-6 w-6 text-amber-200" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                                <Flame className="h-3 w-3 text-rose-600" />
                                Mode 1v1 Mabar
                              </span>
                              <span className="text-[11px] font-bold text-amber-100">
                                {engagementData?.duelWins
                                  ? `${engagementData.duelWins} Kemenangan Duel`
                                  : 'Hadiah +35 Koin & Badge Mabar'}
                              </span>
                            </div>
                            <h2 className="mt-1 font-display text-lg sm:text-xl font-extrabold leading-tight">
                              Duel 1v1 &amp; Mabar Adu Cepat Bareng Teman!
                            </h2>
                            <p className="text-xs text-white/90 leading-relaxed">
                              Buat Kode Room untuk mabar teman sekolah atau tantang Bot Kiko sekarang. Buktikan siapa tercepat!
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              openMiniGameAt('duel');
                            }}
                            className="min-h-[44px] rounded-2xl bg-white hover:bg-amber-50 px-4 py-2 font-display text-xs sm:text-sm font-extrabold text-fuchsia-800 shadow-sm transition inline-flex items-center gap-2 whitespace-nowrap"
                          >
                            <Swords className="h-4 w-4 shrink-0" />
                            <span>Main Duel 1v1</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setShowMabarPromoModal(true);
                            }}
                            className="min-h-[44px] rounded-2xl border border-white/45 bg-white/15 hover:bg-white/25 px-3.5 py-2 font-display text-xs font-bold text-white transition inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Users className="h-4 w-4 shrink-0" />
                            <span>Info &amp; Ajak</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <GameLobbyStage
                      student={selectedStudent || guestProfileProxy}
                      activeGrade={activeGrade}
                      gameLevel={selectedStudent ? studentLevelInfo.level : 1}
                      xpInLevelText={selectedStudent ? xpInLevelText : 'Mode Coba Gratis'}
                      xpProgressPct={selectedStudent ? studentLevelInfo.progressPct : 15}
                      displayCoins={selectedStudent ? displayCoins : guestSession?.earnedCoins || 0}
                      fairTotalXp={fairStudentXp}
                      emote={activeEmote}
                      unlockedEmotes={unlockedEmotes}
                      currentRankEntry={currentStudentRankEntry}
                      nextReadySubject={nextReadySubject}
                      nextReadyStatus={scheduleStatusMap.get(nextReadySubject.id)}
                      quests={quests}
                      claimingQuestId={claimingQuestId}
                      completedSubjectCount={completedCountInGrade}
                      totalSubjectCount={gradeSubjects.length}
                      earnedMedalCount={earnedMedalCount}
                      totalMedalCount={allAchievementBadges.length}
                      petLevel={equippedPetLevel}
                      showSingleWebGL={
                        canUseWebGL &&
                        !showShopModal &&
                        !showRewardsModal &&
                        !showMiniGameHub &&
                        !showLiveRaid &&
                        !showEngagementHub &&
                        !shareRankEntry &&
                        !showLogoutConfirmModal
                      }
                      onEmoteChange={handleEquipProfileEmote}
                      onOpenWorld3D={() => onOpenWorld3D?.()}
                      onStartSubject={handleAttemptSubject}
                      onClaimQuest={handleClaimQuestWithBusy}
                      onViewAllQuests={() => focusHomeHubTab('misi')}
                      onViewProgressDetail={() => (selectedStudent ? setActiveTab('profil') : onExitGuestTrial?.())}
                    onViewExamSchedule={() => focusHomeHubTab('mapel')}
                    onOpenSundayEvent={() => onStartSundayEvent?.()}
                    onOpenFridayMission={() => onStartFridayMission?.()}
                    onViewAchievements={() => focusHomeHubTab('peringkat')}
                    onOpenShop={() => (selectedStudent ? openShopAt('hat_glasses', 'shop') : onExitGuestTrial?.())}
                    onOpenStudio={() => (selectedStudent ? openShopAt('hat_glasses', 'studio') : onExitGuestTrial?.())}
                    onOpenRewardCenter={() => openRewardsAt('overview')}
                    onViewLeaderboard={() => focusHomeHubTab('peringkat')}
                  />
                  </div>
                )}
              </section>

              {/* Simplified Concise Segmented Home Hub (replaces long stacked sections on Beranda) */}
              {activeTab === 'beranda' && !isFirstMissionMandatory && (
                <div className="space-y-4 pt-1">
                  <div
                    id="home-hub-tabs"
                    className="scroll-mt-20 rounded-2xl border-2 border-sky-200 bg-white p-2 shadow-xs flex flex-wrap items-center gap-1.5"
                    role="tablist"
                    aria-label="Menu Cepat Beranda"
                  >
                    {(
                      [
                        {
                          id: 'mapel',
                          label: isSmp ? 'Modul OSN' : 'Mapel & Jadwal',
                          icon: BookOpen,
                          badge: null,
                        },
                        {
                          id: 'misi',
                          label: 'Misi Harian',
                          icon: Target,
                          badge: claimableQuestCount > 0 ? claimableQuestCount : null,
                        },
                        {
                          id: 'event-aktif',
                          label: 'Event Aktif',
                          icon: Flame,
                          badge: fridayStatus.isActive ? 'Live' : null,
                        },
                        {
                          id: 'event-selesai',
                          label: 'Event Selesai',
                          icon: CalendarCheck2,
                          badge: null,
                        },
                        {
                          id: 'peringkat',
                          label: 'Peringkat & Lencana',
                          icon: Trophy,
                          badge: null,
                        },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = homeHubTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            sfx.playTap();
                            setHomeHubTab(item.id);
                          }}
                          className={`min-h-[42px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl px-2.5 sm:px-3.5 py-2 font-display text-[11px] sm:text-xs md:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#2787F5] text-white shadow-xs'
                              : 'text-slate-700 hover:bg-sky-50 hover:text-[#1554B8]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                          {item.badge !== null && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                                active
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div id="home-hub-panel" className="scroll-mt-20">
                    {homeHubTab === 'mapel' && renderExamAndSubjectsSection(false, true)}

                    {homeHubTab === 'misi' &&
                      (selectedStudent ? (
                        renderAllQuestsSection()
                      ) : (
                        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
                          Buat akunmu di atas untuk membuka Misi Harian &amp; Mingguan!
                        </div>
                      ))}

                    {homeHubTab === 'event-aktif' && (
                      <div className="space-y-4">
                        <FridayDropMarquee
                          onOpenFridayMission={() => onStartFridayMission?.()}
                          isDeveloper={isDev}
                          hasUnlockedFeatured={fridayUnlockedAlready}
                          completedToday={fridayCompletedToday}
                        />
                        {!isSmp && (
                          <SundayEventBanner
                            student={selectedStudent}
                            studentResults={studentOnlyResults}
                            onOpenEvent={() => {
                              onStartSundayEvent?.();
                            }}
                            onOpenShop={() => openShopAt('hat_glasses')}
                          />
                        )}
                      </div>
                    )}

                    {homeHubTab === 'event-selesai' && (
                      <FinishedEventsSection
                        student={selectedStudent}
                        studentResults={studentOnlyResults}
                        isSmp={isSmp}
                        isDeveloper={isDev}
                        cmsStore={cmsStore}
                        onOpenActiveEvents={() => setHomeHubTab('event-aktif')}
                        onOpenShop={() => openShopAt('hat_glasses', 'shop')}
                      />
                    )}

                    {homeHubTab === 'peringkat' && (
                      <div className="space-y-6">
                        <div id="papan-peringkat" className="scroll-mt-20">
                          <SubjectLeaderboard
                            defaultFilter="all"
                            results={publicResults}
                            students={publicStudents}
                            studentClasses={studentClasses}
                            currentStudentName={isDev ? '' : selectedStudent?.name || ''}
                            gradeId={effectiveGradeId}
                            compact
                          />
                        </div>
                        {renderCollectionSection()}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </main>
          </div>

          {/* Desktop & Tablet Bottom Glossy 5-Menu Game Dock */}
          <GameBottomDock
            activeTab={activeTab}
            claimableCount={totalUnclaimedRewardsCount}
            onHome={() => handleSidebarOrDockNav('beranda')}
            onMiniGames={() => {
              sfx.playTap();
              openMiniGameAt('speed');
            }}
            onOpenRewards={() => openRewardsAt('overview')}
            onOpenShop={() => (selectedStudent ? openShopAt('hat_glasses', 'studio') : onExitGuestTrial?.())}
            onLeaderboard={() => scrollToSection('papan-peringkat', 'beranda')}
          />
        </div>
      </div>

      {/* Mobile Fixed 5-Menu Bottom Navigation */}
      <MobileBottomTabBar
        activeTab={activeTab}
        claimableCount={totalUnclaimedRewardsCount}
        onHome={() => handleSidebarOrDockNav('beranda')}
        onMiniGames={() => {
          sfx.playTap();
          openMiniGameAt('speed');
        }}
        onOpenRewards={() => openRewardsAt('overview')}
        onOpenShop={() => (selectedStudent ? openShopAt('hat_glasses', 'studio') : onExitGuestTrial?.())}
        onLeaderboard={() => scrollToSection('papan-peringkat', 'beranda')}
      />

      {/* Modals */}
      {showShopModal && selectedStudent && (
        <CoinShopModal
          student={selectedStudent}
          results={studentOnlyResults}
          initialTab={shopInitialTab}
          initialMode={shopInitialMode}
          studentLockToken={studentLockToken}
          activeGradeId={effectiveGradeId}
          petLevelByPetId={petLevelByPetId}
          onClose={() => setShowShopModal(false)}
          onStudentUpdated={onStudentUpdated}
        />
      )}

      <RewardsGiftModal
        isOpen={showRewardsModal}
        student={selectedStudent}
        quests={quests}
        claimingQuestId={claimingQuestId}
        currentRankEntry={currentStudentRankEntry}
        gradeId={effectiveGradeId}
        initialTab={rewardsInitialTab}
        results={studentOnlyResults}
        targetScore={parentConfig.targetScore}
        studentLockToken={studentLockToken}
        learningProgress={learningProgress}
        engagement={engagementData}
        onClaimQuest={handleClaimQuestWithBusy}
        onOpenShop={() => openShopAt('hat_glasses', 'shop')}
        onOpenSundayEvent={() => onStartSundayEvent?.()}
        onOpenFridayMission={() => onStartFridayMission?.()}
        onShareRank={(entry) => setShareRankEntry(entry)}
        onClose={() => setShowRewardsModal(false)}
      />

      {shareRankEntry && (
        <RankShare3DModal
          isOpen={Boolean(shareRankEntry)}
          entry={shareRankEntry}
          results={publicResults}
          student={selectedStudent}
          targetScore={parentConfig.targetScore}
          subjectLabel={isSmp ? 'Peringkat Gabungan Modul OSN IPA' : 'Peringkat Gabungan Semua Mapel'}
          onClose={() => setShareRankEntry(null)}
        />
      )}

      <MiniGameHubModal
        isOpen={showMiniGameHub}
        student={selectedStudent || guestProfileProxy}
        studentLockToken={studentLockToken || undefined}
        gradeId={effectiveGradeId}
        nextReadySubject={nextReadySubject}
        initialTab={miniGameInitialTab}
        guestMode={isGuestMode || !selectedStudent}
        onCoinsAndEngagementUpdated={(payload) => {
          if (payload.student) onStudentUpdated(payload.student);
          if (payload.engagement) setEngagementData(payload.engagement);
          if ((isGuestMode || !selectedStudent) && payload.guestCoinsDelta) {
            onUpdateGuestSession?.((prev) => ({
              ...prev,
              earnedCoins: prev.earnedCoins + (payload.guestCoinsDelta || 0),
              sessionsCount: prev.sessionsCount + 1,
            }));
          }
        }}
        onLaunchSubject={(sid) => handleAttemptSubject(sid as SubjectId)}
        onClose={() => setShowMiniGameHub(false)}
      />

      <LiveRaidModal
        open={showLiveRaid}
        onClose={() => setShowLiveRaid(false)}
        student={selectedStudent || guestProfileProxy}
        schoolName={getSchoolById(selectedSchoolId).name}
        subjects={gradeSubjects}
        engagement={engagementData}
        studentLockToken={studentLockToken || undefined}
        guestMode={isGuestMode || !selectedStudent}
        onEngagementUpdated={(eng, updatedStudent) => {
          setEngagementData(eng);
          if (updatedStudent) onStudentUpdated(updatedStudent);
        }}
        onRewardCoins={(coins) => {
          if (selectedStudent) {
            onStudentUpdated({
              ...selectedStudent,
              coins: (selectedStudent.coins || 0) + coins,
              totalCoinsEarned: (selectedStudent.totalCoinsEarned || 0) + coins,
            });
          } else {
            onUpdateGuestSession?.((prev) => ({
              ...prev,
              earnedCoins: prev.earnedCoins + coins,
              sessionsCount: prev.sessionsCount + 1,
            }));
          }
        }}
      />

      <MabarDuelPromoModal
        isOpen={showMabarPromoModal}
        student={selectedStudent}
        engagement={engagementData}
        onStartDuel={() => {
          setShowMabarPromoModal(false);
          openMiniGameAt('duel');
        }}
        onDismissToday={() => {
          if (selectedStudent) {
            try {
              localStorage.setItem(
                `pintarverse_mabar_promo_seen_${selectedStudent.id}_${currentCheckinCycleKey}`,
                '1',
              );
            } catch {
              // ignore
            }
          }
          setShowMabarPromoModal(false);
        }}
        onClose={() => setShowMabarPromoModal(false)}
      />

      {selectedStudent && (
        <EngagementHubModal
          isOpen={showEngagementHub}
          student={selectedStudent}
          studentLockToken={studentLockToken || undefined}
          engagement={engagementData}
          initialTab={engagementInitialTab}
          showWebGL={
            canUseWebGL &&
            !showShopModal &&
            !showRewardsModal &&
            !showMiniGameHub &&
            !showLiveRaid &&
            !showLogoutConfirmModal
          }
          onEngagementUpdated={(eng, updatedStudent) => {
            setEngagementData(eng);
            persistEngagementLocally(selectedStudent.id, eng);
            if (updatedStudent) onStudentUpdated(updatedStudent);
          }}
          onOpenShop={() => {
            setShowEngagementHub(false);
            openShopAt('pet', 'shop');
          }}
          onClose={() => setShowEngagementHub(false)}
        />
      )}

      <StudentWalkthrough
        isOpen={showWalkthrough}
        isRegistered={Boolean(selectedStudent)}
        isSmp={isSmp}
        onClose={handleCloseWalkthrough}
        onOpenShop={() => openShopAt('hat_glasses')}
        onFocusHomeSection={handleFocusFromWalkthrough}
      />

      {selectedStudent && !isDev && (
        <LoginPinPromptModal
          isOpen={showPinPromptModal}
          student={selectedStudent}
          studentLockToken={studentLockToken}
          onPinSaved={(updated) => {
            try {
              sessionStorage.setItem(`arena_sukma_pin_prompt_seen_${updated.id}`, '1');
            } catch {
              // ignore
            }
            setPinPromptCheckedId(updated.id);
            void clearPhoneNotificationTag('pintarverse-pin-reminder');
            onStudentUpdated({ ...updated, hasRecoveryPin: true });
            setCelebrationBanner(
              `PIN Login untuk ${updated.name} berhasil disimpan! Akunmu sekarang aman saat keluar atau pindah HP.`,
            );
          }}
          onDismiss={handleDismissPinPrompt}
        />
      )}

      {showApologyModal && selectedStudent && !isDev && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apology-comp-title"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-300 bg-white shadow-2xl">
            <div className="bg-gradient-to-br from-[#1554B8] via-[#1D6CE0] to-[#0EA5E9] px-6 py-5 text-white">
              <button
                type="button"
                aria-label="Tutup pemberitahuan kompensasi"
                onClick={() => dismissApologyModal(false)}
                className="absolute right-4 top-4 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30 transition"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950 shadow-xs">
                <Gift className="h-4 w-4" />
                <span>PEMBERITAHUAN PENTING</span>
              </div>
              <h2 id="apology-comp-title" className="mt-3 text-xl font-extrabold leading-tight">
                Mohon Maaf &amp; Hadiah +1.000 Koin Gratis!
              </h2>
            </div>

            <div className="space-y-4 px-6 py-5 text-slate-800">
              <p className="text-sm leading-relaxed text-slate-700">
                Halo <span className="font-extrabold text-slate-900">{selectedStudent.name}</span>! Kami mohon maaf sebesar-besarnya atas kendala sinkronisasi server sebelumnya yang membuat sebagian progres sempat tertunda.
              </p>

              <div className="flex items-center justify-between rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-xs">
                    <Coins className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
                      Kompensasi Resmi Server
                    </p>
                    <p className="text-lg font-extrabold text-slate-900">
                      +1.000 Koin Belajar Gratis
                    </p>
                  </div>
                </div>
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Saldo koin kamu saat ini adalah{' '}
                <span className="font-extrabold text-[#1554B8]">
                  {selectedStudent.coins.toLocaleString('id-ID')} Koin
                </span>
                . Koin sudah masuk otomatis dan bisa langsung kamu pakai di Toko Avatar!
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => dismissApologyModal(false)}
                  className="flex-1 rounded-2xl bg-[#1554B8] hover:bg-[#12469B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition"
                >
                  Terima +1.000 Koin &amp; Lanjut Belajar
                </button>
                <button
                  type="button"
                  onClick={() => dismissApologyModal(true)}
                  className="rounded-2xl border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 px-4 py-3 text-sm font-extrabold text-amber-900 transition"
                >
                  Belanja di Toko Avatar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showLogoutConfirmModal && selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-logout-confirm-title"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-rose-200 bg-white text-slate-900 shadow-2xl">
            <div className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogOut className="h-5 w-5 shrink-0" />
                <h2 id="student-logout-confirm-title" className="font-display text-lg font-bold">
                  Keluar / Ganti Akun
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup konfirmasi keluar"
                onClick={() => setShowLogoutConfirmModal(false)}
                className="rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#1554B8] font-display text-lg font-extrabold">
                  {selectedStudent.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-slate-900 truncate">
                    {selectedStudent.name}
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    {activeGrade.label} · Lv. {studentLevelInfo.level} ·{' '}
                    {displayCoins.toLocaleString('id-ID')} Koin
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <p>
                  Yakin ingin keluar dari akun <strong>{selectedStudent.name}</strong> di perangkat ini?
                </p>
                {!selectedStudent.hasRecoveryPin && !isDev ? (
                  <div className="rounded-xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 space-y-1">
                    <div className="font-extrabold text-amber-900">
                      ⚠️ Kamu belum membuat PIN Login!
                    </div>
                    <p>
                      Jika kamu keluar sekarang tanpa PIN, akunmu akan terkunci dan hanya bisa dibuka kembali lewat <strong>Portal Pantau Ortu / Admin</strong> (Reset PIN atau Tautan Masuk). Buat PIN dulu yuk (cuma 5 detik)!
                    </p>
                  </div>
                ) : (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    Tenang! Semua Koin, XP, dan badge kamu tetap tersimpan aman. Setelah keluar, pilih <strong>“Sudah Punya Akun”</strong> dan masukkan username + PIN Login kamu untuk masuk kembali.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {!selectedStudent.hasRecoveryPin && !isDev && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setShowLogoutConfirmModal(false);
                      setShowPinPromptModal(true);
                    }}
                    className="w-full min-h-[46px] rounded-2xl bg-[#2787F5] hover:bg-[#1554B8] px-4 py-2.5 font-display text-xs sm:text-sm font-bold text-white shadow-sm transition inline-flex items-center justify-center gap-1.5"
                  >
                    <KeyRound className="h-4 w-4 shrink-0" />
                    <span>Buat PIN Login Dulu (Disarankan)</span>
                  </button>
                )}
                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setShowLogoutConfirmModal(false);
                    }}
                    className="flex-1 min-h-[44px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Batal, Tetap di Akun Ini
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    className="flex-1 min-h-[44px] rounded-2xl bg-rose-600 hover:bg-rose-700 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white shadow-sm transition inline-flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>
                      {!selectedStudent.hasRecoveryPin && !isDev
                        ? 'Tetap Keluar Tanpa PIN'
                        : 'Ya, Keluar & Ganti Akun'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
