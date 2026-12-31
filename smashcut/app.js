import * as M from './vendor/mediabunny.js';
import { openClip, scanClip, findMoments } from './find.js';
import { planTrailer, srcAt } from './cut.js';
import { makeVideo, setGains, readSound } from './render.js';
import { renderMusic, readTrack, STYLES } from './music.js';
import { LOOKS } from './draw.js';

const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e }, KEY = 'smashcut-1';
const WORDS = ['title', 'l0', 'l1', 'l2', 'sub', 'link'], SHAPES = { wide: ['Wide 16:9', 16, 9], tall: ['Tall 9:16', 9, 16], square: ['Square', 1, 1] };
const set = { title: '', l0: '', l1: '', l2: '', sub: '', link: '', font: 'slam', accent: '#ff5a3c', style: 'siege', length: 30, shape: 'wide', fit: 'fill', trim: 0, gv: 100, mv: 100, size: 1080, fps: 30, seed: 1 };
let clips = [], moments = [], plan = null, made = null, job = null, track = null, logo = null, showAll = false, openShot = -1, saver = null, urls = [], stale = false;
const time = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), say = t => { $('note').hidden = !t; $('note').textContent = t || '' };

// ---- the browser's side of the cutting engine
const env = {
  canvas: (w, h) => globalThis.OffscreenCanvas ? new OffscreenCanvas(w, h) : el('canvas', { width: w, height: h }),
  stage(w, h) { const c = el('canvas', { width: w, height: h }); $('live').replaceChildren(c); return c },
  breathe: () => new Promise(r => setTimeout(r)),
  wrap: async s => ({ w: s.displayWidth, h: s.displayHeight, paint: (g, x, y, w, h) => s.draw(g, x, y, w, h), close: () => s.close() }),
  video(M, cv, cfg) { const source = new M.CanvasSource(cv, cfg); return { source, add: (t, d) => source.add(t, d) } },
  async aac() { const { registerAacEncoder } = await import('./vendor/aac-encoder.js'); registerAacEncoder() },
};
const small = () => { const c = el('canvas', { width: 64, height: 36 }); return { ctx: c.getContext('2d', { willReadFrequently: true }), paint: (g, s, x, y, w, h) => s.draw(g, x, y, w, h) } };
const able = 'VideoEncoder' in globalThis && 'VideoDecoder' in globalThis;

// ---- one long job at a time, always with a way out
async function run(text, live, fn) {
  if (job) return; const ac = job = new AbortController(); let lock = null; $('busy').hidden = false; $('live').hidden = !live; $('vid').hidden = live; $('vid').pause(); say(''); step(text, 0); buttons();
  try { lock = await navigator.wakeLock?.request('screen').catch(() => null); return await fn(ac.signal) } catch (e) { if (e.name !== 'AbortError') { console.error(e); say('That did not work: ' + e.message + '.') } } finally { lock?.release?.().catch(() => {}); job = null; $('busy').hidden = true; $('live').hidden = true; $('vid').hidden = false; $('live').replaceChildren(); buttons() }
}
const step = (t, x) => { $('busyText').textContent = t + (x ? ' ' + Math.floor(x * 100) + '%' : ''); $('busyBar').firstChild.style.width = x * 100 + '%' };
$('stop').onclick = () => job?.abort();
function buttons() { const ok = able && moments.some(m => m.on) && !job; $('cut').disabled = !ok; $('cut').textContent = !plan ? 'Cut the trailer' : stale ? 'Update the preview' : 'Preview is up to date'; if (plan && !stale) $('cut').disabled = true; $('again').hidden = !plan; $('again').disabled = !ok; $('full').disabled = !plan || !!job; $('sSave').hidden = !plan; $('save').hidden = !made?.full }
const dirty = recut => { if (!plan) return; stale = true; made = null; if (recut) plan = null, draft(); buttons() };

// ---- clips
async function addFiles(files) {
  if (!able) return say('This browser cannot cut video. Open this page in an up-to-date Chrome or Edge.'); files = [...files]; if (!files.length) return;
  await run('Reading clips', false, async sig => {
    for (const [i, f] of files.entries()) {
      const li = el('li', {}, el('b', { textContent: f.name }), el('span', { className: 'dim', textContent: 'Reading' }), el('i')); $('clips').append(li); const line = li.children[1];
      try { const c = await openClip(M, f, f.name); c.url = URL.createObjectURL(f); await scanClip(M, c, small(), async x => { if (sig.aborted) throw new DOMException('', 'AbortError'); li.lastChild.style.width = x * 100 + '%'; step(`Looking for hits in ${f.name}`, (i + x) / files.length); await env.breathe() }); clips.push(c); c.li = li; clipRow(c) }
      catch (e) { if (e.name === 'AbortError') { li.remove(); throw e } li.lastChild.remove(); line.textContent = 'Skipped: ' + e.message }
    }
  });
  await refind();
}
function clipRow(c) {
  const li = c.li, n = () => moments.filter(m => clips[m.clip] === c && m.kind === 'hit').length, info = el('p', { className: 'dim' }); c.info = () => { info.textContent = `${time(c.dur)}, ${c.w} by ${c.h}, ${Math.round(c.fps)} frames a second, ${n()} hits found${c.a ? '' : '. No sound in this one, so it went by the picture alone'}` };
  const view = el('button', { className: 'ghost', textContent: 'Mark a hit' }), rm = el('button', { className: 'ghost', textContent: 'Remove' }); li.replaceChildren(el('b', { textContent: c.name }), view, rm, info);
  view.onclick = () => { if (c.vid) { c.vid.remove(); c.mark.remove(); c.vid = null; return } c.vid = el('video', { src: c.url, controls: true, playsInline: true }); c.mark = el('button', { className: 'btn mark', textContent: 'The hit is right here' }); li.append(c.vid, c.mark); c.mark.onclick = async () => { const t = c.vid.currentTime; if (t < .3 || t > c.dur - .5) return say('Pick a spot at least half a second from either end.'); const near = c.scan.dense.reduce((a, b) => Math.abs(b.t - t) < Math.abs((a?.t ?? 1e9) - t) ? b : a, null) || { hist: new Float32Array(24) }; const m = { clip: clips.indexOf(c), t, kind: 'hit', score: .95, x: near.x ?? .5, y: near.y ?? .5, move: 1, loud: 1, look: near, jumps: [], id: clips.indexOf(c) + ':' + t.toFixed(2) + ':u', on: true, star: true, mine: true }; moments.unshift(m); await thumbs([m]); drawMoments(); c.info(); dirty(true); say('Marked. It goes in the next cut.') } };
  rm.onclick = () => { if (job) return; URL.revokeObjectURL(c.url); li.remove(); clips = clips.filter(x => x !== c); refind() };
}
async function refind() { const mine = moments.filter(m => m.mine && clips.includes(m.c)); setGains(clips); moments = clips.length ? findMoments(clips) : []; mine.forEach(m => { m.clip = clips.indexOf(m.c); m.id = m.clip + ':' + m.t.toFixed(2) + ':u' }); moments.unshift(...mine); await thumbs(moments); $('sMoments').hidden = !moments.length; drawMoments(); clips.forEach(c => c.info()); plan = null; made = null; $('strip').hidden = true; $('shotEd').hidden = true; if (clips.length && !moments.length) say('No clear hits found. Use Mark a hit on the clip and pick them yourself.'); buttons() }
async function thumbs(ms) { for (const [i, c] of clips.entries()) { const L = ms.filter(m => m.clip === i && !m.pic).sort((a, b) => a.t - b.t); L.forEach(m => m.c = c); if (!L.length) continue; let k = 0; for await (const s of new M.VideoSampleSink(c.v).samplesAtTimestamps(L.map(m => Math.min(c.dur - .05, m.t + (m.kind === 'hit' ? .18 : 0))))) { const m = L[k++]; m.pic = el('canvas', { width: 240, height: Math.round(240 * c.h / c.w) }); if (s) { s.draw(m.pic.getContext('2d'), 0, 0, m.pic.width, m.pic.height); s.close() } } } }
const copy = p => { const c = el('canvas', { width: p.width, height: p.height }); c.getContext('2d').drawImage(p, 0, 0); return c };
function drawMoments() {
  const L = [...moments.filter(m => m.kind === 'hit').slice(0, showAll ? 999 : 12), ...moments.filter(m => m.kind === 'calm').slice(0, showAll ? 999 : 4)]; $('more').hidden = showAll || L.length === moments.length;
  $('moments').replaceChildren(...L.map(m => { const b = el('button', { ariaLabel: `${m.kind === 'hit' ? 'Hit' : 'Calm shot'} at ${time(m.t)} in ${clips[m.clip].name}` }, m.pic), s = el('button', { className: 'st', ariaLabel: 'Force this in' }); s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7z"/></svg>'; const d = el('div', { className: 'mo' }, b, s, el('p', {}, el('span', { textContent: m.mine ? 'Yours' : m.kind === 'hit' ? 'Hit' : 'Calm' }), el('span', { textContent: time(m.t) }))), show = () => { d.className = 'mo' + (m.on ? '' : ' off') + (m.star ? ' star' : ''); b.ariaPressed = m.on; s.ariaPressed = !!m.star }; show(); b.onclick = () => { m.on = !m.on; if (!m.on) m.star = false; show(); dirty(true) }; s.onclick = () => { m.star = !m.star; if (m.star) m.on = true; show(); dirty(true) }; return d }));
}
$('more').onclick = () => { showAll = true; drawMoments() };
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f) };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer?.files.length) addFiles([...e.dataTransfer.files].filter(f => /^video|matroska/.test(f.type) || /\.(mp4|mkv|mov|webm)$/i.test(f.name))) });
$('sample').onclick = async () => { const L = []; await run('Fetching the sample clips', false, async () => { const names = (await (await fetch('clips/list.json')).json()); for (const [i, n] of names.entries()) { step('Fetching the sample clips', i / names.length); L.push(new File([await (await fetch('clips/' + n)).blob()], n, { type: 'video/mp4' })) } }); if (L.length) { if (!set.title) { set.title = $('title').value = 'Realistic Ship Sim'; keep() } addFiles(L) } };

// ---- the edit
const draft = () => { plan = planTrailer({ moments, clips, style: set.style, length: set.length, lines: [set.l0, set.l1, set.l2], title: set.title, sub: set.sub, link: set.link, seed: set.seed, track }); plan.words = [set.l0, set.l1, set.l2].map(x => x.trim()); if (plan.warn.length) say(plan.warn.join(' ')); openShot = -1; $('shotEd').hidden = true; drawStrip() };
function drawStrip() {
  $('strip').hidden = false; let sec = ''; $('strip').replaceChildren(...plan.shots.map((s, i) => { const b = el('button', { className: s.type + (s.sec !== sec && i ? ' drop' : ''), ariaLabel: `Shot ${i + 1}, ${s.len.toFixed(1)} seconds` }); b.style.width = Math.max(30, s.len * 62) + 'px'; const m = moments.find(m => m.id === s.id); if (s.type === 'shot' && m?.pic) b.append(copy(m.pic)); if (s.type === 'card') b.append(s.text); if (s.over) b.append(el('em', { textContent: s.over })); if (s.type === 'end') b.append(set.title || 'End card'); if (s.sec !== sec) { sec = s.sec; const n = { open: 'Quiet', build: 'Build', drop: 'Drop', calm: 'Breath', drop2: 'Finale' }[sec]; if (n && s.type === 'shot' && !s.over) b.append(el('em', { textContent: n })) } b.classList.toggle('on', i === openShot); b.onclick = () => { openShot = openShot === i ? -1 : i; drawStrip(); drawShot(); if (made && !stale) $('vid').currentTime = s.t0 + .02 }; return b }));
}
$('vid').ontimeupdate = () => { if (!plan || !made || stale) return; const t = $('vid').currentTime; [...$('strip').children].forEach((b, i) => b.classList.toggle('now', t >= plan.shots[i].t0 && t < plan.shots[i].t0 + plan.shots[i].len)) };
let loop = 0;
function drawShot() {
  cancelAnimationFrame(loop); const s = plan?.shots[openShot], box = $('shotEd'); box.hidden = !s; if (!s) return; if (s.type !== 'shot') { box.replaceChildren(el('p', { className: 'dim', textContent: s.type === 'black' ? 'One beat of black and silence, so the drop hits harder.' : 'Change these words under Words, below.' })); return }
  const c = clips[s.clip], v = el('video', { src: c.url, muted: true, playsInline: true }), t0 = performance.now(); v.style.objectPosition = s.x * 100 + '% 50%'; const tick = () => { if (!v.isConnected) return; const u = (performance.now() - t0) / 1000 % (s.len + .4), want = srcAt(s, Math.min(u, s.len)); if (v.readyState > 1 && !v.seeking && Math.abs(v.currentTime - want) > .03) v.currentTime = want; loop = requestAnimationFrame(tick) };
  const b = (t, f) => { const e = el('button', { className: 'btn', textContent: t }); e.onclick = () => { f(); dirty(); drawStrip(); drawShot() }; return e }, move = d => { s.a = Math.max(0, Math.min(c.dur - .1 - (srcAt(s, s.len) - s.a), s.a + d)) };
  const cx = el('input', { type: 'range', min: 0, max: 100, value: s.x * 100, id: 'cropX' }); cx.oninput = () => { s.x = cx.value / 100; v.style.objectPosition = cx.value + '% 50%'; dirty() };
  const pool = moments.filter(m => m.on && m.kind === 'hit'); box.replaceChildren(v, el('div', {}, el('h3', { textContent: `${s.len.toFixed(1)} seconds of ${c.name}` }), el('div', { className: 'row' }, b('Earlier', () => move(-.2)), b('Later', () => move(.2)), b(s.slowTo < 1 ? 'Full speed' : 'Slow motion', () => { s.slowTo = s.slowTo < 1 ? 1 : c.fps >= 45 ? .4 : .62; if (s.h === null) s.h = s.hit = .06 }), b('Swap the moment', () => { const used = new Set(plan.shots.map(q => q.id)), L = pool.filter(m => !used.has(m.id)), at = pool.findIndex(m => m.id === s.id), m = L[0] || pool[(at + 1) % pool.length]; if (!m) return; const h = s.hit ?? Math.min(.06, s.len); Object.assign(s, { clip: m.clip, id: m.id, x: m.x, y: m.y, hit: h, h, rate: 1, slowTo: 1, power: Math.min(1, m.score) }); s.a = Math.max(0, Math.min(clips[m.clip].dur - s.len - .1, m.t - h * 1)) })), el('label', { className: 'slide' }, 'Look left or right', el('span'), cx))); loop = requestAnimationFrame(tick);
}
const look = () => ({ font: set.font, accent: set.accent, fit: set.fit, trim: set.trim / 100, logo });
async function render(full) {
  const [, a, b] = SHAPES[set.shape], q = full ? set.size : 360, W = a >= b ? Math.round(q * a / b / 2) * 2 : q, H = a >= b ? q : Math.round(q * b / a / 2) * 2, fps = full ? set.fps : 30, px = W * H * fps, words = full ? 'Making the full video' : 'Cutting the preview'; await Promise.all(['slam', 'blade', 'wide', 'epic'].map(k => { const f = LOOKS[k]; return document.fonts.load(`${f.slant || 'normal'} ${f.weight} 40px "${f.font}"`) })); await document.fonts.load('600 40px "Barlow Condensed"');
  const r = await run(words, true, sig => makeVideo(M, env, { plan, clips, W, H, fps, look: look(), bitrate: Math.round(px * (full ? .2 : .25)), gameVol: set.gv / 100, musicVol: set.mv / 100, track, signal: sig, onStep: (k, x) => step(k === 'sound' ? 'Writing the music' : words, k === 'sound' ? x * .15 : .15 + x * .85) })); if (!r) return;
  const blob = new Blob([r.buffer], { type: r.mime }), url = URL.createObjectURL(blob); urls.push(url); while (urls.length > 2) URL.revokeObjectURL(urls.shift()); made = { blob, full, r, W, H, fps }; stale = false; $('vid').src = url; $('vid').loop = false; $('cap').textContent = `${full ? 'Finished video' : 'Preview'}: ${plan.dur.toFixed(0)} seconds, ${W} by ${H}${full ? `, ${(blob.size / 1e6).toFixed(0)} MB` : ''}${r.audio === 'opus' ? '. Its sound is Opus, which a few older apps cannot play' : ''}`; buttons(); if (plan.warn.length) say(plan.warn.join(' ')); $('vid').play().catch(() => {}); $('stage').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
$('cut').onclick = () => { if (!plan) draft(); render(false) };
$('again').onclick = () => { set.seed++; keep(); draft(); render(false) };
$('full').onclick = () => render(true);
$('save').onclick = async () => { const name = (set.title || 'trailer').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') + `-${made.W}x${made.H}.mp4`; if (saver) { try { await saver.save({ filename: name, data: made.blob }); say('Saved as ' + name + '.') } catch (e) { say(e.code === 'declined' ? 'Not saved. Press Save again when you want it.' : e.code === 'host_unavailable' ? 'This app cannot save files. Open this page in Chrome and make the video there.' : 'Saving did not work here (' + (e.code || e.message) + '). Open this page in Chrome and try there.') } return } const a = el('a', { href: URL.createObjectURL(made.blob), download: name }); document.body.append(a); a.click(); a.remove(); say(globalThis.claude ? 'If no download appeared, open this page in Chrome and save it there.' : 'Saved as ' + name + ' in your downloads.') };

// ---- settings
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(set)) } catch {} };
function pick(box, items, k, after) { const b = $(box); b.replaceChildren(...items.map(([v, label, x]) => { const e = el('button', { textContent: label }); e.setAttribute('role', 'radio'); e.dataset.v = v; if (x) x(e); e.onclick = () => { set[k] = v; show(); keep(); after?.() }; return e })); const show = () => [...b.children].forEach(e => e.setAttribute('aria-checked', String(set[k]) === e.dataset.v)); show(); return show }
let shows = [];
function build() {
  shows = [pick('fonts', Object.entries(LOOKS).map(([k, f]) => [k, f.name, e => { e.style.fontFamily = `"${f.font}"`; e.style.fontWeight = f.weight; e.style.fontStyle = f.slant || 'normal'; if (k === 'wide') e.style.fontSize = '16px' }]), 'font', () => dirty()),
    pick('accents', [['#ff5a3c', 'coral'], ['#ffd23c', 'yellow'], ['#39e08a', 'green'], ['#3cc8ff', 'blue'], ['#b46bff', 'violet'], ['#ff3c8e', 'pink']].map(([c, n]) => [c, '', e => { e.style.setProperty('--c', c); e.ariaLabel = n }]), 'accent', () => { $('accent').value = set.accent; dirty() }),
    pick('lengths', [15, 30, 45, 60].map(n => [n, n + ' seconds']), 'length', () => dirty(true)), pick('shapes', Object.entries(SHAPES).map(([k, s]) => [k, s[0]]), 'shape', () => dirty()), pick('fits', [['fill', 'Fill the frame'], ['fit', 'Show the whole picture']], 'fit', () => dirty()),
    pick('sizes', [[720, '720p'], [1080, '1080p'], [1440, '1440p']], 'size', () => { made = null; note(); buttons() }), pick('rates', [[30, '30 frames'], [60, '60 frames']], 'fps', () => { made = null; note(); buttons() })];
  $('styles').replaceChildren(...Object.entries(STYLES).map(([k, s]) => { const r = el('button', { }, el('b', { textContent: s.name }), s.note), h = el('button', { className: 'hear', textContent: 'Hear it' }); r.setAttribute('role', 'radio'); r.dataset.v = k; r.onclick = () => { set.style = k; track = null; $('trackName').textContent = ''; styles(); keep(); dirty(true) }; h.ariaLabel = 'Hear ' + s.name; h.onclick = () => hear(k, h); return el('div', {}, r, h) })); styles();
  for (const k of WORDS) { $(k).value = set[k]; $(k).oninput = () => { const had = !!set[k].trim(); set[k] = $(k).value; keep(); if (!plan) return; const now = !!set[k].trim(), i = +k[1]; if (k[0] === 'l' && k !== 'link') { if (had && now) { const old = plan.words[i], c = plan.shots.find(s => s.type === 'card' ? s.text === old : s.over === old); if (c) { if (c.over) c.over = set[k].trim(); else c.text = set[k].trim(); plan.words[i] = set[k].trim() } dirty(); drawStrip() } else dirty(true) } else if (k !== 'title' && had !== now) dirty(true); else { const e = plan.shots.at(-1); e.title = set.title; e.sub = set.sub; e.link = set.link; dirty(); drawStrip() } } }
  for (const [k, o] of [['trim', 'trimO'], ['gv', 'gvO'], ['mv', 'mvO']]) { const f = () => $(o).textContent = set[k] + '%'; $(k).value = set[k]; f(); $(k).oninput = () => { set[k] = +$(k).value; f(); keep(); dirty() } } $('accent').value = set.accent; $('accent').oninput = () => { set.accent = $('accent').value; shows[1](); keep(); dirty() }; note();
}
const styles = () => document.querySelectorAll('#styles [role=radio]').forEach(e => e.setAttribute('aria-checked', !track && e.dataset.v === set.style)), note = () => { $('sizeNote').textContent = '1080p at 30 frames suits YouTube, TikTok, itch.io and your own sites. Go higher only if your recordings are that sharp.' };
let ac = null, playing = null;
async function hear(k, b) { ac ||= new AudioContext(); ac.resume(); if (playing) { playing.src.stop(); playing.b.textContent = 'Hear it'; const same = playing.b === b; playing = null; if (same) return } b.textContent = 'Wait'; const B = 60 / STYLES[k].bpm, u = STYLES[k].bpm < 125 ? 4 : 8, m = await renderMusic({ style: k, bpm: STYLES[k].bpm, seed: set.seed, beats: u * 4, sec: [{ k: 'build', b0: 0, b1: u, gap: u / 4 }, { k: 'drop', b0: u, b1: u * 3 }, { k: 'end', b0: u * 3, b1: u * 4 }] }), buf = ac.createBuffer(2, m.ch[0].length, m.sr); m.ch.forEach((c, i) => buf.copyToChannel(c, i)); const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start(); b.textContent = 'Stop'; playing = { src, b }; src.onended = () => { if (playing?.src === src) { playing = null; b.textContent = 'Hear it' } } }
$('track').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('trackName').textContent = 'Listening to ' + f.name; try { const inp = new M.Input({ source: new M.BlobSource(f), formats: M.ALL_FORMATS }), a = await inp.getPrimaryAudioTrack(); if (!a || !await a.canDecode()) throw new Error('this browser cannot read it'); const d = Math.min(420, await a.computeDuration()), ch = await readSound(M, a, 0, d); track = { ch, ...readTrack(ch, 48000), name: f.name }; $('trackName').textContent = `${f.name}: ${Math.round(track.bpm)} beats a minute, drop at ${time(track.drop)}. Make sure you may use it.`; styles(); dirty(true) } catch (x) { track = null; $('trackName').textContent = 'Could not use that track: ' + x.message; styles() } };
$('logo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { logo = await createImageBitmap(f); $('noLogo').hidden = false; dirty() } catch { say('That picture could not be opened.') } }; $('noLogo').onclick = () => { logo = null; $('noLogo').hidden = true; dirty() };
document.querySelectorAll('label.btn').forEach(l => l.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $(l.htmlFor).click() } });

const boot = d => { let old = null; try { old = JSON.parse(localStorage.getItem(KEY)) } catch {} for (const o of [old, d?.set]) if (o) for (const k in set) if (typeof o[k] === typeof set[k]) set[k] = o[k]; build(); buttons(); if (!able) say('This browser cannot cut video. Open this page in an up-to-date Chrome or Edge.') };
globalThis.claude?.hot?.snapshot?.(() => ({ set })); globalThis.claude?.hot?.ready ? claude.hot.ready(boot) : boot();
if (globalThis.claude?.use) claude.use('downloads').then(d => { saver = d }).catch(() => {});
if (globalThis.EXAMPLE !== null) { $('vid').src = globalThis.EXAMPLE || 'clips/example.mp4'; $('cap').textContent = 'Example: cut by this page’s own code from real Realistic Ship Sim gameplay, game sound included.' } else { $('sample').hidden = true; $('cap').textContent = 'Add clips to start. Everything stays on this computer.' }
