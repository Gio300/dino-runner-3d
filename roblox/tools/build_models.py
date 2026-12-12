#!/usr/bin/env python3
"""Write Rojo .model.json instances for the Tron stage, voxel dino, and templates.

Parts only (no meshes), so `rojo serve` can sync them into Studio edit mode.
Run from anywhere. Reads roblox/src/shared/Sprites.luau.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "src" / "shared" / "Sprites.luau"
OUT = ROOT / "models"

STRIDE = 0.46
GAP = 0.05
DEPTH = 1.15
SEG_LEN = 96
SEG_WIDTH = 90

DINO = (186 / 255, 186 / 255, 192 / 255)
EYE = (14 / 255, 14 / 255, 16 / 255)
NEON = (236 / 255, 244 / 255, 255 / 255)
GROUND = (2 / 255, 2 / 255, 4 / 255)
OBSTACLE = (6 / 255, 6 / 255, 8 / 255)
ASTEROID = (120 / 255, 32 / 255, 18 / 255)
ASTEROID_CORE = (28 / 255, 8 / 255, 6 / 255)

# Edit-mode sky position. RenderAdapter uses the same offset at the start
# of a run (ahead 240, up 145, left 130) so Play does not pop the asteroid.
ASTEROID_AT = (240, 145, 130)

EYES = {
    "stand": (15, 2),
    "run1": (15, 2),
    "run2": (15, 2),
    "duck1": (23, 2),
    "duck2": (23, 2),
}
DINO_FRAMES = ("stand", "run1", "run2", "duck1", "duck2")
OBSTACLE_FRAMES = (
    "cactusSmall0",
    "cactusSmall2",
    "cactusSmall4",
    "cactusLarge0",
    "cactusLarge2",
    "cactusLarge4",
    "bird1",
    "bird2",
)


def load_frames() -> dict[str, list[str]]:
    text = SPRITES.read_text()
    body = text.split("Sprites.frames = {", 1)[1].split("\n}\n", 1)[0]
    frames: dict[str, list[str]] = {}
    name = None
    rows: list[str] = []
    for line in body.splitlines():
        stripped = line.strip()
        if stripped.endswith("= {"):
            if name:
                frames[name] = rows
            name = stripped.split("=", 1)[0].strip()
            rows = []
            continue
        if stripped.startswith('"') and stripped.endswith('",') or stripped.endswith('"'):
            rows.append(stripped.strip(",").strip('"'))
    if name:
        frames[name] = rows
    return frames


def cf(x: float, y: float, z: float) -> list[float]:
    return [round(x, 4), round(y, 4), round(z, 4), 1, 0, 0, 0, 1, 0, 0, 0, 1]


def part(name: str, size: tuple[float, float, float], position: tuple[float, float, float], color, material: str, transparency: float = 0) -> dict:
    props = {
        "Anchored": True,
        "CanCollide": False,
        "CanQuery": False,
        "CanTouch": False,
        "CastShadow": False,
        "Size": [round(n, 4) for n in size],
        "CFrame": cf(*position),
        "Color": [round(c, 5) for c in color],
        "Material": material,
        "TopSurface": "Smooth",
        "BottomSurface": "Smooth",
    }
    if transparency:
        props["Transparency"] = round(transparency, 3)
    return {"name": name, "className": "Part", "properties": props}


def highlight(name: str, color, transparency: float = 0.18) -> dict:
    return {
        "name": name,
        "className": "Highlight",
        "properties": {
            "FillTransparency": 1,
            "OutlineColor": [round(c, 5) for c in color],
            "OutlineTransparency": transparency,
            "DepthMode": "Occluded",
        },
    }


def model(children: list, pivot: tuple[float, float, float] | None = None) -> dict:
    node = {"className": "Model", "children": children}
    if pivot is not None:
        node["properties"] = {"WorldPivot": cf(*pivot)}
    return node


def shift(node: dict, dx: float, dy: float, dz: float) -> None:
    props = node.get("properties") or {}
    frame = props.get("CFrame")
    if frame:
        frame[0] = round(frame[0] + dx, 4)
        frame[1] = round(frame[1] + dy, 4)
        frame[2] = round(frame[2] + dz, 4)
    for child in node.get("children") or []:
        shift(child, dx, dy, dz)


def dino_model(rows: list[str], eye: tuple[int, int] | None) -> dict:
    n_rows = len(rows)
    children = []
    for row_index, row in enumerate(rows, start=1):
        for col, cell in enumerate(row, start=1):
            if cell != "#":
                continue
            children.append(
                part(
                    "Voxel",
                    (STRIDE - GAP, STRIDE - GAP, DEPTH),
                    ((col - 0.5) * STRIDE, (n_rows - row_index + 0.5) * STRIDE, 0),
                    DINO,
                    "SmoothPlastic",
                )
            )
    if eye:
        col, row_index = eye
        children.append(
            part(
                "Eye",
                (STRIDE * 0.62, STRIDE * 0.62, STRIDE * 0.38),
                (
                    (col - 0.5) * STRIDE,
                    (n_rows - row_index + 0.5) * STRIDE,
                    DEPTH * 0.5 + STRIDE * 0.1,
                ),
                EYE,
                "SmoothPlastic",
            )
        )
    children.append(highlight("DinoOutline", (1, 1, 1), 0.18))
    return model(children, (0, 0, 0))


def obstacle_model(rows: list[str]) -> dict:
    n_rows = len(rows)
    children = []
    for row_index, row in enumerate(rows, start=1):
        col = 0
        while col < len(row):
            if row[col] != "#":
                col += 1
                continue
            start = col
            while col < len(row) and row[col] == "#":
                col += 1
            count = col - start
            width = count * STRIDE - GAP
            height = STRIDE - GAP
            position = (((start + col) * 0.5 - 0.5) * STRIDE, (n_rows - row_index + 0.5) * STRIDE, 0)
            children.append(part("Glow", (width, height, DEPTH), position, NEON, "Neon"))
            children.append(
                part(
                    "Fill",
                    (max(width - 0.16, 0.08), max(height - 0.16, 0.08), max(DEPTH - 0.22, 0.08)),
                    position,
                    OBSTACLE,
                    "SmoothPlastic",
                )
            )
    return model(children, (0, 0, 0))


def neon(name: str, size, position, transparency: float) -> dict:
    # Floor lines were a fraction of a stud wide and nearly invisible in edit mode.
    # Keep the long axis, thicken the other horizontal axis and the height, sit
    # floor pieces on y = 0.07, and don't let them fade past 0.15.
    sx, sy, sz = size
    longest = max(sx, sy, sz)
    if sx < longest:
        sx = max(sx, 0.35)
    if sz < longest:
        sz = max(sz, 0.35)
    sy = max(sy, 0.12)
    x, y, z = position
    if y < 0.5:
        y = 0.07
    transparency = min(transparency, 0.15)
    return part(name, (sx, sy, sz), (x, y, z), NEON, "Neon", transparency)


def segment_children() -> list:
    half = SEG_WIDTH * 0.5
    children = [
        part("Ground", (SEG_LEN, 1.6, SEG_WIDTH), (SEG_LEN * 0.5, -0.8, 0), GROUND, "SmoothPlastic")
    ]
    z = -half + 6
    while z <= half - 6 + 1e-6:
        children.append(neon("GridLine", (SEG_LEN, 0.05, 0.08), (SEG_LEN * 0.5, 0.03, z), 0.42))
        z += 8
    x = 8
    while x <= SEG_LEN - 1 + 1e-6:
        children.append(neon("GridCross", (0.08, 0.05, SEG_WIDTH), (x, 0.035, 0), 0.62))
        x += 8
    children.append(neon("EdgeLeft", (SEG_LEN, 0.1, 0.14), (SEG_LEN * 0.5, 0.08, half - 1.4), 0.08))
    children.append(neon("EdgeRight", (SEG_LEN, 0.1, 0.14), (SEG_LEN * 0.5, 0.08, -half + 1.4), 0.2))
    x = 18
    while x <= SEG_LEN + 1e-6:
        children.append(neon("Pylon", (0.16, 18, 0.16), (x, 9, -half + 5), 0.18))
        children.append(neon("PylonCap", (1.1, 0.12, 0.12), (x, 17.2, -half + 5), 0.28))
        x += 32
    for mote in ((22, 7, -28), (48, 12, -24), (74, 5.5, -31)):
        children.append(neon("Mote", (0.55, 0.55, 0.55), mote, 0.1))
    return children


def corner_children(sign: float) -> list:
    """Bend at the origin. Incoming arm runs toward -X. Outgoing arm runs toward sign * Z."""
    arm = 64
    half = SEG_WIDTH * 0.5
    out_center = sign * (half + arm * 0.5 + 0.25)
    children = [
        part("Incoming", (arm, 1.6, SEG_WIDTH), (-arm * 0.5, -0.8, 0), GROUND, "SmoothPlastic"),
        part("Outgoing", (SEG_WIDTH, 1.6, arm), (0, -0.8, out_center), GROUND, "SmoothPlastic"),
    ]
    children.append(neon("EdgeInLeft", (arm, 0.1, 0.14), (-arm * 0.5, 0.08, half - 1.4), 0.08))
    children.append(neon("EdgeInRight", (arm, 0.1, 0.14), (-arm * 0.5, 0.08, -half + 1.4), 0.2))
    # Outer rail of the outgoing arm (the far side from the incoming road).
    outer = sign * (half + arm - 1.4)
    children.append(neon("EdgeOut", (0.14, 0.1, arm), (sign * (half - 1.4), 0.08, out_center), 0.08))
    children.append(neon("EdgeOutFar", (SEG_WIDTH, 0.1, 0.14), (0, 0.08, outer), 0.12))
    z = -half + 10
    while z <= half - 10:
        children.append(neon("GridIn", (arm, 0.05, 0.08), (-arm * 0.5, 0.03, z), 0.45))
        z += 12
    x = -half + 10
    while x <= half - 10:
        children.append(neon("GridOut", (0.08, 0.05, arm), (x, 0.035, out_center), 0.5))
        x += 12
    children.append(neon("CornerPylon", (0.2, 16, 0.2), (-half + 6, 8, sign * (half - 6)), 0.15))
    return children


def asteroid_children() -> list:
    lumps = [
        (-8, -6, -7, 14, 12, 12),
        (10, 4, -2, 16, 14, 13),
        (-14, 6, 4, 12, 11, 12),
        (2, -10, 8, 13, 10, 11),
        (6, 8, 10, 11, 9, 10),
        (-6, 2, -14, 12, 10, 9),
        (16, -4, 6, 10, 12, 9),
        (-18, -2, -4, 9, 8, 10),
    ]
    children = []
    for index, (x, y, z, sx, sy, sz) in enumerate(lumps):
        children.append(part(f"Shell{index}", (sx, sy, sz), (x, y, z), ASTEROID, "Neon", 0.08))
        children.append(
            part(
                f"Core{index}",
                (max(sx - 3.5, 2), max(sy - 3.5, 2), max(sz - 3.5, 2)),
                (x, y, z),
                ASTEROID_CORE,
                "SmoothPlastic",
            )
        )
    children.append(highlight("SkyOutline", (1, 0.35, 0.16), 0.05))
    return children


def stage_model(frames: dict[str, list[str]]) -> dict:
    children = []
    children.append(part("Floor", (120, 1.6, SEG_WIDTH), (52, -0.8, 0), GROUND, "SmoothPlastic"))
    # Left turn at the end of the starting straight. Branch begins where the floor's +Z edge ends.
    children.append(part("Branch", (SEG_WIDTH, 1.6, 72), (100, -0.8, 81.3), GROUND, "SmoothPlastic"))
    half = SEG_WIDTH * 0.5
    z = -half + 8
    while z <= half - 8:
        children.append(neon("GridLine", (120, 0.05, 0.08), (52, 0.03, z), 0.4))
        z += 8
    x = 8
    while x <= 104:
        children.append(neon("GridCross", (0.08, 0.05, SEG_WIDTH), (x, 0.035, 0), 0.6))
        x += 8
    children.append(neon("EdgeLeft", (120, 0.12, 0.16), (52, 0.1, half - 1.2), 0.05))
    children.append(neon("EdgeRight", (120, 0.12, 0.16), (52, 0.1, -half + 1.2), 0.12))
    children.append(neon("BranchEdge", (0.16, 0.12, 72), (100 + half - 1.2, 0.1, 81.3), 0.05))
    children.append(neon("BranchEnd", (SEG_WIDTH, 0.12, 0.16), (100, 0.1, 81.3 + 36 - 1.2), 0.08))
    for px in (24, 56, 88):
        children.append(neon("Pylon", (0.18, 18, 0.18), (px, 9, -half + 5), 0.15))
        children.append(neon("PylonCap", (1.2, 0.14, 0.14), (px, 17.4, -half + 5), 0.25))
    children.append(neon("Mote", (0.6, 0.6, 0.6), (30, 8, -26), 0.08))
    children.append(neon("Mote", (0.45, 0.45, 0.45), (70, 12, -22), 0.12))

    # Flush pad under the dino, plus a bright rim so the start reads in edit mode.
    children.append(part("StartPlatform", (16, 0.08, 14), (5.1, -0.02, 0), (0.02, 0.02, 0.03), "SmoothPlastic"))
    children.append(neon("StartRimX", (16.4, 0.08, 0.12), (5.1, 0.1, 7), 0.02))
    children.append(neon("StartRimX2", (16.4, 0.08, 0.12), (5.1, 0.1, -7), 0.02))
    children.append(neon("StartRimZ", (0.12, 0.08, 14), (-2.9, 0.1, 0), 0.02))
    children.append(neon("StartRimZ2", (0.12, 0.08, 14), (13.1, 0.1, 0), 0.02))

    spawn = part("StartSpawn", (10, 0.28, 7), (5.1, 0.12, -12), (0.85, 0.9, 1), "Neon", 0.55)
    spawn["className"] = "SpawnLocation"
    spawn["properties"]["Neutral"] = True
    spawn["properties"]["Duration"] = 0
    spawn["properties"]["Enabled"] = True
    spawn["properties"]["AllowTeamChangeOnTouch"] = False
    children.append(spawn)

    cactus = obstacle_model(frames["cactusSmall0"])
    shift(cactus, 34, 0, 6)
    cactus_node = {"name": "PreviewCactus", **cactus}
    bird = obstacle_model(frames["bird1"])
    shift(bird, 56, 4.8, -8)
    bird_node = {"name": "PreviewBird", **bird}
    children.append(cactus_node)
    children.append(bird_node)

    light = part("StageLight", (0.4, 0.4, 0.4), (6, 9, 8), (1, 1, 1), "SmoothPlastic", 1)
    light["children"] = [
        {
            "name": "Glow",
            "className": "PointLight",
            "properties": {
                "Brightness": 1.5,
                "Range": 40,
                "Color": [0.84, 0.9, 1],
                "Shadows": False,
            },
        }
    ]
    children.append(light)
    return model(children, (8, 2, 0))


def write(path: Path, node: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(node, indent=2) + "\n")
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)")


def main() -> None:
    frames = load_frames()
    missing = [name for name in (*DINO_FRAMES, *OBSTACLE_FRAMES) if name not in frames]
    if missing:
        raise SystemExit(f"missing sprites: {missing}")

    write(OUT / "Dino.model.json", dino_model(frames["stand"], EYES["stand"]))
    sky = model(asteroid_children(), ASTEROID_AT)
    for child in sky["children"]:
        shift(child, *ASTEROID_AT)
    write(OUT / "SkyAsteroid.model.json", sky)
    write(OUT / "Stage.model.json", stage_model(frames))

    for name in DINO_FRAMES:
        write(OUT / "Templates" / "Dino" / f"{name}.model.json", dino_model(frames[name], EYES.get(name)))
    for name in OBSTACLE_FRAMES:
        write(OUT / "Templates" / "Obstacles" / f"{name}.model.json", obstacle_model(frames[name]))
    write(OUT / "Templates" / "Track" / "Segment.model.json", model(segment_children(), (0, 0, 0)))
    write(OUT / "Templates" / "Track" / "CornerLeft.model.json", model(corner_children(1), (0, 0, 0)))
    write(OUT / "Templates" / "Track" / "CornerRight.model.json", model(corner_children(-1), (0, 0, 0)))
    write(OUT / "Templates" / "SkyAsteroid.model.json", model(asteroid_children(), (0, 0, 0)))


if __name__ == "__main__":
    main()
