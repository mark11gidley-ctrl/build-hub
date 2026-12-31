// STREETFALL street furniture: traffic signals, street lamps, trees, benches, bins, hydrants, a bus shelter, bollards.
// Each one stands as a fixed body until something hits it hard enough, then it comes loose and falls over for real.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BH, RC, RO, CURB, SIDEWALK, ROAD } from './city.js';

const V = THREE.Vector3, Q = THREE.Quaternion;
const M = {
  pole: new THREE.MeshStandardMaterial({ color: 0x4a4e52, metalness: .6, roughness: .5 }),
  head: new THREE.MeshStandardMaterial({ color: 0x1f2122, roughness: .6 }),
  yellowBox: new THREE.MeshStandardMaterial({ color: 0xb59a2a, roughness: .55 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: .85 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x2b2f2c, metalness: .5, roughness: .6 }),
  bin: new THREE.MeshStandardMaterial({ color: 0x2e4a34, roughness: .7, metalness: .2 }),
  hyd: new THREE.MeshStandardMaterial({ color: 0xb32a20, roughness: .5, metalness: .2 }),
  bark: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: .95 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f6b2e, roughness: .9 }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x5f7a34, roughness: .9 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 1 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x9e9b94, roughness: .9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fb4bc, roughness: .05, metalness: .2, transparent: true, opacity: .32 }),
  lampOn: new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: .25 }),
  stripe: new THREE.MeshStandardMaterial({ color: 0xd9d4c4, roughness: .6 }),
};
const LIGHT = {
  r: [new THREE.MeshStandardMaterial({ color: 0x3a0a08, roughness: .3 }), new THREE.MeshStandardMaterial({ color: 0xff2a14, emissive: 0xff2010, emissiveIntensity: 2.4 })],
  y: [new THREE.MeshStandardMaterial({ color: 0x3a2a06, roughness: .3 }), new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffa010, emissiveIntensity: 2.2 })],
  g: [new THREE.MeshStandardMaterial({ color: 0x06301a, roughness: .3 }), new THREE.MeshStandardMaterial({ color: 0x30ff9a, emissive: 0x20f080, emissiveIntensity: 2.2 })],
  walk: [new THREE.MeshStandardMaterial({ color: 0x202020 }), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 1.6 })],
  stop: [new THREE.MeshStandardMaterial({ color: 0x202020 }), new THREE.MeshStandardMaterial({ color: 0xff5a20, emissive: 0xff4a10, emissiveIntensity: 1.6 })],
};
const cyl = (r, h, s = 10) => new THREE.CylinderGeometry(r, r, h, s);

export class Props {
  constructor({ scene, phys, fx, sfx, city, Q }) {
    this.scene = scene; this.phys = phys; this.fx = fx; this.sfx = sfx; this.city = city; this.Q = Q;
    this.list = []; this.signals = []; this.loose = []; this.sprays = [];
    city.props = this;
    this._signals(); this._lamps(); this._trees(); this._furniture();
  }
  // a prop: visual group + one fixed box (half sizes hx,hy,hz, centre offset cy) until knocked loose
  _add(g, x, y, z, yaw, box, { mass = 60, hp = 4000, kind = 'prop', onLoose } = {}) {
    g.position.set(x, y, z); g.rotation.y = yaw; this.scene.add(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = !!this.Q.shadows; o.receiveShadow = true; } });
    const q = new Q().setFromAxisAngle(new V(0, 1, 0), yaw);
    const c = new V(0, box[3], 0).applyQuaternion(q).add(g.position);
    const shape = this.phys.box(box[0], box[1], box[2], 600);
    const b = this.phys.body(shape, [c.x, c.y, c.z], [q.x, q.y, q.z, q.w], { motion: 'static', friction: .6 });
    const p = { g, b, box, mass, hp, kind, onLoose, loose: false, off: new V(0, -box[3], 0), shape };
    this.phys.owner.set(this.phys.key(b), { k: 'prop', p });
    this.list.push(p); return p;
  }
  // hit hard enough: the fixed body is replaced by a moving one with the prop's real mass
  knock(p, imp, at) {
    if (p.loose) { if (p.body && imp) this.phys.impulse(p.body, imp, at); return; }
    p.loose = true;
    const pos = p.b.GetPosition(), rot = p.b.GetRotation();
    const P = [pos.GetX(), pos.GetY() + .02, pos.GetZ()], R = [rot.GetX(), rot.GetY(), rot.GetZ(), rot.GetW()];
    this.phys.remove(p.b); p.b = null;
    p.body = this.phys.body(p.shape, P, R, { motion: 'dynamic', mass: p.mass, friction: .6, angDamp: .2 });
    this.phys.owner.set(this.phys.key(p.body), { k: 'junk', prop: p });
    if (imp) this.phys.impulse(p.body, imp, at);
    this.loose.push(p);
    if (p.onLoose) p.onLoose(p);
    if (this.sfx) this.sfx.impact('steel', 1.4, .9, 1);
  }
  hit(p, mag, imp, at) { if (!p.loose && mag > p.hp) this.knock(p, imp, at); else if (p.loose) this.knock(p, imp, at); }
  update(dt) {
    for (const p of this.loose) {
      if (!p.body) continue;
      const a = p.body.GetPosition(), r = p.body.GetRotation();
      const q = new Q(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
      p.g.quaternion.copy(q); p.g.position.set(a.GetX(), a.GetY(), a.GetZ()).add(p.off.clone().applyQuaternion(q));
      if (!p.body.IsActive() && !p.slept) { p.slept = true; }
    }
    // water from broken hydrants
    for (let i = this.sprays.length - 1; i >= 0; i--) {
      const s = this.sprays[i]; s.t -= dt; if (s.t <= 0) { this.sprays.splice(i, 1); continue; }
      s.k += dt; while (s.k > .05) { s.k -= .05; this.fx.puff(s.p.clone().add(new V((Math.random() - .5) * .3, Math.random() * 3.5 * Math.min(1, s.t / 6), (Math.random() - .5) * .3)), .35, 0xdfe8ee, 1, .5); }
    }
  }
  // ---------- traffic signals: one mast at each corner of each intersection ----------
  _signals() {
    for (const [k, it] of this.city.inter.entries()) {
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
        // corner of the intersection, just behind the curb
        const x = it.x + cx * (ROAD / 2 + .6), z = it.z + cz * (ROAD / 2 + .6);
        if (Math.abs(x) > 70 || Math.abs(z) > 70) continue;
        const g = new THREE.Group();
        const pole = new THREE.Mesh(cyl(.09, 4.6), M.pole); pole.position.y = 2.3; g.add(pole);
        const heads = [];
        // one head faces each road at this corner (for drivers coming toward it on the far side)
        for (const [axis, dx, dz] of [['x', -cx, 0], ['z', 0, -cz]]) {
          const h = new THREE.Group();
          const box = new THREE.Mesh(new THREE.BoxGeometry(.34, .95, .26), M.head); h.add(box);
          const lamps = {};
          for (const [i, c] of [[0, 'r'], [1, 'y'], [2, 'g']]) { const l = new THREE.Mesh(new THREE.CircleGeometry(.1, 14), LIGHT[c][0]); l.position.set(0, .3 - i * .3, .135); h.add(l); lamps[c] = l; }
          h.position.set(dx * .25, 3.9, dz * .25);
          // faces traffic driving toward this corner along this axis (they see it across the junction)
          h.rotation.y = axis === 'x' ? -cx * Math.PI / 2 : (cz > 0 ? Math.PI : 0);
          g.add(h); heads.push({ axis, lamps });
        }
        // pedestrian heads facing the two crossings
        const peds = [];
        for (const [roadAxis, ry] of [['x', cz > 0 ? Math.PI : 0], ['z', cx > 0 ? -Math.PI / 2 : Math.PI / 2]]) {
          const h = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .18), M.head); h.add(b);
          const w = new THREE.Mesh(new THREE.PlaneGeometry(.22, .1), LIGHT.walk[0]); w.position.set(0, .06, .095); h.add(w);
          const s = new THREE.Mesh(new THREE.PlaneGeometry(.22, .1), LIGHT.stop[1]); s.position.set(0, -.06, .095); h.add(s);
          h.position.y = 2.6; h.rotation.y = ry; g.add(h); peds.push({ roadAxis, w, s });
        }
        const btn = new THREE.Mesh(new THREE.BoxGeometry(.12, .16, .1), M.yellowBox); btn.position.set(0, 1.1, .1); g.add(btn);
        const p = this._add(g, x, CURB, z, 0, [.12, 2.3, .12, 2.3], { mass: 180, hp: 9000 });
        this.signals.push({ k, heads, peds, p });
      }
    }
  }
  updateSignals(city) {
    for (const s of this.signals) {
      const dead = s.p.loose;
      for (const h of s.heads) { const ph = dead ? '' : city.light(s.k, h.axis); for (const c of ['r', 'y', 'g']) h.lamps[c].material = LIGHT[c][ph === c ? 1 : 0]; }
      for (const pd of s.peds) { const w = dead ? 'off' : city.walk(s.k, pd.roadAxis), blink = w === 'flash' && (city.lightT * 2 % 1) < .5; pd.w.material = LIGHT.walk[w === 'walk' ? 1 : 0]; pd.s.material = LIGHT.stop[(w === 'stop' || blink) ? 1 : 0]; }
    }
  }
  // ---------- street lamps along both sidewalks ----------
  _lamps() {
    const pts = [];
    const I = BH - .6, O = RO + .6;
    for (let t = -24; t <= 24; t += 16) for (const s of [-1, 1]) { pts.push([t, s * I, s > 0 ? 0 : Math.PI]); pts.push([s * I, t, s > 0 ? Math.PI / 2 : -Math.PI / 2]); pts.push([t, s * O, s > 0 ? Math.PI : 0]); pts.push([s * O, t, s > 0 ? -Math.PI / 2 : Math.PI / 2]); }
    for (const [x, z, yaw] of pts) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 7.5, 10), M.pole); pole.position.y = 3.75; g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1.6), M.pole); arm.position.set(0, 7.4, .75); g.add(arm);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(.32, .12, .6), M.pole); hd.position.set(0, 7.36, 1.5); g.add(hd);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(.26, .5).rotateX(Math.PI / 2), M.lampOn); lens.position.set(0, 7.29, 1.5); g.add(lens);
      this._add(g, x, CURB, z, yaw, [.1, 3.75, .1, 3.75], { mass: 140, hp: 7000 });
    }
  }
  // ---------- trees in the plaza and along the outer sidewalks ----------
  _trees() {
    const R = this.city.R, pz = this.city.plaza, spots = [];
    for (let x = pz.x0 + 3; x < pz.x1 - 3; x += 7) for (let z = pz.z0 + 3; z < pz.z1 - 3; z += 7) if (!this.city.blocked(x, z, 2)) spots.push([x, z]);
    for (const [x, z] of spots) {
      const g = new THREE.Group(), h = 3.4 + R() * 1.6;
      const pit = new THREE.Mesh(new THREE.BoxGeometry(1.4, .06, 1.4), M.soil); pit.position.y = .03; g.add(pit);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, h, 8), M.bark); tr.position.y = h / 2; g.add(tr);
      const cn = 3 + (R() * 3 | 0);
      for (let i = 0; i < cn; i++) { const r = 1.1 + R() * .9; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), R() < .5 ? M.leaf : M.leaf2); s.position.set((R() - .5) * 1.6, h + (R() - .3) * 1.2, (R() - .5) * 1.6); s.scale.y = .8; g.add(s); }
      this._add(g, x, CURB, z, R() * 6, [.18, h / 2, .18, h / 2], { mass: 420, hp: 16000 });
    }
  }
  // ---------- benches, bins, hydrants, bollards, a bus shelter ----------
  _furniture() {
    const R = this.city.R, I = BH - SIDEWALK + 1.2;
    const bench = () => {
      const g = new THREE.Group();
      for (const z of [-.18, 0, .18]) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, .05, .14), M.wood); s.position.set(0, .45, z); g.add(s); }
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, .3, .05), M.wood); back.position.set(0, .72, -.27); back.rotation.x = -.15; g.add(back);
      for (const x of [-.78, .78]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .45, .55), M.iron); l.position.set(x, .225, -.02); g.add(l); }
      return g;
    };
    const bin = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.28, .25, .95, 14), M.bin); b.position.y = .475; g.add(b); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .06, 14), M.iron); lid.position.y = .97; g.add(lid); return g; };
    const hydrant = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, .62, 12), M.hyd); b.position.y = .31; g.add(b); const t = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 8, 0, 6.3, 0, 1.6), M.hyd); t.position.y = .62; g.add(t); for (const s of [-1, 1]) { const n = new THREE.Mesh(cyl(.05, .1, 8), M.hyd); n.rotation.z = Math.PI / 2; n.position.set(s * .16, .45, 0); g.add(n); } return g; };
    const bollard = () => { const g = new THREE.Group(); const b = new THREE.Mesh(cyl(.1, .9, 10), M.iron); b.position.y = .45; g.add(b); const s = new THREE.Mesh(cyl(.105, .06, 10), M.stripe); s.position.y = .78; g.add(s); return g; };
    // around the inner sidewalk, facing the street
    for (const s of [-1, 1]) for (const t of [-18, -6, 6, 18]) {
      const xb = t, zb = s * (BH - 1.2);
      if (R() < .6) this._add(bench(), xb + 2, CURB, zb - s * 2.6, s > 0 ? Math.PI : 0, [.9, .4, .3, .4], { mass: 45, hp: 2500 });
      if (R() < .7) this._add(bin(), xb - 2.2, CURB, zb, 0, [.28, .48, .28, .48], { mass: 22, hp: 900 });
      this._add(bin(), s * (BH - 1.2), CURB, t + 3, 0, [.28, .48, .28, .48], { mass: 22, hp: 900 });
    }
    for (const [x, z] of [[-BH + .9, -12], [BH - .9, 10], [8, -BH + .9], [-14, BH - .9]]) {
      this._add(hydrant(), x, CURB, z, 0, [.14, .34, .14, .34], { mass: 110, hp: 6000, onLoose: p => { const a = p.g.position.clone(); this.sprays.push({ p: a.setY(CURB + .4), t: 25, k: 0 }); if (this.onHydrant) this.onHydrant(a); } });
    }
    // bollards in front of the plaza where it meets the north street corner
    for (let i = 0; i < 6; i++) this._add(bollard(), -26 + i * 1.6, CURB, -BH + .7, 0, [.1, .45, .1, .45], { mass: 60, hp: 5000 });
    // bus shelter on the outer sidewalk south of the block
    {
      const g = new THREE.Group(), w = 4.2, d = 1.5, h = 2.5;
      for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.07, h, .07), M.pole); p.position.set(x, h / 2, z); g.add(p); }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .3, .08, d + .3), M.pole); roof.position.y = h; g.add(roof);
      const back = new THREE.Mesh(new THREE.BoxGeometry(w, h - .3, .02), M.glass); back.position.set(0, h / 2 + .1, -d / 2); g.add(back);
      for (const x of [-w / 2, w / 2]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(.02, h - .3, d), M.glass); sd.position.set(x, h / 2 + .1, 0); g.add(sd); }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(w - .4, .05, .35), M.wood); seat.position.set(0, .46, -d / 2 + .25); g.add(seat);
      this.shelter = this._add(g, 6, CURB, RO + 2.6, Math.PI, [w / 2, h / 2, d / 2, h / 2], { mass: 380, hp: 9000, onLoose: p => { this.fx.shards(p.g.position.clone().setY(1.4), new V(2, 1, .8), 0xb8ccd4, 40); if (this.sfx) this.sfx.impact('glass', 3, 1, 1); for (const o of [...p.g.children]) if (o.material === M.glass) o.visible = false; } });
    }
  }
}
