"""Generates simple placeholder artwork for the LOCAL development seed (not used in production)."""
from PIL import Image, ImageDraw, ImageFilter
import os, math
out = os.path.join(os.path.dirname(__file__), "assets")
palettes = {
  "latte": ("#7c4a2d", "#e9c9a4"), "espresso": ("#3b2416", "#8b5a3c"), "mocha": ("#4a2c1d", "#c08457"),
  "matcha": ("#2f5d34", "#a7d39b"), "orange": ("#c2410c", "#fdba74"), "berry": ("#7e1d4f", "#f9a8d4"),
  "croissant": ("#9a5b13", "#fcd34d"), "cake": ("#831843", "#fbcfe8"), "cookie": ("#78350f", "#fde68a"),
  "burger": ("#7c2d12", "#fca5a5"), "salad": ("#14532d", "#bbf7d0"), "sandwich": ("#854d0e", "#fef08a"),
  "cover": ("#064e3b", "#34d399"), "logo": ("#064e3b", "#059669"),
}
def grad(w, h, a, b):
  img = Image.new("RGB", (w, h), a); d = ImageDraw.Draw(img)
  ca = tuple(int(a[i:i+2], 16) for i in (1, 3, 5)); cb = tuple(int(b[i:i+2], 16) for i in (1, 3, 5))
  for y in range(h):
    t = y / h; d.line([(0, y), (w, y)], fill=tuple(int(ca[k] + (cb[k] - ca[k]) * t) for k in range(3)))
  return img
for name, (a, b) in palettes.items():
  w, h = (1600, 600) if name == "cover" else (512, 512) if name == "logo" else (800, 600)
  img = grad(w, h, b, a); d = ImageDraw.Draw(img)
  if name == "cover":
    for i in range(14):
      x = (i * 137) % w; y = (i * 89) % h; r = 40 + (i * 23) % 90
      d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 40), outline=None)
    img = img.filter(ImageFilter.GaussianBlur(6))
  elif name == "logo":
    d.rounded_rectangle([96, 96, 416, 416], radius=60, outline="#ecfdf5", width=28)
    d.line([(176, 336), (176, 196), (256, 286), (336, 196), (336, 336)], fill="#ecfdf5", width=30, joint="curve")
  else:
    cx, cy, r = w // 2, h // 2 + 20, 190
    d.ellipse([cx - r - 30, cy - r + 60, cx + r + 30, cy + r + 100], fill=(0, 0, 0))
    img = img.filter(ImageFilter.GaussianBlur(18)); d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill="#fafaf9")
    d.ellipse([cx - r + 40, cy - r + 40, cx + r - 40, cy + r - 40], fill=a)
    d.ellipse([cx - 60, cy - 90, cx + 20, cy - 40], fill=b)
  img.save(os.path.join(out, f"{name}.jpg"), quality=82)
print("ok")
