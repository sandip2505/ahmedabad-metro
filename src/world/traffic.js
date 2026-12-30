import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { MAT, PAINTS, SPH, box, cyl, merge, mesh, rnd } from '../engine/materials.js';
import { FLY } from './city.js';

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

export const traffic = Array.from({ length: 30 }, (_, i) => ({
  g: vehicle(i % 9 === 0 ? 'bus' : i % 4 === 0 ? 'auto' : i % 7 === 3 ? 'bike' : 'car'),
  dir: i % 2 ? 1 : -1,
  lane: i % 4 < 2 ? 2.3 : 5.8,
  v: 7 + rnd() * 7,
  off: -250 + i * 20 + rnd() * 10
}));

export const flyCars = FLY.flatMap(f => [0, 1].map(i => ({
  g: vehicle(i ? 'car' : 'auto'),
  f,
  dir: i ? 1 : -1,
  p: rnd() * 300,
  v: 10 + rnd() * 5
})));
