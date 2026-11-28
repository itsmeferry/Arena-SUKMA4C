import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, PawPrint, Sparkles, User } from 'lucide-react';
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
  interactive = true,
  heightClass = 'h-64 sm:h-72',
  label,
  preserveDrawingBuffer = false,
  onCanvasReady,
  orbitBadges,
  levelBadge = null,
}: RobloxAvatar3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<RobloxRig | null>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const [internalEmote, setInternalEmote] = useState<AvatarEmote>('idle');
  const activeEmote = controlledEmote ?? internalEmote;
  const emoteRef = useRef<AvatarEmote>(activeEmote);
  emoteRef.current = activeEmote;

  const [webglError, setWebglError] = useState(false);
  const [hasRotatedManually, setHasRotatedManually] = useState(false);
  const [tapPopMsg, setTapPopMsg] = useState<string | null>(null);

  const yawRef = useRef(0.14);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragMovedRef = useRef(false);
  const manualYawActiveRef = useRef(false);
  const pointerLookRef = useRef({ targetX: 0, targetY: 0, currentX: 0, currentY: 0 });
  const reactTimerRef = useRef(0);
  const tapMsgTimerRef = useRef<number | null>(null);

  const setEmote = (next: AvatarEmote) => {
    if (onEmoteChange) onEmoteChange(next);
    else setInternalEmote(next);
  };

  const handleResetFacing = () => {
    manualYawActiveRef.current = false;
    yawRef.current = 0.14;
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

    // Subtle grounded circular turntable plinth
    const baseGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.08, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.45,
      metalness: 0.12,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.04;
    baseMesh.receiveShadow = true;
    scene.add(baseMesh);

    const rimGeo = new THREE.TorusGeometry(0.96, 0.025, 8, 36);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.3,
      metalness: 0.25,
    });
    rimMatRef.current = rimMat;
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.002;
    scene.add(rimMesh);

    const getFramingDistance = (aspect: number) =>
      aspect < 1 ? 8.15 / Math.max(0.75, aspect) : 7.95;

    const initialAspect = width / height;
    const camera = new THREE.PerspectiveCamera(36, initialAspect, 0.1, 40);
    camera.position.set(0, 1.76, getFramingDistance(initialAspect));
    camera.lookAt(0, 1.66, 0);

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
        camera.aspect = aspect;
        camera.position.z = getFramingDistance(aspect);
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

      if (reactTimerRef.current > 0) {
        reactTimerRef.current = Math.max(0, reactTimerRef.current - dt);
      }
      const reactStrength = reactTimerRef.current > 0 ? reactTimerRef.current / 0.85 : 0;

      if (rigRef.current) {
        if (!draggingRef.current && !manualYawActiveRef.current) {
          yawRef.current = 0.14 + Math.sin(elapsed * 0.85) * 0.14;
        }
        rigRef.current.root.rotation.y = yawRef.current;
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

    startLoop();

    return () => {
      disposed = true;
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
      disposeObject3D(baseMesh);
      disposeObject3D(rimMesh);
      disposeStudio();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      onCanvasReady?.(null);
      sceneRef.current = null;
    };
  }, [preserveDrawingBuffer]);

  // Swap character rig seamlessly whenever Avatar3DConfig, frame, rankBadge, or orbitBadges changes
  const configKey = serializeAvatarKey(config);
  const orbitKey = orbitBadges && orbitBadges.length > 0 ? orbitBadges.join('|') : '';
  const rankKey = rankBadge ?? 0;
  const loadoutRarity = getAvatarLoadoutRarity(config, frame);
  const effectiveBgKey =
    loadoutRarity.tier === 'rare' && (!config.background || config.background === 'bg_sky_arena')
      ? config.pet === 'pet_dragon_fire' || frame === 'frame_dragon_fire'
        ? 'bg_dragon_lair'
        : 'bg_gold_podium'
      : config.background || 'bg_sky_arena';
  const bgTheme = BACKGROUND_THEMES[effectiveBgKey] || BACKGROUND_THEMES.bg_sky_arena;
  const hasSukmaEmblem = hasEquippedSukmaItem(config, frame);
  const activeShirtEffect = SHIRT_EFFECT_META[config.shirt];
  const activePetMeta = config.pet && config.pet !== 'pet_none' ? PET_META[config.pet] : undefined;

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rimMatRef.current) {
      rimMatRef.current.color.set(bgTheme.rimHex);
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
    });
    nextRig.root.rotation.y = yawRef.current;
    scene.add(nextRig.root);
    rigRef.current = nextRig;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey, orbitKey, frame, rankKey, flightMode, webglError]);

  const frameStyle = FRAME_STYLES[frame] || FRAME_STYLES.frame_default;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    draggingRef.current = true;
    dragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerLookRef.current.targetX = Math.max(-1, Math.min(1, nx));
      pointerLookRef.current.targetY = Math.max(-1, Math.min(1, ny));
    }

    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 4) {
      dragMovedRef.current = true;
      manualYawActiveRef.current = true;
      setHasRotatedManually(true);
    }
    yawRef.current += dx * 0.012;
    dragStartXRef.current = e.clientX;
  };

  const handlePointerLeave = () => {
    pointerLookRef.current.targetX = 0;
    pointerLookRef.current.targetY = 0;
  };

  const handlePointerUp = () => {
    if (!interactive) return;
    draggingRef.current = false;
    if (!dragMovedRef.current) {
      reactTimerRef.current = 0.85;
      const cheers = ['Semangat!', 'Juara SUKMA!', 'Gas Pol!', 'Keren!'];
      setTapPopMsg(cheers[Math.floor(Math.random() * cheers.length)]);
      if (tapMsgTimerRef.current) window.clearTimeout(tapMsgTimerRef.current);
      tapMsgTimerRef.current = window.setTimeout(() => setTapPopMsg(null), 1300);
    }
  };

  useEffect(() => {
    return () => {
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
      className={`relative overflow-hidden rounded-3xl border ${frameStyle.borderClass} ${frameStyle.bgClass} flex flex-col justify-between select-none`}
    >
      {/* Top-right frame & SUKMA crest emblem */}
      {(frame !== 'frame_default' || hasSukmaEmblem) && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-1.5">
          {hasSukmaEmblem && (
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300/80 bg-white/95 px-2 py-1 shadow-sm"
              title="Atribut Resmi SUKMA Malang"
            >
              <SukmaLogoBadge size={26} showText={false} />
            </div>
          )}
          {frame !== 'frame_default' && (
            <div className="flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold border border-slate-200/80 bg-white text-slate-900">
              <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${frameStyle.badgeClass}`}>
                <FrameMiniEmblem frame={frame} className="h-2.5 w-2.5" />
              </span>
              <span>{frameStyle.label}</span>
            </div>
          )}
        </div>
      )}

      {(label || levelBadge || (typeof rankBadge === 'number' && rankBadge > 0)) && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[82%]">
          {levelBadge && (
            <span
              className="inline-flex items-center gap-1 rounded-xl border border-white/80 px-2.5 py-1 font-mono text-[11px] font-extrabold text-white shadow-sm"
              style={{ backgroundColor: levelBadge.colorHex || '#0284C7' }}
              title={
                levelBadge.badgeName
                  ? `Lv. ${levelBadge.level} · ${levelBadge.title || ''} (${levelBadge.badgeName})`
                  : `Level ${levelBadge.level}`
              }
            >
              <span>Lv.{levelBadge.level}</span>
              {levelBadge.title && (
                <span className="hidden sm:inline font-sans font-bold opacity-95 truncate max-w-[120px]">
                  · {levelBadge.title}
                </span>
              )}
            </span>
          )}
          {typeof rankBadge === 'number' && rankBadge > 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono text-[11px] font-extrabold shadow-sm ${getRankBadgePillClass(rankBadge)}`}
              title={`Peringkat #${rankBadge}`}
            >
              <span>Peringkat #{rankBadge}</span>
            </span>
          )}
          {label && (
            <div className="rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-800 truncate">
              {label}
            </div>
          )}
        </div>
      )}

      {/* 3D Canvas Viewport with Customizable Background Stage */}
      <div
        className={`relative w-full ${heightClass}`}
        style={{
          background: `radial-gradient(circle at 50% 38%, ${bgTheme.spotlightHex}50 0%, transparent 56%), linear-gradient(180deg, ${bgTheme.topHex} 0%, ${bgTheme.bottomHex} 100%)`,
        }}
      >
        {bgTheme.stars && (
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

        {bgTheme.motif === 'park' && (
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

        {bgTheme.motif === 'aurora' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-2/3 opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at 30% 25%, rgba(52, 211, 153, 0.55), transparent 55%), radial-gradient(ellipse at 75% 35%, rgba(56, 189, 248, 0.45), transparent 55%)',
            }}
          />
        )}

        {bgTheme.motif === 'dragon_lair' && (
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
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className={`relative z-[2] h-full w-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''}`}
          aria-label="Avatar 3D Interaktif"
        >
          {webglError && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
              <User className="h-10 w-10 text-sky-600" />
              <span className="text-xs font-bold text-slate-700">Avatar 3D Juara</span>
            </div>
          )}
        </div>

        {tapPopMsg && (
          <div className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-10 rounded-2xl border-2 border-amber-300 bg-white px-3 py-1 font-display text-xs font-bold text-slate-900 shadow-md">
            {tapPopMsg}
          </div>
        )}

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
            </div>
          )}
        </div>
      </div>

      {/* Android 17 Flat Tonal Emote HUD Control Bar */}
      {showEmoteControls && (
        <div className="border-t border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2">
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
            {hasRotatedManually && (
              <button
                type="button"
                onClick={handleResetFacing}
                className="min-h-[34px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                Hadap Depan
              </button>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              <Sparkles className="h-3 w-3 text-amber-500" />
              Ketuk / Geser 360°
            </span>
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
}: RobloxAvatarSnapshotProps) {
  const url = useAvatarSnapshot(config);
  const frameStyle = FRAME_STYLES[frame] || FRAME_STYLES.frame_default;
  const activePetMeta = config.pet && config.pet !== 'pet_none' ? PET_META[config.pet] : undefined;
  const hasSukmaEmblem = hasEquippedSukmaItem(config, frame);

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
          className={`absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 inline-flex items-center justify-center rounded-md border px-1.5 py-px font-mono text-[10px] font-extrabold leading-tight tabular-nums whitespace-nowrap ${getRankBadgePillClass(rank)}`}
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
          title="Atribut Resmi SUKMA Malang"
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
