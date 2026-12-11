import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  buildVolumetricWingMembrane,
  mergeSkinnedGeometries,
} from './organicMeshKit';
import {
  bakeBellyScuteTextures,
  bakeDragonScaleTextures,
  bakeFlameTextures,
  bakeHornClawTextures,
  bakeStarterConceptEyeTextures,
  bakeWingMembraneTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

declare global {
  interface Window {
    __runPetAuthoring?: () => Promise<unknown>;
  }
}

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

// Compact Starter Level 1-2 wing landmarks (sleek, perky ruby-amber wings matching concept art)
const WING_SHOULDER_X = 0.145;
const WING_SHOULDER_Y = 0.505;
const WING_SHOULDER_Z = 0.025;
const WING_ELBOW_X = 0.34;
const WING_ELBOW_Y = 0.67;
const WING_ELBOW_Z = -0.07;
const WING_WRIST_X = 0.48;
const WING_WRIST_Y = 0.77;
const WING_WRIST_Z = -0.14;

function buildSkeletonHierarchy(): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<BoneName, number>;
} {
  const boneMap = new Map<BoneName, THREE.Bone>();
  const bones: THREE.Bone[] = [];
  const byName = {} as Record<BoneName, number>;

  BONE_NAMES.forEach((name, idx) => {
    const bone = new THREE.Bone();
    bone.name = name;
    boneMap.set(name, bone);
    bones.push(bone);
    byName[name] = idx;
  });

  const attach = (child: BoneName, parent: BoneName, x: number, y: number, z: number) => {
    const c = boneMap.get(child)!;
    const p = boneMap.get(parent)!;
    c.position.set(x, y, z);
    p.add(c);
  };

  attach('Pelvis', 'Root', 0, 0.25, -0.03);
  attach('Spine_01', 'Pelvis', 0, 0.14, 0.04);
  attach('Spine_02', 'Spine_01', 0, 0.13, 0.04);
  attach('Neck', 'Spine_02', 0, 0.11, 0.03);
  attach('Head', 'Neck', 0, 0.16, 0.04);
  attach('Jaw', 'Head', 0, -0.10, 0.16);

  attach('Tail_01', 'Pelvis', 0, -0.03, -0.14);
  attach('Tail_02', 'Tail_01', 0, 0.01, -0.16);
  attach('Tail_03', 'Tail_02', 0, 0.05, -0.15);
  attach('Tail_Tip', 'Tail_03', 0, 0.10, -0.11);

  attach('Front_Leg_L', 'Spine_01', -0.125, -0.10, 0.09);
  attach('Front_Leg_R', 'Spine_01', 0.125, -0.10, 0.09);
  attach('Hind_Leg_L', 'Pelvis', -0.165, -0.01, -0.07);
  attach('Hind_Leg_R', 'Pelvis', 0.165, -0.01, -0.07);

  attach('Wing_Root_L', 'Spine_02', -WING_SHOULDER_X, WING_SHOULDER_Y - 0.52, WING_SHOULDER_Z - 0.05);
  attach('Wing_Mid_L', 'Wing_Root_L', -(WING_ELBOW_X - WING_SHOULDER_X), WING_ELBOW_Y - WING_SHOULDER_Y, WING_ELBOW_Z - WING_SHOULDER_Z);
  attach('Wing_Tip_L', 'Wing_Mid_L', -(WING_WRIST_X - WING_ELBOW_X), WING_WRIST_Y - WING_ELBOW_Y, WING_WRIST_Z - WING_ELBOW_Z);

  attach('Wing_Root_R', 'Spine_02', WING_SHOULDER_X, WING_SHOULDER_Y - 0.52, WING_SHOULDER_Z - 0.05);
  attach('Wing_Mid_R', 'Wing_Root_R', WING_ELBOW_X - WING_SHOULDER_X, WING_ELBOW_Y - WING_SHOULDER_Y, WING_ELBOW_Z - WING_SHOULDER_Z);
  attach('Wing_Tip_R', 'Wing_Mid_R', WING_WRIST_X - WING_ELBOW_X, WING_WRIST_Y - WING_ELBOW_Y, WING_WRIST_Z - WING_ELBOW_Z);

  const rootBone = boneMap.get('Root')!;
  rootBone.updateMatrixWorld(true);
  return { rootBone, bones, byName };
}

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

function qTrack(nodeName: BoneName, times: number[], eulers: Array<[number, number, number]>, smooth = false) {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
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

function buildNagaApiStarterCharacter(): { rootGroup: THREE.Group; clips: THREE.AnimationClip[] } {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'Naga_Api_Starter_Root';

  const { rootBone, bones, byName } = buildSkeletonHierarchy();
  const skeleton = new THREE.Skeleton(bones);
  rootGroup.add(rootBone);

  // =========================================================================
  // 1. CONCEPT-MATCHED PBR MATERIALS (Silky Crimson-Coral + Gold Accents)
  // =========================================================================
  const scaleTex = bakeDragonScaleTextures(512, {
    tileCount: 112,
    normalStrength: 0.045,
    baseRgb: [174, 24, 18],
    highlightRgb: [228, 52, 26],
    roughnessRange: [0.58, 0.72],
    aoRange: [0.90, 1.0],
  });
  const bellyTex = bakeBellyScuteTextures(512);
  const wingTex = bakeWingMembraneTextures(512, {
    stops: ['#991B1B', '#DC2626', '#F97316', '#FACC15'],
    veinColor: 'rgba(254, 215, 170, 0.32)',
    emissiveColor: 'rgba(249, 115, 22, 0.36)',
  });
  const hornTex = bakeHornClawTextures(256);
  const eyeTex = bakeStarterConceptEyeTextures(512);
  const flameOuterTex = bakeFlameTextures(256, { variant: 'outer' });
  const flameCoreTex = bakeFlameTextures(256, { variant: 'core' });

  const scaleBodyMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Scale_PBR',
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(0.06, 0.06),
    roughnessMap: scaleTex.roughnessMap,
    aoMap: scaleTex.aoMap,
    aoMapIntensity: 0.22,
    roughness: 1.0,
    metalness: 0.02,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Belly_PBR',
    map: bellyTex.map,
    normalMap: bellyTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: bellyTex.roughnessMap,
    roughness: 0.48,
    metalness: 0.02,
  });

  const wingSparMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Wing_Spars_PBR',
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    color: '#DC2626',
    roughness: 0.58,
    metalness: 0.04,
  });

  const wingMembraneMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Wing_Membrane_PBR',
    map: wingTex.map,
    normalMap: wingTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: wingTex.roughnessMap,
    emissiveMap: wingTex.emissiveMap,
    emissive: '#FF7B24',
    emissiveIntensity: 0.28,
    roughness: 1.35,
    metalness: 0.01,
  });

  const hornClawMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Horns_Claws_PBR',
    map: hornTex.map,
    normalMap: hornTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: hornTex.roughnessMap,
    roughness: 0.28,
    metalness: 0.12,
  });

  const goldCrestMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Gold_Crests_PBR',
    color: '#FBBF24',
    emissive: '#D97706',
    emissiveIntensity: 0.14,
    roughness: 0.32,
    metalness: 0.14,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Eye_PBR',
    map: eyeTex.map,
    emissiveMap: eyeTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.35,
    roughness: 0.06,
    metalness: 0.04,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Lash_Smile_PBR',
    color: '#3B0D11',
    roughness: 0.36,
    metalness: 0.04,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Cheek_Blush_PBR',
    color: '#FF7A70',
    emissive: '#F43F5E',
    emissiveIntensity: 0.14,
    roughness: 0.45,
    metalness: 0.0,
  });

  const flameOuterMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Flame_Outer_PBR',
    map: flameOuterTex.map,
    emissiveMap: flameOuterTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.0,
  });

  const flameCoreMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Flame_Core_PBR',
    map: flameCoreTex.map,
    emissiveMap: flameCoreTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.96,
    roughness: 0.20,
    metalness: 0.0,
  });

  // =========================================================================
  // 2. CHUBBY SEATED BABY TORSO + SILKY S-TAIL (Continuous Spline Parallel Transport)
  // =========================================================================
  const spineWaypoints: Array<{ pos: THREE.Vector3; rx: number; ry: number; weights: Array<{ boneIndex: number; weight: number }> }> = [
    { pos: new THREE.Vector3(0.398, 0.362, -0.405), rx: 0.026, ry: 0.026, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    { pos: new THREE.Vector3(0.374, 0.332, -0.401), rx: 0.048, ry: 0.048, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    { pos: new THREE.Vector3(0.325, 0.268, -0.422), rx: 0.062, ry: 0.060, weights: [{ boneIndex: byName.Tail_03, weight: 0.35 }, { boneIndex: byName.Tail_Tip, weight: 0.65 }] },
    { pos: new THREE.Vector3(0.240, 0.215, -0.408), rx: 0.080, ry: 0.076, weights: [{ boneIndex: byName.Tail_02, weight: 0.35 }, { boneIndex: byName.Tail_03, weight: 0.65 }] },
    { pos: new THREE.Vector3(0.135, 0.184, -0.355), rx: 0.104, ry: 0.098, weights: [{ boneIndex: byName.Tail_01, weight: 0.35 }, { boneIndex: byName.Tail_02, weight: 0.65 }] },
    { pos: new THREE.Vector3(0.040, 0.186, -0.255), rx: 0.138, ry: 0.128, weights: [{ boneIndex: byName.Tail_01, weight: 0.72 }, { boneIndex: byName.Tail_02, weight: 0.28 }] },
    { pos: new THREE.Vector3(0.000, 0.218, -0.145), rx: 0.195, ry: 0.172, weights: [{ boneIndex: byName.Pelvis, weight: 0.68 }, { boneIndex: byName.Tail_01, weight: 0.32 }] },
    { pos: new THREE.Vector3(0.000, 0.265, -0.045), rx: 0.236, ry: 0.205, weights: [{ boneIndex: byName.Pelvis, weight: 0.65 }, { boneIndex: byName.Spine_01, weight: 0.35 }] },
    { pos: new THREE.Vector3(0.000, 0.355, 0.032), rx: 0.242, ry: 0.215, weights: [{ boneIndex: byName.Pelvis, weight: 0.28 }, { boneIndex: byName.Spine_01, weight: 0.72 }] },
    { pos: new THREE.Vector3(0.000, 0.465, 0.080), rx: 0.210, ry: 0.198, weights: [{ boneIndex: byName.Spine_01, weight: 0.34 }, { boneIndex: byName.Spine_02, weight: 0.66 }] },
    { pos: new THREE.Vector3(0.000, 0.565, 0.102), rx: 0.165, ry: 0.158, weights: [{ boneIndex: byName.Spine_02, weight: 0.44 }, { boneIndex: byName.Neck, weight: 0.56 }] },
    { pos: new THREE.Vector3(0.000, 0.648, 0.112), rx: 0.148, ry: 0.142, weights: [{ boneIndex: byName.Neck, weight: 0.62 }, { boneIndex: byName.Head, weight: 0.38 }] },
    { pos: new THREE.Vector3(0.000, 0.725, 0.120), rx: 0.130, ry: 0.126, weights: [{ boneIndex: byName.Neck, weight: 0.32 }, { boneIndex: byName.Head, weight: 0.68 }] },
  ];
  const spineLoft = buildLoftedMesh(
    spineWaypoints.map((w) => ({
      center: w.pos,
      rx: w.rx,
      ry: w.ry,
      weights: w.weights,
    })),
    { radialSegments: 40, uvRepeatU: 2, uvRepeatV: 3 },
  );

  // =========================================================================
  // 3. EXPRESSIVE ROUNDED CONCEPT DRAGON HEAD (Big Cute Proportions!)
  // =========================================================================
  const headCenter = new THREE.Vector3(0, 0.815, 0.135);
  const headGeo = buildSculptedEllipsoid(
    0.292,
    0.258,
    0.256,
    56,
    40,
    (p, nx, ny, nz) => {
      // Soft baby-dragon plump cheeks
      if (ny < 0.06 && ny > -0.58) {
        p.x *= 1 + 0.16 * Math.exp(-Math.pow((ny + 0.20) / 0.28, 2));
      }
      // Gently rounded dragon snout extending forward with cute tapering smile profile
      if (nz > 0.15) {
        const snoutT = Math.min(1, (nz - 0.15) / 0.85);
        const snoutMask = Math.exp(-Math.pow((ny + 0.16) / 0.44, 2));
        const taper = 1 - Math.pow(snoutT, 1.7) * 0.22;
        p.z += Math.sin(snoutT * Math.PI * 0.5) * snoutMask * 0.135;
        p.x *= taper;
        // Soft smile uplift at cheek corners
        const smileCorner = Math.exp(-Math.pow((Math.abs(nx) - 0.52) / 0.22, 2) - Math.pow((ny + 0.32) / 0.16, 2));
        p.y += smileCorner * 0.012;
      }
      // Subtle soft forehead brow curve (smooth silhouette!)
      const browL = Math.exp(-Math.pow((nx + 0.38) / 0.24, 2) - Math.pow((ny - 0.38) / 0.18, 2) - Math.pow((nz - 0.64) / 0.26, 2));
      const browR = Math.exp(-Math.pow((nx - 0.38) / 0.24, 2) - Math.pow((ny - 0.38) / 0.18, 2) - Math.pow((nz - 0.64) / 0.26, 2));
      p.y += (browL + browR) * 0.022;
      p.z += (browL + browR) * 0.016;

      p.add(headCenter);
    },
    (p) => {
      const neckBlend = p.y < 0.68 ? Math.min(0.45, (0.68 - p.y) * 2.5) : 0;
      return [
        { boneIndex: byName.Head, weight: 1 - neckBlend },
        { boneIndex: byName.Neck, weight: neckBlend },
      ];
    },
  );

  // Swept-back, sculpted rounder dragon ear/temple horns with seamless cheek roots
  const earFins: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.110, 0.842, 0.072), rx: 0.045, ry: 0.032 },
          { center: new THREE.Vector3(side * 0.182, 0.866, 0.036), rx: 0.038, ry: 0.026 },
          { center: new THREE.Vector3(side * 0.250, 0.892, -0.015), rx: 0.029, ry: 0.020 },
          { center: new THREE.Vector3(side * 0.310, 0.924, -0.076), rx: 0.018, ry: 0.013 },
          { center: new THREE.Vector3(side * 0.352, 0.956, -0.138), rx: 0.005, ry: 0.004 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        22,
      ),
    );
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.120, 0.778, 0.076), rx: 0.038, ry: 0.026 },
          { center: new THREE.Vector3(side * 0.192, 0.790, 0.038), rx: 0.031, ry: 0.021 },
          { center: new THREE.Vector3(side * 0.258, 0.804, -0.008), rx: 0.023, ry: 0.016 },
          { center: new THREE.Vector3(side * 0.312, 0.820, -0.056), rx: 0.014, ry: 0.010 },
          { center: new THREE.Vector3(side * 0.345, 0.834, -0.102), rx: 0.004, ry: 0.003 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        20,
      ),
    );
  }

  // Smoothly tapered wing scapula root that tucks inside wing arm (zero protruding collar edge)
  const wingShoulderCollars: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    wingShoulderCollars.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(side * 0.088, 0.478, 0.018), rx: 0.056, ry: 0.050, weights: [{ boneIndex: byName.Spine_02, weight: 0.76 }, { boneIndex: bRoot, weight: 0.24 }] },
          { center: new THREE.Vector3(side * 0.132, 0.496, 0.022), rx: 0.036, ry: 0.034, weights: [{ boneIndex: byName.Spine_02, weight: 0.45 }, { boneIndex: bRoot, weight: 0.55 }] },
          { center: new THREE.Vector3(side * 0.168, 0.518, 0.014), rx: 0.018, ry: 0.018, weights: [{ boneIndex: byName.Spine_02, weight: 0.20 }, { boneIndex: bRoot, weight: 0.80 }] },
        ],
        { radialSegments: 18 },
      ),
    );
  }

  // =========================================================================
  // 4. SEAMLESS BABY LEGS + CONTINUOUS ANKLE/PAW BLEND + 3 CHUBBY TOES
  // =========================================================================
  const legDefs = [
    { side: -1, zHip: 0.062, zFoot: 0.140, xHip: -0.035, xFoot: -0.122, yHip: 0.345, bone: byName.Front_Leg_L, parent: byName.Spine_01, isFront: true },
    { side: 1, zHip: 0.062, zFoot: 0.140, xHip: 0.035, xFoot: 0.122, yHip: 0.345, bone: byName.Front_Leg_R, parent: byName.Spine_01, isFront: true },
    { side: -1, zHip: -0.048, zFoot: -0.068, xHip: -0.042, xFoot: -0.158, yHip: 0.278, bone: byName.Hind_Leg_L, parent: byName.Pelvis, isFront: false },
    { side: 1, zHip: -0.048, zFoot: -0.068, xHip: 0.042, xFoot: 0.158, yHip: 0.278, bone: byName.Hind_Leg_R, parent: byName.Pelvis, isFront: false },
  ];

  const legGeos: THREE.BufferGeometry[] = [];
  const toeGeos: THREE.BufferGeometry[] = [];
  const toeAngles = [-0.22, 0, 0.22] as const;

  for (const l of legDefs) {
    // Seamless single-loft leg tapering gently from inside torso down through smooth ankle & paw
    legGeos.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(l.side * 0.028, l.yHip + 0.016, l.zHip), rx: l.isFront ? 0.070 : 0.088, ry: l.isFront ? 0.074 : 0.092, weights: [{ boneIndex: l.parent, weight: 0.94 }, { boneIndex: l.bone, weight: 0.06 }] },
          { center: new THREE.Vector3(l.xFoot * 0.52, l.yHip * 0.90, l.zHip * 0.72 + l.zFoot * 0.28), rx: l.isFront ? 0.078 : 0.098, ry: l.isFront ? 0.082 : 0.104, weights: [{ boneIndex: l.parent, weight: 0.70 }, { boneIndex: l.bone, weight: 0.30 }] },
          { center: new THREE.Vector3(l.xFoot * 0.80, l.yHip * 0.70, l.zHip * 0.36 + l.zFoot * 0.64), rx: l.isFront ? 0.076 : 0.094, ry: l.isFront ? 0.080 : 0.098, weights: [{ boneIndex: l.parent, weight: 0.38 }, { boneIndex: l.bone, weight: 0.62 }] },
          { center: new THREE.Vector3(l.xFoot * 0.96, 0.155, l.zFoot), rx: l.isFront ? 0.072 : 0.084, ry: l.isFront ? 0.076 : 0.086, weights: [{ boneIndex: l.parent, weight: 0.14 }, { boneIndex: l.bone, weight: 0.86 }] },
          { center: new THREE.Vector3(l.xFoot, 0.098, l.zFoot + 0.012), rx: 0.071, ry: 0.070, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.058, l.zFoot + 0.025), rx: 0.076, ry: 0.064, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.028, l.zFoot + 0.038), rx: 0.084, ry: 0.054, weights: [{ boneIndex: l.bone, weight: 1 }] },
          { center: new THREE.Vector3(l.xFoot, 0.005, l.zFoot + 0.036), rx: 0.074, ry: 0.034, weights: [{ boneIndex: l.bone, weight: 1 }] },
        ],
        { radialSegments: 30, uvRepeatU: 1, uvRepeatV: 1 },
      ),
    );

    // 3 plumper, closer sculpted toes emerging organically from the front paw pad
    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = ang === 0 ? 0.050 : 0.044;
      const basePos = new THREE.Vector3(l.xFoot + dx * 0.038, 0.026, l.zFoot + 0.036 + dz * 0.034);
      const midPos = basePos.clone().add(new THREE.Vector3(dx * (reach * 0.52), -0.003, dz * (reach * 0.52)));
      const tipPos = basePos.clone().add(new THREE.Vector3(dx * reach, -0.007, dz * reach));
      toeGeos.push(
        buildLoftedMesh(
          [
            { center: basePos, rx: 0.032, ry: 0.023, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: midPos, rx: 0.029, ry: 0.021, weights: [{ boneIndex: l.bone, weight: 1 }] },
            { center: tipPos, rx: 0.020, ry: 0.016, weights: [{ boneIndex: l.bone, weight: 1 }] },
          ],
          { radialSegments: 16, capStart: true, capEnd: true },
        ),
      );
    }
  }

  const scaleBodyGeo = mergeSkinnedGeometries([spineLoft, headGeo, ...earFins, ...wingShoulderCollars, ...legGeos, ...toeGeos]);

  // =========================================================================
  // 5. CREAMY APRICOT BELLY SCUTES & SMOOTH SMILING CHIN/JAW
  // =========================================================================
  const bellyLoft = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0, 0.162, 0.095), rx: 0.068, ry: 0.036, weights: [{ boneIndex: byName.Pelvis, weight: 0.90 }, { boneIndex: byName.Spine_01, weight: 0.10 }] },
      { center: new THREE.Vector3(0, 0.202, 0.148), rx: 0.128, ry: 0.058, weights: [{ boneIndex: byName.Pelvis, weight: 0.68 }, { boneIndex: byName.Spine_01, weight: 0.32 }] },
      { center: new THREE.Vector3(0, 0.285, 0.205), rx: 0.165, ry: 0.066, weights: [{ boneIndex: byName.Pelvis, weight: 0.28 }, { boneIndex: byName.Spine_01, weight: 0.72 }] },
      { center: new THREE.Vector3(0, 0.415, 0.245), rx: 0.148, ry: 0.060, weights: [{ boneIndex: byName.Spine_01, weight: 0.34 }, { boneIndex: byName.Spine_02, weight: 0.66 }] },
      { center: new THREE.Vector3(0, 0.535, 0.232), rx: 0.114, ry: 0.048, weights: [{ boneIndex: byName.Spine_02, weight: 0.36 }, { boneIndex: byName.Neck, weight: 0.64 }] },
      { center: new THREE.Vector3(0, 0.635, 0.218), rx: 0.095, ry: 0.038, weights: [{ boneIndex: byName.Neck, weight: 0.55 }, { boneIndex: byName.Head, weight: 0.45 }] },
      { center: new THREE.Vector3(0, 0.695, 0.204), rx: 0.072, ry: 0.022, weights: [{ boneIndex: byName.Neck, weight: 0.35 }, { boneIndex: byName.Head, weight: 0.65 }] },
    ],
    { radialSegments: 32, uvRepeatU: 1, uvRepeatV: 1.4 },
  );

  // Smooth tucked warm cream throat chin anchored continuously between Neck & Jaw
  const jawGeo = buildSculptedEllipsoid(
    0.094,
    0.034,
    0.100,
    30,
    20,
    (p, _nx, ny, nz) => {
      if (ny > 0.10) p.y *= 0.40;
      if (nz > 0.20) p.x *= 0.84;
      p.add(new THREE.Vector3(0, 0.678, 0.240));
    },
    () => [
      { boneIndex: byName.Jaw, weight: 0.38 },
      { boneIndex: byName.Head, weight: 0.32 },
      { boneIndex: byName.Neck, weight: 0.30 },
    ],
  );

  const bellyMergedGeo = mergeSkinnedGeometries([bellyLoft, jawGeo]);

  // =========================================================================
  // 6. BIG GLOSSY CONCEPT EYES + ORGANIC CURVED LASH RIM + SMILE + NOSTRILS
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const cheekGeos: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const eyeCenter = new THREE.Vector3(side * 0.112, 0.842, 0.365);
    const eyeYaw = side * 0.08;
    const eyeRoll = side * -0.03;
    const rotateEyeLocal = (p: THREE.Vector3) => {
      const xr = p.x * Math.cos(eyeRoll) - p.y * Math.sin(eyeRoll);
      const yr = p.x * Math.sin(eyeRoll) + p.y * Math.cos(eyeRoll);
      const xy = xr * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
      const zy = -xr * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
      return p.set(xy, yr, zy);
    };
    const eyeSphere = buildSculptedEllipsoid(
      0.098,
      0.112,
      0.070,
      40,
      30,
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
      const u = THREE.MathUtils.clamp(0.5 + ((rx / 0.098) - side * 0.16) * 0.45, 0.01, 0.99);
      const v = THREE.MathUtils.clamp(0.5 - ((ry - 0.020) / 0.112) * 0.50, 0.01, 0.99);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    eyeGeos.push(eyeSphere);

    const lashPoints: Array<[number, number]> = [];
    for (let k = 0; k <= 14; k++) {
      const ang = THREE.MathUtils.lerp(Math.PI * 0.14, Math.PI * 0.86, k / 14);
      lashPoints.push([-Math.cos(ang) * 0.095, Math.sin(ang) * 0.111]);
    }
    const topLashGeo = buildLoftedMesh(
      lashPoints.map(([lx, ly], idx) => {
        const u2 = Math.min(0.94, (lx * lx) / (0.099 * 0.099) + (ly * ly) / (0.113 * 0.113));
        const lz = 0.071 * Math.sqrt(Math.max(0.04, 1 - u2)) + 0.0025;
        const p = rotateEyeLocal(new THREE.Vector3(lx, ly, lz));
        const edgeFade = Math.sin((idx / (lashPoints.length - 1)) * Math.PI);
        const taper = 0.0018 + edgeFade * 0.0032;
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
      0.105,
      0.118,
      0.076,
      26,
      20,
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

    const nostrilGeo = buildSculptedEllipsoid(
      0.011,
      0.009,
      0.011,
      14,
      10,
      (p) => p.add(new THREE.Vector3(side * 0.038, 0.802, 0.508)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const cheekGeo = buildSculptedEllipsoid(
      0.044,
      0.022,
      0.016,
      16,
      12,
      (p) => p.add(new THREE.Vector3(side * 0.198, 0.744, 0.362)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    lashGeos.push(topLashGeo, eyelidGeo, nostrilGeo);
    cheekGeos.push(cheekGeo);
  }

  const smileCurve = buildLoftedMesh(
    [
      { center: new THREE.Vector3(-0.132, 0.758, 0.402), rx: 0.0022, ry: 0.0022, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(-0.092, 0.741, 0.452), rx: 0.0038, ry: 0.0038, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(-0.048, 0.731, 0.483), rx: 0.0046, ry: 0.0046, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(0.0, 0.727, 0.495), rx: 0.0048, ry: 0.0048, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(0.048, 0.731, 0.483), rx: 0.0046, ry: 0.0046, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(0.092, 0.741, 0.452), rx: 0.0038, ry: 0.0038, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: new THREE.Vector3(0.132, 0.758, 0.402), rx: 0.0022, ry: 0.0022, weights: [{ boneIndex: byName.Head, weight: 1 }] },
    ],
    { radialSegments: 10 },
  );
  lashGeos.push(smileCurve);

  const eyeMergedGeo = mergeSkinnedGeometries(eyeGeos);
  const lashMergedGeo = mergeSkinnedGeometries(lashGeos);
  const cheekMergedGeo = mergeSkinnedGeometries(cheekGeos);

  // =========================================================================
  // 7. HORNS, CLAWS & GOLDEN STARTER CREST/SCALE ACCENTS
  // =========================================================================
  const hornParts: THREE.BufferGeometry[] = [];
  const goldAccents: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.112, 0.998, 0.115), rx: 0.052, ry: 0.052 },
          { center: new THREE.Vector3(side * 0.136, 1.072, 0.075), rx: 0.040, ry: 0.040 },
          { center: new THREE.Vector3(side * 0.158, 1.132, 0.025), rx: 0.025, ry: 0.025 },
          { center: new THREE.Vector3(side * 0.166, 1.168, -0.015), rx: 0.011, ry: 0.011 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        20,
      ),
    );
  }

  for (const l of legDefs) {
    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = ang === 0 ? 0.050 : 0.044;
      const basePos = new THREE.Vector3(l.xFoot + dx * 0.038, 0.026, l.zFoot + 0.036 + dz * 0.034);
      const toeEnd = basePos.clone().add(new THREE.Vector3(dx * (reach * 0.80), -0.005, dz * (reach * 0.80)));
      hornParts.push(
        buildConeHornOrClaw(
          [
            { center: toeEnd.clone(), rx: 0.016, ry: 0.015 },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * 0.012, 0.001, dz * 0.012)), rx: 0.013, ry: 0.013 },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * 0.023, -0.004, dz * 0.023)), rx: 0.008, ry: 0.008 },
            { center: toeEnd.clone().add(new THREE.Vector3(dx * 0.031, -0.011, dz * 0.031)), rx: 0.003, ry: 0.003 },
          ],
          [{ boneIndex: l.bone, weight: 1 }],
          14,
        ),
      );
    }
  }
  const hornClawMergedGeo = mergeSkinnedGeometries(hornParts);

  // Clean, evenly spaced golden dorsal ridge crests seated squarely along back spine surface
  const goldenSpikes: Array<{ pos: [number, number, number]; tip: [number, number, number]; r: number; bone: BoneName }> = [
    { pos: [0, 1.032, 0.145], tip: [0, 1.080, 0.078], r: 0.028, bone: 'Head' },
    { pos: [0, 0.945, -0.065], tip: [0, 0.992, -0.142], r: 0.026, bone: 'Head' },
    { pos: [0, 0.695, -0.005], tip: [0, 0.742, -0.082], r: 0.026, bone: 'Neck' },
    { pos: [0, 0.545, -0.048], tip: [0, 0.598, -0.136], r: 0.028, bone: 'Spine_02' },
    { pos: [0, 0.412, -0.118], tip: [0, 0.460, -0.208], r: 0.026, bone: 'Spine_01' },
    { pos: [0.014, 0.295, -0.210], tip: [0.024, 0.348, -0.295], r: 0.023, bone: 'Pelvis' },
    { pos: [0.132, 0.250, -0.345], tip: [0.152, 0.310, -0.375], r: 0.018, bone: 'Tail_02' },
  ];
  for (const sp of goldenSpikes) {
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(...sp.pos), rx: sp.r * 0.65, ry: sp.r },
          { center: new THREE.Vector3(...sp.tip), rx: 0.010, ry: 0.013 },
        ],
        [{ boneIndex: byName[sp.bone], weight: 1 }],
        16,
      ),
    );
  }

  // =========================================================================
  // 8. COMPACT 3D ARTICULATED STARTER WINGS (Synced Membrane & Spar Skinning)
  // =========================================================================
  const wingSpanWeights = (u: number, bRoot: number, bMid: number, bTip: number) => {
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
  };

  const sparParts: THREE.BufferGeometry[] = [];
  const membraneParts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
    const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;

    const shoulder = new THREE.Vector3(side * WING_SHOULDER_X, WING_SHOULDER_Y, WING_SHOULDER_Z);
    const elbow = new THREE.Vector3(side * WING_ELBOW_X, WING_ELBOW_Y, WING_ELBOW_Z);
    const wrist = new THREE.Vector3(side * WING_WRIST_X, WING_WRIST_Y, WING_WRIST_Z);
    const tip0 = new THREE.Vector3(side * 0.65, 0.67, -0.20);
    const tip1 = new THREE.Vector3(side * 0.56, 0.45, -0.20);
    const tip2 = new THREE.Vector3(side * 0.36, 0.36, -0.14);
    const trailingInner = new THREE.Vector3(side * 0.14, 0.38, -0.04);

    sparParts.push(
      buildLoftedMesh(
        [
          { center: shoulder, rx: 0.025, ry: 0.025, weights: wingSpanWeights(0.0, bRoot, bMid, bTip) },
          { center: elbow, rx: 0.020, ry: 0.020, weights: wingSpanWeights(1 / 3, bRoot, bMid, bTip) },
          { center: wrist, rx: 0.017, ry: 0.017, weights: wingSpanWeights(2 / 3, bRoot, bMid, bTip) },
        ],
        { radialSegments: 14 },
      ),
    );

    // Cute wing-wrist claw spur matched to wrist membrane weights
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: wrist, rx: 0.015, ry: 0.015 },
          { center: wrist.clone().add(new THREE.Vector3(side * 0.014, 0.052, 0.016)), rx: 0.005, ry: 0.005 },
        ],
        wingSpanWeights(2 / 3, bRoot, bMid, bTip),
        12,
      ),
    );

    const fingerSpecs: Array<{ tip: THREE.Vector3; uTip: number }> = [
      { tip: tip0, uTip: 1.0 },
      { tip: tip1, uTip: 2 / 3 },
      { tip: tip2, uTip: 1 / 3 },
    ];
    for (const { tip, uTip } of fingerSpecs) {
      const tuckedTip = wrist.clone().lerp(tip, 0.88);
      const midPt = wrist.clone().lerp(tuckedTip, 0.5).add(new THREE.Vector3(0, 0.012, 0.006));
      sparParts.push(
        buildLoftedMesh(
          [
            { center: wrist, rx: 0.014, ry: 0.014, weights: wingSpanWeights(2 / 3, bRoot, bMid, bTip) },
            { center: midPt, rx: 0.010, ry: 0.010, weights: wingSpanWeights((2 / 3 + uTip) * 0.5, bRoot, bMid, bTip) },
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
        thickness: 0.020,
        boneRootIndex: bRoot,
        boneMidIndex: bMid,
        boneTipIndex: bTip,
      }),
    );
  }

  const goldAccentMergedGeo = mergeSkinnedGeometries(goldAccents);
  const wingSparMergedGeo = mergeSkinnedGeometries(sparParts);
  const wingMembraneMergedGeo = mergeSkinnedGeometries(membraneParts);

  // =========================================================================
  // 9. SEAMLESS MULTI-LAYERED TAIL FLAME (Seamless Tail Join + Cohesive 360° Flame Gradient)
  // =========================================================================
  // Outer base calyx begins slightly inside crimson tail tip (rx 0.042 < tail 0.048) so ZERO seam/ring gap
  const flameOuterCalyx = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0.372, 0.328, -0.400), rx: 0.042, ry: 0.042, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.394, 0.356, -0.403), rx: 0.066, ry: 0.064, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.408, 0.402, -0.408), rx: 0.072, ry: 0.068, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.422, 0.464, -0.415), rx: 0.050, ry: 0.046, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.432, 0.540, -0.418), rx: 0.028, ry: 0.026, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.425, 0.614, -0.410), rx: 0.012, ry: 0.011, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.412, 0.662, -0.402), rx: 0.002, ry: 0.002, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 26 },
  );

  // 3 graceful swirling outer orange-red flame tongues framing the glowing center from all angles
  const flameLickL = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.374, 0.378, -0.388), rx: 0.032, ry: 0.032 },
      { center: new THREE.Vector3(0.348, 0.442, -0.378), rx: 0.024, ry: 0.024 },
      { center: new THREE.Vector3(0.346, 0.508, -0.386), rx: 0.014, ry: 0.014 },
      { center: new THREE.Vector3(0.362, 0.562, -0.394), rx: 0.003, ry: 0.003 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    16,
  );

  const flameLickR = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.440, 0.388, -0.412), rx: 0.032, ry: 0.032 },
      { center: new THREE.Vector3(0.474, 0.456, -0.408), rx: 0.023, ry: 0.023 },
      { center: new THREE.Vector3(0.480, 0.526, -0.400), rx: 0.013, ry: 0.013 },
      { center: new THREE.Vector3(0.466, 0.580, -0.394), rx: 0.003, ry: 0.003 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    16,
  );

  const flameLickBack = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.414, 0.396, -0.446), rx: 0.030, ry: 0.030 },
      { center: new THREE.Vector3(0.422, 0.468, -0.462), rx: 0.020, ry: 0.020 },
      { center: new THREE.Vector3(0.428, 0.538, -0.450), rx: 0.010, ry: 0.010 },
      { center: new THREE.Vector3(0.432, 0.592, -0.434), rx: 0.003, ry: 0.003 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    16,
  );

  const flameOuterGeo = mergeSkinnedGeometries([flameOuterCalyx, flameLickL, flameLickR, flameLickBack]);

  // Centered golden-yellow inner flame heart rising smoothly within swirling orange flame tongues
  const flameCoreMain = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0.406, 0.392, -0.402), rx: 0.040, ry: 0.038, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.414, 0.446, -0.404), rx: 0.046, ry: 0.044, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.418, 0.508, -0.406), rx: 0.032, ry: 0.030, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.415, 0.574, -0.404), rx: 0.016, ry: 0.015, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.408, 0.626, -0.400), rx: 0.003, ry: 0.003, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 22 },
  );

  const flameCoreGeo = mergeSkinnedGeometries([flameCoreMain]);

  // =========================================================================
  // 10. ASSEMBLE SKINNED MESHES & BIND SHARED 21-BONE SKELETON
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
  attachSkinned('Naga_Gold_Accents', goldAccentMergedGeo, goldCrestMat);
  attachSkinned('Naga_Wing_Spars', wingSparMergedGeo, wingSparMat);
  attachSkinned('Naga_Wing_Membrane', wingMembraneMergedGeo, wingMembraneMat);
  attachSkinned('Naga_Tail_Flame_Outer', flameOuterGeo, flameOuterMat);
  attachSkinned('Naga_Tail_Flame_Core', flameCoreGeo, flameCoreMat);

  // =========================================================================
  // 11. SILKY SMOOTH ANIMATIONS (10 Clips with Cubic-Smooth Curves)
  // =========================================================================
  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      qTrack('Spine_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.022, 0, 0], [0.042, 0, 0], [0.022, 0, 0], [0, 0, 0]], true),
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.018, 0, 0], [-0.036, 0, 0], [-0.018, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.015, 0.03, 0.01], [-0.032, 0, 0], [-0.015, -0.03, -0.01], [0, 0, 0]], true),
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
      qTrack('Wing_Root_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0.05], [0, -0.14, -0.40], [0, 0.06, 0.24], [0, 0, 0.05]], true),
      qTrack('Wing_Mid_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, -0.08, -0.16], [0, 0.05, 0.18], [0, 0, 0]], true),
      qTrack('Wing_Tip_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, -0.12], [0, 0, 0.14], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.35, 0.85, 1.2], [[0, 0, -0.05], [0, 0.14, 0.40], [0, -0.06, -0.24], [0, 0, -0.05]], true),
      qTrack('Wing_Mid_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0.08, 0.16], [0, -0.05, -0.18], [0, 0, 0]], true),
      qTrack('Wing_Tip_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, 0.12], [0, 0, -0.14], [0, 0, 0]], true),
      qTrack('Spine_02', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [-0.04, 0, 0], [0.025, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.0, [
      qTrack('Wing_Root_L', [0, 0.5, 1.0], [[0, 0, 0], [-0.10, -0.52, 0.15], [-0.10, -0.52, 0.15]], true),
      qTrack('Wing_Mid_L', [0, 0.5, 1.0], [[0, 0, 0], [0.06, -0.28, 0.20], [0.06, -0.28, 0.20]], true),
      qTrack('Wing_Root_R', [0, 0.5, 1.0], [[0, 0, 0], [-0.10, 0.52, -0.15], [-0.10, 0.52, -0.15]], true),
      qTrack('Wing_Mid_R', [0, 0.5, 1.0], [[0, 0, 0], [0.06, 0.28, -0.20], [0.06, 0.28, -0.20]], true),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.5, [
      posTrack('Pelvis', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.075, 0], [0, 0, 0], [0, 0.055, 0], [0, 0, 0]], [0, 0.25, -0.03]),
      qTrack('Head', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [-0.10, 0.08, 0.06], [0, 0, 0], [-0.09, -0.08, -0.06], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0.10, 0, 0], [0.02, 0, 0], [0.08, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, -0.12, -0.34], [0, 0, 0.12], [0, -0.1, -0.28], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.12, 0.34], [0, 0, -0.12], [0, 0.1, 0.28], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.30, 0], [0, -0.30, 0], [0, 0.24, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.6, [
      qTrack('Neck', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.16, 0, 0], [0.05, 0, 0], [0.12, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6], [[0, 0, 0], [0.25, 0, 0], [0.03, 0, 0], [0.22, 0, 0], [0.03, 0, 0], [0.18, 0, 0], [0, 0, 0]], true),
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
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.12, 0, 0], [-0.06, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.18, 0, 0], [-0.10, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0.26, 0, 0], [0.14, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.18, -0.36], [0, -0.10, -0.22], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0.18, 0.36], [0, 0.10, 0.22], [0, 0, 0]], true),
    ]),
  ];

  return { rootGroup, clips };
}

window.__runPetAuthoring = async () => {
  const { rootGroup, clips } = buildNagaApiStarterCharacter();
  const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
  const res = await renderGlbShots(
    glbBuffer,
    [
      { filename: 'naga-api-starter-front.png', azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: 2.48 },
      { filename: 'naga-api-starter-three-quarter.png', azimuthDeg: 34, elevationDeg: 14, background: 'neutral', distanceMul: 2.50 },
      { filename: 'naga-api-starter-side.png', azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: 2.48 },
      { filename: 'naga-api-starter-back.png', azimuthDeg: 148, elevationDeg: 16, background: 'neutral', distanceMul: 2.50 },
      { filename: 'naga-api-starter-podium.png', azimuthDeg: 32, elevationDeg: 15, background: 'podium', distanceMul: 2.52 },
    ],
    {
      width: 960,
      height: 960,
      poseSheetShots: [
        { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: 2.42 },
        { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.35, distanceMul: 2.48 },
        { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.85, distanceMul: 2.38 },
        { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.35, distanceMul: 2.42 },
      ],
    },
  );

  return {
    assets: [
      {
        glbFilename: 'naga-api-starter-lv1.glb',
        posesSheetFilename: 'naga-api-starter-poses-sheet.png',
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
      stageKey: 'starter',
      levelRange: [1, 2],
      stageName: 'Level 1-2 (Starter · Petualang Kecil)',
      revision: 'naga-api-starter-lv1-r4',
      displayName: 'Naga Api Legendaris (Starter Lv. 1-2)',
      upAxis: '+Y',
      forwardAxis: '+Z',
      unitScale: 1.0,
      groundOffset: 0.0,
      renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
      pipelineVersion: 'v3.1.0',
      model: 'naga-api-starter-lv1.glb',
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
