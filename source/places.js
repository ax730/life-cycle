// The gathering places away from the pond: boulder pile, fallen giant, berry thicket, wildflower patch and muddy seep.
// The world builds them (world.js, W.places); this file lets the animals know what each one is good for.
import * as THREE from 'three';
import { landH, shoreDist, rr } from './world.js';
import { T } from './tuning.js';

// how often each kind goes to one of these places instead of the pond's busy corner, and which ones it likes
const LIKES = {
  cricket: [.5, 'log', 'seep', 'berry', 'flowers'], snake: [.6, 'pile', 'pile', 'log', 'berry', 'seep'], fox: [.55, 'pile', 'log', 'seep', 'berry'], raven: [.5, 'log', 'seep', 'pile', 'berry', 'flowers'],
  hawk: [.55, 'pile', 'log', 'seep', 'berry', 'flowers'], bat: [.35, 'seep', 'seep', 'log', 'flowers'], firefly: [.35, 'seep', 'log', 'flowers'], lizard: [.45, 'pile', 'pile', 'log', 'flowers', 'berry'], dragonfly: [.07, 'seep'], butterfly: [.4, 'flowers', 'seep'],
};
// HOT ZONES: the pond, the boulder pile, the fallen giant and the seep take turns being the busiest place, a few minutes each.
// Whoever likes the busy one goes there more; the berry thicket and the flower patch still get visits, but fewer.
export const HOT = ['pond', 'pile', 'log', 'seep'];
const MAIN = new Set(HOT);
export const PlaceLife = {
  placeOf(kind) { return this.places.find(q => q.kind === kind); },
  // the place an animal is at, if any
  placeAt(p, extra = 6) { let b = null, bd = 1e9; for (const q of this.places) { const d = Math.hypot(q.x - p.x, q.z - p.z) - q.r; if (d < extra && d < bd) { bd = d; b = q; } } return b; },
  // an open spot at a place
  spotIn(q, wide = 1.25) { for (let i = 0; i < 40; i++) { const a = rr(0, 6.283), d = q.r * wide * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (this.W.solids.every(s => Math.hypot(s.x - x, s.z - z) > s.r + .08) && this.W.trees.every(s => Math.hypot(s.x - x, s.z - z) > s.r + .2)) return new THREE.Vector3(x, landH(x, z), z); } const a = rr(0, 6.283), x = q.x + Math.cos(a) * q.r * 1.4, z = q.z + Math.sin(a) * q.r * 1.4; return new THREE.Vector3(x, landH(x, z), z); },
  hotZone() { return HOT[Math.floor(this.t / T.zones.every) % HOT.length]; },
  liked(who) {
    const [p, ...l] = LIKES[who], hot = this.hotZone();
    if (hot === 'pond') { if (Math.random() > p * (1 - T.zones.pull)) return null; } // the pond's turn: most stay by the water
    else if (l.includes(hot) && Math.random() < T.zones.pull) return this.placeOf(hot) || null;
    else if (Math.random() > p) return null;
    let sum = 0; for (const k of l) sum += MAIN.has(k) ? 3 : 1; let r = Math.random() * sum; for (const k of l) { r -= MAIN.has(k) ? 3 : 1; if (r <= 0) return this.placeOf(k) || null; } return null;
  },
  // a perch at the busy place, for songbirds (null when the pond has its turn)
  hotPerch() { const q = this.placeOf(this.hotZone()); return q?.perch?.length ? q.perch[Math.floor(Math.random() * q.perch.length)] : null; },
  // somewhere this kind of animal likes to be: one of the places, or the pond's corner as before
  spread(who, ...corner) { const q = this.liked(who); return q ? this.spotIn(q) : this.landSpot(...corner); },
  // its next stop: usually close to where it lives now
  around(e, who, ...corner) { const q = this.placeAt(e.pos); return q ? this.spotIn(q, 1.4) : this.landSpot(...corner); },
  nearBerry(p, r) { let b = null, bd = r; for (const s of this.seeds) if (s.berry && s.dead <= 0) { const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z); if (d < bd) { bd = d; b = s; } } return b; },
  berrySpot(s) { const l = this.placeOf('berry')?.bushes; if (!l) return this.landSpot(); for (let i = 0; i < 20; i++) { const b = l[Math.floor(Math.random() * l.length)], a = rr(0, 6.283), d = b.r + rr(.1, .75), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .05)) return new THREE.Vector3(x, landH(x, z), z); } return this.spotIn(this.placeOf('berry')); },
  // blossom in spring, berries in summer and autumn, bare in winter
  stepPlaces() { const s = this.env.season, W = this.W, ripe = s === 1 || s === 2; if (W.berryM) W.berryM.visible = ripe; if (W.blossomM) W.blossomM.visible = s === 0; if (!ripe) for (const q of this.seeds) if (q.berry && q.dead < 1) { q.dead = 1.5; q.fresh = true; } },
  // a few extra holes for the gophers, beside the food
  placeBurrows() { for (const k of ['log', 'flowers', 'berry']) { const q = this.placeOf(k); if (!q) continue; for (let n = 0, i = 0; n < 2 && i < 200; i++) { const p = this.spotIn(q, 1.5); if (this.cover(p).d > .5 && shoreDist(p.x, p.z) > 2 && this.W.solids.every(s => Math.hypot(s.x - p.x, s.z - p.z) > s.r + .4) && this.burrows.every(b => Math.hypot(b.x - p.x, b.z - p.z) > 2.6)) { this.burrows.push({ x: p.x, y: p.y, z: p.z }); n++; } } } },
};
