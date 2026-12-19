export type SpriteKey =
  | 'bg_canyon_sky'
  | 'bg_canyon_mesas'
  | 'bg_canyon_highway'
  | 'bg_coastal_sky'
  | 'bg_volcanic_sky'
  | 'bg_orbital_sky'
  | 'rig_t1'
  | 'rig_t2'
  | 'rig_t3'
  | 'car_gatling'
  | 'car_missile'
  | 'car_repair'
  | 'car_shield'
  | 'car_railgun'
  | 'turret_autocannon'
  | 'turret_gatling'
  | 'turret_missile'
  | 'turret_railgun'
  | 'repair_drone'
  | 'enemy_buggy'
  | 'enemy_rammer'
  | 'enemy_artillery'
  | 'enemy_mech'
  | 'enemy_drone'
  | 'supply_drone'
  | 'boss_juggernaut'
  | 'boss_leviathan'
  | 'boss_drill'
  | 'vfx_muzzle'
  | 'vfx_explosion'
  | 'vfx_nitro'
  | 'vfx_shield'
  | 'vfx_emp';

const ALL_SPRITES: SpriteKey[] = [
  'bg_canyon_sky',
  'bg_canyon_mesas',
  'bg_canyon_highway',
  'bg_coastal_sky',
  'bg_volcanic_sky',
  'bg_orbital_sky',
  'rig_t1',
  'rig_t2',
  'rig_t3',
  'car_gatling',
  'car_missile',
  'car_repair',
  'car_shield',
  'car_railgun',
  'turret_autocannon',
  'turret_gatling',
  'turret_missile',
  'turret_railgun',
  'repair_drone',
  'enemy_buggy',
  'enemy_rammer',
  'enemy_artillery',
  'enemy_mech',
  'enemy_drone',
  'supply_drone',
  'boss_juggernaut',
  'boss_leviathan',
  'boss_drill',
  'vfx_muzzle',
  'vfx_explosion',
  'vfx_nitro',
  'vfx_shield',
  'vfx_emp'
];

export class SpriteBank {
  private images = new Map<SpriteKey, HTMLImageElement>();
  private whiteFlashCache = new Map<SpriteKey, HTMLCanvasElement>();
  private loaded = false;

  public async preload(onProgress?: (ratio: number) => void): Promise<void> {
    if (this.loaded) {
      onProgress?.(1);
      return;
    }
    let done = 0;
    const total = ALL_SPRITES.length;
    await Promise.all(
      ALL_SPRITES.map(
        (key) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => {
              this.images.set(key, img);
              done++;
              onProgress?.(done / total);
              resolve();
            };
            img.onerror = () => {
              done++;
              onProgress?.(done / total);
              resolve();
            };
            img.src = `./assets/sprites/${key}.png`;
          })
      )
    );
    this.loaded = true;
  }

  public get(key: SpriteKey): HTMLImageElement | undefined {
    return this.images.get(key);
  }

  /**
   * Returns a cached pure-white silhouette canvas for punchy hit-flash combat juice!
   */
  public getWhiteFlash(key: SpriteKey): HTMLCanvasElement | undefined {
    const existing = this.whiteFlashCache.get(key);
    if (existing) return existing;
    const img = this.images.get(key);
    if (!img || img.naturalWidth === 0) return undefined;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    this.whiteFlashCache.set(key, c);
    return c;
  }
}

export const sprites = new SpriteBank();
