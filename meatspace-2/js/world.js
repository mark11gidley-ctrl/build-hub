// MEATSPACE 2 physics world (Jolt). Layer 0 = static, 1 = moving, 2 = ghost (collides with nothing).
import * as THREE from 'three';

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

export class World {
  constructor(J, scene) {
    this.J = J; this.scene = scene;
    const L = 3;
    const olf = new J.ObjectLayerPairFilterTable(L);
    olf.EnableCollision(0, 1); olf.EnableCollision(1, 1);
    const bpl = new J.BroadPhaseLayerInterfaceTable(L, 2);
    bpl.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0));
    bpl.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
    bpl.MapObjectToBroadPhaseLayer(2, new J.BroadPhaseLayer(1));
    const ovb = new J.ObjectVsBroadPhaseLayerFilterTable(bpl, 2, olf, L);
    const st = new J.JoltSettings();
    st.mObjectLayerPairFilter = olf; st.mBroadPhaseLayerInterface = bpl; st.mObjectVsBroadPhaseLayerFilter = ovb;
    st.mMaxBodies = 4096; st.mMaxBodyPairs = 16384; st.mMaxContactConstraints = 8192;
    this.jolt = new J.JoltInterface(st); J.destroy(st);
    this.ps = this.jolt.GetPhysicsSystem(); this.bi = this.ps.GetBodyInterface();
    const s = this.ps.GetPhysicsSettings(); s.mNumVelocitySteps = 12; s.mNumPositionSteps = 4; this.ps.SetPhysicsSettings(s);
    this.ps.SetGravity(new J.Vec3(0, -9.81, 0));
    this.dynamic = []; // {id, mesh, kind}
    // contacts: recorded during the step, handled after it
    this.events = []; this.owner = new Map(); // body id number -> {dummy, part} | {kind}
    const cl = new J.ContactListenerJS();
    const ev = this.events, own = this.owner;
    cl.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
    cl.OnContactAdded = (p1, p2, pm) => { try {
      const b1 = J.wrapPointer(p1, J.Body), b2 = J.wrapPointer(p2, J.Body);
      const i1 = b1.GetID().GetIndexAndSequenceNumber(), i2 = b2.GetID().GetIndexAndSequenceNumber();
      if (!own.has(i1) && !own.has(i2)) return;
      const m = J.wrapPointer(pm, J.ContactManifold), n = m.mWorldSpaceNormal;
      // Jolt returns vectors in a shared buffer: read each one before the next call
      const nx = n.GetX(), ny = n.GetY(), nz = n.GetZ();
      let v = b1.GetLinearVelocity(); const ax = v.GetX(), ay = v.GetY(), az = v.GetZ();
      v = b2.GetLinearVelocity(); const rel = Math.abs((v.GetX() - ax) * nx + (v.GetY() - ay) * ny + (v.GetZ() - az) * nz);
      if (rel < 2.2) return;
      const im1 = b1.IsStatic() ? 0 : b1.GetMotionProperties().GetInverseMass(), im2 = b2.IsStatic() ? 0 : b2.GetMotionProperties().GetInverseMass();
      const red = 1 / Math.max(1e-4, im1 + im2);
      const cp = m.GetWorldSpaceContactPointOn1(0);
      ev.push({ a: i1, b: i2, rel, mag: rel * red, x: cp.GetX(), y: cp.GetY(), z: cp.GetZ(), nx, ny, nz });
    } catch (e) { if (!this._cerr) { this._cerr = 1; console.error('contact', e); } } };
    cl.OnContactPersisted = () => { }; cl.OnContactRemoved = () => { };
    this.ps.SetContactListener(cl); this.cl = cl;
    this.v = new J.Vec3(0, 0, 0); this.v2 = new J.Vec3(0, 0, 0); this.r = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1);
  }
  addBox(half, pos, opts = {}) {
    const J = this.J;
    const shape = new J.BoxShapeSettings(new J.Vec3(half.x, half.y, half.z), Math.min(.05, half.x * .5, half.y * .5, half.z * .5)).Create().Get();
    return this._add(shape, pos, opts);
  }
  addSphere(r, pos, opts = {}) {
    const shape = new this.J.SphereShapeSettings(r).Create().Get();
    return this._add(shape, pos, opts);
  }
  _add(shape, pos, { dynamic = false, mass, q, friction = .7, restitution = .1, layer, kinematic = false } = {}) {
    const J = this.J;
    const mt = kinematic ? J.EMotionType_Kinematic : dynamic ? J.EMotionType_Dynamic : J.EMotionType_Static;
    const L = layer !== undefined ? layer : (dynamic || kinematic) ? 1 : 0;
    const qq = q || new THREE.Quaternion();
    const cs = new J.BodyCreationSettings(shape, new J.RVec3(pos.x, pos.y, pos.z), new J.Quat(qq.x, qq.y, qq.z, qq.w), mt, L);
    cs.mFriction = friction; cs.mRestitution = restitution;
    if (mass) { cs.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; cs.mMassPropertiesOverride.mMass = mass; }
    if (dynamic) cs.mMotionQuality = J.EMotionQuality_LinearCast;
    const body = this.bi.CreateBody(cs); J.destroy(cs);
    this.bi.AddBody(body.GetID(), J.EActivation_Activate);
    return new J.BodyID(body.GetID().GetIndexAndSequenceNumber());
  }
  remove(id) { this.bi.RemoveBody(id); this.bi.DestroyBody(id); }
  pos(id, out = new THREE.Vector3()) { const p = this.bi.GetPosition(id); return out.set(p.GetX(), p.GetY(), p.GetZ()); }
  rot(id, out = new THREE.Quaternion()) { const q = this.bi.GetRotation(id); return out.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); }
  vel(id, out = new THREE.Vector3()) { const v = this.bi.GetLinearVelocity(id); return out.set(v.GetX(), v.GetY(), v.GetZ()); }
  setVel(id, v) { this.v.Set(v.x, v.y, v.z); this.bi.SetLinearVelocity(id, this.v); }
  moveKinematic(id, p, dt) { this.r.Set(p.x, p.y, p.z); this.bi.MoveKinematic(id, this.r, this.q, dt); }
  moveKinematicQ(id, p, q, dt) { this.r.Set(p.x, p.y, p.z); const qq = new this.J.Quat(q.x, q.y, q.z, q.w); this.bi.MoveKinematic(id, this.r, qq, dt); this.J.destroy(qq); }
  step(dt) { this.jolt.Step(dt, 1); }
}
