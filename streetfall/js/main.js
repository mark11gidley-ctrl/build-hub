// STREETFALL main: boot, daylight, the fixed 60 Hz world step, player on foot and in cars, weapons, sandbox tools, HUD.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadJolt, Phys, L_BALL } from './phys.js';
import { Destruction } from './destruct.js';
import { FX, Sfx as WorldSfx } from './fx.js';
import { Blood, makeGib, Sfx } from './gore.js';
import { BodyKit, Dummy, PARTS, PIDX } from './body.js';
import { City, CURB } from './city.js';
import { Props } from './props.js';
import { Car } from './car.js';
import { People } from './people.js';
import { MATS } from './mats.js';
Dummy.prototype.PARTS = PARTS; Dummy.prototype.PIDX = PIDX;

const V = THREE.Vector3, QT = THREE.Quaternion;
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const setLoad = (f, t) => { $('#loadbar i').style.width = (f * 100) + '%'; if (t) $('#loadtxt').textContent = t; };
const errs = [];
addEventListener('error', e => { errs.push(String(e.message)); const el = $('#err'); if (el && !$('#loading').classList.contains('hidden')) el.textContent = 'Error: ' + e.message; });
addEventListener('unhandledrejection', e => { errs.push(String(e.reason && e.reason.stack || e.reason)); const el = $('#err'); if (el) el.textContent = 'Error: ' + (e.reason && e.reason.message || e.reason); });

// ---------- settings ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('sf.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('sf.' + k, JSON.stringify(v)); } catch (e) { } },
};
const TOUCH = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (TOUCH) document.body.classList.add('touch');
// graphics drop before physics: the phone preset keeps the full body and car simulation and cuts pixels, shadows and debris
const PRESETS = {
  low: { name: 'low', pr: .7, shadows: false, shadowMap: 0, lowBuild: true, debrisCap: 90, chunkCap: 480, freezeAfter: 2, frozenCap: 300, fadeAfter: 8, dustCap: 260, dustPx: 70, sparkCap: 320, gravelCap: 90, flash: false, simR: 15, peds: 16, gibCap: 40, steps: 2 },
  med: { name: 'med', pr: 1, shadows: true, shadowMap: 1024, lowBuild: false, debrisCap: 140, chunkCap: 750, freezeAfter: 2, frozenCap: 500, fadeAfter: 8, dustCap: 500, dustPx: 110, sparkCap: 600, gravelCap: 160, flash: true, simR: 20, peds: 20, gibCap: 70, steps: 3 },
  high: { name: 'high', pr: 1.6, shadows: true, shadowMap: 2048, lowBuild: false, debrisCap: 600, chunkCap: 1800, freezeAfter: 4, frozenCap: 1100, fadeAfter: 30, dustCap: 1400, dustPx: 200, sparkCap: 1400, gravelCap: 420, flash: true, simR: 30, peds: 20, gibCap: 120, steps: 3 },
};
const qName = new URLSearchParams(location.search).get('q') || store.get('gfx', 'auto');
const Q = { ...PRESETS[qName === 'auto' ? (TOUCH ? 'low' : 'high') : qName] || PRESETS.med };
globalThis.SF_GORE = store.get('gore', 1);
let hour = store.get('hour', 15.5);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: Q.name !== 'low', powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .62;
renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .08, 900);
camera.position.set(-30, 8, 52);
const FOG = new THREE.Color(0xb9c2c9); scene.fog = new THREE.FogExp2(FOG, .0065);
const sky = new Sky(); sky.scale.setScalar(800); scene.add(sky);
const SU = sky.material.uniforms; SU.turbidity.value = 6; SU.rayleigh.value = 1.4; SU.mieCoefficient.value = .004; SU.mieDirectionalG.value = .82;
const hemi = new THREE.HemisphereLight(0xcdd8e6, 0x5a5048, .55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); scene.add(sun, sun.target);
if (Q.shadows) {
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadowMap, Q.shadowMap); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
}
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
const sunDir = new V();
function setHour(h) {
  hour = h; store.set('hour', h);
  const t = (h - 6) / 14; // 6:00 to 20:00
  const el = Math.max(-4, Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 62) * Math.PI / 180, az = (-.35 + t * .9) * Math.PI;
  sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
  SU.sunPosition.value.copy(sunDir);
  const low = 1 - Math.min(1, Math.max(0, el / .5));
  sun.color.setRGB(1, .93 - low * .25, .84 - low * .45); sun.intensity = Math.max(.15, 2.7 * Math.min(1, el / .25 + .1));
  hemi.intensity = .25 + .35 * Math.min(1, el / .4);
  FOG.setRGB(.73 - low * .1, .76 - low * .16, .79 - low * .25); scene.fog.color.copy(FOG);
  // image based light from the sky itself
  const s2 = new THREE.Scene(); const sk = new Sky(); sk.scale.setScalar(100); sk.material.uniforms.sunPosition.value.copy(sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sk.material.uniforms[k].value = SU[k].value;
  s2.add(sk); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(s2, 0, .1, 300); scene.environment = envRT.texture; scene.environmentIntensity = .55;
  sk.geometry.dispose(); sk.material.dispose();
  if (fx) fx.setFog(FOG, scene.fog.density);
}

// ---------- world state ----------
let J, phys, destr, fx, wsfx, city, props, people, kits = [];
const cars = [], gibs = [], balls = [], gases = [], welds = [], tracers = [], flashes = [];
let player = null, ready = false;
const gx = { // gore effects for the bodies
  blood: null, gibs: true,
  gib(p, v, r, mat) {
    const b = phys.body(phys.sphere(r, 1000), [p.x, p.y, p.z], null, { motion: 'dynamic', mass: .25 + r * 6, friction: .9, restitution: .05, angDamp: .4 });
    if (!b) return; phys.setVel(b, [v.x, v.y, v.z]);
    const m = makeGib(r); if (mat) m.material = mat; m.castShadow = false; scene.add(m);
    phys.owner.set(phys.key(b), { k: 'gib' }); gibs.push({ b, m, t: 0 });
    if (gibs.length > Q.gibCap) { const g = gibs.shift(); phys.remove(g.b); scene.remove(g.m); }
  },
};
let world = null;

// ---------- boot ----------
async function boot() {
  setLoad(.05, 'Loading physics…');
  J = await loadJolt('./lib/');
  phys = new Phys(J); phys.scene = scene;
  fx = new FX(scene, Q); wsfx = new WorldSfx();
  setHour(hour);
  destr = new Destruction({ phys, scene, fx, sfx: wsfx, quality: Q });
  destr.rigMul = .5;
  setLoad(.2, 'Building the block…');
  await frameYield();
  city = new City({ scene, phys, destr, Q, seed: 2026 });
  props = new Props({ scene, phys, fx, sfx: wsfx, city, Q });
  gx.blood = new Blood(scene, Q.name === 'low' ? 1200 : 2200);
  for (const s of city.slabs) gx.blood.surfaces.push({ minX: s.x0, maxX: s.x1, minZ: s.z0, maxZ: s.z1, y: CURB });
  world = { J, bi: phys.bi, ps: phys.ps, owner: phys.owner, scene, fx: gx, groundAt: (x, z) => city.ground(x, z) };
  setLoad(.45, 'Loading people…');
  const L = new GLTFLoader(); const ld = u => L.loadAsync('./assets/' + u);
  const [male, female, anim, parted, beard, buzzed, long, buns] = await Promise.all(
    ['male.json', 'female.json', 'anims.json', 'hair_parted.json', 'hair_beard.json', 'hair_buzzed.json', 'hair_long.json', 'hair_buns.json'].map(ld));
  const mk = (g, hs, sex, hc) => new BodyKit({ scene: SkeletonUtils.clone(g.scene) }, hs.map(h => ({ scene: SkeletonUtils.clone(h.scene) })), anim, sex, hc);
  kits = [mk(male, [parted, beard], 'm', 0x3a2616), mk(male, [buzzed], 'm', 0x15110e), mk(female, [long], 'f', 0x6b3a1f), mk(female, [buns], 'f', 0xb8945c)];
  setLoad(.7, 'Filling the streets…');
  await frameYield();
  people = new People({ world, city, kits, Q, fx: gx, sfx: wsfx, scene });
  people.cars = cars;
  people.populate(Q.peds);
  // traffic: two cars on the loops with drivers, one parked for you
  const L0 = city.loops[0], L1 = city.loops[1];
  addCar('sedan', L0, Math.floor(L0.pts.length * .1), true, 0);
  addCar('suv', L1, Math.floor(L1.pts.length * .55), true, 1);
  const spot = city.parkingSpots()[0];
  const parked = new Car({ scene, phys, fx, sfx: wsfx, type: 'hatch', pos: new V(spot.x, 0, spot.z), yaw: spot.yaw + Math.PI }); hookCar(parked); cars.push(parked);
  // gas cylinders by the shop fronts: shoot one and it goes up
  for (const [x, z] of [[-26, 30.5], [27, -30.5], [30.5, 22]]) addGas(new V(x, CURB + .5, z));
  // you: on the sidewalk next to the parked car
  const pk = players();
  player = people.spawnPerson(spot.x + (Math.abs(spot.x) > Math.abs(spot.z) ? 0 : 3.2), spot.z + (Math.abs(spot.x) > Math.abs(spot.z) ? 3.2 : 0), spot.yaw + Math.PI, { driver: true, kit: pk });
  makePlayer(player);
  phys.optimize();
  people.onDeath = d => { if (d !== player) feed(d.lastHit && d.lastHit.by === player ? 'Killed someone' : 'Someone died'); };
  people.onCall = () => feed('Someone is calling for help');
  props.onHydrant = () => feed('A hydrant burst');
  destr.onCollapse = () => { feed('A building is coming down'); fx.addShake(.6); wsfx.rumble(1); people.alarm(player.pos, 90, 1.4, 'crash'); };
  setLoad(1, 'Ready');
  ready = true; window.SF.ready = true;
  $('#start').style.display = 'block'; $('#loadtxt').textContent = TOUCH ? 'Left thumb moves, right thumb looks' : 'Mouse and keyboard';
  $('#start').onclick = () => { unlockAudio(); $('#loading').classList.add('hidden'); if (!TOUCH) lockMouse(); };
}
const frameYield = () => new Promise(r => setTimeout(r, 0));
function players() { return kits[0]; }
function unlockAudio() { Sfx.unlock(); wsfx.init(); }

function addCar(type, L, i, ai, loopIdx) {
  const a = L.pts[i], b = L.pts[(i + 1) % L.pts.length];
  const c = new Car({ scene, phys, fx, sfx: wsfx, type, pos: new V(a.x, 0, a.z), yaw: Math.atan2(b.x - a.x, b.z - a.z) });
  hookCar(c); cars.push(c);
  if (ai) people.addDriver(c, loopIdx);
  return c;
}
function hookCar(c) {
  c.onRunOver = (d, part, N) => people.runOver(c, d, part, N);
  c.onExplode = car => { explode(car.pos.clone().add(new V(0, .5, 0)), 1.5, car); car.paint.color.setHex(0x1b1917); car.paint.roughness = 1; car.dead = true; if (car.driver) { const d = car.driver; people.unseat(d, true, new V(rnd(-3, 3), 6, rnd(-3, 3))); burn(d, 1); } };
  c.onDebris = o => { debris.push({ ...o, t: 0 }); };
}
const debris = [];

// ---------- helpers on physics bodies by key ----------
const _jv = () => _jv.v || (_jv.v = new J.Vec3(0, 0, 0)), _jr = () => _jv.r || (_jv.r = new J.RVec3(0, 0, 0));
function bodyId(key) { return new J.BodyID(key); }
function impulseKey(key, imp, at) {
  const id = bodyId(key); try {
    if (phys.bi.GetMotionType(id) !== J.EMotionType_Dynamic) { J.destroy(id); return; }
    phys.bi.ActivateBody(id); const v = _jv(); v.Set(imp.x, imp.y, imp.z);
    if (at) { const r = _jr(); r.Set(at.x, at.y, at.z); phys.bi.AddImpulse(id, v, r); } else phys.bi.AddImpulse(id, v);
  } catch (e) { } J.destroy(id);
}
function keyPos(key, out = new V()) { const id = bodyId(key); const p = phys.bi.GetPosition(id); out.set(p.GetX(), p.GetY(), p.GetZ()); J.destroy(id); return out; }
function keyQuat(key, out = new QT()) { const id = bodyId(key); const q = phys.bi.GetRotation(id); out.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); J.destroy(id); return out; }
function keyMass(key) { const id = bodyId(key); let m = 0; try { const b = phys.ps.GetBodyLockInterfaceNoLock().TryGetBody(id); if (b && !b.IsStatic()) { const im = b.GetMotionProperties().GetInverseMass(); m = im ? 1 / im : 0; } } catch (e) { } J.destroy(id); return m; }
function keyBody(key) { const id = bodyId(key); const b = phys.ps.GetBodyLockInterfaceNoLock().TryGetBody(id); J.destroy(id); return b; }

// ---------- effects: flash, tracers, toasts ----------
let hitStopT = 0, toastT = 0;
function flash(p, s) {
  const m = new THREE.Mesh(flash.g || (flash.g = new THREE.SphereGeometry(1, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .5, depthWrite: false }));
  m.position.copy(p); m.scale.setScalar(s); scene.add(m); flashes.push({ m, t: 0, s });
}
function tracer(pts) {
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: .55 })); scene.add(l); tracers.push({ l, t: 0 });
}
function toast(t, s = 2.2) { const el = $('#hud .toast'); if (!el) return; el.textContent = t; el.classList.add('on'); toastT = s; }
const feedL = [];
function feed(t) { feedL.push({ t, life: 6 }); if (feedL.length > 5) feedL.shift(); drawFeed(); }
function drawFeed() { const el = $('#hud .feed'); if (el) el.innerHTML = feedL.map(f => `<div style="opacity:${Math.min(1, f.life)}">${f.t}</div>`).join(''); }

// ---------- gas cylinders ----------
const GAS_MAT = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: .45, metalness: .3 });
function addGas(p) {
  const s = new J.CylinderShapeSettings(.42, .16, .02); s.mDensity = 500; const sh = s.Create().Get();
  const b = phys.body(sh, [p.x, p.y, p.z], null, { motion: 'dynamic', mass: 32, friction: .6 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .84, 14), GAS_MAT); m.castShadow = Q.shadows; scene.add(m);
  const g = { b, m, lit: 0, hp: 3, key: phys.key(b) }; phys.owner.set(g.key, { k: 'gas', g }); gases.push(g); return g;
}
function lightGas(g, t = 1.2) { if (!g.lit && !g.gone) { g.lit = t; } }

// ---------- explosions: buildings, bodies, cars, props, other gas ----------
function explode(p, power = 1, fromCar = null) {
  fx.boom(p, power); wsfx.boom(power); Sfx.boom(power); fx.addShake(Math.min(1.2, power * 9 / Math.max(4, camera.position.distanceTo(p))));
  destr.explode(p, power);
  people.alarm(p, 80, 1.6, 'gun');
  const R = 9 * Math.sqrt(power);
  for (const d of [...people.all]) {
    if (d.gone) continue;
    const c = d.bodyPos(PIDX.chest), r = c.distanceTo(p); if (r > R) continue;
    const k = Math.pow(1 - r / R, 1.6) * power;
    if (d.seated) { d.health -= k * 60; if (d.health <= 0) d.kill(); continue; }
    if (d.dormant) d.wakeBody();
    d.lastHit = { part: PIDX.chest, mag: k * 400, point: p.clone(), t: performance.now() };
    const dir = c.clone().sub(p); dir.y = Math.max(dir.y, .3) + .4; dir.normalize();
    for (const part of [PIDX.pelvis, PIDX.chest, PIDX.head, PIDX.thigh_l, PIDX.thigh_r]) d.hit(part, dir.clone().multiplyScalar(k * (part === PIDX.chest ? 260 : 120)), d.bodyPos(part), part === PIDX.chest ? k * 110 : 0);
    if (k > .25) { d.wound(PIDX.chest, c, 'burn', 2.2, 0); d.wound(PIDX.belly, d.bodyPos(PIDX.belly), 'burn', 2, 0); burn(d, k); }
    // shrapnel
    const n = Math.round(k * 4 + Math.random());
    for (let i = 0; i < n; i++) { const part = [PIDX.chest, PIDX.belly, PIDX.thigh_l, PIDX.thigh_r, PIDX.uarm_l, PIDX.uarm_r, PIDX.head][(Math.random() * 7) | 0]; const pp = d.bodyPos(part); d.wound(part, pp, 'hole', .8, 0); people.injure(d, part, pp, dir, 'bullet'); }
    // limbs come off only very close to a big blast
    if (globalThis.SF_GORE > 0 && r < 1.6 * Math.sqrt(power)) for (const part of [PIDX.farm_l, PIDX.farm_r, PIDX.shin_l, PIDX.shin_r, PIDX.uarm_l, PIDX.uarm_r]) if (Math.random() < (globalThis.SF_GORE === 2 ? .45 : .2) && !d.piece[part]) d.sever(part, gx);
    if (globalThis.SF_GORE === 2 && r < .9 && !d.headGone) d.explodeHead(gx, dir);
    if (d.health <= 0 && d.state !== 'dead') d.kill();
  }
  for (const c of cars) {
    if (c === fromCar) continue;
    const r = c.pos.distanceTo(p); if (r > R * .9) continue;
    const k = Math.pow(1 - r / (R * .9), 1.4) * power;
    const dir = c.pos.clone().sub(p).setY(0).normalize(); dir.y = .55;
    phys.impulse(c.body, [dir.x * k * 9000, dir.y * k * 9000, dir.z * k * 9000], [p.x * .3 + c.pos.x * .7, c.pos.y + .2, p.z * .3 + c.pos.z * .7]);
    c.crash(c.pos.clone().lerp(p, .4), dir.clone().negate(), 6 + k * 22, 0);
    if (k > .45) { c.ignite(); c.fire = Math.max(c.fire, 12); }
  }
  for (const pr of props.list) {
    const gp = pr.loose && pr.body ? keyPos(phys.key(pr.body)) : pr.g.position; const r = gp.distanceTo(p); if (r > 6 * Math.sqrt(power)) continue;
    const k = (1 - r / (6 * Math.sqrt(power))) * power, dir = gp.clone().sub(p).setY(.6).normalize().multiplyScalar(k * pr.mass * 14);
    props.knock(pr, [dir.x, dir.y, dir.z], [gp.x, gp.y + .5, gp.z]);
  }
  for (const g of gases) if (!g.gone && !g.lit) { const gp = keyPos(g.key); if (gp.distanceTo(p) < 5 * Math.sqrt(power)) lightGas(g, rnd(.15, .5)); }
  for (const g of gibs) { const gp = keyPos(phys.key(g.b)); const r = gp.distanceTo(p); if (r < R) { const d = gp.sub(p).normalize().multiplyScalar(4 * (1 - r / R)); phys.impulse(g.b, [d.x, d.y + 1, d.z]); } }
  hitStopT = Math.max(hitStopT, .05);
}
// fire on a person: burns in stages, they run
function burn(d, k) { d.onFire = Math.max(d.onFire || 0, 3 + k * 6); d.burnT = d.burnT || 0; }

// ======================================================================
// the player: on foot over the shoulder, or behind the wheel
// ======================================================================
const S = {
  d: null, yaw: 0, pitch: -.1, keys: {}, joy: new V(), run: false, runLock: false,
  weapon: 'fists', atkT: 0, combo: 0, comboT: 0, lockO: null, lockT: 0, lockOn: false, lungeT: 0, lungeDir: new V(),
  look: null, stick: null, held: false, aim: false, focus: new V(), aimPt: new V(), aimKey: null, aimOwner: null,
  hurtT: 0, lastHp: 100, car: null, tool: null, ammo: { pistol: 15, rifle: 30 }, nades: 4, recoil: 0, moveDir: new V(), camDist: 3.2, grab: null,
};
const WEAPONS = ['fists', 'bat', 'knife', 'pistol', 'rifle', 'grenade'];
const WNAME = { fists: 'Fists', bat: 'Bat', knife: 'Knife', pistol: 'Pistol', rifle: 'Rifle', grenade: 'Grenade' };
const MAG = { pistol: 15, rifle: 30 };
const KEEP_MOVE = new V();

// ---------- the things you hold ----------
const STEEL = new THREE.MeshStandardMaterial({ color: 0xa9afb7, metalness: .9, roughness: .3 });
const BLACK = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: .6, roughness: .4 });
const ASH = new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: .7 });
function heldMesh(w) {
  const g = new THREE.Group(); const box = (x, y, z, m, px, py, pz, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); b.position.set(px, py, pz); b.rotation.x = rx; b.castShadow = true; g.add(b); return b; };
  if (w === 'pistol') { box(.028, .032, .17, BLACK, 0, 0, .05); box(.026, .09, .035, BLACK, 0, -.045, -.015, .25); }
  else if (w === 'rifle') { box(.04, .05, .62, BLACK, 0, 0, .2); box(.03, .09, .04, BLACK, 0, -.06, .02, .3); box(.035, .11, .03, BLACK, 0, -.06, .17); box(.04, .06, .22, BLACK, 0, -.01, -.2); }
  else if (w === 'knife') { box(.025, .03, .11, BLACK, 0, 0, 0); box(.006, .03, .17, STEEL, 0, .006, .14); }
  else if (w === 'bat') { const c = new THREE.Mesh(new THREE.CylinderGeometry(.034, .02, .84, 10), ASH); c.rotation.x = Math.PI / 2; c.position.z = .34; c.castShadow = true; g.add(c); }
  else if (w === 'grenade') { const s = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3d4630, roughness: .7 })); s.position.z = .03; g.add(s); }
  return g;
}
function mountInHand(d, g) {
  const k = d.kit, RP = k.restWorldP, RQ = k.restWorldQ, hb = d.bones.hand_r;
  const hp = RP.hand_r, barrel = RP.middle_01_r.clone().sub(hp).normalize();
  const up = new V(0, 0, 1).addScaledVector(barrel, -barrel.z).normalize(), side = new V().crossVectors(up, barrel).normalize();
  const gq = new QT().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, barrel));
  const palm = hp.clone().addScaledVector(barrel, .075).add(new V(0, -.012, 0));
  const origin = palm.clone().sub(new V(0, -.045, -.015).applyQuaternion(gq));
  const iq = RQ.hand_r.clone().invert();
  hb.add(g); g.position.copy(origin.sub(hp).applyQuaternion(iq)); g.quaternion.copy(iq.multiply(gq));
  return g;
}
function equip(w) {
  const d = S.d; if (!d) return; S.weapon = w; S.tool = null;
  if (d._held) { d._held.removeFromParent(); d._held = null; }
  if (w !== 'fists' && !S.car) d._held = mountInHand(d, heldMesh(w));
  if (d.state === 'alive' && !S.car) d.play(w === 'pistol' || w === 'rifle' ? 'Pistol_Idle_Loop' : w === 'bat' || w === 'knife' ? 'Sword_Idle' : 'Idle_Loop', .2);
  updPad(); toast(w === 'fists' ? 'Fists: jab, cross, then a kick' : w === 'bat' ? 'Bat: heavy swings that break bones' : w === 'knife' ? 'Knife: cuts that bleed' : w === 'grenade' ? 'Grenade: 3 second fuse, ' + S.nades + ' left' : WNAME[w] + ': ' + S.ammo[w] + ' rounds, bullets drop and go through thin things');
}

function makePlayer(d) {
  S.d = d; d.player = true; d.mode = 'player'; d.move = new V(); people.player = d; d.brain = d.brain || null;
  const i = people.peds.indexOf(d); if (i >= 0) people.peds.splice(i, 1);
  if (!people.all.includes(d)) people.all.push(d);
  S.yaw = d.yaw; S.focus.copy(d.bodyPos(0)); S.lastHp = d.health;
  buildHud(); equip('fists');
}

// ---------- aim: where the cross points in the world ----------
const _aimO = new V(), _aimD = new V();
function aim() {
  camera.getWorldPosition(_aimO); camera.getWorldDirection(_aimD);
  const mine = new Set(S.d ? S.d.ids.map(id => id.GetIndexAndSequenceNumber()) : []); if (S.car) mine.add(S.car.key);
  let o = _aimO.clone().addScaledVector(_aimD, Math.min(S.camDist, 3.6)), left = 120; S.aimKey = null; S.aimOwner = null;
  for (let it = 0; it < 4; it++) {
    const h = phys.ray([o.x, o.y, o.z], [_aimD.x * left, _aimD.y * left, _aimD.z * left]);
    if (!h) { S.aimPt.copy(o).addScaledVector(_aimD, left); break; }
    const p = o.clone().addScaledVector(_aimD, left * h.f);
    if (mine.has(h.key)) { left -= left * h.f + .05; o = p.addScaledVector(_aimD, .05); continue; }
    S.aimPt.copy(p); S.aimKey = h.key; S.aimOwner = phys.owner.get(h.key) || null; break;
  }
  const hot = S.aimOwner && S.aimOwner.dummy && S.aimPt.distanceTo(_aimO) < 60;
  const x = $('#hud .x'); if (x) x.classList.toggle('hot', !!hot);
}
function faceAim() { const d = S.d; const t = S.aimPt.clone().sub(d.bodyPos(0)); if (t.x * t.x + t.z * t.z > .04) d.yaw = Math.atan2(t.x, t.z); }
function muzzle() { const d = S.d; if (d._held) return d._held.localToWorld(new V(0, .01, S.weapon === 'rifle' ? .52 : .15)); return d.bodyPos(PIDX.hand_r); }

// ---------- melee ----------
const MELEE_PARTS = () => [PIDX.head, PIDX.chest, PIDX.belly, PIDX.pelvis, PIDX.uarm_l, PIDX.uarm_r, PIDX.thigh_l, PIDX.thigh_r, PIDX.farm_l, PIDX.farm_r, PIDX.shin_l, PIDX.shin_r];
function inFront(d, reach, cone = .25) {
  const c = d.bodyPos(PIDX.chest), fw = new V(Math.sin(d.yaw), 0, Math.cos(d.yaw)); let best = null, bd = 1e9;
  for (const o of people.all) {
    if (o === d || o.gone || o.seated) continue; if (o.pos.distanceTo(d.pos) > reach + 1.2) continue;
    for (const part of MELEE_PARTS()) {
      if (o.piece[part]) continue; const p = o.bodyPos(part); const v = p.clone().sub(c); const h = Math.hypot(v.x, v.z), dist = v.length();
      if (dist > reach || (h > .15 && (v.x * fw.x + v.z * fw.z) / h < cone)) continue;
      const score = dist - (S.aimOwner && S.aimOwner.dummy === o && S.aimOwner.part === part ? .4 : 0);
      if (score < bd) { bd = score; best = { o, part, p }; }
    }
  }
  return best;
}
function land(t, k, dmg, kind) {
  const d = S.d, o = t.o, dir = t.p.clone().sub(d.bodyPos(PIDX.chest)).setY(0).normalize(); dir.y = kind === 'kick' ? .3 : .12;
  if (o.dormant) o.wakeBody();
  o.hit(t.part, dir.clone().multiplyScalar(k), t.p, dmg);
  o.paint.splat(t.part, t.p, 'bruise', kind === 'bat' ? 2.4 : kind === 'kick' ? 2 : 1.5);
  if (t.part === PIDX.head) {
    people.headBlow(o, kind === 'bat' ? 150 + Math.random() * 80 : kind === 'kick' ? 90 : 55 + Math.random() * 25);
    o.wound(PIDX.head, t.p, 'blood', .8, Math.random() < .5 ? .8 : .3); gx.blood.spray(t.p, dir.clone().setY(.25), kind === 'bat' ? 26 : 12, 2.2, .5);
    if (o.state !== 'dead' && Math.random() < (kind === 'bat' ? .7 : kind === 'kick' ? .45 : .15)) o.knockDown(2.4);
  }
  if (kind === 'bat') {
    const n = PARTS[t.part].n;
    if (/uarm|farm|thigh|shin/.test(n) && Math.random() < .45) { o.breakBone(t.part, t.p); Sfx.crack(); feed('Bone broken'); }
    if (n === 'chest' && Math.random() < .25) { o.organs.lung = Math.min(3, o.organs.lung + 1); feed('Ribs into a lung'); }
    if (o.state === 'alive' && Math.random() < .5) o.knockDown(2);
  }
  if (kind === 'kick' && o.state === 'alive' && Math.random() < .6) o.knockDown(1.8);
  if (o.health <= 0 && o.state !== 'dead') o.kill();
  Sfx.punch(); if (kind !== 'punch') Sfx.thud(kind === 'bat' ? 160 : 110); flash(t.p, .06); hitStopT = Math.max(hitStopT, kind === 'bat' ? .1 : kind === 'kick' ? .08 : .05); fx.addShake(kind === 'bat' ? .14 : .07);
  people.alarm(t.p, 16, .55, 'body');
}
function stab(t) {
  const d = S.d, o = t.o, dir = t.p.clone().sub(d.bodyPos(PIDX.chest)).normalize();
  if (o.dormant) o.wakeBody();
  const what = people.injure(o, t.part, t.p, dir, 'blade');
  o.wound(t.part, t.p, Math.random() < .5 ? 'cut' : 'gash', 1.3, 0); gx.blood.spray(t.p, dir.clone().setY(.2), 22, 2.4, .5);
  o.hit(t.part, dir.clone().multiplyScalar(22), t.p, t.part === PIDX.head ? 30 : 18);
  if (o.health <= 0 && o.state !== 'dead') o.kill();
  Sfx.slice(); hitStopT = Math.max(hitStopT, .06); fx.addShake(.06); if (what !== 'flesh') feed('Knife: ' + what);
  people.alarm(t.p, 18, .9, 'body');
}
function swing() {
  const d = S.d;
  const t0 = inFront(d, 2.8, .2);
  if (t0) { const v = t0.p.clone().sub(d.bodyPos(PIDX.chest)); v.y = 0; d.yaw = Math.atan2(v.x, v.z); S.lockO = t0.o; S.lockT = .5; const h = v.length(); if (h > .75) { S.lungeT = Math.min(.22, (h - .6) / 4); S.lungeDir.copy(v.normalize()); } }
  if (S.weapon === 'bat' || S.weapon === 'knife') {
    const bat = S.weapon === 'bat'; S.atkT = bat ? .75 : .45; d.play('Sword_Attack', .06, false, bat ? 1.25 : 1.7); Sfx.whoosh(bat ? 1.2 : .7);
    d.later(bat ? .26 : .18, () => { if (d.state !== 'alive') return; const t = inFront(d, bat ? 1.7 : 1.25, .05); if (t) bat ? land(t, 140, 28, 'bat') : stab(t); else if (bat) batWorld(); });
    d.later(.7, () => { if (d.state === 'alive' && d.curName === 'Sword_Attack') d.play('Sword_Idle', .2, true); });
    return;
  }
  S.combo = S.comboT > 0 ? (S.combo + 1) % 3 : 0; S.comboT = .9;
  if (S.combo === 2) { S.atkT = .55; d.kick(); Sfx.whoosh(.8); d.later(.17, () => { if (d.state !== 'alive') return; const t = inFront(d, 1.45, .1); if (t) land(t, 95, 22, 'kick'); }); return; }
  const c = S.combo === 0 ? 'Punch_Jab' : 'Punch_Cross'; S.atkT = S.combo === 0 ? .28 : .36; d.play(c, .05, false, 1.5); Sfx.whoosh(.5);
  d.later(.14, () => { if (d.state !== 'alive') return; const t = inFront(d, 1.2, .2); if (t) land(t, S.combo === 1 ? 52 : 38, S.combo === 1 ? 14 : 10, 'punch'); });
  d.later(.45, () => { if (d.state === 'alive' && /Punch_(Jab|Cross)/.test(d.curName)) d.curName = ''; });
}
// a bat into glass, a car or a wall
function batWorld() {
  const d = S.d, o = d.bodyPos(PIDX.chest), f = new V(Math.sin(d.yaw), -.1, Math.cos(d.yaw));
  const h = phys.ray([o.x, o.y, o.z], [f.x * 1.6, f.y * 1.6, f.z * 1.6]); if (!h) return;
  const ow = phys.owner.get(h.key), p = o.clone().addScaledVector(f, 1.6 * h.f);
  if (ow && ow.k === 'chunk') destr.damage(ow.c, 900, f);
  else if (ow && ow.k === 'rig') { const c = ow.car; c.crash(p, f, 5, 0); const r = c.shot(p, f); if (r === 'glass') Sfx.crack(); }
  else if (ow && ow.k === 'prop') props.hit(ow.p, 200, [f.x * 60, 0, f.z * 60], [p.x, p.y, p.z]);
  else impulseKey(h.key, f.clone().multiplyScalar(60), p);
  Sfx.thud(140); fx.sparks(p, 4, f.clone().negate(), 0xffd8a0, 2);
}

// ---------- guns: rays in short steps with drop, going through what they can ----------
const FLESH_T = { head: .18, chest: .26, belly: .24, pelvis: .24, uarm_l: .1, uarm_r: .1, farm_l: .08, farm_r: .08, hand_l: .04, hand_r: .04, thigh_l: .15, thigh_r: .15, shin_l: .1, shin_r: .1, foot_l: .08, foot_r: .08 };
const DMG = { head: 200, chest: 45, belly: 38, pelvis: 30 };
function fire(from, dir, gun, shooter) {
  const rifle = gun === 'rifle'; let speed = rifle ? 880 : 360, energy = rifle ? 3.2 : 1;
  const skip = new Set(shooter ? shooter.ids.map(id => id.GetIndexAndSequenceNumber()) : []); if (shooter && shooter.inCar) skip.add(shooter.inCar.key);
  const vel = dir.clone().normalize().multiplyScalar(speed), p = from.clone(), pts = [from.clone()], hitD = new Set();
  let label = null, travelled = 0;
  for (let seg = 0; seg < 40 && energy > 0 && travelled < 450; seg++) {
    const dt = 20 / speed; const step = vel.clone().multiplyScalar(dt); step.y -= 9.81 * dt * dt * .5; vel.y -= 9.81 * dt;
    let o = p.clone(), left = 1, guard = 0;
    while (left > 0 && energy > 0 && guard++ < 12) {
      const h = phys.ray([o.x, o.y, o.z], [step.x * left, step.y * left, step.z * left]);
      if (!h) { o.addScaledVector(step, left); left = 0; break; }
      const hp = o.clone().addScaledVector(step, left * h.f), u = step.clone().normalize();
      left -= left * h.f; const resume = () => { o = hp.clone().addScaledVector(u, .03); left = Math.max(0, left - .03 / step.length()); };
      if (skip.has(h.key)) { resume(); continue; }
      const ow = phys.owner.get(h.key);
      if (ow && ow.dummy) {
        const D = ow.dummy, part = ow.part, n = PARTS[part].n; skip.add(h.key);
        if (!hitD.has(D)) {
          hitD.add(D);
          const res = people.injure(D, part, hp, u, 'bullet'); label = label || res;
          D.paint.splat(part, hp, 'hole', rifle ? 1 : .8); D.wound(part, hp, 'hole', rifle ? 1 : .8, 0);
          const ex = hp.clone().addScaledVector(u, FLESH_T[n] || .12);
          if (globalThis.SF_GORE > 0) { gx.blood.spray(ex, u.clone(), rifle ? 30 : 16, rifle ? 4 : 2.6, .35, rifle ? 1.1 : .9); D.paint.splat(part, ex, 'blood', rifle ? 1.6 : 1.1); }
          const dmg = (DMG[n] || 18) * (rifle ? 1.6 : 1);
          D.hit(part, u.clone().multiplyScalar(rifle ? 40 : 16), hp, dmg);
          if (D.health <= 0 && D.state !== 'dead') D.kill();
          Sfx.squelch(.6); if (n === 'head' && rifle && globalThis.SF_GORE === 2 && !D.headGone && Math.random() < .5) D.explodeHead(gx, u);
          people.alarm(hp, 30, 1, 'body');
        }
        energy -= (FLESH_T[n] || .12) * 2.6; resume(); continue;
      }
      if (ow && (ow.k === 'chunk' || ow.k === 'dyn' || ow.k === 'frozen')) {
        const mat = ow.k === 'chunk' ? ow.c.mat : ow.D && ow.D.chunks[0] && ow.D.chunks[0].mat; const m = MATS[mat] || MATS.concrete;
        if (ow.k === 'chunk') destr.damage(ow.c, (rifle ? 7000 : 2600) * Math.min(1, energy), u);
        else if (ow.k === 'frozen') destr.unfreeze(ow.D, [u.x * 20, u.y * 20, u.z * 20], [hp.x, hp.y, hp.z]); else impulseKey(h.key, u.clone().multiplyScalar(rifle ? 30 : 10), hp);
        fx.puff(hp, .25, m.dust || 0x9a948c, 4, .6); if (m.sparks) fx.sparks(hp, 5, u.clone().negate(), 0xffd8a0, 3);
        wsfx.impact(mat, .3, .4, 1);
        if (mat === 'glass') { energy -= .15; resume(); continue; }
        if (mat === 'wood' || mat === 'plaster' || mat === 'sign') { energy -= rifle ? 1.2 : .9; resume(); continue; }
        energy = 0; o = hp; break;
      }
      if (ow && ow.k === 'rig') {
        const c = ow.car, r = c.shot(hp, u); skip.add(h.key);
        fx.sparks(hp, 6, u.clone().negate(), 0xffe0b0, 3); wsfx.impact('steel', .3, .4, 1);
        if (c.driver && Math.random() < (r === 'glass' ? .8 : .35)) { const D = c.driver; const pp = D.bodyPos(PIDX.chest); if (pp.distanceTo(hp) < 1.4) { people.injure(D, PIDX.chest, pp, u, 'bullet'); D.health -= 40; if (D.health <= 0) D.kill(); label = label || 'driver'; } }
        energy -= r === 'glass' ? .3 : rifle ? 1.6 : 1.1; resume(); continue;
      }
      if (ow && ow.k === 'gas') { lightGas(ow.g, .9); fx.sparks(hp, 8, u.clone().negate(), 0xffc070, 3); energy = 0; o = hp; break; }
      if (ow && ow.k === 'prop') { props.hit(ow.p, 120, [u.x * 30, u.y * 30, u.z * 30], [hp.x, hp.y, hp.z]); fx.sparks(hp, 4, u.clone().negate(), 0xffe0b0, 2); energy -= 1.2; resume(); continue; }
      if (ow && (ow.k === 'junk' || ow.k === 'gib' || ow.k === 'ball')) { impulseKey(h.key, u.clone().multiplyScalar(rifle ? 25 : 10), hp); energy -= .6; resume(); continue; }
      // the ground or anything else stops it
      fx.puff(hp, .18, 0x8a857c, 3, .4); if (Math.random() < .5) fx.sparks(hp, 3, new V(0, 1, 0), 0xffe0b0, 2);
      energy = 0; o = hp; break;
    }
    travelled += 20; p.copy(o); pts.push(p.clone());
  }
  tracer(pts);
  people.alarm(from, rifle ? 70 : 55, 1.3, 'gun');
  return label;
}
function shoot() {
  const d = S.d, w = S.weapon;
  if (S.ammo[w] <= 0) { d.play('Pistol_Reload', .1, false, 1.3); S.ammo[w] = MAG[w]; S.atkT = w === 'rifle' ? 1.6 : 1.1; wsfx.ui(500); toast('Reloading'); return; }
  S.ammo[w]--; S.atkT = w === 'rifle' ? .1 : .2;
  aim(); faceAim(); d.play('Pistol_Shoot', .04, false, 1.6); d.later(.25, () => { if (d.state === 'alive' && d.curName === 'Pistol_Shoot') d.play('Pistol_Aim_Neutral', .12, true, 1); });
  const m = muzzle(); const spread = (S.aim ? .004 : .015) + S.recoil * .02 + (d.move.lengthSq() > .5 ? .012 : 0);
  const dir = S.aimPt.clone().sub(m).normalize().add(new V(rnd(-spread, spread), rnd(-spread, spread), rnd(-spread, spread))).normalize();
  Sfx.shot(); flash(m, w === 'rifle' ? .07 : .05); fx.addShake(w === 'rifle' ? .05 : .035);
  const lab = fire(m, dir, w, d);
  // recoil: the muzzle climbs, a bit sideways
  const kick = w === 'rifle' ? .018 : .03; S.pitch = Math.min(.65, S.pitch + kick); S.yaw += rnd(-kick, kick) * .4; S.recoil = Math.min(1, S.recoil + (w === 'rifle' ? .14 : .3));
  if (lab && lab !== 'flesh') feed('Hit: ' + lab);
}
function throwNade() {
  const d = S.d; if (S.nades <= 0) { toast('No grenades left. Spawn more in the menu.'); return; }
  S.nades--; S.atkT = .8; aim(); faceAim(); d.play('Sword_Attack', .06, false, 1.4); Sfx.whoosh(.6);
  d.later(.25, () => {
    const p = d.bodyPos(PIDX.chest).add(new V(0, .35, 0)).addScaledVector(new V(Math.sin(d.yaw), 0, Math.cos(d.yaw)), .45);
    const v = S.aimPt.clone().sub(p); const h = Math.hypot(v.x, v.z), dist = Math.min(26, h); const sp = Math.min(17, Math.sqrt(9.81 * Math.max(2, dist) / Math.sin(2 * .62)));
    const dir = new V(v.x / (h || 1), 0, v.z / (h || 1)); const vel = dir.multiplyScalar(Math.cos(.62) * sp).add(new V(0, Math.sin(.62) * sp, 0)).add(d.move.clone().multiplyScalar(.5));
    addNade(p, vel, 3);
  });
}
const NADE_MAT = new THREE.MeshStandardMaterial({ color: 0x3d4630, roughness: .7 });
function addNade(p, vel, fuse) {
  const b = phys.body(phys.sphere(.045, 900), [p.x, p.y, p.z], null, { motion: 'dynamic', layer: L_BALL, friction: .7, restitution: .3, ccd: true, mass: .45, angDamp: .4 });
  phys.setVel(b, [vel.x, vel.y, vel.z], [rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)]);
  const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), NADE_MAT); m.castShadow = Q.shadows; scene.add(m);
  const n = { b, m, t: fuse, key: phys.key(b) }; phys.owner.set(n.key, { k: 'ball', n }); balls.push(n); return n;
}
function attack() {
  const d = S.d; if (!d || S.car || d.state !== 'alive' || S.atkT > 0) return;
  if (S.tool) { useTool(S.tool); return; }
  if (S.weapon === 'pistol' || S.weapon === 'rifle') return shoot();
  if (S.weapon === 'grenade') return throwNade();
  swing();
}
function jump() { const d = S.d; if (d && !S.car && d.jump(S.run ? 5.6 : 5)) Sfx.whoosh(.4); }

// ======================================================================
// sandbox tools: aim with the cross, press fire
// ======================================================================
const TOOLS = [
  ['person', 'Spawn person'], ['sedan', 'Spawn sedan'], ['hatch', 'Spawn hatchback'], ['suv', 'Spawn SUV'], ['gas', 'Spawn gas tank'], ['nades', '+5 grenades'],
  ['grab', 'Grab'], ['freeze', 'Freeze'], ['weld', 'Weld'], ['rope', 'Rope'], ['delete', 'Delete'],
  ['bandage', 'Bandage'], ['medkit', 'Medkit'], ['adren', 'Adrenaline'], ['revive', 'Revive'],
];
let weldA = null;
function groundPoint() { const p = S.aimPt.clone(); if (p.distanceTo(S.d.pos) > 40) p.copy(S.d.pos).addScaledVector(new V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), 6); p.y = city.ground(p.x, p.z); return p; }
function aimedDummy() { return S.aimOwner && S.aimOwner.dummy ? S.aimOwner.dummy : null; }
function useTool(t) {
  const d = S.d; aim(); S.atkT = .25;
  if (t === 'person') {
    const p = groundPoint(); if (city.blocked(p.x, p.z, .2)) return toast('No room there');
    const n = people.spawnPerson(p.x, p.z, S.yaw + Math.PI); wsfx.ui(); feed('Person spawned'); return n;
  }
  if (t === 'sedan' || t === 'hatch' || t === 'suv') {
    if (cars.length >= 8) return toast('That is the limit of 8 cars');
    const p = groundPoint(); const c = new Car({ scene, phys, fx, sfx: wsfx, type: t, pos: p.add(new V(0, .6, 0)), yaw: S.yaw + Math.PI / 2 });
    hookCar(c); cars.push(c); wsfx.ui(); return;
  }
  if (t === 'gas') { if (gases.length >= 14) return toast('Enough gas tanks for one block'); const p = groundPoint(); addGas(p.add(new V(0, .5, 0))); wsfx.ui(); return; }
  if (t === 'nades') { S.nades += 5; toast('Grenades: ' + S.nades); wsfx.ui(); return; }
  const ow = S.aimOwner, key = S.aimKey;
  if (t === 'grab') {
    if (S.grab) { releaseGrab(); return; }
    if (!ow || !key) return toast('Aim at something to grab');
    if (ow.k === 'chunk' || ow.k === 'ground') return toast('That is still part of a building. Break it loose first.');
    if (ow.k === 'frozen') destr.unfreeze(ow.D);
    if (ow.k === 'prop') props.knock(ow.p, [0, 1, 0], null);
    const k2 = ow.k === 'frozen' ? ow.D.key : ow.k === 'prop' ? (ow.p.body ? phys.key(ow.p.body) : key) : key;
    if (ow.dummy) { if (ow.dummy.dormant) ow.dummy.wakeBody(); ow.dummy.grabbed(ow.part); }
    S.grab = { key: k2, dist: Math.max(1.6, S.aimPt.distanceTo(camera.position)), dummy: ow.dummy || null, car: ow.car || null };
    toast('Holding it. Fire again to drop it.'); return;
  }
  if (t === 'freeze') {
    if (!ow) return;
    if (ow.dummy) { const D = ow.dummy; D.freezeBody(!D.iced); toast(D.iced ? 'Frozen in place' : 'Unfrozen'); return; }
    if (ow.k === 'dyn') { destr.freeze(ow.D); toast('Frozen'); return; }
    if (ow.k === 'frozen') { destr.unfreeze(ow.D); toast('Unfrozen'); return; }
    if (ow.k === 'rig' || ow.k === 'junk' || ow.k === 'gas' || ow.k === 'gib' || ow.k === 'ball') {
      const id = bodyId(key); const kin = phys.bi.GetMotionType(id) !== J.EMotionType_Dynamic;
      if (ow.k === 'rig') ow.car.frozen = !kin;
      phys.bi.SetMotionType(id, kin ? J.EMotionType_Dynamic : J.EMotionType_Kinematic, J.EActivation_Activate); J.destroy(id);
      if (!kin) phys.setVel(keyBody(key), [0, 0, 0], [0, 0, 0]);
      toast(kin ? 'Unfrozen' : 'Frozen'); return;
    }
    return toast('Buildings already stand still');
  }
  if (t === 'weld' || t === 'rope') {
    if (!ow || !key) return toast('Aim at something');
    if (!weldA) { weldA = { key, p: S.aimPt.clone(), t }; toast((t === 'weld' ? 'Weld' : 'Rope') + ': now aim at the second thing'); return; }
    if (weldA.key === key) { weldA = null; return toast('Pick two different things'); }
    joinBodies(weldA, { key, p: S.aimPt.clone() }, t); weldA = null; return;
  }
  if (t === 'delete') return deleteKey(key, ow);
  // medicine: on the person you aim at, or yourself
  const D = aimedDummy() && aimedDummy().pos.distanceTo(d.pos) < 4 ? aimedDummy() : d;
  if (t === 'bandage') {
    const n = D.bleeders.length; D.bleeders = D.bleeders.filter(b => b.artery); for (const b of D.bleeders) b.rate *= .45;
    toast(n ? (D === d ? 'You' : 'They') + ': bleeding slowed' + (D.bleeders.length ? ', an artery still pumps' : ', all small cuts closed') : 'No bleeding to bandage'); wsfx.ui(700); return;
  }
  if (t === 'medkit') {
    D.bleeders = []; D.health = Math.min(100, D.health + 45); D.bloodVol = Math.min(5, D.bloodVol + .9); D.shock = false;
    if (D.organs) D.organs.lung = Math.max(0, D.organs.lung - 1);
    toast((D === d ? 'You' : 'They') + ' are patched up'); wsfx.ui(700); return;
  }
  if (t === 'adren') { D.adren = 30; if (D.state === 'down' && D.health > 0 && D.canStand) { D.downT = 0; D.getUp(); } if (D.organs) D.organs.ko = 0; toast('Adrenaline: 30 seconds of standing through it'); wsfx.ui(900); return; }
  if (t === 'revive') {
    if (D.state !== 'dead') return toast('They are not dead');
    if (D.headGone || D.bloodVol < .8 || (D.organs && D.organs.heart > 14 && D.bleeders.some(b => b.artery))) return toast('Too far gone to bring back');
    D.bleeders = []; D.bloodVol = Math.max(D.bloodVol, 2.6); if (D.organs) { D.organs.heart = 0; D.organs.ko = 0; } D._deathSaid = false; D.canStand = !(D.organs && D.organs.spine);
    D.revive(); toast('Heart started again'); wsfx.ui(1200); return;
  }
}
function releaseGrab() { if (!S.grab) return; if (S.grab.dummy) S.grab.dummy.released(); S.grab = null; }
function grabStep() {
  const G = S.grab; if (!G) return;
  if (!phys.owner.has(G.key)) { releaseGrab(); return; }
  const o = new V(), dir = new V(); camera.getWorldPosition(o); camera.getWorldDirection(dir);
  const tgt = o.addScaledVector(dir, G.dist), p = keyPos(G.key);
  const v = tgt.sub(p).multiplyScalar(9); if (v.length() > 18) v.setLength(18);
  const id = bodyId(G.key);
  if (phys.bi.GetMotionType(id) === J.EMotionType_Dynamic) { const jv = _jv(); jv.Set(v.x, v.y, v.z); phys.bi.SetLinearVelocity(id, jv); phys.bi.ActivateBody(id); }
  J.destroy(id);
}
function joinBodies(A, B, kind) {
  const bA = keyBody(A.key), bB = keyBody(B.key); if (!bA || !bB) return;
  if (bA.IsStatic() && bB.IsStatic()) return toast('Both of those are fixed in place');
  let s;
  if (kind === 'weld') { s = new J.FixedConstraintSettings(); s.mAutoDetectPoint = true; }
  else { s = new J.DistanceConstraintSettings(); const p1 = new J.RVec3(A.p.x, A.p.y, A.p.z), p2 = new J.RVec3(B.p.x, B.p.y, B.p.z); s.mPoint1 = p1; s.mPoint2 = p2; s.mMinDistance = 0; s.mMaxDistance = Math.max(.2, A.p.distanceTo(B.p)); }
  const c = s.Create(bA, bB); phys.ps.AddConstraint(c);
  for (const k of [A.key, B.key]) { const id = bodyId(k); phys.bi.ActivateBody(id); J.destroy(id); }
  const pa = keyPos(A.key), pb = keyPos(B.key);
  // remember the attach points in each body's own frame, for drawing and breaking
  const la = A.p.clone().sub(pa).applyQuaternion(keyQuat(A.key).invert()), lb = B.p.clone().sub(pb).applyQuaternion(keyQuat(B.key).invert());
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([A.p, B.p]), new THREE.LineBasicMaterial({ color: kind === 'weld' ? 0xffb040 : 0xd8d0b8 }));
  scene.add(line);
  welds.push({ c, a: A.key, b: B.key, la, lb, kind, len: A.p.distanceTo(B.p), line });
  wsfx.ui(kind === 'weld' ? 600 : 400); toast(kind === 'weld' ? 'Welded. Big forces still tear it.' : 'Roped. It snaps if pulled past its limit.');
}
function removeWeld(w) { try { phys.ps.RemoveConstraint(w.c); } catch (e) { } scene.remove(w.line); w.line.geometry.dispose(); const i = welds.indexOf(w); if (i >= 0) welds.splice(i, 1); }
function weldsFor(key) { for (const w of [...welds]) if (w.a === key || w.b === key) removeWeld(w); }
function updateWelds() {
  for (const w of [...welds]) {
    if (!phys.owner.has(w.a) && !phys.owner.has(w.b)) { removeWeld(w); continue; }
    let pa, pb;
    try { pa = w.la.clone().applyQuaternion(keyQuat(w.a)).add(keyPos(w.a)); pb = w.lb.clone().applyQuaternion(keyQuat(w.b)).add(keyPos(w.b)); } catch (e) { removeWeld(w); continue; }
    const g = w.line.geometry.attributes.position; g.setXYZ(0, pa.x, pa.y, pa.z); g.setXYZ(1, pb.x, pb.y, pb.z); g.needsUpdate = true;
    const gap = pa.distanceTo(pb);
    const broke = w.kind === 'weld' ? gap > .35 : gap > w.len * 1.3 + .25;
    if (broke) { removeWeld(w); fx.sparks(pa, 8, new V(0, 1, 0), 0xffc070, 3); wsfx.impact('steel', .3, .6, 1); feed(w.kind === 'weld' ? 'A weld tore' : 'A rope snapped'); }
  }
}
function deleteKey(key, ow) {
  if (!ow) return toast('Aim at something to delete');
  if (ow.dummy) { const D = ow.dummy; if (D === S.d) return toast('That is you'); if (D.inCar) people.unseat(D, false); for (const id of D.ids) weldsFor(id.GetIndexAndSequenceNumber()); people.removePerson(D); D.gone = true; feed('Person deleted'); return; }
  weldsFor(key);
  if (ow.k === 'rig') { const c = ow.car; if (S.car === c) exitCar(); if (c.driver) { const D = c.driver; people.unseat(D, false); } c.remove(); cars.splice(cars.indexOf(c), 1); phys.owner.delete(key); feed('Car deleted'); return; }
  if (ow.k === 'gas') { removeGas(ow.g); return; }
  if (ow.k === 'ball') { const n = ow.n; scene.remove(n.m); phys.remove(n.b); balls.splice(balls.indexOf(n), 1); return; }
  if (ow.k === 'gib') { const i = gibs.findIndex(g => phys.key(g.b) === key); if (i >= 0) { const g = gibs[i]; phys.remove(g.b); scene.remove(g.m); gibs.splice(i, 1); } return; }
  if (ow.k === 'junk') { const i = debris.findIndex(o => phys.key(o.body) === key); if (i >= 0) { const o = debris[i]; phys.remove(o.body); scene.remove(o.mesh); debris.splice(i, 1); } else if (ow.prop) { const P = ow.prop; phys.remove(P.body); P.body = null; scene.remove(P.g); for (const L of [props.loose, props.list]) { const j = L.indexOf(P); if (j >= 0) L.splice(j, 1); } } return; }
  if (ow.k === 'dyn') { destr._removeDyn(ow.D); return; }
  if (ow.k === 'frozen') { destr.unfreeze(ow.D); destr._removeDyn(ow.D); return; }
  toast('Buildings and the street stay. Break them instead.');
}
function removeGas(g) { if (g.gone) return; g.gone = true; weldsFor(g.key); scene.remove(g.m); phys.remove(g.b); gases.splice(gases.indexOf(g), 1); }

// ======================================================================
// cars: get in, drive, get out
// ======================================================================
function nearestCar(r = 3.4) { let best = null, bd = r; for (const c of cars) { const dd = c.pos.distanceTo(S.d.pos); if (dd < bd) { bd = dd; best = c; } } return best; }
function enterCar() {
  const d = S.d; if (!d || d.state !== 'alive' || S.car) return;
  const c = nearestCar(); if (!c) return toast('No car close enough. Walk up to a door.');
  if (c.dead) return toast('That one is burnt out');
  if (c.driver) { const o = c.driver; people.unseat(o, false); people.alarm(c.pos, 10, 1.2, 'crash'); feed('You pulled the driver out'); }
  if (d._held) d._held.visible = false;
  releaseGrab(); people.seat(d, c); S.car = c; c.engineOn = true; d.move.set(0, 0, 0);
  wsfx.beep(600); updPad(); toast('Driving. ' + (TOUCH ? 'GAS and BRAKE, stick to steer, EXIT to get out.' : 'W/S gas and brake, A/D steer, Space handbrake, F to get out.'));
}
function exitCar() {
  const c = S.car; if (!c) return;
  people.unseat(S.d, false); S.car = null; c.input.throttle = 0; c.input.brake = .5; c.input.steer = 0; c.input.handbrake = 1;
  if (S.d._held) S.d._held.visible = true; wsfx.setHum(0, false); updPad();
}
function driveInput() {
  const c = S.car, K = S.keys; if (!c) return;
  let thr = (K.w || K.arrowup || padHeld.gas) ? 1 : 0, brk = (K.s || K.arrowdown || padHeld.brake) ? 1 : 0;
  let st = 0; if (K.a || K.arrowleft) st += 1; if (K.d || K.arrowright) st -= 1;
  if (S.stick) st = -S.joy.x * 1.15;
  c.input.throttle = thr; c.input.brake = brk; c.input.steer = Math.max(-1, Math.min(1, st)); c.input.handbrake = (K[' '] || padHeld.hand) ? 1 : 0;
}

// ======================================================================
// HUD and input
// ======================================================================
const padHeld = {};
function buildHud() {
  if ($('#hud')) return;
  const h = document.createElement('div'); h.id = 'hud';
  h.innerHTML = `<div class="hurt"></div><div class="x"></div>
  <div class="bars"><div class="who">YOU</div><div class="bar"><i class="hp"></i></div><div class="bar bl"><i class="bl"></i></div><div class="sub"></div></div>
  <div class="toast"></div><div class="feed"></div><div class="speedo"></div>
  <div class="top"><button class="b-menu">Menu</button></div>
  <div class="stick"><i></i></div>
  <div class="pad"><button class="b-a">HIT</button><button class="b-b">JUMP</button><button class="b-c">AIM</button><button class="b-d">RUN</button><button class="b-e">WEAPON</button><button class="b-f">CAR</button><button class="b-g">LOCK</button></div>
  <div class="help">WASD move · Shift run · Space jump · click hit/fire · right click aim · Q weapon · F get in or out of a car · Tab lock on · 1-6 weapons · T tools · M menu</div>
  <div class="dead"><b>YOU DIED</b><button class="b-again">Get up again</button><button class="b-new">New body</button></div>`;
  document.body.appendChild(h);
  const hold = (sel, down, up) => {
    const b = h.querySelector(sel);
    b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); b.classList.add('dn'); unlockAudio(); down(); });
    const u = () => { b.classList.remove('dn'); if (up) up(); };
    b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u);
  };
  hold('.b-a', () => { if (S.car) padHeld.gas = 1; else { S.held = true; attack(); } }, () => { padHeld.gas = 0; S.held = false; });
  hold('.b-b', () => { if (S.car) padHeld.brake = 1; else jump(); }, () => { padHeld.brake = 0; });
  hold('.b-c', () => { if (S.car) padHeld.hand = 1; else S.aim = true; }, () => { padHeld.hand = 0; S.aim = false; });
  hold('.b-d', () => { if (S.car) return; S.runLock = !S.runLock; S.run = S.runLock; h.querySelector('.b-d').style.background = S.runLock ? 'rgba(201,57,47,.85)' : ''; });
  hold('.b-e', () => { if (!S.car) equip(WEAPONS[(WEAPONS.indexOf(S.weapon) + 1) % WEAPONS.length]); });
  hold('.b-f', () => { S.car ? exitCar() : enterCar(); });
  hold('.b-g', () => { toggleLock(); });
  h.querySelector('.b-menu').onclick = e => { e.stopPropagation(); openMenu(); };
  h.querySelector('.b-again').onclick = e => { e.stopPropagation(); respawn(false); };
  h.querySelector('.b-new').onclick = e => { e.stopPropagation(); respawn(true); };
}
function updPad() {
  const set = (c, t) => { const b = $('#hud .' + c); if (b) { b.textContent = t; b.style.display = t ? '' : 'none'; } };
  set('b-g', S.car ? '' : 'LOCK');
  if (S.car) { set('b-a', 'GAS'); set('b-b', 'BRAKE'); set('b-c', 'HAND'); set('b-f', 'EXIT'); set('b-e', ''); set('b-d', ''); }
  else { set('b-a', S.tool ? 'USE' : /pistol|rifle/.test(S.weapon) ? 'FIRE' : S.weapon === 'grenade' ? 'THROW' : 'HIT'); set('b-b', 'JUMP'); set('b-c', 'AIM'); set('b-f', 'CAR'); set('b-e', S.tool ? 'WEAPON' : WNAME[S.weapon].toUpperCase()); set('b-d', 'RUN'); }
}
function toggleLock() {
  if (S.lockOn) { S.lockOn = false; S.lockO = null; toast('Lock off'); return; }
  const d = S.d; let best = null, bs = 1e9; const fw = new V(Math.sin(S.yaw), 0, Math.cos(S.yaw));
  for (const o of people.all) { if (o === d || o.gone || o.state === 'dead' || o.seated) continue; const v = o.pos.clone().sub(d.pos); const dist = v.length(); if (dist > 25) continue; const c = (v.x * fw.x + v.z * fw.z) / (dist || 1); const s = dist * (1.6 - c); if (c > .2 && s < bs) { bs = s; best = o; } }
  if (!best) return toast('Nobody in front to lock on to');
  S.lockOn = true; S.lockO = best; toast('Locked on');
}
function respawn(fresh) {
  const d = S.d; $('#hud .dead').style.display = 'none';
  if (!fresh && !d.headGone) { d.bleeders = []; d.bloodVol = 5; d.health = 100; if (d.organs) { d.organs.heart = 0; d.organs.lung = 0; d.organs.ko = 0; d.organs.spine = false; d.organs.liver = false; } d.broken && d.broken.clear && d.broken.clear(); d.canStand = true; d._deathSaid = false; d.revive(); return; }
  const at = d.pos.clone().add(new V(1.2, 0, 1.2)); if (city.blocked(at.x, at.z)) at.copy(city.parkingSpots()[0]);
  d.player = false; d.mode = 'ext'; if (d._held) { d._held.removeFromParent(); d._held = null; }
  const n = people.spawnPerson(at.x, at.z, S.yaw, { kit: players(), driver: true }); makePlayer(n);
}

// pointer and keys
const cv = renderer.domElement;
function lockMouse() { if (TOUCH || !cv.requestPointerLock) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
addEventListener('keydown', e => {
  if (!ready || !S.d) return; if ($('#menu').classList.contains('open')) { if (e.key === 'Escape' || e.key.toLowerCase() === 'm') closeMenu(); return; }
  const k = e.key.toLowerCase(); if (S.keys[k]) return; S.keys[k] = true;
  if (k === ' ') { e.preventDefault(); if (!S.car) jump(); }
  else if (k === 'shift') S.run = true;
  else if (k === 'f') { S.car ? exitCar() : enterCar(); }
  else if (k === 'q') { if (!S.car) equip(WEAPONS[(WEAPONS.indexOf(S.weapon) + 1) % WEAPONS.length]); }
  else if (k === 'tab') { e.preventDefault(); toggleLock(); }
  else if (k === 'm' || k === 'escape') openMenu();
  else if (k === 't') openMenu('tools');
  else if (k === 'r' && /pistol|rifle/.test(S.weapon) && S.ammo[S.weapon] < MAG[S.weapon]) { S.ammo[S.weapon] = 0; attack(); }
  else if (/^[1-6]$/.test(k) && !S.car) equip(WEAPONS[+k - 1]);
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); S.keys[k] = false; if (k === 'shift') S.run = S.runLock; });
addEventListener('blur', () => { for (const k in S.keys) S.keys[k] = false; S.held = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (!ready || !S.d) return; unlockAudio();
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement !== cv) { lockMouse(); S.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; return; }
    if (e.button === 2) S.aim = true; else if (e.button === 0) { S.held = true; attack(); }
    return;
  }
  if (e.clientX < innerWidth * .42 && !S.stick) {
    S.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('#hud .stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('#hud .stick i').style.transform = '';
  } else if (!S.look) S.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
});
addEventListener('pointermove', e => {
  if (!ready || !S.d) return;
  if (document.pointerLockElement === cv && e.pointerType === 'mouse') { const k = S.aim ? .55 : 1; S.yaw -= e.movementX * .0036 * k; S.pitch = Math.max(-1.2, Math.min(.7, S.pitch - e.movementY * .003 * k)); S.lastLook = performance.now(); return; }
  if (S.stick && e.pointerId === S.stick.id) {
    const dx = e.clientX - S.stick.x, dy = e.clientY - S.stick.y, l = Math.hypot(dx, dy), m = Math.min(1, l / 50);
    S.joy.set(l > 0 ? dx / l * m : 0, 0, l > 0 ? dy / l * m : 0); const c = Math.min(l, 50); $('#hud .stick i').style.transform = `translate(${l ? dx / l * c : 0}px,${l ? dy / l * c : 0}px)`;
    S.run = m > .93 || S.runLock; return;
  }
  if (S.look && e.pointerId === S.look.id) {
    const sens = (e.pointerType === 'mouse' ? .006 : .0075) * (S.aim ? .55 : 1);
    S.yaw -= (e.clientX - S.look.x) * sens; S.pitch = Math.max(-1.2, Math.min(.7, S.pitch - (e.clientY - S.look.y) * sens * .8)); S.look.x = e.clientX; S.look.y = e.clientY; S.lastLook = performance.now();
  }
});
addEventListener('pointerup', e => {
  if (!ready || !S.d) return;
  if (e.pointerType === 'mouse') { if (e.button === 2) S.aim = false; if (e.button === 0) S.held = false; S.look = null; return; }
  if (S.stick && e.pointerId === S.stick.id) { S.stick = null; S.joy.set(0, 0, 0); $('#hud .stick').style.display = 'none'; S.run = S.runLock; }
  if (S.look && e.pointerId === S.look.id) { const L = S.look; S.look = null; if (Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 10 && performance.now() - L.t < 230 && !S.car) attack(); }
});
addEventListener('pointercancel', e => { if (S.stick && e.pointerId === S.stick.id) { S.stick = null; S.joy.set(0, 0, 0); $('#hud .stick').style.display = 'none'; } if (S.look && e.pointerId === S.look.id) S.look = null; });

// ======================================================================
// menu
// ======================================================================
let xray = false;
function openMenu(sec) {
  let m = $('#menu');
  if (!m) { m = document.createElement('div'); m.id = 'menu'; document.body.appendChild(m); }
  if (document.pointerLockElement) document.exitPointerLock();
  const g = globalThis.SF_GORE, b = (id, t, on) => `<button data-a="${id}" class="${on ? 'on' : ''}">${t}</button>`;
  m.innerHTML = `<button class="close" data-a="close">Back to the street</button>
  <h2>WEAPONS</h2><div class="grid">${WEAPONS.map((w, i) => b('w:' + w, (i + 1) + ' ' + WNAME[w], !S.tool && S.weapon === w)).join('')}</div>
  <h2 id="m-tools">TOOLS</h2><div class="grid">${TOOLS.map(([id, t]) => b('t:' + id, t, S.tool === id)).join('')}</div>
  <h2>WORLD</h2>
  <div class="row">Time of day <input type="range" min="6" max="19.5" step=".25" value="${hour}" data-a="hour"><span class="hv">${fmtHour(hour)}</span></div>
  <div class="grid">${b('xray', 'X-ray: building stress', xray)}${b('clear', 'Clear blood and rubble')}${b('calm', 'Calm everyone down')}${b('reset', 'Rebuild the block')}</div>
  <h2>GORE</h2><div class="grid">${b('g:0', 'Off', g === 0)}${b('g:1', 'Normal', g === 1)}${b('g:2', 'Extreme', g === 2)}</div>
  <h2>GRAPHICS</h2><div class="grid">${['auto', 'low', 'med', 'high'].map(n => b('q:' + n, n === 'auto' ? 'Auto' : n === 'med' ? 'Medium' : n[0].toUpperCase() + n.slice(1), qName === n)).join('')}</div>
  <p class="info">Graphics drops shadows and resolution first, then caps how much rubble stays loose. Changing it reloads the block.<br>
  Everything here runs on one physics world: people have about 5 litres of blood, real organs and bones; buildings stand on their supports floor by floor; cars weigh about 1.4 tonnes and crumple.<br>
  <span class="stats"></span></p>`;
  m.classList.add('open');
  m.onclick = e => { const a = e.target.dataset && e.target.dataset.a; if (!a) return; menuAct(a, e.target); };
  m.oninput = e => { if (e.target.dataset.a === 'hour') { hour = +e.target.value; setHour(hour); store.set('hour', hour); m.querySelector('.hv').textContent = fmtHour(hour); } };
  const st = destr.stats(); m.querySelector('.stats').textContent = `Right now: ${people.all.length} people, ${cars.length} cars, ${st.dyn || 0} loose pieces of building.`;
  if (sec === 'tools') m.querySelector('#m-tools').scrollIntoView();
}
function closeMenu() { const m = $('#menu'); if (m) m.classList.remove('open'); if (!TOUCH) lockMouse(); }
function fmtHour(h) { const H = Math.floor(h), M = Math.round((h - H) * 60); const ap = H >= 12 ? 'PM' : 'AM'; return ((H + 11) % 12 + 1) + ':' + String(M).padStart(2, '0') + ' ' + ap; }
function menuAct(a) {
  if (a === 'close') return closeMenu();
  if (a.startsWith('w:')) { if (S.car) exitCar(); equip(a.slice(2)); return closeMenu(); }
  if (a.startsWith('t:')) { if (S.car) exitCar(); S.tool = a.slice(2); weldA = null; updPad(); toast(TOOLS.find(t => t[0] === S.tool)[1] + ': aim with the cross and ' + (TOUCH ? 'press USE' : 'click')); return closeMenu(); }
  if (a.startsWith('g:')) { globalThis.SF_GORE = +a.slice(2); store.set('gore', globalThis.SF_GORE); return openMenu(); }
  if (a.startsWith('q:')) { store.set('gfx', a.slice(2)); location.search = ''; return location.reload(); }
  if (a === 'xray') { xray = !xray; destr.stressView(xray); return openMenu(); }
  if (a === 'clear') {
    gx.blood.clear(); for (const g of gibs) { phys.remove(g.b); scene.remove(g.m); } gibs.length = 0;
    for (const o of debris) { phys.remove(o.body); scene.remove(o.mesh); } debris.length = 0;
    for (const D of [...destr.dyn, ...destr.frozen]) destr._removeDyn(D);
    fx.clear(); toast('Cleaned up'); return closeMenu();
  }
  if (a === 'calm') { for (const d of people.peds) if (d.brain) { d.brain.fear = 0; d.brain.st = 'walk'; } people.threats.length = 0; toast('The street calms down'); return closeMenu(); }
  if (a === 'reset') { location.reload(); }
}

// ======================================================================
// contacts after each physics step: cars crashing, props, gibs, grenades
// ======================================================================
const pairT = new Map();
let simT = 0;
function carEvents(events) {
  const own = phys.owner;
  for (const e of events) {
    if (e.rel < 2) continue;
    for (const [me, other, sgn] of [[e.a, e.b, -1], [e.b, e.a, 1]]) {
      const o = own.get(me); if (!o || o.k !== 'rig') continue;
      const oo = own.get(other); if (oo && (oo.dummy || oo.k === 'gib' || oo.k === 'ball')) continue;
      if (!oo || oo.k === 'ground') { if (Math.abs(e.ny) > .7) continue; }
      const c = o.car, pk = me + ':' + other; if ((pairT.get(pk) || -9) > simT - .15) continue; pairT.set(pk, simT);
      const inward = new V(e.nx, e.ny, e.nz).multiplyScalar(sgn);
      let om = me === e.a ? e.mb : e.ma; if (oo && oo.k === 'prop') om = oo.p.mass; if (oo && oo.k === 'chunk') om = 0;
      const pt = new V(e.x, e.y, e.z);
      const sev = c.crash(pt, inward, e.rel, om) || 0;
      if (oo && oo.k === 'prop') props.hit(oo.p, e.rel * 140, [-inward.x * e.rel * 40, 0, -inward.z * e.rel * 40], [pt.x, pt.y, pt.z]);
      if (e.rel > 6) people.alarm(pt, 30, .9, 'crash');
      // the people inside: thrown through the windscreen if not belted, hurt either way
      const D = c.driver;
      if (D && e.rel > 7) {
        const frontal = inward.dot(c.fwd) < -.5, belted = D.player ? true : !!(D.brain && D.brain.belt);
        const hurt = Math.max(0, e.rel - 7) * (belted ? 2.2 : 4.5);
        D.health -= hurt; if (D.player) S.hurtT = Math.min(1, S.hurtT + hurt / 30);
        if (e.rel > (belted ? 16 : 11)) people.headBlow(D, e.rel * (belted ? 7 : 13));
        const throwIt = frontal && ((!belted && e.rel > 13) || e.rel > 30);
        if (throwIt) {
          const v = (c.prevVel || c.vel).clone().multiplyScalar(.85).add(new V(0, 2, 0));
          c.breakGlass('ws'); fx.shards(c.pos.clone().addScaledVector(c.fwd, 1).add(new V(0, .6, 0)), new V(.6, .3, .2), 0xcfe6ee, 26);
          if (D.player) { S.car = null; updPad(); wsfx.setHum(0, false); }
          people.unseat(D, true, v); D.health -= e.rel * 1.5; feed(D.player ? 'You went through the windscreen' : 'Driver thrown through the windscreen');
          if (D.health <= 0 && D.state !== 'dead') D.kill();
        } else if (D.health <= 0 && D.state !== 'dead') D.kill();
      }
      void sev;
    }
  }
}
function propEvents(events) {
  const own = phys.owner;
  for (const e of events) {
    for (const [me, other] of [[e.a, e.b], [e.b, e.a]]) {
      const o = own.get(me); if (!o || o.k !== 'prop') continue; const oo = own.get(other); if (!oo || oo.k === 'rig' || oo.k === 'ground') continue;
      const m = me === e.a ? e.mb : e.ma; const mag = e.rel * Math.min(2000, m || 0);
      if (mag > o.p.hp) props.hit(o.p, mag, [e.nx * e.rel * 20, 0, e.nz * e.rel * 20], [e.x, e.y, e.z]);
    }
    // bits of people hitting the ground leave blood
    const A = own.get(e.a), B = own.get(e.b);
    if (e.rel > 2.5 && ((A && A.k === 'gib') || (B && B.k === 'gib')) && globalThis.SF_GORE > 0) { gx.blood.pool(e.x, e.z, .12 + Math.random() * .1); }
    // grenade bounce sound
    if (e.rel > 2 && ((A && A.k === 'ball') || (B && B.k === 'ball'))) wsfx.impact('steel', .15, .2);
    // gas cylinders dropped hard can rupture
    for (const X of [A, B]) if (X && X.k === 'gas' && e.rel > 14 && Math.random() < .3) lightGas(X.g, .4);
  }
}

// ======================================================================
// the frame loop
// ======================================================================
const STEP = 1 / 60; let acc = 0, last = performance.now(), physMs = 0, frameN = 0, fpsT = 0, fps = 60;
const dhooks = {
  hit: (kind, c, dmg, pt) => { void kind; void c; void dmg; void pt; },
  dynHit: (k, D, e) => { void k; void D; void e; },
};
function stepWorld() {
  pt('s.cars', () => { for (const c of cars) { if (!c.frozen) c.prePhysics(STEP); c.prevVel = c.prevVel || new V(); c.prevVel.copy(c.vel); } });
  pt('s.dupd', () => { for (const d of people.all) { if (d.gone) continue; d.update(STEP); } });
  pt('s.dpre', () => { for (const d of people.all) { if (d.gone) continue; d.prePhysics(STEP); } });
  grabStep();
  phys.events.length = 0;
  const t0 = performance.now(); phys.step(STEP); const pm = performance.now() - t0; physMs = physMs * .9 + pm * .1; if (PROF) PROF['s.phys'] = (PROF['s.phys'] || 0) + pm;
  for (const c of cars) c.sync();
  const ev = phys.events;
  pt('s.ev', () => { destr.handle(ev, dhooks);
  people.contacts(ev, phys.owner);
  carEvents(ev); propEvents(ev);
  destr.postEvents(); });
  simT += STEP;
}
function updateObjects(dt) {
  // grenades
  for (const n of [...balls]) {
    n.t -= dt; const p = keyPos(n.key); n.m.position.copy(p); n.m.quaternion.copy(keyQuat(n.key));
    if (n.t <= 0) { scene.remove(n.m); weldsFor(n.key); phys.remove(n.b); balls.splice(balls.indexOf(n), 1); explode(p.add(new V(0, .1, 0)), 1); }
  }
  // gas tanks: lit ones hiss, then go up
  for (const g of [...gases]) {
    const p = keyPos(g.key); g.m.position.copy(p); g.m.quaternion.copy(keyQuat(g.key));
    if (g.lit) { g.lit -= dt; fx.fire(p.clone().add(new V(0, .45, 0)), 1); if (Math.random() < .3) fx.sparks(p.clone().add(new V(0, .4, 0)), 2, new V(0, 1, 0), 0xffc070, 2); if (g.lit <= 0) { removeGas(g); explode(p, 1.3); } }
  }
  for (const g of gibs) { const id = bodyId(phys.key(g.b)); const p = phys.bi.GetPosition(id), q = phys.bi.GetRotation(id); g.m.position.set(p.GetX(), p.GetY(), p.GetZ()); g.m.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); J.destroy(id); }
  for (let i = debris.length - 1; i >= 0; i--) {
    const o = debris[i]; o.t += dt; if (!o.body) continue;
    const p = o.body.GetPosition(), q = o.body.GetRotation(); o.mesh.position.set(p.GetX(), p.GetY(), p.GetZ()); o.mesh.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    if (debris.length > 40 && o.t > 30) { phys.remove(o.body); scene.remove(o.mesh); debris.splice(i, 1); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t += dt; t.l.material.opacity = .55 * (1 - t.t / .12); if (t.t > .12) { scene.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); tracers.splice(i, 1); } }
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t += dt; f.m.material.opacity = .5 * (1 - f.t / .06); f.m.scale.setScalar(f.s * (1 + f.t * 12)); if (f.t > .06) { scene.remove(f.m); f.m.material.dispose(); flashes.splice(i, 1); } }
  // people on fire
  for (const d of people.all) {
    if (!(d.onFire > 0)) continue; d.onFire -= dt; d.burnT += dt;
    const p = d.bodyPos(PIDX.chest); if (Math.random() < .6) fx.fire(p.add(new V(rnd(-.15, .15), rnd(-.3, .4), rnd(-.15, .15))), 1);
    if (d.state !== 'dead') { d.health -= dt * 7; if (d.health <= 0) d.kill(); if (d.brain && d.state === 'alive') { d.brain.fear = 1.5; if (d.brain.st !== 'flee') people._set(d, 'flee', 4); } }
    if (Math.random() < dt * 2) { const parts = [PIDX.chest, PIDX.belly, PIDX.uarm_l, PIDX.uarm_r, PIDX.thigh_l, PIDX.thigh_r, PIDX.head]; const pt = parts[(Math.random() * parts.length) | 0]; d.paint.splat(pt, d.bodyPos(pt), d.burnT > 5 ? 'char' : 'burn', 1.6); }
  }
  // welds and ropes
  updateWelds();
}
// ---------- the camera ----------
const _camT = new V();
function updateCamera(dt) {
  const d = S.d; if (!d) return;
  const alive = d.state === 'alive';
  if (S.car) {
    // chase camera: behind and above, swings with the car, looks ahead
    const c = S.car; const f = c.fwd.clone().setY(0).normalize(); const carYaw = Math.atan2(f.x, f.z);
    if (!S.lastLook || performance.now() - S.lastLook > 1500) { let dy = carYaw - S.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += dy * Math.min(1, dt * 3); S.pitch += (-.2 - S.pitch) * Math.min(1, dt * 2); }
    const dist = 6.2 + Math.min(3, c.speed * .06);
    const cp = Math.cos(S.pitch); const off = new V(-Math.sin(S.yaw) * cp, -Math.sin(S.pitch) + .12, -Math.cos(S.yaw) * cp);
    _camT.copy(c.pos).add(new V(0, 1.2, 0));
    const want = _camT.clone().addScaledVector(off, dist); want.y = Math.max(city.ground(want.x, want.z) + .4, want.y);
    camera.position.lerp(want, Math.min(1, dt * 8)); camera.lookAt(_camT.clone().addScaledVector(f, 3));
  } else {
    const pel = d.bodyPos(0); S.focus.lerp(pel, Math.min(1, dt * (alive ? 10 : 4)));
    const head = S.focus.clone(); head.y = Math.max(head.y + .5, city.ground(head.x, head.z) + .7);
    const fw = new V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), rt = new V(-fw.z, 0, fw.x);
    const cp = Math.cos(S.pitch), off = new V(-Math.sin(S.yaw) * cp, -Math.sin(S.pitch), -Math.cos(S.yaw) * cp);
    let dist = (S.aim ? 1.6 : S.camDist) * (alive ? 1 : 1.4);
    const sh = (S.aim ? .62 : .5) * (alive ? 1 : 0);
    // pull in when a wall is behind you
    const o = head.clone().addScaledVector(rt, -sh); const h = phys.ray([o.x, o.y, o.z], [off.x * dist, off.y * dist, off.z * dist], 0);
    if (h) { const ow = phys.owner.get(h.key); if (!ow || !ow.dummy) dist = Math.max(.6, dist * h.f - .2); }
    const want = head.clone().addScaledVector(off, dist).addScaledVector(rt, -sh); want.y = Math.max(city.ground(want.x, want.z) + .25, want.y);
    camera.position.lerp(want, Math.min(1, dt * 16));
    camera.lookAt(head.clone().addScaledVector(off, -8).addScaledVector(rt, -sh));
  }
  const fov = S.aim && !S.car ? 48 : 62 + (S.car ? Math.min(10, S.car.speed * .25) : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
  // shake
  if (fx.shake > 0) { const s = fx.shake * .08; camera.position.add(new V(rnd(-s, s), rnd(-s, s), rnd(-s, s))); }
}
// ---------- the player on foot, every frame ----------
function updatePlayer(dt) {
  const d = S.d; if (!d) return;
  if (d.gone || !people.all.includes(d)) { respawn(true); return; }
  people.body(d, dt);
  S.atkT -= dt; S.comboT -= dt; S.recoil = Math.max(0, S.recoil - dt * 2.2); if (S.lockT > 0) S.lockT -= dt;
  if (S.held && S.weapon === 'rifle' && !S.tool) attack();
  if (S.car) { driveInput(); wsfx.setHum(S.car.speed, S.car.engineOn && !S.car.dead); if (S.car.dead) { exitCar(); toast('The engine is dead'); } }
  else {
    const K = S.keys; let ix = S.joy.x, iz = S.joy.z;
    if (K.w || K.arrowup) iz -= 1; if (K.s || K.arrowdown) iz += 1; if (K.a || K.arrowleft) ix -= 1; if (K.d || K.arrowright) ix += 1;
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fw = new V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), rt = new V(-fw.z, 0, fw.x);
    S.moveDir.set(0, 0, 0).addScaledVector(fw, -iz).addScaledVector(rt, -ix);
    const mag = Math.min(1, S.moveDir.length()), alive = d.state === 'alive';
    const busy = /Punch_|Sword_Attack|Pistol_Shoot|Pistol_Reload|Jump_/.test(d.curName || '');
    if (S.lungeT > 0 && alive && !(S.lockO && S.lockO.pos.distanceTo(d.pos) < .72)) { S.lungeT -= dt; d.move.copy(S.lungeDir).multiplyScalar(4.2); }
    else {
      const gun = /pistol|rifle/.test(S.weapon) && !S.tool;
      const sp = !alive ? 0 : (S.run && !S.aim ? 5.2 : mag > .6 ? 2.6 : 1.3) * people.speedMul(d) * (d.canStand ? 1 : 0) * (S.aim ? .55 : 1);
      d.move.copy(S.moveDir).setLength(mag > .05 ? sp * mag : 0);
      // do not walk through walls
      const nx = d.pos.x + d.move.x * dt * 3, nz = d.pos.z + d.move.z * dt * 3;
      if (city.blocked(nx, nz, .25)) { if (!city.blocked(nx, d.pos.z, .25)) d.move.z = 0; else if (!city.blocked(d.pos.x, nz, .25)) d.move.x = 0; else d.move.set(0, 0, 0); }
      const fighting = S.atkT > -.6 || S.aim || (gun && S.held);
      if (S.lockOn && S.lockO && !S.lockO.gone && S.lockO.state !== 'dead' && S.lockO.pos.distanceTo(d.pos) < 30) {
        const v = S.lockO.bodyPos(PIDX.chest).sub(d.bodyPos(PIDX.chest)); d.yaw = Math.atan2(v.x, v.z);
        let dy = Math.atan2(v.x, v.z) - S.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += dy * Math.min(1, dt * 6);
        S.pitch += (Math.atan2(-v.y, Math.hypot(v.x, v.z)) * .6 - .08 - S.pitch) * Math.min(1, dt * 4);
      } else { if (S.lockOn) { S.lockOn = false; S.lockO = null; }
        if (S.lockT > 0 && S.lockO) { const v = S.lockO.bodyPos(PIDX.chest).sub(d.bodyPos(PIDX.chest)); if (v.x * v.x + v.z * v.z > .02) d.yaw = Math.atan2(v.x, v.z); }
        else if (fighting) { aim(); faceAim(); }
        else if (mag > .1) { const want = Math.atan2(S.moveDir.x, S.moveDir.z); let dy = want - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 10); }
      }
      if (alive && !busy && !(d.riseT > 0) && d.jumpV === undefined) {
        const v = d.move.length(); const limp = d.broken && [...d.broken].some(p => /thigh|shin|foot/.test(PARTS[p].n));
        if (v > 3.4) { d.play('Sprint_Loop', .2, true); d.cur.timeScale = v / 6.0; }
        else if (v > 1.9) { d.play('Jog_Fwd_Loop', .2, true); d.cur.timeScale = v / 3.6; }
        else if (v > .15) { d.play(limp || d.health < 40 ? 'Walk_Formal_Loop' : 'Walk_Loop', .2, true); d.cur.timeScale = v / 1.1; }
        else d.play(gun ? (S.aim || S.held ? 'Pistol_Aim_Neutral' : 'Pistol_Idle_Loop') : (S.weapon === 'bat' || S.weapon === 'knife') && !S.tool ? 'Sword_Idle' : d.health < 35 ? 'Crouch_Idle_Loop' : 'Idle_Loop', .25, true);
      }
    }
  }
  // hud
  const hp = $('#hud .hp'); if (!hp) return;
  hp.style.width = Math.max(0, d.health) + '%'; $('#hud .bl').style.width = Math.max(0, d.bloodVol / 5 * 100) + '%';
  if (d.health < S.lastHp - 1) S.hurtT = Math.min(1, S.hurtT + (S.lastHp - d.health) / 25);
  S.lastHp = d.health; S.hurtT = Math.max(0, S.hurtT - dt * 1.3);
  const low = d.health < 35 || d.bloodVol < 3.2 ? .35 + Math.sin(performance.now() / 260) * .15 : 0;
  const hv = Math.round(Math.max(S.hurtT * .8, low) * 40) / 40; if (hv !== S.hv) { S.hv = hv; $('#hud .hurt').style.opacity = hv; }
  $('#hud .dead').style.display = d.state === 'dead' ? 'block' : 'none';
  const w = S.tool ? TOOLS.find(t => t[0] === S.tool)[1] : WNAME[S.weapon] + (/pistol|rifle/.test(S.weapon) ? '  ' + S.ammo[S.weapon] + '/' + MAG[S.weapon] : S.weapon === 'grenade' ? '  x' + S.nades : '');
  $('#hud .who').textContent = d.state === 'dead' ? 'DEAD' : d.state === 'down' ? 'DOWN' : S.car ? 'DRIVING' : w.toUpperCase();
  const st = []; if (d.bleeders.length) st.push(d.bleeders.some(b => b.artery) ? 'artery bleeding' : 'bleeding'); if (d.broken && d.broken.size) st.push('broken bone'); if (d.organs && d.organs.lung) st.push('hard to breathe'); if (d.shock) st.push('in shock'); if (d.adren > 0) st.push('adrenaline'); if (d.onFire > 0) st.push('ON FIRE');
  const sub = $('#hud .sub'); const stx = st.join(' · '); if (sub.textContent !== stx) sub.textContent = stx;
  const sp = $('#hud .speedo'); if (S.car) { sp.style.display = 'block'; sp.innerHTML = Math.round(S.car.speed * 3.6) + '<small>km/h</small>'; } else sp.style.display = 'none';
  $('#hud .x').classList.toggle('off', !!S.car);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#hud .toast').classList.remove('on'); }
  let fd = false; for (let i = feedL.length - 1; i >= 0; i--) { feedL[i].life -= dt; if (feedL[i].life <= 0) { feedL.splice(i, 1); fd = true; } } if (fd || (frameN % 20 === 0 && feedL.length)) drawFeed();
}
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(); let dt = Math.min(.1, (now - last) / 1000); last = now;
  frameN++; fpsT += dt; if (fpsT > .5) { fps = Math.round(frameN / fpsT); frameN = 0; fpsT = 0; }
  if (!ready) return;
  tick(dt);
  const t0 = performance.now(); renderer.render(scene, camera); if (PROF) PROF.render = (PROF.render || 0) + performance.now() - t0;
}
let PROF = null;
const pt = (k, f) => { if (!PROF) return f(); const t = performance.now(); f(); PROF[k] = (PROF[k] || 0) + performance.now() - t; };
function tick(dt) {
  if (hitStopT > 0) { hitStopT -= dt; dt *= .15; }
  acc += dt; let n = 0;
  pt('step', () => { while (acc >= STEP && n < Q.steps) { stepWorld(); acc -= STEP; n++; } });
  if (n === Q.steps) acc = 0;
  pt('player', () => updatePlayer(dt));
  pt('bodies', () => { for (const d of people.all) { if (d.gone) continue; d.sync(); d.updateGore(dt, gx); } });
  pt('blood', () => gx.blood.update(dt)); pt('fx', () => fx.update(dt)); pt('destr', () => destr.update(dt)); pt('city', () => { city.update(dt); props.update(dt); });
  pt('cars', () => { for (const c of cars) c.update(dt, simT); });
  pt('people', () => people.update(dt, camera.position, S.d ? S.d.pos : null));
  pt('objects', () => updateObjects(dt));
  pt('camera', () => updateCamera(dt));
  wsfx.tick && wsfx.tick();
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// test hook (headless checks drive the sim through this)
window.SF = {
  ready: false, errs, get Q() { return Q; }, get phys() { return phys; }, get people() { return people; }, get cars() { return cars; }, get destr() { return destr; }, get city() { return city; }, get S() { return S; }, get player() { return S.d; },
  explode: (x, y, z, p) => explode(new V(x, y, z), p || 1), fire: (from, dir, gun) => fire(new V(...from), new V(...dir), gun || 'pistol', S.d),
  enterCar, exitCar, equip, attack, useTool: t => { S.tool = t; useTool(t); }, addNade: (p, v) => addNade(new V(...p), new V(...v), 2),
  prof(on) { const p = PROF; PROF = on ? {} : null; return p; },
  sim(sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) { acc = STEP; tick(STEP); } },
  state() {
    const st = destr.stats();
    return { fps, physMs: +physMs.toFixed(2), people: people.all.length, alive: people.all.filter(d => d.state === 'alive').length, dead: people.all.filter(d => d.state === 'dead').length, fleeing: people.peds.filter(d => d.brain && d.brain.st === 'flee').length, cars: cars.map(c => ({ sp: +c.speed.toFixed(1), hp: Math.round(c.health), x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), driver: !!c.driver, dead: c.dead })), destr: st, gibs: gibs.length, gases: gases.length, player: S.d ? { x: +S.d.pos.x.toFixed(2), z: +S.d.pos.z.toFixed(2), hp: Math.round(S.d.health), state: S.d.state, car: !!S.car } : null, demolished: destr.demolished, errs: errs.length };
  },
};
requestAnimationFrame(frame);
boot().catch(e => { errs.push(String(e && e.stack || e)); const el = $('#err'); if (el) el.textContent = 'Could not start: ' + (e && e.message || e); console.error(e); });
