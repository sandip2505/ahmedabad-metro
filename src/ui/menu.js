import { $ } from '../engine/three.js';
import { settings } from '../config/settings.js';
import { S } from '../systems/state.js';
import { applySettings } from '../systems/sceneSync.js';
import { openCareerModal } from './careerModal.js';
import { openNetworkMap } from './networkMap.js';
import { start, startDoorFaultChallenge, startPassengerMode } from '../systems/simulation.js';

let subOpen = '';

function sub(name) {
  const el = $('sub');
  if (subOpen === name) {
    subOpen = '';
    el.classList.add('hide');
    return;
  }
  subOpen = name;
  el.classList.remove('hide');

  if (name === 'controls') {
    el.innerHTML = '<table>' + [
      ['Tab / START', 'Activate train systems'],
      ['B', 'Toggle parking brake'],
      ['G', 'Cycle reverser (FWD / NEU / REV)'],
      ['W / ↑', 'Traction notch + (P1–P4)'],
      ['X', 'Coast (Notch 0)'],
      ['S / ↓', 'Service brake notch − (B1–B4)'],
      ['Space', 'Emergency brake'],
      ['E / Q', 'Open / Close doors'],
      ['F / V', 'Headlights / Wipers'],
      ['O / K', 'Cycle Op Mode (ATP/Assist/Manual) / Ack Warning'],
      ['M / U / T', 'Route Map / Explore Station / Ticket Kiosk'],
      ['H', 'Horn'],
      ['C', 'Change camera'],
      ['A / D / ← / →', 'Look left / right in cab'],
      ['R / P', 'Reset train / Pause'],
      ['Drag / wheel', 'Look around / zoom (or click 3D cab buttons)']
    ].map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('') + '</table>';
    return;
  }

  el.innerHTML = `<label>Graphics<select id="oq"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High (bloom)</option></select></label>
  <label>Time of day<select id="ot"><option value="sunrise">Sunrise</option><option value="morning">Morning</option><option value="day">Day</option><option value="afternoon">Afternoon</option><option value="sunset">Sunset</option><option value="evening">Evening</option><option value="night">Night</option><option value="auto">Dynamic Cycle</option></select></label>
  <label>Weather<select id="ow"><option value="clear">Clear Sunny</option><option value="cloudy">Cloudy</option><option value="light-rain">Light Rain</option><option value="heavy-rain">Heavy Rain</option><option value="fog">Dense Fog</option><option value="haze">Evening Haze</option><option value="dynamic">Dynamic Weather</option></select></label>
  <label>Passenger load<select id="ol"><option value="light">Light (0.45x)</option><option value="normal">Normal (1.0x)</option><option value="heavy">Heavy (1.8x)</option></select></label>
  <label>Crowd density<select id="oc"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="rush">Rush Hour</option></select></label>
  <label>Coach capacity<select id="ocap"><option value="120">120 pax</option><option value="180">180 pax</option><option value="240">240 pax</option></select></label>
  <label>Mute All<input id="omute" type="checkbox"></label>
  <label>Master Volume<input id="ov" type="range" min="0" max="1" step=".05"></label>
  <label>Train Audio<input id="ovt" type="range" min="0" max="1" step=".05"></label>
  <label>Station Ambience<input id="ovs" type="range" min="0" max="1" step=".05"></label>
  <label>Announcement Vol<input id="ova" type="range" min="0" max="1" step=".05"></label>
  <label>Passenger Audio<input id="ovp" type="range" min="0" max="1" step=".05"></label>
  <label>Weather Audio<input id="ovw" type="range" min="0" max="1" step=".05"></label>
  <label>Music / Pad<input id="ovm" type="range" min="0" max="1" step=".05"></label>
  <label>Announcement Lang<select id="olang"><option value="all">All (EN+HI+GU)</option><option value="en">English</option><option value="hi">Hindi</option><option value="gu">Gujarati</option></select></label>
  <label>Auto Announcements<input id="oa" type="checkbox"></label>
  <label>Driver assistance<input id="od" type="checkbox"></label>
  <label>Camera FOV<input id="ocfov" type="range" min="55" max="90" step="1"></label>
  <label>Camera Sensitivity<input id="ocsens" type="range" min="0.4" max="2" step="0.1"></label>
  <label>Camera Shake<input id="ocshk" type="range" min="0" max="1.5" step="0.1"></label>
  <label>Invert Mouse Y<input id="ocinv" type="checkbox"></label>`;
  $('oq').value = settings.quality;
  $('ot').value = settings.time;
  $('ow').value = settings.weather;
  $('ol').value = settings.load;
  $('oc').value = settings.crowd;
  $('ocap').value = String(S.paxCapacity);
  $('omute').checked = settings.mute;
  $('ov').value = settings.volume;
  $('ovt').value = settings.trainVol;
  $('ovs').value = settings.stationVol;
  $('ova').value = settings.annVol;
  $('ovp').value = settings.paxVol;
  $('ovw').value = settings.weatherVol;
  $('ovm').value = settings.musicVol;
  $('olang').value = settings.annLang;
  $('oa').checked = settings.voice;
  $('od').checked = settings.assist;
  $('ocfov').value = settings.camFov;
  $('ocsens').value = settings.camSens;
  $('ocshk').value = settings.camShake;
  $('ocinv').checked = settings.camInvertY;
  el.onchange = () => {
    Object.assign(settings, {
      quality: $('oq').value,
      time: $('ot').value,
      weather: $('ow').value,
      load: $('ol').value,
      crowd: $('oc').value,
      mute: $('omute').checked,
      volume: +$('ov').value,
      trainVol: +$('ovt').value,
      stationVol: +$('ovs').value,
      annVol: +$('ova').value,
      paxVol: +$('ovp').value,
      weatherVol: +$('ovw').value,
      musicVol: +$('ovm').value,
      annLang: $('olang').value,
      voice: $('oa').checked,
      assist: $('od').checked,
      camFov: +$('ocfov').value,
      camSens: +$('ocsens').value,
      camShake: +$('ocshk').value,
      camInvertY: $('ocinv').checked
    });
    S.paxCapacity = +$('ocap').value || 180;
    applySettings();
  };
}

export function initMenu() {
  $('bPlay').onclick = () => start('mission');
  $('bPaxMode').onclick = () => startPassengerMode();
  $('bDoorFault').onclick = () => startDoorFaultChallenge();
  $('bMap').onclick = () => openNetworkMap();
  $('bFree').onclick = () => start('free');
  $('bCareer').onclick = () => openCareerModal();
  $('bSet').onclick = () => sub('settings');
  $('bCtl').onclick = () => sub('controls');
}
