import {
  BIOMES,
  CONVOY_UNITS,
  ENEMY_DEFS,
  getStageBaseEnemyDps,
  getStageBaseEnemyHp,
  getStageBaseScrap,
  getStageEnemyCount,
  getVisualTier,
  UNIT_MAP
} from '../config/gameData';
import { audio } from '../systems/audio';
import { sprites, type SpriteKey } from '../systems/sprites';
import type { ConvoyUnitId, EnemyTypeId, SaveState, UltimateId } from '../types';
import { computeConvoyStats, getUnitEffectiveDps, type ComputedStats } from './StatsCalculator';

interface EnemyEntity {
  active: boolean;
  type: EnemyTypeId;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  hp: number;
  maxHp: number;
  dps: number;
  fireCd: number;
  hitFlash: number;
  stunTimer: number;
  knockbackX: number;
  fromRear: boolean;
  animPhase: number;
  width: number;
  height: number;
  isBoss: boolean;
  isAir: boolean;
}

interface Projectile {
  active: boolean;
  fromEnemy: boolean;
  kind: 'bullet' | 'gatling' | 'missile' | 'rail' | 'enemy_shell' | 'enemy_laser';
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
  kind: 'dust' | 'spark' | 'smoke' | 'debris' | 'explosion' | 'emp' | 'beam';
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
}

export interface BattleHudSnapshot {
  stage: number;
  isBossStage: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossTimerSec: number;
  waveKilled: number;
  waveTotal: number;
  armor: number;
  maxArmor: number;
  shield: number;
  maxShield: number;
  nitroCharge: number; // 0..100
  nitroActive: boolean;
  nitroRemainSec: number;
  ultCooldowns: Record<UltimateId, number>;
  ultMaxCooldowns: Record<UltimateId, number>;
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
  onToast: (msg: string, tone?: 'info' | 'gold' | 'danger') => void;
}

const MAX_ENEMIES = 16;
const MAX_PROJECTILES = 160;
const MAX_PARTICLES = 220;
const MAX_TEXTS = 64;
const MAX_ORBS = 48;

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
  private animTime = 0;

  // Convoy runtime status
  private stats: ComputedStats;
  private armor = 240;
  private shield = 0;
  private shieldRegenDelay = 0;
  private invulnTimer = 0;

  // Nitro & Ultimates
  private nitroCharge = 35;
  private nitroTimer = 0;
  private ultCooldowns: Record<UltimateId, number> = { salvo: 0, emp: 0, repair: 0 };
  private readonly ultMaxCooldowns: Record<UltimateId, number> = { salvo: 28, emp: 38, repair: 32 };

  // Stage & Wave state
  private waveTotal = 5;
  private waveSpawned = 0;
  private waveKilled = 0;
  private spawnTimer = 0.6;
  private bossTimer = 45;
  private bossWarningTimer = 0;
  private activeBoss: EnemyEntity | null = null;
  private stageClearDelay = 0;

  // Camera shake & FX
  private shakeMag = 0;
  private screenFlash = 0;
  private empWaveRadius = 0;
  private empWaveAlpha = 0;

  // Supply Air-Drop Drone
  private supplyDrone: SupplyDroneEntity = { active: false, x: 0, y: 0, vx: 0, bob: 0 };
  private supplyCooldown = 26;

  // Convoy render slots
  private carSlots: ConvoyCarRenderSlot[] = [];
  private repairDronePhase = 0;

  // Pre-allocated object pools (60 FPS zero-GC)
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private orbs: ScrapOrb[] = [];

  private rafId = 0;
  private lastFrameMs = 0;
  private paused = false;

  constructor(canvas: HTMLCanvasElement, state: SaveState, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D context unavailable');
    this.ctx = context;
    this.state = state;
    this.cb = callbacks;

    this.initPools();
    this.stats = computeConvoyStats(this.state, false);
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
        x: 0,
        y: 0,
        baseY: 0,
        vx: 0,
        hp: 0,
        maxHp: 1,
        dps: 1,
        fireCd: 1,
        hitFlash: 0,
        stunTimer: 0,
        knockbackX: 0,
        fromRear: false,
        animPhase: 0,
        width: 68,
        height: 44,
        isBoss: false,
        isAir: false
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
      this.orbs.push({
        active: false,
        startX: 0,
        startY: 0,
        ctrlX: 0,
        ctrlY: 0,
        t: 0,
        amount: 0
      });
    }
  }

  public setStateRef(newState: SaveState): void {
    this.state = newState;
    this.recalcStats(true);
    this.rebuildConvoySlots();
    this.startStage(this.state.stage);
  }

  public recalcStats(refillVitals = false): void {
    const prevMaxArmor = Math.max(1, this.stats.maxArmor);
    const prevMaxShield = this.stats.maxShield;
    this.stats = computeConvoyStats(this.state, this.nitroTimer > 0);
    if (refillVitals) {
      this.armor = this.stats.maxArmor;
      this.shield = this.stats.maxShield;
    } else {
      const ratio = this.armor / prevMaxArmor;
      this.armor = Math.min(this.stats.maxArmor, Math.max(this.armor, Math.round(ratio * this.stats.maxArmor)));
      if (this.stats.maxShield > prevMaxShield) {
        this.shield += this.stats.maxShield - prevMaxShield;
      }
      this.shield = Math.min(this.stats.maxShield, this.shield);
    }
    this.rebuildConvoySlots();
  }

  public rebuildConvoySlots(): void {
    const unlockedIds: ConvoyUnitId[] = [];
    for (const def of CONVOY_UNITS) {
      if (this.state.units[def.id]?.unlocked) {
        unlockedIds.push(def.id);
      }
    }
    const existingMap = new Map(this.carSlots.map((s) => [s.id, s]));
    const count = unlockedIds.length;
    // Scale car spacing gracefully so 1..6 cars all stay clearly visible on portrait mobile!
    const compact = count >= 5 ? 0.78 : count === 4 ? 0.86 : 0.95;
    const rigW = 92 * compact;
    const carW = 68 * compact;
    const gap = 8 * compact;
    const leadX = Math.min(this.width * 0.56, Math.max(this.width * 0.44, 62 + (count - 1) * (carW + gap) + rigW * 0.5));

    const nextSlots: ConvoyCarRenderSlot[] = [];
    let cursorX = leadX;
    for (let i = 0; i < unlockedIds.length; i++) {
      const id = unlockedIds[i];
      const isRig = id === 'rig';
      const w = isRig ? rigW : carW;
      const h = isRig ? 56 * compact : 46 * compact;
      const prev = existingMap.get(id);
      nextSlots.push({
        id,
        x: cursorX,
        y: this.roadY,
        width: w,
        height: h,
        turretAngle: prev?.turretAngle ?? 0,
        recoil: prev?.recoil ?? 0,
        muzzleTimer: prev?.muzzleTimer ?? 0,
        fireTimer: prev?.fireTimer ?? Math.random() * 0.35
      });
      const nextW = i + 1 < unlockedIds.length ? carW : 0;
      cursorX -= w * 0.5 + gap + nextW * 0.5;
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
    this.roadY = Math.floor(this.height * 0.80);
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

  public startStage(stage: number): void {
    this.clearEnemies();
    this.activeBoss = null;
    this.waveTotal = getStageEnemyCount(stage);
    this.waveSpawned = 0;
    this.waveKilled = 0;
    this.stageClearDelay = 0;
    this.spawnTimer = 0.55;
    const isBoss = stage % 10 === 0;
    if (isBoss) {
      this.bossTimer = 45;
      this.bossWarningTimer = 2.2;
      audio.playBossWarning();
      this.cb.onToast(`COLOSSAL CHASE BOSS APPROACHING — STAGE ${stage}!`, 'danger');
    } else {
      this.bossWarningTimer = 0;
    }
  }

  private clearEnemies(): void {
    for (const e of this.enemies) e.active = false;
    for (const p of this.projectiles) if (p.fromEnemy) p.active = false;
  }

  // ============== PLAYER ACTIVE ACTIONS ==============

  public activateNitro(): boolean {
    if (this.nitroTimer > 0 || this.nitroCharge < 100) return false;
    this.nitroCharge = 0;
    this.stats = computeConvoyStats(this.state, true);
    this.nitroTimer = this.stats.nitroDurationSec;
    this.addShake(7);
    this.screenFlash = 0.35;
    audio.playNitroIgnite();
    audio.setNitroIntensity(true);
    this.spawnFloatingText(this.carSlots[0]?.x || 180, this.roadY - 75, 'NITRO OVERDRIVE!', '#FF8C1A', 1.35);
    this.cb.onNitroActivated();
    return true;
  }

  public triggerUltimate(id: UltimateId): boolean {
    if (this.ultCooldowns[id] > 0) return false;
    this.ultCooldowns[id] = this.ultMaxCooldowns[id];
    const rig = this.carSlots[0];
    const rx = rig ? rig.x : this.width * 0.45;

    if (id === 'salvo') {
      audio.playMissile();
      this.addShake(6);
      const dmg = Math.max(45, this.stats.totalDps * 4.5);
      // Launch 8 high-arc barrage missiles across screen
      let count = 0;
      for (const e of this.enemies) {
        if (!e.active) continue;
        for (let k = 0; k < 2; k++) {
          this.spawnProjectile(false, 'missile', rx - 20 - k * 14, this.roadY - 56, 180 + k * 40, -190 - k * 30, dmg * 0.65, true, 65, e, '#FF6B2B');
          count++;
        }
      }
      if (count === 0) {
        for (let k = 0; k < 5; k++) {
          this.spawnProjectile(false, 'missile', rx - 10, this.roadY - 58, 220 + k * 25, -170 - k * 22, dmg, true, 70, null, '#FF6B2B');
        }
      }
      this.spawnFloatingText(rx, this.roadY - 88, 'MISSILE SALVO!', '#FF5E2B', 1.3);
    } else if (id === 'emp') {
      audio.playEmpBlast();
      this.addShake(8);
      this.empWaveRadius = 18;
      this.empWaveAlpha = 1.0;
      const empDmg = Math.max(25, this.stats.totalDps * 2.2);
      for (const e of this.enemies) {
        if (!e.active) continue;
        e.stunTimer = Math.max(e.stunTimer, 4.8);
        this.damageEnemy(e, empDmg, false, true);
      }
      this.spawnFloatingText(rx + 25, this.roadY - 88, 'EMP PULSE — STUNNED!', '#22D3EE', 1.25);
    } else if (id === 'repair') {
      audio.playUpgrade();
      const healAmt = Math.round(this.stats.maxArmor * 0.48);
      this.armor = Math.min(this.stats.maxArmor, this.armor + healAmt);
      this.shield = this.stats.maxShield;
      this.invulnTimer = 4.5;
      this.spawnFloatingText(rx, this.roadY - 82, `+${healAmt} ARMOR & SHIELD!`, '#22C55E', 1.25);
    }
    return true;
  }

  public refillArmorAndRetryBoss(): void {
    this.armor = this.stats.maxArmor;
    this.shield = this.stats.maxShield;
    this.invulnTimer = 3.0;
    this.bossTimer = 45;
    this.startStage(this.state.stage);
  }

  public getHudSnapshot(): BattleHudSnapshot {
    const now = Date.now();
    return {
      stage: this.state.stage,
      isBossStage: this.state.stage % 10 === 0,
      bossName: this.activeBoss ? ENEMY_DEFS[this.activeBoss.type].name : '',
      bossHp: this.activeBoss ? Math.max(0, this.activeBoss.hp) : 0,
      bossMaxHp: this.activeBoss ? this.activeBoss.maxHp : 1,
      bossTimerSec: Math.max(0, this.bossTimer),
      waveKilled: this.waveKilled,
      waveTotal: this.waveTotal,
      armor: Math.max(0, Math.round(this.armor)),
      maxArmor: Math.max(1, Math.round(this.stats.maxArmor)),
      shield: Math.max(0, Math.round(this.shield)),
      maxShield: Math.round(this.stats.maxShield),
      nitroCharge: Math.min(100, this.nitroCharge),
      nitroActive: this.nitroTimer > 0,
      nitroRemainSec: Math.max(0, this.nitroTimer),
      ultCooldowns: { ...this.ultCooldowns },
      ultMaxCooldowns: { ...this.ultMaxCooldowns },
      totalDps: this.stats.totalDps,
      bossWarningSec: Math.max(0, this.bossWarningTimer),
      supplyDroneActive: this.supplyDrone.active,
      hyperAmmoRemainSec: Math.max(0, (this.state.hyperAmmoUntil - now) / 1000),
      nitroFrenzyRemainSec: Math.max(0, (this.state.nitroFrenzyUntil - now) / 1000)
    };
  }

  private bindInput(): void {
    const handleTap = (clientX: number, clientY: number) => {
      audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // 1. Check Supply Air-Drop Drone tap first (generous mobile hit radius!)
      if (this.supplyDrone.active) {
        const dx = x - this.supplyDrone.x;
        const dy = y - this.supplyDrone.y;
        if (dx * dx + dy * dy < 54 * 54) {
          this.claimSupplyDrone();
          return;
        }
      }

      // 2. Manual tactical support tap shot toward tapped enemy (snappy active feedback!)
      let target: EnemyEntity | null = null;
      let bestDist = 999999;
      for (const e of this.enemies) {
        if (!e.active) continue;
        const dx = x - e.x;
        const dy = y - (e.y - e.height * 0.5);
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (target && this.carSlots[0]) {
        const rig = this.carSlots[0];
        const dmg = Math.max(6, this.stats.totalDps * 0.22);
        const tx = target.x;
        const ty = target.y - target.height * 0.45;
        const sx = rig.x + 10;
        const sy = rig.y - rig.height * 0.86;
        const ang = Math.atan2(ty - sy, tx - sx);
        this.spawnProjectile(false, 'bullet', sx, sy, Math.cos(ang) * 560, Math.sin(ang) * 560, dmg, false, 0, target, '#FFF176');
        audio.playAutocannon();
        this.nitroCharge = Math.min(100, this.nitroCharge + 1.4 * this.stats.nitroChargeMult);
      }
    };

    this.canvas.addEventListener('pointerdown', (ev) => {
      handleTap(ev.clientX, ev.clientY);
    });
  }

  public claimSupplyDrone(): void {
    if (!this.supplyDrone.active) return;
    const dx = this.supplyDrone.x;
    const dy = this.supplyDrone.y;
    this.supplyDrone.active = false;
    this.supplyCooldown = 42 + Math.random() * 18;
    audio.playUpgrade();

    const salvageBonus = 1 + (this.state.perks.economy_salvage || 0) * 0.20;
    const giveHyper = Math.random() < 0.45;
    if (giveHyper) {
      this.state.hyperAmmoUntil = Date.now() + 30_000;
      this.recalcStats(false);
      this.spawnFloatingText(dx, dy, '30s HYPER-AMMO FRENZY!', '#38BDF8', 1.3);
      this.cb.onSupplyClaimed('hyper', 0);
    } else {
      const scrapAmt = Math.max(40, Math.round(getStageBaseScrap(this.state.stage) * this.stats.scrapMult * 15 * salvageBonus));
      for (let i = 0; i < 6; i++) {
        this.spawnScrapOrb(dx + (Math.random() - 0.5) * 30, dy, Math.ceil(scrapAmt / 6));
      }
      this.spawnFloatingText(dx, dy, `+${scrapAmt} SUPPLY SCRAP!`, '#F59E0B', 1.3);
      this.cb.onSupplyClaimed('scrap', scrapAmt);
    }
    this.spawnExplosion(dx, dy, 0.7);
  }

  // ============== MAIN SIMULATION UPDATE ==============

  private update(dt: number, realDt: number): void {
    this.animTime += dt;
    this.state.stats.playTimeSec += realDt;

    // Refresh stats cleanly when timed buffs expire
    const nitroWasActive = this.nitroTimer > 0;
    if (this.nitroTimer > 0) {
      this.nitroTimer = Math.max(0, this.nitroTimer - dt);
      if (this.nitroTimer === 0 && nitroWasActive) {
        audio.setNitroIntensity(false);
        this.stats = computeConvoyStats(this.state, false);
      }
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.bossWarningTimer > 0) this.bossWarningTimer = Math.max(0, this.bossWarningTimer - realDt);
    if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - realDt * 24);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - realDt * 1.6);

    if (this.empWaveAlpha > 0) {
      this.empWaveRadius += dt * 460;
      this.empWaveAlpha = Math.max(0, this.empWaveAlpha - dt * 1.4);
    }

    // Cooldowns tick on sim clock
    for (const k of ['salvo', 'emp', 'repair'] as UltimateId[]) {
      if (this.ultCooldowns[k] > 0) {
        this.ultCooldowns[k] = Math.max(0, this.ultCooldowns[k] - dt);
      }
    }

    // Parallax scrolling speed
    const nitroSpeedMult = this.nitroTimer > 0 ? 2.15 : 1.0;
    this.scrollSky = (this.scrollSky + 16 * nitroSpeedMult * dt) % 1024;
    this.scrollMesas = (this.scrollMesas + 62 * nitroSpeedMult * dt) % 1024;
    this.scrollRoad = (this.scrollRoad + 225 * nitroSpeedMult * dt) % 1024;

    // Continuous Convoy Repair & Shield Recharge
    if (this.stats.healPerSec > 0 && this.armor < this.stats.maxArmor) {
      this.armor = Math.min(this.stats.maxArmor, this.armor + this.stats.healPerSec * dt);
    }
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.stats.maxShield > 0 && this.shield < this.stats.maxShield) {
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * 0.14 * dt);
    }

    // Wheel dust & exhaust particles
    this.emitConvoyAmbientVfx(dt, nitroSpeedMult);
    this.repairDronePhase += dt * 2.8;

    // Supply Air-Drop Drone logic
    this.updateSupplyDrone(dt);

    // Wave / Boss Spawning
    this.updateSpawning(dt);

    // Convoy Turrets AI & Firing
    this.updateConvoyWeapons(dt);

    // Enemies AI & Nitro Ramming
    this.updateEnemies(dt);

    // Projectiles, Particles, Floating Texts, Scrap Orbs
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.updateTexts(realDt);
    this.updateOrbs(realDt);

    // Stage Clear Check
    if (this.stageClearDelay > 0) {
      this.stageClearDelay -= realDt;
      if (this.stageClearDelay <= 0) {
        const cleared = this.state.stage;
        const wasBoss = cleared % 10 === 0;
        this.state.stage += 1;
        if (this.state.stage > this.state.highestStage) {
          this.state.highestStage = this.state.stage;
        }
        // Small armor top-up between stages so momentum stays crisp
        this.armor = Math.min(this.stats.maxArmor, this.armor + this.stats.maxArmor * 0.25);
        this.cb.onStageCleared(cleared, wasBoss);
        this.startStage(this.state.stage);
      }
    }
  }

  private emitConvoyAmbientVfx(dt: number, speedMult: number): void {
    if (Math.random() < dt * 24 * speedMult) {
      const slot = this.carSlots[Math.floor(Math.random() * this.carSlots.length)];
      if (slot) {
        this.spawnParticle('dust', slot.x - slot.width * 0.28, this.roadY - 2, -95 * speedMult - Math.random() * 40, -14 - Math.random() * 18, 7 + Math.random() * 7, 0.42, 'rgba(218, 178, 132, 0.65)');
      }
    }
    const rig = this.carSlots[0];
    if (rig && Math.random() < dt * (this.nitroTimer > 0 ? 35 : 10)) {
      const col = this.nitroTimer > 0 ? '#FF9F1C' : 'rgba(95, 100, 108, 0.45)';
      this.spawnParticle('smoke', rig.x - rig.width * 0.14, rig.y - rig.height * 0.92, -75 * speedMult, -28 - Math.random() * 16, this.nitroTimer > 0 ? 9 : 6, 0.5, col);
    }
  }

  private updateSupplyDrone(dt: number): void {
    if (this.supplyDrone.active) {
      this.supplyDrone.bob += dt * 4.2;
      this.supplyDrone.x += this.supplyDrone.vx * dt;
      if (this.supplyDrone.x < -70) {
        this.supplyDrone.active = false;
        this.supplyCooldown = 35 + Math.random() * 15;
      }
    } else {
      this.supplyCooldown -= dt;
      if (this.supplyCooldown <= 0) {
        this.supplyDrone.active = true;
        this.supplyDrone.x = this.width + 55;
        this.supplyDrone.y = Math.max(66, this.height * 0.24);
        this.supplyDrone.vx = -42;
        this.supplyDrone.bob = 0;
      }
    }
  }

  private updateSpawning(dt: number): void {
    const isBossStage = this.state.stage % 10 === 0;
    if (isBossStage) {
      if (this.bossWarningTimer > 0) return;
      if (this.waveSpawned === 0) {
        this.spawnBossForStage(this.state.stage);
        this.waveSpawned = 1;
      }
      if (this.activeBoss && this.activeBoss.active) {
        this.bossTimer -= dt;
        if (this.bossTimer <= 0) {
          // Boss escaped! Drop back 1 stage so player farms smoothly (idle-friendly!)
          this.cb.onBossFailed(this.state.stage);
          this.state.stage = Math.max(1, this.state.stage - 1);
          this.armor = this.stats.maxArmor;
          this.shield = this.stats.maxShield;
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
          this.spawnRaiderForStage(this.state.stage);
          this.waveSpawned++;
          this.spawnTimer = 1.05 + Math.random() * 0.65;
        }
      }
    }
  }

  private spawnBossForStage(stage: number): void {
    const cycle = Math.floor((stage / 10 - 1) % 3);
    const bossType: EnemyTypeId =
      cycle === 0 ? 'boss_juggernaut' : cycle === 1 ? 'boss_leviathan' : 'boss_drill';
    const def = ENEMY_DEFS[bossType];
    const e = this.enemies.find((slot) => !slot.active);
    if (!e) return;

    const baseHp = getStageBaseEnemyHp(stage);
    const baseDps = getStageBaseEnemyDps(stage);
    e.active = true;
    e.type = bossType;
    e.isBoss = true;
    e.isAir = def.isAir;
    e.width = def.width;
    e.height = def.height;
    e.x = this.width + def.width * 0.55;
    e.baseY = def.isAir ? this.roadY - 108 : this.roadY + 2;
    e.y = e.baseY;
    e.vx = -def.speed;
    e.maxHp = Math.round(baseHp * def.hpMult);
    e.hp = e.maxHp;
    e.dps = baseDps * def.dpsMult;
    e.fireCd = 1.6;
    e.hitFlash = 0;
    e.stunTimer = 0;
    e.knockbackX = 0;
    e.fromRear = false;
    e.animPhase = 0;
    this.activeBoss = e;

    if (!this.state.discoveredEnemies.includes(bossType)) {
      this.state.discoveredEnemies.push(bossType);
    }
  }

  private spawnRaiderForStage(stage: number): void {
    const e = this.enemies.find((slot) => !slot.active);
    if (!e) return;

    // Unlock enemy variety steadily from Stage 1 onward
    const pool: EnemyTypeId[] = ['buggy'];
    if (stage >= 2) pool.push('drone');
    if (stage >= 3) pool.push('rammer');
    if (stage >= 5) pool.push('artillery');
    if (stage >= 7) pool.push('mech');

    const type = pool[Math.floor(Math.random() * pool.length)];
    const def = ENEMY_DEFS[type];
    const baseHp = getStageBaseEnemyHp(stage);
    const baseDps = getStageBaseEnemyDps(stage);

    // Occasional rear flank ambush for fast buggies when convoy has room
    const canRear = type === 'buggy' && this.carSlots.length <= 3 && Math.random() < 0.16;

    e.active = true;
    e.type = type;
    e.isBoss = false;
    e.isAir = def.isAir;
    e.width = def.width;
    e.height = def.height;
    e.fromRear = canRear;
    e.x = canRear ? -55 : this.width + 48 + Math.random() * 35;
    e.baseY = def.isAir ? this.roadY - 96 - Math.random() * 44 : this.roadY + (Math.random() - 0.5) * 8;
    e.y = e.baseY;
    e.vx = canRear ? def.speed : -def.speed;
    e.maxHp = Math.max(12, Math.round(baseHp * def.hpMult));
    e.hp = e.maxHp;
    e.dps = baseDps * def.dpsMult;
    e.fireCd = 0.9 + Math.random() * 0.8;
    e.hitFlash = 0;
    e.stunTimer = 0;
    e.knockbackX = 0;
    e.animPhase = Math.random() * Math.PI * 2;

    if (!this.state.discoveredEnemies.includes(type)) {
      this.state.discoveredEnemies.push(type);
    }
  }

  private updateConvoyWeapons(dt: number): void {
    const rig = this.carSlots[0];
    if (!rig) return;

    for (const slot of this.carSlots) {
      if (slot.recoil > 0) slot.recoil = Math.max(0, slot.recoil - dt * 28);
      if (slot.muzzleTimer > 0) slot.muzzleTimer = Math.max(0, slot.muzzleTimer - dt);

      // Find nearest active enemy for turret tracking
      const target = this.pickTargetForCar(slot);
      if (target) {
        const tx = target.x;
        const ty = target.y - target.height * 0.45;
        const sx = slot.x;
        const sy = slot.y - slot.height * 0.82;
        const desired = Math.atan2(ty - sy, tx - sx);
        // Smooth turret rotation
        let diff = desired - slot.turretAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        slot.turretAngle += diff * Math.min(1, dt * 11);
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
      if (slot.id === 'gatling' && e.isAir) score += 160;
      if (slot.id === 'railgun' && (e.isBoss || e.type === 'mech')) score += 240;
      if (slot.id === 'missile' && (e.type === 'artillery' || e.isBoss)) score += 140;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private fireCarWeapon(slot: ConvoyCarRenderSlot, target: EnemyEntity, effectiveRof: number): void {
    const unitDps = getUnitEffectiveDps(this.state, slot.id, this.stats.globalDmgMult, this.stats.globalRofMult);
    let shotDmg = unitDps / Math.max(0.2, effectiveRof);
    const isCrit = Math.random() < this.stats.critChance;
    if (isCrit) shotDmg *= this.stats.critMult;
    if (target.isBoss) shotDmg *= this.stats.bossDmgMult;

    const sx = slot.x + Math.cos(slot.turretAngle) * 18;
    const sy = slot.y - slot.height * 0.80 + Math.sin(slot.turretAngle) * 18;
    const tx = target.x;
    const ty = target.y - target.height * 0.48;
    const ang = Math.atan2(ty - sy, tx - sx);

    slot.recoil = slot.id === 'railgun' ? 8 : slot.id === 'gatling' ? 3 : 5;
    slot.muzzleTimer = 0.09;

    if (slot.id === 'rig') {
      this.spawnProjectile(false, 'bullet', sx, sy, Math.cos(ang) * 520, Math.sin(ang) * 520, shotDmg, isCrit, 0, target, '#FBBF24');
      audio.playAutocannon();
    } else if (slot.id === 'gatling') {
      const spread = (Math.random() - 0.5) * 0.10;
      this.spawnProjectile(false, 'gatling', sx, sy + (Math.random() - 0.5) * 5, Math.cos(ang + spread) * 620, Math.sin(ang + spread) * 620, shotDmg, isCrit, 0, target, '#FDE047');
      audio.playGatling();
    } else if (slot.id === 'missile') {
      const splash = this.state.units.railgun.unlocked ? 78 : 58;
      this.spawnProjectile(false, 'missile', sx, sy - 6, 130, -185, shotDmg, isCrit, splash, target, '#FB923C');
      audio.playMissile();
    } else if (slot.id === 'railgun') {
      // Instant electromagnetic beam + piercing hit!
      audio.playRailgun();
      this.addShake(3.2);
      this.spawnBeam(sx, sy, tx, ty, isCrit ? '#67E8F9' : '#38BDF8');
      this.damageEnemy(target, shotDmg, isCrit, false);
    } else if (slot.id === 'repair') {
      // Welding drone micro-pulse
      this.spawnProjectile(false, 'bullet', sx, sy - 26, Math.cos(ang) * 460, Math.sin(ang) * 460, shotDmg, isCrit, 0, target, '#4ADE80');
    } else if (slot.id === 'shield') {
      // Plasma capacitor arc bolt
      this.spawnProjectile(false, 'rail', sx, sy - 10, Math.cos(ang) * 500, Math.sin(ang) * 500, shotDmg, isCrit, 28, target, '#22D3EE');
    }
  }

  private updateEnemies(dt: number): void {
    const rig = this.carSlots[0];
    const leadFrontX = rig ? rig.x + rig.width * 0.52 : this.width * 0.55;
    const rearSlot = this.carSlots[this.carSlots.length - 1];
    const tailRearX = rearSlot ? rearSlot.x - rearSlot.width * 0.5 : 30;

    for (const e of this.enemies) {
      if (!e.active) continue;
      e.animPhase += dt * (e.isAir ? 5.2 : 12);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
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
        if (e.x < stopX) {
          e.x += def.speed * dt;
        } else {
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 1.15;
            this.enemyAttack(e, tailRearX, this.roadY - 24);
          }
        }
      } else {
        const stopX = Math.min(this.width - e.width * 0.45, leadFrontX + def.range * 0.62);
        if (e.x > stopX) {
          e.x -= def.speed * dt;
        } else {
          // Hold engagement hover/pace
          e.x += Math.sin(e.animPhase * 0.35) * 14 * dt;
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = e.isBoss ? 1.35 : e.type === 'rammer' ? 0.75 : 1.3;
            this.enemyAttack(e, leadFrontX - 18, this.roadY - 26);
          }
        }
      }

      // Hover or road bounce
      e.y = e.isAir ? e.baseY + Math.sin(e.animPhase) * 8 : e.baseY + Math.sin(e.animPhase) * 1.4;

      // Nitro Overdrive Ramming Damage against frontline ground enemies!
      if (this.nitroTimer > 0 && !e.isAir && e.x < leadFrontX + 52 && e.x > leadFrontX - 20) {
        const ramDmg = this.stats.totalDps * 1.6 * dt;
        this.damageEnemy(e, ramDmg, false, false);
        e.knockbackX = 18;
      }

      // Dust behind ground enemies
      if (!e.isAir && Math.random() < dt * 8) {
        this.spawnParticle('dust', e.x + e.width * 0.25, this.roadY, 35, -10, 6, 0.35, 'rgba(180,150,120,0.55)');
      }
    }
  }

  private enemyAttack(e: EnemyEntity, targetX: number, targetY: number): void {
    const sx = e.fromRear ? e.x + e.width * 0.3 : e.x - e.width * 0.38;
    const sy = e.y - e.height * 0.55;
    if (e.type === 'rammer') {
      // Melee saw ram sparks!
      this.damageConvoy(e.dps * 0.75);
      this.spawnParticle('spark', targetX + 8, targetY, -60, -80, 5, 0.25, '#F97316');
      return;
    }
    const ang = Math.atan2(targetY - sy, targetX - sx);
    const spd = e.isBoss ? 320 : 360;
    const kind = e.isAir || e.type === 'boss_leviathan' ? 'enemy_laser' : 'enemy_shell';
    this.spawnProjectile(true, kind, sx, sy, Math.cos(ang) * spd, Math.sin(ang) * spd, e.dps * 1.15, false, 0, null, '#EF4444');
  }

  private damageConvoy(amount: number): void {
    if (this.invulnTimer > 0) return;
    let rem = amount;
    if (this.shield > 0) {
      this.shieldRegenDelay = 3.2;
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
      audio.playShieldHit();
      if (rem <= 0) return;
    }
    this.armor -= rem;
    this.addShake(2.2);
    if (this.armor <= 0) {
      // Emergency convoy hull repair & fallback 1 stage cleanly (idle-friendly, zero frustrating game-over dead-end!)
      this.armor = this.stats.maxArmor;
      this.shield = this.stats.maxShield;
      this.invulnTimer = 2.5;
      audio.playExplosion(true);
      this.addShake(8);
      if (this.state.stage % 10 === 0) {
        this.cb.onBossFailed(this.state.stage);
      }
      this.state.stage = Math.max(1, this.state.stage - 1);
      this.cb.onToast('Hull Breached! Emergency repair active — regrouping 1 stage back.', 'danger');
      this.startStage(this.state.stage);
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, isCrit: boolean, silentText: boolean): void {
    if (!e.active) return;
    e.hp -= dmg;
    e.hitFlash = 0.08;
    if (!e.isBoss && !e.fromRear) {
      e.knockbackX = Math.min(20, e.knockbackX + (isCrit ? 12 : 4));
    }

    if (this.nitroTimer === 0) {
      this.nitroCharge = Math.min(100, this.nitroCharge + (isCrit ? 1.8 : 0.9) * this.stats.nitroChargeMult);
    }

    if (!silentText && this.state.settings.floatingNumbers) {
      const display = dmg >= 1000 ? `${(dmg / 1000).toFixed(1)}K` : Math.max(1, Math.round(dmg)).toString();
      this.spawnFloatingText(
        e.x + (Math.random() - 0.5) * 24,
        e.y - e.height * 0.72,
        isCrit ? `${display}!` : display,
        isCrit ? '#FDE047' : '#FFFFFF',
        isCrit ? 1.25 : 0.92
      );
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    e.active = false;
    const isBoss = e.isBoss;
    if (isBoss) this.activeBoss = null;

    audio.playExplosion(isBoss);
    this.addShake(isBoss ? 12 : 3.5);
    this.spawnExplosion(e.x, e.y - e.height * 0.45, isBoss ? 1.9 : 0.95);

    // Debris sparks burst
    const debrisCount = isBoss ? 22 : 8;
    for (let i = 0; i < debrisCount; i++) {
      this.spawnParticle(
        'debris',
        e.x,
        e.y - e.height * 0.4,
        (Math.random() - 0.5) * 260,
        -120 - Math.random() * 190,
        4 + Math.random() * 5,
        0.55 + Math.random() * 0.35,
        i % 2 === 0 ? '#F97316' : '#475569'
      );
    }

    // Scrap & Tech Cores payout!
    const baseScrap = getStageBaseScrap(this.state.stage);
    const totalScrap = Math.max(4, Math.round(baseScrap * (isBoss ? 12 : 1) * this.stats.scrapMult));
    const orbsToSpawn = isBoss ? 8 : 3;
    const perOrb = Math.max(1, Math.ceil(totalScrap / orbsToSpawn));
    for (let i = 0; i < orbsToSpawn; i++) {
      this.spawnScrapOrb(e.x + (Math.random() - 0.5) * 28, e.y - e.height * 0.4, perOrb);
    }

    if (isBoss) {
      const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
      const cores = Math.floor(2 + this.state.stage / 10) + biome.coreBonus;
      this.cb.onCoresEarned(cores);
      this.spawnFloatingText(e.x, e.y - e.height, `BOSS DOWN! +${cores} CORES`, '#38BDF8', 1.4);
    }

    if (this.nitroTimer === 0) {
      this.nitroCharge = Math.min(100, this.nitroCharge + (isBoss ? 35 : 5.5) * this.stats.nitroChargeMult);
    }

    this.waveKilled++;
    this.cb.onEnemyKilled(e.type, isBoss);

    if (this.waveKilled >= this.waveTotal) {
      this.stageClearDelay = isBoss ? 1.15 : 0.55;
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

      if (p.kind === 'missile') {
        // Homing arc toward target!
        if (!p.targetRef || !p.targetRef.active) {
          p.targetRef = this.enemies.find((en) => en.active) || null;
        }
        if (p.targetRef) {
          const tx = p.targetRef.x;
          const ty = p.targetRef.y - p.targetRef.height * 0.45;
          const dx = tx - p.x;
          const dy = ty - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx += (dx / dist) * 1150 * dt;
          p.vy += (dy / dist) * 1150 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 440) {
            p.vx = (p.vx / spd) * 440;
            p.vy = (p.vy / spd) * 440;
          }
        }
        // Smoke trail
        if (Math.random() < dt * 35) {
          this.spawnParticle('smoke', p.x, p.y, -25, 0, 5, 0.28, 'rgba(235,235,235,0.65)');
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -60 || p.x > this.width + 80 || p.y < -80 || p.y > this.height + 40) {
        p.active = false;
        continue;
      }

      if (p.fromEnemy) {
        if (Math.abs(p.x - rigHitX) < 34 && Math.abs(p.y - (this.roadY - 26)) < 34) {
          p.active = false;
          this.damageConvoy(p.dmg);
          this.spawnParticle('spark', p.x, p.y, 40, -60, 5, 0.2, '#FB923C');
        }
      } else {
        for (const e of this.enemies) {
          if (!e.active) continue;
          const halfW = e.width * 0.48;
          const topY = e.y - e.height;
          if (p.x >= e.x - halfW && p.x <= e.x + halfW && p.y >= topY && p.y <= e.y + 8) {
            p.active = false;
            if (p.splashRadius > 0) {
              this.spawnExplosion(p.x, p.y, 0.72);
              audio.playExplosion(false);
              for (const other of this.enemies) {
                if (!other.active) continue;
                const d = Math.hypot(other.x - p.x, other.y - other.height * 0.5 - p.y);
                if (d <= p.splashRadius) {
                  this.damageEnemy(other, other === e ? p.dmg : p.dmg * 0.65, p.isCrit, other !== e);
                }
              }
            } else {
              this.spawnParticle('spark', p.x, p.y, -70, -70, 4, 0.18, p.color);
              this.damageEnemy(e, p.dmg, p.isCrit, false);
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
      if (pt.kind === 'debris') {
        pt.vy += 460 * dt;
      }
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
    }
  }

  private updateOrbs(dt: number): void {
    for (const o of this.orbs) {
      if (!o.active) continue;
      o.t += dt * 1.9;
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
    p.life = 2.6;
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
    pt.vrot = (Math.random() - 0.5) * 10;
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
    pt.size = 64 * scale;
    pt.life = 0.34;
    pt.maxLife = 0.34;
    pt.color = '#FF8C1A';
    pt.rot = Math.random() * Math.PI * 2;
    pt.vrot = 1.5;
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
    pt.size = 6;
    pt.life = 0.16;
    pt.maxLife = 0.16;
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
    t.vy = -42;
    t.text = text;
    t.color = color;
    t.scale = scale;
    t.life = 0.85;
    t.maxLife = 0.85;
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
    this.shakeMag = Math.min(12, Math.max(this.shakeMag, mag));
  }

  // ============== 60 FPS RENDERER ==============

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeMag > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Parallax Sky & Biome Backdrop
    this.renderParallaxBackground(ctx);

    // 2. Dust & Smoke behind vehicles
    this.renderParticles(ctx, false);

    // 3. Coupled Armored Convoy Fleet + Rotating Turrets + Repair Drones + Shield Dome
    this.renderConvoy(ctx);

    // 4. Rogue Mechanical Raiders & Colossal Chase Bosses
    this.renderEnemies(ctx);

    // 5. Supply Air-Drop Cargo Drone overhead
    this.renderSupplyDrone(ctx);

    // 6. Projectiles, Beams, Explosions & EMP Shockwave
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
      }
      ctx.restore();
    }

    // 7. Arcing Scrap Orbs to top-left HUD
    this.renderOrbs(ctx);

    // 8. Floating Combat Numbers
    this.renderTexts(ctx);

    // 9. Nitro speed lines & Boss Warning Strobes
    if (this.nitroTimer > 0) {
      this.renderNitroSpeedLines(ctx);
    }
    if (this.bossWarningTimer > 0) {
      this.renderBossWarningStrobe(ctx);
    }
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 150, ${this.screenFlash * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }

  private renderParallaxBackground(ctx: CanvasRenderingContext2D): void {
    const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];
    const skyKey: SpriteKey =
      biome.id === 'coastal'
        ? 'bg_coastal_sky'
        : biome.id === 'volcanic'
          ? 'bg_volcanic_sky'
          : biome.id === 'orbital'
            ? 'bg_orbital_sky'
            : 'bg_canyon_sky';

    const skyImg = sprites.get(skyKey);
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

    // Midground Canyon Mesas (shown vividly in Canyon, subtly silhouetted in Volcanic)
    const mesasImg = sprites.get('bg_canyon_mesas');
    if (mesasImg && mesasImg.naturalWidth > 0 && (biome.id === 'canyon' || biome.id === 'volcanic')) {
      const mh = Math.floor(this.height * 0.56);
      const tileW = Math.ceil((mesasImg.naturalWidth / mesasImg.naturalHeight) * mh);
      const off = Math.floor((this.scrollMesas / 1024) * tileW) % tileW;
      ctx.save();
      if (biome.id === 'volcanic') ctx.globalAlpha = 0.65;
      for (let x = -off; x < this.width + tileW; x += tileW) {
        ctx.drawImage(mesasImg, x, this.roadY - mh + 18, tileW + 1, mh);
      }
      ctx.restore();
    }

    // Foreground Armored Highway Road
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

    // Subtle dark-mode night tint for Night Ops theme (keeps daytime sprites super crisp!)
    if (this.state.settings.theme === 'dark') {
      ctx.fillStyle = 'rgba(12, 22, 38, 0.24)';
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private renderConvoy(ctx: CanvasRenderingContext2D): void {
    const nitroOn = this.nitroTimer > 0;

    // 1. Draw steel hitch couplers between adjacent war cars
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    for (let i = 0; i < this.carSlots.length - 1; i++) {
      const front = this.carSlots[i];
      const back = this.carSlots[i + 1];
      ctx.beginPath();
      ctx.moveTo(back.x + back.width * 0.44, this.roadY - 12);
      ctx.lineTo(front.x - front.width * 0.44, this.roadY - 12);
      ctx.stroke();
    }

    // 2. Draw each convoy car back-to-front so Flagship Rig overlaps front cleanly
    for (let i = this.carSlots.length - 1; i >= 0; i--) {
      const slot = this.carSlots[i];
      const unitState = this.state.units[slot.id];
      const vTier = slot.id === 'rig' ? Math.min(3, Math.max(getVisualTier(unitState.level), this.state.chassisTier)) : getVisualTier(unitState.level);
      const bounce = Math.sin(this.animTime * (nitroOn ? 24 : 15) + i * 1.3) * (nitroOn ? 2.4 : 1.3);
      const drawY = slot.y + bounce;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(15, 18, 24, 0.38)';
      ctx.beginPath();
      ctx.ellipse(slot.x, this.roadY + 2, slot.width * 0.46, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nitro jet flame shooting from rear of Flagship Rig & rear-most car!
      if (nitroOn && (i === 0 || i === this.carSlots.length - 1)) {
        const nitroImg = sprites.get('vfx_nitro');
        if (nitroImg) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const flW = 54 + Math.sin(this.animTime * 45 + i) * 10;
          const flH = 32;
          ctx.drawImage(nitroImg, slot.x - slot.width * 0.5 - flW + 10, drawY - slot.height * 0.52, flW, flH);
          ctx.restore();
        }
      }

      // Vehicle hull sprite
      const hullKey: SpriteKey =
        slot.id === 'rig'
          ? vTier >= 3
            ? 'rig_t3'
            : vTier === 2
              ? 'rig_t2'
              : 'rig_t1'
          : (`car_${slot.id}` as SpriteKey);

      const hullImg = sprites.get(hullKey);
      if (hullImg && hullImg.naturalWidth > 0) {
        ctx.drawImage(hullImg, slot.x - slot.width * 0.5, drawY - slot.height, slot.width, slot.height);
      }

      // Visual Tier 2 / Tier 3 upgrade trim badges on modular war cars
      if (slot.id !== 'rig' && vTier >= 2) {
        ctx.fillStyle = vTier === 3 ? '#22D3EE' : '#F59E0B';
        ctx.fillRect(slot.x - slot.width * 0.30, drawY - slot.height * 0.45, slot.width * 0.60, 3);
      }

      // Rotating Turret Sprite mounted on roof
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

          // Muzzle Flash Burst!
          if (slot.muzzleTimer > 0) {
            const muz = sprites.get('vfx_muzzle');
            if (muz) {
              ctx.globalCompositeOperation = 'lighter';
              ctx.drawImage(muz, tw * 0.56 - slot.recoil, -15, 32, 26);
            }
          }
          ctx.restore();
        }
      }
    }

    // 3. Orbiting Repair Drone(s) if Repair Drone Bay unlocked
    const repairSlot = this.carSlots.find((s) => s.id === 'repair');
    if (repairSlot) {
      const droneImg = sprites.get('repair_drone');
      const dx = repairSlot.x + Math.cos(this.repairDronePhase) * 34;
      const dy = this.roadY - 72 + Math.sin(this.repairDronePhase * 1.7) * 9;
      if (droneImg) {
        ctx.drawImage(droneImg, dx - 22, dy - 15, 44, 30);
      }
      // Subtle green welding beam onto lead rig
      const lead = this.carSlots[0];
      if (lead && Math.sin(this.animTime * 9) > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx + 8, dy + 6);
        ctx.lineTo(lead.x, this.roadY - 26);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Translucent Cyan Hex-Shield Dome over Flagship when Shield > 0
    if (this.shield > 0 && this.carSlots[0]) {
      const lead = this.carSlots[0];
      const shieldImg = sprites.get('vfx_shield');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + Math.sin(this.animTime * 5) * 0.12;
      if (shieldImg) {
        ctx.drawImage(shieldImg, lead.x - 16, this.roadY - 82, 86, 94);
      }
      ctx.restore();
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (!e.active) continue;
      const spriteKey: SpriteKey = e.isBoss ? (e.type as SpriteKey) : (`enemy_${e.type}` as SpriteKey);
      const img = sprites.get(spriteKey);

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 18, 24, 0.34)';
      ctx.beginPath();
      ctx.ellipse(e.x, this.roadY + 3, e.width * 0.42, e.isAir ? 4 : 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.fromRear) ctx.scale(-1, 1);

      if (img && img.naturalWidth > 0) {
        ctx.drawImage(img, -e.width * 0.5, -e.height, e.width, e.height);
        if (e.hitFlash > 0) {
          const white = sprites.getWhiteFlash(spriteKey);
          if (white) {
            ctx.globalAlpha = 0.72;
            ctx.drawImage(white, -e.width * 0.5, -e.height, e.width, e.height);
          }
        }
      }
      ctx.restore();

      // EMP Stun electric ring around stunned enemy
      if (e.stunTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.height * 0.5, e.width * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Crisp HP bar above non-boss enemies
      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = Math.max(36, e.width * 0.65);
        const bx = e.x - bw * 0.5;
        const by = e.y - e.height - 9;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }
  }

  private renderSupplyDrone(ctx: CanvasRenderingContext2D): void {
    if (!this.supplyDrone.active) return;
    const x = this.supplyDrone.x;
    const y = this.supplyDrone.y + Math.sin(this.supplyDrone.bob) * 6;
    const img = sprites.get('supply_drone');

    // Pulsing golden tap beacon ring
    const pulse = 1 + Math.sin(this.animTime * 8) * 0.14;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 36 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    if (img) {
      ctx.drawImage(img, x - 36, y - 24, 72, 48);
    }

    // Crisp "TAP!" callout badge
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x - 28, y - 40, 56, 15);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 28, y - 40, 56, 15);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUPPLY!', x, y - 29);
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
        ctx.fillRect(-7, -2.5, 14, 5);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(4, -2.5, 4, 5);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(-8, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'rail') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fillRect(-10, -2.5, 20, 5);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-7, -1.8, 14, 3.6);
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
      const isFg = pt.kind === 'explosion' || pt.kind === 'spark' || pt.kind === 'debris' || pt.kind === 'beam';
      if (isFg !== foreground) continue;

      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;

      if (pt.kind === 'explosion' && expImg) {
        const s = pt.size * (1.25 - alpha * 0.45);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.drawImage(expImg, -s * 0.5, -s * 0.5, s, s);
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
        ctx.lineWidth = Math.max(1.5, pt.size * 0.35 * alpha);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'dust' ? 1.4 - alpha * 0.5 : alpha), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderOrbs(ctx: CanvasRenderingContext2D): void {
    const targetX = 52;
    const targetY = 24;
    ctx.save();
    for (const o of this.orbs) {
      if (!o.active) continue;
      const t = o.t;
      const inv = 1 - t;
      const x = inv * inv * o.startX + 2 * inv * t * o.ctrlX + t * t * targetX;
      const y = inv * inv * o.startY + 2 * inv * t * o.ctrlY + t * t * targetY;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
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
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      const px = Math.round(13 * t.scale);
      ctx.font = `900 ${px}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  private renderNitroSpeedLines(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 196, 86, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = ((i * 53 + this.animTime * 90) % (this.height - 40)) + 20;
      const x = this.width - (((this.animTime * 920 + i * 130) % (this.width + 140)));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 74, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderBossWarningStrobe(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 16);
    ctx.save();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + pulse * 0.16})`;
    ctx.fillRect(0, 0, this.width, this.height);
    // Hazard warning banner across center
    const by = this.height * 0.42;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.fillRect(0, by - 24, this.width, 48);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, by - 24, this.width, 4);
    ctx.fillRect(0, by + 20, this.width, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ COLOSSAL CHASE BOSS DETECTED ⚠', this.width * 0.5, by + 6);
    ctx.restore();
  }
}
