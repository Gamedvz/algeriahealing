'use strict';
// THE MECHANICS OF MOVING. A pose is one flat row of numbers (channels), so mixing, blending and carrying motion over from one
// move to the next are plain loops that make no garbage. Below that: the measured timing of human walking and running, curves,
// springs and the planted foot. Nothing in here changes the race; it only decides what the race looks like.
// x is his left, y up, z forward; the origin is the ground under him
const PC = { pel: 0, a1: 3, a2: 4, sd: 5, tw: 6, cy: 7, li: 8, hp: 9, hy: 10, hL: 11, hR: 14, fL: 17, fR: 20, tL: 23, tR: 24, oL: 25, oR: 26, bL: 27, bR: 28, eL: 29, eR: 32, kL: 35, kR: 38, uL: 41, uR: 43, N: 45 };
const PC_N = { pel: 3, hL: 3, hR: 3, fL: 3, fR: 3, eL: 3, eR: 3, kL: 3, kR: 3, uL: 2, uR: 2 };
// a1 a2: pelvis and chest lean, sd: lean to the left, tw cy: pelvis and chest turned to the left, li: left hip raised, hp hy: head,
// h f: hands and ankles, t: toes up, o: toes out, b: toe joint bent, e k: which way elbows and knees point, u: shoulder moved up and forward
const POSE0 = new Float64Array(PC.N);
const poseSet = (p, o) => { for (const k in o) { const i = PC[k], v = o[k]; if (typeof v === 'number') p[i] = v; else for (let j = 0; j < v.length; j++) p[i + j] = v[j]; } return p; };
poseSet(POSE0, { pel: [0, .945, 0], a1: .03, a2: .05, hL: [.25, .90, .08], hR: [-.25, .90, .08], fL: [.11, RIG.sole, .02], fR: [-.11, RIG.sole, -.02], eL: [.5, -.3, -1], eR: [-.5, -.3, -1], kL: [.10, .1, 1], kR: [-.10, .1, 1] });
const pose = o => poseSet(POSE0.slice(), o);
const poseMix = (p, q, w) => { for (let i = 0; i < PC.N; i++) p[i] += (q[i] - p[i]) * w; return p; };

// ---------- curves ----------
const rad = Math.PI / 180;
// a cubic between two values that also meets two slopes (per unit of t)
const herm = (a, ma, b, mb, t) => { const t2 = t * t, t3 = t2 * t; return a * (2 * t3 - 3 * t2 + 1) + ma * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + mb * (t3 - t2); };
const table = (X, Y, x) => { let i = 0; const n = X.length - 2; while (i < n && x > X[i + 1]) i++; return lerp(Y[i], Y[i + 1], clamp((x - X[i]) / (X[i + 1] - X[i]), 0, 1)); };
// key poses joined without stopping at any of them
class Moves {
  constructor(K) { this.t = K.map(k => k[0]); this.p = K.map(k => k[1]); const n = K.length; this.m = this.p.map((p, i) => { const d = new Float64Array(PC.N); if (i && i < n - 1) for (let c = 0; c < PC.N; c++) { const a = (p[c] - this.p[i - 1][c]) / (this.t[i] - this.t[i - 1]), b = (this.p[i + 1][c] - p[c]) / (this.t[i + 1] - this.t[i]); d[c] = a * b <= 0 ? 0 : 2 * a * b / (a + b); } return d; }); }
  at(t, out) { const T = this.t; let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = clamp((t - T[i]) / h, 0, 1), a = this.p[i], b = this.p[i + 1], p = this.m[i], q = this.m[i + 1]; for (let c = 0; c < PC.N; c++) out[c] = herm(a[c], p[c] * h, b[c], q[c] * h, u); return out; }
}

// ---------- how people run ----------
// strides a second, metres the body travels over a planted foot, how much of that lies ahead of the hips, thigh lift, knee fold,
// push-off pitch of the foot. Sources: sprint and gait studies listed in the README. Below about 7 m/s a runner gets faster with
// longer strides, above it with quicker ones.
const GAIT = {
  v: [0, .6, 1.2, 1.8, 2.5, 3.5, 5, 6.5, 8.4, 9.5, 11, 14], f: [.55, .66, .82, 1.02, 1.27, 1.36, 1.48, 1.62, 1.88, 2.02, 2.15, 2.28], L: [.12, .42, .80, .80, .72, .78, .84, .86, .86, .86, .86, .86], z: [.05, .18, .32, .30, .24, .27, .30, .315, .32, .32, .32, .32],
  th: [12, 18, 25, 29, 33, 38, 46, 54, 64, 69, 74, 76], kn: [35, 50, 60, 66, 74, 86, 100, 111, 122, 126, 130, 132], to: [30, 44, 52, 52, 54, 58, 62, 65, 68, 70, 70, 70],
};
const LEG = RIG.th + RIG.sh, REACH = LEG * .994, BALL = .11, HEEL = .09;
// joint angles that put the ankle y below and z ahead of the hip: [thigh forward, knee bend]
const legAngles = (z, y, o) => { const L = Math.min(Math.hypot(z, y), LEG * .9995), k = Math.acos(clamp((L * L - RIG.th * RIG.th - RIG.sh * RIG.sh) / (2 * RIG.th * RIG.sh), -1, 1)); o[0] = Math.atan2(z, y) + k * .5; o[1] = k; return o; };

// ---------- springs ----------
// a row of weights on springs, for everything that is knocked, jolted or shaken
class Springs {
  constructor(n) { this.x = new Float64Array(n); this.v = new Float64Array(n); }
  kick(i, v) { this.v[i] = clamp(this.v[i] + v, -14, 14); }
  step(i, w, z, dt) { for (let n = Math.ceil(dt * 120 - 1e-6), h = dt / n; n > 0; n--) { this.v[i] += (-w * w * this.x[i] - 2 * z * w * this.v[i]) * h; this.x[i] += this.v[i] * h; } return this.x[i]; }
  clear() { this.x.fill(0); this.v.fill(0); }
}
// carries a difference and its speed over to a new motion and lets both die away smoothly
class Carry {
  constructor(n) { this.n = n; this.x = new Float64Array(n); this.v = new Float64Array(n); this.t = 9; this.w = 10; }
  start(w) { this.t = 0; this.w = w; } get on() { return this.w * this.t < 7.5; } stop() { this.t = 9; }
  add(p) { const w = this.w, t = this.t, e = Math.exp(-w * t), x = this.x, v = this.v; for (let i = 0; i < this.n; i++) p[i] += (x[i] + (v[i] + w * x[i]) * t) * e; }
}
