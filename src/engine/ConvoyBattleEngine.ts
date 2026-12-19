import {
  BIOMES,
  CONVOY_UNITS,
  ENEMY_DEFS,
  getStageBaseEnemyDps,
  getStageBaseEnemyHp,
  getStageBaseScrap,
  getStageEnemyCount,
  getVisualTier,
  isBossStageNum,
  isEliteStageNum,
  ULTIMATE_MAP,
  UNIT_MAP
} from '../config/gameData';
import { audio } from '../systems/audio';
import { sprites, type SpriteKey } from '../systems/sprites';
import type { ConvoyUnitId, EnemyTypeId, SaveState, UltimateId } from '../types';
import { computeConvoyStats, getUnitEffectiveDps, type ComputedStats } from './StatsCalculator';

interface EnemyEntity {
  active: boolean;
  type: EnemyTypeId;
  isElite: boolean;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  hp: number;
  maxHp: number;
  dps: number;
  fireCd: number;
  hitFlash: number;
  hitFlashCd: number;
  hitSquash: number;
  stunTimer: number;
  slowTimer: number; // Cryo slow (-40% speed & fire rate!)
  burnTimer: number; // Flamer burn DoT!
  burnDps: number;
  knockbackX: number;
  fromRear: boolean;
  animPhase: number;
  wheelAngle: number;
  width: number;
  height: number;
  isBoss: boolean;
  isAir: boolean;
  siegeChargeCd: number;
  siegeTelegraph: number;
}

interface Projectile {
  active: boolean;
  fromEnemy: boolean;
  kind: 'bullet' | 'gatling' | 'flame' | 'missile' | 'flak' | 'mortar' | 'rail' | 'cryo' | 'enemy_shell' | 'enemy_laser' | 'boss_siege';
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  isCrit: boolean;
  splashRadius: number;
  life: number;
  targetRef: EnemyEntity | null;
  color: string;
}

interface Particle {
  active: boolean;
  kind: 'dust' | 'spark' | 'smoke' | 'debris' | 'explosion' | 'shockring' | 'beam' | 'lightning' | 'skybeam' | 'casing' | 'flakcloud';
  x: number;
  y: number;
  vx: number;
  vy: number;
  x2: number;
  y2: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vrot: number;
}

interface WeatherMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface ScrapOrb {
  active: boolean;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  t: number;
  amount: number;
}

interface SupplyDroneEntity {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  bob: number;
}

interface ConvoyCarRenderSlot {
  id: ConvoyUnitId;
  x: number;
  y: number;
  width: number;
  height: number;
  turretAngle: number;
  recoil: number;
  muzzleTimer: number;
  fireTimer: number;
  dropTween: number;
  pitchSpring: number;
}

export interface BattleHudSnapshot {
  stage: number;
  highestStage: number;
  farmingPreviousStage: boolean;
  isBossStage: boolean;
  isEliteStage: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossTimerSec: number;
  bossTelegraphing: boolean;
  waveKilled: number;
  waveTotal: number;
  armor: number;
  maxArmor: number;
  shield: number;
  maxShield: number;
  nitroCharge: number;
  nitroActive: boolean;
  nitroRemainSec: number;
  overclockUltRemainSec: number;
  ultCooldowns: Record<UltimateId, number>;
  totalDps: number;
  bossWarningSec: number;
  supplyDroneActive: boolean;
  hyperAmmoRemainSec: number;
  nitroFrenzyRemainSec: number;
}

export interface EngineCallbacks {
  onScrapEarned: (amount: number) => void;
  onCoresEarned: (amount: number) => void;
  onEnemyKilled: (type: EnemyTypeId, isBoss: boolean) => void;
  onStageCleared: (clearedStage: number, wasBoss: boolean) => void;
  onBossFailed: (bossStage: number) => void;
  onSupplyClaimed: (kind: 'scrap' | 'hyper', scrapAmount: number) => void;
  onNitroActivated: () => void;
  onCampaignVictory: () => void;
  onToast: (msg: string, tone?: 'info' | 'gold' | 'danger') => void;
}

const MAX_ENEMIES = 18;
const MAX_PROJECTILES = 220;
const MAX_PARTICLES = 340;
const MAX_TEXTS = 68;
const MAX_ORBS = 52;

export class ConvoyBattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: SaveState;
  private cb: EngineCallbacks;

  private width = 390;
  private height = 420;
  private roadY = 330;

  private scrollSky = 0;
  private scrollMesas = 0;
  private scrollRoad = 0;
  private wheelPhase = 0;
  private animTime = 0;
  private milepostX = 420;

  private stats: ComputedStats;
  private armor = 260;
  private shield = 0;
  private shieldRegenDelay = 0;
  private shieldHitPulse = 0;
  private invulnTimer = 0;

  private nitroCharge = 35;
  private nitroTimer = 0;
  private overclockUltTimer = 0;
  private ultCooldowns: Record<UltimateId, number> = {
    salvo: 0,
    emp: 0,
    repair: 0,
    orbital_strike: 0,
    overclock: 0,
    cryo_nova: 0
  };

  private waveTotal = 5;
  private waveSpawned = 0;
  private waveKilled = 0;
  private spawnTimer = 0.6;
  private bossTimer = 45;
  private bossWarningTimer = 0;
  private activeBoss: EnemyEntity | null = null;
  private stageClearDelay = 0;

  private shakeMag = 0;
  private camZoom = 1.0;
  private screenFlash = 0;
  private empWaveRadius = 0;
  private empWaveAlpha = 0;
  private empWaveColor = '#22D3EE';

  private supplyDrone: SupplyDroneEntity = { active: false, x: 0, y: 0, vx: 0, bob: 0 };
  private supplyCooldown = 28;

  private carSlots: ConvoyCarRenderSlot[] = [];
  private repairDronePhase = 0;

  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private weather: WeatherMote[] = [];
  private texts: FloatingText[] = [];
  private orbs: ScrapOrb[] = [];

  private rafId = 0;
  private lastFrameMs = 0;
  private paused = false;
  private combatPaused = false;

  constructor(canvas: HTMLCanvasElement, state: SaveState, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D context unavailable');
    this.ctx = context;
    this.state = state;
    this.cb = callbacks;

    this.initPools();
    this.stats = computeConvoyStats(this.state, false, false);
    this.armor = this.stats.maxArmor;
    this.shield = this.stats.maxShield;
    this.rebuildConvoySlots();
    this.startStage(this.state.stage);
    this.resize();
    this.bindInput();
  }

  private initPools(): void {
    for (let i = 0; i < MAX_ENEMIES; i++) {
      this.enemies.push({
        active: false,
        type: 'buggy',
        isElite: false,
        x: 0,
        y: 0,
        baseY: 0,
        vx: 0,
        hp: 0,
        maxHp: 1,
        dps: 1,
        fireCd: 1,
        hitFlash: 0,
        hitFlashCd: 0,
        hitSquash: 0,
        stunTimer: 0,
        slowTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        knockbackX: 0,
        fromRear: false,
        animPhase: 0,
        wheelAngle: 0,
        width: 68,
        height: 44,
        isBoss: false,
        isAir: false,
        siegeChargeCd: 6,
        siegeTelegraph: 0
      });
    }
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        fromEnemy: false,
        kind: 'bullet',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        dmg: 0,
        isCrit: false,
        splashRadius: 0,
        life: 0,
        targetRef: null,
        color: '#FFD166'
      });
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        kind: 'dust',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        x2: 0,
        y2: 0,
        size: 6,
        life: 0,
        maxLife: 1,
        color: '#FFFFFF',
        rot: 0,
        vrot: 0
      });
    }
    for (let i = 0; i < 34; i++) {
      this.weather.push({
        x: Math.random() * 440,
        y: Math.random() * 340,
        vx: -40 - Math.random() * 60,
        vy: 15 + Math.random() * 25,
        size: 1.5 + Math.random() * 2.4,
        alpha: 0.25 + Math.random() * 0.55
      });
    }
    for (let i = 0; i < MAX_TEXTS; i++) {
      this.texts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -38,
        text: '',
        color: '#FFFFFF',
        scale: 1,
        life: 0,
        maxLife: 0.9
      });
    }
    for (let i = 0; i < MAX_ORBS; i++) {
      this.orbs.push({ active: false, startX: 0, startY: 0, ctrlX: 0, ctrlY: 0, t: 0, amount: 0 });
    }
  }

  public setStateRef(newState: SaveState): void {
    this.state = newState;
    this.recalcStats(true);
    this.rebuildConvoySlots();
    this.startStage(this.state.stage);
  }

  public recalcStats(refillVitals = false, newlyCoupledId?: ConvoyUnitId): void {
    const prevMaxArmor = Math.max(1, this.stats.maxArmor);
    const prevMaxShield = this.stats.maxShield;
    this.stats = computeConvoyStats(this.state, this.nitroTimer > 0, this.overclockUltTimer > 0);
    if (refillVitals) {
      this.armor = this.stats.maxArmor;
      this.shield = this.stats.maxShield;
    } else {
      const ratio = this.armor / prevMaxArmor;
      this.armor = Math.min(this.stats.maxArmor, Math.max(this.armor, Math.round(ratio * this.stats.maxArmor)));
      if (this.stats.maxShield > prevMaxShield) this.shield += this.stats.maxShield - prevMaxShield;
      this.shield = Math.min(this.stats.maxShield, this.shield);
    }
    this.rebuildConvoySlots(newlyCoupledId);
  }

  public rebuildConvoySlots(newlyCoupledId?: ConvoyUnitId): void {
    const unlockedIds: ConvoyUnitId[] = [];
    for (const def of CONVOY_UNITS) {
      if (this.state.units[def.id]?.unlocked) unlockedIds.push(def.id);
    }
    const existingMap = new Map(this.carSlots.map((s) => [s.id, s]));
    const count = unlockedIds.length;
    // Dynamically fit up to 12 unlocked war cars on screen with Flagship leading + compact formation!
    const compact = count >= 9 ? 0.56 : count >= 7 ? 0.64 : count >= 5 ? 0.74 : count === 4 ? 0.84 : 0.96;
    const rigW = 92 * compact;
    const carW = 64 * compact;
    const gap = Math.max(3, 7 * compact);
    // Keep Flagship at ~56% screen width and gracefully pack trailing cars behind it
    const visibleSlots = unlockedIds.length <= 7 ? unlockedIds : [unlockedIds[0], ...unlockedIds.slice(-6)];
    const visCount = visibleSlots.length;
    const leadX = Math.min(this.width * 0.58, Math.max(this.width * 0.44, 52 + (visCount - 1) * (carW + gap) + rigW * 0.5));

    // All unlocked cars fire! Cars beyond the 7 visible physical trailers still mount virtual firing slots at convoy center.
    const nextSlots: ConvoyCarRenderSlot[] = [];
    let cursorX = leadX;
    for (let i = 0; i < unlockedIds.length; i++) {
      const id = unlockedIds[i];
      const visIdx = visibleSlots.indexOf(id);
      const isRig = id === 'rig';
      const w = isRig ? rigW : carW;
      const h = isRig ? 56 * compact : 46 * compact;
      const prev = existingMap.get(id);
      const isNew = newlyCoupledId === id;

      let sx = cursorX;
      if (visIdx === -1) {
        // Reserve escort firing position cleanly overlapping mid-convoy
        sx = Math.max(32, leadX - 64);
      } else {
        sx = cursorX;
        const nextW = visIdx + 1 < visCount ? carW : 0;
        cursorX -= w * 0.5 + gap + nextW * 0.5;
      }

      nextSlots.push({
        id,
        x: sx,
        y: this.roadY,
        width: visIdx === -1 ? 0 : w, // width 0 = virtual rear support car (fires visually without cluttering!)
        height: h,
        turretAngle: prev?.turretAngle ?? 0,
        recoil: prev?.recoil ?? 0,
        muzzleTimer: prev?.muzzleTimer ?? 0,
        fireTimer: prev?.fireTimer ?? Math.random() * 0.3,
        dropTween: isNew ? 1.0 : prev?.dropTween ?? 0,
        pitchSpring: isNew ? -0.14 : prev?.pitchSpring ?? 0
      });

      if (isNew) {
        this.addShake(5.5);
        for (let k = 0; k < 14; k++) {
          this.spawnParticle('spark', sx + (Math.random() - 0.5) * 32, this.roadY - 8, (Math.random() - 0.5) * 190, -75 - Math.random() * 115, 4, 0.44, '#FBBF24');
        }
        this.spawnShockRing(sx, this.roadY - 12, 46, '#FBBF24');
      }
    }
    this.carSlots = nextSlots;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(300, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(240, Math.floor(rect.height || 360));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.roadY = Math.floor(this.height * 0.77);
    this.rebuildConvoySlots();
  }

  public start(): void {
    this.paused = false;
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (this.paused) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      const simDt = rawDt * this.state.gameSpeed;
      this.update(simDt, rawDt);
      this.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.paused = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  public setCombatPaused(paused: boolean): void {
    this.combatPaused = paused;
  }

  public startStage(stage: number): void {
    this.clearEnemies();
    this.activeBoss = null;
    this.waveTotal = getStageEnemyCount(stage);
    this.waveSpawned = 0;
    this.waveKilled = 0;
    this.stageClearDelay = 0;
    this.spawnTimer = 0.5;
    if (isBossStageNum(stage)) {
      this.bossTimer = stage === 100 ? 60 : 45;
      this.bossWarningTimer = 2.0;
      audio.playBossWarning();
      this.cb.onToast(
        stage === 100 ? 'FINAL CAMPAIGN BOSS — OMEGA SKY-CITADEL!' : `COLOSSAL CHASE BOSS — STAGE ${stage}!`,
        'danger'
      );
    } else if (isEliteStageNum(stage)) {
      this.bossWarningTimer = 0;
      this.cb.onToast(`ELITE SIEGE SQUAD — STAGE ${stage}!`, 'gold');
    } else {
      this.bossWarningTimer = 0;
    }
  }

  public challengeNextBoss(): void {
    if (!this.state.farmingPreviousStage) return;
    this.state.farmingPreviousStage = false;
    this.state.stage = Math.max(this.state.stage + 1, this.state.highestStage);
    this.armor = this.stats.maxArmor;
    this.shield = this.stats.maxShield;
    this.startStage(this.state.stage);
  }

  private clearEnemies(): void {
    for (const e of this.enemies) e.active = false;
    for (const p of this.projectiles) if (p.fromEnemy) p.active = false;
  }

  // ============== PLAYER ACTIVE ACTIONS (6 TACTICAL ULTIMATES!) ==============

  public activateNitro(): boolean {
    if (this.nitroTimer > 0 || this.nitroCharge < 100) return false;
    this.nitroCharge = 0;
    this.stats = computeConvoyStats(this.state, true, this.overclockUltTimer > 0);
    this.nitroTimer = this.stats.nitroDurationSec;
    this.addShake(8);
    this.camZoom = 1.04;
    this.screenFlash = 0.35;
    for (const slot of this.carSlots) slot.pitchSpring = -0.10;
    audio.playNitroIgnite();
    audio.setNitroIntensity(true);
    this.spawnFloatingText(this.carSlots[0]?.x || 180, this.roadY - 78, 'NITRO OVERDRIVE!', '#FF8C1A', 1.38);
    this.cb.onNitroActivated();
    return true;
  }

  public triggerUltimate(id: UltimateId): boolean {
    if (this.ultCooldowns[id] > 0) return false;
    const def = ULTIMATE_MAP[id];
    this.ultCooldowns[id] = Math.max(8, def.cooldownSec * this.stats.ultCdMult);
    const rig = this.carSlots[0];
    const rx = rig ? rig.x : this.width * 0.45;
    const pMult = this.stats.ultPowerMult;

    if (id === 'salvo') {
      audio.playMissile();
      this.addShake(6.5);
      const dmg = Math.max(48, this.stats.totalDps * 4.5 * pMult);
      let count = 0;
      for (const e of this.enemies) {
        if (!e.active) continue;
        for (let k = 0; k < 2; k++) {
          this.spawnProjectile(false, 'missile', rx - 20 - k * 14, this.roadY - 56, 175 + k * 42, -195 - k * 32, dmg * 0.65, true, 68, e, '#FF6B2B');
          count++;
        }
      }
      if (count === 0) {
        for (let k = 0; k < 5; k++) {
          this.spawnProjectile(false, 'missile', rx - 10, this.roadY - 58, 220 + k * 25, -170 - k * 22, dmg, true, 70, null, '#FF6B2B');
        }
      }
      this.spawnFloatingText(rx, this.roadY - 90, 'MISSILE SALVO!', '#FF5E2B', 1.32);
    } else if (id === 'emp') {
      audio.playEmpBlast();
      this.addShake(8.5);
      this.camZoom = 1.032;
      this.empWaveRadius = 18;
      this.empWaveAlpha = 1.0;
      this.empWaveColor = '#22D3EE';
      let interruptedBoss = false;
      const empDmg = Math.max(28, this.stats.totalDps * 2.4 * pMult);
      for (const e of this.enemies) {
        if (!e.active) continue;
        e.stunTimer = Math.max(e.stunTimer, 4.8);
        let bonus = 1.0;
        if (e.isBoss && e.siegeTelegraph > 0) {
          e.siegeTelegraph = 0;
          e.siegeChargeCd = 7.5;
          bonus = 2.0;
          interruptedBoss = true;
        }
        this.damageEnemy(e, empDmg * bonus, interruptedBoss, false, 'rail');
      }
      this.spawnFloatingText(rx + 25, this.roadY - 92, interruptedBoss ? 'SIEGE CANCELLED! 2x EMP!' : 'EMP PULSE — STUNNED!', '#22D3EE', 1.32);
    } else if (id === 'repair') {
      audio.playUpgrade();
      const healAmt = Math.round(this.stats.maxArmor * 0.50);
      this.armor = Math.min(this.stats.maxArmor, this.armor + healAmt);
      this.shield = this.stats.maxShield;
      this.invulnTimer = 4.5;
      this.spawnShockRing(rx, this.roadY - 28, 68, '#4ADE80');
      this.spawnFloatingText(rx, this.roadY - 84, `+${healAmt} ARMOR & SHIELD!`, '#4ADE80', 1.28);
    } else if (id === 'cryo_nova') {
      audio.playEmpBlast();
      this.addShake(6);
      this.empWaveRadius = 18;
      this.empWaveAlpha = 1.0;
      this.empWaveColor = '#93C5FD';
      const dmg = Math.max(32, this.stats.totalDps * 2.0 * pMult);
      for (const e of this.enemies) {
        if (!e.active) continue;
        e.slowTimer = Math.max(e.slowTimer, 6.5);
        this.damageEnemy(e, dmg, false, false, 'cryo');
      }
      this.spawnFloatingText(rx + 20, this.roadY - 90, 'CRYO NOVA — FROZEN!', '#93C5FD', 1.32);
    } else if (id === 'overclock') {
      audio.playNitroIgnite();
      this.overclockUltTimer = 10.0;
      this.stats = computeConvoyStats(this.state, this.nitroTimer > 0, true);
      this.spawnShockRing(rx, this.roadY - 30, 74, '#FDE047');
      this.spawnFloatingText(rx, this.roadY - 90, 'OVERCLOCK SURGE +100% ROF!', '#FDE047', 1.3);
    } else if (id === 'orbital_strike') {
      audio.playRailgun();
      audio.playExplosion(true);
      this.addShake(11);
      this.camZoom = 1.045;
      this.screenFlash = 0.45;
      const dmg = Math.max(85, this.stats.totalDps * 8.5 * pMult);
      let hitAny = false;
      for (const e of this.enemies) {
        if (!e.active) continue;
        hitAny = true;
        this.spawnSkyBeam(e.x, e.y - e.height * 0.4, '#FDE047');
        this.spawnExplosion(e.x, e.y - e.height * 0.4, 1.4);
        this.damageEnemy(e, e.isBoss ? dmg * 1.3 : dmg, true, false, 'rail');
      }
      if (!hitAny) this.spawnSkyBeam(this.width * 0.72, this.roadY - 12, '#FDE047');
      this.spawnFloatingText(this.width * 0.65, this.roadY - 108, 'ORBITAL SKY-BEAM!', '#FDE047', 1.4);
    }
    return true;
  }

  public refillArmorAndRetryBoss(): void {
    this.state.farmingPreviousStage = false;
    this.armor = this.stats.maxArmor;
    this.shield = this.stats.maxShield;
    this.invulnTimer = 3.0;
    this.bossTimer = this.state.stage === 100 ? 60 : 45;
    this.startStage(this.state.stage);
  }

  public getHudSnapshot(): BattleHudSnapshot {
    const now = Date.now();
    return {
      stage: this.state.stage,
      highestStage: this.state.highestStage,
      farmingPreviousStage: this.state.farmingPreviousStage,
      isBossStage: isBossStageNum(this.state.stage),
      isEliteStage: isEliteStageNum(this.state.stage),
      bossName: this.activeBoss ? ENEMY_DEFS[this.activeBoss.type].name : '',
      bossHp: this.activeBoss ? Math.max(0, this.activeBoss.hp) : 0,
      bossMaxHp: this.activeBoss ? this.activeBoss.maxHp : 1,
      bossTimerSec: Math.max(0, this.bossTimer),
      bossTelegraphing: Boolean(this.activeBoss && this.activeBoss.active && this.activeBoss.siegeTelegraph > 0),
      waveKilled: this.waveKilled,
      waveTotal: this.waveTotal,
      armor: Math.max(0, Math.round(this.armor)),
      maxArmor: Math.max(1, Math.round(this.stats.maxArmor)),
      shield: Math.max(0, Math.round(this.shield)),
      maxShield: Math.round(this.stats.maxShield),
      nitroCharge: Math.min(100, this.nitroCharge),
      nitroActive: this.nitroTimer > 0,
      nitroRemainSec: Math.max(0, this.nitroTimer),
      overclockUltRemainSec: Math.max(0, this.overclockUltTimer),
      ultCooldowns: { ...this.ultCooldowns },
      totalDps: this.stats.totalDps,
      bossWarningSec: Math.max(0, this.bossWarningTimer),
      supplyDroneActive: this.supplyDrone.active,
      hyperAmmoRemainSec: Math.max(0, (this.state.hyperAmmoUntil - now) / 1000),
      nitroFrenzyRemainSec: Math.max(0, (this.state.nitroFrenzyUntil - now) / 1000)
    };
  }

  private bindInput(): void {
    this.canvas.addEventListener('pointerdown', (ev) => {
      audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;

      if (this.supplyDrone.active) {
        const dx = x - this.supplyDrone.x;
        const dy = y - this.supplyDrone.y;
        if (dx * dx + dy * dy < 58 * 58) {
          this.claimSupplyDrone();
          return;
        }
      }

      let target: EnemyEntity | null = null;
      let bestDist = 999999;
      for (const e of this.enemies) {
        if (!e.active) continue;
        const d = (x - e.x) ** 2 + (y - (e.y - e.height * 0.5)) ** 2;
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (target && this.carSlots[0]) {
        const rig = this.carSlots[0];
        const dmg = Math.max(6, this.stats.totalDps * 0.20);
        const sx = rig.x + 10;
        const sy = rig.y - rig.height * 0.86;
        const ang = Math.atan2(target.y - target.height * 0.45 - sy, target.x - sx);
        this.spawnProjectile(false, 'bullet', sx, sy, Math.cos(ang) * 580, Math.sin(ang) * 580, dmg, false, 0, target, '#FFF176');
        this.spawnShellCasing(sx - 8, sy);
        audio.playAutocannon();
        this.nitroCharge = Math.min(100, this.nitroCharge + 1.4 * this.stats.nitroChargeMult);
      }
    });
  }

  public claimSupplyDrone(): void {
    if (!this.supplyDrone.active) return;
    const dx = this.supplyDrone.x;
    const dy = this.supplyDrone.y;
    this.supplyDrone.active = false;
    this.supplyCooldown = 44 + Math.random() * 18;
    audio.playUpgrade();

    const salvageBonus = 1 + (this.state.perks.economy_salvage || 0) * 0.20;
    const giveHyper = Math.random() < 0.48;
    if (giveHyper) {
      this.state.hyperAmmoUntil = Date.now() + 30_000;
      this.recalcStats(false);
      this.spawnFloatingText(dx, dy, '30s HYPER-AMMO!', '#38BDF8', 1.32);
      this.cb.onSupplyClaimed('hyper', 0);
    } else {
      const scrapAmt = Math.max(35, Math.round(getStageBaseScrap(this.state.stage) * this.stats.scrapMult * 10 * salvageBonus));
      for (let i = 0; i < 6; i++) {
        this.spawnScrapOrb(dx + (Math.random() - 0.5) * 30, dy, Math.ceil(scrapAmt / 6));
      }
      this.spawnFloatingText(dx, dy, `+${scrapAmt} SCRAP!`, '#F59E0B', 1.32);
      this.cb.onSupplyClaimed('scrap', scrapAmt);
    }
    this.spawnExplosion(dx, dy, 0.72);
    this.spawnShockRing(dx, dy, 54, '#FBBF24');
  }

  // ============== MAIN SIMULATION UPDATE ==============

  private update(dt: number, realDt: number): void {
    this.animTime += dt;
    this.state.stats.playTimeSec += realDt;

    const nitroWas = this.nitroTimer > 0;
    if (this.nitroTimer > 0) {
      this.nitroTimer = Math.max(0, this.nitroTimer - dt);
      if (this.nitroTimer === 0 && nitroWas) {
        audio.setNitroIntensity(false);
        this.stats = computeConvoyStats(this.state, false, this.overclockUltTimer > 0);
      }
    }
    const ocWas = this.overclockUltTimer > 0;
    if (this.overclockUltTimer > 0) {
      this.overclockUltTimer = Math.max(0, this.overclockUltTimer - dt);
      if (this.overclockUltTimer === 0 && ocWas) {
        this.stats = computeConvoyStats(this.state, this.nitroTimer > 0, false);
      }
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldHitPulse > 0) this.shieldHitPulse = Math.max(0, this.shieldHitPulse - realDt * 4.5);
    if (this.bossWarningTimer > 0) this.bossWarningTimer = Math.max(0, this.bossWarningTimer - realDt);
    if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - realDt * 24);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - realDt * 1.6);

    const targetZoom = this.nitroTimer > 0 ? 1.024 : 1.0;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, realDt * 6.5);

    if (this.empWaveAlpha > 0) {
      this.empWaveRadius += dt * 480;
      this.empWaveAlpha = Math.max(0, this.empWaveAlpha - dt * 1.45);
    }

    (Object.keys(this.ultCooldowns) as UltimateId[]).forEach((k) => {
      if (this.ultCooldowns[k] > 0) this.ultCooldowns[k] = Math.max(0, this.ultCooldowns[k] - dt);
    });

    const nitroSpeedMult = this.nitroTimer > 0 ? 2.25 : 1.0;
    this.scrollSky = (this.scrollSky + 16 * nitroSpeedMult * dt) % 1024;
    this.scrollMesas = (this.scrollMesas + 62 * nitroSpeedMult * dt) % 1024;
    this.scrollRoad = (this.scrollRoad + 235 * nitroSpeedMult * dt) % 1024;
    this.wheelPhase += dt * 16 * nitroSpeedMult;
    this.milepostX -= 235 * nitroSpeedMult * dt;
    if (this.milepostX < -40) this.milepostX = this.width + 160 + Math.random() * 140;

    // Update Biome Weather Motes
    const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
    for (const m of this.weather) {
      if (biome.weather === 'stars') {
        m.x -= 12 * dt;
      } else if (biome.weather === 'snow') {
        m.x -= (48 * nitroSpeedMult) * dt;
        m.y += 34 * dt;
      } else if (biome.weather === 'ash' || biome.weather === 'sparks') {
        m.x -= (65 * nitroSpeedMult) * dt;
        m.y -= 26 * dt;
      } else {
        m.x -= (110 * nitroSpeedMult) * dt;
        m.y += Math.sin(this.animTime * 3 + m.x * 0.02) * 14 * dt;
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.y < -10) m.y = this.roadY;
      if (m.y > this.height) m.y = 0;
    }

    for (const slot of this.carSlots) {
      if (slot.dropTween > 0) slot.dropTween = Math.max(0, slot.dropTween - realDt * 2.6);
      slot.pitchSpring *= Math.max(0, 1 - realDt * 9);
    }

    // Check if an EMP Jammer Drone is jamming shield regen!
    const jammerActive = this.enemies.some((e) => e.active && e.type === 'jammer' && e.stunTimer <= 0);
    if (this.stats.healPerSec > 0 && this.armor < this.stats.maxArmor) {
      this.armor = Math.min(this.stats.maxArmor, this.armor + this.stats.healPerSec * dt);
    }
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (!jammerActive && this.stats.maxShield > 0 && this.shield < this.stats.maxShield) {
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * this.stats.shieldRegenRate * dt);
    }

    this.emitConvoyAmbientVfx(dt, nitroSpeedMult);
    this.repairDronePhase += dt * 2.9;

    // Keep highway rolling smoothly during Onboarding without spawning enemies or breaching hull!
    if (this.combatPaused) {
      this.updateParticles(dt);
      return;
    }

    this.updateSupplyDrone(dt);
    this.updateSpawning(dt);
    this.updateConvoyWeapons(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.updateTexts(realDt);
    this.updateOrbs(realDt);

    if (this.stageClearDelay > 0) {
      this.stageClearDelay -= realDt;
      if (this.stageClearDelay <= 0) {
        const cleared = this.state.stage;
        const wasBoss = isBossStageNum(cleared);
        if (cleared === 100 && !this.state.campaignCompleted) {
          this.state.campaignCompleted = true;
          this.cb.onCampaignVictory();
        }
        if (!this.state.farmingPreviousStage) {
          this.state.stage += 1;
          if (this.state.stage > this.state.highestStage) this.state.highestStage = this.state.stage;
        }
        this.armor = Math.min(this.stats.maxArmor, this.armor + this.stats.maxArmor * 0.22);
        this.cb.onStageCleared(cleared, wasBoss);
        this.startStage(this.state.stage);
      }
    }
  }

  private emitConvoyAmbientVfx(dt: number, speedMult: number): void {
    if (Math.random() < dt * 28 * speedMult) {
      const vis = this.carSlots.filter((s) => s.width > 0);
      const slot = vis[Math.floor(Math.random() * vis.length)];
      if (slot) {
        this.spawnParticle('dust', slot.x - slot.width * 0.28, this.roadY - 2, -105 * speedMult - Math.random() * 45, -14 - Math.random() * 20, 7 + Math.random() * 7, 0.42, 'rgba(218, 178, 132, 0.62)');
      }
    }
    const rig = this.carSlots[0];
    if (rig && Math.random() < dt * (this.nitroTimer > 0 ? 40 : 12)) {
      const col = this.nitroTimer > 0 ? '#FF9F1C' : 'rgba(85, 90, 98, 0.44)';
      this.spawnParticle('smoke', rig.x - rig.width * 0.14, rig.y - rig.height * 0.92, -80 * speedMult, -30 - Math.random() * 18, this.nitroTimer > 0 ? 9 : 6, 0.5, col);
    }
  }

  private updateSupplyDrone(dt: number): void {
    if (this.supplyDrone.active) {
      this.supplyDrone.bob += dt * 4.2;
      this.supplyDrone.x += this.supplyDrone.vx * dt;
      if (this.supplyDrone.x < -70) {
        this.supplyDrone.active = false;
        this.supplyCooldown = 38 + Math.random() * 16;
      }
    } else {
      this.supplyCooldown -= dt;
      if (this.supplyCooldown <= 0) {
        this.supplyDrone.active = true;
        this.supplyDrone.x = this.width + 55;
        this.supplyDrone.y = Math.max(76, this.height * 0.26);
        this.supplyDrone.vx = -42;
        this.supplyDrone.bob = 0;
      }
    }
  }

  private updateSpawning(dt: number): void {
    if (isBossStageNum(this.state.stage)) {
      if (this.bossWarningTimer > 0) return;
      if (this.waveSpawned === 0) {
        this.spawnBossForStage(this.state.stage);
        this.waveSpawned = 1;
      }
      if (this.activeBoss && this.activeBoss.active) {
        this.bossTimer -= dt;
        if (this.bossTimer <= 0) {
          const bossStage = this.state.stage;
          this.state.stage = Math.max(1, bossStage - 1);
          this.state.farmingPreviousStage = true;
          this.armor = this.stats.maxArmor;
          this.shield = this.stats.maxShield;
          this.cb.onBossFailed(bossStage);
          this.startStage(this.state.stage);
        }
      }
      return;
    }

    if (this.waveSpawned < this.waveTotal) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const activeCount = this.enemies.reduce((acc, e) => acc + (e.active ? 1 : 0), 0);
        if (activeCount < 5) {
          const spawnAsElite = isEliteStageNum(this.state.stage) && this.waveSpawned === this.waveTotal - 1;
          this.spawnRaiderForStage(this.state.stage, spawnAsElite);
          this.waveSpawned++;
          this.spawnTimer = 0.92 + Math.random() * 0.58;
        }
      }
    }
  }

  private spawnBossForStage(stage: number): void {
    const bossOrder: EnemyTypeId[] = [
      'boss_juggernaut',
      'boss_leviathan',
      'boss_drill',
      'boss_train',
      'boss_behemoth',
      'boss_omega'
    ];
    const bossType: EnemyTypeId = stage === 100 ? 'boss_omega' : bossOrder[Math.floor((stage / 10 - 1) % bossOrder.length)];
    const def = ENEMY_DEFS[bossType];
    const e = this.enemies.find((slot) => !slot.active);
    if (!e) return;

    const baseHp = getStageBaseEnemyHp(stage);
    const baseDps = getStageBaseEnemyDps(stage);
    e.active = true;
    e.type = bossType;
    e.isElite = false;
    e.isBoss = true;
    e.isAir = def.isAir;
    e.width = def.width;
    e.height = def.height;
    e.x = this.width + def.width * 0.55;
    e.baseY = def.isAir ? this.roadY - 108 : this.roadY + 2;
    e.y = e.baseY;
    e.vx = -def.speed;
    e.maxHp = Math.round(baseHp * def.hpMult * (stage === 100 ? 1.35 : 1.0));
    e.hp = e.maxHp;
    e.dps = baseDps * def.dpsMult;
    e.fireCd = 1.5;
    e.hitFlash = 0;
    e.hitFlashCd = 0;
    e.hitSquash = 0;
    e.stunTimer = 0;
    e.slowTimer = 0;
    e.burnTimer = 0;
    e.burnDps = 0;
    e.knockbackX = 0;
    e.fromRear = false;
    e.animPhase = 0;
    e.wheelAngle = 0;
    e.siegeChargeCd = 5.5;
    e.siegeTelegraph = 0;
    this.activeBoss = e;

    if (!this.state.discoveredEnemies.includes(bossType)) this.state.discoveredEnemies.push(bossType);
  }

  private spawnRaiderForStage(stage: number, asElite: boolean): void {
    const e = this.enemies.find((slot) => !slot.active);
    if (!e) return;

    const pool: EnemyTypeId[] = ['buggy'];
    if (stage >= 2) pool.push('trike', 'rammer');
    if (stage >= 3) pool.push('drone');
    if (stage >= 4) pool.push('artillery');
    if (stage >= 6) pool.push('apc', 'mech');
    if (stage >= 9) pool.push('jammer');
    if (stage >= 12) pool.push('tank');
    if (stage >= 16) pool.push('gunship');

    const type: EnemyTypeId = asElite
      ? stage >= 12
        ? 'tank'
        : stage >= 6
          ? 'mech'
          : 'rammer'
      : pool[Math.floor(Math.random() * pool.length)];
    const def = ENEMY_DEFS[type];
    const baseHp = getStageBaseEnemyHp(stage);
    const baseDps = getStageBaseEnemyDps(stage);
    const canRear = !asElite && (type === 'buggy' || type === 'trike') && this.carSlots.length <= 4 && Math.random() < 0.16;

    const scale = asElite ? 1.24 : 1.0;
    e.active = true;
    e.type = type;
    e.isElite = asElite;
    e.isBoss = false;
    e.isAir = def.isAir;
    e.width = Math.round(def.width * scale);
    e.height = Math.round(def.height * scale);
    e.fromRear = canRear;
    e.x = canRear ? -55 : this.width + 48 + Math.random() * 32;
    e.baseY = def.isAir ? this.roadY - 96 - Math.random() * 44 : this.roadY + (Math.random() - 0.5) * 6;
    e.y = e.baseY;
    e.vx = canRear ? def.speed : -def.speed;
    e.maxHp = Math.max(15, Math.round(baseHp * def.hpMult * (asElite ? 2.6 : 1.0)));
    e.hp = e.maxHp;
    e.dps = baseDps * def.dpsMult * (asElite ? 1.45 : 1.0);
    e.fireCd = 0.85 + Math.random() * 0.7;
    e.hitFlash = 0;
    e.hitFlashCd = 0;
    e.hitSquash = 0;
    e.stunTimer = 0;
    e.slowTimer = 0;
    e.burnTimer = 0;
    e.burnDps = 0;
    e.knockbackX = 0;
    e.animPhase = Math.random() * Math.PI * 2;
    e.wheelAngle = 0;
    e.siegeChargeCd = 99;
    e.siegeTelegraph = 0;

    if (!this.state.discoveredEnemies.includes(type)) this.state.discoveredEnemies.push(type);
  }

  private updateConvoyWeapons(dt: number): void {
    for (const slot of this.carSlots) {
      if (slot.recoil > 0) slot.recoil = Math.max(0, slot.recoil - dt * 32);
      if (slot.muzzleTimer > 0) slot.muzzleTimer = Math.max(0, slot.muzzleTimer - dt);

      const target = this.pickTargetForCar(slot);
      if (target) {
        const sx = slot.x;
        const sy = slot.y - slot.height * 0.82;
        const desired = Math.atan2(target.y - target.height * 0.45 - sy, target.x - sx);
        let diff = desired - slot.turretAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        slot.turretAngle += diff * Math.min(1, dt * 13);
      } else {
        slot.turretAngle *= Math.max(0, 1 - dt * 5);
      }

      if (!target) continue;

      const def = UNIT_MAP[slot.id];
      const shotsPerSec = def.fireRate * this.stats.globalRofMult;
      slot.fireTimer -= dt;
      if (slot.fireTimer <= 0) {
        slot.fireTimer = 1 / Math.max(0.2, shotsPerSec);
        this.fireCarWeapon(slot, target, shotsPerSec);
      }
    }
  }

  private pickTargetForCar(slot: ConvoyCarRenderSlot): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestScore = -1e9;
    for (const e of this.enemies) {
      if (!e.active || e.x > this.width + 25 || e.x < -30) continue;
      let score = -Math.abs(e.x - slot.x);
      if ((slot.id === 'gatling' || slot.id === 'flak') && e.isAir) score += 220;
      if ((slot.id === 'railgun' || slot.id === 'orbital') && (e.isBoss || e.type === 'tank' || e.isElite)) score += 280;
      if ((slot.id === 'missile' || slot.id === 'mortar') && (e.type === 'artillery' || e.type === 'mech' || e.isBoss)) score += 170;
      if (slot.id === 'tesla' && (e.type === 'apc' || e.type === 'jammer')) score += 200;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private fireCarWeapon(slot: ConvoyCarRenderSlot, target: EnemyEntity, effectiveRof: number): void {
    const unitDps = getUnitEffectiveDps(this.state, slot.id, this.stats.globalDmgMult, this.stats.globalRofMult, this.stats.elementalDmgMult);
    let shotDmg = unitDps / Math.max(0.2, effectiveRof);
    const isCrit = Math.random() < this.stats.critChance;
    if (isCrit) shotDmg *= this.stats.critMult;
    if (target.isBoss) shotDmg *= this.stats.bossDmgMult;

    const sx = slot.x + Math.cos(slot.turretAngle) * 16;
    const sy = slot.y - slot.height * 0.80 + Math.sin(slot.turretAngle) * 16;
    const tx = target.x;
    const ty = target.y - target.height * 0.48;
    const ang = Math.atan2(ty - sy, tx - sx);

    slot.recoil = slot.id === 'railgun' || slot.id === 'mortar' ? 9 : slot.id === 'gatling' ? 3.5 : 5;
    slot.pitchSpring = slot.id === 'railgun' || slot.id === 'mortar' ? -0.075 : -0.025;
    slot.muzzleTimer = 0.085;

    switch (slot.id) {
      case 'rig':
        this.spawnProjectile(false, 'bullet', sx, sy, Math.cos(ang) * 550, Math.sin(ang) * 550, shotDmg, isCrit, 0, target, '#FBBF24');
        this.spawnShellCasing(slot.x - 10, sy - 2);
        audio.playAutocannon();
        break;
      case 'gatling': {
        const spread = (Math.random() - 0.5) * 0.09;
        this.spawnProjectile(false, 'gatling', sx, sy + (Math.random() - 0.5) * 5, Math.cos(ang + spread) * 650, Math.sin(ang + spread) * 650, shotDmg, isCrit, 0, target, '#FDE047');
        if (Math.random() < 0.45) this.spawnShellCasing(slot.x - 8, sy);
        audio.playGatling();
        break;
      }
      case 'flamer': {
        // Rolling thermal flame stream + ignite burn DoT!
        const spread = (Math.random() - 0.5) * 0.24;
        this.spawnProjectile(false, 'flame', sx + 6, sy, Math.cos(ang + spread) * 380, Math.sin(ang + spread) * 380, shotDmg * 0.85, isCrit, 36, target, '#F97316');
        target.burnTimer = Math.max(target.burnTimer, 2.8);
        target.burnDps = Math.max(target.burnDps, unitDps * 0.22);
        audio.playMissile();
        break;
      }
      case 'missile': {
        const splash = this.state.units.railgun?.unlocked ? 82 : 62;
        this.spawnProjectile(false, 'missile', sx, sy - 6, 135, -195, shotDmg, isCrit, splash, target, '#FB923C');
        audio.playMissile();
        break;
      }
      case 'flak': {
        const dmg = target.isAir ? shotDmg * 2.0 : shotDmg;
        this.spawnProjectile(false, 'flak', sx, sy - 4, Math.cos(ang) * 560, Math.sin(ang) * 560, dmg, isCrit, 52, target, '#FDBA74');
        audio.playAutocannon();
        break;
      }
      case 'repair':
        this.spawnProjectile(false, 'bullet', sx, sy - 26, Math.cos(ang) * 480, Math.sin(ang) * 480, shotDmg, isCrit, 0, target, '#4ADE80');
        break;
      case 'mortar':
        this.spawnProjectile(false, 'mortar', sx, sy - 10, (tx - sx) * 1.15, -245, shotDmg, isCrit, 88, target, '#F59E0B');
        audio.playExplosion(false);
        break;
      case 'tesla': {
        // Forked Chain Lightning across up to 4 hostiles!
        audio.playEmpBlast();
        const hitList: EnemyEntity[] = [target];
        let prevX = sx;
        let prevY = sy - 14;
        let cur: EnemyEntity | null = target;
        let arcDmg = shotDmg;
        for (let hop = 0; hop < 4 && cur; hop++) {
          const cx = cur.x;
          const cy = cur.y - cur.height * 0.5;
          this.spawnLightning(prevX, prevY, cx, cy, '#38BDF8');
          this.damageEnemy(cur, arcDmg, isCrit && hop === 0, hop > 0, 'rail');
          prevX = cx;
          prevY = cy;
          arcDmg *= 0.72;
          // Find next unhit enemy within 140px
          cur = this.enemies.find((other) => other.active && !hitList.includes(other) && Math.hypot(other.x - prevX, other.y - prevY) < 155) || null;
          if (cur) hitList.push(cur);
        }
        break;
      }
      case 'shield':
        this.spawnProjectile(false, 'rail', sx, sy - 10, Math.cos(ang) * 520, Math.sin(ang) * 520, shotDmg, isCrit, 30, target, '#22D3EE');
        break;
      case 'cryo':
        this.spawnBeam(sx, sy, tx, ty, '#93C5FD');
        target.slowTimer = Math.max(target.slowTimer, 3.2);
        this.damageEnemy(target, shotDmg, isCrit, false, 'cryo');
        audio.playShieldHit();
        break;
      case 'railgun':
        audio.playRailgun();
        this.addShake(3.8);
        this.spawnBeam(sx, sy, tx, ty, isCrit ? '#67E8F9' : '#38BDF8');
        this.spawnShockRing(tx, ty, isCrit ? 48 : 34, '#38BDF8');
        this.damageEnemy(target, shotDmg, isCrit, false, 'rail');
        break;
      case 'orbital':
        audio.playRailgun();
        this.addShake(5.0);
        this.spawnSkyBeam(tx, ty, '#FDE047');
        this.spawnShockRing(tx, ty, 62, '#FDE047');
        this.damageEnemy(target, shotDmg, isCrit, false, 'rail');
        break;
    }
  }

  private updateEnemies(dt: number): void {
    const rig = this.carSlots[0];
    const leadFrontX = rig ? rig.x + rig.width * 0.52 : this.width * 0.55;
    const visSlots = this.carSlots.filter((s) => s.width > 0);
    const rearSlot = visSlots[visSlots.length - 1];
    const tailRearX = rearSlot ? rearSlot.x - rearSlot.width * 0.5 : 30;

    for (const e of this.enemies) {
      if (!e.active) continue;
      const slowFactor = e.slowTimer > 0 ? 0.58 : 1.0;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      // Flamer burn DoT ticks
      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        if (Math.random() < dt * 8) {
          this.spawnParticle('spark', e.x + (Math.random() - 0.5) * e.width * 0.5, e.y - e.height * 0.5, 0, -45, 4.5, 0.25, '#F97316');
        }
        this.damageEnemy(e, e.burnDps * dt, false, true, 'flame');
        if (!e.active) continue;
      }

      e.animPhase += dt * (e.isAir ? 5.4 : 12) * slowFactor;
      e.wheelAngle -= dt * 14 * slowFactor;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitFlashCd > 0) e.hitFlashCd = Math.max(0, e.hitFlashCd - dt);
      if (e.hitSquash > 0) e.hitSquash = Math.max(0, e.hitSquash - dt * 6.5);
      if (e.knockbackX !== 0) {
        e.x += e.knockbackX * dt * 8;
        e.knockbackX *= Math.max(0, 1 - dt * 10);
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      const def = ENEMY_DEFS[e.type];
      if (e.fromRear) {
        const stopX = tailRearX - 24;
        if (e.x < stopX) e.x += def.speed * slowFactor * dt;
        else {
          e.fireCd -= dt * slowFactor;
          if (e.fireCd <= 0) {
            e.fireCd = 1.1;
            this.enemyAttack(e, tailRearX, this.roadY - 24);
          }
        }
      } else {
        const stopX = Math.min(this.width - e.width * 0.45, leadFrontX + def.range * 0.62);
        if (e.x > stopX) {
          e.x -= def.speed * slowFactor * dt;
        } else {
          e.x += Math.sin(e.animPhase * 0.35) * 14 * dt;

          if (e.isBoss) {
            if (e.siegeTelegraph > 0) {
              e.siegeTelegraph -= dt;
              if (Math.random() < dt * 26) {
                this.spawnParticle('spark', e.x - e.width * 0.4, e.y - e.height * 0.55, (Math.random() - 0.5) * 70, (Math.random() - 0.5) * 70, 4.5, 0.25, '#EF4444');
              }
              if (e.siegeTelegraph <= 0) {
                this.addShake(7.5);
                audio.playExplosion(false);
                for (let s = 0; s < 3; s++) {
                  const sx = e.x - e.width * 0.4;
                  const sy = e.y - e.height * 0.55 - s * 10;
                  const ang = Math.atan2(this.roadY - 24 - sy, leadFrontX - 24 - sx);
                  this.spawnProjectile(true, 'boss_siege', sx, sy, Math.cos(ang) * (270 + s * 35), Math.sin(ang) * (270 + s * 35), e.dps * 1.35, false, 0, null, '#F97316');
                }
                e.siegeChargeCd = 7.2;
              }
              continue;
            } else {
              e.siegeChargeCd -= dt * slowFactor;
              if (e.siegeChargeCd <= 0) {
                e.siegeTelegraph = 1.55;
                audio.playBossTelegraph();
                this.spawnFloatingText(e.x, e.y - e.height - 14, '⚠ SIEGE VOLLEY — USE EMP!', '#FCA5A5', 1.2);
                continue;
              }
            }
          }

          e.fireCd -= dt * slowFactor;
          if (e.fireCd <= 0) {
            e.fireCd = e.isBoss ? 1.3 : e.type === 'rammer' || e.type === 'trike' ? 0.72 : 1.25;
            this.enemyAttack(e, leadFrontX - 18, this.roadY - 26);
          }
        }
      }

      // Distinct articulation per enemy type! (Mech stomp bob, air hover, ground bounce)
      const isWalker = e.type === 'mech' || e.type === 'boss_behemoth';
      e.y = e.isAir
        ? e.baseY + Math.sin(e.animPhase) * 8.5
        : isWalker
          ? e.baseY - Math.abs(Math.sin(e.animPhase * 0.5)) * 5.0
          : e.baseY + Math.sin(e.animPhase) * 1.4;

      if (this.nitroTimer > 0 && !e.isAir && e.x < leadFrontX + 54 && e.x > leadFrontX - 20) {
        const ramDmg = this.stats.totalDps * 1.55 * this.stats.ramMult * dt;
        this.damageEnemy(e, ramDmg, false, true, 'missile');
        e.knockbackX = 18;
      }

      if (!e.isAir && Math.random() < dt * 9) {
        this.spawnParticle('dust', e.x + e.width * 0.25, this.roadY, 35, -10, 6, 0.35, 'rgba(180,150,120,0.52)');
      }
    }
  }

  private enemyAttack(e: EnemyEntity, targetX: number, targetY: number): void {
    const sx = e.fromRear ? e.x + e.width * 0.3 : e.x - e.width * 0.38;
    const sy = e.y - e.height * 0.55;
    if (e.type === 'rammer' || e.type === 'trike') {
      this.damageConvoy(e.dps * 0.78);
      for (let i = 0; i < 4; i++) {
        this.spawnParticle('spark', targetX + 6, targetY, -40 - Math.random() * 60, -40 - Math.random() * 80, 4, 0.24, '#F97316');
      }
      return;
    }
    const ang = Math.atan2(targetY - sy, targetX - sx);
    const spd = e.isBoss ? 320 : 360;
    const kind = e.isAir || e.type === 'boss_leviathan' || e.type === 'boss_omega' ? 'enemy_laser' : 'enemy_shell';
    this.spawnProjectile(true, kind, sx, sy, Math.cos(ang) * spd, Math.sin(ang) * spd, e.dps * 1.15, false, 0, null, '#EF4444');
  }

  private damageConvoy(amount: number): void {
    if (this.invulnTimer > 0) return;
    let rem = amount;
    if (this.shield > 0) {
      this.shieldRegenDelay = 3.2;
      this.shieldHitPulse = 1.0;
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
      audio.playShieldHit();
      if (rem <= 0) return;
    }
    this.armor -= rem;
    audio.playArmorHit();
    this.addShake(2.6);
    if (this.armor <= 0) {
      const prevStage = this.state.stage;
      this.armor = this.stats.maxArmor;
      this.shield = this.stats.maxShield;
      this.invulnTimer = 2.5;
      audio.playExplosion(true);
      this.addShake(9);
      this.state.stage = Math.max(1, prevStage - 1);
      if (isBossStageNum(prevStage)) {
        this.state.farmingPreviousStage = true;
        this.cb.onBossFailed(prevStage);
      } else {
        this.cb.onToast(`Hull Breached! Regrouping to Stage ${this.state.stage}!`, 'danger');
      }
      this.startStage(this.state.stage);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    isCrit: boolean,
    silentText: boolean,
    kind: Projectile['kind']
  ): void {
    if (!e.active) return;

    let finalDmg = dmg;
    let resisted = false;
    if ((e.type === 'mech' || e.type === 'apc' || e.type === 'tank') && (kind === 'bullet' || kind === 'gatling')) {
      finalDmg *= e.type === 'apc' ? 0.65 : 0.72;
      resisted = true;
    }

    e.hp -= finalDmg;

    if (e.hitFlashCd <= 0) {
      e.hitFlash = 0.042;
      e.hitFlashCd = 0.115;
    }
    e.hitSquash = Math.min(1.0, e.hitSquash + (isCrit ? 0.85 : 0.42));

    if (!e.isBoss && !e.fromRear) {
      e.knockbackX = Math.min(20, e.knockbackX + (isCrit ? 12 : 4));
    }

    if (this.nitroTimer === 0) {
      this.nitroCharge = Math.min(100, this.nitroCharge + (isCrit ? 1.8 : 0.9) * this.stats.nitroChargeMult);
    }

    if (!silentText && this.state.settings.floatingNumbers) {
      const display = finalDmg >= 1000 ? `${(finalDmg / 1000).toFixed(1)}K` : Math.max(1, Math.round(finalDmg)).toString();
      this.spawnFloatingText(
        e.x + (Math.random() - 0.5) * 24,
        e.y - e.height * 0.76,
        isCrit ? `${display}!` : display,
        isCrit ? '#FDE047' : resisted ? '#CBD5E1' : '#FFFFFF',
        isCrit ? 1.32 : 0.96
      );
    }

    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: EnemyEntity): void {
    e.active = false;
    const isBoss = e.isBoss;
    const isElite = e.isElite;
    if (isBoss) this.activeBoss = null;

    audio.playExplosion(isBoss || isElite);
    this.addShake(isBoss ? 13 : isElite ? 7 : 3.8);
    if (isBoss) this.camZoom = 1.05;

    this.spawnExplosion(e.x, e.y - e.height * 0.45, isBoss ? 2.1 : isElite ? 1.35 : 0.98);
    this.spawnShockRing(e.x, e.y - e.height * 0.45, isBoss ? 115 : isElite ? 70 : 44, isBoss ? '#FDE047' : '#FB923C');

    if (isBoss) {
      for (let k = 0; k < 3; k++) {
        this.spawnExplosion(e.x + (k - 1) * 38, e.y - e.height * (0.3 + k * 0.2), 1.3);
      }
    }

    const debrisCount = isBoss ? 26 : isElite ? 14 : 9;
    for (let i = 0; i < debrisCount; i++) {
      this.spawnParticle('debris', e.x, e.y - e.height * 0.42, (Math.random() - 0.5) * 290, -130 - Math.random() * 210, 4 + Math.random() * 5, 0.58 + Math.random() * 0.35, i % 3 === 0 ? '#F97316' : i % 3 === 1 ? '#FDE047' : '#334155');
    }

    const baseScrap = getStageBaseScrap(this.state.stage);
    const mult = isBoss ? 12 : isElite ? 3.5 : 1;
    const totalScrap = Math.max(4, Math.round(baseScrap * mult * this.stats.scrapMult));
    const orbsToSpawn = isBoss ? 8 : isElite ? 5 : 3;
    const perOrb = Math.max(1, Math.ceil(totalScrap / orbsToSpawn));
    for (let i = 0; i < orbsToSpawn; i++) {
      this.spawnScrapOrb(e.x + (Math.random() - 0.5) * 28, e.y - e.height * 0.4, perOrb);
    }

    if (isBoss) {
      const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
      const cores = Math.max(2, Math.round((Math.floor(2 + this.state.stage / 10) + biome.coreBonus) * this.stats.coreMult));
      this.cb.onCoresEarned(cores);
      this.spawnFloatingText(e.x, e.y - e.height, `BOSS SHATTERED! +${cores} CORES`, '#38BDF8', 1.45);
    } else if (isElite) {
      const c = Math.max(1, Math.round(this.stats.coreMult));
      this.cb.onCoresEarned(c);
      this.spawnFloatingText(e.x, e.y - e.height, `ELITE DOWN! +${c} CORE`, '#FDE047', 1.28);
    }

    if (this.nitroTimer === 0) {
      this.nitroCharge = Math.min(100, this.nitroCharge + (isBoss ? 36 : isElite ? 14 : 5.5) * this.stats.nitroChargeMult);
    }

    this.waveKilled++;
    this.cb.onEnemyKilled(e.type, isBoss);

    if (this.waveKilled >= this.waveTotal) {
      this.stageClearDelay = isBoss ? 1.25 : 0.55;
    }
  }

  private updateProjectiles(dt: number): void {
    const rig = this.carSlots[0];
    const rigHitX = rig ? rig.x : this.width * 0.4;

    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.kind === 'mortar') {
        p.vy += 460 * dt; // Realistic parabolic heavy artillery arc!
        if (Math.random() < dt * 30) this.spawnParticle('smoke', p.x, p.y, -15, -10, 5, 0.28, 'rgba(200,200,200,0.55)');
      } else if (p.kind === 'missile') {
        if (!p.targetRef || !p.targetRef.active) p.targetRef = this.enemies.find((en) => en.active) || null;
        if (p.targetRef) {
          const dx = p.targetRef.x - p.x;
          const dy = p.targetRef.y - p.targetRef.height * 0.45 - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx += (dx / dist) * 1220 * dt;
          p.vy += (dy / dist) * 1220 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 460) {
            p.vx = (p.vx / spd) * 460;
            p.vy = (p.vy / spd) * 460;
          }
        }
        if (Math.random() < dt * 42) this.spawnParticle('smoke', p.x, p.y, -28, 0, 5.5, 0.30, 'rgba(245,245,245,0.68)');
      } else if (p.kind === 'flame') {
        p.vx *= Math.max(0, 1 - dt * 1.4);
        if (Math.random() < dt * 35) this.spawnParticle('spark', p.x, p.y, -20, -25, 6.5, 0.22, '#F97316');
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -60 || p.x > this.width + 80 || p.y < -90 || p.y > this.height + 40) {
        p.active = false;
        continue;
      }

      if (p.fromEnemy) {
        if (Math.abs(p.x - rigHitX) < 34 && Math.abs(p.y - (this.roadY - 26)) < 34) {
          p.active = false;
          this.damageConvoy(p.dmg);
          if (p.kind === 'boss_siege') {
            this.spawnExplosion(p.x, p.y, 0.78);
            this.addShake(5);
          } else {
            this.spawnParticle('spark', p.x, p.y, 40, -60, 5, 0.22, '#FB923C');
          }
        }
      } else {
        for (const e of this.enemies) {
          if (!e.active) continue;
          const halfW = e.width * 0.48;
          const topY = e.y - e.height;
          if (p.x >= e.x - halfW && p.x <= e.x + halfW && p.y >= topY && p.y <= e.y + 8) {
            p.active = false;
            if (p.splashRadius > 0) {
              if (p.kind === 'flak') {
                this.spawnParticle('flakcloud', p.x, p.y, -15, 0, 26, 0.34, '#334155');
              } else {
                this.spawnExplosion(p.x, p.y, p.kind === 'mortar' ? 1.15 : 0.78);
              }
              this.spawnShockRing(p.x, p.y, p.splashRadius * 0.85, p.kind === 'mortar' ? '#FDE047' : '#FB923C');
              audio.playExplosion(p.kind === 'mortar');
              for (const other of this.enemies) {
                if (!other.active) continue;
                const d = Math.hypot(other.x - p.x, other.y - other.height * 0.5 - p.y);
                if (d <= p.splashRadius) {
                  if (p.kind === 'mortar' && !other.isBoss) other.stunTimer = Math.max(other.stunTimer, 0.8);
                  this.damageEnemy(other, other === e ? p.dmg : p.dmg * 0.65, p.isCrit, other !== e, p.kind);
                }
              }
            } else {
              for (let s = 0; s < 3; s++) {
                this.spawnParticle('spark', p.x, p.y, -40 - Math.random() * 90, -50 - Math.random() * 80, 3.6, 0.18, p.color);
              }
              this.damageEnemy(e, p.dmg, p.isCrit, false, p.kind);
            }
            break;
          }
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      if (pt.kind === 'debris' || pt.kind === 'casing') pt.vy += 490 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
    }
  }

  private updateTexts(dt: number): void {
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.max(0, 1 - dt * 2.2);
    }
  }

  private updateOrbs(dt: number): void {
    for (const o of this.orbs) {
      if (!o.active) continue;
      o.t += dt * 2.0;
      if (o.t >= 1) {
        o.active = false;
        this.cb.onScrapEarned(o.amount);
        audio.playScrapClink();
      }
    }
  }

  // ============== POOL SPAWNERS ==============

  private spawnProjectile(
    fromEnemy: boolean,
    kind: Projectile['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    dmg: number,
    isCrit: boolean,
    splashRadius: number,
    targetRef: EnemyEntity | null,
    color: string
  ): void {
    const p = this.projectiles.find((slot) => !slot.active);
    if (!p) return;
    p.active = true;
    p.fromEnemy = fromEnemy;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.dmg = dmg;
    p.isCrit = isCrit;
    p.splashRadius = splashRadius;
    p.life = kind === 'flame' ? 0.55 : 2.6;
    p.targetRef = targetRef;
    p.color = color;
  }

  private spawnParticle(
    kind: Particle['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string
  ): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = kind;
    pt.x = x;
    pt.y = y;
    pt.vx = vx;
    pt.vy = vy;
    pt.size = size;
    pt.life = maxLife;
    pt.maxLife = maxLife;
    pt.color = color;
    pt.rot = Math.random() * Math.PI * 2;
    pt.vrot = (Math.random() - 0.5) * 14;
  }

  private spawnShellCasing(x: number, y: number): void {
    this.spawnParticle('casing', x, y, -70 - Math.random() * 55, -80 - Math.random() * 65, 3.2, 0.55, '#FCD34D');
  }

  private spawnShockRing(x: number, y: number, maxRadius: number, color: string): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = 'shockring';
    pt.x = x;
    pt.y = y;
    pt.vx = 0;
    pt.vy = 0;
    pt.size = maxRadius;
    pt.life = 0.28;
    pt.maxLife = 0.28;
    pt.color = color;
    pt.rot = 0;
    pt.vrot = 0;
  }

  private spawnExplosion(x: number, y: number, scale: number): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = 'explosion';
    pt.x = x;
    pt.y = y;
    pt.vx = -25;
    pt.vy = -8;
    pt.size = 66 * scale;
    pt.life = 0.36;
    pt.maxLife = 0.36;
    pt.color = '#FF8C1A';
    pt.rot = Math.random() * Math.PI * 2;
    pt.vrot = 1.8;
  }

  private spawnBeam(x1: number, y1: number, x2: number, y2: number, color: string): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = 'beam';
    pt.x = x1;
    pt.y = y1;
    pt.x2 = x2;
    pt.y2 = y2;
    pt.vx = 0;
    pt.vy = 0;
    pt.size = 7;
    pt.life = 0.18;
    pt.maxLife = 0.18;
    pt.color = color;
    pt.rot = 0;
    pt.vrot = 0;
  }

  private spawnLightning(x1: number, y1: number, x2: number, y2: number, color: string): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = 'lightning';
    pt.x = x1;
    pt.y = y1;
    pt.x2 = x2;
    pt.y2 = y2;
    pt.vx = 0;
    pt.vy = 0;
    pt.size = 4;
    pt.life = 0.20;
    pt.maxLife = 0.20;
    pt.color = color;
    pt.rot = Math.random() * 100;
    pt.vrot = 0;
  }

  private spawnSkyBeam(x: number, targetY: number, color: string): void {
    const pt = this.particles.find((slot) => !slot.active);
    if (!pt) return;
    pt.active = true;
    pt.kind = 'skybeam';
    pt.x = x;
    pt.y = 0;
    pt.x2 = x;
    pt.y2 = targetY;
    pt.vx = 0;
    pt.vy = 0;
    pt.size = 24;
    pt.life = 0.38;
    pt.maxLife = 0.38;
    pt.color = color;
    pt.rot = 0;
    pt.vrot = 0;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    const t = this.texts.find((slot) => !slot.active);
    if (!t) return;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -52;
    t.text = text;
    t.color = color;
    t.scale = scale;
    t.life = 0.88;
    t.maxLife = 0.88;
  }

  private spawnScrapOrb(x: number, y: number, amount: number): void {
    const o = this.orbs.find((slot) => !slot.active);
    if (!o) {
      this.cb.onScrapEarned(amount);
      return;
    }
    o.active = true;
    o.startX = x;
    o.startY = y;
    o.ctrlX = x * 0.5 + (Math.random() - 0.5) * 90;
    o.ctrlY = Math.min(y - 90, 60);
    o.t = 0;
    o.amount = amount;
  }

  private addShake(mag: number): void {
    if (!this.state.settings.screenShake) return;
    this.shakeMag = Math.min(13, Math.max(this.shakeMag, mag));
  }

  // ============== 60 FPS RENDERER ==============

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.camZoom !== 1.0) {
      ctx.translate(this.width * 0.5, this.height * 0.6);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.width * 0.5, -this.height * 0.6);
    }
    if (this.shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shakeMag, (Math.random() - 0.5) * this.shakeMag);
    }

    this.renderParallaxBackground(ctx);
    this.renderBiomeWeather(ctx);
    this.renderParticles(ctx, false);
    this.renderConvoy(ctx);
    this.renderEnemies(ctx);
    this.renderSupplyDrone(ctx);
    this.renderProjectiles(ctx);
    this.renderParticles(ctx, true);

    if (this.empWaveAlpha > 0) {
      const empImg = sprites.get('vfx_emp');
      const rigX = this.carSlots[0]?.x || this.width * 0.45;
      ctx.save();
      ctx.globalAlpha = this.empWaveAlpha;
      ctx.globalCompositeOperation = 'lighter';
      if (empImg) {
        const d = this.empWaveRadius * 2;
        ctx.drawImage(empImg, rigX - this.empWaveRadius, this.roadY - 35 - this.empWaveRadius, d, d);
      } else {
        ctx.strokeStyle = this.empWaveColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(rigX, this.roadY - 35, this.empWaveRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    this.renderOrbs(ctx);
    this.renderTexts(ctx);

    if (this.nitroTimer > 0) this.renderNitroSpeedLines(ctx);
    if (this.bossWarningTimer > 0) this.renderBossWarningStrobe(ctx);
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 150, ${this.screenFlash * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }

  private renderParallaxBackground(ctx: CanvasRenderingContext2D): void {
    const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
    const skyMap: Record<string, SpriteKey> = {
      canyon: 'bg_canyon_sky',
      coastal: 'bg_coastal_sky',
      dustbowl: 'bg_dustbowl_sky',
      volcanic: 'bg_volcanic_sky',
      tundra: 'bg_tundra_sky',
      neon: 'bg_neon_sky',
      orbital: 'bg_orbital_sky',
      stratosphere: 'bg_stratosphere_sky'
    };
    const skyImg = sprites.get(skyMap[biome.id] || 'bg_canyon_sky');
    const skyH = Math.floor(this.height * 0.72);
    if (skyImg && skyImg.naturalWidth > 0) {
      const tileW = Math.ceil((skyImg.naturalWidth / skyImg.naturalHeight) * skyH);
      const off = Math.floor((this.scrollSky / 1024) * tileW) % tileW;
      for (let x = -off; x < this.width + tileW; x += tileW) {
        ctx.drawImage(skyImg, x, 0, tileW + 1, skyH);
      }
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, skyH);
      g.addColorStop(0, biome.skyTop);
      g.addColorStop(1, biome.skyBottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, skyH);
    }

    const mesasImg = sprites.get('bg_canyon_mesas');
    if (mesasImg && mesasImg.naturalWidth > 0 && (biome.id === 'canyon' || biome.id === 'dustbowl' || biome.id === 'volcanic')) {
      const mh = Math.floor(this.height * 0.56);
      const tileW = Math.ceil((mesasImg.naturalWidth / mesasImg.naturalHeight) * mh);
      const off = Math.floor((this.scrollMesas / 1024) * tileW) % tileW;
      ctx.save();
      if (biome.id === 'volcanic') ctx.globalAlpha = 0.65;
      if (biome.id === 'dustbowl') ctx.globalAlpha = 0.78;
      for (let x = -off; x < this.width + tileW; x += tileW) {
        ctx.drawImage(mesasImg, x, this.roadY - mh + 18, tileW + 1, mh);
      }
      ctx.restore();
    }

    const roadImg = sprites.get('bg_canyon_highway');
    const roadDrawH = Math.floor(this.height * 0.44);
    const roadTop = this.height - roadDrawH;
    if (roadImg && roadImg.naturalWidth > 0) {
      const tileW = Math.ceil((roadImg.naturalWidth / roadImg.naturalHeight) * roadDrawH);
      const off = Math.floor((this.scrollRoad / 1024) * tileW) % tileW;
      for (let x = -off; x < this.width + tileW; x += tileW) {
        ctx.drawImage(roadImg, x, roadTop, tileW + 1, roadDrawH);
      }
    } else {
      ctx.fillStyle = biome.roadTint;
      ctx.fillRect(0, this.roadY - 26, this.width, this.height - this.roadY + 26);
    }

    // Passing highway sector signpost for kinetic sense of speed!
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(this.milepostX, this.roadY - 46, 3, 22);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(this.milepostX - 9, this.roadY - 54, 21, 10);
    ctx.fillStyle = '#111827';
    ctx.font = '900 7px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`S${this.state.stage}`, this.milepostX + 1.5, this.roadY - 46.5);
    ctx.restore();

    if (this.state.settings.theme === 'dark') {
      ctx.fillStyle = 'rgba(10, 18, 34, 0.22)';
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private renderBiomeWeather(ctx: CanvasRenderingContext2D): void {
    const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
    ctx.save();
    for (const m of this.weather) {
      ctx.globalAlpha = m.alpha;
      if (biome.weather === 'snow') ctx.fillStyle = '#FFFFFF';
      else if (biome.weather === 'ash') ctx.fillStyle = '#FB923C';
      else if (biome.weather === 'sparks') ctx.fillStyle = '#38BDF8';
      else if (biome.weather === 'stars') ctx.fillStyle = '#FEF08A';
      else if (biome.weather === 'spray') ctx.fillStyle = '#E0F2FE';
      else ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSpinningWheelRim(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
    ctx.restore();
  }

  private renderConvoy(ctx: CanvasRenderingContext2D): void {
    const nitroOn = this.nitroTimer > 0;
    const vis = this.carSlots.filter((s) => s.width > 0);

    // Articulated flexible steel towing hitches bouncing smoothly between cars!
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < vis.length - 1; i++) {
      const f = vis[i];
      const b = vis[i + 1];
      const bf = Math.sin(this.animTime * 15 + i * 1.3) * 1.4;
      const bb = Math.sin(this.animTime * 15 + (i + 1) * 1.3) * 1.4;
      ctx.beginPath();
      ctx.moveTo(b.x + b.width * 0.44, this.roadY - 11 + bb);
      ctx.lineTo(f.x - f.width * 0.44, this.roadY - 11 + bf);
      ctx.stroke();
    }

    for (let i = vis.length - 1; i >= 0; i--) {
      const slot = vis[i];
      const unitState = this.state.units[slot.id];
      const vTier =
        slot.id === 'rig'
          ? Math.min(3, Math.max(getVisualTier(unitState.level), this.state.chassisTier))
          : getVisualTier(unitState.level);
      const bounce = Math.sin(this.animTime * (nitroOn ? 25 : 15) + i * 1.3) * (nitroOn ? 2.6 : 1.4);
      const dropOffset = slot.dropTween > 0 ? -Math.abs(Math.sin(slot.dropTween * Math.PI * 1.5)) * 44 * slot.dropTween : 0;
      const drawY = slot.y + bounce + dropOffset;

      ctx.fillStyle = 'rgba(12, 16, 22, 0.40)';
      ctx.beginPath();
      ctx.ellipse(slot.x, this.roadY + 2, slot.width * 0.46, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Headlight warm beam cone from Flagship Rig!
      if (slot.id === 'rig') {
        ctx.save();
        const lg = ctx.createLinearGradient(slot.x + slot.width * 0.44, drawY - 18, slot.x + slot.width * 0.44 + 62, drawY - 10);
        lg.addColorStop(0, 'rgba(255, 240, 170, 0.42)');
        lg.addColorStop(1, 'rgba(255, 240, 170, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(slot.x + slot.width * 0.44, drawY - 22);
        ctx.lineTo(slot.x + slot.width * 0.44 + 62, drawY - 34);
        ctx.lineTo(slot.x + slot.width * 0.44 + 62, drawY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (nitroOn && (i === 0 || i === vis.length - 1)) {
        const nitroImg = sprites.get('vfx_nitro');
        if (nitroImg) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const flW = 58 + Math.sin(this.animTime * 48 + i) * 12;
          ctx.drawImage(nitroImg, slot.x - slot.width * 0.5 - flW + 10, drawY - slot.height * 0.54, flW, 34);
          ctx.restore();
        }
      }

      const hullKey: SpriteKey =
        slot.id === 'rig'
          ? vTier >= 3
            ? 'rig_t3'
            : vTier === 2
              ? 'rig_t2'
              : 'rig_t1'
          : (`car_${slot.id}` as SpriteKey);

      const hullImg = sprites.get(hullKey);
      ctx.save();
      ctx.translate(slot.x, drawY);
      if (Math.abs(slot.pitchSpring) > 0.002) ctx.rotate(slot.pitchSpring);
      if (hullImg && hullImg.naturalWidth > 0) {
        ctx.drawImage(hullImg, -slot.width * 0.5, -slot.height, slot.width, slot.height);
      }

      const wheelY = -slot.height * 0.19;
      const wr = Math.max(3.5, slot.height * 0.11);
      if (slot.id === 'rig') {
        this.drawSpinningWheelRim(ctx, -slot.width * 0.28, wheelY, wr, this.wheelPhase);
        this.drawSpinningWheelRim(ctx, slot.width * 0.26, wheelY, wr, this.wheelPhase + 0.8);
      } else {
        this.drawSpinningWheelRim(ctx, -slot.width * 0.26, wheelY, wr, this.wheelPhase + i);
        this.drawSpinningWheelRim(ctx, slot.width * 0.18, wheelY, wr, this.wheelPhase + i + 0.7);
      }

      if (slot.id !== 'rig' && vTier >= 2) {
        ctx.fillStyle = vTier === 3 ? '#22D3EE' : '#F59E0B';
        ctx.fillRect(-slot.width * 0.28, -slot.height * 0.45, slot.width * 0.56, 3);
      }
      ctx.restore();

      // Rotating roof turret on cars that mount separate Nano Banana turret sprites
      const turretKey: SpriteKey | null =
        slot.id === 'rig'
          ? 'turret_autocannon'
          : slot.id === 'gatling'
            ? 'turret_gatling'
            : slot.id === 'missile'
              ? 'turret_missile'
              : slot.id === 'railgun'
                ? 'turret_railgun'
                : null;

      if (turretKey) {
        const tImg = sprites.get(turretKey);
        if (tImg && tImg.naturalWidth > 0) {
          const mountX = slot.id === 'rig' ? slot.x - slot.width * 0.22 : slot.x - slot.width * 0.06;
          const mountY = drawY - slot.height * (slot.id === 'rig' ? 0.84 : 0.78);
          const tw = slot.width * (slot.id === 'railgun' ? 0.72 : 0.58);
          const th = (tImg.naturalHeight / tImg.naturalWidth) * tw;

          ctx.save();
          ctx.translate(mountX, mountY);
          const clampedAngle = Math.max(-1.15, Math.min(0.45, slot.turretAngle));
          ctx.rotate(clampedAngle);
          ctx.drawImage(tImg, -tw * 0.36 - slot.recoil, -th * 0.62, tw, th);

          if (slot.muzzleTimer > 0) {
            const muz = sprites.get('vfx_muzzle');
            if (muz) {
              ctx.globalCompositeOperation = 'lighter';
              ctx.drawImage(muz, tw * 0.56 - slot.recoil, -16, 36, 28);
            }
          }
          ctx.restore();
        }
      } else if (slot.muzzleTimer > 0) {
        // Muzzle flare for self-turreted Blender cars (Flamer, Flak, Mortar, Tesla, Cryo, Orbital)
        const muz = sprites.get('vfx_muzzle');
        if (muz) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(muz, slot.x + slot.width * 0.28, drawY - slot.height * 0.88, 30, 24);
          ctx.restore();
        }
      }
    }

    // Orbiting Repair Drone
    if (this.state.units.repair?.unlocked) {
      const lead = this.carSlots[0];
      const droneImg = sprites.get('repair_drone');
      const dx = (lead?.x || 140) - 36 + Math.cos(this.repairDronePhase) * 34;
      const dy = this.roadY - 74 + Math.sin(this.repairDronePhase * 1.7) * 9;
      if (droneImg) ctx.drawImage(droneImg, dx - 22, dy - 15, 44, 30);
      if (lead && Math.sin(this.animTime * 9) > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(dx + 8, dy + 6);
        ctx.lineTo(lead.x, this.roadY - 26);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Cyan Hex-Shield Dome
    if (this.shield > 0 && this.carSlots[0]) {
      const lead = this.carSlots[0];
      const shieldImg = sprites.get('vfx_shield');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.95, 0.52 + Math.sin(this.animTime * 5) * 0.1 + this.shieldHitPulse * 0.38);
      if (shieldImg) ctx.drawImage(shieldImg, lead.x - 16, this.roadY - 84, 88, 96);
      ctx.restore();
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (!e.active) continue;
      const spriteKey: SpriteKey = e.isBoss ? (e.type as SpriteKey) : (`enemy_${e.type}` as SpriteKey);
      const img = sprites.get(spriteKey);

      ctx.fillStyle = 'rgba(12, 16, 22, 0.36)';
      ctx.beginPath();
      ctx.ellipse(e.x, this.roadY + 3, e.width * 0.42, e.isAir ? 4 : 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const sxScale = 1 - e.hitSquash * 0.075;
      const syScale = 1 + e.hitSquash * 0.065;

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale((e.fromRear ? -1 : 1) * sxScale, syScale);

      if (e.isElite) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, -e.height * 0.5, e.width * 0.54, e.height * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (img && img.naturalWidth > 0) {
        ctx.drawImage(img, -e.width * 0.5, -e.height, e.width, e.height);
        if (e.hitFlash > 0) {
          const amber = sprites.getAmberFlash(spriteKey);
          if (amber) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.36;
            ctx.drawImage(amber, -e.width * 0.5, -e.height, e.width, e.height);
            ctx.restore();
          }
        }
      }

      // Dynamic spinning circular saw-blade highlight on Armored Rammer!
      if (e.type === 'rammer') {
        this.drawSpinningWheelRim(ctx, -e.width * 0.36, -e.height * 0.44, 10, this.animTime * -22);
      } else if (!e.isAir && e.type !== 'mech' && e.type !== 'boss_behemoth' && !e.isBoss) {
        this.drawSpinningWheelRim(ctx, -e.width * 0.22, -e.height * 0.2, 4.5, e.wheelAngle);
        this.drawSpinningWheelRim(ctx, e.width * 0.22, -e.height * 0.2, 4.5, e.wheelAngle + 0.9);
      }

      // Glowing front shield arc on Shielded APC!
      if (e.type === 'apc') {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-e.width * 0.46, -e.height * 0.5, e.height * 0.48, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
      }

      // Spinning rotor blur on Gunship & Jammer Drone
      if (e.type === 'gunship' || e.type === 'jammer') {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = 2.5;
        const rw = 16 + Math.sin(this.animTime * 45) * 14;
        ctx.beginPath();
        ctx.moveTo(-rw, -e.height - 2);
        ctx.lineTo(rw, -e.height - 2);
        ctx.stroke();
      }
      ctx.restore();

      // Cryo Frosted Ice Aura
      if (e.slowTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.height * 0.5, e.width * 0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Boss Telegraphed Siege Cannon Laser & Charge Orb
      if (e.isBoss && e.siegeTelegraph > 0) {
        const pulse = 0.55 + 0.45 * Math.sin(this.animTime * 28);
        const mx = e.x - e.width * 0.42;
        const my = e.y - e.height * 0.55;
        const lead = this.carSlots[0];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (lead) {
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.45})`;
          ctx.lineWidth = 3 + pulse * 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(lead.x, this.roadY - 26);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const rad = 12 + (1.55 - e.siegeTelegraph) * 10;
        const g = ctx.createRadialGradient(mx, my, 2, mx, my, rad);
        g.addColorStop(0, '#FEF08A');
        g.addColorStop(0.5, '#F97316');
        g.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (e.stunTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.height * 0.5, e.width * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!e.isBoss && (e.hp < e.maxHp || e.isElite)) {
        const bw = Math.max(40, e.width * 0.68);
        const bx = e.x - bw * 0.5;
        const by = e.y - e.height - 10;
        ctx.fillStyle = 'rgba(12, 18, 28, 0.9)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = e.isElite ? '#F59E0B' : '#EF4444';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }
  }

  private renderSupplyDrone(ctx: CanvasRenderingContext2D): void {
    if (!this.supplyDrone.active) return;
    const x = this.supplyDrone.x;
    const y = this.supplyDrone.y + Math.sin(this.supplyDrone.bob) * 6;
    const img = sprites.get('supply_drone');
    const pulse = 1 + Math.sin(this.animTime * 8) * 0.14;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, y, 38 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    if (img) ctx.drawImage(img, x - 38, y - 25, 76, 50);

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x - 32, y - 43, 64, 17);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x - 32, y - 43, 64, 17);
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUPPLY!', x, y - 31);
    ctx.restore();
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      if (p.kind === 'missile') {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-8, -2.8, 16, 5.6);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(5, -2.8, 4.5, 5.6);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(-9, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(2, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'mortar') {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'boss_siege') {
        ctx.fillStyle = '#FEF08A';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'rail') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 9;
        ctx.fillRect(-12, -2.6, 24, 5.2);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-9, -1.9, 18, 3.8);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D, foreground: boolean): void {
    const expImg = sprites.get('vfx_explosion');
    ctx.save();
    for (const pt of this.particles) {
      if (!pt.active) continue;
      const isFg = pt.kind !== 'dust' && pt.kind !== 'smoke';
      if (isFg !== foreground) continue;

      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;

      if (pt.kind === 'explosion' && expImg) {
        const s = pt.size * (1.28 - alpha * 0.45);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.drawImage(expImg, -s * 0.5, -s * 0.5, s, s);
        ctx.restore();
      } else if (pt.kind === 'flakcloud') {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.1 - alpha * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 0.45 * alpha, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'shockring') {
        const r = Math.max(4, pt.size * (1 - alpha));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 5.5 * alpha);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (pt.kind === 'lightning') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.2 * alpha;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        const segs = 5;
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const jx = pt.x + (pt.x2 - pt.x) * f + Math.sin(pt.rot + i * 7.3) * 14;
          const jy = pt.y + (pt.y2 - pt.y) * f + Math.cos(pt.rot + i * 5.1) * 14;
          ctx.lineTo(jx, jy);
        }
        ctx.lineTo(pt.x2, pt.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4 * alpha;
        ctx.stroke();
        ctx.restore();
      } else if (pt.kind === 'skybeam') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const w = pt.size * alpha;
        const g = ctx.createLinearGradient(pt.x - w, 0, pt.x + w, 0);
        g.addColorStop(0, 'rgba(253,224,71,0)');
        g.addColorStop(0.5, pt.color);
        g.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = g;
        ctx.fillRect(pt.x - w, 0, w * 2, pt.y2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(pt.x - w * 0.28, 0, w * 0.56, pt.y2);
        ctx.restore();
      } else if (pt.kind === 'beam') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.size * alpha;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x2, pt.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.8, pt.size * 0.36 * alpha);
        ctx.stroke();
        ctx.restore();
      } else if (pt.kind === 'casing') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-3, -1.3, 6, 2.6);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'dust' ? 1.45 - alpha * 0.5 : alpha), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderOrbs(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const o of this.orbs) {
      if (!o.active) continue;
      const t = o.t;
      const inv = 1 - t;
      const x = inv * inv * o.startX + 2 * inv * t * o.ctrlX + t * t * 54;
      const y = inv * inv * o.startY + 2 * inv * t * o.ctrlY + t * t * 24;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      if (!t.active) continue;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.7);
      const pop = t.life > t.maxLife * 0.8 ? 1.18 : 1.0;
      ctx.globalAlpha = alpha;
      const px = Math.round(14 * t.scale * pop);
      ctx.font = `900 ${px}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = 'rgba(12, 18, 28, 0.94)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  private renderNitroSpeedLines(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 200, 92, 0.5)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 9; i++) {
      const y = ((i * 49 + this.animTime * 95) % (this.height - 40)) + 20;
      const x = this.width - ((this.animTime * 960 + i * 130) % (this.width + 140));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 82, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderBossWarningStrobe(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 16);
    ctx.save();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + pulse * 0.16})`;
    ctx.fillRect(0, 0, this.width, this.height);
    const by = this.height * 0.42;
    ctx.fillStyle = 'rgba(12, 18, 28, 0.92)';
    ctx.fillRect(0, by - 26, this.width, 52);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, by - 26, this.width, 4);
    ctx.fillRect(0, by + 22, this.width, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.state.stage === 100 ? '⚠ OMEGA SKY-CITADEL FINALE ⚠' : '⚠ COLOSSAL CHASE BOSS DETECTED ⚠', this.width * 0.5, by + 7);
    ctx.restore();
  }
}
