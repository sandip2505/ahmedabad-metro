import { $ } from '../engine/three.js';
import { THREE } from '../engine/three.js';
import { camera, canvas } from '../engine/renderer.js';
import { clamp } from '../config/route.js';
import { settings, saveSettings } from '../config/settings.js';
import { STATIONS } from '../config/route.js';
import { cabButtons } from '../entities/train.js';
import { openNetworkMap } from './networkMap.js';
import { hiss, initAudio, playButton, updateAudioVolumes } from '../systems/audio.js';
import { CAMS, freeCam, look, orbit } from '../systems/camera.js';
import { cityExplore, interactCityObject, toggleCityPerspective } from '../systems/cityExplore.js';
import { explore, setExploreLevel, toggleExplore } from '../systems/explore.js';
import { interactPassenger, paxPlayer } from '../systems/passengerMode.js';
import { startReplay, toggleRecording } from '../systems/replay.js';
import { ghost } from '../systems/ghost.js';
import { openTicketKiosk } from './ticketModal.js';
import { openTimetableModal } from './timetableModal.js';
import { togglePhotoMode } from './photoMode.js';
import {
  ackWarning, applyEmergencyBrake, closeDoors, cycleOpMode, extendDwell, openDoors, reset,
  retryObstructedDoors, setNotch, setPause, setReverser, startCabSystems, stepNotch, stopCabSystems,
  switchPlayMode, toggleAutoDoors, toggleParkBrake, toggleWiper
} from '../systems/simulation.js';
import { S, keys, say } from '../systems/state.js';

const runAction = act => {
  switch (act) {
    case 'start': startCabSystems(); break;
    case 'stop': stopCabSystems(); break;
    case 'parkBrk': toggleParkBrake(); break;
    case 'revCycle': setReverser(S.reverser === 1 ? 0 : S.reverser === 0 ? -1 : 1); break;
    case 'coast': setNotch(0); break;
    case 'notchUp': stepNotch(1); break;
    case 'notchDown': stepNotch(-1); break;
    case 'doorOpen': openDoors('auto'); break;
    case 'openLeft': openDoors('left'); break;
    case 'openRight': openDoors('right'); break;
    case 'doorClose': closeDoors(); break;
    case 'retryDoors': retryObstructedDoors(); break;
    case 'autoDoors': toggleAutoDoors(); break;
    case 'extendDwell': extendDwell(5); break;
    case 'headlight':
      playButton();
      S.head = !S.head;
      say('Headlights ' + (S.head ? 'on' : 'off'), 1.5);
      break;
    case 'wiper': toggleWiper(); break;
    case 'assist':
      playButton();
      settings.assist = !settings.assist;
      saveSettings();
      say('Driver assistance ' + (settings.assist ? 'ON' : 'OFF'), 1.5);
      break;
    case 'opMode':
      cycleOpMode();
      break;
    case 'switchMode':
      switchPlayMode();
      break;
    case 'ack':
      ackWarning();
      break;
    case 'emg': applyEmergencyBrake(); break;
    case 'camera':
      playButton();
      S.cam = (S.cam + 1) % CAMS.length;
      break;
    case 'map':
      playButton();
      openNetworkMap(STATIONS[S.idx]?.id);
      break;
    case 'explore':
      toggleExplore();
      break;
    case 'ticket':
      playButton();
      openTicketKiosk(STATIONS[S.idx]?.id);
      break;
    case 'mute':
      settings.mute = !settings.mute;
      saveSettings();
      updateAudioVolumes();
      say(settings.mute ? 'Audio Muted' : 'Audio Unmuted', 1.5);
      break;
    case 'audioDebug':
      $('audioDebug')?.classList.toggle('hide');
      break;
    case 'rec':
      toggleRecording();
      break;
    case 'replay':
      startReplay();
      break;
    case 'photo':
      togglePhotoMode();
      break;
    case 'timetable':
      openTimetableModal();
      break;
    case 'ghost':
      ghost.visible = !ghost.visible;
      say(ghost.visible ? 'Ghost Train Visible' : 'Ghost Train Hidden', 1.8);
      break;
    case 'horn':
      keys.h = true;
      setTimeout(() => { keys.h = false; }, 350);
      break;
  }
};

const actions = {
  tab: startCabSystems,
  b: toggleParkBrake,
  g: () => setReverser(S.reverser === 1 ? 1 : 1),
  v: () => { if (cityExplore.active) toggleCityPerspective(); else toggleWiper(); },
  m: () => runAction('map'),
  u: () => runAction('explore'),
  t: () => runAction('ticket'),
  '1': () => { if (explore.active) setExploreLevel('street'); },
  '2': () => { if (explore.active) setExploreLevel('concourse'); },
  '3': () => { if (explore.active) setExploreLevel('platform'); },
  o: cycleOpMode,
  k: ackWarning,
  y: () => runAction('assist'),
  x: () => setNotch(0),
  e: () => {
    if (cityExplore.active) interactCityObject();
    else if (paxPlayer.active) interactPassenger();
    else openDoors();
  },
  q: () => { if (!paxPlayer.active) closeDoors(); },
  c: () => { if (!paxPlayer.active) S.cam = (S.cam + 1) % CAMS.length; },
  f: () => {
    if (paxPlayer.active) return;
    playButton();
    S.head = !S.head;
    say('Headlights ' + (S.head ? 'on' : 'off'), 1.5);
  },
  r: () => { if (!paxPlayer.active) reset(); },
  ' ': () => { if (!paxPlayer.active) applyEmergencyBrake(); },
  '[': () => { if (!paxPlayer.active) openDoors('left'); },
  ']': () => { if (!paxPlayer.active) openDoors('right'); },
  i: () => { if (!paxPlayer.active) retryObstructedDoors(); },
  l: () => { if (!paxPlayer.active) toggleAutoDoors(); },
  j: () => { if (!paxPlayer.active) extendDwell(5); },
  z: () => runAction('mute'),
  n: switchPlayMode,
  a: () => { if (S.cam === 0) look.yaw = clamp(look.yaw + .35, -1.2, 1.2); },
  d: () => { if (S.cam === 0) look.yaw = clamp(look.yaw - .35, -1.2, 1.2); },
  arrowleft: () => { if (S.cam === 0) look.yaw = clamp(look.yaw + .35, -1.2, 1.2); },
  arrowright: () => { if (S.cam === 0) look.yaw = clamp(look.yaw - .35, -1.2, 1.2); }
};

// G cycles FWD -> NEU -> REV -> FWD
actions.g = () => runAction('revCycle');

export function press(k) {
  if (S.mode === 'menu') return;
  initAudio();
  if (k === 'p' || k === 'escape') {
    if (!S.done) setPause(!S.paused);
    return;
  }
  if (S.paused) return;
  keys[k] = true;
  actions[k]?.();
}

const raycaster = new THREE.Raycaster();
const ptr = new THREE.Vector2();

const MODAL_IDS = ['careerModal', 'challengeModal', 'saveModal', 'netModal', 'ttModal', 'ticketModal'];

export function initInput() {
  addEventListener('keydown', e => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const openModalId = MODAL_IDS.find(id => {
      const el = $(id);
      return el && !el.classList.contains('hide');
    });
    if (openModalId) {
      if (e.key === 'Escape') $(openModalId)?.classList.add('hide');
      return;
    }

    const k = e.key.toLowerCase();
    if (S.mode !== 'menu' && [' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat && !e.ctrlKey && !e.metaKey) press(k);
  });

  addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
  });

  addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.mode !== 'menu' && !S.paused) setPause(true);
  });

  for (const b of document.querySelectorAll('#keys button')) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', e => e.preventDefault());
    if (b.dataset.hold) {
      const k = b.dataset.hold;
      b.addEventListener('pointerdown', () => press(k));
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { keys[k] = false; });
    } else if (b.dataset.act) {
      b.onclick = () => {
        if (S.mode === 'menu' || S.paused) return;
        initAudio();
        runAction(b.dataset.act);
      };
    } else {
      b.onclick = () => {
        press(b.dataset.key);
        keys[b.dataset.key] = false;
      };
    }
  }

  const cs = $('camSelect');
  if (cs) {
    cs.innerHTML = CAMS.map((n, i) => `<option value="${i}">${n}</option>`).join('');
    cs.onchange = e => { S.cam = +e.target.value; canvas.focus(); };
  }

  let drag = null;
  let moved = 0;
  canvas.tabIndex = 0;
  canvas.style.outline = 'none';
  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY };
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.focus();
  });

  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) * (settings.camSens || 1);
    const dy = (e.clientY - drag.y) * (settings.camSens || 1) * (settings.camInvertY ? -1 : 1);
    moved += Math.hypot(dx, dy);
    if (cityExplore.active) {
      cityExplore.yaw += dx * .004;
      cityExplore.pitch = clamp(cityExplore.pitch - dy * .003, -.9, .9);
    } else if (paxPlayer.active) {
      paxPlayer.yaw += dx * .004;
      paxPlayer.pitch = clamp(paxPlayer.pitch - dy * .003, -.9, .9);
    } else if (explore.active) {
      explore.yaw += dx * .004;
      explore.pitch = clamp(explore.pitch - dy * .003, -.9, .9);
    } else if (S.cam === 6 && S.mode !== 'menu') {
      freeCam.yaw += dx * .004;
      freeCam.pitch = clamp(freeCam.pitch - dy * .003, -1.2, 1.2);
    } else if (S.cam === 4 && S.mode !== 'menu') {
      orbit.az -= dx * .006;
      orbit.el = clamp(orbit.el + dy * .004, .02, 1.25);
    } else {
      look.yaw += dx * .004;
      look.pitch = clamp(look.pitch + dy * .003, -.9, .9);
    }
    drag = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', e => {
    if (drag && moved < 6 && S.mode !== 'menu' && !S.paused && S.cam === 0) {
      const rect = canvas.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(cabButtons, false);
      if (hits.length > 0 && hits[0].object.userData.cabAction) {
        initAudio();
        runAction(hits[0].object.userData.cabAction);
      }
    }
    drag = null;
  });

  canvas.addEventListener('pointercancel', () => { drag = null; });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (S.cam === 6 && S.mode !== 'menu') freeCam.speed = clamp(freeCam.speed - Math.sign(e.deltaY) * 3, 4, 45);
    else if (S.cam === 4 && S.mode !== 'menu') orbit.dist = clamp(orbit.dist + Math.sign(e.deltaY) * 5, 18, 110);
    else look.zoom = clamp(look.zoom + Math.sign(e.deltaY) * 4, -35, 30);
  }, { passive: false });
}
