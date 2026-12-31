'use strict';
// Plays a Sound forge pack in any web game. No other library needed.
//   const kit = new ForgeKit(audioContext, { base: 'sounds/' });   // make the context on the player's first tap
//   await kit.load();                                             // reads sounds/sounds.json, then every file in it
//   kit.play('crumple', { vol: .9, pan: -.3, dist: 40 });         // never the same take twice in a row
//   const skid = kit.loop('skid'); skid.set({ vol: slip, rate: .9 + slip * .2 }); skid.stop();
//   const eng = await kit.engine('muscle'); eng.set({ rpm: 3200, load: .8 });  // call every frame
//   kit.slow(.2);                                                 // slow motion: everything drops with it
class ForgeKit {
  constructor(ctx, { base = '', out = null, voices = 28 } = {}) { this.ctx = ctx; this.base = base; this.voices = voices; this.time = 1; this.snd = {}; this.live = new Set(); this.loops = new Set(); this.engines = new Set(); this.bus = ctx.createGain(); this.lim = ctx.createDynamicsCompressor(); this.lim.threshold.value = -8; this.lim.ratio.value = 8; this.lim.attack.value = .002; this.lim.release.value = .15; this.bus.connect(this.lim); this.lim.connect(out || ctx.destination); }
  volume(v) { this.bus.gain.setTargetAtTime(v, this.ctx.currentTime, .02); }
  async load(only) { const m = await (await fetch(this.base + 'sounds.json')).json(), names = Object.keys(m.sounds).filter(n => !only || only.includes(n)); await Promise.all(names.map(async n => { const s = m.sounds[n], b = await Promise.all(s.files.map(async f => { const r = await fetch(this.base + f); if (!r.ok) throw new Error(f + ' not found'); return r.arrayBuffer(); })); await this.add(n, b, s); })); return names; }
  // for games that carry their sounds inside themselves: hand over the raw files as ArrayBuffers
  async add(name, files, { loop = false, db = -14, vol = 1 } = {}) { this.snd[name] = { loop, gain: Math.min(1.6, Math.pow(10, (-15 - db) / 20)) * vol, last: -1, bag: [], takes: await Promise.all(files.map(f => this.ctx.decodeAudioData(f))) }; }
  // shuffled bag: every take is heard before any comes round again
  pick(s) { if (s.takes.length < 2) return 0; if (!s.bag.length) { s.bag = s.takes.map((_, i) => i).sort(() => Math.random() - .5); if (s.bag[0] === s.last) s.bag.push(s.bag.shift()); } return s.last = s.bag.shift(); }
  chain(vol, pan, dist) { const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = vol / (1 + dist / 30); f.type = 'lowpass'; f.frequency.value = Math.max(300, 20000 / (1 + dist / 90)); f.connect(g); if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(this.bus); } else g.connect(this.bus); return { in: f, g, f, p, out: p || g }; }
  play(name, { vol = 1, rate = 1, pan = 0, dist = 0, jitter = 1, delay = 0 } = {}) {
    const s = this.snd[name], c = this.ctx; if (!s || c.state !== 'running' || !(vol > .002)) return null; if (this.live.size >= this.voices) { const old = this.live.values().next().value; try { old.stop(); } catch { } this.live.delete(old); }
    const n = c.createBufferSource(), ch = this.chain(vol * s.gain * (1 + (Math.random() - .5) * .3 * jitter), pan, dist); n.buffer = s.takes[this.pick(s)]; n.playbackRate.value = rate * this.time * (1 + (Math.random() - .5) * .08 * jitter); n.connect(ch.in); n.onended = () => { this.live.delete(n); ch.out.disconnect(); }; n.start(c.currentTime + delay); this.live.add(n); return n;
  }
  loop(name, { vol = 0, rate = 1, pan = 0, dist = 0 } = {}) {
    const s = this.snd[name], c = this.ctx; if (!s) return { set() { }, stop() { } }; const n = c.createBufferSource(), ch = this.chain(0, pan, 0), me = { r: rate }; n.buffer = s.takes[this.pick(s)]; n.loop = true; n.connect(ch.in); n.start(c.currentTime, Math.random() * n.buffer.duration);
    me.set = ({ vol: v, rate: r, pan: p, dist: d }) => { const t = c.currentTime; if (d !== undefined) dist = d; if (v !== undefined) vol = v; ch.g.gain.setTargetAtTime(vol * s.gain / (1 + dist / 30), t, .03); ch.f.frequency.setTargetAtTime(Math.max(300, 20000 / (1 + dist / 90)), t, .05); if (r !== undefined) me.r = r; n.playbackRate.setTargetAtTime(me.r * this.time, t, .03); if (p !== undefined && ch.p) ch.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, p)), t, .03); };
    me.stop = (fade = .08) => { ch.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); n.stop(c.currentTime + fade * 2); n.onended = () => ch.out.disconnect(); this.loops.delete(me); }; this.loops.add(me); me.set({ vol, rate }); return me;
  }
  slow(t) { this.time = t; for (const l of this.loops) l.set({}); for (const e of this.engines) e.set({}); }
  // spec: a name from engine.js ('muscle', 'turbo4', 'ship'...) or a spec saved from the forge
  async engine(spec, { src = this.base + 'engine.js', vol = 1 } = {}) {
    const c = this.ctx; if (typeof spec === 'string' || !self.AudioWorkletNode) { if (!self.ForgeEngine) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); if (typeof spec === 'string') spec = ForgeEngine.PRESETS[spec]; }
    let node, send; const ch = this.chain(1, 0, 0), st = { rate: 1 };
    try { this.mod = this.mod || c.audioWorklet.addModule(src); await this.mod; node = new AudioWorkletNode(c, 'forge-engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { spec } }); send = m => node.port.postMessage(m); }
    catch (e) { // older phones and pages opened straight from a file: same model, on the main thread
      if (!self.ForgeEngine) throw e; const core = new ForgeEngine.Core(c.sampleRate, spec); node = c.createScriptProcessor(1024, 1, 2); node.onaudioprocess = v => core.render(v.outputBuffer.getChannelData(0), v.outputBuffer.getChannelData(1), 1024); send = m => { if (m.spec) core.setSpec(m.spec); if (m.set) core.set(m.set); }; }
    node.connect(ch.in); const me = { node, spec: s => send({ spec: s }), set: o => { if (o.rate !== undefined) st.rate = o.rate; const t = c.currentTime; if (o.pan !== undefined && ch.p) ch.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, o.pan)), t, .03); if (o.dist !== undefined) { ch.g.gain.setTargetAtTime(1 / (1 + o.dist / 30), t, .05); ch.f.frequency.setTargetAtTime(Math.max(300, 20000 / (1 + o.dist / 90)), t, .05); } send({ set: { ...o, rate: st.rate * this.time } }); }, stop: () => { send({ set: { on: 0 } }); setTimeout(() => { send({ stop: 1 }); node.disconnect(); ch.out.disconnect(); }, 250); this.engines.delete(me); } }; this.engines.add(me); me.set({ vol }); return me;
  }
}
if (typeof module === 'object' && module.exports) module.exports = ForgeKit;
