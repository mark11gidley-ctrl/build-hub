// Every note and hit is worked out here from maths. No recordings, no samples, nothing to license.
// renderMusic() writes a track to fit an edit: the plan says where the build, the silence, the drop and the end are.
export const STYLES = {
  siege:   { name: 'Siege',   bpm: 92,  note: 'War drums, low brass, strings that will not stop' },
  neon:    { name: 'Neon',    bpm: 114, note: 'Synths, big gated snare, night driving' },
  breaker: { name: 'Breaker', bpm: 172, note: 'Drum and bass, growling low end, fast cuts' },
  phonk:   { name: 'Phonk',   bpm: 140, note: 'Cowbell, blown-out 808, street racing' },
};
const TAU = Math.PI * 2;
export const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

class Desk {
  constructor(sec, sr) {
    this.sr = sr; this.n = Math.ceil(sec * sr);
    const two = () => [new Float32Array(this.n), new Float32Array(this.n)];
    this.dry = two(); this.pump = two(); this.verb = two(); this.echo = two();   // pump = ducks under the kick
    this.kicks = [];
  }
  // adds one mono voice to a bus: f(i, t) gives the sample
  put(t, dur, f, { g = 1, pan = 0, bus = 'dry', rv = 0, ec = 0 } = {}) {
    const a = Math.round(t * this.sr), n = Math.min(Math.ceil(dur * this.sr), this.n - a); if (a < 0 || n <= 0) return;
    const [L, R] = this[bus], [vL, vR] = this.verb, [eL, eR] = this.echo, gl = g * Math.cos((pan + 1) * Math.PI / 4) * 1.414, gr = g * Math.sin((pan + 1) * Math.PI / 4) * 1.414, sr = this.sr;
    for (let i = 0; i < n; i++) { const v = f(i, i / sr), l = v * gl, r = v * gr, k = a + i; L[k] += l; R[k] += r; if (rv) { vL[k] += l * rv; vR[k] += r * rv } if (ec) { eL[k] += l * ec; eR[k] += r * ec } }
  }
}
const lp1 = (sr, f) => { let y = 0, a = 1 - Math.exp(-TAU * f / sr); return x => y += (x - y) * a };
// state variable filter whose cutoff can move while it runs
const svf = (sr, q = .7) => { let a = 0, b = 0; const k = 1 / q; const o = { l: 0, b: 0, h: 0 }; return (x, f) => { const g = Math.tan(Math.PI * Math.min(f, sr * .45) / sr), d = 1 / (1 + g * (g + k)), v1 = (a + g * (x - b)) * d, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o.l = v2; o.b = v1; o.h = x - k * v1 - v2; return o } };
const saw = (sr, f, ph) => { const d = f / sr; return m => { const dt = d * (m || 1); ph += dt; if (ph >= 1) ph -= 1; let v = 2 * ph - 1; if (ph < dt) { const x = ph / dt; v -= x + x - x * x - 1 } else if (ph > 1 - dt) { const x = (ph - 1) / dt; v -= x * x + x + x + 1 } return v } };

function kit(D, R) {
  const sr = D.sr, K = {};
  K.kick = (t, v = 1, { f0 = 165, f1 = 47, len = .42, drv = 1.8, duck = 1, tick = .9 } = {}) => { let p = 0; const n = lp1(sr, 6000); D.put(t, len, (i, u) => { const f = f1 + (f0 - f1) * Math.exp(-u * 34); p += TAU * f / sr; return Math.tanh((Math.sin(p) * Math.exp(-u * 7.5) + n(R() * 2 - 1) * Math.exp(-u * 260) * tick) * drv) * Math.min(1, (len - u) * 60) }, { g: .86 * v }); if (duck) D.kicks.push([t, v * duck]) };
  K.snare = (t, v = 1, { body = 186, len = .26, gate = 0, bright = 1 } = {}) => { let p = 0; const h = svf(sr, .8), l = lp1(sr, 9500 * bright); D.put(t, len + gate, (i, u) => { p += TAU * body * (1 + .6 * Math.exp(-u * 60)) / sr; const no = l(h(R() * 2 - 1, 1500).h), e = gate ? (u < gate ? .8 * Math.exp(-u * 3) : .8 * Math.exp(-gate * 3) * Math.exp(-(u - gate) * 60)) : Math.exp(-u * 17); return Math.tanh((Math.sin(p) * Math.exp(-u * 22) * .9 + no * e * 1.1) * 1.5) }, { g: .56 * v, rv: gate ? .3 : .16 }) };
  K.clap = (t, v = 1) => { const f = svf(sr, 1.6); D.put(t, .3, (i, u) => { const e = u < .03 ? Math.exp(-(u % .01) * 260) : Math.exp(-(u - .03) * 18); return f(R() * 2 - 1, 1500).b * e * 1.6 }, { g: .62 * v, rv: .25 }) };
  K.hat = (t, v = 1, len = .045, pan = .15) => { const f = svf(sr, 1); D.put(t, len * 5, (i, u) => f(R() * 2 - 1, 8200).h * Math.exp(-u / len), { g: .2 * v, pan }) };
  K.drum = (t, v = 1, f = 72, len = 1.1, pan = 0) => { let p = 0; const l = lp1(sr, 900 + 1600 * v); D.put(t, len, (i, u) => { p += TAU * f * (1 + 1.1 * Math.exp(-u * 26)) / sr; return Math.tanh((Math.sin(p) * Math.exp(-u * 4.6) + Math.sin(p * 1.59) * Math.exp(-u * 11) * .35 + l(R() * 2 - 1) * Math.exp(-u * 48) * 1.5) * 1.7) }, { g: .62 * v, pan, rv: .34 }) };
  K.stick = (t, v = 1, pan = 0) => { const f = svf(sr, 3); D.put(t, .12, (i, u) => f(R() * 2 - 1, 2300).b * Math.exp(-u * 60) * 2.4, { g: .3 * v, pan, rv: .3 }) };
  K.boom = (t, v = 1, len = 3.4) => { let p = 0; const l = lp1(sr, 340); D.put(t, len, (i, u) => { p += TAU * (27 + 58 * Math.exp(-u * 5)) / sr; return Math.tanh((Math.sin(p) * 1.3 + l(R() * 2 - 1) * Math.exp(-u * 9) * 3) * 1.6 * Math.exp(-u * 1.25)) * Math.min(1, (len - u) * 3) }, { g: .8 * v, rv: .22 }) };
  K.crash = (t, v = 1, len = 2.4) => { for (const pan of [-.6, .6]) { const f = svf(sr, .7); D.put(t, len, (i, u) => f(R() * 2 - 1, 5200 - 1500 * Math.min(1, u)).h * Math.exp(-u * 2.3), { g: .17 * v, pan, rv: .3 }) } };
  K.suck = (t1, len, v = 1) => { for (const pan of [-.7, .7]) { const f = svf(sr, .9); D.put(t1 - len, len, (i, u) => { const x = u / len; return f(R() * 2 - 1, 900 + 6500 * x * x).b * Math.pow(x, 3.2) }, { g: .55 * v, pan, rv: .2 }) } };
  K.riser = (t0, t1, v = 1, root = 45) => { const len = t1 - t0, f = svf(sr, 1.2), a = saw(sr, hz(root + 12), 0), b = saw(sr, hz(root + 12) * 1.011, .4), g = svf(sr, 2); let tr = 0; D.put(t0, len, (i, u) => { const x = u / len, no = f(R() * 2 - 1, 350 + 7500 * x * x).b * x * x; tr += (3 + 17 * x * x) / sr; const m = Math.pow(2, x * x * 1.6), s = g((a(m) + b(m)) * .5, 260 + 4200 * x * x).l * x * (.62 + .38 * Math.sin(TAU * tr)); return no * .7 + s * .75 }, { g: .5 * v, rv: .25 }) };
  K.fall = (t, len = 1.6, v = 1) => { const f = svf(sr, 1.4); D.put(t, len, (i, u) => f(R() * 2 - 1, 5200 * Math.exp(-u * 2.4) + 90).b * Math.exp(-u * 2), { g: .4 * v, rv: .3 }) };
  // low brass blast: stacked saws that open up and choke
  K.braam = (t, m, len = 1.9, v = 1) => { for (const [q, dt, pan] of [[0, 1, -.5], [0, 1.006, .5], [7, .997, -.25], [12, 1.003, .25], [-12, 1, 0], [12.08, .994, 0]]) { const s = saw(sr, hz(m + q) * dt, R()), f = svf(sr, 1.1); D.put(t, len, (i, u) => { const e = Math.min(1, u * 26) * Math.exp(-Math.max(0, u - len * .35) * 3.4 / len) * Math.min(1, (len - u) * 14); return Math.tanh(f(s(1 - .03 * Math.exp(-u * 18)), 130 + 1700 * Math.exp(-u * 1.7) * Math.min(1, u * 9)).l * 2.7) * e }, { g: .21 * v, pan, rv: .3, bus: 'dry' }) } };
  K.pad = (t, len, notes, { v = 1, c0 = 500, c1 = 900, at = .4, rl = .5, det = .007, bus = 'pump' } = {}) => { for (const m of notes) for (const [d, pan] of [[-1, -.8], [-.35, .5], [.4, -.4], [1, .8]]) { const s = saw(sr, hz(m) * (1 + d * det), R()), f = svf(sr, .8); D.put(t, len + rl, (i, u) => { const e = Math.min(1, u / at) * (u > len ? Math.max(0, 1 - (u - len) / rl) : 1); return f(s(1), c0 + (c1 - c0) * Math.min(1, u / len)).l * e }, { g: .072 * v, pan, bus, rv: .3 }) } };
  K.pluck = (t, m, len = .2, { v = 1, c = 2600, q = 1.6, pan = 0, ec = .3, rv = .15, w = 0 } = {}) => { const s = saw(sr, hz(m), R()), s2 = saw(sr, hz(m) * 1.006, R()), f = svf(sr, q); D.put(t, len + .15, (i, u) => { const x = w ? Math.sign(s(1) + .1) : s(1); return f((x + s2(1)) * .5, 140 + c * Math.exp(-u * 9 / Math.max(.12, len))).l * Math.min(1, u * 500) * Math.exp(-u * 2.6 / len) }, { g: .32 * v, pan, bus: 'pump', ec, rv }) };
  K.bow = (t, m, len, v = 1, pan = 0) => { const s = saw(sr, hz(m), R()), s2 = saw(sr, hz(m) * 1.008, R()), f = svf(sr, 1.2), l = lp1(sr, 3200); D.put(t, len + .06, (i, u) => { const e = Math.min(1, u * 90) * Math.exp(-u * 3.2 / len) * Math.min(1, (len + .06 - u) * 50); return f(l((s(1) + s2(1)) * .6 + (R() - .5) * .25 * Math.exp(-u * 70)), 700 + 2600 * v * Math.exp(-u * 8)).l * e }, { g: .3 * v, pan, rv: .34 }) };
  K.bass = (t, m, len, { v = 1, c = 700, growl = 0, drv = 2.2, sub = .8 } = {}) => { const a = saw(sr, hz(m), R()), b = saw(sr, hz(m) * 1.012, R()), c3 = saw(sr, hz(m) * .991, R()), f = svf(sr, 1.3); let p = 0, w = 0; D.put(t, len + .03, (i, u) => { p += TAU * hz(m - (m > 40 ? 12 : 0)) / sr; w += growl / sr; const cc = c * (growl ? .45 + .75 * (.5 + .5 * Math.sin(TAU * w)) : .35 + .65 * Math.exp(-u * 7)); return (Math.tanh(f((a(1) + b(1) + c3(1)) * .45, 90 + cc).l * drv) * .62 + Math.sin(p) * sub * .55) * Math.min(1, u * 300) * Math.min(1, (len + .03 - u) * 40) }, { g: .42 * v, bus: 'pump' }) };
  K.sub808 = (t, m, len, v = 1, from = 0) => { let p = 0; D.put(t, len, (i, u) => { const f = hz(m + from * Math.exp(-u * 16)) * (1 + 2.4 * Math.exp(-u * 60)); p += TAU * f / sr; return Math.tanh(Math.sin(p) * 3.6 * Math.exp(-u * 1.6)) * Math.min(1, (len - u) * 40) }, { g: .52 * v }) };
  K.bell = (t, m, v = 1, pan = 0) => { let a = 0, b = 0; const f = svf(sr, 2.2), h = hz(m); D.put(t, .42, (i, u) => { a += h / sr; b += h * 1.483 / sr; const x = (a % 1 < .5 ? 1 : -1) + (b % 1 < .5 ? 1 : -1) * .8; return Math.tanh(f(x, h * 2.4).b * 1.5) * (Math.exp(-u * 26) * .6 + Math.exp(-u * 8) * .55) }, { g: .3 * v, pan, ec: .2, rv: .14 }) };
  K.lead = (t, m, len, v = 1) => { for (const [d, pan] of [[1, -.35], [1.007, .35], [.5, 0]]) { const s = saw(sr, hz(m) * d, R()), f = svf(sr, 1); let vib = 0; D.put(t, len + .12, (i, u) => { vib += 5.4 / sr; const e = Math.min(1, u * 70) * (u > len ? Math.max(0, 1 - (u - len) / .12) : 1); return f(s(1 + .006 * Math.sin(TAU * vib) * Math.min(1, u * 3)), 900 + 3400 * Math.exp(-u * 3)).l * e }, { g: .17 * v, pan, bus: 'pump', ec: .35, rv: .22 }) } };
  return K;
}

function space(D, bpm) {   // echo in time with the track, then one shared room
  const { sr, n } = D, [eL, eR] = D.echo, [vL, vR] = D.verb, d = Math.round(60 / bpm * .75 * sr), fl = lp1(sr, 3600), fr = lp1(sr, 3600);
  for (let i = d; i < n; i++) { const l = fl(eR[i - d]) * .46, r = fr(eL[i - d]) * .46; eL[i] += l; eR[i] += r; vL[i] += l * .25; vR[i] += r * .25 }
  const out = [new Float32Array(n), new Float32Array(n)], C = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116], A = [225, 556, 441, 341], k = sr / 44100;
  for (let c = 0; c < 2; c++) {
    const x = D.verb[c], y = out[c], sp = c * 23;
    for (const cl of C) { const N = Math.round((cl + sp) * k), b = new Float32Array(N); let p = 0, lp = 0; for (let i = 0; i < n; i++) { const o = b[p]; lp = o * .72 + lp * .28; b[p] = x[i] * .05 + lp * .86; y[i] += o; if (++p === N) p = 0 } }
    for (const al of A) { const N = Math.round((al + sp) * k), b = new Float32Array(N); let p = 0; for (let i = 0; i < n; i++) { const o = b[p], v = y[i]; y[i] = o - v; b[p] = v + o * .5; if (++p === N) p = 0 } }
  }
  return out;
}

const SCALE = [0, 2, 3, 5, 7, 8, 10];

// plan: {bpm, beats, sec:[{k,b0,b1}], cards:[beat], seed, style}
export async function renderMusic(plan, { sr = 48000, tick = async () => {} } = {}) {
  const { bpm, style, sec, beats, tail = 2.2 } = plan, B = 60 / bpm, D = new Desk(beats * B + tail, sr), R = rng(plan.seed + 7), K = kit(D, R), T = b => b * B;
  if (style === 'fx') { K.pad = K.braam = K.kick = K.snare = () => {} }   // only the booms and risers, to sit under someone's own track
  const root = 26 + Math.floor(R() * 5) + (style === 'neon' ? 2 : 0), deg = (d, o = 0) => root + 12 * o + SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const prog = [[0, 5, 2, 6], [0, 5, 3, 4], [0, 3, 5, 6]][Math.floor(R() * 3)], chord = (bar, o = 3) => { const d = prog[bar % 4]; return [deg(d, o), deg(d + 2, o), deg(d + 4, o)] };
  const S = n => sec.filter(s => s.k === n), slow = bpm < 120 ? 1 : 2;   // fast styles are felt at half speed
  const riff = Array.from({ length: 8 }, () => [0, 0, 2, 4, 3, 7, 6][Math.floor(R() * 7)]);
  let done = 0; const step = async () => { await tick(++done / (sec.length + 3)) };

  for (const s of sec) {
    const n = s.b1 - s.b0, bars = Math.ceil(n / 4), t0 = T(s.b0), t1 = T(s.b1), len = t1 - t0;
    if (s.k === 'open') {
      K.boom(t0 + .02, .42); K.pad(t0, len, [deg(0, 2), deg(4, 2)], { v: 1.5, c0: 170, c1: 480, at: 1.2, rl: .3, bus: 'dry' });
      for (let b = 0; b < n; b += 2 * slow) { K.kick(T(s.b0 + b), .5, { f0: 90, f1: 38, len: .5, drv: 1.2, tick: .04 }); K.kick(T(s.b0 + b) + .26, .32, { f0: 80, f1: 36, len: .5, drv: 1.1, tick: .04 }) }   // a heartbeat
      if (style === 'neon') for (let i = 0; i < n * 2; i++) K.pluck(T(s.b0 + i / 2), chord(i >> 3, 4)[i % 3], .24, { v: .3 + .3 * i / (n * 2), c: 500 + 900 * i / (n * 2), pan: i % 2 ? .4 : -.4 });
      if (style === 'phonk') for (let b = 0; b < n; b += 4) riff.slice(0, 4).forEach((r, i) => K.bell(T(s.b0 + b + i * .75), deg(r, 4), .28, i % 2 ? .3 : -.3));
      if (style === 'siege') for (let b = 4 * (bars > 1); b < n; b++) K.bow(T(s.b0 + b), deg(0, 3), B * .9, .35, -.3);
      if (style === 'breaker') K.riser(t0, t1, .35, root + 12);
      K.suck(t1, Math.min(1.4, len * .4), .7);
    }
    if (s.k === 'build') {
      const end = s.gap ? s.b1 - s.gap : s.b1, m = end - s.b0;
      K.boom(t0, .75, 2.4); K.riser(t0 + len * .25, T(end), 1, root + 12); K.suck(T(end), Math.min(1.6, m * B * .5), .9);
      for (let b = 0; b < m; b++) {
        const x = b / m, bar = b >> 2;
        if (style === 'siege') { for (let q = 0; q < 4; q++) K.bow(T(s.b0 + b + q / 4), deg([0, 0, 2, 0, 0, 4, 3, 2][(b * 4 + q) % 8] + prog[bar % 4] * 0, 3), B * .22, .5 + .5 * x, q % 2 ? .3 : -.3); if (b % 2 === 0 || x > .5) K.drum(T(s.b0 + b), .5 + .4 * x, 66); if (x > .5) K.stick(T(s.b0 + b + .5), .8) ; if (b % 4 === 0) K.braam(T(s.b0 + b), deg(prog[bar % 4], 1), B * 2.6, .55 + .3 * x) }
        if (style === 'neon') { for (let q = 0; q < 4; q++) K.pluck(T(s.b0 + b + q / 4), chord(bar, 4)[(b * 4 + q) % 3] + (q === 3 ? 12 : 0), .16, { v: .5 + .3 * x, c: 900 + 3600 * x, pan: q % 2 ? .45 : -.45 }); K.kick(T(s.b0 + b), .8); K.bass(T(s.b0 + b + .5), deg(prog[bar % 4], 1), B * .4, { v: .7, c: 300 + 900 * x }) }
        if (style === 'breaker') { for (let q = 0; q < 2; q++) K.hat(T(s.b0 + b + q / 2), .5 + .5 * x); if (b % 4 === 0) { K.kick(T(s.b0 + b), .9); K.pad(T(s.b0 + b), B * 4, chord(bar, 3), { v: 1.1, c0: 300 + 900 * x, c1: 700 + 2600 * x, at: .05, rl: .1 }) } if (b % 4 === 2) K.snare(T(s.b0 + b), .6) }
        if (style === 'phonk') { K.bell(T(s.b0 + b), deg(riff[b % 8], 4), .7, 0); if (R() < .6) K.bell(T(s.b0 + b + .5), deg(riff[(b + 3) % 8], 4), .5, .3); if (b % 4 === 0) K.sub808(T(s.b0 + b), deg(prog[bar % 4], 1), B * 3, .55); for (let q = 0; q < 2; q++) K.hat(T(s.b0 + b + q / 2), .6) }
      }
      // the roll that tightens into the silence
      const roll = Math.min(m, 4 * slow); let b = 0; while (b < roll) { const x = b / roll, d = x < .5 ? .5 : x < .78 ? .25 : .125; (style === 'siege' ? (a, v) => K.drum(a, v, 92 + 40 * x, .5, x % .5 - .25) : (a, v) => K.snare(a, v, { len: .12 }))(T(end - roll + b) + 0, .22 + .5 * x); b += d * slow }
      if (s.gap) K.boom(T(end) + .01, .35, Math.max(.5, s.gap * B));
    }
    if (s.k === 'drop' || s.k === 'drop2') {
      const up = s.k === 'drop2' ? 1 : 0; K.boom(t0, 1.05, 2.8); K.crash(t0, 1); K.fall(t0, 1.4, .6);
      for (let b = 0; b < n; b++) {
        const bar = b >> 2, q = b % 4, t = b2 => T(s.b0 + b + b2), last = b === n - 1; if (b && b % 16 === 0) K.crash(t(0), .8);
        if (style === 'siege') {
          const pat = [[1, 0, .5, .35], [.8, 0, 0, .5], [1, 0, .6, 0], [.75, .4, .6, .7]][q]; pat.forEach((v, i) => v && K.drum(t(i / 4), v, i % 2 ? 96 : 62, 1, i % 2 ? .35 : -.2)); if (q % 2 === 0) K.kick(t(0), .8, { len: .6, f1: 40 });
          for (let i = 0; i < 4; i++) K.bow(t(i / 4), deg([0, 4, 3, 4, 0, 5, 4, 2][(b * 4 + i) % 8], 3 + (up && i % 2 ? 1 : 0)), B * .22, .85, i % 2 ? .4 : -.4);
          if (q === 0) { K.braam(t(0), deg(prog[bar % 4], 1), B * 2.9, 1); K.pad(t(0), B * 4, chord(bar, 3), { v: 1.3, c0: 900, c1: 1500, at: .05, rl: .2 }) } if (q === 3 && up) K.braam(t(0), deg(prog[bar % 4] + 1, 1), B * .9, .8); K.stick(t(.5), .9, .2); if (up) K.stick(t(.75), .7, -.3);
          if (up) K.lead(t(0), deg([7, 9, 8, 6][q] + (bar % 2 ? 0 : -2), 3), B * .95, .8);
        }
        if (style === 'neon') {
          K.kick(t(0), 1); if (q % 2) K.snare(t(0), 1, { gate: .15 }); for (let i = 0; i < 4; i++) { K.hat(t(i / 4), i === 2 ? 1 : .45, i === 2 ? .09 : .03); K.bass(t(i / 4), deg(prog[bar % 4], 1) + (i % 2 ? 12 : 0), B * .22, { v: .95, c: 900 + 700 * up }) }
          if (q === 0) K.pad(t(0), B * 4, chord(bar, 4), { v: 1.5, c0: 1800 + 900 * up, c1: 2600 + 1500 * up, at: .02, rl: .08 }); const mel = [7, null, 9, 8, 7, 4, null, 6][(b * 2) % 8], mel2 = [null, 6, null, 7, null, 5, 4, null][(b * 2 + 1) % 8]; if (mel !== null) K.lead(t(0), deg(mel, 3 + up * 0), B * .5, .95); if (mel2 !== null) K.lead(t(.5), deg(mel2, 3), B * .45, .9);
        }
        if (style === 'breaker') {
          const h = b % 8; if (h === 0 || h === 5) K.kick(t(h === 5 ? 0 : 0), 1); if (h === 2) K.kick(t(.5), .85); if (h === 2 || h === 6) K.snare(t(0), 1.05, { bright: 1.3 }); if (h === 3 || h === 7) K.snare(t(.5), .28); for (let i = 0; i < 2; i++) K.hat(t(i / 2), i ? .9 : .6, i && up ? .08 : .035);
          if (h % 4 === 0) K.bass(t(0), deg(prog[(b >> 3) % 4], 1), B * 1.4, { v: 1, c: 1100, growl: 1 / (B * (up ? .5 : 1)), drv: 3.2 }); if (h % 4 === 2) K.bass(t(0), deg(prog[(b >> 3) % 4], 1) + (h === 6 ? 3 : 0), B * 1.7, { v: 1, c: 1900, growl: 1 / (B * (h === 6 ? .333 : .5)), drv: 3.6 });
          if (h === 0) K.pad(t(0), B * 7.8, chord(b >> 3, 3), { v: .8 + .5 * up, c0: 1300, c1: 2200, at: .02, rl: .1 }); if (up && b % 2 === 0) K.lead(t(0), deg([7, 9, 11, 8][(b >> 1) % 4], 3), B * 1.6, .7);
        }
        if (style === 'phonk') {
          const h = b % 8; if (h === 0 || h === 3 || h === 5) { K.kick(t(h === 3 ? .5 : 0), 1); K.sub808(t(h === 3 ? .5 : 0), deg(prog[(b >> 3) % 4], 1), B * (h === 0 ? 2.6 : 1.8), 1, h === 5 ? 7 : 0) } if (h % 4 === 2) { K.clap(t(0), 1); K.snare(t(0), .6) } const tri = up && h % 4 === 3; for (let i = 0; i < (tri ? 6 : 2); i++) K.hat(t(i / (tri ? 6 : 2)), .8, .035);
          K.bell(t(0), deg(riff[b % 8], 4), 1, -.15); if (b % 8 !== 3) K.bell(t(.5), deg(riff[(b * 3 + 1) % 8], 4 + (up && b % 2)), .75, .25); if (h === 0) K.pad(t(0), B * 8, [deg(prog[(b >> 3) % 4], 2), deg(prog[(b >> 3) % 4] + 4, 2)], { v: 1.1, c0: 500, c1: 900, at: .02, rl: .1 });
        }
        if (last) K.suck(t1, .7, .8);
      }
    }
    if (s.k === 'calm') {
      K.boom(t0, .9, 3); K.fall(t0, 2, .5); K.pad(t0, len, chord(1, 3), { v: 1.6, c0: 1300, c1: 300, at: .02, rl: .4, bus: 'dry' });
      if (style === 'phonk') [0, 1.5, 3].forEach((b, i) => b < n && K.bell(T(s.b0 + b), deg(riff[i], 4), .35, 0)); else [0, 1, 2, 3].forEach((b, i) => b * slow < n && K.pluck(T(s.b0 + b * slow), chord(1, 4)[i % 3] + (i === 3 ? 12 : 0), .7, { v: .5, c: 1500, ec: .5, rv: .5 }));
      K.riser(t1 - Math.min(len * .6, 2.4), t1, .8, root + 12); K.suck(t1, Math.min(1.2, len * .5), 1);
    }
    if (s.k === 'end') {
      K.boom(t0, 1.15, 4.5); K.crash(t0, 1.1, 3.4); K.braam(t0, deg(0, 1), 3, style === 'siege' ? 1.15 : .75); K.pad(t0, Math.max(1, len - .6), [deg(0, 3), deg(4, 3), deg(7, 3)], { v: 1.5, c0: 2200, c1: 260, at: .01, rl: 1.6, bus: 'dry' });
      if (s.sub) K.drum(T(s.b0 + s.sub), .85, 60, 1.6);
    }
    await step();
  }
  for (const c of plan.cards || []) K.boom(T(c), .55, 1.6);
  const wet = space(D, bpm); await step();
  // everything on the pump bus dips when the kick lands
  const env = new Float32Array(D.n).fill(1), hold = B * .55; for (const [t, v] of D.kicks) { const a = Math.round(t * sr), m = Math.round(hold * sr); for (let i = 0; i < m && a + i < D.n; i++) { const g = 1 - .72 * v * Math.pow(1 - i / m, 1.6); if (g < env[a + i]) env[a + i] = g } }
  const L = D.dry[0], Rr = D.dry[1]; for (let i = 0; i < D.n; i++) { L[i] += (D.pump[0][i] + D.echo[0][i] * .5) * env[i] + wet[0][i]; Rr[i] += (D.pump[1][i] + D.echo[1][i] * .5) * env[i] + wet[1][i] }
  // lifted so the hits still read on a phone speaker, which plays nothing below about 300 Hz
  const [body, bite, air] = { siege: [1.35, 3.3, 2.4], neon: [1.1, 1.6, 1.15], breaker: [1.45, 2.9, 1.5], phonk: [1.7, 2.6, 1.8], fx: [1.2, 2, 1.5] }[style] || [1, 1, 1];
  for (const c of [L, Rr]) { const a = lp1(sr, 380), b = lp1(sr, 1700), d = lp1(sr, 6500); for (let i = 0; i < D.n; i++) { const x = c[i], l = a(x), m = b(x), h = d(x); c[i] = l + (m - l) * body + (h - m) * bite + (x - h) * air } }
  master([L, Rr], sr, .2); await step();
  return { sr, ch: [L, Rr] };
}

// level it, then a limiter that sees peaks coming, so it is loud without crackling
export function master(ch, sr, rms = .2, ceil = .89) {
  const n = ch[0].length, W = Math.round(sr * .4), lv = []; for (let i = 0; i + W <= n; i += W) { let e = 0; for (let k = 0; k < W; k += 4) e += ch[0][i + k] ** 2 + ch[1][i + k] ** 2; lv.push(Math.sqrt(e / (W / 2))) }
  lv.sort((a, b) => b - a); const loud = lv[Math.floor(lv.length * .2)] || 0; const g = loud > 1e-4 ? Math.min(rms / loud, 12) : 1, look = Math.round(sr * .004), rel = 1 - Math.exp(-1 / (sr * .09));
  const pk = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.abs(ch[0][i]), b = Math.abs(ch[1][i]); pk[i] = (a > b ? a : b) * g }
  let cur = 1; const q = new Int32Array(n); let h = 0, t = 0; const out = new Float32Array(n);
  for (let i = 0; i < n + look; i++) { if (i < n) { while (t > h && pk[q[t - 1]] <= pk[i]) t--; q[t++] = i } const o = i - look; if (o < 0) continue; while (q[h] < o) h++; const p = pk[q[h]], want = p > ceil ? ceil / p : 1; cur = want < cur ? cur + (want - cur) * .06 : cur + (want - cur) * rel; out[o] = Math.min(cur, pk[o] > 0 ? Math.max(ceil / pk[o], 0) : 1, 1) }
  for (const c of ch) for (let i = 0; i < n; i++) c[i] *= g * out[i];
}

// ---- the person's own track: find its pulse and its biggest lift
export function readTrack(ch, sr) {
  const n = ch[0].length, hop = Math.round(sr / 100), F = Math.floor(n / hop), en = new Float32Array(F), low = new Float32Array(F), l = lp1(sr, 160); let p = 0;
  for (let f = 0; f < F; f++) { let a = 0, b = 0; for (let k = 0; k < hop; k++, p++) { const v = (ch[0][p] + (ch[1] || ch[0])[p]) * .5, w = l(v); a += v * v; b += w * w } en[f] = Math.sqrt(a / hop); low[f] = Math.sqrt(b / hop) }
  const on = new Float32Array(F); for (let f = 2; f < F; f++) on[f] = Math.max(0, en[f] - en[f - 2]) + 1.6 * Math.max(0, low[f] - low[f - 2]);
  let best = [0, 120]; for (let bpm = 70; bpm <= 180; bpm += .5) { const lag = 6000 / bpm; let c = 0; for (let f = 0; f + lag * 4 + 1 < F; f += 1) { const o = on[f]; if (o > 0) c += o * (on[Math.round(f + lag)] + .6 * on[Math.round(f + lag * 2)] + .4 * on[Math.round(f + lag * 4)]) } c *= Math.exp(-.5 * ((Math.log2(bpm / 122)) / .55) ** 2); if (c > best[0]) best = [c, bpm] }
  const bpm = best[1], lag = 6000 / bpm; let ph = [0, 0]; for (let o = 0; o < lag; o += .5) { let c = 0; for (let f = o; f < F; f += lag) c += on[Math.round(f)] || 0; if (c > ph[0]) ph = [c, o] }
  // where the four seconds after are loudest against the four before, on a beat
  let drop = [0, ph[1]]; const cum = new Float64Array(F + 1); for (let f = 0; f < F; f++) cum[f + 1] = cum[f] + en[f] + low[f]; for (let f = ph[1]; f < F - 400; f += lag) { const i = Math.round(f), a = Math.max(0, i - 400), up = (cum[i + 400] - cum[i]) / 400, dn = i - a > 40 ? (cum[i] - cum[a]) / (i - a) : up; const near = (cum[Math.min(F, i + 45)] - cum[i]) / 45 - (i > 47 ? (cum[i - 2] - cum[i - 47]) / 45 : 0), s = (up - dn) + .15 * up + .7 * near; if (s > drop[0]) drop = [s, f] }
  return { bpm, first: ph[1] / 100, drop: drop[1] / 100, dur: n / sr };
}
