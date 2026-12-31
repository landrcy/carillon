// Authentic 5-partial Flemish cast-bronze carillon synthesizer + procedural stone-belfry ConvolverNode reverb.
// Partials: Hum (0.5x), Prime (1.0x), Minor-Third Tierce (1.2x), Quint (1.5x), Nominal (2.0x).

export const SCALES = [
  {
    id: 'dorian',
    name: 'D DORIAN',
    notes: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5'],
    hz: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33],
  },
  {
    id: 'lydian',
    name: 'C LYDIAN',
    notes: ['C4', 'D4', 'E4', 'F#4', 'G4', 'B4'],
    hz: [261.63, 293.66, 329.63, 369.99, 392.0, 493.88],
  },
  {
    id: 'hirajoshi',
    name: 'HIRAJOSHI',
    notes: ['C4', 'D4', 'Eb4', 'G4', 'Ab4', 'C5'],
    hz: [261.63, 293.66, 311.13, 392.0, 415.3, 523.25],
  },
];

export class CarillonAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.dryGain = null;
    this.wetGain = null;
    this.convolver = null;
    this.muted = false;
    this.scaleIdx = 0;
  }

  getScale() {
    return SCALES[this.scaleIdx];
  }

  cycleScale() {
    this.scaleIdx = (this.scaleIdx + 1) % SCALES.length;
    return this.getScale();
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.78;
      this.dryGain.connect(this.master);

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this._buildBelfryImpulse(2.1, 2.8);
      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0.34;
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.master);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildBelfryImpulse(seconds, decay) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return buf;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  now() {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  ringBell(bellIdx, atTime = null, velocity = 0.85, rusty = false) {
    if (this.muted || !this.ctx || !this.dryGain) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const t = atTime !== null ? Math.max(this.ctx.currentTime, atTime) : this.ctx.currentTime;
    const scale = this.getScale();
    const baseHz = scale.hz[bellIdx % scale.hz.length];

    // Authentic 5 Flemish bronze bell partials (or slightly detuned iron clank if rusty peg)
    const partials = rusty
      ? [
          { r: 0.94, a: 0.14, d: 0.35 },
          { r: 1.41, a: 0.12, d: 0.28 },
          { r: 2.13, a: 0.1, d: 0.2 },
        ]
      : [
          { r: 0.5, a: 0.14, d: 1.8 },   // Hum
          { r: 1.0, a: 0.24, d: 1.45 },  // Prime
          { r: 1.2, a: 0.15, d: 1.1 },   // Minor-third tierce
          { r: 1.5, a: 0.10, d: 0.85 },  // Quint
          { r: 2.0, a: 0.16, d: 0.72 },  // Nominal
        ];

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(velocity * 0.75, t);
    voiceGain.connect(this.dryGain);
    if (this.convolver) voiceGain.connect(this.convolver);

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * p.r, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.a, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0006, t + p.d);
      osc.connect(g);
      g.connect(voiceGain);
      osc.start(t);
      osc.stop(t + p.d + 0.03);
    }

    // Crisp bronze clapper transient
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(baseHz * (rusty ? 2.8 : 4.2), t);
    click.frequency.exponentialRampToValueAtTime(baseHz * 1.4, t + 0.025);
    cg.gain.setValueAtTime(0.09 * velocity, t);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.03);
    click.connect(cg);
    cg.connect(this.dryGain);
    click.start(t);
    click.stop(t + 0.035);
  }

  playMetronomeTick(accent = false, atTime = null) {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const t = atTime !== null ? Math.max(this.ctx.currentTime, atTime) : this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 980 : 640, t);
    osc.frequency.exponentialRampToValueAtTime(accent ? 420 : 280, t + 0.024);
    g.gain.setValueAtTime(accent ? 0.08 : 0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.028);
    osc.connect(g);
    g.connect(this.dryGain);
    osc.start(t);
    osc.stop(t + 0.032);
  }

  playPegClick(placed = true) {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(placed ? 820 : 480, t);
    osc.frequency.exponentialRampToValueAtTime(placed ? 1240 : 300, t + 0.045);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);
    osc.connect(g);
    g.connect(this.dryGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playMissClank() {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
    osc.connect(g);
    g.connect(this.dryGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playGrandChord() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 2, 3, 5].forEach((b, i) => {
      this.ringBell(b, t + i * 0.065, 0.9, false);
    });
  }
}
