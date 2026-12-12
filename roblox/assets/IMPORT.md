# Mesh import notes

These files are optional. The place already builds the gray voxel T-rex, cacti, neon floor, and asteroid out of Parts, so Studio Play works with zero imports.

| File | What it is |
| --- | --- |
| `trex_original_voxel.obj` | Half-resolution Chrome T-rex trace from `src/shared/Sprites.luau` (`stand`). Not `assets/models/trex_voxel.glb`. |
| `cactus_small.obj` | Same source, frame `cactusSmall0`. |
| `neon_pillar.obj` | A stage pylon. |
| `sky_asteroid.obj` | A low blocky mass for the distant sky threat. |

`tools/blender/export_roblox_assets.py` writes the OBJs. If Blender is on PATH it also writes an FBX next to each OBJ after merging doubles and fixing normals.

To use one in Studio: **Import 3D**, pick the OBJ or FBX, then swap the generated Part model for a MeshPart. Keep the Part dino until that import looks right. Scale is in studs at the same 0.46 stride the place uses.
