import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { STATIONS, halfGap, orient } from '../config/route.js';
import { box, merge } from '../engine/materials.js';
import { S } from './state.js';

const GHOST_KEY = 'amdMetroGhosts';
const MAX_GHOST_FRAMES = 3000;
const SAMPLE_DT = 0.2; // 5 Hz

let ghostGroup = null;
function ensureGhostMesh() {
  if (ghostGroup) return ghostGroup;
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  for (const dz of [-20.4, 0, 20.4]) {
    box(g, mat, 2.9, 2.8, 19.2, 0, 2.4, dz, false);
  }
  merge(g);
  g.visible = false;
  scene.add(g);
  ghostGroup = g;
  return g;
}

export const ghost = {
  enabled: true,
  visible: true,
  routeKey: '',
  recFrames: [],
  recAcc: 0,
  bestRun: null, // { timeSec, frames: [{ t, s }] }
  deltaSec: 0,
  hasGhost: false
};

const savedGhosts = (() => {
  try {
    return JSON.parse(localStorage.getItem(GHOST_KEY) || '{}');
  } catch (e) {
    return {};
  }
})();

export function getRouteKey() {
  if (!STATIONS.length) return 'default';
  return `${STATIONS[0].id}->${STATIONS[STATIONS.length - 1].id}`;
}

export function startGhostSession() {
  ghost.routeKey = getRouteKey();
  ghost.recFrames = [{ t: 0, s: S.s }];
  ghost.recAcc = 0;
  ghost.bestRun = savedGhosts[ghost.routeKey] || null;
  ghost.hasGhost = !!(ghost.bestRun && ghost.bestRun.frames?.length > 1);
  ghost.deltaSec = 0;
}

export function saveGhostIfBest(timeSec) {
  if (ghost.recFrames.length < 3) return false;
  const key = ghost.routeKey || getRouteKey();
  const prev = savedGhosts[key];
  if (!prev || timeSec < prev.timeSec) {
    savedGhosts[key] = { timeSec: Math.round(timeSec), frames: ghost.recFrames };
    try {
      localStorage.setItem(GHOST_KEY, JSON.stringify(savedGhosts));
    } catch (e) {}
    return true;
  }
  return false;
}

export function stepGhost(dt) {
  if (S.mode === 'menu' || S.mode === 'occ' || S.paused) {
    if (ghostGroup) ghostGroup.visible = false;
    return;
  }

  // Record current run at 5 Hz
  ghost.recAcc += dt;
  if (ghost.recAcc >= SAMPLE_DT && ghost.recFrames.length < MAX_GHOST_FRAMES) {
    ghost.recAcc -= SAMPLE_DT;
    ghost.recFrames.push({ t: +S.time.toFixed(2), s: +S.s.toFixed(2) });
  }

  const gMesh = ensureGhostMesh();
  if (!ghost.enabled || !ghost.visible || !ghost.hasGhost) {
    gMesh.visible = false;
    return;
  }

  const frames = ghost.bestRun.frames;
  const t = S.time;
  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (frames[i + 1].t >= t) {
      idx = i;
      break;
    }
    idx = i;
  }
  const a = frames[idx];
  const b = frames[Math.min(frames.length - 1, idx + 1)];
  const span = Math.max(0.001, b.t - a.t);
  const k = Math.max(0, Math.min(1, (t - a.t) / span));
  const gs = t >= frames[frames.length - 1].t ? frames[frames.length - 1].s : a.s + (b.s - a.s) * k;

  gMesh.visible = true;
  const cs = gs - 30;
  orient(gMesh, cs, -halfGap(cs), 0);

  // Estimate time delta from distance gap
  const speed = Math.max(4, S.v);
  ghost.deltaSec = +((S.s - gs) / speed).toFixed(1);
}
