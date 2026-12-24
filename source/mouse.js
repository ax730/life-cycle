// The meadow mouse: gathers seeds and crickets, mostly at night, and stays awake all winter.
import * as THREE from 'three';
import { patch, paint, fbm, C, clamp, lerp, smooth, rr, landH, shoreR, shoreDist, COVES, EDGE } from './world.js';
import { loft, limb, ball, join, mesh, withLocal } from './animals.js';
import { T } from './tuning.js';

const V = new THREE.Vector3(), o3 = new THREE.Object3D(), MID = COVES.reduce((a, b) => a + b) / COVES.length, damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
let G = null;
function geo() {
  if (G) return G;
  const fur = (c, x, y, z) => { c.set('#7c5c3c').lerp(C('#4d3823'), fbm(x * 60 + 5, z * 22 + y * 30, 3) * .8).lerp(C('#5a4128'), smooth(.1, .24, y) * .5); c.lerp(C('#e8e0d2'), smooth(-.02, -.1, y)); if (z > .46) c.lerp(C('#c98d84'), smooth(.49, .52, z)); }, pink = c => c.set('#d3a196');
  const body = join([loft([[-.5, -.02, .001, .001, .001], [-.47, -.02, .1, .09, .08], [-.34, .01, .2, .19, .15], [-.14, .03, .225, .215, .17], [.06, .02, .185, .175, .145], [.2, .03, .15, .15, .125], [.33, .02, .125, .12, .105], [.43, -.005, .07, .07, .06], [.5, -.02, .03, .03, .03], [.525, -.02, .001, .001, .001]], 60, 28, fur),
    ...[-1, 1].flatMap(s => [ball(s * .098, .075, .345, .034, '#0b0806'), paint(new THREE.SphereGeometry(.088, 18, 14).scale(.95, 1.1, .22).rotateY(s * .55).rotateX(-.25).translate(s * .115, .18, .215), (c, x, y, z) => c.set('#8a6850').lerp(C('#d8a99a'), smooth(.2, .235, z))), ...[-.35, 0, .35].map(a => limb(.17, .0035, .001, c => c.set('#2b2119')).rotateX(a * .6).rotateY(s * (1.15 + a * .5)).translate(s * .035, -.015, .46))]),
    loft([[-.46, -.03, .032, .032, .032], [-.8, -.06, .022, .022, .022], [-1.15, -.075, .014, .014, .014], [-1.42, -.08, .006, .006, .006], [-1.45, -.08, .001, .001, .001]], 30, 10, c => c.set('#a98072'))]);
  const foot = join([limb(.1, .02, .016, pink), ...[-.3, 0, .3].map(a => limb(.05, .009, .004, pink).rotateY(a).translate(0, 0, .09))]);
  return G = { body, foot, hind: limb(.15, .062, .03, fur), fore: limb(.12, .04, .022, fur) };
}
export function makeMouse() {
  const q = geo(), uni = { uWag: { value: 0 } }, root = new THREE.Group(), body = new THREE.Group(), legs = []; root.add(body);
  body.add(mesh(q.body, withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .95, sheen: .7, sheenRoughness: .5, sheenColor: new THREE.Color(.45, .34, .24), side: THREE.DoubleSide }), 'diffuseColor.rgb*=.78+.44*texture2D(uNoise,vLP.xz*vec2(9.,3.)+vLP.y*5.).r;', { uniforms: uni, vertDecl: 'varying vec3 vLP; uniform float uWag;', vert: 'vLP=position; { float q=max(0.,-position.z-.5); transformed.x+=sin(uWag+position.z*3.)*.16*q+.1*q*q; }' })));
  G.legM ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }));
  for (const s of [-1, 1]) for (const f of [0, 1]) { const a = new THREE.Group(), b = new THREE.Group(); a.rotation.order = b.rotation.order = 'YXZ'; a.position.set(s * (f ? .095 : .14), -.06, f ? .17 : -.22); b.position.z = f ? .12 : .15; a.add(mesh(f ? q.fore : q.hind, G.legM), b); b.add(mesh(q.foot, G.legM)); (f ? body : root).add(a); legs.push([s, f, a, b]); }
  return { root, pose(walk, amp, up) { uni.uWag.value = walk * .4; body.rotation.x = -up * .85; body.position.y = up * .09 + Math.abs(Math.sin(walk)) * amp * .05; body.position.z = -up * .05; for (const [s, f, a, b] of legs) { const w = Math.sin(walk + (f ? 0 : Math.PI) + s * .35) * amp; if (f) { a.rotation.set(lerp(1.15 - w * .75, .35, up), s * lerp(.25, -.35, up), 0); b.rotation.set(lerp(-1.05 + w * .4, .1, up), 0, 0); } else { a.rotation.set(1.05 - w * .7, s * .35, 0); b.rotation.set(-1.02 + w * .6, 0, 0); } } } };
}
const seedMesh = n => { const m = new THREE.InstancedMesh(join(Array.from({ length: 8 }, (_, i) => { const a = i * 2.4, r = .17 * Math.sqrt(i); return ball(Math.cos(a) * r, .07 + (i % 3) * .05, Math.sin(a) * r, .1, i % 2 ? '#d9b45c' : '#b98a3c', .62, .55, 1.2, 9, 7); })), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })), n); m.frustumCulled = false; m.castShadow = true; m.layers.set(1); return m; };

// berries that have fallen under the thicket
const berryMesh = n => { const m = new THREE.InstancedMesh(join([0, 1, 2, 3, 4].map(i => ball(Math.cos(i * 2.4) * .42 * Math.sqrt(i), .3, Math.sin(i * 2.4) * .42 * Math.sqrt(i), .34, ['#7a1634', '#b3202f', '#4a1030'][i % 3], 1, 1, 1, 10, 8))), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3 })), n); m.frustumCulled = false; m.castShadow = true; m.layers.set(1); return m; };
export const MouseLife = {
  initMice() { this.initDens(); this.bushes = this.W.solids.filter(s => s.bush).sort((a, b) => Math.hypot(a.x - Math.cos(MID) * 14, a.z - Math.sin(MID) * 14) - Math.hypot(b.x - Math.cos(MID) * 14, b.z - Math.sin(MID) * 14)); { const l = []; for (const b of this.bushes) if (l.length < 8 && l.every(q => Math.hypot(q.x - b.x, q.z - b.z) > 5)) l.push(b); this.bushes = l; for (const q of this.places) l.push(...q.shelter.filter(s => !s.fox)); } /* and the cracks, hollows and thickets farther out */ /* well apart, so the mice are too */ this.seeds = Array.from({ length: 210 }, (_, i) => { const by = i % 2 ? this.bushes[(i >> 1) % this.bushes.length] : null; return { by, pos: this.seedSpot(by), dead: 0, fresh: true, yaw: rr(0, 6) }; }); this.seedM = seedMesh(this.seeds.length); this.scene.add(this.seedM); if (this.placeOf('berry')) { const n0 = this.seeds.length; for (let i = 0; i < 40; i++) this.seeds.push({ berry: true, bi: i, pos: this.berrySpot(), dead: 0, fresh: true, yaw: rr(0, 6) }); this.berryM = berryMesh(this.seeds.length - n0); this.scene.add(this.berryM); } for (let i = 0; i < T.start.mouse; i++) this.addMouse({ grow: i < 4 ? 1 : rr(.3, .8) }); },
  // seeds lie in the open corner and around every mouse's home bush
  // each seed grows back near the same bush, so no mouse ever empties its own patch for good
  seedSpot(h) { if (!h) return this.landSpot(.95, .6, 8); for (let i = 0; i < 12; i++) { const a = rr(0, 6.28), r = h.r + rr(.2, 3), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (shoreDist(x, z) > .3 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .06) && this.foodAt(x, z)) return new THREE.Vector3(x, landH(x, z), z); } return this.landSpot(.95, .6, 8); },
  emptiest() { const n = b => this.of('mouse').filter(m => m.home === b).length; return [...this.bushes].sort((a, b) => n(a) - n(b) || Math.random() - .5)[0]; },
  addMouse(o = {}) { const h = o.home || this.emptiest(), a = rr(0, 6.28), at = o.at || V.set(h.x + Math.cos(a) * (h.r + .15), 0, h.z + Math.sin(a) * (h.r + .15)).clone(); at.y = landH(at.x, at.z); return this.add('mouse', at, { grow: 1, home: h, ...o }); },
  cover(p) { let b = null, bd = 1e9; for (const s of this.W.solids) if (s.bush) { const d = Math.hypot(s.x - p.x, s.z - p.z) - s.r; if (d < bd) { bd = d; b = s; } } return { bush: b, d: bd }; },
  stepSeeds(dt) { let ch = false; this.seeds.forEach((s, i) => { if (s.dead > 0 && (s.dead -= dt) <= 0) { s.pos.copy(s.berry ? this.berrySpot() : this.seedSpot(s.by)); s.fresh = true; } if (!s.fresh) return; s.fresh = false; ch = true; o3.position.copy(s.pos); if (s.dead > 0) o3.position.y = -99; o3.rotation.set(0, s.yaw, 0); o3.scale.setScalar(s.berry ? .032 : .05); o3.updateMatrix(); (s.berry ? this.berryM : this.seedM).setMatrixAt(s.berry ? s.bi : i, o3.matrix); }); if (ch) { this.seedM.instanceMatrix.needsUpdate = true; if (this.berryM) this.berryM.instanceMatrix.needsUpdate = true; } },
  nearSeed(p, range) { let b = null, bd = range; for (const s of this.seeds) if (s.dead <= 0) { const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z); if (d < bd) { bd = d; b = s; } } return b; },
  takeSeed(e, s) { s.dead = rr(18, 34); s.fresh = true; this.gain(e, s.berry ? 'berry' : 'seed'); e.munch = 1.6; this.on.gnat?.(e); },
  ai_mouse(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 5) return this.remove(e); if (e.munch > 0) return;
    if (e.fear > 0) { e.fear -= dt; const c = e.home; e.dash = true; if (this.toward(e, c) < c.r * .6) { e.move.set(0, 0, 0); e.timer = rr(4, 9); } return; } // bolt for the bush
    const s = this.nearest(e.pos, 'snake', .9, q => q.vel.length() > .19 || q.pos.distanceTo(e.pos) < .17 || q.st > 0); if (s && Math.random() < dt * 5) { e.fear = rr(2, 4); e.home = this.cover(e.pos).bush; return; }
    if (e.timer < 0) { e.timer = rr(5, 12); e.out = Math.random() < (this.env.dark || this.env.season === 3 ? .95 : .5); e.bite = null; } // by day it mostly keeps to cover
    if (!e.out) { const d = Math.hypot(e.home.x - e.pos.x, e.home.z - e.pos.z); if (d > e.home.r * .7) this.toward(e, e.home); return; }
    const b = e.bite && e.bite.dead <= 0 ? e.bite : (this.env.season === 2 && Math.random() < .5 && this.nearAcorn(e.pos, 5)) || this.nearSeed(e.pos, 4); e.bite = b; if (!b) { e.out = false; return; } const d = this.toward(e, b.pos); if (d < this.biteReach(e)) { b.nut ? this.eatAcorn(e, b) : this.takeSeed(e, b); e.bite = null; } else { e.dash = d > .5; if (Math.sin(e.t * 1.9) < -.45) e.move.set(0, 0, 0); } // scurry, stop, listen
  },
  up_mouse(e, dt) {
    const M = T.mouse, sp = (e.dash ? M.run : M.walk * (e.pace || 1)) * (.55 + .45 * e.grow) * (e.munch > 0 && !e.fear ? 0 : 1), p = e.pos; e.munch = Math.max(0, (e.munch || 0) - dt); e.vel.x = lerp(e.vel.x, e.move.x * sp, damp(12, dt)); e.vel.z = lerp(e.vel.z, e.move.z * sp, damp(12, dt)); const s = Math.hypot(e.vel.x, e.vel.z), ox = p.x, oz = p.z;
    p.x += e.vel.x * dt; p.z += e.vel.z * dt; this.W.block(p, 'mouse'); if (landH(p.x, p.z) < .004 && this.env.season !== 3) this.dry(p, ox, oz); const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
    if (s > .01) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(12, dt)); const g = Math.max(landH(p.x, p.z), this.env.season === 3 ? 0 : -9), q = .03, sl = (landH(p.x + Math.sin(e.yaw) * q, p.z + Math.cos(e.yaw) * q) - landH(p.x - Math.sin(e.yaw) * q, p.z - Math.cos(e.yaw) * q)) / (2 * q); p.y = lerp(p.y, g, damp(25, dt)); e.pitch = lerp(e.pitch, -Math.atan(clamp(sl, -1.2, 1.2)), damp(10, dt));
    e.walk = (e.walk || 0) + s * dt * 105 / (.45 + .55 * e.grow); e.sit = lerp(e.sit || 0, e.munch > 0 || (s < .02 && Math.sin(e.t * .8) > .55) ? 1 : 0, damp(7, dt)); e.energy -= e.player ? dt * T.energyDrain * .8 : 0;
  },
  balanceMice() { const n = this.count('mouse'); if (n < T.min.mouse) this.addMouse({ grow: rr(.3, 1) }); const l = this.of('mouse').filter(e => !e.player && !e.staged && !e.fam && !(e.nurse > 0)), x = l.length - T.max.mouse; if (x > 0) l.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; }); },
};
