'use strict';
// Every texture in the game is generated here at start-up. No image files are used.
const Textures = {
  // Ground detail: R = height, G = tone variation, B/A = tangent normal xy
  ground(size) {
    const S = size, layers = [];
    const pack = (hgt, tone, strength) => {
      const d = new Uint8Array(S * S * 4);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = y * S + x, l = hgt[y * S + (x + S - 1) % S], r = hgt[y * S + (x + 1) % S], u = hgt[((y + S - 1) % S) * S + x], w = hgt[((y + 1) % S) * S + x];
        d[i * 4] = clamp(hgt[i], 0, 1) * 255; d[i * 4 + 1] = clamp(tone[i], 0, 1) * 255;
        d[i * 4 + 2] = clamp((l - r) * strength * .5 + .5, 0, 1) * 255; d[i * 4 + 3] = clamp((u - w) * strength * .5 + .5, 0, 1) * 255;
      }
      layers.push(d);
    };
    const fb = (x, y, f, o) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * noise2(x * f, y * f, f); f *= 2; a *= .5; } return s; };
    const rnd = RNG(77);
    // pebbles: stamp many small domes, keep the highest
    const stones = (hgt, tone, n, r0, r1, amp) => {
      for (let k = 0; k < n; k++) {
        const cx = rnd() * S, cy = rnd() * S, r = lerp(r0, r1, rnd() ** 3) * S / 512, el = rnd.r(.6, 1), an = rnd() * TAU, ca = Math.cos(an), sa = Math.sin(an), tn = rnd(), R = Math.ceil(r / el) + 1, hh = amp * r / (r1 * S / 512);
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
          const u = (x * ca + y * sa) / r, v = (y * ca - x * sa) / r / el, q = u * u + v * v;
          if (q < 1) { const i = ((cy + y + S | 0) % S) * S + ((cx + x + S | 0) % S), h = .32 + hh * Math.pow(1 - q, .45); if (h > hgt[i]) { hgt[i] = h; tone[i] = lerp(.35, 1, tn); } }
        }
      }
    };
    const A = () => [new Float32Array(S * S), new Float32Array(S * S)];
    // 0: packed dirt with gravel
    let [h, t] = A();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, n = fb(x / S, y / S, 8, 6); { const cl = Math.abs(fb(x / S + .3, y / S, 32, 3)); h[i] = .34 + n * .30 + cl * .22 + (rnd() - .5) * .07; t[i] = .46 + n * .75 - cl * .25 + (rnd() - .5) * .16; } }
    stones(h, t, 1500, 1.1, 3.2, .16); stones(h, t, 210, 2.2, 7, .34); pack(h, t, 4.2);
    // 1: grass and forest floor, drawn as thousands of short strokes
    [h, t] = A();
    for (let i = 0; i < S * S; i++) { h[i] = .12; t[i] = .12; }
    for (let k = 0; k < 15000; k++) {
      let x = rnd() * S, y = rnd() * S; const a = rnd() * TAU, L = rnd.r(8, 26) * S / 512, dx = Math.cos(a), dy = Math.sin(a), top = rnd.r(.35, 1), tn = rnd.r(.25, 1), cv = rnd.r(-.05, .05);
      for (let q = 0; q < L; q++) {
        x += dx + cv * q * .3; y += dy; const w = q < L * .7 ? 1 : 0, hh = top * (.4 + .6 * Math.sin(q / L * Math.PI));
        for (let o = 0; o <= w; o++) { const i = ((y + S * 4 | 0) % S) * S + ((x + o + S * 4 | 0) % S); if (hh > h[i]) { h[i] = hh; t[i] = tn * (.55 + .45 * q / L); } }
      }
    }
    pack(h, t, 2.2);
    // 2: fractured rock: tilted facets split by cracks, two sizes, plus fine grain
    [h, t] = A(); const facet = (N, sd) => { const r = RNG(sd), c = Array.from({ length: N * N }, () => [r(), r(), r.r(-1, 1), r.r(-1, 1), r()]); return (u, v) => { const x = u * N, y = v * N, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, k = null, kx = 0, ky = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const o = c[((Y + q + N * 4) % N) * N + (X + p + N * 4) % N], dx = X + p + o[0] - x, dy = (Y + q + o[1] - y) * 1.5, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; k = o; kx = dx; ky = dy; } else if (d < b) b = d; } return [clamp(k[4] * .55 + .25 + (kx * k[2] + ky * k[3]) * .38, 0, 1), Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 7), k[4]]; }; }, fa = facet(5, 31), fc = facet(17, 47);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, wx = fb(u, v, 8, 4) * .035, wy = fb(v, u, 8, 4) * .035, A1 = fa(u + wx + 1, v + wy + 1), B1 = fc(u + wx * .6 + 1, v + wy * .6 + 1), gr = fb(u, v, 32, 4);
      h[i] = clamp((A1[0] * .62 + B1[0] * .30 + gr * .22) * (.72 + .28 * A1[1]) * (.86 + .14 * B1[1]), 0, 1); t[i] = clamp(.34 + A1[2] * .16 + B1[2] * .12 + gr * .5 + fb(u, v, 4, 3) * .35, 0, 1) * (.75 + .25 * A1[1]);
    }
    pack(h, t, 4.5);
    // 3: wind-packed snow or sand
    [h, t] = A();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, w = fb(u, v, 4, 4);
      h[i] = .5 + .2 * Math.sin((v * 14 + w * 2.6) * TAU) * (.6 + w) + fb(u, v, 32, 3) * .3; t[i] = .6 + w * .5 + (rnd() - .5) * .1;
    }
    pack(h, t, 3.2);
    return GLX.texArray(S, layers, gl.REPEAT);
  },

  // Cut-out foliage cards
  foliage(S) {
    const rnd = RNG(4242), layers = [];
    const mk = draw => {
      const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
      g.scale(S / 256, S / 256); g.lineCap = 'round'; draw(g);
      const d = g.getImageData(0, 0, S, S).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      n = n || 1; r /= n; gg /= n; b /= n;
      const o = new Uint8Array(d.length);
      for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] > 60 ? 1 : 0; o[i] = k ? d[i] : r * .8; o[i + 1] = k ? d[i + 1] : gg * .8; o[i + 2] = k ? d[i + 2] : b * .8; o[i + 3] = d[i + 3]; }
      layers.push(o);
    };
    const line = (g, x, y, a, l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
    // 0: spruce bough, stem at the bottom centre, tip at the top
    mk(g => {
      const sprig = (x, y, a, l, d) => {
        const n = Math.ceil(l / 2.1);
        for (let i = 0; i < n; i++) {
          const t = i / n, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t, nl = (d ? 15 : 17) * (1 - t * .45);
          for (const s of [-1, 1]) { const v = rnd.r(.55, 1.12); line(g, px, py, a + s * rnd.r(.5, 1.05), nl * rnd.r(.7, 1.1), 1.9, `rgb(${62 * v | 0},${79 * v | 0},${52 * v | 0})`); }
        }
        line(g, x, y, a, l * .9, d ? 1.6 : 3.4, '#4a3a2a');
      };
      for (let i = 0; i < 13; i++) { const t = i / 13, y = 250 - t * 200, l = 108 * Math.pow(1 - t, .75) * rnd.r(.8, 1.05) + 14; for (const s of [-1, 1]) sprig(128, y, -Math.PI / 2 + s * rnd.r(.85, 1.1), l, 1); }
      sprig(128, 252, -Math.PI / 2, 236, 0);
    });
    // 1: grass tuft
    mk(g => {
      for (let i = 0; i < 210; i++) {
        const x = 128 + rnd.r(-104, 104), l = rnd.r(70, 238) * (1 - Math.abs(x - 128) / 190), b = rnd.r(-60, 60), v = rnd.r(.6, 1.2);
        const gr = g.createLinearGradient(0, 256, 0, 256 - l); gr.addColorStop(0, `rgb(${44 * v | 0},${46 * v | 0},${26 * v | 0})`); gr.addColorStop(1, `rgb(${140 * v | 0},${136 * v | 0},${84 * v | 0})`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - 1.6, 256); g.quadraticCurveTo(x + b * .2, 256 - l * .6, x + b, 256 - l); g.quadraticCurveTo(x + b * .3 + 2.4, 256 - l * .55, x + 2.2, 256); g.fill();
      }
    });
    // 2: broadleaf / larch cluster: sprays of leaves on twigs, with sky between them
    mk(g => {
      const leaf = (x, y, a, l, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${100 * v | 0},${108 * v | 0},${52 * v | 0})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * .42, l, 0); g.quadraticCurveTo(l * .5, l * .42, 0, 0); g.fill(); g.restore(); };
      for (let k = 0; k < 15; k++) { const a = -Math.PI / 2 + lerp(-2.0, 2.0, k / 14) + rnd.r(-.12, .12), L = rnd.r(92, 124); let x = 128, y = 150, b = a; for (let i = 0; i < 15; i++) { const nx = x + Math.cos(b) * L / 15, ny = y + Math.sin(b) * L / 15; line(g, x, y, b, L / 15, 1.8, '#4a3826'); x = nx; y = ny; b += rnd.r(-.09, .09); if (i > 1) for (const s of [-1, 1]) for (let q = 0; q < 2; q++) leaf(x, y, b + s * rnd.r(.4, 1.3), rnd.r(13, 21), rnd.r(.55, .82) + .42 * i / 15); } }
      for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 60; leaf(128 + Math.cos(a) * r, 142 + Math.sin(a) * r, rnd() * TAU, rnd.r(13, 20), rnd.r(.5, .8)); }
    });
    // 3: dry desert shrub
    mk(g => {
      const br = (x, y, a, l, w) => { const v = rnd.r(.7, 1.15); line(g, x, y, a, l, w, `rgb(${128 * v | 0},${108 * v | 0},${76 * v | 0})`); if (w > .9) for (let i = 0; i < 4; i++) br(x + Math.cos(a) * l * rnd.r(.5, 1), y + Math.sin(a) * l * rnd.r(.5, 1), a + rnd.r(-.8, .8), l * .62, w * .66); };
      for (let i = 0; i < 9; i++) br(128 + rnd.r(-14, 14), 254, -Math.PI / 2 + rnd.r(-1, 1), rnd.r(60, 90), 3.6);
      for (let i = 0; i < 480; i++) { const a = rnd.r(-Math.PI, 0), r = rnd.r(40, 190), v = rnd.r(.7, 1.1); g.fillStyle = `rgb(${112 * v | 0},${106 * v | 0},${74 * v | 0})`; g.beginPath(); g.ellipse(128 + Math.cos(a) * r * .62, 240 + Math.sin(a) * r, 4.4, 2.4, rnd() * 3, 0, TAU); g.fill(); }
    });
    // 4: fern
    mk(g => {
      for (let k = 0; k < 8; k++) {
        const a0 = -Math.PI / 2 + lerp(-1.25, 1.25, k / 7) + rnd.r(-.08, .08); let x = 128, y = 254, a = a0;
        for (let i = 0; i < 46; i++) { x += Math.cos(a) * 4.5; y += Math.sin(a) * 4.5; a += (a0 > -Math.PI / 2 ? 1 : -1) * .014; const w = 21 * Math.sin((i + 5) / 51 * Math.PI) * rnd.r(.85, 1.1), v = rnd.r(.65, 1.15); for (const s of [-1, 1]) line(g, x, y, a + s * 1.05, w, 1.9, `rgb(${76 * v | 0},${92 * v | 0},${50 * v | 0})`); }
      }
    });
    const blades = (g, n, h0, h1, lo, hi, wd) => { for (let i = 0; i < n; i++) { const x = 128 + rnd.r(-112, 112), l = rnd.r(h0, h1) * (1 - Math.abs(x - 128) / 260), b = rnd.r(-46, 46), v = rnd.r(.65, 1.2), gr = g.createLinearGradient(0, 256, 0, 256 - l); gr.addColorStop(0, `rgb(${lo.map(c => c * v | 0)})`); gr.addColorStop(1, `rgb(${hi.map(c => c * v | 0)})`); g.fillStyle = gr; g.beginPath(); g.moveTo(x - wd, 256); g.quadraticCurveTo(x + b * .2, 256 - l * .6, x + b, 256 - l); g.quadraticCurveTo(x + b * .3 + wd * 1.3, 256 - l * .55, x + wd, 256); g.fill(); } };
    // 5: meadow flowers in grass
    mk(g => { blades(g, 120, 60, 170, [40, 52, 20], [112, 132, 58], 1.5); const cols = [['#f4f1e6', '#e8b93a'], ['#f0c22e', '#b8841a'], ['#a878d0', '#5e3a8c'], ['#e4577e', '#8c2a48'], ['#f4f1e6', '#e8b93a']]; for (let i = 0; i < 34; i++) { const x = 128 + rnd.r(-104, 104), y = rnd.r(28, 170), [c, e] = cols[i % 5], R = rnd.r(7.5, 12); g.strokeStyle = '#56702c'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x + rnd.r(-8, 8), 256); g.quadraticCurveTo(x + rnd.r(-10, 10), (y + 256) / 2, x, y); g.stroke(); g.fillStyle = c; for (let q = 0; q < 6; q++) { const a = q / 6 * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * R * .55, y + Math.sin(a) * R * .42, R * .5, R * .34, a, 0, TAU); g.fill(); } g.fillStyle = e; g.beginPath(); g.arc(x, y, R * .3, 0, TAU); g.fill(); } });
    // 6: tall grass with seed heads
    mk(g => { blades(g, 170, 110, 225, [42, 54, 22], [132, 142, 66], 1.6); for (let i = 0; i < 26; i++) { const x = 128 + rnd.r(-100, 100), y = rnd.r(8, 70), b = rnd.r(-14, 14); g.strokeStyle = '#8c8a48'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 130, x + b, y); g.stroke(); g.fillStyle = '#b8a860'; for (let q = 0; q < 9; q++) { g.beginPath(); g.ellipse(x + b + rnd.r(-3, 3), y + q * 4, 3.4, 1.7, .9 * (q & 1 ? 1 : -1), 0, TAU); g.fill(); } } });
    return GLX.texArray(S, layers, gl.CLAMP_TO_EDGE);
  },
};
