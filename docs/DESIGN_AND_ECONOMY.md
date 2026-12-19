# Iron Convoy: Idle Battle — Architecture, Economy & Asset Manifest

## 1. Core Architecture
- **Runtime**: TypeScript + Vite 6 + HTML5 Canvas 2D (60 FPS locked fixed-step simulation with object pooling for projectiles, enemies, explosions, debris, coins, and floating combat numbers) + Custom CSS 9-slice Blender-baked metallic tactical UI.
- **Android Packaging**: Capacitor 7 (`com.f7developer.ironconvoy`), Portrait-locked (`screenOrientation="portrait"`), SafeArea-aware layout, Policy-Compliant AdMob (`@capacitor-community/admob`), Native Google Play Billing v7 plugin (`Remove Ads` USD 4.99 + Restore Purchases), Native Share (`@capacitor/share`), and App Lifecycle auto-save hooks.
- **F7 Developer Standards**:
  - Dual Sequential Splash Screen: (1) Iron Convoy: Idle Battle custom animated splash -> (2) Official F7 Developer silent portrait brand video (`f7_splash_portrait_720x1280_silent.mp4` + fallback final frame).
  - Default Language: English. Default Theme: Light Mode (Sunlit Canyon Tactical) with toggleable Dark Mode (Night Ops).
  - Justified narrative/codex/about copy, minimal scrolling, portrait 60% Battlefield / 40% Tabbed Tactical Dock.
  - 3-step interactive Onboarding, Settings, About, Rate, Share, Achievements, 7-Day Daily Rewards, Offline Progression (8h–12h).
- **Content & Audio Compliance**:
  - 100% armored vehicles, mechanical drones, turrets, and unmanned war machines (zero biological creatures/faces).
  - 100% non-musical procedural tactile audio (diesel engine rumble, canyon wind ambience, autocannon/gatling/railgun bursts, missile whoosh, metal impact clanks, explosions, coin clinks, crisp mechanical switches — zero instrumental BGM).

## 2. Economy & Stage Math Sheet

### Stage Waves & Bosses
- Regular enemies per stage `s`: `count(s) = 5 + Math.min(5, Math.floor(s / 8))`
- Boss Stage: Every `s % 10 === 0` (Stage 10, 20, 30, ...) — 45s countdown, 3 rotating Colossal Chase Bosses:
  1. Sandcrawler Juggernaut (s % 30 === 10)
  2. Dune Leviathan Carrier (s % 30 === 20)
  3. Titan Siege Drill (s % 30 === 0)
- Enemy HP: `HP(s) = Math.round(30 * Math.pow(1.255, s - 1) * (1 + 0.08 * Math.floor((s - 1) / 10)))`
- Boss HP: `BossHP(s) = Math.round(HP(s) * 9.0)`
- Enemy DPS: `EDPS(s) = 4.0 * Math.pow(1.195, s - 1)` (Boss: `2.6 * EDPS(s)`)
- Scrap Drop: `Scrap(s) = Math.max(8, Math.round(12 * Math.pow(1.21, s - 1)))` (Boss: `12 * Scrap(s)` + `Math.floor(2 + s / 10)` Tech Cores)

### Convoy Units (1 Flagship Rig + 5 Modular War Cars)
| Slot | Unit | Unlock Cost | Base DPS / Role | Base Cost | Growth | Synergy |
|---|---|---|---|---|---|---|
| 0 | Flagship Battle Rig | Free (Lv 1) | 12 DPS + 180 Armor + Ram | 18 | 1.145 | Flagship Chassis Multiplier |
| 1 | Twin Gatling Car | 75 Scrap | 24 DPS (High ROF) | 38 | 1.145 | Gatling Overdrive (+35% ROF during Nitro) |
| 2 | Homing Missile Pod | 550 Scrap | 68 DPS (AoE Splash) | 140 | 1.145 | Missile Barrage (+30% Splash w/ Railgun) |
| 3 | Repair Drone Bay | 2,800 Scrap | +18 Armor/s + Drone Fire | 520 | 1.145 | Drone Swarm (+20% ROF to all cars) |
| 4 | Energy Shield Gen | 14,000 Scrap | +420 Shield + Pulse | 2,100 | 1.145 | Shield Fortress (+35% Shield, +25% Crit) |
| 5 | Railgun Laser Car | 68,000 Scrap | 480 DPS (Armor Pierce) | 8,500 | 1.145 | Laser + Shield Fortress (High Crit) |

### Explosive Milestone Power Spikes & Visual Evolution
- **Lv 10**: 2.0x Power Spike
- **Lv 25**: 2.5x Power Spike + **Visual Tier 2 Evolution**
- **Lv 50**: 2.5x Power Spike
- **Lv 75**: 2.5x Power Spike + **Visual Tier 3 Evolution**
- **Lv 100**: 3.0x Power Spike (2.5x every +50 levels thereafter)

### Expedition Prestige ("New Sector")
- Unlocked at Stage 20+.
- Convoy Blueprints earned: `Math.floor(6 * Math.pow((maxStage - 15) / 5, 1.42))`
- Each unspent Blueprint grants `+12%` Global Damage & Scrap!
- 4 Unlockable Highway Biomes:
  1. Sunlit Canyon (Default)
  2. Coastal Causeway (10 Blueprints, +25% Scrap)
  3. Volcanic Ridge (45 Blueprints, +60% Scrap & +20% Tech Cores)
  4. Orbital Bridge (140 Blueprints, +125% Scrap & +50% Tech Cores)

## 3. Asset Manifest
### A. Headless Blender 4.5 Orthographic Baked GUI (9-Slice & Beveled States)
- `public/assets/gui/panel_light.png` (256x256 9-slice)
- `public/assets/gui/panel_dark.png` (256x256 9-slice)
- `public/assets/gui/card_light.png` (192x192 9-slice)
- `public/assets/gui/card_dark.png` (192x192 9-slice)
- `public/assets/gui/btn_primary_normal.png`, `btn_primary_pressed.png`, `btn_primary_disabled.png`
- `public/assets/gui/btn_secondary_normal.png`, `btn_secondary_pressed.png`
- `public/assets/gui/btn_nitro_normal.png`, `btn_nitro_pressed.png`
- `public/assets/gui/bar_frame.png` (256x48 9-slice)
- `public/assets/gui/tab_active.png`, `tab_inactive.png`
- `public/assets/gui/badge_frame.png`

### B. Nano Banana Generated & Python-Aligned Sprites
- Parallax Biomes: `bg_canyon_sky.png`, `bg_canyon_mesas.png`, `bg_canyon_highway.png`, `bg_coastal_sky.png`, `bg_volcanic_sky.png`, `bg_orbital_sky.png`
- Convoy Fleet: `rig_t1.png`, `rig_t2.png`, `rig_t3.png`, `car_gatling.png`, `car_missile.png`, `car_repair.png`, `car_shield.png`, `car_railgun.png`, `turret_autocannon.png`, `turret_gatling.png`, `turret_missile.png`, `turret_railgun.png`, `repair_drone.png`
- Enemies & Bosses: `enemy_buggy.png`, `enemy_rammer.png`, `enemy_artillery.png`, `enemy_mech.png`, `enemy_drone.png`, `supply_drone.png`, `boss_juggernaut.png`, `boss_leviathan.png`, `boss_drill.png`
- VFX & Icons: `vfx_muzzle.png`, `vfx_explosion.png`, `vfx_nitro.png`, `vfx_shield.png`, `vfx_emp.png`, `icon_*.png` (9 tactical stat/skill icons)
- Branding: `splash_game.png`, `app_icon_512.png`, `f7_splash_portrait_silent.mp4`, `f7_splash_poster.png`, `f7_mark.svg`
