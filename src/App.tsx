import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { LiveActivityTicker } from './components/LiveActivityTicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ParentHub, type CloudSyncStatusInfo } from './components/ParentHub';
import { QuizSession } from './components/QuizSession';
import { StudentArena } from './components/StudentArena';
import { SukmaAcademy } from './components/SukmaAcademy';
import { SukmaWorld3D } from './components/SukmaWorld3D';
import { SundayPromoModal } from './components/SundayPromoModal';
import {
  getStudentCompletedSubjects,
  getStudentResults,
  getSubjectScheduleStatus,
  getTodayJakartaIso,
} from './data/examSchedule';
import { findAcademyTopicForWeakTopic } from './data/academyData';
import {
  FRIDAY_MISSION_ID,
  FRIDAY_MISSION_MIN_PASS_SCORE,
  buildFridayMissionSubjectConfig,
} from './data/fridayDrop';
import { SMP8_MODULES, SUBJECTS, getSubjectById, getSubjectsForGrade, isSmpGrade } from './data/subjects';
import {
  SUNDAY_EVENT_ID,
  buildSundayEventSubjectConfig,
  getSundayEventStatus,
} from './data/sundayEvent';
import {
  BRAND_IDENTITY,
  DEFAULT_GRADE_ID,
  SMP_BRAND_IDENTITY,
} from './data/worldConfig';
import {
  deleteStudentFromFirestore,
  isAdminEmail,
  subscribeToFirebaseAuth,
  syncWorkspaceWithFirestore,
} from './services/firebaseClient';
import type {
  CmsStore,
  ExamMode,
  LearningProgressStore,
  StudentEngagementState,
  StudentLearningProgress,
} from './types/platform';
import type {
  AddStudentResult,
  Avatar3DConfig,
  GradeTierId,
  LevelStage,
  ParentConfig,
  QuizQuestion,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from './types/quiz';
import { detectEarnedAchievementIds } from './utils/achievements';
import { apiFetch } from './utils/apiBase';
import { DEVELOPER_STUDENT_ID, isDeveloperStudent } from './utils/developer';
import { computeFairSubjectXpSummary, getLevelInfo } from './utils/leveling';
import { flushPendingResults } from './utils/pendingSyncQueue';
import { readStoredPortalSession } from './utils/portalAuth';

const DEFAULT_PARENT_CONFIG: ParentConfig = {
  parentName: 'Ayah & Bunda',
  targetScore: 80,
  encouragementNote: 'Semangat belajarnya, nak! Kerjakan pelan-pelan dan teliti ya!',
  enforceSchedule: true,
};

const STUDENT_STORAGE_KEY = 'kisi4_selected_student_id';
const STUDENT_LOCK_TOKEN_KEY = 'kisi4_student_lock_token';
const PASSPORT_STORAGE_KEY = 'kisi4_passport_v1';
const THEME_STORAGE_KEY = 'kisi4_theme_mode';

interface PortablePassport {
  student: StudentProfile;
  results: QuizResultRecord[];
  learning?: StudentLearningProgress;
  engagement?: StudentEngagementState;
  lockToken: string | null;
  savedAt: string;
}

function readLocalPassport(): PortablePassport | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.student && typeof parsed.student.name === 'string') {
      return parsed as PortablePassport;
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalPassport(passport: PortablePassport | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!passport) {
      localStorage.removeItem(PASSPORT_STORAGE_KEY);
      return;
    }
    localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(passport));
  } catch {
    // ignore storage errors
  }
}

type AppRoute =
  | { kind: 'arena' }
  | { kind: 'world' }
  | { kind: 'academy'; subjectId?: SubjectId; topicId?: string }
  | { kind: 'parent'; portalSection?: 'parent' | 'teacher' | 'admin' }
  | { kind: 'sunday' }
  | { kind: 'friday' }
  | { kind: 'subject'; subjectId: SubjectId; mode?: ExamMode; firstMissionLock?: boolean };

function resolveRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return { kind: 'arena' };

  const params = new URLSearchParams(window.location.search);
  const rawQueryMapel = params.get('mapel')?.trim().toLowerCase();
  if (rawQueryMapel === SUNDAY_EVENT_ID) {
    return { kind: 'sunday' };
  }
  if (rawQueryMapel === FRIDAY_MISSION_ID) {
    return { kind: 'friday' };
  }
  const queryMapel = getSubjectById(rawQueryMapel);
  if (queryMapel) {
    return { kind: 'subject', subjectId: queryMapel.id };
  }

  const pathSeg = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  if (pathSeg === 'pantau' || pathSeg === 'orangtua') {
    return { kind: 'parent', portalSection: 'parent' };
  }
  if (pathSeg === 'guru') {
    return { kind: 'parent', portalSection: 'teacher' };
  }
  if (pathSeg === 'admin') {
    return { kind: 'parent', portalSection: 'admin' };
  }
  if (pathSeg === 'dunia' || pathSeg === 'world') {
    return { kind: 'world' };
  }
  if (pathSeg === 'academy') {
    const subParam = getSubjectById(params.get('sub')?.trim().toLowerCase());
    const topicParam = params.get('topic')?.trim() || undefined;
    return { kind: 'academy', subjectId: subParam?.id, topicId: topicParam };
  }
  if (pathSeg === SUNDAY_EVENT_ID) {
    return { kind: 'sunday' };
  }
  if (pathSeg === FRIDAY_MISSION_ID) {
    return { kind: 'friday' };
  }

  const pathMapel = getSubjectById(pathSeg);
  if (pathMapel) {
    return { kind: 'subject', subjectId: pathMapel.id };
  }

  return { kind: 'arena' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => resolveRouteFromLocation());
  const [parentConfig, setParentConfig] = useState<ParentConfig>(DEFAULT_PARENT_CONFIG);
  const [results, setResults] = useState<QuizResultRecord[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STUDENT_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [studentLockToken, setStudentLockToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STUDENT_LOCK_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [deletedUsernames, setDeletedUsernames] = useState<string[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<{ text: string; isError?: boolean } | null>(
    null,
  );
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatusInfo>({
    state: 'idle',
  });
  const [backendReady, setBackendReady] = useState(false);
  const [cmsStore, setCmsStore] = useState<CmsStore | null>(null);
  const [learningProgress, setLearningProgress] = useState<StudentLearningProgress>({
    gradeLevel: DEFAULT_GRADE_ID,
    completedTopics: [],
    claimedQuests: {},
    updatedAt: '',
  });
  const [allLearningStore, setAllLearningStore] = useState<LearningProgressStore>({
    byStudentId: {},
  });
  const [showSundayPromoModal, setShowSundayPromoModal] = useState(false);
  const [loggedOutStudentName, setLoggedOutStudentName] = useState<string | null>(null);
  const [guestSession, setGuestSession] = useState<{
    gradeId: GradeTierId;
    earnedCoins: number;
    sessionsCount: number;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem('arena_sukma_guest_session_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.gradeId === 'string') {
        return {
          gradeId: parsed.gradeId as GradeTierId,
          earnedCoins: Number(parsed.earnedCoins || 0),
          sessionsCount: Number(parsed.sessionsCount || 0),
        };
      }
      return null;
    } catch {
      return null;
    }
  });
  const persistGuestSession = useCallback(
    (
      next:
        | { gradeId: GradeTierId; earnedCoins: number; sessionsCount: number }
        | null,
    ) => {
      setGuestSession(next);
      try {
        if (!next) {
          sessionStorage.removeItem('arena_sukma_guest_session_v1');
        } else {
          sessionStorage.setItem('arena_sukma_guest_session_v1', JSON.stringify(next));
        }
      } catch {
        // ignore storage errors
      }
    },
    [],
  );
  const passportSyncedRef = useRef(false);
  const passportSyncInFlightRef = useRef(false);
  const passportBootstrappedRef = useRef(false);
  const backendLoadedRef = useRef(false);
  const initialCloudPullDoneRef = useRef(false);
  const autoSyncBusyRef = useRef(false);
  const lastAutoSyncHashRef = useRef<string>('');
  const portalCloudRoleCacheRef = useRef<{ uid: string; eligible: boolean } | null>(null);
  const flushingQueueRef = useRef(false);
  const resultsRef = useRef<QuizResultRecord[]>(results);
  resultsRef.current = results;
  const studentsRef = useRef<StudentProfile[]>(students);
  studentsRef.current = students;

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((user) => {
      setFirebaseUser(user);
      if (!user) {
        initialCloudPullDoneRef.current = false;
        lastAutoSyncHashRef.current = '';
        portalCloudRoleCacheRef.current = null;
        setCloudSyncStatus({ state: 'idle' });
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDarkMode);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDarkMode ? '#0b1120' : '#0284C7');
      }
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDarkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDarkMode]);

  const loadBackendState = useCallback(async () => {
    try {
      const [cfgRes, resRes, stuRes, cmsRes, learnAllRes] = await Promise.all([
        apiFetch('/api/config'),
        apiFetch('/api/results'),
        apiFetch('/api/students'),
        apiFetch('/api/cms/public'),
        apiFetch('/api/learning/state?all=1'),
      ]);

      let loadedResults: QuizResultRecord[] = [];
      let loadedStudents: StudentProfile[] = [];
      let stuFetchOk = false;

      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        setParentConfig({
          parentName: cfg.parentName || DEFAULT_PARENT_CONFIG.parentName,
          targetScore:
            typeof cfg.targetScore === 'number'
              ? cfg.targetScore
              : DEFAULT_PARENT_CONFIG.targetScore,
          encouragementNote:
            typeof cfg.encouragementNote === 'string'
              ? cfg.encouragementNote
              : DEFAULT_PARENT_CONFIG.encouragementNote,
          enforceSchedule:
            typeof cfg.enforceSchedule === 'boolean'
              ? cfg.enforceSchedule
              : DEFAULT_PARENT_CONFIG.enforceSchedule,
        });
      }
      if (resRes.ok) {
        const data = await resRes.json();
        if (Array.isArray(data.results)) {
          loadedResults = data.results;
          setResults(loadedResults);
        }
      }
      if (stuRes.ok) {
        stuFetchOk = true;
        const data = await stuRes.json();
        if (Array.isArray(data.students)) {
          loadedStudents = data.students;
          setStudents(loadedStudents);
        }
        if (Array.isArray(data.deletedUsernames)) {
          setDeletedUsernames(data.deletedUsernames);
        }
      }
      if (cmsRes.ok) {
        const cmsJson = await cmsRes.json().catch(() => null);
        if (cmsJson?.cms) {
          setCmsStore(cmsJson.cms as CmsStore);
        }
      }
      let loadedLearningById: Record<string, StudentLearningProgress> = {};
      if (learnAllRes.ok) {
        const learnJson = await learnAllRes.json().catch(() => null);
        if (learnJson?.learning?.byStudentId) {
          loadedLearningById = learnJson.learning.byStudentId as Record<string, StudentLearningProgress>;
          setAllLearningStore(learnJson.learning as LearningProgressStore);
        }
      }
      backendLoadedRef.current = true;
      setBackendReady(true);

      // Developer Stealth Rehydration: if Developer Ferry is active on this browser, restore privately via /api/developer/unlock
      const passport = readLocalPassport();
      let storedStuId: string | null = null;
      let storedToken: string | null = null;
      try {
        storedStuId = localStorage.getItem(STUDENT_STORAGE_KEY);
        storedToken = localStorage.getItem(STUDENT_LOCK_TOKEN_KEY);
      } catch {
        // ignore
      }
      const isLocalDevSession =
        storedStuId === DEVELOPER_STUDENT_ID ||
        Boolean(passport?.student && isDeveloperStudent(passport.student));

      if (isLocalDevSession && (storedToken || passport?.lockToken)) {
        const devToken = storedToken || passport?.lockToken || '';
        const devRes = await apiFetch('/api/developer/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: devToken }),
        });
        if (devRes.ok) {
          const devJson = await devRes.json().catch(() => null);
          if (devJson?.student) {
            const devStudent = devJson.student as StudentProfile;
            loadedStudents = [
              ...loadedStudents.filter((s) => !isDeveloperStudent(s) && s.id !== devStudent.id),
              devStudent,
            ];
            setStudents(loadedStudents);
            if (Array.isArray(devJson.results) && devJson.results.length > 0) {
              const resMap = new Map(loadedResults.map((r) => [r.id, r]));
              for (const r of devJson.results as QuizResultRecord[]) {
                resMap.set(r.id, r);
              }
              loadedResults = Array.from(resMap.values()).sort(
                (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
              );
              setResults(loadedResults);
            }
            setSelectedStudentId(devStudent.id);
            if (devJson.lockToken) {
              setStudentLockToken(devJson.lockToken);
            }
          }
          passportBootstrappedRef.current = true;
        }
      } else if (
        passport &&
        !isDeveloperStudent(passport.student) &&
        stuFetchOk &&
        !passportSyncedRef.current &&
        !passportSyncInFlightRef.current
      ) {
        // Cross-domain passport recovery for regular students (never sync Developer to public endpoints)
        const serverStu = loadedStudents.find(
          (s) =>
            s.id === passport.student.id ||
            s.name.trim().toLowerCase() === passport.student.name.trim().toLowerCase(),
        );
        const serverResultIds = new Set(loadedResults.map((r) => r.id));
        const hasUnsyncedLocalResults = passport.results.some((r) => !serverResultIds.has(r.id));
        const serverLearn = serverStu ? loadedLearningById[serverStu.id] : undefined;
        const passLearn = passport.learning;
        const hasUnsyncedLearning = Boolean(
          passLearn &&
            (!serverLearn ||
              (passLearn.completedTopics || []).some(
                (t) => !(serverLearn.completedTopics || []).includes(t),
              ) ||
              Object.entries(passLearn.claimedQuests || {}).some(([cycle, arr]) =>
                (arr || []).some((qid) => !(serverLearn.claimedQuests?.[cycle] || []).includes(qid)),
              )),
        );
        const hasUnsyncedCleared = Boolean(
          serverStu &&
            Object.entries(passport.student.clearedLevels || {}).some(([subId, lvls]) =>
              (lvls || []).some((lvl) => !(serverStu.clearedLevels?.[subId] || []).includes(lvl)),
            ),
        );
        const hasUnsyncedStudentExtras = Boolean(
          serverStu &&
            ((passport.student.unlockedItems || []).some(
              (item) => !(serverStu.unlockedItems || []).includes(item),
            ) ||
              (passport.student.totalCoinsEarned || 0) > (serverStu.totalCoinsEarned || 0) ||
              (passport.student.coins || 0) > (serverStu.coins || 0) ||
              (passport.student.totalXp || 0) > (serverStu.totalXp || 0) ||
              hasUnsyncedCleared),
        );

        let cachedEngagement: StudentEngagementState | undefined = passport.engagement;
        try {
          const rawEng = localStorage.getItem(`pintarverse_engagement_v1_${passport.student.id}`);
          if (rawEng) {
            cachedEngagement = JSON.parse(rawEng) as StudentEngagementState;
          }
        } catch {
          // ignore
        }

        if (
          !serverStu ||
          hasUnsyncedLocalResults ||
          hasUnsyncedLearning ||
          hasUnsyncedStudentExtras ||
          Boolean(
            cachedEngagement?.lastCheckinDate ||
              cachedEngagement?.raidClears ||
              cachedEngagement?.seasonPoints ||
              (cachedEngagement?.claimedSeasonTiers && cachedEngagement.claimedSeasonTiers.length > 0) ||
              (cachedEngagement?.petCareByPetId &&
                Object.keys(cachedEngagement.petCareByPetId).length > 0),
          )
        ) {
          passportSyncInFlightRef.current = true;
          try {
            const syncRes = await apiFetch('/api/students/sync-username', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: passport.student.name,
                starterAvatar: passport.student.avatar3d,
                gradeId: passport.student.gradeId,
                passport: {
                  student: passport.student,
                  results: passport.results,
                  learning: passport.learning,
                  engagement: cachedEngagement,
                  lockToken: passport.lockToken,
                },
                autoResume: true,
              }),
            });
            if (syncRes.status === 410) {
              // Deleted by parent -> clear stale browser passport & lock
              passportSyncedRef.current = true;
              passportBootstrappedRef.current = true;
              writeLocalPassport(null);
              setSelectedStudentId(null);
              setStudentLockToken(null);
            } else if (syncRes.ok) {
              passportSyncedRef.current = true;
              passportBootstrappedRef.current = true;
              const syncJson = await syncRes.json().catch(() => ({}));
              if (Array.isArray(syncJson.students)) {
                loadedStudents = syncJson.students;
                setStudents(loadedStudents);
              }
              if (Array.isArray(syncJson.results)) {
                loadedResults = syncJson.results;
                setResults(loadedResults);
              }
              if (syncJson.student) {
                setSelectedStudentId(syncJson.student.id);
                if (syncJson.lockToken) {
                  setStudentLockToken(syncJson.lockToken);
                }
                if (syncJson.learning && typeof syncJson.learning === 'object') {
                  const syncedProg = syncJson.learning as StudentLearningProgress;
                  setLearningProgress(syncedProg);
                  setAllLearningStore((prev) => ({
                    byStudentId: { ...prev.byStudentId, [syncJson.student.id]: syncedProg },
                  }));
                }
                if (syncJson.engagement && typeof syncJson.engagement === 'object') {
                  try {
                    localStorage.setItem(
                      `pintarverse_engagement_v1_${syncJson.student.id}`,
                      JSON.stringify(syncJson.engagement),
                    );
                  } catch {
                    // ignore
                  }
                }
              }
            }
          } finally {
            passportSyncInFlightRef.current = false;
          }
        } else {
          passportSyncedRef.current = true;
          passportBootstrappedRef.current = true;
        }
      } else if (stuFetchOk) {
        passportBootstrappedRef.current = true;
      }

      if (stuFetchOk) {
        setSelectedStudentId((prev) => {
          if (prev && loadedStudents.some((s) => s.id === prev)) return prev;
          return null;
        });
      }
    } catch {
      // Keep existing state on transient offline/network error
    }
  }, []);

  // Support parent-issued restore link: /?masuk=<studentId>&token=<lockToken>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const claimId = params.get('masuk');
    const claimToken = params.get('token');
    if (!claimId || !claimToken) return;

    (async () => {
      try {
        const res = await apiFetch('/api/students/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: claimId, token: claimToken }),
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.students)) {
            setStudents(json.students);
          }
          if (json.student && json.lockToken) {
            passportBootstrappedRef.current = true;
            setLoggedOutStudentName(null);
            handleStudentUpdated(json.student as StudentProfile);
            setSelectedStudentId(json.student.id);
            setStudentLockToken(json.lockToken);
          }
        }
      } catch {
        // ignore claim error
      } finally {
        params.delete('masuk');
        params.delete('token');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    })();
  }, []);

  useEffect(() => {
    loadBackendState();
  }, [loadBackendState]);

  useEffect(() => {
    try {
      if (selectedStudentId) {
        localStorage.setItem(STUDENT_STORAGE_KEY, selectedStudentId);
      } else {
        localStorage.removeItem(STUDENT_STORAGE_KEY);
      }
      if (studentLockToken) {
        localStorage.setItem(STUDENT_LOCK_TOKEN_KEY, studentLockToken);
      } else {
        localStorage.removeItem(STUDENT_LOCK_TOKEN_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [selectedStudentId, studentLockToken]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const selectedStudent = useMemo(
    () => (selectedStudentId ? students.find((s) => s.id === selectedStudentId) || null : null),
    [students, selectedStudentId],
  );

  // On student routes, require a valid device lockToken alongside selectedStudent
  const lockedStudent = useMemo(
    () => (selectedStudent && studentLockToken ? selectedStudent : null),
    [selectedStudent, studentLockToken],
  );

  // Persist portable passport whenever lockedStudent, results, or learningProgress update
  // Guarded by passportBootstrappedRef so initial server load never overwrites unsynced localStorage results mid-recovery
  useEffect(() => {
    if (!lockedStudent || !passportBootstrappedRef.current) return;
    const stuKey = lockedStudent.name.trim().toLowerCase();
    const ownResults = results.filter(
      (r) => r.studentId === lockedStudent.id || r.studentName.trim().toLowerCase() === stuKey,
    );
    let cachedEng: StudentEngagementState | undefined;
    try {
      const rawEng = localStorage.getItem(`pintarverse_engagement_v1_${lockedStudent.id}`);
      if (rawEng) cachedEng = JSON.parse(rawEng) as StudentEngagementState;
    } catch {
      // ignore
    }
    writeLocalPassport({
      student: lockedStudent,
      results: ownResults.slice(0, 120),
      learning: learningProgress,
      ...(cachedEng ? { engagement: cachedEng } : {}),
      lockToken: studentLockToken,
      savedAt: new Date().toISOString(),
    });
  }, [lockedStudent, results, learningProgress, studentLockToken]);

  // Load per-student Academy, Grade & Quest state
  useEffect(() => {
    let active = true;
    const stuId = lockedStudent?.id || '';
    const localKey = stuId ? `kisi4_learning_${stuId}` : 'kisi4_learning_guest';
    try {
      const cached = localStorage.getItem(localKey);
      if (cached) {
        const parsed = JSON.parse(cached) as StudentLearningProgress;
        if (parsed && typeof parsed === 'object') {
          setLearningProgress({
            gradeLevel: parsed.gradeLevel || DEFAULT_GRADE_ID,
            completedTopics: Array.isArray(parsed.completedTopics) ? parsed.completedTopics : [],
            claimedQuests: parsed.claimedQuests || {},
            ...(parsed.claimedQuestRewards && typeof parsed.claimedQuestRewards === 'object'
              ? { claimedQuestRewards: parsed.claimedQuestRewards }
              : {}),
            updatedAt: parsed.updatedAt || '',
          });
        }
      }
    } catch {
      // ignore storage errors
    }

    (async () => {
      try {
        const query = stuId ? `?studentId=${encodeURIComponent(stuId)}` : '';
        const res = await apiFetch(`/api/learning/state${query}`);
        if (!res.ok || !active) return;
        const json = await res.json().catch(() => null);
        if (json?.progress && active) {
          setLearningProgress(json.progress as StudentLearningProgress);
          try {
            localStorage.setItem(localKey, JSON.stringify(json.progress));
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore network error
      }
    })();

    return () => {
      active = false;
    };
  }, [lockedStudent?.id]);

  const ownResults = useMemo(
    () => (lockedStudent ? getStudentResults(lockedStudent.name, lockedStudent.id, results) : []),
    [lockedStudent, results],
  );

  const completedSubjectsSet = useMemo(
    () =>
      lockedStudent
        ? getStudentCompletedSubjects(lockedStudent.name, lockedStudent.id, results)
        : new Set<SubjectId>(),
    [lockedStudent, results],
  );

  const isDeveloper = useMemo(() => isDeveloperStudent(lockedStudent), [lockedStudent]);
  const effectiveGradeId = useMemo<GradeTierId>(() => {
    if (lockedStudent && !isDeveloper) {
      const g = lockedStudent.gradeId || 'sd-4';
      return /^(sd|smp|sma)-\d{1,2}$/.test(g) ? (g as GradeTierId) : 'sd-4';
    }
    if (!lockedStudent && guestSession?.gradeId) {
      return guestSession.gradeId;
    }
    const lg = learningProgress.gradeLevel;
    return /^(sd|smp|sma)-\d{1,2}$/.test(lg) ? (lg as GradeTierId) : 'sd-4';
  }, [lockedStudent, isDeveloper, guestSession?.gradeId, learningProgress.gradeLevel]);
  const isSmpActive = isSmpGrade(effectiveGradeId);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isSmpActive
      ? `${SMP_BRAND_IDENTITY.name} · ${SMP_BRAND_IDENTITY.concept}`
      : `${BRAND_IDENTITY.name} · ${BRAND_IDENTITY.concept}`;
  }, [isSmpActive]);

  const completedMainBadgeCount = useMemo(() => {
    const set = new Set<string>();
    completedSubjectsSet.forEach((sid) => {
      if ((sid as string) !== SUNDAY_EVENT_ID && (sid as string) !== FRIDAY_MISSION_ID) {
        set.add(sid);
      }
    });
    if (lockedStudent?.clearedLevels) {
      for (const [sid, arr] of Object.entries(lockedStudent.clearedLevels)) {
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
  }, [completedSubjectsSet, lockedStudent]);

  const isFirstMissionMandatory = useMemo(() => {
    if (!lockedStudent || isDeveloper) return false;
    const fairXp =
      ownResults.length > 0
        ? computeFairSubjectXpSummary(ownResults).totalFairXp
        : lockedStudent.totalXp || 0;
    return getLevelInfo(fairXp, lockedStudent.gradeId || effectiveGradeId).level === 1 && ownResults.length === 0;
  }, [lockedStudent, isDeveloper, ownResults, effectiveGradeId]);

  // Show Sunday Promo Popup once per session on Lobby (SD ONLY; suppressed on SMP & mandatory Level-1 onboarding)
  useEffect(() => {
    if (!backendReady || route.kind !== 'arena' || isFirstMissionMandatory || isSmpActive) {
      return;
    }
    try {
      if (sessionStorage.getItem('arena_sukma_sunday_promo_seen') === '1') {
        return;
      }
    } catch {
      // continue
    }
    const timer = window.setTimeout(() => {
      setShowSundayPromoModal(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [backendReady, route.kind, isFirstMissionMandatory, isSmpActive]);

  const navigateToPath = (targetPath: string, nextRoute: AppRoute, hash?: string) => {
    setRoute(nextRoute);
    const fullTarget = hash ? `${targetPath}${hash}` : targetPath;
    if (window.location.pathname + window.location.hash !== fullTarget || window.location.search) {
      window.history.pushState({}, '', fullTarget);
    }
    if (hash && hash.startsWith('#')) {
      setTimeout(() => {
        const el = document.getElementById(hash.slice(1));
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (nextRoute.kind !== 'subject') {
      loadBackendState();
    }
  };

  const navigateToSubject = (id: SubjectId, mode?: ExamMode) => {
    navigateToPath(`/${id}`, {
      kind: 'subject',
      subjectId: id,
      mode,
      firstMissionLock: isFirstMissionMandatory,
    });
  };

  const navigateToArena = (hash?: string) => {
    navigateToPath('/', { kind: 'arena' }, hash);
  };

  const navigateToWorld3D = () => {
    navigateToPath('/dunia', { kind: 'world' });
  };

  const navigateToAcademy = (subjectId?: SubjectId, topicId?: string) => {
    const query = new URLSearchParams();
    if (subjectId) query.set('sub', subjectId);
    if (topicId) query.set('topic', topicId);
    const qs = query.toString();
    navigateToPath(`/academy${qs ? `?${qs}` : ''}`, { kind: 'academy', subjectId, topicId });
  };

  const handleDismissSundayPromo = () => {
    try {
      sessionStorage.setItem('arena_sukma_sunday_promo_seen', '1');
    } catch {
      // ignore
    }
    setShowSundayPromoModal(false);
  };

  const handleRedirectFromSundayPromo = () => {
    try {
      sessionStorage.setItem('arena_sukma_sunday_promo_seen', '1');
    } catch {
      // ignore
    }
    setShowSundayPromoModal(false);
    navigateToPath(`/${SUNDAY_EVENT_ID}`, { kind: 'sunday' });
  };

  const resolvePortalBearerToken = useCallback(async (): Promise<string | null> => {
    const stored = readStoredPortalSession();
    if (
      firebaseUser?.emailVerified &&
      (!stored || stored.authProvider === 'google')
    ) {
      const idToken = await firebaseUser.getIdToken().catch(() => null);
      if (idToken) return idToken;
    }
    if (stored?.token && stored.token !== '__google__') return stored.token;
    if (firebaseUser?.emailVerified) {
      return firebaseUser.getIdToken().catch(() => null);
    }
    return null;
  }, [firebaseUser]);

  const handleSaveConfig = async (next: ParentConfig) => {
    setParentConfig(next);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const bearer = await resolvePortalBearerToken();
      if (bearer) {
        headers.Authorization = `Bearer ${bearer}`;
      }
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers,
        body: JSON.stringify(next),
      });
      if (res.ok) {
        const updated = await res.json();
        setParentConfig((prev) => ({ ...prev, ...updated }));
      }
    } catch {
      // ignore network error
    }
  };

  const handleSelectStudent = (student: StudentProfile) => {
    setSelectedStudentId(student.id);
  };

  const handleBindStudentOnDevice = (
    student: StudentProfile,
    lockToken: string,
    extraResults?: QuizResultRecord[],
  ) => {
    passportBootstrappedRef.current = true;
    handleStudentUpdated(student);
    if (Array.isArray(extraResults) && extraResults.length > 0) {
      setResults((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        for (const r of extraResults) map.set(r.id, r);
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
        );
      });
    }
    setSelectedStudentId(student.id);
    setStudentLockToken(lockToken);
  };

  const handleResetDeviceLock = () => {
    setSelectedStudentId(null);
    setStudentLockToken(null);
    writeLocalPassport(null);
  };

  const handleLogoutStudent = useCallback(() => {
    const prevName = selectedStudent?.name || null;
    try {
      localStorage.removeItem(STUDENT_STORAGE_KEY);
      localStorage.removeItem(STUDENT_LOCK_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
    writeLocalPassport(null);
    passportSyncedRef.current = false;
    setSelectedStudentId(null);
    setStudentLockToken(null);
    persistGuestSession(null);
    setLearningProgress({
      gradeLevel: DEFAULT_GRADE_ID,
      completedTopics: [],
      claimedQuests: {},
      updatedAt: '',
    });
    setLoggedOutStudentName(prevName);
    if (route.kind !== 'arena') {
      navigateToArena();
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedStudent?.name, persistGuestSession, route.kind]);

  const handleAddStudent = async (
    name: string,
    avatar3d?: Avatar3DConfig,
    isParentOverride: boolean = false,
    confirmSync: boolean = false,
    gradeId?: GradeTierId,
    recoveryOptions?: {
      recoveryPin?: string;
      initialRecoveryPin?: string;
      joinCode?: string;
      loginOnly?: boolean;
    },
  ): Promise<AddStudentResult> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isParentOverride) {
        const bearer = await resolvePortalBearerToken();
        if (bearer) {
          headers.Authorization = `Bearer ${bearer}`;
        }
      }
      const existingPassport = readLocalPassport();
      const passportForUser =
        existingPassport &&
        !isDeveloperStudent(existingPassport.student) &&
        existingPassport.student.name.trim().toLowerCase() === name.trim().toLowerCase()
          ? {
              student: existingPassport.student,
              results: existingPassport.results,
              learning: existingPassport.learning,
              lockToken: existingPassport.lockToken,
            }
          : undefined;

      const resolvedGradeId: GradeTierId = gradeId || effectiveGradeId || 'sd-4';

      const res = await apiFetch('/api/students/sync-username', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: name,
          starterAvatar: avatar3d,
          gradeId: resolvedGradeId,
          passport: passportForUser,
          confirmSync: confirmSync || isParentOverride,
          isParentOverride,
          ...(recoveryOptions?.loginOnly ? { loginOnly: true } : {}),
          ...(recoveryOptions?.recoveryPin ? { recoveryPin: recoveryOptions.recoveryPin } : {}),
          ...(recoveryOptions?.initialRecoveryPin
            ? { initialRecoveryPin: recoveryOptions.initialRecoveryPin }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          student: null,
          error: json?.error || 'Gagal menyimpan profil anak. Coba ulangi sesaat lagi.',
          existingPreview: json?.preview,
          pinRequired: Boolean(json?.pinRequired),
          pinInvalid: Boolean(json?.pinInvalid),
          recoveryRequired: Boolean(json?.recoveryRequired),
          notFound: Boolean(json?.notFound),
        };
      }
      if (json.needsConfirm && json.preview) {
        return {
          student: null,
          needsConfirm: true,
          existingPreview: json.preview,
        };
      }
      if (Array.isArray(json.students)) {
        setStudents(json.students);
      }
      if (Array.isArray(json.results)) {
        setResults(json.results);
      }
      if (json.student) {
        const addedStudent = json.student as StudentProfile;
        if (!isParentOverride) {
          passportBootstrappedRef.current = true;
          setLoggedOutStudentName(null);
          setSelectedStudentId(addedStudent.id);
          if (json.lockToken) {
            setStudentLockToken(json.lockToken);
          }
          persistGuestSession(null);
          if (recoveryOptions?.joinCode?.trim() && json.lockToken) {
            await apiFetch(`/api/students/${encodeURIComponent(addedStudent.id)}/join-class`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-student-token': String(json.lockToken),
              },
              body: JSON.stringify({ joinCode: recoveryOptions.joinCode.trim().toUpperCase() }),
            }).catch(() => {});
          }
          if (addedStudent.gradeId) {
            setLearningProgress((prev) => ({
              ...prev,
              gradeLevel: addedStudent.gradeId || prev.gradeLevel,
            }));
          }
          try {
            localStorage.setItem(
              `kisi4_seen_coins_${addedStudent.id}`,
              String(addedStudent.coins ?? 0),
            );
          } catch {
            // ignore
          }
        }
        return { student: addedStudent };
      }
      return { student: null, error: 'Gagal membuat profil anak.' };
    } catch {
      return { student: null, error: 'Koneksi bermasalah. Coba ulangi sesaat lagi.' };
    }
  };

  const handleRenameStudent = async (
    id: string,
    newName: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const bearer = await resolvePortalBearerToken();
      if (bearer) headers.Authorization = `Bearer ${bearer}`;
      const res = await apiFetch(`/api/parent/students/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ name: newName }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || 'Gagal mengubah username anak.' };
      }
      if (Array.isArray(json.students)) {
        setStudents(json.students);
      }
      if (Array.isArray(json.results)) {
        setResults(json.results);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi bermasalah saat menyimpan username.' };
    }
  };

  const handleDeleteStudent = async (id: string) => {
    const targetStu = students.find((s) => s.id === id);
    const targetKey = targetStu?.name ? targetStu.name.trim().toLowerCase() : '';
    setStudents((prev) => prev.filter((s) => s.id !== id));
    if (targetKey) {
      setDeletedUsernames((prev) => Array.from(new Set([...prev, targetKey])));
    }
    if (selectedStudentId === id) {
      setSelectedStudentId(null);
      setStudentLockToken(null);
      writeLocalPassport(null);
    }
    try {
      const headers: Record<string, string> = {};
      const bearer = await resolvePortalBearerToken();
      if (bearer) headers.Authorization = `Bearer ${bearer}`;
      const res = await apiFetch(`/api/students/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.students)) {
          setStudents(json.students);
        }
        if (Array.isArray(json.results)) {
          setResults(json.results);
        }
        if (Array.isArray(json.deletedUsernames)) {
          setDeletedUsernames(json.deletedUsernames);
        }
      }
      if (firebaseUser?.emailVerified) {
        void deleteStudentFromFirestore(id, targetStu?.name).catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  const handleStudentUpdated = (updated: StudentProfile) => {
    setStudents((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      if (!exists) return [...prev, updated];
      return prev.map((s) => (s.id === updated.id ? updated : s));
    });
  };

  const handleResultSaved = useCallback((rec: QuizResultRecord, updatedStudent?: StudentProfile) => {
    passportBootstrappedRef.current = true;
    const nextResults = [rec, ...resultsRef.current.filter((r) => r.id !== rec.id)];
    resultsRef.current = nextResults;
    setResults(nextResults);

    const targetStudent =
      updatedStudent ||
      studentsRef.current.find(
        (s) =>
          s.id === rec.studentId ||
          s.name.trim().toLowerCase() === rec.studentName.trim().toLowerCase(),
      );

    if (!targetStudent) return;

    const stuResults = nextResults.filter(
      (r) =>
        r.studentId === targetStudent.id ||
        r.studentName.trim().toLowerCase() === targetStudent.name.trim().toLowerCase(),
    );

    let cachedEngForAch: StudentEngagementState | null = null;
    try {
      const rawEng = localStorage.getItem(`pintarverse_engagement_v1_${targetStudent.id}`);
      if (rawEng) cachedEngForAch = JSON.parse(rawEng) as StudentEngagementState;
    } catch {
      cachedEngForAch = null;
    }

    const detectedAchievements = detectEarnedAchievementIds(
      stuResults,
      parentConfig.targetScore,
      targetStudent,
      rec,
      cachedEngForAch,
      learningProgress?.completedTopics?.length || 0,
    );

    // Explicit fast perfect-score check (< 3 minutes & score === 100)
    if (
      rec.durationSeconds > 0 &&
      rec.durationSeconds <= 180 &&
      rec.score === 100 &&
      !detectedAchievements.includes('kilat-sempurna')
    ) {
      detectedAchievements.push('kilat-sempurna');
    }

    const existingAchievements = new Set(targetStudent.achievements || []);
    const hasNewAchievements = detectedAchievements.some((id) => !existingAchievements.has(id));
    const mergedAchievements = Array.from(
      new Set([...(targetStudent.achievements || []), ...detectedAchievements]),
    );

    const enrichedStudent: StudentProfile = {
      ...targetStudent,
      achievements: mergedAchievements,
    };

    handleStudentUpdated(enrichedStudent);

    if (hasNewAchievements && mergedAchievements.length > 0) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) {
        headers['x-student-token'] = studentLockToken;
      }
      void apiFetch(`/api/students/${encodeURIComponent(enrichedStudent.id)}/achievements`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ achievements: mergedAchievements }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = await res.json().catch(() => null);
          if (json?.student) {
            handleStudentUpdated(json.student as StudentProfile);
          }
        })
        .catch(() => {
          // ignore network error; state already updated optimistically
        });
    }
  }, [parentConfig.targetScore, studentLockToken]);

  const triggerPendingQueueFlush = useCallback(async () => {
    if (flushingQueueRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    flushingQueueRef.current = true;
    try {
      let storedToken = studentLockToken;
      if (!storedToken && typeof window !== 'undefined') {
        try {
          storedToken = localStorage.getItem(STUDENT_LOCK_TOKEN_KEY);
        } catch {
          // ignore
        }
      }
      await flushPendingResults({
        lockToken: storedToken,
        onItemSynced: handleResultSaved,
      });
    } finally {
      flushingQueueRef.current = false;
    }
  }, [studentLockToken, handleResultSaved]);

  useEffect(() => {
    if (!backendReady) return;
    void triggerPendingQueueFlush();
  }, [backendReady, triggerPendingQueueFlush]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => {
      void triggerPendingQueueFlush();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [triggerPendingQueueFlush]);

  const handleDeleteResult = async (id: string) => {
    setResults((prev) => prev.filter((r) => r.id !== id));
    try {
      const headers: Record<string, string> = {};
      const bearer = await resolvePortalBearerToken();
      if (bearer) headers.Authorization = `Bearer ${bearer}`;
      await apiFetch(`/api/results/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // ignore
    }
  };

  const publicStudentsForCloud = useMemo(
    () => students.filter((s) => !isDeveloperStudent(s)),
    [students],
  );
  const publicResultsForCloud = useMemo(
    () => results.filter((r) => !isDeveloperStudent(r)),
    [results],
  );

  const stateHash = useMemo(() => {
    const stuSig = publicStudentsForCloud
      .map((s) => {
        const clearedSig = Object.entries(s.clearedLevels || {})
          .map(([sid, lvls]) => `${sid}=[${[...(lvls || [])].sort().join(',')}]`)
          .sort()
          .join('&');
        const unlockedSig = [...(s.unlockedItems || [])].sort().join(',');
        const achSig = [...(s.achievements || [])].sort().join(',');
        return `${s.id}:${s.name}:${s.coins}:${s.totalCoinsEarned}:${s.totalXp}:${s.gradeId || 'sd-4'}:${s.equippedFrame}:${s.equippedAccessory || 'none'}:${unlockedSig}:${achSig}:${clearedSig}:${JSON.stringify(s.avatar3d || {})}`;
      })
      .sort()
      .join(';');
    const learnSig = Object.entries(allLearningStore.byStudentId)
      .filter(([sid]) => sid !== DEVELOPER_STUDENT_ID)
      .map(([sid, p]) => {
        const topicsSig = [...(p.completedTopics || [])].sort().join(',');
        const questsSig = Object.entries(p.claimedQuests || {})
          .map(([c, arr]) => `${c}=[${[...(arr || [])].sort().join(',')}]`)
          .sort()
          .join('&');
        return `${sid}:${p.gradeLevel}:${topicsSig}:${questsSig}:${Object.keys(p.claimedQuestRewards || {}).length}`;
      })
      .sort()
      .join(';');
    const delSig = [...deletedUsernames].sort().join(',');
    return `${stuSig}|R=${publicResultsForCloud.length}:${publicResultsForCloud[0]?.id || ''}|L=${learnSig}|D=${delSig}|C=${parentConfig.parentName}:${parentConfig.targetScore}:${parentConfig.encouragementNote}:${parentConfig.enforceSchedule}`;
  }, [publicStudentsForCloud, publicResultsForCloud, allLearningStore, deletedUsernames, parentConfig]);

  // Debounced automatic Firestore pull + merge whenever verified Google Admin/Parent session is active
  // (Option B: pulls latest Cloud state immediately on first connect after republish, skipping no-op writes)
  useEffect(() => {
    if (!firebaseUser?.emailVerified || !isAdminEmail(firebaseUser.email) || !backendReady) return;
    if (initialCloudPullDoneRef.current && lastAutoSyncHashRef.current === stateHash) return;

    const delayMs = initialCloudPullDoneRef.current ? 2200 : 450;
    const timer = window.setTimeout(async () => {
      if (autoSyncBusyRef.current) return;
      autoSyncBusyRef.current = true;
      setCloudSyncStatus((prev) => ({
        ...prev,
        state: 'syncing',
      }));
      try {
        const syncOut = await syncWorkspaceWithFirestore({
          localStudents: publicStudentsForCloud,
          localResults: publicResultsForCloud,
          localConfig: parentConfig,
          localLearning: allLearningStore,
          deletedUsernames,
        });

        // Match cloud students by ID or normalized name to detect any richer Cloud records after republish
        const localById = new Map(publicStudentsForCloud.map((s) => [s.id, s]));
        const localByName = new Map(
          publicStudentsForCloud.map((s) => [s.name.trim().toLowerCase(), s]),
        );
        const localResIds = new Set(publicResultsForCloud.map((r) => r.id));

        const hasExtraStudentUpdates = syncOut.pulledStudents.some((cloudStu) => {
          const localStu =
            localById.get(cloudStu.id) ||
            localByName.get(cloudStu.name.trim().toLowerCase());
          if (!localStu) return true;
          if ((cloudStu.totalXp || 0) > (localStu.totalXp || 0)) return true;
          if ((cloudStu.totalCoinsEarned || 0) > (localStu.totalCoinsEarned || 0)) return true;
          if ((cloudStu.coins || 0) > (localStu.coins || 0)) return true;
          if ((cloudStu.shopDiscountSaved || 0) > (localStu.shopDiscountSaved || 0)) return true;
          if (
            cloudStu.equippedFrame &&
            cloudStu.equippedFrame !== 'frame_default' &&
            localStu.equippedFrame === 'frame_default'
          ) {
            return true;
          }
          if (
            cloudStu.equippedAccessory &&
            cloudStu.equippedAccessory !== 'none' &&
            (!localStu.equippedAccessory || localStu.equippedAccessory === 'none')
          ) {
            return true;
          }
          if (
            cloudStu.avatar3d &&
            JSON.stringify(cloudStu.avatar3d) !== JSON.stringify(localStu.avatar3d || {})
          ) {
            return true;
          }
          const locItems = new Set(localStu.unlockedItems || []);
          if ((cloudStu.unlockedItems || []).some((id) => !locItems.has(id))) return true;
          const locAch = new Set(localStu.achievements || []);
          if ((cloudStu.achievements || []).some((id) => !locAch.has(id))) return true;
          return Object.entries(cloudStu.clearedLevels || {}).some(([sid, arr]) => {
            const locLevels = new Set(localStu.clearedLevels?.[sid] || []);
            return (arr || []).some((lvl) => !locLevels.has(lvl));
          });
        });

        const hasExtraLearning = Object.entries(syncOut.pulledLearning || {}).some(([sid, lp]) => {
          const localLp = allLearningStore.byStudentId[sid];
          if (!localLp) {
            return (
              (lp.completedTopics || []).length > 0 ||
              Object.keys(lp.claimedQuests || {}).length > 0 ||
              Object.keys(lp.claimedQuestRewards || {}).length > 0
            );
          }
          const localTopics = new Set(localLp.completedTopics || []);
          const hasNewTopic = (lp.completedTopics || []).some((t) => !localTopics.has(t));
          const hasNewQuest = Object.entries(lp.claimedQuests || {}).some(([c, arr]) => {
            const locArr = new Set(localLp.claimedQuests?.[c] || []);
            return (arr || []).some((q) => !locArr.has(q));
          });
          const hasNewReward = Object.entries(lp.claimedQuestRewards || {}).some(
            ([rk, rv]) => (rv || 0) > (localLp.claimedQuestRewards?.[rk] || 0),
          );
          return hasNewTopic || hasNewQuest || hasNewReward;
        });

        const hasConfigUpdates = Boolean(
          syncOut.pulledConfig &&
            (syncOut.pulledConfig.parentName !== parentConfig.parentName ||
              syncOut.pulledConfig.targetScore !== parentConfig.targetScore ||
              syncOut.pulledConfig.encouragementNote !== parentConfig.encouragementNote ||
              syncOut.pulledConfig.enforceSchedule !== parentConfig.enforceSchedule),
        );

        const hasCloudExtras =
          hasExtraStudentUpdates ||
          syncOut.pulledResults.some((r) => !localResIds.has(r.id)) ||
          hasExtraLearning ||
          hasConfigUpdates;

        if (hasCloudExtras) {
          const bearer = await resolvePortalBearerToken();
          if (bearer) {
            let canMergeCloud =
              portalCloudRoleCacheRef.current?.uid === firebaseUser.uid
                ? portalCloudRoleCacheRef.current.eligible
                : null;
            if (canMergeCloud === null) {
              const storedPortal = readStoredPortalSession();
              if (storedPortal?.authProvider === 'google') {
                canMergeCloud = true;
              } else {
                const roleRes = await apiFetch('/api/portal/auth/firebase', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${bearer}`,
                  },
                  body: JSON.stringify({ idToken: bearer }),
                }).catch(() => null);
                canMergeCloud = Boolean(roleRes?.ok);
              }
              portalCloudRoleCacheRef.current = {
                uid: firebaseUser.uid,
                eligible: canMergeCloud,
              };
            }
            if (canMergeCloud) {
              const mergeRes = await apiFetch('/api/sync/cloud-merge', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${bearer}`,
                },
                body: JSON.stringify({
                  students: syncOut.pulledStudents,
                  results: syncOut.pulledResults,
                  config: syncOut.pulledConfig || undefined,
                  learning: { byStudentId: syncOut.pulledLearning || {} },
                  deletedUsernames,
                }),
              });
              if (mergeRes.ok) {
              const mergedJson = await mergeRes.json().catch(() => null);
              if (mergedJson && Array.isArray(mergedJson.students)) {
                setStudents((prev) => {
                  const devKeep = prev.filter((s) => isDeveloperStudent(s));
                  return [
                    ...(mergedJson.students as StudentProfile[]).filter((s) => !isDeveloperStudent(s)),
                    ...devKeep,
                  ];
                });
              }
              if (mergedJson && Array.isArray(mergedJson.results)) {
                setResults((prev) => {
                  const devRes = prev.filter((r) => isDeveloperStudent(r));
                  const map = new Map<string, QuizResultRecord>();
                  for (const r of mergedJson.results as QuizResultRecord[]) {
                    if (!isDeveloperStudent(r)) map.set(r.id, r);
                  }
                  for (const r of devRes) map.set(r.id, r);
                  return Array.from(map.values()).sort(
                    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
                  );
                });
              }
              if (mergedJson?.learning?.byStudentId) {
                setAllLearningStore(mergedJson.learning as LearningProgressStore);
              }
                if (mergedJson?.config && typeof mergedJson.config === 'object') {
                  setParentConfig((prev) => ({ ...prev, ...mergedJson.config }));
                }
              }
            }
          }
        }

        initialCloudPullDoneRef.current = true;
        lastAutoSyncHashRef.current = stateHash;
        setCloudSyncStatus({
          state: 'synced',
          lastSyncedAt: syncOut.syncedAt,
          pulledCount: syncOut.pulledStudents.length + syncOut.pulledResults.length,
        });
      } catch (err) {
        setCloudSyncStatus({
          state: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Sinkronisasi cloud otomatis terkendala.',
        });
      } finally {
        autoSyncBusyRef.current = false;
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    firebaseUser,
    backendReady,
    stateHash,
    publicStudentsForCloud,
    publicResultsForCloud,
    allLearningStore,
    parentConfig,
    deletedUsernames,
    resolvePortalBearerToken,
  ]);

  const handleManualWebToServerSync = async () => {
    setCloudSyncing(true);
    setCloudSyncNotice(null);
    try {
      const bearer = await resolvePortalBearerToken();
      if (!bearer) {
        throw new Error('Autentikasi Admin/Orang Tua diperlukan untuk sinkronisasi server.');
      }
      // 1. Re-sync latest CSV & normalize fair XP/Coins on centralized server
      const csvRes = await apiFetch('/api/parent/sync-csv', {
        method: 'POST',
        headers: { Authorization: `Bearer ${bearer}` },
      });
      const csvJson = await csvRes.json().catch(() => ({}));
      if (!csvRes.ok) {
        throw new Error(csvJson?.error || 'Gagal menyinkronkan data server.');
      }

      const freshStudents: StudentProfile[] = Array.isArray(csvJson.students)
        ? csvJson.students
        : students;
      const freshResults: QuizResultRecord[] = Array.isArray(csvJson.results)
        ? csvJson.results
        : results;

      const freshLearnRes = await apiFetch('/api/learning/state?all=1').catch(() => null);
      const freshLearnJson = freshLearnRes?.ok ? await freshLearnRes.json().catch(() => null) : null;
      const freshLearning: LearningProgressStore = freshLearnJson?.learning?.byStudentId
        ? (freshLearnJson.learning as LearningProgressStore)
        : allLearningStore;

      let mergedStudentsCount = freshStudents.length;
      let mergedResultsCount = freshResults.length;

      // 2. If verified Admin Google Firestore session is signed in, push/merge Web -> Server & Cloud
      const isAdminCloud = Boolean(
        firebaseUser?.emailVerified && isAdminEmail(firebaseUser.email),
      );
      if (isAdminCloud) {
        const syncOut = await syncWorkspaceWithFirestore({
          localStudents: freshStudents,
          localResults: freshResults,
          localConfig: parentConfig,
          localLearning: freshLearning,
          deletedUsernames,
        });

        const mergeRes = await apiFetch('/api/sync/cloud-merge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearer}`,
          },
          body: JSON.stringify({
            students: syncOut.pulledStudents,
            results: syncOut.pulledResults,
            config: syncOut.pulledConfig || undefined,
            learning: { byStudentId: syncOut.pulledLearning || {} },
            deletedUsernames,
          }),
        });
        if (!mergeRes.ok) {
          throw new Error('Gagal menggabungkan data Cloud dengan server.');
        }
        const mergeJson = await mergeRes.json().catch(() => null);
        if (Array.isArray(mergeJson?.students)) {
          mergedStudentsCount = mergeJson.students.length;
        }
        if (Array.isArray(mergeJson?.results)) {
          mergedResultsCount = mergeJson.results.length;
        }
      }

      await loadBackendState();
      const nowSyncedIso = new Date().toISOString();
      setCloudSyncStatus({
        state: 'synced',
        lastSyncedAt: nowSyncedIso,
        pulledCount: mergedStudentsCount + mergedResultsCount,
      });
      setCloudSyncNotice({
        text: isAdminCloud
          ? `Sinkronisasi Web → Server & Cloud selesai (${mergedStudentsCount} profil anak, ${mergedResultsCount} sesi belajar tersimpan aman).`
          : `Sinkronisasi Web → Server selesai (${mergedStudentsCount} profil anak, ${mergedResultsCount} sesi belajar ternormalisasi).`,
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Sinkronisasi manual gagal.';
      let friendlyMsg = rawMsg;
      if (rawMsg.includes('operationType')) {
        try {
          const info = JSON.parse(rawMsg) as {
            error?: string;
            operationType?: string;
            path?: string | null;
            authInfo?: { email?: string | null };
          };
          const activeEmail = info?.authInfo?.email || firebaseUser?.email;
          if (!isAdminEmail(activeEmail)) {
            friendlyMsg =
              'Izin Firestore ditolak untuk akun ini. Pastikan email terdaftar sebagai Orang Tua/Admin.';
          } else {
            friendlyMsg = `Gagal sinkron Firestore (${info.operationType || 'write'} ${info.path || '-'}): ${info.error || 'Terjadi kendala validasi data.'}`;
          }
        } catch {
          friendlyMsg = `Gagal sinkron Firestore: ${rawMsg}`;
        }
      }
      setCloudSyncStatus({
        state: 'error',
        message: friendlyMsg,
      });
      setCloudSyncNotice({
        text: friendlyMsg,
        isError: true,
      });
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleChangeGradeId = async (gradeLevel: string) => {
    if (lockedStudent && !isDeveloper && lockedStudent.gradeLocked && lockedStudent.gradeId) {
      if (lockedStudent.gradeId !== gradeLevel) {
        return;
      }
    }
    const nextProgress: StudentLearningProgress = {
      ...learningProgress,
      gradeLevel,
      updatedAt: new Date().toISOString(),
    };
    setLearningProgress(nextProgress);
    const stuId = lockedStudent?.id;
    const localKey = stuId ? `kisi4_learning_${stuId}` : 'kisi4_learning_guest';
    try {
      localStorage.setItem(localKey, JSON.stringify(nextProgress));
    } catch {
      // ignore
    }
    if (!stuId) return;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;
      const res = await apiFetch(`/api/students/${encodeURIComponent(stuId)}/grade`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ gradeLevel }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.progress) {
          const prog = json.progress as StudentLearningProgress;
          setLearningProgress(prog);
          if (stuId !== DEVELOPER_STUDENT_ID) {
            setAllLearningStore((prev) => ({
              byStudentId: { ...prev.byStudentId, [stuId]: prog },
            }));
          }
        }
      }
    } catch {
      // keep optimistic update
    }
  };

  const handleToggleAcademyTopic = async (topicId: string) => {
    const exists = learningProgress.completedTopics.includes(topicId);
    const nextTopics = exists
      ? learningProgress.completedTopics.filter((id) => id !== topicId)
      : [...learningProgress.completedTopics, topicId];
    const nextProgress: StudentLearningProgress = {
      ...learningProgress,
      completedTopics: nextTopics,
      updatedAt: new Date().toISOString(),
    };
    setLearningProgress(nextProgress);
    const stuId = lockedStudent?.id;
    const localKey = stuId ? `kisi4_learning_${stuId}` : 'kisi4_learning_guest';
    try {
      localStorage.setItem(localKey, JSON.stringify(nextProgress));
    } catch {
      // ignore
    }
    if (!stuId) return;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (studentLockToken) headers['x-student-token'] = studentLockToken;
      const res = await apiFetch('/api/academy/progress', {
        method: 'POST',
        headers,
        body: JSON.stringify({ studentId: stuId, topicId, completed: !exists }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.progress) {
          const prog = json.progress as StudentLearningProgress;
          setLearningProgress(prog);
          if (stuId !== DEVELOPER_STUDENT_ID) {
            setAllLearningStore((prev) => ({
              byStudentId: { ...prev.byStudentId, [stuId]: prog },
            }));
          }
        }
      }
    } catch {
      // keep optimistic update
    }
  };

  const handleCompleteAcademyTopic = async (topicId: string) => {
    if (learningProgress.completedTopics.includes(topicId)) return;
    await handleToggleAcademyTopic(topicId);
  };

  const handleClaimQuest = async (questId: string) => {
    if (!lockedStudent) {
      throw new Error('Pilih atau daftarkan namamu terlebih dahulu sebelum mengklaim koin misi.');
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (studentLockToken) headers['x-student-token'] = studentLockToken;
    const res = await apiFetch(`/api/students/${encodeURIComponent(lockedStudent.id)}/quests/claim`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ questId }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(json?.error || 'Gagal mengklaim koin misi ke server. Coba muat ulang halaman.');
    }
    if (json?.student) {
      handleStudentUpdated(json.student as StudentProfile);
    }
    if (json?.progress) {
      const prog = json.progress as StudentLearningProgress;
      setLearningProgress(prog);
      if (lockedStudent.id !== DEVELOPER_STUDENT_ID) {
        setAllLearningStore((prev) => ({
          byStudentId: { ...prev.byStudentId, [lockedStudent.id]: prog },
        }));
      }
      try {
        localStorage.setItem(`kisi4_learning_${lockedStudent.id}`, JSON.stringify(prog));
      } catch {
        // ignore
      }
    }
  };

  const worldScheduleMap = useMemo(() => {
    const todayIso = getTodayJakartaIso();
    const enforce = !isDeveloper && parentConfig.enforceSchedule !== false;
    const map = new Map<SubjectId, ReturnType<typeof getSubjectScheduleStatus>>();
    for (const subj of SUBJECTS) {
      const st = getSubjectScheduleStatus(subj.id, completedSubjectsSet, enforce, todayIso);
      map.set(
        subj.id,
        isDeveloper ? { ...st, isUnlocked: true, missingPrereqs: [], statusKind: 'ready' } : st,
      );
    }
    SMP8_MODULES.forEach((mod, idx) => {
      const missing: SubjectId[] = [];
      if (!isDeveloper) {
        for (let p = 0; p < idx; p++) {
          const prev = SMP8_MODULES[p];
          const cleared = (lockedStudent?.clearedLevels?.[prev.id]?.length || 0) > 0;
          const passed = ownResults.some((r) => r.subjectId === prev.id && r.score >= 60);
          if (!cleared && !passed) {
            missing.push(prev.id);
          }
        }
      }
      const isCompleted = completedSubjectsSet.has(mod.id);
      const isUnlocked = isDeveloper || missing.length === 0;
      map.set(mod.id, {
        subjectId: mod.id,
        scheduleDay: {
          dayIndex: idx,
          examDate: '2026-11-30',
          unlockDate: '2026-11-30',
          dayLabel: `Modul ${idx + 1} · OSN IPA SMP Kelas 8`,
          shortDateLabel: `Modul ${idx + 1}`,
          subjects: [mod.id],
        },
        isDateUnlocked: true,
        isCompleted,
        missingPrereqs: missing,
        isUnlocked,
        statusKind: isCompleted ? 'completed' : isUnlocked ? 'ready' : 'prereq_locked',
      });
    });
    if (effectiveGradeId !== 'sd-4' && effectiveGradeId !== 'smp-8') {
      const gradeSubjs = getSubjectsForGrade(effectiveGradeId);
      gradeSubjs.forEach((subj, idx) => {
        if (!map.has(subj.id)) {
          const isCompleted = completedSubjectsSet.has(subj.id);
          map.set(subj.id, {
            subjectId: subj.id,
            scheduleDay: {
              dayIndex: idx,
              examDate: todayIso,
              unlockDate: todayIso,
              dayLabel: `Latihan ${effectiveGradeId.toUpperCase()}`,
              shortDateLabel: 'Terbuka',
              subjects: [subj.id],
            },
            isDateUnlocked: true,
            isCompleted,
            missingPrereqs: [],
            isUnlocked: true,
            statusKind: isCompleted ? 'completed' : 'ready',
          });
        }
      });
    }
    return map;
  }, [completedSubjectsSet, parentConfig.enforceSchedule, isDeveloper, lockedStudent, ownResults, effectiveGradeId]);

  const buildCmsQuestionsForSubject = useCallback(
    (subjectId: SubjectId): QuizQuestion[] => {
      if (!cmsStore || !Array.isArray(cmsStore.questions)) return [];
      const activeGrade = effectiveGradeId || DEFAULT_GRADE_ID;
      return cmsStore.questions
        .filter(
          (q) =>
            q.status === 'published' &&
            q.subjectId === subjectId &&
            (!q.gradeId || q.gradeId === activeGrade),
        )
        .map((q, idx): QuizQuestion => {
          const baseMeta = {
            id: q.id,
            number: 100 + idx,
            topic: q.topic || 'Materi Tambahan Guru',
            prompt: q.prompt,
            ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
            hint: q.hint || 'Baca pertanyaan dengan teliti.',
            explanation: q.explanation || 'Pembahasan dari Studio Konten Guru.',
            funReactionCorrect: 'Keren! Jawabanmu tepat sekali!',
            funReactionWrong: 'Belum tepat, yuk perhatikan pembahasannya!',
          };
          if (q.type === 'pilihan_ganda_kompleks') {
            return {
              ...baseMeta,
              type: 'pilihan_ganda_kompleks',
              options: q.options || [],
              correctOptionIds: q.correctOptionIds || [],
            };
          }
          if (q.type === 'benar_salah') {
            return {
              ...baseMeta,
              type: 'benar_salah',
              correctBoolean: Boolean(q.correctBoolean),
            };
          }
          if (q.type === 'menjodohkan') {
            return {
              ...baseMeta,
              type: 'menjodohkan',
              pairs: q.matchingPairs || [],
            };
          }
          if (q.type === 'isian') {
            return {
              ...baseMeta,
              type: 'isian',
              acceptedAnswers: q.acceptedAnswers || [],
            };
          }
          if (q.type === 'uraian_panduan') {
            return {
              ...baseMeta,
              type: 'uraian_panduan',
              sampleAnswer: q.modelAnswer || q.explanation || 'Sesuai pembahasan guru.',
              keyChecklist: q.rubricKeywords || [],
            };
          }
          return {
            ...baseMeta,
            type: 'pilihan_ganda',
            options: q.options || [],
            correctOptionId: q.correctOptionId || 'A',
          };
        });
    },
    [cmsStore, effectiveGradeId],
  );

  let mainView = (
    <StudentArena
      parentConfig={parentConfig}
      results={results}
      students={students}
      selectedStudent={lockedStudent}
      studentLockToken={studentLockToken}
      isDarkMode={isDarkMode}
      activeGradeId={effectiveGradeId}
      isSundayPromoOpen={
        route.kind === 'arena' &&
        showSundayPromoModal &&
        !isFirstMissionMandatory &&
        !isSmpActive
      }
      onChangeGradeId={handleChangeGradeId}
      learningProgress={{
        completedTopics: learningProgress.completedTopics,
        claimedQuests: learningProgress.claimedQuests,
        claimedQuestRewards: learningProgress.claimedQuestRewards,
      }}
      onClaimQuest={handleClaimQuest}
      onCompleteTopic={handleCompleteAcademyTopic}
      onOpenWorld3D={navigateToWorld3D}
      onOpenAcademy={(sid) => navigateToAcademy(sid)}
      onOpenParentPortal={() => navigateToPath('/pantau', { kind: 'parent' })}
      cmsStore={cmsStore}
      guestSession={guestSession}
      onStartGuestTrial={(gradeId) => {
        persistGuestSession({ gradeId, earnedCoins: 0, sessionsCount: 0 });
      }}
      onExitGuestTrial={() => {
        persistGuestSession(null);
      }}
      onUpdateGuestSession={(updater) => {
        setGuestSession((prev) => {
          const base = prev || { gradeId: effectiveGradeId, earnedCoins: 0, sessionsCount: 0 };
          const next = updater(base);
          try {
            if (!next) sessionStorage.removeItem('arena_sukma_guest_session_v1');
            else sessionStorage.setItem('arena_sukma_guest_session_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }}
      onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
      onAddStudent={(name, avatar, confirmSync, gradeId, options) =>
        handleAddStudent(name, avatar, false, confirmSync, gradeId, options)
      }
      onStudentUpdated={handleStudentUpdated}
      onLogoutStudent={lockedStudent ? handleLogoutStudent : undefined}
      loggedOutStudentName={loggedOutStudentName}
      onDismissLoggedOutNotice={() => setLoggedOutStudentName(null)}
      onStartSubject={(id) => navigateToSubject(id)}
      onStartSundayEvent={() => navigateToPath(`/${SUNDAY_EVENT_ID}`, { kind: 'sunday' })}
      onStartFridayMission={() => navigateToPath(`/${FRIDAY_MISSION_ID}`, { kind: 'friday' })}
    />
  );

  if (route.kind === 'world') {
    mainView = (
      <SukmaWorld3D
        student={lockedStudent}
        activeGradeId={effectiveGradeId}
        onChangeGradeId={handleChangeGradeId}
        completedSubjects={completedSubjectsSet}
        scheduleStatusMap={worldScheduleMap}
        onSelectSubject={(id) => navigateToSubject(id)}
        onOpenAcademy={(sid) => navigateToAcademy(sid)}
        onOpenSundayEvent={() => navigateToPath(`/${SUNDAY_EVENT_ID}`, { kind: 'sunday' })}
        onBackToLobby={() => navigateToArena()}
      />
    );
  } else if (route.kind === 'academy') {
    mainView = (
      <SukmaAcademy
        activeGradeId={effectiveGradeId}
        onChangeGradeId={handleChangeGradeId}
        initialSubjectId={route.subjectId}
        initialTopicId={route.topicId}
        completedTopicIds={learningProgress.completedTopics}
        isDeveloper={isDeveloper}
        cmsStore={cmsStore}
        onToggleTopicComplete={handleToggleAcademyTopic}
        onStartSubjectPractice={(sid) => navigateToSubject(sid, 'practice')}
        onBackToLobby={() => navigateToArena()}
      />
    );
  } else if (route.kind === 'sunday' && (!isSmpActive || isDeveloper)) {
    const sundayStatus = getSundayEventStatus();
    const { subject: sundaySubject, stages: sundayStages } = buildSundayEventSubjectConfig(
      sundayStatus.eventDateIso,
    );
    mainView = (
      <QuizSession
        key={SUNDAY_EVENT_ID}
        subject={sundaySubject}
        isSundayEvent
        customStages={sundayStages}
        cmsStore={cmsStore}
        parentConfig={parentConfig}
        results={results}
        students={students}
        selectedStudent={lockedStudent}
        studentLockToken={studentLockToken}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onAddStudent={(name, avatar, confirmSync, options) =>
          handleAddStudent(name, avatar, false, confirmSync, effectiveGradeId, options)
        }
        onStudentUpdated={handleStudentUpdated}
        onGoHome={(hash) => navigateToArena(hash)}
        onSwitchSubject={(nextId) => navigateToSubject(nextId)}
        onOpenAcademyTopic={(sid, weakTopicText) => {
          const found = findAcademyTopicForWeakTopic(sid, weakTopicText || '', effectiveGradeId, cmsStore);
          navigateToAcademy(sid, found?.id);
        }}
        onResultSaved={handleResultSaved}
      />
    );
  } else if (route.kind === 'friday') {
    const fridayUnlockedIds = getSubjectsForGrade(effectiveGradeId)
      .filter((s) => completedSubjectsSet.has(s.id))
      .map((s) => s.id);
    const fridayData = buildFridayMissionSubjectConfig({
      gradeId: effectiveGradeId,
      unlockedSubjectIds: fridayUnlockedIds,
      seedKey: lockedStudent?.id || 'guest',
    });
    const fridayStages: LevelStage[] = [
      {
        id: 'komplit',
        order: 1,
        title: `Misi Mystery Drop · ${fridayData.status.featuredItem?.name || 'Item Rahasia'}`,
        subtitle: `${fridayData.questions.length} Soal Acak · Nilai Minimal ${FRIDAY_MISSION_MIN_PASS_SCORE}`,
        isBoss: true,
        hasHearts: true,
        maxHearts: 3,
        rewardCoins: fridayData.status.rarity === 'rare' ? 150 : 250,
        questions: fridayData.questions,
      },
    ];
    mainView = (
      <QuizSession
        key={`${FRIDAY_MISSION_ID}-${effectiveGradeId}`}
        subject={fridayData.subject}
        isFridayMission
        customStages={fridayStages}
        cmsStore={cmsStore}
        parentConfig={parentConfig}
        results={results}
        students={students}
        selectedStudent={lockedStudent}
        studentLockToken={studentLockToken}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onAddStudent={(name, avatar, confirmSync, options) =>
          handleAddStudent(name, avatar, false, confirmSync, effectiveGradeId, options)
        }
        onStudentUpdated={handleStudentUpdated}
        onGoHome={(hash) => navigateToArena(hash)}
        onSwitchSubject={(nextId) => navigateToSubject(nextId)}
        onOpenAcademyTopic={(sid, weakTopicText) => {
          const found = findAcademyTopicForWeakTopic(sid, weakTopicText || '', effectiveGradeId, cmsStore);
          navigateToAcademy(sid, found?.id);
        }}
        onResultSaved={handleResultSaved}
      />
    );
  } else if (route.kind === 'subject') {
    const activeSubject = getSubjectById(route.subjectId, effectiveGradeId);
    const isAllowedForGrade =
      isDeveloper ||
      getSubjectsForGrade(effectiveGradeId).some((s) => s.id === route.subjectId);
    if (activeSubject && isAllowedForGrade) {
      mainView = (
        <QuizSession
          key={`${activeSubject.id}-${effectiveGradeId}`}
          subject={activeSubject}
          initialExamMode={route.mode}
          lockBackNavigation={Boolean(route.firstMissionLock || isFirstMissionMandatory)}
          cmsQuestions={buildCmsQuestionsForSubject(activeSubject.id)}
          cmsStore={cmsStore}
          parentConfig={parentConfig}
          results={results}
          students={students}
          selectedStudent={lockedStudent}
          studentLockToken={studentLockToken}
          guestMode={!lockedStudent && Boolean(guestSession)}
          onGuestQuizComplete={({ coinsEarned }) => {
            setGuestSession((prev) => {
              const base = prev || { gradeId: effectiveGradeId, earnedCoins: 0, sessionsCount: 0 };
              const next = {
                ...base,
                earnedCoins: base.earnedCoins + Math.max(0, coinsEarned),
                sessionsCount: base.sessionsCount + 1,
              };
              try {
                sessionStorage.setItem('arena_sukma_guest_session_v1', JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }}
          onRequestSaveGuestProfile={() => {
            persistGuestSession(null);
            navigateToArena();
          }}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
          onAddStudent={(name, avatar, confirmSync, options) =>
            handleAddStudent(name, avatar, false, confirmSync, effectiveGradeId, options)
          }
          onStudentUpdated={handleStudentUpdated}
          onGoHome={(hash) => navigateToArena(hash)}
          onSwitchSubject={(nextId) => navigateToSubject(nextId)}
          onOpenAcademyTopic={(sid, weakTopicText) => {
            const found = findAcademyTopicForWeakTopic(sid, weakTopicText || '', effectiveGradeId, cmsStore);
            navigateToAcademy(sid, found?.id);
          }}
          onResultSaved={handleResultSaved}
        />
      );
    }
  } else if (route.kind === 'parent') {
    mainView = (
      <ParentHub
        parentConfig={parentConfig}
        results={results}
        students={students}
        selectedStudent={selectedStudent}
        lockedStudent={lockedStudent}
        firebaseUser={firebaseUser}
        cloudSyncing={cloudSyncing}
        cloudSyncNotice={cloudSyncNotice}
        cloudSyncStatus={cloudSyncStatus}
        cmsStore={cmsStore}
        initialPortalSection={route.portalSection}
        onCmsUpdated={setCmsStore}
        onManualSync={handleManualWebToServerSync}
        onSelectStudent={handleSelectStudent}
        onAddStudent={(name, avatar) => handleAddStudent(name, avatar, true, true)}
        onRenameStudent={handleRenameStudent}
        onBindStudentOnDevice={handleBindStudentOnDevice}
        onResetDeviceLock={handleResetDeviceLock}
        onDeleteStudent={handleDeleteStudent}
        onStudentUpdated={handleStudentUpdated}
        onSaveConfig={handleSaveConfig}
        onDeleteResult={handleDeleteResult}
        onReloadData={loadBackendState}
        onStartSubject={(id) => navigateToSubject(id)}
        onGoToArena={() => navigateToArena()}
      />
    );
  }

  return (
    <>
      <LiveActivityTicker />
      {mainView}
      <SundayPromoModal
        isOpen={
          route.kind === 'arena' &&
          showSundayPromoModal &&
          !isFirstMissionMandatory &&
          !isSmpActive
        }
        student={lockedStudent}
        studentResults={ownResults}
        completedMainBadgeCount={completedMainBadgeCount}
        onClose={handleDismissSundayPromo}
        onRedirectToEvent={handleRedirectFromSundayPromo}
      />
      <OfflineIndicator />
    </>
  );
}
