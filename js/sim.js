'use strict';
// SHARED RACE CORE. The phone, the multiplayer server and the leaderboard check all run exactly this code.
// Input is sampled 60 times a second and packed into small integers; physics runs at 120 steps a second.
const NETV = 15, TICK = 1 / 60, NOTHING = [0, 0, 0, 0];
// [steer, push, moves, action]  moves: 1 jump, 2 slide, 4 dodge left, 8 dodge right, 16 back to the trail. Actions are the numbers of ACTS
function packInput(I) { return [Math.round(clamp(I.steer, -1, 1) * 127), Math.round(clamp(I.push, -1, 1) * 127), (I.jump ? 1 : 0) | (I.slide ? 2 : 0) | (I.dodge < 0 ? 4 : I.dodge > 0 ? 8 : 0) | (I.reset ? 16 : 0) , I.act | 0]; }
const once = q => [q[0], q[1], q[2] & 3, 0];                    // a held packet: dodge, reset and actions fire only once
function validInput(q) { return Array.isArray(q) && q.length === 4 && q.every(Number.isInteger) && Math.abs(q[0]) <= 127 && Math.abs(q[1]) <= 127 && q[2] >= 0 && q[2] < 32 && q[3] >= 0 && q[3] < ACTS.length; }
function applyInput(r, q) { const I = r.inp, b = q[2]; I.steer = q[0] / 127; I.push = q[1] / 127; I.jump = !!(b & 1); I.slide = !!(b & 2); I.dodge = b & 4 ? -1 : b & 8 ? 1 : 0; I.reset = !!(b & 16); I.act = q[3]; }

// everything that decides how a runner moves next
const ST_NUM = ['yaw', 'yr', 'by', 'bv', 'gu', 'air', 'coyote', 'jbuf', 'peak', 'slideT', 'dodgeT', 'dodgeS', 'rollT', 'tuckT', 'vaultT', 'stumT', 'bal', 'calm', 'draft', 'safe', 'fallT', 'upT', 'taps', 'tum', 'tumR', 'trip', 'maxZ', 'speed', 'falls', 'armor', 'rolls', 'pk', 'tl', 'tf', 'wl', 'wf', 'slipA', 'fk', ...FT_NUM];
const ST_ANY = ['state', 'ground', 'sliding', 'sprint', 'floaty', 'wasJump', 'wasSlide', 'why', 'surf', 'off', 'wasTap', 'wasTap2'];
const saveState = r => [r.c.slice(), r.v.slice(), r.N.slice(), ST_NUM.map(k => +r[k] || 0), ST_ANY.map(k => r[k] ?? null), r.vault ? r.vault.slice() : null, { ...r.m }];
function loadState(r, s) { r.c = s[0].slice(); r.v = s[1].slice(); r.N = s[2].slice(); ST_NUM.forEach((k, i) => { r[k] = s[3][i]; }); ST_ANY.forEach((k, i) => { r[k] = s[4][i]; }); r.vault = s[5] ? s[5].slice() : null; r.m = { ...s[6] }; }

class RaceCore {
  constructor(track, racers, o = {}) { this.track = track; this.racers = racers; this.o = o; const none = () => track.picks.map(() => 0), bots = none();
    // what lies on the road is there for every player: only the one who took it has to wait until it comes back. The computer's runners share theirs
    this.got = racers.map(r => r.isPlayer ? none() : bots); this.pt = this.got[0] || bots; for (const r of racers) { r.m = { s: 0, cp: 0, stuck: 0, lost: 0, far: 0 }; r.finT = null; } this.fight = new FightWorld(this); }
  // rolling start for a well-timed push
  launch(r) { r.v[0] += Math.sin(r.yaw) * 4; r.v[2] += Math.cos(r.yaw) * 4; }
  // one physics step for one runner; q is applied on the first of each pair
  sub(r, q) {
    const T = this.track, m = r.m; if (r.finT != null || r.away && !r.bot) { if (m.s % 2 === 0) this.coast(r); } else { applyInput(r, m.s % 2 ? once(q) : q); if (r.inp.reset && r.state === 'run' && m.s > 120) r.respawn(); }
    T.time = m.s * PH.dt; Fight.own(r, PH.dt, T.time); r.step(PH.dt); m.s++; if (r.finT == null && r.c[2] >= T.len && r.state !== 'up') { r.finT = m.s * PH.dt; r.ev('finish', { t: r.finT }); }
    if (m.s % 2 === 0) this.rules(r);
  }
  tick(r, q) { this.sub(r, q); this.sub(r, q); }
  // after the line he runs out and stops; with nobody at the controls he simply stands still
  coast(r) { const T = this.track, I = r.inp, z = r.c[2] + (3 + r.speed * .5) * T.at(T.C, r.c[2]), e = wrapPi(Math.atan2(T.at(T.S, z), 1) - r.yaw), inf = T.info(r.c[0], r.c[2]); I.steer = clamp(-(e * 2 - r.yr * .14) + clamp(inf.n / inf.w, -1, 1) * .3, -1, 1); I.jump = I.slide = I.reset = false; I.dodge = I.act = 0; I.push = r.finT != null ? (r.c[2] > T.len + 9 + (r.id % 6) * 1.7 ? -1 : .55) : 0; }
  rules(r) {
    const T = this.track, m = r.m, z = r.c[2]; if (r.finT != null) return;
    if (m.cp < T.cps.length && z > T.cps[m.cp]) { m.cp++; r.ev('cp', { i: m.cp, t: m.s * PH.dt }); }
    // off the course and getting nowhere: back to the trail after five seconds, sooner when far away
    const e = T.edge(r.c[0], z); if (z > m.far + 2 || e < 3) { m.far = Math.max(m.far, z); m.lost = 0; } else if (m.s > 360) m.lost += TICK * (e > 14 ? 2.5 : 1); if (m.lost > 5 && r.state === 'run') { m.lost = m.stuck = 0; r.respawn(); r.ev('rescue'); return; }
    m.stuck = r.state === 'run' && m.s > 360 && (r.speed < .8 && r.inp.push > .3 || e > 26) ? m.stuck + TICK : 0; if (m.stuck > 3) { m.stuck = 0; r.respawn(); r.ev('rescue'); }
  }
  // runners affecting each other, slipstream and pickups: once per tick
  world() {
    const L = this.racers, T = this.track, dt = TICK; if (L.length > 1) {
      const pre = L.map(r => r.c[0] + r.v[0] * 3 + r.v[2] * 7 + r.bal); racerContacts(L, dt); L.forEach((r, i) => { if (Math.abs(r.c[0] + r.v[0] * 3 + r.v[2] * 7 + r.bal - pre[i]) > 1e-9) r.touched = true; });
      for (const r of L) { let d = 0; if (r.state === 'run') for (const o of L) if (o !== r && o.state === 'run') { const q = o.c[2] - r.c[2]; if (q > 2 && q < 12 && Math.abs(o.c[0] - r.c[0] - r.v[0] / Math.max(4, r.v[2]) * q) < 1.1) d = 1; } r.draft = damp(r.draft, d && r.speed > 6 ? 1 : 0, d ? 2 : 4, dt); }
    }
    this.fight.step();
    for (const g of new Set(this.got)) for (let i = 0; i < g.length; i++) if (g[i] > 0) g[i] -= dt;
    T.picks.forEach((p, i) => { for (let q = 0; q < L.length; q++) { const r = L[q], g = this.got[q]; if (g[i] > 0 || r.state !== 'run' || r.finT != null || Math.abs(r.c[2] - p.z) > 1 || Math.abs(r.c[0] - p.x) > 1.6 || r.c[1] - p.y > 2.4) continue; const n = ITEMN[p.k], s = n < 3 ? 'item' : 'pod'; if (n < 3 && r.act && r.act !== 5 && r.act !== 6) continue; r[s] = n; g[i] = 14; r.touched = true; r.ev('pick', { k: p.k, i }); } });
  }
}

// ---------- recorded runs ----------
// a tape is the packed input for every tick plus the full runner state once a second
class Tape {
  constructor() { this.q = []; this.n = []; this.k = []; this.start = 0; }
  add(q) { const l = this.q[this.q.length - 1]; if (l && l.every((v, i) => v === q[i])) this.n[this.n.length - 1]++; else { this.q.push(q); this.n.push(1); } }
  key(r) { this.k.push(saveState(r)); }
}
// runs a tape again step by step; returns {ok, time} or a reason. run(ms) works in slices so a server never stalls
class TapeCheck {
  constructor(track, stats, tape) { this.T = track; this.tape = tape; this.i = 0; this.left = tape.n[0]; this.t = 0; const r = this.r = new Racer(track, { x: track.at(track.X, 0), z: 1.2, isPlayer: true, stats }); this.core = new RaceCore(track, [r]); if (tape.start) this.core.launch(r); this.res = null; this.fix = 0; }
  run(ms = 1e9) {
    const end = Date.now() + ms, { r, core, tape } = this; PH.g = 9.81; while (!this.res) {
      if (this.i >= tape.q.length) { this.res = { ok: false, why: 'run ends before the finish' }; break; }
      core.tick(r, tape.q[this.i]); core.world(); r.events.length = 0; core.fight.fx.length = 0; this.t++; if (--this.left <= 0) { this.i++; this.left = tape.n[this.i] || 0; }
      if (r.finT != null) { this.res = { ok: true, time: +r.finT.toFixed(3), falls: r.falls, fix: this.fix }; break; }
      // tiny rounding differences between processors are allowed for, nothing more
      if (this.t % 60 === 0) { const k = tape.k[this.t / 60 - 1]; if (k) { const e = Math.hypot(k[0][0] - r.c[0], k[0][1] - r.c[1], k[0][2] - r.c[2]) + Math.hypot(k[1][0] - r.v[0], k[1][1] - r.v[1], k[1][2] - r.v[2]) * .3; if (e > .03 || Math.abs(k[3][ST_NUM.indexOf('bal')] - r.bal) > .5) { this.res = { ok: false, why: 'run does not match its inputs at ' + this.t / 60 + ' s' }; break; } if (e > 0) { const keep = { falls: r.falls, maxZ: r.maxZ, m: { ...r.m }, armor: r.armor }; loadState(r, k); Object.assign(r, keep); this.fix++; } } }
      if (this.t > 60 * 900) { this.res = { ok: false, why: 'too long' }; break; } if (this.t % 8 === 0 && Date.now() > end) return null;
    } return this.res;
  }
}
function validTape(t) { return t && Array.isArray(t.q) && Array.isArray(t.n) && Array.isArray(t.k) && t.q.length === t.n.length && t.q.length > 0 && t.q.length < 54001 && t.k.length < 901 && t.q.every(validInput) && t.n.every(n => Number.isInteger(n) && n > 0 && n < 54001) && t.k.every(k => { try { return k.length === 7 && [0, 1, 2, 3].every(i => k[i].every(Number.isFinite)) && k[0].length === 3 && k[1].length === 3 && k[2].length === 3 && k[3].length === ST_NUM.length && k[4].length === ST_ANY.length && ['run', 'fall', 'up'].includes(k[4][0]); } catch (e) { return false; } }); }
