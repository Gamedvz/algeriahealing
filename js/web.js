'use strict';
// WEB APP: only in a browser, never in the Android app. Installing, playing without a connection, full screen, and whether this address also runs the server
const WebApp = {
  ask: null, on: /^https?:$/.test(location.protocol), get installed() { return matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone === true; },
  start() {
    if (!this.on) return; { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l); }
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { /* private window: works without */ });
    const home = () => { try { if (app.ui.cur === 'home') app.ui.do_home(); } catch (e) { /* still loading */ } };
    document.addEventListener('fullscreenchange', home); addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.ask = e; home(); }); addEventListener('appinstalled', () => { this.ask = null; home(); });
    // a plain web host has the game but no race server: then nothing is filled in under Play online
    fetch('status').then(r => r.ok ? r.json() : null).then(d => { Net.alone = !(d && d.ok); }).catch(() => { Net.alone = navigator.onLine !== false; });
    // phones: the first tap on the game hides the browser bars
    if (matchMedia('(pointer: coarse)').matches && !this.installed) addEventListener('pointerup', () => { if (!document.fullscreenElement && !this.fs) { this.fs = 1; this.full(true); } });
  },
  full(on) { const e = document.documentElement; if (!on) return document.exitFullscreen && document.exitFullscreen().catch(() => {}); if (e.requestFullscreen) e.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { /* not allowed here */ }); },
  install() { const e = this.ask; if (!e) return; this.ask = null; e.prompt(); },
};
window.WebApp = WebApp; WebApp.start();
