import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { MAT, box, cyl, merge, mesh, std, tex } from '../engine/materials.js';

export const OCC_ORIGIN = new THREE.Vector3(-42, 12, -40);
export const occScreens = [];

const occGroup = new THREE.Group();
occGroup.position.copy(OCC_ORIGIN);
scene.add(occGroup);

const wallMat = std(0x111827, .8, .2);
const floorMat = std(0x1e293b, .65, .1);
const deskMat = std(0x283548, .5, .3);
const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

// Room shell (16m wide x 5m high x 12m deep)
box(occGroup, floorMat, 16, .2, 12, 0, 0, 0, false);
box(occGroup, wallMat, 16, .2, 12, 0, 5.0, 0, false);
box(occGroup, wallMat, 16, 5.0, .25, 0, 2.5, -6, false);
box(occGroup, wallMat, 16, 5.0, .25, 0, 2.5, 6, false);
box(occGroup, wallMat, .25, 5.0, 12, -8, 2.5, 0, false);
box(occGroup, wallMat, .25, 5.0, 12, 8, 2.5, 0, false);

// Overhead LED strips
for (const z of [-3, 0, 3]) {
  box(occGroup, MAT.lamp, 10, .06, .18, 0, 4.86, z, false);
}
box(occGroup, accentMat, 15.4, .06, .06, 0, 4.4, -5.82, false);

// 3 Large Multi-Screen Control Wall Displays
for (let i = 0; i < 3; i++) {
  const x = (i - 1) * 4.4;
  box(occGroup, MAT.black, 4.1, 2.35, .12, x, 2.8, -5.75, false);
  const t = tex(512, 256, ctx => {
    ctx.fillStyle = '#06101f';
    ctx.fillRect(0, 0, 512, 256);
  });
  const scr = mesh(
    new THREE.PlaneGeometry(3.9, 2.15),
    new THREE.MeshBasicMaterial({ map: t, toneMapped: false }),
    occGroup,
    x, 2.8, -5.68, 1, 1, 1, false
  );
  scr.userData.keep = true;
  occScreens.push(t);
}

// Dispatcher Workstations & Operator Chairs
for (const rowZ of [-1.8, 1.4]) {
  for (const dx of [-3.4, 0, 3.4]) {
    box(occGroup, deskMat, 2.4, .75, .9, dx, .38, rowZ, false);
    // Dual monitors on desk
    for (const mx of [-.45, .45]) {
      box(occGroup, MAT.black, .72, .45, .05, dx + mx, 1.02, rowZ - .22, false);
      box(occGroup, MAT.sky, .66, .38, .02, dx + mx, 1.02, rowZ - .19, false);
    }
    // Operator chair
    cyl(occGroup, MAT.dark, .18, .45, dx, .25, rowZ + .85, false);
    box(occGroup, MAT.blue, .52, .1, .5, dx, .5, rowZ + .85, false);
    box(occGroup, MAT.blue, .48, .65, .1, dx, .85, rowZ + 1.08, false);
  }
}

const occLight = new THREE.PointLight(0x93c5fd, 1.6, 22, 1.4);
occLight.position.set(0, 4.2, 0);
occGroup.add(occLight);

merge(occGroup);

export function updateOCCScreens(stats, activeAlerts) {
  const titles = ['NETWORK TELEMETRY', 'TRAIN & SIGNAL STATUS', 'INCIDENT & CCTV MONITOR'];
  occScreens.forEach((t, idx) => {
    const { g, c } = t.userData;
    g.fillStyle = '#050d1a';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#1d4ed8';
    g.lineWidth = 4;
    g.strokeRect(4, 4, c.width - 8, c.height - 8);

    g.fillStyle = '#38bdf8';
    g.font = 'bold 22px system-ui';
    g.fillText(titles[idx], 22, 38);

    g.fillStyle = '#e2e8f0';
    g.font = '18px ui-monospace,monospace';
    if (idx === 0) {
      g.fillText(`ACTIVE TRAINS : ${stats.activeTrains}`, 22, 82);
      g.fillText(`ON-TIME PERF  : ${stats.onTimePct}%`, 22, 114);
      g.fillText(`AVG SPEED     : ${stats.avgSpeedKmh} km/h`, 22, 146);
      g.fillText(`BLOCK OCC     : ${stats.occupancyPct}%`, 22, 178);
      g.fillText(`TOTAL PAX     : ${stats.totalPax}`, 22, 210);
    } else if (idx === 1) {
      g.fillText(`DELAYED TRAINS: ${stats.delayedTrains}`, 22, 82);
      g.fillText(`ACTIVE ALERTS : ${stats.activeAlerts}`, 22, 114);
      g.fillStyle = '#5fd68a';
      g.fillText(`SIMULATED OCC SIGNALLING OK`, 22, 160);
    } else {
      const top = activeAlerts.slice(0, 4);
      if (!top.length) {
        g.fillStyle = '#5fd68a';
        g.fillText('NO ACTIVE INCIDENTS', 22, 95);
      } else {
        top.forEach((a, k) => {
          g.fillStyle = a.severity === 'CRITICAL' ? '#ff5d5d' : '#ffc94d';
          g.fillText(`[${a.severity}] ${a.desc.slice(0, 34)}`, 22, 82 + k * 36);
        });
      }
    }
    t.needsUpdate = true;
  });
}
