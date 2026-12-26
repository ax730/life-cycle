// Songbirds: one body and one behaviour in three skins. Sparrows stay all winter; wrens and robins fly south.
import * as THREE from 'three';
import { patch, paint, fbm, C, clamp, lerp, smooth, rr, landH, shoreDist, COVES, EDGE } from './world.js';
import { loft, limb, ball, join, mesh } from './animals.js';
import { T } from './tuning.js';

export const BIRDS = ['sparrow', 'wren', 'robin'];
const isBigBird = q => q.kind === 'hawk' || q.kind === 'owl' || q.kind === 'raven';
const V = new THREE.Vector3(), MID = COVES.reduce((a, b) => a + b) / COVES.length, damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
const K = {}; let shared = null;
const streak = (x, z, s) => fbm(x * 46 + s, z * 9 + s * 3, 2);

// Colours only: body by place, wing by distance along the span (u) and from front to back (v), tail
const SKIN = {
  sparrow: {
    bill: '#39322b', leg: '#a3765e', egg: '#d9d4c4', tail: '#4b3826',
    body(c, x, y, z) {
      const top = smooth(.03, .1, y - .25 * Math.max(0, z)); c.set('#b7ae9f').lerp(C('#8b6139'), top);
      if (z < .2) c.lerp(C('#2a1f16'), smooth(.52, .62, streak(x, z, 2)) * top * .9);
      if (z > .2) { c.lerp(C('#cdc6b6'), smooth(.06, .09, Math.abs(x)) * (1 - smooth(.17, .2, y))); c.lerp(C('#76432a'), smooth(.03, .07, Math.abs(x)) * smooth(.175, .2, y)); c.lerp(C('#7b7974'), smooth(.2, .225, y) * smooth(.07, .04, Math.abs(x))); c.lerp(C('#1c1815'), smooth(.135, .1, y) * smooth(.075, .045, Math.abs(x)) * smooth(.2, .26, z)); }
    },
    wing(c, u, v) { c.set('#7d5632').lerp(C('#33261a'), smooth(.3, .7, Math.sin(u * 40)) * smooth(.25, .5, v) * .75); c.lerp(C('#e2dac9'), smooth(.05, .02, Math.abs(v - .27)) * smooth(.62, .5, u)); },
  },
  wren: {
    bill: '#55432f', leg: '#8d6b52', egg: '#dcb7a3', tail: '#6a4a2e', bars: 1,
    body(c, x, y, z) {
      const top = smooth(.0, .09, y - .25 * Math.max(0, z)); c.set('#bba283').lerp(C('#7b5a3b'), top);
      c.lerp(C('#4a3320'), smooth(.55, .85, Math.sin(z * 62)) * top * smooth(.16, .02, z) * .6);
      if (z > .25) c.lerp(C('#cdb596'), smooth(.016, .006, Math.abs(y - .195)) * smooth(.04, .06, Math.abs(x)) * .9);
    },
    wing(c, u) { c.set('#7d5a3a').lerp(C('#35251a'), smooth(.1, .7, Math.sin(u * 58)) * .85); },
  },
  robin: {
    bill: '#d8a233', leg: '#6d5743', egg: '#5db4bd', tail: '#34312d',
    body(c, x, y, z) {
      const top = smooth(.02, .09, y - .3 * Math.max(0, z)); c.set('#c65a20').lerp(C('#e9e2d6'), smooth(-.12, -.2, z) * (1 - top)); c.lerp(C('#58544c'), top);
      if (z > .2) { c.lerp(C('#26231f'), smooth(.2, .25, z) * smooth(.085, .12, y)); c.lerp(C('#ded8cc'), smooth(.12, .1, y) * smooth(.32, .36, z) * smooth(.5, .7, Math.sin(x * 190) * .5 + .5) * .8); c.lerp(C('#f0ebe0'), smooth(.034, .03, Math.hypot(Math.abs(x) - .08, y - .185, z - .36)) * .95); }
    },
    wing(c, u, v) { c.set('#57524a').lerp(C('#2f2c28'), smooth(.3, .8, Math.sin(u * 36)) * smooth(.2, .5, v) * .8); },
  },
};

export function sheet(nu, nv, at, tint) { // a thin curved sheet of feathers
  const p = [], col = [], ix = [], c = new THREE.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv; p.push(...at(u, v)); tint(c, u, v); col.push(c.r, c.g, c.b); if (i < nu && j < nv) { const k = i * (nv + 1) + j; ix.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function geo(coat) {
  if (K[coat]) return K[coat]; const S = SKIN[coat], leg = c => c.set(S.leg);
  const body = join([loft([[-.37, .03, .001, .001, .001], [-.33, .03, .045, .035, .035], [-.2, .025, .105, .085, .095], [-.03, .03, .155, .13, .155], [.12, .065, .145, .135, .145], [.22, .12, .108, .105, .115], [.3, .155, .098, .092, .09], [.38, .16, .08, .078, .07], [.435, .152, .042, .042, .038], [.455, .15, .001, .001, .001]], 64, 30, S.body),
    limb(.095, .024, .004, c => c.set(S.bill)).scale(.85, .9, 1).translate(0, .148, .425), ...[-1, 1].map(s => ball(s * .078, .185, .365, .0185, '#0a0806'))]);
  const tail = sheet(10, 6, (u, v) => { const w = lerp(.045, .085, u), q = v * 2 - 1; return [q * w, -.02 * q * q, -u * .4 + .012 * Math.abs(q) * u]; }, (c, u, v) => { c.set(S.tail).multiplyScalar(.85 + .3 * Math.abs(Math.sin((v * 2 - 1) * 9))); if (S.bars) c.lerp(C('#2c1f15'), smooth(.2, .8, Math.sin(u * 34)) * .8); });
  const wing = sheet(26, 7, (u, v) => { const lead = .075 - .13 * u * u, chord = .235 * (1 - .18 * u) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 5))) * (1 + .05 * Math.sin(u * 52) * smooth(.5, 1, v)); return [u * .62, .022 * Math.sin(v * 3.1) * (1 - u), lead - v * chord]; }, S.wing);
  const foot = join([limb(.13, .009, .008, leg), ...[-.45, 0, .45].map(a => limb(.075, .007, .003, leg).rotateX(-1.45).rotateZ(a).translate(0, 0, .13)), limb(.06, .007, .003, leg).rotateX(1.6).translate(0, 0, .13)]);
  return K[coat] = { body, tail, wing, foot };
}
const STILL = { tip: 0, turn: 0, roll: 0, fluff: 0, tail: 0, wag: 0, left: 0, right: 0, step: 0, up: 0 };
export function makeBird(coat) {
  const q = geo(coat), root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.Group(), wings = [], legs = [], up = coat === 'wren' ? .85 : .12; // wrens cock their tails
  shared ||= { feather: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide })), leg: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide })) };
  root.add(body); body.add(mesh(q.body, shared.feather), tail); tail.position.set(0, .03, -.31); tail.add(mesh(q.tail, shared.feather));
  for (const s of [-1, 1]) {
    const a = new THREE.Group(), w = mesh(q.wing, shared.feather); w.scale.x = s; a.rotation.order = 'YZX'; a.position.set(s * .105, .105, .12); a.add(w); body.add(a); wings.push([s, a, w]);
    const l = new THREE.Group(); l.position.set(s * .055, -.1, -.01); l.add(mesh(q.foot, shared.leg)); root.add(l); legs.push([s, l]);
  }
  // open 0 = folded, 1 = spread; peck tips the body forward; sing lifts the head
  const parts = []; root.traverse(o => { if (o.isMesh) parts.push(o); }); let near = true;
  return { root, far(d) { root.visible = d < 45; const n = d < 14; if (n !== near) { near = n; for (const o of parts) o.castShadow = n; } }, pose(open, flap, pitch, bank, peck, sing, hop, f = STILL) {
    body.rotation.set(pitch + peck * .95 - sing * .3 - (1 - open) * .22 + f.tip, f.turn, bank + f.roll); body.scale.set(1 + f.fluff * .1, 1 + f.fluff * .07, 1); body.position.y = -peck * .03; tail.rotation.x = lerp(up, -.05, open) + sing * .12 + hop * .25 + f.tail; tail.rotation.y = f.wag;
    const all = open; for (const [s, a, w] of wings) { const open = Math.max(all, s < 0 ? f.left : f.right); a.position.x = s * lerp(.125, .105, open); a.rotation.set(lerp(-1.55, .05, open), s * lerp(1.62, .06, open), s * lerp(.05, flap, open)); w.scale.set(s * lerp(.72, 1, open), 1, lerp(.72, 1, open)); }
    for (const [s, l] of legs) { l.rotation.x = lerp(1.5, 2.9, open) + hop * .35 + s * f.step; l.scale.setScalar(lerp(1, .55, open)); }
  } };
}
export { makeNest } from './nest.js';

export const BirdLife = {
  initBirds() {
    const near = q => Math.hypot(q.x - Math.cos(MID) * 13, q.z - Math.sin(MID) * 13), W = this.W; this.nests = W.solids.filter(s => s.bush && !s.den).sort((a, b) => near(a) - near(b)).slice(0, 10); for (const q of this.places) for (const b of q.nest || []) if (!this.nests.includes(b)) this.nests.push(b);
    this.birdSpots = [...this.nests.map(s => ({ x: s.x, y: s.crown, z: s.z })), ...W.stumps.map(s => ({ x: s.x, y: s.top + .005, z: s.z })), ...W.rocks.slice().sort((a, b) => near(a) - near(b)).slice(0, 7).map(r => ({ x: r.x, y: W.climb(r.x, r.z) + .005, z: r.z }))].filter(p => near(p) < 26); for (const q of this.places) this.birdSpots.push(...q.perch); this.lowPerches();
    for (let i = 0; i < T.start.bird; i++) this.addBird(i % 3);
  },
  addBird(i, o = {}) { const p = o.at || this.birdSpots[Math.floor(Math.random() * this.birdSpots.length)]; return this.add('bird', new THREE.Vector3(p.x, p.y, p.z), { coat: BIRDS[i % 3], grow: 1, state: 'perch', ...o }); },
  takeOff(e) { if (e.state === 'fly') return; e.state = 'fly'; e.vel.y = 1.5; e.munch = 0; e.song = 0; this.on.flutter?.(e); },
  // fly in an arc to a place, then land on the ground or settle on a perch; true once there
  flyTo(e, p, perch) {
    const dx = p.x - e.pos.x, dz = p.z - e.pos.z, flat = Math.hypot(dx, dz); if (e.state !== 'fly') this.takeOff(e);
    const ty = flat > .5 ? p.y + .14 + Math.min(1.1, flat * .28) : p.y + (perch ? .01 : 0), dy = ty - e.pos.y, d = Math.hypot(dx, dy, dz); e.move.set(dx, dy, dz).multiplyScalar(Math.min(1, d / 1.1 + .22) / Math.max(d, .01));
    if (perch && Math.hypot(dx, p.y - e.pos.y, dz) < .13) { e.pos.set(p.x, p.y, p.z); e.vel.set(0, 0, 0); e.move.set(0, 0, 0); e.state = 'perch'; return true; }
    if (!perch && flat < .4 && e.pos.y - this.W.climb(e.pos.x, e.pos.z) < .22 && landH(e.pos.x, e.pos.z) > .01) { e.state = 'ground'; e.vel.multiplyScalar(.2); return true; }
    return false;
  },
  birdFood(p, r) { const s = this.nearSeed(p, r), c = this.nearCricket(p, r * .7); return c && (!s || Math.random() < .35) ? { o: c, cricket: true } : s ? { o: s } : null; },
  peckAt(e, f) { f.cricket ? this.takeCricket(e, f.o) : this.takeSeed(e, f.o); e.munch = .9; },
  farSpot(p, least = 1.5) { if (Math.random() < .22) { const l = this.hops.filter(q => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d > least && d < 9; }), h = l[Math.floor(Math.random() * l.length)]; if (h && !this.list.some(q => isBigBird(q) && Math.hypot(q.pos.x - h.x, q.pos.z - h.z) < 2)) return h; } /* a rock, a log or a dead branch close by */ if (Math.random() < T.zones.pull * .6) { const h = this.hotPerch(); if (h && Math.hypot(h.x - p.x, h.z - p.z) > least && !this.list.some(q => isBigBird(q) && q.state === 'perch' && Math.hypot(q.pos.x - h.x, q.pos.y - h.y, q.pos.z - h.z) < 2)) return h; } let b = this.birdSpots[0], s = 1e9; for (let i = 0; i < 9; i++) { const q = this.birdSpots[Math.floor(Math.random() * this.birdSpots.length)], d = Math.hypot(q.x - p.x, q.z - p.z) + Math.random() * 5; if (d > least && d < s && !this.list.some(h => (h.kind === 'hawk' || h.kind === 'owl' || h.kind === 'raven') && h.state === 'perch' && Math.hypot(h.pos.x - q.x, h.pos.y - q.y, h.pos.z - q.z) < 2)) { s = d; b = q; } } return b; },
  ai_bird(e, dt) {
    const n = this.env, out = n.dark || n.raining; e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 9) return this.remove(e); if (e.munch > 0 && !(e.state === 'fly' && e.plan?.perch)) return; /* a catch from the air is carried to a perch */ if (e.prey) { if (out) e.prey = null; else return this.birdHunt(e, dt); }
    if (e.state === 'ground') { const s = this.nearest(e.pos, 'snake', 1, q => q.vel.length() > .17 || q.pos.distanceTo(e.pos) < .2 || q.st > 0); if (s && Math.random() < dt * 5) { e.plan = { perch: this.farSpot(e.pos) }; this.takeOff(e); } }
    if (!out) e.bed = null; else if (!e.bed && !e.jump) { e.bed = this.birdBed(e); e.bedT = 0; e.plan = { perch: e.bed }; } else if (e.state !== 'perch' && (e.bedT += dt) > 6 && (Math.hypot(e.bed.x - e.pos.x, e.bed.y - e.pos.y, e.bed.z - e.pos.z) < .7 || (!this.inView?.(e.pos) && !this.inView?.(e.bed)))) { e.pos.set(e.bed.x, e.bed.y, e.bed.z); e.vel.set(0, 0, 0); e.state = 'perch'; e.plan = null; } /* slips in between the leaves */ else if (!e.plan?.perch && e.state !== 'perch') e.plan = { perch: e.bed || this.farSpot(e.pos, 0) };
    if (e.plan?.perch) { if (this.flyTo(e, e.plan.perch, true)) { e.plan = null; e.timer = out ? rr(20, 50) : rr(4, 13); } return; }
    if (out) return; if (e.jump) return; if (e.state === 'perch' && !e.plan && e.timer > 1 && Math.random() < dt * .16 && this.idleHop(e)) return; if (e.state === 'perch' && n.season < 3 && Math.random() < dt * .13) { e.song = 2.2; this.on.sing?.(e); }
    if (!e.plan) { if (e.timer > 0) return; if (n.season < 3 && Math.random() < .3) { const q = this.bugFor(e, 9); if (q) { e.prey = q; e.hunt = 0; return; } } const f = Math.random() < .68 ? this.birdFood(e.pos, 9) : null; e.plan = f ? { food: f } : { perch: this.farSpot(e.pos) }; e.more = Math.floor(rr(0, 3)); return; }
    const f = e.plan.food; if (!f || f.o.dead > 0) { e.plan = null; e.timer = .4; return; } const d = Math.hypot(f.o.pos.x - e.pos.x, f.o.pos.z - e.pos.z);
    if (e.state !== 'ground' || d > 1.4) { this.flyTo(e, f.o.pos, false); return; }
    if (d < this.biteReach(e)) { this.peckAt(e, f); const g = e.more-- > 0 ? this.birdFood(e.pos, 1.3) : null; e.plan = g ? { food: g } : null; e.timer = .5; } else this.toward(e, f.o.pos);
  },
  // small things a songbird does while it sits or stands: shake its tail, rustle its wings, step in place, wipe its bill, stretch a wing
  fidget(e, dt) {
    const quiet = !e.jump && !(e.munch > 0) && !(e.song > 0) && e.move.lengthSq() < .003 && (e.open || 0) < .05; let f = e.fid;
    if (!quiet || e.asleep) { e.fid = e.fx = null; e.fidT = Math.max(e.fidT || 0, .8); return; }
    if (!f) { if ((e.fidT = (e.fidT ?? rr(.5, 4)) - dt) > 0) return; const night = this.env.dark || this.env.raining, q = Math.random(), what = night ? 'wings' : q < .3 ? 'tail' : q < .56 ? 'wings' : q < .8 ? 'steps' : q < .91 ? 'wipe' : 'stretch'; f = e.fid = { what, t: 0, d: { tail: rr(.7, 1.1), wings: rr(.7, 1.1), steps: rr(.9, 1.5), wipe: 1.1, stretch: 1.9 }[what], s: Math.random() < .5 ? -1 : 1 }; e.fidT = night ? rr(12, 30) : rr(1.8, 6); }
    f.t += dt; if (f.t >= f.d) { e.fid = e.fx = null; return; } const t = f.t, k = Math.sin(Math.PI * t / f.d), x = e.fx = { ...STILL }, on = Math.min(1, t / .12, (f.d - t) / .12);
    if (f.what === 'tail') { x.wag = Math.sin(t * 42) * .3 * on; x.tail = Math.max(0, Math.sin(t * 13)) * .28 * on; }
    else if (f.what === 'wings') { const r = Math.sin(t * 38); x.fluff = k; x.left = (.07 + .07 * r) * on; x.right = (.07 - .07 * r) * on; x.roll = r * .05 * on; x.wag = -r * .12 * on; }
    else if (f.what === 'steps') { const w = t * 15; x.step = Math.sin(w) * .4 * on; x.up = Math.abs(Math.sin(w)) * .035 * on; x.roll = Math.sin(w) * .05 * on; e.yaw += f.s * dt * .55; }
    else if (f.what === 'wipe') { x.tip = .62 * Math.min(1, k * 1.6); x.turn = Math.sin(t * 15) * .3 * on; }
    else { const u = Math.min(1, k * 1.5); f.s < 0 ? x.left = u * .5 : x.right = u * .5; x.roll = -f.s * u * .12; x.wag = f.s * u * .25; }
  },
  up_bird(e, dt) {
    const B = T.bird, p = e.pos, W = this.W, g = W.climb(p.x, p.z), water = landH(p.x, p.z) < .005; e.munch = Math.max(0, (e.munch || 0) - dt); e.song = Math.max(0, (e.song || 0) - dt);
    if (e.state === 'fly') { e.fid = e.fx = null; e.fidT = Math.max(e.fidT || 0, 1); } else this.fidget(e, dt);
    if (e.jump) { this.stepHop(e, dt); e.energy -= e.player ? dt * T.energyDrain * .8 : 0; return; } e.jumpRest = (e.jumpRest || 0) - dt;
    if (e.player && e.state !== 'fly' && e.move.y > .3) this.takeOff(e); else if (e.player && e.state === 'perch' && Math.hypot(e.move.x, e.move.z) > .1) { this.hopOff(e, e.move.x, e.move.z); if (e.jump) return; }
    if (e.state === 'fly') {
      if (e.player && e.move.lengthSq() < .01) { e.hub ||= { x: p.x + Math.cos(e.yaw) * 3.5, z: p.z - Math.sin(e.yaw) * 3.5, h: Math.max(p.y, Math.max(0, g) + 1.4) }; this.circle(e, e.hub, 3.5, e.hub.h, .6); } else e.hub = null; // left alone, it flies on in a gentle curve
      e.vel.lerp(V.copy(e.move).clampLength(0, 1).multiplyScalar(e.dash ? B.dash : B.speed), damp(3.2, dt)); p.addScaledVector(e.vel, dt); W.block(p); const low = water ? .12 : g; if (p.y < low) { p.y = low; e.vel.y = Math.max(0, e.vel.y); } if (p.y > 22) p.y = 22; const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
      if (e.player && !water && p.y < g + .05 && e.move.y <= .12) { e.state = 'ground'; e.hopT = 0; e.vel.multiplyScalar(.15); this.on.land?.(e); }
      const s = Math.hypot(e.vel.x, e.vel.z), y0 = e.yaw; if (s > .25) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(6, dt)); e.bank = lerp(e.bank || 0, clamp(Math.sin(y0 - e.yaw) * 14, -.7, .7), damp(5, dt)); e.pitch = lerp(e.pitch, clamp(-e.vel.y * .16, -.7, .6), damp(6, dt));
      const rest = e.vel.y < .25 && s > 2 && Math.sin(e.t * 3.1) < -.35; e.open = lerp(e.open || 0, rest ? .55 : 1, damp(14, dt)); e.beat = (e.beat || 0) + dt * (rest ? 6 : 52);
    } else {
      e.open = lerp(e.open || 0, 0, damp(10, dt)); e.bank = 0; e.pitch = lerp(e.pitch, 0, damp(8, dt));
      if (e.state === 'ground') {
        const quick = e.player && e.dash, sp = e.munch > 0 ? 0 : B.hop * (quick ? 2.3 : e.player ? 1.45 : 1), m = Math.hypot(e.move.x, e.move.z); e.hopT = m > .05 && sp ? ((e.hopT || 0) + dt * (quick ? 4.2 : 5.2)) % 1 : 0; const go = e.hopT > 0 && e.hopT < .55 ? 1.8 : 0, ox = p.x, oz = p.z; e.vel.set(e.move.x * sp * go, 0, e.move.z * sp * go); p.addScaledVector(e.vel, dt); W.block(p, true); this.footing(e, dt); if (landH(p.x, p.z) < .005) this.dry(p, ox, oz);
        if (m > .05) e.yaw = turn(e.yaw, Math.atan2(e.move.x, e.move.z), damp(12, dt)); p.y = lerp(p.y, W.climb(p.x, p.z) + (go ? Math.sin(e.hopT / .55 * Math.PI) * (quick ? .07 : .032) : 0), damp(30, dt));
      } else e.vel.set(0, 0, 0);
    }
    e.energy -= e.player ? dt * T.energyDrain * .8 : 0;
  },
  nestBush(p) { let b = null, bd = 1e9; for (const s of this.nests) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } } return { bush: b, d: bd, at: { x: b.x, y: b.crown, z: b.z } }; },
  layNest(e) { e.fed = 0; const b = this.nestBush(e.pos).bush, c = this.add('clutch', new THREE.Vector3(b.x + .12, b.crown - .03, b.z + .05), { of: 'bird', coat: e.coat, mom: e, mine: !!e.player, dur: 45, yaw: rr(0, 6) }); this.brood(e, c); return c; },
  balanceBirds() {
    const { season: s, through: p } = this.env, all = this.of('bird').filter(e => !e.player && !e.staged && !e.fam && !(e.nurse > 0));
    if (s === 3 || (s === 2 && p > .7)) { const go = all.find(e => e.coat !== 'sparrow' && (!this.eye || e.pos.distanceTo(this.eye) > 8)); if (go) this.remove(go); if (this.count('bird') < 3) this.addBird(0); return; } // wrens and robins head south
    if (this.count('bird') < T.min.bird) this.addBird(Math.floor(Math.random() * 3)); const x = all.length - T.max.bird; if (x > 0) all.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; });
  },
  settleBirds(s, refill) {
    if (s === 3) { for (const e of this.of('bird')) if (e.coat !== 'sparrow' && !e.player) this.remove(e); while (this.count('bird') < 4) this.addBird(0); } else if (refill) for (let i = 0; this.count('bird') < T.start.bird; i++) this.addBird(i);
  },
};
