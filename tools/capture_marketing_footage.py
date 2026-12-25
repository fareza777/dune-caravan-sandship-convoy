"""
Captures 8 ultra-sharp high-DPI live game frames AND records 4 real smooth gameplay
MP4 video clips directly from our v3.3.1 dist/ production build using Playwright Chromium.
Injects an authentic, checksum-verified mid-run 5-carriage synergistic convoy save so
viewers see REAL Cooling-Steam Loops, 2.0x ROF boosters, Bronze Command Orders,
Mega-Crawler Boss Dreadnought weakpoints, Oasis Drydock, and Dark Mode starlit battles!
"""
import functools
import http.server
import json
import os
import shutil
import subprocess
import threading
import time
from playwright.sync_api import sync_playwright

ROOT = r"e:\Dune Caravan"
DIST_DIR = os.path.join(ROOT, "dist")
RAW_OUT = os.path.join(ROOT, "marketing", "raw_captures")
CLIPS_OUT = os.path.join(ROOT, "marketing", "remotion", "public", "clips")
os.makedirs(RAW_OUT, exist_ok=True)
os.makedirs(CLIPS_OUT, exist_ok=True)

CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def fnv1a_js(s: str) -> int:
    """Exact match of fnv1aChecksum in src/engine/saveSystem.ts (32-bit unsigned)."""
    h = 2166136261
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def make_showcase_save(theme: str = "light", biome_idx: int = 0, boss_available: bool = False) -> str:
    now = int(time.time() * 1000)

    # Clean 7-row map; if boss_available=True, rows 0..5 are visited and Row 6 Boss is immediately available!
    nodes = []
    rows = 7
    row_specs = [
        [(0, "skirmish", "Dune Skiff Patrol"), (1, "skirmish", "Alkali Raider Lane")],
        [(0, "sandstorm", "Sirocco Sandstorm"), (1, "elite", "Armored Flank Squadron"), (2, "salvage", "Scrap Salvage Yard")],
        [(0, "bazaar", "Sunlit Oasis Bazaar"), (1, "salvage", "Wrecked Crawler Trench"), (2, "skirmish", "Driller Outpost")],
        [(0, "skirmish", "Surveyor Ambush"), (1, "sandstorm", "Thermal Gale Corridor"), (2, "elite", "Heavy Mortar Ridge")],
        [(0, "elite", "Siege Escort Convoy"), (1, "sandstorm", "Blinding Alkali Squall"), (2, "bazaar", "Foundry Trade Cistern")],
        [(0, "bazaar", "Caravan Guild Waystation"), (1, "salvage", "Abandoned Supply Vault")],
        [(0, "boss", "Alkali Dreadnought")],
    ]
    for r, spec in enumerate(row_specs):
        cnt = len(spec)
        for col, ntype, label in spec:
            x = 0.5 if cnt == 1 else (0.28 if col == 0 else 0.72) if cnt == 2 else (0.18 if col == 0 else 0.5 if col == 1 else 0.82)
            y = 0.90 - (r / (rows - 1)) * 0.81
            next_ids = []
            if r < rows - 1:
                next_cnt = len(row_specs[r + 1])
                for nc in range(next_cnt):
                    if next_cnt == 1 or abs(nc - col) <= 1:
                        next_ids.append(f"b{biome_idx}_r{r+1}_c{nc}")
            if boss_available:
                visited = r < 6
                avail = r == 6
            else:
                visited = r < 2 and col == 0
                avail = (r == 2) if not boss_available else False
            nodes.append({
                "id": f"b{biome_idx}_r{r}_c{col}",
                "biomeIndex": biome_idx,
                "row": r,
                "col": col,
                "xNorm": x,
                "yNorm": y,
                "type": ntype,
                "label": label,
                "eliteModifier": "OVERCHARGED" if ntype == "elite" else None,
                "nextIds": next_ids,
                "visited": visited,
                "available": avail,
                "seedOffset": 4201 + r * 31 + col * 17,
            })

    # If not boss_available, make row 0 skirmish available for instant combat entry in battle captures
    if not boss_available:
        for n in nodes:
            n["visited"] = False
            n["available"] = (n["row"] == 0)

    payload = {
        "schemaVersion": 3,
        "updatedAt": now,
        "onboardingCompleted": True,
        "settings": {
            "theme": theme,
            "sfxEnabled": False,
            "sfxVolume": 0.82,
            "ambientEnabled": False,
            "ambientVolume": 0.52,
            "hapticsEnabled": False,
        },
        "removeAdsOwned": True,  # Clean screenshots without test ad placeholder bars!
        "guildBrass": 1480,
        "guildXp": 960,
        "unlockedLocomotives": ["loco_rammer", "loco_glider", "loco_solar"],
        "maxCouplingTier": 1,
        "unlockedBlueprintPacks": 2,
        "workshop": {
            "hullPlating": 3,
            "boilerTuning": 2,
            "bazaarCharter": 2,
            "salvageCranes": 2,
        },
        "discoveredItemIds": [
            "car_01", "car_03", "car_05", "car_06", "car_09", "car_14", "car_15", "car_16", "car_17",
            "tur_01", "tur_09", "tur_17", "tur_25",
            "ord_01", "ord_02", "ord_04", "ord_05", "ord_07", "ord_08", "ord_10", "ord_12",
            "rel_01", "rel_03", "rel_06", "rel_09",
        ],
        "claimedAchievements": ["ach_first_blood", "ach_loop_engineer", "ach_ram_master"],
        "claimedContracts": ["con_scrap_10"],
        "dailyRewardDay": 4,
        "lastDailyClaimDate": "2026-12-25",
        "lastActiveTimestamp": now,
        "lastInterstitialTimestamp": 0,
        "stats": {
            "runsStarted": 14,
            "runsWon": 5,
            "enemiesDestroyed": 412,
            "bossesDefeated": 9,
            "coolingLoopsBuilt": 28,
            "ordersPlayed": 184,
            "carriagesReordered": 46,
            "ramKills": 53,
            "bazaarPurchases": 64,
            "highestDifficultyCleared": 7,
            "endlessBestNodes": 29,
            "dailySeedBestScore": 14250,
            "totalBrassEarned": 8920,
            "itemsDiscoveredCount": 148,
            "bouldersRammed": 31,
            "mortarsDodged": 62,
            "bossPodsDestroyed": 14,
            "overheatVents": 19,
            "masterworkWelds": 7,
            "carriagesForged": 22,
            "contractsCompleted": 8,
        },
        "activeRun": {
            "seed": 88421,
            "mode": "standard",
            "difficultyTier": 4,
            "biomeIndex": biome_idx,
            "locomotiveId": "loco_rammer",
            "hullHp": 790,
            "hullMaxHp": 840,
            "water": 110,
            "maxWater": 110,
            "coal": 92,
            "maxCoal": 100,
            "tradeBrass": 465,
            "emergencyPatchUsed": False,
            "nodesCleared": 6 if boss_available else 2,
            "enemiesDestroyed": 34,
            "bouldersRammed": 4,
            "mortarsDodged": 7,
            "score": 4850,
            "carriages": [
                # Heat Vent + Water Condenser = ACTIVE COOLING-STEAM LOOP!
                {"uid": "c1", "defId": "car_03", "turretId": None, "augmentIds": ["aug_01"], "upgradeLevel": 2, "masterworkWelded": False, "fireCooldown": 0, "turretAngle": 0, "recoil": 0, "overdriveTimer": 0, "shieldTimer": 0},
                {"uid": "c2", "defId": "car_09", "turretId": None, "augmentIds": [], "upgradeLevel": 2, "masterworkWelded": False, "fireCooldown": 0, "turretAngle": 0, "recoil": 0, "overdriveTimer": 0, "shieldTimer": 0},
                # High-Pressure Booster ahead of 2 Artillery Wagons = 2.0x ROF!
                {"uid": "c3", "defId": "car_05", "turretId": None, "augmentIds": ["aug_05"], "upgradeLevel": 2, "masterworkWelded": False, "fireCooldown": 0, "turretAngle": 0, "recoil": 0, "overdriveTimer": 0, "shieldTimer": 0},
                {"uid": "c4", "defId": "car_16", "turretId": "tur_17", "augmentIds": ["aug_34"], "upgradeLevel": 3, "masterworkWelded": True, "fireCooldown": 0, "turretAngle": 0, "recoil": 0, "overdriveTimer": 0, "shieldTimer": 0},
                {"uid": "c5", "defId": "car_14", "turretId": "tur_01", "augmentIds": ["aug_35"], "upgradeLevel": 2, "masterworkWelded": False, "fireCooldown": 0, "turretAngle": 0, "recoil": 0, "overdriveTimer": 0, "shieldTimer": 0},
            ],
            "deckOrderIds": ["ord_01", "ord_02", "ord_04", "ord_05", "ord_07", "ord_08", "ord_10", "ord_12"],
            "relicIds": ["rel_01", "rel_03", "rel_06"],
            "mapNodes": nodes,
            "currentNodeId": None,
        },
        "dailyCompletedDate": None,
    }
    raw_payload = json.dumps(payload, separators=(",", ":"))
    envelope = {
        "schemaVersion": 3,
        "checksum": fnv1a_js(raw_payload),
        "payload": payload,
    }
    return json.dumps(envelope, separators=(",", ":"))


def skip_splashes(page):
    for act in ["skip-splash-1", "skip-splash-2", "skip-cinematic", "finish-onboarding"]:
        try:
            loc = page.locator(f'[data-action="{act}"]')
            if loc.count() > 0:
                loc.first.click(timeout=2200, force=True)
                page.wait_for_timeout(280)
        except Exception:
            pass


def transcode_to_mp4(webm_path: str, mp4_path: str, trim_start: float = 0.0, duration: float = 6.0):
    cmd = [
        "ffmpeg", "-y",
        "-ss", f"{trim_start:.2f}",
        "-i", webm_path,
        "-t", f"{duration:.2f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "16",
        "-pix_fmt", "yuv420p", "-r", "30", "-an",
        mp4_path,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"Transcoded clip: {mp4_path} ({os.path.getsize(mp4_path)//1024} KB)", flush=True)


def run_captures():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST_DIR)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{port}/"
    tmp_vid_dir = os.path.join(RAW_OUT, "_tmp_vids")
    os.makedirs(tmp_vid_dir, exist_ok=True)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME_EXE,
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            )

            # ------------------------------------------------------------------
            # SESSION 1: Light Mode 5-Car Synergistic Convoy (Map, Combat, Orders, Drydock, Compendium + Battle Day Clip)
            # ------------------------------------------------------------------
            save_day = make_showcase_save(theme="light", biome_idx=0, boss_available=False)
            ctx = browser.new_context(
                viewport={"width": 412, "height": 824},
                device_scale_factor=2.5,
                is_mobile=True,
                has_touch=True,
            )
            ctx.add_init_script(f"localStorage.setItem('dune_caravan_save_v3_primary', {json.dumps(save_day)});")
            page = ctx.new_page()
            page.goto(base_url, wait_until="domcontentloaded")
            page.wait_for_timeout(350)
            skip_splashes(page)
            page.wait_for_timeout(500)

            # Shot 6: Drydock & 5 Locomotives + Workshop
            page.locator('[data-action="nav"][data-screen="drydock"]').first.click(force=True)
            page.wait_for_timeout(450)
            page.screenshot(path=os.path.join(RAW_OUT, "raw_06_drydock.png"))
            print("Captured raw_06_drydock.png", flush=True)

            # Shot 8: Compendium / 220+ Modules & Relics
            page.locator('[data-action="nav"][data-screen="compendium"]').first.click(force=True)
            page.wait_for_timeout(450)
            page.screenshot(path=os.path.join(RAW_OUT, "raw_08_compendium.png"))
            print("Captured raw_08_compendium.png", flush=True)

            # Go to Hub -> Resume -> Map (Shot 5)
            page.locator('[data-action="nav"][data-screen="hub"]').first.click(force=True)
            page.wait_for_timeout(350)
            page.locator('[data-action="resume-run"]').first.click(force=True)
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(RAW_OUT, "raw_05_map.png"))
            print("Captured raw_05_map.png", flush=True)

            # Enter Combat -> Shot 1 (Hero Action) + Shot 2 (Synergy Loops) + Shot 3 (Bronze Order Slow-Mo Aim)
            page.locator('[data-action="enter-node"]').first.click(force=True)
            page.wait_for_timeout(2400)
            page.screenshot(path=os.path.join(RAW_OUT, "raw_01_battle_action.png"))
            print("Captured raw_01_battle_action.png", flush=True)

            # Steer right slightly to showcase articulated snake curve & 2.0x ROF + Cooling Loop!
            try:
                page.locator('[data-action="steer-lane"][data-dir="1"]').first.click(force=True, timeout=1000)
            except Exception:
                pass
            page.wait_for_timeout(950)
            page.screenshot(path=os.path.join(RAW_OUT, "raw_02_synergy_convoy.png"))
            print("Captured raw_02_synergy_convoy.png", flush=True)

            # Tap first affordable bronze order card to engage 0.25x Slow-Mo Aim!
            try:
                cards = page.locator('[data-action="tap-order"]:not([disabled])')
                if cards.count() > 0:
                    cards.first.click(force=True, timeout=1200)
                    page.wait_for_timeout(350)
            except Exception:
                pass
            page.screenshot(path=os.path.join(RAW_OUT, "raw_03_orders_slowmo.png"))
            print("Captured raw_03_orders_slowmo.png", flush=True)
            ctx.close()

            # ------------------------------------------------------------------
            # SESSION 2: Live Colossal Boss Dreadnought Fight (Shot 4 + Boss Clip)
            # ------------------------------------------------------------------
            save_boss = make_showcase_save(theme="light", biome_idx=1, boss_available=True)
            ctx_b = browser.new_context(
                viewport={"width": 412, "height": 824},
                device_scale_factor=2.5,
                is_mobile=True,
                has_touch=True,
            )
            ctx_b.add_init_script(f"localStorage.setItem('dune_caravan_save_v3_primary', {json.dumps(save_boss)});")
            pb = ctx_b.new_page()
            pb.goto(base_url, wait_until="domcontentloaded")
            pb.wait_for_timeout(350)
            skip_splashes(pb)
            pb.locator('[data-action="resume-run"]').first.click(force=True)
            pb.wait_for_timeout(450)
            pb.locator('[data-action="enter-node"]').first.click(force=True)
            # Wait past Boss Warning Banner (2.8s) into full Dreadnought weakpoint firefight!
            pb.wait_for_timeout(4400)
            pb.screenshot(path=os.path.join(RAW_OUT, "raw_04_boss_battle.png"))
            print("Captured raw_04_boss_battle.png", flush=True)
            ctx_b.close()

            # ------------------------------------------------------------------
            # SESSION 3: Dark Mode Starlit Night Convoy Combat (Shot 7)
            # ------------------------------------------------------------------
            save_dark = make_showcase_save(theme="dark", biome_idx=2, boss_available=False)
            ctx_d = browser.new_context(
                viewport={"width": 412, "height": 824},
                device_scale_factor=2.5,
                is_mobile=True,
                has_touch=True,
            )
            ctx_d.add_init_script(f"localStorage.setItem('dune_caravan_save_v3_primary', {json.dumps(save_dark)});")
            pd = ctx_d.new_page()
            pd.goto(base_url, wait_until="domcontentloaded")
            pd.wait_for_timeout(350)
            skip_splashes(pd)
            pd.locator('[data-action="resume-run"]').first.click(force=True)
            pd.wait_for_timeout(450)
            pd.locator('[data-action="enter-node"]').first.click(force=True)
            pd.wait_for_timeout(2600)
            pd.screenshot(path=os.path.join(RAW_OUT, "raw_07_dark_combat.png"))
            print("Captured raw_07_dark_combat.png", flush=True)
            ctx_d.close()

            # ------------------------------------------------------------------
            # VIDEO CLIP RECORDING (3 Real Live Gameplay MP4 Clips for Remotion!)
            # ------------------------------------------------------------------
            def record_clip(save_json: str, out_mp4_name: str, actions_fn):
                vctx = browser.new_context(
                    viewport={"width": 450, "height": 900},
                    device_scale_factor=1.5,
                    is_mobile=True,
                    has_touch=True,
                    record_video_dir=tmp_vid_dir,
                    record_video_size={"width": 540, "height": 1080},
                )
                vctx.add_init_script(f"localStorage.setItem('dune_caravan_save_v3_primary', {json.dumps(save_json)});")
                vp = vctx.new_page()
                t0 = time.time()
                vp.goto(base_url, wait_until="domcontentloaded")
                vp.wait_for_timeout(300)
                skip_splashes(vp)
                vp.locator('[data-action="resume-run"]').first.click(force=True)
                vp.wait_for_timeout(350)
                trim_s = actions_fn(vp, t0)
                vid_path = vp.video.path()
                vctx.close()
                transcode_to_mp4(vid_path, os.path.join(CLIPS_OUT, out_mp4_name), trim_start=trim_s, duration=5.8)

            def act_day_battle(vp, t0):
                vp.locator('[data-action="enter-node"]').first.click(force=True)
                vp.wait_for_timeout(1200)
                start_t = max(0.0, time.time() - t0)
                vp.wait_for_timeout(1600)
                try:
                    vp.locator('[data-action="steer-lane"][data-dir="1"]').first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(1600)
                try:
                    cards = vp.locator('[data-action="tap-order"]:not([disabled])')
                    if cards.count() > 0:
                        cards.first.click(force=True, timeout=800)
                        vp.wait_for_timeout(450)
                        fire = vp.locator('[data-action="execute-selected-order"]')
                        if fire.count() > 0:
                            fire.first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(1400)
                try:
                    vp.locator('[data-action="steer-lane"][data-dir="-1"]').first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(1600)
                return start_t

            def act_boss_battle(vp, t0):
                vp.locator('[data-action="enter-node"]').first.click(force=True)
                vp.wait_for_timeout(2900)
                start_t = max(0.0, time.time() - t0)
                vp.wait_for_timeout(2000)
                try:
                    vp.locator('[data-action="steer-lane"][data-dir="-1"]').first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(2200)
                try:
                    vp.locator('[data-action="steer-lane"][data-dir="1"]').first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(2200)
                return start_t

            def act_night_battle(vp, t0):
                vp.locator('[data-action="enter-node"]').first.click(force=True)
                vp.wait_for_timeout(1200)
                start_t = max(0.0, time.time() - t0)
                vp.wait_for_timeout(2200)
                try:
                    vp.locator('[data-action="steer-lane"][data-dir="1"]').first.click(force=True, timeout=800)
                except Exception:
                    pass
                vp.wait_for_timeout(3800)
                return start_t

            record_clip(save_day, "clip_battle_day.mp4", act_day_battle)
            record_clip(save_boss, "clip_boss_fight.mp4", act_boss_battle)
            record_clip(save_dark, "clip_battle_night.mp4", act_night_battle)

            browser.close()
    finally:
        httpd.shutdown()
        shutil.rmtree(tmp_vid_dir, ignore_errors=True)

    print("ALL 8 RAW HIGH-DPI FRAMES + 3 LIVE GAMEPLAY CLIPS CAPTURED!")


if __name__ == "__main__":
    run_captures()
