// Our six runners as brick people: solid blocks on the same skeleton and the same recorded movements as before.
import * as THREE from 'three';
import { Bricks, brickMaterial } from '../maps/bricks.js';

const key = n => n.replace(/^mixamorig\d*[:_]?/i, '').toLowerCase(), V = () => new THREE.Vector3();
export const LOOKS = {
  yacine: { skin: '#d9a066', hair: '#2a1d16', top: '#1f9d63', sleeve: '#ffffff', legs: '#23303f', shoe: '#ffffff', mark: '#ffffff' },
  omar: { skin: '#b97a48', hair: '#17120f', top: '#2b2f36', sleeve: '#2b2f36', legs: '#a08a62', shoe: '#ffffff', mark: '#5ad1f0', beard: true },
  sara: { skin: '#e8b98a', hair: '#4a2a18', long: true, top: '#ffffff', sleeve: '#ffffff', legs: '#2f6fbd', shoe: '#e2453a', mark: '#e2453a' },
  rami: { skin: '#c98d58', hair: '#1d1512', top: '#e2352c', sleeve: '#e2352c', legs: '#30343b', shoe: '#23262b', mark: '#ffffff', cap: '#e2352c' },
  lina: { skin: '#dfa877', hair: '#241712', long: true, top: '#f5b81f', sleeve: '#f5b81f', legs: '#5b3f8c', shoe: '#ffffff', mark: '#5b3f8c' },
  bilal: { skin: '#8d5a34', hair: '#14100e', top: '#2f6fbd', sleeve: '#ffffff', legs: '#2b2f36', shoe: '#f5b81f', mark: '#ffd23f', beard: true },
};
// bones: [name, parent, is a bone, place, turn, size] of one person, taken from the rigged bodies we had
export function figure(bonesOf, L) {
  const N = bonesOf.map(([name, , bone, p, q, s]) => { const o = bone ? new THREE.Bone() : new THREE.Object3D(); o.name = name; o.position.fromArray(p); o.quaternion.fromArray(q); o.scale.fromArray(s); return o; }), scene = N[0], B = {}; bonesOf.forEach(([, p], i) => { if (p >= 0) N[p].add(N[i]); }); scene.updateMatrixWorld(true); const bones = N.filter(o => o.isBone); for (const o of bones) B[key(o.name)] ??= o;
  const w = n => B[n].getWorldPosition(V()), b = new Bricks(4), S = [], part = (bone, f) => { const from = b.P.length / 3; f(); const i = bones.indexOf(B[bone]); for (let k = from; k < b.P.length / 3; k++) S.push(i, 0, 0, 0); }, big = { bl: 9, bh: 9, under: true };
  // a block along a limb: y runs from joint to joint, z stays in front
  const limb = (bone, a, c, wx, wz, col, grow = .03) => part(bone, () => { const p = w(a), q = c.isVector3 ? c : w(c), y = q.clone().sub(p), l = y.length(); y.normalize(); const z = V().set(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = V().crossVectors(y, z); b.m.makeBasis(x, y, z).setPosition(p); b.box(0, -grow, 0, wx, l + grow * 2, wz, col, big); b.at(); });
  const hip = w('hips'), neck = w('neck'), head = w('head'), sh = Math.abs(w('leftarm').x - w('rightarm').x), chest = w('spine2'), mid = w('spine1');
  part('hips', () => b.box(hip.x, hip.y - .10, hip.z, sh * .92, .19, .23, L.legs, big)); part('spine', () => b.box(hip.x, hip.y + .08, hip.z, sh * .86, mid.y - hip.y - .02, .22, L.top, big)); part('spine2', () => { const y = mid.y + .02, h = neck.y - y + .02; b.box(hip.x, y, hip.z, sh * 1.0, h, .26, L.top, big); b.box(hip.x, y + h * .35, hip.z + .131, .17, .13, .02, L.mark, { flat: true }); b.box(hip.x, y + h * .3, hip.z - .131, sh * .7, .05, .02, L.mark, { flat: true }); });
  part('head', () => { const x = head.x, y = neck.y + .03, z = head.z + .02, s = .27, f = z + .135; b.box(x, y, z, .15, .06, .15, L.skin, { flat: true }); b.box(x, y + .05, z, s, .27, s, L.skin, big); for (const e of [-1, 1]) { b.box(x + e * .062, y + .17, f, .036, .056, .008, '#15171a', { flat: true }); b.box(x + e * .055, y + .19, f + .005, .012, .015, .004, '#ffffff', { flat: true }); b.box(x + e * .062, y + .24, f, .06, .014, .008, L.hair, { flat: true }); } b.box(x, y + .095, f, .085, .018, .008, '#7a2f2a', { flat: true });
    if (L.beard) { b.box(x, y + .04, z + .012, s + .015, .045, s + .01, L.hair, { flat: true, under: true }); } b.box(x, y + .28, z - .01, s + .035, .09, s + .035, L.cap || L.hair, { ...big, studs: .13 }); b.box(x, y + (L.long ? -.13 : .12), z - .15, s + .03, L.long ? .42 : .17, .06, L.hair, big); if (L.cap) b.box(x, y + .27, z + .2, s, .03, .14, L.cap, big); if (L.long) for (const e of [-1, 1]) b.box(x + e * .15, y + .05, z - .06, .04, .25, .17, L.hair, big); });
  for (const s of ['left', 'right']) { const hand = w(s + 'hand'), el = w(s + 'forearm'), d = hand.clone().sub(el).normalize(); limb(s + 'arm', s + 'arm', s + 'forearm', .125, .125, L.sleeve, .04); limb(s + 'forearm', s + 'forearm', s + 'hand', .11, .11, L.skin, .02); limb(s + 'hand', s + 'hand', hand.clone().addScaledVector(d, .1), .12, .09, L.skin, .015);
    limb(s + 'upleg', s + 'upleg', s + 'leg', .175, .19, L.legs, .035); limb(s + 'leg', s + 'leg', s + 'foot', .16, .17, L.legs, .02); part(s + 'foot', () => { const p = w(s + 'foot'), t = w(s + 'toebase'), g = Math.min(p.y, t.y) - .025; b.box(p.x, Math.max(0, g - .02), (p.z + t.z) / 2 + .02, .16, Math.max(.09, p.y - g + .03), Math.abs(t.z - p.z) + .19, L.shoe, big); }); }
  const g = b.geometry(), n = g.attributes.position.count, W = new Float32Array(n * 4); for (let i = 0; i < n; i++) W[i * 4] = 1; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex([...Array(n).keys()]);
  const m = new THREE.SkinnedMesh(g, brickMaterial()); scene.add(m); scene.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), m.matrixWorld); return { scene, animations: [] };
}
// a low wall of loose bricks: it stands until somebody runs into it hard enough
export function brickWall() { const out = [], K = ['#e2352c', '#ffffff']; for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) { const b = new Bricks(r * 2 + i + 1), W = .4, H = .28, D = .34; b.box(0, -H / 2, 0, W, H, D, K[(r + i) % 2], { bl: 1, bh: 1, under: true, studs: r === 2 ? .2 : 0 }); const g = b.geometry(), P = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) P.push(x * W / 2, y * H / 2, z * D / 2); out.push({ geometry: g, material: brickMaterial(), centre: [(i - .5) * (W + .01), H / 2 + r * (H + .005), 0], points: P }); } return { barrier: out }; }

// finds made of bricks, in metres
const FINDS = {
  water: b => { b.stud(0, 0, 0, .05, .2, '#3aa7f0', 9).stud(0, .06, 0, .053, .07, '#ffffff', 9).stud(0, .2, 0, .025, .05, '#8fd6ff', 8).stud(0, .25, 0, .03, .03, '#e2352c', 8); },
  tea: b => { b.stud(0, 0, 0, .045, .02, '#f0b429', 9).stud(0, .02, 0, .04, .1, '#b8741a', 9).stud(0, .12, 0, .046, .025, '#f0b429', 9); b.box(.01, .145, 0, .03, .05, .03, '#36a552', { flat: true }); b.box(-.02, .145, .01, .025, .035, .025, '#2c8f45', { flat: true }); },
  drum: b => { b.stud(0, 0, 0, .085, .03, '#f0b429', 10).stud(0, .03, 0, .055, .13, '#c8322b', 10).stud(0, .16, 0, .115, .12, '#c8322b', 12).stud(0, .28, 0, .12, .02, '#f7f4ea', 12); },
  lamp: b => { b.box(0, 0, 0, .12, .02, .12, '#d99a10', { flat: true }).box(0, .02, 0, .2, .07, .12, '#ffc53d', { flat: true, under: true }).box(.15, .05, 0, .12, .035, .05, '#ffc53d', { flat: true, under: true }).box(-.13, .04, 0, .03, .07, .03, '#d99a10', { flat: true }); b.stud(0, .09, 0, .05, .035, '#ffd76a', 8).stud(0, .125, 0, .018, .03, '#e2352c', 6); },
  hat: b => { b.stud(0, 0, 0, .13, .17, '#c8202a', 12); b.stud(0, .17, 0, .02, .03, '#17120f', 6); b.box(.09, .09, 0, .02, .1, .02, '#17120f', { flat: true }); },
  balloon: b => { [['#e2352c', -.09, .2], ['#ffd23f', .09, .23], ['#2f6fbd', 0, .33]].forEach(([c, x, y]) => { b.stud(x, y, 0, .06, .03, c, 9).stud(x, y + .03, 0, .09, .1, c, 10).stud(x, y + .13, 0, .06, .03, c, 9); b.box(x / 2, 0, 0, .012, y, .012, '#ffffff', { flat: true }); }); },
};
// worn on the head: the leader's crown, the chechia over the eyes, the bunch of balloons
export function crown() { const b = new Bricks(2); b.box(0, 0, 0, .33, .08, .33, '#ffc53d', { flat: true }); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) { b.box(x * .14, .08, z * .14, .06, .1, .05, '#ffd76a', { flat: true }); if (!x) b.box(z * .14, .08, 0, .05, .1, .06, '#ffd76a', { flat: true }); } b.box(0, .02, .17, .06, .05, .02, '#e2352c', { flat: true }); return new THREE.Mesh(b.geometry(), brickMaterial()); }
export function brickFinds() { const out = {}; for (const id in FINDS) { const b = new Bricks(3); FINDS[id](b); const g = b.geometry(), size = g.boundingBox.getSize(V()); out[id] = () => { const root = new THREE.Group(), m = new THREE.Mesh(g, brickMaterial()); m.castShadow = true; root.add(m); return { id, spec: { grip: { p: [0, 0, 0], r: [0, 0, 0], hold: id === 'drum' ? .4 : .5 } }, size, root }; }; } return out; }
