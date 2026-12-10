"""trex_voxel.glb - gray minimalist voxel T-rex in the spirit of the Chrome offline dino.
~1.0 m tall (24 voxels x 1/24 m). Origin = center between the feet on the ground.
Faces Blender -Y == +Z in Three.js. Character's LEFT is +X.
Node hierarchy: TRex (empty) > Body > { Head, Arm_L, Arm_R, Tail, Leg_L, Leg_R }
Each limb mesh has its origin at its joint (hip / shoulder / neck / tail base) so a plain rotation.x
(Leg/Arm swing) or rotation.z (tail wag) animates it. Animation clips "Run" and "Idle" are included.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
V = 1.0 / 24.0
CC = 11            # grid column that sits at y=0 (center of the footprint)
ROWS = 24

M_GRAY = mat("DinoGray", "#8d8d8d", rough=0.8, vcol=False)
M_DARK = mat("DinoGrayDark", "#6c6c6c", rough=0.8)
M_EYE = mat("DinoEye", "#0c0c0c", rough=0.5)

parts = {}   # name -> {(c, r, d): mat_index}

def fill(part, c0, c1, r0, r1, depths, m=0):
    p = parts.setdefault(part, {})
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            for d in depths:
                p[(c, r, d)] = m

D5 = range(-2, 3)
D3 = range(-1, 2)
D1 = [0]

# ---- Head (rows 0-7) ----
fill("Head", 14, 20, 0, 0, D5)
fill("Head", 13, 21, 1, 5, D5)
for r in range(1, 6):            # narrower snout
    for c in (20, 21):
        for d in (-2, 2):
            parts["Head"].pop((c, r, d), None)
fill("Head", 13, 18, 6, 6, D5)
fill("Head", 13, 17, 7, 7, D3)
for d in (-2, 2):                # the iconic single-pixel eye (one per side of the head)
    parts["Head"][(15, 2, d)] = 1

# ---- Body (neck, torso) ----
fill("Body", 12, 17, 8, 9, D3)
fill("Body", 11, 18, 10, 10, D5)
fill("Body", 10, 18, 11, 12, D5)
fill("Body", 9, 18, 13, 13, D5)
fill("Body", 9, 17, 14, 15, D5)
fill("Body", 10, 16, 16, 16, D5)
fill("Body", 11, 15, 17, 17, D3)

# ---- Arms (tiny, at the sides of the chest) ----
fill("Arm_R", 19, 20, 11, 12, [-2], 0)
fill("Arm_L", 19, 20, 11, 12, [2], 0)

# ---- Tail (tapers to a tip) ----
fill("Tail", 0, 1, 9, 9, D1)
fill("Tail", 0, 2, 10, 10, D1)
fill("Tail", 3, 3, 10, 10, D3)
fill("Tail", 1, 2, 11, 11, D1)
fill("Tail", 3, 6, 11, 11, D3)
fill("Tail", 3, 6, 12, 12, D3)
fill("Tail", 7, 9, 12, 12, D5)
fill("Tail", 5, 6, 13, 13, D3)
fill("Tail", 7, 8, 13, 13, D5)

# ---- Legs ----
for name, ds in (("Leg_R", [-2, -1]), ("Leg_L", [1, 2])):
    fill(name, 10, 14, 18, 19, ds, 0)
    fill(name, 11, 13, 20, 22, ds, 0)
    fill(name, 11, 16, 23, 23, ds, 0)

pivots = {   # (col_center, row_center) in grid units (voxel centers are integers; edges are +-0.5)
    "Head": (14, 7.5), "Body": (CC, 23.5 + 0.5), "Arm_L": (19, 11), "Arm_R": (19, 11),
    "Tail": (9, 12), "Leg_L": (12, 18), "Leg_R": (12, 18),
}
DEPTH_OFFSET = {"Body": 0}

def grid_to_local(c, r, d):
    """voxel-corner coordinates (grid units) -> Blender meters (world, feet at z=0)."""
    return Vector((d * V, -(c - CC) * V, (ROWS - r) * V))

DIRS = [((1, 0, 0), "d"), ((-1, 0, 0), "d"), ((0, 1, 0), "r"), ((0, -1, 0), "r"), ((0, 0, 1), "c"), ((0, 0, -1), "c")]

def build(name):
    vox = parts[name]
    bm = new_bm()
    vmap = {}
    def vert(p):
        k = (round(p[0], 4), round(p[1], 4), round(p[2], 4))
        if k not in vmap:
            vmap[k] = bm.verts.new(p)
        return vmap[k]
    for (c, r, d), mi in vox.items():
        # voxel center in grid space, cube of 1 in each axis. grid axes: c (fwd), r (down), d (side)
        for (dc, dr, dd) in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
            if (c + dc, r + dr, d + dd) in vox:
                continue
            # build quad corners in grid space
            ax = [(dc, dr, dd)]
            n = (dc, dr, dd)
            # two tangent axes
            axes = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]
            t = [a for a in axes if a != tuple(abs(x) for x in n) and a != (abs(n[0]), abs(n[1]), abs(n[2]))]
            t1, t2 = t
            cen = (c + 0.5 * n[0], r + 0.5 * n[1], d + 0.5 * n[2])
            corners = []
            for s1, s2 in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
                g = (cen[0] + t1[0] * s1 + t2[0] * s2, cen[1] + t1[1] * s1 + t2[1] * s2, cen[2] + t1[2] * s1 + t2[2] * s2)
                # grid (c, r, d) -> world; corner coordinates are on voxel edges so use edge-aligned mapping
                w = Vector((g[2] * V, -(g[0] - CC) * V, (ROWS - (g[1] + 0.5)) * V))
                corners.append(w)
            # winding: ensure normal points outward (world normal)
            wn = Vector((n[2], -n[0], -n[1]))
            e1 = corners[1] - corners[0]; e2 = corners[2] - corners[1]
            if e1.cross(e2).dot(wn) < 0:
                corners.reverse()
            try:
                f = bm.faces.new([vert(p) for p in corners])
                f.material_index = mi
            except ValueError:
                pass
    # shift to pivot
    pc, pr = pivots[name]
    pv = Vector((0, -(pc - CC) * V, (ROWS - (pr + 0.5)) * V)) if name != "Body" else Vector((0, 0, 0))
    bmesh.ops.translate(bm, vec=-pv, verts=bm.verts)
    return bm, pv

root = empty("TRex")
objs = {}
order = ["Body", "Head", "Arm_L", "Arm_R", "Tail", "Leg_L", "Leg_R"]
for n in order:
    bm, pv = build(n)
    mats = [M_GRAY, M_EYE] if n == "Head" else [M_GRAY]
    base = M_DARK if n.startswith(("Leg", "Arm")) else M_GRAY
    ob = make_obj(n, bm, base, loc=pv, parent=root if n == "Body" else None)
    if n == "Head":
        ob.data.materials.append(M_EYE)
    objs[n] = ob
for n in order[1:]:
    objs[n].parent = objs["Body"]

# ---- animation clips (NLA tracks named Run / Idle so the glTF exporter makes 2 clips) ----
scn = bpy.context.scene
scn.render.fps = 24

def key_clip(clip, nframes, fn):
    """fn(name, t[0..1)) -> dict(rot=(x,y,z) or None, loc_dz)"""
    for n in order:
        ob = objs[n]
        ob.rotation_mode = "XYZ"
        base_rot = tuple(ob.rotation_euler)
        base_loc = tuple(ob.location)
        ob.animation_data_create()
        act = bpy.data.actions.new("%s_%s" % (n, clip))
        ob.animation_data.action = act
        for f in range(nframes + 1):
            t = (f % nframes) / nframes
            res = fn(n, t)
            rx, ry, rz = res.get("rot", (0, 0, 0))
            ob.rotation_euler = (base_rot[0] + rx, base_rot[1] + ry, base_rot[2] + rz)
            ob.location = (base_loc[0], base_loc[1], base_loc[2] + res.get("dz", 0))
            ob.keyframe_insert("rotation_euler", frame=1 + f)
            ob.keyframe_insert("location", frame=1 + f)
        ob.rotation_euler = base_rot
        ob.location = base_loc
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        tr = ob.animation_data.nla_tracks.new()
        tr.name = clip
        tr.strips.new(clip, 1, act)
        ob.animation_data.action = None

def run(n, t):
    s = math.sin(t * math.tau)
    c = math.cos(t * math.tau)
    if n == "Leg_R": return {"rot": (0.9 * s, 0, 0)}
    if n == "Leg_L": return {"rot": (-0.9 * s, 0, 0)}
    if n == "Arm_R": return {"rot": (0.5 * s, 0, 0)}
    if n == "Arm_L": return {"rot": (-0.5 * s, 0, 0)}
    if n == "Body": return {"dz": 0.025 * abs(math.sin(t * math.tau)) }
    if n == "Head": return {"rot": (0.06 * c, 0, 0)}
    if n == "Tail": return {"rot": (0, 0, 0.18 * s)}
    return {}

def idle(n, t):
    s = math.sin(t * math.tau)
    if n == "Head": return {"rot": (0.08 * s, 0, 0)}
    if n == "Tail": return {"rot": (0, 0, 0.12 * s)}
    if n == "Body": return {"dz": 0.006 * s}
    if n in ("Arm_L", "Arm_R"): return {"rot": (0.15 * s, 0, 0)}
    return {}

key_clip("Run", 12, run)
key_clip("Idle", 48, idle)

export_glb(os.path.join(MODELS, "trex_voxel.glb"), extra=dict(
    export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_range=False))
