export type SpriteKey =
  | 'bg_canyon_sky'
  | 'bg_canyon_mesas'
  | 'bg_canyon_highway'
  | 'bg_coastal_sky'
  | 'bg_dustbowl_sky'
  | 'bg_volcanic_sky'
  | 'bg_tundra_sky'
  | 'bg_neon_sky'
  | 'bg_orbital_sky'
  | 'bg_stratosphere_sky'
  | 'rig_t1'
  | 'rig_t2'
  | 'rig_t3'
  | 'car_gatling'
  | 'car_flamer'
  | 'car_missile'
  | 'car_flak'
  | 'car_repair'
  | 'car_mortar'
  | 'car_tesla'
  | 'car_shield'
  | 'car_cryo'
  | 'car_railgun'
  | 'car_orbital'
  | 'turret_autocannon'
  | 'turret_gatling'
  | 'turret_missile'
  | 'turret_railgun'
  | 'repair_drone'
  | 'enemy_buggy'
  | 'enemy_trike'
  | 'enemy_rammer'
  | 'enemy_drone'
  | 'enemy_artillery'
  | 'enemy_apc'
  | 'enemy_mech'
  | 'enemy_jammer'
  | 'enemy_tank'
  | 'enemy_gunship'
  | 'supply_drone'
  | 'boss_juggernaut'
  | 'boss_leviathan'
  | 'boss_drill'
  | 'boss_train'
  | 'boss_behemoth'
  | 'boss_omega'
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
  'bg_dustbowl_sky',
  'bg_volcanic_sky',
  'bg_tundra_sky',
  'bg_neon_sky',
  'bg_orbital_sky',
  'bg_stratosphere_sky',
  'rig_t1',
  'rig_t2',
  'rig_t3',
  'car_gatling',
  'car_flamer',
  'car_missile',
  'car_flak',
  'car_repair',
  'car_mortar',
  'car_tesla',
  'car_shield',
  'car_cryo',
  'car_railgun',
  'car_orbital',
  'turret_autocannon',
  'turret_gatling',
  'turret_missile',
  'turret_railgun',
  'repair_drone',
  'enemy_buggy',
  'enemy_trike',
  'enemy_rammer',
  'enemy_drone',
  'enemy_artillery',
  'enemy_apc',
  'enemy_mech',
  'enemy_jammer',
  'enemy_tank',
  'enemy_gunship',
  'supply_drone',
  'boss_juggernaut',
  'boss_leviathan',
  'boss_drill',
  'boss_train',
  'boss_behemoth',
  'boss_omega',
  'vfx_muzzle',
  'vfx_explosion',
  'vfx_nitro',
  'vfx_shield',
  'vfx_emp'
];

export class SpriteBank {
  private images = new Map<SpriteKey, HTMLImageElement>();
  private amberFlashCache = new Map<SpriteKey, HTMLCanvasElement>();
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

  public getAmberFlash(key: SpriteKey): HTMLCanvasElement | undefined {
    const existing = this.amberFlashCache.get(key);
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
    ctx.fillStyle = '#FF9F2E';
    ctx.fillRect(0, 0, c.width, c.height);
    this.amberFlashCache.set(key, c);
    return c;
  }
}

export const sprites = new SpriteBank();
