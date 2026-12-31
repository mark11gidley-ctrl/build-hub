// RAZEWIRE effects: dust and smoke, sparks and glass, gravel bits, flashes, scorch marks, screen shake. All pooled with hard caps.
import * as THREE from 'three';

function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}

class PSys {
  constructor(scene, cap, additive, tex) {
    this.cap = cap; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.grow = new Float32Array(cap); this.drag = new Float32Array(cap); this.grav = new Float32Array(cap); this.a0 = new Float32Array(cap); this.s0 = new Float32Array(cap);
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 600 }, maxPx: { value: 256 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
      vertexShader: `attribute vec4 aCol; attribute float aSize; uniform float scale; uniform float maxPx; varying vec4 vC; varying float vFog;
        void main(){ vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float ps=aSize*scale/-mv.z; gl_PointSize=min(ps,maxPx); vC.a*=clamp(maxPx/max(ps,1.),.35,1.); vFog=-mv.z; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; uniform float fogDensity; varying vec4 vC; varying float vFog;
        void main(){ float a=texture2D(map,gl_PointCoord).a*vC.a; if(a<.01) discard; float f=1.-exp(-fogDensity*fogDensity*vFog*vFog);
        ${additive ? 'gl_FragColor=vec4(vC.rgb*a*(1.-f),1.);' : 'gl_FragColor=vec4(mix(vC.rgb,fogColor,f),a);'} }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    if (additive) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; }
    this.mat = m;
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 3 : 2;
    scene.add(this.pts); this.g = g;
  }
  emit(x, y, z, vx, vy, vz, life, size, grow, r, gc, b, a, drag = 1, grav = 0) {
    let i;
    if (this.n < this.cap) i = this.n++;
    else { i = (Math.random() * this.cap) | 0; } // full: overwrite a random one
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = 0; this.max[i] = life; this.s0[i] = size; this.grow[i] = grow; this.drag[i] = drag; this.grav[i] = grav; this.a0[i] = a;
    this.col[i * 4] = r; this.col[i * 4 + 1] = gc; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a; this.size[i] = size;
  }
  update(dt) {
    const P = this.pos, V = this.vel, C = this.col;
    for (let i = 0; i < this.n; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]) { // swap remove
        const j = --this.n;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { P[i * 3 + k] = P[j * 3 + k]; V[i * 3 + k] = V[j * 3 + k]; }
          for (let k = 0; k < 4; k++) C[i * 4 + k] = C[j * 4 + k];
          this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.s0[i] = this.s0[j]; this.grow[i] = this.grow[j]; this.drag[i] = this.drag[j]; this.grav[i] = this.grav[j]; this.a0[i] = this.a0[j]; this.size[i] = this.size[j];
        }
        i--; continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      V[i * 3] *= d; V[i * 3 + 1] = V[i * 3 + 1] * d - this.grav[i] * dt; V[i * 3 + 2] *= d;
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      if (P[i * 3 + 1] < .02 && this.grav[i] > 0) { P[i * 3 + 1] = .02; V[i * 3 + 1] *= -.3; V[i * 3] *= .6; V[i * 3 + 2] *= .6; }
      const t = this.life[i] / this.max[i];
      this.size[i] = this.s0[i] + this.grow[i] * this.life[i];
      C[i * 4 + 3] = this.a0[i] * (t < .1 ? t * 10 : 1) * (1 - t) * (1 - t);
    }
    this.g.setDrawRange(0, this.n);
    for (const k of ['position', 'aCol', 'aSize']) this.g.attributes[k].needsUpdate = true;
  }
  clear() { this.n = 0; this.g.setDrawRange(0, 0); }
}

export class FX {
  constructor(scene, quality) {
    this.scene = scene;
    const tex = softTex();
    const q = quality;
    this.dust = new PSys(scene, q.dustCap, false, tex); this.dust.mat.uniforms.maxPx.value = q.dustPx || 160;
    this.glow = new PSys(scene, q.sparkCap, true, tex);
    // gravel: small physical-looking bits that bounce on the ground, visual only
    this.gCap = q.gravelCap;
    const gg = new THREE.BoxGeometry(1, 1, 1);
    this.gravel = new THREE.InstancedMesh(gg, new THREE.MeshStandardMaterial({ roughness: .9 }), this.gCap);
    this.gravel.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.gravel.frustumCulled = false;
    this.gravel.count = 0; this.gravel.castShadow = false;
    this.gravel.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(this.gravel);
    this.gb = []; // {p, v, r, w, s, life}
    // flash light pool
    this.flash = new THREE.PointLight(0xffa860, 0, 30, 1.6); scene.add(this.flash); this.flashT = 0;
    this.flashOn = q.flash;
    // scorch decals
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const g2 = sc.getContext('2d');
    const gr = g2.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.6, 'rgba(8,6,6,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    this.scTex = new THREE.CanvasTexture(sc); this.scorches = [];
    this.shake = 0; this._c = new THREE.Color(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  setFog(color, density) { for (const p of [this.dust, this.glow]) { p.mat.uniforms.fogColor.value.copy(color); p.mat.uniforms.fogDensity.value = density; } }
  setScale(h) { this.dust.mat.uniforms.scale.value = h * .9; this.glow.mat.uniforms.scale.value = h * .9; }
  addShake(s) { this.shake = Math.min(1.4, this.shake + s); }
  puff(p, radius, hex, n = 8, up = 1) {
    this._c.setHex(hex);
    // a cloud that is already thick gets fewer new puffs: dust is drawn over and over, and that is what slows a phone
    const load = this.dust.n / this.dust.cap; n = Math.max(1, Math.round(n * (1 - load * .85)));
    if (load > .6 && Math.random() < load - .5) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = Math.random() * radius;
      const sp = .6 + Math.random() * 1.6;
      this.dust.emit(p.x + Math.cos(a) * r * .5, p.y + Math.random() * radius * .4, p.z + Math.sin(a) * r * .5,
        Math.cos(a) * sp, (.3 + Math.random() * .8) * up, Math.sin(a) * sp,
        2.2 + Math.random() * 2.6, radius * (.6 + Math.random() * .6), radius * .55, this._c.r * (.8 + Math.random() * .3), this._c.g * (.8 + Math.random() * .3), this._c.b * (.8 + Math.random() * .3), .55, 1.1, -.05);
    }
  }
  sparks(p, n, dir, hex = 0xffb347, speed = 7) {
    this._c.setHex(hex);
    for (let i = 0; i < n; i++) {
      const vx = (Math.random() - .5) * speed + (dir ? dir.x * speed * .5 : 0), vy = Math.random() * speed * .8 + 1, vz = (Math.random() - .5) * speed + (dir ? dir.z * speed * .5 : 0);
      this.glow.emit(p.x, p.y, p.z, vx, vy, vz, .35 + Math.random() * .5, .09 + Math.random() * .07, -.05, this._c.r * 2, this._c.g * 2, this._c.b * 2, 1, .6, 9.8);
    }
  }
  shards(p, half, hex, n) {
    this._c.setHex(hex);
    for (let i = 0; i < n; i++) {
      const x = p.x + (Math.random() - .5) * 2 * half.x, y = p.y + (Math.random() - .5) * 2 * half.y, z = p.z + (Math.random() - .5) * 2 * half.z;
      this.glow.emit(x, y, z, (Math.random() - .5) * 5, Math.random() * 3, (Math.random() - .5) * 5, .7 + Math.random() * 1.1, .07 + Math.random() * .08, 0,
        .5 + this._c.r, .6 + this._c.g, .7 + this._c.b, .9, .4, 9.8);
    }
  }
  fire(p, n = 26) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = Math.random() * 6;
      this.glow.emit(p.x, p.y, p.z, Math.cos(a) * s, Math.random() * 5 + 1, Math.sin(a) * s, .35 + Math.random() * .4, 1.2 + Math.random() * 1.4, 2.5, 2.2, .9 + Math.random() * .5, .25, 1, 3, -1.5);
    }
  }
  bits(p, half, hex, n, vel) {
    for (let i = 0; i < n; i++) {
      if (this.gb.length >= this.gCap) this.gb.shift();
      const s = .06 + Math.random() * .16;
      this.gb.push({
        p: new THREE.Vector3(p.x + (Math.random() - .5) * 2 * half.x, p.y + (Math.random() - .5) * 2 * half.y, p.z + (Math.random() - .5) * 2 * half.z),
        v: new THREE.Vector3((Math.random() - .5) * 5 + (vel ? vel.x * .4 : 0), Math.random() * 4 + 1, (Math.random() - .5) * 5 + (vel ? vel.z * .4 : 0)),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: new THREE.Vector3((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14),
        s: new THREE.Vector3(s, s * (.5 + Math.random() * .6), s * (.6 + Math.random() * .7)), life: 3 + Math.random() * 3, col: hex, rest: false,
      });
    }
  }
  boom(p, power = 1) {
    this.fire(p, (18 + 14 * power) | 0);
    this.sparks(p, (30 * power) | 0, null, 0xffc070, 13);
    this.puff(p, 2.6 * power, 0x4a4246, 10, 1.6);
    this.puff(p, 1.6 * power, 0x8a7a70, 6, .3);
    if (this.flashOn) { this.flash.position.copy(p); this.flash.position.y += 1; this.flash.intensity = 260 * power; this.flashT = .35; }
    if (p.y < 1.2) this.scorch(p, 1.6 + power);
  }
  scorch(p, r) {
    if (this.scorches.length > 24) { const o = this.scorches.shift(); this.scene.remove(o); o.material.dispose(); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: this.scTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(p.x, .015, p.z); m.renderOrder = 1;
    this.scene.add(m); this.scorches.push(m);
  }
  update(dt) {
    this.dust.update(dt); this.glow.update(dt);
    const M = this.gravel, m = this._m;
    let n = 0;
    for (let i = this.gb.length - 1; i >= 0; i--) {
      const b = this.gb[i]; b.life -= dt;
      if (b.life <= 0) { this.gb.splice(i, 1); continue; }
      if (!b.rest) {
        b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt);
        b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
        if (b.p.y < b.s.y * .5) { b.p.y = b.s.y * .5; b.v.y *= -.3; b.v.x *= .55; b.v.z *= .55; b.w.multiplyScalar(.5); if (Math.abs(b.v.y) < .4) b.rest = true; }
      }
    }
    for (const b of this.gb) {
      const sc = Math.min(1, b.life * 1.5);
      this._q.setFromEuler(b.r); this._s.copy(b.s).multiplyScalar(sc);
      m.compose(b.p, this._q, this._s); M.setMatrixAt(n, m);
      this._c.setHex(b.col); M.setColorAt(n, this._c); n++;
    }
    M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity *= Math.exp(-dt * 9); if (this.flashT <= 0) this.flash.intensity = 0; }
    this.shake *= Math.exp(-dt * 5.5);
  }
  clear() { this.dust.clear(); this.glow.clear(); this.gb.length = 0; this.gravel.count = 0; for (const s of this.scorches) { this.scene.remove(s); s.material.dispose(); } this.scorches.length = 0; this.shake = 0; }
}

// ---------- sound: synthesized, capped voices ----------
export class Sfx {
  constructor() { this.ctx = null; this.on = true; this.voices = 0; this.frameNew = 0; this.maxVoices = 12; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C(); const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = .8;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      this.master.connect(comp); comp.connect(c.destination);
      const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0); let b = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .6 + b * 3; }
      // hover hum
      this.hum = c.createOscillator(); this.hum.type = 'sawtooth'; this.hum.frequency.value = 60;
      this.humF = c.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 300;
      this.humG = c.createGain(); this.humG.gain.value = 0;
      this.hum.connect(this.humF); this.humF.connect(this.humG); this.humG.connect(this.master); this.hum.start();
    } catch (e) { console.warn('audio', e); this.ctx = null; }
  }
  tick() { this.frameNew = 0; }
  setHum(speed, on) {
    if (!this.ctx || !this.humG) return; const t = this.ctx.currentTime;
    this.humG.gain.setTargetAtTime(on && this.on ? .05 + Math.min(.06, speed * .004) : 0, t, .1);
    this.hum.frequency.setTargetAtTime(52 + speed * 3.2, t, .15); this.humF.frequency.setTargetAtTime(260 + speed * 40, t, .15);
  }
  _ok(pri = 0) { if (!this.ctx || !this.on || this.ctx.state !== 'running') return false; if (this.voices >= this.maxVoices && pri < 2) return false; if (this.frameNew >= 4 && pri < 1) return false; this.frameNew++; return true; }
  _noise(dur, type, freq, q, gain, at = 0, sweep) {
    const c = this.ctx, t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = .7 + Math.random() * .6;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
    this.voices++; s.onended = () => this.voices--;
  }
  _tone(freq, dur, gain, type = 'sine', at = 0, slide) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq; if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
    this.voices++; o.onended = () => this.voices--;
  }
  // material, size in m, strength 0..1
  impact(mat, size, k, pri = 0) {
    if (!this._ok(pri)) return;
    k = Math.min(1, k); const big = Math.min(1, size / 2);
    switch (mat) {
      case 'concrete': this._noise(.25 + big * .7, 'lowpass', 500 + 900 * (1 - big), .7, .35 * k); this._tone(70 - 25 * big, .3 + big * .3, .4 * k, 'sine', 0, 35); if (k > .5) this._noise(.9, 'bandpass', 1800, .6, .08 * k, .05); break;
      case 'brick': this._noise(.3 + big * .4, 'lowpass', 900, .8, .32 * k); this._tone(95, .22, .25 * k, 'triangle', 0, 50); this._noise(.5, 'bandpass', 2200, 1, .06 * k, .04); break;
      case 'steel': { const f = 180 + Math.random() * 120 - big * 80; for (const r of [1, 2.76, 5.4]) this._tone(f * r, .9 + big, .12 * k / r, 'sine'); this._noise(.12, 'highpass', 2500, .7, .12 * k); break; }
      case 'wood': this._noise(.2 + big * .2, 'bandpass', 700, 1.3, .38 * k); this._tone(140, .12, .18 * k, 'triangle', 0, 80); break;
      case 'glass': this._noise(.5, 'highpass', 3500, .7, .22 * k); for (let i = 0; i < 4; i++) this._tone(2200 + Math.random() * 3800, .25 + Math.random() * .5, .05 * k, 'sine', Math.random() * .15); break;
      case 'ball': this._tone(48, .35, .5 * k, 'sine', 0, 30); this._noise(.25, 'lowpass', 400, .8, .3 * k); break;
      default: this._noise(.2, 'lowpass', 800, .7, .2 * k);
    }
  }
  rumble(k = 1) { if (!this._ok(2)) return; this._noise(2.8, 'lowpass', 220, .5, .55 * k, 0, 90); this._noise(2.2, 'bandpass', 900, .5, .12 * k, .1, 300); this._tone(38, 2.2, .35 * k, 'sine', 0, 26); }
  creak() { if (!this._ok(1)) return; const f = 90 + Math.random() * 60; this._tone(f, .7, .1, 'sawtooth', 0, f * .6); this._noise(.6, 'bandpass', 400, 4, .1); }
  boom(k = 1) { if (!this._ok(2)) return; this._noise(1.6, 'lowpass', 2400, .5, .8 * k, 0, 120); this._tone(55, 1.1, .8 * k, 'sine', 0, 22); this._noise(.08, 'highpass', 1500, .5, .4 * k); }
  whoosh() { if (!this._ok(1)) return; this._noise(.45, 'bandpass', 500, 1.2, .25, 0, 2200); }
  beep(f = 1400) { if (!this._ok(1)) return; this._tone(f, .08, .12, 'square'); }
  ui(f = 880) { if (!this._ok(2)) return; this._tone(f, .07, .08, 'triangle'); this._tone(f * 1.5, .09, .05, 'triangle', .05); }
}
