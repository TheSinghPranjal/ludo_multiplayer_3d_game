// Every sound is made in code with Web Audio: no files, no licences, no loading.
export class Sound {
  constructor() { this.vol = { fx: 0.8, music: 0.5, amb: 0.6 }; this.on = false; }
  /** Browsers and WebViews only allow sound after a touch. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.muted) this.ctx.resume(); return; } const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; this.master = c.createDynamicsCompressor(); this.master.threshold.value = -14; this.master.ratio.value = 5; this.master.connect(c.destination); this.fx = g(this.vol.fx, this.master); this.music = g(this.vol.music * 0.42, this.master); this.amb = g(this.vol.amb * 0.5, this.master);
    // Lagoon reverb
    const n = c.sampleRate * 1.7, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } this.rev = c.createConvolver(); this.rev.buffer = ir; const w = g(0.24, this.master); this.rev.connect(w); this.send = g(1, this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, f, q, v) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = g(v, this.amb); s.connect(b); b.connect(a); s.start(0, Math.random() * 2); const l = c.createOscillator(), lg = g(v * 0.4, a.gain); l.frequency.value = 0.07 + Math.random() * 0.1; l.connect(lg); l.start(); }; bed('lowpass', 420, 0.5, 0.35); bed('bandpass', 1500, 0.6, 0.10); bed('highpass', 5200, 0.7, 0.012); this.step = 0; this.next = c.currentTime + 0.6; this.bird = c.currentTime + 3; this.on = true;
  }
  set(v) { Object.assign(this.vol, v); if (!this.ctx) return; const t = this.ctx.currentTime; this.fx.gain.setTargetAtTime(this.vol.fx, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music * 0.42, t, 0.2); this.amb.gain.setTargetAtTime(this.vol.amb * 0.5, t, 0.2); }
  hold(m) { this.muted = m; if (this.ctx) m ? this.ctx.suspend() : this.ctx.resume(); }
  env(v, a, d, to = this.fx, t = this.ctx.currentTime) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; }
  tone(f, v, d, { type = 'sine', a = 0.003, to, t = this.ctx.currentTime, slide, wet = 0.4 } = {}) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); const g = this.env(v, a, d, to, t); if (wet) { const s = this.ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(this.send); } o.connect(g); o.start(t); o.stop(t + a + d + 0.05); }
  hiss(f, v, d, { q = 1, type = 'bandpass', slide, t = this.ctx.currentTime } = {}) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (slide) b.frequency.exponentialRampToValueAtTime(slide, t + d); b.Q.value = q; s.connect(b); b.connect(this.env(v, 0.002, d, this.fx, t)); s.start(t, Math.random() * 2); s.stop(t + d + 0.1); }
  marimba(f, v, t, to = this.fx) { this.tone(f, v, 0.55, { t, to, wet: 0.5 }); this.tone(f * 3.93, v * 0.22, 0.12, { t, to }); this.tone(f * 0.5, v * 0.25, 0.35, { t, to, wet: 0 }); }
  play(name, x = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, P = [0, 2, 4, 7, 9, 12, 14, 16];
    switch (name) {
      case 'dice': this.tone(300 + Math.random() * 130, 0.35 * x, 0.07, { type: 'triangle', slide: 170 }); this.hiss(1900 + Math.random() * 900, 0.4 * x, 0.045, { q: 1.4 }); this.tone(150, 0.3 * x, 0.12, { slide: 100 }); break;
      case 'hop': this.marimba(392 * Math.pow(2, P[Math.min(7, x)] / 12), 0.22, t); this.hiss(1300, 0.10, 0.03, { q: 2 }); break;
      case 'land': this.tone(220 + x * 120, 0.16, 0.09, { type: 'triangle', slide: 120 }); this.hiss(2300, 0.09, 0.03); break;
      case 'hit': this.tone(160, 0.65, 0.3, { slide: 55 }); this.hiss(900, 0.45, 0.14, { slide: 260 }); this.marimba(262, 0.24, t + 0.02); break;
      case 'splash': this.hiss(1500, 0.5, 0.42, { q: 0.6, slide: 420 }); this.hiss(4200, 0.18, 0.3, { q: 0.8 }); for (let i = 0; i < 4; i++) this.tone(500 + Math.random() * 700, 0.07, 0.07, { t: t + 0.12 + i * 0.06, slide: 1200 }); break;
      case 'pop': this.tone(380, 0.25, 0.1, { slide: 800 }); break;
      case 'six': [0, 4, 7, 12].forEach((n, i) => this.marimba(523 * Math.pow(2, n / 12), 0.17, t + i * 0.055)); break;
      case 'finish': [0, 4, 7, 12, 16].forEach((n, i) => { this.marimba(440 * Math.pow(2, n / 12), 0.24, t + i * 0.075); }); this.tone(1760, 0.07, 1.3, { t: t + 0.35, wet: 1 }); break;
      case 'win': [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => { this.marimba(349 * Math.pow(2, n / 12), 0.27, t + i * 0.13); this.tone(174.6 * Math.pow(2, n / 12), 0.08, 0.5, { type: 'triangle', t: t + i * 0.13, wet: 0.8 }); }); break;
      case 'firework': this.hiss(700, 0.18, 0.5, { slide: 180, q: 0.5 }); this.hiss(5000, 0.05, 0.7, { t: t + 0.1 }); break;
      case 'tap': this.tone(660, 0.1, 0.05, { type: 'triangle' }); this.hiss(2600, 0.07, 0.02); break;
      case 'turn': this.marimba(587, 0.12, t); this.marimba(784, 0.12, t + 0.08); break;
      case 'no': this.tone(220, 0.14, 0.12, { type: 'triangle', slide: 160 }); break;
    }
  }
  /** Quiet generative marimba and flute in a pentatonic scale, plus birds. Called once per frame. */
  tick() {
    const c = this.ctx; if (!c || this.muted || c.state !== 'running') return; if (c.currentTime > this.next - 0.12 && this.vol.music > 0.01) {
      const S = [0, 2, 4, 7, 9], bar = (this.step / 16 | 0) % 4, root = [146.83, 123.47, 98, 110][bar], b = this.step % 16, t = this.next; const n = (d, o = 0) => 146.83 * Math.pow(2, (S[((d % 5) + 5) % 5] + 12 * (Math.floor(d / 5) + o)) / 12);
      if (b === 0) this.tone(root / 1, 0.26, 2.2, { type: 'triangle', to: this.music, t, a: 0.02 }); if (b % 4 === 2) this.marimba(root * 2, 0.10, t, this.music); if ([0, 3, 6, 10, 12, 14].includes(b) && Math.random() < 0.72) { this.mel = Math.max(3, Math.min(13, (this.mel ?? 7) + (Math.random() * 5 | 0) - 2)); this.marimba(n(this.mel), 0.15, t, this.music); } if (b === 8 && Math.random() < 0.5) { const f = n(9 + Math.random() * 3 | 0); this.tone(f, 0.07, 1.8, { to: this.music, t, a: 0.25, wet: 1 }); this.tone(f * 2.003, 0.015, 1.6, { to: this.music, t, a: 0.3, wet: 1 }); } this.step++; this.next = Math.max(this.next + 0.27, c.currentTime); }
    if (c.currentTime > this.bird) { this.bird = c.currentTime + 4 + Math.random() * 9; const f = 2200 + Math.random() * 1500, k = 2 + Math.random() * 4 | 0; for (let i = 0; i < k; i++) this.tone(f * (0.9 + Math.random() * 0.25), 0.028, 0.07 + Math.random() * 0.06, { to: this.amb, t: c.currentTime + i * 0.13, slide: f * (0.8 + Math.random() * 0.5), wet: 1.4 }); }
  }
}
