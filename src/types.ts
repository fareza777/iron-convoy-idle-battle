export type ThemeMode = 'light' | 'dark';
export type TabId = 'convoy' | 'weapons' | 'lab' | 'codex';
export type BiomeId =
  | 'canyon'
  | 'coastal'
  | 'dustbowl'
  | 'volcanic'
  | 'tundra'
  | 'neon'
  | 'orbital'
  | 'stratosphere';

export type ConvoyUnitId =
  | 'rig'
  | 'gatling'
  | 'flamer'
  | 'missile'
  | 'flak'
  | 'repair'
  | 'mortar'
  | 'tesla'
  | 'shield'
  | 'cryo'
  | 'railgun'
  | 'orbital';

export type EnemyTypeId =
  | 'buggy'
  | 'trike'
  | 'rammer'
  | 'drone'
  | 'artillery'
  | 'apc'
  | 'mech'
  | 'jammer'
  | 'tank'
  | 'gunship'
  | 'boss_juggernaut'
  | 'boss_leviathan'
  | 'boss_drill'
  | 'boss_train'
  | 'boss_behemoth'
  | 'boss_omega';

export type UltimateId = 'salvo' | 'emp' | 'repair' | 'orbital_strike' | 'overclock' | 'cryo_nova';

export type LabTechId =
  | 'overclock'
  | 'alloy'
  | 'magnetics'
  | 'autobot'
  | 'crit'
  | 'offline_cap'
  | 'ram_spikes'
  | 'ult_cd'
  | 'boss_salvage'
  | 'synergy_amp'
  | 'shield_overcharge'
  | 'bp_mastery';

export type PrestigePerkId =
  | 'offense_caliber'
  | 'offense_boss_bane'
  | 'offense_crit_surge'
  | 'offense_elemental'
  | 'fortress_reactive'
  | 'fortress_shield_core'
  | 'fortress_repair_nanites'
  | 'fortress_ult_mastery'
  | 'economy_salvage'
  | 'economy_headstart'
  | 'economy_core_vein'
  | 'economy_bp_surge';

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
  fireRate: number;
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
  weather: 'dust' | 'spray' | 'ash' | 'snow' | 'sparks' | 'stars';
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

export interface UltimateDef {
  id: UltimateId;
  name: string;
  shortLabel: string;
  icon: string;
  cooldownSec: number;
  unlockStage: number;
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
  globalDmgBonus: number;
}

export interface LabQueueItem {
  techId: LabTechId;
  targetLevel: number;
  startedAt: number;
  durationSec: number;
  elapsedSec: number;
}

export interface DailyRewardState {
  dayIndex: number; // 0..13 (14-day extended cycle!)
  lastClaimDate: string;
  claimedDays: number[];
}

export interface SettingsState {
  theme: ThemeMode;
  sfxVolume: number;
  ambientVolume: number;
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
  campaignCompleted: boolean; // Stage 100 Omega Citadel defeated!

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

  gameSpeed: 1 | 2 | 3;
  nitroFrenzyUntil: number;
  hyperAmmoUntil: number;
  equippedUltimates: [UltimateId, UltimateId, UltimateId];

  units: Record<ConvoyUnitId, { unlocked: boolean; level: number }>;
  chassisTier: number; // 1..8
  labLevels: Record<LabTechId, number>;
  labQueue: LabQueueItem[];
  perks: Record<PrestigePerkId, number>;

  discoveredEnemies: EnemyTypeId[];
  activeContracts: ContractState[];
  contractsCompleted: number;
  claimedAchievements: string[];
  daily: DailyRewardState;
  removeAdsPurchased: boolean;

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
  capSec: number;
  scrapEarned: number;
  completedLabNames: string[];
}
