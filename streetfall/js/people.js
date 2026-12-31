// STREETFALL people: pedestrians with daily routines, fear and reactions, injuries that hit real organs, and the drivers of the traffic.
// Bodies are the active ragdolls from body.js. Far from the camera a person stops simulating and is only animated (kinematic).
import * as THREE from 'three';
import { Dummy, PARTS, PIDX } from './body.js';
import { Sfx } from './gore.js';
import { BH, RO, LANE } from './city.js';

const V = THREE.Vector3, Qt = THREE.Quaternion;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _q = new Qt();
const LEGS = [PIDX.thigh_l, PIDX.thigh_r, PIDX.shin_l, PIDX.shin_r, PIDX.foot_l, PIDX.foot_r];
const SKIN = [[1, 1, 1], [1, .97, .95], [.93, .84, .76], [.8, .65, .53], [.62, .47, .37], [.47, .35, .27]];
const SHIRTS = [0x3b4a5a, 0x6b6b6b, 0x8a3b2e, 0x2e4a3a, 0xc9c2b0, 0x1f2a44, 0x5a4a6a, 0x9a7a3a, 0x222222, 0xb0b8c0];

// ---------- clothes ----------
// Each triangle of the body mesh belongs to the body part whose bone moves it most. Garments are those triangles filled
// in UV space on the person's own texture, so wounds, blood and burns still land on the cloth where they hit.
const TOPS = ['#2f3b4a', '#5d5f63', '#7a2f26', '#2d4436', '#cfc8b6', '#1c2538', '#4f4560', '#8a6c35', '#1d1d1f', '#a9b2ba', '#e6e3dc', '#6f2b3a', '#3e5a6e'];
const BOTTOMS = ['#2a3448', '#1f2430', '#3b3b3e', '#5c5444', '#22262d', '#4a4f57', '#6b5b45', '#2e3a52'];
const SHOES = ['#141414', '#2a211b', '#3a3a3a', '#d8d6d0', '#4a3424'];
function kitParts(kit) {
  if (kit._vp) return kit._vp;
  const vp = new Int8Array(kit.owner.length); for (let v = 0; v < vp.length; v++) vp[v] = kit.boneToPart[kit.owner[v]];
  return (kit._vp = vp);
}
// garment masks: one canvas per kit and garment shape, white where the cloth goes. Made once, reused for everyone.
function garmentMask(kit, P, key, which) {
  kit._masks = kit._masks || {}; if (kit._masks[key]) return kit._masks[key];
  const vp = kitParts(kit), geo = P.mesh.geometry, idx = geo.index, uv = P.uv, W = P.W, H = P.H;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath();
  const cnt = idx ? idx.count : geo.attributes.position.count;
  for (let t = 0; t < cnt; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, cc = idx ? idx.getX(t + 2) : t + 2;
    const n = (which(vp[a]) ? 1 : 0) + (which(vp[b]) ? 1 : 0) + (which(vp[cc]) ? 1 : 0); if (n < 2) continue;
    g.moveTo(uv.getX(a) * W, uv.getY(a) * H); g.lineTo(uv.getX(b) * W, uv.getY(b) * H); g.lineTo(uv.getX(cc) * W, uv.getY(cc) * H); g.closePath();
  }
  g.fill();
  // grow the mask by a pixel or two so UV seams don't show skin
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d');
  for (const [dx, dy] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) g2.drawImage(c, dx, dy);
  // a little weave so it doesn't read as plastic
  return (kit._masks[key] = c2);
}
let _tmp = null;
function dress(d, o = {}) {
  const P = d.paint; if (!P || !P.mesh) return;
  const kit = d.kit, fem = kit.sex === 'f';
  const top = o.top || pick(TOPS), bottom = o.bottom || pick(BOTTOMS), shoe = o.shoe || pick(SHOES);
  const longSleeve = o.long !== undefined ? o.long : Math.random() < .45, skirt = fem && (o.skirt !== undefined ? o.skirt : Math.random() < .3), shorts = !skirt && Math.random() < .12;
  const N = k => PARTS[k].n;
  const masks = [
    [garmentMask(kit, P, longSleeve ? 'topL' : 'topS', k => { const s = N(k); return s === 'chest' || s === 'belly' || /uarm/.test(s) || (longSleeve && /farm/.test(s)); }), top],
    [garmentMask(kit, P, skirt || shorts ? 'botS' : 'botL', k => { const s = N(k); return s === 'pelvis' || /thigh/.test(s) || (!(skirt || shorts) && /shin/.test(s)); }), bottom],
    [garmentMask(kit, P, 'shoe', k => /foot/.test(N(k))), shoe],
  ];
  const tone = P.tone || [1, 1, 1];
  // the skin colour multiplies the whole texture, so the cloth is painted brighter by the same amount to come out true
  const fix = hex => { const c = new THREE.Color(hex); return `rgb(${Math.min(255, c.r / tone[0] * 255) | 0},${Math.min(255, c.g / tone[1] * 255) | 0},${Math.min(255, c.b / tone[2] * 255) | 0})`; };
  if (!_tmp || _tmp.width !== P.W) { _tmp = document.createElement('canvas'); _tmp.width = P.W; _tmp.height = P.H; }
  const t = _tmp.getContext('2d');
  for (const [m, col] of masks) {
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, P.W, P.H); t.fillStyle = fix(col); t.fillRect(0, 0, P.W, P.H);
    t.globalCompositeOperation = 'destination-in'; t.drawImage(m, 0, 0);
    P.g.globalAlpha = .95; P.g.drawImage(_tmp, 0, 0); P.g.globalAlpha = 1;
  }
  t.globalCompositeOperation = 'source-over';
  P.dirty = true; P.flush(true);
  d.outfit = { top, bottom, shoe, longSleeve, skirt, shorts };
}

// every kit gets the local axes of each body part (forward, left, up), from its T-pose facing +z
function frames(kit) {
  if (kit.frames) return kit.frames;
  kit.frames = PARTS.map(p => {
    const iq = kit.restWorldQ[p.b].clone().invert();
    return { f: new V(0, 0, 1).applyQuaternion(iq), l: new V(1, 0, 0).applyQuaternion(iq), u: new V(0, 1, 0).applyQuaternion(iq) };
  });
  return kit.frames;
}

export class People {
  constructor({ world, city, kits, Q, fx, sfx, scene }) {
    this.world = world; this.city = city; this.kits = kits; this.Q = Q; this.fx = fx; this.sfx = sfx; this.scene = scene;
    this.all = []; this.peds = []; this.drivers = []; this.cars = []; this.threats = [];
    this.player = null; this.camPos = new V(); this.simR = Q.simR || 24; this.t = 0;
    this.onCall = null; this.onDeath = null;
    this.phoneGeo = new THREE.BoxGeometry(.07, .14, .012); this.phoneMat = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: .3, metalness: .4 });
  }
  // ---------- spawning ----------
  spawnPerson(x, z, yaw, opts = {}) {
    const kit = opts.kit || pick(this.kits);
    const d = new Dummy(this.world, kit, new V(x, 0, z), yaw);
    frames(kit);
    const tone = opts.tone || pick(SKIN);
    if (d.paint) { d.paint.tone = tone; d.paint.tint(0); }
    // everyone is dressed: shirt, trousers or a skirt, shoes, painted onto their own skin texture
    dress(d, opts.outfit);
    d.mode = 'ext'; d.move = new V(); d.speed = 0;
    d.brain = { st: 'idle', t: rnd(.5, 3), path: [], pi: 0, node: -1, off: rnd(-.7, .7), fear: 0, brave: Math.random(), from: new V(), seen: new Set(), walkSp: rnd(1.15, 1.45), helped: 0, belt: Math.random() < .7 };
    d.organs = { lung: 0, heart: 0, spine: false, ko: 0, liver: false };
    this.all.push(d); if (!opts.driver) this.peds.push(d);
    return d;
  }
  removePerson(d) {
    for (const L of [this.all, this.peds, this.drivers]) { const i = L.findIndex(x => x === d || x.d === d); if (i >= 0) L.splice(i, 1); }
    if (d.phone) d.phone.removeFromParent();
    d.remove();
  }
  populate(n) {
    const N = this.city.nodes, ok = N.map((nd, i) => i).filter(i => N[i].tag !== 'end' || Math.random() < .3);
    for (let i = 0; i < n; i++) {
      const a = pick(ok), nb = N[a].nb.length ? pick(N[a].nb).to : a, t = Math.random();
      const x = N[a].x + (N[nb].x - N[a].x) * t, z = N[a].z + (N[nb].z - N[a].z) * t;
      if (this.city.isRoad(x, z)) { i--; continue; }
      const d = this.spawnPerson(x + rnd(-.5, .5), z + rnd(-.5, .5), rnd(0, 6.28));
      d.brain.node = Math.random() < .5 ? a : nb; this._newTrip(d);
    }
  }
  // a driver sits in a car that follows one of the traffic loops
  addDriver(car, loopIdx) {
    const d = this.spawnPerson(car.pos.x, car.pos.z, 0, { driver: true });
    this.seat(d, car);
    const L = this.city.loops[loopIdx];
    const D = { d, car, L, i: this._nearestOnLoop(L, car.pos), stopT: 0, panic: 0, stuck: 0 };
    this.drivers.push(D); car.ai = D; car.engineOn = true;
    return D;
  }
  seat(d, car) {
    car.driver = d; d.inCar = car;
    const people = this;
    d.sitIn({
      place(dd, dt) {
        const s = car.worldSeat(_a);
        if (dd._hipOff === undefined) { dd._evalAnim(0); const g = dd.ghost[PARTS[0].b]; dd._hipOff = g && g.wp ? g.wp.y - dd.pos.y : .55; }
        dd.pos.set(s.x, s.y - dd._hipOff + .08, s.z);
        const f = car.fwd; dd.yaw = Math.atan2(f.x, f.z);
        void dt; void people;
      },
    });
  }
  unseat(d, thrown, vel) {
    const car = d.inCar; if (!car) return;
    car.driver = null; d.inCar = null;
    if (car.ai && car.ai.d === d) { const i = this.drivers.indexOf(car.ai); if (i >= 0) this.drivers.splice(i, 1); car.ai = null; car.input.throttle = 0; car.input.brake = .4; car.input.steer = 0; }
    const at = thrown ? car.worldSeat(new V()).addScaledVector(car.fwd, 1.5).add(new V(0, .45, 0)) : car.doorPoint(new V());
    at.y = Math.max(at.y, this.city.ground(at.x, at.z));
    d.getOut(at, vel || car.vel.clone().multiplyScalar(.3), thrown);
    if (!this.peds.includes(d) && d !== this.player) this.peds.push(d);
    d.mode = d.player ? 'player' : 'ext'; d.move = d.move || new V();
    if (d.brain) { d.brain.node = this.city.nearestNode(at.x, at.z); d.brain.path = []; }
  }
  _nearestOnLoop(L, p) { let bi = 0, bd = 1e9; L.pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }
  // ---------- fear ----------
  // something frightening happened at p: radius r, strength k (1 = a gunshot next to you)
  alarm(p, r, k, kind = 'noise') {
    this.threats.push({ p: p.clone(), r, k, kind, t: 0 });
    for (const d of this.peds) {
      if (d.player || d.state !== 'alive' || !d.brain) continue;
      const dist = d.pos.distanceTo(p); if (dist > r) continue;
      const B = d.brain, add = k * (1 - dist / r) * (1.2 - B.brave * .5);
      const was = B.fear; B.fear = Math.min(1.5, B.fear + add); B.from.copy(p);
      if (d.dormant && dist < r * .8) d.wakeBody();
      if (B.fear > .35 && was <= .35) this._react(d, kind, dist);
    }
  }
  _react(d, kind, dist) {
    const B = d.brain;
    if (B.st === 'help' || B.st === 'cower') return;
    // the first shock: some freeze on the spot for a moment
    if (dist < 18 && Math.random() < .22 - B.brave * .1) { this._set(d, 'freeze', rnd(1.2, 2.8)); d.guardFrom(_a.copy(B.from).sub(d.pos)); return; }
    this._set(d, 'flee', rnd(6, 12));
  }
  _set(d, st, t) {
    const B = d.brain; B.st = st; B.t = t; B.pose = null;
    if (st !== 'call' && d.phone) d.phone.visible = false;
  }
  // ---------- per frame ----------
  update(dt, camPos, playerPos) {
    this.t += dt; this.camPos.copy(camPos);
    const focus = playerPos || camPos;
    for (let i = this.threats.length - 1; i >= 0; i--) { const T = this.threats[i]; T.t += dt; if (T.t > 6) this.threats.splice(i, 1); }
    // level of detail: simulate bodies near the player, the camera or a moving car
    this._lodT = (this._lodT || 0) - dt;
    if (this._lodT <= 0) {
      this._lodT = .25;
      for (const d of this.all) {
        if (d.seated || d.player) continue;
        const r = Math.min(d.pos.distanceTo(focus), d.pos.distanceTo(camPos));
        let near = r < this.simR;
        if (!near) for (const c of this.cars) if (c.speed > 1 && c.pos.distanceTo(d.pos) < 9 + c.speed * .6) { near = true; break; }
        if (!near && d.dormant === false && d.lastHit && performance.now() - d.lastHit.t < 6000) near = true;
        if (near && d.dormant) d.wakeBody();
        else if (!near && !d.dormant && d.state === 'alive' && d.stun <= 0 && d.riseT <= 0 && (d.lastStill || 0) > 1.5) d.sleepBody();
        // dead and still for a while far away: freeze in place to save work
        if (d.state === 'dead' && !d.iced && d.deadT > 12 && r > this.simR * 1.3) d.freezeBody(true);
        if (d.iced && r < this.simR * .8 && d.state === 'dead' && !d.keepIced) d.freezeBody(false);
      }
    }
    // spread: running, screaming people frighten those close to them; bodies on the ground frighten anyone who sees them
    this._seeT = (this._seeT || 0) - dt;
    const look = this._seeT <= 0; if (look) this._seeT = .4;
    for (const d of this.peds) {
      if (d.player || !d.brain) continue;
      if (look && d.state === 'alive') {
        for (const o of this.all) {
          if (o === d) continue;
          const dd = o.pos.distanceTo(d.pos);
          if (o.brain && o.brain.st === 'flee' && dd < 6 && o.state === 'alive') { d.brain.fear = Math.min(1.5, d.brain.fear + .12); if (d.brain.fear > .35 && d.brain.st !== 'flee' && d.brain.st !== 'cower' && d.brain.st !== 'help' && d.brain.st !== 'freeze') { d.brain.from.copy(o.brain.from); this._react(d, 'crowd', dd); } }
          if (o.state !== 'alive' && dd < 9 && !d.brain.seen.has(o.id)) {
            d.brain.seen.add(o.id); d.brain.fear = Math.min(1.5, d.brain.fear + (o.state === 'dead' ? .45 : .25)); d.brain.from.copy(o.pos);
            if (d.brain.fear > .35 && !/flee|help|cower|freeze/.test(d.brain.st)) this._react(d, 'body', dd);
          }
        }
      }
      this.think(d, dt);
      this.body(d, dt);
    }
    for (const D of this.drivers) this.drive(D, dt);
  }
  // ---------- physiology every frame ----------
  body(d, dt) {
    const O = d.organs; if (!O) return;
    if (d.state === 'dead') { if (!d._deathSaid) { d._deathSaid = true; if (this.onDeath) this.onDeath(d); } return; }
    if (O.ko > 0) { O.ko -= dt; if (d.state === 'alive') d.knockDown(O.ko + .5); else d.downT = Math.max(d.downT, O.ko); }
    if (O.lung > 0) {
      O.lungT = (O.lungT || rnd(2, 5)) - dt;
      if (O.lungT <= 0) { O.lungT = rnd(3, 7) / O.lung; d.coughBlood(.5 + O.lung * .3); }
      d.health -= dt * .25 * O.lung; // air in the chest: harder to breathe every minute
      if (d.health <= 0) d.kill();
    }
    if (O.heart > 0) {
      O.heart += dt;
      if (O.heart > 4 && d.state === 'alive') { d.canStand = false; d.knockDown(30); }
      if (O.heart > 14) { d.health = 0; d.kill(); }
    }
    if (O.spine) { d.canStand = false; if (d.state === 'alive') d.knockDown(60); d.downT = Math.max(d.downT, 5); }
    if (d.adren > 0) d.adren -= dt;
    // losing blood turns the skin pale and grey
    const pale = Math.max(0, Math.min(1, (4.6 - d.bloodVol) / 2.2)); if (Math.abs(pale - (d._pale || 0)) > .04) { d._pale = pale; d.paint.tint(pale); }
    // remember how long the body has been still (for the sleep check)
    const v = d.speed || 0; d.lastStill = v < .05 && d.state === 'alive' && !(d.brain && /flee|help/.test(d.brain.st)) ? (d.lastStill || 0) + dt : 0;
  }
  speedMul(d) {
    let k = 1; const O = d.organs || {};
    if (d.shock && !(d.adren > 0)) k *= .55;
    if (O.lung) k *= .6;
    if (d.broken && [...d.broken].some(p => LEGS.includes(p))) k *= .35;
    if (d.bleeders.some(b => LEGS.includes(b.part) && b.t < b.life * .7)) k *= .6;
    if (d.health < 40) k *= .75;
    return k;
  }
  // ---------- the brain ----------
  think(d, dt) {
    const B = d.brain;
    if (d.seated) return;
    if (d.state !== 'alive') { d.move.set(0, 0, 0); d.speed = 0; if (d.phone) d.phone.visible = false; return; }
    B.t -= dt; B.fear = Math.max(0, B.fear - dt * (B.st === 'flee' ? .02 : .05));
    const want = _d.set(0, 0, 0);
    const sp = this.speedMul(d);
    switch (B.st) {
      case 'idle': case 'talk':
        if (B.t <= 0) this._newTrip(d);
        if (B.face) { const dx = B.face.x - d.pos.x, dz = B.face.z - d.pos.z; d.yaw = turn(d.yaw, Math.atan2(dx, dz), dt * 3); }
        break;
      case 'walk': this._walk(d, dt, want, B.walkSp * sp); break;
      case 'wait': {
        const e = B.waitFor; const N = this.city.nodes;
        const a = N[B.node], b = N[B.path[B.pi]];
        if (a && b) d.yaw = turn(d.yaw, Math.atan2(b.x - a.x, b.z - a.z), dt * 3);
        if (!e || this._canCross(e) || B.t < -45) { B.st = 'walk'; B.crossing = true; }
        break;
      }
      case 'freeze': if (B.t <= 0) this._set(d, 'flee', rnd(6, 12)); break;
      case 'flee': {
        this._flee(d, dt, want, (B.brave > .7 ? 4.2 : 5.4) * sp);
        if (B.t <= 0 || (B.fear < .2 && B.t < 4)) {
          if (B.brave > .55 && this._findVictim(d)) break;
          if (B.fear > .5) this._set(d, 'cower', rnd(5, 10));
          else if (Math.random() < .5) this._startCall(d); else this._newTrip(d);
        }
        break;
      }
      case 'cower':
        B.pose = 'Crouch_Idle_Loop';
        if (B.t <= 0) { if (B.fear > .7) this._set(d, 'flee', rnd(4, 8)); else if (Math.random() < .55) this._startCall(d); else this._newTrip(d); }
        break;
      case 'call':
        B.pose = 'Idle_Talking_Loop';
        if (d.phone) d.phone.visible = true;
        if (B.t <= 0) { if (d.phone) d.phone.visible = false; if (this.onCall && !B.called) { B.called = true; this.onCall(d); } this._newTrip(d); }
        break;
      case 'help': this._help(d, dt, want, sp); break;
    }
    // stay clear of other people
    for (const o of this.all) {
      if (o === d || o.seated) continue;
      const dx = d.pos.x - o.pos.x, dz = d.pos.z - o.pos.z, r2 = dx * dx + dz * dz;
      if (r2 < .55 && r2 > 1e-4) { const r = Math.sqrt(r2), k = (.75 - r) * 2.2; want.x += dx / r * k; want.z += dz / r * k; }
    }
    // a car coming at you: get the arms up
    for (const c of this.cars) {
      if (c.speed < 4) continue;
      const rel = _a.copy(d.pos).sub(c.pos); const dist = rel.length(); if (dist > 6) continue;
      if (rel.dot(c.vel) / (dist * c.speed) > .75 && d.react.guard <= 0) { d.guardFrom(rel.negate()); if (dist < 4 && Math.random() < .5) want.addScaledVector(_b.set(-c.vel.z, 0, c.vel.x).normalize(), 3 * Math.sign(Math.random() - .5)); }
    }
    // never step into a building
    const nx = d.pos.x + want.x * dt * 4, nz = d.pos.z + want.z * dt * 4;
    if (this.city.blocked(nx, nz, .15)) { want.set(0, 0, 0); if (B.st === 'flee') B.blockT = (B.blockT || 0) + dt; }
    // movement and facing
    d.move.lerp(want, Math.min(1, dt * 7));
    const v = Math.hypot(d.move.x, d.move.z); d.speed = v;
    if (v > .2) d.yaw = turn(d.yaw, Math.atan2(d.move.x, d.move.z), dt * (v > 3 ? 7 : 5));
    // legs: clip by speed, played at the rate the body covers ground
    const busy = /Hit_|Death|Jump_|Roll|Punch|Sword/.test(d.curName || '') || d.riseT > 0;
    if (!busy) {
      const hurt = sp < .7;
      if (v > 3.6) d.play('Sprint_Loop', .25, true);
      else if (v > 1.9) d.play('Jog_Fwd_Loop', .25, true);
      else if (v > .15) d.play(hurt || d.shock ? 'Walk_Formal_Loop' : 'Walk_Loop', .3, true);
      else d.play(B.pose || (d.shock ? 'Crouch_Idle_Loop' : B.st === 'talk' ? 'Idle_Talking_Loop' : 'Idle_Loop'), .35, true);
    }
  }
  _newTrip(d) {
    const B = d.brain, N = this.city.nodes;
    if (B.node < 0) B.node = this.city.nearestNode(d.pos.x, d.pos.z);
    // sometimes stop and chat with someone standing close
    if (Math.random() < .3) {
      const o = this.peds.find(o => o !== d && o.brain && o.state === 'alive' && (o.brain.st === 'idle' || o.brain.st === 'talk') && o.pos.distanceTo(d.pos) < 3.5);
      if (o) { this._set(d, 'talk', rnd(6, 14)); B.face = o.pos.clone(); o.brain.st = 'talk'; o.brain.t = Math.max(o.brain.t, B.t * .8); o.brain.face = d.pos.clone(); return; }
    }
    if (Math.random() < .18 && B.st !== 'idle') { this._set(d, 'idle', rnd(2, 6)); B.face = null; return; }
    let dest = (Math.random() * N.length) | 0; for (let k = 0; k < 6 && (dest === B.node || N[dest].tag === 'end' && Math.random() < .6); k++) dest = (Math.random() * N.length) | 0;
    B.path = this.city.route(B.node, dest); B.pi = 1; B.face = null;
    if (B.path.length < 2) { this._set(d, 'idle', rnd(1, 3)); return; }
    this._set(d, 'walk', 999); B.crossing = false;
  }
  _target(d) {
    // follow the line between nodes, shifted to one side so people don't walk in single file
    const B = d.brain, N = this.city.nodes, a = N[B.node], b = N[B.path[B.pi]];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    return _c.set(b.x - dz / l * B.off, 0, b.z + dx / l * B.off);
  }
  _walk(d, dt, want, sp) {
    const B = d.brain, N = this.city.nodes;
    if (B.pi >= B.path.length) { this._newTrip(d); return; }
    const next = B.path[B.pi];
    const e = this.city.edge(B.node, next);
    // at a kerb: wait for the walk signal
    if (e && e.cross !== undefined && !B.crossing) {
      const nd = N[B.node];
      if (Math.hypot(d.pos.x - nd.x, d.pos.z - nd.z) < 1.4 && !this._canCross(e)) { B.st = 'wait'; B.t = 0; B.waitFor = e; return; }
    }
    const t = this._target(d), dx = t.x - d.pos.x, dz = t.z - d.pos.z, r = Math.hypot(dx, dz);
    if (r < .7) { B.node = next; B.pi++; B.crossing = false; if (B.pi >= B.path.length) { this._newTrip(d); } return; }
    // on the road: hurry a little, and stop dead for a car about to pass
    let k = sp;
    if (this.city.isRoad(d.pos.x, d.pos.z)) {
      k *= 1.25;
      for (const c of this.cars) { const rel = _a.copy(d.pos).sub(c.pos); if (c.speed > 2 && rel.length() < 7 && rel.dot(c.vel) > 0) { k = 0; break; } }
    }
    want.set(dx / r * k, 0, dz / r * k);
  }
  _canCross(e) {
    const C = this.city.crossings[e.cross]; if (!C) return true;
    const s = this.city.walk(C.k, C.roadAxis);
    if (s !== 'walk') return false;
    // and look both ways: no car close and moving
    const a = this.city.nodes[C.a], b = this.city.nodes[C.b], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    for (const c of this.cars) if (c.speed > 2 && Math.hypot(c.pos.x - mx, c.pos.z - mz) < 11) return false;
    return true;
  }
  _flee(d, dt, want, sp) {
    const B = d.brain;
    B.rt = (B.rt || 0) - dt;
    if (B.rt <= 0 || !B.dir) {
      B.rt = .35;
      // the best of 12 directions: away from the threat, not into a wall, not out into traffic
      const away = _a.copy(d.pos).sub(B.from).setY(0); if (away.lengthSq() < .01) away.set(Math.random() - .5, 0, Math.random() - .5); away.normalize();
      let best = -1e9, bx = away.x, bz = away.z;
      for (let i = 0; i < 12; i++) {
        const ang = i / 12 * Math.PI * 2, x = Math.sin(ang), z = Math.cos(ang);
        let s = x * away.x + z * away.z;
        if (B.dir) s += (x * B.dir.x + z * B.dir.z) * .45; // keep going roughly the same way
        for (const L of [2, 5]) if (this.city.blocked(d.pos.x + x * L, d.pos.z + z * L, .3)) s -= L === 2 ? 3 : 1.2;
        if (this.city.isRoad(d.pos.x + x * 4, d.pos.z + z * 4)) for (const c of this.cars) if (c.speed > 3 && c.pos.distanceTo(d.pos) < 16) { s -= 1.5; break; }
        if (s > best) { best = s; bx = x; bz = z; }
      }
      B.dir = (B.dir || new V()).set(bx, 0, bz);
    }
    want.set(B.dir.x * sp, 0, B.dir.z * sp);
  }
  // ---------- helping someone who is hurt ----------
  _findVictim(d) {
    let best = null, bd = 16;
    for (const o of this.all) {
      if (o === d || o.seated || o.headGone) continue;
      const hurt = o.state === 'down' || (o.state === 'alive' && o.bleeders.length && o.health < 70) || (o.state === 'dead' && o.deadT < 20);
      if (!hurt || (o.helper && o.helper !== d)) continue;
      const r = o.pos.distanceTo(d.pos); if (r < bd) { bd = r; best = o; }
    }
    if (!best) return false;
    // not while the shooting is still going on right there
    if (this.threats.some(T => T.kind === 'gun' && T.t < 3 && T.p.distanceTo(best.pos) < 12)) return false;
    best.helper = d; d.brain.victim = best; this._set(d, 'help', 30); d.brain.kneel = 0;
    return true;
  }
  _help(d, dt, want, sp) {
    const B = d.brain, o = B.victim;
    if (!o || o.vanished || !this.all.includes(o) || B.t <= 0 || B.fear > 1.1) { if (o && o.helper === d) o.helper = null; if (B.fear > 1.1) this._set(d, 'flee', 6); else this._startCall(d); return; }
    const tgt = o.bodyPos(PIDX.chest); const dx = tgt.x - d.pos.x, dz = tgt.z - d.pos.z, r = Math.hypot(dx, dz);
    if (r > .95) { const k = Math.min(3.2, 1 + r * .4) * sp; want.set(dx / r * k, 0, dz / r * k); B.pose = null; return; }
    d.yaw = turn(d.yaw, Math.atan2(dx, dz), dt * 4);
    B.pose = 'Fixing_Kneeling'; B.kneel += dt;
    // hands on the wound: pressure slows the bleeding, a little at first then a lot
    for (const b of o.bleeders) b.rate *= Math.pow(b.artery ? .93 : .85, dt);
    if (o.state === 'dead' && B.kneel > 4) { B.fear = Math.min(1.5, B.fear + .6); o.helper = null; this._startCall(d); return; }
    if (B.kneel > 9) { o.helper = null; if (o.state === 'down' && o.canStand && o.health > 25 && !o.organs.spine && !o.organs.heart) o.downT = Math.min(o.downT, .5); this._startCall(d); }
  }
  _startCall(d) {
    const B = d.brain; this._set(d, 'call', rnd(6, 10));
    if (!d.phone) {
      d.phone = new THREE.Mesh(this.phoneGeo, this.phoneMat); const h = d.bones['hand_r'];
      if (h) { h.add(d.phone); d.phone.position.set(0, .09, .03); }
    }
    d.phone.visible = true; void B;
  }
  // ---------- injuries: where a bullet or a blade goes decides what it does ----------
  // returns a short label of what was hit
  injure(d, part, point, dir, kind) {
    const k = d.kit, F = frames(k)[part], sh = k.shapes[part];
    const bp = d.bodyPos(part), iq = d.bodyQuat(part).invert();
    const lp = _a.copy(point).sub(bp).applyQuaternion(iq).sub(_b.set(...sh.c));
    const fw = lp.dot(F.f), side = lp.dot(F.l), up = lp.dot(F.u);
    const ld = _c.copy(dir).applyQuaternion(iq); const fromBack = ld.dot(F.f) > .3;
    const n = PARTS[part].n, O = d.organs, gun = kind === 'bullet';
    let what = 'flesh';
    d.lastHit = { part, mag: 40, point: point.clone(), t: performance.now() };
    if (d.dormant) d.wakeBody();
    if (n === 'head') {
      if (up < -.055) { // the neck
        if (Math.abs(side) < .03 && gun) { what = 'spine'; d.health = 0; d.kill(); }
        else if (Math.random() < (gun ? .55 : .7)) { what = 'artery'; d.addBleeder(part, point, 10, true); }
        else { what = 'neck'; d.addBleeder(part, point, 3, false); }
      } else if (gun) { what = 'brain'; d.health = 0; d.kill(); }
      else { what = 'scalp'; d.addBleeder(part, point, 2.5, false); if (Math.random() < .4) O.ko = rnd(4, 10); }
    } else if (n === 'chest') {
      if (Math.abs(side) < .035 && (gun || fromBack)) { what = 'spine'; O.spine = true; this._paralyse(d); d.addBleeder(part, point, 3, false); }
      else if (side > -.01 && side < .095 && up < .05) { what = 'heart'; O.heart = O.heart || .01; d.addBleeder(part, point, 14, true); }
      else { what = 'lung'; O.lung = Math.min(3, O.lung + 1); d.addBleeder(part, point, 3.5, false); }
    } else if (n === 'belly') {
      if (Math.abs(side) < .035 && (gun || fromBack) && Math.random() < .7) { what = 'spine'; O.spine = true; this._paralyse(d); }
      if (side < -.02 && up > -.02) { what = 'liver'; O.liver = true; d.addBleeder(part, point, 7, false); }
      else { if (what !== 'spine') what = 'gut'; d.addBleeder(part, point, 4, false); }
    } else if (n === 'pelvis') {
      if (Math.random() < .3) { what = 'artery'; d.addBleeder(part, point, 8, true); } else d.addBleeder(part, point, 3, false);
      if (gun && Math.random() < .35) { what = 'bone'; d.breakBone(PIDX.thigh_l + (side < 0 ? 3 : 0), point); }
    } else if (/thigh/.test(n)) {
      if (Math.random() < (gun ? .35 : .25)) { what = 'artery'; d.addBleeder(part, point, 9, true); } else d.addBleeder(part, point, 2.5, false);
      if (gun && Math.random() < .4) { d.breakBone(part, point); if (what === 'flesh') what = 'bone'; }
    } else if (/uarm/.test(n)) {
      if (Math.random() < (gun ? .25 : .2)) { what = 'artery'; d.addBleeder(part, point, 5, true); } else d.addBleeder(part, point, 2, false);
      if (gun && Math.random() < .3) { d.breakBone(part, point); if (what === 'flesh') what = 'bone'; }
    } else if (/farm|shin/.test(n)) {
      d.addBleeder(part, point, 1.8, false); if (gun && Math.random() < .35) { d.breakBone(part, point); what = 'bone'; }
    } else d.addBleeder(part, point, 1.2, false);
    // pain and shock: almost everyone who is shot stops what they were doing
    if (d.state === 'alive' && !d.player) {
      if (/brain|spine|heart/.test(what)) { /* handled */ }
      else if (gun && (/chest|belly|pelvis|thigh/.test(n) || Math.random() < .35)) d.knockDown(rnd(3, 9));
      if (d.brain) { d.brain.fear = 1.4; d.brain.from.copy(point).addScaledVector(dir, -5); if (d.state === 'alive') this._set(d, 'flee', rnd(5, 9)); }
    }
    return what;
  }
  _paralyse(d) {
    d.canStand = false; d.knockDown(60);
    for (const i of LEGS) {
      const c = d.cons[i - 1]; if (!c) continue;
      const l = c.h ? [c.h.GetMotorSettings()] : [c.s.GetSwingMotorSettings(), c.s.GetTwistMotorSettings()];
      for (const ms of l) { ms.mMaxTorqueLimit = .5; ms.mMinTorqueLimit = -.5; }
    }
  }
  // blunt force to the head: knocked out, longer for harder hits
  headBlow(d, mag) {
    if (mag > 60 && d.state !== 'dead') { d.organs.ko = Math.max(d.organs.ko, Math.min(25, (mag - 50) / 8)); }
    if (mag > 170 && Math.random() < .5 && d.state !== 'dead') { d.addBleeder(PIDX.head, d.bodyPos(PIDX.head), 3, false); d.health -= 25; }
  }
  // ---------- contact events: falls, cars, falling concrete ----------
  contacts(events, owner) {
    for (const e of events) {
      for (const [me, other] of [[e.a, e.b], [e.b, e.a]]) {
        const o = owner.get(me); if (!o || !o.dummy) continue;
        const oo = owner.get(other); if (oo && oo.dummy === o.dummy) continue;
        const d = o.dummy; if (d.seated) continue;
        let mag = e.mag; const pt = new V(e.x, e.y, e.z);
        const om = me === e.a ? e.mb : e.ma;
        const isCar = oo && oo.car, heavy = oo && (oo.k === 'dyn' || oo.k === 'frozen' || oo.k === 'junk' || oo.k === 'prop') && (om === 0 || om > 120);
        if (isCar) {
          const c = oo.car; mag = Math.max(mag, e.rel * 9);
          if (e.rel > 4) { d.knockDown(rnd(3, 6)); if (e.rel > 7) Sfx.thud(160); if (e.rel > 9) Sfx.crack(); }
          if (e.rel > 3 && (!c._pedT || c._pedT < this.t - .25)) { c._pedT = this.t; c.crash(pt, _a.set(-e.nx, -e.ny, -e.nz).multiplyScalar(me === e.a ? -1 : 1), e.rel * .6, 75); if (e.rel > 8 && c.glass.ws.visible && pt.y > c.pos.y && Math.random() < .5) c.breakGlass('ws'); }
          if (e.rel > 3) this.alarm(pt, 22, .7, 'crash');
        } else if (heavy && e.rel > 2.5) {
          // concrete and steel falling on a person: crushing, not bouncing
          const m = om === 0 ? 2000 : om; mag = Math.max(mag, e.rel * Math.min(60, m / 25));
          if (m > 300 && e.rel > 3) { d.knockDown(rnd(4, 8)); const n = PARTS[o.part].n; if (/uarm|farm|thigh|shin/.test(n) && Math.random() < .7) d.breakBone(o.part, pt); if (n === 'chest') { d.organs.lung = Math.min(3, d.organs.lung + 1); d.health -= 20; } if (n === 'head') { this.headBlow(d, mag); if (mag > 250 && globalThis.SF_GORE === 2) d.explodeHead(this.fx); else if (mag > 220) { d.health = 0; d.kill(); } } }
          if (e.rel > 3) this.alarm(pt, 14, .5, 'crash');
        }
        const ground = !oo || oo.k === 'ground' || oo.k === 'chunk';
        if (ground && mag < 45) continue;
        const dmg = ground ? Math.max(0, mag - 45) * .18 : Math.max(0, mag - 12) * .35;
        if (o.part === PIDX.head && mag > 30) this.headBlow(d, mag);
        d.impact(o.part, ground ? mag * .6 : mag, dmg * (o.part === PIDX.head ? 1.8 : 1), pt);
        if (mag > 30 && d.dormant) d.wakeBody();
      }
    }
  }
  // a wheel standing on someone
  runOver(car, d, part, N) {
    if (d.seated) return;
    if (d.dormant) d.wakeBody();
    const n = PARTS[part].n; d._roT = d._roT || {};
    if (d._roT[part] && this.t - d._roT[part] < .3) return; d._roT[part] = this.t;
    d.knockDown(6); d.health -= N / 220;
    d.paint.splat(part, d.bodyPos(part), 'bruise', 2);
    if (/uarm|farm|thigh|shin|foot|hand/.test(n) && N > 1500) d.breakBone(part, d.bodyPos(part));
    if (n === 'chest' && N > 1800) { d.organs.lung = Math.min(3, d.organs.lung + 1); d.coughBlood(1.2); d.health -= 25; Sfx.crack(); }
    if (n === 'belly' && N > 1800) { d.organs.liver = true; d.addBleeder(part, d.bodyPos(part), 5, false); }
    if (n === 'pelvis' && N > 2000) { d.canStand = false; d.addBleeder(part, d.bodyPos(part), 4, true); Sfx.crack(); }
    if (n === 'head' && N > 2200) { if (globalThis.SF_GORE === 2 && !d.headGone) d.explodeHead(this.fx, new V(0, .2, 0)); else { d.health = 0; d.kill(); this.fx.blood.pool(d.bodyPos(part).x, d.bodyPos(part).z, .5); } }
    if (d.health <= 0 && d.state !== 'dead') d.kill();
    this.alarm(d.pos, 20, .9, 'crash');
  }
  // ---------- traffic ----------
  drive(D, dt) {
    const { car, d, L } = D, inp = car.input, P = L.pts, n = P.length;
    if (!car.driver || car.driver !== d) return;
    if (d.state !== 'alive' || car.dead) { inp.throttle = 0; inp.brake = car.dead ? 0 : .6; inp.steer = 0; return; }
    // a bad crash: the driver gets out and runs
    if (D.panic > 0) { D.panic -= dt; inp.throttle = 0; inp.brake = 1; if (D.panic <= 0 && car.speed < 1.5) { this.unseat(d, false); d.brain.fear = 1.2; d.brain.from.copy(car.pos); this._set(d, 'flee', 8); } return; }
    // where on the loop: move the index forward while the next point is closer
    for (let k = 0; k < 6; k++) { const a = P[D.i], b = P[(D.i + 1) % n]; if (_a.copy(car.pos).setY(0).distanceToSquared(b) < _a.distanceToSquared(a) + .5) D.i = (D.i + 1) % n; else break; }
    const v = Math.max(0, car.vel.dot(car.fwd));
    // aim at a point ahead on the line
    const look = Math.max(3.2, v * .65); let s = 0, j = D.i;
    while (s < look) { const a = P[j], b = P[(j + 1) % n]; s += a.distanceTo(b); j = (j + 1) % n; }
    // stuck behind something (a body, rubble, a wreck): after a while, crawl around it on the left
    if (D.stuck > 5 && !(D.bypass > 0)) D.bypass = 5;
    const by = D.bypass > 0 ? 2.6 : 0; if (D.bypass > 0) D.bypass -= dt;
    const lx = car.fwd.z * by, lz = -car.fwd.x * by;
    const T = P[j], dx = T.x + lx - car.pos.x, dz = T.z + lz - car.pos.z;
    const ang = Math.atan2(car.fwd.z * dx - car.fwd.x * dz, car.fwd.x * dx + car.fwd.z * dz);
    inp.steer = Math.max(-1, Math.min(1, ang * 2.8));
    // speed: slower through the corners
    let turnA = 0; { let jj = D.i; for (let k = 0; k < 8; k++) { const a = P[jj], b = P[(jj + 1) % n], c2 = P[(jj + 2) % n]; turnA += Math.abs(angleBetween(b.x - a.x, b.z - a.z, c2.x - b.x, c2.z - b.z)); jj = (jj + 1) % n; } }
    let target = turnA > .5 ? 5 : 11.5;
    // traffic lights: find the next point inside a junction box and its light
    let dist = 0; j = D.i; const inBox = q => Math.abs(q.x) > BH && Math.abs(q.z) > BH && Math.abs(q.x) < RO && Math.abs(q.z) < RO;
    if (!inBox(P[D.i])) for (let k = 0; k < 14; k++) {
      const a = P[j], b = P[(j + 1) % n]; dist += a.distanceTo(b); j = (j + 1) % n;
      if (inBox(b)) {
        const kk = this.city.inter.findIndex(it => Math.sign(it.x) === Math.sign(b.x) && Math.sign(it.z) === Math.sign(b.z));
        const axis = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'x' : 'z';
        const ph = this.city.light(kk, axis);
        if (ph === 'r' || (ph === 'y' && dist > 9)) target = Math.min(target, Math.max(0, Math.sqrt(Math.max(0, 2 * 3.2 * (dist - 2.5)))));
        break;
      }
    }
    // anything ahead: other cars, people, rubble, a fallen pole
    const fp = _b.copy(car.pos).addScaledVector(car.fwd, car.T.L / 2 + .2); fp.x += lx * .8; fp.z += lz * .8;
    let clear = Math.max(8, v * 2.2);
    for (const o of this.all) {
      if (o.seated || o === d) continue;
      const rel = _a.copy(o.pos).sub(fp); const ahead = rel.dot(car.fwd), lat = Math.abs(rel.x * car.fwd.z - rel.z * car.fwd.x);
      if (ahead > -.5 && ahead < clear && lat < 1.6) clear = Math.max(0, ahead);
    }
    for (const c of this.cars) {
      if (c === car) continue;
      const rel = _a.copy(c.pos).sub(fp); const ahead = rel.dot(car.fwd), lat = Math.abs(rel.x * car.fwd.z - rel.z * car.fwd.x);
      if (ahead > -1 && ahead < clear + c.T.L / 2 && lat < 2) clear = Math.max(0, ahead - c.T.L / 2);
    }
    const ray = car.phys.rayF([fp.x, car.pos.y + .1, fp.z], [car.fwd.x * clear, 0, car.fwd.z * clear], 3, car.filter);
    if (ray) { const ow = car.phys.owner.get(ray.key); if (!ow || ow.k !== 'ground' || ray.f * clear > 2) clear = ray.f * clear; }
    target = Math.min(target, Math.max(0, (clear - 2.2) * 1.1)); if (by) target = Math.min(target, 3);
    if (D.honkT > 0) D.honkT -= dt;
    if (clear < 4 && v < .5 && !(D.bypass > 0)) { D.stuck += dt; if (D.stuck > 2.5 && D.honkT <= 0 && this.sfx) { D.honkT = 3; this.sfx.beep && this.sfx.beep(.8); } } else D.stuck = 0;
    // pedal: smooth throttle and brake toward the target speed
    const err = target - v;
    if (err > .3) { inp.throttle = Math.min(.75, err * .28 + .1); inp.brake = 0; }
    else if (err < -.4) { inp.throttle = 0; inp.brake = Math.min(1, -err * .3 + (target < .5 ? .3 : 0)); }
    else { inp.throttle = target > .5 ? .12 : 0; inp.brake = target < .5 ? .5 : 0; }
    if (target < .3 && v < .4) { inp.brake = .6; inp.throttle = 0; }
    // wedged (on a kerb, a post, a wreck): pedal down but not moving, so back up a little and try again
    if (D.backT > 0) { D.backT -= dt; inp.throttle = 0; inp.brake = .7; inp.steer = -D.backS; inp.handbrake = 0; car.reverse = true; return; }
    if (inp.throttle > .3 && v < .25) { D.wedge = (D.wedge || 0) + dt; if (D.wedge > 1.5) { D.wedge = 0; D.backT = 1.3; D.backS = Math.sign(inp.steer || 1); return; } } else D.wedge = 0;
    // the reverse trick in car.js triggers when braking at a stop; hold it in drive
    if (car.reverse) { car.reverse = false; }
    inp.handbrake = target < .3 && v < .3 ? 1 : 0;
  }
}
function turn(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
function angleBetween(ax, az, bx, bz) { return Math.atan2(ax * bz - az * bx, ax * bx + az * bz); }
export { frames, SKIN };
void LANE;
