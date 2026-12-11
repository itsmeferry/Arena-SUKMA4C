import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  buildVolumetricWingMembrane,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeBellyScuteTextures,
  bakeDragonEyeTextures,
  bakeDragonScaleTextures,
  bakeHornClawTextures,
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
  'Wing_Root_L',
  'Wing_Mid_L',
  'Wing_Tip_L',
  'Wing_Root_R',
  'Wing_Mid_R',
  'Wing_Tip_R',
  'Front_Leg_L',
  'Front_Leg_R',
  'Hind_Leg_L',
  'Hind_Leg_R',
] as const;

type BoneName = (typeof BONE_NAMES)[number];

// Shared wing landmark coordinates so skeleton pivots & mesh joints align 1:1
const WING_SHOULDER_X = 0.14;
const WING_SHOULDER_Y = 0.67;
const WING_SHOULDER_Z = 0.04;
const WING_ELBOW_X = 0.34;
const WING_ELBOW_Y = 0.80;
const WING_ELBOW_Z = -0.02;
const WING_WRIST_X = 0.54;
const WING_WRIST_Y = 0.92;
const WING_WRIST_Z = -0.06;

function buildDragonSkeleton() {
  // World coordinates of spine_02 = (0, 0.58, 0.14)
  const s2y = 0.58;
  const s2z = 0.14;
  const specs: Array<{ name: BoneName; parent: BoneName | null; pos: [number, number, number] }> = [
    { name: 'Root', parent: null, pos: [0, 0, 0] },
    { name: 'Pelvis', parent: 'Root', pos: [0, 0.36, -0.10] },
    { name: 'Spine_01', parent: 'Pelvis', pos: [0, 0.08, 0.14] },
    { name: 'Spine_02', parent: 'Spine_01', pos: [0, 0.14, 0.10] },
    { name: 'Neck', parent: 'Spine_02', pos: [0, 0.15, 0.08] },
    { name: 'Head', parent: 'Neck', pos: [0, 0.18, 0.07] },
    { name: 'Jaw', parent: 'Head', pos: [0, -0.09, 0.10] },
    { name: 'Tail_01', parent: 'Pelvis', pos: [0, -0.01, -0.17] },
    { name: 'Tail_02', parent: 'Tail_01', pos: [0, -0.02, -0.20] },
    { name: 'Tail_03', parent: 'Tail_02', pos: [0, 0.04, -0.19] },
    { name: 'Tail_Tip', parent: 'Tail_03', pos: [0, 0.09, -0.15] },
    // Exact local offsets from Spine_02 -> Shoulder -> Elbow -> Wrist
    { name: 'Wing_Root_L', parent: 'Spine_02', pos: [-WING_SHOULDER_X, WING_SHOULDER_Y - s2y, WING_SHOULDER_Z - s2z] },
    { name: 'Wing_Mid_L', parent: 'Wing_Root_L', pos: [-(WING_ELBOW_X - WING_SHOULDER_X), WING_ELBOW_Y - WING_SHOULDER_Y, WING_ELBOW_Z - WING_SHOULDER_Z] },
    { name: 'Wing_Tip_L', parent: 'Wing_Mid_L', pos: [-(WING_WRIST_X - WING_ELBOW_X), WING_WRIST_Y - WING_ELBOW_Y, WING_WRIST_Z - WING_ELBOW_Z] },
    { name: 'Wing_Root_R', parent: 'Spine_02', pos: [WING_SHOULDER_X, WING_SHOULDER_Y - s2y, WING_SHOULDER_Z - s2z] },
    { name: 'Wing_Mid_R', parent: 'Wing_Root_R', pos: [WING_ELBOW_X - WING_SHOULDER_X, WING_ELBOW_Y - WING_SHOULDER_Y, WING_ELBOW_Z - WING_SHOULDER_Z] },
    { name: 'Wing_Tip_R', parent: 'Wing_Mid_R', pos: [WING_WRIST_X - WING_ELBOW_X, WING_WRIST_Y - WING_ELBOW_Y, WING_WRIST_Z - WING_ELBOW_Z] },
    { name: 'Front_Leg_L', parent: 'Spine_01', pos: [-0.14, -0.11, 0.12] },
    { name: 'Front_Leg_R', parent: 'Spine_01', pos: [0.14, -0.11, 0.12] },
    { name: 'Hind_Leg_L', parent: 'Pelvis', pos: [-0.16, -0.03, -0.05] },
    { name: 'Hind_Leg_R', parent: 'Pelvis', pos: [0.16, -0.03, -0.05] },
  ];

  const map = new Map<BoneName, THREE.Bone>();
  const bones: THREE.Bone[] = [];
  const byName = {} as Record<BoneName, number>;
  specs.forEach((s, idx) => {
    const b = new THREE.Bone();
    b.name = s.name;
    b.position.set(...s.pos);
    map.set(s.name, b);
    bones.push(b);
    byName[s.name] = idx;
    if (s.parent) map.get(s.parent)!.add(b);
  });
  return { rootBone: bones[0], bones, byName };
}

function buildConeHornOrClaw(
  points: Array<{ center: THREE.Vector3; rx: number; ry: number }>,
  weights: BoneWeightSample[],
  radialSegments = 14,
): THREE.BufferGeometry {
  return buildLoftedMesh(
    points.map((pt) => ({
      center: pt.center,
      rx: pt.rx,
      ry: pt.ry,
      weights,
    })),
    { radialSegments, capStart: true, capEnd: true },
  );
}

function buildNagaApiBaseCharacter() {
  const { rootBone, bones, byName } = buildDragonSkeleton();

  // 1. Rich, refined crimson-scarlet PBR textures (fine scale grain, never bumpy bubble wrap)
  const scaleTex = bakeDragonScaleTextures(512, {
    tileCount: 48,
    normalStrength: 0.24,
    baseRgb: [182, 24, 20],
    highlightRgb: [232, 66, 22],
  });
  scaleTex.map.repeat.set(2, 2);
  scaleTex.normalMap?.repeat.set(2, 2);
  scaleTex.roughnessMap?.repeat.set(2, 2);
  scaleTex.aoMap?.repeat.set(2, 2);

  const bellyTex = bakeBellyScuteTextures(512);
  const wingTex = bakeWingMembraneTextures(512);
  const hornTex = bakeHornClawTextures(256);
  const eyeTex = bakeDragonEyeTextures(512);

  const scaleMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Scales_PBR',
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: scaleTex.roughnessMap,
    aoMap: scaleTex.aoMap,
    aoMapIntensity: 0.38,
    roughness: 0.88,
    metalness: 0.08,
  });

  const darkCrimsonMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Crest_Accent_PBR',
    color: '#991B1B',
    roughness: 0.34,
    metalness: 0.16,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Belly_Scutes_PBR',
    map: bellyTex.map,
    normalMap: bellyTex.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: bellyTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const hornMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Horn_Claw_PBR',
    map: hornTex.map,
    normalMap: hornTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: hornTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.18,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Eye_Iris_PBR',
    map: eyeTex.map,
    emissive: '#FFFFFF',
    emissiveMap: eyeTex.emissiveMap,
    emissiveIntensity: 0.55,
    roughness: 0.1,
    metalness: 0.04,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Eye_Lash_PBR',
    color: '#1A1412',
    roughness: 0.36,
    metalness: 0.05,
  });

  const cheekMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Cheek_Blush_PBR',
    color: '#FB7185',
    roughness: 0.58,
    metalness: 0.02,
  });

  const wingMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Wing_Membrane_PBR',
    map: wingTex.map,
    normalMap: wingTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: wingTex.roughnessMap,
    emissive: '#FF7824',
    emissiveMap: wingTex.emissiveMap,
    emissiveIntensity: 0.32,
    roughness: 0.9,
    metalness: 0.05,
  });

  const flameOuterMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Tail_Flame_Outer_PBR',
    color: '#EA580C',
    emissive: '#DC2626',
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.04,
  });

  const flameCoreMat = new THREE.MeshStandardMaterial({
    name: 'Naga_Tail_Flame_Core_PBR',
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.04,
  });

  // =========================================================================
  // 2. SEAMLESS ORGANIC BODY SPINE: Tail_Tip -> Tail -> Pelvis -> Torso -> Neck
  // =========================================================================
  const spineLoft = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0, 0.47, -0.80), rx: 0.045, ry: 0.045, forward: new THREE.Vector3(0, 0.55, 0.83), up: new THREE.Vector3(0, 1, -0.55), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.39, -0.70), rx: 0.072, ry: 0.072, forward: new THREE.Vector3(0, 0.40, 0.91), up: new THREE.Vector3(0, 1, -0.4), weights: [{ boneIndex: byName.Tail_03, weight: 0.45 }, { boneIndex: byName.Tail_Tip, weight: 0.55 }] },
      { center: new THREE.Vector3(0, 0.33, -0.53), rx: 0.105, ry: 0.100, forward: new THREE.Vector3(0, 0.16, 0.98), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_02, weight: 0.55 }, { boneIndex: byName.Tail_03, weight: 0.45 }] },
      { center: new THREE.Vector3(0, 0.33, -0.34), rx: 0.145, ry: 0.135, forward: new THREE.Vector3(0, 0.06, 1.0), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_01, weight: 0.65 }, { boneIndex: byName.Tail_02, weight: 0.35 }] },
      { center: new THREE.Vector3(0, 0.37, -0.15), rx: 0.215, ry: 0.195, forward: new THREE.Vector3(0, 0.18, 0.98), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Pelvis, weight: 0.72 }, { boneIndex: byName.Tail_01, weight: 0.28 }] },
      { center: new THREE.Vector3(0, 0.43, 0.02), rx: 0.240, ry: 0.215, forward: new THREE.Vector3(0, 0.34, 0.94), up: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Pelvis, weight: 0.32 }, { boneIndex: byName.Spine_01, weight: 0.68 }] },
      { center: new THREE.Vector3(0, 0.56, 0.13), rx: 0.215, ry: 0.205, forward: new THREE.Vector3(0, 0.72, 0.69), up: new THREE.Vector3(0, 0.7, -0.7), weights: [{ boneIndex: byName.Spine_01, weight: 0.3 }, { boneIndex: byName.Spine_02, weight: 0.7 }] },
      { center: new THREE.Vector3(0, 0.71, 0.18), rx: 0.152, ry: 0.152, forward: new THREE.Vector3(0, 0.88, 0.47), up: new THREE.Vector3(0, 0.47, -0.88), weights: [{ boneIndex: byName.Spine_02, weight: 0.35 }, { boneIndex: byName.Neck, weight: 0.65 }] },
      { center: new THREE.Vector3(0, 0.86, 0.21), rx: 0.135, ry: 0.135, forward: new THREE.Vector3(0, 0.94, 0.34), up: new THREE.Vector3(0, 0.34, -0.94), weights: [{ boneIndex: byName.Neck, weight: 0.5 }, { boneIndex: byName.Head, weight: 0.5 }] },
    ],
    { radialSegments: 28, uvRepeatU: 2, uvRepeatV: 3 },
  );

  // =========================================================================
  // 3. CUTE SCULPTED ROBLOX-DRAGON HEAD + ROUNDED BROAD MUZZLE
  // =========================================================================
  const headCenter = new THREE.Vector3(0, 0.985, 0.24);
  const headGeo = buildSculptedEllipsoid(
    0.295,
    0.255,
    0.265,
    42,
    30,
    (p, nx, ny, nz) => {
      // Adorable wide chibi cheeks
      if (ny < 0.08 && ny > -0.5) {
        p.x *= 1 + 0.15 * Math.exp(-Math.pow((ny + 0.18) / 0.25, 2));
      }
      // Broad, rounded, cute dragon muzzle extending cleanly forward (no pointy beak!)
      if (nz > 0.22) {
        const snoutT = Math.min(1, (nz - 0.22) / 0.78);
        const lowerMask = Math.exp(-Math.pow((ny + 0.19) / 0.44, 2));
        const broadTaper = 1 - Math.pow(snoutT, 1.8) * 0.14;
        p.z += Math.sin(snoutT * Math.PI * 0.5) * lowerMask * 0.145;
        p.x *= broadTaper;
        p.y -= snoutT * lowerMask * 0.015;
      }
      // Gentle friendly brow arches framing huge eyes
      const browL = Math.exp(-Math.pow((nx + 0.40) / 0.24, 2) - Math.pow((ny - 0.36) / 0.18, 2) - Math.pow((nz - 0.66) / 0.26, 2));
      const browR = Math.exp(-Math.pow((nx - 0.40) / 0.24, 2) - Math.pow((ny - 0.36) / 0.18, 2) - Math.pow((nz - 0.66) / 0.26, 2));
      p.y += (browL + browR) * 0.032;
      p.z += (browL + browR) * 0.022;

      // Subtle eye sockets
      const sockL = Math.exp(-Math.pow((nx + 0.42) / 0.24, 2) - Math.pow((ny - 0.10) / 0.25, 2) - Math.pow((nz - 0.68) / 0.24, 2));
      const sockR = Math.exp(-Math.pow((nx - 0.42) / 0.24, 2) - Math.pow((ny - 0.10) / 0.25, 2) - Math.pow((nz - 0.68) / 0.24, 2));
      p.z -= (sockL + sockR) * 0.032;

      // Soft rounded nostril bumps on upper snout bridge
      const nosL = Math.exp(-Math.pow((nx + 0.24) / 0.12, 2) - Math.pow((ny + 0.06) / 0.12, 2) - Math.pow((nz - 0.88) / 0.12, 2));
      const nosR = Math.exp(-Math.pow((nx - 0.24) / 0.12, 2) - Math.pow((ny + 0.06) / 0.12, 2) - Math.pow((nz - 0.88) / 0.12, 2));
      p.y += (nosL + nosR) * 0.016;

      p.add(headCenter);
    },
    (p) => {
      const neckBlend = p.y < 0.82 ? Math.min(0.45, (0.82 - p.y) * 2.4) : 0;
      return [
        { boneIndex: byName.Head, weight: 1 - neckBlend },
        { boneIndex: byName.Neck, weight: neckBlend },
      ];
    },
  );

  // Cute swept cheek/ear dragon fins
  const earFins = ([-1, 1] as const).map((side) =>
    buildConeHornOrClaw(
      [
        { center: new THREE.Vector3(side * 0.24, 0.99, 0.17), rx: 0.062, ry: 0.034 },
        { center: new THREE.Vector3(side * 0.36, 1.05, 0.09), rx: 0.044, ry: 0.022 },
        { center: new THREE.Vector3(side * 0.44, 1.11, 0.02), rx: 0.012, ry: 0.008 },
      ],
      [{ boneIndex: byName.Head, weight: 1 }],
      14,
    ),
  );

  // =========================================================================
  // 4. FOUR STURDY GROUNDED LEGS BLENDING SMOOTHLY INTO TORSO
  // =========================================================================
  const legDefs = [
    { side: -1, z: 0.13, xHip: -0.09, xFoot: -0.155, bone: byName.Front_Leg_L, parent: byName.Spine_01, isFront: true },
    { side: 1, z: 0.13, xHip: 0.09, xFoot: 0.155, bone: byName.Front_Leg_R, parent: byName.Spine_01, isFront: true },
    { side: -1, z: -0.13, xHip: -0.10, xFoot: -0.175, bone: byName.Hind_Leg_L, parent: byName.Pelvis, isFront: false },
    { side: 1, z: -0.13, xHip: 0.10, xFoot: 0.175, bone: byName.Hind_Leg_R, parent: byName.Pelvis, isFront: false },
  ];

  const legGeos = legDefs.map((l) =>
    buildLoftedMesh(
      [
        // Deep rounded haunch socket embedded seamlessly inside torso
        { center: new THREE.Vector3(l.xHip, 0.40, l.z), rx: 0.120, ry: 0.122, weights: [{ boneIndex: l.parent, weight: 0.76 }, { boneIndex: l.bone, weight: 0.24 }] },
        { center: new THREE.Vector3(l.xHip * 0.55 + l.xFoot * 0.45, 0.325, l.z + (l.isFront ? 0.008 : -0.004)), rx: 0.106, ry: 0.112, weights: [{ boneIndex: l.parent, weight: 0.48 }, { boneIndex: l.bone, weight: 0.52 }] },
        { center: new THREE.Vector3(l.xFoot * 0.92, 0.23, l.z + (l.isFront ? 0.016 : -0.008)), rx: 0.090, ry: 0.098, weights: [{ boneIndex: l.parent, weight: 0.18 }, { boneIndex: l.bone, weight: 0.82 }] },
        { center: new THREE.Vector3(l.xFoot, 0.10, l.z + 0.02), rx: 0.074, ry: 0.080, weights: [{ boneIndex: l.bone, weight: 1 }] },
        { center: new THREE.Vector3(l.xFoot, 0.046, l.z + 0.05), rx: 0.100, ry: 0.048, forward: new THREE.Vector3(0, -1, 0.18), weights: [{ boneIndex: l.bone, weight: 1 }] },
        { center: new THREE.Vector3(l.xFoot, 0.002, l.z + 0.055), rx: 0.090, ry: 0.02, forward: new THREE.Vector3(0, -1, 0), weights: [{ boneIndex: l.bone, weight: 1 }] },
      ],
      { radialSegments: 18, uvRepeatU: 1, uvRepeatV: 1 },
    ),
  );

  const scaleBodyGeo = mergeSkinnedGeometries([spineLoft, headGeo, ...earFins, ...legGeos]);

  // =========================================================================
  // 5. BELLY SCUTES & ARTICULATED FRIENDLY LOWER JAW (Zero Poke-Through!)
  // =========================================================================
  const bellyLoft = buildLoftedMesh(
    [
      // Pulled cleanly forward in +Z so torso never clips through bottom scute!
      { center: new THREE.Vector3(0, 0.265, 0.035), rx: 0.145, ry: 0.082, forward: new THREE.Vector3(0, 0.32, 0.95), weights: [{ boneIndex: byName.Pelvis, weight: 0.8 }, { boneIndex: byName.Spine_01, weight: 0.2 }] },
      { center: new THREE.Vector3(0, 0.38, 0.215), rx: 0.178, ry: 0.075, forward: new THREE.Vector3(0, 0.65, 0.76), weights: [{ boneIndex: byName.Pelvis, weight: 0.25 }, { boneIndex: byName.Spine_01, weight: 0.75 }] },
      { center: new THREE.Vector3(0, 0.54, 0.295), rx: 0.155, ry: 0.068, forward: new THREE.Vector3(0, 0.86, 0.51), weights: [{ boneIndex: byName.Spine_01, weight: 0.3 }, { boneIndex: byName.Spine_02, weight: 0.7 }] },
      { center: new THREE.Vector3(0, 0.70, 0.295), rx: 0.105, ry: 0.052, forward: new THREE.Vector3(0, 0.95, 0.3), weights: [{ boneIndex: byName.Spine_02, weight: 0.3 }, { boneIndex: byName.Neck, weight: 0.7 }] },
      { center: new THREE.Vector3(0, 0.86, 0.320), rx: 0.092, ry: 0.046, forward: new THREE.Vector3(0, 0.96, 0.28), weights: [{ boneIndex: byName.Neck, weight: 0.40 }, { boneIndex: byName.Head, weight: 0.60 }] },
    ],
    { radialSegments: 22, uvRepeatU: 1, uvRepeatV: 1.5 },
  );

  // Articulated Lower Jaw with friendly rounded smile
  const jawGeo = buildSculptedEllipsoid(
    0.165,
    0.058,
    0.160,
    24,
    16,
    (p, _nx, ny, nz) => {
      if (ny > 0.18) p.y *= 0.45;
      if (nz > 0.25) p.x *= 0.92;
      p.add(new THREE.Vector3(0, 0.855, 0.420));
    },
    () => [
      { boneIndex: byName.Jaw, weight: 0.84 },
      { boneIndex: byName.Head, weight: 0.16 },
    ],
  );

  // Soft warm muzzle pad under nose & cheek blush accents
  const upperMuzzleGeo = buildSculptedEllipsoid(
    0.185,
    0.058,
    0.138,
    24,
    16,
    (p, _nx, ny) => {
      if (ny < 0) p.y *= 0.6;
      p.add(new THREE.Vector3(0, 0.898, 0.455));
    },
    () => [{ boneIndex: byName.Head, weight: 1 }],
  );

  const bellyMergedGeo = mergeSkinnedGeometries([bellyLoft, jawGeo, upperMuzzleGeo]);

  // =========================================================================
  // 6. BIG BRIGHT GLOSSY ROBLOX EYES + SLEEK UPPER LASH ARCH + BLINK MORPH
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const cheekGeos: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const eyeCenter = new THREE.Vector3(side * 0.128, 1.000, 0.458);
    const eyeYaw = side * 0.18;
    const eyeSphere = buildSculptedEllipsoid(
      0.088,
      0.106,
      0.064,
      30,
      24,
      (p) => {
        const x = p.x * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
        const z = -p.x * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
        p.set(x, p.y, z).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const pos = eyeSphere.getAttribute('position') as THREE.BufferAttribute;
    const uv = eyeSphere.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i) - eyeCenter.x;
      const ly = pos.getY(i) - eyeCenter.y;
      const lz = pos.getZ(i) - eyeCenter.z;
      const rx = lx * Math.cos(-eyeYaw) + lz * Math.sin(-eyeYaw);
      const u = THREE.MathUtils.clamp(0.5 + (rx / 0.088) * 0.46, 0.02, 0.98);
      const v = THREE.MathUtils.clamp(0.5 - (ly / 0.106) * 0.46, 0.02, 0.98);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    eyeGeos.push(eyeSphere);

    // Crisp thin curved upper eyelash trim (strictly at ny >= 0.80 so full eye & catchlights sparkle wide open!)
    const eyelidGeo = buildSculptedEllipsoid(
      0.092,
      0.112,
      0.068,
      26,
      20,
      (p, nx, ny, nz) => {
        if (ny < 0.82 || nz < -0.08) {
          p.set(0, 0.082, -0.032);
        } else {
          // Thin sleek curved eyelash ribbon hugging upper rim of eye
          p.y = 0.088 + (p.y - 0.088) * 0.55 + Math.abs(nx) * 0.014;
          p.z += 0.004;
        }
        const x = p.x * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
        const z = -p.x * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
        p.set(x, p.y, z).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    // Blink target sweeps the upper lid down smoothly over the front of the sclera
    const lidPos = eyelidGeo.getAttribute('position') as THREE.BufferAttribute;
    const blinkLid = new Float32Array(lidPos.count * 3);
    for (let i = 0; i < lidPos.count; i++) {
      const vx = lidPos.getX(i);
      const vy = lidPos.getY(i);
      const vz = lidPos.getZ(i);
      const dy = vy - eyeCenter.y;
      if (dy > 0.080) {
        blinkLid[i * 3] = vx;
        blinkLid[i * 3 + 1] = eyeCenter.y - (dy - 0.075) * 2.4;
        blinkLid[i * 3 + 2] = vz + 0.016;
      } else {
        blinkLid[i * 3] = vx;
        blinkLid[i * 3 + 1] = vy;
        blinkLid[i * 3 + 2] = vz;
      }
    }
    const lidBlinkAttr = new THREE.BufferAttribute(blinkLid, 3);
    lidBlinkAttr.name = 'Blink';
    eyelidGeo.morphAttributes.position = [lidBlinkAttr];

    // Sculpted nostrils recessed gently into snout front
    const nostrilGeo = buildSculptedEllipsoid(
      0.018,
      0.014,
      0.013,
      12,
      10,
      (p) => p.add(new THREE.Vector3(side * 0.056, 0.970, 0.620)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    // Cute warm cheek blush pads
    const cheekGeo = buildSculptedEllipsoid(
      0.052,
      0.030,
      0.022,
      14,
      12,
      (p) => p.add(new THREE.Vector3(side * 0.210, 0.918, 0.478)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    lashGeos.push(eyelidGeo, nostrilGeo);
    cheekGeos.push(cheekGeo);
  }

  const eyeMergedGeo = mergeSkinnedGeometries(eyeGeos);
  const lashMergedGeo = mergeSkinnedGeometries(lashGeos);
  const cheekMergedGeo = mergeSkinnedGeometries(cheekGeos);

  // =========================================================================
  // 7. HORNS, CLAWS & FANGS (Warm Ivory-Gold PBR)
  // =========================================================================
  const hornParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    hornParts.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.135, 1.18, 0.20), rx: 0.052, ry: 0.052 },
          { center: new THREE.Vector3(side * 0.165, 1.26, 0.15), rx: 0.038, ry: 0.038 },
          { center: new THREE.Vector3(side * 0.195, 1.34, 0.09), rx: 0.023, ry: 0.023 },
          { center: new THREE.Vector3(side * 0.205, 1.40, 0.04), rx: 0.008, ry: 0.008 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        14,
      ),
    );

    // Tiny cute rounded smile fangs peeking at corners of upper lip
    hornParts.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(side * 0.095, 0.892, 0.545), rx: 0.015, ry: 0.014 },
          { center: new THREE.Vector3(side * 0.098, 0.864, 0.548), rx: 0.005, ry: 0.005 },
        ],
        [{ boneIndex: byName.Head, weight: 1 }],
        10,
      ),
    );
  }

  for (const l of legDefs) {
    for (const cOffset of [-0.044, 0, 0.044]) {
      const cx = l.xFoot + cOffset;
      const cz = l.z + 0.118;
      hornParts.push(
        buildConeHornOrClaw(
          [
            { center: new THREE.Vector3(cx, 0.036, cz - 0.01), rx: 0.021, ry: 0.020 },
            { center: new THREE.Vector3(cx, 0.024, cz + 0.035), rx: 0.013, ry: 0.012 },
            { center: new THREE.Vector3(cx, 0.012, cz + 0.062), rx: 0.005, ry: 0.005 },
          ],
          [{ boneIndex: l.bone, weight: 1 }],
          10,
        ),
      );
    }
  }
  const hornClawMergedGeo = mergeSkinnedGeometries(hornParts);

  // =========================================================================
  // 8. DORSAL CREST FINS + 3D ARTICULATED WING SPARS & MEMBRANES
  // =========================================================================
  const crestAndSpars: THREE.BufferGeometry[] = [];
  const dorsalFinSpecs: Array<{ pos: [number, number, number]; tip: [number, number, number]; r: number; bone: BoneName }> = [
    { pos: [0, 1.21, 0.24], tip: [0, 1.32, 0.16], r: 0.042, bone: 'Head' },
    { pos: [0, 1.10, 0.05], tip: [0, 1.19, -0.04], r: 0.038, bone: 'Head' },
    { pos: [0, 0.92, 0.05], tip: [0, 1.00, -0.05], r: 0.036, bone: 'Neck' },
    { pos: [0, 0.74, 0.02], tip: [0, 0.82, -0.08], r: 0.038, bone: 'Spine_02' },
    { pos: [0, 0.57, -0.04], tip: [0, 0.65, -0.14], r: 0.034, bone: 'Spine_01' },
    { pos: [0, 0.45, -0.22], tip: [0, 0.53, -0.30], r: 0.028, bone: 'Pelvis' },
    { pos: [0, 0.40, -0.40], tip: [0, 0.48, -0.47], r: 0.022, bone: 'Tail_01' },
  ];
  for (const fin of dorsalFinSpecs) {
    crestAndSpars.push(
      buildConeHornOrClaw(
        [
          { center: new THREE.Vector3(...fin.pos), rx: fin.r * 0.65, ry: fin.r },
          { center: new THREE.Vector3(...fin.tip), rx: 0.006, ry: 0.012 },
        ],
        [{ boneIndex: byName[fin.bone], weight: 1 }],
        12,
      ),
    );
  }

  const wingMembraneParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
    const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;

    const shoulder = new THREE.Vector3(side * WING_SHOULDER_X, WING_SHOULDER_Y, WING_SHOULDER_Z);
    const elbow = new THREE.Vector3(side * WING_ELBOW_X, WING_ELBOW_Y, WING_ELBOW_Z);
    const wrist = new THREE.Vector3(side * WING_WRIST_X, WING_WRIST_Y, WING_WRIST_Z);
    const tip0 = new THREE.Vector3(side * 0.80, 0.82, -0.11);
    const tip1 = new THREE.Vector3(side * 0.70, 0.57, -0.12);
    const tip2 = new THREE.Vector3(side * 0.46, 0.47, -0.09);
    const trailingInner = new THREE.Vector3(side * 0.16, 0.48, 0.0);

    crestAndSpars.push(
      buildLoftedMesh(
        [
          { center: shoulder, rx: 0.036, ry: 0.036, weights: [{ boneIndex: byName.Spine_02, weight: 0.25 }, { boneIndex: bRoot, weight: 0.75 }] },
          { center: elbow, rx: 0.028, ry: 0.028, weights: [{ boneIndex: bRoot, weight: 0.45 }, { boneIndex: bMid, weight: 0.55 }] },
          { center: wrist, rx: 0.024, ry: 0.024, weights: [{ boneIndex: bMid, weight: 0.45 }, { boneIndex: bTip, weight: 0.55 }] },
        ],
        { radialSegments: 12 },
      ),
    );

    crestAndSpars.push(
      buildConeHornOrClaw(
        [
          { center: wrist, rx: 0.017, ry: 0.017 },
          { center: wrist.clone().add(new THREE.Vector3(side * 0.02, 0.065, 0.025)), rx: 0.005, ry: 0.005 },
        ],
        [{ boneIndex: bTip, weight: 1 }],
        10,
      ),
    );

    for (const tip of [tip0, tip1, tip2]) {
      const midPt = wrist.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.018, 0.012));
      crestAndSpars.push(
        buildLoftedMesh(
          [
            { center: wrist, rx: 0.018, ry: 0.018, weights: [{ boneIndex: bMid, weight: 0.35 }, { boneIndex: bTip, weight: 0.65 }] },
            { center: midPt, rx: 0.012, ry: 0.012, weights: [{ boneIndex: bTip, weight: 1 }] },
            { center: tip, rx: 0.005, ry: 0.005, weights: [{ boneIndex: bTip, weight: 1 }] },
          ],
          { radialSegments: 10 },
        ),
      );
    }

    wingMembraneParts.push(
      buildVolumetricWingMembrane({
        side,
        shoulderPos: shoulder,
        elbowPos: elbow,
        wristPos: wrist,
        fingerTips: [tip0, tip1, tip2],
        trailingInnerPos: trailingInner,
        thickness: 0.024,
        boneRootIndex: bRoot,
        boneMidIndex: bMid,
        boneTipIndex: bTip,
      }),
    );
  }

  const crestSparsMergedGeo = mergeSkinnedGeometries(crestAndSpars);
  const wingMembraneMergedGeo = mergeSkinnedGeometries(wingMembraneParts);

  // =========================================================================
  // 9. TWO-TONE VOLUMETRIC TAIL FLAME (Crimson-Orange Outer + Golden Core)
  // =========================================================================
  const tailTipBase = new THREE.Vector3(0, 0.48, -0.83);
  const flameOuterMain = buildLoftedMesh(
    [
      { center: tailTipBase, rx: 0.040, ry: 0.040, forward: new THREE.Vector3(0, 0.85, -0.52), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.56, -0.89), rx: 0.092, ry: 0.088, forward: new THREE.Vector3(0, 0.92, -0.38), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.66, -0.91), rx: 0.072, ry: 0.068, forward: new THREE.Vector3(0, 0.98, -0.15), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.77, -0.90), rx: 0.028, ry: 0.026, forward: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.83, -0.89), rx: 0.005, ry: 0.005, forward: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 16 },
  );
  const flameSideL = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(-0.045, 0.53, -0.87), rx: 0.044, ry: 0.044 },
      { center: new THREE.Vector3(-0.088, 0.65, -0.90), rx: 0.018, ry: 0.018 },
      { center: new THREE.Vector3(-0.095, 0.73, -0.91), rx: 0.004, ry: 0.004 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    12,
  );
  const flameSideR = buildConeHornOrClaw(
    [
      { center: new THREE.Vector3(0.045, 0.53, -0.87), rx: 0.044, ry: 0.044 },
      { center: new THREE.Vector3(0.088, 0.65, -0.90), rx: 0.018, ry: 0.018 },
      { center: new THREE.Vector3(0.095, 0.73, -0.91), rx: 0.004, ry: 0.004 },
    ],
    [{ boneIndex: byName.Tail_Tip, weight: 1 }],
    12,
  );
  const flameOuterGeo = mergeSkinnedGeometries([flameOuterMain, flameSideL, flameSideR]);

  const flameCoreGeo = buildLoftedMesh(
    [
      { center: new THREE.Vector3(0, 0.51, -0.84), rx: 0.025, ry: 0.025, forward: new THREE.Vector3(0, 0.9, -0.4), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.57, -0.87), rx: 0.056, ry: 0.054, forward: new THREE.Vector3(0, 0.95, -0.25), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.68, -0.88), rx: 0.022, ry: 0.020, forward: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
      { center: new THREE.Vector3(0, 0.74, -0.88), rx: 0.004, ry: 0.004, forward: new THREE.Vector3(0, 1, 0), weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    ],
    { radialSegments: 14 },
  );

  // =========================================================================
  // 10. ASSEMBLE SKINNED CHARACTER & SKELETON
  // =========================================================================
  const skeleton = new THREE.Skeleton(bones);
  const mkSkinned = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, hasMorphs = false) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.bind(skeleton);
    if (hasMorphs) mesh.updateMorphTargets();
    return mesh;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'NagaApi_Base_R3';
  rootGroup.add(
    rootBone,
    mkSkinned('Naga_Body_Scales', scaleBodyGeo, scaleMat),
    mkSkinned('Naga_Belly_Scutes', bellyMergedGeo, bellyMat),
    mkSkinned('Naga_Eyes_Iris', eyeMergedGeo, eyeMat),
    mkSkinned('Naga_Eyelids_Blink', lashMergedGeo, lashMat, true),
    mkSkinned('Naga_Cheeks_Blush', cheekMergedGeo, cheekMat),
    mkSkinned('Naga_Horns_Claws', hornClawMergedGeo, hornMat),
    mkSkinned('Naga_Crest_WingSpars', crestSparsMergedGeo, darkCrimsonMat),
    mkSkinned('Naga_Wing_Membranes', wingMembraneMergedGeo, wingMat),
    mkSkinned('Naga_Tail_Flame_Outer', flameOuterGeo, flameOuterMat),
    mkSkinned('Naga_Tail_Flame_Core', flameCoreGeo, flameCoreMat),
  );

  rootGroup.updateMatrixWorld(true);
  skeleton.calculateInverses();

  // =========================================================================
  // 11. AUTHORED ANIMATION CLIPS (10 CLIPS)
  // =========================================================================
  const qTrack = (boneName: BoneName, times: number[], eulers: Array<[number, number, number]>) => {
    const vals: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of eulers) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
  };

  const posTrack = (boneName: BoneName, times: number[], offsets: Array<[number, number, number]>) => {
    const base = bones[byName[boneName]].position;
    const vals: number[] = [];
    for (const [dx, dy, dz] of offsets) {
      vals.push(base.x + dx, base.y + dy, base.z + dz);
    }
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, vals);
  };

  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      qTrack('Spine_01', [0, 1.2, 2.4], [[0, 0, 0], [0.025, 0, 0], [0, 0, 0]]),
      qTrack('Spine_02', [0, 1.2, 2.4], [[0, 0, 0], [-0.03, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [-0.03, 0.05, 0.02], [0.01, -0.04, -0.02], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 1.2, 2.4], [[0, -0.1, 0.06], [0, -0.14, -0.04], [0, -0.1, 0.06]]),
      qTrack('Wing_Root_R', [0, 1.2, 2.4], [[0, 0.1, -0.06], [0, 0.14, 0.04], [0, 0.1, -0.06]]),
      qTrack('Tail_01', [0, 0.6, 1.8, 2.4], [[0, 0, 0], [0, 0.12, 0], [0, -0.12, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.6, 1.8, 2.4], [[0, 0, 0], [0, 0.16, 0], [0, -0.16, 0], [0, 0, 0]]),
      new THREE.NumberKeyframeTrack('Naga_Eyelids_Blink.morphTargetInfluences[Blink]', [0, 1.75, 1.88, 2.02, 2.4], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Blink', 0.45, [
      new THREE.NumberKeyframeTrack('Naga_Eyelids_Blink.morphTargetInfluences[Blink]', [0, 0.18, 0.36, 0.45], [0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.4, [
      qTrack('Neck', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.02, 0.14, 0], [0, 0, 0], [0.02, -0.14, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.06, 0.24, 0.06], [0, 0, 0], [-0.06, -0.24, -0.06], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 2.0, [
      qTrack('Tail_01', [0, 0.5, 1.5, 2.0], [[0, 0, 0], [0, 0.18, 0], [0, -0.18, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.5, 1.5, 2.0], [[0, 0, 0], [0, 0.24, 0], [0, -0.24, 0], [0, 0, 0]]),
      qTrack('Tail_03', [0, 0.5, 1.5, 2.0], [[0, 0, 0], [0.04, 0.28, 0], [-0.04, -0.28, 0], [0, 0, 0]]),
      qTrack('Tail_Tip', [0, 0.5, 1.5, 2.0], [[0, 0, 0], [0.06, 0.22, 0], [-0.06, -0.22, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      qTrack('Wing_Root_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0.05], [0, -0.16, -0.44], [0, 0.08, 0.28], [0, 0, 0.05]]),
      qTrack('Wing_Mid_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, -0.08, -0.18], [0, 0.05, 0.2], [0, 0, 0]]),
      qTrack('Wing_Tip_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, -0.14], [0, 0, 0.16], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.35, 0.85, 1.2], [[0, 0, -0.05], [0, 0.16, 0.44], [0, -0.08, -0.28], [0, 0, -0.05]]),
      qTrack('Wing_Mid_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0.08, 0.18], [0, -0.05, -0.2], [0, 0, 0]]),
      qTrack('Wing_Tip_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, 0.14], [0, 0, -0.16], [0, 0, 0]]),
      qTrack('Spine_02', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [-0.05, 0, 0], [0.03, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.0, [
      // Fold wings cleanly BACKWARD along the torso (-Y on Left, +Y on Right)
      qTrack('Wing_Root_L', [0, 0.5, 1.0], [[0, 0, 0], [-0.12, -0.62, 0.18], [-0.12, -0.62, 0.18]]),
      qTrack('Wing_Mid_L', [0, 0.5, 1.0], [[0, 0, 0], [0.08, -0.35, 0.25], [0.08, -0.35, 0.25]]),
      qTrack('Wing_Root_R', [0, 0.5, 1.0], [[0, 0, 0], [-0.12, 0.62, -0.18], [-0.12, 0.62, -0.18]]),
      qTrack('Wing_Mid_R', [0, 0.5, 1.0], [[0, 0, 0], [0.08, 0.35, -0.25], [0.08, 0.35, -0.25]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.5, [
      posTrack('Pelvis', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.08, 0], [0, 0, 0], [0, 0.06, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [-0.12, 0.08, 0.06], [0, 0, 0], [-0.10, -0.08, -0.06], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0.28, 0, 0], [0.06, 0, 0], [0.24, 0, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, -0.12, -0.36], [0, 0, 0.14], [0, -0.1, -0.30], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.12, 0.36], [0, 0, -0.14], [0, 0.1, 0.30], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.35, 0.75, 1.15, 1.5], [[0, 0, 0], [0, 0.32, 0], [0, -0.32, 0], [0, 0.28, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.6, [
      qTrack('Neck', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.18, 0, 0], [0.06, 0, 0], [0.14, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6], [[0, 0, 0], [0.32, 0, 0], [0.04, 0, 0], [0.28, 0, 0], [0.04, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0, 0.24, 0], [0, -0.24, 0], [0, 0.24, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.2, [
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.32, 0, 0], [0, 0, 0], [0.28, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.28, 0, 0], [0, 0, 0], [0.24, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.28, 0, 0], [0, 0, 0], [-0.32, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.24, 0, 0], [0, 0, 0], [-0.28, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.05, 0, 0], [0, 0, 0], [0.05, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.3, 0.9, 1.2], [[0, 0, 0], [0, 0.16, 0], [0, -0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 1.8, [
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.14, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.22, 0, 0], [-0.12, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0.34, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.22, -0.42], [0, -0.12, -0.26], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0.22, 0.42], [0, 0.12, 0.26], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

window.__runPetAuthoring = async () => {
  const { rootGroup, clips } = buildNagaApiBaseCharacter();
  const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
  const res = await renderGlbShots(
    glbBuffer,
    [
      { filename: 'naga-api-base-front.png', azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: 2.48 },
      { filename: 'naga-api-base-three-quarter.png', azimuthDeg: 34, elevationDeg: 15, background: 'neutral', distanceMul: 2.52 },
      { filename: 'naga-api-base-side.png', azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: 2.50 },
      { filename: 'naga-api-base-back.png', azimuthDeg: 148, elevationDeg: 16, background: 'neutral', distanceMul: 2.52 },
      { filename: 'naga-api-base-podium.png', azimuthDeg: 32, elevationDeg: 16, background: 'podium', distanceMul: 2.54 },
    ],
    {
      width: 960,
      height: 960,
      poseSheetShots: [
        { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: 2.32 },
        { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 15, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.35, distanceMul: 2.42 },
        { filename: 'pose-fold', azimuthDeg: 40, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.85, distanceMul: 2.28 },
        { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.35, distanceMul: 2.32 },
      ],
    },
  );

  return {
    assets: [
      {
        glbFilename: 'naga-api-base-r3.glb',
        posesSheetFilename: 'naga-api-base-poses-sheet.png',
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
      stageName: 'Base Character (Phase C Visual Review)',
      revision: 'naga-api-base-r3',
      displayName: 'Naga Api Legendaris',
      upAxis: '+Y',
      forwardAxis: '+Z',
      unitScale: 1.0,
      groundOffset: 0.0,
      renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
      pipelineVersion: 'v3.0.0',
      model: 'naga-api-base-r3.glb',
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
