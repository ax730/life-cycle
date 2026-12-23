// When the wild animals sleep, and where. Nobody has to: an animal you play stays awake as long as you like.
// env.t is the share of the day: 0 dawn, .1 day, .6 dusk, .7 to 1 night.
import * as THREE from 'three';
import { landH, shoreDist, rr } from './world.js';

const night = (t, e) => e.dark, V = new THREE.Vector3();
// hawks, ravens, songbirds, owls, bats, ducks, butterflies and dragonflies go to roost in their own files
const SLEEP = {
  fox: t => t > .07 && t < .6, mouse: t => t > .08 && t < .6, rabbit: t => (t > .2 && t < .5) || t > .88, snake: night, lizard: night, caterpillar: night,
  frog: t => t > .9 || t < .03, tadpole: night, bass: night,
};
export const SleepLife = {
  dozes(e) {
    const f = SLEEP[e.kind]; let z = false;
    if (e.kind === 'snake' && e.prey && this.env.dark) { e.prey = null; e.poise = 0; } // night ends the hunt
    if (f && !e.leaving && this.env.t !== undefined && f(this.env.t, this.env) && !(e.wake > this.t)) z = !(e.fear > 0 || e.prey || e.munch > 0 || e.leap || e.lunge || e.climb || e.up || e.st > 0 || (e.kind === 'frog' && e.state === 'air') || (e.kind === 'caterpillar' && !e.plant));
    if (z !== !!e.asleep) { e.asleep = z; if (z) { e.eggs = e.goal = e.bite = e.bug = e.watch = e.snack = null; e.out = e.nap = false; e.bedD = undefined; e.bedT = 0; } else { e.rest = 0; e.bed = null; e.timer = rr(0, 4); } } return z;
  },
  // Nobody sleeps in the open: each has a bed under a bush, in a crack or hollow, among the reeds, or under a lily pad.
  bedFor(e) {
    const W = this.W, dist = q => Math.hypot(q.x - e.pos.x, q.z - e.pos.z), low = (l, f) => { let b = null, bd = 1e9; for (const q of l) { const d = f(q); if (d < bd) { bd = d; b = q; } } return b; }, at = (q, k) => ({ x: q.x, z: q.z, near: q.r * k }), snug = () => { const b = low(W.solids.filter(s => s.bush && !s.fox), s => dist(s) - s.r); return { bush: b, d: dist(b) - b.r }; }; // any cover but a fox's den
    const fam = this.familyBed(e); if (fam) return fam;
    switch (e.kind) {
      case 'fox': { // in a den among the rocks or in the hollow log; if they are all taken, under a big bush away from the pond
        const den = this.denFor(e); if (den) return { x: den.x, z: den.z, near: .3 };
        const used = this.of('fox').filter(f => f !== e).map(f => f.bed), l = W.solids.filter(q => q.bush && !q.den && q.r > .3 && shoreDist(q.x, q.z) > 9 && !used.some(u => u && Math.hypot(u.x - q.x, u.z - q.z) < 9)); const rocks = this.places.filter(p => p.kind === 'pile' || p.kind === 'log'), over = q => rocks.some(p => { if (Math.hypot(q.x - p.x, q.z - p.z) < p.r + 1.5) return true; const x = q.x - e.pos.x, z = q.z - e.pos.z, u = Math.max(0, Math.min(1, ((p.x - e.pos.x) * x + (p.z - e.pos.z) * z) / (x * x + z * z + .01))); return u > .02 && Math.hypot(e.pos.x + x * u - p.x, e.pos.z + z * u - p.z) < p.r; }); // not a bush it would have to climb over the rocks or the log for
        const q = low(l, q => dist(q) * .5 - q.r * 30 + (over(q) ? 60 : 0)) || this.cover(e.pos).bush; return at(q, .35); }
      case 'mouse': case 'rabbit': return at(e.home, .4);
      case 'lizard': { // in a crack at the foot of its own rock, if no bush is close
        const c = snug(), k = low(W.rocks.filter(q => q.r > .25), q => dist(q) - q.r); if (c.d < 1.5 || !k) return at(c.bush, .5); const a0 = Math.atan2(e.pos.x - k.x, e.pos.z - k.z); for (let i = 0; i < 14; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .45, sx = Math.sin(a), sz = Math.cos(a); for (let d = k.r * .55; d < k.r + .7; d += .05) { const x = k.x + sx * d, z = k.z + sz * d; if (W.climb(x, z) - landH(x, z) < .035) { if (landH(x, z) > .02) return { x, z, near: .1, rock: k }; break; } } } return at(c.bush, .5); }
      case 'snake': return at(snug().bush, .5);
      case 'frog': { this.frogBeds ||= W.perches.filter(p => W.reeds.filter(r => Math.hypot(r.x - p.x, r.z - p.z) < .45).length > 2 || W.solids.some(q => q.bush && Math.hypot(q.x - p.x, q.z - p.z) < q.r + .1)).map(p => ({ x: p.x, z: p.z, near: .14 })); return low(this.frogBeds, dist) || at(this.cover(e.pos).bush, .8); }
      case 'bass': { const q = low(W.lilies, l => landH(l.x, l.z) < -.3 ? dist(l) - l.r * 4 : 1e9); return q && { x: q.x, z: q.z, y: Math.max(landH(q.x, q.z) + .08, -.3), near: .08 }; }
      case 'tadpole': { const q = low(W.algae, a => a.y < -.06 ? dist(a) : 1e9); return q && { x: q.x, z: q.z, y: q.y + .02, near: .05 }; }
    }
    return null;
  },
  doze(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = e.stalk = e.burst = false; const b = e.bed ||= this.bedFor(e); if (!b) { e.rest = 1; return; }
    const wet = b.y !== undefined, dx = b.x - e.pos.x, dz = b.z - e.pos.z, dy = wet ? b.y - e.pos.y : 0, d = Math.hypot(dx, dy, dz); if (d <= b.near) { e.rest = 1; return; } if (e.rest && d < b.near * (e.kind === 'fox' ? 1.5 : 2) + .05) return; e.rest = 0;
    const y = wet ? b.y : landH(b.x, b.z); if (d > .6 && !this.inView?.(e.pos) && !this.inView?.(V.set(b.x, y, b.z))) { e.pos.set(b.x, y, b.z); if (e.kind === 'snake') this.layTrail(e); return; } // nobody is looking: it is already in bed
    if (e.kind === 'frog') { e.goal = { x: b.x, z: b.z, r: b.near - .03 }; e.timer = 9; e.cool = 2; this.ai_frog(e, dt); return; }
    if (wet) { e.move.set(dx, dy, dz).multiplyScalar(Math.min(1, d / .3) * .6 / d); return; }
    e.kind === 'fox' ? this.denGo(e, b) : this.toward(e, b); e.move.multiplyScalar(.85); if (d < (e.bedD ?? 1e9) - .15) { e.bedD = d; e.bedT = 0; } else if ((e.bedT = (e.bedT || 0) + dt) > (e.kind === 'fox' ? 14 : 5)) { const c = this.cover(e.pos).bush; e.bed = e.kind === 'fox' ? { x: e.pos.x, z: e.pos.z, near: .3 } : { x: c.x, z: c.z, near: Math.max(.2, c.r * .5) }; e.bedD = undefined; e.bedT = 0; } // something in the way: the nearest bush will do
  },
  // a sleeper may lie inside a bush, and step out of it again in its own time
  thick(e) { if (e.asleep) e.bedded = true; else if (e.bedded && this.cover(e.pos).d > .12) e.bedded = false; return (e.asleep || e.bedded) && !e.bed?.rock ? 'mouse' : undefined; },
  // songbirds: on a twig inside the leaves of a bush, not on a stump or a stone
  birdBed(e) { let b = this.nests[0], bd = 1e9; for (const s of this.nests) { const n = this.list.filter(q => q !== e && q.kind === 'bird' && !q.gone && q.bed?.of === s).length, d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z) + n * 7 + (this.list.some(q => ['hawk', 'owl', 'raven'].includes(q.kind) && q.state === 'perch' && Math.hypot(q.pos.x - s.x, q.pos.z - s.z) < 2) ? 40 : 0); if (d < bd) { bd = d; b = s; } } const busy = p => this.list.filter(q => q !== e && q.kind === 'bird' && !q.gone && q.bed && Math.hypot(q.bed.x - p.x, q.bed.z - p.z) < .05).length, p = b.beds.slice().sort((q, w) => busy(q) - busy(w) || Math.random() - .5)[0]; return { ...p, of: b }; /* a side twig, never under the nest */ },
  // ducks: afloat among the reeds, where a fox does not go
  duckBed(e) { const l = this.reedBeds ||= this.W.reeds.filter(r => r.base < -.15 && r.base > -.5); let b = null, bd = 1e9; for (let i = 0; i < 40; i++) { const r = l[Math.floor(Math.random() * l.length)], d = Math.hypot(r.x - e.pos.x, r.z - e.pos.z) + (this.of('duck').some(q => q !== e && q.mom !== e && q.bed && Math.hypot(q.bed.x - r.x, q.bed.z - r.z) < .9) ? 9 : 0); if (d < bd) { bd = d; b = r; } } return { x: b.x + .12, z: b.z + .12 }; },
};
