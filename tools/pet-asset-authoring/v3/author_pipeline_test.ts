import * as THREE from 'three';
import { buildLoftedMesh, buildSculptedEllipsoid, buildVolumetricWingMembrane, mergeSkinnedGeometries } from './organicMeshKit';
import { bakeDragonScaleTextures, bakeWingMembraneTextures } from './pbrTextureBakery';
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

function buildTestSkeleton(): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<BoneName, number>;
} {
  const specs: Array<{ name: BoneName; parent: BoneName | null; pos: [number, number, number] }> = [
    { name: 'Root', parent: null, pos: [0, 0, 0] },
    { name: 'Pelvis', parent: 'Root', pos: [0, 0.36, -0.05] },
    { name: 'Spine_01', parent: 'Pelvis', pos: [0, 0.12, 0.06] },
    { name: 'Spine_02', parent: 'Spine_01', pos: [0, 0.16, 0.05] },
    { name: 'Neck', parent: 'Spine_02', pos: [0, 0.15, 0.1] },
    { name: 'Head', parent: 'Neck', pos: [0, 0.16, 0.08] },
    { name: 'Jaw', parent: 'Head', pos: [0, -0.08, 0.12] },
    { name: 'Tail_01', parent: 'Pelvis', pos: [0, 0.02, -0.18] },
    { name: 'Tail_02', parent: 'Tail_01', pos: [0, -0.02, -0.22] },
    { name: 'Tail_03', parent: 'Tail_02', pos: [0, 0.02, -0.2] },
    { name: 'Tail_Tip', parent: 'Tail_03', pos: [0, 0.05, -0.18] },
    { name: 'Wing_Root_L', parent: 'Spine_02', pos: [-0.16, 0.08, -0.05] },
    { name: 'Wing_Mid_L', parent: 'Wing_Root_L', pos: [-0.28, 0.14, -0.04] },
    { name: 'Wing_Tip_L', parent: 'Wing_Mid_L', pos: [-0.28, -0.04, -0.04] },
    { name: 'Wing_Root_R', parent: 'Spine_02', pos: [0.16, 0.08, -0.05] },
    { name: 'Wing_Mid_R', parent: 'Wing_Root_R', pos: [0.28, 0.14, -0.04] },
    { name: 'Wing_Tip_R', parent: 'Wing_Mid_R', pos: [0.28, -0.04, -0.04] },
    { name: 'Front_Leg_L', parent: 'Spine_01', pos: [-0.15, -0.12, 0.14] },
    { name: 'Front_Leg_R', parent: 'Spine_01', pos: [0.15, -0.12, 0.14] },
    { name: 'Hind_Leg_L', parent: 'Pelvis', pos: [-0.17, -0.04, -0.1] },
    { name: 'Hind_Leg_R', parent: 'Pelvis', pos: [0.17, -0.04, -0.1] },
  ];

  const boneMap = new Map<BoneName, THREE.Bone>();
  const bones: THREE.Bone[] = [];
  const byName = {} as Record<BoneName, number>;

  specs.forEach((s, idx) => {
    const b = new THREE.Bone();
    b.name = s.name;
    b.position.set(...s.pos);
    boneMap.set(s.name, b);
    bones.push(b);
    byName[s.name] = idx;
    if (s.parent) boneMap.get(s.parent)!.add(b);
  });

  return { rootBone: bones[0], bones, byName };
}

function buildCalibrationTestAsset() {
  const { rootBone, bones, byName } = buildTestSkeleton();

  const scaleTex = bakeDragonScaleTextures(256);
  const wingTex = bakeWingMembraneTextures(256);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    roughnessMap: scaleTex.roughnessMap,
    roughness: 1,
    metalness: 0.08,
  });

  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTex.map,
    normalMap: wingTex.normalMap,
    roughnessMap: wingTex.roughnessMap,
    roughness: 1,
    metalness: 0.05,
  });

  // Seamless lofted torso + tail
  const spineGeo = buildLoftedMesh([
    { center: new THREE.Vector3(0, 0.34, -0.62), rx: 0.04, ry: 0.04, weights: [{ boneIndex: byName.Tail_Tip, weight: 1 }] },
    { center: new THREE.Vector3(0, 0.33, -0.45), rx: 0.08, ry: 0.08, weights: [{ boneIndex: byName.Tail_02, weight: 0.6 }, { boneIndex: byName.Tail_03, weight: 0.4 }] },
    { center: new THREE.Vector3(0, 0.36, -0.24), rx: 0.14, ry: 0.13, weights: [{ boneIndex: byName.Pelvis, weight: 0.45 }, { boneIndex: byName.Tail_01, weight: 0.55 }] },
    { center: new THREE.Vector3(0, 0.45, 0.02), rx: 0.24, ry: 0.22, weights: [{ boneIndex: byName.Pelvis, weight: 0.3 }, { boneIndex: byName.Spine_01, weight: 0.7 }] },
    { center: new THREE.Vector3(0, 0.63, 0.12), rx: 0.21, ry: 0.20, weights: [{ boneIndex: byName.Spine_01, weight: 0.35 }, { boneIndex: byName.Spine_02, weight: 0.65 }] },
    { center: new THREE.Vector3(0, 0.80, 0.19), rx: 0.14, ry: 0.14, weights: [{ boneIndex: byName.Spine_02, weight: 0.3 }, { boneIndex: byName.Neck, weight: 0.7 }] },
    { center: new THREE.Vector3(0, 0.94, 0.24), rx: 0.17, ry: 0.16, weights: [{ boneIndex: byName.Neck, weight: 0.35 }, { boneIndex: byName.Head, weight: 0.65 }] },
  ], { radialSegments: 20 });

  // Head with Blink morph target
  const headGeo = buildSculptedEllipsoid(0.24, 0.22, 0.23, 24, 18, (p) => {
    p.y += 0.96;
    p.z += 0.26;
  }, (p) => [
    { boneIndex: byName.Head, weight: p.y > 0.88 ? 0.85 : 0.6 },
    { boneIndex: byName.Neck, weight: p.y > 0.88 ? 0.15 : 0.4 },
  ]);

  const headPos = headGeo.getAttribute('position') as THREE.BufferAttribute;
  const blinkArr = new Float32Array(headPos.count * 3);
  for (let i = 0; i < headPos.count; i++) {
    const x = headPos.getX(i);
    const y = headPos.getY(i);
    const z = headPos.getZ(i);
    blinkArr[i * 3] = x;
    blinkArr[i * 3 + 1] = z > 0.36 && y > 0.96 ? y - 0.035 : y;
    blinkArr[i * 3 + 2] = z;
  }
  const blinkAttr = new THREE.BufferAttribute(blinkArr, 3);
  blinkAttr.name = 'Blink';
  headGeo.morphAttributes.position = [blinkAttr];

  const legGeos = [
    { x: -0.15, z: 0.16, bone: byName.Front_Leg_L, parentBone: byName.Spine_01 },
    { x: 0.15, z: 0.16, bone: byName.Front_Leg_R, parentBone: byName.Spine_01 },
    { x: -0.17, z: -0.12, bone: byName.Hind_Leg_L, parentBone: byName.Pelvis },
    { x: 0.17, z: -0.12, bone: byName.Hind_Leg_R, parentBone: byName.Pelvis },
  ].map((l) =>
    buildLoftedMesh([
      { center: new THREE.Vector3(l.x, 0.36, l.z), rx: 0.09, ry: 0.09, weights: [{ boneIndex: l.parentBone, weight: 0.55 }, { boneIndex: l.bone, weight: 0.45 }] },
      { center: new THREE.Vector3(l.x, 0.18, l.z + 0.01), rx: 0.075, ry: 0.075, weights: [{ boneIndex: l.bone, weight: 1 }] },
      { center: new THREE.Vector3(l.x, 0.02, l.z + 0.04), rx: 0.095, ry: 0.07, weights: [{ boneIndex: l.bone, weight: 1 }] },
    ], { radialSegments: 14 }),
  );

  const bodyMerged = mergeSkinnedGeometries([spineGeo, headGeo, ...legGeos]);

  const wingL = buildVolumetricWingMembrane({
    side: -1,
    shoulderPos: new THREE.Vector3(-0.16, 0.71, 0.08),
    elbowPos: new THREE.Vector3(-0.36, 0.85, 0.05),
    wristPos: new THREE.Vector3(-0.58, 0.94, 0.02),
    fingerTips: [
      new THREE.Vector3(-0.82, 0.82, -0.02),
      new THREE.Vector3(-0.70, 0.56, -0.04),
      new THREE.Vector3(-0.46, 0.48, -0.04),
    ],
    trailingInnerPos: new THREE.Vector3(-0.18, 0.50, 0.02),
    boneRootIndex: byName.Wing_Root_L,
    boneMidIndex: byName.Wing_Mid_L,
    boneTipIndex: byName.Wing_Tip_L,
  });

  const wingR = buildVolumetricWingMembrane({
    side: 1,
    shoulderPos: new THREE.Vector3(0.16, 0.71, 0.08),
    elbowPos: new THREE.Vector3(0.36, 0.85, 0.05),
    wristPos: new THREE.Vector3(0.58, 0.94, 0.02),
    fingerTips: [
      new THREE.Vector3(0.82, 0.82, -0.02),
      new THREE.Vector3(0.70, 0.56, -0.04),
      new THREE.Vector3(0.46, 0.48, -0.04),
    ],
    trailingInnerPos: new THREE.Vector3(0.18, 0.50, 0.02),
    boneRootIndex: byName.Wing_Root_R,
    boneMidIndex: byName.Wing_Mid_R,
    boneTipIndex: byName.Wing_Tip_R,
  });
  const wingsMerged = mergeSkinnedGeometries([wingL, wingR]);

  const skeleton = new THREE.Skeleton(bones);
  const bodyMesh = new THREE.SkinnedMesh(bodyMerged, bodyMat);
  bodyMesh.name = 'Calibration_Body';
  bodyMesh.bind(skeleton);
  bodyMesh.updateMorphTargets();

  const wingsMesh = new THREE.SkinnedMesh(wingsMerged, wingMat);
  wingsMesh.name = 'Calibration_Wings';
  wingsMesh.bind(skeleton);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Calibration_Rig_Test';
  rootGroup.add(rootBone, bodyMesh, wingsMesh);
  rootGroup.updateMatrixWorld(true);
  skeleton.calculateInverses();

  const quatTrack = (boneName: BoneName, times: number[], eulers: Array<[number, number, number]>) => {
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

  const clips = [
    new THREE.AnimationClip('Idle_Grounded', 2.0, [
      quatTrack('Spine_02', [0, 1.0, 2.0], [[0, 0, 0], [0.04, 0, 0], [0, 0, 0]]),
      quatTrack('Head', [0, 1.0, 2.0], [[0, 0, 0], [-0.04, 0.08, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      quatTrack('Wing_Root_L', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, -0.35], [0, 0, 0.25], [0, 0, 0]]),
      quatTrack('Wing_Root_R', [0, 0.35, 0.85, 1.2], [[0, 0, 0], [0, 0, 0.35], [0, 0, -0.25], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 1.6, [
      quatTrack('Tail_01', [0, 0.4, 1.2, 1.6], [[0, 0, 0], [0, 0.18, 0], [0, -0.18, 0], [0, 0, 0]]),
      quatTrack('Tail_02', [0, 0.4, 1.2, 1.6], [[0, 0, 0], [0, 0.24, 0], [0, -0.24, 0], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

window.__runPetAuthoring = async () => {
  const { rootGroup, clips } = buildCalibrationTestAsset();
  const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
  const res = await renderGlbShots(glbBuffer, [
    { filename: 'calibration-front.png', azimuthDeg: 0, elevationDeg: 10, background: 'neutral' },
    { filename: 'calibration-three-quarter.png', azimuthDeg: 34, elevationDeg: 14, background: 'neutral' },
    { filename: 'calibration-side.png', azimuthDeg: 90, elevationDeg: 8, background: 'neutral' },
  ], { width: 800, height: 800 });

  return {
    assets: [
      {
        glbFilename: 'calibration-rig-test.glb',
        ...res,
      },
    ],
    manifest: {
      schemaVersion: 2,
      purpose: 'phase-b-rig-calibration-test',
      upAxis: '+Y',
      forwardAxis: '+Z',
      model: 'calibration-rig-test.glb',
      bounds: res.bounds,
    },
  };
};
