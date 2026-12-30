import { THREE } from '../engine/three.js';
import { CORRIDORS, findShortestRoute } from './network.js';

export let STATIONS = [];
export let LAST = 0;
export let END = 1000;
export let CURVE = [];
export let HOLDS = {};
export let RIVER = -9999;
export let ACTIVE_CORRS = [];

export const stopAt = i => STATIONS[i].c + 31;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

export function setActiveRoute(routeStations, corrs = []) {
  STATIONS = routeStations.map((st, i) => ({
    ...st,
    i,
    c: 60 + i * 520,
    corridor: corrs[i] || corrs[i - 1] || st.corridors[0] || 'blue'
  }));
  LAST = STATIONS.length - 1;
  END = STATIONS[LAST].c + 220;
  ACTIVE_CORRS = corrs;

  // Geographically informed track curves derived from bearing changes between (mx, my)
  CURVE = [];
  for (let i = 0; i < LAST; i++) {
    const a = STATIONS[Math.max(0, i - 1)];
    const b = STATIONS[i];
    const c = STATIONS[i + 1];
    if (i === 0 || !a || !b || !c) {
      CURVE.push(0);
      continue;
    }
    const ang1 = Math.atan2(b.my - a.my, b.mx - a.mx);
    const ang2 = Math.atan2(c.my - b.my, c.mx - b.mx);
    let diff = ang2 - ang1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const curveAmp = clamp(Math.round(diff * 34), -22, 22);
    CURVE.push(Math.abs(curveAmp) < 3 ? 0 : curveAmp);
  }

  // Place fictional mid-section signal holds on longer routes
  HOLDS = {};
  if (LAST >= 6) HOLDS[Math.min(3, LAST - 2)] = 'h1';
  if (LAST >= 14) HOLDS[12] = 'h2';

  // Detect Sabarmati River crossing (Shahpur <-> Old High Court) or Narmada Canal
  RIVER = -9999;
  for (let i = 0; i < LAST; i++) {
    const idA = STATIONS[i].id;
    const idB = STATIONS[i + 1].id;
    if ((idA === 'shahpur' && idB === 'old-high-court') || (idA === 'old-high-court' && idB === 'shahpur')) {
      RIVER = STATIONS[i].c + 260;
      break;
    }
  }
}

// Initialize default Phase-I East-West route
const defaultRoute = findShortestRoute('vastral-gam', 'thaltej-gam');
setActiveRoute(defaultRoute.stations, defaultRoute.corrs);

export const seg = s => clamp(Math.floor((s - 60) / 520), 0, Math.max(0, LAST - 1));

export function lateral(s) {
  const i = seg(s);
  const f = (s - STATIONS[i].c - 60) / 400;
  return f > 0 && f < 1 && CURVE[i] ? CURVE[i] * Math.sin(Math.PI * f) ** 2 : 0;
}

export function height(s) { // rail level: viaduct 10 m, underground tunnel -8 m
  const idx = clamp(Math.round((s - 60) / 520), 0, LAST);
  const cur = STATIONS[idx];
  if (!cur) return 10;

  // Check if transitioning into or out of an underground station
  const prev = STATIONS[idx - 1];
  const next = STATIONS[idx + 1];

  if (cur.ug) {
    if (prev && !prev.ug && s < cur.c - 70) {
      const a = prev.c + 70;
      const b = cur.c - 70;
      if (s <= a) return 10;
      return 10 - 18 * smooth((s - a) / (b - a));
    }
    if (next && !next.ug && s > cur.c + 60) {
      const c = cur.c + 60;
      const d = next.c - 150;
      if (s >= d) return 10;
      return -8 + 18 * smooth((s - c) / (d - c));
    }
    return -8;
  }

  if (prev && prev.ug) {
    const c = prev.c + 60;
    const d = cur.c - 150;
    if (s < d) return -8 + 18 * smooth((s - c) / (d - c));
  }
  if (next && next.ug) {
    const a = cur.c + 70;
    const b = next.c - 70;
    if (s > a) return 10 - 18 * smooth((s - a) / (b - a));
  }
  return 10;
}

export function halfGap(s) { // track centre offset; wider round underground island platforms
  let d = 2.2;
  for (const st of STATIONS) {
    if (st.ug) {
      const q = Math.abs(s - st.c);
      if (q < 140) d = Math.max(d, 2.2 + 3.3 * smooth((140 - q) / 90));
    }
  }
  return d;
}

export const inTunnel = s => height(s) < -5.5;
export const nearStation = (s, r) => STATIONS.some(t => Math.abs(s - t.c) < r);
export const nearCross = (s, r) => STATIONS.some(t => t.i < LAST && Math.abs(s - t.c - 262) < r);

export function frame(s) {
  const dx = (lateral(s + 1) - lateral(s - 1)) / 2;
  const dy = (height(s + 1) - height(s - 1)) / 2;
  return { x: lateral(s), y: height(s), z: -s, yaw: Math.atan2(-dx, 1), pitch: Math.atan(dy) };
}

const E = new THREE.Euler(0, 0, 0, 'YXZ');

export function world(s, x, y, z = 0) {
  const f = frame(s);
  E.set(f.pitch, f.yaw, 0);
  return new THREE.Vector3(x, y, z).applyEuler(E).add(new THREE.Vector3(f.x, f.y, f.z));
}

export function orient(o, s, x = 0, y = 0) {
  const f = frame(s);
  o.rotation.set(f.pitch, f.yaw, 0, 'YXZ');
  o.position.copy(world(s, x, y));
  return o;
}

export const getCorridorColor = id => (CORRIDORS[id]?.color || '#1d74e8');
