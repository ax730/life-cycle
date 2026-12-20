// The pocket gopher: lives in burrows, comes up for clover and seeds, and vanishes when something hunts it.
// Burrows are joined by tunnels, so it can pass from one to another out of reach.
import * as THREE from 'three';
import { patch, paint, fbm, C, clamp, lerp, smooth, rr, landH, bare, EDGE } from './world.js';
import { loft, limb, ball, join, mesh } from './animals.js';
import { T } from './tuning.js';

const V = new THREE.Vector3(), o3 = new THREE.Object3D(), damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
let G = null; export const GOPHER_STAND = .165;
function geo() {
  if (G) return G;
  const coat = (c, x, y, z) => { c.set('#7d5f42').lerp(C('#4f3a27'), smooth(.3, .8, fbm(x * 150 + 5, z * 130 + y * 140, 3)) * .5).lerp(C('#9b7a56'), smooth(.5, .75, fbm(x * 170 + 30, z * 150 + y * 90, 2)) * .3); c.lerp(C('#c9b497'), smooth(-.03, -.12, y)); if (z > .3) c.lerp(C('#3f2e20'), smooth(.36, .44, z) * smooth(-.02, .04, y) * .7); };
  const body = join([loft([[-.5, 0, .001, .001, .001], [-.47, .01, .1, .1, .09], [-.34, .03, .175, .165, .145], [-.12, .04, .185, .175, .155], [.1, .04, .175, .165, .15], [.25, .04, .16, .145, .135], [.36, .03, .13, .115, .11], [.44, .015, .085, .075, .07], [.49, .005, .045, .04, .04], [.505, 0, .001, .001, .001]], 64, 32, coat),
    ...[-1, 1].flatMap(s => [ball(s * .108, .088, .36, .026, '#0c0806'), ball(s * .127, .098, .372, .0055, '#ffffff'), ball(s * .142, .112, .25, .04, '#5a412c', .5, 1, .8), ball(s * .017, -.05, .488, .019, '#e2c25e', .8, 1.7, .6), ...[-.3, 0, .3].map(a => limb(.11, .003, .001, c => c.set('#d9cdb8')).rotateX(a * .6).rotateY(s * (1.1 + a * .5)).translate(s * .04, -.005, .45))]), ball(0, .016, .5, .032, '#c07f72', 1.15, .85, .8),
    loft([[-.46, -.02, .03, .03, .03], [-.6, -.035, .022, .022, .022], [-.74, -.045, .012, .012, .012], [-.76, -.045, .001, .001, .001]], 18, 10, c => c.set('#b08a78'))]);
  const skin = c => c.set('#c9a08c'), claw = c => c.set('#efe6d2'), fore = join([limb(.09, .05, .036, (c, x, y, z) => coat(c, x, .05, z)), ...[-.42, -.2, 0, .2, .42].map((a, i) => limb(i === 2 ? .12 : .1, .012, .004, claw).rotateX(.35).rotateY(a).translate(Math.sin(a) * .03, 0, .085)), ball(0, 0, .085, .036, '#c9a08c', 1.1, .6, 1)]), hind = join([limb(.1, .058, .034, (c, x, y, z) => coat(c, x, .05, z)), limb(.12, .026, .02, skin).rotateX(-1.45).translate(0, .0, .095)]);
  return G = { body, fore, hind, m: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide })) };
}
export function makeGopher() {
  const q = geo(), root = new THREE.Group(), body = new THREE.Group(), legs = []; root.add(body); body.add(mesh(q.body, q.m)); for (const s of [-1, 1]) for (const f of [0, 1]) { const a = new THREE.Group(); a.rotation.order = 'YXZ'; a.position.set(s * (f ? .145 : .15), -.085, f ? .24 : -.27); a.add(mesh(f ? q.fore : q.hind, q.m)); body.add(a); legs.push([s, f, a]); }
  return { root, pose({ walk, amp, sit, eat, tick }) { body.rotation.x = -sit * .8 + eat * .12; body.position.y = sit * .07 + Math.abs(Math.sin(walk)) * amp * .018; body.rotation.y = Math.sin(walk) * amp * .07; for (const [s, f, a] of legs) { const w = Math.sin(walk + (f ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI)) * amp; if (f) a.rotation.set(lerp(1.15 - w * .6, .55 + Math.sin(tick * 13) * .12 * eat, Math.max(sit, eat * .8)), s * lerp(.35, -.3, Math.max(sit, eat * .8)), 0); else a.rotation.set(1.5 - w * .55 + sit * .8, s * .2, 0); } } };
}
function moundMesh(n) {
  const g = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; g.deleteAttribute('uv'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), k = 1 + .34 * (fbm(x * 3.5 + 7, z * 3.5 + 2, 3) - .5); p.setXYZ(i, x * k, (y * .34 + .12 * (fbm(x * 9 + 3, z * 9, 2) - .5) * y) * smooth(.05, .42, r) - .04, z * k); } g.computeVertexNormals();
  paint(g, (c, x, y, z) => c.set('#6b4a30').lerp(C('#4a3221'), smooth(.4, .7, fbm(x * 8, z * 8 + 5, 3)) * .7).lerp(C('#8a6544'), smooth(.6, .8, fbm(x * 14 + 9, z * 14, 2)) * .5).lerp(C('#0d0805'), smooth(.36, .2, Math.hypot(x, z)))); const hole = new THREE.CircleGeometry(.3, 20).rotateX(-Math.PI / 2).translate(0, .035, 0); hole.deleteAttribute('uv'); paint(hole, c => c.set('#0a0604'));
  const bits = Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = .75 + (i % 5) * .13; return ball(Math.cos(a) * r, .03, Math.sin(a) * r, .05 + (i % 3) * .02, i % 2 ? '#6b4a30' : '#553a26', 1, .7, 1); }), m = new THREE.InstancedMesh(join([g, hole, ...bits]), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m;
}

export const GopherLife = {
  initGophers() {
    this.burrows = []; for (let i = 0; i < 900 && this.burrows.length < 13; i++) { const p = this.landSpot(1, 1.6, 10); if ((i > 600 || bare(p.x, p.z) > .6) && this.cover(p).d > .5 && this.W.solids.every(q => Math.hypot(q.x - p.x, q.z - p.z) > q.r + .4) && this.burrows.every(b => Math.hypot(b.x - p.x, b.z - p.z) > 2.6)) this.burrows.push({ x: p.x, y: p.y, z: p.z }); }
    this.placeBurrows();
    const m = moundMesh(this.burrows.length); this.burrows.forEach((b, i) => { o3.position.set(b.x, b.y - .005, b.z); o3.rotation.set(0, i * 1.7, 0); o3.scale.setScalar(.2 + (i % 3) * .02); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); this.scene.add(m); for (let i = 0; i < T.start.gopher; i++) this.addGopher({ grow: i < 3 ? 1 : rr(.4, .8) });
  },
  // the player starts beside the mound, in the open, where the gopher can be seen
  surface(e) { const b = this.nearBurrow(e.pos).at; let best = null, bs = -1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = b.x + Math.sin(a) * .42, z = b.z + Math.cos(a) * .42, sc = bare(x, z) + bare(b.x + Math.sin(a) * .9, b.z + Math.cos(a) * .9) - (landH(x, z) < .01 ? 9 : 0) - (this.W.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + .1) ? 5 : 0); if (sc > bs) { bs = sc; best = [x, z, a]; } } e.pos.set(best[0], landH(best[0], best[1]), best[1]); e.yaw = best[2] + Math.PI + .5; e.under = 0; e.base = undefined; e.vel.set(0, 0, 0); },
  nearBurrow(p, not) { let b = null, bd = 1e9; for (const q of this.burrows) if (q !== not) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } return { at: b, d: bd }; },
  addGopher(o = {}) { const n = b => this.of('gopher').filter(g => g.home === b).length, h = o.home || [...this.burrows].sort((a, b) => n(a) - n(b) || Math.random() - .5)[0], at = o.at || new THREE.Vector3(h.x, 0, h.z); at.y = landH(at.x, at.z); return this.add('gopher', at, { grow: 1, home: h, under: o.at ? 0 : 1, timer: rr(1, 8), ...o }); },
  ai_gopher(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && e.under > .9) return this.remove(e); if (e.tunnel) return;
    if (e.fear > 0) { e.fear -= dt; e.munch = 0; e.dash = true; if (this.toward(e, e.home) < .1) { e.move.set(0, 0, 0); e.timer = rr(6, 12); e.out = false; } return; }
    if (e.munch > 0) return; if (e.timer < 0) { e.timer = rr(8, 16); e.out = !e.leaving && !this.env.raining && Math.random() < .75; e.bite = null; if (!e.out && e.under > .8 && Math.random() < .5) { e.home = this.nearBurrow(e.pos, e.home).at; e.tunnel = e.home; return; } }
    if (!e.out) { if (this.nearBurrow(e.pos).d > .09) this.toward(e, e.home); return; }
    const b = e.bite && e.bite.o.dead <= 0 ? e.bite : this.gopherFood(e.pos, 3.2); e.bite = b; if (!b) { e.out = false; return; } if (this.toward(e, b.o.pos) < this.gopherReach(e)) { this.gopherEat(e, b); e.bite = null; e.home = this.nearBurrow(e.pos).at; if (Math.random() < .5) e.out = false; } else if (Math.sin(e.t * 1.7) < -.5) e.move.set(0, 0, 0);
  },
  gopherReach: e => .05 + .07 * e.grow,
  gopherFood(p, r) { const c = this.nearClover(p, r), s = this.nearSeed(p, r), d = q => Math.hypot(q.pos.x - p.x, q.pos.z - p.z); return c && (!s || d(c) < d(s)) ? { o: c, type: 'clover' } : s ? { o: s, type: 'seed' } : null; },
  gopherEat(e, b) { b.type === 'clover' ? this.takeClover(e, b.o) : this.takeSeed(e, b.o); e.munch = e.player ? 1.1 : 2.4; },
  up_gopher(e, dt) {
    const R = T.gopher, p = e.pos, young = .55 + .45 * e.grow, m = Math.min(1, Math.hypot(e.move.x, e.move.z)); e.munch = Math.max(0, (e.munch || 0) - dt); e.energy -= e.player ? dt * T.energyDrain * (e.under > .5 ? .4 : .8) : 0;
    if (e.tunnel) { e.under = lerp(e.under || 0, 1, damp(8, dt)); const t = e.tunnel, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (e.under > .85) { const s = Math.min(d, R.tunnel * young * dt); if (d > .02) { p.x += dx / d * s; p.z += dz / d * s; e.yaw = turn(e.yaw, Math.atan2(dx, dz), damp(8, dt)); } if (d < .03) { p.x = t.x; p.z = t.z; e.tunnel = null; e.home = t; } } p.y = landH(p.x, p.z) - .2 * e.under; e.vel.set(0, 0, 0); return; }
    const sp = (e.dash ? R.run : R.walk * (e.pace || 1)) * young * (e.munch > 0 && !(e.fear > 0) ? 0 : 1) * m, ox = p.x, oz = p.z; e.vel.x = lerp(e.vel.x, e.move.x * sp / Math.max(m, .01) * (m > .03 ? 1 : 0), damp(11, dt)); e.vel.z = lerp(e.vel.z, e.move.z * sp / Math.max(m, .01) * (m > .03 ? 1 : 0), damp(11, dt)); const s = Math.hypot(e.vel.x, e.vel.z); p.x += e.vel.x * dt; p.z += e.vel.z * dt; this.W.block(p); if (landH(p.x, p.z) < .004) this.dry(p, ox, oz); const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
    const b = this.nearBurrow(p), inside = b.d < .13 && m < .05 && !(e.munch > 0); e.under = lerp(e.under || 0, inside ? 1 : 0, damp(inside ? 5 : 9, dt)); if (s > .01) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(11, dt));
    const q = .05, sl = (landH(p.x + Math.sin(e.yaw) * q, p.z + Math.cos(e.yaw) * q) - landH(p.x - Math.sin(e.yaw) * q, p.z - Math.cos(e.yaw) * q)) / (2 * q), rim = Math.max(0, 1 - Math.abs(b.d - .13) / .1) * .035; e.base = e.base === undefined ? landH(p.x, p.z) : lerp(e.base, landH(p.x, p.z) + rim * (1 - e.under), damp(22, dt)); p.y = e.base - .2 * e.under; e.pitch = lerp(e.pitch, -Math.atan(clamp(sl, -1, 1)) + (e.under > .05 && e.under < .95 ? (inside ? .9 : -.8) : 0), damp(9, dt));
    e.walk = (e.walk || 0) + s * dt * 62 / young; e.amp = lerp(e.amp || 0, Math.min(1, s * 5), damp(10, dt)); e.chew = lerp(e.chew || 0, e.munch > 0 ? 1 : 0, damp(8, dt)); e.sit = lerp(e.sit || 0, e.munch > 0 || (s < .02 && e.under < .1 && Math.sin(e.t * .9) > .5) ? 1 : 0, damp(6, dt));
  },
  balanceGophers() { if (this.count('gopher') < T.min.gopher) this.addGopher({ grow: rr(.4, 1) }); const l = this.of('gopher').filter(e => !e.player && !e.staged), x = l.length - T.max.gopher; if (x > 0) l.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; }); },

  // ----- raven: flies like the hawk (hawk.js), but feeds on foot as well -----
  // one step toward a seed or cricket: fly there, land, walk up and eat; returns 'ate', 'gone' or null
  ravenTake(e, o, type, dt) {
    if (o.dead > 0 || o.gone) return 'gone'; if (type === 'egg' && (o.of === 'raven' || o.of === 'bird')) { e.claw = e.dash = false; const b = this.nestUp(o); if (this.hawkTo(e, o.of === 'bird' ? { x: b.x, y: b.crown, z: b.z } : b, dt)) { e.move.set(0, 0, 0); this.takeEggs(e, o); e.munch = 0; return 'ate'; } return null; } const dx = o.pos.x - e.pos.x, dz = o.pos.z - e.pos.z, flat = Math.hypot(dx, dz); e.dash = false;
    if (e.state === 'ground' && flat < 2.6) { if (e.munch > 0) { e.move.set(0, 0, 0); return null; } if (flat < .24) { type === 'egg' ? this.takeEggs(e, o) : type === 'cricket' ? this.takeCricket(e, o) : this.takeSeed(e, o); e.munch = e.player ? .8 : 1.3; e.move.set(0, 0, 0); return 'ate'; } e.move.set(dx / flat, 0, dz / flat); return null; }
    this.hawkUp(e); const ty = o.pos.y + (flat > 1 ? Math.min(6, flat * .35) : .05), dy = ty - e.pos.y, d = Math.hypot(dx, dy, dz); e.move.set(dx, dy, dz).multiplyScalar(Math.min(1, d / 3.5 + .2) / Math.max(d, .01)); e.claw = d < 2; if (flat < .9 && e.pos.y - landH(e.pos.x, e.pos.z) < .35 + e.vel.length() * dt && landH(e.pos.x, e.pos.z) > .01) { e.state = 'ground'; e.claw = false; e.vel.set(0, 0, 0); e.move.set(0, 0, 0); } return null;
  },
  ai_raven(e, dt) {
    const n = this.env, rest = n.dark || n.raining; e.timer -= dt; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 25) return this.remove(e); if (e.prey && !rest) { e.forage = null; return this.ai_hawk(e, dt); } if (rest) { e.prey = e.lock = e.forage = null; e.diving = false; return this.keepUp(e, dt); }
    if (e.forage) { e.move.set(0, 0, 0); e.claw = false; const near = this.nearest(e.pos, 'fox', 4.5); if (near || (e.forage.t += dt) > 45) { e.forage = null; this.hawkUp(e); return; } const f = e.forage, r = this.ravenTake(e, f.o, f.type, dt); if (r) { const nest = f.type === 'egg' ? null : this.nearEggs(e, 5); if (nest) { Object.assign(f, { o: nest, type: 'egg', left: 1, t: 0 }); return; } /* eggs right beside it are not overlooked */ const c = this.nearCricket(e.pos, 2.4), s = this.nearSeed(e.pos, 3), q = c && Math.random() < .6 ? { o: c, type: 'cricket' } : s ? { o: s, type: 'seed' } : null; if (--f.left > 0 && q) Object.assign(f, q); else { e.forage = null; e.cool = rr(50, 100); } /* fed, and back to the others */ } return; }
    if (e.cool < 0 && !(e.munch > 0) && this.mayLeave(e)) { e.cool = rr(60, 110); const q = Math.random() < .28 && this.nearEggs(e, T.raven.sense); if (q) { e.forage = { o: q, type: 'egg', left: 1, t: 0 }; e.plan = null; return; } if (Math.random() < .5) { const p = this.spread('raven', .9, .8, 8), s = this.nearSeed(p, 5); if (s) { e.forage = { o: s, type: 'seed', left: 2 + Math.floor(Math.random() * 4), t: 0 }; e.plan = null; return; } } else { e.prey = this.hawkPrey(e); e.hunt = 0; e.diving = e.seen = false; e.lock = null; e.aimT = 0; e.plan = null; if (e.prey) return; } }
    this.keepUp(e, dt);
  },
  up_raven(e, dt) {
    if (e.state !== 'ground' || (e.player && e.move.y > .35)) return this.up_hawk(e, dt); const p = e.pos, m = Math.min(1, Math.hypot(e.move.x, e.move.z)), quick = e.player && e.dash, sp = e.munch > 0 ? 0 : (quick ? 1.9 : e.player ? 1.1 : .8) * m, mx = e.move.x, mz = e.move.z, ox = p.x, oz = p.z; e.move.set(0, 0, 0); this.up_hawk(e, dt); if (e.state !== 'ground') return; // the hawk's resting pose, then walk
    if (sp > .02) { const k = sp * dt / Math.max(.01, Math.hypot(mx, mz)); p.x += mx * k; p.z += mz * k; this.W.block(p); if (landH(p.x, p.z) < .004) { p.x = ox; p.z = oz; } e.yaw = turn(e.yaw, Math.atan2(mx, mz), damp(8, dt)); e.vel.set(mx * sp, 0, mz * sp); e.gaze = lerp(e.gaze || 0, 0, damp(9, dt)); } e.step = (e.step || 0) + sp * dt * 17; e.strut = lerp(e.strut || 0, sp > .02 ? 1 : 0, damp(9, dt)); e.move.set(mx, 0, mz); if (quick && m > .05 && sp) { e.bound = ((e.bound || 0) + dt * 3.1) % 1; p.y += Math.sin(Math.min(1, e.bound / .6) * Math.PI) * .12; } else e.bound = 0;
  },
};
