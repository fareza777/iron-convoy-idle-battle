import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST_DIR = path.resolve('d:/Convoy Idle/dist');
const OUT_DIR = path.resolve('d:/Convoy Idle/store-studio/public/captures');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.json': 'application/json'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const filePath = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeSave(overrides = {}) {
  return {
    version: 2,
    lastSavedAt: Date.now(),
    onboardingDone: true,
    cinematicWatched: true,
    stage: 14,
    highestStage: 42,
    farmingPreviousStage: false,
    scrap: 184500,
    techCores: 48,
    blueprints: 16,
    totalBlueprintsEarned: 24,
    prestigeCount: 2,
    activeBiome: 'canyon',
    unlockedBiomes: ['canyon', 'coastal', 'dustbowl', 'volcanic', 'tundra', 'neon'],
    gameSpeed: 2,
    nitroFrenzyUntil: 0,
    equippedUltimates: ['salvo', 'emp', 'repair'],
    chassisTier: 4,
    units: {
      rig: { unlocked: true, level: 34 },
      gatling: { unlocked: true, level: 28 },
      flamer: { unlocked: true, level: 24 },
      missile: { unlocked: true, level: 22 },
      flak: { unlocked: true, level: 18 },
      mortar: { unlocked: true, level: 15 },
      railgun: { unlocked: true, level: 12 },
      tesla: { unlocked: true, level: 10 },
      cryo: { unlocked: false, level: 0 },
      repair: { unlocked: true, level: 14 },
      shield: { unlocked: true, level: 12 },
      orbital: { unlocked: false, level: 0 }
    },
    labLevels: {
      overclock: 3,
      autobot: 2,
      alloy: 4,
      crit: 3,
      magnetics: 3,
      offline_cap: 4,
      shield_overcharge: 2
    },
    labQueue: [
      { techId: 'crit', targetLevel: 4, startedAt: Date.now() - 42000, durationSec: 180, elapsedSec: 112 },
      { techId: 'offline_cap', targetLevel: 5, startedAt: Date.now() - 18000, durationSec: 240, elapsedSec: 75 }
    ],
    discoveredEnemies: [
      'buggy', 'trike', 'drone', 'rammer', 'apc', 'artillery', 'gunship', 'jammer', 'mech', 'tank',
      'boss_juggernaut', 'boss_leviathan', 'boss_behemoth', 'boss_drill', 'boss_train'
    ],
    daily: { dayIndex: 3, lastClaimDate: todayKey(), claimedDays: [0, 1, 2] },
    settings: {
      theme: 'light',
      sfxVolume: 0,
      ambientVolume: 0,
      muted: true,
      screenShake: true,
      floatingNumbers: true,
      autoUpgradeEnabled: false
    },
    ...overrides
  };
}

const SHOTS = [
  { file: 'cap_01_canyon_battle.png', save: makeSave({ stage: 14, activeBiome: 'canyon', chassisTier: 3 }), js: '' },
  { file: 'cap_02_boss_stage.png', save: makeSave({ stage: 10, highestStage: 42, activeBiome: 'canyon', chassisTier: 4 }), js: '' },
  {
    file: 'cap_03_nitro_weapons.png',
    save: makeSave({
      stage: 34,
      activeBiome: 'volcanic',
      chassisTier: 5,
      nitroFrenzyUntil: Date.now() + 600000,
      equippedUltimates: ['salvo', 'cryo_nova', 'orbital_strike']
    }),
    js: `document.querySelector('[data-tab="weapons"]')?.click();`
  },
  {
    file: 'cap_04_tech_lab.png',
    save: makeSave({ stage: 48, activeBiome: 'tundra', chassisTier: 6 }),
    js: `document.querySelector('[data-tab="lab"]')?.click();`
  },
  {
    file: 'cap_05_biomes.png',
    save: makeSave({
      stage: 74,
      highestStage: 86,
      activeBiome: 'orbital',
      unlockedBiomes: ['canyon', 'coastal', 'dustbowl', 'volcanic', 'tundra', 'neon', 'orbital', 'stratosphere'],
      chassisTier: 7
    }),
    js: `document.querySelector('[data-tab="lab"]')?.click(); setTimeout(() => document.querySelector('[data-lsub="biomes"]')?.click(), 180);`
  },
  {
    file: 'cap_06_dark_fleet.png',
    save: makeSave({
      stage: 64,
      activeBiome: 'neon',
      chassisTier: 6,
      settings: { theme: 'dark', sfxVolume: 0, ambientVolume: 0, muted: true, screenShake: true, floatingNumbers: true, autoUpgradeEnabled: false }
    }),
    js: ''
  },
  {
    file: 'cap_07_codex_bosses.png',
    save: makeSave({ stage: 42, activeBiome: 'coastal', chassisTier: 5 }),
    js: `document.querySelector('[data-tab="codex"]')?.click(); setTimeout(() => document.querySelector('[data-csub="hostiles"]')?.click(), 180);`
  },
  {
    file: 'cap_08_offline_haul.png',
    save: makeSave({ stage: 28, activeBiome: 'canyon', lastSavedAt: Date.now() - 8.5 * 3600 * 1000 }),
    js: ''
  }
];

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', rej);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const { server, port } = await startServer();
  const cdpPort = 9244;
  const userDir = path.resolve('d:/Convoy Idle/.tmp_cdp_profile');
  fs.rmSync(userDir, { recursive: true, force: true });

  const chrome = spawn(
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--autoplay-policy=no-user-gesture-required',
      '--window-size=390,844',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let targetWs = '';
  for (let i = 0; i < 30; i++) {
    try {
      const resp = await fetch(`http://127.0.0.1:${cdpPort}/json`);
      const list = await resp.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) {
        targetWs = page.webSocketDebuggerUrl;
        break;
      }
    } catch {}
    await sleep(250);
  }
  if (!targetWs) throw new Error('Chrome CDP failed to start');

  const cdp = new CDP(targetWs);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });

  try {
    for (const shot of SHOTS) {
      // Navigate to about:blank first so previous game's beforeunload save finishes cleanly
      await cdp.send('Page.navigate', { url: 'about:blank' });
      await sleep(250);

      const saveJson = JSON.stringify(shot.save);
      const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          localStorage.setItem('iron_convoy_save_v1', ${JSON.stringify(saveJson)});
          localStorage.setItem('iron_convoy_save_v1_bak', ${JSON.stringify(saveJson)});
        `
      });
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/` });

      // Skip dual splash swiftly until .game-shell appears
      for (let i = 0; i < 18; i++) {
        await sleep(350);
        const res = await cdp.send('Runtime.evaluate', {
          expression: `(() => {
            if (document.querySelector('.game-shell')) return 'READY';
            document.getElementById('splash-skip-btn')?.click();
            document.getElementById('splash-1')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            return 'WAIT';
          })()`,
          returnByValue: true
        });
        if (res.result?.value === 'READY') break;
      }

      if (shot.js) {
        await cdp.send('Runtime.evaluate', { expression: shot.js });
      }
      await sleep(2200);

      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT_DIR, shot.file), Buffer.from(data, 'base64'));
      await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      console.log(`Captured ${shot.file}`);
    }
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
    setTimeout(() => fs.rmSync(userDir, { recursive: true, force: true }), 400);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
