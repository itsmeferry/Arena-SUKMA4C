import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getAvatarLoadoutRarity } from '../data/shopCatalog';
import type { Avatar3DConfig, AvatarEmote } from '../types/quiz';

export interface AvatarEffectItem {
  mesh: THREE.Object3D;
  angle: number;
  radius: number;
  speed: number;
  baseY: number;
  ampY: number;
  phase: number;
  riseCycle?: boolean;
}

export interface BadgeOrbitItem {
  mesh: THREE.Object3D;
  angle: number;
  radius: number;
  speed: number;
  baseY: number;
  phase: number;
}

export interface DragonFlameParticle {
  mesh: THREE.Object3D;
  phase: number;
  maxDist: number;
  spreadX: number;
  spreadY: number;
  baseScale: number;
}

export interface RobloxRig {
  root: THREE.Group;
  hip: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backPivot: THREE.Group;
  hatAccent?: THREE.Object3D;
  effectGroup?: THREE.Group;
  effectItems?: AvatarEffectItem[];
  effectRing?: THREE.Object3D;
  effectRing2?: THREE.Object3D;
  backWings?: { left: THREE.Object3D; right: THREE.Object3D };
  hasJetpackFlight?: boolean;
  jetpackFlames?: THREE.Mesh[];
  flightMode?: 'viewport' | 'podium';
  rarityTier?: 'common' | 'special' | 'exclusive' | 'rare';
  vfxScale?: number;
  isSnapshot?: boolean;
  overheadRankBadge?: THREE.Object3D;
  petOrbitPivot?: THREE.Group;
  petBody?: THREE.Group;
  petJaw?: THREE.Object3D;
  petWings?: { left: THREE.Object3D; right: THREE.Object3D; flapSpeed: number; flapAmp: number };
  petFloatBaseY?: number;
  dragonFlames?: DragonFlameParticle[];
  badgeOrbitItems?: BadgeOrbitItem[];
}

export interface AvatarInteractState {
  lookX?: number;
  lookY?: number;
  reactStrength?: number;
}

export interface BuildRobloxCharacterOptions {
  orbitBadges?: string[];
  isSnapshot?: boolean;
  frame?: string;
  rankBadge?: number | null;
  flightMode?: 'viewport' | 'podium';
}

const SKIN_HEX_MAP: Record<string, string> = {
  tone_warm: '#F6C89F',
  tone_fair: '#FBE0C8',
  tone_tan: '#D89E6E',
  tone_caramel: '#B47449',
  tone_mint_bot: '#67E8F9',
};

const SHIRT_THEME_MAP: Record<
  string,
  {
    base: string;
    accent: string;
    sleeve: string;
    pattern:
      | 'tee'
      | 'hoodie'
      | 'batik'
      | 'ninja'
      | 'astro'
      | 'scientist'
      | 'superhero'
      | 'sukma_hijau'
      | 'sukma_oranye'
      | 'sukma_batik'
      | 'sukma_pink'
      | 'sukma_pramuka';
  }
> = {
  shirt_sky: { base: '#0284C7', accent: '#E0F2FE', sleeve: '#0369A1', pattern: 'tee' },
  shirt_emerald: { base: '#059669', accent: '#D1FAE5', sleeve: '#047857', pattern: 'tee' },
  shirt_amber: { base: '#D97706', accent: '#FEF3C7', sleeve: '#B45309', pattern: 'tee' },
  shirt_rose: { base: '#E11D48', accent: '#FFE4E6', sleeve: '#BE123C', pattern: 'tee' },
  shirt_sukma_hijau: { base: '#15803D', accent: '#FACC15', sleeve: '#BBF7D0', pattern: 'sukma_hijau' },
  shirt_sukma_oranye: { base: '#EA580C', accent: '#FEF08A', sleeve: '#FEF08A', pattern: 'sukma_oranye' },
  shirt_sukma_batik: { base: '#1E293B', accent: '#F59E0B', sleeve: '#1E293B', pattern: 'sukma_batik' },
  shirt_sukma_pink: { base: '#FBCFE8', accent: '#BE185D', sleeve: '#F9A8D4', pattern: 'sukma_pink' },
  shirt_sukma_pramuka: { base: '#E7C697', accent: '#5D3A1A', sleeve: '#DFB985', pattern: 'sukma_pramuka' },
  shirt_hoodie_purple: { base: '#6D28D9', accent: '#C4B5FD', sleeve: '#5B21B6', pattern: 'hoodie' },
  shirt_batik_gold: { base: '#78350F', accent: '#FBBF24', sleeve: '#92400E', pattern: 'batik' },
  shirt_scientist: { base: '#F8FAFC', accent: '#0284C7', sleeve: '#F1F5F9', pattern: 'scientist' },
  shirt_ninja: { base: '#1E293B', accent: '#EF4444', sleeve: '#0F172A', pattern: 'ninja' },
  shirt_superhero: { base: '#1D4ED8', accent: '#FBBF24', sleeve: '#DC2626', pattern: 'superhero' },
  shirt_astronaut: { base: '#F8FAFC', accent: '#0284C7', sleeve: '#E2E8F0', pattern: 'astro' },
};

const PANTS_HEX_MAP: Record<string, string> = {
  pants_navy: '#1E293B',
  pants_denim: '#2563EB',
  pants_charcoal: '#334155',
  pants_emerald: '#065F46',
  pants_sukma_hijau: '#166534',
  pants_sukma_oranye: '#C2410C',
  pants_sukma_putih: '#F1F5F9',
  pants_sukma_magenta: '#9D174D',
  pants_sukma_coklat: '#4A2C11',
};

export function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export function scheduleNextAfterDraw(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  isSoftwareGl: boolean,
  onReady: () => void,
): () => void {
  let cancelled = false;
  let rafId = 0;
  let timerId = 0;

  if (!isSoftwareGl) {
    rafId = requestAnimationFrame(() => {
      if (!cancelled) onReady();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }

  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  if (isWebGL2) {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (cancelled) {
        if (fence) gl.deleteSync(fence);
        return;
      }
      if (!fence) {
        timerId = window.setTimeout(onReady, 85);
        return;
      }
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.deleteSync(fence);
        timerId = window.setTimeout(() => {
          if (!cancelled) onReady();
        }, 70);
      } else if (status === gl.WAIT_FAILED) {
        gl.deleteSync(fence);
        timerId = window.setTimeout(() => {
          if (!cancelled) onReady();
        }, 90);
      } else {
        timerId = window.setTimeout(poll, 16);
      }
    };
    timerId = window.setTimeout(poll, 16);
  } else {
    gl.finish();
    timerId = window.setTimeout(() => {
      if (!cancelled) onReady();
    }, 85);
  }

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    window.clearTimeout(timerId);
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceTexture(skinHex: string, faceType: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
  ctx.beginPath();
  ctx.ellipse(58, 152, 20, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(198, 152, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (faceType === 'face_cool') {
    // Cool dark sunglasses
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(38, 92, 82, 46, 12);
    ctx.roundRect(136, 92, 82, 46, 12);
    ctx.fill();
    // Bridge & rims
    ctx.fillRect(116, 104, 24, 10);
    ctx.fillRect(24, 102, 18, 9);
    ctx.fillRect(214, 102, 18, 9);
    // Specular shine stripes
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(50, 100, 20, 8);
    ctx.fillRect(148, 100, 20, 8);
    // Confident smirk
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 165, 30, 0.15 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
  } else if (faceType === 'face_star') {
    // Golden star eyes
    const drawStar = (cx: number, cy: number, outerR: number, innerR: number) => {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawStar(82, 114, 24, 11);
    drawStar(174, 114, 24, 11);

    // Big cheerful open smile
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.arc(128, 166, 30, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(128, 184, 15, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (faceType === 'face_wink') {
    // Left eye open
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(82, 114, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(87, 108, 5, 0, Math.PI * 2);
    ctx.fill();

    // Right eye winking arc
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(174, 118, 16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Playful grin
    ctx.beginPath();
    ctx.arc(128, 160, 32, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (faceType === 'face_smile_blush') {
    // Extra sweet big-eye happy blush expression
    ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
    ctx.beginPath();
    ctx.ellipse(54, 150, 24, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(202, 150, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(82, 114, 15, 21, 0, 0, Math.PI * 2);
    ctx.ellipse(174, 114, 15, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(87, 106, 6, 0, Math.PI * 2);
    ctx.arc(179, 106, 6, 0, Math.PI * 2);
    ctx.arc(77, 120, 3, 0, Math.PI * 2);
    ctx.arc(169, 120, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 152, 24, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  } else {
    // face_happy (default classic cheerful Roblox smile)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(82, 114, 14, 19, 0, 0, Math.PI * 2);
    ctx.ellipse(174, 114, 14, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(87, 107, 5.5, 0, Math.PI * 2);
    ctx.arc(179, 107, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 84);
    ctx.quadraticCurveTo(82, 76, 98, 84);
    ctx.moveTo(158, 84);
    ctx.quadraticCurveTo(174, 76, 192, 84);
    ctx.stroke();

    // Smile
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 156, 34, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShirtTexture(shirtId: string): THREE.CanvasTexture {
  const theme = SHIRT_THEME_MAP[shirtId] || SHIRT_THEME_MAP.shirt_sky;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.base;
  ctx.fillRect(0, 0, 256, 256);

  if (theme.pattern === 'sukma_hijau') {
    // Seragam 1 (Senin & Selasa): Mint base collar + green-yellow tartan plaid vest + buttons + MI crest
    ctx.fillStyle = '#15803D';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal & vertical tartan plaid stripes
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(22, 101, 52, 0.55)';
      ctx.fillRect(x, 0, 8, 256);
      ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
      ctx.fillRect(x + 12, 0, 4, 256);
    }
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(22, 101, 52, 0.5)';
      ctx.fillRect(0, y, 256, 8);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.fillRect(0, y + 12, 256, 3);
    }

    // Mint shirt collar V-neck at top
    ctx.fillStyle = '#C8F2C8';
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(178, 0);
    ctx.lineTo(128, 68);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Center placket & 4 green buttons
    ctx.fillStyle = '#14532D';
    ctx.fillRect(126, 68, 4, 188);
    for (const by of [88, 130, 172, 214]) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(128, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // MI school crest on chest (right wearer side -> canvas x=180)
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.moveTo(182, 54);
    ctx.lineTo(208, 66);
    ctx.lineTo(200, 98);
    ctx.lineTo(182, 108);
    ctx.lineTo(164, 98);
    ctx.lineTo(156, 66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (theme.pattern === 'sukma_oranye') {
    // Seragam 2 (Rabu): Yellow shirt V-collar + bright orange/gold plaid vest + dark buttons + MI green crest
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(194, 65, 12, 0.55)';
      ctx.fillRect(x, 0, 8, 256);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.fillRect(x + 12, 0, 5, 256);
    }
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(194, 65, 12, 0.45)';
      ctx.fillRect(0, y, 256, 8);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.6)';
      ctx.fillRect(0, y + 12, 256, 4);
    }

    // Pale yellow shirt collar at top
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(76, 0);
    ctx.lineTo(180, 0);
    ctx.lineTo(128, 70);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C2410C';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Center line & dark brown buttons
    ctx.fillStyle = '#9A3412';
    ctx.fillRect(126, 70, 4, 186);
    for (const by of [90, 132, 174, 216]) {
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(128, by, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Green MI school crest on chest
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.moveTo(182, 54);
    ctx.lineTo(208, 66);
    ctx.lineTo(200, 98);
    ctx.lineTo(182, 108);
    ctx.lineTo(164, 98);
    ctx.lineTo(156, 66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (theme.pattern === 'sukma_batik') {
    // Seragam 3 (Kamis): Vibrant Nusantara colorful batik over deep charcoal navy
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 256, 256);

    const flowerColors = ['#EF4444', '#38BDF8', '#F59E0B', '#10B981', '#EC4899'];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const cx = 26 + col * 51 + (row % 2 === 1 ? 14 : 0);
        const cy = 26 + row * 51;
        const c1 = flowerColors[(row + col) % flowerColors.length];
        const c2 = flowerColors[(row + col + 2) % flowerColors.length];

        // Leaf swirls
        ctx.strokeStyle = c2;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx - 12, cy + 10, 12, 0, Math.PI * 1.3);
        ctx.stroke();

        // 5-petal batik blossom
        ctx.fillStyle = c1;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(a) * 10,
            cy + Math.sin(a) * 10,
            6.5,
            4.5,
            a,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp white & green V-trim collar accent (matching white hijab/collar line)
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(170, 0);
    ctx.lineTo(128, 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (theme.pattern === 'sukma_pink') {
    // Seragam 4 (Jum'at): Soft pastel pink blouse with magenta piping, buttons, and twin front pockets
    ctx.fillStyle = '#FBCFE8';
    ctx.fillRect(0, 0, 256, 256);

    // Magenta center button placket
    ctx.fillStyle = '#F9A8D4';
    ctx.fillRect(114, 0, 28, 256);
    ctx.strokeStyle = '#BE185D';
    ctx.lineWidth = 3;
    ctx.strokeRect(114, -2, 28, 260);

    // V-collar piping in magenta
    ctx.fillStyle = '#FCE7F3';
    ctx.beginPath();
    ctx.moveTo(76, 0);
    ctx.lineTo(180, 0);
    ctx.lineTo(128, 66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#BE185D';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Pearl buttons
    for (const by of [86, 130, 174, 218]) {
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(128, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#BE185D';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Twin front pockets with magenta top trim
    for (const px of [24, 158]) {
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.roundRect(px, 166, 74, 68, 12);
      ctx.fill();
      ctx.fillStyle = '#BE185D';
      ctx.fillRect(px, 166, 74, 9);
    }
  } else if (theme.pattern === 'sukma_pramuka') {
    // Seragam 5 (Sabtu / Pramuka): Khaki tan shirt + dark chocolate shoulder yoke + twin pockets + red-white hasduk
    ctx.fillStyle = '#E7C697';
    ctx.fillRect(0, 0, 256, 256);

    // Dark brown shoulder yoke (kerah bahu coklat pramuka)
    ctx.fillStyle = '#5D3A1A';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 56);
    ctx.quadraticCurveTo(128, 118, 0, 56);
    ctx.closePath();
    ctx.fill();

    // Center placket & buttons
    ctx.fillStyle = '#D4A373';
    ctx.fillRect(118, 86, 20, 170);
    for (const by of [126, 170, 214]) {
      ctx.fillStyle = '#5D3A1A';
      ctx.beginPath();
      ctx.arc(128, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin scout pockets with brown trim
    for (const px of [22, 160]) {
      ctx.fillStyle = '#DEC090';
      ctx.fillRect(px, 152, 74, 72);
      ctx.fillStyle = '#5D3A1A';
      ctx.fillRect(px, 152, 74, 12);
      ctx.strokeStyle = '#8B5E34';
      ctx.lineWidth = 3;
      ctx.strokeRect(px, 152, 74, 72);
    }

    // Flat painted red-white hasduk base behind the 3D hasduk
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(92, 0);
    ctx.lineTo(164, 0);
    ctx.lineTo(136, 126);
    ctx.lineTo(120, 126);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(106, 0);
    ctx.lineTo(150, 0);
    ctx.lineTo(133, 120);
    ctx.lineTo(123, 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(114, 34, 28, 16, 5);
    ctx.fill();
  } else if (theme.pattern === 'batik') {
    // Nusantara gold diamond batik motif
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 5;
    for (let y = 24; y < 256; y += 48) {
      for (let x = 24; x < 256; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 18);
        ctx.lineTo(x + 18, y);
        ctx.lineTo(x, y + 18);
        ctx.lineTo(x - 18, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Gold center placket
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(114, 0, 28, 256);
    ctx.fillStyle = '#FEF3C7';
    for (let y = 36; y < 230; y += 46) {
      ctx.beginPath();
      ctx.arc(128, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.pattern === 'hoodie') {
    // Hoodie drawstrings + star chest patch + kangaroo pocket
    ctx.fillStyle = theme.accent;
    ctx.fillRect(102, 16, 8, 66);
    ctx.fillRect(146, 16, 8, 66);
    // Star emblem
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 32 : 14;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = 128 + Math.cos(a) * r;
      const y = 112 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // Pocket
    ctx.fillStyle = '#4C1D95';
    ctx.beginPath();
    ctx.roundRect(54, 178, 148, 56, 12);
    ctx.fill();
  } else if (theme.pattern === 'ninja') {
    // Cross-strap ninja wrap & red belt
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(20, 10);
    ctx.lineTo(236, 200);
    ctx.moveTo(236, 10);
    ctx.lineTo(20, 200);
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 194, 256, 30);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(108, 190, 40, 38);
  } else if (theme.pattern === 'scientist') {
    // White lab coat over sky-blue shirt & tie
    ctx.fillStyle = '#0284C7';
    ctx.beginPath();
    ctx.moveTo(92, 0);
    ctx.lineTo(164, 0);
    ctx.lineTo(128, 96);
    ctx.closePath();
    ctx.fill();
    // Red tie
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(120, 18);
    ctx.lineTo(136, 18);
    ctx.lineTo(132, 92);
    ctx.lineTo(128, 104);
    ctx.lineTo(124, 92);
    ctx.closePath();
    ctx.fill();
    // Coat lapels & pocket with pens
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 98);
    ctx.lineTo(128, 256);
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(46, 146, 52, 62);
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(54, 134, 8, 24);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(68, 132, 8, 26);
  } else if (theme.pattern === 'superhero') {
    // Red/gold hero chest emblem & gold utility belt
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(128, 46);
    ctx.lineTo(176, 76);
    ctx.lineTo(156, 142);
    ctx.lineTo(128, 156);
    ctx.lineTo(100, 142);
    ctx.lineTo(80, 76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(136, 62);
    ctx.lineTo(114, 100);
    ctx.lineTo(132, 100);
    ctx.lineTo(118, 138);
    ctx.lineTo(148, 94);
    ctx.lineTo(130, 94);
    ctx.closePath();
    ctx.fill();
    // Gold belt
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(0, 198, 256, 26);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(108, 194, 40, 34);
  } else if (theme.pattern === 'astro') {
    // Blue stripes + futuristic chest control unit
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 198, 256, 26);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(68, 62, 120, 88, 12);
    ctx.fill();
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(84, 80, 46, 22);
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(158, 91, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10B981';
    ctx.fillRect(84, 116, 88, 14);
  } else {
    // Sporty tee with collar stripe & lightning/star crest
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(128, 14, 40, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(128, 118, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.base;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4', 128, 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedStudioEnvTex: THREE.CanvasTexture | null = null;

function getSharedStudioEnvTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (sharedStudioEnvTex) return sharedStudioEnvTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, 32);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.45, '#E0F2FE');
  grad.addColorStop(0.7, '#FEF3C7');
  grad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  sharedStudioEnvTex = tex;
  return tex;
}

export function setupAvatarStudioScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  options?: { lowCost?: boolean },
): () => void {
  const skipShadows = isSoftwareGl || Boolean(options?.lowCost);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !skipShadows;
  if (!skipShadows) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  scene.environment = getSharedStudioEnvTexture();

  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0xfef3c7, 0.78);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.75);
  keyLight.position.set(3.2, 5.2, 4.0);
  if (!skipShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.92);
  rimLight.position.set(-3.4, 3.0, -3.5);
  scene.add(rimLight);

  return () => {
    scene.environment = null;
  };
}

const BADGE_ORBIT_META: Record<
  string,
  { color: string; shortLabel: string; motif: 'math' | 'book' | 'science' | 'globe' | 'shield' | 'sport' | 'music' | 'culture' | 'crescent' }
> = {
  matematika: { color: '#6366F1', shortLabel: 'MTK', motif: 'math' },
  'bahasa-indonesia': { color: '#0EA5E9', shortLabel: 'B.IND', motif: 'book' },
  ipas: { color: '#10B981', shortLabel: 'IPAS', motif: 'science' },
  'bahasa-inggris': { color: '#F97316', shortLabel: 'B.ING', motif: 'globe' },
  'pendidikan-pancasila': { color: '#EF4444', shortLabel: 'PKN', motif: 'shield' },
  pjok: { color: '#EAB308', shortLabel: 'PJOK', motif: 'sport' },
  'seni-musik': { color: '#EC4899', shortLabel: 'MUSIK', motif: 'music' },
  'bahasa-jawa': { color: '#D97706', shortLabel: 'JAWA', motif: 'culture' },
  'akidah-akhlak': { color: '#14B8A6', shortLabel: 'AKIDAH', motif: 'crescent' },
  fikih: { color: '#059669', shortLabel: 'FIKIH', motif: 'crescent' },
  'quran-hadis': { color: '#16A34A', shortLabel: 'QURAN', motif: 'book' },
  'bahasa-arab': { color: '#0284C7', shortLabel: 'ARAB', motif: 'crescent' },
  ski: { color: '#8B5CF6', shortLabel: 'SKI', motif: 'crescent' },
  aswaja: { color: '#0D9488', shortLabel: 'ASWAJA', motif: 'shield' },
};

const badgeTextureCache = new Map<string, THREE.CanvasTexture>();

function createSubjectBadgeTexture(badgeKey: string): THREE.CanvasTexture {
  const cached = badgeTextureCache.get(badgeKey);
  if (cached) return cached;

  const meta = BADGE_ORBIT_META[badgeKey] || {
    color: '#0EA5E9',
    shortLabel: badgeKey.slice(0, 5).toUpperCase(),
    motif: 'shield' as const,
  };

  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 192, 192);

  // Outer Gold Shield Background
  ctx.beginPath();
  ctx.moveTo(96, 10);
  ctx.lineTo(172, 34);
  ctx.lineTo(172, 94);
  ctx.quadraticCurveTo(172, 152, 96, 182);
  ctx.quadraticCurveTo(20, 152, 20, 94);
  ctx.lineTo(20, 34);
  ctx.closePath();
  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#92400E';
  ctx.stroke();

  // Inner Colored Crest Field
  ctx.beginPath();
  ctx.moveTo(96, 20);
  ctx.lineTo(162, 41);
  ctx.lineTo(162, 93);
  ctx.quadraticCurveTo(162, 143, 96, 170);
  ctx.quadraticCurveTo(30, 143, 30, 93);
  ctx.lineTo(30, 41);
  ctx.closePath();
  ctx.fillStyle = meta.color;
  ctx.fill();

  // Subtle top highlight sheen
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(96, 54, 48, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distinct Subject Emblem Illustration
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (meta.motif === 'math') {
    // Bold +, -, x, = quadrants
    ctx.font = '900 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+ −', 96, 58);
    ctx.fillText('× =', 96, 88);
  } else if (meta.motif === 'book') {
    // Open book icon
    ctx.beginPath();
    ctx.moveTo(56, 56);
    ctx.quadraticCurveTo(76, 50, 96, 62);
    ctx.quadraticCurveTo(116, 50, 136, 56);
    ctx.lineTo(136, 94);
    ctx.quadraticCurveTo(116, 88, 96, 98);
    ctx.quadraticCurveTo(76, 88, 56, 94);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, 62);
    ctx.lineTo(96, 97);
    ctx.stroke();
  } else if (meta.motif === 'science') {
    // Lab flask
    ctx.beginPath();
    ctx.moveTo(86, 42);
    ctx.lineTo(106, 42);
    ctx.moveTo(90, 42);
    ctx.lineTo(90, 62);
    ctx.lineTo(66, 96);
    ctx.lineTo(126, 96);
    ctx.lineTo(102, 62);
    ctx.lineTo(102, 42);
    ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.moveTo(74, 82);
    ctx.lineTo(118, 82);
    ctx.lineTo(123, 93);
    ctx.lineTo(69, 93);
    ctx.closePath();
    ctx.fill();
  } else if (meta.motif === 'globe') {
    ctx.beginPath();
    ctx.arc(96, 72, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(96, 72, 12, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(70, 72);
    ctx.lineTo(122, 72);
    ctx.stroke();
  } else if (meta.motif === 'sport') {
    // Lightning bolt / speed champion
    ctx.beginPath();
    ctx.moveTo(104, 40);
    ctx.lineTo(74, 74);
    ctx.lineTo(94, 74);
    ctx.lineTo(84, 102);
    ctx.lineTo(118, 66);
    ctx.lineTo(98, 66);
    ctx.closePath();
    ctx.fill();
  } else if (meta.motif === 'music') {
    // Double eighth note
    ctx.beginPath();
    ctx.arc(76, 90, 10, 0, Math.PI * 2);
    ctx.arc(114, 84, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(84, 90);
    ctx.lineTo(84, 52);
    ctx.lineTo(122, 46);
    ctx.lineTo(122, 84);
    ctx.stroke();
  } else if (meta.motif === 'culture') {
    // Javanese gunungan / batik diamond
    ctx.beginPath();
    ctx.moveTo(96, 40);
    ctx.lineTo(124, 74);
    ctx.lineTo(96, 102);
    ctx.lineTo(68, 74);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(96, 72, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (meta.motif === 'crescent') {
    // Crescent moon + star
    ctx.beginPath();
    ctx.arc(92, 72, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(102, 67, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(114, 62, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 5-Point Champion Star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 28 : 12;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = 96 + Math.cos(a) * r;
      const y = 72 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Readable High-Contrast Label Pill Banner
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(18, 112, 156, 42, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 26px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.shortLabel, 96, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  badgeTextureCache.set(badgeKey, tex);
  return tex;
}

const rankBadgeTextureCache = new Map<number, THREE.CanvasTexture>();

function createOverheadRankBadgeTexture(rank: number): THREE.CanvasTexture {
  const cached = rankBadgeTextureCache.get(rank);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 152;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 152);

  const cx = 128;
  const label = `#${rank}`;

  if (rank === 1) {
    // #1: Royal Gold Crowned Crest
    // Outer soft aura glow
    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.75)';
    ctx.shadowBlur = 16;

    // 3-point royal crown above crest
    ctx.beginPath();
    ctx.moveTo(74, 48);
    ctx.lineTo(84, 14);
    ctx.lineTo(108, 34);
    ctx.lineTo(128, 6);
    ctx.lineTo(148, 34);
    ctx.lineTo(172, 14);
    ctx.lineTo(182, 48);
    ctx.closePath();
    const crownGrad = ctx.createLinearGradient(74, 6, 182, 52);
    crownGrad.addColorStop(0, '#FEF08A');
    crownGrad.addColorStop(0.5, '#FACC15');
    crownGrad.addColorStop(1, '#EA580C');
    ctx.fillStyle = crownGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#78350F';
    ctx.stroke();

    // Crown jewels
    const jewels: [number, number, string][] = [
      [84, 14, '#EF4444'],
      [128, 6, '#38BDF8'],
      [172, 14, '#EF4444'],
    ];
    for (const [jx, jy, jHex] of jewels) {
      ctx.beginPath();
      ctx.arc(jx, jy, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = jHex;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#78350F';
      ctx.stroke();
    }

    // Royal Crest Shield Body
    const shieldGrad = ctx.createLinearGradient(56, 44, 200, 142);
    shieldGrad.addColorStop(0, '#FEF08A');
    shieldGrad.addColorStop(0.45, '#FACC15');
    shieldGrad.addColorStop(1, '#D97706');
    ctx.beginPath();
    ctx.moveTo(54, 46);
    ctx.lineTo(202, 46);
    ctx.quadraticCurveTo(202, 108, 128, 142);
    ctx.quadraticCurveTo(54, 108, 54, 46);
    ctx.closePath();
    ctx.fillStyle = shieldGrad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#78350F';
    ctx.stroke();
    ctx.restore();

    // Inner bright trim
    ctx.beginPath();
    ctx.moveTo(64, 54);
    ctx.lineTo(192, 54);
    ctx.quadraticCurveTo(192, 102, 128, 132);
    ctx.quadraticCurveTo(64, 102, 64, 54);
    ctx.closePath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke();

    // Crisp #1 label
    ctx.font = '900 54px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#78350F';
    ctx.strokeText(label, cx, 88);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 88);
  } else if (rank === 2) {
    // #2: Faceted Silver Diamond Crest
    ctx.save();
    ctx.shadowColor = 'rgba(148, 163, 184, 0.7)';
    ctx.shadowBlur = 14;
    const silverGrad = ctx.createLinearGradient(52, 14, 204, 142);
    silverGrad.addColorStop(0, '#FFFFFF');
    silverGrad.addColorStop(0.45, '#E2E8F0');
    silverGrad.addColorStop(1, '#94A3B8');

    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(206, 54);
    ctx.lineTo(182, 118);
    ctx.lineTo(cx, 144);
    ctx.lineTo(74, 118);
    ctx.lineTo(50, 54);
    ctx.closePath();
    ctx.fillStyle = silverGrad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#334155';
    ctx.stroke();
    ctx.restore();

    // Inner diamond accent
    ctx.beginPath();
    ctx.moveTo(cx, 24);
    ctx.lineTo(194, 59);
    ctx.lineTo(174, 112);
    ctx.lineTo(cx, 133);
    ctx.lineTo(82, 112);
    ctx.lineTo(62, 59);
    ctx.closePath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = '900 54px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1E293B';
    ctx.strokeText(label, cx, 80);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 80);
  } else if (rank === 3) {
    // #3: Winged Bronze Champion Shield
    ctx.save();
    ctx.shadowColor = 'rgba(234, 88, 12, 0.6)';
    ctx.shadowBlur = 12;

    const wingGrad = ctx.createLinearGradient(28, 40, 228, 96);
    wingGrad.addColorStop(0, '#FDBA74');
    wingGrad.addColorStop(1, '#C2410C');
    // Left & right wings
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 46, 48);
      ctx.lineTo(cx + side * 98, 34);
      ctx.lineTo(cx + side * 88, 62);
      ctx.lineTo(cx + side * 96, 78);
      ctx.lineTo(cx + side * 52, 92);
      ctx.closePath();
      ctx.fillStyle = wingGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#7C2D12';
      ctx.stroke();
    }

    const bronzeGrad = ctx.createLinearGradient(64, 24, 192, 138);
    bronzeGrad.addColorStop(0, '#FED7AA');
    bronzeGrad.addColorStop(0.5, '#FB923C');
    bronzeGrad.addColorStop(1, '#9A3412');
    ctx.beginPath();
    ctx.moveTo(64, 28);
    ctx.lineTo(192, 28);
    ctx.lineTo(186, 98);
    ctx.lineTo(cx, 140);
    ctx.lineTo(70, 98);
    ctx.closePath();
    ctx.fillStyle = bronzeGrad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#7C2D12';
    ctx.stroke();
    ctx.restore();

    ctx.font = '900 52px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#431407';
    ctx.strokeText(label, cx, 78);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 78);
  } else if (rank <= 5) {
    // #4 - #5: Emerald Hexagon Badge
    const hexGrad = ctx.createLinearGradient(56, 20, 200, 136);
    hexGrad.addColorStop(0, '#34D399');
    hexGrad.addColorStop(1, '#047857');
    ctx.beginPath();
    ctx.moveTo(cx, 18);
    ctx.lineTo(196, 46);
    ctx.lineTo(196, 108);
    ctx.lineTo(cx, 136);
    ctx.lineTo(60, 108);
    ctx.lineTo(60, 46);
    ctx.closePath();
    ctx.fillStyle = hexGrad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = '900 48px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 78);
  } else {
    // #6+: Crisp Sky/Slate Rounded Crest Pill
    const isTop10 = rank <= 10;
    const fillA = isTop10 ? '#38BDF8' : '#475569';
    const fillB = isTop10 ? '#0369A1' : '#1E293B';
    const grad = ctx.createLinearGradient(44, 34, 212, 122);
    grad.addColorStop(0, fillA);
    grad.addColorStop(1, fillB);

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(44, 34, 168, 86, 43);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 46px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, cx, 78);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  rankBadgeTextureCache.set(rank, tex);
  return tex;
}

function createCompositePetRig(petId: string, isSnapshot = false): {
  petOrbitPivot: THREE.Group;
  petBody: THREE.Group;
  petJaw?: THREE.Object3D;
  petWings?: { left: THREE.Object3D; right: THREE.Object3D; flapSpeed: number; flapAmp: number };
  petFloatBaseY: number;
  dragonFlames?: DragonFlameParticle[];
} | null {
  if (!petId || petId === 'pet_none') return null;

  const petOrbitPivot = new THREE.Group();
  const petBody = new THREE.Group();
  petOrbitPivot.add(petBody);

  // ==================== RARE (LANGKA): GIANT FLYING FIRE-BREATHING DRAGON ====================
  if (petId === 'pet_dragon_fire') {
    petBody.position.set(isSnapshot ? 1.08 : 1.56, isSnapshot ? 1.98 : 2.28, 0);
    petBody.rotation.y = Math.PI; // Nose faces -Z tangent of orbit when rotating +Y
    petBody.rotation.z = 0.16;
    petBody.scale.setScalar(isSnapshot ? 1.48 : 2.02);

    const crimsonMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      roughness: 0.32,
      metalness: 0.18,
    });
    const darkCrimsonMat = new THREE.MeshStandardMaterial({
      color: '#991B1B',
      roughness: 0.4,
      metalness: 0.14,
    });
    const goldScaleMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#D97706',
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.5,
    });
    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#F59E0B',
      emissiveIntensity: 1.0,
      roughness: 0.12,
    });

    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.25, 0.5, 3, 0.07), crimsonMat);
    torso.castShadow = true;
    petBody.add(torso);

    const belly = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.09, 0.44, 2, 0.03), goldScaleMat);
    belly.position.set(0, -0.1, 0.01);
    petBody.add(belly);

    // Muscular arched neck + Fierce Head facing +Z
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.22, 0.22, 2, 0.04), crimsonMat);
    neck.position.set(0, 0.12, 0.25);
    neck.rotation.x = -0.38;
    petBody.add(neck);

    const head = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.2, 0.28, 3, 0.05), crimsonMat);
    head.position.set(0, 0.22, 0.37);
    head.castShadow = true;
    petBody.add(head);

    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.11, 0.18, 2, 0.03), darkCrimsonMat);
    snout.position.set(0, 0.21, 0.54);
    petBody.add(snout);

    // Articulated Hinged Lower Jaw
    const petJaw = new THREE.Group();
    petJaw.position.set(0, 0.15, 0.46);
    const jawMesh = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.16, 2, 0.02), darkCrimsonMat);
    jawMesh.position.set(0, -0.02, 0.08);
    petJaw.add(jawMesh);
    petBody.add(petJaw);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.18, 6), goldScaleMat);
      horn.position.set(side * 0.09, 0.35, 0.28);
      horn.rotation.x = -0.8;
      horn.rotation.z = side * -0.22;
      petBody.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), eyeGlowMat);
      eye.position.set(side * 0.11, 0.25, 0.46);
      petBody.add(eye);
    }

    // Long Spiked Dragon Tail behind (-Z)
    const tail1 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.54, 8), darkCrimsonMat);
    tail1.position.set(0, -0.01, -0.46);
    tail1.rotation.x = -Math.PI / 2 + 0.2;
    petBody.add(tail1);

    const tailTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldScaleMat);
    tailTip.position.set(0, 0.06, -0.73);
    petBody.add(tailTip);

    // Dorsal golden spine spikes
    for (let s = 0; s < 4; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 5), goldScaleMat);
      spike.position.set(0, 0.17, 0.14 - s * 0.14);
      petBody.add(spike);
    }

    // Wide Wing Pivots (wider dramatic dragon wingspan)
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#EA580C',
      emissive: '#9A3412',
      emissiveIntensity: 0.34,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.14, 0.1, 0.02);
    const leftPanel = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.032, 0.4, 2, 0.01), wingMat);
    leftPanel.position.set(-0.43, 0, -0.04);
    const leftBone = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.044, 0.055), goldScaleMat);
    leftBone.position.set(-0.43, 0.016, 0.14);
    leftWing.add(leftPanel, leftBone);
    petBody.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.14, 0.1, 0.02);
    const rightPanel = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.032, 0.4, 2, 0.01), wingMat);
    rightPanel.position.set(0.43, 0, -0.04);
    const rightBone = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.044, 0.055), goldScaleMat);
    rightBone.position.set(0.43, 0.016, 0.14);
    rightWing.add(rightPanel, rightBone);
    petBody.add(rightWing);

    // Dramatic Multi-Stage Volumetric 3D Fire Breath projecting forward (+Z)
    const flameAnchor = new THREE.Group();
    flameAnchor.position.set(0, 0.18, 0.64);
    petBody.add(flameAnchor);

    const flameMats = [
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#FACC15',
        emissiveIntensity: 1.45,
        roughness: 0.12,
      }),
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#EA580C',
        emissiveIntensity: 1.25,
        roughness: 0.18,
      }),
      new THREE.MeshStandardMaterial({
        color: '#F87171',
        emissive: '#DC2626',
        emissiveIntensity: 1.1,
        roughness: 0.22,
      }),
    ];

    const dragonFlames: DragonFlameParticle[] = [];
    for (let i = 0; i < 16; i++) {
      const isCone = i % 2 === 0;
      const mesh = new THREE.Mesh(
        isCone ? new THREE.ConeGeometry(0.1, 0.26, 7) : new THREE.SphereGeometry(0.082, 8, 8),
        flameMats[i % flameMats.length],
      );
      if (isCone) {
        mesh.rotation.x = Math.PI / 2;
      }
      flameAnchor.add(mesh);
      dragonFlames.push({
        mesh,
        phase: i / 16,
        maxDist: 0.85 + (i % 4) * 0.16,
        spreadX: ((i % 3) - 1) * 0.14,
        spreadY: (((i + 1) % 3) - 1) * 0.1,
        baseScale: isCone ? 1.38 : 1.16,
      });
    }

    return {
      petOrbitPivot,
      petBody,
      petJaw,
      petWings: { left: leftWing, right: rightWing, flapSpeed: 10.5, flapAmp: 0.65 },
      petFloatBaseY: isSnapshot ? 1.98 : 2.28,
      dragonFlames,
    };
  }

  // ==================== 9 SUBJECT-THEMED COMPANION PETS ====================
  // Scaled cleanly by Rarity Hierarchy: Langka (100% dragon), Eksklusif (~72%), Spesial (~54%)
  // Quadruped pets are grounded beside the avatar with legs; flying pets hover gracefully.
  const isExclusiveCompanion = petId === 'pet_garuda_pkn' || petId === 'pet_camel_pai';
  const companionScale = isExclusiveCompanion
    ? isSnapshot
      ? 1.24
      : 1.48
    : isSnapshot
      ? 1.06
      : 1.2;
  petBody.position.set(-1.12, 1.42, 0.26);
  petBody.rotation.y = 0.35;
  petBody.scale.setScalar(companionScale);

  const addQuadrupedLegs = (
    legColorMat: THREE.Material,
    hoofMat: THREE.Material,
    dx: number,
    dz: number,
    legHeight: number,
    bodyBottomY: number,
  ) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(
          new RoundedBoxGeometry(0.068, legHeight, 0.068, 2, 0.02),
          legColorMat,
        );
        leg.position.set(sx * dx, bodyBottomY - legHeight / 2 + 0.02, sz * dz);
        leg.castShadow = true;
        const hoof = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.045, 0.082, 2, 0.015), hoofMat);
        hoof.position.set(sx * dx, bodyBottomY - legHeight + 0.02, sz * dz + 0.008);
        petBody.add(leg, hoof);
      }
    }
  };

  const darkEyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.32 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FBBF24',
    emissive: '#B45309',
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.4,
  });

  if (petId === 'pet_owl_math') {
    const owlBodyMat = new THREE.MeshStandardMaterial({ color: '#4338CA', roughness: 0.48 });
    const owlBellyMat = new THREE.MeshStandardMaterial({ color: '#E0E7FF', roughness: 0.5 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.38, 0.28, 3, 0.08), owlBodyMat);
    body.castShadow = true;
    const belly = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.24, 0.05, 2, 0.03), owlBellyMat);
    belly.position.set(0, -0.04, 0.13);
    petBody.add(body, belly);

    // Big wise eyes + gold calculator glasses
    for (const s of [-1, 1]) {
      const scl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 14), whiteMat);
      scl.rotation.x = Math.PI / 2;
      scl.position.set(s * 0.075, 0.08, 0.14);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkEyeMat);
      pupil.position.set(s * 0.075, 0.08, 0.16);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 8, 16), goldMat);
      rim.position.set(s * 0.075, 0.08, 0.165);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 5), owlBodyMat);
      tuft.position.set(s * 0.12, 0.22, 0.02);
      tuft.rotation.z = s * -0.3;
      petBody.add(scl, pupil, rim, tuft);
    }
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), goldMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.02, 0.17);
    // Scholar graduation cap
    const capMat = new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.4 });
    const capBoard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.34), capMat);
    capBoard.position.set(0, 0.23, 0);
    const capBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), goldMat);
    capBtn.position.set(0, 0.26, 0);
    petBody.add(beak, capBoard, capBtn);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.16, 0.02, 0);
    const lw = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.24, 0.17, 2, 0.03), owlBodyMat);
    lw.position.set(-0.02, -0.04, 0);
    leftWing.add(lw);
    const rightWing = new THREE.Group();
    rightWing.position.set(0.16, 0.02, 0);
    const rw = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.24, 0.17, 2, 0.03), owlBodyMat);
    rw.position.set(0.02, -0.04, 0);
    rightWing.add(rw);
    petBody.add(leftWing, rightWing);
    petBody.position.set(-1.08, 1.54, 0.25);
    return {
      petOrbitPivot,
      petBody,
      petWings: { left: leftWing, right: rightWing, flapSpeed: 4.5, flapAmp: 0.24 },
      petFloatBaseY: 1.54,
    };
  }

  if (petId === 'pet_chameleon_ipas') {
    const greenMat = new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.38 });
    const limeMat = new THREE.MeshStandardMaterial({ color: '#34D399', roughness: 0.35 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#0891B2',
      emissiveIntensity: 0.65,
      roughness: 0.15,
    });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.22, 0.38, 3, 0.07), greenMat);
    body.castShadow = true;
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.2, 0.2, 3, 0.06), limeMat);
    head.position.set(0, 0.06, 0.22);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5), limeMat);
    crest.position.set(0, 0.19, 0.18);
    crest.rotation.x = -0.45;
    const tailCoil = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.032, 8, 18, Math.PI * 1.45), greenMat);
    tailCoil.position.set(0, 0.04, -0.24);
    tailCoil.rotation.y = Math.PI / 2;
    const scienceGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), crystalMat);
    scienceGem.position.set(0.18, 0.22, 0.08);
    petBody.add(body, head, crest, tailCoil, scienceGem);
    addQuadrupedLegs(greenMat, limeMat, 0.09, 0.12, 0.15, -0.09);

    for (const s of [-1, 1]) {
      const eyeDome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
      eyeDome.position.set(s * 0.11, 0.08, 0.25);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), darkEyeMat);
      pupil.position.set(s * 0.14, 0.08, 0.28);
      petBody.add(eyeDome, pupil);
    }
    const baseY = isSnapshot ? 0.54 : 0.32;
    petBody.position.set(-1.12, baseY, 0.24);
    return { petOrbitPivot, petBody, petFloatBaseY: baseY };
  }

  if (petId === 'pet_dove_indo') {
    const doveMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 });
    const skyWingMat = new THREE.MeshStandardMaterial({ color: '#BAE6FD', roughness: 0.35 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.22, 0.34, 3, 0.08), doveMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), doveMat);
    head.position.set(0, 0.15, 0.14);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 5), goldMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.14, 0.26);
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.04, 0.18, 2, 0.02), skyWingMat);
    tail.position.set(0, 0.02, -0.24);
    tail.rotation.x = 0.25;
    // Story scroll held under dove
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 10), whiteMat);
    scroll.rotation.z = Math.PI / 2;
    scroll.position.set(0, -0.14, 0.04);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.05, 10), goldMat);
    ribbon.rotation.z = Math.PI / 2;
    ribbon.position.set(0, -0.14, 0.04);
    petBody.add(body, head, beak, tail, scroll, ribbon);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), darkEyeMat);
      eye.position.set(s * 0.075, 0.17, 0.22);
      petBody.add(eye);
    }
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.11, 0.05, 0);
    const lw = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.03, 0.18, 2, 0.01), skyWingMat);
    lw.position.set(-0.14, 0, 0);
    leftWing.add(lw);
    const rightWing = new THREE.Group();
    rightWing.position.set(0.11, 0.05, 0);
    const rw = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.03, 0.18, 2, 0.01), skyWingMat);
    rw.position.set(0.14, 0, 0);
    rightWing.add(rw);
    petBody.add(leftWing, rightWing);
    petBody.position.set(-1.08, 1.56, 0.26);
    return {
      petOrbitPivot,
      petBody,
      petWings: { left: leftWing, right: rightWing, flapSpeed: 7.2, flapAmp: 0.45 },
      petFloatBaseY: 1.56,
    };
  }

  if (petId === 'pet_fox_eng') {
    const foxMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.45 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.42 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.22, 0.34, 3, 0.06), foxMat);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.22, 0.24, 3, 0.06), foxMat);
    head.position.set(0, 0.14, 0.16);
    const muzzle = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.1, 0.12, 2, 0.03), whiteMat);
    muzzle.position.set(0, 0.09, 0.29);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), darkEyeMat);
    nose.position.set(0, 0.11, 0.35);
    const scarf = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.075, 0.24, 2, 0.03), scarfMat);
    scarf.position.set(0, 0.04, 0.13);
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.13, 0.3, 3, 0.05), foxMat);
    tail.position.set(0, 0.06, -0.26);
    tail.rotation.x = 0.45;
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), whiteMat);
    tailTip.position.set(0, 0.13, -0.38);
    // Oxford cap
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.07, 0.22, 2, 0.03), scarfMat);
    cap.position.set(0, 0.27, 0.16);
    petBody.add(body, head, muzzle, nose, scarf, tail, tailTip, cap);
    addQuadrupedLegs(foxMat, darkEyeMat, 0.085, 0.11, 0.18, -0.09);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), foxMat);
      ear.position.set(s * 0.09, 0.29, 0.14);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), darkEyeMat);
      eye.position.set(s * 0.07, 0.16, 0.28);
      petBody.add(ear, eye);
    }
    const baseY = isSnapshot ? 0.58 : 0.36;
    petBody.position.set(-1.12, baseY, 0.24);
    return { petOrbitPivot, petBody, petFloatBaseY: baseY };
  }

  if (petId === 'pet_canary_music') {
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35 });
    const pinkMat = new THREE.MeshStandardMaterial({
      color: '#EC4899',
      emissive: '#DB2777',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), yellowMat);
    body.scale.set(0.9, 0.95, 1.15);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), yellowMat);
    head.position.set(0, 0.15, 0.09);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.11, 5), pinkMat);
    crest.position.set(0, 0.27, 0.07);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.065, 5), pinkMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.14, 0.21);
    // Floating 3D music note beside canary
    const noteHead = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), pinkMat);
    noteHead.position.set(0.22, 0.22, 0.05);
    const noteStem = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.022), pinkMat);
    noteStem.position.set(0.25, 0.29, 0.05);
    petBody.add(body, head, crest, beak, noteHead, noteStem);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), darkEyeMat);
      eye.position.set(s * 0.065, 0.17, 0.18);
      petBody.add(eye);
    }
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.13, 0.03, 0);
    const lw = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.025, 0.14, 2, 0.01), pinkMat);
    lw.position.set(-0.11, 0, 0);
    leftWing.add(lw);
    const rightWing = new THREE.Group();
    rightWing.position.set(0.13, 0.03, 0);
    const rw = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.025, 0.14, 2, 0.01), pinkMat);
    rw.position.set(0.11, 0, 0);
    rightWing.add(rw);
    petBody.add(leftWing, rightWing);
    petBody.position.set(-1.06, 1.54, 0.25);
    return {
      petOrbitPivot,
      petBody,
      petWings: { left: leftWing, right: rightWing, flapSpeed: 8.5, flapAmp: 0.48 },
      petFloatBaseY: 1.54,
    };
  }

  if (petId === 'pet_cheetah_pjok') {
    const cheetahMat = new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.42 });
    const spotMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.5 });
    const headbandMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.4 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.22, 0.36, 3, 0.07), cheetahMat);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.21, 0.22, 3, 0.06), cheetahMat);
    head.position.set(0, 0.14, 0.16);
    const headband = new THREE.Mesh(new RoundedBoxGeometry(0.255, 0.055, 0.23, 2, 0.02), headbandMat);
    headband.position.set(0, 0.21, 0.16);
    const chest = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.06, 2, 0.03), whiteMat);
    chest.position.set(0, -0.02, 0.17);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.3, 8), cheetahMat);
    tail.position.set(0, 0.09, -0.25);
    tail.rotation.x = 0.65;
    petBody.add(body, head, headband, chest, tail);
    addQuadrupedLegs(cheetahMat, spotMat, 0.085, 0.12, 0.2, -0.09);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), cheetahMat);
      ear.position.set(s * 0.09, 0.26, 0.13);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), darkEyeMat);
      eye.position.set(s * 0.065, 0.15, 0.27);
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), spotMat);
      spot.position.set(s * 0.12, 0.02, -0.04);
      petBody.add(ear, eye, spot);
    }
    const baseY = isSnapshot ? 0.58 : 0.38;
    petBody.position.set(-1.14, baseY, 0.24);
    return { petOrbitPivot, petBody, petFloatBaseY: baseY };
  }

  if (petId === 'pet_deer_jawa') {
    const deerMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.45 });
    const blangkonMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.45 });
    const sashMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.4 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.2, 0.34, 3, 0.06), deerMat);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.16, 0.12, 2, 0.04), deerMat);
    neck.position.set(0, 0.12, 0.14);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.18, 0.22, 3, 0.06), deerMat);
    head.position.set(0, 0.22, 0.19);
    const blangkon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.09, 12), blangkonMat);
    blangkon.position.set(0, 0.32, 0.17);
    const sash = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.06, 0.12, 2, 0.02), sashMat);
    sash.position.set(0, 0.02, 0.02);
    petBody.add(body, neck, head, blangkon, sash);
    addQuadrupedLegs(deerMat, blangkonMat, 0.08, 0.11, 0.2, -0.08);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 5), deerMat);
      ear.position.set(s * 0.1, 0.29, 0.15);
      ear.rotation.z = s * -0.45;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), darkEyeMat);
      eye.position.set(s * 0.07, 0.23, 0.29);
      petBody.add(ear, eye);
    }
    const baseY = isSnapshot ? 0.58 : 0.38;
    petBody.position.set(-1.12, baseY, 0.24);
    return { petOrbitPivot, petBody, petFloatBaseY: baseY };
  }

  if (petId === 'pet_garuda_pkn') {
    const featherGoldMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#B45309',
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.4,
    });
    const shieldRedMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.35 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.3, 0.28, 3, 0.07), featherGoldMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), featherGoldMat);
    head.position.set(0, 0.2, 0.06);
    const crownCrest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 5), featherGoldMat);
    crownCrest.position.set(0, 0.35, 0.02);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.085, 4), whiteMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.19, 0.21);
    const shield = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.17, 0.05, 2, 0.02), shieldRedMat);
    shield.position.set(0, 0.01, 0.15);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
    star.position.set(0, 0.01, 0.185);
    petBody.add(body, head, crownCrest, beak, shield, star);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), darkEyeMat);
      eye.position.set(s * 0.075, 0.22, 0.17);
      petBody.add(eye);
    }
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.13, 0.06, 0);
    const lw = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.036, 0.22, 2, 0.01), featherGoldMat);
    lw.position.set(-0.2, 0, 0);
    leftWing.add(lw);
    const rightWing = new THREE.Group();
    rightWing.position.set(0.13, 0.06, 0);
    const rw = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.036, 0.22, 2, 0.01), featherGoldMat);
    rw.position.set(0.2, 0, 0);
    rightWing.add(rw);
    petBody.add(leftWing, rightWing);
    petBody.position.set(-1.14, 1.62, 0.24);
    return {
      petOrbitPivot,
      petBody,
      petWings: { left: leftWing, right: rightWing, flapSpeed: 6.4, flapAmp: 0.42 },
      petFloatBaseY: 1.62,
    };
  }

  // Default / pet_camel_pai (Unta Gurun Hikmah — Exclusive Grounded Majestic Camel with Legs)
  const sandMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.48 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.55 });
  const saddleEmeraldMat = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.4 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 0.78,
    roughness: 0.2,
  });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.24, 0.42, 3, 0.07), sandMat);
  body.castShadow = true;
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), sandMat);
  hump.position.set(0, 0.16, -0.02);
  const saddle = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.09, 0.2, 2, 0.02), saddleEmeraldMat);
  saddle.position.set(0, 0.1, -0.02);
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.26, 0.11, 2, 0.03), sandMat);
  neck.position.set(0, 0.16, 0.22);
  neck.rotation.x = 0.26;
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.15, 0.22, 2, 0.04), sandMat);
  head.position.set(0, 0.3, 0.27);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), lanternMat);
  lantern.position.set(0.18, 0.11, 0.03);
  petBody.add(body, hump, saddle, neck, head, lantern);
  addQuadrupedLegs(sandMat, hoofMat, 0.095, 0.145, 0.26, -0.1);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), sandMat);
    ear.position.set(s * 0.075, 0.38, 0.22);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), darkEyeMat);
    eye.position.set(s * 0.07, 0.31, 0.35);
    petBody.add(ear, eye);
  }
  const camelBaseY = isSnapshot ? 0.64 : 0.48;
  petBody.position.set(-1.18, camelBaseY, 0.24);
  return { petOrbitPivot, petBody, petFloatBaseY: camelBaseY };
}

export function buildRobloxCharacter(
  config: Avatar3DConfig,
  options?: BuildRobloxCharacterOptions,
): RobloxRig {
  const skinHex = SKIN_HEX_MAP[config.skinTone] || SKIN_HEX_MAP.tone_warm;
  const shirtTheme = SHIRT_THEME_MAP[config.shirt] || SHIRT_THEME_MAP.shirt_sky;
  const pantsHex = PANTS_HEX_MAP[config.pants] || PANTS_HEX_MAP.pants_navy;

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.42,
    metalness: 0.04,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsHex,
    roughness: 0.58,
    metalness: 0.05,
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: shirtTheme.sleeve,
    roughness: 0.52,
    metalness: 0.06,
  });

  const shirtSideMat = new THREE.MeshStandardMaterial({
    color: shirtTheme.base,
    roughness: 0.52,
    metalness: 0.06,
  });

  const shirtTex = createShirtTexture(config.shirt);
  const shirtFrontMat = new THREE.MeshStandardMaterial({
    map: shirtTex,
    roughness: 0.5,
    metalness: 0.05,
  });

  const faceTex = createFaceTexture(skinHex, config.face);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.36,
    metalness: 0.02,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.38,
    metalness: 0.08,
  });

  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.65,
  });

  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.004
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.004;
  root.add(shadowDisc);

  // Hip pivot sits at top of legs (y = 0.84)
  const hip = new THREE.Group();
  hip.position.set(0, 0.84, 0);
  root.add(hip);

  // Helper for articulated Roblox leg (pivot at hip, bottom at y = -0.84)
  const makeLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0, 0);

    const upperLeg = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.66, 0.4, 4, 0.06), pantsMat);
    upperLeg.position.set(0, -0.34, 0);
    upperLeg.castShadow = true;
    upperLeg.receiveShadow = true;
    pivot.add(upperLeg);

    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.16, 0.46, 3, 0.05), shoeMat);
    shoe.position.set(0, -0.71, 0.03);
    shoe.castShadow = true;
    pivot.add(shoe);

    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.06, 0.48, 2, 0.02), shoeSoleMat);
    sole.position.set(0, -0.81, 0.03);
    pivot.add(sole);

    return pivot;
  };

  const leftLeg = makeLeg(-0.21);
  const rightLeg = makeLeg(0.21);
  hip.add(leftLeg, rightLeg);

  // Torso sits cleanly on hip
  const torso = new THREE.Group();
  torso.position.set(0, 0.02, 0);
  hip.add(torso);

  const torsoMaterials = [
    shirtSideMat, // +x
    shirtSideMat, // -x
    shirtSideMat, // +y
    shirtSideMat, // -y
    shirtFrontMat, // +z (front chest)
    config.shirt === 'shirt_sukma_batik' ? shirtFrontMat : shirtSideMat, // -z
  ];
  const torsoMesh = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.88, 0.48, 4, 0.07), torsoMaterials);
  torsoMesh.position.set(0, 0.44, 0);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // 3D Hasduk (Red-White Neckerchief + Gold Ring) for Pramuka SUKMA uniform
  if (config.shirt === 'shirt_sukma_pramuka') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 });
    const goldRingMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25, metalness: 0.65 });

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 20), redMat);
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.85, 0.04);
    torso.add(collar);

    const whiteTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 4), whiteMat);
    whiteTip.rotation.x = Math.PI;
    whiteTip.rotation.y = Math.PI / 4;
    whiteTip.scale.set(1, 1, 0.25);
    whiteTip.position.set(0, 0.61, 0.255);
    torso.add(whiteTip);

    const redStripe = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.33, 4), redMat);
    redStripe.rotation.x = Math.PI;
    redStripe.rotation.y = Math.PI / 4;
    redStripe.scale.set(1, 1, 0.28);
    redStripe.position.set(0, 0.63, 0.265);
    torso.add(redStripe);

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.075, 14), goldRingMat);
    ring.position.set(0, 0.77, 0.255);
    torso.add(ring);
  }

  // Arms pivot from shoulders
  const isLongSleeveSukma = config.shirt.startsWith('shirt_sukma_');
  const makeArm = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.78, 0);

    const sleeve = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, isLongSleeveSukma ? 0.62 : 0.34, 0.36, 4, 0.06),
      sleeveMat,
    );
    sleeve.position.set(0, isLongSleeveSukma ? -0.27 : -0.14, 0);
    sleeve.castShadow = true;
    pivot.add(sleeve);

    if (isLongSleeveSukma) {
      const cuffHex =
        config.shirt === 'shirt_sukma_pink'
          ? '#BE185D'
          : config.shirt === 'shirt_sukma_pramuka'
            ? '#5D3A1A'
            : config.shirt === 'shirt_sukma_hijau'
              ? '#166534'
              : config.shirt === 'shirt_sukma_oranye'
                ? '#EA580C'
                : '#16A34A';
      const cuff = new THREE.Mesh(
        new RoundedBoxGeometry(0.33, 0.07, 0.37, 2, 0.02),
        new THREE.MeshStandardMaterial({ color: cuffHex, roughness: 0.45 }),
      );
      cuff.position.set(0, -0.57, 0);
      pivot.add(cuff);
    } else {
      const foreArm = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.44, 0.3, 4, 0.07), skinMat);
      foreArm.position.set(0, -0.49, 0);
      foreArm.castShadow = true;
      pivot.add(foreArm);
    }

    const hand = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.16, 0.24, 3, 0.07), skinMat);
    hand.position.set(0, -0.71, 0);
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm(-0.61);
  const rightArm = makeArm(0.61);
  torso.add(leftArm, rightArm);

  // Neck + Head
  const head = new THREE.Group();
  head.position.set(0, 0.94, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.14, 16), skinMat);
  neck.position.set(0, -0.02, 0);
  head.add(neck);

  const headMaterials = [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat, // +z front face
    skinMat,
  ];
  const headMesh = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.64, 0.64, 5, 0.15), headMaterials);
  headMesh.position.set(0, 0.32, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Hair / Hat accessories on head
  let hatAccent: THREE.Object3D | undefined;
  const hatType = config.hairOrHat;

  if (hatType === 'hair_spiky') {
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.68 });
    const hairCap = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.24, 0.68, 4, 0.08), hairMat);
    hairCap.position.set(0, 0.58, -0.02);
    head.add(hairCap);
    const backHair = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.42, 0.22, 3, 0.06), hairMat);
    backHair.position.set(0, 0.38, -0.26);
    head.add(backHair);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), hairMat);
      spike.position.set(i * 0.13, 0.72, 0.04 + Math.abs(i) * -0.03);
      spike.rotation.z = -i * 0.14;
      spike.rotation.x = 0.2;
      head.add(spike);
    }
  } else if (hatType === 'hair_bob') {
    const hairMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.55 });
    const topBob = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.26, 0.72, 4, 0.1), hairMat);
    topBob.position.set(0, 0.56, -0.02);
    const leftSide = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.52, 0.58, 3, 0.06), hairMat);
    leftSide.position.set(-0.34, 0.32, -0.04);
    const rightSide = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.52, 0.58, 3, 0.06), hairMat);
    rightSide.position.set(0.34, 0.32, -0.04);
    const backBob = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.54, 0.2, 3, 0.07), hairMat);
    backBob.position.set(0, 0.32, -0.28);
    head.add(topBob, leftSide, rightSide, backBob);
  } else if (hatType === 'hat_cap') {
    const blueCapMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.45 });
    const redVisorMat = new THREE.MeshStandardMaterial({ color: '#E11D48', roughness: 0.4 });
    const dome = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.28, 0.72, 4, 0.12), blueCapMat);
    dome.position.set(0, 0.62, -0.01);
    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.07, 0.38, 3, 0.03), redVisorMat);
    visor.position.set(0, 0.52, 0.36);
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), redVisorMat);
    button.position.set(0, 0.77, -0.01);
    head.add(dome, visor, button);
  } else if (hatType === 'hat_cat_ears') {
    const bandMat = new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.42 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: '#FBCFE8', roughness: 0.5 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 24, Math.PI), bandMat);
    band.position.set(0, 0.44, 0.02);
    head.add(band);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4), bandMat);
      ear.position.set(side * 0.24, 0.76, 0.03);
      ear.rotation.z = -side * 0.22;
      ear.rotation.y = Math.PI / 4;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), innerEarMat);
      inner.position.set(side * 0.24, 0.75, 0.06);
      inner.rotation.z = -side * 0.22;
      inner.rotation.y = Math.PI / 4;
      head.add(ear, inner);
    }
  } else if (hatType === 'hat_headset') {
    const bandMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35, metalness: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      emissive: '#0891B2',
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.055, 12, 28, Math.PI), bandMat);
    arc.position.set(0, 0.45, 0);
    head.add(arc);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), bandMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.39, 0.33, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 20), glowMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 0.455, 0.33, 0);
      head.add(cup, ring);
    }
  } else if (hatType === 'hat_wizard') {
    const wizMat = new THREE.MeshStandardMaterial({ color: '#5B21B6', roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.3, metalness: 0.45 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 24), wizMat);
    brim.position.set(0, 0.61, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.68, 20), wizMat);
    cone.position.set(0, 0.94, -0.02);
    cone.rotation.z = 0.08;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.09, 20), goldMat);
    band.position.set(0, 0.67, -0.01);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), goldMat);
    star.position.set(0.04, 1.28, -0.02);
    hatAccent = star;
    head.add(brim, cone, band, star);
  } else if (hatType === 'hat_astro') {
    const shellMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.25, metalness: 0.2 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: '#0EA5E9',
      roughness: 0.12,
      metalness: 0.65,
      transparent: true,
      opacity: 0.68,
    });
    const helmet = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.78, 0.8, 5, 0.22), shellMat);
    helmet.position.set(0, 0.35, -0.03);
    // Cut open front feel by putting reflective visor slightly forward of face
    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.44, 0.1, 3, 0.08), visorMat);
    visor.position.set(0, 0.36, 0.36);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), shellMat);
    antenna.position.set(0.36, 0.82, -0.05);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#D97706', emissiveIntensity: 0.5 }),
    );
    tip.position.set(0.36, 0.95, -0.05);
    hatAccent = tip;
    head.add(helmet, visor, antenna, tip);
  } else if (hatType === 'hair_curly') {
    const curlyMat = new THREE.MeshStandardMaterial({ color: '#3B2314', roughness: 0.72 });
    const curls: [number, number, number, number][] = [
      [0, 0.68, 0.04, 0.22],
      [-0.22, 0.66, 0.06, 0.2],
      [0.22, 0.66, 0.06, 0.2],
      [-0.34, 0.52, -0.04, 0.17],
      [0.34, 0.52, -0.04, 0.17],
      [-0.2, 0.6, -0.24, 0.2],
      [0.2, 0.6, -0.24, 0.2],
      [0, 0.62, -0.28, 0.21],
      [-0.32, 0.34, -0.22, 0.16],
      [0.32, 0.34, -0.22, 0.16],
      [0, 0.36, -0.32, 0.19],
    ];
    for (const [x, y, z, r] of curls) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), curlyMat);
      puff.position.set(x, y, z);
      head.add(puff);
    }
  } else if (hatType === 'hat_crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#D97706',
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.76,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: '#E11D48',
      emissive: '#BE123C',
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.19, 16), goldMat);
    base.position.set(0, 0.7, 0);
    head.add(base);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.24, 4), goldMat);
      point.position.set(Math.sin(ang) * 0.28, 0.88, Math.cos(ang) * 0.28);
      head.add(point);
    }
    const accentGroup = new THREE.Group();
    accentGroup.position.set(0, 0.96, 0);
    for (let j = 0; j < 4; j++) {
      const a = (j / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), rubyMat);
      orb.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      accentGroup.add(orb);
    }
    hatAccent = accentGroup;
    head.add(accentGroup);
  }

  // Dedicated 3D Glasses Layer (stacks cleanly with any hair or hat!)
  const glassesType = config.glasses || 'glasses_none';
  if (glassesType === 'glasses_smart') {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.28, metalness: 0.35 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
    });
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 10, 22), frameMat);
      ring.position.set(side * 0.14, 0.35, 0.335);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 18), lensMat);
      lens.position.set(side * 0.14, 0.35, 0.332);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.028, 0.34), frameMat);
      arm.position.set(side * 0.33, 0.36, 0.15);
      head.add(ring, lens, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.026), frameMat);
    bridge.position.set(0, 0.36, 0.34);
    head.add(bridge);
  } else if (glassesType === 'glasses_cool') {
    const shadeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.16, metalness: 0.55 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.3, metalness: 0.4 });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.04, 3, 0.03), shadeMat);
      lens.position.set(side * 0.145, 0.355, 0.338);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.36), rimMat);
      arm.position.set(side * 0.335, 0.36, 0.15);
      head.add(lens, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.035), rimMat);
    bridge.position.set(0, 0.38, 0.34);
    head.add(bridge);
  } else if (glassesType === 'glasses_star') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.22, metalness: 0.65 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      roughness: 0.18,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    for (const side of [-1, 1]) {
      const starFrame = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 5), goldMat);
      starFrame.position.set(side * 0.15, 0.35, 0.338);
      starFrame.rotation.z = Math.PI / 10;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 5), lensMat);
      lens.position.set(side * 0.15, 0.35, 0.334);
      lens.rotation.z = Math.PI / 10;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.028, 0.34), goldMat);
      arm.position.set(side * 0.335, 0.36, 0.15);
      head.add(starFrame, lens, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.03), goldMat);
    bridge.position.set(0, 0.36, 0.34);
    head.add(bridge);
  } else if (glassesType === 'glasses_vr') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.3, metalness: 0.45 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#06B6D4',
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.22, 0.12, 3, 0.04), bodyMat);
    visor.position.set(0, 0.36, 0.34);
    const glowStrip = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.075, 0.04, 2, 0.02), neonMat);
    glowStrip.position.set(0, 0.36, 0.39);
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.09, 0.68, 3, 0.03), bodyMat);
    strap.position.set(0, 0.36, 0.0);
    head.add(visor, glowStrip, strap);
  }

  // Back items attached to torso
  const backPivot = new THREE.Group();
  backPivot.position.set(0, 0.48, -0.26);
  torso.add(backPivot);

  if (config.backItem === 'back_backpack') {
    const bagMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.48 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.38 });
    const mainBag = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.78, 0.34, 4, 0.09), bagMat);
    mainBag.position.set(0, 0.02, -0.16);
    mainBag.castShadow = true;
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.34, 0.16, 3, 0.05), trimMat);
    pocket.position.set(0, -0.14, -0.32);
    backPivot.add(mainBag, pocket);
  } else if (config.backItem === 'back_cape') {
    const capeMat = new THREE.MeshStandardMaterial({
      color: '#E11D48',
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const claspMat = new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.3, metalness: 0.5 });
    const cape = new THREE.Mesh(new RoundedBoxGeometry(0.94, 1.24, 0.07, 2, 0.025), capeMat);
    cape.position.set(0, -0.22, -0.14);
    cape.rotation.x = 0.18;
    cape.castShadow = true;
    const claspL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), claspMat);
    claspL.position.set(-0.32, 0.36, 0.02);
    const claspR = claspL.clone();
    claspR.position.x = 0.32;
    backPivot.add(cape, claspL, claspR);
  }

  let backWings: { left: THREE.Object3D; right: THREE.Object3D } | undefined;
  let hasJetpackFlight = false;
  let jetpackFlames: THREE.Mesh[] | undefined;

  if (config.backItem === 'back_wings') {
    const goldWingMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      roughness: 0.22,
      metalness: 0.62,
      emissive: '#B45309',
      emissiveIntensity: 0.26,
    });
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.22, 0.12, -0.05);
    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.22, 0.12, -0.05);

    for (const [side, pivot] of [
      [-1, leftWingPivot],
      [1, rightWingPivot],
    ] as const) {
      const upper = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.36, 0.075, 3, 0.035), goldWingMat);
      upper.position.set(side * 0.54, 0.2, -0.04);
      upper.rotation.z = side * 0.36;
      upper.rotation.y = -side * 0.14;
      const lower = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.27, 0.06, 3, 0.03), goldWingMat);
      lower.position.set(side * 0.4, -0.1, -0.04);
      lower.rotation.z = side * 0.14;
      lower.rotation.y = -side * 0.14;
      pivot.add(upper, lower);
      backPivot.add(pivot);
    }
    backWings = { left: leftWingPivot, right: rightWingPivot };
  } else if (config.backItem === 'back_jetpack') {
    hasJetpackFlight = true;
    jetpackFlames = [];
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.18, metalness: 0.82 });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#D97706',
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.65,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.42 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    const innerFlameMat = new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#F59E0B',
      emissiveIntensity: 1.4,
      roughness: 0.12,
    });

    const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.44, 0.2, 3, 0.05), darkMat);
    bridge.position.set(0, 0.04, -0.11);
    backPivot.add(bridge);

    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.78, 16), chromeMat);
      tank.position.set(side * 0.25, 0.06, -0.22);
      tank.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), goldTrimMat);
      cap.position.set(side * 0.25, 0.45, -0.22);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.08, 16), goldTrimMat);
      band.position.set(side * 0.25, 0.12, -0.22);
      const wingFin = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.18, 0.04, 2, 0.02), goldTrimMat);
      wingFin.position.set(side * 0.44, 0.14, -0.22);
      wingFin.rotation.z = side * 0.36;
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.2, 12), darkMat);
      nozzle.position.set(side * 0.25, -0.39, -0.22);

      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.44, 12), flameMat);
      outerFlame.rotation.x = Math.PI;
      outerFlame.position.set(side * 0.25, -0.62, -0.22);
      const coreFlame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 10), innerFlameMat);
      coreFlame.rotation.x = Math.PI;
      coreFlame.position.set(side * 0.25, -0.55, -0.22);

      backPivot.add(tank, cap, band, wingFin, nozzle, outerFlame, coreFlame);
      jetpackFlames.push(outerFlame, coreFlame);
    }
  } else if (config.backItem === 'back_guitar') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.3, metalness: 0.25 });
    const neckMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.38 });
    const pickMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 });
    const guitarGroup = new THREE.Group();
    guitarGroup.position.set(0.06, 0.12, -0.14);
    guitarGroup.rotation.z = -0.58;
    guitarGroup.scale.setScalar(1.25);
    const lowerBody = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.42, 0.1, 3, 0.04), bodyMat);
    lowerBody.position.set(0, -0.22, 0);
    const upperBody = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.28, 0.1, 3, 0.04), bodyMat);
    upperBody.position.set(0, 0.02, 0);
    const pickguard = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.26, 0.03, 2, 0.02), pickMat);
    pickguard.position.set(0.06, -0.16, -0.05);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, 0.06), neckMat);
    neck.position.set(0, 0.45, 0);
    const headstock = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.16, 0.07, 2, 0.02), bodyMat);
    headstock.position.set(0, 0.82, 0);
    guitarGroup.add(lowerBody, upperBody, pickguard, neck, headstock);
    backPivot.add(guitarGroup);
  }

  // Unified Rarity VFX & Size Scaling anchored to:
  // Langka (rare) = 100% (1.0), Eksklusif (exclusive) = 55% (0.55), Spesial (special) = 32% (0.32), Biasa = 0%
  const frameVal = options?.frame || 'frame_default';
  const loadoutRarity = getAvatarLoadoutRarity(config, frameVal);
  const rarityTier = loadoutRarity.tier;
  const vfxScale = loadoutRarity.vfxScale;

  // Theme-Matched 3D Animated Effects (scaled cleanly by vfxScale)
  let effectGroup: THREE.Group | undefined;
  let effectItems: AvatarEffectItem[] | undefined;
  let effectRing: THREE.Object3D | undefined;
  let effectRing2: THREE.Object3D | undefined;

  if (config.shirt.startsWith('shirt_sukma_')) {
    effectGroup = new THREE.Group();
    effectItems = [];
    root.add(effectGroup);

    const sukmaScale = Math.max(0.32, vfxScale);
    const sukmaRingRadius = 0.68 + 0.3 * sukmaScale;
    const sukmaRingTube = 0.011 + 0.016 * sukmaScale;
    const sukmaSpeedMul = 0.68 + 0.52 * sukmaScale;
    const sukmaAmpMul = 0.55 + 0.6 * sukmaScale;
    const sukmaParticleScale = 0.48 + 0.56 * sukmaScale;
    const sukmaGlowIntensity = 0.35 + 0.55 * sukmaScale;

    if (config.shirt === 'shirt_sukma_hijau') {
      const leafMat = new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#16A34A',
        emissiveIntensity: sukmaGlowIntensity * 0.75,
        roughness: 0.25,
      });
      const sparkleMat = new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#EAB308',
        emissiveIntensity: sukmaGlowIntensity,
        roughness: 0.2,
      });
      const ringGeo = new THREE.TorusGeometry(sukmaRingRadius, sukmaRingTube, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#4ADE80',
        emissive: '#16A34A',
        emissiveIntensity: sukmaGlowIntensity * 0.8,
        transparent: true,
        opacity: 0.52 + 0.3 * sukmaScale,
      });
      effectRing = new THREE.Mesh(ringGeo, ringMat);
      effectRing.rotation.x = Math.PI / 2;
      effectRing.position.y = 0.08;
      effectGroup.add(effectRing);

      const count = rarityTier === 'rare' ? 8 : rarityTier === 'exclusive' ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const isSparkle = i % 2 === 1;
        const geo = isSparkle
          ? new THREE.OctahedronGeometry(0.068 * sukmaParticleScale, 0)
          : new THREE.OctahedronGeometry(0.092 * sukmaParticleScale, 0);
        const mesh = new THREE.Mesh(geo, isSparkle ? sparkleMat : leafMat);
        if (!isSparkle) mesh.scale.set(1.2, 0.45, 0.8);
        const angle = (i / count) * Math.PI * 2;
        const radius = sukmaRingRadius + 0.04 + (i % 2) * 0.1 * sukmaScale;
        const baseY = 0.62 + (i % 4) * 0.36;
        mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        effectGroup.add(mesh);
        effectItems.push({
          mesh,
          angle,
          radius,
          speed: 1.25 * sukmaSpeedMul,
          baseY,
          ampY: 0.14 * sukmaAmpMul,
          phase: i * 0.8,
        });
      }
    } else if (config.shirt === 'shirt_sukma_oranye') {
      const orbMat = new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F97316',
        emissiveIntensity: sukmaGlowIntensity,
        roughness: 0.15,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#EA580C',
        emissiveIntensity: sukmaGlowIntensity * 0.85,
        roughness: 0.2,
      });
      const ringGeo = new THREE.TorusGeometry(sukmaRingRadius, sukmaRingTube, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#EA580C',
        emissiveIntensity: sukmaGlowIntensity * 0.85,
        transparent: true,
        opacity: 0.54 + 0.3 * sukmaScale,
      });
      effectRing = new THREE.Mesh(ringGeo, ringMat);
      effectRing.rotation.x = Math.PI / 2;
      effectRing.position.y = 0.1;
      effectGroup.add(effectRing);

      const count = rarityTier === 'rare' ? 9 : rarityTier === 'exclusive' ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry((i % 2 === 0 ? 0.064 : 0.048) * sukmaParticleScale, 10, 10),
          i % 2 === 0 ? orbMat : glowMat,
        );
        const angle = (i / count) * Math.PI * 2;
        const radius = sukmaRingRadius + 0.03 + (i % 3) * 0.08 * sukmaScale;
        const baseY = 0.55 + (i % 3) * 0.46;
        mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        effectGroup.add(mesh);
        effectItems.push({
          mesh,
          angle,
          radius,
          speed: 1.55 * sukmaSpeedMul,
          baseY,
          ampY: 0.18 * sukmaAmpMul,
          phase: i * 0.9,
        });
      }
    } else if (config.shirt === 'shirt_sukma_batik') {
      const palette = ['#EF4444', '#38BDF8', '#FACC15', '#10B981', '#EC4899'];
      const mats = palette.map(
        (hex) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: sukmaGlowIntensity * 0.85,
            roughness: 0.2,
          }),
      );
      const ringGeo = new THREE.TorusGeometry(sukmaRingRadius + 0.02, sukmaRingTube, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#F59E0B',
        emissiveIntensity: sukmaGlowIntensity * 0.75,
        transparent: true,
        opacity: 0.54 + 0.3 * sukmaScale,
      });
      effectRing = new THREE.Mesh(ringGeo, ringMat);
      effectRing.rotation.x = Math.PI / 2;
      effectRing.position.y = 0.09;
      effectGroup.add(effectRing);

      const count = rarityTier === 'rare' ? 10 : 6;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.072 * sukmaParticleScale, 0),
          mats[i % mats.length],
        );
        const angle = (i / count) * Math.PI * 2;
        const radius = sukmaRingRadius + 0.05 + (i % 2) * 0.1 * sukmaScale;
        const baseY = 0.52 + (i % 5) * 0.32;
        mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        effectGroup.add(mesh);
        effectItems.push({
          mesh,
          angle,
          radius,
          speed: 1.45 * sukmaSpeedMul,
          baseY,
          ampY: 0.16 * sukmaAmpMul,
          phase: i * 0.65,
        });
      }
    } else if (config.shirt === 'shirt_sukma_pink') {
      const petalMat1 = new THREE.MeshStandardMaterial({
        color: '#F472B6',
        emissive: '#DB2777',
        emissiveIntensity: sukmaGlowIntensity * 0.75,
        roughness: 0.3,
      });
      const petalMat2 = new THREE.MeshStandardMaterial({
        color: '#FBCFE8',
        emissive: '#F472B6',
        emissiveIntensity: sukmaGlowIntensity * 0.8,
        roughness: 0.25,
      });
      const ringGeo = new THREE.TorusGeometry(sukmaRingRadius, sukmaRingTube, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#F472B6',
        emissive: '#DB2777',
        emissiveIntensity: sukmaGlowIntensity * 0.75,
        transparent: true,
        opacity: 0.5 + 0.3 * sukmaScale,
      });
      effectRing = new THREE.Mesh(ringGeo, ringMat);
      effectRing.rotation.x = Math.PI / 2;
      effectRing.position.y = 0.09;
      effectGroup.add(effectRing);

      const count = rarityTier === 'rare' ? 10 : rarityTier === 'exclusive' ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.07 * sukmaParticleScale, 8, 8),
          i % 2 === 0 ? petalMat1 : petalMat2,
        );
        mesh.scale.set(1.25, 0.35, 0.95);
        const angle = (i / count) * Math.PI * 2;
        const radius = sukmaRingRadius + 0.02 + (i % 3) * 0.08 * sukmaScale;
        const baseY = 0.55 + (i % 4) * 0.36;
        mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        effectGroup.add(mesh);
        effectItems.push({
          mesh,
          angle,
          radius,
          speed: 1.1 * sukmaSpeedMul,
          baseY,
          ampY: 0.2 * sukmaAmpMul,
          phase: i * 0.72,
        });
      }
    } else if (config.shirt === 'shirt_sukma_pramuka') {
      const emberMat = new THREE.MeshStandardMaterial({
        color: '#F97316',
        emissive: '#EA580C',
        emissiveIntensity: sukmaGlowIntensity,
        roughness: 0.2,
      });
      const starMat = new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#CA8A04',
        emissiveIntensity: sukmaGlowIntensity * 0.85,
        roughness: 0.2,
      });
      const ringGeo = new THREE.TorusGeometry(sukmaRingRadius + 0.02, sukmaRingTube, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#B45309',
        emissiveIntensity: sukmaGlowIntensity * 0.8,
        transparent: true,
        opacity: 0.54 + 0.3 * sukmaScale,
      });
      effectRing = new THREE.Mesh(ringGeo, ringMat);
      effectRing.rotation.x = Math.PI / 2;
      effectRing.position.y = 0.09;
      effectGroup.add(effectRing);

      const count = rarityTier === 'rare' ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const isStar = i % 2 === 0;
        const mesh = new THREE.Mesh(
          isStar
            ? new THREE.OctahedronGeometry(0.075 * sukmaParticleScale, 0)
            : new THREE.ConeGeometry(0.056 * sukmaParticleScale, 0.125 * sukmaParticleScale, 5),
          isStar ? starMat : emberMat,
        );
        const angle = (i / count) * Math.PI * 2;
        const radius = sukmaRingRadius + 0.04 + (i % 2) * 0.1 * sukmaScale;
        const baseY = 0.45 + (i % 4) * 0.38;
        mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        effectGroup.add(mesh);
        effectItems.push({
          mesh,
          angle,
          radius,
          speed: 1.35 * sukmaSpeedMul,
          baseY,
          ampY: 0.22 * sukmaAmpMul,
          phase: i * 0.85,
          riseCycle: !isStar,
        });
      }
    }
  }

  if (!config.shirt.startsWith('shirt_sukma_') && rarityTier !== 'common' && vfxScale > 0) {
    effectGroup = new THREE.Group();
    effectItems = [];
    root.add(effectGroup);

    const isMagmaTheme =
      config.pet === 'pet_dragon_fire' ||
      config.background === 'bg_dragon_lair' ||
      frameVal === 'frame_dragon_fire';
    const isCyberTheme =
      frameVal === 'frame_neon_cyber' ||
      config.glasses === 'glasses_vr' ||
      config.hairOrHat === 'hat_astro' ||
      config.shirt === 'shirt_astronaut';

    const primaryHex = isMagmaTheme
      ? '#F97316'
      : isCyberTheme
        ? '#06B6D4'
        : loadoutRarity.primaryHex;
    const secondaryHex = isMagmaTheme
      ? '#EF4444'
      : isCyberTheme
        ? '#38BDF8'
        : loadoutRarity.secondaryHex;

    // Explicit Rarity Hierarchy Scaling: Langka (1.0), Eksklusif (0.55), Spesial (0.32)
    const ringRadius = 0.68 + 0.34 * vfxScale;
    const ringTube = 0.009 + 0.019 * vfxScale;
    const ringMat = new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.25 + 0.65 * vfxScale,
      transparent: true,
      opacity: 0.44 + 0.42 * vfxScale,
    });
    effectRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, ringTube, 8, 36),
      ringMat,
    );
    effectRing.rotation.x = Math.PI / 2;
    effectRing.position.y = 0.09;
    effectGroup.add(effectRing);

    if (rarityTier === 'rare') {
      const ring2Mat = new THREE.MeshStandardMaterial({
        color: secondaryHex,
        emissive: secondaryHex,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0.76,
      });
      effectRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 8, 36), ring2Mat);
      effectRing2.rotation.x = Math.PI / 2 - 0.22;
      effectRing2.position.y = 0.24;
      effectGroup.add(effectRing2);
    }

    const gemCount = rarityTier === 'rare' ? 12 : rarityTier === 'exclusive' ? 7 : 4;
    const gemRadius = 0.036 + 0.052 * vfxScale;
    const matA = new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.28 + 0.65 * vfxScale,
      roughness: 0.2,
    });
    const matB = new THREE.MeshStandardMaterial({
      color: secondaryHex,
      emissive: secondaryHex,
      emissiveIntensity: 0.24 + 0.58 * vfxScale,
      roughness: 0.22,
    });

    for (let i = 0; i < gemCount; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(gemRadius, 0),
        i % 2 === 0 ? matA : matB,
      );
      const angle = (i / gemCount) * Math.PI * 2;
      const radius = 0.72 + 0.34 * vfxScale + (i % 2) * (0.14 * vfxScale);
      const baseY = 0.56 + (i % 4) * 0.38;
      mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
      effectGroup.add(mesh);
      effectItems.push({
        mesh,
        angle,
        radius,
        speed: 0.68 + 1.12 * vfxScale,
        baseY,
        ampY: 0.06 + 0.16 * vfxScale,
        phase: i * 0.7,
        riseCycle: rarityTier === 'rare' && i % 3 === 0,
      });
    }
  } else if (rarityTier === 'rare' && effectGroup && effectItems) {
    // Boost SUKMA shirt effects to 100% Langka tier when paired with a Rare item
    const boostMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#F59E0B',
      emissiveIntensity: 0.9,
      roughness: 0.18,
    });
    effectRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.022, 8, 36), boostMat);
    effectRing2.rotation.x = Math.PI / 2 - 0.18;
    effectRing2.position.y = 0.22;
    effectGroup.add(effectRing2);
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.084, 0), boostMat);
      const angle = (i / 4) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 1.12, 0.65 + i * 0.35, Math.sin(angle) * 1.12);
      effectGroup.add(mesh);
      effectItems.push({
        mesh,
        angle,
        radius: 1.12,
        speed: 1.85,
        baseY: 0.65 + i * 0.35,
        ampY: 0.22,
        phase: i * 1.1,
        riseCycle: true,
      });
    }
  }

  // ==================== 3D PET COMPANION (ONLY WHEN PURCHASED & EQUIPPED) ====================
  const petParts = config.pet && config.pet !== 'pet_none'
    ? createCompositePetRig(config.pet, Boolean(options?.isSnapshot))
    : null;
  if (petParts) {
    root.add(petParts.petOrbitPivot);
  }

  // ==================== FLOATING RANK CREST ABOVE AVATAR HEAD ====================
  let overheadRankBadge: THREE.Object3D | undefined;
  if (!options?.isSnapshot && options?.rankBadge && options.rankBadge > 0) {
    const tex = createOverheadRankBadgeTexture(options.rankBadge);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const badgeHeightY =
      hatType === 'hat_wizard'
        ? 3.48
        : hatType === 'hat_crown' || hatType === 'hat_astro'
          ? 3.28
          : hatType === 'hair_spiky' ||
              hatType === 'hair_curly' ||
              hatType === 'hat_cat_ears' ||
              hatType === 'hat_cap' ||
              hatType === 'hat_headset'
            ? 3.06
            : 2.92;
    const badgeGroup = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.46), mat);
    badgeGroup.add(plate);
    badgeGroup.position.set(0, badgeHeightY, 0);
    badgeGroup.userData.baseY = badgeHeightY;
    root.add(badgeGroup);
    overheadRankBadge = badgeGroup;
  }

  // ==================== 3D ORBITING ACHIEVEMENT BADGES (USED ONLY ON GIFT SHARE MODAL) ====================
  let badgeOrbitItems: BadgeOrbitItem[] | undefined;
  const rawOrbitBadges = !options?.isSnapshot && options?.orbitBadges ? options.orbitBadges.slice(0, 10) : [];
  if (rawOrbitBadges.length > 0) {
    const badgeGroup = new THREE.Group();
    root.add(badgeGroup);
    badgeOrbitItems = [];
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#CA8A04',
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.55,
    });

    rawOrbitBadges.forEach((badgeKey, idx) => {
      const badgeTex = createSubjectBadgeTexture(badgeKey);
      const faceMat = new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        side: THREE.DoubleSide,
      });

      const coinGroup = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 24), goldRimMat);
      const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), faceMat);
      frontPlate.position.z = 0.015;
      const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), faceMat);
      backPlate.position.z = -0.015;
      backPlate.rotation.y = Math.PI;
      coinGroup.add(rim, frontPlate, backPlate);

      const angle = (idx / rawOrbitBadges.length) * Math.PI * 2;
      const radius = 1.24 + (idx % 2) * 0.12;
      const baseY = 0.98 + (idx % 3) * 0.34;
      coinGroup.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
      badgeGroup.add(coinGroup);

      badgeOrbitItems!.push({
        mesh: coinGroup,
        angle,
        radius,
        speed: 0.62,
        baseY,
        phase: idx * 0.85,
      });
    });
  }

  return {
    root,
    hip,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backPivot,
    hatAccent,
    effectGroup,
    effectItems,
    effectRing,
    effectRing2,
    backWings,
    hasJetpackFlight,
    jetpackFlames,
    flightMode: options?.flightMode || 'viewport',
    rarityTier,
    vfxScale,
    isSnapshot: Boolean(options?.isSnapshot),
    overheadRankBadge,
    petOrbitPivot: petParts?.petOrbitPivot,
    petBody: petParts?.petBody,
    petJaw: petParts?.petJaw,
    petWings: petParts?.petWings,
    petFloatBaseY: petParts?.petFloatBaseY,
    dragonFlames: petParts?.dragonFlames,
    badgeOrbitItems,
  };
}

export function animateRobloxRig(
  rig: RobloxRig,
  emote: AvatarEmote,
  elapsed: number,
  dt: number,
  phaseOffset = 0,
  interact?: AvatarInteractState,
): void {
  const t = elapsed + phaseOffset;
  const lambda = 10;
  const lookX = interact?.lookX ?? 0;
  const lookY = interact?.lookY ?? 0;
  const reactStrength = Math.max(0, Math.min(1, interact?.reactStrength ?? 0));

  let targetHipX = 0;
  let targetHipY = 0.84;
  let targetHipZ = 0;
  let targetHipRotX = 0;
  let targetHipRotZ = 0;
  let targetTorsoRotX = 0;
  let targetTorsoRotY = 0;
  let targetTorsoRotZ = 0;
  let targetHeadRotX = 0;
  let targetHeadRotY = 0;
  let targetHeadRotZ = 0;
  let targetLeftArmX = 0;
  let targetLeftArmZ = 0.08;
  let targetRightArmX = 0;
  let targetRightArmZ = -0.08;
  let targetLeftLegX = 0;
  let targetRightLegX = 0;
  let targetBackRotX = 0;

  if (emote === 'wave') {
    targetHipY = 0.84 + Math.sin(t * 3.2) * 0.024;
    targetHeadRotZ = -0.08 + Math.sin(t * 2.5) * 0.05;
    targetHeadRotY = Math.sin(t * 1.4) * 0.12 + lookX * 0.25;
    targetHeadRotX = lookY * 0.18;
    targetLeftArmX = Math.sin(t * 2.4) * 0.1;
    targetLeftArmZ = 0.12;
    targetRightArmX = -2.35;
    targetRightArmZ = -0.38 + Math.sin(t * 7.8) * 0.36;
    targetBackRotX = Math.sin(t * 3.2) * 0.08;
  } else if (emote === 'dance') {
    const beat = t * 6.6;
    targetHipY = 0.84 + Math.abs(Math.sin(beat)) * 0.13;
    targetTorsoRotY = Math.sin(beat * 0.5) * 0.32;
    targetTorsoRotX = Math.sin(beat) * 0.09;
    targetTorsoRotZ = Math.cos(beat * 0.5) * 0.06;
    targetHeadRotZ = Math.sin(beat * 0.5) * 0.15;
    targetHeadRotY = -Math.sin(beat * 0.5) * 0.16 + lookX * 0.18;
    targetHeadRotX = lookY * 0.15;
    targetLeftArmX = Math.sin(beat) * 1.18 - 0.55;
    targetLeftArmZ = 0.3 + Math.abs(Math.cos(beat)) * 0.24;
    targetRightArmX = -Math.sin(beat) * 1.18 - 0.55;
    targetRightArmZ = -0.3 - Math.abs(Math.cos(beat)) * 0.24;
    targetLeftLegX = Math.sin(beat) * 0.44;
    targetRightLegX = -Math.sin(beat) * 0.44;
    targetBackRotX = 0.14 + Math.abs(Math.sin(beat)) * 0.18;
  } else if (emote === 'cheer') {
    const hop = Math.abs(Math.sin(t * 5.4));
    targetHipY = 0.84 + hop * 0.2;
    targetTorsoRotX = -0.06;
    targetHeadRotZ = Math.sin(t * 4) * 0.08;
    targetHeadRotY = lookX * 0.22;
    targetHeadRotX = -0.06 + lookY * 0.18;
    targetLeftArmX = -2.55 + Math.sin(t * 7.2) * 0.18;
    targetLeftArmZ = 0.34;
    targetRightArmX = -2.55 - Math.sin(t * 7.2) * 0.18;
    targetRightArmZ = -0.34;
    targetLeftLegX = hop * 0.2;
    targetRightLegX = -hop * 0.14;
    targetBackRotX = 0.22 + hop * 0.18;
  } else if (emote === 'emote_kicau_mania') {
    // Viral Kicau Mania Dance: cheerful bird-wing flaps, snappy head tilts & bouncy shuffle
    const b = t * 7.8;
    targetHipY = 0.84 + Math.abs(Math.sin(b)) * 0.16;
    targetHipX = Math.sin(b * 0.5) * 0.14;
    targetTorsoRotY = Math.sin(b * 0.5) * 0.26;
    targetTorsoRotZ = Math.cos(b * 0.5) * 0.12;
    targetHeadRotZ = Math.sin(b) * 0.22;
    targetHeadRotY = Math.cos(b * 0.5) * 0.24 + lookX * 0.15;
    targetHeadRotX = Math.sin(b * 2) * 0.1 + lookY * 0.1;
    targetLeftArmX = -0.45 + Math.sin(b) * 0.35;
    targetLeftArmZ = 0.85 + Math.sin(b * 2) * 0.42;
    targetRightArmX = -0.45 + Math.sin(b) * 0.35;
    targetRightArmZ = -0.85 - Math.sin(b * 2) * 0.42;
    targetLeftLegX = Math.sin(b) * 0.48;
    targetRightLegX = -Math.sin(b) * 0.48;
    targetBackRotX = 0.16 + Math.abs(Math.sin(b)) * 0.18;
  } else if (emote === 'emote_pacu_aura') {
    // Viral Pacu Jalur Aura Dance: rhythmic alternating paddle sweeps & confident lean
    const p = t * 5.6;
    const sweep = Math.sin(p);
    targetHipY = 0.84 + Math.abs(Math.cos(p)) * 0.11;
    targetTorsoRotY = sweep * 0.42;
    targetTorsoRotX = 0.12 + Math.abs(sweep) * 0.08;
    targetTorsoRotZ = -sweep * 0.1;
    targetHeadRotY = -sweep * 0.18 + lookX * 0.2;
    targetHeadRotZ = sweep * 0.09;
    targetLeftArmX = -0.95 + sweep * 1.15;
    targetLeftArmZ = 0.28 + Math.max(0, sweep) * 0.25;
    targetRightArmX = -0.95 - sweep * 1.15;
    targetRightArmZ = -0.28 - Math.max(0, -sweep) * 0.25;
    targetLeftLegX = Math.sin(p * 2) * 0.28;
    targetRightLegX = -Math.sin(p * 2) * 0.28;
    targetBackRotX = 0.18 + Math.abs(sweep) * 0.16;
  } else if (emote === 'emote_jedag_jedug') {
    // Viral Jedag-Jedug Beat Dance: crisp beat drops, alternating shoulder punches & side hops
    const beat = t * 8.4;
    const drop = Math.pow(Math.abs(Math.sin(beat)), 1.6);
    targetHipY = 0.84 + drop * 0.22;
    targetHipX = Math.sin(beat * 0.5) * 0.18;
    targetTorsoRotY = Math.sin(beat * 0.5) * 0.36;
    targetTorsoRotX = Math.cos(beat) * 0.14;
    targetHeadRotX = Math.sin(beat) * 0.14;
    targetHeadRotZ = Math.cos(beat * 0.5) * 0.14;
    targetLeftArmX = -1.65 + Math.sin(beat) * 1.1;
    targetLeftArmZ = 0.42;
    targetRightArmX = -1.65 - Math.sin(beat) * 1.1;
    targetRightArmZ = -0.42;
    targetLeftLegX = Math.sin(beat) * 0.52;
    targetRightLegX = -Math.sin(beat) * 0.52;
    targetBackRotX = 0.2 + drop * 0.2;
  } else if (emote === 'emote_viral_hop') {
    // Rare Superstar Viral Dance: high acrobatic jump, periodic 360° spin & victory arm sweep
    const cycle = t * 4.8;
    const spinWindow = ((t * 0.42) % 1 + 1) % 1;
    const spinAngle = spinWindow > 0.72 ? ((spinWindow - 0.72) / 0.28) * Math.PI * 2 : 0;
    const hop = Math.abs(Math.sin(cycle));
    targetHipY = 0.84 + hop * 0.32;
    targetHipX = Math.sin(cycle * 0.5) * 0.22;
    targetTorsoRotY = Math.sin(cycle * 0.5) * 0.38 + spinAngle;
    targetTorsoRotX = -0.06 + Math.cos(cycle) * 0.09;
    targetHeadRotZ = Math.sin(cycle * 0.5) * 0.14;
    targetLeftArmX = -2.2 + Math.sin(cycle) * 0.75;
    targetLeftArmZ = 0.55 + hop * 0.28;
    targetRightArmX = -2.2 - Math.sin(cycle) * 0.75;
    targetRightArmZ = -0.55 - hop * 0.28;
    targetLeftLegX = Math.sin(cycle) * 0.58;
    targetRightLegX = -Math.sin(cycle) * 0.58;
    targetBackRotX = 0.24 + hop * 0.22;
  } else {
    // Interactive Roblox Idle: gentle breathing, hip shift, curious head glance + periodic mini-wave
    const breathe = Math.sin(t * 2.4);
    const sway = Math.sin(t * 1.15);
    const curiousHead = Math.sin(t * 0.85) * 0.16 + Math.sin(t * 2.1) * 0.04;
    const waveCycle = Math.sin(t * 0.52);
    const doingMiniWave = waveCycle > 0.68;
    targetHipY = 0.84 + Math.abs(breathe) * 0.036;
    targetTorsoRotY = sway * 0.12 + lookX * 0.16;
    targetTorsoRotX = breathe * 0.038;
    targetTorsoRotZ = Math.cos(t * 1.15) * 0.048;
    targetHeadRotY = curiousHead + lookX * 0.38;
    targetHeadRotX = Math.sin(t * 1.7) * 0.045 + lookY * 0.24;
    targetHeadRotZ = Math.cos(t * 1.3) * 0.075;
    targetLeftArmX = breathe * 0.16 - 0.06;
    targetLeftArmZ = 0.12 + Math.abs(sway) * 0.06;
    targetRightArmX = doingMiniWave ? -2.2 : -breathe * 0.16 - 0.06;
    targetRightArmZ = doingMiniWave
      ? -0.35 + Math.sin(t * 7.5) * 0.32
      : -0.12 - Math.abs(sway) * 0.06;
    targetLeftLegX = -sway * 0.09;
    targetRightLegX = sway * 0.09;
    targetBackRotX = 0.04 + Math.abs(breathe) * 0.07;
  }

  // Rare Jetpack Rocket Turbo 3D Dynamic Cross-Viewport Flight!
  if (rig.hasJetpackFlight && !rig.isSnapshot) {
    const isPodium = rig.flightMode === 'podium';
    const flightXAmp = isPodium ? 0.24 : 0.96;
    const flightZAmp = isPodium ? 0.26 : 0.44;
    const fT = t * 1.05;
    targetHipX += Math.sin(fT) * flightXAmp;
    targetHipY = Math.max(targetHipY, 1.16 + Math.sin(fT * 2) * (isPodium ? 0.22 : 0.3));
    targetHipZ = Math.sin(fT * 2) * flightZAmp;
    targetHipRotZ = -Math.cos(fT) * (isPodium ? 0.12 : 0.22);
    targetHipRotX = 0.14 + Math.cos(fT * 2) * 0.1;
    targetLeftLegX -= 0.24;
    targetRightLegX -= 0.14;
  }

  // Cheerful Tap/Click Reaction Impulse
  if (reactStrength > 0.01) {
    targetHipY += Math.sin(reactStrength * Math.PI) * 0.28;
    targetTorsoRotY += Math.sin(reactStrength * Math.PI * 2) * 0.45;
    targetLeftArmX = THREE.MathUtils.lerp(targetLeftArmX, -2.45, reactStrength);
    targetRightArmX = THREE.MathUtils.lerp(targetRightArmX, -2.45, reactStrength);
    targetLeftArmZ = THREE.MathUtils.lerp(targetLeftArmZ, 0.36, reactStrength);
    targetRightArmZ = THREE.MathUtils.lerp(targetRightArmZ, -0.36, reactStrength);
    targetHeadRotX -= reactStrength * 0.12;
  }

  rig.hip.position.x = THREE.MathUtils.damp(rig.hip.position.x, targetHipX, lambda, dt);
  rig.hip.position.y = THREE.MathUtils.damp(rig.hip.position.y, targetHipY, lambda, dt);
  rig.hip.position.z = THREE.MathUtils.damp(rig.hip.position.z, targetHipZ, lambda, dt);
  rig.hip.rotation.x = THREE.MathUtils.damp(rig.hip.rotation.x, targetHipRotX, lambda, dt);
  rig.hip.rotation.z = THREE.MathUtils.damp(rig.hip.rotation.z, targetHipRotZ, lambda, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetTorsoRotX, lambda, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, targetTorsoRotY, lambda, dt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, targetTorsoRotZ, lambda, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, targetHeadRotX, lambda, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, targetHeadRotY, lambda, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, targetHeadRotZ, lambda, dt);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetLeftArmX, lambda, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLeftArmZ, lambda, dt);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArmX, lambda, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, lambda, dt);
  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, targetLeftLegX, lambda, dt);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, targetRightLegX, lambda, dt);
  rig.backPivot.rotation.x = THREE.MathUtils.damp(rig.backPivot.rotation.x, targetBackRotX, lambda, dt);

  if (rig.backWings) {
    const wingBeat = Math.sin(t * 4.8) * 0.28;
    rig.backWings.left.rotation.y = -0.18 + wingBeat;
    rig.backWings.right.rotation.y = 0.18 - wingBeat;
  }

  if (rig.jetpackFlames) {
    rig.jetpackFlames.forEach((flame, idx) => {
      const flicker = 0.85 + Math.sin(t * 22 + idx * 1.4) * 0.28;
      flame.scale.set(1, flicker, 1);
    });
  }

  if (rig.hatAccent) {
    rig.hatAccent.rotation.y = t * 1.9;
  }

  const vfxPulseScale = Math.max(0.32, rig.vfxScale ?? 1);
  if (rig.effectRing) {
    const pulse = 1 + Math.sin(t * (2.2 + 1.4 * vfxPulseScale)) * (0.02 + 0.045 * vfxPulseScale);
    rig.effectRing.scale.set(pulse, pulse, 1);
  }

  if (rig.effectRing2) {
    const pulse2 = 1 + Math.cos(t * 4.1) * 0.07;
    rig.effectRing2.scale.set(pulse2, pulse2, 1);
    rig.effectRing2.rotation.z = -t * 1.6;
  }

  if (rig.effectItems) {
    for (const item of rig.effectItems) {
      const ang = item.angle + t * item.speed;
      item.mesh.position.x = Math.cos(ang) * item.radius;
      item.mesh.position.z = Math.sin(ang) * item.radius;
      if (item.riseCycle) {
        const cycle = ((t * 0.55 + item.phase * 0.25) % 1 + 1) % 1;
        item.mesh.position.y = 0.28 + cycle * 1.85;
        const s = 0.65 + Math.sin(cycle * Math.PI) * 0.6;
        item.mesh.scale.set(s, s, s);
      } else {
        item.mesh.position.y = item.baseY + Math.sin(t * 2.4 + item.phase) * item.ampY;
      }
      item.mesh.rotation.y = t * (1.2 + 1.1 * vfxPulseScale) + item.phase;
      item.mesh.rotation.z = Math.sin(t * 1.7 + item.phase) * (0.16 + 0.22 * vfxPulseScale);
    }
  }

  // Pet Animation (Giant Fire Dragon sweeps dynamically across viewport & breathes flames)
  if (rig.petBody) {
    if (rig.dragonFlames && rig.petOrbitPivot) {
      const isPodium = rig.flightMode === 'podium';
      rig.petOrbitPivot.rotation.y = t * 1.18;
      if (!rig.isSnapshot) {
        rig.petOrbitPivot.position.x = Math.sin(t * 0.85) * (isPodium ? 0.34 : 0.92);
        rig.petOrbitPivot.position.z = Math.cos(t * 1.7) * (isPodium ? 0.28 : 0.52);
      }
      rig.petBody.position.y = (rig.petFloatBaseY ?? 2.28) + Math.sin(t * 3.6) * 0.24;
      rig.petBody.rotation.x = Math.sin(t * 3.6) * 0.14;
      rig.petBody.rotation.z = 0.18 + Math.cos(t * 2.4) * 0.14;
    } else {
      const basePetY = rig.petFloatBaseY ?? 1.42;
      const isGrounded = basePetY < 0.8;
      rig.petBody.position.y = isGrounded
        ? basePetY + Math.abs(Math.sin(t * 3.4)) * 0.04
        : basePetY + Math.sin(t * 3.2) * 0.11;
      rig.petBody.rotation.y = 0.35 + Math.sin(t * 1.9) * (isGrounded ? 0.14 : 0.22);
      rig.petBody.rotation.z = Math.sin(t * 2.4) * (isGrounded ? 0.032 : 0.08);
    }
  }

  if (rig.petJaw) {
    rig.petJaw.rotation.x = 0.18 + Math.abs(Math.sin(t * 4.5)) * 0.34;
  }

  if (rig.petWings) {
    const flap = Math.sin(t * rig.petWings.flapSpeed) * rig.petWings.flapAmp;
    rig.petWings.left.rotation.z = flap;
    rig.petWings.right.rotation.z = -flap;
  }

  if (rig.dragonFlames) {
    for (const flame of rig.dragonFlames) {
      const cycle = ((t * 1.8 + flame.phase) % 1 + 1) % 1;
      flame.mesh.position.set(
        flame.spreadX * cycle,
        flame.spreadY * cycle + Math.sin(t * 14 + flame.phase * 6) * 0.035,
        cycle * flame.maxDist,
      );
      const scaleVal = flame.baseScale * (0.5 + Math.sin(cycle * Math.PI) * 1.15);
      flame.mesh.scale.set(scaleVal, scaleVal, scaleVal);
      flame.mesh.rotation.z = t * 6 + flame.phase * 4;
    }
  }

  // Keep overhead rank badge hovering neatly above head & facing camera
  if (rig.overheadRankBadge) {
    const baseY = Number(rig.overheadRankBadge.userData.baseY || 2.95);
    const jetOffset = rig.hasJetpackFlight && !rig.isSnapshot ? Math.max(0, rig.hip.position.y - 0.84) : 0;
    rig.overheadRankBadge.position.x = rig.hip.position.x;
    rig.overheadRankBadge.position.y = baseY + jetOffset + Math.sin(t * 2.6) * 0.055;
    rig.overheadRankBadge.position.z = rig.hip.position.z;
    rig.overheadRankBadge.rotation.y = -rig.root.rotation.y;
  }

  if (rig.badgeOrbitItems) {
    for (const badge of rig.badgeOrbitItems) {
      const ang = badge.angle + t * badge.speed;
      badge.mesh.position.x = Math.cos(ang) * badge.radius;
      badge.mesh.position.z = Math.sin(ang) * badge.radius;
      badge.mesh.position.y = badge.baseY + Math.sin(t * 2.2 + badge.phase) * 0.1;
      // Keep badge medallions facing the camera clearly so name & emblem remain legible while orbiting
      badge.mesh.rotation.y = -rig.root.rotation.y + Math.sin(t * 1.4 + badge.phase) * 0.22;
    }
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of matList) {
        materials.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map && !std.map.userData?.shared) {
          textures.add(std.map);
        }
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
