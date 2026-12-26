// One loader for everything. Reads .glb (meshopt), WebP and KTX2, and counts real bytes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export class Assets {
  constructor(renderer, base = 'assets/') {
    this.base = base; this.renderer = renderer; this.bytes = {};
    this.ktx2 = null;
    this.gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  }
  // The KTX2 decoder is only fetched if an asset needs it. Put three's
  // examples/jsm/libs/basis/ files in assets/basis/ to switch it on.
  useKTX2() {
    if (!this.ktx2) {
      this.ktx2 = new KTX2Loader().setTranscoderPath(this.base + 'basis/').detectSupport(this.renderer);
      this.gltf.setKTX2Loader(this.ktx2);
    }
    return this.ktx2;
  }
  // online copy: one download per map (pack.bin, listed in pack.json); each file is handed over as soon as its bytes are in
  async unpack() {
    const index = await fetch(this.base + 'pack.json').then(r => { if (!r.ok) throw new Error(`Could not load the map files (${r.status})`); return r.json(); }), wait = {};
    for (const f in index) { wait[f] = {}; wait[f].done = new Promise((ok, no) => Object.assign(wait[f], { ok, no })); wait[f].done.catch(() => {}); }
    (async () => { try {
      const r = await fetch(this.base + 'pack.bin'); if (!r.ok) throw new Error(`Could not load the map files (${r.status})`);
      const all = new Uint8Array(Object.values(index).reduce((n, [o, l]) => Math.max(n, o + l), 0)), left = Object.entries(index).sort((a, b) => a[1][0] - b[1][0]); let n = 0;
      const hand = () => { while (left.length && left[0][1][0] + left[0][1][1] <= n) { const [f, [o, l]] = left.shift(); wait[f].ok(all.slice(o, o + l).buffer); } };
      if (r.body) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; all.set(value, n); n += value.length; hand(); } } else { const b = new Uint8Array(await r.arrayBuffer()); all.set(b); n = b.length; hand(); }
      if (left.length) throw new Error('The map download stopped early');
    } catch (e) { for (const f in wait) wait[f].no(e); } })();
    return wait;
  }
  async fetch(path, onBytes) {
    if (!this.base.includes('/maps/')) return this.fetchOne(path, onBytes); const w = (await (this.pack ||= this.unpack()))[path]; if (!w) throw new Error(`Could not load ${path}`);
    const b = await w.done; onBytes?.(b.byteLength); return b;
  }
  async fetchOne(path, onBytes) {
    const r = await fetch(this.base + path);
    if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
    if (!r.body) { const b = await r.arrayBuffer(); onBytes?.(b.byteLength); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(value.length); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  }
  async model(path, onBytes) {
    const b = await this.fetch(path, onBytes);
    return this.gltf.parseAsync(b, this.base + path.replace(/[^/]*$/, ''));
  }
  async texture(path, { srgb = false, repeat = false, flipY = false, aniso = 4 } = {}, onBytes) {
    let t;
    if (path.endsWith('.ktx2')) t = await this.useKTX2().loadAsync(this.base + path);
    else {
      const b = await this.fetch(path, onBytes);
      const im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flipY ? 'flipY' : 'none' });
      t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
    }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(aniso, this.renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  async hdr(path, onBytes) {
    const d = new HDRLoader().parse(await this.fetch(path, onBytes));
    const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
    t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; t.flipY = true; t.needsUpdate = true;
    return t;
  }
  async json(path, onBytes) { return JSON.parse(new TextDecoder().decode(await this.fetch(path, onBytes))); }
}

// Runs a list of jobs side by side and reports one honest percentage.
export async function loadAll(jobs, sizes, onProgress) {
  const total = jobs.reduce((s, j) => s + (sizes[j.path] || 0), 0) || 1; let got = 0;
  const out = {};
  await Promise.all(jobs.map(async j => { out[j.key] = await j.run(n => { got += n; onProgress?.(Math.min(1, got / total)); }); }));
  return out;
}
