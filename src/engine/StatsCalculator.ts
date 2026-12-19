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
  elementalDmgMult: number;
  globalRofMult: number;
  ultPowerMult: number;
  ultCdMult: number;
  ramMult: number;
  maxArmor: number;
  maxShield: number;
  shieldRegenRate: number;
  healPerSec: number;
  critChance: number;
  critMult: number;
  scrapMult: number;
  coreMult: number;
  nitroChargeMult: number;
  nitroDurationSec: number;
  totalDps: number;
  activeSynergies: string[];
}

export function getUnitEffectiveDps(
  state: SaveState,
  id: ConvoyUnitId,
  globalMult: number,
  rofMult: number,
  elementalMult = 1
): number {
  const u = state.units[id];
  if (!u || !u.unlocked || u.level <= 0) return 0;
  const def = UNIT_MAP[id];
  const levelScale = 1 + (u.level - 1) * 0.14;
  const milestone = getMilestoneMultiplier(u.level);
  const isElem = id === 'flamer' || id === 'tesla' || id === 'cryo' || id === 'orbital';
  return def.baseDps * levelScale * milestone * globalMult * rofMult * (isElem ? elementalMult : 1);
}

export function computeConvoyStats(
  state: SaveState,
  nitroActive: boolean,
  overclockUltActive = false
): ComputedStats {
  const now = Date.now();
  const frenzyActive = state.nitroFrenzyUntil > now;
  const hyperAmmoActive = state.hyperAmmoUntil > now;

  const chassis = CHASSIS_EVOLUTIONS[Math.min(CHASSIS_EVOLUTIONS.length - 1, Math.max(0, state.chassisTier - 1))];
  const bpMult = 1 + state.blueprints * 0.12;
  const codexBonus = 1 + state.discoveredEnemies.length * 0.03;

  let achBonus = 1;
  for (const ach of ACHIEVEMENTS) {
    if (state.claimedAchievements.includes(ach.id)) achBonus += ach.globalDmgBonus;
  }
  const contractBonus = 1 + state.contractsCompleted * 0.02;

  // Prestige Perks (12 total!)
  const offensePerk = 1 + (state.perks.offense_caliber || 0) * 0.25;
  const bossDmgMult = 1 + (state.perks.offense_boss_bane || 0) * 0.30;
  const elementalDmgMult = 1 + (state.perks.offense_elemental || 0) * 0.30;
  const perkCritC = (state.perks.offense_crit_surge || 0) * 0.04;
  const perkCritD = (state.perks.offense_crit_surge || 0) * 0.35;

  const reactiveHull = 1 + (state.perks.fortress_reactive || 0) * 0.28;
  const repairPerk = 1 + (state.perks.fortress_reactive || 0) * 0.15;
  const nitroChargeMult = 1 + (state.perks.fortress_shield_core || 0) * 0.20;
  const nitroDurationSec = 15 + (state.perks.fortress_shield_core || 0) * 1.5;
  const nanitePct = (state.perks.fortress_repair_nanites || 0) * 0.02;
  const ultPowerMult = 1 + (state.perks.fortress_ult_mastery || 0) * 0.30;
  const perkUltCd = Math.max(0.5, 1 - (state.perks.fortress_ult_mastery || 0) * 0.05);

  const salvagePerk = 1 + (state.perks.economy_salvage || 0) * 0.25;
  const corePerk = 1 + (state.perks.economy_core_vein || 0) * 0.20;

  // Tech Lab Levels (12 total!)
  const unlockedCount = CONVOY_UNITS.filter((c) => state.units[c.id]?.unlocked).length;
  const labRof = 1 + (state.labLevels.overclock || 0) * 0.10;
  const labAlloy = 1 + (state.labLevels.alloy || 0) * 0.20;
  const labMagnet = 1 + (state.labLevels.magnetics || 0) * 0.18;
  const labCritChance = (state.labLevels.crit || 0) * 0.03;
  const labCritDmg = (state.labLevels.crit || 0) * 0.25;
  const ramMult = 1 + (state.labLevels.ram_spikes || 0) * 0.30;
  const labUltCd = Math.max(0.45, 1 - (state.labLevels.ult_cd || 0) * 0.04);
  const labCoreMult = 1 + (state.labLevels.boss_salvage || 0) * 0.15;
  const labSynergyAmp = 1 + (state.labLevels.synergy_amp || 0) * 0.08 * unlockedCount;
  const labShieldCap = 1 + (state.labLevels.shield_overcharge || 0) * 0.22;

  // Multi-Car Synergies (8 Synergies across 12 Cars!)
  const activeSynergies: string[] = [];
  let synergyRof = 1;
  let synergyDmg = 1;
  let synergyShield = 1;
  let synergyCrit = 0;

  if (state.units.repair?.unlocked) {
    synergyRof *= 1.20;
    activeSynergies.push('Drone Swarm (+20% ROF)');
  }
  if (state.units.gatling?.unlocked && (nitroActive || frenzyActive)) {
    synergyRof *= 1.35;
    activeSynergies.push('Gatling Overdrive (+35% ROF)');
  }
  if (state.units.flamer?.unlocked && state.units.cryo?.unlocked) {
    synergyDmg *= 1.25;
    activeSynergies.push('Thermal Shock (+25% DMG)');
  }
  if (state.units.flak?.unlocked) {
    activeSynergies.push('Sky Sweeper (2x Anti-Air)');
  }
  if (state.units.shield?.unlocked && state.units.railgun?.unlocked) {
    synergyShield *= 1.35;
    synergyCrit += 0.15;
    activeSynergies.push('Laser + Shield (+35% Shield, +15% Crit)');
  }
  if (state.units.missile?.unlocked && state.units.railgun?.unlocked) {
    activeSynergies.push('Missile Barrage (+30% Splash)');
  }
  if (state.units.orbital?.unlocked) {
    synergyDmg *= 1.30;
    activeSynergies.push('Orbital Supremacy (+30% Fleet DMG)');
  }

  const nitroRof = nitroActive ? 2.0 : 1.0;
  const frenzyRof = frenzyActive ? 1.5 : 1.0;
  const hyperRof = hyperAmmoActive ? 1.75 : 1.0;
  const ultOverclockRof = overclockUltActive ? 2.0 : 1.0;

  const globalDmgMult =
    chassis.dmgMult *
    bpMult *
    codexBonus *
    achBonus *
    contractBonus *
    offensePerk *
    labSynergyAmp *
    synergyDmg *
    (frenzyActive ? 1.35 : 1.0);

  const globalRofMult = labRof * synergyRof * nitroRof * frenzyRof * hyperRof * ultOverclockRof;

  let rawArmor = 0;
  let rawShield = 0;
  let rawHeal = 0;
  let totalDps = 0;

  for (const def of CONVOY_UNITS) {
    const u = state.units[def.id];
    if (!u || !u.unlocked || u.level <= 0) continue;
    const lvScale = 1 + (u.level - 1) * 0.14;
    const mile = getMilestoneMultiplier(u.level);
    rawArmor += def.baseArmor * lvScale * Math.pow(mile, 0.55);
    rawShield += def.baseShield * lvScale * Math.pow(mile, 0.65);
    rawHeal += def.baseHeal * lvScale * Math.pow(mile, 0.55);
    totalDps += getUnitEffectiveDps(state, def.id, globalDmgMult, globalRofMult, elementalDmgMult);
  }

  const biome = BIOMES.find((b) => b.id === state.activeBiome) || BIOMES[0];
  const maxArmor = Math.round(rawArmor * chassis.armorMult * labAlloy * reactiveHull);
  const maxShield = Math.round(rawShield * labAlloy * labShieldCap * synergyShield);
  const healPerSec = rawHeal * repairPerk + maxArmor * nanitePct;
  const critChance = Math.min(
    0.9,
    0.08 + labCritChance + perkCritC + synergyCrit + (hyperAmmoActive ? 0.45 : 0) + (overclockUltActive ? 0.35 : 0)
  );
  const critMult = 2.0 + labCritDmg + perkCritD;
  const scrapMult = biome.scrapMult * labMagnet * salvagePerk * bpMult;
  const coreMult = corePerk * labCoreMult;

  return {
    globalDmgMult,
    bossDmgMult,
    elementalDmgMult,
    globalRofMult,
    ultPowerMult,
    ultCdMult: Math.max(0.35, labUltCd * perkUltCd),
    ramMult,
    maxArmor,
    maxShield,
    shieldRegenRate: 0.14 * labShieldCap,
    healPerSec,
    critChance,
    critMult,
    scrapMult,
    coreMult,
    nitroChargeMult,
    nitroDurationSec,
    totalDps,
    activeSynergies
  };
}

export function getEstimatedStageScrap(state: SaveState, stats: ComputedStats): number {
  return Math.max(5, Math.round(getStageBaseScrap(state.stage) * stats.scrapMult));
}
