import { END, STATIONS, clamp, frame, nearStation, world } from '../config/route.js';
import { scene } from '../engine/renderer.js';
import { landmarks } from '../world/landmarks.js';
import { person, setPersonPose } from '../entities/person.js';
import { playButton, tone } from './audio.js';
import { comp, saveComp, unlockAchievement } from './achievements.js';
import { S, keys, say } from './state.js';

export const cityExplore = {
  active: false,
  thirdPerson: false,
  s: 60,
  x: -11.5,
  y: 0.28,
  vy: 0,
  grounded: true,
  yaw: 0,
  pitch: 0,
  prompt: '',
  actionId: '',
  targetLandmark: null,
  stepTimer: 0
};

const avatar = person('student');
avatar.visible = false;
scene.add(avatar);

export function enterCityExplore(sPos = 60, xPos = -11.5) {
  cityExplore.active = true;
  cityExplore.s = clamp(sPos, 20, END - 40);
  cityExplore.x = xPos;
  cityExplore.y = 0.28;
  cityExplore.vy = 0;
  cityExplore.grounded = true;
  cityExplore.yaw = 0;
  cityExplore.pitch = 0;
  avatar.visible = cityExplore.thirdPerson;
  say('City Exploration: WASD walk, V toggle 1P/3P, E interact, M City Map', 6, 'ok');
}

export function exitCityExplore() {
  cityExplore.active = false;
  avatar.visible = false;
}

export function toggleCityPerspective() {
  if (!cityExplore.active) return;
  playButton();
  cityExplore.thirdPerson = !cityExplore.thirdPerson;
  avatar.visible = cityExplore.thirdPerson;
  say(cityExplore.thirdPerson ? 'Third-Person View' : 'First-Person View', 1.8);
}

export function visitLandmark(lm) {
  if (!lm) return;
  cityExplore.s = lm.s;
  cityExplore.x = lm.x > 0 ? 11.5 : -11.5;
  cityExplore.y = 0.28;
  cityExplore.targetLandmark = lm;
  say(`Visited ${lm.name}: ${lm.desc}`, 5, 'ok');
}

export function updateCityExplore(dt, { onEnterStation }) {
  if (!cityExplore.active || S.mode === 'menu' || S.paused) return;

  const sprint = keys.shift ? 1.75 : 1.0;
  const speed = 5.2 * sprint * dt;
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const strafe = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

  let walking = false;
  if (fwd !== 0 || strafe !== 0) {
    walking = true;
    const sin = Math.sin(cityExplore.yaw);
    const cos = Math.cos(cityExplore.yaw);
    const dx = (-sin * fwd + cos * strafe) * speed;
    const ds = (cos * fwd + sin * strafe) * speed; // +s is forward (-Z in world)

    const nx = clamp(cityExplore.x + dx, -16.5, 16.5);
    const ns = clamp(cityExplore.s + ds, 15, END - 30);

    // Prevent clipping into street-front buildings (beyond x = +-16.5)
    cityExplore.x = nx;
    cityExplore.s = ns;

    cityExplore.stepTimer += dt * (keys.shift ? 2.8 : 1.9);
    if (cityExplore.stepTimer >= 1 && cityExplore.grounded) {
      cityExplore.stepTimer = 0;
      tone(130 + Math.random() * 25, 0.03, 0.025, 0, 'triangle');
    }
  }

  // Gravity & jump
  if (keys[' '] && cityExplore.grounded) {
    cityExplore.vy = 5.6;
    cityExplore.grounded = false;
  }
  cityExplore.vy -= 18 * dt;
  cityExplore.y += cityExplore.vy * dt;
  if (cityExplore.y <= 0.28) {
    cityExplore.y = 0.28;
    cityExplore.vy = 0;
    cityExplore.grounded = true;
  }

  // Update 3P avatar
  const f = frame(cityExplore.s);
  if (cityExplore.thirdPerson) {
    avatar.visible = true;
    avatar.position.set(f.x + cityExplore.x, cityExplore.y, -cityExplore.s);
    avatar.rotation.y = cityExplore.yaw + f.yaw + Math.PI;
    setPersonPose(avatar, walking ? 'walk' : 'wait', cityExplore.stepTimer * 6);
  } else {
    avatar.visible = false;
  }

  // Contextual city object interaction
  cityExplore.prompt = '';
  cityExplore.actionId = '';
  cityExplore._onEnterStation = onEnterStation;

  const nearLm = landmarks.find(l => Math.abs(cityExplore.s - l.s) < 16);
  const nearSt = STATIONS.find(st => Math.abs(cityExplore.s - st.c) < 34);
  if (nearLm) {
    cityExplore.prompt = `[E] Read Landmark Info: ${nearLm.name}`;
    cityExplore.actionId = 'landmark:' + nearLm.id;
  } else if (nearSt && Math.abs(Math.abs(cityExplore.x) - 13.4) < 5) {
    cityExplore.prompt = `[E] Enter ${nearSt.en} Metro Station`;
    cityExplore.actionId = 'station:' + nearSt.i;
  } else if (Math.abs(cityExplore.x) > 13.8) {
    cityExplore.prompt = '[E] Visit Roadside Shop / Market Stall';
    cityExplore.actionId = 'shop';
  }
}

export function interactCityObject() {
  if (!cityExplore.active || !cityExplore.actionId) return;
  playButton();
  if (cityExplore.actionId.startsWith('landmark:')) {
    const id = cityExplore.actionId.split(':')[1];
    const lm = landmarks.find(l => l.id === id);
    if (lm) {
      say(`${lm.name}: ${lm.desc}`, 6, 'ok');
      comp.counters.landmarksVisited += 1;
      saveComp();
      if (comp.counters.landmarksVisited >= 2) unlockAchievement('city-explorer');
    }
  } else if (cityExplore.actionId.startsWith('station:')) {
    const idx = +cityExplore.actionId.split(':')[1];
    cityExplore._onEnterStation?.(idx);
  } else if (cityExplore.actionId === 'shop') {
    say('Ahmedabad Street Market: Chai, Farsan & Local Shops', 3.5, 'ok');
  }
}

export function cityExploreCameraPose(targetOut) {
  const f = frame(cityExplore.s);
  const yaw = cityExplore.yaw + f.yaw;
  const px = f.x + cityExplore.x;
  const pz = -cityExplore.s;

  if (cityExplore.thirdPerson) {
    const dist = 4.2;
    const p = {
      x: px + Math.sin(yaw) * dist,
      y: cityExplore.y + 2.4 - Math.sin(cityExplore.pitch) * 1.5,
      z: pz + Math.cos(yaw) * dist
    };
    targetOut.set(px, cityExplore.y + 1.4, pz);
    return { p, fov: 68 };
  }

  const eyeY = cityExplore.y + 1.65;
  const p = { x: px, y: eyeY, z: pz };
  targetOut.set(
    px - Math.sin(yaw) * Math.cos(cityExplore.pitch) * 10,
    eyeY + Math.sin(cityExplore.pitch) * 10,
    pz - Math.cos(yaw) * Math.cos(cityExplore.pitch) * 10
  );
  return { p, fov: 72 };
}
