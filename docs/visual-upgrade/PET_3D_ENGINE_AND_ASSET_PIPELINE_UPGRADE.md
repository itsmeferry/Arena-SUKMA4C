# PintarVerse 3D Pet Engine and Asset Pipeline Upgrade

Status: architecture decision / implementation in progress. This document does not claim that the production pipeline is complete.

## 1. Diagnosis

The current app already uses Three.js `0.187.0` and a procedural Three.js builder. That is the current r187 release line as of December 2026; simply replacing the library version is not the primary fix.

The visual mismatch is an asset-authoring and character-pipeline problem:
- Pet meshes are mostly assembled from primitive RoundedBox, Sphere, Cone, Torus, and simple flat geometry.
- Evolution mostly adds small accessories to one base mesh.
- There is no authored per-pet rigged GLB asset set in the repository baseline.
- No per-stage model silhouette, skeleton, material/texture set, or authored animation package is driving the current dragon.
- The automated capture previously accepted images without verifying that the six stages were visually distinct.

## 2. Target rendering stack

Keep Three.js r187 as the current rendering foundation while upgrading the content pipeline around it.

- glTF 2.0 / GLB as the canonical runtime model format.
- Three.js GLTFLoader for model loading.
- KTX2Loader + Basis Universal for GPU texture compression where device support allows.
- Meshopt or Draco compression for geometry delivery; choose one per asset pipeline after testing.
- PBR materials with base-color, normal, roughness/metalness, and emissive maps where appropriate.
- Authored skeletons and AnimationMixer clips for idle, blink, wing flap, landing, celebration, and evolution flourish.
- Morph targets or stage-specific mesh variants for meaningful evolution silhouette changes.
- Explicit LOD0 / LOD1 / LOD2 variants, with mobile-friendly material and particle budgets.
- Procedural Three.js models remain fallback assets, not the visual source of truth for premium pets.

## 3. Per-pet asset contract

Each pet gets a stable asset directory under `public/assets/pets/<pet-id>/`:
- `manifest.json`: pet ID, revision, source artist/model revision, scale, pivot, forward axis, ground offset, material list, animation clips, LOD list, milestone map.
- `model.glb`: canonical rigged character.
- `textures/*.ktx2`: compressed PBR textures.
- `previews/`: renderer-captured stage previews, not concept art.
- `checksums.json`: SHA-256 for each shipped asset.

Every revision is immutable in `assets/pet-visual-registry/<pet-id>/revisions/<run>-<sha>/`. Never overwrite an approved revision.

## 4. Naga Api authored evolution

Use one recognizable species identity and a controlled evolution progression:
- Lv.1 Starter: compact baby dragon, rounded head, small soft wings, tiny crest, four visible paws.
- Lv.3 Youngling: larger head crest and slightly fuller wing membrane; body remains cute.
- Lv.5 Awakened: visibly broader torso, stronger legs, chest guard, shoulder crystals, longer horns.
- Lv.8 Ascendant: larger wing span with layered membranes, brighter scale accents, developed tail flame.
- Lv.11 Mythic: taller silhouette, expanded chest/shoulder armor, luminous wing veins, solar aura.
- Lv.15 Ultimate: clearly largest form, broad layered wings, ornate crown, premium armor, dual halo and controlled aura.

Growth must change body proportions, model scale, wings, armor silhouette, and animation—not only add a few tiny gems. Paws must stay grounded. Avoid a permanently flying pose.

## 5. Capture and visual regression

Every stage capture must:
1. Come from the production pet renderer and exact source commit.
2. Save six milestone images and a manifest.
3. Verify that consecutive milestone captures are not pixel-identical and meet a minimum changed-pixel threshold.
4. Fail CI rather than archive blank, duplicate, or near-identical captures.
5. Be reviewed on a physical Android device before visual approval.
6. Record owner approval separately from successful CI.

## 6. Performance and device profiles

- Low: LOD2, compressed textures, reduced particles, no expensive post-processing.
- Balanced: LOD1, moderate particle count, baked/soft contact shadow.
- High: LOD0, full PBR maps, richer particles and authored animation.
- Respect reduced-motion settings.
- Lazy-load only the equipped/visible pet and preload the next evolution stage when appropriate.
- Cache immutable geometry, materials, and decoded assets; dispose replaced GPU resources safely.
- Validate frame time, memory, thermal behavior, WebGL context loss/recovery, and Android renderer lifecycle.

## 7. Acceptance gates

A pet is not complete until:
- All six milestone renders are visually distinct and match the approved identity.
- The same GLB/manifest revision is used in RawatPet, avatar preview, podium, and snapshots.
- No unapproved visual drift exists between surfaces.
- CI capture and pixel-difference validation pass.
- Android device QA passes.
- Owner explicitly approves the final visual set.

## 8. Current status

Three.js r187 is already present. The owner rejected the procedural Naga Api result, including the uniform growth approach. It is not the approved visual target and remains a temporary fallback only. A new GLB runtime foundation has been committed at src/utils/pet3d/PetAssetPipeline.ts, including GLTFLoader, KTX2/Basis texture support, Meshopt decoding, SkeletonUtils cloning, animation aliases, and per-instance mixer lifecycle. The Basis transcoder is copied locally during production build, and the pipeline stage resolver has CI tests. This foundation is not yet integrated into all app surfaces, and no production Naga Api GLB, Blender source, rig, PBR texture set, or authored animation pack exists yet.
