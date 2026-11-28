import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { LiveActivityTicker } from './components/LiveActivityTicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ParentHub } from './components/ParentHub';
import { QuizSession } from './components/QuizSession';
import { StudentArena } from './components/StudentArena';
import { getSubjectById } from './data/subjects';
import {
  SUNDAY_EVENT_ID,
  buildSundayEventStages,
  buildSundayEventSubjectConfig,
  getSundayEventStatus,
} from './data/sundayEvent';
import {
  deleteStudentFromFirestore,
  subscribeToFirebaseAuth,
  syncWorkspaceWithFirestore,
} from './services/firebaseClient';
import type {
  AddStudentResult,
  Avatar3DConfig,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from './types/quiz';
import { detectEarnedAchievementIds } from './utils/achievements';
import { apiFetch } from './utils/apiBase';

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
  | { kind: 'parent' }
  | { kind: 'sunday' }
  | { kind: 'subject'; subjectId: SubjectId };

function resolveRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return { kind: 'arena' };

  const params = new URLSearchParams(window.location.search);
  const rawQueryMapel = params.get('mapel')?.trim().toLowerCase();
  if (rawQueryMapel === SUNDAY_EVENT_ID) {
    return { kind: 'sunday' };
  }
  const queryMapel = getSubjectById(rawQueryMapel);
  if (queryMapel) {
    return { kind: 'subject', subjectId: queryMapel.id };
  }

  const pathSeg = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  if (pathSeg === 'pantau' || pathSeg === 'orangtua') {
    return { kind: 'parent' };
  }
  if (pathSeg === SUNDAY_EVENT_ID) {
    return { kind: 'sunday' };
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
  const passportSyncedRef = useRef(false);
  const backendLoadedRef = useRef(false);
  const autoSyncBusyRef = useRef(false);
  const lastAutoSyncHashRef = useRef<string>('');

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((user) => {
      setFirebaseUser(user);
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
      const [cfgRes, resRes, stuRes] = await Promise.all([
        apiFetch('/api/config'),
        apiFetch('/api/results'),
        apiFetch('/api/students'),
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
      backendLoadedRef.current = true;

      // Cross-domain passport recovery: if local browser has a student passport whose data or account
      // is missing or lagging on this hosting instance, merge silently by canonical username.
      const passport = readLocalPassport();
      if (passport && stuFetchOk && !passportSyncedRef.current) {
        const serverStu = loadedStudents.find(
          (s) =>
            s.id === passport.student.id ||
            s.name.trim().toLowerCase() === passport.student.name.trim().toLowerCase(),
        );
        const serverResultIds = new Set(loadedResults.map((r) => r.id));
        const hasUnsyncedLocalResults = passport.results.some((r) => !serverResultIds.has(r.id));

        if (!serverStu || hasUnsyncedLocalResults) {
          passportSyncedRef.current = true;
          const syncRes = await apiFetch('/api/students/sync-username', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: passport.student.name,
              starterAvatar: passport.student.avatar3d,
              passport: {
                student: passport.student,
                results: passport.results,
              },
              autoResume: true,
              confirmSync: true,
            }),
          });
          if (syncRes.status === 410) {
            // Deleted by parent -> clear stale browser passport & lock
            writeLocalPassport(null);
            setSelectedStudentId(null);
            setStudentLockToken(null);
          } else if (syncRes.ok) {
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
            }
          }
        }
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

  // Persist portable passport whenever lockedStudent or their results update
  useEffect(() => {
    if (!lockedStudent) return;
    const stuKey = lockedStudent.name.trim().toLowerCase();
    const ownResults = results.filter(
      (r) => r.studentId === lockedStudent.id || r.studentName.trim().toLowerCase() === stuKey,
    );
    writeLocalPassport({
      student: lockedStudent,
      results: ownResults.slice(0, 120),
      lockToken: studentLockToken,
      savedAt: new Date().toISOString(),
    });
  }, [lockedStudent, results, studentLockToken]);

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

  const navigateToSubject = (id: SubjectId) => {
    navigateToPath(`/${id}`, { kind: 'subject', subjectId: id });
  };

  const navigateToArena = (hash?: string) => {
    navigateToPath('/', { kind: 'arena' }, hash);
  };

  const handleSaveConfig = async (next: ParentConfig) => {
    setParentConfig(next);
    try {
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  const handleBindStudentOnDevice = (student: StudentProfile, lockToken: string) => {
    setSelectedStudentId(student.id);
    setStudentLockToken(lockToken);
  };

  const handleResetDeviceLock = () => {
    setSelectedStudentId(null);
    setStudentLockToken(null);
    writeLocalPassport(null);
  };

  const handleAddStudent = async (
    name: string,
    avatar3d?: Avatar3DConfig,
    isParentOverride: boolean = false,
    confirmSync: boolean = false,
  ): Promise<AddStudentResult> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isParentOverride) {
        headers['x-parent-portal'] = '1';
      }
      const existingPassport = readLocalPassport();
      const passportForUser =
        existingPassport &&
        existingPassport.student.name.trim().toLowerCase() === name.trim().toLowerCase()
          ? { student: existingPassport.student, results: existingPassport.results }
          : undefined;

      const res = await apiFetch('/api/students/sync-username', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: name,
          starterAvatar: avatar3d,
          passport: passportForUser,
          confirmSync: confirmSync || isParentOverride,
          isParentOverride,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          student: null,
          error: json?.error || 'Gagal menyimpan profil anak. Coba ulangi sesaat lagi.',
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
        if (!isParentOverride) {
          setSelectedStudentId(json.student.id);
          if (json.lockToken) {
            setStudentLockToken(json.lockToken);
          }
          try {
            localStorage.setItem(
              `kisi4_seen_coins_${json.student.id}`,
              String(json.student.coins ?? 0),
            );
          } catch {
            // ignore
          }
        }
        return { student: json.student as StudentProfile };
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
      const res = await apiFetch(`/api/parent/students/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-parent-portal': '1',
        },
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
      const res = await apiFetch(`/api/students/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-parent-portal': '1' },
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

  const handleResultSaved = (rec: QuizResultRecord, updatedStudent?: StudentProfile) => {
    const nextResults = [rec, ...results.filter((r) => r.id !== rec.id)];
    setResults(nextResults);

    const targetStudent =
      updatedStudent ||
      students.find(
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

    const detectedAchievements = detectEarnedAchievementIds(
      stuResults,
      parentConfig.targetScore,
      targetStudent,
      rec,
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
  };

  const handleDeleteResult = async (id: string) => {
    setResults((prev) => prev.filter((r) => r.id !== id));
    try {
      await apiFetch(`/api/results/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-parent-portal': '1' },
      });
    } catch {
      // ignore
    }
  };

  const stateHash = useMemo(() => {
    const stuSig = students
      .map(
        (s) =>
          `${s.id}:${s.name}:${s.coins}:${s.totalCoinsEarned}:${s.totalXp}:${s.equippedFrame}:${(s.unlockedItems || []).length}:${(s.achievements || []).length}:${JSON.stringify(s.avatar3d || {})}`,
      )
      .sort()
      .join(';');
    const delSig = [...deletedUsernames].sort().join(',');
    return `${stuSig}|R=${results.length}:${results[0]?.id || ''}|D=${delSig}|C=${parentConfig.parentName}:${parentConfig.targetScore}:${parentConfig.enforceSchedule}`;
  }, [students, results, deletedUsernames, parentConfig]);

  // Silent debounced automatic Firestore backup whenever verified parent session is active
  useEffect(() => {
    if (!firebaseUser?.emailVerified || !backendLoadedRef.current) return;
    if (lastAutoSyncHashRef.current === stateHash) return;

    const timer = window.setTimeout(async () => {
      if (autoSyncBusyRef.current) return;
      autoSyncBusyRef.current = true;
      try {
        const syncOut = await syncWorkspaceWithFirestore({
          localStudents: students,
          localResults: results,
          localConfig: parentConfig,
          deletedUsernames,
        });
        lastAutoSyncHashRef.current = stateHash;

        // Pull any missing cloud records from other devices back into local server silently
        const localStuIds = new Set(students.map((s) => s.id));
        const localResIds = new Set(results.map((r) => r.id));
        const hasCloudExtras =
          syncOut.pulledStudents.some((s) => !localStuIds.has(s.id)) ||
          syncOut.pulledResults.some((r) => !localResIds.has(r.id));
        if (hasCloudExtras) {
          const mergeRes = await apiFetch('/api/sync/cloud-merge', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-parent-portal': '1',
            },
            body: JSON.stringify({
              students: syncOut.pulledStudents,
              results: syncOut.pulledResults,
              config: syncOut.pulledConfig || undefined,
              deletedUsernames,
            }),
          });
          if (mergeRes.ok) {
            const mergedJson = await mergeRes.json().catch(() => null);
            if (mergedJson && Array.isArray(mergedJson.students)) {
              setStudents(mergedJson.students);
            }
            if (mergedJson && Array.isArray(mergedJson.results)) {
              setResults(mergedJson.results);
            }
          }
        }
      } catch {
        // silent background backup - never interrupt child quiz UX
      } finally {
        autoSyncBusyRef.current = false;
      }
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [firebaseUser, stateHash, students, results, parentConfig, deletedUsernames]);

  const handleManualWebToServerSync = async () => {
    setCloudSyncing(true);
    setCloudSyncNotice(null);
    try {
      // 1. Re-sync latest CSV & normalize fair XP/Coins on centralized server
      const csvRes = await apiFetch('/api/parent/sync-csv', {
        method: 'POST',
        headers: { 'x-parent-portal': '1' },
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

      // 2. If parent Google Firestore session is signed in, push/merge Web -> Server & Cloud
      if (firebaseUser?.emailVerified) {
        const syncOut = await syncWorkspaceWithFirestore({
          localStudents: freshStudents,
          localResults: freshResults,
          localConfig: parentConfig,
          deletedUsernames,
        });

        const mergeRes = await apiFetch('/api/sync/cloud-merge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-parent-portal': '1',
          },
          body: JSON.stringify({
            students: syncOut.pulledStudents,
            results: syncOut.pulledResults,
            config: syncOut.pulledConfig || undefined,
            deletedUsernames,
          }),
        });
        if (!mergeRes.ok) {
          throw new Error('Gagal menggabungkan data Cloud dengan server.');
        }
      }

      await loadBackendState();
      setCloudSyncNotice({
        text: firebaseUser?.emailVerified
          ? `Sinkronisasi Web → Server & Cloud selesai (${freshStudents.length} profil anak, ${freshResults.length} sesi belajar tersimpan aman).`
          : `Sinkronisasi Web → Server selesai (${freshStudents.length} profil anak, ${freshResults.length} sesi belajar ternormalisasi).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sinkronisasi manual gagal.';
      setCloudSyncNotice({
        text: msg.includes('operationType')
          ? 'Izin Firestore ditolak untuk akun ini. Pastikan email terdaftar sebagai Orang Tua/Admin.'
          : msg,
        isError: true,
      });
    } finally {
      setCloudSyncing(false);
    }
  };

  let mainView = (
    <StudentArena
      parentConfig={parentConfig}
      results={results}
      students={students}
      selectedStudent={lockedStudent}
      studentLockToken={studentLockToken}
      isDarkMode={isDarkMode}
      onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
      onAddStudent={(name, avatar, confirmSync) =>
        handleAddStudent(name, avatar, false, confirmSync)
      }
      onStudentUpdated={handleStudentUpdated}
      onStartSubject={(id) => navigateToSubject(id)}
      onStartSundayEvent={() => navigateToPath(`/${SUNDAY_EVENT_ID}`, { kind: 'sunday' })}
    />
  );

  if (route.kind === 'sunday') {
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
        parentConfig={parentConfig}
        results={results}
        students={students}
        selectedStudent={lockedStudent}
        studentLockToken={studentLockToken}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onAddStudent={(name, avatar, confirmSync) =>
          handleAddStudent(name, avatar, false, confirmSync)
        }
        onStudentUpdated={handleStudentUpdated}
        onGoHome={(hash) => navigateToArena(hash)}
        onSwitchSubject={(nextId) => navigateToSubject(nextId)}
        onResultSaved={handleResultSaved}
      />
    );
  } else if (route.kind === 'subject') {
    const activeSubject = getSubjectById(route.subjectId);
    if (activeSubject) {
      mainView = (
        <QuizSession
          key={activeSubject.id}
          subject={activeSubject}
          parentConfig={parentConfig}
          results={results}
          students={students}
          selectedStudent={lockedStudent}
          studentLockToken={studentLockToken}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
          onAddStudent={(name, avatar, confirmSync) =>
            handleAddStudent(name, avatar, false, confirmSync)
          }
          onStudentUpdated={handleStudentUpdated}
          onGoHome={(hash) => navigateToArena(hash)}
          onSwitchSubject={(nextId) => navigateToSubject(nextId)}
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
      <OfflineIndicator />
    </>
  );
}
