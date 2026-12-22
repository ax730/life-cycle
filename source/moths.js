// Moths: food for the bats, the frogs and the spiders. By day they sit flat on the bark of a tree; at dusk they flutter out
// over the flowers and the meadow. Some hear a bat coming and swerve or drop. None in winter.
import * as THREE from 'three';
import { landH, rr, lerp, patch } from './world.js';
import { surf } from './squirrel.js';

const N = 64, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Vector3(), O = new THREE.Vector3(), A = {}, ease = k => k * k * (3 - 2 * k), TAN = ['#b9a27c', '#8f7a5a', '#d6c8a6', '#6f5f49', '#a88f74'];
// half a moth, lying flat with its head at +z: a fore wing, a hind wing and half the body
function half(s) {
  const p = [], c = [], a = new THREE.Color(), tri = (l, col) => { for (const [x, y, z] of s > 0 ? l : [l[0], l[2], l[1]]) { p.push(x * s, y, z); a.set(col).multiplyScalar(.8 + Math.abs(x) * .5); c.push(a.r, a.g, a.b); } };
  // rounded wings: a fan of points, the edge a little paler, a dark band and an eye spot on the fore wing
  const fan = (o, l, col, y) => { for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], m = (q, k) => [o[0] + (q[0] - o[0]) * k, y, o[1] + (q[1] - o[1]) * k]; tri([[o[0], y, o[1]], m(a, .62), m(b, .62)], col[0]); tri([m(a, .62), m(a, .8), m(b, .62)], col[1]); tri([m(b, .62), m(a, .8), m(b, .8)], col[1]); tri([m(a, .8), m(a, 1), m(b, .8)], col[2]); tri([m(b, .8), m(a, 1), m(b, 1)], col[2]); } };
  fan([.03, .12], [[.04, .3], [.35, .42], [.7, .44], [.93, .34], [.98, .2], [.88, .02], [.68, -.12], [.4, -.18], [.04, -.12]], ['#ffffff', '#8a745c', '#e4d8c2'], .004); tri([[.44, .009, .2], [.54, .009, .14], [.54, .009, .26]], '#4a3a2c');
  fan([.03, -.04], [[.6, -.05], [.7, -.22], [.62, -.42], [.42, -.55], [.2, -.52], [.05, -.36]], ['#e9dfca', '#b5a48a', '#efe6d4'], -.004);
  for (const [z0, z1, w0, w1] of [[.42, .3, .02, .09], [.3, .05, .09, .1], [.05, -.42, .1, .015]]) { tri([[0, .07, z0], [w1, .02, z1], [w0, .02, z0]], '#9a8a72'); tri([[0, .07, z0], [0, .08, z1], [w1, .02, z1]], '#b3a288'); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}
export const MothLife = {
  initMoths() {
    const trees = this.W.trees; this.moths = Array.from({ length: N }, (_, i) => {
      const c = this.spread('moth', .95, .5, 10), t = trees.reduce((b, q) => Math.hypot(q.x - c.x, q.z - c.z) + Math.random() * 14 < Math.hypot(b.x - c.x, b.z - c.z) ? q : b), L = t.limbs[0]; c.y = Math.max(0, landH(c.x, c.z)) + (i % 4 ? rr(.7, 2.8) : rr(.25, .5)); surf(L, rr(.09, .3), Math.random(), A);
      return { moth: true, c, k: [rr(.5, 1.1), rr(.9, 1.7), rr(.5, 1.1), rr(0, 9), rr(0, 9), rr(0, 9)], bark: A.p.clone().addScaledVector(A.n, .004), n: A.n.clone(), up: A.a.clone(), pos: A.p.clone(), out: 0, wait: rr(0, 14), dead: 0, yaw: rr(0, 6), size: rr(.013, .021) }; });
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })); this.mothM = [1, -1].map(s => { const g = half(s); g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.layers.set(1); this.moths.forEach((q, i) => m.setColorAt(i, new THREE.Color(TAN[i % 5]))); this.scene.add(m); return m; });
  },
  // warm, dry nights; the last ones in early autumn
  mothTime() { const e = this.env; return (e.dark || e.t > .59) && !e.raining && (e.season < 2 || (e.season === 2 && e.through < .6)); },
  stepMoths(dt) {
    const e = this.env, none = e.season === 3 || (e.season === 2 && e.through > .75), fly = this.mothTime(), t = this.t; for (const m of this.mothM) m.visible = !none; if (none) { for (const m of this.moths) { m.dead = Math.max(m.dead, 1); m.out = 0; } return; }
    this.moths.forEach((m, i) => {
      if (m.dead > 0) { m.dead -= dt; m.out = 0; m.pos.copy(m.bark); }
      m.wait = fly ? m.wait - dt : m.out > 0 ? m.wait : rr(0, 14); const go = fly && m.wait < 0, far = Math.max(4, m.c.distanceTo(m.bark)); m.out = m.dead > 0 ? 0 : Math.min(1, Math.max(0, m.out + (go ? 1 : -1) * dt * 1.7 / far));
      const k = m.k, a = ease(m.out), flap = a > 0 && a < .02 ? a * 50 : a > 0 ? 1 : 0; O.copy(m.pos); m.pos.set(m.c.x + Math.sin(t * k[0] + k[3]) * 1.1 + Math.sin(t * 3.1 + k[4]) * .16, m.c.y + Math.sin(t * k[1] + k[4]) * .22 + Math.sin(t * 4.7 + k[5]) * .07, m.c.z + Math.cos(t * k[2] + k[5]) * 1.1 + Math.cos(t * 3.7 + k[3]) * .16).lerp(m.bark, 1 - a); if (m.off) this.swerve(m, dt);
      if (this.eye && !(m.dead > 0) && m.pos.distanceToSquared(this.eye) > 1600) { M.makeScale(0, 0, 0); this.mothM[0].setMatrixAt(i, M); this.mothM[1].setMatrixAt(i, M); return; }
      if (flap) { const dx = m.pos.x - O.x, dz = m.pos.z - O.z; if (dx * dx + dz * dz > 1e-8) { const w = Math.atan2(dx, dz); m.yaw += Math.atan2(Math.sin(w - m.yaw), Math.cos(w - m.yaw)) * Math.min(1, dt * 7); } Y.set(0, 1, 0); Z.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)); } else { Y.copy(m.n); Z.copy(m.up).addScaledVector(Y, -m.up.dot(Y)).normalize(); }
      X.crossVectors(Y, Z); R.makeBasis(X, Y, Z); const beat = flap ? .25 + Math.sin(t * 62 + i) * .95 * flap : -.06; S.setScalar(m.dead > 0 ? 0 : m.size); for (const [j, s] of [1, -1].entries()) { Q.setFromAxisAngle(O.set(0, 0, 1), beat * s); M.makeRotationFromQuaternion(Q).premultiply(R).scale(S).setPosition(m.pos); this.mothM[j].setMatrixAt(i, M); }
    }); for (const m of this.mothM) m.instanceMatrix.needsUpdate = true;
  },
  // ----- insects that get out of the way -----
  // off to the side, or straight down; it drifts back to where it was
  dodge(g, from) { const s = g.moth ? rr(.9, 1.5) : rr(.45, .75); X.subVectors(g.pos, from).setY(0).normalize(); g.off = new THREE.Vector3(-X.z, 0, X.x).multiplyScalar(Math.random() < .5 ? s : -s).addScaledVector(X, s * .4); g.off.y = g.moth && Math.random() < .5 ? -s : rr(-.3, .5) * s; g.off.y = Math.max(g.off.y, Math.max(0, landH(g.pos.x, g.pos.z)) + .12 - g.pos.y); g.offT = 0; },
  swerve(g, dt) { g.offT += dt; const k = g.offT < .28 ? g.offT / .28 : Math.max(0, 1 - Math.max(0, g.offT - .9) / 2); g.pos.addScaledVector(g.off, ease(k)); if (k <= 0) g.off = null; },
  nearMoth(p, r) { let b = null, bd = r; for (const m of this.moths) if (m.dead <= 0 && m.out > .25) { const d = m.pos.distanceTo(p); if (d < bd) { bd = d; b = m; } } return b; },
  // what a bat eats: gnats and moths. A firefly is bitter and poisonous
  nearBatFood(p, r) { const g = this.nearGnat(p, r), m = this.nearMoth(p, g ? g.pos.distanceTo(p) : r); return m || g; },
  nearFirefly(p, r) { let b = null, bd = r; for (const f of this.fireflies) if (f.dead <= 0) { const d = f.pos.distanceTo(p); if (d < bd) { bd = d; b = f; } } return b; },
  // a bat closes in on one insect: it may swerve at the last moment, and then the bat has to turn round and try again
  batTry(e, g, reach) {
    if (g.dead > 0 || e.chewing > this.t) return null; const d = g.pos.distanceTo(e.pos), fly = g.beat !== undefined;
    if (d < (g.moth ? .8 : .5) && !fly && !(g.wary > this.t)) { g.wary = this.t + 1.5; if (Math.random() < (g.moth ? .84 : .8)) { this.dodge(g, e.pos); return 'miss'; } }
    if (d > reach + e.vel.length() * .012) return null; e.chewing = this.t + (e.player ? 3 : .4); if (fly) { this.dodge(g, e.pos); g.wary = this.t + 5; this.on.spit?.(e); return 'spat'; } this.batEat(e, g); return 'ate';
  },
};
