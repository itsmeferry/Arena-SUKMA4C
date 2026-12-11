# PintarVerse — Pet Growth & Evolution System (Level 1–15)

Status: **Owner-approved product/visual specification**  
Branch: `feat/premium-roblox-3d-visual-upgrade`  
Scope: RawatPet progression, pet model evolution, animations, VFX, emblems, and collectible backgrounds.

## 1. Product decision

Every owned pet has an individual growth level from **1 to 15**. Feeding remains the primary care interaction in the existing RawatPet feature. Reaching milestone levels evolves the pet's visible form and unlocks presentation rewards. Level 15 is the final **Ultimate Evolution** and level cap.

This specification extends the existing pet-care experience; it does not replace or rebalance feeding costs, food inventory, cooldowns, rewards, ownership, shop catalog, or student data contracts without a separate review. Existing pet IDs remain canonical.

## 2. Progression ladder

The exact food-to-XP formula must be read from the current RawatPet implementation before coding. Preserve it where possible; map its existing growth/experience values to the milestone ladder below. Do not silently award extra XP or alter economy balance.

| Level | Evolution stage | Visual form | Unlocks |
|---|---|---|---|
| 1 | Hatchling / Starter | Original compact base form | Base pet model, idle and happy reactions |
| 2 | Growing I | Subtle size/posture refinement | Feeding reaction variation |
| 3 | Youngling | First clear silhouette upgrade | Stage I emblem, themed aura, stage background |
| 4 | Growing II | More defined anatomy and details | New movement variation |
| 5 | Awakened | First major evolution | Stage II emblem, upgraded material accents, signature VFX |
| 6 | Growing III | Stronger proportions and secondary details | New idle loop |
| 7 | Growing IV | More expressive face and body language | Interaction emote |
| 8 | Ascendant | Second major evolution | Stage III emblem, animated backdrop, trail/ambient effect |
| 9 | Growing V | More refined ornamentation | New locomotion / flight variation |
| 10 | Elite | Premium silhouette and material pass | Elite nameplate, enhanced aura |
| 11 | Mythic | Third major evolution | Stage IV emblem, unique animation flourish, mythic background |
| 12 | Growing VI | Additional signature details | New reaction animation |
| 13 | Radiant | High-detail pre-ultimate form | Radiant particles and lighting accents |
| 14 | Ultimate-ready | Strong anticipation pose and charged aura | Ultimate frame preview / transition |
| 15 | Ultimate | Final bespoke form per pet | Ultimate emblem, ultimate animated background, signature ultimate animation and VFX set |

Levels between milestones still provide visible progression, but milestone levels deliver the strongest evolution moments. No pet can exceed level 15. At level 15, feeding may continue to support normal care/happiness if already part of the feature, but must not increase level or create overflow levels. Do not convert overflow into currency or other rewards unless existing rules explicitly do so.

## 3. Shared visual language

- Keep the premium Roblox-inspired blocky/rounded silhouette and PintarVerse's friendly educational identity.
- Evolution must be recognizable from the full 3D model, not only a color tint or particle overlay.
- Each milestone can change anatomy, proportions, face/eyes, horns/ears/wings/tail, outfit/armor, ornaments, material roughness/metalness, emissive accents, animation set, aura, particles, and stage backdrop.
- Every pet keeps its own species identity and subject theme; no generic reskinning.
- Keep the pet readable at small Android UI sizes. Effects must never obscure the face or silhouette.
- All VFX need reduced-motion and low-performance fallbacks. Avoid expensive full-screen post-processing.
- Use consistent glTF 2.0 / PBR asset rules from the Premium 3D pipeline; prefer shared materials/textures and compressed assets.
- Use short, loopable clips: `idle`, `walk` or `fly`, `happy`, `feed`, `evolve`, and optional `ultimate`. A pet may omit physically inappropriate clips (e.g. walk for a flying bird) but must provide an equivalent.
- Evolution sequence should be skippable and must not block RawatPet controls.

## 4. Pet-specific evolution identity

The 12 existing IDs are retained exactly. Each receives its own evolution motif:

1. `pet_dragon_fire` — Naga Api Legendaris: ember scales → obsidian/volcanic armor → blazing crown and expanded flame wings; ultimate is a majestic solar-flame dragon with molten-gold horns, orbiting ember sigils, and a controlled firestorm halo.
2. `pet_dove_indo` — Merpati Pustaka: refined feather layers and scroll satchel → luminous quill-feather crest and bookkeeper mantle; ultimate is a radiant story guardian with a floating golden manuscript, feather-light trails, and orbiting letter glyphs.
3. `pet_owl_math` — Burung Hantu Kalkulator: academic details → crystal spectacles, geometric feather armor, and constellation markings; ultimate is a celestial mathematician owl with orbiting equation rings, star-map wings, and a glowing abacus halo.
4. `pet_chameleon_ipas` — Bunglon Sains: richer scales and leaf crest → adaptive prism scales and laboratory crystal growth; ultimate is a bioluminescent nature-science guardian with shifting iridescent skin, orbiting specimen crystals, and a leaf-and-energy canopy.
5. `pet_fox_eng` — Rubah Cendekia: tailored scarf and detective details → explorer coat, refined tail plume, and luminous language sigils; ultimate is an Oxford-inspired arcane scholar fox with a floating lexicon, spectral tail ribbons, and golden word particles.
6. `pet_canary_music` — Kenari Harmoni: layered feathers and note motifs → resonant crest and luminous wing tips; ultimate is a symphonic sky spirit with animated musical-staff rings, harmonic sound-wave ribbons, and a radiant conductor crown.
7. `pet_cheetah_pjok` — Citah Lari: athletic build and sporty accessories → aerodynamic markings, champion bands, and energy paws; ultimate is a lightning-track champion with kinetic afterimages, a stadium-light halo, and a dynamic sprint/celebration set.
8. `pet_deer_jawa` — Kancil Aksara: refined woodland details → ornate antlers with aksara-inspired motifs and batik accents; ultimate is a legendary Nusantara forest guardian with glowing aksara antlers, floating batik leaves, and a sacred forest stage.
9. `pet_garuda_pkn` — Garuda Cilik: stronger feather silhouette → ceremonial chest crest and expanded wings; ultimate is a majestic national guardian with a radiant wing mantle, golden civic emblem, and a respectful red-white light motif (avoid political insignia).
10. `pet_camel_pai` — Unta Gurun Hikmah: travel gear and patterned saddle → ornate desert scholar ornaments and luminous crescent details; ultimate is a serene wisdom guardian with a starry desert mantle, floating lanterns, and a warm celestial oasis backdrop.
11. `pet_golden_lion` — Singa Emas Minggu Berkah: richer mane and golden ornaments → regal mane crown and radiant paws; ultimate is a royal sun-lion with layered metallic-gold mane, a sunburst emblem, majestic roar animation, and a gilded sanctuary backdrop.
12. `pet_phoenix_prism` — Phoenix Air Prisma Misteri: flowing water-feather layers → prismatic aqua wings and crystal droplets; ultimate is a prism-water phoenix with broad translucent energy wings, orbiting water crystals, a luminous tidal halo, and a spectacular rebirth animation.

These are art-direction targets, not claims that the models or animations already exist.

## 5. Rewards and presentation unlocks

At each major evolution milestone (3, 5, 8, 11, 15), unlock a coordinated set:
- **Emblem:** pet-specific badge, stage numeral/crest, rarity treatment, and border.
- **Background:** dedicated static or lightly animated stage/backdrop with safe contrast for UI.
- **Aura/VFX:** themed particles, trail, orbiting motif, or ground/air effect.
- **Animation:** at least one new stage-appropriate loop or flourish; level 15 gets a unique ultimate sequence.
- **Profile presentation:** stage frame, nameplate accent, and pet showcase treatment.

Rewards are earned per pet and are cosmetic/presentation unlocks. They must not grant academic advantages, extra quiz scores, ranking advantages, or pay-to-win bonuses. Persist unlock state using the existing student/pet persistence model after its schema is audited; do not invent a second source of truth.

## 6. RawatPet integration and compatibility

Before implementing behavior, trace the current RawatPet screen, feeding action, food inventory, pet ownership, persistence, and any existing level/XP fields. Treat those as source of truth.

Required behavior:
- Display pet name, current level, stage name, progress to next level, and a clear level-15 cap state.
- Feeding updates the existing growth value and triggers a level-up only when the existing progression rules say so.
- On a milestone, persist the level/unlocks first, then play the evolution presentation. Reloading the app must retain the evolved form and rewards.
- A player must be able to inspect previously unlocked forms/backgrounds if the current UI supports pet collection/showcase.
- Existing users' pets migrate safely: derive their level from existing stored data if possible; otherwise default to level 1 without losing ownership or inventory.
- Unknown pet IDs and missing/corrupt model files must fall back to the current procedural pet, not crash.
- Keep existing feeding economy and reward balance unchanged unless separately approved.

## 7. Asset contract additions

Each pet asset manifest entry should resolve by stable pet ID and evolution level/stage. Recommended logical structure:

```ts
type PetEvolutionStage = 'starter' | 'youngling' | 'awakened' | 'ascendant' | 'elite' | 'mythic' | 'radiant' | 'ultimate';

interface PetEvolutionAsset {
  petId: string;             // existing PET_META key
  level: 1 | 3 | 5 | 8 | 11 | 15;
  stage: PetEvolutionStage;
  modelUrl?: string;         // glTF 2.0 / GLB
  animationSet?: string;
  emblemId: string;
  backgroundId: string;
  effectSetId: string;
  fallbackStageLevel: 1 | 3 | 5 | 8 | 11 | 15;
}
```

Implementation should support stage variants without duplicating the entire asset if modular attachments/material variants are more efficient. Use lazy loading, shared geometry/material caches, compressed textures/meshes, bounded texture sizes, and disposal on unmount. Keep the starter procedural fallback until a replacement asset is validated.

## 8. Performance and accessibility

- Low tier: static/limited particles, no expensive dynamic shadows, reduced animation complexity.
- Balanced Android tier: short loops, capped particle counts, baked/cheap lighting, no costly post-processing.
- High tier: full supported animation and VFX budget.
- Respect reduced-motion preference; replace intense transitions with a short glow/crossfade.
- Pause nonessential animation when offscreen or app backgrounded.
- Lazy-load only the active pet and its current stage; preload the next stage only when useful.
- Provide deterministic fallback if WebGL, GLB, or texture decode fails.

## 9. Delivery phases and acceptance

A. **Audit RawatPet data flow:** identify exact components, storage schema, feeding/XP formula, inventory, and current migration behavior. No economy changes.  
B. **Progression contract:** add typed stage/milestone definitions and unit tests for levels 1–15, cap behavior, legacy pets, and unlock determinism.  
C. **Visual prototype:** implement one representative pet through all five major milestones, including model, animation, emblem, backdrop, and VFX. Owner review before producing all 12.  
D. **Production rollout:** complete the remaining 11 pets using the approved visual quality bar and shared pipeline.  
E. **RawatPet integration:** level progress, evolution reveal, collection rewards, persistence, reduced-motion and Android fallbacks.  
F. **QA:** test feeding at boundary levels, repeated feeding at level 15, app restart, offline/missing assets, all 12 pet IDs, and low/balanced/high render tiers.

Acceptance requires:
- Exactly 12 existing pet IDs remain compatible.
- Maximum level is exactly 15; no level 16 or overflow bug.
- Five major visual milestone forms/rewards per pet (levels 3, 5, 8, 11, 15), with gradual refinements between them.
- Each pet's ultimate is visibly species-specific and includes model evolution, animation, emblem, background, and signature effects.
- Feeding cost, inventory, and current RawatPet rules are unchanged.
- No academic/gameplay advantage is attached to cosmetic evolution.
- Fallbacks and Android performance budgets pass.

## 10. Explicit non-goals

This work does not change account/authentication, student records, learning content, quiz scoring, XP/ranking, payment, coins, shop prices, food prices, or any unrelated application flow. Any required data migration must be backward-compatible and separately documented.
