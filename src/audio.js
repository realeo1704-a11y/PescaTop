// Tutti i suoni sono sintetizzati: nessun file audio. Lo stesso codice suona dal vivo e nel video (OfflineAudioContext).
import { makeRng } from './core/noise.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor(ctx, seed = 11) {
    this.x = ctx; this.r = makeRng(seed); const x = ctx;
    this.master = x.createGain(); this.master.gain.value = 0.9; const comp = x.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2; this.master.connect(comp).connect(x.destination);
    this.sfx = this.bus(0.95); this.amb = this.bus(0.8); this.mus = this.bus(0.42);
    // riverbero: eco morbida fra le montagne
    const n = Math.floor(x.sampleRate * 2.8), ir = x.createBuffer(2, n, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (this.r() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 900 ? i / 900 : 1); }
    this.rev = x.createConvolver(); this.rev.buffer = ir; const rg = x.createGain(); rg.gain.value = 0.55; const lp = x.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; this.rev.connect(lp).connect(rg).connect(this.master);
    const L = x.sampleRate * 4; this.white = x.createBuffer(1, L, x.sampleRate); this.brown = x.createBuffer(1, L, x.sampleRate); { const w = this.white.getChannelData(0), b = this.brown.getChannelData(0); let v = 0; for (let i = 0; i < L; i++) { w[i] = this.r() * 2 - 1; v = (v + 0.02 * w[i]) / 1.02; b[i] = v * 3.4; } for (let i = 0; i < 2000; i++) b[i] = b[i] * i / 2000 + b[L - 2000 + i] * (1 - i / 2000); }
    this.uw = x.createBiquadFilter(); this.uw.type = 'lowpass'; this.uw.frequency.value = 20000; this.amb.disconnect(); this.amb.connect(this.uw).connect(this.master); this.deep = this.bus(0);
    this.next = { lap: 0, bird: 2.5, cricket: 0.4, bar: 1.0, loon: 11 }; this.bar = 0; this.lastDrag = 0;
  }
  bus(g) { const n = this.x.createGain(); n.gain.value = g; n.connect(this.master); return n; }
  pan(p, dest) { if (!p) return dest; const n = this.x.createStereoPanner(); n.pan.value = Math.max(-0.85, Math.min(0.85, p)); n.connect(dest); return n; }
  noise(t, { dur = 0.3, buf = this.white, type = 'bandpass', f0 = 1000, f1 = f0, q = 1, g = 0.3, a = 0.004, pan = 0, dest = this.sfx, wet = 0, curve = 3 }) {
    const x = this.x, s = x.createBufferSource(); s.buffer = buf; s.loop = true; const f = x.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const e = x.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.setTargetAtTime(0, t + a, dur / curve); s.connect(f).connect(e); e.connect(this.pan(pan, dest)); if (wet) { const w = x.createGain(); w.gain.value = wet; e.connect(w).connect(this.rev); } s.start(t, this.r() * 3); s.stop(t + a + dur * 2.2);
  }
  tone(t, { f0 = 440, f1 = f0, dur = 0.3, type = 'sine', g = 0.2, a = 0.004, pan = 0, dest = this.sfx, wet = 0, glide = dur, curve = 4 }) {
    const x = this.x, o = x.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + glide);
    const e = x.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.setTargetAtTime(0, t + a, dur / curve); o.connect(e); e.connect(this.pan(pan, dest)); if (wet) { const w = x.createGain(); w.gain.value = wet; e.connect(w).connect(this.rev); } o.start(t); o.stop(t + a + dur * 2.4); return o;
  }
  pluck(t, n, g = 0.2, pan = 0, dest = this.mus, dur = 1.5) { // kalimba
    const f = midi(n); this.tone(t, { f0: f, dur, g, pan, dest, wet: 0.5 }); this.tone(t, { f0: f * 2.0, dur: dur * 0.45, g: g * 0.22, pan, dest }); this.tone(t, { f0: f * 5.4, dur: 0.07, g: g * 0.22, pan, dest });
  }
  pad(t, notes, dur, g = 0.035) {
    const x = this.x, f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 760; const e = x.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + dur * 0.4); e.gain.linearRampToValueAtTime(0, t + dur * 1.25); f.connect(e); e.connect(this.mus); e.connect(this.rev);
    for (const n of notes) for (const d of [-5, 5]) { const o = x.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur * 1.3); }
  }

  startBeds(t0 = this.x.currentTime) { // fondi continui: vento e lago
    const x = this.x, bed = (buf, type, f, q, g, lfo, dep, dest = this.amb) => { const s = x.createBufferSource(); s.buffer = buf; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const e = x.createGain(); e.gain.value = g; const l = x.createOscillator(); l.frequency.value = lfo; const lg = x.createGain(); lg.gain.value = dep; l.connect(lg).connect(e.gain); s.connect(b).connect(e).connect(dest); s.start(t0); l.start(t0); };
    bed(this.brown, 'lowpass', 420, 0.3, 0.10, 0.11, 0.045); bed(this.white, 'bandpass', 620, 0.5, 0.010, 0.07, 0.006); bed(this.white, 'highpass', 5200, 0.3, 0.0022, 0.13, 0.0015);
    bed(this.brown, 'lowpass', 150, 0.8, 0.30, 0.17, 0.10, this.deep); bed(this.white, 'bandpass', 900, 2.5, 0.006, 0.31, 0.005, this.deep);
    this.t0 = t0; for (const k in this.next) this.next[k] += t0;
  }
  // 0 = fuori, 1 = sott'acqua: ambiente ovattato e rombo basso
  under(k, t = this.x.currentTime) { if (Math.abs(k - (this.uk || 0)) < 0.01) return; this.uk = k; this.uw.frequency.setTargetAtTime(20000 * Math.pow(0.016, k), t, 0.08); this.deep.gain.setTargetAtTime(k * 0.9, t, 0.12); }
  // Programma ambiente e musica fino all'istante indicato
  schedule(until) {
    const r = this.r, N = this.next;
    while (N.lap < until) { const p = r() * 1.4 - 0.7; this.noise(N.lap, { dur: 0.35 + r() * 0.4, f0: 420 + r() * 500, f1: 260, q: 1.6, g: 0.035 + r() * 0.045, a: 0.08, pan: p, dest: this.amb }); if (r() < 0.6) this.tone(N.lap + 0.1, { f0: 380 + r() * 260, f1: 700 + r() * 300, dur: 0.05, g: 0.02, pan: p, dest: this.amb }); N.lap += 0.7 + r() * 1.9; }
    while (N.cricket < until) { const p = r() < 0.5 ? -0.6 : 0.6, f = 4100 + r() * 260; for (let i = 0; i < 4; i++) this.tone(N.cricket + i * 0.052, { f0: f, dur: 0.03, g: 0.0065, pan: p, dest: this.amb, type: 'triangle' }); N.cricket += 0.8 + r() * 1.5; }
    while (N.bird < until) { const p = r() * 1.6 - 0.8, k = 2 + Math.floor(r() * 4), b = 2300 + r() * 1500; for (let i = 0; i < k; i++) this.tone(N.bird + i * 0.13, { f0: b * (1 + r() * 0.2), f1: b * (0.8 + r() * 0.5), dur: 0.07, g: 0.014, a: 0.012, pan: p, dest: this.amb, wet: 0.9 }); N.bird += 3.5 + r() * 7; }
    while (N.loon < until) { const t = N.loon, p = r() - 0.5; const o = this.tone(t, { f0: 560, f1: 760, dur: 0.9, glide: 0.35, g: 0.022, a: 0.12, pan: p, dest: this.amb, wet: 2.2, curve: 3 }); o.frequency.setTargetAtTime(600, t + 0.55, 0.16); N.loon += 19 + r() * 22; }
    const CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 52, 57, 64]], PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81], BAR = 5.2;
    while (N.bar < until) { const c = CH[this.bar % 4], t = N.bar; this.pad(t, c, BAR); this.pluck(t, c[0] + 12, 0.10, -0.15, this.mus, 2.2);
      let i = Math.floor(2 + r() * 5); for (let k = 0; k < 8; k++) if (r() < (k % 2 ? 0.34 : 0.62)) { i = Math.max(0, Math.min(8, i + Math.floor(r() * 5) - 2)); this.pluck(t + k * BAR / 8 + r() * 0.02, PENTA[i], 0.055 + r() * 0.055, r() * 0.8 - 0.4); } this.bar++; N.bar += BAR; }
  }
  // Suona un evento di gioco all'istante t
  play(name, d = {}, t = this.x.currentTime) {
    const p = d.pan || 0, r = this.r, S = Math.min(1.4, d.size ?? 0.5), far = d.far ?? 0.7;
    switch (name) {
      case 'bail': this.noise(t, { dur: 0.03, f0: 3200, q: 3, g: 0.12 }); this.tone(t, { f0: 1500, dur: 0.03, g: 0.05, type: 'square' }); break;
      case 'cast': if (d.fly) break; this.noise(t, { dur: 0.34, f0: 500, f1: 2600, q: 1.3, g: 0.34, a: 0.05 }); this.noise(t + 0.08, { dur: 1.1, f0: 5200, f1: 2400, q: 5, g: 0.045, a: 0.1, curve: 2 }); break;
      case 'swish': this.noise(t, { dur: d.fwd ? 0.26 : 0.30, f0: d.fwd ? 700 : 520, f1: d.fwd ? 2900 : 2100, q: 1.6, g: d.good ? 0.20 : 0.10, a: 0.05, pan: d.fwd ? 0.05 : 0.25 }); this.noise(t + 0.12, { dur: 0.55, f0: 4200, f1: 1800, q: 4, g: 0.022, a: 0.12, curve: 2 }); break;
      case 'strip': this.noise(t, { dur: 0.16, f0: 1500, f1: 2600, q: 2.2, g: 0.06, a: 0.03, pan: -0.2 }); break;
      case 'lift': this.noise(t, { dur: 0.35, f0: 1200, f1: 3000, q: 0.8, g: 0.12, a: 0.05, pan: p, wet: 0.2 }); break;
      case 'plop': this.tone(t, { f0: 760, f1: 170, dur: 0.13, g: 0.26 * far, pan: p, wet: 0.35 }); this.noise(t, { dur: 0.2, f0: 1700, f1: 500, q: 0.8, g: 0.16 * far, pan: p, wet: 0.3 }); this.tone(t + 0.09, { f0: 420, f1: 900, dur: 0.07, g: 0.07 * far, pan: p }); break;
      case 'pop': this.tone(t, { f0: 170, f1: 620, dur: 0.09, g: 0.30, pan: p, wet: 0.3 }); this.noise(t + 0.02, { dur: 0.16, f0: 1500, f1: 600, q: 0.7, g: 0.16, pan: p, wet: 0.3 }); break;
      case 'nibble': this.tone(t, { f0: 520, f1: 880, dur: 0.06, g: 0.12, pan: p }); this.pluck(t, 81, 0.07, p, this.sfx, 0.4); break;
      case 'bite': this.tone(t, { f0: 420, f1: 110, dur: 0.24, g: 0.32, pan: p, wet: 0.3 }); this.noise(t, { dur: 0.25, f0: 900, f1: 300, g: 0.2, pan: p }); [74, 81, 86].forEach((n, i) => this.pluck(t + i * 0.07, n, 0.17, 0, this.sfx, 0.7)); break;
      case 'strike': this.noise(t, { dur: 0.2, f0: 700, f1: 3400, q: 1.2, g: 0.32, a: 0.02 }); this.tone(t, { f0: 160, f1: 60, dur: 0.22, g: 0.4 }); [62, 69, 74, 78].forEach((n, i) => this.pluck(t + 0.05 + i * 0.05, n, 0.16, 0, this.sfx, 0.9)); break;
      case 'click': this.noise(t, { dur: 0.012, f0: 3600 + (d.load || 0) * 900, q: 4, g: 0.10, a: 0.001 }); this.tone(t, { f0: 1150 + (d.load || 0) * 500, dur: 0.012, g: 0.035, type: 'triangle', a: 0.001 }); break;
      case 'drag': this.noise(t, { dur: 0.012, f0: 5200, q: 5, g: 0.11, a: 0.001 }); this.tone(t, { f0: 2300, dur: 0.012, g: 0.03, type: 'square', a: 0.001 }); break;
      case 'run': this.noise(t, { dur: 0.5, f0: 380, f1: 900, q: 1, g: 0.16, a: 0.08, pan: p, wet: 0.2 }); break;
      case 'splash': this.noise(t, { dur: 0.28 + S * 0.5, f0: 2600, f1: 480, q: 0.5, g: 0.16 + S * 0.24, a: 0.008, pan: p, wet: 0.35 }); this.tone(t, { f0: 210, f1: 70, dur: 0.18 + S * 0.1, g: 0.10 + S * 0.2, pan: p }); for (let i = 0; i < 3 + S * 9; i++) this.tone(t + 0.1 + r() * (0.3 + S * 0.55), { f0: 700 + r() * 1300, f1: 1300 + r() * 1100, dur: 0.035, g: 0.02 + r() * 0.03, pan: p + r() * 0.3 - 0.15 }); break;
      case 'rise': this.noise(t, { dur: 0.14 + S * 0.35, f0: 1900, f1: 600, q: 0.6, g: (0.05 + S * 0.16) * far, a: 0.012, pan: p, wet: 0.5 }); this.tone(t, { f0: 520, f1: 210, dur: 0.12, g: (0.03 + S * 0.08) * far, pan: p, wet: 0.4 }); break;
      case 'snap': this.noise(t, { dur: 0.06, f0: 4200, q: 0.8, g: 0.5, a: 0.001, wet: 0.6 }); this.tone(t, { f0: 1900, f1: 300, dur: 0.35, g: 0.2, type: 'triangle', wet: 0.5 }); [66, 62, 57].forEach((n, i) => this.pluck(t + 0.25 + i * 0.16, n, 0.13, 0, this.sfx)); break;
      case 'unhook': case 'missed': case 'early': [69, 66, 62].forEach((n, i) => this.pluck(t + i * 0.13, n, 0.12, 0, this.sfx, 0.8)); break;
      case 'landed': [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => this.pluck(t + 0.15 + i * 0.085, n, 0.17, -0.3 + i * 0.1, this.sfx, 1.4)); [50, 57, 62].forEach((n) => this.pluck(t + 0.8, n, 0.15, 0, this.sfx, 2.6)); break;
      case 'record': [74, 78, 81, 86, 90].forEach((n, i) => { this.pluck(t + i * 0.1, n, 0.14, 0.2, this.sfx, 1.6); }); this.noise(t + 0.35, { dur: 1.2, f0: 7800, q: 2, g: 0.03, a: 0.2, wet: 0.7 }); break;
      case 'hover': this.tone(t, { f0: 1300, dur: 0.025, g: 0.035 }); break;
      case 'tap': this.tone(t, { f0: 760, f1: 1180, dur: 0.05, g: 0.13 }); this.noise(t, { dur: 0.015, f0: 3000, q: 2, g: 0.06 }); break;
      case 'step': this.noise(t, { dur: 0.3, f0: 420, f1: 1500, q: 0.8, g: 0.12, a: 0.08 }); break;
      case 'arrive': case 'sky': [62, 69, 74].forEach((n, i) => this.pluck(t + i * 0.12, n, 0.13, 0, this.sfx, 1.8)); break;
      case 'mission': [69, 74, 78, 81, 86, 90].forEach((n, i) => this.pluck(t + i * 0.09, n, 0.16, 0.2 - i * 0.08, this.sfx, 1.8)); break;
      case 'grab': this.noise(t, { dur: 0.09, f0: 900, f1: 500, q: 1, g: 0.2 }); break;
      case 'flop': this.noise(t, { dur: 0.09, f0: 600, f1: 260, q: 1, g: 0.4, a: 0.002 }); this.tone(t, { f0: 150, f1: 80, dur: 0.1, g: 0.3 }); break;
      case 'kept': this.play('splash', { size: 0.35 }, t); this.tone(t, { f0: 240, f1: 120, dur: 0.16, g: 0.3 }); [81, 86, 90].forEach((n, i) => this.pluck(t + 0.22 + i * 0.09, n, 0.14, -0.2, this.sfx, 0.9)); break;
      case 'released': [66, 69, 74].forEach((n, i) => this.pluck(t + 0.3 + i * 0.12, n, 0.12, 0, this.sfx, 1.2)); break;
      default:
    }
  }
}
