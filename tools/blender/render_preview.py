"""Render a 1280x720 preview of an exported .glb (this also round-trip tests the file).
  blender -b --python scripts/render_preview.py -- <mode> <glb> <out.png> [screen_tex.png]
modes: virus | trex | computer | hero
Uses Cycles on CPU (the box has no GPU/GL for Eevee) with OIDN denoise.
"""
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
mode, glb, out = argv[0], argv[1], argv[2]
tex = argv[3] if len(argv) > 3 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"
scn.cycles.device = "CPU"
scn.cycles.samples = int(os.environ.get("SAMPLES", "96"))
scn.cycles.use_denoising = True
scn.cycles.denoiser = "OPENIMAGEDENOISE"
scn.render.resolution_x, scn.render.resolution_y = 1280, 720
scn.render.resolution_percentage = 100
scn.render.filepath = out
scn.render.image_settings.file_format = "PNG"
scn.view_settings.view_transform = "Filmic" if "Filmic" in [x.identifier for x in scn.view_settings.bl_rna.properties["view_transform"].enum_items] else "Standard"
scn.cycles.max_bounces = 6

bpy.ops.import_scene.gltf(filepath=glb)


def set_world(color, strength=1.0):
    w = bpy.data.worlds.new("W")
    scn.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = color
    bg.inputs["Strength"].default_value = strength


def emissive(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"]
    n.inputs["Base Color"].default_value = (0, 0, 0, 1)
    n.inputs["Emission Color"].default_value = color
    n.inputs["Emission Strength"].default_value = strength
    return m


def add_box(loc, size, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    o.data.materials.append(material)
    return o


def floor(color, rough=0.5, size=30, z=0.0):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    f = bpy.context.object
    m = bpy.data.materials.new("Floor")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    f.data.materials.append(m)
    return f


def neon_grid(extent=10, step=0.5, z=0.002, strength=1.2, w=0.012):
    m = emissive("Grid", (1, 1, 1, 1), strength)
    n = int(extent / step)
    for i in range(-n, n + 1):
        add_box((i * step, 0, z), (w, extent * 2, 0.002), m)
        add_box((0, i * step, z), (extent * 2, w, 0.002), m)


def area(loc, target, size, energy, color=(1, 1, 1)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.object
    l.data.size = size
    l.data.energy = energy
    l.data.color = color
    d = Vector(target) - Vector(loc)
    l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return l


def point(loc, energy, color=(1, 1, 1), radius=0.1):
    bpy.ops.object.light_add(type="POINT", location=loc)
    l = bpy.context.object
    l.data.energy = energy
    l.data.color = color
    l.data.shadow_soft_size = radius
    return l


def camera(loc, target, lens=50):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object
    c.data.lens = lens
    d = Vector(target) - Vector(loc)
    c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    scn.camera = c
    return c


def glow(threshold=0.8, size=7):
    scn.use_nodes = True
    nt = scn.node_tree
    nt.nodes.clear()
    rl = nt.nodes.new("CompositorNodeRLayers")
    g = nt.nodes.new("CompositorNodeGlare")
    g.glare_type = "BLOOM"
    g.quality = "HIGH"
    g.threshold = threshold
    g.size = size
    g.mix = -0.55
    c = nt.nodes.new("CompositorNodeComposite")
    nt.links.new(rl.outputs["Image"], g.inputs["Image"])
    nt.links.new(g.outputs["Image"], c.inputs["Image"])


if mode == "virus":
    set_world((0, 0, 0, 1), 0.0)
    floor((0.005, 0.005, 0.008, 1), rough=0.25, z=-1.0)
    neon_grid(extent=8, step=0.5, z=-0.998, strength=0.35, w=0.008)
    point((0, -2.2, 0.6), 25, (1.0, 0.15, 0.4), 0.3)
    area((2.5, -2.5, 2.0), (0, 0, 0), 2.0, 60, (0.6, 0.7, 1.0))
    for o in list(bpy.data.objects):
        if o.name == "Virus":
            o.rotation_euler = (0, 0, math.radians(-25))
    camera((1.6, -3.9, 0.55), (0, 0, 0.05), lens=45)
    glow(1.3, 7)
elif mode == "trex":
    set_world((0.01, 0.012, 0.018, 1), 1.0)
    floor((0.01, 0.01, 0.012, 1), rough=0.55, z=0.0)
    neon_grid(extent=8, step=0.5, z=0.002, strength=1.4, w=0.012)
    area((-2.0, -3.0, 3.0), (0, 0, 0.5), 3.0, 260, (1, 1, 1))
    area((3.0, 1.0, 2.0), (0, 0, 0.5), 2.0, 140, (0.5, 0.7, 1.0))
    camera((-1.9, -2.6, 0.95), (0, 0, 0.5), lens=50)
    glow(0.9, 6)
elif mode in ("computer", "hero"):
    if tex:
        img = bpy.data.images.load(tex)
        for ob in bpy.data.objects:
            if ob.name.startswith("Screen"):
                m = bpy.data.materials.new("ScreenGlow")
                m.use_nodes = True
                nt = m.node_tree
                b = nt.nodes["Principled BSDF"]
                t = nt.nodes.new("ShaderNodeTexImage")
                t.image = img
                nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
                b.inputs["Emission Strength"].default_value = 1.5
                b.inputs["Base Color"].default_value = (0, 0, 0, 1)
                ob.data.materials.clear()
                ob.data.materials.append(m)
    if mode == "computer":
        set_world((0.05, 0.055, 0.065, 1), 1.0)
        floor((0.12, 0.12, 0.13, 1), rough=0.7)
        area((-2.0, -2.5, 3.0), (0, 0, 0.9), 3.0, 220, (1.0, 0.95, 0.85))
        area((2.5, -1.0, 2.0), (0, 0, 0.9), 2.5, 90, (0.7, 0.8, 1.0))
        area((0, 2.0, 2.0), (0, 0, 0.9), 2.5, 80, (1, 1, 1))
        camera((-1.75, -2.0, 1.55), (0, 0.05, 0.95), lens=38)
    else:
        set_world((0.01, 0.012, 0.015, 1), 1.0)
        floor((0.07, 0.05, 0.04, 1), rough=0.6)
        add_box((0, 0.62, 1.5), (4.0, 0.05, 3.0), emissive("dummy", (0, 0, 0, 1), 0))  # back wall
        wall = bpy.context.object
        wm = bpy.data.materials.new("Wall")
        wm.use_nodes = True
        wm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.11, 0.095, 1)
        wm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
        wall.data.materials.clear()
        wall.data.materials.append(wm)
        point((-1.0, -0.9, 1.9), 70, (1.0, 0.72, 0.4), 0.12)   # desk lamp / bulb, warm
        area((2.8, -0.5, 1.8), (0, 0, 1.0), 1.2, 60, (0.45, 0.6, 1.0))  # cold window light
        point((0, -0.45, 1.05), 6, (0.4, 1.0, 0.6), 0.1)       # screen glow spill
        camera((0.85, -1.85, 1.38), (0.0, 0.0, 0.98), lens=40)
        glow(2.2, 6)

if os.environ.get("CAM"):
    v = [float(x) for x in os.environ["CAM"].split(",")]
    scn.camera.location = v[:3]
    scn.camera.rotation_euler = (Vector(v[3:6]) - Vector(v[:3])).to_track_quat("-Z", "Y").to_euler()
bpy.ops.render.render(write_still=True)
print("RENDERED", out)
