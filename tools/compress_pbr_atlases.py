"""
Compresses the 4 Blender-baked 2048x2048 PBR texture atlases from PNG to high-precision WebP,
shrinking Android APK/AAB size by ~50% while preserving crisp Normal, AO, Specular/Roughness, and Albedo maps.
"""
import os
from PIL import Image

SPRITES_DIR = r"e:\Dune Caravan\public\sprites"

TARGETS = [
    ("convoy_albedo.png", "convoy_albedo.webp", {"quality": 96, "method": 6}),
    ("convoy_normal.png", "convoy_normal.webp", {"lossless": True, "quality": 100, "method": 5}),
    ("convoy_ao.png", "convoy_ao.webp", {"quality": 96, "method": 6}),
    ("convoy_mask.png", "convoy_mask.webp", {"lossless": True, "quality": 100, "method": 5}),
]

total_before = 0
total_after = 0

for src_name, dst_name, opts in TARGETS:
    src = os.path.join(SPRITES_DIR, src_name)
    dst = os.path.join(SPRITES_DIR, dst_name)
    if not os.path.exists(src):
        print(f"Skip missing {src}")
        continue
    b_size = os.path.getsize(src)
    total_before += b_size
    img = Image.open(src)
    img.save(dst, format="WEBP", **opts)
    a_size = os.path.getsize(dst)
    total_after += a_size
    os.remove(src)
    print(f"{src_name} ({b_size/1024/1024:.2f} MB) -> {dst_name} ({a_size/1024/1024:.2f} MB) [removed temp PNG]", flush=True)

print(f"TOTAL PBR ATLASES: {total_before/1024/1024:.2f} MB -> {total_after/1024/1024:.2f} MB (Saved {(total_before-total_after)/1024/1024:.2f} MB)", flush=True)
