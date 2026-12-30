import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k)
};

const { career } = await import('../src/systems/career.js');
const {
  createSaveSlot, deleteSaveSlot, exportSaveJson, importSaveJson,
  listSaveSlots, renameSaveSlot, resetCareerProgress, saveToSlot, validateSavePayload
} = await import('../src/systems/saveManager.js');

// 1. Validate malformed payloads safely
assert.equal(validateSavePayload(null), null);
assert.equal(validateSavePayload('corrupt'), null);
assert.equal(validateSavePayload([]), null);
assert.equal(validateSavePayload({ version: 'bad', career: {}, comp: {} }), null);
console.log('PASS: Corrupted/malformed save payload rejected safely');

// 2. Create, rename, save, load & delete slots
career.driverName = 'Test Pilot';
career.level = 3;
career.xp = 120;
const sv = saveToSlot('slot-1', 'Primary');
assert.equal(sv.ok, true);

const cr = createSaveSlot('Secondary');
assert.equal(cr.ok, true);
const slots = listSaveSlots();
assert(slots.length >= 3, 'At least 3 slots supported');

const newSlot = slots.find(s => s.data?.name === 'Secondary');
assert(newSlot, 'Created slot must appear in list');
renameSaveSlot(newSlot.id, 'Renamed Slot');
assert.equal(listSaveSlots().find(s => s.id === newSlot.id).data.name, 'Renamed Slot');

// 3. Export & Import JSON
const exported = exportSaveJson('slot-1');
assert.equal(importSaveJson('{bad json').ok, false, 'Invalid JSON must be rejected');

// Reset career, verify slot-1 can still be restored via import
resetCareerProgress(false);
assert.equal(career.level, 1, 'New career resets level to 1');
assert.equal(career.xp, 0, 'New career resets XP to 0');

const imp = importSaveJson(exported, 'slot-1');
assert.equal(imp.ok, true);
assert.equal(career.level, 3, 'Imported save restores level 3');
assert.equal(career.driverName, 'Test Pilot', 'Imported save restores driverName');

deleteSaveSlot(newSlot.id);
assert.equal(listSaveSlots().some(s => s.id === newSlot.id), false, 'Deleted slot removed');
console.log('PASS: Save slots, rename, delete, reset, export & import verified');

console.log('All Phase 19 Save/Load tests passed!');
