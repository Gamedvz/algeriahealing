'use strict';
// ---------- the runner: one mesh skinned to 15 bones ----------
const B = { pelvis: 0, chest: 1, head: 2, uaL: 3, faL: 4, haL: 5, uaR: 6, faR: 7, haR: 8, thL: 9, shL: 10, ftL: 11, thR: 12, shR: 13, ftR: 14, tL: 15, tR: 16, N: 17 };
const MAT = { hair: 0, eye: 1, rubber: 2, dark: 3, jersey: 4, jersey2: 5, pants: 6, skin: 7, cap: 8, cap2: 9, lens: 10, sock: 11, shoe: 12, shoe2: 13, metal: 14, strap: 15 };
const RIG = { hipX: .095, hipY: -.05, shX: .185, shY: .425, neckY: .50, ua: .29, fa: .27, th: .43, sh: .43, chestY: .2, sole: .088 };

class SkinMesh {
  constructor(k = 1) { this.v = []; this.i = []; this.start = 0; this.k = k; }   // k: share of the full roundness
  begin() { this.start = this.v.length; this.i0 = this.i.length; }
  vert(p, b0, b1, w, m) { this.v.push({ p, n: [0, 0, 0], b0, b1, w, m }); return this.v.length - 1; }
  end() {
    for (let k = this.i0; k < this.i.length; k += 3) {
      const a = this.v[this.i[k]], b = this.v[this.i[k + 1]], c = this.v[this.i[k + 2]], n = V.cross(V.sub(b.p, a.p), V.sub(c.p, a.p));
      for (const q of [a, b, c]) q.n = V.add(q.n, n);
    }
    for (let k = this.start; k < this.v.length; k++) this.v[k].n = V.norm(this.v[k].n);
  }
  // rings: {c:[x,y,z], x:axis*radius, y:axis*radius, b0,b1,w,m}
  loft(rings, seg, cap = true) {
    seg = Math.max(4, Math.round(seg * this.k)); this.begin(); const id = [];
    for (const r of rings) { const row = []; for (let s = 0; s <= seg; s++) { const a = s / seg * TAU, e = r.e || 1, ca = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, sa = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e; row.push(this.vert([r.c[0] + r.x[0] * ca + r.y[0] * sa, r.c[1] + r.x[1] * ca + r.y[1] * sa, r.c[2] + r.x[2] * ca + r.y[2] * sa], r.b0, r.b1 ?? r.b0, r.w || 0, r.m)); } id.push(row); }
    for (let j = 0; j < id.length - 1; j++) for (let s = 0; s < seg; s++) { const a = id[j][s], b = id[j][s + 1], c = id[j + 1][s], d = id[j + 1][s + 1]; this.i.push(a, b, c, b, d, c); }
    if (cap) for (const [j, f] of [[0, 1], [id.length - 1, 0]]) { const r = rings[j], c = this.vert(r.c.slice(), r.b0, r.b1 ?? r.b0, r.w || 0, r.m); for (let s = 0; s < seg; s++) f ? this.i.push(c, id[j][s + 1], id[j][s]) : this.i.push(c, id[j][s], id[j][s + 1]); }
    // weld the seam normals
    this.end(); for (const row of id) { const n = V.norm(V.add(this.v[row[0]].n, this.v[row[seg]].n)); this.v[row[0]].n = n; this.v[row[seg]].n = n; }
  }
  tube(a, b, ra, rb, seg, bone, m, flat = 1) {
    const d = V.norm(V.sub(b, a)), t = Math.abs(d[0]) > .9 ? [0, 1, 0] : [1, 0, 0], y = V.norm(V.cross(d, t)), x = V.cross(y, d);
    this.loft([{ c: a, x: V.mul(x, ra * flat), y: V.mul(y, ra), b0: bone, m }, { c: b, x: V.mul(x, rb * flat), y: V.mul(y, rb), b0: bone, m }], seg);
  }
  path(pts, r, seg, bone, m) { for (let k = 0; k < pts.length - 1; k++) this.tube(pts[k], pts[k + 1], r, r, seg, bone, m); }
  ball(c, r, bone, m, seg = 8, rings = 5) { const R = []; for (let k = 0; k <= rings; k++) { const a = (k / rings - .5) * Math.PI, q = Math.max(.02, Math.cos(a)); R.push({ c: [c[0], c[1] + Math.sin(a) * r[1], c[2]], x: [r[0] * q, 0, 0], y: [0, 0, r[2] * q], b0: bone, m }); } this.loft(R, seg); }
  // ring around the x axis with radius function
  torus(c, R, r, n, seg, bone, m, tread = 0, flat = 0) {
    if (this.k < 1) { n = Math.max(8, Math.round(n * this.k / 2) * 2); seg = Math.max(4, Math.round(seg * this.k)); if (typeof m === 'function') { const f = m, k = this.k; m = j => f(Math.round(j / k)); } } this.begin(); const id = [];
    for (let k = 0; k <= n; k++) { const a = k / n * TAU, row = []; for (let s = 0; s <= seg; s++) { const q = s / seg * TAU, out = Math.cos(q), t = tread && out > .1 ? ((k + (s & 1)) & 1) * tread : 0, rr = R + out * (r + t); row.push(this.vert(flat ? [c[0] + Math.cos(a) * rr, c[1] + Math.sin(q) * r, c[2] + Math.sin(a) * rr] : [c[0] + Math.sin(q) * (r + t * .5), c[1] + Math.cos(a) * rr, c[2] + Math.sin(a) * rr], bone, bone, 0, typeof m === 'function' ? m(k) : m)); } id.push(row); }
    for (let k = 0; k < n; k++) for (let s = 0; s < seg; s++) { const a = id[k][s], b = id[k][s + 1], e = id[k + 1][s], d = id[k + 1][s + 1]; this.i.push(a, e, b, e, d, b); }
    this.end();
  }
  box(c, h, bone, m, rx = 0) {
    const cs = Math.cos(rx), sn = Math.sin(rx), T = p => [c[0] + p[0], c[1] + p[1] * cs - p[2] * sn, c[2] + p[1] * sn + p[2] * cs];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { this.begin(); const u = (ax + 1) % 3, w = (ax + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = a * h[u]; p[w] = b * h[w]; return this.vert(T(p), bone, bone, 0, m); }); s > 0 ? this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); this.end(); }
  }
  build() {
    const n = this.v.length, d = new ArrayBuffer(n * 20), f = new Float32Array(d), b = new Uint8Array(d), s = new Int8Array(d);
    this.v.forEach((v, k) => { f.set(v.p, k * 5); const o = k * 20 + 12; s[o] = v.n[0] * 127; s[o + 1] = v.n[1] * 127; s[o + 2] = v.n[2] * 127; b[o + 3] = v.m; b[o + 4] = v.b0; b[o + 5] = v.b1; b[o + 6] = v.w * 255; });
    const vb = GLX.buf(d), ib = GLX.buf(new Uint16Array(this.i), gl.ELEMENT_ARRAY_BUFFER);
    return { vao: GLX.vao([{ buf: vb, attrs: [[0, 3, gl.FLOAT, false, 20, 0], [1, 3, gl.BYTE, true, 20, 12], [2, 4, gl.UNSIGNED_BYTE, false, 20, 15]] }], ib), n: this.i.length };
  }
}

// ---------- helpers for smooth shapes ----------
const catm = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// rounds a list of number rows by a spline; the last column of every row (its material) keeps its place
function smoothRows(L, n) { if (n < 2) return L; const o = []; for (let i = 0; i < L.length - 1; i++) { const a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(L.length - 1, i + 2)]; for (let k = 0; k < n; k++) o.push(b.map((v, j) => typeof v === 'number' && j < b.length - 1 ? catm(a[j], b[j], c[j], d[j], k / n) : v)); } o.push(L[L.length - 1]); return o; }
// a tube through points [x, y, z, half width, half height, weight on the second bone, material]
SkinMesh.prototype.run = function (pts, seg, b0, b1, n = 1, e = .85) {
  const P = smoothRows(pts, Math.max(1, Math.round(n * this.k))), X0 = [1, 0, 0]; this.loft(P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = V.norm(V.sub(b, a)), t = Math.abs(d[0]) > .9 ? [0, 1, 0] : X0, y = V.norm(V.cross(d, t)), x = V.cross(y, d); return { c: [p[0], p[1], p[2]], x: V.mul(x, Math.max(.002, p[3])), y: V.mul(y, Math.max(.002, p[4])), b0, b1, w: clamp(p[5], 0, 1), m: p[6], e }; }), seg);
};
// numbers built from straight strokes, drawn on a surface. o origin, r right, u up, both scaled to one digit height
SkinMesh.prototype.digits = function (txt, o, r, u, h, bone, b1, w, m, lift) {
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' }, W = h * .52, T = h * .15, G = { a: [0, 1, 1, 1], b: [1, 1, 1, .5], c: [1, .5, 1, 0], d: [0, 0, 1, 0], e: [0, .5, 0, 0], f: [0, 1, 0, .5], g: [0, .5, 1, .5] }, tot = txt.length * W + (txt.length - 1) * h * .26, n = V.cross(r, u);
  [...txt].forEach((c, k) => { const x0 = -tot / 2 + k * (W + h * .26); for (const s of SEG[c]) { const [a, b, d, e] = G[s], x1 = x0 + Math.min(a, d) * W - T / 2, x2 = x0 + Math.max(a, d) * W + T / 2, y1 = (Math.min(b, e) - .5) * h - T / 2, y2 = (Math.max(b, e) - .5) * h + T / 2; this.begin(); const q = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => this.vert(V.add(o, V.add(V.add(V.mul(r, x), V.mul(u, y)), V.mul(n, lift(x, y)))), bone, b1, w(y), m)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); this.end(); } });
};

// ---------- people ----------
// q: 1 close up, .5 middle distance, 0 far away. st: build, hair, clothes (see RUNNERS and OUTFITS in data.js)
function buildRunner(q, st) {
  const m = new SkinMesh(q === .5 ? .6 : 1), hi = q > 0, k = st.bulk || 1, N = q > .5 ? 2 : 1, J = MAT.jersey, J2 = MAT.jersey2, P = MAT.pants, SK = MAT.skin, SO = MAT.sock, SH = MAT.shoe, S2 = MAT.shoe2, HR = MAT.hair, DK = MAT.dark;
  const waist = st.waist || 1, sho = st.sho || 1, bel = st.belly || 0, bust = st.bust || 0, loose = st.fit === 'tight' ? 0 : .012, top = st.top || 'tee', tank = top === 'tank', long = top === 'long';
  // torso: [height, half width, half depth, forward, chest weight, material]
  const T = [[-.13, .105, .092, 0, 0, P], [-.09, .150, .122, -.010, 0, P], [-.03, .166, .134 + bel * .2, -.012 + bel * .1, 0, P], [.018, .162 + bel * .15, .124 + bel * .5, -.004 + bel * .4, .02, P], [.036, .163 + bel * .2, .125 + bel * .6, -.002 + bel * .5, .06, MAT.strap], [.050, .164 * waist + bel * .3 + loose, .122 + bel * .7 + loose, .002 + bel * .6, .12, J2], [.066, .160 * waist + bel * .3 + loose, .119 + bel * .75 + loose, .002 + bel * .65, .2, J], [.12, .153 * waist + bel * .35 + loose * .6, .113 + bel * .8, .006 + bel * .7, .42, J], [.20, .160 * waist + bel * .2, .118 + bel * .45, .006 + bel * .4, .75, J], [.28, .178, .126 + bust * .5, .004 + bust * .6, 1, st.band ? J2 : J], [.345, .196 * sho, .126 + bust * .3, -.002 + bust * .3, 1, J], [.40, (tank ? .186 : .206) * sho, .114, -.008, 1, J], [.432, (tank ? .186 : .200) * sho, .092, -.009, 1, tank ? SK : J], [.456, .150 * sho, .078, -.008, 1, tank ? SK : J], [.478, .096, .068, -.004, 1, tank ? SK : J], [.492, .068, .064, .002, 1, tank ? SK : J2], [.510, .055, .056, .006, 1, SK], [.56, .051, .054, .012, 1, SK]];
  m.loft(smoothRows(T, N).map(([y, x, z, o, w, mt]) => ({ c: [0, y, o], x: [x * k, 0, 0], y: [0, 0, z * k], b0: B.pelvis, b1: B.chest, w: clamp(w, 0, 1), m: mt, e: .88 })), hi ? 22 : 8);
  if (hi) { // race number on a white bib, back and front
    const deep = (y, s) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const a = T[i], b = T[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), q = j => lerp(a[j], b[j], t); return [q(1) * k, q(2) * k, q(3)]; };
    for (const [s, y0] of [[-1, .27], [1, .225]]) { const sh = 0, f = (x, y) => { const [rx, rz, o] = deep(y, s); return rz * Math.max(.05, 1 - Math.abs(x / rx) ** 2.27) ** .44 + s * o + .006; }; m.begin(); const id = []; for (let j = 0; j <= 4; j++) { const row = []; for (let i = 0; i <= 8; i++) { const x = (i / 8 - .5) * .21, y = y0 + (j / 4 - .5) * .15; row.push(m.vert([x * -s, y, s * f(x, y)], B.pelvis, B.chest, clamp((y - .05) * 4, 0, 1), MAT.eye)); } id.push(row); } for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const [a, b, c, d] = [id[j][i], id[j][i + 1], id[j + 1][i], id[j + 1][i + 1]]; m.i.push(a, c, b, b, c, d); } m.end(); m.digits(st.no || '7', [0, y0, sh], [s, 0, 0], [0, 1, 0], .098, B.pelvis, B.chest, y => clamp((y + y0 - .05) * 4, 0, 1), DK, (x, y) => f(x, y + y0) + .005); }
  }
  // limbs hang straight down in the bind pose: [down, half width, half depth, forward, material]
  const limb = (x0, y0, list, b0, b1, joint, kk = k) => m.loft(smoothRows(list, N).map(([d, rx, rz, oz, mt]) => ({ c: [x0, y0 - d, oz], x: [rx * kk, 0, 0], y: [0, 0, rz * kk], b0, b1, w: sstep(joint - .06, joint + .06, d), m: mt })), hi ? 14 : 6);
  for (const s of [1, -1]) {
    const L = s > 0, sx = s * RIG.shX, hx = s * RIG.hipX, UA = L ? B.uaL : B.uaR, FA = L ? B.faL : B.faR, TH = L ? B.thL : B.thR, SN = L ? B.shL : B.shR, A = long ? J : SK, sm = st.arm || 1;
    limb(sx, RIG.shY, [[-.040, .012, .020, 0, tank ? SK : J], [-.030, .034, .046, 0, tank ? SK : J], [-.008, .053, .062, 0, tank ? SK : J], [.03, .061, .069, 0, tank ? SK : J], ...(top === 'tee' ? [[.10, .064, .068, 0, J], [.135, .066, .069, 0, J2], [.148, .067, .070, 0, J2], [.152, .046, .050, 0, SK]] : [[.10, .056, .062, 0, A], [.15, .050, .056, 0, A]]), [.20, .046, .052, .004, A], [.255, .041, .044, .002, A], [.29, .042, .043, -.004, A], [.335, .044, .046, .002, A], [.40, .040, .044, .004, A], [.48, .031, .034, .002, A], [.530, .024, .029, 0, long ? J2 : SK], [.560, .023, .029, 0, SK]].map(r => [r[0], r[1] * sm, r[2] * sm, r[3], r[4]]), UA, FA, RIG.ua);
    // half-closed hand: palm, fingers, thumb
    const wy = RIG.shY - RIG.ua - RIG.fa, hb = L ? B.haL : B.haR; m.loft(smoothRows([[.018, .023, .029, 0, SK], [-.02, .021, .038, .002, SK], [-.055, .019, .041, .004, SK], [-.085, .017, .039, .006, SK], [-.098, .010, .031, .008, SK]], N).map(([y, x, z, o, mt]) => ({ c: [sx, wy + y, o], x: [x, 0, 0], y: [0, 0, z], b0: hb, m: mt, e: .8 })), hi ? 11 : 5);
    if (hi) { for (let i = 0; i < 4; i++) { const z = -.026 + i * .0195 + .006, l = [.85, 1, 1.05, .92][i], r = .0092; m.run([[sx - s * .002, wy - .086, z, r, r, 0, SK], [sx - s * .006, wy - .088 - .034 * l, z, r, r, 0, SK], [sx - s * .026, wy - .092 - .052 * l, z, r * .95, r * .95, 0, SK], [sx - s * .042, wy - .088 - .036 * l, z, r * .8, r * .8, 0, SK]], 7, hb, hb, 2, 1); } m.run([[sx - s * .008, wy - .030, .034, .011, .011, 0, SK], [sx - s * .022, wy - .056, .050, .011, .011, 0, SK], [sx - s * .034, wy - .082, .048, .009, .009, 0, SK]], 7, hb, hb, 2, 1); }
    if (st.watch && L) m.torus([sx, wy + .035, 0], .031, .008, hi ? 16 : 8, 5, FA, DK, 0, 1);
    // legs: loose shorts that end above the knee, or tights
    const tights = st.legs === 'tights', short = st.legs === 'mini' ? -.07 : 0, bare = tights ? P : SK;
    const lg = tights ? [[-.09, .07, .08, 0, P], [-.03, .096, .108, -.004, P], [.05, .100, .110, 0, P], [.15, .092, .102, .002, P], [.27, .079, .086, .004, P], [.36, .066, .072, .006, P]]
      : [[-.09, .07, .08, 0, P], [-.03, .100, .112, -.004, P], [.06, .108, .118, 0, P], [.16 + short * .5, .108, .116, 0, P], [.245 + short, .110, .116, 0, P], [.262 + short, .111, .117, 0, J2], [.272 + short, .108, .114, 0, J2], [.276 + short, .078, .086, .002, SK], [.36, .066, .072, .004, SK]];
    limb(hx, RIG.hipY, [...lg, [.400, .061, .066, .010, bare], [.432, .061, .066, .014, bare], [.470, .057, .061, .006, bare], [.52, .055, .064, -.008, bare], [.58, .058, .071, -.017, bare], [.66, .051, .061, -.016, bare], [.72, .042, .048, -.008, SO], [.80, .036, .040, 0, SO], [.85, .038, .042, 0, SO]], TH, SN, RIG.th);
    const ay = RIG.hipY - RIG.th - RIG.sh, fb = L ? B.ftL : B.ftR, tb = st.skate ? fb : L ? B.tL : B.tR, toe = z => st.skate ? 0 : sstep(.075, .135, z);      // shoes bend at the ball of the foot, skates do not
    m.loft(smoothRows([[-.100, .018, .026, -.030, S2], [-.084, .036, .050, -.018, S2], [-.04, .041, .058, -.012, SH], [.01, .041, .052, -.018, SH], [.05, .043, .042, -.029, SH], [.10, .049, .034, -.037, SH], [.15, .047, .028, -.041, SH], [.186, .034, .021, -.045, S2], [.200, .014, .012, -.050, S2]], N).map(([z, x, y, o, mt]) => ({ c: [hx, ay + o, z], x: [x, 0, 0], y: [0, y, 0], b0: fb, b1: tb, w: toe(z), m: mt, e: .8 })), hi ? 12 : 5);
    m.loft([[-.112, .024, .014], [-.08, .043, .017], [0, .043, .014], [.05, .050, .012], [.08, .053, .012], [.115, .053, .012], [.15, .049, .011], [.206, .020, .014]].map(([z, x, h]) => ({ c: [hx, ay - .074, z], x: [x, 0, 0], y: [0, h, 0], b0: fb, b1: tb, w: toe(z), m: MAT.rubber, e: .6 })), hi ? 8 : 4);
    if (hi) for (let i = 0; i < 4; i++) m.box([hx, ay + .024 - i * .014, .020 + i * .023], [.020, .0028, .005], fb, MAT.eye, .6);
    if (st.skate) {        // boot shaft, holder and blade
      m.loft([[-.005, .044, .052, -.012], [.05, .045, .050, -.010], [.115, .048, .053, -.012], [.150, .050, .056, -.012], [.156, .040, .046, -.012]].map(([y, x, z, o]) => ({ c: [hx, ay + y, o], x: [x, 0, 0], y: [0, 0, z], b0: SN, m: y > .13 ? S2 : SH, e: .85 })), hi ? 12 : 5);
      for (const z of [-.055, .115]) m.box([hx, ay - .092, z], [.011, .020, .026], fb, S2); m.box([hx, ay - .118, .036], [.0035, .015, .158], fb, MAT.metal); m.box([hx, ay - .108, .192], [.0033, .012, .012], fb, MAT.metal);
    }
  }
  // --- head: skull, face, ears ---
  const hy = RIG.neckY, hb = B.head, ring = (L, n, e) => m.loft(smoothRows(L, N).map(([y, x, z, o, mt]) => ({ c: [0, hy + y, o], x: [x, 0, 0], y: [0, 0, z], b0: hb, m: mt, e: e || 1 })), n), jaw = st.jaw || 1;
  ring([[.026, .026, .030, .046, SK], [.036, .046 * jaw, .052, .038, SK], [.060, .060 * jaw, .073, .025, SK], [.092, .068, .085, .015, SK], [.120, .074, .091, .009, SK], [.150, .077, .093, .003, SK], [.182, .079, .098, -.002, SK], [.215, .077, .097, -.006, SK], [.245, .063, .082, -.010, SK], [.266, .037, .049, -.012, SK], [.274, .006, .008, -.012, SK]], hi ? 20 : 8);
  if (hi) {
    const ns = st.nose || 1; m.run([[0, .660, .092, .008, .008, 0, SK], [0, .638, .103, .011, .012, 0, SK], [0, .618, .115 + .008 * (ns - 1), .017 * ns, .015 * ns, 0, SK], [0, .607, .100, .014, .008, 0, SK]].map(p => p), 9, hb, hb, 2, 1);
    for (const s of [-1, 1]) { m.ball([.078 * s, hy + .135, -.008], [.009, .026, .017], hb, SK, 8, 5); m.ball([.031 * s, hy + .153, .085], [.0165, .0115, .0105], hb, MAT.eye, 10, 6); m.ball([.030 * s, hy + .152, .0945], [.0068, .0078, .0035], hb, DK, 8, 4); m.run([[.050 * s, hy + .171, .080, .004, .003, 0, st.brow ? DK : HR], [.034 * s, hy + .179, .091, .006, .004, 0, st.brow ? DK : HR], [.014 * s, hy + .174, .097, .005, .003, 0, st.brow ? DK : HR]], 6, hb, hb, 2, 1); m.run([[.049 * s, hy + .160, .078, .003, .003, 0, SK], [.031 * s, hy + .1655, .0935, .004, .004, 0, SK], [.014 * s, hy + .160, .092, .003, .003, 0, SK]], 6, hb, hb, 2, 1); }
    // an open, panting mouth with a row of teeth
    const mz = st.beard ? .105 : .0985; m.ball([0, hy + .080, mz - .004], [.020, .0105, .006], hb, DK, 12, 5); m.box([0, hy + .0862, mz + .0005], [.0135, .0026, .0028], hb, MAT.eye); m.run([[-.022, hy + .081, mz - .006, .003, .003, 0, SK], [0, hy + .0675, mz + .0005, .005, .0045, 0, SK], [.022, hy + .081, mz - .006, .003, .003, 0, SK]], 6, hb, hb, 3, 1);
  }
  // --- hair, beard, headwear ---
  const h = st.hair, cap = [[.095, .066, .050, -.044, HR], [.125, .078, .070, -.034, HR], [.165, .085, .086, -.024, HR], [.200, .087, .100, -.013, HR], [.240, .074, .092, -.011, HR], [.272, .046, .058, -.013, HR], [.286, .008, .010, -.013, HR]];
  if (h && h !== 'bald') ring(cap, hi ? 18 : 7);
  if (h === 'curly' || h === 'afro') { const r = RNG(9), n = hi ? 34 : 9, R = h === 'afro' ? 1.32 : 1.1; for (let i = 0; i < n; i++) { const a = i * 2.4, u = .02 + .98 * (i + .5) / n, y = .150 + u * .118, w = Math.sqrt(Math.max(.05, 1 - u * u * .9)); if (Math.cos(a) * w > .62 && u < .55) continue; m.ball([Math.sin(a) * .080 * w * R, hy + y + (R - 1) * .10 * u, -.014 + Math.cos(a) * .090 * w * R], [.030 * R, .028 * R, .030 * R].map(v => v * r.r(.85, 1.15)), hb, HR, hi ? 7 : 5, hi ? 5 : 3); } }
  if (h === 'spike' && hi) for (let i = 0; i < 11; i++) { const a = -1.2 + (i % 4) * .8, z = .055 - Math.floor(i / 4) * .055; m.run([[Math.sin(a) * .05, hy + .252, z, .016, .016, 0, HR], [Math.sin(a) * .068, hy + .292, z + .006, .011, .011, 0, HR], [Math.sin(a) * .078, hy + .322, z + .014, .002, .002, 0, HR]], 6, hb, hb, 2, 1); }
  if (h === 'pony' || h === 'tails' || h === 'bun') {
    if (h === 'bun') m.ball([0, hy + .262, -.075], [.044, .040, .044], hb, HR, hi ? 12 : 6, 6);
    else for (const s of h === 'pony' ? [0] : [-1, 1]) m.loft(smoothRows(h === 'pony' ? [[.215, -.100, .018, 0, HR], [.200, -.140, .030, 0, HR], [.13, -.172, .038, 0, HR], [.04, -.178, .034, 0, HR], [-.05, -.166, .022, 0, HR], [-.11, -.156, .004, 0, HR]] : [[.13, -.060, .018, .078, HR], [.08, -.078, .026, .092, HR], [0, -.078, .024, .098, HR], [-.08, -.068, .020, .098, HR], [-.13, -.062, .016, .096, J2], [-.17, -.060, .003, .095, HR]], N).map(([y, z, r, x, mt]) => ({ c: [s * x, hy + y, z], x: [r, 0, 0], y: [0, 0, r], b0: B.head, b1: B.chest, w: clamp((.08 - y) * 2.6, 0, .8), m: mt })), hi ? 10 : 5);
    if (h === 'pony' && hi) m.torus([0, hy + .212, -.108], .019, .006, 12, 5, hb, J2);
  }
  if (st.beard) ring([[.012, .026, .030, .052, HR], [.028, .050, .055, .042, HR], [.056, .064, .077, .028, HR], [.076, .070, .083, .019, HR], [.105, .072, .080, .006, HR]], hi ? 16 : 7);
  if (st.wear === 'band') m.loft([[.183, .084, .103, -.003], [.186, .0875, .1065, -.003], [.212, .0865, .1055, -.007], [.215, .082, .102, -.007]].map(([y, x, z, o]) => ({ c: [0, hy + y, o], x: [x + .003, 0, 0], y: [0, 0, z + .002], b0: hb, m: MAT.cap })), hi ? 20 : 8, false);
  if (st.wear === 'cap') { ring([[.168, .089, .106, -.012, MAT.cap2], [.180, .091, .109, -.012, MAT.cap], [.222, .089, .106, -.013, MAT.cap], [.262, .070, .084, -.014, MAT.cap], [.288, .034, .040, -.014, MAT.cap], [.294, .006, .006, -.014, MAT.cap2]], hi ? 18 : 7); const d = st.back ? -1 : 1; m.loft(smoothRows([[.060, .070, .184, .006, MAT.cap2], [.110, .072, .180, .005, MAT.cap2], [.150, .056, .172, .004, MAT.cap2], [.172, .024, .166, .003, MAT.cap2]], N).map(([z, x, y, r, mt]) => ({ c: [0, hy + y, d * z], x: [x * d, 0, 0], y: [0, r, 0], b0: hb, m: mt, e: .8 })), hi ? 10 : 5); }
  if (st.shades && hi) { const a = []; for (let i = 0; i <= 14; i++) { const u = lerp(-1.0, 1.0, i / 14), nose = Math.max(0, 1 - Math.abs(u) * 5) * .008; a.push({ c: [Math.sin(u) * .086, hy + .153 + nose, .004 + Math.cos(u) * .101], x: [Math.sin(u) * .004, 0, Math.cos(u) * .004], y: [0, .019 - nose, 0], b0: hb, m: MAT.lens, e: .7 }); } m.loft(a, 8); for (const s of [-1, 1]) m.run([[.074 * s, hy + .160, .060, .003, .005, 0, DK], [.083 * s, hy + .158, .010, .003, .004, 0, DK], [.080 * s, hy + .146, -.020, .003, .004, 0, DK]], 5, hb, hb); }
  if (st.scarf) { m.torus([0, .492, .010], .070, .026, hi ? 22 : 8, hi ? 7 : 4, B.chest, J2, 0, 1); }
  return m.build();
}

// ---------- instanced scenery ----------
// vertex: pos3f, normal3b + sway, uv 2f, colour 3ub + layer. layer 0-4 foliage card, 250 plain, 251 bark, 252 rock, 253 light, 254 wood
class PropMesh {
  constructor() { this.v = []; this.i = []; }
  vert(p, n, uv, c, l, s = 0) { this.v.push([p, n, uv, c, l, s]); return this.v.length - 1; }
  quad(a, b, c, d, n, col, l, s, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) { const nn = Array.isArray(n[0]) ? n : [n, n, n, n], ss = Array.isArray(s) ? s : [s, s, s, s], k = [a, b, c, d].map((p, i) => this.vert(p, nn[i], uv[i], col, l, ss[i])); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  cyl(pts, seg, col, l, sway) { let pr = null; for (const [p, r] of pts) { const row = []; for (let s = 0; s <= seg; s++) { const a = s / seg * TAU, n = [Math.cos(a), .1, Math.sin(a)]; row.push(this.vert([p[0] + n[0] * r, p[1], p[2] + n[2] * r], n, [s / seg * 2, p[1] * .5], col, l, sway ? sway(p[1]) : 0)); } if (pr) for (let s = 0; s < seg; s++) this.i.push(pr[s], row[s], pr[s + 1], pr[s + 1], row[s], row[s + 1]); pr = row; } }
  bar(a, b, r, seg, col, l) { const d = V.norm(V.sub(b, a)), t = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = V.norm(V.cross(d, t)), y = V.cross(d, x); const rows = [a, b].map((p, j) => { const o = []; for (let s = 0; s <= seg; s++) { const q = s / seg * TAU, n = V.add(V.mul(x, Math.cos(q)), V.mul(y, Math.sin(q))); o.push(this.vert(V.mad(p, n, r), n, [s / seg, j * V.len(V.sub(b, a))], col, l)); } return o; }); for (let s = 0; s < seg; s++) this.i.push(rows[0][s], rows[1][s], rows[0][s + 1], rows[0][s + 1], rows[1][s], rows[1][s + 1]); }
  box(c, h, col, l, R) { const T = R || (p => p); for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = a * h[u]; p[w] = b * h[w]; return V.add(c, T(p)); }); this.quad(...q, T(n), col, l, 0, [[0, 0], [h[u], 0], [h[u], h[w]], [0, h[w]]]); } }
  data() {
    const n = this.v.length, d = new ArrayBuffer(n * 28), f = new Float32Array(d), b = new Uint8Array(d), s = new Int8Array(d);
    this.v.forEach(([p, nn, uv, c, l, sw], k) => { f.set(p, k * 7); const o = k * 28, q = V.norm(nn); s[o + 12] = q[0] * 127; s[o + 13] = q[1] * 127; s[o + 14] = q[2] * 127; s[o + 15] = sw * 127; f[k * 7 + 4] = uv[0]; f[k * 7 + 5] = uv[1]; b[o + 24] = c[0]; b[o + 25] = c[1]; b[o + 26] = c[2]; b[o + 27] = l; });
    return { vb: GLX.buf(d), ib: GLX.buf(new Uint32Array(this.i), gl.ELEMENT_ARRAY_BUFFER), n: this.i.length };
  }
}
const PROP_ATTR = [[0, 3, 0x1406, false, 28, 0], [1, 4, 0x1400, true, 28, 12], [2, 2, 0x1406, false, 28, 16], [3, 4, 0x1401, false, 28, 24]];
const INST_ATTR = (st = 24, o = 0) => [[4, 4, 0x1406, false, st, o, 1], [5, 2, 0x1406, false, st, o + 16, 1]];   // xyz scale | angle tint

const Scenery = {
  spruce(q) {
    const m = new PropMesh(), r = RNG(8), H = 9.5, sw = y => clamp(y / H, 0, 1) ** 2 * .6;
    m.cyl([[[0, -.8, 0], .30], [[0, .6, 0], .22], [[.03, H * .5, 0], .10], [[0, H * .86, 0], .03], [[0, H, 0], .01]], q ? 9 : 5, [104, 88, 74], 251, sw);
    const N = q ? 23 : 12;
    for (let k = 0; k < N; k++) {
      const t = k / (N - 1), y = 1.15 + t * (H - 1.55), R = lerp(2.85, .50, Math.pow(t, .80)) * r.r(.90, 1.1), c = Math.round(lerp(q ? 9 : 7, 5, t)), a0 = r() * TAU, droop = lerp(.62, .02, t);
      for (let i = 0; i < c; i++) {
        const a = a0 + i / c * TAU + r.r(-.18, .18), l = R * r.r(.80, 1.12), w = l * .62, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, yy = y + r.r(-.12, .12), v = lerp(150, 250, t) * r.r(.82, 1.05), roll = r.r(-.25, .25) * w, s0 = sw(yy), s1 = Math.min(1, s0 + .22), n1 = [dx * .75 + px * .3, .75, dz * .75 + pz * .3], n2 = [dx * .75 - px * .3, .75, dz * .75 - pz * .3];
        // boughs rise a little at the trunk and hang at the tip, dark inside and bright outside
        const E = (f, d) => [[dx * l * f - px * w * d, yy + l * (.13 * Math.sin(f * 2.2) - droop * f * f) - roll, dz * l * f - pz * w * d], [dx * l * f + px * w * d, yy + l * (.13 * Math.sin(f * 2.2) - droop * f * f) + roll, dz * l * f + pz * w * d]];
        const S = q ? [0, .5, 1] : [0, 1]; for (let g = 0; g < S.length - 1; g++) { const A = E(S[g], .9 + .1 * S[g]), Z = E(S[g + 1], .9 + .1 * S[g + 1]), id = [[A[0], n2, S[g], 0], [A[1], n1, S[g], 1], [Z[1], n1, S[g + 1], 1], [Z[0], n2, S[g + 1], 0]].map(([p, n, f, u]) => { const b = v * lerp(.70, 1.02, f); return m.vert(p, n, [u, 1 - f], [b, b, b], 0, lerp(s0, s1, f)); }); m.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
      }
    }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI, x = Math.cos(a) * .33, z = Math.sin(a) * .33; m.quad([-x, H - 1.15, -z], [x, H - 1.15, z], [x, H + .35, z], [-x, H + .35, -z], [0, 1, .2], [245, 245, 245], 0, .6); }
    return m;
  },
  larch(q) {
    const m = new PropMesh(), r = RNG(21), sw = y => clamp(y / 8, 0, 1) ** 2 * .7, bark = [178, 160, 140];
    m.cyl([[[0, -.8, 0], .27], [[.04, 1.6, 0], .19], [[-.12, 4, .08], .13], [[.05, 6.8, 0], .04]], q ? 8 : 5, bark, 251, sw);
    for (let i = 0; i < 9; i++) { const a = r() * TAU, y = r.r(2.1, 5.2), l = r.r(1, 1.9); m.bar([0, y, 0], [Math.cos(a) * l, y + l * .65, Math.sin(a) * l], .045, 4, bark, 251); }
    // the crown is a handful of rounded masses, so light and gaps show between them
    const L = [[0, 6.3, 0, 1.35], [1.25, 5.2, .3, 1.15], [-1.15, 5.4, .5, 1.2], [.2, 5.0, -1.3, 1.15], [-.3, 4.4, 1.35, 1.1], [1.0, 3.9, -.9, .9], [-1.2, 3.9, -.8, .95]], n = q ? 84 : 40;
    for (let i = 0; i < n; i++) {
      const g = L[i % L.length], u = r.r(-.75, 1), a = r() * TAU, rr = Math.sqrt(1 - u * u), R = g[3] * r.r(.62, 1), c = [g[0] + Math.cos(a) * rr * R, g[1] + u * R * .85, g[2] + Math.sin(a) * rr * R], o = V.norm([c[0] - g[0], c[1] - g[1] + .25, c[2] - g[2]]), no = V.norm(V.add(V.mul(o, .75), V.norm([c[0] * .6, c[1] - 4.4, c[2] * .6]))), sz = r.r(.62, .92) * (q ? 1 : 1.35), b = r() * TAU, tilt = r.r(-.8, .8);
      const x = [Math.cos(b) * sz, 0, Math.sin(b) * sz], y = [Math.sin(b) * sz * Math.sin(tilt), sz * Math.cos(tilt), -Math.cos(b) * sz * Math.sin(tilt)], v = clamp(lerp(128, 252, clamp((c[1] - 2.8) / 4.6, 0, 1)) * (.80 + .24 * o[1]) * r.r(.88, 1.08), 60, 255), s = sw(c[1]) + .1, P = (i, j) => [c[0] + x[0] * i + y[0] * j, c[1] + x[1] * i + y[1] * j, c[2] + x[2] * i + y[2] * j];
      m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), no, [v, v, v], 2, s);
    }
    return m;
  },
  palm(q) {
    const m = new PropMesh(), r = RNG(61), sw = y => clamp(y / 8, 0, 1) ** 2 * .8, H = 7.4, bx = y => .9 * (y / H) ** 2; m.cyl([0, .16, .4, .7, 1].map(t => [[bx(t * H), t * H - (t ? 0 : .7), 0], lerp(.22, .12, t)]), q ? 8 : 5, [168, 146, 118], 251, sw);
    const N = q ? 15 : 10; for (let i = 0; i < N; i++) { const a = i / N * TAU + r.r(-.15, .15), L = r.r(2.3, 3.1), dx = Math.cos(a), dz = Math.sin(a), up = r.r(-.1, .9), w = .62, v = r.r(185, 250); let p = [bx(H), H, 0]; for (let k = 0; k < 3; k++) { const t = (k + 1) / 3, e = [bx(H) + dx * L * t, H + up * Math.sin(t * 2.2) - t * t * 1.9, dz * L * t], u0 = 1 - k / 3, u1 = 1 - t, X = [-dz * w, 0, dx * w]; m.quad([p[0] - X[0], p[1], p[2] - X[2]], [p[0] + X[0], p[1], p[2] + X[2]], [e[0] + X[0], e[1], e[2] + X[2]], [e[0] - X[0], e[1], e[2] - X[2]], [dx * .4, 1, dz * .4], [v, v, v], 0, .6 + .3 * t, [[0, u0], [1, u0], [1, u1], [0, u1]]); p = e; } } return m;
  },
  cactus() {
    const m = new PropMesh(), g = [96, 120, 72], col = (x, z, y0, y1, r) => m.cyl([[[x, y0, z], r * .8], [[x, y0 + .3, z], r], [[x, y1 - .25, z], r], [[x, y1 - .07, z], r * .72], [[x, y1, z], .02]], 11, g, 250);
    col(0, 0, -.4, 4.4, .27); for (const [s, y, h, o] of [[1, 1.6, 3.2, .75], [-1, 2.1, 3.7, .68]]) { m.bar([0, y, 0], [s * o, y + .1, 0], .16, 9, g, 250); col(s * o, 0, y - .05, h, .17); } return m;
  },
  acacia() {
    const m = new PropMesh(), r = RNG(5), bark = [120, 98, 76];
    m.cyl([[[0, -.5, 0], .24], [[.15, 1.2, 0], .17], [[-.1, 2.3, .1], .12]], 7, bark, 251);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, l = r.r(1.2, 2.1); m.bar([-.1, 2.2, .1], [Math.cos(a) * l, 3.4 + r.r(-.1, .3), Math.sin(a) * l], .045, 4, bark, 251); }
    for (let i = 0; i < 46; i++) { const a = r() * TAU, R = Math.sqrt(r()) * 2.5, c = [Math.cos(a) * R, 3.65 - R * R * .06 + r.r(-.12, .22), Math.sin(a) * R], b = r() * TAU, s = r.r(.6, .95), v = r.r(170, 245), ti = r.r(.2, .6); const x = [Math.cos(b) * s, 0, Math.sin(b) * s], y = [-Math.sin(b) * s, s * ti, Math.cos(b) * s], P = (i, j) => [c[0] + x[0] * i + y[0] * j, c[1] + y[1] * j, c[2] + x[2] * i + y[2] * j]; m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [c[0] * .3, 1, c[2] * .3], [v, v * .97, v * .8], 2, .2); } return m;
  },
  rock(seed) {
    const m = new PropMesh(), r = RNG(seed), pl = Array.from({ length: 9 }, () => ({ n: V.norm([r.r(-1, 1), r.r(-.6, 1), r.r(-1, 1)]), d: r.r(.62, .92) })), N = 9, K = 14, id = [], sy = r.r(.62, .95);
    for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= K; i++) { const a = (i % K) / K * TAU, b = (j / N - .5) * Math.PI, d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; let R = 1; for (const q of pl) { const c = V.dot(d, q.n); if (c > .05) R = Math.min(R, q.d / c); } R *= 1 + .10 * noise2(d[0] * 2.4 + seed, d[1] * 2.4 + d[2] * 2.1); row.push(m.vert([d[0] * R, d[1] * R * sy, d[2] * R], d, [0, 0], [255, 255, 255], 252)); } id.push(row); }
    for (let j = 0; j < N; j++) for (let i = 0; i < K; i++) m.i.push(id[j][i], id[j + 1][i], id[j][i + 1], id[j][i + 1], id[j + 1][i], id[j + 1][i + 1]);
    const nn = m.v.map(() => [0, 0, 0]); for (let k = 0; k < m.i.length; k += 3) { const [a, b, c] = [m.i[k], m.i[k + 1], m.i[k + 2]], n = V.cross(V.sub(m.v[b][0], m.v[a][0]), V.sub(m.v[c][0], m.v[a][0])); for (const q of [a, b, c]) nn[q] = V.add(nn[q], n); }
    m.v.forEach((v, k) => { let n = V.norm(nn[k]); if (V.dot(n, v[0]) < 0) n = V.mul(n, -1); v[1] = n; }); return m;
  },
  cards(layer, n, w, h, sway, up) { const m = new PropMesh(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI, x = Math.cos(a) * w, z = Math.sin(a) * w; m.quad([-x, 0, -z], [x, 0, z], [x, h, z], [-x, h, -z], up, [255, 255, 255], layer, [0, 0, sway, sway]); } return m; },

  // one-off objects for a track: gates, ramps, signs, lamps
  fixtures(T) {
    const m = new PropMesh(), lamps = [], wood = [196, 160, 118], dark = [38, 40, 38], red = [226, 66, 26], bone = [238, 231, 214];
    const frame = (z, off) => { const s = T.at(T.S, z), l = Math.hypot(1, s), f = [s / l, 0, 1 / l], x = [f[2], 0, -f[0]], c = T.at(T.X, z), P = (a, y, b) => [c + x[0] * a + f[0] * b, y, z + x[2] * a + f[2] * b]; return { P, R: p => [x[0] * p[0] + f[0] * p[2], p[1], x[2] * p[0] + f[2] * p[2]], g: (a, b = 0) => { const p = P(a, 0, b); return T.h(p[0], p[2]); }, f, x }; };
    const gate = (z, col, big) => {
      const F = frame(z), w = T.at(T.W, z) + 1.6, top = F.g(0) + (big ? 5.6 : 4.6);
      for (const s of [-1, 1]) for (const b of [-.35, .35]) m.bar(F.P(s * w, F.g(s * w) - .5, b), F.P(s * w, top + .7, b), .06, 6, dark, 250);
      for (const s of [-1, 1]) for (let y = F.g(s * w); y < top; y += 1) m.bar(F.P(s * w, y, -.35), F.P(s * w, y + 1, .35), .03, 4, dark, 250);
      for (const y of [top - .55, top + .7]) for (const b of [-.35, .35]) m.bar(F.P(-w, y, b), F.P(w, y, b), .055, 6, dark, 250);
      for (const b of [-.37, .37]) { const n = 14; for (let i = 0; i < n; i++) { const a = lerp(-w + .1, w - .1, i / n), e = lerp(-w + .1, w - .1, (i + 1) / n), c = big ? ((i & 1) ? bone : dark) : (i % 4 < 2 ? col : bone); for (let r = 0; r < (big ? 2 : 1); r++) { const y0 = top - .5 + r * .58, y1 = y0 + (big ? .58 : 1.15), cc = big && r ? ((i & 1) ? dark : bone) : c; m.quad(F.P(a, y0, b), F.P(e, y0, b), F.P(e, y1, b), F.P(a, y1, b), F.R([0, 0, Math.sign(b)]), cc, 250, 0); } } }
      if (T.env.night) for (const s of [-1, 0, 1]) { const p = F.P(s * w * .8, top - .7, -.4); m.box(p, [.2, .09, .09], [255, 226, 170], 253); lamps.push([p[0], p[1] - .5, p[2]]); }
    };
    gate(4, red, false); { const F = frame(4); this.startBanner(F, T.at(T.W, 4) + 1.6, F.g(0) + 4.6, m); } gate(T.len, red, true); for (const z of T.cps || []) gate(z, red, false);
    // blue boards where a slide begins
    for (const q of T.sec) if (q.p.sf && SURF[q.p.sf].sl < .17) { const z = q.z0 + 1, F = frame(z); for (const s of [-1, 1]) { const a = s * (T.at(T.W, z) + 1.1), g = F.g(a), w = .55, y0 = g + .8, y1 = g + 1.9; m.bar(F.P(a, g - .4, 0), F.P(a, y1, 0), .045, 6, dark, 250); m.quad(F.P(a - w, y0, -.06), F.P(a + w, y0, -.06), F.P(a + w, y1, -.06), F.P(a - w, y1, -.06), F.R([0, 0, -1]), [30, 104, 182], 250, 0); for (let i = 0; i < 2; i++) { const t = y1 - .22 - i * .38; for (const d of [-1, 1]) m.quad(F.P(a + d * .34, t, -.08), F.P(a + d * .34, t - .15, -.08), F.P(a, t - .42, -.08), F.P(a, t - .27, -.08), F.R([0, 0, -1]), bone, 250, 0); } } }
    // corner boards on the outside of tight bends, and flags on fast ones
    for (let z = 90; z < T.len - 60; z += 11) {
      const K = T.at(T.K, z); if (Math.abs(K) < .0085) continue; const s = K > 0 ? -1 : 1, F = frame(z), a = s * (T.at(T.W, z) + 1.9); if (T.edge(...[0, 2].map(i => F.P(a, 0, 0)[i])) < 1) continue; const g = F.g(a);
      m.bar(F.P(a, g - .4, 0), F.P(a, g + 1.45, 0), .035, 5, dark, 250); const dir = K > 0 ? 1 : -1;
      if (Math.abs(K) > .0125) for (const [o, c] of [[0, red]]) { const w = .62, y0 = g + .85, y1 = g + 1.45; m.quad(F.P(a - w, y0, -.05), F.P(a + w, y0, -.05), F.P(a + w, y1, -.05), F.P(a - w, y1, -.05), F.R([0, 0, -1]), c, 250, 0); for (let i = -1; i <= 1; i++) { const x = a + i * .38, q = dir * .12, ym = (y0 + y1) / 2; m.quad(F.P(x - q - .06, y0 + .08, -.07), F.P(x - q + .06, y0 + .08, -.07), F.P(x + q + .06, ym, -.07), F.P(x + q - .06, ym, -.07), F.R([0, 0, -1]), bone, 250, 0); m.quad(F.P(x - q - .06, y1 - .08, -.07), F.P(x - q + .06, y1 - .08, -.07), F.P(x + q + .06, ym, -.07), F.P(x + q - .06, ym, -.07), F.R([0, 0, -1]), bone, 250, 0); } }
      else m.quad(F.P(a, g + .9, 0), F.P(a + s * .55, g + 1.0, .1), F.P(a + s * .5, g + 1.35, .12), F.P(a, g + 1.42, 0), F.R([0, .2, -1]), red, 250, .25);
    }
    if (T.env.night) for (let z = 40, i = 0; z < T.len; z += 46, i++) { const F = frame(z), s = i & 1 ? 1 : -1, a = s * (T.at(T.W, z) + 2.2), g = F.g(a), p = F.P(a - s * .5, g + 3.5, 0); if (T.edge(F.P(a, 0, 0)[0], F.P(a, 0, 0)[2]) < 1) continue; m.bar(F.P(a, g - .5, 0), F.P(a, g + 3.7, 0), .05, 6, dark, 250); m.bar(F.P(a, g + 3.7, 0), F.P(a - s * .6, g + 3.6, 0), .035, 5, dark, 250); m.box(p, [.16, .05, .16], [255, 214, 150], 253); lamps.push(p); }
    T.lampX = []; this.structures(T, m); lamps.push(...T.lampX); this.extras(T, m); for (const c of T.cabins) if (T.env.night || T.env.rain) lamps.push([c.x, c.y + 2.2, c.z]);
    lamps.sort((a, b) => a[2] - b[2]); return { m, lamps };
  },
};
