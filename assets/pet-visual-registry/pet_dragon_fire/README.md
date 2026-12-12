# Naga Api — Visual Identity Record

- Pet ID: `pet_dragon_fire`
- Display name: Naga Api Legendaris
- Style: premium Roblox / chibi
- Pose: grounded four-foot stance; no continuous levitation or orbit flight
- Silhouette: oversized rounded head, expressive layered eyes, plump torso, short sturdy legs, rounded paws, compact wings, soft rounded tail
- Palette: warm red and orange body, cream muzzle/belly, gold accents
- Expression: friendly, curious, brave; not fierce or horror-like
- Evolution: milestone details may grow, but the species identity, base silhouette, face language, and core palette remain recognizable
- Status: implementation in progress; owner visual approval pending

## Locked design constraints

1. Naga remains grounded in idle, RawatPet, avatar preview, snapshot, and podium contexts.
2. Wings may flap gently as an idle accent; they must not imply continuous flight.
3. Level 3: solar crest.
4. Level 5: chest protection and shoulder crystals.
5. Level 8: prism wing-tip ornaments.
6. Level 11: solar halo and stars.
7. Level 15: crown and second prism halo.
8. Effects must not obscure the face or body silhouette.
9. Keep the cute premium Roblox/chibi style at every level, including Ultimate.
10. Do not overwrite old render revisions. New model changes require a new capture revision and owner review.

## Revision history

| Revision | Source commit | Status |
|---|---|---|
| Initial primitive procedural pass | `317b5741a5659458eb481c939c032e509ccc71bc` | Rejected by owner; not visually approved |
| Stage growth + sculpted wing membrane pass | `9af5c3d3cb6a563046b44652bbc8659888051331` | Awaiting new actual capture and owner review |
| Ground contact + ember placement correction | `5e08aed55b00e1e1b67e55b39d81bbcede178b53` | Awaiting new actual capture and owner review |
| `naga-api-starter-lv1-r4` (Starter Lv. 1-2 sculpted polish) | `0823233` | Approved by owner for Starter Lv. 1-2 |
| `naga-api-evolution-lv1-15-r5` (Phase D 6-stage evolution lineup Lv. 1-15) | current | Awaiting owner Phase D visual approval |

The first archived Lv.15 capture was inspected and rejected as a visual baseline: the pet appears too small beside the avatar, its wings read as flat bars, the halo floats detached, and the ember effect obscures the muzzle. It must not be treated as the approved Naga Api identity.

Actual renderer captures will be stored under `revisions/`. This record is not owner-approved yet.
