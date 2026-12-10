import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Target,
  TrendingUp,
} from 'lucide-react';
import { getAcademyChaptersForGrade } from '../../data/academyData';
import { EXAM_SCHEDULE } from '../../data/examSchedule';
import { getSubjectsForGrade } from '../../data/subjects';
import type {
  AcademicClassRecord,
  CmsCustomChapter,
  CmsExamScheduleItem,
  CmsStore,
  StudentLearningProgress,
} from '../../types/platform';
import type { ParentConfig, QuizResultRecord, StudentProfile } from '../../types/quiz';
import { computeFairSubjectXpSummary, getLevelInfo } from '../../utils/leveling';
import { portalApiFetch, triggerTextDownload } from '../../utils/portalAuth';
import { ParentStudentReportModal } from '../ParentStudentReportModal';

interface ParentOverviewResponse {
  ok: boolean;
  students: StudentProfile[];
  results: QuizResultRecord[];
  learningByStudentId: Record<string, StudentLearningProgress>;
  config: ParentConfig;
  publishedSchedules: CmsExamScheduleItem[];
  publishedChapters: CmsCustomChapter[];
  classes: AcademicClassRecord[];
}

interface ParentPortalViewProps {
  portalToken: string;
  cmsStore?: CmsStore | null;
  onConfigSaved?: (config: ParentConfig) => void;
}

export function ParentPortalView({
  portalToken,
  cmsStore,
  onConfigSaved,
}: ParentPortalViewProps) {
  const [data, setData] = useState<ParentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [subTab, setSubTab] = useState<'summary' | 'academy' | 'history' | 'schedule' | 'targets'>('summary');

  const [targetForm, setTargetForm] = useState<ParentConfig>({
    parentName: 'Ayah & Bunda',
    targetScore: 80,
    encouragementNote: '',
    enforceSchedule: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinNotice, setPinNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [redeemingInvite, setRedeemingInvite] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [showLinkChildBox, setShowLinkChildBox] = useState(false);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await portalApiFetch('/api/portal/parent/overview', portalToken);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat data Portal Orang Tua.');
        return;
      }
      const typed = json as ParentOverviewResponse;
      setData(typed);
      setTargetForm(typed.config);
      if (typed.students.length > 0) {
        setSelectedStudentId((prev) =>
          prev && typed.students.some((s) => s.id === prev) ? prev : typed.students[0].id,
        );
      }
    } catch {
      setError('Koneksi gagal saat memuat ringkasan anak.');
    } finally {
      setLoading(false);
    }
  }, [portalToken]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    setPinInput('');
    setPinNotice(null);
    setRecoveryLink(null);
  }, [selectedStudentId]);

  const handleRedeemInvite = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    setRedeemingInvite(true);
    setInviteFeedback(null);
    try {
      const res = await portalApiFetch('/api/portal/parent/redeem-invite', portalToken, {
        method: 'POST',
        body: JSON.stringify({ inviteCode: cleaned }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setInviteFeedback({
          text: json.error || 'Kode tautan tidak valid atau sudah kedaluwarsa.',
          isError: true,
        });
        return;
      }
      setInviteCodeInput('');
      setInviteFeedback({
        text: `Berhasil menautkan profil ${json.linkedStudentName || 'anak'} ke akun ini!`,
      });
      setShowLinkChildBox(false);
      await fetchOverview();
    } catch {
      setInviteFeedback({
        text: 'Koneksi gagal saat memverifikasi kode tautan.',
        isError: true,
      });
    } finally {
      setRedeemingInvite(false);
    }
  };

  const activeStudent = useMemo(
    () => data?.students.find((s) => s.id === selectedStudentId) || data?.students[0] || null,
    [data, selectedStudentId],
  );

  const studentResults = useMemo(() => {
    if (!data || !activeStudent) return [];
    const nameKey = activeStudent.name.trim().toLowerCase();
    return data.results
      .filter(
        (r) =>
          r.studentId === activeStudent.id ||
          r.studentName.trim().toLowerCase() === nameKey,
      )
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  }, [data, activeStudent]);

  const studentLearning = useMemo(() => {
    if (!data || !activeStudent) return null;
    return data.learningByStudentId[activeStudent.id] || null;
  }, [data, activeStudent]);

  const academyStatus = useMemo(() => {
    if (!activeStudent) {
      return { total: 0, studied: [], unstudied: [] };
    }
    const effectiveCms: CmsStore | null = cmsStore
      ? cmsStore
      : data
        ? {
            version: 1,
            updatedAt: new Date().toISOString(),
            subjects: [],
            chapters: data.publishedChapters,
            questions: [],
            examSchedules: data.publishedSchedules,
            gameSettings: {
              academicYear: '2026/2027',
              sundayEventEnabled: true,
              sundayMinBadges: 6,
              sundayMaxCoins: 5000,
              dailyQuestBonusMultiplier: 1,
            },
          }
        : null;
    const chapters = getAcademyChaptersForGrade(activeStudent.gradeId || 'sd-4', effectiveCms);
    const completedSet = new Set(studentLearning?.completedTopics || []);
    const allTopics = chapters.flatMap((ch) =>
      ch.topics.map((t) => ({ ...t, chapterTitle: ch.title })),
    );
    const studied = allTopics.filter((t) => completedSet.has(t.id));
    const unstudied = allTopics.filter((t) => !completedSet.has(t.id));
    return { total: allTopics.length, studied, unstudied };
  }, [activeStudent, studentLearning, cmsStore, data]);

  const metrics = useMemo(() => {
    if (!activeStudent || !data) {
      return {
        avgScore: 0,
        fairXp: 0,
        level: 1,
        levelTitle: 'Pemula',
        strongList: [] as { topic: string; count: number }[],
        weakList: [] as { topic: string; count: number }[],
        subjectRows: [] as {
          id: string;
          title: string;
          attempts: number;
          bestScore: number;
          avgScore: number;
        }[],
      };
    }

    const avgScore =
      studentResults.length > 0
        ? Math.round(
            studentResults.reduce((s, r) => s + r.score, 0) / studentResults.length,
          )
        : 0;
    const fairXp =
      studentResults.length > 0
        ? computeFairSubjectXpSummary(studentResults).totalFairXp
        : activeStudent.totalXp || 0;
    const lvlInfo = getLevelInfo(fairXp, activeStudent.gradeId || 'sd-4');

    const strongCount = new Map<string, number>();
    const weakCount = new Map<string, number>();
    for (const r of studentResults) {
      for (const st of r.strongTopics || []) {
        strongCount.set(st, (strongCount.get(st) || 0) + 1);
      }
      for (const wt of r.weakTopics || []) {
        weakCount.set(wt, (weakCount.get(wt) || 0) + 1);
      }
    }

    const subjects = getSubjectsForGrade(activeStudent.gradeId || 'sd-4');
    const subjectRows = subjects.map((subj) => {
      const sRes = studentResults.filter((r) => r.subjectId === subj.id);
      const bestScore = sRes.length > 0 ? Math.max(...sRes.map((r) => r.score)) : 0;
      const sAvg =
        sRes.length > 0
          ? Math.round(sRes.reduce((acc, r) => acc + r.score, 0) / sRes.length)
          : 0;
      return {
        id: subj.id,
        title: subj.shortTitle || subj.title,
        attempts: sRes.length,
        bestScore,
        avgScore: sAvg,
      };
    });

    return {
      avgScore,
      fairXp,
      level: lvlInfo.level,
      levelTitle: lvlInfo.title,
      strongList: Array.from(strongCount.entries())
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      weakList: Array.from(weakCount.entries())
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      subjectRows,
    };
  }, [activeStudent, data, studentResults]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMessage(null);
    try {
      const res = await portalApiFetch('/api/portal/parent/config', portalToken, {
        method: 'PUT',
        body: JSON.stringify(targetForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.config) {
        setConfigMessage(json.error || 'Gagal menyimpan pengaturan target.');
        return;
      }
      setData((prev) => (prev ? { ...prev, config: json.config } : prev));
      setTargetForm(json.config);
      onConfigSaved?.(json.config);
      setConfigMessage('Target nilai & catatan penyemangat berhasil diperbarui.');
    } catch {
      setConfigMessage('Koneksi gagal saat menyimpan pengaturan.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDownloadCsv = async () => {
    if (!activeStudent) return;
    setExportError(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/parent/export?format=csv&studentId=${encodeURIComponent(activeStudent.id)}`,
        portalToken,
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setExportError(json.error || 'Gagal mengunduh laporan CSV anak.');
        return;
      }
      const csvText = await res.text();
      triggerTextDownload(
        `laporan-${activeStudent.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
        csvText,
        'text/csv;charset=utf-8',
      );
    } catch {
      setExportError('Koneksi gagal saat mengunduh laporan CSV.');
    }
  };

  const handleSaveRecoveryPin = async (
    pinValue: string,
    options?: { mode?: 'set' | 'clear'; resetLockToken?: boolean },
  ) => {
    if (!activeStudent) return;
    const trimmed = pinValue.trim();
    const isClear = options?.mode === 'clear' || !trimmed;
    if (!isClear && !/^\d{4,6}$/.test(trimmed)) {
      setPinNotice({
        text: 'PIN Pemulihan harus terdiri dari 4 sampai 6 digit angka.',
        isError: true,
      });
      return;
    }
    setSavingPin(true);
    setPinNotice(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/students/${encodeURIComponent(activeStudent.id)}/reset-pin`,
        portalToken,
        {
          method: 'POST',
          body: JSON.stringify({
            mode: isClear ? 'clear' : 'set',
            pin: isClear ? '' : trimmed,
            resetLockToken: Boolean(options?.resetLockToken),
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.student) {
        setPinNotice({
          text: json.error || 'Gagal memperbarui PIN Pemulihan anak.',
          isError: true,
        });
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              students: prev.students.map((s) =>
                s.id === activeStudent.id ? (json.student as StudentProfile) : s,
              ),
            }
          : prev,
      );
      if (typeof json.recoveryPath === 'string' && typeof window !== 'undefined') {
        setRecoveryLink(`${window.location.origin}${json.recoveryPath}`);
      }
      setPinInput('');
      setPinNotice({
        text: isClear
          ? `PIN ${activeStudent.name} telah direset. Bagikan Tautan Masuk di bawah agar anak bisa login & membuat PIN baru, atau langsung ketik PIN pengganti di atas.`
          : `PIN baru untuk ${activeStudent.name} berhasil disimpan! Anak bisa langsung masuk menggunakan PIN tersebut.`,
      });
    } catch {
      setPinNotice({ text: 'Koneksi gagal saat mereset PIN Pemulihan.', isError: true });
    } finally {
      setSavingPin(false);
    }
  };

  const handleGenerateRecoveryLink = async (rotateToken: boolean = false) => {
    if (!activeStudent) return;
    setGeneratingLink(true);
    setPinNotice(null);
    try {
      const res = await portalApiFetch(
        `/api/portal/students/${encodeURIComponent(activeStudent.id)}/recovery-link`,
        portalToken,
        {
          method: 'POST',
          body: JSON.stringify({ rotateToken }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.recoveryPath) {
        setPinNotice({
          text: json.error || 'Gagal membuat tautan masuk anak.',
          isError: true,
        });
        return;
      }
      const fullUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${json.recoveryPath}`
          : String(json.recoveryPath);
      setRecoveryLink(fullUrl);
      try {
        await navigator.clipboard?.writeText(fullUrl);
        setPinNotice({
          text: `Tautan masuk untuk ${activeStudent.name} berhasil dibuat & disalin! Buka tautan ini di HP anak untuk langsung masuk.`,
        });
      } catch {
        setPinNotice({
          text: `Tautan masuk untuk ${activeStudent.name} berhasil dibuat. Salin tautan di bawah lalu buka di HP anak.`,
        });
      }
    } catch {
      setPinNotice({ text: 'Koneksi gagal saat membuat tautan pemulihan.', isError: true });
    } finally {
      setGeneratingLink(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
        Memuat laporan belajar anak terotorisasi...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-rose-900">Gagal Memuat Portal Orang Tua</h2>
            <p className="text-xs text-rose-700 mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchOverview()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Coba Lagi
        </button>
      </div>
    );
  }

  if (!data || data.students.length === 0 || !activeStudent) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Link2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#0F172A]">Belum Ada Anak Tertaut ke Akun Ini</h2>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Minta anak membuat Kode Tautan Orang Tua (format <span className="font-mono font-bold">LINK-XXXXXX</span>) di halaman Profil Siswa, lalu masukkan di bawah ini.
          </p>
        </div>

        <form onSubmit={handleRedeemInvite} className="mx-auto flex max-w-sm flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
            placeholder="Masukkan kode LINK-XXXXXX"
            className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 font-mono text-xs font-bold uppercase text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
          />
          <button
            type="submit"
            disabled={redeemingInvite || inviteCodeInput.trim().length < 5}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Link2 className="h-3.5 w-3.5" />
            {redeemingInvite ? 'Menautkan...' : 'Tautkan Anak'}
          </button>
        </form>
        {inviteFeedback && (
          <p className={`text-xs font-semibold ${inviteFeedback.isError ? 'text-rose-600' : 'text-emerald-700'}`}>
            {inviteFeedback.text}
          </p>
        )}
        <p className="text-[11px] text-[#64748B] max-w-md mx-auto pt-1">
          Jika anak terlanjur keluar tanpa PIN sebelum membuat kode tautan, hubungi Admin untuk menautkan akun anak ke akun Orang Tua Anda atau membuatkan Tautan Masuk.
        </p>
      </div>
    );
  }

  const academyPct =
    academyStatus.total > 0
      ? Math.round((academyStatus.studied.length / academyStatus.total) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Child Selector & Actions Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B] mr-1">Anak Terhubung:</span>
          {data.students.map((stu) => {
            const active = stu.id === activeStudent.id;
            return (
              <button
                key={stu.id}
                type="button"
                onClick={() => setSelectedStudentId(stu.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50'
                }`}
              >
                {stu.name} ({(stu.gradeId || 'sd-4').toUpperCase()})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setInviteFeedback(null);
              setShowLinkChildBox((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Tautkan Anak
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-[#0284C7]" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            <FileText className="h-3.5 w-3.5" />
            Rapor Cetak / PDF
          </button>
        </div>
      </div>

      {showLinkChildBox && (
        <form
          onSubmit={handleRedeemInvite}
          className="flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <Link2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>Tautkan Anak Baru via Kode:</span>
          </div>
          <input
            type="text"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
            placeholder="Contoh: LINK-AB12CD"
            className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#0F172A]"
          />
          <button
            type="submit"
            disabled={redeemingInvite || inviteCodeInput.trim().length < 5}
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {redeemingInvite ? 'Memverifikasi...' : 'Klaim Kode'}
          </button>
        </form>
      )}

      {inviteFeedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between ${
            inviteFeedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>{inviteFeedback.text}</span>
          <button
            type="button"
            onClick={() => setInviteFeedback(null)}
            className="font-bold"
          >
            Tutup
          </button>
        </div>
      )}

      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 flex items-center justify-between">
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="font-bold text-rose-700"
          >
            Tutup
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Rata-rata Skor</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {metrics.avgScore}
            </span>
            <span
              className={`text-xs font-semibold ${
                metrics.avgScore >= data.config.targetScore
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              Target {data.config.targetScore}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Total Sesi Kuis</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
            {studentResults.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">
            Riwayat tersinkronisasi server
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Progres PintarVerse Academy</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {academyPct}%
            </span>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {academyStatus.studied.length}/{academyStatus.total} topik
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-medium text-[#64748B]">Level & XP Adil</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0284C7]">
              Lv.{metrics.level}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#334155]">
              {metrics.fairXp.toLocaleString('id-ID')} XP
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
        {[
          { id: 'summary', label: 'Ringkasan & Topik Kuat/Lemah', icon: TrendingUp },
          { id: 'academy', label: 'Materi Academy (Sudah vs Belum)', icon: BookOpen },
          { id: 'history', label: 'Riwayat Aktivitas & Nilai', icon: CheckCircle2 },
          { id: 'schedule', label: 'Jadwal Ujian', icon: Calendar },
          { id: 'targets', label: 'Target & Pesan Orang Tua', icon: Target },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0284C7] text-[#0284C7]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {subTab === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Subject Table */}
          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Capaian per Mata Pelajaran</h3>
              <span className="text-xs text-[#64748B]">{activeStudent.name}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Mata Pelajaran</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Sesi</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Rata-rata</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Skor Terbaik</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {metrics.subjectRows.map((row) => {
                    const statusLabel =
                      row.attempts === 0
                        ? 'Belum dikerjakan'
                        : row.bestScore >= data.config.targetScore
                          ? 'Memenuhi target'
                          : 'Perlu pendalaman';
                    const statusCls =
                      row.attempts === 0
                        ? 'text-slate-500'
                        : row.bestScore >= data.config.targetScore
                          ? 'text-emerald-700 font-semibold'
                          : 'text-amber-700 font-semibold';
                    return (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.title}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {row.attempts}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {row.attempts > 0 ? row.avgScore : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-[#0F172A]">
                          {row.attempts > 0 ? row.bestScore : '—'}
                        </td>
                        <td className={`px-4 py-2.5 ${statusCls}`}>{statusLabel}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Strong & Weak Topics */}
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F172A]">Topik yang Dikuasai</h3>
              {metrics.strongList.length === 0 ? (
                <p className="text-xs text-[#64748B]">Belum ada topik kuat yang tercatat.</p>
              ) : (
                <ul className="space-y-1.5">
                  {metrics.strongList.map((item) => (
                    <li
                      key={item.topic}
                      className="flex items-center justify-between text-xs rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5"
                    >
                      <span className="text-emerald-950 font-medium truncate pr-2">{item.topic}</span>
                      <span className="font-mono tabular-nums text-emerald-700 shrink-0">
                        {item.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F172A]">Topik Perlu Diulang</h3>
              {metrics.weakList.length === 0 ? (
                <p className="text-xs text-emerald-700">
                  Bagus! Belum ada catatan topik yang tertinggal.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {metrics.weakList.map((item) => (
                    <li
                      key={item.topic}
                      className="flex items-center justify-between text-xs rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5"
                    >
                      <span className="text-amber-950 font-medium truncate pr-2">{item.topic}</span>
                      <span className="font-mono tabular-nums text-amber-800 shrink-0">
                        {item.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'academy' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <BookCheck className="h-4 w-4 text-emerald-600" />
                Topik Sudah Dipelajari ({academyStatus.studied.length})
              </h3>
            </div>
            {academyStatus.studied.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">
                Anak belum menandai topik materi di PintarVerse Academy.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] max-h-96 overflow-y-auto">
                {academyStatus.studied.map((t) => (
                  <li key={t.id} className="py-2 text-xs">
                    <div className="font-semibold text-[#0F172A]">{t.title}</div>
                    <div className="text-[11px] text-[#64748B]">{t.chapterTitle}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-amber-600" />
                Topik Belum Dipelajari ({academyStatus.unstudied.length})
              </h3>
            </div>
            {academyStatus.unstudied.length === 0 ? (
              <p className="text-xs text-emerald-700 py-4">
                Seluruh topik Academy untuk jenjang ini sudah dipelajari!
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] max-h-96 overflow-y-auto">
                {academyStatus.unstudied.map((t) => (
                  <li key={t.id} className="py-2 text-xs">
                    <div className="font-semibold text-[#0F172A]">{t.title}</div>
                    <div className="text-[11px] text-[#64748B]">{t.chapterTitle}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Riwayat Aktivitas Kuis & Ujian ({studentResults.length})
            </h3>
          </div>
          {studentResults.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Belum ada riwayat pengerjaan kuis untuk {activeStudent.name}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Tanggal (WIB)</th>
                    <th className="px-4 py-2.5 font-semibold">Mata Pelajaran</th>
                    <th className="px-4 py-2.5 font-semibold">Tahap / Paket</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Benar</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Nilai</th>
                    <th className="px-4 py-2.5 font-semibold text-right">XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {studentResults.slice(0, 60).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 text-[#475569] whitespace-nowrap">
                        {new Date(item.completedAt).toLocaleString('id-ID', {
                          timeZone: 'Asia/Jakarta',
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-2 font-medium text-[#0F172A]">{item.subjectTitle}</td>
                      <td className="px-4 py-2 text-[#475569]">
                        {item.levelTitle || item.mode}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-[#334155]">
                        {item.correctCount}/{item.totalGraded}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono font-bold tabular-nums ${
                          item.score >= data.config.targetScore
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {item.score}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-[#0284C7]">
                        +{item.xpEarned}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'schedule' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Jadwal Paket Ujian Aktif (CMS)</h3>
            {data.publishedSchedules.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Belum ada paket ujian tambahan dari Studio Konten. Mengikuti jadwal pokok SAS di samping.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {data.publishedSchedules.map((sch) => (
                  <li key={sch.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="font-semibold text-[#0F172A]">{sch.title}</div>
                    <div className="text-[#64748B]">
                      {sch.subjectId.toUpperCase()} · {sch.examDate} WIB · {sch.durationMinutes} menit ({sch.mode})
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Kalender Kisi-Kisi Reguler</h3>
            <ul className="divide-y divide-[#E2E8F0] max-h-80 overflow-y-auto">
              {EXAM_SCHEDULE.map((item) => (
                <li key={item.examDate} className="py-2 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#0F172A]">{item.dayLabel}</div>
                    <div className="text-[#64748B]">{item.subjects.join(', ')}</div>
                  </div>
                  <span className="font-mono tabular-nums text-[#334155] shrink-0">
                    {item.examDate}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {subTab === 'targets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <form
            onSubmit={handleSaveConfig}
            className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Target Belajar & Pesan Penyemangat</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Pengaturan ini ditampilkan pada rapor anak dan memengaruhi batas evaluasi pencapaian KKM.
              </p>
            </div>

            {configMessage && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
                {configMessage}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Nama Orang Tua / Wali (untuk Tanda Tangan Rapor)
              </label>
              <input
                type="text"
                value={targetForm.parentName}
                onChange={(e) => setTargetForm({ ...targetForm, parentName: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Target Nilai Minimum (KKM: 50–100)
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={targetForm.targetScore}
                onChange={(e) =>
                  setTargetForm({ ...targetForm, targetScore: Number(e.target.value) || 80 })
                }
                className="w-32 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Catatan Semangat untuk Anak
              </label>
              <textarea
                rows={3}
                maxLength={200}
                value={targetForm.encouragementNote}
                onChange={(e) =>
                  setTargetForm({ ...targetForm, encouragementNote: e.target.value })
                }
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={targetForm.enforceSchedule}
                onChange={(e) =>
                  setTargetForm({ ...targetForm, enforceSchedule: e.target.checked })
                }
              />
              Aktifkan penguncian jadwal sesuai kalender ujian (WIB)
            </label>

            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingConfig ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </form>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-[#0284C7]" />
                  <span>PIN Login &amp; Reset Akses ({activeStudent.name})</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Atur atau reset PIN 4–6 digit anak/siswa, atau buat tautan masuk instan jika anak lupa PIN / terlanjur logout tanpa PIN.
                </p>
              </div>
              <span
                className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  activeStudent.hasRecoveryPin
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {activeStudent.hasRecoveryPin ? 'PIN Aktif' : 'Belum Diatur'}
              </span>
            </div>

            {pinNotice && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  pinNotice.isError
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {pinNotice.text}
              </div>
            )}

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#334155]">
                {activeStudent.hasRecoveryPin
                  ? 'Ganti / Reset dengan PIN Baru (4–6 digit angka)'
                  : 'Atur PIN Login Baru untuk Anak (4–6 digit angka)'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Contoh: 1234"
                  className="w-40 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono tracking-widest text-[#0F172A]"
                />
                <button
                  type="button"
                  disabled={savingPin || pinInput.trim().length < 4}
                  onClick={() => void handleSaveRecoveryPin(pinInput, { mode: 'set' })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {savingPin ? 'Menyimpan...' : 'Atur PIN Baru'}
                </button>
                <button
                  type="button"
                  disabled={savingPin}
                  onClick={() => void handleSaveRecoveryPin('', { mode: 'clear' })}
                  title="Kosongkan PIN lama & buat tautan masuk baru agar anak membuat PIN ulang"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset PIN
                </button>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#475569]">
                  <span className="font-semibold text-[#0F172A]">Pemulihan Tanpa PIN:</span> Buat tautan sekali klik agar anak bisa langsung masuk kembali ke akunnya.
                </div>
                <button
                  type="button"
                  disabled={generatingLink}
                  onClick={() => void handleGenerateRecoveryLink(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5 text-[#0284C7]" />
                  {generatingLink ? 'Membuat...' : 'Buat & Salin Tautan Masuk'}
                </button>
              </div>

              {recoveryLink && (
                <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2">
                  <input
                    type="text"
                    readOnly
                    value={recoveryLink}
                    className="flex-1 bg-transparent font-mono text-[11px] text-sky-950 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(recoveryLink);
                      setPinNotice({ text: 'Tautan masuk disalin ke clipboard!' });
                    }}
                    className="inline-flex items-center gap-1 rounded border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    <Copy className="h-3 w-3" />
                    Salin
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showReportModal && (
        <ParentStudentReportModal
          students={data.students}
          results={data.results}
          parentConfig={data.config}
          initialStudentFilter={activeStudent.name}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
