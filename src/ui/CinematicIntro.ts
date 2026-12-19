import { audio } from '../systems/audio';
import { platform } from '../systems/platform';

interface IntroSceneDef {
  id: number;
  file: string;
  title: string;
  subtitle: string;
  durationMs: number;
}

const DEFAULT_SCENES: IntroSceneDef[] = [
  {
    id: 0,
    file: './assets/audio/vo_scene_1.mp3',
    title: 'SECTOR ZERO — SUNLIT CANYON',
    subtitle: 'The desert highways have fallen to rogue war machines.',
    durationMs: 4800
  },
  {
    id: 1,
    file: './assets/audio/vo_scene_2.mp3',
    title: 'THE IRON FLAGSHIP',
    subtitle: 'One armored battle train stands between the frontier and collapse.',
    durationMs: 5500
  },
  {
    id: 2,
    file: './assets/audio/vo_scene_3.mp3',
    title: 'COUPLE • OVERDRIVE • DOMINATE',
    subtitle: 'Couple your war cars. Ignite Nitro Overdrive. Shatter the Colossal Bosses.',
    durationMs: 8400
  },
  {
    id: 3,
    file: './assets/audio/vo_scene_4.mp3',
    title: 'IRON CONVOY: IDLE BATTLE',
    subtitle: 'Commander — engines hot. Roll out!',
    durationMs: 4200
  }
];

function renderSceneVisual(sceneIdx: number): string {
  if (sceneIdx === 0) {
    return `
      <img class="cine-bg-pan" src="./assets/sprites/bg_canyon_sky.png" alt="" />
      <img class="cine-layer-mesa" src="./assets/sprites/bg_canyon_mesas.png" alt="" />
      <img class="cine-layer-road" src="./assets/sprites/bg_canyon_highway.png" alt="" />
      <img class="cine-actor cine-boss-loom" src="./assets/sprites/enemy_mech.png" style="width:36%;right:6%;bottom:13%" alt="" />
      <img class="cine-actor cine-boss-loom" src="./assets/sprites/enemy_buggy.png" style="width:28%;right:38%;bottom:13%;animation-delay:0.25s" alt="" />
      <div class="cine-vignette"></div>
    `;
  }
  if (sceneIdx === 1) {
    return `
      <img class="cine-bg-pan" src="./assets/sprites/bg_canyon_sky.png" alt="" />
      <img class="cine-layer-mesa" src="./assets/sprites/bg_canyon_mesas.png" alt="" />
      <img class="cine-layer-road" src="./assets/sprites/bg_canyon_highway.png" alt="" />
      <img class="cine-actor" src="./assets/sprites/vfx_nitro.png" style="bottom:17%;left:2%;width:24%;mix-blend-mode:screen" alt="" />
      <img class="cine-actor cine-rig-enter" src="./assets/sprites/rig_t3.png" alt="" />
      <div class="cine-vignette"></div>
    `;
  }
  if (sceneIdx === 2) {
    return `
      <img class="cine-bg-pan" src="./assets/sprites/bg_volcanic_sky.png" alt="" />
      <img class="cine-layer-road" src="./assets/sprites/bg_canyon_highway.png" alt="" />
      <div class="cine-convoy-line" style="justify-content:flex-start;left:3%">
        <img src="./assets/sprites/car_railgun.png" style="height:44px" alt="" />
        <img src="./assets/sprites/car_missile.png" style="height:48px" alt="" />
        <img src="./assets/sprites/car_gatling.png" style="height:46px" alt="" />
        <img src="./assets/sprites/rig_t2.png" style="height:54px" alt="" />
      </div>
      <img class="cine-actor cine-boss-loom" src="./assets/sprites/boss_juggernaut.png" style="width:46%;right:2%;bottom:14%" alt="" />
      <div class="cine-vignette"></div>
    `;
  }
  // Scene 4: Centered full-bleed zoom (ZERO right-edge sliver!)
  return `
    <img class="cine-hero-zoom" src="./assets/brand/splash_game.jpg" alt="Iron Convoy: Idle Battle" />
    <div class="cine-vignette"></div>
  `;
}

export function playCinematicIntro(root: HTMLElement, muted: boolean): Promise<void> {
  // Never show banner ads over full-screen cinematic intro!
  void platform.hideBanner();

  return new Promise<void>((resolve) => {
    let finished = false;
    let sceneIdx = 0;
    let currentAudio: HTMLAudioElement | null = null;
    let timerId = 0;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      if (timerId) clearTimeout(timerId);
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = '';
        currentAudio = null;
      }
      audio.setAmbientDuck(false);
      resolve();
    };

    audio.setAmbientDuck(true);

    const mountScene = (idx: number) => {
      if (finished) return;
      if (idx >= DEFAULT_SCENES.length) {
        cleanup();
        return;
      }
      sceneIdx = idx;
      const sc = DEFAULT_SCENES[idx];

      if (!muted) {
        if (idx === 1) audio.playNitroIgnite();
        else if (idx === 2) audio.playCarCoupled();
        else if (idx === 3) audio.playExplosion(false);
      }

      root.innerHTML = `
        <div class="splash-overlay" style="cursor:default">
          <div class="cine-stage">
            <div class="cine-letterbox">
              <div class="cine-badge">
                <div class="cine-wave"><span></span><span></span><span></span><span></span></div>
                <span>BRIEFING • EN VO</span>
              </div>
              <button class="splash-skip" style="position:static" id="cine-skip-btn" type="button">SKIP ▸</button>
            </div>

            <div class="cine-viewport" id="cine-viewport">
              ${renderSceneVisual(idx)}
            </div>

            <div class="cine-footer">
              <div class="cine-scene-tag">${sc.title}</div>
              <div class="cine-subtitle">“${sc.subtitle}”</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                <div class="cine-progress-dots" style="flex:1">
                  ${DEFAULT_SCENES.map(
                    (_, i) =>
                      `<span class="${i < idx ? 'done' : i === idx ? 'active' : ''}"></span>`
                  ).join('')}
                </div>
                <button class="hud-mini-btn speed-active" id="cine-next-btn" type="button" style="font-size:12px;padding:0 12px">
                  ${idx < DEFAULT_SCENES.length - 1 ? 'NEXT ▸' : 'DEPLOY ▸'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('cine-skip-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock();
        audio.playClick();
        cleanup();
      });

      document.getElementById('cine-next-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock();
        audio.playClick();
        if (timerId) clearTimeout(timerId);
        if (currentAudio) {
          currentAudio.pause();
          currentAudio = null;
        }
        mountScene(sceneIdx + 1);
      });

      if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
      }

      let advanced = false;
      const advance = () => {
        if (advanced || finished) return;
        advanced = true;
        if (timerId) clearTimeout(timerId);
        mountScene(sceneIdx + 1);
      };

      if (!muted) {
        const vo = new Audio(sc.file);
        vo.volume = 0.96;
        currentAudio = vo;
        vo.addEventListener('ended', () => {
          timerId = window.setTimeout(advance, 420);
        });
        vo.addEventListener('error', () => {
          timerId = window.setTimeout(advance, sc.durationMs);
        });
        vo.play().catch(() => {
          const vp = document.getElementById('cine-viewport');
          vp?.addEventListener(
            'pointerdown',
            () => {
              audio.unlock();
              vo.play().catch(() => {});
            },
            { once: true }
          );
          timerId = window.setTimeout(advance, sc.durationMs);
        });
      }

      timerId = window.setTimeout(advance, sc.durationMs + 1400);
    };

    mountScene(0);
  });
}
