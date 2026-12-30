export const TIMES = {
  sunrise: { top: 0x3b63a8, bot: 0xf4a574, sun: 0xffb370, si: 1.5, hi: .7, dir: [.75, .2, .45], night: .35 },
  morning: { top: 0x4589db, bot: 0xd5e6f7, sun: 0xfff4df, si: 2.2, hi: .95, dir: [.6, .55, .35], night: 0 },
  day: { top: 0x3f7fd0, bot: 0xcfdeee, sun: 0xfff0d8, si: 2.4, hi: 1.0, dir: [.5, .75, .3], night: 0 },
  afternoon: { top: 0x3b76c4, bot: 0xdce4ee, sun: 0xffe8c2, si: 2.3, hi: .95, dir: [-.3, .68, .4], night: 0 },
  sunset: { top: 0x2f4372, bot: 0xf28d52, sun: 0xff8a3d, si: 1.6, hi: .6, dir: [-.75, .18, -.45], night: .55 },
  evening: { top: 0x35456f, bot: 0xf2a96b, sun: 0xffa050, si: 1.9, hi: .65, dir: [-.6, .22, -.6], night: .5 },
  night: { top: 0x030716, bot: 0x17233f, sun: 0x8aa6ff, si: .3, hi: .24, dir: [.3, .7, -.4], night: 1 }
};

export const WEATHERS = {
  clear: { label: 'Clear Sunny', rain: 0, fogNear: 180, fogFar: 960, cloud: 0.3, wet: 0, wind: 0.1 },
  cloudy: { label: 'Cloudy', rain: 0, fogNear: 140, fogFar: 740, cloud: 0.75, wet: 0.1, wind: 0.3 },
  'light-rain': { label: 'Light Rain', rain: 0.45, fogNear: 95, fogFar: 520, cloud: 0.85, wet: 0.65, wind: 0.55 },
  'heavy-rain': { label: 'Heavy Rain', rain: 1.0, fogNear: 55, fogFar: 320, cloud: 0.95, wet: 1.0, wind: 0.95 },
  fog: { label: 'Dense Fog', rain: 0, fogNear: 24, fogFar: 165, cloud: 0.6, wet: 0.2, wind: 0.15 },
  haze: { label: 'Evening Haze', rain: 0, fogNear: 75, fogFar: 420, cloud: 0.45, wet: 0, wind: 0.2 }
};

const autoQuality = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ? 'medium' : 'high';

export const settings = {
  quality: autoQuality, // 'low' | 'medium' | 'high' | 'ultra'
  shadowQuality: 'high', // 'off' | 'medium' | 'high'
  renderDist: 'normal',  // 'near' | 'normal' | 'far'
  bloom: true,
  motionFx: true,
  ambientLevel: 1.0,
  volume: .7,
  trainVol: .85,
  stationVol: .75,
  annVol: .9,
  paxVol: .7,
  weatherVol: .75,
  musicVol: .25,
  mute: false,
  voice: true,
  annLang: 'all', // 'all' | 'en' | 'hi' | 'gu'
  time: 'day',    // 'sunrise' | 'morning' | 'day' | 'afternoon' | 'sunset' | 'evening' | 'night' | 'auto'
  weather: 'clear', // 'clear' | 'cloudy' | 'light-rain' | 'heavy-rain' | 'fog' | 'haze' | 'dynamic'
  assist: true,
  load: 'normal', // 'light' | 'normal' | 'heavy'
  crowd: 'medium', // 'low' | 'medium' | 'high' | 'rush'
  trafficDensity: 'medium', // 'low' | 'medium' | 'high'
  trafficEvents: true,
  camSens: 1.0,
  camInvertY: false,
  camFov: 72,
  camShake: 1.0,
  camDist: 48,
  camHeight: 12,
  camTransSpeed: 1.0,
  defaultCam: 0
};

try {
  Object.assign(settings, JSON.parse(localStorage.getItem('amdMetro') || '{}'));
} catch (e) {}

export function saveSettings() {
  try {
    localStorage.setItem('amdMetro', JSON.stringify(settings));
  } catch (e) {}
}
