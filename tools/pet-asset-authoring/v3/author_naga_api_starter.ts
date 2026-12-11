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
    color: '#EA580C',
    emissive: '#DC2626',
    emissiveIntensity: 0.62,
    roughness: 0.28,
    metalness: 0.02,
  });

  const flameCoreMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Starter_Flame_Core_PBR',
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.02,
  });

  // =========================================================================
  // 2. CHUBBY SEATED BABY TORSO + CURVED S-TAIL (Ultra-Smooth 36-seg Loft)
  // =========================================================================
  const spineLoft = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0.36, 0.34, -0.42), rx: 0.044, ry: 0.044, forward: new THREE.Vector3(-0.48, 0.46, 0.75), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.29, 0.26, -0.42), rx: 0.058, ry: 0.056, forward: new THREE.Vector3(-0.42, 0.32, 0.85), weights: [{ boneIndex: byName.Tail_03, weight: 0.35 }, { boneIndex: byName.Tail_Tip, weight: 0.65 }] },
      { center: new THREE.Vector3(0.20, 0.21, -0.40), rx: 0.076, ry: 0.074, forward: new THREE.Vector3(-0.34, 0.18, 0.92), weights: [{ boneIndex: byName.Tail_02, weight: 0.25 }, { boneIndex: byName.Tail_03, weight: 0.75 }] },
      { center: new THREE.Vector3(0.10, 0.18, -0.34), rx: 0.102, ry: 0.096, forward: new THREE.Vector3(-0.22, 0.08, 0.97), weights: [{ boneIndex: byName.Tail_02, weight: 0.65 }, { boneIndex: byName.Tail_03, weight: 0.35 }] },
      { center: new THREE.Vector3(0, 0.19, -0.23), rx: 0.138, ry: 0.128, forward: new THREE.Vector3(0, 0.04, 1.0), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_01, weight: 0.65 }, { boneIndex: byName.Tail_02, weight: 0.35 }] },
      { center: new THREE.Vector3(0, 0.24, -0.07), rx: 0.228, ry: 0.195, forward: new THREE.Vector3(0, 0.24, 0.97), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Pelvis, weight: 0.72 }, { boneIndex: byName.Tail_01, weight: 0.28 }] },
      { center: new THREE.Vector3(0, 0.33, 0.03), rx: 0.242, ry: 0.215, forward: new THREE.Vector3(0, 0.46, 0.89), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Pelvis, weight: 0.34 }, { boneIndex: byName.Spine_01, weight: 0.66 }] },
      { center: new THREE.Vector3(0, 0.46, 0.08), rx: 0.210, ry: 0.198, forward: new THREE.Vector3(0, 0.74, 0.67), up: new THREE.Vector3(0, 0.67, -0.74), weights: [{ boneIndex: byName.Spine_01, weight: 0.32 }, { boneIndex: byName.Spine_02, weight: 0.68 }] },
      { center: new THREE.Vector3(0, 0.58, 0.105), rx: 0.155, ry: 0.150, forward: new THREE.Vector3(0, 0.90, 0.43), up: new THREE.Vector3(0, 0.43, -0.90), weights: [{ boneIndex: byName.Spine_02, weight: 0.36 }, { boneIndex: byName.Neck, weight: 0.64 }] },
      { center: new THREE.Vector3(0, 0.69, 0.115), rx: 0.132, ry: 0.130, forward: new THREE.Vector3(0, 0.96, 0.28), up: new THREE.Vector3(0, 0.28, -0.96), weights: [{ boneIndex: byName.Neck, weight: 0.48 }, { boneIndex: byName.Head, weight: 0.52 }] },
    ],
    { radialSegments: 36, uvRepeatU: 2, uvRepeatV: 3 },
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

  // Swept-back, organic dragon ear/temple crests hugging cheeks smoothly (concept-matched)
  const earFins: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.135, 0.850, 0.065), rx: 0.052, ry: 0.026 },
          { center: new THREE.Vector3(side * 0.235, 0.885, 0.000), rx: 0.044, ry: 0.022 },
          { center: new THREE.Vector3(side * 0.305, 0.920, -0.075), rx: 0.028, ry: 0.015 },
          { center: new THREE.Vector3(side * 0.350, 0.958, -0.140), rx: 0.010, ry: 0.007 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        20,
      ),
    );
    earFins.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.145, 0.782, 0.072), rx: 0.042, ry: 0.021 },
          { center: new THREE.Vector3(side * 0.245, 0.798, 0.005), rx: 0.034, ry: 0.017 },
          { center: new THREE.Vector3(side * 0.310, 0.818, -0.055), rx: 0.021, ry: 0.012 },
          { center: new THREE.Vector3(side * 0.345, 0.834, -0.105), rx: 0.008, ry: 0.006 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        18,
      ),
    );
  }

  // =========================================================================
  // 4. CHUBBY GROUNDED BABY LEGS (Smooth Rounded Haunches + Zero Pinch!)
  // =========================================================================
  const legDefs = [
    { side: -1, zHip: 0.08, zFoot: 0.14, xHip: -0.055, xFoot: -0.118, yHip: 0.32, bone: byName.Front_Leg_L, parent: byName.Spine_01, isFront: true },
    { side: 1, zHip: 0.08, zFoot: 0.14, xHip: 0.055, xFoot: 0.118, yHip: 0.32, bone: byName.Front_Leg_R, parent: byName.Spine_01, isFront: true },
    { side: -1, zHip: -0.06, zFoot: -0.08, xHip: -0.065, xFoot: -0.162, yHip: 0.27, bone: byName.Hind_Leg_L, parent: byName.Pelvis, isFront: false },
    { side: 1, zHip: -0.06, zFoot: -0.08, xHip: 0.065, xFoot: 0.162, yHip: 0.27, bone: byName.Hind_Leg_R, parent: byName.Pelvis, isFront: false },
  ];

  const legGeos = legDefs.map((l) =>
    buildLoftedMesh(
      [
        { center: new THREE.Vector3(l.side * 0.055, l.yHip + 0.015, l.zHip), rx: l.isFront ? 0.080 : 0.092, ry: l.isFront ? 0.082 : 0.096, forward: new THREE.Vector3(l.side * 0.52, -0.84, 0.12), weights: [{ boneIndex: l.parent, weight: 0.90 }, { boneIndex: l.bone, weight: 0.10 }] },
        { center: new THREE.Vector3(l.xFoot * 0.65, l.yHip * 0.88, l.zHip * 0.65 + l.zFoot * 0.35), rx: l.isFront ? 0.084 : 0.098, ry: l.isFront ? 0.086 : 0.102, forward: new THREE.Vector3(l.side * 0.36, -0.92, 0.10), weights: [{ boneIndex: l.parent, weight: 0.62 }, { boneIndex: l.bone, weight: 0.38 }] },
        { center: new THREE.Vector3(l.xFoot * 0.92, l.yHip * 0.66, l.zHip * 0.3 + l.zFoot * 0.7), rx: l.isFront ? 0.082 : 0.098, ry: l.isFront ? 0.084 : 0.102, forward: new THREE.Vector3(l.side * 0.14, -0.98, 0.08), weights: [{ boneIndex: l.parent, weight: 0.30 }, { boneIndex: l.bone, weight: 0.70 }] },
        { center: new THREE.Vector3(l.xFoot, 0.128, l.zFoot + 0.008), rx: 0.076, ry: 0.080, forward: new THREE.Vector3(0, -1, 0.08), weights: [{ boneIndex: l.parent, weight: 0.12 }, { boneIndex: l.bone, weight: 0.88 }] },
        { center: new THREE.Vector3(l.xFoot, 0.056, l.zFoot + 0.025), rx: 0.080, ry: 0.066, forward: new THREE.Vector3(0, -0.94, 0.34), weights: [{ boneIndex: l.bone, weight: 1 }] },
        { center: new THREE.Vector3(l.xFoot, 0.026, l.zFoot + 0.042), rx: 0.092, ry: 0.042, forward: new THREE.Vector3(0, -1, 0.15), weights: [{ boneIndex: l.bone, weight: 1 }] },
        { center: new THREE.Vector3(l.xFoot, 0.002, l.zFoot + 0.045), rx: 0.082, ry: 0.018, forward: new THREE.Vector3(0, -1, 0), weights: [{ boneIndex: l.bone, weight: 1 }] },
      ],
      { radialSegments: 28, uvRepeatU: 1, uvRepeatV: 1 },
    ),
  );

  const scaleBodyGeo = mergeSkinnedGeometries([spineLoft, headGeo, ...earFins, ...legGeos]);

  // =========================================================================
  // 5. CREAMY APRICOT BELLY SCUTES & SMOOTH SMILING CHIN/JAW
  // =========================================================================
  const bellyLoft = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0, 0.175, 0.08), rx: 0.125, ry: 0.065, forward: new THREE.Vector3(0, 0.35, 0.94), weights: [{ boneIndex: byName.Pelvis, weight: 0.82 }, { boneIndex: byName.Spine_01, weight: 0.18 }] },
      { center: new THREE.Vector3(0, 0.275, 0.20), rx: 0.165, ry: 0.068, forward: new THREE.Vector3(0, 0.62, 0.78), weights: [{ boneIndex: byName.Pelvis, weight: 0.3 }, { boneIndex: byName.Spine_01, weight: 0.7 }] },
      { center: new THREE.Vector3(0, 0.415, 0.245), rx: 0.150, ry: 0.062, forward: new THREE.Vector3(0, 0.84, 0.54), weights: [{ boneIndex: byName.Spine_01, weight: 0.32 }, { boneIndex: byName.Spine_02, weight: 0.68 }] },
      { center: new THREE.Vector3(0, 0.555, 0.232), rx: 0.108, ry: 0.048, forward: new THREE.Vector3(0, 0.93, 0.36), weights: [{ boneIndex: byName.Spine_02, weight: 0.34 }, { boneIndex: byName.Neck, weight: 0.66 }] },
      { center: new THREE.Vector3(0, 0.665, 0.215), rx: 0.082, ry: 0.040, forward: new THREE.Vector3(0, 0.95, 0.30), weights: [{ boneIndex: byName.Neck, weight: 0.42 }, { boneIndex: byName.Head, weight: 0.58 }] },
    ],
    { radialSegments: 28, uvRepeatU: 1, uvRepeatV: 1.4 },
  );

  // Smooth tucked warm cream throat chin anchored continuously between Neck & Jaw (no floating lip patch)
  const jawGeo = buildSculptedEllipsoid(
    0.090,
    0.032,
    0.098,
    30,
    20,
    (p, _nx, ny, nz) => {
      if (ny > 0.10) p.y *= 0.40;
      if (nz > 0.20) p.x *= 0.84;
      p.add(new THREE.Vector3(0, 0.678, 0.242));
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
      // Gentle cheerful upward outer-corner roll, then outward yaw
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
      // Center iris smoothly in the visible outer eye socket + use glTF flipY=false vertical convention (v=0 top)
      const u = THREE.MathUtils.clamp(0.5 + ((rx / 0.098) - side * 0.16) * 0.45, 0.01, 0.99);
      const v = THREE.MathUtils.clamp(0.5 - ((ry - 0.020) / 0.112) * 0.50, 0.01, 0.99);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    eyeGeos.push(eyeSphere);

    // Smooth joyful arched upper eyelash curve hugging top arc of eye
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

    // Full Blink eyelid cap shrunk safely inside skull at rest (zero visible brow protrusion!), expands forward on Blink=1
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

    // Cute visible sculpted nostrils sitting flush on snout front surface
    const nostrilGeo = buildSculptedEllipsoid(
      0.011,
      0.009,
      0.011,
      14,
      10,
      (p) => p.add(new THREE.Vector3(side * 0.038, 0.802, 0.508)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    // Rosy warm baby cheek blush pads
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

  // Cheerful cat-dragon curved smile hugging exact snout contour (clearly visible in front & 3/4, flush in side!)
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
    // Chubby rounded golden-amber baby horns matching Starter Level 1-2 concept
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
    for (const cOffset of [-0.036, 0, 0.036]) {
      const cx = l.xFoot + cOffset;
      const cz = l.zFoot + 0.095;
      hornParts.push(
        buildConeHornOrClaw(
          [
            { center: new THREE.Vector3(cx, 0.030, cz - 0.006), rx: 0.018, ry: 0.017 },
            { center: new THREE.Vector3(cx, 0.020, cz + 0.020), rx: 0.012, ry: 0.011 },
            { center: new THREE.Vector3(cx, 0.011, cz + 0.036), rx: 0.006, ry: 0.006 },
          ],
          [{ boneIndex: l.bone, weight: 1 }],
          12,
        ),
      );
    }
  }
  const hornClawMergedGeo = mergeSkinnedGeometries(hornParts);

  // Softly rounded golden baby dorsal ridge crests (no sharp needles poking out behind skull)
  const goldenSpikes: Array<{ pos: [number, number, number]; tip: [number, number, number]; r: number; bone: BoneName }> = [
    { pos: [0, 1.032, 0.140], tip: [0, 1.075, 0.068], r: 0.030, bone: 'Head' },
    { pos: [0, 0.935, -0.035], tip: [0, 0.985, -0.095], r: 0.028, bone: 'Head' },
    { pos: [0, 0.775, -0.045], tip: [0, 0.825, -0.105], r: 0.026, bone: 'Neck' },
    { pos: [0, 0.595, -0.055], tip: [0, 0.650, -0.118], r: 0.028, bone: 'Spine_02' },
    { pos: [0, 0.445, -0.085], tip: [0, 0.502, -0.145], r: 0.025, bone: 'Spine_01' },
    { pos: [0, 0.340, -0.175], tip: [0, 0.395, -0.230], r: 0.022, bone: 'Pelvis' },
  ];
  for (const sp of goldenSpikes) {
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(...sp.pos), rx: sp.r * 0.65, ry: sp.r },
          { center: new THREE.Vector3(...sp.tip), rx: 0.011, ry: 0.014 },
        ],
        [{ boneIndex: byName[sp.bone], weight: 1 }],
        16,
      ),
    );
  }
  // Subtle forehead amber diamond crest plates tucked flush onto crown (no floating spheres on legs)

  // =========================================================================
  // 8. COMPACT 3D ARTICULATED STARTER WINGS (Ruby-Crimson + Golden Claw)
  // =========================================================================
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
          { center: shoulder, rx: 0.026, ry: 0.026, weights: [{ boneIndex: byName.Spine_02, weight: 0.25 }, { boneIndex: bRoot, weight: 0.75 }] },
          { center: elbow, rx: 0.021, ry: 0.021, weights: [{ boneIndex: bRoot, weight: 0.45 }, { boneIndex: bMid, weight: 0.55 }] },
          { center: wrist, rx: 0.018, ry: 0.018, weights: [{ boneIndex: bMid, weight: 0.45 }, { boneIndex: bTip, weight: 0.55 }] },
        ],
        { radialSegments: 14 },
      ),
    );

    // Cute wing-wrist claw spur (warm gold accent)
    goldAccents.push(
      buildConeHornOrClaw(
        [
          { center: wrist, rx: 0.016, ry: 0.016 },
          { center: wrist.clone().add(new THREE.Vector3(side * 0.015, 0.055, 0.018)), rx: 0.005, ry: 0.005 },
        ],
        [{ boneIndex: bTip, weight: 1 }],
        12,
      ),
    );

    for (const tip of [tip0, tip1, tip2]) {
      const tuckedTip = wrist.clone().lerp(tip, 0.88);
      const midPt = wrist.clone().lerp(tuckedTip, 0.5).add(new THREE.Vector3(0, 0.014, 0.008));
      sparParts.push(
        buildLoftedMesh(
          [
            { center: wrist, rx: 0.015, ry: 0.015, weights: [{ boneIndex: bMid, weight: 0.35 }, { boneIndex: bTip, weight: 0.65 }] },
            { center: midPt, rx: 0.011, ry: 0.011, weights: [{ boneIndex: bMid, weight: 0.18 }, { boneIndex: bTip, weight: 0.82 }] },
            { center: tuckedTip, rx: 0.006, ry: 0.006, weights: [{ boneIndex: bMid, weight: 0.18 }, { boneIndex: bTip, weight: 0.82 }] },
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
  // 9. VOLUMETRIC 3-TONGUE TAIL FLAME (Vibrant Amber-Crimson + Bright Core)
  // =========================================================================
  const tailTipBase = new THREE.Vector3(0.36, 0.34, -0.42);
  const flameOuterMain = buildLoftedMesh(
    [
      { center: tailTipBase, rx: 0.044, ry: 0.044, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.390, 0.382, -0.436), rx: 0.068, ry: 0.066, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.410, 0.435, -0.440), rx: 0.072, ry: 0.070, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.420, 0.495, -0.438), rx: 0.056, ry: 0.054, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.428, 0.555, -0.434), rx: 0.035, ry: 0.033, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.434, 0.608, -0.430), rx: 0.015, ry: 0.015, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.438, 0.648, -0.426), rx: 0.004, ry: 0.004, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 24 },
  );
  const flameSideL = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.375, 0.395, -0.432), rx: 0.030, ry: 0.030 },
      { center: new THREE.Vector3(0.352, 0.465, -0.440), rx: 0.020, ry: 0.020 },
      { center: new THREE.Vector3(0.335, 0.525, -0.442), rx: 0.006, ry: 0.006 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    16,
  );
  const flameSideR = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.425, 0.405, -0.434), rx: 0.030, ry: 0.030 },
      { center: new THREE.Vector3(0.456, 0.475, -0.436), rx: 0.020, ry: 0.020 },
      { center: new THREE.Vector3(0.480, 0.535, -0.434), rx: 0.006, ry: 0.006 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    16,
  );
  const flameOuterGeo = mergeSkinnedGeometries([flameOuterMain, flameSideL, flameSideR]);

  const flameCoreGeo = buildLoftedMesh(
    [
      { center: tailTipBase.clone().add(new THREE.Vector3(0.015, 0.02, -0.008)), rx: 0.026, ry: 0.026, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.402, 0.410, -0.436), rx: 0.048, ry: 0.046, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.416, 0.475, -0.438), rx: 0.042, ry: 0.040, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.425, 0.535, -0.434), rx: 0.022, ry: 0.020, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0.430, 0.585, -0.430), rx: 0.005, ry: 0.005, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 18 },
  );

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
