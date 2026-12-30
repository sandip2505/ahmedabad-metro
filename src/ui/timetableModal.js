import { $ } from '../engine/three.js';
import { saveSettings, settings } from '../config/settings.js';
import {
  blocks, clearTrafficEvent, getTimetableRows, initSignalling, trafficCtrl, triggerTrafficEvent
} from '../systems/signalling.js';
import { S } from '../systems/state.js';

export function openTimetableModal() {
  $('ttModal')?.classList.remove('hide');
  renderTimetableModal();
}

export function closeTimetableModal() {
  $('ttModal')?.classList.add('hide');
}

export function renderTimetableModal() {
  const modal = $('ttModal');
  if (!modal || modal.classList.contains('hide')) return;

  const rows = getTimetableRows(S);
  const trHtml = rows.map(r => `
    <tr>
      <td><b>${r.trainNo}</b></td>
      <td>${r.route}</td>
      <td>${r.station}</td>
      <td>${r.speedKmh} km/h</td>
      <td>${r.pax}</td>
      <td style="color:${r.status.includes('HELD') || r.status.includes('HOLD') || r.status.includes('DELAY') ? '#ffc94d' : '#5fd68a'}">${r.status}</td>
    </tr>
  `).join('');

  const blkHtml = blocks.map(b => {
    const bg = b.occupiedBy === 'AM-101' ? '#1763cf' : b.occupiedBy ? '#b91c1c' : b.tsrLimit ? '#a16207' : '#0f291e';
    return `<span title="${b.id}${b.occupiedBy ? ' (' + b.occupiedBy + ')' : ''}${b.tsrLimit ? ' TSR ' + b.tsrLimit : ''}" style="padding:3px 6px;border-radius:4px;font-size:10px;background:${bg};border:1px solid rgba(255,255,255,.15)">${b.id}${b.occupiedBy ? ':' + b.occupiedBy : ''}</span>`;
  }).join('');

  modal.innerHTML = `
    <div class="panel" style="width:min(920px,96vw);max-height:88vh;overflow-y:auto;padding:18px;text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">
        <div>
          <h2 style="font-size:18px">METRO TIMETABLE &amp; TRAFFIC CONTROL</h2>
          <div style="font-size:11px;color:#86a0c8">Simulated GMRC-inspired traffic &amp; block occupancy monitor</div>
        </div>
        <button id="ttClose">✕ Close</button>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
        <button id="ttPause">${trafficCtrl.paused ? '▶ Resume AI Traffic' : '⏸ Pause AI Traffic'}</button>
        <label style="font-size:12px">Traffic Density:
          <select id="ttDens" style="margin-left:4px;padding:4px 8px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <label style="font-size:12px"><input id="ttEv" type="checkbox"> Service Events</label>
        <button id="ttHold">⚠ Signal Hold</button>
        <button id="ttCong">👥 Congestion</button>
        <button id="ttReset">↻ Reset Traffic</button>
      </div>

      ${trafficCtrl.activeEvent ? `<div style="background:rgba(255,180,40,.18);border:1px solid #ffc94d;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12px;display:flex;justify-content:space-between;align-items:center">
        <span><b>Active Event:</b> ${trafficCtrl.activeEvent.label} (${Math.ceil(trafficCtrl.activeEvent.timer)}s)</span>
        <button id="ttClrEv" style="padding:2px 8px;font-size:11px">Clear</button>
      </div>` : ''}

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px">
        <thead>
          <tr style="text-align:left;color:#7fb6ff;border-bottom:1px solid #253d63">
            <th style="padding:6px">Train</th><th>Route</th><th>Near Station</th><th>Speed</th><th>Pax</th><th>Status</th>
          </tr>
        </thead>
        <tbody>${trHtml}</tbody>
      </table>

      <div class="lbl" style="margin-bottom:6px">Track Block Occupancy (Blue = You · Red = AI · Amber = TSR)</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">${blkHtml}</div>
    </div>
  `;

  $('ttDens').value = settings.trafficDensity;
  $('ttEv').checked = settings.trafficEvents;

  $('ttClose').onclick = closeTimetableModal;
  $('ttPause').onclick = () => { trafficCtrl.paused = !trafficCtrl.paused; renderTimetableModal(); };
  $('ttDens').onchange = e => {
    settings.trafficDensity = e.target.value;
    saveSettings();
    initSignalling();
    renderTimetableModal();
  };
  $('ttEv').onchange = e => {
    settings.trafficEvents = e.target.checked;
    saveSettings();
    renderTimetableModal();
  };
  $('ttHold').onclick = () => { triggerTrafficEvent('signal-hold'); renderTimetableModal(); };
  $('ttCong').onclick = () => { triggerTrafficEvent('congestion'); renderTimetableModal(); };
  $('ttReset').onclick = () => { initSignalling(); renderTimetableModal(); };
  if ($('ttClrEv')) $('ttClrEv').onclick = () => { clearTrafficEvent(); renderTimetableModal(); };
}
