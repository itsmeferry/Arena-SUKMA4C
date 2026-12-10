import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarPlus,
  Copy,
  Download,
  FileText,
  Info,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { getSubjectsForGrade } from '../../data/subjects';
import { ACADEMIC_GRADES } from '../../data/worldConfig';
import type {
  AcademicClassRecord,
  AiGeneratedQuestionDraft,
  CmsCustomChapter,
  CmsExamScheduleItem,
  CmsSubjectOverride,
  ExamMode,
  StudentLearningProgress,
} from '../../types/platform';
import type { ParentConfig, QuizResultRecord, StudentProfile } from '../../types/quiz';
import { computeFairSubjectXpSummary, getLevelInfo } from '../../utils/leveling';
import { portalApiFetch, triggerTextDownload } from '../../utils/portalAuth';
import { ParentStudentReportModal } from '../ParentStudentReportModal';

interface TeacherOverviewResponse {
  ok: boolean;
  classes: AcademicClassRecord[];
  students: StudentProfile[];
  results: QuizResultRecord[];
  learningByStudentId: Record<string, StudentLearningProgress>;
  packages: CmsExamScheduleItem[];
  publishedChapters: CmsCustomChapter[];
  publishedSubjects: CmsSubjectOverride[];
  weakTopicsSummary: { topic: string; subjectTitle: string; count: number }[];
  config: ParentConfig;
  readOnlyEconomyNotice: string;
}

interface TeacherPortalViewProps {
  portalToken: string;
}

export function TeacherPortalView({ portalToken }: TeacherPortalViewProps) {
  const [data, setData] = useState<TeacherOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'students' | 'weak_topics' | 'packages'>('students');
  const [showReportModal, setShowReportModal] = useState(false);

  // New / Edit Package form
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgSubjectId, setPkgSubjectId] = useState('matematika');
  const [pkgMode, setPkgMode] = useState<ExamMode>('practice');
  const [pkgDate, setPkgDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pkgDuration, setPkgDuration] = useState(25);
  const [pkgCount, setPkgCount] = useState(15);
  const [pkgStatus, setPkgStatus] = useState<'published' | 'draft'>('published');
  const [creatingPkg, setCreatingPkg] = useState(false);
  const [pkgFeedback, setPkgFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Class Creation & Join Code management
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassGradeId, setNewClassGradeId] = useState('sd-4');
  const [creatingClass, setCreatingClass] = useState(false);
  const [classNotice, setClassNotice] = useState<string | null>(null);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [regeneratingCode, setRegeneratingCode] = useState(false);

  // Gemini AI Question Generator
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState<'mudah' | 'sedang' | 'sulit'>('sedang');
  const [aiCount, setAiCount] = useState(3);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDrafts, setAiDrafts] = useState<AiGeneratedQuestionDraft[]>([]);
  const [copiedAiJson, setCopiedAiJson] = useState(false);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await portalApiFetch('/api/portal/teacher/overview', portalToken);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat Portal Guru.');
        return;
      }
      const typed = json as TeacherOverviewResponse;
      setData(typed);
      if (typed.classes.length > 0) {
        setSelectedClassId((prev) =>
          prev && typed.classes.some((c) => c.id === prev) ? prev : typed.classes[0].id,
        );
      }
    } catch {
      setError('Koneksi gagal saat memuat data kelas.');
    } finally {
      setLoading(false);
    }
  }, [portalToken]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const activeClass = useMemo(
    () => data?.classes.find((c) => c.id === selectedClassId) || data?.classes[0] || null,
    [data, selectedClassId],
  );

  const classStudents = useMemo(() => {
    if (!data || !activeClass) return [];
    const memberSet = new Set(activeClass.studentIds);
    return data.students.filter((s) => memberSet.has(s.id));
  }, [data, activeClass]);

  const classResults = useMemo(() => {
    if (!data || !activeClass) return [];
    const idSet = new Set(classStudents.map((s) => s.id));
    const nameSet = new Set(classStudents.map((s) => s.name.trim().toLowerCase()));
    return data.results.filter(
      (r) =>
        (r.studentId && idSet.has(r.studentId)) ||
        nameSet.has(r.studentName.trim().toLowerCase()),
    );
  }, [data, activeClass, classStudents]);

  const classStudentRows = useMemo(() => {
    return classStudents.map((stu) => {
      const stuKey = stu.name.trim().toLowerCase();
      const stuRes = classResults.filter(
        (r) => r.studentId === stu.id || r.studentName.trim().toLowerCase() === stuKey,
      );
      const avgScore =
        stuRes.length > 0
          ? Math.round(stuRes.reduce((acc, r) => acc + r.score, 0) / stuRes.length)
          : 0;
      const fairXp =
        stuRes.length > 0
          ? computeFairSubjectXpSummary(stuRes).totalFairXp
          : stu.totalXp || 0;
      const lvl = getLevelInfo(fairXp, stu.gradeId || 'sd-4');
      const weakCounts = new Map<string, number>();
      for (const r of stuRes) {
        for (const wt of r.weakTopics || []) {
          weakCounts.set(wt, (weakCounts.get(wt) || 0) + 1);
        }
      }
      const topWeak = Array.from(weakCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
      const learnedCount = data?.learningByStudentId[stu.id]?.completedTopics?.length || 0;

      return {
        student: stu,
        attempts: stuRes.length,
        avgScore,
        fairXp,
        level: lvl.level,
        learnedCount,
        topWeak,
        recentResults: stuRes.slice(0, 10),
      };
    });
  }, [classStudents, classResults, data]);

  const selectedStudentDetail = useMemo(
    () => classStudentRows.find((r) => r.student.id === selectedStudentId) || null,
    [classStudentRows, selectedStudentId],
  );

  const classWeakTopics = useMemo(() => {
    const counts = new Map<string, { topic: string; subject: string; count: number }>();
    for (const r of classResults) {
      for (const wt of r.weakTopics || []) {
        const clean = wt.trim();
        if (!clean) continue;
        const key = `${r.subjectId}::${clean.toLowerCase()}`;
        const prev = counts.get(key);
        if (prev) prev.count++;
        else counts.set(key, { topic: clean, subject: r.subjectTitle, count: 1 });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count).slice(0, 15);
  }, [classResults]);

  const availableSubjects = useMemo(() => {
    const gradeId = activeClass?.gradeId || 'sd-4';
    return getSubjectsForGrade(gradeId);
  }, [activeClass]);

  useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.some((s) => s.id === pkgSubjectId)) {
      setPkgSubjectId(availableSubjects[0].id);
    }
  }, [availableSubjects, pkgSubjectId]);

  const resetPackageForm = () => {
    setEditingPackageId(null);
    setPkgTitle('');
    setPkgSubjectId(availableSubjects[0]?.id || 'matematika');
    setPkgMode('practice');
    setPkgDate(new Date().toISOString().slice(0, 10));
    setPkgDuration(25);
    setPkgCount(15);
    setPkgStatus('published');
  };

  const handleSavePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setCreatingPkg(true);
    setPkgFeedback(null);
    setActionError(null);
    try {
      const endpoint = editingPackageId
        ? `/api/portal/teacher/packages/${encodeURIComponent(editingPackageId)}`
        : '/api/portal/teacher/packages';
      const res = await portalApiFetch(endpoint, portalToken, {
        method: editingPackageId ? 'PATCH' : 'POST',
        body: JSON.stringify({
          title: pkgTitle.trim(),
          gradeId: activeClass.gradeId,
          subjectId: pkgSubjectId,
          mode: pkgMode,
          examDate: pkgDate,
          durationMinutes: pkgDuration,
          questionCount: pkgCount,
          targetClassIds: [activeClass.id],
          status: pkgStatus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setPkgFeedback(json.error || 'Gagal menyimpan paket kelas.');
        return;
      }
      const wasEditing = Boolean(editingPackageId);
      resetPackageForm();
      setPkgFeedback(
        wasEditing
          ? 'Perubahan paket latihan/ujian kelas berhasil disimpan.'
          : 'Paket latihan/ujian kelas berhasil ditambahkan.',
      );
      await fetchOverview();
    } catch {
      setPkgFeedback('Koneksi gagal saat menyimpan paket.');
    } finally {
      setCreatingPkg(false);
    }
  };

  const handleTogglePackageStatus = async (pkg: CmsExamScheduleItem) => {
    const nextStatus = pkg.status === 'published' ? 'draft' : 'published';
    setActionError(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/teacher/packages/${encodeURIComponent(pkg.id)}`,
        portalToken,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || 'Gagal mengubah status paket.');
        return;
      }
      await fetchOverview();
    } catch {
      setActionError('Koneksi gagal saat memperbarui status paket.');
    }
  };

  const handleDeletePackage = async (pkgId: string) => {
    setActionError(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/teacher/packages/${encodeURIComponent(pkgId)}`,
        portalToken,
        { method: 'DELETE' },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setActionError(json.error || 'Gagal menghapus paket kelas.');
        return;
      }
      setConfirmDeletePkgId(null);
      if (editingPackageId === pkgId) {
        resetPackageForm();
      }
      setPkgFeedback('Paket kelas berhasil dihapus.');
      await fetchOverview();
    } catch {
      setActionError('Koneksi gagal saat menghapus paket.');
    }
  };

  const handleExportClassCsv = async () => {
    if (!activeClass) return;
    setActionError(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/teacher/export?format=csv&classId=${encodeURIComponent(activeClass.id)}`,
        portalToken,
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setActionError(json.error || 'Gagal mengekspor CSV kelas.');
        return;
      }
      const csv = await res.text();
      triggerTextDownload(
        `laporan-${activeClass.id}.csv`,
        csv,
        'text/csv;charset=utf-8',
      );
    } catch {
      setActionError('Koneksi gagal saat mengekspor CSV kelas.');
    }
  };

  const handleCreateClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setCreatingClass(true);
    setActionError(null);
    setClassNotice(null);
    try {
      const res = await portalApiFetch('/api/portal/teacher/classes', portalToken, {
        method: 'POST',
        body: JSON.stringify({
          name: newClassName.trim(),
          gradeId: newClassGradeId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setActionError(json.error || 'Gagal membuat kelas baru.');
        return;
      }
      setNewClassName('');
      setShowCreateClass(false);
      setClassNotice(
        `Kelas ${json.classInfo?.name || ''} dibuat! Bagikan kode ${json.classInfo?.joinCode || ''} ke siswa.`,
      );
      await fetchOverview();
      if (json.classInfo?.id) {
        setSelectedClassId(json.classInfo.id);
      }
    } catch {
      setActionError('Koneksi gagal saat membuat kelas.');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleRegenerateJoinCode = async () => {
    if (!activeClass) return;
    setRegeneratingCode(true);
    setActionError(null);
    setClassNotice(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/teacher/classes/${encodeURIComponent(activeClass.id)}/regenerate-code`,
        portalToken,
        { method: 'POST' },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setActionError(json.error || 'Gagal memperbarui kode gabung kelas.');
        return;
      }
      setClassNotice(`Kode gabung baru untuk ${activeClass.name}: ${json.joinCode}`);
      await fetchOverview();
    } catch {
      setActionError('Koneksi gagal saat memperbarui kode gabung.');
    } finally {
      setRegeneratingCode(false);
    }
  };

  const handleGenerateAiQuestions = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setAiLoading(true);
    setAiError(null);
    setCopiedAiJson(false);
    try {
      const res = await portalApiFetch('/api/portal/ai/generate-questions', portalToken, {
        method: 'POST',
        body: JSON.stringify({
          gradeId: activeClass.gradeId,
          subjectId: pkgSubjectId,
          topic: aiTopic.trim() || 'Konsep Dasar & Pemahaman',
          difficulty: aiDifficulty,
          count: aiCount,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !Array.isArray(json.drafts)) {
        setAiError(json.error || 'Gagal menghasilkan draf soal AI.');
        return;
      }
      setAiDrafts(json.drafts as AiGeneratedQuestionDraft[]);
    } catch {
      setAiError('Koneksi gagal saat memanggil Generator Soal AI.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
        Memuat ruang kelas Guru terotorisasi...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-rose-900">Akses Portal Guru Gagal</h2>
            <p className="text-xs text-rose-700 mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchOverview()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>
    );
  }

  if (!data || data.classes.length === 0 || !activeClass) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F172A]">Belum Ada Kelas Diampu</h2>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Buat kelas pertama Anda untuk mendapatkan kode gabung otomatis (<span className="font-mono font-bold">JOIN-XXXX</span>) yang dapat dibagikan kepada siswa.
          </p>
        </div>
        <form onSubmit={handleCreateClass} className="mx-auto max-w-md space-y-3 text-left rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Nama Kelas</label>
              <input
                type="text"
                required
                minLength={2}
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="contoh: Kelas 4A"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Jenjang</label>
              <select
                value={newClassGradeId}
                onChange={(e) => setNewClassGradeId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
              >
                {ACADEMIC_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingClass}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {creatingClass ? 'Membuat Kelas...' : 'Buat Kelas & Kode Gabung'}
          </button>
        </form>
      </div>
    );
  }

  const classAvg =
    classResults.length > 0
      ? Math.round(classResults.reduce((acc, r) => acc + r.score, 0) / classResults.length)
      : 0;

  return (
    <div className="space-y-5">
      {/* Class Selector & Read-Only Guard Notice */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B]">Kelas Diampu:</span>
            {data.classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  setSelectedClassId(cls.id);
                  setSelectedStudentId(null);
                  setEditingPackageId(null);
                  setConfirmDeletePkgId(null);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  cls.id === activeClass.id
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50'
                }`}
              >
                {cls.name} ({cls.studentIds.length} siswa)
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowCreateClass((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Kelas Baru
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportClassCsv()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#0284C7]" />
              Ekspor CSV Kelas
            </button>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              <FileText className="h-3.5 w-3.5" />
              Laporan Cetak Kelas
            </button>
          </div>
        </div>

        {/* Join Code Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-950">
            <KeyRound className="h-3.5 w-3.5 text-indigo-700 shrink-0" />
            <span className="font-semibold">Kode Gabung Siswa ({activeClass.name}):</span>
            <span className="rounded bg-white border border-indigo-200 px-2 py-0.5 font-mono text-xs font-extrabold tracking-wider text-indigo-900">
              {activeClass.joinCode || 'BELUM ADA'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {activeClass.joinCode && (
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(activeClass.joinCode || '');
                    setCopiedJoinCode(true);
                    window.setTimeout(() => setCopiedJoinCode(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                <Copy className="h-3 w-3" />
                {copiedJoinCode ? 'Tersalin' : 'Salin Kode'}
              </button>
            )}
            <button
              type="button"
              disabled={regeneratingCode}
              onClick={() => void handleRegenerateJoinCode()}
              className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${regeneratingCode ? 'animate-spin' : ''}`} />
              Buat Ulang Kode
            </button>
          </div>
        </div>

        {showCreateClass && (
          <form
            onSubmit={handleCreateClass}
            className="flex flex-col sm:flex-row sm:items-end gap-2.5 rounded-lg border border-sky-200 bg-sky-50/60 p-3"
          >
            <div className="flex-1">
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Nama Kelas Baru
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="contoh: Kelas 5B / Ekskul IPA"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Jenjang Akademik
              </label>
              <select
                value={newClassGradeId}
                onChange={(e) => setNewClassGradeId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
              >
                {ACADEMIC_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingClass}
              className="rounded-lg bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
            >
              {creatingClass ? 'Membuat...' : 'Simpan Kelas'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <Lock className="h-3.5 w-3.5 text-sky-700 shrink-0" />
          <span>{data.readOnlyEconomyNotice}</span>
        </div>

        {classNotice && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <span>{classNotice}</span>
            <button
              type="button"
              onClick={() => setClassNotice(null)}
              className="text-emerald-700 font-bold"
            >
              Tutup
            </button>
          </div>
        )}

        {actionError && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-rose-700 font-bold"
            >
              Tutup
            </button>
          </div>
        )}
      </div>

      {/* Class KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Siswa di Kelas</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
            {classStudents.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">{activeClass.curriculum}</div>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Rata-rata Kelas</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
            {classAvg}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">KKM target {data.config.targetScore}</div>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Total Sesi Dikerjakan</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
            {classResults.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">Tervalidasi server</div>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Topik Perlu Review</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {classWeakTopics.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">Butuh penguatan materi</div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
        {[
          { id: 'students', label: 'Daftar Siswa & Progres', icon: Users },
          { id: 'weak_topics', label: 'Topik Perlu Diulang', icon: BookOpen },
          { id: 'packages', label: 'Paket Tugas & Jadwal Kelas', icon: CalendarPlus },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold ${
                active
                  ? 'border-[#0284C7] text-[#0284C7]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Daftar Siswa · {activeClass.name}</h3>
              <span className="text-[11px] text-[#64748B]">Klik baris untuk detail</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Nama Siswa</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Sesi</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Rata-rata</th>
                    <th className="px-4 py-2.5 font-semibold text-right">XP (Read-Only)</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Topik Academy</th>
                    <th className="px-4 py-2.5 font-semibold">Perlu Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {classStudentRows.map((row) => {
                    const selected = selectedStudentId === row.student.id;
                    return (
                      <tr
                        key={row.student.id}
                        onClick={() => setSelectedStudentId(row.student.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-sky-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                          {row.student.name}
                          <span className="ml-1.5 text-[10px] font-mono text-[#64748B]">
                            Lv.{row.level}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {row.attempts}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                            row.attempts === 0
                              ? 'text-slate-400'
                              : row.avgScore >= data.config.targetScore
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {row.attempts > 0 ? row.avgScore : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                          {row.fairXp.toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {row.learnedCount}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748B] truncate max-w-[160px]">
                          {row.topWeak}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Detail Siswa</h3>
            {!selectedStudentDetail ? (
              <div className="py-6 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
                <Info className="h-4 w-4" />
                Pilih salah satu siswa dari tabel di kiri untuk melihat ringkasan pengerjaan terbarunya.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="border-b border-[#E2E8F0] pb-2.5">
                  <div className="text-base font-bold text-[#0F172A]">
                    {selectedStudentDetail.student.name}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Level {selectedStudentDetail.level} ·{' '}
                    {selectedStudentDetail.fairXp.toLocaleString('id-ID')} XP ·{' '}
                    {selectedStudentDetail.student.coins.toLocaleString('id-ID')} Koin (baca-saja)
                  </div>
                </div>
                <div className="text-xs font-semibold text-[#334155]">
                  Riwayat Terakhir ({selectedStudentDetail.recentResults.length})
                </div>
                {selectedStudentDetail.recentResults.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Belum ada riwayat kuis.</p>
                ) : (
                  <ul className="divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto">
                    {selectedStudentDetail.recentResults.map((r) => (
                      <li key={r.id} className="py-2 flex items-center justify-between text-xs">
                        <div className="min-w-0 pr-2">
                          <div className="font-medium text-[#0F172A] truncate">
                            {r.subjectTitle}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {r.levelTitle || r.mode}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            r.score >= data.config.targetScore
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {r.score}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'weak_topics' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0F172A]">
            Daftar Topik yang Paling Sering Perlu Penguatan di Kelas
          </h3>
          {classWeakTopics.length === 0 ? (
            <p className="text-xs text-emerald-700">
              Belum ada topik lemah yang menonjol pada kelas ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Mata Pelajaran</th>
                    <th className="px-4 py-2.5 font-semibold">Topik</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Frekuensi Salah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {classWeakTopics.map((wt) => (
                    <tr key={`${wt.subject}-${wt.topic}`}>
                      <td className="px-4 py-2 font-medium text-[#0F172A]">{wt.subject}</td>
                      <td className="px-4 py-2 text-[#334155]">{wt.topic}</td>
                      <td className="px-4 py-2 text-right font-mono font-bold tabular-nums text-amber-700">
                        {wt.count}×
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'packages' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleSavePackage}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {editingPackageId ? 'Edit Tugas / Jadwal Kelas' : 'Buat Tugas / Jadwal Latihan Kelas'}
              </h3>
              {editingPackageId && (
                <button
                  type="button"
                  onClick={resetPackageForm}
                  className="text-xs font-semibold text-[#0284C7]"
                >
                  Batal Edit
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#64748B]">
              Berlaku khusus untuk kelas <strong>{activeClass.name}</strong>.
            </p>
            {pkgFeedback && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                {pkgFeedback}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Judul Paket</label>
              <input
                type="text"
                required
                value={pkgTitle}
                onChange={(e) => setPkgTitle(e.target.value)}
                placeholder="contoh: Latihan Pecahan Bab 3"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Mata Pelajaran
              </label>
              <select
                value={pkgSubjectId}
                onChange={(e) => setPkgSubjectId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs bg-white"
              >
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortTitle || s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Mode</label>
                <select
                  value={pkgMode}
                  onChange={(e) => setPkgMode(e.target.value as ExamMode)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-xs bg-white"
                >
                  <option value="practice">Latihan</option>
                  <option value="challenge">Tantangan</option>
                  <option value="exam">Ujian Formal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Status</label>
                <select
                  value={pkgStatus}
                  onChange={(e) => setPkgStatus(e.target.value as 'published' | 'draft')}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-xs bg-white"
                >
                  <option value="published">Terbit</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Tanggal</label>
                <input
                  type="date"
                  value={pkgDate}
                  onChange={(e) => setPkgDate(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Menit</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={pkgDuration}
                  onChange={(e) => setPkgDuration(Number(e.target.value) || 20)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Soal</label>
                <input
                  type="number"
                  min={3}
                  max={100}
                  value={pkgCount}
                  onChange={(e) => setPkgCount(Number(e.target.value) || 15)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingPkg}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {creatingPkg
                ? 'Menyimpan...'
                : editingPackageId
                  ? 'Simpan Perubahan Paket'
                  : 'Simpan Paket Kelas'}
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-4 py-3">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Daftar Paket Latihan & Ujian Kelas ({data.packages.length})
              </h3>
            </div>
            {data.packages.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Belum ada paket khusus kelas ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Judul Paket</th>
                      <th className="px-4 py-2.5 font-semibold">Mapel</th>
                      <th className="px-4 py-2.5 font-semibold">Jadwal WIB</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {data.packages.map((pkg) => (
                      <tr key={pkg.id}>
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{pkg.title}</td>
                        <td className="px-4 py-2.5 text-[#334155]">{pkg.subjectId}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[#475569]">
                          {pkg.examDate} · {pkg.durationMinutes}m
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`text-[11px] font-semibold ${
                              pkg.status === 'published'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {pkg.status === 'published' ? 'Terbit' : pkg.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPackageId(pkg.id);
                                setPkgTitle(pkg.title);
                                setPkgSubjectId(pkg.subjectId);
                                setPkgMode(pkg.mode);
                                setPkgDate(pkg.examDate);
                                setPkgDuration(pkg.durationMinutes);
                                setPkgCount(pkg.questionCount ?? 15);
                                setPkgStatus(pkg.status === 'published' ? 'published' : 'draft');
                                setPkgFeedback(null);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleTogglePackageStatus(pkg)}
                              className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#334155] hover:bg-slate-50"
                            >
                              {pkg.status === 'published' ? 'Jadikan Draft' : 'Terbitkan'}
                            </button>
                            {confirmDeletePkgId === pkg.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePackage(pkg.id)}
                                  className="rounded border border-rose-600 bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePkgId(null)}
                                  className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-slate-50"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePkgId(pkg.id)}
                                title="Hapus paket"
                                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Gemini AI Question Draft Generator for Teachers */}
          <div className="lg:col-span-3 rounded-xl border border-indigo-200 bg-white p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Generator Draf Soal AI (Gemini)
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Susun draf soal pilihan ganda untuk jenjang {activeClass.gradeId.toUpperCase()} secara cepat lalu salin ke Studio Konten.
                  </p>
                </div>
              </div>
              {aiDrafts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      void navigator.clipboard.writeText(JSON.stringify(aiDrafts, null, 2));
                      setCopiedAiJson(true);
                      window.setTimeout(() => setCopiedAiJson(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedAiJson ? 'JSON Tersalin!' : 'Salin JSON Draf'}
                </button>
              )}
            </div>

            <form onSubmit={handleGenerateAiQuestions} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="Topik soal (mis. Pecahan Senilai)"
                className="sm:col-span-2 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
              <select
                value={aiDifficulty}
                onChange={(e) => setAiDifficulty(e.target.value as 'mudah' | 'sedang' | 'sulit')}
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="mudah">Mudah</option>
                <option value="sedang">Sedang</option>
                <option value="sulit">Sulit</option>
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={aiCount}
                  onChange={(e) => setAiCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))}
                  className="w-14 rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiLoading ? 'Menyusun...' : 'Buat Draf'}
                </button>
              </div>
            </form>

            {aiError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {aiError}
              </div>
            )}

            {aiDrafts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                {aiDrafts.map((d, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5 text-xs"
                  >
                    <div className="font-bold text-[#0F172A]">
                      {idx + 1}. {d.prompt}
                    </div>
                    <ul className="space-y-0.5 text-[#334155]">
                      {(d.options || []).map((opt) => (
                        <li
                          key={opt.id}
                          className={opt.id === d.correctOptionId ? 'font-bold text-emerald-700' : ''}
                        >
                          {opt.id}. {opt.text}
                        </li>
                      ))}
                    </ul>
                    <div className="text-[11px] text-[#64748B]">
                      Pembahasan: {d.explanation}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showReportModal && (
        <ParentStudentReportModal
          students={classStudents}
          results={classResults}
          parentConfig={data.config}
          initialStudentFilter="all"
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
