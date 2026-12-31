'use strict';
{
  const $ = id => document.getElementById(id), KEY = 'sound-forge-1', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), el = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
  const TABS = [['engines', 'Engines'], ...Forge.fams, ['mine', 'Mine'], ['packs', 'Game packs']], EP = ForgeEngine.PRESETS, lay = ForgeEngine.LAYOUTS;
  const words = { place: Object.fromEntries(Forge.placeKeys.map(k => [k, Forge.places[k].name])) };

  // ---------- what the page remembers ----------
  let S = { tab: 'crash', at: { crash: 'crumple' }, p: {}, take: {}, eng: 'muscle', spec: {}, mine: [] }, hist = [], ehist = [], gone = null;
  const good = d => { if (!d || typeof d !== 'object') return; for (const k of ['tab', 'eng']) if (typeof d[k] === 'string') S[k] = d[k]; for (const k of ['at', 'p', 'take', 'spec']) if (d[k] && typeof d[k] === 'object') S[k] = d[k]; if (Array.isArray(d.mine)) S.mine = d.mine.filter(m => m && (m.eng || Forge.byId[m.id])); if (!TABS.some(t => t[0] === S.tab)) S.tab = 'crash'; if (!EP[S.eng]) S.eng = 'muscle'; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
  const cur = () => { const id = S.at[S.tab]; return Forge.byId[id] && Forge.byId[id].fam === S.tab ? id : S.at[S.tab] = Forge.sounds.find(s => s.fam === S.tab).id; };
  const par = id => S.p[id] = Forge.clean(id, S.p[id]), take = id => S.take[id] | 0;
  const spec = () => { const s = { ...ForgeEngine.BASE, ...EP[S.eng], ...S.spec[S.eng] }; return s; };
  const isSound = () => Forge.fams.some(f => f[0] === S.tab);

  // ---------- making: in a worker, or right here if the browser won't have one ----------
  let W = null, N = 0; const wait = new Map(), cache = new Map();
  try { W = new Worker('worker.js'); W.onmessage = ({ data: d }) => { const q = wait.get(d.n); wait.delete(d.n); if (q) d.err ? q.no(new Error(d.err)) : q.ok(d); }; W.onerror = e => { e.preventDefault && e.preventDefault(); W = null; for (const q of wait.values()) q.ok(here(q.m)); wait.clear(); }; } catch { W = null; }
  const here = m => { const r = Forge.make(m.id, m.p, m.take, m.sr); return { data: r.data, loop: r.loop, pic: m.pic ? ScopePicture(r.data, r.sr) : null }; };
  const SR = 44100;
  function make(id, p, tk, pic = true) {
    const key = JSON.stringify([id, p, tk]); if (cache.has(key)) return cache.get(key);
    const m = { id, p: { ...p }, take: tk, sr: SR, pic, n: ++N }, r = new Promise((ok, no) => { if (W) { wait.set(m.n, { ok, no, m }); W.postMessage(m); setTimeout(() => { if (wait.delete(m.n)) try { ok(here(m)); } catch (e) { no(e); } }, 6000); } else setTimeout(() => { try { ok(here(m)); } catch (e) { no(e); } }); });
    cache.set(key, r); r.catch(() => cache.delete(key)); if (cache.size > 40) cache.delete(cache.keys().next().value); return r;
  }

  // ---------- hearing ----------
  let C = null, bus = null, ana = null, voices = [], loop = null, head = null;
  function wake() { if (!C) { const A = window.AudioContext || window.webkitAudioContext; if (!A) { say('This browser has no sound.'); return null; } C = new A(); bus = C.createGain(); ana = C.createAnalyser(); ana.fftSize = 4096; ana.smoothingTimeConstant = .35; ana.minDecibels = -92; ana.maxDecibels = -18; bus.connect(ana); bus.connect(C.destination); } if (C.state !== 'running') C.resume(); return C; }
  function sound(r, at = 0, vol = 1) { const b = C.createBuffer(1, r.data.length, SR); b.copyToChannel(r.data, 0); const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = r.loop; g.gain.value = r.loop ? 0 : vol; if (r.loop) g.gain.setTargetAtTime(vol * .8, C.currentTime, .02); s.connect(g); g.connect(bus); const t = C.currentTime + at; s.start(t); const v = { s, g, t, d: b.duration, loop: r.loop }; voices.push(v); s.onended = () => { voices = voices.filter(x => x !== v); g.disconnect(); if (head && head.v === v) head = null; }; while (voices.length > 14) { const o = voices.shift(); try { o.s.stop(); } catch { } } return v; }
  const hush = v => { if (!v) return; v.g.gain.setTargetAtTime(0, C.currentTime, .02); try { v.s.stop(C.currentTime + .15); } catch { } };
  function quiet() { if (loop) { hush(loop); loop = null; } head = null; label(); }
  let turn = 0;
  async function play(restart) {
    if (!wake()) return; const id = cur(), s = Forge.byId[id]; if (s.loop && loop && !restart) return quiet(); const me = ++turn; let r; try { r = await make(id, par(id), take(id)); } catch (e) { return say('That one would not forge. Reset it and try again.'); } if (me !== turn || id !== cur()) return; show(r);
    if (s.loop) { const old = loop; loop = sound(r); head = { v: loop }; if (old) hush(old); } else head = { v: sound(r) }; label();
  }
  async function five() { if (!wake()) return; quiet(); const id = cur(), p = par(id), t0 = take(id), s = Forge.byId[id]; say('Five takes of the same sound.'); const rs = await Promise.all([1, 2, 3, 4, 5].map(k => make(id, p, t0 + k))); if (id !== cur()) return; let t = .02; for (const r of rs) { const d = r.data.length / SR, gap = r.loop ? 1.3 : clamp(d * .55, .34, 1.5); const v = sound(r, t, .9); if (r.loop) { v.s.stop(C.currentTime + t + gap); } t += gap; } }

  // ---------- the picture ----------
  const cv = $('scope'), g = cv.getContext('2d'), img = document.createElement('canvas'), ig = img.getContext('2d'), live = document.createElement('canvas'), lg = live.getContext('2d'); let pic = null, dirty = true; live.width = 420; live.height = 150; lg.fillStyle = '#16110f'; lg.fillRect(0, 0, 420, 150);
  function show(r) { if (!r.pic) return; pic = r.pic; img.width = pic.W; img.height = pic.H; const d = ig.createImageData(pic.W, pic.H); for (let i = 0; i < pic.px.length; i++) { const v = pic.px[i] * 4; d.data[i * 4] = ScopeHeat[v]; d.data[i * 4 + 1] = ScopeHeat[v + 1]; d.data[i * 4 + 2] = ScopeHeat[v + 2]; d.data[i * 4 + 3] = 255; } ig.putImageData(d, 0, 0); // row 0 is the lowest pitch, drawn flipped
    dirty = true; }
  function size() { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; dirty = true; } }
  new ResizeObserver(() => { size(); }).observe(cv);
  const yOf = (f, h) => h - Math.log(f / 45) / Math.log(14000 / 45) * h;
  function marks(w, h, r) { g.font = `600 ${13 * r}px Saira,system-ui,sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'right'; for (const [f, t] of [[100, '100 Hz'], [1000, '1 kHz'], [8000, '8 kHz']]) { const y = yOf(f, h); g.fillStyle = 'rgba(248,239,230,.16)'; g.fillRect(0, y, w, r); g.fillStyle = 'rgba(248,239,230,.8)'; if (S.tab !== 'engines' || f > 100) g.fillText(t, w - 10 * r, y - 9 * r); } }
  function draw() {
    const w = cv.width, h = cv.height, r = w / Math.max(1, cv.clientWidth); if (!w) return; g.imageSmoothingEnabled = true;
    if (S.tab === 'engines') { g.drawImage(live, 0, 0, w, h); marks(w, h, r); const s = spec(), k = clamp(E.rpm / s.red, 0, 1), bh = 9 * r; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h - bh, w, bh); g.fillStyle = k > .93 ? '#fff6e4' : '#ff6a2b'; g.fillRect(0, h - bh, w * k, bh); g.fillStyle = '#8fe0ff'; g.fillRect(w * .93, h - bh, 3 * r, bh); return; }
    g.fillStyle = '#16110f'; g.fillRect(0, 0, w, h); if (!pic) return; g.save(); g.translate(0, h); g.scale(1, -1); g.drawImage(img, 0, 0, w, h); g.restore(); marks(w, h, r);
    if (head && C) { const v = head.v; let u = (C.currentTime - v.t) / v.d; if (v.loop) u = ((u % 1) + 1) % 1; if (u >= 0 && u <= 1) { const x = u * w, a = pic.wave[Math.min(pic.W - 1, u * pic.W | 0)]; g.fillStyle = 'rgba(143,224,255,.95)'; g.fillRect(x - r, 0, 2.5 * r, h); g.globalAlpha = .25; g.fillRect(x - 26 * r * a, h * (1 - a) / 2, 52 * r * a, h * a); g.globalAlpha = 1; } }
  }

  // ---------- the live engine ----------
  const E = { on: false, node: null, send: null, rpm: 0, load: 0, thr: 0, d: null, man: null, auto: false, t: 0, busy: null, script: 0, bins: null };
  async function start() {
    if (E.on) return; if (!wake()) return; E.on = true; label(); const s = spec(); if (!E.busy) E.busy = (async () => {
      try { if (!C.audioWorklet) throw 0; await C.audioWorklet.addModule('engine.js'); return () => { const n = new AudioWorkletNode(C, 'forge-engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { spec: spec() } }); return [n, m => n.port.postMessage(m)]; }; }
      catch { return () => { const c = new ForgeEngine.Core(C.sampleRate, spec()), n = C.createScriptProcessor(1024, 1, 2); n.onaudioprocess = e => c.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), 1024); return [n, m => { if (m.spec) c.setSpec(m.spec); if (m.set) c.set(m.set); }]; }; } })();
    const mk = await E.busy; if (!E.on || E.node) return; [E.node, E.send] = mk(); E.g = C.createGain(); E.g.gain.value = .9; E.node.connect(E.g); E.g.connect(bus); E.d = new ForgeEngine.Drive(s); E.d.inGear = E.auto; E.rpm = s.idle; E.send({ set: { rpm: s.idle, load: 0, vol: 1, on: 1 } }); label();
  }
  function off() { E.thr = 0; E.auto = false; E.man = null; $('drive').setAttribute('aria-pressed', false); $('pedal').classList.remove('down'); if (E.node) { const n = E.node, q = E.g, z = E.send; q.gain.setTargetAtTime(0, C.currentTime, .05); setTimeout(() => { z({ stop: 1 }); n.disconnect(); q.disconnect(); }, 300); } E.on = false; E.node = null; E.rpm = 0; E.load = 0; label(); }
  function respec() { const s = spec(); if (E.send && E.node) E.send({ spec: s }); if (E.d) { E.d.s = s; E.d.rpm = clamp(E.d.rpm, s.idle, s.red); } }
  // a short drive on its own: pull through the gears, lift, brake, do it again
  const script = t => { const u = t % 21; return u < 8 ? 1 : u < 9.4 ? 0 : u < 12 ? .45 : u < 16 ? 1 : 0; };
  function engine(dt) {
    if (!E.on || !E.node) return; const s = spec(); E.script += dt; const thr = E.man ? 0 : E.auto && !E.thr ? script(E.script) : E.thr; let r;
    if (E.man) { E.rpm += (E.man.rpm - E.rpm) * Math.min(1, dt * 7); r = { rpm: E.rpm, load: E.man.load, gear: 0 }; E.d.rpm = E.rpm; } else { let left = Math.min(.1, dt); while (left > 0) { r = E.d.step(Math.min(.02, left), thr); left -= .02; } }
    E.rpm = r.rpm; E.load = r.load; E.send({ set: { rpm: r.rpm, load: r.load } }); $('rpm').textContent = Math.round(r.rpm / 10) * 10; $('gear').textContent = E.auto && s.gears.length > 1 ? 'gear ' + r.gear : ''; for (const [k, v] of [['m-rpm', r.rpm / s.red * 100], ['m-load', r.load * 100]]) { const i = $(k); if (i && document.activeElement !== i) { i.value = v; paint(i); } }
    const n = E.bins || (E.bins = new Uint8Array(ana.frequencyBinCount)); ana.getByteFrequencyData(n); lg.drawImage(live, -2, 0); const col = E.col || (E.col = lg.createImageData(2, 150)); for (let y = 0; y < 150; y++) { const f = 45 * Math.pow(14000 / 45, 1 - y / 149), b = f / C.sampleRate * 4096, a = b | 0, v = b < 14 ? n[a] + (n[a + 1] - n[a]) * (b - a) : Math.max(n[a], n[a + 1], n[Math.min(n.length - 1, Math.ceil(b * 1.03))]), q = Math.min(255, v * 1.02 | 0) * 4; for (let x = 0; x < 2; x++) { const o = (y * 2 + x) * 4; col.data[o] = ScopeHeat[q]; col.data[o + 1] = ScopeHeat[q + 1]; col.data[o + 2] = ScopeHeat[q + 2]; col.data[o + 3] = 255; } } lg.putImageData(col, 418, 0);
  }

  // ---------- controls ----------
  const say = t => { $('say').textContent = t; }, note = t => { $('note').textContent = t; };
  const isLog = q => q.log || q.lo > 0 && q.hi / q.lo > 200, toPos = (q, v) => isLog(q) ? Math.log(v / q.lo) / Math.log(q.hi / q.lo) * 1000 : (v - q.lo) / (q.hi - q.lo) * 1000;
  const fromPos = (q, x) => { let v = isLog(q) ? q.lo * Math.pow(q.hi / q.lo, x / 1000) : q.lo + (q.hi - q.lo) * x / 1000; if (isLog(q)) { const m = Math.pow(10, Math.floor(Math.log10(v)) - 1); v = Math.round(v / m) * m; } else if (q.step) v = Math.round(v / q.step) * q.step; return +clamp(v, q.lo, q.hi).toPrecision(6); };
  const text = (q, v, s) => s && s.words && s.words[q.key] ? s.words[q.key][Math.round(v)] : q.unit === '' && q.hi <= 1 ? Math.round(v * 100) + (q.lo < 0 && v > 0 ? ' up' : '') : (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : +(+v).toFixed(2)) + (q.unit ? ' ' + q.unit : '');
  const paint = i => i.style.setProperty('--at', (i.value - i.min) / (i.max - i.min) * 100 + '%');
  function knob(q, v, s, onmove, ondone, pre = 'k-') { const id = pre + q.key, i = el('input', { type: 'range', id, min: 0, max: 1000, step: 1, value: toPos(q, v) }), o = el('output', { textContent: text(q, v, s) }), l = el('label', {}, el('span', { textContent: q.name }), o); l.htmlFor = id; paint(i); i.setAttribute('aria-valuetext', o.textContent); let was = null; i.oninput = () => { if (was === null) { was = 1; ondone && ondone(true); } const x = fromPos(q, +i.value); o.textContent = text(q, x, s); i.setAttribute('aria-valuetext', o.textContent); paint(i); onmove(x); }; i.onchange = () => { was = null; ondone && ondone(false); }; const d = el('div', { className: 'knob' }, l, i); if (q.lw) d.append(el('small', {}, el('span', { textContent: q.lw }), el('span', { textContent: q.hw }))); return d; }
  function pickOne(id, name, opts, v, on) { const s = el('select', { id }); for (const [k, t] of opts) s.append(el('option', { value: k, textContent: t, selected: k === v })); s.onchange = () => on(s.value); const l = el('label', { textContent: name }); l.htmlFor = id; return el('div', { className: 'knob' }, l, s); }
  const mark = () => { const id = cur(); hist.push([id, { ...par(id) }, take(id)]); if (hist.length > 60) hist.shift(); $('undo').disabled = false; };
  let pend = 0; const redraw = () => { if (pend) return; pend = 1; const id = cur(), p = { ...par(id) }; make(id, p, take(id)).then(r => { if (id === cur()) show(r); }).catch(() => { }).finally(() => { pend = 0; const q = par(cur()); if (cur() !== id || JSON.stringify(q) !== JSON.stringify(p)) redraw(); }); };
  function knobs() {
    const K = $('knobs'); K.replaceChildren();
    if (S.tab === 'engines') {
      const s = spec(), put = (k, v) => { (S.spec[S.eng] = S.spec[S.eng] || {})[k] = v; respec(); save(); code(); }, mk = () => { ehist.push([S.eng, { ...S.spec[S.eng] }]); if (ehist.length > 60) ehist.shift(); $('eundo').disabled = false; };
      const hand = (k, name, get) => { const q = { key: k, name, lo: 0, hi: 1, unit: '', step: .01 }, d = knob(q, get(), null, () => { start(); const z = spec(); E.auto = false; $('drive').setAttribute('aria-pressed', false); E.man = { rpm: Math.max(z.idle * .8, $('m-rpm').value / 1000 * z.red), load: $('m-load').value / 1000 }; }, null, ''); return d; };
      K.append(hand('m-rpm', 'Engine speed by hand', () => .12), hand('m-load', 'Load by hand', () => 0));
      K.append(pickOne('e-layout', 'Cylinders', Object.entries(lay).map(([k, l]) => [k, l.name]), s.layout, v => { mk(); put('layout', v); }));
      for (const [key, name, lo, hi, unit, step, lw, hw] of ForgeEngine.PARAMS) K.append(knob({ key, name, lo, hi, unit, step, lw, hw }, s[key], null, v => put(key, v), a => a && mk(), 'e-'));
      return;
    }
    const id = cur(), s = Forge.byId[id], p = par(id), put = (k, v) => { p[k] = v; S.p[id] = p; save(); code(); redraw(); }, done = a => { if (a) mark(); else play(true); };
    for (const q of s.params) K.append(knob(q, p[q.key], s, v => put(q.key, v), done));
    const w = pickOne('k-place', 'Where it happens', Object.entries(words.place), p.place, v => { mark(); put('place', v); play(true); }); if (!s.loop) K.append(w); for (const q of Forge.common) K.append(knob(q, p[q.key], s, v => put(q.key, v), done));
  }
  function label() { $('play').textContent = Forge.byId[S.at[S.tab]] && Forge.byId[S.at[S.tab]].loop ? loop ? 'Stop' : 'Play the loop' : 'Play'; $('pedal').textContent = E.on ? 'Hold to rev' : 'Start the engine'; $('stop').disabled = !E.on; $('dash').hidden = S.tab !== 'engines' || !E.on; $('play').disabled = false; }
  function list() {
    const L = $('list'); L.replaceChildren(); if (S.tab === 'engines') { for (const k in EP) { const b = el('button', { textContent: EP[k].name }); b.setAttribute('aria-pressed', k === S.eng); b.onclick = () => { S.eng = k; save(); pressed(b); respec(); if (E.d) { E.d.v = 0; E.d.gear = 0; } knobs(); plate(); code(); }; L.append(b); } return; }
    for (const s of Forge.sounds.filter(s => s.fam === S.tab)) { const b = el('button', { textContent: s.name }); b.setAttribute('aria-pressed', s.id === cur()); b.onclick = () => { const same = cur() === s.id; if (!same) { quiet(); S.at[S.tab] = s.id; save(); pressed(b); knobs(); plate(); code(); } play(true); }; L.append(b); }
  }
  const pressed = b => { for (const x of $('list').children) x.setAttribute('aria-pressed', x === b); b.scrollIntoView({ block: 'nearest', inline: 'center' }); };
  function plate() { if (S.tab === 'engines') { $('what').textContent = EP[S.eng].name; $('use').textContent = lay[spec().layout].name; say(''); } else if (isSound()) { const s = Forge.byId[cur()]; $('what').textContent = s.name; $('use').textContent = s.use; say(take(s.id) ? 'Take ' + take(s.id) : ''); } }
  const recipe = () => S.tab === 'engines' ? { engine: S.eng, spec: Object.fromEntries(Object.entries(spec()).filter(([k]) => k !== 'name' && k !== 'gears')) } : { sound: cur(), take: take(cur()), ...par(cur()) };
  const code = () => { if (document.activeElement !== $('code')) $('code').value = JSON.stringify(recipe()); };
  function load(o) {
    if (o && o.engine && EP[o.engine]) { const c = {}; if (o.spec) { for (const [k, , lo, hi] of ForgeEngine.PARAMS) if (Number.isFinite(o.spec[k])) c[k] = clamp(o.spec[k], lo, hi); if (lay[o.spec.layout]) c.layout = o.spec.layout; } S.eng = o.engine; S.spec[o.engine] = c; go('engines'); respec(); return true; }
    if (o && Forge.byId[o.sound]) { const f = Forge.byId[o.sound].fam; S.at[f] = o.sound; S.p[o.sound] = Forge.clean(o.sound, o); S.take[o.sound] = clamp(o.take | 0, 0, 99999); go(f); return true; } return false;
  }
  function go(t) {
    quiet(); if (S.tab === 'engines' && t !== 'engines') off(); S.tab = t; save(); for (const b of $('tabs').children) { b.setAttribute('aria-current', b.dataset.t === t); if (b.dataset.t === t) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    const e = t === 'engines', w = isSound() || e; for (const k of ['stage', 'list', 'bench']) $(k).hidden = !w; $('run').hidden = e; $('ride').hidden = !e; $('mine').hidden = t !== 'mine'; $('packs').hidden = t !== 'packs'; note(''); if (w) { list(); knobs(); plate(); savers(); code(); size(); } if (isSound()) redraw(); if (t === 'mine') mine(); if (t === 'packs') packs(); label(); dirty = true; if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t);
  }

  // ---------- saving ----------
  let DL; const canSave = () => DL && typeof DL.save === 'function', slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sound';
  async function give(name, files, out = note) { if (!canSave()) return out('Saving is not available here.'); try { await DL.save({ filename: name, data: files instanceof Blob ? files : new Blob([Forge.zip(files)]) }); out('Saved ' + name + '.'); } catch (e) { const c = e && e.code; out(c === 'declined' ? 'Not saved.' : c === 'rate_limited' ? 'One save is already waiting for your answer.' : c === 'host_unavailable' ? 'This app can\'t save files. Open the page in a browser to save.' : 'That did not save. Try again.'); } }
  const src = {}; const grab = async f => src[f] || (src[f] = await (await fetch(f)).text());
  async function takes(m, n, name) { const out = [], base = name || slug(m.name || Forge.byId[m.id].name), info = { files: [], loop: !!Forge.byId[m.id].loop, db: 0 }; let db = 0; const loops = info.loop ? Math.min(n, 3) : n; for (let k = 0; k < loops; k++) { const r = await make(m.id, m.p, m.take + k, false), f = `${base}-${k + 1}.wav`; out.push({ name: f, data: Forge.wav(r.data, SR, r.loop) }); info.files.push(f); db += Forge.loud(r.data, SR); } info.db = +(db / loops).toFixed(1); return { out, base, info }; }
  async function pack(items, zip, out = note) { // a folder that forge-kit.js can load as it is
    out('Forging...'); const files = [], M = { made: 'Sound forge ' + Forge.version, sounds: {} }, used = new Set(); let engines = 0; for (const m of items) { let b = slug(m.name), k = 2; while (used.has(b)) b = slug(m.name) + '-' + k++; used.add(b); if (m.eng) { engines++; files.push({ name: b + '.engine.json', data: JSON.stringify(m.spec, null, 1) }); } else { const t = await takes(m, 5, b); files.push(...t.out); M.sounds[b] = t.info; } }
    files.push({ name: 'sounds.json', data: JSON.stringify(M, null, 1) }, { name: 'recipes.json', data: JSON.stringify(items, null, 1) }, { name: 'forge-kit.js', data: await grab('forge-kit.js') }); if (engines) files.push({ name: 'engine.js', data: await grab('engine.js') }); await give(zip, files, out);
  }
  const nameNow = () => S.tab === 'engines' ? EP[S.eng].name : Forge.byId[cur()].name;
  function hold() { const m = S.tab === 'engines' ? { eng: S.eng, spec: spec() } : { id: cur(), p: { ...par(cur()) }, take: take(cur()) }; let n = nameNow(), k = 2; while (S.mine.some(x => x.name === n)) n = nameNow() + ' ' + k++; m.name = n; m.key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); S.mine.unshift(m); save(); note(`Kept as "${n}". It's under Mine.`); }
  function savers() {
    const R = $('saverow'); R.replaceChildren(); const b = (t, f, need) => { const x = el('button', { textContent: t }); x.onclick = async () => { x.disabled = true; try { await f(); } catch { note('That did not work. Try again.'); } x.disabled = false; }; if (need) x.dataset.need = 1; R.append(x); }; b('Keep in Mine', hold);
    if (S.tab === 'engines') { b('Save engine for a game', async () => { const n = slug(EP[S.eng].name); await give(n + '-engine.zip', [{ name: n + '.engine.json', data: JSON.stringify(spec(), null, 1) }, { name: 'engine.js', data: await grab('engine.js') }, { name: 'forge-kit.js', data: await grab('forge-kit.js') }]); }, 1);
      b('Save loops (for Unity)', async () => { note('Forging twelve loops...'); await new Promise(r => setTimeout(r, 40)); const s = spec(), n = slug(EP[S.eng].name), f = []; for (let k = 0; k < 6; k++) { const rpm = Math.round(s.idle + (s.red * .97 - s.idle) * Math.pow(k / 5, 1.25)); for (const [t, l] of [['off', .06], ['on', 1]]) { f.push({ name: `${n}-${rpm}rpm-${t}.wav`, data: Forge.wav(ForgeEngine.loop(s, rpm, l), 44100, true) }); await new Promise(r => setTimeout(r)); } } await give(n + '-loops.zip', f); }, 1);
      b('Save a 12 second drive', async () => { note('Forging...'); await new Promise(r => setTimeout(r, 40)); const s = spec(), d = new ForgeEngine.Drive(s); d.inGear = true; let last = 0; const a = ForgeEngine.record(s, 12, t => { const dt = t - last; last = t; if (dt > 0) return d.step(dt, t < 1 ? 0 : t < 8.4 ? 1 : 0); return { rpm: s.idle, load: 0 }; }), n = slug(EP[S.eng].name); await give(n + '-drive.zip', [{ name: n + '-drive.wav', data: Forge.wav(a, 44100) }]); }, 1); }
    else { b('Save this take', async () => { const m = { id: cur(), p: { ...par(cur()) }, take: take(cur()), name: nameNow() }, t = await takes(m, 1); await give(t.base + '.zip', [...t.out, { name: 'recipe.json', data: JSON.stringify(recipe()) }]); }, 1); b(Forge.byId[cur()].loop ? 'Save 3 takes' : 'Save 5 takes', () => pack([{ id: cur(), p: { ...par(cur()) }, take: take(cur()), name: nameNow() }], slug(nameNow()) + '-takes.zip'), 1); }
    needs();
  }
  const needs = () => { for (const x of document.querySelectorAll('[data-need]')) x.hidden = DL === null; if (DL === null && isSound()) note('Files can\'t be saved in this view. Copy the recipe instead.'); };
  function mine() {
    const M = $('mine'), msg = el('p', { id: 'mnote' }); msg.setAttribute('role', 'status'); const out = t => { msg.textContent = t; }; M.replaceChildren(el('h2', { textContent: S.mine.length ? 'Sounds you kept' : 'Nothing kept yet' }));
    if (!S.mine.length) M.append(el('p', { textContent: 'Shape a sound you like, then tap "Keep in Mine". Kept sounds stay in this browser, and you can save them all as one pack for a game.' })); else { const b = el('button', { className: 'go', textContent: 'Save all as a game pack' }); b.dataset.need = 1; b.onclick = async () => { b.disabled = true; try { await pack(S.mine, 'my-sounds.zip', out); } catch { out('That did not work. Try again.'); } b.disabled = false; }; M.append(el('div', { className: 'row' }, b)); }
    if (gone) { const u = el('button', { textContent: `Bring back "${gone.m.name}"` }); u.onclick = () => { S.mine.splice(gone.i, 0, gone.m); gone = null; save(); mine(); }; M.append(el('div', { className: 'row' }, u)); } M.append(msg);
    S.mine.forEach((m, i) => { const n = el('input', { type: 'text', value: m.name, maxLength: 40, id: 'n-' + m.key }); n.setAttribute('aria-label', 'Name'); n.onchange = () => { m.name = n.value.trim() || m.name; n.value = m.name; save(); }; const p = el('button', { textContent: m.eng ? 'Open' : 'Play' }), o = el('button', { textContent: 'Shape' }), x = el('button', { textContent: 'Remove' }); p.onclick = async () => { if (m.eng) return load({ engine: m.eng, spec: m.spec }); if (!wake()) return; if (loop) return quiet(); const r = await make(m.id, m.p, m.take); if (r.loop) loop = sound(r); else sound(r); }; o.onclick = () => load({ sound: m.id, take: m.take, ...m.p }); x.onclick = () => { quiet(); gone = { m, i }; S.mine.splice(i, 1); save(); mine(); }; M.append(el('div', { className: 'item' }, el('div', {}, n, el('p', { textContent: m.eng ? 'Engine: ' + lay[m.spec.layout].name : Forge.byId[m.id].name + (Forge.byId[m.id].loop ? ', loops' : '') })), p, ...(m.eng ? [] : [o]), x)); }); needs();
  }
  let PK = null;
  async function packs() {
    const M = $('packs'), msg = el('p', { id: 'pnote' }); msg.setAttribute('role', 'status'); const out = t => { msg.textContent = t; }; M.replaceChildren(el('h2', { textContent: 'Ready for your games' }), el('p', { textContent: 'Each pack holds several takes of every sound, a list file and a small player that does the variations for you.' }), msg);
    try { PK = PK || await (await fetch('packs.json')).json(); } catch { return out('The packs did not load. Check your connection and open this tab again.'); } if (S.tab !== 'packs') return;
    for (const k of PK) { const b = el('button', { textContent: 'Save' }); b.dataset.need = 1; b.onclick = async () => { b.disabled = true; out('Fetching...'); try { const r = await fetch(k.file); if (!r.ok) throw 0; await give(k.file.split('/').pop(), await r.blob(), out); } catch { out('That pack did not load. Try again.'); } b.disabled = false; }; M.append(el('div', { className: 'item' }, el('div', {}, el('h3', { textContent: k.name }), el('p', { textContent: `${k.what} ${k.mb} MB.` })), b)); }
    const how = `<script src="sounds/forge-kit.js"></`+`script>
// on the player's first tap:
const kit = new ForgeKit(new AudioContext(), { base: 'sounds/' });
await kit.load();
kit.play('crumple', { vol: .9, pan: -.3, dist: 40 });

// loops that follow the game
const skid = kit.loop('skid');
skid.set({ vol: slip, rate: .9 + slip * .2 });   // every frame

// a live engine
const eng = await kit.engine('muscle');
eng.set({ rpm: car.rpm, load: car.throttle });     // every frame`, c = el('button', { textContent: 'Copy the code' }); c.onclick = () => navigator.clipboard.writeText(how).then(() => out('Copied.'), () => out('Copying was blocked. Select the code and copy it by hand.')); M.append(el('h2', { textContent: 'How a game loads them' }), el('p', { textContent: 'Unzip a pack into a folder called sounds next to the game\'s index.html. Unity and Godot read the .ogg files as they are, and Save loops on an engine gives them the engine.' }), el('div', { className: 'code' }, el('pre', { textContent: how }), c)); needs();
  }

  // ---------- wiring ----------
  $('play').onclick = () => play(); cv.onclick = () => S.tab === 'engines' ? start() : play(); $('next').onclick = () => { mark(); const id = cur(); S.take[id] = take(id) + 1; save(); plate(); code(); play(true); }; $('five').onclick = five;
  $('twist').onclick = () => { mark(); const id = cur(), s = Forge.byId[id], p = par(id); for (const q of s.params) { const x = clamp(toPos(q, p[q.key]) * .35 + Math.random() * 1000 * .65, 0, 1000); p[q.key] = fromPos(q, x); } S.take[id] = Math.random() * 9000 | 0; save(); knobs(); plate(); code(); play(true); };
  $('undo').onclick = () => { const h = hist.pop(); $('undo').disabled = !hist.length; if (!h) return; S.p[h[0]] = h[1]; S.take[h[0]] = h[2]; const f = Forge.byId[h[0]].fam; if (f !== S.tab || cur() !== h[0]) { S.at[f] = h[0]; go(f); } else { save(); knobs(); plate(); code(); } play(true); };
  $('reset').onclick = () => { mark(); const id = cur(); S.p[id] = Forge.defaults(id); S.take[id] = 0; save(); knobs(); plate(); code(); play(true); };
  const P = $('pedal'), down = e => { if (e.pointerId !== undefined) try { P.setPointerCapture(e.pointerId); } catch { } start(); E.man = null; E.thr = 1; P.classList.add('down'); }, up = () => { E.thr = 0; P.classList.remove('down'); }; P.addEventListener('pointerdown', down); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) P.addEventListener(k, up); P.addEventListener('contextmenu', e => e.preventDefault()); P.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); down(e); } }); P.addEventListener('keyup', up); P.addEventListener('blur', up);
  $('drive').onclick = async () => { const on = !E.auto; await start(); E.auto = on; E.man = null; E.script = 0; if (E.d) { E.d.inGear = on; E.d.v = 0; E.d.gear = 0; } $('drive').setAttribute('aria-pressed', on); }; $('stop').onclick = off;
  $('eundo').onclick = () => { const h = ehist.pop(); $('eundo').disabled = !ehist.length; if (!h) return; S.eng = h[0]; S.spec[h[0]] = h[1]; save(); list(); knobs(); plate(); code(); respec(); }; $('ereset').onclick = () => { ehist.push([S.eng, { ...S.spec[S.eng] }]); $('eundo').disabled = false; S.spec[S.eng] = {}; save(); knobs(); plate(); code(); respec(); };
  $('copy').onclick = () => { $('code').value = JSON.stringify(recipe()); navigator.clipboard.writeText($('code').value).then(() => note('Recipe copied.'), () => { $('code').select(); note('Copying was blocked. The recipe is selected, copy it by hand.'); }); }; $('paste').onclick = () => { let o; try { o = JSON.parse($('code').value); } catch { } if (load(o)) { note('Loaded.'); if (isSound()) play(true); } else note('That is not a recipe from here.'); };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /TEXTAREA|SELECT/.test(e.target.tagName) || e.target.type === 'text') return; const k = e.key.toLowerCase(); if (S.tab === 'engines') { if ((k === 'w' || k === 'arrowup' && e.target.type !== 'range') && !e.repeat) { e.preventDefault(); down({}); } return; } if (!isSound() || e.repeat) return; if (k === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') { e.preventDefault(); play(); } else if (k === 'n') $('next').click(); else if (k === 'z') $('undo').click(); }); addEventListener('keyup', e => { if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') up(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { off(); if (loop) quiet(); if (C) C.suspend(); } else if (C) C.resume(); });
  for (const [t, n] of TABS) { const b = el('button', { textContent: n }); b.dataset.t = t; b.onclick = () => go(t); $('tabs').append(b); }
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t !== S.tab && TABS.some(x => x[0] === t)) go(t); });

  let last = 0; const tick = now => { const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (S.tab === 'engines') { engine(dt); draw(); } else if (isSound() && (dirty || head)) { dirty = !!head; draw(); } requestAnimationFrame(tick); };
  const boot = d => { try { good(JSON.parse(localStorage.getItem(KEY))); } catch { } good(d && d.S); const h = location.hash.slice(1); if (TABS.some(x => x[0] === h)) S.tab = h; go(S.tab); requestAnimationFrame(tick); };
  const hot = window.claude && claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ S })); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  if (window.claude && claude.use) claude.use('downloads').then(d => { DL = d; needs(); }, () => { DL = null; needs(); }); else { DL = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } }; needs(); }
  window.SoundForge = { S, E, state: () => ({ C, loop, voices, pic, hist }), make, go };
}
