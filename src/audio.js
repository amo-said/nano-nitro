// All sounds are synthesized with the Web Audio API: no sound files needed.
// Browsers only allow sound after a click or key press, so we unlock on the first one.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('pr-muted') === '1';
    // Volume levels 0..10, saved on this computer.
    const lvl = (k, d) => { const v = Number(localStorage.getItem(k)); return Number.isFinite(v) && localStorage.getItem(k) !== null ? Math.max(0, Math.min(10, v)) : d; };
    this.vol = { music: lvl('pr-vol-music', 8), sfx: lvl('pr-vol-sfx', 8) };
    this.onVolume = null;   // music listens to this
    this.engines = new Map();
    const unlock = () => this.unlock();
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.connect(this.ctx.destination);
      // main = everything (mute), master = sound effects bus, music has its own bus into main.
      this.main = this.ctx.createGain();
      this.main.gain.value = this.muted ? 0 : 1;
      this.main.connect(comp);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.sfxGain();
      this.master.connect(this.main);

      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Continuous tyre squeal, volume driven by how much cars are sliding.
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 3;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      src.connect(bp).connect(this.skidGain).connect(this.master);
      src.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('pr-muted', this.muted ? '1' : '0');
    if (this.main) this.main.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  sfxGain() { return this.vol.sfx / 10; }

  /** kind = 'music' | 'sfx', level 0..10 */
  setVolume(kind, level) {
    this.vol[kind] = Math.max(0, Math.min(10, Math.round(level)));
    localStorage.setItem(`pr-vol-${kind}`, String(this.vol[kind]));
    if (kind === 'sfx' && this.master) this.master.gain.setTargetAtTime(this.sfxGain(), this.ctx.currentTime, 0.05);
    this.onVolume?.(kind);
    return this.vol[kind];
  }

  // ---------- building blocks ----------
  tone({ type = 'sine', f0, f1 = f0, dur = 0.2, vol = 0.3, delay = 0 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.3, type = 'lowpass', f0 = 1000, f1 = f0, q = 0.7, delay = 0 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  // ---------- sound effects ----------
  play(name, strength = 1) {
    if (!this.ready) return;
    const s = strength;
    switch (name) {
      case 'beep': this.tone({ type: 'square', f0: 440, dur: 0.18, vol: 0.18 }); break;
      case 'go': this.tone({ type: 'square', f0: 880, dur: 0.5, vol: 0.2 }); break;
      case 'join': this.tone({ f0: 660, f1: 990, dur: 0.15, vol: 0.25 }); break;
      case 'bump':
        this.noise({ dur: 0.15, vol: Math.min(0.6, 0.1 + s / 90), f0: 500, f1: 150 });
        this.tone({ f0: 110, f1: 45, dur: 0.15, vol: Math.min(0.5, 0.1 + s / 100) });
        break;
      case 'fall': this.tone({ f0: 1300, f1: 180, dur: 0.9, vol: 0.18 }); break;
      case 'explosion':
        this.noise({ dur: 1.1, vol: 0.7, f0: 1400, f1: 90 });
        this.tone({ f0: 130, f1: 30, dur: 0.7, vol: 0.5 });
        break;
      case 'missile':
        this.noise({ dur: 0.55, vol: 0.35, type: 'bandpass', f0: 700, f1: 3200, q: 1.5 });
        this.tone({ type: 'sawtooth', f0: 260, f1: 900, dur: 0.45, vol: 0.08 });
        break;
      case 'gun':
        this.tone({ type: 'square', f0: 240, f1: 110, dur: 0.05, vol: 0.14 });
        this.noise({ dur: 0.05, vol: 0.18, type: 'highpass', f0: 2500 });
        break;
      case 'ping': this.tone({ type: 'square', f0: 1000, f1: 400, dur: 0.05, vol: 0.08 }); break;
      case 'drop':
        this.tone({ type: 'triangle', f0: 620, dur: 0.06, vol: 0.2 });
        this.tone({ type: 'triangle', f0: 310, dur: 0.08, vol: 0.2, delay: 0.07 });
        break;
      case 'splat': this.noise({ dur: 0.35, vol: 0.35, f0: 700, f1: 180 }); break;
      case 'squeal': this.noise({ dur: 0.6, vol: 0.22, type: 'bandpass', f0: 1800, f1: 1200, q: 4 }); break;
      case 'hammer':
        this.tone({ f0: 170, f1: 55, dur: 0.22, vol: 0.55 });
        this.tone({ type: 'triangle', f0: 1250, dur: 0.35, vol: 0.12, delay: 0.03 });
        break;
      case 'swing': this.noise({ dur: 0.2, vol: 0.2, type: 'bandpass', f0: 500, f1: 2000, q: 2 }); break;
      case 'pickup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ f0: f, dur: 0.1, vol: 0.18, delay: i * 0.055 }));
        break;
      case 'shield':
        this.tone({ f0: 400, f1: 1200, dur: 0.5, vol: 0.15 });
        this.tone({ f0: 600, f1: 1800, dur: 0.5, vol: 0.08 });
        break;
      case 'zap':
        this.noise({ dur: 0.4, vol: 0.3, type: 'bandpass', f0: 3000, f1: 900, q: 1.5 });
        this.tone({ type: 'sawtooth', f0: 90, f1: 60, dur: 0.4, vol: 0.12 });
        this.tone({ type: 'square', f0: 1400, f1: 300, dur: 0.25, vol: 0.06 });
        break;
      case 'block': this.tone({ type: 'triangle', f0: 1500, f1: 900, dur: 0.15, vol: 0.15 }); break;
      case 'boost':
        this.tone({ type: 'sawtooth', f0: 180, f1: 820, dur: 0.6, vol: 0.1 });
        this.noise({ dur: 0.6, vol: 0.22, type: 'bandpass', f0: 900, f1: 4000 });
        break;
      case 'repair': [784, 988, 1175].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.12, vol: 0.18, delay: i * 0.08 })); break;
      case 'empty': this.tone({ type: 'square', f0: 140, dur: 0.08, vol: 0.08 }); break;
      case 'lap': [659, 880].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: 0.12, vol: 0.1, delay: i * 0.1 })); break;
      case 'finish':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: 0.14, vol: 0.12, delay: i * 0.09 }));
        break;
    }
  }

  // ---------- continuous sounds ----------
  /** One engine per car. load 0..1 (throttle), vol 0..1 (e.g. less when far away). */
  engine(id, speed, load, vol) {
    if (!this.ready) return;
    let e = this.engines.get(id);
    if (!e) {
      const o1 = this.ctx.createOscillator(); o1.type = 'sawtooth';
      const o2 = this.ctx.createOscillator(); o2.type = 'square';
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
      const g = this.ctx.createGain(); g.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g).connect(this.master);
      o1.start(); o2.start();
      e = { o1, o2, g };
      this.engines.set(id, e);
    }
    const t = this.ctx.currentTime;
    const f = 48 + speed * 2.3 + load * 18;
    e.o1.frequency.setTargetAtTime(f, t, 0.06);
    e.o2.frequency.setTargetAtTime(f * 0.505, t, 0.06);
    e.g.gain.setTargetAtTime(vol * (0.3 + 0.7 * load) * 0.05, t, 0.08);
  }

  stopEngine(id) {
    const e = this.engines.get(id);
    if (!e) return;
    e.o1.stop(); e.o2.stop(); e.g.disconnect();
    this.engines.delete(id);
  }

  quietEngines() {
    if (!this.ready) return;
    for (const e of this.engines.values()) e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    this.skidGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  skid(level) {
    if (!this.ready) return;
    this.skidGain.gain.setTargetAtTime(Math.min(1, level) * 0.12, this.ctx.currentTime, 0.05);
  }
}
