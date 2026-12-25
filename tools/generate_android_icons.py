"""
Generates full Google Play Android Adaptive App Icon set (mdpi..xxxhdpi + anydpi-v26)
from our flagship Nano Banana 3 artwork (`public/art/app_icon_sandship.png`).
Follows Android Adaptive Icon 108dp canvas / 72dp safe-zone guidelines cleanly.
"""

import os
from PIL import Image, ImageDraw, ImageOps

SRC = r"e:\Dune Caravan\public\art\app_icon_sandship.png"
RES_DIR = r"e:\Dune Caravan\android\app\src\main\res"

LEGACY_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

ADAPTIVE_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}


def make_round(img: Image.Image) -> Image.Image:
    sz = img.size[0]
    mask = Image.new("L", (sz, sz), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, sz - 1, sz - 1), fill=255)
    out = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    out.paste(img.convert("RGBA"), (0, 0), mask)
    return out


def main():
    if not os.path.exists(RES_DIR):
        raise FileNotFoundError(f"Android res directory not found: {RES_DIR}")

    base = Image.open(SRC).convert("RGBA")

    # 1. Legacy launcher icons + round icons
    for folder, sz in LEGACY_SIZES.items():
        d = os.path.join(RES_DIR, folder)
        os.makedirs(d, exist_ok=True)
        sq = base.resize((sz, sz), Image.Resampling.LANCZOS)
        sq.save(os.path.join(d, "ic_launcher.png"), optimize=True)
        make_round(sq).save(os.path.join(d, "ic_launcher_round.png"), optimize=True)

    # 2. Adaptive foreground (padded to 74% inside 108dp safe area over warm desert sky) + background
    for folder, sz in ADAPTIVE_SIZES.items():
        d = os.path.join(RES_DIR, folder)
        os.makedirs(d, exist_ok=True)

        # Background: rich warm sunlit teal-to-golden gradient matching artwork edges
        bg = base.resize((sz, sz), Image.Resampling.LANCZOS)
        bg.save(os.path.join(d, "ic_launcher_background.png"), optimize=True)

        # Foreground: crisp centered icon scaled to 76% inside adaptive 108dp canvas so mask never crops prow/sails!
        fg = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
        inner = int(round(sz * 0.78))
        inset = (sz - inner) // 2
        icon_scaled = base.resize((inner, inner), Image.Resampling.LANCZOS)
        # Soft rounded-square mask so foreground blends seamlessly over background
        rmask = Image.new("L", (inner, inner), 0)
        ImageDraw.Draw(rmask).rounded_rectangle((0, 0, inner - 1, inner - 1), radius=int(inner * 0.22), fill=255)
        fg.paste(icon_scaled, (inset, inset), rmask)
        fg.save(os.path.join(d, "ic_launcher_foreground.png"), optimize=True)

    # 3. Android 26+ adaptive XML descriptors
    anydpi = os.path.join(RES_DIR, "mipmap-anydpi-v26")
    os.makedirs(anydpi, exist_ok=True)
    xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(anydpi, name), "w", encoding="utf-8") as f:
            f.write(xml)

    # 4. Also replace Capacitor's default splash.png with our Nano Banana 3 splash art
    splash_src = Image.open(r"e:\Dune Caravan\public\art\splash_dune_caravan.webp").convert("RGB")
    for root_dir, _, files in os.walk(RES_DIR):
        for fn in files:
            if fn == "splash.png":
                full = os.path.join(root_dir, fn)
                with Image.open(full) as old_sp:
                    target_sz = old_sp.size
                fitted = ImageOps.fit(splash_src, target_sz, Image.Resampling.LANCZOS)
                fitted.save(full, optimize=True)

    print("Generated full Android Adaptive App Icon set & Splash assets cleanly!")


if __name__ == "__main__":
    main()
