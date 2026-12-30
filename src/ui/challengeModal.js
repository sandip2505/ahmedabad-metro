import { $ } from '../engine/three.js';
import {
  ACHIEVEMENTS, COMPETITIVE_CHALLENGES, comp, getTodaysDailyChallenge
} from '../systems/achievements.js';
import { career } from '../systems/career.js';

let activeTab = 'challenges';
let achFilter = 'All';
let onLaunchChallenge = null;

export function setChallengeHandler(fn) {
  onLaunchChallenge = fn;
}

export function openChallengeModal(tab) {
  if (tab) activeTab = tab;
  $('challengeModal')?.classList.remove('hide');
  renderChallengeModal();
}

export function closeChallengeModal() {
  $('challengeModal')?.classList.add('hide');
}

export function renderChallengeModal() {
  const modal = $('challengeModal');
  if (!modal) return;

  const unlockedCount = Object.keys(comp.unlocked).length;
  const achPct = Math.round((unlockedCount / ACHIEVEMENTS.length) * 100);
  const daily = getTodaysDailyChallenge();

  let bodyHtml = '';
  if (activeTab === 'challenges') {
    const dailyCard = `
      <div class="car-card" style="border-color:#facc15;margin-bottom:14px">
        <div>
          <span class="car-cat" style="color:#facc15">TODAY'S SIMULATED DAILY CHALLENGE (${daily.dateKey})</span>
          <h3 style="margin:4px 0">${daily.title}</h3>
          <div style="font-size:12px;color:#b8cae6">${daily.desc}</div>
        </div>
        <div style="font-weight:700;color:${daily.done ? '#5fd68a' : '#facc15'}">
          ${daily.done ? '✓ COMPLETED TODAY' : `+${daily.xp} Bonus XP`}
        </div>
      </div>
    `;
    const cards = COMPETITIVE_CHALLENGES.map(c => `
      <div class="car-card">
        <div>
          <span class="car-cat">${c.type}</span>
          <h3 style="margin:4px 0;font-size:15px">${c.title}</h3>
          <div style="font-size:12px;color:#b8cae6">${c.desc}</div>
        </div>
        <div>
          <div style="font-size:11px;color:#84a0c8;margin:6px 0">${c.from} → ${c.to} · ${c.weather} · ${c.time}</div>
          <button class="launch-ch" data-cid="${c.id}" style="width:100%;background:#1763cf;border-color:#69a8ff;font-weight:700">▶ Start Challenge</button>
        </div>
      </div>
    `).join('');
    bodyHtml = dailyCard + `<div class="car-grid">${cards}</div>`;
  } else if (activeTab === 'achievements') {
    const cats = ['All', 'Driving', 'Passenger', 'Exploration', 'Dispatcher'];
    const filt = `<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">
      ${cats.map(c => `<button class="ach-cat ${achFilter === c ? 'active' : ''}" data-c="${c}" style="padding:4px 10px;font-size:12px">${c}</button>`).join('')}
    </div>`;
    const list = ACHIEVEMENTS.filter(a => achFilter === 'All' || a.cat === achFilter);
    const cards = list.map(a => {
      const u = comp.unlocked[a.id];
      return `
        <div class="car-card ${u ? '' : 'locked'}">
          <div>
            <span class="car-cat">${a.cat} · ${u ? '✓ UNLOCKED ' + u.date : 'LOCKED'}</span>
            <h3 style="margin:4px 0;font-size:15px">${u ? '🏆 ' : '🔒 '}${a.name}</h3>
            <div style="font-size:12px;color:#b8cae6">${a.desc}</div>
          </div>
          <div style="font-weight:700;color:${u ? '#5fd68a' : '#84a0c8'}">+${a.xp} XP</div>
        </div>
      `;
    }).join('');
    bodyHtml = filt + `<div class="car-grid">${cards}</div>`;
  } else {
    const r = comp.records;
    const fmt = s => s == null ? '--' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const lbRows = comp.leaderboard.length
      ? comp.leaderboard.map((row, idx) => `
          <tr>
            <td style="padding:5px">#${idx + 1}</td>
            <td><b>${row.driverName}</b></td>
            <td>${row.route}</td>
            <td><b>${row.score}</b></td>
            <td>${fmt(row.timeSec)}</td>
            <td>${row.accuracyPct}%</td>
            <td>${row.safetyPct}%</td>
            <td>${row.date}</td>
          </tr>
        `).join('')
      : '<tr><td colspan="8" style="padding:10px;color:#84a0c8">No completed runs recorded yet. Complete a mission or challenge!</td></tr>';

    bodyHtml = `
      <div class="car-stats">
        <div class="car-stat"><span class="lbl">Best Short Time</span><b>${fmt(r.bestShortTimeSec)}</b></div>
        <div class="car-stat"><span class="lbl">Best Multi-Stop</span><b>${fmt(r.bestMultiTimeSec)}</b></div>
        <div class="car-stat"><span class="lbl">Highest Score</span><b>${r.highestScore}</b></div>
        <div class="car-stat"><span class="lbl">Best Accuracy</span><b>${r.bestAccuracyPct}%</b></div>
        <div class="car-stat"><span class="lbl">Longest Safe Run</span><b>${r.longestSafeKm} km</b></div>
        <div class="car-stat"><span class="lbl">Most Pax Carried</span><b>${r.mostPax}</b></div>
        <div class="car-stat"><span class="lbl">Best OCC Score</span><b>${r.bestOccScore}</b></div>
        <div class="car-stat"><span class="lbl">Career XP / Lv</span><b>Lv ${career.level} (${career.xp} XP)</b></div>
      </div>
      <h3 style="color:#7fb6ff;margin-bottom:6px">Local Leaderboard (Saved Locally on This Device)</h3>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>
            <tr style="text-align:left;color:#84a0c8;border-bottom:1px solid #253d63">
              <th style="padding:5px">Rank</th><th>Driver</th><th>Route</th><th>Score</th><th>Time</th><th>Acc</th><th>Safety</th><th>Date</th>
            </tr>
          </thead>
          <tbody>${lbRows}</tbody>
        </table>
      </div>
    `;
  }

  modal.innerHTML = `
    <div class="car-shell">
      <div class="car-head">
        <div>
          <h2 style="font-size:18px">CHALLENGES, ACHIEVEMENTS &amp; LOCAL RECORDS</h2>
          <div style="font-size:12px;color:#84a0c8">Achievements: ${unlockedCount}/${ACHIEVEMENTS.length} (${achPct}%) · Ghost Trains &amp; Time Trials</div>
        </div>
        <button id="chClose">✕ Close</button>
      </div>
      <div class="car-tabs">
        <button data-tab="challenges" class="${activeTab === 'challenges' ? 'active' : ''}">Competitive Challenges</button>
        <button data-tab="achievements" class="${activeTab === 'achievements' ? 'active' : ''}">Achievements (${achPct}%)</button>
        <button data-tab="records" class="${activeTab === 'records' ? 'active' : ''}">Records &amp; Local Leaderboard</button>
      </div>
      <div class="car-body">${bodyHtml}</div>
    </div>
  `;

  $('chClose').onclick = closeChallengeModal;
  modal.querySelectorAll('.car-tabs button').forEach(b => {
    b.onclick = () => { activeTab = b.dataset.tab; renderChallengeModal(); };
  });
  modal.querySelectorAll('.ach-cat').forEach(b => {
    b.onclick = () => { achFilter = b.dataset.c; renderChallengeModal(); };
  });
  modal.querySelectorAll('.launch-ch').forEach(b => {
    b.onclick = () => {
      const ch = COMPETITIVE_CHALLENGES.find(x => x.id === b.dataset.cid);
      if (ch) {
        closeChallengeModal();
        onLaunchChallenge?.(ch);
      }
    };
  });
}
