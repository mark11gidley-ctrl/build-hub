// Plan in, video file out. The preview and the final export both come through here, so what you see is what you save.
import { Painter, prep } from './draw.js';
import { srcAt } from './cut.js';
import { renderMusic, master } from './music.js';
const SR = 48000;

// reads a stretch of a clip's sound as stereo at 48 kHz
export async function readSound(M, track, a, b, tick) {
  const n = Math.max(1, Math.ceil((b - a) * SR)), L = new Float32Array(n), R = new Float32Array(n), sink = new M.AudioSampleSink(track);
  for await (const s of sink.samples(Math.max(0, a), b)) {
    const m = s.numberOfFrames, x = new Float32Array(m), y = new Float32Array(m), k = s.sampleRate / SR, o = (s.timestamp - a) * SR; s.copyTo(x, { planeIndex: 0, format: 'f32-planar' }); if (s.numberOfChannels > 1) s.copyTo(y, { planeIndex: 1, format: 'f32-planar' }); else y.set(x); const t = s.timestamp; s.close();
    for (let i = Math.max(0, Math.ceil(o)), e = Math.min(n, o + m / k); i < e; i++) { const p = (i - o) * k, j = p | 0, f = p - j, q = Math.min(m - 1, j + 1); L[i] = x[j] + (x[q] - x[j]) * f; R[i] = y[j] + (y[q] - y[j]) * f } if (tick) await tick(t);
  } return [L, R];
}

const LEVEL = { open: .95, build: .5, drop: .66, calm: .85, drop2: .66, end: .22 };

// music, the game's own sound under every shot, and room made for the big hits
export async function mixSound(M, { plan, clips, gameVol = 1, musicVol = 1, track }, tick = async () => {}) {
  const N = Math.ceil(plan.dur * SR), mix = [new Float32Array(N), new Float32Array(N)], duck = new Float32Array(N).fill(1), pl = { ...plan, tail: .1 };
  const mus = await renderMusic(track ? { ...pl, style: 'fx' } : pl, { sr: SR, tick: x => tick(x * .6) }), T = b => b * plan.B; let own = null;
  if (track) { const drop = T(plan.sec.find(s => s.k === 'drop').b0), off = Math.max(0, track.drop - drop), lead = Math.max(0, drop - track.drop); own = { a: [0, 1].map(c => (track.ch[c] || track.ch[0])), off: Math.round(off * SR), lead: Math.round(lead * SR) }; const p = Math.max(...[0, .3, .5, .7, .9].map(q => { let e = 0, i0 = Math.round(track.drop * SR + q * SR), n = 0; for (let i = i0; i < i0 + 9600 && i < own.a[0].length; i++) { e += own.a[0][i] ** 2; n++ } return n ? Math.sqrt(e / n) : 0 })); own.g = p > .01 ? .2 / p : 1 }
  let i = 0; for (const s of plan.shots) {
    i++; const v = s.type === 'end' ? s.bg && { clip: s.bg.clip, at: u => s.bg.a + u * s.bg.rate } : s.type === 'shot' ? { clip: s.clip, at: u => srcAt(s, u) } : null; if (!v) continue; const c = clips[v.clip]; if (!c.a) continue;
    const ring = Math.min(.28, plan.dur - s.t0 - s.len), len = s.len + Math.max(0, ring), a = v.at(0), b = Math.min(c.dur, v.at(len) + .05), snd = await readSound(M, c.a, a, b), n = Math.min(Math.round(len * SR), N - Math.round(s.t0 * SR)), o = Math.round(s.t0 * SR), body = s.len * SR, g0 = LEVEL[s.sec] * gameVol * (c.gain || 1);
    // slowed pictures drag their sound down with them, as film does
    for (let k = 0; k < n; k++) { const p = (v.at(k / SR) - a) * SR, j = p | 0, f = p - j; if (j + 1 >= snd[0].length) break; const e = Math.min(1, k / 240) * (k > body ? Math.pow(1 - (k - body) / (n - body + 1), 2) : 1), h = s.hit !== null && s.hit !== undefined ? k / SR - s.hit : -1, g = g0 * e * (h >= 0 ? 1 + .5 * s.power * Math.exp(-h * 5) : 1); mix[0][o + k] += (snd[0][j] + (snd[0][j + 1] - snd[0][j]) * f) * g; mix[1][o + k] += (snd[1][j] + (snd[1][j + 1] - snd[1][j]) * f) * g }
    if (s.type === 'shot' && s.hit !== null && s.power > .4) { const h = Math.round((s.t0 + s.hit) * SR); for (let k = 0; k < .4 * SR && h + k < N; k++) duck[h + k] = Math.min(duck[h + k], 1 - .42 * s.power * Math.pow(1 - k / (.4 * SR), 1.5)) } await tick(.6 + .35 * i / plan.shots.length);
  }
  const gap = plan.shots.find(s => s.type === 'black' && s.sec === 'build'), quiet = t => gap && t >= gap.t0 && t < gap.t0 + gap.len;
  for (let c = 0; c < 2; c++) for (let k = 0; k < N; k++) { let m = mus.ch[c][k] || 0; if (own) { const j = k - own.lead + own.off; const t = k / SR; m = m * .5 + (j >= 0 ? (own.a[c][j] || 0) * own.g * (k < .4 * SR + own.lead ? (k - own.lead) / (.4 * SR) : 1) * (quiet(t) ? .04 : 1) * Math.min(1, (plan.dur - t) / 1.6) : 0) } mix[c][k] += m * duck[k] * musicVol }
  master(mix, SR, .2); const f = Math.round(.5 * SR); for (let c = 0; c < 2; c++) for (let k = 0; k < f; k++) mix[c][N - 1 - k] *= k / f; await tick(1); return mix;
}

// loudness of a clip, so a quiet phone recording sits level with a loud one
export function setGains(clips) { for (const c of clips) { if (!c.scan?.snd) { c.gain = 1; continue } const a = Float32Array.from(c.scan.snd.full).sort(), p = a[Math.floor(a.length * .9)] || 0; c.gain = p > .002 ? Math.min(5, .17 / p) : 1 } }

// env: {canvas(w,h), wrap(sample) -> {w,h,paint,close}, video(M,canvas,cfg) -> {source, add(t,d)}, aac(M)}
export async function makeVideo(M, env, { plan, clips, W, H, fps = 30, look, bitrate, gameVol, musicVol, track, onStep = () => {}, signal, sound }) {
  prep(plan); const stop = () => { if (signal?.aborted) throw new DOMException('stopped', 'AbortError') };
  const mix = sound || await mixSound(M, { plan, clips, gameVol, musicVol, track }, async x => { stop(); onStep('sound', x); await env.breathe() });
  const target = new M.BufferTarget(), output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), cv = env.stage ? env.stage(W, H) : env.canvas(W, H), ctx = cv.getContext('2d', { alpha: false }), P = new Painter(W, H, look, env.canvas);
  const codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate }); if (!codec) throw new Error('this browser cannot make video files'); let ac = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 }) ? 'aac' : null; if (!ac && env.aac) { await env.aac(M); ac = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 }) ? 'aac' : null } ac ||= 'opus';
  const vid = env.video(M, cv, { codec, bitrate, keyFrameInterval: 2, latencyMode: 'quality' }), aud = new M.AudioSampleSource({ codec: ac, bitrate: 192000 }); output.addVideoTrack(vid.source, { frameRate: fps }); output.addAudioTrack(aud);
  const F = Math.round(plan.dur * fps), sinks = clips.map(c => new M.VideoSampleSink(c.v)); let fed = 0;
  const feed = async upTo => { while (fed < mix[0].length && fed / SR < upTo) { const n = Math.min(SR / 2, mix[0].length - fed), d = new Float32Array(n * 2); d.set(mix[0].subarray(fed, fed + n), 0); d.set(mix[1].subarray(fed, fed + n), n); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: fed / SR }); await aud.add(s); s.close(); fed += n } };
  try {
    await output.start(); let f = 0;
    for (const s of plan.shots) {
      const last = Math.min(F, Math.round((s.t0 + s.len) * fps)), from = f, src = s.type === 'shot' ? [s.clip, u => srcAt(s, u)] : s.type === 'end' && s.bg ? [s.bg.clip, u => s.bg.a + u * s.bg.rate] : null, ts = []; for (let k = f; k < last; k++) ts.push(src ? Math.max(0, Math.min(clips[src[0]].dur - .03, src[1](k / fps - s.t0 + .25 / fps))) : 0);
      const it = src && ts.length ? sinks[src[0]].samplesAtTimestamps(ts)[Symbol.asyncIterator]() : null; let hold = null;
      try { for (; f < last; f++) { stop(); if (it) { const r = await it.next(); if (r.value) { hold?.close(); hold = await env.wrap(r.value) } } P.frame(ctx, plan, f / fps, hold); await vid.add(f / fps, 1 / fps); if (f % 15 === 0) { await feed(f / fps + 1); onStep('picture', f / F, f - from === 0 ? s : null); await env.breathe() } } } finally { hold?.close(); await it?.return?.() }
    }
    await feed(1e9); await output.finalize(); onStep('picture', 1); return { buffer: target.buffer, codec, audio: ac, mime: 'video/mp4' };
  } catch (e) { await output.cancel().catch(() => {}); throw e }
}
