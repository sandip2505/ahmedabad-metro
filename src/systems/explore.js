import { STATIONS, clamp, frame, world } from '../config/route.js';
import { playButton } from './audio.js';
import { S, keys, say } from './state.js';

export const explore = {
  active: false,
  stIdx: 0,
  x: -6.0,
  y: 2.8,
  z: 18,
  yaw: 0,
  pitch: 0,
  level: 'platform' // 'street' | 'concourse' | 'platform'
};

export function toggleExplore(force) {
  if (S.mode === 'menu') return;
  const next = force !== undefined ? force : !explore.active;
  if (next && S.v > 0.2) {
    say('Stop the train before exploring the station', 2.5, 'warn');
    return;
  }
  playButton();
  explore.active = next;
  if (next) {
    explore.stIdx = S.idx;
    setExploreLevel('platform');
    say(`Exploring ${STATIONS[explore.stIdx].en}: WASD to walk, Drag to look, T for Ticket Kiosk, U to return`, 6, 'ok');
  } else {
    say('Returned to Train Cab', 2);
  }
}

export function setExploreLevel(lvl) {
  const st = STATIONS[explore.stIdx] || STATIONS[0];
  explore.level = lvl;
  if (lvl === 'platform') {
    explore.x = st.ug ? -2.2 : -6.2;
    explore.y = 2.75;
    explore.z = 16;
  } else if (lvl === 'concourse') {
    explore.x = st.ug ? 0 : -5.5;
    explore.y = st.ug ? 2.75 : -3.35;
    explore.z = st.ug ? 24 : 12;
  } else {
    // street entrance
    explore.x = st.ug ? 0 : -13.4;
    explore.y = st.ug ? 10.6 : -8.1;
    explore.z = st.ug ? 42 : -26;
  }
}

export function updateExplore(dt) {
  if (!explore.active || S.mode === 'menu' || S.paused) return;
  const st = STATIONS[explore.stIdx] || STATIONS[0];
  const speed = 4.8 * dt;
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

  if (fwd !== 0 || strafe !== 0) {
    const sin = Math.sin(explore.yaw);
    const cos = Math.cos(explore.yaw);
    const dx = (-sin * fwd + cos * strafe) * speed;
    const dz = (-cos * fwd - sin * strafe) * speed;
    explore.x = clamp(explore.x + dx, st.ug ? -7.4 : -15.5, st.ug ? 7.4 : 15.5);
    explore.z = clamp(explore.z + dz, -36, 46);
  }
}

export function exploreCameraPose(targetOut) {
  const st = STATIONS[explore.stIdx] || STATIONS[0];
  const f = frame(st.c);
  const p = world(st.c, explore.x, explore.y, explore.z);
  const yaw = explore.yaw + f.yaw;
  const lookX = -Math.sin(yaw) * Math.cos(explore.pitch);
  const lookY = Math.sin(explore.pitch);
  const lookZ = -Math.cos(yaw) * Math.cos(explore.pitch);
  targetOut.set(p.x + lookX * 10, p.y + lookY * 10, p.z + lookZ * 10);
  return { p, fov: 72 };
}
