---
name: realism
description: Use when building or upgrading a game or sim with metal, crashes, damage, wrecks or ragdolls, or when steel looks like cloth, clay or gum, wrecks creep, bodies flop or feet slide.
---

# Realism: metal, damage, bodies

Recipes from a car crash sim, two ship-sinking sims and a ragdoll game whose owner kept rejecting what looked fake. Each rule replaced something that passed its tests and still got called unreal. Numbers are from those builds unless marked *(estimate)*: starting points in kg, m, s and N, to be tuned by eye.

**The idea under all of it: material decides shape.** Work out where the energy goes and what each part can and can't do, let the shape come out of that, then draw it honestly. Noise, dents and scorch painted on afterwards never rescued a wrong shape.

## Decide first

1. **Name the hero:** the one thing they'll stare at (the crumple, the body, the hull). It gets real structure and most of the frame. Everything else can be simple.
2. **Find one real figure** for the same event (crash-test g and crush depth, a ship's break angle, stopping distance) and test against it. Hitting it doesn't prove the look: a wall hit within 10% of real tests still folded like clay.
3. **Pick the budget from the device** (last section), before choosing node counts.

## Metal

**What steel does:** stays straight, then gives in one place. It can't shrink in its own plane, so a panel that gets shorter must fold out of plane into flat pieces with sharp creases between. It keeps every bend. It tears only where it was really pulled apart.

| Looked fake | Cause | What fixed it |
|---|---|---|
| Panels squash like clay | Surface links free to shorten | Links in a panel lock after 7% shortening, so it has to buckle |
| Decks and tailgates wave like cloth | Bend spread smoothly over the whole span | Bend only at hinges, 1 per bay; dead straight between them |
| Pillars bend like noodles | A free middle node | Brace the middle across to its neighbours; it kinks at the joint |
| Whole car bends like a banana | Cabin as soft as the nose | Cabin links lock after 1.2% |
| Torn parts stretch like gum | Slow stretching never counted as breaking | Any stretch past the limit breaks, slow or fast |
| Car springs off the wall | Bent links give the push back | Return 35% of the force on the way out; run the step fast enough |
| Neat diamonds on a roof | Creases on a wide sheet with few ribs | Broad waves on roofs and big flat sides, creases on ribbed or edged panels |

### Structure: nodes and links

A cloud of masses joined by links that bend for good, crush and snap. This core is tested: a 1,500 kg car of 176 nodes and 1,422 links at 56 km/h peaked at 41 g and crushed 0.82 m; published tests average 41 g and 0.76 m.

```js
// Node-and-link steel. nodes: [x,y,z,kg], links: {a,b,pull,push,tear,lock,lockK,back}, h: seconds a step
export function steel(nodes, links, h) {
  const n = nodes.length, m = links.length, F64 = Float64Array;
  const p = new F64(n * 3), v = new F64(n * 3), f = new F64(n * 3), w = new F64(n), dmg = new Float32Array(n);
  const A = new Int32Array(m), Z = new Int32Array(m), on = new Uint8Array(m).fill(1);
  const L = new F64(m), L0 = new F64(m), k = new F64(m), d = new F64(m), pull = new F64(m), push = new F64(m), tear = new F64(m), lock = new F64(m), lockK = new F64(m), back = new F64(m);
  nodes.forEach((q, i) => { p.set(q.slice(0, 3), i * 3); w[i] = q[3]; });
  const c = new F64(n); for (const b of links) { c[b.a]++; c[b.b]++; }
  links.forEach((b, i) => {
    A[i] = b.a * 3; Z[i] = b.b * 3; pull[i] = b.pull; push[i] = b.push; tear[i] = b.tear; lock[i] = b.lock || 9; lockK[i] = b.lockK || 0; back[i] = b.back ?? .35;
    L[i] = L0[i] = Math.hypot(p[A[i]] - p[Z[i]], p[A[i] + 1] - p[Z[i] + 1], p[A[i] + 2] - p[Z[i] + 2]);
    const mm = Math.min(w[b.a] / c[b.a], w[b.b] / c[b.b]);
    k[i] = Math.min(.4 * mm / (h * h), Math.max(b.pull, b.push) / (.002 * L0[i]));   // as stiff as the step allows
    d[i] = Math.min(.2 * Math.sqrt(k[i] * mm), .08 * mm / h);
  });
  function forces() {
    for (let i = 0; i < m; i++) {
      if (!on[i]) continue;
      const a = A[i], b = Z[i], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z) + 1e-9;
      const rate = ((v[b] - v[a]) * x + (v[b + 1] - v[a + 1]) * y + (v[b + 2] - v[a + 2]) * z) / l, s = L[i] / L0[i] - 1;
      let F = k[i] * (l - L[i]), dL = 0;
      if (F > 0) {                                  // pulled: stays longer, hardens a little, then tears
        const Y = pull[i] * (1 + 1.2 * (s > 0 ? s : 0));
        if (F > Y) { dL = (F - Y) / k[i]; F = Y; if (s > tear[i]) on[i] = 0; }
      } else {                                      // pushed: softens as it buckles, hardens once packed solid
        const q = -s; let g = q <= 0 ? 1 : q < .08 ? 1 - 2.2 * q : q < .5 ? .824 : .824 + 14 * (q - .5) * (q - .5);
        if (q > lock[i]) g += lockK[i] * (q - lock[i]) * (q - lock[i]);
        const Y = push[i] * g; if (-F > Y) { dL = (F + Y) / k[i]; F = -Y; }
      }
      if (dL) { L[i] += dL; const e = Math.abs(dL) / L0[i]; dmg[a / 3] += e; dmg[b / 3] += e; }
      if (F * rate < 0 && (s > .01 || s < -.01)) F *= back[i];   // bent steel barely springs back
      const D = d[i] * rate; F = (F + (D > push[i] ? push[i] : D < -push[i] ? -push[i] : D)) / l;
      f[a] += x * F; f[a + 1] += y * F; f[a + 2] += z * F; f[b] -= x * F; f[b + 1] -= y * F; f[b + 2] -= z * F;
    }
  }
  return { n, p, v, f, w, dmg, on, L, L0, forces };
}
```

Each step at `h = 1/3000`: zero `f`, call `forces()`, add gravity and contact, then `v += f/w*h; p += v*h`. Contact on a node: push `.09*w/h² * depth + .18*w/h * closing speed`, times .3 while it moves away, with friction up to `.5 * push`. At 1/1500 the same car bounces back at 3 m/s instead of 0.7, because links can't be stiff enough.

**Size it from energy, never by guessing:**

- **Crush zone:** the push strengths of the links crossing one slice of the nose, each times its share along the hit, add up to `½·m·v² ÷ crush depth wanted ÷ .82`. Pull strength 2.5 times push, tear .35. Make the tip about 25% weaker than the back so it folds front to back. Hood and fenders count too: take what they carry off the frame's share, or the nose comes out too stiff.
- **Safe zone (cabin, keel, engine block):** push 3 times the crush zone or more, `lock .012, lockK 16000`. It gives a hair, then the nose has to do the crushing. Put one softer layer between the two (about 1.5 times the crush zone, no lock *(estimate)*), so the firewall and door gaps shift a few cm. Cross-brace the roof and floor, or their middle nodes sag.
- **Panels:** their own grid of nodes 12 to 25 cm apart, light (1 to 3 kg a node), push about 2,000, pull 7,000, tear .17, `lock .07, lockK 120, back .06` (at .35 they throw the car off the wall). Start each with a few mm of random bow so it picks a side to buckle to. Give a hood or door what the real one has underneath: a few stiff ribs with one weak line across where it's meant to fold. Without ribs it crumples like foil. Fix panels to the structure with a few links that can fail: hinges, latch, bolts.
- **Hard lumps** (engine, wheels, axles): near-rigid clusters. Push panel nodes out of them each step, treating a wheel as a cylinder and an engine as a box. The hood tents up over the engine, wheels jam against the sill, nothing passes through.
- **Beams and decks in 2D or on a budget:** skip the panel grid. Compute the bend at two or three hinge points only, spaced about 3 cells and shifted up to 20% so they aren't even, and draw straight lines between them. Let a heavy sag come in lurches with pauses, not one smooth droop.

### Drawing it

Right physics drawn with smooth skin still looks like rubber.

Draw every simulated panel with this. New, it follows your smooth shape. Bent, it goes to stiff flats with sharp edges, and where it got shorter it folds into pleats as deep as the lost length needs. Where nodes came more than 20% apart, it rips. One mesh per panel. Two panels of about 80 nodes in all took about 3.5 ms a draw on a cloud machine, so call `draw` only while the panel moves, and use `sub` 4 on a phone.

```js
// Draws a grid of nu x nv steel nodes as pressed sheet. rest(u,v) -> [x,y,z], u and v 0..1. draw(pos): node positions, row by row.
export function sheet(THREE, nu, nv, rest, sub = 6) {
  const V3 = THREE.Vector3, V = (a, i) => new V3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), id = (i, j) => j * nu + i;
  const step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const R = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) R.push(...rest(i / (nu - 1), j / (nv - 1)));
  const read = X => R.slice(0, nu * nv).map((_, k) => {        // per node: direction, sharpest fold, length along u and v
    const i = k % nu, j = k / nu | 0, f = [], n = new V3(), d = (a, b) => V(X, a).distanceTo(V(X, b));
    const flat = (a, b, c) => { const p = V(X, a), q = V(X, b).sub(p).cross(V(X, c).sub(p)).normalize(); f.push(q); n.add(q); };
    for (const [x, y] of [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]]) if (x >= 0 && y >= 0 && x < nu - 1 && y < nv - 1) { flat(id(x, y), id(x + 1, y), id(x + 1, y + 1)); flat(id(x, y), id(x + 1, y + 1), id(x, y + 1)); }
    n.normalize(); return { n, fold: Math.max(...f.map(q => q.angleTo(n))), u: d(id(Math.max(i - 1, 0), j), id(Math.min(i + 1, nu - 1), j)), v: d(id(i, Math.max(j - 1, 0)), id(i, Math.min(j + 1, nv - 1))) };
  });
  const base = read(R), W = (nu - 1) * sub, H = (nv - 1) * sub, fine = [], tri = [], F = (g, h) => h * (W + 1) + g;
  const hu = Math.max(2, Math.round(.28 / base[nu + 1].u * sub)), hv = Math.max(2, Math.round(.30 / base[nu + 1].v * sub));   // half a pleat, in fine steps
  const zig = (x, half) => { const r = Math.floor(x / half), e = k => (k & 1 ? 1 : -1) * (.55 + .45 * Math.abs(Math.sin(k * 12.99 + nu))); return e(r) + (e(r + 1) - e(r)) * (x / half - r); };
  const axes = (X, w, n) => { const u = V(X, w[1][0]).sub(V(X, w[0][0])); u.addScaledVector(n, -u.dot(n)).normalize(); return [u, n.clone().cross(u)]; };
  for (let h = 0; h <= H; h++) for (let g = 0; g <= W; g++) {
    const i = Math.min(nu - 2, g / sub | 0), j = Math.min(nv - 2, h / sub | 0), x = g / sub - i, y = h / sub - j, a = id(i, j), c = id(i + 1, j + 1);
    const w = x >= y ? [[a, 1 - x], [a + 1, x - y], [c, y]] : [[a, 1 - y], [c, x], [c - 1, y - x]];        // the flat it sits on
    const q = new V3(), n = new V3(); for (const [k, t] of w) { q.addScaledVector(V(R, k), t); n.addScaledVector(base[k].n, t); }
    const [t1, t2] = axes(R, w, n.normalize()), off = new V3(...rest(g / W, h / H)).sub(q);
    fine.push({ w, off: off.dot(n), ou: off.dot(t1), ov: off.dot(t2), wm: Math.max(...w.map(q => q[1])), pu: zig(g, hu), pv: zig(h, hv), p: new V3(), n: new V3(), c: 0 });
    if (g < W && h < H) tri.push(F(g, h), F(g + 1, h), F(g + 1, h + 1), F(g, h), F(g + 1, h + 1), F(g, h + 1));
  }
  const geo = new THREE.BufferGeometry(), P = new Float32Array(tri.length * 3), Q = P.slice(), a = new V3(), b = new V3();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
  function draw(X) {
    const deep = s => .042 * Math.sqrt(Math.max(0, Math.min(.8, 1 - s * s)));
    const N = read(X).map((q, k) => { const o = base[k], su = q.u / o.u, sv = q.v / o.v; return { n: q.n, du: deep(su), dv: deep(sv), c: Math.max(step(.1, .35, q.fold - o.fold), step(.03, .15, 1 - Math.min(su, sv))) }; });
    for (const o of fine) {
      let lift = 0; o.p.set(0, 0, 0); o.n.set(0, 0, 0); o.c = 0;
      for (const [k, t] of o.w) { o.p.addScaledVector(V(X, k), t); o.n.addScaledVector(N[k].n, t); o.c += t * N[k].c; lift += t * (N[k].du * o.pu + N[k].dv * o.pv); }
      const [t1, t2] = axes(X, o.w, o.n.normalize());
      o.p.addScaledVector(t1, o.ou).addScaledVector(t2, o.ov).addScaledVector(o.n, o.off * (1 - o.c) + lift * o.c);     // pressed curve gives way to pleats
      o.pull = Math.max(...[[0, 1], [1, 2], [0, 2]].map(([a, b]) => { a = o.w[a][0]; b = o.w[b][0]; return V(X, a).distanceTo(V(X, b)) / V(R, a).distanceTo(V(R, b)); }));
    }
    for (let t = 0; t < tri.length; t += 3) {
      const o = [fine[tri[t]], fine[tri[t + 1]], fine[tri[t + 2]]], n = a.subVectors(o[1].p, o[0].p).cross(b.subVectors(o[2].p, o[0].p)).normalize();
      const rip = o.every(q => q.pull > 1.2 && q.wm < Math.min(.72, .3 + (q.pull - 1.2) * 1.6) + .2 * Math.abs(Math.sin(t * 7.3)));   // opens midway between nodes that came apart
      o.forEach((q, j) => { if (rip) q = o[0]; q.p.toArray(P, (t + j) * 3); b.copy(q.n).lerp(n, q.c).normalize().toArray(Q, (t + j) * 3); });   // smooth when new, flat and sharp once bent
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.computeBoundingSphere();
  }
  draw(R); return { geo, draw, rest: R };
}
```

Wind the grid so the faces point outward (swap u and v if a panel comes out dark), and leave roofs and wide flat sides out of the pleats: give them broad waves.

- **Tear by stretch, not damage.** Folded metal stays one sheet; a gap opens only where it was really pulled apart, with an uneven edge.
- **Paint stays on folded steel.** Bare metal shows in a thin line at a torn edge, and as streaks along the slide where something rubbed. Random silver patches read as camouflage.
- **Put something behind every gap:** painted inner panel, ribs, crushed radiator, decks. Black behind a tear reads as a hole in the model.
- **Give it parts to lose:** bumper, grille, lamps, badge strip, radiator, engine block, each its own piece that cracks, hangs or lands on the ground. A nose made of bare panels looks like plastic however well it folds.
- **Give creases light to catch:** clearcoat paint over an environment map with a few bright strips and a dark floor, plus one hard sun. Under flat light a perfect fold vanishes.
- **Glass:** a windshield stays in as one crazed sheet, with spokes from the hit. Side glass falls out in small bits.

## Damage that spreads right

- **It fades with distance along the load path.** Check three rings: destroyed at the hit, bent or shifted next to it (door gaps closed at the front, fender pushed into the door, wheel shoved back, hood tented), nearly clean far off. A wreck beside a spotless part looks pasted. So does a front hit that rips the tail off: if a far part breaks, its joints are reacting to a one-step jolt, so make breaking need several steps over the limit.
- **Nothing gets deleted.** A blast opens the near side, bends the edges, throws plates off as real pieces and leaves the far side standing. The hole's edge follows seams and frames, never a circle.
- **Work weakens steel.** Each overload lowers a link's strength a little; a running crack needs about a quarter less force and half the stretch to go on.
- **Parts matter:** a broken radiator leaks, a drowned boiler slows the ship, a lost generator kills the lights and then the pumps. Chain them.
- **The hit leaves evidence:** 70 to 200 broken bits that land and stay, fluid that pools slowly downhill, scrape marks on the wall too.
- **Sort by weight:** a cone barely slows a car; a one-ton block takes half its speed. Both sides feel every hit.
- **Then it stops.** Within a second or two of the last hit, motion is over: let it roll back from the wall first, then brakes on, engine cut, extra friction at a crawl, sleep under 0.05 m/s for 1.5 s. A wreck that creeps, twitches or keeps folding undoes everything before it.

## Bodies

- **Build from a real person shape** (a rigged model whose licence allows it, or one smooth skin) on 15 to 20 solid parts. More bones made it shakier, not better. Boxes and balls were the first thing called slop.
- **Masses, about 75 kg:** pelvis 11, belly 9, chest 15, head 5.5; each thigh 8.5, shin 3.7, foot 1.1, upper arm 2.3, forearm 1.4, hand .55.
- **Joint limits (radians):** knee and elbow are hinges, 0 to about 2.5 and one way only. From standing, the hip goes about 1.6 forward and .3 back, twist .6. The shoulder is a 1.5 cone around a point down, out and a little forward, twist 1.1. Each spine joint about .4. Neck .75. Loose ball joints everywhere is why a body folds backwards.
- **Muscles, not strings:** joint motors pull toward an animation pose (6 Hz, critically damped). Never hold a standing body up by pushing its parts.
- **Getting hit:** the push goes in at the contact point on the part that was struck. Drop that limb's muscle at once and win it back over about .7 s. If the feet can't stay under the weight, cut all muscle to a small rest tone over .2 s *(estimate)* and let it fall: knees give, hips drop, arms go out, head last. Friction .8, bounce .02.
- **From animation to ragdoll:** keep one set of parts for both. At the hit, start each part from its animated position with the speed it had over the last frame, so nothing pops.
- **At rest:** low joint friction so limbs settle against the ground, then sleep. Nothing hovers, no limb points at the sky.

**Planted feet.** Sliding came from three things at once: feet never pinned, walk clip faster than the body, body dragged back mid-stride. All three need fixing; it took walking slide from 15 cm a step to 3.

1. Play the clip at `ground speed ÷ the clip's own speed`, kept between .45 and 1.7, and change gait beyond that (walk about 1.1 m/s, jog 3.6, sprint 6).
2. When the heel or ball comes down, store where the *physical* foot is in the world. Hold that point by leg IK until it lifts, and carry it over as contact rolls from heel to ball.
3. If the body gets more than .32 m from it (.45 running), let it slip or take a step; never stretch the leg.
4. Ease in over .05 s and out over .1 s. Switch it off for falls, jumps, kicks and turning on the spot.

## Frame rate

- **Heavy only while it's happening.** Run the node core during the hit, usually under half a second, then freeze the shape into a plain mesh on one rigid body until something hits it again.
- **What it costs:** the car above took 3 to 5 ms of physics per frame in plain JS on a cloud machine. The full PC car, 600 nodes and 4,600 links with panels, needed C compiled to WebAssembly in a worker.
- **Phone budget *(estimate)*:** one hero object up to about 350 nodes and 2,000 links, panels included; simulate panels only where the hit lands and hang the rest on the structure; about 100 loose pieces, asleep after 2 s. If the hit can't be avoided any more, solve it a little each frame on the way in and play it back. A slow-motion beat covers the rest.
- **Build everything before the hit:** sounds, debris meshes, shaders. A game that made its sounds mid-blast froze for whole seconds.
- **Sharpness goes before physics:** drop the pixel ratio by .15 when frames average under 38 fps, and raise it by .1 above 56.

## Look before you hand it over

Take stills at the hit, +0.1 s, +0.3 s and at rest, close up, plus one wide and one side-on of the feet. For each, ask what material it looks like. "Cloth", "clay", "foil" or "gum" means go back to the structure, not the texture. Then try half and double the speed, and nudge the starting positions a few cm ten times over: a real recipe holds up, a posed one falls apart.

Not covered: water, fire, sound, tire handling, gore, and buildings coming down.
