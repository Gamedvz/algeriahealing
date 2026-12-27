// A race shared by several phones. Every phone moves its own runner with the full physics; the others are bodies too,
// steered with the buttons their owner presses and gently led to where the owner says they are.
import { Rival } from './aiRivals.js';
import { G } from './physics.js';

const STATES = ['run', 'stumble', 'down'], ITEMS = ['axe', 'lasso', 'slipper', 'oil', 'banana', 'pepper', 'water', 'tea', 'drum', 'lamp', 'hat', 'balloon', 'magnet', 'lemon', 'bubble', 'rocket', 'khamsa', 'beans'], STATUS = ['racing', 'finished', 'out'];
const FUN = ['ride', 'off', 'shake', 'drink', 'tea', 'drum', 'splash', 'squash', 'swap', 'balloon', 'blind', 'beans', 'block', 'khamsa', 'rocket', 'steal', 'lemon', 'trap', 'bump'];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, f2 = v => Math.round(v * 100) / 100, f3 = v => Math.round(v * 1000) / 1000;
const NOTE = { axe: 'axe hits', kick: 'kick lands', slipper: 'slipper hits' };

export class Link {
  // me: my number in the room · slots: who runs · send: gives a message to the others
  constructor(race, { me, slots, host, send }) { this.R = race; this.me = me; this.out = send; this.by = new Map(race.racers.map(r => [r.n, r])); this.owners(slots, host); }
  // who moves whom. The host moves the computer runners; when the host goes, another phone takes them over where they are
  owners(slots, host) { const R = this.R; this.host = host; for (const s of slots) { const r = this.by.get(s.n); if (!r) continue; r.human = !s.bot; if (r.n === this.me) continue; const mine = s.bot && host === this.me; if (mine) { if (!r.ai) { r.ai = new Rival(R, r, R.rnd); r.ai.sea = !!R.sea && r.u > R.sea.wall; r.markT = R.t; r.mark = r.d; r.off = r.stuck = 0; } r.far = false; } else { r.far = true; r.ai = null; } } }
  mean() { let s = 0, n = 0; for (const r of this.R.racers) if (r.human && r.state !== 'out') { s += r.d; n++; } return n ? s / n : this.R.racers[0].d; }

  // ---- telling the others
  step() { const R = this.R; for (const r of R.racers) if (!r.far && r.body.leapt) { r.body.leapt = false; r.leaps = (r.leaps || 0) + 1; } if (R.ticks % 4) return; const L = []; for (const r of R.racers) if (!r.far) L.push(this.pack(r)); if (L.length) this.out({ t: 's', r: L }); }
  pack(r) { const b = r.body, i = r.input || {}, p = b.p, v = b.v; return [r.n, f3(this.R.t), f2(p[0]), f2(p[1]), f2(p[2]), f2(v[0]), f2(v[1]), f2(v[2]), f3(b.yaw), f3(i.dir || 0), f2(i.go || 0), (i.burst ? 1 : 0) + (i.brake ? 2 : 0) + (b.slide > 0 ? 4 : 0) + (b.ground ? 8 : 0) + ((r.leaps || 0) % 8) * 16, STATES.indexOf(b.state), f2(Math.max(0, b.left)), b === r.foot ? -1 : b.id, r.gate, f2(b.energy), r.item ? ITEMS.indexOf(r.item) : -1, r.uses || 0, r.penalty, STATUS.indexOf(r.state), f3(r.total || 0), f2(b.spin)].map(x => Number.isFinite(x) ? x : 0); }
  tell(k, r, o) { if (!r.far) this.out({ t: 'e', k, by: r.n, ...o }); }

  // ---- hearing from the others
  hear(L) { for (const a of L) { const r = this.by.get(a[0]); if (!r || !r.far || r.snap && a[1] < r.snap[1]) continue; r.snap = a; r.fresh = true; } }
  // the buttons of a far runner, as last heard
  input(r) { const a = r.snap; if (!a) return { dir: r.body.yaw, go: 0, brake: 1 }; const old = this.R.t - a[1] > 1.2, n = a[11] >> 4 & 7, jump = r.heard !== undefined && n !== r.heard; r.heard = n; if (jump) r.wasJump = false; return { dir: a[9], go: old ? 0 : a[10], brake: old ? 1 : a[11] & 2 ? 1 : 0, burst: !!(a[11] & 1), jump, slide: !!(a[11] & 4), hold: false, special: false }; }
  // after each step: lead the body towards where its owner has it by now
  follow(r) {
    const a = r.snap, R = this.R, w = R.w; if (a) {
      if (r.fresh) { const cur = r.body === r.foot ? -1 : r.body.id; if (cur !== a[14]) this.ride(r, a); }
      const b = r.body, age = clamp(R.t - a[1], 0, .35), v = w.vel(b.b), up = !!(a[11] & 8), tx = a[2] + a[5] * age, tz = a[4] + a[7] * age, ty = a[3] + (up ? a[6] * age : a[6] * age - G * age * age / 2), dx = tx - b.p[0], dy = ty - b.p[1], dz = tz - b.p[2], l = Math.hypot(dx, dz), turn = wrap(a[8] + a[22] * age - b.yaw);
      if (!b.b.IsActive()) w.rest(b.b, false);
      if (r.on) { /* the one below carries this body */ } else if (l > 3.5 || Math.abs(dy) > 1.8) { w.place(b.b, tx, ty + b.off + .03, tz, b.S.len ? a[8] : 0); w.setVel(b.b, a[5], a[6], a[7]); if (!b.S.len) b.yaw = a[8]; r.jumped = (r.jumped || 0) + 1; }
      else { const k = .18, c = l > 1 ? 1 / l : 1, gx = a[5] + dx * c * 4, gz = a[7] + dz * c * 4, vy = up ? v[1] : v[1] + (a[6] - G * age + dy * 3 - v[1]) * .15; w.setVel(b.b, v[0] + (gx - v[0]) * k, vy, v[2] + (gz - v[2]) * k); if (!b.S.len) b.yaw = wrap(b.yaw + turn * .15); else if (Math.abs(turn) > .7) { const p = w.pos(b.b); w.place(b.b, p[0], p[1], p[2], a[8]); } else w.setSpin(b.b, 0, clamp(b.spin + turn * 4, -4, 4), 0); }
      if (r.fresh) { r.fresh = false; const s = STATES[a[12]]; if (s !== b.state) { if (s === 'run') { b.state = 'run'; b.left = 0; } else b.set(s, a[13]); } b.energy = a[16]; r.item = ITEMS[a[17]] || null; r.uses = a[18]; r.penalty = a[19]; while (r.gate < a[15]) { if (R.sectors.includes(r.gate)) r.splits.push(R.t); r.gate++; } const st = STATUS[a[20]]; if (st !== r.state) { r.state = st; if (st === 'finished') { r.total = a[21]; r.time = a[21] - a[19]; R.note('finish', { who: r.name, time: f2(r.time), penalty: r.penalty }); } else if (st === 'out') { r.why = 'Out'; R.note('out', { who: r.name }); } } }
      b.read();
    }
    const p = r.body.p; r.d = -p[2]; r.u = p[0] - R.map.path(r.d); r.best = Math.max(r.best, r.d);
  }
  ride(r, a) { const R = this.R, w = R.w, m = R.mounts[a[14]]; if (a[14] < 0) return R.dismount(r, STATES[a[12]] === 'down'); if (!m) return; const o = m.owner; if (o && o !== r) { if (o.n < r.n) return; R.dismount(o); } if (r.body !== r.foot) R.dismount(r); m.asleep = false; w.rest(m.b, false); w.place(m.b, a[2], a[3] + m.off + .03, a[4], a[8]); m.yaw = a[8]; R.mount(r, m); w.setVel(m.b, a[5], a[6], a[7]); m.read(); }
  // something somebody else did
  event(m) {
    const R = this.R, I = R.items, r = this.by.get(m.by), q = this.by.get(m.on); if (!r || !r.far) return;
    if (m.k === 'act' && FUN.includes(m.id)) { const L = (Array.isArray(m.list) ? m.list : []).map(n => this.by.get(n)).filter(Boolean), p = m.p; if (m.id === 'ride') { if (q) I.hop(r, q, true); } else if (m.id === 'off') I.off(r, m.why === 'thrown' ? 'thrown' : m.why === 'gone' ? 'gone' : 'leaps', true); else if (m.id === 'shake') { if (q && q.on === r) I.off(q, 'thrown', true); } else if (m.id !== 'swap' || Array.isArray(p) && p.length === 6 && p.every(Number.isFinite)) { if (m.id === 'splash') r.act = { id: 'water', t: R.t }; I.fun(r, m.id, L, p, true); } }
    else if (m.k === 'act') { r.act = { id: m.id, t: R.t }; if (q) q.warn = { t: R.t, by: r.name, id: m.id === 'special' ? 'kick' : m.id }; if (m.id === 'lasso' || m.id === 'slipper') I.pending.push({ at: R.t + Math.max(0, m.wind || 0), f: () => I.throw(r, m.id, q, true) }); }
    else if (m.k === 'hit' && q) { if (!q.far && q.state === 'racing' && Array.isArray(m.J)) { const b = q.body, J = m.J.map(v => clamp(+v || 0, -900, 900)), dv = Math.hypot(...J) / b.S.m, l = Math.hypot(J[0], J[2]) || 1; if (!b.b.IsActive()) R.w.rest(b.b, false); R.w.push(b.b, ...J); if (m.what === 'kick') b.knock(dv, 'kick'); else if (!b.is('down')) b.set('stumble', clamp(+m.left || .4, 0, 1.5)); if (m.what === 'slipper') b.head = R.t; b.lastHit = { t: R.t, p: I.chest(b), n: [J[0] / l, 0, J[2] / l], dv, by: r.name }; q.stop = R.t; } R.note(NOTE[m.what] || 'hit', { who: r.name, on: q.name }); }
    else if (m.k === 'rope' && q) { if (!I.ropes.some(p => p.a === r && p.b === q)) I.tie(r, q); }
    else if (m.k === 'loose') { const p = I.ropes.find(p => p.a.n === m.a && p.b.n === m.b); if (p) I.loose(p, ['snaps', 'let go', 'catches on something', 'is cut with the axe'].includes(m.why) ? m.why : 'let go', true); }
    else if (m.k === 'crate') { const c = I.crates[m.c]; if (c && c.item) { I.take(c); R.note('picks up', { who: r.name, what: m.what }); } }
    else if (m.k === 'drop') { if (I.lying.length < 80 && (m.id === 'oil' || m.id === 'banana') && [m.x, m.y, m.z, m.yaw, ...(m.n || [NaN])].every(Number.isFinite)) I.lay(r, m.id, { x: m.x, y: m.y, z: m.z, n: m.n, yaw: m.yaw }); }
    else if (m.k === 'smash') { const o = R.barriers[m.b]; if (o && o.whole && o.body && !o.gone) { o.gone = true; R.smash(o, { a: r.body.o, b: o, close: clamp(+m.close || 4, 0, 14), impulse: 90, n: m.n, p: m.p }); } }
  }
}
