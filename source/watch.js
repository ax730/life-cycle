// Watch mode: a self-running nature documentary. It picks real animals in the pond,
// brings them together for a scene, and follows them with a close camera.
import * as THREE from 'three';
import { COVES, shoreR, shoreDist, landH, bare, longGrass, clamp, rr } from './world.js';
import { bodyLength, nameOf } from './sim.js';
import { T } from './tuning.js';
import { BIRDS } from './bird.js';
import { surf } from './squirrel.js';
import { FLIES, HOST, PLANT_NAMES } from './butterfly.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V();
const MID = COVES.reduce((a, b) => a + b) / COVES.length;
const SF = {};
const inward = p => Math.atan2(-p.x, -p.z); // heading from the bank toward open water
const around = (p, ang, d, up) => V(p.x + Math.sin(ang) * d, p.y + up, p.z + Math.cos(ang) * d);
const go = (e, to, k = 1) => { e.move.copy(to).sub(e.pos); const d = e.move.length(); e.move.multiplyScalar(k / Math.max(d, .02)); return d; };

export class Director {
  constructor(sim, W, ui) { Object.assign(this, { sim, W, ui, i: -1, t: 0, slow: 1, want: 1, pos: V(), look: V(), leads: [], wet: false, size: 2.5, cast: [], cycles: 0 }); this.order = ['open', 'eggs', 'graze', 'stalk', 'school', 'lurk', 'grow', 'climb', 'hunt', 'ambush', 'bask', 'coil', 'chase', 'song', 'brood', 'family', 'rocks', 'peck', 'soar', 'stoop', 'giant', 'nibble', 'pounce', 'oak', 'acorns', 'croak', 'thicket', 'bloom', 'nectar', 'spider', 'leafing', 'emerge', 'damp', 'ducks', 'creep', 'lay', 'chorus', 'glow', 'bats', 'hoot', 'swoop', 'forage', 'shelter', 'fall', 'winter', 'snowmouse', 'ice', 'sleep', 'start']; } // 'start' only plays behind the closed field guide
  say(s) { this.ui.caption(s); }
  take(e, safe = true) { e.staged = true; e.safe = safe; e.leaving = false; this.cast.push(e); return e; }
  free() { for (const e of this.cast) { e.staged = false; e.safe = null; e.hunt = false; e.prey = null; e.goal = null; e.timer = 0; if (e.rest > 2) e.rest = 2; if (e.kind === 'larva') e.cool = Math.max(e.cool, 0); } this.cast = []; for (const a of this.pins || []) a.pin = false; for (const c of this.sim.crickets) c.hold = false; this.pins = []; }
  lead(...l) { this.leads = l.filter(e => e && !e.gone); this.ui.leads(this.leads); }
  // which scenes are true to the season, the hour and the weather
  fits(k) { const { season: s, dark, raining, through: p } = this.sim.env, out = dark || raining; const at = k => !!this.sim.placeOf(k); return { rocks: at('pile') && !out && (s < 2 || (s === 2 && p < .6)), giant: at('log') && !raining, thicket: at('berry') && !out && s < 3, bloom: at('flowers') && !out && s < 2, damp: at('seep') && !out && s < 3, creep: !out && (s < 2 || (s === 2 && p < .6)), school: !dark && s < 3, lurk: !dark && s < 3, open: s < 3, eggs: s < 2, graze: s < 2, stalk: s < 2 || (s === 2 && p < .6), grow: s < 2, climb: s < 2, hunt: !out && (s < 2 || (s === 2 && p < .6)), ambush: !out && (s < 2 || (s === 2 && p < .6)), bask: !out && (s < 2 || (s === 2 && p < .6)), coil: !out && (s < 2 || (s === 2 && p < .6)), chase: !out && (s < 2 || (s === 2 && p < .6)), ducks: !dark && s < 2, bats: dark && !raining && s < 3, nectar: !out && s < 2, spider: !raining && !!this.sim.webs?.length && (s < 2 || (s === 2 && p < .6)), leafing: !raining && s < 2, emerge: !raining && s < 2, croak: !out, nibble: !raining, pounce: !raining, oak: !out && s < 3, acorns: !out && s > 1, soar: !out, stoop: !out, hoot: dark && !raining, swoop: dark && !raining, glow: this.sim.fireflyTime(), song: !out && s < 2, brood: !raining && !dark && s < 2, family: !out && s < 2, peck: !out && s < 3, lay: s < 2, chorus: dark && !raining && s < 2, shelter: raining && (s < 2 || (s === 2 && p < .6)), fall: s === 2, winter: s === 3, forage: dark && !raining && s < 3, snowmouse: s === 3, ice: s === 3, sleep: s === 3 }[k]; }
  next(n) { this.free(); if (n === undefined) { n = this.i; let k = 0; do n = n + 1 >= this.order.length ? 1 : n + 1; while (!this.fits(this.order[n]) && ++k < this.order.length); if (!this.fits(this.order[n])) n = 0; } this.i = n; this.t = 0; this.want = this.slow = 1; this.phase = 0; this.s = {}; this.leads = []; this.size = 2.5; this[this.order[this.i] + '_in'](this.s); this.cut = true; this.ui.cut(); this.frame(0); }
  stop() { this.free(); this.slow = this.want = 1; this.leads = []; }
  update(dt) { // called before the pond moves
    this.t += dt; this.slow += (this.want - this.slow) * (1 - Math.exp(-dt * 9)); const done = this[this.order[this.i]](this.s, dt, this.t); if (done) this.next();
  }
  // camera eases toward what the scene asks for; cuts snap
  shot(pos, look, wet, k = 3) { this.wet = wet; if (this.cut) { this.pos.copy(pos); this.look.copy(look); this.cut = false; } /* the aim is new as well, or the camera swings in from the scene before */ this.kp = k; this.tp = pos; this.tl = look; }
  frame(dt) { if (this.tp) { this.pos.lerp(this.tp, 1 - Math.exp(-dt * this.kp)); this.look.lerp(this.tl, 1 - Math.exp(-dt * this.kp * 2)); } }
  when(n, cond, fn) { if (this.phase === n && cond) { this.phase++; this.since = this.t; fn?.(); return true; } return false; }
  after(s) { return this.t - this.since > s; }

  any(kind, f, make) { const l = this.sim.of(kind).filter(e => !e.player && !e.climb && (!f || f(e))); return l.length ? l[Math.floor(Math.random() * l.length)] : make(); }
  patch(lo = .16, hi = .55) { const l = this.W.algae.filter(a => -a.y > lo && -a.y < hi && Math.abs(Math.atan2(a.z, a.x) - MID) < .34), a = this.clearest(l.sort(() => Math.random() - .5).slice(0, 24), q => this.view(q, inward(q), .24, .05)) || this.W.algae[0]; a.pin = true; (this.pins ||= []).push(a); return a; }
  grazer(a, grow, off = .1) { const e = this.any('tadpole', t => !t.staged && Math.abs(t.grow - grow) < .3, () => this.sim.add('tadpole', V(a.x, a.y + .03, a.z), { grow })); e.grow = clamp(e.grow, grow - .12, grow + .12); const g = rr(0, 6.28); e.pos.set(a.x + Math.cos(g) * off, a.y + .03, a.z + Math.sin(g) * off); e.vel.set(0, 0, 0); e.food = a; e.timer = 30; return e; }
  hold(e, a) { if (!e.gone) { e.food = a; e.timer = 30; } }
  // how many plants stand between the camera and the subject
  blocked(c, p) { const dx = p.x - c.x, dz = p.z - c.z, l2 = dx * dx + dz * dz || 1e-6, lo = Math.min(c.y, p.y) - .02; let n = 0; const test = (q, r) => { if (q.top < lo) return; const t = clamp(((q.x - c.x) * dx + (q.z - c.z) * dz) / l2, 0, 1), d = Math.hypot(c.x + dx * t - q.x, c.z + dz * t - q.z); if (t < .93 && d < r) n += 1 + (1 - d / r); }; for (const q of this.W.solids) if (Math.hypot(q.x - p.x, q.z - p.z) > q.r + .03 && Math.hypot(q.x - c.x, q.z - c.z) > .01) test(q, q.r); for (const q of this.W.reeds) test(q, .06); for (const q of this.W.weeds) test(q, q.r); if (lo > -.05) for (const q of this.W.boughs) { const ex = q.b.x - q.a.x, ez = q.b.z - q.a.z, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const wx = q.a.x - c.x, wz = q.a.z - c.z, t = (wx * ez - wz * ex) / D, u = (wx * dz - wz * dx) / D; if (t > -.15 && t < .93 && u > -.12 && u < 1.12 && c.y + (p.y - c.y) * t < q.top + .08) n += 3; } return n; }
  // how far the nearest fallen limb is
  bough(x, z) { let m = 99; for (const { a, b } of this.W.boughs) { const ex = b.x - a.x, ez = b.z - a.z, t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1); m = Math.min(m, Math.hypot(a.x + ex * t - x, a.z + ez * t - z)); } return m; }
  noBough(l, d) { const q = l.filter(([x, z]) => this.bough(x, z) > d); return q.length ? q : l; }
  // up in a tree: the heading from which no branch hides this spot. Returns undefined when there is none
  sky1(p, d, up, want) { const ray = this.ray ||= new THREE.Raycaster(), near = this.W.trees.filter(t => Math.hypot(t.x - p.x, t.z - p.z) < 14).map(t => t.wood); for (let i = 0; i < 16; i++) { const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .39, c = around(p, a, d, up); let ok = true; for (const o of [0, -.2, .2]) { const q = V(p.x + Math.cos(a) * o, p.y, p.z - Math.sin(a) * o), v = c.clone().sub(q); ray.far = v.length() + .15; ray.near = .12; ray.set(q, v.normalize()); if (ray.intersectObjects(near, false).length) { ok = false; break; } } if (ok) return a; } }
  // best heading near the wanted one
  view(p, want, d, up, spread = 1.3) { let b = want, bs = 1e9; for (let i = -10; i <= 10; i++) { const a = want + i / 10 * spread, c = around(p, a, d, up), n = this.blocked(c, p) + Math.abs(i) * .05 + (landH(c.x, c.z) > c.y - .015 ? 3 : 0); if (n < bs) { bs = n; b = a; } } this.score = bs; return b; }
  // clearest of several spots
  clearest(list, f) { let b = list[0], bs = 1e9; for (const q of list) { f(q); if (this.score < bs) { bs = this.score; b = q; } } return b; }
  nest() { return this.clearest(Array.from({ length: 24 }, () => this.sim.shallow()), p => this.view(p, inward(p) + .4, .34, .012)); }

  // ----- behind the field guide: a slow wide shot of a random place, a new one every 20 seconds -----
  start_in(s) {
    const all = ['shore', 'pond', 'meadow', 'pile', 'log', 'berry', 'seep', 'flowers'].filter(k => k !== this.lastPlace && (['shore', 'pond', 'meadow'].includes(k) || this.sim.placeOf(k))); let last = null; if (!this.lastPlace) try { last = localStorage.getItem('lifecycle-start'); } catch { }
    const l = all.filter(k => k !== last), k = s.k = this.lastPlace = this.wantPlace || l[Math.floor(Math.random() * l.length)]; try { localStorage.setItem('lifecycle-start', k); } catch { }
    this.size = 14; this.lead(); this.say(''); s.turn = Math.random() < .5 ? 1 : -1;
    if (k === 'shore') return; let p, d, up; if (k === 'pond') { const a = rr(0, 6.28), r = shoreR(a); p = V(Math.cos(a) * (r - 3), .3, Math.sin(a) * (r - 3)); d = 13; up = 2.4; s.want = Math.atan2(p.x, p.z); } else if (k === 'meadow') { const l = Array.from({ length: 30 }, () => { const a = rr(0, 6.28), r = rr(24, 40); return V(Math.cos(a) * r, 0, Math.sin(a) * r); }), q = l.sort((a, b) => longGrass(b.x, b.z) - longGrass(a.x, a.z))[Math.floor(rr(0, 6))]; p = V(q.x, landH(q.x, q.z) + .6, q.z); d = 10; up = 1.5; } else { const q = this.sim.placeOf(k); p = V(q.x, landH(q.x, q.z) + (k === 'pile' ? 1.1 : .6), q.z); d = q.r + 5.5; up = k === 'seep' || k === 'flowers' ? 1.9 : 2.1; }
    s.p = p; s.d = d; s.up = up; s.v = this.side(p, d, up, s.want, s.want === undefined ? 3.14 : 1.1);
  }
  start(s, dt, t) {
    if (s.k === 'shore') { const e = Math.min(1, t / 20), r = shoreR(MID), a = MID + s.turn * (.5 - e * .5), q = r - 7.5 + e * 3; this.shot(V(Math.cos(a) * q, 2.2 - e * .9, Math.sin(a) * q), V(Math.cos(MID) * (r - .5), .4, Math.sin(MID) * (r - .5)), false, 6); }
    else { const c = around(s.p, s.v + s.turn * t * .011, s.d - t * .07, s.up); c.y = Math.max(c.y, this.W.climb(c.x, c.z) + .9, .9); this.shot(c, s.p.clone(), false, 4); }
    if (t > 20) this.next(this.order.indexOf('start')); return false;
  }
  // where the film begins once the book is closed: any scene that fits the hour, but not under water
  first() { const wet = ['open', 'eggs', 'graze', 'stalk', 'school', 'lurk', 'grow', 'climb', 'lay', 'ice', 'sleep', 'start'], l = this.order.map((k, i) => [k, i]).filter(([k]) => !wet.includes(k) && this.fits(k)); return l.length ? l[Math.floor(Math.random() * l.length)][1] : 0; }

  // ----- opening glide -----
  open_in(s) { this.say('One pond, one meadow. And five more places where life gathers.'); this.size = 14; this.lead(); }
  open(s, dt, t) { const k = Math.min(1, t / 11), e = k * k * (3 - 2 * k), r = shoreR(MID), a = MID + .5 - e * .42, q = r - 7.5 + e * 4.6; this.shot(V(Math.cos(a) * q, 2.3 - e * 1.75, Math.sin(a) * q), V(Math.cos(MID) * (r - .5), .35 - e * .2, Math.sin(MID) * (r - .5)), false, 6); this.size = t > 6 ? 6 : 14; return t > 12; }

  // ----- eggs hatch -----
  eggs_in(s) { const l = this.sim.of('eggs'); s.e = l[l.length - 1] || this.sim.add('eggs', this.sim.shallow()); this.take(s.e); s.e.age = 1 - 8.5 / s.e.dur; s.e.force = 12; s.a = this.view(s.e.pos, inward(s.e.pos) + .4, .34, .012); if (this.score > 1) { const q = this.nest(); s.e.pos.set(q.x, Math.max(-.035, landH(q.x, q.z) + .025), q.z); s.a = this.view(s.e.pos, inward(q) + .4, .34, .012); } s.p = s.e.pos.clone(); this.say('Frog eggs. Each dark speck is a tadpole, about to hatch.'); this.lead(); this.eggs(s, 0, 0); }
  eggs(s, dt, t) {
    this.when(0, s.e.gone, () => { s.h = s.e.hatched; s.h.forEach((h, i) => { this.take(h); h.k = rr(0, 9); h.pos.copy(s.p).add(V(rr(-.04, .04), rr(-.035, .005), rr(-.04, .04))); }); this.lead(s.h[0]); this.say('Just over a centimetre long, and already on their own.'); });
    if (!this.phase) this.shot(around(s.p, s.a + .1 - t * .022, .34 - t * .012, .012), s.p, true);
    else { s.h.forEach(h => { const c = Math.sin(t * 1.3 + h.k) > .2 ? .55 : .12; h.move.set(Math.sin(t * 1.1 + h.k) * c, Math.sin(t * .9 + h.k * 2) * .25 * c, Math.cos(t * .8 + h.k) * c).addScaledVector(A.copy(s.p).sub(h.pos), 5); }); s.q ||= s.p.clone(); if (!s.h[0].gone) s.q.lerp(s.h[0].pos, .03); this.shot(around(s.q, s.a - .1, .135, .012), s.q.clone(), true, 2); }
    return this.phase && this.after(7.5);
  }

  // ----- grazing -----
  graze_in(s) { s.a = this.patch(); s.t = [.45, .3, .55].map((g, i) => this.grazer(s.a, g, .05 + i * .05)); s.t.forEach(e => { this.take(e); e.staged = false; }); s.n = this.view(s.a, inward(s.a), .21, .05); this.lead(s.t[0]); this.say('Tadpoles scrape algae from the bottom. Every mouthful helps them grow.'); this.graze(s, 0, 0); }
  graze(s, dt, t) { s.t.forEach(e => this.hold(e, s.a)); const p = V(s.a.x, s.a.y + .025, s.a.z); if (!s.t[0].gone) p.lerp(s.t[0].pos, .55); this.shot(around(p, s.n - .12 + t * .022, .21, .05), p, true); return t > 11; }

  // ----- larva hunts tadpole -----
  stalk_in(s) {
    s.a = this.patch(.2, .6); s.p = this.grazer(s.a, .4, .03); this.take(s.p); s.p.staged = false; s.l = this.any('larva', l => l.grow < .7, () => this.sim.add('larva', V(s.a.x, s.a.y, s.a.z), { grow: .5 })); s.l.grow = clamp(s.l.grow, .45, .65); this.take(s.l); s.p.safe = s.l;
    let n = 0, bs = 1e9; s.side = .55; for (const sd of [-.55, .55]) for (let i = -6; i <= 6; i++) { const a = inward(s.a) + i * .2, lp = around(V(s.a.x, s.a.y, s.a.z), a, .42, .01), q = this.blocked(around(lp, a + sd, .19, .045), V(s.a.x, s.a.y + .02, s.a.z)) + this.blocked(around(lp, a + sd, .19, .045), lp) + Math.random() * .4; if (landH(lp.x, lp.z) < -.12 && q < bs) { bs = q; n = a; s.side = sd; } } s.l.pos.copy(around(V(s.a.x, 0, s.a.z), n, .5, 0)); s.l.pos.y = landH(s.l.pos.x, s.l.pos.z) + .006; s.l.vel.set(0, 0, 0); s.l.yaw = n + Math.PI; this.lead(s.l, s.p); this.say('A dragonfly larva. It eats tadpoles, so it creeps.'); this.stalk(s, 0, 0);
  }
  stalk(s, dt, t) {
    const { l, p } = s; if (!this.phase) { this.hold(p, s.a); s.last = p.pos.clone(); const d = go(l, p.pos, Math.sin(t * 1.5) > -.45 ? .72 : .04); l.move.y = 0; l.cool = 1; if (d < .2) this.want = .7;
      this.when(0, d < .082 || t > 17, () => { const hit = d < .12 && Math.random() < .65; l.move.set(0, 0, 0); this.sim.strike(l, p, hit); this.want = .16; s.hit = hit; }); }
    if (this.phase === 1) { l.move.set(0, 0, 0); if (!p.gone) s.last.lerp(p.pos, .1); this.when(1, this.after(1.3), () => { this.want = 1; s.hit ? (this.lead(l), this.say('Caught. One meal closer to growing wings.')) : (p.staged = false, this.lead(l, p), this.say('Missed. This tadpole gets away.')); }); }
    if (this.phase === 2) l.move.set(0, 0, 0);
    A.copy(s.last || p.pos); const back = Math.atan2(l.pos.x - A.x, l.pos.z - A.z), far = A.distanceTo(l.pos), pos = around(l.pos, back + s.side * (far > .15 ? 1 : 1.9), .12 + far * .16, .045); this.shot(pos, l.pos.clone().lerp(A, this.phase === 2 ? .15 : .45), true, 2.6);
    return this.phase === 2 && this.after(4.5);
  }

  // ----- tadpole becomes frog -----
  grow_in(s) { const a = this.patch(.2, .6); s.e = this.take(this.grazer(a, .8, .02)); s.e.grow = .74; s.e.pos.y = Math.min(a.y + .1, -.06); s.n = inward(a); s.v = this.view(s.e.pos, s.n + .75, .16, .025); this.lead(s.e); this.say('This one is nearly grown. Its legs are in, and its tail is shrinking.'); this.grow(s, 0, 0); }
  grow(s, dt, t) {
    let e = s.e; if (!this.phase) { e.grow = Math.min(.999, .74 + t * .0265); e.move.set(Math.sin(s.n + Math.sin(t * .5) * .5) * .3, Math.sin(t * .8) * .1, Math.cos(s.n + Math.sin(t * .5) * .5) * .3); if (landH(e.pos.x, e.pos.z) < -.5) e.move.multiplyScalar(.35); if (t > 9.6) { e.grow = 1; } }
    if (e.gone && e.next) { s.e = e = this.take(e.next); this.phase = 1; this.since = this.t; this.lead(e); this.say('A froglet, under 3 cm long. From now on it breathes air.'); }
    if (this.phase === 1) { e.move.set(Math.sin(s.n + 2.4), .6, Math.cos(s.n + 2.4)).multiplyScalar(this.after(1.6) ? .5 : .1); }
    const L = this.phase ? .13 : .16; this.shot(around(e.pos, s.v + t * .015, L, this.phase ? -.02 : .025), e.pos.clone(), true, 3.5); return (this.phase === 1 && this.after(6)) || t > 22;
  }

  // ----- larva becomes dragonfly -----
  climb_in(s) {
    const c = V(Math.cos(MID) * (shoreR(MID) - .9), 0, Math.sin(MID) * (shoreR(MID) - .9)), l = this.W.reeds.filter(r => r.base < -.1 && r.base > -.45).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)); const at = r => V(r.x + r.lx * .5 + .0165, .2, r.z + r.lz * .5); s.r = this.clearest(l.slice(0, 60), r => this.view(at(r), inward(r) + .3, .2, .02, 1.1)); s.v = this.view(at(s.r), inward(s.r) + .3, .2, .02, 1.1);
    s.e = this.take(this.any('larva', null, () => this.sim.add('larva', V(s.r.x, s.r.base, s.r.z)))); s.e.grow = 1; s.n = inward(s.r); s.e.pos.copy(around(V(s.r.x, 0, s.r.z), s.n, .05, 0)); s.e.pos.y = s.r.base + .02; this.sim.startClimb(s.e, s.r); s.e.climb.dur = 12; this.lead(); this.say('After months underwater, a full-grown larva climbs out for the first time.'); this.climb(s, 0, 0);
  }
  climb(s, dt, t) {
    let e = s.e; if (e.gone && e.next) { s.e = e = this.take(e.next); e.staged = false; e.rest = 5; this.phase = 1; this.since = t; this.lead(e); this.say('Its skin splits, and a dragonfly pulls free.'); }
    this.when(1, this.phase === 1 && this.after(5.2), () => this.say('First flight. The empty skin stays on the reed.'));
    if (this.phase < 2) { s.look = e.pos.clone(); s.cam = around(e.pos, s.v - t * .006, this.phase ? .24 : .17, .02); } else { s.look.lerp(e.pos, .03); s.cam.y += dt * .03; }
    this.shot(s.cam, s.look.clone(), s.cam.y < 0, 4); return this.phase === 2 && this.after(5);
  }

  // ----- dragonfly hunts gnats -----
  hunt_in(s) { s.e = this.any('dragonfly', d => d.pos.length() < 16, () => this.sim.add('dragonfly', this.sim.inPond().setY(.6))); this.take(s.e); s.e.staged = false; s.e.hunt = true; s.e.rest = 0; s.e.state = 'fly'; s.e.timer = 0; s.e.goal = null; const g = this.sim.gnats.find(g => g.dead <= 0 && Math.abs(Math.atan2(g.pos.z, g.pos.x) - MID) < .4) || this.sim.gnats[0]; s.e.pos.copy(around(g.pos, inward(g.pos), 1.2, .1)); s.e.pos.y = Math.max(.25, s.e.pos.y); s.y = s.e.yaw = inward(g.pos) + Math.PI; s.e.vel.set(0, 0, 0); this.size = 6; this.lead(s.e); this.say('Dragonflies snatch gnats out of the air, and they rarely miss.'); s.m = s.e.meals; this.hunt(s, 0, 0); }
  hunt(s, dt, t) { const e = s.e; let d = e.yaw - s.y; d = Math.atan2(Math.sin(d), Math.cos(d)); s.y += d * Math.min(1, dt * 1.6); this.when(0, t > 6.5 && e.meals > s.m, () => this.say(`That is ${e.meals - s.m} in a few seconds.`)); this.want = .55; if (!s.vt || t > s.vt) { s.vt = t + .5; s.w = this.view(e.pos, s.y + Math.PI + .5, .36, .1, 1.6); s.c ??= s.w; } { const q = s.w - s.c; s.c += Math.atan2(Math.sin(q), Math.cos(q)) * Math.min(1, dt * 1.8); } this.shot(around(e.pos, s.c, .36, .1), e.pos.clone(), false, 7); return t > 13 || e.gone; }

  // ----- frog ambush -----
  ambush_in(s) {
    const pads = this.W.lilies.filter(l => l.r > .085 && Math.abs(Math.atan2(l.z, l.x) - MID) < .5), p = pads[Math.floor(Math.random() * pads.length)] || this.W.lilies[0]; s.f = this.take(this.any('frog', f => f.size > .8, () => this.sim.add('frog', V(p.x, .05, p.z), { size: 1 }))); s.n = inward(p); s.yaw = s.n + rr(-.4, .4);
    s.f.size = 1; s.f.pos.set(p.x, .006, p.z); s.f.vel.set(0, 0, 0); s.f.state = 'sit'; s.f.yaw = s.yaw; s.f.lk = null; s.f.wind = 0; s.d = this.take(this.any('dragonfly', null, () => this.sim.add('dragonfly', V(p.x, 1, p.z)))); s.d.safe = s.f; s.d.rest = 0; s.d.state = 'fly'; s.t = around(s.f.pos, s.yaw, .24, .1); s.d.pos.copy(around(s.t, s.yaw + .7, 1.5, .45)); s.side = Math.random() < .5 ? 1.35 : -1.35; this.lead(s.f, s.d); this.say('A frog waits on a lily pad, perfectly still.'); this.ambush(s, 0, 0);
  }
  ambush(s, dt, t) {
    const { f, d } = s; f.move.set(0, 0, 0); if (f.state !== 'sit') f.vel.set(0, f.vel.y, 0);
    if (this.phase === 0) { d.move.set(0, 0, 0); if (t > 3) { const q = go(d, s.t, .5); if (q < .25) d.move.copy(s.t).sub(d.pos).multiplyScalar(1.6); this.when(0, q < .05 || t > 9, () => this.say('A dragonfly drifts closer.')); } else d.move.copy(around(s.t, s.yaw + .7, 1.2, .4)).sub(d.pos).multiplyScalar(.6); }
    if (this.phase === 1) { d.move.copy(s.t).sub(d.pos).multiplyScalar(1.6); this.when(1, this.after(1.7), () => { s.hit = Math.random() < .65; this.want = .13; A.copy(d.pos).addScaledVector(d.vel, .08); if (!s.hit) { A.y -= .12; d.vel.set(Math.sin(s.yaw) * 1.6, 2.2, Math.cos(s.yaw) * 1.6); } this.sim.lick(f, A); }); }
    if (this.phase === 2) { if (!s.hit) d.move.set(Math.sin(s.yaw), .8, Math.cos(s.yaw)); this.when(2, this.after(2.6), () => { this.want = 1; if (d.gone) { this.lead(f); this.say('Gone in a tenth of a second. The hunter is now the meal.'); } else { d.staged = false; this.lead(f, d); this.say('Too slow. The dragonfly gets away.'); } }); }
    const m = f.pos.clone().lerp(s.t, .42); m.y = .06; this.shot(around(m, s.yaw + s.side, .5 - Math.min(.1, t * .008), .07), m, false, 3); return this.phase === 3 && this.after(4.5);
  }

  // ----- new eggs -----
  lay_in(s) { const old = this.sim.of('eggs'); while (old.length > 5) this.sim.remove(old.shift()); s.p = this.nest(); s.n = inward(s.p); s.v = this.view(s.p, s.n + .8, .34, -.03); s.f = this.take(this.any('frog', f => f.size > .8, () => this.sim.add('frog', s.p, { size: 1 }))); s.f.size = 1; s.f.pos.copy(around(s.p, s.n, .5, 0)); s.f.pos.y = -.03; s.f.vel.set(0, 0, 0); s.f.state = 'swim'; s.f.yaw = s.n + Math.PI; s.f.lk = null; this.lead(s.f); this.say('A well-fed frog returns to the shallows where it hatched.'); this.lay(s, 0, 0); }
  lay(s, dt, t) {
    const f = s.f; if (this.phase === 0) { A.set(s.p.x, f.pos.y, s.p.z); const d = go(f, A, .3); this.when(0, d < .07 || t > 8, () => { s.e = this.sim.layEggs(f); this.ui.cycle(); this.say('New eggs, and the cycle begins again.'); }); }
    if (this.phase === 1) { f.move.set(0, 0, 0); if (this.after(4)) f.move.set(Math.sin(s.n - .9), 0, Math.cos(s.n - .9)).multiplyScalar(.4); }
    const c = (s.e ? s.e.pos : f.pos).clone(); c.y = -.045; this.shot(around(c, s.v - t * .015, .34, -.03), c, true, 2.5); return this.phase === 1 && this.after(6.5);
  }

  // ----- wide views of the season -----
  glide(t, from, to, h0, h1) { const k = Math.min(1, t / 13), e = k * k * (3 - 2 * k), a = MID + from + (to - from) * e, r = shoreR(a) + 5 - e * 2; this.shot(V(Math.cos(a) * r, landH(Math.cos(a) * r, Math.sin(a) * r) + h0 + (h1 - h0) * e, Math.sin(a) * r), V(Math.cos(MID + 3.1) * 5, 1.1, Math.sin(MID + 3.1) * 5), false, 6); return t > 13.5; }
  fall_in(s) { this.size = 14; this.lead(); this.say(this.sim.env.through > .6 ? 'Late autumn. The dragonflies are gone, and the frogs are looking for deep water.' : 'Autumn. The leaves turn, and everything eats while it still can.'); this.glide(0, -.9, -.25, 2.6, 1.3); }
  fall(s, dt, t) { return this.glide(t, -.9, -.25, 2.6, 1.3); }
  winter_in(s) { this.size = 14; this.lead(); this.say('Winter. The pond is frozen over, and the meadow is still.'); this.glide(0, .8, .2, 2.4, 1.2); }
  winter(s, dt, t) { return this.glide(t, .8, .2, 2.4, 1.2); }

  // ----- under the ice -----
  ice_in(s) { const a = this.patch(.3, .8); s.l = this.take(this.any('larva', null, () => this.sim.add('larva', V(a.x, a.y, a.z), { grow: .6 }))); s.l.pos.set(a.x, a.y + .01, a.z); s.l.vel.set(0, 0, 0); s.n = this.view(s.l.pos, inward(a), .2, .05); s.l.yaw = s.n + 1.2; this.lead(s.l); this.say('Under the ice, a dragonfly larva waits. It barely needs to eat until spring.'); this.ice(s, 0, 0); }
  ice(s, dt, t) { s.l.move.set(Math.sin(s.n + 1.3), 0, Math.cos(s.n + 1.3)).multiplyScalar(Math.sin(t * .8) > .2 ? .35 : 0); this.shot(around(s.l.pos, s.n - .1 + t * .012, .2, .045), s.l.pos.clone(), true, 2.5); return t > 12; }
  sleep_in(s) { const l = this.sim.of('frog').filter(f => !f.player); if (!l.length) { this.sim.settle(3); l.push(...this.sim.of('frog')); } s.f = this.clearest(l, f => this.view(f.pos, inward(f.pos), .34, .09)); if (!s.f.hib) { s.f.state = 'swim'; s.f.hib = true; } s.n = this.view(s.f.pos, inward(s.f.pos), .34, .09); this.lead(); this.say('A frog lies on the pond bottom, its heart barely beating. It will wake when the water warms.'); this.sleep(s, 0, 0); }
  sleep(s, dt, t) { this.shot(around(s.f.pos, s.n + t * .012, .36 - t * .008, .085), s.f.pos.clone().add(V(0, .02, 0)), true, 2.5); return t > 11; }

  // ----- frogs calling at night -----
  chorus_in(s) {
    const pads = this.W.lilies.filter(l => l.r > .085 && Math.abs(Math.atan2(l.z, l.x) - MID) < .6), c = pads[Math.floor(Math.random() * pads.length)] || this.W.lilies[0], near = pads.filter(p => p !== c).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 2); s.n = inward(c); s.f = [];
    for (const p of [c, ...near]) { const f = this.take(this.any('frog', q => !q.staged && q.size > .6, () => this.sim.add('frog', V(p.x, .05, p.z), { size: 1 }))); f.pos.set(p.x, .006, p.z); f.vel.set(0, 0, 0); f.move.set(0, 0, 0); f.state = 'sit'; f.yaw = s.n + rr(-.5, .5); f.lk = null; f.wind = 0; f.k = rr(.3, 2); s.f.push(f); }
    s.v = this.view(s.f[0].pos, s.n + .3, .42, .07); this.lead(s.f[0]); this.say('After dark, the frogs call to each other across the water.'); this.chorus(s, 0, 0);
  }
  chorus(s, dt, t) { for (const f of s.f) { f.move.set(0, 0, 0); if ((f.k -= dt) < 0) { f.k = rr(2.2, 4); f.croak = 1.5; this.sim.on.croak?.(f); } } const p = s.f[0].pos.clone().add(V(0, .035, 0)); this.shot(around(p, s.v - .1 + t * .02, .42, .045), p, false, 3); return t > 13; }

  // ----- waiting out the rain -----
  shelter_in(s) { const l = this.W.reeds.filter(r => r.base < -.06 && Math.abs(Math.atan2(r.z, r.x) - MID) < .5), top = r => V(r.x + r.lx * (r.top - r.base), r.top + .01, r.z + r.lz * (r.top - r.base)), r = this.clearest(l.slice(0, 50), q => this.view(top(q), inward(q) + .5, .3, .05)); s.e = this.take(this.any('dragonfly', null, () => this.sim.add('dragonfly', top(r)))); s.e.pos.copy(top(r)); s.e.vel.set(0, 0, 0); s.e.move.set(0, 0, 0); s.e.state = 'perch'; s.e.rest = 1e6; s.n = this.view(s.e.pos, inward(r) + .5, .3, .05); s.e.yaw = s.n + 1.3; this.lead(s.e); this.say('Dragonflies do not fly in the rain. They hold on to the reeds and wait.'); this.shelter(s, 0, 0); }
  shelter(s, dt, t) { this.shot(around(s.e.pos, s.n + t * .014, .32, .04), s.e.pos.clone(), false, 3); return t > 11; }

  // ----- a lizard on warm stone -----
  bask_in(s) {
    const h = this.sim.homes[Math.floor(Math.random() * Math.min(6, this.sim.homes.length))], top = (a, k) => { const x = h.x + Math.cos(a) * h.r * k, z = h.z + Math.sin(a) * h.r * k; return V(x, this.W.climb(x, z), z); }; s.e = this.take(this.any('lizard', l => l.coat === 'rock' && l.grow > .8, () => this.sim.addLizard(0)));
    const a = rr(0, 6.28); s.e.pos.copy(top(a, .25)); s.e.vel.set(0, 0, 0); s.e.move.set(0, 0, 0); s.e.yaw = a + 2; s.c = this.sim.crickets.find(c => c.dead <= 0 && !c.hold) || this.sim.crickets[0]; s.c.dead = 0; s.c.air = false; s.c.hold = true; s.c.pos.copy(top(a + rr(1.6, 2.6), Math.min(.62, .42 / h.r))); s.look = s.e.pos.clone().lerp(s.c.pos, .4); s.v = this.view(s.look, Math.atan2(h.x, h.z) + Math.PI, .5, .14, 3); this.lead(s.e); this.say('A rock lizard warms itself on a boulder, doing push-ups to show the stone is taken.'); this.bask(s, 0, 0);
  }
  bask(s, dt, t) {
    const e = s.e; e.move.set(0, 0, 0); this.when(0, t > 5.5, () => this.say('A cricket lands too close.')); if (this.phase === 1 && this.after(1.6)) { e.dash = true; const d = this.sim.toward(e, s.c.pos); this.when(1, d < .075 || this.after(5), () => { if (d < .12) this.sim.takeCricket(e, s.c); e.move.set(0, 0, 0); this.want = .35; this.say(d < .12 ? 'Gone in a blink.' : 'This time, the cricket is quicker.'); }); } if (this.phase === 2 && this.after(.7)) this.want = 1;
    s.look.lerp(A.copy(e.pos).setY(e.pos.y + .015), .04); this.shot(around(s.look, s.v + t * .02, .46 - Math.min(.08, t * .008), .13), s.look.clone(), false, 3); return this.phase === 2 && this.after(4.5);
  }

  // ----- a snake hunts -----
  ground() { const l = this.sim.fields.filter(([x, z]) => shoreR(Math.atan2(z, x)) + .5 < Math.hypot(x, z)), q = l[Math.floor(Math.random() * l.length)] || this.sim.fields[0]; return V(q[0], landH(...q), q[1]); }
  hunt2(s, kind) {
    // the barest stretch of ground, so nothing hides the two of them
    const hides = (x, z) => landH(x, z) < .015 ? 9 : shoreDist(x, z) < .14 ? 0 : (1 - bare(x, z)) * 1.6 + longGrass(x, z) * 2.5, crowded = (x, z) => this.W.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + .14) || this.bough(x, z) < .3 ? 4 : 0, FAR = .95;
    const spots = kind === 'frog' ? this.W.perches.filter(p => p.bank && Math.abs(Math.atan2(p.z, p.x) - MID) < .9) : this.W.open.filter(([x, z]) => bare(x, z) > .8 && shoreDist(x, z) < 12).map(([x, z]) => ({ x, z })); let spot = null, a = 0, bs = 1e9;
    for (let n = 0; n < 260; n++) { const p = spots[Math.floor(Math.random() * spots.length)], h = rr(0, 6.283); let c = Math.random() * .5; for (const k of [0, .35, .7, 1]) { const x = p.x + Math.sin(h) * FAR * k, z = p.z + Math.cos(h) * FAR * k; c += hides(x, z) + crowded(x, z); } for (const sd of [-.6, .6]) c += hides(p.x + Math.sin(h + sd) * 1.2, p.z + Math.cos(h + sd) * 1.2) * .25; if (c < bs) { bs = c; a = h; spot = V(p.x, landH(p.x, p.z), p.z); } }
    s.e = this.take(this.any('snake', e => e.grow > .7, () => this.sim.addSnake(Math.floor(Math.random() * 3)))); s.q = this.take(kind === 'frog' ? this.any('frog', f => f.size > .6 && f.size < .95, () => this.sim.add('frog', spot, { size: .85 })) : this.any('lizard', l => l.coat === 'meadow' && l.grow > .7, () => this.sim.addLizard(1))); s.q.safe = s.e; s.q.pos.copy(spot); s.q.vel.set(0, 0, 0); s.q.move.set(0, 0, 0); if (kind === 'frog') { s.q.state = 'sit'; s.q.lk = null; s.q.wind = 0; }
    const p = around(spot, a, FAR, 0), yaw = a + Math.PI; s.e.pos.set(p.x, landH(p.x, p.z), p.z); s.e.yaw = yaw; s.e.up = s.e.eggs = null; s.e.high = false; s.e.v = 0; s.e.st = 0; s.e.reach = 0; s.e.bulge = 0; s.e.trail = []; for (let i = 0, x = p.x, z = p.z; i < 80; i++) { s.e.trail.push({ x, z }); const h = yaw + Math.PI + .55 * Math.cos(s.e.ph - i * .21); x += Math.sin(h) * .0107; z += Math.cos(h) * .0107; } s.q.yaw = a + rr(1.2, 2.2); s.last = spot.clone(); { let b = .6, q = 1e9; for (const sd of [-.9, -.6, -.35, .35, .6, .9]) { const c = around(p, a + sd, .55, .2), n = this.blocked(c, spot) + this.blocked(c, p) + hides(c.x, c.z) * .4 + crowded(c.x, c.z); if (n < q) { q = n; b = sd; } } s.side = b; } const n = nameOf(s.e); this.lead(s.e, s.q);
    this.say(kind === 'frog' ? `A ${n} has caught the scent of a frog.` : `A ${n} tastes the air with its tongue. There is a lizard nearby.`);
  }
  hunted(s, dt, t, kind) {
    const { e, q } = s; e.staged = true; if (this.phase === 0) { q.move.set(0, 0, 0); if (kind === 'frog') q.vel.set(0, q.vel.y, 0); const d = this.sim.toward(e, q.pos); e.prey = q; e.move.multiplyScalar(d > .7 ? .62 : Math.sin(t * 1.4) > -.35 ? .36 : .02); if (d < .45) this.want = .7; this.when(0, d < .2 || t > 18, () => { s.hit = d < .26 && Math.random() < .6; this.sim.snakeStrike(e, q, s.hit); if (!s.hit) { q.staged = false; q.safe = true; this.sim.startle(q, e); } this.want = .14; }); if (!q.gone) s.last.copy(q.pos); }
    else { e.move.set(0, 0, 0); if (this.phase === 1) this.when(1, this.after(1.5), () => { this.want = 1; e.prey = null; if (s.hit) { this.lead(e); this.say(kind === 'frog' ? 'Caught. It will swallow the frog whole, and not eat again for days.' : kind === 'mouse' ? 'Caught. The mouse never saw it coming.' : 'Caught. Even a quick lizard can be a moment too slow.'); } else { this.lead(e, q); this.say(kind === 'frog' ? 'Missed. One leap, and the frog is gone.' : kind === 'mouse' ? 'Missed. The mouse bolts for the nearest bush.' : 'Missed. The lizard is gone before the dust settles.'); } }); }
    const d = e.pos.distanceTo(s.last); s.back ??= Math.atan2(e.pos.x - s.last.x, e.pos.z - s.last.z); if (!this.phase && d > .1) s.back = Math.atan2(e.pos.x - s.last.x, e.pos.z - s.last.z); const m = e.pos.clone().lerp(s.last, this.phase === 2 ? .12 : .5); m.y += .02; const wide = clamp(1.1 * innerHeight / innerWidth, 1, 1.55); this.shot(around(e.pos, s.back + s.side * (d > .4 ? .72 : 1.4), (.36 + d * .24) * wide, (.2 + d * .08) * wide), m, false, 2.4); /* over the snake's shoulder */ return this.phase === 2 && this.after(5);
  }
  coil_in(s) { this.hunt2(s, 'frog'); this.coil(s, 0, 0); } coil(s, dt, t) { return this.hunted(s, dt, t, 'frog'); }
  chase_in(s) { this.hunt2(s, 'lizard'); this.chase(s, 0, 0); } chase(s, dt, t) { return this.hunted(s, dt, t, 'lizard'); }

  // ----- a mouse gathers seeds -----
  gather_in(s, text) {
    const open = this.noBough(this.W.open.filter(([x, z]) => bare(x, z) > .75 && shoreDist(x, z) < 14 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .45)), 1.2), [x, z] = open[Math.floor(Math.random() * open.length)]; s.e = this.take(this.any('mouse', m => m.grow > .7, () => this.sim.addMouse())); s.a = rr(0, 6.28); const at = k => { const px = x + Math.sin(s.a) * k, pz = z + Math.cos(s.a) * k; return V(px, landH(px, pz), pz); };
    s.e.pos.copy(at(-.55)); s.e.vel.set(0, 0, 0); s.e.yaw = s.a; s.e.munch = 0; s.e.fear = 0; s.seeds = this.sim.seeds.slice(0, 3); s.seeds.forEach((q, i) => { q.dead = 0; q.fresh = true; q.pos.copy(at(-.1 + i * .42)); }); s.i = 0; s.look = s.e.pos.clone(); s.v = this.view(at(.2), s.a + 1.35, .55, .14, .8); this.lead(s.e); this.say(text); this.gather(s, 0, 0);
  }
  gather(s, dt, t) { const e = s.e, q = s.seeds[s.i]; e.move.set(0, 0, 0); e.dash = false; if (q && !(e.munch > 0) && t > 1.5) { if (this.sim.toward(e, q.pos) < .06) { this.sim.takeSeed(e, q); e.munch = 2.2; s.i++; } else e.move.multiplyScalar(Math.sin(t * 2.2) > -.5 ? .9 : 0); } s.look.lerp(A.copy(e.pos).setY(e.pos.y + .03), .05); this.shot(around(s.look, s.v + t * .012, .5, .13), s.look.clone(), false, 3); return t > 13; }
  forage_in(s) { this.gather_in(s, 'When it gets dark, the mice come out of the bushes to gather seeds.'); } forage(s, dt, t) { return this.gather(s, dt, t); }
  snowmouse_in(s) { this.gather_in(s, 'Mice do not sleep through the winter. This one is finding seeds in the snow.'); } snowmouse(s, dt, t) { return this.gather(s, dt, t); }

  // ----- songbirds -----
  song_in(s) {
    const c = Math.floor(Math.random() * 3), l = this.sim.birdSpots.filter(p => p.y - landH(p.x, p.z) > .3), p = this.clearest(l.sort(() => Math.random() - .5).slice(0, 12), q => this.view(q, inward(q), .75, .1, 3)); s.v = this.view(p, inward(p), .75, .1, 3); s.e = this.take(this.any('bird', b => b.coat === BIRDS[c] && b.grow > .8, () => this.sim.addBird(c)));
    s.e.pos.set(p.x, p.y, p.z); s.e.vel.set(0, 0, 0); s.e.move.set(0, 0, 0); s.e.state = 'perch'; s.e.plan = null; s.e.yaw = s.v + 1.1; s.k = 1; s.d = .3 + T.size[BIRDS[c]] * 1.6; this.lead(s.e); this.say({ sparrow: 'A common sparrow chirps from its lookout. This one will stay all winter.', wren: 'A northern house wren. It is tiny, and its song is one of the loudest here.', robin: 'An American robin sings. This is its patch, and it wants everyone to know.' }[BIRDS[c]]); this.song(s, 0, 0);
  }
  song(s, dt, t) {
    const e = s.e; e.move.set(0, 0, 0); if (t < 11 && (s.k -= dt) < 0) { s.k = 3.6; e.song = 2.2; this.sim.on.sing?.(e); } if (t > 11.5) { e.plan ||= { perch: this.sim.farSpot(e.pos, 3) }; if (e.plan.perch && this.sim.flyTo(e, e.plan.perch, true)) e.plan = {}; }
    s.look ||= V(e.pos.x, e.pos.y + T.size[e.coat] * .3, e.pos.z); if (t > 11.5) s.look.lerp(e.pos, .05); this.shot(around(s.look, s.v + Math.min(t, 11) * .014, s.d, .05), s.look.clone(), false, 3); return t > 14;
  }
  // a family at home: nestlings begging as the parent brings food, or fox kits playing at the den beside their mother
  family_in(s) {
    const sim = this.sim, fox = Math.random() < .4 && !this.sim.env.dark;
    if (fox) {
      let mom = sim.of('fox').find(e => !e.player && e.fam && sim.kidsOf(e.fam).length);
      if (!mom) { mom = this.any('fox', e => e.grow >= 1 && !e.fam, () => sim.addFox()); const b = sim.denFor(mom) || sim.bedFor(mom), home = { x: b.x, z: b.z, r: .5 }; sim.family(mom, [0, 1, 2].map(i => { const k = sim.addFox({ at: V(b.x + Math.sin(i * 2.1) * .6, 0, b.z + Math.cos(i * 2.1) * .6), grow: .06, timer: rr(0, 2) }); k.pos.y = landH(k.pos.x, k.pos.z); return k; }), home); }
      const h = mom.fam.home; mom.prey = null; mom.pos.set(h.x + .3, landH(h.x + .3, h.z), h.z); mom.rear = 'tend'; mom.rearT = 0; mom.rearFor = 30; mom.asleep = false; for (const k of sim.kidsOf(mom.fam)) { k.nurse = Math.max(k.nurse, 40); if (k.pos.distanceTo(mom.pos) > 2) k.pos.set(h.x + rr(-.6, .6), 0, h.z + rr(-.6, .6)).setY(landH(k.pos.x, k.pos.z)); }
      s.p = V(h.x, landH(h.x, h.z) + .25, h.z); s.d = 2; s.up = 1.4; s.v = this.side(s.p, s.d, s.up); /* over the grass, not through it */ s.e = mom; this.lead(mom, sim.kidsOf(mom.fam)[0]);
      this.say('A red fox den, ' + (Math.hypot(h.x - (sim.placeOf('log')?.x ?? 99), h.z - (sim.placeOf('log')?.z ?? 99)) < 8 ? 'in the hollow log' : 'in a gap between the rocks') + '. The kits tumble and play near the entrance while their mother rests beside them. She brings food home for them until they can hunt.'); return this.family(s, 0, 0);
    }
    let n = sim.list.find(q => q.kind === 'clutch' && q.of === 'bird' && q.hatched && sim.kidsOf(q.fam).length && q.mom && !q.mom.gone && this.bushes().some(b => Math.hypot(b.x - q.pos.x, b.z - q.pos.z) < .4));
    if (!n) {
      const c = Math.floor(Math.random() * 3), at = b => V(b.x + .12, b.crown - .03, b.z + .05), b = this.clearest(this.bushes().sort(() => Math.random() - .5).slice(0, 12), q => this.view(at(q), inward(at(q)), .6, .12, 3));
      const mom = this.any('bird', e => e.coat === BIRDS[c] && e.grow >= 1 && !e.fam && !(e.nurse > 0), () => sim.addBird(c)); mom.pos.set(b.x, b.crown, b.z); mom.state = 'perch'; mom.plan = null;
      n = sim.layNest(mom); n.brood = 3; n.age = 1; sim.up_clutch(n, 0);
    }
    const mom = n.mom, k = n.b.size; for (const q of sim.kidsOf(n.fam)) q.nurse = Math.max(q.nurse, 30); mom.prey = null; mom.plan = null; mom.rear = 'back'; mom.rearT = 0;
    if (mom.pos.distanceTo(n.pos) < 1) { mom.pos.set(n.pos.x + 2.2, n.pos.y + .6, n.pos.z + 1.2); mom.state = 'perch'; } // it comes flying in with food
    s.p = V(n.pos.x, n.pos.y + .02, n.pos.z); s.d = .34 + k * 2; s.up = .2 + k; s.v = this.beside(s.p, s.d, s.up); s.e = mom; this.lead(mom, sim.kidsOf(n.fam)[0]); // from beside the bush, just high enough to look into the nest
    this.say({ sparrow: 'A house sparrow nest. Both parents bring insects, and the nestlings beg with their beaks wide open.', wren: 'A house wren nest of twigs, lined with soft grass. The parent feeds its young hundreds of times a day.', robin: "A robin's nest, woven from twigs and grass. The parent brings worms and insects, and the nestlings beg as soon as it lands." }[n.coat]);
    return this.family(s, 0, 0);
  }
  family(s, dt, t) { this.shot(around(s.p, s.v + t * .012, s.d, s.up), s.p.clone(), false, 3); return t > 18; }
  // bushes with a nest fork that hold no berries, and the two sides from which nest and seat are both in the picture
  bushes() { const B = this.sim.placeOf('berry')?.bushes || [], l = this.sim.nests.filter(b => B.every(q => Math.hypot(q.x - b.x, q.z - b.z) > .5)); return l.length ? l : this.sim.nests.slice(); }
  beside(p, d, up) { let b = 2.5, m = 1e9; for (const a of [2.5, -.1, 2.1, .3]) { const n = this.blocked(around(p, a, d, up), p); if (n < m - .5) { m = n; b = a; } } return b; }
  // a parent settles on the eggs: a songbird in its bush, a duck on the ground, a hawk high in its tree
  brood_in(s) {
    const sim = this.sim, k = s.kind = this.wantBrood || ['bird', 'duck', 'hawk'][Math.floor(Math.random() * 3)], old = sim.list.find(q => q.kind === 'clutch' && q.of === k && !q.hatched && !q.gone && !q.mine && q.mom && !q.mom.gone && !q.mom.player); let n = old, e = n?.mom;
    if (!n) {
      if (k === 'bird') { const b = this.clearest(this.bushes().filter(b => !sim.list.some(q => q.kind === 'clutch' && !q.gone && Math.hypot(q.pos.x - b.x, q.pos.z - b.z) < .6)).sort(() => Math.random() - .5).slice(0, 10), q => { this.score = this.blocked(around(V(q.x, q.crown, q.z), 2.5, .75, .15), V(q.x, q.crown, q.z)); }); e = this.any('bird', q => q.grow >= 1 && !q.fam && !(q.nurse > 0), () => sim.addBird(Math.floor(Math.random() * 3))); e.pos.set(b.x, b.crown, b.z); e.state = 'perch'; e.plan = null; n = sim.layNest(e); }
      else if (k === 'duck') { e = this.any('duck', d => d.grow >= 1 && d.coat === 'hen' && !d.fam, () => sim.addDuck({ grow: 1, coat: 'hen' })); { const q = this.clearest(sim.duckNests.filter(q => !sim.list.some(c => c.kind === 'clutch' && !c.gone && Math.hypot(c.pos.x - q.x, c.pos.z - q.z) < .6)), q => { this.score = this.blocked(around(V(q.x, q.y + .15, q.z), 1.5, .75, .42), V(q.x, q.y + .15, q.z)); }) || this.clearing(); e.pos.set(q.x, landH(q.x, q.z), q.z); } e.state = 'walk'; n = sim.layDuck(e); if (!e.fam) sim.brood(e, n); }
      else { e = this.any('hawk', q => q.grow >= 1 && !q.fam, () => sim.addRaptor('hawk')); n = sim.layAerie(e); }
    }
    this.take(e); s.e = e; s.n = n; n.age = Math.min(n.age || 0, .5); e.vel.set(0, 0, 0); Object.assign(e, { plan: null, jump: null, munch: 0, open: 0, sit: 0, state: k === 'duck' ? 'walk' : 'perch' }); const b = k === 'bird' && sim.nests.slice().sort((a, b) => Math.hypot(a.x - n.pos.x, a.z - n.pos.z) - Math.hypot(b.x - n.pos.x, b.z - n.pos.z))[0]; s.from = b ? V(b.x, b.crown, b.z) : n.pos.clone();
    const L = bodyLength(e); s.p = n.pos.clone().add(V(0, L * .3, 0)); s.d = k === 'bird' ? .35 + L * 1.6 : k === 'duck' ? 1.5 : 1.7; s.up = k === 'bird' ? .14 : k === 'duck' ? .42 : .6; s.v = k === 'bird' ? this.beside(s.p, s.d, s.up) : k === 'duck' ? this.side(s.p, s.d, s.up) : this.sky1(s.p, s.d, s.up, Math.atan2(n.pos.x - (n.crook?.of?.x ?? 0), n.pos.z - (n.crook?.of?.z ?? 0))) ?? 0; e.yaw = s.v + 1.2; this.size = 2.5; this.lead(e);
    this.say(k === 'duck' ? 'A mallard on her nest, a hollow lined with her own down. She will sit here for about four weeks.' : k === 'hawk' ? 'High in the tree, a red-tailed hawk lowers itself onto its eggs. It will keep them warm for about a month.' : 'A ' + { sparrow: 'house sparrow', wren: 'house wren', robin: 'robin' }[e.coat] + ' comes back to its eggs. It keeps them warm with its belly for about two weeks.'); this.brood(s, 0, 0);
  }
  brood(s, dt, t) { const { e, n } = s; if (e.gone || n.gone) return true; const u = clamp((t - 2.5) / .45, 0, 1); e.move.set(0, 0, 0); e.vel.set(0, 0, 0); e.pos.copy(s.from).lerp(n.pos, u); if (s.kind === 'bird') e.pos.y += Math.sin(u * Math.PI) * .05; e.rear = t > 3.2 ? 'tend' : 'back'; e.rearT = 0; e.rearFor = 30; this.shot(around(s.p, s.v + t * .014, s.d, s.up), s.p.clone(), false, 3); return t > 12; }
  // a yellow garden spider waiting head-down in the middle of its web
  spider_in(s) {
    const l = this.sim.webs, w = l[Math.floor(Math.random() * l.length)], sp = w.spider; if (sp.dead > 0) { sp.dead = 0; sp.state = 'hub'; sp.pos.copy(w.c); }
    s.w = w; s.side = Math.random() < .5 ? 1 : -1; s.k = (Math.random() < .5 ? 1 : -1) * .1;
    this.say(w.c.y > landH(w.c.x, w.c.z) + 1.2 ? 'A yellow garden spider has strung its web between two branches of the fallen tree. It waits head-down in the middle, day and night.' : 'A yellow garden spider waits head-down in the middle of its web. The white zigzag may warn birds not to fly through and wreck it. Gnats, moths, fireflies and butterflies get stuck; dragonflies often tear free.');
    return this.spider(s, 0, 0);
  }
  spider(s, dt, t) { const w = s.w, at = w.spider.pos, p = at.clone().addScaledVector(w.n, s.side * (.5 - t * .012)).addScaledVector(w.right, s.k + t * .004); p.y += .05; this.shot(p, at.clone(), false, 3); return t > 13; }
  peck_in(s) {
    const c = Math.floor(Math.random() * 3), open = this.noBough(this.W.open.filter(([x, z]) => bare(x, z) > .75 && shoreDist(x, z) < 14 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .5)), 1), [x, z] = open[Math.floor(Math.random() * open.length)]; s.e = this.take(this.any('bird', b => b.coat === BIRDS[this.sim.env.season === 2 ? 0 : c], () => this.sim.addBird(c))); s.a = rr(0, 6.28);
    const at = k => { const px = x + Math.sin(s.a) * k, pz = z + Math.cos(s.a) * k; return V(px, landH(px, pz), pz); }; s.e.pos.copy(at(-1.6)); s.e.pos.y += .9; s.e.state = 'fly'; s.e.plan = null; s.e.munch = 0; s.e.yaw = s.a; s.e.vel.set(Math.sin(s.a) * 1.5, 0, Math.cos(s.a) * 1.5);
    s.seeds = this.sim.seeds.slice(3, 6); s.seeds.forEach((q, i) => { q.dead = 0; q.fresh = true; q.pos.copy(at(i * .26)); }); s.i = 0; s.look = at(0); s.look.y += .05; s.v = this.view(at(.2), s.a + 1.3, .6, .16, .8); this.lead(s.e); this.say('Seeds on bare ground are an easy meal, but it is the one place a snake can reach a bird.'); this.peck(s, 0, 0);
  }
  peck(s, dt, t) {
    const e = s.e, q = s.seeds[s.i]; e.move.set(0, 0, 0); if (q && !(e.munch > 0)) { if (e.state !== 'ground') this.sim.flyTo(e, q.pos, false); else if (this.sim.toward(e, q.pos) < .06) { this.sim.peckAt(e, { o: q }); e.munch = 1.8; s.i++; } } else if (!q && t > 9.5) { e.plan ||= { perch: this.sim.farSpot(e.pos, 2) }; if (e.plan.perch && this.sim.flyTo(e, e.plan.perch, true)) e.plan = {}; }
    if (e.state === 'ground') s.look.lerp(A.copy(e.pos).setY(e.pos.y + .05), .05); this.shot(around(s.look, s.v + t * .012, .62, .16), s.look.clone(), false, 3); return t > 12.5;
  }

  // ----- the hawk -----
  hawk(k = 'hawk') { const e = this.take(this.any(k, h => h.grow > .8, () => this.sim.addRaptor(k))); e.prey = e.plan = e.lock = null; e.munch = 0; e.diving = e.claw = false; e.open = 1; e.state = 'fly'; e.dash = false; return e; }
  soar_in(s) { s.e = this.hawk(); s.c = { x: Math.cos(MID) * 14, z: Math.sin(MID) * 14 }; s.a = MID + rr(-.6, .6); s.e.pos.set(s.c.x + Math.sin(s.a) * 8, 8.5, s.c.z + Math.cos(s.a) * 8); s.e.yaw = s.a + Math.PI / 2; s.e.vel.set(Math.sin(s.e.yaw) * 5, 0, Math.cos(s.e.yaw) * 5); s.k = 2.5; this.size = 14; this.lead(s.e); this.say(this.sim.env.season === 3 ? 'A red-tailed hawk. It stays all winter, watching the snow for anything that moves.' : 'A red-tailed hawk rides the warm air. From up here it can see a mouse move in the grass.'); this.soar(s, 0, 0); }
  soar(s, dt, t) { const e = s.e; this.sim.circle(e, s.c, 8, 8.5 - t * .12); if ((s.k -= dt) < 0) { s.k = 9; this.sim.on.scream?.(e); } const out = Math.atan2(e.pos.x - s.c.x, e.pos.z - s.c.z); this.shot(around(e.pos, out - .95, 1.75, .95), A.copy(e.pos).addScaledVector(e.vel, .05).clone(), false, 9); return t > 13; }
  swoop_in(s) { s.kind = 'owl'; this.stoop_in(s); } swoop(s, dt, t) { return this.stoop(s, dt, t); }
  stoop_in(s) { const owl = s.kind === 'owl';
    const open = this.W.open.filter(([x, z]) => bare(x, z) > .75 && shoreDist(x, z) < 14 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .8)), grassy = p => landH(p.x, p.z) < .01 ? 5 : (1 - bare(p.x, p.z)) * 2 + longGrass(p.x, p.z) * 3; let n = 1e9;
    for (let i = 0; i < 70; i++) { const [x, z] = open[Math.floor(Math.random() * open.length)], a = rr(0, 6.283), p = V(x, landH(x, z), z), v = a + Math.PI + (i % 2 ? .3 : -.3), c = around(p, v, 2, .33), q = grassy(c) + grassy(around(p, v, 1.3, 0)) + this.blocked(c, p) * 2 + this.blocked(around(p, a, 9, .3), p) * .5 + this.W.trees.filter(w => [5, 11, 17].some(k => Math.hypot(w.x - x - Math.sin(a) * k, w.z - z - Math.cos(a) * k) < 4)).length * 4; if (q < n) { n = q; s.a = a; s.v = v; s.p = p; } }
    s.q = this.take(this.any('mouse', m => m.grow > .7, () => this.sim.addMouse())); s.q.pos.copy(s.p); s.q.vel.set(0, 0, 0); s.q.move.set(0, 0, 0); s.q.yaw = s.a + 1.9; s.q.munch = 4; s.e = this.hawk(s.kind); s.q.safe = s.e; s.e.pos.copy(around(s.p, s.a, 19, 10)); s.e.yaw = s.a + Math.PI; s.e.vel.set(0, 0, 0); s.hit = Math.random() < .6; /* the camera faces the dive */ s.look = s.p.clone().add(V(0, .05, 0)); this.lead(s.e, s.q); this.say(owl ? 'Night, and a mouse is out looking for seeds. In the dark, something has heard it.' : 'A mouse, out in the open. High above, something has seen it.'); this.stoop(s, 0, 0);
  }
  stoop(s, dt, t) {
    const { e, q } = s, far = e.pos.distanceTo(s.p); if (this.phase === 0) {
      q.move.set(0, 0, 0); if (t < 4.5) { this.sim.circle(e, { x: s.p.x + Math.sin(s.a) * 17, z: s.p.z + Math.cos(s.a) * 17 }, 3, s.p.y + 10); q.munch = Math.max(q.munch, 1); }
      else { if (!s.cry) { s.cry = true; if (e.kind === 'hawk') this.sim.on.scream?.(e); } const r = this.sim.hawkDive(e, q, dt, s.hit); if (!r && !s.hit && far < 2.2) { q.munch = 0; q.staged = false; q.safe = true; this.sim.startle(q, e); e.lock ||= s.p.clone(); } this.want = far < 3 ? .16 : far < 7 ? .5 : 1; this.when(0, !!r || t > 16, () => { e.lock = null; e.munch = q.gone ? 9 : 0; }); }
    } else { e.move.set(0, 0, 0); if (!q.gone) { e.dash = false; e.move.set(Math.sin(s.a + Math.PI), .6, Math.cos(s.a + Math.PI)); } if (this.phase === 1) this.when(1, this.after(.9), () => { this.want = 1; this.lead(e, q); this.say(q.gone ? e.kind === 'owl' ? 'It never heard a thing. Soft edges on its feathers let an owl fly without a sound.' : 'It never heard a thing. One mouse feeds a hawk for most of the day.' : 'Too late. The mouse is already under cover.'); }); }
    const near = clamp(1 - far / 9, 0, 1), wide = this.phase && q.gone ? 1 : near; if (this.phase < 1 && t > 5) s.look.lerp(A.copy(s.p).add(V(0, clamp(.12 + far * .13, .2, .6), 0)), .08); else if (q.gone) s.look.lerp(A.copy(e.pos).add(V(0, .16, 0)), .05); else if (this.phase) s.look.lerp(e.pos, .07); /* a miss: follow it up */ this.shot(around(s.p, s.v + t * .008, .75 + wide * 1.25, .17 + wide * .16), s.look.clone(), false, 3); return this.phase === 2 && this.after(5);
  }

  // ----- the owl calls -----
  hoot_in(s) {
    s.e = this.hawk('owl'); const l = this.sim.hawkSpots.filter(p => p.view !== undefined); l.sort(() => Math.random() - .5); s.p = l[0]; s.v = s.p.view; for (const p of l.slice(0, 8)) { const v = this.sky1(V(p.x, p.y + .24, p.z), 1.25, .1, p.view); if (v !== undefined) { s.p = p; s.v = v; break; } }
    s.e.pos.set(s.p.x, s.p.y, s.p.z); s.e.state = 'perch'; s.e.open = 0; s.e.vel.set(0, 0, 0); s.e.move.set(0, 0, 0); s.e.yaw = s.v + .35; s.k = 1.2; s.look = V(s.p.x, s.p.y + .24, s.p.z); this.size = 6; this.lead(s.e); this.say('A great horned owl. It has slept all day, and now the night belongs to it.'); this.hoot(s, 0, 0);
  }
  hoot(s, dt, t) { const e = s.e; e.move.set(0, 0, 0); if (t < 11 && (s.k -= dt) < 0) { s.k = 5.2; this.sim.on.hoot?.(e); } if (t > 11.5) { s.to ||= this.sim.roost(e); this.sim.hawkTo(e, s.to, dt); s.look.lerp(e.pos, .05); } this.shot(around(s.look, s.v + Math.min(t, 11) * .01, t > 11.5 ? 1.5 : 1.25, .1), s.look.clone(), false, 3); return t > 14; }

  // ----- fireflies -----
  glow_in(s) { this.size = 6; this.lead(); this.say('Fireflies. Each flash is a male calling to a mate down in the grass.'); this.glow(s, 0, 0); }
  glow(s, dt, t) { const k = Math.min(1, t / 14), a = MID + .34 - k * .3, r = shoreR(a) + 6.5 - k * 1.2, x = Math.cos(a) * r, z = Math.sin(a) * r; this.shot(V(x, Math.max(landH(x, z), 0) + 1.15 - k * .35, z), V(Math.cos(MID - .1) * (shoreR(MID) + .5), .75, Math.sin(MID - .1) * (shoreR(MID) + .5)), false, 6); return t > 14; }

  // ----- the squirrel and the oak -----
  squirrel(p) { const S = this.sim, e = this.take(this.any('squirrel', q => q.grow > .8 && !(q.nurse > 0), () => S.addSquirrel())); S.outOfNest(e); Object.assign(e, { on: null, fling: null, fear: 0, dig: 0, munch: 0, hold: false, carry: false, speed: 0, base: undefined, steer: null, ab: null }); e.off?.set(0, 0, 0); e.pos.copy(p); return e; }
  oak_in(s) {
    const o = this.sim.W.oak, S = this.sim, K = o.limbs.filter(l => l.depth === 1).sort((a, b) => a.at - b.at)[Math.floor(rr(0, 3))]; surf(K, .5, 0, SF); const out = Math.atan2(SF.c.x - o.x, SF.c.z - o.z); s.v = out + (Math.random() < .5 ? .9 : -.9); const g = around(V(o.x, 0, o.z), s.v, 3.6, 0); g.y = landH(g.x, g.z);
    s.e = this.squirrel(g); s.e.yaw = s.v + Math.PI; s.to = { L: K, t: .5 }; s.look = g.clone().add(V(0, .3, 0)); this.lead(s.e); this.say('A fox squirrel, and one of the two oaks in the meadow. Its claws hold on any bark, upward and downward.'); this.oak(s, 0, 0);
  }
  oak(s, dt, t) {
    const e = s.e, S = this.sim; e.move.set(0, 0, 0); e.dash = !this.phase && Math.sin(t * 1.4) > -.5; if (t > .8 && !this.phase && !e.fling && S.sqGo(e, s.to)) this.when(0, true, () => this.say(S.env.season === 2 ? 'Up here no fox can follow. From this branch it watches the acorns fall.' : 'Up here no fox can follow. It sits with its tail over its back, and looks down on the meadow.'));
    s.look.lerp(A.copy(e.pos).addScaledVector(e.n, .12), .13); const c = around(s.look, s.v, e.on ? 2 : 2.7, e.on ? e.on.L.depth ? .6 : .3 : 1.1); this.shot(c, s.look.clone(), false, 2.4); return (this.phase && this.after(5)) || t > 24;
  }
  acorns_in(s) {
    const S = this.sim; s.snow = S.env.season === 3; const l = Array.from({ length: 24 }, () => S.underOak(V()).clone()).filter(p => this.sim.W.solids.every(q => Math.hypot(q.x - p.x, q.z - p.z) > q.r + 1.1) && !longGrass(p.x, p.z)); s.p = this.clearest(l.length ? l : [S.underOak(V()).clone()], p => { this.side(p, 1.5, .4); this.score = this.sideScore; }); s.v = this.side(s.p, 1.5, .4); s.a = s.v + 1.5; const at = k => { const x = s.p.x + Math.sin(s.a) * k, z = s.p.z + Math.cos(s.a) * k; return V(x, landH(x, z), z); }; s.at = at;
    s.e = this.squirrel(at(-1.3)); s.e.yaw = s.a; if (s.snow) s.o = S.buryAt(at(-.2)); else { const [a, b] = S.acorns; for (const [q, k] of [[a, -.35], [b, .15]]) { q.pos.copy(at(k)); q.dead = q.y = q.v = 0; q.fresh = true; } s.o = a; s.b = b; } s.look = at(-.6).add(V(0, .16, 0)); this.lead(s.e); this.say(s.snow ? 'Midday in winter. The squirrel buried hundreds of acorns in autumn, and now it is hungry.' : 'Autumn, and the oak is dropping its acorns. The squirrel eats some at once.'); this.acorns(s, 0, 0);
  }
  acorns(s, dt, t) {
    const e = s.e, S = this.sim; e.move.set(0, 0, 0); e.dash = false; const go = p => { const d = S.toward(e, p); if (d < .5) e.move.multiplyScalar(.6); return d; };
    if (s.snow) { if (!this.phase && t > .8) { if (e.dig > 0 || go(s.o.pos) < .17) { e.move.set(0, 0, 0); e.dig = (e.dig || 0) + dt; if (e.dig > 3.4) this.when(0, true, () => { S.digUp(e, s.o); e.munch = 7; this.say('It smells them through the snow, its own and those of others.'); }); } } }
    else if (!this.phase) { if (t > .8 && go(s.o.pos) < .13) this.when(0, true, () => { S.takeAcorn(e, s.o); e.munch = 5; }); }
    else if (this.phase === 1) { if (!(e.munch > 0) && go(s.b.pos) < .13) this.when(1, true, () => { S.takeAcorn(e, s.b, true); this.say('The others it hides, one by one, for the winter. Those it forgets may grow into oaks.'); }); }
    else if (this.phase === 2) { if (e.dig > 0 || go(s.at(1)) < .15) { e.move.set(0, 0, 0); e.dig = (e.dig || 0) + dt; if (e.dig > 3.2) this.when(2, true, () => S.buryIt(e)); } }
    s.look.lerp(A.copy(e.pos).setY(e.pos.y + .15), .05); this.shot(around(s.look, s.v + t * .008, 1.35, .3), s.look.clone(), false, 3); return s.snow ? this.phase && this.after(6.5) : this.phase === 3 && this.after(2) || t > 40;
  }

  // ----- the rabbit and the fox -----
  clearing(need = .8) { const room = n => this.noBough(this.W.open.filter(([x, z]) => bare(x, z) > .75 && shoreDist(x, z) < 15 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + n)), 2); let open = room(need); if (!open.length) open = room(.8); const [x, z] = open[Math.floor(Math.random() * open.length)]; return V(x, landH(x, z), z); }
  nibble_in(s) {
    const p = this.clearing(); s.a = rr(0, 6.28); const at = k => { const x = p.x + Math.sin(s.a) * k, z = p.z + Math.cos(s.a) * k; return V(x, landH(x, z), z); }; s.e = this.take(this.any('rabbit', m => m.grow > .8, () => this.sim.addRabbit())); s.e.pos.copy(at(-.7)); s.e.base = undefined; s.e.vel.set(0, 0, 0); s.e.yaw = s.a; s.e.munch = s.e.hopT = 0; s.e.fear = 0; s.e.dash = false;
    s.food = this.sim.clovers.slice(0, 2); s.food.forEach((q, i) => { q.dead = 0; q.fresh = true; q.pos.copy(at(.1 + i * .75)); }); s.i = 0; s.look = at(-.2).add(V(0, .12, 0)); s.v = this.view(at(0), s.a + 1.2, 1.25, .28, .9); this.lead(s.e); this.say(this.sim.env.season === 3 ? 'A cottontail rabbit, awake all winter, digs down to the last green leaves.' : 'A cottontail rabbit eats clover. Its ears never stop listening.'); this.nibble(s, 0, 0);
  }
  nibble(s, dt, t) {
    const e = s.e, q = s.food[s.i]; e.move.set(0, 0, 0); if (t < 10) { if (q && !(e.munch > 0) && t > 1) { if (this.sim.toward(e, q.pos) < this.sim.cloverReach(e)) { e.move.set(0, 0, 0); this.sim.takeClover(e, q); e.munch = 3.4; s.i++; } } } else { e.munch = 0; if (t > 11.2) { e.dash = true; e.move.set(Math.sin(s.a + .4 + Math.sin(t * 5) * .6), 0, Math.cos(s.a + .4 + Math.sin(t * 5) * .6)); } this.when(0, true, () => this.say('It heard something. A rabbit never waits to find out what.')); }
    s.look.lerp(A.copy(e.pos).setY(e.pos.y + .12), t > 11.2 ? .03 : .05); this.shot(around(s.look, s.v + Math.min(t, 11) * .01, 1.2, .24), s.look.clone(), false, 3); return t > 14;
  }
  pounce_in(s) {
    s.p = this.clearing(1.9); s.a = rr(0, 6.28); const snow = this.sim.env.season === 3; s.q = this.take(this.any('mouse', m => m.grow > .7, () => this.sim.addMouse())); s.q.pos.copy(s.p); s.q.vel.set(0, 0, 0); s.q.move.set(0, 0, 0); s.q.yaw = s.a + 1.4; s.q.munch = 9; s.e = this.take(this.any('fox', m => m.grow > .8, () => this.sim.addFox())); s.q.safe = s.e; s.e.pos.copy(around(s.p, s.a, 4.4, 0)); s.e.pos.y = landH(s.e.pos.x, s.e.pos.z); Object.assign(s.e, { yaw: s.a + Math.PI, prey: null, leap: null, landed: null, munch: 0, rest: 0, down: 0, speed: 0, dash: false }); s.hit = Math.random() < .6;
    s.v = this.view(s.p, s.a + 1.35, 2.2, .5, .6); s.look = s.p.clone().lerp(s.e.pos, .6).add(V(0, .2, 0)); this.lead(s.e, s.q); this.say(snow ? 'A red fox in the snow. It can hear a mouse from many steps away.' : 'A red fox, placing every paw without a sound. It has heard a mouse.'); this.pounce(s, 0, 0);
  }
  pounce(s, dt, t) {
    const { e, q } = s; q.move.set(0, 0, 0); if (!q.gone && !this.phase) q.munch = 5; e.move.set(0, 0, 0); e.stalk = true;
    if (!this.phase) { const d = this.sim.toward(e, s.p); if (d < 1.8) { e.move.set(0, 0, 0); s.wait = (s.wait || 0) + dt; } else if (Math.sin(t * 1.6) < -.55) e.move.set(0, 0, 0); this.when(0, s.wait > 1.1 || t > 14, () => { this.sim.foxPounce(e, q, s.hit); this.want = .22; }); }
    if (this.phase === 1) { if (!s.hit && e.leap?.t > .6 && !s.off) { s.off = true; q.munch = 0; q.staged = false; q.safe = true; this.sim.startle(q, e); } this.when(1, !e.leap, () => { this.want = 1; e.munch = q.gone ? 8 : 0; this.lead(e, q); this.say(q.gone ? 'Straight down onto it, front paws first. The mouse never saw it coming.' : 'A miss. The mouse was gone before the paws came down.'); }); }
    s.look.lerp(A.copy(s.p).lerp(e.pos, this.phase === 2 ? .85 : .55).add(V(0, .2, 0)), .07); this.shot(around(s.look, s.v + t * .008, this.phase ? 2.0 : 2.5, .42), s.look.clone(), false, 3); return this.phase === 2 && this.after(5);
  }

  // ----- the raven -----
  croak_in(s) {
    const p = this.clearing(); s.a = rr(0, 6.28); const at = k => { const x = p.x + Math.sin(s.a) * k, z = p.z + Math.cos(s.a) * k; return V(x, landH(x, z), z); }; s.e = this.hawk('raven'); s.e.forage = null; s.e.pos.copy(at(-5)).add(V(0, 2.6, 0)); s.e.yaw = s.a; s.e.vel.set(Math.sin(s.a) * 5, -.5, Math.cos(s.a) * 5); s.food = this.sim.seeds.slice(8, 11); s.food.forEach((q, i) => { q.dead = 0; q.fresh = true; q.pos.copy(at(i * .62)); }); s.i = 0; s.look = at(0).add(V(0, .25, 0)); s.v = this.view(at(.4), s.a + 1.25, 1.7, .4, .8); this.lead(s.e); this.say(this.sim.env.season === 3 ? 'A raven. It finds something to eat even in deep winter.' : 'A raven, one of the cleverest birds there is. It eats almost anything.'); this.croak(s, 0, 0);
  }
  croak(s, dt, t) { const e = s.e, q = s.food[s.i]; e.move.set(0, 0, 0); if (q) { if (this.sim.ravenTake(e, q, 'seed', dt || .016) === 'ate') { e.munch = 1.5; s.i++; } } else if (t > 11.5) { if (!s.up) { s.up = true; this.sim.on.scream?.(e); this.sim.hawkUp(e); } e.move.set(Math.sin(s.a), .45, Math.cos(s.a)); } if (e.state === 'ground') s.look.lerp(A.copy(e.pos).setY(e.pos.y + .24), .05); else if (t > 11.5) s.look.lerp(e.pos, .04); this.shot(around(s.look, s.v + Math.min(t, 11) * .012, 1.6, .28), s.look.clone(), false, 3); return t > 14.5; }

  // ----- butterflies and their plants -----
  nectar_in(s) {
    const c = FLIES[Math.floor(Math.random() * 3)], mud = c === 'admiral' && Math.random() < .45, l = (mud ? this.sim.mud : this.sim.blooms).slice().sort(() => Math.random() - .5).slice(0, 14), size = T.size.butterfly[c]; s.d = .12 + size * 2.4; s.b = this.clearest(l, q => this.view(q.pos, inward(q.pos), s.d, .05, 3)); s.v = this.view(s.b.pos, inward(s.b.pos), s.d, .05, 3); s.b.dead = 0; s.e = this.take(this.any('butterfly', b => b.coat === c, () => this.sim.addButterfly(0, { coat: c }))); s.e.pos.copy(around(s.b.pos, s.v + 1.9, .7, .3)); Object.assign(s.e, { state: 'fly', plan: null, munch: 0, rest: 0, fresh: 0 }); s.look = s.b.pos.clone(); this.size = 6; this.lead(s.e);
    this.say(mud ? 'A red admiral at the water\'s edge. It sips minerals from the wet mud.' : { adonis: 'An Adonis blue on a thistle. Its wings are barely wider than a thumbnail is long.', swallowtail: 'An Old World swallowtail drinks from a thistle, tasting it with its feet first.', admiral: 'A red admiral has found a thistle. Every flower head holds a little nectar.' }[c]); this.nectar(s, 0, 0);
  }
  nectar(s, dt, t) { const e = s.e; e.move.set(0, 0, 0); if (!this.phase) { if (this.sim.flitTo(e, s.b.pos, dt || .016)) { this.sim.landOn(e, s.b); this.sim.sip(e, s.b); e.munch = 7; e.yaw = s.v + 1.2; this.when(0, true); } else if (t > 8) { this.sim.landOn(e, s.b); } } else if (this.after(8)) { e.munch = 0; e.state = 'fly'; e.move.set(Math.sin(s.v + 2.4), .7, Math.cos(s.v + 2.4)); } s.look.lerp(A.copy(s.b.pos).lerp(e.pos, this.phase ? .6 : .3), .05); this.shot(around(s.look, s.v + t * .012, s.d * (this.phase ? 1 : 1.5), .04), s.look.clone(), false, 3); return (this.phase && this.after(10)) || t > 20; }
  onPlant(s, size) { const c = FLIES[Math.floor(Math.random() * 3)], l = this.sim.leaves.filter(q => q.type === HOST[c] && Math.abs(Math.sin(Math.atan2(q.dir.x, q.dir.z) - inward(q.pos))) > .6 /* seen from the side */).sort(() => Math.random() - .5).slice(0, 14); s.c = c; s.d = size * (c === 'adonis' ? .7 : 1); s.b = this.clearest(l, q => this.view(q.pos, inward(q.pos), s.d, .04, 3)); s.b.dead = 0; s.v = this.view(s.b.pos, inward(s.b.pos), s.d, .04, 3); s.e = this.take(this.any('caterpillar', b => b.coat === c && !b.climb, () => this.sim.addCaterpillar(0, { coat: c }))); Object.assign(s.e, { plant: s.b.plant, munch: 0, bite: null, climb: null, lie: null, bend: 0, yaw: Math.atan2(s.b.dir.x, s.b.dir.z), tilt: -Math.asin(s.b.dir.y) }); s.e.vel.set(0, 0, 0); s.look = s.b.pos.clone(); this.size = 2.5; this.lead(s.e); }
  leafing_in(s) { this.onPlant(s, .16); s.e.grow = .8; s.e.pos.copy(s.b.pos).addScaledVector(s.b.dir, -.05); this.say({ adonis: 'An Adonis blue caterpillar. Horseshoe vetch is the only plant it will eat.', swallowtail: 'A swallowtail caterpillar on wild carrot, its bright bands a warning to birds.', admiral: 'A red admiral caterpillar on a wood nettle. The stinging leaves keep others away.' }[s.c]); this.leafing(s, 0, 0); }
  leafing(s, dt, t) { const e = s.e; if (!(e.munch > 0) && !this.phase && dt) { if (this.sim.crawlTo(e, s.b, dt)) { e.lie = s.b; e.side = Math.random() < .5 ? -1 : 1; e.munch = 8; this.when(0, true); } } s.look.lerp(e.pos, .05); this.shot(around(s.look, s.v + t * .015, s.d, .035), s.look.clone(), false, 3); return t > 11; }
  emerge_in(s) { this.onPlant(s, .2); s.e.grow = 1; s.e.pos.copy(s.b.pos); s.e.climb = { t: .62, dur: 13 }; this.say('A chrysalis on ' + PLANT_NAMES[HOST[s.c]] + '. Inside, a caterpillar has become something else.'); this.emerge(s, 0, 0); }
  emerge(s, dt, t) { let e = s.e; if (e.gone && e.next) { s.e = e = this.take(e.next); e.rest = 99; e.fresh = 3; this.phase = 1; this.since = this.t; this.lead(e); this.say({ adonis: 'An Adonis blue, with its first look at the sky.', swallowtail: 'An Old World swallowtail. Its wings need a moment to open.', admiral: 'A red admiral, ready for its first flight.' }[s.c]); } if (this.phase === 1 && this.after(6)) { e.state = 'fly'; e.move.set(Math.sin(s.v + 2), .8, Math.cos(s.v + 2)); } s.look.lerp(e.pos, .03); this.shot(around(s.look, s.v + t * .012, s.d * (this.phase ? 1.3 : 1), .04), s.look.clone(), false, 3); return (this.phase === 1 && this.after(8.5)) || t > 24; }

  // ----- ducks and bats -----
  ducks_in(s) {
    let hen = this.sim.of('duck').find(d => !d.player && d.grow >= 1 && d.coat === 'hen' && this.sim.list.some(k => k.mom === d && k.grow < .6 && !k.gone)); if (!hen) { for (const d of this.sim.of('duck')) if (!d.player && d.grow < 1) this.sim.remove(d); hen = this.sim.duckFamily(); } s.e = this.take(hen); s.k = this.sim.of('duck').filter(d => d.mom === hen && d.grow < .6); s.k.forEach(k => this.take(k)); const a0 = MID + rr(-.3, .1), at = a => { const r = shoreR(a) - 3.4; return V(Math.cos(a) * r, 0, Math.sin(a) * r); }; s.to = at(a0 + .9); s.e.pos.copy(at(a0)); s.e.state = 'swim'; s.e.munch = s.e.dive = s.e.fear = 0; s.e.yaw = Math.atan2(s.to.x - s.e.pos.x, s.to.z - s.e.pos.z); s.h = s.e.yaw;
    s.k.forEach((k, i) => { k.pos.copy(s.e.pos).add(V(-Math.sin(s.h) * (.4 + i * .26), 0, -Math.cos(s.h) * (.4 + i * .26))); k.state = 'swim'; k.munch = k.dive = k.fear = 0; k.yaw = s.h; k.vel.set(0, 0, 0); }); s.side = s.h + (Math.sin(s.h - inward(s.e.pos)) > 0 ? -1.2 : 1.2); s.look = s.e.pos.clone(); this.size = 6; this.lead(s.e, s.k[0]); this.say('A mallard leads her ducklings along the shallows. They know her voice from inside the egg.'); this.ducks(s, 0, 0);
  }
  ducks(s, dt, t) { const go2 = (d, x, z, k) => { const dx = x - d.pos.x, dz = z - d.pos.z, f = Math.hypot(dx, dz); d.move.set(dx, 0, dz).multiplyScalar(Math.min(k, f * 2.2) / Math.max(f, .01)); return f; }; const a = Math.atan2(s.e.pos.z, s.e.pos.x) + .25, r = shoreR(a) - 3.4; go2(s.e, Math.cos(a) * r, Math.sin(a) * r, .55); s.k.forEach((k, i) => { if (k.gone) return; const b = .4 + i * .26; k.dash = true; go2(k, s.e.pos.x - Math.sin(s.e.yaw) * b, s.e.pos.z - Math.cos(s.e.yaw) * b, 1); }); if (t > 4 && !s.q) { s.q = true; this.sim.on.quack?.(s.e); } const m = A.copy(s.e.pos).addScaledVector(B.set(-Math.sin(s.e.yaw), 0, -Math.cos(s.e.yaw)), .5).add(V(0, .1, 0)); s.look.lerp(m, .1); this.shot(around(s.look, inward(s.e.pos) + .5, 2.7, .6), s.look.clone(), false, 4); return t > 13; }
  bats_in(s) { const g = this.sim.gnats.filter(q => q.dead <= 0 && Math.abs(Math.atan2(q.pos.z, q.pos.x) - MID) < .5), q = g[Math.floor(Math.random() * g.length)] || this.sim.gnats[0]; s.p = q.c.clone(); s.e = this.take(this.any('bat', b => b.grow > .8, () => this.sim.addBat())); s.e.state = 'fly'; s.e.pos.copy(around(s.p, inward(s.p), 5, 2)); s.e.vel.set(0, 0, 0); s.e.staged = false; s.e.timer = 0; s.e.bug = null; for (const b of this.sim.of('bat')) if (b !== s.e && !b.player && b.state === 'hang') b.timer = 0; s.v = this.view(s.p, inward(s.p) + .3, 2.4, .5, 1.2); s.look = s.p.clone().add(V(0, .6, 0)); s.n = s.e.fed || 0; this.size = 6; this.lead(s.e); this.say('Night brings the bats out. They find gnats in the dark by listening to their own echoes.'); this.bats(s, 0, 0); }
  bats(s, dt, t) { const e = s.e; this.want = .45; this.when(0, t > 6 && (e.fed || 0) > s.n + 1, () => this.say('That is ' + ((e.fed || 0) - s.n) + ' already. A bat can catch hundreds in one night.')); s.look.lerp(e.pos, .14); this.shot(around(s.look, s.v + t * .01, 1.5, .12), s.look.clone(), false, 5); return t > 13; }

  // ----- fish -----
  school_in(s) {
    s.a = this.patch(.22, .55); s.h = this.sim.schools[0]; s.h.hold = true; s.n = inward(s.a); const c = V(s.a.x, Math.max(s.a.y + .1, -.2), s.a.z); s.h.c.copy(around(c, s.n + 1.5, .7, 0)); s.h.p = around(c, s.n - 1.5, 1.1, 0);
    s.l = this.sim.of('minnow').filter(m => m.sch === 0 && !m.player); while (s.l.length < 6) s.l.push(this.sim.addFish('minnow', { sch: 0, grow: rr(.7, 1) })); for (const m of s.l) { m.pos.copy(s.h.c).add(V(rr(-.15, .15), rr(-.04, .04), rr(-.15, .15))); m.vel.set(0, 0, 0); m.yaw = s.n - 1.5; m.safe = true; m.fear = 0; this.cast.push(m); }
    s.look = s.h.c.clone(); s.v = this.view(c, s.n + .5, .6, .03); this.lead(s.l[0]); this.say('Minnows keep close together. In a school, many eyes look out for danger.'); this.school(s, 0, 0);
  }
  school(s, dt, t) { s.look.lerp(s.h.c, .06); this.shot(around(s.look, s.v - t * .02, .62, .03), s.look.clone(), true, 3); if (t > 12) { s.h.hold = false; s.h.t = 0; return true; } return false; }
  lurk_in(s) {
    s.a = this.patch(.3, .7); s.q = this.take(this.any('minnow', m => m.grow > .6, () => this.sim.addFish('minnow'))); s.e = this.take(this.any('bass', b => b.grow > .6, () => this.sim.addFish('bass'))); s.q.safe = s.e; s.q.pos.set(s.a.x, Math.max(s.a.y + .1, -.3), s.a.z); s.q.vel.set(0, 0, 0); s.n = inward(s.a);
    s.e.pos.copy(around(s.q.pos, s.n, 1.15, -.04)); s.e.vel.set(0, 0, 0); s.e.yaw = s.n + Math.PI; s.e.prey = s.e.lunge = null; s.e.munch = s.e.fear = 0; s.side = 1.1; s.last = s.q.pos.clone(); this.lead(s.e, s.q); this.say('A small bass hangs in the open water. It has seen a minnow that strayed from its school.'); this.lurk(s, 0, 0);
  }
  lurk(s, dt, t) {
    const { e, q } = s; if (!this.phase) { q.move.set(Math.sin(t * .5 + s.n) * .12, Math.sin(t) * .04, Math.cos(t * .5 + s.n) * .12); s.last.copy(q.pos); e.dash = false; const d = go(e, q.pos, t > 5.5 ? 0 : .3); if (d < .5) e.move.set(0, 0, 0); e.yaw = Math.atan2(q.pos.x - e.pos.x, q.pos.z - e.pos.z); this.when(0, t > 7.5, () => { s.to = q.pos.clone(); s.hit = Math.random() < .55; this.want = .22; }); }
    if (this.phase === 1) { e.dash = true; const d = go(e, s.to, 1); if (!s.hit && !q.gone && d < .28) { q.dash = true; q.move.set(Math.sin(s.n + 2.2), .1, Math.cos(s.n + 2.2)); } this.when(1, d < .07 || this.after(2), () => { e.dash = false; e.move.set(0, 0, 0); this.want = 1; if (s.hit && !q.gone) { this.sim.eat(e, q); this.lead(e); this.say('One rush, and it is over. Bass swallow their prey whole.'); } else { this.lead(e, q); this.say('Too slow. The minnow darts back to its school.'); } }); }
    if (this.phase === 2) { e.dash = false; e.move.set(Math.sin(s.n), 0, Math.cos(s.n)).multiplyScalar(.25); if (!q.gone) { q.dash = !this.after(.6); q.move.multiplyScalar(this.after(.6) ? .96 : 1); } }
    const m = A.copy(e.pos).lerp(s.last, .4).clone(), far = e.pos.distanceTo(s.last); this.shot(around(m, s.n + s.side, .42 + Math.min(far, 1.2) * .38, .07), m, true, 2.6); return this.phase === 2 && this.after(4.5);
  }

  // ----- the gathering places away from the pond -----
  // the clearest side to film from: nothing in the way, no tree in front
  side(p, d, up, want, spread = 3.14) { let b = want ?? 0, bs = 1e9; for (let i = 0; i < 28; i++) { const a = (want ?? rr(0, 6.28)) + (i % 2 ? 1 : -1) * i / 28 * spread, c = around(p, a, d, up); let n = this.blocked(c, p) + i * .03 + (this.W.climb(c.x, c.z) > c.y - .12 ? 5 : 0); for (const t of this.W.trees) { const dx = p.x - c.x, dz = p.z - c.z, k = clamp(((t.x - c.x) * dx + (t.z - c.z) * dz) / (d * d), 0, 1), q = Math.hypot(c.x + dx * k - t.x, c.z + dz * k - t.z); if (q < t.r + .5) n += 6; } for (let k = .12; k < .9; k += .13) if (this.W.climb(c.x + (p.x - c.x) * k, c.z + (p.z - c.z) * k) > c.y + (p.y - c.y) * k + .01) n += 1.5; if (n < bs) { bs = n; b = a; } } this.sideScore = bs; return b; }
  // the same for a camera that moves while it looks: clear from the first heading to the last
  sweep(p, turn, d0, d1, up) { let b = 0, m = 1e9; for (let i = 0; i < 40; i++) { const a = i * .157; let n = Math.random() * .3; for (const k of [0, .25, .5, .75, 1]) { const c = around(p, a + turn * k, d0 + (d1 - d0) * k, up), dx = p.x - c.x, dz = p.z - c.z, l = dx * dx + dz * dz; n += Math.min(3, this.blocked(c, p)) * .3; for (const t of this.W.trees) { const u = ((t.x - c.x) * dx + (t.z - c.z) * dz) / l; if (u < -.1 || u > .8) continue; const w = clamp(u, 0, 1), q = Math.hypot(c.x + dx * w - t.x, c.z + dz * w - t.z); if (q < t.r + .9 + w * 1.5) n += 6; } } if (n < m) { m = n; b = a; } } return b; }
  newShot() { this.cut = true; this.ui.cut(); }
  ground1(p, up = 0) { return V(p.x, this.W.climb(p.x, p.z) + up, p.z); }
  // a pile of boulders: from far, then a lizard on the warm stone
  rocks_in(s) {
    const P = this.sim.placeOf('pile'), pick = P.rocks.flatMap(h => [0, 1, 2].map(i => { const a = rr(0, 6.28), x = h.x + Math.cos(a) * h.r * .3 * (i > 0), z = h.z + Math.sin(a) * h.r * .3 * (i > 0), p = V(x, this.W.climb(x, z) + .02, z), w = this.side(p, .42, .2), S = this.W.sun, sx = S.position.x - S.target.position.x, sz = S.position.z - S.target.position.z, sl = Math.hypot(sx, sz) || 1, shade = [0, 2, 4, 6].filter(k => this.W.trees.some(t => Math.hypot(t.x - x - sx / sl * k, t.z - z - sz / sl * k) < 2.8)).length; return { h, p, w, v: this.sideScore + shade * .6 + this.W.slope(x, z).s * 2 - p.y * .12 + Math.random() * .4 }; })).sort((a, b) => a.v - b.v)[0], h = pick.h; s.spot = pick; s.p = V(P.x, this.W.climb(P.x, P.z) * .55, P.z); s.v = this.sweep(s.p, .035 * 7, 15, 12.5, 1.4); s.e = this.take(this.any('lizard', l => l.coat === 'rock' && l.grow > .8, () => this.sim.addLizard(0))); const a = pick.w + 1.5, x = pick.p.x, z = pick.p.z; s.e.pos.set(x, this.W.climb(x, z), z); s.e.vel.set(0, 0, 0); s.e.move.set(0, 0, 0); s.e.yaw = a; s.e.home = h;
    this.size = 14; this.lead(s.e); this.say('Boulders left by the ice, long ago. Mice live in the cracks, hawks and owls watch from the trees.'); this.rocks(s, 0, 0);
  }
  rocks(s, dt, t) {
    s.e.move.set(0, 0, 0); if (!this.phase) { const c = around(s.p, s.v + t * .035, 15 - t * .35, 1.4); c.y = Math.max(c.y, this.W.climb(c.x, c.z) + 1); this.shot(c, s.p.clone().setY(s.p.y + .4), false, 2.5); this.when(0, t > 7, () => { this.size = 2.5; s.w = s.spot.w; this.newShot(); this.say('And on top, in the first warm sun, a rock lizard.'); }); }
    if (this.phase) this.shot(around(s.e.pos, s.w + (t - 7) * .012, .42, .2), s.e.pos.clone().add(V(0, .02, 0)), false, 3); return this.phase === 1 && this.after(7.5);
  }
  // the fallen giant: a mouse runs for the hollow end
  giant_in(s) {
    const P = this.sim.placeOf('log'); s.d = P.shelter.find(q => q.den && !q.fox) || P.shelter[0]; s.o = Math.atan2(s.d.x - P.x, s.d.z - P.z); s.p = V(s.d.x, landH(s.d.x, s.d.z) + .42, s.d.z); s.e = this.take(this.any('mouse', m => m.grow > .7, () => this.sim.addMouse())); let a = s.o + .5; for (let i = 0; i < 12; i++) { const b = s.o + (i % 2 ? 1 : -1) * (.75 + i * .06), q = around(V(s.d.x, 0, s.d.z), b, 1.7, 0); if (this.W.solids.every(o => Math.hypot(o.x - q.x, o.z - q.z) > o.r + .25) && (i > 7 || longGrass(q.x, q.z) < .3)) { a = b; break; } } const q = around(V(s.d.x, 0, s.d.z), a, 1.7, 0); s.e.pos.set(q.x, landH(q.x, q.z), q.z); s.e.vel.set(0, 0, 0); s.e.munch = 2.5; s.e.fear = 0; s.e.yaw = a; s.e.home = s.d;
    s.v = this.side(s.p, 2.5, .8, s.o - Math.sign(a - s.o) * .35, .8); s.look = s.p.clone().lerp(s.e.pos, .5); this.size = 6; this.lead(s.e); this.say('An old tree came down here in a storm. Its hollow trunk is one of the safest homes in the meadow.'); this.giant(s, 0, 0);
  }
  giant(s, dt, t) { const e = s.e; e.move.set(0, 0, 0); this.when(0, t > 4.2, () => this.say('A rustle in the grass is enough. The mouse is gone.')); if (this.phase) { e.munch = 0; e.dash = true; if (this.sim.toward(e, s.d) < .1) e.move.set(0, 0, 0); } s.look.lerp(A.copy(e.pos).lerp(s.p, .62), .05); this.shot(around(s.p, s.v + t * .01, 2.5 - t * .04, .8), s.look.clone(), false, 3); return t > 12; }
  // the berry thicket: in spring a songbird in the blossom, later a fox with a sweet tooth
  thicket_in(s) {
    const P = this.sim.placeOf('berry'), spring = this.sim.env.season === 0; s.spring = spring; this.size = 6; if (spring) { const l = P.perch.map(p => V(p.x, p.y, p.z)); const best = l.map(p => { const w = this.side(p, 1.5, .42, Math.atan2(p.x - P.x, p.z - P.z), 1.8); return { p, w, v: this.sideScore - p.y * 1.2 }; }).sort((a, b) => a.v - b.v)[0]; s.b = best.p; s.e = this.take(this.any('bird', null, () => this.sim.addBird(0))); s.e.pos.copy(s.b); s.e.state = 'perch'; s.e.jump = null; s.e.plan = null; s.e.vel.set(0, 0, 0); s.v = best.w; s.e.yaw = s.v + .7; s.k = 1.5; this.say('The berry thicket in blossom. Every flower that is visited now becomes a berry later.'); }
    else {
      s.e = this.take(this.any('fox', q => q.grow > .7 && !q.leap, () => this.sim.addFox())); const b = P.bushes.slice().sort((a, c) => Math.hypot(c.x - P.x, c.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z))[Math.floor(Math.random() * 4)], o = Math.atan2(b.x - P.x, b.z - P.z); s.o = o; s.food = this.sim.seeds.filter(q => q.berry).slice(0, 3); s.food.forEach((q, i) => { const c = around(V(b.x, 0, b.z), o + (i - 1) * .5, b.r + .55 + i * .12, 0); q.dead = 0; q.fresh = true; q.pos.set(c.x, landH(c.x, c.z), c.z); }); s.i = 0;
      const c = around(V(b.x, 0, b.z), o + .9, 4.6, 0); s.e.pos.set(c.x, landH(c.x, c.z), c.z); s.e.vel.set(0, 0, 0); s.e.munch = 0; s.e.prey = s.e.eggs = s.e.snack = null; s.e.yaw = Math.atan2(s.food[0].pos.x - c.x, s.food[0].pos.z - c.z); s.m = this.ground1(s.food[1].pos, .35); s.v = this.side(s.m, 2.9, .55, o - .9, 1.5); this.say('Ripe berries. A fox eats far more than meat, and in late summer it comes back here every day.');
    } s.look = s.spring ? s.b.clone() : s.m.clone(); this.lead(s.e); this.thicket(s, 0, 0);
  }
  thicket(s, dt, t) {
    const e = s.e; e.move.set(0, 0, 0); if (s.spring) { if ((s.k -= dt) < 0) { s.k = 3.4; e.song = 2.2; this.sim.on.sing?.(e); } this.shot(around(s.b, s.v + t * .02, 1.5, .42), s.b.clone().add(V(0, .04, 0)), false, 3); return t > 11; }
    const q = s.food[s.i]; e.stalk = e.dash = false; if (q && !(e.munch > 0)) { if (this.sim.toward(e, q.pos) < .36) { this.sim.takeSeed(e, q); e.munch = 2.2; s.i++; e.move.set(0, 0, 0); } else e.move.multiplyScalar(.75); } s.look.lerp(A.copy(e.pos).add(V(0, .3, 0)).lerp(s.m, .4), .04); this.shot(around(s.m, s.v + t * .015, 2.9, .55), s.look.clone(), false, 3); return (s.i > 2 && !(e.munch > 0)) || t > 16;
  }
  // the wildflower patch
  bloom_in(s) {
    const P = this.sim.placeOf('flowers'), c = FLIES[Math.floor(Math.random() * 3)], l = this.sim.blooms.filter(q => Math.hypot(q.pos.x - P.x, q.pos.z - P.z) < P.r).sort(() => Math.random() - .5); s.b = l[0]; s.b.dead = 0; s.p = this.ground1(P, .3); s.w = this.side(s.p, 8, .9); s.d = .16 + T.size.butterfly[c] * 2.4; s.e = this.take(this.any('butterfly', b => b.coat === c, () => this.sim.addButterfly(0, { coat: c }))); Object.assign(s.e, { state: 'fly', plan: null, munch: 0, rest: 0, fresh: 0 }); s.look = s.b.pos.clone(); this.size = 6; this.lead(s.e); this.say('Poppies, daisies and cornflowers. From above it is only colour. To an insect, it is a whole town.'); this.bloom(s, 0, 0);
  }
  bloom(s, dt, t) {
    const e = s.e; if (!this.phase) { e.move.set(0, 0, 0); e.pos.copy(around(s.b.pos, s.w + 1.9, 1.1, .4)); this.shot(around(s.p, s.w + t * .03, 8 - t * .45, .9 - t * .03), s.p.clone(), false, 2.5); this.when(0, t > 6, () => { s.v = this.side(s.b.pos, s.d, .05); e.pos.copy(around(s.b.pos, s.v + 1.9, .7, .25)); this.newShot(); this.say('This ' + nameOf(e) + ' has come for the nectar.'); }); return false; }
    e.move.set(0, 0, 0); if (this.phase === 1) { if (this.sim.flitTo(e, s.b.pos, dt || .016) || this.after(6)) { this.sim.landOn(e, s.b); this.sim.sip(e, s.b); e.munch = 6; e.yaw = s.v + 1.2; this.when(1, true); } } s.look.lerp(A.copy(s.b.pos).lerp(e.pos, .5), .06); this.shot(around(s.look, s.v + (t - 6) * .012, s.d * (this.phase > 1 ? 1 : 1.6), .05), s.look.clone(), false, 3); return this.phase === 2 && this.after(7);
  }
  // the muddy seep: a frog in the mud, a songbird on the dead tree
  damp_in(s) {
    const P = this.sim.placeOf('seep'), top = P.snag[1]; s.q = top; s.p = V((P.x + top.x) / 2, landH(P.x, P.z) + .5, (P.z + top.z) / 2); s.v = this.side(s.p, 5, 1.5, Math.atan2(P.x - top.x, P.z - top.z), 1.5); const mid = around(V(P.x, 0, P.z), s.v, .9, 0), seat = P.sit.slice().sort((a, b) => Math.hypot(a.x - mid.x, a.z - mid.z) - Math.hypot(b.x - mid.x, b.z - mid.z))[0]; s.f = this.take(this.sim.of('frog').find(f => !f.player && Math.hypot(f.pos.x - P.x, f.pos.z - P.z) < 5) || this.sim.add('frog', V(seat.x, seat.y, seat.z), { size: .9 })); s.f.pos.set(seat.x, landH(seat.x, seat.z), seat.z); s.f.state = 'sit'; s.f.vel.set(0, 0, 0); s.f.lk = null; s.f.wind = 0; s.e = this.take(this.any('bird', null, () => this.sim.addBird(2))); s.e.jump = s.e.plan = null; s.e.munch = 0; s.e.pos.set(top.x + 5, top.y + 2, top.z + 3); s.e.state = 'fly'; s.look = s.f.pos.clone().lerp(s.p, .35); s.k = 1; this.size = 6; this.lead(s.f, s.e); this.say('Water seeps up through the soil here, even in a dry summer. Mud, gnats, and a dead tree to sit on.'); this.damp(s, 0, 0);
  }
  damp(s, dt, t) {
    const e = s.e, f = s.f; f.move.set(0, 0, 0); e.move.set(0, 0, 0); if (t > 2.5 && !this.phase) { if (this.sim.flyTo(e, s.q, true)) this.when(0, true, () => this.say('A songbird takes the best seat. From here it sees every insect over the mud.')); else if (t > 9) { e.pos.set(s.q.x, s.q.y, s.q.z); e.state = 'perch'; this.when(0, true); } } if (this.phase && (s.k -= dt) < 0) { s.k = 3.6; e.song = 2.2; this.sim.on.sing?.(e); } if (t > 6 && !s.c) { s.c = 1; f.croak = 1.5; this.sim.on.croak?.(f); }
    s.look.lerp(this.phase ? A.copy(s.p).lerp(V(s.q.x, s.q.y, s.q.z), .55) : A.copy(f.pos).lerp(s.p, .35), .03); this.shot(around(s.p, s.v + t * .012, 5 - (this.phase ? 0 : t * .12), 1.5), s.look.clone(), false, 2.5); return this.phase === 1 && this.after(7);
  }
  // a snake stalking a mouse: head up, stop and go, the neck drawn into an S
  creep_in(s) { this.hunt2(s, 'lizard'); s.q.staged = false; s.q.safe = null; const spot = s.q.pos.clone(), yaw = s.q.yaw; s.q = this.take(this.any('mouse', m => m.grow > .5, () => this.sim.addMouse())); s.q.safe = s.e; s.q.pos.copy(spot); s.q.vel.set(0, 0, 0); s.q.move.set(0, 0, 0); s.q.yaw = yaw; s.q.munch = 30; s.last = spot.clone(); this.lead(s.e, s.q); this.say('The snake has found a mouse. It lifts its head, and from here on every move is slow.'); this.creep(s, 0, 0); } creep(s, dt, t) { return this.hunted(s, dt, t, 'mouse'); }
}
