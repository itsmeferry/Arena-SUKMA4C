import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { QuizQuestion, VideoSceneType } from '../types/quiz';

interface InteractiveVideoExplanationModalProps {
  open: boolean;
  question: QuizQuestion;
  selectedLabel?: string;
  isCorrect?: boolean;
  onClose: () => void;
}

const SCENE_BADGE_MAP: Partial<Record<VideoSceneType, string>> = {
  leaf_photosynthesis: 'Simulasi 3D Kloroplas Daun',
  skin_thermoregulation: 'Simulasi 3D Homeostasis Kulit',
  plant_etiolation: 'Simulasi Pertumbuhan & Cahaya',
  mendel_dihybrid: 'Simulasi Genetika 3D Mendel',
  osmosis_cell: 'Simulasi 3D Osmosis Sel',
  auxin_phototropism: 'Simulasi Hormon Auksin 3D',
  nephron_reabsorption: 'Simulasi 3D Filtrasi Nefron',
  sachs_starch_test: 'Simulasi Uji Amilum Sachs',
  jar_gas_cycle: 'Simulasi Siklus O₂ & CO₂',
  milk_hormones: 'Simulasi Hormon Laktasi',
  pteridophyta_spores: 'Simulasi Siklus Spora Paku',
  asexual_vs_sexual: 'Simulasi Reproduksi Sel',
  gmo_transgenic: 'Simulasi Rekayasa Genetika',
  diploblastic_cnidaria: 'Simulasi Lapisan Embrio',
  atp_organelles: 'Simulasi Mitokondria & ATP',
  dna_leukocyte_pcr: 'Simulasi Amplifikasi DNA PCR',
  forensic_odontology: 'Simulasi Identifikasi Forensik',
  biotech_modern: 'Simulasi Bioteknologi Modern',
  pineal_melatonin: 'Simulasi Ritme Sirkadian',
  fermentation_tempe: 'Simulasi Fermentasi Jamur',
  density_significant_figs: 'Simulasi 3D Massa Jenis',
  calorimetry_ice_above0: 'Simulasi 3D Asas Black & Kalor',
  vt_graph_distance: 'Simulasi 3D Kinematika v–t',
  pascal_hydraulic: 'Simulasi 3D Dongkrak Pascal',
  pendulum_period: 'Simulasi 3D Bandul Matematis',
  concave_mirror_mag: 'Simulasi 3D Cermin Cekung',
  parallel_resistors: 'Simulasi 3D Rangkaian Paralel',
  gravity_work_energy: 'Simulasi 3D Usaha & Gravitasi',
  hydrostatic_pressure: 'Simulasi 3D Tekanan Hidrostatis',
  inclined_plane_force: 'Simulasi 3D Bidang Miring',
  thermal_expansion: 'Simulasi 3D Pemuaian Bimetal',
  thunder_sound_speed: 'Simulasi 3D Gelombang Bunyi',
  centripetal_accel: 'Simulasi 3D Gerak Melingkar',
  earth_rotation_sunrise: 'Simulasi 3D Rotasi Bumi',
  lup_magnification: 'Simulasi 3D Optik Lup',
  faraday_induction: 'Simulasi 3D Induksi Faraday',
  calorimetry_partial_ice: 'Simulasi 3D Kesetimbangan Es–Air',
  concave_mirror_zones: 'Simulasi Ruang Bayangan Lensa',
  friction_heat_work: 'Simulasi 3D Usaha & Gesekan',
  parabola_motion: 'Simulasi 3D Gerak Parabola',
};

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  d: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
) {
  const dx = w * 0.5;
  const dy = d * 0.28;
  // Top
  ctx.beginPath();
  ctx.moveTo(cx, cy - dy);
  ctx.lineTo(cx + dx, cy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx - dx, cy);
  ctx.closePath();
  ctx.fillStyle = topCol;
  ctx.fill();

  // Left
  ctx.beginPath();
  ctx.moveTo(cx - dx, cy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx, cy + dy + h);
  ctx.lineTo(cx - dx, cy + h);
  ctx.closePath();
  ctx.fillStyle = leftCol;
  ctx.fill();

  // Right
  ctx.beginPath();
  ctx.moveTo(cx, cy + dy);
  ctx.lineTo(cx + dx, cy);
  ctx.lineTo(cx + dx, cy + h);
  ctx.lineTo(cx, cy + dy + h);
  ctx.closePath();
  ctx.fillStyle = rightCol;
  ctx.fill();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 3,
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 10 * Math.cos(angle - 0.45), y2 - 10 * Math.sin(angle - 0.45));
  ctx.lineTo(x2 - 10 * Math.cos(angle + 0.45), y2 - 10 * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawScene3D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: VideoSceneType | undefined,
  p: number,
  topic: string,
) {
  // Deep lab sky gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#040B1C');
  bg.addColorStop(0.58, '#0B1A33');
  bg.addColorStop(1, '#082F49');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Perspective 3D isometric floor grid
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  const horizonY = h * 0.68;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * 32, horizonY);
    ctx.lineTo(w * 0.5 + i * 85, h);
    ctx.stroke();
  }
  for (let r = 0; r < 5; r++) {
    const ry = horizonY + ((r + 1) / 5) * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
  }
  ctx.restore();

  const phase = p * Math.PI * 2;
  const pulse = 0.5 + 0.5 * Math.sin(phase * 2);

  // Group scene visualizers by physical/biological domain
  if (scene === 'pascal_hydraulic' || scene === 'hydrostatic_pressure') {
    const pressOffset = Math.sin(p * Math.PI) * 32;
    drawIsoBox(ctx, w * 0.5, h * 0.56, 260, 42, 70, '#0284C7', '#0369A1', '#075985');
    // Left narrow piston
    drawIsoBox(ctx, w * 0.3, h * 0.44 + pressOffset * 0.7, 54, 48, 30, '#94A3B8', '#64748B', '#475569');
    // Right wide piston
    drawIsoBox(ctx, w * 0.7, h * 0.46 - pressOffset * 0.35, 110, 48, 42, '#34D399', '#10B981', '#059669');
    drawArrow(ctx, w * 0.3, h * 0.2, w * 0.3, h * 0.36 + pressOffset * 0.6, '#F87171', 4);
    drawArrow(ctx, w * 0.7, h * 0.4 - pressOffset * 0.35, w * 0.7, h * 0.17 - pressOffset * 0.35, '#4ADE80', 5);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('F₁/A₁ = F₂/A₂', w * 0.5, 36);
    ctx.fillText('P = ρ·g·h', w * 0.5, h - 22);
  } else if (scene === 'vt_graph_distance' || scene === 'parabola_motion' || scene === 'gravity_work_energy' || scene === 'inclined_plane_force' || scene === 'friction_heat_work') {
    if (scene === 'inclined_plane_force' || scene === 'friction_heat_work') {
      // 3D inclined ramp + sliding crate
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.76);
      ctx.lineTo(w * 0.82, h * 0.76);
      ctx.lineTo(w * 0.82, h * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
      const bx = w * 0.26 + p * w * 0.42;
      const by = h * 0.72 - p * h * 0.32;
      drawIsoBox(ctx, bx, by, 44, 28, 28, '#FBBF24', '#D97706', '#B45309');
      drawArrow(ctx, bx, by - 8, bx + 48, by - 32, '#22D3EE', 3.5);
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(scene === 'inclined_plane_force' ? 'F · s = w · h  →  F = 250 N' : 'W = F · s  →  ΔEk + Q_gesek', w * 0.5, 34);
    } else if (scene === 'parabola_motion') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (let t = 0; t <= 1.01; t += 0.04) {
        const px = w * 0.14 + t * w * 0.72;
        const py = h * 0.76 - 4 * t * (1 - t) * h * 0.52;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const bx = w * 0.14 + p * w * 0.72;
      const by = h * 0.76 - 4 * p * (1 - p) * h * 0.52;
      const vyVec = (0.5 - p) * -75;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(bx, by, 13, 0, Math.PI * 2);
      ctx.fill();
      drawArrow(ctx, bx, by, bx + 44, by, '#34D399', 3);
      drawArrow(ctx, bx, by, bx, by + vyVec, '#F87171', 3);
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('x = vₓ·t (GLB)  |  y = v₀ᵧ·t − ½gt² (GLBB)', w * 0.5, 32);
    } else {
      // vt_graph_distance or gravity_work_energy
      const ox = w * 0.14;
      const oy = h * 0.74;
      const gw = w * 0.72;
      const gh = h * 0.48;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, oy - gh);
      ctx.lineTo(ox, oy);
      ctx.lineTo(ox + gw, oy);
      ctx.stroke();
      const fillRatio = Math.min(1, p);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - gh * 0.8);
      const t1 = ox + gw * 0.66;
      const tEnd = ox + gw;
      const curX = ox + gw * fillRatio;
      if (curX <= t1) {
        ctx.lineTo(curX, oy - gh * 0.8);
        ctx.lineTo(curX, oy);
      } else {
        ctx.lineTo(t1, oy - gh * 0.8);
        const dropFrac = (curX - t1) / (tEnd - t1);
        const curY = oy - gh * 0.8 * (1 - dropFrac);
        ctx.lineTo(curX, curY);
        ctx.lineTo(curX, oy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ox, oy - gh * 0.8);
      ctx.lineTo(t1, oy - gh * 0.8);
      ctx.lineTo(tEnd, oy);
      ctx.stroke();
      const sVal = Math.round(fillRatio <= 0.66 ? (fillRatio / 0.66) * 200 : 200 + ((fillRatio - 0.66) / 0.34) * 50);
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Jarak Tempuh (Luas Kurva) ≈ ${sVal} m`, w * 0.5, 34);
    }
  } else if (scene === 'parallel_resistors' || scene === 'faraday_induction') {
    if (scene === 'faraday_induction') {
      // 3D Copper Coil + Moving Bar Magnet
      const magX = w * 0.16 + Math.sin(p * Math.PI * 2) * 58;
      // Magnet
      ctx.fillStyle = '#475569';
      ctx.fillRect(magX, h * 0.44, 52, 34);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(magX + 52, h * 0.44, 52, 34);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('S', magX + 26, h * 0.44 + 22);
      ctx.fillText('U', magX + 78, h * 0.44 + 22);
      // Coil loops
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(w * 0.54 + i * 20, h * 0.5, 11, 44, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const induced = Math.abs(Math.cos(p * Math.PI * 2));
      ctx.fillStyle = induced > 0.2 ? '#4ADE80' : '#94A3B8';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.fillText(induced > 0.2 ? 'ΔΦ ≠ 0  →  ARUS INDUKSI TIMBUL!' : 'ΔΦ = 0 (Diam) → I = 0 A', w * 0.5, 34);
    } else {
      // 3 parallel resistor branches + moving electron dots
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      const branches = [h * 0.28, h * 0.5, h * 0.72];
      ctx.strokeRect(w * 0.16, branches[0], w * 0.68, branches[2] - branches[0]);
      ctx.beginPath();
      ctx.moveTo(w * 0.16, branches[1]);
      ctx.lineTo(w * 0.84, branches[1]);
      ctx.stroke();
      branches.forEach((by, idx) => {
        drawIsoBox(ctx, w * 0.5, by - 10, 74, 18, 18, '#FACC15', '#EAB308', '#CA8A04');
        const dotX = w * 0.2 + (((p * 1.4 + idx * 0.15) % 1) * w * 0.6);
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(dotX, by, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1/Rp = 1/6 + 1/6 + 1/6 = 3/6 → Rp = 2 Ω | I = 6 A', w * 0.5, 32);
    }
  } else if (scene === 'concave_mirror_mag' || scene === 'concave_mirror_zones' || scene === 'lup_magnification') {
    const axisY = h * 0.58;
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, axisY);
    ctx.lineTo(w - 30, axisY);
    ctx.stroke();
    // Mirror arc
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.72, axisY, 76, -0.78, 0.78);
    ctx.stroke();
    // Object arrow & animated light rays
    const objX = w * 0.44;
    drawArrow(ctx, objX, axisY, objX, axisY - 56, '#4ADE80', 4);
    const rayProg = Math.min(1, p * 1.3);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(objX, axisY - 56);
    ctx.lineTo(objX + (w * 0.78 - objX) * rayProg, axisY - 56);
    if (p > 0.45) {
      const refP = (p - 0.45) / 0.55;
      ctx.lineTo(w * 0.78 - refP * (w * 0.6), axisY - 56 + refP * 116);
    }
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('1/f = 1/s + 1/s′  |  M = |s′/s|', w * 0.5, 34);
  } else if (scene === 'pendulum_period' || scene === 'centripetal_accel' || scene === 'earth_rotation_sunrise' || scene === 'thunder_sound_speed') {
    const cx = w * 0.5;
    if (scene === 'pendulum_period') {
      const swing = Math.sin(phase * 2) * 0.55;
      const len = h * 0.52;
      const bx = cx + Math.sin(swing) * len;
      const by = 48 + Math.cos(swing) * len;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('T = 2π √(L / g)  — Tidak tergantung massa!', cx, 30);
    } else if (scene === 'thunder_sound_speed') {
      // Lightning flash on left, expanding sound waves to observer on right
      const r = p * w * 0.65;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, 40);
      ctx.lineTo(w * 0.16, 86);
      ctx.lineTo(w * 0.23, 86);
      ctx.lineTo(w * 0.18, 136);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const ringR = (r + i * 45) % (w * 0.65);
        ctx.strokeStyle = `rgba(34, 211, 238, ${Math.max(0.1, 1 - ringR / (w * 0.65))})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(w * 0.2, h * 0.5, ringR, -0.7, 0.7);
        ctx.stroke();
      }
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('s = v_bunyi · t', cx, 32);
    } else {
      // Rotating Globe / Circular Centripetal
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, h * 0.54, 68, 0, Math.PI * 2);
      ctx.stroke();
      const ang = phase * 2;
      const px = cx + Math.cos(ang) * 68;
      const py = h * 0.54 + Math.sin(ang) * 68;
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      drawArrow(ctx, px, py, cx, h * 0.54, '#F87171', 3);
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(scene === 'earth_rotation_sunrise' ? 'Rotasi Barat → Timur' : 'a_s = v² / R', cx, 32);
    }
  } else if (scene === 'calorimetry_ice_above0' || scene === 'calorimetry_partial_ice' || scene === 'thermal_expansion' || scene === 'density_significant_figs') {
    // 3D Beaker / Thermal Block
    drawIsoBox(ctx, w * 0.5, h * 0.46, 130, 86, 56, '#38BDF8', '#0284C7', '#0369A1');
    // Rising thermal particles
    for (let i = 0; i < 10; i++) {
      const bx = w * 0.36 + (i % 5) * 28;
      const by = h * 0.66 - (((p * 1.8 + i * 0.18) % 1) * 75);
      ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#BAE6FD';
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      scene === 'density_significant_figs'
        ? 'ρ = m / V  (Aturan Angka Penting)'
        : scene === 'thermal_expansion'
          ? 'ΔL = L₀ · α · ΔT  (Bimetal melengkung)'
          : 'Q_lepas = Q_serap  |  Q = m·c·ΔT + m·L',
      w * 0.5,
      34,
    );
  } else {
    // Biology & Biotechnology 3D Interactive Visualizer (Leaf/Skin/Cell/DNA/Nephron)
    const cx = w * 0.5;
    const cy = h * 0.54;
    if (scene === 'mendel_dihybrid' || scene === 'dna_leukocyte_pcr' || scene === 'gmo_transgenic' || scene === 'biotech_modern') {
      // Animated 3D DNA Double Helix
      for (let i = 0; i < 12; i++) {
        const y = 64 + i * 16;
        const offset = Math.sin(phase * 2 + i * 0.6) * 54;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - offset, y);
        ctx.lineTo(cx + offset, y);
        ctx.stroke();
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(cx - offset, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(cx + offset, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Isometric 3D Biological Organelle / Cell / Leaf Slab
      drawIsoBox(ctx, cx, cy - 28, 170, 56, 76, '#4ADE80', '#16A34A', '#15803D');
      // Animated Chlorophyll / Water / Sweat / ATP molecules
      for (let i = 0; i < 9; i++) {
        const mx = cx - 64 + (i % 5) * 32;
        const my = cy - 16 - (((p * 1.4 + i * 0.22) % 1) * 58);
        ctx.fillStyle = i % 3 === 0 ? '#FDE047' : i % 3 === 1 ? '#38BDF8' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(mx, my, 5 + pulse * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#A7F3D0';
    ctx.font = 'bold 13px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(topic, cx, 32);
  }
}

export function InteractiveVideoExplanationModal({
  open,
  question,
  selectedLabel,
  isCorrect,
  onClose,
}: InteractiveVideoExplanationModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0); // 0..1 over ~9s loop
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const steps = useMemo(
    () => (question.steps && question.steps.length > 0 ? question.steps : [question.explanation]),
    [question.steps, question.explanation],
  );

  // Stop speech synthesis on close or unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setVoiceEnabled(false);
    }
  }, [open]);

  // Reset timeline on new question open
  useEffect(() => {
    if (open) {
      setProgress(0);
      setIsPlaying(true);
    }
  }, [open, question.id]);

  // Voice narration toggle
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (open && voiceEnabled) {
      const utter = new SpeechSynthesisUtterance(
        `${question.topic}. ${steps.join('. ')}. ${question.explanation}`,
      );
      utter.lang = 'id-ID';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    }
  }, [open, voiceEnabled, question.topic, question.explanation, steps]);

  // Smooth Canvas2D animation loop (Zero extra WebGL contexts!)
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      setProgress((prev) => {
        const next = isPlaying ? (prev + dt / 9) % 1 : prev;
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawScene3D(ctx, canvas.width, canvas.height, question.videoScene, next, question.topic);
          }
        }
        return next;
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, isPlaying, question.videoScene, question.topic]);

  if (!open) return null;

  const activeStepIdx = Math.min(steps.length - 1, Math.floor(progress * steps.length));
  const sceneTitle =
    (question.videoScene && SCENE_BADGE_MAP[question.videoScene]) || 'Video Penjelasan 3D Interaktif';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-explain-title"
    >
      <div className="relative w-full max-w-5xl rounded-3xl border border-cyan-400/40 bg-slate-900 text-white shadow-2xl overflow-hidden my-auto">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/80 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{sceneTitle}</span>
            </div>
            <h2 id="video-explain-title" className="font-display text-base sm:text-lg font-bold text-white truncate">
              {question.topic}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup video penjelasan"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white transition shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two-Zone Sandbox Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left / Top: Animated 3D Canvas2D Stage */}
          <div className="lg:col-span-7 bg-slate-950 p-3 sm:p-4 flex flex-col justify-between">
            <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-slate-950">
              <canvas
                ref={canvasRef}
                width={640}
                height={360}
                className="w-full h-auto block aspect-video"
              />
              {typeof isCorrect === 'boolean' && (
                <div
                  className={`absolute top-3 left-3 rounded-xl px-3 py-1 text-xs font-extrabold border ${
                    isCorrect
                      ? 'bg-emerald-500/90 border-emerald-300 text-white'
                      : 'bg-rose-500/90 border-rose-300 text-white'
                  }`}
                >
                  {isCorrect ? 'Jawaban Kamu Tepat!' : 'Yuk Pahami Konsepnya!'}
                  {selectedLabel ? ` · ${selectedLabel}` : ''}
                </div>
              )}
            </div>

            {/* Playback & Scrubber Bar */}
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-3 py-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition shrink-0"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProgress(0);
                  setIsPlaying(true);
                }}
                aria-label="Ulangi dari awal"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(progress * 100)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setProgress(Number(e.target.value) / 100);
                }}
                aria-label="Timeline animasi penjelasan"
                className="flex-1 min-w-[100px] accent-cyan-400 cursor-pointer"
              />

              <span className="font-mono text-xs font-bold tabular-nums text-cyan-300 w-10 text-right shrink-0">
                {Math.round(progress * 100)}%
              </span>

              <button
                type="button"
                onClick={() => setVoiceEnabled((v) => !v)}
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition shrink-0 ${
                  voiceEnabled
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span className="hidden sm:inline">{voiceEnabled ? 'Suara Aktif' : 'Suara'}</span>
              </button>
            </div>
          </div>

          {/* Right / Bottom: Step-by-Step Solution Deck */}
          <div className="lg:col-span-5 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900 p-4 sm:p-5">
            <div className="space-y-3 overflow-y-auto max-h-[340px] pr-1">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Langkah Penyelesaian ({activeStepIdx + 1}/{steps.length})
              </div>

              {steps.map((step, idx) => {
                const active = idx === activeStepIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setProgress((idx + 0.15) / steps.length);
                    }}
                    className={`w-full text-left rounded-2xl border p-3 transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-extrabold tabular-nums ${
                          active ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <p className="text-xs sm:text-sm leading-relaxed font-mono tabular-nums">
                        {step}
                      </p>
                    </div>
                  </button>
                );
              })}

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">
                  Inti Jawaban
                </div>
                <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                  {question.explanation}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center rounded-xl bg-emerald-500 px-5 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-emerald-400 transition"
              >
                Tutup &amp; Lanjut
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
