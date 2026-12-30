import { saveSettings, settings } from '../config/settings.js';
import { comp, loadComp, saveComp } from './achievements.js';
import { career, loadCareer, saveCareer } from './career.js';

const SAVES_KEY = 'amdMetroSaves_v1';
export const SAVE_VERSION = 1;

let saveStore = {
  version: SAVE_VERSION,
  activeSlotId: 'slot-1',
  slots: {}
};

let statusCb = null;
export function setSaveStatusHandler(fn) {
  statusCb = fn;
}
function notifyStatus(state, msg) {
  statusCb?.(state, msg);
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function validateSavePayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version !== undefined && typeof raw.version !== 'number') return null;
  if (!raw.career || typeof raw.career !== 'object') return null;
  if (!raw.comp || typeof raw.comp !== 'object') return null;

  return {
    id: typeof raw.id === 'string' ? raw.id : 'slot-1',
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : 'Driver Save',
    version: SAVE_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    career: {
      driverName: typeof raw.career.driverName === 'string' ? raw.career.driverName.slice(0, 28) : 'Ahmedabad Pilot',
      xp: Number.isFinite(raw.career.xp) ? Math.max(0, raw.career.xp) : 0,
      level: Number.isFinite(raw.career.level) ? Math.max(1, raw.career.level) : 1,
      completed: raw.career.completed && typeof raw.career.completed === 'object' ? raw.career.completed : {},
      totalDistKm: Number.isFinite(raw.career.totalDistKm) ? Math.max(0, raw.career.totalDistKm) : 0,
      totalTimeSec: Number.isFinite(raw.career.totalTimeSec) ? Math.max(0, raw.career.totalTimeSec) : 0,
      totalPaxJourneys: Number.isFinite(raw.career.totalPaxJourneys) ? Math.max(0, raw.career.totalPaxJourneys) : 0,
      safetySum: Number.isFinite(raw.career.safetySum) ? Math.max(0, raw.career.safetySum) : 0,
      safetyCount: Number.isFinite(raw.career.safetyCount) ? Math.max(0, raw.career.safetyCount) : 0,
      unlockedLiveries: Array.isArray(raw.career.unlockedLiveries) && raw.career.unlockedLiveries.length ? raw.career.unlockedLiveries : ['blue'],
      selectedLivery: typeof raw.career.selectedLivery === 'string' ? raw.career.selectedLivery : 'blue',
      difficulty: ['easy', 'normal', 'hard'].includes(raw.career.difficulty) ? raw.career.difficulty : 'normal',
      sessionChallenges: raw.career.sessionChallenges && typeof raw.career.sessionChallenges === 'object' ? raw.career.sessionChallenges : {}
    },
    comp: {
      unlocked: raw.comp.unlocked && typeof raw.comp.unlocked === 'object' ? raw.comp.unlocked : {},
      counters: raw.comp.counters && typeof raw.comp.counters === 'object' ? raw.comp.counters : {},
      records: raw.comp.records && typeof raw.comp.records === 'object' ? raw.comp.records : {},
      leaderboard: Array.isArray(raw.comp.leaderboard) ? raw.comp.leaderboard.slice(0, 25) : [],
      dailyCompleted: raw.comp.dailyCompleted && typeof raw.comp.dailyCompleted === 'object' ? raw.comp.dailyCompleted : {}
    },
    settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : {}
  };
}

function buildSnapshotFromLive(slotId, name) {
  return {
    id: slotId,
    name: name || saveStore.slots[slotId]?.name || `Save ${slotId}`,
    version: SAVE_VERSION,
    updatedAt: new Date().toISOString(),
    career: clone(career),
    comp: clone(comp),
    settings: clone(settings)
  };
}

function persistStore() {
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(saveStore));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.message || 'Storage unavailable or quota exceeded' };
  }
}

export function initSaveStore() {
  try {
    const rawStr = localStorage.getItem(SAVES_KEY);
    if (rawStr) {
      const parsed = JSON.parse(rawStr);
      if (parsed && typeof parsed === 'object' && parsed.slots && typeof parsed.slots === 'object') {
        const cleanSlots = {};
        for (const [k, v] of Object.entries(parsed.slots)) {
          const valid = validateSavePayload(v);
          if (valid) cleanSlots[k] = valid;
        }
        if (Object.keys(cleanSlots).length > 0) {
          saveStore = {
            version: SAVE_VERSION,
            activeSlotId: cleanSlots[parsed.activeSlotId] ? parsed.activeSlotId : Object.keys(cleanSlots)[0],
            slots: cleanSlots
          };
          return { ok: true, migrated: false };
        }
      }
    }
  } catch (e) {
    // Corrupted store falls through to safe recovery
  }

  // Migrate current live state into 3 default independent slots (slot-1 populated)
  saveStore = {
    version: SAVE_VERSION,
    activeSlotId: 'slot-1',
    slots: {
      'slot-1': buildSnapshotFromLive('slot-1', 'Primary Career'),
      'slot-2': null,
      'slot-3': null
    }
  };
  // Keep slots clean (only non-null validated entries or empty placeholder metadata)
  delete saveStore.slots['slot-2'];
  delete saveStore.slots['slot-3'];
  persistStore();
  return { ok: true, migrated: true };
}

initSaveStore();

export function listSaveSlots() {
  const ids = new Set(['slot-1', 'slot-2', 'slot-3', ...Object.keys(saveStore.slots)]);
  return Array.from(ids).map(id => ({
    id,
    active: saveStore.activeSlotId === id,
    data: saveStore.slots[id] || null
  }));
}

export function hasValidContinueSave() {
  const s = saveStore.slots[saveStore.activeSlotId];
  return !!(s && (s.career.level > 1 || s.career.xp > 0 || Object.keys(s.career.completed || {}).length > 0 || s.career.totalDistKm > 0));
}

export function getActiveSlot() {
  return saveStore.slots[saveStore.activeSlotId] || null;
}

export function saveToSlot(slotId = saveStore.activeSlotId, customName) {
  notifyStatus('saving', 'Saving…');
  const snap = buildSnapshotFromLive(slotId, customName);
  saveStore.slots[slotId] = snap;
  saveStore.activeSlotId = slotId;
  saveCareer();
  saveComp();
  saveSettings();
  const res = persistStore();
  if (res.ok) notifyStatus('saved', 'Saved');
  else notifyStatus('error', 'Save failed');
  return res;
}

export function loadFromSlot(slotId) {
  const slot = saveStore.slots[slotId];
  const valid = validateSavePayload(slot);
  if (!valid) {
    notifyStatus('error', 'Invalid or empty save');
    return { ok: false, error: 'Save slot is empty or corrupted.' };
  }

  saveStore.activeSlotId = slotId;
  Object.assign(career, clone(valid.career));
  Object.assign(comp, clone(valid.comp));
  if (valid.settings && Object.keys(valid.settings).length) {
    Object.assign(settings, clone(valid.settings));
  }
  saveCareer();
  saveComp();
  saveSettings();
  persistStore();
  notifyStatus('saved', 'Loaded');
  return { ok: true, slot: valid };
}

export function createSaveSlot(name) {
  const id = 'slot-' + Date.now().toString(36);
  return saveToSlot(id, name || `Career ${Object.keys(saveStore.slots).length + 1}`);
}

export function renameSaveSlot(slotId, newName) {
  if (!saveStore.slots[slotId] || !newName?.trim()) return { ok: false };
  saveStore.slots[slotId].name = newName.trim().slice(0, 32);
  saveStore.slots[slotId].updatedAt = new Date().toISOString();
  return persistStore();
}

export function deleteSaveSlot(slotId) {
  if (!saveStore.slots[slotId]) return { ok: false };
  delete saveStore.slots[slotId];
  if (saveStore.activeSlotId === slotId) {
    saveStore.activeSlotId = Object.keys(saveStore.slots)[0] || 'slot-1';
  }
  return persistStore();
}

export function resetCareerProgress(preserveRecords = true) {
  const oldRecords = preserveRecords ? clone(comp.records) : null;
  const oldLb = preserveRecords ? clone(comp.leaderboard) : [];
  try {
    localStorage.removeItem('amdMetroCareer');
    if (!preserveRecords) localStorage.removeItem('amdMetroComp');
  } catch (e) {}

  loadCareer();
  Object.assign(career, {
    driverName: 'Ahmedabad Pilot',
    xp: 0,
    level: 1,
    completed: {},
    totalDistKm: 0,
    totalTimeSec: 0,
    totalPaxJourneys: 0,
    safetySum: 0,
    safetyCount: 0,
    unlockedLiveries: ['blue'],
    selectedLivery: 'blue',
    sessionChallenges: {}
  });
  saveCareer();

  if (!preserveRecords) {
    loadComp();
    Object.assign(comp, {
      unlocked: {},
      counters: { journeys: 0, safeJourneys: 0, stationStops: 0, landmarksVisited: 0, stationsExplored: 0, occActions: 0 },
      records: { bestShortTimeSec: null, bestMultiTimeSec: null, highestScore: 0, bestAccuracyPct: 0, longestSafeKm: 0, bestOccScore: 0, mostPax: 0, longestExploreSec: 0 },
      leaderboard: [],
      dailyCompleted: {}
    });
  } else if (oldRecords) {
    comp.records = oldRecords;
    comp.leaderboard = oldLb;
  }
  saveComp();
  return saveToSlot(saveStore.activeSlotId, 'New Career');
}

export function exportSaveJson(slotId = saveStore.activeSlotId) {
  const data = saveStore.slots[slotId] || buildSnapshotFromLive(slotId, 'Exported Save');
  return JSON.stringify(data, null, 2);
}

export function importSaveJson(jsonText, targetSlotId = saveStore.activeSlotId) {
  try {
    const parsed = JSON.parse(jsonText);
    const valid = validateSavePayload(parsed);
    if (!valid) return { ok: false, error: 'Malformed or incompatible save file.' };
    valid.id = targetSlotId;
    valid.updatedAt = new Date().toISOString();
    saveStore.slots[targetSlotId] = valid;
    return loadFromSlot(targetSlotId);
  } catch (e) {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
}

let autoSaveTimer = null;
export function triggerAutosave() {
  if (autoSaveTimer) return;
  notifyStatus('saving', 'Saving…');
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    saveToSlot(saveStore.activeSlotId);
  }, 800);
}
