import { DRUM_COMMISSIONS, PEAL_SCORES, buildDailyPeal, getTodayDate } from './scores.js';

const STORAGE_KEY = 'carillon_belfry_records_v1';
export const NUM_BELLS = 6;
export const DRUM_STEPS = 16;

export class CarillonEngine {
  constructor(audio, callbacks = {}) {
    this.audio = audio;
    this.cb = callbacks;

    this.mode = 'peal'; // 'peal' | 'drum' | 'free'
    this.phase = 'title'; // 'title' | 'playing' | 'paused' | 'result'
    this.time = 0;

    // 6 hanging bronze bells with real damped pendulum swing physics
    this.bells = Array.from({ length: NUM_BELLS }, (_, i) => ({
      idx: i,
      angle: 0,
      omega: 0,
      glow: 0,
      keyLit: 0,
    }));

    this.ripples = []; // { x, y, r, maxR, alpha, color }
    this.judgments = []; // { bell, text, color, life, maxLife }

    // Live Peal rhythm state
    this.pealList = [...PEAL_SCORES, buildDailyPeal(getTodayDate())];
    this.pealIndex = 0;
    this.currentPeal = this.pealList[0];
    this.pealNotes = []; // { beat, bell, hit: null|'perfect'|'good'|'miss' }
    this.songBeat = -1.5;
    this.lastBarTick = -99;
    this.score = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.missCount = 0;

    // Pin-The-Drum & Free Composer state (6 bells x 16 steps)
    this.drumIndex = 0;
    this.currentCommission = DRUM_COMMISSIONS[0];
    this.drumGrid = this._emptyGrid(); // 0 = empty, 1 = brass peg, 2 = rusty wrong peg
    this.targetGrid = this._emptyGrid(); // 0/1 target blueprint mask
    this.drumBpm = 108;
    this.drumStepFloat = 0;
    this.lastStepPlayed = -1;
    this.commissionSolvedTimer = -1;
    this.composerGrid = this._emptyGrid();
    this._seedDefaultComposer();

    // Hit geometry cached by renderer for crisp pointer hit-testing
    this.layout = {
      drumRect: null,
      laneRects: [],
    };

    this.records = this._loadRecords();
    this._loadCommission(0, false);
    this.mode = 'peal';
  }

  _emptyGrid() {
    return Array.from({ length: NUM_BELLS }, () => Array(DRUM_STEPS).fill(0));
  }

  _seedDefaultComposer() {
    const g = this._emptyGrid();
    const pattern = [
      [0, 0], [0, 8], [2, 4], [2, 12],
      [3, 2], [3, 6], [3, 10], [3, 14],
      [5, 0], [5, 6], [4, 11], [5, 14],
    ];
    for (const [b, s] of pattern) g[b][s] = 1;
    this.composerGrid = g;
  }

  _loadRecords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          pealGrades: p.pealGrades || {},
          drumSolved: p.drumSolved || {},
        };
      }
    } catch (_) {
      // Ignore storage errors
    }
    return { pealGrades: {}, drumSolved: {} };
  }

  _saveRecords() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
    } catch (_) {
      // Ignore storage errors
    }
  }

  setMode(mode, startImmediately = true) {
    this.audio.unlock();
    this.mode = mode;
    this.judgments = [];
    this.commissionSolvedTimer = -1;

    if (mode === 'peal') {
      this.startPeal(this.pealIndex, startImmediately);
    } else if (mode === 'drum') {
      this._loadCommission(this.drumIndex, startImmediately);
    } else if (mode === 'free') {
      this.drumGrid = this.composerGrid;
      this.targetGrid = this._emptyGrid();
      this.drumStepFloat = 0;
      this.lastStepPlayed = -1;
      this.phase = startImmediately ? 'playing' : 'title';
      this._notify();
    }
  }

  startPeal(index, autoPlay = true) {
    this.audio.unlock();
    this.mode = 'peal';
    this.pealIndex = Math.max(0, Math.min(this.pealList.length - 1, index));
    this.currentPeal = this.pealList[this.pealIndex];
    this.pealNotes = this.currentPeal.notes.map(([beat, bell]) => ({
      beat,
      bell,
      hit: null,
    }));
    this.songBeat = -1.8;
    this.lastBarTick = -3;
    this.score = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.judgments = [];
    this.phase = autoPlay ? 'playing' : 'title';
    this._notify();
  }

  startDailyPeal() {
    this.startPeal(this.pealList.length - 1, true);
  }

  _loadCommission(index, autoPlay = true) {
    this.mode = 'drum';
    this.drumIndex = Math.max(0, Math.min(DRUM_COMMISSIONS.length - 1, index));
    const comm = DRUM_COMMISSIONS[this.drumIndex];
    this.currentCommission = comm;
    this.drumBpm = comm.bpm;
    this.drumGrid = this._emptyGrid();
    this.targetGrid = this._emptyGrid();
    for (const [b, s] of comm.target) this.targetGrid[b][s] = 1;
    for (const [b, s] of comm.initial) this.drumGrid[b][s] = 1;
    for (const [b, s] of comm.rusty) this.drumGrid[b][s] = 2;
    this.drumStepFloat = 0;
    this.lastStepPlayed = -1;
    this.commissionSolvedTimer = -1;
    this.phase = autoPlay ? 'playing' : 'title';
    this._notify();
  }

  selectDrumCommission(index) {
    this.audio.unlock();
    this._loadCommission(index, true);
  }

  togglePause() {
    if (this.phase === 'title' || this.phase === 'result') return;
    this.phase = this.phase === 'paused' ? 'playing' : 'paused';
    this._notify();
  }

  restart() {
    if (this.mode === 'peal') {
      this.startPeal(this.pealIndex, true);
    } else if (this.mode === 'drum') {
      this._loadCommission(this.drumIndex, true);
    } else if (this.mode === 'free') {
      this.drumStepFloat = 0;
      this.lastStepPlayed = -1;
      this.phase = 'playing';
      this._notify();
    }
  }

  nextItem() {
    if (this.mode === 'peal') {
      this.startPeal((this.pealIndex + 1) % this.pealList.length, true);
    } else if (this.mode === 'drum') {
      this._loadCommission((this.drumIndex + 1) % DRUM_COMMISSIONS.length, true);
    }
  }

  // Triggered when player presses key A/S/D/J/K/L or 1..6 or clicks a bell key
  strikeBell(bellIdx) {
    if (bellIdx < 0 || bellIdx >= NUM_BELLS) return;
    this.audio.unlock();
    const bell = this.bells[bellIdx];
    bell.keyLit = 1.0;

    if (this.phase === 'title') {
      this._ringVisualBell(bellIdx, 0.9, false);
      return;
    }

    if (this.mode === 'peal' && this.phase === 'playing') {
      const secPerBeat = 60 / this.currentPeal.bpm;
      let bestNote = null;
      let bestErrSec = Infinity;

      for (const n of this.pealNotes) {
        if (n.hit !== null || n.bell !== bellIdx) continue;
        const errSec = Math.abs(n.beat - this.songBeat) * secPerBeat;
        if (errSec < bestErrSec) {
          bestErrSec = errSec;
          bestNote = n;
        }
      }

      if (bestNote && bestErrSec <= 0.165) {
        const isPerfect = bestErrSec <= 0.082;
        bestNote.hit = isPerfect ? 'perfect' : 'good';
        this.streak += 1;
        if (this.streak > this.maxStreak) this.maxStreak = this.streak;
        const mult = 1 + Math.min(3, Math.floor(this.streak / 8));
        const pts = (isPerfect ? 100 : 60) * mult;
        this.score += pts;
        if (isPerfect) this.perfectCount += 1;
        else this.goodCount += 1;

        this._ringVisualBell(bellIdx, isPerfect ? 1.0 : 0.82, false);
        this._addJudgment(bellIdx, isPerfect ? `PERFECT +${pts}` : `GOOD +${pts}`, isPerfect ? '#f8d486' : '#8fd8ff');
        this._notify();
      } else {
        // Off-beat strike rings softly without breaking combo unfairly unless way off
        this._ringVisualBell(bellIdx, 0.52, false);
      }
      return;
    }

    if ((this.mode === 'drum' || this.mode === 'free') && this.phase === 'playing') {
      // Live-pinning on the beat! Toggles the peg at the nearest quantized step
      const step = Math.round(this.drumStepFloat) % DRUM_STEPS;
      this.toggleDrumCell(bellIdx, step);
      this._ringVisualBell(bellIdx, 0.85, false);
    }
  }

  toggleDrumCell(bellIdx, stepIdx) {
    if (bellIdx < 0 || bellIdx >= NUM_BELLS || stepIdx < 0 || stepIdx >= DRUM_STEPS) return;
    this.audio.unlock();
    const cur = this.drumGrid[bellIdx][stepIdx];
    // Clicking a rusty peg (2) unscrews it cleanly to 0; clicking empty (0) screws brass peg (1); clicking 1 removes it
    const next = cur === 0 ? 1 : 0;
    this.drumGrid[bellIdx][stepIdx] = next;
    this.audio.playPegClick(next === 1);
    if (next === 1) {
      this._ringVisualBell(bellIdx, 0.75, false);
    }
    if (this.mode === 'drum') {
      this._checkCommissionMatch();
    }
    this._notify();
  }

  getDrumMatchStats() {
    let targetTotal = 0;
    let matched = 0;
    let wrong = 0;
    for (let b = 0; b < NUM_BELLS; b++) {
      for (let s = 0; s < DRUM_STEPS; s++) {
        const t = this.targetGrid[b][s] === 1;
        const v = this.drumGrid[b][s];
        if (t) {
          targetTotal += 1;
          if (v === 1) matched += 1;
        } else if (v !== 0) {
          wrong += 1;
        }
      }
    }
    const pct = targetTotal > 0 ? Math.max(0, Math.round(((matched - wrong * 0.5) / targetTotal) * 100)) : 100;
    return { targetTotal, matched, wrong, pct, solved: targetTotal > 0 && matched === targetTotal && wrong === 0 };
  }

  _checkCommissionMatch() {
    const st = this.getDrumMatchStats();
    if (st.solved && this.commissionSolvedTimer < 0) {
      this.commissionSolvedTimer = 1.45;
      this.audio.playGrandChord();
      this.records.drumSolved[this.currentCommission.id] = 'S';
      this._saveRecords();
    }
  }

  applyEuclideanPattern() {
    this.audio.unlock();
    const g = this._emptyGrid();
    // Classic harmonious Euclidean polyrhythms across the 6 bells (4, 3, 5, 4, 3, 2 hits in 16 steps)
    const pulses = [4, 3, 5, 4, 3, 2];
    const offsets = [0, 2, 1, 4, 3, 0];
    for (let b = 0; b < NUM_BELLS; b++) {
      const k = pulses[b];
      const off = offsets[b];
      for (let i = 0; i < k; i++) {
        const step = (Math.floor((i * DRUM_STEPS) / k) + off) % DRUM_STEPS;
        g[b][step] = 1;
      }
    }
    this.composerGrid = g;
    if (this.mode === 'free') {
      this.drumGrid = this.composerGrid;
    }
    this.audio.playGrandChord();
    this._notify();
  }

  clearComposerDrum() {
    this.audio.unlock();
    this.composerGrid = this._emptyGrid();
    if (this.mode === 'free') {
      this.drumGrid = this.composerGrid;
    }
    this.audio.playPegClick(false);
    this._notify();
  }

  setBpm(bpm) {
    this.drumBpm = Math.max(72, Math.min(150, Number(bpm) || 108));
    this._notify();
  }

  _ringVisualBell(bellIdx, vel = 0.85, rusty = false) {
    const bell = this.bells[bellIdx];
    bell.omega += (Math.random() < 0.5 ? -1 : 1) * (4.6 + vel * 3.4);
    bell.glow = 1.0;
    this.audio.ringBell(bellIdx, null, vel, rusty);
    this.ripples.push({
      bellIdx,
      r: 10,
      maxR: 62 + vel * 34,
      alpha: 0.9,
      color: rusty ? '#ff6b52' : '#f8d486',
    });
  }

  _addJudgment(bellIdx, text, color) {
    this.judgments.push({
      bell: bellIdx,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  update(dt) {
    const cdt = Math.min(0.05, Math.max(0.001, dt));
    this.time += cdt;

    // Update damped pendulum swing on all 6 bronze bells
    for (const b of this.bells) {
      const accel = -22 * b.angle - 3.6 * b.omega;
      b.omega += accel * cdt;
      b.angle = Math.max(-0.55, Math.min(0.55, b.angle + b.omega * cdt));
      b.glow = Math.max(0, b.glow - cdt * 1.9);
      b.keyLit = Math.max(0, b.keyLit - cdt * 5.0);
    }

    // Update acoustic wave ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 96 * cdt;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) this.ripples.splice(i, 1);
    }

    // Update judgment popups
    for (let i = this.judgments.length - 1; i >= 0; i--) {
      this.judgments[i].life -= cdt;
      if (this.judgments[i].life <= 0) this.judgments.splice(i, 1);
    }

    if (this.phase !== 'playing') return;

    if (this.mode === 'peal') {
      this._updatePeal(cdt);
    } else {
      this._updateDrum(cdt);
    }
  }

  _updatePeal(dt) {
    const beatsPerSec = this.currentPeal.bpm / 60;
    this.songBeat += dt * beatsPerSec;

    // Subtle mechanical escapement tick on integer beats during count-in & measure downbeats
    const curBeatInt = Math.floor(this.songBeat);
    if (curBeatInt > this.lastBarTick) {
      this.lastBarTick = curBeatInt;
      if (curBeatInt < 2 || curBeatInt % 4 === 0) {
        this.audio.playMetronomeTick(curBeatInt % 4 === 0);
      }
    }

    // Auto-miss notes that passed beyond +175ms
    const missBeatWindow = 0.175 * beatsPerSec;
    let missedNow = false;
    for (const n of this.pealNotes) {
      if (n.hit === null && this.songBeat - n.beat > missBeatWindow) {
        n.hit = 'miss';
        this.missCount += 1;
        this.streak = 0;
        missedNow = true;
        this.audio.playMissClank();
        this._addJudgment(n.bell, 'MISS', '#ff6b52');
      }
    }
    if (missedNow) this._notify();

    // Check song completion (2 beats past last note)
    const lastBeat = this.pealNotes.length > 0 ? this.pealNotes[this.pealNotes.length - 1].beat : 16;
    if (this.songBeat >= lastBeat + 2.2) {
      this._finishPeal();
    }
  }

  _finishPeal() {
    this.phase = 'result';
    this.audio.playGrandChord();
    const total = Math.max(1, this.pealNotes.length);
    const acc = Math.round(((this.perfectCount + this.goodCount * 0.72) / total) * 100);
    const grade = acc >= 92 && this.missCount <= 1 ? 'S' : acc >= 82 ? 'A' : acc >= 68 ? 'B' : 'C';

    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    const prev = this.records.pealGrades[this.currentPeal.id];
    if (!prev || rankOrder[grade] > (rankOrder[prev] || 0)) {
      this.records.pealGrades[this.currentPeal.id] = grade;
      this._saveRecords();
    }

    this._notify();
    if (this.cb.onResult) {
      this.cb.onResult({
        mode: 'peal',
        title: this.currentPeal.name,
        grade,
        score: this.score,
        accuracy: acc,
        perfect: this.perfectCount,
        good: this.goodCount,
        miss: this.missCount,
        maxStreak: this.maxStreak,
      });
    }
  }

  _updateDrum(dt) {
    // 16th-note / eighth-note mechanical drum speed: 2 steps per beat
    const stepsPerSec = (this.drumBpm / 60) * 2;
    this.drumStepFloat = (this.drumStepFloat + dt * stepsPerSec) % DRUM_STEPS;
    const step = Math.floor(this.drumStepFloat);

    if (step !== this.lastStepPlayed) {
      this.lastStepPlayed = step;
      if (step % 4 === 0) {
        this.audio.playMetronomeTick(step === 0);
      }
      for (let b = 0; b < NUM_BELLS; b++) {
        const peg = this.drumGrid[b][step];
        if (peg === 1) {
          this._ringVisualBell(b, 0.85, false);
        } else if (peg === 2) {
          this._ringVisualBell(b, 0.72, true);
        }
      }
    }

    if (this.mode === 'drum' && this.commissionSolvedTimer >= 0) {
      this.commissionSolvedTimer -= dt;
      if (this.commissionSolvedTimer <= 0) {
        this.commissionSolvedTimer = -1;
        this.phase = 'result';
        this._notify();
        if (this.cb.onResult) {
          this.cb.onResult({
            mode: 'drum',
            title: this.currentCommission.name,
            grade: 'S',
            score: this.currentCommission.target.length * 150,
            accuracy: 100,
          });
        }
      }
    }
  }

  _notify() {
    if (this.cb.onStateChange) this.cb.onStateChange(this.getHUDState());
  }

  getHUDState() {
    const judged = this.perfectCount + this.goodCount + this.missCount;
    const acc = judged > 0 ? Math.round(((this.perfectCount + this.goodCount * 0.72) / judged) * 100) : 100;
    const drumStats = this.getDrumMatchStats();
    return {
      mode: this.mode,
      phase: this.phase,
      score: this.mode === 'drum' ? drumStats.matched * 100 : this.score,
      streak: this.streak,
      accuracy: this.mode === 'drum' ? drumStats.pct : acc,
      drumStats,
      pealIndex: this.pealIndex,
      pealList: this.pealList,
      drumIndex: this.drumIndex,
      commissions: DRUM_COMMISSIONS,
      bpm: this.drumBpm,
      scale: this.audio.getScale(),
      records: this.records,
    };
  }
}
