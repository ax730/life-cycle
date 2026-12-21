// How animals get about: sliding along the water's edge instead of sticking to it, little jumps, and birds hopping from perch to perch.
import * as THREE from 'three';
import { landH, lerp, rr } from './world.js';

const V = new THREE.Vector3(), JUMP = { mouse: 1.45, lizard: 1.15, gopher: 1.05, rabbit: 2.7, fox: 3.1 };
const damp = (k, dt) => 1 - Math.exp(-k * dt), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const MoveLife = {
  // a step that would end in the water goes along the bank instead
  dry(p, ox, oz) {
    const r = Math.max(.1, Math.hypot(ox, oz)), tx = -oz / r, tz = ox / r, d = (p.x - ox) * tx + (p.z - oz) * tz; p.x = ox + tx * d; p.z = oz + tz * d;
    if (landH(p.x, p.z) < .004) { const n = Math.abs(d) + .002; p.x += ox / r * n; p.z += oz / r * n; if (landH(p.x, p.z) < .004) { p.x = ox; p.z = oz; } }
  },
  // a small jump for animals on foot; the height is added on top of where the ground puts them
  jumpUp(e) { if (e.hopY > 0 || !JUMP[e.kind] || e.munch > 0 || e.under > .2 || e.leap) return false; e.hopV = JUMP[e.kind] * (.65 + .35 * e.grow); e.hopY = .001; this.on.flutter && e.kind === 'rabbit' && this.witness(e); return true; },
  stepJump(e, dt) { if (!(e.hopY > 0)) return; e.hopV -= 9.81 * dt; e.hopY = Math.max(0, e.hopY + e.hopV * dt); e.pos.y += e.hopY; },

  // on a face too steep to stand on, a bird slips down to where it can
  footing(e, dt) { if (e.inLog) return false; const p = e.pos, q = this.W.slope(p.x, p.z); if (q.s < 1.1) return false; p.x += q.x * dt * 1.1; p.z += q.z * dt * 1.1; return true; },

  // ----- birds -----
  // rocks, logs and dead branches on the ground: every one with a top flat enough to stand on
  lowPerches() {
    const W = this.W, l = [], ok = p => l.every(q => Math.hypot(q.x - p.x, q.z - p.z) > .16) && this.birdSpots.every(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > .16) && W.trees.every(t => Math.hypot(t.x - p.x, t.z - p.z) > t.r + .1);
    for (const r of W.rocks) if (!r.log) { let b = null, bs = 1e9; for (let i = 0; i < 17; i++) { const a = i * .785, d = i ? r.r * (i < 9 ? .22 : .42) : 0, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d, s = W.slope(x, z).s - W.climb(x, z) * .5 + d * .3; if (s < bs) { bs = s; b = { x, y: W.climb(x, z) + .004, z, g: r.r * .5 }; } } if (b && W.slope(b.x, b.z).s < .9 && b.y > landH(b.x, b.z) + .05 && ok(b)) l.push(b); }
    for (const p of W.hops) if (W.climb(p.x, p.z) < p.y + .03 && ok(p)) l.push(p); this.hops = l;
  },
  // every place a bird can sit: bushes, stumps, rocks, the dead tree; branches of big trees as well
  perches(e) { const k = e.kind, big = k !== 'bird', C = this.perchC ||= {}; if (C[k]) return C[k]; const grip = { bird: .008, raven: .018 }[k] || .03, low = this.hops.filter(p => p.g >= grip); /* a big foot needs a thicker branch */ return C[k] = big ? [...this.birdSpots.filter(p => !this.nests.some(b => b.x === p.x && b.z === p.z)), ...this.treeSpots, ...(this.placeOf('seep')?.stand || []), ...low] : [...this.birdSpots, ...this.treeSpots, ...low]; },
  nearPerch(e, r, ahead) { let b = null, bs = r; const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); for (const p of this.perches(e)) { const dx = p.x - e.pos.x, dy = p.y - e.pos.y, dz = p.z - e.pos.z, d = Math.hypot(dx, dy, dz); if (d < .12 || d > r || dy > r * .5) continue; const front = (dx * fx + dz * fz) / Math.max(d, .01); if (ahead !== undefined && front < ahead) continue; const s = d * (1.35 - .35 * front); if (s < bs) { bs = s; b = p; } } return b; },
  // one hop through the air, with a beat of the wings, to a perch or to the ground
  hopTo(e, to, perch) { const d = Math.hypot(to.x - e.pos.x, to.z - e.pos.z); e.yaw = turn(e.yaw, Math.atan2(to.x - e.pos.x, to.z - e.pos.z), d > .02 ? 1 : 0); e.jump = { t: 0, dur: .2 + d * .16 + Math.max(0, e.pos.y - to.y) * .12, h: .05 + d * .16, from: e.pos.clone(), to: new THREE.Vector3(to.x, to.y, to.z), perch }; e.munch = 0; },
  stepHop(e, dt) {
    const j = e.jump; j.t = Math.min(1, j.t + dt / j.dur); V.copy(e.pos); e.pos.lerpVectors(j.from, j.to, j.t); e.pos.y += Math.sin(j.t * Math.PI) * j.h; e.vel.copy(e.pos).sub(V).divideScalar(Math.max(dt, .001)); const far = j.from.distanceTo(j.to) > .35; e.open = lerp(e.open || 0, far && j.t < .85 ? .8 : 0, damp(18, dt)); e.beat = (e.beat || 0) + dt * 46; e.bank = 0; e.pitch = lerp(e.pitch, 0, damp(10, dt)); e.hopT = j.t < .9 ? .3 : 0;
    if (j.t >= 1) { e.pos.copy(j.to); e.vel.set(0, 0, 0); e.state = j.perch ? 'perch' : 'ground'; e.jump = null; e.jumpRest = .12; }
  },
  // what a bird does when you steer it while it sits: on to the next perch that way, or down to the ground
  hopOff(e, dx, dz) { if (e.jump || e.jumpRest > 0) return; e.yaw = Math.atan2(dx, dz); const p = this.nearPerch(e, 2.2, .75); if (p) return this.hopTo(e, p, true); const d = .5, x = e.pos.x + Math.sin(e.yaw) * d, z = e.pos.z + Math.cos(e.yaw) * d, g = this.W.climb(x, z); if (landH(x, z) < .01 || e.pos.y - g > 1.6) return this.takeOff(e); this.hopTo(e, { x, y: g, z }, false); },
  // the ground just ahead of a flying bird, for landing
  groundAhead(e) { const s = Math.hypot(e.vel.x, e.vel.z), h = Math.max(0, e.pos.y - this.W.climb(e.pos.x, e.pos.z)), d = Math.min(5, .5 + h * .9 + s * .25); for (let i = 0; i < 24; i++) { const a = e.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, x = e.pos.x + Math.sin(a) * d, z = e.pos.z + Math.cos(a) * d; if (landH(x, z) > .02 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .15) && this.W.trees.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .4)) return new THREE.Vector3(x, landH(x, z), z); } return null; },
  // a hawk, owl or raven comes down on open ground; true once it stands
  settleDown(e, p) { this.hawkUp(e); const dx = p.x - e.pos.x, dz = p.z - e.pos.z, flat = Math.hypot(dx, dz), dy = p.y + (flat > 1 ? Math.min(4, flat * .3) : 0) - e.pos.y, d = Math.hypot(dx, dy, dz); e.move.set(dx, dy, dz).multiplyScalar(Math.min(1, d / 4 + .16) / Math.max(d, .01)); e.claw = d < 1.5; if (flat < .8 && e.pos.y - this.W.climb(e.pos.x, e.pos.z) < .35 + e.vel.length() * .02 && landH(e.pos.x, e.pos.z) > .01) { e.state = 'ground'; e.claw = false; e.vel.set(0, 0, 0); e.move.set(0, 0, 0); return true; } return false; },
  // a wild songbird on a perch now and then hops to the one beside it
  idleHop(e) { const p = this.nearPerch(e, 1.5); if (p && !this.list.some(b => b !== e && b.kind === 'bird' && b.state === 'perch' && Math.hypot(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z) < .12)) { this.hopTo(e, p, true); e.timer = rr(2, 6); return true; } return false; },
};
