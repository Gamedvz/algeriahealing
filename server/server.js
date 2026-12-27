#!/usr/bin/env node
'use strict';
/* SCREEFALL MULTIPLAYER SERVER. Needs only Node.js 18 or newer:  node server/server.js [port]
   To let friends join from anywhere:  node server/server.js --online
   It runs the same physics files as the game. Phones send button presses; this program moves every runner,
   decides contacts, falls, pickups and finishing times, and runs leaderboard tapes again before accepting them. */
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), v8 = require('v8'), zlib = require('zlib');
const ARGS = process.argv.slice(2), ONLINE = ARGS.includes('--online'), PORT = +(ARGS.find(a => /^\d+$/.test(a)) || process.env.PORT || 8080), DATA = process.env.DATA || path.join(__dirname, 'data.json'), GAME = [path.join(__dirname, '..', 'game'), path.join(__dirname, '..')].find(d => fs.existsSync(path.join(d, 'js', 'room.js')));
// test only: extra delay in ms each way, and the share of lost packets (a lost one arrives late, and everything behind it waits)
const LAG = +process.env.LAG || 0, JIT = +process.env.JITTER || 0, LOSS = +process.env.LOSS || 0, SLOW = LAG || JIT || LOSS, wire = () => LAG + Math.random() * JIT + (Math.random() < LOSS ? 200 + LAG * 2 : 0);
class Slow { constructor() { this.q = []; this.last = 0; } put(f) { this.last = Math.max(this.last, now() + wire()); this.q.push([this.last, f]); if (this.q.length === 1) this.run(); } run() { setTimeout(() => { while (this.q.length && this.q[0][0] <= now() + .5) this.q.shift()[1](); if (this.q.length) this.run(); }, Math.max(0, this.q[0][0] - now())); } }
global.window = global; global.localStorage = { getItem: () => null, setItem() {} };
const CODE = ['core', 'track', 'meshes', 'world', 'dress', 'cities', 'maps', 'course', 'goals', 'fight', 'physics', 'anim', 'runner', 'sim', 'ai', 'data', 'room'].map(f => fs.readFileSync(path.join(GAME, 'js', f + '.js'), 'utf8').replace(/^'use strict';/, '')).join('\n'); vm.runInThisContext(CODE + `
;globalThis.S = { TRACKS: TRACKS.filter(t => t.run), Track, Racer, RaceCore, Runner_AI, TapeCheck, calcStats, validInput, validTape, packInput, once, NOTHING, saveState, PH, RUNNERS, SHOES, OUTFITS, KITS, CAPS, SHORTS, RIVALS, NETV, TICK, Room, safeLook };`, { filename: 'game' });
const S = global.S, log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), now = () => performance.now(), code = n => { const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let s = ''; for (const b of crypto.randomBytes(n)) s += A[b % 31]; return s; }, hash = s => crypto.createHash('sha256').update(s).digest('hex');

// ---------- storage ----------
let db = { players: {}, boards: {}, weeks: {} }, pub = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, ''); try { db = Object.assign(db, JSON.parse(fs.readFileSync(DATA, 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') { log('data file unreadable, keeping a copy', e.message); try { fs.copyFileSync(DATA, DATA + '.bad'); } catch (x) { /* nothing to keep */ } } }
// Free hosts wipe their disk when they sleep. So each phone also keeps its own profile, signed with this key, and brings it back
const KEY = process.env.PROFILE_KEY || db.key || (db.key = crypto.randomBytes(32).toString('hex')), sign = s => crypto.createHmac('sha256', KEY).update(s).digest('hex');
// a quick tunnel gets a new address at every start, so phones know a server by SID, and it proves that it is the same one before they send their secret
const SID = hash('sid|' + KEY).slice(0, 16), proof = k => sign('proof|' + k);
const keep = p => { const s = JSON.stringify([p.id, p.hash, p.tag, p.name, p.friends.slice(0, 400), p.races, p.wins, p.points, p.made]); return { s, h: sign(s) }; };
function restore(k, id) { try { if (!k || typeof k.s !== 'string' || typeof k.h !== 'string' || k.h.length !== 64 || !crypto.timingSafeEqual(Buffer.from(k.h), Buffer.from(sign(k.s)))) return null; const [i, h, tag, name, friends, races, wins, points, made] = JSON.parse(k.s); if (i !== id || byTag(tag)) return null; return { id: i, hash: h, tag, name, friends, asks: [], races, wins, points, made }; } catch (e) { return null; } }
let dirty = false; const flush = () => { if (!dirty) return; dirty = false; try { fs.writeFileSync(DATA + '.tmp', JSON.stringify(db)); fs.renameSync(DATA + '.tmp', DATA); } catch (e) { log('could not save', e.message); } }; setInterval(flush, 3000).unref(); const save = () => { dirty = true; };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { flush(); process.exit(0); });

// ---------- your own voices ----------
// files 1 to 5 in the folder voices (1.mp3, 2.m4a, 3.ogg, 4.wav ...) replace the five phrases for everybody who connects
const VOICES = path.join(__dirname, '..', 'voices'), voices = () => { const L = []; try { for (const f of fs.readdirSync(VOICES)) { const m = /^([1-5])\.(mp3|m4a|aac|ogg|opus|wav|webm|3gp|amr)$/i.exec(f); if (!m) continue; const d = fs.readFileSync(path.join(VOICES, f)); if (d.length > 400000) { log('voices/' + f + ' is too long. Keep it under 400 KB, about 3 seconds'); continue; } L.push([+m[1], d.toString('base64')]); } } catch (e) { /* no folder, no voices */ } return L; };

// ---------- courses: built once and shared by all rooms ----------
const tracks = new Map(), bare = T => { T.trees = T.tufts = T.bush = T.pebbles = T.rocks = T.crowd = T.flora = []; return T; };
function track(id, cond) { const d = S.TRACKS.find(t => t.id === id); if (!d) return null; cond = d.cond.includes(cond) ? cond : d.cond[0]; const k = id + '|' + cond; let T = tracks.get(k); if (!T) tracks.set(k, T = bare(new S.Track(d, cond))); return T; }
// a small free host has a tenth of a processor and would stand still for seconds while it builds a course. "node server/server.js --prepare" builds all of them beforehand
// and stores them in courses.bin. The file is used only by the same game files and the same Node.js that made it
const COURSES = path.join(__dirname, 'courses.bin'), MARK = hash(process.version + CODE);
function prepare() { const L = []; for (const d of S.TRACKS) for (const c of d.cond) L.push([d.id, c, Object.fromEntries(Object.entries(track(d.id, c)).filter(([k, v]) => k !== 'def' && typeof v !== 'function'))]); fs.writeFileSync(COURSES, v8.serialize([MARK, L.map(q => [q[0], q[1], v8.serialize(q[2])])])); log(L.length + ' courses prepared'); }
if (ARGS.includes('--prepare')) { prepare(); process.exit(0); }
try { const [m, L] = v8.deserialize(fs.readFileSync(COURSES)); if (m !== MARK) log('courses.bin belongs to another version, building the courses again'); else { for (const [id, c, b] of L) { const d = S.TRACKS.find(t => t.id === id); tracks.set(id + '|' + c, Object.assign(Object.create(S.Track.prototype), v8.deserialize(b), { def: d })); } log(L.length + ' courses ready'); } } catch (e) { if (e.code !== 'ENOENT') log('courses.bin', e.message); }

// ---------- a small WebSocket layer ----------
// messages are compressed when the other side can (permessage-deflate, every message by itself). A message for a whole room is packed once
let pk = null, sent = 0; const ZTAIL = Buffer.from([0, 0, 255, 255]);
function packed(o) { if (!pk || pk.o !== o) { const p = Buffer.from(JSON.stringify(o)); pk = { o, p, z: null }; } return pk; }
const deflate = p => zlib.deflateRawSync(p, { level: 6, finishFlush: zlib.constants.Z_SYNC_FLUSH }).subarray(0, -4), inflate = p => zlib.inflateRawSync(Buffer.concat([p, ZTAIL]), { maxOutputLength: 1.5e6, finishFlush: zlib.constants.Z_SYNC_FLUSH });
class Sock {
  constructor(s, zip) { this.zip = zip; this.z = false; this.s = s; this.buf = Buffer.alloc(0); this.parts = []; this.open = true; this.alive = now(); this.bytes = 0; s.setNoDelay(true); s.on('data', d => { this.alive = now(); this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; if (this.buf.length > 1.6e6) return this.kill(); try { this.read(); } catch (e) { this.kill(); } }); for (const e of ['close', 'error', 'end']) s.on(e, () => this.kill()); }
  read() {
    for (;;) { const b = this.buf; if (b.length < 2) return; const op = b[0] & 15, fin = b[0] & 128; if (!(b[1] & 128)) return this.kill(); let n = b[1] & 127, o = 2; if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; } else if (n === 127) { if (b.length < 10) return; n = Number(b.readBigUInt64BE(2)); o = 10; } if (n > 1.5e6) return this.kill(); if (b.length < o + 4 + n) return;
      const m = b.subarray(o, o + 4), p = Buffer.from(b.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= m[i & 3]; this.buf = b.subarray(o + 4 + n); if (op === 8) return this.kill(); if (op === 9) { this.raw(10, p); continue; } if (op === 10) continue; if (op) this.z = this.zip && !!(b[0] & 64);
      this.parts.push(p); if (this.parts.reduce((a, q) => a + q.length, 0) > 1.5e6) return this.kill(); if (fin) { let q = Buffer.concat(this.parts); this.parts = []; if (this.z) q = inflate(q); const t = q.toString('utf8'); if (SLOW) (this.qi = this.qi || new Slow()).put(() => this.open && this.onmsg(t)); else this.onmsg(t); } }
  }
  raw(op, p) { if (!this.open) return; const n = p.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : (() => { const q = Buffer.alloc(10); q[0] = 128 | op; q[1] = 127; q.writeBigUInt64BE(BigInt(n), 2); return q; })(); this.bytes += n + h.length; sent += n + h.length; this.s.write(Buffer.concat([h, p])); }
  send(o) { if (!this.open) return; if (this.s.writableLength > 4e5 && o.t === 's') return; const k = packed(o), z = this.zip && k.p.length > 180, p = z ? k.z || (k.z = deflate(k.p)) : k.p, op = z ? 65 : 1; if (SLOW) (this.qo = this.qo || new Slow()).put(() => this.raw(op, p)); else this.raw(op, p); }
  kill() { if (!this.open) return; this.open = false; try { this.s.destroy(); } catch (e) { /* already closed */ } this.onclose && this.onclose(); }
}

// ---------- players and friends ----------
const online = new Map();         // player id -> client
const clean = n => String(n || '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const card = p => ({ id: p.tag, name: p.name, races: p.races, wins: p.wins, points: p.points });
const byTag = t => db.players[Object.keys(db.players).find(k => db.players[k].tag === String(t).toUpperCase())];
function status(p) { const c = online.get(p.id); if (!c || !c.sock.open) return 'offline'; const r = c.room; return r ? (r.phase === 'lobby' ? 'in a room' : 'racing') : 'online'; }
function friends(c) { const p = c.p; c.send({ t: 'keep', keep: keep(p) }); const f = t => { const q = byTag(t); return q ? { ...card(q), status: status(q) } : null; }; c.send({ t: 'friends', list: p.friends.map(f).filter(Boolean), asks: p.asks.map(f).filter(Boolean) }); }
const tellFriends = p => { for (const t of p.friends) { const q = byTag(t), c = q && online.get(q.id); if (c) friends(c); } };
const look = S.safeLook;

class Client {
  constructor(sock) { this.sock = sock; this.p = null; this.room = null; this.tok = 60; this.tt = now(); this.join = []; sock.onmsg = m => this.msg(m); sock.onclose = () => this.gone(); setTimeout(() => { if (!this.p) sock.kill(); }, 10000 + LAG * 4).unref(); this.send({ t: 'hi', sid: SID, v: S.NETV }); }
  get open() { return this.sock.open; } send(o) { this.sock.send(o); } err(m) { this.send({ t: 'err', m }); }
  msg(text) {
    const t = now(); this.tok = Math.min(120, this.tok + (t - this.tt) * .09); this.tt = t; if (--this.tok < 0) { this.err('Too many messages'); return this.sock.kill(); }
    let m; try { m = JSON.parse(text); } catch (e) { return this.sock.kill(); } if (!m || typeof m.t !== 'string' || (text.length > 9000 && m.t !== 'run')) return; if (!this.p && !['hello', 'ping', 'who'].includes(m.t)) return;
    const f = Object.prototype.hasOwnProperty.call(H, m.t) && H[m.t]; if (f) try { f(this, m); } catch (e) { log('message', m.t, e.stack); this.err('That did not work'); }
  }
  gone() { const p = this.p; if (!p || online.get(p.id) !== this) return; online.delete(p.id); p.seen = Date.now(); save(); if (this.room) this.room.drop(this); tellFriends(p); }
}
const H = {
  ping(c, m) { c.send({ t: 'pong', c: m.c, s: now() }); },
  who(c, m) { c.send({ t: 'iam', h: proof(String(m.k).slice(0, 64)) }); },
  hello(c, m) {
    if (c.p) return; if (m.v !== S.NETV) { c.send({ t: 'old', need: S.NETV }); return; } let p = null; if (typeof m.id === 'string' && typeof m.secret === 'string') { p = Object.prototype.hasOwnProperty.call(db.players, m.id) ? db.players[m.id] : null; if (!p) { p = restore(m.keep, m.id); if (p) { if (hash(m.secret) !== p.hash) p = null; else db.players[p.id] = p; } } if (p && !crypto.timingSafeEqual(Buffer.from(p.hash), Buffer.from(hash(m.secret)))) return c.err('This profile belongs to another device'); }
    let fresh = null; if (!p) { const id = crypto.randomUUID(), secret = crypto.randomBytes(24).toString('hex'); let tag; do tag = code(6); while (byTag(tag)); p = db.players[id] = { id, hash: hash(secret), tag, name: clean(m.name) || 'Runner ' + tag.slice(0, 3), friends: [], asks: [], races: 0, wins: 0, points: 0, made: Date.now() }; fresh = { id, secret }; }
    if (m.name && clean(m.name).length > 1) p.name = clean(m.name); c.p = p; c.look = look(m.look); const old = online.get(p.id); online.set(p.id, c); let room = null; if (old && old !== c) { room = old.room; old.room = null; old.send({ t: 'err', m: 'Signed in on another device' }); setTimeout(() => old.sock.kill(), 200); } save();
    const vo = voices(); for (const [k, d] of vo) c.send({ t: 'voice', k, d });
    c.send({ t: 'welcome', voices: vo.length, me: card(p), fresh, now: now(), pub, tun: ONLINE, keep: keep(p), token: (k => ({ k, h: proof(k) }))(crypto.randomBytes(16).toString('hex')) }); friends(c); tellFriends(p); room = room || [...rooms.values()].find(r => r.seats.some(s => s.p.id === p.id)); if (room) room.back(c);
  },
  name(c, m) { const n = clean(m.name); if (n.length < 2) return c.err('Use 2 to 14 letters or numbers'); c.p.name = n; save(); c.send({ t: 'me', me: card(c.p) }); c.send({ t: 'keep', keep: keep(c.p) }); tellFriends(c.p); if (c.room) c.room.tell(); },
  look(c, m) { c.look = look(m.look); if (c.room) { const s = c.room.seat(c); if (s) s.look = c.look; } },
  fadd(c, m) { const q = byTag(m.tag); if (!q) return c.err('No player has that code'); if (q.id === c.p.id) return c.err('That is your own code'); if (c.p.friends.includes(q.tag)) return c.err(q.name + ' is already your friend'); if (c.p.asks.includes(q.tag)) return H.fok(c, { tag: q.tag }); if (!q.asks.includes(c.p.tag) && q.asks.length < 50) q.asks.push(c.p.tag); save(); c.send({ t: 'note', m: 'Request sent to ' + q.name }); const o = online.get(q.id); if (o) { friends(o); o.send({ t: 'note', m: c.p.name + ' wants to be friends' }); } },
  fok(c, m) { const q = byTag(m.tag), p = c.p; if (!q || !p.asks.includes(q.tag)) return; p.asks = p.asks.filter(x => x !== q.tag); q.asks = q.asks.filter(x => x !== p.tag); if (!p.friends.includes(q.tag)) p.friends.push(q.tag); if (!q.friends.includes(p.tag)) q.friends.push(p.tag); save(); friends(c); const o = online.get(q.id); if (o) { friends(o); o.send({ t: 'note', m: p.name + ' is now your friend' }); } },
  fno(c, m) { const t = String(m.tag); c.p.asks = c.p.asks.filter(x => x !== t); const q = byTag(t); c.p.friends = c.p.friends.filter(x => x !== t); if (q) q.friends = q.friends.filter(x => x !== c.p.tag); save(); friends(c); const o = q && online.get(q.id); if (o) friends(o); },
  rnew(c, m) { if (c.room) c.room.leave(c); let k; do k = code(5); while (rooms.has(k)); const r = new Room(k); rooms.set(k, r); r.set(m); r.add(c); },
  rjoin(c, m) { const t = now(); c.join = c.join.filter(x => t - x < 60000); if (c.join.length > 14) return c.err('Too many tries. Wait a minute'); c.join.push(t); const r = rooms.get(String(m.code || '').toUpperCase().trim()); if (!r) return c.err('There is no room with that code'); if (r === c.room) return; if (r.phase !== 'lobby') return c.err('That race has already started'); if (r.seats.length >= r.max) return c.err('That room is full'); if (c.room) c.room.leave(c); r.add(c); },
  rlist(c) { c.send({ t: 'rooms', list: [...rooms.values()].filter(r => r.open && r.phase === 'lobby' && r.seats.length < r.max && r.seats.length).slice(0, 12).map(r => ({ code: r.code, track: r.track, fmt: r.fmt, n: r.seats.length, max: r.max, host: r.seats[0].p.name })) }); },
  // one touch: into the fullest meeting room, or a new one that others will be sent to
  rquick(c, m) { const L = [...rooms.values()].filter(r => r !== c.room && r.open && r.phase === 'lobby' && r.seats.length && r.seats.length < r.max && r.fmt === 'ffa').sort((a, b) => b.auto - a.auto || b.seats.length - a.seats.length); if (L.length) { if (c.room) c.room.leave(c); return L[0].add(c); } if (c.room && c.room.auto) return; H.rnew(c, { fmt: 'ffa', track: m.track, open: true, ai: true, auto: true }); c.send({ t: 'note', m: 'You are the first. Others who play with people come here' }); },
  rleave(c) { if (c.room) c.room.leave(c); }, rset(c, m) { const r = c.room; if (r && r.phase === 'lobby' && r.seats[0].p === c.p) { r.set(m); r.tell(); } },
  rready(c, m) { const r = c.room, s = r && r.seat(c); if (s && r.phase === 'lobby') { s.ready = !!m.on; r.tell(); } }, rteam(c) { const r = c.room, s = r && r.seat(c); if (s && r.fmt === '2v2' && r.phase === 'lobby') { s.team = 1 - s.team; r.tell(); } },
  rinvite(c, m) { const r = c.room, q = byTag(m.tag), o = q && online.get(q.id); if (!r || !q || !c.p.friends.includes(q.tag)) return; if (!o) return c.err(q.name + ' is offline'); o.send({ t: 'invite', code: r.code, from: c.p.name, track: r.track, fmt: r.fmt }); c.send({ t: 'note', m: 'Invitation sent to ' + q.name }); },
  rgo(c) { const r = c.room; if (r && r.seats[0].p === c.p) r.go(c); }, loaded(c) { const r = c.room, s = r && r.seat(c); if (s) { s.loaded = true; r.check(); } }, i(c, m) { if (c.room) c.room.input(c, m); }, resync(c) { const r = c.room, s = r && r.seat(c); if (s) s.full = true; },
  say(c, m) { const r = c.room, s = r && r.seat(c), t = now(); if (!s || r.phase !== 'race' || !s.r || !Number.isInteger(m.k) || m.k < 1 || m.k > 5 || r.clean && m.k !== 5 || c.sayT > t - 1400) return; c.sayT = t; (r.fx = r.fx || []).push({ t: 'say', a: r.seats.indexOf(s), k: m.k }); },
  board(c, m) { const d = S.TRACKS.find(t => t.id === m.track); if (!d) return; const cond = d.cond.includes(m.cond) ? m.cond : d.cond[0]; sendBoard(c, BK + d.id + '|' + cond, { track: d.id, cond }); },
  top(c) { c.send({ t: 'board', kind: 'online', rows: Object.values(db.players).filter(p => p.races).sort((a, b) => b.points - a.points).slice(0, 50).map((p, i) => ({ n: i + 1, name: p.name, me: p === c.p, v: p.points, x: p.wins + ' wins, ' + p.races + ' races' })) }); },
  run(c, m) { const t = now(); if (c.lastRun && t - c.lastRun < 8000) return c.err('Wait a moment before sending another run'); c.lastRun = t; const d = S.TRACKS.find(x => x.id === m.track); if (!d || !d.cond.includes(m.cond) || !S.RUNNERS.some(r => r.id === m.runner) || !S.SHOES.some(r => r.id === m.shoes) || !S.OUTFITS.some(r => r.id === m.outfit) || !S.validTape(m.tape)) return c.err('That run could not be read'); if (checks.length > 40) return c.err('The leaderboard is busy. Try again later'); checks.push({ c, p: c.p, m }); },
};
// a new physics version starts a new leaderboard
const BK = 'v' + S.NETV + '|', board = key => Object.prototype.hasOwnProperty.call(db.boards, key) ? db.boards[key] : db.boards[key] = [];
function sendBoard(c, key, extra) { const L = board(key), i = L.findIndex(r => r.id === c.p.id), row = (r, n) => ({ n: n + 1, name: (db.players[r.id] || r).name, time: r.time, me: r.id === c.p.id }); c.send({ t: 'board', kind: 'map', ...extra, rows: L.slice(0, 50).map(row), mine: i >= 50 ? row(L[i], i) : null, total: L.length }); }

// ---------- leaderboard runs are run again, a few milliseconds at a time ----------
const checks = []; let cur = null;
setInterval(() => {
  if (!cur) { const j = checks.shift(); if (!j) return; try { cur = { j, k: new S.TapeCheck(track(j.m.track, j.m.cond), S.calcStats(j.m.runner, j.m.shoes, j.m.outfit), j.m.tape) }; } catch (e) { j.c.err('That run could not be read'); return; } }
  let r; try { r = cur.k.run(4); } catch (e) { r = { ok: false, why: 'the run is damaged' }; } if (!r) return; const { c, p, m } = cur.j; cur = null; if (!r.ok) { log('run refused', p.name, m.track, r.why); return c.send({ t: 'ran', ok: false, why: r.why }); }
  const put = key => { const L = board(key), o = L.find(x => x.id === p.id); if (o && o.time <= r.time) return { rank: L.indexOf(o) + 1, better: false }; if (o) L.splice(L.indexOf(o), 1); L.push({ id: p.id, name: p.name, time: r.time, at: Date.now() }); L.sort((a, b) => a.time - b.time); L.length = Math.min(L.length, 500); save(); return { rank: L.findIndex(x => x.id === p.id) + 1, better: true }; };
  const a = put(BK + m.track + '|' + m.cond); log('run accepted', p.name, m.track, r.time); c.send({ t: 'ran', ok: true, track: m.track, cond: m.cond, time: r.time, rank: a.rank, better: a.better });
}, 10).unref();

// ---------- rooms ----------
// the room itself is the same code that runs on a phone when no server is used: game/js/room.js
const rooms = new Map(); Object.assign(S.Room.io, { now, log, track, rooms, card, look, tell: tellFriends, save, seed: () => crypto.randomInt(1e9), keep: p => ({ t: 'keep', keep: keep(p) }) }); const Room = S.Room;
// somebody waiting alone while others gather somewhere else is brought to them
function merge() { const L = [...rooms.values()].filter(r => r.auto && r.open && r.phase === 'lobby' && r.seats.length < r.max && r.seats.some(s => s.c)).sort((a, b) => b.seats.length - a.seats.length); for (const r of L.slice(1)) if (r.seats.length === 1 && L[0].seats.length < L[0].max) { const c = r.seats[0].c; r.leave(c); L[0].add(c); c.send({ t: 'note', m: 'You were brought to the other players' }); } }
let load = 0; setInterval(() => { const a = now(); for (const r of rooms.values()) try { r.step(); } catch (e) { log('room', r.code, 'stopped', e.stack); r.phase = 'lobby'; r.seats = r.seats.filter(s => !s.bot); r.seats.forEach(s => { s.r = null; s.ready = false; }); r.send({ t: 'err', m: 'The race had to stop' }); r.send({ t: 'abort' }); r.tell(); } load = load * .99 + (now() - a) * .01; }, 8);
setInterval(() => { for (const c of online.values()) if (now() - c.sock.alive > 15000) c.sock.kill(); else c.sock.raw(9, Buffer.alloc(0)); for (const r of rooms.values()) r.tidy(); merge(); }, 4000).unref();

// ---------- http: status, and the game itself for friends without the app ----------
const MIME = { '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const SITE = String(process.env.SITE || '');
const srv = http.createServer((q, s) => {
  let u; try { u = decodeURIComponent((q.url || '/').split('?')[0]); if (u.includes('\0')) throw 0; } catch (e) { s.writeHead(400); return s.end('Bad address'); } if (u === '/status') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ ok: true, players: online.size, rooms: rooms.size, racing: [...rooms.values()].filter(r => r.phase === 'race').length, msPerStep: +load.toFixed(3), memoryMB: Math.round(process.memoryUsage().rss / 1048576), sentMB: Math.round(sent / 104857.6) / 10, version: S.NETV, race3d: race3d.status() })); }
  // with SITE set, the game itself comes from there and this server spends its free data on races only. An invite goes along
  if (SITE) { const r = /[?&]r=([0-9A-Za-z]{5})\b/.exec(q.url), h = pub.replace(/^https?:\/\//, ''); if (u !== '/' && u !== '/index.html') { s.writeHead(404); return s.end('Not found'); } s.writeHead(302, { location: SITE + (r && h ? '?s=' + h + '&r=' + r[1] : ''), 'cache-control': 'no-store' }); return s.end(); }
  const f = path.normalize(path.join(GAME, u === '/' ? 'index.html' : u)), ext = path.extname(f); if (!f.startsWith(GAME + path.sep) || !MIME[ext]) { s.writeHead(404); return s.end('Not found'); } fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end('Not found'); } s.writeHead(200, { 'content-type': MIME[ext], 'cache-control': 'no-cache' }); s.end(d); });
});
// the 3D race has its own rooms, in race3d.js
const race3d = require('./race3d.js')({ log });
srv.on('upgrade', (q, s) => { s.on('error', () => s.destroy()); const k = q.headers['sec-websocket-key']; if (!k || !/websocket/i.test(q.headers.upgrade || '')) return s.destroy(); const r3 = (q.url || '').split('?')[0] === '/race3d', zip = !r3 && /(^|,)\s*permessage-deflate\b/i.test(q.headers['sec-websocket-extensions'] || ''); s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + (zip ? '\r\nSec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover' : '') + '\r\n\r\n'); if (r3) return race3d.enter(new Sock(s, false)); if (online.size > 400) return s.destroy(); new Client(new Sock(s, zip)); });
srv.on('error', e => { log(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is already in use. Try: node server/server.js 8090' : e.message); process.exit(1); });
// courses are built one at a time after the server is up, and never while someone is racing
{ const L = S.TRACKS.flatMap(t => t.cond.map((c, i) => [i, t.id, c])).sort((a, b) => a[0] - b[0]), a = now(); const step = () => { if ([...rooms.values()].some(r => r.phase !== 'lobby')) return setTimeout(step, 5000).unref(); const n = L.shift(); if (!n) return log('courses ready in', ((now() - a) / 1000).toFixed(1), 's'); const b = now(); track(n[1], n[2]); setTimeout(step, 60 + (now() - b)).unref(); }; setTimeout(step, 300).unref(); }
// --online: a free Cloudflare tunnel gives this server a public https address, also behind mobile data. No account needed
const setPub = u => { pub = u; for (const c of online.values()) c.send({ t: 'pub', pub }); log('ONLINE. Your friends can join from anywhere. Address:'); log('   ' + u); log('In the app on this phone: Play online, then "The server runs on this phone".'); };
let tun = null, tunWait = 2000;
function tunnel() {
  const cp = require('child_process'); let ok = false, last = ''; log('Opening the public address...'); tun = cp.spawn('cloudflared', ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', 'http://127.0.0.1:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'] });
  const see = d => { last = (last + d).slice(-4000); const m = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(last); if (m && !ok) { ok = true; tunWait = 2000; setPub(m[0]); } }; tun.stdout.on('data', see); tun.stderr.on('data', see);
  tun.on('error', e => { tun = null; if (e.code === 'ENOENT') { log('cloudflared is not installed. In Termux: pkg install cloudflared   Then start again.'); process.exit(1); } log(e.message); });
  tun.on('exit', c => { if (!tun) return; tun = null; pub = ''; log('The public address closed (' + c + '). Trying again in ' + Math.round(tunWait / 1000) + ' s. A new address means a new invite link.'); if (!ok) log(last.trim().split('\n').slice(-2).join('\n')); setTimeout(tunnel, tunWait); tunWait = Math.min(60000, tunWait * 2); });
}
if (ONLINE) { process.on('exit', () => { const t = tun; tun = null; if (t) t.kill(); }); if (/termux/.test(process.env.PREFIX || '')) try { require('child_process').spawn('termux-wake-lock', { stdio: 'ignore' }).on('error', () => {}); } catch (e) { /* stays awake only while Termux is in front */ } }
srv.listen(PORT, () => { const ip = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address); log('Algeria Is Healing server is running. On the same Wi-Fi, open Play online and enter:'); for (const a of ip) log('   ' + a + ':' + PORT); if (!ip.length) log('   localhost:' + PORT); if (pub) log('Public address:', pub); if (ONLINE) tunnel(); });
module.exports = { db, rooms, online };
