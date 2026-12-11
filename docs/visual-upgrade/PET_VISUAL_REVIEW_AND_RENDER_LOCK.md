# PintarVerse — Pet Visual Review & Render Lock

Status: **Owner-approved workflow**
Branch: `feat/premium-roblox-3d-visual-upgrade`

## 1. Non-negotiable review rule

A pet design shown to the owner as an implementation preview must be rendered from the exact Three.js/GLB model, materials, attachments, evolution level, and VFX configuration that will ship in PintarVerse.

AI-generated concept art may be used only for exploration. It must never be labelled or presented as the final in-app appearance, and it must not be used as evidence that an implementation matches.

## 2. Required preview package per pet

For every pet species, prepare a review package before moving to the next species:

- One consistent studio render showing the actual in-app model at levels 1, 3, 5, 8, 11, and 15.
- A close-up front three-quarter view and a side view of each milestone form.
- A neutral-background render for judging silhouette, proportions, face, and accessories without VFX.
- A final in-app-context render using the actual RawatPet viewport, camera framing, lighting, and render profile.
- A short capture of the real idle/fly/walk and evolution animation where applicable.
- Record the source commit SHA, pet ID, level, renderer profile, and asset/model revision used for each preview.

The review image must be captured from the actual app renderer. Do not repaint, regenerate, replace, or composite the pet model after capture. Cropping and layout around the captured render are allowed if the model pixels remain unchanged.

## 3. Visual consistency lock

After owner approval, record the approved source commit SHA and visual configuration. The implementation must use those exact approved assets and configuration. Any later change to silhouette, proportions, face, color palette, accessory placement, material, animation, camera framing, or VFX requires a new preview and approval.

The approved preview is the visual acceptance reference, not a substitute for testing the actual app.

## 4. Naga Api acceptance checklist

The approved direction is premium Roblox: cute, friendly, blocky/rounded, expressive, and polished. Avoid an aggressive/realistic fantasy-dragon redesign.

Review these items at all milestone levels:

- Consistent recognizable head, eye style, snout, torso, wing, and tail identity.
- Clear, readable silhouette at small Android UI sizes.
- Milestone evolution is visible in the actual model, not only through particles or color changes.
- Accessories do not obscure the face or distort the base character identity.
- Materials and lighting remain legible in the RawatPet viewport.
- Animations and effects have low-performance and reduced-motion fallbacks.

Milestones: level 3 Youngling, level 5 Awakened, level 8 Ascendant, level 11 Mythic, and level 15 Ultimate. Intermediate levels may use subtle refinements while preserving the approved species identity.

## 5. Implementation gate

Do not mark a pet's visual work complete, start the next pet's production art, or claim visual parity until:

1. The exact in-app model renders have been captured.
2. The preview package identifies the exact source revision.
3. The owner has approved the actual implementation preview.
4. The same source revision is verified in the app build.

If a reproducible app-render capture environment is unavailable, report the limitation plainly and keep the visual work in review/pending status. Never substitute generated concept art for the missing render.

## 6. Android verification

At minimum, capture and inspect the actual RawatPet implementation on a representative Android device or verified Android emulator. Record device/emulator, viewport dimensions, render profile, and build revision. Desktop-only renders do not establish Android visual parity.
