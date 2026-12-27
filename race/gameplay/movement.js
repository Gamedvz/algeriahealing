// How bodies move. Legs hold a rigid body up with springs, and push it along only as hard as the ground under each foot can grip.
import { G, LAYER, STEP } from './physics.js';

// m: kg · speed: m/s flat out · push/brake: m/s² the legs can give · power: W per kg (limits uphill and top-end) · turn: rad/s · jump: m/s upwards
// r, top: collision capsule · legs: where feet are [side, forward] · cg: height of the weight · sand/mud: how much of the ground's drag these feet feel
// water: how a body floats and swims. draft: how deep it lies · heave: how strongly the water holds back rising and sinking (1/s) · glide: how fast it loses speed when it stops swimming
export const DOWN = 2.0, RISE = 1.25; // seconds on the ground after a fall, and how many of them are spent getting up
export const BODIES = {
  dolphin: { m: 210, speed: 10.68, burst: 1.14, push: 6.44, brake: 3, power: 36.0, turn: 1.9, jump: 6.6, r: .27, top: .62, len: 2.1, step: .06, legs: [], cg: .3, trip: 4.5, fall: 8.5, swim: true, water: { draft: .36, heave: 5, glide: .35 } },
  turtle: { m: 260, speed: 10.13, burst: 1.12, push: 5.7, brake: 3.4, power: 30.0, turn: 2.3, jump: 0, r: .38, top: .5, len: 1.35, step: .02, legs: [], cg: .25, trip: 6.0, fall: 11.0, swim: true, water: { draft: .22, heave: 6, glide: .5 } },
  person: { water: { draft: 1.35, heave: 4, glide: .9, speed: 1.75, push: 2.2, turn: 2.6 }, m: 75, speed: 8.6, burst: 1.2, push: 12, brake: 10, power: 95, hold: 1.5, turn: 5.5, jump: 4.3, r: .27, top: 1.72, step: .36, legs: [[0, 0]], cg: .95, sand: .3, mud: .3, trip: 4.2, fall: 7.8 },
  donkey: { m: 190, speed: 10.08, burst: 1.12, push: 6.72, brake: 5, power: 62.4, turn: 2.1, jump: 4.1, r: .30, top: 1.12, len: 1.45, step: .46, legs: [[-.17, .5], [.17, .5], [-.17, -.5], [.17, -.5]], hold: 1.3, cg: .9, sand: 1, mud: .6, trip: 4.6, fall: 8.05 },
  bull: { m: 640, speed: 11.28, burst: 1.18, push: 4.93, brake: 3.6, power: 53.2, turn: 1.25, jump: 3.2, r: .42, top: 1.45, len: 2.2, step: .48, legs: [[-.24, .75], [.24, .75], [-.24, -.75], [.24, -.75]], hold: 1.3, cg: 1.05, sand: 1.2, mud: 1.1, trip: 5.75, fall: 10.35 },
  cow: { m: 520, speed: 10.68, burst: 1.15, push: 5.27, brake: 3.8, power: 54.0, turn: 1.45, jump: 3.0, r: .40, top: 1.35, len: 2.1, step: .46, legs: [[-.22, .7], [.22, .7], [-.22, -.7], [.22, -.7]], hold: 1.3, cg: 1, sand: 1.2, mud: 1.1, trip: 5.29, fall: 9.43 },
  camel: { m: 480, speed: 9.91, burst: 1.12, push: 5.12, brake: 3.8, power: 54.6, turn: 1.45, jump: 3.0, r: .38, top: 1.75, len: 1.9, step: .62, legs: [[-.22, .7], [.22, .7], [-.22, -.7], [.22, -.7]], hold: 1.3, cg: 1.35, sand: .25, mud: 1.3, trip: 5.17, fall: 9.2 },
  chicken: { m: 120, speed: 10.5, burst: 1.12, push: 7.28, brake: 6, power: 60.0, turn: 2.9, jump: 5.2, r: .42, top: 1.45, len: 1.35, step: .50, legs: [[-.2, .05], [.2, .05]], hold: 1.3, cg: .95, sand: .8, mud: .9, trip: 4.37, fall: 7.47, glide: .35 },
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Mover {
  constructor(world, type, x, y, z, yaw, owner) {
    const S = this.S = BODIES[type]; this.w = world; this.type = type; this.yaw = yaw; this.owner = owner; const h = S.top - S.step; // the capsule starts above step height: legs deal with anything lower
    this.off = S.step + h / 2; this.stand = S.len ? world.moved(world.capsuleOf(Math.max(.05, S.len / 2 - S.r), Math.min(S.r * 1.05, h / 2)), 0, 0, 0, [Math.SQRT1_2, 0, 0, Math.SQRT1_2]) : world.capsule(h / 2 - S.r, S.r); if (!S.len) this.low = world.moved(world.capsuleOf(.04, S.r), 0, -h / 2 + S.r + .04 - .12, 0);
    this.o = world.add(this.stand, { kind: 'racer', mover: this, name: type, surface: 'animal' }, { x, y: y + this.off, z, q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], mass: S.m, layer: LAYER.RACER, dof: world.dofs(!!S.len), grip: .15, damp: 0, spin: 0, fast: true });
    Object.assign(this, { ground: false, normal: [0, 1, 0], grip: 0, drag: 0, soft: 0, under: 'air', load: 0, slip: 0, feet: S.legs.map(() => null), air: 0, jumpAsk: 0, state: 'run', left: 0, slide: 0, spin: 0, pitch: 0, roll: 0, pv: 0, rv: 0, energy: 1, stagger: 0, boost: 1, boostLeft: 0, vy0: 0, landing: 0, along: 0, speed: 0 }); this.p = [x, y, z]; this.v = [0, 0, 0];
  }
  get b() { return this.o.body; }
  read() { const w = this.w, p = w.pos(this.b); this.p = [p[0], p[1] - this.off, p[2]]; this.v = w.vel(this.b); if (this.S.len) { const q = w.rot(this.b); this.yaw = Math.atan2(2 * (q[3] * q[1] + q[0] * q[2]), 1 - 2 * (q[1] * q[1] + q[0] * q[0])); } this.speed = Math.hypot(this.v[0], this.v[2]); this.along = this.v[0] * Math.sin(this.yaw) + this.v[2] * Math.cos(this.yaw); }
  is(s) { return this.state === s; }
  // an outside knock: velocity change in m/s decides whether you keep running, stumble or go down
  knock(dv, how) { if (this.is('down') || this.big > this.w.time) return null; if (dv > this.S.fall) { this.set('down', DOWN); return 'down'; } if (dv > this.S.trip) { if (!this.is('stumble')) this.set('stumble', .35 + .12 * (dv - this.S.trip)); return 'stumble'; } return null; }
  set(s, t) { this.state = s; this.left = t; if (s !== 'run') this.endSlide(); }
  startSlide() { if (this.S.len || this.slide > 0 || !this.ground || this.speed < 3 || !this.is('run')) return; this.slide = .85; this.w.shape(this.b, this.low); }
  endSlide() { if (this.slide <= 0) return; this.slide = 0; this.w.shape(this.b, this.stand); }

  // every foot looks down at every second step, left and right in turn; in between it stands on the slope it found, a few centimetres further on
  _under(f, x, y, z, len) { const L = this.last ||= [], q = L[f]; this.turn = (this.turn || 0) + (f === 0); if (q && q.t === this.turn - 1 && (this.turn + f) % 2 && q.h.n[1] > .7 && q.h.o.kind === 'still' && (x - q.h.x) ** 2 + (z - q.h.z) ** 2 < .09) { const h = q.h, n = h.n, gy = h.y - (n[0] * (x - h.x) + n[2] * (z - h.z)) / n[1], t = y - gy; if (t > 0 && t < len) return { t, o: h.o, x, y: gy, z, n }; } const h = this.w.ray(x, y, z, 0, -1, 0, len); L[f] = h && { h, t: this.turn }; return h; }

  // input: { dir: yaw to head for, go: 0..1, brake: 0..1, burst, jump }
  drive(i) {
    const { w, S } = this, dt = STEP; this.read(); const deep = w.sea ? w.sea.level(this.p[0], this.p[2], w.time) - this.p[1] : -1; if (S.swim || S.water && deep > (this.swim ? .85 : 1.15)) return this._swim(i, deep); this.swim = false;
    const [x, y, z] = this.p, v = this.v, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    if (this.left > 0 && (this.left -= dt) <= 0) this.state = 'run'; if (this.boostLeft > 0 && (this.boostLeft -= dt) <= 0) this.boost = 1; const down = this.is('down'), weak = down ? 0 : this.is('stumble') ? .3 : this.dance > w.time ? .25 : this.flat > w.time ? .45 : 1;
    // legs: one ray each, straight down
    const N = S.legs.length, k = 330, cd = 33;  let up = 0, gx = 0, gy = 0, gz = 0, n = 0, grip = 0, drag = 0, soft = 0, best = null, load = 0; const front = S.len ? clamp(.5 - this.acc * S.cg / (G * S.len * .7), .15, .85) : .5; // braking puts weight on the front feet
    S.legs.forEach(([lx, lz], f) => { const fx = x + c * lx + s * lz, fz = z - s * lx + c * lz, h = this._under(f, fx, y + S.step + .3, fz, S.step + .55); const pen = h ? S.step + .3 - h.t : -1; this.feet[f] = h && { ...h, pen }; if (!h || pen < -.14 || h.n[1] < .3) return;
      const near = pen > -.06, share = N === 4 ? (lz > 0 ? front : 1 - front) / 2 : 1 / N, vn = v[0] * h.n[0] + v[1] * h.n[1] + v[2] * h.n[2], a = near && this.jumped <= 0 ? Math.max(0, k * (pen + .03) * Math.max(.5, h.n[1]) - cd * vn) / N : 0; h.a = a; up += a; gx += h.n[0] * (a + .01); gy += h.n[1] * (a + .01); gz += h.n[2] * (a + .01); if (!near) return; n++; const q = w.surface(h); this.feet[f].surface = q.name; grip += q.grip * share; drag += q.drag * share * (/sand|gravel/.test(q.name) ? S.sand : /mud|forest/.test(q.name) ? S.mud : 1); soft += q.soft * share; load += share; if (!best || pen > best.pen) best = { pen, name: q.name }; });
    const was = this.ground; this.ground = n > 0 && this.jumped <= 0; this.jumped = Math.max(0, (this.jumped || 0) - dt); if (this.ground) { const l = Math.hypot(gx, gy, gz) || 1; this.normal = [gx / l, gy / l, gz / l]; this.grip = grip / load; this.drag = drag / load; this.soft = soft / load; this.under = best.name; if (!was && this.air > .12) this.land(-this.vy0); this.air = 0; } else { this.air += dt; this.under = 'air'; this.vy0 = v[1]; }
    const m = S.m; if (this.ground) { up = Math.min(up, 90); w.force(this.b, this.normal[0] * up * m, this.normal[1] * up * m, this.normal[2] * up * m); } this.load += ((this.ground ? up : 0) - this.load) * (this.ground ? .35 : 1); const press = clamp(this.load, 0, 3 * G);
    // lying on something with the feet hanging free (belly on a fallen trunk): the legs can still shove or jump off it
    this.held = !this.ground && this.air > .3 && Math.abs(v[1]) < .3 && this.speed < 1.6 && weak === 1; if (this.held) { this.under = 'lying on something'; w.force(this.b, s * m * S.push * i.go, m * G * .8 * i.go, c * m * S.push * i.go); }
    // which way the body is turned: limited by the animal, and by how sharply the ground lets it curve at this speed
    const want = wrap(i.dir - this.yaw), lim = Math.min(S.turn, this.ground ? 1.15 * this.grip * G / Math.max(1.2, this.speed) : .6) * (down ? .1 : 1), rate = clamp(want * 6, -lim, lim), sharp = S.len ? 9 : 30; this.spin += clamp(rate - this.spin, -sharp * dt, sharp * dt); if (S.len) w.setSpin(this.b, 0, this.spin, 0); else this.yaw = wrap(this.yaw + this.spin * dt);
    // legs push along the ground, never harder than grip × weight on the feet
    this.slip = 0; if (this.ground) { const N3 = this.normal, fl = Math.hypot(s * N3[1], s * N3[0] + c * N3[2], c * N3[1]) || 1, F = [s * N3[1] / fl, -(s * N3[0] + c * N3[2]) / fl, c * N3[1] / fl], R = [F[1] * N3[2] - F[2] * N3[1], F[2] * N3[0] - F[0] * N3[2], F[0] * N3[1] - F[1] * N3[0]], vf = v[0] * F[0] + v[1] * F[1] + v[2] * F[2], vr = v[0] * R[0] + v[1] * R[1] + v[2] * R[2], gf = -G * F[1], gr = -G * R[1];
      const tired = S.len && this.energy <= 0 ? .55 : 1, burst = i.burst && this.energy > .02 ? S.burst : 1, slope = clamp(-F[1], -.5, .5), top = S.speed * (this.slow || 1) * (this.big > w.time ? 1.12 : 1) * i.go * burst * this.boost * tired * (1 + (slope > 0 ? .7 : 1.1) * slope), push = S.push * this.boost * (burst > 1 ? 1.25 : 1); this.topNow = top;
      let af, ar, mu = this.grip; if (this.slide > 0 || down) { mu *= this.slide > 0 ? .28 : .7; af = -Math.sign(vf) * Math.min(Math.abs(vf) / dt, mu * press); ar = -clamp(vr / dt, -mu * press, mu * press); if (!down) this.slip = 1; }
      else { af = (top * weak - vf) * 4 - (vf > .3 && i.brake ? S.brake * i.brake : 0); af = clamp(af, -Math.max(2.2, S.brake * Math.max(i.brake || 0, weak < 1 ? .5 : .35)), Math.min(push, S.power * this.boost / Math.max(1, vf))) - gf; ar = -vr / (S.len ? .10 : .07) - gr; // hold against the slope, and against sliding sideways
        const need = Math.hypot(af, ar), have = mu * press * (this.grip > .3 ? S.hold || 1 : 1); /* soles and claws dig in, except on oil and peel */ if (need > have) { const sk = have * .82 / need; this.slip = clamp(1 - have / need, 0, 1); af *= sk; ar *= sk; } }
      this.lost = this.grip < .2 && this.slip > .5 && this.speed > 3.5 && this.is('run') ? (this.lost || 0) + dt : 0; if (this.lost > (S.len ? .16 : .07)) { this.lost = 0; this.set(S.len ? 'stumble' : 'down', S.len ? .7 : DOWN); } // feet gone from under it
      if (deep > 0) af -= Math.min(1, deep) * 1.3 * vf; af -= this.drag * vf; this.acc = af + gf; w.force(this.b, (F[0] * af + R[0] * ar) * m, (F[1] * af + R[1] * ar) * m, (F[2] * af + R[2] * ar) * m); } else { this.acc = 0; if (S.glide && v[1] < 0 && !down) w.force(this.b, 0, m * G * S.glide, 0); }
    if (this.slide > 0 && ((this.slide -= dt) <= 0 || this.speed < 1.2 || !this.ground)) { const roof = w.ray(x, y + .5, z, 0, 1, 0, S.top - .4); if (roof && this.slide > -1.5 && this.speed > .4) this.slide = .05; else { this.slide = .01; this.endSlide(); } }
    this.jumpAsk = i.jump ? .14 : this.jumpAsk - dt; if (this.jumpAsk > 0 && (this.ground || this.air < .08 || this.held) && !(this.jumped > 0) && weak === 1) { this.endSlide(); this.jumpAsk = 0; this.jumped = .16; this.ground = false; w.push(this.b, 0, m * (S.jump * (1 - .25 * this.soft) - Math.min(0, v[1])), 0); this.vy0 = S.jump; this.air = .09; this.leapt = true; }
    this.energy = clamp(this.energy - (i.burst && i.go > .3 && this.speed > 2 ? .16 : S.len && this.speed > S.speed * .8 ? .018 : -(this.speed < 3 ? .10 : .045)) * dt, 0, 1);
    this._lean();
  }
  // in the water: lift grows with how much of the body is under, strokes push along, and out of the water nothing does
  _swim(i, deep) {
    const { w, S } = this, W = S.water, dt = STEP, v = this.v, m = S.m, s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (this.slide > 0) this.endSlide(); if (this.left > 0 && (this.left -= dt) <= 0) this.state = 'run'; if (this.boostLeft > 0 && (this.boostLeft -= dt) <= 0) this.boost = 1; const weak = this.is('down') ? .15 : this.is('stumble') ? .4 : 1;
    const wet = clamp(deep / W.draft, 0, 1.6), inn = wet > .3, was = this.ground; this.jumped = Math.max(0, (this.jumped || 0) - dt); this.ground = inn && this.jumped <= 0; if (!this.swim || (this.ground && !was && this.air > .12)) { this.splash = { t: w.time, v: Math.hypot(v[1], this.speed * .3), n: (this.splash?.n || 0) + 1 }; this.landing = 0; } this.swim = true; if (this.ground) { this.air = 0; this.under = 'water'; } else { this.air += dt; this.under = 'air'; this.vy0 = v[1]; }
    this.feet = S.legs.map(() => null); this.normal = [0, 1, 0]; this.grip = this.slip = this.load = this.soft = 0; this.drag = W.glide; this.held = false; this.acc = 0;
    const rising = this.jumped > 0 && v[1] > 0, lift = G * wet - v[1] * (rising ? .5 : W.heave) * Math.min(1, wet); if (wet > 0) w.force(this.b, 0, m * lift, 0);
    const want = wrap(i.dir - this.yaw), lim = (W.turn || S.turn) * (inn ? 1 : .15) * Math.max(.2, weak), rate = clamp(want * 5, -lim, lim), sharp = inn ? 8 : 1.5; this.spin += clamp(rate - this.spin, -sharp * dt, sharp * dt); if (S.len) w.setSpin(this.b, 0, this.spin, 0); else this.yaw = wrap(this.yaw + this.spin * dt);
    const vf = v[0] * s + v[2] * c, vr = v[0] * c - v[2] * s, tired = S.len && this.energy <= 0 ? .6 : 1, burst = i.burst && this.energy > .02 ? S.burst : 1, top = (W.speed || S.speed) * i.go * burst * this.boost * tired * weak; this.topNow = top;
    if (inn) { const k = Math.min(1, wet), af = clamp((top - vf) * 2.5, -(W.glide * Math.abs(vf) + S.brake * (i.brake || 0)), (W.push || S.push) * this.boost) * k, ar = -vr / .28 * k; this.acc = af; w.force(this.b, (s * af + c * ar) * m, 0, (c * af - s * ar) * m); }
    this.jumpAsk = i.jump ? .2 : this.jumpAsk - dt; if (this.jumpAsk > 0 && S.jump && S.swim && this.ground && vf > 3 && weak === 1) { this.jumpAsk = 0; this.jumped = .3; this.ground = false; this.air = .02; w.push(this.b, 0, m * (S.jump * (this.leap || 1) * Math.min(1, .55 + vf / 16) - v[1]), 0); this.splash = { t: w.time, v: 5, n: (this.splash?.n || 0) + 1 }; this.leapt = true; } this.leap = 1;
    this.energy = clamp(this.energy - (i.burst && i.go > .3 && this.speed > 1 ? .16 : S.len && this.speed > S.speed * .8 ? -.03 : -(this.speed < 3 ? .10 : .045)) * dt, 0, 1);
    const sl = w.sea.slope(this.p[0], this.p[2], w.time), p = this.ground ? -(sl[0] * s + sl[1] * c) * .9 : S.swim ? -Math.atan2(v[1], Math.max(3, this.speed)) : 0, r = S.swim ? clamp(this.spin * this.speed * -.035, -.45, .45) : 0; for (const [k, q, t] of [['pitch', 'pv', p], ['roll', 'rv', r]]) { this[q] += ((clamp(t, -.9, .9) - this[k]) * 90 - this[q] * 17) * dt; this[k] += this[q] * dt; }
  }
  land(v) { this.landing = Math.max(0, v); if (this.spring) { this.spring = false; this.landing = Math.min(3, v); return; } if (v > 9.5) this.set('down', DOWN); else if (v > 7.2) this.set('stumble', .5); }
  // a four-legged body tilts to the ground under its feet, and dips when it brakes or drives
  _lean() { const f = this.feet, S = this.S; let p = 0, r = 0; if (f.length === 4 && f.every(Boolean)) { const a = f.map(q => q.y), L = S.legs[0][1] * 2, W = S.legs[1][0] * 2; p = Math.atan2(a[2] + a[3] - a[0] - a[1], 2 * L); r = Math.atan2(a[1] + a[3] - a[0] - a[2], 2 * W) * .6; } else if (this.ground) { const n = this.normal, s = Math.sin(this.yaw), c = Math.cos(this.yaw); p = Math.atan2(n[0] * s + n[2] * c, n[1]) * (S.len ? .8 : .15); }
    p += clamp((this.acc || 0) * -.012, -.08, .08) * (S.len ? 1 : 1.6); r += clamp(this.spin * this.speed / G, -.5, .5) * (S.len ? -.35 : -.8); if (!this.ground) p = clamp(-this.v[1] * .05, -.3, .3) * (S.len ? 1 : .2); for (const [k, q, t] of [['pitch', 'pv', p], ['roll', 'rv', r]]) { this[q] += ((clamp(t, -.6, .6) - this[k]) * 160 - this[q] * 22) * STEP; this[k] += this[q] * STEP; } }
  remove() { this.w.remove(this.o); }
}
