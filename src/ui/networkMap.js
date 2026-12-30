import { $ } from '../engine/three.js';
import { CORRIDORS, NETWORK_STATIONS, STATION_MAP, findShortestRoute, getStationNeighbors } from '../config/network.js';
import { LAST, STATIONS, clamp } from '../config/route.js';
import { aiTrains } from '../systems/signalling.js';
import { cityExplore, visitLandmark } from '../systems/cityExplore.js';
import { landmarks } from '../world/landmarks.js';
import { S, say } from '../systems/state.js';

let fromId = 'vastral-gam';
let toId = 'thaltej-gam';
let inspectedId = 'old-high-court';
let onLaunchRoute = null;

export function setNetworkLaunchHandler(fn) {
  onLaunchRoute = fn;
}

function renderStationInfo() {
  const box = $('netStInfo');
  if (!box) return;
  const st = STATION_MAP.get(inspectedId);
  if (!st) return;

  const neighbors = getStationNeighbors(st.id);
  const corrBadges = st.corridors
    .map(cid => `<span style="color:${CORRIDORS[cid].color};font-weight:700">${CORRIDORS[cid].short}</span>`)
    .join(' · ');
  const typeLabel = [
    st.ug ? 'Underground' : 'Elevated',
    st.interchange ? 'Interchange' : null,
    st.terminal ? 'Terminal' : null
  ].filter(Boolean).join(' · ');

  const adjHtml = neighbors
    .map(n => `<div><span>${n.station.en}</span><span style="color:${n.corridor.color}">${n.corridor.short}</span></div>`)
    .join('');

  box.innerHTML = `
    <h3>Station Information</h3>
    <div style="font-size:16px;font-weight:700">${st.en}</div>
    <div style="font-size:12px;color:#7fb6ff;margin-bottom:6px">${st.gu}</div>
    <div style="font-size:12px;margin-bottom:4px"><b>Corridor:</b> ${corrBadges}</div>
    <div style="font-size:12px;margin-bottom:4px"><b>Type:</b> ${typeLabel}</div>
    <div style="font-size:12px;margin-bottom:4px"><b>Interchange:</b> ${st.interchange ? 'Yes (' + st.corridors.map(c => CORRIDORS[c].short).join(' ↔ ') + ')' : 'No'}</div>
    <div style="font-size:12px;margin-bottom:6px"><b>Facilities:</b> ${st.facilities.join(', ')}</div>
    <div style="font-size:11px;color:#84a0c8;margin-top:6px">Connected Stations:</div>
    <div class="net-stops">${adjHtml}</div>
    <div class="net-actions">
      <button id="btnSetFrom">Set Start</button>
      <button id="btnSetTo">Set Destination</button>
    </div>
  `;

  $('btnSetFrom').onclick = () => {
    fromId = st.id;
    if (fromId === toId) {
      const alt = NETWORK_STATIONS.find(x => x.id !== fromId);
      if (alt) toId = alt.id;
    }
    renderNetworkModal();
  };
  $('btnSetTo').onclick = () => {
    toId = st.id;
    if (toId === fromId) {
      const alt = NETWORK_STATIONS.find(x => x.id !== toId);
      if (alt) fromId = alt.id;
    }
    renderNetworkModal();
  };
}

function renderMapSvg(route) {
  const activeSet = new Set((route?.stations || []).map(s => s.id));
  const liveSet = new Set(S.mode !== 'menu' ? STATIONS.map(s => s.id) : []);
  const currentId = S.mode !== 'menu' && STATIONS[S.idx] ? STATIONS[S.idx].id : null;

  // Sabarmati river decorative path
  const river = `<path d="M 480 0 Q 470 250 482 480 T 465 820" fill="none" stroke="rgba(46,110,160,0.28)" stroke-width="26"/>
    <text x="468" y="420" fill="rgba(120,180,230,0.45)" font-size="10" transform="rotate(-90 468 420)">SABARMATI RIVER</text>`;

  // Corridor lines
  const lines = Object.values(CORRIDORS).map(c => {
    const pts = c.stations.map(id => {
      const s = STATION_MAP.get(id);
      return `${s.mx},${s.my}`;
    }).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${c.color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>`;
  }).join('');

  // Highlighted planned route
  let routeLine = '';
  if (route && route.stations.length > 1) {
    const pts = route.stations.map(s => `${s.mx},${s.my}`).join(' ');
    routeLine = `<polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.28"/>
      <polyline class="route-anim" points="${pts}" fill="none" stroke="#7ce8ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // Station nodes
  const nodes = NETWORK_STATIONS.map(st => {
    const isFrom = st.id === fromId;
    const isTo = st.id === toId;
    const isInsp = st.id === inspectedId;
    const isCur = st.id === currentId;
    const inRoute = activeSet.has(st.id);
    const inLive = liveSet.has(st.id);
    const liveIdx = inLive ? STATIONS.findIndex(x => x.id === st.id) : -1;
    const isDone = inLive && liveIdx >= 0 && liveIdx < S.idx;

    let fill = '#0b1830';
    let stroke = CORRIDORS[st.corridors[0]].color;
    let r = st.interchange ? 7.5 : st.terminal ? 6.5 : 4.8;

    if (inRoute) fill = '#1e4e8c';
    if (isDone) fill = '#22c55e';
    if (isFrom) { fill = '#22c55e'; stroke = '#ffffff'; r = 8; }
    if (isTo) { fill = '#f97316'; stroke = '#ffffff'; r = 8; }
    if (isCur) { fill = '#38bdf8'; stroke = '#ffffff'; r = 9; }

    // Label offset to avoid overlap
    const isRedOnly = st.corridors.length === 1 && st.corridors[0] === 'red';
    const isYellowTop = st.my < 75;
    const dx = isRedOnly ? -10 : 0;
    const dy = isRedOnly ? 3 : isYellowTop ? -10 : (st.my > 580 ? 14 : -9);
    const anchor = isRedOnly ? 'end' : 'middle';

    return `<g class="st-node ${isInsp || isFrom || isTo ? 'selected' : ''}" data-id="${st.id}">
      ${st.interchange ? `<circle cx="${st.mx}" cy="${st.my}" r="${r + 3.5}" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.8"/>` : ''}
      ${isCur ? `<circle cx="${st.mx}" cy="${st.my}" r="${r + 6}" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.9"/>` : ''}
      <circle cx="${st.mx}" cy="${st.my}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>
      ${st.ug ? `<rect x="${st.mx - 2}" y="${st.my - 2}" width="4" height="4" fill="#fff" opacity="0.85"/>` : ''}
      <text x="${st.mx + dx}" y="${st.my + dy}" text-anchor="${anchor}">${st.en}</text>
    </g>`;
  }).join('');

  // Live AI & Player Train Markers on active route
  let trainMarkers = '';
  if (S.mode !== 'menu' && STATIONS.length > 1) {
    const posAtS = s => {
      const f = clamp((s - 60) / 520, 0, LAST);
      const i0 = Math.min(LAST - 1, Math.floor(f));
      const frac = f - i0;
      const a = STATIONS[i0];
      const b = STATIONS[i0 + 1] || a;
      return { x: a.mx + (b.mx - a.mx) * frac, y: a.my + (b.my - a.my) * frac };
    };
    const allT = [
      { id: 'AM-101 (YOU)', s: S.s, v: S.v, dest: STATIONS[LAST]?.en, pax: S.pax, status: 'PLAYER', color: '#38bdf8' },
      ...aiTrains.map(a => ({ id: a.trainNo, s: a.s, v: a.v, dest: a.destination, pax: a.paxCount, status: a.status, color: a.trackSide === -1 ? '#facc15' : '#fb7185' }))
    ];
    trainMarkers = allT.map(t => {
      const pt = posAtS(t.s);
      return `<g class="tr-node" data-tid="${t.id}" data-info="${t.id} → ${t.dest} | ${Math.round(t.v * 3.6)} km/h | ${t.pax} pax | ${t.status}" style="cursor:pointer">
        <rect x="${pt.x - 6}" y="${pt.y - 6}" width="12" height="12" rx="3" fill="${t.color}" stroke="#081224" stroke-width="1.8"/>
        <text x="${pt.x}" y="${pt.y - 9}" text-anchor="middle" font-size="8" fill="${t.color}" font-weight="bold">${t.id}</text>
      </g>`;
    }).join('');
  }

  return `<svg viewBox="40 0 940 780" preserveAspectRatio="xMidYMid meet">
    ${river}
    ${lines}
    ${routeLine}
    ${nodes}
    ${trainMarkers}
  </svg>`;
}

export function renderNetworkModal() {
  const modal = $('netModal');
  if (!modal) return;
  const route = findShortestRoute(fromId, toId);

  const options = NETWORK_STATIONS
    .map(s => `<option value="${s.id}">${s.en} (${s.corridors.map(c => CORRIDORS[c].short).join('/')})</option>`)
    .join('');

  const stopsHtml = route
    ? route.stations.map((s, idx) => `<div><span>${idx + 1}. ${s.en}</span><span style="color:${CORRIDORS[route.corrs[Math.min(idx, route.corrs.length - 1)]].color}">${s.ug ? 'UG' : 'ELV'}${s.interchange ? ' · INT' : ''}</span></div>`).join('')
    : '<div class="bad">Please select two different stations.</div>';

  modal.innerHTML = `
    <div class="net-shell">
      <div class="net-head">
        <h2>Ahmedabad Metro Network Map & Journey Planner</h2>
        <div class="net-legend">
          <span><i class="net-dot" style="background:#1d74e8"></i>Blue (East–West)</span>
          <span><i class="net-dot" style="background:#e03c31"></i>Red (North–South)</span>
          <span><i class="net-dot" style="background:#eab308"></i>Yellow (Gandhinagar)</span>
          <span><i class="net-dot" style="background:#14b8a6"></i>Teal (GIFT City)</span>
          <span><i class="net-dot" style="background:#22c55e;border:1px solid #fff"></i>Start / Done</span>
          <span><i class="net-dot" style="background:#f97316;border:1px solid #fff"></i>Destination</span>
        </div>
        <button id="netClose">✕ Close</button>
      </div>
      <div class="net-body">
        <div class="net-map-wrap">
          ${renderMapSvg(route)}
          <div class="net-note">Click any station on the map to inspect or set Start/Destination. Simplified geographically informed alignment for simulation.</div>
        </div>
        <div class="net-side">
          <div class="net-card">
            <h3>Corridor Quick Select</h3>
            <div class="net-presets">
              <button data-p="vastral-gam,thaltej-gam">Blue: Vastral ↔ Thaltej</button>
              <button data-p="apmc,motera-stadium">Red: APMC ↔ Motera</button>
              <button data-p="motera-stadium,mahatma-mandir">Yellow: Motera ↔ Gandhinagar</button>
              <button data-p="gnlu,gift-city">Teal: GNLU ↔ GIFT City</button>
            </div>
            <label>Starting Station
              <select id="selFrom">${options}</select>
            </label>
            <label>Destination Station
              <select id="selTo">${options}</select>
            </label>
            ${route ? `
              <div class="net-summary">
                <div><b>${route.stations.length}</b><span>Stations</span></div>
                <div><b>${route.totalDistanceKm} km</b><span>Sim Dist</span></div>
                <div><b>~${route.estMinutes} min</b><span>Est Time</span></div>
              </div>
              <div style="font-size:11px;color:#9cb4d6;margin-bottom:4px">
                ${route.interchanges.length ? 'Interchanges: ' + route.interchanges.map(x => x.station.en).join(', ') : 'Direct route (no interchange)'}
              </div>
            ` : ''}
            <div class="net-stops">${stopsHtml}</div>
            ${landmarks.length ? `<div style="margin-top:8px;font-size:11px;color:#7fb6ff">Landmarks (${cityExplore.active ? 'click to visit' : 'City Mode'}):</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">${landmarks.map(l => `<button class="lm-visit" data-lid="${l.id}" style="font-size:10px;padding:3px 6px">${l.name}</button>`).join('')}</div>` : ''}
            <div class="net-actions">
              <button class="primary" id="btnStartMission" ${route ? '' : 'disabled'}>Drive (Mission)</button>
              <button id="btnStartPax" ${route ? '' : 'disabled'}>Passenger</button>
              <button id="btnStartFree" ${route ? '' : 'disabled'}>Free Drive</button>
            </div>
          </div>
          <div class="net-card" id="netStInfo"></div>
        </div>
      </div>
    </div>
  `;

  $('selFrom').value = fromId;
  $('selTo').value = toId;

  $('netClose').onclick = closeNetworkMap;
  $('selFrom').onchange = e => {
    fromId = e.target.value;
    if (fromId === toId) {
      const alt = NETWORK_STATIONS.find(x => x.id !== fromId);
      if (alt) toId = alt.id;
    }
    renderNetworkModal();
  };
  $('selTo').onchange = e => {
    toId = e.target.value;
    if (toId === fromId) {
      const alt = NETWORK_STATIONS.find(x => x.id !== toId);
      if (alt) fromId = alt.id;
    }
    renderNetworkModal();
  };

  modal.querySelectorAll('.net-presets button').forEach(b => {
    b.onclick = () => {
      const [a, z] = b.dataset.p.split(',');
      fromId = a;
      toId = z;
      inspectedId = a;
      renderNetworkModal();
    };
  });

  modal.querySelectorAll('.st-node').forEach(g => {
    g.onclick = () => {
      inspectedId = g.dataset.id;
      renderNetworkModal();
    };
  });
  modal.querySelectorAll('.tr-node').forEach(g => {
    g.onclick = () => {
      say(g.dataset.info, 4, 'ok');
    };
  });
  modal.querySelectorAll('.lm-visit').forEach(b => {
    b.onclick = () => {
      const lm = landmarks.find(x => x.id === b.dataset.lid);
      if (lm) {
        if (!cityExplore.active) say(`${lm.name}: ${lm.desc}`, 5, 'ok');
        else { closeNetworkMap(); visitLandmark(lm); }
      }
    };
  });

  if (route) {
    $('btnStartMission').onclick = () => {
      closeNetworkMap();
      onLaunchRoute?.(route, 'mission');
    };
    $('btnStartPax').onclick = () => {
      closeNetworkMap();
      onLaunchRoute?.(route, 'passenger');
    };
    $('btnStartFree').onclick = () => {
      closeNetworkMap();
      onLaunchRoute?.(route, 'free');
    };
  }

  renderStationInfo();
}

export function openNetworkMap(defaultStartId) {
  if (defaultStartId && STATION_MAP.has(defaultStartId)) {
    fromId = defaultStartId;
    inspectedId = defaultStartId;
  }
  $('netModal').classList.remove('hide');
  renderNetworkModal();
}

export function closeNetworkMap() {
  $('netModal').classList.add('hide');
}
