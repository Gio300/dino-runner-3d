#!/usr/bin/env bash
# Turns assets/_b64/**/*.b64 (text copies of the binary files) into the real .glb / .png files, then removes assets/_b64.
# Run from the repo root:  bash tools/blender/decode_b64.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
cd assets/_b64
for f in $(find . -name '*.b64'); do
  rel="${f#./}"; out="../../${rel%.b64}"
  mkdir -p "$(dirname "$out")"
  base64 -d "$f" > "$out"
  ls -la "$out"
done
cd ../..
git rm -rq assets/_b64
echo "decoded; now: git add -A && git commit -m 'Decode Blender binary assets' && git push"
