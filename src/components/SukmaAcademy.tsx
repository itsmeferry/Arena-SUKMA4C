import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lightbulb,
  Play,
  Sparkles,
} from 'lucide-react';
import { getAcademyChaptersForGrade } from '../data/academyData';
import {
  getSubjectById,
  getSubjectsForGrade,
  isSmpGrade,
} from '../data/subjects';
import {
  ACADEMIC_GRADES,
  EDUCATION_LEVEL_META,
  getGradeById,
} from '../data/worldConfig';
import type { CmsStore, EducationLevelId } from '../types/platform';
import type { SubjectId } from '../types/quiz';
import { sfx } from '../utils/sound';
import { VisualAidDiagram } from './VisualAidDiagram';

interface SukmaAcademyProps {
  activeGradeId: string;
  onChangeGradeId: (gradeId: string) => void;
  initialSubjectId?: SubjectId;
  initialTopicId?: string;
  completedTopicIds: string[];
  isDeveloper?: boolean;
  cmsStore?: CmsStore | null;
  onToggleTopicComplete: (topicId: string) => void;
  onStartSubjectPractice: (subjectId: SubjectId) => void;
  onBackToLobby: () => void;
}

export function SukmaAcademy({
  activeGradeId,
  onChangeGradeId,
  initialSubjectId,
  initialTopicId,
  completedTopicIds,
  isDeveloper = false,
  cmsStore,
  onToggleTopicComplete,
  onStartSubjectPractice,
  onBackToLobby,
}: SukmaAcademyProps) {
  const activeGrade = useMemo(() => getGradeById(activeGradeId), [activeGradeId]);
  const isSmp = isSmpGrade(activeGradeId);
  const gradeSubjects = useMemo(() => getSubjectsForGrade(activeGradeId), [activeGradeId]);

  const [selectedEduLevel, setSelectedEduLevel] = useState<EducationLevelId>(
    activeGrade.educationLevel,
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>(
    initialSubjectId || gradeSubjects[0]?.id || 'matematika',
  );

  useEffect(() => {
    setSelectedEduLevel(activeGrade.educationLevel);
    if (!gradeSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(gradeSubjects[0]?.id || 'matematika');
    }
  }, [activeGrade.educationLevel, gradeSubjects, selectedSubjectId]);

  useEffect(() => {
    if (initialSubjectId) {
      setSelectedSubjectId(initialSubjectId);
    }
  }, [initialSubjectId]);

  const chapters = useMemo(
    () => getAcademyChaptersForGrade(activeGradeId, cmsStore),
    [activeGradeId, cmsStore],
  );

  const visibleChapters = useMemo(() => {
    if (activeGradeId !== 'sd-4' && activeGradeId !== 'smp-8') return chapters;
    const matched = chapters.filter((ch) => ch.subjectId === selectedSubjectId);
    return matched.length > 0 ? matched : chapters;
  }, [chapters, activeGradeId, selectedSubjectId]);

  const [selectedTopicId, setSelectedTopicId] = useState<string>(initialTopicId || '');

  useEffect(() => {
    if (initialTopicId) {
      setSelectedTopicId(initialTopicId);
    }
  }, [initialTopicId]);

  const activeTopic = useMemo(() => {
    const allTopics = visibleChapters.flatMap((c) => c.topics);
    return allTopics.find((t) => t.id === selectedTopicId) || allTopics[0] || null;
  }, [visibleChapters, selectedTopicId]);

  const completedSet = useMemo(() => new Set(completedTopicIds), [completedTopicIds]);
  const totalTopicsInGrade = useMemo(
    () => chapters.reduce((sum, ch) => sum + ch.topics.length, 0),
    [chapters],
  );
  const completedInGradeCount = useMemo(
    () =>
      chapters
        .flatMap((ch) => ch.topics)
        .filter((t) => completedSet.has(t.id)).length,
    [chapters, completedSet],
  );

  const activeSubject =
    getSubjectById(activeTopic?.subjectId || selectedSubjectId) || gradeSubjects[0];

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#263858] pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onBackToLobby();
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Lobby</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1554B8] uppercase tracking-wide">
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                <span>{isSmp ? 'PINTARVERSE SAINS · PUSAT KONSEP IPA' : 'PINTARVERSE · ACADEMY'}</span>
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                Ruang Belajar Konsep &amp; Contoh Soal Terarah
              </h1>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-bold text-emerald-800 shrink-0">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              {completedInGradeCount}/{totalTopicsInGrade} Materi Tuntas
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 space-y-6">
        {/* Subject / Grade Selector Bar */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#2787F5]">
                {activeGrade.label} · Tahun Ajaran {activeGrade.academicYear}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                {isDeveloper ? 'Pilih Jenjang & Modul Belajar' : `Pilih Modul Belajar (${activeGrade.shortLabel})`}
              </h2>
            </div>
            {isDeveloper ? (
              <div className="flex flex-wrap gap-1.5">
                {(['sd', 'smp', 'sma'] as EducationLevelId[]).map((lvl) => {
                  const meta = EDUCATION_LEVEL_META[lvl];
                  const active = selectedEduLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        setSelectedEduLevel(lvl);
                        const firstGrade = ACADEMIC_GRADES.find((g) => g.educationLevel === lvl);
                        if (firstGrade) {
                          onChangeGradeId(lvl === 'sd' ? 'sd-4' : lvl === 'smp' ? 'smp-8' : firstGrade.id);
                        }
                      }}
                      className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? meta.badgeClass
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-800">
                {activeGrade.label}
              </span>
            )}
          </div>

          {isDeveloper && (
            <div className="flex flex-wrap gap-2">
              {ACADEMIC_GRADES.filter((g) => g.educationLevel === selectedEduLevel).map((g) => {
                const isSelected = g.id === activeGradeId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      onChangeGradeId(g.id);
                    }}
                    className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition inline-flex items-center gap-1.5 ${
                      isSelected
                        ? 'border-[#2787F5] bg-sky-50 text-[#1554B8] ring-2 ring-sky-400/25'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{g.label}</span>
                    {g.isLiveFull && (
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        LENGKAP
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {(activeGradeId === 'sd-4' || activeGradeId === 'smp-8') && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              {gradeSubjects.map((subj) => {
                const active = subj.id === selectedSubjectId;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setSelectedSubjectId(subj.id);
                    }}
                    className={`min-h-[34px] rounded-xl px-3 py-1 text-xs font-bold transition ${
                      active
                        ? `${subj.accentBgClass} text-white shadow-xs`
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {subj.shortTitle}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Lesson Workspace: Topic Sidebar + Interactive Lesson Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 px-1">
              <BookOpen className="h-4 w-4 text-[#2787F5]" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Daftar Bab &amp; Materi ({activeGrade.shortLabel})
              </h3>
            </div>

            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {visibleChapters.map((chap) => (
                <div key={chap.id} className="space-y-1.5">
                  <div className="px-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                    {chap.title}
                  </div>
                  {chap.topics.map((topic) => {
                    const isSelected = activeTopic?.id === topic.id;
                    const isDone = completedSet.has(topic.id);
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setSelectedTopicId(topic.id);
                        }}
                        className={`w-full rounded-2xl border p-3 text-left transition flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'border-[#2787F5] bg-sky-50/80 ring-2 ring-sky-400/20'
                            : isDone
                              ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-bold text-slate-500">
                            {topic.chapterCode} · {topic.estimatedMinutes} mnt
                          </div>
                          <div className="font-display text-sm font-bold text-slate-900">
                            {topic.title}
                          </div>
                        </div>
                        {isDone && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </aside>

          {/* Main Interactive Lesson View */}
          <section className="lg:col-span-8">
            {activeTopic ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#2787F5]">
                      <span>{activeSubject.shortTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTopic.chapterCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {activeTopic.estimatedMinutes} menit belajar
                      </span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                      {activeTopic.title}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {activeTopic.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sfx.playVictory();
                      onToggleTopicComplete(activeTopic.id);
                    }}
                    className={`min-h-[44px] rounded-2xl px-4 py-2 text-xs font-bold inline-flex items-center gap-2 shrink-0 transition ${
                      completedSet.has(activeTopic.id)
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'border-2 border-emerald-500 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {completedSet.has(activeTopic.id) ? 'Materi Tuntas ✓' : 'Tandai Materi Tuntas'}
                    </span>
                  </button>
                </div>

                {activeTopic.visualAid && activeTopic.visualAid !== 'none' && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
                    <div className="text-xs font-bold text-sky-800 mb-2">
                      Ilustrasi Visual Konsep:
                    </div>
                    <VisualAidDiagram type={activeTopic.visualAid} />
                  </div>
                )}

                {activeTopic.mediaUrl && /^(https?:\/\/|\/assets\/)/i.test(activeTopic.mediaUrl) && (
                  <figure className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                    <img
                      src={activeTopic.mediaUrl}
                      alt={activeTopic.mediaCaption || activeTopic.title}
                      className="max-h-72 w-full rounded-xl object-contain bg-white border border-slate-100"
                    />
                    {activeTopic.mediaCaption && (
                      <figcaption className="text-xs text-slate-600 text-center">
                        {activeTopic.mediaCaption}
                      </figcaption>
                    )}
                  </figure>
                )}

                {/* Key Takeaways */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/75 p-5 space-y-3">
                  <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                    <Lightbulb className="h-5 w-5 text-amber-500" />
                    <span>Inti Materi yang Wajib Dipahami</span>
                  </div>
                  <ul className="space-y-2 text-sm text-slate-700">
                    {activeTopic.keyPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="mt-1 h-2 w-2 rounded-full bg-[#2787F5] shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Worked Example */}
                <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/50 p-5 space-y-3.5">
                  <div className="flex items-center gap-2 font-display text-base font-bold text-amber-950">
                    <Sparkles className="h-5 w-5 text-amber-600" />
                    <span>Contoh Soal &amp; Langkah Penyelesaian</span>
                  </div>
                  <div className="rounded-xl border border-amber-200/80 bg-white p-4 text-sm font-bold text-slate-900">
                    {activeTopic.workedExample.question}
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-700 pl-1">
                    {activeTopic.workedExample.solutionSteps.map((step, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                  <div className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">
                    Jawaban Akhir: {activeTopic.workedExample.answer}
                  </div>
                </div>

                {/* Practice Launcher */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      onStartSubjectPractice(activeSubject.id);
                    }}
                    className={`flex-1 min-h-[52px] rounded-2xl ${activeSubject.accentBgClass} px-6 py-3 font-display text-base font-bold text-white hover:brightness-105 transition flex items-center justify-center gap-2`}
                  >
                    <Play className="h-5 w-5 fill-white" />
                    <span>Latihan Soal {activeSubject.shortTitle} Sekarang</span>
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                {isSmp
                  ? 'Pilih materi di sebelah kiri untuk mulai belajar konsep OSN IPA SMP.'
                  : 'Pilih materi di sebelah kiri untuk mulai belajar di PintarVerse Academy.'}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
