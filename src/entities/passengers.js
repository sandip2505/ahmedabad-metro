import { scene } from '../engine/renderer.js';
import { LAST, STATIONS, frame, stopAt, world } from '../config/route.js';
import { settings } from '../config/settings.js';
import { rnd } from '../engine/materials.js';
import { ARCHETYPES, person, setPersonPose } from './person.js';
import { DOOR_Z, syncInteriorPassengers } from './train.js';
import { S } from '../systems/state.js';

const POOL_SIZE = 64;

export const pool = Array.from({ length: POOL_SIZE }, (_, idx) => {
  const type = idx % 11 === 10 ? 'child' : ARCHETYPES[idx % 6];
  const p = person(type);
  p.visible = false;
  scene.add(p);
  return {
    g: p,
    type,
    path: [],
    t: rnd() * 6,
    delay: 0,
    v: p.userData.baseSpeed || 1.25,
    role: 'idle',
    pose: 'wait',
    originIdx: 0,
    destIdx: 1,
    local: { x: 0, z: 0 },
    yaw: 0
  };
});

export const platformSide = st => st.ug ? 1 : -1;

let paxStation = -1;
let onboardDests = [];

export function resetPaxStation() {
  paxStation = -1;
  pool.forEach(p => {
    p.g.visible = false;
    p.path = [];
    p.role = 'hidden';
  });
}

export function initOnboardPassengers(initialCount = 36) {
  onboardDests = [];
  for (let i = 0; i < initialCount; i++) {
    const dest = LAST > 0 ? 1 + (rnd() * LAST | 0) : 0;
    onboardDests.push(Math.min(LAST, dest));
  }
  syncOccupancyStats();
}

export function syncOccupancyStats() {
  const total = onboardDests.length;
  const sitting = Math.min(S.paxSeats, total);
  const standing = Math.max(0, total - sitting);
  S.pax = total;
  S.paxSitting = sitting;
  S.paxStanding = standing;
  syncInteriorPassengers(sitting, standing, S.paxSeats, S.paxCapacity - S.paxSeats);
}

function crowdTargetForStation(st) {
  const mult = settings.crowd === 'low' ? 0.45 : settings.crowd === 'high' ? 1.45 : settings.crowd === 'rush' ? 1.9 : 1.0;
  const hubBonus = (st.interchange || st.ug || st.terminal) ? 1.25 : 1.0;
  return Math.min(48, Math.max(6, Math.round(22 * mult * hubBonus)));
}

export function placeCrowd(i) {
  if (paxStation === i) return;
  paxStation = i;
  const st = STATIONS[i];
  if (!st) return;

  const waitCount = i === LAST ? 6 : crowdTargetForStation(st);
  const benchZs = st.ug ? [-23, -11, 6] : [-22, -9, 6, 21];
  const benchX = st.ug ? .55 : -7.05;

  pool.forEach((p, k) => {
    p.path = [];
    p.delay = 0;
    p.originIdx = i;
    p.destIdx = i < LAST ? i + 1 + (rnd() * (LAST - i) | 0) : LAST;

    if (k >= waitCount) {
      p.role = 'hidden';
      p.g.visible = false;
      return;
    }

    p.g.visible = true;
    const isBench = k < benchZs.length && !p.type.includes('child');
    if (isBench) {
      p.role = 'bench';
      p.pose = 'sit';
      p.local = { x: benchX, z: benchZs[k] + (rnd() - .5) * .6 };
      p.yaw = (st.ug ? -Math.PI / 2 : Math.PI / 2) + frame(st.c).yaw;
      setPersonPose(p.g, 'sit');
    } else if (k % 5 === 0) {
      p.role = 'wander';
      p.pose = 'walk';
      // Enter from escalator/staircase area and walk onto platform
      const x = st.ug ? -1.1 - rnd() * 1.4 : -6.8;
      const z = 12 + (rnd() - .5) * 4;
      p.local = { x, z };
      p.path = [{ x: st.ug ? -2.1 : -5.4, z: clampZ(-18 + rnd() * 36) }];
    } else {
      p.role = 'wait';
      p.pose = 'wait';
      const x = st.ug ? -2.0 - rnd() * 1.2 : -4.8 - rnd() * 2.1;
      const z = -28 + rnd() * 56;
      p.local = { x, z };
      p.yaw = (st.ug ? -Math.PI / 2 : Math.PI / 2) + (rnd() - .5) * .5 + frame(st.c).yaw;
      setPersonPose(p.g, 'wait', p.t);
    }

    p.g.position.copy(world(st.c, p.local.x, p.role === 'bench' ? 1.25 : 1.11, p.local.z));
    p.g.rotation.y = p.yaw;
  });
}

const clampZ = z => Math.max(-32, Math.min(32, z));

export function notifyTrainApproaching(i) {
  const st = STATIONS[i];
  if (!st) return;
  const lineX = st.ug ? -2.9 : -4.65; // behind yellow safety line
  const doorZ = getDoorZs(i);
  const nearest = z => doorZ.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a);

  for (const p of pool) {
    if (p.role === 'bench' || p.role === 'wander' || p.role === 'wait') {
      p.role = 'queue';
      p.pose = 'walk';
      const targetZ = nearest(p.local.z) + (rnd() - .5) * .9;
      p.path = [{ x: lineX + (rnd() - .5) * .45, z: targetZ }];
    }
  }
}

function getDoorZs(i) {
  const st = STATIONS[i];
  const doorZ = [];
  for (let k = 0; k < 3; k++) {
    for (const z of DOOR_Z) doorZ.push((stopAt(i) - st.c) * -1 + 10 + k * 20.4 + z);
  }
  return doorZ;
}

export function exchange(i) {
  const st = STATIONS[i];
  const edge = st.ug ? -3.7 : -3.9;
  const doorX = st.ug ? -4.3 : -3.3;
  const away = st.ug ? -.9 : -7.4;
  const doorZ = getDoorZs(i);
  const nearest = z => doorZ.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a);

  // Count passengers whose destination is this station (or all if terminus)
  const remaining = [];
  let exitingCount = 0;
  for (const dest of onboardDests) {
    if (i === LAST || dest === i) exitingCount++;
    else remaining.push(dest);
  }
  if (i === 0) exitingCount = 0;

  const visExit = Math.min(20, Math.max(exitingCount > 0 ? 3 : 0, Math.round(exitingCount / 2)));
  const availCap = Math.max(0, S.paxCapacity - remaining.length);
  const waitingPool = pool.filter(p => p.role === 'wait' || p.role === 'queue' || p.role === 'bench' || p.role === 'wander');
  const maxBoardVis = i === LAST ? 0 : Math.min(waitingPool.length, Math.floor(availCap / 2));

  let a = 0;
  let b = 0;
  const newlyBoardedDests = [];

  for (const p of pool) {
    if (p.role === 'hidden' && a < visExit) {
      a++;
      const z = doorZ[rnd() * 12 | 0];
      p.role = 'alight';
      p.pose = 'walk';
      p.local = { x: doorX, z };
      p.delay = rnd() * 1.4;
      // Exit through platform toward exit staircase/escalator
      p.path = [{ x: edge - (st.ug ? -.8 : .9), z }, { x: away, z: 12 + (rnd() - .5) * 3 }];
      p.g.visible = false;
    } else if ((p.role === 'wait' || p.role === 'queue' || p.role === 'bench' || p.role === 'wander') && b < maxBoardVis) {
      b++;
      const z = nearest(p.local.z);
      p.role = 'board';
      p.pose = 'walk';
      p.delay = 1.6 + rnd() * 2.2;
      p.path = [{ x: edge - (st.ug ? -.4 : .6), z }, { x: doorX, z }];
      newlyBoardedDests.push(p.destIdx);
    }
  }

  // Scale up to realistic passenger count per visible avatar
  const boardPerVis = settings.crowd === 'rush' ? 3 : settings.crowd === 'high' ? 2.5 : 2;
  const actualBoard = Math.min(availCap, Math.round(b * boardPerVis));
  for (let k = 0; k < actualBoard; k++) {
    const dest = newlyBoardedDests[k % Math.max(1, newlyBoardedDests.length)] || (i < LAST ? i + 1 : LAST);
    remaining.push(dest);
  }

  onboardDests = remaining;
  S.paxExiting = exitingCount;
  S.paxBoarding = actualBoard;
  syncOccupancyStats();

  return { off: exitingCount, on: actualBoard };
}

export function activeTransferCount() {
  let c = 0;
  for (const p of pool) {
    if (p.role === 'board' || p.role === 'alight') c++;
  }
  return c;
}

export function movePeople(dt) {
  if (paxStation < 0) return;
  const st = STATIONS[paxStation];
  if (!st) return;
  const f = frame(st.c);
  const lineX = st.ug ? -2.9 : -4.65;

  // Abort boarding if doors start closing
  if (S.want === 'closed') {
    for (const p of pool) {
      if (p.role === 'board') {
        p.role = 'wait';
        p.path = [{ x: lineX, z: p.local.z }];
      }
    }
  }

  for (let idx = 0; idx < pool.length; idx++) {
    const p = pool[idx];
    if (p.role === 'hidden') continue;

    if (!p.path.length) {
      p.t += dt * 2;
      if (p.role === 'bench') setPersonPose(p.g, 'sit');
      else setPersonPose(p.g, 'wait', p.t);
      continue;
    }

    if (p.delay > 0) {
      p.delay -= dt;
      continue;
    }

    // Wait for doors to be open before entering doorway
    if ((p.role === 'board' || p.role === 'alight') && S.door < 0.65) continue;

    p.g.visible = true;
    const t = p.path[0];
    let dx = t.x - p.local.x;
    let dz = t.z - p.local.z;
    const d = Math.hypot(dx, dz);

    // Lightweight pairwise collision avoidance
    for (let j = 0; j < pool.length; j++) {
      if (j === idx) continue;
      const q = pool[j];
      if (!q.g.visible || q.role === 'hidden') continue;
      const ox = p.local.x - q.local.x;
      const oz = p.local.z - q.local.z;
      const distSq = ox * ox + oz * oz;
      if (distSq > 0.001 && distSq < 0.36) {
        const push = (0.6 - Math.sqrt(distSq)) * 0.6;
        dx += (ox / Math.sqrt(distSq)) * push;
        dz += (oz / Math.sqrt(distSq)) * push;
      }
    }

    const dirLen = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, p.v * 1.45 * dt);

    if (d < .1) {
      p.path.shift();
      if (!p.path.length) {
        if (p.role === 'board' || p.role === 'alight') {
          p.role = 'hidden';
          p.g.visible = false;
          setPersonPose(p.g, 'wait', 0);
        } else {
          // Arrived at queue/wander spot -> face the track
          p.yaw = (st.ug ? -Math.PI / 2 : Math.PI / 2) + f.yaw;
          p.g.rotation.y = p.yaw;
          setPersonPose(p.g, 'wait', p.t);
        }
      }
      continue;
    }

    p.local.x += (dx / dirLen) * step;
    p.local.z += (dz / dirLen) * step;
    p.t += dt * 7;
    p.g.position.copy(world(st.c, p.local.x, 1.11, p.local.z));
    p.g.rotation.y = Math.atan2(-dx, -dz) + f.yaw;
    setPersonPose(p.g, 'walk', p.t);
  }
}

export function paxStationHide() {
  if (paxStation === S.idx && S.s - stopAt(S.idx) > 95) {
    resetPaxStation();
  }
}
