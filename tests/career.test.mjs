import assert from 'node:assert/strict';
import {
  DIFFICULTIES,
  LIVERIES,
  MISSIONS,
  career,
  evaluateMissionResult,
  isMissionUnlocked
} from '../src/systems/career.js';

// 1. Difficulty rules
assert.equal(DIFFICULTIES.easy.stopTolM > DIFFICULTIES.normal.stopTolM, true);
assert.equal(DIFFICULTIES.hard.stopTolM < DIFFICULTIES.normal.stopTolM, true);
assert.equal(DIFFICULTIES.hard.assistAllowed, false);
console.log('PASS: Difficulty rules verified');

// 2. Initial unlocks
assert.equal(isMissionUnlocked(MISSIONS[0]), true);
assert.equal(isMissionUnlocked(MISSIONS.find(m => m.reqLevel === 4)), false);
console.log('PASS: Mission lock prerequisites verified');

// 3. Complete beginner mission -> earn XP, stars, and unlock
const res1 = evaluateMissionResult({
  missionId: 'tut-1',
  score: 250,
  stopErrors: [0.4, 0.8],
  overspeedCount: 0,
  emgCount: 0,
  spadCount: 0,
  distKm: 1.1,
  durationSec: 120,
  weatherKey: 'clear'
});
assert.equal(res1.stars, 5, `Expected 5 stars, got ${res1.stars}`);
assert(res1.xpEarned > 100, 'Expected XP earned');
assert(career.unlockedLiveries.includes('saffron'), 'Expected Saffron livery unlocked');
console.log('PASS: Mission completion, 5-star rating & livery unlock verified');

// 4. Replay prevents duplicate full XP
const resReplay = evaluateMissionResult({
  missionId: 'tut-1',
  score: 250,
  stopErrors: [0.4, 0.8],
  overspeedCount: 0,
  emgCount: 0,
  spadCount: 0,
  distKm: 1.1,
  durationSec: 120,
  weatherKey: 'clear'
});
assert(resReplay.xpEarned < res1.xpEarned, 'Replay must not grant duplicate full XP');
console.log('PASS: Replay duplicate XP prevention verified');

// 5. Penalties reduce safety & stars
const resBad = evaluateMissionResult({
  missionId: 'beg-2',
  score: 50,
  stopErrors: [4.5, 4.8],
  overspeedCount: 3,
  emgCount: 2,
  spadCount: 1,
  distKm: 2.5,
  durationSec: 200,
  weatherKey: 'heavy-rain'
});
assert(resBad.stars <= 2, `Expected <=2 stars for violations, got ${resBad.stars}`);
assert.equal(career.sessionChallenges['ch-rain'], true, 'Rain challenge should complete');
console.log('PASS: Penalties & session challenge tracking verified');

console.log('All Career Mode tests passed!');
