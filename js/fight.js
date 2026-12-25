'use strict';
// RACE ACTIONS: rope, holds, axe, spit, bottles, dancing. Part of the shared core, so phone and server agree on every one of them.
// A player's own part (starting a move, cooldowns, turbo) is predicted on his phone. What it does to somebody else is
// decided once, in FightWorld, by the host online or by the phone offline. No Math.random(), no clock.
//   at: moment the hand gets there, win: how long it stays out for somebody to be touched, dur: length of the move,
//   g: cooldown group, cd: cooldown in seconds, reach: from where he goes for it, touch: from where the hand really arrives
const ACTS = [null,
  { id: 'rope', name: 'Rope', at: .34, dur: .70, g: 'cdO', cd: 1, hold: 2.1, slow: .62 },
  { id: 'shirt', name: 'Shirt', at: .20, win: .42, dur: .90, g: 'cdG', cd: 6, reach: 2.4, touch: 1.04, hold: 1.5, slow: .52 },
  { id: 'hair', name: 'Hair', at: .22, win: .38, dur: .88, g: 'cdG', cd: 6, reach: 2.2, touch: .98, hold: 1.3, slow: .60 },
  { id: 'axe', name: 'Axe', at: .30, win: .28, dur: .78, g: 'cdO', cd: 1.1, reach: 2.7, touch: 1.32 },
  { id: 'spit', name: 'Spit', at: .26, dur: .52, g: 'cdS', cd: 6 },
  { id: 'use', name: 'Drink', at: .46, dur: .92, g: 'cdB', cd: 1 },
  { id: 'dance', name: 'Dance', at: 2.2, dur: 2.5, g: 'cdB', cd: 1 },
], AI_ = Object.fromEntries(ACTS.map((a, i) => a && [a.id, i]).filter(Boolean));
// 1, 2: held in the hand. 3 only flies. 4, 5: kept at the belt
const ITEM = [null, { id: 'axe', name: 'Axe', r: .20 }, { id: 'rope', name: 'Rope', r: .25 }, { id: 'spit', name: 'Spit', r: .05 }, { id: 'turbo', name: 'Turbo', r: .08 }, { id: 'water', name: 'Water', r: .08 }], ITEMN = { axe: 1, rope: 2, turbo: 4, water: 5 };
const HAUL = [0, 1.2, 3.0, 2.6], TURBO = 3, ROPE = 15, FIGHT_FROM = 4;                            // seconds of turbo, length of the rope; nobody is attacked in the first seconds
// numbers that belong to a runner and travel with his state
const FT_NUM = ['act', 'actT', 'actH', 'tgt', 'held', 'heldBy', 'holdT', 'esc', 'prot', 'heat', 'cdG', 'cdS', 'cdO', 'cdB', 'turbo', 'blind', 'reK', 'reT', 'item', 'pod', 'wasAct', 'reD', 'used', 'dn'];

const Fight = {
  clear(r) { for (const k of FT_NUM) r[k] = 0; r.tgt = r.heldBy = -1; },
  // a respawn or a fall ends whatever he was doing
  let(r) { r.act = r.actT = r.actH = r.held = r.holdT = r.esc = r.turbo = 0; r.tgt = r.heldBy = -1; },
  // the place with musicians he is running through: its number, or 0
  spot(r) { const S = r.track.spots; if (S) for (let i = 0; i < S.length; i++) if (Math.abs(S[i].z - r.c[2]) < S[i].r) return i + 1; return 0; },
  can(r, a) {
    const A = ACTS[a]; if (!A || r.state !== 'run' || r.finT != null || r.act || r.held || r.rollT > 0 || r.vault || r[A.g] > 0) return false;
    return a === AI_.axe ? r.item === 1 : a === AI_.rope ? r.item === 2 : a === AI_.use ? r.pod > 0 : a === AI_.dance ? r.ground && !r.sliding && (n => n > 0 && n !== r.dn)(this.spot(r)) : true;
  },
  // his own side of things, 120 times a second
  own(r, dt, time) {
    for (const k of ['prot', 'cdG', 'cdS', 'cdO', 'cdB', 'turbo', 'blind', 'reT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (r.heat > 0) r.heat = Math.max(0, r.heat - .16 * dt); if (r.reT <= 0) r.reK = 0;
    const I = r.inp, a = I.act | 0, first = a && !r.wasAct; r.wasAct = a ? 1 : 0;
    if (r.state !== 'run') { if (r.act || r.held) this.let(r); return; }
    // held: every tap on anything helps to tear loose
    if (r.held) { r.esc = Math.max(0, r.esc - .22 * dt); r.calm = Math.max(r.calm, .2); if (r.bal > 25) r.bal -= 6 * dt; r.wf -= HAUL[r.held] * dt; if (first || I.jump && !r.wasTap || I.slide && !r.wasTap2) { r.esc += .155; const s = Math.floor(r.esc * 13) & 1 ? 1 : -1; r.wl += s * .85; r.wf += .5; r.ev('tug'); } r.wasTap = I.jump; r.wasTap2 = I.slide; if (r.esc >= 1) { r.held = 0; r.broke = 1; r.prot = 4; r.esc = 0; r.heldBy = -1; } return; }
    r.wasTap = I.jump; r.wasTap2 = I.slide;
    if (first && this.can(r, a) && (a >= AI_.use || time > FIGHT_FROM)) {
      const A = ACTS[a]; r[A.g] = A.cd; if (a === AI_.use && r.pod === 4) { r.pod = 0; r.used = 4; this.rush(r, TURBO); } else { if (a === AI_.use) r.used = r.pod; if (a === AI_.dance) r.dn = this.spot(r); r.act = a; r.actT = 0; r.actH = 0; r.tgt = -1; r.ev('act', { a }); }
    }
    if (r.act) {
      const A = ACTS[r.act]; r.actT += dt; if (r.actH === 2) return;      // holding on: ends when the world says so
      if (r.act === AI_.dance && (I.jump || I.slide)) { r.act = r.actT = r.actH = 0; return; }        // he can always run on
      if (r.actH === 0 && r.actT >= A.at) { r.actH = 1; r.fire = r.act; if (r.act === AI_.use) this.use(r); if (r.act === AI_.rope) { r.shot = r.item; r.item = 0; } if (r.act === AI_.dance) { r.bal = 100; r.blind = 0; this.rush(r, 3.4); r.ev('danced'); } }
      if (r.actT >= A.dur) { r.act = r.actT = r.actH = 0; r.tgt = -1; }
    }
  },
  rush(r, t) { r.turbo = Math.max(r.turbo, t); r.sliding = false; r.ev('turbo'); },
  // water: steady on his feet again, clear eyes, and a little extra pace
  use(r) { r.pod = 0; r.bal = 100; r.wl = r.wf = r.tl = r.tf = 0; r.stumT = r.blind = 0; r.turbo = Math.max(r.turbo, 1); r.ev('drank'); },
  // how much of his speed he can use right now
  pace(r) { let k = 1; if (r.held) k *= ACTS[r.held].slow; if (r.act === 2 || r.act === 3) k *= r.actH === 2 ? .92 : 1.10; else if (r.act === AI_.dance) k *= .50; if (r.blind > 0) k *= .90; if (r.turbo > 0) k *= 1.27; return k; },
};

// what runners do to each other, and everything that flies: once per tick, 60 times a second
class FightWorld {
  constructor(core) { this.c = core; this.L = core.racers; this.shots = []; this.fx = []; this.n = 0; this.tick = 0; this.pair = new Map(); }
  by(id) { return this.L.find(r => r.id === id); }
  say(t, o) { this.fx.push({ t, ...o }); }
  // each phone is a different fraction of a second behind: compare both runners at the same moment of the race
  rel(a, b) { const k = clamp((a.m.s - b.m.s) * PH.dt, -.5, .5), ax = Math.sin(a.yaw), az = Math.cos(a.yaw), dx = b.c[0] + b.v[0] * k - a.c[0], dz = b.c[2] + b.v[2] * k - a.c[2]; return { f: dx * ax + dz * az, s: dx * az - dz * ax, d: Math.hypot(dx, dz), y: b.c[1] - a.c[1], dx, dz }; }
  foe(r, o) { return o !== r && o.state === 'run' && o.finT == null && !(r.team != null && r.team === o.team && !this.c.o.ff); }
  target(r, A, grab) {
    let best = null, bd = 9; for (const o of this.L) { if (!this.foe(r, o)) continue; const q = this.rel(r, o); if (Math.abs(q.y) > 1.3 || q.d > A.reach || q.f < (grab ? -.15 : -.55) || Math.abs(q.s) > (grab ? .95 : 1.35)) continue; const w = q.d + (o.prot > 0 ? 2 : 0); if (w < bd) { bd = w; best = o; } } return best;
  }
  // the same trick on the same person works less and less; three attacks in a row and he is left alone for a while
  worn(r, o, a) { const k = r.id * 1000 + o.id * 20 + a, t = this.pair.get(k), n = t != null && this.tick - t < 540 ? .5 : 1; this.pair.set(k, this.tick); return n; }
  mark(o, n = 1) { o.heat += n; if (o.heat >= 2.6) { o.heat = 0; o.prot = Math.max(o.prot, 5); } o.touched = true; }
  // dx, dz: the way the blow goes, kept as an angle from his own heading so that every phone shows the same jolt
  react(o, k, t, dx = 0, dz = 0) { o.reK = k; o.reT = t; o.reD = dx || dz ? wrapPi(Math.atan2(dx, dz) - o.yaw) : k === 6 || k === 7 ? Math.PI : 0; }
  release(h, v, how) {
    const rope = h.act === 1; if (v && v.heldBy === h.id) { v.held = 0; v.heldBy = -1; v.esc = 0; v.touched = true; } h.act = h.actH = h.actT = h.holdT = 0; h.tgt = -1; h.touched = true;
    if (how === 'free') { h.cdG = Math.max(h.cdG, 7); const ax = h.c[0] - v.c[0], az = h.c[2] - v.c[2]; if (!rope) { this.react(h, 5, .5, ax, az); h.shove(18, 'shove', .45, ax, az); } this.say('free', { a: h.id, b: v.id, k: rope ? 1 : 0 }); }
  }
  step() {
    this.tick++; const L = this.L, dt = TICK;
    for (const r of L) {
      // --- moves that get there in this tick, and hands that are still out ---
      const a = r.fire; r.fire = 0; if (a && r.state === 'run') { const A = ACTS[a]; if (A.win) r.tgt = -1; else if (a === AI_.spit) this.launch(r, 3); else if (a === AI_.rope) { if (r.shot) this.launch(r, 2); r.shot = 0; } else if (a === AI_.use || a === AI_.dance) { r.touched = true; this.say(a === AI_.use ? 'use' : 'dance', { a: r.id, k: r.used }); } }
      if (r.act && r.actH === 1 && ACTS[r.act].win) this.reach(r, r.act, ACTS[r.act], dt);
      if (r.act && r.act < 4 && r.actH === 2) (r.act === 1 ? this.haul(r, dt) : this.pull(r, dt)); else if (r.held && !(this.by(r.heldBy) && this.by(r.heldBy).actH === 2 && this.by(r.heldBy).tgt === r.id)) { r.held = 0; r.heldBy = -1; r.esc = 0; r.touched = true; }
      // whoever goes down loses what he had in his hand
      if (r.state === 'fall' && r.item) { this.launch(r, r.item, 1); r.item = 0; r.touched = true; }
    }
    this.fly(dt);
  }
  // the hand is out: he throws himself towards the other one, and only when he is close enough for his arm does anything happen
  reach(r, a, A, dt) {
    if (r.state !== 'run') return; const late = r.actT >= A.at + A.win, v = this.target(r, A, a < 4), id = v ? v.id : -1; if (id !== r.tgt) { r.tgt = id; r.touched = true; }
    if (v) {
      const q = this.rel(r, v); if (q.d <= A.touch) { r.actH = 3; r.actT = Math.max(r.actT, A.at + A.win); r.touched = true; return a < 4 ? this.grab(r, a, A, v) : this.chop(r, v, q); }
      const g = Math.min(a < 4 ? 3.4 : 4.4, (q.d - A.touch + .12) * 9), k = 1 - Math.exp(-14 * dt), wx = v.v[0] + q.dx / q.d * g, wz = v.v[2] + q.dz / q.d * g, ex = clamp((wx - r.v[0]) * k, -.7, .7), ez = clamp((wz - r.v[2]) * k, -.7, .7); if (ex * q.dx + ez * q.dz > 0) { r.v[0] += ex; r.v[2] += ez; if (this.tick % 4 === 0) r.touched = true; }
    }
    // the arm closes on nothing, and his weight goes after it
    if (late) { r.actH = 3; r.touched = true; this.say('whiff', { a: r.id, b: id, k: a }); r.shake(a < 4 ? 6 : 9, 'shove', .12, 0, 1); }
  }
  grab(r, a, A, v) {
    if (v.prot > 0 || v.safe > 0 || v.held || v.sliding || v.rollT > 0 || v.dodgeT > .1 || r.held) { this.say(v.dodgeT > .1 ? 'dodged' : 'whiff', { a: r.id, b: v.id, k: a }); r.shake(6, 'shove', .12, 0, 1); return; }
    this.tie(r, v, a); this.say('grab', { a: r.id, b: v.id, k: a });
    // the first jerk: he is stopped short, the other one is pulled off his feet a little
    v.shake(7, 'shove', 0, 0, -1); r.wf += .9; v.v[0] *= .90; v.v[2] *= .90;
  }
  tie(r, v, a) {
    if (v.act) { if (v.actH === 2) this.release(v, this.by(v.tgt)); v.act = v.actT = v.actH = 0; }
    r.act = a; r.actH = 2; r.tgt = v.id; r.holdT = 0; r.wk = this.worn(r, v, a); v.held = a; v.heldBy = r.id; v.esc = 0; v.turbo = 0; v.wasTap = v.wasTap2 = true; r.touched = v.touched = true;
  }
  tied(h, v) { if (!v || v.state !== 'run' || v.finT != null || h.finT != null) { this.release(h, v); return false; } if (v.broke) { v.broke = 0; this.release(h, v, 'free'); return false; } if (v.heldBy !== h.id) { this.release(h, v); return false; } return true; }
  // both are tied together: he runs on slowly, the one behind is towed along
  pull(h, dt) {
    const v = this.by(h.tgt), A = ACTS[h.act]; if (!this.tied(h, v)) return;
    const q = this.rel(h, v), F = [Math.sin(v.yaw), Math.cos(v.yaw)], tx = q.dx - F[0] * .82, tz = q.dz - F[1] * .82, k = 5; if (q.d > 3.4) return this.release(h, v);
    h.v[0] = lerp(h.v[0], v.v[0] + clamp(tx * k, -3, 3), .3); h.v[2] = lerp(h.v[2], v.v[2] + clamp(tz * k, -3, 3), .3); h.yaw += wrapPi(v.yaw - h.yaw) * .12; h.holdT += dt; v.holdT = h.holdT; if (this.tick % 5 === 0) h.touched = v.touched = true;
    if (h.holdT < A.hold * h.wk) return;
    // held to the end: the grab pays off, he is thrown back past the one who held him
    const w = h.wk, a = h.act; this.release(h, v); v.prot = Math.max(v.prot, 5); this.mark(v); this.say('yank', { a: h.id, b: v.id, k: a }); h.cdG = Math.max(h.cdG, 6);
    const s = a === 2 ? .55 : .35; v.v[0] *= 1 - s * w; v.v[2] *= 1 - s * w; this.react(v, a, .7, -q.dx, -q.dz); v.shove((a === 2 ? 34 : 31) * w, 'shove', .8, -q.dx, -q.dz); h.v[0] += F[0] * 1.1; h.v[2] += F[1] * 1.1;
  }
  // the rope is round him: he drags against it while the one behind pulls himself up hand over hand
  haul(h, dt) {
    const v = this.by(h.tgt); if (!this.tied(h, v)) return; const q = this.rel(h, v), d = q.d || 1; if (d > ROPE + 6) return this.release(h, v);
    h.holdT += dt; v.holdT = h.holdT; if (this.tick % 5 === 0) h.touched = v.touched = true;
    const nx = q.dx / d, nz = q.dz / d, out = (v.v[0] - h.v[0]) * nx + (v.v[2] - h.v[2]) * nz, want = -clamp((d - 1.5) * 1.3, 0, 4.2), e = clamp(out - want, 0, 8) * (1 - Math.exp(-6 * dt)); h.v[0] += nx * e * .72; h.v[2] += nz * e * .72; v.v[0] -= nx * e * .28; v.v[2] -= nz * e * .28;
    if (h.holdT < ACTS[1].hold * h.wk && d > 1.7) return;
    const w = h.wk; this.release(h, v); v.prot = Math.max(v.prot, 4); this.mark(v); this.say('yank', { a: h.id, b: v.id, k: 1 }); v.v[0] *= 1 - .3 * w; v.v[2] *= 1 - .3 * w; this.react(v, 1, .7, -q.dx, -q.dz); v.shove(26 * w, 'shove', .7, -q.dx, -q.dz);
  }
  // a full swing: it takes him off his feet. Seen coming, or straight after another one, it does not
  chop(r, v, q) {
    if (v.dodgeT > .1 || v.rollT > 0 || v.sliding || v.safe > 0) { this.say(v.dodgeT > .1 || v.sliding ? 'dodged' : 'whiff', { a: r.id, b: v.id, k: 4 }); r.shake(8, 'shove', .15, 0, 1); return; }
    const w = this.worn(r, v, 4) * (v.prot > 0 ? .5 : 1), l = q.d || 1, nx = q.dx / l, nz = q.dz / l; r.tgt = v.id; r.touched = true; if (v.actH === 2) this.release(v, this.by(v.tgt)); v.act = v.actT = v.actH = 0; v.turbo = 0; r.item = 0; r.v[0] *= .9; r.v[2] *= .9;
    this.say('axe', { a: r.id, b: v.id, k: w === 1 ? 1 : 0, p: [v.c[0] - nx * .2, v.c[1] + .25, v.c[2] - nz * .2] }); this.react(v, 4, .6, q.dx, q.dz); v.v[0] = v.v[0] * .72 + nx * 1.9; v.v[2] = v.v[2] * .72 + nz * 1.9; this.mark(v);
    if (w === 1) { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); v.tl = (nx * c - nz * s) * .3; v.tf = (nx * s + nz * c) * .3; v.fall('axe'); v.prot = 7; } else v.shove(38, 'shove', .8, q.dx, q.dz);
  }
  // spit and the rope are aimed: he leads his target and the arc is worked out so that it comes down on it. lost: what he had in his hand flies off in a fall
  launch(r, k, lost) {
    const F = [Math.sin(r.yaw), Math.cos(r.yaw)], X = [F[1], -F[0]], id = ++this.n, n1 = noise2(this.tick * .37, r.id * 7 + .5), n2 = noise2(this.tick * .41, r.id * 5 + 9.5), far = k === 3 ? 9 : ROPE, p = [r.c[0] + X[0] * -.24 + F[0] * .42, r.c[1] + (k === 3 ? .62 : .95), r.c[2] + X[1] * -.24 + F[1] * .42]; let v;
    if (lost) { p[1] = r.c[1]; v = [r.v[0] * .8 + X[0] * n1 * 2, 2.2, r.v[2] * .8 + X[1] * n1 * 2]; }
    else {
      let t = null, bd = far; for (const o of this.L) { if (!this.foe(r, o)) continue; const q = this.rel(r, o); if (q.f > .8 && q.d < bd && Math.abs(q.s) < q.f * .5 + .4) { bd = q.d; t = [o, q]; } }
      const base = k === 3 ? 11 : 13, vf = Math.max(0, r.v[0] * F[0] + r.v[2] * F[1]) + base;
      if (t) { const [o, q] = t; let s = q.d / base; for (let i = 0; i < 3; i++) { const dx = o.c[0] + o.v[0] * s - p[0], dz = o.c[2] + o.v[2] * s - p[2]; s = Math.hypot(dx, dz) / vf; } const e = (.02 + .0018 * q.d) * .5, dx = o.c[0] + o.v[0] * s - p[0], dz = o.c[2] + o.v[2] * s - p[2], ty = o.c[1] + (o.v[1] || 0) * s * .8 + .35 - p[1]; v = [dx / s + X[0] * n1 * e * vf, ty / s + PH.g * s / 2 + n2 * .35, dz / s + X[1] * n1 * e * vf]; r.tgt = o.id; }
      else v = [F[0] * vf + X[0] * n1 * .6, 2.6 + n2 * .4, F[1] * vf + X[1] * n1 * .6];
    }
    this.shots.push({ id, k, by: r.id, p, v, t: 0, rest: 0, a: 0, hit: lost ? 1 : 0 }); if (!lost) this.say(k === 3 ? 'spit' : 'throw', { a: r.id, k }); if (this.shots.length > 24) this.shots.shift();
  }
  fly(dt) {
    const T = this.c.track, S = this.shots; for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i], R = ITEM[s.k].r, p = s.p, v = s.v, line = s.k === 2 && !s.hit; s.t += dt; if (s.t > (s.k === 3 ? 1.6 : line ? 1.1 : 5) || s.rest > 2.5) { if (line) this.say('slack', { a: s.by }); S.splice(i, 1); continue; }
      if (s.rest) s.rest += dt; else {
        v[1] -= PH.g * dt; for (let q = 0; q < 3; q++) p[q] += v[q] * dt; s.a += dt * 11; const g = T.ground(p[0], p[2], p[1] + .3) + R * .5;
        if (p[1] < g) {
          if (s.k === 3) { S.splice(i, 1); this.say('splat', { p: p.slice() }); continue; } if (line) { S.splice(i, 1); this.say('slack', { a: s.by }); continue; }
          const e = .4, gx = clamp((T.h(p[0] + e, p[2]) - T.h(p[0] - e, p[2])) / (2 * e), -2, 2), gz = clamp((T.h(p[0], p[2] + e) - T.h(p[0], p[2] - e)) / (2 * e), -2, 2), il = 1 / Math.hypot(gx, 1, gz), N = [-gx * il, il, -gz * il], vn = V.dot(v, N); p[1] = g;
          if (vn < 0) { if (vn < -1.2) this.say('clunk', { k: s.k, p: p.slice(), v: -vn, s: T.floor(p[2], T.edge(p[0], p[2]) > .6) }); for (let q = 0; q < 3; q++) v[q] = (v[q] - N[q] * vn * 1.42) * (vn < -1 ? .74 : .95); } const sp = V.len(v); if (sp < .9) { s.rest = .01; v[0] = v[1] = v[2] = 0; }
        }
        for (const o of T.near(p[0], p[2], this._l || (this._l = []))) { const dx = p[0] - o.x, dz = p[2] - o.z, d = Math.hypot(dx, dz) || .01, r = o.r + (line ? .02 : R); if (d > r || p[1] > o.y + o.h) continue; const nx = dx / d, nz = dz / d, vn = v[0] * nx + v[2] * nz; p[0] = o.x + nx * r; p[2] = o.z + nz * r; if (vn < 0) { if (vn < -2 && !line) this.say('clunk', { k: s.k, p: p.slice(), v: -vn, s: o.t === 'tree' ? 'wood' : 'stone' }); v[0] -= nx * vn * 1.35; v[2] -= nz * vn * 1.35; } }
      }
      // somebody in the way
      if (!s.hit) for (const r of this.L) {
        if (r.state !== 'run' || r.finT != null || r.id === s.by) continue; const h = this.by(s.by); if (line && (!h || !this.foe(h, r))) continue; const k = clamp((r.m.s * PH.dt - this.tick * TICK), -.5, .5), dx = r.c[0] - r.v[0] * k - p[0], dz = r.c[2] - r.v[2] * k - p[2], dy = p[1] - r.c[1]; if (Math.hypot(dx, dz) > .40 + R * (line ? 1.6 : 1) || dy < -PH.hc - .1 || dy > (line ? 1.25 : .95)) continue;
        if (r.dodgeT > .1 || line && (r.sliding || r.rollT > 0)) { if (!s.dg) { s.dg = 1; this.say('dodged', { a: s.by, b: r.id, k: s.k }); } continue; }
        s.hit = 1; S.splice(i, 1);
        if (s.k === 3) { if (r.prot <= 0) { r.blind = 2.3; this.react(r, 7, .8); } this.mark(r, .8); this.say('splat', { a: s.by, b: r.id, p: p.slice() }); }
        // the noose drops over him and goes tight
        else if (r.prot > 0 || r.safe > 0 || r.held || h.state !== 'run' || h.held || h.finT != null || h.act && h.act !== 1) this.say('slack', { a: s.by }); else { this.tie(h, r, 1); h.actT = 1; r.shake(9, 'shove', .2, 0, -1); r.v[0] *= .82; r.v[2] *= .82; this.say('grab', { a: h.id, b: r.id, k: 1 }); } break;
      }
    }
  }
}
