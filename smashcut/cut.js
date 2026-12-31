// Turns moments into an edit. Every cut sits on the beat and every hit lands on one.
import { rng, STYLES } from './music.js';
import { unlike } from './find.js';
const SHAPE = { 15: { open: .17, build: .2, drop: .4, end: .23 }, 30: { open: .16, build: .2, drop: .24, calm: .1, drop2: .16, end: .14 }, 45: { open: .14, build: .2, drop: .26, calm: .1, drop2: .18, end: .12 }, 60: { open: .13, build: .2, drop: .28, calm: .1, drop2: .2, end: .09 } };
const words = s => s.trim().split(/\s+/).filter(Boolean).length;

// o: {moments, clips, style, length, lines:[..], title, sub, link, seed, track?}
export function planTrailer(o) {
  const st = STYLES[o.style] || STYLES.siege, bpm = o.track ? o.track.bpm : st.bpm, B = 60 / bpm, R = rng((o.seed || 1) * 97 + 13), shape = SHAPE[o.length] || SHAPE[30], names = Object.keys(shape);
  // the end card gets the time it takes to read, the rest is shared out in half bars (whole bars in the fast styles)
  const unit = bpm < 125 ? 2 : 4, all = Math.round(o.length / B), endB = Math.ceil((o.sub || o.link ? 3.9 : 3.1) / B), rest = names.filter(k => k !== 'end'), share = rest.reduce((s, k) => s + shape[k], 0), len = {}; let sum = 0; for (const k of rest) { len[k] = Math.max(unit, Math.round((all - endB) * shape[k] / share / unit) * unit); sum += len[k] }
  for (const k of ['drop', 'build', 'drop2', 'open', 'drop', 'build']) { if (sum > all - endB + unit / 2 && len[k] > unit) { len[k] -= unit; sum -= unit } if (sum < all - endB - unit / 2 && len[k]) { len[k] += unit; sum += unit } } len.end = endB;
  const sec = []; let b = 0; for (const k of names) { const s = { k, b0: b, b1: b + len[k] }; if (k === 'build') s.gap = bpm > 130 ? 2 : 1; if (k === 'end' && (o.sub || o.link)) s.sub = Math.max(1, Math.round(.9 / B)); sec.push(s); b = s.b1 }
  const plan = { bpm, B, beats: b, sec, style: o.style, seed: o.seed || 1, dur: b * B, shots: [], cards: [], warn: [] };

  // ---- slots: how long each picture stays, tighter and tighter
  const snap = (s, min = .3) => { let q = Math.max(1, Math.round(s / B * 2)) / 2; while (q * B < min) q += .5; return q }, slots = [], put = (b0, len, s, x = {}) => slots.push({ b0, len, sec: s.k, ...x });
  const lines = (o.lines || []).map(s => (s || '').trim()).filter(Boolean), cardLen = t => { let q = Math.max(1, Math.ceil(Math.max(1, .5 + words(t) * .27) / B)); return q % 2 && B < .45 ? q + 1 : q };
  const fill = (s, a, e, lens, min) => { let i = 0; while (a < e - 1e-6) { let l = snap(lens(i, (a - s.b0) / (s.b1 - s.b0)), min); if (e - a - l < .5 || (e - a - l) * B < min) l = e - a; put(a, l, s); a += l; i++ } };
  for (const s of sec) {
    let a = s.b0, e = s.b1 - (s.gap || 0);
    if (s.k === 'open') { const c = lines[0] ? cardLen(lines[0]) : 0, room = (e - a - c) * B; const n = Math.max(1, Math.round(room / 2.7)), l = Math.max(1, Math.round((e - a - c) / n)); for (let i = 0; i < n; i++) { const L = i === n - 1 ? e - c - a : l; put(a, L, s, { calm: 1, first: !i }); a += L } if (c) { put(a, c, s, { card: lines[0] }) } }
    else if (s.k === 'build') { const c = lines[1] ? cardLen(lines[1]) : 0, from = 1.75, mid = s.b0 + Math.max(1, Math.round((e - s.b0 - c) * .5)); let hole = c ? [mid, mid + c] : null; const len = (i, x) => from * Math.pow(.24, x); if (hole && hole[1] <= e - 1) { fill(s, a, hole[0], len, .34); put(hole[0], c, s, { card: lines[1] }); fill(s, hole[1], e, (i, x) => len(i, x * 1.05), .34) } else { if (hole) plan.warn.push('Line 2 did not fit. It needs a longer trailer.'); fill(s, a, e, len, .34) } put(e, s.gap, s, { black: 1 }) }
    else if (s.k === 'drop') { const L = [1.45, .62, .62, 1.05, .42, .42, .84, .62, 1.1, .36, .36, .7]; fill(s, a, e, i => L[i % L.length] * (i ? .9 + R() * .25 : 1), .34) }
    else if (s.k === 'calm') put(a, e - a, s, { calm: 1, slow: 1, over: lines[2] || '' }) /* the third line rides on a slow shot, not on black */
    else if (s.k === 'drop2') { const last = Math.max(snap(1.15), 1); fill(s, a, e - last, (i, x) => [.62, .4, .4, .52, .33, .33][i % 6] * (1 - .25 * x), .28); put(e - last, last, s, { last: 1 }) }
    else put(a, e - a, s, { end: 1 });
  }
  slots.sort((x, y) => x.b0 - y.b0);

  // ---- casting: which moment goes in which slot
  const hits = o.moments.filter(m => m.on && m.kind === 'hit').map(m => ({ ...m, score: m.score + (m.star ? 1 : 0) })).sort((a, b) => b.score - a.score), calms = o.moments.filter(m => m.on && m.kind === 'calm'), used = [];
  const over = (c, a, b) => used.some(u => u.clip === c && Math.min(b, u.b) - Math.max(a, u.a) > .12), clean = (m, a, b) => !m.jumps.some(j => j > a && j < b);
  const cast = (slot, i, prev) => {
    const sl = slot.len * B, calm = slot.calm; let best = null; const pool = calm ? [...calms, ...hits] : [...hits, ...(hits.length < 5 ? calms : [])];
    for (const m of pool) for (const v of calm ? [0] : [0, 1, 2]) {
      const c = o.clips[m.clip], can = c.fps >= 45 ? .4 : .62;   // how far it can be slowed before it stutters
      // where in the shot the hit falls: long shots build to it, short ones start on it
      let hitAt = calm ? null : i === hero ? .035 : sl > .9 ? Math.round(sl / B * .4) * B || sl * .4 : .06, rate = 1, slowTo = 1; if (m.kind === 'hit' && calm) hitAt = sl + .5;
      if (v === 1) { if (hitAt === null || m.score < .3) continue; hitAt = Math.min(hitAt, .06) - (.5 + sl * .4) }   // the aftermath
      if (v === 2) { if (slot.sec !== 'build') continue; hitAt = sl + .12 }   // the breath before
      if (calm) rate = slot.slow ? (c.fps >= 45 ? .6 : .8) : m.move < .05 ? 1.35 : 1; else if (!v && sl > .8 && m.score > .45) slowTo = can; else if (m.move < .25 || v) rate = 1.3;
      const src = (a, u) => a + curve(u, hitAt, rate, slowTo, sl), t0 = hitAt === null ? m.t - sl * rate / 2 : m.t - curve(Math.max(0, hitAt), hitAt, rate, slowTo, sl) - Math.min(0, hitAt), t1 = src(t0, sl);
      if (t0 < 0 || t1 > c.dur - .04 || over(m.clip, t0, t1) || !clean(m, t0, t1)) continue;
      let s = m.score * (slot.first || slot.calm ? .6 : 1) + (calm ? (m.kind === 'calm' ? 1 + (m.star ? 1.5 : 0) : -.4) : 0) - (v === 1 ? .22 : v === 2 ? .1 : 0) + R() * .1;
      if (slot.sec === 'build') s -= Math.abs(m.score - (.25 + .45 * (slot.b0 - sec[1].b0) / (sec[1].b1 - sec[1].b0))) * 1.2; if (i === hero && m === hits[0] && !v) s += 3; for (const [h, at] of [[hits[0], hero], [hits[1], last]]) if (h && at >= 0 && i < at && m.clip === h.clip && m !== h && t1 > h.t && t0 < h.t + 12) s -= at === hero ? 2 : 1;   /* nothing gives the big ones away early */ if (slot.last && m === hits[1] && !v) s += 2.5; if (m === hits[0] && i !== hero && !used.hero) s -= 2; if (m === hits[1] && !slot.last && lastSlot) s -= 1.4;
      if (prev) { if (prev.clip === m.clip) s -= .45; s += .3 * unlike(prev.look, m.look) } for (const u of used) if (u.id === m.id) s -= .35; const plays = used.filter(u => u.clip === m.clip).length; s -= .05 * plays;
      if (!best || s > best.s) best = { s, m, a: t0, b: t1, hitAt: v ? null : hitAt, rate, slowTo, v, h: hitAt };
    } return best;
  };
  const hero = slots.findIndex(s => s.sec === 'drop'), last = slots.findIndex(s => s.last), lastSlot = last >= 0, order = slots.map((s, i) => i).filter(i => !slots[i].card && !slots[i].black && !slots[i].end).sort((a, b) => (b === hero) - (a === hero) || !!slots[b].last - !!slots[a].last || !!slots[b].calm - !!slots[a].calm || a - b), got = {}; let lost = 0;
  for (const i of order) { const c = cast(slots[i], i, got[i - 1]?.m || got[i - 2]?.m); if (!c) { lost++; continue } got[i] = c; if (i === hero) used.hero = 1; used.push({ clip: c.m.clip, a: c.a, b: c.b, id: c.m.id }) }

  slots.forEach((s, i) => {
    const t0 = s.b0 * B, len = s.len * B, base = { t0, len, b0: s.b0, beats: s.len, sec: s.sec };
    if (s.card) { plan.shots.push({ ...base, type: 'card', text: s.card }); plan.cards.push(s.b0); return } if (s.black) { plan.shots.push({ ...base, type: 'black' }); return }
    if (s.end) { const m = calms.find(m => m.score > .1) || calms[0] || hits[0]; plan.shots.push({ ...base, type: 'end', title: o.title || '', sub: o.sub || '', link: o.link || '', subAt: (sec.at(-1).sub || 0) * B, bg: m ? { clip: m.clip, a: Math.max(0, m.t - 1.2), rate: .5, y: m.y } : null }); return }
    const g = got[i]; if (!g && s.over) { plan.shots.push({ ...base, type: 'card', text: s.over }); return } if (!g) { const p = plan.shots.at(-1); if (p && p.type === 'shot') { grow(p, len, o.clips[p.clip].dur); return } plan.shots.push({ ...base, type: 'black' }); return }   // not enough footage: hold the last picture
    const m = g.m, big = s.sec === 'drop' || s.sec === 'drop2'; plan.shots.push({ ...base, type: 'shot', clip: m.clip, id: m.id, a: g.a, h: g.h, rate: g.rate, slowTo: g.slowTo, hit: g.hitAt, power: g.hitAt === null ? 0 : Math.min(1, m.score), x: m.x, y: m.y, move: ['push', 'pull', 'left', 'right'][Math.floor(R() * 4)], zoom: s.calm ? 1 : [1, 1.12, 1.28][Math.floor(R() * 3)] * (big && g.v === 1 ? 1.1 : 1), first: s.first, over: s.over || '' });
  });
  const real = plan.shots.filter(s => s.type === 'shot').length; if (lost > 1) plan.warn.push(`Only ${real} different shots fit. Another clip, or a shorter length, would keep it moving.`); return plan;
}
const grow = (p, len, dur) => { p.len += len; p.beats += len / (p.len / p.beats || 1); const end = p.a + curve(p.len, p.h, p.rate, p.slowTo, p.len); if (end > dur - .05) p.rate *= Math.max(.3, (dur - .05 - p.a) / (end - p.a)) };

// seconds of the clip used after u seconds of the shot: normal speed in, slow just after the hit, then back up
export function curve(u, hitAt, rate, slowTo, len) { if (slowTo >= 1 || hitAt === null || hitAt < 0) return u * rate; if (u <= hitAt) return u * rate * 1.12; const d = u - hitAt, hold = (len - hitAt) * .62, back = Math.max(0, d - hold); return hitAt * rate * 1.12 + Math.min(d, hold) * slowTo + back * (slowTo + 1) / 2 }
export const srcAt = (s, u) => s.a + curve(Math.max(0, u), s.h, s.rate, s.slowTo, s.len);
export const shotAt = (plan, t) => { let r = plan.shots[0]; for (const s of plan.shots) { if (s.t0 <= t + 1e-6) r = s; else break } return r };
