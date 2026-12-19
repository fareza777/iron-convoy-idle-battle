# Iron Convoy: Idle Battle

A high-craft, 60 FPS portrait 2D idle battle game built for Android (Google Play APK & AAB) and Web/HTML5 by **F7 Developer**.

## Key Features
- **Live Animated Armored Highway Battlefield (Top 56%):** Multi-layer seamless parallax scrolling across 4 unlockable biomes (*Sunlit Canyon*, *Coastal Causeway*, *Volcanic Ridge*, *Orbital Bridge*), suspension bounce, wheel dust, exhaust & Nitro jet flames, rotating roof turrets with recoil and muzzle flashes, orbiting repair drones, cyan hexagonal shield domes, hit-flashes, floating crit numbers, arcing Scrap pickups, and **Colossal Chase Bosses every 10 stages**.
- **Custom Art & Blender-Baked 9-Slice Tactical UI (Bottom 44%):** Bespoke 2D cel-shaded sprites and headless Blender 4.5 orthographic Cycles-baked 9-slice metallic panels, beveled buttons (normal/pressed/disabled), recessed gauge bezels, and dock tabs styled cleanly in Light Mode (default) and Dark Mode.
- **Deep Multi-Layered Progression:**
  - **6 Modular Coupled War Cars** (*Iron Flagship Rig*, *Twin Gatling Car*, *Homing Missile Pod*, *Repair Drone Bay*, *Shield Generator*, *Railgun Laser Car*) with Visual Tier 1–3 upgrades, multi-car synergies, and explosive **2x–3x milestone spikes** (Lv. 10 / 25 / 50 / 75 / 100).
  - **Active Combat Controls:** Nitro Overdrive, tappable Supply Air-Drop Drones, 3 Tactical Ultimates (*Missile Salvo*, *EMP Pulse*, *Emergency Repair*), manual support tap fire, and 1x / 2x / 3x battle speed.
  - **Permanent Meta-Progression:** Permanent Flagship Chassis Evolutions (Mk.I–Mk.IV), Offline Tech Lab Queue (including Auto-Upgrade Bot), Expedition Prestige (*New Sector* Blueprints + 4 Biomes + Deterministic Branching Perks — zero gacha), Illustrated Enemy/Boss Codex, Continuous Contracts, Achievements, 7-Day Daily Rewards, and Offline Progression (8h–12h).
- **F7 Developer Standards & Compliance:**
  - Dual sequential splash screen (Iron Convoy Game Splash → Official F7 Developer silent portrait ident).
  - 100% unmanned mechanical vehicles & non-musical procedural tactile audio (diesel rumble, canyon wind, gunfire, missiles, explosions, metallic clicks).
  - Policy-compliant AdMob integration (Banner with SafeArea margin, natural-break Interstitial, opt-in Rewarded Ads) + native Google Play Billing Library v7 `Remove Ads` IAP (USD 4.99) & Restore Purchases.
  - Dual-redundant checksummed auto-save on every stage clear, timer, and Android app pause.

## Development & Build Commands
```bash
# Install dependencies
npm install

# Run local web dev server
npm run dev

# Build production web bundle
npm run build

# Sync web assets & plugins to Android
npx cap sync android

# Build Android Debug APK, Signed Release APK, and Signed Google Play AAB
cd android
./gradlew assembleDebug assembleRelease bundleRelease
```

## Asset Pipeline Scripts
- `scripts/blender_bake_gui.py` — Headless Blender 4.5 Cycles orthographic baker for all 15 9-slice metallic UI plates, button states, gauge bezels, and tabs.
- `scripts/blender_bake_vehicles.py` — Headless Blender 4.5 Freestyle cel-shaded sprite renderer for Flagship Rig Tiers 1–3 and ground mechanical raiders.
- `scripts/process_assets.py` — Python/Pillow pipeline for chroma-keying, edge-defringing, mirror-seamless parallax stitching, bottom-baseline pivot alignment, Android adaptive mipmap generation, and `manifest.json` output.

## Production Store Release Checklist
Before uploading to Google Play Console, replace the official Google AdMob test IDs with your live AdMob IDs in:
- `android/app/src/main/AndroidManifest.xml` (`com.google.android.gms.ads.APPLICATION_ID`)
- `src/systems/platform.ts` (`ADMOB_IDS`)
and ensure your `remove_ads` (USD 4.99) non-consumable product is active in Google Play Console.
