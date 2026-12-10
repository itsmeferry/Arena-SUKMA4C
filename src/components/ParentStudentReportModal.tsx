import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  Printer,
  TrendingDown,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { getStudentCompletedSubjects, getStudentResults } from '../data/examSchedule';
import { resolveStudentAvatar3d } from '../data/shopCatalog';
import { ALL_SUBJECTS, SUBJECTS, getSubjectById, getSubjectsForGrade, isSmpGrade } from '../data/subjects';
import type { ParentConfig, QuizResultRecord, StudentProfile, SubjectId } from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';

interface ParentStudentReportModalProps {
  students: StudentProfile[];
  results: QuizResultRecord[];
  parentConfig: ParentConfig;
  initialStudentFilter: string;
  onClose: () => void;
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDurationCompact(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins === 0) return `${rem}d`;
  return `${mins}m ${rem}d`;
}

export function ParentStudentReportModal({
  students,
  results,
  parentConfig,
  initialStudentFilter,
  onClose,
}: ParentStudentReportModalProps) {
  const [studentFilter, setStudentFilter] = useState<string>(initialStudentFilter || 'all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [includeHistory, setIncludeHistory] = useState(true);
  const [includeSubjectBreakdown, setIncludeSubjectBreakdown] = useState(true);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);

  useEffect(() => {
    document.body.classList.add('printing-parent-report');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('printing-parent-report');
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const activeStudent: StudentProfile | null = useMemo(() => {
    if (studentFilter === 'all') return null;
    const key = studentFilter.trim().toLowerCase();
    return students.find((s) => s.name.trim().toLowerCase() === key) || null;
  }, [studentFilter, students]);

  const filteredChronological = useMemo(() => {
    const base = activeStudent
      ? getStudentResults(activeStudent.name, activeStudent.id, results)
      : studentFilter === 'all'
        ? results
        : results.filter(
            (r) => r.studentName.trim().toLowerCase() === studentFilter.trim().toLowerCase(),
          );

    return base
      .filter((r) => (subjectFilter === 'all' ? true : r.subjectId === subjectFilter))
      .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
  }, [activeStudent, results, studentFilter, subjectFilter]);

  const isSmpStudent = useMemo(() => {
    if (activeStudent) return isSmpGrade(activeStudent.gradeId);
    return (
      filteredChronological.length > 0 &&
      filteredChronological.every((r) => String(r.subjectId || '').startsWith('smp8-'))
    );
  }, [activeStudent, filteredChronological]);

  const gradeSubjects = useMemo(() => {
    if (activeStudent) return getSubjectsForGrade(activeStudent.gradeId);
    const activeIds = new Set(results.map((r) => r.subjectId));
    const matched = ALL_SUBJECTS.filter((s) => activeIds.has(s.id));
    return matched.length > 0 ? matched : SUBJECTS;
  }, [activeStudent, results]);

  useEffect(() => {
    if (subjectFilter !== 'all' && !gradeSubjects.some((s) => s.id === subjectFilter)) {
      setSubjectFilter('all');
    }
  }, [gradeSubjects, subjectFilter]);

  const filteredNewestFirst = useMemo(
    () => [...filteredChronological].reverse(),
    [filteredChronological],
  );

  const reportStats = useMemo(() => {
    const totalSessions = filteredChronological.length;
    const avgScore =
      totalSessions > 0
        ? Math.round(filteredChronological.reduce((sum, r) => sum + r.score, 0) / totalSessions)
        : 0;
    const bestScore =
      totalSessions > 0 ? Math.max(...filteredChronological.map((r) => r.score)) : 0;
    const passedSessions = filteredChronological.filter(
      (r) => r.score >= parentConfig.targetScore,
    ).length;
    const passRate = totalSessions > 0 ? Math.round((passedSessions / totalSessions) * 100) : 0;

    const trendDelta =
      filteredChronological.length >= 2
        ? filteredChronological[filteredChronological.length - 1].score -
          filteredChronological[0].score
        : 0;

    const totalDurationSec = filteredChronological.reduce(
      (sum, r) => sum + (r.durationSeconds || 0),
      0,
    );

    const fairXp = activeStudent
      ? computeFairSubjectXpSummary(getStudentResults(activeStudent.name, activeStudent.id, results))
          .totalFairXp
      : (() => {
          const byStu = new Map<string, QuizResultRecord[]>();
          for (const r of filteredChronological) {
            const k = r.studentName.trim().toLowerCase();
            const arr = byStu.get(k);
            if (arr) arr.push(r);
            else byStu.set(k, [r]);
          }
          let sum = 0;
          byStu.forEach((arr) => {
            sum += computeFairSubjectXpSummary(arr).totalFairXp;
          });
          return sum;
        })();

    const levelMeta = activeStudent ? getLevelInfo(fairXp, activeStudent.gradeId) : null;
    const badges = evaluateAchievements(
      activeStudent
        ? getStudentResults(activeStudent.name, activeStudent.id, results)
        : filteredChronological,
      parentConfig.targetScore,
      activeStudent,
    );
    const earnedBadges = badges.filter((b) => b.earned).length;
    const completedSubjectsCount = activeStudent
      ? getStudentCompletedSubjects(activeStudent.name, activeStudent.id, results).size
      : new Set(filteredChronological.map((r) => r.subjectId)).size;

    const perSubject = gradeSubjects.map((subj) => {
      const list = filteredChronological.filter((r) => r.subjectId === subj.id);
      if (list.length === 0) {
        return {
          subject: subj,
          attempts: 0,
          avgScore: 0,
          bestScore: 0,
          latestScore: 0,
          fairXp: 0,
          metTarget: false,
        };
      }
      const avg = Math.round(list.reduce((s, x) => s + x.score, 0) / list.length);
      const best = Math.max(...list.map((x) => x.score));
      const latest = list[list.length - 1].score;
      const subjXp = computeFairSubjectXpSummary(list).totalFairXp;
      return {
        subject: subj,
        attempts: list.length,
        avgScore: avg,
        bestScore: best,
        latestScore: latest,
        fairXp: subjXp,
        metTarget: best >= parentConfig.targetScore,
      };
    });

    const strongMap = new Map<string, number>();
    const weakMap = new Map<string, number>();
    for (const r of filteredChronological) {
      for (const topic of r.strongTopics || []) {
        const key = `${r.subjectTitle}: ${topic}`;
        strongMap.set(key, (strongMap.get(key) || 0) + 1);
      }
      for (const topic of r.weakTopics || []) {
        const key = `${r.subjectTitle}: ${topic}`;
        weakMap.set(key, (weakMap.get(key) || 0) + 1);
      }
    }

    const topStrong = [...strongMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const topWeak = [...weakMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

    return {
      totalSessions,
      avgScore,
      bestScore,
      passedSessions,
      passRate,
      trendDelta,
      totalDurationSec,
      fairXp,
      levelMeta,
      earnedBadges,
      totalBadges: badges.length,
      completedSubjectsCount,
      perSubject,
      topStrong,
      topWeak,
    };
  }, [activeStudent, filteredChronological, gradeSubjects, parentConfig.targetScore, results]);

  // SVG Trend Chart Geometry (print-safe, deterministic coordinates)
  const svgTrend = useMemo(() => {
    const W = 720;
    const H = 210;
    const padL = 42;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pointsSlice = filteredChronological.slice(-24);
    const n = pointsSlice.length;

    const coords = pointsSlice.map((item, idx) => {
      const x = n === 1 ? padL + plotW / 2 : padL + (idx / Math.max(1, n - 1)) * plotW;
      const y = padT + (1 - Math.max(0, Math.min(100, item.score)) / 100) * plotH;
      const subj = getSubjectById(item.subjectId);
      return {
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        score: item.score,
        label: subj?.shortTitle || item.subjectTitle,
        dateShort: new Date(item.completedAt).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        }),
        passed: item.score >= parentConfig.targetScore,
      };
    });

    const targetY = Number(
      (padT + (1 - Math.max(0, Math.min(100, parentConfig.targetScore)) / 100) * plotH).toFixed(1),
    );
    const polyline = coords.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPath =
      coords.length >= 2
        ? `M ${coords[0].x},${padT + plotH} L ${coords.map((p) => `${p.x},${p.y}`).join(' L ')} L ${coords[coords.length - 1].x},${padT + plotH} Z`
        : '';

    return { W, H, padL, padR, padT, padB, plotW, plotH, targetY, coords, polyline, areaPath };
  }, [filteredChronological, parentConfig.targetScore]);

  const generatedDateText = useMemo(
    () =>
      new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    [],
  );

  const reportSubjectLabel = useMemo(() => {
    if (subjectFilter === 'all') {
      return isSmpStudent
        ? `Semua Modul Sains (${gradeSubjects.length} Modul)`
        : `Semua Mata Pelajaran (${gradeSubjects.length} Mapel)`;
    }
    return getSubjectById(subjectFilter)?.title || subjectFilter;
  }, [gradeSubjects.length, isSmpStudent, subjectFilter]);

  const reportSubjectAttempted = useMemo(
    () => reportStats.perSubject.filter((row) => row.attempts > 0),
    [reportStats.perSubject],
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtmlReport = () => {
    const titleName = activeStudent ? activeStudent.name : 'Rekap Semua Siswa';
    const trendSvgMarkup =
      svgTrend.coords.length > 0
        ? `<svg viewBox="0 0 ${svgTrend.W} ${svgTrend.H}" style="width:100%;height:auto;display:block;font-family:sans-serif">
            ${[0, 25, 50, 75, 100]
              .map((val) => {
                const y = Number(
                  (svgTrend.padT + (1 - val / 100) * svgTrend.plotH).toFixed(1),
                );
                return `<line x1="${svgTrend.padL}" y1="${y}" x2="${svgTrend.W - svgTrend.padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="4 4" />
                        <text x="${svgTrend.padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">${val}</text>`;
              })
              .join('')}
            <line x1="${svgTrend.padL}" y1="${svgTrend.targetY}" x2="${svgTrend.W - svgTrend.padR}" y2="${svgTrend.targetY}" stroke="#059669" stroke-width="1.5" stroke-dasharray="6 4" />
            <text x="${svgTrend.W - svgTrend.padR}" y="${svgTrend.targetY - 5}" text-anchor="end" font-size="10" font-weight="700" fill="#047857">KKM ${parentConfig.targetScore}</text>
            ${svgTrend.areaPath ? `<path d="${svgTrend.areaPath}" fill="rgba(2,132,199,0.09)" />` : ''}
            ${svgTrend.coords.length >= 2 ? `<polyline fill="none" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${svgTrend.polyline}" />` : ''}
            ${svgTrend.coords
              .map(
                (pt, idx) =>
                  `<circle cx="${pt.x}" cy="${pt.y}" r="4.5" fill="${pt.passed ? '#059669' : '#d97706'}" stroke="#ffffff" stroke-width="1.5" />
                   ${idx === 0 || idx === svgTrend.coords.length - 1 || idx % Math.max(1, Math.floor(svgTrend.coords.length / 6)) === 0 ? `<text x="${pt.x}" y="${svgTrend.H - 10}" text-anchor="middle" font-size="9" fill="#64748b">${escapeHtml(pt.dateShort)}</text>` : ''}`,
              )
              .join('')}
          </svg>`
        : '<p style="color:#64748b;font-size:13px">Belum ada sesi quiz pada filter ini.</p>';

    const subjectRowsHtml = reportStats.perSubject
      .filter((r) => subjectFilter === 'all' || r.subject.id === subjectFilter)
      .map(
        (row) => `
          <tr>
            <td><strong>${escapeHtml(row.subject.title)}</strong></td>
            <td class="num">${row.attempts}x</td>
            <td class="num">${row.attempts > 0 ? `${row.avgScore}/100` : '—'}</td>
            <td class="num"><strong>${row.attempts > 0 ? `${row.bestScore}/100` : '—'}</strong></td>
            <td class="num">${row.attempts > 0 ? `+${row.fairXp} XP` : '—'}</td>
            <td>${
              row.attempts === 0
                ? '<span class="muted">Belum Dikerjakan</span>'
                : row.metTarget
                  ? '<span class="ok">Memenuhi KKM</span>'
                  : '<span class="warn">Perlu Penguatan</span>'
            }</td>
          </tr>
        `,
      )
      .join('');

    const historyRowsHtml = filteredNewestFirst
      .map((item) => {
        const dt = new Date(item.completedAt).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
        const met = item.score >= parentConfig.targetScore;
        return `
          <tr>
            <td>${escapeHtml(dt)}</td>
            ${activeStudent ? '' : `<td><strong>${escapeHtml(item.studentName)}</strong></td>`}
            <td>${escapeHtml(item.subjectTitle)}</td>
            <td>${escapeHtml(item.levelTitle || (item.mode === 'lengkap' ? 'Paket Komplit' : 'Misi Inti'))}</td>
            <td class="num">${item.correctCount}/${item.totalGraded}</td>
            <td class="num"><strong>${item.score}/100</strong></td>
            <td class="num">+${item.xpEarned}</td>
            <td class="num">${escapeHtml(formatDurationCompact(item.durationSeconds))}</td>
            <td>${met ? '<span class="ok">Tercapai</span>' : '<span class="warn">Ulang</span>'}</td>
          </tr>
        `;
      })
      .join('');

    const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>Rapor Belajar ${escapeHtml(titleName)} - PintarVerse</title>
<style>
  @page { size: A4 portrait; margin: 12mm 14mm; }
  body { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; line-height: 1.5; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; padding: 28px 32px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; gap: 16px; }
  .kicker { font-size: 11px; font-weight: 700; color: #0284c7; letter-spacing: .02em; }
  h1 { font-size: 22px; margin: 4px 0 2px; }
  .meta { font-size: 12px; color: #475569; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; }
  .kpi .lbl { font-size: 11px; color: #64748b; }
  .kpi .val { font-family: ui-monospace, monospace; font-size: 20px; font-weight: 700; margin-top: 2px; }
  h2 { font-size: 15px; margin: 22px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; color: #334155; }
  td.num, th.num { text-align: right; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
  .ok { color: #047857; font-weight: 700; }
  .warn { color: #b45309; font-weight: 700; }
  .muted { color: #64748b; }
  .diag { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
  .box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; font-size: 12px; }
  .sign { display: flex; justify-content: space-between; margin-top: 28px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #475569; }
  .print-btn { display: inline-block; margin-bottom: 16px; padding: 8px 14px; background: #0f172a; color: #fff; border: none; border-radius: 8px; font-weight: 700; cursor: pointer; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; } .print-btn { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <div class="head">
      <div>
        <div class="kicker">PINTARVERSE · DUNIA BELAJAR, ARENA JUARA · RAPOR PERKEMBANGAN BELAJAR</div>
        <h1>Laporan Progres: ${escapeHtml(titleName)}</h1>
        <div class="meta">Cakupan: ${escapeHtml(reportSubjectLabel)} · Dicetak: ${escapeHtml(generatedDateText)} · Target KKM: ${parentConfig.targetScore}/100</div>
        ${
          activeStudent && reportStats.levelMeta
            ? `<div class="meta" style="margin-top:4px;"><strong>Lv.${reportStats.levelMeta.level} (${escapeHtml(reportStats.levelMeta.title)})</strong> · ${reportStats.fairXp} XP Adil · ${activeStudent.coins} Koin · ${reportStats.completedSubjectsCount}/${gradeSubjects.length} ${isSmpStudent ? 'Modul' : 'Mapel'} · ${reportStats.earnedBadges}/${reportStats.totalBadges} Medali</div>`
            : ''
        }
      </div>
      <div class="meta" style="text-align:right;">
        <div><strong>${escapeHtml(parentConfig.parentName)}</strong></div>
        <div>${isSmpStudent ? 'PintarVerse Olimpiade Sains SMP' : escapeHtml(activeStudent?.schoolName || 'PintarVerse · Dunia Belajar, Arena Juara')}</div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="lbl">Rata-Rata Nilai</div><div class="val">${reportStats.totalSessions > 0 ? `${reportStats.avgScore}/100` : '—'}</div></div>
      <div class="kpi"><div class="lbl">Nilai Tertinggi</div><div class="val">${reportStats.totalSessions > 0 ? `${reportStats.bestScore}/100` : '—'}</div></div>
      <div class="kpi"><div class="lbl">Total Sesi & Durasi</div><div class="val">${reportStats.totalSessions}x · ${escapeHtml(formatDurationCompact(reportStats.totalDurationSec))}</div></div>
      <div class="kpi"><div class="lbl">Tren &amp; Rasio KKM</div><div class="val">${reportStats.trendDelta >= 0 ? `+${reportStats.trendDelta}` : reportStats.trendDelta} pts (${reportStats.passRate}%)</div></div>
    </div>

    <h2>Grafik Tren Nilai Kronologis</h2>
    <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">${trendSvgMarkup}</div>

    ${
      includeSubjectBreakdown
        ? `<h2>Rekap Performa per Mata Pelajaran</h2>
           <table><thead><tr><th>Mata Pelajaran</th><th class="num">Sesi</th><th class="num">Rata-Rata</th><th class="num">Terbaik</th><th class="num">XP Adil</th><th>Status KKM</th></tr></thead><tbody>${subjectRowsHtml}</tbody></table>`
        : ''
    }

    ${
      includeDiagnostics
        ? `<h2>Diagnosa Materi Kisi-Kisi</h2>
           <div class="diag">
             <div class="box"><strong>Sudah Dikuasai</strong><ul>${reportStats.topStrong.map(([k, v]) => `<li>${escapeHtml(k)} (${v}x)</li>`).join('') || '<li>Belum tercatat</li>'}</ul></div>
             <div class="box"><strong>Perlu Pendampingan</strong><ul>${reportStats.topWeak.map(([k, v]) => `<li>${escapeHtml(k)} (${v}x)</li>`).join('') || '<li>Semua topik terjawab baik</li>'}</ul></div>
           </div>`
        : ''
    }

    ${
      includeHistory
        ? `<h2>Riwayat Pengerjaan Quiz (${filteredNewestFirst.length} Sesi)</h2>
           <table><thead><tr><th>Tanggal</th>${activeStudent ? '' : '<th>Siswa</th>'}<th>Mata Pelajaran</th><th>Mode / Pos</th><th class="num">Benar</th><th class="num">Nilai</th><th class="num">XP</th><th class="num">Durasi</th><th>Status</th></tr></thead><tbody>${historyRowsHtml || '<tr><td colspan="9">Belum ada riwayat quiz.</td></tr>'}</tbody></table>`
        : ''
    }

    <div class="sign">
      <div><strong>Catatan Penyemangat:</strong> "${escapeHtml(parentConfig.encouragementNote || 'Terus semangat belajar!')}"</div>
      <div style="text-align:right;">Mengetahui Orang Tua / Wali<br/><br/><br/>( ${escapeHtml(parentConfig.parentName)} )</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = (activeStudent ? activeStudent.name : 'semua-siswa')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = `rapor-${safeSlug || 'siswa'}-${new Date().toISOString().slice(0, 10)}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPngSummaryCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 840;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 840, 540);
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(0.55, '#1554B8');
    bg.addColorStop(1, '#0284C7');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 840, 540);

    // Outer white card
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(24, 24, 792, 492, 24);
    ctx.fill();

    // Header band
    ctx.fillStyle = isSmpStudent ? '#0F172A' : '#1554B8';
    ctx.beginPath();
    ctx.roundRect(40, 40, 760, 88, 16);
    ctx.fill();

    ctx.fillStyle = '#FFE26A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(
      isSmpStudent ? 'KARTU RAPOR PINTARVERSE SAINS' : 'KARTU RAPOR PINTARVERSE',
      62,
      78,
    );
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(
      `${activeStudent ? activeStudent.name : `Semua Siswa (${students.length})`} · ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`,
      62,
      106,
    );

    // KPI boxes
    const kpis = [
      { label: 'Rata-rata Nilai', val: `${reportStats.avgScore}/100`, color: '#0F172A' },
      { label: 'Skor Terbaik', val: `${reportStats.bestScore}/100`, color: '#059669' },
      { label: 'Total Sesi', val: `${reportStats.totalSessions}x`, color: '#0284C7' },
      {
        label: 'Level & XP',
        val: reportStats.levelMeta
          ? `Lv.${reportStats.levelMeta.level} (${reportStats.fairXp} XP)`
          : `${reportStats.fairXp} XP`,
        color: '#7C3AED',
      },
    ];
    kpis.forEach((k, idx) => {
      const x = 40 + idx * 194;
      const y = 148;
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, 178, 92, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(k.label, x + 14, y + 30);

      ctx.fillStyle = k.color;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(k.val, x + 14, y + 66);
    });

    // Strengths & Focus Areas
    ctx.fillStyle = '#F0FDF4';
    ctx.strokeStyle = '#BBF7D0';
    ctx.beginPath();
    ctx.roundRect(40, 260, 370, 140, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#065F46';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Kekuatan Utama', 58, 290);
    ctx.fillStyle = '#1E293B';
    ctx.font = '500 13px sans-serif';
    if (reportStats.topStrong.length === 0) {
      ctx.fillText('Belum ada data topik kuat tercatat.', 58, 320);
    } else {
      reportStats.topStrong.slice(0, 3).forEach(([t, c], i) => {
        ctx.fillText(`• ${t.slice(0, 34)} (${c}x)`, 58, 318 + i * 24);
      });
    }

    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#FDE68A';
    ctx.beginPath();
    ctx.roundRect(430, 260, 370, 140, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Fokus Penguatan', 448, 290);
    ctx.fillStyle = '#1E293B';
    ctx.font = '500 13px sans-serif';
    if (reportStats.topWeak.length === 0) {
      ctx.fillText('Semua topik sudah dikuasai dengan baik!', 448, 320);
    } else {
      reportStats.topWeak.slice(0, 3).forEach(([t, c], i) => {
        ctx.fillText(`• ${t.slice(0, 34)} (${c}x)`, 448, 318 + i * 24);
      });
    }

    // Footer encouragement
    ctx.fillStyle = '#EFF6FF';
    ctx.beginPath();
    ctx.roundRect(40, 418, 760, 74, 14);
    ctx.fill();
    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`Catatan ${parentConfig.parentName} (Target KKM ${parentConfig.targetScore}/100):`, 58, 446);
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(
      `“${(parentConfig.encouragementNote || 'Terus semangat belajar setiap hari!').slice(0, 90)}”`,
      58,
      472,
    );

    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    const safeSlug = (activeStudent ? activeStudent.name : 'semua-siswa')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = pngUrl;
    link.download = `kartu-rapor-${safeSlug || 'siswa'}-${new Date().toISOString().slice(0, 10)}.png`;
    link.click();
  };

  return (
    <div
      id="parent-report-modal-shell"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-report-modal-title"
    >
      {/* Top Floating Print/Export Toolbar (hidden when printing) */}
      <div className="mx-auto mb-4 flex max-w-[860px] flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="parent-report-modal-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Pratinjau Laporan &amp; Rapor PDF Siswa
              </h2>
              <p className="text-xs text-slate-600">
                Pilih siswa, atur cakupan bagian, lalu cetak / simpan sebagai PDF A4 atau unduh HTML siap cetak.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau laporan"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span>Siswa:</span>
              <select
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="all">Semua Anak ({students.length})</option>
                {students.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span>{isSmpStudent ? 'Modul:' : 'Mapel:'}</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value as 'all' | SubjectId)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="all">
                  {isSmpStudent ? `Semua Modul (${gradeSubjects.length})` : `Semua Mapel (${gradeSubjects.length})`}
                </option>
                {gradeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortTitle}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPngSummaryCard}
              className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ImageIcon className="h-4 w-4 text-emerald-600" />
              <span>Unduh Kartu Rapor (PNG)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHtmlReport}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-sky-600" />
              <span>Unduh Rapor (.html)</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-1.5 font-display text-xs sm:text-sm font-bold text-white hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSubjectBreakdown}
              onChange={(e) => setIncludeSubjectBreakdown(e.target.checked)}
              className="h-4 w-4 accent-sky-600"
            />
            <span>Tabel Rekap Mapel</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDiagnostics}
              onChange={(e) => setIncludeDiagnostics(e.target.checked)}
              className="h-4 w-4 accent-sky-600"
            />
            <span>Diagnosa Materi Kisi-Kisi</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
              className="h-4 w-4 accent-sky-600"
            />
            <span>Riwayat Lengkap Quiz ({filteredNewestFirst.length})</span>
          </label>
        </div>
      </div>

      {/* A4 Printable Sheet */}
      <article
        id="parent-report-print-root"
        className="mx-auto max-w-[860px] rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 text-slate-900 shadow-xl space-y-6"
      >
        {/* Report Kop / Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-5 report-avoid-break">
          <div className="flex items-start gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Logo PintarVerse"
              className="h-14 w-14 rounded-2xl border border-slate-200 object-cover shrink-0"
            />
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-sky-700">
                PINTARVERSE · DUNIA BELAJAR, ARENA JUARA · Rapor Perkembangan Belajar
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                {activeStudent ? `Laporan Belajar: ${activeStudent.name}` : 'Rekap Laporan Belajar Siswa'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                <span>Cakupan: {reportSubjectLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Target KKM: {parentConfig.targetScore}/100</span>
                <span aria-hidden="true">·</span>
                <span>Tanggal Cetak: {generatedDateText}</span>
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-600 shrink-0">
            <div className="font-bold text-slate-900">{parentConfig.parentName}</div>
            <div>{isSmpStudent ? 'PintarVerse Olimpiade Sains SMP' : (activeStudent?.schoolName || 'PintarVerse · Dunia Belajar, Arena Juara')}</div>
          </div>
        </header>

        {/* Single Student Profile Snapshot */}
        {activeStudent && reportStats.levelMeta && (
          <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 report-avoid-break">
            <div className="flex items-center gap-3.5 min-w-0">
              <RobloxAvatarSnapshot
                config={resolveStudentAvatar3d(activeStudent)}
                frame={activeStudent.equippedFrame}
                size="sm"
                level={reportStats.levelMeta.level}
                alt={`Avatar ${activeStudent.name}`}
              />
              <div className="min-w-0 space-y-0.5">
                <div className="font-display text-lg font-bold text-slate-900 truncate">
                  {activeStudent.name}
                </div>
                <div className="text-xs font-semibold text-slate-700">
                  Lv.{reportStats.levelMeta.level} · {reportStats.levelMeta.title}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600 tabular-nums">
                  <span>{reportStats.fairXp} XP Adil</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeStudent.coins} Koin</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {reportStats.completedSubjectsCount}/{gradeSubjects.length}{' '}
                    {isSmpStudent ? 'Modul' : 'Mapel'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {reportStats.earnedBadges}/{reportStats.totalBadges} Medali
                  </span>
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-600 max-w-xs sm:text-right italic">
              &ldquo;{parentConfig.encouragementNote || 'Semangat belajarnya, nak!'}&rdquo;
            </div>
          </section>
        )}

        {/* 4-Column KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 report-avoid-break">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Rata-Rata Nilai</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {reportStats.totalSessions > 0 ? `${reportStats.avgScore}/100` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
              {reportStats.passedSessions}/{reportStats.totalSessions} sesi &ge; KKM
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Nilai Terbaik</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {reportStats.totalSessions > 0 ? `${reportStats.bestScore}/100` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
              Kelulusan KKM: {reportStats.passRate}%
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Total Sesi &amp; Waktu</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-700">
              {reportStats.totalSessions}x
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
              Durasi: {formatDurationCompact(reportStats.totalDurationSec)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Tren Awal → Akhir</div>
            <div
              className={`mt-1 font-mono text-2xl font-bold tabular-nums flex items-center gap-1 ${
                reportStats.trendDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {reportStats.trendDelta >= 0 ? (
                <TrendingUp className="h-5 w-5 shrink-0" />
              ) : (
                <TrendingDown className="h-5 w-5 shrink-0" />
              )}
              <span>
                {reportStats.trendDelta >= 0 ? `+${reportStats.trendDelta}` : reportStats.trendDelta}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
              +{reportStats.fairXp} XP adil total
            </div>
          </div>
        </section>

        {/* Print-Safe SVG Performance Trend Chart */}
        <section className="rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 report-avoid-break">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Grafik Tren Performa Nilai ({Math.min(24, filteredChronological.length)} Sesi Kronologis)
              </h2>
              <p className="text-xs text-slate-600">
                Titik hijau menandakan skor memenuhi KKM (&ge; {parentConfig.targetScore}), titik amber menandakan perlu pendampingan ulang.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Memenuhi KKM
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                Di Bawah KKM
              </span>
            </div>
          </div>

          {svgTrend.coords.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
              Belum ada sesi quiz yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgTrend.W} ${svgTrend.H}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Grafik tren nilai siswa dibandingkan target KKM"
              >
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = Number(
                    (svgTrend.padT + (1 - val / 100) * svgTrend.plotH).toFixed(1),
                  );
                  return (
                    <g key={val}>
                      <line
                        x1={svgTrend.padL}
                        y1={y}
                        x2={svgTrend.W - svgTrend.padR}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={svgTrend.padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#64748B"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={svgTrend.padL}
                  y1={svgTrend.targetY}
                  x2={svgTrend.W - svgTrend.padR}
                  y2={svgTrend.targetY}
                  stroke="#059669"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
                <text
                  x={svgTrend.W - svgTrend.padR}
                  y={svgTrend.targetY - 5}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  fill="#047857"
                >
                  Target KKM {parentConfig.targetScore}
                </text>

                {svgTrend.areaPath && (
                  <path d={svgTrend.areaPath} fill="rgba(2, 132, 199, 0.09)" />
                )}

                {svgTrend.coords.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={svgTrend.polyline}
                  />
                )}

                {svgTrend.coords.map((pt, idx) => {
                  const showTick =
                    idx === 0 ||
                    idx === svgTrend.coords.length - 1 ||
                    idx % Math.max(1, Math.floor(svgTrend.coords.length / 6)) === 0;
                  return (
                    <g key={`${pt.dateShort}-${idx}`}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="4.5"
                        fill={pt.passed ? '#059669' : '#D97706'}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      >
                        <title>{`${pt.label} (${pt.dateShort}): ${pt.score}/100`}</title>
                      </circle>
                      {(svgTrend.coords.length <= 10 ||
                        idx === 0 ||
                        idx === svgTrend.coords.length - 1) && (
                        <text
                          x={pt.x}
                          y={pt.y - 8}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill="#0F172A"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {pt.score}
                        </text>
                      )}
                      {showTick && (
                        <text
                          x={pt.x}
                          y={svgTrend.H - 10}
                          textAnchor="middle"
                          fontSize="9.5"
                          fill="#64748B"
                        >
                          {pt.dateShort}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Subject average bar summary */}
          {reportSubjectAttempted.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Perbandingan Nilai Terbaik per Mapel Aktif
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                {reportSubjectAttempted.map((row) => (
                  <div key={row.subject.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span className="truncate">{row.subject.shortTitle}</span>
                      <span className="font-mono font-bold tabular-nums text-slate-900">
                        Rata {row.avgScore} · Terbaik {row.bestScore}/100
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, Math.min(100, row.bestScore))}%`,
                          backgroundColor: row.metTarget ? '#059669' : '#D97706',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Per-Subject Breakdown Table */}
        {includeSubjectBreakdown && (
          <section className="space-y-2.5 report-avoid-break">
            <h2 className="font-display text-base font-bold text-slate-900">
              Rekap Capaian per Mata Pelajaran
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                    <th className="px-3 py-2.5 font-bold">Mata Pelajaran</th>
                    <th className="px-3 py-2.5 font-bold text-right">Sesi</th>
                    <th className="px-3 py-2.5 font-bold text-right">Rata-Rata</th>
                    <th className="px-3 py-2.5 font-bold text-right">Terbaik</th>
                    <th className="px-3 py-2.5 font-bold text-right">XP Adil</th>
                    <th className="px-3 py-2.5 font-bold">Status Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportStats.perSubject
                    .filter((row) => subjectFilter === 'all' || row.subject.id === subjectFilter)
                    .map((row) => (
                      <tr key={row.subject.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {row.subject.title}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                          {row.attempts}x
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                          {row.attempts > 0 ? `${row.avgScore}/100` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                          {row.attempts > 0 ? `${row.bestScore}/100` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-sky-700">
                          {row.attempts > 0 ? `+${row.fairXp}` : '—'}
                        </td>
                        <td className="px-3 py-2">
                          {row.attempts === 0 ? (
                            <span className="text-slate-400 font-medium">Belum dikerjakan</span>
                          ) : row.metTarget ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Memenuhi KKM</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Perlu Penguatan</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Topic Diagnostics */}
        {includeDiagnostics && (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 report-avoid-break">
            <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Materi Kisi-Kisi Sudah Dikuasai</span>
              </div>
              {reportStats.topStrong.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada topik tercatat.</p>
              ) : (
                <ul className="space-y-1 text-xs text-slate-700">
                  {reportStats.topStrong.map(([label, count]) => (
                    <li key={label} className="flex items-center justify-between gap-2">
                      <span className="truncate">{label}</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-700 shrink-0">
                        {count}x
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                <Award className="h-4 w-4" />
                <span>Topik Perlu Pendampingan Ulang</span>
              </div>
              {reportStats.topWeak.length === 0 ? (
                <p className="text-xs text-slate-600">
                  Semua topik terjawab sangat baik pada sesi yang tercatat.
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-slate-700">
                  {reportStats.topWeak.map(([label, count]) => (
                    <li key={label} className="flex items-center justify-between gap-2">
                      <span className="truncate">{label}</span>
                      <span className="font-mono font-bold tabular-nums text-amber-700 shrink-0">
                        {count}x
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* Full Unclipped Quiz History */}
        {includeHistory && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Riwayat Lengkap Pengerjaan Quiz ({filteredNewestFirst.length} Sesi)
              </h2>
            </div>

            {filteredNewestFirst.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Belum ada riwayat pengerjaan quiz untuk filter yang dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="px-3 py-2 font-bold">Tanggal</th>
                      {!activeStudent && <th className="px-3 py-2 font-bold">Siswa</th>}
                      <th className="px-3 py-2 font-bold">Mata Pelajaran</th>
                      <th className="px-3 py-2 font-bold">Mode / Pos</th>
                      <th className="px-3 py-2 font-bold text-right">Benar</th>
                      <th className="px-3 py-2 font-bold text-right">Nilai</th>
                      <th className="px-3 py-2 font-bold text-right">XP</th>
                      <th className="px-3 py-2 font-bold text-right">Durasi</th>
                      <th className="px-3 py-2 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredNewestFirst.map((item) => {
                      const dateStr = new Date(item.completedAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const met = item.score >= parentConfig.targetScore;
                      return (
                        <tr key={item.id}>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-600">{dateStr}</td>
                          {!activeStudent && (
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {item.studentName}
                            </td>
                          )}
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {item.subjectTitle}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {item.levelTitle || (item.mode === 'lengkap' ? 'Paket Komplit' : 'Misi Inti')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                            {item.correctCount}/{item.totalGraded}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                            {item.score}/100
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-sky-700">
                            +{item.xpEarned}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                            {formatDurationCompact(item.durationSeconds)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {met ? (
                              <span className="font-bold text-emerald-700">Tercapai</span>
                            ) : (
                              <span className="font-bold text-amber-700">Ulang</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Parent Sign-off Footer */}
        <footer className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-dashed border-slate-300 pt-5 text-xs text-slate-600 report-avoid-break">
          <div className="space-y-1 max-w-md">
            <div className="font-bold text-slate-800">Catatan Evaluasi Orang Tua / Wali</div>
            <p className="leading-relaxed">
              Rapor ini dihasilkan otomatis oleh sistem PintarVerse berdasarkan catatan sesi quiz validasi server dan target KKM {parentConfig.targetScore}/100.
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div>Mengetahui Orang Tua / Wali,</div>
            <div className="mt-10 font-bold text-slate-900">( {parentConfig.parentName} )</div>
          </div>
        </footer>
      </article>
    </div>
  );
}
