# Naga Api 3D Character Authoring & Validation Pipeline (V3)

This pipeline replaces the R1/R2 disconnected UV-sphere Blender script with a reproducible **Node + Three.js r187 + Playwright WebGL2** character authoring, PBR texture baking, binary GLB 2.0 export, re-import rendering, and structural/render validation system.

## Architecture

1. **`tools/pet-asset-authoring/v3/organicMeshKit.ts`**
   - Seamless organic lofted meshes (`buildLoftedMesh`) with smooth normals and continuous cross-joint vertex skin weights (`attachSkinAttributes`).
   - Sculpted organic surfaces (`buildSculptedEllipsoid`) with parametric deformation.
   - Volumetric double-sided scalloped dragon wings (`buildVolumetricWingMembrane`) skinned smoothly across `Wing_Root_*`, `Wing_Mid_*`, and `Wing_Tip_*`.
   - Geometry merger (`mergeSkinnedGeometries`) preserving `skinIndex`, `skinWeight`, and morph target deltas.

2. **`tools/pet-asset-authoring/v3/pbrTextureBakery.ts`**
   - Generates 2D Canvas PBR textures (`map` in `SRGBColorSpace`, plus linear `normalMap`, `roughnessMap`, `aoMap`, `emissiveMap` with `flipY = false`) for dragon scales, belly scutes, wing membranes, horns/claws, and radial-fiber dragon eyes.

3. **`tools/pet-asset-authoring/v3/renderHarness.ts`**
   - Exports character rig + `AnimationClip[]` via `GLTFExporter` to binary GLB 2.0.
   - Re-imports the exact exported `.glb` bytes via `GLTFLoader` into a studio scene (`RoomEnvironment`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, 3-point warm-key/cool-fill/rim lighting, grounded radial contact shadow).
   - Captures Front, 3/4, Side, Back, Podium, and Pose Contact Sheet PNGs directly from the re-imported GLB.

4. **`tools/pet-asset-authoring/v3/validate_glb_v3.mjs`**
   - Validates GLB 2.0 header, chunk boundaries, `NaN`/`Infinity` absence across all accessors, required anatomy skeleton nodes, `JOINTS_0`/`WEIGHTS_0` normalization, multi-bone smooth skinning (`multiBoneRatio >= 8%`), non-zero morph displacement, animation clip channel targets, embedded PBR textures, upright bounding box, and PNG luminance/silhouette/clipping checks.

## Commands

Run the Phase B rig calibration test character:
```bash
node tools/pet-asset-authoring/v3/run_pipeline.mjs \
  tools/pet-asset-authoring/v3/author_pipeline_test.ts \
  assets/pet-visual-registry/_pipeline-test
```

Validate any revision directory:
```bash
node tools/pet-asset-authoring/v3/validate_glb_v3.mjs \
  assets/pet-visual-registry/pet_dragon_fire/revisions/<revision-id>
```
