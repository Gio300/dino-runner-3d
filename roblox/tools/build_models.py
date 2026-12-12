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
# Ice blue, not pure white, so bloom outlines the world without blowing it out.
ICE = (0.55, 0.86, 1.0)
ICE_DIM = (0.32, 0.58, 0.82)
NEON = ICE
GROUND = (0.03, 0.032, 0.045)
SHOULDER = (0.015, 0.016, 0.022)
OBSTACLE = (0.012, 0.014, 0.02)
DARK = (0.018, 0.02, 0.028)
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
    children.append(highlight("DinoOutline", (0.72, 0.88, 1), 0.4))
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
            children.append(part("Glow", (width, height, DEPTH), position, ICE, "Neon", 0.04))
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



# Raised lane. Top of the bed is y = 0 so the voxel dino stands on it.
LANE_W = 28.0
LANE_HALF = LANE_W * 0.5


def glow(name: str, size, position, transparency: float = 0.06, color=ICE) -> dict:
    return part(name, size, position, color, "Neon", transparency)


def lane_pieces(name: str, x0: float, length: float, dash: bool = True) -> list:
    """A raised bed, shoulder, ice rails, and center dashes. Local or world X."""
    cx = x0 + length * 0.5
    children = [
        part(f"{name}Bed", (length, 1.6, LANE_W), (cx, -0.8, 0), GROUND, "SmoothPlastic"),
        part(f"{name}Shoulder", (length, 0.7, LANE_W + 10), (cx, -1.85, 0), SHOULDER, "SmoothPlastic"),
        glow(f"{name}RailL", (length, 0.7, 0.45), (cx, 0.48, LANE_HALF + 0.35), 0.02),
        glow(f"{name}RailR", (length, 0.7, 0.45), (cx, 0.48, -(LANE_HALF + 0.35)), 0.02),
    ]
    if dash:
        x = x0 + 3
        while x < x0 + length - 2:
            children.append(glow(f"{name}Dash", (2.6, 0.1, 0.42), (x + 1.3, 0.08, 0), 0.04))
            x += 8
    return children


def lamp_post(name: str, x: float, z: float) -> list:
    side = 1 if z >= 0 else -1
    return [
        part(f"{name}Pole", (0.45, 11, 0.45), (x, 5.5, z), DARK, "SmoothPlastic"),
        glow(f"{name}Edge", (0.16, 11, 0.16), (x, 5.5, z + side * 0.28), 0.08, ICE_DIM),
        glow(f"{name}Head", (1.4, 0.28, 1.4), (x, 11.1, z), 0.0),
    ]


def tower(name: str, x: float, z: float, w: float, d: float, h: float) -> list:
    inner = -1 if z >= 0 else 1
    body = part(f"{name}Body", (w, h, d), (x, h * 0.5, z), DARK, "SmoothPlastic")
    kids = [body]
    for sx in (-1, 1):
        kids.append(glow(f"{name}Post", (0.3, h + 0.4, 0.3), (x + sx * w * 0.5, h * 0.5, z + inner * d * 0.5), 0.1, ICE_DIM))
    strips = 3 if h > 40 else 2
    for i in range(strips):
        yy = h * (0.28 + 0.22 * i)
        kids.append(glow(f"{name}Win", (w * 0.62, 0.22, 0.18), (x, yy, z + inner * (d * 0.5 + 0.08)), 0.12))
    return kids


FONT = {
    "D": ["###.", "#..#", "#..#", "#..#", "###."],
    "I": ["###", ".#.", ".#.", ".#.", "###"],
    "N": ["#..#", "##.#", "#.##", "#..#", "#..#"],
    "O": [".##.", "#..#", "#..#", "#..#", ".##."],
    "R": ["###.", "#..#", "###.", "#.#.", "#..#"],
    "U": ["#..#", "#..#", "#..#", "#..#", ".##."],
    "E": ["####", "#...", "###.", "#...", "####"],
    " ": ["..", "..", "..", "..", ".."],
}


def sign_glyphs(text: str, x: float, y: float, z_center: float, cell: float = 0.42) -> list:
    """Block letters on the face toward -X. Text runs along +Z."""
    rows = 5
    glyphs = [FONT[ch] for ch in text]
    width = sum(len(g[0]) * cell for g in glyphs) + cell * (len(glyphs) - 1) * 0.7
    z = z_center - width * 0.5
    children = []
    for glyph in glyphs:
        gw = len(glyph[0]) * cell
        for row, line in enumerate(glyph):
            for col, bit in enumerate(line):
                if bit != "#":
                    continue
                children.append(
                    glow(
                        "Glyph",
                        (0.28, cell * 0.82, cell * 0.82),
                        (x, y + (rows - 1 - row) * cell, z + (col + 0.5) * cell),
                        0.0,
                    )
                )
        z += gw + cell * 0.7
    return children


def gate_model() -> dict:
    children = []
    for z in (LANE_HALF + 1.2, -(LANE_HALF + 1.2)):
        children.append(part("Pillar", (1.6, 16, 1.6), (-4.2, 8, z), DARK, "SmoothPlastic"))
        children.append(glow("PillarEdge", (0.28, 16.4, 0.28), (-4.2, 8, z), 0.05))
    children.append(part("Beam", (1.8, 1.15, LANE_W + 4.5), (-4.2, 15.6, 0), DARK, "SmoothPlastic"))
    children.append(glow("BeamEdge", (1.9, 0.18, LANE_W + 4.8), (-4.2, 16.2, 0), 0.02))
    children.append(part("SignBoard", (0.35, 2.7, 16.5), (-5.15, 13.15, 0), (0.01, 0.012, 0.018), "SmoothPlastic"))
    children.extend(sign_glyphs("DINO RUNNER", -5.4, 12.15, 0))
    # Dark start pad. The old neon SpawnLocation read as a white tile.
    children.append(part("StartPad", (14, 0.12, 12), (5.2, 0.06, 0), (0.04, 0.045, 0.06), "SmoothPlastic"))
    children.append(glow("StartRimL", (14.2, 0.14, 0.28), (5.2, 0.14, 6), 0.05))
    children.append(glow("StartRimR", (14.2, 0.14, 0.28), (5.2, 0.14, -6), 0.05))
    children.append(glow("StartLine", (0.35, 0.12, LANE_W - 1), (1.2, 0.1, 0), 0.0))
    spawn = part("StartSpawn", (8, 0.2, 6), (5.2, 0.02, 0), (0.05, 0.06, 0.08), "SmoothPlastic", 0.35)
    spawn["className"] = "SpawnLocation"
    spawn["properties"].update({
        "Neutral": True,
        "Duration": 0,
        "Enabled": True,
        "AllowTeamChangeOnTouch": False,
    })
    children.append(spawn)
    light = part("KeyLight", (0.4, 0.4, 0.4), (2, 9, -12), (1, 1, 1), "SmoothPlastic", 1)
    light["children"] = [{
        "name": "Glow",
        "className": "PointLight",
        "properties": {
            "Brightness": 2.4,
            "Range": 42,
            "Color": [0.72, 0.86, 1],
            "Shadows": False,
        },
    }]
    children.append(light)
    return model(children, (-4, 8, 0))


def runway_model() -> dict:
    children = lane_pieces("Straight", -18, 210)
    x = -8
    while x <= 176:
        children.extend(lamp_post("Post", x, LANE_HALF + 4.5))
        children.extend(lamp_post("Post", x + 12, -(LANE_HALF + 4.5)))
        x += 28
    return model(children, (80, 0, 0))


def preview_model(frames: dict[str, list[str]]) -> dict:
    spots = (
        ("cactusSmall0", 36, 0, 0),
        ("cactusLarge0", 68, 0, -4.5),
        ("cactusSmall2", 104, 0, 3.5),
        ("bird1", 132, 4.6, -2),
    )
    children = []
    for index, (sprite, x, y, z) in enumerate(spots):
        node = obstacle_model(frames[sprite])
        shift(node, x, y, z)
        children.append({"name": f"Preview{index}", **node})
    return model(children, (80, 0, 0))


def segment_children() -> list:
    children = lane_pieces("Seg", 0, SEG_LEN)
    for x in (16, 48, 80):
        children.extend(lamp_post("Post", x, LANE_HALF + 4.5))
    children.extend(tower("NearA", 28, 26, 8, 7, 24))
    children.extend(tower("NearB", 70, -30, 10, 8, 32))
    children.extend(tower("Mid", 50, 52, 14, 10, 48))
    # Floating voxel junk that scrolls past with the lane.
    for spec in ((18, 6.5, 18, 1.2), (44, 9, -20, 0.8), (78, 5.5, 22, 1.5), (60, 14, -36, 0.7)):
        x, y, z, s = spec
        children.append(part("Debris", (s, s, s), (x, y, z), DARK, "SmoothPlastic"))
        children.append(glow("DebrisEdge", (s * 1.05, 0.12, 0.12), (x, y + s * 0.35, z), 0.05))
    return children


def corner_children(sign: float) -> list:
    arm = 56
    out_center = sign * (LANE_HALF + arm * 0.5 + 0.3)
    children = [
        part("Incoming", (arm, 1.6, LANE_W), (-arm * 0.5, -0.8, 0), GROUND, "SmoothPlastic"),
        part("Outgoing", (LANE_W, 1.6, arm), (0, -0.8, out_center), GROUND, "SmoothPlastic"),
        part("InShoulder", (arm, 0.7, LANE_W + 10), (-arm * 0.5, -1.85, 0), SHOULDER, "SmoothPlastic"),
        part("OutShoulder", (LANE_W + 10, 0.7, arm), (0, -1.85, out_center), SHOULDER, "SmoothPlastic"),
    ]
    children.append(glow("RailInL", (arm, 0.7, 0.45), (-arm * 0.5, 0.48, LANE_HALF + 0.35)))
    children.append(glow("RailInR", (arm, 0.7, 0.45), (-arm * 0.5, 0.48, -(LANE_HALF + 0.35))))
    children.append(glow("RailOut", (0.45, 0.7, arm), (sign * (LANE_HALF + 0.35), 0.48, out_center)))
    children.append(glow("RailOutFar", (LANE_W, 0.18, 0.4), (0, 0.2, sign * (LANE_HALF + arm - 0.4))))
    children.extend(lamp_post("BendPost", -8, sign * (LANE_HALF + 4.5)))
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
    children.append(highlight("SkyOutline", (1, 0.42, 0.22), 0.08))
    return children


def world_model() -> dict:
    children = [
        part("Void", (520, 1.2, 520), (40, -6, 0), (0.005, 0.006, 0.01), "SmoothPlastic"),
    ]
    # Horizon and mountain silhouettes, two depths.
    for z, height, shade in ((150, 22, DARK), (-158, 18, (0.012, 0.014, 0.02)), (210, 36, (0.01, 0.011, 0.016))):
        children.append(part("Ridge", (280, height, 26), (70, height * 0.35, z), shade, "SmoothPlastic"))
        children.append(glow("Horizon", (300, 0.35, 0.4), (70, height * 0.72, z), 0.15, ICE_DIM))
    peaks = ((20, 150, 34, 16), (90, 168, 48, 22), (160, 146, 28, 14), (40, -150, 40, 18), (130, -170, 52, 20))
    for x, z, w, h in peaks:
        children.append(part("Peak", (w, h, 14), (x, h * 0.4, z), DARK, "SmoothPlastic"))
    # Skyline rings. Near, mid, far.
    near = ((24, 22, 9, 7, 26), (78, -24, 11, 8, 34), (140, 26, 8, 8, 22), (176, -28, 12, 7, 30))
    mid = ((16, 48, 16, 12, 52), (96, -56, 18, 14, 64), (168, 54, 14, 11, 44))
    far = ((40, 96, 22, 16, 88), (120, -102, 26, 18, 110), (190, 108, 20, 14, 76))
    for index, (x, z, w, d, h) in enumerate(near + mid + far):
        children.extend(tower(f"Tower{index}", x, z, w, d, h))
    sun = part("Sun", (22, 22, 22), (150, 68, -78), ICE, "Neon", 0.18)
    sun["properties"]["Shape"] = "Ball"
    children.append(sun)
    children.append(glow("SunRing", (0.5, 0.4, 34), (146, 84, -78), 0.25, ICE_DIM))
    children.append(glow("SunRingB", (0.5, 0.4, 34), (146, 52, -78), 0.25, ICE_DIM))
    children.append(glow("SunRingL", (0.5, 34, 0.4), (146, 68, -61), 0.25, ICE_DIM))
    children.append(glow("SunRingR", (0.5, 34, 0.4), (146, 68, -95), 0.25, ICE_DIM))
    debris = []
    specs = (
        (12, 7, 16, 1.3), (48, 11, -18, 0.9), (86, 6, 20, 1.6),
        (110, 15, -22, 0.7), (150, 8, 18, 1.1), (30, 18, -40, 0.8),
        (170, 12, 36, 1.4), (64, 22, 44, 0.6),
    )
    for x, y, z, s in specs:
        debris.append(part("Chip", (s, s, s), (x, y, z), DARK, "SmoothPlastic"))
        debris.append(glow("ChipEdge", (s * 1.1, 0.14, 0.14), (x, y, z), 0.04))
    children.append({"name": "Debris", **model(debris, (80, 10, 0))})
    return model(children, (80, 0, 0))


def stage_model(frames: dict[str, list[str]]) -> dict:
    return model([
        {"name": "Runway", **runway_model()},
        {"name": "Gate", **gate_model()},
        {"name": "Preview", **preview_model(frames)},
    ], (40, 4, 0))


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
    write(OUT / "World.model.json", world_model())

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
