import type {
  AchievementDef,
  BiomeDef,
  BiomeId,
  ChassisDef,
  ContractState,
  ConvoyUnitDef,
  ConvoyUnitId,
  EnemyDef,
  EnemyTypeId,
  LabTechDef,
  LabTechId,
  PrestigePerkDef,
  PrestigePerkId,
  SaveState
} from '../types';

export const CONVOY_UNITS: ConvoyUnitDef[] = [
  {
    id: 'rig',
    name: 'Iron Flagship Rig',
    role: 'Command Cab & Autocannon',
    unlockCost: 0,
    baseCost: 18,
    costGrowth: 1.145,
    baseDps: 14,
    baseArmor: 240,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 2.2,
    synergyName: 'Armored Vanguard',
    synergyDesc: 'Absorbs front-line impacts and deals 3x ramming damage during Nitro Overdrive.',
    codexLore:
      'Engineered for continental freight corridors under siege, the Iron Flagship Rig pairs a reinforced composite prow with a gyrostabilized roof autocannon. Every upgrade thickens its chassis armor and unlocks heavier visual frame tiers.'
  },
  {
    id: 'gatling',
    name: 'Twin Gatling Car',
    role: 'Rapid-Fire Anti-Swarm',
    unlockCost: 75,
    baseCost: 36,
    costGrowth: 1.145,
    baseDps: 26,
    baseArmor: 90,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 6.5,
    synergyName: 'Gatling Overdrive',
    synergyDesc: '+35% fire rate during Nitro Overdrive and shreds fast Raider Buggies & Drones.',
    codexLore:
      'A low-profile armored trailer housing dual six-barrel rotary vulcan assemblies. Sustained belt-fed volleys shred airborne drones and fast desert buggies before they can close distance.'
  },
  {
    id: 'missile',
    name: 'Homing Missile Pod',
    role: 'AoE Salvo Launcher',
    unlockCost: 520,
    baseCost: 135,
    costGrowth: 1.145,
    baseDps: 74,
    baseArmor: 110,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.72,
    synergyName: 'Missile Barrage',
    synergyDesc: 'Arcing micro-missiles deal splash damage; +30% splash radius when Railgun Car is coupled.',
    codexLore:
      'Equipped with a four-cell vertical launch rack and optical lock-on sensors, the Homing Missile Pod arcs high-explosive munitions over frontline rammers directly onto heavy artillery trucks and chase bosses.'
  },
  {
    id: 'repair',
    name: 'Repair Drone Bay',
    role: 'Field Maintenance & Buff',
    unlockCost: 2600,
    baseCost: 480,
    costGrowth: 1.145,
    baseDps: 45,
    baseArmor: 160,
    baseShield: 0,
    baseHeal: 22,
    fireRate: 1.4,
    synergyName: 'Drone Swarm',
    synergyDesc: 'Deploys welding drones that restore Convoy Armor per second and grant +20% fire rate to all cars.',
    codexLore:
      'Autonomous quad-rotor maintenance drones launch continuously from this utility carriage, sealing hull fractures at highway speed while optimizing turret loaders across adjacent cars.'
  },
  {
    id: 'shield',
    name: 'Shield Generator',
    role: 'Energy Barrier & Pulse',
    unlockCost: 12500,
    baseCost: 1950,
    costGrowth: 1.145,
    baseDps: 110,
    baseArmor: 140,
    baseShield: 460,
    baseHeal: 0,
    fireRate: 0.9,
    synergyName: 'Shield Fortress',
    synergyDesc: 'Projects an adaptive cyan hex-barrier absorbing burst damage and boosting Railgun crit chance by +15%.',
    codexLore:
      'High-capacity capacitor rings convert axle kinetic recovery into a shimmering hexagonal energy dome. Incoming mortar shells and boss strikes disperse harmlessly until capacitor charge depletes.'
  },
  {
    id: 'railgun',
    name: 'Railgun Laser Car',
    role: 'Heavy Armor Piercer',
    unlockCost: 58000,
    baseCost: 7800,
    costGrowth: 1.145,
    baseDps: 520,
    baseArmor: 190,
    baseShield: 0,
    baseHeal: 0,
    fireRate: 0.58,
    synergyName: 'Laser + Shield Fortress',
    synergyDesc: 'Hyper-velocity electromagnetic slugs pierce armor for guaranteed heavy critical hits against Bosses.',
    codexLore:
      'The pinnacle of highway firepower. Twin parallel conductor rails accelerate tungsten darts to hypersonic velocity, punching cleanly through the thick reactive hulls of colossal chase bosses.'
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
    desc: 'Standard desert armored freight cab rated for canyon highway patrols.'
  },
  {
    tier: 2,
    name: 'Mk.II Canyon War-Rig',
    coreCost: 8,
    dmgMult: 1.45,
    armorMult: 1.6,
    desc: 'Reinforced hazard-plated tractor with twin exhaust stacks and ram plow.'
  },
  {
    tier: 3,
    name: 'Mk.III Dreadnought Cab',
    coreCost: 26,
    dmgMult: 2.25,
    armorMult: 2.5,
    desc: 'Heavy siege chassis outfitted with reactive armor skirts and overdrive manifolds.'
  },
  {
    tier: 4,
    name: 'Mk.IV Titan Leviathan',
    coreCost: 70,
    dmgMult: 3.6,
    armorMult: 4.0,
    desc: 'Apex armored command engine with dual turbine cores and reinforced kinetic prow.'
  }
];

export const LAB_TECHS: LabTechDef[] = [
  {
    id: 'overclock',
    name: 'Turret Overclock',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 30,
    effectPerLevel: '+10% Global Fire Rate',
    desc: 'Calibrates autoloader timing across every coupled convoy turret for faster target elimination.'
  },
  {
    id: 'alloy',
    name: 'Composite Alloy',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 35,
    effectPerLevel: '+18% Convoy Armor & Shield',
    desc: 'Laminates high-tensile titanium plates across the entire convoy to endure colossal boss volleys.'
  },
  {
    id: 'magnetics',
    name: 'Scrap Magnetics',
    maxLevel: 15,
    baseCoreCost: 2,
    baseSeconds: 30,
    effectPerLevel: '+18% Scrap Earnings',
    desc: 'Deploys high-flux salvage collectors that pull extra metal currency from shattered raiders.'
  },
  {
    id: 'autobot',
    name: 'Auto-Upgrade Bot',
    maxLevel: 5,
    baseCoreCost: 4,
    baseSeconds: 45,
    effectPerLevel: 'Auto-upgrades lowest car every (6 - Lv)s',
    desc: 'Activates an onboard engineering subroutine that automatically invests excess Scrap while you cruise.'
  },
  {
    id: 'crit',
    name: 'Optic Calibration',
    maxLevel: 12,
    baseCoreCost: 3,
    baseSeconds: 40,
    effectPerLevel: '+3% Crit Chance & +25% Crit Damage',
    desc: 'Upgrades ballistic rangefinders to lock onto structural weak points on armored raiders and bosses.'
  },
  {
    id: 'offline_cap',
    name: 'Deep Haul Vaults',
    maxLevel: 8,
    baseCoreCost: 3,
    baseSeconds: 50,
    effectPerLevel: '+30m Offline Cap (up to 12h) & +8% Offline Rate',
    desc: 'Expands cargo telemetry storage so your convoy accumulates larger Scrap reserves while you are away.'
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
    desc: 'Arid sandstone cliffs and red-rock bridges bathed in high desert sunlight. Ideal proving ground for a growing armored convoy.'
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
    desc: 'Elevated concrete viaduct spanning turquoise waters. Raider drones patrol the open sea breeze with rich salvage yields.'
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
    desc: 'Scorched obsidian highways winding past glowing magma vents. High-heat raiders carry dense Tech Core plating.'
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
    desc: 'Stratospheric titanium skyway suspended above a sunlit cloud sea. Reserved for elite battle convoys pursuing apex blueprints.'
  }
];

export const PRESTIGE_PERKS: PrestigePerkDef[] = [
  {
    id: 'offense_caliber',
    branch: 'Offense',
    name: 'Heavy Ordnance',
    maxLevel: 10,
    baseCost: 4,
    desc: '+25% Global Weapon Damage per level across all highway sectors.'
  },
  {
    id: 'offense_boss_bane',
    branch: 'Offense',
    name: 'Siege Breaker',
    maxLevel: 8,
    baseCost: 6,
    desc: '+30% Bonus Damage against Colossal Chase Bosses per level.'
  },
  {
    id: 'fortress_reactive',
    branch: 'Fortress',
    name: 'Reactive Hull',
    maxLevel: 10,
    baseCost: 4,
    desc: '+28% Max Convoy Armor and +15% Repair Drone efficiency per level.'
  },
  {
    id: 'fortress_shield_core',
    branch: 'Fortress',
    name: 'Overdrive Dynamo',
    maxLevel: 8,
    baseCost: 5,
    desc: '+20% faster Nitro Overdrive charge and +1.5s Nitro duration per level.'
  },
  {
    id: 'economy_salvage',
    branch: 'Economy',
    name: 'Salvage Logistics',
    maxLevel: 10,
    baseCost: 4,
    desc: '+25% Scrap drops and +20% Supply Air-Drop bonus per level.'
  },
  {
    id: 'economy_headstart',
    branch: 'Economy',
    name: 'Forward Deployment',
    maxLevel: 6,
    baseCost: 8,
    desc: 'Start each New Sector expedition with bonus starting Scrap and +1 starting stage per level.'
  }
];

export const ENEMY_DEFS: Record<EnemyTypeId, EnemyDef> = {
  buggy: {
    id: 'buggy',
    name: 'Raider Buggy',
    isBoss: false,
    isAir: false,
    hpMult: 0.82,
    dpsMult: 0.85,
    speed: 145,
    range: 140,
    width: 68,
    height: 44,
    lore: 'Lightweight autonomous desert scout frame fitted with spiked bumpers and a roof-mounted rapid repeater. Fast in packs but vulnerable to Gatling fire.'
  },
  rammer: {
    id: 'rammer',
    name: 'Armored Rammer',
    isBoss: false,
    isAir: false,
    hpMult: 1.45,
    dpsMult: 1.15,
    speed: 112,
    range: 46,
    width: 78,
    height: 48,
    lore: 'Low-slung tracked assault crawler engineered to close directly into the flagship bumper with a high-torque circular saw ram.'
  },
  artillery: {
    id: 'artillery',
    name: 'Artillery Truck',
    isBoss: false,
    isAir: false,
    hpMult: 1.25,
    dpsMult: 1.35,
    speed: 78,
    range: 245,
    width: 86,
    height: 58,
    lore: 'Six-wheel heavy mortar platform that holds formation at long range, lobbing high-arc explosive shells toward trailing convoy cars.'
  },
  mech: {
    id: 'mech',
    name: 'Heavy Mech Walker',
    isBoss: false,
    isAir: false,
    hpMult: 1.9,
    dpsMult: 1.45,
    speed: 68,
    range: 195,
    width: 78,
    height: 82,
    lore: 'Bipedal industrial combat strider with twin shoulder autocannons and heavy front plating. Railgun piercing shots neutralize it swiftly.'
  },
  drone: {
    id: 'drone',
    name: 'Attack Hover-Drone',
    isBoss: false,
    isAir: true,
    hpMult: 0.72,
    dpsMult: 0.95,
    speed: 155,
    range: 175,
    width: 64,
    height: 42,
    lore: 'Agile winged VTOL interceptor sweeping above the canyon highway to strafe turret roofs. Easily tracked by Twin Gatling and Homing Missiles.'
  },
  boss_juggernaut: {
    id: 'boss_juggernaut',
    name: 'Sandcrawler Juggernaut',
    isBoss: true,
    isAir: false,
    hpMult: 9.2,
    dpsMult: 2.5,
    speed: 55,
    range: 155,
    width: 158,
    height: 110,
    lore: 'Colossal tracked desert dreadnought towering over the highway. Unleashes staggered twin siege cannon volleys that test your Shield Generator and EMP timing.'
  },
  boss_leviathan: {
    id: 'boss_leviathan',
    name: 'Dune Leviathan Carrier',
    isBoss: true,
    isAir: true,
    hpMult: 9.8,
    dpsMult: 2.7,
    speed: 60,
    range: 185,
    width: 168,
    height: 98,
    lore: 'Airborne fortress gunship kept aloft by four armored turbines. Hovering high above the road, it rains thermal beams while deploying escort drones.'
  },
  boss_drill: {
    id: 'boss_drill',
    name: 'Titan Siege Drill',
    isBoss: true,
    isAir: false,
    hpMult: 10.6,
    dpsMult: 2.9,
    speed: 58,
    range: 105,
    width: 164,
    height: 106,
    lore: 'A rolling metallurgical behemoth built around a superheated rotary boring cone. Triggers seismic plasma shockwaves unless stunned with EMP Pulse.'
  }
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_kills_50',
    title: 'Highway Sweeper',
    desc: 'Destroy 50 rogue mechanical raiders.',
    target: 50,
    metric: 'totalKills',
    rewardCores: 4,
    globalDmgBonus: 0.05
  },
  {
    id: 'ach_kills_500',
    title: 'Iron Reaver',
    desc: 'Destroy 500 rogue mechanical raiders.',
    target: 500,
    metric: 'totalKills',
    rewardCores: 12,
    globalDmgBonus: 0.1
  },
  {
    id: 'ach_stage_10',
    title: 'Canyon Challenger',
    desc: 'Reach Stage 10 and face your first Colossal Chase Boss.',
    target: 10,
    metric: 'highestStage',
    rewardCores: 5,
    globalDmgBonus: 0.06
  },
  {
    id: 'ach_stage_25',
    title: 'Sector Veteran',
    desc: 'Reach Stage 25 on the armored highway.',
    target: 25,
    metric: 'highestStage',
    rewardCores: 15,
    globalDmgBonus: 0.12
  },
  {
    id: 'ach_boss_3',
    title: 'Colossus Hunter',
    desc: 'Defeat 3 Colossal Chase Bosses.',
    target: 3,
    metric: 'bossesDefeated',
    rewardCores: 10,
    globalDmgBonus: 0.1
  },
  {
    id: 'ach_cars_4',
    title: 'Rolling Fortress',
    desc: 'Couple 4 modular war cars onto your convoy.',
    target: 4,
    metric: 'carsUnlocked',
    rewardCores: 8,
    globalDmgBonus: 0.08
  },
  {
    id: 'ach_cars_6',
    title: 'Full Battle Train',
    desc: 'Unlock and couple all 6 convoy units.',
    target: 6,
    metric: 'carsUnlocked',
    rewardCores: 20,
    globalDmgBonus: 0.15
  },
  {
    id: 'ach_nitro_10',
    title: 'Full Throttle',
    desc: 'Ignite Nitro Overdrive 10 times.',
    target: 10,
    metric: 'nitroUsed',
    rewardCores: 6,
    globalDmgBonus: 0.05
  },
  {
    id: 'ach_drones_5',
    title: 'Air-Drop Opportunist',
    desc: 'Tap 5 Supply Air-Drop Drones overhead.',
    target: 5,
    metric: 'dronesTapped',
    rewardCores: 6,
    globalDmgBonus: 0.05
  },
  {
    id: 'ach_prestige_1',
    title: 'New Sector Pioneer',
    desc: 'Complete your first Expedition Prestige.',
    target: 1,
    metric: 'prestiges',
    rewardCores: 15,
    globalDmgBonus: 0.15
  }
];

export const DAILY_REWARDS = [
  { day: 1, label: 'Day 1', scrapMult: 25, cores: 3, desc: 'Starter Salvage + 3 Cores' },
  { day: 2, label: 'Day 2', scrapMult: 40, cores: 5, desc: 'Convoy Ration + 5 Cores' },
  { day: 3, label: 'Day 3', scrapMult: 60, cores: 8, desc: 'Heavy Alloy + 8 Cores' },
  { day: 4, label: 'Day 4', scrapMult: 85, cores: 10, desc: 'Ordnance Cache + 10 Cores' },
  { day: 5, label: 'Day 5', scrapMult: 110, cores: 14, desc: 'Tech Surge + 14 Cores' },
  { day: 6, label: 'Day 6', scrapMult: 150, cores: 18, desc: 'Fleet Reserve + 18 Cores' },
  { day: 7, label: 'Day 7', scrapMult: 250, cores: 30, desc: 'Apex Command Crate + 30 Cores' }
];

// ================= ECONOMY MATH FUNCTIONS =================

export const MILESTONE_LEVELS = [10, 25, 50, 75, 100, 150, 200, 250, 300];

export function getMilestoneMultiplier(level: number): number {
  let mult = 1;
  if (level >= 10) mult *= 2.0;
  if (level >= 25) mult *= 2.5;
  if (level >= 50) mult *= 2.5;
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
      const label = m === 10 ? '2x' : m === 100 ? '3x' : '2.5x';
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

export function getStageEnemyCount(stage: number): number {
  if (stage % 10 === 0) return 1; // Boss stage!
  return 5 + Math.min(5, Math.floor(stage / 8));
}

export function getStageBaseEnemyHp(stage: number): number {
  return Math.round(30 * Math.pow(1.255, stage - 1) * (1 + 0.08 * Math.floor((stage - 1) / 10)));
}

export function getStageBaseEnemyDps(stage: number): number {
  return 4.0 * Math.pow(1.195, stage - 1);
}

export function getStageBaseScrap(stage: number): number {
  return Math.max(8, Math.round(12 * Math.pow(1.21, stage - 1)));
}

export function getPrestigeBlueprintsPreview(highestStage: number): number {
  if (highestStage < 20) return 0;
  return Math.max(5, Math.floor(6 * Math.pow((highestStage - 15) / 5, 1.42)));
}

export function getLabCost(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseCoreCost * Math.pow(1.45, currentLevel));
}

export function getLabDurationSec(def: LabTechDef, currentLevel: number): number {
  return Math.round(def.baseSeconds * Math.pow(1.38, currentLevel));
}

export function getPerkCost(def: PrestigePerkDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(1.55, currentLevel));
}

export function createStarterContracts(stage: number): ContractState[] {
  const s = Math.max(1, stage);
  return [
    {
      id: `c_kills_${Date.now()}_1`,
      type: 'kills',
      title: `Eliminate ${15 + s * 2} Raiders`,
      target: 15 + s * 2,
      progress: 0,
      rewardScrapMult: 14,
      rewardCores: 2
    },
    {
      id: `c_upg_${Date.now()}_2`,
      type: 'upgrades',
      title: 'Perform 10 Convoy Upgrades',
      target: 10,
      progress: 0,
      rewardScrapMult: 16,
      rewardCores: 2
    },
    {
      id: `c_nitro_${Date.now()}_3`,
      type: 'nitro',
      title: 'Trigger Nitro Overdrive 2 Times',
      target: 2,
      progress: 0,
      rewardScrapMult: 20,
      rewardCores: 3
    }
  ];
}

export function createReplacementContract(index: number, completedCount: number, stage: number): ContractState {
  const pool: ContractState['type'][] = ['kills', 'upgrades', 'nitro', 'stages', 'drones', 'bosses'];
  const type = pool[(completedCount + index) % pool.length];
  const scale = 1 + Math.floor(completedCount / 4);
  const id = `c_${type}_${Date.now()}_${Math.floor(Math.random() * 999)}`;

  switch (type) {
    case 'kills': {
      const target = 20 + scale * 10;
      return { id, type, title: `Destroy ${target} Raiders`, target, progress: 0, rewardScrapMult: 18, rewardCores: 2 + Math.floor(scale / 2) };
    }
    case 'upgrades': {
      const target = 12 + scale * 4;
      return { id, type, title: `Upgrade Convoy ${target} Times`, target, progress: 0, rewardScrapMult: 20, rewardCores: 2 + Math.floor(scale / 2) };
    }
    case 'nitro': {
      const target = 2 + Math.min(4, Math.floor(scale / 2));
      return { id, type, title: `Activate Nitro ${target} Times`, target, progress: 0, rewardScrapMult: 22, rewardCores: 3 };
    }
    case 'stages': {
      const target = 3 + Math.min(5, Math.floor(scale / 2));
      return { id, type, title: `Clear ${target} Highway Stages`, target, progress: 0, rewardScrapMult: 25, rewardCores: 3 + Math.floor(scale / 3) };
    }
    case 'drones': {
      const target = 2;
      return { id, type, title: 'Intercept 2 Supply Air-Drops', target, progress: 0, rewardScrapMult: 28, rewardCores: 4 };
    }
    case 'bosses': {
      const target = 1;
      return { id, type, title: `Defeat a Chase Boss (Stage ${Math.ceil(stage / 10) * 10}+)`, target, progress: 0, rewardScrapMult: 40, rewardCores: 5 };
    }
  }
}

export function createDefaultSave(): SaveState {
  return {
    version: 1,
    lastSavedAt: Date.now(),
    onboardingDone: false,

    stage: 1,
    highestStage: 1,
    scrap: 25,
    techCores: 3,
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
      sfxVolume: 0.75,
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
