import { THREE } from '../engine/three.js';
import { camera, scene } from '../engine/renderer.js';
import { MAT } from '../engine/materials.js';
import { TIMES, WEATHERS, settings } from '../config/settings.js';

const RAIN_COUNT = 1500;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 3);
for (let i = 0; i < RAIN_COUNT; i++) {
  rainPos[i * 3] = (Math.random() - 0.5) * 90;
  rainPos[i * 3 + 1] = Math.random() * 45;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));

const rainMat = new THREE.PointsMaterial({
  color: 0xcbe4ff,
  size: 0.22,
  transparent: true,
  opacity: 0.55,
  depthWrite: false
});

export const rainPoints = new THREE.Points(rainGeo, rainMat);
rainPoints.frustumCulled = false;
rainPoints.visible = false;
scene.add(rainPoints);

export const envState = {
  weatherKey: 'clear',
  rainIntensity: 0,
  windIntensity: 0.1,
  fogNear: 180,
  fogFar: 960,
  timeKey: 'day',
  clockHours: 10.5
};

const WEATHER_ORDER = ['clear', 'cloudy', 'light-rain', 'heavy-rain', 'cloudy', 'haze'];
let dynTimer = 0;
let dynIdx = 0;

export function getActiveTimePreset() {
  if (settings.time === 'auto') {
    const h = envState.clockHours;
    if (h >= 5.5 && h < 7.5) return TIMES.sunrise;
    if (h >= 7.5 && h < 11.5) return TIMES.morning;
    if (h >= 11.5 && h < 16) return TIMES.afternoon;
    if (h >= 16 && h < 18.2) return TIMES.sunset;
    if (h >= 18.2 && h < 20) return TIMES.evening;
    return TIMES.night;
  }
  return TIMES[settings.time] || TIMES.day;
}

export function updateWeather(dt, underTunnel) {
  if (settings.time === 'auto') {
    envState.clockHours = (envState.clockHours + dt * 0.08) % 24;
  }

  let targetKey = settings.weather;
  if (targetKey === 'dynamic') {
    dynTimer += dt;
    if (dynTimer > 35) {
      dynTimer = 0;
      dynIdx = (dynIdx + 1) % WEATHER_ORDER.length;
    }
    targetKey = WEATHER_ORDER[dynIdx];
  }
  envState.weatherKey = targetKey;
  const w = WEATHERS[targetKey] || WEATHERS.clear;

  envState.rainIntensity += (w.rain - envState.rainIntensity) * Math.min(1, dt * 1.5);
  envState.windIntensity += (w.wind - envState.windIntensity) * Math.min(1, dt * 1.5);
  envState.fogNear += (w.fogNear - envState.fogNear) * Math.min(1, dt * 1.5);
  envState.fogFar += (w.fogFar - envState.fogFar) * Math.min(1, dt * 1.5);

  // Wet surface reflections when raining
  const wet = w.wet;
  MAT.road.roughness = 0.95 - wet * 0.72;
  MAT.floor.roughness = 0.55 - wet * 0.38;
  MAT.paver.roughness = 0.95 - wet * 0.65;

  // Rain particles (hidden underground)
  const showRain = envState.rainIntensity > 0.05 && underTunnel < 0.4;
  rainPoints.visible = showRain;
  if (showRain) {
    rainMat.opacity = 0.25 + envState.rainIntensity * 0.45;
    rainPoints.position.set(camera.position.x, camera.position.y - 10, camera.position.z);
    const pos = rainGeo.attributes.position.array;
    const fall = (22 + envState.rainIntensity * 14) * dt;
    const drift = envState.windIntensity * 4.5 * dt;
    const activeCount = Math.floor(RAIN_COUNT * (0.3 + 0.7 * envState.rainIntensity));
    for (let i = 0; i < activeCount; i++) {
      const ix = i * 3;
      pos[ix] += drift;
      pos[ix + 1] -= fall;
      if (pos[ix + 1] < -5) {
        pos[ix] = (Math.random() - 0.5) * 90;
        pos[ix + 1] = 38 + Math.random() * 6;
      }
    }
    rainGeo.setDrawRange(0, activeCount);
    rainGeo.attributes.position.needsUpdate = true;
  }
}
