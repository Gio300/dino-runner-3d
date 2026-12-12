#!/usr/bin/env python3
"""Merge the original gray voxel T-rex, a cactus, a pillar, and a low asteroid into OBJs.

The dino and cactus come from the half-resolution Chrome traces in
roblox/src/shared/Sprites.luau (not the unused Blender trex_voxel.glb).
Run from the repo root. If `blender` is on PATH, each OBJ is re-exported
to FBX with normals recalculated.
"""

from __future__ import annotations

import math
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPRITES = ROOT / "roblox" / "src" / "shared" / "Sprites.luau"
OUT = ROOT / "roblox" / "assets"
STRIDE = 0.46


def load_frame(name: str) -> list[str]:
    text = SPRITES.read_text()
    marker = f"\t{name} = {{"
    start = text.index(marker)
    body = text[start:].split("},", 1)[0]
    rows = []
    for line in body.splitlines():
        line = line.strip().strip(",")
        if line.startswith('"') and line.endswith('"'):
            rows.append(line[1:-1])
    if not rows:
        raise SystemExit(f"missing sprite {name}")
    return rows


def boxes_from_rows(rows: list[str]) -> list[tuple[float, float, float, float, float, float]]:
    """Greedy horizontal runs, one box per run. Returns min/max xyz."""
    height = len(rows)
    boxes = []
    depth = STRIDE * 1.6
    for row_index, row in enumerate(rows):
        col = 0
        while col < len(row):
            if row[col] != "#":
                col += 1
                continue
            end = col
            while end < len(row) and row[end] == "#":
                end += 1
            x0 = col * STRIDE
            x1 = end * STRIDE
            y0 = (height - row_index - 1) * STRIDE
            y1 = y0 + STRIDE
            boxes.append((x0, y0, -depth * 0.5, x1, y1, depth * 0.5))
            col = end
    return boxes


def write_obj(path: Path, boxes: list[tuple[float, float, float, float, float, float]]) -> None:
    verts: list[str] = []
    faces: list[str] = []
    for index, (x0, y0, z0, x1, y1, z1) in enumerate(boxes):
        base = index * 8
        corners = [
            (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
            (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1),
        ]
        for corner in corners:
            verts.append(f"v {corner[0]:.4f} {corner[1]:.4f} {corner[2]:.4f}")
        # outward faces, 1-indexed
        quads = [
            (1, 2, 3, 4), (6, 5, 8, 7), (1, 5, 6, 2),
            (4, 3, 7, 8), (1, 4, 8, 5), (2, 6, 7, 3),
        ]
        for quad in quads:
            faces.append("f " + " ".join(str(base + i) for i in quad))
    path.write_text("\n".join(verts + faces) + "\n")


def asteroid_boxes() -> list[tuple[float, float, float, float, float, float]]:
    boxes = []
    for i in range(8):
        ang = i / 8 * math.tau
        rad = 6 + (i % 3)
        x = math.cos(ang) * rad
        z = math.sin(ang) * rad
        y = math.sin(ang * 2) * 2
        s = 2.2 + (i % 2)
        boxes.append((x - s, y - s, z - s, x + s, y + s, z + s))
    boxes.append((-4, -4, -4, 4, 4, 4))
    return boxes


def pillar_boxes() -> list[tuple[float, float, float, float, float, float]]:
    return [(-0.2, 0, -0.2, 0.2, 12, 0.2), (-0.7, 11.6, -0.15, 0.7, 11.9, 0.15)]


def refine_with_blender(obj: Path) -> None:
    blender = shutil.which("blender")
    if not blender:
        return
    fbx = obj.with_suffix(".fbx")
    script = f"""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath={str(obj)!r})
for obj in bpy.context.scene.objects:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.remove_doubles(threshold=0.001)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.fbx(filepath={str(fbx)!r}, use_mesh_modifiers=True, add_leaf_bones=False)
"""
    subprocess.run([blender, "--background", "--python-expr", script], check=False)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = {
        "trex_original_voxel.obj": boxes_from_rows(load_frame("stand")),
        "cactus_small.obj": boxes_from_rows(load_frame("cactusSmall0")),
        "neon_pillar.obj": pillar_boxes(),
        "sky_asteroid.obj": asteroid_boxes(),
    }
    for name, boxes in jobs.items():
        path = OUT / name
        write_obj(path, boxes)
        print(f"wrote {path.name} ({len(boxes)} boxes)")
        refine_with_blender(path)


if __name__ == "__main__":
    main()
