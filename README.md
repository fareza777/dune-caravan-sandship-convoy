# Dune Caravan: Sandship Convoy

**Flagship Android Portrait Tactical Convoy & Route-Engineering Roguelite**  
Built to **F7 Developer Global Standards** & **Prinsip Salaf** — ready for **Google Play Release (APK + AAB)**.

---

## Highlights

- **Visual Direction #1 (Blender 4.5 PBR Bake + Nano Banana 3 Art — v2.0 Overhaul):**
  - 23 bespoke 3D desert-engineering landship locomotives, modular carriages, independent rotating roof turrets, enemy mechanical raiders, quad-tracked Mega-Crawler Bosses, and stratified sandstone desert mesas modeled and baked in **Blender 4.5 Cycles** into 4 pixel-aligned 2048×2048 PBR texture atlases (**Albedo, Normal Map, Ambient Occlusion, and Roughness/Metallic/Emissive Mask**).
  - High-speed **WebGL2 PBR 2.5D Renderer** with organic FBM sculpted Saharan dunes (hardware `dFdx`/`dFdy` slope normals for locked 60 FPS), distinct biome flank framing (Citadel Oasis turquoise aqueducts, Red Canyon/Obsidian Ridge ledges), dynamic copper specular glints, desert mirage heat-haze distortion, starlit Dark Mode warm oil-lantern spill, persistent scorched blast craters, curved articulated coupling hoses, churning sand wakes, 4×4 VFX flipbook bursts, and **40ms ram impact hitstop**.
  - **Zero Generic GUI:** Bespoke physical desert-navigator instruments—persistent 5-tab Engraved Brass Navigation Rail, 16 custom hammered-brass & teal UI icons, Twin Brass-and-Glass Sight-Tubes, Hammered Bronze Command Tablets, Unfurled Sunlit Cartographic Parchment Compass Map, and 32 metallic desert-engineering emblems.
- **Deep Vertical Convoy Roguelite (v2.0 Tactical Combat & Economy — 220 Unique Items + 5 Lead Locomotives):**
  - **3-Lane Articulated Convoy Steering:** Swerve across 3 desert dune lanes (`L`/`R` rudders, swipe Lead Engine, or `←`/`→` keys) with snake-following linked carriages to dodge telegraphed mortar rings (`DODGED!`) or line up devastating counter-ram impacts.
  - **5 Signature Locomotive Throttle Ultimates + `0.25×` Tactical Slow-Mo Aim + `1×`/`1.5×` Battle Speed:** Charge your locomotive's brass throttle lever (`Juggernaut Ram`, `Sirocco Gale`, `Zenith Mirror`, `Salvage Rain`, `Citadel Bombard`) and automatically enter `0.25×` tactical slow-mo when aiming command tablets or dragging carriages mid-battle.
  - **Healthy Roguelite Progression & Economy:** Post-Combat 3-Choice Blueprint Salvage Drafts (Boss Relic Vaults after every Mega-Crawler), Oasis Bazaar Carriage Forge (`Mk I → Mk II → Mk III` scaling), Command Deck Trimming, Synergy Match Badges, Guild Rank XP progression, and 4 Permanent Drydock Workshop upgrade tracks (*Riveted Hull Plating, Copper Boiler Tuning, Guild Bazaar Charter, Magnetic Salvage Cranes*).
  - **38** Convoy Carriages · **44** Roof Turrets & Rams · **68** Tactical Order Tablets · **36** Engine & Coupling Augments · **34** Expedition Relics (**220 total cataloged items**).
  - **Positional Hose Link Synergies:** Place a *High-Pressure Booster Car* ahead of two *Artillery Wagons* to double their salvo fire rate; couple an *Alabaster Water Condenser* adjacent to a *Thermal Louver Heat Vent* to ignite an infinite **Cooling-Steam Loop**.
  - **7 Synergy Tags:** `Steam-Chain`, `Wind-Sail`, `Sand-Armor`, `Artillery`, `Condenser`, `Ram-Momentum`, `Salvage-Scrap`.
  - **4 Desert Biomes:** *Alkali Salt Flats → Red Sandstone Canyon → Obsidian Basalt Ridge → Citadel Oasis* with Mega-Crawler Bosses, transparent deterministic Oasis Bazaars, Scrap Salvage Yards, and Sandstorm Hazards.
  - **Meta-Progression & Modes:** Caravan Guild Drydock (5 Lead Locomotives, up to 7 linked carriages), Difficulty Tiers 1–15 with live modifier summaries, Daily Desert Seed Run, Endless Dune Crossing, 18 Achievements, 7-Day Deterministic Daily Rewards, Offline Guild Brass Earnings, and Cartographer's Compendium.
- **Strict Prinsip Salaf Compliance:**
  - 100% vehicles, desert engineering machinery, geometric architecture, and natural sand/wind elements. Zero humans, zero animals/creatures, zero faces/eyes, zero magic, zero gambling/gacha.
  - **Zero Music / Zero Musical Instruments:** 20 synthesized non-musical tactile mechanical foley & desert wind ambient `.ogg` layers + 3-scene **English Neural Voice-Over Cinematic Intro** (spoken voice only, zero instruments) + silent F7 Developer brand splash video.
- **F7 Developer Standards & Google Play Readiness:**
  - Dual sequential splash screens (Game Art Splash → F7 Developer silent brand video).
  - Default **English**, default **Light Mode** with **Dark Mode** Theme Settings, `text-align: justify` narrative typography, full Android edge-to-edge safe-area insets, and crash-safe checksummed dual-slot auto-save.
  - Native Android Kotlin/Java SDK integration: **Google AdMob** (Safe-Area Adaptive Banner hidden during gameplay, natural-break Interstitial with 3-min cooldown, 100% opt-in Rewarded Ads), **Google Play Billing v7** (`Remove Ads` non-consumable at `USD 4.99` + Restore Purchases), **Google Play In-App Review**, native **Android Share Sheet**, and **Haptics**.

---

## Project Structure

```text
├── src/
│   ├── config/admobConfig.ts          # Centralized AdMob & IAP SKU config (Test / Production switch)
│   ├── data/                          # 220 unique items + 5 Locomotives + 4 Biomes + Achievements + Daily
│   ├── engine/                        # Positional synergy solver, map DAG generator, 60Hz combat, checksummed save
│   ├── renderer/webglConvoyRenderer.ts# WebGL2 4-map PBR sprite + dune mirage shader + VFX overlay
│   ├── audio/foleyAudio.ts            # Non-musical tactile foley & desert wind ambient bus
│   ├── platform/nativeBridge.ts       # Capacitor bridge to DuneCaravanNative Android plugin
│   └── ui/                            # Bespoke sandstone, copper, brass sight-tube & tablet UI
├── android/                           # Capacitor 7 Android project (AdMob, Play Billing v7, Play Review, Adaptive Icons)
├── public/
│   ├── sprites/                       # Blender 4.5 baked Albedo, Normal, AO & Mask 2048x2048 PBR atlases
│   ├── art/                           # Nano Banana 3 sunlit art, icon, parchment map, tablet frame, 32 emblems, VFX
│   ├── audio/                         # 15 non-musical tactile foley & desert ambient OGG tracks
│   └── brand/                         # Official F7 Developer silent portrait splash video & vector mark
├── tools/
│   ├── blender/bake_sandships.py      # Headless Blender 4.5 3D modeling & 4-pass PBR Cycles baker
│   ├── run_blender_bake.py            # Runs Blender bake & packs aligned texture atlases
│   ├── generate_foley_audio.py        # Synthesizes non-musical desert wind & mechanical foley audio
│   └── generate_android_icons.py      # Generates Android Adaptive App Icon densities
└── tests/engine.test.ts               # Automated Vitest suite (220 items, Prinsip Salaf check, synergies, combat, save)
```

---

## Development & Build Commands

```bash
# Install dependencies
npm install

# Run automated unit & Prinsip Salaf compliance tests
npm test

# Run local web portrait preview
npm run dev

# Re-bake 3D PBR sprites in headless Blender 4.5 (optional)
npm run bake:blender

# Re-generate non-musical tactile foley audio (optional)
npm run gen:audio

# Build web production bundle & sync to Android
npm run cap:sync

# Build Release APK and Google Play AAB (requires Android SDK & JDK 17+)
cd android
./gradlew assembleRelease bundleRelease
```

### Switching AdMob to Production Before Play Console Upload
1. Update `USE_PRODUCTION_ADS = true` and live unit IDs in `src/config/admobConfig.ts` and `android/app/src/main/java/com/f7developer/dunecaravan/AdMobConfig.java`.
2. Replace the AdMob `APPLICATION_ID` meta-data value in `android/app/src/main/AndroidManifest.xml`.
3. Provide your release signing credentials in `android/keystore.properties` (kept outside Git).

---

© 2026 **F7 Developer**. All rights reserved.
