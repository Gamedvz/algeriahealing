// Live counter, and automatic sharpness: drops resolution before it drops frames.
export class Stats {
  constructor(renderer, box) { this.r = renderer; this.box = box; this.n = 0; this.t = 0; this.fps = 0; this.worst = 0; this.good = 0; this.max = Math.min(devicePixelRatio || 1, 1.75); this.dpr = this.max; renderer.info.autoReset = false; this.auto = true; }
  frame(dt, extra) {
    this.n++; this.t += dt; this.worst = Math.max(this.worst, dt); const i = this.r.info.render; this.calls = i.calls; this.tris = i.triangles; this.r.info.reset();
    if (this.t < .5) return;
    this.fps = this.n / this.t; const w = this.worst * 1000; this.n = 0; this.t = 0; this.worst = 0;
    const v = { FPS: this.fps.toFixed(0), 'Slowest frame': `${w.toFixed(0)} ms`, 'Draw calls': this.calls, Triangles: `${(this.tris / 1000).toFixed(0)}k`, 'Plants and trees': extra.shown, Textures: this.r.info.memory.textures, Sharpness: `${this.dpr.toFixed(2)}x` };
    for (const k in v) { let e = this.box.querySelector(`[data-k="${k}"]`); if (!e) { const d = document.createElement('div'); const a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.dataset.k = k; d.append(a, b); this.box.append(d); e = b; } e.textContent = v[k]; }
    if (!this.auto || document.hidden) return;
    if (this.fps < 50 && this.dpr > .7) { this.good = 0; this._set(this.dpr - .15); } else if (this.fps > 57) { if (++this.good > 16 && this.dpr < this.max) { this.good = 0; this._set(this.dpr + .1); } } else this.good = 0;
  }
  _set(v) { this.dpr = Math.max(.7, Math.min(this.max, v)); this.dirty = true; }
  // resizing clears the picture, so it happens just before a draw, never after
  before() { if (this.dirty) { this.dirty = false; this.r.setPixelRatio(this.dpr); } }
}
