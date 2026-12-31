// STREETFALL destruction core (from RAZEWIRE).
// Buildings are pre-cut box chunks. While intact a chunk is its own static body (cheap: static bodies never simulate).
// A support graph says which chunks touch. After any break, chunks that no longer reach the ground fall together as ONE
// compound body, which shatters into smaller clusters on hard hits (and those into single chunks). Each floor also has a
// load check (weight above vs. what still holds it, and whether the weight sits over its supports), so knocking out
// enough of a floor's columns pancakes or tips everything above it. Loose debris is capped; still debris freezes to static.
import * as THREE from 'three';
import { MATS, MAT_LIST, conducts } from './mats.js';

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

function patchMaterial(mat, key) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aGlow; attribute float aDmg; varying float vGlow; varying float vDmg; varying vec3 vLp; varying vec3 vSc; varying vec3 vNo; varying vec3 vIC;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow=aGlow; vDmg=aDmg; vLp=position; vNo=normal;
#ifdef USE_INSTANCING
vSc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
#else
vSc=vec3(1.);
#endif
#ifdef USE_INSTANCING_COLOR
vIC=instanceColor;
#else
vIC=vec3(1.);
#endif`);
    let extra = '';
    if (key === 'brick') extra = `{ float row=floor(wp.y*4.3); float mo=step(.9,fract(wp.y*4.3)) + step(.94,fract((wp.x+wp.z)*2.2+row*.5)); diffuseColor.rgb*=1.-.45*clamp(mo,0.,1.)*edge; diffuseColor.rgb*=.85+.3*h3(vec3(row,floor((wp.x+wp.z)*2.2+row*.5),1.)); }`;
    if (key === 'concrete') extra = `diffuseColor.rgb*=1.-.12*step(.97,fract(wp.y*1.25))*edge;`;
    if (key === 'steel') extra = `diffuseColor.rgb*=.9+.2*step(.5,fract((wp.x+wp.z)*6.))*step(an.y,.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.16,.08),smoothstep(.55,.8,vn(wp*1.7))*.45);`;
    let glow = `totalEmissiveRadiance += vIC * vGlow;`;
    if (key === 'plaster') extra = `diffuseColor.rgb*=.93+.12*vn(wp*1.3)+.05*vn(wp*9.);`;
    if (key === 'glass') extra = `{ float fr=smoothstep(.045,.075,e); float mul=smoothstep(.018,.035,abs(fract((wp.x+wp.z)*.68)-.5)*1.47); gMask=fr*mul;
      vec3 frameC=vec3(.78,.78,.76)*(.9+.1*gr); float inside=.55+.45*vn(wp*.7+vec3(3.));
      diffuseColor.rgb=mix(frameC, vIC*vec3(.55,.7,.78)*inside*.6, gMask); diffuseColor.rgb*=1.-vDmg*.3; }`;
    if (key === 'glass') glow = `totalEmissiveRadiance += vIC * vGlow * gMask * (1.-vDmg*.7);`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vGlow; varying float vDmg; varying vec3 vLp; varying vec3 vSc; varying vec3 vNo; varying vec3 vIC; float gMask=0.;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 dd=(.5-abs(vLp))*vSc; vec3 an=abs(vNo); float e=10.;
if(an.x<.5) e=min(e,dd.x); if(an.y<.5) e=min(e,dd.y); if(an.z<.5) e=min(e,dd.z);
vec3 wp=vLp*vSc; float gr=vn(wp*6.)*.6+vn(wp*21.)*.4;
float edge=smoothstep(0.,.08,e);
diffuseColor.rgb*=mix(.45,1.,edge)*(.8+.34*gr);
${extra}
float cr=smoothstep(.6,.66,vn(wp*2.7+7.))*step(.01,vDmg)*(.4+vDmg*.6) + smoothstep(.7,.74,vn(wp*5.3+1.))*step(.35,vDmg);
diffuseColor.rgb*=(1.-clamp(cr,0.,1.)*.8)*(1.-vDmg*.3);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${key === 'glass' ? 'roughnessFactor=mix(.45,.03,gMask);' : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
${key === 'glass' ? 'metalnessFactor=mix(.6,.15,gMask);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${glow}`);
  };
  mat.customProgramCacheKey = () => 'sf-' + key;
}

export class Destruction {
  constructor({ phys, scene, fx, sfx, quality }) {
    this.phys = phys; this.scene = scene; this.fx = fx; this.sfx = sfx; this.Q = quality;
    this.chunks = []; this.buildings = []; this.dyn = new Set(); this.frozen = []; this.fading = [];
    this.dynChunks = 0; this.frozenChunks = 0; this.time = 0; this.onCollapse = null; this.onBreak = null;
    this.meshes = {}; this.free = {}; this.instOwner = {};
    const caps = Object.assign({ concrete: 9000, brick: 6000, plaster: 4000, steel: 3500, wood: 2200, glass: 7000, sign: 600 }, quality.caps || {});
    for (const k of MAT_LIST) {
      const M = MATS[k], cap = caps[k];
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('aDmg', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: M.rough, metalness: M.metal, emissive: 0x000000, envMapIntensity: k === 'glass' ? 1.5 : .7 });
      patchMaterial(mat, k);
      const mesh = new THREE.InstancedMesh(geo, mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, _c.set(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.frustumCulled = false;
      mesh.castShadow = quality.shadows && k !== 'glass' && k !== 'sign'; mesh.receiveShadow = quality.shadows;
      mesh.userData.mat = k;
      scene.add(mesh);
      this.meshes[k] = mesh; this.free[k] = []; this.instOwner[k] = new Array(cap);
    }
  }
  // ---------- setup ----------
  clear() {
    for (const D of [...this.dyn]) this._dropBody(D);
    for (const D of this.frozen) this._dropBody(D);
    for (const c of this.chunks) if (c.body) { this.phys.remove(c.body); c.body = null; }
    this.chunks = []; this.buildings = []; this.dyn.clear(); this.frozen = []; this.fading = [];
    this.dynChunks = this.frozenChunks = 0;
    for (const k of MAT_LIST) { const m = this.meshes[k]; m.count = 0; this.free[k] = []; this.instOwner[k].fill(undefined); }
  }
  _alloc(c) {
    const k = c.mat, m = this.meshes[k];
    let i = this.free[k].pop();
    if (i === undefined) { if (m.count >= m.instanceMatrix.count) return false; i = m.count++; }
    c.inst = i; this.instOwner[k][i] = c;
    _c.setHex(c.color); m.setColorAt(i, _c); m.instanceColor.needsUpdate = true;
    m.geometry.attributes.aGlow.setX(i, c.glow || 0); m.geometry.attributes.aGlow.needsUpdate = true;
    m.geometry.attributes.aDmg.setX(i, 0); m.geometry.attributes.aDmg.needsUpdate = true;
    this._draw(c); return true;
  }
  _freeInst(c) {
    if (c.inst < 0) return;
    const m = this.meshes[c.mat]; m.setMatrixAt(c.inst, ZERO); m.instanceMatrix.needsUpdate = true;
    this.instOwner[c.mat][c.inst] = undefined; this.free[c.mat].push(c.inst); c.inst = -1;
  }
  _draw(c, scale = 1) {
    if (c.inst < 0) return;
    _s.set(c.half.x * 2 * scale, c.half.y * 2 * scale, c.half.z * 2 * scale);
    _m.compose(c.pos, c.quat, _s); const m = this.meshes[c.mat]; m.setMatrixAt(c.inst, _m); m.instanceMatrix.needsUpdate = true;
  }
  _setDmg(c) {
    if (c.inst < 0) return; const a = this.meshes[c.mat].geometry.attributes.aDmg;
    a.setX(c.inst, Math.min(1, Math.max(0, 1 - c.hp / c.hp0))); a.needsUpdate = true;
  }
  _newChunk(o) {
    const M = MATS[o.mat];
    const c = {
      i: this.chunks.length, mat: o.mat, kind: o.kind || 'bit', half: o.half.clone(), pos: o.pos.clone(), quat: o.quat ? o.quat.clone() : new THREE.Quaternion(),
      color: o.color !== undefined ? o.color : M.color, glow: o.glow || 0, level: o.level ?? 0, lv: o.lv ?? 0, w: o.w || 0, bld: o.bld || null,
      adj: [], st: 'new', body: null, D: null, inst: -1,
    };
    c.vol = 8 * c.half.x * c.half.y * c.half.z; c.mass = c.vol * M.density;
    c.hp0 = M.hp * (o.hpMul || 1) * (.85 + Math.random() * .3); c.hp = c.hp0;
    this.chunks.push(c);
    if (!this._alloc(c)) { c.st = 'gone'; return null; }
    return c;
  }
  addBuilding(spec, opts = {}) {
    const B = { baseY: opts.baseY || 0, id: this.buildings.length, name: opts.name || 'Building', target: !!opts.target, protected: !!opts.protected, chunks: [], levels: spec.levels, sf: opts.sf || 1.8, pending: null, dirty: false, tilt: null, glassBroken: 0 };
    const col = new THREE.Color();
    for (const s of spec.chunks) {
      let color = s.color;
      if (color === undefined) { col.setHex(MATS[s.mat].color); const j = (Math.random() - .5) * .14; col.offsetHSL(0, 0, j); color = col.getHex(); }
      const c = this._newChunk({ mat: s.mat, kind: s.kind, half: new THREE.Vector3(...s.h), pos: new THREE.Vector3(...s.c), color, glow: s.glow, level: s.level, lv: s.lv, w: s.w, bld: B, hpMul: opts.hpMul });
      if (c) B.chunks.push(c);
    }
    this._adjacency(B.chunks);
    // static bodies
    for (const c of B.chunks) this._makeStatic(c);
    B.mass0 = 0; for (const c of B.chunks) if (!MATS[c.mat].swap) B.mass0 += c.mass;
    B.massNow = B.mass0; B.glass0 = B.chunks.filter(c => c.mat === 'glass').length;
    // load capacity per level: safety factor times the starting load
    const L = this._loads(B);
    B.capUnit = []; for (let f = 0; f < B.levels; f++) B.capUnit[f] = L.sumW[f] > 0 ? B.sf * L.load[f] / L.sumW[f] : Infinity;
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9, maxy = 0;
    for (const c of B.chunks) { minx = Math.min(minx, c.pos.x - c.half.x); maxx = Math.max(maxx, c.pos.x + c.half.x); minz = Math.min(minz, c.pos.z - c.half.z); maxz = Math.max(maxz, c.pos.z + c.half.z); maxy = Math.max(maxy, c.pos.y + c.half.y); }
    B.box = { minx, maxx, minz, maxz, maxy }; B.center = new THREE.Vector3((minx + maxx) / 2, maxy / 2, (minz + maxz) / 2);
    this.buildings.push(B);
    return B;
  }
  _adjacency(list) {
    // spatial hash on 2 m cells; two chunks are linked when they touch over a real area
    const cell = 2, H = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
    for (const c of list) {
      const x0 = Math.floor((c.pos.x - c.half.x) / cell), x1 = Math.floor((c.pos.x + c.half.x) / cell);
      const y0 = Math.floor((c.pos.y - c.half.y) / cell), y1 = Math.floor((c.pos.y + c.half.y) / cell);
      const z0 = Math.floor((c.pos.z - c.half.z) / cell), z1 = Math.floor((c.pos.z + c.half.z) / cell);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const k = key(x, y, z); let a = H.get(k); if (!a) H.set(k, a = []); a.push(c); }
    }
    const seen = new Set();
    for (const a of H.values()) for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j], pk = p.i < q.i ? p.i * 1e6 + q.i : q.i * 1e6 + p.i;
      if (seen.has(pk)) continue; seen.add(pk);
      let touch = 0, over = 0; const ov = [];
      for (const ax of ['x', 'y', 'z']) {
        const gap = Math.abs(p.pos[ax] - q.pos[ax]) - (p.half[ax] + q.half[ax]);
        if (gap > .035) { touch = -1; break; }
        ov.push(-gap);
      }
      if (touch < 0) continue;
      for (const o of ov) if (o > .04) over++;
      if (over >= 2) { p.adj.push(q); q.adj.push(p); }
    }
  }
  _makeStatic(c) {
    const sh = this.phys.box(c.half.x, c.half.y, c.half.z, MATS[c.mat].density);
    c.body = this.phys.body(sh, [c.pos.x, c.pos.y, c.pos.z], [c.quat.x, c.quat.y, c.quat.z, c.quat.w], { motion: 'static' });
    this.phys.owner.set(this.phys.key(c.body), { k: 'chunk', c });
    c.st = 'static';
  }
  _leaveStatic(c) {
    if (c.st !== 'static') return;
    if (c.body) { this.phys.remove(c.body); c.body = null; }
    c.st = 'loose';
    const B = c.bld;
    if (B) { if (!MATS[c.mat].swap) B.massNow -= c.mass; else if (c.mat === 'glass') B.glassBroken++; B.dirty = true; }
  }
  // ---------- loads ----------
  _loads(B) {
    const n = B.levels, mass = new Array(n + 1).fill(0), mx = new Array(n + 1).fill(0), mz = new Array(n + 1).fill(0);
    const sumW = new Array(n).fill(0), bb = [];
    for (let f = 0; f < n; f++) bb.push({ x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, sx: 0, sz: 0, sxx: 0, szz: 0 });
    for (const c of B.chunks) {
      if (c.st !== 'static') continue;
      const lv = Math.min(n - 1, c.lv);
      if (lv >= 0) { mass[lv] += c.mass; mx[lv] += c.mass * c.pos.x; mz[lv] += c.mass * c.pos.z; }
      if (c.w > 0 && c.level < n) { sumW[c.level] += c.w; const b = bb[c.level]; b.x0 = Math.min(b.x0, c.pos.x); b.x1 = Math.max(b.x1, c.pos.x); b.z0 = Math.min(b.z0, c.pos.z); b.z1 = Math.max(b.z1, c.pos.z); b.sx += c.w * c.pos.x; b.sz += c.w * c.pos.z; b.sxx += c.w * c.pos.x * c.pos.x; b.szz += c.w * c.pos.z * c.pos.z; }
    }
    const load = [], cx = [], cz = [];
    let m = 0, sx = 0, sz = 0;
    for (let f = n - 1; f >= 0; f--) { m += mass[f]; sx += mx[f]; sz += mz[f]; load[f] = m; cx[f] = m > 0 ? sx / m : 0; cz[f] = m > 0 ? sz / m : 0; }
    return { load, cx, cz, sumW, bb };
  }
  _loadCheck(B) {
    if (B.pending) return;
    const L = this._loads(B);
    for (let f = 0; f < B.levels; f++) {
      if (L.load[f] < 1) continue;
      const cap = L.sumW[f] * B.capUnit[f];
      const b = L.bb[f];
      let fail = cap < L.load[f], dir = null;
      if (!fail && L.sumW[f] > 0) {
        // the weight above has to sit over what still holds it: compare the load's centre with the
        // support-weighted centre, measured against how spread out the supports are
        const W = L.sumW[f], mx = b.sx / W, mz = b.sz / W;
        const sdx = Math.sqrt(Math.max(.04, b.sxx / W - mx * mx)), sdz = Math.sqrt(Math.max(.04, b.szz / W - mz * mz));
        const ox = L.cx[f] - mx, oz = L.cz[f] - mz;
        const rx = Math.abs(ox) / (sdx + .35), rz = Math.abs(oz) / (sdz + .35);
        if (rx > .62 || rz > .62) { fail = true; dir = new THREE.Vector3(rx > .62 ? ox : 0, 0, rz > .62 ? oz : 0).normalize(); }
      }
      if (fail) {
        if (!dir) { const W = Math.max(1e-6, L.sumW[f]), bx = L.sumW[f] > 0 ? b.sx / W : L.cx[f], bz = L.sumW[f] > 0 ? b.sz / W : L.cz[f]; dir = new THREE.Vector3(L.cx[f] - bx, 0, L.cz[f] - bz); if (dir.lengthSq() > .04) dir.normalize(); else dir.set(0, 0, 0); }
        B.pending = { f, t: .5 + Math.random() * .25, dir, mass: L.load[f] };
        this.sfx.creak();
        // dust spills from the failing floor
        for (const c of B.chunks) if (c.st === 'static' && c.level === f && c.w > 0 && Math.random() < .5) this.fx.puff(c.pos, .9, MATS[c.mat].dust, 2, .4);
        return;
      }
    }
  }
  _collapse(B) {
    const P = B.pending; B.pending = null;
    const sup = B.chunks.filter(c => c.st === 'static' && c.level === P.f && c.w > 0);
    let n = 0;
    for (const c of sup) {
      // crushed supports: some turn to rubble bodies, most turn to dust and bits
      const keep = n < 6 && Math.random() < .35;
      this.breakChunk(c, P.dir.clone().multiplyScalar(2).add(new THREE.Vector3((Math.random() - .5) * 2, -1, (Math.random() - .5) * 2)), { crumble: !keep, quiet: true });
      if (keep) n++;
    }
    B.tilt = P.dir.lengthSq() > 0 ? P.dir : null;
    this.sfx.rumble(Math.min(1, P.mass / 120000 + .35));
    this.fx.addShake(Math.min(.9, P.mass / 150000 + .25));
    if (this.onCollapse) this.onCollapse(B, P);
    this._connectivity(B);
    B.tilt = null;
  }
  // ---------- support graph ----------
  _connectivity(B) {
    const reached = new Set(), Q = [];
    for (const c of B.chunks) {
      if (c.st !== 'static') continue;
      if (c.pos.y - c.half.y < B.baseY + .06) { reached.add(c); if (conducts(c.mat)) Q.push(c); }
    }
    while (Q.length) {
      const c = Q.pop();
      for (const n of c.adj) {
        if (n.st !== 'static' || reached.has(n)) continue;
        reached.add(n); if (conducts(n.mat)) Q.push(n);
      }
    }
    const loose = B.chunks.filter(c => c.st === 'static' && !reached.has(c));
    if (!loose.length) return;
    const inLoose = new Set(loose), done = new Set();
    let total = 0;
    for (const s of loose) {
      if (done.has(s)) continue;
      if (MATS[s.mat].swap) { done.add(s); this.breakChunk(s, null, { quiet: true }); continue; }
      const comp = [s]; done.add(s);
      for (let i = 0; i < comp.length; i++) for (const n of comp[i].adj) {
        if (!inLoose.has(n) || done.has(n)) continue;
        done.add(n);
        if (MATS[n.mat].swap) { this.breakChunk(n, null, { quiet: true }); continue; }
        comp.push(n);
      }
      for (const c of comp) this._leaveStatic(c);
      let lin = [0, -.2, 0], ang = [0, 0, 0];
      if (B.tilt) {
        const ax = new THREE.Vector3().crossVectors(UP, B.tilt).normalize();
        const k = .25 + Math.random() * .2;
        ang = [ax.x * k, ax.y * k, ax.z * k]; lin = [B.tilt.x * .7, -.3, B.tilt.z * .7];
      }
      // very large pieces are split by floor so one body never carries hundreds of shapes
      const groups = comp.length > 150 ? this._splitByFloor(comp) : [comp];
      for (const g of groups) this.spawnDyn(g, lin, ang, 0);
      total += comp.length;
    }
    if (total > 6) { this.sfx.rumble(Math.min(1, total / 120)); this.fx.addShake(Math.min(.6, total / 200)); }
  }
  _splitByFloor(comp) {
    const by = new Map();
    for (const c of comp) { const k = Math.max(0, c.lv); let a = by.get(k >> 1); if (!a) by.set(k >> 1, a = []); a.push(c); }
    const out = [];
    for (const a of by.values()) out.push(...this._components(a));
    return out;
  }
  _components(list) {
    const S = new Set(list), done = new Set(), out = [];
    for (const s of list) {
      if (done.has(s)) continue;
      const g = [s]; done.add(s);
      for (let i = 0; i < g.length; i++) for (const n of g[i].adj) if (S.has(n) && !done.has(n)) { done.add(n); g.push(n); }
      out.push(g);
    }
    return out;
  }
  // ---------- breaking ----------
  damage(c, dmg, dir, depth = 0) {
    if (c.st !== 'static') return;
    const M = MATS[c.mat];
    if (dmg < M.min) return;
    c.hp -= dmg; this._setDmg(c);
    if (c.hp > 0) { if (dmg > M.hp * .25) this.fx.puff(c.pos, .5, M.dust, 2, .3); return; }
    const over = -c.hp;
    this.breakChunk(c, dir, {});
    if (depth < 2 && over > M.hp * .4) {
      // spill the leftover force into touching chunks so big hits punch real holes
      for (const n of c.adj) if (n.st === 'static' && Math.random() < .75) this.damage(n, over * .5, dir, depth + 1);
    }
  }
  breakChunk(c, dir, { crumble = false, quiet = false } = {}) {
    if (c.st === 'gone') return;
    const M = MATS[c.mat];
    if (c.st === 'static') this._leaveStatic(c);
    if (this.onBreak) this.onBreak(c);
    if (M.swap) {
      this.fx.shards(c.pos, c.half, c.mat === 'sign' ? c.color : 0xd8f0ff, Math.min(40, 8 + c.vol * 40 | 0));
      if (M.sparks) this.fx.sparks(c.pos, 8, null, c.color);
      if (!quiet || Math.random() < .3) this.sfx.impact('glass', c.vol, .8);
      this._gone(c); return;
    }
    const size = Math.max(c.half.x, c.half.y, c.half.z) * 2;
    this.fx.puff(c.pos, Math.min(2.2, .5 + size * .5), M.dust, crumble ? 4 : 3, .6);
    this.fx.bits(c.pos, c.half, c.color, crumble ? 8 : 5, dir);
    if (M.sparks) this.fx.sparks(c.pos, 10, dir);
    if (!quiet) this.sfx.impact(c.mat, size, .9);
    if (crumble || c.vol < .02 || this._full()) { this._gone(c); return; }
    const pieces = this._split(c);
    const sp = dir ? Math.min(8, dir.length()) : 0, d = dir ? _v2.copy(dir).normalize() : null;
    for (const p of pieces) {
      if (this._full()) { this.fx.bits(p.pos, p.half, p.color, 4, dir); this._gone(p); continue; }
      const v = d ? [d.x * sp + (Math.random() - .5), d.y * sp + Math.random(), d.z * sp + (Math.random() - .5)] : [(Math.random() - .5), 0, (Math.random() - .5)];
      this.spawnDyn([p], v, [(Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2], 2);
    }
  }
  _full() { return this.dyn.size >= this.Q.debrisCap || this.dynChunks >= this.Q.chunkCap; }
  _split(c) {
    const M = MATS[c.mat];
    if (!M.brittle) return [c];
    const ax = c.half.x >= c.half.y && c.half.x >= c.half.z ? 'x' : c.half.y >= c.half.z ? 'y' : 'z';
    const L = c.half[ax] * 2;
    if (L < (M.splitOver || 99)) return [c];
    const n = L > 2.6 ? 3 : 2, out = [];
    // uneven cut points so pieces don't look machined
    const cuts = [0]; for (let i = 1; i < n; i++) cuts.push(i / n + (Math.random() - .5) * .25 / n); cuts.push(1);
    const axisV = new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0).applyQuaternion(c.quat);
    for (let i = 0; i < n; i++) {
      const a = cuts[i], b = cuts[i + 1], half = c.half.clone(); half[ax] = c.half[ax] * (b - a) - .01;
      const off = ((a + b) / 2 - .5) * L;
      const p = this._newChunk({ mat: c.mat, kind: c.kind, half, pos: c.pos.clone().addScaledVector(axisV, off), quat: c.quat, color: c.color, glow: c.glow, level: c.level, lv: c.lv });
      if (p) { p.hp0 = p.hp = c.hp0 * .5; out.push(p); }
    }
    this._gone(c);
    return out;
  }
  _gone(c) { if (c.st === 'static') this._leaveStatic(c); c.st = 'gone'; c.D = null; this._freeInst(c); }
  // ---------- dynamic pieces ----------
  spawnDyn(list, lin, ang, gen) {
    const phys = this.phys;
    let shape, pos, rot = [0, 0, 0, 1], mass = 0;
    const loc = [];
    if (list.length === 1) {
      const c = list[0];
      shape = phys.box(c.half.x, c.half.y, c.half.z, MATS[c.mat].density); shape.AddRef();
      pos = [c.pos.x, c.pos.y, c.pos.z]; rot = [c.quat.x, c.quat.y, c.quat.z, c.quat.w];
      loc.push({ p: new THREE.Vector3(), q: new THREE.Quaternion() }); mass = c.mass;
    } else {
      const piv = new THREE.Vector3();
      for (const c of list) { piv.addScaledVector(c.pos, c.mass); mass += c.mass; }
      piv.divideScalar(mass); pos = [piv.x, piv.y, piv.z];
      const parts = [];
      for (const c of list) {
        const p = c.pos.clone().sub(piv); loc.push({ p, q: c.quat.clone() });
        parts.push({ shape: phys.box(c.half.x, c.half.y, c.half.z, MATS[c.mat].density), p: [p.x, p.y, p.z], q: [c.quat.x, c.quat.y, c.quat.z, c.quat.w] });
      }
      shape = phys.compound(parts);
      if (!shape) { for (const c of list) this._gone(c); return null; }
    }
    const body = phys.body(shape, pos, rot, { motion: 'dynamic', friction: .8, restitution: .04, linDamp: .05, angDamp: .25 });
    if (!body) { shape.Release(); for (const c of list) this._gone(c); return null; }
    phys.setVel(body, lin, ang);
    const D = { body, key: phys.key(body), chunks: list, loc, shape, mass, born: this.time, still: 0, gen, frozen: false, size: 0, hitT: 0 };
    let r = 0; for (const c of list) r = Math.max(r, c.half.length()); D.size = list.length === 1 ? r * 2 : Math.cbrt(mass / 1000) * 1.4;
    phys.owner.set(D.key, { k: 'dyn', D });
    for (const c of list) { c.st = 'dyn'; c.D = D; }
    this.dyn.add(D); this.dynChunks += list.length;
    return D;
  }
  _dropBody(D) {
    if (D.body) { this.phys.remove(D.body); D.body = null; }
    if (D.shape) { D.shape.Release(); D.shape = null; }
  }
  _removeDyn(D, keepChunks) {
    if (this.dyn.delete(D)) this.dynChunks -= D.chunks.length;
    if (D.frozen) { const i = this.frozen.indexOf(D); if (i >= 0) { this.frozen.splice(i, 1); this.frozenChunks -= D.chunks.length; } }
    this._dropBody(D);
    if (!keepChunks) for (const c of D.chunks) this._gone(c);
  }
  _sync(D) {
    const b = D.body; if (!b) return;
    const p = b.GetPosition(); const px = p.GetX(), py = p.GetY(), pz = p.GetZ();
    const r = b.GetRotation(); _q.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    for (let i = 0; i < D.chunks.length; i++) {
      const c = D.chunks[i], l = D.loc[i];
      c.pos.copy(l.p).applyQuaternion(_q); c.pos.x += px; c.pos.y += py; c.pos.z += pz;
      c.quat.copy(_q).multiply(l.q);
      this._draw(c);
    }
  }
  shatter(D, pt, rel) {
    if (!this.dyn.has(D) || !D.body) return;
    const b = D.body;
    this._sync(D);
    let v = b.GetLinearVelocity(); const lin = new THREE.Vector3(v.GetX(), v.GetY(), v.GetZ());
    v = b.GetAngularVelocity(); const ang = new THREE.Vector3(v.GetX(), v.GetY(), v.GetZ());
    v = b.GetCenterOfMassPosition(); const com = new THREE.Vector3(v.GetX(), v.GetY(), v.GetZ());
    const list = D.chunks.filter(c => c.st === 'dyn');
    this._removeDyn(D, true);
    const P = new THREE.Vector3(pt.x, pt.y, pt.z), R = 1.1 + Math.min(2.5, rel * .14);
    const near = [], rest = [];
    for (const c of list) (c.pos.distanceTo(P) < R + c.half.length() * .5 ? near : rest).push(c);
    const groups = [];
    for (const c of near) groups.push([c]);
    if (rest.length) {
      if (D.gen >= 1 || rest.length <= 4) for (const c of rest) groups.push([c]);
      else {
        const k = Math.max(2, Math.min(7, Math.round(rest.length / 7)));
        const seeds = []; for (let i = 0; i < k; i++) seeds.push(rest[(Math.random() * rest.length) | 0].pos);
        const cl = seeds.map(() => []);
        for (const c of rest) { let bi = 0, bd = 1e9; for (let i = 0; i < k; i++) { const d = c.pos.distanceToSquared(seeds[i]); if (d < bd) { bd = d; bi = i; } } cl[bi].push(c); }
        for (const g of cl) if (g.length) groups.push(...this._components(g));
      }
    }
    const big = Math.min(1, D.mass / 40000);
    this.fx.puff(P, 1.2 + big * 2.5, MATS[list[0]?.mat || 'concrete'].dust, 5 + (big * 8 | 0), .7);
    this.sfx.impact(list[0]?.mat || 'concrete', D.size, Math.min(1, rel / 8), 1);
    for (const g of groups) {
      if (g.length === 1) {
        const c = g[0];
        // small or excess bits turn into gravel and dust instead of bodies
        if (c.vol < .05 || this._full()) { this.fx.bits(c.pos, c.half, c.color, 3, lin); this._gone(c); continue; }
      }
      const gc = new THREE.Vector3(); let gm = 0; for (const c of g) { gc.addScaledVector(c.pos, c.mass); gm += c.mass; } gc.divideScalar(gm);
      const pv = new THREE.Vector3().crossVectors(ang, gc.clone().sub(com)).add(lin);
      const out = gc.clone().sub(P); out.y = Math.max(0, out.y); out.normalize().multiplyScalar(Math.min(3, rel * .18) * Math.random());
      pv.add(out);
      const w = ang.clone().multiplyScalar(.6).add(new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(1.5 / Math.max(1, g.length * .3)));
      this.spawnDyn(g, [pv.x, pv.y, pv.z], [w.x, w.y, w.z], D.gen + 1);
    }
  }
  freeze(D) {
    if (!this.dyn.has(D) || !D.body) return;
    this._sync(D);
    const p = D.body.GetPosition(), r = D.body.GetRotation();
    const pos = [p.GetX(), p.GetY(), p.GetZ()], rot = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()];
    this.phys.remove(D.body);
    D.body = this.phys.body(D.shape, pos, rot, { motion: 'static' });
    D.key = this.phys.key(D.body);
    this.phys.owner.set(D.key, { k: 'frozen', D });
    this.dyn.delete(D); this.dynChunks -= D.chunks.length;
    D.frozen = true; D.frozenAt = this.time; this.frozen.push(D); this.frozenChunks += D.chunks.length;
    for (const c of D.chunks) c.st = 'frozen';
  }
  unfreeze(D, imp, at) {
    if (!D.frozen || !D.body) return;
    const p = D.body.GetPosition(), r = D.body.GetRotation();
    const pos = [p.GetX(), p.GetY(), p.GetZ()], rot = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()];
    this.phys.remove(D.body);
    const i = this.frozen.indexOf(D); if (i >= 0) this.frozen.splice(i, 1); this.frozenChunks -= D.chunks.length;
    D.frozen = false;
    D.body = this.phys.body(D.shape, pos, rot, { motion: 'dynamic', friction: .8, restitution: .04, linDamp: .05, angDamp: .25 });
    D.key = this.phys.key(D.body); D.still = 0; D.born = this.time;
    this.phys.owner.set(D.key, { k: 'dyn', D });
    this.dyn.add(D); this.dynChunks += D.chunks.length;
    for (const c of D.chunks) c.st = 'dyn';
    if (imp) this.phys.impulse(D.body, imp, at);
  }
  // ---------- events ----------
  // owner kinds: chunk (static), dyn, frozen, ball, rig, ground
  handle(events, hooks) {
    const own = this.phys.owner;
    for (const e of events) {
      const A = own.get(e.a), B = own.get(e.b);
      if (!A && !B) continue;
      this._side(A, B, e, e.vb, e.mb, hooks);
      this._side(B, A, e, e.va, e.ma, hooks);
      // something moving slammed into a static chunk
    }
  }
  _side(S, O, e, vo, mo, hooks) {
    // S is the one being hit, O the other; vo/mo the other's velocity and mass
    if (!S) return;
    const pt = { x: e.x, y: e.y, z: e.z };
    if (S.k === 'chunk') {
      if (!O || O.k === 'chunk' || O.k === 'frozen' || O.k === 'ground') return;
      const c = S.c;
      let mul = O.k === 'ball' ? 1.15 : O.k === 'rig' ? (this.rigMul ?? .45) : 1;
      const dir = new THREE.Vector3(vo[0], vo[1], vo[2]);
      const dmg = e.mag * mul;
      if (hooks && hooks.hit) hooks.hit(O.k, c, dmg, pt);
      if (dmg > MATS[c.mat].min * .6) this.sfx.impact(c.mat, Math.max(c.half.x, c.half.y, c.half.z) * 2, Math.min(1, dmg / MATS[c.mat].hp));
      this.damage(c, dmg, dir.multiplyScalar(.45));
    } else if (S.k === 'dyn') {
      const D = S.D;
      if (this.time - D.born < .12) return;
      if (e.rel > 2.5 && this.time - D.hitT > .08) { D.hitT = this.time; this.sfx.impact(D.chunks[0]?.mat || 'concrete', D.size, Math.min(1, e.rel / 10)); if (D.size > 2.5 && e.rel > 4) this.fx.addShake(Math.min(.35, D.size * e.rel / 120)); }
      if (D.chunks.length > 1 && e.rel > 3.2) this._queueShatter.push([D, pt, e.rel]);
      else if (D.chunks.length === 1 && e.rel > 9 && MATS[D.chunks[0].mat].brittle && D.chunks[0].vol < .5 && Math.random() < .5) this._queueShatter.push([D, pt, e.rel, 1]);
      if (hooks && hooks.dynHit && O) hooks.dynHit(O.k, D, e);
    } else if (S.k === 'frozen') {
      if (O && O.k !== 'ground' && O.k !== 'chunk' && e.mag > 2600) this._queueUnfreeze.push([S.D, e, vo, mo]);
    }
  }
  postEvents() {
    const qs = this._queueShatter; this._queueShatter = [];
    const seen = new Set();
    for (const [D, pt, rel, crumble] of qs) {
      if (seen.has(D)) continue; seen.add(D);
      if (crumble) { if (this.dyn.has(D)) { const c = D.chunks[0]; this.fx.bits(c.pos, c.half, c.color, 5); this.fx.puff(c.pos, .7, MATS[c.mat].dust, 2); this._removeDyn(D); } }
      else this.shatter(D, pt, rel);
    }
    const qu = this._queueUnfreeze; this._queueUnfreeze = [];
    for (const [D, e, vo, mo] of qu) if (D.frozen) {
      const k = Math.min(1, (mo || 1000) / Math.max(500, D.mass)) * .5;
      this.unfreeze(D, [vo[0] * D.mass * k * .3, vo[1] * D.mass * k * .3, vo[2] * D.mass * k * .3], [e.x, e.y, e.z]);
    }
  }
  _queueShatter = []; _queueUnfreeze = [];
  // ---------- explosions ----------
  explode(p, power = 1, attached = null) {
    const r = 3.1 * Math.sqrt(power), base = 62000 * power;
    if (attached && attached.st === 'static') { this.damage(attached, base * 2, null); }
    for (const B of this.buildings) {
      if (p.x < B.box.minx - r || p.x > B.box.maxx + r || p.z < B.box.minz - r || p.z > B.box.maxz + r) continue;
      for (const c of B.chunks) {
        if (c.st !== 'static') continue;
        const d = Math.max(0, c.pos.distanceTo(p) - Math.min(c.half.x, c.half.y, c.half.z));
        if (d > r) continue;
        const dir = c.pos.clone().sub(p); const len = dir.length() || 1; dir.multiplyScalar(6 / len);
        this.damage(c, base * Math.pow(1 - d / r, 1.3), dir);
      }
    }
    const R2 = 9 * Math.sqrt(power);
    for (const D of [...this.dyn, ...this.frozen]) {
      const c0 = D.chunks[0]; if (!c0) continue;
      // nearest chunk of the piece
      let best = 1e9, bp = null; for (const c of D.chunks) { const d = c.pos.distanceToSquared(p); if (d < best) { best = d; bp = c.pos; } }
      const d = Math.sqrt(best); if (d > R2) continue;
      const k = Math.pow(1 - d / R2, 1.5) * 26000 * power;
      const dir = bp.clone().sub(p); dir.y += 1.2; dir.normalize().multiplyScalar(Math.min(k, D.mass * 16));
      if (D.frozen) this.unfreeze(D, [dir.x, dir.y, dir.z], [bp.x, bp.y, bp.z]);
      else this.phys.impulse(D.body, [dir.x, dir.y, dir.z], [bp.x, bp.y, bp.z]);
    }
  }
  // ---------- per frame ----------
  update(dt) {
    this.time += dt;
    // buildings: one structural check per frame, and pending collapses
    for (const B of this.buildings) if (B.pending) { B.pending.t -= dt; if (B.pending.t <= 0) this._collapse(B); }
    for (const B of this.buildings) if (B.dirty) { B.dirty = false; this._connectivity(B); this._loadCheck(B); break; }
    // dynamic pieces
    const cap = this.Q.debrisCap;
    let singles = [];
    for (const D of this.dyn) {
      const b = D.body; if (!b) continue;
      const act = b.IsActive();
      if (act || D.chunks[0].st === 'dyn' && this.time - D.born < .1) this._sync(D);
      const p = D.chunks[0].pos;
      if (p.y < -25) { this._removeDyn(D); continue; }
      if (!act) D.still += dt;
      else { const v = b.GetLinearVelocity(); const sp = Math.abs(v.GetX()) + Math.abs(v.GetY()) + Math.abs(v.GetZ()); D.still = sp < .25 ? D.still + dt : 0; }
      if (D.still > this.Q.freezeAfter) { this.freeze(D); continue; }
      if (D.chunks.length === 1) singles.push(D);
    }
    // over the debris cap: oldest small pieces become gravel and dust
    if (this.dyn.size > cap) {
      singles.sort((a, b) => a.born - b.born);
      for (const D of singles) { if (this.dyn.size <= cap * .9) break; const c = D.chunks[0]; this.fx.bits(c.pos, c.half, c.color, 3); this.fx.puff(c.pos, .6, MATS[c.mat].dust, 1); this._removeDyn(D); }
    }
    // too much frozen rubble: oldest fades away
    while (this.frozenChunks > this.Q.frozenCap && this.frozen.length) {
      const D = this.frozen.shift(); this.frozenChunks -= D.chunks.length; D.frozen = false;
      this._dropBody(D); D.fadeT = 1; this.fading.push(D);
    }
    // still rubble fades out after a while (8 s on phones, 30 s on computers)
    while (this.frozen.length && this.time - this.frozen[0].frozenAt > (this.Q.fadeAfter || 1e9)) {
      const D = this.frozen.shift(); this.frozenChunks -= D.chunks.length; D.frozen = false;
      this._dropBody(D); D.fadeT = 1; this.fading.push(D);
    }
    if (this.xray && (this._xrT = (this._xrT || 0) + dt) > .5) this.stressView(true);
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const D = this.fading[i]; D.fadeT -= dt * 1.2;
      if (D.fadeT <= 0) { for (const c of D.chunks) this._gone(c); this.fading.splice(i, 1); continue; }
      for (const c of D.chunks) { c.pos.y -= dt * .4; this._draw(c, Math.max(.01, D.fadeT)); }
    }
  }
  // x-ray: every chunk tinted by how hard it is working, green (easy) to red (about to give)
  stressView(on) {
    this.xray = on; this._xrT = 0;
    for (const B of this.buildings) {
      const L = on ? this._loads(B) : null;
      for (const c of B.chunks) {
        if (c.inst < 0) continue;
        if (on) {
          const f = c.level, cap = L.sumW[f] * B.capUnit[f];
          let s = cap > 0 ? L.load[f] / cap : (L.load[f] > 0 ? 1 : 0);
          if (!(c.w > 0)) s *= .35;
          s = Math.max(s, 1 - c.hp / c.hp0);
          _c.setHSL((1 - Math.min(1, s)) * .33, .9, .48);
        } else _c.setHex(c.color);
        this.meshes[c.mat].setColorAt(c.inst, _c); this.meshes[c.mat].instanceColor.needsUpdate = true;
      }
    }
  }
  // ---------- queries ----------
  stats() { return { dyn: this.dyn.size, dynChunks: this.dynChunks, frozen: this.frozen.length, frozenChunks: this.frozenChunks, chunks: this.chunks.filter(c => c.st === 'static').length }; }
  raycast(raycaster) {
    for (const m of Object.values(this.meshes)) m.boundingSphere = null; // instances move, so the cached bounds go stale
    const hits = raycaster.intersectObjects(Object.values(this.meshes), false);
    for (const h of hits) {
      const c = this.instOwner[h.object.userData.mat][h.instanceId];
      if (!c || c.st === 'gone') continue;
      const n = h.face ? h.face.normal.clone().applyQuaternion(c.quat) : new THREE.Vector3(0, 1, 0);
      return { c, point: h.point, normal: n, distance: h.distance };
    }
    return null;
  }
  demolished(filter) {
    let m0 = 0, m = 0;
    for (const B of this.buildings) if (filter(B)) { m0 += B.mass0; m += Math.max(0, B.massNow); }
    return m0 > 0 ? 1 - m / m0 : 0;
  }
}
