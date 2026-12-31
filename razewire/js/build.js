// RAZEWIRE building blueprints. Each building is a list of pre-cut box chunks in world space (axis aligned).
// Chunk spec: { kind, mat, c:[x,y,z], h:[hx,hy,hz], level, lv, w, color, glow }
//  level: the floor it sits in. lv: the support level that carries it (-1 = the ground).
//  w: how much load it carries when it is part of its level's supports (0 = none).
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

const NEON = [0xff2bd6, 0x22e6ff, 0xffd23a, 0x7cff5a, 0xff5a2b, 0x9a5bff];
const WARM = [0xffcf8a, 0xffe2b0, 0xfff1d6], COOL = [0x9fe8ff, 0xbfd8ff, 0x7fd3ff];

export function makeBuilding(o) {
  const R = rng(o.seed || 7);
  const style = o.style || 'brick';
  const out = [];
  const add = (kind, mat, cx, cy, cz, hx, hy, hz, level, lv, w = 0, extra = {}) => out.push({ kind, mat, c: [cx, cy, cz], h: [hx, hy, hz], level, lv, w, ...extra });
  const glassLook = () => {
    const r = R();
    if (r < .38) return { color: WARM[(R() * 3) | 0], glow: .6 + R() * .9 };
    if (r < .62) return { color: COOL[(R() * 3) | 0], glow: .35 + R() * .6 };
    return { color: 0x12232c, glow: 0 };
  };

  if (style === 'tower') return waterTower(o, R, add, out);

  const bay = o.bay || (style === 'kiosk' ? 2.8 : 3.2), H = o.floorH || 3.3, t = style === 'steel' ? .22 : .3;
  const nx = o.nx || 2, nz = o.nz || 2, nf = o.nf || 3;
  const cw = style === 'steel' ? .34 : style === 'kiosk' ? .36 : .46;
  const W = nx * bay, D = nz * bay, x0 = o.x - W / 2, z0 = o.z - D / 2;
  const colMat = style === 'steel' || style === 'spire' ? 'steel' : 'concrete';
  const slabMat = style === 'steel' ? 'steel' : style === 'noodle' || style === 'kiosk' ? 'wood' : 'concrete';
  const wallT = style === 'steel' ? .12 : .26;
  const storefrontSide = (R() * 4) | 0;

  for (let f = 0; f < nf; f++) {
    const y0 = f * H, top = y0 + H - t;
    // columns, one chunk per floor (two for tall floors so a hit can snap one in half)
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = x0 + i * bay, z = z0 + j * bay, ch = top - y0;
      if (ch > 3.2) { add('col', colMat, x, y0 + ch / 4, z, cw / 2, ch / 4, cw / 2, f, f - 1, .5); add('col', colMat, x, y0 + ch * .75, z, cw / 2, ch / 4, cw / 2, f, f - 1, .5); }
      else add('col', colMat, x, y0 + ch / 2, z, cw / 2, ch / 2, cw / 2, f, f - 1, 1);
    }
    // floor slab over this floor, 2x2 tiles per bay
    const sub = 2, ts = bay / sub;
    for (let i = 0; i < nx * sub; i++) for (let j = 0; j < nz * sub; j++)
      add('slab', slabMat, x0 + (i + .5) * ts, top + t / 2, z0 + (j + .5) * ts, ts / 2, t / 2, ts / 2, f, f, 0);
    // outer walls, panel per bay between columns
    for (let side = 0; side < 4; side++) {
      const along = side < 2 ? nx : nz;
      for (let k = 0; k < along; k++) {
        // panel runs from column face to column face
        const a0 = k * bay + cw / 2, a1 = (k + 1) * bay - cw / 2, L = a1 - a0, hh = top - y0;
        const P = (a, y, dw, dy, out = 0) => { // a: along offset (centre), y: centre y, dw/dy: half sizes
          if (side === 0) return [x0 + a, y, z0 + out, dw, dy, wallT / 2];
          if (side === 1) return [x0 + a, y, z0 + D + out, dw, dy, wallT / 2];
          if (side === 2) return [x0 + out, y, z0 + a, wallT / 2, dy, dw];
          return [x0 + W + out, y, z0 + a, wallT / 2, dy, dw];
        };
        const outward = side === 0 || side === 2 ? -1 : 1;
        const put = (kind, mat, a, y, dw, dy, level, w, extra, out = 0) => { const p = P(a, y, dw, dy, out); add(kind, mat, p[0], p[1], p[2], p[3], p[4], p[5], level, f - 1, w, extra); };
        const storefront = f === 0 && (style === 'noodle' || style === 'kiosk' || (style === 'brick' && side === storefrontSide));
        if (storefront) {
          // big shop window with a lintel and a neon strip on the lintel face
          const lh = .62, gh = hh - lh;
          put('glass', 'glass', a0 + L / 2, y0 + gh / 2, L / 2, gh / 2, f, 0, glassLook());
          put('lintel', style === 'brick' ? 'brick' : 'wood', a0 + L / 2, top - lh / 2, L / 2, lh / 2, f, .25);
          if (k % 2 === 0 || style !== 'brick') put('sign', 'neon', a0 + L / 2, top - lh / 2, L * .42, lh * .34, f, 0, { color: NEON[(R() * NEON.length) | 0], glow: 3.2 }, outward * (wallT / 2 + .07));
        } else if (style === 'office' || style === 'spire') {
          const sh = .85; // spandrel band, then a tall glass pane
          put('spandrel', 'concrete', a0 + L / 2, y0 + sh / 2, L / 2, sh / 2, f, .12);
          put('glass', 'glass', a0 + L / 4, y0 + sh + (hh - sh) / 2, L / 4, (hh - sh) / 2, f, 0, glassLook());
          put('glass', 'glass', a0 + L * .75, y0 + sh + (hh - sh) / 2, L / 4, (hh - sh) / 2, f, 0, glassLook());
        } else if (style === 'steel') {
          // corrugated sheet, a high window strip on some bays
          const win = R() < .5, wh = .7;
          put('sheet', 'steel', a0 + L / 2, y0 + (hh - (win ? wh : 0)) / 2, L / 2, (hh - (win ? wh : 0)) / 2, f, .18, { color: [0x6d5a44, 0x3f4f5e, 0x5b3a34][(R() * 3) | 0] });
          if (win) put('glass', 'glass', a0 + L / 2, top - wh / 2, L / 2, wh / 2, f, 0, glassLook());
        } else {
          // brick: sill, two piers around a window, lintel
          const sill = .9, wh = Math.min(1.5, hh - sill - .3), lh = hh - sill - wh, ww = Math.min(1.3, L * .5), pw = (L - ww) / 2;
          put('wall', 'brick', a0 + L / 4, y0 + sill / 2, L / 4, sill / 2, f, .3);
          put('wall', 'brick', a0 + L * .75, y0 + sill / 2, L / 4, sill / 2, f, .3);
          put('wall', 'brick', a0 + pw / 2, y0 + sill + wh / 2, pw / 2, wh / 2, f, .3);
          put('glass', 'glass', a0 + pw + ww / 2, y0 + sill + wh / 2, ww / 2, wh / 2, f, 0, glassLook());
          put('wall', 'brick', a0 + L - pw / 2, y0 + sill + wh / 2, pw / 2, wh / 2, f, .3);
          put('wall', 'brick', a0 + L / 2, top - lh / 2, L / 2, lh / 2, f, .2);
        }
      }
    }
  }
  // roof props
  const roofY = nf * H;
  if (o.sign !== false && (style === 'office' || style === 'brick' || style === 'spire' || style === 'noodle' || R() < .5)) {
    // neon billboard on two steel legs
    const sw = Math.min(W * .8, 5.5), legH = 1.3, sx = o.x, sz = z0 + D * .5;
    const lx = sw / 2 - .2;
    add('leg', 'steel', sx - lx, roofY + legH / 2, sz, .1, legH / 2, .1, nf, nf - 1, 0);
    add('leg', 'steel', sx + lx, roofY + legH / 2, sz, .1, legH / 2, .1, nf, nf - 1, 0);
    add('frame', 'steel', sx, roofY + legH + .1, sz, sw / 2, .1, .12, nf, nf - 1, 0);
    add('sign', 'neon', sx, roofY + legH + .2 + .7, sz, sw / 2, .7, .08, nf, nf - 1, 0, { color: o.neon || NEON[(R() * NEON.length) | 0], glow: 3.4 });
  }
  if (style !== 'kiosk' && style !== 'noodle') {
    const n = 1 + ((R() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const ax = x0 + bay * (.5 + ((R() * nx) | 0)), az = z0 + bay * (.5 + ((R() * nz) | 0));
      if (Math.abs(az - (z0 + D * .5)) < .6) continue;
      add('ac', 'steel', ax, roofY + .45, az, .6, .45, .8, nf, nf - 1, 0, { color: 0x6b7078 });
    }
  }
  return { chunks: out, levels: nf, floorH: H, w: W, d: D };
}

function waterTower(o, R, add, out) {
  // four steel legs in three sections with braces, a wooden tank on top
  const s = 2.2, legSeg = 2.6, nSeg = 3, x = o.x, z = o.z;
  for (let f = 0; f < nSeg; f++) {
    const y0 = f * legSeg;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('col', 'steel', x + dx * s, y0 + legSeg / 2, z + dz * s, .13, legSeg / 2, .13, f, f - 1, 1);
    const by = y0 + legSeg - .2; // ring beam
    add('beam', 'steel', x, by, z - s, s - .13, .06, .1, f, f, 0);
    add('beam', 'steel', x, by, z + s, s - .13, .06, .1, f, f, 0);
    add('beam', 'steel', x - s, by, z, .1, .06, s - .13, f, f, 0);
    add('beam', 'steel', x + s, by, z, .1, .06, s - .13, f, f, 0);
  }
  const ty = nSeg * legSeg;
  add('slab', 'wood', x, ty + .12, z, s + .3, .12, s + .3, nSeg - 1, nSeg - 1, 0);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
    add('tank', 'wood', x + (i - .5) * 2.1, ty + .24 + 1.05 + k * 2.1, z + (j - .5) * 2.1, 1.05, 1.05, 1.05, nSeg, nSeg - 1, 0, { color: 0x5d3f26 });
  add('sign', 'neon', x, ty + .24 + 2.1, z - 2.13, 1.5, .5, .05, nSeg, nSeg - 1, 0, { color: o.neon || 0x22e6ff, glow: 3.2 });
  return { chunks: out, levels: nSeg, floorH: legSeg, w: s * 2, d: s * 2 };
}
