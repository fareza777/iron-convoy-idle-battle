/**
 * Procedural Non-Musical Tactile Audio Engine
 * Strictly compliant with Prinsip Salaf: ZERO musical instruments, melodies, or harmonic BGM.
 * Uses filtered noise & mechanical transients for diesel engine hum, road wind, gunfire,
 * missiles, metallic coin clinks, explosions, and crisp switch clicks.
 */
export class TactileAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineStarted = false;

  private muted = false;
  private sfxVol = 0.75;
  private ambientVol = 0.45;
  private lastShotTime: Record<string, number> = {};

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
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
    const targetFreq = active ? 240 : 125;
    this.engineFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.18);
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVol, now, 0.04);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : this.ambientVol * 0.24, now, 0.06);
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Warm pink-brown blend for natural wind/diesel texture
      last = (last + 0.08 * white) / 1.08;
      data[i] = Math.max(-1, Math.min(1, last * 2.4 + white * 0.25));
    }
    return buffer;
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    this.engineStarted = true;

    // 1. Low diesel tire/highway rumble (filtered noise, strictly non-musical)
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 125;
    lp.Q.value = 1.4;
    this.engineFilter = lp;

    rumble.connect(lp);
    lp.connect(this.ambientGain);
    rumble.start();

    // 2. Subtle desert canyon wind bed (bandpass noise)
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 1.8;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.28;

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
    gainPeak: number
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.012, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.2);
    src.stop(t + duration + 0.02);
  }

  public playClick(): void {
    if (!this.canPlay('click', 35)) return;
    // Crisp tactile mechanical switch snap
    this.playFilteredNoise(0.045, 'bandpass', 2400, 950, 0.24);
  }

  public playUpgrade(): void {
    if (!this.canPlay('upgrade', 50)) return;
    // Pneumatic wrench clack + steel latch lock
    this.playFilteredNoise(0.06, 'bandpass', 1800, 700, 0.28);
    setTimeout(() => {
      if (this.ctx && !this.muted) {
        this.playFilteredNoise(0.08, 'highpass', 2200, 3200, 0.22);
      }
    }, 55);
  }

  public playAutocannon(): void {
    if (!this.canPlay('auto', 70)) return;
    this.playFilteredNoise(0.09, 'lowpass', 950, 140, 0.25);
  }

  public playGatling(): void {
    if (!this.canPlay('gatling', 55)) return;
    this.playFilteredNoise(0.05, 'bandpass', 1500, 480, 0.16);
  }

  public playMissile(): void {
    if (!this.canPlay('missile', 110)) return;
    // Rocket ignition air-whoosh
    this.playFilteredNoise(0.24, 'bandpass', 720, 2100, 0.22);
  }

  public playRailgun(): void {
    if (!this.canPlay('railgun', 140)) return;
    // High-energy kinetic crack + static burst
    this.playFilteredNoise(0.18, 'highpass', 3600, 420, 0.34);
    this.playFilteredNoise(0.15, 'lowpass', 480, 70, 0.30);
  }

  public playExplosion(heavy = false): void {
    if (!this.canPlay(heavy ? 'heavy_exp' : 'exp', heavy ? 120 : 85)) return;
    const dur = heavy ? 0.52 : 0.26;
    const peak = heavy ? 0.55 : 0.32;
    this.playFilteredNoise(dur, 'lowpass', heavy ? 420 : 620, 48, peak);
    this.playFilteredNoise(dur * 0.55, 'bandpass', 1100, 260, peak * 0.5);
  }

  public playScrapClink(): void {
    if (!this.canPlay('scrap', 75)) return;
    // Short metallic washer/bolt transient (non-musical)
    this.playFilteredNoise(0.04, 'bandpass', 3800, 2600, 0.14);
  }

  public playShieldHit(): void {
    if (!this.canPlay('shield', 110)) return;
    this.playFilteredNoise(0.11, 'bandpass', 1900, 900, 0.18);
  }

  public playNitroIgnite(): void {
    if (!this.canPlay('nitro', 300)) return;
    // Afterburner turbine roar
    this.playFilteredNoise(0.65, 'bandpass', 300, 1450, 0.42);
  }

  public playEmpBlast(): void {
    if (!this.canPlay('emp', 300)) return;
    this.playFilteredNoise(0.45, 'bandpass', 2800, 140, 0.44);
  }

  public playBossWarning(): void {
    if (!this.canPlay('warn', 400)) return;
    // Low pneumatic klaxon hiss burst (non-musical)
    this.playFilteredNoise(0.28, 'bandpass', 480, 320, 0.35);
  }
}

export const audio = new TactileAudioEngine();
