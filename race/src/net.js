// The connection to the room server: rooms, one shared clock, and coming back after a short loss of signal.
const HOME = 'wss://algeria-is-healing.onrender.com/race3d', V = 1;
export const serverUrl = () => { const q = /[?&]server=(ws:\/\/localhost:\d+\/race3d)/.exec(decodeURIComponent(location.search)); return q && location.hostname === 'localhost' ? q[1] : HOME; };
export class Net {
  constructor(on) { this.on = on; this.off = null; this.pings = []; this.room = null; this.me = -1; this.state = 'off'; }
  now() { return performance.now() + (this.off || 0); }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  // want: { t: 'make', … } or { t: 'join', code, … }
  enter(want) { this.quit(); this.want = want; this.since = performance.now(); this.key = null; this.open(); }
  open() {
    clearTimeout(this.again); const ws = this.ws = new WebSocket(serverUrl()); this.state = this.key ? 'back' : 'waiting'; this.on('state'); const mine = () => ws === this.ws;
    this.limit = setTimeout(() => { if (mine() && ws.readyState === 0) ws.close(); }, 25000);
    ws.onmessage = e => { if (!mine()) return; let m; try { m = JSON.parse(e.data); } catch { return; } this.heard = performance.now(); this.take(m); };
    ws.onclose = () => { if (!mine()) return; clearTimeout(this.limit); this.ws = null; if (!this.want) return; const t = performance.now(); if (this.state === 'in') this.since = t; const wait = this.key ? 28000 : 100000; if (t - this.since > wait) { this.want = this.key = null; const was = this.room; this.room = null; this.state = 'off'; return this.on(was ? 'lost' : 'fail', was ? 'The connection was lost' : 'The server did not answer. Check your internet and try again'); } this.state = this.key ? 'back' : 'waiting'; this.on('state'); this.again = setTimeout(() => this.open(), 1200); };
  }
  take(m) {
    if (m.t === 'hi') { if (m.v !== V) { this.quit(); return this.on('fail', 'There is a new version. Close this page and open it again'); } this.pings = []; this.off = m.s - performance.now(); for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 120); clearInterval(this.beat); this.beat = setInterval(() => { this.ping(); if (this.ws && performance.now() - this.heard > 9000) this.ws.close(); }, 2500); this.send(this.key ? { t: 'join', code: this.room.code, key: this.key } : this.want); }
    else if (m.t === 'pong') { const t = performance.now(), rtt = t - m.c; this.pings.push([rtt, m.s + rtt / 2 - t]); if (this.pings.length > 12) this.pings.shift(); const b = this.pings.reduce((a, q) => q[0] < a[0] ? q : a); this.off = b[1]; this.rtt = b[0]; }
    else if (m.t === 'in') { const other = this.key && (this.me !== m.n || this.key !== m.key); this.me = m.n; this.key = m.key; this.state = 'in'; this.since = performance.now(); this.room = { ...this.room, code: m.code }; if (other) this.on('moved'); }
    else if (m.t === 'room') { this.room = m; this.on('room'); }
    else if (m.t === 'none' || m.t === 'err') { if (this.state === 'in') return this.on('note', m.m); this.quit(); this.on('fail', m.m); }
    else this.on(m.t, m);
  }
  ping() { this.send({ t: 'ping', c: performance.now() }); }
  quit() { this.want = null; this.key = null; this.room = null; this.me = -1; this.state = 'off'; clearTimeout(this.again); clearInterval(this.beat); const ws = this.ws; this.ws = null; if (ws) { try { if (ws.readyState === 1) ws.send('{"t":"leave"}'); ws.close(); } catch { /* already gone */ } } }
}
