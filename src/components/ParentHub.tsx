import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Cloud,
  Coins,
  Copy,
  Download,
  FileText,
  History,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Play,
  Printer,
  RefreshCw,
  Settings,
  Smartphone,
  Star,
  Target,
  Trash2,
  TrendingUp,
  Unlock,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  EXAM_SCHEDULE,
  OFFICIAL_SCHEDULE_IMAGE,
  getStudentCompletedSubjects,
  getStudentResults,
  getTodayJakartaIso,
} from '../data/examSchedule';
import { resolveStudentAvatar3d } from '../data/shopCatalog';
import { MASCOT_OWL_IMAGE, SUBJECTS, getSubjectById, getSubjectShareUrl } from '../data/subjects';
import {
  signInWithGoogleParent,
  signOutFirebaseParent,
} from '../services/firebaseClient';
import type {
  AddStudentResult,
  Avatar3DConfig,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { apiFetch } from '../utils/apiBase';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { AchievementBadges } from './AchievementBadges';
import { CoinShopModal } from './CoinShopModal';
import { PerformanceChart } from './PerformanceChart';
import { ParentStudentReportModal } from './ParentStudentReportModal';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { StudentRosterSelector } from './StudentRosterSelector';
import { SubjectLeaderboard } from './SubjectLeaderboard';

interface ParentHubProps {
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  lockedStudent: StudentProfile | null;
  firebaseUser?: User | null;
  cloudSyncing?: boolean;
  cloudSyncNotice?: { text: string; isError?: boolean } | null;
  onManualSync?: () => Promise<void>;
  onSelectStudent: (student: StudentProfile) => void;
  onAddStudent: (name: string, avatar3d?: Avatar3DConfig) => Promise<AddStudentResult>;
  onRenameStudent: (id: string, newName: string) => Promise<{ ok: boolean; error?: string }>;
  onBindStudentOnDevice: (student: StudentProfile, lockToken: string) => void;
  onResetDeviceLock: () => void;
  onDeleteStudent: (id: string) => Promise<void>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onSaveConfig: (next: ParentConfig) => Promise<void>;
  onDeleteResult: (id: string) => Promise<void>;
  onReloadData: () => Promise<void>;
  onStartSubject: (id: SubjectId) => void;
  onGoToArena: () => void;
}

type CategoryFilter = 'semua' | 'umum' | 'pai-mulok';

export function ParentHub({
  parentConfig,
  results,
  students,
  selectedStudent,
  lockedStudent,
  firebaseUser = null,
  cloudSyncing = false,
  cloudSyncNotice = null,
  onManualSync,
  onSelectStudent,
  onAddStudent,
  onRenameStudent,
  onBindStudentOnDevice,
  onResetDeviceLock,
  onDeleteStudent,
  onStudentUpdated,
  onSaveConfig,
  onDeleteResult,
  onReloadData,
  onStartSubject,
  onGoToArena,
}: ParentHubProps) {
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedMonitorUrl, setCopiedMonitorUrl] = useState(false);
  const [copiedArenaUrl, setCopiedArenaUrl] = useState(false);
  const [copiedLoginLinkId, setCopiedLoginLinkId] = useState<string | null>(null);
  const [parentTokens, setParentTokens] = useState<Record<string, string>>({});
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [renameFeedback, setRenameFeedback] = useState<{ id: string; text: string; isError?: boolean } | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('semua');
  const [activeKisiTab, setActiveKisiTab] = useState<SubjectId>('matematika');
  const [showShopModal, setShowShopModal] = useState(false);
  const [showSchedulePhoto, setShowSchedulePhoto] = useState(false);
  const [monitorStudentFilter, setMonitorStudentFilter] = useState<string>('all');
  const [reportModalStudent, setReportModalStudent] = useState<string | null>(null);

  const [parentName, setParentName] = useState(parentConfig.parentName);
  const [targetScore, setTargetScore] = useState(parentConfig.targetScore);
  const [encouragementNote, setEncouragementNote] = useState(parentConfig.encouragementNote);
  const [enforceSchedule, setEnforceSchedule] = useState(parentConfig.enforceSchedule !== false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setParentName(parentConfig.parentName);
    setTargetScore(parentConfig.targetScore);
    setEncouragementNote(parentConfig.encouragementNote);
    setEnforceSchedule(parentConfig.enforceSchedule !== false);
  }, [parentConfig]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/parent/students');
        if (!res.ok) return;
        const json = await res.json();
        if (active && Array.isArray(json.students)) {
          const tokenMap: Record<string, string> = {};
          for (const s of json.students as StudentProfile[]) {
            if (s.id && s.lockToken) {
              tokenMap[s.id] = s.lockToken;
            }
          }
          setParentTokens(tokenMap);
        }
      } catch {
        // ignore fetch errors
      }
    })();
    return () => {
      active = false;
    };
  }, [students]);

  useEffect(() => {
    if (
      monitorStudentFilter !== 'all' &&
      !students.some((s) => s.name.toLowerCase() === monitorStudentFilter.toLowerCase())
    ) {
      setMonitorStudentFilter('all');
    }
  }, [students, monitorStudentFilter]);

  const monitoredResults = useMemo(() => {
    if (monitorStudentFilter === 'all') return results;
    const key = monitorStudentFilter.trim().toLowerCase();
    return results.filter((r) => r.studentName.trim().toLowerCase() === key);
  }, [results, monitorStudentFilter]);

  const handleCopyShareLink = (subjectId: SubjectId) => {
    const url = getSubjectShareUrl(subjectId);
    navigator.clipboard?.writeText(url);
    setCopiedId(subjectId);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const handleCopyArenaLink = () => {
    const arenaUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : '/';
    navigator.clipboard?.writeText(arenaUrl);
    setCopiedArenaUrl(true);
    setTimeout(() => setCopiedArenaUrl(false), 2200);
  };

  const handleCopyMonitorLink = () => {
    const monitorUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/pantau` : '/pantau';
    navigator.clipboard?.writeText(monitorUrl);
    setCopiedMonitorUrl(true);
    setTimeout(() => setCopiedMonitorUrl(false), 2200);
  };

  const handleSaveMonitorSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    await onSaveConfig({
      parentName: parentName.trim() || 'Ayah & Bunda',
      targetScore: Math.max(50, Math.min(100, Number(targetScore) || 80)),
      encouragementNote: encouragementNote.trim(),
      enforceSchedule,
    });
    setSavingConfig(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleToggleScheduleEnforcement = async () => {
    const nextVal = !enforceSchedule;
    setEnforceSchedule(nextVal);
    await onSaveConfig({
      parentName: parentName.trim() || 'Ayah & Bunda',
      targetScore: Math.max(50, Math.min(100, Number(targetScore) || 80)),
      encouragementNote: encouragementNote.trim(),
      enforceSchedule: nextVal,
    });
  };

  const handleDownloadCsv = () => {
    if (monitoredResults.length === 0) return;
    const header = [
      'Tanggal',
      'Nama Anak',
      'Mata Pelajaran',
      'Pos/Mode',
      'Nilai',
      'Skor Sehat',
      'Koin',
      'Benar',
      'Total Soal',
      'XP',
      'Combo Terbaik',
      'Durasi (detik)',
      'Perlu Diulang',
    ];
    const rows = monitoredResults.map((r) => [
      new Date(r.completedAt).toLocaleString('id-ID'),
      r.studentName,
      r.subjectTitle,
      r.levelTitle || (r.mode === 'lengkap' ? 'Paket Komplit' : 'Misi Inti'),
      String(r.score),
      String(r.rankingPoints ?? r.score),
      String(r.coinsEarned ?? 0),
      String(r.correctCount),
      String(r.totalGraded),
      String(r.xpEarned),
      String(r.maxStreak),
      String(r.durationSeconds),
      r.weakTopics.join(' | '),
    ]);

    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rapor-belajar-kelas4-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBackupJson = async () => {
    try {
      const res = await apiFetch('/api/parent/backup');
      if (!res.ok) throw new Error('Gagal mengunduh backup.');
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup-kisi4-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setBackupNotice({
        text: 'File backup (.json) berhasil diunduh. Simpan file ini sebelum republish berikutnya.',
      });
      setTimeout(() => setBackupNotice(null), 4000);
    } catch {
      setBackupNotice({ text: 'Gagal mengekspor backup JSON.', isError: true });
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoringBackup(true);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiFetch('/api/parent/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-parent-portal': '1',
        },
        body: JSON.stringify(parsed),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBackupNotice({
          text: json?.error || 'Format file backup tidak valid.',
          isError: true,
        });
      } else {
        await onReloadData();
        setBackupNotice({
          text: `Backup dipulihkan: ${json.restoredStudents ?? 0} anak & ${json.restoredResults ?? 0} riwayat quiz.`,
        });
      }
    } catch {
      setBackupNotice({ text: 'Gagal membaca file JSON backup.', isError: true });
    } finally {
      setRestoringBackup(false);
    }
  };

  const monitoredStudentObj = useMemo(
    () =>
      monitorStudentFilter === 'all'
        ? selectedStudent
        : students.find((s) => s.name.toLowerCase() === monitorStudentFilter.toLowerCase()) || null,
    [monitorStudentFilter, selectedStudent, students],
  );

  // Aggregated analytics for Parent Monitor Portal (reactive to selected child filter)
  const monitorSummary = useMemo(() => {
    const badges = evaluateAchievements(monitoredResults, parentConfig.targetScore, monitoredStudentObj);
    const earnedBadges = badges.filter((b) => b.earned).length;
    const totalBadges = badges.length;

    const totalSessions = monitoredResults.length;
    const avgScore =
      totalSessions > 0
        ? Math.round(monitoredResults.reduce((s, r) => s + r.score, 0) / totalSessions)
        : 0;
    let totalXp = 0;
    if (monitorStudentFilter === 'all') {
      const byStu = new Map<string, QuizResultRecord[]>();
      for (const r of monitoredResults) {
        const k = r.studentName.trim().toLowerCase();
        const arr = byStu.get(k);
        if (arr) arr.push(r);
        else byStu.set(k, [r]);
      }
      byStu.forEach((arr) => {
        totalXp += computeFairSubjectXpSummary(arr).totalFairXp;
      });
    } else {
      totalXp = computeFairSubjectXpSummary(monitoredResults).totalFairXp;
    }

    const bestBySubject = new Map<SubjectId, QuizResultRecord>();
    for (const r of monitoredResults) {
      if (r.subjectId === 'event-minggu') continue;
      const sid = r.subjectId as SubjectId;
      const prev = bestBySubject.get(sid);
      if (!prev || r.score > prev.score) {
        bestBySubject.set(sid, r);
      }
    }

    const passedSubjectCount = [...bestBySubject.values()].filter(
      (r) => r.score >= parentConfig.targetScore,
    ).length;

    const weakTopicCounts = new Map<string, number>();
    const strongTopicCounts = new Map<string, number>();
    for (const r of monitoredResults) {
      for (const t of r.weakTopics) {
        weakTopicCounts.set(`${r.subjectTitle}: ${t}`, (weakTopicCounts.get(`${r.subjectTitle}: ${t}`) || 0) + 1);
      }
      for (const t of r.strongTopics) {
        strongTopicCounts.set(`${r.subjectTitle}: ${t}`, (strongTopicCounts.get(`${r.subjectTitle}: ${t}`) || 0) + 1);
      }
    }

    const topWeakTopics = [...weakTopicCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const topStrongTopics = [...strongTopicCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      earnedBadges,
      totalBadges,
      totalSessions,
      avgScore,
      totalXp,
      passedSubjectCount,
      bestBySubject,
      topWeakTopics,
      topStrongTopics,
    };
  }, [monitoredResults, parentConfig.targetScore, monitoredStudentObj]);

  const umumCount = SUBJECTS.filter((s) => s.category === 'umum').length;
  const paiMulokCount = SUBJECTS.filter((s) => s.category === 'pai-mulok').length;
  const visibleSubjects =
    categoryFilter === 'semua'
      ? SUBJECTS
      : SUBJECTS.filter((s) => s.category === categoryFilter);

  const activeKisiSubject = SUBJECTS.find((s) => s.id === activeKisiTab) || SUBJECTS[0];
  const parentMonitorUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/pantau` : '/pantau';
  const arenaUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : '/';
  const todayIso = useMemo(() => getTodayJakartaIso(), []);

  return (
    <div className="min-h-screen bg-[#F4F7FC] text-slate-900 pb-16 parent-hub-main-shell">
      {/* Top Bar Contract: Parent-Only Android 17 Flat Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white pt-safe print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="/pantau"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Portal Pantau Orang Tua
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#pantau-orang-tua" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Ringkasan Anak
            </a>
            <a href="#grafik-lencana" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Grafik & Lencana
            </a>
            <a href="#mata-pelajaran" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Link Mapel
            </a>
            <a href="#kisi-kisi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Kisi-Kisi
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGoToArena}
              className="min-h-[44px] rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700 transition whitespace-nowrap shrink-0"
            >
              Buka Arena Anak
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12 pt-8">
        {/* Parent Portal Intro & Quick Share Links */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm print:hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
                <span>Laman Khusus Orang Tua</span>
                <span aria-hidden="true">·</span>
                <span>{students.length} Profil Anak Terdaftar</span>
                <span aria-hidden="true">·</span>
                <span>Jadwal ASAS MI Islamiyah Malang</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
                Pantau Progres Tiap Anak, Jadwal Ujian, & Bagikan Link Latihan
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Halaman ini terpisah dari Arena Anak agar anak fokus bermain dan belajar. Bagikan link Arena Anak kepada anak untuk mendaftar nama &amp; avatar 3D-nya sendiri, mengumpulkan koin, serta membuka medali dan badge mapel sesuai jadwal ujian harian.
              </p>

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCopyArenaLink}
                  className="min-h-[46px] rounded-2xl bg-sky-600 px-5 py-2.5 font-display text-sm font-bold text-white inline-flex items-center gap-2 hover:bg-sky-500 transition"
                >
                  {copiedArenaUrl ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Link Arena Anak Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Salin Link Arena Anak ({arenaUrl})</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyMonitorLink}
                  className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-white px-5 py-2.5 font-display text-sm font-bold text-slate-700 inline-flex items-center gap-2 hover:bg-slate-50 transition"
                >
                  {copiedMonitorUrl ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="text-emerald-700">Link Pantau Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <BarChart3 className="h-4 w-4" />
                      <span>Salin Link Khusus Orang Tua (/pantau)</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-center">
              <div className="relative w-full max-w-xs overflow-hidden rounded-3xl border border-slate-200 bg-sky-50 p-4">
                <img
                  src={MASCOT_OWL_IMAGE}
                  alt="Kak Kiko Maskot Belajar Kelas 4 SD"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square rounded-2xl object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Per-Child Game Profile Summary Cards + Parent Username & Device Lock Manager */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Profil Game, Edit Username &amp; Kunci Perangkat Anak
              </h2>
              <p className="text-sm text-slate-600">
                Di halaman Arena Anak, username langsung terkunci agar anak tidak bisa mengedit akun anak lain. Hanya Orang Tua di sini yang dapat mengedit username, memindahkan kunci perangkat, atau menyalin link login anak.
              </p>
            </div>

            {lockedStudent ? (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 shrink-0">
                <Lock className="h-4 w-4 text-emerald-700 shrink-0" />
                <span className="text-xs font-bold text-emerald-950">
                  Perangkat Terkunci: {lockedStudent.name}
                </span>
                <button
                  type="button"
                  onClick={onResetDeviceLock}
                  className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1"
                >
                  <Unlock className="h-3 w-3" />
                  <span>Reset Kunci Perangkat</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600 shrink-0">
                <Unlock className="h-4 w-4 text-slate-500" />
                <span>Perangkat ini bebas (siap untuk anak baru mendaftar)</span>
              </div>
            )}
          </div>

          {students.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {students.map((stu) => {
                const stuRes = getStudentResults(stu.name, stu.id, results);
                const stuFairXp =
                  stuRes.length > 0 ? computeFairSubjectXpSummary(stuRes).totalFairXp : stu.totalXp;
                const stuLevel = getLevelInfo(stuFairXp);
                const stuAllBadges = evaluateAchievements(stuRes, parentConfig.targetScore, stu);
                const stuEarned = stuAllBadges.filter((b) => b.earned).length;
                const stuCompleted = getStudentCompletedSubjects(stu.name, stu.id, results).size;
                const isSelectedMonitor =
                  monitorStudentFilter.toLowerCase() === stu.name.toLowerCase();
                const isEditing = editingStudentId === stu.id;
                const isLockedHere = lockedStudent?.id === stu.id;
                const token = parentTokens[stu.id];
                const isCopiedLogin = copiedLoginLinkId === stu.id;

                return (
                  <div
                    key={stu.id}
                    className={`rounded-2xl border p-4 space-y-3 transition ${
                      isSelectedMonitor
                        ? 'border-sky-500 bg-sky-50/50 ring-2 ring-sky-500/20'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <RobloxAvatarSnapshot
                          config={resolveStudentAvatar3d(stu)}
                          frame={stu.equippedFrame}
                          size="sm"
                          level={stuLevel.level}
                          alt={`Avatar 3D ${stu.name}`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-base font-bold text-slate-900 truncate">
                              {stu.name}
                            </span>
                            {isLockedHere && (
                              <span
                                title="Aktif & terkunci di perangkat ini"
                                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 shrink-0"
                              >
                                <Lock className="h-3 w-3" />
                                <span>Aktif</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-600 tabular-nums">
                            <span className="font-bold text-sky-700">Lv.{stuLevel.level}</span> ·{' '}
                            {stu.coins} koin · {stuFairXp} XP
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setReportModalStudent(stu.name)}
                          title={`Buat Laporan PDF ${stu.name}`}
                          className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingStudentId(null);
                            } else {
                              setEditingStudentId(stu.id);
                              setEditNameDraft(stu.name);
                              setRenameFeedback(null);
                            }
                          }}
                          title={`Edit username ${stu.name}`}
                          className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                        >
                          {isEditing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(stu.id)}
                          title={`Hapus profil ${stu.name}`}
                          className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Parent-Only Username Editor */}
                    {isEditing && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const trimmed = editNameDraft.trim();
                          if (trimmed.length < 2) {
                            setRenameFeedback({
                              id: stu.id,
                              text: 'Username minimal 2 huruf.',
                              isError: true,
                            });
                            return;
                          }
                          setSavingRename(true);
                          const res = await onRenameStudent(stu.id, trimmed);
                          setSavingRename(false);
                          if (res.ok) {
                            setEditingStudentId(null);
                            setRenameFeedback({
                              id: stu.id,
                              text: `Username diperbarui menjadi ${trimmed}!`,
                            });
                            if (isSelectedMonitor) {
                              setMonitorStudentFilter(trimmed);
                            }
                            setTimeout(() => setRenameFeedback(null), 2600);
                          } else {
                            setRenameFeedback({
                              id: stu.id,
                              text: res.error || 'Gagal mengubah username.',
                              isError: true,
                            });
                          }
                        }}
                        className="rounded-xl border border-sky-200 bg-white p-2.5 space-y-2"
                      >
                        <div className="text-[11px] font-bold text-slate-700">
                          Edit Username Anak (Khusus Orang Tua):
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editNameDraft}
                            onChange={(e) => setEditNameDraft(e.target.value)}
                            className="flex-1 min-w-0 min-h-[36px] rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={savingRename}
                            className="min-h-[36px] rounded-lg bg-sky-600 px-3 py-1 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap"
                          >
                            {savingRename ? '...' : 'Simpan'}
                          </button>
                        </div>
                      </form>
                    )}

                    {renameFeedback && renameFeedback.id === stu.id && (
                      <p
                        className={`text-[11px] font-bold ${
                          renameFeedback.isError ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {renameFeedback.text}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
                      <div className="rounded-xl bg-white border border-slate-200 px-3 py-2">
                        <div className="text-[11px] text-slate-500">Medali Prestasi</div>
                        <div className="font-mono font-bold text-emerald-700 tabular-nums">
                          {stuEarned}/{stuAllBadges.length} lencana
                        </div>
                      </div>
                      <div className="rounded-xl bg-white border border-slate-200 px-3 py-2">
                        <div className="text-[11px] text-slate-500">Badge Mapel</div>
                        <div className="font-mono font-bold text-sky-700 tabular-nums">
                          {stuCompleted}/{SUBJECTS.length} mapel
                        </div>
                      </div>
                    </div>

                    {stuEarned > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {stuAllBadges
                          .filter((b) => b.earned)
                          .slice(0, 3)
                          .map((b) => (
                            <span
                              key={b.id}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                              title={b.criteria}
                            >
                              <Award className="h-2.5 w-2.5 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[125px]">{b.title}</span>
                            </span>
                          ))}
                        {stuEarned > 3 && (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            +{stuEarned - 3}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMonitorStudentFilter(isSelectedMonitor ? 'all' : stu.name);
                          onSelectStudent(stu);
                        }}
                        className={`w-full min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          isSelectedMonitor
                            ? 'bg-sky-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isSelectedMonitor ? 'Sedang Dipantau (Klik untuk Semua)' : `Pantau Laporan ${stu.name}`}
                      </button>

                      {token && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onBindStudentOnDevice(stu, token)}
                            className={`min-h-[36px] rounded-xl border px-2 py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition ${
                              isLockedHere
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Smartphone className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {isLockedHere ? 'Aktif di Sini' : 'Pakai di Sini'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const link = `${window.location.origin}/?masuk=${encodeURIComponent(stu.id)}&token=${encodeURIComponent(token)}`;
                              navigator.clipboard?.writeText(link);
                              setCopiedLoginLinkId(stu.id);
                              setTimeout(() => setCopiedLoginLinkId(null), 2200);
                            }}
                            className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center gap-1 transition"
                          >
                            {isCopiedLogin ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                                <span className="text-emerald-700 truncate">Link Disalin</span>
                              </>
                            ) : (
                              <>
                                <KeyRound className="h-3 w-3 shrink-0" />
                                <span className="truncate">Link Masuk</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <StudentRosterSelector
            students={students}
            selectedStudent={selectedStudent}
            results={results}
            targetScore={parentConfig.targetScore}
            onSelectStudent={onSelectStudent}
            onAddStudent={onAddStudent}
            onOpenShop={() => setShowShopModal(true)}
          />
        </section>

        {/* Official ASAS Schedule Control Panel */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
                <CalendarDays className="h-4 w-4" />
                <span>Jadwal Resmi ASAS MI Islamiyah Malang · Hari Ini {todayIso}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                Kontrol Kunci Jadwal Ujian Harian Anak
              </h2>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                Saat aktif, anak hanya bisa mengerjakan mapel ujian hari ini & besok (H-1), dan wajib menyelesaikan mapel hari sebelumnya lebih dulu sebelum membuka jadwal besoknya.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleScheduleEnforcement}
                className={`min-h-[46px] rounded-xl px-4 py-2 font-display text-sm font-bold inline-flex items-center gap-2 transition ${
                  enforceSchedule
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                }`}
              >
                {enforceSchedule ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                <span>
                  {enforceSchedule ? 'Kunci Jadwal Ujian: AKTIF' : 'Mode Latihan Bebas: AKTIF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowSchedulePhoto((v) => !v)}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {showSchedulePhoto ? 'Tutup Foto Jadwal' : 'Lihat Foto Jadwal Resmi'}
              </button>
            </div>
          </div>

          {showSchedulePhoto && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex justify-center">
              <img
                src={OFFICIAL_SCHEDULE_IMAGE}
                alt="Jadwal Asesmen Sumatif Akhir Semester Kelas 4 MI Islamiyah Malang"
                referrerPolicy="no-referrer"
                className="max-h-[540px] w-auto rounded-xl border border-slate-200 object-contain"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {EXAM_SCHEDULE.map((day) => {
              const isDateOpen = todayIso >= day.unlockDate;
              return (
                <div
                  key={day.examDate}
                  className={`rounded-2xl border p-3.5 space-y-1.5 ${
                    day.examDate === todayIso
                      ? 'border-sky-400 bg-sky-50/40'
                      : day.unlockDate === todayIso
                        ? 'border-amber-300 bg-amber-50/40'
                        : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="text-[11px] font-mono font-bold text-slate-500">
                    {day.dayLabel}
                  </div>
                  <div className="text-xs font-bold text-slate-900">
                    {day.subjects.map((id) => getSubjectById(id)?.shortTitle || id).join(' & ')}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    {isDateOpen ? `Terbuka (H-1: ${day.unlockDate})` : `Buka ${day.unlockDate}`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Shareable Subject Cards (1 Mata Pelajaran = 1 Link + Leaderboard inside) */}
        <section id="mata-pelajaran" className="space-y-6 print:hidden">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Pilih {SUBJECTS.length} Mata Pelajaran & Link Khusus Anak
              </h2>
              <p className="mt-1 text-sm sm:text-base text-slate-600">
                Ketuk salah satu mata pelajaran untuk langsung melihat papan peringkat dan mulai mengerjakan kisi-kisi di iPad.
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
              const shareUrl = getSubjectShareUrl(subj.id);
              const isCopied = copiedId === subj.id;
              const bestRecord = monitorSummary.bestBySubject.get(subj.id);

              return (
                <article
                  key={subj.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className={`${subj.softBgClass} border-b border-slate-200 p-3`}>
                    <img
                      src={subj.bannerImage}
                      alt={subj.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full rounded-2xl object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5 gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <span>{subj.questions.length} Soal</span>
                        <span aria-hidden="true">·</span>
                        <span>{subj.kisiKisi.length} Topik</span>
                        {bestRecord && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-bold text-emerald-700 tabular-nums">
                              Top: {bestRecord.score}/100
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

                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-600 truncate">
                        {shareUrl}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartSubject(subj.id)}
                          className={`sm:col-span-3 min-h-[46px] rounded-2xl ${subj.accentBgClass} px-4 py-2.5 font-display text-sm font-bold text-white flex items-center justify-center gap-2 hover:brightness-105 transition`}
                        >
                          <Play className="h-4 w-4 fill-white shrink-0" />
                          <span className="truncate">Buka & Peringkat</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(subj.id)}
                          className="sm:col-span-2 min-h-[48px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-600" />
                              <span className="text-emerald-700">Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              <span>Salin Link</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ==================== PARENT MONITORING PORTAL ==================== */}
        <section id="pantau-orang-tua" className="space-y-6 scroll-mt-20">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <span>Portal Pemantauan Orang Tua</span>
                  <span aria-hidden="true">·</span>
                  <span>Tersinkron Otomatis dari iPad Anak</span>
                </div>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
                  Ringkasan Perkembangan & Rapor Anak
                </h2>
                <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                  Orang tua dapat membuka halaman ini dari HP atau laptop kapan saja untuk melihat nilai, grafik kemajuan belajar, materi yang perlu diulang, serta medali prestasi secara otomatis.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
                <button
                  type="button"
                  onClick={handleCopyMonitorLink}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {copiedMonitorUrl ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="text-emerald-700">Link Pantau Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Salin Link Pantau</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={monitoredResults.length === 0}
                  onClick={handleDownloadCsv}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadBackupJson}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Download className="h-4 w-4 text-sky-600" />
                  <span>Backup (.json)</span>
                </button>

                <button
                  type="button"
                  disabled={restoringBackup}
                  onClick={() => backupInputRef.current?.click()}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4 text-emerald-600" />
                  <span>{restoringBackup ? 'Memulihkan...' : 'Pulihkan (.json)'}</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleRestoreBackupFile}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => setReportModalStudent(monitorStudentFilter)}
                  className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  <span>Laporan / PDF Rapor</span>
                </button>
              </div>
            </div>

            {/* Auto-Save & Single Manual Web -> Server Sync Panel */}
            <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 sm:p-5 space-y-3.5 print:hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-800">
                    <Cloud className="h-4 w-4 text-sky-600" />
                    <span>Auto-Save Real-Time &amp; Sinkronisasi Cloud Lintas Domain</span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    Semua Nilai, Koin, Avatar &amp; Penghapusan Akun Tersimpan Otomatis
                  </h3>
                  <p className="text-xs text-slate-600 max-w-2xl">
                    Setiap progres belajar anak langsung tersimpan otomatis ke server (dan ke Cloud Firestore saat masuk Google). Gunakan tombol di samping hanya jika ingin menyinkronkan paksa data web ke server secara manual.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onManualSync && (
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={onManualSync}
                      className="min-h-[44px] rounded-xl bg-sky-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shadow-xs"
                    >
                      <RefreshCw className={`h-4 w-4 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      <span>{cloudSyncing ? 'Menyinkronkan...' : 'Sinkron Manual: Web → Server'}</span>
                    </button>
                  )}

                  {firebaseUser ? (
                    <>
                      <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 inline-flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        <span className="truncate max-w-[160px]">
                          {firebaseUser.email || firebaseUser.displayName || 'Auto-Cloud Aktif'}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={async () => {
                          setAuthBusy(true);
                          setAuthError(null);
                          try {
                            await signOutFirebaseParent();
                          } catch {
                            setAuthError('Gagal keluar dari akun Google.');
                          } finally {
                            setAuthBusy(false);
                          }
                        }}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Keluar</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={async () => {
                        setAuthBusy(true);
                        setAuthError(null);
                        try {
                          await signInWithGoogleParent();
                        } catch (err) {
                          const msg =
                            err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
                          setAuthError(msg);
                        } finally {
                          setAuthBusy(false);
                        }
                      }}
                      className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>{authBusy ? 'Membuka Google...' : 'Aktifkan Cloud Google'}</span>
                    </button>
                  )}
                </div>
              </div>

              {(authError || cloudSyncNotice) && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                    authError || cloudSyncNotice?.isError
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {authError || cloudSyncNotice?.text}
                </div>
              )}
            </div>

            {backupNotice && (
              <div
                className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold print:hidden ${
                  backupNotice.isError
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {backupNotice.text}
              </div>
            )}

            {/* Multi-child monitor filter & roster overview */}
            {students.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <Users className="h-4 w-4 text-sky-600" />
                    <span>Filter Pemantauan per Anak:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMonitorStudentFilter('all')}
                      className={`min-h-[36px] rounded-xl px-3 py-1 text-xs font-bold transition ${
                        monitorStudentFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Semua Anak ({students.length})
                    </button>
                    {students.map((stu) => (
                      <div key={stu.id} className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={() => setMonitorStudentFilter(stu.name)}
                          className={`min-h-[36px] rounded-l-xl px-3 py-1 text-xs font-bold transition ${
                            monitorStudentFilter.toLowerCase() === stu.name.toLowerCase()
                              ? 'bg-sky-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {stu.name} ({stu.coins} koin)
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(stu.id)}
                          title={`Hapus profil ${stu.name} dari daftar`}
                          className="min-h-[36px] rounded-r-xl border border-l-0 border-slate-200 bg-white px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4-Column KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-500">Rata-Rata Nilai</div>
                <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
                  {monitorSummary.totalSessions > 0 ? `${monitorSummary.avgScore}/100` : '—'}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Target KKM: <span className="font-mono font-bold tabular-nums">{parentConfig.targetScore}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-500">Total Sesi Selesai</div>
                <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-sky-700">
                  {monitorSummary.totalSessions}
                </div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  +{monitorSummary.totalXp} XP terkumpul
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-500">Mapel Capai Target</div>
                <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-emerald-700">
                  {monitorSummary.passedSubjectCount}/{SUBJECTS.length}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Nilai terbaik &ge; {parentConfig.targetScore}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-500">Medali Prestasi</div>
                <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-600">
                  {monitorSummary.earnedBadges}/{monitorSummary.totalBadges}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Lencana prestasi terbuka
                </div>
              </div>
            </div>

            {/* Topic Diagnostics + Parent Target Settings */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              {/* Strong vs Weak Topics */}
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Analisis Materi Kisi-Kisi Anak
                </h3>
                {monitoredResults.length === 0 ? (
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Daftar topik yang sudah dikuasai dan yang perlu diulang bersama orang tua akan muncul otomatis setelah anak menyelesaikan sesi quiz pertama.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Materi Sudah Dikuasai</span>
                      </div>
                      {monitorSummary.topStrongTopics.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada topik tercatat.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {monitorSummary.topStrongTopics.map(([label, count]) => (
                            <li
                              key={label}
                              className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2"
                            >
                              <span className="truncate font-medium">{label}</span>
                              <span className="font-mono font-bold tabular-nums text-emerald-800 shrink-0">
                                {count}x
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                        <XCircle className="h-4 w-4" />
                        <span>Perlu Pendampingan Orang Tua</span>
                      </div>
                      {monitorSummary.topWeakTopics.length === 0 ? (
                        <p className="text-xs text-slate-600 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                          Semua topik sejauh ini terjawab sangat baik!
                        </p>
                      ) : (
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {monitorSummary.topWeakTopics.map(([label, count]) => (
                            <li
                              key={label}
                              className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/70 border border-amber-200/80 px-3 py-2"
                            >
                              <span className="truncate font-medium">{label}</span>
                              <span className="font-mono font-bold tabular-nums text-amber-800 shrink-0">
                                {count}x
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">Bookmark Link Pantau di HP Orang Tua: </span>
                  <span className="font-mono break-all">{parentMonitorUrl}</span>
                </div>
              </div>

              {/* Parent Target & Note Settings */}
              <form
                onSubmit={handleSaveMonitorSettings}
                className="lg:col-span-5 rounded-2xl border border-slate-200 p-5 space-y-3.5 print:hidden"
              >
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-slate-700" />
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Target & Pesan Penyemangat
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="parent-name" className="block text-xs font-bold text-slate-700 mb-1">
                      Sebutan Orang Tua
                    </label>
                    <input
                      id="parent-name"
                      type="text"
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="target-score" className="block text-xs font-bold text-slate-700 mb-1">
                      Target Nilai (KKM)
                    </label>
                    <input
                      id="target-score"
                      type="number"
                      min={50}
                      max={100}
                      value={targetScore}
                      onChange={(e) => setTargetScore(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="encouragement-note" className="block text-xs font-bold text-slate-700 mb-1">
                    Pesan Penyemangat untuk Anak
                  </label>
                  <textarea
                    id="encouragement-note"
                    rows={2}
                    value={encouragementNote}
                    onChange={(e) => setEncouragementNote(e.target.value)}
                    placeholder="Contoh: Semangat nak, kalau nilai >= 85 kita jalan-jalan!"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
                  <span className="text-xs font-bold text-slate-800">
                    Kunci Mapel Mengikuti Jadwal Ujian Harian (H-1)
                  </span>
                  <input
                    type="checkbox"
                    checked={enforceSchedule}
                    onChange={(e) => setEnforceSchedule(e.target.checked)}
                    className="h-4 w-4 accent-sky-600"
                  />
                </label>

                <button
                  type="submit"
                  disabled={savingConfig}
                  className="w-full min-h-[46px] rounded-xl bg-slate-900 px-4 py-2 font-display text-sm font-bold text-white hover:bg-slate-800 transition flex items-center justify-center gap-2"
                >
                  {savedNotice ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400" />
                      <span>Pengaturan Tersimpan!</span>
                    </>
                  ) : (
                    <>
                      <Target className="h-4 w-4" />
                      <span>{savingConfig ? 'Menyimpan...' : 'Simpan Target & Pesan'}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* ==================== PERFORMANCE CHART & ACHIEVEMENT BADGES ==================== */}
        <section id="grafik-lencana" className="space-y-8 scroll-mt-20">
          <PerformanceChart
            results={monitoredResults}
            targetScore={parentConfig.targetScore}
            onStartQuiz={onStartSubject}
          />

          <AchievementBadges
            results={monitoredResults}
            targetScore={parentConfig.targetScore}
            student={monitoredStudentObj}
          />
        </section>

        {/* ==================== LEADERBOARD EXPLORER + RIWAYAT NILAI ==================== */}
        <section id="riwayat-nilai" className="space-y-8">
          {/* Quick Leaderboard Explorer (Combined + Per Subject Dropdown) */}
          <div className="print:hidden">
            <SubjectLeaderboard
              defaultFilter="all"
              results={results}
              students={students}
              currentStudentName={lockedStudent?.name || ''}
              compact
            />
          </div>

          {/* Attempt History Log */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <History className="h-5 w-5 text-slate-700" />
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Log Riwayat Pengerjaan Anak
                </h2>
              </div>
              <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
                {monitoredResults.length} sesi tercatat
              </span>
            </div>

            {monitoredResults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-sm font-semibold text-slate-600">
                  Belum ada hasil quiz yang tersimpan. Coba buka salah satu mata pelajaran di atas!
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {monitoredResults.map((item) => {
                  const dateLabel = new Date(item.completedAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const metTarget = item.score >= parentConfig.targetScore;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                          <span className="font-bold text-slate-800">{item.studentName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.levelTitle || (item.mode === 'lengkap' ? 'Paket Komplit' : 'Misi Inti')}</span>
                          <span aria-hidden="true">·</span>
                          <span>{dateLabel}</span>
                        </div>
                        <div className="mt-0.5 font-display text-base font-bold text-slate-900 truncate">
                          {item.subjectTitle}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                            {item.stars}/3
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Benar {item.correctCount}/{item.totalGraded}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-sky-700">
                            <Award className="h-3.5 w-3.5" />
                            +{item.xpEarned} XP
                          </span>
                          {(item.coinsEarned || 0) > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-700 font-bold">
                                <Coins className="h-3.5 w-3.5 text-amber-500" />
                                +{item.coinsEarned}
                              </span>
                            </>
                          )}
                          {(item.improvementDelta || 0) > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                                <TrendingUp className="h-3.5 w-3.5" />
                                Naik +{item.improvementDelta}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={metTarget ? 'font-bold text-emerald-700' : 'font-bold text-amber-700'}>
                            {metTarget ? 'Sesuai Target ✓' : 'Perlu Ulang'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-base font-bold tabular-nums text-slate-900">
                          {item.score}/100
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteResult(item.id)}
                          title="Hapus riwayat"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 print:hidden"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Kisi-Kisi Overview */}
        <section id="kisi-kisi" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6 print:hidden">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <BookOpen className="h-6 w-6 text-slate-700" />
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Peta Kisi-Kisi Pembelajaran ({SUBJECTS.length} Mapel)
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Pilih mata pelajaran di bawah untuk melihat ringkasan materi kisi-kisi yang diujikan.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
              {SUBJECTS.map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setActiveKisiTab(subj.id)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
                    activeKisiTab === subj.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {subj.shortTitle}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeKisiSubject.kisiKisi.map((item) => (
              <div
                key={item.code}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono font-bold text-slate-500">
                  <span>KISI {item.code}</span>
                  <span>{item.questionRange}</span>
                </div>
                <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                  {item.topic}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {item.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {showShopModal && selectedStudent && (
        <CoinShopModal
          student={selectedStudent}
          results={results}
          isParentPortal
          onClose={() => setShowShopModal(false)}
          onStudentUpdated={onStudentUpdated}
        />
      )}

      {reportModalStudent !== null && (
        <ParentStudentReportModal
          students={students}
          results={results}
          parentConfig={parentConfig}
          initialStudentFilter={reportModalStudent}
          onClose={() => setReportModalStudent(null)}
        />
      )}
    </div>
  );
}
