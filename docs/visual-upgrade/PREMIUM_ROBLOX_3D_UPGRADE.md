# PintarVerse — Premium Roblox-Inspired 3D Visual Upgrade

**Status:** Audit baseline recorded; implementation is staged on a dedicated branch.  
**Target branch:** `main`  
**Working branch:** `feat/premium-roblox-3d-visual-upgrade`  
**Scope:** Avatar, avatar cosmetics, all 12 pets, character animation, materials, lighting, rendering, snapshots, and character presentation surfaces.

## Product visual standard

Adopt **Premium Roblox-inspired 3D** as the official PintarVerse character art direction:

- Preserve the recognizable blocky / rounded Roblox-inspired silhouette and existing PintarVerse identity.
- Upgrade surface quality, silhouette readability, facial expression, costume construction, materials, lighting, and animation polish.
- Pets must feel like a coherent collectible character family, not unrelated low-detail primitives.
- Keep all existing avatar and pet IDs, shop/equipment semantics, rarity, unlocks, and student data contracts stable.
- Deliver responsive quality tiers so Android devices remain smooth and thermally safe.

## Repository audit — baseline

Audited the current `main` tree and the primary character implementation files.

### Current architecture

| Area | Current implementation | Implication |
|---|---|---|
| Avatar construction | `src/utils/robloxAvatarBuilder.ts`, `buildRobloxCharacter()` | Avatar is procedurally assembled with Three.js geometry and `MeshStandardMaterial`; customization IDs are already centralized. |
| Pet construction | `createCompositePetRig()` in the same builder | Pet models are hand-built from primitive geometry and custom groups; preserve these as compatibility fallbacks. |
| Avatar viewport | `src/components/RobloxAvatar3D.tsx` | Own WebGL renderer, adaptive pixel ratio, studio lights and animation loop. |
| Avatar snapshots | `src/utils/avatarSnapshotCache.ts` | Separate offscreen renderer at 180×180 and a bounded in-memory snapshot cache. |
| Podium | `src/components/RobloxPodium3D.tsx` | Separate Three.js scene and renderer; uses the same avatar builder, so builder changes can affect leaderboard presentation. |
| Catalog / identity | `src/data/shopCatalog.ts` | `PET_META` currently defines 12 stable pet IDs and labels. |
| Profile / leaderboard | `StudentPersonalProfile.tsx`, `SubjectLeaderboard.tsx` | Character presentation is reused in several high-visibility surfaces. |

### Confirmed pet roster

1. `pet_dragon_fire` — Naga Api Legendaris
2. `pet_dove_indo` — Merpati Pustaka
3. `pet_owl_math` — Burung Hantu Kalkulator
4. `pet_chameleon_ipas` — Bunglon Sains
5. `pet_fox_eng` — Rubah Cendekia
6. `pet_canary_music` — Kenari Harmoni
7. `pet_cheetah_pjok` — Citah Lari
8. `pet_deer_jawa` — Kancil Aksara
9. `pet_garuda_pkn` — Garuda Cilik
10. `pet_camel_pai` — Unta Gurun Hikmah
11. `pet_golden_lion` — Singa Emas Minggu Berkah
12. `pet_phoenix_prism` — Phoenix Air Prisma Misteri

### Findings and risks

- The repository currently contains **no committed 3D model files** with `.glb`, `.gltf`, `.fbx`, `.obj`, or `.blend` extensions. Current avatar and pet meshes are generated in code.
- Many pet details use low-segment spheres, cones, rounded boxes, and simple material blocks. This is the main visual-quality ceiling; lighting alone will not make the characters premium.
- The avatar, snapshot, and podium paths create separate WebGL renderers. Any quality uplift must be budgeted per surface and device tier, not applied globally without profiling.
- The interactive avatar renderer already caps device pixel ratio (lower on touch devices and software WebGL). Preserve and formalize this adaptive behavior.
- Snapshot rendering is intentionally low-resolution and low-cost today. Snapshot quality must be upgraded independently, with cache invalidation/versioning so old portraits do not linger.
- Existing character IDs, cosmetic configuration, pet rarity/equipment logic, animation hooks, and fallbacks are compatibility-critical.
- A static illustration is not an acceptable substitute for an interactive 3D character. Premium pet replacements should be real optimized GLB assets with consistent scale, origin, orientation, materials, and rig/animation contracts.

## Implementation plan

### Phase 0 — Audit and compatibility contract
**Deliverable:** this document.  
**Exit criteria:** current render surfaces, model strategy, 12 pet IDs, risks, and non-goals are recorded.

### Phase 1 — Rendering foundation and performance budgets
- Introduce a shared character-render quality profile with `low`, `balanced`, and `high` tiers.
- Detect software WebGL / constrained mobile hardware and select quality conservatively.
- Standardize color space, tone mapping, exposure, shadow policy, pixel ratio caps, and renderer lifecycle across avatar, podium, and snapshot surfaces.
- Add measurable performance checks: frame-time sampling, renderer disposal, texture/material disposal, context-loss fallback, and memory-safe caches.
- Do not change unrelated application flows.

**Exit criteria:** all existing procedural characters still render; no new WebGL leaks; mobile baseline is no worse than the current implementation.

### Phase 2 — Production-ready 3D asset pipeline
- Add a typed asset manifest keyed by existing avatar cosmetic and pet IDs.
- Add GLB loading with loading/error states and deterministic procedural fallback.
- Define asset rules: glTF 2.0, PBR materials, consistent units/origin/forward axis, named animation clips, texture limits, and compression (Meshopt/Draco and KTX2 where supported).
- Keep assets lazy-loaded and cache shared geometry/materials safely.
- Add asset validation for missing IDs, broken paths, oversized textures, and missing animation clips.

**Exit criteria:** asset loading is optional and backward-compatible; every catalog ID resolves to either a valid asset or a procedural fallback.

### Phase 3 — Premium pet model production (all 12)
- Create and review each pet as a real 3D model; keep its subject-specific identity and existing catalog ID.
- Define a common visual language for eye style, proportions, surface finish, color richness, and detail density.
- Use anatomy-appropriate rigs and animation clips (grounded quadrupeds, birds, dragon, phoenix, camel, etc.).
- Add signature VFX only where appropriate; keep particles bounded and avoid excessive bloom/overdraw.
- Roll out in small batches while the fallback remains available.

**Exit criteria:** all 12 pets have reviewed models, consistent quality, animation coverage, and Android performance acceptance.

### Phase 4 — Premium avatar and cosmetic production
- Upgrade the base avatar silhouette, face system, hair families, headwear, glasses, clothing, footwear, backpacks, and other supported accessories.
- Preserve current cosmetic IDs and `Avatar3DConfig` semantics.
- Use modular, interchangeable assets and shared materials rather than duplicating meshes for every combination.
- Validate male/female presentation, skin tones, face variants, layered clothing, clipping, and attachment points.

**Exit criteria:** every currently purchasable/equippable cosmetic still works and has a premium visual counterpart or an explicit fallback.

### Phase 5 — Animation, lighting, and presentation integration
- Improve idle, walk/run, jump, wave, dance, cheer, pet follow, pet idle, reactions, and species-specific motion.
- Integrate the same character output in avatar studio, profile, shop, snapshots, leaderboard, podium, and share cards.
- Version snapshot keys/cache so old visuals are invalidated after asset or renderer changes.
- Check reduced-motion behavior and pause offscreen/hidden render loops.

**Exit criteria:** visual parity across all character surfaces; no surface silently uses a stale or lower-quality model.

### Phase 6 — QA, optimization, and release
- Run typecheck, lint, production build, asset validation, and automated visual smoke tests.
- Test low/mid/high Android device classes, touch interaction, orientation/resize, WebGL context loss, and memory pressure.
- Compare frame time, startup time, asset transfer size, GPU memory, and snapshot generation against the Phase 1 baseline.
- Release behind a reversible feature/asset flag until acceptance.

**Exit criteria:** all compatibility, visual, and performance checks pass before merge.

## Non-goals and safeguards

- Do not change authentication, learning flows, quiz logic, XP, ranking rules, payments, wallet/coin logic, database schemas, or student records.
- Do not rename or remove existing avatar, cosmetic, pet, rarity, or equipment IDs.
- Do not remove procedural fallbacks until every replacement asset is verified.
- Do not ship unoptimized source meshes or oversized textures.
- Do not claim a visual upgrade is complete until actual 3D assets have been integrated and tested on Android.

## Initial acceptance checklist

- [ ] All 12 pet IDs resolve.
- [ ] All avatar customization IDs resolve.
- [ ] Procedural fallback remains available.
- [ ] Avatar studio, shop, profile, snapshot, leaderboard, and podium show consistent output.
- [ ] Android adaptive quality is enabled.
- [ ] No unrelated application behavior changes.
- [ ] Typecheck, lint, build, asset validation, and device QA pass.
