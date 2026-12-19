export type ThemeMode = 'light' | 'dark';
export type TabId = 'convoy' | 'weapons' | 'lab' | 'codex';
export type BiomeId = 'canyon' | 'coastal' | 'volcanic' | 'orbital';

export type ConvoyUnitId =
  | 'rig'
  | 'gatling'
  | 'missile'
  | 'repair'
  | 'shield'
  | 'railgun';

export type EnemyTypeId =
  | 'buggy'
  | 'rammer'
  | 'artillery'
  | 'mech'
  | 'drone'
  | 'boss_juggernaut'
  | 'boss_leviathan'
  | 'boss_drill';

export type UltimateId = 'salvo' | 'emp' | 'repair';

export type LabTechId =
  | 'overclock'
  | 'alloy'
  | 'magnetics'
  | 'autobot'
  | 'crit'
  | 'offline_cap';

export type PrestigePerkId =
  | 'offense_caliber'
  | 'offense_boss_bane'
  | 'fortress_reactive'
  | 'fortress_shield_core'
  | 'economy_salvage'
  | 'economy_headstart';

export interface ConvoyUnitDef {
  id: ConvoyUnitId;
  name: string;
  role: string;
  unlockCost: number;
  baseCost: number;
  costGrowth: number;
  baseDps: number;
  baseArmor: number;
  baseShield: number;
  baseHeal: number;
  fireRate: number; // shots per sec
  synergyName: string;
  synergyDesc: string;
  codexLore: string;
}

export interface ChassisDef {
  tier: number;
  name: string;
  coreCost: number;
  dmgMult: number;
  armorMult: number;
  desc: string;
}

export interface LabTechDef {
  id: LabTechId;
  name: string;
  maxLevel: number;
  baseCoreCost: number;
  baseSeconds: number;
  effectPerLevel: string;
  desc: string;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  blueprintCost: number;
  scrapMult: number;
  coreBonus: number;
  skyTop: string;
  skyBottom: string;
  roadTint: string;
  desc: string;
}

export interface PrestigePerkDef {
  id: PrestigePerkId;
  branch: 'Offense' | 'Fortress' | 'Economy';
  name: string;
  maxLevel: number;
  baseCost: number;
  desc: string;
}

export interface EnemyDef {
  id: EnemyTypeId;
  name: string;
  isBoss: boolean;
  isAir: boolean;
  hpMult: number;
  dpsMult: number;
  speed: number;
  range: number;
  width: number;
  height: number;
  lore: string;
}

export interface ContractState {
  id: string;
  type: 'kills' | 'stages' | 'nitro' | 'drones' | 'upgrades' | 'bosses';
  title: string;
  target: number;
  progress: number;
  rewardScrapMult: number;
  rewardCores: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  target: number;
  metric: 'totalKills' | 'highestStage' | 'carsUnlocked' | 'bossesDefeated' | 'prestiges' | 'nitroUsed' | 'dronesTapped' | 'contractsDone';
  rewardCores: number;
  globalDmgBonus: number; // e.g. 0.05 = +5%
}

export interface LabQueueItem {
  techId: LabTechId;
  targetLevel: number;
  startedAt: number;
  durationSec: number;
  elapsedSec: number;
}

export interface DailyRewardState {
  dayIndex: number; // 0..6
  lastClaimDate: string; // YYYY-MM-DD
  claimedDays: number[];
}

export interface SettingsState {
  theme: ThemeMode;
  sfxVolume: number; // 0..1
  ambientVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  floatingNumbers: boolean;
  autoUpgradeEnabled: boolean;
}

export interface SaveState {
  version: number;
  lastSavedAt: number;
  cinematicWatched: boolean;
  onboardingDone: boolean;

  // Core Progression
  stage: number;
  highestStage: number;
  farmingPreviousStage: boolean;
  scrap: number;
  techCores: number;
  blueprints: number;
  totalBlueprintsEarned: number;
  prestigeCount: number;
  activeBiome: BiomeId;
  unlockedBiomes: BiomeId[];

  // Speed & Boosts
  gameSpeed: 1 | 2 | 3;
  nitroFrenzyUntil: number; // epoch ms (rewarded ad 10m buff)
  hyperAmmoUntil: number; // epoch ms (supply drone 30s buff)

  // Fleet & Permanent Meta
  units: Record<ConvoyUnitId, { unlocked: boolean; level: number }>;
  chassisTier: number; // 1..4
  labLevels: Record<LabTechId, number>;
  labQueue: LabQueueItem[];
  perks: Record<PrestigePerkId, number>;

  // Codex, Contracts, Achievements, Daily, IAP
  discoveredEnemies: EnemyTypeId[];
  activeContracts: ContractState[];
  contractsCompleted: number;
  claimedAchievements: string[];
  daily: DailyRewardState;
  removeAdsPurchased: boolean;

  // Lifetime Stats
  stats: {
    totalKills: number;
    bossesDefeated: number;
    nitroUsed: number;
    dronesTapped: number;
    totalUpgrades: number;
    playTimeSec: number;
  };

  settings: SettingsState;
}

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  scrapEarned: number;
  completedLabNames: string[];
}
