import { $ } from '../engine/three.js';
import { NETWORK_STATIONS, findShortestRoute } from '../config/network.js';
import { STATIONS } from '../config/route.js';
import { playButton, playStartup } from '../systems/audio.js';
import { S, say } from '../systems/state.js';

let ticketFrom = 'vastral-gam';
let ticketTo = 'kalupur';
let ticketType = 'single';

export function openTicketKiosk(stationId) {
  if (stationId) ticketFrom = stationId;
  else if (STATIONS[S.idx]?.id) ticketFrom = STATIONS[S.idx].id;
  if (ticketFrom === ticketTo) {
    const alt = NETWORK_STATIONS.find(s => s.id !== ticketFrom);
    if (alt) ticketTo = alt.id;
  }
  const el = $('ticketModal');
  if (!el) return;
  el.classList.remove('hide');
  renderTicketKiosk();
}

export function closeTicketKiosk() {
  $('ticketModal')?.classList.add('hide');
}

function renderTicketKiosk() {
  const el = $('ticketModal');
  if (!el) return;

  const route = findShortestRoute(ticketFrom, ticketTo);
  const hops = route ? route.stations.length - 1 : 1;
  const baseFare = Math.min(40, Math.max(10, 5 + hops * 2));
  const fare = ticketType === 'return' ? baseFare * 2 - 5 : ticketType === 'card' ? 100 : baseFare;

  const opts = NETWORK_STATIONS.map(s => `<option value="${s.id}">${s.en}</option>`).join('');

  el.innerHTML = `
    <div class="panel" style="width:min(440px,94vw);padding:20px;text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="color:#7fb6ff;letter-spacing:.06em">GMRC TICKET &amp; SMART CARD KIOSK</h3>
        <button id="tkClose">✕</button>
      </div>
      <div style="font-size:11px;color:#86a0c8;margin-bottom:10px">Fictional gameplay fares for Passenger &amp; Exploration Mode</div>
      <label style="display:block;font-size:12px;margin:8px 0">Origin Station
        <select id="tkFrom" style="width:100%;margin-top:4px;padding:6px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">${opts}</select>
      </label>
      <label style="display:block;font-size:12px;margin:8px 0">Destination Station
        <select id="tkTo" style="width:100%;margin-top:4px;padding:6px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">${opts}</select>
      </label>
      <label style="display:block;font-size:12px;margin:8px 0">Ticket Type
        <select id="tkType" style="width:100%;margin-top:4px;padding:6px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">
          <option value="single">Single Journey QR Token</option>
          <option value="return">Return Journey Token</option>
          <option value="card">Smart Card Top-up (₹100)</option>
        </select>
      </label>
      <div style="background:#0a162b;border-radius:8px;padding:10px;margin:12px 0;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:11px;color:#86a0c8">Gameplay Fare</div>
          <b style="font-size:22px;color:#5fd68a">₹${fare}</b>
        </div>
        <div style="text-align:right;font-size:12px;color:#b8cae6">
          ${route ? `${hops} stops · ~${route.estMinutes} min` : 'Select valid route'}
        </div>
      </div>
      ${S.ticket ? `<div style="font-size:12px;color:#5fd68a;margin-bottom:10px">Active Pass: ${S.ticket.code} (${S.ticket.type.toUpperCase()}) · AFC Gates Unlocked</div>` : ''}
      <button id="tkBuy" style="width:100%;background:#1763cf;border-color:#69a8ff;font-weight:700;padding:10px" ${route ? '' : 'disabled'}>
        Purchase &amp; Issue QR Token
      </button>
    </div>
  `;

  $('tkFrom').value = ticketFrom;
  $('tkTo').value = ticketTo;
  $('tkType').value = ticketType;

  $('tkClose').onclick = closeTicketKiosk;
  $('tkFrom').onchange = e => { ticketFrom = e.target.value; renderTicketKiosk(); };
  $('tkTo').onchange = e => { ticketTo = e.target.value; renderTicketKiosk(); };
  $('tkType').onchange = e => { ticketType = e.target.value; renderTicketKiosk(); };
  $('tkBuy').onclick = () => {
    playStartup();
    S.ticket = {
      from: ticketFrom,
      to: ticketTo,
      type: ticketType,
      fare,
      code: 'AMD-' + Math.floor(100000 + Math.random() * 900000)
    };
    say(`Ticket issued (${S.ticket.code}) — AFC gates unlocked!`, 4, 'ok');
    renderTicketKiosk();
  };
}
