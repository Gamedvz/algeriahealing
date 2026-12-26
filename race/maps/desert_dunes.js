// الصحراء — dunes, sandstone outcrops, sinkholes, and a sandstorm that closes in and clears again.
import * as THREE from 'three';
import { smooth, lerp, bump, noise, rep } from './kit.js';
import { look, puffs } from './look.js';

// distance, side, size, how many cliffs stand around it
const ROCKS = rep([[32, -21, 1.15, 5], [84, 19, 1.35, 6], [120, -33, 1.9, 6], [165, 25, 1.2, 5], [214, -20, 1.5, 6], [248, 36, 2.2, 7], [300, -30, 2.3, 7], [336, 16, 2, 6], [360, -8, 2.4, 7]].slice(0, 7), 1);
const LEN = 960, HOLES = rep([[62, 1.6, 4.2], [133, -2.2, 5], [196, 2.4, 4.4], [262, -1.4, 5.4]], 1);
export const info = { id: 'desert_dunes', name: 'Desert dunes', arabic: 'الصحراء', length: LEN,
  models: ['namaqualand_cliff_02', 'coast_land_rocks_02', 'coast_land_rocks_03', 'namaqualand_boulder_03', 'namaqualand_boulder_04', 'namaqualand_boulder_05', 'rock_07', 'rock_09', 'wild_rooibos_bush', 'Barrel_01', 'old_tyre', 'palm_a'], textures: ['aerial_beach_01', 'gravelly_sand', 'sandstone_cracks'] };
export const path = d => 14 * Math.sin(d * .019 + .4) + 5 * Math.sin(d * .051);
// one wind-built dune field: long backs, sharp crests, steep lee sides, all facing the same wind
const ridge = (p, sharp) => { const f = p - Math.floor(p); return f < sharp ? smooth(0, 1, f / sharp) ** 1.15 : 1 - (f - sharp) / (1 - sharp); };
const dunes = (x, z) => { const a = x * .86 + z * .5, b = -x * .5 + z * .86, w = 7 * noise(b * .021, 3) + 3 * noise(b * .06, 8); return 8.5 * ridge((a + w) / 47, .72) * (.65 + .5 * noise(b * .012, a * .008)) + 2.6 * ridge((a * .9 + b * .25 + w * .7) / 17, .7) * (.6 + .5 * noise(b * .04, a * .02)); };
export function height(x, z) {
  const d = -z, u = x - path(d), a = Math.abs(u), lane = smooth(3.4, 15, a), base = -d * .05 + 1.8 * Math.sin(d * .045); let y = base + dunes(x, z) * lerp(.10, 1, lane) + 2.5 * smooth(20, 60, a);
  for (const [D, U, r] of HOLES) { const q = Math.hypot(d - D, u - U) / r; if (q < 1.5) y -= q < 1 ? 3.4 * (1 - q) ** .9 * (1 - .15 * Math.sin(q * 9)) : 0, y += .32 * bump(q, 1.05, .3); }
  for (const [D, U, s] of ROCKS) { const q = Math.hypot(d - D, u - U) / s; if (q < 9) y += s * (5.6 * smooth(5.4, 3.6, q) + 3 * smooth(3.4, 1.4, q)); }
  return y + .035 * Math.sin(x * 5.2 + z * 3.1 + 2.2 * noise(x * .5, z * .5)) * (1 - .6 * lane);
}

export async function build(k) {
  k.light({ azimuth: -.62, power: 6.4, ambient: 2.2, haze: [70, 520], exposure: .92, bounce: [.80, .52, .30, 1.2] });
  const T = k.tex, R = k.rnd, detail = { map: T.sandstone_cracks.diff, nor: T.sandstone_cracks.nor, scale: .4, strength: .45, mean: .48, bump: .6, strata: ['1.12,0.90,0.70', '0.84,0.60,0.44'], strataAmount: .9 }, rock = { kind: 'rock', tint: [1.18, .92, .68], look: { detail, bright: 1.7 } }, near = { ...rock, near: 20, range: 220 };
  const mesa = k.model('namaqualand_cliff_02', { ...rock, near: 28, mid: 85, range: 900 }), slab = [k.model('coast_land_rocks_02', { ...near, look: { detail, bright: 3 } }), k.model('coast_land_rocks_03', { ...near, look: { detail, bright: 2 } })], big = [k.model('namaqualand_boulder_03', near), k.model('namaqualand_boulder_04', near), k.model('namaqualand_boulder_03', { ...near, as: 'boulder_b' })], mid = k.model('namaqualand_boulder_05', { ...near, near: 14, range: 110 }), loose = ['rock_07', 'rock_09'].map(n => k.model(n, { ...near, near: 9, range: 55, shadow: false }));
  const bush = k.model('wild_rooibos_bush', { near: 18, range: 140, look: { wind: .05 }, tint: [1.2, 1, .7] }), barrel = k.model('Barrel_01', { near: 14, range: 120 }), tyre = k.model('old_tyre', { near: 14, range: 90 });
  k.ground({ to: LEN + 60, from: -50, path, height, lat: [-150, -118, -94, -78, -66, -57, -50, -44, -39, -34.5, -30.5, -27, -24, -21, -18.5, -16.2, -14, -12, -10.2, -8.6, -7.2, -6, -5, -4.1, -3.3, -2.5, -1.7, -.9, 0, .9, 1.7, 2.5, 3.3, 4.1, 5, 6, 7.2, 8.6, 10.2, 12, 14, 16.2, 18.5, 21, 24, 27, 30.5, 34.5, 39, 44, 50, 57, 66, 78, 94, 118, 150], soils: info.textures, scales: [.15, .33, .16], tints: [[1.36, .90, .57], [1.15, .95, .78], [1, .86, .74]], bright: 1.02,
    mix: (x, z, s) => { const d = -z, a = Math.abs(x - path(d)), n = noise(x * .11, z * .11), g = smooth(5, 1.2, a + 1.5 * n) * .9; let r = 0; for (const [D, U, h] of HOLES) r = Math.max(r, smooth(1, .72, Math.hypot(d - D, x - path(d) - U) / h) * .55); for (const [D, U, h] of ROCKS) r = Math.max(r, 2 * smooth(6.2, 5, Math.hypot(d - D, x - path(d) - U) / h)); return [1 - g, g, r, 0]; } });
  const put = (H, d, u, s, sink = .55, tilt = .25) => { const x = path(d) + u, z = -d; const q = s * 1.1, y = Math.min(height(x + q, z), height(x - q, z), height(x, z + q), height(x, z - q), height(x, z)); H.add(x, y - s * sink * .6, z, R() * 6.28, s, (R() - .5) * tilt, (R() - .5) * tilt); };
  // outcrops: scanned layered cliffs in a ring, back to back, half buried in sand
  for (const [d, u, s, n] of ROCKS) { const x = path(d) + u, z = -d, y = height(x + 10 * s, z) ; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + d, r = 5.2 * s; mesa.add(x + Math.sin(a) * r, y - 1.6 * s + R() * .8, z + Math.cos(a) * r, a + (R() - .5) * .3, s * (.85 + R() * .3), 0, 0, s * (1 + R() * .55)); if (i % 2) mesa.add(x + Math.sin(a) * r * .55, y + 3.6 * s, z + Math.cos(a) * r * .55, a, s * .72, 0, 0, s * .8); }
    for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = s * (7.5 + R() * 7); put(R() < .25 ? slab[1] : big[i % 3], d + Math.cos(a) * r, u + Math.sin(a) * r, .5 + R() * s * .8, .25, .4); } }
  for (let i = 0; i < 138; i++) { const d = R() * LEN, a = 4.4 + R() * R() * 30; put(big[i % 3], d, (R() < .5 ? -1 : 1) * a, .35 + R() * 1.1); } for (let i = 0; i < 570; i++) { const d = R() * LEN; put(mid, d, (R() < .5 ? -1 : 1) * (3 + R() * R() * 22), .4 + R() * 1.1); }
  for (let i = 0; i < 5400; i++) { const d = -10 + R() * (LEN + 10), q = 3 * noise(d * .2, 4); put(loose[i % 2], d, q + (R() + R() - 1) * 6, .7 + R() * 1.8, .1, 1); }
  for (const [D, U, r] of HOLES) for (let i = 0; i < 22; i++) { const a = R() * 6.28, q = r * (1.08 + R() * .4); put(i % 4 ? mid : big[i % 2], D + Math.cos(a) * q, U + Math.sin(a) * q, i % 4 ? .5 + R() * .8 : .3 + R() * .3, .7, .2); }
  for (let i = 0; i < 270; i++) { const d = R() * LEN; put(bush, d, (R() < .5 ? -1 : 1) * (4 + R() * 18), .8 + R() * .8, .04, .1); } for (const [d, u] of [[50, 4.2], [51, 4.7], [156, -4.6], [230, 5]]) put(barrel, d, u, 1, .15, .5); for (const [d, u] of [[49, 5.1], [157, -5.4], [231, 4.2]]) put(tyre, d, u, 1, .2, .8);
  // date palms in small groves, where a dune gives shelter
  const card = await k.picture('textures/palms.webp'), palm = k.model('palm_a', { near: 20, mid: 52, range: 300, cast: 1, tint: [.50, .46, .32], paint: { Leaf: [.50, .56, .28, 1], Trunk: [.62, .52, .38, 1] }, look: { wind: .010, glow: .25, dull: true }, far: k.cut(card, [0, 4], 8.9, 9.5, { pair: 1, wind: .006, glow: .4, tint: [1.1, .98, .78] }) });
  for (const [d, u, n] of rep([[22, 9, 3], [47, -9, 2], [72, 8.5, 2], [108, 9.5, 4], [146, -10, 3], [182, -8.5, 2], [203, 10, 4], [236, -9, 3], [272, 9, 3], [306, -11, 3]])) for (let i = 0; i < n; i++) { const e = d + i * 3.1, w = u + Math.sign(u) * (Math.sin(i * 2.4 + d) + 1) * 2.2, x = path(e) + w; if (ROCKS.some(([D, U, s]) => Math.hypot(e - D, w - U) < 8.5 * s)) continue; palm.add(x, height(x, -e) - .25, -e, i * 2.1 + d, .62 + .3 * Math.abs(Math.sin(d * 3 + i)), Math.sin(d + i) * .07, Math.cos(d * 2 + i) * .07); }
  k.bake({ spread: .010, normalBias: .1 });
  // sand running low over the ground, and thicker sheets that arrive with the storm
  const row = (n, w, h, s) => Array.from({ length: n }, () => { const d = R() * LEN, x = path(d) + (R() - .5) * w, z = -d; return [x, height(x, z) + h * (.3 + R()), z, s * (.6 + R() * .8), .7 + R() * .6, R()]; });
  const low = puffs(row(330, 34, .35, 2.6), { color: 0xd9a877, opacity: .20, rise: .08, drift: [3.4, 2.0], life: 4, grow: .9, stretch: 2.6 }), high = puffs(row(260, 70, 5, 11), { color: 0xc9925f, opacity: .30, rise: .3, drift: [7, 4], life: 5, grow: .8, stretch: 1.6 }); k.root.add(low, high);
  const D = look.uDust.value, H = look.uHaze.value, sky = k.sun.intensity, amb = k.scene.environmentIntensity; D.set(.80, .565, .36, 0);
  k.tick(t => { const c = (t + (k.watching === 2 ? 22 : 0)) % 44, s = k.storm = smooth(12, 21, c) * smooth(38, 29, c); D.w = s * .93; H.set(lerp(70, 1, s), lerp(520, 34, s)); k.sun.intensity = lerp(sky, 1.5, s); k.scene.environmentIntensity = lerp(amb, 1.5, s); high.material.uniforms.op.value = .30 * s; high.visible = s > .02; low.material.uniforms.op.value = .12 + .2 * s; });
  const at = (d, u, h) => { const x = path(d) + u; return [x, height(x, -d) + h, -d]; };
  k.camera('Dunes', at(12, 0, 2), at(40, -1, 1.6)); k.camera('Sinkhole', at(54, .6, 2.6), at(62, 1.6, 1.5)); k.camera('Sandstorm', at(96, 0, 2), at(125, 0, 1.6)); k.camera('Rock close', at(76, .5, 1.7), at(84, 11, 1.2)); k.camera('Outcrop', at(190, 3, 2.4), at(214, -16, -4)); k.camera('From above', at(10, 26, 34), at(90, 0, 0));
}
