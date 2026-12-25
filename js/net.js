'use strict';
// ONLINE PLAY, phone side. Sends button presses, predicts its own runner with the shared core, and lets the server correct it.
// the address every copy of the game uses unless another one is entered. Empty: the player is asked for an invite
const HOME_SERVER = 'algeria-is-healing.onrender.com';
const Net = {
  st: 'off', ws: null, me: null, friends: [], asks: [], room: null, rooms: [], off: 0, offT: 0, rtt: 0, pings: [], tries: 0, invite: null, on: {}, sid: '',
  // cloud: players meet through Supabase (cloud.js). Otherwise a server of your own
  cloud: false,
  get url() { return this.cloud ? 'cloud' : Save.d.srv || (/^https?:$/.test(location.protocol) && !this.alone && !/claude|\.github\.io$/.test(location.host) ? location.host : HOME_SERVER); },
  now() { return performance.now() + this.off; }, live() { return this.st === 'on'; }, fire(k, v) { this.on[k] && this.on[k](v); },
  // the shared clock is moved gently while racing, so that a better measurement is never seen as a hitch
  tune(dt) { const d = this.offT - this.off; this.off = Math.abs(d) > 250 ? this.offT : this.off + clamp(d, -30 * dt, 30 * dt); },
  address(a) { a = a.trim().replace(/\/+$/, ''); if (/^wss?:\/\//.test(a)) return a; if (/^https:\/\//.test(a)) return 'wss' + a.slice(5); if (/^http:\/\//.test(a)) return 'ws' + a.slice(4); return (location.protocol === 'https:' || (!/^[\d.]+(:\d+)?$/.test(a) && !/:\d+$/.test(a) && !/^localhost/.test(a)) ? 'wss://' : 'ws://') + a; },
  // an invite is any text with a link such as https://name.example/?r=ABCDE. Returns the address and the room
  invited(t) { const h = /[?&]s=([a-z0-9.-]+\.[a-z]+)&r=([0-9A-Za-z]{5})\b/i.exec(String(t || '')); if (h) return { url: 'https://' + h[1].toLowerCase(), code: h[2].toUpperCase() }; const q = /[?&]c=([0-9A-Za-z]{5})\b/.exec(String(t || '')); if (q && CLOUD.on) return { cloud: 1, url: 'cloud', code: q[1].toUpperCase() }; const m = /(https?:\/\/[^\s?#]+?)\/?\?r=([0-9A-Za-z]{5})\b/.exec(String(t || '')); return m ? { url: m[1], code: m[2].toUpperCase() } : null; },
  get link() { if (this.cloud) { const b = CLOUD.page || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : ''); return this.room && b ? b + '?c=' + this.room.code : ''; } const b = this.pub || (/^https?:\/\//.test(this.url) ? this.url : /^(localhost|127\.)/.test(this.url) ? '' : this.address(this.url).replace(/^ws/, 'http')); return this.room && b ? b + '/?r=' + this.room.code : ''; },
  accept(v) { this.code = v.code; if (this.live() && (v.url === this.url || v.url === this.pub)) return this.enter(); this.connect(v.url); },
  enter() { const c = this.code; this.code = null; if (c && !(this.room && this.room.code === c)) { this.send({ t: 'look', look: Save.look() }); this.send({ t: 'rjoin', code: c }); } },
  get far() { return !this.cloud && /^wss:/.test(this.address(this.url)); },
  connect(a) { const code = this.code; if (a != null) { this.cloud = a === 'cloud' && CLOUD.on; if (a === 'cloud' && !CLOUD.on) return; this.quit(); this.code = code; Save.d.cloud = this.cloud ? 1 : 0; } if (a != null && !this.cloud) { Save.d.srv = a.trim().replace(/\/+$/, ''); Save.put(); } if (!this.url) return; this.want = true; this.tries = 0; this.me = null; this.pub = ''; this.t0 = performance.now(); this.dial(); },
  quit() { this.want = false; this.code = null; this.st = 'off'; this.room = null; const w = this.ws; this.ws = null; w && w.close(); this.fire('ui'); },
  dial() {
    clearTimeout(this.rt); const old = this.ws; this.ws = null; if (old) old.close(); this.st = this.tries ? 'retry' : 'connecting'; this.why = ''; this.fire('ui'); let w; try { w = this.ws = this.cloud ? new CloudSock() : new WebSocket(this.address(this.url)); } catch (e) { this.why = 'That address does not look right'; this.st = 'off'; this.want = false; return this.fire('ui'); }
    const to = setTimeout(() => { if (w === this.ws && this.st !== 'on') w.close(); }, this.far ? 30000 : 9000);
    w.onopen = () => { if (w !== this.ws) return; this.seen = performance.now(); this.pings = []; this.ping(); };
    w.onmessage = e => { if (w !== this.ws) return; this.seen = performance.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } const f = this['h_' + m.t]; if (f) f.call(this, m); };
    w.onclose = () => { clearTimeout(to); if (w !== this.ws) return; this.ws = null; clearInterval(this.pi); if (!this.want) { this.st = 'off'; return this.fire('ui'); } this.tries++; if (this.me ? this.tries > 40 : this.far ? performance.now() - this.t0 > 100000 : this.tries > 3) { this.st = 'off'; this.want = false; this.why = this.why || (this.cloud ? 'No connection. Check the internet and try again' : 'No answer from the server at ' + this.url); return this.fire('ui'); } this.st = 'retry'; this.fire('ui'); this.rt = setTimeout(() => this.dial(), Math.min(6000, 400 * 1.6 ** this.tries)); };
  },
  send(m) { const w = this.ws; if (w && w.readyState === 1) { w.send(JSON.stringify(m)); return true; } return false; },
  ping() { this.send({ t: 'ping', c: performance.now() }); clearInterval(this.pi); this.pi = setInterval(() => { if (performance.now() - this.seen > 8000) return this.ws && this.ws.close(); this.send({ t: 'ping', c: performance.now() }); }, this.pings.length < 6 ? 250 : 1200); },

  // the server says which one it is. A profile is only sent to a server that proves it handed that profile out
  get acc() { return Save.d.acc && Save.d.acc[this.sid]; },
  h_hi(m) { this.sid = String(m.sid).slice(0, 16); if (m.v !== NETV) return this.h_old(m); const c = this.acc; if (c && c.token) this.send({ t: 'who', k: c.token.k }); else this.hello(); },
  h_iam(m) { const c = this.acc; this.hello(c && c.token && c.token.h === m.h ? c : null); },
  hello(c) { this.send({ t: 'hello', v: NETV, id: c ? c.id : undefined, secret: c ? c.secret : undefined, keep: c ? c.keep : undefined, name: Save.d.name, look: Save.look() }); },
  h_welcome(m) {
    this.room = null; this.me = m.me; this.st = 'on'; this.tries = 0; const A = Save.d.acc = Save.d.acc || {}; if (m.fresh) A[this.sid] = { ...m.fresh }; if (A[this.sid]) { A[this.sid].token = m.token; A[this.sid].at = Date.now(); }
    for (const k of Object.keys(A).sort((a, b) => (A[b].at || 0) - (A[a].at || 0)).slice(10)) delete A[k];
    if (!Save.d.name) Save.d.name = m.me.name; this.pub = m.pub || ''; this.tun = m.tun; this.h_keep(m); this.fire('ui'); this.enter();
  },
  h_keep(m) { const a = this.acc; if (a && m.keep) a.keep = m.keep; Save.put(); }, h_pub(m) { this.pub = m.pub; this.fire('ui'); },
  h_pong(m) { const n = performance.now(), r = n - m.c; this.pings.push([r, m.s - (m.c + n) / 2]); if (this.pings.length > 12) this.pings.shift(); const b = this.pings.reduce((a, q) => q[0] < a[0] ? q : a); this.offT = b[1]; if (!(this.G && this.G.net)) this.off = this.offT; this.rtt = this.rtt ? lerp(this.rtt, r, .2) : r; if (this.pings.length === 6) this.ping(); },
  h_old(m) { this.want = false; this.why = (m && (m.v || m.need) > NETV ? 'Your game is older than this server. Install the new version, or open the invite link in Chrome.' : 'This server is older than your game. Start the new server version.'); const w = this.ws; w && w.close(); },
  h_err(m) { this.fire('note', m.m); if (this.st !== 'on') this.why = m.m; }, h_note(m) { this.fire('note', m.m); }, h_me(m) { this.me = m.me; this.fire('ui'); },
  h_friends(m) { this.friends = m.list; this.asks = m.asks; this.fire('ui'); }, h_rooms(m) { this.rooms = m.list; this.fire('ui'); }, h_room(m) { this.room = m; this.fire('ui'); }, h_left() { this.room = null; this.fire('ui'); }, h_invite(m) { this.invite = m; this.fire('invite', m); },
  h_voice(m) { if (Number.isInteger(m.k) && m.k > 0 && m.k < 6 && typeof m.d === 'string' && m.d.length < 6e5) { try { localStorage.setItem('screefall.voice.' + m.k, m.d); } catch (e) { /* full: used for this session only */ } this.fire('voice', m); } },
  h_setup(m) { this.fire('setup', m); }, h_start(m) { const G = this.G; if (G && G.net) G.net.at = m.at; }, h_s(m) { const G = this.G; if (G && G.net) G.snapshot(m); }, h_results(m) { this.fire('results', m); }, h_abort() { this.fire('abort'); }, h_board(m) { this.boardD = m; this.fire('ui'); }, h_ran(m) { this.ran = m; this.fire('ran', m); },
  // a finished time trial goes to the leaderboard as a tape; the server runs it again to check it
  submitRun(G) { const S = Save.d, o = G.opt; if (!this.live() || !G.tape) return; this.ran = null; this.send({ t: 'run', track: o.track, cond: G.track.cond, runner: S.runner, shoes: S.shoes, outfit: S.outfit, tape: { q: G.tape.q, n: G.tape.n, k: G.tape.k, start: G.tape.start } }); },
};
window.Net = Net;
// a web page may forbid connections altogether (a page on claude.ai does)
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('securitypolicyviolation', e => { if (/connect-src/.test(e.effectiveDirective || e.violatedDirective)) { const w = Net.ws; Net.want = false; Net.ws = null; Net.st = 'off'; Net.why = 'This web page is not allowed to connect to servers. Use the Android app, or open the invite link in Chrome.'; w && w.close(); Net.fire('ui'); } });

const NI = Object.fromEntries(['bal'].map(k => [k, ST_NUM.indexOf(k)])), NF = ['act', 'actH', 'held', 'item', 'pod', 'dn'].map(k => ST_NUM.indexOf(k)), NT = ['blind', 'turbo', 'prot'].map(k => ST_NUM.indexOf(k));
// what he is busy with, as one short text: any difference to the server's version is worth a correction
const busy = n => NF.map(i => n(i)).join() + NT.map(i => +(n(i) > .2)).join('');
Object.assign(Game.prototype, {
  startNet(m) {
    this.start({ track: m.track, cond: m.cond, mode: 'online', n: 0 }); const T = this.track, me = m.grid.findIndex(g => g.id === Net.me.id); this.racers = []; this.view = [];
    const L = m.grid.map((g, i) => { const r = new Racer(T, { x: g.x, z: g.z, id: i, name: i === me ? 'You' : g.name, isPlayer: i === me, stats: { ...m.stats }, look: g.look }); r.net = i; r.bot = g.bot; r.team = m.fmt === '2v2' ? g.team : null; return r; });
    this.player = L[me]; this.racers = [this.player, ...L.filter((_, i) => i !== me)]; for (const r of this.racers) this.addView(r);
    this.core = new RaceCore(T, [this.player]); this.tape = null; this.phase = 'wait'; this.camInit = false; this.net = { at: 0, me, fmt: m.fmt, hist: new Map(), rec: new Map(), eo: [0, 0, 0], buf: this.racers.map(() => null), delay: 160, fix: 0, big: 0, snaps: 0, heard: performance.now() }; Net.G = this; Net.off = Net.offT;
  },
  leaveNet() { this.net = null; if (Net.G === this) Net.G = null; },
  // countdown and clock both follow the server
  netPhase() {
    const N = this.net, left = N.at ? (N.at - Net.now()) / 1000 : 9; if (this.phase === 'wait' && left < 3.2) { this.phase = 'count'; this.cd = Math.min(3.2, left); }
    if (this.phase === 'count') { const a = Math.ceil(this.cd); this.cd = left; const b = Math.ceil(left); if (b < a && b >= 0) this.audio && this.audio.beep(b > 0 ? 0 : 1); if (left <= 0) { this.phase = 'race'; this.time = 0; if (left > -2) this.ui && this.ui.banner('Go'); } }
  },
  netStep(dt) {
    const N = this.net, P = this.player, c = this.core; if (this.phase !== 'race' && this.phase !== 'finish') { P.speed = 0; return; }
    Net.tune(dt); const target = Math.floor((Net.now() - N.at) / 1000 * 120); if (P.finT == null) this.time = Math.max(0, (Net.now() - N.at) / 1000);
    if (target - P.m.s > 150) { if (!(N.ask > performance.now())) { N.ask = performance.now() + 500; Net.send({ t: 'resync' }); } P.inp.dodge = P.inp.act = 0; P.inp.reset = false; }
    else {
      const [first, later] = this.latch(), k0 = Math.ceil(P.m.s / 2), out = []; let fresh = true, n = 0;
      while (P.m.s < target && n++ < 40) {
        if (P.m.s % 2 === 0) { const k = P.m.s / 2; this.cq = P.finT != null ? NOTHING : fresh ? first : later; if (fresh) this.lt = {}; fresh = false; N.hist.set(k, this.cq); N.hist.delete(k - 240); N.rec.delete(k - 240); if (P.finT == null) out.push(this.cq); }
        c.sub(P, this.cq); if (P.m.s % 2 === 0) this.remember(P);
      }
      if (N.early && N.early.r[N.me][0] <= P.m.s / 2) { const m = N.early; N.early = null; this.compare(m); }
      P.inp.dodge = P.inp.act = 0; P.inp.reset = false; if (out.length) Net.send({ t: 'i', k: k0, q: out });
    }
    const e = Math.exp(-9 * dt); for (let i = 0; i < 3; i++) N.eo[i] *= e;
    if (P.finT != null && this.phase === 'race') { this.phase = 'finish'; this.pt = 0; this.time = P.finT; const p = this.place(P); P.celebrate = p <= 3 ? 1 : 0; this.audio && this.audio.finish(p <= 3); this.ui && this.ui.banner('Finished'); } else if (P.finT == null && this.phase === 'finish') { this.phase = 'race'; P.celebrate = 0; }
    for (let i = 0; i < c.pt.length; i++) if (c.pt[i] > 0) c.pt[i] -= dt; this.remotes(dt);
  },
  // what I showed at each tick, to be compared with what the server says about it
  remember(P) { this.net.rec.set(P.m.s / 2, [P.c[0], P.c[1], P.c[2], P.v[0], P.v[1], P.v[2], P.state, P.bal, busy(i => P[ST_NUM[i]])]); },
  snapshot(m) {
    const N = this.net, P = this.player, a = m.r[N.me], t = Net.now(); if (!a || !N.at) return; N.snaps++; N.heard = performance.now(); for (const e of m.e || []) { P.ev(e.type, e); if (e.type === 'pick' && e.i >= 0) this.core.pt[e.i] = 14; }
    this.racers.forEach((r, i) => { if (!i) return; const q = m.r[r.net], B = N.buf[i], ts = N.at + q[0] * 1000 / 60; if (B && ts <= B.t) return; N.buf[i] = { t: ts, a: q, old: B, at: t }; N.delay = lerp(N.delay, clamp(t - ts, 0, 900), .04); });
    if (m.x) this.fxq.push(...m.x); this.shotsFrom(m, t); P.draft = a[19]; if (a[17] && P.finT == null) P.finT = a[17];
    // on the phone that runs the server the answer can be half a step early: wait until I have got there myself
    if (a[0] > P.m.s / 2 && a[0] - P.m.s / 2 < 4) { if (m.f) N.early = m; } else this.compare(m);
  },
  compare(m) {
    const N = this.net, P = this.player, a = m.r[N.me], k = a[0], cur = P.m.s / 2, rec = N.rec.get(k), err = rec ? Math.hypot(rec[0] - a[1], rec[1] - a[2], rec[2] - a[3]) : 99, F = m.f;
    if (!F) { if (err > .25 && !(N.ask > performance.now())) { N.ask = performance.now() + 250; Net.send({ t: 'resync' }); } return; }
    if (rec && err < .03 && Math.hypot(rec[3] - F[1][0], rec[4] - F[1][1], rec[5] - F[1][2]) < .08 && rec[6] === F[4][0] && Math.abs(rec[7] - F[3][NI.bal]) < 1.5 && rec[8] === busy(i => F[3][i])) return;
    // different: take the server's runner and play my presses since then on top of it
    const was = P.c.slice(), st = P.state, end = Math.max(k, Math.floor(cur)), odd = P.m.s % 2, ev = P.events; P.events = []; loadState(P, F); P.finT = a[17] || null; const draft = a[19];
    for (let i = k; i < end; i++) { P.draft = draft; this.core.tick(P, N.hist.get(i) || this.cq || NOTHING); this.remember(P); } if (odd && end > k) this.core.sub(P, N.hist.get(end) || this.cq || NOTHING);
    P.events = ev; if (P.state === 'fall' && st !== 'fall') { P.throwV = P.v.slice(); P.rag = null; P.ev('fall', { why: P.why, sp: P.speed }); }
    const d = [0, 1, 2].map(i => was[i] + N.eo[i] - P.c[i]), l = V.len(d); N.fix++; if (l > 1) N.big++; N.eo = l < 5 ? d : [0, 0, 0];
  },
  // everybody is drawn where he is now, not where he was when the message left: his last known movement is carried on along the
  // trail, and the mistake in it is spread over a few frames. So a grab or a shove looks connected on every phone
  ahead(q, t) {
    const T = this.track, a = q.a, k = clamp((t - q.t) / 1000, 0, .7), b = a[9], x = a[1], z = a[3], vx = a[4], vz = a[6], held = a[21] && a[21][4], m = held ? .8 : 1; if (b & 2) return [x, a[2], z, a[7]];
    if (b & 1) { const e = (1 - Math.exp(-1.6 * k)) / 1.6, X = x + vx * e, Z = z + vz * e; return [X, Math.max(T.ground(X, Z, a[2]) + .3, a[2] + a[5] * k - 4.9 * k * k), Z, a[7]]; }
    const Z = z + vz * k * m, s0 = T.at(T.S, z), X = T.at(T.X, Z) + (x - T.at(T.X, z)) + (vx - s0 * vz) * k * .7, g = T.ground(X, Z, a[2] - PH.hc + .5 + Math.abs(vz) * k * .5) + PH.hc, y = b & 4 ? Math.max(g, a[2] - .3 - Math.abs(vz) * k * 1.2) : Math.max(g, a[2] + a[5] * k - 4.9 * k * k); return [X, y, Z, a[7] + clamp(a[8], -1.5, 1.5) * k * .7];
  },
  remotes(dt) {
    const N = this.net, t = Net.now(), dec = Math.exp(-9 * dt); this.racers.forEach((r, i) => {
      if (!i) return; const Q = N.buf[i]; if (!Q) return; const p = this.ahead(Q, t), e = r.err || (r.err = [0, 0, 0, 0]);
      if (Q.old) { const o = this.ahead(Q.old, t); for (let k = 0; k < 3; k++) e[k] += o[k] - p[k]; e[3] = wrapPi(e[3] + o[3] - p[3]); if (Math.hypot(e[0], e[2]) > 7) e.fill(0); Q.old = null; } for (let k = 0; k < 4; k++) e[k] *= dec;
      const a = Q.a, on = clamp((t - Q.t) / 1000, 0, .7), b = a[9], F = a[21] || null, was = r.state, gr = r.ground, vy = r.v[1], sl = r.sliding, ro = r.rollT, dg = r.dodgeT, air = r.air, ac = r.act, tb = r.turbo;
      r.c = [p[0] + e[0], p[1] + e[1], p[2] + e[2]]; r.v = [a[4], a[5], a[6]]; r.speed = Math.hypot(a[4], a[6]); r.yaw = p[3] + e[3]; r.yr = a[8];
      r.state = b & 1 ? 'fall' : b & 2 ? 'up' : 'run'; r.ground = !!(b & 4); r.sliding = !!(b & 8); r.sprint = !!(b & 16); r.safe = b & 32 ? 1 : 0; r.away = !!(b & 64); r.inp.push = b & 256 ? -1 : 0; r.tuckT = b & 512 ? .2 : 0; r.off = !!(b & 1024); { const s = a[22]; if (r.state === 'fall') { r.fk = s | 0; r.tl = r.tf = 0; } else { const e = Math.exp(-6 * on); r.tl = damp(r.tl || 0, s ? s[0] * e : 0, 16, dt); r.tf = damp(r.tf || 0, s ? s[1] * e : 0, 16, dt); } } r.inp.steer = a[16];
      r.upT = r.state === 'up' ? Math.min(PH.up - .02, a[10] + on) : 0; r.rollT = r.state === 'run' ? Math.max(0, a[10] - on) : 0; r.dodgeT = Math.max(0, Math.abs(a[11]) - on); r.dodgeS = Math.sign(a[11]); r.vault = a[20] || null; r.vaultT = a[12] + on; r.air = r.ground ? 0 : a[13] + on; r.bal = a[14]; r.gu = a[15]; r.stumT = Math.max(0, a[18] - on); r.finT = a[17] || null; r.surf = this.track.floor(r.c[2], r.off); if (!r.ground && r.c[1] <= this.track.ground(r.c[0], r.c[2], r.c[1]) + PH.hc + .01 && r.v[1] < 0) r.ground = true;
      if (F) { r.actH = F[2]; const A = ACTS[F[0]]; r.actT = F[2] === 2 ? F[1] : F[1] + on; r.act = A && r.actT < A.dur ? F[0] : 0; r.tgt = F[3]; r.held = F[4]; r.heldBy = F[5]; r.holdT = F[6] + on; r.reT = Math.max(0, F[8] - on); r.reK = r.reT > 0 ? F[7] : 0; r.pod = F[9]; r.blind = Math.max(0, F[10] - on); r.turbo = Math.max(0, F[11] - on); r.item = F[12]; r.esc = F[13]; r.reD = F[14]; r.used = F[15]; } else { Fight.clear(r); }
      if (r.finT != null && !r.celebrate && this.place(r) === 1) r.celebrate = 1;
      // the server sends no footsteps or grunts: they follow from what the runner is seen to do
      if (r.state === 'fall' && was !== 'fall') { r.throwV = r.v.slice(); r.tumR = clamp(r.speed * .8, 2, 8); r.rag = null; r.ev('fall', { why: 'net', sp: r.speed }); } else if (r.state === 'up' && was === 'fall') r.ev('up');
      if (r.state === 'run' && was === 'run') { if (gr && !r.ground) { if (r.vault) r.ev('vault'); else if (r.v[1] > 1.5) r.ev('jump'); } else if (!gr && r.ground && air > .14 && r.rollT <= 0) r.ev('land', { vn: clamp(-vy, 0, 9) }); if (r.sliding && !sl) r.ev('slide'); if (r.rollT > ro + .1) r.ev('roll', { good: 1 }); if (r.dodgeT > dg + .1) r.ev('dodge'); if (r.act && r.act !== ac) r.ev('act', { a: r.act }); if (r.turbo > tb + .5) r.ev('turbo'); }
    });
    // two who are holding on to each other are drawn together
    for (const h of this.racers) { const v = (h.act === 2 || h.act === 3) && h.actH === 2 ? this.racers.find(r => r.id === h.tgt) : null, on = v && v.state === 'run'; h.lk = damp(h.lk || 0, on ? 1 : 0, 12, dt); if (!on) continue; const F = [Math.sin(v.yaw), Math.cos(v.yaw)], k = h.lk * .82, T = this.track, put = (r, x, z) => { const y = T.ground(x, z, r.c[1]) + PH.hc; r.c = [lerp(r.c[0], x, h.lk), lerp(r.c[1], y, h.lk), lerp(r.c[2], z, h.lk)]; }; if (h === this.player) put(v, h.c[0] + F[0] * .82, h.c[2] + F[1] * .82); else { put(h, v.c[0] - F[0] * .82, v.c[2] - F[1] * .82); h.yaw += wrapPi(v.yaw - h.yaw) * h.lk; } }
    this.shotsFly(dt);
  },
  // things in the air: the server says where they are, the phone lets them fly on
  shotsFrom(m, t) { const N = this.net, S = this.core.fight.shots, late = clamp((t - N.at) / 1000 - m.T / 60, 0, .5), L = []; for (const q of m.sh) { const o = S.find(s => s.id === q[0]), s = o || { id: q[0], k: q[1], a: 0, t: 0, e: [0, 0, 0] }, was = o ? o.p : null; s.k = q[1]; s.v = [q[5], q[6], q[7]]; s.rest = q[8]; s.p = q[8] ? [q[2], q[3], q[4]] : [q[2] + q[5] * late, q[3] + q[6] * late - 4.9 * late * late, q[4] + q[7] * late]; s.v[1] -= q[8] ? 0 : PH.g * late; s.p[1] = Math.max(s.p[1], this.track.h(s.p[0], s.p[2]) + ITEM[s.k].r * .7); if (was) for (let k = 0; k < 3; k++) s.p[k] = lerp(s.p[k], was[k], .5); L.push(s); } this.core.fight.shots = L; },
  shotsFly(dt) { for (const s of this.core.fight.shots) { if (s.rest) continue; s.t += dt; s.a += dt * (s.k === 2 ? 13 : 9); s.v[1] -= PH.g * dt; for (let k = 0; k < 3; k++) s.p[k] += s.v[k] * dt; const g = this.track.h(s.p[0], s.p[2]) + ITEM[s.k].r * .7; if (s.p[1] < g) { s.p[1] = g; s.v[1] = Math.abs(s.v[1]) * .3; } } },
});
