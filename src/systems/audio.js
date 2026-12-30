import { settings } from '../config/settings.js';
import { STATIONS, inTunnel, seg } from '../config/route.js';
import { envState } from './weather.js';
import { S, keys } from './state.js';

let AC;
export let master;
const ch = {};
const snd = {};
let jointDistAcc = 0;
let lastJointS = 0;
export const audioEvents = [];

function logAudioEvent(ev) {
  audioEvents.unshift(`${new Date().toLocaleTimeString('en-IN', { hour12: false })} ${ev}`);
  if (audioEvents.length > 6) audioEvents.pop();
}

export function updateAudioVolumes() {
  if (!AC || !master) return;
  master.gain.value = settings.mute ? 0 : settings.volume;
  if (ch.train) ch.train.gain.value = settings.trainVol;
  if (ch.station) ch.station.gain.value = settings.stationVol;
  if (ch.pax) ch.pax.gain.value = settings.paxVol;
  if (ch.weather) ch.weather.gain.value = settings.weatherVol;
  if (ch.music) ch.music.gain.value = settings.musicVol;
}

export function initAudio() {
  try {
    if (AC) {
      AC.resume();
      updateAudioVolumes();
      return;
    }
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.connect(AC.destination);

    const mkCh = v => {
      const g = AC.createGain();
      g.gain.value = v;
      g.connect(master);
      return g;
    };
    ch.train = mkCh(settings.trainVol);
    ch.station = mkCh(settings.stationVol);
    ch.pax = mkCh(settings.paxVol);
    ch.weather = mkCh(settings.weatherVol);
    ch.music = mkCh(settings.musicVol);
    updateAudioVolumes();

    const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const gain = (v = 0, bus = master) => {
      const g = AC.createGain();
      g.gain.value = v;
      g.connect(bus);
      return g;
    };
    const filt = (type, f, q, to) => {
      const n = AC.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      n.connect(to);
      return n;
    };
    const osc = (type, f, to) => {
      const o = AC.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(to);
      o.start();
      return o;
    };
    const loop = to => {
      const s = AC.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      s.connect(to);
      s.start();
    };

    snd.mg = gain(0, ch.train);
    const lp = filt('lowpass', 900, 1, snd.mg);
    snd.m1 = osc('sawtooth', 50, lp);
    snd.m2 = osc('triangle', 150, lp);

    snd.roll = gain(0, ch.train);
    loop(filt('lowpass', 320, .7, snd.roll));

    snd.brake = gain(0, ch.train);
    loop(filt('bandpass', 3200, 6, snd.brake));

    snd.amb = gain(0, ch.station);
    loop(filt('bandpass', 520, .5, snd.amb));

    snd.cab = gain(0, ch.train);
    loop(filt('bandpass', 180, 1.2, snd.cab));

    snd.rain = gain(0, ch.weather);
    loop(filt('bandpass', 1400, .45, snd.rain));

    snd.musicGain = gain(0, ch.music);
    const mlp = filt('lowpass', 420, .8, snd.musicGain);
    osc('sine', 110, mlp);
    osc('triangle', 164.81, mlp);

    snd.horn = gain(0, ch.train);
    const hf = filt('lowpass', 1800, 1, snd.horn);
    osc('sawtooth', 370, hf);
    osc('sawtooth', 466, hf);
    snd.nb = nb;
    logAudioEvent('Audio engine started');
  } catch (e) {
    AC = null;
  }
}

export function tone(f, dur, vol = .15, delay = 0, type = 'sine', bus = 'train') {
  if (!AC || settings.mute) return;
  const o = AC.createOscillator();
  const g = AC.createGain();
  const t = AC.currentTime + delay;
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g);
  g.connect(ch[bus] || master);
  o.start(t);
  o.stop(t + dur);
}

export function hiss(dur, vol) {
  if (!AC || settings.mute) return;
  const s = AC.createBufferSource();
  const g = AC.createGain();
  const f = AC.createBiquadFilter();
  const t = AC.currentTime;
  s.buffer = snd.nb;
  f.type = 'highpass';
  f.frequency.value = 1800;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(ch.train || master);
  s.start(t);
  s.stop(t + dur);
}

export function playTrackJoint() {
  tone(95, .045, .07, 0, 'triangle', 'train');
  tone(78, .05, .05, .09, 'triangle', 'train');
}

export function playButton() {
  tone(1120, .055, .08, 0, 'triangle', 'train');
}

export function playNotch() {
  tone(220, .045, .12, 0, 'square', 'train');
  tone(440, .03, .06, .01, 'triangle', 'train');
}

export function playAlarm() {
  tone(880, .1, .14, 0, 'square', 'train');
  tone(660, .12, .12, .11, 'square', 'train');
  logAudioEvent('Warning alarm');
}

export function playStartup() {
  tone(523, .12, .1, 0, 'sine', 'train');
  tone(659, .12, .1, .1, 'sine', 'train');
  tone(784, .18, .12, .2, 'sine', 'train');
  tone(1046, .28, .12, .32, 'triangle', 'train');
  logAudioEvent('Cab startup chime');
}

export function announce(en, hi, gu) {
  const showCap = settings.annLang === 'en'
    ? `<b>${en}</b>`
    : settings.annLang === 'hi'
      ? `<b>${hi}</b>`
      : settings.annLang === 'gu'
        ? `<b>${gu}</b>`
        : `<b>${en}</b><br>${hi}<br>${gu}`;
  S.cap = { t: 6, html: showCap };
  tone(784, .5, .12, 0, 'sine', 'station');
  tone(587, .7, .12, .25, 'sine', 'station');
  logAudioEvent(`Announce (${settings.annLang})`);

  if (settings.mute || !settings.voice || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const voices = speechSynthesis.getVoices();
    const pairs = settings.annLang === 'en'
      ? [[en, 'en']]
      : settings.annLang === 'hi'
        ? [[hi, 'hi']]
        : settings.annLang === 'gu'
          ? [[gu, 'gu']]
          : [[en, 'en'], [hi, 'hi'], [gu, 'gu']];

    pairs.forEach(([text, lang]) => {
      const v = voices.find(x => x.lang.startsWith(lang + '-IN')) || voices.find(x => x.lang.startsWith(lang));
      if (!v && lang !== 'en') return;
      const u = new SpeechSynthesisUtterance(text);
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'en-IN';
      u.volume = Math.max(0, Math.min(1, settings.volume * settings.annVol));
      u.rate = .95;
      speechSynthesis.speak(u);
    });
  } catch (e) {}
}

const ramp = (p, v) => p.setTargetAtTime(v, AC.currentTime, .08);

export function sound() {
  if (!AC) return;
  const on = S.mode !== 'menu' && !S.paused && !settings.mute;
  const v = S.v;
  const inCab = S.cam === 0 && S.mode !== 'passenger';
  const extAtten = inCab ? 0.85 : 1.1;

  ramp(snd.m1.frequency, 42 + v * 11 + S.trac * 14);
  ramp(snd.m2.frequency, 126 + v * 38 + S.trac * 24);
  ramp(snd.mg.gain, on && S.systems ? ((v > .1 ? .025 : .006) + S.trac * .07) * extAtten : 0);
  ramp(snd.roll.gain, on ? Math.min(.35, v * .014) * (inTunnel(S.s) ? 1.8 : 1) * extAtten : 0);
  ramp(snd.brake.gain, on && v > .3 && v < 8 && (S.brk > .2 || S.emg) ? .05 : 0);

  const atSt = Math.abs(S.s - 31 - STATIONS[seg(S.s + 260)].c) < 90;
  const paxFactor = Math.min(1.6, 0.5 + S.pax / 120);
  ramp(snd.amb.gain, on && atSt ? (S.door > .3 ? .085 : .042) * paxFactor : .004);
  ramp(snd.cab.gain, on && S.systems && inCab ? .018 : 0);
  ramp(snd.rain.gain, on && envState.rainIntensity > 0.05 && !inTunnel(S.s) ? envState.rainIntensity * (inCab ? .04 : .09) : 0);
  ramp(snd.musicGain.gain, on ? .04 : .02);
  ramp(snd.horn.gain, on && S.systems && keys.h ? .14 : 0);

  // Periodic rail-joint clack every 18 m
  if (on && v > 1.5) {
    const ds = Math.abs(S.s - lastJointS);
    lastJointS = S.s;
    jointDistAcc += ds;
    if (jointDistAcc >= 18) {
      jointDistAcc -= 18;
      playTrackJoint();
    }
  } else {
    lastJointS = S.s;
  }
}

export function getAudioDebugInfo() {
  return {
    active: !!AC,
    muted: settings.mute,
    masterVol: Math.round(settings.volume * 100) + '%',
    lang: settings.annLang.toUpperCase(),
    weather: envState.weatherKey,
    time: settings.time,
    mode: S.mode,
    events: audioEvents
  };
}
