"""
Generates the ultra-vivid, sharp, high-saturation Google Play App Icon (1024x1024 & 512x512)
and the 1024x500 Google Play Feature Graphic Banner for Dune Caravan: Sandship Convoy.
Strict Prinsip Salaf: 100% mechanical sandships, geometric patterns, sand, steam, sky.
Zero humans, zero animals, zero faces, zero eyes.
"""
import base64
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright

BRAIN = r"C:\Users\FAJAR\.gemini\antigravity\brain\839e3240-7329-4840-9b14-3052b5e9f555"
ROOT = r"e:\Dune Caravan"
OUT_PS = os.path.join(ROOT, "marketing", "playstore")
os.makedirs(OUT_PS, exist_ok=True)


def b64_img(path: str, mime: str = "image/png") -> str:
    with open(path, "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode('ascii')}"


def vivid_color_grade_icon(src_path: str) -> Image.Image:
    """Transforms the hand-painted sandship icon into a jewel-toned, razor-sharp Play Store #1 icon."""
    im = Image.open(src_path).convert("RGB")
    w, h = im.size

    # Dynamic 1.15x hero zoom crop slightly favoring the armored copper prow, brass gears & main sail
    crop_w = int(w * 0.87)
    crop_h = int(h * 0.87)
    x0 = int(w * 0.08)
    y0 = int(h * 0.07)
    im = im.crop((x0, y0, x0 + crop_w, y0 + crop_h)).resize((1024, 1024), Image.Resampling.LANCZOS)

    arr = np.array(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # S-curve cinematic contrast (deepens espresso hull crevices while making sunlit gold & sails glow!)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    s_curve = lum * lum * (3.0 - 2.0 * lum)
    contrast_mix = np.clip(lum * 0.52 + s_curve * 0.48, 0.0, 1.0)
    scale = (contrast_mix + 0.001) / (lum + 0.001)
    scale = np.clip(scale, 0.68, 1.38)
    arr = np.clip(arr * scale[:, :, None], 0.0, 1.0)

    # Selective jewel-tone grading:
    # 1) Sky / Oasis Teal pixels (B > R) -> boost into electric azure-turquoise jewel tones!
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    sky_mask = np.clip((b - r + 0.06) * 3.8, 0.0, 1.0)
    # 2) Warm Gold / Copper / Sand pixels (R > B) -> push blazing burnished gold & rich copper!
    warm_mask = np.clip((r - b + 0.02) * 2.8, 0.0, 1.0)

    r_out = r * (1.0 + 0.10 * warm_mask - 0.16 * sky_mask)
    g_out = g * (1.0 + 0.04 * warm_mask + 0.06 * sky_mask)
    b_out = b * (1.0 - 0.14 * warm_mask + 0.22 * sky_mask)

    arr = np.stack([r_out, g_out, b_out], axis=2)
    # Global vibrance / saturation push (+24%) while preserving highlight purity
    luma2 = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    sat_boost = 1.28 - 0.16 * np.clip((luma2 - 0.72) * 3.5, 0.0, 1.0)
    arr = np.clip(luma2[:, :, None] + (arr - luma2[:, :, None]) * sat_boost[:, :, None], 0.0, 1.0)

    # Subtle radiant golden sun rim bloom from top-right + rich dark vignette at bottom corners for 3D pop
    yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float32) / 1024.0
    sun_d = np.sqrt(((xx - 0.86) * 1.1) ** 2 + ((yy - 0.14) * 1.1) ** 2)
    sun_glow = np.clip(1.0 - sun_d * 1.35, 0.0, 1.0) ** 2.2
    arr[:, :, 0] += sun_glow * 0.24
    arr[:, :, 1] += sun_glow * 0.17
    arr[:, :, 2] += sun_glow * 0.04

    vig_d = np.sqrt(((xx - 0.5) * 1.25) ** 2 + ((yy - 0.48) * 1.25) ** 2)
    vig = 1.0 - np.clip((vig_d - 0.48) * 0.65, 0.0, 0.30)
    arr = np.clip(arr * vig[:, :, None], 0.0, 1.0)

    out = Image.fromarray((arr * 255.0).astype(np.uint8), "RGB")

    # Crisp multi-stage sharpening (local micro-contrast + fine razor edge pop)
    out = out.filter(ImageFilter.UnsharpMask(radius=6.0, percent=32, threshold=4))
    out = out.filter(ImageFilter.UnsharpMask(radius=1.35, percent=135, threshold=2))
    out = ImageEnhance.Contrast(out).enhance(1.06)

    # Add sparkling sunlit sand-gold flecks bursting around the prow for explosive kinetic energy!
    rng = np.random.default_rng(777)
    spark_layer = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    draw = ImageDraw.Draw(spark_layer)
    for _ in range(52):
        # Cluster sparks along prow spray arc & lower-right sand wake
        t = rng.uniform(0.0, 1.0)
        sx = int(260 + t * 650 + rng.normal(0, 68))
        sy = int(660 + np.sin(t * np.pi) * 150 + rng.normal(0, 72))
        rad = int(rng.choice([2, 3, 4, 5]))
        alpha = int(rng.integers(150, 250))
        draw.ellipse((sx - rad * 2, sy - rad * 2, sx + rad * 2, sy + rad * 2), fill=(255, 198, 64, alpha // 3))
        draw.ellipse((sx - rad, sy - rad, sx + rad, sy + rad), fill=(255, 248, 200, alpha))

    out = Image.alpha_composite(out.convert("RGBA"), spark_layer).convert("RGB")
    return out


def build_app_icons():
    src = os.path.join(BRAIN, "app_icon_sandship_v2_1798155164153.jpg")
    if not os.path.exists(src):
        src = os.path.join(ROOT, "public", "art", "app_icon_sandship.png")

    master = vivid_color_grade_icon(src)

    # 1. Clean 1024x1024 full-bleed Master (used for Android Adaptive Icon safe zone & Remotion!)
    master_out = os.path.join(OUT_PS, "app_icon_1024x1024.png")
    master.save(master_out, "PNG", optimize=True)

    # Also update the live game's app_icon_sandship.png & regenerate Android mipmap icons!
    game_icon = os.path.join(ROOT, "public", "art", "app_icon_sandship.png")
    master.save(game_icon, "PNG", optimize=True)

    # 2. Google Play Store 512x512 High-Res Icon (razor-sharp downsample + subtle burnished gold inner sheen)
    ps512 = master.resize((512, 512), Image.Resampling.LANCZOS)
    ps512 = ps512.filter(ImageFilter.UnsharpMask(radius=0.85, percent=65, threshold=2))
    # Subtle crisp warm metallic rim along outer 4px edge (Google Play applies its own squircle mask)
    overlay = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rectangle((0, 0, 511, 511), outline=(255, 214, 112, 95), width=6)
    ps512 = Image.alpha_composite(ps512.convert("RGBA"), overlay).convert("RGB")
    ps512_out = os.path.join(OUT_PS, "app_icon_512x512.png")
    ps512.save(ps512_out, "PNG", optimize=True)

    print(f"Saved Vivid Master App Icon: {master_out} ({os.path.getsize(master_out)//1024} KB)")
    print(f"Saved Play Store 512x512 Icon: {ps512_out} ({os.path.getsize(ps512_out)//1024} KB)")

    # Regenerate Android adaptive launcher mipmaps so the installed APK also uses this upgraded vivid icon!
    subprocess.run(["python", os.path.join(ROOT, "tools", "generate_android_icons.py")], check=True)


def build_feature_graphic_banner():
    """
    Renders an ultra-sharp, 2x-supersampled 1024x500 Google Play Feature Graphic Banner
    combining our color-graded Sandship Convoy panorama, vivid turquoise desert sky,
    high-res 3D Blender Dreadnought & Ram-Engine accents, glowing artillery arcs,
    and razor-sharp embossed burnished-gold typography.
    """
    # Prepare color-graded wide hero background from splash_dune_caravan + desert vista
    splash_src = os.path.join(BRAIN, "splash_dune_caravan_v2_1798155158416.jpg")
    if not os.path.exists(splash_src):
        splash_src = os.path.join(ROOT, "public", "art", "splash_dune_caravan.webp")
    im = Image.open(splash_src).convert("RGB")
    # Crop the most epic wide band showing the entire charging convoy + canyon oasis horizon!
    w, h = im.size
    crop = im.crop((0, int(h * 0.25), w, int(h * 0.80)))
    crop = ImageEnhance.Color(crop).enhance(1.34)
    crop = ImageEnhance.Contrast(crop).enhance(1.16)
    crop = crop.filter(ImageFilter.UnsharpMask(radius=1.2, percent=110, threshold=2))
    tmp_bg = os.path.join(OUT_PS, "_tmp_banner_bg.png")
    crop.save(tmp_bg, "PNG")

    icon_path = os.path.join(OUT_PS, "app_icon_512x512.png")
    boss_path = os.path.join(ROOT, "tools", "blender", "renders", "albedo", "boss_dreadnought.png")
    rammer_path = os.path.join(ROOT, "tools", "blender", "renders", "albedo", "loco_rammer.png")
    card_path = os.path.join(ROOT, "public", "art", "card_frame_bronze.webp")

    html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Montserrat:wght@800;900&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1024px;
    height: 500px;
    overflow: hidden;
    background: #1a0d05;
    font-family: 'Montserrat', system-ui, sans-serif;
  }}
  .banner {{
    position: relative;
    width: 1024px;
    height: 500px;
    overflow: hidden;
    background: #1a0d05;
  }}
  .bg-art {{
    position: absolute;
    left: 0;
    top: -12px;
    width: 1024px;
    height: 524px;
    object-fit: cover;
    object-position: 64% 58%;
    filter: saturate(1.16) contrast(1.06);
  }}
  /* Deep cinematic Arabian-teal & warm bronze atmospheric left scrim — seamless full-width blend! */
  .scrim-left {{
    position: absolute;
    inset: 0;
    background:
      radial-gradient(circle at 80% 16%, rgba(255, 224, 130, 0.36) 0%, transparent 45%),
      linear-gradient(96deg,
        rgba(15, 26, 34, 0.96) 0%,
        rgba(20, 22, 22, 0.88) 32%,
        rgba(42, 22, 10, 0.52) 52%,
        rgba(42, 22, 10, 0.08) 72%,
        rgba(14, 9, 4, 0.22) 100%
      );
  }}
  /* Pure geometric architectural corner accent line (Prinsip Salaf!) */
  .geo-frame {{
    position: absolute;
    inset: 12px;
    border: 2px solid rgba(246, 198, 96, 0.52);
    border-radius: 10px;
    pointer-events: none;
    box-shadow: inset 0 0 0 1px rgba(20, 10, 4, 0.65);
  }}
  .geo-frame::before, .geo-frame::after {{
    content: '';
    position: absolute;
    width: 24px;
    height: 24px;
    border: 3px solid #ffd46a;
  }}
  .geo-frame::before {{ top: -2px; left: -2px; border-right: none; border-bottom: none; border-radius: 6px 0 0 0; }}
  .geo-frame::after {{ bottom: -2px; right: -2px; border-left: none; border-top: none; border-radius: 0 0 6px 0; }}

  /* Glowing golden artillery arcs & sunlit wind streaks */
  .fx-svg {{
    position: absolute;
    inset: 0;
    width: 1024px;
    height: 500px;
    pointer-events: none;
  }}

  /* Left Typographic Lockup */
  .hero-copy {{
    position: absolute;
    left: 44px;
    top: 42px;
    width: 540px;
    display: flex;
    flex-direction: column;
    gap: 11px;
    z-index: 6;
  }}
  .kicker-row {{
    display: flex;
    align-items: center;
    gap: 10px;
  }}
  .icon-badge {{
    width: 68px;
    height: 68px;
    border-radius: 16px;
    border: 2.5px solid #ffd46a;
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.65), 0 0 18px rgba(255, 192, 64, 0.35);
    object-fit: cover;
  }}
  .kicker-pill {{
    display: inline-flex;
    align-items: center;
    padding: 7px 15px;
    border-radius: 99px;
    background: linear-gradient(135deg, #0d6e73, #17a4a8);
    border: 1.8px solid #7ffbf4;
    color: #ffffff;
    font-size: 13px;
    font-weight: 900;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  }}
  .title-main {{
    font-family: 'Cinzel', Georgia, serif;
    font-size: 62px;
    font-weight: 900;
    line-height: 0.96;
    letter-spacing: 0.03em;
    background: linear-gradient(180deg, #fffdf0 0%, #ffe082 42%, #e69528 76%, #b35b10 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 5px 0 #261004) drop-shadow(0 12px 24px rgba(0,0,0,0.78));
  }}
  .subtitle-ribbon {{
    display: inline-flex;
    align-self: flex-start;
    align-items: center;
    gap: 10px;
    padding: 7px 20px;
    background: linear-gradient(90deg, #7d360d 0%, #bf621c 50%, #7d360d 100%);
    border: 2px solid #ffd46a;
    border-radius: 6px;
    color: #fff6dc;
    font-family: 'Cinzel', Georgia, serif;
    font-size: 21px;
    font-weight: 900;
    letter-spacing: 0.16em;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.6);
  }}
  .hook-tagline {{
    color: #f6e7c8;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9);
    margin-top: 2px;
  }}
  .stats-row {{
    display: flex;
    gap: 10px;
    margin-top: 4px;
  }}
  .stat-chip {{
    padding: 7px 13px;
    border-radius: 8px;
    background: rgba(24, 14, 7, 0.88);
    border: 1.5px solid rgba(242, 184, 76, 0.72);
    color: #ffe399;
    font-size: 12.5px;
    font-weight: 900;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }}
  .stat-chip strong {{
    color: #6df7ef;
  }}

  /* Floating 3D Blender Boss Dreadnought & Brass Stamp Accent on Top-Right */
  .f7-stamp {{
    position: absolute;
    right: 26px;
    top: 24px;
    padding: 6px 13px;
    border-radius: 6px;
    background: rgba(18, 10, 4, 0.82);
    border: 1.5px solid rgba(245, 198, 92, 0.75);
    color: #ffe39b;
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.16em;
    z-index: 8;
  }}
</style>
</head>
<body>
  <div class="banner">
    <img class="bg-art" src="{b64_img(tmp_bg, 'image/png')}" />
    <div class="scrim-left"></div>
    <svg class="fx-svg" viewBox="0 0 1024 500">
      <defs>
        <linearGradient id="arc1" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#ff9924" stop-opacity="0"/>
          <stop offset="60%" stop-color="#ffd966" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <path d="M 555 310 Q 740 85 955 128" fill="none" stroke="url(#arc1)" stroke-width="4" stroke-linecap="round"/>
      <path d="M 615 350 Q 790 155 980 205" fill="none" stroke="url(#arc1)" stroke-width="2.5" stroke-linecap="round" opacity="0.75"/>
      <circle cx="955" cy="128" r="7" fill="#fff7d6"/>
      <circle cx="955" cy="128" r="18" fill="#ff9e2c" opacity="0.35"/>
      <!-- Crisp sunlit wind streaks -->
      <line x1="480" y1="450" x2="720" y2="395" stroke="#ffe6a8" stroke-width="2" opacity="0.32"/>
      <line x1="680" y1="470" x2="960" y2="410" stroke="#ffe6a8" stroke-width="2.2" opacity="0.38"/>
    </svg>

    <div class="hero-copy">
      <div class="kicker-row">
        <img class="icon-badge" src="{b64_img(icon_path, 'image/png')}" />
        <div class="kicker-pill">Tactical Convoy Roguelite</div>
      </div>
      <div class="title-main">DUNE CARAVAN</div>
      <div class="subtitle-ribbon">SANDSHIP CONVOY</div>
      <div class="hook-tagline">Link Armored Cars · Chain Steam Loops · Crush Bosses</div>
      <div class="stats-row">
        <div class="stat-chip"><strong>220+</strong> Modules</div>
        <div class="stat-chip"><strong>5</strong> Locomotives</div>
        <div class="stat-chip"><strong>ZERO</strong> Gacha</div>
      </div>
    </div>

    <div class="f7-stamp">F7 DEVELOPER</div>
    <div class="geo-frame"></div>
  </div>
</body>
</html>"""

    tmp_html = os.path.join(OUT_PS, "_tmp_banner.html")
    tmp_2x = os.path.join(OUT_PS, "_tmp_banner_2x.png")
    with open(tmp_html, "w", encoding="utf-8") as f:
        f.write(html)

    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            headless=True,
        )
        ctx = b.new_context(viewport={"width": 1024, "height": 500}, device_scale_factor=2)
        page = ctx.new_page()
        page.goto("file:///" + tmp_html.replace("\\", "/"), wait_until="networkidle")
        page.wait_for_timeout(500)
        page.screenshot(path=tmp_2x)
        b.close()

    # Supersample 2048x1000 -> razor-sharp exact 1024x500 PNG for Google Play Console!
    final = Image.open(tmp_2x).convert("RGB").resize((1024, 500), Image.Resampling.LANCZOS)
    final = final.filter(ImageFilter.UnsharpMask(radius=0.7, percent=45, threshold=2))
    out_banner = os.path.join(OUT_PS, "feature_graphic_1024x500.png")
    final.save(out_banner, "PNG", optimize=True)

    for tf in (tmp_bg, tmp_html, tmp_2x):
        if os.path.exists(tf):
            os.remove(tf)

    print(f"Saved Play Store Feature Graphic Banner: {out_banner} ({final.size}, {os.path.getsize(out_banner)//1024} KB)")


if __name__ == "__main__":
    build_app_icons()
    build_feature_graphic_banner()
