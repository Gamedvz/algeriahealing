'use strict';
const QUALITY = {
  low: { h: 540, msaa: 0, sh: 1024, hi: 0, trees: 24, shTrees: 1, tuft: .35, tuftR: 34, far: 420, rays: 0, blur: 1, wind: 1, det: 256 },
  medium: { h: 720, msaa: 0, sh: 1536, hi: 1, trees: 38, shTrees: 1, tuft: .6, tuftR: 46, far: 650, rays: 1, blur: 1, wind: 1, det: 512 },
  high: { h: 900, msaa: 4, sh: 2048, hi: 1, trees: 55, shTrees: 1, tuft: 1, tuftR: 60, far: 900, rays: 1, blur: 1, wind: 1, det: 512 },
  ultra: { h: 1240, msaa: 4, sh: 3072, hi: 1, trees: 80, shTrees: 1, tuft: 1.5, tuftR: 80, far: 1300, rays: 1, blur: 1, wind: 1, det: 512 },
};
const TREES = [0, 2, 10, 13], IMPBOX = { 13: [3.6, -.4, 20], 10: [4.1, -.3, 9.2], 0: [3.2, -.3, 10.4], 2: [3.25, -.3, 8.8] };

class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.dyn = 1; const P = this.P = {}, S = SH, mk = (n, v, f) => P[n] = GLX.prog(n, v, f);
    mk('terrain', S.terrainV, S.terrainF); mk('terrainD', S.terrainV, S.nullF); mk('prop', S.propV, S.propF); mk('propD', S.propV, S.propDepthF); mk('imp', S.impV, S.impF); mk('racer', S.racerV, S.racerF); mk('racerD', S.racerV, S.nullF);
    mk('sky', S.fsV, S.skyF); mk('mt', S.mtV, S.mtF); mk('water', S.waterV, S.waterF); mk('part', S.partV, S.partF); mk('shaft', S.shaftV, S.shaftF); mk('snow', S.snowV, S.snowF);
    mk('bright', S.fsV, S.brightF); mk('down', S.fsV, S.downF); mk('up', S.fsV, S.upF); mk('rays', S.fsV, S.raysF); mk('final', S.fsV, S.finalF);
    this.empty = gl.createVertexArray(); this.setUnits(); for (const n of ['prop', 'propD']) this.setR(n);
    this.quad = GLX.buf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
    this.rm = {};
    this.partBuf = GLX.buf(new Float32Array(10 * 900), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    this.partVao = GLX.vao([{ buf: this.quad, attrs: [[0, 2, gl.FLOAT, false, 8, 0]] }, { buf: this.partBuf, attrs: [[4, 4, gl.FLOAT, false, 40, 0, 1], [5, 4, gl.FLOAT, false, 40, 16, 1], [6, 2, gl.FLOAT, false, 40, 32, 1]] }]);
    const sn = new Float32Array(4 * 2600), r = RNG(3); for (let i = 0; i < sn.length; i++) sn[i] = r(); this.snowVao = GLX.vao([{ buf: this.quad, attrs: [[0, 2, gl.FLOAT, false, 8, 0]] }, { buf: GLX.buf(sn), attrs: [[4, 4, gl.FLOAT, false, 16, 0, 1]] }]);
    this.props = {}; const add = (k, m, lo) => { this.props[k] = { hi: m.data(), lo: lo ? lo.data() : null }; };
    add(0, Scenery.spruce(1), Scenery.spruce(0)); add(2, Scenery.larch(1), Scenery.larch(0)); add(10, Scenery.palm(1), Scenery.palm(0)); add(5, Scenery.cactus()); add(6, Scenery.acacia()); add(7, Scenery.rock(3)); add(8, Scenery.rock(14)); add(9, Scenery.rock(27));
    add(1, Scenery.cards(1, 2, .62, .95, .9, [0, 1, 0])); add(3, Scenery.cards(3, 3, 1, 1.25, .3, [0, 1, 0])); add(4, Scenery.cards(4, 4, .72, .74, .5, [0, 1, 0]));
    add(13, Scenery.oldPine(1), Scenery.oldPine(0)); add(14, Scenery.mushrooms()); add(11, Scenery.cards(5, 3, .62, .80, .8, [0, 1, 0])); add(12, Scenery.cards(6, 3, .60, .92, .9, [0, 1, 0])); add(30, Scenery.cow()); add(31, Scenery.sheep());
    for (let i = 0; i < 4; i++) add(20 + i, Scenery.person(i)); this.dynM = {}; for (const [k, m] of [['goat', Scenery.goat()], ...Dance.shapes(), ...Band.shapes(), ...Object.keys(PropShapes).map(k => [k, PropShapes[k]()])]) { const d = m.data(); this.dynM[k] = { n: d.n, vao: GLX.vao([{ buf: d.vb, attrs: PROP_ATTR }], d.ib) }; }
    this.nearBuf = {}; for (const k of TREES) { const mkN = () => { const b = GLX.buf(new Float32Array(6 * 700), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); return { b, a: new Float32Array(6 * 700), n: 0 }; }; this.nearBuf[k] = { cam: mkN(), sh: mkN(), s0: mkN() }; for (const [u, m] of [['cam', 'hi'], ['sh', 'lo'], ['s0', 'lo']]) this.nearBuf[k][u].vao = GLX.vao([{ buf: this.props[k][m].vb, attrs: PROP_ATTR }, { buf: this.nearBuf[k][u].b, attrs: INST_ATTR() }], this.props[k][m].ib); }
    this.setQuality('medium');
    try { this.hero = new Hero(canvas); } catch (e) { console.warn('three.js layer off', e); this.hero = null; } this.clean();
  }
  // after three.js has drawn: back to what the rest expects
  clean() { gl.bindVertexArray(null); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.frontFace(gl.CCW); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.blendEquation(gl.FUNC_ADD); for (let i = 0; i < 7; i++) if (gl.bindSampler) gl.bindSampler(i, null); this.bind(1, this.tGround, gl.TEXTURE_2D_ARRAY); this.bind(2, this.tLeaf, gl.TEXTURE_2D_ARRAY); this.bind(0, this.shTex || null); }
  setUnits() { this.unit = { tShadow: 0, tGround: 1, tLeaf: 2, tImp: 3, t: 4, tB: 5, tR: 6 }; for (const k in this.P) { const p = this.P[k]; gl.useProgram(p.p); for (const u in this.unit) if (p.u[u]) gl.uniform1i(p.u[u], this.unit[u]); } }
  setR(n, R) { const p = this.P[n]; gl.useProgram(p.p); gl.uniformMatrix3fv(p.u.uR, false, R || [1, 0, 0, 0, 1, 0, 0, 0, 1]); }
  // one mesh per character and outfit; colours come from the material table
  body(l, lod) { const own = l.runner === 'own', key = personKey(l) + '|' + l.outfit + '|' + lod + (l.skate ? 's' : ''); if (this.rm[key]) return this.rm[key]; gl.bindVertexArray(null);
    // trying out faces in the creator must not fill the memory
    if (own) { const K = Object.keys(this.rm).filter(k => k.startsWith('own')); if (K.length > 26) for (const k of K.slice(0, 12)) { gl.deleteVertexArray(this.rm[k].vao); for (const b of this.rm[k].bufs || []) gl.deleteBuffer(b); delete this.rm[k]; } } return this.rm[key] = buildRunner([1, 0, .5][lod], { ...personOf(l).st, ...byId(OUTFITS, l.outfit).st, skate: l.skate }); }
  // what hangs, flaps or is being pulled on a runner
  cloth(u, r) { const p = r.pull, s = r.sway; gl.uniform4f(u.uPull, p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0, p ? p[3] : 0); if (p) { const a = p[4]; gl.uniform4f(u.uPullA, a[0], a[1], a[2], a[3]); gl.uniform1f(u.uPullM, a[4]); } gl.uniform1f(u.uDrop, r.drop || 0); gl.uniform4f(u.uSway, s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0, s ? s[3] : 0); gl.uniform1f(u.uFlap, s ? s[4] : 0); }
  drawBody(r, lod) { const m = this.body(r.look, lod); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); this.calls++; }
  drawDyn(S, prog, near) { if (!S.dyn || !S.dyn.length) return; for (const o of S.dyn) { const d = Math.hypot(o.p[0] - S.cam.pos[0], o.p[2] - S.cam.pos[2]); if (d > (near ? 45 : 150)) continue; const m = this.dynM[o.k]; if (o.R) this.setR(prog, o.R); gl.bindVertexArray(m.vao); gl.vertexAttrib4f(4, o.p[0], o.p[1], o.p[2], o.s || 1); gl.vertexAttrib2f(5, o.a || 0, 1); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); if (o.R) this.setR(prog); } }
  bind(u, t, target = gl.TEXTURE_2D) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(target, t); }

  setQuality(name) {
    const q = QUALITY[name]; if (this.qName === name) return; this.qName = name; this.q = q;
    if (this.det !== q.det) { if (this.tGround) { gl.deleteTexture(this.tGround); gl.deleteTexture(this.tLeaf); } this.det = q.det; this.tGround = Textures.ground(q.det); this.tLeaf = Textures.foliage(256); this.bind(1, this.tGround, gl.TEXTURE_2D_ARRAY); this.bind(2, this.tLeaf, gl.TEXTURE_2D_ARRAY); if (!this.imps) this.makeImpostors(); }
    this.far1 = null; if (this.shTex) { gl.deleteTexture(this.shTex); gl.deleteFramebuffer(this.shFb); }
    gl.activeTexture(gl.TEXTURE0); this.shTex = GLX.tex(q.sh * 2, q.sh, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.sw = 0; if (this.track) this.fillTufts();
  }

  makeImpostors() {
    this.imps = {}; const W = 256, H = 512;
    for (const k of TREES) {
      const t = gl.createTexture(); this.bind(3, t); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, W, H); const fb = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      const [hw, y, h] = IMPBOX[k], P = this.P.prop, vp = M.mul(M.ortho(-hw, hw, y, y + h, 1, 60), M.look([0, 0, 30], [0, 0, 0], [0, 1, 0])); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform1f(P.u.uAlbedo, 1); gl.uniform1f(P.u.uA2C, 0); gl.uniform1f(P.u.uFadeB, 0); gl.uniform3f(P.u.uTint, 1, 1, 1); gl.uniform3f(P.u.uCam, 0, 5, 30);
      const m = this.props[k].hi, v = GLX.vao([{ buf: m.vb, attrs: PROP_ATTR }], m.ib); gl.bindVertexArray(v); gl.vertexAttrib4f(4, 0, 0, 0, 1); gl.vertexAttrib2f(5, 0, 1); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.uniform1f(P.u.uAlbedo, 0);
      this.bind(3, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(d); this.imps[k] = t;
    }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ----- course data to GPU -----
  free() { if (this.res) for (const [f, o] of this.res) gl[f](o); this.res = []; }
  keep(kind, o) { this.res.push([kind, o]); return o; }
  loadTrack(T) {
    this.free(); this.track = T; const E = T.env, kb = b => this.keep('deleteBuffer', b), kv = v => this.keep('deleteVertexArray', v), m = T.mesh();
    const pb = kb(GLX.buf(m.P)), ab = kb(GLX.buf(m.A)), at = [{ buf: pb, attrs: [[0, 3, gl.FLOAT, false, 12, 0]] }, { buf: ab, attrs: [[1, 4, gl.BYTE, true, 8, 0], [2, 4, gl.UNSIGNED_BYTE, true, 8, 4]] }];
    this.strips = m.strips.map(s => ({ vao: kv(GLX.vao(at, kb(GLX.buf(s.idx, gl.ELEMENT_ARRAY_BUFFER)))), n: s.idx.length, z0: s.z0, z1: s.z1, y0: s.y0, y1: s.y1, x: s.x }));
    this.sets = {}; const mkSet = (key, list, k, R, sway) => { if (!list.length) return; list.sort((a, b) => a.z - b.z); const d = new Float32Array(list.length * 6), z = new Float32Array(list.length); list.forEach((o, i) => { d.set([o.x, o.y, o.z, o.s, o.a, o.t], i * 6); z[i] = o.z; }); const ib = kb(GLX.buf(d)), p = this.props[k]; this.sets[key] = { k, d, z, ib, R, n: list.length, m: p.hi, vao: p.hi && kv(GLX.vao([{ buf: p.hi.vb, attrs: PROP_ATTR }, { buf: ib, attrs: INST_ATTR() }], p.hi.ib)), imp: IMPBOX[k] && kv(GLX.vao([{ buf: this.quad, attrs: [[0, 2, gl.FLOAT, false, 8, 0]] }, { buf: ib, attrs: INST_ATTR() }])) }; };
    this.mkSet = mkSet; for (const k of [0, 2, 5, 6, 10, 13]) mkSet('t' + k, T.trees.filter(o => o.k === k), k, 420); for (const k of [7, 8, 9]) { mkSet('r' + k, T.rocks.filter(o => o.k === k), k, 260); mkSet('p' + k, T.pebbles.filter(o => o.k === k), k, 38); }
    for (let i = 0; i < 4; i++) mkSet('q' + i, T.crowd.filter(o => o.k === 20 + i), 20 + i, 170); if (T.cows && T.cows.length) mkSet('qc', T.cows, T.def.sheep ? 31 : 30, 190); if (T.bush.length) mkSet('bush', T.bush, T.bush[0].k, 85); this.fillTufts();
    const fx = Scenery.fixtures(T), fm = fx.m; { // sorted along the course, so only the stretch in view is drawn
      const n = fm.i.length / 3, zc = new Float32Array(n), id = Array.from({ length: n }, (_, k) => k); for (let k = 0; k < n; k++) zc[k] = (fm.v[fm.i[k * 3]][0][2] + fm.v[fm.i[k * 3 + 1]][0][2] + fm.v[fm.i[k * 3 + 2]][0][2]) / 3; id.sort((p, q) => zc[p] - zc[q]); const old = fm.i; fm.i = new Array(n * 3); id.forEach((k, j) => { for (let q = 0; q < 3; q++) fm.i[j * 3 + q] = old[k * 3 + q]; }); this.fixZ = { n, z: Float32Array.from(id, k => zc[k]) }; }
    const fd = fm.data(); kb(fd.vb); kb(fd.ib); this.fix = { vao: kv(GLX.vao([{ buf: fd.vb, attrs: PROP_ATTR }], fd.ib)), n: fd.n }; this.lamps = fx.lamps;
    // water
    const wv = [], wi = []; for (const s of T.streams) for (let v = -190, j = 0; v <= 190; v += 5, j++) { const o = wv.length / 5; for (const u of [-1, -.6, 0, .6, 1]) wv.push(s.x + v, s.y - .25 + .26 + Math.max(0, Math.abs(v) - 25) * .02, s.z + u * 6.8, u, v); if (j) for (let q = 0; q < 4; q++) { const a = o - 5 + q, b = o + q; wi.push(a, b, a + 1, a + 1, b, b + 1); } }
    this.water = wi.length ? { vao: kv(GLX.vao([{ buf: kb(GLX.buf(new Float32Array(wv))), attrs: [[0, 3, gl.FLOAT, false, 20, 0], [1, 2, gl.FLOAT, false, 20, 12]] }], kb(GLX.buf(new Uint16Array(wi), gl.ELEMENT_ARRAY_BUFFER)))), n: wi.length } : null;
    this.sea = null; if (T.def.sea) { const y = T.at(T.H, T.len) - 16, sv = [], si = [], xs = []; for (let i = 0; i <= 24; i++) xs.push(-1600 + i * 133); for (let j = 0; j <= 44; j++) for (const x of xs) { const z = -500 + j * 100; sv.push(T.at(T.XS, clamp(z, 0, T.len)) - 1700 + x, y, z, 0, 0); } for (let j = 0; j < 44; j++) for (let i = 0; i < 24; i++) { const a = j * 25 + i; si.push(a, a + 25, a + 1, a + 1, a + 25, a + 26); } this.sea = { vao: kv(GLX.vao([{ buf: kb(GLX.buf(new Float32Array(sv))), attrs: [[0, 3, gl.FLOAT, false, 20, 0], [1, 2, gl.FLOAT, false, 20, 12]] }], kb(GLX.buf(new Uint16Array(si), gl.ELEMENT_ARRAY_BUFFER)))), n: si.length }; }
    this.shafts = null; if (T.shafts && T.shafts.length && !E.rain) { const n = T.shafts.length, d = new Float32Array(n * 5); T.shafts.forEach((s, i) => d.set([s.x, s.y, s.z, s.w, s.t], i * 5)); const b = kb(GLX.buf(d)); this.shafts = { n, z: Float32Array.from(T.shafts, s => s.z), b, vao: kv(GLX.vao([{ buf: this.quad, attrs: [[0, 2, gl.FLOAT, false, 8, 0]] }, { buf: b, attrs: [[4, 4, gl.FLOAT, false, 20, 0, 1], [5, 1, gl.FLOAT, false, 20, 16, 1]] }])) }; }
    this.buildMountains(T, kb, kv);
    // environment constants
    const h = c => hex(c), sun = V.norm(E.sun); this.env = { E, sun, pal: new Float32Array(E.pal.flatMap(h)), rock: new Float32Array([...h(E.pal[4]), ...h(E.pal[5])]), valley: h(E.valley), fogSun: E.night ? [.03, .04, .06] : V.mul(E.sunCol, .20) }; if (this.hero) { this.hero.clear(); this.hero.light(E, sun); this.clean(); }
  }
  fillTufts() { const T = this.track; if (!T || !T.tufts.length || !this.mkSet) return; const n = Math.floor(T.tufts.length * Math.min(1, this.q.tuft)); if (T.flora) for (const k of [11, 12, 14]) this.mkSet('fl' + k, T.flora.filter((o, i) => o.k === k && i % 10 < 10 * Math.min(1, this.q.tuft + .2)), k, this.q.tuftR); this.mkSet('tuft', T.tufts.slice().sort((a, b) => (a.a * 1000 % 1) - (b.a * 1000 % 1)).slice(0, n), 1, this.q.tuftR); }
  buildMountains(T, kb, kv) {
    const E = T.env, r0 = 420, NA = 420, NR = 44, P = [], I = [], top = 1150 * E.peak, sd = T.def.seed; this.mtTop = top;
    for (let j = 0; j <= NR; j++) { const t = j / NR, R = r0 * Math.pow(7200 / r0, t); for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * TAU, x = Math.cos(a) * R, z = Math.sin(a) * R, up = sstep(1000, 3600, R) * (1 - .35 * sstep(5200, 7200, R)); let h = up * top * (Math.pow(ridged(x / 2900 + sd + fbm(x / 1500, z / 1500, 3) * .5, z / 2900 + fbm(z / 1500 + 9, x / 1500, 3) * .5, 6), 1.1) * .92 + fbm(x / 620 + sd, z / 620, 4) * .22); if (E.mesa) { const m = fbm(x / 1100 + sd, z / 1100, 4) + .12; h = up * top * (sstep(.02, .10, m) * .42 + sstep(.22, .28, m) * .33) + fbm(x / 300, z / 300, 3) * 50 * up; } h += -Math.min(R, 1500) * .20 - 70 + fbm(x / 500, z / 500, 3) * 60 * sstep(500, 1000, R); P.push([x, h, z]); } }
    const w = NA + 1; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const d = new Float32Array(P.length * 6); P.forEach((p, k) => { const j = Math.floor(k / w), i = k % w, a = P[j * w + (i + NA - 1) % NA], b = P[j * w + (i + 1) % NA], c = P[Math.max(0, j - 1) * w + i], e = P[Math.min(NR, j + 1) * w + i]; let n = V.norm(V.cross(V.sub(b, a), V.sub(e, c))); if (n[1] < 0) n = V.mul(n, -1); d.set([...p, ...n], k * 6); });
    this.mt = { vao: kv(GLX.vao([{ buf: kb(GLX.buf(d)), attrs: [[0, 3, gl.FLOAT, false, 24, 0], [1, 3, gl.FLOAT, false, 24, 12]] }], kb(GLX.buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER)))), n: I.length };
  }

  // ----- render targets -----
  size() {
    const cv = this.canvas, W = cv.width, H = cv.height, k = Math.min(1, this.q.h / H) * this.dyn, w = Math.max(16, Math.round(W * k / 8) * 8), h = Math.max(16, Math.round(H * k / 8) * 8);
    if (w === this.sw && h === this.sh && this.tg) return; this.sw = w; this.sh = h;
    if (this.tg) for (const [f, o] of this.tg) gl[f](o); const tg = this.tg = [], hdr = GLX.hdr, IF = hdr ? gl.RGBA16F : gl.RGBA8, TY = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const mk = (w, h) => { gl.activeTexture(gl.TEXTURE4); const t = GLX.tex(w, h, IF, gl.RGBA, TY, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); tg.push(['deleteTexture', t], ['deleteFramebuffer', f]); return { t, f, w, h }; };
    this.main = mk(w, h); const s = this.q.msaa ? Math.min(this.q.msaa, gl.getInternalformatParameter(gl.RENDERBUFFER, IF, gl.SAMPLES)[0] || 0) : 0; this.ms = s;
    const db = gl.createRenderbuffer(); tg.push(['deleteRenderbuffer', db]); gl.bindRenderbuffer(gl.RENDERBUFFER, db); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    if (s) { const cb = gl.createRenderbuffer(), f = gl.createFramebuffer(); tg.push(['deleteRenderbuffer', cb], ['deleteFramebuffer', f]); gl.bindRenderbuffer(gl.RENDERBUFFER, cb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, IF, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db); this.draw = f; }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db); this.draw = this.main.f; }
    this.lv = []; let a = w, b = h; for (let i = 0; i < 5; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.lv.push(mk(a, b)); } this.ray = mk(Math.max(4, w >> 2), Math.max(4, h >> 2));
  }

  range(s, z0, z1) { const lo = v => { let a = 0, b = s.n; while (a < b) { const m = a + b >> 1; s.z[m] < v ? a = m + 1 : b = m; } return a; }; const a = lo(z0), b = lo(z1); return [a, b - a]; }
  drawFix(z0, z1) { const [a, n] = this.range(this.fixZ, z0, z1); if (n > 0) gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_INT, a * 12); }
  drawSet(s, a, n, imp) {
    if (n <= 0) return; gl.bindVertexArray(imp ? s.imp : s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.ib); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, a * 24); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, a * 24 + 16);
    imp ? gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n) : gl.drawElementsInstanced(gl.TRIANGLES, s.m.n, gl.UNSIGNED_INT, 0, n); this.calls++;
  }
  use(name) {
    const p = this.P[name], u = p.u; gl.useProgram(p.p); if (p.f === this.frame) return u; p.f = this.frame; const c = this.C, e = this.env;
    const v3 = (n, v) => u[n] && gl.uniform3f(u[n], v[0], v[1], v[2]), f1 = (n, v) => u[n] && gl.uniform1f(u[n], v), E = e.E;
    v3('uCam', c.pos); v3('uSun', e.sun); v3('uSunCol', E.sunCol); v3('uAmb', c.dark ? V.mul(E.amb, 1 - .8 * c.dark) : E.amb); v3('uGnd', c.dark ? V.mul(E.ground, 1 - .8 * c.dark) : E.ground); v3('uFog', E.fog); v3('uFogSun', e.fogSun); f1('uFogD', E.fogD); f1('uTime', c.time); f1('uNight', E.night ? 1 : 0); f1('uSnow', E.snow ? 1 : 0); f1('uHi', this.q.hi); f1('uRich', E.rich ? 1 : 0); f1('uShTex', 1 / this.q.sh); f1('uShOn', 1); f1('uWind', 1);
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, c.vp); if (u.uSM0) gl.uniformMatrix4fv(u.uSM0, false, c.sm0); if (u.uSM1) gl.uniformMatrix4fv(u.uSM1, false, c.sm1); if (u.uIVP) gl.uniformMatrix4fv(u.uIVP, false, c.ivp);
    if (u.uLampP) gl.uniform4fv(u.uLampP, c.lamps); v3('uHeadP', c.headP); v3('uHeadD', c.headD); f1('uHeadI', c.headI); if (u.uPal) gl.uniform3fv(u.uPal, e.pal); if (u.uRock) gl.uniform3fv(u.uRock, e.rock); v3('uSkyC', E.sky); v3('uHorC', E.hor); v3('uSkyR', V.lerp(E.sky, E.amb, .4)); v3('uHorR', E.hor); f1('uDrift', E.drift); f1('uLava', E.lava ? 1 : 0); f1('uWet', E.rain ? .55 : 0); f1('uClouds', E.clouds); v3('uPave', E.pave || [0, 0, 0]); v3('uCx', c.x); v3('uCy', c.y); f1('uA2C', this.ms ? 1 : 0); return u;
  }

  render(S) {
    if (!this.track) return; this.size(); this.frame = (this.frame || 0) + 1; this.calls = 0; const q = this.q, E = this.env.E, cam = S.cam, T = this.track, pos = cam.pos;
    const z = V.norm(V.mul(cam.dir, -1)), x = V.norm(V.cross(cam.up, z)), y = V.cross(z, x), view = M.look(pos, V.add(pos, cam.dir), cam.up), proj = M.persp(cam.fov, this.sw / this.sh, .12, 9000), vp = M.mul(proj, view), f = S.focus;
    const light = (ctr, R) => { const s = this.env.sun, L = M.look(V.mad(ctr, s, 160), ctr, [0, 1, .01]), o = M.pt(L, [0, 0, 0]), st = 2 * R / q.sh, P = M.ortho(-R, R, -R, R, 1, 420); L[12] -= (o[0] % st); L[13] -= (o[1] % st); return M.mul(P, L); };
    const nearL = this.lamps.length ? this.lamps.filter(l => Math.abs(l[2] - f[2]) < 60).sort((a, b) => V.len(V.sub(a, f)) - V.len(V.sub(b, f))).slice(0, 3) : [], lp = new Float32Array(12); nearL.forEach((l, i) => lp.set([...l, 7], i * 4));
    this.C = { pos, view, proj, vp, ivp: M.inv(vp), x, y, time: S.time, sm0: light(V.mad(f, cam.dir, 2.5), 9), sm1: light(V.mad(f, [cam.dir[0], 0, cam.dir[2]], 38), 70), lamps: lp, headP: S.headP || [0, 0, 0], headD: S.headD || [0, 0, 1], headI: S.headP ? (E.night ? 11 : 8 * (S.dark || 0)) : 0, dark: S.dark || 0 };
    // the wide shadow map is world-fixed, so it is refreshed every second frame and reused in between
    const o1 = this.far1; this.skip1 = !!(o1 && o1.T === T && o1.q === q.sh && !o1.used && Math.hypot(o1.f[0] - f[0], o1.f[2] - f[2]) < 4 && V.dot(o1.d, cam.dir) > .985); if (this.skip1) { this.C.sm1 = o1.m; o1.used = 1; } else this.far1 = { T, q: q.sh, m: this.C.sm1, f: f.slice(), d: cam.dir.slice(), used: 0 };
    // does a tree at x, y, z throw its shadow into the map with matrix m? its foot and top are tested in light space
    const casts = (m, x, y, z, s) => { const h = 19 * s, u = m[0] * x + m[4] * y + m[8] * z + m[12], v = m[1] * x + m[5] * y + m[9] * z + m[13], a = m[4] * h, b = m[5] * h, w = 3.4 * s * Math.hypot(m[0], m[4], m[8]); return Math.min(u, u + a) - w < 1 && Math.max(u, u + a) + w > -1 && Math.min(v, v + b) - w < 1 && Math.max(v, v + b) + w > -1; };
    // visible strips
    const pl = []; for (let i = 0; i < 4; i++) { const s = i & 1 ? -1 : 1, k = i >> 1; pl.push([vp[3] + s * vp[k], vp[7] + s * vp[4 + k], vp[11] + s * vp[8 + k], vp[15] + s * vp[12 + k]]); }
    const vis = this.strips.filter(s => { if (s.z0 > pos[2] + q.far + 500 || s.z1 < pos[2] - q.far * .6) return false; for (const p of pl) if (p[0] * (s.x + (p[0] > 0 ? 460 : -460)) + p[1] * (p[1] > 0 ? s.y1 : s.y0) + p[2] * (p[2] > 0 ? s.z1 : s.z0) + p[3] < 0) return false; return true; });
    let za = 1e9, zb = -1e9; for (const s of vis) { za = Math.min(za, s.z0); zb = Math.max(zb, s.z1); }

    // near trees, chosen on the CPU
    for (const k of TREES) { const s = this.sets['t' + k], nb = this.nearBuf[k]; nb.cam.n = nb.sh.n = nb.s0.n = 0; if (!s) continue; const R = q.trees * 1.08; let [a, n] = this.range(s, Math.min(pos[2], f[2]) - 78, Math.max(pos[2], f[2]) + 112); for (let i = a; i < a + n; i++) { const o = i * 6, dx = s.d[o] - pos[0], dz = s.d[o + 2] - pos[2], d = Math.hypot(dx, s.d[o + 1] - pos[1], dz); if (d < R && dx * cam.dir[0] + dz * cam.dir[2] > -7 && nb.cam.n < 700) nb.cam.a.set(s.d.subarray(o, o + 6), nb.cam.n++ * 6); const fx = s.d[o] - f[0] - cam.dir[0] * 38, fz = s.d[o + 2] - f[2] - cam.dir[2] * 38; if (fx * fx + fz * fz < 6200 && !(E.forest && k !== 13 && Math.abs(s.d[o] - T.at(T.X, s.d[o + 2])) > 22 && (s.d[o + 4] * 13) % 1 > .3)) { const X = s.d[o], Y = s.d[o + 1], Z = s.d[o + 2], S = s.d[o + 3] * (k === 13 ? 1 : .56); if (!this.skip1 && nb.sh.n < 700 && casts(this.C.sm1, X, Y, Z, S)) nb.sh.a.set(s.d.subarray(o, o + 6), nb.sh.n++ * 6); if (nb.s0.n < 700 && casts(this.C.sm0, X, Y, Z, S)) nb.s0.a.set(s.d.subarray(o, o + 6), nb.s0.n++ * 6); } }
      for (const b of [nb.cam, nb.sh, nb.s0]) if (b.n) { gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.a, 0, b.n * 6); } }

    // --- shadows ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb); this.bind(0, null); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); if (this.skip1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, q.sh, q.sh); } gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    for (let c = 0; c < (this.skip1 ? 1 : 2); c++) {
      gl.viewport(c * q.sh, 0, q.sh, q.sh); const mvp = c ? this.C.sm1 : this.C.sm0;
      let u = this.P.racerD.u; gl.useProgram(this.P.racerD.p); gl.uniformMatrix4fv(u.uVP, false, mvp); for (const r of S.racers) { const d = V.len(V.sub(r.pos, f)); if (d < (c ? 85 : 14)) { gl.uniform4fv(u.uBones, r.bones); this.cloth(u, r); this.drawBody(r, c || d > 8 ? 1 : 2); } }
      u = this.P.propD.u; gl.useProgram(this.P.propD.p); gl.uniformMatrix4fv(u.uVP, false, mvp); gl.uniform3f(u.uCam, ...pos); gl.uniform1f(u.uTime, S.time); gl.uniform1f(u.uWind, 1); gl.uniform1f(u.uFadeB, 0);
      gl.bindVertexArray(this.fix.vao); gl.vertexAttrib4f(4, 0, 0, 0, 1); gl.vertexAttrib2f(5, 0, 1); this.drawFix(f[2] - (c ? 62 : 14), f[2] + (c ? 132 : 18)); this.drawDyn(S, 'propD', 1);
      for (const k of TREES) { const b = this.nearBuf[k][c ? 'sh' : 's0']; if (b.n) { gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.props[k].lo.n, gl.UNSIGNED_INT, 0, b.n); } }
      for (const k in this.sets) { const s = this.sets[k]; if (IMPBOX[s.k] || k[0] === 'p' || k === 'tuft' || k[0] === 'f' || (k === 'bush' && c)) continue; const R = c ? 100 : 14; this.drawSet(s, ...this.range(s, f[2] - (c ? 60 : R), f[2] + R)); }
      if (c) { gl.useProgram(this.P.terrainD.p); gl.uniformMatrix4fv(this.P.terrainD.u.uVP, false, mvp); for (const s of this.strips) if (s.z1 > f[2] - 60 && s.z0 < f[2] + 130) { gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); } }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); this.bind(0, this.shTex);

    // --- scene ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.draw); gl.viewport(0, 0, this.sw, this.sh); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.colorMask(true, true, true, false); gl.depthFunc(gl.LEQUAL);
    let u = this.use('racer'); gl.uniform3f(u.uDirtC, ...hex(E.pal[E.snow ? 1 : 0]));
    for (const r of S.racers) { if (r.hide) continue; const d = V.len(V.sub(r.pos, pos)); if (d > 380) continue; gl.uniform4fv(u.uBones, r.bones); this.cloth(u, r); gl.uniform1f(u.uDropF, r.drop || 0); gl.uniform1f(u.uTurbo, r.turbo || 0); gl.uniform4fv(u.uMat, r.mats); gl.uniform1f(u.uDirt, r.dirt || 0); gl.uniform1f(u.uFade, r.fade ?? 1); this.drawBody(r, d < (q.hi ? 6 : this.qName === 'low' ? 0 : 5) ? 0 : d < (q.hi ? 20 : 11) ? 2 : 1); }
    u = this.use('prop'); gl.uniform1f(u.uAlbedo, 0); gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform1f(u.uFadeB, 0);
    gl.bindVertexArray(this.fix.vao); gl.vertexAttrib4f(4, 0, 0, 0, 1); gl.vertexAttrib2f(5, 0, 1); this.drawFix(pos[2] - (cam.dir[2] < 0 ? q.far : 16), pos[2] + (cam.dir[2] < 0 ? 16 : q.far)); this.drawDyn(S, 'prop');
    const setR = (s, R) => { const a = Math.max(za - 5, pos[2] - R), b = Math.min(zb + 5, pos[2] + R); return this.range(s, a, b); };
    for (const k in this.sets) { const s = this.sets[k]; if (k[0] === 'r' || k[0] === 'q' || s.k === 5 || s.k === 6) { gl.uniform1f(u.uFadeA, s.R * .8); gl.uniform1f(u.uFadeB, s.R); this.drawSet(s, ...setR(s, s.R)); } else if (k[0] === 'p') { gl.uniform1f(u.uFadeA, 20); gl.uniform1f(u.uFadeB, 34); this.drawSet(s, ...setR(s, 34)); } }
    u = this.use('terrain'); vis.sort((a, b) => Math.abs((a.z0 + a.z1) / 2 - pos[2]) - Math.abs((b.z0 + b.z1) / 2 - pos[2])); for (const s of vis) { gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); this.calls++; }
    if (this.hero && S.hero) { this.calls += this.hero.draw(S, this.C, this.draw, this.sw, this.sh, E.night); this.clean(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.draw); gl.viewport(0, 0, this.sw, this.sh); gl.colorMask(true, true, true, false); if (this.bind3) this.bind3(); }
    if (this.ms) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); u = this.use('prop'); gl.uniform1f(u.uFadeB, 0); gl.uniform3f(u.uTint, ...E.leaf);
    for (const k of TREES) { const b = this.nearBuf[k].cam; if (b.n) { gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.props[k].hi.n, gl.UNSIGNED_INT, 0, b.n); this.calls++; } }
    if (this.sets.bush) { gl.uniform3f(u.uTint, ...(E.bushCol || [.8, .85, .72])); const s = this.sets.bush; gl.uniform1f(u.uFadeA, s.R * .6); gl.uniform1f(u.uFadeB, s.R); this.drawSet(s, ...setR(s, s.R)); }
    if (this.sets.tuft) { const s = this.sets.tuft; gl.uniform3f(u.uTint, ...E.tuftCol); gl.uniform1f(u.uFadeA, q.tuftR * .55); gl.uniform1f(u.uFadeB, q.tuftR); this.drawSet(s, ...setR(s, q.tuftR)); }
    for (const k of ['fl11', 'fl12', 'fl14']) if (this.sets[k]) { const s = this.sets[k]; gl.uniform3f(u.uTint, ...(k === 'fl14' ? [1, 1, 1] : k === 'fl11' ? [1, 1.05, .9] : [.80, .92, .60])); gl.uniform1f(u.uFadeA, q.tuftR * .55); gl.uniform1f(u.uFadeB, q.tuftR); this.drawSet(s, ...setR(s, q.tuftR)); }
    u = this.use('imp'); gl.uniform3f(u.uTint, ...E.leaf); gl.uniform1f(u.uNear, q.trees * 1.08); gl.uniform1f(u.uFar, q.far + 200); for (const k of TREES) { const s = this.sets['t' + k]; if (!s) continue; this.bind(3, this.imps[k]); gl.uniform4f(u.uBox, ...IMPBOX[k], 0); this.drawSet(s, ...setR(s, q.far + 200), true); }
    if (this.ms) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    u = this.use('mt'); gl.uniform3f(u.uValley, ...this.env.valley); gl.uniform1f(u.uSnowline, E.snowline); gl.uniform1f(u.uTop, this.mtTop); gl.uniform1f(u.uDrop, 0); gl.bindVertexArray(this.mt.vao); gl.drawElements(gl.TRIANGLES, this.mt.n, gl.UNSIGNED_SHORT, 0);
    gl.colorMask(true, true, true, true); this.use('sky'); gl.bindVertexArray(this.empty); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    if (this.sea) { this.use('water'); gl.bindVertexArray(this.sea.vao); gl.depthMask(true); gl.drawElements(gl.TRIANGLES, this.sea.n, gl.UNSIGNED_SHORT, 0); gl.depthMask(false); }
    if (this.water) { this.use('water'); gl.bindVertexArray(this.water.vao); gl.drawElements(gl.TRIANGLES, this.water.n, gl.UNSIGNED_SHORT, 0); }
    if (this.shafts && q.hi) { u = this.use('shaft'); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); const s = this.shafts, [a, n] = this.range(s, pos[2] - 6, pos[2] + 75); if (n > 0) { gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 20, a * 20); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 20, a * 20 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); this.calls++; } gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); }
    if (S.parts && S.parts.n) { this.use('part'); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.parts.data, 0, S.parts.n * 10); gl.bindVertexArray(this.partVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.parts.n); }
    if (E.weather || E.grit || E.motes && q.hi) { const mo = E.motes && !E.weather && !E.grit; u = this.use('snow'); gl.uniform1f(u.uRain, E.rain ? 1 : 0); gl.uniform1f(u.uCalm, mo ? .13 : 1); gl.uniform1f(u.uSize, E.rain ? .0085 : E.grit ? .011 : mo ? .0065 : .014); gl.uniform3f(u.uTintW, ...(E.grit === 1 ? [1, .72, .45] : E.grit ? [.35, .32, .32] : E.rain ? [.75, .85, 1] : mo ? [1.5, 1.35, .8] : [1, 1, 1])); gl.uniform3f(u.uVel, ...(S.vel || [0, 0, 0])); gl.bindVertexArray(this.snowVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, mo ? 900 : q.hi ? 2600 : 1100); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    if (this.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.f); gl.blitFramebuffer(0, 0, this.sw, this.sh, 0, 0, this.sw, this.sh, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    // --- post ---
    gl.bindVertexArray(this.empty); const pass = (name, src, dst, set) => { const p = this.P[name]; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : this.canvas.width, dst ? dst.h : this.canvas.height); this.bind(4, src.t); if (p.u.px) gl.uniform2f(p.u.px, 1 / src.w, 1 / src.h); set && set(p.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    pass('bright', this.main, this.lv[0], u => gl.uniform1f(u.uTh, E.night ? .8 : 1.15)); for (let i = 1; i < 5; i++) pass('down', this.lv[i - 1], this.lv[i]);
    let ray = 0; const sp = this.env.sun, cd = V.dot(sp, cam.dir), clip = M.pt(vp, V.mad(pos, sp, 1000)), wq = vp[3] * (pos[0] + sp[0] * 1000) + vp[7] * (pos[1] + sp[1] * 1000) + vp[11] * (pos[2] + sp[2] * 1000) + vp[15];
    if (q.rays && !E.night && cd > .1 && wq > 0) { ray = sstep(.1, .75, cd) * .34; pass('rays', this.lv[1], this.ray, u => { gl.uniform2f(u.uS, clip[0] / wq * .5 + .5, clip[1] / wq * .5 + .5); gl.uniform1f(u.uAsp, this.sw / this.sh); }); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 3; i >= 0; i--) pass('up', this.lv[i + 1], this.lv[i]); gl.disable(gl.BLEND);
    this.bind(5, this.lv[0].t); this.bind(6, this.ray.t);
    pass('final', this.main, null, u => { gl.uniform1f(u.uVig, E.rich && !E.forest ? .20 : .32); gl.uniform1f(u.uBloom, E.night ? .16 : .085); gl.uniform1f(u.uRay, ray); gl.uniform1f(u.uBlur, S.blur || 0); gl.uniform1f(u.uT, S.time % 7); gl.uniform1f(u.uSat, E.snow ? .98 : E.mesa ? .94 : E.rich ? 1.07 : 1.06); gl.uniform1f(u.uExp, (E.night ? 1.7 : E.rain ? .92 : E.lava ? .95 : E.snow ? .50 : E.mesa ? .50 : .60) * (S.exp || 1)); gl.uniform1f(u.uFlash, S.flash || 0); gl.uniform1f(u.uHurt, S.hurt || 0); gl.uniform1f(u.uAA, this.ms ? 0 : 1); gl.uniform3f(u.uRayC, ...V.mul(E.sunCol, .30)); gl.uniform3f(u.uLift, ...V.mul(E.fog, .035)); gl.uniform2f(u.uC, .5, .52); });
    gl.enable(gl.DEPTH_TEST);
  }
}

// ---------- particles ----------
class Particles {
  constructor(n = 700) { this.max = n; this.p = []; this.data = new Float32Array(n * 10); this.n = 0; }
  add(x, y, z, vx, vy, vz, life, s0, s1, col, a, kind = 0, grav = 0, drag = 1) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, t: 0, life, s0, s1, col, a, kind, grav, drag, r: Math.random() * TAU, w: (Math.random() - .5) * (kind ? 9 : 1.2) }); }
  step(dt) { let k = 0; for (const q of this.p) { q.t += dt; if (q.t >= q.life) continue; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.w * dt; this.p[k++] = q; } this.p.length = k; }
  pack(cam) { const l = this.p; for (const q of l) q.d = (q.x - cam[0]) ** 2 + (q.y - cam[1]) ** 2 + (q.z - cam[2]) ** 2; l.sort((a, b) => b.d - a.d); this.n = l.length; const o = this.data; l.forEach((q, i) => { const f = q.t / q.life, k = i * 10; o[k] = q.x; o[k + 1] = q.y; o[k + 2] = q.z; o[k + 3] = lerp(q.s0, q.s1, Math.sqrt(f)); o[k + 4] = q.col[0]; o[k + 5] = q.col[1]; o[k + 6] = q.col[2]; o[k + 7] = q.a * (q.kind ? (f > .7 ? (1 - f) / .3 : 1) : (1 - f) * Math.min(1, q.t * 14)) * sstep(.5, 2.4, Math.sqrt(q.d)); o[k + 8] = q.r; o[k + 9] = q.kind; }); }
}
