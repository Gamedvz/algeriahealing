'use strict';
// PLAYING TOGETHER THROUGH SUPABASE. No server of your own is needed. Everybody who opens "Play online" meets in one lobby (Realtime presence).
// Whoever makes a room runs it on his phone with the same code as the server (room.js). The others reach it directly, phone to phone (WebRTC);
// where a network forbids that, the same messages go through Supabase broadcasts at a lower rate. Nothing is written to a database.
// To use another Supabase project, change these two lines. The key is the public one, made to be shipped in apps.
const CLOUD = {
  get on() { return !!this.url; },          // empty address: switched off, everybody plays through a server of his own (Termux)
  url: '',
  key: '',
  page: '',                 // address of the web version, for invite links from the Android app, such as https://name.github.io/healing/
  stun: ['stun:stun.l.google.com:19302'], budget: 80,      // messages a second one room may send through Supabase
};
const cloudCode = n => { const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', b = crypto.getRandomValues(new Uint8Array(n)); return Array.from(b, v => A[v % 31]).join(''); };
const cloudName = n => String(n || '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);

// the few parts of the Realtime protocol that are needed: join, leave, broadcast, presence, heartbeat. Comes back by itself after a break
class Phoenix {
  constructor(o) { this.on = o; this.ch = new Map(); this.ref = 0; this.tries = 0; this.dead = false; this.dial(); }
  dial() {
    if (this.dead) return; const w = this.w = new WebSocket(CLOUD.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CLOUD.key) + '&vsn=1.0.0'), t = setTimeout(() => { if (w === this.w && w.readyState !== 1) w.close(); }, 9000);
    w.onopen = () => { if (w !== this.w) return; this.tries = 0; for (const c of this.ch.values()) this.enter(c); clearInterval(this.hb); this.hb = setInterval(() => { if (this.beat) return w.close(); this.beat = this.put('phoenix', 'heartbeat', {}); }, 20000); this.beat = null; };
    w.onmessage = e => { if (w !== this.w) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.got(m); };
    w.onclose = () => { clearTimeout(t); if (w !== this.w) return; clearInterval(this.hb); for (const c of this.ch.values()) c.up = false; if (this.dead) return; this.on.lost(++this.tries); this.rt = setTimeout(() => this.dial(), Math.min(8000, 500 * 1.7 ** this.tries)); };
  }
  get up() { return this.w && this.w.readyState === 1; }
  put(topic, event, payload, jr) { const ref = String(++this.ref); if (this.up) this.w.send(JSON.stringify({ topic, event, payload, ref, join_ref: event === 'phx_join' ? ref : jr || null })); return ref; }
  // h: {name of a broadcast: f}, plus ready() and here(list) for presence
  join(name, h, key) { const topic = 'realtime:aih-' + name, c = { topic, h, key, up: false, here: new Map(), out: [] }; this.leave(name); this.ch.set(topic, c); if (this.up) this.enter(c); return c; }
  enter(c) { c.here.clear(); c.jr = this.put(c.topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: c.key || '', enabled: !!c.key }, postgres_changes: [], private: false } }, null); }
  leave(name) { const topic = 'realtime:aih-' + name, c = this.ch.get(topic); if (!c) return; this.put(topic, 'phx_leave', {}, c.jr); this.ch.delete(topic); }
  cast(name, event, payload) { const c = this.ch.get('realtime:aih-' + name); if (!c) return false; if (!c.up) { if (c.out.length < 20) c.out.push([event, payload]); return false; } this.put(c.topic, 'broadcast', { type: 'broadcast', event, payload }, c.jr); return true; }
  track(name, v) { const c = this.ch.get('realtime:aih-' + name); if (!c) return; c.mine = v; if (c.up) this.put(c.topic, 'presence', { type: 'presence', event: 'track', payload: v }, c.jr); }
  got(m) {
    if (m.topic === 'phoenix') { this.beat = null; return; } const c = this.ch.get(m.topic), p = m.payload || {}; if (!c) return;
    if (m.event === 'phx_reply' && m.ref === c.jr) { if (p.status !== 'ok') return this.on.refused(JSON.stringify(p.response || '').slice(0, 160)); c.up = true; if (c.mine) this.track(c.topic.slice(13), c.mine); for (const [e, q] of c.out.splice(0)) this.cast(c.topic.slice(13), e, q); c.h.ready && c.h.ready(); }
    else if (m.event === 'broadcast') { const f = Object.prototype.hasOwnProperty.call(c.h, p.event) && c.h[p.event]; if (f) f(p.payload || {}); }
    else if (m.event === 'presence_state' || m.event === 'presence_diff') { const add = m.event === 'presence_state' ? p : p.joins || {}, del = m.event === 'presence_diff' ? p.leaves || {} : {}; if (m.event === 'presence_state') c.here.clear(); for (const k in del) { const gone = new Set((del[k].metas || []).map(q => q.phx_ref)), l = (c.here.get(k) || []).filter(q => !gone.has(q.phx_ref)); l.length ? c.here.set(k, l) : c.here.delete(k); } for (const k in add) c.here.set(k, (c.here.get(k) || []).concat(add[k].metas || []).slice(-3)); c.h.here && c.h.here([...c.here].map(([k, l]) => ({ ...l[l.length - 1], key: k }))); }
    else if (m.event === 'phx_error' || m.event === 'phx_close') { if (m.join_ref && m.join_ref !== c.jr) return; c.up = false; setTimeout(() => { if (this.ch.get(c.topic) === c && this.up && !c.up) this.enter(c); }, 1500); }
  }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.hb); const w = this.w; this.w = null; if (w) try { w.close(); } catch (e) { /* closed already */ } }
}

// one line between two phones: direct when possible, through Supabase otherwise. Big messages are cut into parts
class Wire {
  constructor(ph, topic, host, on) {
    Object.assign(this, { ph, topic, host, on, dc: null, rate: 10, t: 0, hold: null, seen: performance.now(), parts: new Map(), n: 0, ice: [] });
    ph.join(topic, { ready: () => on.ready && on.ready(), m: p => { if (p.h !== this.host) this.take(p); }, rtc: p => { if (p.h !== this.host) this.signal(p).catch(() => { /* stays on broadcasts */ }); } });
  }
  get direct() { return !!(this.dc && this.dc.readyState === 'open'); }
  peer() {
    if (this.pc || typeof RTCPeerConnection === 'undefined') return this.pc; const pc = this.pc = new RTCPeerConnection({ iceServers: CLOUD.stun.length ? [{ urls: CLOUD.stun }] : [] }); pc.onicecandidate = e => { if (e.candidate) this.ph.cast(this.topic, 'rtc', { h: this.host, c: e.candidate.toJSON() }); };
    pc.ondatachannel = e => this.pipe(e.channel); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.dc = null; pc.close(); } }; return pc;
  }
  pipe(dc) { dc.onopen = () => { this.dc = dc; this.on.direct && this.on.direct(); }; dc.onclose = () => { if (this.dc === dc) this.dc = null; }; dc.onmessage = e => { let p; try { p = JSON.parse(e.data); } catch (x) { return; } this.take(p); }; }
  async offer() { const pc = this.peer(); if (!pc) return; this.pipe(pc.createDataChannel('race')); await pc.setLocalDescription(await pc.createOffer()); this.ph.cast(this.topic, 'rtc', { h: this.host, s: pc.localDescription.toJSON() }); }
  async signal(p) { const pc = this.peer(); if (!pc) return; if (p.s) { await pc.setRemoteDescription(p.s); for (const c of this.ice.splice(0)) await pc.addIceCandidate(c); if (p.s.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.ph.cast(this.topic, 'rtc', { h: this.host, s: pc.localDescription.toJSON() }); } } else if (p.c) { if (pc.remoteDescription) await pc.addIceCandidate(p.c); else this.ice.push(p.c); } }
  take(p) { this.seen = performance.now(); if (p.i != null) { let a = this.parts.get(p.i); if (!a) { this.parts.set(p.i, a = []); if (this.parts.size > 4) this.parts.delete(this.parts.keys().next().value); } a[p.k] = p.d; if (Object.keys(a).length < p.of) return; this.parts.delete(p.i); try { this.on.msg(JSON.parse(a.join(''))); } catch (e) { /* damaged */ } return; } if (p.m) this.on.msg(p.m); }
  raw(m) { const s = JSON.stringify({ h: this.host, m }); if (this.direct) { if (this.dc.bufferedAmount > 3e5 && m.t === 's') return false; if (s.length < 15000) { this.dc.send(s); return true; } const d = JSON.stringify(m), n = Math.ceil(d.length / 7000), i = ++this.n; for (let k = 0; k < n; k++) this.dc.send(JSON.stringify({ h: this.host, i, k, of: n, d: d.slice(k * 7000, k * 7000 + 7000) })); return true; } return this.ph.cast(this.topic, 'm', { h: this.host, m }); }
  // through Supabase the two streams of a race are thinned out; nothing that happened in between is lost
  send(m) {
    if (this.direct || m.t !== 's' && m.t !== 'i') { this.flush(); return this.raw(m); } const t = performance.now(), h = this.hold;
    if (h) { if (m.t === 's') { if (h.x) m.x = h.x.concat(m.x || []).slice(-60); if (h.e) m.e = h.e.concat(m.e || []); if (h.f && !m.f) this.on.full && this.on.full(); } else if (h.k + h.q.length === m.k) m = { t: 'i', k: h.k, q: h.q.concat(m.q).slice(0, 40) }; else this.raw(h); }
    if (t - this.t < 1000 / this.rate && !(m.t === 'i' && m.q.length > 38)) { this.hold = m; return true; } this.t = t; this.hold = null; return this.raw(m);
  }
  flush() { const h = this.hold; this.hold = null; if (h && h.t === 'i') this.raw(h); }
  close() { if (this.dc) try { this.dc.close(); } catch (e) { /* closed */ } if (this.pc) this.pc.close(); this.dc = this.pc = null; this.ph.leave(this.topic); }
}

// somebody in my room, seen from my phone
class CloudClient { constructor(p, look, send) { this.p = p; this.look = look; this.room = null; this.open = true; this.out = send; } send(o) { if (this.open) this.out(o); } err(m) { this.send({ t: 'err', m }); } }

// looks like a WebSocket to net.js, and answers like the server
class CloudSock {
  constructor() {
    this.readyState = 0; this.wires = new Map(); this.host = null; this.wire = null; this.here = []; const S = Save.d, N = S.net = S.net && S.net.id ? S.net : { id: cloudCode(6), key: cloudCode(20), races: 0, wins: 0, points: 0 }; Save.put(); this.id = N.id; this.name = 'Runner ' + this.id.slice(0, 3); this.look = Save.look();
    try { this.ph = new Phoenix({ lost: n => { if (this.readyState === 0 && n > 2 || n > 6 && !this.room && !this.wire) this.close(); }, refused: w => { Net.why = 'The meeting place refused the connection. ' + w; Net.want = false; this.close(); } }); } catch (e) { setTimeout(() => this.close(), 0); return; }
    this.ph.join('lobby', { ready: () => { if (this.readyState) return; this.readyState = 1; this.onopen && this.onopen(); this.up({ t: 'hi', sid: 'cloud', v: NETV }); }, here: l => { this.here = l.filter(q => q && typeof q.key === 'string' && q.v === NETV); this.people(); }, inv: p => { if (p.to === this.id && !this.busy) this.up({ t: 'invite', code: String(p.code).slice(0, 5), from: cloudName(p.from), track: String(p.track), fmt: String(p.fmt) }); } }, this.id);
    this.iv = setInterval(() => this.watch(), 1000);
  }
  get busy() { return !!(this.wire || this.room && this.room.phase !== 'lobby'); }
  up(m) { setTimeout(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(m) }); }, 0); }
  card() { const N = Save.d.net; return { id: this.id, name: this.name, races: N.races, wins: N.wins, points: N.points }; }
  // what the others see of me in the lobby: my name, and my room when it is open
  shout() { clearTimeout(this.sh); this.sh = setTimeout(() => { const r = this.room, o = r && r.open && r.phase === 'lobby' && r.seats.length < r.max; const v = { v: NETV, n: this.name, s: this.wire || r ? (r ? r.phase === 'lobby' : !(Net.G && Net.G.net)) ? 'in a room' : 'racing' : 'online', ...(o ? { r: { c: r.code, t: r.track, f: r.fmt, n: r.seats.filter(q => !q.bot).length, m: r.max, a: r.auto ? 1 : 0 } } : {}) }, k = JSON.stringify(v); if (k !== this.shK) { this.shK = k; this.ph.track('lobby', v); } }, 250); }
  people() { this.up({ t: 'friends', list: this.here.filter(q => q.key !== this.id).slice(0, 60).map(q => ({ id: q.key.slice(0, 8), name: cloudName(q.n) || 'Runner', status: ['online', 'in a room', 'racing'].includes(q.s) ? q.s : 'online', wins: 0 })), asks: [] }); this.rooms(); }
  list() { return this.here.filter(q => q.key !== this.id && q.r && typeof q.r === 'object' && /^[0-9A-Z]{5}$/.test(q.r.c) && FMT[q.r.f] && q.r.n < q.r.m).map(q => ({ code: q.r.c, track: String(q.r.t), fmt: q.r.f, n: q.r.n | 0, max: q.r.m | 0, auto: !!q.r.a, host: cloudName(q.n) })).slice(0, 12); }
  rooms() { this.up({ t: 'rooms', list: this.list() }); }
  send(s) { const m = JSON.parse(s), f = Object.prototype.hasOwnProperty.call(CLOUD_H, m.t) && CLOUD_H[m.t]; if (f) return f(this, m); if (this.wire) this.wire.send(m); else if (this.room) this.hear(this.host, m); }
  // ----- my phone runs the room -----
  hear(c, m) { const f = typeof m.t === 'string' && Object.prototype.hasOwnProperty.call(CLOUD_R, m.t) && CLOUD_R[m.t]; if (f && this.room) try { f(this, this.room, c, m); } catch (e) { console.warn('room', m.t, e); } this.shout(); }
  open(o) {
    const code = cloudCode(5), IO = Room.io; IO.rooms = new Map(); IO.track = cloudTrack; IO.log = () => {}; IO.save = () => {}; this.room = new Room(code); IO.rooms.set(code, this.room); this.host = new CloudClient({ ...this.card(), tag: this.id, id: this.id, friends: [], asks: [] }, safeLook(this.look), m => this.mine(m)); this.room.set(o); this.room.add(this.host);
    this.ph.join('r-' + code, { ask: p => this.asked(p) }); clearInterval(this.st); this.st = setInterval(() => this.step(), 8); this.shout();
  }
  step() { const r = this.room; if (!r) return; const was = r.phase; try { r.step(); } catch (e) { console.warn('race stopped', e); r.phase = 'lobby'; r.seats = r.seats.filter(s => !s.bot); r.seats.forEach(s => { s.r = null; s.ready = false; }); r.send({ t: 'err', m: 'The race had to stop' }); r.send({ t: 'abort' }); r.tell(); } if (r.phase !== was) this.shout(); }
  asked(p) {
    const r = this.room; if (!r || typeof p.w !== 'string' || !/^[0-9A-Z]{12}$/.test(p.w) || typeof p.id !== 'string' || !/^[0-9A-Z]{6}$/.test(p.id) || this.wires.has(p.w) || this.wires.size > 12) return; const old = r.seats.find(s => !s.bot && s.p.id === p.id); let c; const W = new Wire(this.ph, 'w-' + p.w, 1, { msg: m => { if (m && m.t === 'ping') return W.send({ t: 'pong', c: m.c, s: performance.now() }); if (m && c) this.hear(c, m); }, full: () => { const s = c && r.seat(c); if (s) s.full = true; }, direct: () => this.pace() }); this.wires.set(p.w, W); W.c = c = new CloudClient(old ? old.p : { id: p.id, tag: p.id, key: String(p.key), name: cloudName(p.n) || 'Runner', friends: [], asks: [], races: p.a | 0, wins: p.b | 0, points: p.d | 0 }, safeLook(p.look), m => W.send(m));
    const no = m => { W.send({ t: 'no', m }); setTimeout(() => this.cut(W), 2500); }; if (p.v !== NETV) return no('You and your friend have different versions of the game'); if (old && (old.p.key !== String(p.key) || old.gone)) return no('This player is already in the room');
    if (old) { if (old.c) for (const w of this.wires.values()) if (w.c === old.c) this.cut(w); r.back(c); if (!old.c) return no('That race has already started'); } else if (r.phase !== 'lobby') return no('That race has already started'); else if (r.seats.length >= r.max) return no('That room is full'); else r.add(c); W.send({ t: 'in' }); this.pace(); W.offer().catch(() => { /* broadcasts do it */ }); this.shout();
  }
  // how often each line may use Supabase: the direct ones do not need it
  pace() { const L = [...this.wires.values()].filter(w => !w.direct), k = clamp(CLOUD.budget / 4 / Math.max(1, L.length), 3, 10); for (const w of this.wires.values()) { w.rate = k; if (w.told !== k) { w.told = k; w.send({ t: 'rate', k }); } } }
  cut(w) { for (const [k, q] of this.wires) if (q === w) this.wires.delete(k); if (w.c) w.c.open = false; w.close(); this.pace(); }
  mine(m) { if (m.t === 'me') this.won(m.me); this.up(m); if (m.t === 'left') this.shut(); }
  won(c) { const N = Save.d.net; for (const k of ['races', 'wins', 'points']) if (Number.isInteger(c[k])) N[k] = clamp(c[k], N[k], N[k] + 60); Save.put(); }
  shut() { const r = this.room; if (r) { r.phase = 'closed'; for (const w of [...this.wires.values()]) { w.send({ t: 'bye' }); if (w.c) w.c.open = false; setTimeout(() => w.close(), 700); } this.ph.leave('r-' + r.code); } this.wires.clear(); clearInterval(this.st); this.room = this.host = null; this.shout(); }
  // ----- somebody else's phone runs it -----
  enter(code) {
    code = String(code || '').toUpperCase().trim(); if (!/^[0-9A-Z]{5}$/.test(code)) return this.up({ t: 'err', m: 'There is no room with that code' }); if (this.room && this.room.code === code) return; if (this.room) { this.room.leave(this.host); } this.quit(); const w = cloudCode(12), N = Save.d.net; this.up({ t: 'note', m: 'Looking for the room' });
    const W = this.wire = new Wire(this.ph, 'w-' + w, 0, { msg: m => this.told(W, m), ready: () => { if (W.asked) return; W.asked = 1; this.ph.join('r-' + code, {}); this.ph.cast('r-' + code, 'ask', { w, id: this.id, key: N.key, n: this.name, look: this.look, v: NETV, a: N.races, b: N.wins, d: N.points }); } }); W.code = code; W.t0 = performance.now(); Net.pings = [];
  }
  told(W, m) {
    if (W !== this.wire || !m || typeof m.t !== 'string') return; if (m.t === 'in') { W.in = 1; this.ph.leave('r-' + W.code); Net.pings = []; Net.ping(); return this.shout(); } if (m.t === 'no') { this.quit(); return this.up({ t: 'err', m: String(m.m).slice(0, 120) }); } if (m.t === 'rate') { W.rate = clamp(+m.k || 5, 2, 10); return; } if (m.t === 'bye') return this.lost('The host closed the room');
    if (m.t === 'me') this.won(m.me); if (['hi', 'welcome', 'friends', 'rooms', 'invite', 'voice', 'keep', 'iam', 'old', 'pub'].includes(m.t)) return; this.up(m); if (m.t === 'left') this.quit(); else this.shout();
  }
  quit() { const W = this.wire; if (!W) return; this.wire = null; this.ph.leave('r-' + W.code); setTimeout(() => W.close(), 500); Net.pings = []; Net.offT = 0; this.shout(); }
  lost(m) { const race = Net.G && Net.G.net; this.quit(); if (race) this.up({ t: 'abort' }); this.up({ t: 'left' }); this.up({ t: 'err', m }); }
  watch() {
    // waiting alone while others gather somewhere else: go to them. Of two who wait alone, one goes
    { const r = this.room; if (r && r.auto && r.open && r.phase === 'lobby' && r.seats.length === 1) { const o = this.list().filter(q => q.auto && (q.n > 1 || q.code < r.code)).sort((a, b) => b.n - a.n)[0]; if (o && (this.lone = (this.lone || 0) + 1) > 3) { this.lone = 0; this.enter(o.code); } } else this.lone = 0; }
    const t = performance.now(), W = this.wire; if (W && !W.in && t - W.t0 > 8000) { this.quit(); this.up({ t: 'err', m: 'There is no room with that code' }); } else if (W && W.in && t - W.seen > 12000) this.lost('The connection to the host is gone');
    for (const w of [...this.wires.values()]) if (t - w.seen > 9000 && w.c) { const c = w.c; this.cut(w); if (c.room && this.room) c.room.drop(c); this.shout(); }
  }
  close() { if (this.readyState === 3) return; if (this.room) this.room.leave(this.host); this.shut(); this.quit(); this.readyState = 3; clearInterval(this.iv); clearTimeout(this.sh); const p = this.ph; if (p) setTimeout(() => p.close(), 800); setTimeout(() => this.onclose && this.onclose(), 0); }
}
// the course of the race is shared between the room and the picture on the host's phone
const cloudTrack = (id, cond) => { const d = TRACKS.find(t => t.id === id), G = window.app && app.game; cond = d.cond.includes(cond) ? cond : d.cond[0]; if (G && G.track && G.track.def.id === id && G.track.cond === cond) return G.track; return CLOUD.ready = new Track(d, cond); };
// what I ask for in the lobby
const CLOUD_H = {
  ping(s, m) { if (s.wire && s.wire.in) s.wire.send(m); else s.up({ t: 'pong', c: m.c, s: performance.now() }); }, who() {},
  hello(s, m) { s.name = cloudName(m.name) || s.name; s.look = m.look; s.up({ t: 'welcome', me: s.card(), pub: '' }); s.shout(); },
  name(s, m) { const n = cloudName(m.name); if (n.length < 2) return s.up({ t: 'err', m: 'Use 2 to 14 letters or numbers' }); s.name = n; if (s.host) { s.host.p.name = n; s.room.tell(); } s.up({ t: 'me', me: s.card() }); s.shout(); },
  look(s, m) { s.look = m.look; if (s.wire) s.wire.send(m); else if (s.room) s.hear(s.host, m); },
  rnew(s, m) { if (s.room) s.room.leave(s.host); s.quit(); s.shut(); s.open(m); }, rjoin(s, m) { s.enter(m.code); }, rlist(s) { s.rooms(); },
  // one touch: into the first open room, or a new open one where AI runners fill the free places
  rquick(s, m) { const L = s.list().filter(r => r.fmt === 'ffa').sort((a, b) => b.auto - a.auto || b.n - a.n); if (L.length) return s.enter(L[0].code); CLOUD_H.rnew(s, { fmt: 'ffa', track: m.track, open: true, ai: true, auto: true }); s.up({ t: 'note', m: 'You are the first. Others who play with people come here' }); },
  rleave(s) { if (s.wire) { s.wire.send({ t: 'rleave' }); s.quit(); s.up({ t: 'left' }); } else if (s.room) s.room.leave(s.host); },
  rinvite(s, m) { const r = Net.room; if (!r) return; s.ph.cast('lobby', 'inv', { to: String(m.tag), code: r.code, from: s.name, track: r.track, fmt: r.fmt }); s.up({ t: 'note', m: 'Invitation sent' }); },
};
// what a player in my room may ask for: the same rules as on the server
const CLOUD_R = {
  look(s, r, c, m) { c.look = safeLook(m.look); const q = r.seat(c); if (q && r.phase === 'lobby') { q.look = c.look; r.tell(); } }, rset(s, r, c, m) { if (r.phase === 'lobby' && r.seats[0].p === c.p) { r.set(m); r.tell(); } }, rready(s, r, c, m) { const q = r.seat(c); if (q && r.phase === 'lobby') { q.ready = !!m.on; r.tell(); } }, rteam(s, r, c) { const q = r.seat(c); if (q && r.fmt === '2v2' && r.phase === 'lobby') { q.team = 1 - q.team; r.tell(); } },
  rleave(s, r, c) { r.leave(c); for (const w of [...s.wires.values()]) if (w.c === c) setTimeout(() => s.cut(w), 600); }, rgo(s, r, c) { if (r.seats[0].p === c.p) r.go(c); }, loaded(s, r, c) { const q = r.seat(c); if (q) { q.loaded = true; r.check(); } }, i(s, r, c, m) { r.input(c, m); }, resync(s, r, c) { const q = r.seat(c); if (q) q.full = true; },
  say(s, r, c, m) { const q = r.seat(c), t = performance.now(); if (!q || r.phase !== 'race' || !q.r || !Number.isInteger(m.k) || m.k < 1 || m.k > 5 || r.clean && m.k !== 5 || c.sayT > t - 1400) return; c.sayT = t; (r.fx = r.fx || []).push({ t: 'say', a: r.seats.indexOf(q), k: m.k }); },
};
