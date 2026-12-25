'use strict';
// PEOPLE, SHOES AND CLOTHES. Everyone starts from 5 in each stat. Every change gives as much as it takes, so nobody can buy an advantage.
const STATS = [['speed', 'Speed'], ['grip', 'Grip'], ['balance', 'Balance']];
const RUNNERS = [
  { id: 'qahwi', name: 'قهوي', note: 'Knows every coffee table in town. Steady on his feet, never in a hurry.', perk: { balance: .5, speed: -.5 }, cost: 0, skin: '#9c6a47', hair: '#17110e', st: { bulk: 1.05, belly: .035, jaw: 1.05, nose: 1.1, hair: 'short', beard: 1, wear: 'cap', no: '16' } },
  { id: 'sosyala', name: 'صوصياله', note: 'Everybody is a friend, and everybody gets out of the way. Quick, a little loose in bends.', perk: { speed: .5, grip: -.5 }, cost: 0, skin: '#c48f6a', hair: '#231813', st: { bulk: .92, hair: 'spike', shades: 1, watch: 1, no: '31' } },
  { id: 'n97', name: '97', note: 'Born in ninety-seven, runs like it. Holds the road, easier to push over.', perk: { grip: .6, balance: -.6 }, cost: 0, skin: '#b47f58', hair: '#15100d', st: { bulk: .98, hair: 'short', wear: 'band', no: '97' } },
  { id: 'motaharrich', name: 'متحرش', note: 'Always starts something on the road. Hard to shake off, slow to get going.', perk: { balance: .7, grip: .2, speed: -.9 }, cost: 0, skin: '#a8754f', hair: '#1a1310', st: { bulk: 1.09, sho: 1.03, arm: 1.07, jaw: 1.08, nose: 1.15, hair: 'short', beard: 1, scarf: 1, no: '48' } },
  { id: 'hamida', name: 'حميده ستار', note: 'The street is the stage. Quick feet, easy to push.', perk: { speed: .6, balance: -.6 }, cost: 0, skin: '#c08c66', hair: '#1a1310', st: { bulk: .95, hair: 'spike', shades: 1, wear: 'band', watch: 1, no: '01' } },
  { id: 'mahdi', name: 'حجي مهدي', note: 'Calm in every bend. Never the first off the line.', perk: { grip: .6, speed: -.6 }, cost: 0, skin: '#b27d56', hair: '#1b1411', st: { bulk: 1, jaw: 1.04, hair: 'short', beard: 1, scarf: 1, no: '07' } },
  { id: 'othmani', name: 'حاج عثماني', note: 'Has seen every race in this town. Hard to knock over.', perk: { balance: .8, speed: -.8 }, cost: 0, skin: '#a9744f', hair: '#9a9a98', st: { bulk: 1.08, belly: .055, jaw: 1.05, nose: 1.15, hair: 'short', beard: 1, no: '62' } },
  { id: 'libiba', name: 'ضرابة لبيبا', note: 'Small steps, strong arms. Holds the road and does not give way.', perk: { balance: .4, grip: .3, speed: -.7 }, cost: 0, skin: '#c99a76', hair: '#2a1a12', st: { bulk: .95, waist: .92, bust: .03, arm: 1.02, jaw: .93, nose: .9, hair: 'pony', no: '25' } },
  { id: 'tarek', name: 'Tarek Amrani', note: 'Grew up on desert scree. Hard to knock over, not the fastest.', perk: { balance: .6, speed: -.6 }, cost: 0, skin: '#a9744f', hair: '#1b1411', st: { bulk: 1, hair: 'short', beard: 1, scarf: 1, watch: 1, no: '21' } },
  { id: 'ines', name: 'Ines Ravel', note: 'Former slalom skier. Grips every bend, light to push.', perk: { grip: .7, balance: -.7 }, cost: 0, skin: '#d9a688', hair: '#5a3420', st: { bulk: .88, waist: .90, bust: .03, arm: .88, jaw: .92, nose: .85, hair: 'pony', wear: 'band', no: '70' } },
  { id: 'mika', name: 'Mika Halvorsen', note: 'Quickest legs on the hill. One good shove and he is down.', perk: { speed: .7, balance: -.7 }, cost: 1500, skin: '#e3b79b', hair: '#d8b56a', st: { bulk: .93, hair: 'spike', shades: 1, no: '44' } },
  { id: 'suda', name: 'Suda Rattana', note: 'Light and quick to turn. Contact is not for her.', perk: { speed: .3, grip: .5, balance: -.8 }, cost: 2200, skin: '#b98258', hair: '#17120f', st: { bulk: .86, waist: .90, bust: .025, arm: .86, jaw: .92, nose: .9, hair: 'tails', no: '88' } },
  { id: 'jo', name: 'Jo Whitlock', note: 'Falls off nothing. Takes a while to get going.', perk: { balance: .5, grip: .3, speed: -.8 }, cost: 3600, skin: '#7c5138', hair: '#120d0b', st: { bulk: .98, sho: .98, hair: 'afro', wear: 'band', no: '13' } },
  { id: 'bruno', name: 'Bruno Keel', note: 'You will hear him before you see him. Built like a door.', perk: { balance: 1, speed: -1 }, cost: 4800, skin: '#cf9a7a', hair: '#6b3a1d', st: { bulk: 1.16, sho: 1.05, belly: .075, arm: 1.14, jaw: 1.12, nose: 1.25, hair: 'short', beard: 1, wear: 'cap', back: 1, no: '99' } },
];
// c: upper, trim, sole
const SHOES = [
  { id: 'meadow', name: 'Meadow', cost: 0, note: 'Does everything. Shines at nothing.', perk: {}, c: ['#c8371b', '#f1ead9', '#e9e4d6'] }, { id: 'goat', name: 'Goat Grip', cost: 700, note: 'Deep studs. They hold on wet stone and cost some pace.', perk: { grip: 1.6, speed: -1, balance: -.6 }, c: ['#4f6b2c', '#e2c23a', '#1d1e1b'] },
  { id: 'spike', name: 'Swift Spike', cost: 1200, note: 'Race flats. Fast and nervous.', perk: { speed: 1.5, balance: -1.5 }, c: ['#f2c21c', '#17181a', '#e8431c'] }, { id: 'cloud', name: 'Long Cloud', cost: 1800, note: 'Soft soles swallow the landings. They slide in bends.', perk: { balance: 1.4, grip: -1.4 }, c: ['#e9eef0', '#3f9ac2', '#8fd0e6'] },
  { id: 'boulder', name: 'Boulder Boot', cost: 2600, note: 'High ankles. Shoves bounce off.', perk: { balance: 1.8, speed: -1.2, grip: -.6 }, c: ['#7a4a26', '#2a2016', '#c79a5b'] }, { id: 'slick', name: 'Slipstream', cost: 3400, note: 'Quick and settled. No tread at all.', perk: { speed: .9, balance: .7, grip: -1.6 }, c: ['#20232a', '#d94fa0', '#d94fa0'] },
];
const OUTFITS = [
  { id: 'club', name: 'Club tee', cost: 0, note: 'Tee and long shorts.', perk: {}, st: { top: 'tee', legs: 'shorts' } }, { id: 'singlet', name: 'Race singlet', cost: 500, note: 'Less cloth, less wobble room.', perk: { speed: .6, balance: -.6 }, st: { top: 'tank', legs: 'mini' } },
  { id: 'trail', name: 'Trail suit', cost: 900, note: 'Long sleeves and tights. Warm, and steadier.', perk: { balance: .6, speed: -.6 }, st: { top: 'long', legs: 'tights', stripe: 1 } }, { id: 'retro', name: 'Retro', cost: 1400, note: 'Short shorts from 1978. Airy, slippery.', perk: { speed: .6, grip: -.6 }, st: { top: 'tee', legs: 'mini', band: 1 } },
];
// shirt, trim, shorts, socks
const KITS = [
  { name: 'Clay', c: ['#b8371b', '#efe6d2', '#23262a', '#efe6d2'], cost: 0 }, { name: 'Glacier', c: ['#e9eef0', '#1f6f8b', '#2b3a44', '#e9eef0'], cost: 0 },
  { name: 'Lichen', c: ['#5f7332', '#e8dfb8', '#33352a', '#e8dfb8'], cost: 400 }, { name: 'Gorse', c: ['#e0b01c', '#1c1d1f', '#1f2123', '#e8e2d2'], cost: 600 },
  { name: 'Slate', c: ['#3a4650', '#d9552b', '#1b1f23', '#d9552b'], cost: 800 }, { name: 'Heather', c: ['#6d3f73', '#eadfe8', '#2a2430', '#eadfe8'], cost: 1000 },
  { name: 'Ember', c: ['#1d1d1f', '#ff5a1f', '#1d1d1f', '#ff5a1f'], cost: 1600 }, { name: 'Bone', c: ['#efe8d8', '#2a2a2a', '#cfc5ae', '#2a2a2a'], cost: 2200 },
  { name: 'Fennec', c: ['#0b7a43', '#ffffff', '#ffffff', '#d21034'], cost: 1200 }, { name: 'Casbah', c: ['#2456c4', '#f4f7fb', '#16233f', '#f4f7fb'], cost: 900 },
  { name: 'Mint', c: ['#7fd6c2', '#20433c', '#24302d', '#20433c'], cost: 900 }, { name: 'Deglet', c: ['#7a4a22', '#f0c987', '#2b2018', '#f0c987'], cost: 1100 },
];
const CAPS = [
  { name: 'Bone', c: ['#efe8d8', '#c23a1a'], cost: 0 }, { name: 'Coal', c: ['#1b1d20', '#efe8d8'], cost: 0 }, { name: 'Larch', c: ['#c9851f', '#2a2016'], cost: 300 },
  { name: 'Tarn', c: ['#17586e', '#e8eef0'], cost: 500 }, { name: 'Moss', c: ['#4b5d2a', '#e6dcae'], cost: 700 }, { name: 'Signal', c: ['#e8431c', '#f4efe4'], cost: 1200 },
];
const SHORTS = [['Match shirt'], ['Slate', '#3a4650', 200], ['Sand', '#a48b62', 200], ['Pine', '#22402f', 300], ['Brick', '#8e2f1c', 300], ['Chalk', '#d9d4c6', 500]];
const MODE_NAME = { race: 'Race', trial: 'Time trial', free: 'Free run', online: 'Online race' };
const RIVALS = ['Costa', 'Lindqvist', 'Okoro', 'Varga', 'Benali', 'Hart', 'Yilmaz', 'Moreau', 'Sato', 'Dufresne', 'Petrov', 'Alvarez'];
const PRIZE = [900, 650, 480, 340, 240, 180, 140, 110];

const byId = (A, id) => A.find(x => x.id === id) || A[0];
// ---------- your own character ----------
// a few small numbers and a name: they travel with the look, so everybody online sees the same person
const SKINS = ['#f0cdb0', '#dcab88', '#c48f6a', '#a9744f', '#8a5a3c', '#6b432c', '#4b2e20'], HAIRC = ['#15100d', '#35211a', '#5a3420', '#8a5a34', '#c9a261', '#9a9a98', '#a8321f', '#2b4a8a'], HAIRS = [['short', 'Short'], ['spike', 'Spiky'], ['afro', 'Afro'], ['pony', 'Ponytail'], ['tails', 'Two tails'], ['', 'Shaved']], WEARS = [['', 'Nothing'], ['cap', 'Cap'], ['back', 'Cap, backwards'], ['band', 'Headband']], BUILDS = [['Slim', { bulk: .90, arm: .90, waist: .94 }], ['Normal', { bulk: 1 }], ['Strong', { bulk: 1.10, sho: 1.05, arm: 1.12, jaw: 1.06 }], ['Heavy', { bulk: 1.15, belly: .07, arm: 1.08, jaw: 1.1 }], ['Slender', { bulk: .88, waist: .90, bust: .03, arm: .87, jaw: .92, nose: .88 }]];
const OWN0 = { n: 'Me', s: 2, h: 0, c: 0, w: 0, b: 1, d: 0, g: 0, f: 0, o: 10 };       // name, skin, hair, hair colour, headwear, build, beard, glasses, scarf, number
function ownLook(v) { v = v && typeof v === 'object' ? v : {}; const i = (k, n) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] < n ? v[k] : OWN0[k]; return { n: String(v.n || '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || OWN0.n, s: i('s', SKINS.length), h: i('h', HAIRS.length), c: i('c', HAIRC.length), w: i('w', WEARS.length), b: i('b', BUILDS.length), d: i('d', 2), g: i('g', 2), f: i('f', 2), o: i('o', 100) }; }
RUNNERS.push({ id: 'own', name: 'Your own', note: 'Made by you. No strong side and no weak one.', perk: {}, cost: 0, skin: SKINS[2], hair: HAIRC[0], st: { hair: 'short', no: '10' } });
// the person behind a look: one of the list, or the one built from his own numbers
function personOf(l) { const R = byId(RUNNERS, l.runner); if (R.id !== 'own') return R; const v = ownLook(l.own); return { ...R, name: v.n, skin: SKINS[v.s], hair: HAIRC[v.c], st: { ...BUILDS[v.b][1], hair: HAIRS[v.h][0], beard: v.d, shades: v.g, scarf: v.f, wear: v.w === 2 ? 'cap' : WEARS[v.w][0], back: v.w === 2 ? 1 : 0, no: String(v.o).padStart(2, '0') } }; }
// the ones offered before a race with other people
const MEET = ['hamida', 'mahdi', 'othmani', 'qahwi', 'n97', 'sosyala', 'libiba'];
const personKey = l => l.runner === 'own' ? 'own' + JSON.stringify(ownLook(l.own)).replace(/"n":"[^"]*",/, '') : l.runner;
const voiceId = l => !l ? 'tarek' : l.runner === 'own' ? ownLook(l.own).b === 4 ? 'ownf' : 'own' : l.runner;
// a look from another phone: only things that exist
function safeLook(l) { l = l && typeof l === 'object' ? l : {}; const has = (A, id) => A.some(x => x.id === id) ? id : A[0].id, int = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0, o = { runner: has(RUNNERS, l.runner), shoes: has(SHOES, l.shoes), outfit: has(OUTFITS, l.outfit), kit: int(l.kit, KITS.length), cap: int(l.cap, CAPS.length), shorts: int(l.shorts, SHORTS.length) }; if (o.runner === 'own') o.own = ownLook(l.own); return o; }
function calcStats(runner, shoes, outfit) { const o = {}, L = [byId(RUNNERS, runner).perk, byId(SHOES, shoes).perk, byId(OUTFITS, outfit).perk]; for (const [k] of STATS) o[k] = Math.round(clamp(5 + L.reduce((a, p) => a + (p[k] || 0), 0), 1, 9) * 1000) / 1000; return o; }
const VERSION = '10.3';
const buzz = p => { if (Save.d && Save.d.set.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* not allowed yet */ } };
// what the old game charged, so that version 7 can pay it back
const OLD = { bike: { pebble: 700, marmot: 1800, wadi: 2600, karst: 3200, swift: 4400, harrier: 5600, falaise: 7000, monolith: 8200, nightjar: 13000 }, part: [450, 1100, 2400], setup: 350, paint: [0, 0, 300, 500, 700, 1200], gloves: [0, 150, 150, 200, 200, 200], shoes: [0, 150, 150, 200, 200, 300] };
function refundOf(d) {
  const own = d.own || {}, L = v => Array.isArray(v) ? v : []; let n = 0; for (const b of new Set(L(own.bike))) n += OLD.bike[b] || 0; for (const i of new Set(L(own.paint))) n += OLD.paint[i] || 0;
  for (const p of Object.values(d.parts || {})) for (const l of Object.values(p || {})) for (let i = 0; i < clamp(l | 0, 0, 3); i++) n += OLD.part[i];
  n += Object.values(d.ownS || {}).filter(Boolean).length * OLD.setup; for (const k of ['gloves', 'shoes']) for (let i = 1; i < 6; i++) if ((d.ownW || {})[k + i]) n += OLD[k][i]; return n;
}
const Save = {
  key: 'screefall.v1', d: null,
  fresh: () => ({ credits: 600, runner: 'qahwi', me: { ...OWN0 }, shoes: 'meadow', outfit: 'club', kit: 0, cap: 0, shorts: 0, own: { runner: ['qahwi', 'sosyala', 'n97', 'motaharrich', 'own', 'tarek', 'ines'], shoes: ['meadow'], outfit: ['club'], kit: [0, 1], cap: [0, 1], shorts: [0] }, stars: {}, best: {}, set: { q: 'auto', help: 1, sfx: 3, music: 2, cam: 0, shake: 1, size: 1, fps: 0, op: .9, lefty: 0, vib: 1, say: 1, own: 1 }, seen: 0 }),
  load() { const f = this.fresh(); let raw = null, s = null; try { raw = localStorage.getItem(this.key); s = JSON.parse(raw || 'null'); } catch (e) { s = null; } this.d = s ? Object.assign(f, s, { set: Object.assign(f.set, s.set), own: Object.assign(f.own, s.own) }) : f; Progress.migrate(this.d, !!s); return this.d; },
  put() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { /* storage unavailable */ } },
  // the whole save as text with a checksum, for moving to another phone. Codes from version 6 work too
  sum(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); },
  code() { const s = btoa(unescape(encodeURIComponent(JSON.stringify({ ...this.d, set: undefined })))); return 'SF1.' + this.sum(s) + '.' + s; },
  useCode(t) {
    const m = /^SF1\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)$/.exec(String(t || '').replace(/\s+/g, '')); if (!m) return 'That is not an Algeria Is Healing save code.'; if (this.sum(m[2]) !== m[1]) return 'Part of the code is missing. Copy all of it and try again.';
    // rebuilt against a clean save: same kinds of value only, plain names, known items
    const plain = (v, n = 0) => typeof v === 'number' ? Number.isFinite(v) ? v : 0 : typeof v === 'boolean' ? v : typeof v === 'string' ? v.replace(/[^\p{L}\p{N}_ .:-]/gu, '').slice(0, 60) : Array.isArray(v) ? v.slice(0, 200).map(x => plain(x, n + 1)) : v && typeof v === 'object' && n < 5 ? Object.fromEntries(Object.entries(v).slice(0, 300).filter(([k]) => /^[\w.:-]{1,40}$/.test(k) && k !== '__proto__').map(([k, x]) => [k, plain(x, n + 1)])) : 0;
    let s, raw; try { raw = JSON.parse(decodeURIComponent(escape(atob(m[2])))); s = plain(raw); } catch (e) { return 'The code could not be read.'; } if (!s || typeof s !== 'object' || Array.isArray(s)) return 'The code could not be read.'; const f = this.fresh(); for (const k in f) if (s[k] != null && (typeof s[k] !== typeof f[k] || Array.isArray(s[k]))) delete s[k];
    // online profiles hold long keys that must arrive letter for letter: only texts and numbers, at most ten of them
    { const text = (v, n = 0) => typeof v === 'string' ? v.slice(0, 4000) : typeof v === 'number' && Number.isFinite(v) || typeof v === 'boolean' ? v : v && typeof v === 'object' && !Array.isArray(v) && n < 4 ? Object.fromEntries(Object.entries(v).slice(0, 40).filter(([k]) => /^\w{1,40}$/.test(k) && k !== '__proto__').map(([k, x]) => [k, text(x, n + 1)])) : undefined, A = raw.acc; if (A && typeof A === 'object' && !Array.isArray(A)) s.acc = Object.fromEntries(Object.entries(A).slice(0, 10).filter(([k, v]) => /^\w{1,16}$/.test(k) && k !== '__proto__' && v && typeof v === 'object').map(([k, v]) => [k, text(v)])); else delete s.acc; }
    s.credits = Math.max(0, Math.floor(+s.credits || 0)); s.xp = Math.max(0, Math.floor(+s.xp || 0)); for (const k of ['stat', 'badges', 'chal', 'splits', 'rec', 'ach', 'secrets', 'parts', 'ownS', 'ownW', 'wear']) if (s[k] != null && (typeof s[k] !== 'object' || Array.isArray(s[k]))) delete s[k];
    s.set = this.d.set; const old = JSON.stringify(this.d); try { localStorage.setItem(this.key, JSON.stringify(s)); } catch (e) { return 'This phone would not store the save.'; } try { this.load(); levelOf(this.d.xp); this.put(); } catch (e) { localStorage.setItem(this.key, old); this.load(); return 'The code could not be used. Your progress is unchanged.'; } return '';
  },
  ghost(t, v) { try { if (v) localStorage.setItem('screefall.ghost.v10.' + t, JSON.stringify(v)); else return JSON.parse(localStorage.getItem('screefall.ghost.v10.' + t) || 'null'); } catch (e) { return null; } },
  stats(D = this.d) { return calcStats(D.runner, D.shoes, D.outfit); },
  look(D = this.d) { return { runner: D.runner, shoes: D.shoes, outfit: D.outfit, kit: D.kit, cap: D.cap, shorts: D.shorts, ...(D.runner === 'own' ? { own: ownLook(D.me) } : {}) }; },
};

// a look as 16 materials: linear rgb + roughness
function lookMats(l) {
  const o = new Float32Array(64), s = (i, c, r) => { o.set(hex(c), i * 4); o[i * 4 + 3] = r; }, R = personOf(l), k = KITS[l.kit].c, c = CAPS[l.cap].c, sh = byId(SHOES, l.shoes).c;
  s(MAT.hair, R.hair, .62); s(MAT.eye, '#f1ede4', .35); s(MAT.rubber, sh[2], .85); s(MAT.dark, '#17120f', .45); s(MAT.jersey, k[0], .88); s(MAT.jersey2, k[1], .88); s(MAT.pants, (SHORTS[l.shorts] || [])[1] || k[2], .9); s(MAT.skin, R.skin, .58); s(MAT.cap, c[0], .85); s(MAT.cap2, c[1], .85); s(MAT.lens, '#2a78c8', .05); s(MAT.sock, k[3], .92); s(MAT.shoe, sh[0], .7); s(MAT.shoe2, sh[1], .7); s(MAT.metal, l.skate ? '#c9d2da' : '#c9a24a', l.skate ? .18 : .3); s(MAT.strap, k[1], .8); return o;
}
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
