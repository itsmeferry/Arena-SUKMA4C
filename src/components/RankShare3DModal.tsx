import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookCheck,
  Check,
  Copy,
  Download,
  Film,
  Flame,
  Gift,
  Globe2,
  Image as ImageIcon,
  Medal,
  PawPrint,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  BACKGROUND_THEMES,
  FRAME_STYLES,
  PET_META,
  SHIRT_EFFECT_META,
  isDarkThemedFrame,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { SMP8_SUBJECTS, SUBJECTS, getSubjectById, isSmpGrade } from '../data/subjects';
import type {
  AvatarEmote,
  LeaderboardEntry,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { fireNewBadgeConfetti, firePerfectScoreConfetti } from '../utils/celebration';
import { sfx } from '../utils/sound';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { RobloxAvatar3D } from './RobloxAvatar3D';

export interface SubjectRankHighlight {
  subjectId: SubjectId;
  subjectTitle: string;
  rank: number;
  score: number;
}

interface RankShare3DModalProps {
  isOpen: boolean;
  entry: LeaderboardEntry;
  subjectLabel: string;
  results?: QuizResultRecord[];
  student?: StudentProfile | null;
  targetScore?: number;
  globalRank?: number | null;
  subjectHighlights?: SubjectRankHighlight[];
  onClose: () => void;
}

interface ComputedShareStats {
  globalRank: number | null;
  totalParticipants: number;
  subjectHighlights: SubjectRankHighlight[];
  earnedMedalCount: number;
  totalMedalCount: number;
  topMedalTitles: string[];
  earnedSubjectIds: SubjectId[];
  subjectTotal: number;
  badgeLabel: string;
}

const CONFETTI_SPECS = Array.from({ length: 24 }, (_, i) => ({
  xNorm: ((i * 73 + 17) % 100) / 100,
  yOffset: ((i * 41 + 9) % 100) / 100,
  speed: 0.24 + (i % 5) * 0.07,
  size: 5 + (i % 4) * 2.5,
  color: ['#F59E0B', '#10B981', '#0EA5E9', '#EC4899', '#FDE047'][i % 5],
  phase: i * 0.6,
}));

function computePts(r: QuizResultRecord): number {
  if (typeof r.rankingPoints === 'number') return r.rankingPoints;
  const streakB = Math.min(20, Math.max(0, r.maxStreak) * 2);
  return r.score + streakB;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawShareCompositeFrame(
  ctx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement | null,
  entry: LeaderboardEntry,
  subjectLabel: string,
  stats: ComputedShareStats,
  elapsedSec: number,
) {
  const W = 720;
  const H = 940;
  const avatarCfg = resolveStudentAvatar3d({
    name: entry.studentName,
    avatar3d: entry.avatar3d,
  });
  const bgTheme =
    BACKGROUND_THEMES[avatarCfg.background || 'bg_sky_arena'] || BACKGROUND_THEMES.bg_sky_arena;
  const frameStyle = entry.equippedFrame
    ? FRAME_STYLES[entry.equippedFrame] || FRAME_STYLES.frame_default
    : FRAME_STYLES.frame_default;
  const petMeta = avatarCfg.pet && avatarCfg.pet !== 'pet_none' ? PET_META[avatarCfg.pet] : undefined;
  const ribbonAccent = petMeta?.badgeHex || frameStyle.ringHex || '#F59E0B';

  ctx.clearRect(0, 0, W, H);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, bgTheme.topHex);
  bgGrad.addColorStop(0.68, bgTheme.bottomHex);
  bgGrad.addColorStop(1, bgTheme.isDarkScene ? '#0F172A' : '#FFFFFF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const spotGrad = ctx.createRadialGradient(W / 2, 310, 20, W / 2, 310, 320);
  spotGrad.addColorStop(0, `${bgTheme.spotlightHex}88`);
  spotGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, W, 620);

  if (bgTheme.motif === 'dragon_lair') {
    const magma = ctx.createRadialGradient(W / 2, 540, 20, W / 2, 520, 300);
    magma.addColorStop(0, 'rgba(251, 146, 60, 0.58)');
    magma.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = magma;
    ctx.fillRect(0, 180, W, 420);
  }

  if (bgTheme.stars) {
    ctx.fillStyle = bgTheme.motif === 'dragon_lair' ? '#FDBA74' : '#FFFFFF';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 97 + 31) % 680) + 20;
      const sy = ((i * 53 + 19) % 440) + 24;
      const twinkle = 0.45 + 0.55 * Math.sin(elapsedSec * 3.2 + i);
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (bgTheme.motif === 'park') {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.52)';
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.quadraticCurveTo(220, 420, 420, 470);
    ctx.quadraticCurveTo(580, 505, W, 455);
    ctx.lineTo(W, 600);
    ctx.lineTo(0, 600);
    ctx.closePath();
    ctx.fill();
  }

  // Gift wrap corner ribbons adapting to child's equipped frame & pet
  ctx.fillStyle = `${ribbonAccent}33`;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(155, 16);
  ctx.lineTo(16, 155);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W - 16, 16);
  ctx.lineTo(W - 155, 16);
  ctx.lineTo(W - 16, 155);
  ctx.closePath();
  ctx.fill();

  for (const p of CONFETTI_SPECS) {
    const px = p.xNorm * W + Math.sin(elapsedSec * 2 + p.phase) * 18;
    const py = ((p.yOffset + elapsedSec * p.speed) % 1) * 560;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(elapsedSec * 3 + p.phase);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Frame border
  ctx.strokeStyle = frameStyle.ringHex;
  ctx.lineWidth = 14;
  roundRectPath(ctx, 16, 16, W - 32, H - 32, 40);
  ctx.stroke();

  // Top Header Gift Ribbon
  const rankColor =
    entry.rank === 1
      ? '#F59E0B'
      : entry.rank === 2
        ? '#475569'
        : entry.rank === 3
          ? '#EA580C'
          : '#0284C7';
  roundRectPath(ctx, 44, 40, 264, 56, 18);
  ctx.fillStyle = rankColor;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`KADO JUARA #${entry.rank}`, 44 + 132, 40 + 28);

  // PintarVerse Official Brand Pill on Top Right
  roundRectPath(ctx, W - 294, 40, 250, 56, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fill();
  ctx.fillStyle = '#1D4ED8';
  ctx.font = 'bold 18px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PINTARVERSE', W - 270, 60);
  ctx.fillStyle = '#475569';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DUNIA BELAJAR, ARENA JUARA', W - 270, 80);

  // Live 3D Character WebGL canvas composite (including Larger Dragon & Readable Orbiting Badges)
  if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
    const destH = 420;
    const destW = Math.min(620, Math.round((webglCanvas.width / webglCanvas.height) * destH));
    const dx = Math.round((W - destW) / 2);
    const dy = 104;
    ctx.drawImage(webglCanvas, dx, dy, destW, destH);
  }

  // Bottom Achievement Summary Card
  roundRectPath(ctx, 38, 534, W - 76, 366, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0284C7';
  ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subjectLabel.toUpperCase(), W / 2, 568);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 38px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(entry.studentName, W / 2, 610);

  // 4 Key Metric Tiles (Global Rank, Skor, Medali, Badge Mapel)
  const metrics = [
    {
      label: 'GLOBAL',
      val: stats.globalRank ? `#${stats.globalRank}` : `#${entry.rank}`,
      color: '#15803D',
    },
    { label: 'SKOR SEHAT', val: `${entry.rankingPoints}`, color: '#D97706' },
    {
      label: 'MEDALI PRESTASI',
      val: `${stats.earnedMedalCount}/${stats.totalMedalCount}`,
      color: '#7C3AED',
    },
    {
      label: stats.badgeLabel.toUpperCase(),
      val: `${stats.earnedSubjectIds.length}/${stats.subjectTotal}`,
      color: '#0284C7',
    },
  ];
  const cardW = 148;
  const startX = 56;
  metrics.forEach((m, idx) => {
    const mx = startX + idx * 155;
    roundRectPath(ctx, mx, 642, cardW, 82, 16);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(m.label, mx + cardW / 2, 666);

    ctx.fillStyle = m.color;
    ctx.font = 'bold 25px "JetBrains Mono", monospace';
    ctx.fillText(m.val, mx + cardW / 2, 698);
  });

  // Top Mapel Rank & Unlocked Medals Highlights
  const topSubjectsText =
    stats.subjectHighlights.length > 0
      ? `Top Mapel: ${stats.subjectHighlights
          .slice(0, 3)
          .map((s) => `${s.subjectTitle} (#${s.rank} · ${s.score})`)
          .join('  •  ')}`
      : `Nilai Akhir: ${entry.score}/100 · Terus Lanjutkan Misi!`;

  roundRectPath(ctx, 56, 740, W - 112, 42, 12);
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();
  ctx.fillStyle = '#166534';
  ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(topSubjectsText, W / 2, 761);

  const medalsText =
    stats.topMedalTitles.length > 0
      ? `Medali Diraih: ${stats.topMedalTitles.slice(0, 3).join(' · ')}`
      : 'Raih lebih banyak Medali Prestasi di Arena!';
  roundRectPath(ctx, 56, 792, W - 112, 42, 12);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.fillStyle = '#92400E';
  ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(medalsText, W / 2, 813);

  ctx.fillStyle = '#475569';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  const footerLine = petMeta
    ? `Bingkai ${frameStyle.label}  ·  Pet ${petMeta.name}  ·  PintarVerse`
    : `Bingkai ${frameStyle.label}  ·  PintarVerse Dunia Belajar, Arena Juara`;
  ctx.fillText(footerLine, W / 2, 868);
}

export function RankShare3DModal({
  isOpen,
  entry,
  subjectLabel,
  results = [],
  student,
  targetScore = 80,
  globalRank: globalRankProp,
  subjectHighlights: subjectHighlightsProp,
  onClose,
}: RankShare3DModalProps) {
  const [giftState, setGiftState] = useState<'wrapped' | 'opening' | 'revealed'>('wrapped');
  const [emote, setEmote] = useState<AvatarEmote>(entry.rank <= 3 ? 'cheer' : 'dance');
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGiftState('wrapped');
      setEmote(entry.rank <= 3 ? 'cheer' : 'dance');
      setStatusMessage(null);
      setCopiedText(false);
    }
  }, [isOpen, entry.id, entry.rank]);

  const avatarCfg = useMemo(
    () => resolveStudentAvatar3d({ name: entry.studentName, avatar3d: entry.avatar3d }),
    [entry.studentName, entry.avatar3d],
  );
  const frameStyle = entry.equippedFrame
    ? FRAME_STYLES[entry.equippedFrame] || FRAME_STYLES.frame_default
    : FRAME_STYLES.frame_default;
  const isDarkFrame = isDarkThemedFrame(entry.equippedFrame);
  const shirtEffect = SHIRT_EFFECT_META[avatarCfg.shirt];
  const petMeta = avatarCfg.pet && avatarCfg.pet !== 'pet_none' ? PET_META[avatarCfg.pet] : undefined;
  const isDragonTheme =
    avatarCfg.pet === 'pet_dragon_fire' ||
    avatarCfg.background === 'bg_dragon_lair' ||
    entry.equippedFrame === 'frame_dragon_fire';

  // Compute rich Global Rank, Subject Ranks, Medals & Subject Badges from results
  const shareStats = useMemo<ComputedShareStats>(() => {
    const key = entry.studentName.trim().toLowerCase();
    const studentResults = results.filter(
      (r) =>
        (student?.id && r.studentId === student.id) ||
        r.studentName.trim().toLowerCase() === key,
    );

    const earnedSubjectSet = new Set<SubjectId>(entry.completedSubjects || []);
    for (const r of studentResults) {
      if (r.subjectId === 'event-minggu') continue;
      earnedSubjectSet.add(r.subjectId as SubjectId);
    }
    const earnedSubjectIds = Array.from(earnedSubjectSet);

    // Evaluate Achievement Medals & Stickers
    const evaluatedBadges = evaluateAchievements(studentResults, targetScore, student);
    const earnedMedals = evaluatedBadges.filter((b) => b.earned);

    // Global combined rank across all students in `results`
    let computedGlobalRank: number | null = globalRankProp ?? (entry.subjectId === 'all' ? entry.rank : null);
    let totalParticipants = 0;

    if (results.length > 0) {
      const byStu = new Map<string, QuizResultRecord[]>();
      for (const r of results) {
        if (r.subjectId === 'event-minggu') continue;
        const k = r.studentName.trim().toLowerCase();
        if (!k) continue;
        const arr = byStu.get(k);
        if (arr) arr.push(r);
        else byStu.set(k, [r]);
      }
      totalParticipants = byStu.size;

      if (computedGlobalRank === null) {
        const totals = Array.from(byStu.entries()).map(([k, list]) => {
          const bestSub = new Map<SubjectId, number>();
          for (const item of list) {
            if (item.subjectId === 'event-minggu') continue;
            const sid = item.subjectId as SubjectId;
            const pts = computePts(item);
            if ((bestSub.get(sid) ?? -1) < pts) {
              bestSub.set(sid, pts);
            }
          }
          let totalPts = 0;
          bestSub.forEach((v) => {
            totalPts += v;
          });
          return { key: k, totalPts, count: bestSub.size };
        });
        totals.sort((a, b) => b.totalPts - a.totalPts || b.count - a.count);
        const foundIdx = totals.findIndex((t) => t.key === key);
        if (foundIdx >= 0) computedGlobalRank = foundIdx + 1;
      }
    }

    // Subject Rank Highlights
    let highlights: SubjectRankHighlight[] = subjectHighlightsProp ? [...subjectHighlightsProp] : [];
    if (highlights.length === 0 && results.length > 0) {
      const subjectMap = new Map<SubjectId, Map<string, { score: number; pts: number }>>();
      for (const r of results) {
        if (r.subjectId === 'event-minggu') continue;
        const sid = r.subjectId as SubjectId;
        const sk = r.studentName.trim().toLowerCase();
        if (!sk) continue;
        let stuMap = subjectMap.get(sid);
        if (!stuMap) {
          stuMap = new Map();
          subjectMap.set(sid, stuMap);
        }
        const pts = computePts(r);
        const prev = stuMap.get(sk);
        if (!prev || pts > prev.pts) {
          stuMap.set(sk, { score: r.score, pts });
        }
      }

      const list: SubjectRankHighlight[] = [];
      subjectMap.forEach((stuMap, sid) => {
        const mine = stuMap.get(key);
        if (!mine) return;
        const sorted = Array.from(stuMap.entries()).sort((a, b) => b[1].pts - a[1].pts);
        const rIdx = sorted.findIndex(([k]) => k === key);
        const subjMeta = getSubjectById(sid);
        if (subjMeta && rIdx >= 0) {
          list.push({
            subjectId: sid,
            subjectTitle: subjMeta.shortTitle,
            rank: rIdx + 1,
            score: mine.score,
          });
        }
      });
      list.sort((a, b) => a.rank - b.rank || b.score - a.score);
      highlights = list.slice(0, 4);
    }

    const isSmpStudent =
      isSmpGrade(student?.gradeId) ||
      earnedSubjectIds.some((id) => String(id).startsWith('smp8-'));
    const subjectTotal = isSmpStudent ? SMP8_SUBJECTS.length : SUBJECTS.length;
    const badgeLabel = isSmpStudent ? 'Badge Modul' : 'Badge Mapel';

    return {
      globalRank: computedGlobalRank,
      totalParticipants,
      subjectHighlights: highlights,
      earnedMedalCount: earnedMedals.length,
      totalMedalCount: evaluatedBadges.length,
      topMedalTitles: earnedMedals.map((m) => m.title),
      earnedSubjectIds,
      subjectTotal,
      badgeLabel,
    };
  }, [entry, results, student, targetScore, globalRankProp, subjectHighlightsProp]);

  if (!isOpen) return null;

  const badgeCount = shareStats.earnedSubjectIds.length;

  const giftWrapTone = isDragonTheme
    ? 'bg-[#7F1D1D] border-amber-400'
    : entry.equippedFrame === 'frame_neon_cyber'
      ? 'bg-[#1E1B4B] border-cyan-400'
      : entry.equippedFrame === 'frame_sukma_hijau' || avatarCfg.shirt === 'shirt_sukma_hijau'
        ? 'bg-[#065F46] border-emerald-300'
        : entry.equippedFrame === 'frame_sukma_pink' || avatarCfg.shirt === 'shirt_sukma_pink'
          ? 'bg-[#9D174D] border-pink-300'
          : entry.rank === 1
            ? 'bg-[#B45309] border-amber-300'
            : 'bg-[#0369A1] border-sky-300';

  const handleOpenGift = () => {
    if (giftState !== 'wrapped') return;
    setGiftState('opening');
    sfx.playVictory();
    if (entry.rank === 1 || entry.score === 100) {
      firePerfectScoreConfetti();
    } else {
      fireNewBadgeConfetti();
    }
    window.setTimeout(() => {
      setGiftState('revealed');
    }, 520);
  };

  const shareSummaryText =
    `Kado Juara 3D PintarVerse! ${entry.studentName} meraih Peringkat #${entry.rank} di ${subjectLabel}` +
    `${shareStats.globalRank ? ` (Global #${shareStats.globalRank})` : ''} ` +
    `(${entry.rankingPoints} pts · Nilai ${entry.score}/100 · ${shareStats.earnedMedalCount} Medali Prestasi · ${badgeCount}/${shareStats.subjectTotal} ${shareStats.badgeLabel}` +
    `${petMeta ? ` · Pet ${petMeta.name}` : ''})!`;

  const handleDownloadOrSharePng = async () => {
    sfx.playTap();
    setStatusMessage(null);
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 940;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawShareCompositeFrame(ctx, webglCanvasRef.current, entry, subjectLabel, shareStats, 0.5);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      setStatusMessage('Gagal membuat gambar kado peringkat.');
      return;
    }

    const safeSlug = entry.studentName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'juara';
    const file = new File([blob], `kado-peringkat-${entry.rank}-${safeSlug}.png`, {
      type: 'image/png',
    });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: `Kado Peringkat #${entry.rank} - ${entry.studentName}`,
          text: shareSummaryText,
          files: [file],
        });
        setStatusMessage('Kado Peringkat 3D berhasil dibagikan!');
        return;
      } catch {
        // Fallback to download
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kado-peringkat-${entry.rank}-${safeSlug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('Poster Kado Peringkat 3D (.png) berhasil diunduh!');
  };

  const handleRecordAndShareVideo3D = async () => {
    sfx.playTap();
    setStatusMessage(null);

    if (typeof MediaRecorder === 'undefined') {
      setStatusMessage('Browser belum mendukung rekam video 3D. Silakan gunakan Simpan Poster Kado.');
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = 720;
    offscreen.height = 940;
    const ctx = offscreen.getContext('2d');
    if (!ctx || typeof offscreen.captureStream !== 'function') {
      setStatusMessage('Perekaman canvas 3D tidak tersedia di browser ini.');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    let recorder: MediaRecorder;
    try {
      const stream = offscreen.captureStream(30);
      recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime, videoBitsPerSecond: 2_500_000 })
        : new MediaRecorder(stream);
    } catch {
      setStatusMessage('Gagal memulai perekaman 3D. Coba gunakan Simpan Poster Kado (.png).');
      return;
    }

    setRecordingVideo(true);
    setRecordProgress(0);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const durationMs = 3200;
    const startTime = performance.now();
    let rafId = 0;

    const renderLoop = (now: number) => {
      const elapsedMs = now - startTime;
      const pct = Math.min(100, Math.round((elapsedMs / durationMs) * 100));
      setRecordProgress(pct);
      drawShareCompositeFrame(
        ctx,
        webglCanvasRef.current,
        entry,
        subjectLabel,
        shareStats,
        elapsedMs / 1000,
      );

      if (elapsedMs < durationMs) {
        rafId = requestAnimationFrame(renderLoop);
      } else if (recorder.state === 'recording') {
        recorder.stop();
      }
    };

    recorder.onstop = async () => {
      cancelAnimationFrame(rafId);
      setRecordingVideo(false);
      setRecordProgress(100);

      const finalMime = recorder.mimeType || 'video/webm';
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: finalMime });
      const safeSlug = entry.studentName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'juara';
      const file = new File([blob], `kado-peringkat-3d-${entry.rank}-${safeSlug}.${ext}`, {
        type: finalMime,
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `Kado Peringkat 3D #${entry.rank} · ${entry.studentName}`,
            text: shareSummaryText,
            files: [file],
          });
          sfx.playVictory();
          setStatusMessage('Video Kado 3D Bergerak berhasil dibagikan!');
          return;
        } catch {
          // Fall back to direct file download
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kado-peringkat-3d-${entry.rank}-${safeSlug}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      sfx.playVictory();
      setStatusMessage(`Video Kado 3D Bergerak (.${ext}) selesai direkam & diunduh!`);
    };

    recorder.start(100);
    rafId = requestAnimationFrame(renderLoop);
  };

  const handleShareTextOrLink = async () => {
    sfx.playTap();
    setStatusMessage(null);
    const shareUrl =
      typeof window !== 'undefined' ? window.location.origin : 'https://kisi-kisi-asas.ai.studio';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Kado Peringkat #${entry.rank} · ${entry.studentName}`,
          text: shareSummaryText,
          url: shareUrl,
        });
        setStatusMessage('Hasil peringkat berhasil dibagikan!');
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareSummaryText}\n${shareUrl}`);
      setCopiedText(true);
      setStatusMessage('Teks pencapaian kado peringkat & link berhasil disalin!');
      setTimeout(() => setCopiedText(false), 2600);
    } catch {
      setStatusMessage('Tidak bisa menyalin otomatis. Silakan salin teks di layar.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Kado Share Peringkat 3D ${entry.studentName}`}
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-amber-300 shadow-xs shrink-0">
              <Trophy className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                Kotak Kado Prestasi 3D · PintarVerse
              </h2>
              <p className="text-xs text-slate-600 truncate">
                Kado peringkat, medali & badge orbit spesial milik{' '}
                <strong className="text-slate-900">{entry.studentName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {giftState === 'revealed' && (
              <button
                type="button"
                onClick={() => setGiftState('wrapped')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Bungkus Lagi</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Kotak Kado Peringkat"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {giftState !== 'revealed' ? (
            /* ==================== INTERACTIVE THEME-ADAPTIVE GIFT BOX REVEAL ==================== */
            <div
              className={`relative overflow-hidden rounded-3xl border-2 ${giftWrapTone} p-6 sm:p-8 text-center text-white transition-transform duration-500 ${
                giftState === 'opening' ? 'scale-105 opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <div className="mx-auto max-w-md space-y-5">
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1 text-xs font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  <span>
                    {isDragonTheme
                      ? 'Edisi Spesial Naga Api Vulkanik'
                      : `Kado Edisi ${frameStyle.label}`}
                  </span>
                </div>

                {/* Animated Isometric Gift Box */}
                <button
                  type="button"
                  onClick={handleOpenGift}
                  className="group mx-auto block focus:outline-none"
                  aria-label="Ketuk untuk membuka kotak kado peringkat"
                >
                  <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
                    <div
                      className={`absolute top-2 z-20 flex items-center justify-center gap-1 transition-transform duration-500 ${
                        giftState === 'opening' ? '-translate-y-8 scale-125' : 'group-hover:-translate-y-1.5'
                      }`}
                    >
                      <div className="h-9 w-9 -rotate-12 rounded-full border-4 border-amber-200 bg-amber-400 shadow-md" />
                      <div className="h-9 w-9 rotate-12 rounded-full border-4 border-amber-200 bg-amber-400 shadow-md" />
                    </div>

                    <div
                      className={`absolute top-8 z-10 h-11 w-40 rounded-2xl border-2 border-white/60 bg-white/25 shadow-lg transition-transform duration-500 ${
                        giftState === 'opening' ? '-translate-y-10 rotate-6' : 'group-hover:-translate-y-1'
                      }`}
                    >
                      <div className="mx-auto h-full w-8 bg-amber-300/90" />
                    </div>

                    <div className="relative mt-10 flex h-28 w-36 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/20 shadow-2xl">
                      <div className="absolute inset-y-0 w-8 bg-amber-300/90" />
                      <div className="absolute inset-x-0 h-6 bg-amber-300/90" />
                      <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-900 shadow-md">
                        {petMeta?.id === 'pet_dragon_fire' ? (
                          <Flame className="h-8 w-8 text-red-600" />
                        ) : entry.rank <= 3 ? (
                          <Trophy className="h-8 w-8 text-amber-500" />
                        ) : (
                          <Gift className="h-8 w-8 text-rose-600" />
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl sm:text-3xl font-bold">
                    Kado Prestasi Peringkat #{entry.rank}
                  </h3>
                  <p className="text-sm text-white/90">
                    Untuk <strong>{entry.studentName}</strong> · {subjectLabel}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-bold">
                  <span className="rounded-xl bg-white/20 px-3 py-1">
                    Bingkai {frameStyle.label}
                  </span>
                  {petMeta && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-white/25 px-3 py-1">
                      <PawPrint className="h-3.5 w-3.5" />
                      <span>Pet {petMeta.shortLabel}</span>
                    </span>
                  )}
                  <span className="rounded-xl bg-white/20 px-3 py-1">
                    {badgeCount} Badge &amp; {shareStats.earnedMedalCount} Medali
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleOpenGift}
                  className="w-full min-h-[52px] rounded-2xl bg-white px-6 py-3 font-display text-base font-bold text-slate-900 shadow-lg hover:bg-amber-50 active:translate-y-0.5 transition inline-flex items-center justify-center gap-2"
                >
                  <Gift className="h-5 w-5 text-rose-600" />
                  <span>Buka Kado Prestasi!</span>
                </button>
              </div>
            </div>
          ) : (
            /* ==================== REVEALED INTERACTIVE 3D AVATAR + READABLE BADGES + MEDALS ==================== */
            <>
              <div
                className={`rounded-3xl border-2 p-4 sm:p-5 space-y-4 ${frameStyle.borderClass} ${frameStyle.bgClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 font-display text-sm font-bold text-white shadow-xs">
                    {entry.rank <= 3 ? (
                      <Trophy className="h-4 w-4 shrink-0" />
                    ) : (
                      <Medal className="h-4 w-4 shrink-0" />
                    )}
                    <span>Kado Juara · Peringkat #{entry.rank}</span>
                  </div>

                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      isDarkFrame ? 'text-cyan-200' : 'text-slate-700'
                    }`}
                  >
                    <FrameMiniEmblem frame={entry.equippedFrame || 'frame_default'} className="h-3.5 w-3.5" />
                    <span>Bingkai {frameStyle.label}</span>
                  </div>
                </div>

                <RobloxAvatar3D
                  config={avatarCfg}
                  frame={entry.equippedFrame}
                  emote={emote}
                  onEmoteChange={setEmote}
                  orbitBadges={shareStats.earnedSubjectIds}
                  rankBadge={entry.rank}
                  heightClass="h-64 sm:h-72"
                  preserveDrawingBuffer
                  onCanvasReady={(canvas) => {
                    webglCanvasRef.current = canvas;
                  }}
                  label={`#${entry.rank} · ${entry.studentName}`}
                />

                {/* Comprehensive Student Achievements, Global & Subject Ranks Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-sky-700">{subjectLabel}</div>
                      <div className="font-display text-2xl font-bold text-slate-900">
                        {entry.studentName}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {petMeta && (
                        <span
                          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-white"
                          style={{ backgroundColor: petMeta.badgeHex }}
                        >
                          {petMeta.id === 'pet_dragon_fire' ? (
                            <Flame className="h-3.5 w-3.5 text-amber-200" />
                          ) : (
                            <PawPrint className="h-3.5 w-3.5" />
                          )}
                          <span>{petMeta.name}</span>
                        </span>
                      )}
                      {shirtEffect && (
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{shirtEffect.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 4 Key Stats Grid: Global Rank, Skor Peringkat, Medali, Badge */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2">
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-800">
                        <Globe2 className="h-3 w-3" />
                        <span>Global</span>
                      </div>
                      <div className="font-mono text-base sm:text-lg font-bold tabular-nums text-emerald-700">
                        {shareStats.globalRank ? `#${shareStats.globalRank}` : `#${entry.rank}`}
                        {shareStats.totalParticipants > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-600">
                            /{shareStats.totalParticipants}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
                      <div className="text-[10px] font-bold uppercase text-slate-500">Skor Peringkat</div>
                      <div className="font-mono text-base sm:text-lg font-bold tabular-nums text-amber-700">
                        {entry.rankingPoints} pts
                      </div>
                    </div>
                    <div className="rounded-xl border border-violet-200 bg-violet-50/70 px-2.5 py-2">
                      <div className="text-[10px] font-bold uppercase text-violet-800">Medali Prestasi</div>
                      <div className="font-mono text-base sm:text-lg font-bold tabular-nums text-violet-700">
                        {shareStats.earnedMedalCount}/{shareStats.totalMedalCount}
                      </div>
                    </div>
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-2.5 py-2">
                      <div className="text-[10px] font-bold uppercase text-sky-800">{shareStats.badgeLabel}</div>
                      <div className="font-mono text-base sm:text-lg font-bold tabular-nums text-sky-700">
                        {badgeCount}/{shareStats.subjectTotal}
                      </div>
                    </div>
                  </div>

                  {/* Per-Subject Ranks & Scores */}
                  {shareStats.subjectHighlights.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
                        <span>Peringkat Tertinggi per Mapel</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {shareStats.subjectHighlights.map((sh) => (
                          <span
                            key={sh.subjectId}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800"
                          >
                            <span className="font-mono text-amber-700">#{sh.rank}</span>
                            <span>{sh.subjectTitle}</span>
                            <span className="font-mono text-emerald-700">({sh.score})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Unlocked Achievement Medals */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      <Award className="h-3.5 w-3.5 text-violet-600" />
                      <span>Medali &amp; Stiker Prestasi Diraih ({shareStats.earnedMedalCount})</span>
                    </div>
                    {shareStats.topMedalTitles.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {shareStats.topMedalTitles.slice(0, 6).map((title) => (
                          <span
                            key={title}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900"
                          >
                            <Medal className="h-3 w-3 text-amber-600 shrink-0" />
                            <span>{title}</span>
                          </span>
                        ))}
                        {shareStats.topMedalTitles.length > 6 && (
                          <span className="text-[11px] font-bold text-slate-500 self-center">
                            +{shareStats.topMedalTitles.length - 6} lainnya
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Selesaikan kuis untuk membuka koleksi medali & stiker prestasi!
                      </p>
                    )}
                  </div>

                  {/* Readable Orbiting Subject Badges Legend */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      <BookCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{shareStats.badgeLabel} Mengorbit ({badgeCount}/{shareStats.subjectTotal})</span>
                    </div>
                    {shareStats.earnedSubjectIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {shareStats.earnedSubjectIds.map((sid) => {
                          const sMeta = getSubjectById(sid);
                          if (!sMeta) return null;
                          return (
                            <span
                              key={sid}
                              className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold text-white ${sMeta.accentBgClass}`}
                            >
                              {sMeta.shortTitle}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Belum ada badge mapel yang terbuka.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Share & Export Buttons (Android 17 Flat UI) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={recordingVideo}
                  onClick={handleRecordAndShareVideo3D}
                  className="min-h-[46px] rounded-2xl bg-amber-500 px-4 py-2.5 font-display text-xs sm:text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-70 inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
                >
                  <Film className="h-4 w-4 shrink-0" />
                  <span>
                    {recordingVideo
                      ? `Merekam 3D (${recordProgress}%)`
                      : 'Share Video 3D Kado'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={recordingVideo}
                  onClick={handleDownloadOrSharePng}
                  className="min-h-[46px] rounded-2xl bg-sky-600 px-4 py-2.5 font-display text-xs sm:text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-70 inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
                >
                  <ImageIcon className="h-4 w-4 shrink-0" />
                  <span>Simpan Poster Kado</span>
                </button>

                <button
                  type="button"
                  disabled={recordingVideo}
                  onClick={handleShareTextOrLink}
                  className="min-h-[46px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 font-display text-xs sm:text-sm font-bold text-slate-800 hover:bg-sky-50 inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
                >
                  {copiedText ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-slate-600 shrink-0" />
                      <span>Salin / Bagikan Teks</span>
                    </>
                  )}
                </button>
              </div>

              {statusMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-900">
                  <Download className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
