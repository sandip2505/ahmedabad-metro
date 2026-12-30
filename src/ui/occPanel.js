import { $ } from '../engine/three.js';
import { CORRIDORS } from '../config/network.js';
import { LAST, STATIONS, clamp } from '../config/route.js';
import {
  CCTV_FEEDS, DISPATCH_CHALLENGES, acknowledgeOCCAlert, dispatchReplacementTrain,
  getNetworkStats, holdTrainOCC, occ, regulateServiceOCC, releaseTrainOCC, removeTrainOCC,
  resolveDoorFaultOCC, startOCCChallenge
} from '../systems/occ.js';
import { aiTrains, blocks, getBlockSignalAspect } from '../systems/signalling.js';
import { S } from '../systems/state.js';

let onExitOCC = null;
export function setOCCHandlers({ exitOCC }) {
  onExitOCC = exitOCC;
}

let lastRender = 0;

export function renderOCCPanel(force = false) {
  const panel = $('occPanel');
  if (!panel || S.mode !== 'occ') return;
  const now = performance.now();
  if (!force && now - lastRender < 350) return;
  lastRender = now;

  const stats = getNetworkStats();
  const ist = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
  const feedObj = CCTV_FEEDS.find(f => f.id === occ.cctvFeed) || CCTV_FEEDS[0];

  const allTrains = [
    { id: 'AM-101', trainNo: 'AM-101 (MAIN)', s: S.s, v: S.v, destination: STATIONS[LAST]?.en, paxCount: S.pax, status: S.door > 0 ? 'AT PLATFORM' : 'IN SERVICE', isPlayer: true },
    ...aiTrains
  ];
  const selTrain = allTrains.find(t => t.id === occ.selectedTrainId) || allTrains[0];
  const selSt = STATIONS[occ.selectedStationIdx] || STATIONS[0];

  const trainRows = allTrains.map(t => `
    <div class="occ-row ${t.id === selTrain?.id ? 'sel' : ''}" data-tid="${t.id}">
      <span><b>${t.trainNo}</b> → ${t.destination}</span>
      <span>${Math.round(t.v * 3.6)} km/h · <b style="color:${t.status.includes('HELD') || t.status.includes('FAULT') ? '#ff6464' : t.status.includes('DELAY') ? '#ffc94d' : '#5fd68a'}">${t.status}</b></span>
    </div>
  `).join('');

  const sigRows = blocks.slice(0, 14).map((b, i) => {
    const asp = getBlockSignalAspect(i, S.door > 0, S.closedFor, S.idx);
    const col = asp === 'RED' ? '#ff5d5d' : asp === 'YELLOW' ? '#ffc94d' : '#5fd68a';
    const isRestr = i === occ.restrictedBlockIdx;
    return `
      <div class="occ-row">
        <span><b>${b.id}</b> · ${b.occupiedBy || 'CLEAR'}${isRestr ? ' (RESTRICTED)' : ''}</span>
        <span style="color:${col};font-weight:700">${isRestr ? 'RESTRICTED' : asp}</span>
      </div>
    `;
  }).join('');

  const alertsFiltered = occ.alerts.filter(a => {
    if (occ.alertFilter === 'unacked') return !a.acked;
    if (occ.alertFilter === 'critical') return a.severity === 'CRITICAL';
    return true;
  });

  const alertRows = alertsFiltered.length
    ? alertsFiltered.map(a => `
        <div class="occ-row" style="cursor:default">
          <div>
            <b style="color:${a.severity === 'CRITICAL' ? '#ff5d5d' : '#ffc94d'}">[${a.severity}]</b>
            <span>${a.desc}</span>
            <div style="font-size:10px;color:#84a0c8">${a.time} · ${a.resolved ? 'RESOLVED' : a.acked ? 'ACKED' : 'ACTIVE'}</div>
          </div>
          ${!a.acked ? `<button class="occ-ack" data-aid="${a.id}" style="padding:2px 6px;font-size:10px">Ack</button>` : ''}
        </div>
      `).join('')
    : '<div style="color:#5fd68a">No matching alerts.</div>';

  // Mini SVG Live Map
  const svgW = 420;
  const svgH = 120;
  const mapLine = STATIONS.map((st, idx) => {
    const x = 18 + (idx / Math.max(1, LAST)) * (svgW - 36);
    const y = 60 + Math.sin(idx * 0.5) * 18;
    return { st, x, y };
  });
  const poly = mapLine.map(p => `${p.x},${p.y}`).join(' ');
  const stDots = mapLine.map((p, idx) => `
    <circle class="occ-st-dot" data-si="${idx}" cx="${p.x}" cy="${p.y}" r="${idx === occ.selectedStationIdx ? 5.5 : 3.5}" fill="${idx === occ.congestedStationIdx ? '#ff5d5d' : '#e2e8f0'}" stroke="#1d74e8" stroke-width="1.5" style="cursor:pointer"/>
  `).join('');
  const trDots = allTrains.map(t => {
    const f = clamp((t.s - 60) / 520, 0, LAST);
    const i0 = Math.min(LAST - 1, Math.floor(f));
    const frac = f - i0;
    const a = mapLine[i0];
    const b = mapLine[i0 + 1] || a;
    const x = a.x + (b.x - a.x) * frac;
    const y = a.y + (b.y - a.y) * frac;
    return `<g class="occ-tr-dot" data-tid="${t.id}" style="cursor:pointer">
      <rect x="${x - 5}" y="${y - 12}" width="10" height="10" rx="2" fill="${t.isPlayer ? '#38bdf8' : t.id === selTrain?.id ? '#facc15' : '#22c55e'}" stroke="#050d1a"/>
      <text x="${x}" y="${y - 15}" text-anchor="middle" font-size="8" fill="#fff">${t.id}</text>
    </g>`;
  }).join('');

  const stOpts = STATIONS.map((s, i) => `<option value="${i}">${s.en}</option>`).join('');
  const chOpts = DISPATCH_CHALLENGES.map(c => `<option value="${c.id}">${c.title}</option>`).join('');

  panel.innerHTML = `
    <div class="occ-top">
      <div>
        <div style="font-weight:700;color:#38bdf8;letter-spacing:.08em">AHMEDABAD METRO · OPERATIONS CONTROL CENTRE (OCC)</div>
        <div style="font-size:11px;color:#84a0c8">
          ${occ.activeChallenge ? `Active Challenge: <b style="color:#facc15">${occ.activeChallenge.title}</b> ${occ.activeChallenge.resolved ? '(COMPLETED)' : ''}` : 'Live Network Supervision'}
        </div>
      </div>
      <div class="occ-kpis">
        <div><span class="lbl">Trains</span><b>${stats.activeTrains}</b></div>
        <div><span class="lbl">Delayed</span><b style="color:${stats.delayedTrains ? '#ffc94d' : '#5fd68a'}">${stats.delayedTrains}</b></div>
        <div><span class="lbl">Avg Speed</span><b>${stats.avgSpeedKmh} km/h</b></div>
        <div><span class="lbl">Block Occ</span><b>${stats.occupancyPct}%</b></div>
        <div><span class="lbl">On-Time</span><b>${stats.onTimePct}%</b></div>
        <div><span class="lbl">Alerts</span><b style="color:${stats.activeAlerts ? '#ff5d5d' : '#5fd68a'}">${stats.activeAlerts}</b></div>
        <div><span class="lbl">OCC Score</span><b style="color:#38bdf8">${occ.score}</b></div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <select id="occChalSel" style="padding:4px 6px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px;font-size:11px">${chOpts}</select>
        <button id="occStartChal">▶ Challenge</button>
        <button id="occMin">${occ.minimizePanel ? '▣ Expand OCC' : '▢ 3D View'}</button>
        <button id="occExit">✕ Exit OCC</button>
      </div>
    </div>

    ${occ.minimizePanel ? '' : `
    <div class="occ-grid">
      <div class="occ-col">
        <div class="occ-box" style="flex:0 0 auto">
          <h3>Live Network Map</h3>
          <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;height:110px;background:#050d1a;border-radius:8px">
            <polyline points="${poly}" fill="none" stroke="${CORRIDORS[STATIONS[0]?.corridor || 'blue'].color}" stroke-width="4" opacity="0.7"/>
            ${stDots}
            ${trDots}
          </svg>
        </div>
        <div class="occ-box">
          <h3>CCTV Monitoring System (${ist})</h3>
          <div style="font-size:11px;color:#5fd68a;margin-bottom:6px">ACTIVE FEED: ${feedObj.label} · ${STATIONS[occ.cctvStationIdx]?.en || ''}</div>
          <div class="occ-btns">
            ${CCTV_FEEDS.map(f => `<button class="occ-cctv" data-fid="${f.id}" style="${occ.cctvFeed === f.id ? 'background:#1763cf;border-color:#69a8ff' : ''}">${f.label.split('·')[1]}</button>`).join('')}
          </div>
          <label style="display:block;margin-top:8px;font-size:11px">CCTV Station:
            <select id="occCctvSt" style="margin-left:4px;padding:3px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:4px">${stOpts}</select>
          </label>
          <div class="occ-btns">
            <button id="occRegHold">Regulate Holds</button>
            <button id="occRegDelay">Prioritize Delayed</button>
            <button id="occFixDoor">Clear AI Door Fault</button>
          </div>
        </div>
      </div>

      <div class="occ-col">
        <div class="occ-box">
          <h3>Active Trains &amp; Dispatch</h3>
          ${trainRows}
          ${selTrain && !selTrain.isPlayer ? `
            <div class="occ-btns">
              <button id="occHold">Hold ${selTrain.trainNo}</button>
              <button id="occRel">Release ${selTrain.trainNo}</button>
              <button id="occRem">Remove</button>
            </div>
          ` : '<div style="margin-top:6px;color:#84a0c8">Select an AI train to hold, release, or remove.</div>'}
          <div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(110,160,240,.15)">
            <b>Dispatch Replacement Train:</b>
            <div style="display:flex;gap:4px;margin-top:4px">
              <select id="occDispFrom" style="flex:1;padding:3px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:4px">${stOpts}</select>
              <select id="occDispTo" style="flex:1;padding:3px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:4px">${stOpts}</select>
              <button id="occDispGo">Dispatch</button>
            </div>
          </div>
        </div>
        <div class="occ-box">
          <h3>Signal &amp; Block Monitoring</h3>
          ${sigRows}
        </div>
      </div>

      <div class="occ-col">
        <div class="occ-box" style="flex:0 0 auto">
          <h3>Station Monitor: ${selSt.en}</h3>
          <div>Type: <b>${selSt.ug ? 'Underground' : 'Elevated'}</b> · Platform: <b>${selSt.ug ? 'Island (Right)' : 'Side (Left)'}</b></div>
          <div>Congestion: <b style="color:${occ.congestedStationIdx === selSt.i ? '#ff5d5d' : '#5fd68a'}">${occ.congestedStationIdx === selSt.i ? 'OVERCROWDED' : 'NORMAL'}</b></div>
        </div>
        <div class="occ-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <h3 style="margin:0">Alerts &amp; Incident Log</h3>
            <select id="occAlFilt" style="padding:2px 6px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:4px;font-size:10px">
              <option value="all">All</option>
              <option value="unacked">Unacked</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          ${alertRows}
        </div>
      </div>
    </div>
    `}
    <div class="occ-cctv-bar">${feedObj.label} · ${STATIONS[occ.cctvStationIdx]?.en || ''} · ${ist} IST</div>
  `;

  if ($('occCctvSt')) {
    $('occCctvSt').value = String(occ.cctvStationIdx);
    $('occCctvSt').onchange = e => { occ.cctvStationIdx = +e.target.value; renderOCCPanel(true); };
  }
  if ($('occDispTo')) $('occDispTo').value = String(LAST);
  if ($('occAlFilt')) {
    $('occAlFilt').value = occ.alertFilter;
    $('occAlFilt').onchange = e => { occ.alertFilter = e.target.value; renderOCCPanel(true); };
  }

  $('occExit').onclick = () => onExitOCC?.();
  $('occMin').onclick = () => { occ.minimizePanel = !occ.minimizePanel; renderOCCPanel(true); };
  $('occStartChal').onclick = () => { startOCCChallenge($('occChalSel').value); renderOCCPanel(true); };

  panel.querySelectorAll('[data-tid]').forEach(el => {
    el.onclick = () => { occ.selectedTrainId = el.dataset.tid; renderOCCPanel(true); };
  });
  panel.querySelectorAll('.occ-st-dot').forEach(el => {
    el.onclick = () => { occ.selectedStationIdx = +el.dataset.si; occ.cctvStationIdx = +el.dataset.si; renderOCCPanel(true); };
  });
  panel.querySelectorAll('.occ-cctv').forEach(el => {
    el.onclick = () => { occ.cctvFeed = el.dataset.fid; renderOCCPanel(true); };
  });
  panel.querySelectorAll('.occ-ack').forEach(el => {
    el.onclick = () => { acknowledgeOCCAlert(+el.dataset.aid); renderOCCPanel(true); };
  });

  if ($('occHold')) $('occHold').onclick = () => { holdTrainOCC(selTrain.id); renderOCCPanel(true); };
  if ($('occRel')) $('occRel').onclick = () => { releaseTrainOCC(selTrain.id); renderOCCPanel(true); };
  if ($('occRem')) $('occRem').onclick = () => { removeTrainOCC(selTrain.id); renderOCCPanel(true); };
  if ($('occDispGo')) $('occDispGo').onclick = () => {
    dispatchReplacementTrain(+$('occDispFrom').value, +$('occDispTo').value);
    renderOCCPanel(true);
  };
  if ($('occRegHold')) $('occRegHold').onclick = () => { regulateServiceOCC('clear-holds'); renderOCCPanel(true); };
  if ($('occRegDelay')) $('occRegDelay').onclick = () => { regulateServiceOCC('prioritize-delayed'); renderOCCPanel(true); };
  if ($('occFixDoor')) $('occFixDoor').onclick = () => { resolveDoorFaultOCC(); renderOCCPanel(true); };
}
