import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Play, TrendingDown, TrendingUp } from 'lucide-react';
import { ALL_SUBJECTS, getSubjectById } from '../data/subjects';
import type { QuizResultRecord, SubjectId } from '../types/quiz';

interface PerformanceChartProps {
  results: QuizResultRecord[];
  targetScore: number;
  onStartQuiz?: (subjectId: SubjectId) => void;
}

type ChartView = 'trend' | 'subject_avg';

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}

function TrendTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-md text-xs space-y-1.5 max-w-[240px]">
      <div className="font-display text-sm font-bold text-slate-900">
        {String(row.sessionTitle || row.label || 'Sesi')}
      </div>
      {typeof row.dateFull === 'string' && row.dateFull && (
        <div className="text-slate-500">{row.dateFull}</div>
      )}
      <div className="space-y-1 pt-1 border-t border-slate-100">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-700 font-semibold truncate">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: entry.color || '#0284C7' }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900">
              {entry.value}/100
            </span>
          </div>
        ))}
      </div>
      {typeof row.correctLabel === 'string' && (
        <div className="text-slate-500 font-mono tabular-nums pt-0.5">
          Benar: {row.correctLabel} · {String(row.studentName || '')}
        </div>
      )}
    </div>
  );
}

function BarTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-md text-xs space-y-1">
      <div className="font-display text-sm font-bold text-slate-900">
        {String(row.subjectTitle || row.shortTitle || '')}
      </div>
      <div className="font-mono tabular-nums text-slate-700">
        Rata-rata: <strong className="text-slate-900">{String(row.avgScore)}/100</strong>
      </div>
      <div className="font-mono tabular-nums text-slate-700">
        Nilai Terbaik: <strong className="text-emerald-700">{String(row.bestScore)}/100</strong>
      </div>
      <div className="text-slate-500 font-mono tabular-nums">
        Total Sesi: {String(row.attempts)}x
      </div>
    </div>
  );
}

export function PerformanceChart({
  results,
  targetScore,
  onStartQuiz,
}: PerformanceChartProps) {
  const [chartView, setChartView] = useState<ChartView>('trend');
  const [selectedSubject, setSelectedSubject] = useState<'all' | SubjectId>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('all');

  const studentNames = useMemo(() => {
    const names = Array.from(new Set(results.map((r) => r.studentName.trim()).filter(Boolean)));
    return names;
  }, [results]);

  const filteredResults = useMemo(() => {
    return [...results]
      .filter((r) => {
        if (selectedSubject !== 'all' && r.subjectId !== selectedSubject) return false;
        if (selectedStudent !== 'all' && r.studentName.trim() !== selectedStudent) return false;
        return true;
      })
      .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
  }, [results, selectedSubject, selectedStudent]);

  const dropdownSubjects = useMemo(() => {
    const scoped =
      selectedStudent === 'all'
        ? results
        : results.filter((r) => r.studentName.trim() === selectedStudent);
    const activeIds = new Set(scoped.map((r) => r.subjectId));
    const matched = ALL_SUBJECTS.filter((s) => activeIds.has(s.id));
    return matched.length > 0 ? matched : ALL_SUBJECTS;
  }, [results, selectedStudent]);

  // Determine which subjects appear in the current slice (max 6 series for readability in multi-subject line chart)
  const activeSubjectConfigs = useMemo(() => {
    const counts = new Map<SubjectId, number>();
    for (const r of filteredResults) {
      if (r.subjectId === 'event-minggu') continue;
      const sid = r.subjectId as SubjectId;
      counts.set(sid, (counts.get(sid) || 0) + 1);
    }
    return ALL_SUBJECTS.filter((s) => counts.has(s.id));
  }, [filteredResults]);

  // Chronological timeline data: each point carries overall score + per-subject score column
  const trendData = useMemo(() => {
    return filteredResults.map((r, idx) => {
      const subj = getSubjectById(r.subjectId);
      const shortDate = new Date(r.completedAt).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
      });
      const fullDate = new Date(r.completedAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

      const point: Record<string, unknown> = {
        label: `#${idx + 1} · ${shortDate}`,
        sessionTitle: subj ? subj.shortTitle : r.subjectTitle,
        dateFull: fullDate,
        score: r.score,
        correctLabel: `${r.correctCount}/${r.totalGraded}`,
        studentName: r.studentName,
      };
      if (subj) {
        point[subj.id] = r.score;
      }
      return point;
    });
  }, [filteredResults]);

  // Subject comparison bar chart data
  const subjectBarData = useMemo(() => {
    const bySubj = new Map<SubjectId, QuizResultRecord[]>();
    for (const r of results) {
      if (r.subjectId === 'event-minggu') continue;
      if (selectedStudent !== 'all' && r.studentName.trim() !== selectedStudent) continue;
      const sid = r.subjectId as SubjectId;
      const arr = bySubj.get(sid) || [];
      arr.push(r);
      bySubj.set(sid, arr);
    }

    return ALL_SUBJECTS.filter((s) => bySubj.has(s.id)).map((s) => {
      const list = bySubj.get(s.id)!;
      const avgScore = Math.round(list.reduce((sum, x) => sum + x.score, 0) / list.length);
      const bestScore = Math.max(...list.map((x) => x.score));
      return {
        subjectId: s.id,
        shortTitle: s.shortTitle,
        subjectTitle: s.title,
        accentHex: s.accentHex,
        avgScore,
        bestScore,
        attempts: list.length,
      };
    });
  }, [results, selectedStudent]);

  // Compute authentic improvement delta from chronological slice
  const trendStats = useMemo(() => {
    if (filteredResults.length === 0) return null;
    const first = filteredResults[0].score;
    const latest = filteredResults[filteredResults.length - 1].score;
    const avg = Math.round(
      filteredResults.reduce((sum, r) => sum + r.score, 0) / filteredResults.length,
    );
    const delta = filteredResults.length >= 2 ? latest - first : 0;
    return { first, latest, avg, delta, count: filteredResults.length };
  }, [filteredResults]);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Grafik Perkembangan Nilai Anak
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau kenaikan nilai anak di tiap mata pelajaran dari waktu ke waktu dibandingkan target belajar ({targetScore}/100).
          </p>
        </div>

        {/* View switcher */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setChartView('trend')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
                chartView === 'trend'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tren Waktu
            </button>
            <button
              type="button"
              onClick={() => setChartView('subject_avg')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
                chartView === 'subject_avg'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Perbandingan Mapel
            </button>
          </div>
        </div>
      </div>

      {/* Filters row */}
      {results.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {chartView === 'trend' && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <span>Mapel:</span>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value as 'all' | SubjectId)}
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                >
                  <option value="all">Semua Mapel ({activeSubjectConfigs.length} aktif)</option>
                  {dropdownSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortTitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {studentNames.length > 1 && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <span>Anak:</span>
                <select
                  value={selectedStudent}
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                >
                  <option value="all">Semua Anak</option>
                  {studentNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {trendStats && (
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
              <span>
                Rata-rata:{' '}
                <strong className="font-mono text-sm tabular-nums text-slate-900">
                  {trendStats.avg}/100
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Terbaru:{' '}
                <strong className="font-mono text-sm tabular-nums text-slate-900">
                  {trendStats.latest}/100
                </strong>
              </span>
              {trendStats.count >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                      trendStats.delta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {trendStats.delta >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    {trendStats.delta >= 0 ? `+${trendStats.delta}` : trendStats.delta} poin
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Chart viewport or Empty State */}
      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 sm:p-12 text-center space-y-3">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-400" />
          <div className="font-display text-lg font-bold text-slate-900">
            Grafik Perkembangan Belum Memiliki Data
          </div>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Ajak anak menyelesaikan minimal 1 sesi quiz di salah satu mata pelajaran. Setelah selesai, grafik nilai antar mapel akan muncul otomatis di sini.
          </p>
          {onStartQuiz && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onStartQuiz(dropdownSubjects[0]?.id || 'matematika')}
                className="min-h-[46px] rounded-xl bg-sky-600 px-5 py-2.5 font-display text-sm font-bold text-white inline-flex items-center gap-2 hover:bg-sky-700 transition"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Mulai Quiz Pertama</span>
              </button>
            </div>
          )}
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-sm font-semibold text-slate-600">
            Belum ada data pengerjaan untuk filter mata pelajaran ini.
          </p>
        </div>
      ) : chartView === 'trend' ? (
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 12, right: 16, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<TrendTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <ReferenceLine
                y={targetScore}
                stroke="#059669"
                strokeDasharray="5 5"
                label={{
                  value: `Target ${targetScore}`,
                  position: 'insideTopRight',
                  fill: '#047857',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
              {/* Overall progression trajectory */}
              <Line
                type="monotone"
                dataKey="score"
                name="Garis Tren Keseluruhan"
                stroke="#0F172A"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#0F172A', strokeWidth: 2, stroke: '#FFFFFF' }}
                activeDot={{ r: 6 }}
              />
              {/* Individual subject lines when multiple or filtered */}
              {selectedSubject === 'all' &&
                activeSubjectConfigs.slice(0, 6).map((subj) => (
                  <Line
                    key={subj.id}
                    type="monotone"
                    dataKey={subj.id}
                    name={subj.shortTitle}
                    stroke={subj.accentHex}
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 5, fill: subj.accentHex, stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectBarData} margin={{ top: 12, right: 16, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="shortTitle"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<BarTooltip />} />
              <ReferenceLine
                y={targetScore}
                stroke="#059669"
                strokeDasharray="5 5"
                label={{
                  value: `Target ${targetScore}`,
                  position: 'insideTopRight',
                  fill: '#047857',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
              <Bar dataKey="avgScore" name="Nilai Rata-Rata" radius={[10, 10, 0, 0]} maxBarSize={52}>
                {subjectBarData.map((entry) => (
                  <Cell key={entry.subjectId} fill={entry.accentHex} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
