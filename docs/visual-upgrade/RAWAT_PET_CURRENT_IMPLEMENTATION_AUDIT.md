# Rawat Pet — Current Implementation Audit

Date: 2026-12-11  
Branch: `feat/premium-roblox-3d-visual-upgrade`  
Status: Audit complete; progression core and the first dragon visual prototype are implemented on this branch. Full 12-pet visual rollout and device validation remain in progress.

## 1. Existing feature locations

- UI and feed interaction: `src/components/EngagementHubModal.tsx`, Pet tab.
- Progression constants and old evolution lookup: `src/data/engagementCatalog.ts`.
- Persistent record contract: `src/types/platform.ts`, `PetCareRecord`.
- Server-side progression mutation: `server/engagement.ts`, `performPetFeed()`.
- Authenticated HTTP endpoint and coin deduction: `server.ts`, `POST /api/students/:id/pet/feed`.
- Pet geometry and current idle animation: `src/utils/robloxAvatarBuilder.ts`, `createCompositePetRig()` and rig animation.
- The 12 stable pet identities and shop ownership/catalog semantics are in `src/data/shopCatalog.ts`.

## 2. Current behavior confirmed from source

- Feeding costs **40 coins**.
- Each feed grants **35 Pet XP**.
- Each feed adds **25 fullness**, capped at 100.
- Each feed adds **20 happiness**, capped at 100.
- Each feed adds **25 Season Pass points**.
- Server endpoint deducts the 40 coins and persists engagement state.
- Current evolution is derived from cumulative XP: level 1 below 90 XP, level 2 from 90 XP, and level 3 from 220 XP.
- Current UI displays XP, fullness, happiness, the next evolution threshold, and a feed button.
- Pet care is stored per pet ID in `StudentEngagementState.petCareByPetId`; the current record contains petId, level, XP, fullness, happiness, feed count, and last-fed timestamp.
- The server stores engagement in its own JSON store and exposes an authenticated feed endpoint.
- Existing 3D pets are procedurally built; the avatar renderer already animates wings, floating, orbiting, and pet-specific effects. There are no committed GLB/GLTF pet evolution assets yet.

## 3. Compatibility and migration constraints

- Keep all 12 pet IDs unchanged.
- Keep the current 40-coin cost, +35 Pet XP, +25 fullness, +20 happiness, and +25 Season Pass points unchanged.
- Keep feeding and progression server-authoritative; never trust a client-supplied level.
- Derive level from cumulative Pet XP so old records do not require a destructive migration. The legacy `level: 1 | 2 | 3` field is normalized from XP on read/write.
- At level 15, future feeds may still use the existing care/happiness behavior, but must not add Pet XP or advance the level.
- Preserve existing ownership, equipped-pet, shop, student, coin, season, and API contracts.
- Evolution rewards are cosmetic only and must not affect learning, quiz scores, student XP, ranking, or economy.

## 4. Proposed level curve

The existing feed grant is 35 XP. To make the 15-level journey substantial while keeping the feeding economy unchanged, use a deterministic threshold of 70 cumulative XP per level after level 1:

| Level | Required Pet XP | Level | Required Pet XP |
|---:|---:|---:|---:|
| 1 | 0 | 9 | 560 |
| 2 | 70 | 10 | 630 |
| 3 | 140 | 11 | 700 |
| 4 | 210 | 12 | 770 |
| 5 | 280 | 13 | 840 |
| 6 | 350 | 14 | 910 |
| 7 | 420 | 15 | 980 |
| 8 | 490 | | |

This means 28 successful feeds from a new pet to Ultimate at the existing +35 XP per feed. The existing 90/220 XP thresholds remain safely represented by the cumulative XP: old level-2 pets remain at least level 2, and old level-3 pets become at least level 4. XP remains the source of truth, not the old stored level field.

## 5. Visual evolution milestones

- Lv.3: first visible evolution; new silhouette details, emblem, and subtle aura.
- Lv.5: stronger form; pet-specific accessory/armor and new reaction.
- Lv.8: ascendant form; expanded geometry and a distinct ambient effect.
- Lv.11: elite/mythic form; stronger silhouette, animated emblem/background, and upgraded flourish.
- Lv.15: Ultimate; bespoke final form, signature animation, emblem, background, and premium VFX.
- Other levels receive small, deterministic refinements (material accents, scale/detail progression, and reaction variation) without requiring 15 separate full models.

## 6. Implementation sequence

1. Add typed progression metadata and deterministic level/threshold helpers.
2. Widen the persisted level type and normalize legacy records from XP.
3. Enforce the level-15 XP cap on the server while preserving care stats and current feeding costs/rewards.
4. Upgrade the RawatPet panel with level progress, milestone previews, unlocked reward indicators, and a clear Ultimate state.
5. Add a first 3D evolution prototype and review its appearance/performance before applying the complete treatment to all 12 pets.
6. Add regression checks for level boundaries, legacy records, max-level feeding, and all 12 stable pet IDs.
7. Validate TypeScript/build and Android performance before marking the phase complete.

## 7. Explicitly not changed

No account/auth, student records, quiz/learning, student XP, ranking, payment, shop pricing, coin rewards, food economy, or unrelated routes are changed by this audit.


## 8. Implementation progress (2026-12-11)

- Added the typed 1–15 progression helper with thresholds from 0 to 980 Pet XP.
- Adopted the proposed 70 XP per level curve; the existing +35 Pet XP per feed remains unchanged.
- Widened `PetCareRecord.level` to support 1–15 and normalize persisted legacy level values from cumulative XP.
- Server-side feeding now stops adding Pet XP at Ultimate while retaining the existing care-stat and Season Pass behavior.
- Rawat Pet now shows a level progress bar, five evolution milestone states, and an Ultimate state.
- Added a 3D preview to Rawat Pet and a first procedural evolution prototype for `pet_dragon_fire` at levels 3, 5, 8, 11, and 15.
- Added regression tests for progression boundaries, milestone unlocks, Ultimate cap, and the 28-feed journey.

### Validation completed

- GitHub Actions quality run for commit `bcd1c86684e1735f00e38f6bf9175706fd359d0c` passed:
  - Bun locked dependency installation.
  - TypeScript validation (`bun run lint`).
  - Pet progression regression tests (`bun run test:pet-progression`).
  - Production build (`bun run build`).

### Still not verified

- Android device frame-time, thermal, memory, WebGL lifecycle, and context-loss testing remain open.
- The other 11 pet evolution prototypes, per-pet emblem/background reward presentation, and full cross-surface propagation remain open.
- Do not mark the feature or Phase 1 complete until device and visual validation are green.
