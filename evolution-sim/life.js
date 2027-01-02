// Bodies, brains and the world they have to cross. No drawing in here.
// A body is joints held by bones (fixed length) and muscles (the brain decides how long they try to be).
// Nobody is told how to walk: brains that get further have more children, and children are slightly wrong copies.
export const TUNE = { sp: 1.5, soft: 2, k: .05, drag: .997, up: .0003 }; // muscle speed, muscle strength, air drag, bounce
export const DT = 1 / 120, LIFE = 16;
// joints: [x, y] in metres, feet near y = 0. links: [a, b, kind] with kind 0 bone, 1 muscle. head: the joint that must not touch the ground
export const BODIES = {
  strider: { name: 'Strider', about: 'Two legs and a big head. Falls over a lot before it gets anywhere.', head: 0, nodes: [[0, 1.75], [0, 1.1], [.28, .62], [.2, .04], [-.2, .62], [-.28, .04], [.48, .06], [0, .06]], links: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [1, 4, 0], [4, 5, 0], [3, 6, 0], [5, 7, 0], [0, 2, 1], [0, 4, 1], [1, 3, 1], [1, 5, 1], [2, 4, 1], [2, 6, 1], [4, 7, 1]], skin: '#e4572e' },
  hound: { name: 'Hound', about: 'Four points of contact and a springy back. The easiest one to teach.', head: 0, nodes: [[1.02, 1.2], [.62, .92], [-.62, .92], [.78, .46], [.6, .04], [-.44, .46], [-.66, .04], [0, 1.02], [-1.05, 1.12]], links: [[0, 1, 0], [1, 7, 0], [7, 2, 0], [1, 3, 0], [3, 4, 0], [2, 5, 0], [5, 6, 0], [2, 8, 0], [0, 7, 1], [1, 2, 1], [7, 3, 1], [1, 4, 1], [7, 5, 1], [2, 6, 1], [8, 7, 1]], skin: '#f2a541' },
  worm: { name: 'Inchworm', about: 'No legs at all. It has to bunch up and stretch out.', head: 0, nodes: [[.9, .16], [.54, .1], [.18, .1], [-.18, .1], [-.54, .1], [-.9, .1], [.36, .36], [0, .38], [-.36, .36]], links: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [1, 6, 1], [6, 2, 1], [2, 7, 1], [7, 3, 1], [3, 8, 1], [8, 4, 1], [6, 7, 1], [7, 8, 1], [0, 6, 1], [5, 8, 1]], skin: '#8ac926', soft: true },
  crab: { name: 'Crab', about: 'Wide, low and stubborn. Two long arms do the work.', head: 0, nodes: [[0, .8], [.5, .62], [-.5, .62], [.98, .72], [1.2, .04], [-.98, .72], [-1.2, .04], [.3, .1], [-.3, .1]], links: [[0, 1, 0], [0, 2, 0], [1, 2, 0], [1, 3, 0], [3, 4, 0], [2, 5, 0], [5, 6, 0], [1, 7, 0], [2, 8, 0], [0, 3, 1], [1, 4, 1], [0, 5, 1], [2, 6, 1], [7, 8, 1], [0, 7, 1], [0, 8, 1]], skin: '#d1495b' },
};
export const LANDS = {
  flat: { name: 'Flat ground', mu: .95, h: () => 0 },
  hills: { name: 'Hills', mu: .95, h: x => x < 1 ? 0 : Math.min(1, (x - 1) / 4) * (.42 * Math.sin(x * .62) + .2 * Math.sin(x * 1.37 + 1) + .35) },
  steps: { name: 'Broken steps', mu: 1, h: x => { if (x < 2) return 0; const i = Math.floor((x - 2) / 1.3), f = (x - 2) / 1.3 - i, r = k => { const s = Math.sin(k * 91.7) * 4375.5; return (s - Math.floor(s)) * Math.min(.42, .1 + k * .02); }; const a = r(i), b = r(i + 1); return f < .86 ? a : a + (b - a) * (f - .86) / .14; } },
  ice: { name: 'Ice', mu: .12, h: () => 0 },
};
export const rng = s => { s = s % 2147483647 || 7; return () => (s = s * 48271 % 2147483647) / 2147483647; };
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283 * r());
export const HID = 12;
export function shape(body) { // the numbers a brain needs for this body
  const mus = body.links.filter(l => l[2] === 1).length, n = body.nodes.length; return { mus, n, ins: mus + n + 9, size: (mus + n + 9 + 1) * HID + (HID + 1) * mus };
}
export function newBrain(body, r) { const s = shape(body), g = new Float32Array(s.size); for (let i = 0; i < g.length; i++) g[i] = gauss(r) * .7; return g; }

export class Creature {
  constructor(body, brain, id = 0) {
    this.body = body; this.brain = brain; this.id = id; const n = this.n = body.nodes.length, s = this.s = shape(body); this.x = new Float64Array(n); this.y = new Float64Array(n); this.px = new Float64Array(n); this.py = new Float64Array(n); this.touch = new Uint8Array(n);
    this.a = []; this.b = []; this.len = []; this.rest = []; this.kind = []; for (const [a, b, k] of body.links) { const d = Math.hypot(body.nodes[a][0] - body.nodes[b][0], body.nodes[a][1] - body.nodes[b][1]); this.a.push(a); this.b.push(b); this.rest.push(d); this.len.push(d); this.kind.push(k); }
    this.mi = this.kind.map((k, i) => k ? i : -1).filter(i => i >= 0); this.in = new Float32Array(s.ins); this.hid = new Float32Array(HID); this.out = new Float32Array(s.mus); this.reset();
  }
  reset() { const N = this.body.nodes; let low = 1e9; for (const p of N) low = Math.min(low, p[1]); for (let i = 0; i < this.n; i++) { this.x[i] = this.px[i] = N[i][0]; this.y[i] = this.py[i] = N[i][1] - low + .02; this.touch[i] = 0; } this.len = this.rest.slice(); this.t = 0; this.alive = true; this.why = ''; this.best = 0; this.cx = 0; this.cy = 0; this.vx = 0; this.vy = 0; this.start = this._mid(); this.out.fill(0); this.tick = 0; this.work = 0; this.down = 0; }
  _mid() { let s = 0, u = 0; for (let i = 0; i < this.n; i++) { s += this.x[i]; u += this.y[i]; } this.cy = u / this.n; return this.cx = s / this.n; }
  think(land, wall) {
    const I = this.in, h = this.hid, o = this.out, g = this.brain, s = this.s; let k = 0; for (const m of this.mi) I[k++] = (this.len[m] / this.rest[m] - 1) * 3; for (let i = 0; i < this.n; i++) I[k++] = this.touch[i];
    const hx = this.x[this.body.head] - this.cx, hy = this.y[this.body.head] - this.cy, d = Math.hypot(hx, hy) || 1; I[k++] = hx / d; I[k++] = hy / d; I[k++] = Math.max(-2, Math.min(2, this.vx * .5)); I[k++] = Math.max(-2, Math.min(2, this.vy * .5)); I[k++] = Math.sin(this.t * 7); I[k++] = Math.cos(this.t * 7); I[k++] = land.h(this.cx + .9) - land.h(this.cx); I[k++] = Math.min(2, this.cy - land.h(this.cx)); I[k++] = wall == null ? 0 : Math.max(0, 1 - (this.cx - wall) / 4);
    let w = 0; for (let j = 0; j < HID; j++) { let a = g[w++]; for (let i = 0; i < s.ins; i++) a += g[w++] * I[i]; h[j] = Math.tanh(a); } for (let j = 0; j < s.mus; j++) { let a = g[w++]; for (let i = 0; i < HID; i++) a += g[w++] * h[i]; o[j] = Math.tanh(a); }
  }
  step(land, wall) {
    if (!this.alive) return; if (this.tick++ % 4 === 0) this.think(land, wall); const { x, y, px, py, n, a, b, len, rest, mi, out, body } = this, reach = body.soft ? .38 : .2, sp = body.soft ? TUNE.soft : TUNE.sp;
    for (let j = 0; j < mi.length; j++) { const m = mi[j], want = rest[m] * (1 + out[j] * reach), d = Math.max(-sp * rest[m] * DT, Math.min(sp * rest[m] * DT, want - len[m])); len[m] += d; this.work += Math.abs(d); }
    for (let i = 0; i < n; i++) { const vx = (x[i] - px[i]) * TUNE.drag, vy = (y[i] - py[i]) * TUNE.drag; px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy - 9.8 * DT * DT; this.touch[i] = 0; }
    const mu = land.mu; for (let it = 0; it < 7; it++) {
      for (let c = 0; c < a.length; c++) { const i = a[c], j = b[c], dx = x[j] - x[i], dy = y[j] - y[i], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, f = (d - len[c]) / d * (this.kind[c] ? TUNE.k : .5); x[i] += dx * f; y[i] += dy * f; x[j] -= dx * f; y[j] -= dy * f; }
      for (let i = 0; i < n; i++) { const g = land.h(x[i]) + .05; if (y[i] < g) { const pen = g - y[i]; y[i] = g; this.touch[i] = 1; const sl = x[i] - px[i], m = Math.min(Math.abs(sl), mu * (pen + 9.8 * DT * DT * .3)); x[i] -= Math.sign(sl) * m; } }
    }
    for (let i = 0; i < n; i++) if (this.touch[i] && y[i] > py[i]) py[i] = Math.max(py[i], y[i] - TUNE.up); // the ground pushes back, it doesn't launch
    const ox = this.cx, oy = this.cy; this._mid(); this.vx += ((this.cx - ox) / DT - this.vx) * .15; this.vy += ((this.cy - oy) / DT - this.vy) * .15; this.t += DT; this.best = Math.max(this.best, this.cx - this.start);
    if (this.touch[body.head] && !body.soft) { this.alive = false; this.why = 'fell on its head'; } else if (wall != null && this.cx < wall) { this.alive = false; this.why = 'got caught'; } else if (Math.abs(this.vx) > 8 || Math.abs(this.vy) > 8 || !(this.cx < 1e5)) { this.alive = false; this.why = 'broke physics'; this.best = -5; }
  }
  // distance counts most. Staying alive counts a little, so early brains that just don't fall get a chance
  score() { return this.why === 'broke physics' ? -5 : Math.max(0, this.cx - this.start) + this.best * .15 + this.t * .03; }
}
export class World {
  constructor(o = {}) { this.pop = o.pop || 56; this.seed = o.seed || Math.floor(Math.random() * 1e9); this.r = rng(this.seed); this.set(o.body || BODIES.hound, o.land || 'flat', o.hunt); }
  set(body, land, hunt) { this.body = body; this.landId = land; this.land = LANDS[land]; this.hunt = !!hunt; this.gen = 1; this.hist = []; this.hall = []; this.champ = null; this.brains = Array.from({ length: this.pop }, () => newBrain(body, this.r)); this.spawn(); }
  swap(land, hunt) { this.landId = land; this.land = LANDS[land]; this.hunt = !!hunt; this.champ = null; this.spawn(); } // same minds, new world
  spawn() { this.t = 0; this.wall = this.hunt ? -4 : null; this.all = this.brains.map((b, i) => new Creature(this.body, b, i)); this.over = false; }
  wallSpeed() { return Math.min(3.2, .35 + this.t * .11); }
  step() { if (this.over) return; this.t += DT; if (this.hunt) this.wall += this.wallSpeed() * DT; let live = 0; for (const c of this.all) { c.step(this.land, this.wall); live += c.alive; } if (!live || this.t >= LIFE) this.over = true; }
  lead() { let b = this.all[0]; for (const c of this.all) if (c.alive && (!b.alive || c.cx > b.cx)) b = c; return b; }
  next() { // sort by score, keep the best few as they are, breed the rest
    const r = this.r, rank = [...this.all].sort((a, b) => b.score() - a.score()), top = rank[0], n = this.pop, avg = rank.reduce((s, c) => s + Math.max(0, c.cx - c.start), 0) / n, d = Math.max(0, top.cx - top.start);
    this.hist.push({ gen: this.gen, best: d, avg, land: this.landId }); if (!this.champ || top.score() > this.champ.score) this.champ = { brain: top.brain.slice(), score: top.score(), d, gen: this.gen };
    this.hall.push({ gen: this.gen, d, brain: top.brain.slice() }); if (this.hall.length > 80) this.hall = this.hall.filter((h, i) => i < 6 || i % 2 || i > this.hall.length - 12);
    const kids = rank.slice(0, 5).map(c => c.brain), pick = () => { let b = n; for (let i = 0; i < 4; i++) b = Math.min(b, r() * n | 0); return rank[b].brain; }; if (this.champ) kids.push(this.champ.brain);
    const stuck = this.hist.length > 12 && this.hist.at(-1).best < this.hist.at(-10).best * 1.03; while (kids.length < n) { const A = pick(), B = pick(), mix = r() < .35, k = new Float32Array(A.length), amt = (r() < .15 ? .5 : .11) * (stuck ? 1.5 : 1), rate = r() < .5 ? .05 : .2; for (let i = 0; i < k.length; i++) { k[i] = mix && r() < .5 ? B[i] : A[i]; if (r() < rate) k[i] += gauss(r) * amt; } kids.push(k); }
    this.brains = kids; this.gen++; this.spawn(); return d;
  }
  ancestors(k = 6) { const H = this.hall; if (!H.length) return []; const out = [], m = Math.min(k, H.length); for (let i = 0; i < m; i++) { const q = m === 1 ? H.length - 1 : Math.round((i / (m - 1)) ** 1.6 * (H.length - 1)); if (!out.includes(H[q])) out.push(H[q]); } return out; }
}
