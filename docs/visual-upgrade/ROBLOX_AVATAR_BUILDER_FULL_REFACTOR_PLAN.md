# Roblox Avatar Builder and Pet Character Engine — Full Refactor Plan

Status: refactor foundation committed; production GLB integration and authored Naga Api asset are not complete.

## Owner decision

The owner explicitly rejected the current Naga Api procedural render. Increasing uniform scale and attaching more primitives is not an acceptable solution. The new system must deliver visibly different authored character forms at every evolution milestone and match the owner-provided evolution board.

## Why the 181 KB builder must be modularized, not blindly deleted

src/utils/robloxAvatarBuilder.ts currently contains more than pet generation. It also builds the user's Roblox-style human avatar, clothing, face textures, accessories, badges, effects, lighting profiles, and rig animation. Replacing the entire file in one operation would risk breaking unrelated avatar customization and app surfaces.

The correct full rewrite is to extract responsibilities behind stable contracts, then retire the procedural pet branch after the GLB path is proven.

## Target module boundaries

- src/utils/avatar/humanAvatarBuilder.ts — human avatar, clothing, face, accessories and compatibility rig.
- src/utils/pet3d/PetAssetPipeline.ts — GLB manifest loading, KTX2/Basis textures, Meshopt geometry decoding, skinned clone and animation mixer lifecycle.
- src/utils/pet3d/PetEvolution.ts — canonical stage selection, evolution visual parameters and milestone mapping.
- src/utils/pet3d/PetAnimationController.ts — per-pet AnimationMixer state, transitions, reduced-motion and deterministic capture.
- src/utils/pet3d/PetVfx.ts — aura, embers, wing veins, halo and stage-specific VFX with tier budgets.
- src/utils/pet3d/PetRenderProfiles.ts — low/balanced/high Android and desktop budgets.
- src/utils/pet3d/PetInstance.ts — shared mount/unmount, bounds, ground alignment, animation and disposal contract.
- src/utils/robloxAvatarBuilder.ts — temporary compatibility facade while call sites migrate; ultimately no pet mesh construction remains here.

## Migration sequence

### Phase A — Runtime foundation
- [x] Add renderer-scoped GLB loader with GLTFLoader.
- [x] Add KTX2Loader and local Basis transcoder packaging.
- [x] Add MeshoptDecoder support.
- [x] Add SkeletonUtils cloning for independently animated skinned instances.
- [x] Add immutable manifest/stage contract and animation aliases.
- [x] Add evolution-stage resolver tests and run them in CI.
- [x] Add runtime manifest validation for all six authored milestone models, optional LOD paths and animation aliases.
- [ ] Add glTF Validator to CI.
- [ ] Add loading/error/fallback state to the shared pet runtime.
- [x] Add reusable PetCharacter3D viewport with PBR lighting, camera auto-framing, resize handling and reduced-motion support.
- [x] Add explicit model forward-axis normalization and required morph-target validation.
- [x] Track active skinned instances and dispose their mixers before shared cached resources.

### Phase B — Naga Api production asset
- [ ] Create and commit editable Blender source project.
- [ ] Author proper dragon topology, UVs, PBR materials, textures and rig.
- [ ] Create shape keys or compatible stage-specific model variants for all six milestones.
- [ ] Author idle, blink, breath, tail sway, grounded wing flap, walk, land, cheer and evolution flourish clips.
- [ ] Export GLB, LOD0/1/2 and KTX2 textures; validate and record checksums.
- [ ] Capture all six stages from the exact production GLB renderer.

### Phase C — App-wide integration
- [ ] Integrate the same pet instance contract in RobloxAvatar3D.
- [ ] Integrate in RobloxPodium3D.
- [ ] Integrate in snapshot generation/cache.
- [ ] Confirm RawatPet, avatar studio, podium and snapshots use the same model revision, stage and material configuration.
- [ ] Keep procedural pet meshes as temporary fallback only; remove them after parity is proven.

### Phase D — Visual quality and performance
- [ ] PBR environment, key/fill/rim lighting and controlled contact shadows.
- [ ] Layered wings, integrated armor, detailed scales and expressive face rig.
- [ ] Stage-aware VFX that do not obscure the silhouette.
- [ ] Lazy loading, shared decoded asset cache, safe disposal and context-loss recovery.
- [ ] Android low/balanced profiles with measured memory, frame time, thermal and load-time budgets.
- [ ] Reduced-motion support.

### Phase E — Acceptance
- [ ] Six milestone renders must be visually distinct by measured silhouette and human review, not only image noise.
- [ ] Compare against the owner reference board.
- [ ] Physical Android QA.
- [ ] Owner explicitly approves the render set.
- [ ] Lock the exact source SHA, GLB checksum, manifest revision and preview set in the pet registry.

## Current committed foundation

- src/utils/pet3d/PetAssetPipeline.ts
- scripts/copy-three-decoders.mjs
- package.json build step for local Basis transcoder assets
- src/utils/pet3d/PetAssetPipeline.test.ts
- test:pet-assets CI step
- assets/pet-visual-registry/pet_dragon_fire/ASSET_AUTHORING_BRIEF.md

The pipeline is only a loader/runtime foundation. No production Naga Api GLB, Blender source, rig, PBR texture set or authored animation pack has been committed yet. The rejected procedural dragon remains the current fallback and must not be described as the target-quality result.
