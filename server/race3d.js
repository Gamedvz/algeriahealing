'use strict';
/* ROOMS FOR THE 3D RACE (address /race3d). Every phone moves its own runner; one phone of the room, the host, also moves the computer runners.
   This program only keeps the rooms, starts the races at the same moment for everybody and passes the messages on. It never touches the rooms of the first game. */
const crypto = require('crypto');
const MAPS = ['canyon_valleys', 'mountain_forest', 'algiers_city', 'desert_dunes', 'port_industrial', 'subway_tunnels'], SKINS = ['Yacine', 'Omar', 'Sara', 'Rami', 'Lina', 'Bilal'];
const SEATS = 6, ROOMS = 60, V = 1, BEAT = 66, KEEP = 25000, LOAD = 40000, QUIET = 2500, LONGEST = 330000, EVENTS = ['act', 'hit', 'rope', 'loose', 'crate', 'drop', 'smash'];
const now = () => performance.now(), code = n => { const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let s = ''; for (const b of crypto.randomBytes(n)) s += A[b % 31]; return s; };
const clean = n => String(n || '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const flat = (o, deep = 0) => o === null || typeof o === 'boolean' || typeof o === 'number' && Number.isFinite(o) || typeof o === 'string' && o.length < 40 || deep < 3 && typeof o === 'object' && Object.keys(o).length < 16 && Object.values(o).every(v => flat(v, deep + 1));

module.exports = function race3d({ log = () => {} } = {}) {
  const rooms = new Map(), all = new Set();
  class Room {
    constructor(k) { this.code = k; this.seats = []; this.phase = 'lobby'; this.map = MAPS[0]; this.bots = true; this.host = 0; this.slots = []; this.race = 0; this.made = now(); this.pub = false; this.begins = 0; this.had = 0; }
    // a room for strangers starts by itself as soon as two are here. One alone waits as long as they like
    plan() { if (!this.pub || this.phase !== 'lobby') { this.begins = this.had = 0; return; } const t = now(), n = this.seats.filter(s => s.c).length; if (n < 2) this.begins = 0; else { const want = t + (n >= SEATS ? 5000 : this.race ? 16000 : 12000); this.begins = this.begins && this.had > 1 ? Math.min(this.begins, want) : want; if (n > this.had) this.begins = Math.max(this.begins, t + 5000); } this.had = n; }
    send(o) { for (const s of this.seats) if (s.c) s.c.send(o); }
    seat(c) { return this.seats.find(s => s.c === c); }
    tell() { this.plan(); this.send({ t: 'room', pub: this.pub, begins: this.begins, code: this.code, phase: this.phase, map: this.map, bots: this.bots, host: this.host, race: this.race, seats: this.seats.map(s => ({ n: s.n, name: s.name, skin: s.skin, on: !!s.c, ready: s.ready, done: s.done, wins: s.wins })), slots: this.slots }); }
    name(want, me) { const base = clean(want) || 'Runner'; let n = base; for (let k = 2; this.seats.some(s => s !== me && s.name.toLowerCase() === n.toLowerCase()); k++) n = base.slice(0, 12) + ' ' + k; return n; }
    join(c, m) {
      const old = typeof m.key === 'string' && this.seats.find(s => s.key === m.key); if (old) { if (old.c && old.c !== c) { const q = old.c; q.room = null; q.kill(); } old.c = c; c.room = this; old.heard = now(); if (m.fresh) this.bot(old.n); c.send({ t: 'in', code: this.code, n: old.n, key: old.key }); if (this.phase === 'race' && !m.fresh) c.send({ t: 'go', race: this.race, at: this.at }); return this.tell(); }
      if (this.seats.length >= SEATS) return c.err('That room is full'); let n = 0; while (this.seats.some(s => s.n === n) || this.phase !== 'lobby' && this.slots.some(s => s.n === n)) n++; if (n >= SEATS && this.phase !== 'lobby') return c.err('That race is full. Try again when it is over');
      let skin = Number.isInteger(m.skin) && m.skin >= 0 && m.skin < 6 ? m.skin : 0; while (this.seats.some(s => s.skin === skin)) skin = (skin + 1) % 6; const s = { n, c, key: code(20), skin, name: '', ready: false, done: false, wins: 0, heard: now() }; s.name = this.name(m.name, s); if (!this.seats.length) this.host = n; this.seats.push(s); c.room = this; c.send({ t: 'in', code: this.code, n, key: s.key }); this.tell();
    }
    // somebody is gone for good: the computer runs on for them
    leave(s) { const i = this.seats.indexOf(s); if (i < 0) return; if (s.c) s.c.room = null; this.seats.splice(i, 1); if (!this.seats.length) { rooms.delete(this.code); return; } this.bot(s.n); if (this.host === s.n) this.pass(); this.check(); this.tell(); }
    bot(n) { if (this.phase === 'lobby') return; const q = this.slots.find(x => x.n === n); if (q) q.bot = true; }
    pass() { const t = now(), L = this.seats.filter(s => s.c && s.n !== this.host), P = L.filter(s => this.phase !== 'race' || !this.slots.find(q => q.n === s.n)?.bot && t - s.heard < QUIET); const s = P[0] || L[0]; if (s) this.host = s.n; }
    start() { if (this.pub && this.race) { const L = MAPS.filter(m => m !== this.map); this.map = L[crypto.randomInt(L.length)]; } this.phase = 'load'; this.race++; this.t = now(); this.snap = new Map(); for (const s of this.seats) { s.ready = s.done = false; } this.slots = this.seats.map(s => ({ n: s.n, name: s.name, skin: s.skin, bot: false }));
      if (this.bots || this.pub && this.slots.length < 2) for (let n = 0; n < SEATS; n++) if (!this.slots.some(s => s.n === n)) { const k = SKINS.findIndex((_, i) => !this.slots.some(s => s.skin === i)); let name = SKINS[k]; if (this.slots.some(s => s.name.toLowerCase() === name.toLowerCase())) name += ' 2'; this.slots.push({ n, name, skin: k, bot: true }); }
      this.slots.sort((a, b) => a.n - b.n); this.tell(); this.send({ t: 'load', race: this.race, map: this.map, seed: crypto.randomInt(1, 1e6), slots: this.slots }); }
    racing() { return this.seats.filter(s => this.slots.some(q => q.n === s.n && !q.bot)); }
    check() { const L = this.racing(), t = now(); if (this.phase === 'load') { if (!L.length) { this.phase = 'lobby'; return; } if (L.every(s => s.ready || !s.c) && L.some(s => s.ready) || t - this.t > LOAD) { this.phase = 'race'; this.at = t + 3600; for (const s of L) s.heard = t; if (!this.seats.find(s => s.n === this.host)?.ready) this.pass(); this.send({ t: 'go', race: this.race, at: this.at }); this.tell(); } }
      else if (this.phase === 'race' && (L.every(s => s.done || !s.c || t - s.heard > 20000) || t - this.at > LONGEST)) { this.phase = 'lobby'; this.tell(); } }
    step(t) { if (this.phase !== 'race' || !this.snap.size) return; const L = [...this.snap.values()]; this.snap.clear(); this.send({ t: 's', r: L }); }
    tidy(t) { for (const s of [...this.seats]) if (!s.c && t - s.left > KEEP) this.leave(s); if (!rooms.has(this.code)) return; if (this.phase === 'race' && t > this.at + 1000) { const h = this.seats.find(s => s.n === this.host); if (!h || !h.c || t - h.heard > QUIET) { const was = this.host; this.pass(); if (this.host !== was) this.tell(); } } if (this.phase !== 'lobby') this.check(); else if (this.pub) this.meet(t); }
    // somebody alone goes to where the others wait
    meet(t) { if (this.begins && t >= this.begins) return this.start(); if (this.seats.length !== 1 || !this.seats[0].c) return; const o = lobby(this); if (!o || o.seats.length < 2 && o.made > this.made) return; const s = this.seats[0], c = s.c; this.seats = []; rooms.delete(this.code); c.room = null; if (o.seats.length < 2 && !this.bots) o.bots = false; o.join(c, { name: s.name, skin: s.skin }); }
  }
  const lobby = not => [...rooms.values()].filter(r => r !== not && r.pub && r.phase === 'lobby' && r.seats.length < SEATS && r.seats.some(s => s.c)).sort((a, b) => b.seats.length - a.seats.length)[0];
  const H = {
    // play with anyone: into the fullest room that is waiting, or a new one where the next player will come
    quick(c, m) { if (c.room) return; const o = lobby(null); if (o) return o.join(c, m); if (rooms.size >= ROOMS) return c.err('All rooms are taken. Try again in a few minutes'); let k; do k = code(5); while (rooms.has(k)); const r = new Room(k); r.pub = true; if (m.bots === false) r.bots = false; r.map = MAPS[crypto.randomInt(MAPS.length)]; rooms.set(k, r); r.join(c, m); },
    ping(c, m) { c.send({ t: 'pong', c: m.c, s: now() }); },
    make(c, m) { if (c.room) return; if (rooms.size >= ROOMS) return c.err('All rooms are taken. Try again in a few minutes'); let k; do k = code(5); while (rooms.has(k)); const r = new Room(k); if (MAPS.includes(m.map)) r.map = m.map; rooms.set(k, r); r.join(c, m); },
    join(c, m) { if (c.room) return; const t = now(); c.tries = c.tries.filter(x => t - x < 60000); if (c.tries.length > 14) return c.err('Too many tries. Wait a minute'); c.tries.push(t); const r = rooms.get(String(m.code || '').toUpperCase().trim()); if (!r) return c.send({ t: 'none', m: 'There is no room with that code' }); r.join(c, m); },
    leave(c) { const r = c.room, s = r && r.seat(c); if (s) r.leave(s); },
    set(c, m) { const r = c.room, s = r && r.seat(c); if (!s || r.phase !== 'lobby') return; if (Number.isInteger(m.skin) && m.skin >= 0 && m.skin < 6 && !r.seats.some(q => q !== s && q.skin === m.skin)) s.skin = m.skin; if (r.host === s.n && !r.pub && MAPS.includes(m.map)) r.map = m.map; if ((r.pub || r.host === s.n) && typeof m.bots === 'boolean') r.bots = m.bots; r.tell(); },
    start(c) { const r = c.room, s = r && r.seat(c); if (!s || r.phase !== 'lobby' || (r.pub ? r.seats.filter(q => q.c).length > 1 : r.host !== s.n)) return; r.start(); },
    ready(c, m) { const r = c.room, s = r && r.seat(c); if (!s || m.race !== r.race || r.phase === 'lobby') return; s.ready = true; if (r.phase === 'race') c.send({ t: 'go', race: r.race, at: r.at }); else { r.check(); if (r.phase === 'load') r.tell(); } },
    done(c, m) { const r = c.room, s = r && r.seat(c); if (!s || m.race !== r.race || r.phase !== 'race' || s.done) return; s.done = true; if (m.won === true) s.wins++; r.tell(); r.check(); },
    // where runners are. A phone may speak for its own runner; the host also for the computer's
    s(c, m) { const r = c.room, s = r && r.seat(c); if (!s || r.phase !== 'race' || m.race !== r.race || !Array.isArray(m.r) || m.r.length > SEATS) return; s.heard = now(); for (const a of m.r) { if (!Array.isArray(a) || a.length !== 23 || !a.every(v => Number.isFinite(v))) continue; if (r.may(s, a[0])) r.snap.set(a[0], a); } },
    e(c, m) { const r = c.room, s = r && r.seat(c); if (!s || r.phase !== 'race' || m.race !== r.race || !EVENTS.includes(m.k) || !r.may(s, m.by) || !flat(m)) return; for (const q of r.seats) if (q.c && q !== s) q.c.send(m); },
  };
  Room.prototype.may = function (s, n) { const q = this.slots.find(x => x.n === n); return !!q && (q.bot ? this.host === s.n : s.n === n); };
  setInterval(() => { const t = now(); for (const r of rooms.values()) try { r.step(t); } catch (e) { log('race3d', e.stack); } }, BEAT).unref();
  setInterval(() => { const t = now(); for (const c of all) if (t - c.sock.alive > 15000) c.kill(); else c.sock.raw(9, Buffer.alloc(0)); for (const r of [...rooms.values()]) try { r.tidy(t); } catch (e) { log('race3d', e.stack); } }, 1000).unref();
  function enter(sock) {
    if (all.size >= 200) return sock.kill();
    const c = { sock, room: null, tries: [], tok: 90, tt: now(), send(o) { sock.send(o); }, err(m) { sock.send({ t: 'err', m }); }, kill() { sock.kill(); } }; all.add(c);
    sock.onclose = () => { all.delete(c); const r = c.room, s = r && r.seat(c); if (!s) return; s.c = null; s.left = now(); if (r.host === s.n) r.pass(); r.check(); r.tell(); };
    sock.onmsg = text => { const t = now(); c.tok = Math.min(120, c.tok + (t - c.tt) * .06); c.tt = t; if (--c.tok < 0) return c.kill(); if (text.length > 4000) return; let m; try { m = JSON.parse(text); } catch { return c.kill(); } const f = m && typeof m.t === 'string' && Object.prototype.hasOwnProperty.call(H, m.t) && H[m.t]; if (f) try { f(c, m); } catch (e) { log('race3d', m.t, e.stack); } };
    c.send({ t: 'hi', v: V, s: now() });
  }
  return { enter, rooms, status: () => ({ players: all.size, rooms: rooms.size, racing: [...rooms.values()].filter(r => r.phase !== 'lobby').length }) };
};
