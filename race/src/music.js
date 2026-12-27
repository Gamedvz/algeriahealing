// Pixel music, written for this game and made by the phone itself: two square voices, a triangle bass and noise drums, like an old games console.
// Notes are steps of the scale, eight to a bar: '.' keeps the note, '-' is silence, a letter is a step above 9.
const HZ = 22050, HIJAZ = [0, 1, 4, 5, 7, 8, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const TUNES = {
  menu: { bpm: 112, key: 57, scale: MAJOR, chords: [0, 5, 3, 4], beat: 'soft', a: ['4.2.4.5.', '7.5.4.2.', '3.5.7.5.', '4...-...', '4.2.4.5.', '7.9.7.5.', '3.4.5.6.', '7...-...'], b: ['9.8.7.5.', '7...5...', '5.4.3.5.', '4...2...', '9.8.7.5.', '7.7.9.7.', '5.4.3.1.', '4...-...'] },
  souk: { bpm: 152, key: 62, scale: HIJAZ, chords: [0, 0, 1, 0, 3, 3, 1, 0], beat: 'fast', a: ['0-012-2-', '321-2.0-', '1-123-3-', '2101-.0-', '4-454-3-', '343-2.1-', '1-32101-', '0-.-7---'], b: ['7-787-5-', '454-4.2-', '3-545-3-', '232-1.0-', '7-789-8-', '787-5.4-', '5-43212-', '0-2-0---'] },
  dune: { bpm: 144, key: 57, scale: MINOR, chords: [0, 0, 5, 6, 0, 3, 6, 0], beat: 'fast', a: ['0.24-42-', '4.5.4-2-', '5.75-54-', '6.4.1---', '0.24-42-', '7.6.5-3-', '4.31-13-', '0-0-0---'], b: ['7-7-9.7-', '6-7-4---', '5-5-7.5-', '4-6-8---', '7-9-b.9-', 'a-9-7-5-', '6-6-4-1-', '0-4-7---'] },
  port: { bpm: 160, key: 60, scale: MAJOR, chords: [0, 3, 4, 0, 5, 3, 4, 0], beat: 'fast', a: ['0-2-4-2-', '5-5-3-5-', '4-6-8-6-', '7.4-2---', '5-7-9-7-', '5-7-5-3-', '4-5-6-8-', '7-7-7---'], b: ['9-9.8-7-', '5-5.7-5-', '8-8.7-6-', '4.5.4---', '9-9.b-9-', 'a-9-7-5-', '6-6-8-6-', '7-4-7---'] },
};
const OF = { algiers_city: 'souk', desert_dunes: 'dune', canyon_valleys: 'dune', mountain_forest: 'port', port_industrial: 'port', subway_tunnels: 'souk' };
export function compose(name) {
  const T = TUNES[name], s8 = 30 / T.bpm, bars = [...T.a, ...T.a, ...T.b, ...T.a], n = Math.round(bars.length * 8 * s8 * HZ), out = new Float32Array(n), hz = (d, o = 0) => 440 * 2 ** ((T.key + o + T.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7) - 69) / 12);
  const square = (t, len, f, g, duty, wob = 0) => { let p = 0; const a = Math.round(t * HZ), L = Math.round(len * HZ); for (let i = 0; i < L; i++) { const k = i / HZ; p += f * (1 + (k > .12 ? wob * Math.sin(k * 38) : 0)) / HZ; p -= Math.floor(p); out[(a + i) % n] += (p < duty ? 1 : -1) * g * Math.min(1, i / 60, (L - i) / 220) * (.55 + .45 * Math.exp(-k * 7)); } };
  const bass = (t, len, f, g) => { let p = 0; const a = Math.round(t * HZ), L = Math.round(len * HZ); for (let i = 0; i < L; i++) { p += f / HZ; p -= Math.floor(p); out[(a + i) % n] += Math.round((Math.abs(p * 4 - 2) - 1) * 7.5) / 7.5 * g * Math.min(1, i / 60, (L - i) / 220); } };
  let r = 7; const noise = (t, len, g, hold) => { const a = Math.round(t * HZ), L = Math.round(len * HZ); let v = 0; for (let i = 0; i < L; i++) { if (i % hold === 0) { r = (r * 16807) % 2147483647; v = r / 1073741823.5 - 1; } out[(a + i) % n] += v * g * (1 - i / L) ** 2; } };
  const kick = t => { let p = 0; const a = Math.round(t * HZ), L = .13 * HZ | 0; for (let i = 0; i < L; i++) { p += (48 + 150 * Math.exp(-i / 420)) / HZ; out[(a + i) % n] += Math.sin(p * 6.2832) * .5 * (1 - i / L); } };
  bars.forEach((line, b) => { const t0 = b * 8 * s8, c = T.chords[b % T.chords.length], fast = T.beat === 'fast';
    for (let i = 0; i < 8; i++) { const ch = line[i], t = t0 + i * s8; if (ch !== '.' && ch !== '-') { let k = 1; while (line[i + k] === '.') k++; square(t, k * s8 * .92, hz(parseInt(ch, 16), 12), .2, .25, k > 1 ? .006 : 0); }
      for (let h = 0; h < 2; h++) square(t + h * s8 / 2, s8 * .4, hz(c + [0, 2, 4, 7][(i * 2 + h) % 4]), .055, .5);
      if (fast ? i % 2 === 0 || i === 3 || i === 7 : i % 4 === 0 || i === 6) bass(t, s8 * .85, hz(c + (i === 6 ? 4 : 0), -24), .34);
      if (fast ? [0, 3, 4].includes(i) : i % 4 === 0) kick(t); if (i % 4 === 2) noise(t, .11, .2, 2); noise(t, .03, fast ? .07 : .04, 1); if (fast && i === 7) noise(t + s8 / 2, .05, .09, 2); } });
  return out;
}
export class Music {
  constructor(sound) { this.s = sound; this.on = true; this.buf = {}; this.want = 'menu'; }
  tune(n) { this.want = n; this.play(); }
  map(id) { this.tune(OF[id] || 'souk'); }
  play() { const c = this.s.c; if (!c || !this.s.out) return; if (!this.gain) { this.gain = c.createGain(); this.gain.gain.value = 0; this.gain.connect(this.s.out); } this.gain.gain.setTargetAtTime(this.on ? this.want === 'menu' ? .2 : .24 : 0, c.currentTime, .15); if (this.now === this.want || !this.on) return; this.stop(); const n = this.now = this.want; if (!this.buf[n]) { const d = compose(n), b = this.buf[n] = c.createBuffer(1, d.length, HZ); b.copyToChannel(d, 0); } const q = this.src = c.createBufferSource(); q.buffer = this.buf[n]; q.loop = true; q.connect(this.gain); q.start(c.currentTime + .05); this.fast = false; }
  stop() { try { this.src?.stop(); } catch { /* not started */ } this.src?.disconnect(); this.src = null; this.now = null; }
  // the last stretch: the music hurries
  hurry(v) { if (v !== this.fast && this.src) { this.fast = v; this.src.playbackRate.setTargetAtTime(v ? 1.16 : 1, this.s.c.currentTime, .1); } }
  toggle() { this.on = !this.on; if (this.on) this.play(); else { this.play(); this.stop(); } return this.on; }
}
