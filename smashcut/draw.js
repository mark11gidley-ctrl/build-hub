// Paints one finished frame: the footage and its camera moves, the hit effects, the bars, the words.
import { rng } from './music.js';
export const LOOKS = {
  slam:  { name: 'Slam',  font: 'Anton', weight: 400, up: 1 },
  blade: { name: 'Blade', font: 'Barlow Condensed', weight: 800, slant: 'italic', up: 1 },
  wide:  { name: 'Wide',  font: 'Michroma', weight: 400, up: 1 },
  epic:  { name: 'Epic',  font: 'Cinzel', weight: 700, up: 0 },
};
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, out3 = x => 1 - Math.pow(1 - clamp(x), 3), out5 = x => 1 - Math.pow(1 - clamp(x), 5), BONE = '#f4f0e8';

// white flashes are kept at least .4 s apart, so there are never three in a second
export function prep(plan) { let last = -9; for (const s of plan.shots) { s.flash = false; if (s.type === 'shot' && s.hit !== null && s.power > .42) { const t = s.t0 + s.hit; if (t - last > .4) { s.flash = true; last = t } } } return plan }

export class Painter {
  // look: {font:'slam', accent:'#ff4a2b', fit:'fill'|'fit', trim:0..0.2, logo}
  constructor(W, H, look, makeCanvas) { Object.assign(this, { W, H, look, mk: makeCanvas }); this.tall = H > W; this.f = LOOKS[look.font] || LOOKS.slam; const r = rng(9); this.noise = Array.from({ length: 64 }, () => r() * 2 - 1); this.fits = {} }
  tmp(k, w = this.W, h = this.H) { const c = this['_' + k]; return c && c.width === w && c.height === h ? c : (this['_' + k] = this.mk(w, h)) }

  frame(ctx, plan, t, img) {
    const { W, H } = this, s = plan.shots.findLast(s => s.t0 <= t + 1e-6) || plan.shots[0], u = t - s.t0, i = plan.shots.indexOf(s), prev = plan.shots[i - 1];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (s.type === 'shot' && img) this.shot(ctx, s, u, img, plan, prev);
    if (s.type === 'end') this.end(ctx, s, u, img, plan);
    if (s.type === 'card') this.card(ctx, s, u, plan);
    this.bars(ctx, plan, s, u, t);
  }

  footage(ctx, img, { zoom = 1, x = .5, y = .5, dx = 0, dy = 0, hid = 0 }) {
    const { W, H, look } = this, k = 1 / (1 - 2 * (look.trim || 0)), iw = img.w, ih = img.h;
    if (look.fit === 'fit' && Math.abs(iw / ih - W / H) > .05) {   // whole picture, with a soft copy of itself behind
      const b = this.tmp('blur', 24, Math.max(8, Math.round(24 * H / W))), g = b.getContext('2d'), q = Math.max(b.width / iw, b.height / ih); img.paint(g, (b.width - iw * q) / 2, (b.height - ih * q) / 2, iw * q, ih * q);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(b, -W * .03, -H * .03, W * 1.06, H * 1.06); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, 0, W, H);
      const s = Math.min(W / iw, H / ih) * k * zoom, w = iw * s, h = ih * s, bw = Math.min(W, iw * Math.min(W / iw, H / ih)), bh = Math.min(H, ih * Math.min(W / iw, H / ih)) * (this.tall ? Math.min(1.35, k * zoom) : 1);
      ctx.save(); ctx.beginPath(); ctx.rect((W - bw) / 2, (H - bh) / 2, bw, bh); ctx.clip(); img.paint(ctx, W / 2 - w * .5 - (x - .5) * (w - bw) + dx, H / 2 - h * .5 - (y - .5) * (h - bh) + dy, w, h); ctx.restore(); return;
    }
    const s = Math.max(W / iw, H / ih) * k * zoom, w = iw * s, h = ih * s, m = (k - 1) / (2 * k);   // m: the trimmed edge stays out of frame
    const at = (want, lo, hi, d) => { const a = Math.min(Math.abs(d), (hi - lo) / 2); return clamp(want, lo + a, hi - a) - clamp(d, -a, a) }, px = at(w * x - W / 2, w * m, w * (1 - m) - W, dx), py = at(h * y - H / 2, h * m - hid, h * (1 - m) - H + hid, dy);   // hid: how much the cinema bars cover, so the picture may slide under them. A shake never shows the edge
    img.paint(ctx, -px, -py, w, h);
  }

  shot(ctx, s, u, img, plan, prev) {
    const { W, H } = this, x = u / s.len, big = s.sec === 'drop' || s.sec === 'drop2', near = s.hit === null ? -1 : u - s.hit, p = s.power || 0, kick = near >= 0 ? p * Math.exp(-near * 9) : 0;
    let z = s.zoom || 1, X = s.x ?? .5, Y = s.y ?? .5; X = .5 + (X - .5) * (this.tall ? 1 : .8); const go = s.sec === 'open' || s.sec === 'calm' ? .07 : .05 + .05 * big;
    if (s.move === 'push') z *= 1 + go * x; if (s.move === 'pull') z *= 1 + go * (1 - x); if (s.move === 'left') { z *= 1 + go; X += .05 * (.5 - x) } if (s.move === 'right') { z *= 1 + go; X -= .05 * (.5 - x) }
    if (big && near < 0) z *= 1.045 * (1 - .6 * out3(u / .16)) + .045 * .6 * out3(u / .16) + (1 - 1.045) * 0;   // each cut in the drop lands with a small shove
    z *= 1 + .09 * kick; const amp = kick * W * .011, n = this.noise, f = Math.floor(u * 30), dx = amp * n[(f * 7) & 63], dy = amp * n[(f * 11 + 5) & 63]; if (amp > .5) z *= 1.03;
    const quiet = s.sec === 'open' || s.sec === 'build' || s.sec === 'calm'; this.footage(ctx, img, { zoom: Math.max(1, z), x: X, y: Y, dx, dy, hid: quiet && !(s.sec === 'calm' && prev?.sec !== 'calm' && u < .3) ? this.barH() : 0 });
    if (kick > .34 && near < .14) this.split(ctx, W * .0065 * kick);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .56); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (s.flash && near >= 0 && near < .1) { ctx.fillStyle = `rgba(255,246,232,${.5 * p * (1 - near / .1)})`; ctx.fillRect(0, 0, W, H) }
    let dark = 0; if (s.first) dark = 1 - out3(u / 1.1); else if ((s.sec === 'open' || s.sec === 'calm') && prev && prev.type === 'shot') dark = .85 * (1 - out3(u / .3)); const next = plan.shots[plan.shots.indexOf(s) + 1]; if (s.sec === 'open' && next) dark = Math.max(dark, 1 - out3((s.len - u) / .22)); if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark})`; ctx.fillRect(0, 0, W, H) }
    if (s.over) { ctx.fillStyle = `rgba(4,3,6,${.58 * out3(u / .5)})`; ctx.fillRect(0, 0, W, H); if (u > .35) this.card(ctx, { ...s, text: s.over, len: s.len - .35 }, u - .35, plan) }
  }
  barH() { return this.H * (this.tall ? .06 : clamp((1 - (this.W / this.H) / 2.39) / 2, 0, .13)) }

  split(ctx, d) {   // red and blue pulled apart for a few frames, as a lens does when it is struck
    const { W, H } = this, a = this.tmp('a'), g = a.getContext('2d'), c = this.tmp('c'), q = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(ctx.canvas, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); for (const [col, o] of [['#ff0000', -d], ['#00ff00', 0], ['#0000ff', d]]) { q.globalCompositeOperation = 'copy'; q.drawImage(a, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = col; q.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c, o - d, 0, W + 2 * d, H) } ctx.globalCompositeOperation = 'source-over';
  }

  bars(ctx, plan, s, u, t) {   // cinema bars: shut for the quiet parts, blown open by the drop
    const full = this.barH() / this.H; if (full <= 0 || s.type === 'card') return; const quiet = k => k === 'open' || k === 'build' || k === 'calm', sec = plan.sec.findLast(q => q.b0 * plan.B <= t + 1e-6), i = plan.sec.indexOf(sec), into = t - sec.b0 * plan.B, was = i ? quiet(plan.sec[i - 1].k) : true, now = quiet(sec.k), a = was === now ? +now : now ? out3(into / .3) : 1 - out5(into / .22); if (a <= 0) return;
    const h = Math.round(this.H * full * a); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, this.W, h); ctx.fillRect(0, this.H - h, this.W, h);
  }

  // ---- words
  set(ctx, size) { ctx.font = `${this.f.slant || 'normal'} ${this.f.weight} ${size}px "${this.f.font}", "Arial Narrow", sans-serif`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left' }
  // breaks a line to suit the frame and finds the biggest size that fits
  fit(ctx, text, maxW, maxH, big) {
    const key = [text, maxW | 0, maxH | 0, big].join('|'); if (this.fits[key]) return this.fits[key]; const t = this.f.up ? text.toUpperCase() : text, w = t.split(/\s+/); let best = null; this.set(ctx, 100); const tr = this.track() * 100, wide = a => { let x = 0; for (const c of a) x += ctx.measureText(c).width + tr; return x - tr };
    for (let n = 1; n <= Math.min(w.length, this.tall ? 4 : 3); n++) { const target = wide(t) / n, L = [[]]; let cur = 0; for (const q of w) { const ql = wide(q + ' '); if (cur && cur + ql / 2 > target && L.length < n) { L.push([]); cur = 0 } L.at(-1).push(q); cur += ql } const mw = Math.max(...L.map(l => wide(l.join(' ')))), size = Math.min(big, 100 * maxW / mw, maxH / (n * 1.12)); if (!best || size > best.size * 1.12) best = { size, L } } return this.fits[key] = best;
  }
  track() { return { wide: .06, epic: .07, blade: .005, slam: .012 }[this.look.font] ?? .01 }
  letters(ctx, str, cx, y, size, track, each) { this.set(ctx, size); let w = 0; const a = [...str].map(c => { const q = ctx.measureText(c).width + track * size, o = { c, x: w, w: q }; w += q; return o }); w -= track * size; a.forEach((o, i) => { each ? each(o, cx - w / 2 + o.x, y, i, a.length) : ctx.fillText(o.c, cx - w / 2 + o.x, y) }); return w }

  card(ctx, s, u, plan) {
    const { W, H, look } = this, F = this.fit(ctx, s.text, W * .84, H * (this.tall ? .44 : .56), H * (this.tall ? .12 : .27) * (look.font === 'wide' ? .62 : look.font === 'epic' ? .78 : 1)), lh = F.size * 1.1, y0 = H / 2 - (F.L.length - 1) * lh / 2 + F.size * .36, n = F.L.flat().length, gone = clamp((s.len - u) / .1), every = Math.min(plan.B / (plan.B > .45 ? 2 : 1), (s.len * .45) / n); let k = 0; ctx.globalAlpha = gone;
    F.L.forEach((line, li) => {
      const y = y0 + li * lh, str = line.join(' ');
      if (look.font === 'slam') { this.set(ctx, F.size); const tr = this.track() * F.size, len = q => [...q].reduce((x, c) => x + ctx.measureText(c).width + tr, 0); let x = W / 2 - (len(str) - tr) / 2; for (const q of line) { const w = len(q), a = u - k * every; k++; if (a >= 0) { const z = 1 + .42 * Math.pow(1 - clamp(a / .11), 3), last = k === n; ctx.save(); ctx.globalAlpha = gone * clamp(a / .04 + .3); ctx.translate(x + w / 2, y - F.size * .36); ctx.scale(z, z); ctx.fillStyle = last && n > 1 ? look.accent : BONE; this.letters(ctx, q, 0, F.size * .36, F.size, this.track()); ctx.restore() } x += w + ctx.measureText(' ').width + tr } }
      else if (look.font === 'blade') { const a = out5((u - li * .09) / .34), w = this.letters(ctx, str, W / 2, y, F.size, this.track(), () => {}), l = W / 2 - w / 2 - F.size * .2, full = w + F.size * .4; ctx.save(); ctx.beginPath(); ctx.rect(l, y - F.size, full * a, F.size * 1.3); ctx.clip(); ctx.fillStyle = li === F.L.length - 1 && F.L.length > 1 ? look.accent : BONE; this.letters(ctx, str, W / 2 + (1 - a) * -F.size * .5, y, F.size, this.track()); ctx.restore(); if (a < .985) { ctx.fillStyle = look.accent; ctx.save(); ctx.transform(1, 0, -.2, 1, 0, 0); ctx.fillRect(l + full * a + y * .2 - F.size * .14, y - F.size * .86, F.size * .1, F.size); ctx.restore() } }
      else { const slow = look.font === 'epic' ? 1.3 : .9, g = out3(u / (s.len + .4)), tr = this.track() + (look.font === 'wide' ? .1 : .07) * g; ctx.fillStyle = BONE; if (look.font === 'epic') { const q = ctx.createLinearGradient(0, y - F.size * .8, 0, y + F.size * .1); q.addColorStop(0, '#fffdf6'); q.addColorStop(1, '#a89f8e'); ctx.fillStyle = q } this.letters(ctx, str, W / 2, y, F.size * .9, tr, (o, x, yy, i, m) => { ctx.globalAlpha = gone * clamp((u - .3 * Math.abs(i / m - .5) - li * .12) / (.32 * slow)); ctx.fillText(o.c, x, yy) }) }
    }); ctx.globalAlpha = 1;
  }

  end(ctx, s, u, img, plan) {
    const { W, H, look } = this; if (img) { this.footage(ctx, img, { zoom: 1.08 + .05 * u / s.len, x: .5, y: .5 }); ctx.fillStyle = `rgba(6,5,8,${.62 + .2 * out3(u / 1.2)})`; ctx.fillRect(0, 0, W, H) }
    const small = Math.min(H * .042, W * .055), has = s.sub || s.link, F = s.title ? this.fit(ctx, s.title, W * (this.tall ? .86 : .8), H * (this.tall ? .3 : .42), H * (this.tall ? .12 : .27) * (look.font === 'wide' ? .6 : look.font === 'epic' ? .7 : 1)) : null; let bottom = H * .5;
    const z = 1 + .3 * Math.pow(1 - clamp(u / .13), 3) + .03 * u / s.len, sh = Math.exp(-u * 8) * W * .008 * (u < .5), f = Math.floor(u * 30); ctx.save(); ctx.translate(W / 2 + sh * this.noise[f * 5 & 63], H * (has ? .46 : .5) + sh * this.noise[f * 3 + 9 & 63]); ctx.scale(z, z); ctx.globalAlpha = clamp(u / .05 + .2);
    if (look.logo) { const k = Math.min(W * .7 / look.logo.width, H * .42 / look.logo.height), w = look.logo.width * k, h = look.logo.height * k; ctx.drawImage(look.logo, -w / 2, -h / 2, w, h); bottom = h / 2 }
    else if (F) { const lh = F.size * 1.06, y0 = -(F.L.length - 1) * lh / 2 + F.size * .36; F.L.forEach((l, i) => { ctx.fillStyle = BONE; this.letters(ctx, l.join(' '), 0, y0 + i * lh, F.size, this.track()) }); bottom = y0 + (F.L.length - 1) * lh + F.size * .1 } ctx.restore();
    if (F && !look.logo) { const a = out5((u - .08) / .5), w = Math.min(W * .5, F.size * 2.4) * a, y = H * (has ? .46 : .5) + bottom * z + H * .03; ctx.fillStyle = look.accent; ctx.fillRect(W / 2 - w / 2, y, w, Math.max(2, H * .0055)) }
    if (has) { const a = clamp((u - s.subAt) / .25), y = H * .46 + bottom + H * .03 + small * 2.4; ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; if (s.sub) { ctx.fillStyle = BONE; ctx.font = `normal 600 ${this.shrink(ctx, s.sub, small * 1.35, W * .86)}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.fillText(s.sub, W / 2, y) } if (s.link) { ctx.fillStyle = look.accent; ctx.font = `normal 600 ${this.shrink(ctx, s.link, small * 1.15, W * .86)}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.fillText(s.link, W / 2, y + (s.sub ? small * 1.9 : 0)) } ctx.globalAlpha = 1 }
    if (u < .1) { ctx.fillStyle = `rgba(255,246,232,${.4 * (1 - u / .1)})`; ctx.fillRect(0, 0, W, H) } const left = plan.dur - (s.t0 + u); if (left < .5) { ctx.fillStyle = `rgba(0,0,0,${1 - left / .5})`; ctx.fillRect(0, 0, W, H) }
  }
  shrink(ctx, t, size, max) { ctx.font = `normal 600 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; const w = ctx.measureText(t).width; return w > max ? size * max / w : size }
}
