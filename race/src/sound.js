// Race sounds: recorded clips played at the moment, place and strength of what really happens in the race.
const STEP = { sand: 'snow', gravel: 'gravel', pebbles: 'gravel', trail: 'gravel', forest: 'grass', mud: 'grass', wood: 'wood' }, LOUD = { gravel: .5, snow: .5, grass: .5, wood: .5, concrete: .62 };
const HOOF = { donkey: [.62, 1.2], bull: [.95, .8], cow: [.9, .85], camel: [1.0, .8], chicken: [.8, .95] };   // metres between two beats, pitch
const AIR = { mountain_forest: [['amb_forest', .34]], desert_dunes: [['amb_wind', .30]], canyon_valleys: [['amb_wind', .20, .8], ['amb_forest', .09]], algiers_city: [['amb_city', .24], ['amb_sea', .10]], port_industrial: [['amb_sea', .24], ['amb_wind', .10]], subway_tunnels: [['amb_drip', .5], ['amb_wind', .09, .55]] };

export class RaceSound {
  constructor(base = 'public/assets/') { this.base = base; this.on = true; this.buf = {}; this.count = {}; this.live = 0; this.loops = []; }
  // must be called from a tap or key press
  wake() {
    try { this.c ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } const c = this.c; c.resume?.(); if (this.out) return;
    this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; this.out.connect(k).connect(c.destination);
    if (c.createConvolver) { const n = c.sampleRate * 1.6 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let h = 0; h < 2; h++) { const d = b.getChannelData(h); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } this.room = c.createConvolver(); this.room.buffer = b; this.wet = c.createGain(); this.wet.gain.value = 0; this.room.connect(this.wet).connect(this.out); }
    this.ready = this._load().catch(e => { console.warn('no sound: ' + e.message); });
  }
  async _load() {
    const [T, b] = await Promise.all([fetch(this.base + 'sounds.json').then(r => r.json()), fetch(this.base + 'sounds.bin').then(r => r.arrayBuffer())]);
    await Promise.all(Object.entries(T).map(async ([k, [a, n]]) => { try { this.buf[k] = await this.c.decodeAudioData(b.slice(a, a + n)); } catch { this.bad = (this.bad || 0) + 1; } }));
    if (this.map) this.scene(this.map);
  }
  toggle() { this.on = !this.on; if (this.out) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.c.currentTime, .05); return this.on; }
  pick(n) { let k = 0; while (this.buf[n + k]) k++; if (!k) return n; const l = this.lastPick ||= {}; let i = Math.random() * k | 0; if (i === l[n] && k > 1) i = (i + 1) % k; l[n] = i; return n + i; }
  // p: where it happens (none = at the ear), g: loudness, r: pitch, at: seconds from now
  play(n, { p = null, g = .5, r = 1, at = 0, far = 26 } = {}) {
    const c = this.c; if (!c || c.state !== 'running' || this.live > 26) return false; n = this.pick(n); const b = this.buf[n]; if (!b) return false; let pan = 0;
    if (p && this.ear) { const e = this.ear, dx = p[0] - e.x, dy = p[1] - e.y, dz = p[2] - e.z, d = Math.hypot(dx, dy, dz); if (d > far * 1.6) return false; g *= 1 / (1 + (Math.max(0, d - 4) / (far * .28)) ** 2); pan = Math.max(-.8, Math.min(.8, (dx * e.rx + dz * e.rz) / Math.max(3, d))); } if (g < .012) return false;
    const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r * (.96 + Math.random() * .08); a.gain.value = g; s.connect(a); let o = a; if (c.createStereoPanner && pan) { o = c.createStereoPanner(); o.pan.value = pan; a.connect(o); } o.connect(this.out); if (this.room && this.wet.gain.value > .01) o.connect(this.room);
    this.live++; this.count[n] = (this.count[n] || 0) + 1; s.onended = () => { this.live--; o.disconnect(); a.disconnect(); }; s.start(c.currentTime + at); return true;
  }
  // a long recording that overlaps itself, so the join is not heard
  loop(n, g, r = 1, cut = 0) { const c = this.c, b = this.buf[n]; if (!b) return null; const v = c.createGain(); v.gain.value = g; let o = v; if (cut) { o = c.createBiquadFilter(); o.type = 'lowpass'; o.frequency.value = cut; v.connect(o); } o.connect(this.out); const L = { v, o, src: new Set(), next: c.currentTime + .05, step: () => { const len = b.duration / r, f = Math.min(1.2, len / 3); while (L.next < c.currentTime + 1.5) { const s = c.createBufferSource(), a = c.createGain(), t = Math.max(L.next, c.currentTime); s.buffer = b; s.playbackRate.value = r; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(1, t + f); a.gain.setValueAtTime(1, t + len - f); a.gain.linearRampToValueAtTime(0, t + len); s.connect(a).connect(v); s.start(t); L.src.add(s); s.onended = () => { L.src.delete(s); a.disconnect(); }; L.next = t + len - f; } }, end: () => { v.gain.setTargetAtTime(0, c.currentTime, .15); for (const s of L.src) s.stop(c.currentTime + .8); setTimeout(() => o.disconnect(), 1200); } }; return L; }
  scene(id) { this.map = id; if (!this.out || !this.buf.amb_wind) return; this.quiet(); this.map = id; this.loops = (AIR[id] || []).map(([n, g, r]) => this.loop(n, g, r)).filter(Boolean); if (/mountain|subway/.test(id)) { this.motor = this.loop('engine', 0, id === 'subway_tunnels' ? .55 : .7, id === 'subway_tunnels' ? 520 : 900); if (this.motor) this.loops.push(this.motor); } if (this.wet) this.wet.gain.value = id === 'subway_tunnels' ? .42 : id === 'canyon_valleys' ? .10 : 0; }
  quiet() { for (const l of this.loops) l.end(); this.loops = []; this.motor = null; this.map = null; }

  // every frame while a race runs
  update(race, view, cam, dt) {
    if (!this.c || this.c.state !== 'running') return; const e = cam.matrixWorld.elements; this.ear = { x: e[12], y: e[13], z: e[14], rx: e[0], rz: e[2] }; if (race !== this.race) { this.race = race; this.seen = race.log.at(-1) || null; this.told = 9; this.step = race.racers.map(() => ({ up: [0, 0], n: 0, d: 0 })); this.wild = race.mounts.map(() => ({ d: 0 })); }
    for (const l of this.loops) l.step(); const me = race.racers[0], at = n => { const r = race.racers.find(q => q.name === n); return r ? r.body.p : null; };
    const w = Math.ceil(-race.t); if (race.t < 0 && w !== this.told && w <= 3) { this.told = w; this.play('ding', { g: .3, r: .8 }); }
    const L = race.log; let i = this.seen ? L.lastIndexOf(this.seen) + 1 : 0; for (; i < L.length; i++) this.event(L[i], at(L[i].who), me, race, at); this.seen = L.at(-1) || null;
    race.racers.forEach((r, j) => this.person(r, j, view, me, dt)); race.mounts.forEach((m, j) => this.animal(m, this.wild[j] ||= { d: 0 }, dt));
    if (this.motor) { let g = 0; for (const m of race.machines) if (m.g.visible) { const p = m.g.position, d = Math.hypot(p.x - this.ear.x, p.y - this.ear.y, p.z - this.ear.z); g = Math.max(g, 1 / (1 + (Math.max(0, d - 5) / 14) ** 2)); } this.motor.v.gain.setTargetAtTime(g * (race.map.info.id === 'subway_tunnels' ? 1.5 : .8), this.c.currentTime, .12); }
    if (/port|algiers/.test(this.map || '') && (this.gull = (this.gull ?? 4) - dt) < 0) { this.gull = 6 + Math.random() * 11; this.play('gull', { g: .12 + Math.random() * .1 }); }
  }
  person(r, j, view, me, dt) {
    const S = this.step[j], b = r.body, rig = view.people[j].rig, mine = r === me ? 1 : .6, p = b.p, act = r.act;
    if (act && act !== S.act) { S.act = act; if (act.id === 'axe') this.play('swoosh', { p, g: .5 * mine, at: .2, r: .85 }); else if (act.id === 'lasso' || act.id === 'slipper') this.play('throw', { p, g: .4 * mine, at: .28, r: act.id === 'lasso' ? .95 : 1.25 }); }
    if (b !== r.foot) { S.air = 0; return; } if (b.swim) { S.d += b.speed * dt; if (S.d > 1.7) { S.d = 0; this.play('splash', { p, g: .13 * mine, r: 1.1 }); } return; }
    if (!b.ground) S.air = Math.max(S.air || 0, b.air); else if (S.air > .22) { this.foot(b, p, .9 * mine, .85); this.play('soft', { p, g: Math.min(.5, S.air * .6) * mine }); S.air = 0; S.up = [0, 0]; } else S.air = 0;
    if (b.slide > 0 && !S.slide) this.play('cloth', { p, g: .5 * mine, r: .8 }); S.slide = b.slide > 0; if (!b.ground || b.slide > 0 || !b.is('run') || b.speed < .5 || !rig.root.visible) return;
    // the step is heard when the toes of the drawn person come down
    const y = rig.root.matrixWorld.elements[13]; [rig.bones.lefttoebase, rig.bones.righttoebase].forEach((o, f) => { const h = o.matrixWorld.elements[13] - y; if (h > .13) S.up[f] = 1; else if (h < .075 && S.up[f]) { S.up[f] = 0; S.n++; this.foot(b, p, (.42 + Math.min(1, b.speed / 9) * .5) * mine, 1); } });
  }
  foot(b, p, g, r) { const s = (b.feet.find(q => q?.surface)?.surface || '').split(' ').at(-1), n = STEP[s] || 'concrete'; this.play(n, { p, g: g * LOUD[n], r, far: 16 }); }
  animal(m, S, dt) { const H = HOOF[m.type]; if (m.splash && m.splash !== S.splash) { S.splash = m.splash; this.play('splash', { p: m.p, g: Math.min(.7, .2 + m.splash.v * .08), r: .85 }); } if (!H) { S.d += m.speed * dt; if (S.d > 5) { S.d = 0; this.play('splash', { p: m.p, g: .12 }); } return; } if (!m.ground || m.speed < .5) return; S.d += m.speed * dt; const l = H[0] * (.55 + Math.min(1, m.speed / 9) * .6); if (S.d > l) { S.d %= l; this.foot(m, m.p, m.owner ? .8 : .4, H[1]); if (H[1] < .9) this.play('soft', { p: m.p, g: .10, r: .8 }); } }

  event(l, p, me, race, at) {
    const mine = l.who === me.name, o = l.on ? at(l.on) || p : p, k = l.kind, P = (n, x) => this.play(n, { p, ...x });
    if (k === 'start') this.play('ding', { g: .4, r: 1.6 }); else if (k === 'axe hits') { this.play('blow', { p: o, g: .8 }); this.play('chop', { p: o, g: .5 }); }
    else if (k === 'rope is cut with the axe') { P('chop', { g: .8 }); P('whip', { g: .35, r: 1.2 }); } else if (/^rope .*snap/.test(k)) P('whip', { g: .6 }); else if (k === 'lasso catches') { this.play('leather', { p: o, g: .8 }); this.play('creak', { p: o, g: .3, r: 1.3, at: .15 }); } else if (k === 'slipper hits') this.play('slap', { p: o, g: .8 });
    else if (k === 'splashes' || k === 'spills the water') this.play('splash', { p: o, g: .7 }); else if (k === 'drinks') P('eat', { g: .5, r: 1.3 }); else if (k === 'grows') { P('swoosh2', { g: .6, r: .5 }); P('cloth', { g: .6, r: .6 }); } else if (k === 'flattens') { this.play('squish', { p: o, g: .9, r: .7 }); this.play('soft', { p: o, g: .8 }); } else if (k === 'drums') { [0, .22, .33, .55, .77, .88, 1.1, 1.32, 1.43, 1.65, 1.87, 1.98].forEach((a, i) => this.play(i % 3 ? 'tap' : 'soft', { p, g: i % 3 ? .7 : 1, r: i % 3 ? .8 : 1.5, at: a })); } else if (k === 'swaps') { P('swoosh2', { g: .7 }); this.play('ding', { p: o, g: .4, r: 1.9 }); } else if (k === 'rides') { P('cloth', { g: .6 }); this.play('gasp', { p: o, g: .5 }); } else if (k === 'leaps off') P('swoosh', { g: .5 }); else if (k === 'event') { this.play('bell', { g: .5 }); if (l.what === 'disco') [0, .2, .4, .6, .8, 1, 1.2, 1.4].forEach((a, i) => this.play(i % 2 ? 'tap' : 'soft', { g: i % 2 ? .6 : .9, r: 1.3, at: a })); } else if (k === 'slipper lands') this.play('slap', { p: l.p, g: .6 }); else if (k === 'steals') P('swoosh2', { g: .7, r: 1.4 }); else if (k === 'shrinks') P('squish', { g: .6, r: 1.8 }); else if (k === 'traps') this.play('splash', { p: o, g: .5, r: 1.6 }); else if (k === 'rockets') { P('swoosh', { g: .9, r: .5 }); P('swoosh2', { g: .7, r: .5, at: .2 }); } else if (k === 'bumps') this.play('blow', { p: o, g: .7 }); else if (k === 'blocks') P('ding', { g: .5, r: 1.3 }); else if (k === 'is protected') P('ding', { g: .4, r: 1.7 }); else if (k === 'zooms') P('swoosh', { g: .5, r: 1.2 }); else if (k === 'bounces') { P('flap', { g: .5, r: .6 }); P('swoosh2', { g: .6, r: 1.3 }); } else if (k === 'floats') P('swoosh2', { g: .6, r: .7 }); else if (k === 'hat') this.play('slap', { p: o, g: .7, r: .7 }); else if (k === 'kick lands') this.play('blow', { p: o, g: .8, r: .85 }); else if (k === 'kick misses') P('swoosh', { g: .3 }); else if (k === 'eats a pepper') P('eat', { g: .8 }); else if (k === 'picks up') { P('tap', { g: .6 }); P('leather', { g: .4, at: .08 }); } else if (/^drops/.test(k)) P('squish', { g: .5 });
    else if (k === 'broken') { const q = at(l.by) || me.body.p; for (let i = 0; i < 4; i++) this.play('plank', { p: q, g: .7 - i * .12, at: i * .055, r: 1 - i * .05 }); this.play('log', { p: q, g: .6 }); }
    else if (k === 'hit') { const g = Math.min(.8, .12 + l.close * .085), n = at(l.by) || at(l.who) !== p ? 'punch' : /barrel|car|box|train|tank|truck|metal/i.test(l.by) ? 'metal' : /crate|tree|board|barrier|wood|fir|palm/i.test(l.by) ? 'log' : /ground/.test(l.by) ? 'soft' : 'punch'; if (l.close > 1.5) P(n, { g }); }
    else if (k === 'knocked down') { P('soft', { g: .7, at: .42 }); P('cloth', { g: .4, at: .3 }); if (mine) P('gasp', { g: .4 }); } else if (k === 'thrown off') P('soft', { g: .7, at: .4 });
    else if (k === 'mounts') { P('cloth', { g: .5 }); if (l.what === 'chicken') P('chicken', { g: .5 }); else if (/bull|cow/.test(l.what)) P('cow', { g: .4, r: l.what === 'bull' ? .8 : 1 }); } else if (/charges$/.test(k)) P('cow', { g: .6, r: k[0] === 'b' ? .75 : .95 });
    else if (/^tree/.test(k)) { const y = race.map.path(l.at), q = [y, me.body.p[1], -l.at]; if (k === 'tree creaks') this.play('creak', { p: q, g: 1.6, r: .7, far: 45 }); else if (k === 'tree falls') this.play('creak', { p: q, g: 1.8, r: .55, far: 45 }); else { this.play('log', { p: q, g: 1.8, r: .5, far: 45 }); this.play('soft', { p: q, g: 1.5, r: .6, far: 45 }); this.play('leaves', { p: q, g: 1, far: 45 }); } }
    else if (!mine) return; else if (k === 'checkpoint') this.play('ding', { g: .4 }); else if (k === 'missed checkpoint') this.play('error', { g: .3 }); else if (k === 'back to checkpoint') this.play('back', { g: .3 }); else if (k === 'finish') { this.play('win', { g: .5 }); this.play('applause', { g: .5, at: .2 }); }
  }
  warn() { this.play('bicycle_bell', { g: .45 }); }
}
