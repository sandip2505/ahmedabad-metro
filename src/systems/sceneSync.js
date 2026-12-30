import { THREE } from '../engine/three.js';
import {
  bright, camera, hemi, mix_, renderer, resize, scene, setUseBloom, sky, skyU, sun
} from '../engine/renderer.js';
import {
  LAMPS, MAT, POOL, SHOPS, envMats, envScene, envU, facadeMats, getEnvRT, pm, setEnvRT
} from '../engine/materials.js';
import { TIMES, saveSettings, settings } from '../config/settings.js';
import { LIVERIES, career } from './career.js';
import { getNetworkStats, occ } from './occ.js';
import { updateOCCScreens } from '../world/occRoom.js';
import {
  HOLDS, LAST, RIVER, STATIONS, clamp, frame, halfGap, height, inTunnel, orient, smooth, stopAt, world
} from '../config/route.js';
import { boards, chunks, flyY, hazeMat, skyline } from '../world/city.js';
import { flyCars, updateCityTrafficAndPeds } from '../world/traffic.js';
import { blockSignals, built, holdSignals, setLamps, stationLights, updateStations, animateStations } from '../world/stations.js';
import { syncAITrains } from '../entities/aiTrain.js';
import { coachDoors } from './doors.js';
import { getBlockSignalAspect, getNextTrainForStation } from './signalling.js';
import {
  NM, bellows, cabControls, cabDomeLight, cabLamps, cabLight, cabWipers, cars, headMat, spot, tailOn, winMat
} from '../entities/train.js';
import { platformSide } from '../entities/passengers.js';
import { master, updateAudioVolumes } from './audio.js';
import { holdAhead, signal, stationHere } from './simulation.js';
import { S } from './state.js';
import { stepVFX } from './vfx.js';
import { envState, getActiveTimePreset, updateWeather } from './weather.js';

let night = 0;
let under = 0;

export function applyLivery(id = career.selectedLivery) {
  const liv = LIVERIES[id] || LIVERIES.blue;
  MAT.blue.color.setHex(liv.primary);
  MAT.sky.color.setHex(liv.accent);
  NM.blue.color.setHex(liv.primary);
  NM.sky.color.setHex(liv.accent);
}

export function applySettings() {
  applyLivery();
  const t = getActiveTimePreset();
  night = t.night;
  skyU.top.value.setHex(t.top);
  skyU.bot.value.setHex(t.bot);
  skyU.sunCol.value.setHex(t.sun);
  skyU.sunDir.value.set(...t.dir).normalize();
  sun.color.setHex(t.sun);
  facadeMats.forEach(m => { m.emissiveIntensity = t.night * .65; });
  SHOPS.forEach(m => { m.emissiveIntensity = t.night * .7; });
  POOL.opacity = t.night * .38;
  skyU.night.value = t.night;
  winMat.emissiveIntensity = .16 + t.night * .75;
  MAT.lamp.emissiveIntensity = .7 + t.night * 2.2;
  MAT.head.emissiveIntensity = .6 + t.night * 3;
  envU.top.value.setHex(t.top);
  envU.bot.value.setHex(t.bot);

  const old = getEnvRT();
  const nextRT = pm.fromScene(envScene);
  setEnvRT(nextRT);
  envMats.concat(winMat, ...Object.values(NM)).forEach(m => { m.envMap = nextRT.texture; });
  old.dispose();

  hazeMat.color.setHex(t.bot).lerp(new THREE.Color(t.top), .35).multiplyScalar(.8);
  bright.uniforms.th.value = 1.35 - t.night * .55;
  mix_.uniforms.k.value = .28 + t.night * .34;

  const q = settings.quality;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'ultra' ? 2.0 : q === 'high' ? 1.75 : q === 'medium' ? 1 : .7));
  const shOn = q !== 'low' && settings.shadowQuality !== 'off';
  renderer.shadowMap.enabled = sun.castShadow = shOn;
  const shRes = settings.shadowQuality === 'high' && q === 'ultra' ? 4096 : settings.shadowQuality === 'high' && q === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(shRes, shRes);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  scene.traverse(o => {
    if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; });
  });
  if (master) updateAudioVolumes();
  setUseBloom(settings.bloom && (q === 'high' || q === 'ultra'));
  stationLights.forEach((l, i) => { l.visible = q !== 'low' || i < 2; });
  resize();
  saveSettings();
}

const fogC = new THREE.Color();
const DARK = new THREE.Color(0x0b0d10);
let lastV = 0;
let nod = 0;
let roll = 0;
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();

export function sync(dt) {
  cars.forEach((c, k) => {
    const cs = S.s - 10 - k * 20.4;
    orient(c.g, cs, -halfGap(cs), 0);
  });

  const acc = dt > 0 ? clamp((S.v - lastV) / dt, -2, 2) : 0;
  if (dt > 0) lastV = S.v;
  nod += (acc * .004 - nod) * Math.min(1, dt * 3);
  roll += dt * (2 + S.v * .25);
  const sway = Math.min(1, S.v / 14);

  const dirSign = S.reverser === -1 ? -1 : 1;
  cars.forEach((c, k) => {
    c.ext.rotation.z = Math.sin(roll * 1.7 + k * 1.9) * .0045 * sway;
    c.ext.rotation.x = nod;
    c.ext.position.y = Math.sin(roll * 4.3 + k * 2.4) * .008 * sway;
    c.wheels.forEach(w => { w.rotation.x -= S.v * dirSign * dt / .42; });
  });

  bellows.forEach((b, k) => {
    cars[k].g.updateMatrixWorld();
    cars[k + 1].g.updateMatrixWorld();
    vA.set(0, 2.35 + cars[k].ext.position.y, 9.85).applyMatrix4(cars[k].g.matrixWorld);
    vB.set(0, 2.35 + cars[k + 1].ext.position.y, -9.85).applyMatrix4(cars[k + 1].g.matrixWorld);
    b.position.copy(vA).add(vB).multiplyScalar(.5);
    b.lookAt(vB);
    b.scale.z = Math.max(.3, vA.distanceTo(vB) + .12);
  });

  const side = platformSide(stationHere() || STATIONS[S.idx]);
  cars.forEach((c, k) => {
    const cd = coachDoors[k];
    const open = smooth(cd.openAmt);
    c.doors.forEach(d => {
      const o = d.side === side ? open : 0;
      d.leaf.position.z = d.base + d.h * o * .66;
      d.leaf.position.x = d.side * (1.5 + Math.min(o * 5, 1) * .05);
    });
    if (c.doorIndMat) {
      if (cd.state === 'OBSTRUCTED') {
        c.doorIndMat.emissive.setHex(0xff1e1e);
        c.doorIndMat.emissiveIntensity = 4.5;
      } else if (cd.state === 'OPENING' || cd.state === 'CLOSING' || cd.state === 'OPEN') {
        c.doorIndMat.emissive.setHex(0xffb300);
        c.doorIndMat.emissiveIntensity = 3.5;
      } else {
        c.doorIndMat.emissive.setHex(0x1dff6a);
        c.doorIndMat.emissiveIntensity = 1.5;
      }
    }
  });

  const weatherLightBoost = envState.rainIntensity > 0.2 || envState.weatherKey === 'fog' ? 350 : 0;
  spot.intensity = S.head ? (under > .5 ? 550 : 220 + night * 600 + weatherLightBoost) : 0;
  headMat.emissiveIntensity = S.head ? 5 : .15;
  tailOn.emissiveIntensity = (S.brk > .1 || S.emg) ? 5.5 : 2.2;
  stepVFX(dt);

  // Animate 3D cab levers, wipers, dome light & annunciator LEDs
  if (cabControls.masterLever) {
    const targetRot = S.emg ? 0.52 : -S.notch * 0.11;
    cabControls.masterLever.rotation.x += (targetRot - cabControls.masterLever.rotation.x) * Math.min(1, dt * 12);
  }
  if (cabControls.reverserLever) {
    const targetRev = -S.reverser * 0.35;
    cabControls.reverserLever.rotation.x += (targetRev - cabControls.reverserLever.rotation.x) * Math.min(1, dt * 12);
  }
  if (cabWipers.length) {
    const angle = Math.sin(S.wiperPhase) * 0.55 - 0.55;
    cabWipers.forEach(w => { w.rotation.z = S.wiper || S.wiperPhase > 0.02 ? angle : -0.95; });
  }
  cabDomeLight.intensity = S.systems ? (under > .5 || night > .4 ? 2.4 : 1.3) : 0.25;
  const sigNow = signal();
  const nextSt = STATIONS[S.idx + 1];
  const distNext = nextSt ? stopAt(nextSt.i) - S.s : 999;
  const blink = Math.floor(performance.now() / 350) % 2 === 0;
  cabLamps.sigG.color.setHex(S.systems && sigNow === 'GREEN' ? 0x1dff6a : 0x0a2614);
  cabLamps.sigY.color.setHex(S.systems && sigNow === 'YELLOW' ? 0xffb300 : 0x2a1f05);
  cabLamps.sigR.color.setHex(S.systems && sigNow === 'RED' ? 0xff1e1e : 0x2a0808);
  cabLamps.over.color.setHex(S.systems && S.over && blink ? 0xff2a2a : 0x2a0808);
  cabLamps.door.color.setHex(S.systems && S.door > 0 ? 0xffc94d : 0x2a2208);
  cabLamps.emg.color.setHex(S.emg && blink ? 0xff1e1e : 0x2a0808);
  cabLamps.low.color.setHex(S.systems && S.v > 0 && S.v * 3.6 < 15 ? 0x4da6ff : 0x0a1c2e);
  cabLamps.stop.color.setHex(S.systems && nextSt && distNext < 160 && distNext > -6 ? 0x1dff6a : 0x0a2614);

  updateStations(S.s);
  animateStations(dt);

  const distMul = settings.renderDist === 'near' ? 0.65 : settings.renderDist === 'far' ? 1.45 : 1.0;
  const near = Math.round((settings.quality === 'low' ? 260 : settings.quality === 'medium' ? 420 : settings.quality === 'ultra' ? 760 : 600) * distMul);
  const cz = -camera.position.z;
  chunks.forEach(c => {
    const d = Math.abs(c.c - cz);
    c.g.visible = d < 850;
    c.dg.visible = d < near;
  });
  boards.forEach(b => { b.g.visible = Math.abs(b.s - cz) < 500; });

  const next = STATIONS[S.idx + 1];
  const sig = signal();
  const phase = (performance.now() / 1000) % 18;
  LAMPS.g.emissiveIntensity = phase < 8 ? 3 : .08;
  LAMPS.y.emissiveIntensity = phase >= 8 && phase < 10 ? 3 : .08;
  LAMPS.r.emissiveIntensity = phase >= 10 ? 3 : .08;

  const open_ = S.mode === 'menu' || S.cam === 3 || S.cam === 4 || S.cam === 5 || S.cam === 9;
  built.forEach((b, i) => {
    b.cut.visible = !open_;
    setLamps(b.lamps, i === S.idx ? (S.door > 0 || S.closedFor < 1.5 ? 'RED' : 'GREEN') : i === S.idx + 1 ? 'YELLOW' : 'GREEN');
    const term = STATIONS[LAST].en;
    const ist = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    const sideLbl = STATIONS[i]?.ug ? 'RIGHT' : 'LEFT';
    const nxtT = getNextTrainForStation(i, S.s, S.v, S.idx);
    const text = i === S.idx && S.door > 0
      ? `AM-101 DOORS OPEN (${sideLbl}) · ${ist}`
      : i === S.idx && S.door === 0
        ? `BOARDING CLOSED · ${ist}`
        : `${nxtT.trainNo} · ${nxtT.etaMin}m (${nxtT.status})`;
    if (text !== b.text) {
      b.text = text;
      const { g, c } = b.board.userData;
      g.fillStyle = '#05080d';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#ffb21f';
      g.font = 'bold 40px ui-monospace,monospace';
      g.textAlign = 'center';
      g.fillText(i === LAST ? 'Terminates here' : 'To ' + term, 256, 60, 490);
      g.fillStyle = '#6dff9a';
      g.fillText(text, 256, 122, 490);
      b.board.needsUpdate = true;
    }
  });

  holdSignals.forEach(h => {
    h.g.visible = Math.abs(h.s - cz) < 500;
    setLamps(h.lamps, h.clear || S.mode !== 'mission' ? 'GREEN' : 'RED');
  });
  blockSignals.forEach(b => {
    b.g.visible = Math.abs(b.s - cz) < 500 && !(b.from in HOLDS);
    const aspect = getBlockSignalAspect(b.blockIdx, S.door > 0, S.closedFor, S.idx);
    setLamps(b.lamps, aspect);
  });
  syncAITrains();
  if (S.mode === 'occ') {
    updateOCCScreens(getNetworkStats(), occ.alerts);
  }

  { // station lamps follow the nearest station
    const st = STATIONS.reduce((a, t) => Math.abs(t.c - cz) < Math.abs(a.c - cz) ? t : a);
    const level = st.ug ? 55 : night * 48;
    stationLights.forEach((l, i) => {
      l.position.copy(world(st.c, st.ug ? (i % 2 ? -2.5 : 2.5) : (i % 2 ? -5.8 : 5.8), st.ug ? 4.3 : 4.4, (Math.floor(i / 2) - 1) * 24));
      l.intensity = level;
    });
  }

  // traffic & city pedestrians loop around the train / explorer
  updateCityTrafficAndPeds(dt, S.s, cz, near, under);

  for (const t of flyCars) {
    const f = t.f;
    const len = f.b - f.a;
    t.p = (t.p + t.v * dt) % len;
    const s = t.dir > 0 ? f.a + t.p : f.b - t.p;
    t.g.visible = Math.abs(s - cz) < near && under < .5;
    if (t.g.visible) {
      const fr = frame(s);
      t.g.position.set(fr.x + f.x - t.dir * 2, flyY(f, s) + .3, -s);
      t.g.rotation.set(t.dir * Math.atan((flyY(f, s + 1) - flyY(f, s - 1)) / 2), fr.yaw + (t.dir > 0 ? 0 : Math.PI), 0, 'YXZ');
    }
  }

  // light follows the camera; tunnels darken the sky light; weather adjusts fog & sun
  const cs = -camera.position.z;
  const target_ = inTunnel(cs) && camera.position.y < 0 ? 1 : 0;
  under += (target_ - under) * Math.min(1, dt * 4);
  updateWeather(dt, under);

  const t = getActiveTimePreset();
  night = t.night;
  skyU.top.value.setHex(t.top);
  skyU.bot.value.setHex(t.bot);
  skyU.sunCol.value.setHex(t.sun);
  skyU.sunDir.value.set(...t.dir).normalize();
  skyU.night.value = night;
  sun.color.setHex(t.sun);

  const cloudDim = 1 - envState.rainIntensity * 0.45 - (envState.weatherKey === 'cloudy' ? 0.25 : 0);
  sun.intensity = t.si * (1 - under) * cloudDim;
  hemi.intensity = (t.hi * (1 - under) + .85 * under) * (settings.ambientLevel || 1.0);
  cabLight.intensity = under * 25 + night * 5;
  fogC.setHex(t.bot).lerp(DARK, under);
  scene.fog.color.copy(fogC);
  scene.fog.near = Math.max(12, envState.fogNear * (1 - 0.8 * under));
  scene.fog.far = Math.max(85, envState.fogFar * (1 - 0.7 * under) - night * 120);
  sky.position.copy(camera.position);
  skyline.position.set(camera.position.x, 0, camera.position.z);
  skyline.visible = under < .5;

  const anchor = world(S.s - 20, 0, 0);
  sun.target.position.copy(anchor);
  sun.position.copy(anchor).addScaledVector(skyU.sunDir.value, 120);
}
