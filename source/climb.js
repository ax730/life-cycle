// Snakes climbing: up the trunk of a tree and along a branch, or up through a bush, and down again.
import * as THREE from 'three';
import { landH, lerp } from './world.js';

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), ray = new THREE.Raycaster(), V = new THREE.Vector3(), S = new THREE.Vector3(), T0 = new THREE.Vector3(), O = new THREE.Vector3();
const damp = (k, dt) => 1 - Math.exp(-k * dt), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// a route is a line over the surface: points p with the direction n away from the surface, and the distance d along it
const finish = p => { const r = { p: [], len: 0 }; for (const q of p) { const b = r.p[r.p.length - 1], d = b ? b.p.distanceTo(q.p) : 0; if (b && d < .02) continue; r.len += d; q.d = r.len; r.p.push(q); } return r; };
const at = (r, s, p, n, t) => { let i = 1; while (i < r.p.length - 1 && r.p[i].d < s) i++; const a = r.p[i - 1], b = r.p[i], k = (s - a.d) / Math.max(1e-4, b.d - a.d); p.lerpVectors(a.p, b.p, k); n.lerpVectors(a.n, b.n, k).normalize(); t.subVectors(b.p, a.p).normalize(); };

function treeRoute(s) {
  if (s.route) return s.route; const w = s.way, rad = t => w.R0 * lerp(1, .55, t) * (1 + 1.1 * Math.exp(-14 * t)), LT = w.trunk.getLength();
  const hit = (o, d, far) => { ray.set(o, d); ray.far = far; return ray.intersectObject(s.skin, false)[0]; };
  const j = w.trunk.getPointAt(w.t), top = Math.min(1, w.t + w.R1 / LT), a0 = Math.atan2(s.x - j.x, s.z - j.z), axis = w.trunk.getPointAt(top);
  const bark = (t, a) => { const P = w.trunk.getPointAt(t), R = rad(t), o = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), h = hit(P.clone().addScaledVector(o, R * 2 + .5), o.clone().negate(), R * 2 + .5); return h && { p: h.point.clone(), n: h.face.normal.clone(), off: Math.abs(Math.hypot(h.point.x - P.x, h.point.z - P.z) - R) > R * .45 }; };
  let best = null; for (const da of [.8, -.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3]) { const l = [], N = Math.ceil(LT * top / .3); let bad = 0; for (let i = 0; i <= N; i++) { const q = bark(i / N * top, a0 + da); if (!q || q.off) { bad++; continue; } if (q.p.y > landH(q.p.x, q.p.z) + .03) l.push(q); } if (!best || bad < best.bad) best = { bad, l, da }; if (!bad) break; } // the side of the trunk with no branches in the way
  const p = best.l, f = p[0].p, o = V.set(Math.sin(a0 + best.da), 0, Math.cos(a0 + best.da)), g = f.clone().addScaledVector(o, .14); g.y = landH(g.x, g.z); p.unshift({ p: g, n: UP.clone() });
  for (const k of [.66, .33]) { const q = bark(top, a0 + best.da * k); if (q && !q.off) p.push(q); } // around the trunk to the branch, then along the top of it
  const LB = w.branch.getLength() * w.u, M = Math.ceil(LB / .12); for (let i = 1; i < M; i++) { const u = i / M * w.u, P = w.branch.getPoint(u), R = w.R1 * lerp(1, .55, u); if (Math.hypot(P.x - axis.x, P.z - axis.z) < rad(top) * 1.05) continue; const h = hit(P.clone().addScaledVector(UP, R * 2 + .3), DOWN, R * 4 + .6); if (h && Math.abs(h.point.y - P.y) < R * 2 + .08) p.push({ p: h.point.clone(), n: h.face.normal.clone() }); }
  p.push({ p: new THREE.Vector3(s.x, s.y, s.z), n: UP.clone() });
  for (let k = 0; k < 3; k++) for (let i = 2; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (a.p.distanceTo(b.p) < .16) continue; const n = a.n.clone().add(b.n).normalize(), m = a.p.clone().lerp(b.p, .5), h = hit(m.clone().addScaledVector(n, .7), n.clone().negate(), 1.1); p.splice(i++, 0, h ? { p: h.point.clone(), n: h.face.normal.clone() } : { p: m, n }); } // close the gaps along the bark, so it never cuts through the wood
  s.route = finish(p); s.route.bad = best.bad; return s.route;
}
function bushRoute(b, from) {
  const a = Math.atan2(from.x - b.x, from.z - b.z), o = { x: Math.sin(a), z: Math.cos(a) }, R = b.r + .14, g = landH(b.x + o.x * R, b.z + o.z * R), h = b.crown - g, p = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10 * 1.5, c = Math.cos(t), s = Math.sin(t); p.push({ p: new THREE.Vector3(b.x + o.x * R * c, g + h * s, b.z + o.z * R * c), n: i ? new THREE.Vector3(o.x * c / R, s / h, o.z * c / R).normalize() : UP.clone() }); } return finish(p);
}

export const ClimbLife = {
  treeRoute, bushRoute,
  // where a nest is when it is up in something: the branch or the bush
  nestUp(q) { return q.of === 'raven' ? q.crook ||= this.nearCrook(q.pos, null, true).at : q.of === 'bird' ? this.nestBush(q.pos).bush : null; },
  // the snake goes to the foot of a tree or bush and up; true once it is at the top
  climbTo(e, to, dt) {
    if (e.up) { const u = e.up; u.way = u.to === to ? 1 : -1; if (u.to === to && to.way && u.s > u.r.len - 1.5) this.makeRoom(to, e); return u.to === to && u.s > u.r.len - .03; }
    const r = to.way ? treeRoute(to) : bushRoute(to, e.pos), f = r.p[0].p; let x = f.x, z = f.z, d = Math.hypot(x - e.pos.x, z - e.pos.z);
    if (d < .1) { e.up = { to, r, s: 0, way: 1, side: 0, n: UP.clone() }; e.high = true; e.move.set(0, 0, 0); return false; }
    if (to.way) { const c = to.tree, R = Math.hypot(x - c.x, z - c.z), m = Math.hypot(e.pos.x - c.x, e.pos.z - c.z), a = Math.atan2(e.pos.x - c.x, e.pos.z - c.z), da = wrap(Math.atan2(x - c.x, z - c.z) - a); if (m < R + 1.2 && Math.abs(da) > .5) { const b = a + Math.sign(da) * .5; x = c.x + Math.sin(b) * (R + .35); z = c.z + Math.cos(b) * (R + .35); } } // round the trunk to the right side
    const dx = x - e.pos.x, dz = z - e.pos.z, l = Math.max(.01, Math.hypot(dx, dz)); e.move.set(dx / l, 0, dz / l); return false;
  },
  // moves a snake that is up in something; it always goes on until it is at the top or back on the ground
  up_climb(e, dt) {
    const u = e.up, len = this.lengthOf(e), stop = u.way > 0 ? u.s >= u.r.len : !u.way, sp = stop ? 0 : .5 * (.6 + .4 * e.grow) * (e.dash && e.player ? 1.5 : 1); e.v = lerp(e.v || 0, sp, damp(5, dt)); e.ph = (e.ph || 0) + e.v * dt * 6.283 / (len * .4);
    u.s = Math.min(u.r.len, u.s + e.v * u.way * dt); if (u.s <= 0 && u.way < 0) { e.pos.copy(u.r.p[0].p); e.up = null; e.vel.set(0, 0, 0); return; } u.s = Math.max(0, u.s);
    at(u.r, u.s, V, O, T0); u.n.lerp(O, damp(9, dt)).normalize(); S.crossVectors(O, T0).normalize(); u.side = lerp(u.side, u.way < 0 ? .06 : 0, damp(2.5, dt)); const ends = Math.min(1, u.s / .25, (u.r.len - u.s) / .25);
    V.addScaledVector(S, (.032 * Math.sin(e.ph) + u.side) * Math.max(0, ends) * (.4 + .6 * e.grow)); e.vel.copy(V).sub(e.pos).divideScalar(Math.max(dt, .001)).clampLength(0, 1); e.pos.copy(V); if (Math.hypot(T0.x, T0.z) > .3 && u.way) e.yaw = Math.atan2(T0.x * u.way, T0.z * u.way);
    const l = e.trail[0], y = l.n ? l.y : landH(l.x, l.z); if (Math.hypot(l.x - V.x, y - V.y, l.z - V.z) > len / 70) { e.trail.unshift({ x: V.x, y: V.y, z: V.z, n: O.clone() }); if (e.trail.length > 150) e.trail.pop(); }
    e.reach = 0; e.st = 0; e.rear = lerp(e.rear || 0, 0, damp(3, dt)); if (e.bulge) { e.bulge += dt * .028; if (e.bulge > .55) e.bulge = 0; } e.energy -= e.player ? dt * .004 : 0;
  },
};
