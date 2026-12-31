/* The training engine: a small neural net written out in full, no libraries.
   Used by the page (window.Engine) and by the Node tests (module.exports). */
(function (root) {
'use strict';

function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.gauss = () => { let u = 0; while (u === 0) u = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * f()); };
  return f;
}
const NOISE = new Float32Array(65536);
{ const r = rng(77); for (let i = 0; i < NOISE.length; i++) NOISE[i] = r.gauss(); }

const erfish = z => { const a = Math.abs(z), t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return z < 0 ? -y : y; };
/* f = the squash, d = its slope given (z, f(z)) */
const ACT = {
  relu:    { f: z => z > 0 ? z : 0, d: z => z > 0 ? 1 : 0 },
  leaky:   { f: z => z > 0 ? z : 0.1 * z, d: z => z > 0 ? 1 : 0.1 },
  gelu:    { f: z => 0.5 * z * (1 + erfish(z * Math.SQRT1_2)), d: z => 0.5 * (1 + erfish(z * Math.SQRT1_2)) + z * 0.3989422804 * Math.exp(-z * z / 2) },
  tanh:    { f: Math.tanh, d: (z, a) => 1 - a * a },
  sigmoid: { f: z => 1 / (1 + Math.exp(-z)), d: (z, a) => a * (1 - a) },
  sine:    { f: Math.sin, d: z => Math.cos(z) },
  linear:  { f: z => z, d: () => 1 }
};

/* One optimizer step on one array of numbers. */
function applyStep(w, g, st, o, t) {
  const n = w.length, lr = o.lr, l2 = o.decay || 0;
  if (o.opt === 'adam') {
    const c1 = 1 - Math.pow(0.9, t), c2 = 1 - Math.pow(0.999, t), k = lr * Math.sqrt(c2) / c1;
    for (let i = 0; i < n; i++) { const gi = g[i];
      const m = st.m[i] = 0.9 * st.m[i] + 0.1 * gi, v = st.v[i] = 0.999 * st.v[i] + 0.001 * gi * gi;
      w[i] -= k * m / (Math.sqrt(v) + 1e-8) + lr * l2 * w[i]; }
  } else if (o.opt === 'momentum') {
    for (let i = 0; i < n; i++) { const m = st.m[i] = 0.9 * st.m[i] + g[i]; w[i] -= lr * (m + l2 * w[i]); }
  } else for (let i = 0; i < n; i++) w[i] -= lr * (g[i] + l2 * w[i]);
}
const slot = n => ({ m: new Float32Array(n), v: new Float32Array(n) });

class Buf { /* activations for a batch, layer by layer */
  constructor(sizes, cap) { this.cap = cap; this.A = sizes.map((s, i) => i ? new Float32Array(s * cap) : null);
    this.Z = sizes.map((s, i) => i ? new Float32Array(s * cap) : null); this.D = sizes.map((s, i) => i ? new Float32Array(s * cap) : null); }
}

class Net {
  /* sizes: [inputs, hidden..., outputs]; out: 'softmax' or 'linear' */
  constructor(sizes, o) {
    this.sizes = sizes.slice(); this.act = o.act || 'relu'; this.out = o.out || 'softmax';
    this.init = o.init || 'good'; this.rand = rng(o.seed || 1); this.t = 0; this.L = sizes.length - 1;
    this.W = [null]; this.b = [null]; this.B = [null]; this.kill = [null];
    for (let l = 1; l <= this.L; l++) this._make(l);
    this._scratch();
  }
  _std(l) { const nin = this.sizes[l - 1], nout = this.sizes[l];
    if (this.init === 'zero') return 0; if (this.init === 'tiny') return 0.001; if (this.init === 'huge') return 3;
    if (this.act === 'sine' && l === 1 && nin <= 8) return 2.5;
    const relu = this.act === 'relu' || this.act === 'leaky' || this.act === 'gelu';
    return l === this.L ? Math.sqrt(1 / nin) * 0.5 : relu ? Math.sqrt(2 / nin) : Math.sqrt(2 / (nin + nout)); }
  _make(l) { const nin = this.sizes[l - 1], n = this.sizes[l], s = this._std(l), w = new Float32Array(n * nin), B = new Float32Array(n * nin);
    for (let i = 0; i < w.length; i++) { w[i] = this.rand.gauss() * s; B[i] = this.rand.gauss() * Math.sqrt(1 / nin); }
    const b = new Float32Array(n);
    if (l < this.L && this.init === 'good' && nin <= 8) for (let i = 0; i < n; i++) b[i] = (this.rand() * 2 - 1) * 0.5;
    this.W[l] = w; this.b[l] = b; this.B[l] = B; this.kill[l] = new Uint8Array(n); }
  _scratch() {
    this.gW = this.W.map(w => w && new Float32Array(w.length)); this.gb = this.b.map(w => w && new Float32Array(w.length));
    this.sW = this.W.map(w => w && slot(w.length)); this.sb = this.b.map(w => w && slot(w.length));
    this.eW = this.W.slice(); this.buf = null; this.ebuf = null; this.grad = new Float32Array(this.L + 1); this.t = 0;
  }
  /* Grow or shrink one hidden layer while keeping every other weight as it was. */
  resize(l, n) {
    const old = this.sizes[l]; if (n === old) return; const keep = Math.min(n, old);
    const pw = this.W[l], pb = this.b[l], pB = this.B[l], pk = this.kill[l], nw = this.W[l + 1], nB = this.B[l + 1], nk = this.kill[l + 1], nb = this.b[l + 1];
    const nin = this.sizes[l - 1], nout = this.sizes[l + 1];
    this.sizes[l] = n; this._make(l); this._make(l + 1);
    for (let i = 0; i < keep * nin; i++) { this.W[l][i] = pw[i]; this.B[l][i] = pB[i]; }
    for (let i = 0; i < keep; i++) { this.b[l][i] = pb[i]; this.kill[l][i] = pk[i]; }
    for (let j = 0; j < nout; j++) for (let i = 0; i < keep; i++) { this.W[l + 1][j * n + i] = nw[j * old + i]; this.B[l + 1][j * n + i] = nB[j * old + i]; }
    this.b[l + 1] = nb; this.kill[l + 1] = nk; this._scratch();
  }
  /* The weights as the "hardware" reads them: rounded to a few bits, or read with noise. */
  read(bits, noise) {
    for (let l = 1; l <= this.L; l++) {
      const w = this.W[l]; if (!(bits < 32) && !(noise > 0)) { this.eW[l] = w; continue; }
      let e = this.eW[l]; if (e === w || !e || e.length !== w.length) e = this.eW[l] = new Float32Array(w.length);
      let mx = 0, mean = 0; for (let i = 0; i < w.length; i++) { const a = Math.abs(w[i]); if (a > mx) mx = a; mean += a; } mean /= w.length;
      if (bits === 1) for (let i = 0; i < w.length; i++) e[i] = w[i] >= 0 ? mean : -mean;
      else if (bits < 32) { const q = (1 << (bits - 1)) - 1, s = mx / q || 1; for (let i = 0; i < w.length; i++) e[i] = Math.round(w[i] / s) * s; }
      else e.set(w);
      if (noise > 0) { let p = (this.rand() * 65536) | 0; const k = noise * mx; for (let i = 0; i < w.length; i++) e[i] += k * NOISE[p++ & 65535]; }
    }
  }
  /* X holds n rows of inputs. Returns the output activations (n rows). */
  forward(X, n, train, drop) {
    let B = train ? this.buf : this.ebuf;
    if (!B || B.cap < n) { B = new Buf(this.sizes, Math.max(n, 16)); if (train) this.buf = B; else this.ebuf = B; }
    let prev = X; const hid = ACT[this.act];
    for (let l = 1; l <= this.L; l++) {
      const nin = this.sizes[l - 1], no = this.sizes[l], w = this.eW[l], b = this.b[l], A = B.A[l], Z = B.Z[l], kill = this.kill[l], last = l === this.L, f = last ? ACT.linear.f : hid.f;
      for (let k = 0; k < n; k++) { const xo = k * nin, ao = k * no;
        for (let j = 0; j < no; j++) { let s = b[j]; const wo = j * nin;
          for (let i = 0; i < nin; i++) s += w[wo + i] * prev[xo + i];
          Z[ao + j] = s; A[ao + j] = !last && kill[j] ? 0 : f(s); }
        if (last && this.out === 'softmax') { let m = -Infinity, t = 0; for (let j = 0; j < no; j++) if (A[ao + j] > m) m = A[ao + j];
          for (let j = 0; j < no; j++) t += A[ao + j] = Math.exp(A[ao + j] - m); for (let j = 0; j < no; j++) A[ao + j] /= t; }
        if (train && drop > 0 && !last) { const q = 1 / (1 - drop); for (let j = 0; j < no; j++) A[ao + j] = this.rand() < drop ? 0 : A[ao + j] * q; }
      }
      prev = A;
    }
    return prev;
  }
  loss(P, Y, n) { const no = this.sizes[this.L]; let s = 0;
    if (this.out === 'softmax') for (let k = 0; k < n; k++) s -= Math.log(Math.max(P[k * no + Y[k]], 1e-12)); /* NaN stays NaN */
    else { for (let i = 0; i < n * no; i++) { const d = P[i] - Y[i]; s += d * d; } s /= 2; }
    return s / n; }
  /* Backpropagation after forward(X, n, true). rule 'fa' sends the error back through
     fixed random weights instead of the real ones (feedback alignment). dX, if given, gets dLoss/dInput. */
  backward(X, Y, n, o) {
    const B = this.buf, L = this.L, no = this.sizes[L], P = B.A[L], D = B.D[L], d = ACT[this.act].d, fa = o && o.rule === 'fa';
    if (this.out === 'softmax') for (let k = 0; k < n; k++) for (let j = 0; j < no; j++) D[k * no + j] = (P[k * no + j] - (Y[k] === j ? 1 : 0)) / n;
    else for (let i = 0; i < n * no; i++) D[i] = (P[i] - Y[i]) / n;
    for (let l = L; l >= 1; l--) {
      const nin = this.sizes[l - 1], m = this.sizes[l], dl = B.D[l], gw = this.gW[l], gb = this.gb[l], prev = l > 1 ? B.A[l - 1] : X;
      gw.fill(0); gb.fill(0);
      for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) { const e = dl[k * m + j]; if (e === 0) continue; gb[j] += e;
        const go = j * nin, po = k * nin; for (let i = 0; i < nin; i++) gw[go + i] += e * prev[po + i]; }
      let s = 0; for (let i = 0; i < gw.length; i++) s += gw[i] * gw[i]; const r = Math.sqrt(s / gw.length);
      this.grad[l] = this.grad[l] ? this.grad[l] * 0.9 + r * 0.1 : r;
      const dp = l > 1 ? B.D[l - 1] : o && o.dX; if (!dp) continue;
      const w = fa && l > 1 ? this.B[l] : this.eW[l], Zp = l > 1 ? B.Z[l - 1] : null, kill = this.kill[l - 1];
      for (let k = 0; k < n; k++) { const po = k * nin; for (let i = 0; i < nin; i++) dp[po + i] = 0;
        for (let j = 0; j < m; j++) { const e = dl[k * m + j]; if (e === 0) continue; const wo = j * nin; for (let i = 0; i < nin; i++) dp[po + i] += e * w[wo + i]; }
        if (Zp) for (let i = 0; i < nin; i++) { const a = prev[po + i]; /* a dropped or killed neuron passes nothing back */
          if (kill[i]) { dp[po + i] = 0; continue; }
          if (o && o.drop > 0) { if (a === 0) { dp[po + i] = 0; continue; } const q = 1 - o.drop; dp[po + i] *= d(Zp[po + i], a * q) / q; }
          else dp[po + i] *= d(Zp[po + i], a); }
      }
    }
  }
  update(o) { this.t++; for (let l = 1; l <= this.L; l++) { applyStep(this.W[l], this.gW[l], this.sW[l], o, this.t);
      applyStep(this.b[l], this.gb[l], this.sb[l], { lr: o.lr, opt: o.opt }, this.t); } }
  /* One full training step on one batch. Returns that batch's loss. */
  step(X, Y, n, o) {
    this.read(o.bits || 32, o.noise || 0); const P = this.forward(X, n, true, o.drop || 0), ls = this.loss(P, Y, n);
    this.backward(X, Y, n, o); this.update(o); return ls;
  }
  finite() { for (let l = 1; l <= this.L; l++) { const w = this.W[l]; for (let i = 0; i < w.length; i++) if (!(Math.abs(w[i]) < 1e15)) return false; } return true; }
  count() { let c = 0; for (let l = 1; l <= this.L; l++) c += this.W[l].length + this.b[l].length; return c; }
  revive(l, j) { const nin = this.sizes[l - 1], s = this._std(l) || 0.5; for (let i = 0; i < nin; i++) { this.W[l][j * nin + i] = this.rand.gauss() * s; }
    this.b[l][j] = 0; this.kill[l][j] = 0; }
  damage(share) { for (let l = 1; l <= this.L; l++) { const w = this.W[l]; let s = 0; for (const v of w) s += v * v; s = Math.sqrt(s / w.length) || 0.1;
      for (let i = 0; i < w.length; i++) if (this.rand() < share) w[i] = this.rand.gauss() * s; } }
}
const api = { Net, rng, ACT, applyStep, slot };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
