// Lighter copies of a model for phones: same points and textures, fewer triangles. Made once, while the map loads.
let S = null; export async function loadSlim() { if (!S) { const m = await import('meshopt-simplify'); await m.MeshoptSimplifier.ready; S = m.MeshoptSimplifier; S.useExperimentalFeatures = true; } return S; }
export const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
const done = new WeakMap();
// soft: stone and bark, where a seam may close. Machines, houses and furniture keep their hard edges
export function slim(g, keep, error = .06, prune = false, soft = false) {
  if (!S || !g.index || keep >= 1) return g; const had = done.get(g)?.[keep + '/' + error]; if (had) return had; const p = g.attributes.position, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); }
  const want = Math.floor(g.index.count * keep / 3) * 3; let [I] = S.simplify(Uint32Array.from(g.index.array), P, 3, Math.floor(g.index.count * keep / 3) * 3, error, prune ? ['Prune'] : []);
  // far copies: where torn seams hold everything in place, close the seams first
  if (soft && error >= .03 && I.length > want * 1.3) { const M = new Map(), W = Uint32Array.from(g.index.array, i => { const k = Math.round(P[i * 3] * 400) + ',' + Math.round(P[i * 3 + 1] * 400) + ',' + Math.round(P[i * 3 + 2] * 400); return M.get(k) ?? (M.set(k, i), i); }), [J] = S.simplify(W, P, 3, want, error, ['Prune']); if (J.length < I.length && J.length) I = J; }
  if (soft && error >= .2 && I.length > want * 1.25) I = cells(I, P, want);
  if (soft && error >= .03 && I.length > want * 1.3) I = biggest(I, P, want);
  const o = g.clone(); o.setIndex(p.count > 65535 ? [...I] : [...Uint16Array.from(I)]); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; if (!done.has(g)) done.set(g, {}); done.get(g)[keep + '/' + error] = o; return o;
}
// far copies of trees: hundreds of loose twigs, each too small to simplify. The large limbs stay, the smallest twigs go
function biggest(I, P, want) {
  const at = new Map(), up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, id = i => { const k = Math.round(P[i * 3] * 400) + ',' + Math.round(P[i * 3 + 1] * 400) + ',' + Math.round(P[i * 3 + 2] * 400); let n = at.get(k); if (n === undefined) { at.set(k, n = up.length); up.push(n); } return n; }, V = Array.from(I, id);
  for (let i = 0; i < V.length; i += 3) { const a = root(V[i]); up[root(V[i + 1])] = a; up[root(V[i + 2])] = root(a); }
  const G = new Map(); for (let i = 0; i < V.length; i += 3) { const k = root(V[i]); let c = G.get(k); if (!c) G.set(k, c = { t: [], a: 0 }); c.t.push(i); const [x, y, z] = [I[i], I[i + 1], I[i + 2]].map(j => [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]]), u = [y[0] - x[0], y[1] - x[1], y[2] - x[2]], v = [z[0] - x[0], z[1] - x[1], z[2] - x[2]]; c.a += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }
  if (G.size < 6) return I; const out = []; for (const c of [...G.values()].sort((a, b) => b.a - a.a)) { if (out.length && out.length + c.t.length * 3 > want) continue; for (const i of c.t) out.push(I[i], I[i + 1], I[i + 2]); } return Uint32Array.from(out);
}
// the furthest copy of a rock made of many loose shells: points that fall into the same small cube become one point
function cells(I, P, want) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of I) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); let best = I;
  for (let n = 26; n >= 5; n--) { const M = new Map(), c = size / n, at = i => { const k = ((P[i * 3] - lo[0]) / c | 0) + ((P[i * 3 + 1] - lo[1]) / c | 0) * 64 + ((P[i * 3 + 2] - lo[2]) / c | 0) * 4096; return M.get(k) ?? (M.set(k, i), i); }, O = [], had = new Set(); for (let j = 0; j < I.length; j += 3) { const a = at(I[j]), b = at(I[j + 1]), d = at(I[j + 2]); if (a === b || b === d || a === d) continue; const key = [a, b, d].sort((x, y) => x - y).join(); if (had.has(key)) continue; had.add(key); O.push(a, b, d); } if (O.length >= 60) best = O; if (O.length <= want * 1.1) break; }
  return Uint32Array.from(best);
}
