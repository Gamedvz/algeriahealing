'use strict';
// ---------- one event on one course ----------
class Game {
  constructor(R, audio, ui) { this.R = R; this.audio = audio; this.ui = ui; this.input = null; this.parts = new Particles(); this.time = 0; this.clock = 0; this.cam = { pos: [0, 5, -8], dir: [0, 0, 1], up: [0, 1, 0], fov: 1.1 }; this.phase = 'menu'; this.racers = []; this.view = []; this.shake = 0; this.flash = 0; this.hurt = 0; this.blur = 0; this.track = null; }
  setTrack(id, cond) { const def = TRACKS.find(t => t.id === id); cond = def.cond.includes(cond) ? cond : def.cond[0]; if (this.track && this.track.def.id === id && this.track.cond === cond) return; const Q = typeof CLOUD !== 'undefined' && CLOUD.ready; this.track = Q && Q.def === def && Q.cond === cond ? Q : new Track(def, cond); if (Q) CLOUD.ready = null; if (this.R) this.R.loadTrack(this.track); }

  // o: {track, cond, mode: race | trial | free | menu, n rivals, k skill, goal}
  start(o) {
    this.net = null; const S = Save.d; this.opt = o; this.setTrack(o.track, o.cond); const T = this.track, seed = o.seed ?? (Date.now() & 0xffff), rnd = RNG(seed + 3); this.seed = seed; this.racers = []; this.view = []; this.ais = []; this.parts.p.length = 0; PH.g = 9.81;
    const slots = o.n || 0, x0 = T.at(T.X, 0), mine = slots ? Math.floor(slots * .72) : 0, tot = slots + 1, mk = (i, p) => { const row = Math.floor(i / 4), col = i % 4, cnt = Math.min(4, tot - row * 4); return { x: x0 + (col - (cnt - 1) / 2) * 1.35, z: 1.2 - row * 1.7, ...p }; };
    this.player = new Racer(T, mk(mine, { id: 0, name: 'You', isPlayer: true, stats: Save.stats(), look: Save.look() })); this.racers.push(this.player); const names = RIVALS.slice().sort(() => rnd() - .5);
    for (let i = 0, s = 0; i < slots; i++, s++) {
      if (s === mine) s++; const k = (o.k || .7) * lerp(.88, 1.06, slots > 1 ? i / (slots - 1) : 1), PEOPLE = RUNNERS.filter(q => q.id !== 'own' && q.id !== S.runner), look = { runner: PEOPLE[(i + seed) % PEOPLE.length].id, shoes: SHOES[(i * 5 + 1) % 6].id, outfit: OUTFITS[(i * 3 + 1) % 4].id, kit: (S.kit + 1 + i * 3 + (i >> 1)) % KITS.length, cap: (S.cap + 1 + i) % CAPS.length, shorts: (i * 2) % SHORTS.length };
      const r = new Racer(T, mk(s, { id: i + 1, name: names[i], stats: calcStats(look.runner, look.shoes, look.outfit), look })); this.racers.push(r); this.ais.push(new Runner_AI(r, k, seed + 991 + i * 77, (o.k || .7) < .5 ? ['beginner', 'steady', 'beginner', 'risktaker', 'steady', 'bully', 'technical'][i % 7] : ['steady', 'bully', 'technical', 'risktaker', 'professional', 'beginner', 'professional'][i % 7]));
    }
    for (const r of this.racers) this.addView(r);
    this.core = new RaceCore(T, this.racers); this.tape = o.mode === 'trial' ? new Tape() : null; this.phase = o.mode === 'menu' ? 'menu' : 'intro'; this.pt = o.mode === 'free' ? 9 : 0; this.time = 0; this.cd = 4; this.acc = 0; this.lt = {}; this.fxq = []; this.qs = this.racers.map(() => NOTHING); this.coins = 0; this.newRun(); this.secI = -1; this.frames = []; this.fT = 0; this.high = null; this.highS = 0; this.markT = -1; this.boltT = 6; this.paused = false; this.rec = []; this.recT = 0; this.result = null; this.lastPlace = 0;
    this.ghost = null; if (o.mode === 'trial') { const g = Save.ghost(o.track); if (g && g.f) { this.ghost = g; this.gRacer = new Racer(T, { x: x0, z: 0, stats: this.player.stats, look: this.player.look }); const m = lookMats(this.player.look); for (let i = 0; i < 16; i++) for (let c = 0; c < 3; c++) m[i * 4 + c] = lerp(m[i * 4 + c], [.55, .8, .9][c], .75); this.gView = { poser: new Poser(), mats: m }; } }
    this.camI = S.set.cam; this.camInit = false;
  }
  addView(r) { if (this.track.def.skate) r.look = { ...r.look, skate: 1 }; const w = { poser: new Poser(), mats: lookMats(r.look), dirt: 0 }; w.poser.onStep = (f, p, v) => this.footstep(r, f, p, v); this.view.push(w); if (this.R) { this.R.body(r.look, 2); this.R.body(r.look, 1); } }
  get racing() { return this.phase === 'race'; }
  place(r) { let p = 1; for (const o of this.racers) if (o !== r) { if (o.finT != null ? r.finT == null || o.finT < r.finT : r.finT == null && o.c[2] > r.c[2]) p++; } return p; }

  update(dt) {
    // a heavy blow stops the picture for a blink; the steps of the race itself stay as they are
    if (this.stopT > 0) { this.stopT -= dt; dt *= .12; } this.clock += dt; if (this.paused || !this.track) return; if (this.phase === 'replay') return this.replayStep(dt); this.pt += dt; const T = this.track, P = this.player;
    if (this.net) this.netPhase(dt); else if (this.phase === 'intro' && (this.pt > 3.6 || this.skip)) { this.phase = 'count'; this.cd = 3.2; this.skip = false; this.camInit = false; }
    if (this.phase === 'count' && !this.net) {
      const go = this.input && this.input.anyPress(); if (go && !this.pushH) { this.pushH = true; this.pressT = this.cd; } else if (!go) this.pushH = false; const a = Math.ceil(this.cd); this.cd -= dt; const b = Math.ceil(this.cd); if (b !== a && b >= 0) this.audio && this.audio.beep(b > 0 ? 0 : 1);
      if (this.cd <= 0) { this.phase = 'race'; this.time = 0; for (const r of this.racers) { r.maxZ = -99; r.reset(r.x, r.z); } if (this.pushH && this.pressT < .42 && this.pressT >= 0) { this.core.launch(P); if (this.tape) this.tape.start = 1; this.st.start = 1; this.ui && this.ui.banner('Perfect start'); } else this.ui && this.ui.banner('Go'); }
    }
    const run = this.phase === 'race' || this.phase === 'finish'; for (const r of this.racers) r.ready = this.phase === 'count' || this.phase === 'intro' || this.phase === 'wait';
    if (this.phase === 'race' && this.input) this.input.apply(P, this); if (this.net) this.netStep(dt); else if (run) this.coreStep(dt);
    if (this.opt.mode === 'free' && P.c[2] > T.len + 6) this.warp(0); if (this.phase === 'race' && !this.net && this.opt.mode !== 'free' && P.finT != null) { this.time = P.finT; this.finish(); }
    this.events(dt); if (this.phase === 'race') { this.sections(); this.goals(dt); } this.effects(dt); if (this.phase === 'race' && !this.net) this.record(dt);
    // a correction from the server is spread over a few frames instead of being seen as a jump
    const eo = this.net && this.net.eo; if (eo) for (let i = 0; i < 3; i++) P.c[i] += eo[i]; this.looks();
    this.bodies(dt); if (run) this.brawl(dt);
    if (run) this.record3d(dt); this.camera(dt); if (eo) for (let i = 0; i < 3; i++) P.c[i] -= eo[i]; this.parts.step(dt); this.flash = damp(this.flash, 0, 5, dt); this.hurt = damp(this.hurt, 0, 2, dt); this.shake = damp(this.shake, 0, 6, dt);
  }

  // a press is kept until a tick has used it, so nothing is lost on 144 Hz screens. Returns the packets for the first and the following ticks
  latch() { const au = this.ui && this.ui.auto ? this.ui.auto(this) : 0; if (au) this.lt.act = au; const I = this.player.inp, lt = this.lt, held = { steer: I.steer, push: I.push, jump: I.jump, slide: I.slide}; if (I.act) lt.act = I.act; if (I.jump) lt.jump = true; if (I.slide) lt.slide = true; if (I.dodge) lt.dodge = I.dodge; if (I.reset) lt.reset = true; I.dodge = I.act = 0; I.reset = false; return [packInput({ ...held, ...lt }), packInput({ ...held, dodge: 0, reset: false })]; }
  // player and rivals go through the same shared core; time trials also keep a tape, so a server can run them again
  coreStep(dt) {
    const c = this.core, P = this.player, L = this.racers; this.acc = Math.min(this.acc + dt, .1); let first = true;
    const [now, later] = this.latch();
    while (this.acc >= PH.dt) {
      this.acc -= PH.dt; const even = P.m.s % 2 === 0; if (even) { this.qs[0] = P.finT != null ? NOTHING : first ? now : later; if (first) this.lt = {}; first = false; for (let i = 1; i < L.length; i++) this.qs[i] = packInput(this.ais[i - 1].step(TICK, L)); if (this.tape && P.finT == null) this.tape.add(this.qs[0]); }
      for (let i = 0; i < L.length; i++) c.sub(L[i], this.qs[i]); if (!even) { c.world(); if (this.tape && P.finT == null && P.m.s % 120 === 0) this.tape.key(P); }
    }
    P.inp.dodge = P.inp.act = 0; P.inp.reset = false; if (this.phase === 'race') this.time = P.m.s * PH.dt;
  }
  warp(i) { const T = this.track, P = this.player, z = i ? T.sec[i].z0 + 6 : 3; P.maxZ = -99; P.finT = null; P.m.far = P.m.lost = 0; P.reset(T.at(T.X, z), z, i ? 5 : 0); this.camInit = false; this.secI = -1; }
  puff(x, y, z, n, r) { const E = this.track.env; for (let i = 0; i < n; i++) this.parts.add(x, y, z, (Math.random() - .5) * 4, .6 + Math.random() * 1.6, (Math.random() - .5) * 4, 1, .3 * r, 1.3 * r, E.dust, .4, 0, .2, 1.6); }
  // everybody keeps an eye on whoever is closest
  looks() { for (const r of this.racers) { r.look3 = null; let bd = this.phase === 'finish' ? 9 : 5.5; for (const o of this.racers) if (o !== r) { const dx = o.c[0] - r.c[0], dz = o.c[2] - r.c[2], d = Math.hypot(dx, dz); if (d < bd && dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw) > -d * .2) { bd = d; r.look3 = [o.c[0], o.c[1] + (o.state === 'fall' ? 0 : .6), o.c[2]]; } } } }

  // ----- replays: exact bone poses, 20 times a second -----
  record3d(dt) { this.fT += dt; if (this.fT < .05) return; this.fT = 0; const n = this.racers.length, b = new Float32Array(n * B.N * 12), p = new Float32Array(n * 3); this.racers.forEach((r, i) => { b.set(this.view[i].poser.out, i * B.N * 12); p.set(r.c, i * 3); }); this.frames.push({ b, p }); if (this.frames.length > 260) this.frames.shift(); if (this.markT > 0 && (this.markT -= .05) <= 0) this.high = this.frames.slice(-120); }
  mark(s) { if (s > this.highS && this.racing) { this.highS = s; this.markT = 2.2; } }
  replay() { this.clip = (this.high && this.high.length > 40 ? this.high : []).concat(this.frames.slice(-150)); this.cut = this.high && this.high.length > 40 ? this.high.length : 0; if (this.clip.length < 20) return false; this.prevPhase = this.phase; this.phase = 'replay'; this.rt = 0; this.rc = null; this.parts.p.length = 0; return true; }
  replayStep(dt) {
    this.rt += dt * 20 * .85; const C = this.clip, i = Math.min(C.length - 1, Math.floor(this.rt)); if (this.rt >= C.length - 1) { this.phase = this.prevPhase; this.ui && this.ui.replayEnd(); return; }
    const a = C[i].p, b = C[Math.min(C.length - 1, i + 1)].p, t = this.rt - i, foc = i + 1 === this.cut ? [a[0], a[1], a[2]] : [0, 1, 2].map(k => lerp(a[k], b[k], t)), T = this.track, q = this.rc; this.focus = foc;
    if (!q || foc[2] > q.p[2] + 13 || foc[2] < q.p[2] - 46 || i >= this.cut && !q.late && this.cut) { this.rn = (this.rn || 0) + 1; const z = foc[2] + 24, s = this.rn & 1 ? 1 : -1, x = T.at(T.X, z) + s * (T.at(T.W, z) + .8), h = [0.5, 1.7, 3.4][this.rn % 3]; this.rc = { p: [x, T.h(x, z) + h, z], late: i >= this.cut }; if (T.near(x, z, []).some(o => Math.hypot(o.x - x, o.z - z) < o.r + .8)) { this.rc.p[0] = T.at(T.X, z) + s * T.at(T.W, z) * .7; this.rc.p[1] = T.h(this.rc.p[0], z) + h; } }
    const p = this.rc.p, d = V.sub(foc, p); this.cam.pos = p; this.cam.dir = V.norm(V.add(d, [0, .1, 0])); this.cam.up = [0, 1, 0]; this.cam.fov = clamp(4.6 / V.len(d), .24, 1.0); this.blur = 0; this.flash = this.hurt = 0; this.parts.step(dt);
  }
  replayScene() { const C = this.clip, i = Math.floor(this.rt), A = C[i], N = C[Math.min(C.length - 1, i + 1)], t = i + 1 === this.cut ? 0 : this.rt - i, L = this.racers.map((r, k) => { const bones = new Float32Array(B.N * 12); for (let q = 0; q < B.N * 12; q++) bones[q] = lerp(A.b[k * B.N * 12 + q], N.b[k * B.N * 12 + q], t); return { pos: [A.p[k * 3], A.p[k * 3 + 1], A.p[k * 3 + 2]], bones, mats: this.view[k].mats, dirt: this.view[k].dirt * .75, look: r.look }; }), h = L[0].bones, o = B.head * 12, y = RIG.neckY + .2; this.parts.pack(this.cam.pos); return { cam: this.cam, racers: L, parts: this.parts, focus: this.focus, time: this.clock, blur: 0, headP: [0, 1, 2].map(k => h[o + k * 4 + 1] * y + h[o + k * 4 + 2] * .25 + h[o + k * 4 + 3]), headD: V.norm([h[2], h[6] - .1, h[10]]), vel: [0, 0, 0] }; }

  dyn() {
    const o = [], z = this.cam.pos[2], t = this.clock; Dance.add(o, this.track, this.cam, t, 18); if (this.opt.mode !== 'menu') this.props(o); Band.add(o, this.track, this.cam, t, 12); return o;
  }

  // the ghost of your best run: position, heading and the few states its animation needs
  record(dt) { this.recT += dt; if (this.recT >= .1) { this.recT -= .1; const r = this.player; this.rec.push([...r.c.map(v => +v.toFixed(2)), +wrapPi(r.yaw).toFixed(3), r.state !== 'run' ? 4 : r.sliding ? 1 : r.rollT > 0 ? 3 : !r.ground ? 2 : 0]); } }
  ghostPose(dt) {
    const g = this.ghost.f, f = this.time * 10, i = Math.floor(f); if (i >= g.length - 1 || !this.racing) return null; const a = g[i], b = g[i + 1], t = f - i, r = this.gRacer; r.c = [0, 1, 2].map(k => lerp(a[k], b[k], t)); r.v = [0, 1, 2].map(k => (b[k] - a[k]) * 10); r.speed = Math.hypot(r.v[0], r.v[2]); r.yaw = a[3] + wrapPi(b[3] - a[3]) * t; r.yr = wrapPi(b[3] - a[3]) * 10; r.bal = 100; r.stumT = 0; r.state = 'run'; r.sliding = a[4] === 1 || a[4] === 4; r.ground = a[4] !== 2; r.air = r.ground ? 0 : .2; r.rollT = a[4] === 3 ? Math.max(.02, (r.rollT || .56) - dt) : 0; r.dodgeT = 0; r.vault = null;
    this.gView.poser.pose(r, dt); return { pos: r.c, bones: this.gView.poser.out, mats: this.gView.mats, look: r.look, fade: .42 };
  }

  finish() {
    const P = this.player, o = this.opt, S = Save.d, T = this.track; this.phase = 'finish'; this.pt = 0; const place = this.place(P), t = this.time, tr = o.track, old = S.best[tr], rec = !old || t < old; let stars = 0, prize;
    if (o.mode === 'race') { stars = place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0; prize = Math.round((PRIZE[place - 1] || 90) * (.7 + (o.k || .7) * .5) * (DIFF[o.diff] || DIFF[1]).pay); } else { stars = o.goal ? o.goal.filter(g => t <= g).length : 0; prize = rec ? 420 : 160; } prize = Math.round(prize * (CONDS[T.cond].pay || 1)); S.credits += prize;
    if (rec) { S.best[tr] = t; S.splits[tr] = this.splits.slice(); if (this.rec.length < 3600) Save.ghost(tr, { t, f: this.rec }); }
    P.celebrate = place <= 3 && this.racers.length > 1 || stars ? 1 : 0; for (const r of this.racers) if (r !== P && this.place(r) === 1) r.celebrate = 1;
    this.result = { place, time: t, stars, prize, falls: P.falls, rolls: P.rolls || 0, vaults: this.st.vaults, vMax: this.st.vMax, coins: this.coins, rec, old }; if (this.tape && window.Net) Net.submitRun(this); this.result.prog = Progress.finish(this); this.audio && this.audio.finish(place <= 3); this.ui && this.ui.finished(this);
  }
  order() { const l = this.racers.slice().sort((a, b) => this.place(a) - this.place(b)), P = this.player; return l.map(r => ({ name: r.name, me: r === P, t: r.finT != null ? r.finT : this.time + (this.track.len - r.c[2]) / 7.8 })); }

  sections() { const P = this.player, T = this.track, s = T.secAt(P.c[2]); if (P.state === 'run' && s.i !== this.secI && P.c[2] > 20 && P.c[2] < T.len) { this.secI = s.i; this.ui && this.ui.section(s.name); } }
  events() {
    const P = this.player, A = this.audio, U = this.ui;
    for (const r of this.racers) {
      const me = r === P, d = Math.hypot(r.c[0] - this.cam.pos[0], r.c[2] - this.cam.pos[2]), vol = me ? 1 : d < 45 ? .9 : 0, vo = voiceId(r.look); if (A) A.src = me ? null : r.c;   // where the sound comes from
      for (const e of r.events) switch (e.type) {
        case 'pick': if (me) { A && A.pickup(e.k); buzz(12); U && U.toast(PICKS[e.k].name); this.st.took = (this.st.took || 0) + 1; } else if (d < 20) A && A.pickup(e.k, .4); break;
        case 'danced': if (me) U && U.toast('New strength from the music'); break;
        case 'rescue': case 'respawn': if (me && this.time > 1) U && U.banner('Back on the trail'); break;
        case 'jump': A && vol && A.jump(vol, vo); break;
        case 'vault': if (me) this.st.vaults++; A && vol && A.jump(vol, vo, 1); break;
        case 'dodge': A && vol && A.swing(vol); this.scuff(r, 7); break;
        case 'slide': A && vol && A.swing(vol * .8); this.scuff(r, 8); break;
        case 'roll': A && vol && A.roll(vol); this.burst(r, 5); if (me) { buzz(18); if (e.good) { U && U.toast('Good roll'); this.mark(200); } else U && U.toast('Rolled too early'); } break;
        case 'land': if (me && e.vn > 4) buzz(clamp(e.vn * 4, 12, 45)); if (e.vn > 2) { A && vol && A.land(e.vn, vol); this.burst(r, e.vn); } if (me && e.vn > 6) this.shake = Math.max(this.shake, clamp(e.vn / 18, 0, .7)); break;
        case 'bump': case 'thud': A && vol && A.thud(clamp(e.p / 6, .25, 1) * vol, e.t === 'tree' || e.t === 'log'); this.burst(r, clamp(e.p, 3, 9)); if (me) { buzz(35); this.shake = Math.max(this.shake, clamp(e.p / 9, .2, .9)); } break;
        case 'stumble': if (me) { buzz(25); this.shake = Math.max(this.shake, .3); } if (vol > .15) A && A.voice('oops', vol * .7, vo); break;
        case 'clash': A && vol && e.p > .8 && A.brush(vol * clamp(e.p / 3, .3, 1)); if (me) buzz(20); break;
        case 'armor': A && vol && A.thud(vol); this.burst(r, 8); if (me) U && U.toast('Armour saved you'); break;
        case 'fall': A && vol && (A.voice(e.why === 'gap' || e.why === 'lost' ? 'scream' : 'ouch', vol, vo), A.thud(vol * .8, e.why === 'tree')); this.burst(r, 9); if (me) { buzz([60, 40, 90]); this.shake = 1; this.hurt = .5; this.mark(500 + this.st.vMax); } break;
        case 'up': if (me) A && A.voice('grunt', .7, vo); break;
        case 'turbo': A && vol && A.turbo(vol); this.burst(r, 7); if (me) { buzz([20, 20, 60]); this.shake = Math.max(this.shake, .35); U && U.banner('Turbo'); } break;
        case 'tug': if (me) buzz(10); break;
      } r.events.length = 0;
    } if (A) A.src = null;
    if (this.racing) { const p = this.place(P); if (this.lastPlace && p !== this.lastPlace && this.racers.length > 1 && this.time > 4) A && A.tick(p < this.lastPlace); this.lastPlace = p; }
  }
  // called by the animation at the moment a foot touches the ground
  footstep(r, f, p, v) {
    const c = this.cam.pos, d = Math.hypot(p[0] - c[0], p[2] - c[2]), me = r === this.player; if (d > 45) return; const A = this.audio, g = this.track.h(p[0], p[2]); if (A && this.phase !== 'menu') A.footfall(r.surf, (me ? 1 : d < 24 ? .55 : 0) * clamp(v / 8, .25, 1), me ? null : p);
    if (d > 30) return; const wet = r.surf === 'water' || r.surf === 'mud' || r.surf === 'wet', col = r.surf === 'mud' ? [.20, .14, .09] : this.dustCol(r), n = clamp(v * .5 | 0, 1, 5);
    for (let i = 0; i < n; i++) wet ? this.parts.add(p[0], g + .05, p[2], r.v[0] * .2 + (Math.random() - .5) * 1.6, 1 + Math.random() * 1.6, r.v[2] * .2 + (Math.random() - .5) * 1.6, .45, .035, .05, col, .75, r.surf === 'mud' ? 1 : 0, 9, .6) : this.parts.add(p[0], g + .04, p[2], r.v[0] * .12 + (Math.random() - .5) * .8, .25 + Math.random() * .5, r.v[2] * .12 + (Math.random() - .5) * .8, .6 + Math.random() * .4, .07, .34 + v * .02, col, clamp(.06 + v * .018, 0, .24), 0, .1, 2);
    if (!wet && v > 7 && Math.random() < .5) this.debris(r, 1, p);
  }

  dustCol(r) { const E = this.track.env, s = r.surf; return s === 'water' ? [.75, .85, .88] : s === 'grass' || s === 'wet' ? [.34, .42, .20] : E.dust; }
  scuff(r, n) { const c = r.c, g = this.track.h(c[0], c[2]), col = this.dustCol(r); for (let i = 0; i < n; i++) this.parts.add(c[0] + (Math.random() - .5) * .4, g + .08, c[2] + (Math.random() - .5) * .4, r.v[0] * .4 + (Math.random() - .5) * 2, .5 + Math.random() * 1.2, r.v[2] * .4 + (Math.random() - .5) * 2, .6 + Math.random() * .4, .14, .7, col, .3, 0, .3, 2); }
  burst(r, vn) { const n = clamp(vn * 1.6, 4, 16) | 0, c = r.c, g = this.track.h(c[0], c[2]), col = this.dustCol(r); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 1 + Math.random() * vn * .25; this.parts.add(c[0], g + .1, c[2], Math.cos(a) * s + r.v[0] * .35, .5 + Math.random() * 1.4, Math.sin(a) * s + r.v[2] * .35, .5 + Math.random() * .6, .16, .7 + vn * .05, col, .36, 0, .3, 2.2); } this.debris(r, n >> 1); }
  debris(r, n, p) { const E = this.track.env, c = p || r.c, g = this.track.h(c[0], c[2]), k = E.snow ? [.9, .94, 1] : r.surf === 'grass' || r.surf === 'wet' ? [.16, .24, .07] : V.mul(E.dust, .5); for (let i = 0; i < n; i++) this.parts.add(c[0], g + .06, c[2] - .1, r.v[0] * .4 + (Math.random() - .5) * 3, 1 + Math.random() * 2.6, r.v[2] * .4 + (Math.random() - .5) * 3, .7, .010 + Math.random() * .022, .015, k, .95, 1, 9.8, .3); }
  effects(dt) {
    const E = this.track.env, cp = this.cam.pos;
    if (E.rain && this.phase !== 'menu') { this.boltT -= dt; if (this.boltT < 0) { this.boltT = 7 + Math.random() * 13; this.flash = .34; this.audio && this.audio.thunder(); } }
    const M = this.track.mist; if (M && M.length && cp[2] > M[0] - 30 && cp[2] < M[1]) { this.misT = (this.misT || 0) + dt * 5; while (this.misT > 1) { this.misT--; const z = cp[2] + 6 + Math.random() * 34, x = this.track.at(this.track.X, z) + (Math.random() - .5) * 34; if (z > M[0] && z < M[1]) this.parts.add(x, this.track.h(x, z) + .5 + Math.random() * .7, z, .35, .02, .2, 7, 2.2, 5, [.62, .72, .66], .17, 0, 0, .1); } }
    if (E.lava) { this.embT = (this.embT || 0) + dt * 26; while (this.embT > 1) { this.embT--; const D = this.cam.dir, q = 3 + Math.random() * 16, s = (Math.random() - .5) * 18; this.parts.add(cp[0] + D[0] * q - D[2] * s, cp[1] - 1.5 + Math.random() * 3, cp[2] + D[2] * q + D[0] * s, .8 * (Math.random() - .3), .5 + Math.random(), .6 * Math.random(), 2.6, .016, .010, [1, .8, .6], .9, 2, -.1, .2); } }
    for (const r of this.racers) {
      // turbo: sparks off the heels and thin streaks left hanging in the air behind him
      if (r.turbo > 0 && r.state === 'run' && Math.hypot(r.c[0] - cp[0], r.c[2] - cp[2]) < 45) { r.fireA = (r.fireA || 0) + dt * 46; const J = this.view[this.racers.indexOf(r)].poser.J; while (r.fireA > 1) { r.fireA--; const q = Math.random(), j = q < .4 ? J.anL : q < .8 ? J.anR : J.chest, s = q < .8; this.parts.add(j[0] + (Math.random() - .5) * (s ? .1 : .4), j[1] + (Math.random() - .5) * (s ? .1 : .5), j[2] + (Math.random() - .5) * .1, r.v[0] * (s ? .25 : .5) + (Math.random() - .5), .3 + Math.random() * (s ? 1.6 : .4), r.v[2] * (s ? .25 : .5) + (Math.random() - .5), .25 + Math.random() * .3, s ? .045 : .03, .006, [1.7, .75 + Math.random() * .4, .14], .95, 1, s ? 2 : 0, 1.5); } }
      // blades throw up ice when they are set across or drift through a bend
      if (this.track.def.skate && r.surf === 'ice' && r.ground && r.state === 'run' && r.speed > 3) { const sd = Math.abs(r.v[0] * Math.cos(r.yaw) - r.v[2] * Math.sin(r.yaw)), k = (r.inp.push < -.3 ? 1.1 : 0) + clamp((sd - 1.1) * .5, 0, 1.2); if (k > .05 && Math.hypot(r.c[0] - cp[0], r.c[2] - cp[2]) < 45) { r.iceA = (r.iceA || 0) + k * r.speed * 7 * dt; while (r.iceA > 1) { r.iceA--; const g = this.track.h(r.c[0], r.c[2]); this.parts.add(r.c[0] + (Math.random() - .5) * .3, g + .05, r.c[2] + (Math.random() - .5) * .3, r.v[0] * .55 + (Math.random() - .5) * 2.6, .9 + Math.random() * 2.1, r.v[2] * .55 + (Math.random() - .5) * 2.6, .4 + Math.random() * .3, .03, .20, [.93, .96, 1], .6, 0, 6, 1.2); } } }
      const lay = r.state === 'fall', sl = r.sliding && r.ground; if (!lay && !sl || r.speed < 1.5) continue; const d = Math.hypot(r.c[0] - cp[0], r.c[2] - cp[2]); if (d > 80) continue; const px = r.c[0], pz = r.c[2], g = this.track.h(px, pz); if (lay && r.c[1] > g + .8) continue; const col = this.dustCol(r), wt = r.surf === 'water' || r.surf === 'mud' || r.surf === 'wet';
      r.dustA = (r.dustA || 0) + (8 + r.speed * 5) * (d > 40 ? .4 : 1) * dt; while (r.dustA > 1) { r.dustA--; this.parts.add(px + (Math.random() - .5) * .5, g + .06, pz + (Math.random() - .5) * .5, r.v[0] * .35 + (Math.random() - .5) * 1.6, (wt ? 1.2 : .4) + Math.random() * 1.2, r.v[2] * .35 + (Math.random() - .5) * 1.6, .5 + Math.random() * .5, wt ? .05 : .13, wt ? .28 : .75, col, wt ? .4 : .28, 0, wt ? 5 : .2, 1.8); if (Math.random() < .4) this.debris(r, 1); }
    }
    if (E.id === 'pine' || E.id === 'rocky' || E.id === 'alpine') { this.motes = (this.motes || 0) + dt * 14; while (this.motes > 1) { this.motes--; const D = this.cam.dir, q = 4 + Math.random() * 12, s = (Math.random() - .5) * 14; this.parts.add(cp[0] + D[0] * q - D[2] * s, cp[1] + (Math.random() - .3) * 5, cp[2] + D[2] * q + D[0] * s, .3, -.1, .2, 3, .012, .014, [1, .92, .7], .7, 1, 0, .1); } }
  }

  camera(dt) {
    const C = this.cam, P = this.player, T = this.track, down = P.state !== 'run', rag = P.state === 'fall' && P.rag, ph = this.phase, hy = Math.hypot(P.v[0], P.v[2]); let foc = rag ? V.add(P.rag.center(), [0, .35, 0]) : V.add(P.c, [0, P.sliding ? -.15 : .12, 0]);
    // the runner bobs, the camera does not
    const f0 = this.foc && Math.hypot(this.foc[0] - foc[0], this.foc[2] - foc[2]) < 6 ? this.foc : foc.slice(); f0[0] = lerp(f0[0], foc[0], 1 - Math.exp(-(down ? 9 : 40) * dt)); f0[2] = lerp(f0[2], foc[2], 1 - Math.exp(-(down ? 9 : 40) * dt)); f0[1] = damp(f0[1], foc[1], down ? 5 : 9, dt); this.foc = f0; foc = f0.slice(); this.focus = foc;
    let pos, tgt, fov = 1.0, up = [0, 1, 0]; const ter = (p, m) => { const h = T.h(p[0], p[2]) + m; if (p[1] < h) p[1] = h; return p; };
    if (ph === 'menu') { const a = this.menuA ?? (this.menuA = .7); this.menuA += dt * .07; const y = P.yaw + (this.menuFix ?? this.menuA), R = 3.0; pos = [foc[0] + Math.sin(y) * R, foc[1] + .30 + Math.sin(this.menuA * .7) * .12, foc[2] + Math.cos(y) * R]; ter(pos, .35); const side = V.norm(V.cross(V.sub(foc, pos), up)); tgt = V.mad(V.add(foc, [0, -.06, 0]), side, this.menuShift ?? -1.0); fov = .80; this.camInit = false; }
    else if (ph === 'intro') { const t = clamp(this.pt / 3.6, 0, 1), a = P.yaw + Math.PI + lerp(2.6, .25, t * t * (3 - 2 * t)), R = lerp(9, 4.4, t); pos = [foc[0] + Math.sin(a) * R, foc[1] + lerp(3.2, 1.2, t), foc[2] + Math.cos(a) * R]; ter(pos, .7); tgt = V.add(foc, [0, .2, 0]); this.camInit = false; }
    else if (ph === 'finish') { const a = P.yaw + .5 + this.pt * .16; pos = [foc[0] + Math.sin(a) * 4.0, foc[1] + .7, foc[2] + Math.cos(a) * 4.0]; pos = V.lerp(C.pos, pos, 1 - Math.exp(-2.6 * dt)); ter(pos, .5); tgt = foc; }
    else {
      if (!this.camInit) { this.camInit = true; this.cy = P.yaw; this.cp = -.18; } const hv = hy > 1.5 && !down ? Math.atan2(P.v[0], P.v[2]) : P.yaw, look = Math.atan2(T.at(T.X, P.c[2] + 12) - T.at(T.X, P.c[2] + 2), 10);
      this.cy += wrapPi(hv + clamp(wrapPi(look - hv), -.5, .5) * .45 - this.cy) * (1 - Math.exp(-(down ? 1.6 : 4.6) * dt)); const g0 = T.h(P.c[0], P.c[2]), g1 = T.h(P.c[0] + Math.sin(this.cy) * 9, P.c[2] + Math.cos(this.cy) * 9), sl = Math.atan2(g1 - g0, 9); this.cp = damp(this.cp, clamp(sl * .85 - .03, -.60, .22), 2.2, dt); this.bk = damp(this.bk || 0, P.turbo > 0 ? 2.2 : P.sprint ? 1 : P.sliding ? .7 : 0, 3, dt);
      const pr = [[3.5, 1.05], [5.2, 1.75], [0, 0], [2.7, .45]][this.camI] || [3.5, 1.05], sp = clamp(P.speed / 13, 0, 1); fov = lerp(.96, 1.10, sp) + this.bk * .06;
      if (this.camI === 2 && !down && P.rollT <= 0) { const m = this.view[0].poser.m[B.head], e = M.pt(m, [0, RIG.neckY + .15, .12]), d = [Math.sin(this.cy) * Math.cos(this.cp), Math.sin(this.cp) - .05, Math.cos(this.cy) * Math.cos(this.cp)]; this.eye = V.lerp(this.eye && V.len(V.sub(this.eye, e)) < 1 ? this.eye : e, e, 1 - Math.exp(-22 * dt)); pos = this.eye; tgt = V.add(pos, d); fov += .26; }
      else { const D = pr[0] * (1 + sp * .08) + (down ? 1.1 : 0) + clamp(P.air, 0, 1) * .5, cp = Math.cos(this.cp), tie = P.held ? P.held === 1 ? .45 : .72 : (P.act === 2 || P.act === 3) && P.actH === 2 ? .55 : P.act === 7 ? 1.1 : 0; this.cs = damp(this.cs || 0, tie, tie ? 3.2 : 2.2, dt);      // from the side while two are tied together, so that both can be seen
        const cy = this.cy + this.cs, d = [Math.sin(cy) * cp, Math.sin(this.cp), Math.cos(cy) * cp]; pos = V.add(V.mad(foc, d, -D), [0, pr[1] + (down ? .55 : 0), 0]); ter(pos, .55); tgt = V.add(V.mad(foc, d, down ? 0 : 3 * (1 - .8 * Math.min(1, this.cs * 1.6))), [0, down ? -.05 : .06, 0]); const l = clamp((P.yr || 0) * .05, -.05, .05) * (down ? 0 : 1); this.rl = damp(this.rl || 0, l, 4, dt); up = V.norm([Math.cos(this.cy) * Math.sin(this.rl), Math.cos(this.rl), -Math.sin(this.cy) * Math.sin(this.rl)]); }
    }
    const sk = Save.d.set.shake ? this.shake : 0, n = (k) => noise2(this.clock * 19 + k * 9.1, k * 3.7); if (sk > .01) { const a = sk * .11; pos = V.add(pos, [n(1) * a, n(2) * a, n(3) * a]); tgt = V.add(tgt, [n(4) * a * .6, n(5) * a * .6, n(6) * a * .6]); }
    C.pos = pos; C.dir = V.norm(V.sub(tgt, pos)); C.up = up; C.fov = damp(C.fov, fov, ph === 'menu' ? 99 : 5, dt); this.blur = ph === 'race' && !down ? sstep(7.5, 13, P.speed) * .035 + (this.bk || 0) * .012 : 0;
  }

  scene(dt) {
    if (this.phase === 'replay') return this.replayScene();
    const fp = this.camI === 2 && this.phase === 'race' && this.player.state === 'run' && this.player.rollT <= 0; if (fp) { const b = this.view[0].poser.out; for (let i = 0; i < 12; i++) b[B.head * 12 + i] = i % 4 === 3 ? this.cam.pos[i >> 2] - this.cam.dir[i >> 2] * 3 : 0; }
    const L = this.racers.map((r, i) => ({ pos: r.c, bones: this.view[i].poser.out, mats: this.view[i].mats, ...this.cloth(this.view[i]), dirt: this.view[i].dirt * .8, look: r.look, fade: r !== this.player && this.phase === 'race' && this.camI !== 2 ? clamp((V.len(V.sub(r.c, this.cam.pos)) - 1.1) / 1.6, .12, 1) : r === this.player && r.safe > 0 && this.phase === 'race' && this.time > 2 && r.state === 'run' ? .78 + .22 * Math.sin(this.clock * 16) : 1 }));
    if (this.ghost) { const g = this.ghostPose(dt); if (g) L.push(g); } this.parts.pack(this.cam.pos); const P = this.player, m = this.view[0].poser.m[B.head], hp = M.pt(m, [0, RIG.neckY + .2, .25]), hd = V.norm(V.add(V.lerp(P.axes().F, this.cam.dir, this.phase === 'menu' ? 0 : .5), [0, -.12, 0]));
    return { dyn: this.dyn(), hero: this.heroes(), cam: this.cam, racers: L, parts: this.parts, focus: this.focus, time: this.clock, blur: this.blur, flash: this.flash, hurt: this.hurt * .8, headP: hp, headD: hd, vel: P.v, dark: this.dark = damp(this.dark || 0, this.phase === 'menu' ? 0 : this.track.at(this.track.TU, P.c[2] + 4), 5, dt) };
  }
}
