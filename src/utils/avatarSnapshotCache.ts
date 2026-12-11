import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { BACKGROUND_THEMES } from '../data/shopCatalog';
import type { Avatar3DConfig } from '../types/quiz';
import {
  buildRobloxCharacter,
  detectSoftwareWebGL,
  disposeObject3D,
  setupAvatarStudioScene,
} from './robloxAvatarBuilder';

const snapshotCache = new Map<string, string>();

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let compositeCanvas: HTMLCanvasElement | null = null;
let webglUnavailable = false;

export function serializeAvatarKey(cfg: Avatar3DConfig): string {
  return `pv3d-render-v2|${cfg.skinTone}|${cfg.hairOrHat}|${cfg.glasses || 'glasses_none'}|${cfg.face}|${cfg.shirt}|${cfg.pants}|${cfg.backItem}|${cfg.background || 'bg_sky_arena'}|${cfg.pet || 'pet_none'}|${cfg.equippedEmote || 'idle'}`;
}

function ensureOffscreenContext(): boolean {
  if (webglUnavailable || typeof document === 'undefined') return false;
  if (sharedRenderer && sharedScene && sharedCamera) return true;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 180;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setSize(180, 180, false);
    renderer.setPixelRatio(1);

    const gl = renderer.getContext();
    const isSoft = detectSoftwareWebGL(gl);

    const scene = new THREE.Scene();
    setupAvatarStudioScene(renderer, scene, isSoft, { lowCost: true });

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0.42, 1.58, 5.05);
    camera.lookAt(0, 1.46, 0);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;

    compositeCanvas = document.createElement('canvas');
    compositeCanvas.width = 180;
    compositeCanvas.height = 180;
    return true;
  } catch {
    webglUnavailable = true;
    return false;
  }
}

export function renderAvatarSnapshot(config: Avatar3DConfig): string | null {
  const key = serializeAvatarKey(config);
  const cached = snapshotCache.get(key);
  if (cached) return cached;

  if (!ensureOffscreenContext() || !sharedRenderer || !sharedScene || !sharedCamera) {
    return null;
  }

  const hasPet = Boolean(config.pet && config.pet !== 'pet_none');
  const rig = buildRobloxCharacter(config, { isSnapshot: true });
  // Friendly three-quarter hero pose for snapshot portraits
  rig.root.rotation.y = hasPet ? 0.16 : 0.24;
  rig.rightArm.rotation.x = -0.55;
  rig.rightArm.rotation.z = -0.25;
  rig.leftArm.rotation.x = 0.15;
  rig.leftArm.rotation.z = 0.1;

  if (rig.dragonFlames && rig.petOrbitPivot && rig.petBody) {
    rig.petOrbitPivot.rotation.y = 0.65;
    rig.petBody.position.set(0.96, 1.92, 0.08);
  }

  sharedCamera.position.set(hasPet ? -0.04 : 0.42, 1.52, hasPet ? 6.45 : 5.05);
  sharedCamera.lookAt(hasPet ? -0.24 : 0, 1.44, 0);

  sharedScene.add(rig.root);
  sharedRenderer.render(sharedScene, sharedCamera);

  let dataUrl: string;
  const ctx = compositeCanvas?.getContext('2d');
  if (compositeCanvas && ctx) {
    const bgMeta =
      BACKGROUND_THEMES[config.background || 'bg_sky_arena'] || BACKGROUND_THEMES.bg_sky_arena;
    const grad = ctx.createLinearGradient(0, 0, 0, 180);
    grad.addColorStop(0, bgMeta.topHex);
    grad.addColorStop(1, bgMeta.bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 180, 180);

    // Subtle studio spotlight radial glow
    const spot = ctx.createRadialGradient(90, 74, 12, 90, 80, 88);
    spot.addColorStop(0, `${bgMeta.spotlightHex}55`);
    spot.addColorStop(1, `${bgMeta.spotlightHex}00`);
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 180, 180);

    if (bgMeta.motif === 'park') {
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(90, 174, 110, 32, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (bgMeta.motif === 'dragon_lair') {
      const lavaGrad = ctx.createRadialGradient(90, 175, 10, 90, 165, 95);
      lavaGrad.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
      lavaGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(0, 80, 180, 100);
      ctx.fillStyle = '#FDBA74';
      for (const [ex, ey, er] of [
        [28, 134, 2.2],
        [150, 120, 2.5],
        [44, 52, 1.8],
        [138, 44, 2.1],
        [94, 26, 1.9],
      ]) {
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (bgMeta.stars) {
      ctx.fillStyle = '#FFFFFF';
      const starCoords = [
        [24, 28, 2],
        [148, 34, 2.2],
        [45, 58, 1.5],
        [136, 72, 1.6],
        [30, 110, 1.8],
        [156, 118, 1.4],
        [86, 22, 2],
      ];
      for (const [sx, sy, sr] of starCoords) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.drawImage(sharedRenderer.domElement, 0, 0);
    dataUrl = compositeCanvas.toDataURL('image/png');
  } else {
    dataUrl = sharedRenderer.domElement.toDataURL('image/png');
  }

  sharedScene.remove(rig.root);
  disposeObject3D(rig.root);

  if (snapshotCache.size > 140) {
    const firstKey = snapshotCache.keys().next().value;
    if (firstKey) snapshotCache.delete(firstKey);
  }
  snapshotCache.set(key, dataUrl);
  return dataUrl;
}

type SnapshotWaiter = (url: string | null) => void;
const pendingQueue: { key: string; config: Avatar3DConfig }[] = [];
const waitersByKey = new Map<string, Set<SnapshotWaiter>>();
let queueRafId: number | null = null;

function processSnapshotQueue() {
  queueRafId = null;
  while (pendingQueue.length > 0) {
    const next = pendingQueue.shift()!;
    const waiters = waitersByKey.get(next.key);
    if (!waiters || waiters.size === 0) {
      waitersByKey.delete(next.key);
      continue;
    }
    const url = renderAvatarSnapshot(next.config);
    waitersByKey.delete(next.key);
    waiters.forEach((cb) => cb(url));
    // Yield after rendering 1 uncached snapshot so UI stays at 60fps on iPad
    break;
  }
  if (pendingQueue.length > 0 && typeof window !== 'undefined') {
    queueRafId = window.requestAnimationFrame(processSnapshotQueue);
  }
}

function enqueueSnapshotTask(key: string, config: Avatar3DConfig, waiter: SnapshotWaiter): () => void {
  let set = waitersByKey.get(key);
  if (!set) {
    set = new Set();
    waitersByKey.set(key, set);
    pendingQueue.push({ key, config });
  }
  set.add(waiter);

  if (queueRafId === null && typeof window !== 'undefined') {
    queueRafId = window.requestAnimationFrame(processSnapshotQueue);
  }

  return () => {
    const currentSet = waitersByKey.get(key);
    if (!currentSet) return;
    currentSet.delete(waiter);
    if (currentSet.size === 0) {
      waitersByKey.delete(key);
    }
  };
}

export function useAvatarSnapshot(config: Avatar3DConfig): string | null {
  const key = serializeAvatarKey(config);
  const [url, setUrl] = useState<string | null>(() => snapshotCache.get(key) || null);

  useEffect(() => {
    const existing = snapshotCache.get(key);
    if (existing) {
      setUrl(existing);
      return;
    }
    let active = true;
    const cancel = enqueueSnapshotTask(key, config, (rendered) => {
      if (active && rendered) {
        setUrl(rendered);
      }
    });
    return () => {
      active = false;
      cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return url;
}
