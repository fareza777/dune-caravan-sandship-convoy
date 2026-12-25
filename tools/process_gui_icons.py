"""
Processes our Nano Banana 3 Custom 4x4 GUI Control Icon Sheet into a clean
transparent-background 512x512 WebP atlas (`public/art/ui_icons_atlas.webp`, 128x128 per icon).
"""
import os
import numpy as np
from PIL import Image, ImageFilter

SRC = r"C:\Users\FAJAR\.gemini\antigravity\brain\839e3240-7329-4840-9b14-3052b5e9f555\arabian_industrial_ui_icons_4x4_1798156869560.jpg"
DST = r"e:\Dune Caravan\public\art\ui_icons_atlas.webp"

img = Image.open(SRC).convert("RGBA")
sw, sh = img.size
cw, ch = sw / 4.0, sh / 4.0
CELL = 256
atlas = Image.new("RGBA", (CELL * 4, CELL * 4), (0, 0, 0, 0))

for row in range(4):
    for col in range(4):
        cell = img.crop((int(col * cw), int(row * ch), int((col + 1) * cw), int((row + 1) * ch)))
        cell = cell.resize((CELL, CELL), Image.Resampling.LANCZOS)
        arr = np.array(cell, dtype=np.float32)
        lum = np.max(arr[:, :, :3], axis=2)

        # Flood-fill pure black #000000 exterior cleanly while keeping interior shadows intact
        h, w = lum.shape
        visited = np.zeros((h, w), dtype=bool)
        bg = np.zeros((h, w), dtype=bool)
        stack = []
        for x in range(w):
            stack.append((x, 0))
            stack.append((x, h - 1))
        for y in range(h):
            stack.append((0, y))
            stack.append((w - 1, y))

        while stack:
            x, y = stack.pop()
            if x < 0 or x >= w or y < 0 or y >= h or visited[y, x]:
                continue
            visited[y, x] = True
            if lum[y, x] < 22.0:
                bg[y, x] = True
                stack.append((x + 1, y))
                stack.append((x - 1, y))
                stack.append((x, y + 1))
                stack.append((x, y - 1))

        alpha = np.where(bg, 0.0, 255.0)
        soft = np.clip((lum - 10.0) / 24.0, 0.0, 1.0) * 255.0
        pad = np.pad(bg, 2, mode="edge")
        near = (
            pad[:-4, 2:-2] | pad[4:, 2:-2] | pad[2:-2, :-4] | pad[2:-2, 4:]
            | pad[1:-3, 2:-2] | pad[3:-1, 2:-2] | pad[2:-2, 1:-3] | pad[2:-2, 3:-1]
        )
        alpha = np.where(bg, 0.0, np.where(near, np.minimum(alpha, soft), alpha))
        arr[:, :, 3] = alpha
        out_cell = Image.fromarray(arr.astype(np.uint8), "RGBA")
        r, g, b, a = out_cell.split()
        rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=0.9, percent=90, threshold=2))
        sr, sg, sb = rgb.split()
        atlas.paste(Image.merge("RGBA", (sr, sg, sb, a)), (col * CELL, row * CELL))

atlas.save(DST, "WEBP", quality=94, method=6)
print(f"Saved custom GUI icons atlas: {DST} ({atlas.size}, {os.path.getsize(DST)//1024} KB)")
