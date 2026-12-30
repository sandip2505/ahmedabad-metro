import { career, saveCareer, xpForLevel } from './career.js';
import { say } from './state.js';

const COMP_KEY = 'amdMetroComp';

export const ACHIEVEMENTS = [
  // Driving
  { id: 'first-journey', cat: 'Driving', name: 'First Journey', desc: 'Complete your first metro train journey.', xp: 60 },
  { id: 'smooth-driver', cat: 'Driving', name: 'Smooth Driver', desc: 'Complete a journey without emergency braking.', xp: 80 },
  { id: 'perfect-stop', cat: 'Driving', name: 'Perfect Stop', desc: 'Stop within 0.5 m of a station mark.', xp: 90 },
  { id: 'speed-discipline', cat: 'Driving', name: 'Speed Discipline', desc: 'Complete a journey with zero overspeeds.', xp: 80 },
  { id: 'safe-operator', cat: 'Driving', name: 'Safe Operator', desc: 'Complete 3 safe journeys with >= 90% safety.', xp: 140 },
  // Passenger
  { id: 'pax-service', cat: 'Passenger', name: 'Passenger Service', desc: 'Complete a first-person Passenger Mode journey.', xp: 75 },
  { id: 'crowd-ctrl', cat: 'Passenger', name: 'Crowd Controller', desc: 'Transport 120 or more passengers on a trip.', xp: 85 },
  { id: 'door-safety', cat: 'Passenger', name: 'Door Safety', desc: 'Complete a journey with zero door faults/violations.', xp: 70 },
  { id: 'station-master', cat: 'Passenger', name: 'Station Master', desc: 'Complete 15 total station stops across runs.', xp: 100 },
  // Exploration
  { id: 'city-explorer', cat: 'Exploration', name: 'City Explorer', desc: 'Inspect or visit 2 Ahmedabad landmarks.', xp: 75 },
  { id: 'station-explorer', cat: 'Exploration', name: 'Station Explorer', desc: 'Explore station infrastructure on foot.', xp: 75 },
  { id: 'night-driver', cat: 'Exploration', name: 'Night Driver', desc: 'Complete a journey at night.', xp: 95 },
  { id: 'monsoon-driver', cat: 'Exploration', name: 'Monsoon Driver', desc: 'Complete a journey in rainy weather.', xp: 95 },
  // Dispatcher
  { id: 'traffic-ctrl', cat: 'Dispatcher', name: 'Traffic Controller', desc: 'Regulate or dispatch AI trains in OCC.', xp: 80 },
  { id: 'delay-mgr', cat: 'Dispatcher', name: 'Delay Manager', desc: 'Resolve a delayed AI train in OCC.', xp: 90 },
  { id: 'net-operator', cat: 'Dispatcher', name: 'Network Operator', desc: 'Complete an OCC Dispatcher challenge.', xp: 120 }
];

export const COMPETITIVE_CHALLENGES = [
  { id: 'tt-short', type: 'time-trial', title: 'Time Trial: East Sprint', desc: 'Vastral Gam → Apparel Park as fast & safely as possible.', from: 'vastral-gam', to: 'apparel-park', weather: 'clear', time: 'morning', crowd: 'medium' },
  { id: 'tt-multi', type: 'time-trial', title: 'Time Trial: Red Line Run', desc: 'APMC → Old High Court multi-station time trial.', from: 'apmc', to: 'old-high-court', weather: 'clear', time: 'day', crowd: 'medium' },
  { id: 'ghost-race', type: 'ghost', title: 'Ghost Race: Vastral → Apparel Park', desc: 'Race against your saved Ghost Train on the East–West line.', from: 'vastral-gam', to: 'apparel-park', weather: 'clear', time: 'day', crowd: 'low' },
  { id: 'perf-stop', type: 'precision', title: 'Perfect Stop Challenge', desc: 'Stop accurately at 4 stations with <= 1.5 m error.', from: 'vastral-gam', to: 'rabari-colony', weather: 'clear', time: 'afternoon', crowd: 'medium' },
  { id: 'sig-comp', type: 'signal', title: 'Signal Compliance Challenge', desc: 'Complete 6 stations with zero SPAD & zero overspeeds.', from: 'apmc', to: 'gandhigram', weather: 'cloudy', time: 'day', crowd: 'medium' },
  { id: 'rush-hr', type: 'rush', title: 'Rush Hour Challenge', desc: 'Heavy passenger load through Kalupur Underground.', from: 'apparel-park', to: 'old-high-court', weather: 'haze', time: 'evening', crowd: 'rush' },
  { id: 'rain-drv', type: 'rain', title: 'Rain Driving Challenge', desc: 'Heavy rain braking & visibility challenge.', from: 'apmc', to: 'old-high-court', weather: 'heavy-rain', time: 'afternoon', crowd: 'high' },
  { id: 'night-drv', type: 'night', title: 'Night Driving Challenge', desc: 'Night shift from Old High Court to Thaltej Gam.', from: 'old-high-court', to: 'thaltej-gam', weather: 'clear', time: 'night', crowd: 'low' }
];

const DAILY_POOL = [
  { id: 'daily-safe', title: 'Daily: Safe Metro Run', desc: 'Complete any journey with 0 overspeeds and 0 emergency brakes.', xp: 100 },
  { id: 'daily-rain', title: 'Daily: Monsoon Service', desc: 'Complete a journey in Light or Heavy Rain.', xp: 110 },
  { id: 'daily-pax', title: 'Daily: Carry 100+ Passengers', desc: 'Reach >= 100 passengers onboard during a trip.', xp: 95 },
  { id: 'daily-stop', title: 'Daily: Precision Stops', desc: 'Achieve 3 station stops within 1.5 m accuracy.', xp: 120 }
];

const defaultComp = () => ({
  unlocked: {}, // achievementId -> { date }
  counters: {
    journeys: 0,
    safeJourneys: 0,
    stationStops: 0,
    landmarksVisited: 0,
    stationsExplored: 0,
    occActions: 0
  },
  records: {
    bestShortTimeSec: null,
    bestMultiTimeSec: null,
    highestScore: 0,
    bestAccuracyPct: 0,
    longestSafeKm: 0,
    bestOccScore: 0,
    mostPax: 0,
    longestExploreSec: 0
  },
  leaderboard: [], // local saved runs only
  dailyCompleted: {} // 'YYYY-MM-DD' -> true
});

export const comp = defaultComp();

export function loadComp() {
  try {
    const raw = JSON.parse(localStorage.getItem(COMP_KEY) || '{}');
    Object.assign(comp, defaultComp(), raw);
    comp.counters = { ...defaultComp().counters, ...(raw.counters || {}) };
    comp.records = { ...defaultComp().records, ...(raw.records || {}) };
    if (!Array.isArray(comp.leaderboard)) comp.leaderboard = [];
  } catch (e) {}
}

export function saveComp() {
  try {
    localStorage.setItem(COMP_KEY, JSON.stringify(comp));
  } catch (e) {}
}

loadComp();

export function getTodaysDailyChallenge() {
  const dateKey = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) hash = (hash * 31 + dateKey.charCodeAt(i)) | 0;
  const ch = DAILY_POOL[Math.abs(hash) % DAILY_POOL.length];
  return { ...ch, dateKey, done: !!comp.dailyCompleted[dateKey] };
}

export function unlockAchievement(id) {
  if (comp.unlocked[id]) return null;
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return null;

  comp.unlocked[id] = { date: new Date().toISOString().slice(0, 10) };
  career.xp += ach.xp;
  while (career.xp >= xpForLevel(career.level)) {
    career.xp -= xpForLevel(career.level);
    career.level += 1;
  }
  saveCareer();
  saveComp();
  say(`🏆 Achievement Unlocked: ${ach.name} (+${ach.xp} XP)`, 5, 'ok');
  return ach;
}

export function recordCompetitiveRun({
  mode,
  routeLabel,
  stationCount,
  score,
  timeSec,
  distKm,
  accuracyPct,
  safetyPct,
  overspeedCount = 0,
  emgCount = 0,
  spadCount = 0,
  maxPax = 0,
  stopErrors = [],
  weatherKey = 'clear',
  timeKey = 'day',
  isPassengerMode = false,
  isOcc = false
}) {
  const newlyUnlocked = [];
  const tryUnlock = id => {
    const u = unlockAchievement(id);
    if (u) newlyUnlocked.push(u);
  };

  comp.counters.journeys += 1;
  comp.counters.stationStops += Math.max(0, stationCount - 1);
  if (safetyPct >= 90 && overspeedCount === 0 && spadCount === 0) {
    comp.counters.safeJourneys += 1;
  }

  // Evaluate achievements
  tryUnlock('first-journey');
  if (emgCount === 0) tryUnlock('smooth-driver');
  if (stopErrors.some(e => e <= 0.5)) tryUnlock('perfect-stop');
  if (overspeedCount === 0) tryUnlock('speed-discipline');
  if (comp.counters.safeJourneys >= 3) tryUnlock('safe-operator');
  if (isPassengerMode) tryUnlock('pax-service');
  if (maxPax >= 120) tryUnlock('crowd-ctrl');
  if (spadCount === 0) tryUnlock('door-safety');
  if (comp.counters.stationStops >= 15) tryUnlock('station-master');
  if (timeKey === 'night') tryUnlock('night-driver');
  if (weatherKey === 'light-rain' || weatherKey === 'heavy-rain') tryUnlock('monsoon-driver');
  if (isOcc) tryUnlock('net-operator');

  // Personal Best Records (only updated on genuine completion)
  if (stationCount <= 6 && (!comp.records.bestShortTimeSec || timeSec < comp.records.bestShortTimeSec)) {
    comp.records.bestShortTimeSec = Math.round(timeSec);
  }
  if (stationCount > 6 && (!comp.records.bestMultiTimeSec || timeSec < comp.records.bestMultiTimeSec)) {
    comp.records.bestMultiTimeSec = Math.round(timeSec);
  }
  if (score > comp.records.highestScore) comp.records.highestScore = score;
  if (accuracyPct > comp.records.bestAccuracyPct) comp.records.bestAccuracyPct = accuracyPct;
  if (safetyPct >= 90 && distKm > comp.records.longestSafeKm) comp.records.longestSafeKm = distKm;
  if (maxPax > comp.records.mostPax) comp.records.mostPax = maxPax;

  // Simulated Daily Challenge check
  const daily = getTodaysDailyChallenge();
  let dailyCompletedNow = false;
  if (!daily.done) {
    const ok =
      (daily.id === 'daily-safe' && overspeedCount === 0 && emgCount === 0) ||
      (daily.id === 'daily-rain' && (weatherKey === 'light-rain' || weatherKey === 'heavy-rain')) ||
      (daily.id === 'daily-pax' && maxPax >= 100) ||
      (daily.id === 'daily-stop' && stopErrors.filter(e => e <= 1.5).length >= 3);
    if (ok) {
      comp.dailyCompleted[daily.dateKey] = true;
      career.xp += daily.xp;
      saveCareer();
      dailyCompletedNow = true;
    }
  }

  // Local Leaderboard entry (strictly local real runs)
  comp.leaderboard.push({
    driverName: career.driverName,
    mode,
    route: routeLabel,
    score,
    timeSec: Math.round(timeSec),
    accuracyPct,
    safetyPct,
    date: new Date().toISOString().slice(0, 10)
  });
  comp.leaderboard.sort((a, b) => b.score - a.score);
  if (comp.leaderboard.length > 25) comp.leaderboard.length = 25;

  saveComp();
  return { newlyUnlocked, dailyCompletedNow };
}
