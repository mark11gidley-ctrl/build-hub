// MEATSPACE 2: play as one of the people. Third-person camera, joystick or WASD, fists, blade, pistol and every power.
import * as THREE from 'three';
const V = THREE.Vector3;

const CSS = `
#hud{position:fixed;inset:0;pointer-events:none;z-index:6;display:none}
#hud.on{display:block}
#hud .x{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;pointer-events:none}
#hud .x:before,#hud .x:after{content:"";position:absolute;background:rgba(255,255,255,.85);box-shadow:0 0 2px #000}
#hud .x:before{left:8px;top:0;width:2px;height:18px}#hud .x:after{top:8px;left:0;height:2px;width:18px}
#hud .x.hot:before,#hud .x.hot:after{background:#ff3a44}
#hud .bars{position:absolute;left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));width:min(220px,40vw)}
#hud .bar{height:9px;border-radius:5px;background:rgba(0,0,0,.55);overflow:hidden;margin-bottom:4px;border:1px solid rgba(255,255,255,.12)}
#hud .bar i{display:block;height:100%;background:linear-gradient(90deg,#b3202b,#ff4450);transition:width .15s}
#hud .bar.bl i{background:linear-gradient(90deg,#5a0a10,#9a1820)}
#hud .who{font:700 11px system-ui;letter-spacing:.06em;text-shadow:0 1px 2px #000;margin-bottom:4px}
#hud .pad{position:absolute;pointer-events:auto}
#hud button{pointer-events:auto;border-radius:50%;width:58px;height:58px;padding:0;font:800 11px system-ui;background:rgba(30,30,36,.62);border:1px solid rgba(255,255,255,.18);color:#fff;backdrop-filter:blur(4px)}
#hud button:active,#hud button.dn{background:rgba(179,32,43,.85)}
#hud .btns{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));width:190px;height:190px}
#hud .btns button{position:absolute}
#hud .b-atk{right:0;bottom:0;width:80px!important;height:80px!important;font-size:13px!important;background:rgba(160,24,34,.7)!important}
#hud .b-pwr{right:88px;bottom:6px;background:rgba(90,30,130,.7)!important}
#hud .b-jmp{right:6px;bottom:88px}
#hud .b-rol{right:84px;bottom:78px;width:50px!important;height:50px!important}
#hud .b-wpn{right:134px;bottom:118px;width:46px!important;height:46px!important;font-size:10px!important}
#hud .b-run{right:150px;bottom:62px;width:46px!important;height:46px!important;font-size:10px!important}
#hud .top{position:absolute;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));display:flex;gap:6px}
#hud .top button{border-radius:8px;width:auto;height:auto;padding:8px 10px;font-size:12px}
#hud .pname{color:#d9a6ff}
#hud .stick{position:absolute;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;border:2px solid rgba(255,255,255,.22);background:rgba(0,0,0,.18);display:none}
#hud .stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.35)}
#hud .help{position:absolute;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);font:600 11px system-ui;opacity:.7;text-shadow:0 1px 2px #000;white-space:nowrap}
#hud .dead{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);text-align:center;display:none;pointer-events:auto}
#hud .dead b{display:block;font:900 34px system-ui;color:#e0303a;letter-spacing:.08em;text-shadow:0 2px 8px #000;margin-bottom:10px}
#hud .dead button{border-radius:8px;width:auto;height:auto;padding:10px 16px;font-size:13px;margin:0 4px}
#hud .hurt{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 140px rgba(170,0,0,1);opacity:0;transition:opacity .2s}
body.playing #tools,body.playing #acts,body.playing #brand{display:none}
body.playing.menu #acts{display:flex}
body.playing #top{top:calc(max(8px,env(safe-area-inset-top)) + 46px)}
#hud .top{z-index:7}
@media (pointer:fine){#hud .btns,#hud .stick{display:none!important}}
@media (pointer:coarse),(max-width:760px){#hud .help{display:none}}
`;

export function makePlay(E) {
  const { scene, camera, controls, renderer, PIDX, PARTS, fx, Sfx } = E;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const hud = document.createElement('div'); hud.id = 'hud';
  hud.innerHTML = `<div class="hurt"></div><div class="x"></div>
  <div class="bars"><div class="who">YOU</div><div class="bar"><i class="hp"></i></div><div class="bar bl"><i class="bl"></i></div></div>
  <div class="top"><button class="b-pick"><span class="pname">Power</span></button><button class="b-menu">Spawn</button><button class="b-exit">Exit</button></div>
  <div class="stick"><i></i></div>
  <div class="btns"><button class="b-atk">HIT</button><button class="b-pwr">POWER</button><button class="b-jmp">JUMP</button><button class="b-rol">ROLL</button><button class="b-wpn">FISTS</button><button class="b-run">RUN</button></div>
  <div class="help">WASD move · Shift run · Space jump · Q roll · click hit · right click / E power · R weapon · 1-9 powers · X exit</div>
  <div class="dead"><b>YOU DIED</b><button class="b-again">Again</button><button class="b-out">Exit</button></div>`;
  document.body.appendChild(hud);
  const $ = s => hud.querySelector(s);
  const eye = new THREE.Object3D(); // where powers come from while you play: your chest, facing where you aim
  const S = { on: false, d: null, yaw: 0, pitch: -.12, dist: 3.1, keys: {}, joy: new V(), run: false, weapon: 'fists', atkT: 0, combo: 0, comboT: 0, powT: 0, rollT: 0, lock: false, look: null, stick: null, held: null, focus: new V(), aimHit: null, aimPt: new V(), hurtT: 0, lastHp: 100 };
  const WEAPONS = ['fists', 'blade', 'pistol'];

  // ---------- weapons in hand ----------
  const STEEL = new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: .9, roughness: .25 });
  const GRIP = new THREE.MeshStandardMaterial({ color: 0x1b1310, roughness: .8 });
  function blade() {
    const g = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .13), GRIP); h.position.z = -.01; g.add(h);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.008, .055, .5), STEEL); b.position.set(0, .012, .31); g.add(b);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(.02, .07, .015), GRIP); guard.position.z = .06; g.add(guard);
    g.traverse(m => m.castShadow = true); return g;
  }
  function equip(w) {
    const d = S.d; if (!d) return; S.weapon = w; $('.b-wpn').textContent = w.toUpperCase();
    if (d._blade) { d._blade.removeFromParent(); d._blade = null; }
    if (d.gun && !d.gunDropped) { d.gun.mesh.visible = w === 'pistol'; }
    if (w === 'pistol' && !d.gun) E.giveGun(d, true);
    if (w === 'blade') { d._blade = E.mountInHand(d, blade(), new V(0, 0, 0)); }
    if (d.state === 'alive') d.play(w === 'pistol' ? 'Pistol_Idle_Loop' : w === 'blade' ? 'Sword_Idle' : 'Idle_Loop', .2);
    E.toast(w === 'fists' ? 'Fists: jab, cross, then a kick' : w === 'blade' ? 'Blade: swings take limbs off' : 'Pistol: hold to aim, tap to fire');
  }

  // ---------- start / stop ----------
  function start() {
    if (S.on) return;
    let d = null, best = 1e9; const c = controls.target;
    for (const o of E.dummies()) if (o.state === 'alive' && !o.shadow) { const r = o.bodyPos(0).distanceTo(c); if (r < best) { best = r; d = o; } }
    if (!d) d = E.spawn(Math.random() < .5 ? 'm' : 'f', new V(0, 0, 0));
    take(d);
    S.on = true; hud.classList.add('on'); document.body.classList.add('playing'); controls.enabled = false;
    S.yaw = d.yaw; S.pitch = -.12; S.focus.copy(d.bodyPos(0));
    E.toast('You are in. Hit anyone. Brawl makes them hit back.');
  }
  function take(d) {
    S.d = d; d.player = true; d.foe = null; d._fighting = false; d.flee = 0; d.mode = 'player'; d.move = new V(); d.shadow = false;
    S.lastHp = d.health; equip(S.weapon);
  }
  function stop() {
    if (!S.on) return; S.on = false; hud.classList.remove('on'); document.body.classList.remove('playing');
    const d = S.d; if (d) { d.player = false; d.move = null; if (d._blade) { d._blade.removeFromParent(); d._blade = null; } if (d.state === 'alive') d.setMode('idle', true); else d.mode = 'idle'; }
    S.d = null; controls.enabled = true; if (document.pointerLockElement) document.exitPointerLock();
    controls.target.copy(S.focus).setY(1); camera.position.copy(S.focus).add(new V(-Math.sin(S.yaw) * 4, 2, -Math.cos(S.yaw) * 4)); controls.update();
    $('.dead').style.display = 'none';
  }
  function again() {
    const old = S.d; $('.dead').style.display = 'none';
    const at = old ? old.bodyPos(0).setY(0).add(new V(1.5, 0, 1.5)) : new V();
    if (old) { old.player = false; old.mode = 'idle'; if (old._blade) { old._blade.removeFromParent(); old._blade = null; } }
    take(E.spawn(Math.random() < .5 ? 'm' : 'f', at));
  }

  // ---------- aim ----------
  const rc = new THREE.Raycaster(), center = new THREE.Vector2(0, 0);
  function aim() {
    rc.setFromCamera(center, camera);
    const mine = new Set(S.d ? S.d.proxies : []);
    const hs = rc.intersectObjects(E.dummies().flatMap(o => o.proxies), false).filter(h => !mine.has(h.object));
    S.aimHit = hs[0] || null;
    if (S.aimHit) S.aimPt.copy(S.aimHit.point);
    else { const g = new V(); if (rc.ray.direction.y < -.02 && rc.ray.intersectPlane(new THREE.Plane(new V(0, 1, 0), 0), g) && g.distanceTo(rc.ray.origin) < 40) S.aimPt.copy(g); else S.aimPt.copy(rc.ray.origin).addScaledVector(rc.ray.direction, 30); }
    $('.x').classList.toggle('hot', !!S.aimHit && S.aimHit.point.distanceTo(rc.ray.origin) < 25);
  }
  function eyeRay() {
    const d = S.d; const o = d.bodyPos(PIDX.chest).add(new V(0, .25, 0)).addScaledVector(new V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), .35);
    eye.position.copy(o); eye.quaternion.copy(camera.quaternion);
    return new THREE.Ray(o, S.aimPt.clone().sub(o).normalize());
  }
  function faceAim() { const d = S.d; const t = S.aimPt.clone().sub(d.bodyPos(0)); if (t.x * t.x + t.z * t.z > .04) d.yaw = Math.atan2(t.x, t.z); else d.yaw = S.yaw; }

  // ---------- melee ----------
  function inFront(d, reach, cone = .25) {
    const c = d.bodyPos(PIDX.chest), fw = new V(Math.sin(d.yaw), 0, Math.cos(d.yaw)); let best = null, bd = 1e9;
    for (const o of E.dummies()) {
      if (o === d) continue;
      for (const part of [PIDX.head, PIDX.chest, PIDX.belly, PIDX.pelvis, PIDX.uarm_l, PIDX.uarm_r, PIDX.thigh_l, PIDX.thigh_r, PIDX.farm_l, PIDX.farm_r, PIDX.shin_l, PIDX.shin_r]) {
        if (o.piece[part]) continue; const p = o.bodyPos(part); const v = p.clone().sub(c); const h = Math.hypot(v.x, v.z), dist = v.length();
        if (dist > reach || (h > .15 && (v.x * fw.x + v.z * fw.z) / h < cone)) continue;
        const score = dist - (S.aimHit && S.aimHit.object.userData.dummy === o && S.aimHit.object.userData.part === part ? .4 : 0);
        if (score < bd) { bd = score; best = { o, part, p }; }
      }
    }
    return best;
  }
  function land(t, k, dmg, kind) {
    S.landN = (S.landN || 0) + 1;
    const d = S.d, o = t.o, dir = t.p.clone().sub(d.bodyPos(PIDX.chest)).setY(0).normalize(); dir.y = kind === 'kick' ? .3 : .12;
    o.hit(t.part, dir.clone().multiplyScalar(k), t.p, dmg);
    o.paint.splat(t.part, t.p, 'bruise', kind === 'kick' ? 2 : 1.5);
    if (kind !== 'kick' && (o.bleeders.length || t.part === PIDX.head)) { const hi = Math.random() < .5 ? PIDX.hand_l : PIDX.hand_r; d.paint.splat(hi, d.bodyPos(hi), 'blood', .8); }
    if (t.part === PIDX.head) {
      o.wound(PIDX.head, t.p, 'blood', .8, Math.random() < .5 ? .8 : .3); fx.blood.spray(t.p, dir.clone().setY(.25), 14, 2.2, .5);
      if (o.state !== 'dead' && Math.random() < (kind === 'kick' ? .5 : .18)) o.knockDown(2.2);
    }
    if (kind === 'kick' && o.state === 'alive' && Math.random() < .6) o.knockDown(1.8);
    Sfx.punch(); if (kind === 'kick') Sfx.thud(110); E.flash(t.p, .08); E.hitStop(kind === 'kick' ? .09 : .055); E.shake(kind === 'kick' ? .12 : .07);
    if (!o.player && o.state === 'alive' && !o.shadow) o.foe = d;
  }
  function cut(t) {
    const d = S.d, o = t.o, sw = new V(Math.cos(d.yaw), -.3, -Math.sin(d.yaw)).normalize();
    // which joint the edge passes closest to
    const kids = PARTS.map((p, j) => j).filter(j => j > 0 && !o.piece[j] && (j === t.part || PARTS[j].p === t.part));
    let j = null, jd = 1e9; for (const k of kids) { const r = o.bodyPos(k).distanceTo(t.p); if (r < jd) { jd = r; j = k; } }
    const big = o.state !== 'alive' || Math.random() < .55;
    if (j && jd < .42 && big && (j !== PIDX.head || !o.headGone) && E.sever(o, j)) { E.hitStop(.11, 'contrast(1.3) saturate(1.4)'); E.shake(.15); fx.blood.spray(t.p, sw, 50, 3.2, .5, 1.1); }
    else { o.wound(t.part, t.p, 'gash', 1.6, 4.5); fx.blood.spray(t.p, sw, 34, 2.6, .45); o.hit(t.part, sw.clone().multiplyScalar(26), t.p, 30); Sfx.slice(); E.hitStop(.06); E.shake(.07); }
    if (!o.player && o.state === 'alive' && !o.shadow) o.foe = d;
  }
  function attack() {
    const d = S.d; if (!d || d.state !== 'alive' || S.atkT > 0) return;
    if (E.powers.overclock > 0 && S.aimHit) { E.powers.slash(S.aimHit, eyeRay()); S.atkT = .12; return; }
    faceAim();
    if (S.weapon === 'pistol') {
      if (!d.gun) E.giveGun(d, true); const g = d.gun; if (g.ammo <= 0) { d.play('Pistol_Reload', .1, false, 1.3); g.ammo = 12; S.atkT = 1.1; Sfx.tick(); return; }
      g.ammo--; S.atkT = .2; d.play('Pistol_Shoot', .04, false, 1.6); d.later(.25, () => { if (d.state === 'alive' && d.curName === 'Pistol_Shoot') d.play('Pistol_Aim_Neutral', .12, true, 1); });
      const muz = g.mesh.localToWorld(new V(0, .01, .15)); const r = eyeRay(); const dir = S.aimPt.clone().sub(muz).normalize();
      Sfx.shot(); E.flash(muz, .05); E.shake(.05);
      const ray = new THREE.Raycaster(muz, dir, .05, 40); const mine = new Set(d.proxies);
      const h = ray.intersectObjects(E.dummies().flatMap(o => o.proxies), false).find(x => !mine.has(x.object));
      E.tracer(muz, h ? h.point : muz.clone().addScaledVector(dir, 30)); if (h) { E.bulletHit(h, dir, d); E.hitStop(.04); }
      return;
    }
    if (S.weapon !== 'pistol') {
      const t = inFront(d, 2.8, .2);
      if (t) { const v = t.p.clone().sub(d.bodyPos(PIDX.chest)); v.y = 0; d.yaw = Math.atan2(v.x, v.z); S.lockO = t.o; S.lockT = .5; const h = v.length(); if (h > .75) { S.lungeT = Math.min(.22, (h - .6) / 4); S.lungeDir = v.normalize(); } }
    }
    if (S.weapon === 'blade') {
      S.atkT = .55; d.play('Sword_Attack', .06, false, 1.55); Sfx.whoosh(1.1);
      d.later(.2, () => { if (d.state !== 'alive') return; const t = inFront(d, 1.5, .05); if (t) cut(t); });
      d.later(.6, () => { if (d.state === 'alive' && d.curName === 'Sword_Attack') d.play('Sword_Idle', .2, true); });
      return;
    }
    // fists: jab, cross, kick
    S.combo = S.comboT > 0 ? (S.combo + 1) % 3 : 0; S.comboT = .9;
    if (S.combo === 2) {
      S.atkT = .55; d.kick(); Sfx.whoosh(.8);
      d.later(.17, () => { if (d.state !== 'alive') return; const t = inFront(d, 1.45, .1); if (t) land(t, 95, 22, 'kick'); });
      return;
    }
    const c = S.combo === 0 ? 'Punch_Jab' : 'Punch_Cross'; S.atkT = S.combo === 0 ? .28 : .36; d.play(c, .05, false, 1.5); Sfx.whoosh(.5);
    d.later(.14, () => { if (d.state !== 'alive') return; const t = inFront(d, 1.2, .2); if (t) land(t, S.combo === 1 ? 52 : 38, S.combo === 1 ? 14 : 10, 'punch'); });
    d.later(.45, () => { if (d.state === 'alive' && /Punch_(Jab|Cross)/.test(d.curName)) d.curName = ''; });
  }
  function power(phase) {
    const d = S.d; if (!d) return; const id = E.getPower(); const P = E.POWERS.find(x => x.id === id); if (!P) return;
    if (d.state !== 'alive' && P.mode !== 'now') return;
    aim(); const r = eyeRay(); const g = S.aimPt.clone(); if (g.y > .05) { const gg = new V(); if (r.intersectPlane(new THREE.Plane(new V(0, 1, 0), 0), gg) && gg.distanceTo(r.origin) < 30) g.copy(gg); else g.setY(0); }
    if (P.mode === 'drag') {
      if (phase === 'down') { faceAim(); S.held = id; E.powers.dragStart(id, S.aimHit, r); d.play('Spell_Simple_Idle_Loop', .15, true, 1); }
      else if (phase === 'up' && S.held) { E.powers.dragEnd(S.held); S.held = null; d.curName = ''; }
      return;
    }
    if (phase !== 'down' || S.powT > 0) return;
    if (P.mode === 'target' && !S.aimHit) { E.toast('Aim the cross at someone for ' + P.name); return; }
    faceAim(); S.powT = .5; d.play('Spell_Simple_Shoot', .06, false, 1.4); d.later(.55, () => { if (d.state === 'alive' && d.curName === 'Spell_Simple_Shoot') d.curName = ''; });
    E.powers.use(id, S.aimHit, r, g);
  }
  function roll() {
    const d = S.d; if (!d || d.state !== 'alive' || S.rollT > 0 || d.jumpV !== undefined) return;
    const mv = S.moveDir.lengthSq() > .01 ? S.moveDir.clone() : new V(Math.sin(d.yaw), 0, Math.cos(d.yaw));
    d.yaw = Math.atan2(mv.x, mv.z); S.rollDir = mv.normalize(); S.rollT = .7; d.graceT = 1.4; d.play('Roll', .06, false, 1.25); Sfx.whoosh(.7);
  }
  function jump() { const d = S.d; if (d && d.jump(S.run ? 5.6 : 5)) Sfx.whoosh(.4); }

  // ---------- input ----------
  const K = S.keys;
  addEventListener('keydown', e => {
    if (!S.on) { return; }
    const k = e.key.toLowerCase(); K[k] = true;
    if (k === ' ') { jump(); e.preventDefault(); }
    else if (k === 'shift') S.run = true;
    else if (k === 'q') roll();
    else if (k === 'f') attack();
    else if (k === 'e') power('down');
    else if (k === 'r') equip(WEAPONS[(WEAPONS.indexOf(S.weapon) + 1) % 3]);
    else if (k === 'x') stop();
    else if (/^[1-9]$/.test(k)) { const P = E.POWERS[+k - 1 + (K.alt ? 9 : 0)]; if (P) E.setPower(P.id); }
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); K[k] = false; if (k === 'shift') S.run = false; if (k === 'e') power('up'); });
  const cv = renderer.domElement;
  cv.addEventListener('contextmenu', e => { if (S.on) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (!S.on) return; e.stopImmediatePropagation();
    if (e.pointerType === 'mouse') {
      if (!document.pointerLockElement && cv.requestPointerLock) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
      if (e.button === 2) power('down'); else if (e.button === 0) { S.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; }
      return;
    }
    // touch: left half is the stick, right half looks around
    if (e.clientX < innerWidth * .42 && !S.stick) {
      S.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('.stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('.stick i').style.transform = '';
    } else if (!S.look) S.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
  }, true);
  addEventListener('pointermove', e => {
    if (!S.on) return;
    if (document.pointerLockElement === cv && e.pointerType === 'mouse') { S.yaw -= e.movementX * .0042; S.pitch = Math.max(-1.2, Math.min(.65, S.pitch - e.movementY * .0035)); return; }
    if (S.stick && e.pointerId === S.stick.id) {
      const dx = e.clientX - S.stick.x, dy = e.clientY - S.stick.y, l = Math.hypot(dx, dy), m = Math.min(1, l / 50);
      S.joy.set(l > 0 ? dx / l * m : 0, 0, l > 0 ? dy / l * m : 0); const c = Math.min(l, 50); $('.stick i').style.transform = `translate(${l ? dx / l * c : 0}px,${l ? dy / l * c : 0}px)`;
      S.run = m > .92 || S.runLock; return;
    }
    if (S.look && e.pointerId === S.look.id) {
      const sens = e.pointerType === 'mouse' ? .006 : .0085;
      S.yaw -= (e.clientX - S.look.x) * sens; S.pitch = Math.max(-1.2, Math.min(.65, S.pitch - (e.clientY - S.look.y) * sens * .8)); S.look.x = e.clientX; S.look.y = e.clientY;
    }
  }, true);
  addEventListener('pointerup', e => {
    if (!S.on) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 2) power('up');
      if (e.target !== cv && document.pointerLockElement !== cv) { S.look = null; return; }
      if (e.button === 0) { const L = S.look; S.look = null; if (document.pointerLockElement === cv || (L && Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 8)) attack(); }
      e.stopImmediatePropagation(); return;
    }
    if (S.stick && e.pointerId === S.stick.id) { S.stick = null; S.joy.set(0, 0, 0); $('.stick').style.display = 'none'; S.run = !!S.runLock; }
    if (S.look && e.pointerId === S.look.id) { const L = S.look; S.look = null; if (Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 10 && performance.now() - L.t < 250) attack(); }
    if (e.target === cv) e.stopImmediatePropagation();
  }, true);
  const hold = (sel, down, up) => { const b = $(sel); b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); b.classList.add('dn'); E.unlock(); down(); }); const u = e => { b.classList.remove('dn'); if (up) up(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u); };
  let atkHeld = false;
  hold('.b-atk', () => { atkHeld = true; attack(); }, () => { atkHeld = false; });
  hold('.b-pwr', () => power('down'), () => power('up'));
  hold('.b-jmp', jump); hold('.b-rol', roll);
  hold('.b-wpn', () => equip(WEAPONS[(WEAPONS.indexOf(S.weapon) + 1) % 3]));
  hold('.b-run', () => { S.runLock = !S.runLock; S.run = S.runLock; $('.b-run').style.background = S.runLock ? 'rgba(179,32,43,.85)' : ''; });
  $('.b-pick').onclick = e => { e.stopPropagation(); E.openPowers(); };
  $('.b-menu').onclick = e => { e.stopPropagation(); E.openMenu(); };
  $('.b-exit').onclick = e => { e.stopPropagation(); stop(); };
  $('.b-again').onclick = e => { e.stopPropagation(); again(); };
  $('.b-out').onclick = e => { e.stopPropagation(); stop(); };

  // ---------- every frame ----------
  S.moveDir = new V();
  function update(dt, real) {
    if (!S.on) return;
    const d = S.d; if (!d || !E.dummies().includes(d)) { stop(); return; }
    $('.pname').textContent = (E.POWERS.find(x => x.id === E.getPower()) || {}).name || 'Power';
    S.atkT -= real; S.powT -= real; S.comboT -= real;
    if (atkHeld && S.weapon !== 'fists') attack();
    // input -> world direction, relative to where the camera looks
    let ix = S.joy.x, iz = S.joy.z;
    if (K.w || K.arrowup) iz -= 1; if (K.s || K.arrowdown) iz += 1; if (K.a || K.arrowleft) ix -= 1; if (K.d || K.arrowright) ix += 1;
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fw = new V(Math.sin(S.yaw), 0, Math.cos(S.yaw)), rt = new V(-fw.z, 0, fw.x);
    S.moveDir.set(0, 0, 0).addScaledVector(fw, -iz).addScaledVector(rt, -ix);
    const mag = Math.min(1, S.moveDir.length());
    const alive = d.state === 'alive';
    const busy = /Punch_|Sword_Attack|Pistol_Shoot|Pistol_Reload|Spell_|Jump_|Roll/.test(d.curName || '');
    // rolling carries you along
    if (S.lockT > 0) S.lockT -= real;
    if (S.rollT > 0) { S.rollT -= dt; d.move.copy(S.rollDir).multiplyScalar(S.rollT > .15 ? 4.4 : 1.2); if (S.rollT <= 0 && d.curName === 'Roll') { d.curName = ''; d.regionPin.fill(.4); } }
    else if (S.lungeT > 0 && alive && !(S.lockO && S.lockO.bodyPos(0).sub(d.bodyPos(0)).setY(0).length() < .72)) { S.lungeT -= real; d.move.copy(S.lungeDir).multiplyScalar(4.2); }
    else {
      const sp = !alive ? 0 : (S.run ? 4.6 : mag > .6 ? 2.7 : 1.4) * (d.health < 40 ? .65 : 1) * (d.canStand ? 1 : 0) * (S.weapon === 'pistol' && (atkHeld || S.atkT > 0) ? .5 : 1);
      d.move.copy(S.moveDir).setLength(mag > .05 ? sp * mag : 0);
      // facing: along the run, or at the cross while fighting
      const fighting = S.atkT > -.6 || S.powT > -.4 || S.held || (S.weapon === 'pistol' && atkHeld);
      if (S.lockT > 0 && S.lockO && S.lockO.state !== 'gone') { const v = S.lockO.bodyPos(PIDX.chest).sub(d.bodyPos(PIDX.chest)); if (v.x * v.x + v.z * v.z > .02) d.yaw = Math.atan2(v.x, v.z); }
      else if (fighting) { aim(); faceAim(); }
      else if (mag > .1) { const want = Math.atan2(S.moveDir.x, S.moveDir.z); let dy = want - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 10); }
      // legs: pick the clip by speed and play it at a rate that matches the ground covered (no skating)
      if (alive && !busy && d.riseT <= 0 && d.jumpV === undefined) {
        const v = d.move.length();
        if (v > 3.4) { d.play('Sprint_Loop', .2, true); d.cur.timeScale = v / 6.0; }
        else if (v > 1.9) { d.play('Jog_Fwd_Loop', .2, true); d.cur.timeScale = v / 3.6; }
        else if (v > .15) { d.play(d.health < 40 ? 'Walk_Formal_Loop' : 'Walk_Loop', .2, true); d.cur.timeScale = v / 1.1; }
        else d.play(S.weapon === 'pistol' ? (atkHeld ? 'Pistol_Aim_Neutral' : 'Pistol_Idle_Loop') : S.weapon === 'blade' ? 'Sword_Idle' : d.health < 40 ? 'Crouch_Idle_Loop' : 'Idle_Loop', .25, true);
      }
    }
    if (S.held) { aim(); E.powers.dragMove(S.held, S.aimHit, eyeRay(), real); }
    // camera: over the right shoulder, follows the pelvis smoothly, pulls in when looking up
    const pel = d.bodyPos(0); S.focus.lerp(pel, Math.min(1, real * (alive ? 9 : 4)));
    const head = S.focus.clone(); head.y = Math.max(head.y + .5, .7);
    const cp = Math.cos(S.pitch), off = new V(-Math.sin(S.yaw) * cp, -Math.sin(S.pitch), -Math.cos(S.yaw) * cp);
    const dist = S.dist * (S.weapon === 'pistol' && atkHeld ? .62 : 1) * (alive ? 1 : 1.35);
    const want = head.clone().addScaledVector(off, dist).addScaledVector(rt, .55 * (alive ? 1 : 0)); want.y = Math.max(.25, want.y);
    camera.position.lerp(want, Math.min(1, real * 14));
    const look = head.clone().addScaledVector(off, -6).addScaledVector(rt, .55 * (alive ? 1 : 0));
    camera.lookAt(look);
    aim(); eyeRay();
    // hud
    $('.hp').style.width = Math.max(0, d.health) + '%'; $('.bl').style.width = Math.max(0, d.bloodVol / 5 * 100) + '%';
    if (d.health < S.lastHp - 1) { S.hurtT = Math.min(1, S.hurtT + (S.lastHp - d.health) / 25); }
    S.lastHp = d.health; S.hurtT = Math.max(0, S.hurtT - real * 1.4);
    const low = d.health < 35 ? .35 + Math.sin(performance.now() / 260) * .15 : 0;
    const hv = Math.round(Math.max(S.hurtT * .8, low) * 40) / 40; if (hv !== S.hv) { S.hv = hv; $('.hurt').style.opacity = hv; }
    $('.dead').style.display = d.state === 'dead' ? 'block' : 'none';
    $('.who').textContent = d.state === 'dead' ? 'DEAD' : d.state === 'down' ? 'DOWN: hold on…' : (S.weapon.toUpperCase() + (S.weapon === 'pistol' && d.gun ? '  ' + d.gun.ammo + '/12' : ''));
  }
  return { inFront, start, stop, update, get on() { return S.on; }, get d() { return S.d; }, eye, S, attack, power, jump, roll, equip };
}
