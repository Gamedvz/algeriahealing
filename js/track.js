'use strict';
// Environments: colour, light, terrain character and vegetation.
// pal: [dirtLo, dirtHi, floorLo, floorHi, rockLo, rockHi, driftLo, driftHi]
const ENVS = {
  alpine: {
    label: 'Alpine meadow', off: 'grass', rich: 1, sun: [.74, .50, .26], sunCol: [3.9, 3.35, 2.6], sky: [.07, .22, .60], hor: [.56, .71, .90], fog: [.50, .64, .82], fogD: .00060, amb: [.50, .66, .92], ground: [.26, .25, .17],
    pal: ['#5d4a35', '#a68d6b', '#2e4219', '#7a8f45', '#55534e', '#a9a49a', '#66793a', '#a39c58'], drift: .35, mu: .95, crr: .018, trees: [[0, .55], [2, .2]], density: .5, clump: 1, bush: [4, .3], tuft: 1, tuftCol: [.74, .92, .58], rocks: .8, wall: [-.35, .45], amp: 1, clouds: .45, peak: 1, snowline: .30, valley: '#3a5a26', amb_snd: 'birds', cabins: 3, haz: 'goat', dust: [.55, .45, .33], leaf: [1.08, 1.22, .84],
  },
  pine: {
    label: 'Dense pine forest', off: 'grass', rich: 1, forest: 1, motes: 1, sun: [-.58, .50, .56], sunCol: [4.6, 3.5, 2.1], sky: [.14, .30, .46], hor: [.72, .76, .62], fog: [.38, .46, .38], fogD: .0040, amb: [.36, .50, .46], ground: [.18, .15, .09],
    pal: ['#2e2117', '#7a5a3c', '#1c2610', '#55692a', '#3c3d36', '#7b7c6c', '#35240f', '#6b4d28'], drift: .75, mu: .93, crr: .02, trees: [[0, 1]], density: 2.1, clump: .35, bush: [4, 1], tuft: .6, tuftCol: [.52, .70, .40], rocks: .55, wall: [-.2, .35], amp: .9, clouds: .3, peak: .6, snowline: .7, valley: '#26331c', amb_snd: 'birds', cabins: 3, haz: 'goat', dust: [.36, .27, .18], leaf: [.86, 1.10, .74],
  },
  rocky: {
    label: 'Rock spine', off: 'stone', sun: [.70, .30, .42], sunCol: [4.4, 2.75, 1.45], sky: [.14, .22, .44], hor: [.98, .66, .42], fog: [.70, .52, .42], fogD: .0011, amb: [.46, .48, .66], ground: [.34, .26, .19],
    pal: ['#5a4a3e', '#a8917a', '#4b4430', '#8d8357', '#4c4744', '#a39a90', '#6a6157', '#988c7d'], drift: .55, mu: 1.0, crr: .016, trees: [[2, .5], [0, .5]], density: .22, clump: 1, bush: [3, .5], tuft: .5, tuftCol: [1.05, .86, .55], bushCol: [.62, .55, .42], rocks: 2.6, wall: [-.5, .5], amp: 1.9, clouds: .7, peak: 1.25, snowline: .75, valley: '#4d4030', amb_snd: 'wind', haz: 'rock', dust: [.58, .47, .37], leaf: [1.9, 1.15, .56],
  },
  snow: {
    label: 'Snowbound ridge', off: 'snow', sun: [.35, .34, -.70], sunCol: [3.2, 2.95, 2.65], sky: [.13, .29, .58], hor: [.74, .83, .93], fog: [.70, .79, .90], fogD: .0016, amb: [.62, .76, 1.0], ground: [.44, .50, .60],
    pal: ['#8d99a8', '#dfe8f0', '#b9c6d4', '#f2f6fa', '#3f4349', '#83898f', '#c6d3e0', '#f7fafd'], drift: .8, mu: .72, crr: .026, trees: [[0, 1]], density: .95, clump: .8, bush: null, tuft: .12, tuftCol: [.95, .84, .66], rocks: .9, wall: [-.5, .5], amp: 1.2, clouds: .5, peak: 1.35, snowline: 0, valley: '#9fb0c2', amb_snd: 'wind', cabins: 3, haz: 'snow', dust: [.9, .94, 1], snow: 1, weather: 1, leaf: [.72, .92, .86],
  },
  desert: {
    label: 'Sandstone desert', off: 'sand', sun: [-.42, .60, .50], sunCol: [4.2, 3.5, 2.5], sky: [.13, .32, .62], hor: [.92, .80, .62], fog: [.84, .68, .50], fogD: .00095, amb: [.56, .62, .74], ground: [.44, .27, .15],
    pal: ['#8a5533', '#d9a06b', '#a0613a', '#dba36c', '#7a3f26', '#c98154', '#b9753f', '#edbd82'], drift: 1, mu: .84, crr: .024, trees: [[5, .5], [6, .5]], density: .1, clump: 1, bush: [3, .9], tuft: .3, tuftCol: [1.5, 1.25, .75], rocks: 2, wall: [-.45, .55], amp: 1.2, clouds: .15, peak: .75, mesa: 1, snowline: 2, valley: '#b27a4a', amb_snd: 'wind', haz: 'rock', dust: [.86, .62, .41], leaf: [1, 1, .9],
  },
  night: {
    label: 'Moonlit forest', off: 'grass', sun: [-.40, .55, .60], sunCol: [.22, .30, .46], sky: [.006, .012, .032], hor: [.030, .048, .085], fog: [.022, .034, .058], fogD: .0024, amb: [.050, .075, .13], ground: [.016, .018, .022],
    pal: ['#4a3b2d', '#8e7558', '#2b2d1b', '#63633f', '#474642', '#8f8c84', '#34381f', '#5d6340'], drift: .45, mu: .93, crr: .02, trees: [[0, .85], [2, .15]], density: 1.35, clump: .6, bush: [4, .7], tuft: .7, tuftCol: [.66, .72, .6], rocks: .8, wall: [-.35, .4], amp: 1, clouds: .35, peak: .9, snowline: .5, valley: '#1c2618', amb_snd: 'night', cabins: 4, dust: [.45, .37, .28], night: 1, leaf: [.8, .95, .8],
  },
  storm: {
    label: 'Storm coast', off: 'grass', sun: [.30, .55, -.55], sunCol: [1.05, 1.12, 1.22], sky: [.13, .17, .22], hor: [.40, .46, .51], fog: [.31, .37, .42], fogD: .0016, amb: [.42, .50, .60], ground: [.15, .17, .15],
    pal: ['#2c241d', '#675a4a', '#262f1a', '#5a6a3a', '#33373a', '#747b7e', '#39452a', '#66744a'], drift: .4, mu: .84, crr: .024, trees: [[0, .7], [2, .3]], density: .8, clump: .8, bush: [4, .8], tuft: .9, tuftCol: [.62, .78, .56], rocks: 1.3, wall: [-.3, .35], amp: 1.3, clouds: 1, peak: .8, snowline: .85, valley: '#16303c', amb_snd: 'wind', cabins: 4, haz: 'rock', rain: 1, weather: 1, dust: [.30, .29, .27], leaf: [.72, .9, .72],
  },
  volcano: {
    label: 'Volcano rim', off: 'stone', sun: [-.72, .24, .45], sunCol: [3.4, 1.55, .75], sky: [.10, .07, .11], hor: [.62, .26, .15], fog: [.30, .17, .14], fogD: .0017, amb: [.34, .27, .32], ground: [.30, .13, .07],
    pal: ['#231d1c', '#5c4a44', '#1a1717', '#453b38', '#1b1818', '#575050', '#2a2422', '#5d504b'], drift: .7, mu: .90, crr: .021, trees: [[0, 1]], density: .10, clump: 1, bush: [3, .25], bushCol: [.42, .38, .36], tuft: .12, tuftCol: [.6, .5, .4], rocks: 2.6, wall: [-.5, .5], amp: 1.8, clouds: .95, peak: 1.2, snowline: 2, valley: '#2a1c18', amb_snd: 'wind', haz: 'bomb', lava: 1, dust: [.27, .23, .21], leaf: [.5, .45, .42],
  },
  jungle: {
    label: 'Tropical jungle', off: 'grass', sun: [.42, .66, -.40], sunCol: [3.3, 3.0, 2.2], sky: [.16, .36, .52], hor: [.66, .78, .74], fog: [.44, .56, .50], fogD: .0030, amb: [.40, .56, .50], ground: [.16, .17, .08],
    pal: ['#3a2114', '#8a5230', '#1d2a10', '#4f6b2a', '#34362c', '#6f7458', '#2b3a16', '#5d7a34'], drift: .5, mu: .90, crr: .021, trees: [[2, .52], [10, .48]], density: 1.7, clump: .3, bush: [4, 1.9], bushCol: [.66, 1.0, .56], tuft: .7, tuftCol: [.56, .84, .44], rocks: .8, wall: [-.3, .5], amp: 1.1, clouds: .55, peak: .7, snowline: 2, valley: '#1f3a18', amb_snd: 'birds', cabins: 2, haz: 'rock', dust: [.38, .24, .15], leaf: [.62, 1.02, .52],
  },
};

const Z0 = -90, ZS = .5;           // table start and step
class Track {
  constructor(def, cond) {
    this.def = def; this.cond = cond || def.cond[0]; this.env = makeEnv(def.env, this.cond); const r = this.rnd = RNG(def.seed * 7919);
    // lay the sections end to end
    this.sec = []; let zz = 0; for (const [k, L, o, name] of def.s) { this.sec.push({ k, name, z0: zz, z1: zz + L, p: { ...KIND[k], ...o }, sg: r() < .5 ? -1 : 1, ph: r() * TAU, ph2: r() * TAU, i: this.sec.length }); zz += L; }
    this.len = zz; this.end = zz + 240; const len = zz, n = this.n = Math.ceil((this.end + 60 - Z0) / ZS) + 2, mk = () => new Float32Array(n), ns = r() * 200, out = { p: { ...KIND.flow, g: .08 }, z0: len, z1: 1e9, sg: 1, ph: 0, ph2: 0 };
    for (const k of ['X', 'XS', 'S', 'C', 'H', 'G', 'W', 'WL', 'WR', 'K', 'HL', 'HR', 'U', 'RO', 'DU', 'IC', 'ST', 'TU', 'WI']) this[k] = mk(); if (this.env.pave) this.AM = mk();
    const Q = mk(), blur = (T, R, t = 2) => { while (t--) { const o = T.slice(); let a = 0; for (let i = -R; i < n; i++) { if (i + R < n) a += o[i + R]; if (i - R - 1 >= 0) a -= o[i - R - 1]; if (i >= 0) T[i] = a / (Math.min(n - 1, i + R) - Math.max(0, i - R) + 1); } } };
    for (let i = 0; i < n; i++) {
      const z = Z0 + i * ZS, s = z >= len ? out : this.secAt(z), p = s.p, u = z - s.z0, c = p.c; let q = 0;
      if (c[0] === 'hair') { const P = 2 * (c[2] + c[3]), t = ((u + c[3] / 2) % P + P) % P, H = P / 2, v = t % H; q = (v < c[3] ? 1 : lerp(1, -1, (v - c[3]) / c[2])) * (t < H ? 1 : -1) * c[1] * s.sg; }
      else q = c[1] * (.74 * Math.sin(u / c[2] * TAU + s.ph) + .26 * Math.sin(u / c[2] / .46 * TAU + s.ph2));
      Q[i] = q * (c[0] === 'hair' ? 1 : sstep(0, 26, u) * (1 - sstep(s.z1 - 26, s.z1, z))) * sstep(25, 105, z) * (1 - sstep(len - 95, len - 15, z));
      this.G[i] = (p.st ? p.g : p.g < 0 ? p.g * (1 + .25 * noise2(z / 70, ns + 50)) : Math.max(.04, p.g * (1 + .30 * noise2(z / 95, ns + 50)))) * lerp(.35, 1, sstep(-10, 70, z));
      this.W[i] = p.w * (1 + .13 * noise2(z / 60, ns + 9)) + 3 * (1 - sstep(10, 90, z)) * (p.w < 7 ? 1 : 0) + (p.w < 7 ? 2.4 : 0) * sstep(len - 70, len - 10, z);
      if (def.city && def.sea && z > len + 30) this.G[i] = lerp(.08, .55, sstep(len + 30, len + 60, z));      // the quay ends, the bay begins
      const wa = p.wall || this.env.wall, open = sstep(40, 160, z); this.WL[i] = lerp(.12, lerp(wa[0], wa[1], clamp(.5 + .95 * noise2(z / 210, ns + 20), 0, 1)), open); this.WR[i] = lerp(.12, lerp(wa[0], wa[1], clamp(.5 + .95 * noise2(z / 190, ns + 70), 0, 1)), open);
      const E = open * (1 - sstep(len - 40, len, z)); this.HL[i] = (p.hl || 0) * E; this.HR[i] = (p.hr || 0) * E; if (p.hl > 0 || p.hr > 0) { if (p.hl > 0) this.WL[i] = .1; if (p.hr > 0) this.WR[i] = .1; } if (p.hl < 0) this.WL[i] = -.55; if (p.hr < 0) this.WR[i] = -.55;
      this.U[i] = (p.u || 0) * E; this.RO[i] = (p.ro ?? 1) * E; this.DU[i] = (p.du || 0) * E; this.IC[i] = p.sf === 'ice' ? 1 : 0; this.ST[i] = p.st ? 1 : 0; this.TU[i] = p.tun ? 1 : p.hall ? .34 : 0; this.WI[i] = (p.wi || 0) * E; if (this.AM) { this.AM[i] = p.city ? .03 : 1; if (p.city) this.WL[i] = this.WR[i] = 0; }
    }
    if (def.sea) for (let i = 0; i < n; i++) if (this.WR[i] > -.55) this.WR[i] = Math.min(this.WR[i], -.12);
    blur(Q, 9); blur(this.G, 14); blur(this.W, 14); for (const T of [this.WL, this.WR, this.HL, this.HR, this.U, this.RO, this.DU, this.IC, this.WI]) blur(T, 16); if (this.AM) blur(this.AM, 16); blur(this.ST, 5, 1); blur(this.TU, 4, 1);
    let x = 0, y = 0; for (let i = 0; i < n; i++) { const q = clamp(Q[i], -.87, .87), S = q / Math.sqrt(1 - q * q); this.X[i] = x; this.S[i] = S; this.C[i] = Math.sqrt(1 - q * q); this.H[i] = y; x += S * ZS; y -= this.G[i] * ZS; this.K[i] = i ? (Q[i] - Q[i - 1]) / ZS : 0; }
    const hw = 220; let acc = 0, cnt = 0, a0 = 0, b0 = 0; for (let i = 0; i < n; i++) { while (b0 < n && b0 <= i + hw) { acc += this.X[b0++]; cnt++; } while (a0 < i - hw) { acc -= this.X[a0++]; cnt--; } this.XS[i] = acc / cnt; } blur(this.K, 6);
    this.placeBranches(); this.placeFeatures(); this.placeSolids();
  }
  secAt(z) { const S = this.sec; for (const s of S) if (z < s.z1) return s; return S[S.length - 1]; }
  surfAt(z) { return this.secAt(z).p.sf || null; }
  // the name of the ground under a foot, a key of SURF
  floor(z, off) { if (this.wet(z)) return 'water'; const s = this.surfAt(z); if (off) return s === 'wet' ? 'wet' : this.env.off; return s || (this.env.snow ? 'snow' : 'dirt'); }
  at(T, z) { const f = clamp((z - Z0) / ZS, 0, this.n - 2), i = f | 0; return T[i] + (T[i + 1] - T[i]) * (f - i); }

  // ----- shortcuts: straight chords across the widest bends -----
  placeBranches() {
    const L = this.len, cand = []; this.br = [];
    for (let z = 80; z < L - 130; z += 5) for (const len of [50, 65, 80, 100, 125]) {
      if (z + len > L - 95 || this.sec.some(q => q.p.nobr && z < q.z1 + 8 && z + len > q.z0 - 8) || this.sec.some(q => q.p.w > 9 && z < q.z1 && z + len > q.z0)) continue;
      const a = this.at(this.X, z), b = this.at(this.X, z + len); let mx = 0;
      for (let q = 0; q <= len; q += 5) mx = Math.max(mx, Math.abs(lerp(a, b, q / len) - this.at(this.X, z + q)));
      if (mx > 9.5 && mx < 34) cand.push({ z0: z, z1: z + len, a, b, mx });
    }
    cand.sort((p, q) => q.mx - p.mx);
    for (const c of cand) if (this.br.length < (this.def.brn ?? 4) && this.br.every(b => c.z0 > b.z1 + 60 || c.z1 < b.z0 - 60)) {
      c.kind = this.def.br[this.br.length % this.def.br.length]; c.w = c.kind === 'tight' ? 1.7 : c.kind === 'skinny' ? 2.1 : 2.9; c.slope = (c.b - c.a) / (c.z1 - c.z0); this.br.push(c);
    }
    // up to two hidden loops that leave the trail and come back, with a cache at the far side
    const rs = RNG(this.def.seed * 619 + 1); let hid = 0; for (let t = 0; t < 900 && (hid < 2 && t < 400 || !hid); t++) { const len = t < 400 ? 60 : 48, z = rs.r(90, L - 170), s = this.secAt(z); if (z + len > s.z1 - 4 || s.p.nobr || s.p.w > 9 || s.p.c[0] === 'hair' || (s.p.f || []).some(f => ['gap', 'mega', 'crev', 'down'].includes(f[0])) || this.br.some(b => z < b.z1 + 14 && z + len > b.z0 - 14)) continue; const sd = rs() < .5 ? -1 : 1, a = this.at(this.X, z), b = this.at(this.X, z + len); let ok = true; for (let q = 0; q < len; q += 6) if (Math.abs(this.at(this.S, z + q) - (b - a) / len) > (t < 400 ? .32 : .5)) ok = false; if (!ok) continue; this.br.push({ z0: z, z1: z + len, a, b, mx: 0, kind: 'secret', w: 1.9, slope: (b - a) / len, off: sd * (this.at(this.W, z + len / 2) + 11.5) }); hid++; }
    this.br.sort((p, q) => p.z0 - q.z0);
  }
  branchX(b, z) { const q = (z - b.z0) / (b.z1 - b.z0); return lerp(b.a, b.b, q) + (b.off ? b.off * Math.sin(Math.PI * clamp(q, 0, 1)) ** 2 : 0); }
  bS(b, z) { if (!b.off) return b.slope; const D = b.z1 - b.z0, q = clamp((z - b.z0) / D, 0, 1); return b.slope + b.off * Math.sin(TAU * q) * Math.PI / D; }
  branchAt(z, pad = 0) { for (const b of this.br) if (z >= b.z0 - pad && z <= b.z1 + pad) return b; return null; }

  // ----- jumps, drops, rollers, streams -----
  placeFeatures() {
    const r = this.rnd, F = this.feat = [], L = this.len, fork = z => this.br.some(b => Math.abs(z - b.z0) < 24 || Math.abs(z - b.z1) < 24);
    const add = (type, z, o, br) => { const s = br ? br.slope : this.at(this.S, z), l = Math.hypot(1, s), f = Object.assign({ type, z, x: br ? this.branchX(br, z) : this.at(this.X, z), tx: s / l, tz: 1 / l, hw: (br ? br.w : this.at(this.W, z)) + 1, br: br || null, r0: 45, r1: 45, l0: 22, l1: 40 }, o); F.push(f); return f; };
    // trunks, roots and bars across the way are not part of a road race: stairs, drops, bends and other people are enough
    const make = (t, z, o, W, br) => {
      if (t === 'log' || t === 'root' || t === 'limb') return;
      if (t === 'table') add('table', z, { h: r.r(.7, 1.0), L: r.r(2, 3.5), ...o }, br);
      else if (t === 'ditch') { const f = add('gap', z, { G: r.r(3, 3.8), dep: 1.25, r0: 8, r1: 14, l0: 3, l1: 9, ...o }, br); f.kill = 99; }
      else if (t === 'drop') add('drop', z, { h: r.r(1.4, 2.4), ...o }, br);
      else if (t === 'down') add('drop', z, { h: 4.2, run: 26, land: 5, ...o }, br);
      else if (t === 'roll') { const q = { h: r.r(.5, .8), lam: r.r(7, 9), k: r.i(3, 4), ...o }; add('roll', z - q.lam * q.k / 2, { ...q, r1: q.lam * q.k + 6 }, br); }
      else if (t === 'log') add('log', z, { rad: r.r(.26, .36), r0: 4, r1: 4, ...o }, br);
      else if (t === 'root') add('root', z, { rad: r.r(.085, .125), sd: r() < .5 ? -1 : 1, r0: 3, r1: 3, ...o }, br);
      else if (t === 'limb') add('limb', z, { y: 1.02, rad: .24, tilt: r.r(-.10, .10), r0: 3, r1: 3, ...o }, br);
      else if (t === 'stream') { const f = add('stream', z, { r0: 20, r1: 20 }); f.tx = 0; f.tz = 1; f.y = this.at(this.H, z) - .75; }
      else if (t === 'crev') { const f = add('gap', z, { G: r.r(5.5, 7), dep: 16, lip: 1.0, r0: 20, r1: 40, l0: 60, l1: 80, ...o }, br); f.kill = 5.5; }
      else if (t === 'gap') { const G = o.G || r.r(3.6, 4.6), f = add('gap', z, { G, dep: o.lava ? 4.2 : 15, r0: 20, r1: 40, ...o, G }, br); f.kill = o.lava ? 2.5 : 5.5; }
    };
    // each section spreads its own features and nudges them to the straightest nearby spot
    for (const s of this.sec) {
      const list = []; for (const [t, o, c] of s.p.f || []) for (let i = 0; i < c; i++) list.push([t, o]); const N = list.length; if (!N) continue; if (N > 2 && s.i) for (let i = N - 1; i > 0; i--) if (r() < .5) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      const a = Math.max(s.z0 + 14, 60), b = Math.min(s.z1 - 14, L - 60); list.forEach(([t, o], i) => { const c = lerp(a, b, (i + .5) / N), span = Math.min(24, (b - a) / N * .3); let bz = c, bk = 9; for (let q = -span; q <= span; q += 3) { let k = 0; for (let e = -12; e <= 24; e += 6) k = Math.max(k, Math.abs(this.at(this.K, c + q + e))); if (fork(c + q)) k += 1; if (k < bk) { bk = k; bz = c + q; } } if (bk < 1) make(t, bz, o || {}, this.at(this.W, bz)); });
    }
    for (const b of this.br) { const D = b.z1 - b.z0, at = q => b.z0 + D * q; if (b.kind === 'jump') { make('log', at(.34), {}, b.w, b); make('drop', at(.68), { h: 1.9 }, b.w, b); } else if (b.kind === 'drop') make('drop', at(.55), { h: 2.2 }, b.w, b); else if (b.kind === 'secret') continue; else if (b.kind === 'tight') make('log', at(.5), {}, b.w, b);
      else { const G = Math.min(16, D * .28), z = at(.5) - G / 2; let near = 99; for (let q = -4; q <= G + 4; q += 3) near = Math.min(near, Math.abs(this.branchX(b, z + q) - this.at(this.X, z + q)) * this.at(this.C, z + q) - this.at(this.W, z + q)); if (near < 4.2) { b.kind = 'tight'; b.w = 1.7; make('log', at(.5), {}, b.w, b); continue; } add('gap', z, { G, dep: 11, r0: 20, r1: 45, l0: .4, l1: 2.6, kill: 4.5, skinny: 1 }, b); add('bridge', z + G / 2, { L: G + 5, kw: .60, r0: G / 2 + 6, r1: G / 2 + 6 }, b); } }
    this.fb = [];
    for (const f of F) for (let k = Math.floor((f.z - f.r0 - 16) / 16); k <= Math.floor((f.z + f.r1 + 16) / 16); k++) (this.fb[k + 8] = this.fb[k + 8] || []).push(f);
    this.bars = F.filter(f => f.type === 'log'); this.snags = F.filter(f => f.type === 'root'); this.limbs = F.filter(f => f.type === 'limb'); this.pits = F.filter(f => f.type === 'gap' && f.kill < 50); this.streams = F.filter(f => f.type === 'stream'); for (const b of F) if (b.type === 'bridge') { const e = u => this.h(b.x + b.tx * u, b.z + b.tz * u); b.y0 = e(-b.L / 2) + .04; b.y1 = e(b.L / 2) + .04; }
  }

  // ----- terrain height (mesh and physics share this one function) -----
  h(x, z) {
    const f = clamp((z - Z0) / ZS, 0, this.n - 2), i = f | 0, t = f - i, L = (T) => T[i] + (T[i + 1] - T[i]) * t;
    const X = L(this.X), c = L(this.C), H = L(this.H), W = L(this.W), d = x - X, n = d * c, an = Math.abs(n), E = this.env;
    // hillside
    const far = sstep(30, 150, Math.abs(d)), nf = far > 0 ? x - lerp(X, L(this.XS), far) : n, side = n > 0 ? L(this.WL) : L(this.WR), a = Math.max(0, Math.abs(nf) - W - 1);
    let g = a * a / (a + 14) * Math.abs(side); const cap = side > 0 ? 130 : 230; g = cap * (1 - Math.exp(-g / cap));
    let T = H + (side > 0 ? g : -g);
    const wh = n > 0 ? L(this.HL) : L(this.HR); if (wh > .1) T += wh * (.86 + .28 * noise2(x / 17, z / 17)) * sstep(.1, 3.2 + wh * .17, a); else if (wh < -.1) T += wh * sstep(.6, 6 - wh * .22, a);
    const am = sstep(W, W + 16, an) * E.amp * (this.AM ? L(this.AM) : 1);
    if (am > 0) {
      T += am * (fbm(x / 23, z / 23, 3) * 2.6 + fbm(x / 90 + 7, z / 90, 2) * 11 * sstep(12, 70, an));
      if (E.mesa) { const q = fbm(x / 60 + 3, z / 60 + 8, 3) + .15; T += sstep(.12, .2, q) * 26 * sstep(22, 40, an) + sstep(.3, .36, q) * 20 * sstep(30, 50, an); }
      else if (E.amp > 1.5) T += am * ridged(x / 38, z / 38, 3) * 9 * sstep(10, 45, an);
    }
    // trail bed: banked corners, ruts and chatter
    const K = L(this.K), m = 1 - sstep(W * .82, W + 4.6, an);
    let y = T;
    const ro = L(this.RO), rough = (noise2(x * .9, z * .9) * .035 + noise2(x * .27, z * .27) * .11) * Math.min(ro, 1.6) + (ro > 1.7 ? (ro - 1.7) * (Math.abs(noise2(x * .43, z * .43)) * .15 + noise2(x * 1.1, z * 1.1) * .035) : 0), st = L(this.ST), HB = st > .01 ? lerp(H, (() => { const k = Math.floor(z / 1.4), q = z / 1.4 - k, h0 = this.at(this.H, k * 1.4), h1 = this.at(this.H, k * 1.4 + 1.4); return lerp(h0, h1, sstep(.74, 1, q)); })(), st) : H, up = L(this.U);
    const b = this.branchAt(z);
    if (b) {
      const bx = this.branchX(b, z), bc = 1 / Math.hypot(1, this.bS(b, z)), bn = Math.abs(x - bx) * bc, q = (z - b.z0) / (b.z1 - b.z0), bm = (1 - sstep(b.w * .9, b.w + 12, bn)) * sstep(0, .04, q) * (1 - sstep(.96, 1, q));
      if (bm > 0) y = lerp(y, H + rough * 2.2 + .02 * bn * bn, bm);
      // shoulder between the two lines stays rideable
    }
    if (m > 0) { const bank = clamp(K * 3, -.13, .13), edge = sstep(W * .55, W + 1.5, an); y = lerp(y, HB + up * .034 * Math.min(an, W + 2.5) ** 2 + n * bank * sstep(0, W, an) + rough + edge * .35 * (bank * n > 0 ? 1.7 : .7), m); }
    const du = L(this.DU); if (du > .02) y += du * (Math.sin(z / 5.4 + noise2(x / 21, z / 44) * 3.2) * .42 + noise2(x / 15, z / 21) * .62) * (1 - .5 * sstep(60, 160, an));
    // features
    const fl = this.fb && this.fb[Math.floor(z / 16) + 8];
    if (fl) for (const F of fl) {
      if (F.type === 'bridge' || F.type === 'log' || F.type === 'root' || F.type === 'limb') continue;
      const dx = x - F.x, dz = z - F.z, u = dx * F.tx + dz * F.tz, v = Math.abs(dx * F.tz - dz * F.tx);
      if (F.type === 'stream') { const bd = 1 - sstep(3.5, 11, Math.abs(u)); if (bd > 0) { const fa = 1 - sstep(90, 200, v); y = lerp(y, F.y - .25 + noise2(x * .5, z * .5) * .16 + Math.max(0, v - 25) * .02, bd * fa); } continue; }
      if (F.type === 'gap') { if (F.lip && u < 1 && v < F.hw + 5) y += F.lip * sstep(-13, 0, u) * (1 - sstep(.2, .9, u)) * (1 - sstep(F.hw, F.hw + 5, v)); const lat = 1 - sstep(F.hw + F.l0, F.hw + F.l1, v), q = sstep(.6, 2.2, u) * (1 - sstep(F.G - .5, F.G + 1.2, u)); if (q > 0 && lat > 0) y -= q * lat * (F.dep + noise2(x * .2, z * .2) * (F.lava ? .3 : 2)); continue; }
      const lat = 1 - sstep(F.hw, F.hw + 5, v); if (lat <= 0) continue;
      let q = 0;
      if (F.type === 'table') q = F.h * sstep(-6, .8, u) * (1 - sstep(F.L, F.L + 6, u));
      else if (F.type === 'drop') q = u < 0 ? F.h * sstep(F.run ? -44 : -42, -4, u) : F.h * (1 - sstep(0, .9, u) * (F.run ? .55 : 1) - (F.run ? .45 * sstep(1, F.run, u) : 0));
      else if (F.type === 'roll' && u > 0 && u < F.lam * F.k) q = F.h * .5 * (1 - Math.cos(TAU * u / F.lam));
      y += q * lat;
    }
    return y;
  }
  // planks above the ground; y lets a runner pass below or beside them
  ramp(x, z, y) {
    const fl = this.fb[Math.floor(z / 16) + 8]; if (!fl) return -1e9;
    for (const k of fl) if (k.type === 'bridge') { const dx = x - k.x, dz = z - k.z, u = dx * k.tx + dz * k.tz, v = dx * k.tz - dz * k.tx; if (Math.abs(u) < k.L / 2 && Math.abs(v) < k.kw) { const s = lerp(k.y0, k.y1, u / k.L + .5); if (y > s - .7) return s; } }
    return -1e9;
  }
  ground(x, z, y) { return Math.max(this.h(x, z), this.ramp(x, z, y)); }
  // where a point sits relative to the nearest line
  info(x, z) {
    const n = (x - this.at(this.X, z)) * this.at(this.C, z), w = this.at(this.W, z), b = this.branchAt(z), o = { n, w, on: Math.abs(n) < w + 1, br: null };
    if (b) { const bn = (x - this.branchX(b, z)) / Math.hypot(1, this.bS(b, z)); if (Math.abs(bn) - b.w < Math.abs(n) - w) { o.n = bn; o.w = b.w; o.on = Math.abs(bn) < b.w + 1; o.br = b; } }
    return o;
  }
  edge(x, z) { const o = this.info(x, z); return Math.abs(o.n) - o.w; }
  // a leaning trunk covers most of the trail: from one edge to a third of the way past the middle
  limbEnds(f) { const X = [f.tz, 0, -f.tx], s = f.tilt > 0 ? 1 : -1, P = v => { const x = f.x + X[0] * v, z = f.z + X[2] * v; return [x, this.h(x, z), z]; }, a = P(s * (f.hw + .4)), b = P(-s * f.hw * .36), y = Math.max(a[1], b[1]); a[1] = y + f.y + f.rad + .12; b[1] = y + f.y + f.rad; return [a, b]; }
  wet(z) { return this.streams.some(s => Math.abs(z - s.z) < 5); }

  // ----- trees, rocks, plants -----
  placeSolids() {
    const r = RNG(this.def.seed * 131 + 5), E = this.env, L = this.end; this.trees = []; this.rocks = []; this.bush = []; this.tufts = []; this.pebbles = []; this.solid = [];
    const push = (o) => { const k = Math.floor((o.z + 90) / 8); (this.solid[k] = this.solid[k] || []).push(o); };
    const slope = (x, z) => { const a = this.h(x + 1, z) - this.h(x - 1, z), b = this.h(x, z + 1) - this.h(x, z - 1); return Math.hypot(a, b) / 2; };
    const nearStream = z => this.streams.some(s => Math.abs(z - s.z) < 9);
    const inGap = (x, z) => this.feat.some(f => f.type === 'gap' && z > f.z - 4 && z < f.z + f.G + 5 && Math.abs(x - f.x) < f.hw + 40);
    const pickTree = () => { let q = r(), s = 0; for (const [k, p] of E.trees) { s += p; if (q < s) return k; } return E.trees[0][0]; };
    const count = Math.round(L * 2.3 * E.density * 1.6);
    for (let i = 0; i < count; i++) {
      const z = r.r(-60, L), near = r() < .66, d = (near ? 6 + 52 * r() ** 1.25 : 45 + 260 * r() ** 1.3) * (r() < .5 ? -1 : 1), x = this.at(this.X, z) + d, e = this.edge(x, z);
      const sc = this.secAt(z).p, dn = Math.min(1, (sc.td ?? 1) / 1.6); if (r() > (e < 45 ? dn : .625) || (sc.tun && e < 34)) continue; if (e < (sc.tc ?? 3.1) || (z < 34 && z > -34 && e < 8) || nearStream(z) || inGap(x, z)) continue;
      if (noise2(x / 34 + 40, z / 34) * E.clump < -.12 + r() * .25 && E.clump > .3) continue;
      if (slope(x, z) > (e < 40 ? 1.05 : 1.5)) continue;
      const k = pickTree(), s = (k === 5 ? r.r(.7, 1.3) : r.r(.68, 1.35) * (e < 6 ? .85 : 1)), y = this.h(x, z), o = { x, y, z, s, a: r() * TAU, k, t: r.r(.78, 1.16) };
      this.trees.push(o); if (e < 45) push({ x, z, y, r: (k === 5 ? .32 : k === 6 ? .28 : .27) * s, h: 6 * s, t: 'tree' });
    }
    const rk = Math.round(L * .42 * E.rocks);
    for (let i = 0; i < rk; i++) {
      const z = r.r(60, L), x = this.at(this.X, z) + (3 + 60 * r() ** 1.5) * (r() < .5 ? -1 : 1), e = this.edge(x, z); if (e < 1.9 || inGap(x, z) || this.at(this.TU, z) > 0 && e < 30) continue;
      const s = r.r(.35, 1) * (1 + r() ** 5 * 4.5) * (e < 5 ? .62 : 1), y = this.h(x, z); if (e < 1.5 + s * 1.1) continue;
      this.rocks.push({ x, y: y - s * .22, z, s, a: r() * TAU, k: 7 + r.i(0, 2), t: r.r(.8, 1.15) }); if (e < 40) push({ x, z, y, r: s * .82, h: s * .85, t: 'rock' });
    }
    // boulders that narrow the trail, as many as the section asks for
    for (const q of this.sec) for (let i = 0, m = Math.round((q.z1 - q.z0) / 100 * (q.p.bo ?? .35)); i < m; i++) { const z = r.r(Math.max(200, q.z0 + 6), Math.min(this.len - 60, q.z1 - 6)); if (this.feat.some(f => z > f.z - 30 && z < f.z + 40) || this.br.some(b => Math.abs(z - b.z0) < 20)) continue; const w = this.at(this.W, z), sd = r() < .5 ? -1 : 1, x = this.at(this.X, z) + sd * w / this.at(this.C, z) * r.r(q.p.bo > 2 ? .18 : .45, .9), s = r.r(.4, .78), y = this.h(x, z); this.rocks.push({ x, y: y - s * .2, z, s, a: r() * TAU, k: 7 + r.i(0, 2), t: 1 }); push({ x, z, y, r: s * .8, h: s * .8, t: 'rock' }); }
    const ob = 0;
    for (let i = 0; i < ob; i++) {
      const z = r.r(230, this.len - 60); if (this.feat.some(f => z > f.z - 34 && z < f.z + 52) || this.br.some(b => Math.abs(z - b.z0) < 24)) continue;
      const w = this.at(this.W, z), side = r() < .5 ? -1 : 1, x = this.at(this.X, z) + side * w * r.r(.45, .85), s = r.r(.45, .75), y = this.h(x, z);
      this.rocks.push({ x, y: y - s * .2, z, s, a: r() * TAU, k: 7 + r.i(0, 2), t: 1 }); push({ x, z, y, r: s * .8, h: s * .8, t: 'rock' });
    }
    for (const b of this.br) if (b.off && E.bush) for (const q of [.10, .13, .88]) for (const e of [-1.3, 0, 1.3]) { const z = lerp(b.z0, b.z1, q), x = this.branchX(b, z) + Math.sign(b.off) * 1.4 + e; this.bush.push({ x, y: this.h(x, z) - .05, z, s: 1.25, a: r() * TAU, k: E.bush[0], t: 1 }); }
    if (E.bush) for (let i = 0; i < L * 1.1 * E.bush[1]; i++) {
      const z = r.r(-60, L), x = this.at(this.X, z) + (3 + 32 * r() ** 1.4) * (r() < .5 ? -1 : 1); if (this.edge(x, z) < .7 || nearStream(z) || inGap(x, z)) continue;
      this.bush.push({ x, y: this.h(x, z) - .05, z, s: r.r(.6, 1.25), a: r() * TAU, k: E.bush[0], t: r.r(.75, 1.15) });
    }
    for (let i = 0; i < L * 27 * E.tuft; i++) {
      const z = r.r(-60, L), x = this.at(this.X, z) + (2 + 24 * r() ** 1.25) * (r() < .5 ? -1 : 1), e = this.edge(x, z); if (e < -.2 + r() * .7 || nearStream(z)) continue;
      this.tufts.push({ x, y: this.h(x, z) - .03, z, s: r.r(.35, .85) * (e < 1 ? .6 : 1), a: r() * TAU, k: 1, t: r.r(.7, 1.2) });
    }
    for (let i = 0; i < L * 2.2 * Math.min(1.6, .5 + E.rocks * .4); i++) {
      const z = r.r(-60, L), x = this.at(this.X, z) + r.r(-1, 1) * (this.at(this.W, z) + 5), e = this.edge(x, z), s = e < 0 ? r.r(.03, .09) : r.r(.06, .22);
      this.pebbles.push({ x, y: this.h(x, z) - s * .2, z, s, a: r() * TAU, k: 7 + r.i(0, 2), t: r.r(.75, 1.2) });
    }
  }
  near(x, z, out) { out.length = 0; const k = Math.floor((z + 90) / 8); for (let i = k - 1; i <= k + 1; i++) { const l = this.solid[i]; if (l) for (const s of l) out.push(s); } return out; }

  // ----- terrain mesh in strips along the course -----
  mesh() {
    const off = []; for (let i = 0; i <= 11; i++) off.push(i); for (let q = 13; q <= 52; q += 2.5) off.push(q); off.push(60, 70, 84, 102, 126, 158, 200, 255, 330, 430);
    const cols = [...off.slice(1).map(v => -v).reverse(), ...off], nc = cols.length, rows = [];
    for (let z = -84; z < this.end;) { rows.push(z); const near = this.feat.some(f => z > f.z - 14 && z < f.z + 30); const q = this.secAt(z).p; z += this.at(this.ST, z) > .1 ? .42 : near ? .75 : q.c[0] === 'hair' || q.ro > 3 || q.du ? 1.3 : 2; }
    const nr = rows.length, P = new Float32Array(nr * nc * 3), H = new Float32Array(nr * nc), A = new Uint8Array(nr * nc * 8);
    for (let j = 0; j < nr; j++) { const z = rows[j], cx = this.at(this.X, z); for (let i = 0; i < nc; i++) { const k = j * nc + i, x = cx + cols[i], y = this.h(x, z); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; H[k] = y; } }
    // darkening under tree cover
    const CS = 5, occ = new Map(); for (const t of this.trees) if (t.k < 5 || t.k === 13) { const cx = Math.floor(t.x / CS), cz = Math.floor(t.z / CS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const key = (cx + a) * 100003 + cz + b; occ.set(key, (occ.get(key) || 0) + (a || b ? .13 : .34) * t.s); } }
    for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
      const k = j * nc + i, il = Math.max(0, i - 1), ir = Math.min(nc - 1, i + 1), ju = Math.max(0, j - 1), jd = Math.min(nr - 1, j + 1), a = (j * nc + il) * 3, b = (j * nc + ir) * 3, c = (ju * nc + i) * 3, d = (jd * nc + i) * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], wx = P[d] - P[c], wy = P[d + 1] - P[c + 1], wz = P[d + 2] - P[c + 2];
      // w x u with u.z = 0
      let nx = -wz * uy, ny = wz * ux, nz = wx * uy - wy * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const x = P[k * 3], z = P[k * 3 + 2], inf = this.info(x, z), e = Math.abs(inf.n) - inf.w, trail = 1 - sstep(-1.3, 1.1, e + noise2(x * .35, z * .35) * .9);
      const cut = 1 - sstep(.72, .87, ny + noise2(x * .11, z * .11) * .07), key = Math.floor(x / CS) * 100003 + Math.floor(z / CS), ao = clamp(1 - (occ.get(key) || 0) * .55, .34, 1);
      const o = k * 8; A[o] = nx * 127; A[o + 1] = ny * 127; A[o + 2] = nz * 127; const sc0 = this.secAt(z), sf = this.surfAt(z), tu = this.at(this.TU, z), onT = e < 1.5 ? 1 : 0; A[o + 3] = this.env.pave ? (sc0.p.city || sc0.p.tun ? clamp(e / 8, -1, .9) : 1) * 127 : this.env.rich ? clamp((inf.n - clamp(this.at(this.K, z) * 38, -.5, .5) * inf.w) / 4, -1, 1) * 127 : this.at(this.IC, z) * (1 - sstep(0, 5, e)) * 127; const sl = sf === 'wet' ? sstep(sc0.z0, sc0.z0 + 5, z) * (1 - sstep(sc0.z1 - 5, sc0.z1, z)) : 0; A[o + 4] = trail * 255 * (sf === 'sand' && this.at(this.DU, z) > .5 && !this.env.pave ? .35 : 1) * (1 - .93 * sl); A[o + 5] = Math.max(cut, sf === 'stone' && onT ? .52 : 0) * 255; A[o + 6] = ao * (tu > 0 && e < 9 ? lerp(1, .5, tu) : 1) * 255; A[o + 7] = this.mist && this.mist.length && z > this.mist[0] + 20 && z < this.mist[1] - 10 && e < 26 && noise2(x * .13, z * .13) > .02 ? 235 : sl > 0 && e < 3 ? sl * (1 - sstep(.5, 3, e)) * (150 + 60 * noise2(x * .16, z * .07)) : this.wet(z) || (sf === 'mud' || sf === 'river') && e < 1 ? 255 : (1 - sstep(5, 9, Math.min(99, ...this.streams.map(s => Math.abs(z - s.z))))) * 255;
    }
    const strips = [], RS = 24;
    for (let j = 0; j < nr - 1; j += RS) {
      const je = Math.min(nr - 1, j + RS), idx = new Uint32Array((je - j) * (nc - 1) * 6); let q = 0, y0 = 1e9, y1 = -1e9;
      for (let a = j; a < je; a++) for (let i = 0; i < nc - 1; i++) { const p = a * nc + i, s = p + nc; idx[q++] = p; idx[q++] = s; idx[q++] = p + 1; idx[q++] = p + 1; idx[q++] = s; idx[q++] = s + 1; }
      for (let a = j * nc; a < (je + 1) * nc; a++) { y0 = Math.min(y0, H[a]); y1 = Math.max(y1, H[a]); }
      strips.push({ idx, z0: rows[j], z1: rows[je], y0, y1, x: this.at(this.X, (rows[j] + rows[je]) / 2) });
    }
    return { P, A, strips };
  }
  profile(n) { const o = []; for (let i = 0; i < n; i++) o.push([this.at(this.X, i / (n - 1) * this.len), this.at(this.H, i / (n - 1) * this.len)]); return o; }
}
