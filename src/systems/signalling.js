import { CURVE, END, LAST, STATIONS, clamp, inTunnel, seg, stopAt } from '../config/route.js';
import { settings } from '../config/settings.js';
import { computeStoppingDistance } from './physics.js';

// Simplified educational signalling, block occupancy & multi-train traffic simulation
export let blocks = [];
export let aiTrains = [];

export const trafficCtrl = {
  paused: false,
  activeEvent: null, // { type, label, timer, targetId }
  eventCooldown: 25
};

function spawnAIForDensity() {
  const d = settings.trafficDensity || 'medium';
  const fwdCount = d === 'low' ? 1 : d === 'high' ? 3 : 2;
  const oppCount = d === 'low' ? 1 : d === 'high' ? 3 : 2;

  const list = [];
  const orig = STATIONS[0]?.en || 'Origin';
  const dest = STATIONS[LAST]?.en || 'Terminus';

  for (let k = 0; k < fwdCount; k++) {
    const stOffset = Math.min(LAST - 1, 2 + k * Math.max(2, Math.floor(LAST / (fwdCount + 1))));
    const sPos = Math.min(END - 160, stopAt(stOffset) + 40);
    list.push({
      id: `AM-${102 + k * 2}`,
      trainNo: `AM-${102 + k * 2}`,
      origin: orig,
      destination: dest,
      s: sPos,
      v: 12,
      accel: 0,
      doorOpen: 0,
      trackSide: -1, // same track as player (forward)
      dwell: 0,
      nextSt: Math.min(LAST, stOffset + 1),
      paxCount: 45 + ((k * 29) % 85),
      status: 'ON TIME',
      delayMin: 0,
      heldByEvent: false
    });
  }

  for (let k = 0; k < oppCount; k++) {
    const frac = (k + 1) / (oppCount + 1);
    const sPos = clamp(Math.round(END * frac), 140, END - 140);
    const stIdx = clamp(Math.floor((sPos - 60) / 520), 0, LAST);
    list.push({
      id: `AM-${201 + k * 2}`,
      trainNo: `AM-${201 + k * 2}`,
      origin: dest,
      destination: orig,
      s: sPos,
      v: 13,
      accel: 0,
      doorOpen: 0,
      trackSide: 1, // opposite track (reverse)
      dwell: 0,
      nextSt: stIdx,
      paxCount: 38 + ((k * 37) % 90),
      status: 'ON TIME',
      delayMin: 0,
      heldByEvent: false
    });
  }

  return list;
}

export function initSignalling() {
  blocks = [];
  for (let i = 0; i < LAST; i++) {
    const sStart = stopAt(i);
    const sMid = STATIONS[i].c + 240;
    const sEnd = stopAt(i + 1);
    const isTsr = i === 2 || i === 9;
    blocks.push({
      id: `B${String(i + 1).padStart(2, '0')}A`,
      s0: sStart,
      s1: sMid,
      occupiedBy: null,
      reservedBy: null,
      tsrLimit: isTsr ? 45 : null,
      stationIdx: i
    });
    blocks.push({
      id: `B${String(i + 1).padStart(2, '0')}B`,
      s0: sMid,
      s1: sEnd,
      occupiedBy: null,
      reservedBy: null,
      tsrLimit: null,
      stationIdx: i + 1
    });
  }

  aiTrains = spawnAIForDensity();
  trafficCtrl.activeEvent = null;
  updateBlockOccupancy(stopAt(0));
}

export function blockIndexAt(s) {
  for (let i = 0; i < blocks.length; i++) {
    if (s >= blocks[i].s0 && s < blocks[i].s1) return i;
  }
  return clamp(s < 0 ? 0 : blocks.length - 1, 0, Math.max(0, blocks.length - 1));
}

export function updateBlockOccupancy(playerS) {
  for (const b of blocks) {
    b.occupiedBy = null;
    b.reservedBy = null;
  }
  if (!blocks.length) return;

  const pIdx = blockIndexAt(playerS);
  if (blocks[pIdx]) blocks[pIdx].occupiedBy = 'AM-101';

  for (const ai of aiTrains) {
    if (ai.trackSide !== -1) continue;
    const idx = blockIndexAt(ai.s);
    if (blocks[idx] && !blocks[idx].occupiedBy) {
      blocks[idx].occupiedBy = ai.id;
    }
  }
}

export function getBlockSignalAspect(blockIdx, playerDoorOpen = false, closedFor = 9, currentIdx = 0) {
  if (!blocks.length) return 'GREEN';
  const cur = blocks[blockIdx];
  if (!cur) return 'GREEN';

  if (blockIdx === currentIdx * 2 && (playerDoorOpen || closedFor < 1.5)) {
    return 'RED';
  }

  const next1 = blocks[blockIdx + 1];
  const next2 = blocks[blockIdx + 2];

  if (next1 && next1.occupiedBy && next1.occupiedBy !== 'AM-101') return 'RED';
  if (next2 && next2.occupiedBy && next2.occupiedBy !== 'AM-101') return 'YELLOW';
  if (!next1) return 'YELLOW';
  return 'GREEN';
}

export function getNextSignalInfo(s, playerDoorOpen = false, closedFor = 9, currentIdx = 0) {
  if (!blocks.length) return { aspect: 'GREEN', nextAspect: 'GREEN', dist: 999, blockId: 'B01A', occupiedAhead: false, tsrLimit: null };
  const idx = blockIndexAt(s);
  const cur = blocks[idx];
  const aspect = getBlockSignalAspect(idx, playerDoorOpen, closedFor, currentIdx);
  const nextAspect = idx + 1 < blocks.length ? getBlockSignalAspect(idx + 1, false, 9, currentIdx) : 'RED';
  const dist = Math.max(0, cur.s1 - s);
  const nextBlk = blocks[idx + 1];
  const occupiedAhead = !!(nextBlk && nextBlk.occupiedBy && nextBlk.occupiedBy !== 'AM-101');
  return {
    aspect,
    nextAspect,
    dist,
    blockId: cur.id,
    occupiedAhead,
    tsrLimit: cur.tsrLimit
  };
}

export function triggerTrafficEvent(kind = 'signal-hold') {
  const fwd = aiTrains.find(a => a.trackSide === -1);
  if (!fwd) return;
  if (kind === 'signal-hold') {
    fwd.heldByEvent = true;
    fwd.status = 'HELD AT SIG';
    trafficCtrl.activeEvent = { type: kind, label: `${fwd.trainNo} held at signal (traffic spacing)`, timer: 14, targetId: fwd.id };
  } else if (kind === 'congestion') {
    trafficCtrl.activeEvent = { type: kind, label: 'Platform congestion: extended station dwell', timer: 16, targetId: fwd.id };
  }
}

export function clearTrafficEvent() {
  for (const ai of aiTrains) ai.heldByEvent = false;
  trafficCtrl.activeEvent = null;
}

export function stepAITrains(dt, playerS) {
  if (trafficCtrl.paused) return;

  // Optional simulated service events
  if (settings.trafficEvents) {
    if (trafficCtrl.activeEvent) {
      trafficCtrl.activeEvent.timer -= dt;
      if (trafficCtrl.activeEvent.timer <= 0) clearTrafficEvent();
    } else {
      trafficCtrl.eventCooldown -= dt;
      if (trafficCtrl.eventCooldown <= 0) {
        trafficCtrl.eventCooldown = 45;
        triggerTrafficEvent(Math.random() < 0.5 ? 'signal-hold' : 'congestion');
      }
    }
  } else if (trafficCtrl.activeEvent) {
    clearTrafficEvent();
  }

  for (const ai of aiTrains) {
    if (ai.trackSide === 1) {
      // Opposite track moves from END -> 60 with real station stops & door animations
      if (ai.dwell > 0) {
        ai.dwell -= dt;
        ai.v = 0;
        ai.accel = 0;
        ai.doorOpen = Math.min(1, ai.doorOpen + dt / 1.2);
        ai.status = 'AT PLATFORM';
        continue;
      }
      ai.doorOpen = Math.max(0, ai.doorOpen - dt / 1.2);
      const targetS = stopAt(ai.nextSt);
      const dist = ai.s - targetS;
      let targetV = 15;
      if (dist < 140) targetV = Math.max(2, dist / 10);
      const prevV = ai.v;
      ai.v = clamp(ai.v + (ai.v < targetV ? 0.7 : -1.0) * dt, 0, 17);
      ai.accel = dt > 0 ? (ai.v - prevV) / dt : 0;
      ai.s -= ai.v * dt;
      ai.status = ai.delayMin > 0 ? `DELAY +${ai.delayMin}m` : 'ON TIME';

      if (dist <= 3) {
        ai.v = 0;
        ai.dwell = 5;
        ai.paxCount = clamp(ai.paxCount + Math.round((Math.random() - 0.45) * 16), 20, 165);
        ai.nextSt = ai.nextSt > 0 ? ai.nextSt - 1 : LAST;
        if (ai.nextSt === LAST) ai.s = END - 80;
      }
      continue;
    }

    // Forward-track AI train obeying block occupancy, signals, TSRs, and station stops
    if (ai.dwell > 0) {
      ai.dwell -= dt;
      ai.v = 0;
      ai.accel = 0;
      ai.doorOpen = Math.min(1, ai.doorOpen + dt / 1.2);
      ai.status = 'AT PLATFORM';
      continue;
    }
    ai.doorOpen = Math.max(0, ai.doorOpen - dt / 1.2);
    if (ai.doorOpen > 0.1) continue; // Wait for doors to close before departing

    const idx = blockIndexAt(ai.s);
    const curBlk = blocks[idx];
    const nextBlk = blocks[idx + 1];
    const distToSig = curBlk ? curBlk.s1 - ai.s : 999;

    const blockedAhead = (nextBlk && nextBlk.occupiedBy && nextBlk.occupiedBy !== ai.id) || ai.heldByEvent;
    const distToNextSt = ai.nextSt <= LAST ? stopAt(ai.nextSt) - ai.s : 999;

    let targetV = curBlk?.tsrLimit ? curBlk.tsrLimit / 3.6 : 16;
    if (blockedAhead && distToSig < 185) targetV = 0;
    else if (distToNextSt < 155) targetV = Math.max(2, distToNextSt / 12);

    const prevV = ai.v;
    const accCmd = ai.v < targetV ? 0.78 : -1.1;
    ai.v = clamp(ai.v + accCmd * dt, 0, 18.5);
    if (blockedAhead && distToSig < 22) ai.v = 0;
    ai.accel = dt > 0 ? (ai.v - prevV) / dt : 0;

    if (blockedAhead && ai.v < 0.2) {
      ai.status = 'HELD AT SIG';
      ai.delayMin = Math.min(8, ai.delayMin + (Math.random() < 0.01 ? 1 : 0));
    } else {
      ai.status = ai.delayMin > 0 ? `DELAY +${ai.delayMin}m` : 'ON TIME';
    }

    ai.s += ai.v * dt;

    if (ai.nextSt <= LAST && Math.abs(ai.s - stopAt(ai.nextSt)) < 3.5 && ai.v < 3.5) {
      ai.v = 0;
      ai.dwell = trafficCtrl.activeEvent?.type === 'congestion' ? 9 : 5;
      ai.paxCount = clamp(ai.paxCount + Math.round((Math.random() - 0.45) * 20), 20, 170);
      ai.nextSt++;
    }

    // Turn around cleanly when reaching terminus (only if far from player to avoid visual pop)
    if (ai.s >= END - 95) {
      ai.trackSide = 1;
      ai.nextSt = LAST - 1;
      ai.origin = STATIONS[LAST]?.en || 'Terminus';
      ai.destination = STATIONS[0]?.en || 'Origin';
    }
  }
  updateBlockOccupancy(playerS);
}

export function getNextTrainForStation(stIdx, playerS, playerV = 0, playerIdx = 0) {
  const targetS = stopAt(stIdx);
  let best = null;

  // Consider player train if approaching this station
  if (stIdx >= playerIdx && playerS <= targetS + 10) {
    const dist = Math.max(0, targetS - playerS);
    const etaMin = Math.max(1, Math.ceil(dist / Math.max(4, playerV || 10) / 60));
    best = {
      trainNo: 'AM-101 (YOU)',
      destination: STATIONS[LAST]?.en || 'Terminus',
      etaMin,
      dist,
      status: dist < 240 ? 'ARRIVING' : 'ON TIME'
    };
  }

  for (const ai of aiTrains) {
    if (ai.trackSide !== -1) continue;
    if (ai.s <= targetS + 10) {
      const dist = Math.max(0, targetS - ai.s);
      if (!best || dist < best.dist) {
        best = {
          trainNo: ai.trainNo,
          destination: ai.destination,
          etaMin: Math.max(1, Math.ceil(dist / 650)),
          dist,
          status: ai.status
        };
      }
    }
  }

  return best || {
    trainNo: 'AM-108',
    destination: STATIONS[LAST]?.en || 'Terminus',
    etaMin: 8,
    dist: 4000,
    status: 'SCHEDULED'
  };
}

export function getTimetableRows(playerState) {
  const rows = [{
    trainNo: 'AM-101 (YOU)',
    route: `${STATIONS[0]?.en || ''} → ${STATIONS[LAST]?.en || ''}`,
    station: STATIONS[playerState.idx]?.en || '',
    speedKmh: Math.round(playerState.v * 3.6),
    pax: playerState.pax,
    status: playerState.door > 0 ? 'AT PLATFORM' : playerState.atpActive ? 'ATP HOLD' : 'ON TIME',
    s: playerState.s,
    dir: 1
  }];

  for (const ai of aiTrains) {
    const stI = clamp(Math.round((ai.s - 60) / 520), 0, LAST);
    rows.push({
      trainNo: ai.trainNo,
      route: `${ai.origin} → ${ai.destination}`,
      station: STATIONS[stI]?.en || '',
      speedKmh: Math.round(ai.v * 3.6),
      pax: ai.paxCount,
      status: ai.status,
      s: ai.s,
      dir: ai.trackSide === -1 ? 1 : -1
    });
  }
  return rows;
}

export function computePermittedSpeed(s, idx, sigInfo) {
  const next = STATIONS[idx + 1];
  const dist = next ? stopAt(next.i) - s : 999;
  let lim = inTunnel(s) ? 60 : CURVE[seg(s)] ? 65 : 80;
  if (s - stopAt(idx) < 60) lim = 40;
  if (dist < 170) lim = Math.min(lim, 40);
  if (dist < 30) lim = Math.min(lim, 25);
  if (sigInfo?.tsrLimit) lim = Math.min(lim, sigInfo.tsrLimit);
  if (sigInfo?.aspect === 'YELLOW') lim = Math.min(lim, 40);
  return lim;
}

export function evaluateATP({ s, v, massKg, gradeRad, sigInfo, permittedKmh, opMode }) {
  const kmh = v * 3.6;
  const safeStop = computeStoppingDistance(v, massKg, gradeRad, 0.75);

  if (opMode === 'manual') {
    return {
      intervene: false,
      reason: '',
      atpBrake: 0,
      warning: kmh > permittedKmh + 2 ? 'OVERSPEED' : sigInfo.aspect === 'RED' && sigInfo.dist < 150 ? 'RED AHEAD' : ''
    };
  }

  if (sigInfo.aspect === 'RED' && sigInfo.dist < safeStop + 14 && v > 1.5 && opMode === 'atp') {
    return {
      intervene: true,
      reason: sigInfo.occupiedAhead ? 'Block occupied ahead' : 'Unsafe approach to RED signal',
      atpBrake: 1.0,
      warning: 'ATP: RED SIGNAL'
    };
  }

  if (kmh > permittedKmh + (opMode === 'atp' ? 8 : 14)) {
    return {
      intervene: true,
      reason: `Overspeed (${Math.round(kmh)}/${permittedKmh} km/h)`,
      atpBrake: 0.95,
      warning: 'ATP: OVERSPEED'
    };
  }

  return {
    intervene: false,
    reason: '',
    atpBrake: 0,
    warning: kmh > permittedKmh + 2 ? 'OVERSPEED' : sigInfo.aspect === 'RED' && sigInfo.dist < 180 ? 'RED SIGNAL AHEAD' : ''
  };
}
