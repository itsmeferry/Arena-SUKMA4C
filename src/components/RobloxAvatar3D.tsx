import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, PawPrint, RotateCw, Sparkles, User, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BACKGROUND_THEMES,
  EMOTE_META,
  FRAME_STYLES,
  PET_META,
  SHIRT_EFFECT_META,
  getAvatarLoadoutRarity,
  hasEquippedSukmaItem,
} from '../data/shopCatalog';
import type { Avatar3DConfig, AvatarEmote, FrameId } from '../types/quiz';
import { serializeAvatarKey, useAvatarSnapshot } from '../utils/avatarSnapshotCache';
import {
  animateRobloxRig,
  buildRobloxCharacter,
  createContactShadowTexture,
  detectSoftwareWebGL,
  disposeObject3D,
  scheduleNextAfterDraw,
  setupAvatarStudioScene,
  type RobloxRig,
} from '../utils/robloxAvatarBuilder';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { SukmaLogoBadge } from './SukmaLogoBadge';

interface RobloxAvatar3DProps {
  config: Avatar3DConfig;
  frame?: FrameId;
  emote?: AvatarEmote;
  onEmoteChange?: (emote: AvatarEmote) => void;
  unlockedEmotes?: AvatarEmote[];
  rankBadge?: number | null;
  flightMode?: 'viewport' | 'podium';
  showEmoteControls?: boolean;
  showStudioControls?: boolean;
  enableZoom?: boolean;
  interactive?: boolean;
  heightClass?: string;
  label?: string;
  preserveDrawingBuffer?: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  orbitBadges?: string[];
  levelBadge?: {
    level: number;
    title?: string;
    badgeName?: string;
    colorHex?: string;
  } | null;
  transparentStage?: boolean;
  hideSukmaBranding?: boolean;
  petLevel?: 1 | 2 | 3 | 4 | 5;
}

const EMOTE_BUTTONS: { id: AvatarEmote; label: string }[] = [
  { id: 'idle', label: 'Santai' },
  { id: 'wave', label: 'Sapa' },
  { id: 'dance', label: 'Joget' },
  { id: 'cheer', label: 'Sorak!' },
];

export function RobloxAvatar3D({
  config,
  frame = 'frame_default',
  emote: controlledEmote,
  onEmoteChange,
  unlockedEmotes = [],
  rankBadge = null,
  flightMode = 'viewport',
  showEmoteControls = true,
  showStudioControls = false,
  enableZoom = false,
  interactive = true,
  heightClass = 'h-64 sm:h-72',
  label,
  preserveDrawingBuffer = false,
  onCanvasReady,
  orbitBadges,
  levelBadge = null,
  transparentStage = false,
  hideSukmaBranding = false,
  petLevel = 1,
}: RobloxAvatar3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rigRef = useRef<RobloxRig | null>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const [internalEmote, setInternalEmote] = useState<AvatarEmote>('idle');
  const activeEmote = controlledEmote ?? internalEmote;
  const emoteRef = useRef<AvatarEmote>(activeEmote);
  emoteRef.current = activeEmote;

  const [webglError, setWebglError] = useState(false);
  const [hasRotatedManually, setHasRotatedManually] = useState(false);
  const [autoTurntable, setAutoTurntable] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [tapPopMsg, setTapPopMsg] = useState<string | null>(null);

  const yawRef = useRef(0.14);
  const pitchRef = useRef(0);
  const zoomTargetRef = useRef(1);
  const zoomCurrentRef = useRef(1);
  const baseDistanceRef = useRef(7.95);
  const aspectRef = useRef(1);
  const framingDistMulTargetRef = useRef(1);
  const framingDistMulCurrentRef = useRef(1);
  const cameraCenterXTargetRef = useRef(0);
  const cameraCenterXCurrentRef = useRef(0);
  const autoTurntableRef = useRef(false);
  autoTurntableRef.current = autoTurntable;

  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const dragMovedRef = useRef(false);
  const manualYawActiveRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const pointerLookRef = useRef({ targetX: 0, targetY: 0, currentX: 0, currentY: 0 });
  const reactTimerRef = useRef(0);
  const tapMsgTimerRef = useRef<number | null>(null);

  const clampZoom = (val: number) => Math.max(0.78, Math.min(1.45, Number(val.toFixed(2))));

  const applyZoom = (next: number) => {
    const clamped = clampZoom(next);
    zoomTargetRef.current = clamped;
    setZoomLevel(clamped);
    if (Math.abs(clamped - 1) > 0.02) {
      setHasRotatedManually(true);
    }
  };

  const setEmote = (next: AvatarEmote) => {
    if (onEmoteChange) onEmoteChange(next);
    else setInternalEmote(next);
  };

  const handleResetFacing = () => {
    manualYawActiveRef.current = false;
    setAutoTurntable(false);
    yawRef.current = 0.14;
    pitchRef.current = 0;
    applyZoom(1);
    setHasRotatedManually(false);
  };

  // Initialize persistent WebGL studio scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: Boolean(preserveDrawingBuffer),
        powerPreference: 'default',
      });
    } catch {
      setWebglError(true);
      onCanvasReady?.(null);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const isTouch =
      typeof navigator !== 'undefined' &&
      (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);
    if (isSoftwareGl) {
      renderer.setPixelRatio(1);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.35 : 1.75));
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    onCanvasReady?.(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const disposeStudio = setupAvatarStudioScene(renderer, scene, isSoftwareGl, {
      lowCost: isTouch,
    });

    const stageObjects: THREE.Object3D[] = [];
    if (transparentStage) {
      // Soft grounded contact shadow only so the avatar blends naturally onto courtyard tiles without a floating saucer
      const groundShadowTex = createContactShadowTexture();
      const groundShadowGeo = new THREE.PlaneGeometry(2.55, 2.55);
      const groundShadowMat = new THREE.MeshBasicMaterial({
        map: groundShadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const groundShadowMesh = new THREE.Mesh(groundShadowGeo, groundShadowMat);
      groundShadowMesh.rotation.x = -Math.PI / 2;
      groundShadowMesh.position.y = 0.002;
      scene.add(groundShadowMesh);
      stageObjects.push(groundShadowMesh);
      rimMatRef.current = null;
    } else {
      // Studio / Profile pedestal disc
      const baseGeo = new THREE.CylinderGeometry(1.16, 1.24, 0.09, 36);
      const baseMat = new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        roughness: 0.45,
        metalness: 0.12,
      });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = -0.045;
      baseMesh.receiveShadow = true;
      scene.add(baseMesh);

      const innerPadGeo = new THREE.CylinderGeometry(1.02, 1.04, 0.016, 36);
      const innerPadMat = new THREE.MeshStandardMaterial({
        color: '#F1F5F9',
        roughness: 0.5,
        metalness: 0.05,
      });
      const innerPadMesh = new THREE.Mesh(innerPadGeo, innerPadMat);
      innerPadMesh.position.y = 0.002;
      innerPadMesh.receiveShadow = true;
      scene.add(innerPadMesh);

      const rimGeo = new THREE.TorusGeometry(1.15, 0.028, 8, 36);
      const rimMat = new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        roughness: 0.3,
        metalness: 0.35,
      });
      rimMatRef.current = rimMat;
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.rotation.x = Math.PI / 2;
      rimMesh.position.y = 0.004;
      scene.add(rimMesh);

      stageObjects.push(baseMesh, innerPadMesh, rimMesh);
    }

    const halfFovTan = Math.tan(THREE.MathUtils.degToRad(36) / 2);
    const getFramingDistance = (aspect: number, distMul: number) => {
      if (transparentStage) {
        const effMul = Math.min(distMul, 1.18);
        return (aspect < 1.08 ? 5.35 / Math.max(0.76, aspect) : 5.05) * effMul;
      }
      return (aspect < 1 ? 8.05 / Math.max(0.76, aspect) : 7.85) * distMul;
    };
    const getCameraTargets = (dist: number, zoom: number) => {
      if (!transparentStage) {
        return { camY: 1.72, lookY: 1.56 };
      }
      const halfHeight = (dist / Math.max(0.7, zoom)) * halfFovTan;
      const lookY = Math.max(1.2, halfHeight - 0.2);
      return { camY: lookY + 0.24, lookY };
    };

    const initialAspect = width / height;
    aspectRef.current = initialAspect;
    const baseDist = getFramingDistance(initialAspect, framingDistMulCurrentRef.current);
    baseDistanceRef.current = baseDist;
    const initialTargets = getCameraTargets(baseDist, zoomCurrentRef.current);
    const camera = new THREE.PerspectiveCamera(36, initialAspect, 0.1, 40);
    camera.position.set(
      cameraCenterXCurrentRef.current,
      initialTargets.camY,
      baseDist / zoomCurrentRef.current,
    );
    camera.lookAt(cameraCenterXCurrentRef.current, initialTargets.lookY, 0);
    rendererRef.current = renderer;
    cameraRef.current = camera;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        const aspect = w / h;
        aspectRef.current = aspect;
        const nextBaseDist = getFramingDistance(aspect, framingDistMulCurrentRef.current);
        baseDistanceRef.current = nextBaseDist;
        camera.aspect = aspect;
        camera.position.z = nextBaseDist / Math.max(0.7, zoomCurrentRef.current);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let cancelNextFrame: (() => void) | null = null;
    let disposed = false;
    let inViewport = true;

    const stopLoop = () => {
      cancelNextFrame?.();
      cancelNextFrame = null;
    };

    const tick = () => {
      if (disposed || !inViewport || document.hidden) {
        cancelNextFrame = null;
        return;
      }

      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      const look = pointerLookRef.current;
      look.currentX = THREE.MathUtils.damp(look.currentX, look.targetX, 8, dt);
      look.currentY = THREE.MathUtils.damp(look.currentY, look.targetY, 8, dt);

      zoomCurrentRef.current = THREE.MathUtils.damp(
        zoomCurrentRef.current,
        zoomTargetRef.current,
        10,
        dt,
      );
      framingDistMulCurrentRef.current = THREE.MathUtils.damp(
        framingDistMulCurrentRef.current,
        framingDistMulTargetRef.current,
        8,
        dt,
      );
      cameraCenterXCurrentRef.current = THREE.MathUtils.damp(
        cameraCenterXCurrentRef.current,
        cameraCenterXTargetRef.current,
        8,
        dt,
      );
      baseDistanceRef.current = getFramingDistance(
        aspectRef.current,
        framingDistMulCurrentRef.current,
      );
      const targets = getCameraTargets(baseDistanceRef.current, zoomCurrentRef.current);
      camera.position.x = cameraCenterXCurrentRef.current;
      camera.position.z = baseDistanceRef.current / Math.max(0.7, zoomCurrentRef.current);
      camera.position.y = targets.camY + pitchRef.current * 0.45;
      camera.lookAt(cameraCenterXCurrentRef.current, targets.lookY + pitchRef.current * 0.12, 0);

      if (reactTimerRef.current > 0) {
        reactTimerRef.current = Math.max(0, reactTimerRef.current - dt);
      }
      const reactStrength = reactTimerRef.current > 0 ? reactTimerRef.current / 0.85 : 0;

      if (rigRef.current) {
        if (autoTurntableRef.current && !draggingRef.current) {
          yawRef.current += dt * 0.88;
        } else if (!draggingRef.current && !manualYawActiveRef.current) {
          yawRef.current = 0.14 + Math.sin(elapsed * 0.85) * 0.14;
        }
        rigRef.current.root.rotation.y = yawRef.current;
        rigRef.current.root.rotation.x = pitchRef.current * 0.35;
        animateRobloxRig(rigRef.current, emoteRef.current, elapsed, dt, 0, {
          lookX: look.currentX,
          lookY: look.currentY,
          reactStrength,
        });
      }

      renderer.render(scene, camera);
      cancelNextFrame = scheduleNextAfterDraw(gl, isSoftwareGl, tick);
    };

    const startLoop = () => {
      if (disposed || cancelNextFrame !== null || !inViewport || document.hidden) return;
      clock.getDelta();
      tick();
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        if (inViewport) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const initialStartRaf = requestAnimationFrame(() => startLoop());

    return () => {
      disposed = true;
      cancelAnimationFrame(initialStartRaf);
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        disposeObject3D(rigRef.current.root);
        rigRef.current = null;
      }
      for (const obj of stageObjects) {
        scene.remove(obj);
        disposeObject3D(obj);
      }
      rimMatRef.current = null;
      disposeStudio();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      onCanvasReady?.(null);
      rendererRef.current = null;
      cameraRef.current = null;
      sceneRef.current = null;
    };
  }, [preserveDrawingBuffer, transparentStage]);

  // Swap character rig seamlessly whenever Avatar3DConfig, frame, rankBadge, or orbitBadges changes
  const configKey = serializeAvatarKey(config);
  const orbitKey = orbitBadges && orbitBadges.length > 0 ? orbitBadges.join('|') : '';
  const rankKey = rankBadge ?? 0;
  const loadoutRarity = getAvatarLoadoutRarity(config, frame);
  const effectiveBgKey =
    loadoutRarity.tier === 'rare' && (!config.background || config.background === 'bg_sky_arena')
      ? config.pet === 'pet_dragon_fire' || frame === 'frame_dragon_fire'
        ? 'bg_dragon_lair'
        : hideSukmaBranding
          ? 'bg_galaxy_stars'
          : 'bg_gold_podium'
      : config.background || 'bg_sky_arena';
  const bgTheme = BACKGROUND_THEMES[effectiveBgKey] || BACKGROUND_THEMES.bg_sky_arena;
  const hasSukmaEmblem = !hideSukmaBranding && hasEquippedSukmaItem(config, frame);
  const activeShirtEffect = SHIRT_EFFECT_META[config.shirt];
  const activePetMeta = config.pet && config.pet !== 'pet_none' ? PET_META[config.pet] : undefined;

  useEffect(() => {
    const hasPetEquipped = Boolean(config.pet && config.pet !== 'pet_none');
    const isDragonPet = config.pet === 'pet_dragon_fire';
    const hasWideBackGear =
      config.backItem === 'back_wings' ||
      config.backItem === 'back_quantum_cape' ||
      config.backItem === 'back_butterfly_wings';

    framingDistMulTargetRef.current = isDragonPet
      ? 1.28
      : hasPetEquipped
        ? 1.24
        : hasWideBackGear
          ? 1.12
          : 1;
    cameraCenterXTargetRef.current = hasPetEquipped && !isDragonPet ? -0.22 : 0;

    const scene = sceneRef.current;
    if (!scene) return;
    if (rimMatRef.current) {
      rimMatRef.current.color.set(transparentStage ? '#F59E0B' : bgTheme.rimHex);
    }
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      disposeObject3D(rigRef.current.root);
      rigRef.current = null;
    }
    const nextRig = buildRobloxCharacter(config, {
      orbitBadges,
      frame,
      rankBadge,
      flightMode,
      hideSukmaBranding,
      petLevel,
    });
    nextRig.root.rotation.y = yawRef.current;
    scene.add(nextRig.root);
    rigRef.current = nextRig;
    animateRobloxRig(nextRig, emoteRef.current, 0.02, 0.016, 0, {
      lookX: 0,
      lookY: 0,
      reactStrength: 0,
    });
    if (rendererRef.current && cameraRef.current) {
      framingDistMulCurrentRef.current = framingDistMulTargetRef.current;
      cameraCenterXCurrentRef.current = cameraCenterXTargetRef.current;
      const dist =
        (transparentStage
          ? (aspectRef.current < 1.08 ? 5.35 / Math.max(0.76, aspectRef.current) : 5.05) *
            Math.min(framingDistMulCurrentRef.current, 1.18)
          : (aspectRef.current < 1 ? 8.05 / Math.max(0.76, aspectRef.current) : 7.85) *
            framingDistMulCurrentRef.current) / Math.max(0.7, zoomCurrentRef.current);
      baseDistanceRef.current = dist * Math.max(0.7, zoomCurrentRef.current);
      cameraRef.current.position.x = cameraCenterXCurrentRef.current;
      cameraRef.current.position.z = dist;
      rendererRef.current.render(scene, cameraRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey, orbitKey, frame, rankKey, flightMode, hideSukmaBranding, petLevel, webglError]);

  const frameStyle = FRAME_STYLES[frame] || FRAME_STYLES.frame_default;
  const hasTopHud =
    !transparentStage &&
    Boolean(
      label ||
        levelBadge ||
        (typeof rankBadge === 'number' && rankBadge > 0) ||
        frame !== 'frame_default' ||
        hasSukmaEmblem,
    );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if ((enableZoom || showStudioControls) && activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoomRef.current = zoomTargetRef.current;
      draggingRef.current = false;
      return;
    }
    draggingRef.current = true;
    dragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (
      (enableZoom || showStudioControls) &&
      activePointersRef.current.size === 2 &&
      pinchStartDistRef.current &&
      pinchStartDistRef.current > 0
    ) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      applyZoom(pinchStartZoomRef.current * (dist / pinchStartDistRef.current));
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerLookRef.current.targetX = Math.max(-1, Math.min(1, nx));
      pointerLookRef.current.targetY = Math.max(-1, Math.min(1, ny));
    }

    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    const dy = e.clientY - dragStartYRef.current;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragMovedRef.current = true;
      manualYawActiveRef.current = true;
      setHasRotatedManually(true);
    }
    yawRef.current += dx * 0.012;
    if (showStudioControls || enableZoom) {
      pitchRef.current = Math.max(-0.22, Math.min(0.28, pitchRef.current + dy * 0.004));
    }
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
  };

  const handlePointerLeave = () => {
    pointerLookRef.current.targetX = 0;
    pointerLookRef.current.targetY = 0;
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStartDistRef.current = null;
      }
    }
    if (!interactive) return;
    draggingRef.current = false;
    if (!dragMovedRef.current) {
      reactTimerRef.current = 0.85;
      const cheers = hideSukmaBranding
        ? ['Semangat!', 'Juara Sains!', 'Gas Pol!', 'Keren!']
        : ['Semangat!', 'Juara SUKMA!', 'Gas Pol!', 'Keren!'];
      setTapPopMsg(cheers[Math.floor(Math.random() * cheers.length)]);
      if (tapMsgTimerRef.current) window.clearTimeout(tapMsgTimerRef.current);
      tapMsgTimerRef.current = window.setTimeout(() => setTapPopMsg(null), 1300);
    }
  };

  const wheelZoomConfigRef = useRef({
    interactive,
    enableZoom,
    showStudioControls,
    applyZoom,
  });
  wheelZoomConfigRef.current = {
    interactive,
    enableZoom,
    showStudioControls,
    applyZoom,
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      const cfg = wheelZoomConfigRef.current;
      if (!cfg.interactive || (!cfg.enableZoom && !cfg.showStudioControls)) return;
      if (e.cancelable) e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      cfg.applyZoom(zoomTargetRef.current + delta);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onNativeWheel);
      if (tapMsgTimerRef.current) window.clearTimeout(tapMsgTimerRef.current);
    };
  }, []);

  const emoteOptions = (() => {
    const baseIds = EMOTE_BUTTONS.map((b) => b.id);
    const extras: AvatarEmote[] = [];
    for (const id of unlockedEmotes) {
      if (!baseIds.includes(id) && !extras.includes(id)) extras.push(id);
    }
    if (
      activeEmote &&
      !baseIds.includes(activeEmote) &&
      !extras.includes(activeEmote) &&
      EMOTE_META[activeEmote]
    ) {
      extras.push(activeEmote);
    }
    return [
      ...EMOTE_BUTTONS.map((b) => ({ ...b, isViral: false })),
      ...extras.map((id) => ({
        id,
        label: EMOTE_META[id]?.shortLabel || id,
        isViral: true,
      })),
    ];
  })();

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between select-none ${
        transparentStage
          ? 'bg-transparent'
          : `rounded-3xl border ${frameStyle.borderClass} ${frameStyle.bgClass}`
      }`}
    >
      {/* Unified non-overlapping top HUD row inside 3D card */}
      {!transparentStage &&
        (label ||
          levelBadge ||
          (typeof rankBadge === 'number' && rankBadge > 0) ||
          frame !== 'frame_default' ||
          hasSukmaEmblem) && (
          <div className="pointer-events-none absolute top-2.5 inset-x-2.5 z-10 flex items-start justify-between gap-1.5">
            <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1">
              {levelBadge && (
                <span
                  className="inline-flex items-center gap-1 rounded-xl border border-white/80 px-2 py-0.5 font-mono text-[11px] font-extrabold text-white shadow-sm max-w-full"
                  style={{ backgroundColor: levelBadge.colorHex || '#0284C7' }}
                  title={
                    levelBadge.badgeName
                      ? `Lv. ${levelBadge.level} · ${levelBadge.title || ''} (${levelBadge.badgeName})`
                      : `Level ${levelBadge.level}`
                  }
                >
                  <span className="shrink-0">Lv.{levelBadge.level}</span>
                  {levelBadge.title && (
                    <span className="hidden xl:inline font-sans font-bold opacity-95 truncate max-w-[108px]">
                      · {levelBadge.title}
                    </span>
                  )}
                </span>
              )}
              {typeof rankBadge === 'number' && rankBadge > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-xl border px-2 py-0.5 font-mono text-[11px] font-extrabold shadow-sm shrink-0 ${getRankBadgePillClass(rankBadge)}`}
                  title={`Peringkat #${rankBadge}`}
                >
                  <span>Peringkat #{rankBadge}</span>
                </span>
              )}
              {label && (
                <div className="rounded-xl border border-slate-200 bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-800 truncate max-w-[155px]">
                  {label}
                </div>
              )}
            </div>

            {(frame !== 'frame_default' || hasSukmaEmblem) && (
              <div className="shrink-0 flex items-center gap-1">
                {hasSukmaEmblem && (
                  <div
                    className="inline-flex items-center justify-center rounded-xl border border-amber-300/80 bg-white/95 px-1.5 py-0.5 shadow-sm"
                    title="Atribut Resmi Kampus Mitra PintarVerse"
                  >
                    <SukmaLogoBadge size={22} showText={false} />
                  </div>
                )}
                {frame !== 'frame_default' && (
                  <div className="flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] font-bold border border-slate-200/80 bg-white/95 text-slate-900 shadow-sm max-w-[120px]">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${frameStyle.badgeClass}`}
                    >
                      <FrameMiniEmblem frame={frame} className="h-2.5 w-2.5" />
                    </span>
                    <span className="truncate">{frameStyle.label}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      {/* 3D Canvas Viewport with Customizable Background Stage */}
      <div
        className={`relative w-full ${heightClass}`}
        style={
          transparentStage
            ? undefined
            : {
                background: `radial-gradient(circle at 50% 38%, ${bgTheme.spotlightHex}50 0%, transparent 56%), linear-gradient(180deg, ${bgTheme.topHex} 0%, ${bgTheme.bottomHex} 100%)`,
              }
        }
      >
        {!transparentStage && bgTheme.stars && (
          <svg
            aria-hidden="true"
            viewBox="0 0 320 200"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
            preserveAspectRatio="none"
          >
            <circle cx="38" cy="34" r="2" fill="#FFFFFF" />
            <circle cx="92" cy="24" r="1.5" fill="#FDE047" />
            <circle cx="242" cy="30" r="2.2" fill="#FFFFFF" />
            <circle cx="284" cy="58" r="1.6" fill="#BAE6FD" />
            <circle cx="58" cy="86" r="1.5" fill="#FFFFFF" />
            <circle cx="268" cy="112" r="1.8" fill="#FDE047" />
            <circle cx="152" cy="18" r="1.4" fill="#FFFFFF" />
            <circle cx="28" cy="142" r="1.3" fill="#BAE6FD" />
          </svg>
        )}

        {!transparentStage && bgTheme.motif === 'park' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 320 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <circle cx="272" cy="34" r="18" fill="#FEF08A" opacity="0.85" />
            <ellipse cx="70" cy="40" rx="28" ry="11" fill="#FFFFFF" opacity="0.7" />
            <ellipse cx="180" cy="28" rx="22" ry="9" fill="#FFFFFF" opacity="0.65" />
            <path d="M0 165 Q95 142 180 162 T320 156 L320 200 L0 200 Z" fill="#4ADE80" opacity="0.55" />
          </svg>
        )}

        {!transparentStage && bgTheme.motif === 'aurora' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-2/3 opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at 30% 25%, rgba(52, 211, 153, 0.55), transparent 55%), radial-gradient(ellipse at 75% 35%, rgba(56, 189, 248, 0.45), transparent 55%)',
            }}
          />
        )}

        {!transparentStage && bgTheme.motif === 'dragon_lair' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 320 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id="dragonMagma" cx="50%" cy="88%" r="62%">
                <stop offset="0%" stopColor="#F97316" stopOpacity="0.6" />
                <stop offset="55%" stopColor="#DC2626" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#0F0714" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="200" fill="url(#dragonMagma)" />
            <path d="M0 175 L58 148 L106 168 L172 142 L238 166 L282 146 L320 170 L320 200 L0 200 Z" fill="#1C090C" opacity="0.72" />
            <circle cx="52" cy="118" r="2.2" fill="#FDE047" />
            <circle cx="88" cy="72" r="1.8" fill="#FB923C" />
            <circle cx="248" cy="64" r="2.3" fill="#FDE047" />
            <circle cx="272" cy="126" r="2" fill="#F87171" />
            <circle cx="195" cy="40" r="1.6" fill="#FDBA74" />
          </svg>
        )}

        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerUp={handlePointerUp}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId);
            pinchStartDistRef.current = null;
            draggingRef.current = false;
          }}
          className={`relative z-[2] h-full w-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''}`}
          aria-label="Avatar 3D Interaktif"
        >
          {webglError && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
              <RobloxAvatarSnapshot
                config={config}
                frame={frame}
                size="lg"
                level={levelBadge?.level}
                rank={rankBadge ?? undefined}
                alt={label || (hideSukmaBranding ? 'Avatar Juara Sains' : 'Avatar Juara PintarVerse')}
                hideSukmaBranding={hideSukmaBranding}
              />
              <span className="rounded-xl bg-white/90 px-3 py-1 text-xs font-bold text-slate-800 shadow-xs">
                Mode Visual Hemat Daya
              </span>
            </div>
          )}
        </div>

        {(showStudioControls || enableZoom) && !webglError && (
          <div
            className={`absolute ${hasTopHud ? 'top-11' : 'top-3'} left-3 z-10 flex flex-wrap items-center gap-1 rounded-xl border border-white/75 bg-white/92 px-1.5 py-1 shadow-sm backdrop-blur-xs`}
          >
            <button
              type="button"
              onClick={() => applyZoom(zoomLevel - 0.14)}
              aria-label="Perkecil zoom avatar"
              title="Zoom Keluar"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(1)}
              title="Reset Zoom 100%"
              className="rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-700 hover:bg-slate-100 tabular-nums"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoomLevel + 0.14)}
              aria-label="Perbesar zoom avatar"
              title="Zoom Masuk"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoTurntable((prev) => {
                  const next = !prev;
                  if (next) {
                    manualYawActiveRef.current = true;
                    setHasRotatedManually(true);
                  }
                  return next;
                });
              }}
              title="Putar Otomatis 360 Derajat"
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-bold transition ${
                autoTurntable
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCw className={`h-3 w-3 ${autoTurntable ? 'animate-spin' : ''}`} />
              <span>360°</span>
            </button>
          </div>
        )}

        {tapPopMsg && (
          <div
            className={`pointer-events-none absolute ${
              hasTopHud && (showStudioControls || enableZoom) ? 'top-20' : 'top-11'
            } left-1/2 -translate-x-1/2 z-10 rounded-2xl border-2 border-amber-300 bg-white px-3 py-1 font-display text-xs font-bold text-slate-900 shadow-md`}
          >
            {tapPopMsg}
          </div>
        )}

        {!transparentStage && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2 flex-wrap">
            {activeShirtEffect && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm">
                <Sparkles className="h-3 w-3 shrink-0" style={{ color: activeShirtEffect.badgeHex }} />
                <span className="truncate max-w-[180px]">{activeShirtEffect.name}</span>
              </div>
            )}
            {activePetMeta && (
              <div
                className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
                  activePetMeta.exclusive
                    ? 'border-red-700 bg-red-600 text-white'
                    : 'border-slate-200 bg-white/95 text-slate-800'
                }`}
              >
                {activePetMeta.id === 'pet_dragon_fire' ? (
                  <Flame className="h-3 w-3 shrink-0 text-amber-200" />
                ) : (
                  <PawPrint className="h-3 w-3 shrink-0" style={{ color: activePetMeta.badgeHex }} />
                )}
                <span className="truncate max-w-[155px]">{activePetMeta.shortLabel}</span>
                {petLevel > 1 && (
                  <span className="rounded bg-amber-300/90 px-1 py-0.2 font-mono text-[10px] font-extrabold text-slate-950">
                    Lv.{petLevel}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Android 17 Flat Tonal Emote HUD Control Bar */}
      {showEmoteControls && (
        <div
          className={
            transparentStage
              ? 'mx-auto mb-2 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/65 bg-white/90 px-2.5 py-1.5 shadow-md'
              : 'border-t border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2'
          }
        >
          <div className="flex items-center gap-1 flex-wrap">
            {emoteOptions.map((btn) => {
              const active = activeEmote === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setEmote(btn.id)}
                  className={`min-h-[34px] rounded-xl px-2.5 py-1 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    active
                      ? btn.isViral
                        ? 'bg-rose-600 text-white'
                        : 'bg-sky-600 text-white'
                      : btn.isViral
                        ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(hasRotatedManually || autoTurntable || Math.abs(zoomLevel - 1) > 0.02) && (
              <button
                type="button"
                onClick={handleResetFacing}
                className="min-h-[34px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                Reset Tampilan
              </button>
            )}
            {!transparentStage && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                <Sparkles className="h-3 w-3 text-amber-500" />
                {showStudioControls || enableZoom ? 'Geser 360° & Cubit/Scroll Zoom' : 'Ketuk / Geser 360°'}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface RobloxAvatarSnapshotProps {
  config: Avatar3DConfig;
  frame?: FrameId;
  size?: 'sm' | 'md' | 'lg';
  rank?: number;
  level?: number;
  alt?: string;
  hideSukmaBranding?: boolean;
}

function getRankBadgePillClass(rank: number): string {
  if (rank === 1) return 'bg-amber-400 text-slate-950 border-amber-500';
  if (rank === 2) return 'bg-slate-200 text-slate-900 border-slate-400';
  if (rank === 3) return 'bg-orange-500 text-white border-orange-600';
  if (rank <= 5) return 'bg-emerald-600 text-white border-emerald-700';
  if (rank <= 10) return 'bg-sky-600 text-white border-sky-700';
  return 'bg-slate-700 text-white border-slate-800';
}

export function RobloxAvatarSnapshot({
  config,
  frame = 'frame_default',
  size = 'md',
  rank,
  level,
  alt = 'Avatar 3D Siswa',
  hideSukmaBranding = false,
}: RobloxAvatarSnapshotProps) {
  const url = useAvatarSnapshot(config);
  const frameStyle = FRAME_STYLES[frame] || FRAME_STYLES.frame_default;
  const activePetMeta = config.pet && config.pet !== 'pet_none' ? PET_META[config.pet] : undefined;
  const hasSukmaEmblem = !hideSukmaBranding && hasEquippedSukmaItem(config, frame);

  const sizeClass =
    size === 'sm'
      ? 'h-12 w-12 rounded-xl'
      : size === 'lg'
        ? 'h-20 w-20 rounded-2xl'
        : 'h-14 w-14 rounded-2xl';

  return (
    <div
      className={`relative shrink-0 overflow-visible border-2 ${frameStyle.borderClass} ${frameStyle.bgClass} ${sizeClass} p-0.5 select-none ${
        typeof rank === 'number' && rank > 0 ? 'mt-2' : ''
      }`}
    >
      {typeof rank === 'number' && rank > 0 && (
        <span
          className={`absolute -top-2.5 z-10 inline-flex items-center justify-center rounded-md border px-1.5 py-px font-mono text-[10px] font-extrabold leading-tight tabular-nums whitespace-nowrap ${
            typeof level === 'number' && level > 0
              ? '-left-2'
              : 'left-1/2 -translate-x-1/2'
          } ${getRankBadgePillClass(rank)}`}
          title={`Peringkat #${rank}`}
        >
          #{rank}
        </span>
      )}

      {typeof level === 'number' && level > 0 && (
        <span
          className="pointer-events-none absolute -top-2 -right-2 z-10 inline-flex items-center justify-center rounded-md border border-white bg-sky-700 px-1 py-px font-mono text-[9px] font-extrabold leading-tight tabular-nums text-white shadow-sm"
          title={`Level ${level}`}
        >
          Lv.{level}
        </span>
      )}

      {url ? (
        <img
          src={url}
          alt={alt}
          className="h-full w-full rounded-[inherit] object-contain bg-white/85"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-[inherit] bg-sky-50 text-sky-700">
          <User className="h-6 w-6" />
        </div>
      )}

      {activePetMeta && (
        <span
          className="absolute -bottom-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-white"
          style={{ backgroundColor: activePetMeta.badgeHex }}
          title={`Pet: ${activePetMeta.name}`}
        >
          {activePetMeta.id === 'pet_dragon_fire' ? (
            <Flame className="h-2.5 w-2.5" />
          ) : (
            <PawPrint className="h-2.5 w-2.5" />
          )}
        </span>
      )}

      {hasSukmaEmblem ? (
        <span
          className="absolute -bottom-1.5 -right-1.5 flex h-5 w-6 items-center justify-center rounded-md border border-amber-300 bg-white px-0.5 shadow-sm"
          title="Atribut Resmi Kampus Mitra PintarVerse"
        >
          <SukmaLogoBadge size={18} showText={false} />
        </span>
      ) : (
        frame !== 'frame_default' && (
          <span
            className={`absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white ${frameStyle.badgeClass}`}
            title={frameStyle.label}
          >
            <FrameMiniEmblem frame={frame} className="h-3 w-3" />
          </span>
        )
      )}
    </div>
  );
}
