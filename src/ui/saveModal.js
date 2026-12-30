import { $ } from '../engine/three.js';
import {
  createSaveSlot, deleteSaveSlot, exportSaveJson, importSaveJson, listSaveSlots,
  loadFromSlot, renameSaveSlot, resetCareerProgress, saveToSlot
} from '../systems/saveManager.js';
import { say } from '../systems/state.js';

let onAppliedCallback = null;
export function setSaveAppliedHandler(fn) {
  onAppliedCallback = fn;
}

export function openSaveModal() {
  $('saveModal')?.classList.remove('hide');
  renderSaveModal();
}

export function closeSaveModal() {
  $('saveModal')?.classList.add('hide');
}

function renderSaveModal(msg = '', msgCls = '') {
  const modal = $('saveModal');
  if (!modal) return;
  const slots = listSaveSlots();

  const rows = slots.map(s => {
    const d = s.data;
    const when = d?.updatedAt ? new Date(d.updatedAt).toLocaleString() : 'Empty Slot';
    const summary = d
      ? `<b>${d.name}</b> · ${d.career.driverName} (Lv ${d.career.level}, ${Object.keys(d.career.completed || {}).length} missions)`
      : `<b>${s.id}</b> · <i>Empty</i>`;

    return `
      <div class="car-card" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;border-color:${s.active ? '#38bdf8' : 'rgba(110,160,240,.2)'}">
        <div>
          <div>${s.active ? '<span style="color:#38bdf8;font-weight:700">[ACTIVE] </span>' : ''}${summary}</div>
          <div style="font-size:11px;color:#84a0c8">${when}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${d ? `<button class="sv-load" data-id="${s.id}">Load</button>` : ''}
          <button class="sv-save" data-id="${s.id}">${d ? 'Overwrite' : 'Save Here'}</button>
          ${d ? `<button class="sv-ren" data-id="${s.id}">Rename</button>` : ''}
          ${d ? `<button class="sv-del" data-id="${s.id}" style="border-color:#b91c1c;color:#fca5a5">Delete</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  modal.innerHTML = `
    <div class="car-shell" style="height:auto;max-height:88vh">
      <div class="car-head">
        <div>
          <h2 style="font-size:18px">SAVE MANAGEMENT &amp; BACKUP</h2>
          <div style="font-size:12px;color:#84a0c8">Independent save slots, JSON export/import &amp; schema validation</div>
        </div>
        <button id="svClose">✕ Close</button>
      </div>
      <div class="car-body" style="display:flex;flex-direction:column;gap:10px">
        ${msg ? `<div class="${msgCls}" style="padding:8px 12px;border-radius:8px;background:#0f1f3a">${msg}</div>` : ''}
        ${rows}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:10px;border-top:1px solid rgba(110,160,240,.2)">
          <button id="svNew">+ New Save Slot</button>
          <button id="svExport">⬇ Export Active Slot (JSON)</button>
          <label style="display:inline-flex;align-items:center;gap:6px;background:#14233b;border:1px solid #2d466e;border-radius:8px;padding:8px 12px;cursor:pointer">
            ⬆ Import JSON <input id="svImportFile" type="file" accept=".json,application/json" style="display:none">
          </label>
        </div>
      </div>
    </div>
  `;

  $('svClose').onclick = closeSaveModal;
  $('svNew').onclick = () => {
    const name = prompt('Enter name for new save slot:', `Career ${slots.length + 1}`);
    if (!name) return;
    const res = createSaveSlot(name);
    onAppliedCallback?.();
    renderSaveModal(res.ok ? `Created save slot "${name}".` : `Save failed: ${res.error}`, res.ok ? 'ok' : 'bad');
  };

  $('svExport').onclick = () => {
    try {
      const json = exportSaveJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ahmedabad-metro-save-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      renderSaveModal('Exported active save slot as JSON.', 'ok');
    } catch (e) {
      renderSaveModal('Export failed in this browser environment.', 'bad');
    }
  };

  $('svImportFile').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!confirm('Import this save file and replace the active save slot?')) return;
      const res = importSaveJson(text);
      if (res.ok) {
        onAppliedCallback?.();
        renderSaveModal('Save file validated and imported successfully!', 'ok');
      } else {
        renderSaveModal(`Import rejected: ${res.error}`, 'bad');
      }
    } catch (err) {
      renderSaveModal('Failed to read selected file.', 'bad');
    }
  };

  modal.querySelectorAll('.sv-load').forEach(b => {
    b.onclick = () => {
      const res = loadFromSlot(b.dataset.id);
      if (res.ok) {
        onAppliedCallback?.();
        renderSaveModal(`Loaded "${res.slot.name}".`, 'ok');
      } else {
        renderSaveModal(res.error || 'Failed to load save.', 'bad');
      }
    };
  });

  modal.querySelectorAll('.sv-save').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.id;
      const existing = slots.find(x => x.id === id)?.data;
      if (existing && !confirm(`Overwrite existing save "${existing.name}"?`)) return;
      const res = saveToSlot(id);
      onAppliedCallback?.();
      renderSaveModal(res.ok ? `Saved progress to ${id}.` : `Save failed: ${res.error}`, res.ok ? 'ok' : 'bad');
    };
  });

  modal.querySelectorAll('.sv-ren').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.id;
      const cur = slots.find(x => x.id === id)?.data?.name || '';
      const next = prompt('Rename save slot:', cur);
      if (next && next.trim()) {
        renameSaveSlot(id, next);
        renderSaveModal(`Renamed slot to "${next.trim()}".`, 'ok');
      }
    };
  });

  modal.querySelectorAll('.sv-del').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.id;
      if (!confirm(`Delete save slot ${id}? This cannot be undone.`)) return;
      deleteSaveSlot(id);
      renderSaveModal(`Deleted slot ${id}.`, 'warn');
    };
  });
}

export function openNewCareerModal() {
  const modal = $('saveModal');
  if (!modal) return;
  modal.classList.remove('hide');
  modal.innerHTML = `
    <div class="panel" style="width:min(460px,94vw);padding:22px;text-align:left">
      <h2 style="margin-bottom:8px;color:#ffc94d">Start New Career?</h2>
      <p style="font-size:13px;color:#cbdcf5;margin-bottom:12px">
        Starting a new career will reset your <b>Driver Level, XP, Completed Missions, and Unlocked Liveries</b> in the active save slot. Your other save slots and global audio/graphics settings will remain intact.
      </p>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:16px">
        <input id="ncKeepRec" type="checkbox" checked> Preserve Personal Best Records &amp; Local Leaderboard
      </label>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button id="ncCancel">Cancel</button>
        <button id="ncConfirm" style="background:#b91c1c;border-color:#f87171;font-weight:700">Confirm New Career</button>
      </div>
    </div>
  `;
  $('ncCancel').onclick = closeSaveModal;
  $('ncConfirm').onclick = () => {
    const keep = $('ncKeepRec').checked;
    resetCareerProgress(keep);
    closeSaveModal();
    onAppliedCallback?.();
    say('New Career started!', 3, 'ok');
  };
}

export function openAboutModal() {
  const modal = $('saveModal');
  if (!modal) return;
  modal.classList.remove('hide');
  modal.innerHTML = `
    <div class="panel" style="width:min(520px,94vw);padding:22px;text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h2 style="color:#7fb6ff">About Ahmedabad Metro Simulator</h2>
        <button id="abClose">✕</button>
      </div>
      <p style="font-size:13px;color:#cbdcf5;line-height:1.5;margin-bottom:10px">
        An interactive 3D metro simulator inspired by the Ahmedabad Metro network (Blue, Red, Yellow, and GIFT City corridors).
      </p>
      <p style="font-size:12px;color:#84a0c8;line-height:1.5;margin-bottom:12px">
        <b>Simulation Disclaimer:</b> Station names and corridor order follow official GMRC network references, while track geometry, distances, fares, schedules, signalling, ATP rules, and city scenery are simplified for gameplay and educational simulation.
      </p>
      <div style="font-size:12px;color:#5fd68a">Includes: 3D Driver Cabin · Realistic Physics · Network Planner · Passenger AI · First-Person Passenger Mode · OCC Dispatcher · Dynamic Weather · Replay &amp; Photo Mode · Career &amp; Achievements.</div>
    </div>
  `;
  $('abClose').onclick = closeSaveModal;
}
