import { THREE } from '../engine/three.js';
import { MAT, SPH, box, cyl, mesh, rnd, std } from '../engine/materials.js';

const CAPS = new THREE.CapsuleGeometry(1, 1, 4, 10);
const CONE = new THREE.CylinderGeometry(.55, 1, 1, 12);

const cloth = [
  0xc0392b, 0x2874a6, 0x1e8449, 0xd4ac0d, 0x884ea0,
  0xe67e22, 0xecf0f1, 0x34495e, 0xd6336c, 0x0e8c8c,
  0x16a085, 0x7f8c8d
].map(c => std(c, .85));

const officeCloth = [0x1c2833, 0x2c3e50, 0x5d6d7e, 0xd5dbdb, 0x212f3d].map(c => std(c, .75));
const hairDark = std(0x171212, .9);
const hairGrey = std(0xb8bec4, .85);
const bagMat = std(0x22262e, .8);
const shopColors = [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db].map(c => std(c, .7));

export const ARCHETYPES = ['man', 'woman', 'student', 'office', 'elderly', 'shopper', 'child'];

export function person(archetype) {
  const type = archetype || ARCHETYPES[rnd() * 6 | 0]; // child spawned explicitly with adult
  const g = new THREE.Group();
  const isWoman = type === 'woman' || (type === 'elderly' && rnd() < .5) || (type === 'shopper' && rnd() < .6);
  const isElderly = type === 'elderly';
  const isChild = type === 'child';
  const isStudent = type === 'student';
  const isOffice = type === 'office';
  const isShopper = type === 'shopper';

  const a = isOffice ? officeCloth[rnd() * officeCloth.length | 0] : cloth[rnd() * cloth.length | 0];
  const b = cloth[rnd() * cloth.length | 0];
  const sari = isWoman && rnd() < .65;
  const h = isChild ? (.64 + rnd() * .08) : (.9 + rnd() * .16);
  const widthScale = isOffice || isElderly ? 1.06 : isChild ? .92 : 1.0;

  // Articulated legs (pivoted at hip y = 0.85)
  const legs = [-.11, .11].map(x => {
    const p = new THREE.Group();
    p.position.set(x, .85, 0);
    cyl(p, sari ? a : MAT.dark, .082, .85, 0, -.42, 0, false);
    g.add(p);
    return p;
  });

  if (sari) mesh(CONE, a, g, 0, .62, 0, .3, 1, .26, false);

  // Torso
  mesh(CAPS, a, g, 0, 1.18, 0, .2 * widthScale, .27, .15 * widthScale, false);

  // Head & Hair
  mesh(SPH, MAT.skin, g, 0, 1.68, 0, .14, .16, .14, false);
  mesh(SPH, isElderly ? hairGrey : hairDark, g, 0, 1.74, .025, .155, .14, .155, false);

  // Articulated arms (pivoted at shoulder y = 1.42)
  const arms = [-.27, .27].map((x, idx) => {
    const p = new THREE.Group();
    p.position.set(x * widthScale, 1.42, 0);
    cyl(p, isOffice ? a : b, .048, .62, 0, -.28, 0, false);
    // Shopping bag or office briefcase in hand
    if (idx === 1 && isShopper) {
      box(p, shopColors[rnd() * shopColors.length | 0], .12, .28, .24, 0, -.62, 0, false);
    } else if (idx === 0 && isOffice) {
      box(p, bagMat, .09, .26, .34, 0, -.58, 0, false);
    }
    g.add(p);
    return p;
  });

  if (sari) {
    box(g, b, .12, .75, .34, .08, 1.2, 0, false);
  } else if (isStudent || (!isChild && rnd() < .35)) {
    // Backpack
    box(g, bagMat, .3, .38, .17, 0, 1.22, .22, false);
  }

  g.scale.setScalar(h);
  g.userData.legs = legs;
  g.userData.arms = arms;
  g.userData.archetype = type;
  g.userData.baseSpeed = isElderly ? 0.85 : isChild ? 1.1 : isStudent ? 1.45 : 1.25;
  return g;
}

export function driver() {
  const p = person('office');
  p.userData.legs.forEach(l => { l.rotation.x = 1.45; });
  return p;
}

export function setPersonPose(g, pose, phase = 0) {
  const { legs, arms } = g.userData;
  if (!legs || !arms) return;
  if (pose === 'walk') {
    legs.forEach((l, k) => { l.rotation.x = Math.sin(phase + k * Math.PI) * .52; });
    arms.forEach((a, k) => { a.rotation.x = -Math.sin(phase + k * Math.PI) * .38; });
  } else if (pose === 'sit') {
    legs.forEach(l => { l.rotation.x = 1.48; });
    arms.forEach(a => { a.rotation.x = .35; });
  } else if (pose === 'hold') {
    legs.forEach(l => { l.rotation.x = 0; });
    arms[0].rotation.x = 0;
    arms[1].rotation.x = 2.45; // holding overhead handrail
  } else {
    // idle / wait
    legs.forEach(l => { l.rotation.x = 0; });
    arms.forEach(a => { a.rotation.x = Math.sin(phase * 0.4) * .04; });
  }
}
