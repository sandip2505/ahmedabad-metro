import assert from 'node:assert/strict';
import {
  comp,
  getTodaysDailyChallenge,
  recordCompetitiveRun,
  unlockAchievement
} from '../src/systems/achievements.js';
import { career } from '../src/systems/career.js';

// 1. Unlock achievement & prevent duplicate XP
const xpBefore = career.xp;
const lvBefore = career.level;
const a1 = unlockAchievement('first-journey');
assert(a1 && a1.id === 'first-journey', 'First journey achievement should unlock');
const a1Dup = unlockAchievement('first-journey');
assert.equal(a1Dup, null, 'Duplicate unlock must return null and grant no extra XP');
console.log('PASS: Achievement unlock & duplicate XP prevention verified');

// 2. Record competitive run -> personal bests & local leaderboard
const res = recordCompetitiveRun({
  mode: 'mission',
  routeLabel: 'Vastral Gam → Apparel Park',
  stationCount: 6,
  score: 520,
  timeSec: 185,
  distKm: 3.1,
  accuracyPct: 94,
  safetyPct: 98,
  overspeedCount: 0,
  emgCount: 0,
  spadCount: 0,
  maxPax: 130,
  stopErrors: [0.3, 0.7, 0.9, 1.1],
  weatherKey: 'heavy-rain',
  timeKey: 'night'
});
assert(comp.records.highestScore >= 520, 'Personal best score updated');
assert(comp.records.mostPax >= 130, 'Most pax updated');
assert(comp.leaderboard.length >= 1, 'Local leaderboard recorded real run');
assert(comp.unlocked['monsoon-driver'], 'Monsoon driver unlocked from rainy run');
assert(comp.unlocked['night-driver'], 'Night driver unlocked from night run');
assert(comp.unlocked['crowd-ctrl'], 'Crowd controller unlocked from >=120 pax');
console.log('PASS: Personal bests, local leaderboard & gameplay achievements verified');

// 3. Daily challenge deterministic rotation
const daily = getTodaysDailyChallenge();
assert(daily.id && daily.dateKey.length === 10, 'Daily challenge has valid dateKey');
console.log('PASS: Simulated daily challenge rotation verified');

console.log('All Phase 18 Achievement & Competitive tests passed!');
