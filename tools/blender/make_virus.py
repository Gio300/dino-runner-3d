"""virus.glb - toxic-green virus: smooth low-faceted core, 12 evenly spaced cone spikes (icosahedron vertices,
oriented so a triangular FACE points at the front, so no spike sits on the face), two solid glowing "O" eyes.
No mouth, no teeth, no brows, no shards, no glitch bars.
Faces Blender -Y == +Z in Three.js. Origin = center of the core.
Node hierarchy: Virus (empty) > VirusCore, VirusSpikes, Eye_L, Eye_R
Materials: VirusCore (toxic green), VirusSpike (brighter green emissive), VirusEye (green-white emissive ring)
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from common import _merge
from mathutils import Quaternion

reset()

M_CORE = mat("VirusCore", "#3bd23a", rough=0.35, emit="#2fd62f", emit_strength=0.7)
M_SPIKE = mat("VirusSpike", "#6dff4a", rough=0.3, emit="#7dff55", emit_strength=1.4)
M_EYE = mat("VirusEye", "#eaffea", rough=0.25, emit="#dcffe0", emit_strength=1.3)

root = empty("Virus")
FRONT = Vector((0, -1, 0))
R_CORE = 0.5

# ---- core: low-faceted sphere ----
bm = new_bm()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=R_CORE)
make_obj("VirusCore", bm, M_CORE, parent=root)

# ---- spikes: 12 icosahedron vertices, face-forward ----
SPIKE_SIDES = 6
SPIKE_R = 0.125
BASE_DEPTH = 0.34
phi = (1 + 5 ** 0.5) / 2
ico = []
for s1 in (-1, 1):
    for s2 in (-1, 1):
        ico += [Vector((0, s1, s2 * phi)), Vector((s1, s2 * phi, 0)), Vector((s2 * phi, 0, s1))]
ico = [v.normalized() for v in ico]
edge = None
for i in range(1, 12):
    d = ico[0].dot(ico[i])
    if d > 0.3:
        edge = d
        break
face_c = None
for i in range(12):
    for j in range(i + 1, 12):
        for k in range(j + 1, 12):
            if all(abs(ico[a].dot(ico[b]) - edge) < 1e-3 for a, b in ((i, j), (i, k), (j, k))):
                face_c = (ico[i] + ico[j] + ico[k]).normalized()
                break
        if face_c is not None:
            break
    if face_c is not None:
        break
dirs = [(face_c.rotation_difference(FRONT) @ v).normalized() for v in ico]
# roll around the front axis so one of the 3 spikes framing the face points straight down
ring = sorted(dirs, key=lambda v: -v.dot(FRONT))[:3]
angs = [math.atan2(v.x, v.z) for v in ring]      # angle from straight UP (+Z)
roll = min(angs, key=abs)                        # -> one front-ring spike points straight up
qr = Quaternion(FRONT, -roll)
dirs = [(qr @ v).normalized() for v in dirs]

sb = new_bm()
for d in dirs:
    length = 0.42 if d.dot(FRONT) < 0.15 else 0.28
    depth = (R_CORE + length) - BASE_DEPTH
    t = bmesh.new()
    bmesh.ops.create_cone(t, cap_ends=True, cap_tris=False, segments=SPIKE_SIDES, radius1=SPIKE_R, radius2=0.0, depth=depth)
    qq = Vector((0, 0, 1)).rotation_difference(d)
    bmesh.ops.rotate(t, cent=(0, 0, 0), matrix=qq.to_matrix().to_4x4(), verts=t.verts)
    bmesh.ops.translate(t, vec=d * (BASE_DEPTH + depth / 2), verts=t.verts)
    _merge(sb, t)
make_obj("VirusSpikes", sb, M_SPIKE, parent=root)

# ---- eyes: solid glowing "O" = torus ring lying in the XZ plane (axis = front) ----
def torus(major, minor, seg_major=18, seg_minor=6):
    b = new_bm()
    rings = []
    for i in range(seg_major):
        u = i / seg_major * math.tau
        ring = []
        for j in range(seg_minor):
            v = j / seg_minor * math.tau
            rr = major + minor * math.cos(v)
            ring.append(b.verts.new((rr * math.cos(u), minor * math.sin(v), rr * math.sin(u))))
        rings.append(ring)
    for i in range(seg_major):
        for j in range(seg_minor):
            a = rings[i][j]; b1 = rings[(i + 1) % seg_major][j]
            c = rings[(i + 1) % seg_major][(j + 1) % seg_minor]; d = rings[i][(j + 1) % seg_minor]
            b.faces.new([a, b1, c, d])
    return b

EYE_MAJOR, EYE_MINOR = 0.135, 0.034
for name, sx in (("Eye_R", -1), ("Eye_L", 1)):
    make_obj(name, torus(EYE_MAJOR, EYE_MINOR), M_EYE, loc=(sx * 0.19, -0.455, 0.10), parent=root, smooth_shade=True)

export_glb(os.path.join(MODELS, "virus.glb"))
