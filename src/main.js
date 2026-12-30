import { $, fail, progress } from './engine/three.js';
import { camera, render, renderer, scene } from './engine/renderer.js';
import { STATIONS, stopAt } from './config/route.js';
import { holdSignals, updateStations } from './world/stations.js';
import './world/city.js';
import './world/traffic.js';
import './entities/train.js';
import { sound } from './systems/audio.js';
import { orbit, updateCamera } from './systems/camera.js';
import { stepReplay } from './systems/replay.js';
import { setSaveStatusHandler, triggerAutosave } from './systems/saveManager.js';
import { applyLivery, applySettings, sync } from './systems/sceneSync.js';
import {
  driverAssistHint, holdAhead, limitAhead, resetAt, signal, speedLimit, start, startCareerMission, startCityExploreMode, startCompetitiveChallenge, startCustomRoute, startPassengerMode, stationHere, stoppingDistance, toMenu, update
} from './systems/simulation.js';
import { S, keys } from './systems/state.js';
import { openCareerModal, setCareerHandlers } from './ui/careerModal.js';
import { setChallengeHandler } from './ui/challengeModal.js';
import { hud } from './ui/hud.js';
import { initInput, press } from './ui/input.js';
import { initMenu, refreshMenuProfile } from './ui/menu.js';
import { setNetworkLaunchHandler } from './ui/networkMap.js';
import { setOCCHandlers } from './ui/occPanel.js';
import { setSaveAppliedHandler } from './ui/saveModal.js';

progress(55, 'Building the city…');
await new Promise(r => setTimeout(r, 30));

progress(75, 'Assembling the train…');
await new Promise(r => setTimeout(r, 30));

initMenu();
initInput();
setNetworkLaunchHandler((route, mode) => {
  if (mode === 'passenger') startPassengerMode(route);
  else startCustomRoute(route, mode, S.mode !== 'menu');
});
setCareerHandlers({
  launchMission: m => { startCareerMission(m); applySettings(); },
  applyLivery: id => { applyLivery(id); triggerAutosave(); }
});
setChallengeHandler(ch => { startCompetitiveChallenge(ch); applySettings(); });
setOCCHandlers({ exitOCC: () => { toMenu(); refreshMenuProfile(); } });
setSaveAppliedHandler(() => { applySettings(); refreshMenuProfile(); });
setSaveStatusHandler((state, msg) => {
  const el = $('saveIndicator');
  if (el) {
    el.textContent = `Save Status: ${msg}`;
    el.style.color = state === 'error' ? '#ff6464' : state === 'saving' ? '#ffc94d' : '#5fd68a';
  }
});
window.metroOpenCareer = openCareerModal;
window.metroRefreshMenu = refreshMenuProfile;

let last = performance.now();
let acc = 0;

function tick(now) {
  const dt = Math.min(.25, (now - last) / 1000);
  last = now;
  try {
    acc += dt;
    while (acc >= 1 / 60) {
      update(1 / 60);
      acc -= 1 / 60;
    }
    stepReplay(dt);
    updateCamera(dt);
    sync(S.paused ? 0 : dt);
    hud(dt, { stationHere, speedLimit, limitAhead, signal, holdAhead, stoppingDistance, driverAssistHint });
    sound();
    render();
  } catch (e) {
    console.error(e);
    fail('The game hit an error: ' + e.message);
    return;
  }
  requestAnimationFrame(tick);
}

resetAt(0);
applySettings();
progress(92, 'Compiling graphics…');
await new Promise(r => setTimeout(r, 30));

updateStations(S.s);
updateCamera(0);
sync(0);
sync(0);
render();
$('loading').classList.add('hide');
$('menu').classList.remove('hide');

window.metro = {
  orbit, render, S, keys, update, sync, updateCamera, hud, start, press, stopAt, STATIONS, renderer, scene, camera, holdSignals
};

// keep a run going if the page is updated while open
window.claude?.hot?.snapshot?.(() => ({ mode: S.mode, idx: S.idx, score: S.score, pax: S.pax }));
const restore = d => {
  if (d && d.mode && d.mode !== 'menu') {
    start(d.mode);
    resetAt(d.idx | 0);
    S.score = d.score | 0;
    S.pax = d.pax | 0;
    S.door = 1;
    S.want = 'open';
  }
};
window.claude?.hot?.ready ? window.claude.hot.ready(restore) : restore(window.claude?.hot?.data);
requestAnimationFrame(tick);
