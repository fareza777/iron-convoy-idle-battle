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
  SaveState
} from '../types';

export const CONVOY_UNITS: ConvoyUnitDef[] = [
  {
    id: 'rig',
    name: 'Iron Flagship Rig',
    role: 'Vanguard Cab • Autocannon',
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
    codexLore:
      'Armored lead tractor pairing a heavy steel plow with a gyrostabilized roof autocannon. Upgrades evolve chassis plating across Tiers 1–3.'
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
    synergyDesc: '+35% Fire Rate during Nitro • Shreds Drones.',
    codexLore:
      'Dual six-barrel rotary vulcan trailer built to shred fast Raider Buggies and airborne Hover-Drones before they close distance.'
  },
  {
    id: 'missile',
    name: 'Homing Missile Pod',
    role: 'AoE Splash • Armor Break',
    unlockCost: 620,
    baseCost: 165,
    costGrowth: 1.155,
    baseDps: 66,
    baseArmor: 120,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.72,
    synergyName: 'Missile Barrage',
    synergyDesc: 'Pierces Mech armor • +30% Splash w/ Railgun.',
    codexLore:
      'Four-cell vertical missile rack firing arcing explosive salvos over frontline crawlers straight onto Heavy Mechs and Siege Bosses.'
  },
  {
    id: 'repair',
    name: 'Repair Drone Bay',
    role: 'Hull Repair • Fleet Haste',
    unlockCost: 3100,
    baseCost: 590,
    costGrowth: 1.155,
    baseDps: 42,
    baseArmor: 180,
    baseShield: 0,
    baseHeal: 24,
    fireRate: 1.4,
    synergyName: 'Drone Swarm',
    synergyDesc: 'Repairs Armor/sec • +20% Fire Rate to all cars.',
    codexLore:
      'Launches autonomous quad-rotor welding drones that seal hull breaches at highway speed while accelerating adjacent weapon loaders.'
  },
  {
    id: 'shield',
    name: 'Shield Generator',
    role: 'Hex Barrier • Boss Tank',
    unlockCost: 15500,
    baseCost: 2400,
    costGrowth: 1.155,
    baseDps: 105,
    baseArmor: 160,
    baseShield: 540,
    baseHeal: 0,
    fireRate: 0.9,
    synergyName: 'Shield Fortress',
    synergyDesc: 'Absorbs Boss volleys • +15% Railgun Crit.',
    codexLore:
      'Capacitor rings project an adaptive cyan hex-dome that absorbs lethal artillery shells and telegraphed boss siege strikes.'
  },
  {
    id: 'railgun',
    name: 'Railgun Laser Car',
    role: 'Boss Killer • Hyper Crit',
    unlockCost: 72000,
    baseCost: 9600,
    costGrowth: 1.155,
    baseDps: 490,
    baseArmor: 210,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.56,
    synergyName: 'Laser + Shield',
    synergyDesc: 'Ignores armor • Massive crits vs Bosses.',
    codexLore:
      'Twin electromagnetic rails accelerate hypersonic tungsten slugs cleanly through the thick reactive hulls of Colossal Chase Bosses.'
  }
];

export const UNIT_MAP: Record<ConvoyUnitId, ConvoyUnitDef> = Object.fromEntries(
  CONVOY_UNITS.map((u) => [u.id, u])
) as Record<ConvoyUnitId, ConvoyUnitDef>;

export const CHASSIS_EVOLUTIONS: ChassisDef[] = [
  {
    tier: 1,
    name: 'Mk.I Scout Hauler',
    coreCost: 0,
    dmgMult: 1.0,
    armorMult: 1.0,
    desc: 'Standard armored desert tractor.'
  },
  {
    tier: 2,
    name: 'Mk.II Canyon War-Rig',
    coreCost: 10,
    dmgMult: 1.45,
    armorMult: 1.65,
    desc: 'Hazard-plated frame with spiked plow.'
  },
  {
    tier: 3,
    name: 'Mk.III Dreadnought Cab',
    coreCost: 30,
    dmgMult: 2.25,
    armorMult: 2.6,
    desc: 'Heavy siege cab with overdrive manifolds.'
  },
  {
    tier: 4,
    name: 'Mk.IV Titan Leviathan',
    coreCost: 80,
    dmgMult: 3.6,
    armorMult: 4.2,
    desc: 'Apex turbine engine with kinetic prow.'
  }
];

export const LAB_TECHS: LabTechDef[] = [
  {
    id: 'overclock',
    name: 'Turret Overclock',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 35,
    effectPerLevel: '+10% Global Fire Rate',
    desc: 'Faster autoloaders across every convoy turret.'
  },
  {
    id: 'alloy',
    name: 'Composite Alloy',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 40,
    effectPerLevel: '+20% Convoy Armor & Shield',
    desc: 'Thickens hull plating against Boss volleys.'
  },
  {
    id: 'magnetics',
    name: 'Scrap Magnetics',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 35,
    effectPerLevel: '+18% Scrap Earnings',
    desc: 'Pulls extra currency from destroyed raiders.'
  },
  {
    id: 'autobot',
    name: 'Auto-Upgrade Bot',
    maxLevel: 5,
    baseCoreCost: 5,
    baseSeconds: 50,
    effectPerLevel: 'Auto-buys lowest car every (6 - Lv)s',
    desc: 'Hands-free upgrade bot while cruising.'
  },
  {
    id: 'crit',
    name: 'Optic Calibration',
    maxLevel: 12,
    baseCoreCost: 3,
    baseSeconds: 45,
    effectPerLevel: '+3% Crit Chance & +25% Crit DMG',
    desc: 'Targets structural weak points on elites & bosses.'
  },
  {
    id: 'offline_cap',
    name: 'Deep Haul Vaults',
    maxLevel: 8,
    baseCoreCost: 3,
    baseSeconds: 55,
    effectPerLevel: '+30m Offline Cap (12h max) & +8% Yield',
    desc: 'Stores larger Scrap reserves while away.'
  }
];

export const BIOMES: BiomeDef[] = [
  {
    id: 'canyon',
    name: 'Sunlit Canyon',
    blueprintCost: 0,
    scrapMult: 1.0,
    coreBonus: 0,
    skyTop: '#3BA3E8',
    skyBottom: '#FBD39A',
    roadTint: '#4A4E54',
    desc: 'Sun-baked mesas and armored desert bridges.'
  },
  {
    id: 'coastal',
    name: 'Coastal Causeway',
    blueprintCost: 10,
    scrapMult: 1.35,
    coreBonus: 1,
    skyTop: '#2498D6',
    skyBottom: '#BCEBF7',
    roadTint: '#525E69',
    desc: 'Ocean viaduct patrolled by high-yield drones.'
  },
  {
    id: 'volcanic',
    name: 'Volcanic Ridge',
    blueprintCost: 45,
    scrapMult: 1.85,
    coreBonus: 2,
    skyTop: '#7B2C1B',
    skyBottom: '#F59A42',
    roadTint: '#363338',
    desc: 'Scorched obsidian highway rich in Tech Cores.'
  },
  {
    id: 'orbital',
    name: 'Orbital Bridge',
    blueprintCost: 130,
    scrapMult: 2.6,
    coreBonus: 4,
    skyTop: '#16386B',
    skyBottom: '#9BD0F5',
    roadTint: '#3F4B5C',
    desc: 'Stratospheric alloy skyway for apex convoys.'
  }
];

export const PRESTIGE_PERKS: PrestigePerkDef[] = [
  {
    id: 'offense_caliber',
    branch: 'Offense',
    name: 'Heavy Ordnance',
    maxLevel: 10,
    baseCost: 4,
    desc: '+25% Global Weapon Damage / Lv'
  },
  {
    id: 'offense_boss_bane',
    branch: 'Offense',
    name: 'Siege Breaker',
    maxLevel: 8,
    baseCost: 6,
    desc: '+30% Bonus Boss Damage / Lv'
  },
  {
    id: 'fortress_reactive',
    branch: 'Fortress',
    name: 'Reactive Hull',
    maxLevel: 10,
    baseCost: 4,
    desc: '+28% Max Armor & +15% Repair / Lv'
  },
  {
    id: 'fortress_shield_core',
    branch: 'Fortress',
    name: 'Overdrive Dynamo',
    maxLevel: 8,
    baseCost: 5,
    desc: '+20% Nitro Charge & +1.5s Duration / Lv'
  },
  {
    id: 'economy_salvage',
    branch: 'Economy',
    name: 'Salvage Logistics',
    maxLevel: 10,
    baseCost: 4,
    desc: '+25% Scrap & +20% Air-Drop Bonus / Lv'
  },
  {
    id: 'economy_headstart',
    branch: 'Economy',
    name: 'Forward Deploy',
    maxLevel: 6,
    baseCost: 8,
    desc: '+1 Starting Stage & Bonus Scrap on Prestige'
  }
];

export const ENEMY_DEFS: Record<EnemyTypeId, EnemyDef> = {
  buggy: {
    id: 'buggy',
    name: 'Raider Buggy',
    isBoss: false,
    isAir: false,
    hpMult: 0.85,
    dpsMult: 0.9,
    speed: 148,
    range: 145,
    width: 68,
    height: 44,
    lore: 'Fast spiked desert scout frame with roof repeater. Chips armor in packs.'
  },
  rammer: {
    id: 'rammer',
    name: 'Armored Rammer',
    isBoss: false,
    isAir: false,
    hpMult: 1.55,
    dpsMult: 1.25,
    speed: 118,
    range: 44,
    width: 78,
    height: 48,
    lore: 'Tracked saw-blade crawler that rushes your prow for heavy melee damage.'
  },
  artillery: {
    id: 'artillery',
    name: 'Artillery Truck',
    isBoss: false,
    isAir: false,
    hpMult: 1.35,
    dpsMult: 1.45,
    speed: 80,
    range: 245,
    width: 86,
    height: 58,
    lore: 'Long-range six-wheel mortar platform lobbing heavy shells at trailing cars.'
  },
  mech: {
    id: 'mech',
    name: 'Heavy Mech Walker',
    isBoss: false,
    isAir: false,
    hpMult: 2.1,
    dpsMult: 1.5,
    speed: 70,
    range: 195,
    width: 78,
    height: 82,
    lore: 'Armored combat strider that resists 30% light bullet fire. Counter with Missiles or Railgun.'
  },
  drone: {
    id: 'drone',
    name: 'Attack Hover-Drone',
    isBoss: false,
    isAir: true,
    hpMult: 0.78,
    dpsMult: 1.05,
    speed: 158,
    range: 175,
    width: 66,
    height: 44,
    lore: 'Winged VTOL raider strafing overhead. Rapidly countered by Twin Gatling.'
  },
  boss_juggernaut: {
    id: 'boss_juggernaut',
    name: 'Sandcrawler Juggernaut',
    isBoss: true,
    isAir: false,
    hpMult: 10.2,
    dpsMult: 2.6,
    speed: 55,
    range: 155,
    width: 162,
    height: 112,
    lore: 'Colossal desert fortress. Interrupt its telegraphed Siege Cannon charge with EMP Pulse!'
  },
  boss_leviathan: {
    id: 'boss_leviathan',
    name: 'Dune Leviathan Carrier',
    isBoss: true,
    isAir: true,
    hpMult: 10.8,
    dpsMult: 2.8,
    speed: 62,
    range: 185,
    width: 172,
    height: 100,
    lore: 'Airborne quad-turbine gunship raining thermal salvos. Counter with Gatling, Shield & EMP!'
  },
  boss_drill: {
    id: 'boss_drill',
    name: 'Titan Siege Drill',
    isBoss: true,
    isAir: false,
    hpMult: 11.5,
    dpsMult: 3.0,
    speed: 58,
    range: 108,
    width: 168,
    height: 108,
    lore: 'Superheated rotary siege rig unleashing seismic plasma shockwaves unless stunned.'
  }
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach_kills_50', title: 'Highway Sweeper', desc: 'Destroy 50 raiders.', target: 50, metric: 'totalKills', rewardCores: 4, globalDmgBonus: 0.05 },
  { id: 'ach_kills_500', title: 'Iron Reaver', desc: 'Destroy 500 raiders.', target: 500, metric: 'totalKills', rewardCores: 12, globalDmgBonus: 0.1 },
  { id: 'ach_stage_10', title: 'Canyon Challenger', desc: 'Reach Stage 10 Boss.', target: 10, metric: 'highestStage', rewardCores: 5, globalDmgBonus: 0.06 },
  { id: 'ach_stage_25', title: 'Sector Veteran', desc: 'Reach Stage 25.', target: 25, metric: 'highestStage', rewardCores: 15, globalDmgBonus: 0.12 },
  { id: 'ach_boss_3', title: 'Colossus Hunter', desc: 'Defeat 3 Chase Bosses.', target: 3, metric: 'bossesDefeated', rewardCores: 10, globalDmgBonus: 0.1 },
  { id: 'ach_cars_4', title: 'Rolling Fortress', desc: 'Couple 4 war cars.', target: 4, metric: 'carsUnlocked', rewardCores: 8, globalDmgBonus: 0.08 },
  { id: 'ach_cars_6', title: 'Full Battle Train', desc: 'Unlock all 6 units.', target: 6, metric: 'carsUnlocked', rewardCores: 20, globalDmgBonus: 0.15 },
  { id: 'ach_nitro_10', title: 'Full Throttle', desc: 'Ignite Nitro 10 times.', target: 10, metric: 'nitroUsed', rewardCores: 6, globalDmgBonus: 0.05 },
  { id: 'ach_drones_5', title: 'Air-Drop Hunter', desc: 'Tap 5 Supply Drones.', target: 5, metric: 'dronesTapped', rewardCores: 6, globalDmgBonus: 0.05 },
  { id: 'ach_prestige_1', title: 'Sector Pioneer', desc: 'Complete 1 Prestige.', target: 1, metric: 'prestiges', rewardCores: 15, globalDmgBonus: 0.15 }
];

// Healthy, balanced 7-day rewards (meaningful boost without skipping early challenge!)
export const DAILY_REWARDS = [
  { day: 1, label: 'Day 1', scrapMult: 7, cores: 2, desc: '7x Scrap + 2 Cores' },
  { day: 2, label: 'Day 2', scrapMult: 11, cores: 3, desc: '11x Scrap + 3 Cores' },
  { day: 3, label: 'Day 3', scrapMult: 16, cores: 5, desc: '16x Scrap + 5 Cores' },
  { day: 4, label: 'Day 4', scrapMult: 22, cores: 6, desc: '22x Scrap + 6 Cores' },
  { day: 5, label: 'Day 5', scrapMult: 28, cores: 8, desc: '28x Scrap + 8 Cores' },
  { day: 6, label: 'Day 6', scrapMult: 36, cores: 11, desc: '36x Scrap + 11 Cores' },
  { day: 7, label: 'Day 7', scrapMult: 55, cores: 18, desc: '55x Scrap + 18 Cores' }
];

// ================= HEALTHY CHALLENGING ECONOMY MATH =================

export const MILESTONE_LEVELS = [10, 25, 50, 75, 100, 150, 200, 250, 300];

export function getMilestoneMultiplier(level: number): number {
  let mult = 1;
  if (level >= 10) mult *= 2.0;
  if (level >= 25) mult *= 2.25;
  if (level >= 50) mult *= 2.4;
  if (level >= 75) mult *= 2.5;
  if (level >= 100) mult *= 3.0;
  if (level >= 150) {
    const extra = Math.floor((level - 100) / 50);
    mult *= Math.pow(2.5, extra);
  }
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
  if (isEliteStageNum(stage)) return 4; // 1 Elite Mini-Boss + 3 Escorts!
  return 5 + Math.min(6, Math.floor(stage / 7));
}

export function getStageBaseEnemyHp(stage: number): number {
  // Healthy escalating curve: snappy Stage 1, real pressure by Stage 5 & 10, engaging through 100+
  return Math.round(36 * Math.pow(1.275, stage - 1) * (1 + 0.1 * Math.floor((stage - 1) / 10)));
}

export function getStageBaseEnemyDps(stage: number): number {
  // Meaningful Armor & Shield threat from early stages onward!
  return 6.2 * Math.pow(1.22, stage - 1);
}

export function getStageBaseScrap(stage: number): number {
  return Math.max(8, Math.round(11 * Math.pow(1.215, stage - 1)));
}

export function getPrestigeBlueprintsPreview(highestStage: number): number {
  if (highestStage < 20) return 0;
  return Math.max(5, Math.floor(6 * Math.pow((highestStage - 15) / 5, 1.42)));
}

export function getLabCost(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseCoreCost * Math.pow(1.48, currentLevel));
}

export function getLabDurationSec(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseSeconds * Math.pow(1.4, currentLevel));
}

export function getPerkCost(def: PrestigePerkDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(1.55, currentLevel));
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
    version: 2,
    lastSavedAt: Date.now(),
    cinematicWatched: false,
    onboardingDone: false,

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

    units: {
      rig: { unlocked: true, level: 1 },
      gatling: { unlocked: false, level: 0 },
      missile: { unlocked: false, level: 0 },
      repair: { unlocked: false, level: 0 },
      shield: { unlocked: false, level: 0 },
      railgun: { unlocked: false, level: 0 }
    },
    chassisTier: 1,
    labLevels: {
      overclock: 0,
      alloy: 0,
      magnetics: 0,
      autobot: 0,
      crit: 0,
      offline_cap: 0
    },
    labQueue: [],
    perks: {
      offense_caliber: 0,
      offense_boss_bane: 0,
      fortress_reactive: 0,
      fortress_shield_core: 0,
      economy_salvage: 0,
      economy_headstart: 0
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
  const units = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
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
