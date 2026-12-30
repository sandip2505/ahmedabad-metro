import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { RIVER, STATIONS, orient } from '../config/route.js';
import { DOME, MAT, SPIRE, box, cyl, merge, mesh, std, tex } from '../engine/materials.js';

const sandstone = std(0xc98863, .85, .05);
const lawnMat = std(0x3b7d34, .95);
const stadiumMat = std(0xdbe2ea, .6, .2);

export let landmarks = [];
const landmarkGroup = new THREE.Group();
scene.add(landmarkGroup);

function addBoard(parent, title, sub, x, y, z) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex(512, 160, g => {
      g.fillStyle = '#0b1830';
      g.fillRect(0, 0, 512, 160);
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 6;
      g.strokeRect(4, 4, 504, 152);
      g.fillStyle = '#facc15';
      g.font = 'bold 30px system-ui';
      g.textAlign = 'center';
      g.fillText(title, 256, 56, 480);
      g.fillStyle = '#e2e8f0';
      g.font = '20px system-ui';
      g.fillText(sub, 256, 108, 480);
    }),
    toneMapped: false
  });
  box(parent, MAT.steel, .12, 2.2, .12, x, y + 1.1, z, false);
  const p = mesh(new THREE.PlaneGeometry(3.2, 1.0), mat, parent, x, y + 2.2, z + .1, 1, 1, 1, false);
  p.userData.keep = true;
}

export function rebuildLandmarks() {
  while (landmarkGroup.children.length) {
    const c = landmarkGroup.children[0];
    landmarkGroup.remove(c);
  }
  landmarks = [];

  // 1. Sabarmati Riverfront Promenade (when route crosses Sabarmati)
  if (RIVER > 0) {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const z = side * 66;
      box(g, MAT.paver, 360, .6, 10, 0, .4, z, false);
      box(g, lawnMat, 320, .2, 14, 0, .35, side * 78, false);
      for (let x = -120; x <= 120; x += 24) {
        cyl(g, MAT.steel, .08, 4.5, x, 2.7, z - side * 3, false);
        box(g, MAT.lamp, .5, .15, .3, x, 5.0, z - side * 3, false);
      }
    }
    addBoard(g, 'SABARMATI RIVERFRONT', 'Simplified Riverside Promenade Scenery', -16, .6, -62);
    merge(g);
    orient(g, RIVER, 0, 0);
    landmarkGroup.add(g);
    landmarks.push({ id: 'riverfront', name: 'Sabarmati Riverfront', s: RIVER - 62, x: -16, desc: 'Riverside promenade & ghats along Sabarmati River.' });
  }

  for (const st of STATIONS) {
    if (st.id === 'kankaria-east') {
      const g = new THREE.Group();
      cyl(g, MAT.water, 38, .3, 58, .15, 0, false);
      cyl(g, MAT.paver, 42, .25, 58, .05, 0, false);
      cyl(g, lawnMat, 9, .5, 58, .35, 0, false);
      mesh(DOME, MAT.stone, g, 58, 1.5, 0, 4, 4, 4, false);
      addBoard(g, 'KANKARIA LAKE', 'Simplified Lakefront & Nagina Wadi Scenery', 18, .2, 0);
      merge(g);
      orient(g, st.c, 0, 0);
      landmarkGroup.add(g);
      landmarks.push({ id: 'kankaria', name: 'Kankaria Lake', s: st.c, x: 16, desc: 'Historic circular lakefront & public promenade.' });
    } else if (st.id === 'kalupur') {
      const g = new THREE.Group();
      box(g, sandstone, 26, 12, 16, -42, 6, 0, true);
      for (const dz of [-8, 0, 8]) mesh(DOME, sandstone, g, -42, 12, dz, 3.2, 3.2, 3.2, false);
      box(g, sandstone, 4, 19, 4, -42, 9.5, 0, true);
      mesh(SPIRE, MAT.white, g, -42, 21, 0, 2, 5, 2, false);
      addBoard(g, 'AHMEDABAD JUNCTION', 'Kalupur Main Railway Terminus Area', -22, .2, 0);
      merge(g);
      orient(g, st.c, 0, 0);
      landmarkGroup.add(g);
      landmarks.push({ id: 'kalupur-rly', name: 'Ahmedabad Railway Station', s: st.c, x: -20, desc: 'Major Indian Railways junction adjacent to Kalupur Metro.' });
    } else if (st.id === 'gujarat-university') {
      const g = new THREE.Group();
      box(g, lawnMat, 44, .2, 48, 46, .1, 0, false);
      box(g, MAT.white, 20, 8, 14, 48, 4, 0, true);
      box(g, MAT.white, 5, 24, 5, 48, 12, 0, true);
      mesh(DOME, MAT.blue, g, 48, 24, 0, 2.5, 2.5, 2.5, false);
      addBoard(g, 'GUJARAT UNIVERSITY', 'Campus Tower & Green Lawns', 22, .2, 0);
      merge(g);
      orient(g, st.c, 0, 0);
      landmarkGroup.add(g);
      landmarks.push({ id: 'guj-uni', name: 'Gujarat University', s: st.c, x: 20, desc: 'University campus & landmark clock tower.' });
    } else if (st.id === 'motera-stadium') {
      const g = new THREE.Group();
      cyl(g, stadiumMat, 48, 16, 74, 8, 0, true);
      cyl(g, lawnMat, 34, 16.4, 74, 8, 0, false);
      for (let a = 0; a < 4; a++) {
        const ang = a * Math.PI / 2 + .4;
        const fx = 74 + Math.cos(ang) * 44;
        const fz = Math.sin(ang) * 44;
        cyl(g, MAT.steel, .8, 28, fx, 14, fz, false);
        box(g, MAT.lamp, 5, 2, 1.5, fx, 28, fz, false);
      }
      addBoard(g, 'NARENDRA MODI STADIUM', 'Motera Cricket Stadium Complex (Simplified)', 24, .2, 0);
      merge(g);
      orient(g, st.c, 0, 0);
      landmarkGroup.add(g);
      landmarks.push({ id: 'motera', name: 'Narendra Modi Stadium', s: st.c, x: 22, desc: 'Large cricket stadium complex near Motera Stadium Metro.' });
    } else if (st.id === 'gift-city') {
      const g = new THREE.Group();
      box(g, MAT.glass, 16, 52, 16, 48, 26, -12, true);
      box(g, MAT.glass, 14, 42, 14, 52, 21, 14, true);
      addBoard(g, 'GIFT CITY', 'Gujarat International Finance Tec-City Towers', 20, .2, 0);
      merge(g);
      orient(g, st.c, 0, 0);
      landmarkGroup.add(g);
      landmarks.push({ id: 'gift', name: 'GIFT City Business District', s: st.c, x: 18, desc: 'High-rise financial & business district.' });
    }
  }
}

rebuildLandmarks();
