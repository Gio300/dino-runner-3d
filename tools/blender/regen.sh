#!/usr/bin/env bash
# Regenerate every model + preview.
#   BLENDER=/path/to/blender [DINO_BLENDER_OUT=/some/dir] [SAMPLES=96] ./regen.sh
# Output: $DINO_BLENDER_OUT/models/*.glb and $DINO_BLENDER_OUT/previews/*.png (default: ./blender-out)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
B="${BLENDER:-blender}"
export DINO_BLENDER_OUT="${DINO_BLENDER_OUT:-$PWD/blender-out}"
OUT="$DINO_BLENDER_OUT"
mkdir -p "$OUT/models" "$OUT/previews"
rm -f "$OUT/models/stats.json"
for s in make_computer make_trex make_virus; do "$B" -b --python "$HERE/$s.py" | grep -E "EXPORTED|Error|Traceback" || true; done
python3 "$HERE/make_screen_tex.py"
export SAMPLES="${SAMPLES:-96}"
R="$HERE/render_preview.py"
"$B" -b --python "$R" -- computer "$OUT/models/vintage_computer.glb" "$OUT/previews/computer_preview.png" | grep RENDERED
"$B" -b --python "$R" -- hero "$OUT/models/vintage_computer.glb" "$OUT/previews/computer_hero.png" "$OUT/previews/_screen_tex.png" | grep RENDERED
"$B" -b --python "$R" -- trex "$OUT/models/trex_voxel.glb" "$OUT/previews/trex_preview.png" | grep RENDERED
"$B" -b --python "$R" -- virus "$OUT/models/virus.glb" "$OUT/previews/virus_preview.png" | grep RENDERED
