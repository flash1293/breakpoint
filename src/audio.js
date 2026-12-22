// ---------------------------------------------------------------------------
// Fully procedural audio (WebAudio) — no external files required.
// ---------------------------------------------------------------------------

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.lastBreak = 0;
  }

  get ready() {
    return !!(this.ctx && this.master) && this.ctx.state === 'running';
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const ctx = this.ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 22;
      compressor.ratio.value = 9;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(compressor);
      compressor.connect(ctx.destination);

      // 2 seconds of loopable white noise
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    } catch (err) {
      this.ctx = null;
      this.master = null;
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  // ---- low level voices ---------------------------------------------------

  _noise({ t, dur = 0.4, gain = 0.4, type = 'lowpass', f0 = 1200, f1 = 200, q = 0.7, attack = 0.008 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    const now = t ?? ctx.currentTime;
    filter.frequency.setValueAtTime(Math.max(20, f0), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(now, Math.random() * 1.2);
    src.stop(now + dur + 0.04);
  }

  _osc({ t, type = 'sine', f0 = 120, f1 = 40, dur = 0.5, gain = 0.4, attack = 0.006 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    const now = t ?? ctx.currentTime;
    osc.frequency.setValueAtTime(Math.max(10, f0), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(10, f1), now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  _click(t, freq = 900, gain = 0.18, dur = 0.035) {
    this._osc({ t, type: 'triangle', f0: freq, f1: freq * 0.55, dur, gain, attack: 0.002 });
    this._noise({ t, dur: dur * 1.4, gain: gain * 0.7, type: 'bandpass', f0: freq * 2.4, f1: freq, q: 1.4, attack: 0.001 });
  }

  // ---- game sounds --------------------------------------------------------

  fire() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.34, gain: 0.38, type: 'bandpass', f0: 1700, f1: 260, q: 0.8 });
    this._noise({ t, dur: 0.09, gain: 0.2, type: 'highpass', f0: 3200, f1: 900, q: 0.6, attack: 0.002 });
    this._osc({ t, type: 'sine', f0: 165, f1: 42, dur: 0.3, gain: 0.55 });
    this._osc({ t, type: 'square', f0: 92, f1: 58, dur: 0.11, gain: 0.07 });
    // tail whoosh
    this._noise({ t: t + 0.07, dur: 0.55, gain: 0.12, type: 'lowpass', f0: 1000, f1: 160, q: 0.5, attack: 0.06 });
  }

  explosion(distance = 0, strength = 1) {
    if (!this.ready) return;
    const vol = Math.min(1, 1 / (1 + distance * distance * 0.011)) * strength;
    if (vol < 0.02) return;
    const t = this.ctx.currentTime + Math.min(0.09, distance * 0.004);
    // crack
    this._noise({ t, dur: 0.1, gain: 0.5 * vol, type: 'bandpass', f0: 2200, f1: 700, q: 0.6, attack: 0.002 });
    // body
    this._noise({ t, dur: 0.72, gain: 0.85 * vol, type: 'lowpass', f0: 1750, f1: 80, q: 0.5 });
    // sub thump
    this._osc({ t, type: 'sine', f0: 108, f1: 31, dur: 0.72, gain: 0.85 * vol });
    this._osc({ t, type: 'triangle', f0: 66, f1: 26, dur: 0.95, gain: 0.36 * vol });
    // tumbling debris
    this._noise({ t: t + 0.16, dur: 0.55, gain: 0.22 * vol, type: 'bandpass', f0: 900, f1: 190, q: 0.9, attack: 0.03 });
  }

  breakBlock(volume = 0.25) {
    if (!this.ready) return;
    const now = performance.now();
    if (now - this.lastBreak < 42) return;
    this.lastBreak = now;
    const t = this.ctx.currentTime;
    const v = Math.min(0.42, volume);
    this._noise({ t, dur: 0.15, gain: v, type: 'bandpass', f0: 520, f1: 170, q: 0.9, attack: 0.003 });
    this._osc({ t, type: 'sine', f0: 120, f1: 54, dur: 0.13, gain: v * 0.65 });
  }

  collapse(power = 1) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const v = Math.min(0.8, 0.35 + power * 0.05);
    this._noise({ t, dur: 1.0, gain: v, type: 'lowpass', f0: 480, f1: 70, q: 0.7, attack: 0.04 });
    this._osc({ t: t + 0.02, type: 'sine', f0: 68, f1: 28, dur: 0.85, gain: v * 0.8 });
    for (let i = 0; i < 4; i++) {
      this._noise({
        t: t + 0.12 + i * 0.12 + Math.random() * 0.05,
        dur: 0.15,
        gain: v * (0.35 + Math.random() * 0.3),
        type: 'bandpass',
        f0: 420 + Math.random() * 380,
        f1: 160,
        q: 1.0,
        attack: 0.004,
      });
    }
  }

  reload(duration = 1.55) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._click(t + 0.06, 760, 0.2, 0.045);
    this._osc({ t: t + 0.1, type: 'sawtooth', f0: 72, f1: 105, dur: 0.34, gain: 0.055, attack: 0.04 });
    this._noise({ t: t + 0.1, dur: 0.34, gain: 0.06, type: 'bandpass', f0: 480, f1: 720, q: 2.0, attack: 0.04 });
    this._click(t + Math.max(0.35, duration - 0.24), 520, 0.22, 0.055);
    this._click(t + Math.max(0.4, duration - 0.1), 980, 0.26, 0.04);
    this._osc({ t: t + Math.max(0.4, duration - 0.14), type: 'sine', f0: 180, f1: 96, dur: 0.14, gain: 0.2 });
  }

  empty() {
    if (!this.ready) return;
    this._click(this.ctx.currentTime, 380, 0.16, 0.03);
  }

  jump() {
    if (!this.ready) return;
    this._noise({ t: this.ctx.currentTime, dur: 0.16, gain: 0.08, type: 'highpass', f0: 680, f1: 300, q: 0.6, attack: 0.02 });
  }

  land(volume = 1) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._osc({ t, type: 'sine', f0: 96, f1: 44, dur: 0.16, gain: 0.3 * volume });
    this._noise({ t, dur: 0.13, gain: 0.14 * volume, type: 'lowpass', f0: 520, f1: 140, q: 0.5, attack: 0.003 });
  }

  hurt() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._osc({ t, type: 'sawtooth', f0: 150, f1: 60, dur: 0.24, gain: 0.18 });
    this._noise({ t, dur: 0.22, gain: 0.2, type: 'lowpass', f0: 700, f1: 160, q: 0.6, attack: 0.004 });
  }

  nailShot() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.07, gain: 0.24, type: 'bandpass', f0: 2400, f1: 700, q: 0.7, attack: 0.001 });
    this._noise({ t, dur: 0.04, gain: 0.15, type: 'highpass', f0: 4200, f1: 1500, q: 0.6, attack: 0.001 });
    this._osc({ t, type: 'square', f0: 190, f1: 70, dur: 0.06, gain: 0.12 });
    this._osc({ t, type: 'triangle', f0: 320, f1: 130, dur: 0.05, gain: 0.08 });
  }

  grenadeLaunch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._osc({ t, type: 'sine', f0: 118, f1: 46, dur: 0.24, gain: 0.55 });
    this._noise({ t, dur: 0.2, gain: 0.24, type: 'lowpass', f0: 950, f1: 180, q: 0.7, attack: 0.004 });
    this._click(t + 0.02, 520, 0.12, 0.035);
  }

  weaponSwitch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._click(t, 620, 0.1, 0.03);
    this._noise({ t: t + 0.02, dur: 0.1, gain: 0.08, type: 'bandpass', f0: 900, f1: 420, q: 1.2, attack: 0.01 });
  }

  enemyShot(heavy = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const base = heavy ? 120 : 190;
    this._osc({ t, type: 'sawtooth', f0: base * 1.7, f1: base * 0.55, dur: heavy ? 0.3 : 0.2, gain: heavy ? 0.18 : 0.12 });
    this._osc({ t, type: 'sine', f0: base, f1: base * 0.45, dur: 0.22, gain: heavy ? 0.25 : 0.16 });
    this._noise({ t, dur: 0.16, gain: heavy ? 0.16 : 0.1, type: 'bandpass', f0: heavy ? 700 : 1300, f1: 260, q: 1.0, attack: 0.004 });
  }

  enemyDown() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._osc({ t, type: 'sawtooth', f0: 520, f1: 110, dur: 0.28, gain: 0.14 });
    this._click(t + 0.02, 1200, 0.12, 0.04);
    this._noise({ t: t + 0.04, dur: 0.25, gain: 0.16, type: 'lowpass', f0: 1300, f1: 200, q: 0.6, attack: 0.004 });
  }

  enemySpawn(heavy = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const f = heavy ? 190 : 300;
    this._osc({ t, type: 'sawtooth', f0: f * 1.5, f1: f * 0.7, dur: 0.32, gain: heavy ? 0.16 : 0.1 });
    this._osc({ t, type: 'sine', f0: f * 0.5, f1: f * 0.35, dur: 0.36, gain: heavy ? 0.28 : 0.18 });
    this._noise({ t, dur: 0.32, gain: heavy ? 0.18 : 0.12, type: 'bandpass', f0: 520, f1: 160, q: 0.9, attack: 0.02 });
  }

  enemyAlert(heavy = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const f = heavy ? 420 : 620;
    for (let i = 0; i < 3; i++) {
      this._click(t + i * 0.13, f + i * 40, heavy ? 0.16 : 0.1, 0.035);
    }
    this._osc({ t, type: 'triangle', f0: f * 0.5, f1: f * 0.42, dur: 0.42, gain: 0.07, attack: 0.01 });
  }

  laserShot() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._osc({ t, type: 'sawtooth', f0: 1320, f1: 880, dur: 0.08, gain: 0.055, attack: 0.002 });
    this._osc({ t, type: 'square', f0: 660, f1: 440, dur: 0.07, gain: 0.035, attack: 0.002 });
    this._noise({ t, dur: 0.055, gain: 0.05, type: 'highpass', f0: 3600, f1: 2400, q: 0.7, attack: 0.001 });
  }

  seekerLaunch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.42, gain: 0.26, type: 'bandpass', f0: 500, f1: 1800, q: 0.7, attack: 0.012 });
    this._osc({ t, type: 'sawtooth', f0: 150, f1: 420, dur: 0.34, gain: 0.14, attack: 0.01 });
    this._click(t + 0.02, 520, 0.12, 0.035);
  }

  armBarrel() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._click(t, 1320, 0.16, 0.03);
    this._click(t + 0.07, 1760, 0.13, 0.03);
  }

  win() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this._osc({ t: t + 0.1 + i * 0.12, type: 'triangle', f0: f, f1: f, dur: 0.6, gain: 0.19, attack: 0.012 });
      this._osc({ t: t + 0.1 + i * 0.12, type: 'sine', f0: f * 0.5, f1: f * 0.5, dur: 0.5, gain: 0.08, attack: 0.012 });
    });
    this._noise({ t: t + 0.1, dur: 1.3, gain: 0.06, type: 'highpass', f0: 5200, f1: 7000, q: 0.5, attack: 0.2 });
  }

  lose() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const notes = [196, 155.56, 123.47, 98];
    notes.forEach((f, i) => {
      this._osc({ t: t + i * 0.16, type: 'sawtooth', f0: f, f1: f * 0.94, dur: 0.42, gain: 0.13, attack: 0.015 });
    });
    this._noise({ t: t + 0.5, dur: 0.7, gain: 0.28, type: 'lowpass', f0: 900, f1: 80, q: 0.6 });
    this._osc({ t: t + 0.5, type: 'sine', f0: 82, f1: 28, dur: 0.8, gain: 0.5 });
  }

  uiClick() {
    if (!this.ready) return;
    this._click(this.ctx.currentTime, 880, 0.12, 0.028);
  }
}
