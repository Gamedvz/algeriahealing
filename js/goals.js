'use strict';
// Checkpoints and badges. Part of the course, so phone and server place them the same way.
// spots a test runner could not reach
const NO_BADGE = {};
// ---------- checkpoints and badges ----------
Track.prototype.placeGoals = function () {
  const T = this, r = RNG(T.def.seed * 53 + 7); T.cps = []; let last = 60; for (const s of T.sec) { let z = s.z0; if (!s.i || z - last < 200 || T.len - z < 120) continue; for (let i = 0; i < 14 && (T.feat.some(f => z > f.z - 30 && z < f.z + (f.G || 6) + 26) || T.br.some(b => z > b.z0 - 8 && z < b.z1 + 8) || T.at(T.TU, z) > 0 || T.at(T.ST, z) > 0); i++) z += 7; T.cps.push(z); last = z; }
  // ten badges: on shortcuts, in the air past the lips, and on the edge of the trail
  const c = []; for (const b of T.br) if (!b.off) { const z = lerp(b.z0, b.z1, b.kind === 'skinny' ? .5 : .5), x = T.branchX(b, z), y = Math.max(T.h(x, z), T.ramp(x, z, 1e4)); c.push({ x, z, y: y + .95, w: 0 }); }
  for (const f of T.feat) if (!f.br && f.type === 'table') { const x = f.x + f.tx * 2, z = f.z + f.tz * 2; c.push({ x, z, y: T.h(x, z) + 1.7, w: 1 + r() }); }
  c.sort((a, b) => a.w - b.w); const no = z => (NO_BADGE[T.def.id] || []).some(q => Math.abs(q - z) < 9); T.badges = c.filter(b => !no(b.z)).slice(0, 8); for (let g = 0; T.badges.length < 10 && g < 300; g++) { const z = r.r(80, T.len - 70), sd = r() < .5 ? -1 : 1, x = T.at(T.X, z) + sd * T.at(T.W, z) / T.at(T.C, z) * .82; if (no(z) || T.feat.some(f => z > f.z - 14 && z < f.z + 22) || T.badges.some(b => Math.abs(b.z - z) < 62) || T.near(x, z, []).some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.1)) continue; T.badges.push({ x, z, y: T.h(x, z) + .95 }); }
  T.badges.sort((a, b) => a.z - b.z); T.badges.forEach((b, i) => { b.i = i; });
};
{ const base = Track.prototype.placeExtras; Track.prototype.placeExtras = function () { base.call(this); this.placeGoals(); }; }
