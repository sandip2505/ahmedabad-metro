import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { HOLDS, LAST, STATIONS, getCorridorColor, halfGap, orient } from '../config/route.js';
import { MAT, SPH, box, cyl, merge, mesh, std, tex } from '../engine/materials.js';
import { blocks, initSignalling } from '../systems/signalling.js';

const TERRACOTTA = std(0xd46a2e, .55, .15);
const GRANITE = std(0x22262d, .25, .2);
const STAINLESS = std(0xb8c2cc, .22, .88);

function signTex(st) {
  const bg = getCorridorColor(st.corridor);
  return tex(768, 192, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.fillRect(0, h - 16, w, 8);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 46px system-ui,sans-serif';
    g.fillText(st.gu, w / 2, 44, w - 40);
    g.font = 'bold 50px system-ui,sans-serif';
    g.fillText(st.en.toUpperCase(), w / 2, 108, w - 40);
    if (st.interchange || st.terminal) {
      g.font = 'bold 20px system-ui,sans-serif';
      g.fillStyle = '#ffe58f';
      g.fillText(st.interchange ? 'INTERCHANGE · બદલી · अदला-बदली' : 'TERMINAL · અંતિમ સ્ટેશન', w / 2, 152, w - 40);
    }
  });
}

const label = (text, bg = '#10223f', w = 512) => new THREE.MeshBasicMaterial({
  map: tex(w, 96, g => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, 96);
    g.fillStyle = '#fff';
    g.font = 'bold 38px system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, 50, w - 20);
  }),
  toneMapped: false
});

const LB = {
  p1: label('PLATFORM 1 · प्लेटफ़ॉर्म 1 · પ્લેટફોર્મ ૧', '#1d3f73'),
  p2: label('PLATFORM 2 · प्लेटफ़ॉर्म 2 · પ્લેટફોર્મ ૨', '#1d3f73'),
  ticket: label('TICKETS · टिकट · ટિકિટ', '#0b4ca8'),
  tvm: label('TICKET VENDING · ટિકિટ મશીન', '#1652a8'),
  entry: label('METRO ENTRY · પ્રવેશ · प्रवेश', '#0b4ca8'),
  exit: label('નિકાસ · निकास · EXIT ↑', '#1d7a46'),
  afc: label('AFC GATES · એ.એફ.સી. ગેટ', '#1c2d4a'),
  help: label('HELP & SECURITY · સહાય કેન્દ્ર', '#1d3f73'),
  water: label('DRINKING WATER · પીવાનું પાણી', '#0e7490'),
  wc: label('RESTROOMS · શૌચાલય', '#334155'),
  lift: label('ELEVATOR · લિફ્ટ', '#1e3a5f')
};

const ARCH = (() => {
  const half = 9.6;
  const rise = 2.6;
  const R = (half * half + rise * rise) / (2 * rise);
  const a = Math.asin(half / R);
  return {
    R,
    cy: 5.15 + rise - R,
    a,
    shell: new THREE.CylinderGeometry(R, R, 78, 36, 1, true, -a, 2 * a).rotateX(-Math.PI / 2),
    sky: new THREE.CylinderGeometry(R + .05, R + .05, 78, 8, 1, true, -.06, .12).rotateX(-Math.PI / 2),
    rib: new THREE.TorusGeometry(R - .1, .09, 6, 36, 2 * a).rotateZ(Math.PI / 2 - a)
  };
})();

function makeStation(st) {
  const g = new THREE.Group();
  scene.add(g);
  const own = [];
  const escalators = [];
  const elevators = [];

  const plane = (m, w, h, x, y, z, ry) => {
    const q = mesh(new THREE.PlaneGeometry(w, h), m, g, x, y, z, 1, 1, 1, false);
    q.rotation.y = ry;
    return q;
  };

  const sign = new THREE.MeshBasicMaterial({ map: signTex(st), toneMapped: false });
  own.push(sign, sign.map);
  const board = tex(512, 160, () => {});
  const bm = new THREE.MeshBasicMaterial({ map: board, toneMapped: false });
  own.push(bm, board);

  const corrMat = std(getCorridorColor(st.corridor), .4, .3);
  own.push(corrMat);

  const benches = (x, zs, face) => {
    for (const z of zs) {
      for (let k = 0; k < 4; k++) {
        const zz = z - .75 + k * .5;
        box(g, STAINLESS, .5, .06, .42, x, 1.55, zz, false);
        box(g, STAINLESS, .06, .45, .42, x - face * .27, 1.85, zz, false);
      }
      for (const d of [-.85, .85]) box(g, MAT.dark, .4, .45, .07, x, 1.32, z + d, false);
      box(g, MAT.dark, .07, .07, 2, x - face * .25, 1.55, z, false);
      // Dustbin beside bench
      cyl(g, MAT.steel, .16, .65, x, 1.42, z + 1.35, false);
      cyl(g, MAT.lampG, .17, .06, x, 1.75, z + 1.35, false);
    }
  };

  const gates = (x, z, y) => {
    for (let i = 0; i < 5; i++) {
      const gx = x - 2.3 + i * 1.15;
      box(g, STAINLESS, .26, 1.02, 1.45, gx, y + .51, z);
      box(g, TERRACOTTA, .06, .62, .45, gx + .42, y + .58, z, false); // orange AFC flaps
      box(g, MAT.lampG, .16, .04, .18, gx, y + 1.04, z + .48, false);  // green arrow reader
    }
    plane(LB.afc, 2.6, .46, x, y + 2.1, z, 0);
  };

  const counter = (x, z, y) => {
    box(g, MAT.tile, 3.4, 2.5, 2.1, x, y + 1.25, z);
    box(g, MAT.winGlass, 2.5, 1.05, .04, x, y + 1.55, z - 1.06, false);
    box(g, STAINLESS, 2.7, .1, .32, x, y + 1.02, z - 1.12);
    plane(LB.ticket, 2.9, .52, x, y + 2.7, z - 1.06, Math.PI);
    // Ticket Vending Machines (TVMs) next to counter
    for (const dx of [2.4, 3.2]) {
      box(g, MAT.blue, .68, 1.65, .52, x + dx, y + .82, z - .4);
      box(g, MAT.sky, .46, .38, .04, x + dx, y + 1.22, z - .67, false);
      box(g, MAT.yellow, .3, .12, .05, x + dx, y + .82, z - .67, false);
    }
    plane(LB.tvm, 1.7, .36, x + 2.8, y + 2.05, z - .45, Math.PI);
  };

  const facilities = (x, z, y) => {
    // Help & Security Desk
    box(g, MAT.tile, 2.4, 1.1, 1.2, x, y + .55, z);
    box(g, TERRACOTTA, 2.44, .12, 1.24, x, y + 1.14, z, false);
    plane(LB.help, 2.2, .42, x, y + 1.85, z, 0);
    // Drinking water kiosk
    box(g, STAINLESS, 1.1, 1.35, .65, x + 3.2, y + .68, z);
    plane(LB.water, 1.4, .32, x + 3.2, y + 1.7, z, 0);
    // Restroom block
    box(g, MAT.tile, 2.6, 2.5, 1.6, x - 3.6, y + 1.25, z);
    plane(LB.wc, 2.0, .4, x - 3.6, y + 2.1, z - .82, Math.PI);
  };

  const elevatorShaft = (x, y0, y1, z) => {
    const h = Math.abs(y1 - y0);
    const cy = (y0 + y1) / 2;
    box(g, MAT.winGlass, 1.8, h, 1.8, x, cy, z, false);
    for (const dx of [-.88, .88]) for (const dz of [-.88, .88]) box(g, STAINLESS, .08, h, .08, x + dx, cy, z + dz, false);
    plane(LB.lift, 1.5, .34, x, y1 + 1.9, z - .92, Math.PI);
    const cab = box(g, MAT.lamp, 1.5, 2.0, 1.5, x, y0 + 1.0, z, false);
    cab.userData.keep = true;
    elevators.push({ cab, y0: y0 + 1.0, y1: y1 - 1.0, phase: Math.random() * 6 });
  };

  const flight = (x, y0, z0, rise, run, w, moving) => {
    const n = Math.max(8, Math.round(rise / .2));
    const dy = rise / n;
    const dz = run / n;
    const len = Math.hypot(rise, run);
    const a = -Math.atan2(rise, run);
    for (let i = 0; i < n; i++) {
      const stepMesh = box(
        g,
        moving ? STAINLESS : MAT.concrete,
        w,
        .16,
        Math.abs(dz) + .06,
        x,
        y0 + dy * (i + 1),
        z0 + dz * (i + .5),
        false
      );
      if (moving) {
        stepMesh.userData.keep = true;
        escalators.push({ mesh: stepMesh, baseY: y0 + dy * (i + 1), baseZ: z0 + dz * (i + .5), dy, dz, n, idx: i });
        box(g, MAT.yellow, w, .02, .05, x, y0 + dy * (i + 1) + .09, z0 + dz * (i + .05), false);
      }
    }
    for (const d of [-w / 2 - .08, w / 2 + .08]) {
      const tilt = a * Math.sign(run);
      const side = box(g, moving ? MAT.winGlass : STAINLESS, .04, moving ? .8 : .06, len, x + d, y0 + rise / 2 + (moving ? .55 : 1), z0 + run / 2, false);
      side.rotation.x = tilt;
      const rail = box(g, MAT.black, .1, .08, len, x + d, y0 + rise / 2 + 1, z0 + run / 2, false);
      rail.rotation.x = tilt;
      if (!moving) for (let i = 0; i <= 4; i++) box(g, STAINLESS, .05, 1, .05, x + d, y0 + rise * i / 4 + .5, z0 + run * i / 4, false);
    }
  };

  const railing = (x, z, w) => {
    box(g, MAT.winGlass, w, .9, .04, x, 1.6, z, false);
    box(g, STAINLESS, w, .07, .09, x, 2.1, z, false);
    for (let d = -w / 2; d <= w / 2 + .01; d += 1.2) box(g, STAINLESS, .07, 1, .07, x + d, 1.6, z, false);
  };

  const platform = (x0, x1, edges) => {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    box(g, MAT.floor, w, .25, 76, cx, .98, 0);
    box(g, MAT.concrete, w, .9, 76, cx, .42, 0);
    for (const e of edges) {
      const x = e > 0 ? x1 : x0;
      box(g, MAT.paint, .14, .012, 76, x - e * .08, 1.112, 0, false);
      box(g, MAT.yellow, .35, .02, 76, x - e * .75, 1.115, 0, false);
      for (let z = -37; z <= 37; z += .6) box(g, MAT.yellow, .06, .025, .4, x - e * .66, 1.12, z, false);
      for (let z = -27; z <= 27; z += 9) {
        box(g, MAT.paint, .5, .012, .14, x - e * 1.3, 1.113, z - .7, false);
        box(g, MAT.paint, .5, .012, .14, x - e * 1.3, 1.113, z + .7, false);
      }
      // Platform Screen Doors / Half-height Gates
      if (st.ug) {
        box(g, STAINLESS, .14, .35, 74, x - e * .08, 3.35, 0, false);
        box(g, MAT.winGlass, .04, 2.15, 74, x - e * .08, 2.18, 0, false);
      } else {
        for (let z = -32; z <= 32; z += 4.5) {
          box(g, MAT.winGlass, .04, 1.15, 2.8, x - e * .12, 1.72, z, false);
          box(g, TERRACOTTA, .07, .12, 2.8, x - e * .12, 2.32, z, false);
          box(g, STAINLESS, .09, 1.25, .14, x - e * .12, 1.72, z - 1.45, false);
        }
      }
    }
    for (const z of [-37.9, 37.9]) railing(cx, z, w - .3);
    for (let z = -30; z <= 30; z += 15) {
      box(g, MAT.lamp, .3, .08, 4.5, cx, st.ug ? 4.75 : 4.7, z, false);
      if (!st.ug) for (const d of [-1.8, 1.8]) box(g, MAT.dark, .03, 1.2, .03, cx, 5.3, z + d, false);
    }
  };

  const cut = new THREE.Group();
  g.add(cut);

  if (!st.ug) {
    for (const s of [-1, 1]) {
      platform(s < 0 ? -8.6 : 3.78, s < 0 ? -3.78 : 8.6, [-s]);
      box(g, MAT.tile, .25, 1.5, 76, s * 8.7, 1.85, 0);
      box(cut, MAT.winGlass, .05, 1.9, 76, s * 8.7, 3.55, 0, false);
      box(cut, corrMat, .3, .3, 76, s * 8.72, 2.65, 0);
      for (let z = -36; z <= 36; z += 6) box(cut, STAINLESS, .14, 2.1, .14, s * 8.72, 3.55, z, false);
      for (let z = -36; z <= 36; z += 12) {
        // Granite plinth + cylindrical steel pillar (inspired by reference photo)
        box(g, GRANITE, .85, .85, .85, s * 7.8, 1.52, z);
        cyl(g, STAINLESS, .16, 3.6, s * 7.8, 3.4, z);
        box(g, STAINLESS, 1.6, .12, .18, s * 8.5, 5.2, z);
      }
      box(g, STAINLESS, .25, .25, 78, s * 9.55, 5.15, 0);
      benches(s * 7.2, [-22, -9, 6, 21], -s);
      for (const z of [-24, 3, 27]) cut.add(plane(sign, 5, 1.25, s * 8.5, 3.3, z, -s * Math.PI / 2));

      const pf = s < 0 ? LB.p2 : LB.p1;
      for (const z of [-18, 16]) {
        box(g, MAT.dark, .08, 1.3, .08, s * 5.6, 5.4, z, false);
        for (const f of [-1, 1]) plane(pf, 3.2, .56, s * 5.6, 4.55, z + f * .02, f > 0 ? 0 : Math.PI);
      }
      box(g, MAT.dark, .14, 1.1, 2.9, s * 5.5, 4.1, -6);
      box(g, MAT.dark, .06, 1.6, .06, s * 5.5, 5.4, -6, false);
      for (const f of [-1, 1]) plane(bm, 2.7, .84, s * 5.5 + f * .08, 4.1, -6, f * Math.PI / 2);
      // Fire cabinet & CCTV
      box(g, MAT.dark, .12, .2, .22, s * 8.4, 4.3, -30);
      box(g, MAT.red, .38, .65, .42, s * 8.45, 1.65, 14, false);
      flight(s * 7.4, 1.1, -24, -3.9, -9, 1.2, true);
      flight(s * 7.4, 1.1, 12, -3.9, 9, 1.6, false);
      plane(LB.exit, 2.2, .42, s * 6.2, 3.9, 12, Math.PI);
    }

    mesh(ARCH.shell, st.interchange ? TERRACOTTA : MAT.roof, cut, 0, ARCH.cy, 0, 1, 1, 1, true);
    mesh(ARCH.sky, MAT.winGlass, cut, 0, ARCH.cy, 0, 1, 1, 1, false);
    for (let z = -39; z <= 39; z += 6.5) mesh(ARCH.rib, MAT.white, cut, 0, ARCH.cy, z, 1, 1, 1, false);
    for (const z of [-39, 39]) {
      box(cut, corrMat, 19.2, .45, .4, 0, 5.2, z);
      for (const f of [1, -1]) cut.add(plane(sign, 6, 1.5, 0, 6.45, z + f * .25, f > 0 ? 0 : Math.PI));
    }

    /* concourse level over the road: tickets, TVMs, AFC gates, facilities, elevator */
    box(g, MAT.concrete, 22, .45, 62, 0, -5.2, 0);
    box(g, MAT.concrete, 20, .3, 62, 0, -1.95, 0);
    for (const s of [-1, 1]) {
      box(g, MAT.tile, .3, .9, 62, s * 10.9, -4.55, 0);
      box(g, MAT.winGlass, .08, 2, 62, s * 10.9, -3.1, 0, false);
      box(g, corrMat, .4, .55, 62.4, s * 10.9, -1.9, 0);
      for (let z = -31; z <= 31; z += 3.1) box(g, STAINLESS, .12, 2.1, .1, s * 10.92, -3.05, z, false);
      plane(sign, 9, 2.25, s * 11.14, -4.55, 0, s * Math.PI / 2);
      box(g, MAT.lamp, .3, .06, 54, s * 5, -2.14, 0, false);
    }
    gates(-5, 8, -4.97);
    gates(5, -8, -4.97);
    counter(-7, 20, -4.97);
    counter(7, -20, -4.97);
    facilities(0, 0, -4.97);
    elevatorShaft(6.4, -9.8, 1.1, 24);
    for (const x of [-7, 0, 7]) for (const z of [-26, 26]) cyl(g, MAT.concrete, .6, 5, x, -7.5, z);
    cyl(g, MAT.concrete, 1, 10, 0, -5, 0);
    box(g, MAT.concrete, 17.4, .8, 76, 0, -.75, 0);

    /* street entrances on both footpaths with accessibility ramp */
    for (const s of [-1, 1]) {
      const x = s * 13.4;
      box(g, MAT.tile, 3.6, .25, 4.4, x, -9.75, s * 24);
      box(g, TERRACOTTA, 4.0, .24, 5.2, x, -6.5, s * 26);
      for (const dx of [-1.6, 1.6]) for (const dz of [-2, 2]) cyl(g, STAINLESS, .08, 3.2, x + dx, -8.2, s * 26 + dz, false);
      // Bollards
      for (let bx = -1.6; bx <= 1.6; bx += .8) {
        cyl(g, MAT.black, .07, .7, x + bx, -9.5, s * 28.8, false);
        cyl(g, MAT.yellow, .072, .12, x + bx, -9.25, s * 28.8, false);
      }
      flight(x, -9.8, s * 28, 4.8, -s * 16, 1.9, false);
      box(g, MAT.concrete, 4, .3, 3, s * 12, -5.15, s * 11);
      plane(LB.entry, 3.3, .62, x, -6.95, s * 28.55, s > 0 ? 0 : Math.PI);
      plane(LB.entry, 3.3, .62, x + s * 1.95, -7, s * 26, s * Math.PI / 2);
    }
  } else {
    platform(-3.92, 3.92, [-1, 1]);
    for (const s of [-1, 1]) {
      box(g, MAT.tile, .4, 5.4, 90, s * 7.95, 2.3, 0);
      box(g, corrMat, .05, .5, 88, s * 7.72, 3.3, 0, false);
      for (let z = -44; z <= 44; z += 4) box(g, STAINLESS, .03, 5, .05, s * 7.73, 2.4, z, false);
      for (const z of [-28, -2, 24]) plane(sign, 6, 1.5, s * 7.7, 2.3, z, -s * Math.PI / 2);
      box(g, MAT.lamp, .1, .1, 86, s * 7.65, 4.6, 0, false);
    }
    box(g, MAT.tunnel, 16.3, .3, 90, 0, 5, 0, false);
    for (let z = -30; z <= 30; z += 12) cyl(g, MAT.tile, .3, 3.9, 0, 3, z);
    benches(.7, [-23, -11, 6], 1);
    gates(0, 22, 1.1);
    counter(0, 27, 1.1);
    facilities(0, 14, 1.1);
    elevatorShaft(2.2, 1.1, 8.8, 30);
    flight(0, 1.1, 31, 3.8, 6.5, 1.4, true);
    plane(LB.exit, 2.2, .42, 0, 3.9, 19, Math.PI);
    box(g, MAT.dark, 2.9, 1.1, .14, 0, 4, -16);
    for (const f of [-1, 1]) plane(bm, 2.7, .84, 0, 4, -16 + f * .09, f > 0 ? 0 : Math.PI);
    for (const z of [-6, 12]) {
      for (const f of [-1, 1]) {
        plane(LB.p2, 2.6, .49, -2, 4.4, z + f * .02, f > 0 ? 0 : Math.PI);
        plane(LB.p1, 2.6, .49, 2, 4.4, z + f * .02, f > 0 ? 0 : Math.PI);
      }
    }
    // Street-level Kankaria-East-inspired entrance pavilion above ground
    box(g, MAT.tile, 7.6, 3.6, 5.4, 0, 10.8, 35);
    box(g, TERRACOTTA, 8.2, .4, 6.0, 0, 12.7, 35);
    box(g, MAT.winGlass, 3.2, 2.4, .06, -1.8, 10.4, 37.75, false);
    plane(sign, 4.4, 1.1, 1.6, 11.2, 37.78, 0);
    plane(LB.entry, 2.8, .55, -1.8, 12.0, 37.78, 0);
  }

  // starter signal beside the departure end
  const sx = st.ug ? -7.2 : -3.9;
  cyl(g, MAT.dark, .07, 3, sx, 1.5, -40);
  box(g, MAT.black, .45, 1.2, .3, sx, 3.3, -40);
  const lamps = [MAT.sigR, MAT.sigY, MAT.sigG].map((m, i) => {
    const c = m.clone();
    own.push(c);
    mesh(SPH, c, g, sx, 3.68 - i * .36, -39.82, .13, .13, .08, false);
    return c;
  });

  cut.userData.keep = true;
  own.push(...merge(cut), ...merge(g));
  orient(g, st.c);
  return { g, cut, own, lamps, board, text: '', escalators, elevators };
}

export const built = new Map();

export function updateStations(s) {
  for (const st of STATIONS) {
    const near = Math.abs(st.c - s) < (built.has(st.i) ? 720 : 640);
    if (near && !built.has(st.i)) built.set(st.i, makeStation(st));
    else if (!near && built.has(st.i)) {
      const b = built.get(st.i);
      scene.remove(b.g);
      b.own.forEach(o => o.dispose());
      built.delete(st.i);
    }
  }
}

export function animateStations(dt) {
  const t = performance.now() / 1000;
  built.forEach(b => {
    for (const e of b.escalators) {
      const frac = ((t * 0.55 + e.idx / e.n) % 1);
      e.mesh.position.y = (e.baseY - e.dy * e.idx) + frac * e.dy * e.n;
      e.mesh.position.z = (e.baseZ - e.dz * e.idx) + frac * e.dz * e.n;
    }
    for (const el of b.elevators) {
      const k = 0.5 + 0.5 * Math.sin(t * 0.45 + el.phase);
      el.cab.position.y = el.y0 + (el.y1 - el.y0) * k;
    }
  });
}

function signalPost(s, sigId = 'SIG') {
  const g = new THREE.Group();
  scene.add(g);
  cyl(g, MAT.dark, .08, 3.2, 0, 1.6, 0, false);
  box(g, MAT.black, .52, 1.35, .32, 0, 3.45, 0, false);
  // Signal Identification Board
  const idMat = new THREE.MeshBasicMaterial({
    map: tex(128, 64, ctx => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 122, 58);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sigId, 64, 34);
    }),
    toneMapped: false
  });
  const idPlate = mesh(new THREE.PlaneGeometry(.42, .22), idMat, g, 0, 2.42, .12, 1, 1, 1, false);
  idPlate.userData.keep = true;
  // Trackside equipment cabinet
  box(g, MAT.steel, .85, .75, .62, 0, .38, -.55, false);
  box(g, MAT.yellow, .86, .06, .63, 0, .68, -.55, false);
  const lamps = [MAT.sigR, MAT.sigY, MAT.sigG].map((m, k) => {
    const c = m.clone();
    mesh(SPH, c, g, 0, 3.85 - k * .4, .19, .155, .155, .09, false);
    return c;
  });
  merge(g);
  orient(g, s, -halfGap(s) - 1.85, 0);
  return { g, s, lamps, idMat };
}

export let holdSignals = [];
export let blockSignals = [];

export function rebuildSignals() {
  initSignalling();
  for (const b of built.values()) {
    scene.remove(b.g);
    b.own.forEach(o => o.dispose());
  }
  built.clear();
  for (const h of holdSignals) { scene.remove(h.g); h.idMat?.map?.dispose(); h.idMat?.dispose(); }
  for (const b of blockSignals) { scene.remove(b.g); b.idMat?.map?.dispose(); b.idMat?.dispose(); }

  holdSignals = Object.entries(HOLDS)
    .filter(([i]) => +i < LAST)
    .map(([i, id]) => ({
      ...signalPost(STATIONS[+i].c + 330, id.toUpperCase()),
      id,
      from: +i,
      clear: false,
      wait: 0
    }));

  blockSignals = blocks.map((blk, idx) => ({
    ...signalPost(blk.s1, blk.id),
    blockIdx: idx,
    from: blk.stationIdx
  }));
}

rebuildSignals();

export const setLamps = (lamps, c) => {
  lamps[0].emissiveIntensity = c === 'RED' ? 5.5 : 0;
  lamps[1].emissiveIntensity = c === 'YELLOW' ? 5.5 : 0;
  lamps[2].emissiveIntensity = c === 'GREEN' ? 5.5 : 0;
};

/* a fixed set of lamps that follows the nearest station, so lighting never recompiles mid-drive */
export const stationLights = Array.from({ length: 6 }, () => {
  const l = new THREE.PointLight(0xffe6c0, 0, 34, 1.4);
  scene.add(l);
  return l;
});
