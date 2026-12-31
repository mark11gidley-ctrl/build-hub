// STREETFALL city: one dense block inside a ring road, the cross streets closed off past the corners,
// and a wall of background buildings around it. Real sizes: 3.5 m lanes, 15 cm curbs, 4.5 m sidewalks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeBuilding, rng } from './build.js';

export const CURB = .15, ROAD = 14, LANE = 3.5, SIDEWALK = 4.5;
export const BH = 33;                 // block half size (block is 66 m square, curb to curb)
export const RC = BH + ROAD / 2;      // road centre lines at +-40
export const RO = BH + ROAD;          // outer road edge +-47
export const EDGE = 74;               // barrier
const SWC = SIDEWALK / 2;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function noiseFill(g, w, h, base, amp, n, sz = 1) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (Math.random() - .5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(Math.random() * w, Math.random() * h, sz + Math.random() * sz, sz + Math.random() * sz); }
}
export const TEX = {};
function makeTextures() {
  if (TEX.asphalt) return;
  TEX.asphalt = canvasTex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, '#3a3c3f', .2, 30000, 1.1);
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(0,0,0,${.04 + Math.random() * .08})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 70, 6 + Math.random() * 30, Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(90,90,90,${.05 + Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 20 + Math.random() * 60); } // patch repairs
    g.strokeStyle = 'rgba(15,15,15,.5)'; g.lineWidth = 1.2;
    for (let i = 0; i < 10; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
  });
  TEX.sidewalk = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, '#aaa69d', .12, 9000, 1);
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .07})`; g.fillRect((i % 4) * 64, ((i / 4) | 0) * 64, 64, 64); }
    g.strokeStyle = 'rgba(55,52,48,.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(30,30,30,.18)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 0, 7); g.fill(); } // gum spots
  });
  TEX.plaza = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, '#b7ae9f', .1, 8000, 1);
    g.strokeStyle = 'rgba(80,72,62,.4)'; g.lineWidth = 1.5;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) g.strokeRect(x * 64 + (y % 2) * 32 - 32, y * 32, 64, 32);
  });
  TEX.grass = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, '#4d6631', .26, 22000, 1.4);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${90 + Math.random() * 40},${100 + Math.random() * 30},40,.16)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 0, 7); g.fill(); }
  });
  TEX.curb = canvasTex(64, 64, (g, w, h) => noiseFill(g, w, h, '#bcb8ae', .12, 600, 1));
  // background building facade: rows of windows, a shop floor at the bottom
  TEX.facades = [0, 1, 2, 3].map(v => canvasTex(256, 512, (g, w, h) => {
    const base = ['#8d7f70', '#9a6a52', '#b7b0a2', '#7d8389'][v];
    noiseFill(g, w, h, base, .12, 6000, 1.2);
    const cols = 4, rows = 8, cw = w / cols, rh = (h - 80) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * .22, y = r * rh + rh * .2, ww = cw * .56, wh = rh * .58;
      g.fillStyle = '#d6d1c6'; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
      const lit = Math.random(); g.fillStyle = lit < .12 ? '#c9b98a' : `rgb(${40 + lit * 40},${55 + lit * 40},${62 + lit * 45})`; g.fillRect(x, y, ww, wh);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, ww, wh * .3);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + ww / 2 - 1, y, 2, wh);
    }
    g.fillStyle = '#2a2c2e'; g.fillRect(0, h - 80, w, 80);
    g.fillStyle = '#4e6670'; for (let c = 0; c < 3; c++) g.fillRect(8 + c * 84, h - 70, 72, 62);
    g.fillStyle = ['#8a2a22', '#22476e', '#2c5a36', '#a07a2a'][v]; g.fillRect(0, h - 86, w, 12);
  }));
}
function worldUV(geo, scale) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.abs(n.getY(i)) > .5) { uv[i * 2] = x / scale; uv[i * 2 + 1] = z / scale; }
    else { uv[i * 2] = (Math.abs(n.getX(i)) > .5 ? z : x) / scale; uv[i * 2 + 1] = y / scale; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }

// the four corner intersections, with signal heads and crossings
const SIGN = [-1, 1];
export class City {
  constructor({ scene, phys, destr, Q, seed = 2026 }) {
    this.scene = scene; this.phys = phys; this.destr = destr; this.Q = Q; this.R = rng(seed);
    makeTextures();
    this.lightT = 3; this.cycle = 26;
    this.cells = [];
    // 3x3 cells: the middle one is the block, the other eight are background blocks behind their sidewalks
    const bands = [[-EDGE - 30, -RO], [-BH, BH], [RO, EDGE + 30]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.cells.push({ i, j, x0: bands[i][0], x1: bands[i][1], z0: bands[j][0], z1: bands[j][1], centre: i === 1 && j === 1 });
    this.inter = []; for (const sx of SIGN) for (const sz of SIGN) this.inter.push({ x: sx * RC, z: sz * RC, sx, sz });
    this._ground(); this._markings(); this._block(); this._backdrop(); this._pedGraph(); this._carLoops();
  }
  // ---------- queries ----------
  isRoad(x, z) {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax > EDGE || az > EDGE) return false;
    return (ax > BH && ax < RO) || (az > BH && az < RO);
  }
  ground(x, z) { return this.isRoad(x, z) ? 0 : CURB; }
  // inside a building footprint or the background: people stay out
  blocked(x, z, pad = .3) {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax > EDGE - 1 || az > EDGE - 1) return true;
    for (const f of this.footprints) if (x > f.x0 - pad && x < f.x1 + pad && z > f.z0 - pad && z < f.z1 + pad) return true;
    return false;
  }
  // signal phase for traffic moving along axis 'x' or 'z' at intersection k: 'g' | 'y' | 'r'
  light(k, axis) {
    const t = ((this.lightT + k * 3.3) % this.cycle + this.cycle) % this.cycle, h = this.cycle / 2;
    const ph = t < h - 3 ? 'g' : t < h ? 'y' : 'r';         // x traffic: green, then amber, then red for the second half
    if (axis === 'x') return ph;
    const t2 = (t + h) % this.cycle; return t2 < h - 3 ? 'g' : t2 < h ? 'y' : 'r';
  }
  // people may cross a road of axis a while its traffic is red (and not in the last 2 s)
  walk(k, roadAxis) {
    const t = ((this.lightT + k * 3.3) % this.cycle + this.cycle) % this.cycle, h = this.cycle / 2;
    const tt = roadAxis === 'x' ? (t - h + this.cycle) % this.cycle : t; // time since that road went red
    return tt < h - 2.5 && this.light(k, roadAxis) === 'r' ? (tt < h - 6 ? 'walk' : 'flash') : 'stop';
  }
  update(dt) { this.lightT += dt; if (this.props) this.props.updateSignals(this); }
  // ---------- ground ----------
  _ground() {
    const { scene, phys } = this, E = EDGE + 120;
    const asph = new THREE.Mesh(new THREE.PlaneGeometry(E * 2, E * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: TEX.asphalt, roughness: .92 }));
    asph.material.map.repeat.set(E / 5, E / 5); asph.receiveShadow = true; scene.add(asph);
    const gb = phys.body(phys.box(E, 2, E), [0, -2, 0], null, { motion: 'static', friction: 1 }); phys.owner.set(phys.key(gb), { k: 'ground' });
    const sw = [], curb = [], plaza = [];
    this.slabs = [];
    const slab = (x0, x1, z0, z1, top = true) => {
      const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      (top ? sw : plaza).push(box(w - .5, CURB, d - .5, cx, CURB / 2, cz));
      curb.push(box(w, CURB, .25, cx, CURB / 2, z0 + .125), box(w, CURB, .25, cx, CURB / 2, z1 - .125), box(.25, CURB, d - .5, x0 + .125, CURB / 2, cz), box(.25, CURB, d - .5, x1 - .125, CURB / 2, cz));
      const b = phys.body(phys.box(w / 2, CURB / 2 + .5, d / 2), [cx, CURB / 2 - .5, cz], null, { motion: 'static', friction: .95 }); phys.owner.set(phys.key(b), { k: 'ground' });
      this.slabs.push({ x0, x1, z0, z1 });
    };
    for (const c of this.cells) slab(Math.max(c.x0, -EDGE - 20), Math.min(c.x1, EDGE + 20), Math.max(c.z0, -EDGE - 20), Math.min(c.z1, EDGE + 20));
    const swm = new THREE.Mesh(worldUV(mergeGeometries(sw), 4), new THREE.MeshStandardMaterial({ map: TEX.sidewalk, roughness: .9 }));
    swm.receiveShadow = true; scene.add(swm);
    const cm = new THREE.Mesh(worldUV(mergeGeometries(curb), 1), new THREE.MeshStandardMaterial({ map: TEX.curb, roughness: .85 }));
    cm.receiveShadow = true; scene.add(cm);
    // the closed ends of the cross streets: a wall behind concrete barriers
    const wallG = [], barG = [], wh = 2.6;
    for (const s of SIGN) for (const ax of ['x', 'z']) {
      const p = s * EDGE, a = [p, RC];
      for (const o of SIGN) {
        const x = ax === 'x' ? p : o * RC, z = ax === 'x' ? o * RC : p;
        const hx = ax === 'x' ? .4 : ROAD / 2 + .5, hz = ax === 'x' ? ROAD / 2 + .5 : .4;
        wallG.push(box(hx * 2, wh, hz * 2, x + (ax === 'x' ? s * .4 : 0), wh / 2, z + (ax === 'z' ? s * .4 : 0)));
        // a row of concrete road barriers in front of the site fence
        const n = Math.floor((ROAD + 1) / 2.1);
        for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 2.1; barG.push(box(ax === 'x' ? .6 : 1.95, .82, ax === 'x' ? 1.95 : .6, ax === 'x' ? x - s * .9 : x + t, .41, ax === 'x' ? z + t : z - s * .9)); }
        const b = phys.body(phys.box(hx, wh / 2 + 3, hz), [x + (ax === 'x' ? s * .4 : 0), wh / 2 + 3, z + (ax === 'z' ? s * .4 : 0)], null, { motion: 'static' }); phys.owner.set(phys.key(b), { k: 'ground' });
      }
      void a;
    }
    const wm = new THREE.Mesh(worldUV(mergeGeometries(wallG), 3), new THREE.MeshStandardMaterial({ color: 0x6f6a5c, roughness: .95 }));
    wm.castShadow = wm.receiveShadow = true; scene.add(wm);
    const bm = new THREE.Mesh(worldUV(mergeGeometries(barG), 2), new THREE.MeshStandardMaterial({ color: 0xc9c5bb, roughness: .9 }));
    bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  }
  _markings() {
    const white = [], yellow = [];
    const put = (arr, x, z, sx, sz) => arr.push([x, z, sx, sz]);
    // straight runs between intersections (along the block sides) and out along the closed stubs
    const runs = [];
    for (const s of SIGN) {
      runs.push({ ax: 'x', c: s * RC, a: -BH, b: BH });           // ring sides
      runs.push({ ax: 'z', c: s * RC, a: -BH, b: BH });
      for (const o of SIGN) { runs.push({ ax: 'x', c: s * RC, a: o > 0 ? RO : -EDGE, b: o > 0 ? EDGE : -RO, stub: o }); runs.push({ ax: 'z', c: s * RC, a: o > 0 ? RO : -EDGE, b: o > 0 ? EDGE : -RO, stub: o }); }
    }
    for (const r of runs) {
      const X = (along, across) => r.ax === 'x' ? along : r.c + across, Z = (along, across) => r.ax === 'x' ? r.c + across : along;
      const S = (la, lc) => r.ax === 'x' ? [la, lc] : [lc, la];
      const a = r.a + .8, b = r.b - .8, L = b - a, mid = (a + b) / 2;
      for (const o of [-.14, .14]) put(yellow, X(mid, o), Z(mid, o), ...S(L, .12));
      for (const o of [-LANE, LANE]) for (let t = a + 4; t < b - 4; t += 9) put(white, X(t + 1.5, o), Z(t + 1.5, o), ...S(3, .12));
      for (const o of [-LANE * 2 + .2, LANE * 2 - .2]) put(white, X(mid, o), Z(mid, o), ...S(L, .14)); // edge lines
      // crossing + stop line at each end that meets an intersection
      const ends = r.stub ? [r.stub > 0 ? [r.a, 1] : [r.b, -1]] : [[r.a, 1], [r.b, -1]];
      for (const [end, sg] of ends) {
        for (let w = -ROAD / 2 + .7; w < ROAD / 2 - .5; w += 1.05) put(white, X(end + sg * 1.9, w), Z(end + sg * 1.9, w), ...S(2.6, .55));
        // stop line on the half where traffic arrives at this end (right-hand traffic: arriving at the far end means moving +)
        const half = sg > 0 ? -1 : 1; // cars arriving at end r.a move in -along, keep right => offset sign
        const off = (r.ax === 'x' ? -1 : 1) * half * ROAD / 4;
        put(white, X(end + sg * 4, off), Z(end + sg * 4, off), ...S(.45, ROAD / 2 - .4));
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const mk = (arr, color) => {
      const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const im = new THREE.InstancedMesh(g, mat, arr.length);
      arr.forEach(([x, z, sx, sz], i) => { m4.compose(p.set(x, .012, z), q, s.set(sx, 1, sz)); im.setMatrixAt(i, m4); });
      im.receiveShadow = true; this.scene.add(im);
    };
    mk(white, 0xd9d6cd); mk(yellow, 0xd3a12e);
  }
  // ---------- the block: three breakable buildings around a small plaza ----------
  _block() {
    const L0 = -BH + SIDEWALK, L1 = BH - SIDEWALK; // lot edges (+-28.5)
    const g = new THREE.PlaneGeometry(L1 - L0, L1 - L0).rotateX(-Math.PI / 2); g.translate(0, CURB + .006, 0);
    const pm = new THREE.Mesh(worldUV(g, 6), new THREE.MeshStandardMaterial({ map: TEX.plaza, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1 }));
    pm.receiveShadow = true; this.scene.add(pm);
    this.footprints = [];
    const R = this.R, plans = [
      // apartment block on the north side (faces -z street)
      { style: 'apartment', nx: 6, nz: 4, nf: this.Q.lowBuild ? 4 : 5, bay: 3.6, x: -L0 - 6 * 3.6 / 2 - 1.2 - 2, z: L0 + 4 * 3.6 / 2 + .8, front: 0, name: 'Apartments' },
      // office on the east (faces +x street)
      { style: 'office', nx: 4, nz: 5, nf: this.Q.lowBuild ? 5 : 7, bay: 4.2, x: L1 - 4 * 4.2 / 2 - .8, z: L1 - 5 * 4.2 / 2 - .8, front: 3, name: 'Office' },
      // a row of shops on the south-west (faces +z street)
      { style: 'shop', nx: 6, nz: 3, nf: 2, bay: 4, x: L0 + 6 * 4 / 2 + .8, z: L1 - 3 * 4 / 2 - .8, front: 1, name: 'Shops' },
    ];
    this.buildings = [];
    for (const p of plans) {
      const spec = makeBuilding({ ...p, y: CURB, floorH: 3.2, seed: (R() * 1e9) | 0 });
      const B = this.destr.addBuilding(spec, { name: p.name, baseY: CURB });
      this.buildings.push(B);
      this.footprints.push({ x0: spec.x0 - .4, x1: spec.x0 + spec.w + .4, z0: spec.z0 - .4, z1: spec.z0 + spec.d + .4, B });
    }
    // planters for the plaza trees (props.js plants them)
    this.plaza = { x0: L0, x1: L1, z0: L0, z1: L1 };
  }
  // ---------- background: facades behind the outer sidewalks, no physics but a wall ----------
  _backdrop() {
    const R = this.R, byTex = [[], [], [], []], roofs = [];
    for (const c of this.cells) {
      if (c.centre) continue;
      // which sides of this cell face a road?
      const faces = [];
      if (c.i === 0) faces.push(['x', 1, c.x1]); if (c.i === 2) faces.push(['x', -1, c.x0]);
      if (c.j === 0) faces.push(['z', 1, c.z1]); if (c.j === 2) faces.push(['z', -1, c.z0]);
      if (c.i === 1) { faces.push(['x', -1, c.x0], ['x', 1, c.x1]); }
      if (c.j === 1) { faces.push(['z', -1, c.z0], ['z', 1, c.z1]); }
      // the lot behind the sidewalk
      const x0 = c.i === 0 ? -EDGE - 30 : c.i === 1 ? -BH + SIDEWALK : RO + SIDEWALK, x1 = c.i === 0 ? -RO - SIDEWALK : c.i === 1 ? BH - SIDEWALK : EDGE + 30;
      const z0 = c.j === 0 ? -EDGE - 30 : c.j === 1 ? -BH + SIDEWALK : RO + SIDEWALK, z1 = c.j === 0 ? -RO - SIDEWALK : c.j === 1 ? BH - SIDEWALK : EDGE + 30;
      // split the lot into 2-3 buildings of different heights along its longer road face
      const alongX = (x1 - x0) >= (z1 - z0);
      const n = 2 + (R() < .5 ? 1 : 0), len = alongX ? x1 - x0 : z1 - z0;
      let t = 0;
      for (let k = 0; k < n; k++) {
        const seg = k === n - 1 ? len - t : len * (.25 + R() * .25);
        const bx0 = alongX ? x0 + t : x0, bx1 = alongX ? x0 + t + seg : x1, bz0 = alongX ? z0 : z0 + t, bz1 = alongX ? z1 : z0 + t + seg;
        t += seg;
        const h = 14 + R() * 30, w = bx1 - bx0, d = bz1 - bz0, ti = (R() * 4) | 0;
        const geo = new THREE.BoxGeometry(w, h, d); geo.translate((bx0 + bx1) / 2, CURB + h / 2, (bz0 + bz1) / 2);
        // uv so one texture tile is about 12 m wide, 3.2 m per window row
        const p = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv;
        for (let v = 0; v < p.count; v++) {
          const hor = Math.abs(nrm.getX(v)) > .5 ? p.getZ(v) : p.getX(v);
          uv.setXY(v, hor / 12, (p.getY(v) - CURB) / (3.2 * 8 + 6) );
          if (Math.abs(nrm.getY(v)) > .5) uv.setXY(v, 0, .99);
        }
        byTex[ti].push(geo);
        roofs.push(box(w + .3, .8, d + .3, (bx0 + bx1) / 2, CURB + h + .4, (bz0 + bz1) / 2));
      }
      // physics: one wall on each road-facing side so nothing walks or drives into the background
      const fb = { x0, x1, z0, z1 };
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const b = this.phys.body(this.phys.box((x1 - x0) / 2, 12, (z1 - z0) / 2), [cx, CURB + 12, cz], null, { motion: 'static' }); this.phys.owner.set(this.phys.key(b), { k: 'ground' });
      this.footprints && this.footprints.push(fb);
      void faces;
    }
    byTex.forEach((arr, i) => { if (!arr.length) return; TEX.facades[i].wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.Mesh(mergeGeometries(arr), new THREE.MeshStandardMaterial({ map: TEX.facades[i], roughness: .85 })); m.receiveShadow = true; m.castShadow = !!this.Q.shadows; this.scene.add(m); });
    const rm = new THREE.Mesh(mergeGeometries(roofs), new THREE.MeshStandardMaterial({ color: 0x6b6a66, roughness: .9 })); this.scene.add(rm);
    // far skyline in the haze
    const geos = [];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + R() * .05, r = EDGE + 70 + R() * 120;
      const w = 16 + R() * 26, d = 16 + R() * 26, h = 20 + R() * (R() < .25 ? 110 : 50);
      const gg = new THREE.BoxGeometry(w, h, d); gg.rotateY(a); gg.translate(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      const col = new THREE.Color().setHSL(.58, .05, .5 + R() * .14), cnt = gg.attributes.position.count, cl = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) { cl[k * 3] = col.r; cl[k * 3 + 1] = col.g; cl[k * 3 + 2] = col.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(cl, 3)); geos.push(gg);
    }
    this.scene.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })));
  }
  // ---------- where people walk: sidewalk corner nodes joined along the sidewalks and across the crossings ----------
  _pedGraph() {
    const N = this.nodes = [], add = (x, z, tag) => { N.push({ x, z, tag, nb: [] }); return N.length - 1; };
    const link = (a, b, cross) => { N[a].nb.push({ to: b, cross }); N[b].nb.push({ to: a, cross }); };
    const I = BH - SWC, O = RO + SWC, F = EDGE - 2; // inner ring, outer sidewalk line, far end of the stubs
    // inner block ring
    const ring = {}; for (const sx of SIGN) for (const sz of SIGN) ring[sx + ',' + sz] = add(sx * I, sz * I, 'in');
    for (const s of SIGN) { link(ring['-1,' + s], ring['1,' + s]); link(ring[s + ',-1'], ring[s + ',1']); }
    // middle of the inner sides too, so routes can stop at the shop fronts
    // outer cells: L-shaped walks around each corner cell, straight walks on the side cells
    const corner = {}, sideA = {}, sideB = {};
    for (const sx of SIGN) for (const sz of SIGN) {
      const c = add(sx * O, sz * O, 'out'); corner[sx + ',' + sz] = c;
      const ex = add(sx * F, sz * O, 'end'), ez = add(sx * O, sz * F, 'end');
      link(c, ex); link(c, ez);
    }
    // side cells (between two stubs): along the road and out along both stub sides
    for (const s of SIGN) {
      // north/south side cell: z = s*O, x from -I to I
      const a = add(-I, s * O, 'out'), b = add(I, s * O, 'out'); link(a, b); sideA['z' + s] = a; sideB['z' + s] = b;
      link(a, add(-I, s * F, 'end')); link(b, add(I, s * F, 'end'));
      const c2 = add(s * O, -I, 'out'), d2 = add(s * O, I, 'out'); link(c2, d2); sideA['x' + s] = c2; sideB['x' + s] = d2;
      link(c2, add(s * F, -I, 'end')); link(d2, add(s * F, I, 'end'));
    }
    // crossings at each intersection k (sx,sz): four arms
    this.crossings = [];
    this.inter.forEach((it, k) => {
      const { sx, sz } = it;
      const inner = ring[sx + ',' + sz], cor = corner[sx + ',' + sz];
      const zs = sz > 0 ? sideB : sideA, xs = sx > 0 ? sideB : sideA;
      const onZ = (sx > 0 ? sideB : sideA)['z' + sz], onX = (sz > 0 ? sideB : sideA)['x' + sx];
      void zs; void xs;
      // inner corner -> side cell across the ring road along z (road axis x at z = sz*RC)
      const cr = (a, b, roadAxis) => { const id = this.crossings.length; this.crossings.push({ a, b, k, roadAxis }); link(a, b, id); };
      cr(inner, onZ, 'x'); cr(inner, onX, 'z'); cr(onZ, cor, 'z'); cr(onX, cor, 'x');
    });
  }
  // shortest node path (BFS by length)
  route(a, b) {
    const N = this.nodes, dist = new Float32Array(N.length).fill(1e9), prev = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length);
    dist[a] = 0;
    for (;;) {
      let u = -1, best = 1e9; for (let i = 0; i < N.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === b) break; done[u] = 1;
      for (const e of N[u].nb) { const v = e.to, d = best + Math.hypot(N[u].x - N[v].x, N[u].z - N[v].z) + (e.cross !== undefined ? 6 : 0); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
    }
    const path = []; for (let u = b; u >= 0; u = prev[u]) { path.unshift(u); if (u === a) break; }
    return path[0] === a ? path : [a];
  }
  edge(a, b) { for (const e of this.nodes[a].nb) if (e.to === b) return e; return null; }
  nearestNode(x, z) { let bi = 0, bd = 1e9; this.nodes.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }
  // ---------- traffic loops around the block ----------
  // inner loop: block on the right (clockwise seen from above = turning right at every corner); outer loop the other way.
  _carLoops() {
    const mk = (r, rad, dir) => {
      // rounded square of half size r, corner radius rad, sampled every ~2 m; dir 1 = block on the right
      const pts = [];
      const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let k = 0; k < 4; k++) {
        const [cx, cz] = corners[k], a0 = Math.atan2(cz, cx) - Math.PI / 4;
        for (let s = 0; s <= 8; s++) { const a = a0 + (s / 8) * Math.PI / 2; pts.push(new THREE.Vector3(cx * (r - rad) + Math.cos(a) * rad, 0, cz * (r - rad) + Math.sin(a) * rad)); }
      }
      // densify the straights
      const out = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], d = a.distanceTo(b), n = Math.max(1, Math.round(d / 2.5)); for (let k = 0; k < n; k++) out.push(a.clone().lerp(b, k / n)); }
      return dir > 0 ? out : out.reverse();
    };
    // this point order runs -x along the +z side, so the block is on the driver's right: right-hand traffic in the inner lane
    this.loops = [
      { name: 'inner', pts: mk(RC - LANE * 1.5, 7, 1), lane: RC - LANE * 1.5 },
      { name: 'outer', pts: mk(RC + LANE * 1.5, 12, -1), lane: RC + LANE * 1.5 },
    ];
    // a square block corner is too tight to take from the kerb lane: swing wide round it like a real driver, never over the kerb
    const P = this.loops[0].pts, R0 = 6.8;
    const push = () => { for (const p of P) { const cx = Math.sign(p.x) * BH, cz = Math.sign(p.z) * BH; let dx = p.x - cx, dz = p.z - cz; if (dx * Math.sign(p.x) < 0 && dz * Math.sign(p.z) < 0) { dx = Math.sign(p.x) * .1; dz = Math.sign(p.z) * .1; } const d = Math.hypot(dx, dz); if (d < R0) { p.x = cx + dx / d * R0; p.z = cz + dz / d * R0; } } };
    for (let it = 0; it < 6; it++) {
      push();
      const sm = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return new THREE.Vector3((a.x + b.x) / 2 * .5 + p.x * .5, 0, (a.z + b.z) / 2 * .5 + p.z * .5); });
      P.forEach((p, i) => p.copy(sm[i]));
    }
    push();
    for (const L of this.loops) { L.len = []; let s = 0; for (let i = 0; i < L.pts.length; i++) { L.len.push(s); s += L.pts[i].distanceTo(L.pts[(i + 1) % L.pts.length]); } L.total = s; }
  }
  // parking spots on the closed stubs (the curb lane nearest the sidewalk)
  parkingSpots() {
    const out = [];
    for (const s of SIGN) for (const o of SIGN) {
      // stub along z at x = s*RC going out to o*EDGE: park on the right of the outbound lane
      for (const t of [RO + 9, RO + 16]) {
        out.push({ x: s * RC + o * -(ROAD / 2 - 1.3), z: o * t, yaw: o > 0 ? 0 : Math.PI });
        out.push({ x: o * t, z: s * RC + o * (ROAD / 2 - 1.3), yaw: o > 0 ? Math.PI / 2 : -Math.PI / 2 });
      }
    }
    return out;
  }
}
