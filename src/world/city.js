import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import {
  END, LAST, RIVER, STATIONS, frame, halfGap, height, nearCross, nearStation, orient, smooth, stopAt, world
} from '../config/route.js';
import {
  BOX, CYL, CYL8, DOME, FAC, LAMPS, MAT, PLANE, POOL, ROOF, SHOPS, SPH, SPIRE, TREE, cyl, mesh, rnd, tex
} from '../engine/materials.js';

const E = new THREE.Euler(0, 0, 0, 'YXZ');
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const SC = new THREE.Vector3();
const M = new THREE.Matrix4();

export const chunks = [];
export const boards = [];
const CH = 300;

function inst(parent, geo, mat, list, shadow = false) {
  if (!list || !list.length) return;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((a, i) => m.setMatrixAt(i, a));
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  parent.add(m);
  return m;
}

function mat4(s, x, y, sx, sy, sz, absY, yawExtra = 0, roll = 0) { // instance matrix placed beside the track
  const f = frame(s);
  E.set(absY === undefined ? f.pitch : 0, f.yaw + yawExtra, roll);
  Q.setFromEuler(E);
  E.set(0, f.yaw, 0);
  V.set(x, 0, 0).applyEuler(E);
  V.y = y + (absY === undefined ? f.y : 0);
  V.x += f.x;
  V.z += f.z;
  return M.compose(V, Q, SC.set(sx, sy, sz)).clone();
}

function ribbon(s0, s1, off, yTop, w, h, mat, parent) { // continuous rail bar
  const pos = [];
  const idx = [];
  const step = 4;
  let n = 0;
  for (let s = s0; s <= s1 + .01; s += step, n++) {
    for (const [a, b] of [[-w / 2, yTop], [w / 2, yTop], [w / 2, yTop - h], [-w / 2, yTop - h]]) {
      const p = world(s, off(s) + a, b);
      pos.push(p.x, p.y, p.z);
    }
    if (n) {
      for (let k = 0; k < 4; k++) {
        const A = (n - 1) * 4 + k;
        const B = (n - 1) * 4 + (k + 1) % 4;
        const C = n * 4 + k;
        const D = n * 4 + (k + 1) % 4;
        idx.push(A, B, C, B, D, C);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  parent.add(m);
}

const FBOX = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const ix = Array.from(g.index.array);
  const face = i => ix.slice(i * 6, i * 6 + 6);
  g.setIndex([0, 1, 4, 5, 2, 3].flatMap(face));
  g.clearGroups();
  g.addGroup(0, 24, 0);
  g.addGroup(24, 12, 1);
  return g;
})();

const HEAD = (() => {
  const s = new THREE.Shape();
  s.moveTo(-.5, .5);
  s.lineTo(.5, .5);
  s.lineTo(.5, .15);
  s.lineTo(.16, -.5);
  s.lineTo(-.16, -.5);
  s.lineTo(-.5, .15);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -.5);
  return g;
})();

export let FLY = [];
export const flyY = (f, s) => .15 + 6.2 * smooth(Math.min(s - f.a, f.b - s) / 90);
const nearFly = (s, x, w) => FLY.some(f => s > f.a - 5 && s < f.b + 5 && Math.abs(x - f.x) < 7 + w / 2);

const m40 = boardMat('40');
const m25 = boardMat('25');
const disc = new THREE.PlaneGeometry(.7, .7);

export function rebuildCity() {
  for (const c of chunks) {
    scene.remove(c.g, c.dg);
    c.g.traverse(o => { if (o.geometry && o.geometry !== BOX && o.geometry !== CYL && o.geometry !== CYL8 && o.geometry !== SPH && o.geometry !== FBOX && o.geometry !== HEAD && o.geometry !== PLANE && o.geometry !== TREE && o.geometry !== DOME && o.geometry !== SPIRE) o.geometry.dispose(); });
  }
  chunks.length = 0;
  for (const b of boards) scene.remove(b.g);
  boards.length = 0;

  FLY = [1, 4, 11, 14]
    .filter(i => i < LAST)
    .map((i, k) => ({
      a: STATIONS[i].c + 70,
      b: STATIONS[i].c + 440,
      x: (k % 2 ? 1 : -1) * 46
    }));

  for (let s0 = -200; s0 < END; s0 += CH) {
  const g = new THREE.Group();
  const dg = new THREE.Group();
  scene.add(g, dg);
  chunks.push({ g, dg, c: s0 + CH / 2 });
  const s1 = Math.min(s0 + CH, END);

  for (const side of [-1, 1]) {
    for (const r of [-.72, .72]) {
      const off = s => side * halfGap(s) + r;
      ribbon(s0, s1, off, 0, .07, .04, MAT.rail, g);
      ribbon(s0, s1, off, -.04, .025, .1, MAT.rust, g);
      ribbon(s0, s1, off, -.14, .13, .03, MAT.rust, g);
    }
    ribbon(s0, s1, s => side * halfGap(s) + side * 1.18, .02, .09, .09, MAT.rail, g);
    ribbon(s0, s1, s => side * halfGap(s) + side * 1.2, .09, .17, .04, MAT.yellow, g);
  }

  const L = {};
  const D = {};
  const add = (o, k, m) => (o[k] || (o[k] = [])).push(m);

  for (let s = s0; s < s1; s += 1.3) {
    for (const side of [-1, 1]) {
      const x = side * halfGap(s);
      add(L, 'sleep', mat4(s, x, -.23, 2.3, .13, .34));
      for (const r of [-.72, .72]) add(D, 'clip', mat4(s, x + r, -.155, .34, .04, .16));
    }
  }

  for (let s = s0; s < s1; s += 8) {
    const m = s + 4;
    const d = halfGap(m);
    const h = height(m);
    const w = 2 * (d + 2.1);
    const k = Math.round((s - s0) / 8);

    for (const side of [-1, 1]) add(L, 'bed', mat4(m, side * d, -.33, 2.6, .1, 8.15));
    add(L, 'deck', mat4(m, 0, -.68, w, .62, 8.15));
    add(L, 'girder', mat4(m, 0, -1.25, w * .55, .56, 8.15));
    for (const side of [-1, 1]) add(D, 'tray', mat4(m, side * (w / 2 - .32), -.2, .18, .14, 8.1));

    if (h > -5.5) {
      if (!nearStation(m, 40)) {
        for (const side of [-1, 1]) {
          add(L, 'para', mat4(m, side * (w / 2 - .1), .08, .22, .96, 8.1));
          add(D, 'hrail', mat4(m, side * (w / 2 - .1), .9, .08, .08, 8.15));
          add(D, 'post', mat4(m, side * (w / 2 - .1), .72, .08, .35, .08));
        }
      }
      if (h > 2.5 && k % 3 === 0 && Math.abs(m - RIVER) > 2 && !nearCross(m, 6)) {
        add(L, 'pier', mat4(m, 0, (h - 2.6) / 2, 1.15, Math.max(.1, h - 2.6), 1.15, 0));
        add(L, 'head', mat4(m, 0, -2.05, w * .86, 1.1, 2.1));
        add(L, 'foot', mat4(m, 0, .3, 2.9, .6, 2.9, 0));
        add(D, 'band', mat4(m, 0, 1.4, 1.19, 1, 1.19, 0));
      }
      if (h < 1.5) for (const side of [-1, 1]) add(L, 'tw', mat4(m, side * (w / 2 + .2), .6, .4, 2.6, 8.15));
      if (k % 15 === 7 && !nearStation(m, 60)) {
        add(D, 'cab', mat4(m, w / 2 - .55, .3, .5, 1, 1.1));
        add(D, 'cabm', mat4(m, w / 2 - .83, .55, .04, .12, .7));
      }
    } else if (!nearStation(m, 44)) {
      const hw = d + 2.4;
      for (const side of [-1, 1]) {
        add(L, 'tw', mat4(m, side * hw, 2.2, .4, 5.2, 8.15));
        add(L, 'tl', mat4(m, side * (hw - .25), 3.4, .08, .12, 2.4));
        for (const y of [1.6, 2, 2.4]) add(D, 'cable', mat4(m, side * (hw - .24), y, .06, .06, 8.1));
      }
      add(L, 'tc', mat4(m, 0, 4.95, hw * 2 + .4, .3, 8.15));
      add(L, 'rib', mat4(m - 4, 0, 4.78, hw * 2, .14, .5));
    }

    /* ground level */
    const river = Math.abs(m - RIVER) < 60;
    if (river) {
      add(L, 'river', mat4(m, 0, -.6, 420, .2, 8.2, 0));
      for (const side of [-1, 1]) add(L, 'bank', mat4(RIVER + side * 62, 0, -.2, 420, 1, 5, 0));
    } else if (h > 1 || h < -5.5) {
      add(L, 'gr', mat4(m, 0, -.25, 420, .4, 8.2, 0));
      add(L, 'road', mat4(m, 0, 0, 17, .16, 8.2, 0));
      for (const side of [-1, 1]) {
        add(L, 'walk', mat4(m, side * 10.4, .13, 3.8, .3, 8.2, 0));
        add(D, 'kerb', mat4(m, side * 8.6, .2, .25, .4, 4, 0));
        add(D, 'edge', mat4(m, side * 7.9, .09, .14, .02, 8.2, 0));
      }
      if (k % 2 === 0) for (const x of [-3.7, 3.7]) add(L, 'dash', mat4(m, x, .09, .16, .02, 3.2, 0));
      add(D, 'median', mat4(m, 0, .18, 1.6, .3, 8.2, 0));
    } else {
      for (const side of [-1, 1]) add(L, 'gr', mat4(m, side * (w / 2 + 105), -.25, 210, .4, 8.2, 0));
    }
    if (river) continue;

    for (const side of [-1, 1]) {
      /* street-front shops and low blocks */
      if (!nearCross(m, 13)) {
        if (rnd() < .8) {
          const tall = rnd() < .4 ? 1 : 0;
          const hh = tall ? 13 + rnd() * 6 : 8 + rnd() * 4;
          const ww = 8 + rnd() * 6;
          const x = side * (17 + rnd() * 3 + ww / 2);
          const dz = 6.4 + rnd() * 1.4;
          if (!nearFly(m, x, ww)) {
            add(L, `b${tall}_${rnd() * 3 | 0}`, mat4(m, x, hh / 2, ww, hh, dz, 0));
            const fx = x - side * (ww / 2 + .06);
            add(D, 'shop' + (rnd() * 8 | 0), mat4(m, fx, 2.9, .1, .9, dz * .9, 0));
            add(D, 'shutter', mat4(m, fx, 1.25, .08, 2.3, dz * .75, 0));
            add(D, 'awn' + (rnd() * 3 | 0), mat4(m, fx - side * .7, 2.4, 1.4, .08, dz * .9, 0, 0, side * .2));
            add(D, 'tank', mat4(m, x + rnd() * 3 - 1.5, hh + .8, .9, 1.4, .9, 0));
            add(D, 'parapet', mat4(m, x - side * (ww / 2), hh + .35, .2, .7, dz, 0));
            add(D, 'stairhead', mat4(m, x + side * 1.5, hh + 1.1, 2.2, 2.2, 2.2, 0));
          }
        }
        for (const [lo, span, p] of [[36, 14, .6], [62, 40, .55], [112, 60, .45]]) {
          if (rnd() < p) {
            const t = rnd() < .45 ? 2 : 1;
            const hh = t === 2 ? 26 + rnd() * 18 : 14 + rnd() * 9;
            const x = side * (lo + rnd() * span);
            const ww = 10 + rnd() * 9;
            if (!nearFly(m, x, ww)) {
              add(L, `b${t}_${rnd() * 3 | 0}`, mat4(m, x, hh / 2, ww, hh, 7.6, 0));
              add(D, 'tank', mat4(m, x, hh + .8, 1.1, 1.6, 1.1, 0));
            }
          }
        }
      }
      if (rnd() < .55 && !nearCross(m, 9)) {
        const x = side * (11.3 + rnd() * 1.4);
        const sz = 1.2 + rnd() * .9;
        add(D, 'trunk', mat4(m, x, 1.6, .18, 3.2, .18, 0));
        for (const [dx, dy, dz, q] of [[0, 3.9, 0, 1], [.8, 3.4, .4, .7], [-.7, 3.5, -.5, .72]]) {
          add(dy > 3.8 ? L : D, 'leaf' + (rnd() * 2 | 0), mat4(m, x + dx, dy, sz * q, sz * q * .95, sz * q, 0));
        }
      }
    }
    if (k % 5 === 2) {
      for (const side of [-1, 1]) {
        add(D, 'pole', mat4(m, side * 9.2, 3.6, .1, 7.2, .1, 0));
        add(D, 'arm', mat4(m, side * 8.5, 7.15, 1.5, .1, .1, 0));
        add(D, 'lamp', mat4(m, side * 7.8, 7.1, .7, .16, .34, 0));
        add(D, 'pool', mat4(m, side * 6, .2, 13, 1, 13, 0));
      }
    }
  }

  /* cross roads, zebra crossings and traffic signals */
  for (const st of STATIONS) {
    const c = st.c + 262;
    if (st.i === LAST || c < s0 || c >= s1 || height(c) < 2 || Math.abs(c - RIVER) < 80) continue;
    add(L, 'road', mat4(c, 0, .02, 240, .16, 10, 0));
    for (let x = -7; x <= 7; x += 1.4) for (const dz of [-7, 7]) add(D, 'zebra', mat4(c + dz, x, .11, .7, .02, 2.6, 0));
    for (const side of [-1, 1]) {
      const x = side * 9.3;
      const z = c + side * 6.4;
      add(D, 'pole', mat4(z, x, 2.2, .09, 4.4, .09, 0));
      add(D, 'sigbox', mat4(z, x, 4.5, .36, 1, .3, 0));
      ['r', 'y', 'g'].forEach((n, i) => add(D, 't' + n, mat4(z, x, 4.83 - i * .3, .11, .11, .11, 0)));
    }
  }

  /* temples and domes to break the skyline */
  if (rnd() < .6) {
    const s = s0 + 40 + rnd() * 200;
    if (!nearStation(s, 50) && !nearCross(s, 20) && Math.abs(s - RIVER) > 90 && height(s) > 2) {
      const x = (rnd() < .5 ? -1 : 1) * (30 + rnd() * 8);
      add(L, 'shrine', mat4(s, x, 3, 8, 6, 8, 0));
      add(L, 'spire', mat4(s, x, 10, 3, 8, 3, 0));
      add(L, 'dome', mat4(s + 6, x, 6, 2.6, 2.6, 2.6, 0));
    }
  }

  const put = (o, k, geo, mat, sh = false, group = g) => inst(group, geo, mat, o[k], sh);
  put(L, 'sleep', BOX, MAT.concrete);
  put(L, 'bed', BOX, MAT.tunnel);
  put(L, 'deck', BOX, MAT.deck, true);
  put(L, 'girder', BOX, MAT.concrete, true);
  put(L, 'para', BOX, MAT.concrete, true);
  put(L, 'pier', CYL8, MAT.concrete, true);
  put(L, 'head', HEAD, MAT.concrete, true);
  put(L, 'foot', BOX, MAT.deck);
  put(L, 'tw', BOX, MAT.tunnel);
  put(L, 'tc', BOX, MAT.tunnel);
  put(L, 'rib', BOX, MAT.dark);
  put(L, 'tl', BOX, MAT.lamp);
  put(L, 'gr', BOX, MAT.ground);
  put(L, 'road', BOX, MAT.road);
  put(L, 'walk', BOX, MAT.paver);
  put(L, 'dash', BOX, MAT.paint);
  put(L, 'river', BOX, MAT.water);
  put(L, 'bank', BOX, MAT.concrete);
  FAC.forEach((row, t) => row.forEach((m, i) => put(L, `b${t}_${i}`, FBOX, m, t > 0 && i === 0)));
  put(L, 'leaf0', TREE, MAT.leaf);
  put(L, 'leaf1', TREE, MAT.leaf2);
  put(L, 'shrine', BOX, MAT.stone);
  put(L, 'spire', SPIRE, MAT.stone);
  put(L, 'dome', DOME, MAT.white);

  const dp = (k, geo, mat, sh = false) => put(D, k, geo, mat, sh, dg);
  dp('clip', BOX, MAT.rust);
  dp('tray', BOX, MAT.dark);
  dp('hrail', BOX, MAT.steel);
  dp('post', BOX, MAT.steel);
  dp('band', CYL8, MAT.yellow);
  dp('cab', BOX, MAT.steel);
  dp('cabm', BOX, MAT.yellow);
  dp('cable', BOX, MAT.black);
  dp('kerb', BOX, MAT.yellow);
  dp('edge', BOX, MAT.paint);
  dp('median', BOX, MAT.deck);
  SHOPS.forEach((m, i) => dp('shop' + i, BOX, m));
  dp('shutter', BOX, MAT.dark);
  [MAT.red, MAT.blue, MAT.yellow].forEach((m, i) => dp('awn' + i, BOX, m));
  dp('tank', CYL, MAT.black);
  dp('parapet', BOX, MAT.stone);
  dp('stairhead', BOX, MAT.stone);
  dp('leaf0', TREE, MAT.leaf);
  dp('leaf1', TREE, MAT.leaf2);
  dp('trunk', CYL8, MAT.trunk);
  dp('pole', CYL8, MAT.steel);
  dp('arm', BOX, MAT.steel);
  dp('lamp', BOX, MAT.lamp);
  dp('pool', PLANE, POOL);
  dp('zebra', BOX, MAT.paint);
  dp('sigbox', BOX, MAT.black);
  dp('tr', SPH, LAMPS.r);
  dp('ty', SPH, LAMPS.y);
  dp('tg', SPH, LAMPS.g);
}

  /* parallel flyovers */
  for (const f of FLY) {
    const g = new THREE.Group();
    scene.add(g);
    chunks.push({ g, dg: new THREE.Group(), c: (f.a + f.b) / 2 });
    const L = { d: [], p: [], r: [], l: [] };
    for (let s = f.a; s < f.b; s += 6) {
      const m = s + 3;
      const y = flyY(f, m);
      const slope = Math.atan((flyY(f, m + 1) - flyY(f, m - 1)) / 2);
      const fr = frame(m);
      const tilt = (x, dy, sx, sy, sz) => {
        E.set(slope, fr.yaw, 0);
        Q.setFromEuler(E);
        return M.compose(V.set(fr.x + x, y + dy, fr.z), Q, SC.set(sx, sy, sz)).clone();
      };
      L.d.push(tilt(f.x, 0, 9, .6, 6.15));
      for (const k of [-1, 1]) L.r.push(tilt(f.x + k * 4.4, .75, .2, .9, 6.15));
      if (y > 2 && Math.round((s - f.a) / 6) % 4 === 0) L.p.push(mat4(m, f.x, (y - .3) / 2, .8, y - .3, .8, 0));
    }
    inst(g, BOX, MAT.road, L.d, true);
    inst(g, BOX, MAT.concrete, L.r);
    inst(g, CYL8, MAT.concrete, L.p, true);
  }

  /* speed boards at the points where the limit drops */
  for (const st of STATIONS.slice(1)) {
    for (const [back, m] of [[170, m40], [30, m25]]) {
      const s = stopAt(st.i) - back;
      const g = new THREE.Group();
      orient(g, s, -halfGap(s) - 1.75, 0);
      scene.add(g);
      cyl(g, MAT.steel, .04, 1.9, 0, .95, 0, false);
      mesh(disc, m, g, 0, 2.1, 0, 1, 1, 1, false);
      boards.push({ g, s });
    }
  }
}

/* speed boards material */
function boardMat(n) {
  return new THREE.MeshBasicMaterial({
    map: tex(64, 64, g => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(32, 32, 31, 0, 7);
      g.fill();
      g.strokeStyle = '#c4352b';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(32, 32, 27, 0, 7);
      g.stroke();
      g.fillStyle = '#111';
      g.font = 'bold 28px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(n, 32, 34);
    }),
    transparent: true
  });
}

rebuildCity();

/* far skyline and outer ground that travel with the camera */
export const skyline = new THREE.Group();
scene.add(skyline);
export const hazeMat = new THREE.MeshBasicMaterial({ color: 0x8899aa, fog: false });
{
  const list = [];
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 640 + rnd() * 220;
    const h = 12 + rnd() * rnd() * 75;
    M.compose(V.set(Math.cos(a) * r, h / 2, Math.sin(a) * r), Q.identity(), SC.set(12 + rnd() * 24, h, 12 + rnd() * 24));
    list.push(M.clone());
  }
  inst(skyline, BOX, hazeMat, list);
}
const farGround = new THREE.Mesh(new THREE.RingGeometry(205, 900, 48).rotateX(-Math.PI / 2), MAT.ground);
farGround.position.y = -.3;
skyline.add(farGround);
