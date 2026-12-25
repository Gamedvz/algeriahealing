'use strict';
// PROGRESSION: XP, levels, map challenges, achievements, statistics and records.
const DIFF = [{ name: 'Rookie', k: .40, pay: .8 }, { name: 'Pro', k: .66, pay: 1 }, { name: 'Elite', k: .88, pay: 1.3 }, { name: 'Legend', k: 1.10, pay: 1.7 }];
const PAR = { edelgrat: 150, blackneedle: 154, whitefang: 163, algiers: 167, djelfa: 164, oran: 162 };
const trialGoal = id => [1.12, 1.04, 1].map(k => Math.round((PAR[id] || 160) * k));
const COURSES = () => TRACKS.filter(t => t.run);          // maps rebuilt for running
const xpNeed = l => 220 + 90 * (l - 1);
const levelOf = xp => { let l = 1; while (xp >= xpNeed(l)) { xp -= xpNeed(l); l++; } return { l, xp, need: xpNeed(l) }; };

// five per map; each check reads what really happened in the run
const CH = {
  clean: n => ({ t: n ? `Finish with at most ${n} ${n > 1 ? 'falls' : 'fall'}` : 'Finish without falling', f: G => G.player.falls <= n }), speed: v => ({ t: `Reach ${v} km/h`, f: G => G.st.vMax * 3.6 >= v }), rolls: n => ({ t: `Do ${n} clean rolls in one run`, f: G => (G.player.rolls || 0) >= n }),
  hits: n => ({ t: n > 1 ? `Hit ${n} times with the axe in one race` : 'Hit somebody with the axe', f: G => (G.st.hits || 0) >= n }), grabs: n => ({ t: `Catch ${n} runners by hair, shirt or rope in one race`, f: G => (G.st.grabs || 0) >= n }), dance: n => ({ t: n > 1 ? `Dance with the musicians ${n} times in one run` : 'Dance with the musicians', f: G => (G.st.dances || 0) >= n }), took: n => ({ t: `Collect ${n} things in one run`, f: G => (G.st.took || 0) >= n }),
  slide: n => ({ t: `Slide ${n} m in one run`, f: G => G.st.slide >= n }), badges: () => ({ t: 'Find all ten badges', f: G => badgeCount(G.track.def.id) >= 10 }),
};
const CHALLENGES = { edelgrat: [CH.clean(0), CH.speed(42), CH.dance(2), CH.rolls(3), CH.badges()], blackneedle: [CH.clean(1), CH.dance(1), CH.hits(2), CH.took(8), CH.badges()], whitefang: [CH.clean(0), CH.speed(46), CH.grabs(2), CH.hits(1), CH.badges()],
  algiers: [CH.clean(0), CH.speed(42), CH.dance(3), CH.hits(2), CH.badges()], djelfa: [CH.clean(1), CH.dance(2), CH.rolls(2), CH.took(10), CH.badges()], oran: [CH.clean(0), CH.speed(42), CH.dance(3), CH.grabs(3), CH.badges()] };
const popc = n => { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; };
const badgeCount = id => popc(Save.d.badges[id] || 0), chalCount = id => popc(Save.d.chal[id] || 0);
const sumVals = (o, f) => Object.keys(o).reduce((a, k) => a + f(k), 0);

const ACH = [
  ['First tracks', 'Finish a run', 1, s => s.runs], ['Regular', 'Finish 25 runs', 25, s => s.runs], ['Mountain goat', 'Finish 100 runs', 100, s => s.runs],
  ['Top step', 'Win a race', 1, s => s.wins], ['Habit forming', 'Win 10 races', 10, s => s.wins], ['Living legend', 'Win a race on Legend', 1, s => s.legend],
  ['Long way down', 'Run 25 km', 25, s => Math.floor(s.km)], ['Bottomless', 'Run 100 km', 100, s => Math.floor(s.km)], ['Runaway legs', 'Reach 45 km/h', 45, s => Math.round(s.vMax * 3.6)],
  ['Rock and roll', 'Do 50 clean rolls', 50, s => s.rolls], ['Street dancer', 'Dance with the musicians 20 times', 20, s => s.dances], ['Seat of the pants', 'Slide 2 km', 2000, s => Math.floor(s.slide)],
  ['Gravity tester', 'Fall over 50 times', 50, s => s.falls], ['Tow rope', 'Run in a slipstream for 60 seconds', 60, s => Math.floor(s.draft)], ['Hole shot', 'Time 5 perfect starts', 5, s => s.starts],
  ['Collector', 'Find ten badges', 10, () => sumVals(Save.d.badges, badgeCount)], ['Challenger', 'Finish five map challenges', 5, () => sumVals(Save.d.chal, chalCount)], ['Off the map', 'Find a hidden cache', 1, () => sumVals(Save.d.secrets, id => popc(Save.d.secrets[id] || 0))],
  ['Hands off', 'Grab 25 runners', 25, s => s.grabs], ['Woodcutter', 'Hit 20 runners with the axe', 20, s => s.hits], ['Cowboy', 'Throw the rope 25 times', 25, s => s.throws],
];
const ACH_PAY = i => ({ credits: i % 3 === 2 ? 900 : 350, xp: 120 });
const STAT0 = { runs: 0, wins: 0, legend: 0, km: 0, time: 0, falls: 0, vMax: 0, airMax: 0, rolls: 0, vaults: 0, slide: 0, draft: 0, starts: 0, grabs: 0, hits: 0, throws: 0, dances: 0 };
const Progress = {
  // brings any older save forward. Coins, level, name, characters and shirt colours stay; everything bought for bikes is paid back;
  // times, stars, badges and records belong to courses that no longer exist
  migrate(d, had) {
    // version 10: axe and rope replaced slaps and stones, so goals and achievements about those start again, and so do the times
    if (had && d.v7 && !d.v10) { d.chal = {}; d.best = {}; d.splits = {}; d.stat = { ...d.stat, hits: 0, throws: 0 }; for (const i of [10, 19, 20]) if (d.ach) delete d.ach[i]; d.seen = 0; } d.v10 = 1; d.me = ownLook(d.me); if (d.own && Array.isArray(d.own.runner)) for (const q of RUNNERS) if (!q.cost && !d.own.runner.includes(q.id)) d.own.runner.push(q.id);
    if (!d.v7) {
      if (had) { const back = refundOf(d), o = d.own; d.credits = Math.max(0, d.credits | 0) + back; d.refund = back; const known = (L, A, id) => [...new Set([...A, ...(Array.isArray(L) ? L.filter(id) : [])])], idx = n => x => Number.isInteger(x) && x >= 0 && x < n; o.runner = known(o.rider, ['tarek', 'ines'], x => RUNNERS.some(r => r.id === x)); o.kit = known(o.kit, [0, 1], idx(KITS.length)); o.cap = known(o.helmet, [0, 1], idx(CAPS.length)); o.shorts = [0]; for (let i = 1; i < SHORTS.length; i++) if ((d.ownW || {})['pants' + i]) o.shorts.push(i); if (o.runner.includes(d.rider)) d.runner = d.rider; if (o.cap.includes(d.helmet)) d.cap = d.helmet; if (!o.kit.includes(d.kit)) d.kit = 0; if (d.wear && o.shorts.includes(d.wear.pants)) d.shorts = d.wear.pants; const s = d.stat || {}; d.stat = { ...STAT0, runs: s.runs | 0, wins: s.wins | 0, legend: s.legend | 0 }; d.seen = 0; }
      for (const k of ['bike', 'rider', 'helmet', 'paint', 'parts', 'setup', 'ownS', 'ownW', 'wear', 'tricks', 'cup', 'mis', 'day', 'week', 'kos', 'end', 'v3', 'open', 'acc', 'auto']) delete d[k]; for (const k of ['bike', 'rider', 'helmet', 'paint']) delete d.own[k]; for (const k of ['stars', 'best', 'splits', 'badges', 'secrets', 'chal', 'rec', 'ach']) d[k] = {}; for (const k of ['pedal', 'brk', 'slow']) delete d.set[k]; d.v7 = 1;
    }
    d.stat = { ...STAT0, ...d.stat }; for (const k of ['stars', 'best', 'splits', 'badges', 'secrets', 'chal', 'rec', 'ach']) if (!d[k] || typeof d[k] !== 'object') d[k] = {}; d.xp = Math.max(0, +d.xp || 0); d.name = d.name || ''; if (d.set.diff == null) d.set.diff = 1;
    const fix = (k, A) => { const ok = typeof A[0].id === 'string' ? x => A.some(q => q.id === x) : x => Number.isInteger(x) && x >= 0 && x < A.length, f = Save.fresh(); d.own[k] = [...new Set([...f.own[k], ...(Array.isArray(d.own[k]) ? d.own[k].filter(ok) : [])])]; if (!d.own[k].includes(d[k])) d[k] = f[k]; }; fix('runner', RUNNERS); fix('shoes', SHOES); fix('outfit', OUTFITS); fix('kit', KITS); fix('cap', CAPS); fix('shorts', SHORTS);
  },
  // called once when a run ends; returns everything worth telling the player
  finish(G) {
    const S = Save.d, R = G.result, o = G.opt, id = o.track, st = G.st, P = G.player, s = S.stat, news = [], D = DIFF[o.diff ?? S.set.diff] || DIFF[1], race = G.racers.length > 1, l0 = levelOf(S.xp).l;
    s.runs++; s.km += G.track.len * 1.1 / 1000; s.time += G.time; s.falls += P.falls; s.rolls += P.rolls || 0; s.vaults += st.vaults; s.slide += st.slide; for (const k of ['vMax', 'airMax']) s[k] = Math.max(s[k], st[k]); s.draft += st.draft; s.starts += st.start; for (const k of ['grabs', 'hits', 'throws', 'dances']) s[k] = (s[k] || 0) + (st[k] || 0); if (race && R.place === 1) { s.wins++; if (o.k >= 1.05) s.legend++; }
    const r = S.rec[id] = S.rec[id] || { runs: 0, vMax: 0, airMax: 0 }; r.runs++; r.vMax = Math.max(r.vMax, st.vMax); r.airMax = Math.max(r.airMax, st.airMax);
    let xp = 110 + (race ? Math.max(0, 8 - R.place) * 22 : 60) + R.stars * 35 + st.found * 45; xp *= D.pay * (CONDS[G.track.cond].pay || 1);
    (CHALLENGES[id] || []).forEach((c, i) => { if (!((S.chal[id] || 0) >> i & 1) && c.f(G)) { S.chal[id] = (S.chal[id] || 0) | 1 << i; xp += 150; S.credits += 300; news.push('Challenge done: ' + c.t); } });
    ACH.forEach(([n, , need, f], i) => { if (!S.ach[i] && f(s) >= need) { S.ach[i] = 1; const p = ACH_PAY(i); S.credits += p.credits; xp += p.xp; news.push('Achievement: ' + n + ', +' + p.credits + ' coins'); } });
    xp = Math.round(xp); S.xp += xp; const l1 = levelOf(S.xp).l; let pay = 0; for (let l = l0 + 1; l <= l1; l++) { const c = 150 + l * 50; S.credits += c; pay += c; } if (l1 > l0) news.unshift(`Level ${l1}, +${pay} coins`);
    Save.put(); return { xp, news };
  },
};

// ---------- per-run bookkeeping ----------
Object.assign(Game.prototype, {
  newRun() { this.st = { vMax: 0, airMax: 0, draft: 0, start: 0, found: 0, vaults: 0, slide: 0 }; this.splits = []; this.cpI = 0; this.pressT = -9; this.found = Save.d.badges[this.track.def.id] || 0; this.foundS = Save.d.secrets[this.track.def.id] || 0; },
  goals(dt) {
    const P = this.player, T = this.track, st = this.st, id = T.def.id, S = Save.d, U = this.ui, A = this.audio, z = P.c[2], up = P.state === 'run';
    if (up) { st.vMax = Math.max(st.vMax, P.speed); st.airMax = Math.max(st.airMax, P.air); if (P.sliding) st.slide += P.speed * dt; if (P.draft > .5) { st.draft += dt; if (!this.drS && P.draft > .8) { this.drS = 1; U && U.toast('Slipstream'); } } else if (P.draft < .1) this.drS = 0; }
    for (const b of T.secrets) if (!(this.foundS >> b.i & 1) && up && Math.hypot(b.x - P.c[0], b.z - z) < 1.8) { this.foundS |= 1 << b.i; S.secrets[id] = this.foundS; S.credits += 300; S.xp += 80; this.coins += 300; Save.put(); A && A.reward(1); U && U.banner('Hidden cache, +300'); }
    if (this.opt.mode === 'free') { this.cpI = 99; S.stat.km += P.speed * dt / 1000; }
    if (this.cpI < T.cps.length && z > T.cps[this.cpI]) { const t = this.time, old = (S.splits[id] || [])[this.cpI]; this.splits.push(+t.toFixed(2)); this.cpI++; U && U.split(this.cpI, T.cps.length, t, old != null ? t - old : null); A && A.beep(0); }
    for (const b of T.badges) if (!(this.found >> b.i & 1) && Math.abs(b.z - z) < 2 && up) { const dx = b.x - P.c[0], dy = b.y - P.c[1], dz = b.z - z; if (dx * dx + dy * dy * .55 + dz * dz < 1.9) { this.found |= 1 << b.i; S.badges[id] = this.found; st.found++; if (this.opt.mode === 'free') S.xp += 45; S.credits += 80; this.coins += 80; Save.put(); A && A.reward(1); U && U.toast(`Badge ${popc(this.found)} of 10`); } }
  },
});
