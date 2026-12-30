import { coachDoors } from './doors.js';
import { S, say } from './state.js';

const MAX_FRAMES = 4500; // ~5 minutes at 15 Hz
const SAMPLE_DT = 1 / 15;

export const replay = {
  recording: false,
  playing: false,
  paused: false,
  speed: 1,
  frames: [],
  playTime: 0,
  sampleAcc: 0,
  snapshot: null
};

export function startRecording() {
  if (S.mode === 'menu' || replay.playing) return;
  replay.frames = [];
  replay.recording = true;
  replay.sampleAcc = 0;
  recordSample();
  say('Replay recording started', 2, 'ok');
}

export function stopRecording() {
  if (!replay.recording) return;
  replay.recording = false;
  say(`Recording stopped (${replay.frames.length} frames)`, 2.5, 'ok');
}

export function toggleRecording() {
  if (replay.recording) stopRecording();
  else startRecording();
}

function recordSample() {
  if (replay.frames.length >= MAX_FRAMES) replay.frames.shift();
  replay.frames.push({
    t: S.time,
    s: S.s,
    v: S.v,
    door: S.door,
    idx: S.idx,
    cam: S.cam,
    c0: coachDoors[0].openAmt,
    c1: coachDoors[1].openAmt,
    c2: coachDoors[2].openAmt
  });
}

export function stepReplay(dt) {
  if (replay.recording && S.mode !== 'menu' && !S.paused) {
    replay.sampleAcc += dt;
    if (replay.sampleAcc >= SAMPLE_DT) {
      replay.sampleAcc -= SAMPLE_DT;
      recordSample();
    }
  }

  if (replay.playing && !replay.paused && replay.frames.length > 1) {
    const startT = replay.frames[0].t;
    const endT = replay.frames[replay.frames.length - 1].t;
    replay.playTime += dt * replay.speed;
    if (replay.playTime > endT) replay.playTime = startT;
    applyReplayFrameAt(replay.playTime);
  }
}

export function startReplay() {
  if (replay.frames.length < 2) {
    say('Record a journey first before playing replay', 2.5, 'warn');
    return;
  }
  replay.recording = false;
  replay.playing = true;
  replay.paused = false;
  replay.snapshot = { s: S.s, v: S.v, door: S.door, idx: S.idx, paused: S.paused };
  replay.playTime = replay.frames[0].t;
  S.paused = true; // freeze live simulation while replaying
  applyReplayFrameAt(replay.playTime);
  say('Replay playback started', 2.5, 'ok');
}

export function stopReplay() {
  if (!replay.playing) return;
  replay.playing = false;
  replay.paused = false;
  if (replay.snapshot) {
    S.s = replay.snapshot.s;
    S.v = replay.snapshot.v;
    S.door = replay.snapshot.door;
    S.idx = replay.snapshot.idx;
    S.paused = false;
    replay.snapshot = null;
  }
  say('Exited replay — resumed live drive', 2.5);
}

export function toggleReplayPause() {
  if (!replay.playing) return;
  replay.paused = !replay.paused;
}

export function setReplaySpeed(spd) {
  replay.speed = spd;
}

export function seekReplay(norm) {
  if (!replay.playing || replay.frames.length < 2) return;
  const startT = replay.frames[0].t;
  const endT = replay.frames[replay.frames.length - 1].t;
  replay.playTime = startT + Math.max(0, Math.min(1, norm)) * (endT - startT);
  applyReplayFrameAt(replay.playTime);
}

export function getReplayProgress() {
  if (!replay.frames.length) return 0;
  const startT = replay.frames[0].t;
  const endT = replay.frames[replay.frames.length - 1].t;
  if (endT <= startT) return 0;
  return Math.max(0, Math.min(1, (replay.playTime - startT) / (endT - startT)));
}

function applyReplayFrameAt(t) {
  const frames = replay.frames;
  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (frames[i + 1].t >= t) {
      idx = i;
      break;
    }
  }
  const a = frames[idx];
  const b = frames[Math.min(frames.length - 1, idx + 1)];
  const span = Math.max(0.0001, b.t - a.t);
  const k = Math.max(0, Math.min(1, (t - a.t) / span));

  S.s = a.s + (b.s - a.s) * k;
  S.v = a.v + (b.v - a.v) * k;
  S.door = a.door + (b.door - a.door) * k;
  S.idx = a.idx;
  coachDoors[0].openAmt = a.c0 + (b.c0 - a.c0) * k;
  coachDoors[1].openAmt = a.c1 + (b.c1 - a.c1) * k;
  coachDoors[2].openAmt = a.c2 + (b.c2 - a.c2) * k;
}
