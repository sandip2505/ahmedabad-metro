import { $, THREE } from '../engine/three.js';
import { camera } from '../engine/renderer.js';
import { STATIONS, clamp, frame, halfGap, height, inTunnel, nearStation, smooth, stopAt, world } from '../config/route.js';
import { settings } from '../config/settings.js';
import { cabin, cars } from '../entities/train.js';
import { cityExplore, cityExploreCameraPose } from './cityExplore.js';
import { explore, exploreCameraPose } from './explore.js';
import { occ } from './occ.js';
import { paxPlayer, passengerCameraPose } from './passengerMode.js';
import { aiTrains } from './signalling.js';
import { S, keys } from './state.js';
import { OCC_ORIGIN } from '../world/occRoom.js';

export const CAMS = [
  'Driver cab',
  'Front train',
  'Rear train',
  'Exterior side',
  'Chase',
  'Top',
  'Free',
  'Platform',
  'Passenger coach',
  'Cinematic'
];

let lastCam = -1;
let blend = 1;
export const look = { yaw: 0, pitch: 0, zoom: 0 };
export const orbit = { az: -.42, el: .22, dist: 48 };

export const freeCam = {
  active: false,
  pos: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.1,
  speed: 14
};

const fromP = new THREE.Vector3();
const fromQ = new THREE.Quaternion();
const dummy = new THREE.PerspectiveCamera();
const target = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function resetLastCam() {
  lastCam = -1;
}

export function updateFreeCamera(dt) {
  if (S.cam !== 6 || S.mode === 'menu' || paxPlayer.active || explore.active) return;
  const mul = keys.shift ? 2.4 : 1.0;
  const spd = freeCam.speed * mul * dt;
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const vert = (keys.e ? 1 : 0) - (keys.q ? 1 : 0);

  if (fwd || strafe || vert) {
    const sin = Math.sin(freeCam.yaw);
    const cos = Math.cos(freeCam.yaw);
    freeCam.pos.x += (-sin * fwd + cos * strafe) * spd;
    freeCam.pos.z += (-cos * fwd - sin * strafe) * spd;
    freeCam.pos.y += vert * spd;
    // Prevent clipping below ground level
    const approxS = clamp(-freeCam.pos.z, 0, 15000);
    const minGround = inTunnel(approxS) ? -7.2 : 1.2;
    freeCam.pos.y = Math.max(minGround, freeCam.pos.y);
  }
}

export function cameraPose() {
  const s = S.s;
  const tun = inTunnel(s - 31) || inTunnel(s);
  const d = halfGap(s);
  const x = -d;
  let p;
  let fov = 62;

  if (S.mode === 'menu') {
    const t = performance.now() / 1000;
    const a = Math.sin(t * .12) * 7;
    p = world(s + 17 + a * .4, x - 9 - Math.sin(t * .07) * 1.5, 4.6);
    target.copy(world(s - 18, x + .6, 2.2));
    return { p, fov: 50 };
  }

  if (S.mode === 'occ') {
    const st = STATIONS[occ.cctvStationIdx] || STATIONS[0];
    if (occ.cctvFeed === 'occ') {
      p = OCC_ORIGIN.clone().add(new THREE.Vector3(0, 2.7, 3.8));
      target.copy(OCC_ORIGIN).add(new THREE.Vector3(0, 2.4, -5.5));
      return { p, fov: 64 };
    }
    if (occ.cctvFeed === 'entrance') {
      p = world(st.c, st.ug ? -4 : -14.5, st.ug ? 12.2 : -6.2, st.ug ? 43 : -29);
      target.copy(world(st.c, st.ug ? 0 : -13.4, st.ug ? 10.6 : -8.5, st.ug ? 35 : -24));
      return { p, fov: 60 };
    }
    if (occ.cctvFeed === 'ticketing') {
      p = world(st.c, st.ug ? -2.8 : -9.5, st.ug ? 3.5 : -2.5, st.ug ? 29 : 23);
      target.copy(world(st.c, st.ug ? 0 : -6.5, st.ug ? 1.8 : -4.2, st.ug ? 26 : 19));
      return { p, fov: 62 };
    }
    if (occ.cctvFeed === 'concourse') {
      p = world(st.c, 4.5, st.ug ? 3.8 : -2.4, st.ug ? 24 : 12);
      target.copy(world(st.c, 0, st.ug ? 1.8 : -4.5, st.ug ? 21 : 7));
      return { p, fov: 64 };
    }
    if (occ.cctvFeed === 'platform') {
      p = world(st.c + 26, st.ug ? -3.0 : -7.4, 4.0);
      target.copy(world(st.c, st.ug ? 0 : -5.5, 1.8));
      return { p, fov: 62 };
    }
    // 'train' CCTV feed
    const ai = aiTrains.find(a => a.id === occ.selectedTrainId);
    const ts = ai ? ai.s : S.s;
    const tx = ai ? ai.trackSide * halfGap(ts) : -halfGap(ts);
    p = world(ts + 22, tx - 14, 11);
    target.copy(world(ts - 22, tx, 2.0));
    return { p, fov: 56 };
  }

  if (cityExplore.active) return cityExploreCameraPose(target);
  if (paxPlayer.active) return passengerCameraPose(target);
  if (explore.active) return exploreCameraPose(target);

  switch (S.cam) {
    case 0: { // Driver cab
      const shake = (S.v ? Math.sin(S.time * 11) * .0045 * Math.min(1, S.v / 12) : 0) * settings.camShake;
      const accelLag = clamp(-S.accel * 0.04, -0.06, 0.06) * settings.camShake;
      p = world(s - 10, x - .25, 3.06 + shake, -8.32 + accelLag);
      target.copy(world(s + 22, -halfGap(s + 22) - .1, 1.85));
      fov = settings.camFov || 72;
      break;
    }
    case 1: { // Front train
      p = world(s + 12, x + (tun ? .5 : -1.8), 2.8);
      target.copy(world(s - 24, x, 2.0));
      fov = 58;
      break;
    }
    case 2: { // Rear train
      p = world(s - 65, x + (tun ? .5 : 2.0), 3.4);
      target.copy(world(s - 30, x, 2.2));
      fov = 60;
      break;
    }
    case 3: { // Exterior side
      if (tun || nearStation(s - 31, 75)) {
        p = world(s + 7, tun ? d - .4 : 3.5, 3.3);
        target.copy(world(s - 27, x, 2));
        fov = 62;
      } else {
        p = world(s - 31, x - 24, 14);
        target.copy(world(s - 31, x, 1.5));
        fov = 66;
      }
      break;
    }
    case 4: { // Chase / Orbit
      if (tun) {
        const back = s - 62 - orbit.dist * .35;
        p = world(back, -halfGap(back), 4.2);
        target.copy(world(s - 24, x, 2));
      } else {
        const mid = s - 31;
        target.copy(world(mid, x, 2.2));
        const yaw = frame(mid).yaw;
        const dist = orbit.dist || settings.camDist;
        p = new THREE.Vector3(
          Math.sin(orbit.az) * Math.cos(orbit.el),
          Math.sin(orbit.el),
          Math.cos(orbit.az) * Math.cos(orbit.el)
        ).multiplyScalar(dist).applyAxisAngle(UP, yaw).add(target);
        p.y = Math.max(p.y, height(mid) + settings.camHeight * 0.4);
      }
      break;
    }
    case 5: { // Top elevated view
      p = world(s - 31, x, 36);
      target.copy(world(s - 26, x, 1.5));
      fov = 60;
      break;
    }
    case 6: { // Free camera
      p = freeCam.pos.clone();
      target.set(
        p.x - Math.sin(freeCam.yaw) * Math.cos(freeCam.pitch) * 12,
        p.y + Math.sin(freeCam.pitch) * 12,
        p.z - Math.cos(freeCam.yaw) * Math.cos(freeCam.pitch) * 12
      );
      fov = 68;
      break;
    }
    case 7: { // Platform camera
      const i = STATIONS.reduce((b, t) => Math.abs(stopAt(t.i) - s) < Math.abs(stopAt(b) - s) ? t.i : b, 0);
      const st = STATIONS[i];
      p = world(st.c + 36, st.ug ? -3.2 : -6, 3.1);
      target.copy(world(clamp(s - 22, st.c - 90, st.c + 22), -halfGap(s), 2.3));
      fov = 60;
      break;
    }
    case 8: { // Passenger coach interior
      const midS = s - 30.4;
      const midX = -halfGap(midS);
      p = world(midS, midX, 2.72, -7.2);
      target.copy(world(midS, midX, 2.05, 6.5));
      fov = 74;
      break;
    }
    default: { // 9: Cinematic camera
      const t = performance.now() / 1000;
      const sweep = Math.sin(t * 0.28);
      const lat = tun ? (d - .6) : (sweep * 18 + (sweep >= 0 ? 10 : -10));
      const hOff = tun ? 3.2 : (8 + Math.cos(t * 0.35) * 4);
      const zOff = Math.sin(t * 0.22) * 32 - 22;
      p = world(s + zOff, x + lat, hOff);
      target.copy(world(s - 26, x, 2.2));
      fov = 52;
    }
  }
  return { p, fov };
}

export function updateCamera(dt) {
  updateFreeCamera(dt);
  const { p, fov } = cameraPose();
  const key = S.mode === 'menu' ? 99 : S.cam;
  if (key !== lastCam) {
    fromP.copy(camera.position);
    fromQ.copy(camera.quaternion);
    if (key === 6) {
      freeCam.pos.copy(camera.position);
      freeCam.yaw = 0;
      freeCam.pitch = -0.1;
    }
    blend = lastCam < 0 ? 1 : 0;
    lastCam = key;
    look.yaw = 0;
    look.pitch = 0;
    look.zoom = 0;
  }

  dummy.position.copy(p);
  dummy.lookAt(target);
  if (key !== 6 && !paxPlayer.active && !explore.active) {
    dummy.rotateOnWorldAxis(UP, look.yaw);
    dummy.rotateX(look.pitch);
  }

  const transDur = 0.65 / Math.max(0.25, settings.camTransSpeed || 1);
  blend = Math.min(1, blend + dt / transDur);
  const k = smooth(blend);
  if (k < 1) {
    camera.position.lerpVectors(fromP, p, k);
    camera.quaternion.slerpQuaternions(fromQ, dummy.quaternion, k);
  } else {
    camera.position.copy(p);
    camera.quaternion.copy(dummy.quaternion);
  }

  camera.fov = clamp(fov + look.zoom, 25, 100);
  const lift = key === 0 && !paxPlayer.active && !explore.active ? Math.min(110, $('dash').offsetHeight * .75) * k : 0;
  if (lift > 1) camera.setViewOffset(innerWidth, innerHeight, 0, lift, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();

  const inCab = key === 0 && blend > .6 && !explore.active && !paxPlayer.active && !cityExplore.active;
  cabin.visible = inCab;
  cars[0].ext.visible = !inCab;
}
