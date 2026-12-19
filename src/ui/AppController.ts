import {
  ACHIEVEMENTS,
  BIOMES,
  CHASSIS_EVOLUTIONS,
  CONVOY_UNITS,
  createReplacementContract,
  DAILY_REWARDS,
  ENEMY_DEFS,
  formatNum,
  formatTime,
  getLabCost,
  getLabDurationSec,
  getNextMilestone,
  getPerkCost,
  getPrestigeBlueprintsPreview,
  getStageBaseScrap,
  getUnitUpgradeCost,
  getVisualTier,
  LAB_TECHS,
  PRESTIGE_PERKS,
  UNIT_MAP
} from '../config/gameData';
import { ConvoyBattleEngine } from '../engine/ConvoyBattleEngine';
import { computeConvoyStats, getEstimatedStageScrap, getUnitEffectiveDps } from '../engine/StatsCalculator';
import { audio } from '../systems/audio';
import { platform, REMOVE_ADS_PRICE } from '../systems/platform';
import {
  loadSaveState,
  persistSaveState,
  processOfflineProgress,
  resetSaveState
} from '../systems/save';
import { sprites } from '../systems/sprites';
import type {
  AchievementDef,
  BiomeId,
  ConvoyUnitId,
  EnemyTypeId,
  LabTechId,
  OfflineReport,
  PrestigePerkId,
  SaveState,
  TabId,
  UltimateId
} from '../types';

type BuyMult = 1 | 5 | 10 | 'MAX';
type ModalKind =
  | null
  | 'onboarding'
  | 'settings'
  | 'daily'
  | 'offline'
  | 'boss_retry'
  | 'prestige_confirm'
  | 'ad_sim';

export class AppController {
  private root: HTMLElement;
  private state: SaveState;
  private engine: ConvoyBattleEngine | null = null;

  private activeTab: TabId = 'convoy';
  private buyMult: BuyMult = 1;
  private activeModal: ModalKind = null;
  private onboardingStep = 0;
  private pendingOffline: OfflineReport | null = null;
  private failedBossStage = 10;

  // Simulated rewarded ad overlay resolver (web preview only)
  private adSimLabel = '';
  private adSimResolve: ((ok: boolean) => void) | null = null;

  // Cached DOM references for ultra-fast 10Hz HUD updates without full re-render flicker
  private hudEls: Record<string, HTMLElement | null> = {};
  private dockBodyEl: HTMLElement | null = null;
  private dockTitleEl: HTMLElement | null = null;
  private dockToolbarRightEl: HTMLElement | null = null;
  private toastStackEl: HTMLElement | null = null;
  private modalHostEl: HTMLElement | null = null;

  private uiInterval = 0;
  private autoSaveTick = 0;
  private autoBotTick = 0;
  private dockDirty = true;

  constructor(root: HTMLElement) {
    this.root = root;
    this.state = loadSaveState();
    this.applyTheme(this.state.settings.theme);
    audio.configure(
      this.state.settings.sfxVolume,
      this.state.settings.ambientVolume,
      this.state.settings.muted
    );
  }

  public async boot(): Promise<void> {
    // 1. Render Dual Sequential Splash Screen!
    await this.runDualSplash();

    // 2. Initialize Capacitor native services, AdMob & pause auto-save hooks
    await platform.init(this.state.removeAdsPurchased, () => persistSaveState(this.state));
    await platform.setThemeStatusBar(this.state.settings.theme);

    // 3. Process Offline Earnings & Offline Lab Queue
    this.pendingOffline = processOfflineProgress(this.state);

    // 4. Mount main Game Shell + 60 FPS Convoy Battle Canvas
    this.mountMainShell();
    this.startEngine();
    this.startUiLoop();

    // 5. Show Onboarding (first launch) OR Offline Claim OR Daily Reward prompt
    if (!this.state.onboardingDone) {
      this.onboardingStep = 0;
      this.openModal('onboarding');
    } else if (this.pendingOffline) {
      this.openModal('offline');
    } else if (this.canClaimDailyToday()) {
      this.openModal('daily');
    }
  }

  // ============== DUAL SEQUENTIAL SPLASH SCREEN ==============
  private async runDualSplash(): Promise<void> {
    // Splash 1: Game Splash ("Iron Convoy: Idle Battle") + live sprite preload
    await new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        resolve();
      };

      this.root.innerHTML = `
        <div class="splash-overlay" id="splash-1">
          <div class="splash-game-box">
            <img class="splash-game-img" src="./assets/brand/splash_game.jpg" alt="Iron Convoy: Idle Battle" />
            <div class="splash-footer">
              <div class="splash-bar-wrap"><div class="splash-bar-fill" id="splash-fill" style="width:12%"></div></div>
              <div class="splash-hint" id="splash-hint">Assembling Armored Convoy...</div>
            </div>
          </div>
        </div>
      `;

      const fill = document.getElementById('splash-fill');
      const hint = document.getElementById('splash-hint');
      const el = document.getElementById('splash-1');
      let loaded = false;

      const minDelay = new Promise<void>((r) => setTimeout(r, 1550));
      const preload = sprites.preload((ratio) => {
        if (fill) fill.style.width = `${Math.max(12, Math.round(ratio * 100))}%`;
      });

      Promise.all([preload, minDelay]).then(() => {
        loaded = true;
        if (hint) hint.textContent = 'Ready — Launching F7 Studio Ident...';
        setTimeout(done, 350);
      });

      el?.addEventListener('pointerdown', () => {
        audio.unlock();
        if (loaded) done();
      });
      setTimeout(done, 4200);
    });

    // Splash 2: Official F7 Developer Brand Splash (Silent Portrait Video + Poster Fallback)
    await new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        resolve();
      };

      this.root.innerHTML = `
        <div class="splash-overlay" id="splash-2">
          <button class="splash-skip" type="button" id="splash-skip-btn">Tap to Skip</button>
          <video
            id="f7-video"
            class="splash-f7-video"
            src="./assets/brand/f7_splash_portrait_silent.mp4"
            poster="./assets/brand/f7_splash_poster.png"
            muted
            playsinline
            autoplay
            preload="auto"
          ></video>
        </div>
      `;

      const overlay = document.getElementById('splash-2');
      const video = document.getElementById('f7-video') as HTMLVideoElement | null;
      const skip = document.getElementById('splash-skip-btn');

      if (video) {
        video.muted = true;
        video.addEventListener('ended', done);
        video.addEventListener('error', () => setTimeout(done, 1200));
        video.play().catch(() => {
          // If autoplay blocked in a headless browser, hold crisp poster briefly then advance
          setTimeout(done, 1600);
        });
      }

      overlay?.addEventListener('pointerdown', () => {
        audio.unlock();
        done();
      });
      skip?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock();
        done();
      });
      setTimeout(done, 4600);
    });
  }

  // ============== MAIN PORTRAIT LAYOUT SHELL ==============
  private mountMainShell(): void {
    this.root.innerHTML = `
      <div class="game-shell">
        <!-- TOP 56%: LIVE ANIMATED CONVOY HIGHWAY BATTLEFIELD -->
        <section class="battle-stage" aria-label="Convoy Highway Battlefield">
          <canvas id="battle-canvas"></canvas>

          <div class="hud-top">
            <div class="hud-currencies">
              <div class="curr-pill" title="Scrap">
                <img src="./assets/icons/icon_scrap.png" alt="Scrap" />
                <span id="hud-scrap">0</span>
              </div>
              <div class="curr-pill" title="Tech Cores">
                <img src="./assets/icons/icon_core.png" alt="Cores" />
                <span id="hud-cores">0</span>
              </div>
              <div class="curr-pill" title="Convoy Blueprints">
                <img src="./assets/icons/icon_blueprint.png" alt="Blueprints" />
                <span id="hud-bp">0</span>
              </div>
            </div>

            <div class="hud-actions-top">
              <button class="hud-mini-btn" id="btn-speed" title="Toggle Battle Speed">1x</button>
              <button class="hud-mini-btn" id="btn-daily" title="7-Day Daily Rewards">
                <img src="./assets/icons/icon_trophy.png" style="width:16px;height:16px" alt="Daily" />
                <span class="notif-dot" id="daily-dot" style="display:none"></span>
              </button>
              <button class="hud-mini-btn" id="btn-settings" title="Settings & Menu">⚙</button>
            </div>
          </div>

          <div class="hud-stage-wrap">
            <div class="stage-pill" id="hud-stage-pill">STAGE 1 • SUNLIT CANYON • 0/5</div>
            <div class="baked-bar" id="hud-boss-bar-wrap" style="display:none">
              <div class="baked-bar-fill boss" id="hud-boss-fill" style="width:100%"></div>
              <div class="baked-bar-frame"></div>
              <div class="baked-bar-label" id="hud-boss-label">BOSS HP</div>
            </div>
          </div>

          <div class="buff-strip" id="hud-buff-strip"></div>

          <div class="hud-combat-bar">
            <div class="vitals-row">
              <div class="baked-bar" style="flex:1">
                <div class="baked-bar-fill armor" id="hud-armor-fill" style="width:100%"></div>
                <div class="baked-bar-fill shield" id="hud-shield-fill" style="width:0%"></div>
                <div class="baked-bar-frame"></div>
                <div class="baked-bar-label" id="hud-armor-label">ARMOR 240 / 240</div>
              </div>
              <div class="dps-badge" id="hud-dps">DPS 14</div>
            </div>

            <div class="skills-row">
              <button class="baked-btn nitro btn-nitro-main" id="btn-nitro" disabled>
                <img src="./assets/icons/icon_nitro.png" alt="" />
                <span id="lbl-nitro">NITRO 35%</span>
              </button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-salvo" title="Missile Salvo">
                <img src="./assets/icons/icon_salvo.png" alt="" />
                <span id="lbl-ult-salvo">SALVO</span>
              </button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-emp" title="EMP Pulse">
                <img src="./assets/icons/icon_emp.png" alt="" />
                <span id="lbl-ult-emp">EMP</span>
              </button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-repair" title="Emergency Repair">
                <img src="./assets/icons/icon_repair.png" alt="" />
                <span id="lbl-ult-repair">REPAIR</span>
              </button>
            </div>
          </div>
        </section>

        <!-- BOTTOM 44%: CUSTOM BLENDER-BAKED TACTICAL DOCK -->
        <section class="tactical-dock">
          <nav class="dock-tabs" role="tablist">
            <button class="dock-tab active" data-tab="convoy">
              <img src="./assets/icons/icon_scrap.png" alt="" /> Convoy
            </button>
            <button class="dock-tab" data-tab="weapons">
              <img src="./assets/icons/icon_salvo.png" alt="" /> Weapons
            </button>
            <button class="dock-tab" data-tab="lab">
              <img src="./assets/icons/icon_core.png" alt="" /> Tech Lab
            </button>
            <button class="dock-tab" data-tab="codex">
              <img src="./assets/icons/icon_trophy.png" alt="" /> Codex
              <span class="notif-dot" id="codex-dot" style="display:none"></span>
            </button>
          </nav>

          <div class="dock-panel">
            <div class="dock-toolbar">
              <div class="dock-title" id="dock-title">CONVOY BATTLE CARS</div>
              <div id="dock-toolbar-right"></div>
            </div>
            <div class="dock-scroll" id="dock-scroll"></div>
          </div>
        </section>

        <div class="toast-stack" id="toast-stack"></div>
        <div id="modal-host"></div>
      </div>
    `;

    this.hudEls = {
      scrap: document.getElementById('hud-scrap'),
      cores: document.getElementById('hud-cores'),
      bp: document.getElementById('hud-bp'),
      speed: document.getElementById('btn-speed'),
      dailyDot: document.getElementById('daily-dot'),
      codexDot: document.getElementById('codex-dot'),
      stagePill: document.getElementById('hud-stage-pill'),
      bossWrap: document.getElementById('hud-boss-bar-wrap'),
      bossFill: document.getElementById('hud-boss-fill'),
      bossLabel: document.getElementById('hud-boss-label'),
      buffStrip: document.getElementById('hud-buff-strip'),
      armorFill: document.getElementById('hud-armor-fill'),
      shieldFill: document.getElementById('hud-shield-fill'),
      armorLabel: document.getElementById('hud-armor-label'),
      dps: document.getElementById('hud-dps'),
      btnNitro: document.getElementById('btn-nitro'),
      lblNitro: document.getElementById('lbl-nitro'),
      btnSalvo: document.getElementById('btn-ult-salvo'),
      lblSalvo: document.getElementById('lbl-ult-salvo'),
      btnEmp: document.getElementById('btn-ult-emp'),
      lblEmp: document.getElementById('lbl-ult-emp'),
      btnRepair: document.getElementById('btn-ult-repair'),
      lblRepair: document.getElementById('lbl-ult-repair')
    };

    this.dockBodyEl = document.getElementById('dock-scroll');
    this.dockTitleEl = document.getElementById('dock-title');
    this.dockToolbarRightEl = document.getElementById('dock-toolbar-right');
    this.toastStackEl = document.getElementById('toast-stack');
    this.modalHostEl = document.getElementById('modal-host');

    this.bindShellEvents();
    this.renderDock();
  }

  private bindShellEvents(): void {
    document.getElementById('btn-speed')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      const next: 1 | 2 | 3 = this.state.gameSpeed === 1 ? 2 : this.state.gameSpeed === 2 ? 3 : 1;
      this.state.gameSpeed = next;
      this.showToast(`Battle Speed set to ${next}x`, 'info');
      persistSaveState(this.state);
    });

    document.getElementById('btn-daily')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      this.openModal('daily');
    });

    document.getElementById('btn-settings')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      this.openModal('settings');
    });

    document.getElementById('btn-nitro')?.addEventListener('click', () => {
      audio.unlock();
      if (this.engine?.activateNitro()) {
        this.dockDirty = true;
      }
    });

    (['salvo', 'emp', 'repair'] as UltimateId[]).forEach((uid) => {
      document.getElementById(`btn-ult-${uid}`)?.addEventListener('click', () => {
        audio.unlock();
        this.engine?.triggerUltimate(uid);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('.dock-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        const tab = btn.dataset.tab as TabId;
        if (tab && tab !== this.activeTab) {
          this.activeTab = tab;
          document.querySelectorAll('.dock-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.renderDock();
        }
      });
    });

    window.addEventListener('resize', () => this.engine?.resize());
  }

  private startEngine(): void {
    const canvas = document.getElementById('battle-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.engine = new ConvoyBattleEngine(canvas, this.state, {
      onScrapEarned: (amount) => {
        this.state.scrap += amount;
        this.dockDirty = true;
      },
      onCoresEarned: (amount) => {
        this.state.techCores += amount;
        this.dockDirty = true;
      },
      onEnemyKilled: (_type, isBoss) => {
        this.state.stats.totalKills += 1;
        this.advanceContracts('kills', 1);
        if (isBoss) {
          this.state.stats.bossesDefeated += 1;
          this.advanceContracts('bosses', 1);
        }
      },
      onStageCleared: (clearedStage, wasBoss) => {
        this.advanceContracts('stages', 1);
        persistSaveState(this.state);
        this.dockDirty = true;
        if (wasBoss) {
          this.showToast(`Stage ${clearedStage} Boss Defeated! Convoy advancing!`, 'gold');
          // Policy-compliant Interstitial ONLY at natural boss victory breaks!
          void platform.showNaturalBreakInterstitial();
        }
      },
      onBossFailed: (bossStage) => {
        this.failedBossStage = bossStage;
        persistSaveState(this.state);
        if (!this.activeModal) {
          this.openModal('boss_retry');
        }
      },
      onSupplyClaimed: (kind, scrapAmt) => {
        this.state.stats.dronesTapped += 1;
        this.advanceContracts('drones', 1);
        if (kind === 'hyper') {
          this.showToast('30s Hyper-Ammo Frenzy Active! (+75% Fire Rate & Crit)', 'gold');
        } else {
          this.showToast(`Air-Drop Intercepted: +${formatNum(scrapAmt)} Scrap!`, 'gold');
        }
        this.dockDirty = true;
      },
      onNitroActivated: () => {
        this.state.stats.nitroUsed += 1;
        this.advanceContracts('nitro', 1);
      },
      onToast: (msg, tone) => this.showToast(msg, tone)
    });
    this.engine.start();
  }

  private startUiLoop(): void {
    let lastTick = performance.now();
    this.uiInterval = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - lastTick) / 1000);
      lastTick = now;

      this.updateHud();
      this.tickLabQueue(dt);
      this.tickAutoUpgradeBot(dt);

      this.autoSaveTick += dt;
      if (this.autoSaveTick >= 12) {
        this.autoSaveTick = 0;
        persistSaveState(this.state);
      }

      if (this.dockDirty) {
        this.dockDirty = false;
        this.refreshDockDynamicState();
      }
    }, 140);
  }

  private updateHud(): void {
    if (!this.engine) return;
    const snap = this.engine.getHudSnapshot();
    const biome = BIOMES.find((b) => b.id === this.state.activeBiome) || BIOMES[0];

    if (this.hudEls.scrap) this.hudEls.scrap.textContent = formatNum(this.state.scrap);
    if (this.hudEls.cores) this.hudEls.cores.textContent = formatNum(this.state.techCores);
    if (this.hudEls.bp) this.hudEls.bp.textContent = formatNum(this.state.blueprints);

    if (this.hudEls.speed) {
      this.hudEls.speed.textContent = `${this.state.gameSpeed}x`;
      this.hudEls.speed.classList.toggle('speed-active', this.state.gameSpeed > 1);
    }

    if (this.hudEls.dailyDot) {
      this.hudEls.dailyDot.style.display = this.canClaimDailyToday() ? 'block' : 'none';
    }
    if (this.hudEls.codexDot) {
      this.hudEls.codexDot.style.display = this.hasClaimableAchievement() ? 'block' : 'none';
    }

    if (this.hudEls.stagePill) {
      this.hudEls.stagePill.classList.toggle('boss', snap.isBossStage);
      this.hudEls.stagePill.textContent = snap.isBossStage
        ? `BOSS STAGE ${snap.stage} • ${Math.ceil(snap.bossTimerSec)}s`
        : `STAGE ${snap.stage} • ${biome.name.toUpperCase()} • ${snap.waveKilled}/${snap.waveTotal}`;
    }

    if (this.hudEls.bossWrap && this.hudEls.bossFill && this.hudEls.bossLabel) {
      if (snap.isBossStage && snap.bossName) {
        this.hudEls.bossWrap.style.display = 'block';
        const pct = Math.max(0, Math.min(100, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100));
        this.hudEls.bossFill.style.width = `${pct}%`;
        this.hudEls.bossLabel.textContent = `${snap.bossName} — ${formatNum(snap.bossHp)} HP`;
      } else {
        this.hudEls.bossWrap.style.display = 'none';
      }
    }

    if (this.hudEls.armorFill && this.hudEls.shieldFill && this.hudEls.armorLabel) {
      const aPct = Math.max(0, Math.min(100, (snap.armor / snap.maxArmor) * 100));
      const sPct = snap.maxShield > 0 ? Math.max(0, Math.min(100, (snap.shield / snap.maxShield) * 100)) : 0;
      this.hudEls.armorFill.style.width = `${aPct}%`;
      this.hudEls.shieldFill.style.width = `${sPct}%`;
      this.hudEls.armorLabel.textContent =
        snap.maxShield > 0
          ? `ARMOR ${formatNum(snap.armor)} + SHIELD ${formatNum(snap.shield)}`
          : `ARMOR ${formatNum(snap.armor)} / ${formatNum(snap.maxArmor)}`;
    }

    if (this.hudEls.dps) {
      this.hudEls.dps.textContent = `DPS ${formatNum(snap.totalDps)}`;
    }

    // Nitro Overdrive Button
    const nitroBtn = this.hudEls.btnNitro as HTMLButtonElement | null;
    if (nitroBtn && this.hudEls.lblNitro) {
      if (snap.nitroActive) {
        nitroBtn.disabled = true;
        nitroBtn.classList.remove('ready');
        this.hudEls.lblNitro.textContent = `OVERDRIVE ${Math.ceil(snap.nitroRemainSec)}s`;
      } else if (snap.nitroCharge >= 100) {
        nitroBtn.disabled = false;
        nitroBtn.classList.add('ready');
        this.hudEls.lblNitro.textContent = 'IGNITE NITRO!';
      } else {
        nitroBtn.disabled = true;
        nitroBtn.classList.remove('ready');
        this.hudEls.lblNitro.textContent = `NITRO ${Math.floor(snap.nitroCharge)}%`;
      }
    }

    // 3 Tactical Ultimates
    const ultMap: Array<[UltimateId, string, HTMLElement | null, HTMLElement | null]> = [
      ['salvo', 'SALVO', this.hudEls.btnSalvo, this.hudEls.lblSalvo],
      ['emp', 'EMP', this.hudEls.btnEmp, this.hudEls.lblEmp],
      ['repair', 'REPAIR', this.hudEls.btnRepair, this.hudEls.lblRepair]
    ];
    for (const [id, label, btnEl, lblEl] of ultMap) {
      const btn = btnEl as HTMLButtonElement | null;
      const cd = snap.ultCooldowns[id];
      if (btn && lblEl) {
        btn.disabled = cd > 0;
        lblEl.textContent = cd > 0 ? `${Math.ceil(cd)}s` : label;
      }
    }

    // Buff Chips
    if (this.hudEls.buffStrip) {
      const chips: string[] = [];
      if (snap.hyperAmmoRemainSec > 0) {
        chips.push(`<div class="buff-chip">⚡ HYPER-AMMO ${Math.ceil(snap.hyperAmmoRemainSec)}s</div>`);
      }
      if (snap.nitroFrenzyRemainSec > 0) {
        chips.push(`<div class="buff-chip frenzy">🔥 NITRO FRENZY ${formatTime(snap.nitroFrenzyRemainSec)}</div>`);
      }
      const nextHtml = chips.join('');
      if (this.hudEls.buffStrip.innerHTML !== nextHtml) {
        this.hudEls.buffStrip.innerHTML = nextHtml;
      }
    }
  }

  private tickLabQueue(dt: number): void {
    if (this.state.labQueue.length === 0) return;
    let completedAny = false;
    const remaining = [];
    for (const item of this.state.labQueue) {
      item.elapsedSec += dt;
      if (item.elapsedSec >= item.durationSec) {
        this.state.labLevels[item.techId] = Math.max(this.state.labLevels[item.techId] || 0, item.targetLevel);
        const def = LAB_TECHS.find((t) => t.id === item.techId);
        this.showToast(`Tech Lab Complete: ${def?.name || item.techId} Lv.${item.targetLevel}!`, 'gold');
        audio.playUpgrade();
        completedAny = true;
      } else {
        remaining.push(item);
      }
    }
    this.state.labQueue = remaining;
    if (completedAny) {
      this.engine?.recalcStats(false);
      persistSaveState(this.state);
      if (this.activeTab === 'lab') this.renderDock();
    } else if (this.activeTab === 'lab') {
      // Smoothly update timer labels without rebuilding DOM
      for (const item of this.state.labQueue) {
        const el = document.getElementById(`lab-timer-${item.techId}`);
        if (el) el.textContent = formatTime(Math.max(0, item.durationSec - item.elapsedSec));
      }
    }
  }

  private tickAutoUpgradeBot(dt: number): void {
    const lv = this.state.labLevels.autobot || 0;
    if (lv <= 0 || !this.state.settings.autoUpgradeEnabled) return;
    const interval = Math.max(1.2, 6 - lv);
    this.autoBotTick += dt;
    if (this.autoBotTick < interval) return;
    this.autoBotTick = 0;

    // Find cheapest affordable unlocked car upgrade
    let bestId: ConvoyUnitId | null = null;
    let bestCost = Infinity;
    for (const def of CONVOY_UNITS) {
      const u = this.state.units[def.id];
      if (!u.unlocked) continue;
      const c = getUnitUpgradeCost(def.id, u.level);
      if (c <= this.state.scrap && c < bestCost) {
        bestCost = c;
        bestId = def.id;
      }
    }
    if (bestId) {
      this.upgradeUnit(bestId, 1, true);
    }
  }

  // ============== DOCK RENDERING (4 TABS) ==============

  private renderDock(): void {
    if (!this.dockBodyEl || !this.dockTitleEl || !this.dockToolbarRightEl) return;

    if (this.activeTab === 'convoy') {
      this.dockTitleEl.textContent = 'CONVOY CARS & CHASSIS';
      this.dockToolbarRightEl.innerHTML = `
        <div class="buy-mult-group">
          ${(['1', '5', '10', 'MAX'] as const)
            .map((m) => {
              const val = m === 'MAX' ? 'MAX' : Number(m);
              const active = this.buyMult === val ? 'active' : '';
              return `<button class="mult-chip ${active}" data-mult="${m}">${m === 'MAX' ? 'MAX' : 'x' + m}</button>`;
            })
            .join('')}
        </div>
      `;
      this.dockToolbarRightEl.querySelectorAll<HTMLButtonElement>('.mult-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio.playClick();
          const v = btn.dataset.mult;
          this.buyMult = v === 'MAX' ? 'MAX' : (Number(v) as 1 | 5 | 10);
          this.renderDock();
        });
      });
      this.renderConvoyTab();
    } else if (this.activeTab === 'weapons') {
      this.dockTitleEl.textContent = 'ARSENAL, BOOSTS & CONTRACTS';
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">Done: ${this.state.contractsCompleted} (+${this.state.contractsCompleted * 2}% DMG)</span>`;
      this.renderWeaponsTab();
    } else if (this.activeTab === 'lab') {
      this.dockTitleEl.textContent = 'TECH LAB & EXPEDITION';
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">Queue ${this.state.labQueue.length}/2</span>`;
      this.renderLabTab();
    } else {
      this.dockTitleEl.textContent = 'ILLUSTRATED CODEX & AWARDS';
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">+${this.state.discoveredEnemies.length * 3}% Codex DMG</span>`;
      this.renderCodexTab();
    }
  }

  private refreshDockDynamicState(): void {
    // Re-render current tab cleanly while preserving scroll offset
    if (!this.dockBodyEl) return;
    const scrollTop = this.dockBodyEl.scrollTop;
    this.renderDock();
    this.dockBodyEl.scrollTop = scrollTop;
  }

  private calcMultiBuy(id: ConvoyUnitId): { count: number; totalCost: number } {
    const u = this.state.units[id];
    if (!u.unlocked) return { count: 1, totalCost: UNIT_MAP[id].unlockCost };
    if (this.buyMult === 'MAX') {
      let lv = u.level;
      let total = 0;
      let count = 0;
      while (count < 50) {
        const c = getUnitUpgradeCost(id, lv);
        if (total + c > this.state.scrap && count > 0) break;
        if (total + c > this.state.scrap) return { count: 1, totalCost: c };
        total += c;
        lv++;
        count++;
      }
      return { count: Math.max(1, count), totalCost: total };
    }
    let total = 0;
    for (let i = 0; i < this.buyMult; i++) {
      total += getUnitUpgradeCost(id, u.level + i);
    }
    return { count: this.buyMult, totalCost: total };
  }

  private renderConvoyTab(): void {
    if (!this.dockBodyEl) return;
    const stats = computeConvoyStats(this.state, false);
    const nextChassis = CHASSIS_EVOLUTIONS.find((c) => c.tier === this.state.chassisTier + 1);
    const currChassis = CHASSIS_EVOLUTIONS[this.state.chassisTier - 1] || CHASSIS_EVOLUTIONS[0];

    let html = `
      <div class="tac-card">
        <div class="card-row">
          <div class="unit-thumb">
            <img src="./assets/sprites/rig_t${Math.min(3, this.state.chassisTier)}.png" alt="Chassis" />
            <span class="tier-tag">MK.${this.state.chassisTier}</span>
          </div>
          <div class="card-info">
            <div class="card-name">${currChassis.name} <span class="lv-pill">Garage</span></div>
            <div class="card-sub">Permanent ${currChassis.dmgMult}x DMG • ${currChassis.armorMult}x Armor</div>
          </div>
          ${
            nextChassis
              ? `<button class="baked-btn secondary card-cta" data-action="evolve-chassis" ${
                  this.state.techCores < nextChassis.coreCost ? 'disabled' : ''
                }>
                  <span>EVOLVE MK.${nextChassis.tier}</span>
                  <span class="cost-line"><img src="./assets/icons/icon_core.png" alt="" />${nextChassis.coreCost}</span>
                </button>`
              : `<span class="synergy-chip">MAX CHASSIS</span>`
          }
        </div>
      </div>
    `;

    for (const def of CONVOY_UNITS) {
      const u = this.state.units[def.id];
      const buy = this.calcMultiBuy(def.id);
      const canAfford = this.state.scrap >= buy.totalCost;
      const tier = u.unlocked ? getVisualTier(u.level) : 1;
      const spriteFile = def.id === 'rig' ? `rig_t${Math.min(3, Math.max(tier, this.state.chassisTier))}` : `car_${def.id}`;
      const dps = u.unlocked ? getUnitEffectiveDps(this.state, def.id, stats.globalDmgMult, stats.globalRofMult) : 0;
      const mile = getNextMilestone(u.level);
      const milePct = u.unlocked ? Math.min(100, Math.round(((u.level - mile.prev) / Math.max(1, mile.next - mile.prev)) * 100)) : 0;

      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="unit-thumb">
              <img src="./assets/sprites/${spriteFile}.png" alt="${def.name}" />
              ${u.unlocked ? `<span class="tier-tag">T${tier}</span>` : ''}
            </div>
            <div class="card-info">
              <div class="card-name">
                ${def.name}
                ${u.unlocked ? `<span class="lv-pill">Lv.${u.level}</span>` : `<span class="lv-pill">LOCKED</span>`}
              </div>
              <div class="card-sub">
                ${
                  u.unlocked
                    ? `${def.role} • <strong>${formatNum(dps)} DPS</strong>`
                    : `${def.role} — ${def.synergyName}`
                }
              </div>
            </div>
            <button
              class="baked-btn ${u.unlocked ? 'primary' : 'secondary'} card-cta"
              data-unit="${def.id}"
              ${canAfford ? '' : 'disabled'}
            >
              <span>${u.unlocked ? `UP +${buy.count}` : 'COUPLE CAR'}</span>
              <span class="cost-line"><img src="./assets/icons/icon_scrap.png" alt="" />${formatNum(buy.totalCost)}</span>
            </button>
          </div>
          ${
            u.unlocked
              ? `<div class="milestone-row">
                  <div class="milestone-track"><div class="milestone-fill" style="width:${milePct}%"></div></div>
                  <div class="milestone-lbl">Lv.${u.level}/${mile.next} → ${mile.bonusLabel} SPIKE</div>
                </div>`
              : `<p class="justified-copy">${def.synergyDesc}</p>`
          }
        </div>
      `;
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelector('[data-action="evolve-chassis"]')?.addEventListener('click', () => {
      this.evolveChassis();
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const id = btn.dataset.unit as ConvoyUnitId;
        const u = this.state.units[id];
        if (!u.unlocked) {
          this.unlockUnit(id);
        } else {
          const buy = this.calcMultiBuy(id);
          this.upgradeUnit(id, buy.count, false);
        }
      });
    });
  }

  private renderWeaponsTab(): void {
    if (!this.dockBodyEl) return;
    const stats = computeConvoyStats(this.state, false);
    const estScrap = getEstimatedStageScrap(this.state, stats);
    const hasLabQueue = this.state.labQueue.length > 0;

    let html = `
      <div class="section-subhead">Active Convoy Synergies</div>
      <div class="tac-card">
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${
            stats.activeSynergies.length > 0
              ? stats.activeSynergies.map((s) => `<span class="synergy-chip">★ ${s}</span>`).join('')
              : `<p class="justified-copy">Couple the Twin Gatling Car, Repair Drone Bay, Shield Generator, and Railgun Car to ignite explosive multi-car combat synergies.</p>`
          }
        </div>
      </div>

      <div class="section-subhead">Tactical Support Boosts ${this.state.removeAdsPurchased ? '(Ad-Free Unlocked!)' : '(Rewarded Opt-In)'}</div>
      <div class="grid-2">
        <div class="tac-card">
          <div class="card-name">10m Nitro Frenzy</div>
          <div class="card-sub">+50% Fire Rate & +35% DMG</div>
          <button class="baked-btn nitro" style="width:100%;font-size:11px" data-boost="frenzy">
            ${this.state.removeAdsPurchased ? 'ACTIVATE FREE' : 'WATCH AD • 10m'}
          </button>
        </div>
        <div class="tac-card">
          <div class="card-name">Instant Lab Boost</div>
          <div class="card-sub">Finish active Lab timers (-15m)</div>
          <button class="baked-btn secondary" style="width:100%;font-size:11px" data-boost="lab" ${hasLabQueue ? '' : 'disabled'}>
            ${this.state.removeAdsPurchased ? 'BOOST FREE' : 'WATCH AD • -15m'}
          </button>
        </div>
      </div>

      <div class="section-subhead">Continuous Highway Contracts (+2% Permanent DMG Each)</div>
    `;

    this.state.activeContracts.forEach((c, idx) => {
      const done = c.progress >= c.target;
      const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
      const scrapReward = Math.max(40, estScrap * c.rewardScrapMult);
      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="card-info">
              <div class="card-name">${c.title}</div>
              <div class="card-sub">Reward: ${formatNum(scrapReward)} Scrap + ${c.rewardCores} Cores</div>
            </div>
            <button class="baked-btn ${done ? 'primary' : 'secondary'} card-cta" data-claim-contract="${idx}" ${done ? '' : 'disabled'}>
              <span>${done ? 'CLAIM' : `${c.progress}/${c.target}`}</span>
            </button>
          </div>
          <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    });

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelector('[data-boost="frenzy"]')?.addEventListener('click', async () => {
      audio.playClick();
      const ok = await platform.showRewardedAd('10-Minute Nitro Frenzy (+50% ROF & +35% DMG)', (lbl) =>
        this.promptSimulatedAd(lbl)
      );
      if (ok) {
        this.state.nitroFrenzyUntil = Math.max(Date.now(), this.state.nitroFrenzyUntil) + 600_000;
        this.engine?.recalcStats(false);
        persistSaveState(this.state);
        this.showToast('10-Minute Nitro Frenzy Activated!', 'gold');
      }
    });

    this.dockBodyEl.querySelector('[data-boost="lab"]')?.addEventListener('click', async () => {
      audio.playClick();
      if (this.state.labQueue.length === 0) return;
      const ok = await platform.showRewardedAd('Instant Tech Lab Boost (-15 Minutes)', (lbl) =>
        this.promptSimulatedAd(lbl)
      );
      if (ok) {
        for (const item of this.state.labQueue) {
          item.elapsedSec += 900;
        }
        this.tickLabQueue(0.01);
        this.renderDock();
      }
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-claim-contract]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.claimContract);
        this.claimContract(idx);
      });
    });
  }

  private renderLabTab(): void {
    if (!this.dockBodyEl) return;
    const bpGain = getPrestigeBlueprintsPreview(this.state.highestStage);
    const canPrestige = this.state.highestStage >= 20 && bpGain > 0;

    let html = `<div class="section-subhead">Offline Tech Lab Queue (Continues While Away)</div>`;

    if (this.state.labQueue.length > 0) {
      for (const item of this.state.labQueue) {
        const def = LAB_TECHS.find((t) => t.id === item.techId);
        const rem = Math.max(0, item.durationSec - item.elapsedSec);
        const pct = Math.min(100, Math.round((item.elapsedSec / Math.max(1, item.durationSec)) * 100));
        html += `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name">🔬 ${def?.name || item.techId} → Lv.${item.targetLevel}</div>
                <div class="card-sub">Researching offline & online...</div>
              </div>
              <span class="synergy-chip" id="lab-timer-${item.techId}">${formatTime(rem)}</span>
            </div>
            <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }
    }

    for (const def of LAB_TECHS) {
      const lv = this.state.labLevels[def.id] || 0;
      const queued = this.state.labQueue.some((q) => q.techId === def.id);
      const isMax = lv >= def.maxLevel;
      const cost = getLabCost(def, lv);
      const dur = getLabDurationSec(def, lv);
      const canStart = !isMax && !queued && this.state.labQueue.length < 2 && this.state.techCores >= cost;

      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="card-info">
              <div class="card-name">${def.name} <span class="lv-pill">Lv.${lv}/${def.maxLevel}</span></div>
              <div class="card-sub">${def.effectPerLevel} • ${formatTime(dur)}</div>
            </div>
            <button class="baked-btn primary card-cta" data-start-lab="${def.id}" ${canStart ? '' : 'disabled'}>
              <span>${isMax ? 'MAXED' : queued ? 'ACTIVE' : 'RESEARCH'}</span>
              ${!isMax && !queued ? `<span class="cost-line"><img src="./assets/icons/icon_core.png" alt="" />${cost}</span>` : ''}
            </button>
          </div>
          <p class="justified-copy">${def.desc}</p>
        </div>
      `;
    }

    // Expedition Prestige ("New Sector") + 4 Highway Biomes + Branching Perks
    html += `
      <div class="section-subhead">Expedition Prestige — New Sector</div>
      <div class="tac-card">
        <div class="card-row">
          <div class="card-info">
            <div class="card-name">Deploy to New Sector</div>
            <div class="card-sub">Unspent Blueprints grant +12% Global DMG & Scrap each</div>
          </div>
          <button class="baked-btn nitro card-cta" id="btn-prestige-open" ${canPrestige ? '' : 'disabled'}>
            <span>${canPrestige ? `+${bpGain} BP` : 'STAGE 20'}</span>
            <span class="cost-line"><img src="./assets/icons/icon_blueprint.png" alt="" />PRESTIGE</span>
          </button>
        </div>
        <p class="justified-copy">
          Reset highway stage progress and car levels to secure permanent Convoy Blueprints, unlock higher-tier Highway Biomes, and invest in branching permanent command perks. Garage Chassis, Tech Lab, Codex, and Achievements remain permanent forever.
        </p>
      </div>

      <div class="section-subhead">Highway Biomes (Permanent Sector Unlocks)</div>
      <div class="grid-2">
        ${BIOMES.map((b) => {
          const unlocked = this.state.unlockedBiomes.includes(b.id);
          const active = this.state.activeBiome === b.id;
          const canBuy = !unlocked && this.state.blueprints >= b.blueprintCost;
          return `
            <div class="tac-card">
              <div class="card-name">${b.name}</div>
              <div class="card-sub">${b.scrapMult}x Scrap • +${b.coreBonus} Boss Cores</div>
              <button class="baked-btn ${active ? 'secondary' : 'primary'}" style="width:100%;font-size:10.5px" data-biome="${b.id}" ${
                active || (!unlocked && !canBuy) ? 'disabled' : ''
              }>
                ${active ? 'ACTIVE ROUTE' : unlocked ? 'DEPLOY HERE' : `UNLOCK (${b.blueprintCost} BP)`}
              </button>
            </div>
          `;
        }).join('')}
      </div>

      <div class="section-subhead">Branching Command Perks (Zero Gacha — 100% Deterministic)</div>
      ${PRESTIGE_PERKS.map((p) => {
        const lv = this.state.perks[p.id] || 0;
        const isMax = lv >= p.maxLevel;
        const cost = getPerkCost(p, lv);
        const canBuy = !isMax && this.state.blueprints >= cost;
        return `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name">[${p.branch}] ${p.name} <span class="lv-pill">Lv.${lv}/${p.maxLevel}</span></div>
                <div class="card-sub">${p.desc}</div>
              </div>
              <button class="baked-btn secondary card-cta" data-perk="${p.id}" ${canBuy ? '' : 'disabled'}>
                <span>${isMax ? 'MAX' : 'UPGRADE'}</span>
                ${!isMax ? `<span class="cost-line"><img src="./assets/icons/icon_blueprint.png" alt="" />${cost}</span>` : ''}
              </button>
            </div>
          </div>
        `;
      }).join('')}
    `;

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-start-lab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.startLabResearch(btn.dataset.startLab as LabTechId);
      });
    });

    document.getElementById('btn-prestige-open')?.addEventListener('click', () => {
      audio.playClick();
      this.openModal('prestige_confirm');
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-biome]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectOrUnlockBiome(btn.dataset.biome as BiomeId);
      });
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-perk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.upgradePerk(btn.dataset.perk as PrestigePerkId);
      });
    });
  }

  private renderCodexTab(): void {
    if (!this.dockBodyEl) return;

    let html = `<div class="section-subhead">Achievements (Permanent Global Damage Bonuses)</div>`;

    for (const ach of ACHIEVEMENTS) {
      const val = this.getAchievementProgress(ach);
      const claimed = this.state.claimedAchievements.includes(ach.id);
      const ready = !claimed && val >= ach.target;
      const pct = Math.min(100, Math.round((val / Math.max(1, ach.target)) * 100));

      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="card-info">
              <div class="card-name">${ach.title} <span class="lv-pill">+${Math.round(ach.globalDmgBonus * 100)}% DMG</span></div>
              <div class="card-sub">${ach.desc}</div>
            </div>
            <button class="baked-btn ${ready ? 'primary' : 'secondary'} card-cta" data-ach="${ach.id}" ${ready ? '' : 'disabled'}>
              <span>${claimed ? 'CLAIMED' : ready ? `CLAIM +${ach.rewardCores}` : `${Math.min(val, ach.target)}/${ach.target}`}</span>
            </button>
          </div>
          <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }

    html += `<div class="section-subhead">Illustrated Enemy & Boss Codex (+3% Global DMG Each)</div>`;

    (Object.keys(ENEMY_DEFS) as EnemyTypeId[]).forEach((eid) => {
      const def = ENEMY_DEFS[eid];
      const discovered = this.state.discoveredEnemies.includes(eid);
      const imgFile = def.isBoss ? eid : `enemy_${eid}`;
      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="unit-thumb">
              <img src="./assets/sprites/${imgFile}.png" alt="${def.name}" style="${discovered ? '' : 'filter:brightness(0.08)'}" />
              ${def.isBoss ? `<span class="tier-tag">BOSS</span>` : ''}
            </div>
            <div class="card-info">
              <div class="card-name">${discovered ? def.name : 'Unknown Hostile Machine'}</div>
              <div class="card-sub">${discovered ? (def.isBoss ? 'Colossal Chase Boss • +3% DMG' : 'Rogue Raider • +3% DMG') : 'Encounter in highway combat to log'}</div>
            </div>
          </div>
          ${discovered ? `<p class="justified-copy">${def.lore}</p>` : ''}
        </div>
      `;
    });

    html += `<div class="section-subhead">Convoy Fleet Blueprints</div>`;
    for (const u of CONVOY_UNITS) {
      const unlocked = this.state.units[u.id].unlocked;
      const spriteFile = u.id === 'rig' ? `rig_t${Math.min(3, this.state.chassisTier)}` : `car_${u.id}`;
      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="unit-thumb">
              <img src="./assets/sprites/${spriteFile}.png" alt="${u.name}" style="${unlocked ? '' : 'filter:grayscale(1) opacity(0.5)'}" />
            </div>
            <div class="card-info">
              <div class="card-name">${u.name}</div>
              <div class="card-sub">${u.role} • Synergy: ${u.synergyName}</div>
            </div>
          </div>
          <p class="justified-copy">${u.codexLore}</p>
        </div>
      `;
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-ach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.claimAchievement(btn.dataset.ach || '');
      });
    });
  }

  // ============== GAMEPLAY MUTATION ACTIONS ==============

  private unlockUnit(id: ConvoyUnitId): void {
    const def = UNIT_MAP[id];
    const u = this.state.units[id];
    if (u.unlocked || this.state.scrap < def.unlockCost) return;
    this.state.scrap -= def.unlockCost;
    u.unlocked = true;
    u.level = 1;
    this.state.stats.totalUpgrades += 1;
    this.advanceContracts('upgrades', 1);
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    this.showToast(`${def.name} coupled onto convoy!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private upgradeUnit(id: ConvoyUnitId, count: number, silent: boolean): void {
    const u = this.state.units[id];
    if (!u.unlocked) return;
    let totalCost = 0;
    for (let i = 0; i < count; i++) {
      totalCost += getUnitUpgradeCost(id, u.level + i);
    }
    if (this.state.scrap < totalCost) return;

    const prevTier = getVisualTier(u.level);
    const prevMile = getNextMilestone(u.level).next;
    this.state.scrap -= totalCost;
    u.level += count;
    this.state.stats.totalUpgrades += count;
    this.advanceContracts('upgrades', count);

    if (!silent) audio.playUpgrade();
    this.engine?.recalcStats(false);

    if (u.level >= prevMile && !silent) {
      this.showToast(`MILESTONE SPIKE! ${UNIT_MAP[id].name} Lv.${u.level}!`, 'gold');
    }
    if (getVisualTier(u.level) > prevTier) {
      this.showToast(`${UNIT_MAP[id].name} evolved to Visual Tier ${getVisualTier(u.level)}!`, 'gold');
    }
    if (!silent) {
      persistSaveState(this.state);
      this.renderDock();
    } else {
      this.dockDirty = true;
    }
  }

  private evolveChassis(): void {
    const next = CHASSIS_EVOLUTIONS.find((c) => c.tier === this.state.chassisTier + 1);
    if (!next || this.state.techCores < next.coreCost) return;
    this.state.techCores -= next.coreCost;
    this.state.chassisTier = next.tier;
    audio.playUpgrade();
    this.engine?.recalcStats(true);
    this.showToast(`Flagship evolved to ${next.name}!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private startLabResearch(techId: LabTechId): void {
    const def = LAB_TECHS.find((t) => t.id === techId);
    if (!def) return;
    const lv = this.state.labLevels[techId] || 0;
    if (lv >= def.maxLevel || this.state.labQueue.length >= 2) return;
    if (this.state.labQueue.some((q) => q.techId === techId)) return;
    const cost = getLabCost(def, lv);
    if (this.state.techCores < cost) return;

    this.state.techCores -= cost;
    this.state.labQueue.push({
      techId,
      targetLevel: lv + 1,
      startedAt: Date.now(),
      durationSec: getLabDurationSec(def, lv),
      elapsedSec: 0
    });
    audio.playUpgrade();
    this.showToast(`Researching ${def.name} Lv.${lv + 1} (continues offline!)`, 'info');
    persistSaveState(this.state);
    this.renderDock();
  }

  private executePrestige(): void {
    const bp = getPrestigeBlueprintsPreview(this.state.highestStage);
    if (this.state.highestStage < 20 || bp <= 0) return;

    this.state.blueprints += bp;
    this.state.totalBlueprintsEarned += bp;
    this.state.prestigeCount += 1;

    const headstart = this.state.perks.economy_headstart || 0;
    this.state.stage = 1 + headstart;
    this.state.scrap = 35 + headstart * 280;
    this.state.units = {
      rig: { unlocked: true, level: 1 },
      gatling: { unlocked: false, level: 0 },
      missile: { unlocked: false, level: 0 },
      repair: { unlocked: false, level: 0 },
      shield: { unlocked: false, level: 0 },
      railgun: { unlocked: false, level: 0 }
    };

    audio.playNitroIgnite();
    this.engine?.recalcStats(true);
    this.engine?.startStage(this.state.stage);
    persistSaveState(this.state);
    this.closeModal();
    this.showToast(`New Sector Expedition launched! Earned +${bp} Blueprints!`, 'gold');
    this.renderDock();
    void platform.showNaturalBreakInterstitial();
  }

  private selectOrUnlockBiome(id: BiomeId): void {
    const biome = BIOMES.find((b) => b.id === id);
    if (!biome) return;
    if (!this.state.unlockedBiomes.includes(id)) {
      if (this.state.blueprints < biome.blueprintCost) return;
      this.state.blueprints -= biome.blueprintCost;
      this.state.unlockedBiomes.push(id);
      this.showToast(`Unlocked Highway Biome: ${biome.name}!`, 'gold');
    }
    this.state.activeBiome = id;
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    persistSaveState(this.state);
    this.renderDock();
  }

  private upgradePerk(id: PrestigePerkId): void {
    const def = PRESTIGE_PERKS.find((p) => p.id === id);
    if (!def) return;
    const lv = this.state.perks[id] || 0;
    if (lv >= def.maxLevel) return;
    const cost = getPerkCost(def, lv);
    if (this.state.blueprints < cost) return;
    this.state.blueprints -= cost;
    this.state.perks[id] = lv + 1;
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    persistSaveState(this.state);
    this.renderDock();
  }

  private advanceContracts(type: SaveState['activeContracts'][number]['type'], delta: number): void {
    let changed = false;
    for (const c of this.state.activeContracts) {
      if (c.type === type && c.progress < c.target) {
        c.progress = Math.min(c.target, c.progress + delta);
        changed = true;
      }
    }
    if (changed && this.activeTab === 'weapons') this.dockDirty = true;
  }

  private claimContract(index: number): void {
    const c = this.state.activeContracts[index];
    if (!c || c.progress < c.target) return;
    const stats = computeConvoyStats(this.state, false);
    const scrap = Math.max(40, getEstimatedStageScrap(this.state, stats) * c.rewardScrapMult);
    this.state.scrap += scrap;
    this.state.techCores += c.rewardCores;
    this.state.contractsCompleted += 1;
    this.state.activeContracts[index] = createReplacementContract(index, this.state.contractsCompleted, this.state.stage);
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    this.showToast(`Contract Cleared! +${formatNum(scrap)} Scrap & +${c.rewardCores} Cores`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private getAchievementProgress(ach: AchievementDef): number {
    switch (ach.metric) {
      case 'totalKills':
        return this.state.stats.totalKills;
      case 'highestStage':
        return this.state.highestStage;
      case 'bossesDefeated':
        return this.state.stats.bossesDefeated;
      case 'prestiges':
        return this.state.prestigeCount;
      case 'nitroUsed':
        return this.state.stats.nitroUsed;
      case 'dronesTapped':
        return this.state.stats.dronesTapped;
      case 'contractsDone':
        return this.state.contractsCompleted;
      case 'carsUnlocked':
        return Object.values(this.state.units).filter((u) => u.unlocked).length;
    }
  }

  private hasClaimableAchievement(): boolean {
    return ACHIEVEMENTS.some(
      (a) => !this.state.claimedAchievements.includes(a.id) && this.getAchievementProgress(a) >= a.target
    );
  }

  private claimAchievement(id: string): void {
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach || this.state.claimedAchievements.includes(id)) return;
    if (this.getAchievementProgress(ach) < ach.target) return;
    this.state.claimedAchievements.push(id);
    this.state.techCores += ach.rewardCores;
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    this.showToast(`Achievement Unlocked: ${ach.title} (+${Math.round(ach.globalDmgBonus * 100)}% Global DMG)!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  // ============== DAILY REWARDS LOGIC ==============
  private getTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private canClaimDailyToday(): boolean {
    return this.state.daily.lastClaimDate !== this.getTodayKey();
  }

  private claimDailyReward(): void {
    if (!this.canClaimDailyToday()) return;
    const idx = this.state.daily.dayIndex % 7;
    const entry = DAILY_REWARDS[idx];
    const stats = computeConvoyStats(this.state, false);
    const scrap = Math.max(80, getEstimatedStageScrap(this.state, stats) * entry.scrapMult);
    this.state.scrap += scrap;
    this.state.techCores += entry.cores;
    this.state.daily.lastClaimDate = this.getTodayKey();
    if (!this.state.daily.claimedDays.includes(idx)) this.state.daily.claimedDays.push(idx);
    this.state.daily.dayIndex = (idx + 1) % 7;
    if (this.state.daily.dayIndex === 0) this.state.daily.claimedDays = [];

    audio.playUpgrade();
    persistSaveState(this.state);
    this.showToast(`${entry.label} Claimed: +${formatNum(scrap)} Scrap & +${entry.cores} Cores!`, 'gold');
    this.closeModal();
    this.renderDock();
  }

  // ============== MODALS (ONBOARDING, SETTINGS, DAILY, OFFLINE, BOSS RETRY, PRESTIGE, AD) ==============

  private openModal(kind: ModalKind): void {
    this.activeModal = kind;
    this.renderModal();
  }

  private closeModal(): void {
    this.activeModal = null;
    if (this.modalHostEl) this.modalHostEl.innerHTML = '';
  }

  private promptSimulatedAd(label: string): Promise<boolean> {
    this.adSimLabel = label;
    return new Promise<boolean>((resolve) => {
      this.adSimResolve = resolve;
      this.openModal('ad_sim');
    });
  }

  private renderModal(): void {
    if (!this.modalHostEl || !this.activeModal) return;

    if (this.activeModal === 'onboarding') {
      const steps = [
        {
          title: 'Command the Iron Convoy',
          imgs: ['./assets/sprites/rig_t1.png', './assets/sprites/enemy_buggy.png'],
          body: 'Your armored Flagship Rig rolls continuously along the desert highway, automatically intercepting rogue mechanical raiders and collecting Scrap. Tap anywhere on enemies for support fire or sit back as your battle train clears waves.'
        },
        {
          title: 'Couple War Cars & Hit Spikes',
          imgs: ['./assets/sprites/car_gatling.png', './assets/sprites/car_missile.png'],
          body: 'Couple up to 6 modular battle cars—Gatling, Homing Missiles, Repair Drones, Energy Shields, and Railguns. Every Level 10, 25, 50, 75, and 100 unlocks explosive 2x–3x power spikes and visual armor evolutions!'
        },
        {
          title: 'Overdrive, Bosses & New Sectors',
          imgs: ['./assets/sprites/boss_juggernaut.png', './assets/sprites/supply_drone.png'],
          body: 'Ignite Nitro Overdrive, fire tactical Ultimates against Colossal Chase Bosses every 10 stages, and tap Supply Air-Drop Drones overhead. Your Tech Lab and Scrap Vault keep running even while offline!'
        }
      ];
      const cur = steps[this.onboardingStep];
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">${cur.title}</div>
              <span class="lv-pill">${this.onboardingStep + 1} / 3</span>
            </div>
            <div class="modal-body">
              <div class="onboard-art">
                <img src="${cur.imgs[0]}" alt="" />
                <img src="${cur.imgs[1]}" alt="" />
              </div>
              <p class="justified-copy">${cur.body}</p>
              <div class="onboard-dots">
                ${steps.map((_, i) => `<span class="onboard-dot ${i === this.onboardingStep ? 'active' : ''}"></span>`).join('')}
              </div>
              <div style="display:flex;gap:8px;justify-content:flex-end">
                <button class="baked-btn secondary" id="ob-skip" style="font-size:11px">SKIP</button>
                <button class="baked-btn primary" id="ob-next" style="flex:1;font-size:12px">
                  ${this.onboardingStep < 2 ? 'NEXT BRIEFING →' : 'LAUNCH CONVOY!'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('ob-skip')?.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        this.state.onboardingDone = true;
        persistSaveState(this.state);
        this.closeModal();
      });

      document.getElementById('ob-next')?.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        if (this.onboardingStep < 2) {
          this.onboardingStep++;
          this.renderModal();
        } else {
          this.state.onboardingDone = true;
          persistSaveState(this.state);
          this.closeModal();
          this.showToast('Convoy deployed! Upgrade cars below to dominate Stage 1!', 'gold');
        }
      });
      return;
    }

    if (this.activeModal === 'daily') {
      const claimable = this.canClaimDailyToday();
      const curIdx = this.state.daily.dayIndex % 7;
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">7-Day Convoy Supply Drop</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">Report back daily to collect escalating highway Scrap reserves and Tech Cores for permanent Tech Lab research and Flagship Chassis upgrades.</p>
              <div class="daily-grid">
                ${DAILY_REWARDS.map((d, i) => {
                  const claimed = this.state.daily.claimedDays.includes(i);
                  const isCurrent = i === curIdx && claimable;
                  return `
                    <div class="daily-cell ${i === 6 ? 'day7' : ''} ${isCurrent ? 'current' : ''} ${claimed ? 'claimed' : ''}">
                      <strong style="font-size:11px">${d.label}</strong>
                      <img src="./assets/icons/icon_core.png" style="width:24px;height:24px" alt="" />
                      <span style="font-size:10px;font-weight:800">+${d.cores} Cores</span>
                      <span style="font-size:9px;color:var(--ink-muted)">${claimed ? 'CLAIMED' : `${d.scrapMult}x Scrap`}</span>
                    </div>
                  `;
                }).join('')}
              </div>
              <button class="baked-btn primary" id="btn-claim-daily" style="width:100%" ${claimable ? '' : 'disabled'}>
                ${claimable ? `CLAIM DAY ${curIdx + 1} REWARD` : 'ALREADY CLAIMED TODAY — SEE YOU TOMORROW'}
              </button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('btn-claim-daily')?.addEventListener('click', () => this.claimDailyReward());
      return;
    }

    if (this.activeModal === 'offline' && this.pendingOffline) {
      const rep = this.pendingOffline;
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Welcome Back, Commander</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">While you were away for <strong>${formatTime(rep.elapsedSec)}</strong> (vaulted up to ${formatTime(rep.cappedSec)}), your autonomous convoy patrolled Stage ${this.state.stage} and salvaged heavy reserves.</p>
              <div class="tac-card" style="text-align:center">
                <div style="font-size:11px;color:var(--ink-muted);font-weight:800">OFFLINE SCRAP HAUL</div>
                <div style="font-size:22px;font-weight:900;color:var(--accent-amber)">+${formatNum(rep.scrapEarned)} SCRAP</div>
                ${
                  rep.completedLabNames.length > 0
                    ? `<div class="synergy-chip" style="justify-content:center">Completed Lab: ${rep.completedLabNames.join(', ')}</div>`
                    : ''
                }
              </div>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="off-claim-1x" style="flex:1;font-size:11px">CLAIM 1x</button>
                <button class="baked-btn primary" id="off-claim-2x" style="flex:1.4;font-size:11px">
                  ${this.state.removeAdsPurchased ? 'CLAIM 2x FREE!' : 'WATCH AD • 2x HAUL'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      const finalizeOffline = (mult: number) => {
        const gain = rep.scrapEarned * mult;
        this.state.scrap += gain;
        this.pendingOffline = null;
        audio.playUpgrade();
        persistSaveState(this.state);
        this.showToast(`Claimed +${formatNum(gain)} Offline Scrap!`, 'gold');
        this.closeModal();
        this.renderDock();
      };
      document.getElementById('m-close')?.addEventListener('click', () => finalizeOffline(1));
      document.getElementById('off-claim-1x')?.addEventListener('click', () => finalizeOffline(1));
      document.getElementById('off-claim-2x')?.addEventListener('click', async () => {
        const ok = await platform.showRewardedAd('2x Offline Scrap Earnings', (lbl) => this.promptSimulatedAd(lbl));
        if (ok) finalizeOffline(2);
      });
      return;
    }

    if (this.activeModal === 'boss_retry') {
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Stage ${this.failedBossStage} Chase Boss</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">The Colossal Chase Boss outlasted the timer. Your convoy has regrouped on Stage ${this.state.stage} to farm extra Scrap—or trigger an emergency Shield Refill & instant Boss Rematch now!</p>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="boss-farm" style="flex:1;font-size:11px">FARM STAGE ${this.state.stage}</button>
                <button class="baked-btn nitro" id="boss-retry-ad" style="flex:1.4;font-size:11px">
                  ${this.state.removeAdsPurchased ? 'FREE REMATCH + SHIELD' : 'WATCH AD • RETRY BOSS'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('boss-farm')?.addEventListener('click', () => this.closeModal());
      document.getElementById('boss-retry-ad')?.addEventListener('click', async () => {
        const ok = await platform.showRewardedAd('Full Shield Refill & Boss Rematch', (lbl) =>
          this.promptSimulatedAd(lbl)
        );
        if (ok) {
          this.state.stage = this.failedBossStage;
          this.engine?.refillArmorAndRetryBoss();
          this.closeModal();
          this.showToast(`Full Armor & Shield Refilled! Engaging Stage ${this.failedBossStage} Boss!`, 'gold');
        }
      });
      return;
    }

    if (this.activeModal === 'prestige_confirm') {
      const bp = getPrestigeBlueprintsPreview(this.state.highestStage);
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Confirm New Sector Expedition</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">Launching a New Sector expedition secures <strong>+${bp} Convoy Blueprints</strong> (each granting permanent +12% Global Damage & Scrap) and lets you unlock new Highway Biomes and Command Perks. Current Stage and Car Levels reset to Stage ${1 + (this.state.perks.economy_headstart || 0)}.</p>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="p-cancel" style="flex:1">CANCEL</button>
                <button class="baked-btn nitro" id="p-go" style="flex:1.4">LAUNCH (+${bp} BP)</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('p-cancel')?.addEventListener('click', () => this.closeModal());
      document.getElementById('p-go')?.addEventListener('click', () => this.executePrestige());
      return;
    }

    if (this.activeModal === 'ad_sim') {
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Rewarded Ad Preview</div>
            </div>
            <div class="modal-body" style="text-align:center">
              <p class="justified-copy">On Android devices, this opt-in placement plays an official Google AdMob Rewarded Video for: <strong>${this.adSimLabel}</strong>.</p>
              <div class="milestone-track"><div class="milestone-fill" id="ad-sim-bar" style="width:10%"></div></div>
              <button class="baked-btn primary" id="ad-sim-claim" disabled style="width:100%">Completing Preview (2s)...</button>
            </div>
          </div>
        </div>
      `;
      const bar = document.getElementById('ad-sim-bar');
      const btn = document.getElementById('ad-sim-claim') as HTMLButtonElement | null;
      let pct = 10;
      const timer = window.setInterval(() => {
        pct += 30;
        if (bar) bar.style.width = `${Math.min(100, pct)}%`;
        if (pct >= 100) {
          clearInterval(timer);
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'CLAIM REWARD!';
          }
        }
      }, 450);
      btn?.addEventListener('click', () => {
        const res = this.adSimResolve;
        this.adSimResolve = null;
        this.closeModal();
        res?.(true);
      });
      return;
    }

    if (this.activeModal === 'settings') {
      const s = this.state.settings;
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Settings, Store & About</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <div class="setting-row">
                <strong>Display Theme</strong>
                <div class="buy-mult-group">
                  <button class="mult-chip ${s.theme === 'light' ? 'active' : ''}" id="th-light">Light</button>
                  <button class="mult-chip ${s.theme === 'dark' ? 'active' : ''}" id="th-dark">Dark</button>
                </div>
              </div>

              <div class="setting-row">
                <strong>Combat SFX</strong>
                <input type="range" id="vol-sfx" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}" />
              </div>

              <div class="setting-row">
                <strong>Engine & Wind</strong>
                <input type="range" id="vol-amb" min="0" max="100" value="${Math.round(s.ambientVolume * 100)}" />
              </div>

              <div class="setting-row">
                <strong>Mute All Audio (No Music BGM)</strong>
                <input type="checkbox" id="chk-mute" ${s.muted ? 'checked' : ''} />
              </div>

              <div class="setting-row">
                <strong>Camera Shake</strong>
                <input type="checkbox" id="chk-shake" ${s.screenShake ? 'checked' : ''} />
              </div>

              <div class="setting-row">
                <strong>Floating Damage Numbers</strong>
                <input type="checkbox" id="chk-nums" ${s.floatingNumbers ? 'checked' : ''} />
              </div>

              ${
                (this.state.labLevels.autobot || 0) > 0
                  ? `<div class="setting-row">
                      <strong>Auto-Upgrade Bot</strong>
                      <input type="checkbox" id="chk-autobot" ${s.autoUpgradeEnabled ? 'checked' : ''} />
                    </div>`
                  : ''
              }

              <div class="section-subhead">In-App Purchase (No Ads Forever)</div>
              <div class="tac-card">
                <div class="card-name">Remove Ads Pack — ${REMOVE_ADS_PRICE}</div>
                <p class="justified-copy">Permanently removes all Banner and Interstitial ads and grants instant ad-free access to 2x Offline Earnings, Nitro Frenzy, Boss Rematch, and Lab Boosts.</p>
                <div style="display:flex;gap:6px">
                  <button class="baked-btn primary" id="btn-iap-buy" style="flex:1.4;font-size:11px" ${
                    this.state.removeAdsPurchased ? 'disabled' : ''
                  }>
                    ${this.state.removeAdsPurchased ? 'OWNED — AD-FREE' : `REMOVE ADS (${REMOVE_ADS_PRICE})`}
                  </button>
                  <button class="baked-btn secondary" id="btn-iap-restore" style="flex:1;font-size:11px">RESTORE</button>
                </div>
              </div>

              <div class="section-subhead">Community & Studio</div>
              <div class="grid-2">
                <button class="baked-btn secondary" id="btn-rate" style="font-size:11px">★ RATE GAME</button>
                <button class="baked-btn secondary" id="btn-share" style="font-size:11px">↗ SHARE PROGRESS</button>
              </div>

              <div class="f7-about-card">
                <img src="./assets/brand/f7_mark.svg" alt="F7 Developer" />
                <div>
                  <div style="font-weight:900;font-size:13px;color:#fbbf24">F7 DEVELOPER</div>
                  <div style="font-size:10.5px;color:#cbd5e1">Iron Convoy: Idle Battle • v1.0.0</div>
                </div>
              </div>
              <p class="justified-copy">
                Crafted by F7 Developer with bespoke cel-shaded tactical art, Blender-baked industrial UI plates, non-musical mechanical audio, and zero paid gacha mechanics. Built for reliable offline play and locked 60 FPS performance on Android.
              </p>

              <button class="baked-btn secondary" id="btn-replay-ob" style="font-size:11px">REPLAY 3-STEP TUTORIAL</button>
              <button class="baked-btn nitro" id="btn-reset-save" style="font-size:11px">RESET PROGRESS</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('th-light')?.addEventListener('click', () => {
        audio.playClick();
        this.state.settings.theme = 'light';
        this.applyTheme('light');
        void platform.setThemeStatusBar('light');
        persistSaveState(this.state);
        this.renderModal();
      });
      document.getElementById('th-dark')?.addEventListener('click', () => {
        audio.playClick();
        this.state.settings.theme = 'dark';
        this.applyTheme('dark');
        void platform.setThemeStatusBar('dark');
        persistSaveState(this.state);
        this.renderModal();
      });

      document.getElementById('vol-sfx')?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value) / 100;
        this.state.settings.sfxVolume = val;
        audio.configure(val, this.state.settings.ambientVolume, this.state.settings.muted);
        persistSaveState(this.state);
      });
      document.getElementById('vol-amb')?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value) / 100;
        this.state.settings.ambientVolume = val;
        audio.configure(this.state.settings.sfxVolume, val, this.state.settings.muted);
        persistSaveState(this.state);
      });
      document.getElementById('chk-mute')?.addEventListener('change', (e) => {
        this.state.settings.muted = (e.target as HTMLInputElement).checked;
        audio.configure(this.state.settings.sfxVolume, this.state.settings.ambientVolume, this.state.settings.muted);
        persistSaveState(this.state);
      });
      document.getElementById('chk-shake')?.addEventListener('change', (e) => {
        this.state.settings.screenShake = (e.target as HTMLInputElement).checked;
        persistSaveState(this.state);
      });
      document.getElementById('chk-nums')?.addEventListener('change', (e) => {
        this.state.settings.floatingNumbers = (e.target as HTMLInputElement).checked;
        persistSaveState(this.state);
      });
      document.getElementById('chk-autobot')?.addEventListener('change', (e) => {
        this.state.settings.autoUpgradeEnabled = (e.target as HTMLInputElement).checked;
        persistSaveState(this.state);
      });

      document.getElementById('btn-iap-buy')?.addEventListener('click', async () => {
        audio.playClick();
        const res = await platform.purchaseRemoveAds();
        if (res.success) {
          this.state.removeAdsPurchased = true;
          persistSaveState(this.state);
          this.showToast(res.message, 'gold');
          this.renderModal();
          this.renderDock();
        } else {
          this.showToast(res.message, 'info');
        }
      });

      document.getElementById('btn-iap-restore')?.addEventListener('click', async () => {
        audio.playClick();
        const res = await platform.restorePurchases();
        if (res.removeAds) {
          this.state.removeAdsPurchased = true;
          persistSaveState(this.state);
          this.renderModal();
        }
        this.showToast(res.message, res.removeAds ? 'gold' : 'info');
      });

      document.getElementById('btn-rate')?.addEventListener('click', () => {
        audio.playClick();
        platform.openRateStore();
      });

      document.getElementById('btn-share')?.addEventListener('click', async () => {
        audio.playClick();
        const unlocked = Object.values(this.state.units).filter((u) => u.unlocked).length;
        await platform.shareProgress(this.state.highestStage, unlocked);
        this.showToast('Convoy stats ready to share!', 'info');
      });

      document.getElementById('btn-replay-ob')?.addEventListener('click', () => {
        audio.playClick();
        this.onboardingStep = 0;
        this.openModal('onboarding');
      });

      document.getElementById('btn-reset-save')?.addEventListener('click', () => {
        if (window.confirm('Reset all Iron Convoy progress? This cannot be undone.')) {
          this.state = resetSaveState();
          this.engine?.setStateRef(this.state);
          this.applyTheme(this.state.settings.theme);
          this.closeModal();
          this.renderDock();
          this.showToast('Convoy progress reset cleanly.', 'info');
        }
      });
    }
  }

  private applyTheme(mode: 'light' | 'dark'): void {
    document.documentElement.setAttribute('data-theme', mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#F4EFE6' : '#0F1620');
  }

  private showToast(msg: string, tone: 'info' | 'gold' | 'danger' = 'info'): void {
    if (!this.toastStackEl) return;
    const item = document.createElement('div');
    item.className = `toast-item ${tone}`;
    item.textContent = msg;
    this.toastStackEl.appendChild(item);
    setTimeout(() => {
      item.remove();
    }, 3200);
  }
}
