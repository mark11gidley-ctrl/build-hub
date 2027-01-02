// A pin tumbler lock, worked out the way a real one behaves. Sizes are in millimetres.
//
// Nothing is drilled perfectly, so when the plug is turned it jams on one pin at a time (the binding pin). Push that
// pin until the gap between its two halves meets the shear line and the plug turns a hair, then jams on the next one.
// Its driver now rests on the plug, which is what "set" means. Push too far and the key pin jams instead: overset.
export const STD = 'standard', SPOOL = 'spool', SERR = 'serrated';
export const LOCKS = [
  { id: 'three', name: 'Practice cylinder', pins: 3, slack: .34, kinds: {}, note: 'Three plain pins with loose holes. Good for learning what binding feels like.' },
  { id: 'four', name: 'Shed padlock', pins: 4, slack: .27, kinds: {}, note: 'Four plain pins. The order changes with every new lock, so you have to feel for it.' },
  { id: 'five', name: 'Front door', pins: 5, slack: .2, kinds: {}, note: 'Five plain pins with tighter holes. Going too far is easier now.' },
  { id: 'spool', name: 'Spool lock', pins: 5, slack: .2, kinds: { [SPOOL]: 3 }, note: 'Three drivers are shaped like thread spools. They fake a set, then push the plug backward.' },
  { id: 'nasty', name: 'The nasty one', pins: 6, slack: .145, kinds: { [SPOOL]: 3, [SERR]: 2 }, note: 'Six pins, three spools, two serrated pins and almost no slack.' },
];
export const REST = -8.2, GAP = 3.96, MAXLIFT = 4.2;
export function makeLock(spec, rnd = Math.random) {
  const n = spec.pins, pins = [], order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const kinds = Array(n).fill(STD), bag = [...Array(n).keys()].sort(() => rnd() - .5); for (const k in spec.kinds) for (let c = 0; c < spec.kinds[k]; c++) kinds[bag.pop()] = k;
  let prev = 2; for (let i = 0; i < n; i++) { let need; do need = .9 + Math.round(rnd() * 7) * .3; while (Math.abs(need - prev) > 1.9 || Math.abs(need - prev) < .2); prev = need; // no cut a real key couldn't have
    pins.push({ i, need, kind: kinds[i], tol: .5 + order[i] * .34 + rnd() * .12, lift: 0, v: 0, state: 'free', notch: 0 }); }
  return new Lock(spec, pins);
}
export class Lock {
  constructor(spec, pins) { this.spec = spec; this.pins = pins; this.turn = 0; this.target = 0; this.open = false; this.events = []; this.t = 0; this.tension = 0; this.bind = null; this.stats = { over: 0, drops: 0, sets: 0 }; }
  say(k, p) { this.events.push({ k, pin: p ? p.i : -1, t: this.t }); }
  // where the plug jams for each pin, in degrees
  stop(p) { if (p.state === 'set') return 99; if (p.state === 'false') return p.tol + 2.2 - Math.max(0, p.lift - (p.need - .75)) * 3.6; if (p.state === 'notch') return p.tol + .25 * p.notch; return p.tol; }
  // pick: {pin: index or -1, y: how high the tip is pushed (0..MAXLIFT)}; returns how high the tip really got
  step(dt, tension, pick) {
    this.t += dt; const T = this.tension = tension, P = this.pins, slack = this.spec.slack; if (this.open) { this.turn += (90 - this.turn) * Math.min(1, dt * 7); return pick.y; }
    if (T < .04) for (const p of P) if (p.state !== 'free') { p.state = 'free'; p.notch = 0; this.say('drop', p); } // let go and everything springs back
    let bind = null; if (T >= .04) for (const p of P) if (p.state !== 'set' && (!bind || this.stop(p) < this.stop(bind))) bind = p; if (bind !== this.bind && bind) this.say('bind', bind); this.bind = bind;
    let got = pick.y;
    for (const p of P) {
      const held = p === bind, under = pick.pin === p.i ? pick.y : 0; let y = p.lift;
      if (p.state === 'set') { // the driver is parked on the plug, only the key pin moves, and only up to it
        const top = p.need + .02; y = under > y ? Math.min(top, under) : Math.max(under, y - dt * 30); if (pick.pin === p.i) got = Math.min(got, top); p.lift = y; continue; }
      if (under > y) { // pushing up
        const grip = held ? T * (p.state === 'false' ? 1.25 : 1) : 0, push = under - y; // the further the tip is ahead of the pin, the harder it pushes
        const force = push * 1.6 - grip * .9 - (p.state === 'over' ? 9 : 0); const rate = held ? Math.max(0, force) * 7 : 40; y = Math.min(under, y + rate * dt);
      } else if (!held) y = Math.max(under, y - dt * 26); else if (p.state === 'free' && T < .12) y = Math.max(under, y - dt * 5); // a bound pin stays where you left it
      if (held && p.state !== 'over') {
        const gate = p.need - slack * .25, far = p.need + slack;
        if (p.kind === SERR) for (const [k, at] of [[1, p.need - 1.0], [2, p.need - .55]]) if (p.notch < k && p.lift < at && y >= at) { y = at; p.notch = k; p.state = 'notch'; this.say('notch', p); }
        if (p.kind === SPOOL && p.state === 'free' && y >= p.need - .75 && p.lift < p.need - .75) { y = p.need - .75; p.state = 'false'; this.say('false', p); }
        // the plug needs a moment to turn into the gap. Shove the pin through too fast and it misses
        if (y >= gate && y <= far) { p.dwell = (p.dwell || 0) + dt; if (p.dwell > .016 + .012 / (.3 + T)) { p.state = 'set'; p.dwell = 0; p.lift = y; this.stats.sets++; this.say('set', p); continue; } } else p.dwell = 0;
      }
      if (y > p.need + slack && T >= .04 && p.state !== 'over' && held) { p.state = 'over'; this.stats.over++; this.say('over', p); }
      // a pin that isn't binding can be shoved past the line too. It only jams if it is still up there when its turn comes
      p.lift = y; if (pick.pin === p.i) got = Math.min(got, y + (held ? .0 : 0));
    }
    const was = this.target; this.target = T < .04 ? 0 : bind ? this.stop(bind) * (.75 + .25 * Math.min(1, T * 2)) : 99;
    // a spool turning the plug backward can lose pins that were already set, if there is hardly any tension on them
    if (bind && bind.state === 'false' && this.target < was - .004 && T < .16) { const s = P.filter(p => p.state === 'set'); if (s.length && Math.sin(this.t * 90) > .96) { const p = s[s.length - 1]; p.state = 'free'; this.stats.drops++; this.say('lost', p); } }
    if (!bind && T >= .04) { this.open = true; this.say('open'); } this.turn += (Math.min(this.target, 12) - this.turn) * Math.min(1, dt * 16); return got;
  }
  // what a teacher looking over your shoulder would say
  hint(pick) {
    if (this.open) return 'Open.'; const P = this.pins, over = P.find(p => p.state === 'over'); if (this.tension < .04) return 'Put some tension on the wrench. Without it nothing can bind.';
    if (over) return `Pin ${over.i + 1} went too far and its key pin is jammed across the line. Let the tension off to drop it.`;
    const b = this.bind, here = pick.pin >= 0 ? P[pick.pin] : null, set = P.filter(p => p.state === 'set').length; if (!b) return '';
    if (b.state === 'false') return this.tension > .42 && here === b ? `Pin ${b.i + 1} is a spool in a false set. Ease the tension so the plug can turn back, and keep pushing.` : `False set: the plug turned a lot, but pin ${b.i + 1} is a spool caught by its waist. Push it gently and the plug will turn back.`;
    if (b.state === 'notch') return `Pin ${b.i + 1} clicked on a serration, not the shear line. Keep going in tiny steps.`;
    if (here && here !== b) return here.state === 'set' ? `Pin ${here.i + 1} is set. Only its key pin moves now, so it feels loose.` : `Pin ${here.i + 1} is springy, so it isn't binding. Try another one.`;
    if (here === b) return this.tension > .8 ? `Pin ${b.i + 1} is binding, but that's a lot of tension. It will take a hard push and then jump.` : `Pin ${b.i + 1} is binding. It barely moves. Push until it clicks.`;
    return set ? `${set} set, ${P.length - set} to go. Feel along for the one that won't spring.` : 'Move the pick under each pin. One of them will feel stiff.';
  }
}
