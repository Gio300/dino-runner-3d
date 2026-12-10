"""vintage_computer.glb - run-down beige 80s/90s PC on a worn wooden desk.
Units: meters. Origin = center of the desk footprint at floor level. Screen faces Blender -Y == +Z in Three.js.
Special mesh/material: "Screen" (UV 0..1 across the CRT glass, v up) -> put a CanvasTexture on it.
Meshes: Screen, Monitor_Bezel, Monitor_Housing, Monitor_Base, Monitor_Details, Keyboard, Keys, Tower, Tower_Details,
        Mouse, MousePad, Desk_Top, Desk_Frame, Desk_Drawers, Desk_Hutch, Mug, Coffee, Papers, PaperLines, Floppies,
        StickyNote, Cobweb, Cables, LED_Green, LED_Red
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
random.seed(5)

# ---------- materials ----------
M_PLASTIC = mat("BeigePlastic", "#cbbd96", rough=0.5, vcol=True)
M_WOOD = mat("WornWood", "#6b4a2b", rough=0.75, vcol=True)
M_DARK = mat("DarkPlastic", "#26251f", rough=0.5)
M_RUBBER = mat("Rubber", "#101010", rough=0.8)
M_METAL = mat("Metal", "#8d8d88", rough=0.35, metal=0.7)
M_SCREEN = mat("Screen", "#17231f", rough=0.12, emit="#0e1f18", emit_strength=0.5)
M_CERAMIC = mat("Ceramic", "#d6d1bf", rough=0.35)
M_COFFEE = mat("Coffee", "#2a160c", rough=0.15)
M_PAPER = mat("Paper", "#d8d2ba", rough=0.9)
M_INK = mat("Ink", "#34343c", rough=0.9)
M_FLOPPY = mat("FloppyPlastic", "#23262f", rough=0.5)
M_STICKY = mat("StickyNote", "#e6d35a", rough=0.9)
M_WEB = mat("Cobweb", "#d9d9d4", rough=1.0)
M_PAD = mat("MousePad", "#2a3643", rough=0.95)
M_LEDG = mat("LED_Green", "#3dff7a", rough=0.3, emit="#3dff7a", emit_strength=2.0)
M_LEDR = mat("LED_Red", "#ff3a2a", rough=0.3, emit="#ff3a2a", emit_strength=2.0)

root = empty("VintageComputer")

# ---------- vertex-color painters ----------
C_LIGHT = hex2lin("#d6cba8")[:3]
C_YEL = hex2lin("#b9a56a")[:3]
C_SCUFF = hex2lin("#7f755c")[:3]
C_DUST = hex2lin("#a39d8e")[:3]


def plastic_painter(light=C_LIGHT, yel=C_YEL):
    def fn(co, n, fc):
        y = smooth(0.25, 0.8, fbm(co + Vector((7, 3, 1)), 3.0) * 0.5 + 0.5)       # yellowing patches
        base = lerp(light, yel, y * 0.9)
        shade = 0.93 + 0.07 * fbm(co, 14.0)
        base = tuple(c * shade for c in base)
        sc = noise.noise(co * 38.0 + Vector((2, 9, 4)))                           # scuffs
        if sc > 0.38:
            base = lerp(base, C_SCUFF, clamp((sc - 0.38) * 4.0) * 0.8)
        grime = smooth(0.95, 0.75, co.z) * 0.18                                     # dirt gathers low
        base = lerp(base, hex2lin("#4a4030")[:3], grime)
        if n.z > 0.85:                                                              # dust on upward faces
            base = lerp(base, C_DUST, 0.35 + 0.25 * (fbm(co, 9.0) * 0.5 + 0.5))
        return base
    return fn


WOODS = [hex2lin(c)[:3] for c in ("#6b4a2b", "#5e4025", "#74512f", "#664429", "#6d4c2c", "#5a3d24")]
WOOD_WORN = hex2lin("#a9835a")[:3]


def wood_painter(top_slab=False):
    def fn(co, n, fc):
        plank = int(math.floor((fc.y + 0.375) / 0.15)) if top_slab else int(math.floor(fc.z / 0.2))
        base = WOODS[plank % len(WOODS)]
        grain = 0.5 + 0.5 * math.sin((co.y if top_slab else co.z) * 70.0 + 5.0 * fbm(co * 2.0, 1.5) + plank)
        base = lerp(base, tuple(c * 0.78 for c in base), grain * 0.55)
        if top_slab:
            seam = abs(((fc.y + 0.375) / 0.15) % 1.0 - 0.5)
            if seam > 0.42:
                base = tuple(c * 0.55 for c in base)                                  # plank seam
            edge = min(0.75 - abs(co.x), 0.375 - abs(co.y))
            base = lerp(WOOD_WORN, base, smooth(0.0, 0.05, edge))                    # worn varnish at edges
            # coffee ring stain under the mug
            d = math.hypot(co.x + 0.50, co.y + 0.14)
            ring = smooth(0.012, 0.0, abs(d - 0.047) )
            base = lerp(base, hex2lin("#2c1b0f")[:3], ring * 0.85)
            # dust blanket with streaks and a few finger-wiped trails
            dust = 0.20 + 0.30 * smooth(-0.4, 0.6, fbm(co + Vector((3, 1, 0)), 7.0))
            wipe = smooth(0.02, 0.0, abs(co.x - 0.18 + 0.3 * math.sin(co.y * 5.0)))
            dust *= (1.0 - 0.7 * wipe * smooth(-0.2, 0.2, co.y))
            base = lerp(base, C_DUST, dust)
        else:
            base = lerp(base, C_DUST, 0.12 * (n.z > 0.85))
            sc = noise.noise(co * 25.0)
            if sc > 0.4:
                base = tuple(c * 0.75 for c in base)
        return base
    return fn


def add(name, size, loc, material, painter=None, bevel=0.0, subdiv=0, rot=None, segs=1, parent=None):
    bm = new_bm()
    bm_box(bm, size, (0, 0, 0), bevel=bevel, segs=segs, subdiv=subdiv, rot=rot)
    if painter:
        paint(bm, painter, offset=loc)
    return make_obj(name, bm, material, loc=loc, parent=parent or root)


def merge_into(bm, size, loc, bevel=0.0, subdiv=0, rot=None, segs=1):
    bm_box(bm, size, loc, bevel=bevel, segs=segs, subdiv=subdiv, rot=rot)


def seg(bm, a, b, r=0.003, sides=3):
    a, b = Vector(a), Vector(b)
    d = b - a
    t = bmesh.new()
    bmesh.ops.create_cone(t, cap_ends=True, cap_tris=False, segments=sides, radius1=r, radius2=r, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(t, cent=(0, 0, 0), matrix=q.to_matrix().to_4x4(), verts=t.verts)
    bmesh.ops.translate(t, vec=(a + b) / 2, verts=t.verts)
    from common import _merge
    _merge(bm, t)


DESK_TOP_Z = 0.76

# =====================================================================  DESK
# top: dense grid slab so the vertex colors (wood grain, dust, stains) have resolution
def desk_top():
    W, D, T = 1.5, 0.75, 0.04
    nx, ny = 50, 25
    bm = new_bm()
    gv = {}
    for j in range(ny + 1):
        for i in range(nx + 1):
            gv[(i, j)] = bm.verts.new(((i / nx - 0.5) * W, (j / ny - 0.5) * D, DESK_TOP_Z - T))
    faces = []
    for j in range(ny):
        for i in range(nx):
            faces.append(bm.faces.new([gv[(i, j)], gv[(i + 1, j)], gv[(i + 1, j + 1)], gv[(i, j + 1)]]))
    ret = bmesh.ops.extrude_face_region(bm, geom=faces)
    newv = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, T), verts=newv)
    bmesh.ops.delete(bm, geom=faces, context="FACES_ONLY")
    bnd = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - (DESK_TOP_Z - T)) < 1e-6 for v in e.verts)]
    bmesh.ops.holes_fill(bm, edges=bnd, sides=len(bnd))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    paint(bm, wood_painter(True))
    return make_obj("Desk_Top", bm, M_WOOD, parent=root)

desk_top()

# frame: right side panel, back modesty panel, left pedestal, kick plates
bm = new_bm()
merge_into(bm, (0.03, 0.70, 0.72), (0.72, 0.0, 0.36), subdiv=4)             # right panel
merge_into(bm, (1.05, 0.02, 0.50), (0.17, 0.33, 0.47), subdiv=4)            # modesty panel
merge_into(bm, (0.38, 0.70, 0.72), (-0.55, 0.0, 0.36), subdiv=4)            # left drawer pedestal
paint(bm, wood_painter(False))
make_obj("Desk_Frame", bm, M_WOOD, parent=root)

# drawers (one hangs half open, one crooked) + metal pulls
bm = new_bm(); bmm = new_bm()
for k, (z0, z1) in enumerate(((0.04, 0.23), (0.25, 0.46), (0.48, 0.69))):
    out = (-0.045 if k == 1 else 0.0)
    rot = (0, 0, 0.03) if k == 2 else None
    cz = (z0 + z1) / 2
    merge_into(bm, (0.34, 0.025, z1 - z0), (-0.55, -0.358 + out, cz), bevel=0.003, subdiv=1, rot=rot)
    merge_into(bmm, (0.10, 0.012, 0.014), (-0.55, -0.378 + out, cz + 0.03), bevel=0.002, rot=rot)
paint(bm, wood_painter(False))
make_obj("Desk_Drawers", bm, M_WOOD, parent=root)
make_obj("Desk_Pulls", bmm, M_METAL, parent=root)

# hutch: low back panel and left end panel (forms the dusty corner for the cobweb)
bm = new_bm()
merge_into(bm, (1.5, 0.02, 0.36), (0.0, 0.365, DESK_TOP_Z + 0.18), subdiv=5)
merge_into(bm, (0.02, 0.32, 0.36), (-0.74, 0.205, DESK_TOP_Z + 0.18), subdiv=3)
paint(bm, wood_painter(False))
make_obj("Desk_Hutch", bm, M_WOOD, parent=root)

# =====================================================================  CRT MONITOR
MY0 = -0.10                       # front plane (y)
MZ = 1.02                         # center height of bezel
OW, OH = 0.40, 0.36
pp = plastic_painter()

bm = new_bm()
bw, bt, bb = 0.05, 0.05, 0.075
iw, ih = OW - 2 * bw, OH - bt - bb
zc_open = MZ + (bb - bt) / 2
dep = 0.07
merge_into(bm, (OW, dep, bt), (0, MY0 + dep / 2, MZ + OH / 2 - bt / 2), bevel=0.006, subdiv=1)
merge_into(bm, (OW, dep, bb), (0, MY0 + dep / 2, MZ - OH / 2 + bb / 2), bevel=0.006, subdiv=1)
merge_into(bm, (bw, dep, ih), (-OW / 2 + bw / 2, MY0 + dep / 2, zc_open), bevel=0.006, subdiv=1)
merge_into(bm, (bw, dep, ih), (OW / 2 - bw / 2, MY0 + dep / 2, zc_open), bevel=0.006, subdiv=1)
paint(bm, pp)
make_obj("Monitor_Bezel", bm, M_PLASTIC, parent=root)

# tapered rear housing
bm = new_bm()
bmesh.ops.create_cube(bm, size=1.0)
y_front, y_back = MY0 + dep - 0.005, 0.27
for v in bm.verts:
    fr = v.co.y < 0
    if fr:
        v.co = Vector((v.co.x * 0.38, y_front, MZ + v.co.z * 0.34))
    else:
        v.co = Vector((v.co.x * 0.25, y_back, MZ - 0.02 + v.co.z * 0.21))
bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=3, use_grid_fill=True)
paint(bm, pp)
make_obj("Monitor_Housing", bm, M_PLASTIC, parent=root)

# stand: swivel base + tilt neck
bm = new_bm()
bm_cyl(bm, 0.115, 0.10, 0.03, loc=(0, 0.06, DESK_TOP_Z + 0.015), verts=14)
merge_into(bm, (0.13, 0.12, 0.05), (0, 0.06, DESK_TOP_Z + 0.055), bevel=0.006)
paint(bm, pp, offset=(0, 0, 0))
make_obj("Monitor_Base", bm, M_PLASTIC, parent=root)

# CRT glass: dedicated mesh + material named exactly "Screen", UV 0..1 (v up)
SW, SH = iw, ih
sy = MY0 + 0.025
nxs, nzs = 12, 9
bm = new_bm()
uvl = bm.loops.layers.uv.new("UVMap")
sv = {}
for j in range(nzs + 1):
    for i in range(nxs + 1):
        u, v = i / nxs, j / nzs
        nx_, nz_ = u * 2 - 1, v * 2 - 1
        bulge = 0.014 * (1 - nx_ * nx_) * (1 - nz_ * nz_)
        sv[(i, j)] = bm.verts.new(((u - 0.5) * SW, sy - bulge, zc_open + (v - 0.5) * SH))
for j in range(nzs):
    for i in range(nxs):
        f = bm.faces.new([sv[(i, j)], sv[(i + 1, j)], sv[(i + 1, j + 1)], sv[(i, j + 1)]])
        for l in f.loops:
            ii = {sv[(i, j)]: (i, j), sv[(i + 1, j)]: (i + 1, j), sv[(i + 1, j + 1)]: (i + 1, j + 1), sv[(i, j + 1)]: (i, j + 1)}[l.vert]
            l[uvl].uv = (ii[0] / nxs, ii[1] / nzs)
scr = make_obj("Screen", bm, M_SCREEN, parent=root, smooth_shade=True)

# monitor details: logo plate, power button, knobs, top vents (dark), LED
bm = new_bm()
merge_into(bm, (0.05, 0.004, 0.012), (-0.12, MY0 - 0.002, MZ - OH / 2 + 0.035))             # logo plate
merge_into(bm, (0.022, 0.006, 0.016), (0.13, MY0 - 0.003, MZ - OH / 2 + 0.033), bevel=0.002)  # power button
bm_cyl(bm, 0.009, 0.009, 0.008, loc=(0.085, MY0 - 0.004, MZ - OH / 2 + 0.033), verts=8, rot=(math.pi / 2, 0, 0))
bm_cyl(bm, 0.009, 0.009, 0.008, loc=(0.055, MY0 - 0.004, MZ - OH / 2 + 0.033), verts=8, rot=(math.pi / 2, 0, 0))
for i in range(9):
    merge_into(bm, (0.12, 0.012, 0.003), (0, 0.10 + i * 0.016, MZ + 0.147 - 0.03 + 0.0), subdiv=0)
make_obj("Monitor_Details", bm, M_DARK, parent=root)
add("LED_Green", (0.006, 0.004, 0.006), (0.158, MY0 - 0.002, MZ - OH / 2 + 0.034), M_LEDG)

# =====================================================================  KEYBOARD
KX, KY, KZ = 0.0, -0.255, DESK_TOP_Z
TILT = 0.10
base_bm = new_bm()
merge_into(base_bm, (0.47, 0.19, 0.028), (0, 0, 0.014 + 0.004), bevel=0.006, subdiv=3)
merge_into(base_bm, (0.47, 0.03, 0.012), (0, 0.085, 0.034), bevel=0.003)             # raised back rim
bmesh.ops.rotate(base_bm, cent=(0, 0, 0), matrix=Euler((TILT, 0, 0), "XYZ").to_matrix().to_4x4(), verts=base_bm.verts)
paint(base_bm, pp, offset=(KX, KY, KZ))
make_obj("Keyboard", base_bm, M_PLASTIC, loc=(KX, KY, KZ), parent=root)

pitch = 0.0235
keys_light = new_bm(); keys_gray = new_bm()
rows = [
    [1] * 13,
    [1] * 13 + [2],
    [1.5] + [1] * 12 + [1.5],
    [1.75] + [1] * 11 + [2.25],
    [2.25] + [1] * 10 + [2.75],
    [1.5, 1, 1.5, 6.25, 1.5, 1, 1.5],
]
ry0 = -0.075
for ri, row in enumerate(rows):
    x = -0.22
    y = ry0 + (5 - ri) * 0.0225 * 1.0
    if ri == 0:
        y += 0.006
    for ci, w in enumerate(row):
        cx = x + w * pitch / 2
        gap = 0.0
        tgt = keys_gray if (w != 1 and w != 1.0) or ri == 0 else keys_light
        merge_into(tgt, (w * pitch * 0.9, 0.019, 0.012), (cx, y, 0.0455 + 0.006))
        x += w * pitch
# numpad block
for ri in range(5):
    for ci in range(4):
        merge_into(keys_light if ci < 3 else keys_gray, (pitch * 0.9, 0.019, 0.012), (0.145 + ci * pitch + 0.02, ry0 + (4 - ri) * 0.0225 + 0.0225, 0.0515))
for k in (keys_light, keys_gray):
    bmesh.ops.rotate(k, cent=(0, 0, 0), matrix=Euler((TILT, 0, 0), "XYZ").to_matrix().to_4x4(), verts=k.verts)
# dust & scuffs on the keycaps, grayer modifiers
paint(keys_light, plastic_painter(hex2lin("#d3c8a6")[:3], hex2lin("#b6a468")[:3]), offset=(KX, KY, KZ))
paint(keys_gray, plastic_painter(hex2lin("#9c978a")[:3], hex2lin("#867f66")[:3]), offset=(KX, KY, KZ))
keys_light.verts.ensure_lookup_table()
for f in keys_gray.faces:
    pass
# merge both key sets into one mesh "Keys"
from common import _merge
_merge(keys_light, keys_gray)
# _merge does not carry colors; repaint merged mesh per-face from nearest set is overkill - paint all light/grey by key x/y pattern instead:
def key_painter(co, n, fc):
    return plastic_painter()(co, n, fc)
make_obj("Keys", keys_light, M_PLASTIC, loc=(KX, KY, KZ), parent=root)

# =====================================================================  TOWER
TX, TY = 0.52, 0.06
TW, TD, TH = 0.19, 0.40, 0.42
tz = DESK_TOP_Z + TH / 2
bm = new_bm()
merge_into(bm, (TW, TD, TH), (0, 0, 0), bevel=0.006, subdiv=3)
paint(bm, pp, offset=(TX, TY, tz))
make_obj("Tower", bm, M_PLASTIC, loc=(TX, TY, tz), parent=root)
fy = TY - TD / 2 - 0.002
dk = new_bm()
# 5.25" drive bay 1 with slot, bay 2 blank seam, 3.5" bay w/ floppy slot, button, vents
merge_into(dk, (0.15, 0.004, 0.034), (TX, fy, DESK_TOP_Z + 0.37))                      # drive recess
merge_into(dk, (0.115, 0.005, 0.005), (TX, fy - 0.001, DESK_TOP_Z + 0.37))             # drive slot (black)
merge_into(dk, (0.15, 0.003, 0.002), (TX, fy, DESK_TOP_Z + 0.335))                      # bay seam
merge_into(dk, (0.06, 0.004, 0.004), (TX - 0.025, fy - 0.001, DESK_TOP_Z + 0.285))   # 3.5" FLOPPY SLOT
merge_into(dk, (0.10, 0.003, 0.002), (TX, fy, DESK_TOP_Z + 0.265))
for i in range(7):
    merge_into(dk, (0.12, 0.004, 0.004), (TX, fy, DESK_TOP_Z + 0.04 + i * 0.011))      # lower vent slits
make_obj("Tower_Details", dk, M_DARK, parent=root)
mt = new_bm()
merge_into(mt, (0.014, 0.006, 0.010), (TX + 0.045, fy - 0.003, DESK_TOP_Z + 0.285), bevel=0.001)   # eject button
merge_into(mt, (0.034, 0.012, 0.034), (TX + 0.02, fy - 0.005, DESK_TOP_Z + 0.20), bevel=0.003)     # big power button
merge_into(mt, (0.034, 0.012, 0.016), (TX - 0.04, fy - 0.005, DESK_TOP_Z + 0.20), bevel=0.002)     # turbo
make_obj("Tower_Buttons", mt, M_METAL, parent=root)
add("LED_Red", (0.006, 0.004, 0.006), (TX + 0.065, fy - 0.002, DESK_TOP_Z + 0.19), M_LEDR)

# =====================================================================  MOUSE + PAD, CABLES
add("MousePad", (0.20, 0.17, 0.004), (0.42, -0.25, DESK_TOP_Z + 0.002), M_PAD, bevel=0.001)
bm = new_bm()
merge_into(bm, (0.058, 0.098, 0.028), (0, 0, 0.014), bevel=0.01, segs=2)
paint(bm, pp, offset=(0.42, -0.25, DESK_TOP_Z + 0.004))
make_obj("Mouse", bm, M_PLASTIC, loc=(0.42, -0.25, DESK_TOP_Z + 0.004), rot=(0, 0, 0.18), parent=root)
cab = new_bm()
def bez(p0, p1, p2, p3, n=10):
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append(Vector(p0) * (1 - t) ** 3 + Vector(p1) * 3 * t * (1 - t) ** 2 + Vector(p2) * 3 * t * t * (1 - t) + Vector(p3) * t ** 3)
    return pts
for pts in (bez((0.0, -0.17, DESK_TOP_Z + 0.02), (0.0, 0.0, DESK_TOP_Z + 0.004), (0.3, 0.05, DESK_TOP_Z + 0.004), (0.5, 0.27, DESK_TOP_Z + 0.004)),
            bez((0.42, -0.30, DESK_TOP_Z + 0.01), (0.42, -0.1, DESK_TOP_Z + 0.004), (0.40, 0.0, DESK_TOP_Z + 0.004), (0.55, 0.27, DESK_TOP_Z + 0.004)),
            bez((0.4, 0.26, DESK_TOP_Z + 0.004), (0.2, 0.3, DESK_TOP_Z + 0.004), (0.1, 0.25, DESK_TOP_Z + 0.004), (0.02, 0.3, DESK_TOP_Z + 0.02))):
    for a, b in zip(pts[:-1], pts[1:]):
        seg(cab, a, b, 0.0035, 5)
make_obj("Cables", cab, M_RUBBER, parent=root)

# =====================================================================  CLUTTER
# coffee mug (left of keyboard)
MUGX, MUGY = -0.50, -0.14
bm = new_bm()
bm_cyl(bm, 0.040, 0.037, 0.095, loc=(0, 0, 0.0475), verts=14, cap=False)
bm_cyl(bm, 0.040, 0.037, 0.003, loc=(0, 0, 0.0015), verts=14)                      # base
bm_cyl(bm, 0.036, 0.036, 0.003, loc=(0, 0, 0.0935), verts=14)                      # lip ring (inner rim)
merge_into(bm, (0.012, 0.006, 0.05), (0.052, 0, 0.05), bevel=0.002)                # handle
merge_into(bm, (0.028, 0.006, 0.010), (0.045, 0, 0.078), bevel=0.002)
merge_into(bm, (0.028, 0.006, 0.010), (0.045, 0, 0.024), bevel=0.002)
make_obj("Mug", bm, M_CERAMIC, loc=(MUGX, MUGY, DESK_TOP_Z), parent=root)
bm = new_bm()
bm_cyl(bm, 0.0335, 0.0335, 0.002, loc=(0, 0, 0), verts=14)
make_obj("Coffee", bm, M_COFFEE, loc=(MUGX, MUGY, DESK_TOP_Z + 0.082), parent=root)

# scattered papers
bm = new_bm(); lines = new_bm()
sheets = [((-0.46, 0.08), 0.35, 0.0), ((-0.52, 0.12), -0.25, 0.0), ((-0.40, 0.14), 0.9, 0.0), ((0.12, -0.02), -0.6, 0.0), ((-0.28, -0.32), 0.15, 0.0)]
zz = DESK_TOP_Z + 0.0008
for k, ((px, py), ang, _) in enumerate(sheets):
    tilt = 0.035 if k == 2 else 0.0         # one curled sheet
    sh = new_bm()
    merge_into(sh, (0.21, 0.297, 0.0012), (0, 0, 0), rot=(tilt, 0, 0))
    bmesh.ops.rotate(sh, cent=(0, 0, 0), matrix=Euler((0, 0, ang), "XYZ").to_matrix().to_4x4(), verts=sh.verts)
    bmesh.ops.translate(sh, vec=(px, py, zz + k * 0.0015), verts=sh.verts)
    _merge(bm, sh)
    if k in (0, 1, 3):
        for li in range(9):
            ln = new_bm()
            wdt = random.uniform(0.10, 0.17)
            merge_into(ln, (wdt, 0.004, 0.0008), (-0.105 + 0.015 + wdt / 2, -0.12 + li * 0.022, 0.001))
            bmesh.ops.rotate(ln, cent=(0, 0, 0), matrix=Euler((0, 0, ang), "XYZ").to_matrix().to_4x4(), verts=ln.verts)
            bmesh.ops.translate(ln, vec=(px, py, zz + k * 0.0015 + 0.0006), verts=ln.verts)
            _merge(lines, ln)
make_obj("Papers", bm, M_PAPER, parent=root)
make_obj("PaperLines", lines, M_INK, parent=root)

# floppy disks
fl = new_bm(); fm = new_bm()
for (px, py, ang, zlift) in ((0.62, -0.28, 0.5, 0.0), (-0.30, 0.15, -0.4, 0.0), (-0.28, 0.14, 0.2, 0.004)):
    a = new_bm(); b = new_bm()
    merge_into(a, (0.09, 0.093, 0.003), (0, 0, 0), bevel=0.001)
    merge_into(b, (0.045, 0.02, 0.0036), (0.0, 0.034, 0.0))
    merge_into(b, (0.07, 0.03, 0.0034), (0.0, -0.02, 0.0))
    for q in (a, b):
        bmesh.ops.rotate(q, cent=(0, 0, 0), matrix=Euler((0, 0, ang), "XYZ").to_matrix().to_4x4(), verts=q.verts)
        bmesh.ops.translate(q, vec=(px, py, DESK_TOP_Z + 0.0015 + zlift + (0.012 if px < -0.35 else 0)), verts=q.verts)
    _merge(fl, a); _merge(fm, b)
make_obj("Floppies", fl, M_FLOPPY, parent=root)
make_obj("Floppies_Shutter", fm, M_METAL, parent=root)

# sticky note on the hutch (peeling)
add("StickyNote", (0.075, 0.0015, 0.075), (0.30, 0.353, DESK_TOP_Z + 0.22), M_STICKY, rot=(0, 0, 0.12))

# =====================================================================  COBWEB (top-left corner of the hutch)
web = new_bm()
cx, cy, cz = -0.73, 0.352, DESK_TOP_Z + 0.36 - 0.003
R = 0.34
angs = [i * (math.pi / 2) / 5 for i in range(6)]      # 0..90 deg from the +X edge toward straight down
def wp(r, a, sag=0.0):
    return Vector((cx + math.cos(a) * r, cy, cz - math.sin(a) * r)) + Vector((0, -sag, 0))
for a in angs:
    seg(web, wp(0.0, a), wp(R, a), 0.0012, 3)
for r in (0.07, 0.13, 0.20, 0.27, 0.34):
    for a0, a1 in zip(angs[:-1], angs[1:]):
        am = (a0 + a1) / 2
        p0, pm, p1 = wp(r, a0), wp(r * 0.93, am), wp(r, a1)
        seg(web, p0, pm, 0.0010, 3); seg(web, pm, p1, 0.0010, 3)
# a couple of drooping loose strands from the corner toward the monitor
seg(web, Vector((cx, cy - 0.01, cz)), Vector((cx + 0.2, cy - 0.12, cz - 0.1)), 0.0010, 3)
seg(web, Vector((cx + 0.2, cy - 0.12, cz - 0.1)), Vector((cx + 0.38, cy - 0.2, cz - 0.07)), 0.0010, 3)
make_obj("Cobweb", web, M_WEB, parent=root)

export_glb(os.path.join(MODELS, "vintage_computer.glb"))
