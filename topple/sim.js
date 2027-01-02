// Topple physics: a building is a set of box pieces held together by joints that break.
// Loads are not scripted. Each joint reports the force and twist it carried last step; past its limit it lets go,
// and the weight finds another way down or does not.
const G = 9.81, DENS = 2400;
export const K = { COL: 0, SLAB: 1, WALL: 2, RING: 3, GLASS: 4, BIT: 5, CORE: 6 };
// floor values: pull (N, apart), push (N, squeezed), shear (N), twist (N·m). After the building settles every joint is
// sized the way an engineer would: its resting load times a safety factor, never below these.
const LIM = {
  col: { pull: 7e5, push: 1e6, shear: 9e5, twist: 7e5 },
  slab: { pull: 5e5, push: 3e6, shear: 6e5, twist: 6e5 },
  wall: { pull: 3e4, push: 6e4, shear: 3e4, twist: 3e4 },
  ring: { pull: 4e5, push: 3e6, shear: 1.5e6, twist: 5e5 },
  glass: { pull: 3e4, push: 3e6, shear: 3e4, twist: 2e4 },
};

export class Sim {
  constructor(J, seed = 7) { this.J = J; this.safety = 1.6; this.squeeze = 3; this.seed = seed; this.parts = []; this.joints = []; this.t = 0; this.events = []; this.fired = false; this._init(); }
  _init() {
    const J = this.J, olf = new J.ObjectLayerPairFilterTable(2);
    olf.EnableCollision(0, 1); olf.EnableCollision(1, 1);
    const bpl = new J.BroadPhaseLayerInterfaceTable(2, 2);
    bpl.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0)); bpl.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
    const st = new J.JoltSettings();
    st.mObjectLayerPairFilter = olf; st.mBroadPhaseLayerInterface = bpl;
    st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bpl, 2, olf, 2);
    st.mMaxBodies = 2048; st.mMaxBodyPairs = 16384; st.mMaxContactConstraints = 8192;
    this.jolt = new J.JoltInterface(st); J.destroy(st);
    this.ps = this.jolt.GetPhysicsSystem(); this.bi = this.ps.GetBodyInterface();
    const s = this.ps.GetPhysicsSettings(); s.mNumVelocitySteps = 12; s.mNumPositionSteps = 2; this.ps.SetPhysicsSettings(s);
    const g = new J.Vec3(0, -G, 0); this.ps.SetGravity(g); J.destroy(g);
    this.v = new J.Vec3(0, 0, 0); this.r = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1);
    this.shapes = new Map();
    this.ground = this._body([200, 1, 200], [0, -1, 0], [0, 0, 0, 1], 0, false);
  }
  destroy() { this.J.destroy(this.jolt); this.parts = []; this.joints = []; }
  _shape(h) {
    const k = h.map(x => x.toFixed(3)).join(); let s = this.shapes.get(k);
    if (!s) { const J = this.J, v = new J.Vec3(...h); const r = new J.BoxShapeSettings(v, Math.min(.03, Math.min(...h) * .4)).Create(); s = r.Get(); s.AddRef(); J.destroy(v); this.shapes.set(k, s); }
    return s;
  }
  _body(h, p, q, mass, moving = true) {
    const J = this.J; this.r.Set(...p); this.q.Set(...q);
    const cs = new J.BodyCreationSettings(this._shape(h), this.r, this.q, moving ? J.EMotionType_Dynamic : J.EMotionType_Static, moving ? 1 : 0);
    cs.mFriction = .75; cs.mRestitution = .03;
    if (moving) { cs.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; cs.mMassPropertiesOverride.mMass = mass; cs.mLinearDamping = .03; cs.mAngularDamping = .12; }
    const b = this.bi.CreateBody(cs); J.destroy(cs); this.bi.AddBody(b.GetID(), J.EActivation_Activate); return b;
  }
  // h = half size, p = center, q = turn; m = mass
  add(kind, h, p, o = {}) {
    const q = o.q || [0, 0, 0, 1], m = o.m || h[0] * h[1] * h[2] * 8 * (o.dens || DENS);
    const part = { i: this.parts.length, kind, h, p0: p.slice(), q0: q.slice(), m, body: this._body(h, p, q, m), alive: true, born: this.t, joints: [], tone: o.tone ?? this.rnd(), floor: o.floor ?? 0, keep: !!o.keep, grid: o.grid, vy: 0, load: 0, tough: o.tough || 0 };
    if (o.v) { this.v.Set(...o.v); part.body.SetLinearVelocity(this.v); }
    if (o.w) { this.v.Set(...o.w); part.body.SetAngularVelocity(this.v); }
    this.parts.push(part); return part;
  }
  // a fixed joint at point p; axis = the way it is squeezed (unit, from a toward b)
  join(a, b, p, lim, axis = [0, 1, 0], k = 1) {
    const J = this.J, s = new J.SixDOFConstraintSettings(); s.mSpace = J.EConstraintSpace_WorldSpace; // all six ways locked, and it reports its load
    for (let i = 0; i < 6; i++) s.MakeFixedAxis(i);
    const r = new J.RVec3(...p); s.mPosition1 = r; s.mPosition2 = r; J.destroy(r);
    const c = J.castObject(s.Create(a ? a.body : this.ground, b.body), J.SixDOFConstraint); J.destroy(s);
    this.ps.AddConstraint(c);
    const L = LIM[lim], j = { a, b, c, p, axis, al: 0, sh: 0, tw: 0, pull: L.pull * k, push: L.push * k, shear: L.shear * k, twist: L.twist * k, live: true, hot: 0 };
    this.joints.push(j); if (a) a.joints.push(j); b.joints.push(j); return j;
  }
  cut(j) { if (!j.live) return; j.live = false; this.ps.RemoveConstraint(j.c); }
  kill(part) {
    if (!part.alive) return; for (const j of part.joints) this.cut(j);
    part.alive = false; part.died = this.t; const id = part.body.GetID(); this.bi.RemoveBody(id); this.bi.DestroyBody(id); part.body = null;
  }
  pose(part, out, o = 0) {
    const p = part.body.GetPosition(); out[o] = p.GetX(); out[o + 1] = p.GetY(); out[o + 2] = p.GetZ();
    const q = part.body.GetRotation(); out[o + 3] = q.GetX(); out[o + 4] = q.GetY(); out[o + 5] = q.GetZ(); out[o + 6] = q.GetW(); return out;
  }
  vel(part) { const v = part.body.GetLinearVelocity(); return [v.GetX(), v.GetY(), v.GetZ()]; }
  rnd() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; } // same plan, same collapse
  wake() { for (const p of this.parts) if (p.alive) this.bi.ActivateBody(p.body.GetID()); }
  loose() { return this.parts.reduce((n, p) => n + (p.alive && p.kind === K.BIT), 0); }

  // swap a piece for smaller ones along its longest sides
  shatter(part, n, kick = 0, why = 'hit') {
    if (!part.alive) return; const o = this.pose(part, []), v = this.vel(part), h = part.h.slice();
    const [x, y, z, qx, qy, qz, qw] = o, q = [qx, qy, qz, qw]; this.kill(part);
    const s = [1, 1, 1]; let c = 1; while (c < n) { let a = 0; for (let i = 1; i < 3; i++) if (h[i] / s[i] > h[a] / s[a]) a = i; s[a]++; c = s[0] * s[1] * s[2]; }
    const hh = h.map((e, i) => e / s[i]);
    for (let i = 0; i < s[0]; i++) for (let j = 0; j < s[1]; j++) for (let k = 0; k < s[2]; k++) {
      const l = [(2 * i + 1 - s[0]) * hh[0], (2 * j + 1 - s[1]) * hh[1], (2 * k + 1 - s[2]) * hh[2]], w = rot(q, l), sz = hh.map(e => e * (.82 + this.rnd() * .14));
      const d = Math.hypot(w[0], w[2]) || 1, r = () => (this.rnd() - .5);
      this.add(part.kind === K.GLASS ? K.GLASS : K.BIT, sz, [x + w[0], y + w[1], z + w[2]], { q, tone: part.tone, floor: part.floor, keep: part.keep, tough: 1, dens: part.kind === K.GLASS ? 900 : DENS,
        v: [v[0] + (w[0] / d + r()) * kick, v[1] + r() * kick, v[2] + (w[2] / d + r()) * kick], w: [r() * kick, r() * kick, r() * kick] });
    }
    this.events.push({ t: this.t, k: why, x, y, z, m: part.m, glass: part.kind === K.GLASS, keep: part.keep });
  }
  blast(part) {
    if (!part.alive) return; const o = this.pose(part, []), c = [o[0], o[1], o[2]];
    this.events.push({ t: this.t, k: 'bang', x: c[0], y: c[1], z: c[2], m: part.m });
    this.shatter(part, part.kind === K.RING ? 4 : 5, 7, 'blast');
    for (const p of this.parts.slice()) { // light walls next to the charge get blown out
      if (!p.alive || p.keep || p.kind !== K.WALL) continue; const a = this.pose(p, []), dx = a[0] - c[0], dy = a[1] - c[1], dz = a[2] - c[2], d = Math.hypot(dx, dy, dz);
      if (d < 3.2) this.shatter(p, 4, 5 / (d + .6), 'wall');
    }
  }
  // one step. arm=false measures loads without letting anything break.
  step(dt, arm = true) {
    if (arm && this.plan) for (const c of this.plan) if (!c.done && this.t >= c.delay - 1e-6) { c.done = true; this.blast(c.part); }
    for (const p of this.parts) if (p.alive && p.body.IsActive()) { const v = p.body.GetLinearVelocity(); p.vx = v.GetX(); p.vy = v.GetY(); p.vz = v.GetZ(); } else { p.vx = p.vy = p.vz = 0; }
    this.jolt.Step(dt, 1); this.t += dt;
    for (const p of this.parts) p.load = 0;
    const gone = [];
    for (const j of this.joints) {
      if (!j.live) continue;
      if (!j.b.body.IsActive() && !(j.a && j.a.body.IsActive())) continue;
      let l = j.c.GetTotalLambdaPosition(); const fx = l.GetX() / dt, fy = l.GetY() / dt, fz = l.GetZ() / dt;
      l = j.c.GetTotalLambdaRotation(); const tw = Math.hypot(l.GetX(), l.GetY(), l.GetZ()) / dt;
      const al = fx * j.axis[0] + fy * j.axis[1] + fz * j.axis[2], sh = Math.sqrt(Math.max(0, fx * fx + fy * fy + fz * fz - al * al));
      j.al = al; j.sh = sh; j.tw = tw;
      if (j.b.kind === K.COL && j.axis[1] === 1) j.b.load = Math.max(j.b.load, Math.abs(al) / j.push);
      const use = Math.max(al > 0 ? al / j.push : -al / j.pull, sh / j.shear, tw / j.twist);
      j.hot = use > 1 ? j.hot + (use - 1) * .6 + .08 : j.hot * .7; // a brief spike is survivable, a lasting overload is not
      if (arm && (j.hot > 1 || use > 5)) { gone.push(j); if (j.b.kind === K.WALL || (al / j.push > 1 && j.b.kind === K.COL)) j.crush = true; }
    }
    for (const j of gone) { this.cut(j); if (!j.crush && j.b.kind !== K.WALL) this.events.push({ t: this.t, k: 'snap', x: j.p[0], y: j.p[1], z: j.p[2], m: 500 }); }
    if (arm) {
      let room = 260 - this.loose();
      for (const j of gone) if (j.crush && j.b.alive && room > 0) { const n = j.b.kind === K.WALL ? 4 : 3; this.shatter(j.b, n, 1, j.b.kind === K.WALL ? 'wall' : 'crush'); room -= n; }
      for (const j of gone) if (j.crush && j.b.alive && j.b.kind === K.WALL) this.kill(j.b);
      for (const p of this.parts) { // hard stops break slabs, columns and glass
        if (!p.alive || p.born === this.t) continue; if (!p.body.IsActive() && !p.vy && !p.vx) continue;
        const v = p.body.GetLinearVelocity(), dv = Math.hypot(v.GetX() - p.vx, v.GetY() - p.vy + G * dt, v.GetZ() - p.vz);
        if (dv > 2.2 && p.m > 300) { const o = this.pose(p, []); this.events.push({ t: this.t, k: 'thud', x: o[0], y: o[1] - p.h[1], z: o[2], m: p.m, v: dv, keep: p.keep }); }
        const lim = p.kind === K.GLASS ? 1.2 : p.kind === K.SLAB ? 5.5 : p.kind === K.COL || p.kind === K.RING ? 6 : 1e9;
        if (!p.tough && dv > lim) { if (p.kind === K.GLASS) this.shatter(p, 4, 1.5, 'glass'); else if (room > 0) { const n = p.kind === K.COL ? 2 : 4; this.shatter(p, n, .8); room -= n; } }
      }
    }
  }
  // let the weight settle into the joints before anyone presses Fire
  settle(n = 110) {
    for (let i = 0; i < n; i++) {
      this.step(1 / 60, false);
      if (i > n - 30) for (const j of this.joints) { j.r ??= [0, 0, 0, 0]; j.r[0] = Math.max(j.r[0], -j.al); j.r[1] = Math.max(j.r[1], j.al); j.r[2] = Math.max(j.r[2], j.sh); j.r[3] = Math.max(j.r[3], j.tw); }
    }
    const k = this.safety;
    for (const j of this.joints) { if (j.b.kind === K.WALL) continue; j.pull = Math.max(j.pull, j.r[0] * k); j.push = Math.max(j.push, j.r[1] * k * this.squeeze); j.shear = Math.max(j.shear, j.r[2] * k); j.twist = Math.max(j.twist, j.r[3] * k); j.hot = 0; if (j.b.kind === K.COL && j.axis[1] === 1) j.b.rest = (j.b.rest || 0) + j.r[1]; }
    this.events.length = 0; this.t = 0; for (const p of this.parts) p.born = 0;
  }
}
export function rot(q, v) { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; }

// a concrete frame: bx by bz bays, n floors
export function frame(S, { bx = 3, bz = 2, n = 5, bay = 5, H = 3.4, x = 0, z = 0, walls = true, weak = 1, core = false }) {
  const T = .3, C = .27, gap = .012, cols = [], slabs = [], X = i => x + (i - bx / 2) * bay, Z = k => z + (k - bz / 2) * bay;
  for (let f = 0; f < n; f++) {
    const y0 = f * H, ch = (H - T) / 2 - gap; cols[f] = []; slabs[f] = [];
    for (let i = 0; i <= bx; i++) { cols[f][i] = []; for (let k = 0; k <= bz; k++) {
      const c = S.add(K.COL, [C, ch, C], [X(i), y0 + ch + gap, Z(k)], { floor: f, grid: [i, f, k] }); cols[f][i][k] = c;
      if (f === 0) S.join(null, c, [X(i), y0, Z(k)], 'col', [0, 1, 0], weak);
      else { const near = []; for (const [a, b] of [[i - 1, k - 1], [i, k - 1], [i - 1, k], [i, k]]) if (slabs[f - 1][a]?.[b]) near.push(slabs[f - 1][a][b]); for (const s of near) S.join(s, c, [X(i) + Math.sign(s.p0[0] - X(i)) * .15, y0, Z(k) + Math.sign(s.p0[2] - Z(k)) * .15], 'col', [0, 1, 0], weak * 1.6 / near.length); }
    } }
    for (let i = 0; i < bx; i++) { slabs[f][i] = []; for (let k = 0; k < bz; k++) {
      const g = .01, s = S.add(K.SLAB, [bay / 2 - g, T / 2, bay / 2 - g], [X(i) + bay / 2, y0 + H - T / 2, Z(k) + bay / 2], { floor: f, dens: 1500, grid: [i, f, k] }); slabs[f][i][k] = s;
      for (const [a, b] of [[i, k], [i + 1, k], [i, k + 1], [i + 1, k + 1]]) S.join(cols[f][a][b], s, [X(a) + (a === i ? .15 : -.15), y0 + H - T, Z(b) + (b === k ? .15 : -.15)], 'col', [0, 1, 0], weak * .6);
      if (i) S.join(slabs[f][i - 1][k], s, [X(i), y0 + H - T / 2, Z(k) + bay / 2], 'slab', [1, 0, 0]);
      if (k) S.join(slabs[f][i][k - 1], s, [X(i) + bay / 2, y0 + H - T / 2, Z(k)], 'slab', [0, 0, 1]);
    } }
    if (walls) { const wh = (H - T) / 2 - .06, wt = .08;
      const put = (s, px, pz, ax) => { const w = S.add(K.WALL, ax ? [bay / 2 - C - .03, wh, wt] : [wt, wh, bay / 2 - C - .03], [px, y0 + (H - T) / 2, pz], { floor: f, dens: 700 }); S.join(s, w, [px, y0 + H - T, pz], 'wall', [0, -1, 0]); };
      for (let i = 0; i < bx; i++) { put(slabs[f][i][0], X(i) + bay / 2, Z(0), true); put(slabs[f][i][bz - 1], X(i) + bay / 2, Z(bz), true); }
      for (let k = 0; k < bz; k++) { put(slabs[f][0][k], X(0), Z(k) + bay / 2, false); put(slabs[f][bx - 1][k], X(bx), Z(k) + bay / 2, false); }
    }
  }
  return { cols, slabs, top: n * H };
}
// a brick stack: rings of wedge blocks, narrower toward the top
export function stack(S, { n = 14, r0 = 2.6, r1 = 1.7, H = 2.4, seg = 10, x = 0, z = 0 }) {
  const rows = [];
  for (let f = 0; f < n; f++) { const row = [], r = r0 + (r1 - r0) * f / (n - 1), w = Math.tan(Math.PI / seg) * r - .01, y = f * H + H / 2;
    for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2, p = [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      const b = S.add(K.RING, [.26, H / 2 - .008, w], p, { q: [0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], floor: f, dens: 1900, grid: [s, f, 0] });
      S.join(f ? rows[f - 1][s] : null, b, [p[0], f * H, p[2]], 'ring');
      if (s) S.join(row[s - 1], b, mid(row[s - 1].p0, p), 'ring', unit(row[s - 1].p0, p), .5); row.push(b); }
    S.join(row[seg - 1], row[0], mid(row[seg - 1].p0, row[0].p0), 'ring', unit(row[seg - 1].p0, row[0].p0), .5); rows.push(row); }
  return { rows, top: n * H };
}
const mid = (a, b) => a.map((e, i) => (e + b[i]) / 2), unit = (a, b) => { const d = a.map((e, i) => b[i] - e), l = Math.hypot(...d); return d.map(e => e / l); };
// something that must not get hurt: a small glass house
export function house(S, { x, z, w = 5, d = 4, h = 3, tall = 1 }) {
  for (let f = 0; f < tall; f++) { const y = f * h, t = .07, W = [];
    for (const [px, pz, hx, hz] of [[0, -d / 2, w / 2 - .1, t], [0, d / 2, w / 2 - .1, t], [-w / 2, 0, t, d / 2 - .1], [w / 2, 0, t, d / 2 - .1]]) { const g = S.add(K.GLASS, [hx, h / 2 - .1, hz], [x + px, y + h / 2 - .1, z + pz], { keep: true, dens: 900, floor: f }); S.join(null, g, [x + px, y, z + pz], 'glass', [0, 1, 0], 4); W.push(g); }
    const r = S.add(K.GLASS, [w / 2 + .1, .08, d / 2 + .1], [x, y + h - .1, z], { keep: true, dens: 900, floor: f }); for (const g of W) S.join(g, r, [g.p0[0], y + h - .2, g.p0[2]], 'glass', [0, 1, 0], 4); }
}
