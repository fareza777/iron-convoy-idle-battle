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
  getUnitUpgradeCost,
  getVisualTier,
  LAB_TECHS,
  PRESTIGE_PERKS,
  ULTIMATE_DEFS,
  ULTIMATE_MAP,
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
import { playCinematicIntro } from './CinematicIntro';

type BuyMult = 1 | 5 | 10 | 'MAX';
type ModalKind =
  | null
  | 'onboarding'
  | 'settings'
  | 'daily'
  | 'offline'
  | 'boss_retry'
  | 'prestige_confirm'
  | 'campaign_victory'
  | 'ad_sim';

export class AppController {
  private root: HTMLElement;
  private state: SaveState;
  private engine: ConvoyBattleEngine | null = null;

  private activeTab: TabId = 'convoy';
  private weaponsSubTab: 'loadout' | 'contracts' = 'loadout';
  private labSubTab: 'research' | 'biomes' | 'prestige' = 'research';
  private codexSubTab: 'awards' | 'hostiles' = 'awards';
  private buyMult: BuyMult = 1;
  private activeModal: ModalKind = null;
  private onboardingStep = 0;
  private pendingOffline: OfflineReport | null = null;
  private failedBossStage = 10;

  private adSimLabel = '';
  private adSimResolve: ((ok: boolean) => void) | null = null;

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
  private lastDisplayedScrap = -1;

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
    await this.runDualSplash();

    if (!this.state.cinematicWatched) {
      await playCinematicIntro(this.root, this.state.settings.muted);
      this.state.cinematicWatched = true;
      persistSaveState(this.state);
    }

    this.pendingOffline = processOfflineProgress(this.state);

    // Mount live gameplay BEFORE initializing AdMob so banner ads never appear over Splash/Intro
    this.mountMainShell();
    this.startEngine();
    this.startUiLoop();

    void platform
      .init(this.state.removeAdsPurchased, () => persistSaveState(this.state))
      .then(() => platform.setThemeStatusBar(this.state.settings.theme));

    if (!this.state.onboardingDone) {
      this.onboardingStep = 0;
      this.openModal('onboarding');
    } else if (this.pendingOffline) {
      this.openModal('offline');
    } else if (this.canClaimDailyToday()) {
      this.openModal('daily');
    }
  }

  private async replayCinematic(): Promise<void> {
    this.closeModal();
    this.engine?.stop();
    if (this.uiInterval) clearInterval(this.uiInterval);
    await playCinematicIntro(this.root, this.state.settings.muted);
    this.mountMainShell();
    this.startEngine();
    this.startUiLoop();
    void platform.showBanner();
  }

  // ============== DUAL SEQUENTIAL SPLASH SCREEN ==============
  private async runDualSplash(): Promise<void> {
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
              <div class="splash-bar-wrap"><div class="splash-bar-fill" id="splash-fill" style="width:14%"></div></div>
              <div class="splash-hint" id="splash-hint">Assembling 12-Car Battle Fleet...</div>
            </div>
          </div>
        </div>
      `;

      const fill = document.getElementById('splash-fill');
      const hint = document.getElementById('splash-hint');
      const el = document.getElementById('splash-1');
      let loaded = false;

      const minDelay = new Promise<void>((r) => setTimeout(r, 1450));
      const preload = sprites.preload((ratio) => {
        if (fill) fill.style.width = `${Math.max(14, Math.round(ratio * 100))}%`;
      });

      Promise.all([preload, minDelay]).then(() => {
        loaded = true;
        if (hint) hint.textContent = 'Ready — Launching F7 Developer...';
        setTimeout(done, 300);
      });

      el?.addEventListener('pointerdown', () => {
        audio.unlock();
        if (loaded) done();
      });
      setTimeout(done, 4200);
    });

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
        video.addEventListener('error', () => setTimeout(done, 1100));
        video.play().catch(() => setTimeout(done, 1500));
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
        <section class="battle-stage" aria-label="Convoy Highway Battlefield">
          <canvas id="battle-canvas"></canvas>

          <div class="hud-top">
            <div class="hud-currencies">
              <div class="curr-pill" id="pill-scrap" title="Scrap">
                <img src="./assets/icons/icon_scrap.png" alt="Scrap" />
                <span id="hud-scrap">0</span>
              </div>
              <div class="curr-pill" title="Tech Cores">
                <img src="./assets/icons/icon_core.png" alt="Cores" />
                <span id="hud-cores">0</span>
              </div>
              <div class="curr-pill" title="Blueprints">
                <img src="./assets/icons/icon_blueprint.png" alt="Blueprints" />
                <span id="hud-bp">0</span>
              </div>
            </div>

            <div class="hud-actions-top">
              <button class="hud-mini-btn" id="btn-speed" title="Toggle Battle Speed">1x</button>
              <button class="hud-mini-btn" id="btn-daily" title="14-Day Supply Rewards">
                <img src="./assets/icons/icon_trophy.png" style="width:18px;height:18px" alt="Daily" />
                <span class="notif-dot" id="daily-dot" style="display:none"></span>
              </button>
              <button class="hud-mini-btn" id="btn-settings" title="Settings & Menu">⚙</button>
            </div>
          </div>

          <div class="hud-stage-wrap">
            <div class="stage-row">
              <div class="stage-pill" id="hud-stage-pill">STAGE 1 • 0/5</div>
              <button class="fight-boss-chip" id="btn-fight-boss" style="display:none" type="button">⚔ FIGHT BOSS</button>
            </div>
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
                <div class="baked-bar-label" id="hud-armor-label">ARMOR 260 / 260</div>
              </div>
              <div class="dps-badge" id="hud-dps">DPS 13</div>
            </div>

            <div class="skills-row" id="skills-row">
              <button class="baked-btn nitro btn-nitro-main" id="btn-nitro" disabled>
                <img src="./assets/icons/icon_nitro.png" alt="" />
                <span id="lbl-nitro">NITRO 35%</span>
              </button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-slot-0"></button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-slot-1"></button>
              <button class="baked-btn secondary btn-ult" id="btn-ult-slot-2"></button>
            </div>
          </div>
        </section>

        <section class="tactical-dock">
          <nav class="dock-tabs" role="tablist">
            <button class="dock-tab active" data-tab="convoy">
              <img src="./assets/icons/icon_scrap.png" alt="" /> Convoy
            </button>
            <button class="dock-tab" data-tab="weapons">
              <img src="./assets/icons/icon_salvo.png" alt="" /> Weapons
            </button>
            <button class="dock-tab" data-tab="lab">
              <img src="./assets/icons/icon_core.png" alt="" /> Lab
            </button>
            <button class="dock-tab" data-tab="codex">
              <img src="./assets/icons/icon_trophy.png" alt="" /> Codex
              <span class="notif-dot" id="codex-dot" style="display:none"></span>
            </button>
          </nav>

          <div class="dock-panel">
            <div class="dock-toolbar">
              <div class="dock-title" id="dock-title">CONVOY FLEET</div>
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
      pillScrap: document.getElementById('pill-scrap'),
      scrap: document.getElementById('hud-scrap'),
      cores: document.getElementById('hud-cores'),
      bp: document.getElementById('hud-bp'),
      speed: document.getElementById('btn-speed'),
      dailyDot: document.getElementById('daily-dot'),
      codexDot: document.getElementById('codex-dot'),
      stagePill: document.getElementById('hud-stage-pill'),
      btnFightBoss: document.getElementById('btn-fight-boss'),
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
      ult0: document.getElementById('btn-ult-slot-0'),
      ult1: document.getElementById('btn-ult-slot-1'),
      ult2: document.getElementById('btn-ult-slot-2')
    };

    this.dockBodyEl = document.getElementById('dock-scroll');
    this.dockTitleEl = document.getElementById('dock-title');
    this.dockToolbarRightEl = document.getElementById('dock-toolbar-right');
    this.toastStackEl = document.getElementById('toast-stack');
    this.modalHostEl = document.getElementById('modal-host');

    this.renderUltimateBarIcons();
    this.bindShellEvents();
    this.renderDock();
  }

  private renderUltimateBarIcons(): void {
    [0, 1, 2].forEach((idx) => {
      const btn = this.hudEls[`ult${idx}`];
      const uid = this.state.equippedUltimates[idx];
      const def = ULTIMATE_MAP[uid];
      if (btn && def) {
        btn.title = `${def.name}: ${def.desc}`;
        btn.innerHTML = `<img src="${def.icon}" alt="" /><span id="lbl-ult-slot-${idx}">${def.shortLabel}</span>`;
      }
    });
  }

  private bindShellEvents(): void {
    document.getElementById('btn-speed')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      const next: 1 | 2 | 3 = this.state.gameSpeed === 1 ? 2 : this.state.gameSpeed === 2 ? 3 : 1;
      this.state.gameSpeed = next;
      this.showToast(`Battle Speed: ${next}x`, 'info');
      persistSaveState(this.state);
    });

    document.getElementById('btn-fight-boss')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      this.engine?.challengeNextBoss();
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
      if (this.engine?.activateNitro()) this.dockDirty = true;
    });

    [0, 1, 2].forEach((idx) => {
      document.getElementById(`btn-ult-slot-${idx}`)?.addEventListener('click', () => {
        audio.unlock();
        const uid = this.state.equippedUltimates[idx];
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
          this.showToast(`Stage ${clearedStage} Boss Defeated!`, 'gold');
          void platform.showNaturalBreakInterstitial();
        }
      },
      onBossFailed: (bossStage) => {
        this.failedBossStage = bossStage;
        persistSaveState(this.state);
        if (!this.activeModal) this.openModal('boss_retry');
      },
      onSupplyClaimed: (kind, scrapAmt) => {
        this.state.stats.dronesTapped += 1;
        this.advanceContracts('drones', 1);
        this.showToast(
          kind === 'hyper' ? '30s Hyper-Ammo Frenzy Active!' : `Supply Drop: +${formatNum(scrapAmt)} Scrap!`,
          'gold'
        );
        this.dockDirty = true;
      },
      onNitroActivated: () => {
        this.state.stats.nitroUsed += 1;
        this.advanceContracts('nitro', 1);
      },
      onCampaignVictory: () => {
        this.state.techCores += 100;
        this.state.blueprints += 50;
        persistSaveState(this.state);
        this.openModal('campaign_victory');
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

    if (this.hudEls.scrap) {
      if (this.lastDisplayedScrap >= 0 && this.state.scrap > this.lastDisplayedScrap && this.hudEls.pillScrap) {
        this.hudEls.pillScrap.classList.add('pop');
        setTimeout(() => this.hudEls.pillScrap?.classList.remove('pop'), 140);
      }
      this.lastDisplayedScrap = this.state.scrap;
      this.hudEls.scrap.textContent = formatNum(this.state.scrap);
    }
    if (this.hudEls.cores) this.hudEls.cores.textContent = formatNum(this.state.techCores);
    if (this.hudEls.bp) this.hudEls.bp.textContent = formatNum(this.state.blueprints);

    if (this.hudEls.speed) {
      this.hudEls.speed.textContent = `${this.state.gameSpeed}x`;
      this.hudEls.speed.classList.toggle('speed-active', this.state.gameSpeed > 1);
    }

    if (this.hudEls.dailyDot) this.hudEls.dailyDot.style.display = this.canClaimDailyToday() ? 'block' : 'none';
    if (this.hudEls.codexDot) this.hudEls.codexDot.style.display = this.hasClaimableAchievement() ? 'block' : 'none';

    if (this.hudEls.stagePill) {
      this.hudEls.stagePill.classList.toggle('boss', snap.isBossStage);
      this.hudEls.stagePill.classList.toggle('elite', snap.isEliteStage && !snap.isBossStage);
      this.hudEls.stagePill.textContent = snap.isBossStage
        ? `BOSS STAGE ${snap.stage} • ${Math.ceil(snap.bossTimerSec)}s`
        : snap.isEliteStage
          ? `ELITE STAGE ${snap.stage} • ${snap.waveKilled}/${snap.waveTotal}`
          : `STAGE ${snap.stage} • ${biome.name.toUpperCase()} • ${snap.waveKilled}/${snap.waveTotal}`;
    }

    if (this.hudEls.btnFightBoss) {
      this.hudEls.btnFightBoss.style.display = snap.farmingPreviousStage ? 'inline-block' : 'none';
    }

    if (this.hudEls.bossWrap && this.hudEls.bossFill && this.hudEls.bossLabel) {
      if (snap.isBossStage && snap.bossName) {
        this.hudEls.bossWrap.style.display = 'block';
        const pct = Math.max(0, Math.min(100, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100));
        this.hudEls.bossFill.style.width = `${pct}%`;
        this.hudEls.bossLabel.textContent = snap.bossTelegraphing
          ? `⚠ ${snap.bossName} — CHARGING SIEGE! TAP EMP!`
          : `${snap.bossName} • ${formatNum(snap.bossHp)} HP`;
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

    if (this.hudEls.dps) this.hudEls.dps.textContent = `DPS ${formatNum(snap.totalDps)}`;

    const nitroBtn = this.hudEls.btnNitro as HTMLButtonElement | null;
    if (nitroBtn && this.hudEls.lblNitro) {
      nitroBtn.style.setProperty('--nitro-pct', `${Math.min(100, Math.max(0, snap.nitroCharge))}%`);
      if (snap.nitroActive) {
        nitroBtn.disabled = true;
        nitroBtn.classList.remove('ready');
        this.hudEls.lblNitro.textContent = `NITRO ${Math.ceil(snap.nitroRemainSec)}s`;
      } else if (snap.nitroCharge >= 100) {
        nitroBtn.disabled = false;
        nitroBtn.classList.add('ready');
        this.hudEls.lblNitro.textContent = 'IGNITE!';
      } else {
        nitroBtn.disabled = true;
        nitroBtn.classList.remove('ready');
        this.hudEls.lblNitro.textContent = `NITRO ${Math.floor(snap.nitroCharge)}%`;
      }
    }

    // Dynamic 3-Slot Equipped Ultimates Bar
    [0, 1, 2].forEach((idx) => {
      const uid = this.state.equippedUltimates[idx];
      const def = ULTIMATE_MAP[uid];
      const btn = this.hudEls[`ult${idx}`] as HTMLButtonElement | null;
      const lbl = document.getElementById(`lbl-ult-slot-${idx}`);
      const cd = snap.ultCooldowns[uid] || 0;
      if (btn && lbl && def) {
        btn.disabled = cd > 0;
        lbl.textContent = cd > 0 ? `${Math.ceil(cd)}s` : def.shortLabel;
        btn.classList.toggle('urgent', uid === 'emp' && cd <= 0 && snap.bossTelegraphing);
      }
    });

    if (this.hudEls.buffStrip) {
      const chips: string[] = [];
      if (snap.overclockUltRemainSec > 0) chips.push(`<div class="buff-chip frenzy">⚡ SURGE ${Math.ceil(snap.overclockUltRemainSec)}s</div>`);
      if (snap.hyperAmmoRemainSec > 0) chips.push(`<div class="buff-chip">⚡ HYPER-AMMO ${Math.ceil(snap.hyperAmmoRemainSec)}s</div>`);
      if (snap.nitroFrenzyRemainSec > 0) chips.push(`<div class="buff-chip frenzy">🔥 FRENZY ${formatTime(snap.nitroFrenzyRemainSec)}</div>`);
      const nextHtml = chips.join('');
      if (this.hudEls.buffStrip.innerHTML !== nextHtml) this.hudEls.buffStrip.innerHTML = nextHtml;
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
        this.showToast(`Lab Complete: ${def?.name || item.techId} Lv.${item.targetLevel}!`, 'gold');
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

    let bestId: ConvoyUnitId | null = null;
    let bestCost = Infinity;
    for (const def of CONVOY_UNITS) {
      const u = this.state.units[def.id];
      if (!u?.unlocked) continue;
      const c = getUnitUpgradeCost(def.id, u.level);
      if (c <= this.state.scrap && c < bestCost) {
        bestCost = c;
        bestId = def.id;
      }
    }
    if (bestId) this.upgradeUnit(bestId, 1, true);
  }

  // ============== 4 DOCK TABS (2x MASSIVE CONTENT, ZERO WALLS OF TEXT!) ==============

  private renderDock(): void {
    if (!this.dockBodyEl || !this.dockTitleEl || !this.dockToolbarRightEl) return;

    if (this.activeTab === 'convoy') {
      const unlocked = CONVOY_UNITS.filter((c) => this.state.units[c.id]?.unlocked).length;
      this.dockTitleEl.textContent = `FLEET (${unlocked}/12)`;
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
      this.dockTitleEl.textContent = 'LOADOUT & CONTRACTS';
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">+${this.state.contractsCompleted * 2}% DMG</span>`;
      this.renderWeaponsTab();
    } else if (this.activeTab === 'lab') {
      this.dockTitleEl.textContent = 'LAB, BIOMES & PERKS';
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">Queue ${this.state.labQueue.length}/3</span>`;
      this.renderLabTab();
    } else {
      this.dockTitleEl.textContent = `CODEX (${this.state.discoveredEnemies.length}/16)`;
      this.dockToolbarRightEl.innerHTML = `<span class="lv-pill">+${this.state.discoveredEnemies.length * 3}% DMG</span>`;
      this.renderCodexTab();
    }
  }

  private refreshDockDynamicState(): void {
    if (!this.dockBodyEl) return;
    const scrollTop = this.dockBodyEl.scrollTop;
    this.renderDock();
    this.dockBodyEl.scrollTop = scrollTop;
  }

  private calcMultiBuy(id: ConvoyUnitId): { count: number; totalCost: number } {
    const u = this.state.units[id];
    if (!u?.unlocked) return { count: 1, totalCost: UNIT_MAP[id].unlockCost };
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
    for (let i = 0; i < this.buyMult; i++) total += getUnitUpgradeCost(id, u.level + i);
    return { count: this.buyMult, totalCost: total };
  }

  private renderConvoyTab(): void {
    if (!this.dockBodyEl) return;
    const stats = computeConvoyStats(this.state, false, false);
    const nextChassis = CHASSIS_EVOLUTIONS.find((c) => c.tier === this.state.chassisTier + 1);
    const currChassis = CHASSIS_EVOLUTIONS[this.state.chassisTier - 1] || CHASSIS_EVOLUTIONS[0];

    let html = `
      <div class="tac-card chassis-card">
        <div class="card-row">
          <div class="unit-thumb">
            <img src="./assets/sprites/rig_t${Math.min(3, this.state.chassisTier)}.png" alt="Chassis" />
            <span class="tier-tag">MK.${this.state.chassisTier}</span>
          </div>
          <div class="card-info">
            <div class="card-name"><span class="card-title-txt">${currChassis.name}</span></div>
            <div class="card-sub">${currChassis.dmgMult}× DMG · ${currChassis.armorMult}× Armor · Tier ${this.state.chassisTier}/8</div>
          </div>
          ${
            nextChassis
              ? `<button class="baked-btn secondary card-cta" data-action="evolve-chassis" ${
                  this.state.techCores < nextChassis.coreCost ? 'disabled' : ''
                }>
                  <span>MK.${nextChassis.tier}</span>
                  <span class="cost-line"><img src="./assets/icons/icon_core.png" alt="" />${nextChassis.coreCost}</span>
                </button>`
              : `<span class="synergy-chip">APEX MK.8</span>`
          }
        </div>
      </div>
    `;

    for (const def of CONVOY_UNITS) {
      const u = this.state.units[def.id] || { unlocked: false, level: 0 };
      const buy = this.calcMultiBuy(def.id);
      const canAfford = this.state.scrap >= buy.totalCost;
      const tier = u.unlocked ? getVisualTier(u.level) : 1;
      const spriteFile =
        def.id === 'rig' ? `rig_t${Math.min(3, Math.max(tier, this.state.chassisTier))}` : `car_${def.id}`;
      const dps = u.unlocked
        ? getUnitEffectiveDps(this.state, def.id, stats.globalDmgMult, stats.globalRofMult, stats.elementalDmgMult)
        : 0;
      const mile = getNextMilestone(u.level);
      const milePct = u.unlocked
        ? Math.min(100, Math.round(((u.level - mile.prev) / Math.max(1, mile.next - mile.prev)) * 100))
        : 0;

      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="unit-thumb">
              <img src="./assets/sprites/${spriteFile}.png" alt="${def.name}" />
              ${u.unlocked ? `<span class="tier-tag">T${tier}</span>` : ''}
            </div>
            <div class="card-info">
              <div class="card-name">
                <span class="card-title-txt">${def.name}</span>
                <span class="lv-pill">${u.unlocked ? `Lv.${u.level}` : 'LOCKED'}</span>
              </div>
              <div class="card-sub">
                ${u.unlocked ? `<strong>${formatNum(dps)} DPS</strong> · ${def.role.split('•')[0].trim()}` : def.synergyDesc}
              </div>
            </div>
            <button
              class="baked-btn ${u.unlocked ? 'primary' : 'secondary'} card-cta"
              data-unit="${def.id}"
              ${canAfford ? '' : 'disabled'}
            >
              <span>${u.unlocked ? `UP +${buy.count}` : 'COUPLE'}</span>
              <span class="cost-line"><img src="./assets/icons/icon_scrap.png" alt="" />${formatNum(buy.totalCost)}</span>
            </button>
          </div>
          ${
            u.unlocked
              ? `<div class="milestone-row">
                  <div class="milestone-track"><div class="milestone-fill" style="width:${milePct}%"></div></div>
                  <div class="milestone-lbl">Lv.${u.level}/${mile.next} → ${mile.bonusLabel}</div>
                </div>`
              : ''
          }
        </div>
      `;
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelector('[data-action="evolve-chassis"]')?.addEventListener('click', () => this.evolveChassis());
    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const id = btn.dataset.unit as ConvoyUnitId;
        if (!this.state.units[id]?.unlocked) this.unlockUnit(id);
        else this.upgradeUnit(id, this.calcMultiBuy(id).count, false);
      });
    });
  }

  private renderWeaponsTab(): void {
    if (!this.dockBodyEl) return;
    const stats = computeConvoyStats(this.state, false, false);
    const estScrap = getEstimatedStageScrap(this.state, stats);
    const hasLabQueue = this.state.labQueue.length > 0;
    const claimableContracts = this.state.activeContracts.filter((c) => c.progress >= c.target).length;

    let html = `
      <div class="subtab-bar">
        <button class="subtab-btn ${this.weaponsSubTab === 'loadout' ? 'active' : ''}" data-wsub="loadout">Loadout & Boosts</button>
        <button class="subtab-btn ${this.weaponsSubTab === 'contracts' ? 'active' : ''}" data-wsub="contracts">
          Contracts${claimableContracts > 0 ? ` (${claimableContracts}!)` : ''}
        </button>
      </div>
    `;

    if (this.weaponsSubTab === 'loadout') {
      html += `
        <div class="tac-card">
          <div style="display:flex;flex-wrap:wrap;gap:5px">
            ${
              stats.activeSynergies.length > 0
                ? stats.activeSynergies.map((s) => `<span class="synergy-chip">★ ${s}</span>`).join('')
                : `<span class="card-sub">Couple War Cars to activate combat synergies.</span>`
            }
          </div>
        </div>

        <div class="section-subhead">Ultimate Loadout (Pick 3 of 6)</div>
        <div class="grid-2">
          ${ULTIMATE_DEFS.map((u) => {
            const unlocked = this.state.highestStage >= u.unlockStage;
            const equipped = this.state.equippedUltimates.includes(u.id);
            return `
              <div class="tac-card">
                <div>
                  <div class="card-name" style="font-size:13px">
                    <img src="${u.icon}" style="width:17px;height:17px" alt="" /> ${u.name}
                  </div>
                  <div class="card-sub" style="font-size:11.5px">${u.desc}</div>
                </div>
                <button class="baked-btn ${equipped ? 'primary' : 'secondary'}" style="width:100%;font-size:11.5px" data-equip-ult="${u.id}" ${
                  !unlocked || equipped ? 'disabled' : ''
                }>
                  ${!unlocked ? `STAGE ${u.unlockStage}` : equipped ? 'EQUIPPED' : 'EQUIP'}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="section-subhead">Tactical Support Boosts</div>
        <div class="grid-2">
          <div class="tac-card">
            <div>
              <div class="card-name" style="font-size:13.5px">10m Frenzy</div>
              <div class="card-sub" style="font-size:11.5px">+50% ROF • +35% DMG</div>
            </div>
            <button class="baked-btn nitro" style="width:100%;font-size:11.5px" data-boost="frenzy">
              ${this.state.removeAdsPurchased ? 'FREE 10m' : 'AD • 10m'}
            </button>
          </div>
          <div class="tac-card">
            <div>
              <div class="card-name" style="font-size:13.5px">Lab Rush</div>
              <div class="card-sub" style="font-size:11.5px">Cut Lab timer -15m</div>
            </div>
            <button class="baked-btn secondary" style="width:100%;font-size:11.5px" data-boost="lab" ${hasLabQueue ? '' : 'disabled'}>
              ${this.state.removeAdsPurchased ? 'FREE -15m' : 'AD • -15m'}
            </button>
          </div>
        </div>
      `;
    } else {
      html += `<div class="section-subhead">Contracts (+2% Permanent DMG Each)</div>`;
      this.state.activeContracts.forEach((c, idx) => {
        const done = c.progress >= c.target;
        const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
        const scrapReward = Math.max(35, estScrap * c.rewardScrapMult);
        html += `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name">${c.title}</div>
                <div class="card-sub">+${formatNum(scrapReward)} Scrap • +${c.rewardCores} Cores</div>
              </div>
              <button class="baked-btn ${done ? 'primary' : 'secondary'} card-cta" data-claim-contract="${idx}" ${done ? '' : 'disabled'}>
                <span>${done ? 'CLAIM' : `${c.progress}/${c.target}`}</span>
              </button>
            </div>
            <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      });
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-wsub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        this.weaponsSubTab = btn.dataset.wsub as 'loadout' | 'contracts';
        this.renderDock();
      });
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-equip-ult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        const uid = btn.dataset.equipUlt as UltimateId;
        if (!this.state.equippedUltimates.includes(uid)) {
          this.state.equippedUltimates = [this.state.equippedUltimates[1], this.state.equippedUltimates[2], uid];
          this.renderUltimateBarIcons();
          persistSaveState(this.state);
          this.showToast(`Equipped ${ULTIMATE_MAP[uid].name}!`, 'gold');
          this.renderDock();
        }
      });
    });

    this.dockBodyEl.querySelector('[data-boost="frenzy"]')?.addEventListener('click', async () => {
      audio.playClick();
      const ok = await platform.showRewardedAd('10m Nitro Frenzy (+50% ROF & +35% DMG)', (lbl) =>
        this.promptSimulatedAd(lbl)
      );
      if (ok) {
        this.state.nitroFrenzyUntil = Math.max(Date.now(), this.state.nitroFrenzyUntil) + 600_000;
        this.engine?.recalcStats(false);
        persistSaveState(this.state);
        this.showToast('10m Nitro Frenzy Active!', 'gold');
      }
    });

    this.dockBodyEl.querySelector('[data-boost="lab"]')?.addEventListener('click', async () => {
      audio.playClick();
      if (this.state.labQueue.length === 0) return;
      const ok = await platform.showRewardedAd('Lab Rush (-15 Minutes)', (lbl) => this.promptSimulatedAd(lbl));
      if (ok) {
        for (const item of this.state.labQueue) item.elapsedSec += 900;
        this.tickLabQueue(0.01);
        this.renderDock();
      }
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-claim-contract]').forEach((btn) => {
      btn.addEventListener('click', () => this.claimContract(Number(btn.dataset.claimContract)));
    });
  }

  private renderLabTab(): void {
    if (!this.dockBodyEl) return;
    const bpGain = getPrestigeBlueprintsPreview(this.state.highestStage, this.state);
    const canPrestige = this.state.highestStage >= 20 && bpGain > 0;

    let html = `
      <div class="subtab-bar">
        <button class="subtab-btn ${this.labSubTab === 'research' ? 'active' : ''}" data-lsub="research">Research (12)</button>
        <button class="subtab-btn ${this.labSubTab === 'biomes' ? 'active' : ''}" data-lsub="biomes">Biomes (${this.state.unlockedBiomes.length}/8)</button>
        <button class="subtab-btn ${this.labSubTab === 'prestige' ? 'active' : ''}" data-lsub="prestige">Prestige${canPrestige ? '!' : ''}</button>
      </div>
    `;

    if (this.labSubTab === 'research') {
      for (const item of this.state.labQueue) {
        const def = LAB_TECHS.find((t) => t.id === item.techId);
        const rem = Math.max(0, item.durationSec - item.elapsedSec);
        const pct = Math.min(100, Math.round((item.elapsedSec / Math.max(1, item.durationSec)) * 100));
        html += `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name">🔬 ${def?.name || item.techId} → Lv.${item.targetLevel}</div>
              </div>
              <span class="synergy-chip" id="lab-timer-${item.techId}">${formatTime(rem)}</span>
            </div>
            <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }

      for (const def of LAB_TECHS) {
        const lv = this.state.labLevels[def.id] || 0;
        const queued = this.state.labQueue.some((q) => q.techId === def.id);
        const isMax = lv >= def.maxLevel;
        const cost = getLabCost(def, lv);
        const dur = getLabDurationSec(def, lv);
        const canStart = !isMax && !queued && this.state.labQueue.length < 3 && this.state.techCores >= cost;

        html += `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name"><span class="card-title-txt">${def.name}</span> <span class="lv-pill">Lv.${lv}/${def.maxLevel}</span></div>
                <div class="card-sub">${def.effectPerLevel} · ${formatTime(dur)}</div>
              </div>
              <button class="baked-btn primary card-cta" data-start-lab="${def.id}" ${canStart ? '' : 'disabled'}>
                <span>${isMax ? 'MAX' : queued ? 'ACTIVE' : 'START'}</span>
                ${!isMax && !queued ? `<span class="cost-line"><img src="./assets/icons/icon_core.png" alt="" />${cost}</span>` : ''}
              </button>
            </div>
          </div>
        `;
      }
    } else if (this.labSubTab === 'biomes') {
      html += `
        <div class="grid-2">
          ${BIOMES.map((b) => {
            const unlocked = this.state.unlockedBiomes.includes(b.id);
            const active = this.state.activeBiome === b.id;
            const canBuy = !unlocked && this.state.blueprints >= b.blueprintCost;
            return `
              <div class="tac-card">
                <div>
                  <div class="card-name" style="font-size:13px">${b.name}</div>
                  <div class="card-sub" style="font-size:11.5px">${b.scrapMult}x Scrap • +${b.coreBonus} Core</div>
                </div>
                <button class="baked-btn ${active ? 'secondary' : 'primary'}" style="width:100%;font-size:11.5px" data-biome="${b.id}" ${
                  active || (!unlocked && !canBuy) ? 'disabled' : ''
                }>
                  ${active ? 'ACTIVE' : unlocked ? 'DEPLOY' : `${b.blueprintCost} BP`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      html += `
        <div class="tac-card">
          <div class="card-row">
            <div class="card-info">
              <div class="card-name">Deploy New Sector</div>
              <div class="card-sub">Each Blueprint: +12% Permanent DMG & Scrap</div>
            </div>
            <button class="baked-btn nitro card-cta" id="btn-prestige-open" ${canPrestige ? '' : 'disabled'}>
              <span>${canPrestige ? `+${bpGain} BP` : 'STG 20'}</span>
              <span class="cost-line"><img src="./assets/icons/icon_blueprint.png" alt="" />PRESTIGE</span>
            </button>
          </div>
        </div>
        <div class="section-subhead">12 Permanent Perks (Zero Gacha)</div>
        ${PRESTIGE_PERKS.map((p) => {
          const lv = this.state.perks[p.id] || 0;
          const isMax = lv >= p.maxLevel;
          const cost = getPerkCost(p, lv);
          const canBuy = !isMax && this.state.blueprints >= cost;
          return `
            <div class="tac-card">
              <div class="card-row">
                <div class="card-info">
                  <div class="card-name"><span class="card-title-txt">${p.name}</span> <span class="lv-pill">${p.branch} ${lv}/${p.maxLevel}</span></div>
                  <div class="card-sub">${p.desc}</div>
                </div>
                <button class="baked-btn secondary card-cta" data-perk="${p.id}" ${canBuy ? '' : 'disabled'}>
                  <span>${isMax ? 'MAX' : 'BUY'}</span>
                  ${!isMax ? `<span class="cost-line"><img src="./assets/icons/icon_blueprint.png" alt="" />${cost}</span>` : ''}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      `;
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-lsub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        this.labSubTab = btn.dataset.lsub as 'research' | 'biomes' | 'prestige';
        this.renderDock();
      });
    });
    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-start-lab]').forEach((btn) => {
      btn.addEventListener('click', () => this.startLabResearch(btn.dataset.startLab as LabTechId));
    });
    document.getElementById('btn-prestige-open')?.addEventListener('click', () => {
      audio.playClick();
      this.openModal('prestige_confirm');
    });
    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-biome]').forEach((btn) => {
      btn.addEventListener('click', () => this.selectOrUnlockBiome(btn.dataset.biome as BiomeId));
    });
    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-perk]').forEach((btn) => {
      btn.addEventListener('click', () => this.upgradePerk(btn.dataset.perk as PrestigePerkId));
    });
  }

  private renderCodexTab(): void {
    if (!this.dockBodyEl) return;

    let html = `
      <div class="subtab-bar">
        <button class="subtab-btn ${this.codexSubTab === 'awards' ? 'active' : ''}" data-csub="awards">Awards (${this.state.claimedAchievements.length}/20)</button>
        <button class="subtab-btn ${this.codexSubTab === 'hostiles' ? 'active' : ''}" data-csub="hostiles">Hostiles (${this.state.discoveredEnemies.length}/16)</button>
      </div>
    `;

    if (this.codexSubTab === 'awards') {
      for (const ach of ACHIEVEMENTS) {
        const val = this.getAchievementProgress(ach);
        const claimed = this.state.claimedAchievements.includes(ach.id);
        const ready = !claimed && val >= ach.target;
        const pct = Math.min(100, Math.round((val / Math.max(1, ach.target)) * 100));

        html += `
          <div class="tac-card">
            <div class="card-row">
              <div class="card-info">
                <div class="card-name"><span class="card-title-txt">${ach.title}</span> <span class="lv-pill">+${Math.round(ach.globalDmgBonus * 100)}%</span></div>
                <div class="card-sub">${ach.desc}</div>
              </div>
              <button class="baked-btn ${ready ? 'primary' : 'secondary'} card-cta" data-ach="${ach.id}" ${ready ? '' : 'disabled'}>
                <span>${claimed ? 'DONE' : ready ? `+${ach.rewardCores} CORES` : `${Math.min(val, ach.target)}/${ach.target}`}</span>
              </button>
            </div>
            <div class="milestone-track"><div class="milestone-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }
    } else {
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
                <div class="card-name"><span class="card-title-txt">${discovered ? def.name : 'Undiscovered Hostile'}</span></div>
                <div class="card-sub wrap-ok">${discovered ? def.lore : 'Encounter in highway battle to log.'}</div>
              </div>
            </div>
          </div>
        `;
      });
    }

    this.dockBodyEl.innerHTML = html;

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-csub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        this.codexSubTab = btn.dataset.csub as 'awards' | 'hostiles';
        this.renderDock();
      });
    });

    this.dockBodyEl.querySelectorAll<HTMLButtonElement>('[data-ach]').forEach((btn) => {
      btn.addEventListener('click', () => this.claimAchievement(btn.dataset.ach || ''));
    });
  }

  // ============== GAMEPLAY MUTATION ACTIONS ==============

  private unlockUnit(id: ConvoyUnitId): void {
    const def = UNIT_MAP[id];
    const u = this.state.units[id];
    if (u?.unlocked || this.state.scrap < def.unlockCost) return;
    this.state.scrap -= def.unlockCost;
    this.state.units[id] = { unlocked: true, level: 1 };
    this.state.stats.totalUpgrades += 1;
    this.advanceContracts('upgrades', 1);
    audio.playCarCoupled();
    this.engine?.recalcStats(false, id);
    this.showToast(`${def.name} coupled onto convoy!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private upgradeUnit(id: ConvoyUnitId, count: number, silent: boolean): void {
    const u = this.state.units[id];
    if (!u?.unlocked) return;
    let totalCost = 0;
    for (let i = 0; i < count; i++) totalCost += getUnitUpgradeCost(id, u.level + i);
    if (this.state.scrap < totalCost) return;

    const prevTier = getVisualTier(u.level);
    const prevMile = getNextMilestone(u.level).next;
    this.state.scrap -= totalCost;
    u.level += count;
    this.state.stats.totalUpgrades += count;
    this.advanceContracts('upgrades', count);

    if (!silent) audio.playUpgrade();
    this.engine?.recalcStats(false);

    if (u.level >= prevMile && !silent) this.showToast(`MILESTONE SPIKE! ${UNIT_MAP[id].name} Lv.${u.level}!`, 'gold');
    if (getVisualTier(u.level) > prevTier) this.showToast(`${UNIT_MAP[id].name} evolved to Tier ${getVisualTier(u.level)}!`, 'gold');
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
    audio.playCarCoupled();
    this.engine?.recalcStats(true, 'rig');
    this.showToast(`Flagship evolved to ${next.name}!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private startLabResearch(techId: LabTechId): void {
    const def = LAB_TECHS.find((t) => t.id === techId);
    if (!def) return;
    const lv = this.state.labLevels[techId] || 0;
    if (lv >= def.maxLevel || this.state.labQueue.length >= 3) return;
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
    this.showToast(`Researching ${def.name} Lv.${lv + 1}!`, 'info');
    persistSaveState(this.state);
    this.renderDock();
  }

  private executePrestige(): void {
    const bp = getPrestigeBlueprintsPreview(this.state.highestStage, this.state);
    if (this.state.highestStage < 20 || bp <= 0) return;

    this.state.blueprints += bp;
    this.state.totalBlueprintsEarned += bp;
    this.state.prestigeCount += 1;

    const headstart = this.state.perks.economy_headstart || 0;
    this.state.stage = 1 + headstart * 2;
    this.state.farmingPreviousStage = false;
    this.state.scrap = 30 + headstart * 320;
    for (const def of CONVOY_UNITS) {
      this.state.units[def.id] = def.id === 'rig' ? { unlocked: true, level: 1 } : { unlocked: false, level: 0 };
    }

    audio.playNitroIgnite();
    this.engine?.recalcStats(true);
    this.engine?.startStage(this.state.stage);
    persistSaveState(this.state);
    this.closeModal();
    this.showToast(`New Sector launched! +${bp} Blueprints!`, 'gold');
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
      this.showToast(`Unlocked: ${biome.name}!`, 'gold');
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
    const stats = computeConvoyStats(this.state, false, false);
    const scrap = Math.max(35, getEstimatedStageScrap(this.state, stats) * c.rewardScrapMult);
    this.state.scrap += scrap;
    this.state.techCores += c.rewardCores;
    this.state.contractsCompleted += 1;
    this.state.activeContracts[index] = createReplacementContract(index, this.state.contractsCompleted, this.state.stage);
    audio.playUpgrade();
    this.engine?.recalcStats(false);
    this.showToast(`+${formatNum(scrap)} Scrap & +${c.rewardCores} Cores!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  private getAchievementProgress(ach: AchievementDef): number {
    switch (ach.metric) {
      case 'totalKills': return this.state.stats.totalKills;
      case 'highestStage': return this.state.highestStage;
      case 'bossesDefeated': return this.state.stats.bossesDefeated;
      case 'prestiges': return this.state.prestigeCount;
      case 'nitroUsed': return this.state.stats.nitroUsed;
      case 'dronesTapped': return this.state.stats.dronesTapped;
      case 'contractsDone': return this.state.contractsCompleted;
      case 'carsUnlocked': return Object.values(this.state.units).filter((u) => u.unlocked).length;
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
    this.showToast(`${ach.title}: +${Math.round(ach.globalDmgBonus * 100)}% Global DMG!`, 'gold');
    persistSaveState(this.state);
    this.renderDock();
  }

  // ============== 14-DAY DAILY REWARDS ==============
  private getTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private canClaimDailyToday(): boolean {
    return this.state.daily.lastClaimDate !== this.getTodayKey();
  }

  private claimDailyReward(): void {
    if (!this.canClaimDailyToday()) return;
    const idx = this.state.daily.dayIndex % 14;
    const entry = DAILY_REWARDS[idx];
    const stats = computeConvoyStats(this.state, false, false);
    const scrap = Math.max(60, getEstimatedStageScrap(this.state, stats) * entry.scrapMult);
    this.state.scrap += scrap;
    this.state.techCores += entry.cores;
    this.state.daily.lastClaimDate = this.getTodayKey();
    if (!this.state.daily.claimedDays.includes(idx)) this.state.daily.claimedDays.push(idx);
    this.state.daily.dayIndex = (idx + 1) % 14;
    if (this.state.daily.dayIndex === 0) this.state.daily.claimedDays = [];

    audio.playUpgrade();
    persistSaveState(this.state);
    this.showToast(`${entry.label}: +${formatNum(scrap)} Scrap & +${entry.cores} Cores!`, 'gold');
    this.closeModal();
    this.renderDock();
  }

  // ============== MODALS ==============
  private openModal(kind: ModalKind): void {
    this.activeModal = kind;
    if (kind === 'onboarding') {
      this.engine?.setCombatPaused(true);
    }
    this.renderModal();
  }

  private closeModal(): void {
    const wasOnboarding = this.activeModal === 'onboarding';
    this.activeModal = null;
    if (wasOnboarding) {
      this.engine?.setCombatPaused(false);
    }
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
          title: 'Roll Out & Fire',
          imgs: ['./assets/sprites/rig_t1.png', './assets/sprites/enemy_buggy.png'],
          body: 'Your Iron Flagship fires automatically at raiders. Tap enemies for extra shots and collect Scrap.'
        },
        {
          title: 'Couple 12 War Cars',
          imgs: ['./assets/sprites/car_gatling.png', './assets/sprites/car_tesla.png'],
          body: 'Unlock up to 12 modular cars—Flamer, Flak, Mortar, Tesla, Cryo & Orbital! Hit Lv. 10/25/50/75/100 for huge power spikes.'
        },
        {
          title: 'Conquer 8 Biomes & 6 Bosses',
          imgs: ['./assets/sprites/boss_juggernaut.png', './assets/sprites/supply_drone.png'],
          body: 'Swap 6 Tactical Ultimates, interrupt Boss Siege volleys with EMP, and reach the Stage 100 Omega Sky-Citadel Finale!'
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
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="ob-skip" style="font-size:12px">SKIP</button>
                <button class="baked-btn primary" id="ob-next" style="flex:1;font-size:13px">
                  ${this.onboardingStep < 2 ? 'NEXT →' : 'DEPLOY CONVOY!'}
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
          this.showToast('Convoy rolling! Upgrade cars below!', 'gold');
        }
      });
      return;
    }

    if (this.activeModal === 'daily') {
      const claimable = this.canClaimDailyToday();
      const curIdx = this.state.daily.dayIndex % 14;
      const pageStart = curIdx >= 7 ? 7 : 0;
      const pageDays = DAILY_REWARDS.slice(pageStart, pageStart + 7);
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">14-Day Supply Drop (Week ${pageStart === 0 ? 1 : 2})</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <div class="daily-grid">
                ${pageDays
                  .map((d, offset) => {
                    const i = pageStart + offset;
                    const claimed = this.state.daily.claimedDays.includes(i);
                    const isCurrent = i === curIdx && claimable;
                    return `
                      <div class="daily-cell ${offset === 6 ? 'day7' : ''} ${isCurrent ? 'current' : ''} ${claimed ? 'claimed' : ''}">
                        <strong style="font-size:12.5px">${d.label}</strong>
                        <img src="./assets/icons/icon_core.png" style="width:26px;height:26px" alt="" />
                        <span style="font-size:12px;font-weight:900">+${d.cores} Cores</span>
                        <span style="font-size:11px;color:var(--ink-secondary)">${claimed ? 'DONE' : `${d.scrapMult}x Scrap`}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
              <button class="baked-btn primary" id="btn-claim-daily" style="width:100%;font-size:13px" ${claimable ? '' : 'disabled'}>
                ${claimable ? `CLAIM DAY ${curIdx + 1}` : 'CLAIMED TODAY'}
              </button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('btn-claim-daily')?.addEventListener('click', () => this.claimDailyReward());
      return;
    }

    if (this.activeModal === 'campaign_victory') {
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">🏆 STAGE 100 VICTORY!</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body" style="text-align:center">
              <div class="onboard-art">
                <img src="./assets/sprites/rig_t3.png" alt="" />
                <img src="./assets/sprites/boss_omega.png" alt="" />
              </div>
              <p class="justified-copy"><strong>Omega Sky-Citadel Destroyed!</strong> You have liberated all continental highways! Claimed <strong>+100 Tech Cores & +50 Blueprints</strong>. Endless Mode (Stage 101+) is now unlocked!</p>
              <button class="baked-btn primary" id="btn-endless" style="width:100%">ENTER ENDLESS MODE →</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('btn-endless')?.addEventListener('click', () => this.closeModal());
      return;
    }

    if (this.activeModal === 'offline' && this.pendingOffline) {
      const rep = this.pendingOffline;
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Offline Haul Ready</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">Away for <strong>${formatTime(rep.elapsedSec)}</strong> (${rep.elapsedSec > rep.cappedSec ? `capped at ${formatTime(rep.capSec)}` : `${formatTime(rep.capSec)} vault cap`}). Your convoy patrolled Stage ${this.state.stage}.</p>
              <div class="tac-card" style="text-align:center">
                <div style="font-size:24px;font-weight:900;color:var(--accent-amber)">+${formatNum(rep.scrapEarned)} SCRAP</div>
                ${rep.completedLabNames.length > 0 ? `<div class="synergy-chip" style="justify-content:center">Lab Done: ${rep.completedLabNames.join(', ')}</div>` : ''}
              </div>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="off-claim-1x" style="flex:1;font-size:12px">CLAIM 1x</button>
                <button class="baked-btn primary" id="off-claim-2x" style="flex:1.4;font-size:12px">
                  ${this.state.removeAdsPurchased ? 'CLAIM 2x FREE' : 'AD • 2x HAUL'}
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
        this.showToast(`+${formatNum(gain)} Offline Scrap!`, 'gold');
        this.closeModal();
        this.renderDock();
      };
      document.getElementById('m-close')?.addEventListener('click', () => finalizeOffline(1));
      document.getElementById('off-claim-1x')?.addEventListener('click', () => finalizeOffline(1));
      document.getElementById('off-claim-2x')?.addEventListener('click', async () => {
        const ok = await platform.showRewardedAd('2x Offline Scrap', (lbl) => this.promptSimulatedAd(lbl));
        if (ok) finalizeOffline(2);
      });
      return;
    }

    if (this.activeModal === 'boss_retry') {
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Boss Stage ${this.failedBossStage}</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">Farm Stage ${this.state.stage} to hit your next Milestone Spike, then tap <strong>FIGHT BOSS</strong>—or refill Armor & Shield for an instant rematch!</p>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="boss-farm" style="flex:1;font-size:12px">FARM STG ${this.state.stage}</button>
                <button class="baked-btn nitro" id="boss-retry-ad" style="flex:1.4;font-size:12px">
                  ${this.state.removeAdsPurchased ? 'FREE REMATCH' : 'AD • RETRY BOSS'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('m-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('boss-farm')?.addEventListener('click', () => this.closeModal());
      document.getElementById('boss-retry-ad')?.addEventListener('click', async () => {
        const ok = await platform.showRewardedAd('Shield Refill & Boss Rematch', (lbl) => this.promptSimulatedAd(lbl));
        if (ok) {
          this.state.stage = this.failedBossStage;
          this.engine?.refillArmorAndRetryBoss();
          this.closeModal();
          this.showToast(`Armor & Shield Refilled! Engaging Stage ${this.failedBossStage}!`, 'gold');
        }
      });
      return;
    }

    if (this.activeModal === 'prestige_confirm') {
      const bp = getPrestigeBlueprintsPreview(this.state.highestStage, this.state);
      this.modalHostEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box">
            <div class="modal-header">
              <div class="modal-title">Deploy New Sector?</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <p class="justified-copy">Claim <strong>+${bp} Convoy Blueprints</strong> (+12% permanent DMG & Scrap each). Stage & Car Levels reset; Chassis, Lab, Biomes & Codex stay forever.</p>
              <div style="display:flex;gap:8px">
                <button class="baked-btn secondary" id="p-cancel" style="flex:1;font-size:12px">CANCEL</button>
                <button class="baked-btn nitro" id="p-go" style="flex:1.4;font-size:12px">LAUNCH (+${bp} BP)</button>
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
              <p class="justified-copy">Reward: <strong>${this.adSimLabel}</strong></p>
              <div class="milestone-track"><div class="milestone-fill" id="ad-sim-bar" style="width:15%"></div></div>
              <button class="baked-btn primary" id="ad-sim-claim" disabled style="width:100%;font-size:13px">Loading (2s)...</button>
            </div>
          </div>
        </div>
      `;
      const bar = document.getElementById('ad-sim-bar');
      const btn = document.getElementById('ad-sim-claim') as HTMLButtonElement | null;
      let pct = 15;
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
      }, 420);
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
              <div class="modal-title">Settings & Studio</div>
              <button class="modal-close" id="m-close">✕</button>
            </div>
            <div class="modal-body">
              <div class="setting-row">
                <strong>Theme</strong>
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
                <strong>Mute Audio</strong>
                <input type="checkbox" id="chk-mute" ${s.muted ? 'checked' : ''} />
              </div>

              <div class="setting-row">
                <strong>Camera Shake</strong>
                <input type="checkbox" id="chk-shake" ${s.screenShake ? 'checked' : ''} />
              </div>

              <div class="setting-row">
                <strong>Damage Numbers</strong>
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

              <div class="tac-card">
                <div class="card-name">Remove Ads — ${REMOVE_ADS_PRICE}</div>
                <div class="card-sub">No Banners/Interstitials + Free 2x Offline & Boosts forever.</div>
                <div style="display:flex;gap:6px">
                  <button class="baked-btn primary" id="btn-iap-buy" style="flex:1.4;font-size:12px" ${
                    this.state.removeAdsPurchased ? 'disabled' : ''
                  }>
                    ${this.state.removeAdsPurchased ? 'OWNED' : `BUY ${REMOVE_ADS_PRICE}`}
                  </button>
                  <button class="baked-btn secondary" id="btn-iap-restore" style="flex:1;font-size:12px">RESTORE</button>
                </div>
              </div>

              <div class="grid-2">
                <button class="baked-btn secondary" id="btn-rate" style="font-size:12px">★ RATE</button>
                <button class="baked-btn secondary" id="btn-share" style="font-size:12px">↗ SHARE</button>
              </div>

              <div class="grid-2">
                <button class="baked-btn secondary" id="btn-replay-cine" style="font-size:11.5px">▶ INTRO VO</button>
                <button class="baked-btn secondary" id="btn-replay-ob" style="font-size:11.5px">? TUTORIAL</button>
              </div>

              <div class="f7-about-card">
                <img src="./assets/brand/f7_mark.svg" alt="F7 Developer" />
                <div>
                  <div style="font-weight:900;font-size:14px;color:#fbbf24">F7 DEVELOPER</div>
                  <div style="font-size:12px;color:#e2e8f0">Iron Convoy: Idle Battle • v1.2.0</div>
                </div>
              </div>
              <p class="justified-copy">
                Built by F7 Developer with 12 modular cars, 8 biomes, 6 colossal bosses, non-musical mechanical audio, offline progression, and zero paid gacha.
              </p>

              <button class="baked-btn nitro" id="btn-reset-save" style="font-size:12px">RESET PROGRESS</button>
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

      document.getElementById('btn-replay-cine')?.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        void this.replayCinematic();
      });

      document.getElementById('btn-replay-ob')?.addEventListener('click', () => {
        audio.playClick();
        this.onboardingStep = 0;
        this.openModal('onboarding');
      });

      document.getElementById('btn-reset-save')?.addEventListener('click', () => {
        if (window.confirm('Reset all Iron Convoy progress?')) {
          this.state = resetSaveState();
          this.engine?.setStateRef(this.state);
          this.renderUltimateBarIcons();
          this.applyTheme(this.state.settings.theme);
          this.closeModal();
          this.renderDock();
          this.showToast('Progress reset.', 'info');
        }
      });
    }
  }

  private applyTheme(mode: 'light' | 'dark'): void {
    document.documentElement.setAttribute('data-theme', mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#F5F1E9' : '#0C111A');
  }

  private showToast(msg: string, tone: 'info' | 'gold' | 'danger' = 'info'): void {
    if (!this.toastStackEl || this.activeModal === 'onboarding') return;
    const item = document.createElement('div');
    item.className = `toast-item ${tone}`;
    item.textContent = msg;
    this.toastStackEl.appendChild(item);
    setTimeout(() => item.remove(), 3100);
  }
}
