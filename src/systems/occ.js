import { LAST, STATIONS, clamp, stopAt } from '../config/route.js';
import { playAlarm, playButton, playStartup } from './audio.js';
import { comp, saveComp, unlockAchievement } from './achievements.js';
import { evaluateMissionResult } from './career.js';
import { aiTrains, blockIndexAt, blocks, initSignalling, trafficCtrl } from './signalling.js';
import { S, say } from './state.js';

export const CCTV_FEEDS = [
  { id: 'occ', label: 'CAM-01 · OCC CONTROL ROOM' },
  { id: 'entrance', label: 'CAM-02 · STATION ENTRANCE' },
  { id: 'ticketing', label: 'CAM-03 · TICKETING & TVM' },
  { id: 'concourse', label: 'CAM-04 · CONCOURSE & AFC' },
  { id: 'platform', label: 'CAM-05 · PLATFORM VIEW' },
  { id: 'train', label: 'CAM-06 · TRAIN EXTERIOR' }
];

export const DISPATCH_CHALLENGES = [
  {
    id: 'occ-delay',
    title: 'Challenge A — Train Delay',
    desc: 'AM-102 is delayed & held. Release/regulate traffic and restore normal flow.',
    xp: 160
  },
  {
    id: 'occ-congestion',
    title: 'Challenge B — Platform Congestion',
    desc: 'Station platform is overcrowded. Dispatch a train or regulate intervals to clear it.',
    xp: 180
  },
  {
    id: 'occ-signal',
    title: 'Challenge C — Signal Restriction',
    desc: 'A track block is restricted. Hold approaching trains safely until restriction clears.',
    xp: 190
  },
  {
    id: 'occ-door',
    title: 'Challenge D — Door Fault',
    desc: 'AM-102 reports a door fault. Hold train safely, clear fault, and resume service.',
    xp: 200
  }
];

export const occ = {
  selectedTrainId: 'AM-102',
  selectedStationIdx: 0,
  cctvFeed: 'occ',
  cctvStationIdx: 0,
  alerts: [],
  alertSeq: 1,
  alertFilter: 'all', // 'all' | 'unacked' | 'critical'
  score: 0,
  activeChallenge: null, // { id, title, timer, resolved, faultCleared }
  restrictedBlockIdx: -1,
  congestedStationIdx: -1,
  minimizePanel: false
};

export function addOCCAlert(severity, type, desc, target) {
  // Avoid duplicate active alert of same type+target
  if (occ.alerts.some(a => !a.resolved && a.type === type && a.target === target)) return;
  const time = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
  occ.alerts.unshift({
    id: occ.alertSeq++,
    severity,
    type,
    desc,
    target,
    time,
    acked: false,
    resolved: false
  });
  if (occ.alerts.length > 30) occ.alerts.pop();
  if (severity === 'CRITICAL') playAlarm();
}

export function acknowledgeOCCAlert(id) {
  const a = occ.alerts.find(x => x.id === id);
  if (a) {
    playButton();
    a.acked = true; // Does NOT automatically resolve the underlying issue
  }
}

export function holdTrainOCC(trainId) {
  const ai = aiTrains.find(t => t.id === trainId);
  if (!ai) return;
  playButton();
  ai.heldByEvent = true;
  ai.status = 'HELD BY OCC';
  occ.score += 10;
  say(`OCC: Held ${ai.trainNo}`, 2.5, 'warn');
}

export function releaseTrainOCC(trainId) {
  const ai = aiTrains.find(t => t.id === trainId);
  if (!ai) return;
  const idx = blockIndexAt(ai.s);
  const nextBlk = blocks[idx + 1];
  if (nextBlk && nextBlk.occupiedBy && nextBlk.occupiedBy !== ai.id) {
    playAlarm();
    occ.score = Math.max(0, occ.score - 25);
    addOCCAlert('CRITICAL', 'UNSAFE_DISPATCH', `Blocked release for ${ai.trainNo}: ${nextBlk.id} occupied`, ai.trainNo);
    say(`SAFETY BLOCK: Cannot release ${ai.trainNo} — ${nextBlk.id} is occupied!`, 3.5, 'bad');
    return;
  }
  if (idx === occ.restrictedBlockIdx || idx + 1 === occ.restrictedBlockIdx) {
    playAlarm();
    say(`SAFETY BLOCK: Section ${blocks[occ.restrictedBlockIdx]?.id} under signal restriction`, 3.5, 'bad');
    return;
  }
  playButton();
  ai.heldByEvent = false;
  ai.status = 'ON TIME';
  ai.delayMin = Math.max(0, ai.delayMin - 1);
  occ.score += 25;
  unlockAchievement('traffic-ctrl');
  if (ai.delayMin === 0) unlockAchievement('delay-mgr');
  say(`OCC: Released ${ai.trainNo}`, 2.5, 'ok');
}

export function removeTrainOCC(trainId) {
  const idx = aiTrains.findIndex(t => t.id === trainId);
  if (idx < 0) return;
  const ai = aiTrains[idx];
  if (ai.v > 0.5) {
    playAlarm();
    say(`Stop/Hold ${ai.trainNo} before removing from service`, 3, 'warn');
    return;
  }
  playButton();
  aiTrains.splice(idx, 1);
  occ.score += 15;
  say(`OCC: Removed ${ai.trainNo} from service`, 2.5);
}

export function dispatchReplacementTrain(originIdx, destIdx) {
  if (originIdx === destIdx) {
    playAlarm();
    say('Origin and destination must differ', 2.5, 'warn');
    return;
  }
  const sPos = stopAt(originIdx);
  const blkIdx = blockIndexAt(sPos);
  if (blocks[blkIdx]?.occupiedBy) {
    playAlarm();
    occ.score = Math.max(0, occ.score - 20);
    say(`SAFETY BLOCK: Cannot dispatch at ${STATIONS[originIdx]?.en} — block ${blocks[blkIdx].id} occupied`, 3.5, 'bad');
    return;
  }
  playStartup();
  const dir = destIdx > originIdx ? -1 : 1;
  const num = `AM-${110 + Math.floor(Math.random() * 80)}`;
  aiTrains.push({
    id: num,
    trainNo: num,
    origin: STATIONS[originIdx]?.en || 'Origin',
    destination: STATIONS[destIdx]?.en || 'Dest',
    s: sPos,
    v: 0,
    accel: 0,
    doorOpen: 0,
    trackSide: dir,
    dwell: 3,
    nextSt: clamp(originIdx + (dir === -1 ? 1 : -1), 0, LAST),
    paxCount: 30,
    status: 'DISPATCHED',
    delayMin: 0,
    heldByEvent: false
  });
  occ.selectedTrainId = num;
  occ.score += 40;
  if (occ.congestedStationIdx === originIdx) {
    occ.congestedStationIdx = -1;
  }
  say(`OCC: Dispatched ${num} (${STATIONS[originIdx]?.en} → ${STATIONS[destIdx]?.en})`, 4, 'ok');
}

export function regulateServiceOCC(kind) {
  playButton();
  if (kind === 'clear-holds') {
    let released = 0;
    for (const ai of aiTrains) {
      const idx = blockIndexAt(ai.s);
      const nextBlk = blocks[idx + 1];
      if (!nextBlk?.occupiedBy && idx + 1 !== occ.restrictedBlockIdx) {
        ai.heldByEvent = false;
        ai.status = 'ON TIME';
        released++;
      }
    }
    occ.score += released * 15;
    say(`OCC: Regulated ${released} train(s)`, 2.5, 'ok');
  } else if (kind === 'prioritize-delayed') {
    for (const ai of aiTrains) {
      if (ai.delayMin > 0) {
        ai.delayMin = Math.max(0, ai.delayMin - 2);
        ai.dwell = Math.min(ai.dwell, 2);
        ai.status = ai.delayMin > 0 ? `DELAY +${ai.delayMin}m` : 'ON TIME';
      }
    }
    occ.score += 30;
    say('OCC: Prioritized delayed services', 2.5, 'ok');
  }
}

export function startOCCChallenge(chId) {
  const ch = DISPATCH_CHALLENGES.find(c => c.id === chId);
  if (!ch) return;
  initSignalling();
  occ.alerts = [];
  occ.restrictedBlockIdx = -1;
  occ.congestedStationIdx = -1;
  occ.activeChallenge = { id: ch.id, title: ch.title, timer: 25, resolved: false, faultCleared: false, xp: ch.xp };

  const target = aiTrains.find(a => a.trackSide === -1) || aiTrains[0];
  if (ch.id === 'occ-delay' && target) {
    target.delayMin = 4;
    target.heldByEvent = true;
    target.status = 'DELAY +4m';
    addOCCAlert('WARN', 'DELAY', `${target.trainNo} delayed +4 min — release & regulate`, target.trainNo);
  } else if (ch.id === 'occ-congestion') {
    occ.congestedStationIdx = 1;
    addOCCAlert('WARN', 'CONGESTION', `Platform congestion at ${STATIONS[1]?.en} — dispatch train`, STATIONS[1]?.en);
  } else if (ch.id === 'occ-signal') {
    occ.restrictedBlockIdx = Math.min(blocks.length - 1, 2);
    if (target) target.heldByEvent = true;
    addOCCAlert('CRITICAL', 'SIGNAL_RESTRICTION', `Signal restriction on ${blocks[occ.restrictedBlockIdx]?.id}`, blocks[occ.restrictedBlockIdx]?.id);
  } else if (ch.id === 'occ-door' && target) {
    target.heldByEvent = true;
    target.status = 'DOOR FAULT';
    addOCCAlert('CRITICAL', 'DOOR_FAULT', `${target.trainNo} reports door obstruction — clear & release`, target.trainNo);
  }
  say(`Started ${ch.title}`, 5, 'warn');
}

export function resolveDoorFaultOCC() {
  const target = aiTrains.find(a => a.status === 'DOOR FAULT');
  if (!target) {
    say('No AI train has a door fault', 2);
    return;
  }
  playButton();
  target.status = 'ON TIME';
  target.heldByEvent = false;
  if (occ.activeChallenge?.id === 'occ-door') occ.activeChallenge.faultCleared = true;
  occ.score += 60;
  say(`Door fault cleared on ${target.trainNo}`, 3, 'ok');
}

export function stepOCC(dt) {
  // Monitor live conditions and generate alerts
  for (const ai of aiTrains) {
    if (ai.delayMin >= 3) addOCCAlert('WARN', 'DELAY', `${ai.trainNo} running +${ai.delayMin}m late`, ai.trainNo);
  }
  if (S.over) addOCCAlert('WARN', 'OVERSPEED', `AM-101 overspeed (${Math.round(S.v * 3.6)} km/h)`, 'AM-101');
  if (S.atpActive) addOCCAlert('CRITICAL', 'ATP', `AM-101 ATP intervention: ${S.atpReason}`, 'AM-101');

  // Challenge progression checks
  const ch = occ.activeChallenge;
  if (ch && !ch.resolved) {
    if (ch.id === 'occ-signal' && occ.restrictedBlockIdx >= 0) {
      ch.timer = Math.max(0, ch.timer - dt);
      if (ch.timer === 0) {
        occ.restrictedBlockIdx = -1;
        for (const a of aiTrains) a.heldByEvent = false;
        completeOCCChallenge(ch);
      }
    } else if (ch.id === 'occ-delay') {
      const delayed = aiTrains.some(a => a.delayMin > 1 || a.heldByEvent);
      if (!delayed) completeOCCChallenge(ch);
    } else if (ch.id === 'occ-congestion') {
      if (occ.congestedStationIdx < 0) completeOCCChallenge(ch);
    } else if (ch.id === 'occ-door') {
      if (ch.faultCleared) completeOCCChallenge(ch);
    }
  }
}

function completeOCCChallenge(ch) {
  ch.resolved = true;
  for (const a of occ.alerts) a.resolved = true;
  occ.score += 150;
  if (occ.score > comp.records.bestOccScore) {
    comp.records.bestOccScore = occ.score;
    saveComp();
  }
  unlockAchievement('net-operator');
  playStartup();
  evaluateMissionResult({
    missionId: ch.id,
    score: occ.score,
    stopErrors: [0.5],
    overspeedCount: 0,
    emgCount: 0,
    spadCount: 0,
    distKm: 2.0,
    durationSec: 60
  });
  say(`${ch.title} Complete! +${ch.xp} XP & +150 OCC Score`, 6, 'ok');
}

export function getNetworkStats() {
  const all = [{ v: S.v, pax: S.pax, delayed: false }, ...aiTrains.map(a => ({ v: a.v, pax: a.paxCount, delayed: a.delayMin > 0 }))];
  const activeTrains = all.length;
  const delayedTrains = all.filter(t => t.delayed).length;
  const avgSpeedKmh = Math.round((all.reduce((s, t) => s + t.v * 3.6, 0) / Math.max(1, activeTrains)));
  const totalPax = all.reduce((s, t) => s + t.pax, 0);
  const occBlocks = blocks.filter(b => !!b.occupiedBy).length;
  const occupancyPct = blocks.length ? Math.round((occBlocks / blocks.length) * 100) : 0;
  const onTimePct = Math.round(((activeTrains - delayedTrains) / Math.max(1, activeTrains)) * 100);
  const activeAlerts = occ.alerts.filter(a => !a.resolved).length;
  return { activeTrains, delayedTrains, avgSpeedKmh, totalPax, occupancyPct, onTimePct, activeAlerts };
}
