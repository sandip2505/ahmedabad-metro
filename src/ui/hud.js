import { $ } from '../engine/three.js';
import { LAST, STATIONS, stopAt } from '../config/route.js';
import { settings } from '../config/settings.js';
import { dashT } from '../entities/train.js';
import { CAMS } from '../systems/camera.js';
import { cityExplore } from '../systems/cityExplore.js';
import { ghost } from '../systems/ghost.js';
import { getAudioDebugInfo } from '../systems/audio.js';
import {
  anyDoorObstructed, coachDoors, coachPassengersSummary, getAlignmentInfo, isDepartureReady
} from '../systems/doors.js';
import { paxPlayer } from '../systems/passengerMode.js';
import { getReplayProgress, replay, seekReplay, setReplaySpeed, stopReplay, toggleReplayPause } from '../systems/replay.js';
import { renderOCCPanel } from './occPanel.js';
import { renderTimetableModal } from './timetableModal.js';
import { S } from '../systems/state.js';

export const set = (id, v, cls) => {
  const e = $(id);
  if (e.textContent !== v) e.textContent = v;
  if (cls !== undefined && e.className !== cls) e.className = cls;
};

export function modal(title, text, buttons) {
  $('modalBox').innerHTML = `<h2>${title}</h2><p>${text}</p><div class="row"></div>`;
  for (const [label, fn] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    $('modalBox').lastChild.appendChild(b);
  }
  $('modal').classList.remove('hide');
}

const notchLabel = () => {
  if (S.emg) return 'EMG';
  if (S.notch === 5) return 'MAX';
  if (S.notch > 0) return 'T' + S.notch;
  if (S.notch === -5) return 'B-MAX';
  if (S.notch < 0) return 'B' + Math.abs(S.notch);
  return 'COAST';
};

let hudT = 0;

export function hud(dt, { stationHere, speedLimit, limitAhead, signal, holdAhead, stoppingDistance, driverAssistHint }) {
  if (S.msg) {
    S.msg.t -= S.paused ? 0 : dt;
    if (S.msg.t <= 0) S.msg = null;
  }
  if (S.cap) {
    S.cap.t -= S.paused ? 0 : dt;
    if (S.cap.t <= 0) S.cap = null;
  }
  if (S.mode === 'occ') {
    renderOCCPanel();
    return;
  }
  if (S.mode === 'menu') return;

  $('toast').style.opacity = S.msg ? 1 : 0;
  if (S.msg) {
    set('toast', S.msg.text);
    $('toast').className = S.msg.cls;
  }

  const cap = S.cap ? S.cap.html : '';
  if ($('cap').dataset.h !== cap) {
    $('cap').innerHTML = cap;
    $('cap').dataset.h = cap;
  }

  const ip = $('interactPrompt');
  if (ip) {
    const promptTxt = cityExplore.active ? cityExplore.prompt : paxPlayer.active ? paxPlayer.prompt : '';
    ip.classList.toggle('hide', !promptTxt);
    if (promptTxt && ip.textContent !== promptTxt) ip.textContent = promptTxt;
  }

  hudT += dt;
  if (hudT < .1) return;
  hudT = 0;

  const here = stationHere();
  const next = STATIONS[S.idx + 1];
  const dist = next ? stopAt(next.i) - S.s : 0;
  const lim = speedLimit();
  const tgt = Math.max(0, lim - 5);
  const sig = signal();
  const kmh = Math.round(S.v * 3.6);
  const hold = holdAhead();
  const stopDist = stoppingDistance ? Math.round(stoppingDistance()) : 0;
  const dirTxt = S.reverser === 1 ? 'FWD' : S.reverser === -1 ? 'REV' : 'NEU';

  set('hSpeed', String(kmh));
  set('hLim', String(lim));
  set('hTgt', String(tgt));
  set('hAhead', limitAhead(lim));
  $('speed').className = S.over ? 'over' : '';
  set('hCur', here ? here.en : 'Left ' + STATIONS[S.idx].en);
  set('hNext', next ? next.en : 'End of line');
  set('hDist', next ? (Math.abs(dist) < 20 ? dist.toFixed(1) : Math.round(dist)) + ' m' : '0 m');
  const density = Math.round((S.pax / Math.max(1, S.paxCapacity)) * 100);
  const seatsAvail = Math.max(0, S.paxSeats - S.paxSitting);
  set('hPax', `${S.pax}/${S.paxCapacity} (${density}%) · ${(S.massKg / 1000).toFixed(1)}t`);
  set('hScore', S.mode === 'mission' ? String(S.score) : S.mode === 'passenger' ? `₹${paxPlayer.wallet}` : 'Free');
  set('hTime', new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }));
  set('hCam', paxPlayer.active ? (paxPlayer.location === 'train' ? `Coach ${paxPlayer.coachIdx + 1}` : `${paxPlayer.level.toUpperCase()}`) : CAMS[S.cam]);

  const nLbl = notchLabel();
  set('hNotch', S.notch > 0 ? `${nLbl} · ${S.motorDemand}%` : nLbl, S.emg ? 'bad' : S.notch > 0 ? 'ok' : S.notch < 0 ? 'warn' : '');
  set('hDir', dirTxt, S.reverser === 1 ? 'ok' : S.reverser === -1 ? 'warn' : '');
  const gTxt = Math.abs(S.gradePct) < .05 ? '0.0%' : `${S.gradePct > 0 ? '+' : ''}${S.gradePct.toFixed(1)}%`;
  set('hAccel', `${S.accel >= 0 ? '+' : ''}${S.accel.toFixed(1)} · ${gTxt}`, S.accel > .1 ? 'ok' : S.accel < -.1 ? 'warn' : '');
  set('hBar', `${S.brakeBar.toFixed(1)} bar · ${stopDist}m`, S.brakeBar < 2 ? 'bad' : S.brakeBar < 4.5 ? 'warn' : 'ok');

  set('hDoor', S.warn > 0 ? 'CLOSING' : S.door === 0 ? 'CLOSED · LOCKED' : S.door === 1 ? 'OPEN' : S.want === 'open' ? 'OPENING' : 'CLOSING', S.door === 0 ? 'ok' : 'warn');
  set('hTrain', `${S.systems ? 'SYS ON' : 'SYS OFF'} · ${S.parkBrk ? 'PARK' : 'FREE'}`, S.systems && !S.parkBrk ? 'ok' : 'warn');
  set('hBrake', S.emg ? 'EMERGENCY' : S.brk > .02 ? `${Math.round(S.brk * 100)}%` : 'RELEASED', S.emg ? 'bad' : S.brk > .02 ? 'warn' : 'ok');
  set('hSig', `${S.sigAspect} (${Math.round(S.sigDist)}m) · NXT:${S.nextSigAspect} · ${S.head ? '💡' : 'OFF'}`, S.sigAspect === 'RED' ? 'bad' : S.sigAspect === 'YELLOW' ? 'warn' : 'ok');
  set('hAtp', `${S.opMode.toUpperCase()} · ${S.blockId}${S.tsrLimit ? ' TSR' : ''}`, S.atpActive ? 'bad' : S.opMode === 'atp' ? 'ok' : 'warn');

  // Warning strip badges & optional Driver Assistance
  set('wSys', S.systems ? 'SYS ON' : 'SYS OFF', 'badge ' + (S.systems ? 'on-ok' : 'on-warn'));
  set('wPark', S.parkBrk ? 'PARK BRK' : 'PARK REL', 'badge ' + (S.parkBrk ? 'on-warn' : 'on-ok'));
  set('wDoor', S.door > 0 ? 'DOOR OPEN' : 'DOORS LOCKED', 'badge ' + (S.door > 0 ? 'on-warn' : ''));
  set('wOver', 'OVERSPEED', 'badge ' + (S.over ? 'on-bad' : ''));
  set('wEmg', 'EMG BRAKE', 'badge ' + (S.emg ? 'on-bad' : ''));
  set('wAtp', S.atpActive ? `ATP: ${S.atpReason}` : `ATP ${S.opMode.toUpperCase()}`, 'badge ' + (S.atpActive ? 'on-bad' : S.opMode === 'atp' ? 'on-ok' : 'on-warn'));
  set('wOcc', S.occupiedAhead ? 'BLK OCCUPIED' : `${S.blockId} CLEAR`, 'badge ' + (S.occupiedAhead ? 'on-bad' : ''));
  set('wLow', 'LOW SPEED', 'badge ' + (S.v > 0 && kmh < 15 ? 'on-info' : ''));
  set('wStop', 'STATION STOP', 'badge ' + (next && dist < 160 && dist > -6 ? 'on-ok' : ''));

  const align = here ? getAlignmentInfo(S.s, here) : { aligned: false, label: 'IN TRANSIT' };
  set('wAlign', align.label, 'badge ' + (here ? (align.aligned ? 'on-ok' : 'on-bad') : ''));

  const cPax = coachPassengersSummary();
  const cTxt = coachDoors.map((c, idx) => `C${idx + 1}:${c.state === 'OBSTRUCTED' ? 'FAULT' : c.state.slice(0, 3)}(${cPax[idx]})`).join(' ');
  set('wDoorC', cTxt, 'badge ' + (anyDoorObstructed() ? 'on-bad' : S.door > 0 ? 'on-warn' : 'on-ok'));

  const dwellTxt = S.door > 0 ? `DWELL ${S.dwell.toFixed(1)}s · +${S.paxBoarding}/-${S.paxExiting}` : 'DWELL --';
  set('wDwell', dwellTxt, 'badge ' + (S.door > 0 ? 'on-info' : ''));

  const depReady = isDepartureReady();
  set('wDep', depReady ? 'DEP READY' : (anyDoorObstructed() ? 'DOOR FAULT' : 'DEP HOLD'), 'badge ' + (depReady ? 'on-ok' : anyDoorObstructed() ? 'on-bad' : 'on-warn'));

  $('bAutoDoor')?.classList.toggle('active', S.autoDoors);
  $('bRetryDoor')?.classList.toggle('active', anyDoorObstructed());
  $('bMute')?.classList.toggle('active', settings.mute);
  $('bGhost')?.classList.toggle('active', ghost.visible && ghost.hasGhost);
  if (ghost.hasGhost && ghost.visible) {
    const sign = ghost.deltaSec >= 0 ? '+' : '';
    set('hAhead', `👻 ${sign}${ghost.deltaSec}s`);
  }
  $('bRec')?.classList.toggle('active', replay.recording);

  const cs = $('camSelect');
  if (cs && cs.value !== String(S.cam)) cs.value = String(S.cam);

  const rb = $('replayBar');
  if (rb) {
    rb.classList.toggle('hide', !replay.playing);
    if (replay.playing) {
      const pct = Math.round(getReplayProgress() * 100);
      if (!rb.dataset.init) {
        rb.dataset.init = '1';
        rb.innerHTML = `
          <span class="lbl" style="color:#ff6464">REPLAY</span>
          <button id="rpPlay">⏯</button>
          <input id="rpSeek" type="range" min="0" max="100" value="${pct}" style="width:160px">
          <button data-sp="0.5">0.5x</button>
          <button data-sp="1">1x</button>
          <button data-sp="2">2x</button>
          <button id="rpExit">✕ Exit</button>
        `;
        $('rpPlay').onclick = toggleReplayPause;
        $('rpSeek').oninput = e => seekReplay(+e.target.value / 100);
        rb.querySelectorAll('button[data-sp]').forEach(b => { b.onclick = () => setReplaySpeed(+b.dataset.sp); });
        $('rpExit').onclick = stopReplay;
      } else {
        const sk = $('rpSeek');
        if (sk && document.activeElement !== sk) sk.value = String(pct);
      }
    }
  }

  const dbg = $('audioDebug');
  if (dbg && !dbg.classList.contains('hide')) {
    const info = getAudioDebugInfo();
    dbg.innerHTML = `<div class="lbl">Audio &amp; Env Debug</div>
      <div>Engine: ${info.active ? 'ON' : 'IDLE'} · Mute: ${info.muted ? 'YES' : 'NO'} (${info.masterVol})</div>
      <div>Mode: ${info.mode} · Lang: ${info.lang}</div>
      <div>Weather: ${info.weather} · Time: ${info.time}</div>
      <div style="margin-top:4px;color:#86a0c8">${info.events.map(e => `<div>${e}</div>`).join('')}</div>`;
  }
  renderTimetableModal();
  const assistText = driverAssistHint ? driverAssistHint() : '';
  const wA = $('wAssist');
  if (wA) {
    wA.classList.toggle('hide', !assistText);
    if (assistText && wA.textContent !== assistText) wA.textContent = assistText;
  }

  $('bSysStart')?.classList.toggle('active', S.systems);
  $('bPark')?.classList.toggle('active', S.parkBrk);
  $('bHead')?.classList.toggle('active', S.head);
  $('bWiper')?.classList.toggle('active', S.wiper);
  $('bAssist')?.classList.toggle('active', settings.assist);

  const pct = LAST > 0 ? Math.round((S.idx / LAST) * 100) : 100;
  set('mTitle', `${STATIONS[0]?.en} → ${STATIONS[LAST]?.en}`);
  set('mProg', `${S.idx}/${LAST} stops · ${LAST - S.idx} left · ${pct}%`);

  const atStop = here && next && here.i === next.i;
  const steps = [
    'Activate systems (START)',
    'Release park (B) & FWD (G)',
    'Close the doors (Q)',
    'Apply traction (W)',
    'Coast / follow speed limit',
    'Brake to the mark (S)',
    'Open the doors (E)'
  ];
  const now = !S.systems ? 0 : (S.parkBrk || S.reverser === 0) ? 1 : S.door > 0 ? 2 : S.v === 0 && atStop ? 6 : next && dist < 170 ? 5 : S.v < 3 ? 3 : 4;
  const html = steps.map((t, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}">${i < now ? '✓' : i === now ? '▸' : '·'} ${t}</li>`).join('');
  if ($('mSteps').dataset.h !== html) {
    $('mSteps').innerHTML = html;
    $('mSteps').dataset.h = html;
  }

  // Render high-res 3D Cab TOD (Train Operator Display, 1024x384)
  const { g, c } = dashT.userData;
  g.fillStyle = '#050d1a';
  g.fillRect(0, 0, c.width, c.height);

  if (!S.systems) {
    g.fillStyle = '#1b2b44';
    g.fillRect(20, 20, c.width - 40, c.height - 40);
    g.fillStyle = '#6f8bb3';
    g.font = 'bold 42px system-ui';
    g.textAlign = 'center';
    g.fillText('SYSTEMS STANDBY', c.width / 2, c.height / 2 - 16);
    g.font = '24px system-ui';
    g.fillText('PRESS START TO ACTIVATE CAB', c.width / 2, c.height / 2 + 28);
    dashT.needsUpdate = true;
    return;
  }

  // Speedometer block (left)
  g.textAlign = 'center';
  g.fillStyle = S.over ? '#ff5d5d' : '#eaf2ff';
  g.font = 'bold 124px system-ui';
  g.fillText(kmh, 175, 165);
  g.font = '26px system-ui';
  g.fillStyle = '#8fb2e6';
  g.fillText(`km/h  ·  LIM ${lim}  ·  TGT ${tgt}`, 175, 212);

  // Speed bar
  g.fillStyle = '#102038';
  g.fillRect(40, 240, 270, 18);
  g.fillStyle = S.over ? '#ff4040' : '#2ea8ff';
  g.fillRect(40, 240, Math.min(270, (kmh / 80) * 270), 18);

  // Accel & Brake Bar (bottom left)
  g.textAlign = 'left';
  g.font = '22px ui-monospace,monospace';
  g.fillStyle = S.accel >= 0 ? '#5fd68a' : '#ffc94d';
  g.fillText(`ACC ${S.accel >= 0 ? '+' : ''}${S.accel.toFixed(1)} m/s²`, 40, 305);
  g.fillStyle = S.brakeBar < 2 ? '#ff5d5d' : '#8fb2e6';
  g.fillText(`BRK ${S.brakeBar.toFixed(1)} bar · STOP ${stopDist}m`, 40, 342);

  // Center Divider
  g.fillStyle = '#1a3154';
  g.fillRect(355, 24, 3, c.height - 48);

  // Center Telemetry: Station, Distance, Controller, Direction
  g.textAlign = 'center';
  g.fillStyle = '#7fb6ff';
  g.font = '20px system-ui';
  g.fillText(`CUR: ${here ? here.en : STATIONS[S.idx].en}`, 560, 56, 380);
  g.fillStyle = '#ffffff';
  g.font = 'bold 34px system-ui';
  g.fillText(next ? next.en : 'Terminus', 560, 108, 380);
  g.fillStyle = '#ffc94d';
  g.font = 'bold 36px ui-monospace,monospace';
  g.fillText(next ? `${Math.round(dist)} m` : '0 m', 560, 158);

  // Controller & Reverser chips on TOD
  g.fillStyle = '#0e1d34';
  g.fillRect(390, 190, 160, 74);
  g.fillRect(570, 190, 160, 74);
  g.fillStyle = '#86a0c8';
  g.font = '18px system-ui';
  g.fillText('CONTROLLER', 470, 215);
  g.fillText('DIRECTION', 650, 215);
  g.fillStyle = S.emg ? '#ff5d5d' : S.notch > 0 ? '#5fd68a' : S.notch < 0 ? '#ffc94d' : '#eaf2ff';
  g.font = 'bold 28px ui-monospace,monospace';
  g.fillText(notchLabel(), 470, 250);
  g.fillStyle = S.reverser === 1 ? '#5fd68a' : S.reverser === -1 ? '#ffc94d' : '#86a0c8';
  g.fillText(dirTxt, 650, 250);

  // Status pills bottom center
  g.fillStyle = S.door ? '#ffc02e' : '#2ee676';
  g.font = 'bold 24px system-ui';
  g.fillText(S.door ? 'DOORS OPEN' : 'DOORS LOCKED', 470, 325);
  g.fillStyle = S.parkBrk ? '#ff6464' : '#5fd68a';
  g.fillText(S.parkBrk ? 'PARK BRK' : 'PARK REL', 650, 325);

  // Right Panel: Signal Aspect & Auxiliary Status
  g.fillStyle = '#1a3154';
  g.fillRect(765, 24, 3, c.height - 48);

  g.fillStyle = sig === 'RED' ? '#ff4040' : sig === 'YELLOW' ? '#ffc02e' : '#2ee676';
  g.beginPath();
  g.arc(890, 82, 40, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 22px system-ui';
  g.fillText(`SIG: ${sig} (${Math.round(S.sigDist)}m)`, 890, 148);
  g.fillStyle = '#8fb2e6';
  g.font = '18px ui-monospace,monospace';
  g.fillText(`NXT: ${S.nextSigAspect} · ${S.blockId}`, 890, 178);
  g.fillStyle = S.atpActive ? '#ff5d5d' : '#5fd68a';
  g.fillText(`MODE: ${S.opMode.toUpperCase()} · ${S.atpActive ? 'ATP BRK' : 'OK'}`, 890, 208);
  g.fillStyle = S.head ? '#fff2b2' : '#5c7294';
  g.font = '18px system-ui';
  g.fillText(`HEAD: ${S.head ? 'ON' : 'OFF'} · WIPER: ${S.wiper ? 'ON' : 'OFF'}`, 890, 240);
  g.fillStyle = '#9fd0ff';
  g.font = '18px ui-monospace,monospace';
  g.fillText(`PAX ${S.pax}/${S.paxCapacity} (${density}%)`, 890, 282);
  g.fillText(`SIT ${S.paxSitting} · STD ${S.paxStanding} · AVAIL ${seatsAvail}`, 890, 310);
  if (S.emg || S.atpActive) {
    g.fillStyle = '#ff4040';
    g.font = 'bold 22px system-ui';
    g.fillText(S.emg ? 'EMG BRAKE' : 'ATP INTERVENE', 890, 350);
  }
  dashT.needsUpdate = true;
}
