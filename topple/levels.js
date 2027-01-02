// The jobs. Each one builds its site, says what counts as done, and how many charges a clean job takes.
import { frame, stack, house } from './sim.js';
export const LEVELS = [
  { id: 'garage', name: 'The old garage', max: 12, par: 9, line: [15, 12], cam: [24, 13, 30, 6], ask: 'Four floors of parking. Drop it.', tip: 'Tap a column to strap a charge to it. A building only falls when the columns left can\'t carry it.',
    make: S => { frame(S, { bx: 3, bz: 2, n: 4 }); } },
  { id: 'greenhouse', name: 'Mind the greenhouse', max: 12, par: 9, line: [20, 13], cam: [-6, 15, 40, 7], ask: 'Same kind of building, but there is a greenhouse on the right. Don\'t break it.', tip: 'Set delays so the side you want it to fall toward goes first.',
    make: S => { frame(S, { bx: 3, bz: 2, n: 5 }); house(S, { x: 14.6, z: 0, w: 5, d: 9 }); } },
  { id: 'stack', name: 'Smokestack', max: 7, par: 5, line: [42, 30], cam: [-24, 24, 54, 14], ask: 'Lay the stack down in the yellow lane, between the two greenhouses.', tip: 'Cut a wedge out of one side, like felling a tree. It falls toward the cut.', lane: [-5, 42, 8],
    make: S => { stack(S, {}); house(S, { x: 16, z: 13, w: 7, d: 5 }); house(S, { x: 16, z: -13, w: 7, d: 5 }); } },
  { id: 'tower', name: 'Ten floors, one way out', max: 9, par: 7, line: [44, 20], cam: [30, 30, 60, 15], ask: 'Glass on three sides. The open ground is on the left.', tip: 'Tall buildings tip. Take the left columns first, then the middle row about half a second later.',
    make: S => { frame(S, { bx: 2, bz: 2, n: 10 }); house(S, { x: 17, z: 0, w: 5, d: 8 }); house(S, { x: 6, z: 18, w: 8, d: 5 }); house(S, { x: 6, z: -18, w: 8, d: 5 }); } },
  { id: 'domino', name: 'Two for one', max: 7, par: 6, line: [30, 16], cam: [6, 26, 62, 13], ask: 'Two buildings, and not enough charges for both.', tip: 'The tall one weighs about a thousand tonnes. Use it.',
    make: S => { frame(S, { bx: 2, bz: 2, n: 10, x: -11, bay: 4.6 }); frame(S, { bx: 2, bz: 2, n: 4, x: 9, bay: 4.6 }); }, both: true },
  { id: 'block', name: 'The long block', max: 16, par: 12, line: [23, 14], cam: [14, 20, 46, 9], ask: 'Seven floors, five bays long. Keep the rubble inside the white line.', tip: 'Fire it in order from one end and it folds into itself instead of bursting out.', keepIn: true,
    make: S => { frame(S, { bx: 5, bz: 2, n: 7, bay: 4.8 }); } },
];
export const SANDBOX = { id: 'yard', name: 'Your own yard', max: 99, par: 0, line: [40, 30], cam: [22, 20, 42, 11], ask: 'Pick the size, then wreck it any way you like.', tip: 'Loads shows how hard each column is working before you touch it.', free: true,
  make: (S, o) => { o.kind === 'stack' ? stack(S, { n: Math.round(o.n * 1.4) }) : frame(S, { bx: o.bx, bz: o.bz, n: o.n }); } };

// how the job went, from where everything ended up
export function grade(L, S, used) {
  let top = 0, top0 = 0, out = 0, off = 0, all = 0; const part = {}; const buf = [];
  for (const p of S.parts) { if (p.keep) continue; if (p.born === 0) top0 = Math.max(top0, p.p0[1] + p.h[1]); if (!p.alive) continue;
    S.pose(p, buf); top = Math.max(top, buf[1] + Math.min(...p.h)); all += p.m; if (Math.abs(buf[0]) > L.line[0] || Math.abs(buf[2]) > L.line[1]) out += p.m;
    if (L.lane && (buf[0] < L.lane[0] || buf[0] > L.lane[1] || Math.abs(buf[2]) > L.lane[2])) off += p.m;
    if (L.both && p.born === 0) { const k = p.p0[0] < 0 ? 'a' : 'b'; part[k] = Math.max(part[k] || 0, buf[1]); } }
  const glass = S.events_all.filter(e => e.k === 'glass' && e.keep).length, left = top / top0;
  const down = L.both ? top < 12 && (part.a || 0) < 11 && (part.b || 0) < 7.5 : left < .45; // the small one stands 13.6 m
  const clean = L.keepIn || !S.parts.some(p => p.keep) ? out / all < .03 : glass === 0 && off / all < .12;
  return { left, top, top0, glass, out: out / all, off: off / all, down, clean, thrift: used <= L.par, stars: down ? 1 + clean + (used <= L.par) : 0, used };
}
