import { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  FileJson,
  Layers,
  Plus,
  Save,
  Settings,
  Sliders,
  Trash2,
} from 'lucide-react';
import { SUBJECTS } from '../data/subjects';
import { ACADEMIC_GRADES, SUKMA_WORLD_ZONES } from '../data/worldConfig';
import type {
  CmsCustomChapter,
  CmsCustomQuestion,
  CmsExamScheduleItem,
  CmsStore,
  ExamMode,
  WorldZoneId,
} from '../types/platform';
import { apiFetch } from '../utils/apiBase';
import { readStoredPortalSession } from '../utils/portalAuth';
import { sfx } from '../utils/sound';

interface ContentStudioModalProps {
  cmsStore: CmsStore;
  onCmsUpdated: (next: CmsStore) => void;
}

type StudioTab = 'subjects' | 'chapters' | 'questions' | 'exams' | 'settings';

export function ContentStudioModal({ cmsStore, onCmsUpdated }: ContentStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('questions');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  // Chapter draft form
  const [chapGrade, setChapGrade] = useState('sd-4');
  const [chapSubject, setChapSubject] = useState('matematika');
  const [chapTitle, setChapTitle] = useState('');
  const [chapSummary, setChapSummary] = useState('');
  const [chapExampleQ, setChapExampleQ] = useState('');
  const [chapExampleAns, setChapExampleAns] = useState('');

  // Question draft form
  const [qGrade, setQGrade] = useState('sd-4');
  const [qSubject, setQSubject] = useState('matematika');
  const [qTopic, setQTopic] = useState('');
  const [qType, setQType] = useState<'pilihan_ganda' | 'benar_salah' | 'isian'>('pilihan_ganda');
  const [qPrompt, setQPrompt] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [qCorrectOpt, setQCorrectOpt] = useState('A');
  const [qCorrectBool, setQCorrectBool] = useState(true);
  const [qAcceptedAns, setQAcceptedAns] = useState('');
  const [qHint, setQHint] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [previewQuestionId, setPreviewQuestionId] = useState<string | null>(null);

  // Exam schedule form
  const [exTitle, setExTitle] = useState('');
  const [exGrade, setExGrade] = useState('sd-4');
  const [exSubject, setExSubject] = useState('matematika');
  const [exDate, setExDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [exMode, setExMode] = useState<ExamMode>('exam');
  const [exMinutes, setExMinutes] = useState(30);
  const [exQuestionCount, setExQuestionCount] = useState(20);
  const [exShowExplanationAfter, setExShowExplanationAfter] = useState(true);

  // Game settings form
  const [academicYear, setAcademicYear] = useState(cmsStore.gameSettings.academicYear);
  const [sundayEnabled, setSundayEnabled] = useState(cmsStore.gameSettings.sundayEventEnabled);
  const [sundayMinBadges, setSundayMinBadges] = useState(cmsStore.gameSettings.sundayMinBadges);
  const [sundayMaxCoins, setSundayMaxCoins] = useState(cmsStore.gameSettings.sundayMaxCoins);
  const [dailyQuestMultiplier, setDailyQuestMultiplier] = useState(
    cmsStore.gameSettings.dailyQuestBonusMultiplier || 1,
  );

  const persistCms = async (next: CmsStore, successMessage: string) => {
    setSaving(true);
    setNotice(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const portalSession = readStoredPortalSession();
      if (portalSession?.token) {
        headers.Authorization = `Bearer ${portalSession.token}`;
      }
      const res = await apiFetch('/api/cms/save', {
        method: 'POST',
        headers,
        body: JSON.stringify(next),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ text: json?.error || 'Gagal menyimpan perubahan Studio Konten.', isError: true });
      } else if (json.cms) {
        onCmsUpdated(json.cms);
        setNotice({ text: successMessage });
      }
    } catch {
      setNotice({ text: 'Koneksi bermasalah saat menyimpan CMS.', isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapTitle.trim() || !chapSummary.trim()) return;
    const item: CmsCustomChapter = {
      id: `chap-${Date.now()}`,
      gradeId: chapGrade,
      subjectId: chapSubject,
      title: chapTitle.trim(),
      summary: chapSummary.trim(),
      keyPoints: [chapSummary.trim()],
      exampleQuestion: chapExampleQ.trim() || `Latihan materi ${chapTitle.trim()}`,
      exampleSteps: [chapSummary.trim()],
      exampleAnswer: chapExampleAns.trim() || 'Sesuai pembahasan guru.',
      status: 'published',
    };
    await persistCms(
      { ...cmsStore, chapters: [item, ...cmsStore.chapters] },
      'Bab & materi PintarVerse Academy berhasil ditambahkan!',
    );
    setChapTitle('');
    setChapSummary('');
    setChapExampleQ('');
    setChapExampleAns('');
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim()) return;
    const item: CmsCustomQuestion = {
      id: `cmsq-${Date.now()}`,
      gradeId: qGrade,
      subjectId: qSubject,
      topic: qTopic.trim() || 'Materi Tambahan Guru',
      type: qType,
      prompt: qPrompt.trim(),
      options:
        qType === 'pilihan_ganda'
          ? [
              { id: 'A', text: optA.trim() || 'Pilihan A' },
              { id: 'B', text: optB.trim() || 'Pilihan B' },
              { id: 'C', text: optC.trim() || 'Pilihan C' },
              { id: 'D', text: optD.trim() || 'Pilihan D' },
            ]
          : undefined,
      correctOptionId: qType === 'pilihan_ganda' ? qCorrectOpt : undefined,
      correctBoolean: qType === 'benar_salah' ? qCorrectBool : undefined,
      acceptedAnswers:
        qType === 'isian'
          ? qAcceptedAns
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      hint: qHint.trim() || 'Baca soal pelan-pelan dan teliti.',
      explanation: qExplanation.trim() || 'Disusun melalui PintarVerse Content Studio.',
      status: 'published',
    };
    await persistCms(
      { ...cmsStore, questions: [item, ...cmsStore.questions] },
      'Soal baru berhasil disimpan & langsung siap dipakai di Quiz Arena!',
    );
    setQTopic('');
    setQPrompt('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setQAcceptedAns('');
    setQHint('');
    setQExplanation('');
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exTitle.trim()) return;
    const item: CmsExamScheduleItem = {
      id: `exam-${Date.now()}`,
      title: exTitle.trim(),
      gradeId: exGrade,
      subjectId: exSubject,
      examDate: exDate,
      mode: exMode,
      durationMinutes: Math.max(5, Math.min(180, Number(exMinutes) || 30)),
      questionCount: Math.max(5, Math.min(60, Number(exQuestionCount) || 20)),
      showExplanationAfter: exShowExplanationAfter,
      status: 'published',
    };
    await persistCms(
      { ...cmsStore, examSchedules: [item, ...cmsStore.examSchedules] },
      'Paket & jadwal simulasi ujian berhasil ditambahkan!',
    );
    setExTitle('');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistCms(
      {
        ...cmsStore,
        gameSettings: {
          ...cmsStore.gameSettings,
          academicYear: academicYear.trim() || '2026/2027',
          sundayEventEnabled: sundayEnabled,
          sundayMinBadges: Math.max(1, Math.min(14, Number(sundayMinBadges) || 6)),
          sundayMaxCoins: Math.max(500, Math.min(20000, Number(sundayMaxCoins) || 5000)),
          dailyQuestBonusMultiplier: Math.max(1, Math.min(3, Number(dailyQuestMultiplier) || 1)),
        },
      },
      'Pengaturan Kurikulum & Event PintarVerse diperbarui!',
    );
  };

  const handleExportCmsJson = () => {
    const blob = new Blob([JSON.stringify(cmsStore, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pintarverse-content-studio-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="content-studio"
      className="rounded-3xl border-2 border-sky-200 bg-white p-5 sm:p-7 shadow-sm space-y-5 scroll-mt-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2787F5] uppercase tracking-wide">
            <Sliders className="h-4 w-4" />
            <span>PINTARVERSE CONTENT STUDIO · CMS MULTI-JENJANG</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Studio Materi, Soal Ujian &amp; Ekonomi Belajar
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Kelola kurikulum SD/SMP/SMA, bab PintarVerse Academy, bank soal tambahan, paket simulasi ujian, dan aturan Event Minggu.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCmsJson}
          className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
        >
          <Download className="h-4 w-4 text-[#2787F5]" />
          <span>Ekspor CMS (.json)</span>
        </button>
      </div>

      {/* Studio Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-2xl">
        {(
          [
            { id: 'questions', label: `Bank Soal (${cmsStore.questions.length})`, icon: Plus },
            { id: 'chapters', label: `Bab Academy (${cmsStore.chapters.length})`, icon: BookOpen },
            { id: 'exams', label: `Paket Ujian (${cmsStore.examSchedules.length})`, icon: CalendarDays },
            { id: 'subjects', label: `Jenjang & Zona (${SUBJECTS.length})`, icon: Layers },
            { id: 'settings', label: 'Aturan Event & XP', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                sfx.playTap();
                setActiveTab(tab.id);
              }}
              className={`min-h-[38px] flex-1 rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition ${
                active
                  ? 'bg-white text-[#1554B8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 ${
            notice.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB: QUESTIONS CRUD + LIVE PREVIEW */}
      {activeTab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddQuestion} className="lg:col-span-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="font-display text-base font-bold text-slate-900">
              Tambah Soal Baru ke Quiz Engine
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={qGrade}
                onChange={(e) => setQGrade(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
              >
                {ACADEMIC_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
              <select
                value={qSubject}
                onChange={(e) => setQSubject(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortTitle}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="Topik Kisi-Kisi..."
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              />
              <select
                value={qType}
                onChange={(e) =>
                  setQType(e.target.value as 'pilihan_ganda' | 'benar_salah' | 'isian')
                }
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
              >
                <option value="pilihan_ganda">Pilihan Ganda</option>
                <option value="benar_salah">Benar / Salah</option>
                <option value="isian">Isian Singkat</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              placeholder="Tulis pertanyaan soal di sini..."
              required
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs sm:text-sm font-semibold"
            />
            {qType === 'pilihan_ganda' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Opsi A" className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
                  <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Opsi B" className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
                  <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Opsi C" className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
                  <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Opsi D" className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>Kunci Benar:</span>
                  {['A', 'B', 'C', 'D'].map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setQCorrectOpt(id)}
                      className={`px-2.5 py-1 rounded-lg border ${
                        qCorrectOpt === id
                          ? 'border-[#2787F5] bg-[#2787F5] text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {qType === 'benar_salah' && (
              <div className="flex items-center gap-2 text-xs font-bold">
                <span>Jawaban Benar:</span>
                <button type="button" onClick={() => setQCorrectBool(true)} className={`px-3 py-1.5 rounded-lg border ${qCorrectBool ? 'bg-emerald-600 text-white' : 'bg-white'}`}>BENAR</button>
                <button type="button" onClick={() => setQCorrectBool(false)} className={`px-3 py-1.5 rounded-lg border ${!qCorrectBool ? 'bg-rose-600 text-white' : 'bg-white'}`}>SALAH</button>
              </div>
            )}
            {qType === 'isian' && (
              <input
                value={qAcceptedAns}
                onChange={(e) => setQAcceptedAns(e.target.value)}
                placeholder="Jawaban benar (pisahkan koma jika lebih dari satu)..."
                className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input value={qHint} onChange={(e) => setQHint(e.target.value)} placeholder="Petunjuk Kak Kiko..." className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
              <input value={qExplanation} onChange={(e) => setQExplanation(e.target.value)} placeholder="Pembahasan singkat..." className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-[#2787F5] px-4 py-2 font-display text-sm font-bold text-white hover:bg-[#1554B8] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan & Publikasikan Soal'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
            <div className="text-xs font-bold text-slate-600">
              Daftar Soal Tambahan Studio ({cmsStore.questions.length})
            </div>
            {cmsStore.questions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Belum ada soal custom yang ditambahkan. Tambahkan soal di formulir kiri agar otomatis masuk ke latihan anak!
              </div>
            ) : (
              cmsStore.questions.map((q) => (
                <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#2787F5]">
                        {q.gradeId.toUpperCase()} · {q.subjectId} · {q.topic}
                      </div>
                      <div className="text-sm font-bold text-slate-900">{q.prompt}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewQuestionId((curr) => (curr === q.id ? null : q.id))
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        title="Pratinjau"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistCms(
                            {
                              ...cmsStore,
                              questions: cmsStore.questions.map((x) =>
                                x.id === q.id
                                  ? { ...x, status: x.status === 'published' ? 'draft' : 'published' }
                                  : x,
                              ),
                            },
                            'Status publikasi soal diperbarui.',
                          )
                        }
                        className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                          q.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {q.status === 'published' ? 'Tayang' : 'Draft'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistCms(
                            { ...cmsStore, questions: cmsStore.questions.filter((x) => x.id !== q.id) },
                            'Soal tambahan dihapus.',
                          )
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {previewQuestionId === q.id && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs space-y-1">
                      <div className="font-bold text-slate-800">Petunjuk: {q.hint}</div>
                      <div className="text-slate-700">Pembahasan: {q.explanation}</div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: CHAPTERS */}
      {activeTab === 'chapters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddChapter} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="font-display text-base font-bold text-slate-900">
              Tambah Modul PintarVerse Academy
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={chapGrade} onChange={(e) => setChapGrade(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold">
                {ACADEMIC_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
              <select value={chapSubject} onChange={(e) => setChapSubject(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold">
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.shortTitle}</option>
                ))}
              </select>
            </div>
            <input value={chapTitle} onChange={(e) => setChapTitle(e.target.value)} placeholder="Judul Bab / Materi..." required className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" />
            <textarea rows={2} value={chapSummary} onChange={(e) => setChapSummary(e.target.value)} placeholder="Ringkasan konsep inti..." required className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs" />
            <input value={chapExampleQ} onChange={(e) => setChapExampleQ(e.target.value)} placeholder="Contoh soal terarah..." className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            <input value={chapExampleAns} onChange={(e) => setChapExampleAns(e.target.value)} placeholder="Jawaban akhir contoh..." className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            <button type="submit" disabled={saving} className="w-full min-h-[42px] rounded-xl bg-[#39C77A] px-4 py-2 font-display text-sm font-bold text-white">
              Tambahkan Bab Academy
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2 max-h-[360px] overflow-y-auto">
            {cmsStore.chapters.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Modul bawaan Kelas 4 SD (14 Mapel) dan pratinjau SD/SMP/SMA sudah aktif. Tambahkan modul tambahan dari kiri bila diperlukan.
              </div>
            ) : (
              cmsStore.chapters.map((ch) => (
                <div key={ch.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#2787F5]">{ch.gradeId.toUpperCase()} · {ch.subjectId}</div>
                    <div className="font-display text-sm font-bold text-slate-900">{ch.title}</div>
                    <p className="text-xs text-slate-600">{ch.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      persistCms(
                        { ...cmsStore, chapters: cmsStore.chapters.filter((x) => x.id !== ch.id) },
                        'Bab Academy dihapus.',
                      )
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: EXAM PACKAGES */}
      {activeTab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddExam} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="font-display text-base font-bold text-slate-900">
              Jadwalkan Paket Simulasi / Ujian
            </div>
            <input value={exTitle} onChange={(e) => setExTitle(e.target.value)} placeholder="Nama Paket Ujian (mis. Try Out ASAS 1)" required className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold" />
            <div className="grid grid-cols-2 gap-2">
              <select value={exGrade} onChange={(e) => setExGrade(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold">
                {ACADEMIC_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
              <select value={exSubject} onChange={(e) => setExSubject(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold">
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.shortTitle}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="date" value={exDate} onChange={(e) => setExDate(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold" />
              <select value={exMode} onChange={(e) => setExMode(e.target.value as ExamMode)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold">
                <option value="exam">Simulasi Ujian</option>
                <option value="challenge">Tantangan Pos</option>
                <option value="practice">Latihan Santai</option>
                <option value="boss">Boss</option>
              </select>
              <input type="number" min={5} max={120} value={exMinutes} onChange={(e) => setExMinutes(Number(e.target.value))} title="Durasi (menit)" className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold" />
            </div>
            <div className="grid grid-cols-2 gap-2 items-center">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span>Maks Soal:</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={exQuestionCount}
                  onChange={(e) => setExQuestionCount(Number(e.target.value))}
                  className="w-20 min-h-[34px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={exShowExplanationAfter}
                  onChange={(e) => setExShowExplanationAfter(e.target.checked)}
                  className="h-4 w-4 accent-[#2787F5]"
                />
                <span>Tampilkan Pembahasan Akhir</span>
              </label>
            </div>
            <button type="submit" disabled={saving} className="w-full min-h-[42px] rounded-xl bg-[#2787F5] px-4 py-2 font-display text-sm font-bold text-white">
              Simpan Jadwal Ujian
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2">
            {cmsStore.examSchedules.map((ex) => (
              <div key={ex.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-700">
                    {ex.examDate} · {ex.mode.toUpperCase()} ({ex.durationMinutes} mnt · {ex.questionCount || 'Semua'} soal)
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900">{ex.title}</div>
                  <div className="text-xs text-slate-600">
                    {ex.gradeId} · {ex.subjectId} ·{' '}
                    {ex.showExplanationAfter === false ? 'Tanpa pembahasan akhir' : 'Pembahasan pasca-ujian aktif'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    persistCms(
                      { ...cmsStore, examSchedules: cmsStore.examSchedules.filter((x) => x.id !== ex.id) },
                      'Jadwal ujian dihapus.',
                    )
                  }
                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {cmsStore.examSchedules.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Belum ada paket ujian tambahan. Jadwal utama 14 mapel aktif otomatis.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: SUBJECTS & WORLD MAPPING */}
      {activeTab === 'subjects' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SUKMA_WORLD_ZONES.map((z) => (
            <div key={z.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-900">{z.title}</span>
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: z.accentHex }}
                />
              </div>
              <p className="text-xs text-slate-600">{z.subtitle}</p>
              <div className="text-[11px] font-bold text-[#1554B8]">
                Mapel: {z.subjectIds.join(', ')}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Tahun Ajaran Aktif</span>
            <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Minimal Badge Mapel Event Minggu</span>
            <input type="number" min={1} max={14} value={sundayMinBadges} onChange={(e) => setSundayMinBadges(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Maksimal Koin Event Minggu</span>
            <input type="number" min={500} max={20000} step={500} value={sundayMaxCoins} onChange={(e) => setSundayMaxCoins(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Pengali Bonus Koin Misi Harian</span>
            <select
              value={dailyQuestMultiplier}
              onChange={(e) => setDailyQuestMultiplier(Number(e.target.value))}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
            >
              <option value={1}>1× (Normal)</option>
              <option value={1.5}>1.5× (Bonus Sedang)</option>
              <option value={2}>2× (Bonus Ganda)</option>
              <option value={3}>3× (Super Event)</option>
            </select>
          </label>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
            <span className="text-xs font-bold text-slate-800">Aktifkan Event Minggu Spesial</span>
            <input type="checkbox" checked={sundayEnabled} onChange={(e) => setSundayEnabled(e.target.checked)} className="h-5 w-5 accent-[#2787F5]" />
          </div>
          <div className="sm:col-span-2 flex items-center justify-end">
            <button type="submit" disabled={saving} className="min-h-[44px] rounded-xl bg-[#2787F5] px-5 py-2 font-display text-sm font-bold text-white inline-flex items-center gap-2">
              <Save className="h-4 w-4" />
              <span>Simpan Pengaturan Studio</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
