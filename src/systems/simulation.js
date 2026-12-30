import { $ } from '../engine/three.js';
import { canvas } from '../engine/renderer.js';
import { CURVE, END, LAST, STATIONS, clamp, frame, inTunnel, seg, setActiveRoute, stopAt } from '../config/route.js';
import { CORRIDORS, findShortestRoute } from '../config/network.js';
import { settings } from '../config/settings.js';
import { rebuildCity } from '../world/city.js';
import { rebuildLandmarks } from '../world/landmarks.js';
import { holdSignals, rebuildSignals } from '../world/stations.js';
import {
  activeTransferCount, exchange, initOnboardPassengers, movePeople,
  notifyTrainApproaching, paxStationHide, placeCrowd, resetPaxStation
} from '../entities/passengers.js';
import { announce, hiss, initAudio, playAlarm, playButton, playNotch, playStartup, tone } from './audio.js';
import { resetLastCam } from './camera.js';
import { DIFFICULTIES, MISSIONS, career, evaluateMissionResult } from './career.js';
import { comp, recordCompetitiveRun, unlockAchievement } from './achievements.js';
import { ghost, saveGhostIfBest, startGhostSession, stepGhost } from './ghost.js';
import { replay } from './replay.js';
import { triggerAutosave } from './saveManager.js';
import { cityExplore, enterCityExplore, exitCityExplore, updateCityExplore } from './cityExplore.js';
import { envState } from './weather.js';
import {
  allDoorsClosed, anyDoorObstructed, coachDoors, getAlignmentInfo,
  getPlatformSideLabel, resetDoors, stepCoachDoors
} from './doors.js';
import { explore, toggleExplore, updateExplore } from './explore.js';
import { getNetworkStats, occ, stepOCC } from './occ.js';
import { enterPassengerMode, paxPlayer, updatePassengerPlayer } from './passengerMode.js';
import { MAX_NOTCH, MIN_NOTCH, computeStoppingDistance, computeTrainMassKg, stepPhysics } from './physics.js';
import { computePermittedSpeed, evaluateATP, getNextSignalInfo, stepAITrains } from './signalling.js';
import { modal } from '../ui/hud.js';
import { openTicketKiosk } from '../ui/ticketModal.js';
import { openNetworkMap } from '../ui/networkMap.js';
import { S, keys, points, say } from './state.js';

export const loadMultiplier = () => settings.load === 'heavy' ? 1.8 : settings.load === 'light' ? 0.45 : 1.0;
export const stationHere = () => STATIONS.find(st => Math.abs(S.s - stopAt(st.i)) <= 6);
export const stoppingDistance = () => computeStoppingDistance(S.v, S.massKg, frame(S.s).pitch, 0.75);

export function driverAssistHint() {
  const diff = DIFFICULTIES[career.difficulty] || DIFFICULTIES.normal;
  if (!settings.assist || !diff.assistAllowed || S.mode === 'menu') return '';
  if (!S.systems) return 'ASSIST: Press START (Tab)';
  if (S.parkBrk) return 'ASSIST: Release Park Brake (B)';
  if (S.reverser === 0) return 'ASSIST: Select FWD (G)';
  if (S.door > 0) return 'ASSIST: Close Doors (Q)';
  if (S.over) return 'ASSIST: Overspeed! Apply B2–B4 (S)';
  const next = STATIONS[S.idx + 1];
  const lim = speedLimit();
  const kmh = S.v * 3.6;
  if (next) {
    const dist = stopAt(next.i) - S.s;
    const recBrake = computeStoppingDistance(S.v, S.massKg, frame(S.s).pitch, 0.65) + 18;
    if (dist <= 6 && dist >= -6) {
      return S.v < 0.2 ? 'ASSIST: Stopped on mark — Open Doors (E)' : 'ASSIST: Hold B3–B4 to stop at mark';
    }
    if (dist < recBrake && S.v > 1.5) {
      return `ASSIST: Brake now (B3) · Stop in ${Math.round(dist)} m`;
    }
    if (dist < recBrake + 45 && S.v > 4) {
      return `ASSIST: Prepare to brake in ${Math.max(0, Math.round(dist - recBrake))} m`;
    }
  }
  if (kmh < lim - 8 && S.notch < 3) return `ASSIST: Apply T3–T4 (target ${lim - 4} km/h)`;
  if (kmh >= lim - 5 && S.notch > 0) return 'ASSIST: Coast (X) at target speed';
  return `ASSIST: Cruise ${Math.round(kmh)}/${lim} km/h`;
}

export function resetAt(i) {
  Object.assign(S, {
    s: stopAt(i),
    v: 0,
    trac: 0,
    brk: 0,
    notch: 0,
    emg: false,
    door: 0,
    want: 'closed',
    warn: 0,
    closedFor: 9,
    idx: i,
    dwell: 0,
    served: true,
    overshot: false,
    usedEmg: false,
    usedOver: false,
    announced: false,
    done: false,
    accel: 0,
    brakeBar: 5.0
  });
  S.cap = S.msg = null;
  resetDoors(false);
  resetPaxStation();
  placeCrowd(i);
  holdSignals.forEach(h => {
    h.clear = h.from < i;
    h.wait = 0;
  });
}

export function start(mode) {
  initAudio();
  const def = findShortestRoute('vastral-gam', 'thaltej-gam');
  setActiveRoute(def.stations, def.corrs);
  rebuildCity();
  rebuildLandmarks();
  rebuildSignals();
  resetAt(0);
  initOnboardPassengers(36);
  exitCityExplore();
  Object.assign(S, {
    mode,
    paused: false,
    score: 0,
    door: 1,
    want: 'open',
    served: true,
    cam: 0,
    head: true,
    time: 0,
    systems: false,
    reverser: 0,
    parkBrk: true,
    wiper: false,
    wiperPhase: 0,
    doorFaultMode: false,
    doorFaultCoach: -1,
    missionId: 'pro-1',
    stopErrors: [],
    overspeedCount: 0,
    emgCount: 0,
    spadCount: 0
  });
  resetDoors(true);
  startGhostSession();
  paxPlayer.active = false;
  explore.active = false;
  exitCityExplore();
  resetLastCam();
  $('menu').classList.add('hide');
  $('modal').classList.add('hide');
  $('hud').classList.remove('hide');
  canvas.focus();
  say(
    mode === 'mission'
      ? 'Mission 01: press START (or Tab) to activate train systems'
      : 'Free Drive: press START (or Tab) to activate train systems',
    6
  );
}

export function startCustomRoute(route, mode, preserveState = false) {
  if (!route || !route.stations?.length) return;
  initAudio();
  const prevScore = preserveState ? S.score : 0;
  const prevPax = preserveState ? S.pax : 36;
  const prevSys = preserveState ? S.systems : false;
  setActiveRoute(route.stations, route.corrs);
  rebuildCity();
  rebuildLandmarks();
  rebuildSignals();
  resetAt(0);
  initOnboardPassengers(prevPax);
  exitCityExplore();
  startGhostSession();
  Object.assign(S, {
    mode,
    paused: false,
    score: prevScore,
    door: 1,
    want: 'open',
    served: true,
    cam: 0,
    head: true,
    time: 0,
    systems: prevSys,
    reverser: prevSys ? 1 : 0,
    parkBrk: !prevSys,
    wiper: false,
    wiperPhase: 0
  });
  paxPlayer.active = false;
  explore.active = false;
  exitCityExplore();
  resetLastCam();
  $('menu').classList.add('hide');
  $('modal').classList.add('hide');
  $('hud').classList.remove('hide');
  canvas.focus();
  const fromName = route.stations[0].en;
  const toName = route.stations[route.stations.length - 1].en;
  say(`Route set: ${fromName} → ${toName} (${route.stations.length} stations)`, 5, 'ok');
}

export function startPassengerMode(route) {
  initAudio();
  const r = route || findShortestRoute('vastral-gam', 'thaltej-gam');
  setActiveRoute(r.stations, r.corrs);
  rebuildCity();
  rebuildLandmarks();
  rebuildSignals();
  resetAt(0);
  initOnboardPassengers(36);
  exitCityExplore();
  Object.assign(S, {
    mode: 'passenger',
    paused: false,
    score: 0,
    s: Math.max(15, stopAt(0) - 90),
    v: 10,
    door: 0,
    want: 'closed',
    served: false,
    cam: 0,
    head: true,
    time: 0,
    systems: true,
    reverser: 1,
    parkBrk: false,
    wiper: false,
    wiperPhase: 0,
    ticket: null
  });
  explore.active = false;
  enterPassengerMode(0, 'concourse');
  resetLastCam();
  $('menu').classList.add('hide');
  $('modal').classList.add('hide');
  $('hud').classList.remove('hide');
  canvas.focus();
  say(`Passenger Mode: Buy a ticket at the TVM (E), scan at AFC gates, and board at Platform 1!`, 7, 'ok');
}

export function switchPlayMode() {
  if (S.mode === 'menu') return;
  playButton();
  if (S.mode === 'passenger') {
    paxPlayer.active = false;
    S.mode = 'mission';
    S.cam = 0;
    say('Switched to Driver Mode (Cab)', 2.5, 'ok');
  } else if (!explore.active && S.v < 0.2) {
    S.mode = 'passenger';
    enterPassengerMode(S.idx, 'platform');
    say('Switched to Passenger Mode (First-Person)', 2.5, 'ok');
  } else {
    toggleExplore();
  }
}

export function startCareerMission(m) {
  const route = findShortestRoute(m.from, m.to);
  if (!route) return;
  settings.weather = m.weather || 'clear';
  settings.time = m.time || 'day';
  settings.crowd = m.crowd || 'medium';
  startCustomRoute(route, 'mission', false);
  S.missionId = m.id;
  S.stopErrors = [];
  S.overspeedCount = 0;
  S.emgCount = 0;
  S.spadCount = 0;
  S.doorFaultMode = !!m.doorFault;
  if (m.doorFault) {
    S.systems = true;
    S.parkBrk = false;
    S.reverser = 1;
    S.dwell = 0;
  }
  say(`Mission: ${m.title} (${career.difficulty.toUpperCase()})`, 5, 'ok');
}
export function startCompetitiveChallenge(ch) {
  const route = findShortestRoute(ch.from, ch.to);
  if (!route) return;
  settings.weather = ch.weather || 'clear';
  settings.time = ch.time || 'day';
  settings.crowd = ch.crowd || 'medium';
  startCustomRoute(route, 'mission', false);
  S.missionId = ch.id;
  S.stopErrors = [];
  S.overspeedCount = 0;
  S.emgCount = 0;
  S.spadCount = 0;
  ghost.visible = true;
  say(`Challenge: ${ch.title}`, 5, 'ok');
}

export function startDoorFaultChallenge() {
  const m = MISSIONS.find(x => x.id === 'spc-fault');
  if (m) startCareerMission(m);
}

export function retryObstructedDoors() {
  if (!anyDoorObstructed()) {
    say('No door obstruction detected', 2);
    return;
  }
  playButton();
  hiss(.4, .1);
  for (const c of coachDoors) c.obstructed = false;
  S.want = 'closed';
  S.warn = 1.6;
  if (S.doorFaultMode) {
    points(150);
    S.doorFaultMode = false;
    say('Door fault cleared! +150 Safety Bonus. Verify CLOSED & depart.', 4.5, 'ok');
  } else {
    say('Door obstruction cleared — closing doors', 3, 'ok');
  }
}

export function extendDwell(sec = 5) {
  if (S.door === 0) {
    say('Dwell timer only active while doors are open', 2, 'warn');
    return;
  }
  playButton();
  S.dwell += sec;
  say(`Dwell extended +${sec}s (${S.dwell.toFixed(1)}s)`, 2, 'ok');
}

export function toggleAutoDoors() {
  playButton();
  S.autoDoors = !S.autoDoors;
  say('Automatic station doors ' + (S.autoDoors ? 'ENABLED' : 'MANUAL'), 2);
}
export function finishPassengerJourney() {
  const m = Math.floor(S.time / 60);
  const sec = String(Math.floor(S.time % 60)).padStart(2, '0');
  const fromName = STATIONS[0]?.en || 'Start';
  const toName = STATIONS[LAST]?.en || 'Terminus';
  paxPlayer.active = false;
  const res = evaluateMissionResult({
    missionId: S.missionId,
    score: S.score,
    stopErrors: S.stopErrors,
    overspeedCount: S.overspeedCount,
    emgCount: S.emgCount,
    spadCount: S.spadCount,
    distKm: +((STATIONS[LAST]?.c || 500) / 1000).toFixed(2),
    durationSec: S.time,
    weatherKey: envState.weatherKey,
    isPassengerMode: true
  });
  recordCompetitiveRun({
    mode: 'passenger',
    routeLabel: `${fromName} → ${toName}`,
    stationCount: STATIONS.length,
    score: res.finalScore,
    timeSec: S.time,
    distKm: +((STATIONS[LAST]?.c || 500) / 1000).toFixed(2),
    accuracyPct: res.accuracyPct,
    safetyPct: res.safetyPct,
    maxPax: S.pax,
    weatherKey: envState.weatherKey,
    timeKey: settings.time,
    isPassengerMode: true
  });
  saveGhostIfBest(S.time);
  triggerAutosave();
  modal(
    'Passenger Journey Complete!',
    `You travelled from ${fromName} to ${toName} in ${m}:${sec}.<br><b>Reward: +₹25 Wallet Bonus (Balance: ₹${paxPlayer.wallet})</b>`,
    [['Travel Again', () => startPassengerMode({ stations: STATIONS, corrs: [] })], ['Main Menu', toMenu]]
  );
  S.paused = true;
}

export function toMenu() {
  S.mode = 'menu';
  S.paused = false;
  S.cap = null;
  paxPlayer.active = false;
  explore.active = false;
  exitCityExplore();
  replay.playing = false;
  replay.recording = false;
  try { speechSynthesis.cancel(); } catch (e) {}
  for (const id of ['hud', 'occPanel', 'modal', 'replayBar', 'photoBar', 'ttModal', 'netModal', 'ticketModal', 'careerModal', 'challengeModal', 'saveModal', 'audioDebug']) {
    $(id)?.classList.add('hide');
  }
  $('menu').classList.remove('hide');
  window.metroRefreshMenu?.();
  resetAt(0);
}

export function startCityExploreMode() {
  initAudio();
  const def = findShortestRoute('vastral-gam', 'thaltej-gam');
  setActiveRoute(def.stations, def.corrs);
  rebuildCity();
  rebuildLandmarks();
  rebuildSignals();
  resetAt(0);
  S.mode = 'free';
  S.paused = false;
  paxPlayer.active = false;
  explore.active = false;
  enterCityExplore(STATIONS[0].c, -11.5);
  resetLastCam();
  $('menu').classList.add('hide');
  $('modal').classList.add('hide');
  $('hud').classList.remove('hide');
  canvas.focus();
}

export function startOCCMode() {
  initAudio();
  const def = findShortestRoute('vastral-gam', 'thaltej-gam');
  setActiveRoute(def.stations, def.corrs);
  rebuildCity();
  rebuildSignals();
  resetAt(0);
  S.mode = 'occ';
  S.paused = false;
  occ.alerts = [];
  occ.activeChallenge = null;
  resetLastCam();
  $('menu').classList.add('hide');
  $('hud').classList.add('hide');
  $('modal').classList.add('hide');
  $('occPanel')?.classList.remove('hide');
  say('Operations Control Centre (OCC) Active', 4, 'ok');
}

export function startCabSystems() {
  if (S.systems) return;
  initAudio();
  S.systems = true;
  playStartup();
  say('Train systems active. Release parking brake (B) & select FWD.', 4, 'ok');
}

export function stopCabSystems() {
  if (!S.systems) return;
  if (S.v > 0.1) {
    playAlarm();
    say('Cannot shut down systems while train is moving!', 2.5, 'bad');
    return;
  }
  playButton();
  S.systems = false;
  S.notch = 0;
  S.trac = 0;
  S.reverser = 0;
  S.parkBrk = true;
  say('Train systems shut down. Parking brake engaged.', 3, 'warn');
}

export function setReverser(dir) {
  if (!S.systems) {
    playAlarm();
    say('Activate train systems first (START)', 2.5, 'warn');
    return;
  }
  if (S.v > 0.1) {
    playAlarm();
    say('Stop the train before changing direction', 2.5, 'bad');
    return;
  }
  if (S.reverser === dir) return;
  S.reverser = dir;
  playNotch();
  say('Direction: ' + (dir === 1 ? 'FORWARD' : dir === -1 ? 'REVERSE' : 'NEUTRAL'), 2);
}

export function toggleParkBrake() {
  if (!S.systems && S.parkBrk) {
    playAlarm();
    say('Activate train systems first (START)', 2.5, 'warn');
    return;
  }
  if (!S.parkBrk && S.v > 0.5) {
    playAlarm();
    say('Stop the train before engaging parking brake', 2.5, 'bad');
    return;
  }
  S.parkBrk = !S.parkBrk;
  if (!S.parkBrk) hiss(.45, .14);
  else playNotch();
  say(S.parkBrk ? 'Parking brake APPLIED' : 'Parking brake RELEASED', 2, S.parkBrk ? 'warn' : 'ok');
}

export function toggleWiper() {
  playButton();
  S.wiper = !S.wiper;
  say('Wipers ' + (S.wiper ? 'ON' : 'OFF'), 1.5);
}

export function cycleOpMode() {
  playButton();
  S.opMode = S.opMode === 'atp' ? 'assisted' : S.opMode === 'assisted' ? 'manual' : 'atp';
  const label = S.opMode === 'atp' ? 'ATP-PROTECTED' : S.opMode === 'assisted' ? 'ASSISTED' : 'MANUAL';
  say(`Operating Mode: ${label}`, 2.5, 'ok');
}

export function ackWarning() {
  playButton();
  S.warningAck = true;
  say('Warning acknowledged', 1.8);
}

export function setNotch(n) {
  const next = clamp(Math.round(n), MIN_NOTCH, MAX_NOTCH);
  if (next > 0) {
    if (!S.systems) {
      playAlarm();
      say('Activate train systems first (START / Tab)', 2.5, 'warn');
      return;
    }
    if (S.parkBrk) {
      playAlarm();
      say('Release parking brake first (B)', 2.5, 'warn');
      return;
    }
    if (S.reverser === 0) {
      playAlarm();
      say('Select FORWARD direction first (G)', 2.5, 'warn');
      return;
    }
    if (S.door > 0) {
      playAlarm();
      say('Traction interlocked: close the doors (Q)', 2.5, 'warn');
      return;
    }
    if (S.emg) {
      playAlarm();
      say('Emergency brake active! Stop and release (Space / B)', 2.5, 'bad');
      return;
    }
  }
  if (next !== S.notch) {
    S.notch = next;
    playNotch();
    if (next < 0 && S.v > 0) hiss(.22, .06);
  }
}

export function stepNotch(delta) {
  setNotch(S.notch + delta);
}

export function applyEmergencyBrake() {
  if (S.emg && S.v === 0) {
    S.emg = false;
    S.notch = 0;
    hiss(.6, .16);
    say('Emergency brake released', 2, 'ok');
    return;
  }
  if (!S.emg) {
    S.emg = S.usedEmg = true;
    S.trac = 0;
    S.notch = -4;
    playAlarm();
    hiss(1.2, .25);
    say('Emergency brake applied!', 2.5, 'bad');
  }
}

export function openDoors(requestedSide = 'auto') {
  if (S.v > 0.1) {
    playAlarm();
    say('Doors are locked while the train is moving', 2.5, 'bad');
    return;
  }
  const st = stationHere();
  const align = getAlignmentInfo(S.s, st);
  if (!st || !align.aligned) {
    playAlarm();
    say(`Alignment error (${align.label}) — stop at platform marker!`, 3.5, 'warn');
    return;
  }
  const expectedSide = st.ug ? 'right' : 'left';
  if (requestedSide !== 'auto' && requestedSide !== expectedSide) {
    playAlarm();
    say(`Wrong side! Platform is on the ${expectedSide.toUpperCase()}`, 3, 'bad');
    return;
  }
  if (S.want === 'open') return;
  playButton();
  S.want = 'open';
  S.warn = 0;
  hiss(.9, .12);
  tone(988, .18, .12);
  tone(1319, .3, .12, .2);
  if (st.i === S.idx + 1) {
    const err = Math.abs(S.s - stopAt(st.i));
    S.stopErrors.push(err);
    const p = err <= .5 ? 150 : err <= 1.5 ? 110 : err <= 3.5 ? 75 : 40;
    const gradeLabel = err <= .5 ? 'PERFECT' : err <= 1.5 ? 'EXCELLENT' : err <= 3.5 ? 'GOOD' : 'OK';
    const bonus = (S.usedEmg ? 0 : 25) + (S.usedOver ? 0 : 25);
    points(p + bonus);
    say(`${gradeLabel} stop at ${st.en}: ${err.toFixed(1)} m from mark${S.mode === 'mission' ? `, +${p + bonus} pts` : ''}`, 5, 'ok');
    S.idx = st.i;
    S.dwell = 7;
    S.served = true;
    S.usedEmg = S.usedOver = S.overshot = false;
    S.announced = false;
    placeCrowd(st.i);
    const x = exchange(st.i);
    announce(`${st.en}. Please mind the gap.`, `${st.en}. कृपया अंतर का ध्यान रखें।`, `${st.gu}. કૃપા કરીને અંતરનું ધ્યાન રાખો.`);
    if (st.interchange && st.i < LAST) {
      const conns = st.corridors.map(c => CORRIDORS[c].short).join(' / ');
      say(`Interchange at ${st.en} (${conns}) — press M to switch lines`, 5, 'ok');
    }
  } else {
    say(`Doors open (${expectedSide.toUpperCase()} side)`, 2);
  }
}

export function closeDoors() {
  if (allDoorsClosed() || S.want === 'closed') return;
  if (anyDoorObstructed()) {
    playAlarm();
    say('Door obstruction! Click Retry Door (I) to clear', 3, 'bad');
    return;
  }
  if (S.dwell > 2 || activeTransferCount() > 0) {
    playAlarm();
    say('Passengers are still boarding/alighting, wait a moment', 2.5, 'warn');
    return;
  }
  playButton();
  S.want = 'closed';
  S.warn = 2.2;
  for (let i = 0; i < 6; i++) tone(1050, .18, .14, i * .34, 'square');

  // Door Fault Challenge: trigger obstruction on Coach 2
  if (S.doorFaultMode && S.doorFaultCoach === -1) {
    S.doorFaultCoach = 1;
    coachDoors[1].obstructed = true;
    playAlarm();
    say('DOOR FAULT: Coach 2 obstructed! Press Retry Door (I) to clear.', 6, 'bad');
    return;
  }

  const n = STATIONS[S.idx + 1];
  if (n) {
    announce(`Doors closing. Next station is ${n.en}.`, `दरवाज़े बंद हो रहे हैं। अगला स्टेशन ${n.en} है।`, `દરવાજા બંધ થઈ રહ્યા છે. આગલું સ્ટેશન ${n.gu} છે.`);
  }
}

export function reset() {
  if (S.mode === 'menu') return;
  if (S.overshot) {
    const t = S.idx + 1;
    S.s = stopAt(t);
    S.v = 0;
    S.trac = S.brk = 0;
    S.notch = 0;
    S.emg = false;
    S.overshot = false;
    points(-50);
    say('Train repositioned at the stop mark (−50)', 3, 'warn');
  } else {
    resetAt(S.idx);
    S.door = 1;
    S.want = 'open';
    points(-50);
    say(`Train reset to ${STATIONS[S.idx].en}`, 3, 'warn');
  }
}

export const holdAhead = () => S.mode === 'mission' ? holdSignals.find(h => h.from === S.idx && !h.clear && h.s > S.s - 1) : null;

export function speedLimit() {
  const sigInfo = getNextSignalInfo(S.s, S.door > 0, S.closedFor, S.idx);
  let lim = computePermittedSpeed(S.s, S.idx, sigInfo);
  const hold = holdAhead();
  if (hold && hold.s - S.s < 170) lim = Math.min(lim, 30);
  return lim;
}

export function limitAhead(lim) {
  const next = STATIONS[S.idx + 1];
  const hold = holdAhead();
  const list = [];
  if (next) {
    const d = stopAt(next.i) - S.s;
    list.push([d - 170, 40], [d - 30, 25]);
  }
  if (hold) list.push([hold.s - S.s - 170, 30]);
  const a = list.filter(([d, v]) => d > 0 && d < 260 && v < lim).sort((p, q) => p[0] - q[0])[0];
  return a ? `${a[1]} in ${Math.round(a[0] / 10) * 10} m` : '';
}

export function signal() {
  const hold = holdAhead();
  if (hold && hold.s - S.s < 320) return 'RED';
  const sigInfo = getNextSignalInfo(S.s, S.door > 0, S.closedFor, S.idx);
  return sigInfo.aspect;
}

export function finish() {
  const m = Math.floor(S.time / 60);
  const sec = String(Math.floor(S.time % 60)).padStart(2, '0');
  const fromName = STATIONS[0]?.en || 'Start';
  const toName = STATIONS[LAST]?.en || 'Terminus';
  if (S.mode === 'mission') {
    const res = evaluateMissionResult({
      missionId: S.missionId,
      score: S.score,
      stopErrors: S.stopErrors,
      overspeedCount: S.overspeedCount,
      emgCount: S.emgCount,
      spadCount: S.spadCount,
      distKm: +((STATIONS[LAST]?.c || 500) / 1000).toFixed(2),
      durationSec: S.time,
      weatherKey: envState.weatherKey,
      isPassengerMode: false
    });
    const newGhost = saveGhostIfBest(S.time);
    const compRes = recordCompetitiveRun({
      mode: 'mission',
      routeLabel: `${fromName} → ${toName}`,
      stationCount: STATIONS.length,
      score: res.finalScore,
      timeSec: S.time,
      distKm: +((STATIONS[LAST]?.c || 500) / 1000).toFixed(2),
      accuracyPct: res.accuracyPct,
      safetyPct: res.safetyPct,
      overspeedCount: S.overspeedCount,
      emgCount: S.emgCount,
      spadCount: S.spadCount,
      maxPax: S.pax,
      stopErrors: S.stopErrors,
      weatherKey: envState.weatherKey,
      timeKey: settings.time
    });
    const stars = '★'.repeat(res.stars) + '☆'.repeat(5 - res.stars);
    triggerAutosave();
    const unlockTxt = res.unlockedNow.length ? `<br><span style="color:#5fd68a">Unlocked: ${res.unlockedNow.join(', ')}</span>` : '';
    const achTxt = compRes.newlyUnlocked.length ? `<br><span style="color:#facc15">Achievements: ${compRes.newlyUnlocked.map(a => a.name).join(', ')}</span>` : '';
    const ghostTxt = newGhost ? `<br><span style="color:#38bdf8">New Personal Best Ghost Recorded!</span>` : '';
    const lvlTxt = res.leveledUp ? `<br><b style="color:#38bdf8">LEVEL UP! Driver Level ${res.newLevel}</b>` : '';
    saveGhostIfBest(S.time);
  triggerAutosave();
  modal(
      'Mission Complete',
      `<div style="font-size:24px;color:#facc15;margin:6px 0">${stars}</div>
      Route: ${fromName} → ${toName} (${m}:${sec})<br>
      Score: <b>${res.finalScore}</b> · Accuracy: <b>${res.accuracyPct}%</b> · Safety: <b>${res.safetyPct}%</b><br>
      XP Earned: <b style="color:#5fd68a">+${res.xpEarned} XP</b>${lvlTxt}${unlockTxt}${achTxt}${ghostTxt}`,
      [
        ['Replay Mission', () => {
          const curM = MISSIONS.find(x => x.id === S.missionId);
          if (curM) startCareerMission(curM);
          else startCustomRoute({ stations: STATIONS, corrs: [] }, S.mode);
        }],
        ['Career Hub', () => { toMenu(); window.metroOpenCareer?.(); }],
        ['Main Menu', toMenu]
      ]
    );
  } else {
    saveGhostIfBest(S.time);
  triggerAutosave();
  modal(
      'End of the line',
      `You drove ${fromName} to ${toName} in ${m}:${sec}.`,
      [['Drive again', () => startCustomRoute({ stations: STATIONS, corrs: [] }, S.mode)], ['Main menu', toMenu]]
    );
  }
  S.paused = true;
}

export function setPause(p) {
  if (S.mode === 'menu' || S.done) return;
  S.paused = p;
  for (const k in keys) keys[k] = false;
  try { p ? speechSynthesis.pause() : speechSynthesis.resume(); } catch (e) {}
  if (p) modal('Paused', 'Press P to continue.', [['Resume', () => setPause(false)], ['Main menu', toMenu]]);
  else $('modal').classList.add('hide');
}

let holdStepT = 0;

export function update(dt) {
  if (S.mode === 'menu' || S.paused) return;
  S.time += dt;

  if (S.mode === 'occ') {
    stepAITrains(dt, S.s);
    stepOCC(dt);
    return;
  }

  if (cityExplore.active) {
    updateCityExplore(dt, {
      onEnterStation: idx => {
        exitCityExplore();
        enterPassengerMode(idx, 'street');
        say(`Entered ${STATIONS[idx]?.en} Station!`, 3, 'ok');
      }
    });
    stepAITrains(dt, S.s);
    return;
  }

  if (explore.active) {
    updateExplore(dt);
    movePeople(dt);
    return;
  }

  // wipers
  if (S.wiper) {
    S.wiperPhase = (S.wiperPhase + dt * 3.2) % (Math.PI * 2);
  } else if (S.wiperPhase > 0.02) {
    S.wiperPhase = Math.max(0, S.wiperPhase - dt * 4);
  } else {
    S.wiperPhase = 0;
  }

  // doors (per-coach step + automatic station arrival opening)
  stepCoachDoors(dt, activeTransferCount());
  const nextArr = STATIONS[S.idx + 1];
  if (
    S.autoDoors &&
    S.mode !== 'passenger' &&
    S.v === 0 &&
    nextArr &&
    S.want === 'closed' &&
    getAlignmentInfo(S.s, nextArr).aligned
  ) {
    openDoors('auto');
  }

  if (S.mode === 'passenger') {
    updatePassengerPlayer(dt, {
      onOpenTicket: id => openTicketKiosk(id),
      onOpenMap: id => openNetworkMap(id),
      onCompleteJourney: finishPassengerJourney
    });
    // Automated metro train driver in Passenger Mode
    S.systems = true;
    S.parkBrk = false;
    S.reverser = 1;
    const targetIdx = !S.served && S.s < stopAt(0) + 6 ? 0 : Math.min(LAST, S.idx + 1);
    const targetDist = stopAt(targetIdx) - S.s;
    const stopD = computeStoppingDistance(S.v, S.massKg, frame(S.s).pitch, 0.72);
    if (S.door > 0) {
      S.notch = 0;
      if (S.dwell <= 0 && S.idx < LAST) closeDoors();
    } else if (Math.abs(targetDist) <= 4 && S.v < 0.25) {
      S.v = 0;
      S.notch = -3;
      if (!S.served || S.idx < targetIdx) {
        if (targetIdx === 0 && !S.served) {
          S.served = true;
          S.want = 'open';
          S.dwell = 12;
          hiss(.9, .12);
          say(`Train arrived at ${STATIONS[0].en} — Board now!`, 5, 'ok');
        } else {
          openDoors();
          S.dwell = 10;
        }
      }
    } else if (S.sigAspect === 'RED' && S.sigDist < stopD + 18) {
      S.notch = -4;
    } else if (targetDist < stopD + 14) {
      S.notch = targetDist < 12 ? -4 : -3;
    } else {
      const lim = speedLimit();
      if (S.v * 3.6 < lim - 6) S.notch = 3;
      else if (S.v * 3.6 > lim - 2) S.notch = 0;
    }
  } else {
    // controller: notch stepping when holding W / S
    const pw = keys.w || keys.arrowup;
    const bk = keys.s || keys.arrowdown;
    if (pw || bk) {
      holdStepT += dt;
      if (holdStepT >= .18) {
        holdStepT = 0;
        if (pw && !bk) stepNotch(1);
        else if (bk && !pw) stepNotch(-1);
      }
    } else {
      holdStepT = .18; // immediate response on next tap
    }
  }

  const locked = S.door > 0 || !S.systems || S.parkBrk || S.reverser === 0;
  if (locked && S.notch > 0) S.notch = 0;

  stepAITrains(dt, S.s);
  const sigInfo = getNextSignalInfo(S.s, S.door > 0, S.closedFor, S.idx);
  const hold = holdAhead();
  const effAspect = hold && hold.s - S.s < 320 ? 'RED' : sigInfo.aspect;
  const effDist = hold && hold.s - S.s < 320 ? Math.max(0, hold.s - S.s) : sigInfo.dist;
  S.sigAspect = effAspect;
  S.nextSigAspect = sigInfo.nextAspect;
  S.sigDist = effDist;
  S.blockId = sigInfo.blockId;
  S.occupiedAhead = sigInfo.occupiedAhead;
  S.tsrLimit = sigInfo.tsrLimit;

  const lim = speedLimit();
  const kmh = S.v * 3.6;
  S.over = kmh > lim + 2;
  S.massKg = computeTrainMassKg(S.pax, loadMultiplier());
  const gradeRad = frame(S.s).pitch;

  const atpEval = evaluateATP({
    s: S.s,
    v: S.v,
    massKg: S.massKg,
    gradeRad,
    sigInfo: { ...sigInfo, aspect: effAspect, dist: effDist },
    permittedKmh: lim,
    opMode: S.opMode
  });

  if (S.over) {
    S.overT += dt;
    if (!S.warningAck && Math.floor(S.overT * 2) !== Math.floor((S.overT - dt) * 2)) tone(1500, .12, .1, 0, 'square');
    if (S.overT > 2 && !S.usedOver) {
      S.usedOver = true;
      S.overspeedCount += 1;
      points(-30);
      say('Overspeed! Brake now (K to ack)', 2.5, 'bad');
    }
  } else {
    S.overT = 0;
  }

  if (atpEval.intervene) {
    if (!S.atpActive) {
      S.atpActive = true;
      S.atpReason = atpEval.reason;
      S.notch = -5;
      playAlarm();
      say(`ATP INTERVENTION: ${atpEval.reason}`, 3.5, 'bad');
    }
  } else if (S.v < 0.2 || (!S.over && effAspect !== 'RED')) {
    S.atpActive = false;
    S.atpReason = '';
    if (!S.over) S.warningAck = false;
  }

  const atp = atpEval.atpBrake;
  const dirSign = S.reverser === -1 ? -1 : 1;
  const phys = stepPhysics({
    dt,
    v: S.v,
    trac: S.trac,
    brk: S.brk,
    notch: S.notch,
    emg: S.emg,
    parkBrk: S.parkBrk,
    locked,
    reverser: S.reverser,
    gradeRad,
    inTunnel: inTunnel(S.s),
    onCurve: !!CURVE[seg(S.s)],
    atpBrake: atp,
    massKg: S.massKg
  });

  const before = S.s;
  S.v = S.door > 0 ? 0 : phys.v;
  S.trac = phys.trac;
  S.brk = phys.brk;
  S.accel = phys.accel;
  S.motorDemand = phys.motorDemand;
  S.gradePct = phys.gradePct;

  const targetBar = S.emg ? 0.0 : S.parkBrk ? 1.2 : 5.0 - S.brk * 2.8;
  S.brakeBar += (targetBar - S.brakeBar) * Math.min(1, dt * 6);

  S.s = clamp(S.s + S.v * dirSign * dt, 10, END - 60);
  if (S.v === 0 && S.emg && !keys[' ']) S.emg = false;
  if (S.door === 0 && S.v > .5) paxStationHide();

  // signals
  for (const h of holdSignals) {
    if (S.mode === 'mission' && h.from === S.idx && !h.clear) {
      if (S.v === 0 && S.s < h.s && h.s - S.s < 90) {
        h.wait += dt;
        if (h.wait > 4) {
          h.clear = true;
          say('Signal is green. Proceed', 3, 'ok');
          tone(880, .25);
        }
      }
      if (before < h.s && S.s >= h.s && !h.clear) {
        h.clear = true;
        S.emg = S.usedEmg = true;
        S.spadCount += 1;
        S.emgCount += 1;
        S.notch = -4;
        points(-100);
        playAlarm();
        say('Signal passed at red! Emergency brake (−100)', 4, 'bad');
      }
    }
  }

  const starter = stopAt(S.idx) + 8;
  if (S.v > 0 && before < starter && S.s >= starter && S.closedFor < 1.5) {
    S.emg = true;
    S.notch = -4;
    points(-100);
    playAlarm();
    say('Departed against a red signal (−100)', 4, 'bad');
  }

  // approach and overshoot
  const next = STATIONS[S.idx + 1];
  if (next) {
    const dist = stopAt(next.i) - S.s;
    if (dist < 260 && dist > 0 && !S.announced) {
      S.announced = true;
      const right = next.ug;
      announce(
        `Arriving at ${next.en}. Doors will open on the ${right ? 'right' : 'left'}.`,
        `अगला स्टेशन ${next.en}। दरवाज़े ${right ? 'दाईं' : 'बाईं'} ओर खुलेंगे।`,
        `${next.gu} આવી રહ્યું છે. દરવાજા ${right ? 'જમણી' : 'ડાબી'} બાજુ ખૂલશે.`
      );
      say(`Approaching ${next.en}: brake to stop at the mark`, 4);
      placeCrowd(next.i);
      notifyTrainApproaching(next.i);
    }
    if (dist < -6 && !S.overshot) {
      S.overshot = true;
      points(-40);
      playAlarm();
      say(S.v > 0 ? 'Platform overshoot (−40)! Stop, then press R' : 'Platform overshoot (−40)! Press R to reposition', 6, 'bad');
    }
  }

  if (S.idx === LAST && !S.done && S.dwell <= 0 && S.mode !== 'passenger') {
    S.done = true;
    finish();
  }
  stepGhost(dt);
  movePeople(dt);
}
