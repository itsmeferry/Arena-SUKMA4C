#!/usr/bin/env python3
"""Structural quality gates for exported Naga Api GLB assets.

This validator intentionally checks more than file existence: valid GLB chunks,
a usable skin, named anatomy, animation clips, morph targets, PBR materials,
unique stage outputs and valid render PNGs.
"""
import hashlib
import json
import os
import struct
import sys

ROOT = os.environ.get(
    "PET_ASSET_OUT",
    "assets/pet-visual-registry/pet_dragon_fire/revisions/naga-api-production-r2",
)
STAGES = {
    1: "starter",
    3: "youngling",
    5: "awakened",
    8: "ascendant",
    11: "mythic",
    15: "ultimate",
}


def fail(message):
    raise SystemExit("ASSET_VALIDATION_FAILED: " + message)


def read_glb(path):
    data = open(path, "rb").read()
    if len(data) < 20:
        fail(f"GLB too small: {path}")
    magic, version, total = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2 or total != len(data):
        fail(f"Invalid GLB header/length: {path}")
    json_len, json_type = struct.unpack_from("<II", data, 12)
    if json_type != 0x4E4F534A or 20 + json_len > len(data):
        fail(f"Missing GLB JSON chunk: {path}")
    try:
        doc = json.loads(data[20:20 + json_len].decode("utf-8").rstrip(" \\t\\r\\n\\0"))
    except Exception as exc:
        fail(f"Invalid GLB JSON chunk {path}: {exc}")
    return data, doc


def validate_stage(stage, label, item, hashes):
    model_path = os.path.join(ROOT, item["model"])
    if not os.path.isfile(model_path):
        fail(f"Missing model: {model_path}")
    data, doc = read_glb(model_path)
    digest = hashlib.sha256(data).hexdigest()
    if digest in hashes:
        fail(f"Stage {stage} duplicates another stage GLB")
    hashes.add(digest)

    meshes = doc.get("meshes", [])
    skins = doc.get("skins", [])
    animations = doc.get("animations", [])
    materials = doc.get("materials", [])
    nodes = doc.get("nodes", [])
    node_names = {node.get("name", "") for node in nodes}
    if len(meshes) < 18:
        fail(f"Stage {stage} has too few separate mesh parts: {len(meshes)}")
    if not skins or len(skins[0].get("joints", [])) < 12:
        fail(f"Stage {stage} has no usable character skeleton")
    if len(animations) < 5:
        fail(f"Stage {stage} exports too few animation clips: {len(animations)}")
    if len(materials) < 5:
        fail(f"Stage {stage} is missing PBR material variety")
    required = {"Body_Core", "Head", "Wing_L", "Wing_R"}
    missing = required - node_names
    if missing:
        fail(f"Stage {stage} is missing anatomy nodes: {sorted(missing)}")
    morph_count = sum(
        len(primitive.get("targets", []))
        for mesh in meshes
        for primitive in mesh.get("primitives", [])
    )
    if morph_count < 1:
        fail(f"Stage {stage} has no exported morph target")

    image_path = os.path.join(ROOT, f"level-{stage:02d}-{label}.png")
    if not os.path.isfile(image_path):
        fail(f"Missing preview: {image_path}")
    png = open(image_path, "rb").read(24)
    if len(png) < 24 or png[:8] != b"\\x89PNG\\r\\n\\x1a\\n":
        fail(f"Invalid PNG preview: {image_path}")
    width, height = struct.unpack(">II", png[16:24])
    if (width, height) != (900, 900):
        fail(f"Unexpected preview dimensions {width}x{height}: {image_path}")

    print(
        f"PASS level={stage} meshes={len(meshes)} joints={len(skins[0]['joints'])} "
        f"animations={len(animations)} materials={len(materials)} morphs={morph_count}"
    )


def main():
    manifest_path = os.path.join(ROOT, "manifest.json")
    if not os.path.isfile(manifest_path):
        fail("manifest.json missing")
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    if manifest.get("schemaVersion") != 2:
        fail("Expected manifest schemaVersion 2")
    if manifest.get("upAxis") != "+Y" or manifest.get("forwardAxis") != "+Z":
        fail("GLB axis metadata must declare Y-up and +Z forward")
    if manifest.get("revision") != "naga-api-production-r2":
        fail("Unexpected revision identifier")
    stages = manifest.get("stages", {})
    if set(stages) != {str(stage) for stage in STAGES}:
        fail(f"Expected six evolution stages, got {sorted(stages)}")

    hashes = set()
    for stage, label in STAGES.items():
        validate_stage(stage, label, stages[str(stage)], hashes)
    print("NAGA_API_R2_STRUCTURAL_VALIDATION_PASSED")


if __name__ == "__main__":
    main()
