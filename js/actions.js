'use strict';
// THE ACTION BUTTONS: two on the arc round the right thumb. Hold takes the runner in front by the shirt or the hair (in turn), and where
// musicians play and nobody is near the same button dances. Say opens the phrases. Everything he collects on the way works by itself: auto().
const SAY = ['', 'العبلي بيه', 'يدك عليه أدوغ', 'اجري نيكمك', 'نيكمك لدوغ', 'انبح'], CLEAN = [5];
const G24 = x => `<svg viewBox="0 0 24 24">${x}</svg>`, GI = {
  say: G24('<path d="M4 5h16v11h-9l-4.500 4V16H4z"/><path d="M8 9h8M8 12h5"/>'), shirt: G24('<path d="m8.500 4-5 3 2 4 2-1v10h9V10l2 1 2-4-5-3c-1.500 2-5.500 2-7 0z"/>'),
  hair: G24('<circle cx="9.500" cy="11" r="5"/><path d="M4.700 9.500C5 5 11 3.500 14 7c3 .3 6.500 2.500 6.500 7.500-2.500-.3-4.500-2-5-4.500M8 11.500h.1M10.500 14.500c-.8.5-1.700.5-2.500 0"/>'),
  axe: G24('<path d="M5 21 15.500 6.500"/><path d="M11.500 5.500c1.500-2.500 4-3.300 6.500-2.500l-.5 3 3.500 2.500c-.3 3-2 4.800-4.800 5.200-.2-2.800-2-6-4.700-8.200z"/>'), rope: G24('<ellipse cx="12" cy="8.500" rx="7.500" ry="4.500"/><path d="M4.500 8.500v3c0 2.500 3.400 4.500 7.500 4.500s7.500-2 7.500-4.500v-3M9 12.800v3.500M15 12.800v3.500M17 14.500c2 2 1 4.500-1.500 5.500"/>'),
  hand: G24('<path d="M7 11V7.500a1.600 1.600 0 0 1 3.200 0V10m0-3.500a1.600 1.600 0 0 1 3.200 0V10m0-2.800a1.600 1.600 0 0 1 3.200 0V11m0-1.500a1.500 1.500 0 0 1 3 0v4.200c0 3.600-2.300 6.300-6 6.300-2.800 0-4.300-1-5.400-3L5 12.800c-.8-1.500 1-2.800 2-1.500z"/>'),
  turbo: G24('<path d="M12.500 2.500c.6 4-4.700 5.800-4.700 11a5.200 5.200 0 0 0 10.400.2c0-2.500-1.200-4.200-2.300-5.500-.3 1.500-1 2.300-1.900 2.700.5-3-.2-6.300-1.500-8.400z"/><path d="M12.800 20.500c-1.800-.6-2.300-2.700-.8-4.900 1.700 1.500 2.400 3.200.8 4.900z"/>'), water: G24('<path d="M9.500 2.500h5v3l1.500 2.500v11.500a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l1.500-2.500z"/><path d="M8 12.500c1.500-1 2.500 1 4 0s2.500-1 4 0M8 17h8"/>'), pouch: G24('<path d="M3 8h18M6 8v9a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V8M10 8v3h4V8"/>'),
  dance: G24('<circle cx="13" cy="4" r="2"/><path d="M12.500 8 11 13.500l4 2.500.5 5M11 13.500 7.500 17l-4 .5M12.500 8l4.500 1.500L20 6M12.500 8 8 8.500 5.500 5"/>'),
};
const BTN = ['hold', 'say'], PLACE = { hold: [1.7, 7.4], say: [4.2, 5.3] };                    // place on the arc, size

Object.assign(UI.prototype, {
  // six places on the arc, measured from the lower corner
  actInit() {
    const R = 18.6, cx = 7.2, cy = 6.6; this.spotAt = i => { const a = (175 - i * 19) * Math.PI / 180; return [cx - R * Math.cos(a), cy + R * Math.sin(a)]; }; this.slot = [0, 1, 2, 3, 4].map(this.spotAt); const box = document.createElement('div'); box.id = 'acts'; $('#touch').appendChild(box); this.box = box; this.menu = null; this.arc();
    const go = e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); this.app.input.touchUsed = true; buzz(8); this.fire(b.dataset.k); }; box.addEventListener('pointerdown', go);
    addEventListener('keydown', e => { if (e.repeat || e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; const G = this.app.game; if (G.phase !== 'race' || G.paused) return; const n = { KeyF: 'hold', KeyG: 'hold' }[e.code]; if (n) return this.act(n); const s = { F1: 1, F2: 2, F3: 3, F4: 4, F5: 5, Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5 }[e.code]; if (s) { e.preventDefault(); this.phrase(s); } });
  },
  arc(k) {
    this.menu = k || null; clearTimeout(this.at); if (k) this.at = setTimeout(() => this.arc(), 3200); this.box.className = k ? 'say' : '';
    this.box.innerHTML = k ? [1, 2, 3, 4, 5].map(q => { const [x, y] = this.slot[q - 1]; return `<button class="ph" data-k="${q}" dir="rtl" lang="ar" style="--x:${(x - 2.6).toFixed(2)}rem;bottom:${(y - 1.9).toFixed(2)}rem">${SAY[q]}</button>`; }).join('') : BTN.map(q => { const [i, z] = PLACE[q], [x, y] = this.spotAt(i); return `<button data-k="${q}" class="${q}" style="--x:${(x - z / 2).toFixed(2)}rem;bottom:${(y - z / 2).toFixed(2)}rem;width:${z}rem;height:${z}rem"><i></i><em></em><span></span></button>`; }).join('');
    this.chips = Object.fromEntries([...this.box.children].map(b => [b.dataset.k, b])); this.chipC = {}; if (!k) { this.face('hold', 'hand', 'Hold'); this.face('say', 'say', 'Say'); }
  },
  face(k, icon, name) { const b = this.chips[k]; if (!b || b.f === icon) return; b.f = icon; b.children[1].innerHTML = GI[icon]; b.children[2].textContent = name; },
  fire(k) { if (this.menu) { this.phrase(+k); this.arc(); } else if (k === 'say') this.arc('say'); else this.act(k); },
  act() {
    const G = this.app.game, P = G.player; if (G.phase !== 'race') return; if (P.held) { G.lt.act = AI_.use; return; }        // held: the button is a tug
    if (!this.near && Fight.can(P, AI_.dance)) { G.lt.act = AI_.dance; return; }
    if (G.time < FIGHT_FROM) return this.toast('Not in the first seconds'); const A = this.hairN ? AI_.hair : AI_.shirt; if (!Fight.can(P, A)) { if (P.state === 'run' && !P.act && P.cdG > .4) this.toast(`Hold: ${Math.ceil(P.cdG)} s`); return; } this.hairN = !this.hairN; G.lt.act = A;
  },
  // what he took on the way works by itself: turbo and water at once, the axe when he comes up behind somebody, the rope when somebody runs ahead of him
  auto(G) {
    const P = G.player; if (G.phase !== 'race' || G.lt.act || P.held || P.state !== 'run') return 0; if (Fight.can(P, AI_.use)) return P.sliding ? 0 : AI_.use; const A = P.item === 1 ? AI_.axe : P.item === 2 ? AI_.rope : 0; if (!A || G.time < FIGHT_FROM + .2 || !Fight.can(P, A)) return 0;
    for (const o of G.racers) { if (o === P || o.state !== 'run' || o.finT != null || o.prot > 0 || o.held || P.team != null && P.team === o.team) continue; const dx = o.c[0] - P.c[0], dz = o.c[2] - P.c[2], x = Math.sin(P.yaw), z = Math.cos(P.yaw), f = dx * x + dz * z, s = Math.abs(dx * z - dz * x); if (Math.abs(o.c[1] - P.c[1]) < 1.2 && (A === AI_.axe ? f > .5 && f < 2 && s < .8 : f > 3 && f < 11 && s < f * .22)) return A; } return 0;
  },
  // a phrase: his own voice, a bubble over his head, on everybody's phone
  phrase(k) { const G = this.app.game, t = performance.now(); if (!G.racing || t < (this.sayT || 0)) return; if (this.cleanRoom() && !CLEAN.includes(k)) return this.toast('Clean phrases only in this room'); this.sayT = t + 1600; if (G.net) Net.send({ t: 'say', k }); else G.fxq.push({ t: 'say', a: G.player.id, k }); },
  cleanRoom() { return !!(this.app.game.net && Net.room && Net.room.clean); },
  // cooldown rings, what is possible right now, and the prompt while somebody has hold of you
  actHud(G) {
    const P = G.player, touch = this.app.input.touchUsed, run = G.phase === 'race' && P.finT == null; if (this.menu && !run) this.arc(); const C = this.chips; let near = false;
    if (run && G.time > FIGHT_FROM) for (const r of G.racers) { if (r === P || r.state !== 'run' || r.prot > 0 || r.finT != null) continue; const dx = r.c[0] - P.c[0], dz = r.c[2] - P.c[2], f = dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw), s = Math.abs(dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)); if (f > -.1 && f < 2.2 && s < .95) near = true; } this.near = near;
    const set = (k, on, ring, hot) => { const b = C[k]; if (!b) return; const c = `${on ? 1 : 0}|${Math.round(ring * 40)}|${hot ? 1 : 0}`; if (this.chipC[k] === c) return; this.chipC[k] = c; b.classList.toggle('off', !on); b.classList.toggle('hot', !!hot); b.firstChild.style.background = ring > .01 ? `conic-gradient(var(--sign) ${(1 - ring) * 360}deg,rgba(255,255,255,.16) 0)` : ''; };
    const d = run && Fight.can(P, AI_.dance), dn = d && !near; if (!this.menu) { const g = Math.min(1, P.cdG / ACTS[2].cd); this.face('hold', dn ? 'dance' : 'hand', dn ? 'Dance' : 'Hold'); set('hold', run, dn ? 0 : g, dn || near && g <= 0); set('say', run, 0, false); }
    else for (const k of [1, 2, 3, 4, 5]) if (C[k]) C[k].classList.toggle('off', this.cleanRoom() && !CLEAN.includes(k));
    if (this.dC !== d) { this.dC = d; if (d) { buzz([15, 40, 15]); this.toast(touch ? 'Musicians! The Hold button dances here' : 'Musicians! Press F to dance'); } }
    const h = run && P.held > 0, w = h ? `<b>${esc(this.warnT || 'Somebody has hold of you')}</b><div><i style="width:${Math.min(100, P.esc * 100) | 0}%"></i></div>${touch ? 'Tap Jump fast' : 'Tap Space fast'}` : run && this.warnT ? `<b>${esc(this.warnT)}</b>` : ''; this.set('esc', w); if (this.heldC !== h) { this.heldC = h; $('#hud').classList.toggle('held', h); }
    const bl = clamp(P.blind / 1.2, 0, 1), tb = P.turbo > 0 ? Math.min(1, P.turbo * 1.6) : 0; if (this.blC !== bl) { this.blC = bl; $('#blind').style.opacity = bl; } if (this.tbC !== tb) { this.tbC = tb; $('#rush').style.opacity = tb * .8; }
  },
});
// controller: Y holds or dances
{ const ap = Input.prototype.apply; Input.prototype.apply = function (r, G) { ap.call(this, r, G); const U = G && G.ui; if (!U || !U.act) return; let p = null; try { p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(q => q && q.connected); } catch (e) { /* none */ } const k = !!(p && p.buttons[3] && p.buttons[3].pressed); if (k && !this.gk) U.act(); this.gk = k; }; }

Object.assign(Game.prototype, {
  speak(r, k) { if (!r || !SAY[k] || Save.d.set.say === 0 && r !== this.player) return; if (this.net && Net.room && Net.room.clean && !CLEAN.includes(k)) return; r.sayT = 1.9; this.audio && this.audio.say(k, voiceId(r.look), r.c); this.ui && this.ui.bubble(r, SAY[k]); },
});
Object.assign(UI.prototype, {
  bubble(r, t) { const e = document.createElement('span'); e.className = 'bub' + (r === this.app.game.player ? ' mine' : ''); e.dir = 'rtl'; e.lang = 'ar'; e.textContent = t; (this.bubs = this.bubs || []).filter(b => b.r === r).forEach(b => b.e.remove()); this.bubs = this.bubs.filter(b => b.r !== r); $('#tags').appendChild(e); this.bubs.push({ r, e, t: 2.3 }); },
  bubbles(G, dt) { const B = this.bubs; if (!B || !B.length || !this.app.R.C) return; const m = this.app.R.C.vp, q = $('#root'), w = q.clientWidth, h = q.clientHeight; for (const b of B) { b.t -= dt; const r = b.r, x = r.c[0], y = r.c[1] + (r.state === 'fall' ? .8 : 1.22), z = r.c[2], k = m[3] * x + m[7] * y + m[11] * z + m[15], sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / k, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / k; if (b.t <= 0 || !G.racers.includes(r)) { b.e.remove(); continue; } const on = k > .5 && k < 45; b.e.style.opacity = on ? Math.min(1, b.t * 3) : 0; if (on) b.e.style.transform = `translate(${(clamp(sx * .5 + .5, .08, .92) * w).toFixed(1)}px,${(clamp(.5 - sy * .5, .16, .9) * h).toFixed(1)}px) translate(-50%,-112%) scale(${clamp(7 / k, .62, 1.05).toFixed(2)})`; } this.bubs = B.filter(b => b.t > 0 && b.e.isConnected); },
});
