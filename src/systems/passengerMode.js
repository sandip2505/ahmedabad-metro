import { LAST, STATIONS, clamp, frame, halfGap, stopAt, world } from '../config/route.js';
import { playAlarm, playButton, playStartup, tone } from './audio.js';
import { S, keys, say } from './state.js';

export const paxPlayer = {
  active: false,
  location: 'station', // 'station' | 'train'
  stIdx: 0,
  level: 'concourse',  // 'street' | 'concourse' | 'platform'
  x: -5.5,
  y: -4.97,
  z: 16,
  vy: 0,
  grounded: true,
  yaw: Math.PI,
  pitch: 0,
  seated: false,
  seatIdx: -1,
  coachIdx: 1,
  gatePassed: false,
  wallet: 200,
  prompt: '',
  actionId: '',
  stepTimer: 0
};

// Train seats available for passenger sitting (relative to Coach 2 center at S.s - 30.4)
const TRAIN_SEATS = [];
for (const cz of [-20.4, 0, 20.4]) {
  for (const bz of [-4.6, 0, 4.6]) {
    for (const side of [-1, 1]) {
      TRAIN_SEATS.push({ x: side * 0.96, z: cz + bz, side });
    }
  }
}

function groundYForStation(st, level) {
  if (st.ug) {
    return level === 'street' ? 9.2 : 1.11;
  }
  if (level === 'street') return -9.75;
  if (level === 'concourse') return -4.97;
  return 1.11;
}

export function enterPassengerMode(stIdx = 0, level = 'concourse') {
  const st = STATIONS[stIdx] || STATIONS[0];
  paxPlayer.active = true;
  paxPlayer.location = 'station';
  paxPlayer.stIdx = st.i;
  paxPlayer.level = level;
  paxPlayer.seated = false;
  paxPlayer.seatIdx = -1;
  paxPlayer.gatePassed = !!S.ticket;
  paxPlayer.vy = 0;
  paxPlayer.grounded = true;
  paxPlayer.yaw = 0;
  paxPlayer.pitch = 0;

  if (level === 'concourse') {
    paxPlayer.x = st.ug ? 0 : -5.0;
    paxPlayer.z = st.ug ? 25 : 15;
  } else if (level === 'street') {
    paxPlayer.x = st.ug ? 0 : -13.4;
    paxPlayer.z = st.ug ? 40 : -24;
  } else {
    paxPlayer.x = st.ug ? -2.2 : -5.8;
    paxPlayer.z = 10;
  }
  paxPlayer.y = groundYForStation(st, level);
}

export function boardTrainAtStation() {
  if (S.door < 0.65 || S.v > 0.25) {
    playAlarm();
    say('Cannot board: wait for train to stop and doors to open', 2.5, 'bad');
    return;
  }
  playButton();
  paxPlayer.location = 'train';
  paxPlayer.seated = false;
  paxPlayer.seatIdx = -1;
  paxPlayer.x = 0;
  paxPlayer.y = 1.15;
  paxPlayer.z = 0;
  paxPlayer.vy = 0;
  paxPlayer.grounded = true;
  paxPlayer.coachIdx = 1;
  say('Boarded Coach 2! Walk through coaches or press E near a seat to sit.', 4, 'ok');
}

export function exitTrainToPlatform() {
  if (S.door < 0.65 || S.v > 0.25) {
    playAlarm();
    say('Cannot exit while train is moving or doors are closed', 2.5, 'bad');
    return;
  }
  const st = STATIONS[S.idx] || STATIONS[0];
  playButton();
  paxPlayer.location = 'station';
  paxPlayer.stIdx = S.idx;
  paxPlayer.level = 'platform';
  paxPlayer.seated = false;
  paxPlayer.seatIdx = -1;
  paxPlayer.x = st.ug ? -2.6 : -5.2;
  paxPlayer.y = groundYForStation(st, 'platform');
  paxPlayer.z = clamp(paxPlayer.z, -24, 24);
  say(`Exited at ${st.en}. Walk to the stairs/exit to complete your trip.`, 4, 'ok');
}

export function updatePassengerPlayer(dt, { onOpenTicket, onOpenMap, onCompleteJourney }) {
  if (!paxPlayer.active || S.mode === 'menu' || S.paused) return;

  const st = STATIONS[paxPlayer.stIdx] || STATIONS[0];
  const sprint = keys.shift ? 1.65 : 1.0;
  const speed = 4.2 * sprint * dt;
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

  if (!paxPlayer.seated && (fwd !== 0 || strafe !== 0)) {
    const sin = Math.sin(paxPlayer.yaw);
    const cos = Math.cos(paxPlayer.yaw);
    const dx = (-sin * fwd + cos * strafe) * speed;
    const dz = (-cos * fwd - sin * strafe) * speed;

    if (paxPlayer.location === 'station') {
      let nx = paxPlayer.x + dx;
      let nz = paxPlayer.z + dz;

      // AFC gate barrier on concourse if ticket not scanned
      if (paxPlayer.level === 'concourse' && !paxPlayer.gatePassed) {
        if (!st.ug && nz < 8.5 && paxPlayer.z >= 8.5) nz = 8.5;
        if (st.ug && nz < 22.5 && paxPlayer.z >= 22.5) nz = 22.5;
      }

      // Platform safety edge: prevent falling onto tracks
      if (paxPlayer.level === 'platform') {
        if (st.ug) {
          nx = clamp(nx, -3.5, 3.5);
        } else {
          nx = clamp(nx, -8.3, -4.15);
        }
        nz = clamp(nz, -35, 35);
      } else if (paxPlayer.level === 'concourse') {
        nx = clamp(nx, st.ug ? -7.2 : -10.2, st.ug ? 7.2 : 10.2);
        nz = clamp(nz, -29, 29);
      } else {
        nx = clamp(nx, -16, 16);
        nz = clamp(nz, -34, 44);
      }
      paxPlayer.x = nx;
      paxPlayer.z = nz;
    } else {
      // Inside 3-coach train (Coach 1: -28..-10, Coach 2: -10..+10, Coach 3: +10..+28)
      const nx = clamp(paxPlayer.x + dx, -0.78, 0.78);
      const nz = clamp(paxPlayer.z + dz, -27.5, 27.5);
      paxPlayer.x = nx;
      paxPlayer.z = nz;
      paxPlayer.coachIdx = nz < -10 ? 0 : nz > 10 ? 2 : 1;
    }

    // Footstep audio tick
    paxPlayer.stepTimer += dt * (keys.shift ? 2.8 : 1.9);
    if (paxPlayer.stepTimer >= 1 && paxPlayer.grounded) {
      paxPlayer.stepTimer = 0;
      tone(140 + Math.random() * 30, 0.035, 0.03, 0, 'triangle');
    }
  }

  // Gravity & jump
  const floorY = paxPlayer.location === 'train' ? 1.15 : groundYForStation(st, paxPlayer.level);
  if (!paxPlayer.seated) {
    if (keys[' '] && paxPlayer.grounded) {
      paxPlayer.vy = 5.4;
      paxPlayer.grounded = false;
    }
    paxPlayer.vy -= 18 * dt;
    paxPlayer.y += paxPlayer.vy * dt;
    if (paxPlayer.y <= floorY) {
      paxPlayer.y = floorY;
      paxPlayer.vy = 0;
      paxPlayer.grounded = true;
    }
  }

  // Contextual interaction detection
  paxPlayer.prompt = '';
  paxPlayer.actionId = '';

  if (paxPlayer.location === 'station') {
    const x = paxPlayer.x;
    const z = paxPlayer.z;

    if (paxPlayer.level === 'concourse') {
      // Near ticket counter / TVM
      if (Math.abs(z - (st.ug ? 27 : 20)) < 4.5 && Math.abs(x - (st.ug ? 0 : -5.5)) < 4.5) {
        paxPlayer.prompt = '[E] Buy Ticket / Smart Card (TVM)';
        paxPlayer.actionId = 'buyTicket';
      } else if (Math.abs(z - (st.ug ? 22 : 8)) < 2.8) {
        if (!S.ticket) {
          paxPlayer.prompt = 'Ticket Required — Visit Ticket Counter / TVM behind you';
          paxPlayer.actionId = 'needTicket';
        } else if (!paxPlayer.gatePassed) {
          paxPlayer.prompt = '[E] Scan QR Ticket at AFC Gate';
          paxPlayer.actionId = 'scanGate';
        } else {
          paxPlayer.prompt = '[E] Take Escalator / Stairs to Platform';
          paxPlayer.actionId = 'toPlatform';
        }
      } else if (paxPlayer.gatePassed && z < (st.ug ? 21 : 6)) {
        paxPlayer.prompt = '[E] Proceed to Platform';
        paxPlayer.actionId = 'toPlatform';
      }
    } else if (paxPlayer.level === 'street') {
      paxPlayer.prompt = '[E] Enter Station Concourse';
      paxPlayer.actionId = 'toConcourse';
    } else if (paxPlayer.level === 'platform') {
      const trainHere = Math.abs(S.s - stopAt(paxPlayer.stIdx)) <= 8 && S.v < 0.25 && S.door > 0.65;
      if (trainHere && (st.ug ? x < -2.2 : x > -4.95)) {
        paxPlayer.prompt = '[E] Board Metro Train';
        paxPlayer.actionId = 'board';
      } else if (Math.abs(z - 12) < 4.0) {
        if (paxPlayer.stIdx === LAST) {
          paxPlayer.prompt = '[E] Exit Station & Complete Journey';
          paxPlayer.actionId = 'finishJourney';
        } else {
          paxPlayer.prompt = '[E] Take Stairs / Escalator to Concourse';
          paxPlayer.actionId = 'toConcourse';
        }
      }
    }
  } else {
    // Inside train
    if (paxPlayer.seated) {
      paxPlayer.prompt = '[E] Stand Up';
      paxPlayer.actionId = 'stand';
    } else {
      const canExit = S.door > 0.65 && S.v < 0.25;
      if (canExit && Math.abs(paxPlayer.x) > 0.45) {
        paxPlayer.prompt = `[E] Exit to ${STATIONS[S.idx]?.en || 'Platform'}`;
        paxPlayer.actionId = 'exitTrain';
      } else {
        // Check nearest seat
        let bestIdx = -1;
        let bestD = 1.35;
        for (let i = 0; i < TRAIN_SEATS.length; i++) {
          const d = Math.hypot(paxPlayer.x - TRAIN_SEATS[i].x, paxPlayer.z - TRAIN_SEATS[i].z);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) {
          paxPlayer.prompt = '[E] Sit on Seat';
          paxPlayer.actionId = 'sit:' + bestIdx;
        }
      }
    }
  }

  // Store callbacks for interactPassenger
  paxPlayer._cbs = { onOpenTicket, onOpenMap, onCompleteJourney };
}

export function interactPassenger() {
  if (!paxPlayer.active || !paxPlayer.actionId) return;
  const st = STATIONS[paxPlayer.stIdx] || STATIONS[0];
  const act = paxPlayer.actionId;

  if (act === 'buyTicket') {
    playButton();
    paxPlayer._cbs?.onOpenTicket?.(st.id);
  } else if (act === 'needTicket') {
    playAlarm();
    say('Purchase a ticket at the TVM / Counter first!', 2.5, 'warn');
  } else if (act === 'scanGate') {
    playStartup();
    paxPlayer.gatePassed = true;
    say('AFC Gate Open — Welcome to Ahmedabad Metro!', 3, 'ok');
  } else if (act === 'toPlatform') {
    playButton();
    enterPassengerMode(paxPlayer.stIdx, 'platform');
    say(`Platform 1 (${st.en}) — Wait behind the yellow line`, 3.5);
  } else if (act === 'toConcourse') {
    playButton();
    enterPassengerMode(paxPlayer.stIdx, 'concourse');
  } else if (act === 'board') {
    boardTrainAtStation();
  } else if (act === 'exitTrain') {
    exitTrainToPlatform();
  } else if (act.startsWith('sit:')) {
    const idx = +act.split(':')[1];
    const seat = TRAIN_SEATS[idx];
    if (seat) {
      playButton();
      paxPlayer.seated = true;
      paxPlayer.seatIdx = idx;
      paxPlayer.x = seat.x;
      paxPlayer.z = seat.z;
      paxPlayer.yaw = seat.side > 0 ? Math.PI / 2 : -Math.PI / 2;
      say('Seated. Enjoy your metro journey!', 2.5, 'ok');
    }
  } else if (act === 'stand') {
    playButton();
    paxPlayer.seated = false;
    paxPlayer.seatIdx = -1;
    paxPlayer.x = 0;
  } else if (act === 'finishJourney') {
    playStartup();
    paxPlayer.wallet += 25;
    paxPlayer._cbs?.onCompleteJourney?.();
  }
}

export function passengerCameraPose(targetOut) {
  const eyeH = paxPlayer.seated ? 1.15 : 1.65;
  if (paxPlayer.location === 'station') {
    const st = STATIONS[paxPlayer.stIdx] || STATIONS[0];
    const f = frame(st.c);
    const p = world(st.c, paxPlayer.x, paxPlayer.y + eyeH, paxPlayer.z);
    const yaw = paxPlayer.yaw + f.yaw;
    targetOut.set(
      p.x - Math.sin(yaw) * Math.cos(paxPlayer.pitch) * 10,
      p.y + Math.sin(paxPlayer.pitch) * 10,
      p.z - Math.cos(yaw) * Math.cos(paxPlayer.pitch) * 10
    );
    return { p, fov: 72 };
  }

  // Inside moving train (Coach 2 center is S.s - 30.4)
  const trainMidS = S.s - 30.4;
  const f = frame(trainMidS);
  const trackX = -halfGap(trainMidS);
  const p = world(trainMidS, trackX + paxPlayer.x, paxPlayer.y + eyeH, paxPlayer.z);
  const yaw = paxPlayer.yaw + f.yaw;
  targetOut.set(
    p.x - Math.sin(yaw) * Math.cos(paxPlayer.pitch) * 10,
    p.y + Math.sin(paxPlayer.pitch) * 10,
    p.z - Math.cos(yaw) * Math.cos(paxPlayer.pitch) * 10
  );
  return { p, fov: 74 };
}
