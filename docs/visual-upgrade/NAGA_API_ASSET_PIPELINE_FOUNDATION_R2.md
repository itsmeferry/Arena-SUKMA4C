# Naga Api Asset Pipeline Foundation — R2

Status: foundation correction in development; visual owner review is still pending.

## Why R1 was rejected

R1 mixed coordinate conventions. The character rig and body parts were authored with Y as the up axis, while the Blender render stage and pedestal used Z-up assumptions. The exported GLB was re-imported into a Z-up Blender scene, but the camera and pedestal were still positioned as if Y were vertical. This produced a sideways character and a pedestal behind it.

R1 also used a permissive CI gate that checked file existence, size, and GLB header only. That did not establish that the GLB contained the expected anatomy, skeleton, animations, morph targets, or a valid stage-specific asset.

## R2 foundation corrections

- Keep the existing authored local character convention, but rotate the complete rig once into Blender Z-up before export.
- Export through the glTF Y-up conversion and declare the resulting GLB as Y-up, +Z forward.
- Re-import the exported GLB for preview; frame the camera from its actual mesh bounds and place the pedestal beneath the measured feet.
- Apply each stage's growth factor to the complete rig, not only to selected spheres. The six stage files therefore have distinct full-character scale.
- Preserve R1 assets as historical review output. R2 is written to a new revision directory.

## Structural quality gates

The R2 validator checks each of the six GLBs for:
- valid GLB 2.0 header and JSON chunk;
- separate mesh parts and required anatomy nodes;
- a skin with a minimum joint count;
- exported animation clips;
- multiple PBR materials;
- at least one exported morph target;
- unique binary output per evolution stage;
- valid 900×900 PNG preview.

The existing basic file checks remain in place as an earlier workflow step.

## What R2 does not claim yet

These changes correct coordinate handling, stage scale, render framing, and minimum structural validation. They do not yet constitute a final production creature or a full professional character pipeline. Remaining work includes custom sculpted anatomy, anatomically articulated wing membranes and bones, proper multi-influence skin weights, per-stage silhouette/accessory design, authored texture maps, animation review, LOD generation, texture compression, and Android runtime profiling.

## Approval rule

Do not integrate R2 into RawatPet and do not mark Naga Api complete until the actual R2 PNGs have been inspected and approved by the owner. A green CI result means the automated structural checks passed; it is not visual approval.
