"""Shared helpers for the Dino Runner 3D Blender asset scripts.

Run any script headless:
    blender -b --python scripts/make_virus.py
All units are meters. Blender is Z-up; the glTF exporter converts to Y-up,
so an object that faces Blender -Y faces +Z in Three.js.
"""
import bpy, bmesh, math, random, json, os, sys
from mathutils import Vector, Matrix, Euler, noise

# Output root (models/ and previews/ are created under it). Override with DINO_BLENDER_OUT.
ROOT = os.path.abspath(os.environ.get("DINO_BLENDER_OUT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MODELS = os.path.join(ROOT, "models")
PREVIEWS = os.path.join(ROOT, "previews")
os.makedirs(MODELS, exist_ok=True)
os.makedirs(PREVIEWS, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex2lin(h, a=1.0):
    """'#rrggbb' (sRGB) -> linear RGBA tuple."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (c[0], c[1], c[2], a)


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(len(a)))


def smooth(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)


_mats = {}


def mat(name, color="#cccccc", rough=0.6, metal=0.0, emit=None, emit_strength=0.0, vcol=False, alpha=1.0):
    """Principled material. vcol=True feeds the 'Col' color attribute into Base Color
    (exported as COLOR_0 so it survives glTF)."""
    if name in _mats and name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Base Color"].default_value = hex2lin(color)
    m.diffuse_color = hex2lin(color)
    if vcol:
        an = nt.nodes.new("ShaderNodeAttribute")
        an.attribute_name = "Col"
        an.attribute_type = "GEOMETRY"
        nt.links.new(an.outputs["Color"], bsdf.inputs["Base Color"])
    if emit:
        bsdf.inputs["Emission Color"].default_value = hex2lin(emit)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    _mats[name] = True
    return m


def new_bm():
    return bmesh.new()


def bm_box(bm, size, loc=(0, 0, 0), bevel=0.0, segs=1, rot=None, subdiv=0):
    """Append a box into bm (so several can merge into one mesh)."""
    t = bmesh.new()
    bmesh.ops.create_cube(t, size=1.0)
    bmesh.ops.scale(t, vec=Vector(size), verts=t.verts)
    if bevel > 0:
        bmesh.ops.bevel(t, geom=list(t.edges), offset=bevel, segments=segs, affect="EDGES")
    if subdiv > 0:
        bmesh.ops.subdivide_edges(t, edges=list(t.edges), cuts=subdiv, use_grid_fill=True)
    if rot is not None:
        bmesh.ops.rotate(t, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix().to_4x4(), verts=t.verts)
    bmesh.ops.translate(t, vec=Vector(loc), verts=t.verts)
    _merge(bm, t)
    return bm


def bm_cyl(bm, r1, r2, depth, loc=(0, 0, 0), verts=12, rot=None, cap=True):
    t = bmesh.new()
    bmesh.ops.create_cone(t, cap_ends=cap, cap_tris=False, segments=verts, radius1=r1, radius2=r2, depth=depth)
    if rot is not None:
        bmesh.ops.rotate(t, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix().to_4x4(), verts=t.verts)
    bmesh.ops.translate(t, vec=Vector(loc), verts=t.verts)
    _merge(bm, t)
    return bm


def _merge(bm, t):
    """Copy bmesh t into bm (geometry, material index and float-color layers)."""
    vmap = {}
    for v in t.verts:
        vmap[v] = bm.verts.new(v.co)
    src_layers = list(t.loops.layers.float_color.values())
    dst_layers = [bm.loops.layers.float_color.get(l.name) or bm.loops.layers.float_color.new(l.name) for l in src_layers]
    for f in t.faces:
        try:
            nf = bm.faces.new([vmap[v] for v in f.verts])
        except ValueError:
            continue
        nf.material_index = f.material_index
        for sl, dl in zip(f.loops, nf.loops):
            for a, b in zip(src_layers, dst_layers):
                dl[b] = sl[a]
    t.free()


def paint(bm, fn, offset=(0, 0, 0)):
    """Write per-corner float vertex color 'Col'. fn(world_co, face_normal, face_center) -> (r,g,b) LINEAR."""
    layer = bm.loops.layers.float_color.get("Col") or bm.loops.layers.float_color.new("Col")
    off = Vector(offset)
    bm.normal_update()
    for f in bm.faces:
        for l in f.loops:
            c = fn(l.vert.co + off, f.normal, f.calc_center_median() + off)
            l[layer] = (c[0], c[1], c[2], 1.0)


def flat_color(bm, hexcolor):
    c = hex2lin(hexcolor)
    paint(bm, lambda co, n, fc: c)


def make_obj(name, bm, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth_shade=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if material is not None:
        ob.data.materials.append(material)
    ob.location = loc
    ob.rotation_euler = rot
    if smooth_shade:
        for p in me.polygons:
            p.use_smooth = True
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = "PLAIN_AXES"
    e.location = loc
    bpy.context.scene.collection.objects.link(e)
    if parent is not None:
        e.parent = parent
    return e


def fbm(co, scale=1.0, octaves=3):
    v = Vector(co) * scale
    a, s, tot = 1.0, 1.0, 0.0
    for _ in range(octaves):
        tot += a * noise.noise(v * s)
        a *= 0.5
        s *= 2.0
    return tot  # about -1..1


def tri_count(objs=None):
    dg = bpy.context.evaluated_depsgraph_get()
    total = 0
    for ob in (objs or bpy.context.scene.objects):
        if ob.type != "MESH":
            continue
        me = ob.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        total += len(me.loop_triangles)
        ob.evaluated_get(dg).to_mesh_clear()
    return total


def export_glb(path, extra=None):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in bpy.context.scene.objects:
        ob.select_set(True)
    kw = dict(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_materials="EXPORT",
    )
    if extra:
        kw.update(extra)
    bpy.ops.export_scene.gltf(**kw)
    tris = tri_count()
    size = os.path.getsize(path)
    stats_path = os.path.join(ROOT, "models", "stats.json")
    stats = {}
    if os.path.exists(stats_path):
        stats = json.load(open(stats_path))
    stats[os.path.basename(path)] = {"triangles": tris, "bytes": size}
    json.dump(stats, open(stats_path, "w"), indent=2)
    print("EXPORTED", path, "tris=", tris, "bytes=", size)
