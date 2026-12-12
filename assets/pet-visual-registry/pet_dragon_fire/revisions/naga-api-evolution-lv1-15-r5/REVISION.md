# Naga Api Legendaris (`pet_dragon_fire`) — Phase D Evolution Revision `r5`

- **Revision ID:** `naga-api-evolution-lv1-15-r5`
- **Target Branch:** `feat/premium-roblox-3d-visual-upgrade`
- **Authoring Pipeline:** `tools/pet-asset-authoring/v3/nagaEvolutionKit.ts` + stage entries (`author_naga_api_{youngling,awakened,ascendant,mythic,ultimate}.ts`), reusing owner-approved `naga-api-starter-lv1.glb` from `naga-api-starter-lv1-r4` (`0823233`).
- **Master Comparison Sheet:** `naga-api-evolution-sheet.png` (`3000×720`, identical fixed world camera across all 6 stages).

## 6-Stage Evolution Roster (Level 1–15)

| Stage | Levels | GLB Asset | Dimensions (`W × H × D`) | Key Visual & Silhouette Unlocks |
| :--- | :--- | :--- | :--- | :--- |
| **Starter** | Lv. 1–2 | `naga-api-starter-lv1.glb` | `1.30m × 1.18m × 1.00m` | Owner-approved chibi hatchling, round emerald eyes, compact wings, warm tail flame (`0823233`) |
| **Youngling** | Lv. 3–4 | `naga-api-youngling-lv3.glb` | `1.67m × 1.31m × 1.10m` | Taller stance, curved golden forehead solar tuft, broader glowing orange wings, 3-tongue tail flame |
| **Awakened** | Lv. 5–7 | `naga-api-awakened-lv5.glb` | `1.97m × 1.46m × 1.21m` | Sleeker snout, sculpted gold neck collar & shield plate, shoulder pauldrons, ascending ember aura ribbons |
| **Ascendant** | Lv. 8–10 | `naga-api-ascendant-lv8.glb` | `2.25m × 1.63m × 1.33m` | Heroic gold brow-crest visor, horned pauldrons, flared forearm/ankle gold greaves, wing-tip ornaments |
| **Mythic** | Lv. 11–14 | `naga-api-mythic-lv11.glb` | `2.45m × 1.79m × 1.48m` | Royal breastplate w/ faceted Cyan Diamond gem, broad luminous sunburst fire wings, 1 Solar Halo w/ 5 stars |
| **Ultimate** | Lv. 15 | `naga-api-ultimate-lv15.glb` | `2.62m × 1.94m × 1.57m` | Imperial forehead diadem + cyan gem, magenta crystal gauntlet/greave shards, Dual Solar/Prism Halo, 6-tongue inferno |

## Shared Rig & Validation Summary
- **Skeleton:** Shared 21-bone hierarchy (`Root`, `Pelvis`, `Spine_01`, `Spine_02`, `Neck`, `Head`, `Jaw`, `Tail_01..Tip`, `Front_Leg_L/R`, `Hind_Leg_L/R`, `Wing_Root/Mid/Tip_L/R`) with `updateMatrixWorld(true)` pre-bind matrix normalization.
- **Animation Clips (10 per GLB):** `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`.
- **Structural & Visual Checks:** All 6 GLBs have distinct SHA-256 hashes, zero NaNs/unskinned holes, strictly grounded `minY` (~0.000m), monotonic W/H/D progression, and pass `validate_glb_v3.mjs` + `validatePetAssetManifest()`.
