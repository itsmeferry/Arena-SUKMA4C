import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  buildVolumetricWingMembrane,
  mergeSkinnedGeometries,
} from './organicMeshKit';
import {
  bakeBellyScuteTextures,
  bakeCrystalTextures,
  bakeDragonScaleTextures,
  bakeFlameTextures,
  bakeGoldArmorTextures,
  bakeHornClawTextures,
  bakeStarterConceptEyeTextures,
  bakeWingMembraneTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';


function buildConeHornOrClaw(
  sections: Array<{ center: THREE.Vector3; rx: number; ry: number }>,
  weights: Array<{ boneIndex: number; weight: number }>,
  radialSegments = 16,
): THREE.BufferGeometry {
  return buildLoftedMesh(
    sections.map((s, idx) => {
      const prev = sections[Math.max(0, idx - 1)].center;
      const next = sections[Math.min(sections.length - 1, idx + 1)].center;
      const fwd = next.clone().sub(prev);
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 1, 0);
      fwd.normalize();
      return {
        center: s.center,
        rx: s.rx,
        ry: s.ry,
        forward: fwd,
        weights,
      };
    }),
    { radialSegments, capStart: true, capEnd: true },
  );
}

export type EvolutionStageKey = 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

const BONE_NAMES = [
  'Root',
  'Pelvis',
  'Spine_01',
  'Spine_02',
  'Neck',
  'Head',
  'Jaw',
  'Tail_01',
  'Tail_02',
  'Tail_03',
  'Tail_Tip',
  'Front_Leg_L',
  'Front_Leg_R',
  'Hind_Leg_L',
  'Hind_Leg_R',
  'Wing_Root_L',
  'Wing_Mid_L',
  'Wing_Tip_L',
  'Wing_Root_R',
  'Wing_Mid_R',
  'Wing_Tip_R',
] as const;

type BoneName = (typeof BONE_NAMES)[number];

export interface StageConfig {
  key: EvolutionStageKey;
  stageNum: 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  // Anatomical scaling & posture
  torsoScaleY: number;
  torsoRadiusScale: number;
  torsoForwardShift: number;
  headCenter: [number, number, number];
  headRadii: [number, number, number];
  snoutLen: number;
  snoutPinch: number;
  eyeScale: number;
  hornLenMul: number;
  cheekFinLenMul: number;
  // Wing landmarks (right side +X)
  wingShoulder: [number, number, number];
  wingElbow: [number, number, number];
  wingWrist: [number, number, number];
  wingTips: [[number, number, number], [number, number, number], [number, number, number]];
  wingTrailingInner: [number, number, number];
  // Tail & flame
  tailReachX: number;
  tailReachZ: number;
  tailTipY: number;
  flameScale: number;
  flameLicks: number;
  // Legs footprint
  frontFootX: number;
  frontFootZ: number;
  hindFootX: number;
  hindFootZ: number;
  legThicknessMul: number;
  // Material tuning
  scaleBaseRgb: [number, number, number];
  scaleHiRgb: [number, number, number];
  scaleTileCount: number;
  wingStops: [string, string, string, string];
  wingEmissive: string;
  wingEmissiveIntensity: number;
  // Unlocks per milestone
  hasSolarCrest: boolean;
  hasChestCollar: boolean;
  hasShoulderArmor: boolean;
  hasLimbBracers: boolean;
  hasWingTipOrnaments: boolean;
  hasBrowArmor: boolean;
  hasChestCrystal: boolean;
  hasLimbCrystals: boolean;
  hasCrown: boolean;
  haloCount: 0 | 1 | 2;
  auraLevel: 1 | 2 | 3 | 4 | 5;
  shotDistanceMul: number;
}

export const EVOLUTION_STAGE_CONFIGS: Record<EvolutionStageKey, StageConfig> = {
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Level 3-4 (Youngling · Sayap Mulai Tumbuh & Aura Api)',
    revisionId: 'naga-api-youngling-lv3-r5',
    glbFilename: 'naga-api-youngling-lv3.glb',
    shotPrefix: 'naga-api-youngling',
    displayName: 'Naga Api Legendaris (Youngling Lv. 3-4)',
    torsoScaleY: 1.09,
    torsoRadiusScale: 1.04,
    torsoForwardShift: 0.025,
    headCenter: [0, 0.905, 0.155],
    headRadii: [0.286, 0.252, 0.260],
    snoutLen: 0.155,
    snoutPinch: 0.24,
    eyeScale: 0.98,
    hornLenMul: 1.32,
    cheekFinLenMul: 1.18,
    wingShoulder: [0.155, 0.555, 0.025],
    wingElbow: [0.405, 0.765, -0.075],
    wingWrist: [0.595, 0.915, -0.155],
    wingTips: [
      [0.835, 0.805, -0.225],
      [0.705, 0.525, -0.215],
      [0.455, 0.405, -0.145],
    ],
    wingTrailingInner: [0.150, 0.415, -0.045],
    tailReachX: 0.455,
    tailReachZ: -0.455,
    tailTipY: 0.405,
    flameScale: 1.30,
    flameLicks: 3,
    frontFootX: 0.132,
    frontFootZ: 0.160,
    hindFootX: 0.174,
    hindFootZ: -0.070,
    legThicknessMul: 1.04,
    scaleBaseRgb: [178, 22, 16],
    scaleHiRgb: [236, 56, 26],
    scaleTileCount: 108,
    wingStops: ['#991B1B', '#EA580C', '#F97316', '#FDE047'],
    wingEmissive: 'rgba(251, 146, 60, 0.46)',
    wingEmissiveIntensity: 0.36,
    hasSolarCrest: true,
    hasChestCollar: false,
    hasShoulderArmor: false,
    hasLimbBracers: false,
    hasWingTipOrnaments: false,
    hasBrowArmor: false,
    hasChestCrystal: false,
    hasLimbCrystals: false,
    hasCrown: false,
    haloCount: 0,
    auraLevel: 1,
    shotDistanceMul: 2.02,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Level 5-7 (Awakened · Kekuatan Api & Pelindung Dada)',
    revisionId: 'naga-api-awakened-lv5-r5',
    glbFilename: 'naga-api-awakened-lv5.glb',
    shotPrefix: 'naga-api-awakened',
    displayName: 'Naga Api Legendaris (Awakened Lv. 5-7)',
    torsoScaleY: 1.20,
    torsoRadiusScale: 1.09,
    torsoForwardShift: 0.058,
    headCenter: [0, 1.015, 0.195],
    headRadii: [0.282, 0.250, 0.268],
    snoutLen: 0.184,
    snoutPinch: 0.28,
    eyeScale: 0.94,
    hornLenMul: 1.58,
    cheekFinLenMul: 1.32,
    wingShoulder: [0.168, 0.625, 0.040],
    wingElbow: [0.465, 0.885, -0.095],
    wingWrist: [0.705, 1.095, -0.185],
    wingTips: [
      [0.985, 0.975, -0.265],
      [0.825, 0.615, -0.245],
      [0.525, 0.445, -0.165],
    ],
    wingTrailingInner: [0.162, 0.455, -0.045],
    tailReachX: 0.575,
    tailReachZ: -0.475,
    tailTipY: 0.535,
    flameScale: 1.50,
    flameLicks: 4,
    frontFootX: 0.145,
    frontFootZ: 0.185,
    hindFootX: 0.190,
    hindFootZ: -0.072,
    legThicknessMul: 1.10,
    scaleBaseRgb: [182, 20, 16],
    scaleHiRgb: [242, 62, 24],
    scaleTileCount: 96,
    wingStops: ['#991B1B', '#DC2626', '#FB923C', '#FEF08A'],
    wingEmissive: 'rgba(251, 191, 36, 0.56)',
    wingEmissiveIntensity: 0.44,
    hasSolarCrest: true,
    hasChestCollar: true,
    hasShoulderArmor: true,
    hasLimbBracers: false,
    hasWingTipOrnaments: false,
    hasBrowArmor: false,
    hasChestCrystal: false,
    hasLimbCrystals: false,
    hasCrown: false,
    haloCount: 0,
    auraLevel: 2,
    shotDistanceMul: 1.98,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Level 8-10 (Ascendant · Armor Emas & Ornamen Sayap)',
    revisionId: 'naga-api-ascendant-lv8-r5',
    glbFilename: 'naga-api-ascendant-lv8.glb',
    shotPrefix: 'naga-api-ascendant',
    displayName: 'Naga Api Legendaris (Ascendant Lv. 8-10)',
    torsoScaleY: 1.32,
    torsoRadiusScale: 1.15,
    torsoForwardShift: 0.085,
    headCenter: [0, 1.135, 0.228],
    headRadii: [0.278, 0.246, 0.274],
    snoutLen: 0.212,
    snoutPinch: 0.32,
    eyeScale: 0.90,
    hornLenMul: 1.86,
    cheekFinLenMul: 1.48,
    wingShoulder: [0.182, 0.695, 0.052],
    wingElbow: [0.515, 1.015, -0.105],
    wingWrist: [0.785, 1.265, -0.215],
    wingTips: [
      [1.115, 1.165, -0.315],
      [0.925, 0.725, -0.285],
      [0.575, 0.505, -0.185],
    ],
    wingTrailingInner: [0.175, 0.495, -0.045],
    tailReachX: 0.655,
    tailReachZ: -0.520,
    tailTipY: 0.615,
    flameScale: 1.70,
    flameLicks: 5,
    frontFootX: 0.160,
    frontFootZ: 0.212,
    hindFootX: 0.208,
    hindFootZ: -0.075,
    legThicknessMul: 1.16,
    scaleBaseRgb: [188, 18, 18],
    scaleHiRgb: [248, 72, 26],
    scaleTileCount: 84,
    wingStops: ['#7F1D1D', '#DC2626', '#F97316', '#FEF08A'],
    wingEmissive: 'rgba(250, 204, 21, 0.64)',
    wingEmissiveIntensity: 0.54,
    hasSolarCrest: true,
    hasChestCollar: true,
    hasShoulderArmor: true,
    hasLimbBracers: true,
    hasWingTipOrnaments: true,
    hasBrowArmor: true,
    hasChestCrystal: false,
    hasLimbCrystals: false,
    hasCrown: false,
    haloCount: 0,
    auraLevel: 3,
    shotDistanceMul: 1.94,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Level 11-14 (Mythic · Sayap Bercahaya & Solar Halo)',
    revisionId: 'naga-api-mythic-lv11-r5',
    glbFilename: 'naga-api-mythic-lv11.glb',
    shotPrefix: 'naga-api-mythic',
    displayName: 'Naga Api Legendaris (Mythic Lv. 11-14)',
    torsoScaleY: 1.41,
    torsoRadiusScale: 1.19,
    torsoForwardShift: 0.105,
    headCenter: [0, 1.225, 0.248],
    headRadii: [0.275, 0.244, 0.280],
    snoutLen: 0.232,
    snoutPinch: 0.34,
    eyeScale: 0.88,
    hornLenMul: 2.04,
    cheekFinLenMul: 1.58,
    wingShoulder: [0.190, 0.745, 0.058],
    wingElbow: [0.545, 1.105, -0.120],
    wingWrist: [0.825, 1.395, -0.235],
    wingTips: [
      [1.175, 1.315, -0.340],
      [0.975, 0.815, -0.305],
      [0.605, 0.545, -0.195],
    ],
    wingTrailingInner: [0.184, 0.535, -0.045],
    tailReachX: 0.705,
    tailReachZ: -0.540,
    tailTipY: 0.675,
    flameScale: 1.85,
    flameLicks: 5,
    frontFootX: 0.170,
    frontFootZ: 0.228,
    hindFootX: 0.218,
    hindFootZ: -0.076,
    legThicknessMul: 1.20,
    scaleBaseRgb: [192, 16, 22],
    scaleHiRgb: [252, 82, 28],
    scaleTileCount: 74,
    wingStops: ['#991B1B', '#EF4444', '#FBBF24', '#FEF9C3'],
    wingEmissive: 'rgba(253, 224, 71, 0.74)',
    wingEmissiveIntensity: 0.68,
    hasSolarCrest: true,
    hasChestCollar: true,
    hasShoulderArmor: true,
    hasLimbBracers: true,
    hasWingTipOrnaments: true,
    hasBrowArmor: true,
    hasChestCrystal: true,
    hasLimbCrystals: false,
    hasCrown: false,
    haloCount: 1,
    auraLevel: 4,
    shotDistanceMul: 1.92,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Level 15 (Ultimate · Naga Api Legendaris Penguasa Pengetahuan)',
    revisionId: 'naga-api-ultimate-lv15-r5',
    glbFilename: 'naga-api-ultimate-lv15.glb',
    shotPrefix: 'naga-api-ultimate',
    displayName: 'Naga Api Legendaris (Ultimate Lv. 15)',
    torsoScaleY: 1.90,
    torsoRadiusScale: 1.48,
    torsoForwardShift: 0.168,
    headCenter: [0, 1.625, 0.345],
    headRadii: [0.326, 0.290, 0.342],
    snoutLen: 0.308,
    snoutPinch: 0.36,
    eyeScale: 0.96,
    hornLenMul: 2.78,
    cheekFinLenMul: 2.15,
    wingShoulder: [0.248, 1.025, 0.082],
    wingElbow: [0.760, 1.565, -0.180],
    wingWrist: [1.165, 2.025, -0.340],
    wingTips: [
      [1.665, 1.985, -0.490],
      [1.385, 1.225, -0.440],
      [0.865, 0.785, -0.280],
    ],
    wingTrailingInner: [0.238, 0.725, -0.055],
    tailReachX: 1.025,
    tailReachZ: -0.765,
    tailTipY: 0.985,
    flameScale: 2.65,
    flameLicks: 6,
    frontFootX: 0.234,
    frontFootZ: 0.318,
    hindFootX: 0.298,
    hindFootZ: -0.098,
    legThicknessMul: 1.50,
    scaleBaseRgb: [196, 14, 28],
    scaleHiRgb: [255, 88, 34],
    scaleTileCount: 64,
    wingStops: ['#7F1D1D', '#EF4444', '#FBBF24', '#FEF08A'],
    wingEmissive: 'rgba(254, 240, 138, 0.84)',
    wingEmissiveIntensity: 0.86,
    hasSolarCrest: true,
    hasChestCollar: true,
    hasShoulderArmor: true,
    hasLimbBracers: true,
    hasWingTipOrnaments: true,
    hasBrowArmor: true,
    hasChestCrystal: true,
    hasLimbCrystals: true,
    hasCrown: true,
    haloCount: 2,
    auraLevel: 5,
    shotDistanceMul: 1.94,
  },
};

function wingSpanWeights(u: number, bRoot: number, bMid: number, bTip: number) {
  let wRoot = 0;
  let wMid = 0;
  let wTip = 0;
  if (u < 0.42) {
    const t = u / 0.42;
    wRoot = 1 - t * 0.72;
    wMid = t * 0.72;
  } else {
    const t = (u - 0.42) / 0.58;
    wRoot = Math.max(0, 0.28 * (1 - t));
    wMid = 0.72 * (1 - t) + 0.18 * t;
    wTip = 1 - wRoot - wMid;
  }
  return [
    { boneIndex: bRoot, weight: wRoot },
    { boneIndex: bMid, weight: wMid },
    { boneIndex: bTip, weight: wTip },
  ];
}

function buildSkeletonHierarchy(cfg: StageConfig): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<BoneName, number>;
  pelvisPos: [number, number, number];
} {
  const boneMap = new Map<BoneName, THREE.Bone>();
  for (const name of BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    boneMap.set(name, b);
  }

  const get = (n: BoneName) => boneMap.get(n)!;
  const sY = cfg.torsoScaleY;
  const zFwd = cfg.torsoForwardShift;
  const pelvisPos: [number, number, number] = [0, 0.24 * sY, -0.03];

  get('Root').position.set(0, 0, 0);
  get('Pelvis').position.set(...pelvisPos);
  get('Spine_01').position.set(0, 0.12 * sY, 0.04 + zFwd * 0.35);
  get('Spine_02').position.set(0, 0.15 * sY, 0.03 + zFwd * 0.35);
  get('Neck').position.set(0, 0.15 * sY, 0.02 + zFwd * 0.25);
  get('Head').position.set(0, 0.13 * sY, 0.02);
  get('Jaw').position.set(0, -0.10 * (cfg.headRadii[1] / 0.244), 0.08 * (cfg.headRadii[2] / 0.280) + cfg.snoutLen * 0.25);

  get('Tail_01').position.set(0.02, -0.05 * sY, -0.13);
  get('Tail_02').position.set(cfg.tailReachX * 0.22, -0.01, cfg.tailReachZ * 0.28);
  get('Tail_03').position.set(cfg.tailReachX * 0.34, 0.04, -0.06);
  get('Tail_Tip').position.set(cfg.tailReachX * 0.24, 0.12, 0.02);

  get('Front_Leg_L').position.set(-cfg.frontFootX * 0.72, 0.07 * sY, 0.07 + zFwd * 0.45);
  get('Front_Leg_R').position.set(cfg.frontFootX * 0.72, 0.07 * sY, 0.07 + zFwd * 0.45);
  get('Hind_Leg_L').position.set(-cfg.hindFootX * 0.68, 0.03 * sY, -0.03);
  get('Hind_Leg_R').position.set(cfg.hindFootX * 0.68, 0.03 * sY, -0.03);

  const [sx, sy, sz] = cfg.wingShoulder;
  const [ex, ey, ez] = cfg.wingElbow;
  const [wx, wy, wz] = cfg.wingWrist;
  get('Wing_Root_L').position.set(-sx, 0.04, sz - (0.04 + zFwd * 0.7));
  get('Wing_Mid_L').position.set(-(ex - sx), ey - sy, ez - sz);
  get('Wing_Tip_L').position.set(-(wx - ex), wy - ey, wz - ez);
  get('Wing_Root_R').position.set(sx, 0.04, sz - (0.04 + zFwd * 0.7));
  get('Wing_Mid_R').position.set(ex - sx, ey - sy, ez - sz);
  get('Wing_Tip_R').position.set(wx - ex, wy - ey, wz - ez);

  get('Root').add(get('Pelvis'));
  get('Pelvis').add(get('Spine_01'), get('Tail_01'), get('Hind_Leg_L'), get('Hind_Leg_R'));
  get('Spine_01').add(get('Spine_02'), get('Front_Leg_L'), get('Front_Leg_R'));
  get('Spine_02').add(get('Neck'), get('Wing_Root_L'), get('Wing_Root_R'));
  get('Neck').add(get('Head'));
  get('Head').add(get('Jaw'));
  get('Tail_01').add(get('Tail_02'));
  get('Tail_02').add(get('Tail_03'));
  get('Tail_03').add(get('Tail_Tip'));
  get('Wing_Root_L').add(get('Wing_Mid_L'));
  get('Wing_Mid_L').add(get('Wing_Tip_L'));
  get('Wing_Root_R').add(get('Wing_Mid_R'));
  get('Wing_Mid_R').add(get('Wing_Tip_R'));

  get('Root').updateMatrixWorld(true);
  const bones = BONE_NAMES.map((n) => get(n));
  const byName = Object.fromEntries(BONE_NAMES.map((n, idx) => [n, idx])) as Record<BoneName, number>;
  return { rootBone: get('Root'), bones, byName, pelvisPos };
}

function qTrack(nodeName: BoneName, times: number[], eulers: Array<[number, number, number]>, smooth = false) {
  const values: number[] = [];
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
  if (smooth) track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

function posTrack(nodeName: BoneName, times: number[], offsets: Array<[number, number, number]>, base: [number, number, number]) {
  const values: number[] = [];
  for (const [ox, oy, oz] of offsets) {
    values.push(base[0] + ox, base[1] + oy, base[2] + oz);
  }
  const track = new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

/**
 * Helper to sculpt a faceted octahedron/gem prism stone for armor cores & wing/limb crystals.
 */
function buildFacetedGem(
  rx: number,
  ry: number,
  rz: number,
  center: THREE.Vector3,
  weights: Array<{ boneIndex: number; weight: number }>,
  tiltX = 0,
  tiltZ = 0,
): THREE.BufferGeometry {
  const euler = new THREE.Euler(tiltX, 0, tiltZ);
  return buildSculptedEllipsoid(
    rx,
    ry,
    rz,
    6,
    4,
    (p) => {
      p.applyEuler(euler).add(center);
    },
    () => weights,
  );
}

/**
 * Helper to sculpt a torus-arc armor/halo ring cleanly skinned to torso/spine.
 */
function buildSkinnedRingArc(
  majorR: number,
  tubeR: number,
  center: THREE.Vector3,
  startAng: number,
  endAng: number,
  segments: number,
  normalTiltX: number,
  weights: Array<{ boneIndex: number; weight: number }>,
  capEnds = false,
): THREE.BufferGeometry {
  const rings = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ang = THREE.MathUtils.lerp(startAng, endAng, t);
    const pt = new THREE.Vector3(
      Math.cos(ang) * majorR,
      Math.sin(ang) * majorR * Math.cos(normalTiltX),
      Math.sin(ang) * majorR * Math.sin(normalTiltX),
    ).add(center);
    const taper = capEnds ? Math.max(0.25, Math.sin(t * Math.PI) * 0.92 + 0.18) : 1.0;
    rings.push({
      center: pt,
      rx: tubeR * taper,
      ry: tubeR * taper,
      weights,
    });
  }
  return buildLoftedMesh(rings, { radialSegments: 12, capStart: capEnds, capEnd: capEnds });
}


/**
 * Builds an ascending helical flame/energy aura ribbon strictly above ground (y >= 0.055)
 * so lower bounds stay tightly anchored on the paws while framing the dragon silhouette.
 */
function buildHelicalFlameRibbon(
  side: -1 | 1,
  baseR: number,
  topR: number,
  yStart: number,
  yEnd: number,
  startAng: number,
  sweepAng: number,
  thickness: number,
  weights: Array<{ boneIndex: number; weight: number }>,
): THREE.BufferGeometry {
  const steps = 18;
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAng + side * sweepAng * t;
    const rad = THREE.MathUtils.lerp(baseR, topR, Math.sin(t * Math.PI * 0.75));
    const y = THREE.MathUtils.lerp(yStart, yEnd, Math.pow(t, 0.92));
    const taper = Math.max(0.14, Math.sin(t * Math.PI) * 1.15);
    rings.push({
      center: new THREE.Vector3(Math.sin(ang) * rad, y, Math.cos(ang) * rad - 0.08),
      rx: thickness * taper * 1.25,
      ry: thickness * taper * 0.65,
      weights,
    });
  }
  return buildLoftedMesh(rings, { radialSegments: 10, capStart: true, capEnd: true });
}

export function buildNagaEvolutionStage(cfg: StageConfig): { rootGroup: THREE.Group; clips: THREE.AnimationClip[] } {
  const rootGroup = new THREE.Group();
  rootGroup.name = `Naga_Api_${cfg.key}_Root`;

  const { rootBone, bones, byName, pelvisPos } = buildSkeletonHierarchy(cfg);
  const skeleton = new THREE.Skeleton(bones);
  rootGroup.add(rootBone);

  // =========================================================================
  // 1. STAGE-TUNED PBR MATERIALS
  // =========================================================================
  const scaleTex = bakeDragonScaleTextures(512, {
    tileCount: cfg.scaleTileCount,
    normalStrength: 0.055 + cfg.stageNum * 0.004,
    baseRgb: cfg.scaleBaseRgb,
    highlightRgb: cfg.scaleHiRgb,
    roughnessRange: [0.46 - cfg.stageNum * 0.01, 0.64 - cfg.stageNum * 0.01],
    aoRange: [0.88, 1.0],
  });
  const bellyTex = bakeBellyScuteTextures(512);
  const wingTex = bakeWingMembraneTextures(512, {
    stops: cfg.wingStops,
    veinColor: 'rgba(254, 240, 138, 0.42)',
    emissiveColor: cfg.wingEmissive,
  });
  const hornTex = bakeHornClawTextures(256);
  const eyeTex = bakeStarterConceptEyeTextures(512);
  const flameOuterTex = bakeFlameTextures(256, { variant: 'outer' });
  const flameCoreTex = bakeFlameTextures(256, { variant: 'core' });
  const goldTex = bakeGoldArmorTextures(256);
  const cyanCrystalTex = bakeCrystalTextures(128, { primary: '#38BDF8', highlight: '#E0F2FE', deep: '#0284C7' });
  const magentaCrystalTex = bakeCrystalTextures(128, { primary: '#E879F9', highlight: '#FAE8FF', deep: '#A21CAF' });

  const scaleBodyMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Scale_PBR`,
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(0.08 + cfg.stageNum * 0.008, 0.08 + cfg.stageNum * 0.008),
    roughnessMap: scaleTex.roughnessMap,
    aoMap: scaleTex.aoMap,
    aoMapIntensity: 0.25,
    roughness: 1.0,
    metalness: cfg.stageNum >= 11 ? 0.08 : 0.03,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Belly_PBR`,
    map: bellyTex.map,
    normalMap: bellyTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: bellyTex.roughnessMap,
    roughness: 0.46,
    metalness: 0.02,
  });

  const wingSparMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Wing_Spars_PBR`,
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    color: cfg.stageNum >= 11 ? '#B91C1C' : '#DC2626',
    roughness: 0.48,
    metalness: cfg.stageNum >= 8 ? 0.14 : 0.05,
  });

  const wingMembraneMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Wing_Membrane_PBR`,
    map: wingTex.map,
    normalMap: wingTex.normalMap,
    normalScale: new THREE.Vector2(0.20, 0.20),
    roughnessMap: wingTex.roughnessMap,
    emissiveMap: wingTex.emissiveMap,
    emissive: '#FF8A2B',
    emissiveIntensity: cfg.wingEmissiveIntensity,
    roughness: 1.15,
    metalness: 0.02,
  });

  const hornClawMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Horns_Claws_PBR`,
    map: hornTex.map,
    normalMap: hornTex.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: hornTex.roughnessMap,
    roughness: 0.26,
    metalness: 0.14,
  });

  const goldArmorMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Gold_Armor_PBR`,
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: goldTex.roughnessMap,
    emissive: '#D97706',
    emissiveIntensity: 0.14 + cfg.stageNum * 0.008,
    roughness: 0.85,
    metalness: 0.62,
  });

  const crystalMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Crystal_PBR`,
    map: cfg.hasLimbCrystals ? magentaCrystalTex.map : cyanCrystalTex.map,
    emissiveMap: cfg.hasLimbCrystals ? magentaCrystalTex.emissiveMap : cyanCrystalTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.25,
  });

  const chestGemMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Chest_Gem_PBR`,
    map: cyanCrystalTex.map,
    emissiveMap: cyanCrystalTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 1.05,
    roughness: 0.08,
    metalness: 0.30,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Eye_PBR`,
    map: eyeTex.map,
    emissiveMap: eyeTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.38,
    roughness: 0.06,
    metalness: 0.04,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Lash_Smile_PBR`,
    color: '#2B080C',
    roughness: 0.34,
    metalness: 0.04,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Cheek_Blush_PBR`,
    color: '#FF7A70',
    emissive: '#F43F5E',
    emissiveIntensity: 0.14,
    roughness: 0.45,
    metalness: 0.0,
  });

  const flameOuterMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Flame_Outer_PBR`,
    map: flameOuterTex.map,
    emissiveMap: flameOuterTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.72 + cfg.stageNum * 0.015,
    roughness: 0.30,
    metalness: 0.0,
  });

  const flameCoreMat = new THREE.MeshStandardMaterial({
    name: `Naga_${cfg.key}_Flame_Core_PBR`,
    map: flameCoreTex.map,
    emissiveMap: flameCoreTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.0,
  });

  // =========================================================================
  // 2. EVOLVED PROPORTIONAL SPINE, S-NECK, TORSO & SWEEPING TAIL
  // =========================================================================
  const sY = cfg.torsoScaleY;
  const rS = cfg.torsoRadiusScale;
  const zFwd = cfg.torsoForwardShift;
  const headCenter = new THREE.Vector3(...cfg.headCenter);
  const tailTipBase = new THREE.Vector3(cfg.tailReachX, cfg.tailTipY, cfg.tailReachZ);
  const tailTipInner = tailTipBase.clone().add(new THREE.Vector3(0.024, 0.032, -0.004));

  const spineWaypoints: Array<{ pos: THREE.Vector3; rx: number; ry: number; weights: Array<{ boneIndex: number; weight: number }> }> = [
    { pos: tailTipInner, rx: 0.028 * rS, ry: 0.028 * rS, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    { pos: tailTipBase.clone(), rx: 0.050 * rS, ry: 0.050 * rS, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    { pos: new THREE.Vector3(cfg.tailReachX * 0.84, cfg.tailTipY * 0.76, cfg.tailReachZ * 1.04), rx: 0.064 * rS, ry: 0.062 * rS, weights: [{ boneIndex: byName.Tail_03, weight: 0.38 }, { boneIndex: byName.Tail_Tip, weight: 0.62 }] },
    { pos: new THREE.Vector3(cfg.tailReachX * 0.62, cfg.tailTipY * 0.60, cfg.tailReachZ * 0.98), rx: 0.082 * rS, ry: 0.078 * rS, weights: [{ boneIndex: byName.Tail_02, weight: 0.36 }, { boneIndex: byName.Tail_03, weight: 0.64 }] },
    { pos: new THREE.Vector3(cfg.tailReachX * 0.35, 0.195 * Math.sqrt(sY), cfg.tailReachZ * 0.84), rx: 0.108 * rS, ry: 0.102 * rS, weights: [{ boneIndex: byName.Tail_01, weight: 0.36 }, { boneIndex: byName.Tail_02, weight: 0.64 }] },
    { pos: new THREE.Vector3(cfg.tailReachX * 0.10, 0.195 * sY * 0.92, cfg.tailReachZ * 0.58), rx: 0.145 * rS, ry: 0.135 * rS, weights: [{ boneIndex: byName.Tail_01, weight: 0.72 }, { boneIndex: byName.Tail_02, weight: 0.28 }] },
    { pos: new THREE.Vector3(0.000, 0.225 * sY, -0.145), rx: 0.198 * rS, ry: 0.175 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.68 }, { boneIndex: byName.Tail_01, weight: 0.32 }] },
    { pos: new THREE.Vector3(0.000, 0.275 * sY, -0.040 + zFwd * 0.2), rx: 0.236 * rS, ry: 0.205 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.65 }, { boneIndex: byName.Spine_01, weight: 0.35 }] },
    { pos: new THREE.Vector3(0.000, 0.368 * sY, 0.038 + zFwd * 0.55), rx: 0.244 * rS, ry: 0.216 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.28 }, { boneIndex: byName.Spine_01, weight: 0.72 }] },
    { pos: new THREE.Vector3(0.000, 0.482 * sY, 0.088 + zFwd * 0.85), rx: 0.216 * rS, ry: 0.202 * rS, weights: [{ boneIndex: byName.Spine_01, weight: 0.34 }, { boneIndex: byName.Spine_02, weight: 0.66 }] },
    { pos: new THREE.Vector3(0.000, 0.595 * sY, 0.115 + zFwd * 0.95), rx: 0.168 * rS, ry: 0.160 * rS, weights: [{ boneIndex: byName.Spine_02, weight: 0.45 }, { boneIndex: byName.Neck, weight: 0.55 }] },
    { pos: new THREE.Vector3(0.000, 0.700 * sY, 0.130 + zFwd * 1.00), rx: 0.140 * rS, ry: 0.135 * rS, weights: [{ boneIndex: byName.Neck, weight: 0.64 }, { boneIndex: byName.Head, weight: 0.36 }] },
    { pos: new THREE.Vector3(0.000, headCenter.y - 0.085 * (cfg.headRadii[1] / 0.244), headCenter.z - 0.015), rx: 0.128 * rS, ry: 0.124 * rS, weights: [{ boneIndex: byName.Neck, weight: 0.32 }, { boneIndex: byName.Head, weight: 0.68 }] },
  ];

  const spineLoft = buildLoftedMesh(
    spineWaypoints.map((w) => ({ center: w.pos, rx: w.rx, ry: w.ry, weights: w.weights })),
    { radialSegments: 38, uvRepeatU: 2, uvRepeatV: 3 },
  );

  // =========================================================================
  // 3. EXPRESSIVE EVOLVING DRAGON HEAD (Smooth Chibi -> Noble Heroic Muzzle)
  // =========================================================================
  const [hx, hy, hz] = cfg.headRadii;
  const hScale = hx / 0.275;
  const hyScale = hy / 0.244;
  const sculptHeadLocal = (p: THREE.Vector3, nx: number, ny: number, nz: number) => {
    // Plump cheeks tapering slightly into athletic jawline on higher forms
    const cheekAmp = THREE.MathUtils.lerp(0.15, 0.09, (cfg.stageNum - 3) / 12);
    if (ny < 0.06 && ny > -0.58) {
      p.x *= 1 + cheekAmp * Math.exp(-Math.pow((ny + 0.20) / 0.28, 2));
    }
    // Sculpted dragon snout extending cleanly forward
    if (nz > 0.15) {
      const snoutT = Math.min(1, (nz - 0.15) / 0.85);
      const snoutMask = Math.exp(-Math.pow((ny + 0.16) / 0.43, 2));
      const taper = 1 - Math.pow(snoutT, 1.65) * cfg.snoutPinch;
      p.z += Math.sin(snoutT * Math.PI * 0.5) * snoutMask * cfg.snoutLen;
      p.x *= taper;
      // Subtle heroic snout bridge on Awakened -> Ultimate
      const bridgeMask = Math.exp(-Math.pow(nx / 0.28, 2) - Math.pow((ny - 0.04) / 0.16, 2));
      p.y += bridgeMask * snoutT * 0.016 * (cfg.stageNum >= 5 ? 1 : 0.4);
      const smileCorner = Math.exp(-Math.pow((Math.abs(nx) - 0.52) / 0.22, 2) - Math.pow((ny + 0.32) / 0.16, 2));
      p.y += smileCorner * 0.012;
    }
    // Soft expressive brow arches
    const browFactor = 0.022 + (cfg.stageNum - 3) * 0.0014;
    const browL = Math.exp(-Math.pow((nx + 0.38) / 0.24, 2) - Math.pow((ny - 0.38) / 0.18, 2) - Math.pow((nz - 0.64) / 0.26, 2));
    const browR = Math.exp(-Math.pow((nx - 0.38) / 0.24, 2) - Math.pow((ny - 0.38) / 0.18, 2) - Math.pow((nz - 0.64) / 0.26, 2));
    p.y += (browL + browR) * browFactor;
    p.z += (browL + browR) * (browFactor * 0.72);
    p.add(headCenter);
  };

  const evalHeadSurface = (nx: number, ny: number, nz: number) => {
    const inv = 1 / Math.max(1e-5, Math.hypot(nx, ny, nz));
    const ux = nx * inv;
    const uy = ny * inv;
    const uz = nz * inv;
    const v = new THREE.Vector3(ux * hx, uy * hy, uz * hz);
    sculptHeadLocal(v, ux, uy, uz);
    return v;
  };

  const headGeo = buildSculptedEllipsoid(
    hx,
    hy,
    hz,
    52,
    38,
    sculptHeadLocal,
    (p) => {
      const neckY = headCenter.y - 0.135;
      const neckBlend = p.y < neckY ? Math.min(0.45, (neckY - p.y) * 2.5) : 0;
      return [
        { boneIndex: byName.Head, weight: 1 - neckBlend },
        { boneIndex: byName.Neck, weight: neckBlend },
      ];
    },
  );

  // Swept dragon ear/temple crests growing sleeker & fiercer across evolutions
  const earFins: THREE.BufferGeometry[] = [];
  const fMul = cfg.cheekFinLenMul;
  for (const side of [-1, 1] as const) {
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.115 * hScale, 0.032 * hyScale, -0.055)), rx: 0.044 * hScale, ry: 0.030 * hyScale },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.185 * (0.9 + fMul * 0.12), 0.058 * fMul, -0.095)), rx: 0.037, ry: 0.025 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.255 * fMul, 0.095 * fMul, -0.155 * fMul)), rx: 0.028, ry: 0.019 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.320 * fMul, 0.138 * fMul, -0.225 * fMul)), rx: 0.016, ry: 0.011 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.362 * fMul, 0.175 * fMul, -0.285 * fMul)), rx: 0.004, ry: 0.004 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        20,
      ),
    );
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.125 * hScale, -0.032 * hyScale, -0.050)), rx: 0.038 * hScale, ry: 0.026 * hyScale },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.195 * (0.9 + fMul * 0.1), -0.020, -0.085)), rx: 0.030, ry: 0.020 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.260 * fMul, -0.008, -0.140 * fMul)), rx: 0.022, ry: 0.015 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.315 * fMul, 0.006, -0.195 * fMul)), rx: 0.012, ry: 0.009 },
          { center: headCenter.clone().add(new THREE.Vector3(side * 0.348 * fMul, 0.022, -0.242 * fMul)), rx: 0.003, ry: 0.003 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        18,
      ),
    );
  }

  // Smoothly tapered wing scapula root
  const wingShoulderCollars: THREE.BufferGeometry[] = [];
  const [wsx, wsy, wsz] = cfg.wingShoulder;
  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    wingShoulderCollars.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(side * (wsx * 0.62), wsy - 0.025, wsz - 0.005), rx: 0.058 * rS, ry: 0.052 * rS, weights: [{ boneIndex: byName.Spine_02, weight: 0.76 }, { boneIndex: bRoot, weight: 0.24 }] },
          { center: new THREE.Vector3(side * (wsx * 0.92), wsy - 0.005, wsz), rx: 0.038 * rS, ry: 0.036 * rS, weights: [{ boneIndex: byName.Spine_02, weight: 0.45 }, { boneIndex: bRoot, weight: 0.55 }] },
          { center: new THREE.Vector3(side * (wsx * 1.15), wsy + 0.018, wsz - 0.010), rx: 0.018 * rS, ry: 0.018 * rS, weights: [{ boneIndex: byName.Spine_02, weight: 0.20 }, { boneIndex: bRoot, weight: 0.80 }] },
        ],
        { radialSegments: 18 },
      ),
    );
  }

  // =========================================================================
  // 4. STURDY GROUNDED LEGS, TOES & CLAWS (Scaled Proportionally to Stature)
  // =========================================================================
  const lM = cfg.legThicknessMul;
  const legDefs = [
    { side: -1, zHip: 0.068 + zFwd * 0.5, zFoot: cfg.frontFootZ, xFoot: -cfg.frontFootX, yHip: 0.345 * sY, bone: byName.Front_Leg_L, parent: byName.Spine_01, isFront: true },
    { side: 1, zHip: 0.068 + zFwd * 0.5, zFoot: cfg.frontFootZ, xFoot: cfg.frontFootX, yHip: 0.345 * sY, bone: byName.Front_Leg_R, parent: byName.Spine_01, isFront: true },
    { side: -1, zHip: -0.048, zFoot: cfg.hindFootZ, xFoot: -cfg.hindFootX, yHip: 0.285 * sY, bone: byName.Hind_Leg_L, parent: byName.Pelvis, isFront: false },
    { side: 1, zHip: -0.048, zFoot: cfg.hindFootZ, xFoot: cfg.hindFootX, yHip: 0.285 * sY, bone: byName.Hind_Leg_R, parent: byName.Pelvis, isFront: false },
  ];

  const legGeos: THREE.BufferGeometry[] = [];
  const toeGeos: THREE.BufferGeometry[] = [];
  const toeAngles = [-0.22, 0, 0.22] as const;

  for (const l of legDefs) {
    legGeos.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(l.side * 0.032 * rS, l.yHip + 0.016, l.zHip), rx: (l.isFront ? 0.072 : 0.090) * lM, ry: (l.isFront ? 0.076 : 0.096) * lM, weights: [{ boneIndex: l.parent, weight: 0.94 }, { boneIndex: l.bone, weight: 0.06 }] },
          { center: new THREE.Vector3(l.xFoot * 0.52, l.yHip * 0.90, l.zHip * 0.72 + l.zFoot * 0.28), rx: (l.isFront ? 0.080 : 0.102) * lM, ry: (l.isFront ? 0.084 : 0.108) * lM, weights: [{ boneIndex: l.parent, weight: 0.70 }, { boneIndex: l.bone, weight: 0.30 }] },
          { center: new THREE.Vector3(l.xFoot * 0.80, l.yHip * 0.70, l.zHip * 0.36 + l.zFoot * 0.64), rx: (l.isFront ? 0.078 : 0.098) * lM, ry: (l.isFront ? 0.082 : 0.102) * lM, weights: [{ boneIndex: l.parent, weight: 0.38 }, { boneIndex: l.bone, weight: 0.62 }] },
          { center: new THREE.Vector3(l.xFoot * 0.96, 0.162 * Math.sqrt(sY), l.zFoot), rx: (l.isFront ? 0.074 : 0.086) * lM, ry: (l.isFront ? 0.078 : 0.088) * lM, weights: [{ boneIndex: l.parent, weight: 0.14 }, { boneIndex: l.bone, weight: 0.86 }] },
          { center: new THREE.Vector3(l.xFoot, 0.102, l.zFoot + 0.012), rx: 0.072 * lM, ry: 0.071 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.060, l.zFoot + 0.025), rx: 0.077 * lM, ry: 0.065 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.029, l.zFoot + 0.038), rx: 0.085 * lM, ry: 0.055 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.006, l.zFoot + 0.036), rx: 0.075 * lM, ry: 0.035 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
        ],
        { radialSegments: 28, uvRepeatU: 1, uvRepeatV: 1 },
      ),
    );

    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = (ang === 0 ? 0.052 : 0.045) * lM;
      const basePos = new THREE.Vector3(l.xFoot + dx * 0.039 * lM, 0.027, l.zFoot + 0.036 + dz * 0.035 * lM);
      const midPos = basePos.clone().add(new THREE.Vector3(dx * (reach * 0.52), -0.003, dz * (reach * 0.52)));
      const tipPos = basePos.clone().add(new THREE.Vector3(dx * reach, -0.007, dz * reach));
      toeGeos.push(
        buildLoftedMesh(
          [
            { center: basePos, rx: 0.032 * lM, ry: 0.023, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: midPos, rx: 0.029 * lM, ry: 0.021, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: tipPos, rx: 0.020 * lM, ry: 0.016, weights: [{ boneIndex: l.bone, weight: 1 }] },
          ],
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
    }
  }

  const scaleBodyGeo = mergeSkinnedGeometries([spineLoft, headGeo, ...earFins, ...wingShoulderCollars, ...legGeos, ...toeGeos]);

  // =========================================================================
  // 5. CREAMY APRICOT BELLY SCUTES & CHIN
  // =========================================================================
  // Belly scutes sit cleanly proud of spineWaypoints front surface (+0.032m clearance) so zero red Z-fighting ever pokes through!
  const bellyLoft = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0, 0.172 * sY, 0.032 + zFwd * 0.20 + 0.095 * rS), rx: 0.074 * rS, ry: 0.052 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.90 }, { boneIndex: byName.Spine_01, weight: 0.10 }] },
      { center: new THREE.Vector3(0, 0.235 * sY, 0.022 + zFwd * 0.32 + 0.180 * rS), rx: 0.138 * rS, ry: 0.076 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.68 }, { boneIndex: byName.Spine_01, weight: 0.32 }] },
      { center: new THREE.Vector3(0, 0.352 * sY, 0.046 + zFwd * 0.55 + 0.194 * rS), rx: 0.168 * rS, ry: 0.082 * rS, weights: [{ boneIndex: byName.Pelvis, weight: 0.28 }, { boneIndex: byName.Spine_01, weight: 0.72 }] },
      { center: new THREE.Vector3(0, 0.478 * sY, 0.092 + zFwd * 0.85 + 0.174 * rS), rx: 0.152 * rS, ry: 0.070 * rS, weights: [{ boneIndex: byName.Spine_01, weight: 0.34 }, { boneIndex: byName.Spine_02, weight: 0.66 }] },
      { center: new THREE.Vector3(0, 0.595 * sY, 0.116 + zFwd * 0.95 + 0.132 * rS), rx: 0.118 * rS, ry: 0.056 * rS, weights: [{ boneIndex: byName.Spine_02, weight: 0.38 }, { boneIndex: byName.Neck, weight: 0.62 }] },
      { center: new THREE.Vector3(0, 0.700 * sY, 0.130 + zFwd * 1.00 + 0.102 * rS), rx: 0.094 * rS, ry: 0.044 * rS, weights: [{ boneIndex: byName.Neck, weight: 0.56 }, { boneIndex: byName.Head, weight: 0.44 }] },
      { center: new THREE.Vector3(0, headCenter.y - 0.110, headCenter.z + 0.076), rx: 0.070 * rS, ry: 0.026 * rS, weights: [{ boneIndex: byName.Neck, weight: 0.35 }, { boneIndex: byName.Head, weight: 0.65 }] },
    ],
    { radialSegments: 34, uvRepeatU: 1, uvRepeatV: 2 },
  );

  const jawGeo = buildSculptedEllipsoid(
    0.092 * rS,
    0.034 * hyScale,
    0.105 * hScale + cfg.snoutLen * 0.25,
    28,
    18,
    (p, _nx, ny, nz) => {
      if (ny > 0.10) p.y *= 0.40;
      if (nz > 0.20) p.x *= 0.82;
      p.add(new THREE.Vector3(0, headCenter.y - 0.135 * hyScale, headCenter.z + 0.105 * hScale + cfg.snoutLen * 0.20));
    },
    () => [
      { boneIndex: byName.Jaw, weight: 0.38 },
      { boneIndex: byName.Head, weight: 0.32 },
      { boneIndex: byName.Neck, weight: 0.30 },
    ],
  );

  const bellyMergedGeo = mergeSkinnedGeometries([bellyLoft, jawGeo]);

  // =========================================================================
  // 6. ANALYTICALLY ANCHORED EYES, LASHES, BLINK, NOSTRILS, BLUSH & SMILE
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const cheekGeos: THREE.BufferGeometry[] = [];
  const eS = cfg.eyeScale;

  for (const side of [-1, 1] as const) {
    const eyeSpreadX = THREE.MathUtils.lerp(0.45, 0.51, (cfg.stageNum - 3) / 12);
    const eyeSocketPt = evalHeadSurface(side * eyeSpreadX, 0.12, 0.86);
    const eyeCenter = eyeSocketPt.clone().add(new THREE.Vector3(side * -0.006, 0.005, -0.034));
    const eyeYaw = side * THREE.MathUtils.lerp(0.14, 0.24, (cfg.stageNum - 3) / 12);
    const eyeRoll = side * -0.04;
    const rotateEyeLocal = (p: THREE.Vector3) => {
      const xr = p.x * Math.cos(eyeRoll) - p.y * Math.sin(eyeRoll);
      const yr = p.x * Math.sin(eyeRoll) + p.y * Math.cos(eyeRoll);
      const xy = xr * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
      const zy = -xr * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
      return p.set(xy, yr, zy);
    };
    const rxE = 0.095 * eS;
    const ryE = 0.108 * eS;
    const rzE = 0.068 * eS;

    const eyeSphere = buildSculptedEllipsoid(
      rxE,
      ryE,
      rzE,
      36,
      28,
      (p) => {
        rotateEyeLocal(p).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const pos = eyeSphere.getAttribute('position') as THREE.BufferAttribute;
    const uv = eyeSphere.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i) - eyeCenter.x;
      const ly = pos.getY(i) - eyeCenter.y;
      const lz = pos.getZ(i) - eyeCenter.z;
      const rx0 = lx * Math.cos(-eyeYaw) + lz * Math.sin(-eyeYaw);
      const rx = rx0 * Math.cos(-eyeRoll) - ly * Math.sin(-eyeRoll);
      const ry = rx0 * Math.sin(-eyeRoll) + ly * Math.cos(-eyeRoll);
      const u = THREE.MathUtils.clamp(0.5 + ((rx / rxE) - side * 0.16) * 0.45, 0.01, 0.99);
      const v = THREE.MathUtils.clamp(0.5 - ((ry - 0.018 * eS) / ryE) * 0.50, 0.01, 0.99);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    eyeGeos.push(eyeSphere);

    const lashPoints: Array<[number, number]> = [];
    for (let k = 0; k <= 14; k++) {
      const ang = THREE.MathUtils.lerp(Math.PI * 0.14, Math.PI * 0.86, k / 14);
      lashPoints.push([-Math.cos(ang) * (rxE * 0.97), Math.sin(ang) * (ryE * 0.99)]);
    }
    const topLashGeo = buildLoftedMesh(
      lashPoints.map(([lx, ly], idx) => {
        const u2 = Math.min(0.94, (lx * lx) / ((rxE * 1.01) ** 2) + (ly * ly) / ((ryE * 1.01) ** 2));
        const lz = rzE * 1.015 * Math.sqrt(Math.max(0.04, 1 - u2)) + 0.0025;
        const p = rotateEyeLocal(new THREE.Vector3(lx, ly, lz));
        const edgeFade = Math.sin((idx / (lashPoints.length - 1)) * Math.PI);
        const taper = 0.0018 + edgeFade * 0.0034;
        return {
          center: p.add(eyeCenter),
          rx: taper,
          ry: taper,
          weights: [{ boneIndex: byName.Head, weight: 1 }],
        };
      }),
      { radialSegments: 10 },
    );

    const eyelidGeo = buildSculptedEllipsoid(
      rxE * 1.06,
      ryE * 1.05,
      rzE * 1.08,
      24,
      18,
      (p, _nx, ny, nz) => {
        if (ny < -0.05 || nz < -0.1) {
          p.set(0, 0.02, -0.075);
        } else {
          p.multiplyScalar(0.68);
          p.z -= 0.078;
        }
        const x = p.x * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
        const z = -p.x * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
        p.set(x, p.y, z).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const lidPos = eyelidGeo.getAttribute('position') as THREE.BufferAttribute;
    const blinkLid = new Float32Array(lidPos.count * 3);
    for (let i = 0; i < lidPos.count; i++) {
      const vx = lidPos.getX(i);
      const vy = lidPos.getY(i);
      const vz = lidPos.getZ(i);
      const dx = vx - eyeCenter.x;
      const dy = vy - eyeCenter.y;
      const dz = vz - eyeCenter.z;
      if (dy > -0.01) {
        blinkLid[i * 3] = eyeCenter.x + dx * 1.45;
        blinkLid[i * 3 + 1] = eyeCenter.y - dy * 1.25;
        blinkLid[i * 3 + 2] = eyeCenter.z + dz + 0.085;
      } else {
        blinkLid[i * 3] = vx;
        blinkLid[i * 3 + 1] = vy;
        blinkLid[i * 3 + 2] = vz;
      }
    }
    const lidBlinkAttr = new THREE.BufferAttribute(blinkLid, 3);
    lidBlinkAttr.name = 'Blink';
    eyelidGeo.morphAttributes.position = [lidBlinkAttr];

    // Nostrils seated cleanly onto exact snout tip
    const nostrilPt = evalHeadSurface(side * 0.16, -0.04, 0.985).add(new THREE.Vector3(0, 0.002, 0.001));
    const nostrilGeo = buildSculptedEllipsoid(
      0.011,
      0.009,
      0.011,
      14,
      10,
      (p) => p.add(nostrilPt),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const cheekPt = evalHeadSurface(side * 0.72, -0.24, 0.62).add(new THREE.Vector3(side * 0.002, 0, 0.002));
    const cheekGeo = buildSculptedEllipsoid(
      0.040,
      0.020,
      0.014,
      16,
      12,
      (p) => p.add(cheekPt),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    lashGeos.push(topLashGeo, eyelidGeo, nostrilGeo);
    cheekGeos.push(cheekGeo);
  }

  // Cheerful dragon smile hugging exact snout contour
  const smileTxs = [-0.52, -0.35, -0.18, 0, 0.18, 0.35, 0.52];
  const smileCurve = buildLoftedMesh(
    smileTxs.map((tx, idx) => {
      const ty = -0.34 + Math.pow(Math.abs(tx), 1.65) * 0.22;
      const tz = Math.sqrt(Math.max(0.08, 1 - tx * tx - ty * ty));
      const surf = evalHeadSurface(tx, ty, tz);
      const outDir = surf.clone().sub(headCenter).normalize();
      surf.addScaledVector(outDir, 0.003);
      const w = 0.0024 + Math.sin((idx / (smileTxs.length - 1)) * Math.PI) * 0.0026;
      return {
        center: surf,
        rx: w,
        ry: w,
        weights: [{ boneIndex: byName.Head, weight: 1 }],
      };
    }),
    { radialSegments: 10 },
  );
  lashGeos.push(smileCurve);

  const eyeMergedGeo = mergeSkinnedGeometries(eyeGeos);
  const lashMergedGeo = mergeSkinnedGeometries(lashGeos);
  const cheekMergedGeo = mergeSkinnedGeometries(cheekGeos);

  // =========================================================================
  // 7. HORNS, CLAWS, SOLAR CRESTS, CROWN, ARMOR & DORSAL BLADES
  // =========================================================================
  const hornParts: THREE.BufferGeometry[] = [];
  const goldAccents: THREE.BufferGeometry[] = [];
  const crystalParts: THREE.BufferGeometry[] = [];
  const chestGemParts: THREE.BufferGeometry[] = [];
  const hM = cfg.hornLenMul;

  // Swept regal dragon horns
  for (const side of [-1, 1] as const) {
    const hBase = headCenter.clone().add(new THREE.Vector3(side * 0.128 * hScale, hy * 0.68, -0.025));
    hornParts.push(
      buildConeHornOrClaw(
        [
          { center: hBase, rx: 0.054 * (0.85 + hM * 0.12), ry: 0.054 * (0.85 + hM * 0.12) },
          { center: hBase.clone().add(new THREE.Vector3(side * 0.046 * hM, 0.072 * hM, -0.055 * hM)), rx: 0.042 * (0.85 + hM * 0.10), ry: 0.042 * (0.85 + hM * 0.10) },
          { center: hBase.clone().add(new THREE.Vector3(side * 0.092 * hM, 0.128 * hM, -0.128 * hM)), rx: 0.026 * (0.85 + hM * 0.08), ry: 0.026 * (0.85 + hM * 0.08) },
          { center: hBase.clone().add(new THREE.Vector3(side * 0.112 * hM, 0.172 * hM, -0.195 * hM)), rx: 0.008, ry: 0.008 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        20,
      ),
    );
    // Golden horn base ring collar on Ascendant+
    if (cfg.stageNum >= 8) {
      goldAccents.push(
        buildLoftedMesh(
          [
            { center: hBase.clone().add(new THREE.Vector3(0, -0.008, 0.004)), rx: 0.060 * (0.85 + hM * 0.12), ry: 0.060 * (0.85 + hM * 0.12), weights: [{ boneIndex: byName.Head, weight: 1 }] },
            { center: hBase.clone().add(new THREE.Vector3(side * 0.016, 0.026, -0.020)), rx: 0.052 * (0.85 + hM * 0.12), ry: 0.052 * (0.85 + hM * 0.12), weights: [{ boneIndex: byName.Head, weight: 1 }] },
          ],
          { radialSegments: 16 },
        ),
      );
    }
  }

  // Grounded 3-claw talons per paw
  for (const l of legDefs) {
    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = (ang === 0 ? 0.052 : 0.045) * lM;
      const basePos = new THREE.Vector3(l.xFoot + dx * 0.039 * lM, 0.027, l.zFoot + 0.036 + dz * 0.035 * lM);
      const toeEnd = basePos.clone().add(new THREE.Vector3(dx * (reach * 0.80), -0.005, dz * (reach * 0.80)));
      const clawLen = 0.032 * (0.92 + lM * 0.12);
      hornParts.push(
        buildConeHornOrClaw(
          [
            { center: toeEnd.clone(), rx: 0.016 * lM, ry: 0.015 * lM },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * (clawLen * 0.38), 0.001, dz * (clawLen * 0.38))), rx: 0.013 * lM, ry: 0.013 * lM },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * (clawLen * 0.74), -0.004, dz * (clawLen * 0.74))), rx: 0.008 * lM, ry: 0.008 * lM },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * clawLen, -0.011, dz * clawLen)), rx: 0.003, ry: 0.003 },
          ],
          [{ boneIndex: l.bone, weight: 1 }],
          14,
        ),
      );
    }
  }
  const hornClawMergedGeo = mergeSkinnedGeometries(hornParts);

  // Level 3+: Sculpted Curved Forehead Solar Flame Tuft / Crest (replaces stiff spikes!)
  if (cfg.hasSolarCrest) {
    const crestSize = cfg.hasCrown ? 1.54 : 0.84 + (cfg.stageNum - 3) * 0.042;
    const crownBase = headCenter.clone().add(new THREE.Vector3(0, hy * 0.82, 0.072));
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: crownBase.clone(), rx: 0.044 * crestSize, ry: 0.056 * crestSize },
          { center: crownBase.clone().add(new THREE.Vector3(0, 0.068 * crestSize, -0.042 * crestSize)), rx: 0.034 * crestSize, ry: 0.044 * crestSize },
          { center: crownBase.clone().add(new THREE.Vector3(0, 0.122 * crestSize, -0.105 * crestSize)), rx: 0.018 * crestSize, ry: 0.024 * crestSize },
          { center: crownBase.clone().add(new THREE.Vector3(0, 0.155 * crestSize, -0.165 * crestSize)), rx: 0.004, ry: 0.006 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        18,
      ),
    );
    for (const side of [-1, 1] as const) {
      goldAccents.push(
        buildConeHornOrClaw(
          [
            { center: crownBase.clone().add(new THREE.Vector3(side * 0.046, -0.014, 0.006)), rx: 0.028 * crestSize, ry: 0.036 * crestSize },
            { center: crownBase.clone().add(new THREE.Vector3(side * 0.072 * crestSize, 0.040 * crestSize, -0.036 * crestSize)), rx: 0.019 * crestSize, ry: 0.024 * crestSize },
            { center: crownBase.clone().add(new THREE.Vector3(side * 0.082 * crestSize, 0.082 * crestSize, -0.088 * crestSize)), rx: 0.004, ry: 0.005 },
          ],
          [{ boneIndex: byName.Head, weight: 1 }],
          14,
        ),
      );
    }
  }

  // Level 8+: Heroic Golden Brow-Crest Visor Plates framing eyes!
  if (cfg.hasBrowArmor) {
    const browS = cfg.hasCrown ? 1.18 : cfg.hasChestCrystal ? 1.08 : 0.96;
    for (const side of [-1, 1] as const) {
      const bInner = evalHeadSurface(side * 0.18, 0.34, 0.90).add(new THREE.Vector3(0, 0.012, 0.012));
      const bMid = evalHeadSurface(side * 0.50, 0.40, 0.78).add(new THREE.Vector3(side * 0.010, 0.018, 0.006));
      const bOuter = evalHeadSurface(side * 0.74, 0.42, 0.42).add(new THREE.Vector3(side * 0.045 * browS, 0.048 * browS, -0.065 * browS));
      const bTip = bOuter.clone().add(new THREE.Vector3(side * 0.068 * browS, 0.052 * browS, -0.095 * browS));
      goldAccents.push(
        buildLoftedMesh(
          [
            { center: bInner, rx: 0.016 * browS, ry: 0.012 * browS, weights: [{ boneIndex: byName.Head, weight: 1 }] },
            { center: bMid, rx: 0.026 * browS, ry: 0.016 * browS, weights: [{ boneIndex: byName.Head, weight: 1 }] },
            { center: bOuter, rx: 0.022 * browS, ry: 0.015 * browS, weights: [{ boneIndex: byName.Head, weight: 1 }] },
            { center: bTip, rx: 0.004, ry: 0.004, weights: [{ boneIndex: byName.Head, weight: 1 }] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
    }
  }

  // Level 15 Ultimate: Swept Imperial Diadem Crest & Forehead Gem!
  if (cfg.hasCrown) {
    const fCenter = evalHeadSurface(0, 0.56, 0.82).add(new THREE.Vector3(0, 0.022, 0.014));
    goldAccents.push(
      buildSculptedEllipsoid(
        0.095 * hScale,
        0.042 * hyScale,
        0.030 * hScale,
        16,
        12,
        (p) => {
          p.y += Math.abs(p.x) * 0.35;
          p.add(fCenter);
        },
        () => [{ boneIndex: byName.Head, weight: 1 }],
      ),
    );
    chestGemParts.push(
      buildFacetedGem(0.026 * hScale, 0.036 * hyScale, 0.018 * hScale, fCenter.clone().add(new THREE.Vector3(0, 0.006, 0.022 * hScale)), [{ boneIndex: byName.Head, weight: 1 }]),
    );
  }

  // Clean dorsal ridge blades down spine & tail (scaling sharply with evolution!)
  const spScale = 1 + (cfg.stageNum - 3) * 0.055;
  const dorsalSpecs: Array<{ pos: [number, number, number]; tip: [number, number, number]; r: number; bone: BoneName }> = [
    { pos: [0, headCenter.y + hy * 0.46, headCenter.z - hz * 0.78], tip: [0, headCenter.y + hy * 0.62, headCenter.z - hz * 1.08], r: 0.028 * spScale, bone: 'Head' },
    { pos: [0, 0.72 * sY, 0.130 + zFwd - 0.135 * rS], tip: [0, 0.77 * sY, 0.130 + zFwd - 0.215 * rS], r: 0.028 * spScale, bone: 'Neck' },
    { pos: [0, 0.57 * sY, 0.088 + zFwd * 0.85 - 0.175 * rS], tip: [0, 0.63 * sY, 0.088 + zFwd * 0.85 - 0.265 * rS], r: 0.032 * spScale, bone: 'Spine_02' },
    { pos: [0, 0.43 * sY, 0.038 + zFwd * 0.55 - 0.185 * rS], tip: [0, 0.48 * sY, 0.038 + zFwd * 0.55 - 0.285 * rS], r: 0.030 * spScale, bone: 'Spine_01' },
    { pos: [0.015, 0.29 * sY, -0.205 * rS], tip: [0.026, 0.35 * sY, -0.300 * rS], r: 0.026 * spScale, bone: 'Pelvis' },
    { pos: [cfg.tailReachX * 0.32, 0.24 * Math.sqrt(sY), cfg.tailReachZ * 0.78], tip: [cfg.tailReachX * 0.36, 0.31 * Math.sqrt(sY), cfg.tailReachZ * 0.86], r: 0.022 * spScale, bone: 'Tail_02' },
    { pos: [cfg.tailReachX * 0.64, cfg.tailTipY * 0.74, cfg.tailReachZ * 0.94], tip: [cfg.tailReachX * 0.68, cfg.tailTipY * 0.94, cfg.tailReachZ * 0.98], r: 0.019 * spScale, bone: 'Tail_03' },
  ];
  for (const sp of dorsalSpecs) {
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(...sp.pos), rx: sp.r * 0.62, ry: sp.r },
          { center: new THREE.Vector3(...sp.tip), rx: 0.006, ry: 0.009 },
        ],
        [{ boneIndex: byName[sp.bone], weight: 1 }],
        14,
      ),
    );
  }

  // Level 5+: Sculpted Royal Gold Breastplate + Collar Rim cleanly proud of belly!
  const chestPlateCenter = new THREE.Vector3(0, 0.545 * sY, 0.105 + zFwd * 0.90 + 0.220 * rS);
  if (cfg.hasChestCollar) {
    const plateScale = cfg.hasCrown ? 1.24 : cfg.hasChestCrystal ? 1.14 : cfg.hasLimbBracers ? 1.02 : 0.86;
    // Wrapping collar arc hugging neck/clavicle cleanly into shoulders
    goldAccents.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(-0.170 * rS, 0.525 * sY, 0.068 + zFwd * 0.72), rx: 0.028 * plateScale, ry: 0.028 * plateScale, weights: [{ boneIndex: byName.Spine_02, weight: 0.75 }, { boneIndex: byName.Neck, weight: 0.25 }] },
          { center: new THREE.Vector3(-0.095 * rS, 0.585 * sY, 0.110 + zFwd * 0.94 + 0.165 * rS), rx: 0.034 * plateScale, ry: 0.030 * plateScale, weights: [{ boneIndex: byName.Spine_02, weight: 0.70 }, { boneIndex: byName.Neck, weight: 0.30 }] },
          { center: new THREE.Vector3(0.0, 0.548 * sY, 0.105 + zFwd * 0.90 + 0.214 * rS), rx: 0.046 * plateScale, ry: 0.034 * plateScale, weights: [{ boneIndex: byName.Spine_02, weight: 0.72 }, { boneIndex: byName.Spine_01, weight: 0.28 }] },
          { center: new THREE.Vector3(0.095 * rS, 0.585 * sY, 0.110 + zFwd * 0.94 + 0.165 * rS), rx: 0.034 * plateScale, ry: 0.030 * plateScale, weights: [{ boneIndex: byName.Spine_02, weight: 0.70 }, { boneIndex: byName.Neck, weight: 0.30 }] },
          { center: new THREE.Vector3(0.170 * rS, 0.525 * sY, 0.068 + zFwd * 0.72), rx: 0.028 * plateScale, ry: 0.028 * plateScale, weights: [{ boneIndex: byName.Spine_02, weight: 0.75 }, { boneIndex: byName.Neck, weight: 0.25 }] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // Bold sculpted V-breastplate seated flush on upper chest
    goldAccents.push(
      buildSculptedEllipsoid(
        0.108 * rS * plateScale,
        0.076 * sY * (0.85 + plateScale * 0.15),
        0.038,
        20,
        14,
        (p, _nx, ny) => {
          if (ny < 0) p.x *= 1 + ny * 0.62;
          p.z -= (p.x * p.x) * 1.4;
          p.add(chestPlateCenter.clone().add(new THREE.Vector3(0, -0.022 * sY, 0.008)));
        },
        () => [{ boneIndex: byName.Spine_02, weight: 0.72 }, { boneIndex: byName.Spine_01, weight: 0.28 }],
      ),
    );
  }

  // Level 11+: Glowing Faceted Cyan-Sapphire Chest Diamond prominently framed on breastplate!
  if (cfg.hasChestCrystal) {
    chestGemParts.push(
      buildFacetedGem(
        0.044 * rS,
        0.058 * rS,
        0.026,
        chestPlateCenter.clone().add(new THREE.Vector3(0, -0.020 * sY, 0.042)),
        [{ boneIndex: byName.Spine_02, weight: 0.75 }, { boneIndex: byName.Spine_01, weight: 0.25 }],
      ),
    );
  }

  // Level 5+: Winged Layered Golden Shoulder Armor Pauldrons hugging upper shoulders!
  if (cfg.hasShoulderArmor) {
    for (const side of [-1, 1] as const) {
      const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
      const pPos = new THREE.Vector3(side * (0.175 * rS), 0.505 * sY, 0.072 + zFwd * 0.72);
      const pSize = cfg.hasCrown ? 1.24 : cfg.hasChestCrystal ? 1.12 : cfg.hasLimbBracers ? 0.98 : 0.84;
      goldAccents.push(
        buildSculptedEllipsoid(
          0.072 * pSize,
          0.048 * pSize,
          0.095 * pSize,
          18,
          14,
          (p) => {
            p.y -= Math.abs(p.x) * 0.25;
            p.add(pPos);
          },
          () => [{ boneIndex: byName.Spine_02, weight: 0.72 }, { boneIndex: bRoot, weight: 0.28 }],
        ),
        buildConeHornOrClaw(
          [
            { center: pPos.clone().add(new THREE.Vector3(side * 0.025, 0.018, -0.01)), rx: 0.026 * pSize, ry: 0.032 * pSize },
            { center: pPos.clone().add(new THREE.Vector3(side * 0.110 * pSize, 0.078 * pSize, -0.055)), rx: 0.005, ry: 0.005 },
          ],
          [{ boneIndex: byName.Spine_02, weight: 0.65 }, { boneIndex: bRoot, weight: 0.35 }],
          14,
        ),
      );
      if (cfg.hasLimbCrystals) {
        // Level 15 shoulder prism shard accent
        crystalParts.push(
          buildFacetedGem(
            0.024,
            0.054,
            0.022,
            pPos.clone().add(new THREE.Vector3(side * 0.068, 0.042, 0.035)),
            [{ boneIndex: byName.Spine_02, weight: 0.72 }, { boneIndex: bRoot, weight: 0.28 }],
            0.2,
            side * -0.55,
          ),
        );
      }
    }
  }

  // Level 8+: Sculpted Tapered Forearm & Hind Ankle Golden Greaves (+ Lv.15 Magenta Crystal Flame Shards!)
  if (cfg.hasLimbBracers) {
    for (const l of legDefs) {
      const cuffCenter = new THREE.Vector3(l.xFoot, 0.095, l.zFoot + 0.016);
      goldAccents.push(
        buildLoftedMesh(
          [
            { center: cuffCenter.clone().add(new THREE.Vector3(0, -0.026, 0.006)), rx: 0.084 * lM, ry: 0.078 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: cuffCenter.clone().add(new THREE.Vector3(0, 0.018, 0.000)), rx: 0.088 * lM, ry: 0.082 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: cuffCenter.clone().add(new THREE.Vector3(0, 0.052, -0.006)), rx: 0.094 * lM, ry: 0.084 * lM, weights: [{ boneIndex: l.bone, weight: 1 }] },
          ],
          { radialSegments: 20, capStart: true, capEnd: true },
        ),
      );
      if (cfg.hasLimbCrystals) {
        // Bold glowing faceted Magenta Crystal shards erupting along outer forearms & ankles (Level 15 concept art signature!)
        const crystalSpecs: Array<[number, number, number, number, number]> = [
          [l.side * 0.068 * lM, 0.075, 0.012, 0.030 * lM, 0.095 * lM],
          [l.side * 0.056 * lM, 0.042, 0.042, 0.024 * lM, 0.072 * lM],
          [l.side * 0.054 * lM, 0.050, -0.028, 0.022 * lM, 0.068 * lM],
        ];
        for (const [ox, oy, oz, rW, rH] of crystalSpecs) {
          crystalParts.push(
            buildFacetedGem(
              rW,
              rH,
              rW,
              cuffCenter.clone().add(new THREE.Vector3(ox, oy, oz)),
              [{ boneIndex: l.bone, weight: 1 }],
              oz * 3.0,
              l.side * -0.52,
            ),
          );
        }
      }
    }
  }

    // =========================================================================
  // 8. EVOLVING 3D ARTICULATED WINGS + WING-TIP PRISM ORNAMENTS
  // =========================================================================
  const sparParts: THREE.BufferGeometry[] = [];
  const membraneParts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
    const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;

    const shoulder = new THREE.Vector3(side * cfg.wingShoulder[0], cfg.wingShoulder[1], cfg.wingShoulder[2]);
    const elbow = new THREE.Vector3(side * cfg.wingElbow[0], cfg.wingElbow[1], cfg.wingElbow[2]);
    const wrist = new THREE.Vector3(side * cfg.wingWrist[0], cfg.wingWrist[1], cfg.wingWrist[2]);
    const tip0 = new THREE.Vector3(side * cfg.wingTips[0][0], cfg.wingTips[0][1], cfg.wingTips[0][2]);
    const tip1 = new THREE.Vector3(side * cfg.wingTips[1][0], cfg.wingTips[1][1], cfg.wingTips[1][2]);
    const tip2 = new THREE.Vector3(side * cfg.wingTips[2][0], cfg.wingTips[2][1], cfg.wingTips[2][2]);
    const trailingInner = new THREE.Vector3(side * cfg.wingTrailingInner[0], cfg.wingTrailingInner[1], cfg.wingTrailingInner[2]);

    const sparThick = 0.024 + (cfg.stageNum - 3) * 0.001;
    sparParts.push(
      buildLoftedMesh(
        [
          { center: shoulder, rx: sparThick, ry: sparThick, weights: wingSpanWeights(0.0, bRoot, bMid, bTip) },
          { center: elbow, rx: sparThick * 0.84, ry: sparThick * 0.84, weights: wingSpanWeights(1 / 3, bRoot, bMid, bTip) },
          { center: wrist, rx: sparThick * 0.72, ry: sparThick * 0.72, weights: wingSpanWeights(2 / 3, bRoot, bMid, bTip) },
        ],
        { radialSegments: 14 },
      ),
    );

    // Clean sculpted wrist knuckle sphere encapsulating the 3-finger junction (zero protruding spar seams)
    sparParts.push(
      buildSculptedEllipsoid(
        sparThick * 0.92,
        sparThick * 0.92,
        sparThick * 0.92,
        14,
        10,
        (pt) => pt.add(wrist),
        () => wingSpanWeights(2 / 3, bRoot, bMid, bTip),
      ),
    );
    // Golden wing-wrist claw spur (longer & accented on higher evolutions)
    const wristClawLen = 0.056 + (cfg.stageNum - 3) * 0.004;
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: wrist, rx: 0.018, ry: 0.018 },
          { center: wrist.clone().add(new THREE.Vector3(side * 0.022, wristClawLen, 0.018)), rx: 0.005, ry: 0.005 },
        ],
        wingSpanWeights(2 / 3, bRoot, bMid, bTip),
        12,
      ),
    );

    if (cfg.hasWingTipOrnaments) {
      // Faceted golden/prism ornaments anchored at outer wing wrist & wingtip
      goldAccents.push(
        buildFacetedGem(0.024, 0.036, 0.020, wrist.clone().add(new THREE.Vector3(side * 0.012, 0.018, 0.018)), wingSpanWeights(2 / 3, bRoot, bMid, bTip)),
      );
      crystalParts.push(
        buildFacetedGem(0.022, 0.044, 0.018, wrist.clone().lerp(tip0, 0.94), wingSpanWeights(0.94, bRoot, bMid, bTip), 0, side * -0.55),
      );
    }

    const fingerSpecs: Array<{ tip: THREE.Vector3; uTip: number }> = [
      { tip: tip0, uTip: 1.0 },
      { tip: tip1, uTip: 2 / 3 },
      { tip: tip2, uTip: 1 / 3 },
    ];
    for (const { tip, uTip } of fingerSpecs) {
      const tuckedTip = wrist.clone().lerp(tip, 0.90);
      const midPt = wrist.clone().lerp(tuckedTip, 0.5).add(new THREE.Vector3(0, 0.014, 0.008));
      sparParts.push(
        buildLoftedMesh(
          [
            { center: wrist, rx: sparThick * 0.60, ry: sparThick * 0.60, weights: wingSpanWeights(2 / 3, bRoot, bMid, bTip) },
            { center: midPt, rx: sparThick * 0.44, ry: sparThick * 0.44, weights: wingSpanWeights((2 / 3 + uTip) * 0.5, bRoot, bMid, bTip) },
            { center: tuckedTip, rx: 0.006, ry: 0.006, weights: wingSpanWeights(uTip, bRoot, bMid, bTip) },
          ],
          { radialSegments: 12 },
        ),
      );
    }

    membraneParts.push(
      buildVolumetricWingMembrane({
        side,
        shoulderPos: shoulder,
        elbowPos: elbow,
        wristPos: wrist,
        fingerTips: [tip0, tip1, tip2],
        trailingInnerPos: trailingInner,
        thickness: 0.022,
        boneRootIndex: bRoot,
        boneMidIndex: bMid,
        boneTipIndex: bTip,
      }),
    );
  }

  // =========================================================================
  // 9. MILESTONE HALOS (Lv 11 Solar Halo + Stars, Lv 15 Dual Prism Halo)
  // =========================================================================
  if (cfg.haloCount >= 1) {
    // Positioned cleanly behind Spine_02 shoulders so head/face silhouette stays 100% clear!
    const haloCenter = new THREE.Vector3(0, headCenter.y - 0.16 * hyScale, headCenter.z - (cfg.haloCount === 2 ? 0.58 : 0.46));
    const haloWeights = [{ boneIndex: byName.Spine_02, weight: 0.78 }, { boneIndex: byName.Spine_01, weight: 0.22 }];
    const outerR = cfg.haloCount === 2 ? 0.82 : 0.46;
    goldAccents.push(
      buildSkinnedRingArc(outerR, 0.022, haloCenter, 0, Math.PI * 2, 42, 0.12, haloWeights, false),
    );
    // Orbiting 4-point solar stars on Halo 1
    const starAngles = [Math.PI * 0.18, Math.PI * 0.50, Math.PI * 0.82, Math.PI * 1.18, Math.PI * 1.82];
    for (const ang of starAngles) {
      const sPt = haloCenter.clone().add(new THREE.Vector3(Math.cos(ang) * outerR, Math.sin(ang) * outerR * Math.cos(0.12), Math.sin(ang) * outerR * Math.sin(0.12)));
      goldAccents.push(buildFacetedGem(0.036, 0.052, 0.024, sPt, haloWeights));
    }
    if (cfg.haloCount === 2) {
      // Second concentric Prism Crystal Halo for Ultimate Lv. 15
      const innerR = 0.58;
      crystalParts.push(
        buildSkinnedRingArc(innerR, 0.016, haloCenter.clone().add(new THREE.Vector3(0, 0, -0.02)), 0, Math.PI * 2, 36, 0.12, haloWeights, false),
      );
      for (const ang of [0, Math.PI * 0.35, Math.PI * 0.65, Math.PI, Math.PI * 1.35, Math.PI * 1.65]) {
        const cPt = haloCenter.clone().add(new THREE.Vector3(Math.cos(ang) * innerR, Math.sin(ang) * innerR * Math.cos(0.12), -0.02 + Math.sin(ang) * innerR * Math.sin(0.12)));
        crystalParts.push(buildFacetedGem(0.028, 0.044, 0.022, cPt, haloWeights));
      }
    }
  }

  // =========================================================================
  // 10. MULTI-TONGUE TAIL FLAME & LOW GROUND FLAME AURA RIBBONS
  // =========================================================================
  const fS = cfg.flameScale;
  const fBase = tailTipBase.clone().add(new THREE.Vector3(-0.008, -0.012, 0.004));
  const flameOuterCalyx = buildLoftedMesh(
    [
      { center: fBase.clone(), rx: 0.044 * rS, ry: 0.044 * rS, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.022, 0.032 * fS, -0.004)), rx: 0.064 * fS * 0.86, ry: 0.062 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.038, 0.076 * fS, -0.010)), rx: 0.068 * fS * 0.86, ry: 0.064 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.052, 0.138 * fS, -0.018)), rx: 0.046 * fS * 0.86, ry: 0.044 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.062, 0.212 * fS, -0.020)), rx: 0.026 * fS * 0.86, ry: 0.024 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.054, 0.282 * fS, -0.012)), rx: 0.011, ry: 0.010, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.040, 0.326 * fS, -0.004)), rx: 0.002, ry: 0.002, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 24 },
  );

  const outerFlameParts: THREE.BufferGeometry[] = [flameOuterCalyx];
  for (let lIdx = 0; lIdx < cfg.flameLicks; lIdx++) {
    const ang = (lIdx / cfg.flameLicks) * Math.PI * 2;
    const rad = 0.034 * fS * 0.85;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    const h = (0.19 + (lIdx % 2) * 0.06) * fS;
    outerFlameParts.push(
      buildConeHornOrClaw(
        [
          { center: fBase.clone().add(new THREE.Vector3(0.025 + ox * 0.7, 0.048 * fS, oz * 0.7)), rx: 0.028 * fS * 0.85, ry: 0.028 * fS * 0.85 },
          { center: fBase.clone().add(new THREE.Vector3(0.034 + ox * 1.25, 0.112 * fS, oz * 1.25)), rx: 0.021 * fS * 0.85, ry: 0.021 * fS * 0.85 },
          { center: fBase.clone().add(new THREE.Vector3(0.040 + ox * 0.95, 0.165 * fS + h * 0.25, oz * 0.95)), rx: 0.011 * fS * 0.85, ry: 0.011 * fS * 0.85 },
          { center: fBase.clone().add(new THREE.Vector3(0.036 + ox * 0.65, h + 0.065 * fS, oz * 0.65)), rx: 0.003, ry: 0.003 },
        ],
        [{ boneIndex: byName.Tail_Tip, weight: 1 }],
        14,
      ),
    );
  }

  // Ascending 3D swirling flame-aura ribbons (strictly above ground y >= 0.065 so bounds stay cleanly grounded!)
  if (cfg.auraLevel >= 2) {
    const baseR = 0.29 * rS + cfg.auraLevel * 0.022;
    const topR = baseR + 0.18;
    const yEnd = 0.42 * sY + cfg.auraLevel * 0.06;
    const auraWeights = [{ boneIndex: byName.Pelvis, weight: 0.75 }, { boneIndex: byName.Spine_01, weight: 0.25 }];
    for (const side of [-1, 1] as const) {
      const ribbonTarget = cfg.auraLevel >= 5 ? crystalParts : outerFlameParts;
      ribbonTarget.push(
        buildHelicalFlameRibbon(
          side,
          baseR,
          topR,
          0.070,
          yEnd,
          side * 1.15,
          1.45,
          0.013 + cfg.auraLevel * 0.002,
          auraWeights,
        ),
      );
      if (cfg.auraLevel >= 4) {
        outerFlameParts.push(
          buildHelicalFlameRibbon(
            side,
            baseR * 0.88,
            topR * 1.08,
            0.120,
            yEnd * 1.18,
            side * 1.75,
            1.35,
            0.012,
            auraWeights,
          ),
        );
      }
    }
  }

  const flameOuterGeo = mergeSkinnedGeometries(outerFlameParts);

  const flameCoreMain = buildLoftedMesh(
    [
      { center: fBase.clone().add(new THREE.Vector3(0.028, 0.056 * fS, -0.004)), rx: 0.036 * fS * 0.86, ry: 0.036 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.036, 0.112 * fS, -0.006)), rx: 0.042 * fS * 0.86, ry: 0.040 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.042, 0.175 * fS, -0.008)), rx: 0.028 * fS * 0.86, ry: 0.026 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.038, 0.242 * fS, -0.006)), rx: 0.014 * fS * 0.86, ry: 0.014 * fS * 0.86, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: fBase.clone().add(new THREE.Vector3(0.032, 0.292 * fS, -0.002)), rx: 0.003, ry: 0.003, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 20 },
  );
  const flameCoreGeo = mergeSkinnedGeometries([flameCoreMain]);

  // =========================================================================
  // 11. ASSEMBLE SKINNED MESHES & BIND SHARED 21-BONE SKELETON
  // =========================================================================
  const attachSkinned = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.bind(skeleton);
    mesh.updateMorphTargets();
    rootGroup.add(mesh);
    return mesh;
  };

  attachSkinned('Naga_Body_Scales', scaleBodyGeo, scaleBodyMat);
  attachSkinned('Naga_Belly_Jaw', bellyMergedGeo, bellyMat);
  attachSkinned('Naga_Eyes', eyeMergedGeo, eyeMat);
  attachSkinned('Naga_Eyelids_Blink', lashMergedGeo, lashMat);
  attachSkinned('Naga_Cheek_Blush', cheekMergedGeo, blushMat);
  attachSkinned('Naga_Horns_Claws', hornClawMergedGeo, hornClawMat);
  if (goldAccents.length > 0) {
    attachSkinned('Naga_Gold_Armor_Crests', mergeSkinnedGeometries(goldAccents), goldArmorMat);
  }
  if (crystalParts.length > 0) {
    attachSkinned('Naga_Prism_Crystals', mergeSkinnedGeometries(crystalParts), crystalMat);
  }
  if (chestGemParts.length > 0) {
    attachSkinned('Naga_Chest_Diamond', mergeSkinnedGeometries(chestGemParts), chestGemMat);
  }
  attachSkinned('Naga_Wing_Spars', mergeSkinnedGeometries(sparParts), wingSparMat);
  attachSkinned('Naga_Wing_Membrane', mergeSkinnedGeometries(membraneParts), wingMembraneMat);
  attachSkinned('Naga_Tail_Flame_Outer', flameOuterGeo, flameOuterMat);
  attachSkinned('Naga_Tail_Flame_Core', flameCoreGeo, flameCoreMat);

  // =========================================================================
  // 12. 10 SMOOTH CUBIC ANIMATION CLIPS (Consistent Across All 6 Stages)
  // =========================================================================
  const flapAmp = 0.36 + cfg.stageNum * 0.008;
  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      qTrack('Spine_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.022, 0, 0], [0.040, 0, 0], [0.022, 0, 0], [0, 0, 0]], true),
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.018, 0, 0], [-0.034, 0, 0], [-0.018, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.014, 0.03, 0.01], [-0.030, 0, 0], [-0.014, -0.03, -0.01], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8, 2.4], [[0, -0.06, 0.04], [0, -0.085, 0], [0, -0.10, -0.04], [0, -0.085, 0], [0, -0.06, 0.04]], true),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0.06, -0.04], [0, 0.085, 0], [0, 0.10, 0.04], [0, 0.085, 0], [0, 0.06, -0.04]], true),
      qTrack('Tail_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0, 0.12, 0], [0, 0, 0], [0, -0.12, 0], [0, 0, 0]], true),
      qTrack('Tail_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0, 0.16, 0], [0, 0, 0], [0, -0.16, 0], [0, 0, 0]], true),
      new THREE.NumberKeyframeTrack('Naga_Eyelids_Blink.morphTargetInfluences[Blink]', [0, 1.78, 1.9, 2.02, 2.4], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Blink', 0.45, [
      new THREE.NumberKeyframeTrack('Naga_Eyelids_Blink.morphTargetInfluences[Blink]', [0, 0.16, 0.34, 0.45], [0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.4, [
      qTrack('Neck', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.02, 0.12, 0], [0, 0, 0], [0.02, -0.12, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.05, 0.22, 0.06], [0, 0, 0], [-0.05, -0.22, -0.06], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Tail_Sway', 2.0, [
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0, 0.18, 0], [0, 0, 0], [0, -0.18, 0], [0, 0, 0]], true),
      qTrack('Tail_02', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0, 0.24, 0], [0, 0, 0], [0, -0.24, 0], [0, 0, 0]], true),
      qTrack('Tail_03', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.04, 0.28, 0], [0, 0, 0], [-0.04, -0.28, 0], [0, 0, 0]], true),
      qTrack('Tail_Tip', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.06, 0.20, 0], [0, 0, 0], [-0.06, -0.20, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      qTrack('Wing_Root_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0.05], [0, -0.14, -flapAmp], [0, 0.06, 0.22], [0, 0, 0.05]], true),
      qTrack('Wing_Mid_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, -0.08, -0.16], [0, 0.05, 0.18], [0, 0, 0]], true),
      qTrack('Wing_Tip_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, -0.12], [0, 0, 0.14], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.35, 0.85, 1.2], [[0, 0, -0.05], [0, 0.14, flapAmp], [0, -0.06, -0.22], [0, 0, -0.05]], true),
      qTrack('Wing_Mid_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0.08, 0.16], [0, -0.05, -0.18], [0, 0, 0]], true),
      qTrack('Wing_Tip_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, 0.12], [0, 0, -0.14], [0, 0, 0]], true),
      qTrack('Spine_02', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [-0.04, 0, 0], [0.025, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.0, [
      qTrack('Wing_Root_L', [0, 0.5, 1.0], [[0, 0, 0], [-0.10, -0.50, 0.14], [-0.10, -0.50, 0.14]], true),
      qTrack('Wing_Mid_L', [0, 0.5, 1.0], [[0, 0, 0], [0.06, -0.26, 0.18], [0.06, -0.26, 0.18]], true),
      qTrack('Wing_Root_R', [0, 0.5, 1.0], [[0, 0, 0], [-0.10, 0.50, -0.14], [-0.10, 0.50, -0.14]], true),
      qTrack('Wing_Mid_R', [0, 0.5, 1.0], [[0, 0, 0], [0.06, 0.26, -0.18], [0.06, 0.26, -0.18]], true),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.5, [
      posTrack('Pelvis', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.075, 0], [0, 0, 0], [0, 0.055, 0], [0, 0, 0]], pelvisPos),
      qTrack('Head', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [-0.10, 0.08, 0.06], [0, 0, 0], [-0.09, -0.08, -0.06], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0.10, 0, 0], [0.02, 0, 0], [0.08, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, -0.12, -0.34], [0, 0, 0.12], [0, -0.1, -0.28], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.12, 0.34], [0, 0, -0.12], [0, 0.1, 0.28], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.30, 0], [0, -0.30, 0], [0, 0.24, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.6, [
      qTrack('Neck', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.16, 0, 0], [0.05, 0, 0], [0.12, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6], [[0, 0, 0], [0.24, 0, 0], [0.03, 0, 0], [0.22, 0, 0], [0.03, 0, 0], [0.18, 0, 0], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0, 0.22, 0], [0, -0.22, 0], [0, 0.22, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Walk', 1.2, [
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.28, 0, 0], [0, 0, 0], [0.24, 0, 0], [0, 0, 0]], true),
      qTrack('Hind_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.24, 0, 0], [0, 0, 0], [0.20, 0, 0], [0, 0, 0]], true),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.24, 0, 0], [0, 0, 0], [-0.28, 0, 0], [0, 0, 0]], true),
      qTrack('Hind_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.20, 0, 0], [0, 0, 0], [-0.24, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.04, 0, 0], [0, 0, 0], [0.04, 0, 0], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.3, 0.9, 1.2], [[0, 0, 0], [0, 0.14, 0], [0, -0.14, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 1.8, [
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.14, 0, 0], [-0.07, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.20, 0, 0], [-0.10, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0.26, 0, 0], [0.14, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.18, -0.38], [0, -0.10, -0.22], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0.18, 0.38], [0, 0.10, 0.22], [0, 0, 0]], true),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerStageEntry(stageKey: EvolutionStageKey) {
  const cfg = EVOLUTION_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildNagaEvolutionStage(cfg);
    const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
    const res = await renderGlbShots(
      glbBuffer,
      [
        { filename: `${cfg.shotPrefix}-front.png`, azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: cfg.shotDistanceMul },
        { filename: `${cfg.shotPrefix}-three-quarter.png`, azimuthDeg: 34, elevationDeg: 14, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.02 },
        { filename: `${cfg.shotPrefix}-side.png`, azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: cfg.shotDistanceMul },
        { filename: `${cfg.shotPrefix}-back.png`, azimuthDeg: 148, elevationDeg: 16, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.02 },
        { filename: `${cfg.shotPrefix}-podium.png`, azimuthDeg: 32, elevationDeg: 15, background: 'podium', distanceMul: cfg.shotDistanceMul + 0.04 },
      ],
      {
        width: 960,
        height: 960,
        poseSheetShots: [
          { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: cfg.shotDistanceMul - 0.04 },
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.35, distanceMul: cfg.shotDistanceMul },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.85, distanceMul: cfg.shotDistanceMul - 0.06 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.35, distanceMul: cfg.shotDistanceMul - 0.04 },
        ],
      },
    );

    return {
      assets: [
        {
          glbFilename: cfg.glbFilename,
          posesSheetFilename: `${cfg.shotPrefix}-poses-sheet.png`,
          validationOptions: {
            requiredClips: [
              'Idle_Grounded',
              'Blink',
              'Head_Look',
              'Tail_Sway',
              'Wing_Flap_Grounded',
              'Wing_Fold',
              'Happy_Reaction',
              'Feeding_Reaction',
              'Walk',
              'Evolution_Flourish',
            ],
          },
          ...res,
        },
      ],
      manifest: {
        schemaVersion: 2,
        petId: 'pet_dragon_fire',
        stageKey: cfg.key,
        stageLevel: cfg.stageNum,
        levelRange: cfg.levelRange,
        stageName: cfg.stageName,
        revision: cfg.revisionId,
        displayName: cfg.displayName,
        upAxis: '+Y',
        forwardAxis: '+Z',
        unitScale: 1.0,
        groundOffset: 0.0,
        renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
        pipelineVersion: 'v3.2.0',
        model: cfg.glbFilename,
        animations: {
          idle: 'Idle_Grounded',
          blink: 'Blink',
          headLook: 'Head_Look',
          tail: 'Tail_Sway',
          flap: 'Wing_Flap_Grounded',
          fold: 'Wing_Fold',
          happy: 'Happy_Reaction',
          feeding: 'Feeding_Reaction',
          walk: 'Walk',
          evolution: 'Evolution_Flourish',
        },
        bounds: res.bounds,
      },
    };
  };
}
