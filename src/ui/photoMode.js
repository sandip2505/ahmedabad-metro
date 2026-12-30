import { $ } from '../engine/three.js';
import { canvas, render } from '../engine/renderer.js';
import { settings } from '../config/settings.js';
import { CAMS, look } from '../systems/camera.js';
import { applySettings } from '../systems/sceneSync.js';
import { S, say } from '../systems/state.js';

export const photoMode = {
  active: false,
  hideHud: true
};

export function togglePhotoMode() {
  if (S.mode === 'menu') return;
  photoMode.active = !photoMode.active;
  const bar = $('photoBar');
  if (!bar) return;

  if (photoMode.active) {
    S.paused = true;
    $('hud').classList.add('hide');
    bar.classList.remove('hide');
    renderPhotoBar();
  } else {
    S.paused = false;
    $('hud').classList.remove('hide');
    bar.classList.add('hide');
    look.zoom = 0;
  }
}

export function captureScreenshot() {
  try {
    render();
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ahmedabad-metro-${Date.now()}.png`;
    a.click();
    say('Screenshot captured (PNG)', 3, 'ok');
  } catch (e) {
    say('Canvas export blocked by browser security policy', 3, 'warn');
  }
}

function renderPhotoBar() {
  const bar = $('photoBar');
  if (!bar) return;
  const camOpts = CAMS.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  bar.innerHTML = `
    <span class="lbl" style="margin-right:6px">PHOTO MODE</span>
    <select id="pmCam">${camOpts}</select>
    <select id="pmTime">
      <option value="sunrise">Sunrise</option>
      <option value="morning">Morning</option>
      <option value="day">Day</option>
      <option value="sunset">Sunset</option>
      <option value="evening">Evening</option>
      <option value="night">Night</option>
    </select>
    <select id="pmWeather">
      <option value="clear">Clear</option>
      <option value="cloudy">Cloudy</option>
      <option value="light-rain">Light Rain</option>
      <option value="heavy-rain">Heavy Rain</option>
      <option value="fog">Fog</option>
      <option value="haze">Haze</option>
    </select>
    <label style="font-size:12px">Zoom <input id="pmZoom" type="range" min="-35" max="30" step="1" value="${look.zoom}"></label>
    <button id="pmSnap" style="background:#1763cf;border-color:#69a8ff;font-weight:700">📷 Capture PNG</button>
    <button id="pmExit">✕ Exit Photo</button>
  `;

  $('pmCam').value = String(S.cam);
  $('pmTime').value = settings.time === 'auto' ? 'day' : settings.time;
  $('pmWeather').value = settings.weather === 'dynamic' ? 'clear' : settings.weather;

  $('pmCam').onchange = e => { S.cam = +e.target.value; };
  $('pmTime').onchange = e => { settings.time = e.target.value; applySettings(); };
  $('pmWeather').onchange = e => { settings.weather = e.target.value; applySettings(); };
  $('pmZoom').oninput = e => { look.zoom = +e.target.value; };
  $('pmSnap').onclick = captureScreenshot;
  $('pmExit').onclick = togglePhotoMode;
}
