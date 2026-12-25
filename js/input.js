'use strict';
// Touch, keyboard and gamepad, merged into one set of commands for the runner.
class Input {
  constructor() {
    this.k = {}; this.b = {}; this.pad = { on: false, x: 0, y: 0 }; this.rot = false; this.gpPrev = {}; this.on = {}; this.g = { x: 0, y: 0 }; this.was = false; this.mode = '';
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ShiftLeft: 'u', ShiftRight: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'jump', KeyK: 'jump', KeyX: 'slide', KeyL: 'slide', ControlLeft: 'slide', KeyQ: 'dl', KeyE: 'dr' };
    addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (map[e.code]) { this.k[map[e.code]] = true; this.touchUsed = false; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); } if (!e.repeat) { if (e.code === 'Escape' || e.code === 'KeyP') this.fire('pause'); if (e.code === 'KeyV') this.fire('cam'); if (e.code === 'KeyR') this.fire('reset'); if (e.code === 'Enter' || e.code === 'Space') this.fire('ok'); } });
    addEventListener('keyup', e => { if (map[e.code]) this.k[map[e.code]] = false; }); addEventListener('blur', () => { this.k = {}; this.b = {}; this.pad.on = false; this.pad.x = this.pad.y = 0; });
  }
  fire(n) { this.on[n] && this.on[n](); }
  // screen delta to game delta when the game is shown rotated on a portrait phone
  local(dx, dy) { return this.rot ? [dy, -dx] : [dx, dy]; }
  bindPad(el, knob) {
    let id = null; const mv = e => { const r = el.getBoundingClientRect(), [x, y] = this.local(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)), R = Math.min(r.width, r.height) * .36, l = Math.hypot(x, y) || 1, k = Math.min(1, l / R) / l; this.pad.x = x * k; this.pad.y = y * k; knob.style.transform = `translate(${this.pad.x * 4.6}rem,${this.pad.y * 4.6}rem)`; el.classList.toggle('up', this.pad.y < -.62); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* already gone */ } this.pad.on = true; this.touchUsed = true; el.classList.add('on'); mv(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
    const up = e => { if (e.pointerId !== id) return; id = null; this.pad.on = false; this.pad.x = this.pad.y = 0; knob.style.transform = ''; el.classList.remove('on', 'up'); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  bindBtn(el, name) { const s = v => e => { e.preventDefault(); this.b[name] = v; this.touchUsed = true; if (v && !el.classList.contains('on')) buzz(8); el.classList.toggle('on', v); if (v) try { el.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } }; el.addEventListener('pointerdown', s(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, s(false)); }
  poll() {
    const g = this.g = { x: 0, y: 0 }; let p = null; try { for (const q of (navigator.getGamepads ? navigator.getGamepads() : [])) if (q && q.connected) { p = q; break; } } catch (e) { /* not available in this frame */ } if (!p) return;
    const ax = i => Math.abs(p.axes[i] || 0) > .16 ? p.axes[i] : 0, bt = i => !!(p.buttons[i] && p.buttons[i].pressed); g.x = ax(0) || (bt(14) ? -1 : bt(15) ? 1 : 0); g.y = ax(1) || (bt(12) ? -1 : bt(13) ? 1 : 0); if (bt(7)) g.y = -1; if (bt(6)) g.y = 1; g.jump = bt(0); g.slide = bt(1) || bt(2); g.dl = bt(4); g.dr = bt(5);
    for (const [i, n] of [[9, 'pause'], [8, 'cam'], [0, 'ok']]) { const v = bt(i); if (v && !this.gpPrev[i]) this.fire(n); this.gpPrev[i] = v; } if (Math.abs(g.x) > .3 || g.jump) this.touchUsed = false;
  }
  anyPress() { this.poll(); const k = this.k, b = this.b, g = this.g; return !!(k.u || k.jump || b.jump || b.slide || g.jump || g.y < -.6 || this.pad.on && this.pad.y < -.5); }
  apply(r) {
    this.poll(); const k = this.k, b = this.b, g = this.g, I = r.inp, S = Save.d.set, T = r.track, jump = !!(k.jump || b.jump || g.jump), sl = !!(k.slide || b.slide || g.slide), kx = (k.r ? 1 : 0) - (k.l ? 1 : 0), ky = (k.d ? 1 : 0) - (k.u ? 1 : 0), px = this.pad.x, x = clamp(kx + g.x + Math.sign(px) * Math.pow(Math.abs(px), 1.35), -1, 1), y = clamp(ky + g.y + this.pad.y, -1, 1);
    // light steering help: follows the trail when hands are off, trims overshoot when they are on
    let steer = x; if (S.help && r.state === 'run' && r.ground) { const hp = S.help > 1 ? 1.7 : 1, inf = T.info(r.c[0], r.c[2]), z = r.c[2] + (2 + r.speed * .6) * T.at(T.C, r.c[2]), s = inf.br ? T.bS(inf.br, z) : T.at(T.S, Math.min(z, T.len + 50)), e = wrapPi(Math.atan2(s, 1) - r.yaw), a = clamp(-(e * 1.5 - r.yr * .10), -.75, .75); steer = clamp(x + a * Math.min(1, (Math.abs(x) < .12 ? .80 : .22) * hp) + (Math.abs(inf.n) > inf.w * .75 && Math.abs(x) < .3 ? clamp(inf.n / inf.w, -1, 1) * .26 * hp : 0), -1, 1); }
    // the stick is a throttle: how far it is pushed is how fast he runs, sideways included. Nothing touched means nothing done
    const sx = Math.abs(px) + Math.abs(g.x), m = Math.max(ky < 0 || g.y < 0 ? Math.max(-ky, -g.y) : 0, this.pad.y < .35 ? Math.hypot(px, this.pad.y) : 0, g.y < .35 ? Math.hypot(g.x, g.y) : 0), t = clamp((m - .16) / .62, 0, 1);
    I.steer = m > .1 || sx > .1 || kx || r.speed > .6 ? steer : 0; I.push = y > .5 && y > Math.abs(x) * .8 ? -clamp((y - .3) / .6, .35, 1) : t > 0 ? Math.max(.22, t) : 0; I.jump = jump;
    // one button, two moves: with the stick to the side it dodges, otherwise it slides (or tucks for a roll in the air)
    const edge = sl && !this.was; this.was = sl; if (edge) { this.mode = r.state === 'run' && r.ground && !r.sliding && Math.abs(x) > .55 ? 'dodge' : 'slide'; if (this.mode === 'dodge') I.dodge = x > 0 ? 1 : -1; } I.slide = sl && this.mode === 'slide' || sl && r.state !== 'run';
    if (k.dl || g.dl || k.dr || g.dr) { if (!this.dq) I.dodge = k.dl || g.dl ? -1 : 1; this.dq = true; } else this.dq = false;
  }
}
