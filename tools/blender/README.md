# Blender asset scripts

Headless Blender (4.2 LTS, Python/bpy) scripts that generate the low-poly 3D assets used by the intro cutscene.
Everything is procedural, so any model can be regenerated or tweaked by editing a script.

| Script | Output |
| --- | --- |
| `make_computer.py` | `models/vintage_computer.glb` |
| `make_trex.py` | `models/trex_voxel.glb` |
| `make_virus.py` | `models/virus.glb` |
| `render_preview.py` | 1280x720 Cycles previews (also round-trip imports the .glb to test it) |
| `make_screen_tex.py` | fake CRT screen image used only for the hero render |
| `quantize_previews.py` | shrinks previews to 256-color PNG for git |
| `inspect_glb.py` | prints materials / nodes / attributes / animations of a .glb |
| `glb_to_gltf.py` | makes the text-only embedded `.gltf` twin of a `.glb` |
| `decode_b64.sh` | decodes `assets/_b64/**/*.b64` into the real binary files |
| `regen.sh` | runs all of the above |

```bash
BLENDER=/path/to/blender-4.2/blender DINO_BLENDER_OUT=./blender-out bash tools/blender/regen.sh
# models -> blender-out/models/*.glb, previews -> blender-out/previews/*.png
```

Rendering uses Cycles on CPU (works on machines without a GPU / OpenGL). `common.py` holds shared helpers
(material creation, vertex-color painting, glTF export, triangle counting).

Conventions: meters, Blender Z-up exported as glTF Y-up (`export_yup`). Objects face Blender -Y, which is **+Z in Three.js**.
