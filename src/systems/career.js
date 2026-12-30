const STORAGE_KEY = 'amdMetroCareer';

export const DIFFICULTIES = {
  easy: { id: 'easy', label: 'Easy', stopTolM: 8.5, penaltyMult: 0.5, assistAllowed: true },
  normal: { id: 'normal', label: 'Normal', stopTolM: 5.5, penaltyMult: 1.0, assistAllowed: true },
  hard: { id: 'hard', label: 'Hard', stopTolM: 3.0, penaltyMult: 1.5, assistAllowed: false }
};

export const LIVERIES = {
  blue: { id: 'blue', name: 'GMRC Classic Blue', primary: 0x0b57c4, accent: 0x35a7e8, reqLevel: 1 },
  saffron: { id: 'saffron', name: 'Saffron Express', primary: 0xd45d18, accent: 0xffb21f, reqLevel: 2 },
  emerald: { id: 'emerald', name: 'Emerald Monsoon', primary: 0x0f766e, accent: 0x2dd4bf, reqLevel: 3 },
  midnight: { id: 'midnight', name: 'Midnight Gold', primary: 0x1e293b, accent: 0xfacc15, reqLevel: 4 }
};

export const MISSIONS = [
  {
    id: 'tut-1',
    cat: 'Beginner',
    title: 'First Metro Departure',
    desc: 'Learn cab startup, door interlocks, and accurate stopping.',
    from: 'vastral-gam',
    to: 'vastral',
    reqLevel: 1,
    weather: 'clear',
    time: 'morning',
    crowd: 'low',
    baseXp: 120,
    rewardLivery: 'saffron',
    objectives: ['Activate cab systems', 'Close doors safely', 'Stop within tolerance', 'Open platform doors']
  },
  {
    id: 'beg-2',
    cat: 'Beginner',
    title: 'Short Passenger Run',
    desc: 'Operate a 5-stop morning commuter service to Apparel Park.',
    from: 'vastral-gam',
    to: 'apparel-park',
    reqLevel: 1,
    weather: 'clear',
    time: 'day',
    crowd: 'medium',
    baseXp: 180,
    objectives: ['Serve all 5 stations', 'Obey speed limits', 'Avoid emergency braking']
  },
  {
    id: 'pro-1',
    cat: 'Professional',
    title: 'East–West Full Corridor',
    desc: 'Drive the complete 18-station Blue Line across Sabarmati River.',
    from: 'vastral-gam',
    to: 'thaltej-gam',
    reqLevel: 1,
    weather: 'clear',
    time: 'day',
    crowd: 'medium',
    baseXp: 350,
    objectives: ['Complete all 18 stations', 'Follow underground tunnel limits', 'Maintain >85% safety']
  },
  {
    id: 'spc-fault',
    cat: 'Special',
    title: 'Door Fault at Station',
    desc: 'Diagnose and recover from an obstructed coach door safely.',
    from: 'vastral-gam',
    to: 'rabari-colony',
    reqLevel: 2,
    weather: 'cloudy',
    time: 'afternoon',
    crowd: 'medium',
    doorFault: true,
    baseXp: 220,
    objectives: ['Identify obstructed coach', 'Retry & verify closed doors', 'Complete journey safely']
  },
  {
    id: 'pro-2',
    cat: 'Professional',
    title: 'North–South Spine',
    desc: 'Operate the 15-station Red Line from APMC to Motera Stadium.',
    from: 'apmc',
    to: 'motera-stadium',
    reqLevel: 2,
    weather: 'clear',
    time: 'day',
    crowd: 'high',
    baseXp: 320,
    objectives: ['Complete all 15 stations', 'Pass Old High Court interchange', 'Zero SPAD violations']
  },
  {
    id: 'pax-1',
    cat: 'Passenger Service',
    title: 'Kalupur Rush Express',
    desc: 'Handle rush-hour crowds through underground Kalupur Railway Station.',
    from: 'apparel-park',
    to: 'old-high-court',
    reqLevel: 2,
    weather: 'haze',
    time: 'evening',
    crowd: 'rush',
    baseXp: 240,
    objectives: ['Manage heavy train mass', 'Complete boarding without rushing', 'Zero overspeeds']
  },
  {
    id: 'spc-rain',
    cat: 'Special',
    title: 'Monsoon Heavy Rain',
    desc: 'Drive through heavy rain with reduced visibility and wet rails.',
    from: 'apmc',
    to: 'old-high-court',
    reqLevel: 3,
    weather: 'heavy-rain',
    time: 'afternoon',
    crowd: 'high',
    baseXp: 280,
    rewardLivery: 'emerald',
    objectives: ['Use wipers & headlights', 'Brake early for wet stopping distances', 'Complete safely']
  },
  {
    id: 'spc-night',
    cat: 'Special',
    title: 'Night Shift Metro',
    desc: 'Late-evening service from Old High Court to Thaltej Gam.',
    from: 'old-high-court',
    to: 'thaltej-gam',
    reqLevel: 3,
    weather: 'clear',
    time: 'night',
    crowd: 'low',
    baseXp: 290,
    rewardLivery: 'midnight',
    objectives: ['Operate with headlights ON', 'Obey night signal aspects', 'Stop accurately']
  },
  {
    id: 'spc-fog',
    cat: 'Special',
    title: 'Dense Fog Corridor',
    desc: 'Navigate low-visibility fog into Phase-II Gandhinagar.',
    from: 'motera-stadium',
    to: 'gnlu',
    reqLevel: 4,
    weather: 'fog',
    time: 'sunrise',
    crowd: 'medium',
    baseXp: 340,
    objectives: ['Rely on Cab TOD & ATP signals', 'Zero signal violations', 'Complete all 9 stops']
  },
  {
    id: 'spc-gift',
    cat: 'Special',
    title: 'Gandhinagar & GIFT City',
    desc: 'Interchange service from Motera Stadium via GNLU to GIFT City.',
    from: 'motera-stadium',
    to: 'gift-city',
    reqLevel: 4,
    weather: 'clear',
    time: 'morning',
    crowd: 'medium',
    baseXp: 380,
    objectives: ['Navigate GNLU–GIFT City spur', 'Achieve >= 4 stars', 'Zero emergency brakes']
  }
];

export const SESSION_CHALLENGES = [
  { id: 'ch-safe', title: 'Safe Journey', desc: 'Complete any mission with 0 overspeeds and 0 emergency brakes', xp: 80 },
  { id: 'ch-sharp', title: 'Sharp Stopper', desc: 'Make 3 accurate stops within 1.5 m in a single run', xp: 90 },
  { id: 'ch-rain', title: 'Monsoon Driver', desc: 'Complete a mission during Light or Heavy Rain', xp: 100 },
  { id: 'ch-pax', title: 'Metro Commuter', desc: 'Complete a Passenger Mode journey', xp: 75 }
];

const defaultProfile = () => ({
  driverName: 'Ahmedabad Pilot',
  xp: 0,
  level: 1,
  completed: {}, // missionId -> { stars, bestScore, xpClaimed }
  totalDistKm: 0,
  totalTimeSec: 0,
  totalPaxJourneys: 0,
  safetySum: 0,
  safetyCount: 0,
  unlockedLiveries: ['blue'],
  selectedLivery: 'blue',
  difficulty: 'normal',
  sessionChallenges: {}
});

export const career = defaultProfile();

export function loadCareer() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    Object.assign(career, defaultProfile(), raw);
    if (!career.unlockedLiveries?.length) career.unlockedLiveries = ['blue'];
  } catch (e) {}
}

export function saveCareer() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(career));
  } catch (e) {}
}

loadCareer();

export const xpForLevel = lvl => lvl * 250;

export function isMissionUnlocked(m) {
  return career.level >= m.reqLevel;
}

export function evaluateMissionResult({
  missionId,
  score,
  stopErrors = [],
  overspeedCount = 0,
  emgCount = 0,
  spadCount = 0,
  distKm = 0,
  durationSec = 0,
  weatherKey = 'clear',
  isPassengerMode = false
}) {
  const avgErr = stopErrors.length
    ? stopErrors.reduce((a, b) => a + b, 0) / stopErrors.length
    : 1.5;
  const accuracyPct = Math.max(0, Math.min(100, Math.round(100 - avgErr * 12)));
  const safetyPct = Math.max(0, Math.min(100, 100 - overspeedCount * 10 - emgCount * 15 - spadCount * 30));

  const diff = DIFFICULTIES[career.difficulty] || DIFFICULTIES.normal;
  const finalScore = Math.max(0, Math.round(score + accuracyPct * 2 + safetyPct * 2 - (overspeedCount * 20 + emgCount * 30) * diff.penaltyMult));

  let stars = 1;
  if (safetyPct >= 95 && accuracyPct >= 85 && finalScore >= 400) stars = 5;
  else if (safetyPct >= 85 && accuracyPct >= 75) stars = 4;
  else if (safetyPct >= 70 && accuracyPct >= 60) stars = 3;
  else if (safetyPct >= 50) stars = 2;

  const mission = MISSIONS.find(m => m.id === missionId);
  const baseXp = mission ? mission.baseXp : 150;
  const prev = career.completed[missionId];

  // Prevent duplicate full XP on mission replay
  let xpEarned = 0;
  if (!prev) {
    xpEarned = Math.round(baseXp * (0.6 + stars * 0.15));
  } else if (stars > prev.stars) {
    xpEarned = Math.round(baseXp * 0.15 * (stars - prev.stars));
  } else {
    xpEarned = Math.round(baseXp * 0.15); // small practice XP
  }

  // Session challenges
  const newlyCompletedChallenges = [];
  const completeCh = id => {
    if (!career.sessionChallenges[id]) {
      const ch = SESSION_CHALLENGES.find(c => c.id === id);
      if (ch) {
        career.sessionChallenges[id] = true;
        xpEarned += ch.xp;
        newlyCompletedChallenges.push(ch);
      }
    }
  };
  if (overspeedCount === 0 && emgCount === 0 && spadCount === 0) completeCh('ch-safe');
  if (stopErrors.filter(e => e <= 1.5).length >= 3) completeCh('ch-sharp');
  if (weatherKey === 'light-rain' || weatherKey === 'heavy-rain') completeCh('ch-rain');
  if (isPassengerMode) completeCh('ch-pax');

  // Update career totals
  career.totalDistKm = +(career.totalDistKm + distKm).toFixed(2);
  career.totalTimeSec += Math.round(durationSec);
  if (isPassengerMode) career.totalPaxJourneys += 1;
  career.safetySum += safetyPct;
  career.safetyCount += 1;

  if (missionId) {
    career.completed[missionId] = {
      stars: Math.max(prev?.stars || 0, stars),
      bestScore: Math.max(prev?.bestScore || 0, finalScore),
      xpClaimed: true
    };
  }

  const prevLevel = career.level;
  career.xp += xpEarned;
  while (career.xp >= xpForLevel(career.level)) {
    career.xp -= xpForLevel(career.level);
    career.level += 1;
  }
  const leveledUp = career.level > prevLevel;

  // Unlock liveries
  const unlockedNow = [];
  for (const liv of Object.values(LIVERIES)) {
    if (career.level >= liv.reqLevel && !career.unlockedLiveries.includes(liv.id)) {
      career.unlockedLiveries.push(liv.id);
      unlockedNow.push(liv.name);
    }
  }
  if (mission?.rewardLivery && !career.unlockedLiveries.includes(mission.rewardLivery)) {
    career.unlockedLiveries.push(mission.rewardLivery);
    unlockedNow.push(LIVERIES[mission.rewardLivery]?.name || mission.rewardLivery);
  }

  saveCareer();

  return {
    finalScore,
    stars,
    accuracyPct,
    safetyPct,
    xpEarned,
    leveledUp,
    newLevel: career.level,
    unlockedNow,
    newlyCompletedChallenges
  };
}
