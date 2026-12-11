import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crown, Flame, Gift, Medal, Music, PawPrint, Sparkles, Trophy } from 'lucide-react';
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
  resolveAvatarRenderProfile,
  disposeObject3D,
  scheduleNextAfterDraw,
  setupAvatarStudioScene,
  type RobloxRig,
} from '../utils/robloxAvatarBuilder';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { SukmaLogoBadge } from './SukmaLogoBadge';

interface RobloxPodium3DProps {
  entries: LeaderboardEntry[];
  accentHex?: string;
  currentStudentName?: string;
  onShareEntry?: (entry: LeaderboardEntry) => void;
  variant?: 'sd' | 'smp';
}

interface PodiumSlot {
  rank: 1 | 2 | 3;
  entry: LeaderboardEntry;
  x: number;
  pedestalHeight: number;
  neonColor: string;
  neonEmissive: string;
  labelHex: string;
  emote: AvatarEmote;
}

function createOctagonRankLabelTexture(
  rank: 1 | 2 | 3,
  labelHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const label = rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd';
  ctx.fillStyle = labelHex;
  ctx.font = '800 92px "Fredoka", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillText(label, 128, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function RobloxPodium3D({
  entries,
  currentStudentName,
  onShareEntry,
  variant = 'sd',
}: RobloxPodium3DProps) {
  const isSmp = variant === 'smp';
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
        x: -2.36,
        pedestalHeight: 1.12,
        neonColor: '#ECFBFF',
        neonEmissive: '#BAE6FD',
        labelHex: '#92B8D6',
        emote: 'wave',
      });
    }
    if (top3[0]) {
      out.push({
        rank: 1,
        entry: top3[0],
        x: 0,
        pedestalHeight: 1.56,
        neonColor: '#FFF700',
        neonEmissive: '#FFEE00',
        labelHex: '#CBB800',
        emote: top3.length === 1 ? 'dance' : 'cheer',
      });
    }
    if (top3[2]) {
      out.push({
        rank: 3,
        entry: top3[2],
        x: 2.36,
        pedestalHeight: 0.84,
        neonColor: '#FF9E2C',
        neonEmissive: '#FF8400',
        labelHex: '#B86420',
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
        .join('||') + `::vip=${hasViralHopOnPodium ? 1 : 0}::v=${variant}`,
    [slots, hasViralHopOnPodium, variant],
  );

  // Initialize shared WebGL Roblox Championship Stage once
  const stageGroupRef = useRef<THREE.Group | null>(null);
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
    const renderProfile = resolveAvatarRenderProfile(isSoftwareGl, isTouch);
    renderer.setPixelRatio(renderProfile.pixelRatio);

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
      profile: renderProfile,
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
      aspect < 1.3 ? 13.6 * (1.3 / Math.max(0.82, aspect)) : 12.8;

    const initialAspect = width / height;
    const camera = new THREE.PerspectiveCamera(36, initialAspect, 0.1, 55);
    camera.position.set(0, 3.45, getPodiumDist(initialAspect));
    camera.lookAt(0, 2.42, -0.05);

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
      if (stageGroupRef.current) {
        scene.remove(stageGroupRef.current);
        disposeObject3D(stageGroupRef.current);
        stageGroupRef.current = null;
      }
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
      // Matte dark charcoal octagonal column + glowing neon octagonal cap & trim band
      const octagonRadius = 1.09;
      const octagonRotY = Math.PI / 8; // Rotate so flat faces point directly +Z / -Z / +X / -X
      const apothem = octagonRadius * Math.cos(Math.PI / 8);

      const trimHeight = 0.052;
      const neckHeight = 0.085;
      const capHeight = 0.135;
      const mainBodyHeight = Math.max(
        0.34,
        slot.pedestalHeight - trimHeight - neckHeight - capHeight,
      );

      const charcoalMat = new THREE.MeshStandardMaterial({
        color: '#464A52',
        roughness: 0.86,
        metalness: 0.06,
      });

      const neonMat = new THREE.MeshStandardMaterial({
        color: slot.neonColor,
        emissive: slot.neonEmissive,
        emissiveIntensity: slot.rank === 1 ? 1.04 : 0.96,
        roughness: 0.16,
        metalness: 0.08,
      });

      // 1. Main matte charcoal octagonal column
      const mainColumn = new THREE.Mesh(
        new THREE.CylinderGeometry(octagonRadius, octagonRadius, mainBodyHeight, 8, 1),
        charcoalMat,
      );
      mainColumn.rotation.y = octagonRotY;
      mainColumn.position.set(slot.x, mainBodyHeight / 2, 0);
      mainColumn.castShadow = true;
      mainColumn.receiveShadow = true;
      group.add(mainColumn);

      // 2. Thin glowing horizontal neon perimeter trim band
      const neonBand = new THREE.Mesh(
        new THREE.CylinderGeometry(octagonRadius + 0.006, octagonRadius + 0.006, trimHeight, 8, 1),
        neonMat,
      );
      neonBand.rotation.y = octagonRotY;
      neonBand.position.set(slot.x, mainBodyHeight + trimHeight / 2, 0);
      group.add(neonBand);

      // 3. Matte charcoal neck spacer between trim band and neon top cap
      const neckSpacer = new THREE.Mesh(
        new THREE.CylinderGeometry(octagonRadius, octagonRadius, neckHeight, 8, 1),
        charcoalMat,
      );
      neckSpacer.rotation.y = octagonRotY;
      neckSpacer.position.set(slot.x, mainBodyHeight + trimHeight + neckHeight / 2, 0);
      neckSpacer.castShadow = true;
      neckSpacer.receiveShadow = true;
      group.add(neckSpacer);

      // 4. Glowing neon octagonal top platform
      const topCap = new THREE.Mesh(
        new THREE.CylinderGeometry(octagonRadius + 0.018, octagonRadius + 0.018, capHeight, 8, 1),
        neonMat,
      );
      topCap.rotation.y = octagonRotY;
      const capCenterY = mainBodyHeight + trimHeight + neckHeight + capHeight / 2;
      const pedestalTopY = mainBodyHeight + trimHeight + neckHeight + capHeight;
      topCap.position.set(slot.x, capCenterY, 0);
      topCap.receiveShadow = true;
      group.add(topCap);

      // 5. Crisp colored rank typography ("2nd", "1st", "3rd") flush on the front flat octagonal face
      const labelTex = createOctagonRankLabelTexture(slot.rank, slot.labelHex);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
      });
      const labelHeight = Math.min(0.56, mainBodyHeight * 0.68);
      const labelWidth = labelHeight * (256 / 192);
      const labelPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(labelWidth, labelHeight),
        labelMat,
      );
      labelPlane.position.set(
        slot.x,
        mainBodyHeight * 0.58,
        apothem + 0.012,
      );
      group.add(labelPlane);

      // Soft neon upward/outward bounce light from each glowing top cap
      const capGlowLight = new THREE.PointLight(slot.neonEmissive, 0.85, 4.2, 1.8);
      capGlowLight.position.set(slot.x, pedestalTopY + 0.45, 0.55);
      group.add(capGlowLight);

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
        beamCone.position.set(slot.x, pedestalTopY + 2.6, 0);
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
        vipRing.position.set(slot.x, pedestalTopY + 0.02, 0);
        group.add(vipRing);
        vipHalosRef.current.push(vipRing);
      }

      // Character standing cleanly on the glowing octagonal cap
      const cfg = resolveStudentAvatar3d({
        name: slot.entry.studentName,
        avatar3d: slot.entry.avatar3d,
      });
      const rig = buildRobloxCharacter(cfg, {
        frame: slot.entry.equippedFrame,
        rankBadge: slot.rank,
        flightMode: 'podium',
        hideSukmaBranding: isSmp,
      });
      rig.root.position.set(slot.x, pedestalTopY, 0);
      group.add(rig.root);

      const activeSlotEmote: AvatarEmote =
        cfg.equippedEmote && cfg.equippedEmote !== 'idle'
          ? (cfg.equippedEmote as AvatarEmote)
          : slot.emote;

      rigsRef.current.push({
        rig,
        emote: activeSlotEmote,
        phase: idx * 1.4,
        baseY: pedestalTopY,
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

        const baseY = pedestalTopY + 3.45;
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
        isSmp
          ? 'border-cyan-400/50'
          : hasViralHopOnPodium
            ? 'border-amber-300'
            : 'border-amber-400/50'
      }`}
      style={{
        background: isSmp
          ? 'radial-gradient(circle at 50% 16%, rgba(34, 211, 238, 0.26) 0%, rgba(16, 185, 129, 0.14) 38%, rgba(129, 140, 248, 0.14) 62%, transparent 82%), linear-gradient(180deg, #020617 0%, #0F172A 54%, #083344 100%)'
          : hasViralHopOnPodium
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
        <circle cx="72" cy="48" r="2.2" fill={isSmp ? '#22D3EE' : '#FDE047'} />
        <circle cx="145" cy="92" r="1.6" fill="#38BDF8" />
        <circle cx="240" cy="36" r="2.5" fill={isSmp ? '#A78BFA' : '#F472B6'} />
        <circle cx="385" cy="24" r="2" fill="#FFFFFF" />
        <circle cx="520" cy="44" r="2.4" fill={isSmp ? '#22D3EE' : '#FDE047'} />
        <circle cx="640" cy="78" r="1.8" fill="#34D399" />
        <circle cx="732" cy="38" r="2.2" fill={isSmp ? '#38BDF8' : '#FDE047'} />
        <circle cx="110" cy="184" r="1.5" fill="#FFFFFF" />
        <circle cx="695" cy="176" r="1.8" fill={isSmp ? '#A78BFA' : '#F472B6'} />
      </svg>

      {/* Championship Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
        <div
          className={`inline-flex items-center gap-3 rounded-2xl border bg-slate-950/90 px-3.5 py-2 shadow-sm ${
            isSmp ? 'border-cyan-400/50' : 'border-amber-400/50'
          }`}
        >
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 ${
              isSmp
                ? 'border-cyan-400/40 bg-cyan-500/20 text-cyan-300'
                : 'border-amber-400/40 bg-amber-500/20 text-amber-300'
            }`}
          >
            <Trophy className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <h3
              className={`font-display text-xs sm:text-sm font-bold tracking-wide uppercase ${
                isSmp ? 'text-cyan-300' : 'text-amber-300'
              }`}
            >
              {isSmp ? 'Podium Juara · PintarVerse Sains' : 'Podium Juara · PintarVerse'}
            </h3>
            <p className={`text-[11px] font-semibold ${isSmp ? 'text-sky-200' : 'text-emerald-300'}`}>
              {isSmp
                ? 'Arena Kompetisi Sains SMP · Panggung Prestasi'
                : hasViralHopOnPodium
                  ? 'Panggung VIP Super Langka · Sorotan Emas Juara'
                  : 'Dunia Belajar, Arena Juara · Panggung Kehormatan'}
            </p>
          </div>
        </div>
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${
            isSmp
              ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-100'
              : hasViralHopOnPodium
                ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
          }`}
        >
          <Trophy className={`h-3.5 w-3.5 ${isSmp ? 'text-cyan-300' : 'text-amber-300'}`} />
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
          aria-label={isSmp ? 'Podium Juara 3D PintarVerse Sains Top 3' : 'Podium Juara 3D PintarVerse Top 3'}
        />
      ) : (
        <div
          className="relative z-10 px-4 pt-6 pb-3 flex items-end justify-center gap-3 sm:gap-5 max-w-2xl mx-auto"
          aria-label={isSmp ? 'Podium 2.5D Juara PintarVerse Sains Top 3' : 'Podium 2.5D Juara PintarVerse Top 3'}
        >
          {slots.map((slot) => {
            const avatarCfg = resolveStudentAvatar3d({
              name: slot.entry.studentName,
              avatar3d: slot.entry.avatar3d,
            });
            const pedestalH =
              slot.rank === 1 ? 'h-24 sm:h-28' : slot.rank === 2 ? 'h-16 sm:h-20' : 'h-12 sm:h-16';
            const pedestalBg =
              slot.rank === 1
                ? 'from-amber-400 via-yellow-500 to-amber-600 border-amber-200 text-slate-950'
                : slot.rank === 2
                  ? 'from-slate-200 via-slate-300 to-slate-400 border-white text-slate-900'
                  : 'from-orange-400 via-amber-600 to-orange-700 border-orange-200 text-white';
            const orderClass =
              slot.rank === 2 ? 'order-1' : slot.rank === 1 ? 'order-2' : 'order-3';

            return (
              <div key={`fallback-${slot.rank}-${slot.entry.id}`} className={`flex-1 max-w-[165px] flex flex-col items-center ${orderClass}`}>
                {slot.rank === 1 && (
                  <Crown className="h-6 w-6 text-amber-300 drop-shadow mb-1 animate-bounce" />
                )}
                <div className="mb-2">
                  <RobloxAvatarSnapshot
                    config={avatarCfg}
                    frame={slot.entry.equippedFrame}
                    size={slot.rank === 1 ? 'lg' : 'md'}
                    rank={slot.rank}
                    level={slot.entry.level}
                    alt={slot.entry.studentName}
                    hideSukmaBranding={isSmp}
                  />
                </div>
                <div
                  className={`w-full ${pedestalH} rounded-t-2xl border-t-2 border-x bg-gradient-to-b ${pedestalBg} flex flex-col items-center justify-center px-2 text-center shadow-lg`}
                >
                  <span className="font-display text-lg sm:text-xl font-black leading-none">
                    #{slot.rank}
                  </span>
                  <span className="mt-1 font-mono text-[11px] font-extrabold tabular-nums truncate max-w-full">
                    {slot.entry.rankingPoints} pts
                  </span>
                </div>
              </div>
            );
          })}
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
              ? isSmp
                ? 'border-cyan-400 bg-cyan-50'
                : 'border-amber-400 bg-amber-50'
              : slot.rank === 2
                ? 'border-slate-300 bg-white'
                : isSmp
                  ? 'border-indigo-300 bg-white'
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
          const hasSukmaEmblem =
            !isSmp && hasEquippedSukmaItem(slot.entry.avatar3d, slot.entry.equippedFrame);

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
                  <span title="Atribut Resmi Kampus Mitra PintarVerse" className="shrink-0">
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
