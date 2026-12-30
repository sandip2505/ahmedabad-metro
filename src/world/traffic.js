import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { RIVER, STATIONS, frame, height, nearCross } from '../config/route.js';
import { MAT, PAINTS, SPH, box, cyl, merge, mesh, rnd } from '../engine/materials.js';
import { FLY } from './city.js';
import { person, setPersonPose } from '../entities/person.js';

function vehicle(kind) {
  const g = new THREE.Group();
  const col = PAINTS[rnd() * 5 | 0];
  const wheels = (x, z, r = .34) => {
    for (const a of [-x, x]) {
      for (const b of z) {
        const w = cyl(g, MAT.rubber, r, .25, a, r, b, false);
        w.rotation.z = Math.PI / 2;
        const h = cyl(g, MAT.steel, r * .5, .27, a, r, b, false);
        h.rotation.z = Math.PI / 2;
      }
    }
  };
  const lights = (w, y, front, back) => {
    for (const x of [-w, w]) {
      box(g, MAT.head, .24, .14, .05, x, y, front, false);
      box(g, MAT.tail, .22, .12, .05, x, y, back, false);
    }
  };

  if (kind === 'auto') {
    box(g, MAT.autoG, 1.45, .75, 2.3, 0, .78, 0);
    box(g, MAT.yellow, 1.52, .14, 2.2, 0, 2, .1);
    box(g, MAT.yellow, 1.45, .95, .12, 0, 1.45, 1.12);
    for (const x of [-.7, .7]) {
      box(g, MAT.black, .07, .9, .07, x, 1.5, -.75);
      box(g, MAT.black, .07, .9, .07, x, 1.5, .2);
    }
    box(g, MAT.glass, 1.35, .6, .04, 0, 1.55, -.82);
    box(g, MAT.dark, 1.3, .5, .6, 0, 1.35, .75);
    wheels(.7, [.8], .3);
    const w = cyl(g, MAT.rubber, .3, .2, 0, .3, -1, false);
    w.rotation.z = Math.PI / 2;
    lights(.45, .85, -1.18, 1.18);
  } else if (kind === 'bus') {
    const c = rnd() < .5 ? MAT.red : MAT.blue;
    box(g, c, 2.5, 1.15, 9.4, 0, 1.15, 0);
    box(g, MAT.glass, 2.46, 1, 9.1, 0, 2.2, 0);
    box(g, MAT.white, 2.54, .4, 9.45, 0, 2.9, 0);
    for (let z = -4.5; z <= 4.5; z += 1.5) box(g, c, 2.52, 1, .14, 0, 2.2, z, false);
    wheels(1.15, [-3, 3], .5);
    lights(.9, 1, -4.72, 4.72);
    box(g, MAT.yellow, 1.4, .26, .04, 0, 2.9, -4.75, false);
  } else if (kind === 'truck') {
    box(g, col, 2.3, 1.4, 2.2, 0, 1.3, -2.2);
    box(g, MAT.glass, 2.1, .75, .1, 0, 1.6, -3.32, false);
    box(g, MAT.yellow, 2.4, 1.8, 4.8, 0, 1.6, 1.4);
    wheels(1.05, [-2.2, 1.8, 3.0], .48);
    lights(.8, .9, -3.35, 3.85);
  } else if (kind === 'bike') {
    box(g, col, .22, .3, 1.2, 0, .7, 0);
    for (const z of [-.65, .65]) {
      const w = cyl(g, MAT.rubber, .3, .1, 0, .3, z, false);
      w.rotation.z = Math.PI / 2;
    }
    mesh(SPH, PAINTS[rnd() * 5 | 0], g, 0, 1.2, .1, .2, .36, .18, false);
    mesh(SPH, MAT.dark, g, 0, 1.66, 0, .17, .17, .17, false);
  } else {
    box(g, col, 1.8, .5, 4.1, 0, .65, 0);
    box(g, col, 1.78, .25, 1.2, 0, .98, -1.35);
    box(g, MAT.glass, 1.68, .55, 2.2, 0, 1.28, .25);
    box(g, col, 1.72, .08, 1.55, 0, 1.6, .3);
    for (const z of [-.7, .3, 1.3]) for (const x of [-.82, .82]) box(g, col, .06, .55, .08, x, 1.28, z, false);
    wheels(.86, [-1.35, 1.35]);
    lights(.6, .75, -2.07, 2.07);
  }

  merge(g);
  scene.add(g);
  return g;
}

export const traffic = Array.from({ length: 36 }, (_, i) => ({
  g: vehicle(i % 11 === 0 ? 'truck' : i % 9 === 0 ? 'bus' : i % 4 === 0 ? 'auto' : i % 7 === 3 ? 'bike' : 'car'),
  dir: i % 2 ? 1 : -1,
  lane: i % 4 < 2 ? 2.3 : 5.8, // Left-hand Indian traffic: dir=1 -> -lane, dir=-1 -> +lane
  baseV: 7 + rnd() * 7,
  v: 8,
  off: -250 + i * 17 + rnd() * 6
}));

export const flyCars = FLY.flatMap(f => [0, 1].map(i => ({
  g: vehicle(i ? 'car' : 'auto'),
  f,
  dir: i ? 1 : -1,
  p: rnd() * 300,
  v: 10 + rnd() * 5
})));

// City footpath pedestrians
export const cityPeds = Array.from({ length: 24 }, (_, i) => {
  const g = person();
  g.visible = false;
  scene.add(g);
  return {
    g,
    side: i % 2 ? 1 : -1,
    dir: i % 4 < 2 ? 1 : -1,
    off: -220 + i * 19,
    t: rnd() * 6,
    v: 1.1 + rnd() * .4
  };
});

export function updateCityTrafficAndPeds(dt, playerS, camS, nearDist, underTunnel) {
  const phase = (performance.now() / 1000) % 18;
  const redLight = phase >= 10;

  for (let i = 0; i < traffic.length; i++) {
    const t = traffic[i];
    const s = playerS + t.off;
    const h = height(s);
    const vis = h > 2.5 && Math.abs(s - RIVER) > 65 && underTunnel < .5 && Math.abs(s - camS) < nearDist;
    t.g.visible = vis;

    // Traffic signal stop & following distance
    let targetV = t.baseV;
    if (redLight && nearCross(s, 14)) targetV = 0;
    for (let j = 0; j < traffic.length; j++) {
      if (i === j) continue;
      const o = traffic[j];
      if (o.dir === t.dir && Math.abs(o.lane - t.lane) < 1.0) {
        const gap = (o.off - t.off) * t.dir;
        if (gap > 0 && gap < 10) targetV = Math.min(targetV, o.v * 0.7);
      }
    }
    t.v += (targetV - t.v) * Math.min(1, dt * 4);
    t.off += t.dir * t.v * dt;
    if (t.off > 360) t.off -= 600;
    if (t.off < -240) t.off += 600;

    if (vis) {
      const f = frame(s);
      t.g.position.set(f.x + t.dir * -t.lane, .09, -s);
      t.g.rotation.y = f.yaw + (t.dir > 0 ? 0 : Math.PI);
    }
  }

  for (const p of cityPeds) {
    p.off += p.dir * p.v * dt;
    if (p.off > 260) p.off -= 520;
    if (p.off < -260) p.off += 520;
    const s = playerS + p.off;
    const h = height(s);
    const vis = h > 2.5 && Math.abs(s - RIVER) > 65 && underTunnel < .5 && Math.abs(s - camS) < Math.min(280, nearDist);
    p.g.visible = vis;
    if (vis) {
      const f = frame(s);
      p.t += dt * 6;
      p.g.position.set(f.x + p.side * 10.2, .28, -s);
      p.g.rotation.y = f.yaw + (p.dir > 0 ? Math.PI : 0);
      setPersonPose(p.g, 'walk', p.t);
    }
  }
}
