# PintarVerse 3D Renderer Upgrade Plan

Status: approved direction / implementation plan
Target branch: `feat/premium-roblox-3d-visual-upgrade`

## Decision

Keep Three.js as the rendering engine for the current web-based PintarVerse experience. The repository already depends on Three.js `0.187.0`; replacing it immediately with Unity or Unreal would add a second runtime, packaging burden, download size, and integration risk without solving the immediate character-quality problem.

The current bottleneck is the asset/rendering pipeline, not proof that Three.js is incapable. The existing pet models are primarily assembled from procedural primitives in `src/utils/robloxAvatarBuilder.ts`. That is useful for fallbacks and lightweight companions, but it limits organic silhouettes, detailed facial forms, rigged animation, and consistent premium materials.

## Target architecture

1. **GLB-first character assets**
   - Add a versioned GLB asset pipeline for hero pets and milestone evolution forms.
   - Use glTF PBR materials, authored UVs, clean topology, and named mesh nodes.
   - Keep procedural Three.js construction as a fallback for missing/failed assets and low-memory devices.
   - Do not make a pet's progression contract depend on asset filenames or mesh ordering.

2. **Rig and animation**
   - Use a consistent named skeleton/action convention for idle, walk, happy reaction, feeding, and milestone flourish.
   - Keep the dragon grounded by default. Wing motion is an idle accent, not a flight locomotion mode.
   - Drive evolution attachments and animation variants from the existing pet ID + evolution level contract.
   - Respect reduced-motion settings; disable nonessential particles and large camera/mesh movement.

3. **Material and lighting quality**
   - Use MeshStandard/physical PBR materials with controlled roughness/metalness.
   - Provide a consistent studio/environment light rig for previews and a lightweight in-world rig for gameplay.
   - Use contact shadows and selective shadow casting; avoid expensive full-scene dynamic shadows on mobile.
   - Keep emissive effects restrained and readable; effects must not obscure the pet silhouette.

4. **Performance tiers**
   - Preserve the existing low/balanced/high render-profile policy.
   - Low: procedural fallback or simplified GLB, low particle count, no expensive post-processing, minimal shadows.
   - Balanced: optimized GLB, baked/ambient lighting, contact shadow, capped particles.
   - High: full hero GLB, selective real-time shadows and richer VFX.
   - Use lazy loading, shared geometry/material caches where safe, disposal on unmount, and explicit WebGL context-loss recovery.

5. **Reproducible owner review renders**
   - Add a deterministic preview route or capture harness that loads the same production pet asset, material setup, evolution attachments, and animation configuration used by RawatPet.
   - Capture front 3/4 and side views at levels 1, 3, 5, 8, 11, and 15, with a neutral studio background and an in-app context capture.
   - Stamp each capture with commit SHA, pet ID, evolution level, asset revision, and render profile.
   - A generated concept illustration is never a substitute for this production-render capture.

## Naga Api visual specification

- Grounded four-foot stance; no continuous levitation or orbit movement.
- Cute premium Roblox/chibi proportions: large rounded head, expressive eyes, plump torso, short sturdy legs and soft paws.
- Recognizable red-orange fire dragon identity; warm cream/gold belly and small gold horns.
- Rounded, compact wings that can gently flap while the feet remain grounded.
- Evolution milestones add the solar crest, chest protection, prism wing ornaments, halo/stars, and Ultimate crown/halo.
- Level 15 remains the same friendly dragon species and grounded silhouette; it becomes more decorated, not more aggressive or transformed into a different creature.
- Fire particles stay close to the character and never dominate the model.

## Delivery gates

- [ ] TypeScript, pet progression tests, and production build pass.
- [ ] Actual renderer captures exist for all required Naga Api stages.
- [ ] No floating/levitating idle pose in RawatPet, avatar preview, snapshot, or podium.
- [ ] Android mid-range device checks cover frame time, memory, thermal behavior, WebGL lifecycle, and context loss.
- [ ] Owner approves the exact captured source revision before this pet is marked visually locked.
- [ ] Only after Naga Api is approved should the same pipeline be applied to the remaining pets.

## Current limitation

The initial code adjustment makes the dragon grounded and more chibi at the procedural-mesh level. It does not yet establish visual parity with the supplied concept sheet. The repository currently needs a reproducible production-render capture path and a GLB-first asset pipeline before we can honestly present exact implementation renders. Android device performance remains unverified.
