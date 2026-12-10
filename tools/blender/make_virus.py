"""virus.glb - evil glitchy virus: spiky faceted core, floating shards, angular glowing face.
Faces Blender -Y  ==  +Z in Three.js. Origin = center of the core.
Mesh names: VirusCore (spiky body, 2 materials), Eye_L/Eye_R, Brow_L/Brow_R, Mouth, Teeth, Shard_1..6, GlitchBar_1..3
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
random.seed(11)

M_CORE = mat("VirusCore", "#ff1fa8", rough=0.35, emit="#ff1fa8", emit_strength=1.1)
M_SPIKE = mat("VirusSpike", "#2b0714", rough=0.4, metal=0.4, emit="#ff1030", emit_strength=0.35)
M_EYE = mat("VirusEye", "#ffdd33", rough=0.3, emit="#ff5a1f", emit_strength=5.0)
M_VOID = mat("VirusVoid", "#050005", rough=0.9)
M_TEETH = mat("VirusTeeth", "#ffd0e6", rough=0.3, emit="#ff7ac8", emit_strength=1.6)
M_SHARD = mat("VirusShard", "#ff2bd6", rough=0.3, emit="#ff2bd6", emit_strength=2.5)
M_SHARD2 = mat("VirusShardCyan", "#22e8ff", rough=0.3, emit="#22e8ff", emit_strength=2.0)
M_BAR = mat("VirusGlitchBar", "#ffffff", rough=0.5, emit="#ff4060", emit_strength=1.8)

root = empty("Virus")

# ---- spiky faceted core ----
bm = new_bm()
bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.5)
res = bmesh.ops.poke(bm, faces=list(bm.faces), offset=0.0)
spike_verts = set()
front = Vector((0, -1, 0))
for v in res["verts"]:
    d = v.co.normalized()
    if d.dot(front) > 0.55:
        length = 0.5 + 0.03  # keep the face area calm
    elif random.random() < 0.38:
        length = 0.5 + random.uniform(0.22, 0.6)
        spike_verts.add(v)
    else:
        length = 0.5 + random.uniform(0.02, 0.1)
    v.co = d * length
bm.faces.ensure_lookup_table()
for f in bm.faces:
    cdir = f.calc_center_median().normalized()
    # tall spikes AND the front 'face plate' use the dark material so the glowing eyes read clearly
    f.material_index = 1 if (any(v in spike_verts for v in f.verts) or cdir.dot(front) > 0.62) else 0
core = make_obj("VirusCore", bm, M_CORE, parent=root)
core.data.materials.append(M_SPIKE)

# ---- angular face (front = -Y) ----
def slab(name, pts, y0, y1, material, taper=0.6):
    """Extrude 2D polygon (x,z) between y0..y1, front face shrunk (angular bevel)."""
    b = new_bm()
    cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
    back = [b.verts.new((p[0], y1, p[1])) for p in pts]
    frontv = [b.verts.new((cx + (p[0] - cx) * taper, y0, cz + (p[1] - cz) * taper)) for p in pts]
    b.faces.new(back[::-1])
    b.faces.new(frontv)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        b.faces.new([back[i], back[j], frontv[j], frontv[i]])
    return make_obj(name, b, material, parent=root)

eyeL = [(-0.31, 0.03), (-0.07, -0.05), (-0.06, 0.05), (-0.30, 0.19)]
eyeR = [(-x, z) for x, z in eyeL][::-1]
slab("Eye_L", eyeL, -0.58, -0.40, M_EYE)
slab("Eye_R", eyeR, -0.58, -0.40, M_EYE)
browL = [(-0.36, 0.17), (-0.04, 0.05), (-0.03, 0.12), (-0.33, 0.30)]
browR = [(-x, z) for x, z in browL][::-1]
slab("Brow_L", browL, -0.60, -0.40, M_SPIKE, taper=0.8)
slab("Brow_R", browR, -0.60, -0.40, M_SPIKE, taper=0.8)

# mouth: dark void with jagged emissive teeth
slab("Mouth", [(-0.20, -0.13), (0.20, -0.13), (0.17, -0.27), (-0.17, -0.27)], -0.55, -0.40, M_VOID, taper=0.9)
b = new_bm()
for i in range(5):  # upper teeth point down
    x = -0.16 + i * 0.08
    bm_cyl(b, 0.032, 0.0, 0.085, loc=(x, -0.53, -0.13 - 0.04), verts=3, rot=(math.pi, 0, 0))
for i in range(4):  # lower teeth point up
    x = -0.12 + i * 0.08
    bm_cyl(b, 0.032, 0.0, 0.07, loc=(x, -0.53, -0.27 + 0.034), verts=3)
make_obj("Teeth", b, M_TEETH, parent=root)

# ---- floating shards (stretched bipyramids) ----
for i in range(6):
    ang = i / 6 * math.tau + random.uniform(-0.3, 0.3)
    rad = random.uniform(0.95, 1.25)
    loc = (math.cos(ang) * rad, math.sin(ang) * rad, random.uniform(-0.45, 0.55))
    b = new_bm()
    L = random.uniform(0.16, 0.30)
    bm_cyl(b, 0.07, 0.0, L, loc=(0, 0, L / 2), verts=4, cap=False)
    bm_cyl(b, 0.07, 0.0, L * 0.6, loc=(0, 0, -L * 0.3), verts=4, rot=(math.pi, 0, 0), cap=False)
    ob = make_obj("Shard_%d" % (i + 1), b, M_SHARD if i % 2 == 0 else M_SHARD2, loc=loc,
                  rot=(random.uniform(0, 3), random.uniform(0, 3), random.uniform(0, 3)), parent=root)

# ---- glitch bars ----
for i, (z, x, w) in enumerate([(0.12, 0.62, 0.55), (-0.30, -0.66, 0.5), (0.52, 0.5, 0.35)]):
    b = new_bm()
    bm_box(b, (w, 0.012, 0.03))
    make_obj("GlitchBar_%d" % (i + 1), b, M_BAR, loc=(x, -0.45 + i * 0.03, z), parent=root)

export_glb(os.path.join(MODELS, "virus.glb"))
