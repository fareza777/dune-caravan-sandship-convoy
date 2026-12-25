"""
Generates 8 Premium, Full-Hook, Top-Grossing Google Play Store Screenshots (1080x1920 PNG)
for Dune Caravan: Sandship Convoy.
NOT plain pasted screenshots: every slide features bespoke desert/foundry backdrops,
massive embossed English hook headlines, angled 3D-perspective bronze/titanium phone frames,
3D Blender pop-out sprites bursting over the frame, fanned hammered-bronze command tablets,
glowing tactical diagrams, and crisp high-contrast callout badges.
Strict Prinsip Salaf: 100% mechanical vehicles, geometry, architecture, sand & steam.
"""
import base64
import os
from playwright.sync_api import sync_playwright

ROOT = r"e:\Dune Caravan"
RAW_DIR = os.path.join(ROOT, "marketing", "raw_captures")
ART_DIR = os.path.join(ROOT, "public", "art")
BLENDER_DIR = os.path.join(ROOT, "tools", "blender", "renders", "albedo")
OUT_DIR = os.path.join(ROOT, "marketing", "playstore", "screenshots")
os.makedirs(OUT_DIR, exist_ok=True)
CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def b64(path: str) -> str:
    ext = os.path.splitext(path)[1].lower()
    mime = "image/webp" if ext == ".webp" else "image/jpeg" if ext in (".jpg", ".jpeg") else "image/png"
    with open(path, "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode('ascii')}"


def emblem_style(icon_index: int, atlas_uri: str) -> str:
    idx = ((icon_index % 32) + 32) % 32
    sheet = idx // 16
    local = idx % 16
    col = sheet * 4 + (local % 4)
    row = local // 4
    px = (col / 7.0) * 100.0
    py = (row / 3.0) * 100.0
    return f"background-image:url('{atlas_uri}');background-size:800% 400%;background-position:{px:.2f}% {py:.2f}%;"


def render_all_8_screenshots():
    # Preload shared assets as base64 data URIs
    uri = {
        "vista_light": b64(os.path.join(ART_DIR, "bg_desert_vista_light.webp")),
        "vista_dark": b64(os.path.join(ART_DIR, "bg_desert_vista_dark.webp")),
        "bazaar": b64(os.path.join(ART_DIR, "bg_bazaar_oasis.webp")),
        "salvage": b64(os.path.join(ART_DIR, "bg_salvage_yard.webp")),
        "parchment": b64(os.path.join(ART_DIR, "map_parchment_bg.webp")),
        "card_frame": b64(os.path.join(ART_DIR, "card_frame_bronze.webp")),
        "emblems": b64(os.path.join(ART_DIR, "emblems_atlas.webp")),
        "icon": b64(os.path.join(ROOT, "marketing", "playstore", "app_icon_512x512.png")),
        "rammer": b64(os.path.join(BLENDER_DIR, "loco_rammer.png")),
        "glider": b64(os.path.join(BLENDER_DIR, "loco_glider.png")),
        "solar": b64(os.path.join(BLENDER_DIR, "loco_solar.png")),
        "siege": b64(os.path.join(BLENDER_DIR, "loco_siege.png")),
        "boiler": b64(os.path.join(BLENDER_DIR, "car_boiler.png")),
        "cistern": b64(os.path.join(BLENDER_DIR, "car_cistern.png")),
        "artillery": b64(os.path.join(BLENDER_DIR, "car_artillery.png")),
        "boss": b64(os.path.join(BLENDER_DIR, "boss_dreadnought.png")),
        "driller": b64(os.path.join(BLENDER_DIR, "enemy_driller.png")),
        "ballista": b64(os.path.join(BLENDER_DIR, "turret_ballista.png")),
        "raw1": b64(os.path.join(RAW_DIR, "raw_01_battle_action.png")),
        "raw2": b64(os.path.join(RAW_DIR, "raw_02_synergy_convoy.png")),
        "raw3": b64(os.path.join(RAW_DIR, "raw_03_orders_slowmo.png")),
        "raw4": b64(os.path.join(RAW_DIR, "raw_04_boss_battle.png")),
        "raw5": b64(os.path.join(RAW_DIR, "raw_05_map.png")),
        "raw6": b64(os.path.join(RAW_DIR, "raw_06_drydock.png")),
        "raw7": b64(os.path.join(RAW_DIR, "raw_07_dark_combat.png")),
        "raw8": b64(os.path.join(RAW_DIR, "raw_08_compendium.png")),
    }

    COMMON_CSS = """
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@800;900&family=Montserrat:wght@800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      font-family: 'Montserrat', system-ui, sans-serif;
      background: #140c06;
    }
    .canvas {
      position: relative; width: 1080px; height: 1920px; overflow: hidden;
    }
    .bg-img {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; filter: saturate(1.25) contrast(1.08);
    }
    .geo-lattice {
      position: absolute; inset: 0; pointer-events: none; opacity: 0.12;
      background-image:
        repeating-linear-gradient(45deg, rgba(255,214,112,0.55) 0 1px, transparent 1px 44px),
        repeating-linear-gradient(-45deg, rgba(255,214,112,0.55) 0 1px, transparent 1px 44px);
    }
    .top-header {
      position: relative; z-index: 20;
      padding: 66px 56px 0;
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 18px;
    }
    .eyebrow {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 11px 28px; border-radius: 99px;
      font-size: 24px; font-weight: 900; letter-spacing: 0.16em; text-transform: uppercase;
      box-shadow: 0 10px 28px rgba(0,0,0,0.45);
    }
    .eyebrow.teal {
      background: linear-gradient(135deg, #0b6e73, #17adb0);
      border: 2.5px solid #80fff8; color: #ffffff;
    }
    .eyebrow.copper {
      background: linear-gradient(135deg, #8c340b, #d86d1c);
      border: 2.5px solid #ffd87a; color: #fff8e4;
    }
    .eyebrow.crimson {
      background: linear-gradient(135deg, #85120a, #d93818);
      border: 2.5px solid #ffae66; color: #fff4e0;
    }
    .eyebrow.night {
      background: linear-gradient(135deg, #1b2852, #314d8c);
      border: 2.5px solid #9cc2ff; color: #eef5ff;
    }
    .headline {
      font-family: 'Cinzel', Georgia, serif;
      font-size: 86px; font-weight: 900; line-height: 0.98; letter-spacing: 0.02em;
      text-transform: uppercase;
      background: linear-gradient(180deg, #ffffff 0%, #ffe699 44%, #eb9e2d 80%, #b85d10 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 7px 0 #261004) drop-shadow(0 18px 34px rgba(0,0,0,0.75));
    }
    .subhook {
      font-size: 27px; font-weight: 900; color: #fff4d8;
      letter-spacing: 0.03em; line-height: 1.24;
      text-shadow: 0 4px 14px rgba(0,0,0,0.92);
      max-width: 980px;
    }
    .subhook strong { color: #75fff8; }
    .subhook em { font-style: normal; color: #ffd45e; }

    /* Realistic 3D-Angled Hammered-Bronze & Obsidian Phone Frame */
    .phone-stage {
      position: absolute; left: 0; right: 0; bottom: -26px; top: 430px;
      display: flex; justify-content: center; align-items: flex-end;
      perspective: 1700px; z-index: 10;
    }
    .phone-bezel {
      position: relative;
      width: 720px; height: 1440px;
      padding: 18px;
      border-radius: 58px;
      background: linear-gradient(145deg, #f0be5e 0%, #8f5018 28%, #261409 62%, #d4943a 100%);
      box-shadow:
        0 44px 96px rgba(0, 0, 0, 0.78),
        0 0 0 3px rgba(255, 224, 140, 0.55),
        inset 0 2px 6px rgba(255, 245, 204, 0.7);
      transform-style: preserve-3d;
    }
    .phone-inner {
      position: relative; width: 100%; height: 100%;
      border-radius: 42px; overflow: hidden; background: #140b05;
      border: 3px solid #1a0c04;
    }
    .phone-inner img {
      width: 100%; height: 100%; object-fit: cover; display: block;
    }
    .phone-notch {
      position: absolute; top: 6px; left: 50%; transform: translateX(-50%);
      width: 64px; height: 6px; border-radius: 99px;
      background: rgba(18, 9, 4, 0.72); z-index: 15;
    }

    /* Pop-Out Floating Badges & 3D Sprites Bursting OVER the Phone Frame! */
    .pop-badge {
      position: absolute; z-index: 30;
      padding: 16px 26px; border-radius: 18px;
      background: linear-gradient(180deg, #3c1f0b 0%, #1d0e05 100%);
      border: 3px solid #ffd464;
      color: #fff5d8; font-size: 27px; font-weight: 900;
      letter-spacing: 0.04em; text-transform: uppercase;
      box-shadow: 0 20px 44px rgba(0,0,0,0.72), 0 0 24px rgba(255,196,64,0.28);
      display: flex; align-items: center; gap: 12px; white-space: nowrap;
    }
    .pop-badge.teal {
      background: linear-gradient(180deg, #0b565c 0%, #073136 100%);
      border-color: #6dfbf4; color: #e2fffd;
    }
    .pop-badge.crimson {
      background: linear-gradient(180deg, #75130a 0%, #3a0804 100%);
      border-color: #ff8e52; color: #ffe7d8;
    }
    .pop-sprite {
      position: absolute; z-index: 28;
      filter: drop-shadow(0 24px 28px rgba(0,0,0,0.72));
    }
    .pop-emblem {
      width: 44px; height: 44px; border-radius: 50%;
      border: 2.5px solid #ffd464; overflow: hidden; flex-shrink: 0;
      background-color: #241207;
    }
    .pop-emblem-inner { display: block; width: 100%; height: 100%; }

    /* Fanned Hammered Bronze Command Card Popout */
    .bronze-pop-card {
      position: absolute; z-index: 32;
      width: 234px; height: 312px;
      background-size: 100% 100%; background-repeat: no-repeat;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 40px 30px 44px; text-align: center;
      filter: drop-shadow(0 26px 34px rgba(0,0,0,0.78));
    }
    .bronze-pop-cost {
      padding: 4px 14px; border-radius: 99px; font-size: 19px; font-weight: 900; color: #fff;
      background: #b54f0e; border: 2px solid #ffe299;
    }
    .bronze-pop-cost.w { background: #0d7378; }
    .bronze-pop-title {
      font-family: 'Cinzel', Georgia, serif; font-size: 20px; font-weight: 900;
      color: #220e04; line-height: 1.06;
    }
    .bronze-pop-tag {
      font-size: 14px; font-weight: 900; color: #663814; letter-spacing: 0.06em; text-transform: uppercase;
    }
    """

    SLIDES = [
        # 01 — HERO BATTLE HOOK
        (
            "01_command_the_convoy.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['vista_light']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(16,32,42,0.92) 0%, rgba(28,18,10,0.72) 28%, rgba(214,142,46,0.22) 60%, rgba(18,10,5,0.88) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow teal">Tactical Convoy Roguelite</div>
                <div class="headline">COMMAND THE<br/>SANDSHIP</div>
                <div class="subhook">Steer Sunlit Dunes · <em>Crush Raiders</em> With 3D Firepower</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(-10deg) rotateZ(-2.5deg) translateY(42px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw1']}" /></div>
                </div>
              </div>
              <img class="pop-sprite" src="{uri['rammer']}" style="width:270px; right:18px; top:485px; transform: rotate(-16deg);" />
              <div class="pop-badge" style="left:36px; top:590px; transform:rotate(-4deg); color:#ffbb44;">
                <span style="font-size:38px;color:#ff8c1a">89</span> RAM IMPACT!
              </div>
              <div class="pop-badge teal" style="right:40px; bottom:110px; transform:rotate(3deg);">
                60 FPS · 3D PBR
              </div>
            </div>
            """,
        ),
        # 02 — POSITIONAL SYNERGY HOOK
        (
            "02_chain_steam_synergies.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['vista_light']}" style="object-position:right center;" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(9,46,52,0.94) 0%, rgba(18,26,28,0.76) 30%, rgba(16,74,78,0.28) 65%, rgba(12,18,20,0.92) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow teal">Positional Link Engineering</div>
                <div class="headline">CHAIN STEAM &amp;<br/>WATER LOOPS</div>
                <div class="subhook">Drag Carriages Mid-Battle · <strong>Double Artillery Salvos</strong></div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(10deg) rotateZ(2.2deg) translateY(56px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw2']}" /></div>
                </div>
              </div>
              <!-- Pop-out Mechanical Synergy Link Diagram! -->
              <div style="position:absolute;left:28px;top:495px;z-index:32;display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px;border-radius:24px;background:rgba(12,26,30,0.92);border:3px solid #6dfbf4;box-shadow:0 24px 50px rgba(0,0,0,0.78);transform:rotate(-3deg)">
                <div style="font-size:18px;font-weight:900;color:#75fff8;letter-spacing:0.12em">LIVE SYNERGY CHAIN</div>
                <img src="{uri['boiler']}" style="width:128px;filter:drop-shadow(0 8px 12px rgba(0,0,0,0.6))" />
                <div style="width:10px;height:22px;background:linear-gradient(180deg,#ffae34,#4cf5ed);border-radius:99px"></div>
                <img src="{uri['cistern']}" style="width:128px;filter:drop-shadow(0 8px 12px rgba(0,0,0,0.6))" />
                <div style="padding:6px 14px;border-radius:99px;background:#0e7a80;color:#fff;font-size:19px;font-weight:900">INFINITE LOOP</div>
              </div>
              <div class="pop-badge" style="right:36px; top:560px; transform:rotate(4deg);">
                <span style="color:#ffd859;font-size:34px">2.0×</span> ROF BOOST
              </div>
              <div class="pop-badge teal" style="left:42px; bottom:96px; transform:rotate(-2deg);">
                7 DEEP SYNERGY TAGS
              </div>
            </div>
            """,
        ),
        # 03 — TACTICAL BRONZE ORDERS + SLOW-MO AIM
        (
            "03_bronze_command_orders.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['salvage']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(38,18,6,0.95) 0%, rgba(44,22,8,0.80) 30%, rgba(168,94,24,0.28) 64%, rgba(20,10,4,0.94) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow copper">Customizable Command Deck</div>
                <div class="headline">UNLEASH BRONZE<br/>ORDER TABLETS</div>
                <div class="subhook"><em>0.25× Slow-Mo Tactical Aim</em> · 68 Engineering Orders</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(-7deg) rotateZ(-1.6deg) translateY(50px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw3']}" /></div>
                </div>
              </div>
              <!-- 2 Dramatic Pop-Out Bronze Tablets Fanning Over Edges! -->
              <div class="bronze-pop-card" style="left:16px; bottom:110px; background-image:url('{uri['card_frame']}'); transform:rotate(-11deg);">
                <div class="bronze-pop-cost">16S</div>
                <div class="pop-emblem" style="width:76px;height:76px;border-width:3px"><span class="pop-emblem-inner" style="{emblem_style(4, uri['emblems'])}"></span></div>
                <div class="bronze-pop-title">Broadside<br/>Volley</div>
                <div class="bronze-pop-tag">ZONE BLAST</div>
              </div>
              <div class="bronze-pop-card" style="right:16px; bottom:135px; background-image:url('{uri['card_frame']}'); transform:rotate(10deg);">
                <div class="bronze-pop-cost w">12W</div>
                <div class="pop-emblem" style="width:76px;height:76px;border-width:3px"><span class="pop-emblem-inner" style="{emblem_style(19, uri['emblems'])}"></span></div>
                <div class="bronze-pop-title">Boiler<br/>Overdrive</div>
                <div class="bronze-pop-tag">CONVOY</div>
              </div>
              <div class="pop-badge" style="right:36px; top:480px; transform:rotate(3deg); border-color:#ffe375;">
                0.25× SLOW-MO AIM
              </div>
            </div>
            """,
        ),
        # 04 — COLOSSAL BOSS DREADNOUGHTS
        (
            "04_shatter_dreadnoughts.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['vista_dark']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(58,10,4,0.95) 0%, rgba(42,12,6,0.78) 32%, rgba(168,48,14,0.32) 64%, rgba(20,6,3,0.95) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow crimson">Multi-Part Boss Battles</div>
                <div class="headline" style="font-size:74px">SHATTER COLOSSAL<br/>DREADNOUGHTS</div>
                <div class="subhook">Break <em>Mortar Pods</em> &amp; <em>Armor Plows</em> · Expose the Core</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(8deg) rotateZ(2deg) translateY(52px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw4']}" /></div>
                </div>
              </div>
              <!-- Colossal 3D Blender Dreadnought Bursting Out Over Top-Right! -->
              <img class="pop-sprite" src="{uri['boss']}" style="width:360px; right:-14px; top:445px; transform:rotate(14deg);" />
              <div class="pop-badge crimson" style="left:32px; top:515px; transform:rotate(-3deg);">
                TARGET WEAKPOINTS
              </div>
              <div class="pop-badge" style="left:42px; bottom:96px; transform:rotate(-2deg);">
                3 BOSS PHASES · RELIC VAULT
              </div>
            </div>
            """,
        ),
        # 05 — BRANCHING PARCHMENT ROUTE MAP
        (
            "05_four_dunescapes.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['parchment']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(36,20,8,0.94) 0%, rgba(44,24,10,0.78) 29%, rgba(180,126,56,0.22) 62%, rgba(28,15,6,0.92) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow copper">Branching Desert Expedition</div>
                <div class="headline">CHART 4 DEADLY<br/>DUNESCAPES</div>
                <div class="subhook">Balance <strong>Water, Coal &amp; Hull</strong> · Bazaars &amp; Sandstorms</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(-6deg) rotateZ(-1.5deg) translateY(50px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw5']}" /></div>
                </div>
              </div>
              <div class="pop-badge teal" style="left:32px; top:495px; transform:rotate(-3deg);">
                SALT FLATS → CITADEL OASIS
              </div>
              <div class="pop-badge" style="right:30px; bottom:110px; transform:rotate(3deg);">
                BAZAARS · SALVAGE · STORMS
              </div>
            </div>
            """,
        ),
        # 06 — 220+ MODULES, 5 LOCOMOTIVES & FORGE
        (
            "06_forge_and_locomotives.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['bazaar']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(20,38,42,0.94) 0%, rgba(28,22,14,0.80) 30%, rgba(16,86,88,0.25) 62%, rgba(16,11,6,0.94) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow teal">Endless Build Crafting</div>
                <div class="headline">220+ MODULES,<br/>TURRETS &amp; RELICS</div>
                <div class="subhook">Unlock <em>5 Locomotives</em> &amp; <strong>Masterwork Weld</strong> Upgrades</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(7deg) rotateZ(1.8deg) translateY(56px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw6']}" /></div>
                </div>
              </div>
              <img class="pop-sprite" src="{uri['glider']}" style="width:230px; left:10px; top:515px; transform:rotate(-14deg);" />
              <img class="pop-sprite" src="{uri['solar']}" style="width:220px; right:14px; top:545px; transform:rotate(14deg);" />
              <div class="pop-badge" style="left:40px; bottom:105px; transform:rotate(-2deg);">
                <span style="color:#ffd859">MK I → MK III</span> FOUNDRY FORGE
              </div>
            </div>
            """,
        ),
        # 07 — SUNLIT DAY & STARLIT NIGHT THEME ENGINE
        (
            "07_day_and_starlit_night.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['vista_dark']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(10,16,36,0.95) 0%, rgba(16,24,48,0.80) 30%, rgba(36,52,96,0.28) 62%, rgba(8,11,22,0.95) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow night">Dynamic Light &amp; Dark Themes</div>
                <div class="headline">SUNLIT DAY &amp;<br/>STARLIT NIGHT</div>
                <div class="subhook"><em>Blazing Gold Skies</em> or <strong>Oil-Lantern Starlight</strong></div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(-8deg) rotateZ(-2deg) translateY(50px); background:linear-gradient(145deg,#99b8ff 0%,#304678 32%,#101628 65%,#e3a440 100%);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw7']}" /></div>
                </div>
              </div>
              <div class="pop-badge" style="right:32px; top:505px; transform:rotate(3deg); border-color:#ffca58;">
                OIL-LANTERN BRASS GLOW
              </div>
              <div class="pop-badge teal" style="left:36px; bottom:108px; transform:rotate(-2deg);">
                1-TAP THEME SWITCH
              </div>
            </div>
            """,
        ),
        # 08 — 15 TIERS · ENDLESS · PURE STRATEGY ZERO GACHA
        (
            "08_pure_strategy_mastery.png",
            f"""
            <div class="canvas">
              <img class="bg-img" src="{uri['vista_light']}" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(30,16,6,0.95) 0%, rgba(40,22,10,0.80) 30%, rgba(140,86,28,0.28) 62%, rgba(16,10,5,0.95) 100%)"></div>
              <div class="geo-lattice"></div>
              <div class="top-header">
                <div class="eyebrow copper">Built For True Tacticians</div>
                <div class="headline">15 TIERS · DAILY<br/>SEED · ENDLESS</div>
                <div class="subhook"><strong>Pure Strategy · Zero Gacha</strong> · Play Offline Anywhere</div>
              </div>
              <div class="phone-stage">
                <div class="phone-bezel" style="transform: rotateY(0deg) translateY(54px);">
                  <div class="phone-inner"><div class="phone-notch"></div><img src="{uri['raw8']}" /></div>
                </div>
              </div>
              <img src="{uri['icon']}" style="position:absolute;left:42px;top:485px;width:152px;height:152px;border-radius:34px;border:4px solid #ffd464;box-shadow:0 22px 46px rgba(0,0,0,0.75);z-index:32;transform:rotate(-6deg);" />
              <div class="pop-badge teal" style="right:34px; top:515px; transform:rotate(3deg);">
                ZERO GACHA · OFFLINE READY
              </div>
              <div class="pop-badge" style="left:50%; bottom:74px; transform:translateX(-50%); background:linear-gradient(90deg,#7a340b,#c4621a,#7a340b);">
                DUNE CARAVAN · F7 DEVELOPER
              </div>
            </div>
            """,
        ),
    ]

    tmp_html = os.path.join(OUT_DIR, "_tmp_slide.html")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME_EXE, headless=True)
        ctx = browser.new_context(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page = ctx.new_page()
        for fname, body in SLIDES:
            html = f"<!doctype html><html><head><meta charset='utf-8'/><style>{COMMON_CSS}</style></head><body>{body}</body></html>"
            with open(tmp_html, "w", encoding="utf-8") as f:
                f.write(html)
            page.goto("file:///" + tmp_html.replace("\\", "/"), wait_until="networkidle")
            page.wait_for_timeout(300)
            out_path = os.path.join(OUT_DIR, fname)
            page.screenshot(path=out_path)
            print(f"Rendered Store Screenshot: {out_path} ({os.path.getsize(out_path)//1024} KB)", flush=True)
        browser.close()

    if os.path.exists(tmp_html):
        os.remove(tmp_html)
    print("ALL 8 PREMIUM 1080x1920 GOOGLE PLAY STORE SCREENSHOTS COMPLETE!")


if __name__ == "__main__":
    render_all_8_screenshots()
