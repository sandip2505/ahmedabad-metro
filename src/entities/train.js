import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { smooth } from '../config/route.js';
import { BOX, MAT, SPH, box, cyl, glow, merge, mesh, plane, rnd, std, tex } from '../engine/materials.js';
import { driver, person, setPersonPose } from './person.js';

function body(parent, z0, z1) { // rounded cross-section shell
  const s = new THREE.Shape();
  s.moveTo(-1.3, 1);
  s.lineTo(1.3, 1);
  s.quadraticCurveTo(1.45, 1, 1.45, 1.2);
  s.lineTo(1.45, 3.25);
  s.quadraticCurveTo(1.43, 3.82, .7, 3.9);
  s.lineTo(-.7, 3.9);
  s.quadraticCurveTo(-1.43, 3.82, -1.45, 3.25);
  s.lineTo(-1.45, 1.2);
  s.quadraticCurveTo(-1.45, 1, -1.3, 1);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }), MAT.white);
  m.position.z = z0;
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
}

/* lofted streamlined nose; faces -Z, joins the shell at z=-8.4 */
const halfW = y => y < 1.25 ? 1.3 + .15 * smooth((y - 1) / .25) : y <= 3.2 ? 1.45 : 1.45 - .75 * Math.pow((y - 3.2) / .7, 2.2);
const frontZ = (u, y) => -10.25 + (y > 1.9 ? .36 * Math.pow(y - 1.9, 1.35) : .12 * Math.pow((1.9 - y) / .9, 2)) + .55 * Math.pow(Math.abs(u), 4);
const NX = 40;
const NY = 44;
const yAt = j => 1 + 2.9 * j / NY;
const uAt = i => -1 + 2 * i / NX;

function sheet(cells, lift = 0) { // part of the front surface made of the chosen grid cells
  const pos = [];
  const v = (i, j) => {
    const y = yAt(j);
    const u = uAt(i);
    pos.push(u * halfW(y), y, frontZ(u, y) - lift);
  };
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NY; j++) {
      if (cells((uAt(i) + uAt(i + 1)) / 2, (yAt(j) + yAt(j + 1)) / 2)) {
        v(i, j);
        v(i, j + 1);
        v(i + 1, j);
        v(i + 1, j);
        v(i, j + 1);
        v(i + 1, j + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.computeVertexNormals();
  return g;
}

function sideSkin() { // connects the edge of the front surface back to the shell
  const loop = [];
  for (let j = 0; j <= NY; j++) loop.push([1, yAt(j)]);
  for (let i = NX; i >= 0; i--) loop.push([uAt(i), 3.9]);
  for (let j = NY; j >= 0; j--) loop.push([-1, yAt(j)]);
  for (let i = 0; i <= NX; i++) loop.push([uAt(i), 1]);

  const pos = [];
  const idx = [];
  const R = 8;
  loop.forEach(([u, y], n) => {
    const x = u * halfW(y);
    const z = frontZ(u, y);
    for (let k = 0; k <= R; k++) pos.push(x, y, z + (-8.4 - z) * k / R);
    if (n) {
      for (let k = 0; k < R; k++) {
        const a = (n - 1) * (R + 1) + k;
        const b = n * (R + 1) + k;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

const inWin = (u, y) => y > 2.12 && y < 3.46 && Math.abs(u) < .84 - .1 * smooth((y - 3) / .46);
const GEO = {
  shell: sheet((u, y) => !inWin(u, y)),
  glass: sheet(inWin, .005),
  band: sheet((u, y) => y > 1.28 && y < 1.95, .012),
  stripe: sheet((u, y) => y > 1.95 && y < 2.06, .014),
  surround: sheet((u, y) => y > 2.04 && y < 3.62 && Math.abs(u) < .92 && !inWin(u, y), .016),
  chin: sheet((u, y) => y < 1.22, .012),
  skin: sideSkin()
};

const two = m => {
  const c = m.clone();
  c.side = THREE.DoubleSide;
  return c;
};
export const NM = {
  white: two(MAT.white),
  blue: two(MAT.blue),
  sky: two(MAT.sky),
  black: two(MAT.black),
  dark: two(MAT.dark)
};

const TORUS = new THREE.TorusGeometry(1, .16, 6, 16);
const destMat = new THREE.MeshBasicMaterial({
  map: tex(512, 76, g => {
    g.fillStyle = '#06080c';
    g.fillRect(0, 0, 512, 76);
    g.fillStyle = '#ffb21f';
    g.font = 'bold 40px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('થલતેજ ગામ · THALTEJ GAM', 256, 40, 500);
  }),
  toneMapped: false
});
const nameMat = new THREE.MeshBasicMaterial({
  map: tex(512, 64, g => {
    g.fillStyle = '#0b4f9e';
    g.font = 'bold 34px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('અમદાવાદ મેટ્રો  AHMEDABAD METRO', 256, 34, 500);
  }),
  transparent: true,
  depthWrite: false
});

function nose(parent, lampMat, tailMat, withDriver) {
  const g = new THREE.Group();
  parent.add(g);
  for (const [geo, m] of [
    [GEO.shell, NM.white],
    [GEO.skin, NM.white],
    [GEO.band, NM.blue],
    [GEO.stripe, NM.sky],
    [GEO.surround, NM.black],
    [GEO.chin, NM.dark]
  ]) mesh(geo, m, g);

  mesh(GEO.glass, MAT.screen, g, 0, 0, 0, 1, 1, 1, false);
  box(g, MAT.dark, 2.7, 2.7, .08, 0, 2.4, -8.38);
  box(g, MAT.dark, 2.2, .55, .6, 0, 1.9, -9.55, false);
  box(g, MAT.black, .6, .8, .15, -.45, 2.2, -8.7, false);

  if (withDriver) {
    const p = driver();
    p.position.set(-.45, 1.05, -9);
    p.scale.setScalar(.95);
    g.add(p);
    box(g, MAT.lampG, .5, .04, .2, .1, 2.2, -9.5, false);
  }

  for (const x of [-.35, .35]) {
    const w = box(g, MAT.black, .025, .8, .02, x, 2.55, frontZ(x / 1.45, 2.55) - .04, false);
    w.rotation.z = x < 0 ? -.5 : .5;
    w.rotation.x = .42;
  }
  box(g, MAT.black, 1.5, .26, .08, 0, 3.66, frontZ(0, 3.66) - .02, false);
  plane(g, destMat, 1.4, .21, 0, 3.66, frontZ(0, 3.66) - .07, Math.PI);

  for (const s of [-1, 1]) {
    const x = s * .98;
    const z = frontZ(x / 1.45, 1.6);
    box(g, MAT.black, .62, .3, .08, x, 1.6, z - .01, false);
    for (const d of [-.14, .14]) {
      mesh(SPH, lampMat, g, x + d, 1.6, frontZ((x + d) / 1.45, 1.6) - .06, .095, .095, .05, false);
      mesh(TORUS, MAT.steel, g, x + d, 1.6, frontZ((x + d) / 1.45, 1.6) - .07, .11, .11, .11, false);
    }
    box(g, tailMat, .3, .07, .05, x, 1.38, frontZ(x / 1.45, 1.38) - .06, false);
    box(g, MAT.black, .06, .45, .14, s * 1.55, 2.7, -9.2, false);
    box(g, MAT.black, .16, .06, .06, s * 1.5, 2.9, -9.2, false);
  }

  box(g, MAT.dark, 2.35, .45, .7, 0, .72, -9.6);
  for (const x of [-.55, .55]) box(g, MAT.steel, .3, .14, .3, x, .7, -10.02, false);
  cyl(g, MAT.steel, .11, .8, 0, .82, -10.15).rotation.x = Math.PI / 2;
  box(g, MAT.dark, .42, .26, .2, 0, .82, -10.55, false);
  for (const x of [-.85, .85]) box(g, MAT.black, .08, .6, .08, x, .55, -10, false);
  return g;
}

/* passenger windows: tinted semi-transparent glass so interior passengers are visible */
export const winMat = new THREE.MeshStandardMaterial({
  color: 0x2a4562,
  roughness: .06,
  metalness: .7,
  transparent: true,
  opacity: .36,
  envMapIntensity: 1.5,
  depthWrite: false
});

export const headMat = glow(0xfff6dd, 3.5);
const rearMat = glow(0xfff6dd, .1);
export const tailOn = glow(0xff2a1a, 3);
const tailOff = glow(0x7a0d06, .15);

const coachIdMats = ['C1', 'C2', 'C3'].map(c => new THREE.MeshBasicMaterial({
  map: tex(256, 64, g => {
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#eaf2ff';
    g.font = 'bold 30px ui-monospace,monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`AM-101 · ${c}`, 128, 34);
  }),
  toneMapped: false
}));

const routeMapMat = new THREE.MeshBasicMaterial({
  map: tex(512, 96, g => {
    g.fillStyle = '#f8fafc';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#0b57c4';
    g.fillRect(20, 44, 472, 10);
    for (let x = 28; x < 490; x += 32) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x, 49, 7, 0, 7);
      g.fill();
      g.strokeStyle = '#0b57c4';
      g.lineWidth = 3;
      g.stroke();
    }
  }),
  toneMapped: false
});

export const DOOR_Z = [-6.9, -2.3, 2.3, 6.9];

const leafProto = [1, -1].map(h => {
  const g = new THREE.Group();
  box(g, MAT.white, .045, 2.08, .69, 0, 0, 0, false);
  box(g, MAT.blue, .052, .42, .69, 0, -.73, 0, false);
  box(g, MAT.sky, .054, .08, .69, 0, -.45, 0, false);
  box(g, MAT.black, .056, 1.02, .54, 0, .3, 0, false);
  box(g, winMat, .062, .92, .44, 0, .3, 0, false);
  box(g, MAT.black, .052, 2.08, .03, 0, 0, -h * .335, false);
  box(g, MAT.steel, .07, .22, .03, 0, -.1, -h * .26, false);
  merge(g);
  return g;
});

function makeCar(k) {
  const g = new THREE.Group();
  const doors = [];
  const ext = new THREE.Group();
  const run = new THREE.Group();
  const wheels = [];
  const doorIndMat = MAT.sigY.clone();
  g.add(ext, run);

  const front = k === 0;
  const rear = k === 2;
  const z0 = front ? -8.4 : -9.9;
  const z1 = rear ? 8.4 : 9.9;

  body(ext, z0, z1);
  if (front) nose(ext, headMat, tailOff, true);
  if (rear) {
    const t = new THREE.Group();
    t.rotation.y = Math.PI;
    ext.add(t);
    nose(t, rearMat, tailOn, false);
  }

  const mid = (z0 + z1) / 2;
  const len = z1 - z0;

  for (const side of [-1, 1]) {
    const x = side * 1.46;
    const ry = side * Math.PI / 2;
    box(ext, MAT.blue, .02, .46, len, x, 1.45, mid, false);
    box(ext, MAT.sky, .028, .08, len, x, 1.74, mid, false);
    box(ext, MAT.blue, .022, .16, len, x, 3.3, mid, false);
    box(ext, MAT.dark, .024, .1, len, x, 1.08, mid, false);
    box(ext, MAT.steel, .05, .05, len, x, 3.46, mid, false);

    for (const [z, w] of [[-4.6, 2.7], [0, 2.7], [4.6, 2.7], [-8.75, 1.2], [8.75, 1.2]]) {
      if ((front && z < -8) || (rear && z > 8)) continue;
      box(ext, MAT.black, .03, 1.14, w + .16, x, 2.48, z, false);
      box(ext, winMat, .05, .98, w, x, 2.48, z, false);
      box(ext, MAT.black, .056, .98, .05, x, 2.48, z, false);
      box(ext, MAT.black, .056, .04, w, x, 2.74, z, false);
    }

    plane(ext, nameMat, 3.4, .42, side * 1.475, 1.45, 0, ry);
    plane(ext, coachIdMats[k], 1.25, .28, side * 1.475, 1.45, 5.2, ry);
    // Interior route map strip above windows
    plane(ext, routeMapMat, 2.5, .36, side * 1.38, 3.12, 0, -ry);

    for (const z of DOOR_Z) {
      box(ext, MAT.interior, .02, 2.05, 1.38, side * 1.455, 2.18, z, false);
      cyl(ext, MAT.steel, .025, 2.05, side * 1.47, 2.18, z, false);
      box(ext, MAT.lamp, .03, .08, 1.3, side * 1.465, 3.1, z, false);
      box(ext, MAT.dark, .04, .07, 1.55, side * 1.485, 3.28, z, false);
      box(ext, MAT.steel, .07, .05, 1.5, side * 1.47, 1.1, z, false);
      for (const d of [-.73, .73]) box(ext, MAT.dark, .035, 2.15, .06, side * 1.48, 2.18, z + d, false);
      box(ext, doorIndMat, .03, .07, .12, side * 1.48, 3.4, z, false);
      for (const h of [-1, 1]) {
        const leaf = leafProto[h > 0 ? 0 : 1].clone();
        leaf.position.set(side * 1.5, 2.18, z + h * .35);
        ext.add(leaf);
        leaf.userData.keep = true;
        doors.push({ leaf, side, base: z + h * .35, h });
      }
    }
  }

  /* roof: air conditioning, vents and ribs */
  for (const z of [-4, 4]) {
    box(ext, MAT.steel, 1.9, .26, 3.2, 0, 4, z);
    for (let i = -1.3; i <= 1.3; i += .26) box(ext, MAT.dark, 1.6, .02, .08, 0, 4.14, z + i, false);
    for (const d of [-.9, .9]) cyl(ext, MAT.black, .34, .04, 0, 4.15, z + d, false);
  }
  box(ext, MAT.steel, .9, .14, 3, 0, 3.95, 0);
  for (const x of [-.92, .92]) box(ext, MAT.steel, .05, .05, len, x, 3.86, mid, false);

  /* saloon interior: floor, longitudinal benches, handrails, hanging straps & PIDS */
  box(ext, MAT.floor, 2.5, .05, len - .6, 0, 1.12, mid, false);
  box(ext, MAT.lamp, .32, .03, len - 1.2, 0, 3.62, mid, false);
  // Suspended interior PIDS & emergency board
  box(ext, MAT.black, .95, .26, .08, 0, 3.35, 0, false);
  plane(ext, destMat, .88, .19, 0, 3.35, .045, 0);
  plane(ext, destMat, .88, .19, 0, 3.35, -.045, Math.PI);
  for (const s of [-1, 1]) {
    for (const bz of [-4.6, 0, 4.6]) {
      if ((front && bz < -7) || (rear && bz > 7)) continue;
      box(ext, MAT.blue, .46, .08, 2.4, s * 1.14, 1.54, bz, false); // seat bench
      box(ext, MAT.blue, .08, .48, 2.4, s * 1.34, 1.8, bz, false);  // backrest
      box(ext, MAT.steel, .46, .16, .05, s * 1.14, 1.66, bz - 1.18, false); // armrest
      box(ext, MAT.steel, .46, .16, .05, s * 1.14, 1.66, bz + 1.18, false);
    }
    cyl(ext, MAT.steel, .022, len - 1.6, s * .48, 3.12, mid, false).rotation.x = Math.PI / 2; // overhead rail
    for (let sz = -6.5; sz <= 6.5; sz += 1.3) {
      if ((front && sz < -7.2) || (rear && sz > 7.2)) continue;
      box(ext, MAT.dark, .02, .18, .02, s * .48, 3.02, sz, false); // strap
      box(ext, MAT.yellow, .03, .09, .09, s * .48, 2.89, sz, false); // grab handle
    }
    for (const pz of [-5.8, -1.2, 1.2, 5.8]) {
      if ((front && pz < -7.5) || (rear && pz > 7.5)) continue;
      cyl(ext, MAT.steel, .022, 2.45, s * .48, 2.35, pz, false); // vertical stanchion
    }
  }

  /* underframe equipment */
  box(ext, MAT.dark, 2.3, .2, len - .4, 0, .95, mid, false);
  for (const [z, d, w] of [[-2.9, 1.9, 2.2], [-.4, 2.4, 2.5], [2.6, 2.2, 2.1]]) {
    box(ext, MAT.dark, w, .55, d, 0, .62, z);
    for (const s of [-1, 1]) {
      for (let i = -d / 2 + .2; i < d / 2; i += .22) box(ext, MAT.black, .03, .38, .08, s * (w / 2 + .01), .62, z + i, false);
      box(ext, MAT.steel, .04, .06, d, s * (w / 2 + .02), .86, z, false);
    }
  }
  for (const x of [-.8, .8]) {
    const t = cyl(ext, MAT.steel, .17, 1.6, x, .6, 4.4, false);
    t.rotation.x = Math.PI / 2;
  }

  /* bogies with turning wheels */
  for (const z of [-6.6, 6.6]) {
    box(run, MAT.dark, 1.5, .22, 3.1, 0, .72, z);
    box(run, MAT.dark, 2.5, .24, .5, 0, .8, z);
    for (const x of [-.98, .98]) {
      box(run, MAT.rust, .14, .2, 3.1, x, .55, z, false);
      cyl(run, MAT.black, .2, .28, x, .86, z, false);
      for (const dz of [-1.1, 1.1]) {
        box(run, MAT.steel, .16, .24, .34, x, .43, z + dz, false);
        cyl(run, MAT.steel, .08, .24, x, .68, z + dz, false);
      }
    }
    box(run, MAT.black, .12, .1, 1.3, 1.18, .2, z, false);
    for (const dz of [-1.1, 1.1]) {
      const axle = new THREE.Group();
      axle.position.set(0, .43, z + dz);
      run.add(axle);
      axle.userData.keep = true;
      wheels.push(axle);
      for (const x of [-.72, .72]) {
        const w = cyl(axle, MAT.wheel, .42, .13, x, 0, 0, false);
        w.rotation.z = Math.PI / 2;
        const f = cyl(axle, MAT.wheel, .46, .035, x - Math.sign(x) * .08, 0, 0, false);
        f.rotation.z = Math.PI / 2;
        for (let a = 0; a < 3; a++) {
          const sp = box(axle, MAT.dark, .02, .6, .09, x + Math.sign(x) * .072, 0, 0, false);
          sp.rotation.x = a * Math.PI / 3;
        }
      }
      cyl(axle, MAT.rust, .08, 1.6, 0, 0, 0, false).rotation.z = Math.PI / 2;
      merge(axle);
    }
  }

  merge(ext);
  merge(run);
  scene.add(g);
  return { g, doors, ext, wheels, doorIndMat };
}

export const cars = [0, 1, 2].map(makeCar);

/* Visible 3D interior passengers (seated & standing holding handrails) */
export const interiorSeated = [];
export const interiorStanding = [];
for (let k = 0; k < 3; k++) {
  const carExt = cars[k].ext;
  for (const bz of [-4.6, 0, 4.6]) {
    if ((k === 0 && bz < -7) || (k === 2 && bz > 7)) continue;
    for (const s of [-1, 1]) {
      for (const dz of [-.65, .65]) {
        const p = person();
        p.position.set(s * 1.02, 1.08, bz + dz);
        p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
        setPersonPose(p, 'sit');
        p.visible = false;
        p.userData.keep = true;
        carExt.add(p);
        interiorSeated.push(p);
      }
    }
  }
  for (const pz of [-5.8, -3.5, -1.2, 1.2, 3.5, 5.8]) {
    if ((k === 0 && pz < -7.5) || (k === 2 && pz > 7.5)) continue;
    for (const s of [-1, 1]) {
      const p = person();
      p.position.set(s * .35, 1.14, pz);
      p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      setPersonPose(p, 'hold');
      p.visible = false;
      p.userData.keep = true;
      carExt.add(p);
      interiorStanding.push(p);
    }
  }
}

export function syncInteriorPassengers(sittingCount, standingCount, seatsTotal = 72, standingTotal = 108) {
  const visSit = Math.round((sittingCount / Math.max(1, seatsTotal)) * interiorSeated.length);
  const visStand = Math.round((standingCount / Math.max(1, standingTotal)) * interiorStanding.length);
  interiorSeated.forEach((p, i) => { p.visible = i < visSit; });
  interiorStanding.forEach((p, i) => { p.visible = i < visStand; });
}

/* flexible gangways between coaches */
export const bellows = [0, 1].map(() => {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const big = i % 2;
    box(g, MAT.rubber, big ? 2.5 : 2.3, big ? 2.6 : 2.4, .13, 0, 0, -.43 + i * .143, false);
  }
  merge(g);
  scene.add(g);
  return g;
});

export const spot = new THREE.SpotLight(0xfff2d8, 500, 170, .34, .55, 1.35);
spot.position.set(0, 1.6, -10.6);
spot.target.position.set(0, 0, -60);
cars[0].g.add(spot, spot.target);

export const cabLight = new THREE.PointLight(0xffe2b8, 0, 30, 1.5);
cabLight.position.set(0, 5, 4);
cars[1].g.add(cabLight);

export const cabDomeLight = new THREE.PointLight(0xdcebff, 1.8, 6, 1.5);
cabDomeLight.position.set(0, 3.65, -8.8);
cars[0].g.add(cabDomeLight);

/* cab interior (shown in driver view) */
export const cabin = new THREE.Group();
cars[0].g.add(cabin);
export const dashT = tex(1024, 384, () => {});
export const cabButtons = [];
export const cabWipers = [];
export const cabControls = {};
export const cabLamps = {};

(() => {
  const trim = std(0x232a35, .72, .25);
  const desk = std(0x2e3644, .52, .35);
  const steelMat = std(0x8893a0, .3, .8, {});
  const seatMat = std(0x1e2b3c, .82, .1);
  const btn = (parent, mat, w, h, d, x, y, z, action, labelText) => {
    const m = box(parent, mat, w, h, d, x, y, z, false);
    if (action) {
      m.userData.cabAction = action;
      m.userData.cabLabel = labelText || action;
      cabButtons.push(m);
    }
    return m;
  };
  const led = (parent, color, x, y, z, rx = 0) => {
    const m = new THREE.MeshBasicMaterial({ color });
    const q = mesh(BOX, m, parent, x, y, z, .038, .02, .024, false);
    q.rotation.x = rx;
    return m;
  };

  // Floor, rear bulkhead & cab ceiling
  box(cabin, MAT.dark, 2.86, .1, 3.4, 0, 1.08, -8.4, false);
  box(cabin, trim, 2.86, 2.8, .12, 0, 2.48, -7.25, false); // rear bulkhead
  box(cabin, MAT.dark, .95, 2.1, .06, .35, 2.15, -7.2, false); // cab door
  box(cabin, trim, 2.86, .14, 3.0, 0, 3.88, -8.45, false); // ceiling
  box(cabin, MAT.lamp, .65, .03, .18, 0, 3.8, -8.85, false); // dome light fixture

  // Side walls with large side windows
  for (const s of [-1, 1]) {
    const x = s * 1.4;
    box(cabin, trim, .08, .98, 2.9, x, 1.58, -8.45, false); // lower side wall
    box(cabin, trim, .08, .36, 2.9, x, 3.68, -8.45, false); // upper header
    box(cabin, trim, .12, 2.0, .16, x, 2.7, -7.35, false);  // B-pillar
    box(cabin, trim, .11, 2.15, .14, x * .97, 2.85, -9.62, false); // A-pillar
    box(cabin, MAT.winGlass, .02, 1.45, 2.1, x, 2.78, -8.48, false); // side window glass
    box(cabin, MAT.black, .06, .06, 2.15, x * .98, 2.06, -8.48, false); // sill
  }

  // Front windshield frame, sun visor & destination housing
  box(cabin, trim, 2.82, .26, .32, 0, 3.74, -9.55, false); // top header
  box(cabin, MAT.dark, 2.55, .16, .06, 0, 3.6, -9.68, false); // sun visor
  box(cabin, MAT.winGlass, 2.66, 1.42, .02, 0, 2.92, -9.75, false).rotation.x = -.18; // windshield

  // Animated 3D windshield wipers
  for (const x of [-.48, .48]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 2.26, -9.66);
    pivot.rotation.x = -.18;
    cabin.add(pivot);
    box(pivot, MAT.black, .022, .62, .02, 0, .31, 0, false);
    box(pivot, MAT.rubber, .018, .48, .016, .015, .42, -.01, false);
    cabWipers.push(pivot);
  }

  // Ergonomic Metro Driver Seat (positioned slightly behind eye level)
  const seat = new THREE.Group();
  seat.position.set(-.25, 1.12, -8.05);
  cabin.add(seat);
  cyl(seat, MAT.dark, .14, .42, 0, .21, 0, false); // pedestal
  box(seat, seatMat, .54, .12, .52, 0, .46, 0, false); // cushion
  const back = box(seat, seatMat, .5, .74, .12, 0, .86, .24, false);
  back.rotation.x = .08;
  box(seat, seatMat, .32, .22, .1, 0, 1.32, .27, false); // headrest
  for (const ax of [-.3, .3]) box(seat, MAT.black, .07, .05, .38, ax, .68, .02, false); // armrests

  // Wraparound Control Desk
  const dk = new THREE.Group();
  dk.position.y = .42;
  cabin.add(dk);

  // Desk base & main sloped fascia
  box(dk, desk, 2.74, .56, .82, 0, 1.72, -9.32, false);
  const top = box(dk, trim, 2.76, .07, .88, 0, 2.04, -9.24, false);
  top.rotation.x = .18;

  // Center Digital TOD (Train Operator Display)
  const scrFrame = box(dk, MAT.black, .98, .04, .42, 0, 2.13, -9.18, false);
  scrFrame.rotation.x = -.68;
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(.92, .35),
    new THREE.MeshBasicMaterial({ map: dashT, toneMapped: false })
  );
  scr.position.set(0, 2.165, -9.165);
  scr.rotation.x = -.89;
  dk.add(scr);

  // Signal & Warning Annunciator Panel (above TOD)
  const warnPanel = box(dk, MAT.black, .86, .04, .12, 0, 2.27, -9.34, false);
  warnPanel.rotation.x = .42;
  cabLamps.sigG = led(dk, 0x1dff6a, -.32, 2.295, -9.33, .42);
  cabLamps.sigY = led(dk, 0xffb300, -.24, 2.295, -9.33, .42);
  cabLamps.sigR = led(dk, 0xff1e1e, -.16, 2.295, -9.33, .42);
  cabLamps.over = led(dk, 0xff2a2a, -.02, 2.295, -9.33, .42);
  cabLamps.door = led(dk, 0xffc94d, .08, 2.295, -9.33, .42);
  cabLamps.emg = led(dk, 0xff1e1e, .18, 2.295, -9.33, .42);
  cabLamps.low = led(dk, 0x4da6ff, .28, 2.295, -9.33, .42);
  cabLamps.stop = led(dk, 0x1dff6a, .36, 2.295, -9.33, .42);

  // Left Wing: Reverser, Parking Brake, Door Controls, Wiper & Headlight Switches
  const lw = box(dk, MAT.black, .66, .03, .36, -.88, 2.09, -9.18, false);
  lw.rotation.x = .18;

  // Reverser Lever (rotates with S.reverser)
  box(dk, steelMat, .1, .03, .16, -1.06, 2.11, -9.2, false);
  const revPivot = new THREE.Group();
  revPivot.position.set(-1.06, 2.12, -9.2);
  dk.add(revPivot);
  cyl(revPivot, steelMat, .016, .16, 0, .08, 0, false);
  btn(revPivot, MAT.black, .07, .035, .04, 0, .16, 0, 'revCycle', 'Reverser (F/N/R)');
  cabControls.reverserLever = revPivot;

  // Clickable Left Console Buttons
  btn(dk, MAT.lampG, .075, .03, .06, -.86, 2.11, -9.26, 'start', 'START Systems');
  btn(dk, MAT.red, .075, .03, .06, -.76, 2.11, -9.26, 'stop', 'STOP Systems');
  btn(dk, MAT.sky, .075, .03, .06, -.86, 2.12, -9.15, 'doorOpen', 'DOOR OPEN (E)');
  btn(dk, MAT.yellow, .075, .03, .06, -.76, 2.12, -9.15, 'doorClose', 'DOOR CLOSE (Q)');
  btn(dk, MAT.white, .065, .03, .055, -.86, 2.13, -9.05, 'headlight', 'HEADLIGHT (F)');
  btn(dk, MAT.blue, .065, .03, .055, -.76, 2.13, -9.05, 'wiper', 'WIPER (V)');
  btn(dk, MAT.red, .08, .035, .06, -.66, 2.12, -9.15, 'parkBrk', 'PARK BRAKE (B)');

  // Right Wing: Master Controller (Traction/Brake), Horn, Camera, Emergency Brake Mushroom
  const rw = box(dk, MAT.black, .7, .03, .38, .88, 2.09, -9.18, false);
  rw.rotation.x = .18;

  // Master Controller Gate & Lever (rotates with S.notch)
  box(dk, steelMat, .14, .03, .26, .74, 2.11, -9.18, false);
  const mcPivot = new THREE.Group();
  mcPivot.position.set(.74, 2.12, -9.18);
  dk.add(mcPivot);
  cyl(mcPivot, steelMat, .02, .22, 0, .11, 0, false);
  btn(mcPivot, MAT.black, .12, .045, .055, 0, .23, 0, 'notchUp', 'Traction + (W)');
  cabControls.masterLever = mcPivot;

  // Horn, Camera, Brake Notch- buttons
  btn(dk, MAT.yellow, .08, .035, .06, .95, 2.12, -9.08, 'horn', 'HORN (H)');
  btn(dk, steelMat, .075, .03, .06, 1.07, 2.12, -9.08, 'camera', 'CAMERA (C)');
  btn(dk, MAT.steel, .06, .03, .05, .95, 2.11, -9.24, 'notchDown', 'Brake / Notch - (S)');

  // Big Red Emergency Brake Mushroom Button on Yellow Collar
  cyl(dk, MAT.yellow, .075, .025, 1.08, 2.1, -9.22, false);
  const emgBtn = cyl(dk, MAT.red, .055, .045, 1.08, 2.13, -9.22, false);
  emgBtn.userData.cabAction = 'emg';
  emgBtn.userData.cabLabel = 'EMERGENCY BRAKE (Space)';
  cabButtons.push(emgBtn);

  // Radio Communication Panel (far right)
  box(dk, trim, .24, .18, .22, 1.24, 2.13, -9.18, false);
  box(dk, MAT.lampG, .08, .02, .04, 1.24, 2.22, -9.22, false); // radio screen
  box(dk, MAT.black, .07, .05, .14, 1.24, 2.23, -9.12, false); // handset
})();
cabin.visible = false;
