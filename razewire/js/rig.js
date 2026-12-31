// RAZEWIRE wrecker: a hover truck with a crane turret, a wrecking ball on a winch rope, a ram boost and sticky charges.
// The hull floats on four ray springs (so it rides over rubble), stays upright with a torque, and steers by yaw rate.
// The crane turns toward where the camera looks; the ball hangs from a kinematic hook on a distance constraint.
import * as THREE from 'three';
import { L_RIG, L_BALL, L_GHOST } from './phys.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

function stripeTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#111'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#ffc21a';
  for (let x = -32; x < 160; x += 24) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 12, 32); g.lineTo(x + 28, 0); g.lineTo(x + 16, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export class Rig {
  constructor({ phys, scene, destr, fx, sfx, quality }) {
    this.phys = phys; this.scene = scene; this.destr = destr; this.fx = fx; this.sfx = sfx; this.Q = quality;
    this.mass = 7000; this.half = new THREE.Vector3(1.3, .55, 2.1);
    this.hoverH = 1.35; this.k = this.mass * 9.81 / (4 * .42); this.c = 2 * Math.sqrt(this.k * this.mass / 4) * .55;
    this.I = this.mass * (2.6 * 2.6 + 4.2 * 4.2) / 12;
    this.ropeL = 5.4; this.ropeTarget = 5.4; this.slamHeld = false; this.slamT = 0;
    this.ramT = 0; this.ramCd = 0; this.turretYaw = 0; this.charges = []; this.maxCharges = 0; this.detonating = null;
    this.speed = 0; this.flipT = 0; this.grounded = 0;
    this.corners = [[-1.05, -.5, -1.75], [1.05, -.5, -1.75], [-1.05, -.5, 1.75], [1.05, -.5, 1.75]];
    this._buildVisual();
  }
  _buildVisual() {
    const G = this.group = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x23272f, metalness: .6, roughness: .42 });
    const mid = new THREE.MeshStandardMaterial({ color: 0x3a404c, metalness: .5, roughness: .5 });
    const paint = new THREE.MeshStandardMaterial({ color: 0xff6a12, metalness: .35, roughness: .45 });
    const neonA = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2bd6, emissiveIntensity: 2.6 });
    const neonB = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x22e6ff, emissiveIntensity: 2.4 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0b1a22, metalness: .9, roughness: .08, emissive: 0x0a3a48, emissiveIntensity: .6 });
    const stripe = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: .6, emissive: 0x332200, emissiveIntensity: .4 });
    const box = (w, h, d, m, x, y, z, parent = G) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = this.Q.shadows; parent.add(o); return o; };
    box(2.6, .62, 4.2, dark, 0, -.1, 0);
    box(2.3, .34, 3.5, mid, 0, .36, -.15);
    box(2.75, .28, .5, stripe, 0, -.18, 2.2); box(2.75, .28, .4, stripe, 0, -.18, -2.2);
    // cab with dark glass
    box(1.9, .78, 1.15, mid, 0, .92, 1.3);
    box(1.8, .5, .06, glass, 0, 1.0, 1.89);
    box(.06, .45, .9, glass, .96, 1.0, 1.3); box(.06, .45, .9, glass, -.96, 1.0, 1.3);
    // neon trim
    box(.05, .06, 3.9, neonA, 1.32, .12, 0); box(.05, .06, 3.9, neonA, -1.32, .12, 0);
    box(2.0, .05, .05, neonB, 0, .55, -1.92);
    // headlights
    for (const sx of [-.85, .85]) box(.42, .14, .05, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff2d8, emissiveIntensity: 3 }), sx, .08, 2.12);
    // hover pods with glowing rings
    this.pods = [];
    for (const c of this.corners) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.5, .58, .34, 16), dark); p.position.set(c[0] * 1.08, -.38, c[2]); G.add(p);
      const r = new THREE.Mesh(new THREE.TorusGeometry(.42, .06, 6, 20), neonB); r.rotation.x = Math.PI / 2; r.position.set(c[0] * 1.08, -.56, c[2]); G.add(r);
      this.pods.push(r);
    }
    // under-glow
    if (this.Q.lights) { this.glowLight = new THREE.PointLight(0x22e6ff, 14, 7, 1.6); this.glowLight.position.set(0, -.9, 0); G.add(this.glowLight); }
    if (this.Q.lights) {
      const sl = new THREE.SpotLight(0xfff0d0, 90, 38, .55, .5, 1.4); sl.position.set(0, .3, 2.1); sl.target.position.set(0, -1.2, 14); G.add(sl); G.add(sl.target); this.spot = sl;
    }
    this.scene.add(G);
    // turret + boom are separate so they can face the camera, not the hull
    this.turret = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.62, .72, .4, 18), mid); base.position.y = 0; this.turret.add(base);
    this.boom = new THREE.Mesh(new THREE.BoxGeometry(.36, .36, 1), paint); this.boom.castShadow = this.Q.shadows; this.scene.add(this.boom);
    this.boomStripe = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1), neonA); this.scene.add(this.boomStripe);
    this.pulley = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .3, 12), dark); this.pulley.rotation.z = Math.PI / 2; this.scene.add(this.pulley);
    this.scene.add(this.turret);
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: .8, roughness: .35 }));
    this.scene.add(this.cable);
    // the ball: dark steel with a glowing seam
    const bg = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.SphereGeometry(.85, 28, 18), new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: .85, roughness: .32 }));
    bm.castShadow = this.Q.shadows; bg.add(bm);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(.86, .045, 6, 40), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff2bd6, emissiveIntensity: 2.4 })); bg.add(seam);
    const lug = new THREE.Mesh(new THREE.TorusGeometry(.18, .06, 6, 12), dark); lug.position.y = .92; bg.add(lug);
    this.ballMesh = bg; this.scene.add(bg);
    // aim marker on the ground under the ball
    const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .85, 32), new THREE.MeshBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: .45, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; this.marker = ring; this.scene.add(ring);
    // charge mesh template
    this.chargeGeo = new THREE.BoxGeometry(.34, .2, .34);
    this.chargeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .5, emissive: 0xff2020, emissiveIntensity: 0 });
  }
  setVisible(v) { for (const o of [this.group, this.turret, this.boom, this.boomStripe, this.pulley, this.cable, this.ballMesh, this.marker]) o.visible = v; }
  spawn(x, z, yaw = 0) {
    this.despawn();
    const P = this.phys;
    _q.setFromAxisAngle(UP, yaw);
    this.body = P.body(P.box(this.half.x, this.half.y, this.half.z, 1000), [x, this.hoverH + .2, z], [_q.x, _q.y, _q.z, _q.w], { motion: 'dynamic', layer: L_RIG, mass: this.mass, friction: .35, restitution: .05, linDamp: .15, angDamp: .9, sleep: false });
    P.owner.set(P.key(this.body), { k: 'rig' });
    this.turretYaw = yaw;
    const tip = this._tip(new THREE.Vector3());
    this.hook = P.body(P.sphere(.15), [tip.x, tip.y, tip.z], null, { motion: 'kinematic', layer: L_GHOST });
    this.ball = P.body(P.sphere(.85, 1000), [tip.x, tip.y - this.ropeL, tip.z], null, { motion: 'dynamic', layer: L_BALL, mass: 2200, friction: .5, restitution: .12, ccd: true, linDamp: .04, angDamp: .3, sleep: false });
    P.owner.set(P.key(this.ball), { k: 'ball' });
    const J = P.J, s = new J.DistanceConstraintSettings();
    s.mSpace = J.EConstraintSpace_WorldSpace;
    s.mPoint1 = new J.RVec3(tip.x, tip.y, tip.z); s.mPoint2 = new J.RVec3(tip.x, tip.y - this.ropeL + .85, tip.z);
    s.mMinDistance = 0; s.mMaxDistance = this.ropeL - .85;
    this.rope = s.Create(this.hook, this.ball); this.ropeC = J.castObject(this.rope, J.DistanceConstraint); P.ps.AddConstraint(this.rope);
    this.ropeL = this.ropeTarget = 5.4; this.ramT = 0; this.ramCd = 0; this.flipT = 0;
    this.pos = new THREE.Vector3(x, this.hoverH, z); this.quat = _q.clone(); this.vel = new THREE.Vector3();
    this.ballPos = new THREE.Vector3(tip.x, tip.y - this.ropeL, tip.z);
    this._readState(); this.updateVisual(0);
  }
  despawn() {
    const P = this.phys;
    if (this.rope) { P.ps.RemoveConstraint(this.rope); this.rope = null; this.ropeC = null; }
    for (const k of ['body', 'hook', 'ball']) if (this[k]) { P.remove(this[k]); this[k] = null; }
    for (const ch of this.charges) this.scene.remove(ch.mesh);
    this.charges = []; this.detonating = null;
  }
  _readState() {
    const b = this.body; let p = b.GetPosition(); this.pos.set(p.GetX(), p.GetY(), p.GetZ());
    const r = b.GetRotation(); this.quat.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    p = b.GetLinearVelocity(); this.vel.set(p.GetX(), p.GetY(), p.GetZ());
    p = b.GetAngularVelocity(); this.angVel = (this.angVel || new THREE.Vector3()).set(p.GetX(), p.GetY(), p.GetZ());
    p = this.ball.GetPosition(); this.ballPos.set(p.GetX(), p.GetY(), p.GetZ());
    p = this.ball.GetLinearVelocity(); this.ballVel = (this.ballVel || new THREE.Vector3()).set(p.GetX(), p.GetY(), p.GetZ());
  }
  _tip(out) {
    const base = this.pos ? this.pos : new THREE.Vector3(0, this.hoverH, 0);
    const up = this.quat ? _v3.copy(UP).applyQuaternion(this.quat) : _v3.copy(UP);
    // tip sits above and ahead of the turret in the direction the crane faces
    out.copy(base).addScaledVector(up, .95);
    out.x += Math.sin(this.turretYaw) * 5.3; out.z += Math.cos(this.turretYaw) * 5.3; out.y += 3.6;
    return out;
  }
  yaw() { const f = _v.set(0, 0, 1).applyQuaternion(this.quat); return Math.atan2(f.x, f.z); }
  // input: {mx, mz (world move vector, |m|<=1) or throttle/steer, aimYaw, slam, ram, boost}
  step(dt, input) {
    if (!this.body) return;
    const P = this.phys;
    this._readState();
    const m = this.mass, q = this.quat;
    const fwd = _v.set(0, 0, 1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const right = _v2.set(fwd.z, 0, -fwd.x);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    // ---- hover springs ----
    let gc = 0;
    for (let i = 0; i < 4; i++) {
      const c = this.corners[i];
      const wp = new THREE.Vector3(c[0], c[1], c[2]).applyQuaternion(q).add(this.pos);
      const len = 3.2;
      const h = P.ray([wp.x, wp.y + .3, wp.z], [0, -len, 0]);
      let dist = h ? h.f * len - .3 : wp.y;          // fallback: the ground plane at y=0
      if (!h && wp.y > len) dist = 99;
      if (dist < this.hoverH) {
        gc++;
        const comp = this.hoverH - dist;
        const r = wp.clone().sub(this.pos);
        const pv = new THREE.Vector3().crossVectors(this.angVel, r).add(this.vel);
        let f = this.k * comp - this.c * pv.y;
        f = Math.max(0, Math.min(f, m * 9.81 * 2.5));
        P.force(this.body, [0, f, 0], [wp.x, wp.y, wp.z]);
      }
    }
    this.grounded = gc;
    // ---- keep upright ----
    const axis = new THREE.Vector3().crossVectors(up, UP);
    const kp = this.I * 22, kd = this.I * 6;
    const wh = this.angVel.clone(); const wy = wh.dot(UP); wh.addScaledVector(UP, -wy);
    P.torque(this.body, [axis.x * kp - wh.x * kd, axis.y * kp - wh.y * kd, axis.z * kp - wh.z * kd]);
    // ---- drive ----
    let throttle = 0, yawRateT = 0;
    const vf = this.vel.dot(fwd), vl = this.vel.dot(right);
    const maxSp = (input.boost ? 19 : 14);
    if (input.mx !== undefined && (input.mx || input.mz)) {
      const mag = Math.min(1, Math.hypot(input.mx, input.mz));
      const tyaw = Math.atan2(input.mx, input.mz), cy = Math.atan2(fwd.x, fwd.z);
      let d = tyaw - cy; d = Math.atan2(Math.sin(d), Math.cos(d));
      // stick pointing behind the truck backs it up instead of spinning it round
      const reverse = Math.abs(d) > 2.2 && vf < 4;
      if (reverse) { d = Math.atan2(Math.sin(d + Math.PI), Math.cos(d + Math.PI)); throttle = -mag * .7; }
      else throttle = mag * Math.max(.15, Math.cos(Math.min(1.4, Math.abs(d))));
      yawRateT = Math.max(-2, Math.min(2, d * 3.2));
    } else if (input.throttle || input.steer) {
      throttle = input.throttle || 0;
      yawRateT = -(input.steer || 0) * 1.9 * (vf < -1 ? -1 : 1);
    }
    const vT = throttle * maxSp;
    const brake = Math.abs(vT) < Math.abs(vf) - .5 || vT * vf < 0, fcap = m * (brake ? 15 : 8);
    const fd = Math.max(-fcap, Math.min(fcap, m * (brake ? 5 : 3.2) * (vT - vf))) * (gc ? 1 : .25);
    const fl = -m * 7 * vl * (gc ? 1 : .2);
    P.force(this.body, [fwd.x * fd + right.x * fl, 0, fwd.z * fd + right.z * fl]);
    const yawK = this.I * 7 * (gc ? 1 : .3);
    P.torque(this.body, [0, yawK * (yawRateT - wy), 0]);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // ---- ram ----
    this.ramCd = Math.max(0, this.ramCd - dt); this.ramT = Math.max(0, this.ramT - dt);
    if (input.ram && this.ramCd <= 0) {
      this.ramCd = 2.2; this.ramT = .7;
      P.impulse(this.body, [fwd.x * m * 15, .8 * m, fwd.z * m * 15]);
      this.sfx.whoosh(); this.fx.addShake(.15);
      this.fx.sparks(this.pos.clone().addScaledVector(fwd, -2.2), 14, fwd.clone().multiplyScalar(-1), 0x22e6ff, 6);
    }
    this.destr.rigMul = this.ramT > 0 ? 1.15 : .22;
    // ---- crane follows the aim ----
    if (input.aimYaw !== undefined) {
      let d = input.aimYaw - this.turretYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const maxR = 2.6 * dt; this.turretYaw += Math.max(-maxR, Math.min(maxR, d));
    }
    // ---- winch / slam ----
    if (input.slam && !this.slamHeld) { this.slamHeld = true; this.ropeTarget = 1.7; this.sfx.ui(330); }
    if (!input.slam && this.slamHeld) {
      this.slamHeld = false; this.ropeTarget = 6.4; this.slamT = .9;
      // the drop: a hard shove down and toward the aim
      const a = this.turretYaw;
      P.impulse(this.ball, [Math.sin(a) * 2200 * 3, -2200 * 14, Math.cos(a) * 2200 * 3]);
      this.sfx.whoosh();
    }
    this.slamT = Math.max(0, this.slamT - dt);
    if (this.slamT <= 0 && !this.slamHeld) this.ropeTarget = 5.4;
    const rate = this.ropeTarget < this.ropeL ? 9 : 14;
    this.ropeL += Math.max(-rate * dt, Math.min(rate * dt, this.ropeTarget - this.ropeL));
    this.ropeC.SetDistance(0, Math.max(.6, this.ropeL - .85));
    const tip = this._tip(new THREE.Vector3());
    P.moveKinematic(this.hook, [tip.x, tip.y, tip.z], dt);
    this.tipPos = tip;
    // the ball shouldn't be lazy: a little air drag so swings settle, hard cap on speed
    const bs = this.ballVel.length(); if (bs > 34) P.setVel(this.ball, this.ballVel.clone().multiplyScalar(34 / bs).toArray());
    // ---- flipped? put it back after a moment ----
    if (up.y < .25) { this.flipT += dt; if (this.flipT > 1.8) this.recover(); } else this.flipT = 0;
    if (this.pos.y < -10) this.recover();
  }
  recover() {
    const x = this.pos.x, z = this.pos.z, yaw = this.yaw();
    const keep = this.charges.slice(); this.charges = [];
    this.spawn(x, z, yaw); this.charges = keep;
  }
  // ---- charges ----
  placeCharge(hit) {
    if (!hit || !hit.c || hit.c.st === 'gone') return false;
    if (this.charges.length >= this.maxCharges) return false;
    const c = hit.c;
    const inv = c.quat.clone().invert();
    const local = hit.point.clone().sub(c.pos).applyQuaternion(inv);
    const nl = hit.normal.clone().applyQuaternion(inv);
    const mesh = new THREE.Mesh(this.chargeGeo, this.chargeMat.clone());
    this.scene.add(mesh);
    this.charges.push({ c, local, nl, mesh, pos: hit.point.clone(), t: Math.random() });
    this.sfx.beep(1700);
    return true;
  }
  detonate() {
    if (!this.charges.length || this.detonating) return false;
    this.detonating = { list: this.charges.slice(), t: 0 };
    this.charges = [];
    return true;
  }
  _boom(ch) {
    this.scene.remove(ch.mesh);
    const p = ch.pos.clone();
    this.destr.explode(p, 1.15, ch.c && ch.c.st === 'static' ? ch.c : null);
    this.fx.boom(p, 1.1); this.sfx.boom(1); this.fx.addShake(.55);
    // push the truck and ball a little if they're close
    for (const b of [this.body, this.ball]) {
      const bp = b.GetPosition(); const d = _v.set(bp.GetX() - p.x, bp.GetY() - p.y, bp.GetZ() - p.z); const L = d.length();
      if (L < 9) { const mm = b === this.body ? this.mass : 2200; d.normalize().multiplyScalar(mm * 6 * (1 - L / 9)); this.phys.impulse(b, d.toArray()); }
    }
    if (this.onBoom) this.onBoom(p);
  }
  update(dt, time) {
    // charges ride on their chunk; a charge whose chunk is gone falls to the floor
    for (const ch of this.charges) {
      if (ch.c && ch.c.st !== 'gone') {
        ch.pos.copy(ch.local).applyQuaternion(ch.c.quat).add(ch.c.pos);
        ch.mesh.quaternion.copy(ch.c.quat);
        ch.mesh.position.copy(ch.pos).addScaledVector(ch.nl.clone().applyQuaternion(ch.c.quat), .08);
      } else { ch.c = null; ch.pos.y = Math.max(.1, ch.pos.y - dt * 6); ch.mesh.position.copy(ch.pos); }
      ch.t += dt; ch.mesh.material.emissiveIntensity = (ch.t % .8) < .12 ? 6 : .4;
    }
    if (this.detonating) {
      const D = this.detonating; D.t -= dt;
      while (D.t <= 0 && D.list.length) {
        const ch = D.list.shift();
        if (ch.c && ch.c.st !== 'gone') ch.pos.copy(ch.local).applyQuaternion(ch.c.quat).add(ch.c.pos);
        this._boom(ch); D.t += .09;
      }
      for (const ch of D.list) ch.mesh.material.emissiveIntensity = 6;
      if (!D.list.length) this.detonating = null;
    }
    this.updateVisual(dt, time);
  }
  updateVisual(dt, time = 0) {
    if (!this.body) return;
    const b = this.body; let p = b.GetPosition(); const r = b.GetRotation();
    this.group.position.set(p.GetX(), p.GetY(), p.GetZ()); this.group.quaternion.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    p = this.ball.GetPosition(); const r2 = this.ball.GetRotation();
    this.ballMesh.position.set(p.GetX(), p.GetY(), p.GetZ()); this.ballMesh.quaternion.set(r2.GetX(), r2.GetY(), r2.GetZ(), r2.GetW());
    const base = new THREE.Vector3(0, .95, 0).applyQuaternion(this.group.quaternion).add(this.group.position);
    this.turret.position.copy(base); this.turret.rotation.set(0, this.turretYaw, 0);
    const tip = this.tipPos || this._tip(new THREE.Vector3());
    // boom from the turret to the tip
    const mid = base.clone().add(tip).multiplyScalar(.5), L = base.distanceTo(tip);
    this.boom.position.copy(mid); this.boom.scale.set(1, 1, L); this.boom.lookAt(tip);
    this.boomStripe.position.copy(mid).add(new THREE.Vector3(0, .2, 0)); this.boomStripe.scale.set(1, 1, L * .95); this.boomStripe.lookAt(tip.x, tip.y + .2, tip.z);
    this.pulley.position.copy(tip); this.pulley.rotation.set(0, this.turretYaw, Math.PI / 2);
    // cable from the pulley to the top of the ball
    const top = this.ballMesh.position.clone(); const dir = top.clone().sub(tip); const dl = dir.length();
    top.addScaledVector(dir, -.85 / Math.max(.01, dl));
    const cl = tip.distanceTo(top);
    this.cable.position.copy(tip).add(top).multiplyScalar(.5);
    this.cable.scale.set(1, cl, 1);
    if (dl > .01) this.cable.quaternion.setFromUnitVectors(UP, dir.normalize());
    // aim marker below the ball, brighter when it's low enough to hit
    this.marker.position.set(this.ballMesh.position.x, .03, this.ballMesh.position.z);
    const hgt = this.ballMesh.position.y; this.marker.material.opacity = Math.max(.1, .6 - hgt * .06);
    this.marker.scale.setScalar(1 + Math.min(1.5, hgt * .12));
    // pods pulse with speed
    const pulse = 1.6 + Math.sin(time * 9) * .25 + Math.min(1.5, this.speed * .08);
    for (const pd of this.pods) pd.material.emissiveIntensity = pulse;
    if (this.glowLight) this.glowLight.intensity = 10 + Math.min(10, this.speed);
    this.sfx.setHum(this.speed, true);
  }
}
