// Two people, one rope. A real rope joins every pair at the waist for the whole race: it slows whoever runs ahead, hauls up whoever falls,
// and trips anyone else who runs into it while it is tight.
import { STEP } from './physics.js';

export const ROPE = { length: 5.5, short: 2.1, reel: 3.2, wait: 2.0, fling: 2.5, cost: .1, mend: 4 };
export class Ties {
  constructor(race) { this.R = race; this.w = race.w; this.list = []; const r = race.racers; for (let i = 0; i + 1 < r.length; i += 2) { const T = { a: r[i], b: r[i + 1], length: ROPE.length, span: 0, force: 0, load: 0, c: null, cut: null, cool: 0, pull: -9, jam: 0, last: -9 }; r[i].mate = r[i + 1]; r[i + 1].mate = r[i]; r[i].tie = r[i + 1].tie = T; this.list.push(T); } }
  hip(b) { return [b.p[0], b.p[1] + (b.S.len ? b.S.top + .15 : b.swim ? 1.2 : 1), b.p[2]]; }
  on(r) { return !!r.tie && r.tie.cut === null; }
  drop(T) { T.c?.cut(); T.c = null; }
  slash(r, by) { const T = r.tie; if (!T || T.cut !== null) return; this.drop(T); T.cut = this.R.t; this.R.note('team rope is cut', { who: r.name, by }); }
  // does the other one need a hand right now?
  need(r) { const q = r.mate; return !!q && this.on(r) && q.state === 'racing' && (q.body.is('down') || q.hole > 0 || q.off > 0 || r.tie.span > 4.7 && q.d < r.d - 1); }
  pull(r) {
    const T = r.tie, R = this.R, q = r.mate, t = R.t; if (!T || T.cut !== null || !T.c || t < T.cool || q.state !== 'racing' && q.state !== 'finished') return false; T.cool = t + ROPE.wait; T.pull = t + .55; r.act = { id: 'pull', t };
    if (q.hole > 0 || q.off > 0) { if (this.bring(q, r)) { R.note('hauls back', { who: r.name, on: q.name }); return true; } } if (q.body.is('down')) q.body.left = Math.min(q.body.left, .25);
    const back = r.d < q.d ? r : q, front = back === r ? q : r, A = back.body, B = front.body, dx = B.p[0] - A.p[0], dy = B.p[1] - A.p[1], dz = B.p[2] - A.p[2], l = Math.hypot(dx, dz) || 1; if (l > 1.1) { const v = ROPE.fling * Math.min(1, .5 + l / 6); this.w.push(A.b, dx / l * v * A.S.m, (A.swim ? .2 : .5 + Math.max(0, Math.min(1.2, dy * .6))) * A.S.m, dz / l * v * A.S.m); this.w.push(B.b, -dx / l * .5 * B.S.m, 0, -dz / l * .5 * B.S.m); back.flung = t; } r.body.energy = Math.max(0, r.body.energy - ROPE.cost); R.note('pulls the rope', { who: r.name, flings: back.name }); return true;
  }
  // put one of a pair back next to the other, on the nearest free spot
  bring(r, q) { const R = this.R, w = this.w, b = q.body, s = Math.sin(b.yaw), c = Math.cos(b.yaw); if (q.hole > 0 || q.off > 0 || q.state === 'out') return false; if (r.body !== r.foot) R.dismount(r); const f = r.foot, water = b.swim || b.S.swim; let to = null;
    for (const [k, u] of [[1.3, .5], [1.3, -.5], [1.9, 0], [.2, 1.3], [.2, -1.3], [2.8, .4], [2.8, -.4], [0, .8]]) { const x = b.p[0] - s * k + c * u, z = b.p[2] - c * k - s * u; if (w.ray(b.p[0], b.p[1] + 1, b.p[2], (x - b.p[0]), 0, (z - b.p[2]), 1, 3, false)) continue; if (water) { to = [x, b.p[1] - (b.S.swim ? .9 : 0), z]; break; } const h = w.ray(x, b.p[1] + 1.4, z, 0, -1, 0, 3); if (!h || h.n[1] < .6 || h.o.kind !== 'still') continue; if (w.ray(x, h.y + .3, z, 0, 1, 0, 1.5, 3, false)) continue; to = [x, h.y, z]; break; }
    if (!to) return false; f.endSlide(); f.swim = false; w.place(f.b, to[0], to[1] + f.off + .04, to[2], 0); w.setVel(f.b, b.v[0] * .7, 0, b.v[2] * .7); f.yaw = b.yaw; f.set('stumble', .35); f.read(); r.off = r.hole = r.stuck = r.adrift = 0; r.d = -to[2]; r.mark = r.d; r.markT = R.t; r.brought = R.t; if (r.tie) { this.drop(r.tie); r.tie.last = R.t; } return true; }
  step() {
    const R = this.R, t = R.t; for (const T of this.list) {
      const { a, b } = T, A = a.body, B = b.body; if (a.state === 'out' || b.state === 'out' || (a.state === 'finished' && b.state === 'finished')) { this.drop(T); T.gone = true; continue; } T.gone = false;
      const P = this.hip(A), Q = this.hip(B), span = T.span = Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]), ai = a.me ? b : b.me ? a : a.d < b.d ? a : b, other = ai === a ? b : a;
      // at sea nobody is left to swim: a free animal comes to the one who has none
      if (R.sea) for (const [x, y] of [[a, b], [b, a]]) { const m = x.body, f = y.body; if (!m.S.swim || f !== y.foot || !(f.swim || y.u > R.sea.wall && y.d > R.sea.ramp[1] - 14)) continue; T.lone = (T.lone || 0) + STEP; if (T.lone < 1) break; T.lone = 0; let k = null, bd = 1e9; for (const q of R.mounts) if (q.S.swim && !q.owner) { const l = Math.hypot(q.p[0] - f.p[0], q.p[2] - f.p[2]); if (l < bd) { bd = l; k = q; } } if (!k) break; if (bd > 2.5) { this.w.place(k.b, f.p[0], R.sea.y - k.S.water.draft + k.off, f.p[2] - .6, m.yaw); k.yaw = m.yaw; } k.asleep = false; this.w.rest(k.b, false); R.mount(y, k); this.w.setVel(k.b, m.v[0], 0, m.v[2]); k.read(); break; }
      if (T.cut !== null) { T.force = T.load = 0; if (t - T.cut > ROPE.mend && span < 2.8) { T.cut = null; T.length = ROPE.length; R.note('tied again', { who: a.name, on: b.name }); } else { if (span > 16 && t - T.last > 5 && t > 0) this.bring(ai, other); continue; } }
      if (T.c && (T.ba !== A || T.bb !== B || span > 11)) this.drop(T); if (span > 11) { if (t - T.last > 1.5) { if (!this.bring(ai, other)) this.bring(other, ai); T.last = t; } continue; }
      if (!T.c) { T.length = Math.max(ROPE.length, span + .1); T.c = this.w.rope(A.b, B.b, P, Q, T.length); T.ba = A; T.bb = B; }
      const want = t < T.pull ? ROPE.short : ROPE.length; T.length += Math.max(-ROPE.reel * STEP, Math.min(ROPE.reel * STEP, want - T.length)); T.length = Math.max(T.length, span - ROPE.reel * STEP); T.c.length(T.length); T.force = T.c.tension(); T.load += (T.force - T.load) * .1;
      // caught behind a rock or a wall: after two seconds the rope is walked round it
      T.jam = t > 0 && T.load > 120 && Math.min(A.speed, B.speed) < 1 && span > 4.4 ? T.jam + STEP : Math.max(0, T.jam - STEP); if (T.jam > 2) { T.jam = 0; if (!this.bring(ai, other)) this.bring(other, ai); }
      // side by side, both get their breath back sooner
      if (span < 4 && A.speed > 3 && B.speed > 3) for (const m of [A, B]) m.energy = Math.min(1, m.energy + .035 * STEP); T.close = span < 4;
    }
    if (t > 7) this._trips();
  }
  _trips() { const R = this.R, t = R.t; for (const T of this.list) { if (!T.c || T.span < 2.2 || T.length - T.span > 1.3) continue; const P = this.hip(T.a.body), Q = this.hip(T.b.body), ex = Q[0] - P[0], ez = Q[2] - P[2], L = ex * ex + ez * ez; if (L < 2) continue;
      for (const r of R.racers) { const b = r.body; if (r === T.a || r === T.b || r.state !== 'racing' || b !== r.foot || !b.ground || b.swim || b.slide > 0 || !b.is('run') || t - (r.tripped ?? -9) < 5) continue; const x = b.p[0] - P[0], z = b.p[2] - P[2], k = (x * ex + z * ez) / L; if (k < .15 || k > .85) continue; const l = Math.sqrt(L), off = (x * ez - z * ex) / l; if (Math.abs(off) > .3) continue; const y = P[1] + (Q[1] - P[1]) * k - b.p[1]; if (y < .25 || y > 1.5) continue; const vx = b.v[0] - (T.a.body.v[0] * (1 - k) + T.b.body.v[0] * k), vz = b.v[2] - (T.a.body.v[2] * (1 - k) + T.b.body.v[2] * k), rel = Math.abs(vx * ez - vz * ex) / l; if (rel < .7 && t > T.pull) continue;
        r.tripped = t; r.stop = t; b.set('stumble', .8); b.lastHit = { t, p: [b.p[0], b.p[1] + y, b.p[2]], n: [ez / l, 0, -ex / l], dv: 2, by: 'the rope' }; for (const m of [T.a.body, T.b.body]) this.w.push(m.b, -m.v[0] * .06 * m.S.m, 0, -m.v[2] * .06 * m.S.m); R.note('trips on the rope', { who: r.name, by: `${T.a.name} and ${T.b.name}` }); } } }
}
