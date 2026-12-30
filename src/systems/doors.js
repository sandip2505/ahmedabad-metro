import { STATIONS, stopAt } from '../config/route.js';
import { DIFFICULTIES, career } from './career.js';
import { S } from './state.js';

export const getStopToleranceM = () => (DIFFICULTIES[career.difficulty] || DIFFICULTIES.normal).stopTolM;

export const coachDoors = [0, 1, 2].map(i => ({
  coach: i,
  openAmt: 0,
  state: 'CLOSED', // 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING' | 'OBSTRUCTED'
  obstructed: false
}));

export function resetDoors(open = false) {
  for (const c of coachDoors) {
    c.openAmt = open ? 1 : 0;
    c.state = open ? 'OPEN' : 'CLOSED';
    c.obstructed = false;
  }
  S.door = open ? 1 : 0;
  S.want = open ? 'open' : 'closed';
  S.warn = 0;
  S.doorFaultCoach = -1;
}

export function getPlatformSideLabel(st) {
  if (!st) return 'LEFT';
  return st.ug ? 'RIGHT' : 'LEFT';
}

export function getAlignmentInfo(s, st) {
  if (!st) return { aligned: false, offsetM: 999, label: 'NO PLATFORM' };
  const offsetM = s - stopAt(st.i);
  const absErr = Math.abs(offsetM);
  if (absErr <= getStopToleranceM()) {
    return {
      aligned: true,
      offsetM,
      label: `ALIGNED (${offsetM >= 0 ? '+' : ''}${offsetM.toFixed(1)} m)`
    };
  }
  return {
    aligned: false,
    offsetM,
    label: offsetM < 0 ? `SHORT (${offsetM.toFixed(1)} m)` : `OVERSHOT (+${offsetM.toFixed(1)} m)`
  };
}

export function anyDoorObstructed() {
  return coachDoors.some(c => c.obstructed);
}

export function allDoorsClosed() {
  return coachDoors.every(c => c.openAmt === 0 && !c.obstructed);
}

export function stepCoachDoors(dt, transferringCount = 0) {
  if (S.warn > 0) S.warn = Math.max(0, S.warn - dt);

  let maxOpen = 0;
  for (const c of coachDoors) {
    if (c.obstructed) {
      // Obstructed door stays open / reopens slightly
      c.openAmt = Math.min(1, c.openAmt + dt / 1.0);
      c.state = 'OBSTRUCTED';
    } else if (S.warn === 0) {
      const target = S.want === 'open' ? 1 : 0;
      const dir = target > c.openAmt ? 1 : target < c.openAmt ? -1 : 0;
      if (dir !== 0) {
        c.openAmt = Math.max(0, Math.min(1, c.openAmt + dir * dt / 1.4));
        c.state = dir > 0 ? 'OPENING' : 'CLOSING';
      } else {
        c.state = c.openAmt >= 0.99 ? 'OPEN' : 'CLOSED';
      }
    } else {
      c.state = S.want === 'closed' ? 'CLOSING' : 'OPENING';
    }
    if (c.openAmt > maxOpen) maxOpen = c.openAmt;
  }

  S.door = maxOpen;
  if (allDoorsClosed()) S.closedFor += dt;
  else S.closedFor = 0;

  // Auto-extend dwell if passengers are still crossing doorways
  if (S.dwell > 0) {
    S.dwell = Math.max(0, S.dwell - dt);
  }
  if (S.door > 0.5 && transferringCount > 0 && S.dwell < 1.5) {
    S.dwell = 1.5;
  }
}

export function isDepartureReady() {
  return allDoorsClosed() && !anyDoorObstructed() && S.closedFor >= 1.2 && S.sigAspect !== 'RED' && S.systems && !S.parkBrk;
}

export function coachPassengersSummary() {
  const c0 = Math.round(S.pax * 0.34);
  const c1 = Math.round(S.pax * 0.36);
  const c2 = Math.max(0, S.pax - c0 - c1);
  return [c0, c1, c2];
}
