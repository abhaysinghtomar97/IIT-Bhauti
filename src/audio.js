export class CampusAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.nightGain = null;
    this.noiseBuffer = null;
    this.started = false;
    this.night = false;
  }

  init() {
    if (this.ctx) {
      this.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.75;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this.makeNoiseBuffer(3);
    this.startAmbient();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  makeNoiseBuffer(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 + white * 0.25;
    }
    return buf;
  }

  startAmbient() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 360;
    const g = ctx.createGain();
    g.gain.value = 0.11;
    src.connect(lp).connect(g).connect(this.master);
    src.start();

    // Soft wind layer
    const src2 = ctx.createBufferSource();
    src2.buffer = this.noiseBuffer;
    src2.loop = true;
    src2.playbackRate.value = 1.7;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 0.6;
    const g2 = ctx.createGain();
    g2.gain.value = 0.022;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain).connect(g2.gain);
    lfo.start();
    src2.connect(bp).connect(g2).connect(this.master);
    src2.start();

    // Night crickets layer (silent by day)
    const src3 = ctx.createBufferSource();
    src3.buffer = this.noiseBuffer;
    src3.loop = true;
    src3.playbackRate.value = 3.1;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 4600;
    hp.Q.value = 6;
    const g3 = ctx.createGain();
    g3.gain.value = 0;
    const trem = ctx.createOscillator();
    trem.type = 'square';
    trem.frequency.value = 21;
    const tremGain = ctx.createGain();
    tremGain.gain.value = 0.016;
    const tremBase = ctx.createGain();
    tremBase.gain.value = 0.024;
    trem.connect(tremGain).connect(g3.gain);
    trem.start();
    src3.connect(hp).connect(g3).connect(this.master);
    src3.start();
    this.nightGain = g3;
    this.nightTremBase = tremBase;
    this.started = true;
  }

  setNight(isNight) {
    this.night = isNight;
    if (!this.ctx || !this.nightGain) return;
    const t = this.ctx.currentTime;
    this.nightGain.gain.cancelScheduledValues(t);
    this.nightGain.gain.setTargetAtTime(isNight ? 0.024 : 0, t, 1.2);
  }

  // ---------- helpers ----------
  noiseBurst({ duration = 0.1, freq = 800, q = 1, type = 'lowpass', gain = 0.2, when = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.05);
    return { src, f, g };
  }

  tone({ freq = 440, to = null, duration = 0.2, type = 'sine', gain = 0.15, when = 0, attack = 0.01 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + duration + 0.05);
    return { o, g };
  }

  // ---------- game sounds ----------
  /** Loud realistic pea-whistle double blow (NOT a bell). */
  whistle() {
    if (!this.ctx) return;
    this.resume();
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const blasts = [
      { at: 0, len: 0.62 },
      { at: 0.82, len: 0.5 },
    ];
    for (const blast of blasts) {
      const t = t0 + blast.at;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.34, t + 0.025);
      g.gain.setValueAtTime(0.34, t + blast.len - 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t + blast.len);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3000;
      bp.Q.value = 1.1;
      g.connect(bp).connect(this.master);

      // Pea trill
      const trill = ctx.createOscillator();
      trill.type = 'sine';
      trill.frequency.value = 36;
      const trillDepth = ctx.createGain();
      trillDepth.gain.value = 210;

      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 2720;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = 3290;
      const o3 = ctx.createOscillator();
      o3.type = 'triangle';
      o3.frequency.value = 2100;

      trill.connect(trillDepth);
      trillDepth.connect(o1.frequency);
      trillDepth.connect(o2.frequency);
      trillDepth.connect(o3.frequency);

      const mix = ctx.createGain();
      mix.gain.value = 1;
      const g1 = ctx.createGain();
      g1.gain.value = 0.42;
      const g2 = ctx.createGain();
      g2.gain.value = 0.3;
      const g3 = ctx.createGain();
      g3.gain.value = 0.16;
      o1.connect(g1).connect(mix);
      o2.connect(g2).connect(mix);
      o3.connect(g3).connect(mix);
      mix.connect(g);

      // airy breath
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 3400;
      nf.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.value = 0.5;
      noise.connect(nf).connect(ng).connect(g);

      for (const o of [o1, o2, o3, trill]) {
        o.start(t);
        o.stop(t + blast.len + 0.05);
      }
      noise.start(t);
      noise.stop(t + blast.len + 0.05);
    }
  }

  footstep(sprint = false, surface = 'concrete') {
    if (!this.ctx) return;
    const g = sprint ? 0.17 : 0.1;
    const base = surface === 'grass' ? 420 : surface === 'asphalt' ? 620 : 760;
    const b = this.noiseBurst({
      duration: sprint ? 0.085 : 0.07,
      freq: base + Math.random() * 220,
      q: 0.9,
      gain: g,
    });
    this.tone({ freq: 95 + Math.random() * 25, to: 55, duration: 0.07, type: 'sine', gain: g * 0.7 });
    if (b && b.f) b.f.frequency.exponentialRampToValueAtTime(base * 0.45, this.ctx.currentTime + 0.08);
  }

  door() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const b = this.noiseBurst({ duration: 0.55, freq: 520, q: 2.5, type: 'bandpass', gain: 0.14 });
    if (b && b.f) b.f.frequency.exponentialRampToValueAtTime(180, t + 0.5);
    this.tone({ freq: 140, to: 80, duration: 0.12, type: 'sawtooth', gain: 0.05, when: 0.32 });
  }

  success() {
    if (!this.ctx) return;
    this.tone({ freq: 523.25, duration: 0.28, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 659.25, duration: 0.32, type: 'triangle', gain: 0.16, when: 0.14 });
    this.tone({ freq: 783.99, duration: 0.42, type: 'triangle', gain: 0.16, when: 0.28 });
    this.tone({ freq: 1046.5, duration: 0.6, type: 'sine', gain: 0.12, when: 0.42 });
  }

  busted() {
    if (!this.ctx) return;
    this.tone({ freq: 220, to: 70, duration: 0.7, type: 'sawtooth', gain: 0.22 });
    this.tone({ freq: 180, to: 55, duration: 0.9, type: 'square', gain: 0.1, when: 0.12 });
    this.noiseBurst({ duration: 0.45, freq: 1800, q: 0.8, type: 'bandpass', gain: 0.1, when: 0.05 });
  }

  alertTick() {
    if (!this.ctx) return;
    this.tone({ freq: 880, duration: 0.08, type: 'square', gain: 0.045 });
  }

  pairChime() {
    if (!this.ctx) return;
    this.tone({ freq: 880, duration: 0.2, type: 'sine', gain: 0.13 });
    this.tone({ freq: 1174.66, duration: 0.28, type: 'sine', gain: 0.13, when: 0.12 });
    this.tone({ freq: 1318.51, duration: 0.4, type: 'sine', gain: 0.11, when: 0.24 });
  }

  chatBlip() {
    if (!this.ctx) return;
    this.tone({ freq: 660, duration: 0.07, type: 'sine', gain: 0.05 });
  }

  click() {
    if (!this.ctx) return;
    this.tone({ freq: 760, to: 1040, duration: 0.09, type: 'sine', gain: 0.08 });
  }
}
