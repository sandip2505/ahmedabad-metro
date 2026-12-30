import { THREE } from '../engine/three.js';
import { scene } from '../engine/renderer.js';
import { halfGap, world } from '../config/route.js';
import { settings } from '../config/settings.js';
import { S } from './state.js';

const MAX_PARTICLES = 120;
const geo = new THREE.BufferGeometry();
const pos = new Float32Array(MAX_PARTICLES * 3);
const col = new Float32Array(MAX_PARTICLES * 3);
const vel = new Float32Array(MAX_PARTICLES * 3);
const life = new Float32Array(MAX_PARTICLES);

geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

const mat = new THREE.PointsMaterial({
  size: 0.16,
  vertexColors: true,
  transparent: true,
  opacity: 0.85,
  depthWrite: false
});

export const vfxPoints = new THREE.Points(geo, mat);
vfxPoints.frustumCulled = false;
scene.add(vfxPoints);

let cursor = 0;

function spawnParticle(p, vx, vy, vz, r, g, b, maxLife) {
  const i = cursor;
  cursor = (cursor + 1) % MAX_PARTICLES;
  pos[i * 3] = p.x;
  pos[i * 3 + 1] = p.y;
  pos[i * 3 + 2] = p.z;
  vel[i * 3] = vx;
  vel[i * 3 + 1] = vy;
  vel[i * 3 + 2] = vz;
  col[i * 3] = r;
  col[i * 3 + 1] = g;
  col[i * 3 + 2] = b;
  life[i] = maxLife;
}

export function stepVFX(dt) {
  if (!settings.motionFx || S.mode === 'menu' || S.mode === 'occ' || S.paused) {
    vfxPoints.visible = false;
    return;
  }
  vfxPoints.visible = true;

  // Emit subtle braking sparks when braking hard at speed
  if ((S.brk > 0.65 || S.emg) && S.v > 4.0) {
    for (let k = 0; k < 2; k++) {
      const bogieS = S.s - 10 - k * 20.4;
      const side = Math.random() < 0.5 ? -0.72 : 0.72;
      const p = world(bogieS, -halfGap(bogieS) + side, 0.12);
      spawnParticle(
        p,
        (Math.random() - 0.5) * 2.2,
        0.6 + Math.random() * 1.4,
        (Math.random() - 0.5) * 2.2,
        1.0, 0.68, 0.2,
        0.28 + Math.random() * 0.15
      );
    }
  } else if (S.v > 12 && Math.random() < 0.35) {
    // Subtle wheel/track dust at speed
    const bogieS = S.s - 50;
    const p = world(bogieS, -halfGap(bogieS) + (Math.random() - 0.5) * 1.2, 0.15);
    spawnParticle(
      p,
      (Math.random() - 0.5) * 0.8,
      0.3 + Math.random() * 0.5,
      (Math.random() - 0.5) * 0.8,
      0.72, 0.68, 0.62,
      0.45
    );
  }

  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (life[i] <= 0) {
      pos[i * 3 + 1] = -9999;
      continue;
    }
    life[i] -= dt;
    pos[i * 3] += vel[i * 3] * dt;
    pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
    pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    vel[i * 3 + 1] -= 4.5 * dt;
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
}
