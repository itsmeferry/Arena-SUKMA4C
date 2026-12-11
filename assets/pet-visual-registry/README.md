# PintarVerse Pet Visual Registry

This directory is the versioned visual identity archive for every PintarVerse pet.

## Rules

- One stable folder per pet ID.
- Never overwrite an approved revision. Every new capture is stored in a new revision folder.
- A revision must contain actual production-component Three.js renders, not AI concept art or manually repainted images.
- Each revision includes all milestone PNGs, a JSON manifest, and the exact source commit SHA.
- Keep pet identity stable across revisions unless the owner explicitly approves a design change.
- Mark approval status honestly. A generated capture is not automatically owner-approved.
- Never mark a pet visually locked until the owner approves the actual render set.
- If capture fails or a canvas is blank, do not commit placeholder images as valid renders.

## Folder convention

`<pet-id>/README.md` contains the identity lock and change history.

`<pet-id>/revisions/<run-number>-<source-sha>/` contains immutable render captures and a manifest.

The first pet being archived is `pet_dragon_fire`.
