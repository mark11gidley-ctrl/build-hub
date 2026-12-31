// STREETFALL physics wrapper (based on RAZEWIRE's) around Jolt (JoltPhysics.js). Fixed 60 Hz step, contact events queued and handled after the step.
export async function loadJolt(base) {
  let mod;
  try {
    mod = await import(new URL(base + 'jolt-physics.wasm-compat.js', document.baseURI).href);
    return await mod.default();
  } catch (e) {
    console.warn('wasm Jolt failed, using asm.js', e);
    mod = await import(new URL(base + 'jolt-asm.js', document.baseURI).href);
    return await mod.default();
  }
}

// object layers
export const L_STATIC = 0, L_MOVE = 1, L_GHOST = 2, L_RIG = 3, L_BALL = 4;
// L_RIG is used for the player capsule and car bodies: collides with static + moving, ignored by world rays

export class Phys {
  constructor(J) {
    this.J = J;
    const N = 5;
    const olf = new J.ObjectLayerPairFilterTable(N);
    olf.EnableCollision(L_STATIC, L_MOVE); olf.EnableCollision(L_MOVE, L_MOVE);
    olf.EnableCollision(L_STATIC, L_RIG); olf.EnableCollision(L_MOVE, L_RIG);
    olf.EnableCollision(L_STATIC, L_BALL); olf.EnableCollision(L_MOVE, L_BALL); olf.EnableCollision(L_RIG, L_RIG); olf.EnableCollision(L_RIG, L_BALL);
    const bpl = new J.BroadPhaseLayerInterfaceTable(N, 2);
    bpl.MapObjectToBroadPhaseLayer(L_STATIC, new J.BroadPhaseLayer(0));
    for (const l of [L_MOVE, L_GHOST, L_RIG, L_BALL]) bpl.MapObjectToBroadPhaseLayer(l, new J.BroadPhaseLayer(1));
    const ovb = new J.ObjectVsBroadPhaseLayerFilterTable(bpl, 2, olf, N);
    const st = new J.JoltSettings();
    st.mObjectLayerPairFilter = olf; st.mBroadPhaseLayerInterface = bpl; st.mObjectVsBroadPhaseLayerFilter = ovb;
    st.mMaxBodies = 24000; st.mMaxBodyPairs = 40000; st.mMaxContactConstraints = 20000;
    this.jolt = new J.JoltInterface(st); J.destroy(st);
    this.ps = this.jolt.GetPhysicsSystem(); this.bi = this.ps.GetBodyInterface();
    const s = this.ps.GetPhysicsSettings(); s.mNumVelocitySteps = 8; s.mNumPositionSteps = 2; this.ps.SetPhysicsSettings(s);
    this.ps.SetGravity(new J.Vec3(0, -9.81, 0));
    this.owner = new Map(); // body key -> owner object {k:...}
    this.events = [];
    this.shapeCache = new Map();
    const ev = this.events, own = this.owner;
    const cl = new J.ContactListenerJS();
    cl.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
    cl.OnContactAdded = (p1, p2, pm) => {
      try {
        if (ev.length > 400) return;
        const b1 = J.wrapPointer(p1, J.Body), b2 = J.wrapPointer(p2, J.Body);
        const k1 = b1.GetID().GetIndexAndSequenceNumber(), k2 = b2.GetID().GetIndexAndSequenceNumber();
        const m = J.wrapPointer(pm, J.ContactManifold), n = m.mWorldSpaceNormal;
        // Jolt hands back vectors in a shared buffer: read each one before the next call
        const nx = n.GetX(), ny = n.GetY(), nz = n.GetZ();
        let v = b1.GetLinearVelocity(); const ax = v.GetX(), ay = v.GetY(), az = v.GetZ();
        v = b2.GetLinearVelocity(); const bx = v.GetX(), by = v.GetY(), bz = v.GetZ();
        const rel = Math.abs((bx - ax) * nx + (by - ay) * ny + (bz - az) * nz);
        if (rel < 1.6) return;
        const im1 = b1.IsStatic() ? 0 : b1.GetMotionProperties().GetInverseMass(), im2 = b2.IsStatic() ? 0 : b2.GetMotionProperties().GetInverseMass();
        const red = 1 / Math.max(1e-6, im1 + im2);
        const cp = m.GetWorldSpaceContactPointOn1(0);
        ev.push({ a: k1, b: k2, rel, mag: rel * red, x: cp.GetX(), y: cp.GetY(), z: cp.GetZ(), nx, ny, nz, va: [ax, ay, az], vb: [bx, by, bz], ma: im1 ? 1 / im1 : 0, mb: im2 ? 1 / im2 : 0 });
      } catch (e) { if (!this._cerr) { this._cerr = 1; console.error('contact', e); } }
    };
    cl.OnContactPersisted = () => { }; cl.OnContactRemoved = () => { };
    this.ps.SetContactListener(cl); this.cl = cl;
    this._v = new J.Vec3(0, 0, 0); this._v2 = new J.Vec3(0, 0, 0); this._r = new J.RVec3(0, 0, 0); this._q = new J.Quat(0, 0, 0, 1);
  }
  get scene() { return this._scene; } set scene(v) { this._scene = v; }
  key(body) { return body.GetID().GetIndexAndSequenceNumber(); }
  // cached box shapes; collision boxes are a hair smaller than the visual ones so touching chunks never start overlapped
  box(hx, hy, hz, density = 1000) {
    const J = this.J;
    hx = Math.max(.03, hx - .012); hy = Math.max(.03, hy - .012); hz = Math.max(.03, hz - .012);
    const k = hx.toFixed(3) + ',' + hy.toFixed(3) + ',' + hz.toFixed(3) + ',' + (density | 0);
    let sh = this.shapeCache.get(k);
    if (!sh) {
      const he = new J.Vec3(hx, hy, hz);
      const s = new J.BoxShapeSettings(he, Math.min(.03, hx * .4, hy * .4, hz * .4));
      s.mDensity = density; sh = s.Create().Get(); sh.AddRef(); J.destroy(he);
      this.shapeCache.set(k, sh);
    }
    return sh;
  }
  sphere(r, density = 1000) {
    const s = new this.J.SphereShapeSettings(r); s.mDensity = density; const sh = s.Create().Get(); sh.AddRef(); return sh;
  }
  // parts: [{shape, p:[x,y,z], q:[x,y,z,w]}] relative to the body origin
  compound(parts) {
    const J = this.J;
    const cs = new J.StaticCompoundShapeSettings();
    for (const pt of parts) {
      const v = new J.Vec3(pt.p[0], pt.p[1], pt.p[2]), q = new J.Quat(pt.q[0], pt.q[1], pt.q[2], pt.q[3]);
      cs.AddShapeShape(v, q, pt.shape, 0); J.destroy(v); J.destroy(q);
    }
    const res = cs.Create();
    if (res.HasError()) { console.error('compound', res.GetError().c_str()); return null; }
    const sh = res.Get(); sh.AddRef();
    return sh;
  }
  body(shape, p, q, { motion = 'static', layer, friction = .75, restitution = .05, ccd = false, mass, linDamp = .02, angDamp = .08, sleep = true, gravity = 1 } = {}) {
    const J = this.J;
    const mt = motion === 'dynamic' ? J.EMotionType_Dynamic : motion === 'kinematic' ? J.EMotionType_Kinematic : J.EMotionType_Static;
    const L = layer !== undefined ? layer : motion === 'static' ? L_STATIC : L_MOVE;
    const rp = new J.RVec3(p[0], p[1], p[2]), rq = new J.Quat(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0, q ? q[3] : 1);
    const cs = new J.BodyCreationSettings(shape, rp, rq, mt, L);
    cs.mFriction = friction; cs.mRestitution = restitution;
    if (motion !== 'static') { cs.mLinearDamping = linDamp; cs.mAngularDamping = angDamp; cs.mAllowSleeping = sleep; cs.mGravityFactor = gravity; }
    if (ccd) cs.mMotionQuality = J.EMotionQuality_LinearCast;
    if (mass) { cs.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; cs.mMassPropertiesOverride.mMass = mass; }
    const b = this.bi.CreateBody(cs); J.destroy(cs); J.destroy(rp); J.destroy(rq);
    if (!b || !this.J.getPointer(b)) return null;
    this.bi.AddBody(b.GetID(), motion === 'static' ? J.EActivation_DontActivate : J.EActivation_Activate);
    return b;
  }
  remove(body) {
    const J = this.J, k = this.key(body);
    this.owner.delete(k);
    const id = new J.BodyID(k); this.bi.RemoveBody(id); this.bi.DestroyBody(id); J.destroy(id);
  }
  setVel(body, v, w) {
    this._v.Set(v[0], v[1], v[2]); body.SetLinearVelocity(this._v);
    if (w) { this._v2.Set(w[0], w[1], w[2]); body.SetAngularVelocity(this._v2); }
  }
  activate(body) { this.bi.ActivateBody(body.GetID()); }
  impulse(body, i, at) {
    this.activate(body);
    this._v.Set(i[0], i[1], i[2]);
    if (at) { this._r.Set(at[0], at[1], at[2]); body.AddImpulse(this._v, this._r); } else body.AddImpulse(this._v);
  }
  force(body, f, at) {
    this._v.Set(f[0], f[1], f[2]);
    if (at) { this._r.Set(at[0], at[1], at[2]); body.AddForce(this._v, this._r); } else body.AddForce(this._v);
  }
  torque(body, t) { this._v.Set(t[0], t[1], t[2]); body.AddTorque(this._v); }
  moveKinematic(body, p, dt) { this._r.Set(p[0], p[1], p[2]); this._q.Set(0, 0, 0, 1); this.bi.MoveKinematic(body.GetID(), this._r, this._q, dt); }
  step(dt) { this.jolt.Step(dt, 1); }
  // ray against static + moving bodies only (not the rig, ball or hook). Returns {f, key} or null
  ray(o, d, layer = L_RIG) {
    const J = this.J;
    if (!this._ray) {
      this._ray = new J.RRayCast(); this._rcol = new J.CastRayClosestHitCollisionCollector(); this._rset = new J.RayCastSettings();
      this._rf = {}; this._bodyF = new J.BodyFilter(); this._shF = new J.ShapeFilter(); this._npq = this.ps.GetNarrowPhaseQuery();
    }
    let F = this._rf[layer];
    if (!F) F = this._rf[layer] = [new J.DefaultBroadPhaseLayerFilter(this.jolt.GetObjectVsBroadPhaseLayerFilter(), layer), new J.DefaultObjectLayerFilter(this.jolt.GetObjectLayerPairFilter(), layer)];
    const r = this._ray; this._r.Set(o[0], o[1], o[2]); r.mOrigin = this._r; this._v.Set(d[0], d[1], d[2]); r.mDirection = this._v;
    const col = this._rcol; col.Reset();
    this._npq.CastRay(r, this._rset, col, F[0], F[1], this._bodyF, this._shF);
    if (!col.HadHit()) return null;
    return { f: col.mHit.mFraction, key: col.mHit.mBodyID.GetIndexAndSequenceNumber() };
  }

  // ray that skips one body (a car's own wheels looking down through its chassis); filter from ignoreFilter()
  ignoreFilter(body) { return new this.J.IgnoreSingleBodyFilter(new this.J.BodyID(this.key(body))); }
  rayF(o, d, layer, bodyFilter) {
    const J = this.J;
    if (!this._ray) this.ray([0, -50, 0], [0, -1, 0]);
    let F = this._rf[layer];
    if (!F) F = this._rf[layer] = [new J.DefaultBroadPhaseLayerFilter(this.jolt.GetObjectVsBroadPhaseLayerFilter(), layer), new J.DefaultObjectLayerFilter(this.jolt.GetObjectLayerPairFilter(), layer)];
    const r = this._ray; this._r.Set(o[0], o[1], o[2]); r.mOrigin = this._r; this._v.Set(d[0], d[1], d[2]); r.mDirection = this._v;
    const col = this._rcol; col.Reset();
    this._npq.CastRay(r, this._rset, col, F[0], F[1], bodyFilter || this._bodyF, this._shF);
    if (!col.HadHit()) return null;
    return { f: col.mHit.mFraction, key: col.mHit.mBodyID.GetIndexAndSequenceNumber() };
  }
  optimize() { this.ps.OptimizeBroadPhase(); }
}
