"""Shrink previews for committing to git (256-color PNG). Usage: quantize_previews.py <srcdir> <dstdir>"""
import sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for n in sorted(os.listdir(src)):
    if n.startswith("_") or not n.endswith(".png"):
        continue
    im = Image.open(os.path.join(src, n)).convert("RGB")
    q = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    q.save(os.path.join(dst, n), optimize=True)
    print(n, os.path.getsize(os.path.join(dst, n)))
