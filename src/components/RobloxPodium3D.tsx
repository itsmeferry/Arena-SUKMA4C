import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, Gift, Medal, Music, PawPrint, Sparkles, Trophy } from 'lucide-react';
import {
  EMOTE_META,
  FRAME_STYLES,
  PET_META,
  hasEquippedSukmaItem,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import type { AvatarEmote, LeaderboardEntry } from '../types/quiz';
import { serializeAvatarKey } from '../utils/avatarSnapshotCache';
import {
  animateRobloxRig,
  buildRobloxCharacter,
  detectSoftwareWebGL,
  disposeObject3D,
  scheduleNextAfterDraw,
  setupAvatarStudioScene,
  type RobloxRig,
} from '../utils/robloxAvatarBuilder';
import { SukmaLogoBadge } from './SukmaLogoBadge';

interface RobloxPodium3DProps {
  entries: LeaderboardEntry[];
  accentHex?: string;
  currentStudentName?: string;
  onShareEntry?: (entry: LeaderboardEntry) => void;
}

interface PodiumSlot {
  rank: 1 | 2 | 3;
  entry: LeaderboardEntry;
  x: number;
  pedestalHeight: number;
  pedestalHex: string;
  trimHex: string;
  emote: AvatarEmote;
}

function createRankPlaqueTexture(rank: 1 | 2 | 3, primaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 192);

  // Classic Roblox brick top strip accent
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 0, 256, 18);

  // Outer plaque frame
  ctx.strokeStyle = rank === 1 ? '#FEF08A' : rank === 2 ? '#E2E8F0' : '#FED7AA';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 172);

  // Center medallion circle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(128, 86, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rank === 1 ? '#D97706' : rank === 2 ? '#475569' : '#C2410C';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 54px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${rank}`, 128, 88);

  // Crisp Roblox Rank Label Bar
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(44, 142, 168, 32, 10);
  ctx.fill();

  ctx.fillStyle = rank === 1 ? '#FACC15' : '#FFFFFF';
  ctx.font = '800 18px "Fredoka", sans-serif';
  ctx.fillText(rank === 1 ? 'JUARA SUKMA' : rank === 2 ? 'RUNNER UP' : 'JUARA 3', 128, 159);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function RobloxPodium3D({
  entries,
  currentStudentName,
  onShareEntry,
}: RobloxPodium3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigsRef = useRef<{ rig: RobloxRig; emote: AvatarEmote; phase: number; baseY: number }[]>([]);
  const trophyRef = useRef<THREE.Group | null>(null);
  const trophyBaseYRef = useRef<number>(4.05);
  const sparklesRef = useRef<{ mesh: THREE.Object3D; baseY: number; phase: number }[]>([]);
  const vipHalosRef = useRef<THREE.Object3D[]>([]);
  const [webglError, setWebglError] = useState(false);

  const normalizedCurrent = currentStudentName?.trim().toLowerCase() || '';

  const slots = useMemo<PodiumSlot[]>(() => {
    const top3 = entries.slice(0, 3);
    const out: PodiumSlot[] = [];
    if (top3[1]) {
      out.push({
        rank: 2,
        entry: top3[1],
        x: -2.95,
        pedestalHeight: 0.72,
        pedestalHex: '#334155',
        trimHex: '#94A3B8',
        emote: 'wave',
      });
    }
    if (top3[0]) {
      out.push({
        rank: 1,
        entry: top3[0],
        x: 0,
        pedestalHeight: 1.14,
        pedestalHex: '#D97706',
        trimHex: '#FACC15',
        emote: top3.length === 1 ? 'dance' : 'cheer',
      });
    }
    if (top3[2]) {
      out.push({
        rank: 3,
        entry: top3[2],
        x: 2.95,
        pedestalHeight: 0.52,
        pedestalHex: '#B45309',
        trimHex: '#FB923C',
        emote: 'idle',
      });
    }
    return out;
  }, [entries]);

  const hasViralHopOnPodium = useMemo(
    () => slots.some((s) => s.entry.avatar3d?.equippedEmote === 'emote_viral_hop'),
    [slots],
  );

  const podiumSignature = useMemo(
    () =>
      slots
        .map(
          (s) =>
            `${s.rank}:${s.entry.studentName}:${s.entry.equippedFrame || 'frame_default'}:${serializeAvatarKey(
              resolveStudentAvatar3d({ name: s.entry.studentName, avatar3d: s.entry.avatar3d }),
            )}`,
        )
        .join('||') + `::vip=${hasViralHopOnPodium ? 1 : 0}`,
    [slots, hasViralHopOnPodium],
  );

  // Initialize shared WebGL Roblox Championship Stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const isTouch =
      typeof navigator !== 'undefined' &&
      (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isTouch ? 1.35 : 1.75));

    const width = Math.max(260, container.clientWidth);
    const height = Math.max(220, container.clientHeight);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const disposeStudio = setupAvatarStudioScene(renderer, scene, isSoftwareGl, {
      lowCost: isTouch,
    });

    // Wide Luxury Obsidian-Marble Championship Stage Deck (clean open sky behind winners)
    const stageTopMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      roughness: 0.22,
      metalness: 0.55,
    });
    const stageSideMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      roughness: 0.35,
      metalness: 0.45,
    });
    const stagePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(4.85, 5.2, 0.24, 48),
      [stageSideMat, stageTopMat, stageSideMat],
    );
    stagePlate.position.set(0, -0.12, 0);
    stagePlate.receiveShadow = true;
    scene.add(stagePlate);

    // Dual Luxury Gold & Emerald Glowing Stage Rim Rings
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#D97706',
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.78,
    });
    const frontTrim = new THREE.Mesh(new THREE.TorusGeometry(4.92, 0.058, 12, 64), trimMat);
    frontTrim.rotation.x = Math.PI / 2;
    frontTrim.position.set(0, 0.01, 0);
    scene.add(frontTrim);

    const innerGlowMat = new THREE.MeshStandardMaterial({
      color: '#34D399',
      emissive: '#10B981',
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.5,
    });
    const stepBlock = new THREE.Mesh(new THREE.TorusGeometry(4.32, 0.034, 10, 64), innerGlowMat);
    stepBlock.rotation.x = Math.PI / 2;
    stepBlock.position.set(0, 0.012, 0);
    scene.add(stepBlock);

    // Warm Championship Spotlights for Festive Luxury Sheen
    const crownSpotLight = new THREE.PointLight('#FDE047', 2.4, 16, 1.4);
    crownSpotLight.position.set(0, 5.4, 2.5);
    scene.add(crownSpotLight);

    const leftFestiveLight = new THREE.PointLight('#38BDF8', 1.45, 14, 1.5);
    leftFestiveLight.position.set(-4.2, 3.8, 2.6);
    scene.add(leftFestiveLight);

    const rightFestiveLight = new THREE.PointLight('#F472B6', 1.45, 14, 1.5);
    rightFestiveLight.position.set(4.2, 3.8, 2.6);
    scene.add(rightFestiveLight);

    const getPodiumDist = (aspect: number) =>
      aspect < 1.3 ? 12.8 * (1.3 / Math.max(0.82, aspect)) : 12.2;

    const initialAspect = width / height;
    const camera = new THREE.PerspectiveCamera(36, initialAspect, 0.1, 55);
    camera.position.set(0, 3.05, getPodiumDist(initialAspect));
    camera.lookAt(0, 2.24, -0.05);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver((entriesObs) => {
      for (const entry of entriesObs) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(160, Math.floor(entry.contentRect.height));
        const aspect = w / h;
        camera.aspect = aspect;
        camera.position.z = getPodiumDist(aspect);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let cancelNext: (() => void) | null = null;
    let disposed = false;
    let inViewport = true;

    const stopLoop = () => {
      cancelNext?.();
      cancelNext = null;
    };

    const tick = () => {
      if (disposed || !inViewport || document.hidden) {
        cancelNext = null;
        return;
      }

      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      for (const item of rigsRef.current) {
        item.rig.root.rotation.y = Math.sin(elapsed * 0.72 + item.phase) * 0.15;
        animateRobloxRig(item.rig, item.emote, elapsed, dt, item.phase);
      }

      if (trophyRef.current) {
        trophyRef.current.rotation.y = elapsed * 1.65;
        trophyRef.current.position.y = trophyBaseYRef.current + Math.sin(elapsed * 2.6) * 0.08;
      }

      for (let i = 0; i < vipHalosRef.current.length; i++) {
        const halo = vipHalosRef.current[i];
        halo.rotation.z = elapsed * (i % 2 === 0 ? 1.3 : -1.1);
        const s = 1 + Math.sin(elapsed * 3.4 + i) * 0.05;
        halo.scale.set(s, s, 1);
      }

      for (const sp of sparklesRef.current) {
        sp.mesh.rotation.y = elapsed * 2.1 + sp.phase;
        sp.mesh.rotation.x = Math.cos(elapsed * 1.4 + sp.phase) * 0.45;
        sp.mesh.rotation.z = Math.sin(elapsed * 1.6 + sp.phase) * 0.35;
        sp.mesh.position.y = sp.baseY + Math.sin(elapsed * 2.3 + sp.phase) * 0.16;
      }

      renderer.render(scene, camera);
      cancelNext = scheduleNextAfterDraw(gl, isSoftwareGl, tick);
    };

    const startLoop = () => {
      if (disposed || cancelNext !== null || !inViewport || document.hidden) return;
      clock.getDelta();
      tick();
    };

    const intersectionObserver = new IntersectionObserver(
      (obsEntries) => {
        inViewport = obsEntries[0]?.isIntersecting ?? true;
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeObject3D(stagePlate);
      disposeObject3D(frontTrim);
      disposeObject3D(stepBlock);
      rigsRef.current = [];
      trophyRef.current = null;
      vipHalosRef.current = [];
      sparklesRef.current = [];
      disposeStudio();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Populate studded Roblox pedestals, Top 3 avatars with pets + readable badges
  const stageGroupRef = useRef<THREE.Group | null>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (stageGroupRef.current) {
      scene.remove(stageGroupRef.current);
      disposeObject3D(stageGroupRef.current);
      stageGroupRef.current = null;
    }
    rigsRef.current = [];
    trophyRef.current = null;
    vipHalosRef.current = [];
    sparklesRef.current = [];

    const group = new THREE.Group();

    slots.forEach((slot, idx) => {
      // Luxury Metallic Beveled Base Collar + Glowing LED Halo Ring
      const collarMat = new THREE.MeshStandardMaterial({
        color: '#0F172A',
        roughness: 0.25,
        metalness: 0.7,
      });
      const baseCollar = new THREE.Mesh(
        new THREE.BoxGeometry(1.86, 0.14, 1.66),
        collarMat,
      );
      baseCollar.position.set(slot.x, 0.07, 0);
      group.add(baseCollar);

      const haloMat = new THREE.MeshStandardMaterial({
        color: slot.trimHex,
        emissive: slot.trimHex,
        emissiveIntensity: slot.rank === 1 ? 0.95 : 0.65,
        roughness: 0.2,
      });
      const floorHalo = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.028, 10, 40), haloMat);
      floorHalo.rotation.x = Math.PI / 2;
      floorHalo.position.set(slot.x, 0.018, 0);
      group.add(floorHalo);

      // Sleek Metallic Championship Pedestal + Illuminated Rank Plaque
      const pedMat = new THREE.MeshStandardMaterial({
        color: slot.rank === 1 ? '#B45309' : slot.rank === 2 ? '#475569' : '#9A3412',
        emissive: slot.pedestalHex,
        emissiveIntensity: slot.rank === 1 ? 0.22 : 0.1,
        roughness: 0.22,
        metalness: 0.68,
      });
      const plaqueTex = createRankPlaqueTexture(slot.rank, slot.pedestalHex);
      const frontMat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.22,
        metalness: 0.24,
      });

      const pedMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.58, slot.pedestalHeight, 1.42),
        [pedMat, pedMat, pedMat, pedMat, frontMat, pedMat],
      );
      pedMesh.position.set(slot.x, slot.pedestalHeight / 2 + 0.08, 0);
      pedMesh.castShadow = true;
      pedMesh.receiveShadow = true;
      group.add(pedMesh);

      // Gleaming Metallic Trim Crown Cap
      const topTrimMat = new THREE.MeshStandardMaterial({
        color: slot.trimHex,
        emissive: slot.trimHex,
        emissiveIntensity: slot.rank === 1 ? 0.45 : 0.22,
        roughness: 0.16,
        metalness: 0.78,
      });
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.54), topTrimMat);
      topTrim.position.set(slot.x, slot.pedestalHeight + 0.1, 0);
      group.add(topTrim);

      // Luxury Joget LANGKA VIP Stage Spotlights & Rotating Prismatic Rings
      if (hasViralHopOnPodium) {
        const beamColor =
          slot.rank === 1 ? '#FACC15' : slot.rank === 2 ? '#38BDF8' : '#F472B6';
        const beamMat = new THREE.MeshBasicMaterial({
          color: beamColor,
          transparent: true,
          opacity: slot.rank === 1 ? 0.16 : 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const beamCone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 1.25, 5.4, 20, 1, true),
          beamMat,
        );
        beamCone.position.set(slot.x, slot.pedestalHeight + 2.75, 0);
        group.add(beamCone);

        const vipRingMat = new THREE.MeshStandardMaterial({
          color: beamColor,
          emissive: beamColor,
          emissiveIntensity: 0.95,
          roughness: 0.15,
          metalness: 0.75,
        });
        const vipRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.036, 10, 40), vipRingMat);
        vipRing.rotation.x = Math.PI / 2;
        vipRing.position.set(slot.x, slot.pedestalHeight + 0.17, 0);
        group.add(vipRing);
        vipHalosRef.current.push(vipRing);
      }

      // Character standing cleanly on pedestal top with Pet, Overhead Rank Crest & Viral Dance
      const cfg = resolveStudentAvatar3d({
        name: slot.entry.studentName,
        avatar3d: slot.entry.avatar3d,
      });
      const rig = buildRobloxCharacter(cfg, {
        frame: slot.entry.equippedFrame,
        rankBadge: slot.rank,
        flightMode: 'podium',
      });
      rig.root.position.set(slot.x, slot.pedestalHeight + 0.15, 0);
      group.add(rig.root);

      const activeSlotEmote: AvatarEmote =
        cfg.equippedEmote && cfg.equippedEmote !== 'idle'
          ? (cfg.equippedEmote as AvatarEmote)
          : slot.emote;

      rigsRef.current.push({
        rig,
        emote: activeSlotEmote,
        phase: idx * 1.4,
        baseY: slot.pedestalHeight + 0.15,
      });

      // Floating rotating 3D Royal Crown Trophy clearly above Rank #1 overhead badge
      if (slot.rank === 1) {
        const trophyGroup = new THREE.Group();
        const trophyGoldMat = new THREE.MeshStandardMaterial({
          color: '#FDE047',
          emissive: '#F59E0B',
          emissiveIntensity: 0.72,
          roughness: 0.14,
          metalness: 0.82,
        });
        const gemMat = new THREE.MeshStandardMaterial({
          color: '#10B981',
          emissive: '#34D399',
          emissiveIntensity: 0.85,
          roughness: 0.12,
        });
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.26, 16), trophyGoldMat);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.13, 12), trophyGoldMat);
        stem.position.y = -0.18;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.07, 14), trophyGoldMat);
        base.position.y = -0.25;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
        star.position.y = 0.24;
        trophyGroup.add(cup, stem, base, star);

        const baseY = slot.pedestalHeight + 3.62;
        trophyGroup.position.set(slot.x, baseY, 0);
        group.add(trophyGroup);
        trophyRef.current = trophyGroup;
        trophyBaseYRef.current = baseY;
      }
    });

    if (hasViralHopOnPodium) {
      const grandStageHaloMat = new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#F59E0B',
        emissiveIntensity: 1.05,
        roughness: 0.15,
        metalness: 0.85,
      });
      const grandStageHalo = new THREE.Mesh(
        new THREE.TorusGeometry(4.62, 0.045, 10, 64),
        grandStageHaloMat,
      );
      grandStageHalo.rotation.x = Math.PI / 2;
      grandStageHalo.position.set(0, 0.03, 0);
      group.add(grandStageHalo);
      vipHalosRef.current.push(grandStageHalo);

      const vipSpotlight = new THREE.PointLight('#FACC15', 3.1, 18, 1.3);
      vipSpotlight.position.set(0, 6.2, 2.2);
      group.add(vipSpotlight);
    }

    // Festive Luxury Confetti Ribbons, Golden Stars & Sparkling Gems (shared 3 geoms & 6 mats)
    const sparkleHexes = ['#FACC15', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#A855F7'];
    const sparkleMats = sparkleHexes.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: hasViralHopOnPodium ? 1.1 : 0.85,
          roughness: 0.16,
          metalness: 0.45,
        }),
    );
    const sparkleGeoms = [
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.BoxGeometry(0.115, 0.042, 0.072),
      new THREE.TetrahedronGeometry(0.088, 0),
    ];
    const sparkleCoords = [
      [-4.1, 2.35, -0.5],
      [-3.45, 3.35, 0.2],
      [-1.75, 3.65, -0.35],
      [-1.35, 2.45, 0.95],
      [1.35, 2.45, 0.95],
      [1.75, 3.65, -0.35],
      [3.45, 3.25, 0.2],
      [4.1, 2.15, -0.5],
      [-3.75, 1.15, 0.95],
      [3.75, 1.05, 0.95],
      [-2.55, 4.15, -0.4],
      [2.55, 4.05, -0.4],
      [-0.85, 4.25, -0.2],
      [0.85, 4.25, -0.2],
      [-4.3, 2.95, 0.5],
      [4.3, 2.85, 0.5],
      [-2.05, 1.75, 1.25],
      [2.05, 1.75, 1.25],
      [-2.95, 2.65, -0.85],
      [2.95, 2.65, -0.85],
      [-0.55, 3.25, 0.95],
      [0.55, 3.25, 0.95],
      [-4.05, 0.75, -0.15],
      [4.05, 0.75, -0.15],
    ];
    sparkleCoords.forEach(([sx, sy, sz], i) => {
      const mesh = new THREE.Mesh(
        sparkleGeoms[i % sparkleGeoms.length],
        sparkleMats[i % sparkleMats.length],
      );
      mesh.position.set(sx, sy, sz);
      group.add(mesh);
      sparklesRef.current.push({ mesh, baseY: sy, phase: i * 0.78 });
    });

    scene.add(group);
    stageGroupRef.current = group;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podiumSignature, webglError]);

  if (slots.length === 0) return null;

  const podiumBadges = slots;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border shadow-lg ${
        hasViralHopOnPodium ? 'border-amber-300' : 'border-amber-400/50'
      }`}
      style={{
        background: hasViralHopOnPodium
          ? 'radial-gradient(circle at 50% 14%, rgba(250, 204, 21, 0.34) 0%, rgba(244, 114, 182, 0.18) 34%, rgba(56, 189, 248, 0.16) 58%, transparent 80%), linear-gradient(180deg, #0D0B26 0%, #1C133E 52%, #0C1A2A 100%)'
          : 'radial-gradient(circle at 50% 18%, rgba(250, 204, 21, 0.22) 0%, rgba(16, 185, 129, 0.14) 38%, transparent 72%), linear-gradient(180deg, #090D1F 0%, #101936 52%, #0A1B1E 100%)',
      }}
    >
      {/* Festive Subtle Starlight Overlay */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 320"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        preserveAspectRatio="none"
      >
        <circle cx="72" cy="48" r="2.2" fill="#FDE047" />
        <circle cx="145" cy="92" r="1.6" fill="#38BDF8" />
        <circle cx="240" cy="36" r="2.5" fill="#F472B6" />
        <circle cx="385" cy="24" r="2" fill="#FFFFFF" />
        <circle cx="520" cy="44" r="2.4" fill="#FDE047" />
        <circle cx="640" cy="78" r="1.8" fill="#34D399" />
        <circle cx="732" cy="38" r="2.2" fill="#FDE047" />
        <circle cx="110" cy="184" r="1.5" fill="#FFFFFF" />
        <circle cx="695" cy="176" r="1.8" fill="#F472B6" />
      </svg>

      {/* SUKMA MALANG Championship Header (Clean, without Roblox wording) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
        <div className="inline-flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-slate-950/90 px-3.5 py-2 shadow-sm">
          <SukmaLogoBadge size={40} showText={false} className="shrink-0" />
          <div className="leading-tight">
            <h3 className="font-display text-xs sm:text-sm font-bold tracking-wide uppercase text-amber-300">
              Podium Juara · SUKMA Malang
            </h3>
            <p className="text-[11px] font-semibold text-emerald-300">
              {hasViralHopOnPodium
                ? 'Panggung VIP Super Langka · Sorotan Emas Juara'
                : 'MI Islamiyah Kebonsari · Panggung Kehormatan Juara'}
            </p>
          </div>
        </div>
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${
            hasViralHopOnPodium
              ? 'border-amber-300 bg-amber-400/25 text-amber-100'
              : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
          }`}
        >
          <Trophy className="h-3.5 w-3.5 text-amber-300" />
          <span>
            {hasViralHopOnPodium
              ? 'Joget Super Langka · Panggung VIP'
              : '3 Besar Terbaik · Pet & Lencana Juara'}
          </span>
        </span>
      </div>

      {!webglError ? (
        <div
          ref={containerRef}
          className="relative z-10 h-72 sm:h-88 w-full"
          aria-label="Podium Juara 3D SUKMA Malang Top 3"
        />
      ) : (
        <div className="relative z-10 h-36 flex items-center justify-center text-xs font-bold text-slate-300">
          Podium 3 Juara Teratas · SUKMA Malang
        </div>
      )}

      {/* Android 17 Minimalist Flat Champion Nameplates below 3D Podium */}
      <div
        className={`relative z-10 grid gap-2.5 px-4 pb-4 ${
          podiumBadges.length === 1
            ? 'grid-cols-1 max-w-xs mx-auto'
            : podiumBadges.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {podiumBadges.map((slot) => {
          const frameStyle = slot.entry.equippedFrame
            ? FRAME_STYLES[slot.entry.equippedFrame]
            : FRAME_STYLES.frame_default;
          const medalColor =
            slot.rank === 1
              ? 'bg-amber-400 text-slate-950'
              : slot.rank === 2
                ? 'bg-slate-200 text-slate-950'
                : 'bg-orange-500 text-white';
          const cardRing =
            slot.rank === 1
              ? 'border-amber-400 bg-amber-50'
              : slot.rank === 2
                ? 'border-slate-300 bg-white'
                : 'border-orange-300 bg-white';
          const waitingQuiz = slot.entry.rankingPoints === 0 && slot.entry.totalGraded === 0;
          const petId = slot.entry.avatar3d?.pet;
          const petMeta = petId && petId !== 'pet_none' ? PET_META[petId] : undefined;
          const emoteId = slot.entry.avatar3d?.equippedEmote;
          const viralEmoteMeta =
            emoteId && emoteId.startsWith('emote_') ? EMOTE_META[emoteId] : undefined;
          const badgeCount = slot.entry.completedSubjects?.length ?? slot.entry.earnedBadgeCount ?? 0;
          const isOwnSlot = Boolean(
            normalizedCurrent && slot.entry.studentName.trim().toLowerCase() === normalizedCurrent,
          );
          const hasSukmaEmblem = hasEquippedSukmaItem(
            slot.entry.avatar3d,
            slot.entry.equippedFrame,
          );

          return (
            <div
              key={`${slot.rank}-${slot.entry.id}`}
              className={`rounded-2xl border p-3 text-center ${cardRing}`}
            >
              <div className="flex items-center justify-center gap-1.5">
                <span
                  className={`inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-lg font-mono text-xs font-extrabold tabular-nums ${medalColor}`}
                >
                  #{slot.rank}
                </span>
                {slot.rank === 1 ? (
                  <Trophy className="h-4 w-4 text-amber-500 shrink-0" />
                ) : (
                  <Medal className="h-4 w-4 text-slate-500 shrink-0" />
                )}
                <span className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                  {slot.entry.studentName}
                </span>
                {hasSukmaEmblem && (
                  <span title="Atribut Resmi SUKMA Malang" className="shrink-0">
                    <SukmaLogoBadge size={22} showText={false} />
                  </span>
                )}
              </div>

              <div className="mt-1 font-mono text-xs font-bold tabular-nums text-slate-700">
                {typeof slot.entry.level === 'number' && slot.entry.level > 0 && (
                  <span className="mr-1.5 inline-flex items-center rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-800">
                    Lv.{slot.entry.level}
                  </span>
                )}
                {waitingQuiz
                  ? 'Belum ikut kuis'
                  : `${slot.entry.rankingPoints} pts · Nilai ${slot.entry.score}`}
              </div>

              <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap text-[11px] font-bold">
                {petMeta && (
                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-white"
                    style={{ backgroundColor: petMeta.badgeHex }}
                  >
                    {petMeta.id === 'pet_dragon_fire' ? (
                      <Flame className="h-3 w-3 text-amber-200" />
                    ) : (
                      <PawPrint className="h-3 w-3" />
                    )}
                    <span className="truncate max-w-[105px]">{petMeta.shortLabel}</span>
                  </span>
                )}
                {viralEmoteMeta && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-700">
                    <Music className="h-3 w-3" />
                    <span className="truncate max-w-[95px]">{viralEmoteMeta.shortLabel}</span>
                  </span>
                )}
                {badgeCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    <span>{badgeCount} Badge</span>
                  </span>
                )}
                {slot.entry.equippedFrame && slot.entry.equippedFrame !== 'frame_default' && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                    <span>{frameStyle.label}</span>
                  </span>
                )}
              </div>

              {/* Only the signed-in child can share their own rank */}
              {onShareEntry && isOwnSlot && (
                <button
                  type="button"
                  onClick={() => onShareEntry(slot.entry)}
                  className="mt-2.5 w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition whitespace-nowrap"
                >
                  <Gift className="h-3.5 w-3.5 shrink-0" />
                  <span>Kado Share 3D</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
