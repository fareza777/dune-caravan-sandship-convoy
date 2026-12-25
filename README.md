# Dune Caravan: Sandship Convoy

**Flagship Android Portrait Tactical Convoy & Route-Engineering Roguelite**  
Built to **F7 Developer Global Standards** & **Prinsip Salaf** — ready for **Google Play Release (APK + AAB)**.

---

## Highlights

- **Visual Direction #1 (Blender 4.5 PBR Bake + Nano Banana 3 Art — v3.0 Grand Overhaul):**
  - 23 bespoke 3D desert-engineering landship locomotives, modular carriages, independent rotating roof turrets, enemy mechanical raiders, quad-tracked Mega-Crawler Bosses, and stratified sandstone desert mesas modeled and baked in **Blender 4.5 Cycles** into 4 WebP-compressed 2048×2048 PBR texture atlases (**Albedo, Normal Map, Ambient Occlusion, and Roughness/Metallic/Emissive Mask**).
  - **Unified WebGL2 Instanced VFX + PBR 2.5D Engine:** Single-draw-call GPU instanced particles (`drawArraysInstanced`), organic sculpted Saharan dunes (hardware `dFdx`/`dFdy` slope normals), dynamic per-biome weather (*Salt Flats* mirage, *Red Canyon* rolling overhead shadow bands, *Obsidian Ridge* volcanic dry-ash embers, *Citadel Oasis* turquoise aqueducts), animated rolling caterpillar treads, wind-fluttering sails, reciprocating boiler pistons, diegetic hull scorch/smoke damage states, dynamic 3D camera micro-zoom, and **40ms ram impact hitstop**.
  - **Zero Generic GUI:** Bespoke physical desert-navigator instruments—persistent 5-tab Engraved Brass Navigation Rail, custom illustrated Oasis Bazaar & Salvage Yard headers, Boss Warning Blueprint Banner, 16 custom hammered-brass UI icons, Twin Sight-Tubes, Hammered Bronze Command Tablets, Parchment Compass Map, and 32 metallic desert-engineering emblems.
- **Deep Vertical Convoy Roguelite (v3.0 Tactical Depth, Content & Engine — 220 Unique Items + 5 Lead Locomotives):**
  - **3-Lane Articulated Convoy Steering + 3 Formation Stances (`Tight Draft`, `Broadside S-Curve`, `Wedge Ram`):** Swerve across 3 desert dune lanes (`L`/`R`, swipe Lead Engine, or `←`/`→` keys) to dodge mortars/solar beams, catch **Thermal Tailwind Slipstreams**, smash **Sandstone Boulders** for scrap (`RAM-BREAK!`), avoid **Quicksand Pits** & **Sand-Mines**, or scoop dropped **Salvage Crates**.
  - **Multi-Part Destructible Mega-Crawler Bosses + 3 Specialist Enemy Archetypes (*Mine-Layer Crawler, Mirror-Relay Skiff, Shield-Plow Escort*) + Elite Modifiers (`ARMORED HULL`, `TWIN BOILER`, `SAND-CLOAK`, `OVERCHARGED`):** Target Boss Left Mortar Pods & Right Armor Plows to disable enemy salvos, drop Salvage Crates, and expose the Furnace Core!
  - **Boiler Overpressure Auto-Vent + 5 Signature Locomotive Ultimates + `0.25×` Slow-Mo Aim + `1×/1.5×` Speed:** Hold 100% Steam for 2.6s to unleash a scalding **Steam Vent Blast** AoE around your convoy!
  - **Healthy Progression & Economy:** Post-Combat 3-Choice Blueprint Salvage Drafts & Boss Relic Vaults, Oasis Bazaar Carriage Forge (`Mk I → Mk III`), deterministic **Masterwork Weld Fusion**, Deck Trimming, Synergy Match Badges, **12 Guild Engineering Contracts**, Guild Rank XP, 4 Permanent Drydock Workshop Tracks, **End-of-Run Convoy Loadout Inspector**, and one-tap **Codex Test Rig Sandbox**.
  - **Fixed-Timestep 60/90/120Hz Physics + Adaptive Thermal Quality + Automated Balance Simulator:** Deterministic `1/60s` accumulator, Android `PowerManager` hardware thermal DPR scaling, Cloud Save Snapshot & Daily Seed sync hooks, and automated Vitest balance simulation (`tools/sim_balance.ts`).
  - **38** Convoy Carriages · **44** Roof Turrets & Rams · **68** Tactical Order Tablets · **36** Engine & Coupling Augments · **34** Expedition Relics (**220 total cataloged items**).
  - **Positional Hose Link Synergies:** Place a *High-Pressure Booster Car* ahead of two *Artillery Wagons* to double their salvo fire rate; couple an *Alabaster Water Condenser* adjacent to a *Thermal Louver Heat Vent* to ignite an infinite **Cooling-Steam Loop**.
  - **7 Synergy Tags:** `Steam-Chain`, `Wind-Sail`, `Sand-Armor`, `Artillery`, `Condenser`, `Ram-Momentum`, `Salvage-Scrap`.
  - **4 Desert Biomes:** *Alkali Salt Flats → Red Sandstone Canyon → Obsidian Basalt Ridge → Citadel Oasis* with Mega-Crawler Bosses, transparent deterministic Oasis Bazaars, Scrap Salvage Yards, and Sandstorm Hazards.
  - **Meta-Progression & Modes:** Caravan Guild Drydock (5 Lead Locomotives, up to 7 linked carriages), Difficulty Tiers 1–15 with live modifier summaries, Daily Desert Seed Run, Endless Dune Crossing, 18 Achievements, 12 Guild Contracts, 7-Day Deterministic Daily Rewards, Offline Guild Brass Earnings, and Cartographer's Compendium.
- **Strict Prinsip Salaf Compliance:**
  - 100% vehicles, desert engineering machinery, geometric architecture, and natural sand/wind elements. Zero humans, zero animals/creatures, zero faces/eyes, zero magic, zero gambling/gacha.
  - **Zero Music / Zero Musical Instruments:** 20 synthesized non-musical tactile mechanical foley & desert wind ambient `.ogg` layers + 3-scene **English Neural Voice-Over Cinematic Intro** + **12 English Tactical Radio Dispatch VO callouts** (spoken voice only, zero instruments) + silent F7 Developer brand splash video.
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
