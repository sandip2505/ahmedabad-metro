import { THREE } from '../engine/three.js';
import { camera, scene } from '../engine/renderer.js';
import { halfGap, orient } from '../config/route.js';
import { MAT, box, merge } from '../engine/materials.js';
import { aiTrains } from '../systems/signalling.js';

function makeAIMesh() {
  const g = new THREE.Group();
  const doorPanels = [];

  for (const offsetZ of [-20.4, 0, 20.4]) {
    box(g, MAT.white, 2.85, 2.75, 19.2, 0, 2.4, offsetZ, true);
    box(g, MAT.blue, 2.88, .44, 19.2, 0, 1.45, offsetZ, false);
    box(g, MAT.sky, 2.89, .08, 19.2, 0, 1.74, offsetZ, false);
    box(g, MAT.glass, 2.87, .96, 17.6, 0, 2.5, offsetZ, false);
    box(g, MAT.dark, 2.3, .65, 18.8, 0, .7, offsetZ, false);

    // Animated sliding door indicators on both sides
    for (const side of [-1, 1]) {
      for (const dz of [-4.6, 4.6]) {
        const dp = box(g, MAT.interior, .05, 2.0, 1.35, side * 1.46, 2.15, offsetZ + dz, false);
        dp.userData.keep = true;
        dp.userData.baseZ = offsetZ + dz;
        doorPanels.push(dp);
      }
    }
  }

  for (const x of [-.9, .9]) {
    box(g, MAT.head, .28, .16, .08, x, 1.6, -30.1, false);
    box(g, MAT.tail, .28, .12, .08, x, 1.4, 30.1, false);
  }

  merge(g);
  scene.add(g);
  return { g, doorPanels };
}

const aiMeshes = new Map();

export function syncAITrains() {
  const activeIds = new Set(aiTrains.map(a => a.id));
  for (const [id, item] of aiMeshes) {
    if (!activeIds.has(id)) {
      scene.remove(item.g);
      aiMeshes.delete(id);
    }
  }

  const camS = -camera.position.z;
  for (const ai of aiTrains) {
    let item = aiMeshes.get(ai.id);
    if (!item) {
      item = makeAIMesh();
      aiMeshes.set(ai.id, item);
    }
    const visible = Math.abs(ai.s - camS) < 950;
    item.g.visible = visible;
    if (!visible) continue;

    const cs = ai.s - 30;
    orient(item.g, cs, ai.trackSide * halfGap(cs), 0);
    if (ai.trackSide === 1) item.g.rotateY(Math.PI);

    // Animate AI train doors when dwelling at platforms
    for (const dp of item.doorPanels) {
      dp.position.z = dp.userData.baseZ + ai.doorOpen * 0.65;
    }
  }
}
