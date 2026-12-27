// The physical world (Jolt). Every collider is made from what the map really draws: ground triangles, rocks, walls, trunks.
import * as THREE from 'three';

export const STEP = 1 / 60, G = 9.81, LAYER = { STILL: 0, MOVE: 1, RACER: 2, RAY: 3, MACHINE: 4, SIGHT: 5 };
// grip: how much of the weight on a foot can push sideways before it slides. drag: how strongly the ground holds the foot back (1/s)
export const SURFACES = {
  asphalt: { grip: .95, drag: 0 }, paving: { grip: .88, drag: 0 }, concrete: { grip: .85, drag: 0 }, trail: { grip: .74, drag: .08 }, pebbles: { grip: .58, drag: .22 }, forest: { grip: .62, drag: .18 },
  mud: { grip: .42, drag: .55, soft: 1 }, sand: { grip: .52, drag: .75, soft: 1 }, gravel: { grip: .56, drag: .35, soft: .5 }, rock: { grip: .80, drag: 0 }, metal: { grip: .60, drag: 0 }, wood: { grip: .58, drag: 0 }, animal: { grip: .5, drag: .3 }, oil: { grip: .07, drag: 0 }, peel: { grip: .10, drag: 0 },
};
const BY_TEXTURE = { asphalt_02: 'asphalt', asphalt_04: 'asphalt', pavement_03: 'paving', concrete_floor_worn_001: 'concrete', concrete_floor_02: 'concrete', concrete_wall_008: 'concrete', concrete_wall_006: 'concrete', concrete_tiles_02: 'paving', long_white_tiles: 'paving', white_rough_plaster: 'asphalt', rocky_trail: 'trail', ganges_river_pebbles: 'pebbles', gravel_stones: 'pebbles', brown_mud_02: 'mud', mud_forest: 'forest', aerial_beach_01: 'sand', gravelly_sand: 'gravel', metal_plate: 'metal', metal_plate_02: 'metal', rusty_metal_02: 'metal' };
const SKIP = /^(grass|fern|shrub|rock_09|sleeper|tubes|modular_airduct|industrial_wall_lamp|caged)/, WOOD = /crate|tree|trunk|stump|root|bench|wood/, METAL = /barrel|car\d|lada|sedan|van|hatch|truck|forklift|box\d|trash|utility|generator|lamp|crane|pipes/i;

let J = null; export async function loadJolt() { if (!J) { const m = await import('jolt'); J = await m.default(); } return J; }

export class World {
  constructor(map) {
    const s = new J.JoltSettings(), pair = new J.ObjectLayerPairFilterTable(6), bp = new J.BroadPhaseLayerInterfaceTable(6, 2), still = new J.BroadPhaseLayer(0), move = new J.BroadPhaseLayer(1), L = LAYER; s.mMaxWorkerThreads = 0; s.mMaxBodies = 24000; s.mMaxBodyPairs = 8192; s.mMaxContactConstraints = 4096;
    for (const [a, b] of [[L.STILL, L.MOVE], [L.STILL, L.RACER], [L.MOVE, L.MOVE], [L.MOVE, L.RACER], [L.RACER, L.RACER], [L.MACHINE, L.RACER], [L.RAY, L.STILL], [L.RAY, L.MOVE], [L.SIGHT, L.STILL], [L.SIGHT, L.MACHINE]]) pair.EnableCollision(a, b);
    for (let i = 0; i < 6; i++) bp.MapObjectToBroadPhaseLayer(i, i ? move : still); s.mObjectLayerPairFilter = pair; s.mBroadPhaseLayerInterface = bp; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 6);
    this.jolt = new J.JoltInterface(s); J.destroy(s); this.sys = this.jolt.GetPhysicsSystem(); this.bi = this.sys.GetBodyInterface(); this.sys.SetGravity(new J.Vec3(0, -G, 0)); this.map = map; this.sea = map.sea || null; this.time = 0; this.obj = [null]; this.free = []; this.hits = []; this.zones = []; this.counts = { ground: 0, walls: 0, props: 0 }; this.made = [];
    this.v = new J.Vec3(); this.rv = new J.RVec3(); this.q = new J.Quat(); this.ray_ = new J.RRayCast(); this.rs = new J.RayCastSettings(); this.rs.mTreatConvexAsSolid = false; this.rs.mBackFaceModeTriangles = J.EBackFaceMode_CollideWithBackFaces; this.hit_ = new J.CastRayClosestHitCollisionCollector(); this.bf = new J.BodyFilter(); this.sf = new J.ShapeFilter(); this.pair = pair; this.npq = this.sys.GetNarrowPhaseQueryNoLock();
    this.filt = {}; for (const l of [L.RAY, L.SIGHT, L.RACER, L.MOVE]) this.filt[l] = [new J.DefaultBroadPhaseLayerFilter(this.jolt.GetObjectVsBroadPhaseLayerFilter(), l), new J.DefaultObjectLayerFilter(this.jolt.GetObjectLayerPairFilter(), l)];
    const cl = this.listener = new J.ContactListenerJS(); cl.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair; cl.OnContactPersisted = () => {}; cl.OnContactRemoved = () => {}; cl.OnContactAdded = (a, b, m) => this._contact(J.wrapPointer(a, J.Body), J.wrapPointer(b, J.Body), J.wrapPointer(m, J.ContactManifold)); this.sys.SetContactListener(cl);
    this._map(map); this.sys.OptimizeBroadPhase();
  }
  // a new touch between two things: how fast they closed on each other and the push that needs to stop it
  _contact(a, b, m) {
    const A = this.obj[a.GetUserData()], B = this.obj[b.GetUserData()]; if (!A || !B) return; const n = m.mWorldSpaceNormal, nx = n.GetX(), ny = n.GetY(), nz = n.GetZ(), p = m.GetWorldSpaceContactPointOn1(0), pt = [p.GetX(), p.GetY(), p.GetZ()], v = o => { if (o.IsStatic()) return [0, 0, 0]; const w = o.GetLinearVelocity(); return [w.GetX(), w.GetY(), w.GetZ()]; }, va = v(a), vb = v(b), close = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * ny + (va[2] - vb[2]) * nz; if (close < .6) return;
    const ia = A.mass && !A.fixed ? 1 / A.mass : 0, ib = B.mass && !B.fixed ? 1 / B.mass : 0; if (ia + ib) this.hits.push({ a: A, b: B, close, impulse: close / (ia + ib), n: [nx, ny, nz], p: pt });
  }
  vec(x, y, z) { this.v.Set(x, y, z); return this.v; } rvec(x, y, z) { this.rv.Set(x, y, z); return this.rv; }

  // ---- shapes
  meshShape(P, I) { const L = new J.VertexList(), T = new J.IndexedTriangleList(), M = new J.PhysicsMaterialList(), f = new J.Float3(0, 0, 0), t = new J.IndexedTriangle(); L.resize(P.length / 3); T.resize(I.length / 3); for (let i = 0; i < P.length; i += 3) { f.x = P[i]; f.y = P[i + 1]; f.z = P[i + 2]; L.at(i / 3).x = f.x; L.at(i / 3).y = f.y; L.at(i / 3).z = f.z; } for (let i = 0; i < I.length; i += 3) { const q = T.at(i / 3); q.set_mIdx(0, I[i]); q.set_mIdx(1, I[i + 1]); q.set_mIdx(2, I[i + 2]); q.mMaterialIndex = 0; }
    const s = new J.MeshShapeSettings(L, T, M), r = s.Create(); if (r.HasError()) throw new Error('mesh collider: ' + r.GetError().c_str()); const o = this.own(r.Get()); r.Clear?.(); for (const x of [s, L, T, M, f, t]) J.destroy(x); return o; }
  hullShape(P, shrink = 1) { const s = new J.ConvexHullShapeSettings(), n = P.length / 3, st = Math.max(1, Math.floor(n / 180)), v = new J.Vec3(); for (let i = 0; i < n; i += st) { v.Set(P[i * 3] * shrink, P[i * 3 + 1] * shrink, P[i * 3 + 2] * shrink); s.mPoints.push_back(v); } s.mMaxConvexRadius = .01; const r = s.Create(); if (r.HasError()) throw new Error('hull collider: ' + r.GetError().c_str()); const o = this.own(r.Get()); r.Clear?.(); J.destroy(s); J.destroy(v); return o; }
  // every shape made for this race is handed back when the race is over
  own(s) { s.AddRef(); this.made.push(s); return s; }
  capsule(half, r) { return this.own(new J.CapsuleShape(half, r)); }
  capsuleOf(half, r) { return new J.CapsuleShapeSettings(half, r); }
  moved(shape, x, y, z, q = [0, 0, 0, 1]) { const v = new J.Vec3(x, y, z), u = new J.Quat(...q), c = new J.RotatedTranslatedShapeSettings(v, u, shape), s = this.own(c.Create().Get()); for (const o of [c, v, u]) J.destroy(o); return s; }
  // ---- bodies
  add(shape, o, { x = 0, y = 0, z = 0, q = [0, 0, 0, 1], mass = 0, layer = LAYER.STILL, type = mass ? 'dynamic' : 'static', dof, grip = .5, bounce = 0, damp = .05, spin = .2, fast = false } = {}) {
    const s = new J.BodyCreationSettings(shape, this.rvec(x, y, z), (this.q.Set(...q), this.q), J['EMotionType_' + type[0].toUpperCase() + type.slice(1)], layer); s.mFriction = grip; s.mRestitution = bounce; s.mLinearDamping = damp; s.mAngularDamping = spin; if (dof) s.mAllowedDOFs = dof; if (fast) s.mMotionQuality = J.EMotionQuality_LinearCast; if (layer === LAYER.RACER) s.mAllowSleeping = false;
    if (mass) { s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = mass; } o.mass = mass; o.fixed = type !== 'dynamic'; const id = this.free.pop() || this.obj.length; this.obj[id] = o; s.mUserData = id; const b = this.bi.CreateBody(s); if (!J.getPointer(b)) throw new Error('too many bodies'); this.bi.AddBody(b.GetID(), J.EActivation_Activate); J.destroy(s); o.body = b; o.uid = id; return o; }
  remove(o) { if (!o.body) return; const id = o.body.GetID(); this.bi.RemoveBody(id); this.bi.DestroyBody(id); this.obj[o.uid] = null; this.free.push(o.uid); o.body = null; }
  dofs(yaw) { return J.EAllowedDOFs_TranslationX | J.EAllowedDOFs_TranslationY | J.EAllowedDOFs_TranslationZ | (yaw ? J.EAllowedDOFs_RotationY : 0); }
  pos(b) { const p = b.GetPosition(); return [p.GetX(), p.GetY(), p.GetZ()]; } vel(b) { const p = b.GetLinearVelocity(); return [p.GetX(), p.GetY(), p.GetZ()]; } rot(b) { const q = b.GetRotation(); return [q.GetX(), q.GetY(), q.GetZ(), q.GetW()]; }
  force(b, x, y, z) { b.AddForce(this.vec(x, y, z)); } push(b, x, y, z, at) { this.bi.ActivateBody(b.GetID()); at ? b.AddImpulse(this.vec(x, y, z), this.rvec(...at)) : b.AddImpulse(this.vec(x, y, z)); }
  setVel(b, x, y, z) { b.SetLinearVelocity(this.vec(x, y, z)); } setSpin(b, x, y, z) { b.SetAngularVelocity(this.vec(x, y, z)); }
  place(b, x, y, z, yaw = 0) { this.bi.SetPositionAndRotation(b.GetID(), this.rvec(x, y, z), (this.q.Set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)), this.q), J.EActivation_Activate); }
  rest(b, on) { on ? this.bi.DeactivateBody(b.GetID()) : this.bi.ActivateBody(b.GetID()); }
  shape(b, s) { this.bi.SetShape(b.GetID(), s, false, J.EActivation_Activate); }
  drive(b, p, q) { this.q.Set(q.x, q.y, q.z, q.w); this.bi.MoveKinematic(b.GetID(), this.rvec(p.x, p.y, p.z), this.q, STEP); }
  // a rope between two bodies: free while slack, pulls both ends along the line between them when tight
  rope(a, b, pa, pb, length) { const s = new J.DistanceConstraintSettings(); s.mSpace = J.EConstraintSpace_WorldSpace; s.mPoint1 = new J.RVec3(...pa); s.mPoint2 = new J.RVec3(...pb); s.mMinDistance = 0; s.mMaxDistance = length; const c = J.castObject(s.Create(a, b), J.DistanceConstraint); c.AddRef(); this.sys.AddConstraint(c); J.destroy(s); return { length: l => c.SetDistance(0, l), tension: () => Math.abs(c.GetTotalLambdaPosition()) / STEP, cut: () => { this.sys.RemoveConstraint(c); c.Release(); } }; }
  hinge(a, p, axis, up) { const s = new J.HingeConstraintSettings(); s.mSpace = J.EConstraintSpace_WorldSpace; s.mPoint1 = s.mPoint2 = new J.RVec3(...p); s.mHingeAxis1 = s.mHingeAxis2 = new J.Vec3(...axis); s.mNormalAxis1 = s.mNormalAxis2 = new J.Vec3(...up); s.mMaxFrictionTorque = 60; const c = s.Create(J.JoltInterface.prototype.sGetFixedToWorldBody(), a); this.sys.AddConstraint(c); return c; }

  // nearest thing along a line: { t: distance, o, n } or null
  ray(x, y, z, dx, dy, dz, len, layer = LAYER.RAY, normal = true) {
    const r = this.ray_; r.mOrigin.Set(x + 1.37e-4, y, z + 2.11e-4); // never exactly along the seam between two triangles
    r.mDirection.Set(dx * len, dy * len, dz * len); this.hit_.Reset(); const [f, g] = this.filt[layer]; this.npq.CastRay(r, this.rs, this.hit_, f, g, this.bf, this.sf); if (!this.hit_.HadHit()) return null; const h = this.hit_.mHit, k = h.mFraction, b = this.sys.GetBodyLockInterfaceNoLock().TryGetBody(h.mBodyID), out = { t: k * len, o: this.obj[b.GetUserData()], x: x + dx * len * k, y: y + dy * len * k, z: z + dz * len * k };
    if (normal) { const n = b.GetWorldSpaceSurfaceNormal(h.mSubShapeID2, this.rvec(out.x, out.y, out.z)); out.n = [n.GetX(), n.GetY(), n.GetZ()]; if (out.n[0] * dx + out.n[1] * dy + out.n[2] * dz > 0) out.n = out.n.map(v => -v); } return out; }
  // what a foot is standing on at this exact spot
  surface(h) {
    let g = 0, d = 0, soft = 0, name = h.o.surface || 'rock', top = 0; if (h.o.ground) { const k = this.map.kit, w = k.mix(h.x, h.z, Math.hypot(h.n[0], h.n[2]) / Math.max(.05, h.n[1]), h.y), s = w[0] + w[1] + w[2] || 1; k.soils.slice(0, 3).forEach((t, i) => { const S = SURFACES[BY_TEXTURE[t] || 'rock'], a = w[i] / s; g += S.grip * a; d += S.drag * a; soft += (S.soft || 0) * a; if (a > top) { top = a; name = BY_TEXTURE[t] || 'rock'; } }); const wet = Math.min(1, Math.max(0, w[3] || 0)); g *= 1 - .35 * wet; if (wet > .4) name = 'wet ' + name; } else { const S = SURFACES[name]; g = S.grip; d = S.drag; soft = S.soft || 0; }
    for (const z of this.zones) if ((h.x - z.x) ** 2 + (h.z - z.z) ** 2 < z.r * z.r && Math.abs(h.y - z.y) < .6) { g = SURFACES[z.kind].grip; d = 0; name = z.kind; } return { grip: g, drag: d, soft, name }; }

  // ---- the map
  _map(map) {
    const k = map.kit, v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), inside = o => { for (let a = o; a; a = a.parent) if (k.moving.includes(a)) return true; return false; }; k.root.updateMatrixWorld(true);
    k.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !('still' in o.userData) || o.userData.fx || inside(o)) return; const g = o.geometry, a = g.attributes.position, P = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); const I = g.index ? g.index.array : Uint32Array.from({ length: a.count }, (_, i) => i), tex = Object.keys(k.tex).find(t => k.tex[t].diff === o.material.map);
      if (!o.userData.ground && !I.length) return; this.add(this.meshShape(P, I), { kind: 'still', name: o.userData.ground ? 'ground' : 'wall', ground: !!o.userData.ground, surface: BY_TEXTURE[tex] || 'rock' }); this.counts[o.userData.ground ? 'ground' : 'walls']++; });
    for (const [name, h] of Object.entries(k.herds)) { if (k.light_ || SKIP.test(name) || !h.rows.length) continue; const trunk = /^(fir|palm|quiver)/.test(name); let base = null; const cache = {};
      for (const r of h.rows) { M.fromArray(r.m).decompose(v, Q, S); const d = -v.z, u = Math.abs(v.x - map.path(d)); if (u - (trunk ? 1 : h.r * Math.max(S.x, S.z)) > (map.sea && v.x > map.path(d) ? 18 : 13) || (!trunk && h.h * S.y < .17)) continue;
        const kind = `${S.x.toFixed(3)},${S.y.toFixed(3)},${S.z.toFixed(3)}`; let sh = cache[kind];
        if (trunk) { base ??= this._trunk(h); const R = Math.max(.07, base * S.x), H = Math.min(7, h.h * S.y * .7); sh = this.moved(this.capsuleOf(Math.max(.05, H / 2 - R), R), 0, H / 2 - .2, 0); }
        else { base ??= (() => { const L = (h.solid || h.lods).at(-1).length ? (h.solid || h.lods).at(-1) : (h.solid || h.lods)[0], P = [], I = []; for (const p of L) { const a = p.geometry.attributes.position, b = P.length / 3; for (let i = 0; i < a.count; i++) P.push(a.getX(i), a.getY(i), a.getZ(i)); if (p.geometry.index) for (const i of p.geometry.index.array) I.push(b + i); else for (let i = 0; i < a.count; i++) I.push(b + i); } return /^rock_07|boulder|moss|Barrel|crate|bag|tyre/.test(name) ? this.hullShape(P) : this.meshShape(P, I); })(); sh ||= cache[kind] = (() => { const v = new J.Vec3(S.x, S.y, S.z), s = this.own(new J.ScaledShape(base, v)); J.destroy(v); return s; })(); }
        this.add(sh, { kind: 'still', name, surface: WOOD.test(name) || trunk ? 'wood' : METAL.test(name) ? 'metal' : /concrete|flats|factory/.test(name) ? 'concrete' : 'rock' }, { x: v.x, y: v.y, z: v.z, q: [Q.x, Q.y, Q.z, Q.w] }); this.counts.props++; } }
  }
  _trunk(h) { const R = []; for (const p of (h.solid || h.lods)[0]) { if (/leaf|branch/i.test(p.material.name)) continue; const a = p.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); if (y > .4 && y < 1.6) R.push(Math.hypot(a.getX(i), a.getZ(i))); } } R.sort((a, b) => a - b); const r = R[Math.floor(R.length * .5)]; return r && r < .6 ? r : .14; }
  step() { this.hits.length = 0; this.jolt.Step(STEP, 1); return this.hits; }
  dispose() { J.destroy(this.jolt); for (const s of this.made) s.Release(); this.made = []; for (const o of [this.v, this.rv, this.q, this.ray_, this.rs, this.hit_, this.bf, this.sf, this.listener, ...Object.values(this.filt).flat()]) J.destroy(o); this.obj = []; }
}
