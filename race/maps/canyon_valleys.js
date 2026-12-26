// الوادي — a road cut into the side of a deep gorge. Every rock is a photo scan (Poly Haven, CC0).
import * as THREE from 'three';
import { smooth, lerp, bump, noise, rep } from './kit.js';

const LEN = 960, FLOOR = -30;
export const info = { id: 'canyon_valleys', name: 'Canyon valleys', arabic: 'الوديان', length: LEN,
  models: ['mountainside', 'namaqualand_cliff_01', 'namaqualand_cliff_02', 'rock_face_01', 'namaqualand_boulder_02', 'namaqualand_boulder_03', 'namaqualand_boulder_04', 'namaqualand_boulder_06', 'coast_land_rocks_02', 'rock_07', 'rock_09', 'quiver_tree_01'],
  textures: ['rocky_trail', 'ganges_river_pebbles', 'rock_face_03'] };

export const path = d => 15 * Math.sin(d * .021) + 7 * Math.sin(d * .047 + 1.2) - 15 * .0 ;
const roadY = d => -d * .035 + 1.6 * Math.sin(d * .031), width = d => 3.6 + .9 * noise(d * .05, 3), gorge = d => 46 + 9 * noise(d * .02, 9);
const bed = (x, d) => FLOOR - d * .03 + 1.3 * noise(x * .07, d * .05);
// two uneven steps of rock, never a staircase: both the set-back and the height of each step wander along the gorge
const step = (z, k) => [2.9 + .9 * noise(z * .06, k), 9.5 + 3.4 * noise(z * .031, k + 4), 9 + 2.6 * noise(z * .037, k + 8)];
const tiers = (o, z, k) => { const [a, b, h] = step(z, k); return h * smooth(a, a + 3, o) + 21 * smooth(b, b + 6, o) + .22 * Math.max(0, o) + 1.6 * noise(o * .13, z * .13) * smooth(4, 7, o) + 5 * noise(o * .05, z * .05) * smooth(16, 30, o); };
const rim = d => width(d) + .7 + .6 * noise(d * .23, 5);
export function height(x, z) {
  const d = -z, u = x - path(d), y = roadY(d), w = width(d), G = gorge(d), rough = .1 * noise(x * .6, z * .6) + .04 * noise(x * 1.9, z * 1.9);
  if (u < -w) return y + rough + tiers(-u - w, z, 1);
  const e = u - rim(d), b = bed(x, d); if (e < 0) return y + rough;
  const far = u - G; if (far > 0) return b + rough + tiers(far, z, 30) + 9 * smooth(2.8, 6, far);
  const down = y - b, q = 1.6 * noise(z * .05, 60), t = 15 * smooth(q * .3, 5 + q, e); return lerp(y - t, b, smooth(5 + q, 20, e)) + rough + (1.3 * noise(x * .16, z * .16) + .5 * noise(x * .45, z * .45)) * smooth(5, 10, e) * smooth(1, -9, far) + 1.8 * smooth(-9, 0, far);
}

export function build(k) {
  k.light({ azimuth: .42, power: 6, ambient: 2.7, haze: [70, 420], exposure: .95, bounce: [.75, .50, .33, 1.5] });
  const T = k.tex, detail = { map: T.rock_face_03.diff, nor: T.rock_face_03.nor, scale: .42, strength: .55, mean: .27, bump: .7, strata: ['1.10,0.86,0.66', '0.80,0.60,0.47'], strataAmount: .8 }, rock = { kind: 'rock', look: { detail, bright: 1.75 }, tint: [1.15, .95, .76] }, small = { kind: 'rock', look: { detail: { ...detail, strataAmount: .35 }, bright: 1.6 }, tint: [1.0, 1.0, .95] };
  const wall = { ...rock, near: 26, mid: 80, range: 900, cast: 1 }, A = k.model('mountainside', wall), B = k.model('namaqualand_cliff_02', wall), C = k.model('namaqualand_cliff_01', { ...wall, look: { detail, bright: 1.7 } }), F = k.model('rock_face_01', { ...small, near: 22, range: 160 });
  const big = [k.model('namaqualand_boulder_03', { ...small, near: 24, range: 260 }), k.model('namaqualand_boulder_04', { ...small, near: 24, range: 260 }), k.model('namaqualand_boulder_02', { ...small, near: 24, range: 260 })], mid = k.model('namaqualand_boulder_06', { ...small, near: 16, range: 110 }), slab = k.model('coast_land_rocks_02', { ...small, near: 22, range: 200 }), loose = [k.model('rock_07', { ...small, near: 9, range: 60, shadow: false }), k.model('rock_09', { ...small, near: 9, range: 45, shadow: false })];
  const tree = k.model('quiver_tree_01', { near: 14, range: 260, look: { bright: 1.1 } });
  k.ground({ to: LEN + 20, path, height, lat: [-70, -50, -36, -30, -27, -25, -23, -20, -17, -15.5, -14, -12, -9.5, -8, -6.7, -5.4, -4.5, -3.6, -2.7, -1.8, -.9, 0, .9, 1.8, 2.7, 3.5, 4.1, 4.7, 5.3, 6, 7, 8.2, 9.6, 11.2, 13, 15, 17.2, 19.6, 22, 24.5, 27, 29.5, 32, 35, 38, 41, 44, 47, 49.5, 51.5, 53.5, 56, 58.5, 61, 63.5, 66, 69, 72, 76, 84, 100, 125], soils: info.textures, scales: [.36, .30, .12], tints: [[1.35, 1.05, .82], [1.2, 1.02, .86], [1.15, .92, .74]], bright: 1.05,
    mix: (x, z, s, y) => { const d = -z, u = x - path(d), w = width(d), G = gorge(d), n = noise(x * .15, z * .15), r = smooth(.55, 1.1, s + .15 * n), bed = bump(u, G * .62 + 5 * Math.sin(d * .03), 7) * (1 - r); return [Math.max(0, 1 - r - bed), bed + .25 * smooth(.1, .6, n) * (1 - r), r, 0]; } });
  const R = k.rnd, side = (d, u) => [path(d) + u, -d], turn = d => Math.atan2(path(d + 3) - path(d - 3), 6);
  // Walls: scanned cliffs in tiers, each standing back from the one below. A cliff faces +z in its own file.
  const face = (H, d, u, y, s, dir, lean = 0) => { const [x, z] = side(d, u); H.add(x, y, z, dir * Math.PI / 2 - turn(d) + (R() - .5) * .35, s, lean, (R() - .5) * .06, s * (.92 + R() * .3)); };
  const WIDE = new Map([[A, 10.2], [B, 20.2], [C, 8.3]]), row = (off, y, s, dir, pick) => { for (let d = -34; d < LEN + 20;) { const H = pick(), l = WIDE.get(H) * s * .64, sc = s * (.92 + R() * .2); d += l / 2; face(H, d, off(d) + (R() - .5) * 1.2, y(d) - .8 - R(), sc, dir); d += l / 2; } }, any = p => () => R() < p ? A : B;
  row(d => -width(d) - 2.7, d => roadY(d) - .5, 1.12, 1, any(.55)); row(d => -width(d) - step(-d, 1)[1] - 2.2, d => roadY(d) + step(-d, 1)[2] - 1.5, 2.25, 1, any(.72));
  row(d => gorge(d) + 2.2, d => FLOOR - d * .03 + .5, 1.75, -1, any(.6)); row(d => gorge(d) + step(-d, 30)[1] + 2.2, d => FLOOR - d * .03 + step(-d, 30)[2] + 9, 2.4, -1, any(.7));
  row(d => rim(d) + 3.2, d => roadY(d) - 20.5, 1.45, 1, any(.8)); row(d => rim(d) + .5, d => roadY(d) - 10.9, .86, 1, () => R() < .4 ? A : R() < .8 ? B : C); row(d => rim(d) + 7.5, d => FLOOR - d * .03 - 2.5, 1.1, 1, any(.5));
  const put = (H, d, u, s, sink = .12, tilt = .2) => { const [x, z] = side(d, u); H.add(x, height(x, z) - s * sink, z, R() * 6.28, s, (R() - .5) * tilt, (R() - .5) * tilt); };
  // broken rock at the foot of every wall: large, then middle, then stones
  for (let i = 0; i < 270; i++) { const d = -20 + R() * (LEN + 30), G = gorge(d); put(big[i % 3], d, R() < .6 ? G - 1 - R() * 9 : 17 + R() * 9, .9 + R() * R() * 2.4, .2, .7); }
  for (let i = 0; i < 78; i++) { const d = -10 + R() * LEN; put(slab, d, 22 + R() * (gorge(d) - 28), .7 + R() * .6, .25, .1); }
  for (let i = 0; i < 180; i++) { const d = -20 + R() * (LEN + 30), w = width(d); put(big[i % 3], d, -w - .4 - R() * .8, .35 + R() * .5, .2, .6); }
  for (let i = 0; i < 780; i++) { const d = -20 + R() * (LEN + 30), w = width(d); put(mid, d, R() < .45 ? -w + .5 - R() * 1.4 : R() < .3 ? w + .2 + R() * .7 : 18 + R() * (gorge(d) - 20), .4 + R() * .9, .2, .8); }
  for (let i = 0; i < 9000; i++) { const d = -20 + R() * (LEN + 30), w = width(d), q = R(); put(loose[i % 2], d, q < .5 ? -w + 1.1 - R() * R() * 1.8 + (R() - .5) * .5 : q < .75 ? w + .7 - R() * R() * 1.6 : (R() - .5) * 2 * w, (i % 2 ? 1.2 : .8) + R() * 1.6, .1, 1); }
  for (let i = 0; i < 330; i++) { const d = -20 + R() * (LEN + 30); put(i % 5 ? big[i % 3] : slab, d, R() < .5 ? gorge(d) + 20 + R() * 40 : -width(d) - 21 - R() * 30, 1 + R() * R() * 3, .3, .5); }
  // hero boulders at the bends, resting on the outer edge
  for (const [d, u, s, n] of rep([[38, 3.6, 1.15, 0], [92, 3.4, 1.0, 1], [147, -2.9, 1.2, 1], [205, 3.5, 1.3, 0], [262, -2.7, 1.1, 2]], 1)) put(big[n], d, u, s, .2, .15);
  for (let i = 0; i < 138; i++) { const d = R() * LEN, w = width(d), q = R(); put(tree, d, q < .35 ? w + .3 + R() * .5 : 19 + R() * (gorge(d) - 24), 1 + R() * .9, .02, .1); }
  k.bake({ spread: .012 });
  const at = (d, u, h) => { const [x, z] = side(d, u); return [x, roadY(d) + h, z]; };
  const low = (d, u, h) => { const [x, z] = side(d, u); return [x, height(x, z) + h, z]; };
  k.camera('Road', at(18, -.6, 1.9), at(42, .4, .9)); k.camera('Edge', at(70, 3.1, 2.4), at(108, 13, -11)); k.camera('Gorge', at(150, 30, 9), at(205, 12, -9)); k.camera('Riverbed', low(120, 30, 2), low(165, 27, 9)); k.camera('Rock close', at(90.2, 1.2, 1.5), at(92.4, 3.5, .5)); k.camera('From above', at(60, 24, 62), at(140, 12, -10));
}
