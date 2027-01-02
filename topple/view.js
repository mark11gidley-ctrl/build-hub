// Everything you see: site, pieces, charges, dust. Pieces are drawn in batches, one per material.
import * as THREE from 'three';
import { K } from './sim.js';
const rand = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(91);
function tex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function grit(g, w, h, base, n, lo, hi, a) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = lo + rand() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v * .95 | 0},${v * .87 | 0},${a * rand()})`; const r = 1 + rand() * rand() * 14; g.beginPath(); g.ellipse(rand() * w, rand() * h, r, r * (.4 + rand()), rand() * 3, 0, 7); g.fill(); } }
const concrete = () => tex(256, 256, (g, w, h) => { grit(g, w, h, '#b9b2a6', 900, 120, 235, .22); g.strokeStyle = '#0001'; g.lineWidth = 2; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let i = 0; i < 26; i++) { g.fillStyle = '#3a342c55'; g.fillRect(rand() * w, rand() * h, 2, 2); } }, true);
const brick = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#8d8071'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 6; c++) { const k = rand(); g.fillStyle = `rgb(${150 + k * 42 | 0},${78 + k * 26 | 0},${56 + k * 18 | 0})`; g.fillRect(c * 51.2 + (r % 2 ? 25 : 0) + 1.5, r * 16 + 1.5, 48, 13); } }, true);
const facade = () => tex(256, 192, (g, w, h) => {
  grit(g, w, h, '#cfc3ae', 500, 150, 240, .2); const W = 86, H = 104; for (const x of [28, 142]) { g.fillStyle = '#5b5145'; g.fillRect(x - 5, 30, W + 10, H + 8); const gr = g.createLinearGradient(0, 34, 40, 34 + H); gr.addColorStop(0, '#f6dcb8'); gr.addColorStop(.3, '#a9bcc8'); gr.addColorStop(1, '#5f7380'); g.fillStyle = gr; g.fillRect(x, 34, W, H); g.fillStyle = '#5b5145'; g.fillRect(x + W / 2 - 2, 34, 4, H); g.fillRect(x, 76, W, 3); g.fillStyle = '#e6d6b8'; g.fillRect(x - 9, 34 + H + 3, W + 18, 7); g.fillStyle = '#00000022'; g.fillRect(x - 9, 34 + H + 10, W + 18, 5); } });
const pane = () => tex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const r = g.createLinearGradient(0, 0, w, h); r.addColorStop(0, 'rgba(205,245,235,.5)'); r.addColorStop(.5, 'rgba(120,200,185,.28)'); r.addColorStop(1, 'rgba(190,240,228,.42)'); g.fillStyle = r; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4f7f2'; g.lineWidth = 7; for (let x = 0; x <= w; x += 51.2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (const y of [0, h * .36, h]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
const puff = () => tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.5, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
// lay the texture by real size, so a slab and a chip of slab share one grain
function worldUV(m, per) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#if defined(USE_MAP) && defined(USE_INSTANCING)
{ vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vec3 q=position*sc; vec3 an=abs(normal); vMapUv=(an.y>.5?q.xz:an.x>.5?q.zy:q.xy)*${(1 / per).toFixed(3)}+sc.xz*.37; }
#endif`); }; return m; }

export class View {
  constructor(canvas, opts = {}) {
    const coarse = matchMedia('(pointer:coarse)').matches; this.canvas = canvas;
    const R = this.R = new THREE.WebGLRenderer({ canvas, context: opts.context, antialias: !coarse, powerPreference: 'high-performance' });
    this.cap = coarse ? 1.5 : 1.75; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.Fog(0xe4cbb0, 90, 330);
    this.cam = new THREE.PerspectiveCamera(42, 1, .5, 700); this.orbit = { a: .7, e: .3, d: 40, y: 6, x: 0, z: 0 }; this.shake = 0;
    S.add(new THREE.HemisphereLight(0xdfe8f2, 0x8a7a68, 1.5));
    const sun = this.sun = new THREE.DirectionalLight(0xffdcb4, 3.1); sun.position.set(-46, 42, 34); sun.castShadow = true; const sm = coarse ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
    Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 5, far: 170 }); S.add(sun);
    this._sky(); this._land();
    const box = new THREE.BoxGeometry(1, 1, 1), N = 700, mk = (m, n = N) => { const b = new THREE.InstancedMesh(box, m, n); b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; b.count = 0; b.setColorAt(0, new THREE.Color(1, 1, 1)); b.owner = []; S.add(b); return b; };
    const con = worldUV(new THREE.MeshStandardMaterial({ map: concrete(), roughness: .93 }), 3);
    this.mats = { wall: new THREE.MeshStandardMaterial({ map: facade(), roughness: .85 }), glass: new THREE.MeshStandardMaterial({ map: pane(), roughness: .15, transparent: true }) };
    this.batch = { con: mk(con, 1100), wall: mk(this.mats.wall), ring: mk(worldUV(new THREE.MeshStandardMaterial({ map: brick(), roughness: .95 }), 1.5)), glass: mk(this.mats.glass, 300) };
    this.batch.glass.castShadow = false;
    this.cm = new THREE.MeshStandardMaterial({ color: 0xff5414, roughness: .5, emissive: 0x7a1c00 }); this.cbox = new THREE.BoxGeometry(1, 1, 1); this.charges = new THREE.Group(); S.add(this.charges); this.tags = new Map();
    this.hover = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0xff5414, transparent: true, opacity: .4, depthWrite: false })); this.hover.visible = false; S.add(this.hover);
    this._dust(coarse ? 500 : 1100); this.ghost = true; this.loads = false; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color(); this.ray = new THREE.Raycaster();
    this.flash = new THREE.PointLight(0xffa050, 0, 30, 1.6); S.add(this.flash);
  }
  _sky() {
    const g = new THREE.SphereGeometry(420, 24, 14), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;
float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float y=max(p.y,0.);vec3 c=mix(vec3(.95,.78,.60),vec3(.55,.68,.80),smoothstep(0.,.5,y));c=mix(c,vec3(.24,.42,.62),smoothstep(.35,1.,y));float s=max(dot(normalize(p),normalize(vec3(-46.,20.,34.))),0.);c+=vec3(1.,.62,.28)*(pow(s,14.)*.35+pow(s,220.)*1.2);
vec2 u=p.xz/(y+.16)*1.6;float k=n(u)*.5+n(u*2.1)*.3+n(u*4.3)*.2;c=mix(c,vec3(1.,.90,.78),smoothstep(.52,.8,k)*.6*smoothstep(.02,.2,y));gl_FragColor=vec4(pow(c,vec3(1.)),1.);
#include <colorspace_fragment>
}` }); this.scene.add(new THREE.Mesh(g, m));
  }
  _land() {
    const S = this.scene, dirt = tex(512, 512, (g, w, h) => { grit(g, w, h, '#9c8d7b', 2600, 80, 205, .3); g.strokeStyle = '#5a4c3e33'; g.lineWidth = 7; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(rand() * w, 0); g.bezierCurveTo(rand() * w, h * .3, rand() * w, h * .6, rand() * w, h); g.stroke(); } }, true); dirt.repeat.set(26, 26);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: dirt, roughness: 1 })); f.receiveShadow = true; S.add(f);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(400, 11).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x57524d, roughness: .95 })); pad.position.set(0, .03, -48); pad.receiveShadow = true; S.add(pad);
    const win = tex(128, 256, (g, w, h) => { g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 20) for (let x = 7; x < w; x += 17) { g.fillStyle = rand() > .93 ? '#ffdfae' : rand() > .5 ? '#7d8790' : '#6b737b'; g.fillRect(x, y, 10, 12); } }); // the town behind the site
    const n = 90, town = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: win, roughness: .9 }), n), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rand() * .05, d = 95 + rand() * 120, w = 12 + rand() * 16, h = 9 + rand() * rand() * 62; m.makeRotationY(Math.round(rand() * 4) * .4); m.scale(new THREE.Vector3(w, h, 10 + rand() * 14)); m.setPosition(Math.cos(a) * d, h / 2, Math.sin(a) * d); town.setMatrixAt(i, m); town.setColorAt(i, c.setHSL([.06, .09, .58, .02][rand() * 4 | 0], .08 + rand() * .25, .55 + rand() * .35)); } S.add(town);
    const hb = tex(256, 64, (g, w, h) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5414'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, h - 16); g.lineTo(x + 32, h - 16); g.fill(); } g.fillStyle = '#0002'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); }, true); hb.repeat.set(12, 1);
    const hm = new THREE.MeshStandardMaterial({ map: hb, roughness: .9, side: THREE.DoubleSide }); for (const [x, z, r] of [[0, -40, 0], [58, 0, Math.PI / 2], [-58, 0, Math.PI / 2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(r ? 80 : 116, 2.4, .15), hm); b.position.set(x, 1.2, z); b.rotation.y = r; b.castShadow = true; S.add(b); }
    for (const [x, z, r, col] of [[-36, -34, .1, 0x2f6f7a], [-28, -35, .05, 0xb4462b], [44, -30, 1.2, 0xcaa12c]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(6.1, 2.6, 2.4), new THREE.MeshStandardMaterial({ color: col, roughness: .7 })); b.position.set(x, 1.3, z); b.rotation.y = r; b.castShadow = b.receiveShadow = true; S.add(b); }
    this.marks = new THREE.Group(); S.add(this.marks);
  }
  site(L) { // painted lines for this job
    for (const c of [...this.marks.children]) { c.geometry.dispose(); this.marks.remove(c); }
    const strip = (x, z, w, d, col) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: .9, transparent: col === 0xffc21f && w > 2 && d > 2, opacity: .4 })); b.position.set(x, .05, z); b.receiveShadow = true; this.marks.add(b); };
    const [a, b] = L.line; if (!L.free && a < 30) for (const s of [-1, 1]) { strip(0, s * b, a * 2, .25, 0xfff6e4); strip(s * a, 0, .25, b * 2, 0xfff6e4); }
    if (L.lane) { const [x0, x1, w] = L.lane; strip((x0 + x1) / 2 + 2, 0, x1 - x0 - 4, w * 2, 0xffc21f); for (const s of [-1, 1]) strip((x0 + x1) / 2, s * w, x1 - x0, .3, 0xfff6e4); }
  }
  _dust(n) {
    this.dn = n; this.di = 0; const g = new THREE.BufferGeometry(); this.dp = new Float32Array(n * 3).fill(-50); this.da = new Float32Array(n * 2); this.dc = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); g.setAttribute('sa', new THREE.BufferAttribute(this.da, 2)); g.setAttribute('col', new THREE.BufferAttribute(this.dc, 3)); this.dl = Array.from({ length: n }, () => ({ life: 0 }));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: puff() }, h: { value: 800 } }, vertexShader: 'attribute vec2 sa;attribute vec3 col;varying float a;varying vec3 c;uniform float h;void main(){a=sa.y;c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(sa.x*h/max(1.,-p.z),420.);}', fragmentShader: 'varying float a;varying vec3 c;uniform sampler2D t;void main(){float k=texture2D(t,gl_PointCoord).a*a;if(k<.004)discard;gl_FragColor=vec4(c*mix(1.12,.72,gl_PointCoord.y),k);\n#include <colorspace_fragment>\n}' });
    this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false; this.scene.add(this.dust);
  }
  puff(x, y, z, size, v, life, hot, n = 1) { for (let i = 0; i < n; i++) { const a = rand() * 6.28, s = v * (.3 + rand()), k = this.di++ % this.dn, d = this.dl[k]; Object.assign(d, { x: x + (rand() - .5) * size * .5, y: y + rand() * .4, z: z + (rand() - .5) * size * .5, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: (hot ? .6 : .25) * s * rand() + .3, r: size * (.5 + rand() * .7), life, max: life, a: hot === 2 ? .95 : .34 + rand() * .24 }); const c = this.dc, t = rand() * .12; if (hot === 2) { c[k * 3] = 1; c[k * 3 + 1] = .55 + t; c[k * 3 + 2] = .18; } else { c[k * 3] = .56 + t; c[k * 3 + 1] = .5 + t; c[k * 3 + 2] = .43 + t; } } this.dust.geometry.attributes.col.needsUpdate = true; }
  effect(e) { // what one moment of the collapse looks like
    if (e.k === 'bang') { this.puff(e.x, e.y, e.z, 2.4, 9, .22, 2, 5); this.puff(e.x, e.y, e.z, 2.6, 9, 3, 1, 9); this.flash.position.set(e.x, e.y + 1, e.z); this.flash.intensity = 900; this.shake = Math.min(1, this.shake + .35); }
    else if (e.k === 'thud') { const s = Math.min(1, e.m * e.v / 6e4); if (s > .08) { this.puff(e.x, Math.max(.2, e.y), e.z, 2.6 + s * 4, 3 + s * 9, 4 + s * 4, 0, 1 + Math.round(s * 5)); this.shake = Math.min(1, this.shake + s * .12); } }
    else if (e.k === 'crush' || e.k === 'hit' || e.k === 'wall') this.puff(e.x, e.y, e.z, 2.2, 3, 3.4, 0, 2);
    else if (e.k === 'glass') this.puff(e.x, e.y, e.z, .8, 3, .8, 0, 3);
  }
  // list: [part, x,y,z,qx,qy,qz,qw] rows in a flat array, stride 8
  draw(parts, buf, n, planning) {
    const B = this.batch, M = this._m, c = this._c; for (const k in B) { B[k].count = 0; B[k].owner.length = 0; }
    const ghost = planning && this.ghost; this.mats.wall.transparent = ghost; this.mats.wall.opacity = ghost ? .16 : 1; this.mats.wall.depthWrite = !ghost; B.wall.castShadow = !ghost;
    for (let i = 0; i < n; i++) { const o = i * 8, p = parts[buf[o]], b = p.kind === K.WALL ? B.wall : p.kind === K.RING || (p.kind === K.BIT && this.brick) ? B.ring : p.kind === K.GLASS ? B.glass : B.con, k = b.count; if (k >= b.instanceMatrix.count) continue;
      this._p.set(buf[o + 1], buf[o + 2], buf[o + 3]); this._q.set(buf[o + 4], buf[o + 5], buf[o + 6], buf[o + 7]); this._s.set(p.h[0] * 2, p.h[1] * 2, p.h[2] * 2); M.compose(this._p, this._q, this._s); b.setMatrixAt(k, M);
      if (planning && this.loads && (p.kind === K.COL || p.kind === K.RING)) { const u = Math.min(1, (p.rest || 0) / (this.maxRest || 1)); c.setHSL(.33 - .33 * u, .85, .46); } else { const t = .84 + p.tone * .2; c.setRGB(t, t * .985, t * .96); if (p.kind === K.COL) c.multiplyScalar(.93); }
      b.setColorAt(k, c); b.owner[k] = p; b.count++; }
    for (const k in B) { B[k].instanceMatrix.needsUpdate = true; B[k].instanceColor.needsUpdate = true; B[k].boundingSphere = null; }
  }
  tag(d) { if (!this.tags.has(d)) { const t = tex(128, 64, (g) => { g.fillStyle = '#1f1a15'; g.beginPath(); g.roundRect(4, 6, 120, 52, 10); g.fill(); g.fillStyle = '#f6efe0'; g.font = '700 38px Barlow,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.toFixed(2), 64, 34); }); this.tags.set(d, new THREE.SpriteMaterial({ map: t, depthTest: false })); } return this.tags.get(d); }
  setCharges(list) { this.charges.clear(); for (const { part: p, delay } of list) { const m = new THREE.Mesh(this.cbox, this.cm); const s = p.kind === K.RING ? [.9, .5, 1.1] : [.78, .62, .78]; m.scale.set(...s); m.position.set(...p.p0); m.quaternion.set(...p.q0); m.castShadow = true; const t = new THREE.Sprite(this.tag(delay)); t.scale.set(1.9, .95, 1); t.position.set(p.p0[0], p.p0[1] + .95, p.p0[2]); t.renderOrder = 5; this.charges.add(m, t); } }
  pick(x, y, spread = 0) { const r = this.canvas.getBoundingClientRect(), tr = (dx, dy) => { this.ray.setFromCamera(new THREE.Vector2((x + dx - r.left) / r.width * 2 - 1, 1 - (y + dy - r.top) / r.height * 2), this.cam); let best = null;
    for (const b of [this.batch.con, this.batch.ring, ...(this.ghost ? [] : [this.batch.wall])]) { const h = this.ray.intersectObject(b)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, p: b.owner[h.instanceId] }; } return best && (best.p.kind === K.COL || best.p.kind === K.RING) ? best.p : null; };
    let p = tr(0, 0); if (!p && spread) for (let i = 0; i < 8 && !p; i++) p = tr(Math.cos(i * .785) * spread, Math.sin(i * .785) * spread); return p; }
  setHover(p) { this.hover.visible = !!p; if (p) { this.hover.position.set(...p.p0); this.hover.quaternion.set(...p.q0); this.hover.scale.set(p.h[0] * 2 + .12, p.h[1] * 2, p.h[2] * 2 + .12); } }
  size(w, h) { this.R.setPixelRatio(Math.min(devicePixelRatio || 1, this.cap)); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 56 : 42; this.cam.updateProjectionMatrix(); this.dust.material.uniforms.h.value = h * this.R.getPixelRatio() / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }
  look(c) { const [x, y, z, t] = c, d = Math.hypot(x, y - t, z); Object.assign(this.orbit, { a: Math.atan2(x, z), e: Math.asin((y - t) / d), d: d * (this.cam.aspect < 1 ? 1.25 : 1), y: t, x: 0, z: 0 }); }
  frame(dt) {
    const o = this.orbit, ce = Math.cos(o.e), C = this.cam; C.position.set(o.x + Math.sin(o.a) * ce * o.d, Math.max(.8, o.y + Math.sin(o.e) * o.d), o.z + Math.cos(o.a) * ce * o.d);
    if (this.shake > .002 && !this.calm) { const k = this.shake * this.shake * .5; C.position.x += (rand() - .5) * k; C.position.y += (rand() - .5) * k; } this.shake *= Math.exp(-dt * 3.5); C.lookAt(o.x, o.y, o.z); this.flash.intensity *= Math.exp(-dt * 16);
    const P = this.dp, A = this.da; for (let k = 0; k < this.dn; k++) { const d = this.dl[k]; if (d.life <= 0) { A[k * 2 + 1] = 0; continue; } d.life -= dt; const f = Math.exp(-dt * 1.3); d.vx *= f; d.vz *= f; d.vy = d.vy * f + dt * .04; d.x += d.vx * dt; d.y = Math.max(.3, d.y + d.vy * dt); d.z += d.vz * dt; const u = 1 - d.life / d.max; P[k * 3] = d.x; P[k * 3 + 1] = d.y; P[k * 3 + 2] = d.z; A[k * 2] = d.r * (1 + u * 2.2); A[k * 2 + 1] = d.a * Math.min(1, u * 12) * (1 - u) ** 1.2; }
    this.dust.geometry.attributes.position.needsUpdate = this.dust.geometry.attributes.sa.needsUpdate = true; this.R.render(this.scene, C);
  }
}
