// Loads the slots in slots.js. A model that is not there is reported as missing and nothing is drawn in its place.
import { shareBones, onePaint, oneShade, dropShade } from './bones.js';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Assets } from '../maps/loader.js';
import { MOUNTS, ITEMS, LOOPS } from './slots.js';

const V = () => new THREE.Vector3(), AX = { x: 0, y: 1, z: 2 };

// world-space points of a model as it is posed right now
export function points(root, max = 6000) {
  const out = [], v = V(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.position.count, st = Math.max(1, Math.floor(n / max)); if (o.isSkinnedMesh) o.skeleton.update(); for (let i = 0; i < n; i += st) out.push({ p: o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone(), o, i }); });
  return out;
}
const box = P => P.reduce((b, q) => b.expandByPoint(q.p), new THREE.Box3());

// a movement that travels is made to run on the spot: the game moves the animal
function onTheSpot(clip, root) {
  const c = clip.clone(); for (const t of c.tracks) { if (!t.name.endsWith('.position')) continue; const o = root.getObjectByName(t.name.slice(0, -9)); let deep = 0; for (let p = o; p && p !== root; p = p.parent) if (p.isBone) deep++; if (deep > 1) continue;
    const n = t.times.length, T = t.times[n - 1] - t.times[0] || 1, d = [0, 1, 2].map(k => t.values[(n - 1) * 3 + k] - t.values[k]); if (Math.hypot(...d) < 1e-4) continue; t.values = t.values.slice(); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) t.values[i * 3 + k] -= d[k] * (t.times[i] - t.times[0]) / T; }
  return c;
}
export function matchClips(want, clips) { const found = {}, missing = []; for (const k in want) { let c = null; for (const r of want[k]) if ((c = clips.find(a => r.test(a.name.split('|').pop())))) break; c ? found[k] = c : missing.push(k); } return { found, missing }; }

export class GameAssets {
  constructor(renderer, { base = 'public/assets/', dress = null } = {}) { this.base = base; this.dress = dress; this.files = new Assets(renderer, base); this.cache = new Map(); this.surfaces = {}; }
  // glb first, then fbx (Mixamo and older Sketchfab files); null when neither is there
  async read(path, buffer, type) {
    if (!buffer) for (type of ['glb', 'fbx']) { const r = await fetch(`${this.base}${path}.${type}`).catch(() => null); if (r?.ok && !/text\/html/.test(r.headers.get('content-type') || '')) { buffer = await r.arrayBuffer(); break; } }
    if (!buffer) return null;
    if (type === 'fbx') { const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'), scene = new FBXLoader().parse(buffer, ''); return { scene, animations: scene.animations }; }
    return this.files.gltf.parseAsync(buffer, '');
  }
  async surface(name) { return this.surfaces[name] ||= (async () => { const t = (k, srgb) => this.files.texture(`items/_surfaces/${name}_${k}.webp`, { srgb, repeat: true, aniso: 8 }), [map, normalMap, arm] = await Promise.all([t('diff', true), t('nor'), t('arm')]); return new THREE.MeshStandardMaterial({ map, normalMap, aoMap: arm, roughnessMap: arm, metalnessMap: arm, roughness: 1, metalness: 1 }); })(); }
  // one look for every source: real-world shading, right colour spaces, shadows
  async finish(root, spec) {
    const cloth = spec.surface && await this.surface(spec.surface), seen = new Map();
    root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false;
      const fix = m => { if (seen.has(m)) return seen.get(m); let r = m; const plain = !m.map && !m.normalMap && !m.roughnessMap;
        if (cloth && plain && o.geometry.attributes.uv) r = cloth; else if (!m.isMeshStandardMaterial) { r = new THREE.MeshStandardMaterial({ name: m.name, color: m.color, map: m.map, normalMap: m.normalMap, alphaMap: m.alphaMap, transparent: m.transparent, alphaTest: m.alphaTest, side: m.side, vertexColors: m.vertexColors, roughness: .8, metalness: 0 }); }
        else if (plain) { r.metalness = Math.min(r.metalness, .1); r.roughness = Math.max(r.roughness, .72); }
        if (r.map) r.map.colorSpace = THREE.SRGBColorSpace; for (const k of ['map', 'normalMap', 'roughnessMap']) if (r[k]) r[k].anisotropy = 4; r.envMapIntensity = 1; if (spec.rough) { r.roughness = spec.rough; if ('specularIntensity' in r) r.specularIntensity = .25; } if (r.transparent && r.map && !/glass|oil|liquid/i.test(r.name)) { r.alphaTest ||= .4; r.transparent = false; } if (!r.transparent) r.depthWrite = true; /* some files switch this off, and the scenery then paints over the animal */ this.dress?.(r); seen.set(m, r); return r; };
      o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material); });
  }
  load(kind, id, own) { const key = `${kind}/${id}`; if (own) this.cache.delete(key); if (!this.cache.has(key)) this.cache.set(key, this.prepare(kind, id, own)); return this.cache.get(key); }
  async prepare(kind, id, own) {
    const spec = (kind === 'mount' ? MOUNTS : ITEMS)[id], g = await this.read(spec.file, own?.buffer, own?.type); if (!g) return { id, spec, status: 'missing', missing: Object.keys(spec.clips || {}) };
    await this.finish(g.scene, spec); const scale = new THREE.Group(), body = new THREE.Group(); scale.add(g.scene); body.add(scale); const info = { id, spec, status: 'ready', missing: [], names: g.animations.map(a => a.name) }; let clips = {};
    if (spec.clips) {
      // movements may also arrive in their own files beside the model: camel_run.glb, camel_spit.glb ... made for the same skeleton
      const { found, missing } = matchClips(spec.clips, g.animations); if (!own) await Promise.all(missing.map(async k => { const e = await this.read(`${spec.file}_${k}`); if (e?.animations[0]) found[k] = e.animations[0]; }));
      info.missing = Object.keys(spec.clips).filter(k => !found[k]); for (const k in found) { clips[k] = onTheSpot(found[k], g.scene); clips[k].name = k; if (spec.body) clips[k].tracks = clips[k].tracks.filter(t => !spec.body.test(t.name)); /* the race moves and tips the animal; the clip only bends it */ } if (info.missing.length) info.status = 'incomplete';
      const first = clips.idle || clips.walk; if (first) { const m = new THREE.AnimationMixer(g.scene); m.clipAction(first).play(); m.update(0); }
      // head forward: +z
      const find = r => { let b = null; g.scene.traverse(o => { if (!b && o.isBone && r.test(o.name)) b = o; }); return b; }, head = find(/head|skull/i), tail = find(/tail/i) || find(/hip|pelvis|root/i); body.updateMatrixWorld(true);
      if (head && tail) { const d = head.getWorldPosition(V()).sub(tail.getWorldPosition(V())); if (Math.hypot(d.x, d.z) > 1e-6) scale.rotation.y = -Math.atan2(d.x, d.z); }
    }
    scale.rotation.y += spec.turn || 0; let b = box(points(body)), s = b.getSize(V()); const [ax, m] = spec.size; scale.scale.setScalar(m / (ax === 'max' ? Math.max(s.x, s.y, s.z) : s.getComponent(AX[ax])));
    const P = points(body); b = box(P); const c = b.getCenter(V()); scale.position.set(-c.x, -b.min.y, -c.z); info.size = b.getSize(V());
    if (spec.clips) { // the seat: the top of the back at the chosen place, carried by the bone that moves that skin
      const z = b.min.z + info.size.z * spec.seat, w = info.size.x * .14; let top = null; for (const q of P) if (Math.abs(q.p.x - c.x) < w && Math.abs(q.p.z - z) < info.size.z * .05 && (!top || q.p.y > top.p.y)) top = q;
      if (top) { const at = top.p.clone().add(scale.position); body.updateMatrixWorld(true); let host = body; if (top.o.isSkinnedMesh) { const g = top.o.geometry.attributes; let k = 0; for (let i = 1; i < 4; i++) if (g.skinWeight.getComponent(top.i, i) > g.skinWeight.getComponent(top.i, k)) k = i; host = top.o.skeleton.bones[g.skinIndex.getComponent(top.i, k)]; } const e = new THREE.Object3D(); e.name = 'seat'; e.applyMatrix4(host.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(at))); host.add(e); }
      info.seat = !!top;
    }
    return { ...info, body, clips };
  }
  async mount(id, own) { const a = await this.load('mount', id, own); return a.body ? new MountBody(a) : a; }
  async item(id, own) { const a = await this.load('item', id, own); if (!a.body) return a; const root = new THREE.Group(); root.add(a.body.clone(true)); return { ...a, root }; }
}

export class MountBody { // one animal in the world
  constructor(a) { Object.assign(this, { id: a.id, spec: a.spec, status: a.status, missing: a.missing, names: a.names, size: a.size }); this.root = clone(a.body); shareBones(this.root, matchMedia('(pointer:coarse)').matches); onePaint(this.root); oneShade(this.root); this.seat = this.root.getObjectByName('seat'); this.mixer = new THREE.AnimationMixer(this.root); this.act = {}; for (const k in a.clips) { const c = this.act[k] = this.mixer.clipAction(a.clips[k]); if (!LOOPS.includes(k)) { c.setLoop(THREE.LoopOnce); c.clampWhenFinished = true; } } this.now = null; this.play(this.act.idle ? 'idle' : 'walk', 0); }
  // returns the length in seconds, or 0 when this animal has no such movement: the caller must not fake it
  play(name, fade = .18, speed = 1) { const a = this.act[name]; if (!a) return 0; if (this.now === a && LOOPS.includes(name)) { a.timeScale = speed; return a.getClip().duration; } const old = this.now; a.reset().setEffectiveWeight(1).play(); a.timeScale = speed; if (old && old !== a) fade ? a.crossFadeFrom(old, fade, false) : old.stop(); this.now = a; return a.getClip().duration / speed; }
  update(dt) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); dropShade(this.root); this.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
