import {
  ACHIEVEMENTS,
  BIOMES,
  CHASSIS_EVOLUTIONS,
  CONVOY_UNITS,
  getMilestoneMultiplier,
  getStageBaseScrap,
  UNIT_MAP
} from '../config/gameData';
import type { ConvoyUnitId, SaveState } from '../types';

export interface ComputedStats {
  globalDmgMult: number;
  bossDmgMult: number;
  globalRofMult: number;
  maxArmor: number;
  maxShield: number;
  healPerSec: number;
  critChance: number;
  critMult: number;
  scrapMult: number;
  nitroChargeMult: number;
  nitroDurationSec: number;
  totalDps: number;
  activeSynergies: string[];
}

export function getUnitEffectiveDps(state: SaveState, id: ConvoyUnitId, globalMult: number, rofMult: number): number {
  const u = state.units[id];
  if (!u || !u.unlocked || u.level <= 0) return 0;
  const def = UNIT_MAP[id];
  const levelScale = 1 + (u.level - 1) * 0.14;
  const milestone = getMilestoneMultiplier(u.level);
  return def.baseDps * levelScale * milestone * globalMult * rofMult;
}

export function computeConvoyStats(state: SaveState, nitroActive: boolean): ComputedStats {
  const now = Date.now();
  const frenzyActive = state.nitroFrenzyUntil > now;
  const hyperAmmoActive = state.hyperAmmoUntil > now;

  // Chassis multiplier
  const chassis = CHASSIS_EVOLUTIONS[Math.min(CHASSIS_EVOLUTIONS.length - 1, Math.max(0, state.chassisTier - 1))];

  // Unspent Blueprints (+12% global dmg & scrap each)
  const bpMult = 1 + state.blueprints * 0.12;

  // Codex discovery bonus (+3% global dmg per discovered enemy/boss)
  const codexBonus = 1 + state.discoveredEnemies.length * 0.03;

  // Achievements global bonus
  let achBonus = 1;
  for (const ach of ACHIEVEMENTS) {
    if (state.claimedAchievements.includes(ach.id)) {
      achBonus += ach.globalDmgBonus;
    }
  }

  // Contracts completed permanent bonus (+2% per contract)
  const contractBonus = 1 + state.contractsCompleted * 0.02;

  // Prestige Perks
  const offensePerk = 1 + (state.perks.offense_caliber || 0) * 0.25;
  const bossDmgMult = 1 + (state.perks.offense_boss_bane || 0) * 0.30;
  const reactiveHull = 1 + (state.perks.fortress_reactive || 0) * 0.28;
  const repairPerk = 1 + (state.perks.fortress_reactive || 0) * 0.15;
  const nitroChargeMult = 1 + (state.perks.fortress_shield_core || 0) * 0.20;
  const nitroDurationSec = 15 + (state.perks.fortress_shield_core || 0) * 1.5;
  const salvagePerk = 1 + (state.perks.economy_salvage || 0) * 0.25;

  // Tech Lab Levels
  const labRof = 1 + (state.labLevels.overclock || 0) * 0.10;
  const labAlloy = 1 + (state.labLevels.alloy || 0) * 0.18;
  const labMagnet = 1 + (state.labLevels.magnetics || 0) * 0.18;
  const labCritChance = (state.labLevels.crit || 0) * 0.03;
  const labCritDmg = (state.labLevels.crit || 0) * 0.25;

  // Active Synergies!
  const activeSynergies: string[] = [];
  let synergyRof = 1;
  let synergyShield = 1;
  let synergyCrit = 0;

  if (state.units.repair.unlocked) {
    synergyRof *= 1.20;
    activeSynergies.push('Drone Swarm (+20% Fire Rate)');
  }
  if (state.units.gatling.unlocked && (nitroActive || frenzyActive)) {
    synergyRof *= 1.35;
    activeSynergies.push('Gatling Overdrive (+35% ROF)');
  }
  if (state.units.shield.unlocked && state.units.railgun.unlocked) {
    synergyShield *= 1.35;
    synergyCrit += 0.15;
    activeSynergies.push('Laser + Shield Fortress (+35% Shield, +15% Crit)');
  }
  if (state.units.missile.unlocked && state.units.railgun.unlocked) {
    activeSynergies.push('Missile Barrage (+30% Splash)');
  }

  // Buff multipliers
  const nitroRof = nitroActive ? 2.0 : 1.0;
  const frenzyRof = frenzyActive ? 1.5 : 1.0;
  const hyperRof = hyperAmmoActive ? 1.75 : 1.0;

  const globalDmgMult = chassis.dmgMult * bpMult * codexBonus * achBonus * contractBonus * offensePerk * (frenzyActive ? 1.35 : 1.0);
  const globalRofMult = labRof * synergyRof * nitroRof * frenzyRof * hyperRof;

  // Calculate Max Armor, Max Shield, Repair/s, and Total DPS across unlocked cars
  let rawArmor = 0;
  let rawShield = 0;
  let rawHeal = 0;
  let totalDps = 0;

  for (const def of CONVOY_UNITS) {
    const u = state.units[def.id];
    if (!u.unlocked || u.level <= 0) continue;
    const lvScale = 1 + (u.level - 1) * 0.14;
    const mile = getMilestoneMultiplier(u.level);
    rawArmor += def.baseArmor * lvScale * Math.pow(mile, 0.55);
    rawShield += def.baseShield * lvScale * Math.pow(mile, 0.65);
    rawHeal += def.baseHeal * lvScale * Math.pow(mile, 0.55);
    totalDps += def.baseDps * lvScale * mile * globalDmgMult * globalRofMult;
  }

  const biome = BIOMES.find((b) => b.id === state.activeBiome) || BIOMES[0];
  const maxArmor = Math.round(rawArmor * chassis.armorMult * labAlloy * reactiveHull);
  const maxShield = Math.round(rawShield * labAlloy * synergyShield);
  const healPerSec = rawHeal * repairPerk;
  const critChance = Math.min(0.85, 0.08 + labCritChance + synergyCrit + (hyperAmmoActive ? 0.45 : 0));
  const critMult = 2.0 + labCritDmg;
  const scrapMult = biome.scrapMult * labMagnet * salvagePerk * bpMult;

  return {
    globalDmgMult,
    bossDmgMult,
    globalRofMult,
    maxArmor,
    maxShield,
    healPerSec,
    critChance,
    critMult,
    scrapMult,
    nitroChargeMult,
    nitroDurationSec,
    totalDps,
    activeSynergies
  };
}

export function getEstimatedStageScrap(state: SaveState, stats: ComputedStats): number {
  return Math.max(5, Math.round(getStageBaseScrap(state.stage) * stats.scrapMult));
}
