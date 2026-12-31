// STREETFALL building blueprints: realistic city buildings as pre-cut box chunks (world space, axis aligned).
// Chunk spec: { kind, mat, c:[x,y,z], h:[hx,hy,hz], level, lv, w, color, glow }
//  level: the floor it sits in. lv: the support level that carries it (-1 = the ground).
//  w: how much load it carries when it is part of its level's supports (0 = none).
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

const BRICKS = [0x8c4a36, 0x7a3f30, 0x9a5a3e, 0x6e4a3c, 0xa86a4a, 0x5e3b33];
const PLASTERS = [0xd9cdb4, 0xcfc3a8, 0xe4dccb, 0xc9b9a0, 0xb8c0c4, 0xd8c6b0, 0xa9b7a6];
const CONCRETES = [0xa8a59d, 0x9c9a94, 0xb4b0a6, 0x8f9193];
const GLASS = [0x6f8f9c, 0x5d7c88, 0x7a8f96, 0x4f6a76, 0x8aa0a6, 0x667a80];
const SIGNS = [0xc23b2e, 0x2a5d9c, 0x2f7a46, 0xd8a33a, 0x5a3d7a, 0x1f1f22, 0xe8e2d6];

export function makeBuilding(o) {
  const R = rng(o.seed || 7), pick = a => a[(R() * a.length) | 0];
  const style = o.style || 'apartment';
  const out = [];
  const add = (kind, mat, cx, cy, cz, hx, hy, hz, level, lv, w = 0, extra = {}) => out.push({ kind, mat, c: [cx, cy, cz], h: [hx, hy, hz], level, lv, w, ...extra });
  const winTint = () => ({ color: pick(GLASS), glow: R() < .06 ? .25 : 0 });

  const bay = o.bay || 3.6, H = o.floorH || 3.2;
  const nx = o.nx || 3, nz = o.nz || 3, nf = o.nf || 4;
  const W = nx * bay, D = nz * bay, x0 = o.x - W / 2, z0 = o.z - D / 2;
  const S = {
    apartment: { col: 'brick', colC: pick(BRICKS), wall: R() < .35 ? 'plaster' : 'brick', slab: 'concrete', cw: .5, t: .28, wallT: .3 },
    office: { col: 'concrete', colC: pick(CONCRETES), wall: 'concrete', slab: 'concrete', cw: .55, t: .32, wallT: .3 },
    glass: { col: 'steel', colC: 0x3d444c, wall: 'steel', slab: 'concrete', cw: .42, t: .3, wallT: .14 },
    shop: { col: 'plaster', colC: pick(PLASTERS), wall: 'plaster', slab: 'concrete', cw: .45, t: .26, wallT: .26 },
    warehouse: { col: 'steel', colC: 0x5d636b, wall: 'steel', slab: 'steel', cw: .36, t: .2, wallT: .12 },
  }[style];
  const wallC = S.wall === 'brick' ? (S.col === 'brick' ? S.colC : pick(BRICKS)) : S.wall === 'plaster' ? pick(PLASTERS) : S.wall === 'concrete' ? S.colC : style === 'warehouse' ? pick([0x6d6a60, 0x4f5f6a, 0x7a4a3a, 0x8a8a84]) : 0x3d444c;
  const colC = style === 'apartment' ? wallC : S.colC, colMat = style === 'apartment' ? S.wall : S.col;
  const t = S.t, cw = S.cw, wallT = S.wallT;
  const front = o.front ?? 0; // side facing the street: 0 -z, 1 +z, 2 -x, 3 +x
  const signC = pick(SIGNS);

  for (let f = 0; f < nf; f++) {
    const fh = f === 0 && (style === 'office' || style === 'glass') ? H * 1.3 : style === 'warehouse' ? H * 1.8 : H;
    const y0 = f === 0 ? 0 : (style === 'office' || style === 'glass' ? H * 1.3 : 0) + (f - (style === 'office' || style === 'glass' ? 1 : 0)) * H + (f === 0 ? 0 : 0);
    const top = y0 + fh - t;
    // columns at every grid node (perimeter ones read as piers/pilasters); interior ones only on big floorplates
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const inner = i > 0 && i < nx && j > 0 && j < nz;
      if (inner && style === 'apartment' && (nx < 4 || (i + j) % 2)) continue;
      if (inner && style === 'shop') continue;
      const x = x0 + i * bay, z = z0 + j * bay, ch = top - y0;
      const mat = inner ? (style === 'warehouse' || style === 'glass' ? 'steel' : 'concrete') : colMat;
      const color = inner ? undefined : colC;
      if (ch > 3.4) { add('col', mat, x, y0 + ch / 4, z, cw / 2, ch / 4, cw / 2, f, f - 1, .5, { color }); add('col', mat, x, y0 + ch * .75, z, cw / 2, ch / 4, cw / 2, f, f - 1, .5, { color }); }
      else add('col', mat, x, y0 + ch / 2, z, cw / 2, ch / 2, cw / 2, f, f - 1, 1, { color });
    }
    // floor slab over this floor, one tile per bay
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
      add('slab', S.slab, x0 + (i + .5) * bay, top + t / 2, z0 + (j + .5) * bay, bay / 2, t / 2, bay / 2, f, f, 0);
    // outer walls, panel set per bay between columns
    for (let side = 0; side < 4; side++) {
      const along = side < 2 ? nx : nz;
      for (let k = 0; k < along; k++) {
        const a0 = k * bay + cw / 2, a1 = (k + 1) * bay - cw / 2, L = a1 - a0, hh = top - y0;
        const P = (a, y, dw, dy, outO = 0) => {
          if (side === 0) return [x0 + a, y, z0 + outO, dw, dy, wallT / 2];
          if (side === 1) return [x0 + a, y, z0 + D + outO, dw, dy, wallT / 2];
          if (side === 2) return [x0 + outO, y, z0 + a, wallT / 2, dy, dw];
          return [x0 + W + outO, y, z0 + a, wallT / 2, dy, dw];
        };
        const outward = side === 0 || side === 2 ? -1 : 1;
        const put = (kind, mat, a, y, dw, dy, w, extra = {}, outO = 0, thin) => { const p = P(a, y, dw, dy, outO); if (thin) { if (side < 2) p[5] = thin; else p[3] = thin; } add(kind, mat, p[0], p[1], p[2], p[3], p[4], p[5], f, f - 1, w, extra); };
        const isFront = side === front;
        const storefront = f === 0 && (style === 'shop' || (style === 'apartment' && isFront && nf > 1) || (style === 'office' && isFront));
        if (style === 'warehouse') {
          const door = f === 0 && isFront && k === (along >> 1);
          if (door) {
            const dh = Math.min(hh - .8, 4.4);
            put('door', 'steel', a0 + L / 2, y0 + dh / 2, L / 2, dh / 2, 0, { color: 0x8a8d90 });
            put('wall', 'steel', a0 + L / 2, y0 + dh + (hh - dh) / 2, L / 2, (hh - dh) / 2, .18, { color: wallC });
          } else {
            const win = R() < .4, wh = .8;
            put('sheet', 'steel', a0 + L / 2, y0 + (hh - (win ? wh : 0)) / 2, L / 2, (hh - (win ? wh : 0)) / 2, .18, { color: wallC });
            if (win) put('glass', 'glass', a0 + L / 2, top - wh / 2, L / 2, wh / 2, 0, winTint());
          }
        } else if (storefront) {
          const lh = .85, gh = hh - lh;
          put('glass', 'glass', a0 + L / 2, y0 + gh / 2, L / 2, gh / 2, 0, { color: pick(GLASS), glow: R() < .3 ? .18 : 0 });
          put('lintel', S.wall, a0 + L / 2, top - lh / 2, L / 2, lh / 2, .25, { color: wallC });
          if (style !== 'office' && (k % 2 === 0 || style === 'shop')) put('sign', 'sign', a0 + L / 2, top - lh / 2, L * .44, lh * .36, 0, { color: style === 'shop' ? signC : pick(SIGNS) }, outward * (wallT / 2 + .06), .05);
        } else if (style === 'office' || style === 'glass') {
          const sh = style === 'glass' ? .45 : .95;
          put('spandrel', style === 'glass' ? 'steel' : 'concrete', a0 + L / 2, y0 + sh / 2, L / 2, sh / 2, .12, { color: style === 'glass' ? 0x3d444c : colC });
          put('glass', 'glass', a0 + L / 2, y0 + sh + (hh - sh) / 2, L / 2, (hh - sh) / 2, 0, winTint());
        } else {
          // punched window: sill band, two piers around a window, lintel band
          const sill = .9, wh = Math.min(1.55, hh - sill - .35), lh = hh - sill - wh, ww = Math.min(1.4, L * .52), pw = (L - ww) / 2;
          const wm = S.wall;
          put('wall', wm, a0 + L / 2, y0 + sill / 2, L / 2, sill / 2, .35, { color: wallC });
          put('wall', wm, a0 + pw / 2, y0 + sill + wh / 2, pw / 2, wh / 2, .3, { color: wallC });
          put('glass', 'glass', a0 + pw + ww / 2, y0 + sill + wh / 2, ww / 2, wh / 2, 0, winTint());
          put('wall', wm, a0 + L - pw / 2, y0 + sill + wh / 2, pw / 2, wh / 2, .3, { color: wallC });
          put('wall', wm, a0 + L / 2, top - lh / 2, L / 2, lh / 2, .2, { color: wallC });
        }
      }
    }
  }
  // roof: parapet all round, then plant on top
  const lastTop = out.reduce((m, c) => c.kind === 'slab' ? Math.max(m, c.c[1] + c.h[1]) : m, 0);
  const roofY = lastTop, ph = style === 'warehouse' ? .5 : .9, pm = style === 'apartment' ? S.wall : style === 'glass' ? 'steel' : S.wall === 'steel' ? 'steel' : S.wall;
  const pc = style === 'glass' ? 0x3d444c : wallC;
  for (let side = 0; side < 4; side++) {
    const along = side < 2 ? nx : nz;
    for (let k = 0; k < along; k++) {
      const a = (k + .5) * bay, hl = bay / 2;
      if (side === 0) add('parapet', pm, x0 + a, roofY + ph / 2, z0, hl, ph / 2, .13, nf, nf - 1, 0, { color: pc });
      if (side === 1) add('parapet', pm, x0 + a, roofY + ph / 2, z0 + D, hl, ph / 2, .13, nf, nf - 1, 0, { color: pc });
      if (side === 2) add('parapet', pm, x0, roofY + ph / 2, z0 + a, .13, ph / 2, hl - .13, nf, nf - 1, 0, { color: pc });
      if (side === 3) add('parapet', pm, x0 + W, roofY + ph / 2, z0 + a, .13, ph / 2, hl - .13, nf, nf - 1, 0, { color: pc });
    }
  }
  if (style !== 'shop') {
    const n = 1 + ((R() * (nx * nz > 9 ? 3 : 2)) | 0);
    for (let i = 0; i < n; i++) {
      const ax = x0 + bay * (.5 + ((R() * nx) | 0)), az = z0 + bay * (.5 + ((R() * nz) | 0));
      add('ac', 'steel', ax, roofY + .55, az, .7, .55, .9, nf, nf - 1, 0, { color: 0x9a9ea2 });
    }
    if (style === 'apartment' && nf >= 4 && R() < .6) {
      // water tank on legs
      const tx = x0 + bay * (.5 + ((R() * nx) | 0)), tz = z0 + bay * (.5 + ((R() * nz) | 0)), s = .9;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('leg', 'steel', tx + dx * s, roofY + .9, tz + dz * s, .07, .9, .07, nf, nf - 1, 0);
      add('slab', 'wood', tx, roofY + 1.9, tz, s + .2, .1, s + .2, nf, nf - 1, 0);
      add('tank', 'wood', tx, roofY + 3.0, tz, 1.05, 1.0, 1.05, nf, nf - 1, 0, { color: 0x6a4a30 });
    }
  }
  if (style === 'shop' || style === 'apartment') {
    // awning over the front
    const len = (front < 2 ? W : D) * .8, out0 = 1.1;
    const fx = front === 2 ? x0 - out0 : front === 3 ? x0 + W + out0 : o.x, fz = front === 0 ? z0 - out0 : front === 1 ? z0 + D + out0 : o.z;
    if (style === 'shop') add('awning', 'sign', fx, 2.9, fz, front < 2 ? len / 2 : out0, .06, front < 2 ? out0 : len / 2, 0, -1, 0, { color: signC });
  }
  const by = o.y || 0; if (by) for (const c of out) c.c[1] += by;
  return { chunks: out, levels: nf + 1, floorH: H, w: W, d: D, x0, z0 };
}
