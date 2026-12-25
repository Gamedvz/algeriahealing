'use strict';
// SOUND. Voices, steps, blows and places are recordings (sfx.js); music, countdown and the hiss of a slide are made live.
// the songs (tools/sound/songs.py). Each lies in snd/ as a script and is fetched when its turn comes
const SONGS = {}, SONG_OF = { oran: 'rai', algiers: 'chaabi', djelfa: 'naili' }, SONG_L = ['rai', 'chaabi', 'naili', 'street'];
class GameAudio {
  constructor() { this.ctx = null; this.vs = .8; this.vm = .5; this.step = 0; this.next = 0; this.heat = 0; this.mode = 'menu'; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.held) this.ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A({ latencyHint: 'interactive' }), g = (v, d) => { const n = c.createGain(); n.gain.value = v; n.connect(d); return n; };
    const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; cmp.connect(c.destination); this.master = g(1, cmp); this.fx = g(this.vs, this.master); this.mus = g(this.vm * .55, this.master);
    const L = c.sampleRate * 2, mk = f => { const b = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); f(d); return b; };
    this.white = mk(d => { for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1; }); this.brown = mk(d => { let v = 0; for (let i = 0; i < L; i++) { v = (v + (Math.random() * 2 - 1) * .05) / 1.02; d[i] = v * 3.2; } });
    this.gravel = mk(d => { for (let k = 0; k < 2600; k++) { let i = Math.random() * L | 0, a = Math.random() ** 3, f = .15 + Math.random() * .7, n = 40 + Math.random() * 190 | 0; for (let j = 0; j < n && i + j < L; j++) d[i + j] += Math.sin(j * f) * a * Math.exp(-j / n * 5) * .8; } });
    const loop = (b, type, fr, q, dst = this.fx) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; const v = g(0, dst); s.connect(f); f.connect(v); s.start(0, Math.random()); return { s, f, v }; };
    this.wind = loop(this.white, 'lowpass', 900, .3); this.birds = loop(this.white, 'highpass', 900, .3); this.glide = loop(this.white, 'highpass', 700, .3); this.low = loop(this.brown, 'lowpass', 160, .4); this.scrape = loop(this.gravel, 'bandpass', 1100, .5); this.swish = loop(this.white, 'bandpass', 900, .9); this.amb = loop(this.brown, 'lowpass', 420, .3); this.water = loop(this.white, 'highpass', 300, .3); this.crowd = loop(this.white, 'highpass', 150, .3); this.rain = loop(this.white, 'highpass', 200, .3);
    // what the surroundings throw back: long and soft between mountains, short under trees, hard in a tunnel
    const dl = c.createDelay(1), fb = c.createGain(), ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 1900; this.echo = g(1, dl); dl.connect(ef); ef.connect(fb); fb.connect(dl); this.echoT = dl; this.echoF = fb; this.echoOut = g(.5, this.fx); ef.connect(this.echoOut); dl.delayTime.value = .3; fb.gain.value = .3; this.hrtf = false; this.unpack();
    // guitar bus
    const ws = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 7) * .8; } ws.curve = cv; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; ws.connect(lp); lp.connect(hp); this.gtOut = g(.30, this.mus); hp.connect(this.gtOut); this.gt = g(1, ws);
    this.next = c.currentTime + .1; this.breath = 0; this.bird = 1; this.lastStep = 0;
  }
  vol(s, m) { this.vs = s; this.vm = m; if (this.ctx) { this.fx.gain.value = s; this.mus.gain.value = m * .55; } }
  hold(b) { this.held = b; if (this.tape) { if (b) this.tape.pause(); else if (this.songOn) this.tape.play().catch(() => {}); } if (this.ctx) (b ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  to(p, v, t = .06) { if (!isFinite(v)) return; p.setTargetAtTime(v, this.ctx.currentTime, t); }
  noise(buf, dur, type, f0, f1, v, q = .7, at = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, Math.random() * 1.4, dur + .02); }
  tone(type, f0, f1, dur, v, at = 0, dst = this.fx) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + .02); }
  // ---------- recorded sounds ----------
  // decoded once in the background; several takes of one sound are kept together and never played twice in a row
  unpack() {
    this.bank = {}; this.lastTake = {}; this.busy = {}; this.voices(); if (typeof SFX === 'undefined') return; const c = this.ctx;
    for (const [k, [b, len]] of Object.entries(SFX)) { const m = /^(.*?)(\d?)$/.exec(k), g = k.startsWith('say') ? k : m[1], s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const ok = q => { (this.bank[g] = this.bank[g] || []).push([q, len]); if (/_loop$/.test(k)) this.startLoop(k, q, len); }; try { const p = c.decodeAudioData(u.buffer, ok, () => {}); p && p.catch && p.catch(() => {}); } catch (e) { /* this sound stays silent */ } }
  }
  // recordings of your own phrases, handed out by the server you play on
  voices() { this.own = {}; for (let k = 1; k < 6; k++) { let d = null; try { d = localStorage.getItem('screefall.voice.' + k); } catch (e) { /* storage unavailable */ } if (d) this.voiceOf(k, d); } }
  voiceOf(k, d) { if (!this.ctx) return; try { const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const ok = q => { if (q.duration < 6) this.own[k] = [[q, q.duration]]; }, p = this.ctx.decodeAudioData(u.buffer, ok, () => {}); p && p.catch && p.catch(() => {}); } catch (e) { /* not a sound */ } }
  startLoop(k, q, len) { const L = this[{ wind_loop: 'wind', birds_loop: 'birds', crowd_loop: 'crowd', rain_loop: 'rain', water_loop: 'water', skate_loop: 'glide' }[k]]; if (!L) return; const c = this.ctx, s = c.createBufferSource(), off = Math.max(0, q.duration - len) * .5; s.buffer = q; s.loop = true; s.loopStart = off; s.loopEnd = off + len; if (L.s) try { L.s.stop(); } catch (e) { /* not started */ } s.connect(L.f); s.start(0, off); L.s = s; }
  // o: pos (world place, none = in your own ears), rate, at (delay), echo
  play(name, v = 1, o = {}) {
    const c = this.ctx, B = this.bank && this.bank[name]; if (!c || !B || v < .015) return false; const t = c.currentTime + (o.at || 0), pos = o.pos === undefined ? this.src : o.pos; if (this.busy[name] > c.currentTime - .035 && !o.at) return true; this.busy[name] = c.currentTime; if ((this.live = (this.live || 0)) > 30) return true;
    let i = Math.random() * B.length | 0; if (B.length > 1 && i === this.lastTake[name]) i = (i + 1) % B.length; this.lastTake[name] = i; const s = c.createBufferSource(), g = c.createGain(); s.buffer = B[i][0]; s.playbackRate.value = (o.rate || 1) * (.95 + Math.random() * .1); g.gain.value = v; let n = s;
    if (pos) {
      const L = this.ear, d = L ? Math.hypot(pos[0] - L[0], pos[1] - L[1], pos[2] - L[2]) : 0; if (d > 70) return true;
      // the air swallows the high notes of far sounds
      if (d > 9) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(15000 * Math.exp(-(d - 9) / 22), 900, 15000); n.connect(f); n = f; }
      const p = c.createPanner(); p.panningModel = this.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 3.4; p.rolloffFactor = 1.25; if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(...pos); n.connect(p); n = p;
    }
    n.connect(g); g.connect(this.fx); if (o.echo) { const e = c.createGain(); e.gain.value = o.echo; g.connect(e); e.connect(this.echo); } this.live++; s.onended = () => { this.live--; g.disconnect(); }; s.start(t); return true;
  }
  at(name, pos, v = 1, o) { const near = this.ear && pos && this.mine && Math.hypot(pos[0] - this.mine[0], pos[2] - this.mine[2]) < .6; return this.play(name, v, { pos: near ? null : pos, echo: .10, ...o }); }
  // everybody has a voice of his own: a man's or a woman's recording at his own pitch
  who(id) { return { tarek: ['m', 1], ines: ['f', 1.02], mika: ['m', 1.09], suda: ['f', 1.13], jo: ['m', .94], bruno: ['m', .83], qahwi: ['m', .90], sosyala: ['m', 1.06], n97: ['m', 1.03], motaharrich: ['m', .87], hamida: ['m', 1.08], mahdi: ['m', .97], othmani: ['m', .84], libiba: ['f', .98], own: ['m', .98], ownf: ['f', 1.06] }[id] || ['m', 1]; }
  reactAt(kind, id, pos, at = 0, v = .8) { const [g, k] = this.who(id), n = { surprise: 'gasp', yelp: 'pain', pain: 'pain', grunt: 'grunt', effort: 'effort', angry: 'angry', disgust: 'disgust', scream: 'scream', laugh: 'laugh' }[kind] || 'grunt'; this.at(g + '_' + n, pos, v, { rate: k * (kind === 'yelp' ? 1.2 : 1), at, echo: kind === 'scream' ? .5 : .16 }); }
  say(k, id, pos) { if (this.ctx) this.hush = this.ctx.currentTime + 1.7; if (this.own && this.own[k] && Save.d.set.own !== 0) { this.bank.own = this.own[k]; this.busy.own = 0; return this.at('own', pos, 1.25, { echo: .3 }); } const q = this.who(id)[1], f = this.who(id)[0] === 'f'; this.at('say' + k, pos, 1.25, { rate: f ? 1.2 * q : q, echo: .3 }); if (k === 5) this.at('bark', pos, .8, { rate: f ? 1.25 : q, at: .75, echo: .2 }); }

  land(vn, v) { const k = clamp(vn / 9, .2, 1) * v; this.play('land', k); if (vn > 6) this.play('bodyfall', k * .5); if (this.skates) this.play('skate', k * .6, { rate: .8 }); }
  // one footfall: the ground decides. On skates it is a push of the blade instead
  footfall(surf, v, pos) {
    const c = this.ctx; if (!c || v < .02) return; if (this.skates && surf === 'ice') { this.play('skate', .55 * v, { pos, rate: .9 + Math.random() * .2 }); return; }
    const n = surf === 'stone' || surf === 'metal' || surf === 'ice' ? 'step_stone' : surf === 'grass' ? 'step_grass' : surf === 'wet' ? 'step_wet' : surf === 'mud' ? 'step_mud' : surf === 'water' || surf === 'river' ? 'step_water' : surf === 'snow' ? 'step_snow' : surf === 'wood' ? 'step_wood' : this.forest ? 'step_forest' : 'step_dirt'; this.play(n, (n === 'step_mud' || n === 'step_water' ? .45 : .55) * v, { pos });
  }
  jump(v, who, hard) { this.play('swish', .30 * v); if (hard || Math.random() < .5) this.voice('hup', v * .5, who); }
  roll(v) { this.play('rolling', .9 * v); }
  thud(v, hard) { this.play(hard ? 'thump_tree' : 'bodyfall', .95 * v); }
  voice(kind, v, id) { const [g, k] = this.who(id), n = { hup: 'effort', ouch: 'pain', oops: 'grunt', grunt: 'grunt', scream: 'scream' }[kind] || 'grunt'; this.play(g + '_' + n, v * .85, { rate: k, echo: kind === 'scream' ? .5 : .12 }); }
  brush(v) { this.play('swish', .5 * v); this.play('push', .22 * v, { rate: 1.2 }); }
  swing(v) { this.play('swish', .5 * v); }
  pickup(k, v = 1) { this.play(k === 'axe' ? 'hit_stone' : k === 'rope' ? 'swish' : k === 'water' ? 'step_water' : 'good', .55 * v, { rate: k === 'axe' ? 1.7 : 1.15 }); if (v === 1) this.tone('triangle', 620, 930, .12, .10); }
  turbo(v) { this.play('turbo', .9 * v); }
  rumble(v) { if (v > .02) { this.noise(this.brown, .8, 'lowpass', 240, 70, 1.6 * v); this.noise(this.gravel, .5, 'lowpass', 900, 240, .7 * v); } }
  thunder() { this.play('thunder', .9, { at: .3, pos: null }); }
  beep(k) { this.tone('square', k ? 880 : 440, k ? 880 : 440, k ? .5 : .16, .13); this.tone('sine', k ? 1760 : 880, k ? 1760 : 880, k ? .5 : .16, .10); }
  ui(k) { this.unlock(); this.play('ui', k ? .35 : .5, { rate: k ? .85 : 1, pos: null }); }
  tick(up) { this.tone('triangle', up ? 520 : 420, up ? 780 : 300, .12, .14); }
  reward(k) { [0, 4, 7, k ? 12 : 9].forEach((n, i) => this.tone('triangle', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), .2, .10, i * .055)); }
  finish(win) { (win ? [0, 4, 7, 12, 16, 19] : [0, 3, 7]).forEach((n, i) => { this.tone('sawtooth', 220 * 2 ** (n / 12), 220 * 2 ** (n / 12), .5, .06, i * .09); this.tone('triangle', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), .6, .12, i * .09); }); }

  update(dt, G) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const P = G.player, on = P && !G.paused && G.phase !== 'menu', E = G.track && G.track.env, sp = on ? P.speed : 0, k = clamp(sp / 13, 0, 1), sl = on && (P.sliding && P.ground || P.state === 'fall' && P.speed > 1), s = on ? P.surf : 'dirt', wetS = s === 'wet' || s === 'mud' || s === 'water' || s === 'river';
    const T = G.track, C = G.cam, snow = !!(E && E.snow), tun = on && T ? T.at(T.TU, P.c[2]) : 0; this.skates = !!(T && T.def.skate); this.forest = !!(E && E.forest); this.mine = on ? P.c : null;
    // the ears are at the camera, a little towards the runner
    if (C && G.phase !== 'menu') { const q = V.mad(C.pos, C.dir, 1.6), L = c.listener; this.ear = q; if (L.positionX) { for (const [a, v] of [['positionX', q[0]], ['positionY', q[1]], ['positionZ', q[2]], ['forwardX', C.dir[0]], ['forwardY', C.dir[1]], ['forwardZ', C.dir[2]], ['upX', 0], ['upY', 1], ['upZ', 0]]) L[a].value = v; } else { L.setPosition(...q); L.setOrientation(...C.dir, 0, 1, 0); } }
    this.to(this.echoT.delayTime, tun > .3 ? .09 : this.forest ? .15 : .36, .4); this.to(this.echoF.gain, tun > .3 ? .5 : this.forest ? .15 : .34, .4); this.to(this.echoOut.gain, tun > .3 ? .8 : this.forest ? .22 : .5, .4);
    this.to(this.wind.v.gain, on ? (E.amb_snd === 'wind' ? .09 : .015) + k * k * .11 + (P.ground ? 0 : .05) + (E.gale ? .22 : 0) : 0, .15); this.to(this.wind.f.frequency, 700 + k * 1900); this.to(this.low.v.gain, on ? k * .025 : 0); this.to(this.low.f.frequency, 90 + k * 90);
    const gl = this.skates && s === 'ice' && on && P.ground; this.to(this.scrape.v.gain, sl ? (wetS || snow ? .16 : .60) * (.3 + k) : 0, .03); this.to(this.scrape.f.frequency, 700 + k * 900); this.to(this.scrape.s.playbackRate, .5 + k * .8); this.to(this.swish.v.gain, sl ? (wetS || s === 'grass' || s === 'snow' ? .20 : .06) * (.3 + k) : 0, .04); this.to(this.swish.f.frequency, wetS ? 1100 + k * 600 : 700); this.to(this.water.v.gain, on && (s === 'water' || s === 'river') && sp > 1 ? .4 : 0, .05);
    this.to(this.glide.v.gain, gl && sp > 1 ? (.03 + k * .10) * (1 + Math.min(1.4, Math.abs(P.yr || 0) * 1.1)) : 0, .05); this.to(this.glide.f.frequency, 600 + Math.abs(P && P.yr || 0) * 500); if (this.glide.s.playbackRate) this.to(this.glide.s.playbackRate, .75 + k * .5);
    this.to(this.amb.v.gain, E && E.amb_snd !== 'birds' ? .015 : 0, .5); this.to(this.birds.v.gain, E && E.amb_snd === 'birds' && !E.rain ? (this.forest ? .20 : .11) * (G.paused ? .3 : 1) : 0, .6); this.to(this.rain.v.gain, E && E.rain && !G.paused ? .35 : 0, .4);
    // breathing: quiet when fresh, loud and fast when the lungs are empty
    if (on && G.phase !== 'intro' && P.state === 'run') { const hard = E2 => clamp(E2, 0, 1), tired = this.puff = damp(this.puff || 0, hard(sp / 11 + (P.turbo > 0 ? .3 : 0) + (P.held ? .4 : 0)) * .62, .25, dt); this.breath -= dt; if (this.breath < 0) { this.breath = lerp(.95, .46, clamp(tired * .8 + (P.sprint ? .3 : 0), 0, 1)); const v = .05 + tired * tired * .55 , [g, q] = this.who(voiceId(P.look)); this.play('breath_' + g, v, { rate: q * (1 + tired * .12), pos: null }); } }
    let cr = 0; if (on && T.crowd.length) { const z = P.c[2], L = T.len; cr = Math.max(1 - Math.abs(z - 5) / 70, 1 - Math.abs(z - L + 10) / 110, 0); for (const f of T.feat) if (f.type === 'gap') cr = Math.max(cr, .8 - Math.abs(z - f.z - 14) / 60); } this.to(this.crowd.v.gain, cr * .55, .2);
    // mountain life
    if (E && !G.paused && on) { this.bird -= dt; if (this.bird < 0) { this.bird = 4 + Math.random() * 7; const a = Math.random() * TAU, far = [this.ear[0] + Math.sin(a) * 14, this.ear[1] + 5, this.ear[2] + Math.cos(a) * 14]; if (T.cows && T.cows.length && Math.random() < .6) { let d = 1e9; for (const w of T.cows) d = Math.min(d, Math.hypot(w.x - P.c[0], w.z - P.c[2])); const v = .05 * clamp(1 - d / 130, 0, 1); if (v > .003) for (let i = 0, n = 2 + Math.random() * 4 | 0, f = 520 + Math.random() * 260; i < n; i++) { const q = i * (.19 + Math.random() * .1); this.tone('triangle', f, f * .985, .32, v, q); this.tone('sine', f * 2.76, f * 2.74, .14, v * .5, q); } } if (E.amb_snd === 'birds' && !E.rain) this.play(this.forest && Math.random() < .4 ? 'crow' : 'bird', .7, { pos: far, echo: .3 }); else if (snow && this.skates && s === 'ice') this.play('ice_crack', .55, { pos: far, echo: .5, rate: .7 + Math.random() * .4 }); else if (E.amb_snd === 'night') { this.bird = .55 + Math.random() * .4; for (let i = 0; i < 4; i++) this.tone('sine', 4300, 4350, .03, .008, i * .05); } } }
    this.drums(P, T, on);
    this.music(G);
  }
  // derbouka, clapping and a reed flute where people dance: louder the nearer you run past
  drums(P, T, on) {
    const c = this.ctx; const L = T && [...(T.dance || []), ...(T.band || [])]; if (!on || !L || !L.length) { this.dn = 0; return; } let d = 1e9; for (const q of L) d = Math.min(d, Math.hypot(q.x - P.c[0], q.z - P.c[2])); const v = clamp(1 - d / 48, 0, 1) ** 1.6; if (v < .01) { this.dn = 0; return; } if (!this.dn || this.dn < c.currentTime - .3) { this.dn = c.currentTime + .04; this.di = 0; }
    while (this.dn < c.currentTime + .14) {
      const i = this.di++ % 12, bar = Math.floor(this.di / 12), at = Math.max(0, this.dn - c.currentTime), b = 'D.tt.kD.t.kk'[i]; if (b === 'D') { this.tone('sine', 165, 72, .22, .55 * v, at); this.noise(this.white, .03, 'lowpass', 900, 300, .25 * v, .7, at); } else if (b !== '.') this.noise(this.white, b === 't' ? .07 : .04, 'bandpass', 2600, 1700, (b === 't' ? .42 : .22) * v, 2.2, at); if (i % 6 === 3) this.noise(this.white, .06, 'bandpass', 1500, 1200, .5 * v, 1.2, at);
      if (i % 2 === 0) { const s = [0, 1, 4, 5, 7, 8, 7, 5, 4, 5, 4, 1][(bar * 5 + i / 2) % 12], f = 293.7 * 2 ** (s / 12); this.tone('triangle', f * .985, f, .30, .11 * v, at); this.tone('sine', f * 2, f * 2.01, .24, .03 * v, at); } this.dn += 60 / 126 / 3;
    }
  }
  // a song runs quietly under the race: lower still while somebody speaks, near street musicians and in the pause
  song(G) {
    const c = this.ctx, on = !!G.track && ['intro', 'wait', 'count', 'race', 'finish', 'replay'].includes(G.phase) && G.track !== this.songNo; if (this.noSong) return false;
    if (!this.tape) { if (!on || this.vm <= 0) return on; const a = this.tape = new Audio(); this.songV = c.createGain(); this.songV.gain.value = 0; try { c.createMediaElementSource(a).connect(this.songV); } catch (e) { this.noSong = true; return false; } this.songV.connect(this.mus); a.onended = () => { if (this.songOn) this.turn(); }; }
    if (on && this.vm > 0) { if (this.songT !== G.track) { this.songT = G.track; this.turn(SONG_OF[G.track.def && G.track.def.id || G.opt && G.opt.track]); } this.songOn = true; if (this.tape.paused && this.tape.src && !this.held && !this.tape.ended && !this.asked) { this.asked = 1; this.tape.play().catch(() => {}).then(() => setTimeout(() => { this.asked = 0; }, 500)); } }
    else if (this.songOn) { this.songOn = false; this.songT = null; setTimeout(() => { if (!this.songOn) this.tape.pause(); }, 900); }
    this.to(this.songV.gain, !this.songOn ? 0 : G.paused ? .3 : c.currentTime < (this.hush || 0) ? .28 : this.dn ? .3 : .85, this.songOn ? .25 : .2); return on;
  }
  turn(k) {      // the song of this place first, then the others in any order
    if (!k || k === this.songK) { const L = SONG_L.filter(q => q !== this.songK); k = L[Math.random() * L.length | 0]; } this.songK = k;
    const go = () => { if (this.songK !== k) return; if (this.songU) URL.revokeObjectURL(this.songU); const s = atob(SONGS[k]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); this.songU = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' })); this.tape.src = this.songU; if (this.songOn && !this.held) this.tape.play().catch(() => {}); };
    if (SONGS[k]) return go(); const e = document.createElement('script'); e.src = 'snd/' + k + '.js'; e.onload = go; e.onerror = () => { e.remove(); if (Object.keys(SONGS).length) setTimeout(() => { if (this.songK === k && this.songOn) this.turn(Object.keys(SONGS)[0]); }, 500); else this.noSong = true; }; document.head.appendChild(e);
  }
  music(G) {
    if (this.song(G)) return;
    const c = this.ctx, race = (G.phase === 'race' || G.phase === 'count' || G.phase === 'finish') && !G.paused, bpm = race ? 152 : 96, st = 60 / bpm / 4; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05; if (this.vm <= 0) return;
    const P = G.player, prog = race && G.track ? P.c[2] / G.track.len : 0; this.heat = damp(this.heat, race ? clamp(.35 + P.speed / 22 + (prog > .75 ? .25 : 0) + (P.sprint ? .2 : 0), 0, 1) : 0, 1.2, .05);
    while (this.next < c.currentTime + .14) { this.note(this.step, this.next, st, race, this.heat); this.step++; this.next += st; }
  }
  note(n, t, st, race, h) {
    const c = this.ctx, b = n % 16, bar = Math.floor(n / 16), at = t - c.currentTime, root = [40, 40, 43, 38, 40, 40, 45, 47][bar % 8], F = m => 440 * 2 ** ((m - 69) / 12), M = this.mus;
    const kick = () => this.tone('sine', 150, 42, .16, .85, at, M), nz = (d, f, v, ty = 'highpass') => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; fl.type = ty; fl.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(g); g.connect(M); s.start(t, Math.random(), d + .01); };
    const str = (m, d, v, pal) => { for (const q of pal) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = F(m + q) * (1 + (Math.random() - .5) * .004); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + d * .7, d * .16); o.connect(g); g.connect(this.gt); o.start(t); o.stop(t + d * 1.8); } };
    if (!race) { if (b % 4 === 0) { const ch = [[0, 7, 12, 15], [0, 7, 10, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]][bar % 4]; this.tone('triangle', F(52 + ch[(b / 4 + bar) % 4]), F(52 + ch[(b / 4 + bar) % 4]), 1.3, .11, at, M); if (b === 0) { this.tone('sine', F(40 + ch[0]), F(40 + ch[0]), 2.3, .20, at, M); } } if (b === 10 && bar % 2) this.tone('triangle', F(71), F(71), .9, .05, at, M); return; }
    const four = bar % 8 >= 4; if (b === 0 || b === 10 || (h > .6 && b === 7) || (four && b === 6)) kick(); if (b === 4 || b === 12) { nz(.16, 1500, .42); this.tone('triangle', 230, 130, .10, .30, at, M); } if (h > .72 && (b === 15 || (bar % 4 === 3 && b >= 13))) nz(.08, 1700, .22); if (b % 2 === 0) nz(b % 4 === 2 ? .07 : .03, 8000, .09 + h * .06); if (n % 128 === 0) nz(1.3, 5200, .22);
    const bass = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1][b]; if (bass) this.tone('sawtooth', F(root - 12), F(root - 12), st * 1.1, .17, at, M);
    if (h > .42) { const riff = four ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0] : [1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1]; if (riff[b]) str(root + (b === 13 ? 3 : b === 14 ? 1 : 0), st * (four ? 2.2 : .8), .13, [0, 7, 12]); }
    if (h > .78 && b % 2 === 0) { const sc = [0, 3, 5, 7, 10, 12, 15]; const m = root + 24 + sc[(bar * 3 + b / 2 * 2 + (b > 8 ? 1 : 0)) % 7]; this.tone('square', F(m), F(m), st * 1.7, .030, at, M); }
  }
}
