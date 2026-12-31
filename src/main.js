import { CarillonAudio } from './audio.js';
import { CarillonEngine, DRUM_STEPS, NUM_BELLS } from './engine.js';
import { CarillonRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const tabPeal = document.getElementById('tab-peal');
const tabDrum = document.getElementById('tab-drum');
const tabFree = document.getElementById('tab-free');
const btnMute = document.getElementById('btn-mute');
const btnRestart = document.getElementById('btn-restart');
const btnActionPrimary = document.getElementById('btn-action-primary');

const ledgerEyebrow = document.getElementById('ledger-eyebrow');
const ledgerMeta = document.getElementById('ledger-meta');
const songListEl = document.getElementById('song-list');
const composerTools = document.getElementById('composer-tools');
const bpmSlider = document.getElementById('bpm-slider');
const bpmReadout = document.getElementById('bpm-readout');
const btnScale = document.getElementById('btn-scale');
const btnEuclid = document.getElementById('btn-euclid');
const btnClearDrum = document.getElementById('btn-clear-drum');
const activeScaleMeta = document.getElementById('active-scale-meta');

const hudScore = document.getElementById('hud-score');
const hudMidK = document.getElementById('hud-mid-k');
const hudMidV = document.getElementById('hud-mid-v');
const hudRightK = document.getElementById('hud-right-k');
const hudRightV = document.getElementById('hud-right-v');

const titleOverlay = document.getElementById('title-overlay');
const resultOverlay = document.getElementById('result-overlay');
const resStamp = document.getElementById('res-stamp');
const resGrade = document.getElementById('res-grade');
const resTitle = document.getElementById('res-title');
const resStats = document.getElementById('res-stats');

const btnStartPeal = document.getElementById('btn-start-peal');
const btnStartDrum = document.getElementById('btn-start-drum');
const btnStartDaily = document.getElementById('btn-start-daily');
const btnStartFree = document.getElementById('btn-start-free');
const btnResReplay = document.getElementById('btn-res-replay');
const btnResNext = document.getElementById('btn-res-next');

const bellKeys = Array.from(document.querySelectorAll('.bell-key'));

const ICON_SOUND_ON =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

const audio = new CarillonAudio();
const renderer = new CarillonRenderer(canvas);
let engine = null;

function syncUI(st) {
  if (!st) return;

  tabPeal.classList.toggle('active', st.mode === 'peal');
  tabDrum.classList.toggle('active', st.mode === 'drum');
  tabFree.classList.toggle('active', st.mode === 'free');

  hudScore.textContent = st.score.toLocaleString();
  if (st.mode === 'peal') {
    hudMidK.textContent = 'STREAK';
    hudMidV.textContent = `${st.streak}×`;
    hudRightK.textContent = 'ACCURACY';
    hudRightV.textContent = `${st.accuracy}%`;
  } else if (st.mode === 'drum') {
    hudMidK.textContent = 'PINNED';
    hudMidV.textContent = `${st.drumStats.matched}/${st.drumStats.targetTotal}`;
    hudRightK.textContent = 'MATCH';
    hudRightV.textContent = `${st.drumStats.pct}%`;
  } else {
    hudMidK.textContent = 'TEMPO';
    hudMidV.textContent = `${st.bpm}`;
    hudRightK.textContent = 'SCALE';
    hudRightV.textContent = st.scale.name;
  }

  activeScaleMeta.textContent = st.scale.name;
  btnScale.textContent = `SCALE: ${st.scale.name}`;
  bpmReadout.textContent = `${st.bpm} BPM`;
  bpmSlider.value = String(st.bpm);

  // Sync bottom bell key note names to active tuning
  bellKeys.forEach((btn, idx) => {
    const noteEl = btn.querySelector('.bk-note');
    if (noteEl && st.scale.notes[idx]) noteEl.textContent = st.scale.notes[idx];
  });

  // Left ledger rendering
  composerTools.style.display = st.mode === 'free' ? 'block' : 'none';
  if (st.mode === 'peal') {
    ledgerEyebrow.textContent = 'BELFRY REPERTOIRE';
    ledgerMeta.textContent = `${st.pealList.length} SCORES`;
    songListEl.innerHTML = '';
    st.pealList.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `song-item${idx === st.pealIndex ? ' active' : ''}`;
      const grade = st.records.pealGrades[sc.id] || '·';
      btn.innerHTML = `
        <div>
          <div class="song-item-name">${sc.name}</div>
          <div class="song-item-sub">${sc.sub}</div>
        </div>
        <span class="song-grade">${grade}</span>
      `;
      btn.addEventListener('click', () => engine.startPeal(idx, true));
      songListEl.appendChild(btn);
    });
  } else if (st.mode === 'drum') {
    ledgerEyebrow.textContent = 'DRUM COMMISSIONS';
    ledgerMeta.textContent = `${st.commissions.length} BLUEPRINTS`;
    songListEl.innerHTML = '';
    st.commissions.forEach((comm, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `song-item${idx === st.drumIndex ? ' active' : ''}`;
      const grade = st.records.drumSolved[comm.id] ? '✓' : '·';
      btn.innerHTML = `
        <div>
          <div class="song-item-name">${comm.name}</div>
          <div class="song-item-sub">${comm.sub}</div>
        </div>
        <span class="song-grade">${grade}</span>
      `;
      btn.addEventListener('click', () => engine.selectDrumCommission(idx));
      songListEl.appendChild(btn);
    });
  } else {
    ledgerEyebrow.textContent = 'FREE COMPOSER';
    ledgerMeta.textContent = '16 STEPS';
    songListEl.innerHTML =
      '<div class="block-copy">Click any cell on the 6×16 brass <em>speeltrommel</em> drum—or play keys <strong>A S D J K L</strong> live—to compose polyrhythmic bell music.</div>';
  }

  btnActionPrimary.textContent = st.phase === 'paused' ? 'RESUME (SPACE)' : 'PAUSE / PLAY (SPACE)';
  titleOverlay.classList.toggle('hidden', st.phase !== 'title');
  resultOverlay.classList.toggle('hidden', st.phase !== 'result');
}

function showResult(res) {
  resStamp.textContent = res.mode === 'drum' ? 'BLUEPRINT APPROVED' : 'PEAL CONCLUDED';
  resGrade.textContent = res.grade;
  resTitle.textContent = res.title;
  const rows =
    res.mode === 'peal'
      ? [
          ['Final Score', res.score.toLocaleString()],
          ['Accuracy', `${res.accuracy}%`],
          ['Perfect / Good', `${res.perfect} / ${res.good}`],
          ['Missed Pegs', String(res.miss)],
          ['Best Streak', `${res.maxStreak}×`],
        ]
      : [
          ['Commission', '100% Harmonic Match'],
          ['Guild Award', `+${res.score.toLocaleString()} PTS`],
        ];
  resStats.innerHTML = rows.map(([k, v]) => `<div class="res-row"><span>${k}</span><strong>${v}</strong></div>`).join('');
}

engine = new CarillonEngine(audio, {
  onStateChange: (s) => {
    if (!engine) return;
    syncUI(s);
  },
  onResult: (r) => {
    if (!engine) return;
    showResult(r);
  },
});

syncUI(engine.getHUDState());

// Tabs & CTA buttons
tabPeal.addEventListener('click', () => engine.setMode('peal', true));
tabDrum.addEventListener('click', () => engine.setMode('drum', true));
tabFree.addEventListener('click', () => engine.setMode('free', true));

btnStartPeal.addEventListener('click', () => engine.startPeal(0, true));
btnStartDrum.addEventListener('click', () => engine.selectDrumCommission(0));
btnStartDaily.addEventListener('click', () => engine.startDailyPeal());
btnStartFree.addEventListener('click', () => engine.setMode('free', true));

btnResReplay.addEventListener('click', () => engine.restart());
btnResNext.addEventListener('click', () => engine.nextItem());
btnRestart.addEventListener('click', () => engine.restart());
btnActionPrimary.addEventListener('click', () => engine.togglePause());

btnMute.addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  btnMute.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
});

bpmSlider.addEventListener('input', (e) => engine.setBpm(e.target.value));
btnScale.addEventListener('click', () => {
  audio.unlock();
  audio.cycleScale();
  audio.playGrandChord();
  syncUI(engine.getHUDState());
});
btnEuclid.addEventListener('click', () => engine.applyEuclideanPattern());
btnClearDrum.addEventListener('click', () => engine.clearComposerDrum());

// Bottom 6-bell dock interaction
bellKeys.forEach((btn) => {
  const idx = Number(btn.dataset.bell);
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine.strikeBell(idx);
  });
});

// Direct canvas click/tap interaction (strike lanes in Live Peal, pin/unpin drum pegs in Drum/Composer!)
canvas.addEventListener('pointerdown', (e) => {
  if (!engine || engine.phase === 'title' || engine.phase === 'result') return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  if (engine.mode === 'peal') {
    for (const lane of engine.layout.laneRects) {
      if (x >= lane.x && x <= lane.x + lane.w) {
        engine.strikeBell(lane.bell);
        return;
      }
    }
  } else if (engine.layout.drumRect) {
    const dr = engine.layout.drumRect;
    if (x >= dr.x && x <= dr.x + dr.w && y >= dr.y && y <= dr.y + dr.h) {
      const step = Math.min(DRUM_STEPS - 1, Math.floor(((x - dr.x) / dr.w) * DRUM_STEPS));
      const bell = Math.min(NUM_BELLS - 1, Math.floor(((y - dr.y) / dr.h) * NUM_BELLS));
      engine.toggleDrumCell(bell, step);
      return;
    }
    // Clicking upper bell section rings that bronze bell live!
    const bellIdx = Math.min(NUM_BELLS - 1, Math.max(0, Math.floor((x / rect.width) * NUM_BELLS)));
    engine.strikeBell(bellIdx);
  }
});

// Keyboard mapping: A S D J K L or 1 2 3 4 5 6
const KEY_MAP = {
  a: 0,
  s: 1,
  d: 2,
  j: 3,
  k: 4,
  l: 5,
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
};

window.addEventListener('keydown', (e) => {
  if (!engine) return;
  const k = e.key.toLowerCase();
  if (k in KEY_MAP && !e.repeat) {
    e.preventDefault();
    engine.strikeBell(KEY_MAP[k]);
    return;
  }
  if (k === 'm') {
    audio.unlock();
    const muted = audio.toggleMute();
    btnMute.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    return;
  }
  if (k === 'r' && engine.phase !== 'title') {
    engine.restart();
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (engine.phase === 'title') engine.startPeal(0, true);
    else if (engine.phase === 'result') engine.nextItem();
    else engine.togglePause();
  }
});

const handleResize = () => renderer.resize();
window.addEventListener('resize', handleResize);
handleResize();

// Debug/QA handle
window.__carillon = {
  getState: () => engine.getHUDState(),
  engine,
};

let lastTs = performance.now();
function loop(ts) {
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  engine.update(dt);
  renderer.render(engine);

  // Reflect visual bell strike illumination on bottom dock keys
  bellKeys.forEach((btn, idx) => {
    btn.classList.toggle('lit', engine.bells[idx].keyLit > 0.15 || engine.bells[idx].glow > 0.45);
  });

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
