// MEATSPACE 2 gore: wound painting on the skin texture, blood, pools, cuts through the body, gibs, sound.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion;
const rnd = (a, b) => a + Math.random() * (b - a);
const ONE = [1, 1, 1];

// ---------------- sound (synthesised, no files) ----------------
export const Sfx = {
  ctx: null, master: null, noise: null, last: {},
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = .7; this.master.connect(this.ctx.destination);
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    } catch (e) { this.ctx = null; }
  },
  _ok(kind, gap) { const t = performance.now(); if (this.last[kind] && t - this.last[kind] < gap) return false; this.last[kind] = t; return !!this.ctx; },
  _noise(dur, f, q, vol, type = 'bandpass', sweep) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rnd(.8, 1.2);
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(sweep, c.currentTime + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(c.currentTime, Math.random() * .5, dur + .05);
  },
  _tone(f0, f1, dur, vol, type = 'sine') {
    const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur + .02);
  },
  thud(m) { if (!this._ok('thud', 45)) return; const v = Math.min(1, m / 80); this._tone(rnd(70, 110), 40, .18, .5 * v); this._noise(.08, 400, .8, .35 * v, 'lowpass'); },
  punch() { if (!this._ok('punch', 40)) return; this._tone(rnd(120, 160), 45, .12, .75); this._tone(70, 35, .16, .5); this._noise(.05, rnd(1400, 2200), 1.2, .55); this._noise(.02, 5000, 1, .25, 'highpass'); },
  squelch(v = 1) { if (!this._ok('squelch', 60)) return; this._noise(.22, 900, 3, .5 * v, 'bandpass', 250); this._noise(.12, 2400, 2, .25 * v); },
  crack() { if (!this._ok('crack', 60)) return; this._noise(.05, 3200, 1.5, .8, 'highpass'); this._tone(900, 200, .04, .25, 'square'); },
  slice() { if (!this._ok('slice', 60)) return; this._noise(.16, 5000, 4, .35, 'bandpass', 1800); this.squelch(.8); },
  shot() { if (!this._ok('shot', 50)) return; this._noise(.25, 1200, .6, 1, 'lowpass', 120); this._tone(180, 40, .2, .6, 'triangle'); },
  boom(v = 1) { if (!this._ok('boom', 80)) return; this._noise(1.2, 500, .5, 1 * v, 'lowpass', 40); this._tone(70, 25, .9, .9 * v); },
  spurt() { if (!this._ok('spurt', 160)) return; this._noise(.18, 700, 4, .18, 'bandpass', 300); },
  whoosh(v = 1) { if (!this._ok('whoosh', 80)) return; this._noise(.35, 600, 1.5, .4 * v, 'bandpass', 3000); },
  zap() { if (!this._ok('zap', 50)) return; this._tone(1800, 300, .12, .3, 'sawtooth'); this._noise(.1, 6000, 1, .3, 'highpass'); },
};

// ---------------- textures ----------------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const fleshTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7a0d10'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd(120, 190) | 0},${rnd(10, 40) | 0},${rnd(20, 40) | 0},${rnd(.2, .6)})`; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(3, 14), rnd(2, 6), rnd(0, 3), 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(230,200,170,${rnd(.15, .4)})`; g.lineWidth = rnd(1, 2.5); g.beginPath(); const x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-30, 30), y + rnd(-30, 30), x + rnd(-40, 40), y + rnd(-40, 40)); g.stroke(); }
});
fleshTex.wrapS = fleshTex.wrapT = THREE.RepeatWrapping;
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(64 + rnd(-22, 22), 64 + rnd(-22, 22), rnd(18, 38), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); return t; })();
export const MAT = {
  flesh: new THREE.MeshStandardMaterial({ map: fleshTex, color: 0xffffff, roughness: .35, metalness: 0 }),
  fat: new THREE.MeshStandardMaterial({ color: 0xe8d39a, roughness: .5 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xeee4cc, roughness: .55 }),
  marrow: new THREE.MeshStandardMaterial({ color: 0x8a2018, roughness: .4 }),
  blood: new THREE.MeshStandardMaterial({ color: 0x5a0003, roughness: .18, metalness: .05 }),
  gut: new THREE.MeshStandardMaterial({ color: 0xc4767a, roughness: .25, metalness: 0 }),
  brain: new THREE.MeshStandardMaterial({ color: 0xd9a0a0, roughness: .35 }),
  tooth: new THREE.MeshStandardMaterial({ color: 0xf2ecd8, roughness: .3 }),
};

// ---------------- wound painting ----------------
// Each dummy gets its own copy of the skin texture, and wounds are drawn into it at the UV of the nearest skin vertex.
export class SkinPaint {
  constructor(dummy) {
    this.d = dummy; this.dirty = false; this.mats = [];
    let body; dummy.root.traverse(o => { if (o.isSkinnedMesh && o.geometry === dummy.kit.body.geometry) body = o; });
    this.mesh = body;
    const src = body.material, img = src.map.image;
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; this.W = c.width; this.H = c.height;
    this.g = c.getContext('2d'); this.g.drawImage(img, 0, 0);
    this.tex = new THREE.CanvasTexture(c); this.tex.flipY = false; this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.tex.wrapS = src.map.wrapS; this.tex.wrapT = src.map.wrapT;
    const m = src.clone(); m.map = this.tex; body.material = m; this.mat = m;
    this.uv = body.geometry.attributes.uv;
  }
  // nearest skin vertex to a world point on a body part: returns its uv
  uvAt(part, world) {
    const d = this.d, pv = d.kit.partVerts[part]; if (!pv || !pv.idx.length) return null;
    const p = d.bodyPos(part), q = d.bodyQuat(part).invert(); const l = world.clone().sub(p).applyQuaternion(q);
    let best = 1e9, bi = -1;
    for (let i = 0; i < pv.idx.length; i++) { const dx = pv.x[i] - l.x, dy = pv.y[i] - l.y, dz = pv.z[i] - l.z, r = dx * dx + dy * dy + dz * dz; if (r < best) { best = r; bi = i; } }
    if (bi < 0) return null;
    const vi = pv.idx[bi]; return [this.uv.getX(vi) * this.W, this.uv.getY(vi) * this.H, Math.sqrt(best)];
  }
  splat(part, world, kind, size = 1) {
    // gore off: open wounds show as bruises, loose blood not at all
    if (globalThis.SF_GORE === 0) { if (kind === 'blood' || kind === 'drip') return; if (/hole|cut|gash/.test(kind)) kind = 'bruise'; }
    const uv = this.uvAt(part, world); if (!uv) return;
    const [x, y] = uv, g = this.g, s = size * this.W / 1024;
    g.save();
    if (kind === 'bruise') {
      const r = 26 * s, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(70,20,50,.55)'); gr.addColorStop(.5, 'rgba(90,30,60,.3)'); gr.addColorStop(1, 'rgba(90,40,60,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    } else if (kind === 'blood') {
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${rnd(70, 110) | 0},0,4,${rnd(.35, .7)})`; g.beginPath(); g.arc(x + rnd(-14, 14) * s, y + rnd(-14, 14) * s, rnd(3, 9) * s, 0, 7); g.fill(); }
    } else if (kind === 'drip') {
      g.fillStyle = `rgba(${rnd(80, 120) | 0},0,6,${rnd(.45, .75)})`; g.beginPath(); g.ellipse(x + rnd(-3, 3) * s, y + rnd(-3, 3) * s, rnd(2, 4) * s, rnd(4, 9) * s, rnd(0, 3.14), 0, 7); g.fill();
    } else if (kind === 'ash') {
      for (let i = 0; i < 5; i++) { const v = rnd(55, 95) | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 8},${rnd(.5, .85)})`; g.beginPath(); g.arc(x + rnd(-22, 22) * s, y + rnd(-22, 22) * s, rnd(6, 16) * s, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(20,16,14,.8)'; g.lineWidth = 1.5 * s; g.beginPath(); let cx = x, cy = y; g.moveTo(cx, cy); for (let i = 0; i < 6; i++) { cx += rnd(-12, 12) * s; cy += rnd(-12, 12) * s; g.lineTo(cx, cy); } g.stroke();
    } else if (kind === 'hole') {
      const r = 20 * s; let gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(60,0,0,.9)'); gr.addColorStop(.5, 'rgba(110,5,8,.6)'); gr.addColorStop(1, 'rgba(110,10,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#120000'; g.beginPath(); g.arc(x, y, 4.5 * s, 0, 7); g.fill();
      g.fillStyle = '#5a0006'; g.beginPath(); g.arc(x, y, 6.5 * s, 0, 7); g.lineWidth = 2 * s; g.strokeStyle = '#7a1010'; g.stroke();
    } else if (kind === 'cut' || kind === 'gash') {
      const a = rnd(0, Math.PI), L = (kind === 'gash' ? 60 : 38) * s, w = (kind === 'gash' ? 9 : 4) * s;
      g.translate(x, y); g.rotate(a);
      g.fillStyle = 'rgba(100,0,6,.45)'; g.beginPath(); g.ellipse(0, 0, L * .62, w * 2.6, 0, 0, 7); g.fill();
      g.fillStyle = '#5c0208'; g.beginPath(); g.ellipse(0, 0, L * .5, w, 0, 0, 7); g.fill();
      g.fillStyle = '#b03028'; g.beginPath(); g.ellipse(0, 0, L * .42, w * .45, 0, 0, 7); g.fill();
      if (kind === 'gash') { g.fillStyle = '#e9d8a8'; g.beginPath(); g.ellipse(L * .05, 0, L * .2, w * .22, 0, 0, 7); g.fill(); }
    } else if (kind === 'burn') {
      const r = 34 * s, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(25,10,5,.95)'); gr.addColorStop(.45, 'rgba(70,25,10,.75)'); gr.addColorStop(.75, 'rgba(150,50,30,.35)'); gr.addColorStop(1, 'rgba(160,60,40,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    } else if (kind === 'char') {
      g.fillStyle = 'rgba(20,12,8,.35)'; g.fillRect(0, 0, this.W, this.H);
    }
    g.restore(); this.dirty = true;
  }
  // pale and grey after death / blood loss
  tint(amount) {
    const t = this.tone || ONE; this.mat.color.setRGB(t[0] * (1 - amount * .25), t[1] * (1 - amount * .3), t[2] * (1 - amount * .22));
  }
  flush(force) { const now = performance.now(); if (this.dirty && (force || now - (this._ft || 0) > 80)) { this._ft = now; this.tex.needsUpdate = true; this.dirty = false; } }
}

// ---------------- blood particles + floor pools ----------------
export class Blood {
  constructor(scene, max = 2200) {
    this.scene = scene; this.max = max;
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), MAT.blood, max); this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; scene.add(this.mesh);
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.s = new Float32Array(max); this.n = 0;
    const pm = new THREE.MeshStandardMaterial({ color: 0x6a0408, roughness: .12, metalness: .1, alphaMap: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.pmax = 500; this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm, this.pmax); this.pools.frustumCulled = false;
    this.pools.count = 0; this.pools.receiveShadow = true; scene.add(this.pools); this.pi = 0; this.pools.setColorAt(0, new THREE.Color(1, 1, 1)); this._pc = new THREE.Color();
    this.pd = []; // {x,z,r,target,rot,y}
    this.surfaces = []; // extra floors: {minX,maxX,minZ,maxZ,y}
    this.m4 = new THREE.Matrix4(); this.q = new Q(); this.sv = new V();
  }
  spray(pos, dir, n, speed = 3, spread = .5, size = 1) {
    const G = globalThis.SF_GORE ?? 1; if (G === 0) return;
    n = Math.round(n * 1.35 * (G === 2 ? 1.7 : 1)); size *= 1.08;
    for (let k = 0; k < n; k++) {
      let i = this.n < this.max ? this.n++ : (Math.random() * this.max) | 0;
      this.p[i * 3] = pos.x; this.p[i * 3 + 1] = pos.y; this.p[i * 3 + 2] = pos.z;
      const sp = speed * rnd(.4, 1.1);
      this.v[i * 3] = (dir.x + rnd(-spread, spread)) * sp; this.v[i * 3 + 1] = (dir.y + rnd(-spread, spread)) * sp; this.v[i * 3 + 2] = (dir.z + rnd(-spread, spread)) * sp;
      this.s[i] = rnd(.005, .016) * size;
    }
  }
  pool(x, z, r, y = 0) {
    if (globalThis.SF_GORE === 0) return;
    // grow an existing nearby pool instead of stacking many
    for (const p of this.pd) if (Math.abs(p.y - y) < .05 && (p.x - x) ** 2 + (p.z - z) ** 2 < (p.target * .45) ** 2) { p.target = Math.min(1.6, p.target + r * .35); return; }
    const p = { x, z, y, r: r * .3, target: r, rot: rnd(0, 6.28), sx: rnd(.75, 1.25), age: 0 };
    if (this.pd.length < this.pmax) this.pd.push(p); else { this.pd[this.pi] = p; this.pi = (this.pi + 1) % this.pmax; }
  }
  floorAt(x, z) { let y = 0; for (const s of this.surfaces) if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) y = Math.max(y, s.y); return y; }
  update(dt) {
    const p = this.p, v = this.v, m4 = this.m4, sv = this.sv;
    for (let i = 0; i < this.n; i++) {
      if (this.s[i] <= 0) continue;
      v[i * 3 + 1] -= 9.8 * dt; p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      const fy = this.floorAt(p[i * 3], p[i * 3 + 2]);
      if (p[i * 3 + 1] < fy + .005) {
        if (Math.random() < .35) this.pool(p[i * 3], p[i * 3 + 2], rnd(.06, .16) * (this.s[i] / .01), fy + .002);
        this.s[i] = 0;
      }
    }
    // compact
    let w = 0;
    for (let i = 0; i < this.n; i++) if (this.s[i] > 0) { if (w !== i) { p[w * 3] = p[i * 3]; p[w * 3 + 1] = p[i * 3 + 1]; p[w * 3 + 2] = p[i * 3 + 2]; v[w * 3] = v[i * 3]; v[w * 3 + 1] = v[i * 3 + 1]; v[w * 3 + 2] = v[i * 3 + 2]; this.s[w] = this.s[i]; } w++; }
    this.n = w;
    for (let i = 0; i < w; i++) {
      const sp = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); sv.set(this.s[i], this.s[i] * (1 + Math.min(2.5, sp * .25)), this.s[i]);
      this.q.setFromUnitVectors(_up, _d.set(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]).normalize());
      m4.compose(_d.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), this.q, sv); this.mesh.setMatrixAt(i, m4);
    }
    this.mesh.count = w; this.mesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.pd.length; i++) {
      const q = this.pd[i]; q.r += (q.target - q.r) * Math.min(1, dt * .8);
      // fresh blood is bright and wet; it darkens toward brown-black as it dries over a couple of minutes
      q.age = (q.age || 0) + dt; const k = Math.min(1, q.age / 150); this._pc.setRGB(1 - k * .55, 1 - k * .4, 1 - k * .2); this.pools.setColorAt(i, this._pc);
      this.q.setFromAxisAngle(_up, q.rot); m4.compose(_d.set(q.x, q.y + i * .00001, q.z), this.q, sv.set(q.r * q.sx, 1, q.r)); this.pools.setMatrixAt(i, m4);
    }
    this.pools.count = this.pd.length; this.pools.instanceMatrix.needsUpdate = true; if (this.pools.instanceColor) this.pools.instanceColor.needsUpdate = true;
  }
  clear() { this.n = 0; this.pd.length = 0; this.pi = 0; }
}
const _up = new V(0, 1, 0), _d = new V();

// ---------------- stump caps ----------------
function jagged(geo, r, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { p.setY(i, y + rnd(-amt, amt)); p.setX(i, p.getX(i) * rnd(.92, 1.08)); p.setZ(i, p.getZ(i) * rnd(.92, 1.08)); } }
  geo.computeVertexNormals(); return geo;
}
// a ragged meat plug with a bone in the middle; its +Y faces out of the wound
export function makeCap(rx, rz, boneR, big) {
  const g = new THREE.Group();
  const len = big ? .07 : .045;
  const meat = new THREE.Mesh(jagged(new THREE.CylinderGeometry(1, .96, len, 16, 2, false), 1, .012 / Math.max(rx, .03)), MAT.flesh);
  meat.scale.set(rx * 1.04, 1, rz * 1.04); meat.position.y = -len / 2 + .006; meat.castShadow = true; g.add(meat);
  const fat = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 20).rotateX(Math.PI / 2), MAT.fat); fat.scale.set(rx * .97, 1, rz * .97); fat.position.y = .006; g.add(fat);
  if (boneR > 0) {
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(boneR, boneR * 1.1, len + .035, 10), MAT.bone); bone.position.y = -len / 2 + .02; bone.castShadow = true; g.add(bone);
    const mar = new THREE.Mesh(new THREE.CircleGeometry(boneR * .55, 10).rotateX(-Math.PI / 2), MAT.marrow); mar.position.y = .038 + .0005; g.add(mar);
  }
  return g;
}
// intestine loops spilling from a torso cut
export function makeGuts(len = .5) {
  const pts = []; let p = new V(), d = new V(0, -1, 0);
  for (let i = 0; i < 14; i++) { pts.push(p.clone()); d.add(new V(rnd(-.8, .8), rnd(-.5, .2), rnd(-.8, .8))).normalize(); p.addScaledVector(d, len / 14); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, .022, 8, false), MAT.gut); m.castShadow = true; return m;
}
export function makeGib(r) {
  const geo = new THREE.IcosahedronGeometry(r, 1); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = rnd(.7, 1.25); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * rnd(.6, 1), p.getZ(i) * k); }
  geo.computeVertexNormals();
  const kind = Math.random();
  const m = new THREE.Mesh(geo, kind < .55 ? MAT.flesh : kind < .8 ? MAT.bone : kind < .92 ? MAT.gut : MAT.brain); m.castShadow = true; return m;
}
