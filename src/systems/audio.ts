/**
 * Enhanced Procedural Non-Musical Tactile Audio Engine
 * Strictly compliant with Prinsip Salaf: ZERO musical instruments, melodies, or harmonic BGM.
 * Layered physical mechanical transients, filtered noise bursts, diesel engine rumble,
 * canyon wind, pneumatic locks, hydraulic coupling, and seismic explosions.
 */
export class TactileAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineStarted = false;

  private muted = false;
  private sfxVol = 0.8;
  private ambientVol = 0.45;
  private lastShotTime: Record<string, number> = {};

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.4);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.engineStarted && this.ctx && this.noiseBuffer && this.ambientGain) {
      this.startAmbientBed();
    }
  }

  public configure(sfxVolume: number, ambientVolume: number, muted: boolean): void {
    this.sfxVol = Math.max(0, Math.min(1, sfxVolume));
    this.ambientVol = Math.max(0, Math.min(1, ambientVolume));
    this.muted = muted;
    this.applyVolumes();
  }

  public setNitroIntensity(active: boolean): void {
    if (!this.ctx || !this.engineFilter) return;
    this.engineFilter.frequency.setTargetAtTime(active ? 265 : 130, this.ctx.currentTime, 0.16);
  }

  public setAmbientDuck(ducked: boolean): void {
    if (!this.ctx || !this.ambientGain) return;
    const base = this.muted ? 0 : this.ambientVol * 0.25;
    this.ambientGain.gain.setTargetAtTime(ducked ? base * 0.35 : base, this.ctx.currentTime, 0.15);
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVol, now, 0.04);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : this.ambientVol * 0.25, now, 0.06);
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.075 * white) / 1.075;
      data[i] = Math.max(-1, Math.min(1, last * 2.5 + white * 0.28));
    }
    return buffer;
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    this.engineStarted = true;

    // 1. Heavy armored diesel rumble (filtered noise, strictly non-musical)
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 130;
    lp.Q.value = 1.6;
    this.engineFilter = lp;

    rumble.connect(lp);
    lp.connect(this.ambientGain);
    rumble.start();

    // 2. Canyon desert wind bed
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 580;
    bp.Q.value = 1.9;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.26;

    wind.connect(bp);
    bp.connect(windGain);
    windGain.connect(this.ambientGain);
    wind.start();
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (now - (this.lastShotTime[key] || 0) < minGapMs) return false;
    this.lastShotTime[key] = now;
    return true;
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    gainPeak: number,
    q = 1.2,
    delaySec = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime + delaySec;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(25, startFreq), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.01, duration * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.4);
    src.stop(t + duration + 0.03);
  }

  public playClick(): void {
    if (!this.canPlay('click', 30)) return;
    this.playFilteredNoise(0.04, 'bandpass', 2600, 1050, 0.24, 2.2);
  }

  public playUpgrade(): void {
    if (!this.canPlay('upgrade', 45)) return;
    // Pneumatic air-wrench zip + heavy steel latch clack
    this.playFilteredNoise(0.065, 'bandpass', 1900, 750, 0.28, 2.0, 0);
    this.playFilteredNoise(0.075, 'highpass', 2400, 3600, 0.24, 1.5, 0.055);
  }

  public playCarCoupled(): void {
    if (!this.canPlay('couple', 120)) return;
    // Heavy hydraulic drop slam + steel coupler lock + pneumatic hiss
    this.playFilteredNoise(0.20, 'lowpass', 360, 65, 0.50, 1.4, 0);
    this.playFilteredNoise(0.09, 'bandpass', 2200, 1100, 0.32, 3.0, 0.08);
    this.playFilteredNoise(0.24, 'highpass', 3200, 1400, 0.18, 1.0, 0.14);
  }

  public playAutocannon(): void {
    if (!this.canPlay('auto', 65)) return;
    // Punchy low barrel thump + sharp mechanical bolt snap
    this.playFilteredNoise(0.10, 'lowpass', 820, 115, 0.30, 1.3);
    this.playFilteredNoise(0.045, 'highpass', 2200, 1200, 0.14, 1.0);
  }

  public playGatling(): void {
    if (!this.canPlay('gatling', 48)) return;
    this.playFilteredNoise(0.048, 'bandpass', 1650, 520, 0.18, 1.8);
    this.playFilteredNoise(0.03, 'lowpass', 480, 160, 0.14, 1.0);
  }

  public playMissile(): void {
    if (!this.canPlay('missile', 100)) return;
    this.playFilteredNoise(0.08, 'highpass', 2600, 900, 0.20, 1.2, 0);
    this.playFilteredNoise(0.26, 'bandpass', 650, 2400, 0.26, 1.8, 0.03);
  }

  public playRailgun(): void {
    if (!this.canPlay('railgun', 130)) return;
    // Hypersonic crack + heavy sub-blast + metallic static ring
    this.playFilteredNoise(0.19, 'highpass', 4200, 480, 0.38, 1.4, 0);
    this.playFilteredNoise(0.22, 'lowpass', 520, 55, 0.42, 1.5, 0.01);
  }

  public playExplosion(heavy = false): void {
    if (!this.canPlay(heavy ? 'heavy_exp' : 'exp', heavy ? 110 : 80)) return;
    const dur = heavy ? 0.65 : 0.30;
    const peak = heavy ? 0.62 : 0.36;
    this.playFilteredNoise(dur, 'lowpass', heavy ? 380 : 580, 40, peak, 1.5, 0);
    this.playFilteredNoise(dur * 0.55, 'bandpass', 1350, 240, peak * 0.55, 1.3, 0.02);
    if (heavy) {
      this.playFilteredNoise(0.35, 'highpass', 1800, 620, 0.22, 1.0, 0.09);
    }
  }

  public playScrapClink(): void {
    if (!this.canPlay('scrap', 70)) return;
    this.playFilteredNoise(0.042, 'bandpass', 4100, 2800, 0.15, 3.2);
  }

  public playShieldHit(): void {
    if (!this.canPlay('shield', 95)) return;
    this.playFilteredNoise(0.13, 'bandpass', 2200, 820, 0.22, 2.8);
  }

  public playArmorHit(): void {
    if (!this.canPlay('armorhit', 100)) return;
    this.playFilteredNoise(0.09, 'lowpass', 640, 140, 0.24, 1.6);
  }

  public playNitroIgnite(): void {
    if (!this.canPlay('nitro', 250)) return;
    this.playFilteredNoise(0.24, 'lowpass', 420, 95, 0.48, 1.4, 0);
    this.playFilteredNoise(0.72, 'bandpass', 320, 1680, 0.44, 1.6, 0.04);
  }

  public playEmpBlast(): void {
    if (!this.canPlay('emp', 250)) return;
    this.playFilteredNoise(0.48, 'bandpass', 3200, 120, 0.48, 2.4, 0);
    this.playFilteredNoise(0.28, 'lowpass', 300, 48, 0.42, 1.2, 0.03);
  }

  public playBossWarning(): void {
    if (!this.canPlay('warn', 350)) return;
    this.playFilteredNoise(0.26, 'bandpass', 520, 310, 0.38, 3.2, 0);
    this.playFilteredNoise(0.26, 'bandpass', 520, 310, 0.34, 3.2, 0.34);
  }

  public playBossTelegraph(): void {
    if (!this.canPlay('telegraph', 400)) return;
    // Escalating pneumatic turbine pressure charge (strictly non-musical)
    this.playFilteredNoise(0.85, 'bandpass', 260, 1380, 0.34, 3.6, 0);
  }
}

export const audio = new TactileAudioEngine();
