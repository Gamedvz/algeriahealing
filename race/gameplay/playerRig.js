// The player's skeleton (Mixamo names). Any Mixamo movement works on any of our people; items go into the hands, riders onto the saddle.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { shareBones, oneShade, dropShade } from './bones.js';
import { MOVES, PLAYER_PACKS, LOOPS } from './slots.js';

const key = n => n.replace(/^mixamorig\d*[:_]?/i, '').toLowerCase(), V = () => new THREE.Vector3(), wq = o => o.getWorldQuaternion(new THREE.Quaternion()), ws = o => o.getWorldScale(V()).x;

// movements from the shared packs, and from single files named after their slot
export async function loadMoves(assets) {
  const out = {}, packs = await Promise.all(PLAYER_PACKS.map(p => assets.read(p))), files = ['axe_swing', 'get_up', 'throw'], one = Object.fromEntries(await Promise.all(files.map(async f => [f, await assets.read(`animations/player/${f}`)]))), own = Object.keys(MOVES).map(k => one[MOVES[k].file || k]);
  Object.keys(MOVES).forEach((k, i) => { const f = own[i]; if (f?.animations.length) { const c = f.animations.reduce((a, b) => b.duration > a.duration ? b : a); out[k] = { clip: c, scene: f.scene, source: 'own file' }; return; } for (const p of packs) { const c = p?.animations.find(a => a.name === (MOVES[k].from || k)); if (c) { out[k] = { clip: c, scene: p.scene, source: 'shared pack' }; break; } } });
  return { moves: out, missing: Object.keys(MOVES).filter(k => !out[k]) };
}

export class PlayerRig {
  constructor(gltf, moves, dress) {
    this.root = new THREE.Group(); this.model = new THREE.Group(); const body = clone(gltf.scene); shareBones(body); this.model.add(body); this.root.add(this.model); const B = this.bones = {};
    this.model.traverse(o => { if (o.isBone) B[key(o.name)] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; dress?.(o.material); } }); oneShade(this.model); if (!B.hips || !B.lefttoebase) throw new Error('This character has no Mixamo skeleton');
    this.model.updateMatrixWorld(true); const toe = B.lefttoebase.getWorldPosition(V()).sub(B.leftfoot.getWorldPosition(V())); body.rotation.y -= Math.atan2(toe.x, toe.z); this.model.updateMatrixWorld(true);
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; for (const k in moves) { const a = this.act[k] = this.mixer.clipAction(this.fit(moves[k], k)); if (MOVES[k].once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.now = null; this.sockets = {}; for (const [n, b, f] of [['rightHand', 'righthand', 'righthandmiddle1'], ['leftHand', 'lefthand', 'lefthandmiddle1'], ['head', 'head', null], ['back', 'spine2', null]]) this.socket(n, B[b], f && B[f]);
    this.play('idle', 0);
  }
  add(name, move) { if (this.act[name]) { this.act[name].stop(); this.mixer.uncacheAction(this.act[name].getClip()); if (this.now === this.act[name]) this.now = null; } this.act[name] = this.mixer.clipAction(this.fit(move, name)); }
  // carry one movement over from its own skeleton: directions through world space, hips scaled to this person's legs
  fit({ clip, scene }, name) {
    let sh = null; scene.updateMatrixWorld(true); scene.traverse(o => { if (!sh && key(o.name) === 'hips') sh = o; }); if (!sh) throw new Error(`${name}: this movement was not made for a Mixamo skeleton`);
    const H = this.bones.hips, turn = wq(H.parent).invert().multiply(wq(sh.parent)), ratio = H.getWorldPosition(V()).y / sh.getWorldPosition(V()).y * ws(sh.parent) / ws(H.parent), v = V(), q = new THREE.Quaternion(), up = V().set(0, 1, 0).applyQuaternion(wq(H.parent).invert()), tracks = [];
    for (const t of clip.tracks) { const i = t.name.lastIndexOf('.'), b = this.bones[key(t.name.slice(0, i))], prop = t.name.slice(i + 1); if (!b || prop === 'scale' || (prop === 'position' && b !== H)) continue; const n = t.clone(); n.name = `${b.uuid}.${prop}`;
      if (b === H) { n.values = n.values.slice(); const s = n.getValueSize(); for (let j = 0; j < n.values.length; j += s) prop === 'position' ? v.fromArray(n.values, j).multiplyScalar(ratio).applyQuaternion(turn).toArray(n.values, j) : q.fromArray(n.values, j).premultiply(turn).toArray(n.values, j);
        if (prop === 'position' && MOVES[name]?.inPlace) { const a = V().fromArray(n.values, 0); for (let j = 0; j < n.values.length; j += 3) { v.fromArray(n.values, j).sub(a); const h = v.dot(up); v.copy(up).multiplyScalar(h).add(a).toArray(n.values, j); } } }
      tracks.push(n); }
    return new THREE.AnimationClip(name, clip.duration, tracks);
  }
  // a socket measures real metres whatever scale the skeleton has; hand sockets sit in the palm, y along the fingers
  socket(name, bone, toward) { if (!bone) return; const s = new THREE.Object3D(); s.name = `socket_${name}`; bone.add(s); bone.updateWorldMatrix(true, false); s.scale.setScalar(1 / ws(bone)); if (toward) s.position.copy(toward.position).multiplyScalar(.72); this.sockets[name] = s; }
  hold(item, socket = 'rightHand') {
    this.drop(socket); const g = item.spec.grip || { p: [0, 0, 0], r: [0, 0, 0], hold: .5 }, s = this.sockets[socket]; const n = item.size, L = Math.max(n.x, n.y, n.z), long = L === n.y ? 'y' : L === n.x ? 'x' : 'z';
    // the item's long side runs across the palm, held at `hold` of its length
    const inner = new THREE.Group(), outer = new THREE.Group(); item.root.position.set(0, 0, 0); inner.add(item.root); if (long === 'y') item.root.position.y = -L * g.hold; else { item.root.position.y = -n.y / 2; item.root.position[long] = L * (.5 - g.hold); if (long === 'x') inner.rotation.z = Math.PI / 2; else inner.rotation.x = -Math.PI / 2; }
    outer.add(inner); outer.rotation.set(Math.PI / 2 + g.r[0], g.r[1], g.r[2]); outer.position.fromArray(g.p); s.add(outer); return outer;
  }
  drop(socket = 'rightHand') { this.sockets[socket]?.clear(); }
  play(name, fade = .16, speed = 1) { const a = this.act[name]; if (!a) return 0; if (a === this.now && !MOVES[name]?.once) return a.getClip().duration; const old = this.now; a.reset().setEffectiveWeight(1).play(); a.timeScale = speed; if (old && old !== a) fade ? a.crossFadeFrom(old, fade, false) : old.stop(); this.now = a; return a.getClip().duration / speed; }
  // keep the hips on the saddle, whatever riding movement plays and however the back moves
  sit(mount, up = .10) { this.saddle = mount?.seat ? { m: mount, up } : null; if (!mount) this.model.position.set(0, 0, 0); }
  update(dt) { this.mixer.update(dt); if (!this.saddle) return; this.root.updateMatrixWorld(true); const at = this.saddle.m.seat.getWorldPosition(V()), hip = this.bones.hips.getWorldPosition(V()); at.y += this.saddle.up; const d = at.sub(hip).applyQuaternion(wq(this.root).invert()); this.model.position.add(d); }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); dropShade(this.model); this.model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
