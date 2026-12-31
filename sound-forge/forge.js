'use strict';
// Sound forge: every one-shot and loop, worked out from physics and noise. No recordings anywhere.
// Works in a page, in a worker and in Node:  Forge.make('crumple', {speed: 90}, take) -> {data: Float32Array, sr, loop}
// The same recipe and take number always give the same sound. A new take number gives a natural variation.
(function (root, build) {
  const F = build();
  if (typeof module === 'object' && module.exports) module.exports = F; else root.Forge = F;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const TAU = Math.PI * 2, { sin, cos, exp, pow, sqrt, abs, min, max, tanh, floor, ceil, log } = Math;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mixv = (a, b, t) => a + (b - a) * t;

  function rng(seed) {
    let a = Math.imul(seed + 1, 0x9E3779B1) | 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // ---------- the workbench: small building blocks that every recipe shares ----------
  class Bench {
    constructor(sr, seed) { this.sr = sr; this.R = rng(seed); }
    u(a, b) { return a + (b - a) * this.R(); }
    lg(a, b) { return a * pow(b / a, this.R()); }
    // sizes of cracks and creases follow a power law: many tiny ones, a few huge ones
    pw(alpha = 1.4, top = 18) { return min(top, pow(1 - this.R(), -1 / alpha)) / top; }
    buf(s) { return new Float32Array(max(64, ceil(s * this.sr))); }
    noise(s) { const b = this.buf(s), R = this.R; for (let i = 0; i < b.length; i++) b[i] = R() * 2 - 1; return b; }
    env(x, f) { const S = 16, sr = this.sr; let a = f(0); for (let i = 0; i < x.length; i += S) { const b = f((i + S) / sr), n = min(S, x.length - i); for (let j = 0; j < n; j++) x[i + j] *= a + (b - a) * j / S; a = b; } return x; }
    peak(x) { let m = 1e-9; for (let i = 0; i < x.length; i++) { const v = abs(x[i]); if (v > m) m = v; } return m; }
    // lay x into out at time t, with its loudest point at g
    mix(out, x, g = 1, t = 0) { const k = g / this.peak(x), o = floor(t * this.sr), n = min(x.length, out.length - o); for (let i = 0; i < n; i++) out[o + i] += x[i] * k; return out; }
    // state-variable filter, stable while it moves. f is Hz or a function of time
    filt(x, f, q = .7, mode = 'bp') {
      const sr = this.sr, fn = typeof f === 'function'; let g, a1, a2, a3, ic1 = 0, ic2 = 0; const k = 1 / q;
      const set = h => { g = Math.tan(Math.PI * clamp(h, 10, sr * .45) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
      set(fn ? f(0) : f);
      for (let i = 0; i < x.length; i++) {
        if (fn && !(i & 31)) set(f(i / sr));
        const v0 = x[i], v3 = v0 - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        x[i] = mode === 'bp' ? v1 * k : mode === 'lp' ? v2 : v0 - k * v1 - v2;
      }
      return x;
    }
    nz(s, f, q, mode) { return this.filt(this.noise(s), f, q, mode); }
    // a thing that rings: every mode is a tuned resonator shaken by the same force. bend(t) moves all of them together
    modal(ex, modes, bend) {
      const n = ex.length, sr = this.sr, out = new Float32Array(n);
      for (const m of modes) {
        if (m.f > sr * .45 || m.f < 8) continue;
        const r = exp(-1 / (m.d * sr)), r2 = r * r; let w = TAU * m.f / sr, c = 2 * r * cos(w), b = m.a * sin(w), y1 = 0, y2 = 0;
        for (let i = 0; i < n; i++) {
          if (bend && !(i & 63)) { w = TAU * min(m.f * bend(i / sr, m), sr * .45) / sr; c = 2 * r * cos(w); b = m.a * sin(w); }
          const y = b * ex[i] + c * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y;
        }
      }
      return out;
    }
    // one contact: a half-sine push lasting w seconds. Hard things touch for less time, so they sound brighter
    click(out, t, a, w) { const o = floor(t * this.sr), n = max(2, floor(w * this.sr)); for (let i = 0; i < n && o + i < out.length; i++) if (o + i >= 0) out[o + i] += a * sin(Math.PI * (i + .5) / n); }
    ping(out, t, f, a, d, ph = 0) { const sr = this.sr; if (f > sr * .45) return; const o = floor(t * sr), r = exp(-1 / (d * sr)), c = 2 * r * cos(TAU * f / sr), n = min(out.length - o, floor(d * 7.5 * sr)); let y1 = sin(ph - TAU * f / sr) / r, y2 = sin(ph - 2 * TAU * f / sr) / (r * r); for (let i = 0; i < n; i++) { const y = c * y1 - r * r * y2; y2 = y1; y1 = y; out[o + i] += y * a * min(1, i / 12); } }
    burst(out, t, a, d, f, q = .7, at = .0004, mode = 'bp') { const sr = this.sr, o = floor(t * sr), x = this.noise(d * 6 + at); this.filt(x, f, q, mode); for (let i = 0; i < x.length && o + i < out.length; i++) { const T = i / sr; out[o + i] += x[i] * a * (T < at ? T / at : exp(-(T - at) / d)); } }
    sweep(out, t, a, f0, f1, tf, d, at = .002, wave = sin) { const sr = this.sr, o = floor(t * sr), n = min(out.length - o, floor((d * 7 + at) * sr)); let p = 0; for (let i = 0; i < n; i++) { const T = i / sr; p += TAU * (f1 + (f0 - f1) * exp(-T / tf)) / sr; out[o + i] += wave(p) * a * (T < at ? T / at : exp(-(T - at) / d)); } }
    // random moments at a changing rate (events per second)
    events(t0, t1, rate, f) { let t = t0; const lim = 40000; let k = 0; while (t < t1 && k++ < lim) { const r = max(.5, rate(t)); t += -log(1 - this.R() * .9999) / r; if (t < t1 && rate(t) > this.R() * r) f(t); } }
    // slow wandering value around 0, about -1 to 1
    wander(hz) { const R = this.R, v = []; return t => { const x = max(0, t * hz), k = floor(x); while (v.length < k + 2) v.push(R() * 2 - 1); const p = x - k; return v[k] + (v[k + 1] - v[k]) * p * p * (3 - 2 * p); }; }
    // an air bubble: Minnaert's pitch, 3.26 / radius, rising as it nears the surface (van den Doel's model)
    bubble(out, t, r, a, rise = .1, damp = 1.4) { const sr = this.sr, f0 = 3.26 / r; if (f0 > sr * .42) return; const d = (.13 / r + .0072 * pow(r, -1.5)) * damp, s = d * rise * (this.R() < .35 ? 1 : .12), o = floor(t * sr), n = min(out.length - o, floor(6.5 / d * sr)); let p = 0; for (let i = 0; i < n; i++) { const T = i / sr; p += TAU * min(f0 * (1 + s * T), f0 * 1.9) / sr; out[o + i] += sin(p) * exp(-d * T) * a * min(1, i / 20); } }
    // pressure wave of a blast (Friedlander): a jump, a fall through zero, a long shallow suck
    blast(out, t, T, a, b = 1) { const sr = this.sr, o = floor(t * sr), up = max(2, floor(min(.00025, T * .05) * sr)), n = floor(T * 9 * sr); for (let i = 0; i < n + up && o + i < out.length; i++) { const u = (i - up) / sr / T; out[o + i] += a * (i < up ? i / up : (1 - u) * exp(-b * u)); } }
    shape(x, k) { if (k <= 0) return x; const p = this.peak(x), g = (1 + k * 7) / p, h = 1 / tanh(1 + k * 7); for (let i = 0; i < x.length; i++) x[i] = tanh(x[i] * g) * h; return x; }
    // sheet of steel, wood or stone: n modes spread from f0 to f1, the high ones dying first
    plate(n, f0, f1, d, { tilt = .5, damp = .6, ref = 300 } = {}) { const L = []; for (let i = 0; i < n; i++) { const f = f0 * pow(f1 / f0, (i + this.R()) / n); L.push({ f, a: pow(f / f0, -tilt) * this.u(.35, 1) * (this.R() < .5 ? -1 : 1), d: clamp(d * pow(ref / f, damp) * this.u(.6, 1.4), .0008, 4) }); } return L; }
    // echoes: eight loops of air feeding each other
    verb(x, { size = 1, t60 = 1, damp = 5000, wet = .2, pre = 0, early = [] }) {
      const sr = this.sr, n = x.length, out = new Float32Array(n), D = [1103, 1327, 1559, 1801, 2039, 2297, 2543, 2801].map(d => max(40, floor(d * size * sr / 44100))), L = D.map(d => new Float32Array(d)), ix = D.map(() => 0), z = new Float32Array(8), g = D.map(d => pow(10, -3 * d / sr / t60)), al = 1 - exp(-TAU * damp / sr), y = new Float32Array(8), po = floor(pre * sr);
      for (let i = 0; i < n; i++) {
        const xi = i >= po ? x[i - po] : 0; let s = 0;
        for (let k = 0; k < 8; k++) { y[k] = L[k][ix[k]]; s += y[k]; } s *= .25;
        for (let k = 0; k < 8; k++) { z[k] += ((y[k] - s) * g[k] + xi * (k & 1 ? -.35 : .35) - z[k]) * al; L[k][ix[k]] = z[k]; if (++ix[k] >= D[k]) ix[k] = 0; }
        out[i] = (y[0] - y[3] + y[4] - y[7]) * .7;
      }
      const res = new Float32Array(n); for (let i = 0; i < n; i++) res[i] = x[i] + out[i] * wet;
      for (const [t, a] of early) { const o = floor(t * sr); for (let i = o; i < n; i++) res[i] += x[i - o] * a; }
      return res;
    }
  }

  // ---------- where the sound happens ----------
  const PLACES = {
    dry: { name: 'Nowhere (dry)', tail: 0 },
    street: { name: 'Street', tail: .9, v: { size: 1.5, t60: .9, damp: 3200, wet: .22, early: [[.031, .16], [.067, .12], [.112, .07]] } },
    hall: { name: 'Arena hall', tail: 1.8, v: { size: 1.3, t60: 1.9, damp: 4200, wet: .42, pre: .012, early: [[.017, .15], [.029, .12]] } },
    hull: { name: 'Inside a steel hull', tail: 2.2, v: { size: .62, t60: 2.3, damp: 2600, wet: .5, early: [[.006, .25], [.011, .2], [.019, .14]] } },
    open: { name: 'Open water or valley', tail: 2.4, v: { size: 2.6, t60: 2.6, damp: 900, wet: .3, pre: .16, early: [[.31, .06]] } },
    under: { name: 'Under water', tail: 1.2, v: { size: 1.1, t60: 1.4, damp: 700, wet: .4 }, lp: 620 },
  };
  const PLACE_KEYS = Object.keys(PLACES);

  // ---------- parts that several recipes are made of ----------
  // metal folding up: three folds one after another, each bringing its own plates, every crease a small knock
  function crush(b, out, o) {
    const { t0 = 0, T = .11, tail = .4, dens = 900, settle = 45, f0 = 110, f1 = 5200, n = 26, ring = .07, tilt = .45, low = 62, lowA = 1, grind = .5, amp = 1, hard = .5, lowD = .07 } = o, L = T + tail * 3.2;
    const pulse = t => t < T ? min(1, t / .004) * pow(cos(Math.PI / 2 * t / T), 1.3) : 0, rest = t => exp(-t / tail);
    const ex = [0, 1, 2].map(() => b.buf(L)), all = b.buf(L);
    b.events(0, L * .92, t => dens * (t < T ? .35 + .65 * pulse(t) : 0) + settle * rest(t), t => {
      const u = t / T, g = u < .35 ? 0 : u < 1 ? (b.R() < .75 ? 1 : 0) : (b.R() < .7 ? 2 : 1), a = b.pw(1.3, 16) * (pulse(t) + .16 * rest(t)), w = mixv(.0009, .00022, hard) * (1 + a * 1.5) * b.u(.6, 1.5);
      b.click(ex[g], t, a * (b.R() < .5 ? -1 : 1), w); b.click(all, t, a, w * 4);
    });
    b.click(ex[0], 0, 1.1, .0011);
    const m = b.buf(L); ex.forEach((e, i) => { const x = b.modal(e, b.plate(n, f0 * [1, 1.25, .85][i], f1, ring, { tilt })); for (let k = 0; k < m.length; k++) m[k] += x[k]; });
    // the whole body thumping under the push
    const push = b.buf(L); for (let i = 0; i < push.length; i++) { const t = i / b.sr; push[i] = pulse(t) * (1 + .6 * sin(TAU * 31 * t + 1)); }
    const bw = b.modal(push, [1, 1.58, 2.31, 3.2].map((r, i) => ({ f: low * r * b.u(.94, 1.06), a: 1 / (1 + i * .55), d: lowD / (1 + i * .3) })));
    // torn edges grinding past each other
    const gr = b.nz(L, t => mixv(2600, 900, min(1, t / T / 2)), .55), wob = b.wander(95), w2 = b.wander(23); b.env(gr, t => (pulse(t) + .10 * rest(t)) * pow(abs(wob(t)), 1.4) * (.6 + .4 * w2(t)));
    b.mix(out, m, amp, t0); b.mix(out, bw, amp * lowA, t0); b.mix(out, gr, amp * grind, t0);
  }
  // panes letting go: a crack, then hundreds of small pieces that each ring for a few thousandths of a second, then land
  function glass(b, out, o) {
    const { t0 = 0, amt = 1, size = .5, shard = .4, fall = 1, amp = 1, pane = .6 } = o, sr = b.sr, L = .5 + sqrt(2 * fall / 9.81) + .5, x = b.buf(L);
    const fr = () => b.lg(mixv(2600, 900, shard), mixv(12500, 7000, shard)), one = (t, a) => { const f = fr(), d = b.lg(.0025, mixv(.013, .04, shard)) * sqrt(5000 / f); b.ping(x, t, f, a, d); b.ping(x, t, f * b.u(1.38, 1.9), a * .6, d * .7); if (b.R() < .5) b.ping(x, t, f * b.u(2.1, 2.9), a * .4, d * .5); };
    for (let i = 0; i < 9; i++) b.burst(x, i ? b.u(.001, .035) : 0, (i ? .45 : 1) * b.u(.6, 1), b.u(.0015, .005), b.u(3500, 8000), .5, .0002);
    const ex = b.buf(.12); b.click(ex, 0, 1, .0007); b.mix(x, b.modal(ex, b.plate(14, mixv(520, 190, size), 3200, .03, { tilt: .1 })), pane * 2.2, 0); b.burst(x, 0, pane * 1.4, .012, 700, .5, .0004);
    const N = floor(mixv(50, 280, size) * amt); for (let i = 0; i < N; i++) one(.002 - log(1 - b.R() * .998) * .055 * (1 + size), b.pw(1, 20));
    const tf = sqrt(2 * fall / 9.81); for (let i = 0; i < N * .8; i++) { const h = b.R(); one(tf * sqrt(.35 + h * .75) + abs(b.u(-1, 1) * b.u(0, 1)) * .22, b.pw(1.1, 12) * .7); }
    b.events(tf, L - .06, t => 130 * amt * exp(-(t - tf) / .16), t => one(t, b.pw(1, 10) * .3)); for (let i = 0; i < N * .12; i++) b.burst(x, tf + abs(b.u(-1, 1) * b.u(0, 1)) * .2, b.pw(1, 6) * .5, b.u(.0015, .004), b.u(900, 4500), .6, .0002); // and the last bits skittering
    b.mix(out, x, amp, t0);
  }
  // something hard dropped: every bounce is lower and sooner than the last, then it chatters to a stop
  function bounce(b, L, h, e, hit) { let v = sqrt(2 * 9.81 * h), t = 0, a = 1, k = 0; while (t < L && a > .015 && k++ < 60) { hit(t, a, k); t += 2 * v * e / 9.81 * b.u(.75, 1.2); v *= e; a = pow(e, k * 1.15) * b.u(.6, 1.15); } return t; }
  const rubble = (b, out, t0, len, n, a, f = 1500, d = .006) => b.events(t0, t0 + len, t => n / len * 1.6 * (1 - (t - t0) / len), t => b.burst(out, t, a * b.pw(1.1, 9), d * b.u(.4, 1.8), f * b.lg(.4, 2.2), 1.6));
  const saw = p => { const x = p / TAU; return 2 * (x - floor(x)) - 1; };

  // ---------- the recipes ----------
  // param: [key, name, low, high, default, unit, step, words for low and high]. loop: plays round without a seam
  const S = [];
  const add = (fam, id, name, use, params, len, fn, x = {}) => S.push({ fam, id, name, use, params: params.map(([key, name, lo, hi, def, unit = '', step = 0, lw = '', hw = '']) => ({ key, name, lo, hi, def, unit, step: step || (hi - lo) / 100, lw, hw })), len, fn, grit: .25, place: 'dry', dist: 5, ...x });

  add('crash', 'crumple', 'Car crumple', 'A car folding into something solid', [['speed', 'Speed', 20, 200, 80, 'km/h', 1], ['mass', 'Car weight', .7, 4, 1.4, 't', .1], ['metal', 'Sheet metal', 0, 1, .6, '', 0, 'plastic', 'bare steel'], ['glass', 'Breaking glass', 0, 1, .35], ['junk', 'Loose parts', 0, 1, .5]], 2.4, (b, p, out) => {
    const v = p.speed / 80, s = pow(p.mass / 1.4, .33);
    crush(b, out, { T: .105 * pow(v, .12) * s, tail: .11 + .13 * v, dens: 500 + 620 * v, settle: 20 + 40 * v, f0: 260 / s, f1: 4800 + 2600 * p.metal, ring: .014 + .045 * p.metal, tilt: .10 - .3 * p.metal, low: 88 / s, lowA: .34 + .16 * min(1.5, v), grind: .8 + .5 * v * (.4 + p.metal * .6), hard: .25 + .6 * p.metal });
    b.burst(out, 0, .6, .03, 700, .5, .001); b.burst(out, 0, .7, .006, 2600, .45, .0003);
    for (let i = 0; i < 6 + v * 8; i++) b.burst(out, b.R() * b.R() * .3, .55 * b.pw(1.2, 6), b.u(.002, .009), b.u(1500, 4500), 1.2); // bumpers and trim snapping
    if (p.glass > .02) glass(b, out, { t0: b.u(.012, .035), amt: p.glass, size: p.glass, shard: .35, amp: .28 + .35 * p.glass, pane: .3 });
    if (p.junk > .02) { const n = floor(p.junk * 6 * sqrt(v) + 1); for (let i = 0; i < n; i++) { const t = b.u(.3, 1.1), md = b.plate(9, b.u(300, 1100), 6500, b.u(.01, .06)), ex = b.buf(.5); bounce(b, .4, b.u(.05, .4), .4, (q, a) => b.click(ex, q, a, .0004)); b.mix(out, b.modal(ex, md), .16 * p.junk * b.u(.4, 1), t); } rubble(b, out, .2, 1.2, 40 * p.junk, .16, 2600, .004); }
  }, { grit: .4, place: 'street' });

  add('crash', 'glass', 'Glass shatter', 'Windshields, side windows, portholes', [['size', 'Pane size', 0, 1, .5, '', 0, 'side window', 'shop front'], ['shard', 'Piece size', 0, 1, .4, '', 0, 'tiny cubes', 'big shards'], ['fall', 'Drop height', .2, 6, 1.1, 'm', .1], ['pane', 'Thump of the pane', 0, 1, .5]], 1.6, (b, p, out) => glass(b, out, { size: p.size, shard: p.shard, fall: p.fall, pane: p.pane }), { grit: .1 });

  add('crash', 'skid', 'Tire skid', 'Locked wheels and drifting, follows the slide in game', [['howl', 'Howl', 0, 1, .6, '', 0, 'dry scrub', 'screaming'], ['pitch', 'Tire pitch', 500, 1500, 820, 'Hz', 10], ['load', 'Weight on the tire', 0, 1, .5], ['wet', 'Wet road', 0, 1, 0]], 2.6, (b, p, out) => {
    const sr = b.sr, n = out.length, k = 1 - p.wet * .85, voices = [1, 1.127, .871, 1.51].map((r, i) => ({ r, p: b.R() * TAU, a: [1, .8, .7, .35][i], w: b.wander(7 + i * 2.3), g: b.wander(11 + i * 3.1), j: b.wander(140) })), ex = new Float32Array(n), slow = b.wander(2.2);
    for (let i = 0; i < n; i++) { const t = i / sr; let s = 0; const d = 1 + .05 * slow(t); for (const v of voices) { v.p += TAU * p.pitch * v.r * d * (1 + .028 * v.w(t) + .02 * v.j(t)) / sr; const x = v.p / TAU, u = x - floor(x), st = u < .86 ? u / .86 : (1 - u) / .14; s += (st * 2 - 1) * v.a * max(0, .55 + .75 * v.g(t)); } ex[i] = s; } // each block of tread sticks, stretches and lets go
    const y = b.modal(ex, [[.98, 1, .006], [1.42, .7, .004], [2.05, .55, .003], [3.1, .4, .002], [.5, .25, .006]].map(([r, a, d]) => ({ f: p.pitch * r, a, d }))), lp = b.filt(y, 5200, .6, 'lp');
    b.mix(out, lp, p.howl * k);
    const sc = b.nz(n / sr, 1100 + 500 * (1 - p.load), .5), am = b.wander(60); b.env(sc, t => .65 + .5 * am(t)); b.mix(out, sc, .16 + .3 * (1 - p.howl));
    b.mix(out, b.nz(n / sr, 160, .6, 'lp'), .12 + .3 * p.load); if (p.wet) b.mix(out, b.nz(n / sr, 4200, .4), .5 * p.wet);
  }, { loop: true, grit: .15 });

  add('crash', 'scrape', 'Metal scrape', 'A wreck sliding on its roof or along a wall', [['speed', 'Speed', 0, 1, .5], ['size', 'Panel size', 0, 1, .5, '', 0, 'hubcap', 'whole roof'], ['rough', 'Road roughness', 0, 1, .5], ['ring', 'Ring', 0, 1, .4]], 2.4, (b, p, out) => {
    const L = out.length / b.sr, ex = b.buf(L), jud = b.wander(16 + 20 * p.speed), j2 = b.wander(3);
    b.events(0, L, t => 500 + 2600 * p.speed, t => b.click(ex, t, b.pw(1.5, 14) * (.35 + .65 * abs(jud(t))) * (.75 + .25 * j2(t)) * (b.R() < .5 ? -1 : 1), mixv(.0005, .00012, p.speed) * b.u(.6, 1.6)));
    b.mix(out, b.modal(ex, b.plate(44, mixv(700, 240, p.size), 8200, .008 + .05 * p.ring, { tilt: -.15 + .3 * p.rough, damp: .45 }), t => 1 + .02 * sin(t * 5)), 1);
    b.mix(out, b.nz(L, 2600 + 2600 * p.speed, .5), .10 + .14 * p.speed); const r = b.nz(L, 260, .7, 'lp'), w = b.wander(28); b.env(r, t => abs(w(t))); b.mix(out, r, .5 * p.rough);
  }, { loop: true, grit: .3 });

  add('crash', 'part', 'Dropped part', 'Hubcaps, bumpers, doors and bolts hitting the road', [['size', 'Size', 0, 1, .45, '', 0, 'bolt', 'car door'], ['metal', 'Material', 0, 1, .8, '', 0, 'plastic', 'steel'], ['drop', 'Drop height', .1, 5, .9, 'm', .1], ['bouncy', 'Bounce', .1, .75, .45], ['wobble', 'Rolls to a stop', 0, 1, .5]], 2.6, (b, p, out) => {
    const L = out.length / b.sr, exs = [0, 1, 2, 3].map(() => b.buf(L)), hit = (t, a, w) => { for (const e of exs) b.click(e, t, a * b.u(-1, 1), w); }, f0 = mixv(1900, 150, pow(p.size, .6)); const end = bounce(b, L * .7, p.drop, p.bouncy, (t, a) => { hit(t, a, mixv(.0016, .00025, p.metal) * b.u(.8, 1.3)); if (b.R() < .7) hit(t + b.u(.004, .03), a * b.u(.2, .7), .0003); });
    if (p.wobble > .02) { let t = min(end, L * .5), g = .10 * (1 + p.size), a = .32 * p.wobble; while (g > .011 && t < L * .92) { hit(t, a * b.u(.6, 1.1), .0005); t += g; g *= .93; a *= .975; } } // a plate settling: the knocks speed up
    const md = []; for (let k = 0; k < 30; k++) { const r = k ? pow(k + 1, .92) * b.u(.93, 1.07) : 1; md.push({ f: f0 * r, a: (k < 2 ? .5 : 1) * b.u(.3, 1), d: mixv(.005, .10, p.metal * p.metal) * pow(f0 * r / 400, -.45) * b.u(.5, 1.4) }); }
    const y = b.buf(L); exs.forEach((e, i) => { const m = b.modal(e, md.filter((_, k) => k % 4 === i || (k * 7) % 4 === i)); for (let k = 0; k < y.length; k++) y[k] += m[k]; }); b.mix(out, y, 1); const th = b.buf(L); bounce(b, L * .5, p.drop, p.bouncy, (t, a) => { b.burst(th, t, a, .012, 420, .7); b.burst(th, t, a * .8, .003, 3400, .5, .0002); }); b.mix(out, th, .5);
  }, { grit: .1 });

  add('crash', 'airbag', 'Airbag', 'The bang and the hiss inside the cabin', [['bang', 'Bang', 0, 1, .7], ['hiss', 'Vent hiss', 0, 1, .5], ['size', 'Bag size', 0, 1, .5]], 1.1, (b, p, out) => {
    const x = b.buf(.6); b.blast(x, 0, .006 + .010 * p.size, 1); b.mix(out, x, .7 + .5 * p.bang); b.burst(out, 0, .8, .012 + .012 * p.size, 1500, .4, .0008); b.burst(out, .001, .7, .055, 340, .6, .002, 'lp');
    const c = b.nz(.4, 900, .6), w = b.wander(70); b.env(c, t => exp(-t / .07) * abs(w(t))); b.mix(out, c, .5); const h = b.nz(1, t => 5200 * exp(-t * 1.5) + 1200, .5); b.env(h, t => min(1, t / .03) * exp(-t / .22)); b.mix(out, h, .4 * p.hiss);
  }, { grit: .5 });

  add('ship', 'groan', 'Hull groan', 'A ship under strain, heard through the steel', [['ship', 'Ship length', 20, 300, 170, 'm', 5], ['strain', 'Strain', 0, 1, .5], ['bend', 'Pitch bend', -1, 1, -.35, '', .05, 'falls', 'rises'], ['time', 'Length', 1.2, 7, 3.4, 's', .1]], p => p.time + .6, (b, p, out) => {
    const L = p.time, sr = b.sr, ex = b.buf(L + .5), base = 62 * pow(170 / p.ship, .55), wan = b.wander(1.7), jit = b.wander(24), am = b.wander(2.6); let t = .01;
    const env = t => pow(sin(Math.PI * clamp(pow(t / L, .7), 0, 1)), .8) * (.7 + .3 * am(t)), hz = t => base * (.8 + .7 * p.strain) * pow(2, p.bend * t / L * 1.4 + .28 * wan(t));
    while (t < L) { const e = env(t); if (e > .02) { b.click(ex, t, e * b.u(.7, 1), .0014); b.click(ex, t + .0021, -e * .5, .004); } const f = hz(t) * (1 + .10 * jit(t)); t += 1 / f * (b.R() < .05 * p.strain ? 2 : 1); } // stick, load up, slip: over and over
    const md = []; for (let k = 0; k < 26; k++) { const r = pow(k + 1, 1.18) * b.u(.95, 1.05), f = base * 2.1 * r; if (f < 3200) md.push({ f, a: (k < 2 ? .16 : k < 4 ? .5 : pow(k - 2, -.2)) * b.u(.4, 1), d: .14 * pow(300 / f, .4) * b.u(.6, 1.5) }); }
    const g = t => hz(t) / hz(0); let h0 = null; const bend = t => { const c = floor(t * 344); if (!h0 || h0[0] !== c) h0 = [c, pow(2, p.bend * t / L * 1.1)]; return h0[1]; };
    b.mix(out, b.modal(ex, md, bend), 1); const nz = b.nz(L, 480, .8); b.env(nz, t => env(t) * pow(abs(jit(t)), 2)); b.mix(out, nz, .3 + .3 * p.strain); const gr = b.nz(L, 1400, .6); b.env(gr, t => env(t) * pow(abs(jit(t + 1)), 3)); b.mix(out, gr, .16 + .3 * p.strain);
    const pops = b.buf(L + .5), n = floor(p.strain * 7 + b.R() * 2); for (let i = 0; i < n; i++) b.click(pops, b.u(.1, .95) * L, b.pw(1, 4), .0007); if (n) b.mix(out, b.modal(pops, b.plate(20, 140, 2600, .10)), .25 + .35 * p.strain);
  }, { grit: .2, place: 'hull' });

  add('ship', 'buckle', 'Plates buckling', 'A bulkhead giving way, a hull breaking its back', [['size', 'Plate size', 0, 1, .6], ['force', 'Force', 0, 1, .6], ['tear', 'Tearing', 0, 1, .5], ['ring', 'Ring', 0, 1, .55]], 3.4, (b, p, out) => {
    crush(b, out, { T: .16 + .25 * p.size, tail: .22 + .35 * p.force, dens: 260 + 420 * p.tear, settle: 14 + 40 * p.tear, f0: mixv(210, 85, p.size), f1: 4200, n: 24, ring: .07 + .30 * p.ring, tilt: .12, low: mixv(90, 52, p.size), lowA: .4 + .25 * p.force, lowD: .12, grind: 1.0 * p.tear + .3, hard: .55 });
    const ex = b.buf(1.6), k = 2 + floor(p.force * 4); for (let i = 0; i < k; i++) b.click(ex, i ? b.u(.02, .9) : 0, i ? b.u(.2, .7) : 1, .0016); b.mix(out, b.modal(ex, b.plate(18, mixv(190, 90, p.size), 2400, .2 + .4 * p.ring, { tilt: .15 })), .6);
  }, { grit: .3, place: 'hull' });

  add('ship', 'rivets', 'Rivets popping', 'Rivets shooting out one by one before the seam goes', [['count', 'How many', 1, 24, 7, '', 1], ['time', 'Over', .1, 4, 1.1, 's', .1], ['size', 'Rivet size', 0, 1, .5], ['ric', 'Ricochets', 0, 1, .4]], p => p.time + 1.1, (b, p, out) => {
    for (let i = 0; i < p.count; i++) { const t = i ? pow(b.R(), .7) * p.time : 0, a = i ? b.u(.35, 1) : 1, ex = b.buf(.7); b.click(ex, 0, 1, .00025); b.click(ex, .0011, -.6, .0004); const f = mixv(900, 330, p.size) * b.u(.8, 1.25); b.mix(out, b.modal(ex, [1, 2.76, 5.4, 8.93, 1.7, 3.6].map((r, k) => ({ f: f * r, a: 1 / (1 + k * .5), d: .09 / (1 + k * .5) })).concat(b.plate(10, 140, 900, .10, { tilt: .1 }))), a, t); b.burst(out, t, a * .5, .004, 3200, .6, .0002);
      if (b.R() < p.ric) { const x = b.buf(.35), f1 = b.u(1800, 3600); b.sweep(x, 0, 1, f1, f1 * b.u(.35, .6), .12, .07, .004); b.sweep(x, 0, .5, f1 * 1.51, f1 * .7, .12, .05, .004); b.mix(out, x, a * .22, t + b.u(.03, .16)); } }
  }, { grit: .2, place: 'hull' });

  add('ship', 'flood', 'Water rushing in', 'A hole below the waterline, louder as the hole grows', [['flow', 'Flow', 0, 1, .55, '', 0, 'leak', 'torrent'], ['gulp', 'Deep gulps', 0, 1, .5], ['spray', 'Spray', 0, 1, .4]], 3.2, (b, p, out) => {
    const L = out.length / b.sr, w1 = b.wander(9), w2 = b.wander(2.3), w3 = b.wander(31); const a = b.nz(L, 480 + 260 * p.flow, .45); b.env(a, t => .6 + .28 * w1(t) + .25 * w2(t)); b.mix(out, a, .5 + .5 * p.flow);
    const c = b.nz(L, 1900, .4); b.env(c, t => .5 + .5 * abs(w3(t))); b.mix(out, c, .16 + .32 * p.spray); const lo = b.nz(L, 170, .7, 'lp'); b.env(lo, t => .5 + .5 * w1(t)); b.mix(out, lo, .7 * p.flow);
    const x = b.buf(L); b.events(0, L, t => 90 + 520 * p.flow, t => { const r = b.lg(.0007, .0075); b.bubble(x, t, r, pow(r / .004, .8) * b.u(.2, 1), .12); }); b.mix(out, x, .55); const g = b.buf(L); b.events(0, L, t => 3 + 20 * p.gulp, t => b.bubble(g, t, b.lg(.008, .034), b.u(.3, 1), .25)); b.mix(out, g, .85 * p.gulp);
  }, { loop: true, grit: .15 });

  add('ship', 'splash', 'Splash', 'From a kicked bucket to a funnel hitting the sea', [['mass', 'Weight', .05, 20000, 80, 'kg', 0], ['height', 'Drop height', .2, 40, 3, 'm', .1], ['drops', 'Falling spray', 0, 1, .6], ['bloop', 'Closing cavity', 0, 1, .5]], p => clamp(1.4 + pow(p.mass, .2) * .5, 1.2, 5), (b, p, out) => {
    const L = out.length / b.sr, s = pow(p.mass / 80, 1 / 3), v = sqrt(2 * 9.81 * p.height), k = clamp(v / 8, .3, 3), up = clamp(.10 * k * sqrt(s), .03, .9);
    b.burst(out, 0, 1 * min(1.2, k), .016 * sqrt(s) + .006, 1500 / pow(s, .45), .45, .0012); b.burst(out, 0, .9, .05 * sqrt(s), 300 / sqrt(s) + 70, .6, .002, 'lp');
    const sh = b.nz(L, t => 2600 / pow(s, .18) * (1 + .5 * exp(-t / .1)), .38), w = b.wander(26); b.env(sh, t => min(1, t / (up * .3 + .004)) * exp(-t / (.10 + up * .9)) * (.7 + .3 * w(t))); b.mix(out, sh, .75);
    if (p.bloop > .02) { const x = b.buf(L), r = clamp(.030 * pow(p.mass, 1 / 3) * .45, .004, .052); for (let i = 0; i < 3; i++) b.bubble(x, .05 * sqrt(s) + .03 + i * b.u(.02, .06), r * b.u(.5, 1), [1, .6, .4][i], .22, 3.2); b.mix(out, x, .95 * p.bloop); }
    const x = b.buf(L); b.events(.01, L * .9, t => (110 + 260 * min(2, s)) * min(1, t / up) * exp(-t / (up * 1.2 + .25)), t => { const r = b.lg(.0005, .005); b.bubble(x, t, r, pow(r / .003, .7) * b.u(.2, 1), .16); }); b.mix(out, x, .6 * p.drops + .1);
    const y = b.buf(L), tf = up * 2.4 + .12; b.events(tf * .5, L * .97, t => 420 * p.drops * exp(-pow((t - tf * 1.2) / (tf * .8 + .1), 2)), t => b.burst(y, t, b.pw(1.2, 8), b.u(.001, .004), b.lg(1800, 6500), .8)); b.mix(out, y, .42 * p.drops);
  }, { grit: .15, log: ['mass'] });

  add('ship', 'implode', 'Implosion', 'A sealed space crushed by the deep', [['depth', 'Depth', 30, 4000, 300, 'm', 10], ['room', 'Size of the space', .5, 8, 3, 'm', .1], ['steel', 'Steel folding', 0, 1, .6], ['warn', 'Creaks first', 0, 2, 0, 's', .1]], p => p.warn + 3, (b, p, out) => {
    const P = 101325 + 1025 * 9.81 * p.depth, Tc = clamp(.915 * p.room * sqrt(1025 / P), .006, .5), L = out.length / b.sr, t0 = p.warn; // Rayleigh: how long the hole takes to close
    if (p.warn) { const ex = b.buf(p.warn + .3); b.events(0, p.warn, t => 2 + 26 * pow(t / p.warn, 2), t => b.click(ex, t, b.pw(1.1, 6) * (.3 + .7 * t / p.warn), .001)); b.mix(out, b.modal(ex, b.plate(20, 90, 1800, .2)), .45); }
    const pre = min(Tc, .028), rs = b.nz(pre, 500, .6); b.env(rs, t => pow(t / pre, 2)); b.mix(out, rs, .5, t0); const c = t0 + pre, x = b.buf(L); b.blast(x, c, .004 + .0012 * p.room, 1, .8);
    let t = c, T = 2 * Tc, a = .75; for (let i = 0; i < 3 && T > .02; i++) { t += T; b.blast(x, t, .012 + .003 * p.room, a); T *= .72; a *= .5; } b.mix(out, x, 1.1); // the trapped gas bounces back, slower and softer each time
    b.sweep(out, c, .5, 150 + 60 / p.room, clamp(150 / p.room, 34, 70), .06, .16 + .05 * p.room, .003); const r = b.nz(2.2, t => 1500 * exp(-t / .2) + 260, .5), w = b.wander(9); b.env(r, t => min(1, t / .004) * exp(-t / (.3 + .1 * p.room)) * (.7 + .3 * w(t))); b.mix(out, r, 1.25, c); b.burst(out, c, .9, .012, 1500, .5, .0004);
    crush(b, out, { t0: c, T: .05 + Tc * .5, tail: .3, dens: 700, settle: 70 * p.steel, f0: 130, f1: 3600, ring: .16, tilt: .1, low: 70, lowA: .25, grind: .5, amp: 1.1 * p.steel + .01 });
    const g = b.buf(L); b.events(c + .1, L * .95, t => 160 * exp(-(t - c) / .7), t => b.bubble(g, t, b.lg(.003, .03), b.u(.2, 1), .15)); b.mix(out, g, .3);
  }, { grit: .45, place: 'hull' });

  add('ship', 'deep', 'Depth charge', 'Mines, torpedoes and charges going off below', [['charge', 'Charge', 1, 1000, 130, 'kg', 1], ['depth', 'Depth', 3, 200, 25, 'm', 1], ['plume', 'Water thrown up', 0, 1, .6]], 4.2, (b, p, out) => {
    const L = out.length / b.sr, s = pow(p.charge, 1 / 3), T = 2.11 * s / pow(p.depth + 10, 5 / 6), x = b.buf(L); // the gas bubble's own period, from the standard formula
    b.blast(x, 0, .0025 + .0012 * s, 1, 1); let t = 0, P = T, a = .7; for (let i = 0; i < 4 && t < L - .3; i++) { t += P; b.blast(x, t, .016 + .004 * s, a, .7); P *= .74; a *= .55; } b.mix(out, b.filt(x, 1500, .6, 'lp'), 1);
    b.sweep(out, 0, .55, 150, 38, .07, .18 + .03 * s, .002); const r = b.nz(3, t => 1500 * exp(-t / .2) + 240, .5), w = b.wander(7); b.env(r, t => min(1, t / .003) * exp(-t / (.35 + .06 * s)) * (.65 + .35 * w(t))); b.mix(out, r, .9);
    const y = b.nz(L, 1500, .35), w2 = b.wander(19), tp = .35 + p.depth * .006; b.env(y, t => t < tp ? 0 : min(1, (t - tp) / .15) * exp(-(t - tp) / .9) * (.7 + .3 * w2(t))); b.mix(out, y, .42 * p.plume); const d = b.buf(L); b.events(tp + .6, L * .97, t => 380 * exp(-pow((t - tp - 1.3) / .8, 2)), t => b.burst(d, t, b.pw(1.2, 8), .003, b.lg(1200, 5000), .8)); b.mix(out, d, .25 * p.plume);
  }, { grit: .45, place: 'open', dist: 60 });

  add('ship', 'horn', 'Ship horn', 'One long blast, deeper for longer ships', [['ship', 'Ship length', 15, 350, 180, 'm', 5], ['time', 'Length', .5, 8, 3, 's', .1], ['chord', 'Second horn', 0, 1, .5], ['air', 'Air noise', 0, 1, .3]], p => p.time + .4, (b, p, out) => {
    const f0 = clamp(300 * pow(p.ship / 50, -.75), p.ship > 200 ? 72 : p.ship > 75 ? 132 : 252, 690), L = p.time, sr = b.sr, x = b.buf(L + .3), w = b.wander(3); // inside the band sea rules give for that length
    const v = [[1, 1], [1.004, .5]]; if (p.chord > .02) v.push([1.259, .8 * p.chord], [1.498, .5 * p.chord]); const ph = v.map(() => b.R() * TAU);
    for (let i = 0; i < x.length; i++) { const t = i / sr, e = min(1, t / .11) * clamp((L - t) / .16 + .0, 0, 1), st = 1 - .045 * exp(-t / .06) - .03 * (1 - clamp((L - t) / .16, 0, 1)); let s = 0; for (let k = 0; k < v.length; k++) { ph[k] += TAU * f0 * v[k][0] * st * (1 + .0025 * w(t)) / sr; const q = sin(ph[k]); s += (q > -.25 ? q : -.25 - (q + .25) * .15) * v[k][1]; } x[i] = tanh(s * 1.6) * e; }
    const y = b.modal(x, [[420, .7, .003], [800, .8, .002], [1500, .7, .0012], [2700, .5, .0008]].map(([f, a, d]) => ({ f, a, d }))); b.mix(out, x, .16); b.mix(out, y, 1); const n = b.nz(L, 1600, .4); b.env(n, t => min(1, t / .05) * clamp((L - t) / .1, 0, 1)); b.mix(out, n, .16 * p.air);
  }, { grit: .2, place: 'open' });

  add('ship', 'sea', 'Sea swell', 'Waves against the hull, calm to storm', [['storm', 'Storm', 0, 1, .4], ['hull', 'Slap on the hull', 0, 1, .4], ['foam', 'Foam', 0, 1, .5]], 9, (b, p, out) => {
    const L = out.length / b.sr, sw = [0, 1, 2].map(i => [b.R() * TAU, i + 2, b.u(.6, 1)]), swell = t => { let s = 0; for (const [a, n, g] of sw) s += pow(.5 + .5 * sin(TAU * n * t / L + a), 2.2) * g; return s / 2; };
    const a = b.nz(L, t => 260 + 700 * p.storm + 500 * swell(t), .4, 'lp'); b.env(a, t => .22 + .8 * swell(t)); b.mix(out, a, 1); const f = b.nz(L, t => 2200 + 1800 * swell(t), .4); b.env(f, t => .06 + pow(swell(max(0, t - .5)), 1.6)); b.mix(out, f, .16 + .5 * p.foam * (.5 + p.storm)); b.mix(out, b.nz(L, 90, .6, 'lp'), .35 * p.storm);
    const x = b.buf(L); b.events(.05, L - .3, t => (1 + 3 * p.storm) * p.hull, t => { b.burst(x, t, b.u(.4, 1), .05, b.u(160, 420), .8, .006); for (let i = 0; i < 5; i++) b.bubble(x, t + b.u(.02, .2), b.lg(.004, .02), b.u(.1, .4), .2); }); b.mix(out, x, .5 * p.hull); const g = b.buf(L); b.events(0, L, t => 60 * swell(t), t => b.bubble(g, t, b.lg(.0008, .004), b.u(.1, 1))); b.mix(out, g, .15 * p.foam);
  }, { loop: true, grit: 0 });

  add('blast', 'boom', 'Explosion', 'From a grenade to a magazine going up', [['charge', 'Charge', .05, 5000, 8, 'kg', 0], ['fire', 'Fireball', 0, 1, .55], ['junk', 'Debris', 0, 1, .5], ['rumble', 'Rolling tail', 0, 1, .5]], p => clamp(2.2 + pow(p.charge, .25) * .55, 2, 6.5), (b, p, out) => {
    const s = pow(p.charge, 1 / 3), L = out.length / b.sr, T = .0032 * pow(s, .9) + .0012, x = b.buf(min(L, T * 16 + .2)); b.blast(x, 0, T, 1, 1.1); b.blast(x, .0035 + .002 * s, T * 1.1, .55, 1.1); b.mix(out, x, .75); // the wave, then the one off the ground
    b.burst(out, 0, .8, .008 + .003 * s, 1900 / pow(s, .3), .4, .0003); b.burst(out, .001, 1.3, .03 + .014 * s, 620 / pow(s, .2), .45, .001); b.sweep(out, .001, .34, 190 / pow(s, .25), clamp(52 / pow(s, .3), 22, 60), .035 + .01 * s, .10 + .06 * s, .002);
    const d = .12 + .13 * s, r = b.nz(L, t => (2200 / pow(s, .35)) * exp(-t / (.05 + .025 * s)) + 400 / pow(s, .2), .5), w = b.wander(13 / pow(s, .3)), w2 = b.wander(37); b.env(r, t => min(1, t / .004) * exp(-t / (d * (.6 + p.fire))) * (.62 + .38 * w(t) + .15 * w2(t))); b.mix(out, r, 1.1 + .7 * p.fire);
    const e = b.nz(L, 300 / pow(s, .2) + 60, .6), w3 = b.wander(4.5); b.env(e, t => min(1, t / .12) * exp(-t / (.35 + .22 * s)) * pow(.5 + .5 * w3(t), 1.5)); b.mix(out, e, .75 * p.rumble);
    if (p.junk > .02) { rubble(b, out, .12, min(L - .2, 1 + .3 * s), 70 * p.junk, .3 * p.junk, 1700, .006); const ex = b.buf(L); b.events(.35, L * .8, t => 7 * p.junk, t => b.click(ex, t, b.pw(1, 5), .0005)); b.mix(out, b.modal(ex, b.plate(14, 300, 5000, .05)), .14 * p.junk); }
  }, { grit: .55, place: 'street', dist: 25, log: ['charge'] });

  add('blast', 'gun', 'Gun', 'Pistols to battleship turrets, by caliber', [['cal', 'Caliber', 5, 460, 9, 'mm', 0], ['crack', 'Crack', 0, 1, .6], ['mech', 'Action', 0, 1, .4], ['tail', 'Echo tail', 0, 1, .5]], p => clamp(.8 + pow(p.cal, .5) * .16, .9, 4.2), (b, p, out) => {
    const T = .00009 * pow(p.cal, .8), L = out.length / b.sr, k = pow(p.cal / 9, .33), x = b.buf(min(L, T * 14 + .05)); b.blast(x, 0, T, 1, 1.2); b.blast(x, T * 2.2 + .0012, T * 1.2, .4, 1); b.mix(out, x, 1.1);
    b.burst(out, 0, .7 + .7 * p.crack, .0034 * k + .0016, 4200 / k, .35, .00012); b.burst(out, .0004, .9, .011 * k + .006, 850 / pow(k, .8), .5, .0006); b.sweep(out, 0, .55 + .2 * min(2, k), 330 / k, clamp(95 / k, 24, 95), .012 * k, .022 * k + .012, .0008);
    const r = b.nz(L, t => 1500 / k * exp(-t / (.05 * k)) + 110 + 160 / k, .5, 'lp'), w = b.wander(18); b.env(r, t => min(1, t / .006) * exp(-t / (.045 * k + .035)) * (.75 + .25 * w(t))); b.mix(out, r, .5);
    if (p.tail > .02) { const e = b.nz(L, t => 900 * exp(-t * 2.2) + 140, .5, 'lp'), w3 = b.wander(6); b.env(e, t => min(1, t / .05) * exp(-t / (.16 + .10 * k)) * (.45 + .55 * abs(w3(t)))); b.mix(out, e, .26 * p.tail); }
    if (p.cal < 21 && p.mech > .02) { const ex = b.buf(.3); [[.034, .7], [.043, .4], [.071, 1], [.078, .5]].forEach(([t, a]) => b.click(ex, t * b.u(.92, 1.08), a, .00018)); b.mix(out, b.modal(ex, b.plate(16, 900, 9000, .009, { tilt: 0 })), .16 * p.mech); }
    else if (p.cal > 75 && p.mech > .02) { const ex = b.buf(1.2); b.click(ex, .16, 1, .002); b.click(ex, .52, .6, .002); b.mix(out, b.modal(ex, b.plate(16, 80, 1800, .16)), .16 * p.mech); }
  }, { grit: .55, place: 'street', dist: 6, log: ['cal'] });

  add('blast', 'flyby', 'Shell fly-by', 'The tearing air of a shell or rocket going past', [['speed', 'Speed', 60, 330, 210, 'm/s', 5], ['miss', 'Miss distance', 1, 60, 9, 'm', 1], ['size', 'Size', 0, 1, .5], ['whine', 'Whistle', 0, 1, .5]], p => clamp(.7 + p.miss / p.speed * 9, .9, 3.5), (b, p, out) => {
    const L = out.length / b.sr, sr = b.sr, c = 343, tc = L * .55, f0 = mixv(1500, 420, p.size), dp = t => { const x = p.speed * (t - tc), r = sqrt(x * x + p.miss * p.miss); return [1 / (1 + p.speed / c * x / r), r]; }; // Doppler shift and distance along the path
    const n = b.nz(L, t => f0 * 1.3 * dp(t)[0], .8), n2 = b.nz(L, t => f0 * 3 * dp(t)[0], .5), w = b.wander(48); const g = t => p.miss / dp(t)[1]; b.env(n, t => pow(g(t), 1.1) * (.7 + .3 * w(t))); b.env(n2, t => pow(g(t), 1.6)); b.mix(out, n, 1); b.mix(out, n2, .45);
    if (p.whine > .02) { const x = b.buf(L), wb = b.wander(9); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, [d] = dp(t); ph += TAU * f0 * 1.9 * d * (1 + .01 * wb(t)) / sr; x[i] = (sin(ph) + .3 * sin(2 * ph)) * g(t); } b.mix(out, x, .3 * p.whine); }
  }, { grit: .1 });

  add('blast', 'fire', 'Fire', 'Burning wrecks and fuel on the water', [['size', 'Size', 0, 1, .5, '', 0, 'campfire', 'inferno'], ['crackle', 'Crackle', 0, 1, .6], ['roar', 'Roar', 0, 1, .35]], 4.5, (b, p, out) => {
    const L = out.length / b.sr, w = b.wander(7), w2 = b.wander(2); const a = b.nz(L, 240 + 260 * p.size, .4, 'lp'); b.env(a, t => .55 + .3 * w(t) + .25 * w2(t)); b.mix(out, a, .05 + .30 * p.roar * (.5 + p.size)); const h = b.nz(L, 1800, .35); b.env(h, t => .6 + .3 * w(t)); b.mix(out, h, .03 + .07 * p.size);
    const x = b.buf(L); b.events(0, L - .02, t => (18 + 60 * p.size) * (1 + w2(t)), t => { const q = b.pw(1.15, 22); b.burst(x, t, q, b.u(.0008, .004) * (1 + q * 2), b.lg(1500, 9000), .7, .00012); }); b.mix(out, x, 1.1 * p.crackle);
  }, { loop: true, grit: .1 });

  add('hit', 'punch', 'Punch', 'Light jab to a hit that launches them', [['weight', 'Weight', 0, 1, .5, '', 0, 'jab', 'launcher'], ['snap', 'Snap', 0, 1, .55], ['armor', 'What it hits', 0, 1, 0, '', 0, 'flesh', 'armor'], ['bone', 'Bone', 0, 1, .15], ['boom', 'Anime boom', 0, 1, .35]], p => .4 + .5 * p.weight + .9 * p.boom, (b, p, out) => {
    const w = p.weight, L = out.length / b.sr; b.sweep(out, 0, .72, 330 + 60 * w, mixv(118, 62, w), .014 + .012 * w, .026 + .040 * w, .001);
    b.burst(out, 0, 1.1 * (.4 + p.snap), .003, 5200, .45, .0002); b.burst(out, .0005, 1.5, .008 + .006 * w, b.u(1150, 1500) - 350 * w, .75, .0008); b.burst(out, b.u(.007, .012), .9, .014 + .01 * w, 820, .7, .001); b.burst(out, 0, 1.1 * (.5 + w), .026 + .03 * w, 380, .7, .0015);
    if (p.armor > .02) { const ex = b.buf(.8); b.click(ex, 0, 1, .0007); b.mix(out, b.modal(ex, b.plate(20, mixv(520, 230, w), 5200, .035 + .10 * p.armor, { tilt: .3 })), .85 * p.armor); }
    if (p.bone > .02) for (let i = 0; i < 2 + p.bone * 4; i++) bone(b, out, b.u(.002, .05), .55 * p.bone * b.u(.4, 1));
    if (p.boom > .02) { b.sweep(out, .004, .55 * p.boom, 150, 46, .05, .09 + .12 * p.boom, .004); const r = b.nz(L, t => 2400 * exp(-t / .07) + 220, .5), q = b.wander(21); b.env(r, t => min(1, t / .008) * exp(-t / (.08 + .22 * p.boom)) * (.75 + .25 * q(t))); b.mix(out, r, .75 * p.boom); }
  }, { grit: .5 });
  const bone = (b, out, t, a) => { const ex = b.buf(.05); b.click(ex, 0, 1, .00016); if (b.R() < .5) b.click(ex, b.u(.0008, .004), -.7, .0002); b.mix(out, b.modal(ex, b.plate(7, b.u(700, 1300), 5200, .0045, { tilt: .15, ref: 1500 })), a, t); };

  add('hit', 'slash', 'Blade slash', 'Swing, cut and the ring of the steel', [['speed', 'Swing speed', 0, 1, .6], ['blade', 'Blade length', .2, 2, .9, 'm', .05], ['cut', 'Cut', 0, 1, .5, '', 0, 'air', 'deep'], ['ring', 'Steel ring', 0, 1, .45]], .95, (b, p, out) => {
    const T = mixv(.24, .11, p.speed), pk = T * .52, L = out.length / b.sr, V = mixv(14, 46, p.speed) * pow(p.blade / .9, .35), th = .008, v = t => t < pk ? pow(sin(Math.PI / 2 * t / pk), 1.5) : exp(-pow((t - pk) / (T * .3), 2)), f = t => max(180, .2 * V * v(t) / th); // the hiss of air behind an edge: 0.2 x speed / thickness
    const a = b.nz(L, f, 1.5), c = b.nz(L, t => f(t) * 2.6, .8), w = b.wander(120); b.env(a, t => pow(v(t), 2.2) * (.75 + .25 * w(t))); b.env(c, t => pow(v(t), 3.2)); b.mix(out, a, .85); b.mix(out, c, .5);
    if (p.cut > .02) { b.burst(out, pk, p.cut, .014 + .02 * p.cut, 4600, .4, .0006); b.burst(out, pk + .002, .8 * p.cut, .03, 950, .6, .002); b.sweep(out, pk, .7 * p.cut, 190, 62, .02, .05, .001); const x = b.buf(.3); b.events(0, .16, t => 260 * exp(-t / .06), t => b.burst(x, t, b.pw(1.2, 6), .003, b.lg(700, 3200), 1)); b.mix(out, x, .4 * p.cut, pk); }
    if (p.ring > .02) { const ex = b.buf(L), g = pk + .001; b.click(ex, g, 1, .00022); const nn = b.nz(T, 4000, .5, 'hp'); b.env(nn, t => v(t) * .02); for (let i = 0; i < nn.length; i++) ex[i] += nn[i]; const f1 = 1150 * pow(.9 / p.blade, .8) * b.u(.97, 1.03); b.mix(out, b.modal(ex, [1, 2.757, 5.404, 8.933, 1.62].map((r, i) => ({ f: f1 * r, a: [.5, 1, .8, .4, .3][i], d: mixv(.05, .26, p.ring) / (1 + i * .35) }))), .55 * p.ring); }
  }, { grit: .2 });

  add('hit', 'block', 'Block and parry', 'Steel on steel, or a guard soaking it up', [['steel', 'Material', 0, 1, .9, '', 0, 'wood', 'steel'], ['weight', 'Weight', 0, 1, .5], ['ring', 'Ring', 0, 1, .5], ['scrape', 'Blades sliding', 0, 1, .25]], p => .5 + 1.3 * p.ring * p.steel + .3, (b, p, out) => {
    const L = out.length / b.sr, ex = b.buf(L); b.click(ex, 0, 1, mixv(.0011, .00016, p.steel)); b.click(ex, b.u(.002, .006), .5, .0002); if (b.R() < .6) b.click(ex, b.u(.012, .03), .25, .0002);
    if (p.scrape > .02) b.events(.004, .06 + .16 * p.scrape, t => 2600, t => b.click(ex, t, .12 * p.scrape * b.pw(1.4, 6), .00012));
    const md = [], f1 = mixv(620, 320, p.weight); for (const [f, g] of [[f1, 1], [f1 * b.u(1.21, 1.34), .8]]) [1, 2.757, 5.404, 8.933, 13.34].forEach((r, i) => md.push({ f: f * r * b.u(.985, 1.015), a: g * [.7, 1, .85, .5, .3][i] * mixv(i ? .35 : 1, 1, p.steel), d: mixv(.012, .10 + .55 * p.ring, p.steel) / (1 + i * .45) }));
    b.mix(out, b.modal(ex, md), 1); b.burst(out, 0, .55, .003, 5200, .4, .0002); b.sweep(out, 0, .35 + .6 * p.weight, 210, 72, .012, .03 + .03 * p.weight, .001);
  }, { grit: .2, place: 'hall' });

  add('hit', 'slam', 'Ground slam', 'A body driven into concrete, or a crater', [['weight', 'Force', 0, 1, .6], ['rock', 'Broken ground', 0, 1, .6], ['dust', 'Falling rubble', 0, 1, .5]], 2, (b, p, out) => {
    const w = p.weight; b.sweep(out, 0, .55, 230, mixv(72, 44, w), .022 + .02 * w, .06 + .10 * w, .001); b.burst(out, 0, 1.3, .012, 1300, .45, .0004); const r = b.nz(1.4, t => 2300 * exp(-t / .06) + 210, .5); b.env(r, t => min(1, t / .003) * exp(-t / (.07 + .14 * w))); b.mix(out, r, .85);
    if (p.rock > .02) crush(b, out, { T: .06 + .06 * w, tail: .13, dens: 900, settle: 80, f0: 320, f1: 5200, ring: .006, tilt: -.1, low: 95, lowA: .1, grind: .6, amp: 1.2 * p.rock, hard: .7 }); if (p.dust > .02) { rubble(b, out, .12, 1.3, 90 * p.dust, .34 * p.dust, 1500, .005); const d = b.nz(1.6, 2600, .35); b.env(d, t => min(1, t / .1) * exp(-t / .4)); b.mix(out, d, .07 * p.dust); }
  }, { grit: .5 });

  add('hit', 'bone', 'Bone crack', 'Clean snap to a slow splintering', [['snaps', 'Snaps', 1, 16, 5, '', 1], ['time', 'Spread', .01, .5, .06, 's', .01], ['size', 'Bone size', 0, 1, .5], ['wet', 'Wet', 0, 1, .4]], p => p.time + .45, (b, p, out) => {
    for (let i = 0; i < p.snaps; i++) { const t = i ? pow(b.R(), 1.4) * p.time : 0, a = i ? b.pw(.9, 5) + .12 : 1, ex = b.buf(.12); b.click(ex, 0, 1, .00018); b.click(ex, b.u(.0006, .003), -.6, .0003); b.mix(out, b.modal(ex, b.plate(12, mixv(900, 330, p.size) * b.u(.85, 1.2), 6500, .009 + .006 * p.size, { tilt: .2, ref: 900 })), a, t); }
    b.sweep(out, 0, .4, 240, 110, .01, .018, .0008); if (p.wet > .02) wet(b, out, 0, .6 * p.wet, .4);
  }, { grit: .35 });
  // sticky, wet flesh: quick rising bubbles plus tacky clicks
  function wet(b, out, t0, a, size) { const x = b.buf(.7); b.events(0, .5, t => 260 * exp(-t / .10) + 20 * exp(-t / .25), t => { const r = b.lg(.0016, mixv(.006, .013, size)); b.bubble(x, t, r, b.u(.2, 1), .5); }); const s = b.buf(.7); b.events(0, .45, t => 420 * exp(-t / .07) + 25 * exp(-t / .2), t => b.burst(s, t, b.pw(1.2, 7), b.u(.001, .005), b.lg(500, 3800), 1.1)); b.mix(out, x, a, t0); b.mix(out, s, a * .9, t0); }

  add('hit', 'gore', 'Wet hit', 'Blades, bullets and worse going into a body', [['size', 'Size', 0, 1, .5], ['wet', 'Wet', 0, 1, .7], ['thud', 'Thud', 0, 1, .5], ['drip', 'Drips after', 0, 1, .4]], p => .8 + 1.2 * p.drip, (b, p, out) => {
    b.sweep(out, 0, .4 + .7 * p.thud, 180, mixv(95, 55, p.size), .015, .03 + .03 * p.size, .0012); b.burst(out, 0, .7, .010, 900, .7, .001); const q = b.nz(.4, t => 500 + 1500 * min(1, t / .09), 1.6); b.env(q, t => min(1, t / .006) * exp(-t / (.05 + .04 * p.size))); b.mix(out, q, .5 + .3 * p.wet); wet(b, out, .001, .45 + .5 * p.wet, p.size);
    if (p.drip > .02) { const x = b.buf(out.length / b.sr); b.events(.25, out.length / b.sr - .1, t => 16 * p.drip * exp(-(t - .25) / .7), t => { b.burst(x, t, .5 * b.R(), .003, 2400, .9); b.bubble(x, t + b.u(.004, .012), b.lg(.0011, .0035), b.u(.3, 1), .25); }); b.mix(out, x, .3 * p.drip); }
  }, { grit: .3 });

  add('hit', 'fall', 'Body fall', 'A ragdoll landing: torso, limbs, then the head', [['weight', 'Weight', 40, 160, 80, 'kg', 1], ['floor', 'Floor', 0, 1, .7, '', 0, 'dirt', 'concrete'], ['loose', 'Loose limbs', 0, 1, .5], ['cloth', 'Clothes', 0, 1, .4]], 1.2, (b, p, out) => {
    const s = pow(p.weight / 80, .33), n = 2 + floor(p.loose * 5), hit = (t, a, k) => { b.sweep(out, t, a * .6, 210 / s * k, 84 / s * k, .012, .022 * s, .0015); b.burst(out, t, a * 1.3, .013, mixv(300, 640, p.floor) * k, .7, .0012); b.burst(out, t, a * 1.0 * p.floor, .005, 2100, .6, .0004); };
    hit(0, 1, 1); let t = 0; for (let i = 0; i < n; i++) { t += b.u(.03, .15); hit(t, b.u(.18, .6) * (1 - i / n * .5), b.u(1.2, 2)); } if (p.floor > .3) bone(b, out, b.u(.05, .16), .25 * p.floor);
    if (p.cloth > .02) { const c = b.nz(.8, 3000, .4), w = b.wander(38); b.env(c, t => exp(-t / .16) * pow(abs(w(t)), 1.5)); b.mix(out, c, .28 * p.cloth); }
  }, { grit: .3 });

  add('hit', 'step', 'Footstep', 'Heel then toe, on five kinds of ground', [['ground', 'Ground', 0, 4, 0, '', 1, 'concrete', 'water'], ['weight', 'Weight', 0, 1, .4], ['run', 'Running', 0, 1, .3], ['scuff', 'Scuff', 0, 1, .3]], .75, (b, p, out) => {
    const g = Math.round(p.ground), gap = mixv(.12, .045, p.run) * b.u(.85, 1.15), w = .5 + p.weight * .7, foot = (t, a) => {
      b.sweep(out, t, a * .4 * w, 190, 88, .01, .014 + .012 * p.weight, .0015);
      if (g === 0) { b.burst(out, t, a * 1.1, .006, 1700, .6, .0005); b.burst(out, t, a * .9, .010, 520, .8, .001); }
      if (g === 1) { const ex = b.buf(.6); b.click(ex, 0, 1, .0009); b.click(ex, b.u(.01, .03), .3, .0006); b.mix(out, b.modal(ex, b.plate(18, 190, 4200, .10 + .05 * p.weight, { tilt: .3 })), a * .9, t); }
      if (g === 2) { const x = b.buf(.2); b.events(0, .11, u => 900 * exp(-u / .04), u => b.burst(x, u, b.pw(1.2, 8), b.u(.001, .004), b.lg(1200, 6500), .9)); b.mix(out, x, a, t); }
      if (g === 3) { const x = b.nz(.25, 700, .5), q = b.wander(90); b.env(x, u => min(1, u / .012) * exp(-u / .04) * abs(q(u))); b.mix(out, x, a * .9, t); }
      if (g === 4) { b.burst(out, t, a * .8, .03, 1400, .45, .003); const x = b.buf(.5); b.events(0, .35, u => 240 * exp(-u / .09), u => b.bubble(x, u, b.lg(.0012, .008), b.u(.2, 1), .3)); b.mix(out, x, a * .8, t); } };
    foot(0, 1); foot(gap, .6); if (p.scuff > .02) { const x = b.nz(.2, 2200, .5); b.env(x, t => sin(Math.PI * min(1, t / .16))); b.mix(out, x, .16 * p.scuff, gap * .6); }
  }, { grit: .15, words: { ground: ['concrete', 'steel deck', 'gravel', 'dirt', 'shallow water'] } });

  add('power', 'charge', 'Power up', 'Aura climbing before the big one', [['time', 'Length', .4, 5, 1.8, 's', .1], ['pitch', 'Start pitch', 40, 300, 85, 'Hz', 1], ['climb', 'Climb', .5, 4, 2.3, 'oct', .1], ['wild', 'Wild energy', 0, 1, .5], ['spark', 'Sparks', 0, 1, .5]], p => p.time + .5, (b, p, out) => {
    const L = p.time, sr = b.sr, x = b.buf(L + .1), up = t => pow(min(1, t / L), 1.35), wb = b.wander(13), e = t => min(1, t / .06) * (.35 + .65 * up(t)) * clamp((L + .06 - t) / .06, 0, 1), ph = [0, 1, 2, 3, 4]; let am = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr, f = p.pitch * pow(2, p.climb * up(t)) * (1 + .015 * p.wild * wb(t)); am += TAU * mixv(7, 34, up(t)) / sr; let s = 0; for (let k = 0; k < 5; k++) { ph[k] += TAU * f * [1, 1.006, .994, 2.004, 1.498][k] / sr; s += saw(ph[k]) * [.5, .4, .4, .22, .28][k]; } x[i] = s * (1 - p.wild * .5 * (.5 + .5 * sin(am))); }
    b.filt(x, t => 500 + 5200 * up(t), .8, 'lp'); b.env(x, e); b.mix(out, x, .75); const n = b.nz(L + .1, t => 350 + 5200 * up(t), .6), w = b.wander(26); b.env(n, t => e(t) * (.5 + .5 * p.wild * w(t) + .2)); b.mix(out, n, .5 + .3 * p.wild); const lo = b.nz(L + .1, 110, .7, 'lp'); b.env(lo, e); b.mix(out, lo, .6);
    if (p.spark > .02) { const s = b.buf(L + .3); b.events(.05, L, t => 6 + 60 * up(t) * p.spark, t => { if (b.R() < .5) b.burst(s, t, b.pw(1.2, 6), .004, b.lg(2500, 9000), .7, .0001); else b.ping(s, t, b.lg(2200, 7000), b.pw(1.2, 6) * .6, b.u(.01, .05)); }); b.mix(out, s, .5 * p.spark); }
  }, { grit: .35 });

  add('power', 'kiblast', 'Energy blast', 'The launch and the roar behind it', [['power', 'Power', 0, 1, .5], ['tone', 'Tone', 150, 1600, 620, 'Hz', 10], ['roar', 'Roar', 0, 1, .5], ['trail', 'Trail', 0, 1, .5]], p => .7 + .7 * p.power + .9 * p.trail, (b, p, out) => {
    const L = out.length / b.sr, sr = b.sr, x = b.buf(L); let c = 0, m = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = p.tone * (.16 + 2.6 * exp(-t / .045) + .5 * exp(-t / .3)); m += TAU * f * 1.41 / sr; c += TAU * f / sr; x[i] = sin(c + (2.6 * exp(-t / .12) + .8) * sin(m)) * min(1, t / .002) * exp(-t / (.09 + .16 * p.power)); }
    b.mix(out, x, .8); b.burst(out, 0, .7, .010, 3600, .4, .0003); b.sweep(out, 0, .6, 210, mixv(74, 44, p.power), .03, .08 + .13 * p.power, .001); const r = b.nz(L, t => 5200 * exp(-t / .16) + 260, .5), w = b.wander(33); b.env(r, t => min(1, t / .012) * exp(-t / (.12 + .38 * p.trail)) * (.7 + .3 * w(t))); b.mix(out, r, .35 + .55 * p.roar);
  }, { grit: .45 });

  add('power', 'beam', 'Energy beam', 'Held for as long as the beam is', [['pitch', 'Pitch', 40, 240, 92, 'Hz', 1], ['roar', 'Roar', 0, 1, .6], ['buzz', 'Buzz', 0, 1, .5], ['flutter', 'Flutter', 0, 1, .4]], 2.4, (b, p, out) => {
    const sr = b.sr, L = out.length / sr, x = b.buf(L), fl = b.wander(17), ph = [0, 0, 0, 0, 0]; for (let i = 0; i < x.length; i++) { const t = i / sr; let s = 0; for (let k = 0; k < 5; k++) { ph[k] += TAU * p.pitch * [1, 1.011, .989, 2.013, 3.02][k] / sr; s += saw(ph[k]) * [.5, .45, .45, .25, .16][k]; } x[i] = s * (1 - .4 * p.flutter * (.5 + .5 * fl(t))); }
    const y = b.modal(x, [[430, 1, .004], [980, .8, .003], [2150, .6, .002]].map(([f, a, d]) => ({ f, a, d }))); b.mix(out, b.filt(x, 1500 + 3500 * p.buzz, .7, 'lp'), .4 + .3 * p.buzz); b.mix(out, y, .5 * p.buzz + .1); const n = b.nz(L, 850, .4), w = b.wander(41); b.env(n, t => .7 + .3 * w(t)); b.mix(out, n, .3 + .7 * p.roar); b.mix(out, b.nz(L, 5200, .4), .16 * p.roar + .04); b.mix(out, b.nz(L, 95, .7, 'lp'), .5 * p.roar);
  }, { loop: true, grit: .5 });

  add('power', 'aura', 'Aura', 'The flame around a fighter who has had enough', [['flame', 'Flame', 0, 1, .7], ['hum', 'Hum', 0, 1, .4], ['pitch', 'Hum pitch', 40, 260, 78, 'Hz', 1], ['spark', 'Lightning', 0, 1, .3]], 3.2, (b, p, out) => {
    const L = out.length / b.sr, fl = b.wander(15), f2 = b.wander(6), a = b.nz(L, t => 420 + 260 * f2(t), .5); b.env(a, t => pow(.55 + .45 * fl(t), 1.6)); b.mix(out, a, .3 + .7 * p.flame); const hi = b.nz(L, 2100, .4); b.env(hi, t => pow(.5 + .5 * fl(t), 2.2)); b.mix(out, hi, .34 * p.flame); const lo = b.nz(L, 105, .8, 'lp'); b.env(lo, t => .6 + .4 * f2(t)); b.mix(out, lo, .6 * p.flame);
    if (p.hum > .02) { const x = b.buf(L); let q = 0, r = 0; for (let i = 0; i < x.length; i++) { q += TAU * p.pitch / b.sr; r += TAU * p.pitch * 1.5035 / b.sr; x[i] = sin(q + 1.5 * sin(q)) + .5 * sin(r); } b.mix(out, x, .55 * p.hum); } if (p.spark > .02) { const s = b.buf(L); b.events(0, L - .1, t => 5 * p.spark, t => { const n = 6 + b.R() * 16; for (let i = 0; i < n; i++) b.burst(s, t + i * b.u(.002, .006), b.pw(1.2, 5), .0025, b.lg(1500, 8000), .7, .0001); }); b.mix(out, s, .6 * p.spark); }
  }, { loop: true, grit: .25 });

  add('power', 'dash', 'Dash', 'Closing the gap faster than the eye', [['speed', 'Speed', 0, 1, .6], ['pop', 'Air snap', 0, 1, .4], ['body', 'Depth', 0, 1, .5]], .8, (b, p, out) => {
    const T = mixv(.32, .15, p.speed), pk = T * .3, L = out.length / b.sr, g = t => t < pk ? pow(t / pk, 1.6) : exp(-(t - pk) / (T * .4)), a = b.nz(L, t => mixv(500, 1000, p.speed) * (1 + 3.2 * g(t)), .8), c = b.nz(L, t => 300 + 420 * g(t), .7), w = b.wander(55); b.env(a, t => g(t) * (.75 + .25 * w(t))); b.env(c, g); b.mix(out, a, 1); b.mix(out, c, .75 * p.body); if (p.pop > .02) { const x = b.buf(.1); b.blast(x, 0, .0016, 1); b.mix(out, x, .7 * p.pop, pk * .5); b.burst(out, pk * .5, .4 * p.pop, .005, 3000, .5); }
  }, { grit: .15 });

  add('power', 'vanish', 'Vanish', 'Gone, then behind them', [['suck', 'Inrush', .02, .5, .11, 's', .01], ['pitch', 'Pitch', 400, 3200, 1300, 'Hz', 10], ['shimmer', 'Shimmer', 0, 1, .4], ['thump', 'Thump', 0, 1, .4]], p => p.suck + .8, (b, p, out) => {
    const T = p.suck, n = b.nz(T, t => 500 + 5000 * pow(t / T, 2), .7); b.env(n, t => pow(t / T, 2.4)); b.mix(out, n, .8); const x = b.buf(T); let q = 0; for (let i = 0; i < x.length; i++) { const u = i / x.length; q += TAU * p.pitch * (.4 + 1.8 * u * u) / b.sr; x[i] = sin(q + sin(q * 1.5)) * u * u; } b.mix(out, x, .35);
    b.burst(out, T, 1, .004, 3200, .4, .0002); const y = b.buf(.4); b.sweep(y, 0, 1, p.pitch * 2.2, p.pitch * .3, .025, .04, .0006); b.mix(out, y, .6, T); b.sweep(out, T, .9 * p.thump, 210, 58, .018, .06, .001); if (p.shimmer > .02) for (let i = 0; i < 18 * p.shimmer; i++) b.ping(out, T + b.R() * .22, p.pitch * b.lg(1.4, 5), .12 * b.R(), b.u(.02, .09));
  }, { grit: .2, place: 'hall' });

  add('power', 'gbreak', 'Guard break', 'A shield of energy going to pieces', [['size', 'Size', 0, 1, .5], ['pitch', 'Pitch', 300, 1800, 780, 'Hz', 10], ['shards', 'Shards', 0, 1, .6], ['drop', 'Falling tone', 0, 1, .5]], 1.7, (b, p, out) => {
    const ex = b.buf(1.4); b.click(ex, 0, 1, .0003); b.mix(out, b.modal(ex, [1, 1.53, 2.31, 3.72, 4.9].map((r, i) => ({ f: p.pitch * r * b.u(.99, 1.01), a: 1 / (1 + i * .35), d: .16 / (1 + i * .4) })), t => 1 - .12 * min(1, t * 3)), .75); glass(b, out, { size: p.size, shard: .55, fall: .7, amp: .8 * p.shards + .01, pane: .2, amt: .9 }); b.sweep(out, 0, .5, 260, mixv(70, 42, p.size), .025, .07 + .1 * p.size, .001); if (p.drop > .02) { const x = b.buf(1); let c = 0, m = 0; for (let i = 0; i < x.length; i++) { const t = i / b.sr, f = p.pitch * 1.4 * exp(-t / .22) + 60; c += TAU * f / b.sr; m += TAU * f * .5 / b.sr; x[i] = sin(c + 1.5 * sin(m)) * exp(-t / .2) * min(1, t / .003); } b.mix(out, x, .4 * p.drop); }
  }, { grit: .3, place: 'hall' });

  // ---------- controls that every sound has ----------
  const COMMON = [
    { key: 'dist', name: 'Distance', lo: 1, hi: 2000, unit: 'm', step: 0, log: true, lw: '', hw: '' },
    { key: 'grit', name: 'Grit', lo: 0, hi: 1, unit: '', step: .01, lw: 'clean', hw: 'crushed' },
    { key: 'tune', name: 'Pitch shift', lo: -12, hi: 12, unit: 'st', step: 1, lw: '', hw: '' },
    { key: 'vary', name: 'Difference between takes', lo: 0, hi: 1, unit: '', step: .01, lw: 'twins', hw: 'wild' },
  ];
  const byId = Object.fromEntries(S.map(s => [s.id, s]));
  function defaults(id) { const s = byId[id], p = {}; for (const q of s.params) p[q.key] = q.def; p.dist = s.dist; p.grit = s.grit; p.tune = 0; p.vary = .5; p.place = s.place; return p; }
  function clean(id, given = {}) { const s = byId[id], p = defaults(id); for (const q of s.params.concat(COMMON)) if (Number.isFinite(+given[q.key]) && given[q.key] !== null && given[q.key] !== '') { p[q.key] = clamp(+given[q.key], q.lo, q.hi); } if (PLACES[given.place]) p.place = given.place; return p; }

  // take 0 is the sound exactly as set; every other take leans each setting a little and rolls new dice
  function make(id, given, take = 0, sr = 44100) {
    const s = byId[id]; if (!s) throw new Error('No sound called ' + id);
    const p = clean(id, given), b = new Bench(sr, take * 7919 + id.length * 31 + id.charCodeAt(0) * 131 + id.charCodeAt(1)); const q = { ...p };
    if (take) for (const c of s.params) { if (c.step >= 1 && c.hi - c.lo <= 24) continue; const k = p.vary * .26 * (b.R() * 2 - 1); if (q[c.key] === c.lo && c.lo === 0) continue; q[c.key] = clamp(s.log && s.log.includes(c.key) ? q[c.key] * pow(2, k * 2) : q[c.key] + k * (c.hi - c.lo) * .6, c.lo, c.hi); }
    const dry = typeof s.len === 'function' ? s.len(q) : s.len, pl = PLACES[p.place], loop = !!s.loop, xf = loop ? min(.6, dry * .2) : 0, tail = loop ? 0 : pl.tail;
    let out = b.buf(dry + xf + (loop ? 0 : .05)); s.fn(b, q, out);
    // far away: air eats the top first, and echoes take over
    if (tail) { const y = b.buf(dry + tail); y.set(out.subarray(0, min(out.length, y.length))); out = y; }
    b.shape(out, p.grit);
    if (pl.lp) { b.filt(out, pl.lp, .6, 'lp'); b.filt(out, pl.lp * 2.2, .6, 'lp'); }
    if (pl.v) out = b.verb(out, { ...pl.v, wet: pl.v.wet * (1 + min(1.8, p.dist / 250)) });
    if (p.dist > 12) { const fc = clamp(21000 / (1 + pow(p.dist / 95, .95)), 260, 20000); b.filt(out, fc, .6, 'lp'); if (p.dist > 120) b.filt(out, fc * 1.6, .6, 'lp'); }
    const st = p.tune + (take ? p.vary * 1.1 * (b.R() * 2 - 1) : 0); if (abs(st) > .01) out = resample(out, pow(2, st / 12));
    return { data: finish(b, out, loop, xf, sr), sr, loop, id, take };
  }
  function resample(x, r) { const n = floor((x.length - 3) / r), y = new Float32Array(max(64, n)); for (let i = 0; i < n; i++) { const p = i * r, k = floor(p), f = p - k, a = x[k - 1] || 0, b = x[k], c = x[k + 1], d = x[k + 2] || 0; y[i] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); } return y; }
  function finish(b, x, loop, xf, sr) {
    // no hidden offset or rumble too low to hear, nothing clipped, no click at either end
    let z = 0, y = 0; const a = 1 - TAU * 18 / sr; for (let i = 0; i < x.length; i++) { y = a * (y + x[i] - z); z = x[i]; x[i] = y; }
    if (loop) { const n = min(floor(xf * sr), x.length >> 1), L = x.length - n, o = new Float32Array(L); for (let i = 0; i < L; i++) o[i] = x[i]; for (let i = 0; i < n; i++) { const u = i / n; o[i] = x[i] * sin(u * Math.PI / 2) + x[L + i] * cos(u * Math.PI / 2); } x = o; }
    const m = b.peak(x), th = m * .003; if (!loop) { let s = 0; while (s < x.length && abs(x[s]) < th * 3) s++; s = max(0, s - floor(.0008 * sr)); let e = x.length - 1; while (e > s && abs(x[e]) < th * .5) e--; e = min(x.length, e + floor(.02 * sr)); { const lead = floor(.0006 * sr), y = new Float32Array(max(e, s + 256) - s + lead); y.set(x.subarray(s, min(x.length, max(e, s + 256))), lead); x = y; } const f = min(floor(.03 * sr), x.length >> 2), h = floor(.0004 * sr); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; for (let i = 0; i < h; i++) x[i] *= i / h; }
    const g = .89 / b.peak(x); for (let i = 0; i < x.length; i++) x[i] *= g; return x;
  }

  // ---------- files ----------
  function wav(data, sr, loop) { const ch = Array.isArray(data) ? data : [data], n = ch[0].length, C = ch.length, extra = loop ? 68 : 0, B = new ArrayBuffer(44 + n * 2 * C + extra), v = new DataView(B), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); v.setUint32(4, 36 + n * 2 * C + extra, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, C, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2 * C, true); v.setUint16(32, 2 * C, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2 * C, true); let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < C; c++, o += 2) v.setInt16(o, Math.round(clamp(ch[c][i], -1, 1) * 32767), true);
    if (loop) { w(o, 'smpl'); v.setUint32(o + 4, 60, true); v.setUint32(o + 16, Math.round(1e9 / sr), true); v.setUint32(o + 20, 60, true); v.setUint32(o + 36, 1, true); v.setUint32(o + 48, 0, true); v.setUint32(o + 52, 0, true); v.setUint32(o + 56, n - 1, true); } // loop points, so game engines that read them know it goes round
    return new Uint8Array(B); }
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0; } return t; })();
  function zip(files) { // plain stored zip: [{name, data: Uint8Array | string}]
    const E = new TextEncoder(), parts = [], dir = []; let off = 0; const crc = d => { let c = -1; for (let i = 0; i < d.length; i++) c = crcT[(c ^ d[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; };
    for (const f of files) { const d = typeof f.data === 'string' ? E.encode(f.data) : f.data, n = E.encode(f.name), c = crc(d), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true); parts.push(new Uint8Array(h.buffer), n, d); const q = new DataView(new ArrayBuffer(46)); q.setUint32(0, 0x02014b50, true); q.setUint16(4, 20, true); q.setUint16(6, 20, true); q.setUint16(8, 0x800, true); q.setUint16(14, 0x21, true); q.setUint32(16, c, true); q.setUint32(20, d.length, true); q.setUint32(24, d.length, true); q.setUint16(28, n.length, true); q.setUint32(42, off, true); dir.push(new Uint8Array(q.buffer), n); off += 30 + n.length + d.length; }
    const ds = dir.reduce((s, a) => s + a.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true); const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of all) { out.set(a, o); o += a.length; } return out;
  }
  // loudness of the loudest tenth of a second, in dB below full scale: lets a game even sounds out
  function loud(x, sr) { const w = max(32, floor(.1 * sr)); let s = 0, m = 0; for (let i = 0; i < x.length; i++) { s += x[i] * x[i]; if (i >= w) s -= x[i - w] * x[i - w]; if (s > m) m = s; } return Math.round(100 * log(m / w + 1e-12) / Math.LN10) / 10; }

  const FAMS = [['crash', 'Crash'], ['ship', 'Ships and water'], ['blast', 'Blasts'], ['hit', 'Hits'], ['power', 'Powers']];
  return { sounds: S, byId, fams: FAMS, common: COMMON, places: PLACES, placeKeys: PLACE_KEYS, defaults, clean, make, wav, zip, loud, Bench, version: '1.0' };
});
