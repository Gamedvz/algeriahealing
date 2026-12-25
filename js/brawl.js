'use strict';
// WHAT THE FIGHTING LOOKS AND SOUNDS LIKE. The race core decides; this file shows it: hands on cloth, stretched shirts,
// flying dust, thrown things, and the messages for the player. Online and offline use the same list of happenings.
// where a fist holds on: in the body's own rest pose, with how far the cloth gives way around it, and which cloth
const GRIPS = [null, null, [0, .25, -.13, .30, 2], [0, .655, -.115, .20, 3]];
const PropShapes = {
  spit() { const m = new PropMesh(); for (const [x, y, z, r] of [[0, 0, 0, .045], [.03, .01, -.08, .028], [-.02, -.01, -.14, .018]]) m.cyl([[[x, y - r, z], .001], [[x, y - r * .5, z], r * .86], [[x, y + r * .5, z], r * .86], [[x, y + r, z], .001]], 7, [235, 245, 240], 250); return m; },
};
// where a hit or a grab goes: joint, how far above it, both hands or one
const TOUCH = [null, null, ['chest', .06, 0], ['neck', .155, 1], ['chest', .16, 0]];
// a thing with its length along y, laid in the fist: the thumb points to its upper end
const inFist = (m, y) => { const Y = y || [m[8], m[9], m[10]], L = [m[4], m[5], m[6]], X = V.norm(V.cross(Y, L)), Z = V.cross(X, Y); return [...X, ...Y, ...Z]; };
const spinR = (a, b) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return [c * d, s, -c * e, -s * d, c, s * e, e, 0, d]; };

Object.assign(Game.prototype, {
  // animation of everybody: first those who are held, then those who hold them, because the hands go to where the cloth is
  bodies(dt) {
    const L = this.racers, V_ = r => this.view[L.indexOf(r)], holds = r => (r.act === 2 || r.act === 3) && r.actH === 2 ? L.find(o => o.id === r.tgt) : null; const order = L.slice().sort((a, b) => (holds(a) ? 2 : a.act && a.act < 5 ? 1 : 0) - (holds(b) ? 2 : b.act && b.act < 5 ? 1 : 0)); this.aims(dt, V_);
    for (const r of L) r.pulled = null;
    for (const r of order) {
      const w = V_(r), v = holds(r), G = v && GRIPS[r.act]; r.gripK = damp(r.gripK || 0, v ? 1 : 0, 16, dt); r.grip = null;
      if (v && G) { const J = V_(v).poser.J; if (J) { const k = r.act, up = k === 3 ? V.norm(J.hu) : J.cu, fw = k === 3 ? V.norm(J.hf) : J.cf, o = k === 2 ? J.chest : J.neck, h = k === 2 ? .05 : .155, a = V.mad(V.mad(o, up, h), fw, -.13), tug = (k === 3 ? .10 : .25) + .05 * Math.sin(this.clock * 21) + (v.esc || 0) * .06, dir = V.norm(V.add(V.sub(r.c, v.c), [0, .05, 0])), p = V.mad(a, dir, tug); r.grip = { p, k: r.gripK, one: k === 3 }; v.pulled = { p, a: G, off: V.sub(p, a) }; } }
      w.poser.pose(r, dt); if (v && v.pulled) { const K = w.poser.J, a = v.pulled.p, h = (i, u, e) => u[i] + (u[i] - e[i]) * .26; for (let i = 0; i < 3; i++) { const q = r.act === 3 ? h(i, K.wrR, K.elR) : (h(i, K.wrR, K.elR) + h(i, K.wrL, K.elL)) / 2; v.pulled.off[i] += q - a[i]; a[i] = q; } } w.dirt = Math.min(1, w.dirt + dt * (r.state === 'fall' ? .22 : r.sliding ? .05 : .001));
    }
    for (const r of L) { const w = this.view[L.indexOf(r)], P = w.poser, J = P.J; w.pk = damp(w.pk || 0, r.pulled ? 1 : 0, r.pulled ? 14 : 20, dt); if (r.pulled) w.pa = r.pulled.a, w.po = r.pulled.off; w.pull = null;
      if (w.pk > .02 && w.pa && J) { const k = w.pa[4], up = k === 3 ? V.norm(J.hu) : J.cu, fw = k === 3 ? V.norm(J.hf) : J.cf, o = k === 2 ? J.chest : J.neck; w.pull = [...V.add(V.mad(V.mad(o, up, k === 2 ? .05 : .155), fw, -.13), w.po), w.pk, w.pa]; }
      w.glow = damp(w.glow || 0, r.turbo > 0 ? 1 : 0, 6, dt);
      // hair and hems: a small weight on a spring, dragged along by the head
      if (J && dt) { const h = J.neck, s = w.sw || (w.sw = { p: h.slice(), v: [0, 0, 0], o: [0, 0, 0], u: [0, 0, 0] }); for (let i = 0; i < 3; i++) { const nv = clamp((h[i] - s.p[i]) / dt, -16, 16), acc = clamp((nv - s.v[i]) / dt, -90, 90); s.p[i] = h[i]; s.v[i] = nv; s.u[i] += (-s.o[i] * 170 - s.u[i] * 11 - acc * .55 - nv * (i === 1 ? .9 : 1.5) * 1.6) * Math.min(dt, .033); s.o[i] = clamp(s.o[i] + s.u[i] * Math.min(dt, .033), -.16, .16); } w.sway = [...s.o, this.clock, clamp(r.speed / 9, 0, 1.3) * .016]; }
    }
  },
  // what each free hand is on its way to, and who has a shoulder to lean against
  aims(dt, V_) {
    for (const r of this.racers) {
      const A = r.act ? ACTS[r.act] : null, live = A && A.win && r.state === 'run' && (r.actH === 1 || r.actH === 3 && r.actT < A.at + A.win + .07), aim = r.aim || (r.aim = { p: [0, 0, 0], k: 0, one: true }); let on = false;
      if (live) {
        let v = r.tgt >= 0 ? this.racers.find(o => o.id === r.tgt) : null; if (!v && r.actH === 1) { let bd = A.reach; for (const o of this.racers) { if (o === r || o.state !== 'run') continue; const dx = o.c[0] - r.c[0], dz = o.c[2] - r.c[2], d = Math.hypot(dx, dz); if (d < bd && dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw) > 0) { bd = d; v = o; } } }
        if (v && v.state !== 'up') { const J = V_(v).poser.J, t = TOUCH[r.act], o = J[t[0]], up = t[0] === 'neck' ? J.hu : J.cu, dx = r.c[0] - v.c[0], dz = r.c[2] - v.c[2], l = Math.hypot(dx, dz) || 1, q = t[0] === 'neck' ? .10 : .14; if (l < 2.2) { on = true; for (let i = 0; i < 3; i++) aim.p[i] = o[i] + up[i] * t[1]; aim.p[0] += dx / l * q; aim.p[2] += dz / l * q; aim.one = !!t[2]; } }
      }
      aim.k = damp(aim.k, on ? 1 : 0, on ? 22 : 11, dt); r.brace = 0;
      if (r.state === 'run' && r.ground && !r.act && !r.held) for (const o of this.racers) { if (o === r || o.state !== 'run') continue; const dx = o.c[0] - r.c[0], dz = o.c[2] - r.c[2]; if (Math.abs(o.c[1] - r.c[1]) > .6) continue; const f = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), s = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw); if (Math.abs(f) < .55 && Math.abs(s) < .82) { r.brace = 1; r.braceS = s > 0 ? 1 : -1; } }
    }
  },
  // what somebody has in his hand right now: axe or rope, or what he is drinking
  inHand(r) { return r.act === AI_.use ? r.actT < .74 ? r.used : 0 : r.act === AI_.axe && r.actH === 3 ? 1 : r.item; },
  // empty bottles are tossed aside and roll a little
  empties(dt) {
    const E = this.loose || (this.loose = []); for (const r of this.racers) { if (r.act === AI_.use && r.actT >= .74 && !r.tossed) { r.tossed = 1; const w = this.view[this.racers.indexOf(r)].poser.J.wrR, X = [Math.cos(r.yaw), -Math.sin(r.yaw)]; E.push({ k: r.used, p: w.slice(), v: [r.v[0] * .7 - X[0] * 2.2, 1.6, r.v[2] * .7 - X[1] * 2.2], a: 0, t: 0 }); if (E.length > 10) E.shift(); } else if (r.act !== AI_.use) r.tossed = 0; }
    for (const s of E) { s.t += dt; const g = this.track.h(s.p[0], s.p[2]) + .034; s.v[1] -= 9.81 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; if (s.p[1] < g) { s.p[1] = g; s.v[1] = Math.abs(s.v[1]) > .8 ? -s.v[1] * .35 : 0; const f = Math.exp(-3 * dt); s.v[0] *= f; s.v[2] *= f; } s.a += dt * Math.hypot(s.v[0], s.v[2]) * (s.p[1] > g + .02 ? 3 : 1.2); } this.loose = E.filter(s => s.t < 9);
  },
  cloth(w) { return { pull: w.pull, sway: w.sway, turbo: w.glow > .02 ? w.glow : 0 }; },

  // everything collected, carried, thrown and swung goes to the three.js layer
  heroes() {
    const o = this.heroQ || []; this.heroQ = null; const z = this.cam.pos[2], t = this.clock, F = this.core.fight, T = this.track, J_ = r => this.view[this.racers.indexOf(r)].poser.J; if (this.opt.mode === 'menu') return o;
    for (const [i, p] of T.picks.entries()) if (this.core.pt[i] <= 0 && p.z > z - 6 && p.z < z + 95) { const y = p.y + 1.0 + .07 * Math.sin(t * 2.6 + i); o.push({ k: p.k, p: [p.x, y, p.z], s: p.k === 'axe' ? 1.45 : p.k === 'rope' ? 1.9 : 2.9, R: spinR(p.k === 'rope' ? .5 : p.k === 'axe' ? .5 : .16, t * 1.9 + p.x) }, { k: 'ring', g: p.k, p: [p.x, p.y + .06, p.z], s: 1 + .06 * Math.sin(t * 4 + i) }); }
    for (const b of T.secrets || []) if (!(this.foundS >> b.i & 1) && b.z > z - 8 && b.z < z + 45) o.push({ k: 'coin', p: [b.x, b.y, b.z], a: t * 2.4 }); if (this.opt.mode !== 'online') for (const b of T.badges || []) if (!(this.found >> b.i & 1) && b.z > z - 8 && b.z < z + 110) o.push({ k: 'badge', p: [b.x, b.y, b.z], a: t * 1.6 });
    for (const s of this.loose || []) o.push({ k: s.k === 5 ? 'water' : 'turbo', p: s.p, R: spinR(Math.PI / 2 + s.a * .2, s.a) });
    for (const s of F.shots) if (s.k === 1) o.push({ k: 'axe', p: s.p, R: s.rest ? spinR(Math.PI / 2, s.id) : spinR(s.a, s.id) }); else if (s.k === 2) { if (s.hit) o.push({ k: 'rope', p: s.p, R: spinR(.1, s.id) }); else { // the noose is on its way, the line runs out behind it
      const h = this.racers.find(r => r.id === s.by), l = this.noose(s.p, .36, t * 9); o.push({ k: 'line', P: l }); if (h) { const w = J_(h).wrR, m = V.lerp(w, s.p, .5); o.push({ k: 'line', P: [w, [m[0] + .15 * Math.sin(t * 13), m[1] - .10 + .1 * Math.sin(t * 17), m[2]], l[0]] }); } } }
    for (const r of this.racers) {
      // tied: a loop round the chest and the arms, and the line to the hands that pull
      if (r.act === 1 && r.actH === 2) { const v = this.racers.find(q => q.id === r.tgt); if (v && v.state === 'run') { const K = J_(v), A = J_(r), c = V.mad(K.chest, K.cu, .01), n = 10, X = V.norm(V.cross(K.cu, K.cf)), b = V.mad(c, K.cf, -.19), w = A.wrR, w2 = A.wrL, d = V.len(V.sub(b, w)), sag = .02 + .10 * clamp(1 - r.holdT * 3, 0, 1) * Math.min(1, d * .2), m = V.lerp(b, w, .5); for (const q of [0, .055]) o.push({ k: 'line', r: .015, P: Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return V.mad(V.mad(V.mad(c, X, Math.sin(a) * .285), K.cf, -Math.cos(a) * .19), K.cu, q - .02); }) }); o.push({ k: 'line', P: [b, [m[0], m[1] - sag, m[2]], w, w2, V.add(w2, [.04, -.30, 0])] }); } }
      const k = this.inHand(r); if (!k) continue; const P = this.view[this.racers.indexOf(r)].poser, J = P.J, m = P.m[B.haR], d = V.norm(V.sub(J.wrR, J.elR)), p = V.mad(J.wrR, d, .085); let R;
      if (k === 1) { // the blade leads the swing and lies back over the shoulder on the way up
        const sw = r.act === AI_.axe ? r.actT : -1, e = V.sub(J.wrR, J.shR), up = J.cu, fw = J.cf, sd = V.norm(V.cross(up, fw)); let y = V.norm(V.add(V.mul(d, .75), V.mul(up, .55))), x = fw; if (sw >= 0) { const f = sstep(.20, .42, sw); y = V.norm(V.add(V.lerp(V.add(V.mul(up, .95), V.mul(fw, -.65)), V.add(V.mul(fw, .95), V.add(V.mul(up, -.10), V.mul(sd, .55 * (sstep(.42, .7, sw) * 2 - .4)))), f), V.mul(d, .15))); x = V.norm(V.lerp(fw, V.add(V.mul(sd, .9), V.mul(up, -.4)), f)); } else if (r.act !== AI_.axe) { y = V.norm(V.add(V.mul(up, .80), V.mul(fw, .55))); }
        const Zf = V.norm(V.mad(x, y, -V.dot(x, y))), X = V.cross(y, Zf); R = [...X, ...y, ...Zf]; o.push({ k: 'axe', p, R }); if (sw > .22 && sw < .56) o.push({ k: 'arc', r: r.id, a: V.mad(p, y, .24), b: V.mad(V.mad(p, y, .44), Zf, .14) }); }
      else if (k === 2) { const spin = r.act === 1 && r.actT < .34; if (spin) { const c = V.add(p, [0, .30, 0]); o.push({ k: 'line', P: this.noose(c, .34, t * 16) }, { k: 'line', P: [p, V.add(p, [.05, .16, 0]), V.add(c, [Math.cos(t * 16) * .34, 0, Math.sin(t * 16) * .34])] }); } else o.push({ k: 'rope', p: V.mad(p, d, .06), R: spinR(Math.PI / 2 - .2, r.yaw + Math.PI / 2) }); }
      else { const h = V.mad(V.mad(J.neck, V.norm(J.hu), .075), V.norm(J.hf), .11), y = V.norm(V.sub(h, p)), w = sstep(.10, .24, r.actT) * (1 - sstep(.60, .74, r.actT)); R = inFist(m, V.norm(V.lerp([m[8], m[9], m[10]], y, w))); o.push({ k: k === 5 ? 'water' : 'turbo', p, R }); } }
    // what he keeps at the belt can be seen by everybody
    for (const r of this.racers) if (r.pod && r.state === 'run') { const J = J_(r), X = V.norm(V.cross(J.pu, J.pf)); o.push({ k: r.pod === 5 ? 'water' : 'turbo', p: V.mad(V.mad(V.mad(J.pel, X, .175), J.pf, -.05), J.pu, .02), s: .92, R: [...V.cross(J.pu, V.norm(J.pf)), ...V.norm(J.pu), ...V.norm(J.pf)] }); }
    return o;
  },
  noose(c, R, a) { return Array.from({ length: 13 }, (_, i) => { const q = a + i / 12 * TAU; return [c[0] + Math.cos(q) * R, c[1] + .05 * Math.sin(q * 2 + a), c[2] + Math.sin(q) * R]; }); },
  props(o) { for (const s of this.core.fight.shots) if (s.k === 3) o.push({ k: 'spit', p: s.p, s: 1.2, R: spinR(0, Math.atan2(s.v[0], s.v[2])) }); },

  // the list of happenings, in the order they happened
  brawl(dt) {
    if (this.talkT && (this.talkT[0] -= dt) < 0) { this.speak && this.speak(this.racers.find(r => r.id === this.talkT[1]), this.talkT[2]); this.talkT = null; }
    this.empties(dt); const L = this.fxq; if (!this.net) { L.push(...this.core.fight.fx); this.core.fight.fx.length = 0; } if (!L.length) return; const A = this.audio, U = this.ui, P = this.player, by = id => this.racers.find(r => r.id === id), nm = r => r === P ? 'You' : r.name;
    for (const e of L.splice(0)) {
      // rivals enjoy it when a trick works
      if (!this.net && (e.t === 'yank' || e.t === 'axe') && e.a !== P.id && Math.random() < .22) this.talkT = [.5, e.a, 1 + Math.random() * 5 | 0];
      const a = by(e.a), b = by(e.b), at = e.p || (b || a || P).c, me = a === P, on = b === P, who = r => voiceId(r && r.look), dirOf = () => a && b ? V.norm(V.sub(b.c, a.c)) : [0, 0, 1], st = this.st;
      switch (e.t) {
        case 'grab': if (A) { if (e.k === 1) { A.at('swish', at, .9); A.at('yank_shirt', at, .9, { rate: .8 }); } else A.at('grab_' + ACTS[e.k].id, at, 1); A.reactAt('surprise', who(b), at); } if (b) this.scuff(b, 5); if (on) { buzz([40, 30, 40]); U && U.warn(e.k === 1 ? `${a ? a.name : 'Somebody'} has you on a rope!` : `${a ? a.name : 'Somebody'} has your ${ACTS[e.k].id}!`); this.shake = Math.max(this.shake, .5); } else if (me) { buzz(25); U && U.toast(['', 'Got him. Reel him in', 'Hold on to the shirt', 'By the hair!'][e.k]); } if (me) st.grabs = (st.grabs || 0) + 1; break;
        case 'yank': if (A) { A.at(e.k === 3 ? 'yank_hair' : 'yank_shirt', at, 1); if (e.k === 2) A.at('tear', at, .5); A.reactAt(e.k === 3 ? 'pain' : 'angry', who(b), at, .1); } if (b) this.scuff(b, 8); this.heroPush({ k: 'hit', p: V.add(at, [0, e.k === 3 ? .55 : .2, 0]), d: b ? b.v : [0, 0, 0] }); if (on) { buzz(70); this.shake = Math.max(this.shake, .8); } if (me) U && U.toast(['', 'Pulled back on the rope!', 'Yanked back!', 'Dragged back by the hair!'][e.k]); break;
        case 'free': A && A.at('tear', at, .8); A && !e.k && A.at('push', at, .8); A && A.reactAt('effort', who(b), at); if (on) { buzz(30); U && U.warn(''); U && U.banner('Broke free'); } else if (me) U && U.toast(nm(b) + ' got away'); break;
        // the axe: the world stops for a blink, a ring of light, dust, and down he goes
        case 'axe': if (A) { A.at('punch', at, 1.1, { rate: .8 }); A.at(e.k ? 'hit_wood' : 'bonk_branch', at, .9, { rate: .75 }); A.at('hit_stone', at, .35, { rate: 1.5 }); A.reactAt(e.k ? 'scream' : 'pain', who(b), at, .05); } { const d = dirOf(); this.heroPush({ k: 'hit', p: at, d: b ? b.v : [0, 0, 0], big: e.k }); for (let i = 0; i < 26; i++) { const s = 1.5 + Math.random() * 4.5; this.parts.add(at[0], at[1], at[2], d[0] * s + (Math.random() - .5) * 4, Math.random() * 3.4, d[2] * s + (Math.random() - .5) * 4, .30 + Math.random() * .35, .035, .006, i & 1 ? [2.2, 1.5, .6] : [1.5, 1.5, 1.6], .95, 1, 6, 1.6); } if (b) { this.scuff(b, 14); this.debris(b, 10); } } if (on) { buzz([90, 30, 120]); this.shake = 1; this.hurt = Math.max(this.hurt, .7); U && U.warn(`${a ? a.name : 'Somebody'} hit you with the axe!`, 1.6); } else if (me) { buzz([40, 20, 60]); this.shake = Math.max(this.shake, .75); U && U.banner(e.k ? nm(b) + ' is down!' : 'Hit!'); st.hits = (st.hits || 0) + 1; this.mark(400); } if (!this.net && (me || on)) this.stopT = .09; break;
        case 'whiff': A && A.at('whiff', at, .6); if (me) U && U.toast('Missed'); break;
        case 'dodged': A && A.at('whiff', at, .5); if (on) U && U.toast(e.k === 4 ? 'Ducked the axe' : 'Dodged'); else if (me) U && U.toast(nm(b) + ' dodged'); break;
        case 'use': if (A) { if (me) for (let i = 0; i < 3; i++) A.tone('sine', 230 - i * 14, 120, .09, .10, i * .13); else A.at('swish', at, .3); } if (a) this.sparkle(a, [.55, .85, 1.3], 16); if (me) { buzz(18); U && U.toast('Steady on your feet again'); st.food = 1; } break;
        case 'dance': A && A.at('good', at, .8); if (a) { this.sparkle(a, [1.6, .9, .25], 14); this.sparkle(a, [.4, 1.3, .7], 12); } if (me) { buzz([20, 30, 20, 30, 40]); U && U.banner('The crowd loves it'); st.dances = (st.dances || 0) + 1; } break;
        case 'slack': if (me) U && U.toast('The rope fell short'); break;
        case 'throw': A && A.at('throw', at, .9); if (me) st.throws = (st.throws || 0) + 1; A && a && A.reactAt('effort', who(a), at); break;
        case 'spit': A && A.at('spit', at, .9); break;
        case 'splat': A && A.at('splat', at, .9); for (let i = 0; i < 9; i++) this.parts.add(at[0], at[1], at[2], (Math.random() - .5) * 2.4, Math.random() * 1.8, (Math.random() - .5) * 2.4, .4, .022, .03, [.8, .9, .86], .8, 1, 9, .4); if (on) { buzz(30); U && U.warn(a ? a.name + ' spat on you' : 'Spit!', 1.2); } if (on || b && me) A && A.reactAt('disgust', who(b), at, .1); break;
        case 'clunk': A && A.at(e.s === 'wood' ? 'hit_wood' : e.k === 2 ? 'fall_branch' : e.s === 'snow' ? 'fall_snow' : e.s === 'stone' || e.s === 'ice' ? 'hit_stone' : 'fall_rock', at, clamp(e.v / 9, .15, 1)); if (e.v > 3) for (let i = 0; i < 4; i++) this.parts.add(at[0], at[1], at[2], (Math.random() - .5) * 1.4, .4 + Math.random(), (Math.random() - .5) * 1.4, .5, .06, .3, this.track.env.dust, .3, 0, .3, 2); break;
        case 'say': this.speak && this.speak(a, e.k); break;
      }
    }
  },
  heroPush(o) { (this.heroQ = this.heroQ || []).push(o); if (this.heroQ.length > 12) this.heroQ.shift(); },
  sparkle(a, c, n) { const J = this.view[this.racers.indexOf(a)].poser.J; for (let i = 0; i < n; i++) { const q = i / n * TAU + Math.random(); this.parts.add(J.chest[0] + Math.cos(q) * .3, J.chest[1] - .5, J.chest[2] + Math.sin(q) * .3, a.v[0] + Math.cos(q) * .6, 1.5 + Math.random() * 1.4, a.v[2] + Math.sin(q) * .6, .7, .035, .008, c, .9, 1, -.4, .4); } },
});
