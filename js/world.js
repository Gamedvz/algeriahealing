'use strict';
// Things that live on the mountain: pickups, bridges, cabins, crowds and goats.
// the four things to collect: they hang over the road and are taken by running through them
const PICKS = {
  turbo: { name: 'Turbo. Tap it to fly', col: [255, 120, 40] }, water: { name: 'Water. Drink it to stand firm', col: [90, 180, 255] },
  axe: { name: 'Axe. Get close and swing', col: [255, 70, 60] }, rope: { name: 'Rope. Throw it at somebody ahead', col: [240, 200, 110] },
};

Track.prototype.placeExtras = function () {
  const T = this, r = RNG(T.def.seed * 977 + 3), E = T.env, L = T.len, off = (x, z) => T.edge(x, z), slope = (x, z) => Math.hypot(T.h(x + 2, z) - T.h(x - 2, z), T.h(x, z + 2) - T.h(x, z - 2)) / 4;
  const gapNear = z => T.feat.some(f => f.type === 'gap' && z > f.z - 12 && z < f.z + f.G + 12) || T.streams.some(s => Math.abs(z - s.z) < 12) || T.bars.some(k => z > k.z - 8 && z < k.z + 7);
  const lat = (z, o) => T.at(T.X, z) + o * T.at(T.W, z) / T.at(T.C, z);
  // pickups in rows of three, plus a reward on each shortcut
  T.secrets = []; T.picks = []; let bag = []; const kind = () => { if (!bag.length) { bag = ['turbo', 'turbo', 'water', 'water', 'axe', 'rope', 'axe', 'rope']; for (let i = 7; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
  for (let z = 72; z < L - 60; z += r.r(52, 78)) { let q = z; for (let i = 0; i < 12 && gapNear(q); i++) q += 9; if (gapNear(q)) continue; const n = r() < .5 ? 2 : 3, k0 = kind(); for (let i = 0; i < n; i++) { const o = n === 2 ? (i ? .42 : -.42) : (i - 1) * .56, x = lat(q, o); let k = i ? kind() : k0; if (T.near(x, q, []).some(s => Math.hypot(s.x - x, s.z - q) < s.r + .7)) continue; T.picks.push({ x, z: q, y: T.h(x, q), k, t: 0 }); } }
  for (const b of T.br) if (b.off) { const z = (b.z0 + b.z1) / 2, x = T.branchX(b, z); T.secrets.push({ x, z, y: T.h(x, z) + .9, i: T.secrets.length }); } else { const z = lerp(b.z0, b.z1, b.kind === 'skinny' ? .86 : .62), x = T.branchX(b, z); T.picks.push({ x, z, y: T.h(x, z), k: 'turbo', t: 0 }); }
  // plank bridges: the dry line across each stream
  T.bridges = []; for (const s of T.streams) { const z = s.z, hw = 6.8, x = T.at(T.X, z) + (r() < .5 ? -1 : 1) * T.at(T.W, z) * .45, sl = T.at(T.S, z), l = Math.hypot(1, sl), b = { type: 'bridge', x, z, tx: sl / l, tz: 1 / l, L: hw * 2, kw: 1.25, r0: 14, r1: 14, hw: 2 }; b.y0 = T.h(x - b.tx * hw, z - b.tz * hw) + .03; b.y1 = T.h(x + b.tx * hw, z + b.tz * hw) + .03; T.bridges.push(b); T.feat.push(b); for (let k = Math.floor((z - 30) / 16); k <= Math.floor((z + 30) / 16); k++) (T.fb[k + 8] = T.fb[k + 8] || []).push(b); }
  // cabins on flat ground
  T.cabins = []; if (E.cabins) for (let i = 0; i < 400 && T.cabins.length < E.cabins; i++) { const z = r.r(60, L - 80), x = T.at(T.X, z) + r.r(13, 34) * (r() < .5 ? -1 : 1); if (off(x, z) < 7 || slope(x, z) > .42 || gapNear(z) || T.cabins.some(c => Math.abs(c.z - z) < 260)) continue; const a = r() * TAU; T.cabins.push({ x, z, a, y: Math.min(...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([p, q]) => T.h(x + p, z + q))) }); const k = Math.floor((z + 90) / 8), o = { x, z, y: T.h(x, z), r: 3, h: 4, t: 'cabin' }; for (const q of [k - 1, k, k + 1]) (T.solid[q] = T.solid[q] || []).push(o); T.trees = T.trees.filter(t => Math.hypot(t.x - x, t.z - z) > 5); }
  // spectators
  T.crowd = []; const spec = (z0, z1, n) => { for (let i = 0; i < n; i++) { const z = r.r(z0, z1), sd = r() < .5 ? -1 : 1, x = T.at(T.X, z) + sd * (T.at(T.W, z) / T.at(T.C, z) + r.r(2, 5.4)); if (off(x, z) < 1.6 || slope(x, z) > .8) continue; T.crowd.push({ x, z, y: T.h(x, z), s: r.r(.92, 1.08), a: Math.atan2(T.at(T.X, z) - x, r.r(-1, 1)), t: r.r(.8, 1.1), k: 20 + r.i(0, 3) }); } };
  spec(-24, 34, 46); spec(L - 60, L + 34, 90); for (const f of T.feat) if (f.type === 'gap') spec(f.z + f.G + 4, f.z + f.G + 30, 26); else if (f.type === 'table' && r() < .55) spec(f.z - 4, f.z + 24, 12); T.trees = T.trees.filter(t => !T.crowd.some(c => Math.abs(c.z - t.z) < 1 && Math.abs(c.x - t.x) < 1));
};
{ const base = Track.prototype.placeSolids; Track.prototype.placeSolids = function () { base.call(this); this.placeExtras(); }; }

Object.assign(Scenery, {
  person(v) {
    const m = new PropMesh(), top = [[206, 62, 34], [44, 96, 122], [222, 176, 52], [236, 230, 214]][v], leg = [[44, 48, 58], [84, 72, 58], [36, 38, 42], [58, 74, 92]][v], skin = [[196, 148, 116], [150, 104, 76], [214, 170, 140], [112, 78, 58]][v], sw = y => y > 1.5 ? .55 : y > .8 ? .12 : 0;
    for (const s of [-1, 1]) m.cyl([[[s * .10, 0, 0], .075], [[s * .10, .45, .02], .075], [[s * .09, .88, 0], .10]], 6, leg, 250, sw);
    m.cyl([[[0, .82, 0], .165], [[0, 1.1, 0], .17], [[0, 1.38, 0], .19], [[0, 1.47, 0], .08], [[0, 1.52, 0], .06]], 8, top, 250, sw); m.cyl([[[0, 1.5, 0], .05], [[0, 1.58, .01], .10], [[0, 1.68, .01], .11], [[0, 1.76, 0], .07], [[0, 1.79, 0], .01]], 8, skin, 250, sw); m.cyl([[[0, 1.68, -.01], .118], [[0, 1.77, -.01], .085], [[0, 1.81, -.01], .01]], 8, v & 1 ? top : [52, 38, 28], 250, sw);
    const arm = (s, up) => { const e = up ? [s * .33, 1.58, .05] : [s * .30, 1.16, .06], h = up ? [s * .27, 1.92, .04] : [s * .16, 1.22, .28], st = m.v.length; m.bar([s * .19, 1.38, 0], e, .05, 5, top, 250); m.bar(e, h, .042, 5, skin, 250); for (let i = st; i < m.v.length; i++) m.v[i][5] = m.v[i][0][1] > 1.5 ? 1 : .2; }; arm(1, v !== 2); arm(-1, v !== 1); return m;
  },
  goat() {
    const m = new PropMesh(), c = [214, 200, 178], d = [92, 74, 58]; m.bar([0, .62, -.42], [0, .66, .36], .20, 9, c, 250); m.bar([0, .60, -.52], [0, .62, -.40], .14, 7, c, 250); m.bar([0, .70, .30], [0, 1.0, .56], .10, 7, c, 250); m.bar([0, 1.02, .50], [0, .94, .78], .075, 7, c, 250);
    for (const s of [-1, 1]) { for (const z of [-.34, .28]) { m.bar([s * .11, .58, z], [s * .12, .3, z + .05], .055, 5, c, 250); m.bar([s * .12, .3, z + .05], [s * .12, 0, z], .035, 5, d, 250); } m.bar([s * .05, 1.07, .52], [s * .09, 1.26, .40], .028, 5, d, 250); m.bar([s * .09, 1.26, .40], [s * .11, 1.28, .24], .018, 5, d, 250); } return m;
  },
  extras(T, m) {
    const wood = [186, 148, 108], dark = [70, 52, 40];
    for (const b of T.feat) if (b.type === 'bridge') { const deep = !T.bridges.includes(b), X = [b.tz, 0, -b.tx], P = (u, v, y) => [b.x + b.tx * u + X[0] * v, y, b.z + b.tz * u + X[2] * v], S = u => lerp(b.y0, b.y1, u / b.L + .5), n = 44; for (let i = 0; i < n; i++) { const u = -b.L / 2 + i * b.L / n, w = u + b.L / n * .9, c = 200 + (i * 71 % 50); m.quad(P(u, -b.kw, S(u)), P(u, b.kw, S(u)), P(w, b.kw, S(w)), P(w, -b.kw, S(w)), [0, 1, 0], [c, c * .82, c * .62], 254, 0, [[0, i], [b.kw, i], [b.kw, i + .9], [0, i + .9]]); } for (const s of [-1, 1]) { m.bar(P(-b.L / 2, s * b.kw, S(-b.L / 2) - .1), P(b.L / 2, s * b.kw, S(b.L / 2) - .1), .09, 6, wood, 254); if (deep) { const n = 8, top = u => S(u) + .95 - .35 * (1 - (u / b.L * 2) ** 2); for (let i = 0; i < n; i++) { const u = lerp(-b.L / 2, b.L / 2, i / n), w = lerp(-b.L / 2, b.L / 2, (i + 1) / n); m.bar(P(u, s * (b.kw + .16), top(u)), P(w, s * (b.kw + .16), top(w)), .028, 5, [206, 178, 128], 254); if (i) m.bar(P(u, s * (b.kw + .16), top(u)), P(u, s * b.kw, S(u) - .05), .014, 4, [206, 178, 128], 254); } for (const u of [-b.L / 2, b.L / 2]) m.bar(P(u, s * (b.kw + .16), S(u) - .6), P(u, s * (b.kw + .16), S(u) + 1.05), .07, 6, wood, 254); } else for (const u of [-4, -1.4, 1.4, 4]) { const p = P(u, s * b.kw, 0); m.bar([p[0], T.h(p[0], p[2]) - .4, p[2]], [p[0], S(u), p[2]], .07, 5, wood, 254); } } }
    for (const c of [...T.cabins, ...(T.homes || []).filter(h => h.kind === 'hut')]) {
      const ca = Math.cos(c.a), sa = Math.sin(c.a), W = (x, y, z) => [c.x + x * ca + z * sa, c.y + y, c.z - x * sa + z * ca], D = n => [n[0] * ca + n[2] * sa, n[1], -n[0] * sa + n[2] * ca], w = 2.7, d = 2.1, H = 2.5, tint = i => { const v = 118 + (i * 53 % 34); return [v, v * .74, v * .52]; };
      for (let i = 0; i < 11; i++) { const y = -.35 + i * .26; for (const s of [-1, 1]) { m.bar(W(-w - .2, y, s * d), W(w + .2, y, s * d), .14, 6, tint(i), 254); m.bar(W(s * w, y + .13, -d - .2), W(s * w, y + .13, d + .2), .14, 6, tint(i + 3), 254); } }
      const R = 1.5; for (const s of [-1, 1]) m.quad(W(-w - .5, H - .25, s * (d + .6)), W(w + .5, H - .25, s * (d + .6)), W(w + .5, H + R, 0), W(-w - .5, H + R, 0), D([0, .8, s * .6]), T.env.snow ? [236, 242, 250] : [96, 62, 46], T.env.snow ? 250 : 254, 0, [[0, 0], [6, 0], [6, 9], [0, 9]]);
      for (const s of [-1, 1]) { const a = m.vert(W(s * w, H - .1, -d), D([s, 0, 0]), [0, 0], tint(2), 254), b = m.vert(W(s * w, H - .1, d), D([s, 0, 0]), [3, 0], tint(2), 254), e = m.vert(W(s * w, H + R - .1, 0), D([s, 0, 0]), [1.5, 3], tint(2), 254); m.i.push(a, b, e); }
      for (const s of [-1, 1]) for (const x of [-1.4, 1.4]) { const z = s * (d + .16); m.quad(W(x - .42, .95, z), W(x + .42, .95, z), W(x + .42, 1.75, z), W(x - .42, 1.75, z), D([0, 0, s]), [255, 196, 112], T.env.night || T.env.rain ? 253 : 250, 0); } m.quad(W(-.45, -.2, d + .17), W(.45, -.2, d + .17), W(.45, 1.8, d + .17), W(-.45, 1.8, d + .17), D([0, 0, 1]), dark, 254, 0); m.box(W(1.5, H + 1.2, .5), [.3, .8, .3], [120, 112, 104], 252);
    }
    // sponsor boards along the start and finish straights (all made-up names, shown as colour blocks)
    const cols = [[226, 66, 26], [238, 231, 214], [38, 64, 74], [222, 176, 52]]; for (const [a, b] of [[-26, 30], [T.len - 56, T.len + 26]]) for (let z = a, i = 0; z < b; z += 2.6, i++) for (const s of [-1, 1]) { const q = z + 2.4, w = (y) => T.at(T.X, y) + s * (T.at(T.W, y) / T.at(T.C, y) + 1.45), x0 = w(z), x1 = w(q), y0 = T.h(x0, z), y1 = T.h(x1, q); m.quad([x0, y0 - .1, z], [x1, y1 - .1, q], [x1, y1 + .85, q], [x0, y0 + .85, z], [-s, 0, 0], cols[(i >> 1) % 4], 250, 0); }
  },
});
