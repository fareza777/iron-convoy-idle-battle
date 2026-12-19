import {
  createDefaultSave,
  getStageBaseScrap,
  LAB_TECHS
} from '../config/gameData';
import type { OfflineReport, SaveState } from '../types';

const PRIMARY_KEY = 'iron_convoy_save_v1';
const BACKUP_KEY = 'iron_convoy_save_v1_bak';

function computeChecksum(json: string): string {
  let h = 2166136261;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

interface StoredEnvelope {
  hash: string;
  data: SaveState;
}

function mergeWithDefault(raw: Partial<SaveState>): SaveState {
  const def = createDefaultSave();
  return {
    ...def,
    ...raw,
    units: { ...def.units, ...(raw.units || {}) },
    labLevels: { ...def.labLevels, ...(raw.labLevels || {}) },
    perks: { ...def.perks, ...(raw.perks || {}) },
    daily: { ...def.daily, ...(raw.daily || {}) },
    stats: { ...def.stats, ...(raw.stats || {}) },
    settings: { ...def.settings, ...(raw.settings || {}) },
    equippedUltimates:
      Array.isArray(raw.equippedUltimates) && raw.equippedUltimates.length === 3
        ? raw.equippedUltimates
        : def.equippedUltimates,
    unlockedBiomes: Array.isArray(raw.unlockedBiomes) && raw.unlockedBiomes.length > 0 ? raw.unlockedBiomes : def.unlockedBiomes,
    discoveredEnemies: Array.isArray(raw.discoveredEnemies) && raw.discoveredEnemies.length > 0 ? raw.discoveredEnemies : def.discoveredEnemies,
    activeContracts: Array.isArray(raw.activeContracts) && raw.activeContracts.length > 0 ? raw.activeContracts : def.activeContracts,
    labQueue: Array.isArray(raw.labQueue) ? raw.labQueue : []
  };
}

function tryReadKey(key: string): SaveState | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredEnvelope | SaveState;
    if (parsed && 'data' in parsed && 'hash' in parsed) {
      const dataStr = JSON.stringify(parsed.data);
      if (computeChecksum(dataStr) === parsed.hash) {
        return mergeWithDefault(parsed.data);
      }
      // Fallback: still attempt recovery if data looks structurally valid
      if (parsed.data && typeof parsed.data.stage === 'number') {
        return mergeWithDefault(parsed.data);
      }
      return null;
    }
    if (parsed && typeof (parsed as SaveState).stage === 'number') {
      return mergeWithDefault(parsed as SaveState);
    }
    return null;
  } catch {
    return null;
  }
}

export function loadSaveState(): SaveState {
  const primary = tryReadKey(PRIMARY_KEY);
  if (primary) return primary;
  const backup = tryReadKey(BACKUP_KEY);
  if (backup) return backup;
  return createDefaultSave();
}

export function persistSaveState(state: SaveState): void {
  try {
    state.lastSavedAt = Date.now();
    const dataStr = JSON.stringify(state);
    const envelope: StoredEnvelope = {
      hash: computeChecksum(dataStr),
      data: state
    };
    const serialized = JSON.stringify(envelope);
    localStorage.setItem(PRIMARY_KEY, serialized);
    localStorage.setItem(BACKUP_KEY, serialized);
  } catch {
    // Storage quota or private mode fallback ignored safely
  }
}

export function resetSaveState(): SaveState {
  try {
    localStorage.removeItem(PRIMARY_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
  const fresh = createDefaultSave();
  fresh.onboardingDone = true;
  persistSaveState(fresh);
  return fresh;
}

/**
 * Processes offline Scrap earnings and advances Tech Lab Queue while away.
 * Cap: 8 hours base + 30 minutes per Deep Haul Vaults lab level (max 12 hours).
 */
export function processOfflineProgress(state: SaveState): OfflineReport | null {
  const now = Date.now();
  const elapsedSec = Math.floor((now - state.lastSavedAt) / 1000);
  if (elapsedSec < 90) {
    // Also advance minor lab timers seamlessly without popup
    if (elapsedSec > 0) advanceLabTimersOffline(state, elapsedSec);
    return null;
  }

  const extraHours = (state.labLevels.offline_cap || 0) * 0.5;
  const capSec = Math.min(12, 8 + extraHours) * 3600;
  const cappedSec = Math.min(elapsedSec, capSec);

  // Advance Tech Lab timers offline
  const completedLabNames = advanceLabTimersOffline(state, cappedSec);

  // Calculate offline Scrap yield
  const baseStageScrap = getStageBaseScrap(Math.max(1, state.stage));
  const magnetMult = 1 + (state.labLevels.magnetics || 0) * 0.18;
  const offlineRateMult = 0.62 + (state.labLevels.offline_cap || 0) * 0.08;
  const salvageMult = 1 + (state.perks.economy_salvage || 0) * 0.25;
  const bpMult = 1 + state.blueprints * 0.12;
  const killsPerMin = 9; // steady conservative idle pace
  const scrapPerSec = (baseStageScrap * killsPerMin) / 60;
  const scrapEarned = Math.max(25, Math.floor(scrapPerSec * cappedSec * offlineRateMult * magnetMult * salvageMult * bpMult));

  state.lastSavedAt = now;
  return {
    elapsedSec,
    cappedSec,
    capSec,
    scrapEarned,
    completedLabNames
  };
}

function advanceLabTimersOffline(state: SaveState, seconds: number): string[] {
  const completed: string[] = [];
  const remaining: typeof state.labQueue = [];
  for (const item of state.labQueue) {
    item.elapsedSec += seconds;
    if (item.elapsedSec >= item.durationSec) {
      state.labLevels[item.techId] = Math.max(state.labLevels[item.techId] || 0, item.targetLevel);
      const def = LAB_TECHS.find((t) => t.id === item.techId);
      if (def) completed.push(`${def.name} Lv.${item.targetLevel}`);
    } else {
      remaining.push(item);
    }
  }
  state.labQueue = remaining;
  return completed;
}
