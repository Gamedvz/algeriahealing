'use strict';
// THE RUNNER. A body on two feet: momentum, foot contact and balance. Runs at 120 steps a second,
// identically on every device. Nothing in here may use Math.random() or the clock.
const PH = { dt: 1 / 120, g: 9.81, hc: .95, r: .30, walk: 1.7, sprint: 8.2, jump: 4.1, reach: .22, up: 1.3, tip: .62 };       // tip: how far he can lean out of balance (radians) before nothing saves him
const FATAL = { gap: 1, lost: 1, lava: 1 };

class Racer {
  constructor(track, o) {
    Object.assign(this, { track, id: 0, name: '', isPlayer: false, look: null }, o);
    this.stats = { speed: 5, grip: 5, balance: 5, ...(o && o.stats) };
    this.inp = { steer: 0, push: 0, jump: false, slide: false, dodge: 0, reset: false, act: 0 }; Fight.clear(this);
    this.events = []; this.falls = 0; this.maxZ = -99;
    this.reset(this.x || 0, this.z ?? 0);
  }

  reset(x, z, speed = 0) {
    Fight.let(this); this.blind = 0;
    const T = this.track, g = T.h(x, z), s = Math.atan2(T.at(T.S, z), 1);
    this.yaw = s; this.yr = 0; this.c = [x, g + PH.hc, z]; this.v = [Math.sin(s) * speed, 0, Math.cos(s) * speed]; this.speed = speed;
    this.by = g; this.bv = 0; this.N = [0, 1, 0]; this.gu = 0;            // ballistic foot height, ground normal, grade along the heading
    this.state = 'run'; this.ground = true; this.air = 0; this.coyote = .1; this.jbuf = 0; this.peak = g;
    this.sliding = false; this.slideT = 0; this.dodgeT = 0; this.dodgeS = 0; this.rollT = 0; this.tuckT = 0; this.vault = null; this.vaultT = 0; this.stumT = 0;
    this.bal = 100; this.calm = 0; this.sprint = false; this.draft = this.draft || 0;
    this.safe = 1.5; this.fallT = 0; this.upT = 0; this.why = ''; this.tum = 0; this.tumR = 0; this.wasJump = false; this.wasSlide = false; this.surf = 'dirt'; this.off = false; this.trip = 0;
    this.maxZ = Math.max(this.maxZ, z); this.armor = this.armor || 0; this.tl = this.tf = this.wl = this.wf = this.slipA = 0; this.fk = 0;
  }
  ev(type, d) { this.events.push(Object.assign({ type }, d)); }
  axes() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { F: [s, 0, c], X: [c, 0, -s], U: [0, 1, 0] }; }   // X points to the runner's left

  // take balance away; below 35 he flails, at zero he goes down. left, fwd: which way it tips him (a unit direction)
  shake(n, why, stumble, left, fwd) {
    if (this.state !== 'run' || this.safe > 0 && why !== 'over') n *= .35;
    const q = n * (1.25 - this.stats.balance * .05), k = Math.min(5, q * .13); this.bal -= q; if (left == null) { const s = noise2(this.c[2] * 1.7, this.id * 3 + 2.5); left = clamp(s * 2.4, -.9, .9); fwd = why === 'limb' || why === 'slip' ? -.9 : why === 'shove' ? .4 : .9; }
    if (this.state === 'run') { this.wl += left * k; this.wf += fwd * k; } this.calm = Math.max(this.calm, .7);
    if (stumble) { this.stumT = Math.max(this.stumT, stumble); this.ev('stumble', { p: n }); }
    if (this.bal <= 0) { this.bal = 0; this.fall(why || 'balance'); return true; }
    return false;
  }

  // the same, with the direction of the push given in the world
  shove(n, why, stumble, dx, dz) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), l = Math.hypot(dx, dz) || 1; return this.shake(n, why, stumble, (dx * c - dz * s) / l, (dx * s + dz * c) / l); }
  // which way he is tipping. The body is a pole on two feet: left alone it falls faster and faster, and quick steps under the weight
  // catch it. How well that works depends on grip, speed, how steady he is and whether his feet are on the ground
  sway(dt, mu, h) {
    if (!this.tl && !this.tf && !this.wl && !this.wf) return false; const air = !this.ground, c = air ? .12 : clamp((.45 + .55 * Math.min(1, mu / .8)) * (1.12 - Math.max(0, h - 5) * .035) * (.62 + .38 * this.bal / 100) * (.85 + this.stats.balance * .03) * (this.held > 0 ? .8 : 1), .3, 1.1), kp = air ? 0 : 58 * c, kd = air ? 3.2 : 11.5 * c;
    this.wl += (8 * this.tl - kp * this.tl - kd * this.wl) * dt; this.wf += (8 * this.tf - kp * this.tf - kd * this.wf) * dt; this.tl = clamp(this.tl + this.wl * dt, -1, 1); this.tf = clamp(this.tf + this.wf * dt, -1, 1); const m = Math.hypot(this.tl, this.tf);
    if (m < .004 && Math.hypot(this.wl, this.wf) < .03) { this.tl = this.tf = this.wl = this.wf = 0; return false; }
    if (m > .17) { this.calm = Math.max(this.calm, .3); this.bal -= (m - .17) * 28 * dt; } if (air) { if (m > .34) { const k = .34 / m; this.tl *= k; this.tf *= k; this.wl *= .9; this.wf *= .9; } return false; }
    if (this.bal <= 0 || m > PH.tip && this.rollT <= 0) { this.bal = Math.max(0, this.bal); if (this.safe > 0) { this.wl *= .5; this.wf *= .5; this.tl *= .9; this.tf *= .9; this.bal = Math.max(this.bal, 20); return false; } this.bal = 0; this.fall('balance'); return this.state !== 'run'; }
    return false;
  }

  step(dt) {
    if (this.state === 'fall') return this.stepFall(dt);
    if (this.state === 'up') return this.stepUp(dt);
    const T = this.track, E = T.env, I = this.inp, st = this.stats, c = this.c, v = this.v, F = [Math.sin(this.yaw), Math.cos(this.yaw)], X = [F[1], -F[0]];
    for (const k of ['safe', 'stumT', 'dodgeT', 'rollT', 'calm', 'jbuf', 'trip']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.vault && (this.vaultT += dt) > .75) this.vault = null;
    // somebody has hold of him: jump and slide only help him to tear loose
    const tied = this.held > 0, jp = I.jump && !this.wasJump && !tied, sp = I.slide && !this.wasSlide && !tied, pace = Fight.pace(this), tb = this.turbo > 0, tip = Math.min(1, Math.hypot(this.tl, this.tf) * 1.8); if (jp) this.jbuf = .13;

    // --- what is under the feet ---
    const foot = this.ground ? this.by : c[1] - PH.hc, g = T.ground(c[0], c[2], foot + .42), e = T.at(T.ST, c[2]) > .3 ? .7 : .28;
    const gx = clamp((T.ground(c[0] + e, c[2], g + .42) - T.ground(c[0] - e, c[2], g + .42)) / (2 * e), -1.5, 1.5), gz = clamp((T.ground(c[0], c[2] + e, g + .42) - T.ground(c[0], c[2] - e, g + .42)) / (2 * e), -1.5, 1.5);
    const inf = T.info(c[0], c[2]), off = this.off = Math.abs(inf.n) - inf.w > .6, sf = this.surf = T.floor(c[2], off), sk = sf === 'ice' && T.def.skate, SF = sk ? SKATE : SURF[sf], mu = SF.mu * (E.rain ? .84 : 1) * (.90 + st.grip * .02);
    let vf = v[0] * F[0] + v[2] * F[1], vs = v[0] * X[0] + v[2] * X[1]; const gu = this.gu = gx * F[0] + gz * F[1], gl = gx * X[0] + gz * X[1], h = Math.hypot(v[0], v[2]); this.speed = h;

    // --- flat out, or easing off ---
    const want = I.push > .82 && !tied && this.ground && !this.sliding && this.rollT <= 0 && this.stumT <= 0 && h > 3; this.sprint = want;

    if (this.ground) {
      // --- slide ---
      if (sp && !this.sliding && h > 3.4 && this.rollT <= 0) { this.sliding = true; this.slideT = 0; this.ev('slide'); }
      if (this.sliding) {
        this.slideT += dt; const fr = (SF.sl * (E.rain ? .8 : 1) + (I.push < -.3 ? .17 * Math.min(1, mu / .5) : 0)) * PH.g;   // stick down digs the heels in
        vf += (-gu / (1 + gu * gu) * PH.g - Math.sign(vf) * Math.min(fr, Math.abs(vf) / dt) - .0125 * vf * Math.abs(vf)) * dt;
        vs += (-gl * PH.g * .55 - I.steer * (2.6 + 3.2 * mu)) * dt; vs -= vs * 1.1 * dt;
        // a fast slide is shaky: every bump and every hard correction costs balance
        this.bal -= (Math.max(0, h - 9.4) * 3 + Math.abs(I.steer) * 7 * Math.max(0, h - 6) / 4) * dt * (1.25 - st.balance * .05); if (h < 9.4) this.bal = Math.min(100, this.bal + 7 * dt); this.calm = Math.max(this.calm, .2); if (this.bal <= 0) { this.bal = 0; this.fall('slide'); return; }
        const hv = Math.atan2(v[0], v[2]); this.yr = damp(this.yr, clamp(wrapPi(hv - this.yaw) * 5, -2, 2), 8, dt);
        if (!I.slide && this.slideT > .38 || h < 2.1 || this.slideT > 9) { this.sliding = false; this.ev('slideEnd'); }
      } else {
        // --- run: legs drive towards a target speed, gravity adds what they cannot hold back ---
        const low = clamp(1 - this.bal / 35, 0, 1), go = I.push > .05, base = go ? lerp(PH.walk, PH.sprint, I.push) : 0, slope = gu > 0 ? 1 / (1 + (sk ? 3.2 : 1.6) * gu) : 1 + .34 * Math.min(-gu, .6);
        const vt = base * (1 + (st.speed - 5) * .012) * SF.acc * slope * (this.stumT > 0 ? .70 : 1 - .10 * low) * (1 + .06 * this.draft) * (this.pk || 1) * (off ? .95 : 1) * pace * (1 - .30 * tip);
        const hold = sk ? go ? .3 : 3.4 : (go ? 2.2 : 6.5) * Math.min(1, mu / .8), pull = -gu / Math.sqrt(1 + gu * gu) * PH.g, over = Math.sign(pull) * Math.max(0, Math.abs(pull) - hold), acc = (tb ? 11 : 6.2) * Math.min(1.1, mu / .8), brk = sk ? I.push < -.3 ? 5 : go ? .35 : 2.6 : (I.push < -.3 ? 6.5 : 3.4) * mu;
        vf += (clamp((vt - vf) * (sk ? 1.1 : 1.6), -brk, sk ? acc * .72 : acc) + over - (sk ? .0088 * vf * Math.abs(vf) : 0)) * dt; if (!go && Math.abs(vf) < .22 && !over) vf *= .8;      // nobody at the controls: he slows down and stands still
        const wob = (low * .5 + (this.blind > 0 ? .55 : 0)) * noise2((T.time || 0) * 2.1, 5.5 + this.id * 3), steer = clamp(I.steer + wob, -1, 1), wm = Math.min(2.9, mu * PH.g * .92 / Math.max(2.6, h)) * (this.rollT > 0 ? .4 : 1);
        this.yr = damp(this.yr, -steer * wm, 9, dt);
        // steps under the falling weight carry him that way
        vs += this.tl * 7 * Math.min(1, mu / .5) * dt; vf += this.tf * (this.tf > 0 ? 2.2 : 4) * dt;
        // grip pulls the sideways part of the motion back in line; on ice there is little of it
        if (this.dodgeT < .18) { const lim = mu * PH.g * 1.15 * dt; vs += clamp(-vs * Math.min(1, (sk ? 7 : 12) * mu * mu * dt), -lim, lim); if (mu < .6) vs -= gl * PH.g * (.6 - mu) * dt; }
        if (I.dodge && !tied && !this.act && this.dodgeT <= 0 && this.rollT <= 0 && h > 1) { this.dodgeS = I.dodge; this.dodgeT = .42; vs -= I.dodge * 4.7 * Math.min(1, .35 + mu * .75); this.bv += .5; this.ev('dodge', { s: I.dodge }); if (mu < .5) this.shake(14, 'slip', .3, I.dodge * .9, -.3); }
        // slick ground without blades: every so often a foot shoots away under him, sooner when he runs fast or turns hard
        if (mu < .5 && !sk && h > 4) { this.slipA += (h - 3.4) * (.5 - mu) * (want ? 1.3 : .8) * (1 + 1.6 * Math.abs(steer)) * (1.3 - st.grip * .06) * .62 * dt; if (this.slipA > 1) { this.slipA = 0; const s = noise2(c[2] * 2.3, this.id * 5 + 7.5); if (this.shake(7 + h * 1.1, 'slip', .22, clamp(-steer * .8 + s * 1.6, -1, 1), -.85)) return; } }
        // balance: too fast, too sharp, too rough
        const vc = (9.3 + (sk ? 3.2 : 0) + (tb ? 1.5 : 0) + (st.balance - 5) * .14) * (.76 + .24 * Math.min(1, mu / .9)); let lose = Math.max(0, h - vc) * 14 + (sk ? Math.max(0, Math.abs(vs) - 3.1) * 8 + Math.max(0, Math.abs(steer) - .85) * Math.max(0, h - 8.5) * 8 : Math.max(0, Math.abs(steer) - .8) * Math.max(0, h - 6.4) * 9 / Math.max(.35, mu)); this.drift = vs;
        const ro = off ? 1.2 : T.at(T.RO, c[2]); if (ro > 1.7) lose += (ro - 1.7) * (want ? 2 : .8); if (tb) lose += 3; if (want) lose += (SF.slip || 0) + (T.at(T.ST, c[2]) > .5 ? 5 : 0);
        if (lose > 0 && this.rollT <= 0) { if (lose > 4) { this.wl -= clamp(this.yr * .9, -1, 1) * Math.min(lose, 40) * .05 * dt * 4; this.wf += Math.max(0, h - vc) * 1.5 * dt; } this.calm = Math.max(this.calm, .25); this.bal -= lose * dt * (1.25 - st.balance * .05); if (this.bal <= 0) { this.bal = 0; this.fall('over'); return; } }
        else if (this.calm <= 0) this.bal = Math.min(100, this.bal + dt * (want ? 9 : 14) * (.8 + st.balance * .04));
      }
      this.yaw += this.yr * dt; const F2 = [Math.sin(this.yaw), Math.cos(this.yaw)], X2 = [F2[1], -F2[0]]; vf = clamp(vf, -1, 14.5);
      v[0] = F2[0] * vf + X2[0] * vs; v[2] = F2[1] * vf + X2[1] * vs; const w = T.windAt(c[2]); if (w) { v[0] += X[0] * w * .35 * dt; v[2] += X[1] * w * .35 * dt; }

      if (this.sway(dt, mu, h)) return;
      // too steep to stand on: he loses his footing and goes back down
      const st0 = Math.hypot(gx, gz); if (st0 > .95) { const k = (st0 - .95) * 14 * dt, q = 1 / st0; v[0] -= gx * q * (3 * dt + k); v[2] -= gz * q * (3 * dt + k); const up = (v[0] * gx + v[2] * gz) * q; if (up > 0) { const d = up * (1 - Math.exp(-(st0 - .8) * 10 * dt)); v[0] -= gx * q * d; v[2] -= gz * q * d; } if (this.rollT <= 0) { this.bal -= (st0 - .8) * 30 * dt; this.calm = Math.max(this.calm, .3); if (this.bal <= 0) { this.bal = 0; this.fall('steep'); return; } } }

      // --- feet follow the ground until it drops away faster than the legs can reach ---
      this.N = V.norm([-gx, 1, -gz]); this.bv -= PH.g * dt; this.by += this.bv * dt; if (this.by <= g) { this.by = damp(this.by, g, 60, dt); if (g - this.by > .3) this.by = g - .3; this.bv = clamp(gx * v[0] + gz * v[2], -9, 5); }
      v[1] = this.bv; this.coyote = .1; this.air = 0;
      if (this.by - g > PH.reach) { this.ground = false; this.sliding = false; this.peak = this.by; }
    } else {
      // --- in the air: a little steering, and time to tuck for a roll ---
      this.air += dt; this.coyote = Math.max(0, this.coyote - dt); const up = v[1] > 0 && I.jump && this.air < .2 && this.floaty; if (!I.jump) this.floaty = false;
      v[1] -= PH.g * (up ? .5 : 1) * dt; const k = -I.steer * 2.4 * dt; v[0] += X[0] * k; v[2] += X[1] * k; this.yr = damp(this.yr, clamp(wrapPi(Math.atan2(v[0], v[2]) - this.yaw) * 3, -1.5, 1.5), 6, dt); this.yaw += this.yr * dt;
      this.sway(dt, 0, h); if (sp) this.tuckT = .001; else if (this.tuckT > 0) this.tuckT += dt; this.peak = Math.max(this.peak, c[1] - PH.hc);
    }

    // --- jump or vault ---
    if (this.jbuf > 0 && this.coyote > 0 && this.rollT <= 0 && h > .5) {
      this.jbuf = 0; this.coyote = 0; const o = this.obstacle(F); this.sliding = false; this.floaty = true; if (this.ground) c[1] = this.by + PH.hc; const base = Math.max(0, this.bv) * .8 + Math.min(0, this.bv) * .5;
      if (o) { this.vault = o; this.vaultT = 0; v[1] = Math.max(Math.sqrt(2 * PH.g * (Math.max(.15, o[1] - this.by) + .30)), 2.5); const k = Math.max(h, 5.4) / Math.max(h, .1); v[0] *= Math.min(k, 1.6); v[2] *= Math.min(k, 1.6); this.floaty = false; this.ev('vault'); }
      else { v[1] = base + PH.jump * (this.stumT > 0 ? .8 : 1); this.ev('jump'); }
      this.ground = false; this.air = .001; this.peak = this.by; this.tuckT = 0;
    }
    this.wasJump = I.jump; this.wasSlide = I.slide;

    c[0] += v[0] * dt; c[2] += v[2] * dt;
    if (this.ground) { if (Math.abs(gx) + Math.abs(gz) > .8) this.by = Math.max(this.by, T.h(c[0], c[2]) - .25); c[1] = this.by + PH.hc; }
    else { c[1] += v[1] * dt; const f = c[1] - PH.hc, q = T.ground(c[0], c[2], f + .30); if (f <= q && (v[1] < gx * v[0] + gz * v[2] + .4)) { c[1] = q + PH.hc; this.by = q; this.land([gx, gz]); if (this.state !== 'run') return; } }
    this.hitSolids(); if (this.state !== 'run') return;
    this.maxZ = Math.max(this.maxZ, c[2]); this.bounds();
  }

  // something low enough to put a hand on, right in front: returns the point for the hand
  obstacle(F) {
    const c = this.c, foot = this.by, reach = clamp(this.speed * .30, 1.3, 2.7); let best = null, bd = reach;
    for (const f of this.track.bars) { const dx = f.x - c[0], dz = f.z - c[2], d = dx * f.tx + dz * f.tz, across = Math.abs(dx * f.tz - dz * f.tx); if (d > -.1 && d < bd && across < f.hw + 1) { const x = c[0] + F[0] * d, z = c[2] + F[1] * d; bd = d; best = [x, this.track.h(x, z) + f.rad * 1.7, z, 1]; } }
    for (const s of this.track.near(c[0], c[2] + F[1], this._l || (this._l = []))) { if (s.t !== 'rock' || s.h < .18) continue; const dx = s.x - c[0], dz = s.z - c[2], d = dx * F[0] + dz * F[1] - s.r, lat = Math.abs(dx * F[1] - dz * F[0]), top = s.y + s.h - foot; if (d > -.2 && d < bd && lat < s.r + .30 && top > .2 && top < 1.25) { bd = d; best = [s.x, s.y + s.h, s.z, 2]; } }
    return best;
  }

  land(sl) {
    const v = this.v, il = 1 / Math.hypot(sl[0], 1, sl[1]), vn = Math.max(0, -(v[1] - sl[0] * v[0] - sl[1] * v[2]) * il) * (this.vault ? .55 : 1), S = this.stats.balance, h = Math.hypot(v[0], v[2]), air = this.air, tuck = this.tuckT;
    this.ground = true; this.bv = clamp(sl[0] * v[0] + sl[1] * v[2], -9, 5); v[1] = this.bv; this.air = 0; this.tuckT = 0; this.vault = null; this.floaty = false;
    if (tuck > 0 && h > 2.5) {                          // roll: on time keeps all the speed, too early costs some
      const good = tuck < .50; if (vn > 14.5 + S * .3) { this.fall('land'); return; }
      this.rollT = .56; if (good) { const k = Math.min(1.05, 1 + .12 / Math.max(h, 1) * vn); v[0] *= k; v[2] *= k; this.rolls = (this.rolls || 0) + 1; } else { v[0] *= .84; v[2] *= .84; if (this.shake(12, 'land')) return; }
      this.ev('roll', { good, vn }); return;
    }
    if (vn > 11 + S * .2) { this.fall('land'); return; }
    if (vn > 7.0) { const k = clamp(1 - (vn - 6) * .06, .6, 1); v[0] *= k; v[2] *= k; if (this.shake((vn - 5.6) * 11, 'land', .5, this.tl * 2, .8)) return; }
    if (air > .14) this.ev('land', { vn, air });
  }

  hitSolids() {
    const c = this.c, v = this.v, T = this.track, foot = c[1] - PH.hc;
    // logs lying across the way
    if (this.trip <= 0 && !this.vault) for (const f of T.bars) {
      if (Math.abs(c[2] - f.z) > 6) continue; const dx = c[0] - f.x, dz = c[2] - f.z, u = dx * f.tx + dz * f.tz, w = Math.abs(dx * f.tz - dz * f.tx); if (Math.abs(u) > f.rad + .22 || w > f.hw + 1) continue;
      const top = T.h(c[0], c[2]) + f.rad * 1.7; if (foot > top - .14) continue; const sp = this.speed; this.trip = .8; this.sliding = false; v[0] *= .58; v[2] *= .58; this.ev('bump', { p: sp * .5, t: 'log' });
      if (this.shake(12 + sp * 4.4, 'log', .8, noise2(f.z, this.id + .5) * .8, .95)) return; this.by = top; this.bv = 1.3; v[1] = 1.3; c[1] = top + PH.hc; this.ground = false; this.air = .001; return;
    }
    // roots: harmless when jumped, a stumble at a jog, worse at a sprint
    if (this.trip <= 0) for (const f of T.snags) { if (Math.abs(c[2] - f.z) > 3) continue; const dx = c[0] - f.x, dz = c[2] - f.z, u = dx * f.tx + dz * f.tz, w = Math.abs(dx * f.tz - dz * f.tx); if (Math.abs(u) > .20 || w > f.hw + .3 || foot > T.h(c[0], c[2]) + f.rad + .08) continue; const sp = this.speed; this.trip = .7; if (sp < 2.5) continue; const k = this.sliding ? 9 : this.sprint ? 12 + sp * 2.1 : 4 + sp * 1.3; v[0] *= .92; v[2] *= .92; this.ev('bump', { p: sp * .3, t: 'root' }); if (this.shake(k, 'root', this.sprint ? .6 : .3, noise2(f.z, this.id + .5) * 1.4, .9)) return; }
    // a trunk at chest height: slide or roll under it, or go round
    // at walking pace he ducks under it by himself
    for (const f of T.limbs) { if (Math.abs(c[2] - f.z) > 6 || this.sliding || this.rollT > 0 || this.speed < 3.7) continue; const e = f.e || (f.e = T.limbEnds(f)), ex = e[1][0] - e[0][0], ez = e[1][2] - e[0][2], L = Math.hypot(ex, ez), q = ((c[0] - e[0][0]) * ex + (c[2] - e[0][2]) * ez) / (L * L), n = ((c[0] - e[0][0]) * ez - (c[2] - e[0][2]) * ex) / L; if (q < 0 || q > 1.04 || Math.abs(n) > f.rad + .24 || foot > lerp(e[0][1], e[1][1], q) + f.rad) continue; const s = Math.sign(n) || -1, nx = ez / L * s, nz = -ex / L * s, vn = v[0] * nx + v[2] * nz, d = f.rad + .25 - Math.abs(n); c[0] += nx * d; c[2] += nz * d; if (vn >= 0) continue; const sp = -vn; v[0] -= nx * vn * 1.35; v[2] -= nz * vn * 1.35; if (sp > 5 && this.safe <= 0) { this.fall('limb'); return; } if (sp > 1) { this.ev('bump', { p: sp, t: 'log' }); if (this.shake(sp * 9, 'limb', .6)) return; } }
    const l = this._l || (this._l = []); T.near(c[0], c[2], l);
    for (const s of l) {
      const dx = c[0] - s.x, dz = c[2] - s.z, r = s.r + PH.r, d2 = dx * dx + dz * dz; if (d2 > r * r || foot > s.y + s.h - .05 || this.vault && s.t === 'rock' && s.h < 1.4) continue;
      const d = Math.sqrt(d2) || .01, nx = dx / d, nz = dz / d, vn = v[0] * nx + v[2] * nz, low = s.y + s.h - foot < .30;
      if (low) { if (this.trip <= 0) { this.trip = .5; if (this.shake(9 + this.speed, 'rock', .35)) return; } continue; }
      c[0] = s.x + nx * r; c[2] = s.z + nz * r; if (vn >= 0) continue;
      if (vn < -(4.6 + this.stats.balance * .16) && this.safe <= 0) { this.fall(s.t); return; }
      v[0] -= nx * vn * 1.2; v[2] -= nz * vn * 1.2; if (vn < -1) { this.ev('bump', { p: -vn, t: s.t }); if (this.shove(-vn * 7, s.t, .4, nx, nz)) return; }
    }
  }

  // chasms and the edge of the world: the only places that put him back on the trail
  bounds() {
    const T = this.track, c = this.c, y = c[1] - PH.hc, floor = T.at(T.H, c[2]);
    for (const f of T.pits) if (c[2] > f.z - 2 && c[2] < f.z + f.G + 8 && y < floor - f.kill && Math.abs(c[0] - f.x) < f.hw + (f.skinny ? f.l1 + 1 : f.l0 + 4)) return this.fall(f.lava ? 'lava' : 'gap');
    if (y < floor - (T.secAt(c[2]).p.exp ? 26 : 48) || Math.abs(T.edge(c[0], c[2])) > 62) this.fall('lost');
  }

  // ---------- falling ----------
  fall(why) {
    if (this.state !== 'run') return;
    if (this.armor && !FATAL[why]) { this.armor = 0; this.safe = 1.2; this.bal = 60; this.stumT = .6; this.ev('armor'); return; }
    if (this.safe > 0 && !FATAL[why]) { this.bal = Math.max(this.bal, 30); this.stumT = Math.max(this.stumT, .5); return; }
    const tm = Math.hypot(this.tl, this.tf);
    // where the weight already was decides how he goes down: 0 forward, 1 backward, 2 over the left, 3 over the right side
    this.fk = tm > .10 ? Math.abs(this.tl) > Math.abs(this.tf) * 1.15 ? this.tl > 0 ? 2 : 3 : this.tf > 0 ? 0 : 1 : why === 'slide' || why === 'slip' || why === 'steep' || why === 'limb' || why === 'tree' || why === 'cabin' || why === 'body' ? 1 : 0; this.tl = this.tf = this.wl = this.wf = 0;
    const v = this.v, hard = why === 'tree' || why === 'cabin' || why === 'rock' || why === 'body', h = this.speed; this.state = 'fall'; this.why = why; Fight.let(this); this.fallT = 0; this.falls++; this.sliding = false; this.vault = null; this.rollT = this.dodgeT = this.stumT = 0; this.bal = 0; this.ev('fall', { why, sp: h });
    if (hard) { const l = this._l || []; let n = null, bd = 9; for (const s of l) { const d = Math.hypot(s.x - this.c[0], s.z - this.c[2]) - s.r; if (d < bd) { bd = d; n = s; } } const nx = n ? this.c[0] - n.x : 0, nz = n ? this.c[2] - n.z : -1, d = Math.hypot(nx, nz) || 1, q = (v[0] * nx + v[2] * nz) / d; v[0] = (v[0] - 1.35 * q * nx / d) * .7; v[2] = (v[2] - 1.35 * q * nz / d) * .7; v[1] = 1.8; }
    else { v[0] *= .92; v[2] *= .92; v[1] = Math.max(v[1], 0) * .4 + 1.5; }
    this.tum = .3; this.tumR = hard ? -3 : clamp(h * .8, 2, 8); this.ground = false; this.c[1] -= .15; this.throwV = v.slice();
  }
  // the body tumbles with the slope: one ball with friction, so every phone agrees where he stops
  stepFall(dt) {
    this.fallT += dt; const T = this.track, c = this.c, v = this.v, R = .30; v[1] -= PH.g * dt; for (let i = 0; i < 3; i++) c[i] += v[i] * dt; this.tapped();
    const g = T.ground(c[0], c[2], c[1]) + R; let touch = false;
    if (c[1] <= g + .02) {
      touch = true; const e = .3, gx = clamp((T.h(c[0] + e, c[2]) - T.h(c[0] - e, c[2])) / (2 * e), -1.5, 1.5), gz = clamp((T.h(c[0], c[2] + e) - T.h(c[0], c[2] - e)) / (2 * e), -1.5, 1.5), il = 1 / Math.hypot(gx, 1, gz), N = [-gx * il, il, -gz * il], vn = V.dot(v, N);
      if (c[1] < g) c[1] = g; if (vn < 0) { const b = vn < -2.2 ? 1.26 : 1; if (vn < -2.4) this.ev('thud', { p: -vn }); for (let i = 0; i < 3; i++) v[i] -= N[i] * vn * b; }
      this.surf = T.floor(c[2], T.edge(c[0], c[2]) > .6); const sl = SURF[this.surf].sl, h = V.len(v), fr = Math.min(h, (sl * 1.35 + .20) * PH.g * dt); if (h > .001) for (let i = 0; i < 3; i++) v[i] -= v[i] / h * fr; this.tumR = damp(this.tumR, h * 1.15, 5, dt);
    }
    this.tum += this.tumR * dt; this.speed = V.len(v);
    for (const s of T.near(c[0], c[2], this._l || (this._l = []))) { const dx = c[0] - s.x, dz = c[2] - s.z, r = s.r + .32, d = Math.hypot(dx, dz) || .01; if (d > r || c[1] - R > s.y + s.h) continue; const nx = dx / d, nz = dz / d, q = v[0] * nx + v[2] * nz; c[0] = s.x + nx * r; c[2] = s.z + nz * r; if (q < 0) { v[0] -= nx * q * 1.3; v[2] -= nz * q * 1.3; if (q < -2) this.ev('thud', { p: -q }); } }
    if (FATAL[this.why]) { if (this.fallT > 1.3) this.respawn(); return; }
    const floor = T.at(T.H, c[2]); for (const f of T.pits) if (c[2] > f.z - 2 && c[2] < f.z + f.G + 8 && c[1] < floor - f.kill && Math.abs(c[0] - f.x) < f.hw + 6) this.why = 'gap';
    if (touch && (this.fallT > .75 && this.speed < 1.1 || this.fallT > 2.6)) {
      if (T.edge(c[0], c[2]) > 13 || c[1] < floor - 7) return this.respawn();
      this.state = 'up'; this.upT = 0; this.v = [0, 0, 0]; this.speed = 0; this.by = T.ground(c[0], c[2], c[1]); c[1] = this.by + PH.hc; this.yaw = Math.atan2(T.at(T.S, c[2]), 1); this.yr = 0; this.ground = true; this.ev('up');
    }
  }
  tapped() { const I = this.inp, on = I.jump || I.slide, hit = on && !this.wasJump; this.wasJump = on; if (hit) this.taps = Math.min(6, (this.taps || 0) + 1); return hit; }
  stepUp(dt) {
    this.tapped(); this.upT += dt; if (this.taps > 0) { this.taps--; this.upT += .11; }
    if (this.upT < PH.up) return; const s = Math.sin(this.yaw), k = Math.cos(this.yaw); this.taps = 0; this.state = 'run'; this.v = [s * 3, 0, k * 3]; this.speed = 3; this.bv = 0; this.bal = 80; this.safe = 1.5; this.calm = 0; this.N = [0, 1, 0]; this.air = 0; this.coyote = .1; this.jbuf = 0; this.tuckT = 0; this.wasSlide = this.inp.slide;
  }
  respawn() {
    const T = this.track; let z = clamp(clamp(this.c[2], this.maxZ - 12, this.maxZ), 2, T.len + 60);
    for (const f of T.feat) if (f.type === 'gap' && !f.br && z > f.z - 12 && z < f.z + f.G + 4) z = f.z + f.G + 5;
    for (let i = 0; i < 40 && z < T.len && T.h(T.at(T.X, z), z) < T.at(T.H, z) - 2.4; i++) z += 2;
    this.reset(T.at(T.X, z), z, 4); this.bal = 70; this.safe = 2; this.taps = 0; this.ev('respawn');
  }
}

// runners shouldering past one another: both lose balance, the slower one loses more
function racerContacts(list, dt) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.state !== 'run' || b.state !== 'run') continue; if (a.tgt === b.id && a.actH === 2 || b.tgt === a.id && b.actH === 2) continue; const k = a.m && b.m ? clamp((a.m.s - b.m.s) * PH.dt, -.5, .5) : 0, dx = b.c[0] + b.v[0] * k - a.c[0], dz = b.c[2] + b.v[2] * k - a.c[2]; if (Math.abs(b.c[1] - a.c[1]) > 1.4) continue; const d = Math.hypot(dx, dz), R = .62; if (d >= R || d < .01) continue;
    const nx = dx / d, nz = dz / d, p = (R - d) * .5, rv = (b.v[0] - a.v[0]) * nx + (b.v[2] - a.v[2]) * nz; a.c[0] -= nx * p; a.c[2] -= nz * p; b.c[0] += nx * p; b.c[2] += nz * p; if (rv >= 0) continue;
    const im = -rv * .6; a.v[0] -= nx * im; a.v[2] -= nz * im; b.v[0] += nx * im; b.v[2] += nz * im;
    if (rv < -1) { a.ev('clash', { p: -rv }); b.ev('clash', { p: -rv }); const k = a.speed > b.speed ? .7 : 1.2; a.shove(-rv * 9 * k, 'shove', rv < -2.5 ? .3 : 0, -nx, -nz); b.shove(-rv * 9 * (1.9 - k), 'shove', rv < -2.5 ? .3 : 0, nx, nz); }
  }
}
