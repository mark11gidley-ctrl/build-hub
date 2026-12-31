// STREETFALL cars: a Jolt rigid chassis on four ray-cast wheels.
// Springs and dampers per wheel (load moves to the front under braking and to the outside in turns because the
// forces really act there), a tyre model with a grip peak and a lower sliding grip inside a friction circle,
// an engine torque curve through an automatic gearbox, drag and rolling resistance.
// Crashes push the body panels in at the point of impact, knock off bumpers, mirrors and wheels, pop tyres,
// and a hard frontal hit throws an unbelted driver through the windscreen.
import * as THREE from 'three';
import { L_RIG } from './phys.js';

const V = THREE.Vector3, Q = THREE.Quaternion;
const _v1 = new V(), _v2 = new V(), _v3 = new V(), _v4 = new V(), _v5 = new V(), _q1 = new Q();

// side profiles (z along the car, y up from the ground), wheel arches cut where the wheels are
export const TYPES = {
  sedan: {
    name: 'Sedan', mass: 1420, L: 4.72, W: 1.82, wb: 2.76, track: 1.56, r: .325, clear: .17, drive: 'front', torque: 250, top: 58,
    colors: [0x2f3a48, 0x8b8f94, 0xd9dcdf, 0x5c1e20, 0x24282c, 0x3d4f3a], k: 36000,
    prof: [[-2.36, .32], [-2.39, .62], [-2.27, .9], [-1.78, .97], [-1.42, 1.0], [-.72, 1.42], [.32, 1.44], [1.2, .99], [2.0, .87], [2.37, .69], [2.34, .32]],
    glass: { ws: [[1.18, 1.0], [.34, 1.42]], rw: [[-1.42, 1.01], [-.74, 1.4]], side: [[-1.33, 1.02], [-.76, 1.38], [.3, 1.4], [1.08, 1.02]] },
  },
  hatch: {
    name: 'Hatchback', mass: 1180, L: 4.05, W: 1.76, wb: 2.52, track: 1.52, r: .31, clear: .16, drive: 'front', torque: 190, top: 52,
    colors: [0x9a2a1e, 0xe0e2e2, 0x23476e, 0x3a3d40, 0xc9a23a, 0x6a7f86], k: 31000,
    prof: [[-2.02, .33], [-2.06, .66], [-2.0, 1.1], [-1.8, 1.43], [.25, 1.47], [1.05, 1.0], [1.72, .86], [2.03, .68], [2.01, .33]],
    glass: { ws: [[1.03, 1.01], [.27, 1.45]], rw: [[-1.98, 1.12], [-1.8, 1.4]], side: [[-1.75, 1.04], [-1.66, 1.38], [.22, 1.42], [.95, 1.03]] },
  },
  suv: {
    name: 'SUV', mass: 1980, L: 4.78, W: 1.92, wb: 2.85, track: 1.64, r: .365, clear: .22, drive: 'all', torque: 360, top: 55,
    colors: [0x1f2326, 0x4a4f53, 0xe8e9ea, 0x2b3d2c, 0x6e5a44, 0x5a2a24], k: 48000,
    prof: [[-2.39, .4], [-2.42, .8], [-2.36, 1.2], [-2.24, 1.72], [.55, 1.76], [1.35, 1.2], [2.08, 1.06], [2.4, .84], [2.38, .4]],
    glass: { ws: [[1.32, 1.22], [.56, 1.73]], rw: [[-2.3, 1.25], [-2.22, 1.68]], side: [[-2.18, 1.24], [-2.12, 1.68], [.52, 1.7], [1.24, 1.24]] },
  },
};

const PAINT = new Map();
function paintMat(hex) { let m = PAINT.get(hex); if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, metalness: .55, roughness: .32, envMapIntensity: 1.1 }); PAINT.set(hex, m); } return m; }
const GLASS = new THREE.MeshStandardMaterial({ color: 0x1b2228, metalness: .4, roughness: .06, envMapIntensity: 1.6, transparent: true, opacity: .82 });
const RUBBER = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: .92 });
const RIM = new THREE.MeshStandardMaterial({ color: 0xb9bcbf, metalness: .85, roughness: .3 });
const TRIM = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: .6, metalness: .2 });
const HEAD = new THREE.MeshStandardMaterial({ color: 0xe8eef2, emissive: 0x9aa4aa, emissiveIntensity: .4, roughness: .15 });
const TAIL = new THREE.MeshStandardMaterial({ color: 0x7a0c0c, emissive: 0x500000, emissiveIntensity: .6, roughness: .3 });

function buildBody(T) {
  // outline: profile on top, flat floor with two arches underneath
  const sh = new THREE.Shape(), r = T.r + .055, zf = T.wb / 2, zr = -T.wb / 2, y0 = T.prof[0][1];
  const P = T.prof;
  sh.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], P[i][1]);
  // underside from the front back: front arch, then rear arch
  sh.lineTo(zf + r, y0);
  for (let s = 0; s <= 10; s++) { const a = (s / 10) * Math.PI; sh.lineTo(zf + Math.cos(a) * r, T.r + Math.sin(a) * r * .98); }
  sh.lineTo(zr + r, y0);
  for (let s = 0; s <= 10; s++) { const a = (s / 10) * Math.PI; sh.lineTo(zr + Math.cos(a) * r, T.r + Math.sin(a) * r * .98); }
  sh.lineTo(P[0][0], P[0][1]);
  // resample so there are vertices to dent everywhere
  const pts = sh.getSpacedPoints(Math.round(sh.getLength() / .09));
  const s2 = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(s2, { depth: T.W - .12, steps: 10, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 2, curveSegments: 1 });
  // extruded along +z: rotate so the profile's x becomes the car's z and the extrusion becomes the width (x)
  g.translate(0, 0, -(T.W - .12) / 2);
  const p = g.attributes.position, belt = T.glass.side[0][1] - .02, top = Math.max(...P.map(q => q[1]));
  for (let i = 0; i < p.count; i++) {
    let zc = p.getX(i), y = p.getY(i), x = p.getZ(i);
    // tumblehome: the cabin narrows above the belt line, the ends round off in plan
    if (y > belt) { const k = (y - belt) / Math.max(.01, top - belt); x *= 1 - .13 * k; }
    const endK = Math.max(0, (Math.abs(zc) - (T.L / 2 - .55)) / .55); x *= 1 - .07 * endK * endK;
    p.setXYZ(i, x, y, zc);
  }
  // swapping x and z mirrors the mesh, which turns every triangle inside out: flip the winding back
  for (const name of ['position', 'uv']) {
    const a = g.attributes[name]; if (!a) continue; const n = a.itemSize, arr = a.array;
    if (g.index) break;
    for (let t = 0; t < a.count; t += 3) for (let c = 0; c < n; c++) { const i1 = (t + 1) * n + c, i2 = (t + 2) * n + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; }
  }
  if (g.index) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; } }
  g.computeVertexNormals();
  return g;
}
function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return g;
}

let CAR_ID = 1;
export class Car {
  constructor({ scene, phys, fx, sfx, type = 'sedan', color, pos, yaw = 0 }) {
    this.id = CAR_ID++; this.scene = scene; this.phys = phys; this.fx = fx; this.sfx = sfx;
    const T = this.T = TYPES[type]; this.type = type;
    this.color = color ?? T.colors[(Math.random() * T.colors.length) | 0];
    this.mass = T.mass;
    this.groundY = T.clear + .3; // body origin height above the ground at rest
    // ---------- look ----------
    const root = this.root = new THREE.Group(); scene.add(root);
    const bodyG = buildBody(T); bodyG.translate(0, -this.groundY, 0);
    this.bodyGeo = bodyG; this.orig = Float32Array.from(bodyG.attributes.position.array);
    this.paint = paintMat(this.color);
    const body = this.bodyMesh = new THREE.Mesh(bodyG, this.paint); body.castShadow = true; body.receiveShadow = true; root.add(body);
    const halfW = T.W / 2;
    // glass
    const gy = -this.groundY, G = T.glass, wsx = halfW * .84, top = (v) => v + gy;
    const ws = new THREE.Mesh(quad([wsx, top(G.ws[0][1]), G.ws[0][0] + .02], [-wsx, top(G.ws[0][1]), G.ws[0][0] + .02], [-wsx * .93, top(G.ws[1][1]), G.ws[1][0] + .02], [wsx * .93, top(G.ws[1][1]), G.ws[1][0] + .02]), GLASS);
    const rw = new THREE.Mesh(quad([-wsx, top(G.rw[0][1]), G.rw[0][0] - .02], [wsx, top(G.rw[0][1]), G.rw[0][0] - .02], [wsx * .93, top(G.rw[1][1]), G.rw[1][0] - .02], [-wsx * .93, top(G.rw[1][1]), G.rw[1][0] - .02]), GLASS);
    ws.material = GLASS; root.add(ws, rw);
    this.glass = { ws, rw, side: [] };
    for (const s of [1, -1]) {
      const yb = G.side[0][1], yt = G.side[1][1], k0 = halfW * (1 - .01) * (1 - .0) + .005, k1 = halfW * .87 + .006;
      const S = G.side.map(([z, y], i) => [s * (i === 0 || i === 3 ? k0 : k1), top(y), z]);
      const g = quad(...(s > 0 ? [S[0], S[3], S[2], S[1]] : [S[0], S[1], S[2], S[3]]));
      const m = new THREE.Mesh(g, GLASS); root.add(m); this.glass.side.push(m);
      void yb; void yt;
    }
    // lights, bumpers, mirrors
    const zf = T.L / 2, hy = T.prof[T.prof.length - 2][1] - .12 + gy;
    this.parts = [];
    const part = (mesh, name, hp, at) => { root.add(mesh); const p = { mesh, name, hp, at: at.clone(), on: true }; this.parts.push(p); return p; };
    for (const s of [1, -1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(.34, .1, .06), HEAD); h.position.set(s * (halfW - .3), hy, zf - .02); root.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(.32, .1, .05), TAIL); t.position.set(s * (halfW - .28), T.prof[2][1] - .1 + gy, -zf + .04); root.add(t);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .1), this.paint); mir.position.set(s * (halfW + .06), top(G.side[0][1]) + .07, G.side[3][0] - .15); mir.castShadow = true;
      part(mir, 'mirror', 3, mir.position);
    }
    this.tail = root.children.filter(o => o.material === TAIL);
    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(T.W - .06, .2, .14), TRIM); bumpF.position.set(0, T.prof[0][1] + .1 + gy, zf + .02); bumpF.castShadow = true;
    const bumpR = new THREE.Mesh(new THREE.BoxGeometry(T.W - .06, .2, .14), TRIM); bumpR.position.set(0, T.prof[0][1] + .1 + gy, -zf - .02); bumpR.castShadow = true;
    part(bumpF, 'bumper', 7, bumpF.position); part(bumpR, 'bumper', 7, bumpR.position);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: .5 })); plate.position.set(0, bumpR.position.y + .02, -zf - .1); plate.rotation.y = Math.PI; root.add(plate);
    // wheels
    this.wheels = [];
    const wy = .1; // spring mount height in body space
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const g = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(T.r, T.r, .225, 22, 1), RUBBER); tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(T.r * .64, T.r * .64, .232, 16, 1), RIM); rim.rotation.z = Math.PI / 2; g.add(rim);
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.24, .045, T.r * 1.1), TRIM); sp.rotation.x = k * Math.PI * 2 / 5; sp.position.x = sx * .02; g.add(sp); }
      root.add(g);
      this.wheels.push({
        mesh: g, sx, sz, front: sz > 0, mount: new V(sx * T.track / 2, wy, sz * T.wb / 2), rest: .36, comp: 0, prevComp: 0, contact: false, spin: 0, steer: 0,
        driven: T.drive === 'all' || (T.drive === 'front' ? sz > 0 : sz < 0), popped: false, on: true, slip: 0, N: 0, hitKey: -1, hp: 10,
      });
    }
    // ---------- physics ----------
    const J = phys.J;
    const lower = new J.BoxShapeSettings(new J.Vec3(halfW - .04, .26, T.L / 2 - .04), .05);
    const cabinH = (Math.max(...T.prof.map(q => q[1])) - T.glass.side[0][1]) / 2;
    const cabin = new J.BoxShapeSettings(new J.Vec3(halfW * .82, cabinH, (T.glass.side[3][0] - T.glass.side[0][0]) / 2), .05);
    const cs = new J.StaticCompoundShapeSettings();
    const lowerY = (T.prof[0][1] + T.glass.side[0][1]) / 2 - this.groundY;
    cs.AddShape(new J.Vec3(0, lowerY, 0), new J.Quat(0, 0, 0, 1), lower, 0);
    cs.AddShape(new J.Vec3(0, T.glass.side[0][1] + cabinH - this.groundY, (T.glass.side[3][0] + T.glass.side[0][0]) / 2), new J.Quat(0, 0, 0, 1), cabin, 0);
    // centre of mass: low and a little forward of the middle (engine up front), about 0.5 m off the ground
    const off = new J.OffsetCenterOfMassShapeSettings(new J.Vec3(0, .52 - this.groundY - (lowerY + .1), .15), cs);
    const shape = off.Create().Get();
    const p0 = pos || new V();
    const qy = new Q().setFromAxisAngle(new V(0, 1, 0), yaw);
    this.body = phys.body(shape, [p0.x, p0.y + this.groundY + .05, p0.z], [qy.x, qy.y, qy.z, qy.w], { motion: 'dynamic', layer: L_RIG, mass: T.mass, friction: .45, restitution: .05, linDamp: .02, angDamp: .25, sleep: true, ccd: true });
    this.key = phys.key(this.body);
    phys.owner.set(this.key, { k: 'rig', car: this });
    this.filter = phys.ignoreFilter(this.body);
    // ---------- state ----------
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.gear = 1; this.rpm = 900; this.shiftT = 0; this.reverse = false;
    this.health = 100; this.fire = 0; this.smoke = 0; this.dead = false; this.engineOn = false;
    this.driver = null; this.seatLocal = new V(.37, .02 - this.groundY + .55, -.1);
    this.pos = new V(); this.quat = new Q(); this.vel = new V(); this.fwd = new V(); this.speed = 0; this.prevVel = new V();
    this.dentDirty = false; this.dentT = 0; this.lastHit = 0; this.ws = true;
    this.sync();
  }
  // ---------- physics, called before every physics step ----------
  prePhysics(dt) {
    const J = this.phys.J, b = this.body, ph = this.phys;
    const p = b.GetPosition(), px = p.GetX(), py = p.GetY(), pz = p.GetZ();
    const r = b.GetRotation(); const q = _q1.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    const lv = b.GetLinearVelocity(), lvx = lv.GetX(), lvy = lv.GetY(), lvz = lv.GetZ();
    const av = b.GetAngularVelocity(), avx = av.GetX(), avy = av.GetY(), avz = av.GetZ();
    const com = b.GetCenterOfMassPosition(), cx = com.GetX(), cy = com.GetY(), cz = com.GetZ();
    const up = _v1.set(0, 1, 0).applyQuaternion(q), fwd = _v2.set(0, 0, 1).applyQuaternion(q), right = _v3.set(-1, 0, 0).applyQuaternion(q);
    const T = this.T, inp = this.input;
    const speedF = lvx * fwd.x + lvy * fwd.y + lvz * fwd.z;
    const sp = Math.hypot(lvx, lvy, lvz);
    if (!b.IsActive() && (Math.abs(inp.throttle) > .01 || Math.abs(inp.steer) > .01)) ph.activate(b);
    if (!b.IsActive()) return;
    // steering: less lock at speed, eased
    const maxSt = .6 / (1 + Math.abs(speedF) / 16);
    const tgt = inp.steer * maxSt;
    this.steer = (this.steer || 0) + Math.max(-dt * 2.6, Math.min(dt * 2.6, tgt - (this.steer || 0)));
    // engine and gearbox (automatic)
    const ratios = [0, 3.6, 2.15, 1.45, 1.08, .86, .7], fin = 3.7, rev = 3.4;
    const alive = !this.dead && this.engineOn;
    let throttle = alive ? Math.max(0, inp.throttle) : 0, brake = Math.max(0, inp.brake);
    // brake held while (nearly) stopped selects reverse; throttle selects drive again
    if (this.reverse) { if (inp.throttle > .1 && speedF > -1) this.reverse = false; else { throttle = alive ? brake : 0; brake = Math.max(0, inp.throttle); } }
    else if (brake > .1 && throttle < .05 && speedF < .8 && alive) { this.reverse = true; throttle = brake; brake = 0; }
    const ratio = this.reverse ? rev : ratios[this.gear];
    const wheelW = Math.abs(speedF) / T.r;
    let rpm = Math.max(850, wheelW * ratio * fin * 60 / (2 * Math.PI));
    if (this.shiftT > 0) { this.shiftT -= dt; throttle *= .1; }
    else if (!this.reverse) {
      if (rpm > 6300 && this.gear < 6) { this.gear++; this.shiftT = .28; }
      else if (rpm < 2100 && this.gear > 1) { this.gear--; this.shiftT = .2; }
    }
    // clutch slip at pull-away: engine can rev above wheel speed
    const free = Math.min(1, wheelW * ratio * fin * 60 / (2 * Math.PI) / 1400);
    rpm = Math.max(rpm, 900 + (1 - free) * throttle * 2600);
    this.rpm += (Math.min(6800, rpm) - this.rpm) * Math.min(1, dt * 12);
    const tq = T.torque * Math.max(.35, 1 - Math.pow((this.rpm - 4300) / 4300, 2) * .55) * (this.rpm > 6700 ? 0 : 1);
    const drivenN = this.wheels.filter(w => w.driven && w.on).length || 1;
    let driveF = throttle * tq * ratio * fin * .88 / T.r / drivenN * (this.reverse ? -1 : 1);
    if (Math.abs(speedF) > T.top || (this.reverse && speedF < -7.5)) driveF = 0;
    // engine braking off throttle
    const engBrake = alive && !this.reverse && throttle < .05 ? Math.sign(speedF) * Math.min(260, Math.abs(speedF) * 60) / drivenN : 0;
    // aero drag + rolling resistance on the body
    const drag = .5 * 1.2 * .31 * 2.25;
    ph.force(b, [-lvx * sp * drag, -lvy * sp * drag * .2, -lvz * sp * drag]);
    // wheels
    let grounded = 0; this.skid = 0;
    const loadShare = this.mass * 9.81 / 4;
    for (const w of this.wheels) {
      if (!w.on) { w.contact = false; continue; }
      // ray from the mount straight down the suspension
      const m = _v4.copy(w.mount).applyQuaternion(q); const ox = px + m.x, oy = py + m.y, oz = pz + m.z;
      const len = w.rest + T.r * (w.popped ? .72 : 1);
      const hit = ph.rayF([ox, oy, oz], [-up.x * len, -up.y * len, -up.z * len], L_RIG, this.filter);
      w.prevComp = w.comp;
      if (!hit) { w.contact = false; w.comp = 0; w.N = 0; continue; }
      grounded++;
      w.contact = true; w.hitKey = hit.key;
      const dist = hit.f * len, rr = T.r * (w.popped ? .72 : 1);
      w.comp = Math.max(0, Math.min(w.rest, w.rest - (dist - rr)));
      const cdot = (w.comp - w.prevComp) / dt;
      let N = T.k * w.comp + (cdot > 0 ? 3200 : 3900) * cdot * (this.mass / 1400);
      if (w.comp > w.rest - .06) N += (w.comp - (w.rest - .06)) * 350000; // bump stop
      N = Math.max(0, N); w.N = N;
      const hx = ox - up.x * dist, hy = oy - up.y * dist, hz = oz - up.z * dist;
      // contact patch velocity
      const rx = hx - cx, ry = hy - cy, rz = hz - cz;
      const vx = lvx + (avy * rz - avz * ry), vy = lvy + (avz * rx - avx * rz), vz = lvz + (avx * ry - avy * rx);
      // wheel heading
      const st = w.front ? this.steer : 0, cs = Math.cos(st), sn = Math.sin(st);
      const fx = fwd.x * cs + right.x * -sn, fy = fwd.y * cs + right.y * -sn, fz = fwd.z * cs + right.z * -sn;
      const sxv = right.x * cs + fwd.x * sn, syv = right.y * cs + fwd.y * sn, szv = right.z * cs + fwd.z * sn;
      const vf = vx * fx + vy * fy + vz * fz, vs = vx * sxv + vy * syv + vz * szv;
      const mu = (w.popped ? .55 : 1.0) * (this.surfMu || 1);
      // lateral: kill the sideways slide this step, but never more than the tyre can give at this slip angle
      const alpha = Math.atan2(vs, Math.max(Math.abs(vf), 1.2));
      const peak = mu * N * Math.sin(1.35 * Math.atan(9 * Math.abs(alpha)));
      const kill = Math.abs(vs) * (loadShare / 9.81) / dt * .9;
      let Fy = -Math.sign(vs) * Math.min(kill, peak);
      // longitudinal: drive, brakes, handbrake, rolling resistance
      let Fx = 0;
      if (w.driven) Fx += driveF - engBrake;
      const brakeMax = (w.front ? .62 : .38) * 2 * 1.05 * this.mass * 9.81 / 2 * brake;
      const stopF = Math.abs(vf) * (loadShare / 9.81) / dt;
      Fx -= Math.sign(vf) * Math.min(brakeMax, stopF);
      let hand = false;
      if (!w.front && inp.handbrake > .5) { hand = true; Fx = -Math.sign(vf) * Math.min(stopF, mu * N * .8); Fy *= .42; }
      Fx -= vf * 14 + Math.sign(vf) * Math.min(stopF, N * .012);
      // friction circle; past the limit the tyre slides on its lower grip
      const lim = mu * N, tot = Math.hypot(Fx, Fy);
      let slide = 0;
      if (tot > lim && tot > 0) { const k = lim * .88 / tot; Fx *= k; Fy *= k; slide = tot / lim - 1; }
      if (Math.abs(alpha) > .16 && Math.abs(vs) > 2) slide = Math.max(slide, Math.abs(alpha));
      if (hand && Math.abs(vf) > 3) slide = Math.max(slide, .6);
      w.slip = slide; this.skid = Math.max(this.skid, slide * Math.min(1, sp / 8));
      // apply at the contact patch: spring along the suspension, tyre forces in the road plane
      const Fxw = up.x * N + fx * Fx + sxv * Fy, Fyw = up.y * N + fy * Fx + syv * Fy, Fzw = up.z * N + fz * Fx + szv * Fy;
      ph.force(b, [Fxw, Fyw, Fzw], [hx, hy, hz]);
      // whatever the wheel stands on gets pushed back (run over a body and it is squashed, not ignored)
      const ow = ph.owner.get(hit.key);
      if (ow && ow.dummy && N > 300) { if (this.onRunOver) this.onRunOver(ow.dummy, ow.part, N, vf); }
      w.spin += (w.driven && slide > .2 && throttle > .5 ? vf / T.r + 30 : vf / T.r) * dt;
      w.vf = vf;
    }
    // anti-roll bars: share load across each axle
    for (const [a, c] of [[0, 1], [2, 3]]) {
      const A = this.wheels[a], C = this.wheels[c]; if (!A.contact || !C.contact) continue;
      const d = (A.comp - C.comp) * 14000;
      const pa = _v4.copy(A.mount).applyQuaternion(q), pc = _v5.copy(C.mount).applyQuaternion(q);
      ph.force(b, [up.x * -d, up.y * -d, up.z * -d], [px + pa.x, py + pa.y, pz + pa.z]);
      ph.force(b, [up.x * d, up.y * d, up.z * d], [px + pc.x, py + pc.y, pz + pc.z]);
    }
    this.grounded = grounded;
    this.speedF = speedF;
  }
  // ---------- after the physics step ----------
  sync() {
    const b = this.body, p = b.GetPosition(), r = b.GetRotation();
    this.pos.set(p.GetX(), p.GetY(), p.GetZ()); this.quat.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    const v = b.GetLinearVelocity(); this.vel.set(v.GetX(), v.GetY(), v.GetZ());
    this.fwd.set(0, 0, 1).applyQuaternion(this.quat); this.speed = this.vel.length();
    this.root.position.copy(this.pos); this.root.quaternion.copy(this.quat);
    for (const w of this.wheels) {
      if (!w.on) continue;
      const rr = this.T.r * (w.popped ? .72 : 1);
      w.mesh.position.set(w.mount.x, w.mount.y - (w.rest - w.comp) - (w.contact ? 0 : 0), w.mount.z);
      if (!w.contact) w.mesh.position.y = w.mount.y - w.rest;
      w.mesh.rotation.set(0, 0, 0); w.mesh.rotateY(w.front ? this.steer || 0 : 0); w.mesh.rotateX(w.spin);
      w.mesh.scale.setScalar(1); if (w.popped) w.mesh.scale.set(1, .86, .86);
      void rr;
    }
  }
  // ---------- per frame: sound, smoke, fire, lights ----------
  update(dt, t) {
    const braking = this.input.brake > .2 && !this.reverse;
    for (const m of this.tail) m.material = braking ? TAIL_ON : TAIL;
    if (this.dentDirty && t - this.dentT > .12) { this.dentDirty = false; this.dentT = t; this.bodyGeo.computeVertexNormals(); this.bodyGeo.attributes.position.needsUpdate = true; }
    // skid marks and tyre smoke
    if (this.skid > .25 && this.grounded) {
      for (const w of this.wheels) if (w.contact && w.slip > .25) {
        const wp = _v4.copy(w.mesh.position).applyQuaternion(this.quat).add(this.pos);
        if (Math.random() < .35) this.fx.puff(_v5.set(wp.x, wp.y - this.T.r * .8, wp.z), .5, 0xd8d8d8, 1, .4);
        if (this.onSkid) this.onSkid(wp, w);
      }
    }
    const hood = _v4.set(0, .1, this.T.L / 2 - .7).applyQuaternion(this.quat).add(this.pos);
    if (this.health < 45) { this.smoke += dt * (1 + (45 - this.health) / 15); while (this.smoke > .12) { this.smoke -= .12; this.fx.puff(hood, .45, this.health < 15 ? 0x2a2a2a : 0x9a9a9a, 1, 1.2); } }
    if (this.fire > 0) {
      this.fire += dt;
      if (Math.random() < .8) this.fx.fire(hood, 2);
      if (Math.random() < .3) this.fx.puff(hood.clone().add(_v5.set(0, .6, 0)), .9, 0x1c1c1c, 1, 2.2);
      if (this.fire > 22 && !this.exploded) { this.exploded = true; if (this.onExplode) this.onExplode(this); }
    }
  }
  // ---------- damage ----------
  // e: contact event; inward: unit vector pointing into the car at the hit; rel: closing speed (m/s); otherMass (kg, 0 = static)
  crash(point, inward, rel, otherMass) {
    const t = performance.now() / 1000;
    const heavy = otherMass === 0 ? 1 : Math.min(1, otherMass / this.mass);
    const sev = Math.max(0, rel - 2.5) * (.4 + .6 * heavy);
    if (sev <= 0) return 0;
    // dent the panels around the hit
    const lp = _v4.copy(point).sub(this.pos).applyQuaternion(_q1.copy(this.quat).invert());
    const ld = _v5.copy(inward).applyQuaternion(_q1).normalize();
    const R = .45 + sev * .045, depth = Math.min(.42, sev * .028);
    const pa = this.bodyGeo.attributes.position, A = pa.array, O = this.orig;
    for (let i = 0; i < pa.count; i++) {
      const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
      const dx = x - lp.x, dy = y - lp.y, dz = z - lp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R) continue;
      const k = depth * Math.pow(1 - d / R, 2) * (.7 + Math.random() * .3);
      let nx = x + ld.x * k, ny = y + ld.y * k, nz = z + ld.z * k;
      // never more than 45 cm from where the panel started
      const ox = nx - O[i * 3], oy = ny - O[i * 3 + 1], oz = nz - O[i * 3 + 2], ol = Math.hypot(ox, oy, oz);
      if (ol > .45) { const s = .45 / ol; nx = O[i * 3] + ox * s; ny = O[i * 3 + 1] + oy * s; nz = O[i * 3 + 2] + oz * s; }
      A[i * 3] = nx; A[i * 3 + 1] = ny; A[i * 3 + 2] = nz;
    }
    pa.needsUpdate = true; this.dentDirty = true;
    // parts near the hit come loose
    for (const pt of this.parts) if (pt.on && pt.at.distanceTo(lp) < R + .35) { pt.hp -= sev; if (pt.hp <= 0) this.detach(pt, inward.clone().negate().multiplyScalar(2 + sev * .2)); }
    for (const w of this.wheels) if (w.on && w.mount.distanceTo(lp) < .9) {
      if (sev > 8 && Math.random() < .5) w.popped = true;
      w.hp -= sev; if (w.hp <= 0 && sev > 11) this.detachWheel(w, inward.clone().negate().multiplyScalar(3));
    }
    // glass
    if (sev > 7 && lp.z > this.T.L / 2 - 1.6 && this.glass.ws.visible) this.breakGlass('ws');
    if (sev > 7 && lp.z < -this.T.L / 2 + 1.4 && this.glass.rw.visible) this.breakGlass('rw');
    if (sev > 6) for (const g of this.glass.side) if (g.visible && Math.sign(lp.x) === Math.sign(g.geometry.attributes.position.getX(0)) && Math.abs(lp.z) < this.T.L / 2 - .9) this.breakGlass(g);
    this.health -= sev * sev * .55;
    if (this.health <= 0 && !this.dead) { this.dead = true; this.engineOn = false; }
    if (this.health < -70 && !this.fire) this.ignite();
    this.lastHit = t;
    return sev;
  }
  ignite() { if (!this.fire) this.fire = .01; }
  breakGlass(which) {
    const g = which === 'ws' ? this.glass.ws : which === 'rw' ? this.glass.rw : which;
    if (!g.visible) return; g.visible = false;
    const c = new V(); g.geometry.computeBoundingBox(); g.geometry.boundingBox.getCenter(c); c.applyQuaternion(this.quat).add(this.pos);
    this.fx.shards(c, new V(.6, .3, .3), 0x9fb8c2, 26); if (this.sfx) this.sfx.impact('glass', 1, .8, 1);
  }
  detach(pt, vel) {
    pt.on = false;
    const m = pt.mesh, wp = m.getWorldPosition(new V()), wq = m.getWorldQuaternion(new Q());
    m.removeFromParent(); this.scene.add(m); m.position.copy(wp); m.quaternion.copy(wq);
    const gp = m.geometry.parameters, J = this.phys.J;
    const body = this.phys.body(this.phys.box(gp.width / 2, gp.height / 2, gp.depth / 2, 400), [wp.x, wp.y, wp.z], [wq.x, wq.y, wq.z, wq.w], { motion: 'dynamic', mass: pt.name === 'bumper' ? 9 : 1.2 });
    this.phys.setVel(body, [this.vel.x + vel.x, this.vel.y + vel.y + 1, this.vel.z + vel.z], [Math.random() * 4, Math.random() * 4, Math.random() * 4]);
    this.phys.owner.set(this.phys.key(body), { k: 'junk' });
    if (this.onDebris) this.onDebris({ mesh: m, body });
    void J;
  }
  detachWheel(w, vel) {
    w.on = false; w.contact = false;
    const m = w.mesh, wp = m.getWorldPosition(new V()), wq = m.getWorldQuaternion(new Q());
    m.removeFromParent(); this.scene.add(m); m.position.copy(wp); m.quaternion.copy(wq);
    const J = this.phys.J;
    const s = new J.CylinderShapeSettings(.11, this.T.r, .04); s.mDensity = 300;
    const sh = new J.RotatedTranslatedShapeSettings(new J.Vec3(0, 0, 0), new J.Quat(0, 0, Math.SQRT1_2, Math.SQRT1_2), s).Create().Get();
    const body = this.phys.body(sh, [wp.x, wp.y, wp.z], [wq.x, wq.y, wq.z, wq.w], { motion: 'dynamic', mass: 18, friction: .9 });
    this.phys.setVel(body, [this.vel.x + vel.x, this.vel.y + 1.5, this.vel.z + vel.z], [Math.random() * 8, 0, Math.random() * 8]);
    this.phys.owner.set(this.phys.key(body), { k: 'junk' });
    if (this.onDebris) this.onDebris({ mesh: m, body });
    if (this.sfx) this.sfx.impact('steel', 1, .7, 1);
  }
  // bullet into the car: holes in panels, glass breaks, a tyre pops, enough rounds in the fuel tank set it alight
  shot(point, dir) {
    const lp = _v4.copy(point).sub(this.pos).applyQuaternion(_q1.copy(this.quat).invert());
    for (const w of this.wheels) if (w.on && !w.popped && w.mount.clone().setY(w.mount.y - w.rest + .1).distanceTo(lp) < this.T.r + .12) { w.popped = true; this.fx.puff(point, .3, 0x3a3a3a, 3, .3); if (this.sfx) this.sfx.impact('steel', .5, .5, 1); return 'tyre'; }
    for (const g of [this.glass.ws, this.glass.rw, ...this.glass.side]) {
      if (!g.visible) continue; g.geometry.computeBoundingBox(); const bb = g.geometry.boundingBox.clone().expandByScalar(.08);
      if (bb.containsPoint(lp)) { this.breakGlass(g === this.glass.ws ? 'ws' : g === this.glass.rw ? 'rw' : g); return 'glass'; }
    }
    this.health -= 2.5; this.fx.sparks(point, 6, dir.clone().negate(), 0xffd08a, 4);
    if (lp.z < -this.T.L / 2 + 1.1 && lp.y < 0 && Math.random() < .12) this.ignite(); // fuel tank sits under the rear seat
    if (this.health <= 0 && !this.dead) { this.dead = true; this.engineOn = false; }
    return 'body';
  }
  setGhost(on) { /* for the seat: nothing to do on the car */ void on; }
  remove() {
    if (this.body) { this.phys.remove(this.body); this.body = null; }
    this.root.removeFromParent();
  }
  worldSeat(out = new V()) { return out.copy(this.seatLocal).applyQuaternion(this.quat).add(this.pos); }
  doorPoint(out = new V()) { return out.set(this.T.W / 2 + .7, -this.groundY + .1, .2).applyQuaternion(this.quat).add(this.pos); }
}
const TAIL_ON = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: 2.2, roughness: .3 });
