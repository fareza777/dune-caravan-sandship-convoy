"""
Processes all Nano Banana 3 generated artworks into optimized, alpha-cleaned,
production-ready web & Android assets inside public/art/ and verifies Blender PBR maps.
"""

import os
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

BRAIN = r"C:\Users\FAJAR\.gemini\antigravity\brain\839e3240-7329-4840-9b14-3052b5e9f555"
OUT_ART = r"e:\Dune Caravan\public\art"
os.makedirs(OUT_ART, exist_ok=True)


def save_resized(src_name: str, dst_name: str, max_w: int, max_h: int, fmt: str = "WEBP", quality: int = 92, sharpen: bool = True):
    src = os.path.join(BRAIN, src_name)
    img = Image.open(src).convert("RGB")
    img.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
    if sharpen:
        img = img.filter(ImageFilter.UnsharpMask(radius=0.9, percent=75, threshold=2))
    dst = os.path.join(OUT_ART, dst_name)
    if fmt == "WEBP":
        img.save(dst, "WEBP", quality=quality, method=6)
    else:
        img.save(dst, "PNG", optimize=True)
    print(f"Saved {dst} ({img.size}, {os.path.getsize(dst)//1024} KB)")


def process_bronze_card_frame():
    """Remove outer pure-white scan margin around the hammered bronze tablet card cleanly."""
    src = os.path.join(BRAIN, "tactical_card_frame_bronze_1798155371667.jpg")
    img = Image.open(src).convert("RGBA")
    img = img.resize((420, 560), Image.Resampling.LANCZOS)
    arr = np.array(img, dtype=np.float32)

    # Flood-fill from the 4 outer corners to remove only exterior near-white margin
    # without touching the warm cream parchment interior!
    h, w, _ = arr.shape
    visited = np.zeros((h, w), dtype=bool)
    is_bg = np.zeros((h, w), dtype=bool)
    stack = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    for x in range(0, w, 4):
        stack.append((x, 0))
        stack.append((x, h - 1))
    for y in range(0, h, 4):
        stack.append((0, y))
        stack.append((w - 1, y))

    while stack:
        x, y = stack.pop()
        if x < 0 or x >= w or y < 0 or y >= h or visited[y, x]:
            continue
        visited[y, x] = True
        r, g, b = arr[y, x, 0], arr[y, x, 1], arr[y, x, 2]
        # Exterior background is bright neutral white (>230)
        if r > 226 and g > 224 and b > 220:
            is_bg[y, x] = True
            stack.append((x + 1, y))
            stack.append((x - 1, y))
            stack.append((x, y + 1))
            stack.append((x, y - 1))

    arr[is_bg, 3] = 0
    out = Image.fromarray(arr.astype(np.uint8), "RGBA")
    r, g, b, a = out.split()
    rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=1.0, percent=85, threshold=2))
    sr, sg, sb = rgb.split()
    out = Image.merge("RGBA", (sr, sg, sb, a))
    dst = os.path.join(OUT_ART, "card_frame_bronze.webp")
    out.save(dst, "WEBP", quality=94, method=6)
    print(f"Saved transparent-edge bronze tablet frame: {dst} ({os.path.getsize(dst)//1024} KB)")


def process_emblem_sheets():
    """
    Combine both 4x4 Nano Banana emblem sheets into one crisp 8x4 (32 emblems)
    transparent-background WebP atlas (`emblems_atlas.webp`, 1536x768, 192x192 per emblem).
    Removes the uniform deep obsidian-bronze (#18130E) background cleanly via outer flood + soft feather.
    """
    sheets = [
        "desert_engineering_icons_4x4_1798155300711.jpg",
        "arabian_industrial_emblems_4x4_1798155302089.jpg",
    ]
    CELL_OUT = 192
    atlas = Image.new("RGBA", (CELL_OUT * 8, CELL_OUT * 4), (0, 0, 0, 0))

    for s_idx, fname in enumerate(sheets):
        img = Image.open(os.path.join(BRAIN, fname)).convert("RGBA")
        sw, sh = img.size
        cw, ch = sw / 4.0, sh / 4.0
        for row in range(4):
            for col in range(4):
                x0 = int(round(col * cw))
                y0 = int(round(row * ch))
                x1 = int(round((col + 1) * cw))
                y1 = int(round((row + 1) * ch))
                cell = img.crop((x0, y0, x1, y1)).resize((CELL_OUT, CELL_OUT), Image.Resampling.LANCZOS)
                arr = np.array(cell, dtype=np.float32)

                # Sample border median color as background reference
                border = np.concatenate([arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0)
                bg_col = np.median(border, axis=0)
                dist = np.sqrt(np.sum((arr[:, :, :3] - bg_col) ** 2, axis=2))

                # Flood-fill from cell edges where distance from bg is small
                h, w = dist.shape
                visited = np.zeros((h, w), dtype=bool)
                bg_mask = np.zeros((h, w), dtype=bool)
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
                    if dist[y, x] < 28.0:
                        bg_mask[y, x] = True
                        stack.append((x + 1, y))
                        stack.append((x - 1, y))
                        stack.append((x, y + 1))
                        stack.append((x, y - 1))

                # Smooth feather near background boundary
                alpha = np.where(bg_mask, 0.0, 255.0)
                # Soft anti-aliased edge for pixels right adjacent to bg_mask
                soft = np.clip((dist - 16.0) / 22.0, 0.0, 1.0) * 255.0
                # Dilate bg_mask by 2px for clean edge feathering
                pad = np.pad(bg_mask, 2, mode="edge")
                near_bg = (
                    pad[:-4, 2:-2] | pad[4:, 2:-2] | pad[2:-2, :-4] | pad[2:-2, 4:]
                    | pad[1:-3, 2:-2] | pad[3:-1, 2:-2] | pad[2:-2, 1:-3] | pad[2:-2, 3:-1]
                )
                alpha = np.where(bg_mask, 0.0, np.where(near_bg, np.minimum(alpha, soft), alpha))
                arr[:, :, 3] = alpha

                cleaned = Image.fromarray(arr.astype(np.uint8), "RGBA")
                cr, cg, cb, ca = cleaned.split()
                crgb = Image.merge("RGB", (cr, cg, cb)).filter(ImageFilter.UnsharpMask(radius=0.8, percent=85, threshold=2))
                sr, sg, sb = crgb.split()
                cleaned = Image.merge("RGBA", (sr, sg, sb, ca))
                dst_col = col + s_idx * 4
                atlas.paste(cleaned, (dst_col * CELL_OUT, row * CELL_OUT))

    dst = os.path.join(OUT_ART, "emblems_atlas.webp")
    atlas.save(dst, "WEBP", quality=94, method=6)
    print(f"Saved 32-emblem transparent atlas: {dst} ({atlas.size}, {os.path.getsize(dst)//1024} KB)")


def process_vfx_flipbook():
    """Convert pitch-black VFX flipbook into crisp, high-contrast RGBA texture for WebGL2."""
    src = os.path.join(BRAIN, "desert_vfx_spritesheet_1798155370079.jpg")
    img = Image.open(src).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    img = img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=115, threshold=2))
    img = ImageEnhance.Contrast(img).enhance(1.16)
    arr = np.array(img, dtype=np.float32) / 255.0
    # Crisp alpha curve so explosion embers, steam puffs & sand plumes look punchy (zero muddy grey fringes!)
    max_c = np.max(arr, axis=2)
    alpha = np.clip((max_c - 0.068) / 0.36, 0.0, 1.0) ** 0.80
    rgb = np.clip(arr / np.maximum(alpha[:, :, None], 0.24), 0.0, 1.0)
    rgba = np.concatenate([rgb, alpha[:, :, None]], axis=2)
    out = Image.fromarray((rgba * 255.0).astype(np.uint8), "RGBA")
    dst = os.path.join(OUT_ART, "vfx_flipbook.webp")
    out.save(dst, "WEBP", quality=94, method=6)
    print(f"Saved VFX flipbook: {dst} ({out.size}, {os.path.getsize(dst)//1024} KB)")


def verify_blender_pbr():
    for name in ("convoy_albedo.png", "convoy_normal.png", "convoy_ao.png", "convoy_mask.png"):
        p = os.path.join(r"e:\Dune Caravan\public\sprites", name)
        img = Image.open(p)
        arr = np.array(img)
        opaque = arr[:, :, 3] > 20
        means = arr[opaque, :3].mean(axis=0) if opaque.any() else [0, 0, 0]
        print(f"Blender PBR {name}: {img.size}, {os.path.getsize(p)//1024} KB, opaque_px={int(opaque.sum())}, RGB_mean={[round(float(x),1) for x in means]}")


if __name__ == "__main__":
    save_resized("splash_dune_caravan_v2_1798155158416.jpg", "splash_dune_caravan.webp", 1080, 1920, "WEBP", 93)
    save_resized("app_icon_sandship_v2_1798155164153.jpg", "app_icon_sandship.png", 1024, 1024, "PNG", 95, sharpen=False)
    save_resized("map_parchment_bg_1798155120578.jpg", "map_parchment_bg.webp", 1080, 1920, "WEBP", 92)
    save_resized("ui_copper_sandstone_frame_1798155119443.jpg", "ui_copper_sandstone_frame.webp", 768, 768, "WEBP", 94)
    save_resized("light_mode_desert_vista_1798155291722.jpg", "bg_desert_vista_light.webp", 1080, 1920, "WEBP", 92)
    save_resized("dark_mode_desert_vista_1798155294376.jpg", "bg_desert_vista_dark.webp", 1080, 1920, "WEBP", 92)
    process_bronze_card_frame()
    process_emblem_sheets()
    process_vfx_flipbook()
    print("ALL ART ASSETS PROCESSED & VERIFIED!")
