// MEATSPACE 2 powers: a few, each built properly on the real body, physics and gore.
// Names and looks are my own; each one is inspired by a series or game M named.
import * as THREE from 'three';
import { Sfx, MAT } from './gore.js';
const V = THREE.Vector3, Q = THREE.Quaternion;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- extra sounds ----------
Object.assign(Sfx, {
  saw(on) {
    if (!this.ctx) return; const c = this.ctx;
    if (on && !this._saw) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 95;
      const lfo = c.createOscillator(); lfo.frequency.value = 23; const lg = c.createGain(); lg.gain.value = 30; lfo.connect(lg); lg.connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
      const g = c.createGain(); g.gain.value = .16; o.connect(f); f.connect(g); g.connect(this.master); o.start(); lfo.start();
      this._saw = { o, lfo, g, f };
    } else if (!on && this._saw) { const s = this._saw; s.g.gain.setTargetAtTime(0, c.currentTime, .05); s.o.stop(c.currentTime + .3); s.lfo.stop(c.currentTime + .3); this._saw = null; }
  },
  sawLoad(v) { if (this._saw) { this._saw.o.frequency.setTargetAtTime(95 - v * 35, this.ctx.currentTime, .05); this._saw.f.frequency.setTargetAtTime(1800 + v * 1400, this.ctx.currentTime, .05); } },
  fire() { if (!this._ok('fire', 90)) return; this._noise(.25, 900, .4, .14, 'lowpass', 300); if (Math.random() < .5) this._noise(.03, 3000, 2, .2, 'highpass'); },
  whirr(dur = .6) { if (!this._ok('whirr', 200)) return; this._tone(220, 1400, dur, .18, 'sawtooth'); this._noise(dur, 2000, 3, .2, 'bandpass', 6000); },
  thunder() { if (!this._ok('thunder', 150)) return; this._noise(.08, 5000, 1, .9, 'highpass'); this._noise(1.4, 300, .4, .9, 'lowpass', 40); },
  tick() { if (!this._ok('tick', 400)) return; this._tone(2400, 2300, .03, .2, 'square'); },
  // screams: a formant voice, pitch by sex and pain
  scream(sex = 'm', pain = 1, dur = .7) {
    if (!this._ok('scream' + sex, 500) || !this.ctx) return; const c = this.ctx, t = c.currentTime;
    const f0 = (sex === 'f' ? 330 : 190) * rnd(.9, 1.15) * (1 + pain * .25);
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * .85, t); o.frequency.linearRampToValueAtTime(f0 * 1.15, t + dur * .3); o.frequency.exponentialRampToValueAtTime(f0 * .6, t + dur);
    const vib = c.createOscillator(); vib.frequency.value = 6 + Math.random() * 3; const vg = c.createGain(); vg.gain.value = f0 * .04; vib.connect(vg); vg.connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .05); g.gain.setValueAtTime(.22, t + dur * .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const [ff, q, a] of [[sex === 'f' ? 950 : 750, 8, 1], [sex === 'f' ? 1500 : 1200, 9, .7], [2700, 10, .3]]) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const ag = c.createGain(); ag.gain.value = a * 2.2; o.connect(bp); bp.connect(ag); ag.connect(g);
    }
    g.connect(this.master); o.start(t); vib.start(t); o.stop(t + dur + .05); vib.stop(t + dur + .05);
    this._noise(dur * .8, 2500, 1, .05, 'bandpass');
  },
  groan(sex = 'm') {
    if (!this._ok('groan' + sex, 900) || !this.ctx) return; const c = this.ctx, t = c.currentTime, f0 = (sex === 'f' ? 220 : 120) * rnd(.9, 1.1);
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * .8, t + .9);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 5;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .15); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    o.connect(bp); bp.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1);
  },
});

// ---------- particles with their own size, colour and fade ----------
export class Particles {
  constructor(scene, max = 4000, additive = true) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 col; attribute float size; varying vec4 vC; uniform float uScale;
        void main(){ vC=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*uScale/max(.1,-mv.z); }`,
      fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),1.6); if(a<.01) discard; gl_FragColor=vec4(vC.rgb,vC.a*a); }`,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts); this.geo = g;
    this.p = []; // live particle data
  }
  add(p, v, life, s0, s1, c0, c1, opt = {}) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, t: 0, life, s0, s1, c0, c1, g: opt.g ?? 0, drag: opt.drag ?? 1.5, a0: opt.a0 ?? 1, a1: opt.a1 ?? 0 });
  }
  update(dt) {
    const P = this.p; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; q.t += dt; if (q.t >= q.life) continue;
      const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k + q.g * dt; q.vz *= k;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .01) { q.y = .01; q.vy *= -.2; }
      P[w++] = q;
    }
    P.length = w;
    for (let i = 0; i < w; i++) {
      const q = P[i], u = q.t / q.life;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.size[i] = q.s0 + (q.s1 - q.s0) * u;
      const a = q.c0, b = q.c1; this.col[i * 4] = a.r + (b.r - a.r) * u; this.col[i * 4 + 1] = a.g + (b.g - a.g) * u; this.col[i * 4 + 2] = a.b + (b.b - a.b) * u;
      this.col[i * 4 + 3] = q.a0 + (q.a1 - q.a0) * u;
    }
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'col', 'size']) this.geo.attributes[k].needsUpdate = true;
  }
  clear() { this.p.length = 0; this.geo.setDrawRange(0, 0); }
}
const C = h => new THREE.Color(h);
const FIRE = [C(0xfff0b0), C(0xff5a10)], SMOKE = [C(0x222222), C(0x111111)];

// ---------- shared helpers ----------
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const GLOW = glowTex();
function glow(color, s) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); m.scale.setScalar(s); return m; }
function bolt(a, b, color, r = .012, jag = .12, segs = 10) {
  const pts = []; const d = b.clone().sub(a);
  for (let i = 0; i <= segs; i++) { const p = a.clone().addScaledVector(d, i / segs); if (i && i < segs) p.add(new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(jag)); pts.push(p); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), segs * 3, r, 5, false);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
}
const addMat = (color, o = 1) => new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
function dispose(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material && x.material.dispose && x.material !== MAT.blood) x.material.dispose(); }); o.removeFromParent(); }
// rough joint position between a part and its parent
function jointPos(d, j) { return d.bodyPos(j).lerp(d.bodyPos(d.PARTS[j].p), .5); }
function segDist(p, a, b) { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return a.clone().addScaledVector(ab, t).distanceTo(p); }
function nearestPart(d, p) { let best = 0, bd = 1e9; for (let i = 0; i < d.PARTS.length; i++) { if (d.piece[i] && d.headGone && i === d.PIDX.head) continue; const r = d.bodyPos(i).distanceTo(p); if (r < bd) { bd = r; best = i; } } return [best, bd]; }
function cutJoint(ctx, d, j) {
  if (j === d.PIDX.head && d.headGone) return false;
  const ok = d.sever(j, ctx.fx); if (ok) { Sfx.slice(); Sfx.squelch(1); } return ok;
}

// ---------- the power list ----------
// mode: 'target' needs a body under the finger, 'aim' fires where you tap, 'now' fires on pick, 'drag' works while held
export const POWERS = [
  { id: 'monowire', name: 'Monowire', tag: 'Cyber', mode: 'target', info: 'Hot filament whip from your wrist. Slices through limbs in one lash.' },
  { id: 'orb', name: 'Spiral Orb', tag: 'Ninja', mode: 'target', info: 'A screaming ball of spinning energy grinds into them, then blows them away.' },
  { id: 'spear', name: 'Thunder Spear', tag: 'Titan', mode: 'aim', info: 'Fires an explosive spear. It sticks, then detonates a second later.' },
  { id: 'nullblade', name: 'Null Blade', tag: 'Anti-magic', mode: 'target', info: 'A huge black greatsword swing that cuts everything in one plane, people included.' },
  { id: 'combust', name: 'Combustion', tag: 'Fire', mode: 'target', info: 'Sets a person alight from the inside. They burn, char and spread it.' },
  { id: 'grid', name: 'Cleave Grid', tag: 'Cursed', mode: 'target', info: 'Invisible slashes fill the space around them. Then the pieces fall.' },
  { id: 'blackflash', name: 'Black Flash', tag: 'Cursed', mode: 'target', info: 'A punch that lands a split second late with a black spark. Bones go.' },
  { id: 'smash', name: 'Air Smash', tag: 'Hero', mode: 'aim', info: 'One punch of pure air pressure. Flattens everyone in front of you.' },
  { id: 'lance', name: 'Blood Lance', tag: 'Blood', mode: 'target', info: 'Spikes of hardened blood burst out of the ground and impale them.' },
  { id: 'crescent', name: 'Crescent Wave', tag: 'Reaper', mode: 'aim', info: 'A flying crescent of light that cuts through anyone at its height.' },
  { id: 'hand', name: 'Unseen Hand', tag: 'Witch', mode: 'target', info: 'Something invisible grips their chest, lifts them, squeezes, then throws.' },
  { id: 'chainsaw', name: 'Chainsaw', tag: 'Devil', mode: 'drag', info: 'Hold it against a body. Hold longer on a joint to take it off.' },
  { id: 'dash', name: 'Thunder Dash', tag: 'Demon hunter', mode: 'target', info: 'You blink past them in a line of lightning. The head comes off a beat later.' },
  { id: 'barrage', name: 'Fist Barrage', tag: 'Spirit', mode: 'target', info: 'Your spirit throws a storm of punches, then one to send them flying.' },
  { id: 'freeze', name: 'Time Stop', tag: 'Spirit', mode: 'now', info: 'Everything stops for 5 seconds. Hit them all you like. It all lands at once.' },
  { id: 'rise', name: 'Shadow Rise', tag: 'Hunter', mode: 'now', info: 'The dead get back up as your shadows and hunt the living.' },
  { id: 'car', name: 'Ram Car', tag: 'Crime', mode: 'aim', info: 'A car comes out of nowhere at full speed and hits where you tap.' },
  { id: 'molotov', name: 'Molotov', tag: 'Crime', mode: 'aim', info: 'Throw a firebomb. A pool of burning fuel catches anyone near it.' },
  { id: 'decay', name: 'Decay Touch', tag: 'Villain', mode: 'target', info: 'Touch one spot. They crack and crumble to dust from there, part by part.' },
  { id: 'stomp', name: 'Titan Stomp', tag: 'Titan', mode: 'aim', info: 'A giant bare foot drops out of the sky where you tap and flattens what is under it.' },
  { id: 'grav', name: 'Grav Lifter', tag: 'Games', mode: 'drag', info: 'Hold on a body to lift it with a beam, swing it around, let go to throw it.' },
  { id: 'breath', name: 'Fire Breath', tag: 'Ninja', mode: 'aim', info: 'A roaring cone of flame where you tap. Anyone caught in it burns.' },
  { id: 'overclock', name: 'Overclock', tag: 'Cyber', mode: 'now', info: 'The world crawls for 6 seconds. Tap bodies to cut them apart at full speed.' },
  { id: 'shotgun', name: 'Scattergun', tag: 'Shooter', mode: 'aim', info: 'Ten pellets in a cone. Up close it takes limbs and heads clean off.' },
  { id: 'rend', name: 'Rend', tag: 'Cursed', mode: 'target', info: 'One enormous invisible cut straight through the waist. The top half slides off.' },
  { id: 'veil', name: 'Veil Slashes', tag: 'Cursed', mode: 'aim', info: 'Six cuts you cannot see fly out in a line. A beat later, everything in their path falls apart.' },
  { id: 'shrine', name: 'Shrine of Cuts', tag: 'Cursed', mode: 'now', info: 'Your domain: a shrine of bones rises and everyone within 8 m is cut nonstop, then shredded.' },
  { id: 'arrow', name: 'Ember Arrow', tag: 'Cursed', mode: 'aim', info: 'Draw a bow of fire and loose. The hit spot erupts in a pillar of flame.' },
  { id: 'sniper', name: 'Sniper Round', tag: 'Shooter', mode: 'aim', info: 'A heavy round that goes through up to three people. Heads burst, limbs go.' },
  { id: 'grapple', name: 'Twin Grapple', tag: 'Titan', mode: 'target', info: 'Two cables yank them in, twin blades spin through the back of the neck.' },
  { id: 'whip', name: 'Blood Whip', tag: 'Blood', mode: 'target', info: 'Three lashes that open them up, then the blood pours out of them into your hand.' },
  { id: 'skybolt', name: 'Sky Bolt', tag: 'Storm', mode: 'aim', info: 'Lightning out of a clear sky. Chars the one it hits and jumps to three more.' },
  { id: 'frost', name: 'Frost Lock', tag: 'Ice', mode: 'target', info: 'Ice swallows them whole and freezes them where they stand. Then they shatter.' },
  { id: 'slam', name: 'Ground Slam', tag: 'Hero', mode: 'aim', info: 'Drive a fist into the floor. The crater breaks legs and throws everyone near it.' },
];

export class PowerSystem {
  constructor(ctx) {
    this.ctx = ctx; this.fx = []; this.burning = new Set(); this.fires = []; this.frozen = 0; this.overclock = 0;
    this.add = new Particles(ctx.scene, 5000, true);
    this.dark = new Particles(ctx.scene, 2500, false);
  }
  get dummies() { return this.ctx.dummies(); }
  run(e) { this.fx.push(e); return e; }
  // per frame, in sim time
  update(dt, real = dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) { const e = this.fx[i]; if (e.update(e.real ? real : dt) === false) { if (e.end) e.end(); this.fx.splice(i, 1); } }
    this._burn(dt);
    this.add.update(dt); this.dark.update(dt);
  }
  // per physics step
  phys(dt) { for (const e of this.fx) if (e.phys) e.phys(dt); }
  clear() { this.overclock = 0; this.frozen = 0; if (this.grav) this.gravEnd(); (this.piles || []).forEach(dispose); this.piles = []; for (const e of this.fx) if (e.end) e.end(); this.fx.length = 0; this.burning.clear(); for (const f of this.fires) dispose(f.mesh); this.fires.length = 0; this.add.clear(); this.dark.clear(); Sfx.saw(false); }
  use(id, h, ray, ground) { const f = this['p_' + id]; if (f) f.call(this, h, ray, ground); }

  // ---------- fire, shared by Combustion and Molotov ----------
  ignite(d, strength = 1) {
    if (d.burn) { d.burn.t = Math.max(d.burn.t, 6 * strength); return; }
    d.burn = { t: 7 * strength, k: 0, age: 0 }; this.burning.add(d);
    if (d.state === 'alive') { Sfx.scream(d.kit.sex, 1.4, 1.1); d.scare(d.bodyPos(0).add(new V(rnd(-1, 1), 0, rnd(-1, 1)))); }
  }
  _burn(dt) {
    const ctx = this.ctx;
    for (const d of this.burning) {
      const b = d.burn; if (!b) { this.burning.delete(d); continue; }
      b.t -= dt; b.age += dt; b.k += dt;
      const alive = d.state !== 'dead';
      // flames rise from random parts
      for (let n = 0; n < (b.t > 0 ? 9 : 1); n++) {
        const i = Math.random() * d.PARTS.length | 0; if (i === d.PIDX.head && d.headGone) continue;
        const p = d.bodyPos(i).add(new V(rnd(-.08, .08), rnd(-.05, .08), rnd(-.08, .08)));
        if (b.t > 0) this.add.add(p, new V(rnd(-.2, .2), rnd(.8, 1.8), rnd(-.2, .2)), rnd(.35, .75), rnd(.16, .3), .04, FIRE[0], FIRE[1], { drag: 2, a0: .8 });
        if (Math.random() < .4) this.dark.add(p.add(new V(0, .1, 0)), new V(rnd(-.1, .1), rnd(.6, 1.1), rnd(-.1, .1)), rnd(1.2, 2.2), .06, .35, SMOKE[0], SMOKE[1], { drag: .8, a0: .35 });
      }
      if (b.t > 0) {
        Sfx.fire();
        if (b.k > .12) { b.k = 0; const i = Math.random() * d.PARTS.length | 0; d.paint.splat(i, d.bodyPos(i).add(new V(rnd(-.06, .06), rnd(-.06, .06), rnd(-.06, .06))), b.age > 2.5 ? 'char' : 'burn', rnd(1.2, 2.2)); }
        if (alive) {
          d.health -= dt * 7; d.stun = Math.max(d.stun, .2);
          if (d.state === 'alive' && b.age > 2.2 && Math.random() < dt * .8) d.knockDown(4);
          if (d.state === 'down' && d.curName !== 'Swim_Idle_Loop' && d.health > 10) { d.play('Swim_Idle_Loop', .3, true, 2.2); d.setMuscle(.5); }
          if (Math.random() < dt * 1.2) Sfx.scream(d.kit.sex, 1.6, .9);
          if (d.health <= 0) d.kill();
        }
        // spread to anyone touching
        for (const o of this.dummies) if (o !== d && !o.burn) { for (const i of [0, 2, 3]) if (o.bodyPos(i).distanceTo(d.bodyPos(i)) < .55) { this.ignite(o, .8); break; } }
      } else if (b.t < -6) { d.burn = null; this.burning.delete(d); if (d.state !== 'dead' && d.curName === 'Swim_Idle_Loop') { d.play('Death01', .3, false); d.setMuscle(.12); } }
    }
    // fuel pools
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t -= dt;
      for (let n = 0; n < 6; n++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * f.r; this.add.add(new V(f.x + Math.cos(a) * r, .03, f.z + Math.sin(a) * r), new V(0, rnd(.8, 2), 0), rnd(.3, .8), rnd(.2, .38), .04, FIRE[0], FIRE[1], { drag: 2, a0: .8 }); }
      if (Math.random() < .3) this.dark.add(new V(f.x + rnd(-f.r, f.r) * .6, .5, f.z + rnd(-f.r, f.r) * .6), new V(0, 1, 0), 2.5, .1, .6, SMOKE[0], SMOKE[1], { drag: .5, a0: .3 });
      Sfx.fire();
      for (const d of this.dummies) for (const j of [d.PIDX.foot_l, d.PIDX.foot_r, 0, 2]) { const p = d.bodyPos(j); if (p.y < .5 && Math.hypot(p.x - f.x, p.z - f.z) < f.r) { this.ignite(d, .9); break; } }
      f.mesh.material.opacity = Math.min(.8, f.t / 2) * (.75 + Math.random() * .25);
      if (f.t <= 0) { dispose(f.mesh); this.fires.splice(i, 1); }
    }
  }

  // ---------- powers ----------
  p_monowire(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, cam = ctx.camera;
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const from = cam.position.clone().addScaledVector(right, .35).addScaledVector(up, -.3).addScaledVector(ray.direction, .5);
    const tilt = rnd(-.5, .5), sweep = right.clone().addScaledVector(up, tilt).normalize();
    const a = h.point.clone().addScaledVector(sweep, -.7), b = h.point.clone().addScaledVector(sweep, .7);
    const wire = new THREE.Group(); ctx.scene.add(wire); Sfx.whoosh(1.2);
    let t = 0, done = false;
    this.run({
      update: dt => {
        t += dt; wire.children.forEach(dispose);
        const u = Math.min(1, t / .14), tip = a.clone().lerp(b, Math.min(1, t / .22));
        const mid = from.clone().lerp(tip, .5).add(up.clone().multiplyScalar(.25 * (1 - u)));
        const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, tip), 24, .006, 4, false);
        wire.add(new THREE.Mesh(g, addMat(0xff7a30, 1 - Math.max(0, t - .25) * 4)));
        wire.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, tip), 24, .02, 4, false), addMat(0xff3300, .25 * (1 - Math.max(0, t - .25) * 4))));
        this.add.add(tip, new V(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)), .3, .04, .01, C(0xffd0a0), C(0xff3300));
        if (!done && t > .12) {
          done = true; let cuts = 0;
          for (const o of this.dummies) {
            const js = []; for (let j = 1; j < o.PARTS.length; j++) if (!o.piece[j]) { const r = segDist(jointPos(o, j), a, b); if (r < .2) js.push([r, j]); }
            js.sort((x, y) => x[0] - y[0]);
            for (const [, j] of js.slice(0, 3)) if (cutJoint(ctx, o, j)) cuts++;
          }
          if (!cuts) { const part = h.object.userData.part; d.wound(part, h.point, 'gash', 1.6, 5); ctx.fx.blood.spray(h.point, sweep, 40, 2.5, .3); Sfx.slice(); d.hit(part, sweep.clone().multiplyScalar(30), h.point, 35); }
          else if (d.state === 'alive') Sfx.scream(d.kit.sex, 1.5);
        }
        return t < .5;
      }, end: () => dispose(wire),
    });
  }
  p_orb(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, part = h.object.userData.part, dir = ray.direction.clone(); dir.y = Math.max(dir.y, .05); dir.normalize();
    const g = new THREE.Group(); ctx.scene.add(g);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(0xe8f4ff, .95)); g.add(core);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(0x3aa0ff, .35)); shell.scale.setScalar(1.6); g.add(shell);
    const rings = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.9, .08, 6, 40), addMat(0x8fd0ff, .6)); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); g.add(r); return r; });
    g.add(glow(0x3aa0ff, 9));
    let t = 0, burst = false; Sfx.whirr(1.1);
    const local = h.point.clone().sub(d.bodyPos(part)).applyQuaternion(d.bodyQuat(part).invert());
    this.run({
      update: dt => {
        t += dt;
        const at = local.clone().applyQuaternion(d.bodyQuat(part)).add(d.bodyPos(part)).addScaledVector(dir, -.04);
        g.position.copy(at); const s = Math.min(1, t / .3) * .11 * (1 + Math.sin(t * 60) * .05); g.scale.setScalar(s);
        rings.forEach((r, i) => { r.rotation.x += dt * (14 + i * 5); r.rotation.y += dt * (9 - i * 3); });
        for (let n = 0; n < 6; n++) { const a = rnd(0, 6.28), r = new V(Math.cos(a), rnd(-1, 1), Math.sin(a)).normalize(); this.add.add(at.clone().addScaledVector(r, .25), r.multiplyScalar(-1.2), .2, .03, .01, C(0xffffff), C(0x2a80ff)); }
        if (t > .3 && t < 1) { // grinding into the flesh
          d.hit(part, dir.clone().multiplyScalar(5), at, 1.2 * dt * 60); Sfx.squelch(.4);
          if (Math.random() < .5) { const tan = new V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize(); ctx.fx.blood.spray(at, tan, 4, 3.5, .5, .9); d.paint.splat(part, at.clone().addScaledVector(tan, .04), 'gash', 1.2); }
        }
        if (!burst && t > 1) {
          burst = true; Sfx.boom(.8); ctx.shake(.12); ctx.flash(at, .45);
          if (part === d.PIDX.head && !d.headGone) d.explodeHead(ctx.fx, dir);
          else {
            d.wound(part, at, 'hole', 2.4, 8); if (part === d.PIDX.belly || part === d.PIDX.pelvis) cutJoint(ctx, d, d.PIDX.belly);
            d.hit(part, dir.clone().multiplyScalar(260), at, 70);
            for (let i = 0; i < d.PARTS.length; i++) if (i !== part && d.bodyPos(i).distanceTo(at) < .5) d.hit(i, dir.clone().multiplyScalar(60), at, 0);
          }
          ctx.fx.blood.spray(at, dir, 120, 5, .5, 1.2);
          for (let n = 0; n < 40; n++) this.add.add(at, new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 7)), .4, .08, .01, C(0xffffff), C(0x2a80ff), { drag: 4 });
        }
        if (burst) { g.scale.multiplyScalar(1 + dt * 12); core.material.opacity *= .8; shell.material.opacity *= .8; }
        return t < 1.25;
      }, end: () => dispose(g),
    });
  }
  p_spear(h, ray, ground) {
    const ctx = this.ctx, dir = ray.direction.clone();
    const sp = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .7, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: .8, roughness: .35 }));
    const head = new THREE.Mesh(new THREE.ConeGeometry(.03, .16, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: .9, roughness: .2 })); head.position.z = .42;
    const charge = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .14, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a1010, emissive: 0x400000 })); charge.position.z = .2;
    sp.add(shaft, head, charge); sp.traverse(m => m.castShadow = true); ctx.scene.add(sp);
    const p = ctx.camera.position.clone().addScaledVector(dir, .8).add(new V(0, -.15, 0));
    sp.position.copy(p); sp.lookAt(p.clone().add(dir));
    let t = 0, stuck = null, boomT = -1; Sfx.whoosh(1.4);
    const vel = dir.clone().multiplyScalar(42);
    this.run({
      update: dt => {
        t += dt;
        if (!stuck) {
          const step = vel.clone().multiplyScalar(dt); vel.y -= 2 * dt;
          const hit = ctx.cast(sp.position, step.clone().normalize(), step.length() + .45);
          if (hit) {
            const d = hit.object.userData.dummy, part = hit.object.userData.part;
            stuck = { d, part, local: hit.point.clone().sub(d.bodyPos(part)).applyQuaternion(d.bodyQuat(part).invert()), q: d.bodyQuat(part).invert().multiply(sp.quaternion) };
            d.wound(part, hit.point, 'hole', 1.1, 4); d.hit(part, vel.clone().multiplyScalar(1.2), hit.point, 25); Sfx.squelch(1); ctx.fx.blood.spray(hit.point, vel.clone().normalize().negate(), 20, 2, .4);
            boomT = .9;
          } else if (sp.position.y + step.y < .02 || t > 2) { stuck = { ground: true }; boomT = .6; sp.position.y = Math.max(.05, sp.position.y); }
          else sp.position.add(step);
          for (let n = 0; n < 2; n++) this.dark.add(sp.position, new V(rnd(-.1, .1), rnd(0, .2), rnd(-.1, .1)), .6, .03, .12, C(0x888888), C(0x444444), { a0: .4 });
        } else if (!stuck.ground) {
          const { d, part } = stuck; const tip = stuck.local.clone().applyQuaternion(d.bodyQuat(part)).add(d.bodyPos(part));
          sp.quaternion.copy(d.bodyQuat(part)).multiply(stuck.q); sp.position.copy(tip).addScaledVector(new V(0, 0, 1).applyQuaternion(sp.quaternion), -.35);
        }
        if (boomT > 0) {
          boomT -= dt; charge.material.emissive.setHex(Math.sin(t * 40) > 0 ? 0xff2200 : 0x300000); if (Math.random() < .3) Sfx.tick();
          if (boomT <= 0) { this.explode(sp.position.clone(), 1); return false; }
        }
        return true;
      }, end: () => dispose(sp),
    });
  }
  // a real blast: severs what is close, throws what is near, burns the skin
  explode(at, power = 1) {
    const ctx = this.ctx; Sfx.boom(1.2 * power); ctx.shake(.3 * power); ctx.flash(at, .9 * power);
    const gl = glow(0xffa040, 5 * power); gl.position.copy(at); ctx.scene.add(gl); let gt = 0;
    this.run({ update: dt => { gt += dt; gl.material.opacity = 1 - gt / .35; gl.scale.setScalar((5 + gt * 12) * power); return gt < .35; }, end: () => dispose(gl) });
    for (let n = 0; n < 90 * power; n++) this.add.add(at, new V(rnd(-1, 1), rnd(-.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1, 9)), rnd(.25, .6), rnd(.15, .3), .05, FIRE[0], FIRE[1], { drag: 4, g: 1 });
    for (let n = 0; n < 40 * power; n++) this.dark.add(at, new V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(.5, 3)), rnd(1.5, 3.5), .2, 1.1, SMOKE[0], SMOKE[1], { drag: 1.5, a0: .5, g: .4 });
    for (const d of this.dummies) {
      const close = [];
      for (let j = 1; j < d.PARTS.length; j++) if (!d.piece[j]) { const r = jointPos(d, j).distanceTo(at); if (r < .45 * power) close.push([r, j]); }
      close.sort((a, b) => a[0] - b[0]);
      for (const [, j] of close.slice(0, 4)) { if (j === d.PIDX.head) { if (!d.headGone) d.explodeHead(ctx.fx, d.bodyPos(3).sub(at).normalize()); } else cutJoint(ctx, d, j); }
      for (let i = 0; i < d.PARTS.length; i++) {
        const p = d.bodyPos(i), v = p.clone().sub(at), r = Math.max(.25, v.length()); if (r > 4 * power) continue;
        v.normalize(); v.y += .4;
        d.hit(i, v.multiplyScalar(Math.min(240, 90 * power / (r * r)) * d.PARTS[i].m / 6), p, r < 1.2 ? 40 * power / r : 0);
        if (r < 1.4 * power) d.paint.splat(i, p, r < .8 ? 'char' : 'burn', 2);
      }
      if (d.bodyPos(0).distanceTo(at) < 1.6 * power) this.ignite(d, .6);
    }
    ctx.pushProps(at, 30 * power, 4 * power);
  }
  p_nullblade(h, ray) {
    const ctx = this.ctx, cam = ctx.camera, d0 = h.object.userData.dummy;
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), fwd = ray.direction.clone();
    const ang = rnd(-.6, .6); // diagonal stroke
    const cutDir = right.clone().applyAxisAngle(fwd, ang); // the blade travels along this
    const n = cutDir.clone().cross(fwd).normalize(); // plane normal
    const center = h.point.clone();
    // the blade: a dark crescent sweeping through
    const arc = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 48, 1, -.9, 1.8), addMat(0x0a0a0a, .9)); arc.material.blending = THREE.NormalBlending;
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.33, 1.38, 48, 1, -.9, 1.8), addMat(0x4dff8a, .9));
    const g = new THREE.Group(); g.add(arc, edge); ctx.scene.add(g);
    const basis = new THREE.Matrix4().makeBasis(cutDir, n.clone().cross(cutDir).normalize(), n); g.quaternion.setFromRotationMatrix(basis);
    let t = 0, cut = false; Sfx.whoosh(1.5);
    this.run({
      update: dt => {
        t += dt; const u = Math.min(1, t / .18);
        g.position.copy(center).addScaledVector(cutDir, (u - .5) * 2.4).addScaledVector(new V().crossVectors(n, cutDir), -1.2);
        g.rotation.z += 0; arc.material.opacity = edge.material.opacity = .9 * (1 - Math.max(0, t - .2) * 4);
        for (let k = 0; k < 8; k++) { const p = g.position.clone().addScaledVector(new V().crossVectors(n, cutDir), 1.2 + rnd(-.15, .15)).addScaledVector(cutDir, rnd(-.6, .6)); this.dark.add(p, new V(rnd(-.3, .3), rnd(0, .5), rnd(-.3, .3)), .5, .05, .15, C(0x050505), C(0x103010), { a0: .7 }); }
        if (!cut && t > .09) {
          cut = true; Sfx.slice(); Sfx.boom(.4); ctx.shake(.08);
          for (const d of this.dummies) {
            let any = false;
            for (let j = 1; j < d.PARTS.length; j++) { if (d.piece[j]) continue; const p = jointPos(d, j); if (p.distanceTo(center) > 1.3) continue; if (Math.abs(p.clone().sub(center).dot(n)) < .13) { if (j === d.PIDX.head && d.headGone) continue; if (d.sever(j, ctx.fx)) any = true; } }
            if (any) { Sfx.squelch(1.2); for (let i = 0; i < d.PARTS.length; i++) d.hit(i, cutDir.clone().multiplyScalar(6 * d.PARTS[i].m / 5), d.bodyPos(i), 0); if (d.state === 'alive') d.health -= 60; }
          }
          if (d0.state !== 'dead') { const part = h.object.userData.part; d0.wound(part, h.point, 'gash', 2, 6); d0.hit(part, cutDir.clone().multiplyScalar(60), h.point, 45); }
          ctx.fx.blood.spray(center, n, 50, 3, .6); ctx.fx.blood.spray(center, n.clone().negate(), 50, 3, .6);
        }
        return t < .45;
      }, end: () => dispose(g),
    });
  }
  p_combust(h) {
    const d = h.object.userData.dummy, ctx = this.ctx; ctx.flash(d.bodyPos(2), .4); Sfx.boom(.35);
    for (let n = 0; n < 50; n++) this.add.add(d.bodyPos(Math.random() * 16 | 0), new V(rnd(-1, 1), rnd(0, 2), rnd(-1, 1)), .5, .15, .02, FIRE[0], FIRE[1]);
    this.ignite(d, 1.3); d.hit(2, new V(0, 25, 0), d.bodyPos(2), 10);
  }
  p_grid(h) {
    const ctx = this.ctx, d = h.object.userData.dummy; let t = 0, k = 0, final = false; const lines = new THREE.Group(); ctx.scene.add(lines);
    d.hit(2, new V(0, 0, 0), d.bodyPos(2), 0); if (d.state === 'alive') d.stun = 3;
    this.run({
      update: dt => {
        t += dt; k += dt;
        lines.children.forEach(m => { m.material.opacity -= dt * 5; }); lines.children.filter(m => m.material.opacity <= 0).forEach(dispose);
        if (!final && k > .07) {
          k = 0; const i = Math.random() * d.PARTS.length | 0; if (d.piece[i] && Math.random() < .5) return true;
          const p = d.bodyPos(i).add(new V(rnd(-.06, .06), rnd(-.06, .06), rnd(-.06, .06)));
          const ax = new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
          const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .006), addMat(0xffffff, 1)); m.position.copy(p); m.quaternion.setFromUnitVectors(new V(1, 0, 0), ax); m.rotateX(rnd(0, 3)); lines.add(m);
          d.wound(i, p, Math.random() < .6 ? 'gash' : 'cut', rnd(1, 1.6), 3); ctx.fx.blood.spray(p, ax.clone().cross(new V(0, 1, 0)).normalize(), 10, 2, .4); Sfx.slice();
          if (d.state === 'alive') { d.health -= 4; if (Math.random() < .3) Sfx.scream(d.kit.sex, 1.5, .5); }
        }
        if (!final && t > 1.1) {
          final = true; Sfx.squelch(1.5);
          const order = [d.PIDX.hand_l, d.PIDX.hand_r, d.PIDX.farm_l, d.PIDX.farm_r, d.PIDX.shin_l, d.PIDX.shin_r, d.PIDX.uarm_l, d.PIDX.thigh_r, d.PIDX.head, d.PIDX.belly].sort(() => Math.random() - .5);
          let n = 0; for (const j of order) { if (n >= 5) break; if (cutJoint(ctx, d, j)) n++; }
          if (d.state !== 'dead') d.kill();
          for (let i = 0; i < d.PARTS.length; i++) d.hit(i, new V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(8 * d.PARTS[i].m / 5), d.bodyPos(i), 0);
        }
        return t < 1.5;
      }, end: () => dispose(lines),
    });
  }
  p_blackflash(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, part = h.object.userData.part, at = h.point.clone(), dir = ray.direction.clone(); dir.y = Math.max(.15, dir.y); dir.normalize();
    ctx.hitStop(.16, 'invert(1) contrast(1.6)'); Sfx.punch();
    const bolts = new THREE.Group(); ctx.scene.add(bolts); let t = 0, landed = false;
    this.run({
      real: true,
      update: dt => {
        t += dt; bolts.children.forEach(dispose);
        if (t < .5) for (let k = 0; k < 5; k++) { const e = at.clone().add(new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(.25, .7))); bolts.add(bolt(at, e, k % 2 ? 0x101010 : 0xff1030, .01, .1, 6)); }
        if (!landed && t > .16) {
          landed = true; Sfx.thunder(); ctx.shake(.2); ctx.flash(at, .3);
          d.paint.splat(part, at, 'bruise', 3); d.hit(part, dir.clone().multiplyScalar(320), at, 60);
          for (let i = 0; i < d.PARTS.length; i++) if (i !== part && d.bodyPos(i).distanceTo(at) < .45) d.hit(i, dir.clone().multiplyScalar(80), at, 0);
          if (/uarm|farm|thigh|shin/.test(d.PARTS[part].n)) d.breakBone(part, at);
          if (part === d.PIDX.chest || part === d.PIDX.belly) { d.breakBone(d.PIDX.uarm_l, at); ctx.fx.blood.spray(d.bodyPos(3), dir.clone().setY(.4), 30, 3, .3); }
          if (part === d.PIDX.head && Math.random() < .5 && !d.headGone) d.explodeHead(ctx.fx, dir);
        }
        return t < .55;
      }, end: () => dispose(bolts),
    });
  }
  p_smash(h, ray) {
    const ctx = this.ctx, dir = ray.direction.clone(); dir.y = Math.max(-.05, Math.min(.25, dir.y)); dir.normalize();
    const origin = ctx.camera.position.clone().addScaledVector(dir, .5); origin.y = Math.min(origin.y, 1.4);
    Sfx.boom(1.3); Sfx.whoosh(2); ctx.shake(.35);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .04, 8, 48), addMat(0xffffff, .22)); ring.position.copy(origin).addScaledVector(dir, 1.6); ring.lookAt(origin.clone().add(dir)); ctx.scene.add(ring);
    let t = 0;
    for (let n = 0; n < 160; n++) { const s = new V(rnd(-1, 1), rnd(-.4, .6), rnd(-1, 1)).multiplyScalar(.35).add(dir).normalize(); this.dark.add(origin.clone().setY(rnd(.05, 1.5)), s.multiplyScalar(rnd(6, 16)), rnd(.6, 1.2), .1, .7, C(0xaaa59a), C(0x77736a), { drag: 2.2, a0: .3 }); }
    for (const d of this.dummies) for (let i = 0; i < d.PARTS.length; i++) {
      const p = d.bodyPos(i), v = p.clone().sub(origin), r = v.length(); if (r > 11) continue;
      const ang = v.clone().normalize().dot(dir); if (ang < .82) continue;
      const k = (1 - r / 12) * ((ang - .82) / .18 + .4);
      d.hit(i, dir.clone().setY(dir.y + .25).multiplyScalar(110 * k * d.PARTS[i].m / 6), p, i === 2 ? 35 * k : 0);
      if (i === 2 && k > .9 && Math.random() < .5) d.breakBone(d.PIDX.uarm_r, p);
    }
    ctx.pushProps(origin, 60, 11, dir);
    this.run({ update: dt => { t += dt; ring.position.addScaledVector(dir, dt * 18); ring.scale.setScalar(1 + t * 6); ring.material.opacity = .22 * (1 - t / .6); return t < .6; }, end: () => dispose(ring) });
  }
  p_lance(h) {
    const ctx = this.ctx, d = h.object.userData.dummy, base = d.bodyPos(0).setY(0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x6a0008, roughness: .15, metalness: .2, emissive: 0x200000 });
    const spikes = []; Sfx.crack(); Sfx.squelch(1.5); ctx.shake(.1);
    for (let k = 0; k < 7; k++) {
      const len = k < 3 ? rnd(1.3, 1.7) : rnd(.6, 1.2), m = new THREE.Mesh(new THREE.ConeGeometry(k < 3 ? .045 : .07, len, 7).translate(0, len / 2, 0), mat);
      const off = k < 3 ? new V(rnd(-.08, .08), 0, rnd(-.08, .08)) : new V(rnd(-.6, .6), 0, rnd(-.6, .6));
      m.position.copy(base).add(off); m.rotation.set(rnd(-.25, .25), rnd(0, 6), rnd(-.25, .25)); m.scale.y = .01; m.castShadow = true; ctx.scene.add(m); spikes.push(m);
    }
    // impale: pin pelvis and chest high on the spikes
    const pins = [];
    let t = 0, struck = false;
    this.run({
      update: dt => {
        t += dt; const u = Math.min(1, t / .12); spikes.forEach(m => m.scale.y = u);
        if (!struck && t > .06) {
          struck = true;
          for (const [i, y] of [[0, 1.05], [2, 1.45]]) { const p = d.bodyPos(i); d.wound(i, p, 'hole', 1.6, 7); ctx.fx.blood.spray(p, new V(0, 1, 0), 40, 3.5, .35, 1.2); d.hit(i, new V(0, 90, 0), p, 40); pins.push(ctx.attach(d, i, p.clone().setY(y), true)); }
          for (const j of [d.PIDX.thigh_l, d.PIDX.shin_r]) d.wound(j, d.bodyPos(j), 'hole', 1.2, 4);
          if (d.state === 'alive') { Sfx.scream(d.kit.sex, 2, 1.2); d.knockDown(5); }
        }
        if (t > 4 && pins.length) { pins.forEach(p => p.release()); pins.length = 0; Sfx.squelch(1); spikes.forEach(m => { ctx.fx.blood.spray(m.position.clone().setY(.3), new V(0, 1, 0), 12, 1.5, .8); m.visible = false; }); ctx.fx.blood.pool(base.x, base.z, .5); }
        return t < 4.1;
      }, end: () => { pins.forEach(p => p.release()); spikes.forEach(dispose); },
    });
  }
  p_crescent(h, ray) {
    const ctx = this.ctx, dir = ray.direction.clone(); const y = Math.min(1.6, Math.max(.35, h ? h.point.y : 1.1)); dir.y = 0; dir.normalize();
    const side = new V(-dir.z, 0, dir.x);
    const g = new THREE.Group();
    const arc = new THREE.Mesh(new THREE.RingGeometry(.75, .9, 40, 1, -1.1, 2.2), addMat(0xbfe6ff, .85)); arc.rotation.x = -Math.PI / 2;
    const core = new THREE.Mesh(new THREE.RingGeometry(.84, .88, 40, 1, -1.1, 2.2), addMat(0xffffff, 1)); core.rotation.x = -Math.PI / 2;
    g.add(arc, core, glow(0x6ac0ff, 2.5)); ctx.scene.add(g);
    const start = ctx.camera.position.clone().addScaledVector(dir, .4); start.y = y; g.position.copy(start); g.lookAt(start.clone().add(dir)); g.rotateY(-Math.PI / 2);
    let t = 0; const prev = start.clone(); Sfx.whoosh(1.8); const done = new Set();
    this.run({
      update: dt => {
        t += dt; const now = start.clone().addScaledVector(dir, t * 20);
        g.position.copy(now);
        for (const d of this.dummies) for (let j = 1; j < d.PARTS.length; j++) {
          if (d.piece[j] || done.has(d.id + ':' + j)) continue; const p = jointPos(d, j);
          if (Math.abs(p.y - y) > .16) continue;
          const along = p.clone().sub(prev).dot(dir), step = now.distanceTo(prev);
          if (along < -.1 || along > step + .1) continue;
          if (Math.abs(p.clone().sub(prev).dot(side)) > .9) continue;
          done.add(d.id + ':' + j);
          if (j === d.PIDX.head && d.headGone) continue;
          if (d.sever(j, ctx.fx)) { Sfx.slice(); d.hit(j, dir.clone().multiplyScalar(10), p, 0); if (d.state === 'alive') d.health -= 40; }
        }
        for (let n = 0; n < 4; n++) this.add.add(now.clone().addScaledVector(side, rnd(-.8, .8)), dir.clone().multiplyScalar(-2).add(new V(0, rnd(0, .5), 0)), .35, .05, .01, C(0xffffff), C(0x3a90ff));
        prev.copy(now); return t < 1;
      }, end: () => dispose(g),
    });
  }
  p_hand(h) {
    const ctx = this.ctx, d = h.object.userData.dummy; let t = 0, pin = null, crushed = false, thrown = false;
    const start = d.bodyPos(2); const up = start.clone().setY(Math.max(2.1, start.y + 1));
    Sfx.groan('m'); if (d.state === 'alive') Sfx.scream(d.kit.sex, 1, .6);
    this.run({
      update: dt => {
        t += dt; const c = d.bodyPos(2);
        for (let n = 0; n < 6; n++) { const a = rnd(0, 6.28), r = rnd(.15, .3); this.dark.add(c.clone().add(new V(Math.cos(a) * r, rnd(-.2, .2), Math.sin(a) * r)), new V(-Math.sin(a), rnd(-.1, .3), Math.cos(a)).multiplyScalar(.8), .7, .05, .14, C(0x140820), C(0x050008), { a0: .55 }); }
        if (!pin) { pin = ctx.attach(d, 2, c.clone(), false); if (d.state === 'alive') d.knockDown(6); }
        if (t < 1) pin.to(start.clone().lerp(up, t * t * (3 - 2 * t)));
        else if (t < 2.2) {
          pin.to(up.clone().add(new V(Math.sin(t * 50) * .01, 0, 0)));
          if (Math.random() < dt * 6) { Sfx.crack(); d.paint.splat(2, c.clone().add(new V(rnd(-.1, .1), rnd(-.1, .1), rnd(-.1, .1))), 'bruise', 1.5); if (d.state !== 'dead') d.health -= 6; }
          if (d.state === 'down' && Math.random() < dt * 2) Sfx.scream(d.kit.sex, 2, .5);
          if (!crushed && t > 1.9) { crushed = true; Sfx.squelch(2); d.wound(2, c, 'blood', 2, 6); ctx.fx.blood.spray(d.bodyPos(3), new V(0, -.2, 0).add(new V(0, 0, 1).applyQuaternion(d.bodyQuat(3))), 50, 2.5, .3, 1.1); ctx.fx.blood.spray(c, new V(0, 1, 0), 60, 3, .9); d.breakBone(d.PIDX.uarm_l, c); d.breakBone(d.PIDX.uarm_r, c); if (d.state !== 'dead') { d.health = 0; d.kill(); } }
        } else if (!thrown) {
          thrown = true; pin.release(); pin = null; const away = c.clone().sub(ctx.camera.position).setY(0).normalize(); away.y = .35;
          for (let i = 0; i < d.PARTS.length; i++) ctx.world.setVel(d.ids[i], away.clone().multiplyScalar(13));
          Sfx.whoosh(1.5);
        }
        return t < 2.4;
      }, end: () => { if (pin) pin.release(); },
    });
  }
  // held powers, driven by main while the finger is down
  dragStart(id, h, ray) { if (id === 'grav') return this.gravStart(h, ray); return this.sawStart(); }
  dragMove(id, h, ray, dt) { if (id === 'grav') return this.gravMove(h, ray, dt); return this.sawMove(h, ray, dt); }
  dragEnd(id) { if (id === 'grav') return this.gravEnd(); return this.sawEnd(); }
  // chainsaw
  sawStart() { Sfx.saw(true); this.saw = { mesh: this._sawMesh(), dwell: 0, last: null }; this.ctx.scene.add(this.saw.mesh); this.saw.mesh.visible = false; }
  sawMove(h, ray, dt) {
    const s = this.saw; if (!s) return; const ctx = this.ctx;
    if (!h) { s.mesh.visible = false; s.dwell = 0; Sfx.sawLoad(0); return; }
    const d = h.object.userData.dummy, part = h.object.userData.part;
    s.mesh.visible = true; s.mesh.position.copy(h.point).addScaledVector(ray.direction, -.05).add(new V(rnd(-.01, .01), rnd(-.01, .01), 0));
    s.mesh.lookAt(h.point.clone().add(ray.direction)); s.mesh.rotateX(-.4);
    Sfx.sawLoad(1);
    ctx.fx.blood.spray(h.point, ray.direction.clone().negate().add(new V(rnd(-.5, .5), rnd(0, .8), rnd(-.5, .5))), 3, 3.5, .5, 1);
    if (Math.random() < .4) d.paint.splat(part, h.point, 'gash', 1.3);
    d.hit(part, new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(6).addScaledVector(ray.direction, 4), h.point, 30 * dt);
    if (d.state === 'alive' && Math.random() < dt * 2) Sfx.scream(d.kit.sex, 2, .6);
    if (Math.random() < dt * 4) Sfx.squelch(.5);
    const [j, r] = (() => { let b = 0, bd = 1e9; for (let k = 1; k < d.PARTS.length; k++) if (!d.piece[k]) { const q = jointPos(d, k).distanceTo(h.point); if (q < bd) { bd = q; b = k; } } return [b, bd]; })();
    if (s.last && s.last.d === d && s.last.j === j) s.dwell += dt; else s.dwell = 0;
    s.last = { d, j };
    if (j && r < .3 && s.dwell > .45) { if (cutJoint(ctx, d, j)) { s.dwell = 0; ctx.shake(.05); } }
  }
  sawEnd() { Sfx.saw(false); if (this.saw) { dispose(this.saw.mesh); this.saw = null; } }
  _sawMesh() {
    const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .5 }), steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .85, roughness: .3 }), body = new THREE.MeshStandardMaterial({ color: 0xc45a12, roughness: .5 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.05, .012, .42), steel); bar.position.z = .1; g.add(bar);
    for (let i = 0; i < 18; i++) { const tth = new THREE.Mesh(new THREE.BoxGeometry(.012, .016, .018), dark); const a = i / 18; tth.position.set(a < .5 ? .03 : -.03, 0, -.1 + (a % .5) * 2 * .42); g.add(tth); }
    const eng = new THREE.Mesh(new THREE.BoxGeometry(.11, .1, .16), body); eng.position.z = -.18; g.add(eng);
    const hnd = new THREE.Mesh(new THREE.TorusGeometry(.05, .01, 6, 16), dark); hnd.position.set(0, .07, -.18); g.add(hnd);
    g.traverse(m => m.castShadow = true); return g;
  }
  p_dash(h) {
    const ctx = this.ctx, d = h.object.userData.dummy, cam = ctx.camera; const right = new V(1, 0, 0).applyQuaternion(cam.quaternion); right.y = 0; right.normalize();
    const neck = d.headGone ? d.bodyPos(2) : jointPos(d, 3);
    const a = neck.clone().addScaledVector(right, -1.3), b = neck.clone().addScaledVector(right, 1.3);
    Sfx.thunder(); ctx.flash(neck, .25); ctx.hitStop(.1, 'brightness(1.6) saturate(.3)');
    const g = new THREE.Group(); ctx.scene.add(g); let t = 0, cut = false;
    this.run({
      real: true,
      update: dt => {
        t += dt; g.children.forEach(dispose);
        if (t < .45) { for (let k = 0; k < 3; k++) g.add(bolt(a, b, k ? 0xffc020 : 0xfff6c0, k ? .005 : .009, .07, 14)); for (let n = 0; n < 8; n++) this.add.add(a.clone().lerp(b, Math.random()), new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), .3, .04, .01, C(0xfff4a0), C(0xff9900)); }
        if (!cut && t > .3) {
          cut = true; Sfx.slice();
          if (!d.headGone && !d.piece[3]) { cutJoint(ctx, d, 3); d.hit(3, right.clone().multiplyScalar(4).add(new V(0, 6, 0)), d.bodyPos(3), 0); }
          else { const js = [d.PIDX.uarm_l, d.PIDX.uarm_r, d.PIDX.thigh_l, d.PIDX.thigh_r].filter(j => !d.piece[j]); if (js.length) cutJoint(ctx, d, js[Math.random() * js.length | 0]); }
        }
        return t < .5;
      }, end: () => dispose(g),
    });
  }
  p_barrage(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, dir = ray.direction.clone(); dir.y = Math.max(.1, dir.y); dir.normalize();
    const fistGeo = new THREE.BoxGeometry(.09, .09, .12); let t = 0, k = 0, final = false; const fists = [];
    const side = new V(-dir.z, 0, dir.x);
    if (d.state === 'alive') d.knockDown(4);
    // the spirit behind you
    const spirit = glow(0x9a5cff, 2.2); ctx.scene.add(spirit);
    this.run({
      update: dt => {
        t += dt; k += dt; const c = d.bodyPos(2);
        spirit.position.copy(c).addScaledVector(dir, -1.1).add(new V(0, .3, 0)); spirit.material.opacity = .5 + Math.random() * .3;
        while (!final && k > .04) {
          k -= .04; const tgt = [2, 2, 1, 3, 0][Math.random() * 5 | 0]; const p = d.bodyPos(tgt).add(new V(rnd(-.1, .1), rnd(-.1, .1), rnd(-.1, .1)));
          const from = p.clone().addScaledVector(dir, -.7).addScaledVector(side, rnd(-.5, .5)).add(new V(0, rnd(-.3, .3), 0));
          const m = new THREE.Mesh(fistGeo, addMat(0xb88cff, .8)); m.position.copy(from); m.lookAt(p); ctx.scene.add(m); fists.push({ m, from, p, t: 0 });
          d.hit(tgt, dir.clone().multiplyScalar(9).add(new V(0, 3, 0)), p, 1.6); d.paint.splat(tgt, p, 'bruise', 1); Sfx.punch(); if (Math.random() < .15) ctx.fx.blood.spray(d.bodyPos(3), dir, 6, 2, .5);
        }
        for (let i = fists.length - 1; i >= 0; i--) { const f = fists[i]; f.t += dt; f.m.position.lerpVectors(f.from, f.p, Math.min(1, f.t / .06)); f.m.material.opacity = .8 * (1 - f.t / .15); if (f.t > .15) { dispose(f.m); fists.splice(i, 1); } }
        if (!final && t > 1.7) { final = true; Sfx.boom(.6); ctx.shake(.15); ctx.flash(c, .3); d.hit(2, dir.clone().setY(.35).multiplyScalar(300), c, 40); d.breakBone(d.PIDX.uarm_l, c); ctx.fx.blood.spray(d.bodyPos(3), dir, 40, 4, .3); }
        return t < 2;
      }, end: () => { fists.forEach(f => dispose(f.m)); dispose(spirit); },
    });
  }
  p_freeze() {
    const ctx = this.ctx;
    if (this.frozen > 0) { this.frozen = .01; return; }
    this.frozen = 5; Sfx.thunder(); ctx.flashScreen('invert(1) hue-rotate(180deg)', .12);
    let t = 0;
    this.run({ real: true, update: dt => { t += dt; if (this.frozen > 0 && Math.floor(t) !== Math.floor(t - dt)) Sfx.tick(); return this.frozen > 0; }, end: () => { Sfx.whoosh(2); Sfx.boom(.5); } });
  }
  p_rise() {
    const ctx = this.ctx; let n = 0;
    for (const d of this.dummies) if (d.state === 'dead' && !d.headGone) {
      n++; d.shadow = true; d.team = 'shadow'; d.foe = null; d.burn = null; this.burning.delete(d);
      d.paint.mat.color.setHex(0x5a5070); d.paint.mat.emissive = new THREE.Color(0x12001e);
      d.bloodVol = 5; d.bleeders.length = 0; d.canStand = d.canStand || false;
      d.health = 160; d.state = 'down'; d.downT = .8 + Math.random(); d.setMuscle(.2); d.deadT = 0;
      if (!d._eyes) { d._eyes = [glow(0xc080ff, .12), glow(0xc080ff, .12)]; d._eyes.forEach((e, i) => { e.position.set(i ? -.032 : .032, .07, .085); d.bones.Head.add(e); }); }
      const p = d.bodyPos(0); for (let k = 0; k < 60; k++) this.dark.add(p.clone().add(new V(rnd(-.4, .4), 0, rnd(-.4, .4))), new V(0, rnd(.5, 2), 0), rnd(.8, 1.6), .1, .4, C(0x1a0a30), C(0x05000a), { a0: .7 });
    }
    if (n) { Sfx.groan('m'); Sfx.thunder(); } else ctx.toast('Nobody dead to raise yet');
  }
  p_car(h, ray, ground) {
    const ctx = this.ctx, tgt = (h ? h.point.clone() : ground).setY(0);
    const camFlat = ctx.camera.position.clone().setY(0); const side = tgt.clone().sub(camFlat).normalize(); const dir = new V(-side.z, 0, side.x); if (Math.random() < .5) dir.negate();
    const start = tgt.clone().addScaledVector(dir, -22);
    const car = new THREE.Group(); const paint = new THREE.MeshStandardMaterial({ color: [0x9a1010, 0x1a3a7a, 0xdedede, 0x111111][Math.random() * 4 | 0], metalness: .6, roughness: .3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0a0c10, metalness: .9, roughness: .05 }), tyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .9 });
    const bodyM = new THREE.Mesh(new THREE.BoxGeometry(1.8, .55, 4.2), paint); bodyM.position.y = .55; car.add(bodyM);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, 2), glass); cab.position.set(0, 1.05, -.2); car.add(cab);
    for (const [x, z] of [[.85, 1.3], [-.85, 1.3], [.85, -1.4], [-.85, -1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .25, 16).rotateZ(Math.PI / 2), tyre); w.position.set(x, .34, z); car.add(w); }
    for (const x of [.6, -.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.3, .1, .05), new THREE.MeshBasicMaterial({ color: 0xfff6d0 })); l.position.set(x, .62, 2.11); car.add(l); }
    car.traverse(m => m.castShadow = true); ctx.scene.add(car);
    car.position.copy(start); car.lookAt(start.clone().add(dir));
    const q = car.quaternion.clone();
    const id = ctx.world.addBox(new V(.9, .5, 2.1), start.clone().setY(.6), { kinematic: true, q });
    ctx.world.owner.set(id.GetIndexAndSequenceNumber(), { kind: 'car' });
    let t = 0; Sfx.whoosh(2);
    this.run({
      phys: dt => { t += dt; const p = start.clone().addScaledVector(dir, Math.min(44, t * 26)).setY(.6); ctx.world.moveKinematicQ(id, p, q, dt); },
      update: () => { ctx.world.pos(id, car.position); car.position.y -= .6; return t < 2; },
      end: () => { ctx.world.owner.delete(id.GetIndexAndSequenceNumber()); ctx.world.remove(id); dispose(car); },
    });
  }
  p_molotov(h, ray) {
    const ctx = this.ctx, dir = ray.direction.clone();
    const b = new THREE.Group(); const bottle = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .18, 10), new THREE.MeshStandardMaterial({ color: 0x3a5a20, transparent: true, opacity: .75, roughness: .1 })); b.add(bottle);
    const rag = glow(0xff8a20, .25); rag.position.y = .12; b.add(rag); ctx.scene.add(b);
    const p = ctx.camera.position.clone().addScaledVector(dir, .6); const v = dir.clone().multiplyScalar(13).add(new V(0, 3.5, 0)); let t = 0;
    this.run({
      update: dt => {
        t += dt; v.y -= 9.8 * dt; const step = v.clone().multiplyScalar(dt);
        const hit = ctx.cast(p, step.clone().normalize(), step.length() + .05);
        p.add(step); b.position.copy(p); b.rotation.x += dt * 9;
        this.add.add(p.clone().add(new V(0, .12, 0)), new V(0, 1, 0), .25, .07, .01, FIRE[0], FIRE[1]);
        if (hit || p.y < .05 || t > 3) {
          const at = hit ? hit.point : p.clone().setY(0);
          Sfx.crack(); Sfx.boom(.35); ctx.flash(at, .4);
          for (let n = 0; n < 50; n++) this.add.add(at, new V(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).multiplyScalar(rnd(1, 4)), rnd(.4, .9), .2, .03, FIRE[0], FIRE[1], { g: -2 });
          if (hit) this.ignite(hit.object.userData.dummy, 1);
          const r = 1.1, m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a10, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }));
          m.position.set(at.x, .015, at.z); ctx.scene.add(m); this.fires.push({ x: at.x, z: at.z, r, t: 9, mesh: m });
          return false;
        }
        return true;
      }, end: () => dispose(b),
    });
  }
  // ---------- Decay Touch: crumble to dust, outward from where you touched ----------
  _dustBurst(p, n = 70, s = 1) {
    for (let k = 0; k < n; k++) {
      const v = rnd(.45, .7); this.dark.add(p.clone().add(new V(rnd(-.08, .08), rnd(-.1, .1), rnd(-.08, .08)).multiplyScalar(s)), new V(rnd(-.5, .5), rnd(-.2, .6), rnd(-.5, .5)), rnd(1, 2.4), rnd(.03, .07) * s, rnd(.08, .16) * s, C(0x8a8378).multiplyScalar(v + .3), C(0x4a4640), { g: -2.6, drag: 1.4, a0: .95, a1: 0 });
    }
  }
  _ashPile(x, z, r) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x57534c, roughness: 1, transparent: true, opacity: .92 }));
    m.position.set(x + rnd(-.05, .05), .004 + Math.random() * .002, z + rnd(-.05, .05)); m.scale.setScalar(.01); m.receiveShadow = true; this.ctx.scene.add(m);
    (this.piles || (this.piles = [])).push(m); if (this.piles.length > 60) dispose(this.piles.shift());
    let t = 0; this.run({ update: dt => { t += dt; m.scale.setScalar(Math.min(1, t / 1.2) * r); return t < 1.3; } });
  }
  p_decay(h) {
    const ctx = this.ctx, d = h.object.userData.dummy; if (d._decay) return; d._decay = true;
    const start = h.object.userData.part, P = d.PARTS;
    // order the parts by how many joints away they are from the touch
    const dist = P.map(() => 99); dist[start] = 0; const q = [start];
    while (q.length) { const i = q.shift(); for (let j = 0; j < P.length; j++) if ((P[j].p === i || P[i].p === j) && dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } }
    const TORSO = new Set([0, 1, 2]);
    const order = P.map((_, i) => i).filter(i => !TORSO.has(i)).sort((a, b) => dist[a] - dist[b]); order.push(2);
    const noBlood = { blood: { spray() {}, pool() {} }, gibs: false };
    Sfx.groan('m'); if (d.state === 'alive') { Sfx.scream(d.kit.sex, 1.8, 1.4); d.stun = 3; }
    d.paint.splat(start, h.point, 'ash', 2.2); this._dustBurst(h.point, 30, .7);
    let t = 0, k = 0, torsoGone = false; const step = .24;
    this.run({
      update: dt => {
        t += dt;
        // cracks race ahead of the crumbling
        if (Math.random() < .7) { const i = order[Math.min(order.length - 1, k + (Math.random() * 3 | 0))]; if (!(d.gone && d.gone.has(i))) d.paint.splat(i, d.bodyPos(i).add(new V(rnd(-.06, .06), rnd(-.08, .08), rnd(-.06, .06))), 'ash', rnd(1.2, 2.2)); }
        if (d.state !== 'dead' && Math.random() < dt * 2) Sfx.scream(d.kit.sex, 2, .7);
        while (t > (k + 1) * step && k < order.length) {
          const i = order[k++]; if (d.gone && d.gone.has(i)) continue;
          const p = d.bodyPos(i);
          if (TORSO.has(i)) {
            if (torsoGone) continue; torsoGone = true;
            // the core goes: everything left falls in on itself
            d.kill(); for (const j of [3, 4, 7, 10, 13]) if (!d.piece[j]) { d.sever(j, noBlood); d.bleeders.length = 0; }
            for (let j = 0; j < P.length; j++) { const pp = d.bodyPos(j); if (pp.y > -5) { this._dustBurst(pp, 60, 1.2); if (pp.y < 1.6) this._ashPile(pp.x, pp.z, .22); } }
            const roots = new Set(d.piece); roots.forEach(r => d.vanish(r));
            Sfx.boom(.25); Sfx.whoosh(.7); ctx.shake(.05);
            d.later(.1, () => ctx.removeDummy && ctx.removeDummy(d));
            return false;
          }
          // a limb or the head crumbles off
          if (!d.piece[i]) { d.sever(i, noBlood); d.bleeders = d.bleeders.filter(b => !(b.part === P[i].p || d.piece[b.part] === i)); }
          const root = d.piece[i] || i;
          for (let j = 0; j < P.length; j++) if (d.piece[j] === root) { const pp = d.bodyPos(j); this._dustBurst(pp, 55); }
          this._ashPile(p.x, p.z, rnd(.1, .16));
          d.vanish(root);
          d.paint.splat(P[i].p, d.bodyPos(P[i].p), 'ash', 2.4);
          Sfx.crack(); Sfx.ctx && Sfx._noise(.5, 700, .7, .35, 'lowpass', 180);
          if (i === d.PIDX.head) d.kill();
          else if (d.state === 'alive' && /thigh|shin|foot/.test(P[i].n)) d.knockDown(5);
        }
        return k < order.length;
      },
    });
  }

  // ---------- Titan Stomp ----------
  _footMesh() {
    const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0xa8775f, roughness: .75 }), nail = new THREE.MeshStandardMaterial({ color: 0xd8b8a8, roughness: .4 });
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(.95, 1.9, 6, 16).rotateX(Math.PI / 2), skin); sole.scale.set(1, .42, 1); sole.position.set(0, .4, -.15); g.add(sole);
    const heel = new THREE.Mesh(new THREE.SphereGeometry(.85, 16, 12), skin); heel.scale.set(1, .6, 1.05); heel.position.set(0, .55, -1.4); g.add(heel);
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(.62, .85, 6, 16), skin); ankle.position.set(0, 3.8, -1.2); ankle.rotation.x = -.12; g.add(ankle);
    [[.62, .34, .5], [.28, .27, .42], [-.04, .25, .4], [-.33, .23, .36], [-.6, .2, .32]].forEach(([x, r, len], i) => {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10).rotateX(Math.PI / 2), skin); toe.position.set(x, r * .9, 1.35 + (i ? -.05 * i : .05)); g.add(toe);
      const n = new THREE.Mesh(new THREE.SphereGeometry(r * .62, 10, 6), nail); n.scale.set(1, .35, 1); n.position.set(x, r * 1.7, 1.35 + len * .55 - .05 * i); g.add(n);
    });
    const smear = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a0306, roughness: .25 })); smear.scale.set(.9, 1, 1.7); smear.position.y = .03; smear.visible = false; g.add(smear); g.userData.smear = smear;
    g.traverse(m => { m.castShadow = true; }); return g;
  }
  p_stomp(h, ray, ground) {
    const ctx = this.ctx, at = (h ? h.point.clone() : ground.clone()).setY(0);
    const fwd = at.clone().sub(ctx.camera.position).setY(0).normalize(); const yaw = Math.atan2(fwd.x, fwd.z) + rnd(-.4, .4);
    const foot = this._footMesh(); foot.rotation.y = yaw; foot.position.set(at.x, 16, at.z); ctx.scene.add(foot);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthWrite: false }));
    shadow.scale.set(1.1, 1, 2.1); shadow.rotation.y = yaw; shadow.position.set(at.x, .01, at.z); ctx.scene.add(shadow);
    const inv = new Q().setFromAxisAngle(new V(0, 1, 0), -yaw);
    Sfx.whoosh(.6);
    // nobody outruns it: they freeze, crouch and throw their arms up
    for (const d of this.dummies) if (d.state === 'alive' && d.bodyPos(0).distanceTo(at) < 4) d.later(.15 + Math.random() * .2, () => { if (d.state !== 'alive') return; d.flee = 0; d.speed = 0; d.play('Crouch_Idle_Loop', .15, true, 1); d.react.guard = 0; d.guardFrom(new V(0, -1, 0)); Sfx.scream(d.kit.sex, 1.6, .9); });
    let t = 0, hit = false; const T = .75;
    this.run({
      update: dt => {
        t += dt;
        if (!hit) {
          const u = Math.min(1, t / T); foot.position.y = 16 * (1 - u * u);
          shadow.material.opacity = .15 + u * .5; shadow.scale.set(1.1 + (1 - u) * 1.4, 1, 2.1 + (1 - u) * 1.8);
          if (u >= 1) { hit = true; this._stompHit(at, inv, yaw, foot); }
        } else if (t > T + .7) {
          const u = (t - T - .7) / .9; foot.position.y = u * u * 14;
          if (Math.random() < .6 && u < .5) ctx.fx.blood.spray(foot.position.clone().add(new V(rnd(-.6, .6), 0, rnd(-1, 1)).applyAxisAngle(new V(0, 1, 0), yaw)), new V(0, -1, 0), 3, 1, .3, 1.2);
          shadow.material.opacity = .65 * (1 - u);
          if (u >= 1) return false;
        }
        return true;
      }, end: () => { dispose(foot); dispose(shadow); },
    });
  }
  _stompHit(at, inv, yaw, foot) {
    const ctx = this.ctx; Sfx.boom(1.4); Sfx.thud(200); ctx.shake(.7); ctx.hitStop(.07);
    for (let n = 0; n < 60; n++) this.dark.add(at.clone().add(new V(rnd(-1.5, 1.5), .05, rnd(-1.5, 1.5))), new V(rnd(-1, 1), rnd(0, .3), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6)), rnd(.8, 1.6), .1, .5, C(0x6a6258), C(0x3a3632), { drag: 2.5, a0: .5 });
    let squashed = 0;
    for (const d of this.dummies) {
      let under = 0;
      for (let i = 0; i < d.PARTS.length; i++) {
        if (d.gone && d.gone.has(i)) continue;
        const p = d.bodyPos(i), l = p.clone().sub(at).applyQuaternion(inv);
        const inside = Math.abs(l.x) < .95 && l.z > -2.1 && l.z < 2.1 && p.y < 1.6;
        const out = p.clone().sub(at).setY(0); const r = out.length(); out.normalize();
        if (inside) {
          under++;
          if (i === d.PIDX.head && !d.headGone) d.explodeHead(ctx.fx, out.clone().setY(.15));
          else if (/uarm|farm|thigh|shin/.test(d.PARTS[i].n)) d.breakBone(i, p);
          d.paint.splat(i, p, 'gash', 2.2); d.paint.splat(i, p, 'blood', 2.5); d.paint.splat(i, p, 'bruise', 2.5);
          ctx.world.setVel(d.ids[i], new V(out.x * 2, -9, out.z * 2));
          ctx.fx.blood.spray(p.clone().setY(.1), out.clone().setY(.08), 18, rnd(3, 7), .35, 1.2);
        } else if (r < 5) {
          d.hit(i, out.clone().setY(.5).multiplyScalar(Math.min(60, 110 / (r * r + .5)) * d.PARTS[i].m / 8), p, 0);
        }
      }
      if (under) {
        squashed++;
        if (under >= 3 || d.headGone) {
          d.health = 0; d.kill(); d.bloodVol = 0;
          for (const k of [0, 1, 2]) if (!(d.gone && d.gone.has(k))) { const p = d.bodyPos(k); if (Math.abs(p.clone().sub(at).applyQuaternion(inv).x) < 1) { ctx.fx.blood.spray(p.setY(.08), new V(rnd(-1, 1), .05, rnd(-1, 1)), 70, 6, .9, 1.3); for (let g = 0; g < 3; g++) ctx.fx.gib(p.clone().setY(.15), new V(rnd(-5, 5), rnd(1, 4), rnd(-5, 5)), .02 + Math.random() * .03); } }
          const bp = d.bodyPos(1); ctx.fx.blood.pool(bp.x, bp.z, 1.1);
        } else { if (d.state === 'alive') d.knockDown(6); d.health -= 45; if (d.health <= 0) d.kill(); else Sfx.scream(d.kit.sex, 2.4, 1.3); }
      } else if (d.state === 'alive' && d.bodyPos(0).distanceTo(at) < 4.5) d.knockDown(3);
    }
    if (squashed) { foot.userData.smear.visible = true; Sfx.squelch(2); Sfx.crack(); ctx.fx.blood.pool(at.x, at.z, 1.3); }
    ctx.pushProps(at, 40, 5);
  }

  // ---------- Grav Lifter: hold to lift, drag to swing, release to throw ----------
  gravStart(h, ray) {
    if (!h) return; const ctx = this.ctx, d = h.object.userData.dummy, part = h.object.userData.part;
    const dist = Math.max(2, h.point.distanceTo(ray.origin));
    const pin = ctx.attach(d, part, h.point.clone(), 32);
    if (d.state === 'alive') { d.knockDown(5); Sfx.scream(d.kit.sex, 1.2, .8); }
    const beam = new THREE.Group(); ctx.scene.add(beam);
    this.grav = { d, part, dist, pin, beam, last: h.point.clone(), vel: new V(), t: 0 }; Sfx.whirr(.6);
  }
  gravMove(h, ray, dt) {
    const g = this.grav; if (!g || !g.pin.con) return; const ctx = this.ctx;
    const tgt = ray.origin.clone().addScaledVector(ray.direction, g.dist); tgt.y = Math.max(.3, tgt.y);
    if (dt > 0) { const v = tgt.clone().sub(g.last).divideScalar(Math.max(dt, 1e-3)); g.vel.lerp(v, Math.min(1, dt * 14)); g.last.copy(tgt); }
    g.pin.to(tgt); g.t += dt;
    const p = g.d.bodyPos(g.part), cam = ctx.camera; const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const from = cam.position.clone().addScaledVector(right, .35).addScaledVector(up, -.3).addScaledVector(ray.direction, 1.5);
    g.beam.children.forEach(dispose);
    const mid = from.clone().lerp(p, .5).addScaledVector(up, .15 + Math.sin(g.t * 9) * .05);
    const curve = new THREE.QuadraticBezierCurve3(from, mid, p);
    g.beam.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, .012, 5, false), addMat(0xffd27a, .9)));
    g.beam.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, .032, 6, false), addMat(0xff8a20, .22 + Math.random() * .08)));
    for (let n = 0; n < 5; n++) { const a = rnd(0, 6.28), r = rnd(.2, .45); this.add.add(p.clone().add(new V(Math.cos(a) * r, rnd(-.3, .3), Math.sin(a) * r)), new V(-Math.sin(a), rnd(-.2, .2), Math.cos(a)).multiplyScalar(1.4), .4, .05, .01, C(0xffe0a0), C(0xff7a10)); }
    if (Math.random() < dt * 3) Sfx.whirr(.25);
    if (g.d.state !== 'dead' && Math.random() < dt * 1.5) Sfx.scream(g.d.kit.sex, 1.3, .5);
  }
  gravEnd() {
    const g = this.grav; if (!g) return; this.grav = null; dispose(g.beam);
    g.pin.release(); const v = g.vel.clone(); if (v.length() > 28) v.setLength(28);
    if (v.length() > 3) { for (let i = 0; i < g.d.PARTS.length; i++) if (!(g.d.gone && g.d.gone.has(i))) this.ctx.world.setVel(g.d.ids[i], this.ctx.world.vel(g.d.ids[i]).lerp(v, .8)); Sfx.whoosh(1.2); }
  }

  // ---------- Fire Breath ----------
  p_breath(h, ray) {
    const ctx = this.ctx, cam = ctx.camera, dir = ray.direction.clone();
    const up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const from = cam.position.clone().addScaledVector(up, -.35).addScaledVector(dir, 1.3);
    const side = new V().crossVectors(dir, up).normalize(), up2 = new V().crossVectors(side, dir).normalize();
    Sfx.whoosh(2); Sfx.boom(.3); let t = 0; const T = 1.5, RANGE = 7.5, CONE = .97;
    const light = new THREE.PointLight(0xff7a20, 0, 9); light.position.copy(from).addScaledVector(dir, 2.5); ctx.scene.add(light);
    this.run({
      update: dt => {
        t += dt; const k = t < T ? 1 : Math.max(0, 1 - (t - T) * 3);
        light.intensity = 18 * k * (.8 + Math.random() * .4);
        if (t < T) {
          for (let n = 0; n < 34; n++) {
            const a = rnd(0, 6.28), s = Math.sqrt(Math.random()) * .2; const v = dir.clone().addScaledVector(side, Math.cos(a) * s).addScaledVector(up2, Math.sin(a) * s).normalize().multiplyScalar(rnd(9, 14));
            this.add.add(from.clone().addScaledVector(v, rnd(0, .03)), v, rnd(.4, .65), rnd(.04, .08), rnd(.45, .8), n % 3 ? C(0xffb040) : C(0xffe8a0), C(0xc02800), { drag: 1.3, g: 1.5, a0: .55, a1: 0 });
          }
          if (Math.random() < .5) this.dark.add(from.clone().addScaledVector(dir, rnd(3, 6)).add(new V(0, .5, 0)), new V(0, 1.2, 0), 2, .2, .9, SMOKE[0], SMOKE[1], { drag: .7, a0: .35 });
          Sfx.fire(); if (Math.random() < dt * 4) Sfx.ctx && Sfx._noise(.4, 600, .6, .3, 'lowpass');
          for (const d of this.dummies) {
            let caught = 0;
            for (const i of [0, 2, 3, 5, 8, 11, 14]) {
              if (d.gone && d.gone.has(i)) continue; const p = d.bodyPos(i), v = p.clone().sub(from), r = v.length();
              if (r < RANGE && v.normalize().dot(dir) > CONE - (RANGE - r) * .004) { caught++; if (Math.random() < dt * 8) d.paint.splat(i, p, t > .8 ? 'char' : 'burn', 1.8); }
            }
            if (caught) {
              this.ignite(d, 1.3); if (d.state !== 'dead') { d.health -= dt * 14 * caught; if (d.health <= 0) d.kill(); }
              const push = dir.clone().setY(.1).multiplyScalar(dt * 30); d.hit(2, push, d.bodyPos(2), 0);
              if (d.state === 'alive') d.guardFrom(dir);
            }
          }
          ctx.pushProps(from.clone().addScaledVector(dir, 4), 3 * dt * 60 * .02, 3, dir);
        }
        return t < T + .4;
      }, end: () => light.removeFromParent(),
    });
  }

  // ---------- Overclock: the world crawls, you don't ----------
  p_overclock() {
    const ctx = this.ctx; if (this.overclock > 0) { this.overclock = .01; return; }
    this.overclock = 6; Sfx.whirr(1.6); Sfx.ctx && Sfx._tone(200, 1400, .4, .3, 'sawtooth'); ctx.flashScreen('invert(.85) hue-rotate(160deg)', .08);
    let t = 0; this.run({ real: true, update: dt => { t += dt; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2) && this.overclock > 0) Sfx.tick(); return this.overclock > 0; }, end: () => { Sfx.ctx && Sfx._tone(1400, 150, .5, .25, 'sawtooth'); Sfx.whoosh(1.4); } });
  }
  // one tap = a burst of three cuts across the body you tapped
  slash(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, cam = ctx.camera; Sfx.slice(); Sfx.whoosh(1.6);
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const spots = [h.point.clone()];
    for (let n = 0; n < 2; n++) { const i = (Math.random() * d.PARTS.length) | 0; if (!(d.gone && d.gone.has(i)) && d.bodyPos(i).distanceTo(h.point) < .8) spots.push(d.bodyPos(i)); }
    let cuts = 0;
    spots.forEach((p, n) => {
      const a = rnd(0, 3.14), dirv = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      const A = p.clone().addScaledVector(dirv, -.6), B = p.clone().addScaledVector(dirv, .6);
      const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, .006, 4, false), addMat(0x9ff6ff, 1)); ctx.scene.add(line);
      const halo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, .03, 4, false), addMat(0x20c8ff, .35)); ctx.scene.add(halo);
      let t = 0; this.run({ real: true, update: dt => { t += dt; line.material.opacity = 1 - t / .35; halo.material.opacity = .35 * (1 - t / .35); return t < .35; }, end: () => { dispose(line); dispose(halo); } });
      for (let k = 0; k < 14; k++) this.add.add(p, new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(2), .3, .04, .01, C(0xc8ffff), C(0x1080ff));
      let best = 0, bd = .3; for (let j = 1; j < d.PARTS.length; j++) if (!d.piece[j]) { const r = segDist(jointPos(d, j), A, B); if (r < bd) { bd = r; best = j; } }
      if (best && cuts < 2 && cutJoint(ctx, d, best)) { cuts++; d.hit(best, dirv.clone().multiplyScalar(8).add(new V(0, 3, 0)), d.bodyPos(best), 0); }
      else { const [pt] = nearestPart(d, p); d.wound(pt, p, 'gash', 1.8, 5); ctx.fx.blood.spray(p, dirv.clone().add(ray.direction.clone().negate()), 30, 2.8, .3, 1.1); d.hit(pt, dirv.clone().multiplyScalar(14), p, 22); }
    });
    if (d.state === 'alive' && Math.random() < .7) d.knockDown(3);
  }

  // ---------- Scattergun ----------
  p_shotgun(h, ray) {
    const ctx = this.ctx, cam = ctx.camera, dir = ray.direction.clone();
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const muzzle = cam.position.clone().addScaledVector(right, .22).addScaledVector(up, -.2).addScaledVector(dir, .7);
    Sfx.shot(); Sfx.boom(.45); ctx.shake(.12); ctx.flash(muzzle, .12);
    const fl = glow(0xffc070, 1.1); fl.position.copy(muzzle); ctx.scene.add(fl); let ft = 0; this.run({ update: dt => { ft += dt; fl.material.opacity = 1 - ft / .08; return ft < .08; }, end: () => dispose(fl) });
    for (let n = 0; n < 12; n++) this.dark.add(muzzle, dir.clone().multiplyScalar(rnd(1, 2.5)).add(new V(rnd(-.3, .3), rnd(0, .4), rnd(-.3, .3))), rnd(.8, 1.4), .05, .25, C(0x777777), C(0x333333), { drag: 2, a0: .35 });
    const hits = new Map(), lines = new THREE.Group(); ctx.scene.add(lines);
    for (let n = 0; n < 10; n++) {
      const a = rnd(0, 6.28), s = Math.sqrt(Math.random()) * .065;
      const d = dir.clone().addScaledVector(right, Math.cos(a) * s).addScaledVector(up, Math.sin(a) * s).normalize();
      const hit = ctx.cast(cam.position, d, 40);
      const end = hit ? hit.point : cam.position.clone().addScaledVector(d, 30);
      lines.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(muzzle.clone().addScaledVector(d, .3), end), 1, .004, 3, false), addMat(0xffe0a0, .7)));
      if (!hit) continue;
      const dm = hit.object.userData.dummy, part = hit.object.userData.part;
      const key = dm.id + ':' + part; const e = hits.get(key) || { d: dm, part, n: 0, p: hit.point, dir: d, r: hit.distance }; e.n++; hits.set(key, e);
      dm.wound(part, hit.point, 'hole', .5, 1.4); ctx.fx.blood.spray(hit.point, d, 9, 3.5, .3, 1);
      dm.hit(part, d.clone().multiplyScalar(11), hit.point, part === dm.PIDX.head ? 32 : 9);
    }
    let lt = 0; this.run({ update: dt => { lt += dt; lines.children.forEach(m => m.material.opacity = .7 * (1 - lt / .1)); return lt < .1; }, end: () => dispose(lines) });
    // close up, enough pellets in one part take it off
    for (const e of hits.values()) {
      const close = e.r < 7, d = e.d;
      if (e.part === d.PIDX.head && !d.headGone && (e.n >= 3 || (close && e.n >= 2))) { d.explodeHead(ctx.fx, e.dir); continue; }
      const n = d.PARTS[e.part].n;
      if (close && e.n >= 3 && /arm|hand|thigh|shin|foot/.test(n)) { if (cutJoint(ctx, d, e.part)) d.hit(e.part, e.dir.clone().multiplyScalar(14).add(new V(0, 2, 0)), e.p, 0); }
      else if (e.n >= 4) {
        ctx.fx.blood.spray(e.p.clone().addScaledVector(e.dir, .2), e.dir, 90, 6, .5, 1.3); d.wound(e.part, e.p, 'gash', 2.4, 7);
        for (let g = 0; g < 3; g++) ctx.fx.gib(e.p.clone().addScaledVector(e.dir, .15), e.dir.clone().multiplyScalar(rnd(3, 6)).add(new V(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), .02 + Math.random() * .02);
        if (/belly|chest/.test(n)) { d.bloodVol -= 1; d.addBleeder(e.part, e.p, 8, true); }
      }
      if (d.state === 'alive' && e.n >= 2) d.knockDown(3);
    }
  }

  // ================= cursed blade set and others (own names) =================
  // cut every joint lying close to a plane, within a radius of a point; returns how many came off
  _planeCut(center, n, radius, thick, max = 6, filter) {
    const ctx = this.ctx; let total = 0;
    for (const d of this.dummies) {
      if (filter && !filter(d)) continue;
      const js = [];
      for (let j = 1; j < d.PARTS.length; j++) { if (d.piece[j] || (j === d.PIDX.head && d.headGone)) continue; const p = jointPos(d, j); if (p.distanceTo(center) > radius) continue; const off = Math.abs(p.clone().sub(center).dot(n)); if (off < thick) js.push([off, j]); }
      js.sort((a, b) => a[0] - b[0]); let any = 0;
      for (const [, j] of js.slice(0, max)) if (d.sever(j, ctx.fx)) { any++; total++; }
      if (any) { Sfx.squelch(1.3); if (d.state === 'alive') { d.health -= 50; Sfx.scream(d.kit.sex, 1.8, .6); } }
    }
    return total;
  }
  _slashLine(a, b, color = 0xffffff, life = .25, r = .005) {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, 4, false), addMat(color, 1)); this.ctx.scene.add(m);
    let t = 0; this.run({ real: true, update: dt => { t += dt; m.material.opacity = 1 - t / life; return t < life; }, end: () => dispose(m) });
    return m;
  }
  // ---------- Rend: one enormous cut straight through the waist ----------
  p_rend(h, ray) {
    const ctx = this.ctx, d = h.object.userData.dummy, cam = ctx.camera;
    const j = !d.piece[d.PIDX.belly] && !d.cuts.has(d.PIDX.belly) ? d.PIDX.belly : d.PIDX.chest;
    const at = d.state === 'dead' && j === d.PIDX.chest ? h.point.clone() : jointPos(d, j === d.PIDX.chest ? d.PIDX.head : j);
    const fwd = ray.direction.clone(); fwd.y = 0; fwd.normalize(); const side = new V(-fwd.z, 0, fwd.x);
    const tilt = rnd(-.12, .12), n = new V(0, 1, 0).addScaledVector(side, tilt).normalize();
    ctx.hitStop(.14, 'contrast(1.5) saturate(1.6) brightness(1.15)'); Sfx.whoosh(2.2); Sfx.slice();
    const A = at.clone().addScaledVector(side, -2.6).addScaledVector(n, tilt * 2.6), B = at.clone().addScaledVector(side, 2.6).addScaledVector(n, -tilt * 2.6);
    this._slashLine(A, B, 0xffffff, .3, .008); this._slashLine(A, B, 0xff2040, .45, .03);
    let t = 0, done = false;
    this.run({
      real: true, update: dt => {
        t += dt;
        if (!done && t > .12) {
          done = true; ctx.shake(.22); Sfx.boom(.5); Sfx.squelch(2);
          const c = this._planeCut(at, n, 2.6, .16, 3);
          if (!c) { d.wound(h.object.userData.part, h.point, 'gash', 2.6, 8); d.hit(h.object.userData.part, side.clone().multiplyScalar(80), h.point, 60); }
          ctx.fx.blood.spray(at, n, 120, 4, .7, 1.5); ctx.fx.blood.spray(at, n.clone().negate(), 60, 2.5, .7, 1.2);
          for (let g = 0; g < 5; g++) ctx.fx.gib(at, new V(rnd(-2, 2), rnd(1, 4), rnd(-2, 2)), .02 + Math.random() * .03);
          // the top half slides and topples off
          for (let i = 0; i < d.PARTS.length; i++) if (d.piece[i] === j) d.hit(i, side.clone().multiplyScalar(rnd(-3, 3)).add(new V(0, 2.5, 0)).addScaledVector(fwd, 2), d.bodyPos(i), 0);
        }
        return t < .5;
      },
    });
  }
  // ---------- Shrine of Cuts: a domain where everything near you is cut to ribbons ----------
  p_shrine() {
    const ctx = this.ctx, c0 = ctx.origin(), R = 8, DUR = 4.2;
    const g = new THREE.Group(); g.position.copy(c0); ctx.scene.add(g);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a0008, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 96), addMat(0xff1030, .0)); ring.rotation.x = -Math.PI / 2; ring.position.y = .02;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0x120004, transparent: true, opacity: 0, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = .015;
    g.add(dome, ring, floor);
    // a shrine of bones and mouths behind you
    const shrine = new THREE.Group(); const sm = new THREE.MeshStandardMaterial({ color: 0x2a0b0b, roughness: .6, emissive: 0x200000 });
    for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 2.4, 8), sm); p.position.set(k < 2 ? -.8 : .8, 1.2, k % 2 ? -.6 : .6); shrine.add(p); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, .9, 4), sm); roof.position.y = 2.7; roof.rotation.y = Math.PI / 4; shrine.add(roof);
    for (let k = 0; k < 7; k++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd9ccb0, roughness: .8 })); sk.position.set(rnd(-1, 1), .15, rnd(-.8, .8)); shrine.add(sk); }
    const cf = new V(0, 0, -1).applyQuaternion(ctx.camera.quaternion).setY(0); if (cf.lengthSq() < .01) cf.set(0, 0, -1); cf.normalize(); shrine.position.copy(cf).multiplyScalar(-R * .55).setY(-3.2); shrine.rotation.y = Math.atan2(cf.x, cf.z); g.add(shrine);
    Sfx.boom(1); Sfx.thunder(); ctx.flashScreen('saturate(1.6) contrast(1.3) hue-rotate(-12deg) brightness(.8)', DUR + .4); ctx.shake(.2);
    let t = 0, k = 0, ended = false; const tick = new Map();
    const inside = d => d.bodyPos(0).setY(0).distanceTo(c0) < R;
    this.run({
      real: true, update: dt => {
        t += dt; k += dt;
        const u = Math.min(1, t / .45); dome.scale.set(R * u, R * .55 * u, R * u); ring.scale.setScalar(R * u); floor.scale.setScalar(R * u);
        const fade = t > DUR ? Math.max(0, 1 - (t - DUR) / .5) : 1;
        dome.material.opacity = .32 * u * fade; ring.material.opacity = .9 * fade; floor.material.opacity = .55 * u * fade;
        shrine.position.y = Math.min(0, -3.2 + t * 6) - (t > DUR ? (t - DUR) * 6 : 0);
        if (t < DUR && k > .045) {
          k = 0;
          // a burst of invisible cuts flicker in the air everywhere, thick around anyone inside
          for (let s = 0; s < 3; s++) { const p = c0.clone().add(new V(rnd(-R, R) * .8, rnd(.1, 2.4), rnd(-R, R) * .8)); const ax = new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); this._slashLine(p.clone().addScaledVector(ax, -.7), p.clone().addScaledVector(ax, .7), 0xffd0d0, .12, .004); }
          Sfx.slice();
          for (const d of this.dummies) {
            if (!inside(d)) continue; let n = tick.get(d) || 0; n++; tick.set(d, n);
            const live = []; for (let i = 0; i < d.PARTS.length; i++) if (!(d.gone && d.gone.has(i)) && !(i === d.PIDX.head && d.headGone)) live.push(i);
            const i = live[Math.random() * live.length | 0]; if (i === undefined) continue; const p = d.bodyPos(i).add(new V(rnd(-.07, .07), rnd(-.07, .07), rnd(-.07, .07)));
            const ax = new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); this._slashLine(p.clone().addScaledVector(ax, -.45), p.clone().addScaledVector(ax, .45), 0xffffff, .15, .005);
            d.wound(i, p, Math.random() < .6 ? 'gash' : 'cut', rnd(1, 1.7), 3); ctx.fx.blood.spray(p, ax.clone().cross(new V(0, 1, 0)).normalize(), 12, 2.4, .4);
            d.hit(i, ax.clone().multiplyScalar(rnd(4, 10)), p, 3);
            if (d.state === 'alive') { if (n === 1) { Sfx.scream(d.kit.sex, 2, 1.2); d.stun = 5; } if (Math.random() < .15) d.knockDown(4); }
            if (n % 7 === 0) { const js = []; for (let j = 1; j < d.PARTS.length; j++) if (!d.piece[j] && !(j === d.PIDX.head && d.headGone)) js.push(j); const jj = js.filter(x => x !== d.PIDX.belly || n > 40); if (jj.length) cutJoint(ctx, d, jj[Math.random() * jj.length | 0]); }
          }
        }
        if (t >= DUR && !ended) {
          ended = true; Sfx.squelch(2); Sfx.boom(.6); ctx.shake(.25);
          for (const d of this.dummies) if (inside(d)) {
            const order = [d.PIDX.hand_l, d.PIDX.hand_r, d.PIDX.farm_l, d.PIDX.farm_r, d.PIDX.uarm_l, d.PIDX.uarm_r, d.PIDX.shin_l, d.PIDX.shin_r, d.PIDX.thigh_l, d.PIDX.thigh_r, d.PIDX.head, d.PIDX.belly];
            for (const j of order) cutJoint(ctx, d, j);
            if (d.state !== 'dead') d.kill();
            for (let i = 0; i < d.PARTS.length; i++) d.hit(i, new V(rnd(-1, 1), rnd(.5, 1.5), rnd(-1, 1)).multiplyScalar(6 * d.PARTS[i].m / 5), d.bodyPos(i), 0);
            ctx.fx.blood.spray(d.bodyPos(1), new V(0, 1, 0), 120, 4, 1, 1.4);
          }
        }
        if (t > DUR + .55) return false;
        return true;
      }, end: () => dispose(g),
    });
  }
  // ---------- Ember Arrow: draw a bow of fire, loose, the hit spot erupts into a pillar ----------
  p_arrow(h, ray, ground) {
    const ctx = this.ctx, cam = ctx.camera, dir = ray.direction.clone().normalize();
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const hand = cam.position.clone().addScaledVector(dir, ctx.player ? .7 : 1.8).addScaledVector(up, -.12);
    const bow = new THREE.Group(); bow.position.copy(hand); bow.quaternion.copy(cam.quaternion); ctx.scene.add(bow);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.45, .018, 6, 32, Math.PI * .9), addMat(0xff7a20, .95)); arc.rotation.z = Math.PI / 2 - Math.PI * .45; arc.position.z = -.05;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .9, 6), addMat(0xffd080, 1)); shaft.rotation.x = Math.PI / 2; shaft.position.z = -.25;
    const core = glow(0xff6010, .8); core.position.z = -.7; bow.add(arc, shaft, core);
    Sfx.fire(); Sfx.whirr(.6);
    const hit = ctx.cast(cam.position, dir, 60); const target = hit ? hit.point.clone() : (ground ? ground.clone() : cam.position.clone().addScaledVector(dir, 25));
    let t = 0, flying = false, pos = hand.clone(), landed = false;
    const tip = new THREE.Group(); tip.add(glow(0xffa040, .9), new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.1, 6), addMat(0xffe0a0, 1))); tip.children[1].rotation.x = Math.PI / 2;
    this.run({
      update: dt => {
        t += dt;
        if (!flying) {
          const u = Math.min(1, t / .55); shaft.position.z = -.25 + u * .3; core.scale.setScalar(.6 + u * .9);
          for (let n = 0; n < 6; n++) this.add.add(bow.localToWorld(new V(rnd(-.4, .4), rnd(-.4, .4), rnd(-.1, .1))), new V(0, rnd(.5, 1.5), 0), .3, .08, .01, FIRE[0], FIRE[1]);
          if (t > .55) { flying = true; ctx.scene.remove(bow); ctx.scene.add(tip); tip.position.copy(pos); tip.lookAt(target); Sfx.whoosh(2); ctx.shake(.06); }
          return true;
        }
        const step = 55 * dt, left = target.distanceTo(pos);
        pos.addScaledVector(target.clone().sub(pos).normalize(), Math.min(step, left)); tip.position.copy(pos);
        for (let n = 0; n < 10; n++) this.add.add(pos, dir.clone().multiplyScalar(-rnd(1, 4)).add(new V(rnd(-.4, .4), rnd(0, .6), rnd(-.4, .4))), .35, .14, .02, FIRE[0], FIRE[1]);
        if (left > .05) return true;
        if (!landed) {
          landed = true;
          if (hit) { const d = hit.object.userData.dummy, part = hit.object.userData.part; d.wound(part, hit.point, 'hole', 1.4, 6); d.paint.splat(part, hit.point, 'char', 2.4); ctx.fx.blood.spray(hit.point, dir, 40, 4, .3, 1.2); d.hit(part, dir.clone().multiplyScalar(60), hit.point, 50); }
          this.explode(target.clone().setY(Math.max(.2, target.y)), 1.15); ctx.hitStop(.08, 'saturate(1.8) brightness(1.2)');
          // the pillar
          const at = target.clone().setY(0); const col = glow(0xff7020, 3); col.position.copy(at).setY(1.5); col.scale.set(2.2, 6, 1); ctx.scene.add(col); let pt = 0;
          this.run({ update: dt2 => {
            pt += dt2; col.material.opacity = Math.max(0, 1 - pt / 2.6);
            for (let n = 0; n < 28; n++) this.add.add(at.clone().add(new V(rnd(-.9, .9), rnd(0, .4), rnd(-.9, .9))), new V(rnd(-.3, .3), rnd(6, 13), rnd(-.3, .3)), rnd(.4, .8), rnd(.25, .45), .05, FIRE[0], FIRE[1], { drag: .8 });
            if (Math.random() < .3) this.dark.add(at.clone().setY(rnd(3, 6)), new V(rnd(-.5, .5), rnd(1, 2), rnd(-.5, .5)), 2.5, .4, 1.6, SMOKE[0], SMOKE[1], { a0: .45, drag: .6 });
            Sfx.fire();
            for (const d of this.dummies) { const r = d.bodyPos(0).setY(0).distanceTo(at); if (r < 2.6) { this.ignite(d, 1.2); if (r < 1.2) for (let i = 0; i < d.PARTS.length; i++) { if (Math.random() < dt2 * 3) d.paint.splat(i, d.bodyPos(i), 'char', 2); d.hit(i, new V(0, 9 * dt2 * 60 * d.PARTS[i].m / 6, 0), d.bodyPos(i), 0); } } }
            return pt < 2.6;
          }, end: () => dispose(col) });
        }
        return false;
      }, end: () => { dispose(bow); dispose(tip); },
    });
  }
  // ---------- Veil Slashes: invisible cuts fly out in a line; the pieces fall a beat later ----------
  p_veil(h, ray) {
    const ctx = this.ctx, cam = ctx.camera, dir = ray.direction.clone(); dir.y = 0; dir.normalize(); const side = new V(-dir.z, 0, dir.x);
    const start = cam.position.clone().addScaledVector(dir, .5);
    const cuts = []; for (let k = 0; k < 6; k++) cuts.push({ y: rnd(.25, 1.75), tilt: rnd(-.6, .6), w: rnd(.8, 1.6), delay: k * .035 });
    Sfx.whoosh(2.4); for (let k = 0; k < 4; k++) setTimeout(() => Sfx.slice(), k * 40);
    let t = 0; const done = new Set(), queued = [];
    this.run({
      update: dt => {
        t += dt;
        for (const c of cuts) {
          const tt = t - c.delay; if (tt <= 0) continue; const now = start.clone().addScaledVector(dir, tt * 26), prev = start.clone().addScaledVector(dir, Math.max(0, tt - dt) * 26);
          // barely visible: a heat-shimmer line and a few motes
          if (Math.random() < .5) this.add.add(now.clone().setY(c.y).addScaledVector(side, rnd(-c.w, c.w)), new V(0, 0, 0), .12, .03, .01, C(0xffffff), C(0x8080a0), { a0: .5 });
          for (const d of this.dummies) for (let j = 1; j < d.PARTS.length; j++) {
            const key = d.id + ':' + j; if (d.piece[j] || done.has(key)) continue; const p = jointPos(d, j); const rel = p.clone().sub(prev);
            const along = rel.dot(dir); if (along < -.15 || along > now.distanceTo(prev) + .15) continue;
            const lat = rel.dot(side); if (Math.abs(lat) > c.w) continue;
            if (Math.abs(p.y - (c.y + lat * c.tilt)) > .13) continue;
            done.add(key); queued.push({ d, j, at: t + .22, p: p.clone(), ax: side.clone().multiplyScalar(Math.cos(c.tilt)).add(new V(0, Math.sin(c.tilt), 0)).normalize() });
            d.wound(nearestPart(d, p)[0], p, 'cut', 1.2, 2); if (d.state === 'alive') d.stun = 1.5;
          }
        }
        for (let i = queued.length - 1; i >= 0; i--) { const q = queued[i]; if (t < q.at) continue; queued.splice(i, 1);
          this._slashLine(q.p.clone().addScaledVector(q.ax, -.5), q.p.clone().addScaledVector(q.ax, .5), 0xffffff, .18, .004);
          if (!(q.j === q.d.PIDX.head && q.d.headGone) && q.d.sever(q.j, ctx.fx)) { Sfx.squelch(1); ctx.shake(.05); if (q.d.state === 'alive') { q.d.health -= 40; Sfx.scream(q.d.kit.sex, 1.6, .6); } } }
        return t < 1.4 || queued.length;
      },
    });
  }
  // ---------- Sniper Round: a heavy round that goes through and through ----------
  p_sniper(h, ray) {
    const ctx = this.ctx, cam = ctx.camera, dir = ray.direction.clone().normalize();
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    const muzzle = cam.position.clone().addScaledVector(right, .2).addScaledVector(up, -.15).addScaledVector(dir, .8);
    Sfx.shot(); Sfx.boom(.9); Sfx.thunder(); ctx.shake(.25); ctx.flash(muzzle, .3); ctx.hitStop(.07);
    const rc = new THREE.Raycaster(cam.position, dir, 0, 120); const hits = rc.intersectObjects(this.dummies.flatMap(o => o.proxies), false);
    const seen = new Set(); let end = cam.position.clone().addScaledVector(dir, 80), n = 0;
    for (const x of hits) {
      const d = x.object.userData.dummy, part = x.object.userData.part; if (seen.has(d) || n >= 3) continue; seen.add(d); n++; end = x.point.clone();
      const exit = x.point.clone().addScaledVector(dir, .25);
      d.wound(part, x.point, 'hole', 1.1, 5); ctx.fx.blood.spray(exit, dir, 140, 7, .45, 1.5); ctx.fx.blood.spray(x.point, dir.clone().negate(), 20, 2, .3);
      for (let g = 0; g < 4; g++) ctx.fx.gib(exit, dir.clone().multiplyScalar(rnd(4, 9)).add(new V(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), .015 + Math.random() * .025);
      const nm = d.PARTS[part].n;
      if (part === d.PIDX.head) { if (!d.headGone) d.explodeHead(ctx.fx, dir); }
      else if (/arm|hand|thigh|shin|foot/.test(nm)) { cutJoint(ctx, d, part); d.hit(part, dir.clone().multiplyScalar(30), x.point, 0); }
      else { d.hit(part, dir.clone().multiplyScalar(140), x.point, 85); d.addBleeder(part, exit, 10, true, dir); d.bloodVol -= 1; if (d.state === 'alive') d.knockDown(5); }
      ctx.attach && ctx.attach(d, part, x.point, 7);
    }
    const tr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(muzzle, end), 1, .01, 4, false), addMat(0xfff0c0, .9)); ctx.scene.add(tr);
    for (let k = 0; k < 30; k++) this.dark.add(muzzle.clone().lerp(end, Math.random()), new V(rnd(-.1, .1), rnd(0, .2), rnd(-.1, .1)), rnd(.6, 1.2), .04, .12, C(0x999999), C(0x555555), { a0: .25 });
    let t = 0; this.run({ real: true, update: dt => { t += dt; tr.material.opacity = .9 * (1 - t / .18); return t < .18; }, end: () => dispose(tr) });
  }
  // ---------- Twin Grapple: two cables yank you in, twin blades spin through the nape ----------
  p_grapple(h) {
    const ctx = this.ctx, cam = ctx.camera, d = h.object.userData.dummy; const from = cam.position.clone().add(new V(0, -.2, 0));
    const lines = new THREE.Group(); ctx.scene.add(lines); Sfx.whirr(.5); Sfx.tick();
    let t = 0, cut = false; const neck = () => jointPos(d, d.PIDX.head);
    const blade = new THREE.Mesh(new THREE.RingGeometry(.25, .32, 32, 1, 0, Math.PI * 1.6), addMat(0xd8f0ff, .9));
    this.run({
      update: dt => {
        t += dt; lines.children.forEach(dispose);
        const a = d.bodyPos(d.PIDX.uarm_l), b = d.bodyPos(d.PIDX.uarm_r), u = Math.min(1, t / .15);
        lines.add(bolt(from, from.clone().lerp(a, u), 0xcfd6e0, .006, .01, 4), bolt(from, from.clone().lerp(b, u), 0xcfd6e0, .006, .01, 4));
        if (t > .15 && t < .45) { for (const i of [0, 1, 2]) d.hit(i, from.clone().sub(d.bodyPos(i)).setY(1).normalize().multiplyScalar(2.6 * d.PARTS[i].m / 5), d.bodyPos(i), 0); if (Math.random() < .5) Sfx.whoosh(.4); }
        if (t > .35 && !blade.parent) { ctx.scene.add(blade); Sfx.whoosh(1.8); }
        if (blade.parent) { blade.position.copy(neck()); blade.rotation.set(rnd(-.3, .3), t * 30, Math.PI / 2 + rnd(-.2, .2)); blade.material.opacity = Math.max(0, .9 - (t - .55) * 4); for (let k = 0; k < 6; k++) this.add.add(neck(), new V(rnd(-2, 2), rnd(0, 1), rnd(-2, 2)), .2, .04, .01, C(0xffffff), C(0x80c0ff)); }
        if (!cut && t > .5) {
          cut = true; ctx.hitStop(.12, 'contrast(1.4) saturate(1.3)'); ctx.shake(.12);
          const back = d.bodyPos(d.PIDX.chest);
          if (!d.headGone && cutJoint(ctx, d, d.PIDX.head)) { d.hit(d.PIDX.head, new V(rnd(-2, 2), 5, rnd(-2, 2)), d.bodyPos(d.PIDX.head), 0); ctx.fx.blood.spray(neck(), new V(0, 1, 0), 160, 5, .5, 1.6); }
          else { d.wound(d.PIDX.chest, back, 'gash', 2.4, 8); ctx.fx.blood.spray(back, new V(0, .5, 0), 60, 3, .5); }
          d.wound(d.PIDX.chest, back.clone().add(new V(0, .15, 0)), 'gash', 2, 6);
        }
        return t < .8;
      }, end: () => { dispose(lines); dispose(blade); },
    });
  }
  // ---------- Blood Whip: lash them open, then pull the blood out of them ----------
  p_whip(h) {
    const ctx = this.ctx, cam = ctx.camera, d = h.object.userData.dummy;
    const from = cam.position.clone().addScaledVector(new V(1, 0, 0).applyQuaternion(cam.quaternion), .3).add(new V(0, -.25, 0));
    const whip = new THREE.Group(); ctx.scene.add(whip); const mat = new THREE.MeshStandardMaterial({ color: 0x7a0010, roughness: .12, metalness: .1, emissive: 0x300000 });
    let t = 0, lash = 0;
    this.run({
      update: dt => {
        t += dt; whip.children.forEach(m => m.geometry.dispose()); whip.clear();
        if (t < 1.5) {
          const ph = (t % .5) / .5, tgt = d.bodyPos([d.PIDX.chest, d.PIDX.belly, d.PIDX.head][Math.min(2, lash)]);
          const mid = from.clone().lerp(tgt, .5).add(new V(0, Math.sin(ph * Math.PI) * .9 - .2, 0)).addScaledVector(new V(1, 0, 0).applyQuaternion(cam.quaternion), Math.cos(ph * 6) * .5);
          const tip = from.clone().lerp(tgt, Math.min(1, ph * 2.2));
          whip.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, tip), 20, .022, 5, false), mat));
          for (let k = 0; k < 2; k++) ctx.fx.blood.spray(tip, new V(rnd(-1, 1), -.5, rnd(-1, 1)), 1, 1, .2);
          if (ph > .45 && lash < Math.floor(t / .5) + 1 && lash < 3) {
            lash++; const part = [d.PIDX.chest, d.PIDX.belly, d.PIDX.head][lash - 1], p = d.bodyPos(part);
            const sw = tip.clone().sub(from).normalize(); Sfx.crack(); Sfx.slice(); ctx.shake(.06); ctx.hitStop(.04);
            d.wound(part, p, 'gash', 2.2, 7); ctx.fx.blood.spray(p, sw, 60, 3.5, .4, 1.3); d.hit(part, sw.clone().multiplyScalar(40), p, 18);
            if (lash === 3 && d.state === 'alive') d.knockDown(5);
            if (d.state === 'alive') Sfx.scream(d.kit.sex, 1.4, .5);
          }
        } else if (t < 3.3) {
          // drain: rivers of blood leave every wound and stream to your hand
          for (let k = 0; k < 6; k++) { const p = d.bodyPos(Math.random() * 3 | 0); const v = from.clone().sub(p); const L = v.length(); this.dark.add(p, v.multiplyScalar(1 / .5), .5, .05, .03, C(0x8a0010), C(0x400005), { drag: 0, a0: 1, a1: .9 }); }
          d.bloodVol -= dt * 1.6; if (d.state === 'alive') { d.health -= dt * 25; d.stun = 1; }
          if (Math.random() < dt * 3) Sfx.squelch(.5);
          const orb = whip.children.length ? null : null;
        } else return false;
        return true;
      }, end: () => { whip.children.forEach(m => m.geometry.dispose()); ctx.scene.remove(whip); mat.dispose(); if (d.bloodVol < 1.6 && d.state !== 'dead') d.kill(); },
    });
  }
  // ---------- Sky Bolt: lightning out of a clear sky that chains person to person ----------
  p_skybolt(h, ray, ground) {
    const ctx = this.ctx; const at = (h ? h.point.clone() : (ground || new V())).clone();
    let first = h ? h.object.userData.dummy : null;
    if (!first) { let bd = 3; for (const d of this.dummies) { const r = d.bodyPos(0).setY(0).distanceTo(at.clone().setY(0)); if (r < bd) { bd = r; first = d; } } }
    const chain = []; if (first) chain.push(first);
    while (chain.length < 4) { const last = chain[chain.length - 1]; if (!last) break; let nx = null, bd = 4.5; for (const d of this.dummies) { if (chain.includes(d)) continue; const r = d.bodyPos(2).distanceTo(last.bodyPos(2)); if (r < bd) { bd = r; nx = d; } } if (!nx) break; chain.push(nx); }
    const strikeAt = first ? first.bodyPos(3) : at.setY(0);
    const g = new THREE.Group(); ctx.scene.add(g);
    const sky = strikeAt.clone().add(new V(rnd(-2, 2), 30, rnd(-2, 2)));
    Sfx.thunder(); Sfx.boom(1); ctx.shake(.3); ctx.flashScreen('brightness(2.2) contrast(1.4) saturate(.3)', .12); ctx.flash(strikeAt, 1);
    let t = 0;
    this.run({
      real: true, update: dt => {
        t += dt; g.children.forEach(dispose);
        if (t < .35) {
          g.add(bolt(sky, strikeAt, 0xe8f0ff, .05, 1.2, 26), bolt(sky, strikeAt, 0x8ab0ff, .14, 1.4, 20));
          for (let i = 1; i < chain.length; i++) g.add(bolt(chain[i - 1].bodyPos(2), chain[i].bodyPos(2), 0xbfe0ff, .025, .25, 10));
          for (const d of chain) for (let k = 0; k < 2; k++) { const i = Math.random() * d.PARTS.length | 0; d.hit(i, new V(rnd(-1, 1), rnd(0, 1.2), rnd(-1, 1)).multiplyScalar(8 * d.PARTS[i].m / 5), d.bodyPos(i), 0); }
        }
        return t < .4;
      }, end: () => dispose(g),
    });
    chain.forEach((d, n) => {
      const k = n === 0 ? 1 : .6;
      for (let i = 0; i < d.PARTS.length; i++) { if (Math.random() < .7 * k) d.paint.splat(i, d.bodyPos(i).add(new V(rnd(-.05, .05), rnd(-.05, .05), rnd(-.05, .05))), Math.random() < .5 ? 'char' : 'burn', rnd(1.2, 2.2)); }
      for (let s = 0; s < 40 * k; s++) this.dark.add(d.bodyPos(Math.random() * 16 | 0), new V(rnd(-.2, .2), rnd(.5, 1.5), rnd(-.2, .2)), rnd(1.5, 3), .08, .5, SMOKE[0], SMOKE[1], { a0: .45, drag: .8 });
      if (n === 0) { d.hit(2, new V(0, 60, 0), d.bodyPos(2), 100); if (!d.headGone && Math.random() < .35) d.explodeHead(ctx.fx, new V(0, 1, 0)); else d.kill(); if (Math.random() < .5) this.ignite(d, .7); }
      else { d.hit(2, new V(0, 20, 0), d.bodyPos(2), 45); if (d.state === 'alive') { d.knockDown(5); Sfx.scream(d.kit.sex, 2, .9); } }
      // shocked muscles jerk for a while
      let jt = 0; this.run({ update: dt => { jt += dt; if (Math.random() < .5) { const i = Math.random() * d.PARTS.length | 0; d.hit(i, new V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(3 * d.PARTS[i].m / 5), d.bodyPos(i), 0); } return jt < 1.6 * k; } });
    });
    if (!first) { this.explode(at.setY(.2), .5); }
  }
  // ---------- Frost Lock: ice swallows them whole, then they shatter ----------
  p_frost(h) {
    const ctx = this.ctx, d = h.object.userData.dummy; if (d.iced || d._decay) return;
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: .08, metalness: 0, transmission: .0, transparent: true, opacity: .55, emissive: 0x0a2a40, clearcoat: 1 });
    const shell = new THREE.Group(); ctx.scene.add(shell); const spikes = [];
    for (let i = 0; i < d.PARTS.length; i++) { if (d.gone && d.gone.has(i)) continue; for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(rnd(.06, .13), 0), ice); s.scale.set(1, rnd(1.4, 2.6), 1); s.userData = { i, off: new V(rnd(-.08, .08), rnd(-.08, .08), rnd(-.08, .08)), rot: new Q().setFromEuler(new THREE.Euler(rnd(0, 3), rnd(0, 3), rnd(0, 3))) }; shell.add(s); spikes.push(s); } }
    Sfx.crack(); Sfx._noise && Sfx.ctx && Sfx._noise(.8, 4000, .4, .3, 'highpass', 9000); if (d.state === 'alive') Sfx.scream(d.kit.sex, 1.3, .5);
    let t = 0, frozen = false, shattered = false;
    this.run({
      update: dt => {
        t += dt; d.frost = Math.min(1, t / .6);
        spikes.forEach((s, n) => { const show = t > (n / spikes.length) * .6; s.visible = show; if (!show) return; const p = d.bodyPos(s.userData.i), q = d.bodyQuat(s.userData.i); s.position.copy(s.userData.off).applyQuaternion(q).add(p); s.quaternion.copy(q).multiply(s.userData.rot); });
        for (let k = 0; k < 3; k++) this.add.add(d.bodyPos(Math.random() * 16 | 0), new V(rnd(-.3, .3), rnd(-.2, .4), rnd(-.3, .3)), .6, .05, .01, C(0xffffff), C(0x80d0ff), { a0: .7 });
        if (!frozen && t > .6) { frozen = true; Sfx.crack(); if (d.state !== 'dead') d.kill(); d.bleeders.length = 0; d.freezeBody(true); }
        if (!shattered && t > 2.4) {
          shattered = true; d.freezeBody(false); Sfx.crack(); Sfx.crack(); Sfx.boom(.5); ctx.shake(.15); ctx.flash(d.bodyPos(2), .3);
          const noBlood = { blood: { spray() {}, pool() {} }, gibs: false };
          for (let j = 1; j < d.PARTS.length; j++) if (!d.piece[j] && !(j === d.PIDX.head && d.headGone) && Math.random() < .8) { d.sever(j, noBlood); }
          d.bleeders.length = 0;
          for (let i = 0; i < d.PARTS.length; i++) d.hit(i, new V(rnd(-1, 1), rnd(.3, 1.4), rnd(-1, 1)).multiplyScalar(7 * d.PARTS[i].m / 5), d.bodyPos(i), 0);
          for (const s of spikes) { if (!s.visible) continue; ctx.fx.gib(s.position, new V(rnd(-3, 3), rnd(1, 5), rnd(-3, 3)), .02 + Math.random() * .03, ice); }
          for (let k = 0; k < 120; k++) this.add.add(d.bodyPos(Math.random() * 16 | 0), new V(rnd(-3, 3), rnd(0, 4), rnd(-3, 3)), rnd(.4, .9), .04, .01, C(0xffffff), C(0x60c0ff), { g: -6 });
          shell.visible = false;
        }
        return t < 2.6;
      }, end: () => { shell.traverse(x => x.geometry && x.geometry.dispose()); ctx.scene.remove(shell); },
    });
  }
  // ---------- Ground Slam: drive a fist into the floor; the shock throws everyone ----------
  p_slam(h, ray, ground) {
    const ctx = this.ctx, at = (h ? h.point : ground || new V()).clone().setY(0);
    const pl = ctx.player; if (pl && pl.state === 'alive' && pl.bodyPos(0).setY(0).distanceTo(at) > 12) at.copy(pl.bodyPos(0).setY(0)).addScaledVector(ray.direction.clone().setY(0).normalize(), 2);
    Sfx.boom(1.5); Sfx.thunder(); ctx.shake(.45); ctx.flash(at.clone().setY(.3), .6); ctx.hitStop(.08);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), new THREE.MeshBasicMaterial({ color: 0x0b0a09, transparent: true, opacity: .75, depthWrite: false })); crater.rotation.x = -Math.PI / 2; crater.position.copy(at).setY(.012); ctx.scene.add(crater);
    const cracks = new THREE.Group(); ctx.scene.add(cracks);
    for (let k = 0; k < 14; k++) { const a = rnd(0, 6.28), L = rnd(1.8, 4.5); const m = new THREE.Mesh(new THREE.PlaneGeometry(L, .05), new THREE.MeshBasicMaterial({ color: 0x0b0a09, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.rotation.z = a; m.position.copy(at).add(new V(Math.cos(a) * L / 2, .013, -Math.sin(a) * L / 2)); cracks.add(m); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .08, 6, 64), addMat(0xd8cbb0, .5)); ring.rotation.x = Math.PI / 2; ring.position.copy(at).setY(.15); ctx.scene.add(ring);
    for (let n = 0; n < 220; n++) { const a = rnd(0, 6.28); this.dark.add(at.clone().add(new V(Math.cos(a) * .8, .1, Math.sin(a) * .8)), new V(Math.cos(a) * rnd(3, 12), rnd(.5, 5), Math.sin(a) * rnd(3, 12)), rnd(.8, 1.8), .15, .9, C(0xa89c88), C(0x6e665a), { drag: 2, a0: .45, g: -2 }); }
    for (let n = 0; n < 16; n++) ctx.fx.gib(at.clone().setY(.1), new V(rnd(-4, 4), rnd(3, 8), rnd(-4, 4)), .03 + Math.random() * .05, this._rock || (this._rock = new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 1 })));
    for (const d of this.dummies) {
      const r0 = d.bodyPos(0).setY(0).distanceTo(at); if (r0 > 7) continue; const k = 1 - r0 / 7;
      for (let i = 0; i < d.PARTS.length; i++) { const p = d.bodyPos(i), v = p.clone().sub(at).setY(0); v.normalize(); v.y = 1.6; d.hit(i, v.multiplyScalar(70 * k * d.PARTS[i].m / 6), p, i === 0 ? 40 * k : 0); }
      if (r0 < 2.4) { for (const j of [d.PIDX.shin_l, d.PIDX.shin_r]) if (Math.random() < .7) d.breakBone(j, d.bodyPos(j)); d.wound(d.PIDX.foot_l, d.bodyPos(d.PIDX.foot_l), 'blood', 1.2, 2); }
      if (r0 < 1.1) { for (const j of [d.PIDX.foot_l, d.PIDX.foot_r]) cutJoint(ctx, d, j); ctx.fx.blood.spray(d.bodyPos(0), new V(0, 1, 0), 60, 3, .8); }
      if (d.state === 'alive') { d.knockDown(3 + k * 3); Sfx.scream(d.kit.sex, 1.2, .5); }
    }
    ctx.pushProps(at.clone().setY(.3), 70, 7);
    let t = 0; this.run({ update: dt => { t += dt; ring.scale.setScalar(1 + t * 22); ring.material.opacity = .5 * (1 - t / .5); crater.material.opacity = .75 * Math.min(1, (6 - t) / 2); cracks.children.forEach(m => m.material.opacity = .8 * Math.min(1, (6 - t) / 2)); return t < 6; }, end: () => { dispose(ring); dispose(crater); dispose(cracks); } });
  }
}
