import { stopAt } from '../config/route.js';

export const S = {
  mode: 'menu',
  paused: false,
  s: stopAt(0),
  v: 0,
  trac: 0,
  brk: 0,
  notch: 0,        // -5 (B-MAX) .. 0 (COAST/OFF) .. +5 (MAX)
  systems: false,  // train systems active (START / STOP)
  reverser: 0,     // -1 (REV), 0 (NEU), 1 (FWD)
  parkBrk: true,   // parking brake engaged
  wiper: false,    // windshield wipers on/off
  wiperPhase: 0,   // wiper animation phase
  emg: false,
  door: 0,
  want: 'closed',
  warn: 0,
  closedFor: 9,
  idx: 0,
  dwell: 0,
  score: 0,
  pax: 0,
  paxSitting: 0,
  paxStanding: 0,
  paxCapacity: 180,
  paxSeats: 72,
  paxBoarding: 0,
  paxExiting: 0,
  massKg: 108000,
  motorDemand: 0,
  gradePct: 0,
  served: false,
  head: true,
  cam: 0,
  time: 0,
  accel: 0,        // current longitudinal acceleration (m/s^2)
  brakeBar: 5.0,   // brake pipe / cylinder pressure indicator
  opMode: 'atp',   // 'atp' | 'assisted' | 'manual'
  atpActive: false,
  atpReason: '',
  warningAck: false,
  sigAspect: 'GREEN',
  nextSigAspect: 'GREEN',
  sigDist: 999,
  blockId: 'B01A',
  occupiedAhead: false,
  tsrLimit: null,
  autoDoors: true,
  autoDepart: false,
  doorFaultMode: false,
  doorFaultCoach: -1,
  missionId: null,
  stopErrors: [],
  overspeedCount: 0,
  emgCount: 0,
  spadCount: 0,
  cap: null,
  msg: null,
  over: false,
  overT: 0,
  usedEmg: false,
  usedOver: false,
  overshot: false,
  announced: false,
  done: false
};

export const keys = {};

export const say = (t, dur = 3.5, cls = '') => {
  S.msg = { t: dur, text: t, cls };
};

export const points = n => {
  if (S.mode === 'mission') S.score = Math.max(0, S.score + n);
};
