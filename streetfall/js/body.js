// MEATSPACE 2 body: CC0 skinned human on a Jolt active ragdoll.
// The animation (retargeted from the CC0 animation library) is the target pose.
// Joint motors pull limbs toward it, and per-body "pin" weights pull the whole body to it.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { SkinPaint, makeCap, makeGuts, Sfx, MAT } from './gore.js';

export const NAT_SPEED = { Walk_Loop: 1.1, Walk_Formal_Loop: 1.1, Jog_Fwd_Loop: 3.6, Sprint_Loop: 6.0, Crouch_Fwd_Loop: .66 };
const LEGK = []; // part -> [side, pin when planted, pin when swinging]
const NOLOCK = /Roll|Jump|Kick|Swim|Death|Fall|Hit_|Sword_Attack|Punch_Cross|Punch_Jab/;
const rnd2 = (a, b) => a + Math.random() * (b - a);
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4;

// ---------- retarget map: animation rig (DEF-*) -> body rig ----------
export const RMAP = {
  'root': 'root', 'DEF-hips': 'pelvis', 'DEF-spine001': 'spine_01', 'DEF-spine002': 'spine_02', 'DEF-spine003': 'spine_03',
  'DEF-neck': 'neck_01', 'DEF-head': 'Head'
};
for (const [S, s] of [['L', 'l'], ['R', 'r']]) {
  Object.assign(RMAP, {
    ['DEF-shoulder' + S]: 'clavicle_' + s, ['DEF-upper_arm' + S]: 'upperarm_' + s, ['DEF-forearm' + S]: 'lowerarm_' + s,
    ['DEF-hand' + S]: 'hand_' + s, ['DEF-thigh' + S]: 'thigh_' + s, ['DEF-shin' + S]: 'calf_' + s,
    ['DEF-foot' + S]: 'foot_' + s, ['DEF-toe' + S]: 'ball_' + s
  });
  for (const f of ['index', 'middle', 'pinky', 'ring']) for (let i = 1; i <= 3; i++) RMAP[`DEF-f_${f}0${i}${S}`] = `${f}_0${i}_${s}`;
  for (let i = 1; i <= 3; i++) RMAP[`DEF-thumb0${i}${S}`] = `thumb_0${i}_${s}`;
}
const fingers = s => ['index', 'middle', 'pinky', 'ring', 'thumb'].flatMap(f => [1, 2, 3, 4].map(i => `${f}_0${i}${i == 4 ? '_leaf' : ''}_${s}`));

// ---------- ragdoll layout ----------
// j: joint to parent. st = swing-twist (cn: bend limit about the main bend axis, cp: the other way, tw: twist range)
// N: main bend axis in world T-pose, c: centre direction of the cone (parent side), hinge: axis + limits.
export const PARTS = [
  { n: 'pelvis', b: 'pelvis', p: -1, g: ['pelvis'], s: 'box', m: 11 },
  { n: 'belly', b: 'spine_01', p: 0, g: ['spine_01', 'spine_02'], s: 'box', m: 9, j: { t: 'st', N: [1, 0, 0], cn: .42, cp: .3, tw: .35 } },
  { n: 'chest', b: 'spine_03', p: 1, g: ['spine_03', 'clavicle_l', 'clavicle_r'], s: 'box', m: 15, j: { t: 'st', N: [1, 0, 0], cn: .38, cp: .28, tw: .35 } },
  { n: 'head', b: 'neck_01', p: 2, g: ['neck_01', 'Head'], s: 'head', m: 5.5, j: { t: 'st', N: [1, 0, 0], cn: .75, cp: .5, tw: 1.1 } },
];
for (const [s, k] of [['l', 1], ['r', -1]]) {
  const base = PARTS.length;
  PARTS.push(
    { n: 'uarm_' + s, b: 'upperarm_' + s, p: 2, g: ['upperarm_' + s], s: 'cap', m: 2.3, j: { t: 'st', N: [0, 0, 1], c: [k, -1, .55], cn: 1.5, cp: 1.5, tw: 1.1 } },
    { n: 'farm_' + s, b: 'lowerarm_' + s, p: base, g: ['lowerarm_' + s], s: 'cap', m: 1.4, j: { t: 'hinge', a: [0, -k, 0], lo: -.03, hi: 2.55 } },
    { n: 'hand_' + s, b: 'hand_' + s, p: base + 1, g: ['hand_' + s, ...fingers(s)], s: 'box', m: .55, j: { t: 'st', N: [0, 1, 0], cn: 1.0, cp: .45, tw: .5 } },
  );
}
for (const [s, k] of [['l', 1], ['r', -1]]) {
  const base = PARTS.length;
  PARTS.push(
    { n: 'thigh_' + s, b: 'thigh_' + s, p: 0, g: ['thigh_' + s], s: 'cap', m: 8.5, j: { t: 'st', N: [1, 0, 0], c: [k * .12, -1, .5], cn: 1.15, cp: .75, tw: .6 } },
    { n: 'shin_' + s, b: 'calf_' + s, p: base, g: ['calf_' + s], s: 'cap', m: 3.7, j: { t: 'hinge', a: [1, 0, 0], lo: -.04, hi: 2.45 } },
    { n: 'foot_' + s, b: 'foot_' + s, p: base + 1, g: ['foot_' + s, 'ball_' + s, 'ball_leaf_' + s], s: 'box', m: 1.1, j: { t: 'st', N: [1, 0, 0], cn: .62, cp: .3, tw: .3 } },
  );
}
export const PIDX = Object.fromEntries(PARTS.map((p, i) => [p.n, i]));
for (const s of ['l', 'r']) { LEGK[PIDX['foot_' + s]] = [s, .95, .8]; }

// ---------- asset prep ----------
const _ea = { q: new Q(), p: new V(), s: new V(), pq: new Q(), m: new M4() }, _Y = new V(0, 1, 0), _ONE = new V(1, 1, 1);
export class BodyKit {
  // gltf: body glb; hairs: [glb]; anim: animation glb
  constructor(gltf, hairs, anim, sex, hairColor) {
    this.sex = sex; this.hairColor = hairColor;
    this.src = gltf.scene;
    for (const h of hairs) this._attachHair(h);
    this.src.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const m = o.material;
        if (m && m.map) { m.map.anisotropy = 4; }
        if (/Hair|Eyebrow|Beard/i.test(o.name) || /Hair|Brow/i.test(m.name)) {
          o.material = m.clone(); o.material.alphaTest = .5; o.material.transparent = false; o.material.side = THREE.DoubleSide;
          if (this.hairColor !== undefined) o.material.color.set(this.hairColor);
          o.material.roughness = .55;
        }
      }
    });
    this.anim = anim;
    this.clips = Object.fromEntries(anim.animations.map(c => {
      c.tracks = c.tracks.filter(t => t.name !== 'root.position');
      return [c.name, c];
    }));
    // rest data
    this.src.updateMatrixWorld(true);
    this.body = null; this.src.traverse(o => { if (o.isSkinnedMesh && !/Eye|Brow|Hair|Beard/i.test(o.name)) this.body = o; });
    this.restWorldQ = {}; this.restWorldP = {};
    this.body.skeleton.bones.forEach(b => { this.restWorldQ[b.name] = b.getWorldQuaternion(new Q()); this.restWorldP[b.name] = b.getWorldPosition(new V()); });
    anim.scene.updateMatrixWorld(true);
    this.srcRestQ = {}; this.srcRestP = {};
    anim.scene.traverse(o => { if (RMAP[o.name]) { this.srcRestQ[o.name] = o.getWorldQuaternion(new Q()); this.srcRestP[o.name] = o.getWorldPosition(new V()); } });
    this.hipScale = this.restWorldP['pelvis'].y / this.srcRestP['DEF-hips'].y;
    this._fitShapes();
  }
  _attachHair(h) {
    let bodySkel; this.src.traverse(o => { if (o.isSkinnedMesh && !bodySkel) bodySkel = o.skeleton; });
    const byName = Object.fromEntries(bodySkel.bones.map(b => [b.name, b]));
    const parent = (() => { let p; this.src.traverse(o => { if (o.isSkinnedMesh && !p) p = o.parent; }); return p; })();
    const meshes = []; h.scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
    for (const m of meshes) {
      const sk = new THREE.Skeleton(m.skeleton.bones.map(b => byName[b.name]), m.skeleton.boneInverses);
      m.removeFromParent(); parent.add(m);
      m.bind(sk, m.bindMatrix);
    }
  }
  // fit collision shapes to the skin, in each bone's local frame (bind pose)
  _fitShapes() {
    const mesh = this.body, geo = mesh.geometry, sk = mesh.skeleton;
    const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const boneIdx = Object.fromEntries(sk.bones.map((b, i) => [b.name, i]));
    const owner = new Int16Array(pos.count);
    for (let v = 0; v < pos.count; v++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > bw) { bw = w; best = si.getComponent(v, k); } }
      owner[v] = best;
    }
    const tmp = new V();
    this.owner = owner; this.boneIdx = boneIdx;
    // bone name -> part index (bones not listed take their nearest listed ancestor)
    const direct = {}; PARTS.forEach((p, i) => p.g.forEach(n => direct[n] = i));
    this.boneToPart = sk.bones.map(b => { let o = b; while (o && direct[o.name] === undefined) o = o.parent; return o ? direct[o.name] : 0; });
    this.partByBone = {}; sk.bones.forEach((b, i) => this.partByBone[b.name] = this.boneToPart[i]);
    this.partVerts = [];
    this.shapes = PARTS.map((p, pi) => {
      const bi = boneIdx[p.b]; const inv = sk.boneInverses[bi].clone().multiply(mesh.bindMatrix);
      const set = new Set(p.g.map(n => boneIdx[n]).filter(x => x !== undefined));
      const xs = [], ys = [], zs = [];
      const vi = [];
      for (let v = 0; v < pos.count; v++) if (set.has(owner[v])) { tmp.fromBufferAttribute(pos, v).applyMatrix4(inv); xs.push(tmp.x); ys.push(tmp.y); zs.push(tmp.z); vi.push(v); }
      this.partVerts[pi] = { idx: Int32Array.from(vi), x: Float32Array.from(xs), y: Float32Array.from(ys), z: Float32Array.from(zs) };
      const pr = (a, f) => { a.sort((x, y) => x - y); return a[Math.max(0, Math.min(a.length - 1, Math.floor(a.length * f)))]; };
      const lo = [pr(xs, .03), pr(ys, .02), pr(zs, .03)], hi = [pr(xs, .97), pr(ys, .98), pr(zs, .97)];
      const c = [0, 1, 2].map(i => (lo[i] + hi[i]) / 2), h = [0, 1, 2].map(i => (hi[i] - lo[i]) / 2);
      if (p.s === 'cap') {
        const r = Math.max(.025, (h[0] + h[2]) / 2 * .86);
        return { type: 'cap', r, hh: Math.max(.01, h[1] - r * .7), c: [c[0] * .5, c[1], c[2] * .5] };
      }
      if (p.s === 'head') {
        const r = Math.max(h[0], h[2]) * .9;
        return { type: 'cap', r, hh: Math.max(.01, h[1] - r), c: [c[0], c[1] + .01, c[2]] };
      }
      return { type: 'box', h: h.map(x => Math.max(.02, x * .9)), c };
    });
  }
}

// ---------- one dummy ----------
let UID = 1;
export class Dummy {
  constructor(world, kit, pos, yaw) {
    this.id = UID++; this.world = world; this.kit = kit; this.J = world.J;
    this.root = SkeletonUtils.clone(kit.src);
    this.root.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; } });
    world.scene.add(this.root);
    this.bones = {}; this.root.traverse(o => { if (o.isBone) this.bones[o.name] = o; });
    this.boneList = Object.values(this.bones).sort((a, b) => depth(a) - depth(b));
    // ghost rig (target pose) and animation rig
    this.srcRig = SkeletonUtils.clone(kit.anim.scene);
    this.srcBones = {}; this.srcRig.traverse(o => { if (RMAP[o.name]) this.srcBones[o.name] = o; });
    this.mixer = new THREE.AnimationMixer(this.srcRig);
    this.actions = {}; this.cur = null;
    this.ghost = {}; // bone name -> {q,p} world (character space)
    // controller
    this.pos = new V(pos.x, world.groundAt ? world.groundAt(pos.x, pos.z) : 0, pos.z); this.yaw = yaw || 0; this.speed = 0;
    this.state = 'alive'; // alive | down | dead
    this.health = 100; this.pin = 1; this.muscle = 1; this.stun = 0; this.downT = 0;
    this.regionPin = new Float32Array(PARTS.length).fill(1);
    this.RISE = 2.1; this.riseT = 0; this.mode = 'idle';
    this.react = { clutch: null, guard: 0, guardMax: 0, look: null, lookOn: false, lookW: 0 };
    this.flee = 0;
    this.play('Idle_Loop', 0);
    this._evalAnim(0);
    this._buildRagdoll();
    this.prevT = PARTS.map(() => ({ p: new V(), q: new Q(), ok: false }));
    // gore state
    this.paint = new SkinPaint(this);
    this.skinMeshes = []; this.root.traverse(o => { if (o.isSkinnedMesh) this.skinMeshes.push({ mesh: o, base: o.geometry }); });
    this.cuts = new Set(); this.piece = new Int8Array(PARTS.length).fill(0); this.pieces = {}; // piece id -> [meshes]
    this.bleeders = []; this.bloodVol = 5; this.deadT = 0; this.canStand = true; this.broken = new Set(); this.headGone = false;
  }
  play(name, fade = .25, loop = true, speed = 1) {
    const c = this.kit.clips[name]; if (!c) return;
    let a = this.actions[name]; if (!a) a = this.actions[name] = this.mixer.clipAction(c);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.timeScale = speed;
    if (this.cur === a && loop) return a;
    a.reset().setEffectiveWeight(1).play();
    if (this.cur && fade > 0) this.cur.crossFadeTo(a, fade, false); else if (this.cur) this.cur.stop();
    this.cur = a; this.curName = name; return a;
  }
  // animation -> target world transforms for every body bone (character space, then placed in world)
  _evalAnim(dt) {
    this.mixer.update(dt);
    this.srcRig.updateMatrixWorld(true);
    const k = this.kit, out = this.ghost;
    // per-kit constants, worked out once instead of every bone of every person every step
    if (!k._ac) {
      k._ac = {};
      for (const b of this.boneList) {
        const n = b.name, src = INV[n], pn = b.parent && b.parent.isBone ? b.parent.name : null;
        const e = k._ac[n] = { src, pn };
        if (src && k.srcRestQ[src]) e.fix = k.srcRestQ[src].clone().invert().multiply(k.restWorldQ[n]);
        e.restLocal = (pn ? k.restWorldQ[pn].clone().invert() : new Q()).multiply(k.restWorldQ[n]);
        if (pn) e.off = k.restWorldP[n].clone().sub(k.restWorldP[pn]).applyQuaternion(k.restWorldQ[pn].clone().invert());
      }
    }
    const tq = _ea.q, tp = _ea.p, ts = _ea.s;
    const placeQ = _ea.pq.setFromAxisAngle(_Y, this.yaw), place = _ea.m.compose(this.pos, placeQ, _ONE);
    for (const b of this.boneList) {
      const n = b.name, C = k._ac[n];
      let g = out[n]; if (!g) g = out[n] = { q: new Q(), p: new V(), lq: new Q(), lp: new V() };
      const par = C.pn ? out[C.pn] : null;
      const s = C.fix && this.srcBones[C.src];
      if (s) { s.matrixWorld.decompose(tp, tq, ts); g.q.copy(tq).multiply(C.fix); }
      else { if (par) g.q.copy(par.q).multiply(C.restLocal); else g.q.copy(C.restLocal); }
      if (n === 'pelvis') { g.p.setFromMatrixPosition(this.srcBones['DEF-hips'].matrixWorld).multiplyScalar(k.hipScale); }
      else if (par) g.p.copy(C.off).applyQuaternion(par.q).add(par.p);
      else g.p.copy(k.restWorldP[n]);
    }
    // getting up: start from where the body lies and rise into the pose
    if (this.riseT > 0) {
      const s = 1 - this.riseT / this.RISE, e = s * s * (3 - 2 * s);
      const dy = (this.riseFrom - out.pelvis.p.y) * (1 - e);
      for (const n in out) out[n].p.y += dy;
    }
    // to world
    for (const n in out) { const g = out[n]; g.wq = (g.wq || new Q()).copy(placeQ).multiply(g.q); g.wp = (g.wp || new V()).copy(g.p).applyMatrix4(place); }
    this._footLock(dt);
    if (this.state === 'alive') this._layers(dt, placeQ);
  }
  // ---- planted feet: a foot on the ground stays where it landed while the body walks over it ----
  // the clip only says when a foot is down; where it is down is fixed in the world, and the leg reaches it by IK
  _footLock(dt) {
    const FL = this.fl || (this.fl = { l: { on: false, w: 0, C: new V(), pc: new V(), heel: true }, r: { on: false, w: 0, C: new V(), pc: new V(), heel: true } });
    // turning on the spot (or you, the player, standing and aiming) lets the feet pivot instead of twisting the legs
    let dy = this.yaw - (this._fly === undefined ? this.yaw : this._fly); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this._fly = this.yaw;
    const loco = !!NAT_SPEED[this.curName], spin = dt > 0 && Math.abs(dy) / dt > 1.6;
    const can = !globalThis.__noFootLock && (loco || (!spin && this.mode !== 'player')) && this.state === 'alive' && !(this.riseT > 0) && this.held === undefined && this.jumpV === undefined && !this.iced && !(this.flyT > 0) && !NOLOCK.test(this.curName || '') && !(this._kickT > 0) && !this.seated;
    for (const s of ['l', 'r']) {
      const L = FL[s], T = this.ghost['thigh_' + s], K = this.ghost['calf_' + s], F = this.ghost['foot_' + s], B = this.ghost['ball_' + s];
      if (!B || !this.piece || this.piece[PIDX['thigh_' + s]] || this.piece[PIDX['shin_' + s]] || this.piece[PIDX['foot_' + s]]) { L.on = false; L.w = 0; continue; }
      // the clip says which part of the foot is on the ground: heel (ankle low) while flat, ball once the heel lifts
      const hd = L.on ? .015 : 0, heelDown = F.p.y < .105 + hd, ballDown = B.p.y < .04 + hd;
      const down = can && (heelDown || ballDown), heel = heelDown;
      const c = heel ? F.wp : B.wp;
      if (down) {
        if (!L.on) {
          // plant where the real foot comes down, not where the animation wanted it: no dragging it into place afterwards
          L.on = true; L.heel = heel;
          L.pc.copy(c).add(L.C); if (this.ids) { const pf = this.bodyPos(PIDX['foot_' + s], _fl3); L.pc.x += (pf.x - F.wp.x - L.C.x) * .5; L.pc.z += (pf.z - F.wp.z - L.C.z) * .5; }
        }
        else if (heel !== L.heel) { L.heel = heel; L.pc.copy(c).add(L.C); } // contact moved heel->toe: keep the foot where it is
        // correction that keeps the contact point still in the world
        L.C.set(L.pc.x - c.x, 0, L.pc.z - c.z);
        // standing still and turning or shoved: the foot creeps back under the body instead of twisting the leg
        if (!NAT_SPEED[this.curName]) { const m0 = L.C.length(); if (m0 > .06) { const k = Math.min(m0 - .06, dt * .45) / m0; L.pc.x -= L.C.x * k; L.pc.z -= L.C.z * k; L.C.multiplyScalar(1 - k); } }
        const m = L.C.length(), cap = this.speed > 3 ? .45 : .32; if (m > cap) { L.C.multiplyScalar(cap / m); L.pc.set(c.x + L.C.x, c.y, c.z + L.C.z); } // body ran off: let it slide a little
      } else { L.on = false; const k = Math.min(1, dt / .1); L.C.multiplyScalar(1 - k); }
      L.w = L.on ? Math.min(1, L.w + dt / .05) : L.C.lengthSq() > 1e-6 ? 1 : Math.max(0, L.w - dt / .1);
      if (L.w <= 0.001 || L.C.lengthSq() < 1e-8) continue;
      const tgt = _fl1.copy(F.wp).add(L.C);
      const bw = _fl2.copy(B.wp).add(L.C);
      this._ik2(T, K, F, tgt, L.w, 1);
      B.wp.copy(bw);
    }
  }
  // ---- reaction layers on top of the animation: clutch the wound, guard the face, look ----
  _layers(dt, placeQ) {
    const R = this.react;
    // clutching a wound
    const c = R.clutch;
    if (c) {
      c.t += dt; const w = Math.min(1, c.t / .3) * Math.min(1, Math.max(0, (c.dur - c.t) / .5));
      if (w <= 0) R.clutch = null;
      else {
        const bp = this.bodyPos(c.part, _v1), bq = this.bodyQuat(c.part, _q1);
        const tgt = _v2.copy(c.local).applyQuaternion(bq).add(bp);
        const out = _v3.copy(tgt).sub(bp); out.y *= .3; if (out.lengthSq() > 1e-6) tgt.addScaledVector(out.normalize(), .035);
        this._ik(c.side, tgt, w * .95);
      }
    }
    // guarding the face from something incoming
    if (R.guard > 0) {
      R.guard -= dt; const w = Math.min(1, R.guard / .25, (R.guardMax - R.guard) / .12);
      const hp = this.ghost['neck_01'].wp, fw = _v1.set(0, 0, 1).applyQuaternion(placeQ);
      if (R.guardDir) fw.copy(R.guardDir).negate().setY(0).normalize();
      const lf = _v4.set(1, 0, 0).applyQuaternion(placeQ);
      for (const [s, k] of [['l', 1], ['r', -1]]) {
        const t = _v2.copy(hp).addScaledVector(fw, .24).addScaledVector(lf, .07 * k); t.y += .1;
        this._ik(s, t, Math.max(0, w));
      }
    }
    // look at something
    if (R.look) {
      const g = this.ghost['neck_01'], rest = this.kit.restWorldQ['neck_01'];
      const fwd = _v1.set(0, 0, 1).applyQuaternion(_q1.copy(g.wq).multiply(_q2.copy(rest).invert()));
      const want = _v2.copy(R.look).sub(g.wp).normalize();
      let d = _q3.setFromUnitVectors(fwd, want);
      const ang = 2 * Math.acos(Math.min(1, Math.abs(d.w)));
      const lim = .75, f = ang > lim ? lim / ang : 1;
      R.lookW += ((R.lookOn ? 1 : 0) - R.lookW) * Math.min(1, dt * 3);
      d = _q4.identity().slerp(d, f * R.lookW * .8);
      g.wq.premultiply(d);
    }
  }
  _ik(s, target, w) { this._ik2(this.ghost['upperarm_' + s], this.ghost['lowerarm_' + s], this.ghost['hand_' + s], target, w, -1); }
  // two-bone IK on ghost targets: upper, lower, end; the bend keeps the animated side (knee forward, elbow back)
  _ik2(U, F, H, target, w, poleY) {
    if (w <= 0.001) return;
    const a = U.wp, b = F.wp, c = H.wp;
    const l1 = b.distanceTo(a), l2 = c.distanceTo(b);
    const T = _i1.copy(target).sub(a); const dist = Math.min(l1 + l2 - .002, Math.max(.06, T.length()));
    T.setLength(dist).add(a); T.lerpVectors(c, T, w);
    const d = T.distanceTo(a), dir = _i2.copy(T).sub(a).divideScalar(d);
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sinA = Math.sqrt(1 - cosA * cosA);
    const pv = _i3.copy(b).sub(a); pv.addScaledVector(dir, -pv.dot(dir));
    if (pv.lengthSq() < 1e-6) pv.set(0, poleY, 0).addScaledVector(dir, -dir.y);
    pv.normalize();
    const elbow = _i4.copy(a).addScaledVector(dir, cosA * l1).addScaledVector(pv, sinA * l1);
    const q1 = _iq1.setFromUnitVectors(_i5.copy(b).sub(a).normalize(), _i6.copy(elbow).sub(a).normalize());
    U.wq.premultiply(q1);
    const fdir = _i5.copy(c).sub(b).normalize().applyQuaternion(q1);
    const q2 = _iq2.setFromUnitVectors(fdir, _i6.copy(T).sub(elbow).normalize()).multiply(q1);
    F.wp.copy(elbow); F.wq.premultiply(q2);
    H.wp.copy(T); H.wq.premultiply(q2);
  }
  _buildRagdoll() {
    const J = this.J, w = this.world, k = this.kit;
    const sk = new J.Skeleton();
    PARTS.forEach((p, i) => sk.AddJoint(new J.JPHString(p.n, p.n.length), p.p));
    const rs = new J.RagdollSettings(); rs.mSkeleton = sk; rs.mParts.resize(PARTS.length);
    const T = PARTS.map(p => ({ q: k.restWorldQ[p.b].clone(), p: k.restWorldP[p.b].clone() })); // T-pose, character space
    const place = new M4().compose(this.pos, new Q().setFromAxisAngle(new V(0, 1, 0), this.yaw), new V(1, 1, 1));
    const placeQ = new Q().setFromAxisAngle(new V(0, 1, 0), this.yaw);
    const wv = a => new V(...a).applyQuaternion(placeQ).normalize();
    this.proxies = [];
    PARTS.forEach((p, i) => {
      const part = rs.mParts.at(i), sh = k.shapes[i];
      let inner;
      if (sh.type === 'cap') inner = new J.CapsuleShapeSettings(sh.hh, sh.r);
      else inner = new J.BoxShapeSettings(new J.Vec3(...sh.h), Math.min(.02, ...sh.h) * .5);
      const rts = new J.RotatedTranslatedShapeSettings(new J.Vec3(...sh.c), new J.Quat(0, 0, 0, 1), inner);
      const shape = rts.Create().Get();
      part.SetShape(shape);
      const wp = T[i].p.clone().applyMatrix4(place), wq = placeQ.clone().multiply(T[i].q);
      part.mPosition = new J.RVec3(wp.x, wp.y, wp.z); part.mRotation = new J.Quat(wq.x, wq.y, wq.z, wq.w);
      part.mMotionType = J.EMotionType_Dynamic; part.mObjectLayer = 1;
      part.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; part.mMassPropertiesOverride.mMass = p.m;
      part.mFriction = .8; part.mRestitution = 0.02; part.mLinearDamping = .05; part.mAngularDamping = .4;
      part.mMotionQuality = J.EMotionQuality_LinearCast;
      if (p.j) {
        const jp = new V(...[wp.x, wp.y, wp.z]);
        // child's bone direction at creation (T-pose), in world
        const dir = new V(0, 1, 0).applyQuaternion(wq).normalize();
        if (p.j.t === 'hinge') {
          const h = new J.HingeConstraintSettings(); h.mSpace = J.EConstraintSpace_WorldSpace;
          const ax = wv(p.j.a);
          h.mPoint1 = h.mPoint2 = new J.RVec3(jp.x, jp.y, jp.z);
          h.mHingeAxis1 = h.mHingeAxis2 = new J.Vec3(ax.x, ax.y, ax.z);
          h.mNormalAxis1 = h.mNormalAxis2 = new J.Vec3(dir.x, dir.y, dir.z);
          h.mLimitsMin = p.j.lo; h.mLimitsMax = p.j.hi; h.mMaxFrictionTorque = 1.5;
          const ms = h.mMotorSettings; ms.mSpringSettings.mFrequency = 6; ms.mSpringSettings.mDamping = 1;
          part.mToParent = h;
        } else {
          const s = new J.SwingTwistConstraintSettings(); s.mSpace = J.EConstraintSpace_WorldSpace;
          s.mPosition1 = s.mPosition2 = new J.RVec3(jp.x, jp.y, jp.z);
          const t2 = dir.clone(); const t1 = p.j.c ? wv(p.j.c) : t2.clone();
          const N = wv(p.j.N);
          const pl1 = new V().crossVectors(N, t1); if (pl1.lengthSq() < 1e-4) pl1.set(0, 0, 1).cross(t1); pl1.normalize();
          const pl2 = pl1.clone().applyQuaternion(new Q().setFromUnitVectors(t1, t2)).normalize();
          s.mTwistAxis1 = new J.Vec3(t1.x, t1.y, t1.z); s.mTwistAxis2 = new J.Vec3(t2.x, t2.y, t2.z);
          s.mPlaneAxis1 = new J.Vec3(pl1.x, pl1.y, pl1.z); s.mPlaneAxis2 = new J.Vec3(pl2.x, pl2.y, pl2.z);
          s.mNormalHalfConeAngle = p.j.cn; s.mPlaneHalfConeAngle = p.j.cp;
          s.mTwistMinAngle = -p.j.tw; s.mTwistMaxAngle = p.j.tw; s.mMaxFrictionTorque = 2;
          for (const ms of [s.mSwingMotorSettings, s.mTwistMotorSettings]) { ms.mSpringSettings.mFrequency = 6; ms.mSpringSettings.mDamping = 1; }
          part.mToParent = s;
        }
      }
      // proxy for picking
      const pm = proxyMesh(sh); pm.userData = { dummy: this, part: i }; pm.visible = false; w.scene.add(pm); this.proxies.push(pm);
    });
    rs.Stabilize(); rs.DisableParentChildCollisions(); rs.CalculateBodyIndexToConstraintIndex(); rs.CalculateConstraintIndexToBodyIdxPair();
    this.rs = rs;
    this.rd = rs.CreateRagdoll(this.id, this.id, w.ps);
    this.rd.AddToPhysicsSystem(J.EActivation_Activate);
    this.ids = PARTS.map((_, i) => new J.BodyID(this.rd.GetBodyID(i).GetIndexAndSequenceNumber()));
    this.ids.forEach((id, i) => w.owner.set(id.GetIndexAndSequenceNumber(), { dummy: this, part: i }));
    this.cons = PARTS.slice(1).map((p, i) => {
      const c = this.rd.GetConstraint(i);
      return p.j.t === 'hinge' ? { h: J.castObject(c, J.HingeConstraint) } : { s: J.castObject(c, J.SwingTwistConstraint) };
    });
    // map constraint index -> part index (Jolt orders constraints by part, skipping root)
    this.pose = new J.SkeletonPose(); this.pose.SetSkeleton(sk);
    this.tmpV = new J.Vec3(0, 0, 0); this.tmpV2 = new J.Vec3(0, 0, 0); this.tmpR = new J.RVec3(0, 0, 0);
    this.setMuscle(1);
    // start in the animated pose
    this._writePose(true);
    this.rd.SetPose(this.pose);
  }
  // fill the Jolt skeleton pose from ghost (world) transforms
  _writePose(world) {
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i], g = this.ghost[p.b];
      const js = this.pose.GetJoint(i);
      let lq, lp;
      if (p.p < 0) { lq = g.wq; lp = g.wp; }
      else {
        const pg = this.ghost[PARTS[p.p].b]; const iq = pg.wq.clone().invert();
        lq = iq.clone().multiply(g.wq); lp = g.wp.clone().sub(pg.wp).applyQuaternion(iq);
      }
      js.mTranslation.Set(lp.x, lp.y, lp.z);
      js.mRotation.Set(lq.x, lq.y, lq.z, lq.w);
    }
    this.tmpR.Set(0, 0, 0); this.pose.SetRootOffset(this.tmpR);
    this.pose.CalculateJointMatrices();
  }
  setMuscle(m) {
    this.muscle = m;
    const torque = [0, 600, 600, 140, 160, 90, 30, 160, 90, 30, 700, 420, 120, 700, 420, 120]; // N*m at full strength
    this.cons.forEach((c, i) => {
      let T = Math.max(0.5, torque[i + 1] * m);
      if ((this.weak && this.weak.has(i)) || (this.piece && this.piece[i + 1])) T = Math.min(T, 3);
      const list = c.h ? [c.h.GetMotorSettings()] : [c.s.GetSwingMotorSettings(), c.s.GetTwistMotorSettings()];
      for (const ms of list) { ms.mMaxTorqueLimit = T; ms.mMinTorqueLimit = -T; ms.mSpringSettings.mFrequency = 3 + 7 * m; }
      const f = m <= 0 ? .35 : m < .2 ? 1.0 : 2; if (c.s) c.s.SetMaxFrictionTorque(f); else c.h.SetMaxFrictionTorque(f * .7);
    });
  }
  bodyPos(i, out = new V()) { const p = this.world.bi.GetPosition(this.ids[i]); return out.set(p.GetX(), p.GetY(), p.GetZ()); }
  bodyQuat(i, out = new Q()) { const q = this.world.bi.GetRotation(this.ids[i]); return out.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); }
  // called every physics step
  prePhysics(dt) {
    const J = this.J, bi = this.world.bi;
    if (this.iced) return;
    if (this.seated || this.dormant) { this._kinPose(dt); return; }
    if (this.muscle > 0.05) { this._writePose(); this.rd.DriveToPoseUsingMotors(this.pose); }
    const pinG = this.pin * (this.state === 'alive' ? 1 : 0);
    const p = new V(), q = new Q(), e = new Q(), axis = new V();
    for (let i = 0; i < PARTS.length; i++) {
      const g = this.ghost[PARTS[i].b], pr = this.prevT[i];
      const w = this.piece[i] ? 0 : pinG * this.regionPin[i];
      // target velocity from pose change
      const tv = pr.ok ? g.wp.clone().sub(pr.p).divideScalar(dt) : new V();
      pr.p.copy(g.wp); pr.ok = true;
      if (w <= 0.001) continue;
      this.bodyPos(i, p); this.bodyQuat(i, q);
      const lv = bi.GetLinearVelocity(this.ids[i]), av = bi.GetAngularVelocity(this.ids[i]);
      const cur = new V(lv.GetX(), lv.GetY(), lv.GetZ()), cura = new V(av.GetX(), av.GetY(), av.GetZ());
      const tau = .09;
      const dv = g.wp.clone().sub(p).divideScalar(tau).add(tv.clampLength(0, 8)).clampLength(0, 12);
      e.copy(g.wq).multiply(q.clone().invert()); if (e.w < 0) { e.x = -e.x; e.y = -e.y; e.z = -e.z; e.w = -e.w; }
      const ang = 2 * Math.acos(Math.min(1, e.w)); const s = Math.sqrt(Math.max(1e-9, 1 - e.w * e.w));
      axis.set(e.x / s, e.y / s, e.z / s);
      const da = ang > 1e-4 ? axis.multiplyScalar(ang / tau).clampLength(0, 25) : new V();
      // legs track their targets harder than the rest; a planted foot is held almost rigidly where it stands
      const leg = LEGK[i], fs = leg && this.fl ? this.fl[leg[0]] : null, planted = fs && fs.on;
      const kk = Math.min(1, w * (!leg || this.state !== 'alive' ? .55 : planted ? leg[1] : leg[2]));
      cur.lerp(dv, kk); cura.lerp(da, kk);
      this.tmpV.Set(cur.x, cur.y, cur.z); this.tmpV2.Set(cura.x, cura.y, cura.z);
      bi.SetLinearAndAngularVelocity(this.ids[i], this.tmpV, this.tmpV2);
    }
  }
  // body -> bones, proxies
  sync() {
    const t = new M4(), inv = new M4(), p = new V(), q = new Q(), one = new V(1, 1, 1);
    const phys = {};
    PARTS.forEach((pp, i) => { this.bodyPos(i, p); this.bodyQuat(i, q); phys[pp.b] = t.clone().compose(p, q, one); });
    this.root.updateMatrixWorld(true);
    for (const b of this.boneList) {
      const W = phys[b.name];
      if (W) {
        inv.copy(b.parent.matrixWorld).invert();
        const L = inv.multiply(W); L.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1);
      } else {
        const g = this.ghost[b.name], pg = b.parent.isBone ? this.ghost[b.parent.name] : null;
        if (g && pg && INV[b.name]) {
          // animated local rotation relative to parent
          b.quaternion.copy(pg.q).invert().multiply(g.q);
        }
      }
      b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }
    PARTS.forEach((pp, i) => { const m = this.proxies[i]; this.bodyPos(i, m.position); this.bodyQuat(i, m.quaternion); });
  }
  update(dt) {
    this._tick(dt); if (this._kickT > 0) this._kickT -= dt; if (this.graceT > 0) this.graceT -= dt;
    // controller + state machine
    if (this.seated) { this.seated.place(this, dt); this._lodAnim(dt); return; }
    if (this.state === 'alive') {
      this.stun = Math.max(0, this.stun - dt);
      for (let i = 0; i < this.regionPin.length; i++) this.regionPin[i] = Math.min(1, this.regionPin[i] + dt * 1.4);
      this.pin = Math.min(this.held !== undefined ? .3 : 1, this.pin + dt * (this.riseT > 0 ? .55 : .9));
      if (this.held !== undefined) this.regionPin[this.held] = 0;
      // follow the pelvis if pushed away from the controller
      const pel = this.bodyPos(0);
      const off = new V(pel.x - this.pos.x, 0, pel.z - this.pos.z);
      const ol = off.length(), slack = this.mode === 'player' ? .45 : .22; if (ol > slack) this.pos.addScaledVector(off, Math.min(1, dt * (this.mode === 'player' ? 2 : 3)) * (ol - slack) / ol); // only when shoved well away, so walking keeps its pace
      this.simT = (this.simT || 0) + dt;
      if (this.flee > 0) {
        this.flee -= dt;
        if (this.steerFn) this.steerFn(this, dt); else { const R = Math.hypot(this.pos.x, this.pos.z); if (R > 11) this.yaw += dt * 2.2; }
        this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
        if (this.flee <= 0) this.setMode(this.mode, true);
      } else if (this.mode === 'player' || this.mode === 'ext') {
        // driven by the player: move vector set by main, jumps fly the controller up and the body follows
        const mv = this.move || _v5.set(0, 0, 0), sp = this.stun > 0 ? .35 : 1;
        this.pos.x += mv.x * sp * dt; this.pos.z += mv.z * sp * dt;
        if (this.jumpV !== undefined) {
          this.jumpV -= 13 * dt; this.pos.y += this.jumpV * dt;
          const gy = this._gy(); if (this.pos.y <= gy) { this.pos.y = gy; this.jumpV = undefined; this.play('Jump_Land', .08, false, 1.4); this.later(.28, () => { if (this.state === 'alive' && this.curName === 'Jump_Land') this.curName = ''; }); if (this.onLand) this.onLand(this); }
          else if (this.jumpV < 2 && this.curName === 'Jump_Start') this.play('Jump_Loop', .15, true, 1);
        }
      } else if (this.mode === 'walk' && this.stun <= 0) {
        this.yaw += Math.sin(performance.now() / 2100 + this.id) * dt * .5;
        const R = Math.hypot(this.pos.x, this.pos.z); if (R > 7) this.yaw += dt * 1.2;
        this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
      }
      // stand on whatever the street is here (kerbs are 15 cm up)
      if (this.jumpV === undefined && !this.seated) { const gy = this._gy(); this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 14); }
      // fallen over? pelvis far below target or chest tipped
      const chestUp = new V(0, 1, 0).applyQuaternion(this.bodyQuat(2));
      if (this.riseT > 0) {
        this.riseT -= dt;
        if (this.riseT < .7 && this.curName === 'Crouch_Idle_Loop') this.setMode(this.mode);
      } else if (this.mode === 'player' ? ((pel.y < .4 + this.pos.y || chestUp.y < .05) && !(this.graceT > 0) && !/Roll|Crouch|Jump_/.test(this.curName || '')) : (pel.y < .55 + this.pos.y || chestUp.y < .25)) this.knockDown(this.mode === 'player' ? 1.2 : 2.5);
      else if (this.held !== undefined && Math.min(this.bodyPos(PIDX.foot_l).y, this.bodyPos(PIDX.foot_r).y) > .3) this.knockDown(1.5);
    } else if (this.state === 'down') {
      this.downT -= dt;
      const pel = this.bodyPos(0); this.pos.set(pel.x, this._gy(pel.x, pel.z), pel.z);
      if (this.held !== undefined) {
        this.downT = Math.max(this.downT, 1);
        // dangling: kick and flail while off the ground
        const air = Math.min(this.bodyPos(PIDX.foot_l).y, this.bodyPos(PIDX.foot_r).y) > .25;
        if (air && this.health > 25 && this.curName !== 'Swim_Idle_Loop') { this.play('Swim_Idle_Loop', .3, true, 1.6); this.setMuscle(.45); }
        else if (!air && this.curName === 'Swim_Idle_Loop') { this.play('Death01', .3, false); this.setMuscle(.12); }
      } else if (this.curName === 'Swim_Idle_Loop') { this.play('Death01', .3, false); this.setMuscle(.12); }
      if (!this.canStand) this.downT = Math.max(this.downT, 1);
      if (this.downT <= 0 && this.health > 0) this.getUp();
    }
    // feet match the ground: play walk and run clips at the rate the body actually covers ground
    if (this.state === 'alive' && this.mode !== 'player' && this.cur && this.speed > 0) { const nat = NAT_SPEED[this.curName]; if (nat) this.cur.timeScale = Math.min(1.7, Math.max(.45, this.speed / nat)); }
    if (this.dormant) this._lodAnim(dt); else if (this.mode !== 'player' && this.state === 'alive' && !(this.flee > 0) && !(this.riseT > 0)) this._lodAnim(dt, 2); else this._evalAnim(dt);
  }
  // far, sleeping or seated people only need their pose worked out 20 times a second
  _lodAnim(dt, every = 3) {
    if (this.mode === 'player') return this._evalAnim(dt);
    this._animAcc = (this._animAcc || 0) + dt; this._animN = ((this._animN ?? this.id) + 1) % every;
    if (this._animN) return; this._evalAnim(this._animAcc); this._animAcc = 0;
  }
  // timers run on sim time so slow-mo slows them too
  later(t, f) { (this.timers || (this.timers = [])).push({ t, f }); }
  _tick(dt) { if (!this.timers) return; for (let i = this.timers.length - 1; i >= 0; i--) { const x = this.timers[i]; x.t -= dt; if (x.t <= 0) { this.timers.splice(i, 1); x.f(); } } }
  setMode(mode, force) {
    if (this.player) { this.mode = 'player'; return; }
    this.mode = mode; if (this.flee > 0 && !force) return;
    const hurt = this.health < 45;
    if (mode === 'walk') { this.play(hurt ? 'Walk_Formal_Loop' : 'Walk_Loop', .3, true, hurt ? .8 : 1); this.speed = hurt ? .8 : 1.25; }
    else { this.play(hurt ? 'Crouch_Idle_Loop' : 'Idle_Loop', .3); this.speed = 0; }
  }
  // ---- reactions ----
  hit(part, impulse, point, dmg) {
    const J = this.J, bi = this.world.bi;
    this.tmpV.Set(impulse.x, impulse.y, impulse.z); this.tmpR.Set(point.x, point.y, point.z);
    bi.AddImpulse(this.ids[part], this.tmpV, this.tmpR);
    this.rd.Activate();
    if (this.state === 'dead') return;
    this.health -= dmg;
    const mag = impulse.length();
    // the struck region goes loose, the whole body less so
    this.regionPin[part] = 0; for (const c of neighbours(part)) this.regionPin[c] = Math.min(this.regionPin[c], .15);
    this.pin = Math.max(0, this.pin - mag / 90);
    this.stun = Math.max(this.stun, .6);
    // a hard blow to the body makes them cough blood a moment later
    if (dmg >= 12 && (part === PIDX.chest || part === PIDX.belly) && !this.headGone && Math.random() < Math.min(.85, dmg / 40)) this.later(rnd2(.15, .45), () => this.coughBlood(dmg / 30));
    if (this.health <= 0) return this.kill();
    if (mag > 70 || (part === PIDX.head && mag > 35)) return this.knockDown(part === PIDX.head ? 3.5 : 2.2);
    this.hurt(part, point, mag);
  }
  // hit by something the physics already pushed (ball, prop): just react
  impact(part, mag, dmg, point) {
    if (this.mode === 'player' && this.state === 'alive' && (/Roll|Jump_/.test(this.curName || '') || this.graceT > 0) && mag < 90) return; // tucked and rolling: the floor is expected
    this.lastHit = { part, mag, point, t: performance.now() };
    const fx = this.world.fx;
    if (point && fx && !this.piece[part]) {
      if (mag > 18) this.paint.splat(part, point, 'bruise', Math.min(2, mag / 45));
      if (mag > 60 && (part <= PIDX.head)) { this.wound(part, point, 'blood', 1.2, 1.5); fx.blood.spray(point, new V(0, 1, 0), 8, 1.2, .8); Sfx.squelch(.6); }
      if (mag > 28) Sfx.thud(mag);
      const n = PARTS[part].n;
      if (mag > (globalThis.SF_GORE === 2 ? 80 : 98) && /uarm|farm|thigh|shin/.test(n) && Math.random() < .6) this.breakBone(part, point);
      if (part === PIDX.head && mag > (globalThis.SF_GORE === 2 ? 210 : 330) && globalThis.SF_GORE !== 0 && !this.headGone) { this.explodeHead(fx); return; }
    }
    if (this.state === 'dead') return;
    if (dmg > 0) this.health -= dmg;
    if (mag > 14) {
      this.regionPin[part] = Math.min(this.regionPin[part], Math.max(0, 1 - mag / 35));
      for (const c of neighbours(part)) this.regionPin[c] = Math.min(this.regionPin[c], Math.max(.15, 1 - mag / 60));
      this.pin = Math.max(0, this.pin - mag / 110); this.stun = Math.max(this.stun, Math.min(1.2, mag / 60));
    }
    if (this.health <= 0) return this.kill();
    if (mag > 48 || (part === PIDX.head && mag > 26)) return this.knockDown(part === PIDX.head ? 3.5 : 2.2);
    if (mag > 14 && point) this.hurt(part, point, mag);
  }
  // a hit that didn't drop them: flinch, then hold the spot
  hurt(part, point, mag) {
    if (this.state !== 'alive') return;
    const now = this.simT;
    if (!this.lastFlinch || now - this.lastFlinch > .5) {
      this.lastFlinch = now;
      const name = part === PIDX.head ? 'Hit_Head' : 'Hit_Chest';
      this.play(name, .06, false, 1.25);
      this.later(.55, () => { if (this.state === 'alive' && this.curName === name) this.setMode(this.mode, true); });
    }
    const side = this._clutchSide(part, point);
    if (side) {
      const bp = this.bodyPos(part), bq = this.bodyQuat(part).invert();
      const local = point.clone().sub(bp).applyQuaternion(bq);
      const dur = Math.min(7, 2.5 + mag / 15);
      if (!this.react.clutch || this.react.clutch.t > .4) this.react.clutch = { part, local, side, t: 0, dur };
    }
  }
  _clutchSide(part, point) {
    const n = PARTS[part].n;
    if (/(uarm|farm|hand)_l/.test(n)) return n.startsWith('hand') ? null : 'r';
    if (/(uarm|farm|hand)_r/.test(n)) return n.startsWith('hand') ? null : 'l';
    if (/shin|foot/.test(n)) return null;
    if (/thigh_l/.test(n)) return 'l'; if (/thigh_r/.test(n)) return 'r';
    const left = new V(1, 0, 0).applyQuaternion(this.bodyQuat(PIDX.chest));
    return point.clone().sub(this.bodyPos(PIDX.chest)).dot(left) > 0 ? 'l' : 'r';
  }
  jump(v = 5.2) { if (this.state !== 'alive' || this.jumpV !== undefined || this.riseT > 0) return false; this.jumpV = v; this.pos.y += .001; this.graceT = 1.3; this.play('Jump_Start', .06, false, 1.5); return true; }
  // a kick: the right leg lets go of the animation and snaps forward, the foot does the damage
  kick() {
    if (this.state !== 'alive' || this._kickT > 0) return false; this._kickT = .55;
    const fw = _v5.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    for (const i of [PIDX.thigh_r, PIDX.shin_r, PIDX.foot_r]) this.regionPin[i] = 0;
    const bi = this.world.bi;
    const push = (i, k, up) => { const v = bi.GetLinearVelocity(this.ids[i]); this.tmpV.Set(v.GetX() + fw.x * k, v.GetY() + up, v.GetZ() + fw.z * k); bi.SetLinearVelocity(this.ids[i], this.tmpV); };
    push(PIDX.foot_r, 9, 4.5); push(PIDX.shin_r, 6, 3); push(PIDX.thigh_r, 2.5, 1.2); push(PIDX.pelvis, -.6, 0);
    this.later(.3, () => { this.regionPin[PIDX.thigh_r] = Math.min(this.regionPin[PIDX.thigh_r], .2); });
    return true;
  }
  guardFrom(dir) { if (this.state !== 'alive' || this.react.guard > 0) return; this.react.guard = this.react.guardMax = .7; this.react.guardDir = dir.clone().normalize(); }
  scare(from) {
    if (this.state !== 'alive' || this.held !== undefined || this.player) return;
    this.flee = 3 + Math.random() * 2; const a = this.bodyPos(0).sub(from); this.yaw = Math.atan2(a.x, a.z);
    this.play('Sprint_Loop', .2); this.speed = 4.2;
  }
  grabbed(part) { this.held = part; this.rd.Activate(); if (this.state === 'alive') { this.pin = Math.min(this.pin, .3); this.regionPin[part] = 0; } }
  released() { this.held = undefined; }
  knockDown(t) {
    if (this.state !== 'alive') return;
    this.state = 'down'; this.downT = t; this.pin = 0; this.setMuscle(.3); this.riseT = 0;
    this.play('Death01', .1, false, 1.4);
    this.later(.7, () => { if (this.state === 'down') this.setMuscle(.12); });
  }
  getUp() {
    this.state = 'alive'; this.pin = .1; this.regionPin.fill(.3); this.setMuscle(1); this.stun = 1.6;
    const chest = this.bodyQuat(2); const fwd = new V(0, 0, 1).applyQuaternion(chest); fwd.y = 0;
    if (fwd.lengthSq() < .01) fwd.set(0, 0, 1);
    this.yaw = Math.atan2(fwd.x, fwd.z);
    this.riseT = this.RISE; this.riseFrom = this.bodyPos(0).y - this.pos.y;
    this.play('Crouch_Idle_Loop', .2);
    this.prevT.forEach(p => p.ok = false);
  }
  kill() {
    const was = this.state;
    this.state = 'dead'; this.pin = 0; this.health = Math.min(this.health, 0); this.riseT = 0;
    if (was === 'alive') { this.play('Death01', .1, false, 1.1); this.setMuscle(.35); }
    else this.setMuscle(.08);
    this.later(.8, () => { if (this.state === 'dead') this.setMuscle(.06); });
    this.later(2.2, () => { if (this.state === 'dead') this.setMuscle(0); });
  }
  revive() { this.health = 100; this.state = 'down'; this.downT = .4; this.setMuscle(.2); }
  // ================= gore =================
  wound(part, point, kind, size = 1, bleed = 0) {
    this.paint.splat(part, point, kind, size);
    if (bleed > 0) this.addBleeder(part, point, bleed, false);
  }
  addBleeder(part, point, rate, artery, normal) {
    const bp = this.bodyPos(part), iq = this.bodyQuat(part).invert();
    const local = point.clone().sub(bp).applyQuaternion(iq);
    const sh = this.kit.shapes[part]; const c = new V(...sh.c);
    const n = normal ? normal.clone().applyQuaternion(iq) : local.clone().sub(c).setY(sh.type === 'cap' ? 0 : local.y - c.y).normalize();
    if (n.lengthSq() < .5) n.set(0, 0, 1);
    this.bleeders.push({ part, local, n, rate, artery, t: 0, life: artery ? 40 : 12 + rate * 2 });
    if (this.bleeders.length > 14) this.bleeders.shift();
  }
  updateGore(dt, fx) {
    const alive = this.state !== 'dead';
    if (!alive) this.deadT += dt;
    const heart = alive || this.deadT < 6; // pump keeps going a few seconds
    const beat = .5 + .5 * Math.sin((this.simT || 0) * (alive ? 8 : 5));
    let loss = 0;
    for (let i = this.bleeders.length - 1; i >= 0; i--) {
      const b = this.bleeders[i]; b.t += dt;
      if (b.t > b.life) { this.bleeders.splice(i, 1); continue; }
      const fade = Math.max(0, 1 - b.t / b.life) * (heart ? 1 : .15);
      const press = b.artery ? (heart ? .35 + beat * beat * 1.4 : .1) : .6;
      const rate = b.rate * fade * press;
      loss += rate * .004;
      if (Math.random() < rate * dt * 8) {
        const bp = this.bodyPos(b.part), bq = this.bodyQuat(b.part);
        const p = b.local.clone().applyQuaternion(bq).add(bp), n = b.n.clone().applyQuaternion(bq);
        fx.blood.spray(p, n, b.artery ? 3 : 1, b.artery ? 2.2 + beat * 2.5 : .6, b.artery ? .18 : .35, b.artery ? 1.2 : .8);
      }
    }
    // blood runs down from open wounds and soaks the skin below
    for (const b of this.bleeders) {
      if (b.t > b.life * .8 || this.piece[b.part] && this.headGone && b.part === PIDX.head) continue;
      b.run = Math.min(.32, (b.run || 0) + dt * (b.artery ? .09 : .045) * (heart ? 1 : .3));
      b.rk = (b.rk || 0) + dt;
      if (b.rk > (b.artery ? .16 : .26)) {
        b.rk = 0; const p = b.local.clone().applyQuaternion(this.bodyQuat(b.part)).add(this.bodyPos(b.part));
        p.y -= b.run * Math.random();
        let pt = b.part, bd = this.bodyPos(b.part).distanceTo(p);
        for (const k of [PARTS[b.part].p, ...neighbours(b.part)]) if (k >= 0 && this.piece[k] === this.piece[b.part]) { const r = this.bodyPos(k).distanceTo(p); if (r < bd - .03) { bd = r; pt = k; } }
        this.paint.splat(pt, p, 'drip', b.artery ? 1.2 : .9);
      }
    }
    // the nerves keep firing for a few seconds after death
    if (!alive && !this.shadow && this.deadT < 4.5 && this.held === undefined && Math.random() < dt * (7 - this.deadT * 1.4)) {
      const parts = [PIDX.hand_l, PIDX.hand_r, PIDX.foot_l, PIDX.foot_r, PIDX.farm_l, PIDX.farm_r, PIDX.shin_l, PIDX.shin_r].filter(k => !this.piece[k] || this.deadT < 2.5);
      const k = parts[Math.random() * parts.length | 0];
      if (k !== undefined) { const m = PARTS[k].m || 1; this.hit(k, new V(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar((1.2 + Math.random() * 2.2) * Math.min(3, m) * (1 - this.deadT / 5)), this.bodyPos(k), 0); }
    }
    if (alive) {
      this.bloodVol -= loss * dt * 2.6;
      this.shock = this.bloodVol < 3.6;
      if (this.bloodVol < 3.0 && this.state === 'alive') { this.canStand = false; this.knockDown(8); }
      if (this.bloodVol < 2.3) { this.health = 0; this.kill(); }
    }
    const pale = alive ? Math.max(0, (5 - this.bloodVol) / 4) : Math.min(1, .3 + this.deadT / 10);
    if (this.shadow) { this.paint.mat.color.setRGB(.2, .19, .27); this.paint.mat.emissive.setRGB(.05, 0, .09); } else if (this.frost) { const f = Math.min(1, this.frost); this.paint.mat.color.setRGB(1 - f * .45, 1 - f * .25, 1); this.paint.mat.emissive.setRGB(0, f * .04, f * .1); } else this.paint.tint(Math.min(1, pale) * .9);
    this.paint.flush();
  }
  pieceOf(i) { let j = i; while (j > 0) { if (this.cuts.has(j)) return j; j = PARTS[j].p; } return 0; }
  _rebuildPieces() {
    for (let i = 0; i < PARTS.length; i++) this.piece[i] = this.pieceOf(i);
    const kit = this.kit;
    for (const sm of this.skinMeshes) {
      const m = sm.mesh, g = sm.base;
      if (!sm.vpiece) {
        const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = m.skeleton.bones;
        sm.vpart = new Int8Array(si.count);
        for (let v = 0; v < si.count; v++) {
          let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > bw) { bw = w; best = si.getComponent(v, k); } }
          const b = bones[best]; sm.vpart[v] = b ? (kit.partByBone[b.name] ?? 0) : 0;
        }
        sm.vpiece = new Int8Array(si.count);
      }
      for (let v = 0; v < sm.vpart.length; v++) sm.vpiece[v] = this.piece[sm.vpart[v]];
      const idx = g.index ? g.index.array : null; const nf = idx ? idx.length / 3 : g.attributes.position.count / 3;
      const buckets = {};
      for (let f = 0; f < nf; f++) {
        const a = idx ? idx[f * 3] : f * 3, b = idx ? idx[f * 3 + 1] : f * 3 + 1, c = idx ? idx[f * 3 + 2] : f * 3 + 2;
        const pa = sm.vpiece[a]; if (pa !== sm.vpiece[b] || pa !== sm.vpiece[c]) continue; // torn faces vanish, caps cover the gap
        (buckets[pa] || (buckets[pa] = [])).push(a, b, c);
      }
      sm.pieces = sm.pieces || {};
      for (const pid in buckets) {
        let pm = sm.pieces[pid];
        if (!pm) {
          if (+pid === 0) pm = m;
          else { pm = new THREE.SkinnedMesh(new THREE.BufferGeometry(), m.material); pm.bind(m.skeleton, m.bindMatrix); pm.frustumCulled = false; pm.castShadow = true; pm.receiveShadow = true; m.parent.add(pm); }
          sm.pieces[pid] = pm;
        }
        const ng = new THREE.BufferGeometry();
        for (const k in g.attributes) ng.setAttribute(k, g.attributes[k]);
        ng.setIndex(buckets[pid]);
        if (pm.geometry !== g) pm.geometry.dispose();
        pm.geometry = ng;
      }
      for (const pid in sm.pieces) if (!buckets[pid]) sm.pieces[pid].visible = false;
    }
  }
  _capSize(part) {
    const n = PARTS[part].n, sh = this.kit.shapes[part];
    if (n === 'head') return [.058, .058, .016];
    if (n === 'belly') return [sh.h[0] * 1.05, sh.h[2] * 1.15, .022];
    if (n.startsWith('hand')) { const r = this.kit.shapes[part - 1].r * .8; return [r, r * .75, .012]; }
    if (n.startsWith('foot')) { const r = this.kit.shapes[part - 1].r * .85; return [r, r, .016]; }
    const r = sh.type === 'cap' ? sh.r : Math.max(sh.h[0], sh.h[2]);
    return [r * 1.02, r * 1.02, r * .3];
  }
  sever(part, fx, opts = {}) {
    if (part <= 0 || this.cuts.has(part) || this.piece[part]) return false;
    const k = this.kit, J = this.J;
    this.cuts.add(part);
    const c = this.cons[part - 1]; (c.h || c.s).SetEnabled(false);
    this._rebuildPieces();
    // no muscle inside a severed piece
    this.cons.forEach((cc, i) => { if (this.piece[i + 1] && this.piece[i + 1] !== i + 1) { const l = cc.h ? [cc.h.GetMotorSettings()] : [cc.s.GetSwingMotorSettings(), cc.s.GetTwistMotorSettings()]; for (const ms of l) { ms.mMaxTorqueLimit = 2; ms.mMinTorqueLimit = -2; } } });
    // caps on both sides of the cut
    const pb = PARTS[PARTS[part].p].b, cb = PARTS[part].b;
    const [rx, rz, br] = this._capSize(part);
    const big = PARTS[part].n === 'belly';
    const stump = makeCap(rx, rz, br, big);
    const iq = k.restWorldQ[pb].clone().invert();
    stump.position.copy(k.restWorldP[cb]).sub(k.restWorldP[pb]).applyQuaternion(iq);
    stump.quaternion.copy(iq).multiply(k.restWorldQ[cb]);
    this.bones[pb].add(stump);
    const end = makeCap(rx, rz, br, big); end.rotation.x = Math.PI; this.bones[cb].add(end);
    this.caps = (this.caps || []); this.caps.push(stump, end);
    if (big) for (let i = 0; i < 3; i++) { const gt = makeGuts(.35 + Math.random() * .3); gt.position.set((Math.random() - .5) * rx, -.01, (Math.random() - .5) * rz); gt.rotation.x = Math.PI; stump.add(gt); }
    // blood
    const jp = this.bodyPos(part), dir = this.bodyPos(part).sub(this.bodyPos(PARTS[part].p)).normalize();
    fx.blood.spray(jp, dir, 60, 3.2, .45, 1.3); fx.blood.spray(jp, dir.clone().negate(), 40, 2.5, .5, 1.1);
    this.addBleeder(PARTS[part].p, jp, 9, true, dir);
    this.addBleeder(part, jp, 4, true, dir.clone().negate());
    if (fx.gibs) for (let i = 0; i < (opts.gibs ?? 3); i++) fx.gib(jp, dir.clone().multiplyScalar(2).add(new V(Math.random() - .5, Math.random() * 2, Math.random() - .5)), .02 + Math.random() * .02);
    Sfx.slice(); Sfx.crack();
    const n = PARTS[part].n;
    if (n === 'head' || n === 'belly') { this.health = 0; this.kill(); }
    else {
      this.health -= 30; this.bloodVol -= .4;
      if (/thigh|shin|foot/.test(n)) { this.canStand = false; this.knockDown(5); }
      if (this.state === 'alive') {
        this.hurt(PARTS[part].p, jp, 40);
        this.stun = 2;
      }
      if (this.health <= 0) this.kill();
    }
    return true;
  }
  explodeHead(fx, dir = new V(0, 1, 0)) {
    const hp = this.bodyPos(PIDX.head);
    if (!this.cuts.has(PIDX.head)) this.sever(PIDX.head, fx, { gibs: 0 });
    for (const sm of this.skinMeshes) { const pm = sm.pieces && sm.pieces[PIDX.head]; if (pm) pm.visible = false; }
    (this.caps || []).forEach(c => { if (c.parent === this.bones['neck_01']) c.visible = false; });
    this.headGone = true;
    // park the head body out of the way
    const J = this.J; this.world.bi.SetMotionType(this.ids[PIDX.head], J.EMotionType_Kinematic, J.EActivation_DontActivate);
    this.tmpR.Set(this.bodyPos(0).x, -20, this.bodyPos(0).z); this.world.bi.SetPositionAndRotation(this.ids[PIDX.head], this.tmpR, new J.Quat(0, 0, 0, 1), J.EActivation_DontActivate);
    fx.blood.spray(hp, dir, 160, 4.5, .9, 1.5);
    for (let i = 0; i < 16; i++) fx.gib(hp, new V((Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6).addScaledVector(dir, 2), .015 + Math.random() * .035, i < 4 ? MAT.brain : null);
    Sfx.boom(.5); Sfx.squelch(1);
  }
  breakBone(part, point) {
    if (this.broken.has(part) || this.piece[part]) return;
    const n = PARTS[part].n; const c = this.cons[part - 1]; if (!c) return;
    this.broken.add(part);
    if (c.h) { c.h.SetLimits(-1.7, 2.6); c.h.SetMaxFrictionTorque(.2); }
    else { c.s.SetNormalHalfConeAngle(Math.min(2.6, c.s.GetNormalHalfConeAngle() + 1)); c.s.SetPlaneHalfConeAngle(Math.min(2.6, c.s.GetPlaneHalfConeAngle() + 1)); c.s.SetTwistMinAngle(-2.4); c.s.SetTwistMaxAngle(2.4); }
    const l = c.h ? [c.h.GetMotorSettings()] : [c.s.GetSwingMotorSettings(), c.s.GetTwistMotorSettings()]; for (const ms of l) { ms.mMaxTorqueLimit = 3; ms.mMinTorqueLimit = -3; }
    this.weak = this.weak || new Set(); this.weak.add(part - 1);
    if (point) this.paint.splat(part, point, 'bruise', 1.6);
    Sfx.crack();
    if (/shin|thigh/.test(n)) { this.canStand = false; this.knockDown(4); }
    this.health -= 12;
  }
  coughBlood(k = 1) {
    const fx = this.world.fx; if (!fx || this.headGone || this.state === 'gone') return;
    const hp = this.bodyPos(PIDX.head), q = this.bodyQuat(PIDX.head), fw = new V(0, 0, 1).applyQuaternion(q); fw.y = Math.max(fw.y, -.3);
    const mouth = hp.clone().addScaledVector(fw, .09).add(new V(0, -.05, 0));
    fx.blood.spray(mouth, fw.clone().setY(fw.y + .1), Math.round(14 + 30 * Math.min(1.5, k)), 1.6 + k, .35, .9);
    this.paint.splat(PIDX.head, mouth, 'blood', .7); this.paint.splat(PIDX.chest, this.bodyPos(PIDX.chest).addScaledVector(fw, .1).add(new V(0, .12, 0)), 'drip', 1);
    if (fx.blood.pool) fx.blood.pool(mouth.x + fw.x * .3, mouth.z + fw.z * .3, .12 * k);
  }
  // frozen solid: every live part turns kinematic and stops dead where it is
  freezeBody(on) {
    const J = this.J, bi = this.world.bi; this.iced = on;
    for (let i = 0; i < PARTS.length; i++) {
      if ((this.gone && this.gone.has(i)) || (i === PIDX.head && this.headGone)) continue;
      bi.SetMotionType(this.ids[i], on ? J.EMotionType_Kinematic : J.EMotionType_Dynamic, J.EActivation_Activate);
      this.tmpV.Set(0, 0, 0); bi.SetLinearAndAngularVelocity(this.ids[i], this.tmpV, this.tmpV);
    }
  }
  // a severed piece (or the whole body with root 0) turns to nothing: hide it and park its bodies
  vanish(root) {
    const J = this.J, ids = [];
    for (let i = 0; i < PARTS.length; i++) if (this.piece[i] === root) ids.push(i);
    for (const sm of this.skinMeshes) { const pm = sm.pieces && sm.pieces[root]; if (pm) pm.visible = false; }
    const bones = new Set(ids.map(i => this.bones[PARTS[i].b]));
    (this.caps || []).forEach(c => { let o = c.parent; while (o) { if (bones.has(o)) { c.visible = false; break; } o = o.parent; } });
    if (root === 0) { this.root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); for (const sm of this.skinMeshes) sm.mesh.visible = false; this.root.traverse(o => { if (o.isSkinnedMesh) o.visible = false; }); }
    else if (root === PIDX.head) this.headGone = true;
    this.bleeders = this.bleeders.filter(b => this.piece[b.part] !== root);
    const p0 = this.bodyPos(0);
    for (const i of ids) {
      this.world.bi.SetMotionType(this.ids[i], J.EMotionType_Kinematic, J.EActivation_DontActivate);
      this.tmpR.Set(p0.x + i * .3, -30 - i, p0.z); this.world.bi.SetPositionAndRotation(this.ids[i], this.tmpR, new J.Quat(0, 0, 0, 1), J.EActivation_DontActivate);
    }
    this.gone = this.gone || new Set(); ids.forEach(i => this.gone.add(i));
    return ids;
  }
  _gy(x = this.pos.x, z = this.pos.z) { return this.world.groundAt ? this.world.groundAt(x, z) : 0; }
  // seated or asleep: the body parts follow the animated pose exactly (kinematic), no motors, no solver work
  _kinPose(dt) {
    const J = this.J, bi = this.world.bi, r = this.tmpR, q = this._kq || (this._kq = new J.Quat(0, 0, 0, 1));
    for (let i = 0; i < PARTS.length; i++) {
      if ((this.gone && this.gone.has(i)) || this.piece[i]) continue;
      const g = this.ghost[PARTS[i].b]; if (!g || !g.wp) continue;
      r.Set(g.wp.x, g.wp.y, g.wp.z); q.Set(g.wq.x, g.wq.y, g.wq.z, g.wq.w);
      if (this.seated) bi.SetPositionAndRotation(this.ids[i], r, q, J.EActivation_DontActivate);
      else bi.MoveKinematic(this.ids[i], r, q, dt);
      this.prevT[i].p.copy(g.wp); this.prevT[i].ok = true;
    }
  }
  _setKin(on, layer) {
    const J = this.J, bi = this.world.bi;
    for (let i = 0; i < PARTS.length; i++) {
      if ((this.gone && this.gone.has(i)) || (i === PIDX.head && this.headGone)) continue;
      bi.SetMotionType(this.ids[i], on ? J.EMotionType_Kinematic : J.EMotionType_Dynamic, J.EActivation_Activate);
      if (layer !== undefined) bi.SetObjectLayer(this.ids[i], layer);
    }
  }
  // far from the action: stop simulating the body, just animate it
  sleepBody() { if (this.dormant || this.seated || this.state !== 'alive' || this.held !== undefined || this.iced) return false; this.dormant = true; this._setKin(true); return true; }
  wakeBody() {
    if (!this.dormant) return; this.dormant = false; this._setKin(false);
    this.prevT.forEach(p => p.ok = false);
  }
  // in a car: seat = {place(dummy, dt)} that sets pos/yaw each frame
  sitIn(seat) {
    if (this.dormant) { this.dormant = false; }
    this.seated = seat; this._setKin(true, 2);
    this.play('Driving_Loop', .25); this.speed = 0; this.flee = 0;
    if (this.fl) { this.fl.l.on = false; this.fl.r.on = false; }
  }
  // out of the car, either by the door (vel small) or through the windscreen
  getOut(pos, vel, thrown) {
    const J = this.J, bi = this.world.bi; this.seated = null;
    if (pos) { const d = pos.clone().sub(this.pos); this.pos.add(d); this._evalAnim(0); }
    this._setKin(false, 1);
    for (let i = 0; i < PARTS.length; i++) {
      const g = this.ghost[PARTS[i].b];
      if (pos && g && g.wp) { this.tmpR.Set(g.wp.x, g.wp.y, g.wp.z); const q = new J.Quat(g.wq.x, g.wq.y, g.wq.z, g.wq.w); bi.SetPositionAndRotation(this.ids[i], this.tmpR, q, J.EActivation_Activate); J.destroy(q); }
      const v = vel || new V(); this.tmpV.Set(v.x * (1 + Math.random() * .1), v.y, v.z * (1 + Math.random() * .1)); this.tmpV2.Set(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2);
      if (!thrown) this.tmpV2.Set(0, 0, 0); bi.SetLinearAndAngularVelocity(this.ids[i], this.tmpV, this.tmpV2);
    }
    this.prevT.forEach(p => p.ok = false);
    if (thrown) { this.knockDown(5); this.pin = 0; } else this.setMode(this.mode, true);
  }
  remove() {
    (this.caps || []).forEach(c => c.removeFromParent());
    for (const sm of this.skinMeshes) if (sm.pieces) for (const pid in sm.pieces) { const pm = sm.pieces[pid]; if (pm !== sm.mesh) pm.removeFromParent(); }
    this.paint.tex.dispose();
    this.ids.forEach(id => this.world.owner.delete(id.GetIndexAndSequenceNumber()));
    this.rd.RemoveFromPhysicsSystem(); this.world.scene.remove(this.root); this.proxies.forEach(p => this.world.scene.remove(p));
  }
}
const _v1 = new V(), _v2 = new V(), _v3 = new V(), _v4 = new V(), _v5 = new V(), _q1 = new Q(), _q2 = new Q(), _q3 = new Q(), _q4 = new Q();
const _fl1 = new V(), _fl2 = new V(), _fl3 = new V(), _i1 = new V(), _i2 = new V(), _i3 = new V(), _i4 = new V(), _i5 = new V(), _i6 = new V(), _iq1 = new Q(), _iq2 = new Q();
const INV = Object.fromEntries(Object.entries(RMAP).map(([a, b]) => [b, a]));
function depth(o) { let d = 0; while (o.parent) { d++; o = o.parent; } return d; }
function neighbours(i) { return PARTS.map((p, j) => j).filter(j => PARTS[j].p === i || PARTS[i].p === j); }
function proxyMesh(sh) {
  let g;
  if (sh.type === 'cap') g = new THREE.CapsuleGeometry(sh.r, sh.hh * 2, 4, 8);
  else g = new THREE.BoxGeometry(sh.h[0] * 2, sh.h[1] * 2, sh.h[2] * 2);
  g.translate(...sh.c);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x33ff88, wireframe: true }));
}
