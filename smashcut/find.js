// Finds the moments worth cutting to. Sound says when something hit, the picture says how much moved and where.
const TW = 64, TH = 36, N = TW * TH;

// sound first: it is quick to read and lands on the hit to a hundredth of a second
async function hear(M, track, dur, tick) {
  const F = Math.ceil(dur * 100) + 2, full = new Float32Array(F), low = new Float32Array(F), sink = new M.AudioSampleSink(track); let lp = 0, buf = new Float32Array(0), seen = 0;
  for await (const s of sink.samples()) {
    const n = s.numberOfFrames, sr = s.sampleRate, k = 1 - Math.exp(-2 * Math.PI * 150 / sr); if (buf.length < n) buf = new Float32Array(n);
    const a = buf.subarray(0, n); s.copyTo(a, { planeIndex: 0, format: 'f32-planar' });
    for (let i = 0; i < n; i++) { const f = Math.floor((s.timestamp + i / sr) * 100); lp += (a[i] - lp) * k; if (f >= 0 && f < F) { full[f] += a[i] * a[i] / (sr / 100); low[f] += lp * lp / (sr / 100) } }
    const t = s.timestamp; s.close(); if (t - seen > 2) { seen = t; await tick(t / dur) }
  }
  for (let f = 0; f < F; f++) { full[f] = Math.sqrt(full[f]); low[f] = Math.sqrt(low[f]) } return { full, low };
}

// one small grey-and-colour picture of a frame
function look(env, sample) { const { ctx } = env; ctx.drawImage ? env.paint(ctx, sample, 0, 0, TW, TH) : 0; const d = ctx.getImageData(0, 0, TW, TH).data, y = new Uint8Array(N), hist = new Float32Array(24); let sum = 0, sat = 0; for (let i = 0; i < N; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; y[i] = (r * 54 + g * 183 + b * 19) >> 8; sum += y[i]; sat += Math.max(r, g, b) - Math.min(r, g, b); hist[r >> 5]++; hist[8 + (g >> 5)]++; hist[16 + (b >> 5)]++ } let dev = 0; const m = sum / N; for (let i = 0; i < N; i++) dev += Math.abs(y[i] - m);   // where the detail is: a ship on empty water, a fighter on a plain wall
  let w = 0, gx = 0, gy = 0; for (let r = 1; r < TH - 1; r++) for (let c = 1; c < TW - 1; c++) { const i = r * TW + c, g = Math.abs(y[i + 1] - y[i - 1]) + Math.abs(y[i + TW] - y[i - TW]); if (g > 22) { w += g; gx += g * c; gy += g * r } } gx = w ? (gx / w + .5) / TW : .5; gy = w ? (gy / w + .5) / TH : .5; return { y, hist, gx, gy, mean: m / 255, dev: dev / N / 255, sat: sat / N / 255 } }
// how much moved, and where. A sky that only brightens is not movement, so the shared shift is taken out
const change = (a, b) => { let s = 0, x = 0, yy = 0; const md = (a.mean - b.mean) * 255; for (let i = 0; i < N; i++) { const d = Math.abs(a.y[i] - b.y[i] - md); if (d > 6) { s += d; x += d * (i % TW); yy += d * (i / TW | 0) } } return { m: s / N / 255, x: s ? (x / s + .5) / TW : .5, y: s ? (yy / s + .5) / TH : .5 } };
const apart = (a, b) => { let s = 0; for (let i = 0; i < 24; i++) s += Math.abs(a.hist[i] - b.hist[i]); return s / (6 * N) };   // 0 same colours, 1 nothing shared
const onset = (a, f) => { let hi = 0, lo = 0; for (let k = 0; k < 5; k++) hi += a[f + k] || 0; for (let k = 4; k < 30; k++) lo += a[f - k] || 0; return Math.max(0, hi / 5 - lo / 26 * 1.15) };

export async function openClip(M, file, name) {
  const input = new M.Input({ source: file instanceof Blob ? new M.BlobSource(file) : new M.FilePathSource(file), formats: M.ALL_FORMATS }), v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
  if (!v) throw new Error('no picture in this file'); if (!await v.canDecode()) throw new Error('this browser cannot read its video format (' + (v.codec || 'unknown') + ')');
  const dur = await v.computeDuration(), st = await v.computePacketStats(120);
  return { name, file, input, v, a: a && await a.canDecode() ? a : null, dur, w: v.displayWidth, h: v.displayHeight, fps: st.averagePacketRate || 30 };
}

// env: {ctx, paint} a 64x36 canvas and a way to draw a video frame on it
export async function scanClip(M, clip, env, tick = async () => {}) {
  const S = { dense: [], still: [] }, D = clip.dur, snd = clip.a ? await hear(M, clip.a, D, x => tick(x * .25)) : null, sink = new M.VideoSampleSink(clip.v), at = snd ? .25 : 0;
  // a few whole frames across the clip: what it looks like at rest and where the picture jumps
  const pk = new M.EncodedPacketSink(clip.v), keys = []; let k = await pk.getFirstKeyPacket({ metadataOnly: true }), last = -9; while (k) { if (k.timestamp - last >= .8) { keys.push(k.timestamp); last = k.timestamp } k = await pk.getNextKeyPacket(k, { metadataOnly: true }) }
  let ks = keys.length > 90 ? keys.filter((_, i) => i % Math.ceil(keys.length / 90) === 0) : keys, i = 0; for await (const s of sink.samplesAtTimestamps(ks)) { if (s) { S.still.push({ t: s.timestamp, ...look(env, s) }); s.close() } if (++i % 6 === 0) await tick(at + .2 * i / ks.length) }
  // then the stretches that could matter, looked at twelve times a second
  const step = .5, want = []; for (let t = 0; t < D; t += step) { let sc = 0; if (snd) for (let f = Math.floor(t * 100); f < (t + step) * 100; f += 2) sc = Math.max(sc, onset(snd.full, f) + 1.5 * onset(snd.low, f)); const a = S.still.findLast(s => s.t <= t), b = S.still.find(s => s.t > t); if (a && b) sc += .25 * Math.min(1, change(a, b).m * 4) + .15 * apart(a, b); want.push([sc, t]) }
  const all = D <= 45, pick = new Set(); if (all) want.forEach((_, i) => pick.add(i)); else for (const [, t] of [...want].sort((a, b) => b[0] - a[0]).slice(0, Math.min(60, Math.ceil(D * .8)))) for (let q = -3; q <= 3; q++) { const i = Math.round(t / step) + q; if (i >= 0 && i < want.length) pick.add(i) }
  const ts = []; for (const i of [...pick].sort((a, b) => a - b)) for (let q = 0; q < 6; q++) { const t = i * step + q / 12; if (t < D - .05) ts.push(t) }
  let p = null; i = 0; for await (const s of sink.samplesAtTimestamps(ts)) { const t = ts[i++]; if (!s) continue; const l = look(env, s); s.close(); const c = p && t - p.t < .2 ? { ...change(p, l), h: apart(p, l), f: l.mean - p.mean } : { m: 0, x: .5, y: .5, h: 0, f: 0 }; const o = { t, m: c.m, x: c.x, y: c.y, h: c.h, f: c.f, mean: l.mean, gx: l.gx, gy: l.gy, dev: l.dev, sat: l.sat, hist: l.hist, y_: l.y }; S.dense.push(o); p = { t, ...l }; if (i % 24 === 0) await tick(at + .2 + (.8 - at) * i / ts.length) }
  S.snd = snd; clip.scan = S; await tick(1); return S;
}

const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0 };

// clips in, ranked moments out. kind 'hit' = something happens at t, 'calm' = worth holding on
export function findMoments(clips) {
  const out = []; let top = 1e-3; for (const c of clips) if (c.scan.snd) for (let f = 0; f < c.scan.snd.full.length; f += 3) top = Math.max(top, onset(c.scan.snd.full, f) + 1.5 * onset(c.scan.snd.low, f)); let mv = 1e-3; for (const c of clips) mv = Math.max(mv, pct(c.scan.dense.map(d => d.m), .97));
  clips.forEach((c, ci) => {
    const D = c.scan.dense, snd = c.scan.snd, jumps = [];
    for (let i = 1; i < D.length - 1; i++) { const d = D[i]; if (d.h > .42 && d.m > .12 && Math.abs(d.f) < .5) { const a = D[Math.max(0, i - 3)], b = D[Math.min(D.length - 1, i + 3)]; let bang = 0; if (snd) for (let f = Math.floor(d.t * 100) - 20; f < d.t * 100 + 5; f++) bang = Math.max(bang, onset(snd.full, f) + 1.5 * onset(snd.low, f)); if (apart(a, b) > .4 && d.f < .12 && bang < top * .12) jumps.push(d.t) } }   // the picture changed to something else: a menu, a new level. A bang or a flash is a hit, not a cut
    const free = (a, b) => !jumps.some(j => j > a && j < b), hits = [];
    for (let i = 1; i < D.length; i++) {
      const d = D[i]; let s = 0, t = d.t; if (snd) for (let f = Math.floor((d.t - .1) * 100); f < (d.t + .1) * 100; f++) { const o = onset(snd.full, f) + 1.5 * onset(snd.low, f); if (o > s) { s = o; t = f / 100 } }
      let after = 0, x = 0, y = 0, w = 0; for (let k = i; k < D.length && D[k].t < d.t + .9; k++) { after = Math.max(after, D[k].m); x += D[k].x * D[k].m; y += D[k].y * D[k].m; w += D[k].m }
      const loud = Math.sqrt(s / top), move = Math.min(1, after / mv), flash = Math.min(1, Math.max(0, d.f) * 3), big = Math.min(1, after / .3), dead = d.mean < .035 || d.dev < .015 ? .15 : 1;
      hits.push({ clip: ci, t, kind: 'hit', score: (snd ? .2 * loud + .22 * move + .3 * big + .5 * loud * Math.max(move * .6, big) + .25 * flash : .5 * move + .45 * big + .15 * flash) * dead, x: w ? .75 * x / w + .25 * d.gx : d.gx, y: w ? .6 * y / w + .4 * d.gy : d.gy, move, loud, look: d, jumps })
    }
    hits.sort((a, b) => b.score - a.score); const kept = []; for (const h of hits) { if (kept.length >= Math.min(48, Math.max(14, c.dur / 6)) || h.score < .16) break; if (h.t < .35 || h.t > c.dur - .5 || kept.some(k => Math.abs(k.t - h.t) < 1.5)) continue; kept.push(h) }
    // calm: little moving, plenty to look at, nothing hitting
    const calm = []; for (let i = 0; i < D.length; i += 6) { const a = D[i]; if (a.t + 2.6 > c.dur) break; let m = 0, n = 0, ld = 0; for (let k = i; k < D.length && D[k].t < a.t + 2.6; k++) { m += D[k].m; n++ } if (n < 24) continue; if (snd) for (let f = a.t * 100 | 0; f < (a.t + 2.6) * 100; f += 5) ld = Math.max(ld, onset(snd.full, f)); if (!free(a.t, a.t + 2.6) || a.mean < .05) continue; const mean = m / n; calm.push({ clip: ci, t: a.t + 1.3, kind: 'calm', score: Math.min(1, a.dev * 4) * .5 + Math.min(1, a.sat * 3) * .3 + (mean > .0008 ? .2 : 0) - Math.min(1, mean / mv) * .7 - Math.min(1, ld / top * 3) * .5, x: a.gx, y: a.gy, move: mean / mv, loud: 0, look: a, jumps }) }
    calm.sort((a, b) => b.score - a.score); const kc = []; for (const q of calm) { if (kc.length >= Math.max(3, Math.min(8, c.dur / 30))) break; if (kc.some(k => Math.abs(k.t - q.t) < 4) || kept.slice(0, 4).some(k => Math.abs(k.t - q.t) < 1.6)) continue; kc.push(q) }
    out.push(...kept, ...kc);
  });
  out.sort((a, b) => b.score - a.score); out.forEach((m, i) => { m.id = m.clip + ':' + m.t.toFixed(2) + ':' + m.kind[0]; m.on = true; m.rank = i }); return out;
}
export const unlike = apart;
