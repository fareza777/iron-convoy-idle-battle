import type {
  AchievementDef,
  BiomeDef,
  ChassisDef,
  ContractState,
  ConvoyUnitDef,
  ConvoyUnitId,
  EnemyDef,
  EnemyTypeId,
  LabTechDef,
  PrestigePerkDef,
  SaveState,
  UltimateDef,
  UltimateId
} from '../types';

// ================= 12 MODULAR CONVOY WAR CARS (2x MASSIVE FLEET!) =================
export const CONVOY_UNITS: ConvoyUnitDef[] = [
  {
    id: 'rig',
    name: 'Iron Flagship Rig',
    role: 'Vanguard • Autocannon',
    unlockCost: 0,
    baseCost: 22,
    costGrowth: 1.155,
    baseDps: 13,
    baseArmor: 260,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 2.1,
    synergyName: 'Armored Vanguard',
    synergyDesc: '3x Ramming Damage during Nitro Overdrive.',
    codexLore: 'Armored lead tractor pairing a spiked kinetic plow with a gyrostabilized roof autocannon.'
  },
  {
    id: 'gatling',
    name: 'Twin Gatling Car',
    role: 'Anti-Air • High ROF',
    unlockCost: 85,
    baseCost: 44,
    costGrowth: 1.155,
    baseDps: 24,
    baseArmor: 95,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 6.4,
    synergyName: 'Gatling Overdrive',
    synergyDesc: '+35% ROF during Nitro • Shreds Drones.',
    codexLore: 'Dual six-barrel rotary vulcan carriage engineered to shred fast buggies and aerial drones.'
  },
  {
    id: 'flamer',
    name: 'Inferno Flamer Car',
    role: 'Thermal Cone • Burn DoT',
    unlockCost: 280,
    baseCost: 92,
    costGrowth: 1.155,
    baseDps: 44,
    baseArmor: 130,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 4.0,
    synergyName: 'Scorched Earth',
    synergyDesc: 'Ignites close Rammers & Trikes (+20% Burn DMG).',
    codexLore: 'Pressurized napalm tanks feeding twin short-range thermal lances that melt approaching saw-rammers.'
  },
  {
    id: 'missile',
    name: 'Homing Missile Pod',
    role: 'AoE Splash • Armor Break',
    unlockCost: 950,
    baseCost: 220,
    costGrowth: 1.155,
    baseDps: 78,
    baseArmor: 135,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.74,
    synergyName: 'Missile Barrage',
    synergyDesc: 'Pierces armor • +30% Splash w/ Railgun.',
    codexLore: 'Four-cell homing rack arcing explosive salvos straight onto Heavy Mechs and Colossal Bosses.'
  },
  {
    id: 'flak',
    name: 'Quad Flak Cannon',
    role: 'Airburst • Shrapnel AoE',
    unlockCost: 2600,
    baseCost: 540,
    costGrowth: 1.155,
    baseDps: 130,
    baseArmor: 155,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 2.8,
    synergyName: 'Sky Sweeper',
    synergyDesc: '2x Damage to Airborne Drones & Gunships.',
    codexLore: 'Quad elevated airburst barrels filling the desert sky with shrapnel clouds against aerial raids.'
  },
  {
    id: 'repair',
    name: 'Repair Drone Bay',
    role: 'Hull Repair • Fleet Haste',
    unlockCost: 6800,
    baseCost: 1280,
    costGrowth: 1.155,
    baseDps: 95,
    baseArmor: 240,
    baseShield: 0,
    baseHeal: 36,
    fireRate: 1.5,
    synergyName: 'Drone Swarm',
    synergyDesc: 'Repairs Armor/sec • +20% Fleet Fire Rate.',
    codexLore: 'Autonomous welding drones continuously patch armor fractures while accelerating turret loaders.'
  },
  {
    id: 'mortar',
    name: 'Siege Mortar Car',
    role: 'Heavy Blast • Mini-Stun',
    unlockCost: 21000,
    baseCost: 3400,
    costGrowth: 1.155,
    baseDps: 295,
    baseArmor: 220,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.48,
    synergyName: 'Shock Artillery',
    synergyDesc: 'Massive blast radius • 0.8s Shell Shock stun.',
    codexLore: 'Wide-bore heavy artillery trailer lobbing high-explosive shells that shatter armored tank formations.'
  },
  {
    id: 'tesla',
    name: 'Tesla Arc Coil',
    role: 'Chain Lightning • 4 Targets',
    unlockCost: 65000,
    baseCost: 9200,
    costGrowth: 1.155,
    baseDps: 560,
    baseArmor: 210,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 1.15,
    synergyName: 'High Voltage',
    synergyDesc: 'Arcs across 4 raiders • Strips APC Shields.',
    codexLore: 'High-voltage copper spire discharging forked chain-lightning arcs that overload enemy shield emitters.'
  },
  {
    id: 'shield',
    name: 'Shield Generator',
    role: 'Hex Barrier • Boss Tank',
    unlockCost: 195000,
    baseCost: 26000,
    costGrowth: 1.155,
    baseDps: 620,
    baseArmor: 280,
    baseShield: 1450,
    baseHeal: 0,
    fireRate: 0.95,
    synergyName: 'Shield Fortress',
    synergyDesc: 'Absorbs Boss volleys • +15% Fleet Crit.',
    codexLore: 'Capacitor rings project an adaptive cyan hex-dome neutralizing artillery and boss siege volleys.'
  },
  {
    id: 'cryo',
    name: 'Cryo Freezer Car',
    role: 'Frost Beam • 40% Slow',
    unlockCost: 680000,
    baseCost: 82000,
    costGrowth: 1.155,
    baseDps: 1380,
    baseArmor: 310,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 1.6,
    synergyName: 'Thermal Shock',
    synergyDesc: 'Slows enemies 40% • +25% DMG w/ Flamer.',
    codexLore: 'Liquid-nitrogen projector chilling enemy servos and freezing incoming rammer crawlers in place.'
  },
  {
    id: 'railgun',
    name: 'Railgun Laser Car',
    role: 'Boss Killer • Hyper Crit',
    unlockCost: 2400000,
    baseCost: 270000,
    costGrowth: 1.155,
    baseDps: 3650,
    baseArmor: 360,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.60,
    synergyName: 'Laser + Shield',
    synergyDesc: 'Ignores armor • Massive crits vs Bosses.',
    codexLore: 'Twin electromagnetic rails firing hypersonic tungsten slugs cleanly through colossal boss hulls.'
  },
  {
    id: 'orbital',
    name: 'Orbital Laser Relay',
    role: 'Sky-Beam • Apex Strike',
    unlockCost: 11000000,
    baseCost: 1150000,
    costGrowth: 1.155,
    baseDps: 11800,
    baseArmor: 450,
    baseShield: 650,
    baseHeal: 0,
    fireRate: 0.42,
    synergyName: 'Orbital Supremacy',
    synergyDesc: 'Calls golden Sky-Beams • +30% Global Fleet DMG.',
    codexLore: 'High-gain satellite dish guiding stratospheric solar-laser strikes directly onto apex chase bosses.'
  }
];

export const UNIT_MAP: Record<ConvoyUnitId, ConvoyUnitDef> = Object.fromEntries(
  CONVOY_UNITS.map((u) => [u.id, u])
) as Record<ConvoyUnitId, ConvoyUnitDef>;

// ================= 8 PERMANENT FLAGSHIP CHASSIS EVOLUTIONS (2x!) =================
export const CHASSIS_EVOLUTIONS: ChassisDef[] = [
  { tier: 1, name: 'Mk.I Scout Hauler', coreCost: 0, dmgMult: 1.0, armorMult: 1.0, desc: 'Standard armored desert tractor.' },
  { tier: 2, name: 'Mk.II Canyon War-Rig', coreCost: 10, dmgMult: 1.45, armorMult: 1.65, desc: 'Hazard-plated frame with spiked plow.' },
  { tier: 3, name: 'Mk.III Dreadnought Cab', coreCost: 28, dmgMult: 2.25, armorMult: 2.6, desc: 'Heavy siege cab with twin stacks.' },
  { tier: 4, name: 'Mk.IV Titan Leviathan', coreCost: 65, dmgMult: 3.5, armorMult: 4.1, desc: 'Dual turbine engine with kinetic prow.' },
  { tier: 5, name: 'Mk.V Obsidian Juggernaut', coreCost: 140, dmgMult: 5.5, armorMult: 6.5, desc: 'Volcanic composite hull plating.' },
  { tier: 6, name: 'Mk.VI Stormbreaker Rig', coreCost: 280, dmgMult: 8.8, armorMult: 10.5, desc: 'Cryo-shielded tundra flagship.' },
  { tier: 7, name: 'Mk.VII Vanguard Colossus', coreCost: 520, dmgMult: 14.5, armorMult: 17.0, desc: 'Orbital-grade reactive alloy frame.' },
  { tier: 8, name: 'Mk.VIII Apex Sovereign', coreCost: 950, dmgMult: 24.0, armorMult: 28.0, desc: 'Ultimate highway fortress engine.' }
];

// ================= 6 TACTICAL ULTIMATES (SWAPPABLE 3-SLOT LOADOUT!) =================
export const ULTIMATE_DEFS: UltimateDef[] = [
  { id: 'salvo', name: 'Missile Salvo', shortLabel: 'SALVO', icon: './assets/icons/icon_salvo.png', cooldownSec: 26, unlockStage: 1, desc: 'Carpet-bombs all enemies for 4.5x DPS.' },
  { id: 'emp', name: 'EMP Pulse', shortLabel: 'EMP', icon: './assets/icons/icon_emp.png', cooldownSec: 34, unlockStage: 1, desc: 'Stuns 4.8s & cancels Boss Siege (2x DMG).' },
  { id: 'repair', name: 'Emergency Repair', shortLabel: 'REPAIR', icon: './assets/icons/icon_repair.png', cooldownSec: 30, unlockStage: 1, desc: 'Restores 50% Armor + full Shield + 4.5s Guard.' },
  { id: 'cryo_nova', name: 'Cryo Nova', shortLabel: 'CRYO', icon: './assets/icons/icon_shield.png', cooldownSec: 32, unlockStage: 8, desc: 'Freezes all hostiles for 6s (-50% speed/ROF).' },
  { id: 'overclock', name: 'Overclock Surge', shortLabel: 'SURGE', icon: './assets/icons/icon_nitro.png', cooldownSec: 38, unlockStage: 15, desc: '10s of +100% Fire Rate & +35% Crit Chance.' },
  { id: 'orbital_strike', name: 'Orbital Strike', shortLabel: 'ORBIT', icon: './assets/icons/icon_core.png', cooldownSec: 44, unlockStage: 25, desc: 'Giant sky-laser dealing 9x DPS to Bosses.' }
];

export const ULTIMATE_MAP: Record<UltimateId, UltimateDef> = Object.fromEntries(
  ULTIMATE_DEFS.map((u) => [u.id, u])
) as Record<UltimateId, UltimateDef>;

// ================= 12 OFFLINE TECH LAB RESEARCHES (2x!) =================
export const LAB_TECHS: LabTechDef[] = [
  { id: 'overclock', name: 'Turret Overclock', maxLevel: 20, baseCoreCost: 2, baseSeconds: 35, effectPerLevel: '+10% Global Fire Rate', desc: 'Faster autoloaders across every turret.' },
  { id: 'alloy', name: 'Composite Alloy', maxLevel: 20, baseCoreCost: 2, baseSeconds: 40, effectPerLevel: '+20% Armor & Shield', desc: 'Thickens hull plating vs Boss volleys.' },
  { id: 'magnetics', name: 'Scrap Magnetics', maxLevel: 20, baseCoreCost: 2, baseSeconds: 35, effectPerLevel: '+18% Scrap Gain', desc: 'Pulls extra currency from destroyed raiders.' },
  { id: 'autobot', name: 'Auto-Upgrade Bot', maxLevel: 5, baseCoreCost: 5, baseSeconds: 50, effectPerLevel: 'Auto-buys every (6 - Lv)s', desc: 'Hands-free upgrade bot while cruising.' },
  { id: 'crit', name: 'Optic Calibration', maxLevel: 15, baseCoreCost: 3, baseSeconds: 45, effectPerLevel: '+3% Crit & +25% Crit DMG', desc: 'Locks onto structural weak points.' },
  { id: 'offline_cap', name: 'Deep Haul Vaults', maxLevel: 8, baseCoreCost: 3, baseSeconds: 55, effectPerLevel: '+30m Offline Cap & +8% Yield', desc: 'Stores larger Scrap reserves offline.' },
  { id: 'ram_spikes', name: 'Kinetic Ram Spikes', maxLevel: 15, baseCoreCost: 4, baseSeconds: 50, effectPerLevel: '+30% Nitro Ramming DMG', desc: 'Supercharges front prow during Nitro.' },
  { id: 'ult_cd', name: 'Tactical Capacitors', maxLevel: 12, baseCoreCost: 4, baseSeconds: 55, effectPerLevel: '-4% Ultimate Cooldowns', desc: 'Recharges Salvo, EMP & Orbital faster.' },
  { id: 'boss_salvage', name: 'Boss Core Extractor', maxLevel: 10, baseCoreCost: 5, baseSeconds: 65, effectPerLevel: '+15% Tech Cores & Boss Scrap', desc: 'Harvests extra cores from Chase Bosses.' },
  { id: 'synergy_amp', name: 'Fleet Data-Link', maxLevel: 12, baseCoreCost: 6, baseSeconds: 70, effectPerLevel: '+8% DMG per Coupled Car', desc: 'Multiplies total firepower for larger convoys.' },
  { id: 'shield_overcharge', name: 'Hex Shield Capacitor', maxLevel: 15, baseCoreCost: 5, baseSeconds: 60, effectPerLevel: '+22% Shield Regen & Max', desc: 'Accelerates energy barrier recharge.' },
  { id: 'bp_mastery', name: 'Blueprint Archives', maxLevel: 10, baseCoreCost: 8, baseSeconds: 90, effectPerLevel: '+12% Prestige Blueprints', desc: 'Yields more Blueprints every New Sector.' }
];

// ================= 8 HIGHWAY BIOMES (2x!) =================
export const BIOMES: BiomeDef[] = [
  { id: 'canyon', name: 'Sunlit Canyon', blueprintCost: 0, scrapMult: 1.0, coreBonus: 0, weather: 'dust', skyTop: '#3BA3E8', skyBottom: '#FBD39A', roadTint: '#4A4E54', desc: 'Sun-baked mesas and desert bridges.' },
  { id: 'coastal', name: 'Coastal Causeway', blueprintCost: 10, scrapMult: 1.35, coreBonus: 1, weather: 'spray', skyTop: '#2498D6', skyBottom: '#BCEBF7', roadTint: '#525E69', desc: 'Ocean viaduct patrolled by drones.' },
  { id: 'dustbowl', name: 'Dustbowl Salt Flats', blueprintCost: 25, scrapMult: 1.75, coreBonus: 2, weather: 'dust', skyTop: '#D69E5C', skyBottom: '#FDE8C4', roadTint: '#5A5248', desc: 'Blazing flatlands built for Nitro speed.' },
  { id: 'volcanic', name: 'Volcanic Ridge', blueprintCost: 50, scrapMult: 2.3, coreBonus: 3, weather: 'ash', skyTop: '#7B2C1B', skyBottom: '#F59A42', roadTint: '#363338', desc: 'Scorched basalt roads rich in Cores.' },
  { id: 'tundra', name: 'Frozen Tundra Viaduct', blueprintCost: 95, scrapMult: 3.1, coreBonus: 4, weather: 'snow', skyTop: '#4A7BA8', skyBottom: '#D6EEFF', roadTint: '#4D5C6E', desc: 'Sub-zero steel bridge in falling snow.' },
  { id: 'neon', name: 'Neon Industrial Dam', blueprintCost: 160, scrapMult: 4.2, coreBonus: 6, weather: 'sparks', skyTop: '#1E2A4A', skyBottom: '#5B4B8A', roadTint: '#2E3442', desc: 'Electrified megastructure highway.' },
  { id: 'orbital', name: 'Orbital Bridge', blueprintCost: 260, scrapMult: 5.8, coreBonus: 8, weather: 'stars', skyTop: '#16386B', skyBottom: '#9BD0F5', roadTint: '#3F4B5C', desc: 'Stratospheric skyway above the clouds.' },
  { id: 'stratosphere', name: 'Stratosphere Ring', blueprintCost: 420, scrapMult: 8.5, coreBonus: 12, weather: 'stars', skyTop: '#0B132B', skyBottom: '#3A506B', roadTint: '#2A3548', desc: 'Apex orbital ring for Omega Citadel.' }
];

// ================= 12 BRANCHING PRESTIGE PERKS (2x! ZERO GACHA) =================
export const PRESTIGE_PERKS: PrestigePerkDef[] = [
  { id: 'offense_caliber', branch: 'Offense', name: 'Heavy Ordnance', maxLevel: 12, baseCost: 4, desc: '+25% Global Weapon DMG / Lv' },
  { id: 'offense_boss_bane', branch: 'Offense', name: 'Siege Breaker', maxLevel: 10, baseCost: 6, desc: '+30% Boss Damage / Lv' },
  { id: 'offense_crit_surge', branch: 'Offense', name: 'Precision Optics', maxLevel: 10, baseCost: 7, desc: '+4% Crit & +35% Crit DMG / Lv' },
  { id: 'offense_elemental', branch: 'Offense', name: 'Arc & Thermal Core', maxLevel: 10, baseCost: 8, desc: '+30% Flamer/Tesla/Cryo/Orbital DMG / Lv' },
  { id: 'fortress_reactive', branch: 'Fortress', name: 'Reactive Hull', maxLevel: 12, baseCost: 4, desc: '+28% Max Armor & +15% Repair / Lv' },
  { id: 'fortress_shield_core', branch: 'Fortress', name: 'Overdrive Dynamo', maxLevel: 10, baseCost: 5, desc: '+20% Nitro Charge & +1.5s Duration / Lv' },
  { id: 'fortress_repair_nanites', branch: 'Fortress', name: 'Nano-Welders', maxLevel: 10, baseCost: 7, desc: '+2% Max Armor passive regen/sec / Lv' },
  { id: 'fortress_ult_mastery', branch: 'Fortress', name: 'Command Relay', maxLevel: 8, baseCost: 9, desc: '+30% Ultimate Power & -5% CD / Lv' },
  { id: 'economy_salvage', branch: 'Economy', name: 'Salvage Logistics', maxLevel: 12, baseCost: 4, desc: '+25% Scrap & +20% Air-Drop / Lv' },
  { id: 'economy_headstart', branch: 'Economy', name: 'Forward Deploy', maxLevel: 8, baseCost: 8, desc: '+2 Starting Stages & Bonus Scrap / Lv' },
  { id: 'economy_core_vein', branch: 'Economy', name: 'Core Refinery', maxLevel: 10, baseCost: 9, desc: '+20% Tech Cores from Bosses & Drops / Lv' },
  { id: 'economy_bp_surge', branch: 'Economy', name: 'Sector Cartography', maxLevel: 10, baseCost: 12, desc: '+18% Blueprints on Prestige / Lv' }
];

// ================= 16 HOSTILE MACHINES (10 RAIDERS + 6 COLOSSAL BOSSES = 2x!) =================
export const ENEMY_DEFS: Record<EnemyTypeId, EnemyDef> = {
  buggy: { id: 'buggy', name: 'Raider Buggy', isBoss: false, isAir: false, hpMult: 0.85, dpsMult: 0.9, speed: 148, range: 145, width: 68, height: 44, lore: 'Fast spiked desert scout frame with roof repeater.' },
  trike: { id: 'trike', name: 'Flame Trike', isBoss: false, isAir: false, hpMult: 0.95, dpsMult: 1.15, speed: 162, range: 74, width: 64, height: 44, lore: 'High-speed incendiary 3-wheeler rushing close to torch your bumper.' },
  rammer: { id: 'rammer', name: 'Armored Rammer', isBoss: false, isAir: false, hpMult: 1.55, dpsMult: 1.25, speed: 118, range: 44, width: 78, height: 48, lore: 'Tracked saw-blade crawler built to shred lead hull plating.' },
  drone: { id: 'drone', name: 'Attack Hover-Drone', isBoss: false, isAir: true, hpMult: 0.8, dpsMult: 1.05, speed: 158, range: 175, width: 66, height: 44, lore: 'Agile winged VTOL strafer. Counter with Gatling or Quad Flak.' },
  artillery: { id: 'artillery', name: 'Artillery Truck', isBoss: false, isAir: false, hpMult: 1.4, dpsMult: 1.45, speed: 80, range: 245, width: 86, height: 58, lore: 'Six-wheel heavy mortar platform bombarding trailing convoy cars.' },
  apc: { id: 'apc', name: 'Shielded APC', isBoss: false, isAir: false, hpMult: 1.95, dpsMult: 1.15, speed: 92, range: 120, width: 88, height: 56, lore: 'Front energy barrier deflects 35% bullets. Counter with Tesla or Railgun.' },
  mech: { id: 'mech', name: 'Heavy Mech Walker', isBoss: false, isAir: false, hpMult: 2.15, dpsMult: 1.5, speed: 70, range: 195, width: 78, height: 82, lore: 'Armored bipedal strider resisting light bullets. Counter with Missiles or Mortar.' },
  jammer: { id: 'jammer', name: 'EMP Jammer Drone', isBoss: false, isAir: true, hpMult: 1.25, dpsMult: 1.1, speed: 135, range: 190, width: 68, height: 48, lore: 'Stealth dish drone that stalls your Shield recharge while airborne.' },
  tank: { id: 'tank', name: 'Twin-Barrel Tank', isBoss: false, isAir: false, hpMult: 2.65, dpsMult: 1.75, speed: 62, range: 210, width: 96, height: 60, lore: 'Heavily armored main battle tank unleashing twin AP cannon shells.' },
  gunship: { id: 'gunship', name: 'Rocket Gunship', isBoss: false, isAir: true, hpMult: 2.0, dpsMult: 1.65, speed: 112, range: 205, width: 92, height: 56, lore: 'Twin-rotor aerial assault craft firing unguided rocket salvos. Counter with Flak.' },
  boss_juggernaut: { id: 'boss_juggernaut', name: 'Sandcrawler Juggernaut', isBoss: true, isAir: false, hpMult: 10.2, dpsMult: 2.6, speed: 55, range: 155, width: 162, height: 112, lore: 'Colossal desert fortress. Interrupt its Siege Cannon charge with EMP Pulse!' },
  boss_leviathan: { id: 'boss_leviathan', name: 'Dune Leviathan Carrier', isBoss: true, isAir: true, hpMult: 10.8, dpsMult: 2.8, speed: 62, range: 185, width: 172, height: 100, lore: 'Airborne quad-turbine gunship raining thermal beams. Counter with Flak & EMP!' },
  boss_drill: { id: 'boss_drill', name: 'Titan Siege Drill', isBoss: true, isAir: false, hpMult: 11.4, dpsMult: 3.0, speed: 58, range: 108, width: 168, height: 108, lore: 'Superheated rotary boring fortress triggering plasma shockwaves.' },
  boss_train: { id: 'boss_train', name: 'Ironclad Rail-Train', isBoss: true, isAir: false, hpMult: 12.2, dpsMult: 3.2, speed: 66, range: 145, width: 182, height: 106, lore: 'Armored war locomotive charging down the highway with triple rail turrets.' },
  boss_behemoth: { id: 'boss_behemoth', name: 'Magma Behemoth Walker', isBoss: true, isAir: false, hpMult: 13.0, dpsMult: 3.4, speed: 54, range: 165, width: 176, height: 128, lore: 'Colossal quad-legged furnace spider-mech launching volcanic siege barrages.' },
  boss_omega: { id: 'boss_omega', name: 'Omega Sky-Citadel', isBoss: true, isAir: true, hpMult: 15.0, dpsMult: 3.8, speed: 56, range: 195, width: 192, height: 116, lore: 'Apex airborne dreadnought guarding Stage 60 & the Stage 100 Campaign Finale!' }
};

// ================= 20 ACHIEVEMENTS (2x!) =================
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach_kills_50', title: 'Highway Sweeper', desc: 'Destroy 50 raiders.', target: 50, metric: 'totalKills', rewardCores: 4, globalDmgBonus: 0.05 },
  { id: 'ach_kills_250', title: 'Canyon Warden', desc: 'Destroy 250 raiders.', target: 250, metric: 'totalKills', rewardCores: 8, globalDmgBonus: 0.08 },
  { id: 'ach_kills_1000', title: 'Iron Reaver', desc: 'Destroy 1,000 raiders.', target: 1000, metric: 'totalKills', rewardCores: 18, globalDmgBonus: 0.12 },
  { id: 'ach_kills_5000', title: 'Steel Legend', desc: 'Destroy 5,000 raiders.', target: 5000, metric: 'totalKills', rewardCores: 35, globalDmgBonus: 0.18 },
  { id: 'ach_stage_10', title: 'Canyon Challenger', desc: 'Reach Stage 10 Boss.', target: 10, metric: 'highestStage', rewardCores: 5, globalDmgBonus: 0.06 },
  { id: 'ach_stage_25', title: 'Sector Veteran', desc: 'Reach Stage 25.', target: 25, metric: 'highestStage', rewardCores: 12, globalDmgBonus: 0.10 },
  { id: 'ach_stage_50', title: 'Magma Breaker', desc: 'Reach Stage 50.', target: 50, metric: 'highestStage', rewardCores: 25, globalDmgBonus: 0.15 },
  { id: 'ach_stage_100', title: 'Omega Conqueror', desc: 'Reach Stage 100 Finale!', target: 100, metric: 'highestStage', rewardCores: 60, globalDmgBonus: 0.25 },
  { id: 'ach_boss_1', title: 'First Colossus', desc: 'Defeat 1 Chase Boss.', target: 1, metric: 'bossesDefeated', rewardCores: 5, globalDmgBonus: 0.05 },
  { id: 'ach_boss_5', title: 'Colossus Hunter', desc: 'Defeat 5 Chase Bosses.', target: 5, metric: 'bossesDefeated', rewardCores: 14, globalDmgBonus: 0.10 },
  { id: 'ach_boss_20', title: 'Titan Slayer', desc: 'Defeat 20 Chase Bosses.', target: 20, metric: 'bossesDefeated', rewardCores: 32, globalDmgBonus: 0.16 },
  { id: 'ach_cars_4', title: 'Rolling Fortress', desc: 'Couple 4 war cars.', target: 4, metric: 'carsUnlocked', rewardCores: 6, globalDmgBonus: 0.06 },
  { id: 'ach_cars_8', title: 'Armored War Train', desc: 'Couple 8 war cars.', target: 8, metric: 'carsUnlocked', rewardCores: 18, globalDmgBonus: 0.12 },
  { id: 'ach_cars_12', title: 'Apex Battle Fleet', desc: 'Couple all 12 units!', target: 12, metric: 'carsUnlocked', rewardCores: 45, globalDmgBonus: 0.22 },
  { id: 'ach_nitro_10', title: 'Full Throttle', desc: 'Ignite Nitro 10 times.', target: 10, metric: 'nitroUsed', rewardCores: 6, globalDmgBonus: 0.05 },
  { id: 'ach_nitro_50', title: 'Afterburner Ace', desc: 'Ignite Nitro 50 times.', target: 50, metric: 'nitroUsed', rewardCores: 16, globalDmgBonus: 0.10 },
  { id: 'ach_drones_5', title: 'Air-Drop Hunter', desc: 'Tap 5 Supply Drones.', target: 5, metric: 'dronesTapped', rewardCores: 6, globalDmgBonus: 0.05 },
  { id: 'ach_contracts_15', title: 'Mercenary Captain', desc: 'Clear 15 Contracts.', target: 15, metric: 'contractsDone', rewardCores: 14, globalDmgBonus: 0.09 },
  { id: 'ach_prestige_1', title: 'Sector Pioneer', desc: 'Complete 1 Prestige.', target: 1, metric: 'prestiges', rewardCores: 15, globalDmgBonus: 0.12 },
  { id: 'ach_prestige_5', title: 'Continental Marshall', desc: 'Complete 5 Prestiges.', target: 5, metric: 'prestiges', rewardCores: 40, globalDmgBonus: 0.20 }
];

// ================= 14-DAY EXTENDED DAILY REWARDS (2x!) =================
export const DAILY_REWARDS = [
  { day: 1, label: 'Day 1', scrapMult: 7, cores: 2 },
  { day: 2, label: 'Day 2', scrapMult: 10, cores: 3 },
  { day: 3, label: 'Day 3', scrapMult: 14, cores: 4 },
  { day: 4, label: 'Day 4', scrapMult: 18, cores: 6 },
  { day: 5, label: 'Day 5', scrapMult: 24, cores: 8 },
  { day: 6, label: 'Day 6', scrapMult: 30, cores: 10 },
  { day: 7, label: 'Day 7', scrapMult: 45, cores: 16 },
  { day: 8, label: 'Day 8', scrapMult: 20, cores: 6 },
  { day: 9, label: 'Day 9', scrapMult: 26, cores: 8 },
  { day: 10, label: 'Day 10', scrapMult: 34, cores: 11 },
  { day: 11, label: 'Day 11', scrapMult: 42, cores: 14 },
  { day: 12, label: 'Day 12', scrapMult: 52, cores: 18 },
  { day: 13, label: 'Day 13', scrapMult: 64, cores: 22 },
  { day: 14, label: 'Day 14', scrapMult: 90, cores: 35 }
];

// ================= ECONOMY MATH =================
export const MILESTONE_LEVELS = [10, 25, 50, 75, 100, 150, 200, 250, 300];

export function getMilestoneMultiplier(level: number): number {
  let mult = 1;
  if (level >= 10) mult *= 2.0;
  if (level >= 25) mult *= 2.25;
  if (level >= 50) mult *= 2.4;
  if (level >= 75) mult *= 2.5;
  if (level >= 100) mult *= 3.0;
  if (level >= 150) mult *= Math.pow(2.5, Math.floor((level - 100) / 50));
  return mult;
}

export function getNextMilestone(level: number): { prev: number; next: number; bonusLabel: string } {
  let prev = 0;
  for (const m of MILESTONE_LEVELS) {
    if (level < m) {
      const label = m === 10 ? '2x' : m === 25 ? '2.25x' : m === 50 ? '2.4x' : m === 100 ? '3x' : '2.5x';
      return { prev, next: m, bonusLabel: label };
    }
    prev = m;
  }
  const next = Math.floor(level / 50 + 1) * 50;
  return { prev: next - 50, next, bonusLabel: '2.5x' };
}

export function getVisualTier(level: number): 1 | 2 | 3 {
  if (level >= 75) return 3;
  if (level >= 25) return 2;
  return 1;
}

export function getUnitUpgradeCost(id: ConvoyUnitId, level: number): number {
  const def = UNIT_MAP[id];
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, Math.max(0, level - 1)));
}

export function isBossStageNum(stage: number): boolean {
  return stage % 10 === 0;
}

export function isEliteStageNum(stage: number): boolean {
  return stage % 10 === 5;
}

export function getStageEnemyCount(stage: number): number {
  if (isBossStageNum(stage)) return 1;
  if (isEliteStageNum(stage)) return 4;
  return 5 + Math.min(7, Math.floor(stage / 7));
}

export function getStageBaseEnemyHp(stage: number): number {
  return Math.round(36 * Math.pow(1.275, stage - 1) * (1 + 0.1 * Math.floor((stage - 1) / 10)));
}

export function getStageBaseEnemyDps(stage: number): number {
  return 6.2 * Math.pow(1.22, stage - 1);
}

export function getStageBaseScrap(stage: number): number {
  return Math.max(8, Math.round(11 * Math.pow(1.215, stage - 1)));
}

export function getPrestigeBlueprintsPreview(highestStage: number, state?: SaveState): number {
  if (highestStage < 20) return 0;
  const base = Math.max(5, Math.floor(6 * Math.pow((highestStage - 15) / 5, 1.44)));
  const labMult = 1 + (state?.labLevels.bp_mastery || 0) * 0.12;
  const perkMult = 1 + (state?.perks.economy_bp_surge || 0) * 0.18;
  return Math.floor(base * labMult * perkMult);
}

export function getLabCost(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseCoreCost * Math.pow(1.48, currentLevel));
}

export function getLabDurationSec(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseSeconds * Math.pow(1.38, currentLevel));
}

export function getPerkCost(def: PrestigePerkDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(1.52, currentLevel));
}

export function createStarterContracts(stage: number): ContractState[] {
  const s = Math.max(1, stage);
  return [
    { id: `c_kills_${Date.now()}_1`, type: 'kills', title: `Destroy ${15 + s * 2} Raiders`, target: 15 + s * 2, progress: 0, rewardScrapMult: 8, rewardCores: 2 },
    { id: `c_upg_${Date.now()}_2`, type: 'upgrades', title: 'Upgrade Convoy 8 Times', target: 8, progress: 0, rewardScrapMult: 9, rewardCores: 2 },
    { id: `c_nitro_${Date.now()}_3`, type: 'nitro', title: 'Ignite Nitro 2 Times', target: 2, progress: 0, rewardScrapMult: 11, rewardCores: 3 }
  ];
}

export function createReplacementContract(index: number, completedCount: number, stage: number): ContractState {
  const pool: ContractState['type'][] = ['kills', 'upgrades', 'nitro', 'stages', 'drones', 'bosses'];
  const type = pool[(completedCount + index) % pool.length];
  const scale = 1 + Math.floor(completedCount / 4);
  const id = `c_${type}_${Date.now()}_${Math.floor(Math.random() * 999)}`;

  switch (type) {
    case 'kills': {
      const target = 22 + scale * 10;
      return { id, type, title: `Destroy ${target} Raiders`, target, progress: 0, rewardScrapMult: 9, rewardCores: 2 + Math.floor(scale / 2) };
    }
    case 'upgrades': {
      const target = 10 + scale * 4;
      return { id, type, title: `Upgrade Convoy ${target} Times`, target, progress: 0, rewardScrapMult: 10, rewardCores: 2 + Math.floor(scale / 2) };
    }
    case 'nitro': {
      const target = 2 + Math.min(4, Math.floor(scale / 2));
      return { id, type, title: `Ignite Nitro ${target} Times`, target, progress: 0, rewardScrapMult: 12, rewardCores: 3 };
    }
    case 'stages': {
      const target = 3 + Math.min(5, Math.floor(scale / 2));
      return { id, type, title: `Clear ${target} Stages`, target, progress: 0, rewardScrapMult: 14, rewardCores: 3 + Math.floor(scale / 3) };
    }
    case 'drones': {
      return { id, type, title: 'Tap 2 Supply Drones', target: 2, progress: 0, rewardScrapMult: 14, rewardCores: 4 };
    }
    case 'bosses': {
      return { id, type, title: `Defeat Boss (Stage ${Math.ceil(stage / 10) * 10}+)`, target: 1, progress: 0, rewardScrapMult: 22, rewardCores: 5 };
    }
  }
}

export function createDefaultSave(): SaveState {
  return {
    version: 3,
    lastSavedAt: Date.now(),
    cinematicWatched: false,
    onboardingDone: false,
    campaignCompleted: false,

    stage: 1,
    highestStage: 1,
    farmingPreviousStage: false,
    scrap: 20,
    techCores: 2,
    blueprints: 0,
    totalBlueprintsEarned: 0,
    prestigeCount: 0,
    activeBiome: 'canyon',
    unlockedBiomes: ['canyon'],

    gameSpeed: 1,
    nitroFrenzyUntil: 0,
    hyperAmmoUntil: 0,
    equippedUltimates: ['salvo', 'emp', 'repair'],

    units: {
      rig: { unlocked: true, level: 1 },
      gatling: { unlocked: false, level: 0 },
      flamer: { unlocked: false, level: 0 },
      missile: { unlocked: false, level: 0 },
      flak: { unlocked: false, level: 0 },
      repair: { unlocked: false, level: 0 },
      mortar: { unlocked: false, level: 0 },
      tesla: { unlocked: false, level: 0 },
      shield: { unlocked: false, level: 0 },
      cryo: { unlocked: false, level: 0 },
      railgun: { unlocked: false, level: 0 },
      orbital: { unlocked: false, level: 0 }
    },
    chassisTier: 1,
    labLevels: {
      overclock: 0,
      alloy: 0,
      magnetics: 0,
      autobot: 0,
      crit: 0,
      offline_cap: 0,
      ram_spikes: 0,
      ult_cd: 0,
      boss_salvage: 0,
      synergy_amp: 0,
      shield_overcharge: 0,
      bp_mastery: 0
    },
    labQueue: [],
    perks: {
      offense_caliber: 0,
      offense_boss_bane: 0,
      offense_crit_surge: 0,
      offense_elemental: 0,
      fortress_reactive: 0,
      fortress_shield_core: 0,
      fortress_repair_nanites: 0,
      fortress_ult_mastery: 0,
      economy_salvage: 0,
      economy_headstart: 0,
      economy_core_vein: 0,
      economy_bp_surge: 0
    },

    discoveredEnemies: ['buggy'],
    activeContracts: createStarterContracts(1),
    contractsCompleted: 0,
    claimedAchievements: [],
    daily: {
      dayIndex: 0,
      lastClaimDate: '',
      claimedDays: []
    },
    removeAdsPurchased: false,

    stats: {
      totalKills: 0,
      bossesDefeated: 0,
      nitroUsed: 0,
      dronesTapped: 0,
      totalUpgrades: 0,
      playTimeSec: 0
    },

    settings: {
      theme: 'light',
      sfxVolume: 0.8,
      ambientVolume: 0.45,
      muted: false,
      screenShake: true,
      floatingNumbers: true,
      autoUpgradeEnabled: true
    }
  };
}

export function formatNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs < 1000) return Math.floor(n).toString();
  const units = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log10(abs) / 3));
  const scaled = n / Math.pow(1000, idx);
  return (scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2)) + units[idx];
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem.toString().padStart(2, '0')}s`;
  return `${rem}s`;
}
