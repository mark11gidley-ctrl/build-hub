// MEATSPACE 2: body and physics test bed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { World, loadJolt } from './world.js';
import { BodyKit, Dummy, PARTS, PIDX } from './body.js';
import { Blood, Sfx, makeGib, MAT } from './gore.js';
import { PowerSystem, POWERS } from './powers.js';
import { makePlay } from './play.js';
Dummy.prototype.PARTS = PARTS; Dummy.prototype.PIDX = PIDX;

const V = THREE.Vector3, Q = THREE.Quaternion;
const $ = s => document.querySelector(s);
const status = t => { $('#load').textContent = t; };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const PHONE = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(PHONE ? 1.5 : 2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1e24);
scene.fog = new THREE.Fog(0x1b1e24, 18, 45);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .55;

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .05, 200);
camera.position.set(1.9, 1.6, 3.1);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0); controls.enableDamping = true; controls.dampingFactor = .1;
controls.maxPolarAngle = Math.PI * .495; controls.minDistance = .6; controls.maxDistance = 25;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

const hemi = new THREE.HemisphereLight(0xcfd8e6, 0x2a2420, .6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1e0, 2.4);
sun.position.set(5, 9, 4); sun.castShadow = true;
sun.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
scene.add(sun);
const rim = new THREE.DirectionalLight(0x8fb4ff, .8); rim.position.set(-6, 4, -5); scene.add(rim);

// floor: concrete-like procedural texture
function floorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#6b6a68'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 90 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},${Math.random() * .25})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  g.strokeStyle = 'rgba(30,30,30,.55)'; g.lineWidth = 3; for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: .92, metalness: 0 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

// ---------- state ----------
let J, world, kits = [], dummies = [], balls = [], props = [], gibs = [];
const fx = {
  blood: null, gibs: true,
  gib(p, v, r, mat) {
    const id = world.addSphere(r, p, { dynamic: true, mass: .25 + r * 6, restitution: .05, friction: .9 });
    world.setVel(id, v);
    const m = makeGib(r); if (mat) m.material = mat; scene.add(m);
    world.owner.set(id.GetIndexAndSequenceNumber(), { kind: 'gib' });
    gibs.push({ id, mesh: m, t: 0 });
    if (gibs.length > 110) { const g = gibs.shift(); world.owner.delete(g.id.GetIndexAndSequenceNumber()); world.remove(g.id); scene.remove(g.mesh); }
  },
};
let play = null, powers, power = 'orb', brawl = false, hitStopT = 0, screenFxT = 0, shakeAmt = 0; const shakeOff = new V(); const pins = [];
let tool = 'grab', slow = 1, slowTarget = 1, paused = false, debugShapes = false;
const T0 = performance.now();
window.MS = { giveGun: d => giveGun(d), get play() { return play; }, get controls() { return controls; }, get powers() { return powers; }, setPower: id => pickPower(id), get dummies() { return dummies; }, get world() { return world; }, get camera() { return camera; }, get balls() { return balls; }, PARTS, PIDX, ready: false, errors: [], stepMs: 0 };
addEventListener('error', e => MS.errors.push(String(e.message)));

// ---------- load ----------
async function boot() {
  status('Loading physics…');
  J = await loadJolt(window.JOLT_BASE || './lib/');
  world = new World(J, scene);
  world.fx = fx; fx.blood = new Blood(scene);
  powers = new PowerSystem({
    THREE, scene, get camera() { return play && play.on ? play.eye : camera; }, world, J, fx, dummies: () => play && play.on ? dummies.filter(x => x !== play.d) : dummies,
    shake: a => { shakeAmt = Math.max(shakeAmt, a); },
    flash: (p, s) => flash(p, s),
    hitStop: (t, f) => { hitStopT = Math.max(hitStopT, t); if (f) flashScreen(f, t); },
    flashScreen: (f, t) => flashScreen(f, t),
    toast: m => toast(m),
    cast: (o, d, far) => { const rc = new THREE.Raycaster(o, d, 0, far); return rc.intersectObjects(dummies.filter(x => !(play && play.on && x === play.d)).flatMap(x => x.proxies), false)[0] || null; },
    attach: (d, part, p, max) => attach(d, part, p, max),
    removeDummy: d => { const i = dummies.indexOf(d); if (i >= 0) { dummies.splice(i, 1); d.remove(); } },
    pushProps: (at, k, r, dir) => pushProps(at, k, r, dir),
    origin: () => play && play.on && play.d ? play.d.bodyPos(0).setY(0) : controls.target.clone().setY(0),
    get player() { return play && play.on ? play.d : null; },
  });
  play = makePlay({
    scene, camera, controls, renderer, PIDX, PARTS, fx, Sfx, POWERS, powers,
    dummies: () => dummies, spawn: (s, at) => spawn(s, at), giveGun: (d, f) => giveGun(d, f), mountInHand: (d, g, off) => mountInHand(d, g),
    getPower: () => power, setPower: id => pickPower(id), toast: m => toast(m), unlock: () => Sfx.unlock(),
    flash: (p, s) => flash(p, s), shake: a => { shakeAmt = Math.max(shakeAmt, a); }, hitStop: (t, f) => { hitStopT = Math.max(hitStopT, t); if (f) flashScreen(f, t); },
    tracer: (a, b) => tracer(a, b), bulletHit: (h, dir, from) => bulletHit(h, dir, from),
    sever: (o, j) => { const ok = o.sever(j, fx); if (ok) { Sfx.slice(); Sfx.squelch(1.2); } return ok; },
    openPowers: () => { pw.classList.toggle('open'); document.body.classList.remove('menu'); },
    openMenu: () => { document.body.classList.toggle('menu'); pw.classList.remove('open'); },
  });
  world.addBox(new V(40, .5, 40), new V(0, -.5, 0), { friction: .9 });
  // a few props to knock people into
  addProp(new V(.45, .45, .45), new V(-2.2, .45, -1.2), 40, 0x7a5a3a);
  addProp(new V(.3, .3, .3), new V(-2.2, 1.2, -1.2), 15, 0x8a6a46);
  addProp(new V(1.6, .5, .3), new V(2.5, .5, -2.5), 0, 0x4a4d52);
  status('Loading bodies…');
  const L = new GLTFLoader();
  const ld = u => L.loadAsync('./assets/' + u);
  const [male, female, anim, parted, beard, buzzed, long, buns] = await Promise.all(
    ['male.json', 'female.json', 'anims.json', 'hair_parted.json', 'hair_beard.json', 'hair_buzzed.json', 'hair_long.json', 'hair_buns.json'].map(ld));
  const mk = (g, hs, sex, hc) => new BodyKit({ scene: SkeletonUtils.clone(g.scene) }, hs.map(h => ({ scene: SkeletonUtils.clone(h.scene) })), anim, sex, hc);
  kits = [mk(male, [parted, beard], 'm', 0x3a2616), mk(male, [buzzed], 'm', 0x15110e), mk(female, [long], 'f', 0x6b3a1f), mk(female, [buns], 'f', 0xb8945c)];
  status('');
  spawn('m', new V(-.6, 0, 0)); spawn('f', new V(.7, 0, .2));
  MS.ready = true; if (location.hash === "#pause") paused = true;
}
function addProp(h, p, mass, color) {
  const id = world.addBox(h, p, mass ? { dynamic: true, mass } : {});
  const m = new THREE.Mesh(new THREE.BoxGeometry(h.x * 2, h.y * 2, h.z * 2), new THREE.MeshStandardMaterial({ color, roughness: .8 }));
  m.castShadow = m.receiveShadow = true; m.position.copy(p); scene.add(m);
  props.push({ id, mesh: m, dyn: !!mass });
}
let kitTurn = { m: 0, f: 0 };
const TONES = [[1, 1, 1], [1, .97, .95], [.93, .84, .76], [.8, .65, .53], [.62, .47, .37], [.47, .35, .27]];
function spawn(sex, at) {
  const pool = kits.filter(k => k.sex === sex); const k = pool[kitTurn[sex]++ % pool.length];
  const p = at || new V((Math.random() - .5) * 4, 0, (Math.random() - .5) * 3);
  const d = new Dummy(world, k, p, Math.random() * Math.PI * 2 - Math.PI);
  d.paint.tone = TONES[Math.random() * TONES.length | 0]; d.paint.tint(0);
  d.setMode(walkAll ? 'walk' : 'idle');
  d.proxies.forEach(m => m.visible = debugShapes);
  dummies.push(d); return d;
}
function resetAll() {
  dummies.forEach(d => d.remove()); dummies = [];
  (window._droppedGuns || []).forEach(m => m.removeFromParent()); window._droppedGuns = [];
  balls.forEach(b => { world.remove(b.id); scene.remove(b.mesh); }); balls = [];
  gibs.forEach(g => { world.owner.delete(g.id.GetIndexAndSequenceNumber()); world.remove(g.id); scene.remove(g.mesh); }); gibs = [];
  fx.blood.clear(); powers.clear(); pins.splice(0).forEach(p => p.release()); hitStopT = 0;
  spawn('m', new V(-.6, 0, 0)); spawn('f', new V(.7, 0, .2));
}

// ---------- input ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(dummies.flatMap(d => d.proxies), false);
  return hits[0] || null;
}
let grab = null; // {d, part, anchor, con, plane, target}
const plane = new THREE.Plane();
function startGrab(h) {
  const d = h.object.userData.dummy, part = h.object.userData.part;
  const p = h.point.clone();
  const anchor = world.addSphere(.02, p, { kinematic: true, layer: 2 });
  const cs = new J.PointConstraintSettings(); cs.mSpace = J.EConstraintSpace_WorldSpace;
  cs.mPoint1 = cs.mPoint2 = new J.RVec3(p.x, p.y, p.z);
  const con = world.bi.CreateConstraint(cs, anchor, d.ids[part]); J.destroy(cs);
  world.ps.AddConstraint(con);
  plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V()).negate(), p);
  grab = { d, part, anchor, con, target: p.clone(), cur: p.clone() };
  d.grabbed(part);
}
function endGrab() {
  if (!grab) return;
  world.ps.RemoveConstraint(grab.con); world.remove(grab.anchor);
  grab.d.released(); grab = null;
}
let downAt = null, stroke = null, sawing = null;
const BLADES = { knife: 1, cleaver: 1 };
function nearBody(ev) {
  const r = renderer.domElement.getBoundingClientRect(); let best = 1e9;
  for (const d of dummies) for (let i = 0; i < PARTS.length; i++) { const p = d.bodyPos(i).project(camera); const x = (p.x + 1) / 2 * r.width + r.left, y = (1 - p.y) / 2 * r.height + r.top; best = Math.min(best, Math.hypot(x - ev.clientX, y - ev.clientY)); }
  return best < 70;
}
renderer.domElement.addEventListener('pointerdown', ev => {
  Sfx.unlock();
  if (!MS.ready || ev.button > 0) return;
  if (play && play.on) { downAt = null; return; } // while you play, the screen is your stick and camera, not the sandbox tools
  const h = pick(ev);
  downAt = { x: ev.clientX, y: ev.clientY, t: performance.now(), h, ray: ray.ray.clone() };
  if (powers.overclock > 0 && h) { controls.enabled = false; return; }
  if (tool === 'power') {
    const P = POWERS.find(x => x.id === power);
    if (powers.overclock > 0 && h) controls.enabled = false;
    else if (P.mode === 'drag' && (P.id === 'grav' ? h : (h || nearBody(ev)))) { controls.enabled = false; sawing = { x: ev.clientX, y: ev.clientY, id: P.id }; powers.dragStart(P.id, h, ray.ray); }
    else if (h) controls.enabled = false;
    return;
  }
  if (tool === 'grab' && h) { controls.enabled = false; startGrab(h); }
  else if (tool === 'ball') { throwBall(ev); }
  else if (BLADES[tool] && (h || nearBody(ev))) { controls.enabled = false; stroke = { x: ev.clientX, y: ev.clientY, t: performance.now(), cuts: 0, lastPaint: null }; if (h) strokeHit(h, 0); }
  else if (h) { controls.enabled = false; }
});
function strokeHit(h, speed) {
  const d = h.object.userData.dummy, part = h.object.userData.part;
  if (tool === 'knife') {
    if (stroke.lastPaint && stroke.lastPaint.distanceTo(h.point) < .05) return;
    stroke.lastPaint = h.point.clone();
    d.wound(part, h.point, Math.random() < .3 ? 'gash' : 'cut', 1, 2.2);
    fx.blood.spray(h.point, ray.ray.direction.clone().negate(), 10, 1.4, .6);
    d.hit(part, ray.ray.direction.clone().multiplyScalar(6), h.point, 7); Sfx.slice();
  } else if (tool === 'cleaver' && speed > 500 && stroke.cuts < 2) {
    // cut the joint closest to where the blade went through
    let best = null, bd = 1e9;
    const cands = [part, ...PARTS.map((p, j) => j).filter(j => PARTS[j].p === part)].filter(j => j > 0 && !d.piece[j]);
    for (const j of cands) { const r = d.bodyPos(j).distanceTo(h.point); if (r < bd) { bd = r; best = j; } }
    if (best && bd < .38 && d.sever(best, fx)) { stroke.cuts++; d.wound(PARTS[best].p, h.point, 'gash', 1.3); d.hit(best, ray.ray.direction.clone().multiplyScalar(12), h.point, 0); }
    else if (!best || bd >= .38) { d.wound(part, h.point, 'gash', 1.4, 4); fx.blood.spray(h.point, ray.ray.direction.clone().negate(), 25, 2, .6); Sfx.slice(); d.hit(part, ray.ray.direction.clone().multiplyScalar(20), h.point, 25); stroke.cuts++; }
  }
}
addEventListener('pointermove', ev => {
  if (sawing) { sawing.x = ev.clientX; sawing.y = ev.clientY; return; }
  if (stroke) {
    const now = performance.now(), dt = Math.max(1, now - stroke.t), sp = Math.hypot(ev.clientX - stroke.x, ev.clientY - stroke.y) / dt * 1000;
    stroke.x = ev.clientX; stroke.y = ev.clientY; stroke.t = now;
    const h = pick(ev); if (h) strokeHit(h, sp);
    return;
  }
  if (!grab) return;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new V(); if (ray.ray.intersectPlane(plane, p)) { p.y = Math.max(.05, p.y); grab.target.copy(p); }
});
addEventListener('pointerup', ev => {
  if (grab) endGrab();
  if (sawing) { powers.dragEnd(sawing.id); sawing = null; downAt = null; controls.enabled = true; return; }
  if (play && play.on) { downAt = null; return; }
  if (powers.overclock > 0 && downAt && downAt.h && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) < 25) { powers.slash(downAt.h, downAt.ray); downAt = null; controls.enabled = true; return; }
  if (tool === 'power' && downAt && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) < 25) {
    const P = POWERS.find(x => x.id === power), r = downAt.ray;
    const g = new V(); if (!r.intersectPlane(new THREE.Plane(new V(0, 1, 0), 0), g) || g.distanceTo(r.origin) > 25) g.copy(r.origin).addScaledVector(r.direction, 8).setY(0);
    ray.ray.copy(r);
    if (P.mode === 'target' && downAt.h) powers.use(power, downAt.h, r, g);
    else if (P.mode === 'aim') powers.use(power, downAt.h, r, g);
    else if (P.mode === 'target') toast('Tap a person for ' + P.name);
    downAt = null; controls.enabled = true; return;
  }
  const wasStroke = !!stroke; stroke = null;
  if (!wasStroke && downAt && downAt.h && tool !== 'grab' && tool !== 'ball') {
    const moved = Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y);
    if (moved < 25) useTool(downAt.h);
  }
  downAt = null; controls.enabled = true;
});
function useTool(h) {
  const d = h.object.userData.dummy, part = h.object.userData.part;
  const dir = ray.ray.direction.clone(); dir.y = Math.max(dir.y, -.2); dir.normalize();
  if (tool === 'punch') {
    d.hit(part, dir.clone().multiplyScalar(70), h.point, 14); flash(h.point, .12); Sfx.punch(); d.paint.splat(part, h.point, 'bruise', 1.5);
    hitStopT = Math.max(hitStopT, .06); shakeAmt = Math.max(shakeAmt, .07);
    if (part === PIDX.head) { d.wound(part, h.point, 'blood', .8, .8); fx.blood.spray(h.point, dir.clone().setY(.3), 16, 2, .5); if (d.state === 'alive' && Math.random() < .3) d.knockDown(2.5); }
    else if (part === PIDX.belly && d.state === 'alive' && Math.random() < .4) { d.play('Hit_Chest', .05, false, 1.3); Sfx.groan(d.kit.sex); }
  }
  else if (tool === 'shove') { dir.y = .15; d.hit(part, dir.normalize().multiplyScalar(160), h.point, 4); flash(h.point, .2); Sfx.punch(); }
  else if (tool === 'gun') shoot(h);
  else if (tool === 'hammer') {
    const down = d.state !== 'alive';
    if (part === PIDX.head && down && !d.headGone) { d.explodeHead(fx, dir.clone().negate().setY(.6)); return; }
    d.hit(part, dir.clone().multiplyScalar(140), h.point, 32); flash(h.point, .18); Sfx.thud(100); Sfx.crack(); hitStopT = Math.max(hitStopT, .1); shakeAmt = Math.max(shakeAmt, .16);
    if (part === PIDX.head) { for (let i = 0; i < 3; i++) fx.gib(h.point, dir.clone().negate().multiplyScalar(2).add(new THREE.Vector3(Math.random() - .5, Math.random() * 2, Math.random() - .5)), .008 + Math.random() * .006, MAT.tooth || null); if (d.state === 'alive') d.knockDown(4); }
    d.paint.splat(part, h.point, 'bruise', 2); if (part !== PIDX.head && part > 3) d.breakBone(part, h.point);
    else { d.wound(part, h.point, 'blood', 1.4, 1.5); fx.blood.spray(h.point, dir.clone().negate(), 20, 1.5, .7); }
  }
  else if (tool === 'knife') { d.wound(part, h.point, 'hole', .8, 3.5); d.hit(part, dir.multiplyScalar(10), h.point, 22); fx.blood.spray(h.point, dir.clone().negate(), 22, 1.6, .5); Sfx.squelch(.9); hitStopT = Math.max(hitStopT, .035); if (part === PIDX.belly || part === PIDX.chest) d.addBleeder(part, h.point, 3, Math.random() < .25); }
  else if (tool === 'heal') { d.revive(); }
}
function shoot(h) {
  const d = h.object.userData.dummy, part = h.object.userData.part, dir = ray.ray.direction.clone();
  Sfx.shot(); flash(h.point, .05);
  d.wound(part, h.point, 'hole', .7, 3);
  // exit wound on the far side of the same body part
  const back = new THREE.Raycaster(h.point.clone().addScaledVector(dir, .6), dir.clone().negate(), 0, .6);
  const ex = back.intersectObject(h.object, false)[0];
  if (ex) { d.wound(part, ex.point, 'hole', 1.1, 3.5); fx.blood.spray(ex.point, dir, 45, 4.5, .25, 1.1); }
  fx.blood.spray(h.point, dir.clone().negate(), 8, 1.2, .4);
  d.hit(part, dir.clone().multiplyScalar(part === PIDX.head ? 30 : 22), h.point, part === PIDX.head ? 200 : part === PIDX.chest ? 45 : 22);
  if (part === PIDX.head) { d.bloodVol -= .3; fx.blood.spray(ex ? ex.point : h.point, dir, 60, 5, .35, 1.3); }
}
function throwBall(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const start = camera.position.clone().addScaledVector(ray.ray.direction, .6);
  const id = world.addSphere(.11, start, { dynamic: true, mass: 4, restitution: .35, friction: .5 });
  world.setVel(id, ray.ray.direction.clone().multiplyScalar(24));
  const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 24, 16), new THREE.MeshStandardMaterial({ color: 0x9a1b1b, roughness: .35, metalness: .1 }));
  m.castShadow = true; scene.add(m);
  balls.push({ id, mesh: m, born: performance.now(), hitT: 0 }); world.owner.set(id.GetIndexAndSequenceNumber(), { kind: 'ball' });
  if (balls.length > 25) { const b = balls.shift(); world.remove(b.id); scene.remove(b.mesh); }
}
// hit flash
const flashes = [];
function flash(p, s) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false }));
  m.position.copy(p); scene.add(m); flashes.push({ m, t: 0 });
}

function flashScreen(f, t) { renderer.domElement.style.filter = f; screenFxT = Math.max(screenFxT, t); }
let toastT = 0; function toast(m) { status(m); toastT = 3; }
function attach(d, part, p, max = 7) {
  const anchor = world.addSphere(.02, p, { kinematic: true, layer: 2 });
  const cs = new J.PointConstraintSettings(); cs.mSpace = J.EConstraintSpace_WorldSpace;
  cs.mPoint1 = cs.mPoint2 = new J.RVec3(p.x, p.y, p.z);
  const con = world.bi.CreateConstraint(cs, anchor, d.ids[part]); J.destroy(cs); world.ps.AddConstraint(con);
  d.grabbed(part);
  const pin = { max, cur: p.clone(), target: p.clone(), anchor, con, d, to(q) { this.target.copy(q); }, release() { if (!this.con) return; world.ps.RemoveConstraint(this.con); world.remove(this.anchor); this.con = null; d.released(); const i = pins.indexOf(this); if (i >= 0) pins.splice(i, 1); } };
  pins.push(pin); return pin;
}
function pushProps(at, k, r, dir) {
  const all = [...props.filter(p => p.dyn), ...balls, ...gibs];
  for (const o of all) { const p = world.pos(o.id), v = p.clone().sub(at), dd = v.length(); if (dd > r) continue; if (dir && v.clone().normalize().dot(dir) < .7) continue; v.normalize(); v.y += .4; world.setVel(o.id, world.vel(o.id).addScaledVector(v.normalize(), k * (1 - dd / r) * (o.mesh.geometry.type === 'BoxGeometry' ? .4 : 1))); world.bi.ActivateBody(o.id); }
}
// people who fight: brawl mode, shadows, and anyone hit by a brawler hits back
function brains(dt) {
  for (const d of dummies) {
    if (d.player) continue;
    // legs gone: drag themselves along the floor
    if (d.state === 'down' && !d.canStand && d.health > 15 && d.bloodVol > 2.2 && d.held === undefined && !d.burn) {
      d._crawlT = (d._crawlT || 0) + dt;
      if (d._crawlT > 1.5 && d.curName !== 'Swim_Fwd_Loop') { d.play('Swim_Fwd_Loop', .4, true, .65); d.setMuscle(.4); }
      if (d.curName === 'Swim_Fwd_Loop') {
        d._pull = (d._pull || 0) + dt;
        if (d._pull > .95) { d._pull = 0; const fw = new V(0, 1, 0).applyQuaternion(d.bodyQuat(2)); fw.y = 0; if (fw.lengthSq() > .05) { fw.normalize(); d.hit(2, fw.multiplyScalar(16).setY(2), d.bodyPos(2), 0); d.hit(0, fw.multiplyScalar(.5), d.bodyPos(0), 0); } if (Math.random() < .4) Sfx.groan(d.kit.sex); }
      }
    } else d._crawlT = 0;
    // hurt and lying there: moaning, now and then a cry
    if (d.state === 'down' && d.health > 0 && !d.shadow && d.held === undefined && !d.burn && Math.random() < dt * (d.health < 40 ? .5 : .2)) (d.bleeders.length > 2 && Math.random() < .3 ? Sfx.scream(d.kit.sex, .6, .8) : Sfx.groan(d.kit.sex));
    if (d.state !== 'alive') { if (d.gun && d.state === 'dead' && !d.gunDropped) dropGun(d); continue; }
    // badly hurt: hands up at whoever is closest and fighting
    if (d.health < 35 && !d.shadow) { for (const o of dummies) if (o !== d && o._fighting && o.state === 'alive') { const v = d.bodyPos(PIDX.head).sub(o.bodyPos(PIDX.chest)); if (v.length() < 2.6 && Math.random() < dt * 3) { d.guardFrom(v); break; } } }
    if (d.flee > 0 || d.burn) continue;
    let foe = d.foe;
    if (foe && (foe.state === 'dead' || !dummies.includes(foe) || (foe.state === 'down' && !d.shadow && Math.random() < dt * .5))) foe = d.foe = null;
    if (!foe && (d.shadow || brawl)) {
      let best = 12; for (const o of dummies) if (o !== d && o.state !== 'dead' && !(d.shadow && o.shadow)) { const r = o.bodyPos(0).distanceTo(d.bodyPos(0)) + (o.state === 'down' ? 6 : 0); if (r < best) { best = r; foe = o; } }
      d.foe = foe;
    }
    if (!foe) { if (d._fighting) { d._fighting = false; d.setMode(walkAll ? 'walk' : 'idle', true); } continue; }
    d._fighting = true;
    const to = foe.bodyPos(0).sub(d.bodyPos(0)); to.y = 0; const dist = to.length();
    let dy = Math.atan2(to.x, to.z) - d.yaw; dy = ((dy + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    d.yaw += dy * Math.min(1, dt * 6);
    if (d.stun > 0) continue;
    d._atk = Math.max(0, (d._atk || 0) - dt);
    if (d.gun && !d.gunDropped && gunBrain(d, foe, dist, dy, dt)) continue;
    const punching = /Punch_(Jab|Cross)/.test(d.curName) && d._atk > .3;
    if (dist > (foe.state === 'down' ? .7 : 1.0) && !punching) { d.mode = 'walk'; d.speed = (d.shadow ? 2.3 : 2.6) * (d.health < 45 ? .55 : 1); if (d.curName !== 'Jog_Fwd_Loop') d.play('Jog_Fwd_Loop', .25, true, 1); }
    else {
      d.speed = 0; if (!punching && d.curName !== 'Punch_Enter') d.play('Punch_Enter', .2, false, 1);
      if (foe.state === 'down' && !d.shadow) { if (d.curName !== 'Punch_Enter') d.play('Punch_Enter', .3, false, 1); continue; }
      if (d._atk <= 0 && Math.abs(dy) < .6) {
        const c = Math.random() < .55 ? 'Punch_Jab' : 'Punch_Cross'; d.play(c, .08, false, 1.3); d._atk = .7 + Math.random() * .6; if (Math.random() < .3) Sfx.groan(d.kit.sex);
        d.later(.2, () => {
          if (d.state !== 'alive' || foe.state === 'dead') return;
          const hands = [d.bodyPos(PIDX.hand_l), d.bodyPos(PIDX.hand_r)];
          for (const part of [PIDX.head, PIDX.chest, PIDX.belly]) {
            const fp = foe.bodyPos(part); const hd = hands.reduce((a, h) => Math.min(a, h.distanceTo(fp)), 9);
            if (hd < .38 || (foe.state === 'down' && part === PIDX.chest && hd < .55)) {
              const dir = fp.clone().sub(d.bodyPos(PIDX.chest)).setY(0).normalize().setY(.15);
              const k = (d.shadow ? 1.35 : 1) * (part === PIDX.head ? 20 + Math.random() * 18 : 26);
              foe.hit(part, dir.multiplyScalar(k), fp, part === PIDX.head ? 11 : 8); foe.paint.splat(part, fp, 'bruise', 1.3); Sfx.punch(); flash(fp, .06); if (foe.player) { hitStopT = Math.max(hitStopT, .045); shakeAmt = Math.max(shakeAmt, .09); }
              if (part === PIDX.head && Math.random() < .35) { foe.wound(part, fp, 'blood', .7, .6); fx.blood.spray(fp, dir, 8, 1.5, .5); }
              if (!foe.foe && !foe.shadow) foe.foe = d; break;
            }
          }
        });
      }
    }
  }
}
// pistols: some brawlers carry one and keep their distance
const GUN_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: .7, roughness: .35 });
function giveGun(d, force) {
  if (d.gun || (d.shadow && !force)) return; const g = new THREE.Group();
  const slide = new THREE.Mesh(new THREE.BoxGeometry(.028, .032, .17), GUN_MAT); slide.position.z = .05; g.add(slide);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(.026, .09, .035), GUN_MAT); grip.position.set(0, -.045, -.015); grip.rotation.x = .25; g.add(grip);
  mountInHand(d, g);
  d.gun = { mesh: g, ammo: force ? 12 : 9, cd: .6 + Math.random() };
}
// in the right hand, pointing along the fingers
// worked out from the rest pose: barrel along the fingers, top of the slide on the thumb side, grip in the palm
function mountInHand(d, g) {
  const k = d.kit, RP = k.restWorldP, RQ = k.restWorldQ, hb = d.bones.hand_r;
  const hp = RP.hand_r, barrel = RP.middle_01_r.clone().sub(hp).normalize();
  const up = new V(0, 0, 1).addScaledVector(barrel, -barrel.z).normalize(), side = new V().crossVectors(up, barrel).normalize();
  const gq = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, barrel));
  const palm = hp.clone().addScaledVector(barrel, .075).add(new V(0, -.012, 0));
  const origin = palm.clone().sub(new V(0, -.045, -.015).applyQuaternion(gq));
  const iq = RQ.hand_r.clone().invert();
  hb.add(g); g.position.copy(origin.sub(hp).applyQuaternion(iq)); g.quaternion.copy(iq.multiply(gq));
  return g;
}
function dropGun(d) {
  d.gunDropped = true; const m = d.gun.mesh; const p = m.getWorldPosition(new V()); m.removeFromParent(); m.scale.setScalar(1); m.position.copy(p); m.rotation.set(Math.PI / 2, Math.random() * 6, 0); m.position.y = .02; scene.add(m);
  (window._droppedGuns = window._droppedGuns || []).push(m);
}
function gunBrain(d, foe, dist, dy, dt) {
  const g = d.gun; g.cd -= dt;
  if (dist > 9 || foe.state === 'dead') return false; // too far: walk in like anyone else
  if (dist < 1.4) return false; // too close to aim: fists
  d.speed = 0; d.mode = 'idle';
  if (/Pistol_Reload/.test(d.curName)) return true;
  if (g.ammo <= 0) { d.play('Pistol_Reload', .15, false, 1.1); g.ammo = 9; g.cd = 1.8; Sfx.tick(); return true; }
  if (!/Pistol_(Aim|Shoot)/.test(d.curName)) d.play('Pistol_Aim_Neutral', .2, true, 1);
  if (g.cd <= 0 && Math.abs(dy) < .35) {
    g.cd = .45 + Math.random() * .8; g.ammo--;
    d.play('Pistol_Shoot', .05, false, 1.4); d.later(.35, () => { if (d.state === 'alive' && d.curName === 'Pistol_Shoot') d.play('Pistol_Aim_Neutral', .15, true, 1); });
    const muz = g.mesh.localToWorld(new V(0, .01, .15));
    const aimPart = Math.random() < .25 ? PIDX.head : Math.random() < .5 ? PIDX.chest : PIDX.belly;
    const tgt = foe.bodyPos(aimPart); const spread = .05 + dist * .012 + (d.health < 45 ? .04 : 0) + (d.stun > 0 ? .1 : 0);
    const dir = tgt.sub(muz).normalize().add(new V((Math.random() - .5) * spread, (Math.random() - .5) * spread, (Math.random() - .5) * spread)).normalize();
    Sfx.shot(); flash(muz, .05);
    const rc = new THREE.Raycaster(muz, dir, .05, 30);
    const h = rc.intersectObjects(dummies.filter(o => o !== d).flatMap(o => o.proxies), false)[0];
    const end = h ? h.point : muz.clone().addScaledVector(dir, 25);
    tracer(muz, end);
    if (h) bulletHit(h, dir, d);
    return true;
  }
  return true;
}
function bulletHit(h, dir, from) {
  const t = h.object.userData.dummy, part = h.object.userData.part;
  t.wound(part, h.point, 'hole', .7, 3);
  const back = new THREE.Raycaster(h.point.clone().addScaledVector(dir, .6), dir.clone().negate(), 0, .6);
  const ex = back.intersectObject(h.object, false)[0];
  if (ex) { t.wound(part, ex.point, 'hole', 1.1, 3.5); fx.blood.spray(ex.point, dir, 40, 4.5, .25, 1.1); }
  fx.blood.spray(h.point, dir.clone().negate(), 8, 1.2, .4);
  t.hit(part, dir.clone().multiplyScalar(part === PIDX.head ? 30 : 22), h.point, part === PIDX.head ? 200 : part === PIDX.chest ? 40 : 20);
  if (part === PIDX.head) { t.bloodVol -= .3; fx.blood.spray(ex ? ex.point : h.point, dir, 60, 5, .35, 1.3); }
  if (from && t.state === 'alive' && !t.foe && !t.shadow) t.foe = from;
}
const tracers = [];
function tracer(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .8 })); scene.add(l); tracers.push({ l, t: 0 });
}
// voices
{
  const P = Dummy.prototype, o = { hurt: P.hurt, knockDown: P.knockDown, sever: P.sever, kill: P.kill };
  P.hurt = function (part, point, mag) { if (this.state === 'alive' && !this.shadow) (mag > 28 ? Sfx.scream(this.kit.sex, mag / 70, .45) : Sfx.groan(this.kit.sex)); return o.hurt.call(this, part, point, mag); };
  P.knockDown = function (t) { if (this.state === 'alive') Sfx.groan(this.kit.sex); return o.knockDown.call(this, t); };
  P.sever = function (part, fx2, opts) { const r = o.sever.call(this, part, fx2, opts); if (r && this.state !== 'dead' && !this.shadow) Sfx.scream(this.kit.sex, 2, 1.2); return r; };
  P.kill = function () { if (this.state !== 'dead' && !this.headGone) Sfx.groan(this.kit.sex); return o.kill.call(this); };
}
// ---------- UI ----------
const TOOLS = [['grab', 'Grab'], ['punch', 'Punch'], ['shove', 'Shove'], ['gun', 'Gun'], ['knife', 'Knife'], ['cleaver', 'Cleaver'], ['hammer', 'Hammer'], ['ball', 'Ball'], ['heal', 'Revive']];
const tb = $('#tools');
const pw = $('#pw');
function pickPower(id) {
  Sfx.unlock();
  const P = POWERS.find(x => x.id === id); if (!P) return;
  pw.classList.remove('open');
  if (P.mode === 'now') { powers.use(id); toast(P.name + ': ' + P.info); return; }
  power = id; tool = 'power'; pbtn.textContent = P.name;
  document.querySelectorAll('#tools button').forEach(x => x.classList.toggle('on', x === pbtn));
  toast(P.name + ': ' + P.info);
}
for (const P of POWERS) { const b = document.createElement('button'); b.className = 'pw'; b.innerHTML = `<i>${P.tag}</i><b>${P.name}</b><span>${P.info}</span>`; b.onclick = () => pickPower(P.id); pw.appendChild(b); }
let pbtn;
for (const [id, label] of TOOLS) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.tool = id;
  b.onclick = () => { tool = id; document.querySelectorAll('#tools button').forEach(x => x.classList.toggle('on', x.dataset.tool === id)); };
  if (id === tool) b.classList.add('on'); tb.appendChild(b);
}
pbtn = document.createElement('button'); pbtn.textContent = 'Powers'; pbtn.className = 'pbtn'; pbtn.onclick = () => pw.classList.toggle('open'); tb.appendChild(pbtn);
tb.querySelectorAll('button[data-tool]').forEach(b => b.addEventListener('click', () => { pw.classList.remove('open'); pbtn.classList.remove('on'); }));
let walkAll = false;
const act = {
  man: () => MS.ready && spawn('m'), woman: () => MS.ready && spawn('f'),
  walk: e => { walkAll = !walkAll; e.target.classList.toggle('on', walkAll); dummies.forEach(d => d.state === 'alive' && !d.player && d.setMode(walkAll ? 'walk' : 'idle')); },
  slow: e => { slowTarget = slowTarget === 1 ? .25 : 1; e.target.classList.toggle('on', slowTarget < 1); },
  shapes: e => { debugShapes = !debugShapes; e.target.classList.toggle('on', debugShapes); dummies.forEach(d => d.proxies.forEach(m => m.visible = debugShapes)); },
  reset: () => { if (!MS.ready) return; if (play.on) play.stop(); resetAll(); },
  play: () => MS.ready && play.start(),
  brawl: e => { brawl = !brawl; e.target.classList.toggle('on', brawl); if (!brawl) dummies.forEach(d => { if (!d.shadow) d.foe = null; }); else dummies.forEach(d => { if (d._armChk === undefined) { d._armChk = 1; if (Math.random() < .3) giveGun(d); } }); },
  guns: e => { dummies.forEach(d => d.state === 'alive' && !d.player && giveGun(d)); if (!brawl) act.brawl({ target: $('[data-act=brawl]') }); toast('Everyone standing has a pistol now'); },
  crowd: () => { if (!MS.ready) return; const n = Math.min(4, 10 - dummies.length); if (n <= 0) return toast('That is a full room (10 people)'); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1.5 + Math.random() * 3; const d = spawn(Math.random() < .5 ? 'm' : 'f', new V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (brawl) { d._armChk = 1; if (Math.random() < .3) giveGun(d); } } },
};
document.querySelectorAll('[data-act]').forEach(b => b.onclick = e => act[b.dataset.act](e));
addEventListener('keydown', e => { if (e.key === 't') act.slow({ target: $('[data-act=slow]') }); if (e.key === 'p') paused = !paused; });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------- loop ----------
const STEP = 1 / 60; let acc = 0, last = performance.now();
const tmp = new V(), tq = new Q();
function physicsStep(dt) {
  if (grab) {
    const step = grab.target.clone().sub(grab.cur); const max = 14 * dt;
    if (step.length() > max) step.setLength(max);
    grab.cur.add(step); world.moveKinematic(grab.anchor, grab.cur, dt);
  }
  for (const p of pins) { const st = p.target.clone().sub(p.cur); const mx = p.max * dt; if (st.length() > mx) st.setLength(mx); p.cur.add(st); world.moveKinematic(p.anchor, p.cur, dt); }
  powers.phys(dt);
  for (const d of dummies) d.prePhysics(dt);
  world.step(dt);
  // contacts: impacts hurt and loosen whoever takes them
  const evs = world.events.splice(0);
  for (const e of evs) for (const id of [e.a, e.b]) { const o = world.owner.get(id); if (o && o.kind === 'gib' && e.rel > 2.5) { fx.blood.pool(e.x, e.z, .05 + Math.random() * .08); if (e.rel > 4) Sfx.squelch(.3); } }
  for (const e of evs) for (const [me, other] of [[e.a, e.b], [e.b, e.a]]) {
    const o = world.owner.get(me); if (!o || !o.dummy) continue;
    const oo = world.owner.get(other);
    if (oo && oo.dummy === o.dummy) continue;
    let mag = e.mag; if (oo && oo.kind === 'car') { mag = Math.max(mag, e.rel * 9); if (e.rel > 6 && !o.dummy._carT) { o.dummy._carT = 1; Sfx.thud(140); Sfx.crack(); setTimeout(() => o.dummy._carT = 0, 400); if (o.dummy.state === 'alive') o.dummy.knockDown(4); } }
    const ground = !oo; // floor or a fixed prop
    const dmg = ground ? Math.max(0, mag - 45) * .18 : Math.max(0, mag - 12) * .35;
    o.dummy.impact(o.part, ground ? mag * .6 : mag, dmg * (o.part === PIDX.head ? 1.8 : 1), new V(e.x, e.y, e.z));
  }
}
// what people notice: incoming objects, someone getting hurt, the camera
function awareness(dt) {
  for (const b of balls) {
    const v = world.vel(b.id); if (v.lengthSq() < 64) continue;
    const p = world.pos(b.id);
    for (const d of dummies) {
      if (d.state !== 'alive') continue;
      const h = d.bodyPos(PIDX.head), to = h.clone().sub(p), dist = to.length();
      if (dist < 3.2 && dist > .35 && to.normalize().dot(v.clone().normalize()) > .93) d.guardFrom(v);
    }
  }
  for (const d of dummies) {
    if (d._ps !== d.state) {
      if ((d.state === 'dead' || d.state === 'down') && d._ps === 'alive') {
        const at = d.bodyPos(0);
        for (const o of dummies) if (o !== d && o.state === 'alive' && !o._fighting && !o.shadow && o.bodyPos(0).distanceTo(at) < 7 && Math.random() < (d.state === 'dead' ? .9 : .4)) o.scare(at);
      }
      d._ps = d.state;
    }
    if (d.state !== 'alive') continue;
    // look at the nearest person in trouble, otherwise now and then at you
    let tgt = null, best = 6;
    for (const o of dummies) if (o !== d && o.state !== 'alive') { const r = o.bodyPos(PIDX.head).distanceTo(d.bodyPos(0)); if (r < best) { best = r; tgt = o.bodyPos(PIDX.head); } }
    if (grab && grab.d !== d) tgt = grab.d.bodyPos(PIDX.head);
    if (!tgt) { d._camT = (d._camT || Math.random() * 6) - dt; if (d._camT < -3) d._camT = 3 + Math.random() * 6; if (d._camT < 0) tgt = camera.position.clone(); }
    if (d.player) tgt = null;
    d.react.lookOn = !!tgt; if (tgt) d.react.look = tgt;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(.25, (now - last) / 1000); let dt = Math.min(.05, rawDt); last = now;
  if (!MS.ready) { renderer.render(scene, camera); return; }
  slow += (slowTarget - slow) * Math.min(1, dt * 5);
  const realDt = dt;
  if (toastT > 0 && (toastT -= rawDt) <= 0) status('');
  const oc = powers.overclock > 0; if (oc) { powers.overclock -= rawDt; if (screenFxT <= 0) renderer.domElement.style.filter = 'saturate(1.7) contrast(1.15) hue-rotate(-25deg)'; }
  const slowNow = oc ? Math.min(slow, .1) : slow;
  const frozen = powers.frozen > 0; if (frozen) { powers.frozen -= rawDt; if (screenFxT <= 0) renderer.domElement.style.filter = 'grayscale(1) contrast(1.25) brightness(.9)'; }
  if (screenFxT > 0 && (screenFxT -= rawDt) <= 0 && !frozen && !oc) renderer.domElement.style.filter = '';
  if (!frozen && !oc && powers.frozen <= 0 && renderer.domElement.style.filter && screenFxT <= 0) renderer.domElement.style.filter = '';
  const stopped = frozen || hitStopT > 0; if (hitStopT > 0) hitStopT -= rawDt;
  if (!paused && !stopped) {
    acc += dt * slowNow; let n = 0;
    while (acc >= STEP && n < 4) {
      for (const d of dummies) d.update(STEP);
      awareness(STEP); brains(STEP);
      const t0 = performance.now(); physicsStep(STEP); MS.stepMs = MS.stepMs * .95 + (performance.now() - t0) * .05; acc -= STEP; n++;
    }
    if (n === 4) acc = 0;
  }
  for (const d of dummies) d.sync();
  if (!paused && !stopped) { for (const d of dummies) d.updateGore(dt * slowNow, fx); fx.blood.update(dt * slowNow); }
  if (!paused) powers.update(frozen ? realDt : hitStopT > 0 ? 0 : dt * slowNow, realDt);
  if (sawing) { const h = pick({ clientX: sawing.x, clientY: sawing.y }); powers.dragMove(sawing.id, h, ray.ray, sawing.id === 'grav' ? realDt : stopped ? 0 : dt * slowNow); }
  for (const g of gibs) { world.pos(g.id, g.mesh.position); world.rot(g.id, g.mesh.quaternion); }
  for (const b of balls) { world.pos(b.id, b.mesh.position); world.rot(b.id, b.mesh.quaternion); }
  for (const p of props) if (p.dyn) { world.pos(p.id, p.mesh.position); world.rot(p.id, p.mesh.quaternion); }
  for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.t += realDt; tr.l.material.opacity = .8 * (1 - tr.t / .09); if (tr.t > .09) { tr.l.geometry.dispose(); scene.remove(tr.l); tracers.splice(i, 1); } }
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t += dt; f.m.material.opacity = .5 * (1 - f.t / .15); f.m.scale.setScalar(1 + f.t * 6); if (f.t > .15) { scene.remove(f.m); flashes.splice(i, 1); } }
  camera.position.sub(shakeOff); if (play && play.on) play.update(dt * slowNow, realDt); else controls.update();
  shakeOff.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(shakeAmt); camera.position.add(shakeOff); shakeAmt *= Math.exp(-realDt * 7);
  powers.add.mat.uniforms.uScale.value = powers.dark.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const r0 = performance.now(); renderer.render(scene, camera); MS.renderMs = (MS.renderMs || 0) * .9 + (performance.now() - r0) * .1; MS.frameMs = (MS.frameMs || 0) * .9 + (performance.now() - now) * .1;
  // dynamic resolution: drop pixels when frames run slow, win them back when there's headroom
  dyn.t += rawDt; dyn.avg = dyn.avg * .94 + rawDt * .06;
  if (dyn.t > 1.2 && dyn.avg > 1 / 38 && dyn.pr > dyn.min) { dyn.pr = Math.max(dyn.min, dyn.pr - .15); renderer.setPixelRatio(dyn.pr); dyn.t = 0; }
  else if (dyn.t > 4 && dyn.avg < 1 / 56 && dyn.pr < dyn.max) { dyn.pr = Math.min(dyn.max, dyn.pr + .1); renderer.setPixelRatio(dyn.pr); dyn.t = 0; }
  MS.pixelRatio = dyn.pr;
}
const dyn = { t: 0, avg: 1 / 60, max: Math.min(PHONE ? 1.5 : 2, devicePixelRatio), min: PHONE ? .55 : .7, pr: Math.min(PHONE ? 1.5 : 2, devicePixelRatio) };
requestAnimationFrame(frame);
{ const mb = document.getElementById('more'), acts = document.getElementById('acts');
  if (mb) { mb.onclick = e => { e.stopPropagation(); acts.classList.toggle('open'); mb.textContent = acts.classList.contains('open') ? '✕ Less' : '☰ More'; };
    acts.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && acts.classList.contains('open') && b.dataset.act !== 'play') { acts.classList.remove('open'); mb.textContent = '☰ More'; } }); } }
if (PHONE) { controls.rotateSpeed = .75; controls.zoomSpeed = 1.15; controls.panSpeed = .9; controls.dampingFactor = .08; }
boot().catch(e => { console.error(e); status('Failed to load: ' + e.message); MS.errors.push(String(e.stack || e)); });
