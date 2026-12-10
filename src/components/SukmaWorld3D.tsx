import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  BookOpen,
  Calculator,
  CheckCircle2,
  Compass,
  GraduationCap,
  Landmark,
  Lock,
  Play,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getSubjectById } from '../data/subjects';
import {
  ACADEMIC_GRADES,
  EDUCATION_LEVEL_META,
  getGradeById,
  getWorldZonesForGrade,
} from '../data/worldConfig';
import { isSmpGrade } from '../data/subjects';
import { isDeveloperStudent } from '../utils/developer';
import type { WorldZoneConfig, WorldZoneId } from '../types/platform';
import type { StudentProfile, SubjectId, SubjectScheduleStatus } from '../types/quiz';
import { sfx } from '../utils/sound';

interface SukmaWorld3DProps {
  student: StudentProfile | null;
  activeGradeId: string;
  onChangeGradeId: (gradeId: string) => void;
  completedSubjects: Set<SubjectId>;
  scheduleStatusMap: Map<SubjectId, SubjectScheduleStatus>;
  onSelectSubject: (subjectId: SubjectId) => void;
  onOpenAcademy: (subjectId?: SubjectId) => void;
  onOpenSundayEvent: () => void;
  onBackToLobby: () => void;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  let gl: RenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (!gl) return true;
    const dbg = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rendererName = String(
        (gl as WebGLRenderingContext).getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '',
      ).toLowerCase();
      if (
        rendererName.includes('swiftshader') ||
        rendererName.includes('llvmpipe') ||
        rendererName.includes('software')
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  } finally {
    if (gl && 'getExtension' in gl) {
      try {
        (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore probe cleanup errors
      }
    }
  }
}

function ZoneIcon({
  iconName,
  className = 'h-4 w-4',
}: {
  iconName: WorldZoneConfig['iconName'];
  className?: string;
}) {
  switch (iconName) {
    case 'calculator':
      return <Calculator className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'atom':
      return <Atom className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'castle':
    default:
      return <Shield className={className} />;
  }
}

export function SukmaWorld3D({
  student,
  activeGradeId,
  onChangeGradeId,
  completedSubjects,
  scheduleStatusMap,
  onSelectSubject,
  onOpenAcademy,
  onOpenSundayEvent,
  onBackToLobby,
}: SukmaWorld3DProps) {
  const isDev = isDeveloperStudent(student);
  const isSmp = isSmpGrade(activeGradeId);
  const worldZones = useMemo(() => getWorldZonesForGrade(activeGradeId), [activeGradeId]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<WorldZoneId>(
    () => getWorldZonesForGrade(activeGradeId)[0]?.id || 'math-kingdom',
  );
  const [useFallback2D, setUseFallback2D] = useState<boolean>(() => detectSoftwareWebGL());
  const selectedZoneIdRef = useRef<WorldZoneId>(selectedZoneId);
  selectedZoneIdRef.current = selectedZoneId;

  useEffect(() => {
    if (!worldZones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(worldZones[0]?.id || 'math-kingdom');
    }
  }, [worldZones, selectedZoneId]);

  const activeZone = useMemo(
    () => worldZones.find((z) => z.id === selectedZoneId) || worldZones[0],
    [worldZones, selectedZoneId],
  );
  const activeGrade = useMemo(() => getGradeById(activeGradeId), [activeGradeId]);

  useEffect(() => {
    if (useFallback2D) return;
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(340, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setUseFallback2D(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setUseFallback2D(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#DDF0FF');
    scene.fog = new THREE.Fog('#DDF0FF', 16, 42);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 9.5, 13.5);
    camera.lookAt(0, 0.4, 0);

    // Lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#38bdf8', 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff6e5', 1.45);
    sun.position.set(9, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Ocean plane + soft grid rings
    const oceanGeo = new THREE.CircleGeometry(34, 48);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      roughness: 0.25,
      metalness: 0.12,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    ocean.receiveShadow = true;
    scene.add(ocean);

    const disposableGeos: THREE.BufferGeometry[] = [oceanGeo];
    const disposableMats: THREE.Material[] = [oceanMat];

    // Bridges connecting central path
    const ringGeo = new THREE.TorusGeometry(5.1, 0.08, 10, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      roughness: 0.4,
      transparent: true,
      opacity: 0.65,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = -0.22;
    scene.add(ringMesh);
    disposableGeos.push(ringGeo);
    disposableMats.push(ringMat);

    // Build Fantasy Floating Islands for active tier
    const clickableMeshes: THREE.Object3D[] = [];
    const islandGroups = new Map<WorldZoneId, THREE.Group>();
    const beaconRings = new Map<WorldZoneId, THREE.Mesh>();

    worldZones.forEach((zone, idx) => {
      const group = new THREE.Group();
      group.position.set(zone.position[0], zone.position[1], zone.position[2]);
      group.userData = { zoneId: zone.id, baseY: zone.position[1], phase: idx * 1.1 };

      // Island rocky cone base
      const rockGeo = new THREE.CylinderGeometry(1.75, 0.72, 1.3, 8);
      const rockMat = new THREE.MeshStandardMaterial({ color: '#785A46', roughness: 0.85 });
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.y = -0.6;
      rock.castShadow = true;
      rock.receiveShadow = true;
      rock.userData = { zoneId: zone.id };
      group.add(rock);

      // Island top turf / platform
      const topGeo = new THREE.CylinderGeometry(1.92, 1.78, 0.36, 12);
      const topMat = new THREE.MeshStandardMaterial({ color: zone.accentHex, roughness: 0.45 });
      const top = new THREE.Mesh(topGeo, topMat);
      top.position.y = 0.12;
      top.castShadow = true;
      top.receiveShadow = true;
      top.userData = { zoneId: zone.id };
      group.add(top);

      // Zone Landmark Architecture
      const accentMat = new THREE.MeshStandardMaterial({
        color: zone.secondaryHex,
        roughness: 0.32,
        metalness: 0.25,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#FFC247',
        roughness: 0.25,
        metalness: 0.5,
      });
      disposableGeos.push(rockGeo, topGeo);
      disposableMats.push(rockMat, topMat, accentMat, goldMat);

      if (zone.id === 'math-kingdom') {
        const towerGeo = new THREE.BoxGeometry(0.85, 1.45, 0.85);
        const roofGeo = new THREE.ConeGeometry(0.75, 0.7, 4);
        const tower = new THREE.Mesh(towerGeo, accentMat);
        tower.position.set(0, 0.95, 0);
        tower.castShadow = true;
        tower.userData = { zoneId: zone.id };
        const roof = new THREE.Mesh(roofGeo, goldMat);
        roof.position.set(0, 2.0, 0);
        roof.rotation.y = Math.PI / 4;
        roof.userData = { zoneId: zone.id };
        group.add(tower, roof);
        disposableGeos.push(towerGeo, roofGeo);
      } else if (zone.id === 'literacy-forest') {
        const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.9, 6);
        const leafGeo = new THREE.DodecahedronGeometry(0.68);
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#7C4A2D', roughness: 0.8 });
        disposableGeos.push(trunkGeo, leafGeo);
        disposableMats.push(trunkMat);
        [
          [-0.45, 0.2],
          [0.45, -0.2],
          [0, -0.5],
        ].forEach(([tx, tz], tIdx) => {
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.set(tx, 0.7, tz);
          trunk.userData = { zoneId: zone.id };
          const canopy = new THREE.Mesh(leafGeo, tIdx === 1 ? accentMat : topMat);
          canopy.position.set(tx, 1.35 + (tIdx % 2) * 0.15, tz);
          canopy.castShadow = true;
          canopy.userData = { zoneId: zone.id };
          group.add(trunk, canopy);
        });
      } else if (zone.id === 'science-galaxy') {
        const sphereGeo = new THREE.IcosahedronGeometry(0.6, 1);
        const orbitGeo = new THREE.TorusGeometry(0.95, 0.06, 8, 28);
        const core = new THREE.Mesh(sphereGeo, goldMat);
        core.position.y = 1.2;
        core.userData = { zoneId: zone.id };
        const orbit = new THREE.Mesh(orbitGeo, accentMat);
        orbit.position.y = 1.2;
        orbit.rotation.x = Math.PI / 3;
        orbit.userData = { zoneId: zone.id };
        group.add(core, orbit);
        disposableGeos.push(sphereGeo, orbitGeo);
      } else if (zone.id === 'culture-kingdom') {
        const baseGeo = new THREE.BoxGeometry(1.4, 0.45, 1.2);
        const roofGeo = new THREE.ConeGeometry(1.1, 0.75, 4);
        const base = new THREE.Mesh(baseGeo, accentMat);
        base.position.y = 0.55;
        base.userData = { zoneId: zone.id };
        const roof = new THREE.Mesh(roofGeo, goldMat);
        roof.position.y = 1.15;
        roof.rotation.y = Math.PI / 4;
        roof.userData = { zoneId: zone.id };
        group.add(base, roof);
        disposableGeos.push(baseGeo, roofGeo);
      } else if (zone.id === 'skill-arena') {
        const stageGeo = new THREE.CylinderGeometry(1.0, 1.1, 0.35, 12);
        const cupGeo = new THREE.CylinderGeometry(0.38, 0.2, 0.75, 10);
        const stage = new THREE.Mesh(stageGeo, accentMat);
        stage.position.y = 0.45;
        stage.userData = { zoneId: zone.id };
        const cup = new THREE.Mesh(cupGeo, goldMat);
        cup.position.y = 1.0;
        cup.userData = { zoneId: zone.id };
        group.add(stage, cup);
        disposableGeos.push(stageGeo, cupGeo);
      } else {
        // exam-citadel
        const keepGeo = new THREE.BoxGeometry(1.2, 1.5, 1.2);
        const spireGeo = new THREE.ConeGeometry(0.85, 0.9, 6);
        const keep = new THREE.Mesh(keepGeo, accentMat);
        keep.position.y = 1.0;
        keep.userData = { zoneId: zone.id };
        const spire = new THREE.Mesh(spireGeo, goldMat);
        spire.position.y = 2.18;
        spire.userData = { zoneId: zone.id };
        group.add(keep, spire);
        disposableGeos.push(keepGeo, spireGeo);
      }

      // Selection beacon ring around island
      const selRingGeo = new THREE.RingGeometry(2.02, 2.25, 28);
      const selRingMat = new THREE.MeshBasicMaterial({
        color: '#FFC247',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: zone.id === selectedZoneIdRef.current ? 0.95 : 0.0,
      });
      const selRing = new THREE.Mesh(selRingGeo, selRingMat);
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.33;
      group.add(selRing);
      disposableGeos.push(selRingGeo);
      disposableMats.push(selRingMat);

      islandGroups.set(zone.id, group);
      beaconRings.set(zone.id, selRing);
      clickableMeshes.push(group);
      scene.add(group);
    });

    // Floating Explorer Marker (stylized 3D pawn representing player)
    const explorerGroup = new THREE.Group();
    const expBodyGeo = new THREE.CapsuleGeometry(0.24, 0.38, 6, 12);
    const expHeadGeo = new THREE.SphereGeometry(0.24, 14, 12);
    const expBodyMat = new THREE.MeshStandardMaterial({ color: '#2787F5', roughness: 0.35 });
    const expHeadMat = new THREE.MeshStandardMaterial({ color: '#FFC247', roughness: 0.35 });
    const expBody = new THREE.Mesh(expBodyGeo, expBodyMat);
    expBody.position.y = 0.45;
    const expHead = new THREE.Mesh(expHeadGeo, expHeadMat);
    expHead.position.y = 0.95;
    explorerGroup.add(expBody, expHead);
    disposableGeos.push(expBodyGeo, expHeadGeo);
    disposableMats.push(expBodyMat, expHeadMat);

    const startZone = worldZones[0];
    explorerGroup.position.set(startZone.position[0], startZone.position[1] + 0.55, startZone.position[2] + 1.15);
    scene.add(explorerGroup);

    // Raycaster for island click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 10) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, true);
      if (hits.length > 0) {
        const hitZoneId = hits[0].object.userData?.zoneId as WorldZoneId | undefined;
        if (hitZoneId) {
          sfx.playTap();
          setSelectedZoneId(hitZoneId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(340, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const desiredCamPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, 0.4, 0);
    const desiredLook = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      const activeId = selectedZoneIdRef.current;
      const targetZone =
        worldZones.find((z) => z.id === activeId) || worldZones[0];

      // Gentle island bobbing + active highlight
      islandGroups.forEach((grp, id) => {
        const baseY = Number(grp.userData.baseY || 0);
        const phase = Number(grp.userData.phase || 0);
        grp.position.y = baseY + Math.sin(t * 1.4 + phase) * 0.08;
        const ring = beaconRings.get(id);
        if (ring) {
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = id === activeId ? 0.65 + Math.sin(t * 3.5) * 0.25 : 0;
        }
      });

      // Smoothly move explorer marker near selected island
      const expTargetX = targetZone.position[0] + Math.sin(t * 1.2) * 0.12;
      const expTargetZ = targetZone.position[2] + 1.25;
      const expTargetY = targetZone.position[1] + 0.4 + Math.abs(Math.sin(t * 2.5)) * 0.14;
      explorerGroup.position.lerp(new THREE.Vector3(expTargetX, expTargetY, expTargetZ), 0.08);
      explorerGroup.rotation.y += 0.025;

      // Smooth camera fly-to framed overview centered gently toward selected island
      desiredCamPos.set(
        targetZone.position[0] * 0.45,
        8.6,
        targetZone.position[2] * 0.35 + 11.4,
      );
      desiredLook.set(targetZone.position[0] * 0.42, 0.45, targetZone.position[2] * 0.42);
      camera.position.lerp(desiredCamPos, 0.045);
      lookTarget.lerp(desiredLook, 0.06);
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      envTexture.dispose();
      pmrem.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [useFallback2D, worldZones]);

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#263858] pb-16">
      {/* Top World Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onBackToLobby();
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Lobby</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#2787F5] uppercase tracking-wide">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>{isSmp ? 'PINTARVERSE SAINS · PETA DUNIA 3D' : 'PINTARVERSE · DUNIA BELAJAR 3D'}</span>
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                Peta Pulau Petualangan Belajar
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDev ? (
              <>
                <label className="sr-only" htmlFor="world-grade-select">
                  Pilih Jenjang Kelas
                </label>
                <select
                  id="world-grade-select"
                  value={activeGradeId}
                  onChange={(e) => {
                    sfx.playTap();
                    onChangeGradeId(e.target.value);
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-[#2787F5] focus:outline-none"
                >
                  {ACADEMIC_GRADES.filter((g) => g.isLiveFull || g.id === activeGradeId).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <span className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
                {activeGrade.label}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenAcademy(activeZone.subjectIds[0]);
              }}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2787F5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1554B8] transition"
            >
              <GraduationCap className="h-4 w-4" />
              <span>{isSmp ? 'Pusat Konsep Sains' : 'PintarVerse Academy'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 space-y-5">
        {/* 3D Interactive World Stage + Zone Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="relative overflow-hidden rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-100 to-sky-200 shadow-sm min-h-[360px] sm:min-h-[430px]">
              {!useFallback2D ? (
                <div ref={containerRef} className="w-full h-[360px] sm:h-[430px] cursor-pointer" />
              ) : (
                <div className="p-6 h-full flex flex-col justify-between bg-gradient-to-br from-sky-50 via-blue-50 to-emerald-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#2787F5] px-3 py-1 text-xs font-bold text-white">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Peta Pulau Interaktif</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      Ketuk zona pulau untuk menjelajah
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4">
                    {worldZones.map((zone) => {
                      const active = zone.id === selectedZoneId;
                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setSelectedZoneId(zone.id);
                          }}
                          className={`rounded-2xl border-2 p-4 text-left transition ${
                            active
                              ? 'border-[#2787F5] bg-white shadow-md ring-2 ring-sky-400/30'
                              : 'border-slate-200 bg-white/85 hover:bg-white'
                          }`}
                        >
                          <div
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white mb-2"
                            style={{ backgroundColor: zone.accentHex }}
                          >
                            <ZoneIcon iconName={zone.iconName} className="h-4 w-4" />
                          </div>
                          <div className="font-display text-sm font-bold text-slate-900">
                            {zone.title}
                          </div>
                          <div className="text-[11px] text-slate-600 line-clamp-1">
                            {zone.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Floating Top Overlay Inside Viewport */}
              <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                <div className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-white/60 bg-white/90 backdrop-blur-sm px-3 py-1.5 text-xs font-bold text-slate-900 shadow-xs">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeZone.accentHex }}
                  />
                  <span>{activeZone.title}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">
                    {EDUCATION_LEVEL_META[activeGrade.educationLevel].label} ({activeGrade.shortLabel})
                  </span>
                </div>

                {!useFallback2D && (
                  <div className="pointer-events-auto rounded-xl border border-white/60 bg-white/85 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                    Ketuk Pulau 3D untuk berpindah zona
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Zone Switcher Dock */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {worldZones.map((zone) => {
                const isSelected = zone.id === selectedZoneId;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setSelectedZoneId(zone.id);
                    }}
                    className={`rounded-2xl border-2 px-3 py-2.5 text-left transition flex items-center gap-2 ${
                      isSelected
                        ? 'border-[#2787F5] bg-white shadow-sm ring-2 ring-sky-400/25'
                        : 'border-slate-200 bg-white/90 hover:border-sky-300'
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: zone.accentHex }}
                    >
                      <ZoneIcon iconName={zone.iconName} className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-display text-xs font-bold text-slate-900 truncate">
                      {zone.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Selected Zone Inspector */}
          <aside className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                  style={{ backgroundColor: activeZone.accentHex }}
                >
                  <ZoneIcon iconName={activeZone.iconName} className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Zona Aktif · {activeGrade.label}
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {activeZone.title}
                  </h2>
                  <p className="text-xs font-semibold text-sky-700">{activeZone.subtitle}</p>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{activeZone.description}</p>

              {!activeGrade.isLiveFull && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 font-semibold">
                  Jenjang {activeGrade.label} menampilkan modul pratinjau. Bank soal latihan penuh tersedia di Kelas 4 SD dan Kelas 8 SMP.
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Misi &amp; Mata Pelajaran di Pulau Ini
                </div>
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {activeZone.subjectIds.map((sid) => {
                    const subj = getSubjectById(sid);
                    if (!subj) return null;
                    const sched = scheduleStatusMap.get(sid);
                    const done = completedSubjects.has(sid);
                    const unlocked = isDev ? true : sched ? sched.isUnlocked : true;

                    return (
                      <div
                        key={sid}
                        className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-sm font-bold text-slate-900 truncate">
                              {subj.shortTitle}
                            </span>
                            {done && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            {subj.questions.length} soal · {subj.kisiKisi.length} topik
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              onOpenAcademy(sid);
                            }}
                            className="min-h-[34px] rounded-xl border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-50"
                          >
                            Materi
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!student || !unlocked) {
                                sfx.playWrong();
                              } else {
                                sfx.playTap();
                              }
                              onSelectSubject(sid);
                            }}
                            className={`min-h-[34px] rounded-xl px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
                              unlocked
                                ? 'bg-[#2787F5] text-white hover:bg-[#1554B8]'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {unlocked ? (
                              <>
                                <Play className="h-3 w-3 fill-white" />
                                <span>Main</span>
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" />
                                <span>Kunci</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {activeZone.id === 'exam-citadel' && !isSmp ? (
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenSundayEvent();
                }}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 font-display text-sm font-bold text-white hover:brightness-105 transition flex items-center justify-center gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span>Masuk Event Spesial Minggu</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenAcademy(activeZone.subjectIds[0]);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#39C77A] px-4 py-3 font-display text-sm font-bold text-white hover:brightness-105 transition flex items-center justify-center gap-2"
              >
                <GraduationCap className="h-4 w-4" />
                <span>
                  {isSmp ? 'Pelajari Konsep di Pusat Sains' : 'Pelajari Konsep di PintarVerse Academy'}
                </span>
              </button>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
