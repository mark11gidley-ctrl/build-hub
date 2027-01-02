// All sound is made on the spot from noise and low tones.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.rate = 1; this.last = 0; }
  start() { if (this.ctx) { this.ctx.resume(); return; } try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.out = c.createGain(); const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination); this.out.gain.value = this.on ? .8 : 0;
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .03 * w) / 1.03; d[i] = w * .35 + b * 4; }
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 130; this.rum = c.createGain(); this.rum.gain.value = 0; s.connect(f).connect(this.rum).connect(this.out); s.start(); } catch { this.ctx = null; } }
  set(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .03); }
  burst(type, freq, q, vol, len, drop) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = Math.max(.35, this.rate) * (.8 + Math.random() * .4); const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (drop) f.frequency.exponentialRampToValueAtTime(drop, t + len); f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  effect(e) { if (!this.ctx || !this.on) return; const now = this.ctx.currentTime;
    if (e.k === 'bang') { this.burst('lowpass', 2600, .5, 1.1, .7, 90); const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(110, now); o.frequency.exponentialRampToValueAtTime(28, now + .5); g.gain.setValueAtTime(.9, now); g.gain.exponentialRampToValueAtTime(.001, now + .6); o.connect(g).connect(this.out); o.start(); o.stop(now + .6); return; }
    if (now - this.last < .035) return; this.last = now;
    if (e.k === 'glass') this.burst('highpass', 3800, 1, .35, .5); else if (e.k === 'snap') this.burst('bandpass', 1500, 2, .12, .12); else if (e.k === 'thud') this.burst('lowpass', 420, .6, Math.min(.8, e.m * e.v / 1.2e5), .5, 60); else this.burst('bandpass', 700, .8, .22, .3, 200); }
  rumble(v) { if (this.ctx) this.rum.gain.setTargetAtTime(Math.min(1.1, v), this.ctx.currentTime, .12); }
}
