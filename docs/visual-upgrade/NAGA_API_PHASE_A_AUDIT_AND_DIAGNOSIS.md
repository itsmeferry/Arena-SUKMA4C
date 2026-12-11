# Phase A — Total Audit & Diagnosis: Naga Api 3D Character & Evolution System

**Repository:** `https://github.com/itsmeferry/PintarVerse`  
**Branch:** `feat/premium-roblox-3d-visual-upgrade`  
**Audited Base Commit:** `05e6ff5` (`Add Naga Api production GLB revision R2 and exact renders`)  
**Status:** Phase A Complete (Diagnosis & Architecture Plan; no runtime app behavior altered)

---

## 1. Executive Summary

Both existing Naga Api visual paths — the Three.js runtime procedural builder (`src/utils/robloxAvatarBuilder.ts`) and the Blender R2 asset generator (`tools/pet-asset-authoring/build_naga_api.py`, archived in `assets/pet-visual-registry/pet_dragon_fire/revisions/naga-api-production-r2/`) — fail the visual quality bar for a premium Roblox-style fire dragon pet:

- **Procedural runtime (`robloxAvatarBuilder.ts`):** Uses `RoundedBoxGeometry`, `SphereGeometry`, `ConeGeometry`, and single-plane `ShapeGeometry` wings; evolution scales the entire `petBody` (`growthScale` `1.0 -> 1.92`) and bolts on disconnected primitives (`OctahedronGeometry`, `TorusGeometry`).
- **Blender R2 (`build_naga_api.py`):** Assembles 25+ disconnected UV spheres, cones, and a 1-polygon 7-gon flat wing mesh (`me.from_pydata(verts, [], [(0,1,2,3,4,5,6)])`) with 100% rigid single-bone vertex groups (`vg.add(..., 1.0, 'REPLACE')`). Visual inspection of `level-01-starter.png`, `level-03-youngling.png`, `level-05-awakened.png`, and `level-15-ultimate.png` confirms floating detached legs, bulbous sphere-on-sphere snout/eyes, paper-thin flat triangular wings, near-identical Lv.1 vs Lv.3 silhouettes, and a pitch-black Lv.15 render caused by inverse-square light falloff when `span` grows 2.5× while `AREA` light energy remains fixed.
- **Pipeline / CI / Runtime disconnects:**
  - `PetAssetPipeline.ts` enforces `manifest.schemaVersion === 1`, whereas `naga-api-production-r2/manifest.json` declares `schemaVersion: 2`.
  - `PetCharacter3D.tsx` is not mounted by any screen (`EngagementHubModal.tsx`, `RobloxAvatar3D.tsx`, `RobloxPodium3D.tsx`, `PetRenderReview.tsx`, `avatarSnapshotCache.ts` all still call `buildRobloxCharacter()` in `robloxAvatarBuilder.ts`).
  - `.github/workflows/naga-api-asset-authoring.yml` hardcodes `naga-api-production-r2` and overwrites that revision on every push touching `tools/pet-asset-authoring/**`.

---

## 2. Diagram Pipeline Saat Ini vs Target

### Current State (Disconnected Dual-Path)
```
[Runtime App Surfaces]
  EngagementHubModal (RawatPet) ─┐
  RobloxAvatar3D (Studio/Review) ┼─► robloxAvatarBuilder.ts:buildPetMesh()
  RobloxPodium3D (Leaderboard)   │     (RoundedBox + Sphere + flat ShapeGeometry)
  avatarSnapshotCache.ts         ┘     (uniform growthScale 1..1.92 + bolt-on gems)

[Unused GLB Runtime]
  PetCharacter3D.tsx ─► PetAssetPipeline.ts (expects schemaVersion: 1, no RoomEnvironment)
                        (never mounted anywhere)

[Blender R2 CI Pipeline]
  .github/workflows/naga-api-asset-authoring.yml
    └─► build_naga_api.py (UV spheres + 7-gon flat wing + rigid 1-bone skinning)
          └─► overwrites naga-api-production-r2/ (schemaVersion: 2) + validate_naga_glb.py
```

### Target State (Unified GLB-First Pipeline)
```
[Authoring & PBR Bakery (Node + Three.js + Playwright)]
  Organic Loft/Subdivided Mesh + Multi-Bone Skinning + Morph Targets + 1024px PBR Maps
    └─► Binary GLB 2.0 Export (+Y up, +Z forward, meters, LOD0/LOD1/LOD2)
          ├─► Structural & Skin/Weight/Anim/NaN Validator
          └─► Three.js GLTFLoader + RoomEnvironment + ACESFilmic Preview Renderer
                └─► Immutable Revision: assets/pet-visual-registry/pet_dragon_fire/revisions/<rev>/
                      (GLBs + Front/3-4/Side/Back/Podium/Poses PNGs + Manifest)
                            │
        [Owner Visual Approval Gates: Phase C Base -> Phase D 6 Stages]
                            │
                            ▼
[Runtime Integration (Phase E)]
  PetAssetPipeline.ts + PetCharacter3D.tsx + RobloxAvatar3D.tsx + RobloxPodium3D.tsx + SnapshotCache
  (with procedural fallback preserved until GLB verified)
```

---

## 3. 19-Point Code & Asset Audit Findings

### A. Masalah yang Terbukti Ditemukan (Proven Issues)

| # | Area | File & Symbol / Evidence | Technical Impact |
|---|------|--------------------------|------------------|
| 1 | `robloxAvatarBuilder.ts` Pet Builder | `src/utils/robloxAvatarBuilder.ts:1763-2010` (`buildPetMesh`, `pet_dragon_fire`) | Constructs dragon from `RoundedBoxGeometry` torso/head/legs, `SphereGeometry` eyes/cheeks/tail, and 2D `ShapeGeometry` wings; scales uniformly via `growthScale` (`1, 1.13, 1.27, 1.46, 1.68, 1.92`) with bolt-on octahedrons/tori. |
| 2 | Object Hierarchy & Transforms | `tools/pet-asset-authoring/build_naga_api.py:167-179`; `src/utils/robloxAvatarBuilder.ts:1774-1780` | R2 builds meshes in local Y-up, rotates rig `rx = pi/2`, scales rig by `height`, and shifts `rig.location.z -= lowest_z`. Each body part remains an independent unmerged object without anatomical blend sockets. |
| 3 | Local & World Coordinates | `build_naga_api.py:125-128` vs `102` | `Leg` sphere centered at `y=0.42` (`r_y=0.34`, top `0.76`) sits at `x=±0.31, z=0.38/-0.50` outside the curved bottom of `Body_Core` (`y=1.10, r=0.49`), producing visually floating legs in `level-01-starter.png` and `level-03-youngling.png`. |
| 4 | Axis Orientation (Blender / glTF / Three.js) | `build_naga_api.py:167-187, 200-204`; `PetAssetPipeline.ts:116-123` | R2 rotates rig into Blender Z-up, exports `export_yup=True` (+Y up, +Z forward), then re-imports into Blender Z-up (`-Y` forward). `PetAssetPipeline.ts` applies `applyForwardAxis` on top of `UnitScale`/`groundOffset`, but does not enforce `upAxis === '+Y'` validation. |
| 5 | Skeleton & Bind Pose | `build_naga_api.py:67-83` (`build_rig`) | 17-bone armature exists (`root`, `pelvis`, `spine_01/02`, `neck`, `head`, `jaw`, `wing_root.L/R`, `front_leg.L/R`, `hind_leg.L/R`, `tail_01..03`, `tail_tip`), but lacks `wing_mid`, `wing_tip`, `upper/lower/paw` leg joints, and `eye` aim controls required by `ASSET_AUTHORING_BRIEF.md`. |
| 6 | Vertex Weights & Deformation | `build_naga_api.py:84-86` (`skin`) | `vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')` assigns 100% weight of each rigid sphere to a single bone. Zero cross-joint weight falloff causes seams to split or gap during `Tail_Sway`, `Neck`, or `Wing_Flap_Grounded`. |
| 7 | Mesh Topology, Normals & Smoothing | `build_naga_api.py:55-66` (`wing`), `37-47` (`uv`, `cone`) | `Wing_L` / `Wing_R` are 1-face flat 7-gons (`[(0,1,2,3,4,5,6)]`) with zero thickness, zero bevel, and non-manifold open boundary; body is 25+ intersecting UV spheres/cones rather than contiguous character topology. |
| 8 | Morph Targets & Stage Variants | `build_naga_api.py:117-118`; `PetAssetPipeline.ts:102-114` | Only `Eye_Pupil` has a `Blink` shape key scaling `pupil` Y by `0.22` (instead of an eyelid blink!). Stage variants do not use anatomical morph targets (`Growth_*`, `Smile`, `Mouth_Open`, `Wing_Fold`). |
| 9 | PBR Materials & Texture Pipeline | `build_naga_api.py:11-32`; `robloxAvatarBuilder.ts:1782-1800` | Solid uniform `Principled BSDF` / `MeshStandardMaterial` scalars only. Zero albedo, normal, roughness, AO, or emissive image maps exist anywhere in `assets/pet-visual-registry/pet_dragon_fire/`. |
| 10 | Rigging & Animation Clips | `build_naga_api.py:156-163` | 8 minimal 2–3 keyframe Euler clips; `Walk` only moves `front_leg.L` (`("front_leg.L", ...)` — other 3 legs never move!); `Wing_Flap_Grounded` rotates a flat plane at `wing_root` only; `Blink`, `Head_Look`, `Feeding_Reaction`, `Happy_Reaction` clips are missing. |
| 11 | Camera, Framing, Clipping & Pedestal | `build_naga_api.py:199-216`; `RobloxAvatar3D.tsx:199-214, 461-468` | R2 renders only one 3/4 view (`camloc = target + (0.72, -2.15, 0.58)*span`) — no front, side, back, or neutral-bg views. In `RobloxAvatar3D.tsx`, pet shares framing with the human avatar (`petBody.position.x = 1.12`) and in `PetRenderReview.tsx` shows human + pet together rather than focused pet inspection. |
| 12 | Lighting, Shadows & Environment | `build_naga_api.py:205-218`; `PetCharacter3D.tsx:73-84` | R2 sets constant `AREA` energy (`1100, 800, 1300`) while `camloc` and light positions scale with `span` (`~2.5x` at Lv.15), causing severe $1/r^2$ under-exposure that renders `level-15-ultimate.png` nearly pitch black. `PetCharacter3D.tsx` does not initialize `RoomEnvironment` via `PMREMGenerator`, causing high-metalness gold materials to reflect black. |
| 13 | Aura, Particles & Emissive | `build_naga_api.py:145-155`; `robloxAvatarBuilder.ts:1918-2007` | R2 spawns two static spheres (`Aura_Ember`) and floating `Solar_Halo`/`Ultimate_Outer_Halo` tori; Lv.15 purple halo sits detached above head while body is unlit. |
| 14 | GLB Export, Re-import & Validation | `validate_naga_glb.py:37-87`; `PetAssetPipeline.ts:57-67` | `validate_naga_glb.py` checks `len(meshes) >= 18` (rewarding fragmented primitives!), never inspects `JOINTS_0`/`WEIGHTS_0`, never checks `NaN`/`Infinity` in accessors, never validates animation channel target nodes, and never checks pixel luminance (`level-15-ultimate.png` passed despite being near-black). Meanwhile `PetAssetPipeline.ts` rejects `schemaVersion: 2`. |
| 15 | Preview Renderer vs Runtime Parity | `.github/workflows/naga-api-asset-authoring.yml` vs `pet-visual-capture.yml` | `naga-api-asset-authoring.yml` renders via Blender Eevee (`AgX`), while `pet-visual-capture.yml` captures `RobloxAvatar3D` procedural meshes via Three.js/Playwright. Neither validates the actual GLB rendered through Three.js (`PetCharacter3D` / `PetAssetPipeline`). |
| 16 | LOD & Android Optimization | `PetAssetPipeline.ts:18, 152`; `PetRenderProfiles.ts` | `PetAssetPipeline` supports `stageAsset.lod[tier]` and `KTX2Loader`/`MeshoptDecoder`, and `scripts/copy-three-decoders.mjs` copies Basis transcoders on build, **but zero LOD1/LOD2 models or compressed textures exist in `pet_dragon_fire`**. `PetCharacter3D.tsx` lacks `IntersectionObserver`, `document.hidden` pause, `webglcontextlost` handling, and `detectSoftwareWebGL` pacing (`scheduleNextAfterDraw`). |
| 17 | App Integrations & Callers | `RobloxAvatar3D.tsx:25,480`, `RobloxPodium3D.tsx:22,524`, `avatarSnapshotCache.ts:10,76`, `EngagementHubModal.tsx:333`, `PetRenderReview.tsx:4,55`, `RankShare3DModal.tsx`, `StudentPersonalProfile.tsx`, `SubjectLeaderboard.tsx` | All 3D rendering surfaces depend on `buildRobloxCharacter` / `animateRobloxRig` / `setupAvatarStudioScene` / `disposeObject3D` in `robloxAvatarBuilder.ts`. `PetCharacter3D.tsx` is orphaned. |
| 18 | Cache, Asset Versioning & Fallback | `avatarSnapshotCache.ts:13-22`; `PetAssetPipeline.ts:242-254` | `avatarSnapshotCache.ts` keys cache by `serializeAvatarKey(config)` — **omits `petEvolutionLevel`**, causing stale Lv.1 pet snapshots when a pet evolves! `PetAssetPipeline` caches decoded GLB scenes in memory, which is good, but `PetCharacter3D.tsx` instantiates a new `PetAssetPipeline` per component mount instead of sharing per-renderer. |
| 19 | CI Workflow & Artifact Integrity | `.github/workflows/naga-api-asset-authoring.yml:17,44` | Hardcodes `PET_ASSET_OUT: .../naga-api-production-r2` (overwrites prior revision on push), installs Blender 5 + Mesa + Xvfb (90-min timeout, 15+ commits of EGL/NumPy/API fixes in git history), and has no pixel-luminance/silhouette-delta/uprightness checks. |

---

### B. Perbaikan yang Diperlukan (Required Fixes)

1. **Stabilize CI & Versioning:** Stop `.github/workflows/naga-api-asset-authoring.yml` from overwriting `naga-api-production-r2` on push; enforce immutable revision directories (`revisions/<rev-id>/`).
2. **Replace Primitive-Sphere Generator with Contiguous Sculpted/Lofted Character Authoring:** Build seamless organic head, muzzle, jaw, neck, torso, belly scutes, 4 grounded clawed legs, tapering 4-segment tail with volumetric flame, and **true 3D thick-membrane articulated dragon wings**.
3. **Real Smooth Multi-Bone Skinning & Eyelid Morphs:** Bind vertices across bone chains with normalized `WEIGHTS_0` sums (`= 1.0`), add `wing_mid`/`wing_tip` and full 4-leg chains, and replace the pupil-squash blink with actual eyelid closure (`Blink`) plus `Smile`/`Mouth_Open`/`Wing_Fold` morph targets.
4. **Authored PBR Texture Bakery (1024×1024):** Generate albedo, tangent-space normal, roughness, AO, and controlled emissive maps for scales, iris striations, belly scutes, ivory horns, and wing membranes.
5. **Comprehensive GLB + Render Validator:** Verify GLB binary chunks, `NaN`/`Infinity`, `JOINTS_0`/`WEIGHTS_0` validity, multi-bone skinning presence, morph non-zero deltas, animation track targets, non-blank/non-dark PNG luminance, upright bounding box, grounded feet (`minY ≈ 0`), and stage silhouette differentiation.
6. **Three.js Parity Renderer for Previews:** Render front, 3/4, side, back, podium, and animation-pose PNGs directly from the re-imported GLB using Three.js `GLTFLoader` + `RoomEnvironment` + `ACESFilmicToneMapping`.
7. **Fix `PetAssetPipeline` & `PetCharacter3D` Compatibility (Phase E):** Align `schemaVersion` (`1 | 2`), add `RoomEnvironment`, `detectSoftwareWebGL`/`scheduleNextAfterDraw`, `webglcontextlost`, `IntersectionObserver`, and include `petEvolutionLevel` in `avatarSnapshotCache` keys.

---

### C. Kapabilitas yang Belum Tersedia & Harus Dibangun (Missing Capabilities)

1. **Deterministic Node + Three.js + Playwright Authoring & Texture Bakery Pipeline (`tools/pet-asset-authoring/v3/`):**
   - Generates smooth organic lofted/Catmull-Clark subdivided meshes, smooth bone weights, morph targets, and 1024×1024 Canvas2D PBR textures (`map`, `normalMap`, `roughnessMap`, `aoMap`, `emissiveMap`) embedded into binary GLB 2.0 (`LOD0`, `LOD1`, `LOD2`) — using `three` r187 and `playwright` already present in the repository (zero new runtime dependencies, MIT licensed, ~5–15s runtime vs 90-min Blender CI).
2. **Multi-Angle & Animation-Pose Three.js GLB Render Harness:**
   - Re-imports exported `.glb` via `GLTFLoader` in headless Chromium WebGL2, captures Front, 3/4, Side, Back, Neutral-BG, Podium, and Pose Contact Sheet PNGs.
3. **Structural + Render Quality Gate (`validate_naga_glb_v3.mjs`):**
   - Deep binary/JSON/accessor/weight/animation/luminance/bounds/silhouette validation.
4. **Base Character & Six Distinct Evolution Stage Models (Phases C & D):**
   - Authored after Phase B foundation, gated by owner visual review at Phase C (base character) and Phase D (6 stages) before Phase E runtime integration.
5. **Real Android Device Performance Telemetry (Phase F):**
   - Not yet measurable in headless Linux container; must be explicitly verified on physical Android hardware / emulator in Phase F.

---

## 4. Dependency & Risk Analysis

| Item | Detail |
|------|--------|
| **Chosen Authoring Stack** | `three` (`^0.187.0`, MIT, already in `package.json`) + `tsx` (`^4.21.0`, MIT, already in `package.json`) + `playwright` (`chromium`, Apache-2.0, dev/CI capture tool already used in `pet-visual-capture.yml`) + `pngjs` (MIT, dev/CI check). |
| **Runtime Impact** | **Zero** new runtime npm dependencies added to PintarVerse bundle. |
| **Maintenance Benefit** | Authoring and preview rendering execute in the exact Three.js r187 engine used by the app (`PetAssetPipeline`), eliminating Blender-to-Three.js coordinate/material drift and 90-minute Mesa/EGL CI failures. |
| **Risks & Mitigations** | *Risk:* Breaking existing avatar/pet callers during migration. *Mitigation:* Phase A–D keep `robloxAvatarBuilder.ts` and all callers untouched until Phase C & D visual approvals are granted; `PetAssetPipeline` fallback remains active. *Risk:* Android GPU limits. *Mitigation:* Export `LOD0` (~15k–25k tris), `LOD1` (~8k–12k tris), `LOD2` (~4k–6k tris) and bounded textures (`1024px` high / `512px` low). |
