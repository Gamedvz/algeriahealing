'use strict';
// RIVAL RUNNERS. They press the same buttons as a player and obey the same physics: no hidden speed.
const AI_TYPES = {
  beginner: { line: .3, brave: -.25, err: 2.4, push: -.2, mean: .35 }, steady: { line: .7, brave: 0, err: 1, push: 0, mean: .45 }, professional: { line: 1, brave: .15, err: .45, push: .1, mean: .6 },
  bully: { line: .5, brave: .1, err: 1.2, push: .1, mean: 1.3 }, technical: { line: 1.1, brave: .05, err: .4, push: 0, mean: .5 }, risktaker: { line: .7, brave: .5, err: 1.8, push: .2, mean: .9 },
}, AI_NAMES = Object.keys(AI_TYPES);
class Runner_AI {
  // k: skill from .4 (rookie) to 1.1 (legend)
  constructor(r, k, seed, type) {
    this.r = r; this.rnd = RNG(seed); this.type = type || AI_NAMES[Math.floor(this.rnd() * AI_NAMES.length)]; const A = AI_TYPES[this.type]; this.k = k; this.lineK = A.line; this.brave = clamp(k * .7 + A.brave, .05, .95); this.err = A.err * clamp(1.5 - k, .35, 1.2);
    this.lane = this.rnd.r(-.45, .45); this.want = this.lane; this.t = this.rnd.r(1, 4); this.route = {}; this.slipT = 0; this.slipK = ''; this.hold = 0; this.tap = 0; this.miss = {}; this.effort = clamp(.84 + k * .16 + A.push * .05, .86, 1);
    this.mean = A.mean * (.55 + .5 * k); this.fT = this.rnd.r(5, 11); this.carry = 0; this.I = { steer: 0, push: 0, jump: false, slide: false, dodge: 0, reset: false, act: 0 };
  }
  // now and then a runner gets it wrong: drifts wide, dawdles or overdoes it
  mistake(dt, v) { if (this.slipT > 0) { this.slipT -= dt; return; } this.slipK = ''; if (v > 5 && this.rnd() < dt * this.err * .07) { this.slipK = ['wide', 'dawdle', 'greedy'][Math.floor(this.rnd() * 3)]; this.slipT = this.rnd.r(.4, 1.1); this.wantE = this.rnd.r(.5, .95) * (this.rnd() < .5 ? -1 : 1); } }
  step(dt, L) {
    const r = this.r, T = r.track, I = this.I, c = r.c, v = r.speed, rnd = this.rnd, z = c[2]; r.pk = this.effort; I.dodge = 0; I.reset = false; I.act = 0;
    if (r.state !== 'run') { this.tap -= dt; I.slide = false; I.steer = I.push = 0; if (this.tap <= 0) { I.jump = !I.jump; this.tap = I.jump ? .05 : lerp(.36, .13, clamp(this.k, 0, 1)); } return I; }
    this.mistake(dt, v); this.t -= dt; if (this.t < 0) { this.t = rnd.r(2, 5); this.want = rnd.r(-.6, .6); }
    const at = q => ({ x: T.at(T.X, q), w: T.at(T.W, q), c: T.at(T.C, q) }), here = at(z), side = o => (o.c[0] - T.at(T.X, o.c[2])) * T.at(T.C, o.c[2]) / T.at(T.W, o.c[2]);
    let want = this.want; const Ka = T.at(T.K, z + 5 + v * .8); if (Math.abs(Ka) > .01) want = lerp(want, Math.sign(Ka) * .6, clamp((Math.abs(Ka) - .01) * 40, 0, 1) * this.lineK * clamp(this.k + .1, .3, 1));
    const prey = this.prey(L); if (prey && this.mean > .5) want = side(prey);
    // tuck in behind someone faster to rest, go round someone slower
    for (const o of L) if (o !== r) { const q = o.c[2] - z; if (q < .8 || q > 10) continue; const ol = side(o); if (o.state !== 'run' && q < 7) { if (Math.abs(ol - this.lane) < 1.2 / here.w) want = ol > 0 ? ol - 1.5 / here.w : ol + 1.5 / here.w; } else if (v > o.speed + .4 && q < 5) { if (Math.abs(ol - this.lane) < .9 / here.w) want = ol > 0 ? ol - 1.4 / here.w : ol + 1.4 / here.w; } else if (q > 2.5 && this.lineK > .5) want = lerp(want, ol, .5); }
    const L0 = clamp(2.6 + v * .62, 3.5, 11) * lerp(here.c, 1, .3); let br = T.branchAt(z + L0), use = null; if (br) { const id = br.z0; if (!(id in this.route)) this.route[id] = !br.off && rnd() < (br.kind === 'skinny' ? this.brave * .35 : this.brave * .7); if (this.route[id]) use = br; } const cur = T.branchAt(z); if (cur && !this.route[cur.z0]) use = null;
    // rocks and trees: go round
    const l = this._l || (this._l = []); if (!use) for (let q = 0; q < 2; q++) { T.near(c[0], z + 6 + q * 16, l); for (const s of l) { const dz = s.z - z; if (dz < -.3 || dz > 4 + v * 1.5) continue; const w = T.at(T.W, s.z), o = (s.x - T.at(T.X, s.z)) * T.at(T.C, s.z) / w, m = (s.r + .75) / w; if (Math.abs(o) < 1.2 && Math.abs(o - this.lane) < m) want = o > 0 ? o - m * 1.2 : o + m * 1.2; } }
    // on the way to a low trunk he has decided not to slide under: the open side
    for (const f of T.limbs) { const d = f.z - z; if (d > -1 && d < 16 && this.miss[f.z] && this.k < .55) want = (f.tilt > 0 ? -1 : 1) * .72; }
    if (this.slipK === 'wide') want = this.wantE; const xp = T.secAt(z + v * .5).p; if (xp.exp) want = want * .4 + (xp.hl > 0 ? .25 : xp.hr > 0 ? -.25 : 0);
    this.lane = damp(this.lane, clamp(want, -.82, .82), 2.6, dt);
    const tz = z + L0, w = T.at(T.W, tz), tx = use && tz > use.z0 ? T.branchX(use, clamp(tz, use.z0, use.z1)) + this.lane * (use.kind === 'skinny' ? 0 : use.w * .35) : T.at(T.X, tz) + this.lane * w * .82 / T.at(T.C, tz);
    const err = wrapPi(Math.atan2(tx - c[0], tz - z) - r.yaw); I.steer = clamp(-(err * 2.4 - r.yr * .2), -1, 1);
    // speed: flat out, easing off for bends and when unsteady
    let K = 0; for (let q = 2; q < 4 + v * 1.4; q += 2) K = Math.max(K, Math.abs(T.at(T.K, z + q))); const GF = floorOf(T, r.surf), mu = GF.mu, vm = Math.sqrt(mu * PH.g * .8 / Math.max(K, .004)) * (.86 + this.k * .16);
    const last = T.len - z < 95, steady = r.bal > (last ? 22 : 40 - this.brave * 16); I.push = v > vm * 1.06 || T.def.skate && v > 11.6 + this.brave * .8 ? -.45 : this.slipK === 'dawdle' ? .55 : steady && v < vm * .97 && !(GF.slip > 4) || this.slipK === 'greedy' ? 1 : steady ? .78 : .60; if (r.bal < 24 && r.stumT > 0) I.push = .35;
    // slides: lie down where the ground is slippery and drops away
    const sl = T.surfAt(z + 1.5), zone = sl && !T.def.skate && SURF[sl].sl < .17, sec = T.secAt(z + 1.5); this.hold = Math.max(0, this.hold - dt); let slide = false; if (zone && r.ground && !use) { const left = sec.z1 - z; slide = left > 5 && (r.sliding ? r.bal > 12 || v > 8 : v > 5 && r.bal > 55 && rnd() < dt * 9) && !(this.k < .5 && rnd() < dt * .3); }
    if (r.sliding) I.push = r.bal < (last ? 24 : 34) + 22 * clamp(this.k, 0, 1.1) && v > 7.6 || v > 9.6 + this.brave * 2.2 && this.k > .5 ? -1 : .7;
    // jumps: logs, ditches and low rocks straight ahead
    let jump = false; if (r.ground && r.rollT <= 0) {
      for (const f of T.bars) { const d = (f.z - z) / Math.max(.4, r.axes().F[2]); if (d > 0 && d < clamp(v * .27, 1.2, 2.4) && Math.abs(c[0] - f.x) < f.hw + 1.4) { if (!(f.z in this.miss)) this.miss[f.z] = rnd() < .06 + .30 * clamp(1 - this.k, 0, 1); if (!this.miss[f.z]) jump = true; } }
      for (const f of T.feat) if (f.type === 'gap' && !(f.skinny) && (!f.br || use)) { const d = f.z - z; if (d > -.4 && d < 1 + v * .05) jump = true; }
    }
    // roots are jumped, low trunks are slid under or passed on the open side
    if (r.ground && r.rollT <= 0) for (const f of T.snags) { const d = (f.z - z) / Math.max(.4, r.axes().F[2]); if (d > .2 && d < clamp(v * .16, .7, 1.4)) { if (!(f.z in this.miss)) this.miss[f.z] = rnd() < .10 + .5 * clamp(1 - this.k, 0, 1); if (!this.miss[f.z]) jump = true; } }
    for (const f of T.limbs) { const d = f.z - z; if (d > -.9 && d < 3.4 + v * .12) { if (!(f.z in this.miss)) this.miss[f.z] = rnd() < .04 + .22 * clamp(1 - this.k, 0, 1); if (!this.miss[f.z]) slide = v > 3.6; jump = false; } }
    // landing from high up: tuck just in time
    if (!r.ground && r.v[1] < -2.5) { const h = c[1] - PH.hc - T.ground(c[0] + r.v[0] * .15, z + r.v[2] * .15, c[1]), fall = Math.sqrt(r.v[1] * r.v[1] + 2 * PH.g * Math.max(0, h)); if (fall > 6.2 && h / Math.max(1, -r.v[1]) < .28) { if (this.rolled == null) this.rolled = rnd() < .45 + .5 * this.k; slide = this.rolled; } } else if (r.ground) this.rolled = null;
    I.jump = jump; I.slide = slide; this.fight(dt, L, prey, K, last); return I;
  }
  // somebody just ahead worth making trouble for
  prey(L) { const r = this.r; if (this.fT > 1 || r.cdG > 0 && r.item !== 1) return null; let b = null, bd = 4.5; for (const o of L) { const q = o.c[2] - r.c[2]; if (o !== r && o.state === 'run' && o.finT == null && !(r.team != null && r.team === o.team) && q > .2 && q < bd && o.prot <= 0 && Math.abs(o.c[0] - r.c[0]) < 2.6) { bd = q; b = o; } } return b; }
  fight(dt, L, prey, K, last) {
    const r = this.r, I = this.I, rnd = this.rnd, F = [Math.sin(r.yaw), Math.cos(r.yaw)], rel = o => { const dx = o.c[0] - r.c[0], dz = o.c[2] - r.c[2]; return [dx * F[0] + dz * F[1], dx * F[1] - dz * F[0]]; }, foe = o => o !== r && o.state === 'run' && o.finT == null && !(r.team != null && r.team === o.team);
    if (r.held) { this.tap -= dt; I.slide = false; I.dodge = 0; if (this.tap <= 0) { this.wasJ = !this.wasJ; this.tap = lerp(.17, .07, clamp(this.k, 0, 1.1)) * rnd.r(.8, 1.25); } I.jump = this.wasJ; return; } this.wasJ = false;
    this.fT -= dt; if (r.act || r.rollT > 0 || !r.ground) return;
    // somebody is reaching or swinging at him: sometimes he sees it coming
    this.saw = Math.max(0, (this.saw || 0) - dt); if (r.dodgeT <= 0) for (const o of L) if (foe(o) && o.act > 1 && o.act < 5 && !o.actH && !this.saw) { const [f, s] = rel(o); if (f < 1 && f > -3 && Math.abs(s) < 1.2) { this.saw = .8; if (rnd() < .14 + .30 * this.k) { I.dodge = rnd() < .5 ? -1 : 1; return; } } }
    // musicians at the roadside: now and then he cannot resist
    const sp = Fight.spot(r); if (sp && sp !== this.spotN) { this.spotN = sp; this.danceT = rnd() < .45 ? rnd.r(.1, 1) : 0; } if (this.danceT > 0 && (this.danceT -= dt) <= 0 && Fight.can(r, AI_.dance)) { I.act = AI_.dance; return; }
    // what he carries at his belt: when it helps
    if (r.pod && !r.sliding && r.cdB <= 0) { const w = r.pod === 4 ? r.turbo <= 0 && r.bal > 60 && K < .014 && !(floorOf(r.track, r.surf).slip > 4) : r.bal < 45 || r.blind > .8; if (w && rnd() < dt * (last ? 3 : r.pod === 4 ? .7 : 2.5)) { I.act = AI_.use; return; } }
    if (this.fT > 0) return;
    if (prey) { const [f, s] = rel(prey); if (f > .1 && f < 2.1 && Math.abs(s) < .9 && prey.safe <= 0) { I.act = r.item === 1 && r.cdO <= 0 && f > .5 && rnd() < .5 ? AI_.axe : r.cdG <= 0 && f > .35 ? rnd() < .5 ? AI_.shirt : AI_.hair : 0; if (I.act) { this.fT = rnd.r(3, 8) / this.mean; return; } } }
    if (r.item === 2 && r.cdO <= 0 && rnd() < dt * 1.4) for (const o of L) if (foe(o) && o.prot <= 0 && !o.held) { const [f, s] = rel(o); if (f > 3 && f < 13 && Math.abs(s) < f * .3) { I.act = AI_.rope; this.fT = rnd.r(2, 5) / this.mean; return; } }
  }
}
