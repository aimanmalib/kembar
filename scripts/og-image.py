#!/usr/bin/env python3
"""Draw public/og.png (1200x630) for link previews: the Kembar wordmark, the event
label and the seeded note titles as plain cards. Run by hand when the label or
seed changes: python3 scripts/og-image.py  (needs Pillow + DejaVu fonts)."""
import json
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = pathlib.Path("/usr/share/fonts/truetype/dejavu")
label = json.loads((ROOT / "src/data/label.json").read_text())
seed = json.loads((ROOT / "src/data/seed.json").read_text())

W, H = 1200, 630
BG, FG, MUTED, LINE = "#ffffff", "#202124", "#5f6368", "#e0e0e0"
SWATCH = {"yellow": "#fff8b8", "green": "#e2f6d3", "blue": "#d3e3fd", "purple": "#efe0f7"}

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
big = ImageFont.truetype(str(FONTS / "DejaVuSans-Bold.ttf"), 88)
mid = ImageFont.truetype(str(FONTS / "DejaVuSans.ttf"), 30)
small = ImageFont.truetype(str(FONTS / "DejaVuSans.ttf"), 22)
card = ImageFont.truetype(str(FONTS / "DejaVuSans-Bold.ttf"), 20)

d.text((72, 72), label["appName"], font=big, fill=FG)
d.text((72, 186), "A clean-room rehearsal clone of a notes app", font=mid, fill=MUTED)

def fit(text: str, width: int) -> str:
    """Cut text with an ellipsis so it stays inside its card."""
    if d.textlength(text, font=small) <= width:
        return text
    while text and d.textlength(text + "…", font=small) > width:
        text = text[:-1]
    return text.rstrip() + "…"


# Seeded notes as a small three-column board on the lower half.
x0, y0, cw, gap = 72, 270, 340, 18
cols = [y0, y0, y0]
for i, note in enumerate(seed["notes"][:9]):
    c = i % 3
    lines = note.get("text", "").split("\n")[:2] if "text" in note else [t for t, _ in note["list"][:2]]
    h = 52 + 30 * len(lines)
    x, y = x0 + c * (cw + gap), cols[c]
    if y + h > H - 80:
        continue
    d.rounded_rectangle((x, y, x + cw, y + h), radius=10, fill=SWATCH.get(note.get("color", ""), BG), outline=LINE, width=2)
    d.text((x + 18, y + 14), note["title"], font=card, fill=FG)
    for j, line in enumerate(lines):
        d.text((x + 18, y + 48 + 30 * j), fit(line, cw - 36), font=small, fill=MUTED)
    cols[c] = y + h + gap

d.rectangle((0, H - 56, W, H), fill=FG)
d.text((72, H - 42), label["text"], font=small, fill=BG)
out = ROOT / "public/og.png"
img.save(out, optimize=True)
print(out, out.stat().st_size, "bytes")
