import { $ } from '../engine/three.js';
import {
  DIFFICULTIES, LIVERIES, MISSIONS, SESSION_CHALLENGES, career, isMissionUnlocked, saveCareer, xpForLevel
} from '../systems/career.js';

let activeTab = 'missions';
let catFilter = 'All';
let onLaunchMission = null;
let onApplyLivery = null;

export function setCareerHandlers({ launchMission, applyLivery }) {
  onLaunchMission = launchMission;
  onApplyLivery = applyLivery;
}

export function openCareerModal() {
  $('careerModal')?.classList.remove('hide');
  renderCareerModal();
}

export function closeCareerModal() {
  $('careerModal')?.classList.add('hide');
}

export function renderCareerModal() {
  const modal = $('careerModal');
  if (!modal) return;

  const needXp = xpForLevel(career.level);
  const xpPct = Math.min(100, Math.round((career.xp / needXp) * 100));
  const avgSafety = career.safetyCount ? Math.round(career.safetySum / career.safetyCount) : 100;
  const doneCount = Object.keys(career.completed).length;

  let bodyHtml = '';
  if (activeTab === 'missions') {
    const cats = ['All', 'Beginner', 'Professional', 'Passenger Service', 'Special'];
    const catBtns = `<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">
      ${cats.map(c => `<button class="cat-btn ${catFilter === c ? 'active' : ''}" data-cat="${c}" style="padding:4px 10px;font-size:12px">${c}</button>`).join('')}
    </div>`;

    const list = MISSIONS.filter(m => catFilter === 'All' || m.cat === catFilter);
    const cards = list.map(m => {
      const unlocked = isMissionUnlocked(m);
      const rec = career.completed[m.id];
      const stars = rec ? '★'.repeat(rec.stars) + '☆'.repeat(5 - rec.stars) : '☆☆☆☆☆';
      return `
        <div class="car-card ${unlocked ? '' : 'locked'}">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="car-cat">${m.cat}</span>
              <span class="car-stars">${stars}</span>
            </div>
            <h3 style="margin:4px 0;font-size:16px">${m.title}</h3>
            <div style="font-size:12px;color:#b8cae6;margin-bottom:6px">${m.desc}</div>
            <ul class="car-obj">${m.objectives.map(o => `<li>${o}</li>`).join('')}</ul>
          </div>
          <div>
            <div style="font-size:11px;color:#84a0c8;margin:6px 0">
              ${m.from} → ${m.to} · ${m.weather} · ${m.time} · +${m.baseXp} XP
              ${m.rewardLivery ? ` · Unlocks ${LIVERIES[m.rewardLivery]?.name}` : ''}
            </div>
            ${unlocked
              ? `<button class="launch-m" data-mid="${m.id}" style="width:100%;background:#1763cf;border-color:#69a8ff;font-weight:700">${rec ? `Replay (Best: ${rec.bestScore})` : '▶ Start Mission'}</button>`
              : `<button disabled style="width:100%">🔒 Requires Driver Level ${m.reqLevel}</button>`}
          </div>
        </div>
      `;
    }).join('');
    bodyHtml = catBtns + `<div class="car-grid">${cards}</div>`;
  } else if (activeTab === 'profile') {
    const mins = Math.floor(career.totalTimeSec / 60);
    const livCards = Object.values(LIVERIES).map(l => {
      const has = career.unlockedLiveries.includes(l.id);
      const sel = career.selectedLivery === l.id;
      return `
        <div class="car-card ${has ? '' : 'locked'}">
          <div>
            <div style="height:18px;border-radius:6px;background:linear-gradient(90deg,#${l.primary.toString(16).padStart(6, '0')},#${l.accent.toString(16).padStart(6, '0')});margin-bottom:8px"></div>
            <b>${l.name}</b>
            <div style="font-size:11px;color:#84a0c8">${has ? 'Unlocked' : `Requires Level ${l.reqLevel}`}</div>
          </div>
          <button class="sel-liv" data-lid="${l.id}" ${has ? '' : 'disabled'} style="${sel ? 'background:#1d7a46;border-color:#5fd68a' : ''}">
            ${sel ? '✓ Active Livery' : has ? 'Apply Livery' : '🔒 Locked'}
          </button>
        </div>
      `;
    }).join('');

    bodyHtml = `
      <div style="margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <label style="font-size:13px">Driver Name:
          <input id="carName" value="${career.driverName}" style="margin-left:6px;padding:6px 10px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">
        </label>
        <button id="carSaveName">Save Name</button>
      </div>
      <div class="car-stats">
        <div class="car-stat"><span class="lbl">Driver Level</span><b>Lv ${career.level}</b></div>
        <div class="car-stat"><span class="lbl">Missions Done</span><b>${doneCount} / ${MISSIONS.length}</b></div>
        <div class="car-stat"><span class="lbl">Total Distance</span><b>${career.totalDistKm} km</b></div>
        <div class="car-stat"><span class="lbl">Driving Time</span><b>${mins} min</b></div>
        <div class="car-stat"><span class="lbl">Safety Rating</span><b>${avgSafety}%</b></div>
        <div class="car-stat"><span class="lbl">Passenger Trips</span><b>${career.totalPaxJourneys}</b></div>
      </div>
      <h3 style="margin-bottom:10px;color:#7fb6ff">Train Liveries &amp; Unlocks</h3>
      <div class="car-grid">${livCards}</div>
    `;
  } else {
    const chCards = SESSION_CHALLENGES.map(c => {
      const done = !!career.sessionChallenges[c.id];
      return `
        <div class="car-card">
          <div>
            <span class="car-cat">${done ? '✓ COMPLETED' : 'ACTIVE CHALLENGE'}</span>
            <h3 style="margin:4px 0">${c.title}</h3>
            <div style="font-size:12px;color:#b8cae6">${c.desc}</div>
          </div>
          <div style="font-weight:700;color:${done ? '#5fd68a' : '#facc15'}">+${c.xp} Bonus XP</div>
        </div>
      `;
    }).join('');
    bodyHtml = `<div class="car-grid">${chCards}</div>`;
  }

  modal.innerHTML = `
    <div class="car-shell">
      <div class="car-head">
        <div>
          <h2 style="font-size:18px">AHMEDABAD METRO CAREER MODE</h2>
          <div style="font-size:12px;color:#84a0c8">${career.driverName} · ${doneCount}/${MISSIONS.length} Missions · Safety ${avgSafety}%</div>
        </div>
        <div class="car-xp-wrap">
          <div>
            <div style="font-size:11px;color:#7fb6ff">LEVEL ${career.level} · ${career.xp}/${needXp} XP</div>
            <div class="car-xp-bar"><i style="width:${xpPct}%"></i></div>
          </div>
          <label style="font-size:12px">Difficulty:
            <select id="carDiff" style="margin-left:4px;padding:4px 8px;background:#142645;color:#fff;border:1px solid #2d4b7a;border-radius:6px">
              ${Object.values(DIFFICULTIES).map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
            </select>
          </label>
          <button id="carClose">✕ Close</button>
        </div>
      </div>
      <div class="car-tabs">
        <button data-tab="missions" class="${activeTab === 'missions' ? 'active' : ''}">Missions</button>
        <button data-tab="profile" class="${activeTab === 'profile' ? 'active' : ''}">Profile &amp; Liveries</button>
        <button data-tab="challenges" class="${activeTab === 'challenges' ? 'active' : ''}">Session Challenges</button>
      </div>
      <div class="car-body">${bodyHtml}</div>
    </div>
  `;

  $('carDiff').value = career.difficulty;
  $('carDiff').onchange = e => {
    career.difficulty = e.target.value;
    saveCareer();
  };
  $('carClose').onclick = closeCareerModal;
  modal.querySelectorAll('.car-tabs button').forEach(b => {
    b.onclick = () => { activeTab = b.dataset.tab; renderCareerModal(); };
  });
  modal.querySelectorAll('.cat-btn').forEach(b => {
    b.onclick = () => { catFilter = b.dataset.cat; renderCareerModal(); };
  });
  modal.querySelectorAll('.launch-m').forEach(b => {
    b.onclick = () => {
      const m = MISSIONS.find(x => x.id === b.dataset.mid);
      if (m) {
        closeCareerModal();
        onLaunchMission?.(m);
      }
    };
  });
  if ($('carSaveName')) {
    $('carSaveName').onclick = () => {
      const val = $('carName').value.trim();
      if (val) {
        career.driverName = val;
        saveCareer();
        renderCareerModal();
      }
    };
  }
  modal.querySelectorAll('.sel-liv').forEach(b => {
    b.onclick = () => {
      career.selectedLivery = b.dataset.lid;
      saveCareer();
      onApplyLivery?.(career.selectedLivery);
      renderCareerModal();
    };
  });
}
