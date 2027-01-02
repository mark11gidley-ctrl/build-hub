import loadJolt from './jolt-physics.wasm-compat.js';
import { Sim, K } from './sim.js';
import { LEVELS, SANDBOX, grade } from './levels.js';
import { View } from './view.js';
import { Sound } from './sound.js';
const $ = i => document.getElementById(i), STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>';
const KEY = 'topple1'; let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } save.stars ??= {}; save.plans ??= {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
let J, V, A = new Sound(), S, L, li = 0, plan = [], delay = 0, mode = 'plan', speed = 1, acc = 0, rec = [], clock = 0, evAt = 0, result = null, buf = new Float32Array(8 * 1600), yard = { kind: 'frame', n: 8, bx: 3, bz: 2, ...(save.yard || {}) };
const FPS = 1 / 30, RUN = 14;

const keyOf = p => S.parts.indexOf(p);
function build() {
  if (S) S.destroy(); S = new Sim(J); S.events_all = []; L.make(S, yard); S.settle(); V.brick = S.parts.some(p => p.kind === K.RING);
  V.maxRest = Math.max(1, ...S.parts.map(p => p.rest || 0)); V.site(L); rec = []; clock = acc = evAt = 0; result = null; mode = 'plan';
  plan = (save.plans[L.id] || []).filter(([i]) => S.parts[i] && (S.parts[i].kind === K.COL || S.parts[i].kind === K.RING)).slice(0, L.max).map(([i, d]) => ({ part: S.parts[i], delay: d })); hud();
}
function open(i) { li = i; L = i < LEVELS.length ? LEVELS[i] : SANDBOX; save.last = L.id; keep(); $('name').textContent = L.name; $('ask').textContent = L.ask; $('tip').textContent = L.tip; if (L.free) yardUI(); build(); V.look(L.cam); if (L.free) V.orbit.d = 26 + yard.n * 3.2, V.orbit.y = yard.n * 1.4; }
function hud() {
  const p = mode === 'plan'; $('plan').hidden = !p; $('run').hidden = p; $('side').hidden = false; $('skin').hidden = $('loads').hidden = !p; $('yard').hidden = !(p && L.free); $('tip').hidden = !p; $('card').hidden = mode !== 'done' || cardShut;
  $('cn').textContent = plan.length; $('cm').textContent = L.free ? 'charges' : `of ${L.max} charges`; $('fire').disabled = !plan.length; $('undo').disabled = $('clear').disabled = !plan.length; $('dv').textContent = delay.toFixed(2) + ' s';
  $('play').hidden = $('scrubl').hidden = mode === 'plan' || mode === 'live'; $('play').textContent = mode === 'play' ? 'Pause' : 'Watch again'; V.setCharges(p ? plan : []); V.setHover(null);
}
let cardShut = false;
function stash() { save.plans[L.id] = plan.map(c => [keyOf(c.part), c.delay]); keep(); }
function tap(p) {
  const at = plan.findIndex(c => c.part === p);
  if (at >= 0) { if (plan[at].delay === delay) plan.splice(at, 1); else plan[at].delay = delay; } // same delay takes it off, a new one changes it
  else if (plan.length >= L.max) { note(`That's all ${L.max} charges. Tap a used column to take one back.`); return; } else plan.push({ part: p, delay });
  stash(); hud();
}
let nt; function note(t) { const e = $('tip'); e.textContent = t; clearTimeout(nt); nt = setTimeout(() => e.textContent = L.tip, 3500); }
function fire() { if (!plan.length || mode !== 'plan') return; A.start(); stash(); S.plan = plan.map(c => ({ ...c })); S.wake(); mode = 'live'; acc = clock = 0; cardShut = false; snap(); hud(); }
function snap() { let n = 0; for (const p of S.parts) if (p.alive) n++; const f = new Float32Array(n * 8); let o = 0; for (const p of S.parts) if (p.alive) { f[o] = p.i; S.pose(p, f, o + 1); o += 8; } rec.push(f); }
let still = 0;
function live(dt) {
  acc += Math.min(dt, .05) * speed; let steps = 0;
  while (acc >= 1 / 60 && steps < 3) { acc -= 1 / 60; steps++; S.step(1 / 60); const E = S.events; for (const e of E) { S.events_all.push(e); show(e); } E.length = 0; if (Math.round(S.t * 60) % 2 === 0) snap(); }
  if (steps === 3) acc = 0; // too slow for real time: let it run slower instead of falling behind
  let go = 0; for (const p of S.parts) if (p.alive && p.vx !== undefined) go += Math.min(1, Math.hypot(p.vx, p.vy, p.vz) / 6) * p.m; A.rumble(go / 5e5 * speed ** .3);
  const lastC = Math.max(...S.plan.map(c => c.delay)); still = go < 4000 && S.t > lastC + 1.5 ? still + dt * speed : 0;
  if (still > .8 || S.t > RUN + lastC) finish();
}
const show = e => { V.effect(e); A.rate = speed ** .5; A.effect(e); };
function finish() {
  A.rumble(0); still = 0; result = grade(L, S, plan.length); mode = 'done'; clock = S.t; const r = result;
  if (!L.free && r.stars > (save.stars[L.id] || 0)) { save.stars[L.id] = r.stars; keep(); }
  const pct = Math.round(r.left * 100), glass = S.parts.some(p => p.keep), word = L.both && !r.down ? 'One is still up' : !r.down ? (pct > 85 ? 'It\'s still standing' : 'Only part of it fell') : r.stars === 3 || L.free ? 'Clean drop' : 'It\'s down';
  $('ch').textContent = word;
  const rows = L.free ? [[r.down, `Tallest thing left is ${r.top.toFixed(1)} m, ${pct}% of the original`], [r.down, `${S.parts.filter(p => p.alive).length} pieces on the ground from ${plan.length} charge${plan.length > 1 ? 's' : ''}`]]
    : [[r.down, L.both ? (r.down ? 'Both buildings are down' : 'Both buildings have to come down') : `Tallest thing left is ${r.top.toFixed(1)} m. Needs to be under ${(r.top0 * .45).toFixed(1)} m`],
      [r.down && r.clean, glass && !L.keepIn ? (r.glass ? `${r.glass} glass panel${r.glass > 1 ? 's' : ''} smashed` : r.clean ? 'Not one pane broken' : `${Math.round(r.off * 100)}% landed outside the lane`) : `${(r.out * 100).toFixed(1)}% of the rubble outside the white line. Keep it under 3%`],
      [r.down && r.thrift, `${plan.length} charges used. The mark to beat is ${L.par}`]];
  $('stars').innerHTML = rows.map(([y]) => `<li class="${y ? 'y' : ''}">${STAR}<span></span></li>`).join(''); [...$('stars').querySelectorAll('span')].forEach((s, i) => s.textContent = rows[i][1]);
  $('c3').hidden = !r.down || L.free; hud();
}
function at(t) { const f = Math.min(rec.length - 1, t / FPS), i = Math.floor(f), k = f - i, a = rec[i], b = rec[Math.min(rec.length - 1, i + 1)]; const n = a.length / 8; let j = 0;
  for (let o = 0; o < a.length; o += 8) { while (j < b.length && b[j] < a[o]) j += 8; const m = j < b.length && b[j] === a[o]; buf[o] = a[o]; let s = 1; if (m) { let d = 0; for (let q = 4; q < 8; q++) d += a[o + q] * b[j + q]; s = d < 0 ? -1 : 1; } for (let q = 1; q < 8; q++) buf[o + q] = m ? a[o + q] + (b[j + q] * (q > 3 ? s : 1) - a[o + q]) * k : a[o + q]; } return n; }
function replay(on) { if (!rec.length) return; if (on && clock >= (rec.length - 1) * FPS - .05) { clock = 0; evAt = 0; } cardShut = true; mode = on ? 'play' : 'pause'; A.start(); hud(); }

let last = 0;
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; let n;
  if (mode === 'plan') { n = 0; for (const p of S.parts) if (p.alive) { const o = n * 8; buf[o] = p.i; buf.set(p.p0, o + 1); buf.set(p.q0, o + 4); n++; } }
  else if (mode === 'live') { live(dt); n = mode === 'live' ? now_(acc * 0) : at(clock); }
  else { const end = (rec.length - 1) * FPS; if (mode === 'play') { const c0 = clock; clock = Math.min(end, clock + dt * speed); const E = S.events_all; while (evAt < E.length && E[evAt].t <= clock) { if (E[evAt].t >= c0) show(E[evAt]); evAt++; } if (clock >= end) { mode = 'pause'; hud(); } $('scrub').value = clock / end * 1000; } n = at(Math.min(clock, end)); }
  V.draw(S.parts, buf, n, mode === 'plan'); V.frame(mode === 'pause' ? 0 : mode === 'plan' ? dt : dt * speed); requestAnimationFrame(tick);
}
function now_() { let n = 0; for (const p of S.parts) if (p.alive) { buf[n * 8] = p.i; S.pose(p, buf, n * 8 + 1); n++; } return n; }

/* touch and mouse: drag to orbit, pinch or wheel to zoom, tap a column */
const pts = new Map(); let moved = 0, pinch = 0; const cv = $('view');
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else { moved = 99; const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId), o = V.orbit; if (!p) { if (e.pointerType === 'mouse' && mode === 'plan') { const h = V.pick(e.clientX, e.clientY); V.setHover(h); cv.style.cursor = h ? 'pointer' : 'grab'; } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(pinch / d); pinch = d; o.y = clamp(o.y + dy * .02, 1, 40); } else if (moved > 7) { o.a -= dx * .006; o.e = clamp(o.e + dy * .005, -.12, 1.45); } });
const up = e => { const was = pts.delete(e.pointerId); if (was && e.type === 'pointerup' && moved <= 7 && mode === 'plan') { const p = V.pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 5 : 16); if (p) tap(p); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), zoom = k => V.orbit.d = clamp(V.orbit.d * k, 9, 110); cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
const setDelay = d => { delay = clamp(Math.round(d * 4) / 4, 0, 5); $('dv').textContent = delay.toFixed(2) + ' s'; };
$('dm').onclick = () => setDelay(delay - .25); $('dp').onclick = () => setDelay(delay + .25); $('fire').onclick = fire; $('undo').onclick = () => { plan.pop(); stash(); hud(); }; $('clear').onclick = () => { plan = []; stash(); hud(); };
const toggle = (b, f) => b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); f(v); }; toggle($('skin'), v => V.ghost = v); toggle($('loads'), v => { V.loads = v; note(v ? 'Red columns carry the most, green the least.' : L.tip); }); toggle($('sound'), v => A.set(v));
const back = () => { A.rumble(0); build(); }; $('again').onclick = $('c2').onclick = back; $('c1').onclick = () => { clock = evAt = 0; replay(true); }; $('c3').onclick = () => open(Math.min(LEVELS.length, li + 1)); $('play').onclick = () => replay(mode !== 'play');
$('scrub').oninput = e => { mode = 'pause'; clock = e.target.value / 1000 * (rec.length - 1) * FPS; evAt = S.events_all.findIndex(x => x.t > clock); if (evAt < 0) evAt = S.events_all.length; cardShut = true; hud(); };
for (const b of document.querySelectorAll('[data-sp]')) b.onclick = () => { speed = +b.dataset.sp; for (const c of document.querySelectorAll('[data-sp]')) c.setAttribute('aria-pressed', c === b); };
function yardUI() { $('yn').value = yard.n; $('yx').value = yard.bx; $('yz').value = yard.bz; $('ynv').textContent = yard.n; $('yxv').textContent = yard.bx; $('yzv').textContent = yard.bz; for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === yard.kind); for (const l of document.querySelectorAll('.fr')) l.hidden = yard.kind === 'stack'; }
const remake = () => { save.yard = yard; save.plans.yard = []; keep(); yardUI(); build(); }; for (const [i, k] of [['yn', 'n'], ['yx', 'bx'], ['yz', 'bz']]) { $(i).oninput = e => $(i + 'v').textContent = e.target.value; $(i).onchange = e => { yard[k] = +e.target.value; remake(); }; } for (const b of document.querySelectorAll('[data-kind]')) b.onclick = () => { yard.kind = b.dataset.kind; remake(); };
$('jobs').onclick = () => { $('ll').innerHTML = [...LEVELS, SANDBOX].map((l, i) => `<li><button type="button" data-i="${i}"><b>${l.name}</b>${l.free ? '' : `<span aria-label="${save.stars[l.id] || 0} of 3 stars">${[1, 2, 3].map(n => STAR.replace('<svg', `<svg class="${(save.stars[l.id] || 0) >= n ? 'y' : ''}"`)).join('')}</span>`}</button></li>`).join(''); $('list').showModal(); };
$('ll').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { $('list').close(); open(+b.dataset.i); } }; $('lx').onclick = () => $('list').close();
addEventListener('keydown', e => { if (e.target.matches('input') || $('list').open) return; if (e.key === ' ' && e.target === document.body) { e.preventDefault(); mode === 'plan' ? fire() : mode !== 'live' && replay(mode !== 'play'); } else if (e.key === 'z') $('undo').click(); else if (e.key === 'r' && mode !== 'plan') back(); else if (e.key === '[') setDelay(delay - .25); else if (e.key === ']') setDelay(delay + .25); });
const fit = () => V.size(innerWidth, innerHeight); addEventListener('resize', fit); document.addEventListener('visibilitychange', () => { if (document.hidden) { A.rumble(0); if (A.ctx) A.ctx.suspend(); } else if (A.ctx) A.ctx.resume(); });

(async () => {
  try { V = new View(cv); V.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch { $('loadt').textContent = 'This needs 3D graphics (WebGL), and this browser has it turned off.'; return; }
  try { J = await loadJolt(); } catch { $('loadt').textContent = 'The physics engine didn\'t load. Reload the page to try again.'; return; }
  const h = window.claude?.hot, go = d => { fit(); const i = [...LEVELS, SANDBOX].findIndex(l => l.id === (d?.id || save.last)); open(Math.max(0, i)); $('load').classList.add('off'); requestAnimationFrame(tick); };
  h?.snapshot?.(() => ({ id: L?.id })); h?.ready ? h.ready(go) : go(h?.data);
})();
window.__topple = { get S() { return S; }, get V() { return V; }, get mode() { return mode; }, get plan() { return plan; }, tap, fire, open, K };
