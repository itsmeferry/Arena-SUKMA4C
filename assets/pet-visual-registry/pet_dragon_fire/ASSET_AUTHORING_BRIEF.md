# Naga Api — Production GLB Authoring Brief

Status: production asset not yet authored; do not use the procedural preview as approval.

## Visual source of truth

Use the owner-provided PintarVerse Naga Api evolution board as the visual target:
- Lv.1–2: baby dragon, compact body, very large rounded head, huge glossy teal eyes, tiny soft horns, short rounded legs and paws, small folded membrane wings.
- Lv.3–4: same baby identity; visible crest growth, slightly larger wings, first subtle ember aura.
- Lv.5–7: stronger torso and legs, chest armor and shoulder crystals, longer crest/horns; keep the friendly face.
- Lv.8–10: clear adolescent silhouette, broader layered wings with shaped membranes and visible ribs, developed tail flame, more defined scales.
- Lv.11–14: larger mythic body, expanded wings, luminous wing veins, ornate armor, controlled solar aura.
- Lv.15: unmistakably largest and most elaborate form; broad multi-layer wings, ornate crown, premium chest/shoulder armor, dual halo and controlled flame aura. Face remains cute and recognizable.

## Proportion and silhouette requirements

These are relative visual targets, not arbitrary scale multipliers:
- Starter: head width is visibly larger than torso width; short legs; round belly; compact tail and wings.
- Youngling: head and wing growth are visible in silhouette, not only through added jewelry.
- Awakened: torso volume, shoulder mass, leg thickness, and tail length visibly increase.
- Ascendant: wing span becomes a defining silhouette feature; membrane has multiple lobes and curved finger bones.
- Mythic: body becomes taller and more athletic; armor integrates into the body rather than floating as separate objects.
- Ultimate: largest height and footprint, layered wing silhouette, developed horns/crest, articulated tail, and coherent premium armor.

Never scale the same mesh uniformly as the only form of evolution. Each milestone must change at least the body silhouette, wing silhouette, and one species-specific feature.

## Required Blender scene and rig

- Canonical unit: meters; +Y up; pet faces +Z.
- Named armature: NagaApi_Rig.
- Root and body chain: root, pelvis, spine_01, spine_02, neck, head, jaw.
- Limbs: front_leg.L/R and hind_leg.L/R, with upper/lower/paw bones as appropriate.
- Wings: wing_root.L/R, wing_mid.L/R, wing_tip.L/R, with membrane weights and controlled deformation.
- Tail: tail_01 through tail_04 plus tail_tip.
- Facial rig: eye aim controls and jaw; blink via shape keys or bones.
- Ground-contact paw placement must be checked in neutral idle and landing.

## Required shape keys / stage variants

Use authored mesh variants or shape keys for meaningful silhouette changes:
- Growth_Youngling
- Growth_Awakened
- Growth_Ascendant
- Growth_Mythic
- Growth_Ultimate
- Optional facial keys: Blink, Smile, Mouth_Open, Cheek_Puff.

If stage-specific GLBs are exported, each must share compatible naming, forward axis, scale, ground offset, and material semantics. Do not force incompatible rigs into one animation contract.

## PBR material and texture set

- Body: layered red/orange scales with roughness variation and soft specular response.
- Belly/muzzle: warm cream/gold, softer roughness.
- Horns/claws: warm ivory/gold, not sharp horror styling.
- Armor: metallic gold with restrained roughness variation.
- Wing membrane: translucent-looking but opaque PBR shading; use emissive accents sparingly.
- Emissive maps reserved for wing veins, crest gems, and aura attachments.
- Bake normal/ambient-occlusion details where useful.
- Ship KTX2/Basis Universal textures with mobile-appropriate dimensions and mipmaps.

## Required animation clips

- Idle_Grounded
- Blink
- Breath
- Tail_Sway
- Wing_Flap_Grounded
- Walk
- Land
- Cheer
- Evolution_Flourish

Wings may flap in place but the idle root/paws remain grounded. No continuous levitation or flight idle.

## Export and validation

- Export glTF 2.0 binary GLB.
- Include skinning, animation clips, morph targets and PBR materials.
- Provide LOD0 / LOD1 / LOD2 with documented triangle budgets.
- Use Meshopt compression for geometry; KTX2/Basis for textures.
- Validate with glTF Validator and load through the PintarVerse GLB runtime.
- Capture the exact exported GLB through the production Three.js renderer.
- Compare all six levels side-by-side with the approved reference before archiving.
- Android validation includes frame time, memory, thermal behavior, load time, and WebGL context-loss recovery.

## Approval gate

No GLB revision becomes the official Naga Api visual identity until the owner approves its six production renders. The current procedural dragon is a temporary fallback only.
