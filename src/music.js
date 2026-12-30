// Background music, generated live with Web Audio (no music files).
// Each track ("race field") names a theme; the lobby has its own calmer theme.
// Notes are MIDI numbers (60 = middle C).

const C = [48, 55, 60, 64], Am = [45, 52, 57, 60], F = [41, 48, 53, 57], G = [43, 50, 55, 59];
const Dm = [50, 57, 62, 65], Em = [52, 59, 64, 67], D = [50, 57, 62, 66];
// Jazzy sevenths for the desk
const Dm7 = [50, 57, 60, 65], G7 = [43, 50, 53, 59], Cmaj7 = [48, 55, 59, 64], Am7 = [45, 52, 55, 60], Fmaj7 = [41, 48, 52, 57];

export const THEMES = {
  // Lobby / results: relaxed, no snare
  lobby: {
    bpm: 92, chords: [C, Am, F, G], scale: [0, 2, 4, 7, 9], key: 72,
    drums: 'soft', bass: 'pulse', lead: { wave: 'triangle', density: 0.22, seed: 3 }, pad: 0.05,
  },
  // Breakfast Table track: bouncy kitchen funk
  breakfast: {
    bpm: 116, chords: [C, Am, Dm, G, C, Em, F, G], scale: [0, 2, 4, 7, 9], key: 72,
    drums: 'funk', bass: 'funk', lead: { wave: 'square', density: 0.38, seed: 11 }, pad: 0.025,
  },
  // Study Desk track: laid-back lo-fi beat with jazzy chords
  desk: {
    bpm: 90, chords: [Dm7, G7, Cmaj7, Am7, Dm7, G7, Fmaj7, Cmaj7], scale: [0, 3, 5, 7, 10], key: 69,
    drums: 'lofi', bass: 'walk', lead: { wave: 'triangle', density: 0.3, seed: 23 }, pad: 0.05,
  },
  // Workshop Bench track: driving garage rock
  workshop: {
    bpm: 134, chords: [Em, C, G, D, Em, C, D, D], scale: [0, 3, 5, 7, 10], key: 64,
    drums: 'rock', bass: 'drive', lead: { wave: 'sawtooth', density: 0.34, seed: 41 }, pad: 0.02,
  },
  // Bathroom Counter: bubbly and playful
  bathroom: {
    bpm: 108, chords: [F, G, Em, Am, F, G, C, C], scale: [0, 2, 4, 7, 9], key: 76,
    drums: 'funk', bass: 'pulse', lead: { wave: 'sine', density: 0.42, seed: 57 }, pad: 0.04,
  },
  // Pool Table: smooth lounge
  pool: {
    bpm: 94, chords: [Am7, Dm7, G7, Cmaj7, Fmaj7, Dm7, Em, Am7], scale: [0, 3, 5, 7, 10], key: 69,
    drums: 'lofi', bass: 'walk', lead: { wave: 'triangle', density: 0.26, seed: 63 }, pad: 0.055,
  },
  // Picnic Blanket: sunny and bright
  picnic: {
    bpm: 118, chords: [C, G, Am, F, C, G, F, G], scale: [0, 2, 4, 7, 9], key: 72,
    drums: 'funk', bass: 'funk', lead: { wave: 'triangle', density: 0.36, seed: 71 }, pad: 0.03,
  },
  // Kids' Bedroom: toy-box xylophone
  bedroom: {
    bpm: 124, chords: [C, F, G, C, Am, F, G, G], scale: [0, 2, 4, 7, 9, 12], key: 79,
    drums: 'soft', bass: 'pulse', lead: { wave: 'sine', density: 0.5, seed: 83 }, pad: 0.03,
  },
  // Science Lab: quirky synth
  lab: {
    bpm: 126, chords: [Am, Em, F, G, Am, Em, Dm, Em], scale: [0, 3, 5, 7, 10], key: 69,
    drums: 'battle', bass: 'battle', lead: { wave: 'square', density: 0.4, seed: 97 }, pad: 0.025,
  },
  // Garden: light folk
  garden: {
    bpm: 102, chords: [G, D, Em, C, G, D, C, D], scale: [0, 2, 4, 7, 9], key: 67,
    drums: 'soft', bass: 'walk', lead: { wave: 'triangle', density: 0.34, seed: 101 }, pad: 0.04,
  },
};

const DRUMS = {
  soft: { kick: [0, 10], snare: [], hat: [4, 12], hatVol: 0.04 },
  funk: { kick: [0, 3, 8, 10], snare: [4, 12], ghost: [7, 15], hat: [0, 2, 4, 6, 8, 10, 12, 14], hatVol: 0.06 },
  battle: { kick: [0, 4, 8, 12], snare: [4, 12], ghost: [14], hat: [...Array(16).keys()], hatVol: 0.05 },
  lofi: { kick: [0, 7, 10], snare: [4, 12], ghost: [15], hat: [0, 2, 4, 6, 8, 10, 12, 14], hatVol: 0.035 },
  rock: { kick: [0, 6, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], hatVol: 0.07 },
};
const BASS = {
  pulse: [[0, 0], [8, 0]],
  funk: [[0, 0], [3, 12], [6, 0], [8, 0], [10, 7], [11, 12], [14, 0]],
  battle: [[0, 0], [2, 0], [4, 12], [6, 0], [8, 0], [10, 7], [12, 12], [14, 0]],
  walk: [[0, 0], [4, 7], [8, 12], [12, 7]],
  drive: [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [12, 0], [14, 0]],
};

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.enabled = true;          // music always starts on (N turns it off for this session)
    sound.onVolume = (kind) => { if (kind === 'music') this.applyGain(); };
    this.theme = null;
    this.name = '';
    this.intense = false;
    this.step = 0;
    this.nextTime = 0;
    this.out = null;
    setInterval(() => this.tick(), 25);
  }

  /** Switch theme. intense = faster tempo and harder drums (Battle mode). */
  play(name, intense = false) {
    if (this.name === name && this.intense === intense) return;
    this.name = name;
    this.theme = THEMES[name] || THEMES.lobby;
    this.intense = intense;
    this.step = 0;
    this.nextTime = 0;
    this.makeMotif();
  }

  toggle() {
    this.enabled = !this.enabled;
    this.applyGain();
    return this.enabled;
  }

  gain() { return this.enabled ? (this.sound.vol.music / 10) * 0.8 : 0; }

  applyGain() {
    if (this.out) this.out.gain.setTargetAtTime(this.gain(), this.sound.ctx.currentTime, 0.1);
  }

  makeMotif() {
    const { lead, scale } = this.theme;
    const rnd = seeded(lead.seed);
    // A 2-bar riff of 16th notes; -1 = rest. Repeats, so it sounds like a tune.
    this.motif = Array.from({ length: 32 }, (_, i) => {
      const strong = i % 4 === 0;
      if (rnd() > lead.density + (strong ? 0.25 : 0)) return -1;
      return scale[Math.floor(rnd() * scale.length)] + (rnd() < 0.2 ? 12 : 0);
    });
  }

  tick() {
    const s = this.sound;
    if (!s.ready || !this.theme) return;
    const ctx = s.ctx;
    if (!this.out) {
      this.out = ctx.createGain();
      this.out.gain.value = this.gain();
      this.out.connect(s.main);
    }
    if (!this.enabled) return;
    const bpm = this.theme.bpm * (this.intense ? 1.12 : 1);
    const sixteenth = 60 / bpm / 4;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.15) {
      this.schedule(this.step, this.nextTime, sixteenth);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  schedule(step, t, len) {
    const th = this.theme;
    const s16 = step % 16;
    const bar = Math.floor(step / 16);
    const chord = th.chords[bar % th.chords.length];
    const drums = DRUMS[this.intense ? 'battle' : th.drums];
    const bass = BASS[this.intense ? 'battle' : th.bass];

    if (drums.kick.includes(s16)) this.kick(t);
    if (drums.snare.includes(s16)) this.snare(t, 0.22);
    if (drums.ghost?.includes(s16)) this.snare(t, 0.06);
    if (drums.hat.includes(s16)) this.hat(t, s16 % 4 === 2 ? drums.hatVol * 1.6 : drums.hatVol);

    for (const [at, interval] of bass) {
      if (at === s16) this.bass(t, chord[0] - 12 + interval, len * 1.7);
    }
    if (s16 === 0 && th.pad) for (const n of chord.slice(1)) this.pad(t, n, len * 16, th.pad);

    // Lead riff: comes in after the first 2 bars, rests every 4th pair of bars for breathing room.
    if (bar >= 2 && bar % 8 < 6) {
      const n = this.motif[step % 32];
      if (n >= 0) this.lead(t, th.key + n, len * 1.6);
    }
  }

  // ---------- instruments ----------
  env(g, t, vol, attack, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  osc(type, freq, t, dur, vol, attack = 0.005, filter = null) {
    const ctx = this.sound.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    this.env(g, t, vol, attack, dur);
    let node = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      node = node.connect(f);
    }
    node.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  kick(t) {
    const o = this.osc('sine', 150, t, 0.16, 0.55);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  }

  snare(t, vol) {
    const ctx = this.sound.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.sound.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1400;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.002, 0.13);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.2);
    this.osc('triangle', 185, t, 0.08, vol * 0.5);
  }

  hat(t, vol) {
    const ctx = this.sound.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.sound.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7500;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.001, 0.035);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);
  }

  bass(t, note, dur) { this.osc('sawtooth', midi(note), t, dur, 0.2, 0.005, 420); }
  pad(t, note, dur, vol) { this.osc('triangle', midi(note), t, dur, vol, 0.25); }
  lead(t, note, dur) { this.osc(this.theme.lead.wave, midi(note), t, dur, 0.06, 0.005, 2600); }
}
