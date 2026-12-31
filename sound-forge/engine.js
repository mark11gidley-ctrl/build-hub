'use strict';
// Live engine voice. It is a model, not a clip: cylinders fire in their real order, the pulses travel down each bank's
// pipe, bounce off the open end, go through the muffler and out. It follows engine speed and load sample by sample.
// One file, three uses: a page (window.ForgeEngine), an AudioWorklet (registers 'forge-engine'), and Node (tests, loops).
(function (root) {
  const TAU = Math.PI * 2, { sin, cos, exp, pow, abs, min, max, tanh, floor, sqrt } = Math, clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // firing angles in crank degrees, and which bank (pipe) each firing goes down
  const even = (n, banks = () => 0, cyc = 720) => ({ a: Array.from({ length: n }, (_, i) => i * cyc / n), b: Array.from({ length: n }, (_, i) => banks(i)) });
  const LAYOUTS = {
    single: { name: 'Single', ...even(1) }, twin: { name: '45 degree V-twin', a: [0, 315], b: [0, 1] }, i3: { name: 'Inline 3', ...even(3) }, i4: { name: 'Inline 4', ...even(4) },
    boxer4: { name: 'Boxer 4', a: [0, 180, 360, 540], b: [0, 0, 0, 0], late: [0, .0024, .0004, .0029] }, i5: { name: 'Inline 5', ...even(5) }, i6: { name: 'Inline 6', ...even(6) }, v6: { name: 'V6', ...even(6, i => i & 1) },
    v8: { name: 'V8, cross-plane', ...even(8, i => [0, 1, 1, 0, 1, 0, 0, 1][i]) }, v8f: { name: 'V8, flat-plane', ...even(8, i => i & 1) }, v10: { name: 'V10', ...even(10, i => i & 1) }, v12: { name: 'V12', ...even(12, i => i & 1) },
    ship: { name: 'Two-stroke ship diesel', ...even(6, () => 0, 360), two: 1 }, ev: { name: 'Electric motor', a: [0], b: [0], ev: 1 },
  };
  // [key, name, low, high, unit, step, low word, high word]
  const PARAMS = [['size', 'Cylinder size', .1, 3, 'L', .05], ['pipe', 'Pipe length', .3, 6, 'm', .1], ['muffler', 'Muffler', 0, 1, '', .01, 'straight pipe', 'quiet'], ['intake', 'Intake', 0, 1, '', .01], ['growl', 'Growl', 0, 1, '', .01], ['rough', 'Roughness', 0, 1, '', .01, 'smooth', 'lumpy'], ['mech', 'Engine clatter', 0, 1, '', .01], ['diesel', 'Diesel knock', 0, 1, '', .01], ['turbo', 'Turbo', 0, 1, '', .01], ['pops', 'Pops on lift-off', 0, 1, '', .01], ['idle', 'Idle speed', 60, 2000, 'rpm', 10], ['red', 'Redline', 100, 19000, 'rpm', 100]];
  const BASE = { layout: 'i4', size: .5, pipe: 2.2, muffler: .5, intake: .4, growl: .4, rough: .2, mech: .3, diesel: 0, turbo: 0, pops: .2, idle: 850, red: 6800, inertia: 1, gears: [3.4, 2.1, 1.45, 1.1, .85, .68] };
  const PRESETS = {
    muscle: { name: 'Muscle V8', layout: 'v8', size: .8, pipe: 2.6, muffler: .28, intake: .5, growl: .65, rough: .5, mech: .25, pops: .35, idle: 720, red: 6200, inertia: 1.15 },
    stock: { name: 'Everyday four', layout: 'i4', size: .5, pipe: 3.1, muffler: .78, intake: .3, growl: .3, rough: .12, mech: .32, pops: 0, idle: 780, red: 6500 },
    turbo4: { name: 'Turbo four', layout: 'i4', size: .5, pipe: 2.4, muffler: .42, intake: .5, growl: .45, rough: .2, mech: .3, turbo: .8, pops: .6, idle: 950, red: 7400, inertia: .8 },
    boxer: { name: 'Rally boxer', layout: 'boxer4', size: .6, pipe: 2.5, muffler: .35, intake: .45, growl: .55, rough: .3, mech: .3, turbo: .6, pops: .55, idle: 850, red: 7000, inertia: .85 },
    six: { name: 'Straight six', layout: 'i6', size: .5, pipe: 2.7, muffler: .38, intake: .55, growl: .4, rough: .1, mech: .22, pops: .3, idle: 760, red: 7600, inertia: .85 },
    flat: { name: 'Flat-plane V8', layout: 'v8f', size: .55, pipe: 1.7, muffler: .18, intake: .65, growl: .3, rough: .12, mech: .25, pops: .4, idle: 950, red: 9000, inertia: .6 },
    ten: { name: 'Screaming V10', layout: 'v10', size: .5, pipe: 1.3, muffler: .1, intake: .7, growl: .25, rough: .08, mech: .22, pops: .3, idle: 1000, red: 9400, inertia: .5 },
    twelve: { name: 'V12', layout: 'v12', size: .5, pipe: 1.8, muffler: .22, intake: .6, growl: .25, rough: .05, mech: .18, pops: .25, idle: 880, red: 8900, inertia: .6 },
    chopper: { name: 'V-twin chopper', layout: 'twin', size: .9, pipe: 1.3, muffler: .2, intake: .35, growl: .6, rough: .5, mech: .4, pops: .4, idle: 820, red: 5600, inertia: .9, gears: [3.2, 2.2, 1.6, 1.25, 1] },
    dirt: { name: 'Dirt bike', layout: 'single', size: .45, pipe: 1.1, muffler: .15, intake: .45, growl: .4, rough: .35, mech: .45, pops: .4, idle: 1500, red: 11000, inertia: .35, gears: [2.4, 1.8, 1.45, 1.2, 1] },
    truck: { name: 'Diesel truck', layout: 'i6', size: 2.1, pipe: 4.2, muffler: .5, intake: .4, growl: .6, rough: .25, mech: .5, diesel: .85, turbo: .5, pops: 0, idle: 620, red: 2300, inertia: 2.2, gears: [6, 4.4, 3.3, 2.4, 1.8, 1.35, 1] },
    ship: { name: 'Ship diesel', layout: 'ship', size: 3, pipe: 6, muffler: .62, intake: .3, growl: .8, rough: .25, mech: .45, diesel: .5, turbo: .25, pops: 0, idle: 60, red: 160, inertia: 5, gears: [1] },
    ev: { name: 'Electric', layout: 'ev', size: .5, pipe: 1, muffler: .4, intake: .3, growl: .3, rough: .1, mech: .4, pops: 0, idle: 60, red: 15000, inertia: .5, gears: [1] },
  };

  // exhaust pulse against crank angle: soft at part load, a sharp crack at full load
  const TN = 1024, SPAN = 300, soft = new Float32Array(TN + 1), hard = new Float32Array(TN + 1);
  for (let i = 0; i <= TN; i++) { const d = i / TN * SPAN, f = (r, p) => pow(d / r * exp(1 - d / r), p), e = 1 - pow(i / TN, 4), push = .16 * pow(sin(Math.PI * i / TN), 2); soft[i] = (.75 * f(26, 1.2) + .35 * (1 - exp(-d / 5)) * exp(-d / 20) + push) * e; hard[i] = (1.5 * (1 - exp(-d / 1.6)) * exp(-d / 13) + .22 * f(48, 2) + push * .5) * e; }

  class Core {
    constructor(sr, spec) { this.sr = sr; this.seed = 1234567; this.t = { rpm: 800, load: 0, vol: 1, rate: 1, on: 1 }; this.v = { rpm: 800, load: 0, vol: 0, rate: 1 }; this.trim = 1; this.setSpec(spec || {}); }
    rnd() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; }
    set(o) { for (const k of ['rpm', 'load', 'vol', 'rate', 'on']) if (Number.isFinite(o[k])) this.t[k] = k === 'load' ? clamp(o[k], 0, 1) : k === 'rate' ? clamp(o[k], .02, 4) : k === 'vol' ? clamp(o[k], 0, 4) : max(0, +o[k]); }
    setSpec(o) {
      const s = this.s = { ...BASE, ...o }, y = this.y = LAYOUTS[s.layout] || LAYOUTS.i4, n = y.a.length; this.n = n; this.cyc = y.two ? 360 : 720;
      if (!this.th || this.th.length !== n) { this.th = new Float32Array(n).fill(999); this.A = new Float32Array(n).fill(.3); this.N = new Float32Array(n); this.ca = 0; }
      this.un = Array.from({ length: n }, (_, i) => 1 + (((i * 7 + 3) % 5) / 4 - .5) * (.03 + .45 * s.rough)); this.late = Array.from({ length: n }, (_, i) => (y.late ? y.late[i] : 0) + ((i * 5) % 7) / 7 * .00008);
      if (!this.L0) { this.L0 = [new Float32Array(16384), new Float32Array(16384)]; this.M0 = [new Float32Array(4096), new Float32Array(4096)]; this.w = 0; this.z = new Float64Array(64); this.kn = [0, 0, 0, 0]; this.tick = 0; this.pop = 0; this.spool = 0; this.bov = 0; this.sp = 0; this.fl = 0; this.slow = 0; this.cut = 0; this.ep = [0, 0, 0, 0, 0]; this.pl = 0; this.pb = 0; }
      if (this.quiet !== true) this.level();
    }
    // every engine comes out about as loud as the next one at full load
    level() { const c = Object.create(Core.prototype); c.sr = 16000; c.seed = 99; c.quiet = true; c.t = { rpm: this.s.idle + (this.s.red - this.s.idle) * .55, load: 1, vol: 1, rate: 1, on: 1 }; c.v = { rpm: c.t.rpm, load: 1, vol: 1, rate: 1 }; c.trim = 1; c.setSpec(this.s); const n = this.y.two ? 16000 : 6400, a = new Float32Array(n), b = new Float32Array(n); c.raw = true; c.render(a, b, n); let e = 0, h = 0; for (let i = 0; i < n; i++) { h += (a[i] - h) * .11; if (i >= n >> 2) e += (a[i] - h) * (a[i] - h); } this.trim = clamp(.15 / sqrt(e / (n * .75) + 1e-9), .02, 60); }
    render(L, R, n) {
      const s = this.s, T = this.t, V = this.v, z = this.z, y = this.y, N = this.n, th = this.th, A = this.A, cyc = this.cyc, red = s.red, sr0 = this.sr;
      const k1 = 1 - exp(-n / sr0 / .018), kv = 1 - exp(-1 / sr0 / .02); const r0 = V.rpm; V.rpm += (T.rpm - V.rpm) * k1; const l0 = V.load; V.load += (T.load - V.load) * (1 - exp(-n / sr0 / .03)); V.rate += (T.rate - V.rate) * k1; const on = T.on ? 1 : 0;
      const sr = sr0 / V.rate, rn = V.rpm / red, load = V.load; // slow motion stretches everything, pipes and all
      if (y.ev) return this.electric(L, R, n, sr, on, kv, rn, load);
      const C = 510, line = clamp(2 * s.pipe / C * sr | 0, 8, 16000), lineB = clamp(line * 1.043 | 0, 8, 16000), ch = s.muffler, m1 = clamp((.0011 + .0009 * s.size) * sr | 0, 4, 4000), m2 = clamp(m1 * 1.71 | 0, 5, 4000), refl = -(.66 - .3 * ch), rl = 1 - exp(-TAU * 1500 / sr), fc = 1 - exp(-TAU * min(sr * .4, 9500 * pow(.12, ch) * (.6 + .7 * load)) / sr), hp = 1 - exp(-TAU * (520 + 260 * load) * pow(s.size / .5, -.3) / sr), hpo = 1 - exp(-TAU * 60 / sr), air = 1 - exp(-TAU * 850 / sr), lift2 = 1.5 * (1 - .55 * ch);
      const bw = (f, q) => { const w = TAU * min(f, sr * .4) / sr, r = exp(-w / 2 / q); return [2 * r * cos(w), -r * r, 1 - r]; }, B1 = bw(105 / pow(s.size, .3), 3), B2 = bw(235 / pow(s.size, .25) + rn * 60, 3.4), I1 = bw(270 / pow(s.size, .25) + 260 * rn, 2.2), I2 = bw(900 + 900 * rn, 1.1), K1 = bw(1350 / pow(s.size, .3), 9), K2 = bw(3100 / pow(s.size, .25), 7), T1 = bw(2600, 1);
      const amp = .20 + .80 * pow(load, .75), sharp = load * (.55 + .45 * rn), turb = (.15 + .27 * load) * (.5 + .7 * s.growl) * sqrt(4 / max(4, N)) * (1 - .55 * rn), dtick = exp(-1 / (.0011 * sr)), dpop = exp(-1 / (.012 * sr)), lift = T.load < .06 && l0 > .06, wob = s.rough * max(0, 1 - V.rpm / (s.idle * 2.6));
      this.spool += ((s.turbo > 0 ? load * min(1, rn * 1.7) : 0) - this.spool) * (1 - exp(-n / sr0 * V.rate / (load > .3 ? .45 : .8))); if (T.load < .1 && this.pl >= .1 && this.spool > .3) this.bov = s.turbo * this.spool; if (T.load < .05 && l0 > .3 && this.pb < .5) this.pb = 1; else if (T.load > .1) this.pb = 0; this.pb *= exp(-n / sr0 * V.rate / .55); this.pl = T.load;
      if (V.rpm > red * .996) this.cut = .05 * sr; const dA = T.load < .05 && rn > .28 ? s.pops * min(1, this.pb * 1.6) : 0, noise = z;
      for (let i = 0; i < n; i++) {
        const u = i / n, rpm = (r0 + (V.rpm - r0) * u) * (1 + wob * .07 * this.slow), dg = rpm * 6 / sr; this.slow += (this.rnd() * 40 - this.slow) * .0006; if (this.slow > 1) this.slow = 1; if (this.slow < -1) this.slow = -1; this.ca += dg; if (this.ca >= cyc) this.ca -= cyc; if (this.cut > 0) this.cut--;
        const w = this.rnd(); z[0] += (w - z[0]) * .42; z[1] += (w - z[1]) * .09; let x0 = 0, x1 = 0, suck = 0, big = 0;
        for (let j = 0; j < N; j++) {
          let q = this.ca - y.a[j] - this.late[j] * rpm * 6; q %= cyc; if (q < 0) q += cyc;
          if (q < th[j] - cyc * .5) { // this cylinder's exhaust valve just opened
            const jit = 1 + this.rnd() * (.045 * (1 - .6 * rn) + .32 * s.rough * (1 - .75 * min(1, rn * 2))) ; let a = amp * this.un[j] * jit; if (this.cut > 0 && (j & 1 || N < 3)) a *= .12; if (wob > .02 && this.rnd() > 1 - wob * .22) a *= .3; this.N[j] = 1;
            if (dA && this.rnd() > 1 - dA * .42) { a = 1.5 + 1.1 * abs(this.rnd()); this.N[j] = 3.2; this.pop = max(this.pop, a); } A[j] = a; this.tick = max(this.tick, .5 + .5 * abs(this.rnd())); if (s.diesel) this.kn[0] += s.diesel * (.5 + .5 * load) * (.7 + .5 * abs(this.rnd()));
          }
          th[j] = q;
          if (q < SPAN) { const f = q / SPAN * TN, k = f | 0, fr = f - k, so = soft[k] + (soft[k + 1] - soft[k]) * fr, ha = hard[k] + (hard[k + 1] - hard[k]) * fr, p = (so + (ha - so) * sharp) * A[j], v = p * (1 + turb * this.N[j] * (z[0] * 1.6 + z[1] * .9)); if (y.b[j]) x1 += v; else x0 += v; }
          const g = y.two ? (q + 90) % 360 : (q + 330) % 720; if (g < 200) { const h = sin(g * Math.PI / 200); suck += h * h; }
        }
        // down the pipe and back: the open end returns the wave upside down
        const W = this.w = (this.w + 1) & 16383, P = this.L0, back0 = P[0][(W - line) & 16383], back1 = P[1][(W - lineB) & 16383]; z[2] += (back0 - z[2]) * rl; z[3] += (back1 - z[3]) * rl; const y0 = x0 + refl * z[2], y1 = x1 + refl * z[3]; P[0][W] = y0; P[1][W] = y1;
        const two = N > 5 && y.b.includes(1), a0 = two ? y0 * .8 + y1 * .32 : y0 + y1, a1 = two ? y1 * .8 + y0 * .32 : a0; let oL = this.muff(0, a0, W, m1, m2, ch, fc, hp), oR = two ? this.muff(1, a1, W, m1, m2, ch, fc, hp) : oL; const mid = (oL + oR) * .5;
        const r1 = B1[2] * mid + B1[0] * z[20] + B1[1] * z[21]; z[21] = z[20]; z[20] = r1; const r2 = B2[2] * mid + B2[0] * z[22] + B2[1] * z[23]; z[23] = z[22]; z[22] = r2; const body = (r1 * .4 + r2 * 1.1) * (.2 + s.growl);
        // breathing in, valves and chains, diesel knock, turbo
        const si = (suck * .9 + z[0] * suck * .7 * sqrt(4 / max(4, N))) * load * (.35 + rn), i1 = I1[2] * si + I1[0] * z[24] + I1[1] * z[25]; z[25] = z[24]; z[24] = i1; const i2 = I2[2] * si + I2[0] * z[26] + I2[1] * z[27]; z[27] = z[26]; z[26] = i2; let ex = (i1 * 1.7 + i2 * .9) * s.intake;
        this.tick *= dtick; if (s.mech) { z[4] += (w - z[4]) * .5; ex += (w - z[4]) * this.tick * s.mech * (.10 + .10 * rn); }
        if (s.diesel) { const kk = this.kn[0]; this.kn[0] = 0; const q1 = kk * .16 + K1[0] * z[28] + K1[1] * z[29]; z[29] = z[28]; z[28] = q1; const q2 = kk * .11 + K2[0] * z[30] + K2[1] * z[31]; z[31] = z[30]; z[30] = q2; ex += (q1 + q2) * .55; }
        if (s.turbo) { const f = 900 + 7600 * this.spool; this.sp += f / sr; if (this.sp > 1) this.sp -= 1; ex += sin(TAU * this.sp) * .018 * s.turbo * this.spool * this.spool + (w - z[0]) * .05 * s.turbo * this.spool * load; if (this.bov > .003) { this.fl += 21 / sr; this.bov *= 1 - 4.2 / sr; const h = T1[2] * w + T1[0] * z[32] + T1[1] * z[33]; z[33] = z[32]; z[32] = h; ex += h * this.bov * (.6 + .4 * sin(TAU * this.fl)) * .75; } }
        if (this.pop > .01) { ex += (z[0] * 1.2 + w * .25) * this.pop * .26 * (1 - ch * .6); this.pop *= dpop; }
        this.v.vol += (T.vol * on - this.v.vol) * kv; let l = (oL + body + ex), r = (oR + body + ex); z[40] += (l - z[40]) * hpo; z[41] += (r - z[41]) * hpo; l -= z[40]; r -= z[41]; z[42] += (l - z[42]) * air; z[43] += (r - z[43]) * air; l += (l - z[42]) * lift2; r += (r - z[43]) * lift2;
        if (this.raw) { L[i] = l; R[i] = r; continue; } const g = this.trim * this.v.vol * (1 + 1.1 * (1 - load) * max(0, 1 - rn)); l *= g; r *= g; L[i] = l / (1 + .55 * abs(l)); R[i] = r / (1 + .55 * abs(r)); if (L[i] > .98) L[i] = .98; else if (L[i] < -.98) L[i] = -.98; if (R[i] > .98) R[i] = .98; else if (R[i] < -.98) R[i] = -.98;
      }
    }
    // two chambers and packing: smears each pulse, then takes the edge off
    muff(c, x, W, m1, m2, ch, fc, hp) { const M = this.M0[c], z = this.z, k = 8 + c * 4, w = W & 4095; M[w] = x; const a = M[(w - m1) & 4095], b = M[(w - m2) & 4095], v = x * (1 - .45 * ch) + ch * (.34 * a + .30 * b); z[k] += (v - z[k]) * fc; z[k + 1] += (z[k] - z[k + 1]) * (fc + (1 - fc) * (1 - ch)); z[k + 2] += (z[k + 1] - z[k + 2]) * hp; return (z[k + 1] - z[k + 2] * (.93 - .10 * this.s.growl)) * 1.6; }
    // motor and gear orders, the inverter's switching tone, and no exhaust at all
    electric(L, R, n, sr, on, kv, rn, load) { const s = this.s, T = this.t, V = this.v, z = this.z, f = V.rpm / 60, O = [4, 8, 24, 9.7, 48], a = [.5, .55, .34 * (.4 + s.growl), .7 * s.mech, .16], p = this.ep, m = min(1, V.rpm / 700); for (let i = 0; i < n; i++) { const w = this.rnd(); z[0] += (w - z[0]) * .2; z[5] += (this.rnd() - z[5]) * .0008; let o = 0; for (let k = 0; k < 5; k++) { const h = O[k] * f; p[k] += h * (1 + z[5] * .03) / sr; if (p[k] > 1) p[k] -= floor(p[k]); if (h < sr * .45) o += sin(TAU * p[k]) * a[k] * (.25 + .75 * load) / (1 + h / 5200); } z[6] = (z[6] + (7800 + 5 * f * 4) / sr) % 1; o += sin(TAU * z[6]) * .035 * load * (.5 + s.growl) + z[0] * .12 * rn; V.vol += (T.vol * on - V.vol) * kv; const g = this.raw ? 1 : this.trim * V.vol * m, l = o * g; L[i] = R[i] = this.raw ? o : l / (1 + .55 * abs(l)); } }
  }

  // a simple car around the engine, so a pedal feels like a pedal: free revving, gears, engine braking, limiter
  class Drive {
    constructor(spec) { this.s = { ...BASE, ...spec }; this.rpm = this.s.idle; this.load = 0; this.gear = 0; this.v = 0; this.shift = 0; this.cut = 0; this.inGear = false; }
    step(dt, thr) {
      const s = this.s, span = s.red - s.idle; if (this.cut > 0) this.cut -= dt; if (this.shift > 0) this.shift -= dt; let t = this.cut > 0 || this.shift > 0 ? 0 : thr;
      if (!this.inGear) { this.rpm += (t * span * 1.9 * (1 - .35 * (this.rpm - s.idle) / span) - (1 - t) * (.10 + 1.15 * (this.rpm - s.idle) / span) * span) / s.inertia * dt; }
      else { // speed is measured in "redline in first gear" units
        const G = s.gears, r = G[this.gear] / G[0], top = s.idle * .6; const drag = .010 + .075 * this.v * this.v / (G[0] / G[G.length - 1]) ** 2 * 6; this.v = max(0, this.v + (t * .52 * r - drag - (1 - t) * .11 * r) / s.inertia * dt); const want = max(top, this.v * r * s.red) + (this.v * r * s.red < s.idle * 1.8 ? t * span * .22 : 0); this.rpm += (max(s.idle, want) - this.rpm) * min(1, dt * (this.shift > 0 ? 9 : 16));
        if (this.shift <= 0 && thr > .3 && this.rpm > s.red * .965 && this.gear < G.length - 1) { this.gear++; this.shift = .16 + .1 * s.inertia; } else if (this.shift <= 0 && this.gear > 0 && this.v * G[this.gear - 1] / G[0] < (thr > .7 ? .72 : .42)) { this.gear--; this.shift = .16; }
      }
      if (this.rpm >= s.red) { this.rpm = s.red; if (!this.inGear || this.gear === s.gears.length - 1) this.cut = .055; } if (this.rpm < s.idle) this.rpm = s.idle; this.load += ((t > 0 ? t : 0) - this.load) * min(1, dt * 26); return { rpm: this.rpm, load: this.load, gear: this.gear + 1, speed: this.v };
    }
  }

  // stereo clip of anything you can describe over time: f(t) -> {rpm, load}
  function record(spec, secs, f, sr = 44100) { const c = new Core(sr, spec), n = floor(secs * sr), L = new Float32Array(n), R = new Float32Array(n), B = 128, a = new Float32Array(B), b = new Float32Array(B); c.v.vol = 1; const s0 = f(0); c.set(s0); c.v.rpm = c.t.rpm; c.v.load = c.t.load; for (let k = 0; k < sr * .4; k += B) c.render(a, b, B); for (let i = 0; i < n; i += B) { c.set(f(i / sr)); c.render(a, b, B); const m = min(B, n - i); L.set(a.subarray(0, m), i); R.set(b.subarray(0, m), i); } return [L, R]; }
  // a seamless loop at one speed, a whole number of engine cycles long, for engines like Unity that can't run this file
  function loop(spec, rpm, load, sr = 44100, secs = 1.4) { const s = { ...BASE, ...spec }, y = LAYOUTS[s.layout], per = (y.two ? 60 : 120) / rpm, k = max(1, Math.round(secs / per)), n = Math.round(k * per * sr), x = floor(.06 * sr), [L] = record(s, (n + x) / sr + .01, () => ({ rpm: k * (y.two ? 60 : 120) * sr / n, load }), sr), o = L.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x; o[i] = L[i] * u + L[n + i] * (1 - u); } return o; }

  const api = { Core, Drive, LAYOUTS, PARAMS, PRESETS, BASE, record, loop, version: '1.0' };
  if (typeof registerProcessor === 'function') registerProcessor('forge-engine', class extends AudioWorkletProcessor {
    constructor(o) { super(); this.c = new Core(sampleRate, o.processorOptions && o.processorOptions.spec); this.live = true; this.port.onmessage = ({ data: d }) => { if (d.spec) this.c.setSpec(d.spec); if (d.set) this.c.set(d.set); if (d.stop) this.live = false; }; }
    process(_, [out]) { this.c.render(out[0], out[1] || out[0], out[0].length); return this.live; }
  });
  if (typeof module === 'object' && module.exports) module.exports = api; else root.ForgeEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
