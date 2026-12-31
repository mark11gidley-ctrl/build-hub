/* The four labs and the challenges. No page code in here, so the tests can run all of it in Node. */
(function (root) {
'use strict';
const inNode = typeof module !== 'undefined' && module.exports;
const E = inNode ? require('./engine.js') : root.Engine, WORDS = inNode ? require('./words.js') : root.WORDS;
const { Net, rng, applyStep, slot } = E;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

class Lab {
  constructor(kind, cfg) { this.kind = kind; this.cfg = Object.assign({ act: 'relu', lr: 0.01, batch: 16, opt: 'adam', decay: 0, drop: 0, init: 'good', rule: 'bp', bits: 32, noise: 0 }, cfg);
    this.pins = []; this.seed = 1; }
  rebuild(newSeed) {
    if (newSeed) this.seed = (this.seed * 48271 + 11) % 2147483647;
    this.rand = rng(this.seed + 100);
    this.net = new Net([this.nin(), ...this.cfg.hidden, this.nout()], { act: this.cfg.act, out: this.out, init: this.cfg.init, seed: this.seed });
    this.step = 0; this.pure = true; this.fooled = null; this.copy = undefined; this.blown = 0; this.hist = []; this.every = 1; this.m = null; this.best = Infinity; this.sel = null; this.touched = false; this.onRebuild && this.onRebuild(); this.measure();
  }
  ready() { return true; }
  opts() { return this.cfg; }
  train(k) {
    if (this.blown || !this.ready()) return 0;
    this.net.act = this.cfg.act; if (k && this.cfg.rule !== 'fa') this.pure = false; let i = 0;
    for (; i < k; i++) { const ls = this.one(); this.step++;
      if (!(ls < 1e12)) { this.blown = this.step; i++; break; }
      if (this.step % 50 === 0 && !this.net.finite()) { this.blown = this.step; i++; break; } }
    return i;
  }
  one() { const n = this.fill(); this.net.step(this.bx, this.by, n, this.cfg); /* judge blow-ups on what the batch really cost */
    return this.net.loss(this.net.buf.A[this.net.L], this.by, n); }
  record() { const m = this.m; if (!m) return; const h = this.hist, last = h[h.length - 1];
    if (last && last.s === this.step) { h[h.length - 1] = { s: this.step, tr: m.tr, te: m.te }; return; }
    if (last && this.step - last.s < this.every) return;
    h.push({ s: this.step, tr: m.tr, te: m.te });
    if (h.length > 420) { this.hist = h.filter((_, i) => i % 2 === 0 || i === h.length - 1); this.every = Math.max(2, this.every * 2, Math.ceil(this.step / 420)); } }
  measure() { if (!this.ready()) { this.m = null; return; } this.net.act = this.cfg.act; this.net.read(this.cfg.bits, this.cfg.noise); this.m = this.score(); if (this.m.te < this.best) this.best = this.m.te; this.record(); }
  /* score a set; returns [loss, share right] */
  judge(X, Y, n) { if (!n) return [NaN, NaN]; const P = this.net.forward(X, n), K = this.net.sizes[this.net.L]; let c = 0;
    if (this.out === 'softmax') for (let k = 0; k < n; k++) { let b = 0; for (let j = 1; j < K; j++) if (P[k * K + j] > P[k * K + b]) b = j; if (b === Y[k]) c++; }
    return [this.net.loss(P, Y, n), c / n]; }
  hiddenActs() { return null; } /* {A:[per layer], n} over the training inputs */
  layerInfo() { const net = this.net, h = this.hiddenActs(), out = [];
    for (let l = 1; l <= net.L; l++) { const n = net.sizes[l], info = { l, n, grad: net.grad[l], dead: 0, last: l === net.L };
      if (h && l < net.L) for (let j = 0; j < n; j++) { let live = 0; const A = h.A[l], a0 = A[j], sig = net.act === 'sigmoid', tan = net.act === 'tanh';
        for (let k = 0; k < h.n; k++) { const a = A[k * n + j]; if (sig ? a > 0.01 && a < 0.99 : tan ? Math.abs(a) < 0.99 : net.act === 'relu' ? a > 0 : true) { live = 1; break; } }
        if (!live) info.dead++; }
      out.push(info); }
    return out; }
  clones() { const net = this.net; for (let l = 1; l < net.L; l++) { const n = net.sizes[l], nin = net.sizes[l - 1], w = net.W[l]; if (n < 2) continue; let same = true;
      for (let j = 1; j < n && same; j++) { for (let i = 0; i < nin; i++) if (Math.abs(w[j * nin + i] - w[i]) > 1e-7) { same = false; break; } }
      if (same) return { l, n }; } return null; }
  /* One plain sentence on how it's going, from measured numbers only. */
  diagnose() {
    const net = this.net, m = this.m, L = net.L;
    if (!this.ready()) return { k: 'idle', t: this.needs() };
    if (this.blown) return { k: 'bad', t: `Blew up at step ${this.blown.toLocaleString('en-US')}. The weights ran off to infinity. Lower the learning rate, then restart.` };
    if (!m || this.step < 20) return { k: 'idle', t: this.step ? 'Just started.' : 'Untrained. These are random guesses.' };
    const c = this.clones(); if (c) return { k: 'bad', t: `All ${c.n} neurons in layer ${c.l} are identical clones, so they learn as one.` };
    const info = this.layerInfo();
    for (const f of info) if (!f.last && f.dead && f.dead >= f.n / 2) return { k: 'bad', t: net.act === 'relu' ? `${f.dead} of ${f.n} neurons in layer ${f.l} are dead. They output zero for every example.` : `${f.dead} of ${f.n} neurons in layer ${f.l} are stuck at full output, so almost no error gets through them.` };
    const g1 = info[0].grad, gL = info[L - 1].grad;
    if (L > 2 && g1 > 0 && gL / g1 > 300) return { k: 'bad', t: `Layer 1 gets ${Math.round(gL / g1).toLocaleString('en-US')} times less signal than the last layer, so it barely learns.` };
    if (this.step > 300 && this.chance && m.tr > this.chance() * 0.93) return { k: 'bad', t: 'Stuck. It does no better than guessing.' };
    if (this.step > 200 && m.te === m.te && m.te > 1.6 * this.best && m.te > 1.8 * m.tr && m.te - this.best > 0.02 * (this.chance ? this.chance() : 1)) return { k: 'warn', t: `Memorizing. Loss on unseen data was ${fmt(this.best)} and has climbed to ${fmt(m.te)}.` };
    const h = this.hist; if (h.length > 24) { const a = h.slice(-24, -12), b = h.slice(-12), av = q => q.reduce((s, x) => s + x.tr, 0) / q.length, A = av(a), B = av(b);
      if (B > A * 1.25 && B - A > 0.01) return { k: 'warn', t: 'Loss is jumping around. The steps are too big to settle.' };
      if (B > A * 0.995) return { k: 'ok', t: this.solved() ? 'Got it. There is little left to learn.' : 'Leveled off. This setup has about hit its limit.' }; }
    return this.solved() ? { k: 'ok', t: 'Got it, and still polishing.' } : { k: 'ok', t: 'Learning. Loss is still falling.' };
  }
  solved() { return this.m && this.m.teS > 0.97; }
  summary() { const c = this.cfg, bits = [c.act, c.hidden.length ? c.hidden.join('-') : 'no hidden layer', c.opt + ' ' + fmtLr(c.lr)];
    if (c.batch !== this.defBatch) bits.push('batch ' + (c.batch || 'all')); if (c.decay) bits.push('decay ' + fmtLr(c.decay)); if (c.drop) bits.push('dropout ' + Math.round(c.drop * 100) + '%');
    if (c.init !== 'good') bits.push(c.init + ' start'); if (c.rule === 'fa') bits.push('random feedback'); if (c.bits < 32) bits.push(c.bits + '-bit'); if (c.noise) bits.push('noise ' + Math.round(c.noise * 100) + '%'); return bits.join(', '); }
  setHidden(l, n) { this.cfg.hidden[l - 1] = n; this.net.resize(l, n); if (this.sel && (this.sel.l > this.net.L - 1 || this.sel.j >= this.net.sizes[this.sel.l])) this.sel = null; this.onResize && this.onResize(); this.measure(); }
}
const fmt = v => !(v === v) ? '–' : v >= 100 ? v.toPrecision(3) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toExponential(1);
const fmtLr = v => v >= 1 ? String(+v.toFixed(1)) : String(+v.toPrecision(2));

/* ---------- Shapes: sort colored points ---------- */
const SHAPES = { ring: 'Ring', xor: 'XOR', moons: 'Moons', spiral: 'Spiral', checker: 'Checker', three: 'Three arms' };
const FEATS = { x: ['x', (x, y) => 2 * x], y: ['y', (x, y) => 2 * y], xx: ['x²', (x, y) => 3 * x * x], yy: ['y²', (x, y) => 3 * y * y], xy: ['x·y', (x, y) => 3 * x * y], sx: ['sin x', x => Math.sin(5 * x)], sy: ['sin y', (x, y) => Math.sin(5 * y)] };
class Shapes extends Lab {
  constructor(s) { super('shapes', { hidden: [10, 10], act: 'relu', lr: 0.01, batch: 16 }); this.out = 'softmax'; this.defBatch = 16;
    this.data = { set: 'spiral', n: 240, noise: 0.05, feats: ['x', 'y'] }; this.undo = []; this.seed = 10; this.load(s); if (!this.pts) this.make(); this.rebuild(); }
  load(s) { if (!s) return; Object.assign(this.cfg, s.cfg); Object.assign(this.data, s.data); if (s.pts) this.pts = s.pts.map(p => ({ x: p[0], y: p[1], c: p[2], t: !!p[3] })); }
  save() { return { cfg: this.cfg, data: this.data, pts: this.data.set === 'mine' ? this.pts.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), p.c, p.t ? 1 : 0]) : null }; }
  nin() { return this.data.feats.length; } nout() { return this.K; }
  make() { const { set, n, noise } = this.data, r = rng(this.dataSeed = (this.dataSeed || 40) + 1), P = this.pts = [], g = () => r.gauss() * noise;
    if (set === 'mine') { this.pts = []; this.count(); return; }
    for (let i = 0; i < n; i++) { let x, y, c;
      if (set === 'ring') { c = i % 2; const a = r() * 6.2832, d = c ? 0.68 + 0.2 * r() : 0.38 * Math.sqrt(r()); x = d * Math.cos(a) + g(); y = d * Math.sin(a) + g(); }
      else if (set === 'xor') { x = (0.12 + 0.78 * r()) * (r() < 0.5 ? -1 : 1); y = (0.12 + 0.78 * r()) * (r() < 0.5 ? -1 : 1); c = x * y > 0 ? 1 : 0; x += g(); y += g(); }
      else if (set === 'moons') { c = i % 2; const a = r() * 3.1416; x = c ? 0.3 + 0.55 * Math.cos(a) : -0.3 + 0.55 * -Math.cos(a); y = c ? -0.16 + 0.6 * Math.sin(a) : 0.16 - 0.6 * Math.sin(a); x += g(); y += g(); }
      else if (set === 'checker') { const a = (r() * 4) | 0, b = (r() * 4) | 0; c = (a + b) % 2; x = -0.9 + 0.45 * (a + 0.08 + 0.84 * r()) + g() * 0.5; y = -0.9 + 0.45 * (b + 0.08 + 0.84 * r()) + g() * 0.5; }
      else { const k = set === 'three' ? 3 : 2; c = i % k; const q = r(), a = q * (k === 3 ? 3.6 : 7.2) + c * 6.2832 / k, d = 0.07 + 0.85 * q; x = d * Math.cos(a) + g() * 0.45; y = d * Math.sin(a) + g() * 0.45; }
      P.push({ x: clamp(x, -0.98, 0.98), y: clamp(y, -0.98, 0.98), c, t: i % 10 >= 7 }); }
    this.undo = []; this.count(); }
  count() { this.K = Math.max(2, ...this.pts.map(p => p.c + 1)); this.pack(); }
  pack() { const f = this.data.feats.map(k => FEATS[k][1]), nf = f.length, put = q => { const X = new Float32Array(q.length * nf), Y = new Uint8Array(q.length); q.forEach((p, i) => { Y[i] = p.c; for (let j = 0; j < nf; j++) X[i * nf + j] = f[j](p.x, p.y); }); return { X, Y, n: q.length }; };
    this.tr = put(this.pts.filter(p => !p.t)); this.te = put(this.pts.filter(p => p.t)); }
  edit(fn) { const k = this.K; fn(); this.data.set = 'mine'; this.count(); if (this.K !== k || !this.net) this.rebuild(); else { this.best = Infinity; } }
  add(x, y, c) { this.added = (this.added || 0) + 1; this.edit(() => this.pts.push({ x, y, c, t: this.added % 4 === 0 })); }
  erase(x, y, r) { const keep = this.pts.filter(p => (p.x - x) ** 2 + (p.y - y) ** 2 > r * r); if (keep.length !== this.pts.length) this.edit(() => { this.pts = keep; }); }
  mark() { this.undo.push(this.pts.slice()); if (this.undo.length > 30) this.undo.shift(); }
  back() { const p = this.undo.pop(); if (p) this.edit(() => { this.pts = p; }); }
  ready() { return this.tr.n >= 2 && new Set(this.tr.Y).size >= 2; }
  needs() { return 'Paint at least two colors of points on the field to give it something to sort.'; }
  fill() { const b = this.cfg.batch || this.tr.n, nf = this.nin(); if (!this.bx || this.bx.length !== b * nf || this.by.length !== b) { this.bx = new Float32Array(b * nf); this.by = new Uint8Array(b); }
    for (let k = 0; k < b; k++) { const i = this.cfg.batch ? (this.rand() * this.tr.n) | 0 : k; this.by[k] = this.tr.Y[i]; for (let j = 0; j < nf; j++) this.bx[k * nf + j] = this.tr.X[i * nf + j]; } return b; }
  score() { const a = this.judge(this.tr.X, this.tr.Y, this.tr.n), b = this.judge(this.te.X, this.te.Y, this.te.n); return { tr: a[0], trS: a[1], te: b[0], teS: b[1] }; }
  hiddenActs() { this.net.forward(this.tr.X, this.tr.n); return { A: this.net.ebuf.A, n: this.tr.n }; }
  chance() { return Math.log(this.K); }
  names() { return this.data.feats.map(k => FEATS[k][0]); }
  /* run the whole field through the net; ebuf then holds every neuron's map */
  field(G) { const nf = this.nin(); if (this.gG !== G || this.gF !== this.data.feats.join()) { this.gG = G; this.gF = this.data.feats.join(); this.gX = new Float32Array(G * G * nf); const f = this.data.feats.map(k => FEATS[k][1]);
      for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) for (let j = 0; j < nf; j++) this.gX[(r * G + c) * nf + j] = f[j]((c + 0.5) / G * 2 - 1, 1 - (r + 0.5) / G * 2); }
    this.net.forward(this.gX, G * G); return { A: this.net.ebuf.A, X: this.gX }; }
}

/* ---------- Curve: bend a line to fit a drawing ---------- */
const CURVES = { wave: ['Wave', x => 0.7 * Math.sin(4.5 * x)], step: ['Cliff', x => x < -0.15 ? -0.6 : 0.55], bumps: ['Bumps', x => 0.9 * Math.exp(-(((x + 0.5) / 0.16) ** 2)) - 0.8 * Math.exp(-(((x - 0.35) / 0.2) ** 2))], saw: ['Sawtooth', x => 1.3 * (((x + 1) * 1.5) % 1 - 0.5)], chirp: ['Speeding up', x => 0.65 * Math.sin(3 * (x + 1.25) ** 2.4)] };
class Curve extends Lab {
  constructor(s) { super('curve', { hidden: [10, 10], act: 'tanh', lr: 0.01, batch: 32 }); this.out = 'linear'; this.defBatch = 32; this.data = { set: 'bumps', n: 120, noise: 0.03 };
    if (s) { Object.assign(this.cfg, s.cfg); Object.assign(this.data, s.data); if (s.pts) this.pts = s.pts.map(p => ({ x: p[0], y: p[1], t: !!p[2] })); } if (!this.pts) this.make(); else this.pack(); this.undo = []; this.rebuild(); }
  save() { return { cfg: this.cfg, data: this.data, pts: this.data.set === 'mine' ? this.pts.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), p.t ? 1 : 0]) : null }; }
  nin() { return 1; } nout() { return 1; }
  make() { const { set, n, noise } = this.data, r = rng(this.dataSeed = (this.dataSeed || 7) + 1); this.pts = []; this.undo = []; if (set !== 'mine') for (let i = 0; i < n; i++) { const x = -0.98 + 1.96 * (i + 0.5) / n; this.pts.push({ x, y: clamp(CURVES[set][1](x) + r.gauss() * noise, -1, 1), t: i % 4 === 2 }); } this.pack(); }
  pack() { const put = q => ({ X: Float32Array.from(q, p => p.x * 3), Y: Float32Array.from(q, p => p.y), n: q.length }); this.tr = put(this.pts.filter(p => !p.t)); this.te = put(this.pts.filter(p => p.t)); }
  mark() { this.undo.push([this.pts.slice(), this.data.set]); if (this.undo.length > 30) this.undo.shift(); }
  back() { const p = this.undo.pop(); if (p) { this.pts = p[0]; this.data.set = p[1]; this.pack(); this.best = Infinity; } }
  /* a finger stroke replaces whatever was under it */
  stroke(x0, y0, x1, y1, fresh) { if (fresh && this.data.set !== 'mine') this.pts = []; this.data.set = 'mine'; const a = Math.min(x0, x1), b = Math.max(x0, x1), S = 0.0165;
    const i0 = Math.ceil((a + 1) / S), i1 = Math.floor((b + 1) / S), add = []; for (let i = i0; i <= i1; i++) { const x = i * S - 1, q = b - a < 1e-6 ? 0 : (x - x0) / (x1 - x0); if (x > -0.995 && x < 0.995) add.push({ x, y: clamp(y0 + (y1 - y0) * q, -1, 1), t: i % 4 === 2 }); }
    if (!add.length) return; const lo = add[0].x - S / 2, hi = add[add.length - 1].x + S / 2; this.pts = this.pts.filter(p => p.x < lo || p.x > hi).concat(add); this.pack(); this.best = Infinity; }
  ready() { return this.tr.n >= 3; } needs() { return 'Draw a line across the field with your finger. The net will chase it.'; }
  fill() { const b = this.cfg.batch || this.tr.n; if (!this.bx || this.bx.length !== b) { this.bx = new Float32Array(b); this.by = new Float32Array(b); } for (let k = 0; k < b; k++) { const i = this.cfg.batch ? (this.rand() * this.tr.n) | 0 : k; this.bx[k] = this.tr.X[i]; this.by[k] = this.tr.Y[i]; } return b; }
  /* scores are the typical miss, as a share of the field's height */
  score() { const a = this.judge(this.tr.X, this.tr.Y, this.tr.n)[0], b = this.judge(this.te.X, this.te.Y, this.te.n)[0], s = v => Math.sqrt(2 * v) / 2; return { tr: a, te: b, trS: s(a), teS: s(b) }; }
  chance() { const Y = this.tr.Y; let m = 0, v = 0; for (const y of Y) m += y; m /= Y.length; for (const y of Y) v += (y - m) ** 2; return v / Y.length / 2; }
  solved() { return this.m && this.m.teS < 0.03; }
  hiddenActs() { this.net.forward(this.tr.X, this.tr.n); return { A: this.net.ebuf.A, n: this.tr.n }; }
  names() { return ['x']; }
  field(G) { if (!this.gX || this.gX.length !== G) this.gX = Float32Array.from({ length: G }, (_, i) => (i / (G - 1) * 2 - 1) * 3); this.net.forward(this.gX, G); return { A: this.net.ebuf.A, X: this.gX }; }
}

/* ---------- Handwriting: read digits, or symbols you invent ---------- */
const PX = 196, SIDE = 14;
class Digits extends Lab {
  constructor(s) { super('digits', { hidden: [32], act: 'relu', lr: 0.003, batch: 32 }); this.out = 'softmax'; this.defBatch = 32; this.data = { set: 'mnist', jitter: true, size: 4000 }; this.extra = []; this.mine = { names: ['A', 'B', 'C'], ex: [] };
    if (s) { Object.assign(this.cfg, s.cfg); Object.assign(this.data, s.data); const un = e => ({ x: Float32Array.from(e.x, c => parseInt(c, 16) / 15), y: e.y }); this.extra = (s.extra || []).map(un); if (s.mine) this.mine = { names: s.mine.names, ex: s.mine.ex.map(un) }; } this.input = new Float32Array(PX); this.rebuild(); }
  save() { const pk = e => ({ x: Array.from(e.x, v => Math.round(clamp(v, 0, 1) * 15).toString(16)).join(''), y: e.y }); return { cfg: this.cfg, data: this.data, extra: this.extra.map(pk), mine: { names: this.mine.names, ex: this.mine.ex.map(pk) } }; }
  give(D) { const bin = typeof atob === 'function' ? atob(D.x) : Buffer.from(D.x, 'base64').toString('latin1'), N = D.train + D.test, X = new Float32Array(N * PX); for (let i = 0; i < N; i++) for (let p = 0; p < PX; p++) { const b = bin.charCodeAt(i * 98 + (p >> 1)); X[i * PX + p] = (p & 1 ? b & 15 : b >> 4) / 15; }
    this.D = { X, Y: Uint8Array.from(D.y, Number), tr: D.train, te: D.test }; this.rebuild(); }
  nin() { return PX; } nout() { return this.data.set === 'mnist' ? 10 : this.mine.names.length; }
  labels() { return this.data.set === 'mnist' ? ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] : this.mine.names; }
  /* every fifth drawing of a symbol is kept back as a test */
  split() { const seen = {}, tr = [], te = []; for (const e of this.mine.ex) { const k = seen[e.y] = (seen[e.y] || 0) + 1; (k % 5 === 0 ? te : tr).push(e); } return { tr, te }; }
  ready() { if (this.data.set === 'mnist') return !!this.D; const s = this.split().tr; return new Set(s.map(e => e.y)).size >= 2; }
  needs() { return this.data.set === 'mnist' ? 'Loading the handwriting samples.' : 'Draw a symbol on the pad, then tap which one it is. Give it a few of at least two symbols.'; }
  put(src, off, k, y) { const sh = this.data.jitter, dx = sh ? ((this.rand() * 3) | 0) - 1 : 0, dy = sh ? ((this.rand() * 3) | 0) - 1 : 0, o = k * PX; this.by[k] = y;
    for (let r = 0; r < SIDE; r++) for (let c = 0; c < SIDE; c++) { const a = r - dy, b = c - dx; this.bx[o + r * SIDE + c] = a < 0 || b < 0 || a >= SIDE || b >= SIDE ? 0 : src[off + a * SIDE + b]; } }
  fill() { const b = this.cfg.batch || 256; if (!this.bx || this.by.length !== b) { this.bx = new Float32Array(b * PX); this.by = new Uint8Array(b); } const M = this.data.set === 'mnist', tr = M ? null : this.split().tr, n = M ? Math.min(this.data.size, this.D.tr) : 0;
    for (let k = 0; k < b; k++) { if (M && this.extra.length && this.rand() < 0.15) { const e = this.extra[(this.rand() * this.extra.length) | 0]; this.put(e.x, 0, k, e.y); } else if (M) { const i = (this.rand() * n) | 0; this.put(this.D.X, i * PX, k, this.D.Y[i]); } else { const e = tr[(this.rand() * tr.length) | 0]; this.put(e.x, 0, k, e.y); } } return b; }
  score() { let a, b; if (this.data.set === 'mnist') { const D = this.D, n = Math.min(500, this.data.size); a = this.judge(D.X, D.Y, n); b = this.judge(D.X.subarray(D.tr * PX), D.Y.subarray(D.tr), D.te); const P = this.net.ebuf.A[this.net.L], miss = [];
        for (let k = 0; k < D.te && miss.length < 24; k++) { let w = 0; for (let j = 1; j < 10; j++) if (P[k * 10 + j] > P[k * 10 + w]) w = j; if (w !== D.Y[D.tr + k]) miss.push({ i: D.tr + k, y: D.Y[D.tr + k], g: w }); } this.miss = miss; }
    else { const s = this.split(), pk = q => { const X = new Float32Array(q.length * PX); q.forEach((e, i) => X.set(e.x, i * PX)); return [X, Uint8Array.from(q, e => e.y), q.length]; }; a = this.judge(...pk(s.tr)); b = this.judge(...pk(s.te)); this.miss = []; }
    return { tr: a[0], trS: a[1], te: b[0], teS: b[1] }; }
  hiddenActs() { if (this.data.set !== 'mnist' || !this.D) return null; this.net.forward(this.D.X, 200); return { A: this.net.ebuf.A, n: 200 }; }
  chance() { return Math.log(this.nout()); }
  solved() { return this.m && this.m.teS >= 0.95; }
  guess(x) { const P = this.net.forward(x || this.input, 1); return Array.from(P.subarray(0, this.nout())); }
  teach(x, y) { const e = { x: Float32Array.from(x), y }; if (this.data.set === 'mnist') this.extra.push(e); else this.mine.ex.push(e); this.best = Infinity; }
  /* Push the picture itself downhill toward a wrong answer, using the net's own slopes. */
  fool(x, orig, target) { const net = this.net, g = this.dX || (this.dX = new Float32Array(PX)), keep = net.grad.slice(); net.forward(x, 1, true, 0); const Y = [target]; net.backward(x, Y, 1, { dX: g }); net.grad.set(keep);
    let mx = 0; for (const v of g) mx = Math.max(mx, Math.abs(v)); if (!(mx > 0)) return { p: 0, d: 0 }; for (let i = 0; i < PX; i++) x[i] = clamp(x[i] - 0.02 * g[i] / mx, 0, 1);
    const P = this.guess(x); let d = 0; for (let i = 0; i < PX; i++) d += Math.abs(x[i] - orig[i]); let b = 0; for (let j = 1; j < P.length; j++) if (P[j] > P[b]) b = j; return { p: P[target], top: b, d: d / PX }; }
}

/* ---------- Words: learn to spell, then make words up ---------- */
class Words extends Lab {
  constructor(s) { super('words', { hidden: [64], act: 'tanh', lr: 0.005, batch: 32 }); this.out = 'softmax'; this.defBatch = 32; this.data = { set: 'dinosaurs', ctx: 4, emb: 8, temp: 0.8 }; this.own = ''; if (s) { Object.assign(this.cfg, s.cfg); Object.assign(this.data, s.data); this.own = s.own || ''; } this.prep(); this.rebuild(); }
  save() { return { cfg: this.cfg, data: this.data, own: this.own }; }
  list() { return this.data.set === 'mine' ? Words.clean(this.own) : WORDS[this.data.set]; }
  static clean(t) { return [...new Set(t.toLowerCase().split(/[\n,;]+|\s{2,}/).flatMap(l => l.trim().split(/\s+/)).map(w => w.replace(/[^\p{L}\p{N}'-]/gu, '').slice(0, 24)).filter(w => w.length > 1))].slice(0, 5000); }
  prep() { const all = this.list(), r = rng(5), w = all.slice(); for (let i = w.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [w[i], w[j]] = [w[j], w[i]]; }
    this.words = new Set(all); this.chars = ['·', ...[...new Set(all.join(''))].sort()].slice(0, 60); this.ix = Object.fromEntries(this.chars.map((c, i) => [c, i])); const C = this.data.ctx, cut = all.length >= 20 ? Math.floor(w.length * 0.9) : w.length;
    const put = q => { const X = [], Y = []; for (const a of q) { let c = Array(C).fill(0); for (const ch of [...a, '·']) { const y = this.ix[ch]; if (y === undefined) continue; X.push(...c); Y.push(y); c = c.slice(1); c.push(y); } } return { X: Uint8Array.from(X), Y: Uint8Array.from(Y), n: Y.length }; };
    this.tr = put(w.slice(0, cut)); this.te = put(w.slice(cut)); }
  nin() { return this.data.ctx * this.data.emb; } nout() { return this.chars.length; }
  onRebuild() { const n = this.chars.length * this.data.emb, r = rng(this.seed + 9); this.E = Float32Array.from({ length: n }, () => r.gauss() * (this.cfg.init === 'zero' ? 0 : 0.5)); this.gE = new Float32Array(n); this.sE = slot(n); }
  ready() { return this.tr.n >= 20 && this.words.size >= 4; } needs() { return 'Add at least four words to the list.'; }
  look(src, i, X, k) { const C = this.data.ctx, D = this.data.emb; for (let c = 0; c < C; c++) { const e = src[i * C + c] * D; for (let d = 0; d < D; d++) X[(k * C + c) * D + d] = this.E[e + d]; } }
  one() { const b = this.cfg.batch || 256, C = this.data.ctx, D = this.data.emb, nin = C * D, net = this.net, o = this.cfg; if (!this.bx || this.bx.length !== b * nin) { this.bx = new Float32Array(b * nin); this.dX = new Float32Array(b * nin); } if (!this.by || this.by.length !== b) { this.by = new Uint8Array(b); this.bi = new Int32Array(b); }
    for (let k = 0; k < b; k++) { const i = this.bi[k] = (this.rand() * this.tr.n) | 0; this.by[k] = this.tr.Y[i]; this.look(this.tr.X, i, this.bx, k); }
    net.read(o.bits, o.noise); const P = net.forward(this.bx, b, true, o.drop), ls = net.loss(P, this.by, b); net.backward(this.bx, this.by, b, { rule: o.rule, drop: o.drop, dX: this.dX }); net.update(o);
    this.gE.fill(0); for (let k = 0; k < b; k++) for (let c = 0; c < C; c++) { const e = this.tr.X[this.bi[k] * C + c] * D; for (let d = 0; d < D; d++) this.gE[e + d] += this.dX[(k * C + c) * D + d]; } applyStep(this.E, this.gE, this.sE, { lr: o.lr, opt: o.opt }, net.t); return ls; }
  part(S, cap) { const n = Math.min(cap, S.n), nin = this.nin(); if (!n) return [NaN, NaN]; if (!this.ex || this.ex.length < n * nin) this.ex = new Float32Array(n * nin); for (let k = 0; k < n; k++) this.look(S.X, k, this.ex, k); return this.judge(this.ex, S.Y, n); }
  /* scores are e^loss: how many letters it is choosing between */
  score() { const a = this.part(this.tr, 700)[0], b = this.part(this.te, 700)[0]; return { tr: a, te: b, trS: Math.exp(a), teS: Math.exp(b) }; }
  solved() { return false; }
  hiddenActs() { this.part(this.tr, 200); return { A: this.net.ebuf.A, n: Math.min(200, this.tr.n) }; }
  chance() { return Math.log(this.chars.length); }
  next(prefix, temp) { const C = this.data.ctx, c = Uint8Array.from([...Array(C).fill(0), ...[...prefix].map(h => this.ix[h] || 0)].slice(-C)), X = this.sx && this.sx.length === this.nin() ? this.sx : (this.sx = new Float32Array(this.nin())); this.look(c, 0, X, 0); const P = Array.from(this.net.forward(X, 1).subarray(0, this.nout()));
    if (temp) { let s = 0; for (let j = 0; j < P.length; j++) s += P[j] = Math.pow(P[j], 1 / temp); for (let j = 0; j < P.length; j++) P[j] /= s; } return P; }
  write(prefix, rand) { let w = prefix || ''; for (let i = 0; i < 22; i++) { const P = this.next(w, this.data.temp); let r = rand(), j = 0; while (j < P.length - 1 && (r -= P[j]) > 0) j++; if (!(P[j] >= 0) || j === 0) break; w += this.chars[j]; } return w; }
  copied(n) { const r = this.crand || (this.crand = rng(3)); let c = 0; for (let i = 0; i < n; i++) if (this.words.has(this.write('', r))) c++; return c / n; }
  map2() { /* the letters' learned positions, flattened to 2D (first two principal directions) */
    const D = this.data.emb, n = this.chars.length, M = new Float64Array(D); for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) M[d] += this.E[i * D + d] / n; const dirs = [];
    for (let q = 0; q < 2; q++) { let v = this.pc && this.pc[q] && this.pc[q].length === D ? this.pc[q].slice() : Array.from({ length: D }, (_, d) => Math.sin(d * 3 + q + 1)); for (let it = 0; it < 12; it++) { const nv = new Array(D).fill(0); for (let i = 0; i < n; i++) { let s = 0; for (let d = 0; d < D; d++) s += (this.E[i * D + d] - M[d]) * v[d]; for (let d = 0; d < D; d++) nv[d] += s * (this.E[i * D + d] - M[d]); } if (q) { let s = 0; for (let d = 0; d < D; d++) s += nv[d] * dirs[0][d]; for (let d = 0; d < D; d++) nv[d] -= s * dirs[0][d]; } const L = Math.hypot(...nv) || 1; v = nv.map(x => x / L); } dirs.push(v); }
    this.pc = dirs; return this.chars.map((ch, i) => { let a = 0, b = 0; for (let d = 0; d < D; d++) { const e = this.E[i * D + d] - M[d]; a += e * dirs[0][d]; b += e * dirs[1][d]; } return { ch, x: a, y: b }; }); }
}

/* ---------- Challenges: each one is checked against the live net ---------- */
const pc = v => v === v ? Math.round(v * 100) + '%' : '–', sum = a => a.reduce((s, x) => s + x, 0);
const set = (lab, cfg, data) => { Object.assign(lab.cfg, { act: 'relu', lr: 0.01, batch: 16, opt: 'adam', decay: 0, drop: 0, init: 'good', rule: 'bp', bits: 32, noise: 0 }, cfg); if (data) Object.assign(lab.data, data); if (lab.make) lab.make(); if (lab.prep) lab.prep(); if (lab.pack) lab.pack(); lab.rebuild(true); };
const stock = (L, s) => L.data.set === s && L.data.n >= 200, two = L => L.data.feats.join() === 'x,y';
const CH = [
  { id: 'xor', lab: 'shapes', t: 'XOR on a budget', d: 'Sort XOR to 95% on unseen points with 3 hidden neurons or fewer in total, using only x and y.', why: 'With no hidden layer the net can only draw one straight cut, and XOR needs at least two.',
    go: L => set(L, { hidden: [2] }, { set: 'xor', n: 240, noise: 0.03, feats: ['x', 'y'] }), ok: L => stock(L, 'xor') && two(L) && sum(L.cfg.hidden) <= 3 && L.m.teS >= 0.95, now: L => L.data.set !== 'xor' ? 'Not on XOR' : !two(L) ? 'Extra inputs are on' : `${pc(L.m.teS)} with ${sum(L.cfg.hidden)} neurons` },
  { id: 'spiral', lab: 'shapes', t: 'Untangle the spiral', d: 'Reach 95% on unseen spiral points using only x and y.', why: 'The first layer cuts the field into strips and the next one glues them into arms, so depth does the work.',
    go: L => set(L, { hidden: [4], lr: 0.003 }, { set: 'spiral', n: 240, noise: 0.05, feats: ['x', 'y'] }), ok: L => stock(L, 'spiral') && two(L) && L.m.teS >= 0.95, now: L => L.data.set !== 'spiral' ? 'Not on the spiral' : !two(L) ? 'Extra inputs are on' : pc(L.m.teS) + ' unseen' },
  { id: 'boom', lab: 'any', t: 'Blow it up', d: 'Make any net’s weights run off to infinity.', why: 'Each step overshot the valley by more than the last one, so the error fed on itself.',
    go: null, ok: L => L.blown > 0, now: L => 'Loss ' + fmt(L.m.tr) },
  { id: 'clones', lab: 'shapes', t: 'Clone army', d: 'Get a layer of 4 or more neurons that are all identical, after 100 steps of real training.', why: 'Neurons that start equal get equal corrections forever. Random starting weights are what let them specialize.',
    go: null, ok: L => { const c = L.clones(); return L.step >= 100 && c && c.n >= 4; }, now: L => { const c = L.clones(); return c ? `${c.n} clones, step ${L.step}` : 'No clones'; } },
  { id: 'dead', lab: 'shapes', t: 'Gravedigger', d: 'Train a ReLU net with 8 or more hidden neurons until at least half of them are dead.', why: 'One huge step can push a neuron’s output below zero everywhere. ReLU then gives it no slope, so nothing can bring it back.',
    go: null, ok: L => L.cfg.act === 'relu' && L.step > 20 && !L.blown && sum(L.cfg.hidden) >= 8 && sum(L.layerInfo().map(f => f.dead)) >= sum(L.cfg.hidden) / 2 && !L.net.kill.some(k => k && k.some(v => v)), now: L => L.net.kill.some(k => k && k.some(v => v)) ? 'Switched-off neurons don’t count' : `${sum(L.layerInfo().map(f => f.dead))} of ${sum(L.cfg.hidden)} dead` },
  { id: 'heart', lab: 'shapes', t: 'Learn it by heart', d: 'Get 98% or more on the training points and 75% or less on the unseen ones, with at least 12 unseen points.', why: 'Too many weights and too few noisy points: it was cheaper to memorize than to find the rule.',
    go: null, ok: L => L.data.set !== 'mine' && L.te.n >= 12 && L.m.trS >= 0.98 && L.m.teS <= 0.75, now: L => L.data.set === 'mine' ? 'Use a preset shape' : `${pc(L.m.trS)} trained, ${pc(L.m.teS)} unseen` },
  { id: 'bit', lab: 'shapes', t: 'One-bit brain', d: 'Reach 90% on the spiral with every weight stored in a single bit.', why: 'Each weight can only say plus or minus. Enough of them voting together still follow the arms.',
    go: L => set(L, { hidden: [4], bits: 1 }, { set: 'spiral', n: 240, noise: 0.05, feats: ['x', 'y'] }), ok: L => stock(L, 'spiral') && two(L) && L.cfg.bits === 1 && L.m.teS >= 0.9, now: L => L.data.set !== 'spiral' ? 'Not on the spiral' : L.cfg.bits !== 1 ? 'Weights aren’t 1-bit' : pc(L.m.teS) + ' unseen' },
  { id: 'nobp', lab: 'shapes', t: 'No backprop', d: 'Reach 95% on the moons with random feedback and two hidden layers.', why: 'The error came back through fixed random weights, and the forward weights slowly lined up with them.',
    go: L => set(L, { hidden: [2, 2], rule: 'fa', lr: 0.001 }, { set: 'moons', n: 240, noise: 0.06, feats: ['x', 'y'] }), ok: L => stock(L, 'moons') && L.cfg.rule === 'fa' && L.cfg.hidden.length >= 2 && L.step >= 100 && L.pure && L.m.teS >= 0.95, now: L => L.data.set !== 'moons' ? 'Not on the moons' : L.cfg.rule !== 'fa' ? 'Backprop is on' : !L.pure ? 'Restart it: backprop touched this net' : pc(L.m.teS) + ' unseen' },
  { id: 'trace', lab: 'curve', t: 'Trace my line', d: 'Draw your own line across at least 80% of the field and get the net within 2% of it.', why: 'Every neuron adds one bend. Your line used up as many as it had corners.',
    go: L => { L.mark(); set(L, { hidden: [2], act: 'tanh', lr: 0.003, batch: 32 }, { set: 'mine' }); }, ok: L => L.data.set === 'mine' && L.pts.length >= 95 && L.m.teS <= 0.02, now: L => L.data.set !== 'mine' ? 'Draw your own line first' : L.m ? `Covers ${Math.min(100, Math.round(L.pts.length / 1.2))}%, misses by ${(L.m.teS * 100).toFixed(1)}%` : 'Nothing drawn yet' },
  { id: 'read', lab: 'digits', t: 'Read the mail', d: 'Read 95% of the 1,000 unseen digits.', why: 'Shifting the pictures around while training stops it from leaning on exact pixels.',
    go: L => set(L, { hidden: [12], lr: 0.0003, batch: 32 }, { set: 'mnist', jitter: false, size: 4000 }), ok: L => L.data.set === 'mnist' && L.m.teS >= 0.95, now: L => L.data.set !== 'mnist' ? 'Not on digits' : (L.m.teS * 100).toFixed(1) + '% unseen' },
  { id: 'fool', lab: 'digits', t: 'Fool the machine', d: 'Take a digit your net reads right and nudge the pixels until it’s sure (80%) it’s something else, changing them by less than 6% on average. The net must score 90% or better.', why: 'The slopes that teach the net also say exactly which pixels hurt it most.',
    go: null, ok: L => L.data.set === 'mnist' && L.fooled && L.fooled.right && L.fooled.p >= 0.8 && L.fooled.d < 0.06 && L.m.teS >= 0.9, now: L => L.fooled ? `Pixels changed ${(L.fooled.d * 100).toFixed(1)}%, ${pc(L.fooled.p)} sure` : 'Not tried yet' },
  { id: 'ghost', lab: 'words', t: 'Ghostwriter', d: 'On dinosaurs, get the guess on unseen words down to 6.2 letters while under 25% of its words are copies.', why: 'It picked up how the names are built instead of storing the list.',
    go: L => set(L, { hidden: [16], act: 'tanh', lr: 0.0005, batch: 32 }, { set: 'dinosaurs', ctx: 1, emb: 8, temp: 0.8 }), ok: L => L.data.set === 'dinosaurs' && L.data.temp <= 1 && L.m.teS <= 6.2 && L.copy !== undefined && L.copy < 0.25, now: L => L.data.set !== 'dinosaurs' ? 'Not on dinosaurs' : `${L.m.teS.toFixed(1)} letters, ${pc(L.copy)} copied` }
];
/* which challenges does this lab satisfy right now? */
const passed = L => L.m || L.blown ? CH.filter(c => (c.lab === 'any' || c.lab === L.kind) && (L.blown ? c.id === 'boom' : c.id !== 'boom' && c.ok(L))).map(c => c.id) : [];
const api = { Shapes, Curve, Digits, Words, SHAPES, CURVES, FEATS, CH, passed, fmt, fmtLr, clamp, pc };
if (inNode) module.exports = api; else root.Labs = api;
})(typeof self !== 'undefined' ? self : this);
