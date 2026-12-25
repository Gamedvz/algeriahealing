'use strict';
// MAP SYSTEM
// A map is an ordered list of authored sections. Each section kind has its own shape, surface, walls and rules.
//   g grade, w half width, c bend [type, sharpness, wavelength], hl/hr wall height at the trail edge (negative = drop),
//   u half-pipe, ro roughness, du dune height, sf surface, st stairs, tun tunnel, bo boulders per 100 m, td trees, tc tree clearance, wi wind,
//   f features: [type, options, count]
const KIND = {
  flow: { g: .22, w: 6.4, c: ['sine', .62, 290] },
  hair: { g: .29, w: 4.8, c: ['hair', .84, 27, 34], ro: .6 },
  jump: { g: .25, w: 6.6, c: ['sine', .16, 330], f: [['table', {}, 3]] },
  forest: { g: .20, w: 2.9, c: ['sine', .50, 118], ro: 1.6, td: 2.6, tc: .95, f: [['roll', { h: .55 }, 1]] },
  canyon: { g: .20, w: 3.9, c: ['sine', .62, 175], hl: 17, hr: 17, u: .55, nobr: 1 },
  ridge: { g: .20, w: 3.6, c: ['sine', .34, 210], hl: -26, hr: -26, nobr: 1, exp: 1 },
  cliff: { g: .20, w: 4.6, c: ['sine', .50, 200], hl: 20, hr: -30, nobr: 1, exp: 1 },
  rock: { g: .26, w: 5.2, c: ['sine', .40, 160], ro: 4.2, bo: 3.2, sf: 'stone' },
  slab: { g: .33, w: 7, c: ['sine', .30, 200], ro: .3, sf: 'stone' },
  chute: { g: .27, w: 7, c: ['sine', .30, 190], ro: .3, sf: 'wet', bo: 0 },
  steep: { g: .40, w: 6.2, c: ['sine', .26, 210], ro: .8 },
  drops: { g: .22, w: 5.4, c: ['sine', .30, 220], f: [['drop', { h: 2.4 }, 4]] },
  dunes: { g: .15, w: 13, c: ['sine', .42, 330], du: 2.3, sf: 'sand' },
  ice: { g: .13, w: 11, c: ['sine', .42, 420], sf: 'ice', ro: .2 },
  pipe: { g: .23, w: 6.2, c: ['sine', .56, 220], u: 1.25, hl: 5, hr: 5, nobr: 1 },
  stairs: { g: .26, w: 4.4, c: ['sine', .05, 300], st: 1, hl: 3, hr: 3, sf: 'stone', nobr: 1 },
  tunnel: { g: .16, w: 4.7, c: ['sine', .46, 190], hl: 11, hr: 11, tun: 1, nobr: 1, td: 0 },
  climb: { g: -.08, w: 5, c: ['sine', .34, 170], ro: 1 },
  mud: { g: .17, w: 5.2, c: ['sine', .50, 170], sf: 'mud', ro: 1.3 },
  river: { g: .16, w: 5.6, c: ['sine', .46, 180], sf: 'river', ro: 1.8, bo: 1.4, hl: 3, hr: 3, nobr: 1 },
  lava: { g: .22, w: 6, c: ['sine', .28, 260], f: [['gap', { lava: 1 }, 3]], nobr: 1 },
};
// mu grip for the shoes, sl friction of a sliding body, acc share of the leg drive that reaches the ground,
// slip balance lost per second by sprinting on it
const SURF = {
  dirt: { mu: .96, sl: .36, acc: 1 }, grass: { mu: .90, sl: .29, acc: .96 }, wet: { mu: .55, sl: .11, acc: .90, slip: 5 }, stone: { mu: 1.02, sl: .42, acc: 1 }, mud: { mu: .56, sl: .14, acc: .88, slip: 6 },
  sand: { mu: .74, sl: .30, acc: .78 }, snow: { mu: .70, sl: .16, acc: .86, slip: 2 }, ice: { mu: .22, sl: .035, acc: .80, slip: 14 }, water: { mu: .68, sl: .34, acc: .74 }, river: { mu: .62, sl: .26, acc: .76, slip: 3 }, metal: { mu: .85, sl: .13, acc: 1 },
};

// blades on ice: they hold sideways, hardly brake by themselves, and drift in a bend
const SKATE = { mu: .66, sl: .045, acc: 1.08, slip: 1 }, floorOf = (T, s) => s === 'ice' && T.def.skate ? SKATE : SURF[s];

const TRACKS = [
  // run: 1 marks a course rebuilt for running. Only those can be picked
  { id: 'edelgrat', run: 1, name: 'Edelgrat', place: 'Alpine pasture, wet grass and village stairs', env: 'alpine', seed: 11, stars: 1, lvl: 1, dress: { homes: [['church', 'Church ridge', 1, 13, 34, 6.2], ['barn', 'Cattle wash', 1, 13, 32, 6.6], ['chalet', 'Village stairs', 5, 9, 28, 4.6], ['chalet', 'Brook meadow', 1, 14, 34, 4.6]], hay: [['Haymaker line', 34], ['Dairy bends', 8]], cows: [['High pasture', 7], ['Cattle wash', 7], ['Dairy bends', 6]], fence: [['High pasture', .2, 1], ['Cattle wash', .05, .95]], flowers: 13 }, br: ['skinny', 'jump'], brn: 2, cond: ['clear', 'rain', 'fog'], s: [
    ['flow', 165, { w: 6, c: ['sine', .50, 200], f: [['log', {}, 1], ['ditch', {}, 1]] }, 'High pasture'], ['chute', 85, { g: .28 }, 'Wet meadow'], ['flow', 165, { w: 5.6, c: ['sine', .62, 150], f: [['log', {}, 1], ['roll', {}, 1], ['table', {}, 1]] }, 'Haymaker line'], ['flow', 110, { w: 6, c: ['sine', .45, 160], f: [['stream', {}, 1], ['log', {}, 1]] }, 'Brook meadow'],
    ['mud', 75, { g: .25, w: 6.2, ro: .6, c: ['sine', .34, 150] }, 'Cattle wash'], ['ridge', 120, { w: 4.4, hl: -11, hr: -11 }, 'Church ridge'], ['drops', 115, { w: 5.6, f: [['drop', { h: 1.5 }, 2], ['log', {}, 1]] }, 'Cow steps'], ['chute', 115, { g: .31, w: 7.5 }, 'Long grass slide'],
    ['hair', 162, { c: ['hair', .74, 24, 30], w: 5.8, g: .24, f: [['log', {}, 1]] }, 'Dairy bends'], ['stairs', 62, { g: .25, w: 5.4 }, 'Village stairs'], ['chute', 95, { g: .29, w: 8.5 }, 'Festival slide'], ['flow', 60, { w: 8.5, g: .16, c: ['sine', .1, 300], f: [['table', { h: .8, L: 2.5 }, 1]] }, 'Village green']] },
  { id: 'blackneedle', run: 1, name: 'Blackneedle', place: 'Old forest: roots, fallen trunks and a bog', env: 'pine', seed: 23, stars: 2, lvl: 1, dress: { giants: [['The gatekeepers', 6, 1.2, 4], ['Fallen timber', 4, 2, 7], ['Root ladder', 4, 1.5, 5], ['Needle eye', 3, 3, 7]], old: .42, open: 'Loggers run-out', logs: [['The gatekeepers', 8], ['Needle zigzags', 7], ['Fallen timber', 34], ['The bog', 10], ['Needle eye', 8], ['Lower zigzags', 8]], stumps: [['Loggers run-out', 46], ['Lower zigzags', 8]], piles: [['Loggers run-out', 6]], homes: [['barn', 'Loggers run-out', 1, 12, 28, 6.6], ['hut', 'Needle zigzags', 1, 10, 26, 3.4]], arch: 'Needle eye', roots: [['Root ladder', 46], ['The gatekeepers', 12], ['Fallen timber', 14]], shafts: 5.5, mist: 'The bog', floor: [12, 14], flowers: 5 }, br: ['tight', 'skinny'], brn: 2, cond: ['clear', 'fog', 'rain'], s: [
    ['forest', 150, { w: 4.4, g: .17, f: [['root', {}, 2], ['log', {}, 1]] }, 'The gatekeepers'], ['climb', 92, { w: 4.4, g: -.09, td: 2, ro: 1.7, f: [['root', {}, 4]] }, 'Root ladder'], ['hair', 162, { c: ['hair', .74, 24, 30], w: 5, g: .24, f: [['limb', {}, 1], ['root', {}, 1]] }, 'Needle zigzags'], ['forest', 160, { w: 4, g: .20, f: [['log', {}, 2], ['limb', {}, 2]] }, 'Fallen timber'],
    ['mud', 105, { g: .10, w: 5.4, ro: .7, f: [['stream', {}, 1]] }, 'The bog'], ['climb', 84, { w: 4.6, g: -.10, td: 2, f: [['root', {}, 2], ['log', {}, 1]] }, 'Fern hill'], ['forest', 150, { w: 3.4, g: .24, c: ['sine', .54, 112], f: [['root', {}, 2], ['limb', {}, 1], ['roll', { h: .4 }, 1]] }, 'Needle eye'],
    ['hair', 135, { c: ['hair', .70, 24, 28], w: 5, g: .22, f: [['root', {}, 1], ['log', {}, 1]] }, 'Lower zigzags'], ['jump', 150, { w: 5.2, g: .20, f: [['table', { h: .8, L: 2.5 }, 1], ['drop', { h: 1.3 }, 1], ['log', {}, 1]] }, 'Loggers run-out']] },
  { id: 'tassili', name: 'Tassili Run', place: 'Dunes, a slot canyon and big air', env: 'desert', seed: 37, stars: 3, lvl: 3, br: ['jump'], cond: ['clear', 'sandstorm'], s: [
    ['dunes', 540, {}, 'Sea of dunes'], ['canyon', 470, { w: 3.5, hl: 21, hr: 21 }, 'The slot'], ['slab', 270, { f: [['drop', { h: 2 }, 1]] }, 'Painted slabs'], ['jump', 420, { g: .28, f: [['mega', {}, 1], ['gap', { G: 12 }, 1], ['mega', {}, 1]] }, 'Mesa leap'],
    ['dunes', 430, { du: 3, w: 15, g: .18 }, 'Great dune'], ['canyon', 330, { w: 6, hl: 13, hr: 13, u: 1, c: ['sine', .7, 210], f: [['table', { h: 1.8 }, 1]] }, 'Echo gorge'], ['steep', 300, { sf: 'sand', f: [['roll', { h: 1.2, lam: 13 }, 1]] }, 'Last slope'], ['flow', 200, { w: 8 }, 'Oasis road']] },
  // the ice mountain is run on skates: skate: 1
  { id: 'whitefang', run: 1, skate: 1, name: 'Whitefang', place: 'Ice mountain, on skates', env: 'snow', seed: 41, stars: 3, lvl: 1, br: [], brn: 0, cond: ['clear', 'blizzard'], s: [
    ['ice', 150, { w: 8, g: .10, c: ['sine', .42, 220], bo: .3 }, 'Frozen gate'], ['climb', 78, { g: -.06, w: 7, sf: 'ice', bo: .4 }, 'First ramp'], ['pipe', 150, { g: .19, u: 1.0, w: 6.4, sf: 'ice', bo: 0 }, 'The gutter'], ['hair', 180, { c: ['hair', .70, 27, 33], w: 6.8, g: .13, sf: 'ice', bo: .4 }, 'Ice bends'],
    ['ice', 125, { w: 12, g: .05, c: ['sine', .30, 260], bo: 1.4, f: [['crev', { G: 3.4, lip: .5 }, 1]] }, 'Frozen lake'], ['climb', 72, { g: -.09, w: 6, sf: 'snow', bo: 0 }, 'Snow steps'], ['ridge', 130, { w: 5.4, hl: -13, hr: -13, g: .13, sf: 'ice', bo: 0 }, 'Blue ridge'], ['steep', 150, { g: .24, w: 8.5, c: ['sine', .34, 200], sf: 'ice', bo: .8, f: [['roll', { h: .45, lam: 9 }, 1]] }, 'Headwall'],
    ['drops', 115, { w: 7, sf: 'ice', g: .16, f: [['drop', { h: 1.1 }, 2]] }, 'Frozen falls'], ['tunnel', 105, { w: 5.6, g: .09, sf: 'ice' }, 'Ice cave'], ['climb', 62, { g: -.05, w: 8, sf: 'ice', bo: .5 }, 'Last ramp'], ['ice', 170, { w: 9, g: .13, bo: .5 }, 'Lodge straight']] },
  { id: 'ironspine', name: 'Ironspine', place: 'Knife ridges, stone stairs, long drops', env: 'rocky', seed: 58, stars: 4, lvl: 7, br: ['skinny'], cond: ['clear', 'wind', 'rain'], s: [
    ['ridge', 430, { f: [['drop', { h: 1.4 }, 2]] }, 'The spine'], ['rock', 330, {}, 'Boulder kitchen'], ['stairs', 130, {}, 'Pilgrim stairs'], ['cliff', 380, { hl: 24, hr: -34, w: 4 }, 'Goat ledge'], ['drops', 400, { f: [['drop', { h: 2.6 }, 3], ['down', {}, 1]] }, 'Iron ladder'],
    ['ridge', 320, { w: 2.9, hl: -34, hr: -34 }, 'Razorback'], ['stairs', 170, { g: .30 }, 'Long stairs'], ['rock', 310, { ro: 5, bo: 4.2, w: 6 }, 'Rubble field'], ['jump', 400, { g: .29, f: [['mega', {}, 1], ['gap', { G: 12.5 }, 1], ['down', {}, 1]] }, 'Leap of faith']] },
  { id: 'moonfall', name: 'Moonfall', place: 'Into the old mine, out through the quarry', env: 'night', seed: 71, stars: 4, lvl: 9, br: ['tight', 'drop'], brn: 2, cond: ['clear', 'fog', 'rain'], s: [
    ['forest', 360, { w: 3.8, td: 1.8, f: [['log', {}, 1], ['table', { h: 1.2, L: 4 }, 1]] }, 'Lamp-lit wood'], ['tunnel', 440, { f: [['roll', { h: .6 }, 1], ['drop', { h: 1.2 }, 1]] }, 'Number nine shaft'], ['hair', 366, { w: 6, sf: 'stone', c: ['hair', .80, 30, 31], hl: 5, hr: -7, td: .1, f: [['drop', { h: 1.8 }, 2]] }, 'Quarry terraces'], ['stairs', 120, {}, 'Foreman steps'],
    ['tunnel', 300, { w: 3.6, c: ['sine', .56, 150] }, 'Narrow gauge'], ['pipe', 340, { sf: 'stone', u: 1.5, td: .3 }, 'Spillway'], ['rock', 270, { bo: 2.4 }, 'Slag heap'], ['jump', 360, { f: [['table', {}, 2], ['mega', {}, 1]] }, 'Night shift jumps']] },
  { id: 'stormhead', name: 'Stormhead', place: 'Sea cliffs, gusts and deep mud', env: 'storm', seed: 83, stars: 4, lvl: 12, br: ['jump', 'tight'], brn: 2, cond: ['storm', 'calm'], sea: 1, s: [
    ['cliff', 460, { wi: 1, hl: 10 }, 'Lighthouse path'], ['mud', 330, { f: [['stream', {}, 1], ['roll', { h: .6 }, 1]] }, 'Sheep mire'], ['cliff', 390, { wi: 1.2, w: 3.9, f: [['kick', { h: 1.2 }, 1]] }, 'Gannet ledge'], ['flow', 320, { w: 5.6, wi: .5, f: [['stream', {}, 1], ['table', { h: 1.8 }, 1]] }, 'Heather mile'], ['hair', 366, { w: 5, hr: -5 }, 'Smugglers bends'],
    ['cliff', 330, { wi: 1.3, g: .24, f: [['gap', { G: 10.5 }, 1]] }, 'The broken path'], ['mud', 250, { g: .21, w: 6, f: [['table', { h: 1.5 }, 1]] }, 'Slipway'], ['jump', 330, {}, 'Harbour jumps']] },
  { id: 'cinder', name: 'Cinder', place: 'Lava rivers and a burning tunnel', env: 'volcano', seed: 97, stars: 5, lvl: 15, br: ['jump'], cond: ['clear', 'ashfall'], s: [
    ['steep', 380, { sf: 'sand', w: 8, g: .37, c: ['sine', .40, 240] }, 'Ash slope'], ['lava', 440, {}, 'Three rivers'], ['tunnel', 370, { w: 5.2, f: [['roll', { h: .7 }, 1]], hot: 1 }, 'Lava tube'], ['ridge', 300, { w: 4, hl: -20, hr: -20 }, 'Crater rim'],
    ['steep', 320, { g: .42, f: [['down', {}, 1]] }, 'The chute'], ['lava', 400, { f: [['gap', { lava: 1, G: 10 }, 2], ['gap', { lava: 1, G: 11.5 }, 1]] }, 'Fire steps'], ['rock', 280, { ro: 4.6 }, 'Clinker field'], ['canyon', 260, { w: 5, hl: 14, hr: 14, u: 1.1 }, 'Vent gorge'], ['jump', 400, { g: .3, f: [['mega', {}, 2], ['table', { h: 2.6, L: 10 }, 1]] }, 'Eruption jumps']] },
  { id: 'canopy', name: 'Green Canopy', place: 'Riverbed, temple steps and vine bridges', env: 'jungle', seed: 113, stars: 3, lvl: 4, br: ['skinny', 'tight', 'jump'], cond: ['clear', 'rain', 'fog'], s: [
    ['forest', 340, { w: 3.6, td: 2.2, f: [['log', {}, 2], ['table', { h: 1.3, L: 4 }, 1]] }, 'Howler walk'], ['river', 330, { f: [['drop', { h: 1.3 }, 2]] }, 'The riverbed'], ['hair', 305, { w: 4.8, sf: 'mud', td: 1.8 }, 'Red clay bends'], ['stairs', 110, { g: .30 }, 'Temple steps'], ['drops', 330, { w: 5, td: 1.6, f: [['drop', { h: 1.8 }, 2], ['down', { h: 5 }, 1]] }, 'Waterfall ledges'],
    ['mud', 260, { g: .20, f: [['stream', {}, 1], ['roll', { h: .7 }, 1]] }, 'Leech flats'], ['forest', 300, { w: 3, td: 2.4, f: [['log', {}, 2], ['kick', { h: 1.3, kw: 1.5 }, 1]] }, 'Vine corridor'], ['canyon', 240, { w: 4.4, hl: 14, hr: 14, u: .8, sf: 'river' }, 'Echo gorge'], ['jump', 350, { w: 5.8, f: [['mega', {}, 1], ['table', { h: 2 }, 2]] }, 'Canopy leaps']] },
];

TRACKS.splice(3, 0, ...CITY_TRACKS);

// ---------- weather ----------
const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const CONDS = {
  clear: { name: 'Clear' }, storm: { name: 'Storm' },
  rain: { name: 'Rain', pay: 1.15, f: E => ({ rain: 1, weather: 1, mu: E.mu * .88, crr: E.crr * 1.15, fogD: E.fogD * 1.5 + .0007, sunCol: E.sunCol.map(v => v * (E.night ? .6 : .34)), clouds: 1, hor: mixc(E.hor, E.night ? E.fog : [.42, .47, .52], .75), sky: mixc(E.sky, E.night ? E.sky : [.16, .20, .25], .75), fog: mixc(E.fog, E.night ? E.fog : [.36, .42, .47], .7), amb: E.amb.map(v => v * .95) }) },
  fog: { name: 'Fog', pay: 1.15, f: E => ({ fogD: E.fogD * 2.4 + (E.night ? .006 : .0095), sunCol: E.sunCol.map(v => v * (E.night ? .5 : .42)), clouds: 1, hor: mixc(E.hor, E.fog, .85), sky: mixc(E.sky, E.fog, .7) }) },
  wind: { name: 'High wind', pay: 1.2, f: E => ({ gale: .8 }) },
  sandstorm: { name: 'Sandstorm', pay: 1.25, f: E => ({ fogD: .0125, gale: .6, fog: [.70, .49, .30], hor: [.72, .50, .31], sky: [.52, .36, .24], sunCol: [2.0, 1.45, .9], clouds: .9, grit: 1 }) },
  blizzard: { name: 'Blizzard', pay: 1.25, f: E => ({ fogD: .0115, gale: .6, sunCol: [1.2, 1.2, 1.25], clouds: 1, hor: [.70, .76, .83], sky: [.52, .60, .70] }) },
  calm: { name: 'After the storm', pay: .9, f: E => ({ rain: 0, weather: 0, mu: .92, fogD: .0010, sunCol: [3.1, 2.7, 2.1], sky: [.13, .28, .52], hor: [.72, .76, .78], fog: [.55, .63, .70], clouds: .5, calm: 1 }) },
  ashfall: { name: 'Ashfall', pay: 1.25, f: E => ({ fogD: .0082, grit: 2, mu: E.mu * .94, sunCol: E.sunCol.map(v => v * .6) }) },
};
for (const k in ENVS) ENVS[k].id = k;
function makeEnv(id, cond) { const E = ENVS[id], C = CONDS[cond] || CONDS.clear; return Object.assign({}, E, C.f ? C.f(E) : null, { cond: cond || 'clear' }); }
for (const [id, k] of [['stormhead', .82], ['canopy', .86]]) for (const s of TRACKS.find(t => t.id === id).s) s[1] = Math.round(s[1] * k);
for (const t of TRACKS) { t.len = t.s.reduce((a, s) => a + s[1], 0); t.drop = Math.round(t.s.reduce((a, s) => a + s[1] * (s[2].g ?? KIND[s[0]].g), 0)); t.grade = t.drop / t.len; }

// sideways push in m/s2: exposed sections and gale weather, with gusts you can feel coming
Track.prototype.windAt = function (z) { const e = this.env, p = this.secAt(z).p, sh = p.tun || (p.hl > 8 && p.hr > 8) ? 0 : 1, w = (this.at(this.WI, z) * (e.calm ? .45 : 1) + (e.gale || 0) * (p.exp ? 1.2 : .8)) * sh; if (w < .05) return 0; const t = this.time || 0, g = clamp(noise2(t * .42, 3.3) * 1.6 + .25, 0, 1); return w * 2.1 * g * (noise2(t * .09, 8.1) > -.15 ? 1 : -1); };

Object.assign(Scenery, {
  structures(T, m) {
    const rock = [255, 255, 255], timber = T.env.pave ? [120, 124, 128] : [150, 116, 82];
    // tunnels: a rock arch from wall to wall, timber or basalt ribs, and a lid seen from above
    for (const s of T.sec) if (s.p.tun) {
      const hot = s.p.hot, st = 2.5; let prev = null, k = 0;
      for (let z = s.z0 + 8; z < s.z1 - 6; z += st, k++) {
        const c = T.at(T.C, z), S = T.at(T.S, z), l = Math.hypot(1, S), X = [1 / l, 0, -S / l], cx = T.at(T.X, z), w = T.at(T.W, z) + 3.1, y = T.at(T.H, z), row = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10, o = -Math.cos(a) * w, h = .4 + Math.pow(Math.sin(a), .62) * (5.6 + .5 * noise2(z * .2, i * .7)); row.push([cx + X[0] * o, y + h, z + X[2] * o]); } const lid = [-1, 1].map(q => [cx + X[0] * q * (w + 5), y + 10.4, z + X[2] * q * (w + 5)]);
        if (prev) { for (let i = 0; i < 10; i++) { const a = prev.row[i], b = prev.row[i + 1], d = row[i], e = row[i + 1], mid = V.norm(V.sub([cx, y + 2, z], V.lerp(a, e, .5))); m.quad(a, b, e, d, mid, hot ? [150, 120, 110] : [176, 176, 180], 252, 0); } m.quad(prev.lid[0], prev.lid[1], lid[1], lid[0], [0, 1, 0], rock, 252, 0); }
        else { for (const zz of [0]) for (let i = 0; i < 10; i++) m.quad(row[i], row[i + 1], [row[i + 1][0], y + 10.6, z], [row[i][0], y + 10.6, z], [0, 0, -1], rock, 252, 0); }
        if (k % 4 === 1) { if (hot) { for (const q of [2, 8]) { const p = row[q]; m.quad([p[0] - .1, p[1] - .5, p[2] - .9], [p[0] + .1, p[1] + .6, p[2] - .3], [p[0] + .1, p[1] + .5, p[2] + .5], [p[0] - .1, p[1] - .6, p[2] + .9], V.norm([cx - p[0], 0, 0]), [255, 92, 20], 253, 0); } } else { for (const q of [1, 9]) { const p = row[q], x = lerp(p[0], cx, .07); m.bar([x, y - .6, z], [x, y + 4.4, z], .15, 6, timber, 254); } m.bar([lerp(row[1][0], cx, .02), y + 4.4, row[1][2]], [lerp(row[9][0], cx, .02), y + 4.4, row[9][2]], .17, 6, timber, 254); } }
        if (k % 8 === 4 && !hot) { const p = [cx, y + 4.7, z]; m.box(p, [.13, .09, .13], [255, 214, 150], 253); T.lampX.push([p[0], p[1] - .3, p[2]]); } if (k % 8 === 4 && hot) T.lampX.push([cx, y + 3, z]);
        prev = { row, lid };
      }
    }
    for (const f of T.feat) {
      const X = [f.tz, 0, -f.tx];
      // roots across the trail, and trunks that hang low enough to slide under
      if (f.type === 'root') { const n = 9, P = []; for (let i = 0; i <= n; i++) { const v = lerp(-f.hw - .6, f.hw + .6, i / n), u = Math.sin(i * 1.9 + f.z) * .16, x = f.x + X[0] * v + f.tx * u, z = f.z + X[2] * v + f.tz * u; P.push([x, T.h(x, z) + f.rad * (.45 + .25 * Math.sin(i * 2.3)), z]); } for (let i = 0; i < n; i++) m.bar(P[i], P[i + 1], f.rad * (1 - .35 * Math.abs(i / n - .5)), 7, i & 1 ? [150, 122, 92] : [138, 110, 82], 251); for (let q = 0; q < 3; q++) { const a = P[2 + q * 2], b = V.add(a, [f.tx * (q & 1 ? 1.1 : -.9) + X[0] * .4, 0, f.tz * (q & 1 ? 1.1 : -.9) + X[2] * .4]); b[1] = T.h(b[0], b[2]) - .02; m.bar(a, b, f.rad * .5, 5, [132, 104, 80], 251); } }
      const town = T.secAt(f.z).p.city, stripe = i => i & 1 ? [244, 242, 236] : [206, 34, 40];
      if (f.type === 'limb' && town) { const e = T.limbEnds(f), n = 9; for (let i = 0; i < n; i++) m.bar(V.lerp(e[0], e[1], i / n), V.lerp(e[0], e[1], (i + 1) / n), f.rad * .8, 10, stripe(i), 250); for (const p of [e[0], e[1]]) { const g = T.h(p[0], p[2]); m.bar([p[0], g - .3, p[2]], [p[0], p[1] + .34, p[2]], .10, 8, [70, 74, 80], 250); } }
      else if (f.type === 'limb') { const e = T.limbEnds(f), c = [146, 124, 98]; m.bar(e[0], e[1], f.rad, 10, c, 251); m.bar([e[1][0], T.h(e[1][0], e[1][2]) - .4, e[1][2]], [e[1][0], e[1][1] + .5, e[1][2]], .30, 9, c, 251); m.bar(e[0], V.add(e[0], [f.tx * .3, 1.6, f.tz * .3]), .15, 7, c, 251); for (let i = 1; i < 6; i++) { const p = V.lerp(e[0], e[1], i / 6.2), d = i & 1 ? 1 : -1; m.bar(p, V.add(p, [f.tx * .35 * d, .45 + .1 * i, f.tz * .35 * d]), .045, 5, c, 251); }
        // moss along the top, and a warning tape that hangs down and sways out of the way
        const n = 14, R = RNG(Math.round(f.z)); let pr = null; for (let i = 0; i <= n; i++) { const p = V.lerp(e[0], e[1], i / n), w = f.rad * (.55 + .4 * R()), row = [-1, -.45, .1, .6, 1].map(q => m.vert(V.add(p, [f.tx * q * w, f.rad * Math.sqrt(1 - .8 * q * q * (w / f.rad) ** 2) + .012 + .02 * R(), f.tz * q * w]), [f.tx * q * .6, 1, f.tz * q * .6], [q, i * .4], [78 + R.i(0, 26), 104 + R.i(0, 30), 48], 252)); if (pr) for (let k = 0; k < 4; k++) m.i.push(pr[k], row[k], pr[k + 1], pr[k + 1], row[k], row[k + 1]); pr = row; }
        for (const k of [.22, .42, .62, .82]) { const p = V.lerp(e[0], e[1], k), d = -f.rad - .02, a = [-.045, .045].map(q => V.add(p, [f.tz * q - f.tx * .02, d + .06, -f.tx * q - f.tz * .02])); for (let g = 0; g < 4; g++) { const c = g & 1 ? [235, 235, 230] : [200, 44, 32], y0 = -.09 * g, y1 = -.09 * (g + 1), A = V.add(a[0], [0, y0, 0]), B_ = V.add(a[1], [0, y0, 0]), C = V.add(a[1], [0, y1, 0]), D = V.add(a[0], [0, y1, 0]); m.quad(A, B_, C, D, [-f.tx, 0, -f.tz], c, 250, 0); m.quad(B_, A, D, C, [f.tx, 0, f.tz], c, 250, 0); } } }
      if (f.type === 'log' && town) { const n = Math.round(f.hw * 2 + 2), P = (v, u, y) => { const x = f.x + X[0] * v + f.tx * u, z = f.z + X[2] * v + f.tz * u; return [x, T.h(x, z) + y, z]; }, top = f.rad * 1.7; for (let i = 0; i < n; i++) { const a = lerp(-f.hw - 1, f.hw + 1, i / n), b = lerp(-f.hw - 1, f.hw + 1, (i + 1) / n) - .04, c = stripe(i), d = .13; for (const s of [-1, 1]) m.quad(P(a, s * d * 1.7, -.1), P(b, s * d * 1.7, -.1), P(b, s * d * .7, top), P(a, s * d * .7, top), [f.tx * s, .3, f.tz * s], c, 250, 0); m.quad(P(a, -d * .7, top), P(b, -d * .7, top), P(b, d * .7, top), P(a, d * .7, top), [0, 1, 0], c, 250, 0); } }
      else if (f.type === 'log') { const e = s => { const x = f.x + X[0] * s * (f.hw + 1), z = f.z + X[2] * s * (f.hw + 1); return [x, T.h(x, z) + f.rad * .7, z]; }; m.bar(e(-1), e(0), f.rad, 9, [150, 118, 88], 251); m.bar(e(0), e(1), f.rad, 9, [150, 118, 88], 251); for (const s of [-1, 1]) { const p = e(s); m.box(p, [.05, f.rad * .8, f.rad * .8], [214, 176, 120], 254); } }
      if (f.type === 'gap' && f.lava) { const P = (u, v, y) => [f.x + f.tx * u + X[0] * v, y, f.z + f.tz * u + X[2] * v], y = T.at(T.H, f.z + f.G / 2) - f.dep + 1.1, w = f.hw + 20; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const a = -w + i * w / 4, b = a + w / 4, u0 = .4 + j * f.G / 3, u1 = u0 + f.G / 3, q = 200 + ((i * 7 + j * 13) % 5) * 13; m.quad(P(u0, a, y), P(u0, b, y), P(u1, b, y), P(u1, a, y), [0, 1, 0], [255, q * .38 | 0, 16], 253, 0); } T.lampX.push(P(f.G / 2, 0, y + 2.5)); }
    }
  },
});
