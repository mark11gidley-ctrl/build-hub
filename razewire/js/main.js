// RAZEWIRE main: renderer, night city, camera, input (touch + keyboard), jobs, HUD, menus, fixed-step loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadJolt, Phys } from './phys.js';
import { Destruction } from './destruct.js';
import { FX, Sfx } from './fx.js';
import { Rig } from './rig.js';
import { JOBS, FREE, starsFor } from './jobs.js';

const $ = id => document.getElementById(id);
const loadBar = $('loadbar').firstElementChild;
const setLoad = f => loadBar.style.width = (f * 100) + '%';
window.addEventListener('error', e => { const el = $('err'); if (el && !$('loading').classList.contains('hidden')) el.textContent = 'Error: ' + e.message; });

// ---------- settings ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('rw.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rw.' + k, JSON.stringify(v)); } catch (e) { } },
};
const S = { gfx: store.get('gfx', 'auto'), snd: store.get('snd', 1), shake: store.get('shake', 1), look: store.get('look', 1), fps: store.get('fps', 0) };
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const isSmall = Math.min(innerWidth, innerHeight) < 600;
const PRESETS = {
  low: { name: 'low', pr: .8, shadows: false, bloom: false, lights: false, debrisCap: 70, chunkCap: 420, freezeAfter: .5, frozenCap: 260, dustCap: 500, sparkCap: 360, gravelCap: 110, flash: false, sky: 40 },
  med: { name: 'med', pr: 1.25, shadows: false, bloom: true, lights: true, debrisCap: 120, chunkCap: 700, freezeAfter: .7, frozenCap: 420, dustCap: 1100, sparkCap: 800, gravelCap: 220, flash: true, sky: 70 },
  high: { name: 'high', pr: 2, shadows: true, bloom: true, lights: true, debrisCap: 260, chunkCap: 1500, freezeAfter: 1.2, frozenCap: 800, dustCap: 2000, sparkCap: 1400, gravelCap: 400, flash: true, sky: 110 },
};
const startName = S.gfx === 'auto' ? (isTouch || isSmall ? 'med' : 'high') : S.gfx;
const Q = { ...PRESETS[startName] };

// ---------- renderer & scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: !Q.bloom, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const FOG = new THREE.Color(0x120d26);
scene.fog = new THREE.FogExp2(FOG, .0085);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .2, 700);

let composer = null, bloom = null;
function setupComposer() {
  if (!Q.bloom) { composer = null; return; }
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Q.name === 'high' ? 4 : 0 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .85, .5, .82);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
setupComposer();

function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function buildWorld() {
  // sky: purple night with an orange city glow along the horizon
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x05040d) }, mid: { value: new THREE.Color(0x1c1238) }, glow: { value: new THREE.Color(0x6a2a4a) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, glow; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){ float y=vP.y; vec3 c=mix(mid, top, smoothstep(.02,.55,y)); c+=glow*pow(1.-clamp(abs(y-.02)*3.2,0.,1.),2.)*.9;
        vec3 q=floor(vP*420.); float s=step(.9965,h(q))*smoothstep(.12,.5,y); c+=vec3(s)*(.6+.4*h(q+1.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  // moon
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xdfe6ff, fog: false }));
  moon.position.set(-220, 210, 380); moon.lookAt(0, 0, 0); scene.add(moon);

  // ground: wet asphalt with puddles (low roughness patches reflect the neon)
  const asphalt = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#26252c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 25 + Math.random() * 40; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(80, 80);
  const puddles = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgb(0,25,0)'); gr.addColorStop(.7, 'rgb(0,60,0)'); gr.addColorStop(1, 'rgba(0,235,0,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (.4 + Math.random() * .5), Math.random() * 3, 0, 7); g.fill();
    }
  }, false);
  puddles.wrapS = puddles.wrapT = THREE.RepeatWrapping; puddles.repeat.set(14, 14);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x8a8a96, map: asphalt, roughness: 1, roughnessMap: puddles, metalness: .15, envMapIntensity: 1.3 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = Q.shadows; scene.add(ground);
  // the job lot: pale concrete pad with painted lines
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(64, 46), new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: .8, metalness: .05, polygonOffset: true, polygonOffsetFactor: -1 }));
  lot.rotation.x = -Math.PI / 2; lot.position.set(2, .004, 20); lot.receiveShadow = Q.shadows; scene.add(lot);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd8b02a, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let i = -6; i <= 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.18, 3), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(i * 9, .01, -8); l.rotation.z = Math.PI / 2; scene.add(l); }
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(64, .25), new THREE.MeshBasicMaterial({ color: 0xff2bd6, polygonOffset: true, polygonOffsetFactor: -2 }));
  edge.rotation.x = -Math.PI / 2; edge.position.set(2, .012, -3); scene.add(edge);

  // distant skyline: instanced towers with lit windows
  const winTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h - 4; y += 8) for (let x = 4; x < w - 4; x += 8) {
      const r = Math.random(); if (r < .62) continue;
      g.fillStyle = r < .8 ? '#ffcf8a' : r < .93 ? '#9fe8ff' : '#ff6ae0'; g.globalAlpha = .45 + Math.random() * .55; g.fillRect(x, y, 5, 4);
    }
    g.globalAlpha = 1;
  });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const skyGeo = new THREE.BoxGeometry(1, 1, 1);
  // scale UVs per instance isn't possible cheaply, so windows stretch a little on tall towers; fine at distance
  const skyMat2 = new THREE.MeshStandardMaterial({ color: 0x0c0b16, roughness: .7, metalness: .3, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.4 });
  const nSky = Q.sky * 2;
  const sk = new THREE.InstancedMesh(skyGeo, skyMat2, nSky);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const beacons = [];
  for (let i = 0; i < nSky; i++) {
    const a = Math.random() * Math.PI * 2, r = 95 + Math.random() * 150;
    const w = 10 + Math.random() * 18, h = 20 + Math.pow(Math.random(), 1.6) * 110, d = 10 + Math.random() * 18;
    p.set(Math.cos(a) * r, h / 2, Math.sin(a) * r + 20); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 3);
    s.set(w, h, d); m.compose(p, q, s); sk.setMatrixAt(i, m);
    if (h > 70 && beacons.length < 14) beacons.push(new THREE.Vector3(p.x, h + 1, p.z));
  }
  scene.add(sk);
  const bGeo = new THREE.SphereGeometry(.7, 8, 6), bMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  const beaconMesh = new THREE.InstancedMesh(bGeo, bMat, Math.max(1, beacons.length));
  beacons.forEach((b, i) => { m.makeTranslation(b.x, b.y, b.z); beaconMesh.setMatrixAt(i, m); });
  scene.add(beaconMesh);
  // big neon billboards out in the city (own words, no brands)
  const words = ['NOODLE', 'RAZE', '24H', 'KOI', 'VOLT', 'SYNTH', 'RAMEN', 'NIGHT'];
  const cols = ['#ff2bd6', '#22e6ff', '#ffd23a', '#7cff5a', '#9a5bff'];
  for (let i = 0; i < 9; i++) {
    const word = words[i % words.length], col = cols[i % cols.length];
    const t = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.font = 'bold 64px Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 16; g.fillStyle = col; g.fillText(word, w / 2, h / 2 + 4); g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); });
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(26, 9.75), new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const a = -Math.PI * .1 + (i / 9) * Math.PI * 1.2 + Math.PI * .45, r = 120 + (i % 3) * 25;
    bb.position.set(Math.cos(a) * r, 26 + (i % 4) * 14, Math.sin(a) * r + 20); bb.lookAt(0, 20, 20);
    scene.add(bb);
  }
  // street lamps along the road behind the truck
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x202329, metalness: .7, roughness: .4 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc98a, emissiveIntensity: 4 });
  const lampPos = [[-28, -9], [-10, -9], [10, -9], [28, -9], [-32, 42], [34, 42]];
  lampPos.forEach(([x, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 8, 8), poleMat); pole.position.set(x, 4, z); scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 2), poleMat); arm.position.set(x, 7.9, z + (z < 0 ? 1 : -1)); scene.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .9), headMat); head.position.set(x, 7.8, z + (z < 0 ? 1.9 : -1.9)); scene.add(head);
    if (Q.lights && i < 4) { const L = new THREE.PointLight(0xffb070, 60, 26, 1.7); L.position.set(x, 7.4, z + (z < 0 ? 1.9 : -1.9)); scene.add(L); }
  });
  // colored fill lights from the "city"
  scene.add(new THREE.HemisphereLight(0x5a4aa8, 0x1a1220, .55));
  const moonL = new THREE.DirectionalLight(0x9fb4ff, .75);
  moonL.position.set(-40, 70, -30); moonL.target.position.set(0, 0, 20); scene.add(moonL); scene.add(moonL.target);
  if (Q.shadows) {
    moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048);
    const c = moonL.shadow.camera; c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 10; c.far = 200; moonL.shadow.bias = -.0006; moonL.shadow.normalBias = .03;
  }
  if (Q.lights) {
    const a = new THREE.PointLight(0xff2bd6, 140, 60, 1.6); a.position.set(-26, 10, 34); scene.add(a);
    const b = new THREE.PointLight(0x22e6ff, 140, 60, 1.6); b.position.set(30, 10, 30); scene.add(b);
  }
  // reflections: a small neon "room" baked into an env map
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene(); env.background = new THREE.Color(0x0a0814);
  const panel = (c, x, y, z, w, h, k = 3) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); env.add(o); };
  panel(0xff2bd6, -8, 2, 6, 6, 2); panel(0x22e6ff, 8, 3, 4, 5, 2); panel(0xffc98a, 0, 6, -8, 10, 3, 1.6); panel(0x6a3aff, 0, 9, 0, 16, 16, .5); panel(0xff6a2b, 6, 1, -6, 4, 1.5);
  scene.environment = pm.fromScene(env, .03).texture; pm.dispose();
}

// ---------- state ----------
let phys, destr, fx, sfx, rig;
const G = { mode: 'boot', job: null, jobIdx: -1, time: 0, timeLeft: 0, started: false, pct: 0, prot: 0, ended: false, chargeMode: false, hitstop: 0, lastBig: 0, warned: 0, simT: 0, idleLook: 9, best: store.get('best', {}) };
const cam = { yaw: 0, pitch: .42, dist: 15, tdist: 15, target: new THREE.Vector3(0, 2, 0), pos: new THREE.Vector3() };
const input = { stickX: 0, stickY: 0, keys: new Set(), slam: false, ram: false, look: 0 };

function addBuilding(spec, opts) { return destr.addBuilding(spec, { ...opts, hpMul: 1 }); }
function loadLayout(job) {
  destr.clear(); fx.clear();
  job.setup(addBuilding);
}

function startJob(job, idx) {
  G.job = job; G.jobIdx = idx; G.mode = 'play'; G.ended = false; G.started = false;
  G.timeLeft = job.time; G.pct = 0; G.prot = 0; G.warned = 0; G.chargeMode = false; G.simT = 0; G.clearT = 0; G.failT = 0;
  loadLayout(job);
  rig.maxCharges = job.charges; rig.spawn(0, 0, 0); rig.setVisible(true);
  cam.yaw = 0; cam.pitch = .38; cam.tdist = cam.dist = 15; G.idleLook = 9;
  showScreen(null);
  $('hud').classList.remove('hidden');
  $('jobname').textContent = job.name;
  $('goal').style.left = (job.target * 100) + '%'; $('goal').classList.toggle('hidden', !job.target);
  $('timer').classList.toggle('hidden', !job.time);
  $('rebuildbtn').classList.toggle('hidden', job.id !== 'free');
  $('finishbtn').classList.add('hidden');
  $('pad').classList.toggle('hidden', !isTouch);
  $('stickHome').classList.toggle('hidden', !isTouch);
  $('bBomb').classList.toggle('hidden', !job.charges);
  updateChargeUI();
  const seen = store.get('hintSeen', 0);
  if (seen < 2) {
    $('hint').innerHTML = isTouch ? '<b>Left thumb</b> drives · <b>drag right</b> to look and swing the crane<br>Hold <b>SLAM</b> to lift the ball, let go to drop it' : '<b>WASD</b> drive · <b>drag mouse</b> to look and swing the crane<br>Hold <b>Space</b> to lift the ball, let go to drop it · <b>Shift</b> ram';
    $('hint').classList.remove('hidden'); store.set('hintSeen', seen + 1);
  }
  toast(job.name, job.brief, 2.6);
  sfx.ui(660);
}

function endJob(reason) {
  if (G.ended) return; G.ended = true; G.mode = 'result'; $('hint').classList.add('hidden'); $('finishbtn').classList.add('hidden'); $('warn').classList.add('hidden');
  const job = G.job, pct = G.pct, failProt = reason === 'protected';
  const stars = failProt ? 0 : starsFor(job, pct);
  if (stars > (G.best[job.id] || 0)) { G.best[job.id] = stars; store.set('best', G.best); }
  $('rTitle').textContent = failProt ? 'JOB FAILED' : stars ? 'JOB DONE' : 'NOT ENOUGH';
  $('rPct').textContent = Math.round(pct * 100) + '%';
  $('rStars').innerHTML = [0, 1, 2].map(i => i < stars ? '★' : '<i>★</i>').join('');
  $('rText').textContent = failProt ? 'You wrecked the building you were meant to spare.' : stars ? (stars === 3 ? 'Nothing left standing. Clean work.' : 'Target hit. ' + (stars === 1 ? 'Push past ' + Math.round(Math.min(.97, job.target + .15) * 100) + '% for two stars.' : 'Clear 98% for three stars.')) : 'The client wanted ' + Math.round(job.target * 100) + '%. Hit the supports, not the walls.';
  const next = JOBS[G.jobIdx + 1];
  $('rNext').classList.toggle('hidden', !next || !stars);
  setTimeout(() => showScreen('result'), 900);
  sfx.ui(stars ? 990 : 330);
}

// ---------- screens ----------
const screens = ['title', 'jobsScreen', 'brief', 'pause', 'result', 'settings', 'help'];
let backTo = 'title';
function showScreen(id) { for (const s of screens) $(s).classList.toggle('hidden', s !== id); }
function buildJobList() {
  const el = $('jobList'); el.innerHTML = '';
  JOBS.forEach((j, i) => {
    const prevStars = i === 0 ? 1 : (G.best[JOBS[i - 1].id] || 0);
    const locked = !prevStars;
    const st = G.best[j.id] || 0;
    const b = document.createElement('button'); b.className = 'job' + (locked ? ' locked' : '');
    b.innerHTML = `<b>${i + 1}. ${j.name}</b><span>${locked ? 'Finish the job before this one to open it.' : j.brief}</span><div class="st">${'★'.repeat(st)}<span style="color:rgba(255,255,255,.18)">${'★'.repeat(3 - st)}</span></div>`;
    if (!locked) b.onclick = () => openBrief(j, i);
    el.appendChild(b);
  });
}
function openBrief(j, i) {
  $('bName').textContent = j.name; $('bText').textContent = j.brief;
  $('bTarget').textContent = Math.round(j.target * 100) + '% demolished';
  $('bTime').textContent = Math.floor(j.time / 60) + ':' + String(j.time % 60).padStart(2, '0');
  $('bCharges').textContent = j.charges ? j.charges + ' sticky charges' : 'none, ball and ram only';
  $('bGo').onclick = () => startJob(j, i);
  showScreen('brief'); sfx.ui();
}
function toMenu() {
  G.mode = 'menu'; $('hud').classList.add('hidden');
  loadLayout(FREE); rig.despawn(); rig.setVisible(false);
  showScreen('title');
}
function bindUI() {
  const click = (id, f) => $(id).addEventListener('click', e => { sfx.init(); sfx.ui(); f(e); });
  click('mJobs', () => { buildJobList(); showScreen('jobsScreen'); });
  click('mFree', () => startJob(FREE, -1));
  click('mSet', () => { backTo = 'title'; openSettings(); });
  click('jBack', () => showScreen('title'));
  click('bBack', () => { buildJobList(); showScreen('jobsScreen'); });
  click('pausebtn', () => pause());
  click('pResume', () => resume());
  click('pRestart', () => startJob(G.job, G.jobIdx));
  click('pQuit', () => toMenu());
  click('pSet', () => { backTo = 'pause'; openSettings(); });
  click('pHelp', () => showScreen('help'));
  click('hBack', () => showScreen('pause'));
  click('rMenu', () => { toMenu(); buildJobList(); showScreen('jobsScreen'); });
  click('rRetry', () => startJob(G.job, G.jobIdx));
  click('rNext', () => { const i = G.jobIdx + 1; if (JOBS[i]) openBrief(JOBS[i], i); });
  click('finishbtn', () => endJob('finish'));
  click('rebuildbtn', () => { loadLayout(FREE); toast('REBUILT', '', 1); });
  click('sBack', () => { showScreen(backTo); });
}
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; showScreen('pause'); }
function resume() { if (G.mode !== 'pause') return; G.mode = 'play'; showScreen(null); }
function openSettings() {
  const segs = { sGfx: 'gfx', sSnd: 'snd', sShake: 'shake', sLook: 'look', sFps: 'fps' };
  for (const [id, key] of Object.entries(segs)) {
    const el = $(id);
    for (const b of el.children) {
      b.classList.toggle('on', String(S[key]) === b.dataset.v);
      b.onclick = () => {
        const v = key === 'gfx' ? b.dataset.v : Number(b.dataset.v);
        S[key] = v; store.set(key, v);
        for (const o of el.children) o.classList.toggle('on', o === b);
        if (key === 'snd') sfx.on = !!v;
        if (key === 'fps') $('fps').classList.toggle('hidden', !v);
        if (key === 'gfx') $('sNote').textContent = 'Graphics change applies after a restart of the game.';
      };
    }
  }
  $('sNote').textContent = 'Graphics now: ' + Q.name.toUpperCase() + (S.gfx === 'auto' ? ' (auto)' : '');
  showScreen('settings');
}

let toastT = 0;
function toast(big, small = '', t = 1.6) { const el = $('toast'); el.innerHTML = big + (small ? '<small>' + small + '</small>' : ''); el.classList.add('on'); toastT = t; }
function updateChargeUI() {
  const left = rig.maxCharges - rig.charges.length;
  $('bombN').textContent = left + ' LEFT';
  $('bBomb').classList.toggle('on', G.chargeMode);
  $('bBoom').classList.toggle('hidden', !rig.charges.length);
  $('reticle').classList.toggle('hidden', !(G.chargeMode && !isTouch));
}

// ---------- input ----------
const touchEl = $('touch');
const ptrs = new Map(); let stickId = null, stickO = null, pinchD = 0;
const rc = new THREE.Raycaster();
function tryCharge(sx, sy) {
  if (!G.chargeMode || G.mode !== 'play') return false;
  if (rig.charges.length >= rig.maxCharges) { toast('NO CHARGES LEFT', '', 1); return true; }
  rc.setFromCamera(new THREE.Vector2(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1), camera);
  rc.far = 60;
  const hit = destr.raycast(rc);
  if (hit && hit.c.st === 'static' && rig.placeCharge(hit)) {
    if (rig.charges.length >= rig.maxCharges) G.chargeMode = false;
    updateChargeUI();
  } else toast('STICK IT ON A WALL', '', .8);
  return true;
}
touchEl.addEventListener('pointerdown', e => {
  sfx.init(); hideHint();
  try { touchEl.setPointerCapture(e.pointerId); } catch (_) {}
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), type: e.pointerType, moved: 0 };
  if (G.mode === 'play' && e.pointerType !== 'mouse' && stickId === null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .3) {
    stickId = e.pointerId; stickO = { x: e.clientX, y: e.clientY };
    $('stickBase').style.left = $('stickKnob').style.left = e.clientX + 'px';
    $('stickBase').style.top = $('stickKnob').style.top = e.clientY + 'px';
    $('stickBase').classList.remove('hidden'); $('stickKnob').classList.remove('hidden'); $('stickHome').classList.add('hidden');
    return;
  }
  ptrs.set(e.pointerId, p);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); }
});
touchEl.addEventListener('pointermove', e => {
  if (e.pointerId === stickId) {
    let dx = e.clientX - stickO.x, dy = e.clientY - stickO.y; const R = 58, L = Math.hypot(dx, dy);
    if (L > R) { // the base follows a thumb that slides too far
      stickO.x += dx * (1 - R / L); stickO.y += dy * (1 - R / L); dx = e.clientX - stickO.x; dy = e.clientY - stickO.y;
      $('stickBase').style.left = stickO.x + 'px'; $('stickBase').style.top = stickO.y + 'px';
    }
    $('stickKnob').style.left = (stickO.x + dx) + 'px'; $('stickKnob').style.top = (stickO.y + dy) + 'px';
    const m = Math.min(1, Math.hypot(dx, dy) / R); const k = m < .14 ? 0 : (m - .14) / .86;
    input.stickX = L > 0 ? dx / Math.max(1, Math.hypot(dx, dy)) * k : 0; input.stickY = L > 0 ? -dy / Math.max(1, Math.hypot(dx, dy)) * k : 0;
    return;
  }
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (e.pointerType === 'mouse' && !(e.buttons & 1)) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD) cam.tdist = Math.max(8, Math.min(30, cam.tdist * pinchD / d)); pinchD = d; return;
  }
  const sens = (e.pointerType === 'mouse' ? .0048 : .0068) * S.look;
  cam.yaw -= dx * sens; cam.pitch = Math.max(.08, Math.min(1.25, cam.pitch + dy * sens * .7));
  G.idleLook = 0;
});
const endPtr = e => {
  if (e.pointerId === stickId) {
    stickId = null; input.stickX = input.stickY = 0;
    $('stickBase').classList.add('hidden'); $('stickKnob').classList.add('hidden'); if (isTouch && G.mode === 'play') $('stickHome').classList.remove('hidden');
    return;
  }
  const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); pinchD = 0;
  if (p && e.type === 'pointerup' && p.moved < 12 && performance.now() - p.t < 300) tryCharge(e.clientX, e.clientY);
};
touchEl.addEventListener('pointerup', endPtr); touchEl.addEventListener('pointercancel', endPtr);
touchEl.addEventListener('wheel', e => { cam.tdist = Math.max(8, Math.min(30, cam.tdist * (1 + Math.sign(e.deltaY) * .1))); }, { passive: true });
touchEl.addEventListener('contextmenu', e => e.preventDefault());
function hold(id, on, off) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sfx.init(); hideHint(); try { el.setPointerCapture(e.pointerId); } catch (_) {} on(); });
  const up = e => { e.stopPropagation(); if (off) off(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
hold('bSlam', () => { input.slam = true; $('bSlam').classList.add('on'); }, () => { input.slam = false; $('bSlam').classList.remove('on'); });
hold('bRam', () => { input.ram = true; });
hold('bBomb', () => { toggleCharge(); });
hold('bBoom', () => { boom(); });
function toggleCharge() { if (!G.job || !G.job.charges) return; G.chargeMode = !G.chargeMode; if (G.chargeMode && rig.charges.length >= rig.maxCharges) { G.chargeMode = false; toast('NO CHARGES LEFT', '', 1); } if (G.chargeMode) toast('TAP A WALL', 'to stick a charge', 1.1); updateChargeUI(); }
function boom() { if (rig.detonate()) { G.chargeMode = false; updateChargeUI(); } }
function hideHint() { if (!$('hint').classList.contains('hidden')) setTimeout(() => $('hint').classList.add('hidden'), 2500); }
addEventListener('keydown', e => {
  if (e.repeat) return; sfx.init(); hideHint();
  const k = e.key.toLowerCase(); input.keys.add(k);
  if (k === ' ') input.slam = true;
  if (k === 'shift') input.ram = true;
  if (k === 'f') toggleCharge();
  if (k === 'b' || k === 'r') boom();
  if (k === 'escape' || k === 'p') { if (G.mode === 'play') pause(); else if (G.mode === 'pause') resume(); }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); input.keys.delete(k); if (k === ' ') input.slam = false; });
addEventListener('blur', () => { input.keys.clear(); input.slam = false; input.stickX = input.stickY = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function gatherInput() {
  const K = input.keys;
  const out = { aimYaw: cam.yaw, slam: input.slam, ram: input.ram, boost: false };
  input.ram = false;
  if (input.stickX || input.stickY) {
    // stick is camera-relative: up on the stick drives where the camera looks
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    out.mx = input.stickY * s - input.stickX * c; out.mz = input.stickY * c + input.stickX * s;
  } else {
    const th = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
    const st = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
    out.throttle = th; out.steer = st;
  }
  if (K.has('q')) cam.yaw += .035; if (K.has('e')) cam.yaw -= .035;
  return out;
}

// ---------- camera ----------
function updateCamera(dt) {
  if (!rig.body) return;
  const moving = rig.speed > 3;
  G.idleLook += dt;
  if (moving && G.idleLook > 1.8 && (input.stickX || input.stickY || input.keys.size)) {
    // drift back behind the truck while driving and not looking around
    const ry = rig.yaw(); let d = ry - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    cam.yaw += d * Math.min(1, dt * 1.2);
  }
  cam.dist += (cam.tdist - cam.dist) * Math.min(1, dt * 6);
  const t = rig.pos.clone(); t.y += 2.4;
  cam.target.lerp(t, Math.min(1, dt * 10));
  const cp = Math.cos(cam.pitch), off = new THREE.Vector3(-Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
  let dist = cam.dist;
  // pull in if a wall is between the truck and the camera
  const h = phys.ray([cam.target.x, cam.target.y, cam.target.z], [off.x * dist, off.y * dist, off.z * dist]);
  if (h) dist = Math.max(4, h.f * dist - .6);
  cam.pos.copy(cam.target).addScaledVector(off, dist);
  if (cam.pos.y < .6) cam.pos.y = .6;
  camera.position.copy(cam.pos);
  const sh = S.shake ? fx.shake : 0;
  if (sh > .002) { const T = performance.now() * .001; camera.position.x += Math.sin(T * 63) * sh * .35; camera.position.y += Math.sin(T * 71 + 1) * sh * .3; camera.position.z += Math.sin(T * 57 + 2) * sh * .35; }
  camera.lookAt(cam.target);
}
let menuT = 0;
function menuCamera(dt) {
  menuT += dt * .06;
  const r = 46; camera.position.set(Math.sin(menuT) * r + 2, 16 + Math.sin(menuT * 2) * 3, Math.cos(menuT) * r + 20);
  camera.lookAt(2, 8, 22);
}

// ---------- loop ----------
const STEP = 1 / 60;
let acc = 0, last = performance.now(), frameAvg = 16, slowT = 0, fpsT = 0, fpsN = 0, hudT = 0;
const hooks = {
  hit(kind, c, dmg, pt) {
    if (kind !== 'ball' && kind !== 'rig') return;
    if (dmg < 9000) return;
    const now = G.simT;
    if (now - G.lastBig > .2) {
      G.lastBig = now;
      G.hitstop = Math.max(G.hitstop, Math.min(.085, .035 + dmg / 900000));
      fx.addShake(Math.min(.45, dmg / 140000));
      if (kind === 'ball') sfx.impact('ball', 1.7, Math.min(1, dmg / 60000), 1);
    }
  },
};
function simStep(inp) {
  rig.step(STEP, inp);
  phys.events.length = 0;
  phys.step(STEP);
  destr.handle(phys.events, hooks);
  destr.postEvents();
  G.simT += STEP;
}
function tick(now) {
  requestAnimationFrame(tick);
  let dt = Math.min(.1, (now - last) / 1000); last = now;
  frameAvg += ((now - (tick.prev || now)) - frameAvg) * .05; tick.prev = now;
  sfx.tick();
  if (G.mode === 'play' || G.mode === 'menu' || G.mode === 'result') {
    let simDt = 0;
    if (G.hitstop > 0) { G.hitstop -= dt; dt *= .15; }
    acc += dt; let n = 0;
    const inp = G.mode === 'play' ? gatherInput() : { aimYaw: rig.turretYaw };
    while (acc >= STEP && n < 3) {
      if (rig.body) simStep(inp); else { phys.events.length = 0; phys.step(STEP); destr.handle(phys.events, hooks); destr.postEvents(); }
      inp.ram = false; acc -= STEP; n++; simDt += STEP;
    }
    if (n === 3) acc = Math.min(acc, STEP);
    if (simDt > 0) destr.update(simDt);
    if (rig.body) rig.update(dt, now / 1000);
    fx.update(dt);
    if (G.mode === 'play') gameLogic(dt);
  }
  if (rig.body && G.mode !== 'menu') updateCamera(dt); else menuCamera(dt);
  fx.setScale(innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * renderer.getPixelRatio());
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  if (composer) composer.render(); else renderer.render(scene, camera);
  // auto quality: step down if frames stay slow
  if (S.gfx === 'auto' && G.mode === 'play') {
    if (frameAvg > 27) slowT += dt; else slowT = Math.max(0, slowT - dt * .5);
    if (slowT > 3) { slowT = 0; lowerQuality(); }
  }
  fpsN++; fpsT += dt; if (fpsT > .5) { if (S.fps) $('fps').textContent = Math.round(fpsN / fpsT) + ' fps · ' + Q.name + ' · ' + destr.dyn.size + ' loose · ' + destr.frozen.length + ' rubble'; fpsN = 0; fpsT = 0; }
}
function lowerQuality() {
  if (Q.name === 'high') {
    Object.assign(Q, { name: 'med', debrisCap: 120, chunkCap: 700, frozenCap: 420, freezeAfter: .7 });
    renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.isLight && o.castShadow) o.castShadow = false; });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  } else if (Q.name === 'med') {
    Object.assign(Q, { name: 'low', debrisCap: 70, chunkCap: 420, frozenCap: 260, freezeAfter: .5 });
    composer = null; renderer.setPixelRatio(Math.min(devicePixelRatio, .8));
  } else return;
  onResize(); toast('GRAPHICS LOWERED', 'to keep it smooth', 1.4);
}
function gameLogic(dt) {
  const job = G.job;
  if (!G.started && (rig.speed > 1 || input.slam || G.simT > 2.5)) G.started = true;
  if (G.started && job.time) {
    G.timeLeft -= dt;
    if (G.timeLeft <= 0) { G.timeLeft = 0; if (!G.clearT && !G.failT) endJob('time'); }
  }
  hudT -= dt;
  if (hudT <= 0) {
    hudT = .1;
    G.pct = destr.demolished(B => B.target);
    G.prot = destr.demolished(B => B.protected);
    $('pct').textContent = Math.round(G.pct * 100) + '%';
    $('fill').style.width = Math.min(100, G.pct * 100) + '%';
    $('fill').classList.toggle('met', job.target > 0 && G.pct >= job.target);
    if (job.time) { const t = Math.ceil(G.timeLeft); $('timer').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); $('timer').classList.toggle('low', t <= 15); }
    $('finishbtn').classList.toggle('hidden', !(job.target && G.pct >= job.target));
    const w = $('warn');
    if (G.prot > .08) { w.textContent = 'CAREFUL: NOODLE BAR ' + Math.round(G.prot / .3 * 100) + '% TO FAIL'; w.classList.remove('hidden'); } else w.classList.add('hidden');
    // let the wreck land before the result card covers it
    if (G.prot > .3) { G.failT = (G.failT || 0) + .1; if (G.failT > 1.4) endJob('protected'); }
    else if (job.target && G.pct >= .985) { G.clearT = (G.clearT || 0) + .1; if (G.clearT > 5 || (G.clearT > 2.2 && destr.dyn.size < 10)) endJob('clear'); }
    $('bRam').classList.toggle('cool', rig.ramCd > 0);
  }
}
function onResize() {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', onResize);

// ---------- boot ----------
async function boot() {
  setLoad(.15);
  const J = await loadJolt('./lib/');
  setLoad(.5);
  phys = new Phys(J);
  const gb = phys.body(phys.box(250, .5, 250, 2000), [0, -.5, 0], null, { motion: 'static', friction: .9 });
  phys.owner.set(phys.key(gb), { k: 'ground' });
  for (const [x, z, hx, hz] of [[0, 120, 130, 1], [0, -100, 130, 1], [120, 10, 1, 130], [-120, 10, 1, 130]]) { const w = phys.body(phys.box(hx, 6, hz), [x, 6, z], null, { motion: 'static' }); phys.owner.set(phys.key(w), { k: 'ground' }); }
  buildWorld();
  setLoad(.7);
  fx = new FX(scene, Q); fx.setFog(FOG, scene.fog.density);
  sfx = new Sfx(); sfx.on = !!S.snd;
  destr = new Destruction({ phys, scene, fx, sfx, quality: Q });
  rig = new Rig({ phys, scene, destr, fx, sfx, quality: Q });
  rig.onBoom = () => { G.hitstop = Math.max(G.hitstop, .07); };
  destr.onCollapse = (B) => { if (G.mode === 'play') toast(B.protected ? 'OOPS' : 'COLLAPSE', B.name.toUpperCase(), 1.3); };
  bindUI();
  $('fps').classList.toggle('hidden', !S.fps);
  G.mode = 'menu'; loadLayout(FREE); rig.setVisible(false);
  setLoad(1);
  // first frame compiles shaders; render once before hiding the loader
  renderer.compile(scene, camera);
  setTimeout(() => { $('loading').classList.add('hidden'); if (G.mode === 'menu') showScreen('title'); }, 150);
  requestAnimationFrame(tick);
  // hooks for automated tests
  window.RW = {
    ready: true, THREE, G, Q, cam, input, get phys() { return phys; }, get destr() { return destr; }, get rig() { return rig; }, get fx() { return fx; },
    jobs: JOBS, free: FREE, startJob: (i) => i < 0 ? startJob(FREE, -1) : startJob(JOBS[i], i), toMenu, endJob, pause, resume, boom, tryCharge, toggleCharge, camera, rc: () => rc,
    sim(sec, inp = {}) { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) { simStep({ aimYaw: cam.yaw, ...inp }); if (i % 4 === 3) destr.update(STEP * 4); } rig.update(sec, 0); },
    stats: () => ({ ...destr.stats(), pct: destr.demolished(B => B.target), prot: destr.demolished(B => B.protected), mode: G.mode, q: Q.name }),
  };
}
boot().catch(e => { console.error(e); $('err').textContent = 'Could not start: ' + (e && e.message || e); });
