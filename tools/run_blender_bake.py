"""
Runs the headless Blender 4.5 PBR bake pipeline and packs all 23 3D-baked sprites
into 4 pixel-aligned WebGL2 texture atlases:
  - public/sprites/convoy_albedo.png
  - public/sprites/convoy_normal.png
  - public/sprites/convoy_ao.png
  - public/sprites/convoy_mask.png
  - public/sprites/convoy_atlas.json
"""

import json
import os
import subprocess
import sys
from PIL import Image, ImageFilter

BLENDER_EXE = r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"
ROOT = r"e:\Dune Caravan"
BAKE_SCRIPT = os.path.join(ROOT, "tools", "blender", "bake_sandships.py")
RENDER_DIR = os.path.join(ROOT, "tools", "blender", "renders")
OUT_SPRITES = os.path.join(ROOT, "public", "sprites")


def run_blender():
    if not os.path.exists(BLENDER_EXE):
        raise FileNotFoundError(f"Blender 4.5 not found at {BLENDER_EXE}")
    cmd = [BLENDER_EXE, "--background", "--python-exit-code", "1", "--python", BAKE_SCRIPT, "--", RENDER_DIR]
    print("Launching Blender 4.5 headless bake:", " ".join(cmd), flush=True)
    res = subprocess.run(cmd, check=True)
    return res.returncode


def pack_atlases():
    os.makedirs(OUT_SPRITES, exist_ok=True)
    with open(os.path.join(RENDER_DIR, "bake_manifest.json"), "r", encoding="utf-8") as f:
        manifest = json.load(f)

    # Shelf-pack into a compact power-of-two 2048x2048 atlas with 6px padding (fits 1x512 + 18x384 + 4x288!)
    ATLAS_W = 2048
    PAD = 6

    # Sort tallest first for tight shelf packing
    items = sorted(manifest, key=lambda m: -m["size"])
    placements = []
    cx, cy, row_h = PAD, PAD, 0
    for item in items:
        sz = item["size"]
        if cx + sz + PAD > ATLAS_W:
            cx = PAD
            cy += row_h + PAD
            row_h = 0
        placements.append({
            "id": item["id"],
            "x": cx,
            "y": cy,
            "w": sz,
            "h": sz,
            "orthoScale": item["orthoScale"],
        })
        cx += sz + PAD
        row_h = max(row_h, sz)

    needed_h = cy + row_h + PAD
    ATLAS_H = 1024 if needed_h <= 1024 else 2048
    if needed_h > 2048:
        raise RuntimeError(f"Atlas overflow: needed_h={needed_h} > 2048")

    # Create 4 perfectly aligned atlases
    defaults = {
        "albedo": (0, 0, 0, 0),
        "normal": (128, 128, 255, 0),
        "ao": (255, 255, 255, 0),
        "mask": (128, 0, 0, 0),
    }

    for channel, bg in defaults.items():
        atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H), bg)
        for p in placements:
            path = os.path.join(RENDER_DIR, channel, f"{p['id']}.png")
            img = Image.open(path).convert("RGBA")
            if img.size != (p["w"], p["h"]):
                img = img.resize((p["w"], p["h"]), Image.Resampling.LANCZOS)
            # Crisp unsharp pass on RGB albedo ONLY (keeps alpha razor clean, zero dark halos!)
            if channel == "albedo":
                r, g, b, a = img.split()
                rgb = Image.merge("RGB", (r, g, b)).filter(
                    ImageFilter.UnsharpMask(radius=1.0, percent=105, threshold=2)
                )
                sr, sg, sb = rgb.split()
                img = Image.merge("RGBA", (sr, sg, sb, a))
            atlas.paste(img, (p["x"], p["y"]))
        out_path = os.path.join(OUT_SPRITES, f"convoy_{channel}.png")
        atlas.save(out_path, optimize=True)
        print(f"Packed {out_path} ({ATLAS_W}x{ATLAS_H}, used_h={needed_h})", flush=True)

    atlas_meta = {
        "width": ATLAS_W,
        "height": ATLAS_H,
        "sprites": {
            p["id"]: {
                "x": p["x"],
                "y": p["y"],
                "w": p["w"],
                "h": p["h"],
                "u0": p["x"] / ATLAS_W,
                "v0": p["y"] / ATLAS_H,
                "u1": (p["x"] + p["w"]) / ATLAS_W,
                "v1": (p["y"] + p["h"]) / ATLAS_H,
                "orthoScale": p["orthoScale"],
            }
            for p in placements
        },
    }
    meta_path = os.path.join(OUT_SPRITES, "convoy_atlas.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(atlas_meta, f, indent=2)
    print(f"Wrote atlas metadata: {meta_path} ({len(placements)} sprites)", flush=True)


if __name__ == "__main__":
    if "--pack-only" not in sys.argv:
        run_blender()
    pack_atlases()
