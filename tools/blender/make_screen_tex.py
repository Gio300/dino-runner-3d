"""Makes previews/_screen_tex.png: a retro CRT 'owner away' screen used ONLY for the hero render (not exported)."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
W, H = 640, 480
img = Image.new("RGB", (W, H), (6, 22, 14))
d = ImageDraw.Draw(img)
try:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 22)
    fs = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 16)
except Exception:
    f = fs = ImageFont.load_default()
G = (110, 255, 160)
d.text((30, 24), "C:\\> DINO.EXE   v1.0", fill=G, font=f)
d.text((30, 60), "OWNER: not found. last seen: 1994", fill=G, font=fs)
art = [
"..............#######.", ".............#########", ".............##.######", ".............#########", ".............#########",
".............#####....", "#...........######....", "##.........########.##", "###........########.##", "####.......#########..",
"#####.....##########..", ".######...##########..", "..###################.", "...##################..", "....################...", ".....####..####........", "......###..##..........",
]
for r, row in enumerate(art):
    for c, ch in enumerate(row):
        if ch == "#":
            d.rectangle([60 + c * 14, 120 + r * 14, 60 + c * 14 + 13, 120 + r * 14 + 13], fill=G)
for x in range(0, W, 14):
    pass
d.text((30, 400), "> the computer keeps running...", fill=G, font=fs)
d.rectangle([30, 430, 46, 446], fill=G)
for y in range(0, H, 3):
    d.line([(0, y), (W, y)], fill=(0, 0, 0), width=1)
img = img.point(lambda v: int(v * 0.9))
root = os.path.abspath(os.environ.get("DINO_BLENDER_OUT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
os.makedirs(os.path.join(root, "previews"), exist_ok=True)
img.save(os.path.join(root, "previews", "_screen_tex.png"))
