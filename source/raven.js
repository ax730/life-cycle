// The raven: flies like the hawk (hawk.js), but feeds on foot as well. How the five live together is in flock.js.
import { lerp, rr, landH } from './world.js';
import { T } from './tuning.js';

const damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
export const RavenLife = {
  // one step toward a seed or cricket: fly there, land, walk up and eat; returns 'ate', 'gone' or null
  ravenTake(e, o, type, dt) {
    if (o.dead > 0 || o.gone) return 'gone'; if (type === 'egg' && (o.of === 'raven' || o.of === 'bird')) { e.claw = e.dash = false; const b = this.nestUp(o); if (this.hawkTo(e, o.of === 'bird' ? { x: b.x, y: b.crown, z: b.z } : b, dt) && !this.guarded(o)) { e.move.set(0, 0, 0); this.takeEggs(e, o); e.munch = 0; return 'ate'; } return null; } const dx = o.pos.x - e.pos.x, dz = o.pos.z - e.pos.z, flat = Math.hypot(dx, dz); e.dash = false;
    if (e.state === 'ground' && flat < 2.6) { if (e.munch > 0) { e.move.set(0, 0, 0); return null; } if (flat < .24) { if (type === 'egg' && this.guarded(o)) { e.move.set(0, 0, 0); return null; } type === 'egg' ? this.takeEggs(e, o) : type === 'cricket' ? this.takeCricket(e, o) : this.takeSeed(e, o); e.munch = e.player ? .8 : 1.3; e.move.set(0, 0, 0); return 'ate'; } e.move.set(dx / flat, 0, dz / flat); return null; }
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
