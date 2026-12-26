// The living pond. Works with or without a player.
import { PackLife } from './pack.js';
import * as THREE from 'three';
import { T, WORTH, NEED } from './tuning.js';
import { shoreDist, landH, shoreR, COVES, EDGE, clamp, lerp, rr, canvas } from './world.js';
import { makeSnake, makeLizard, makeClutch, LandLife, COATS, COAT_NAMES, snakeLen } from './land.js';
import { makeMouse, MouseLife } from './mouse.js';
import { makeBird, BirdLife, BIRDS } from './bird.js';
import { FamilyLife } from './family.js';
import { RouteLife } from './route.js';
import { SpiderLife } from './spider.js';
import { warmNests } from './nest.js';
import { makeRaptor, HawkLife, HAWK_STAND } from './hawk.js';
import { makeRabbit, makeFox, MammalLife, RABBIT_STAND, FOX_STAND } from './mammals.js';
import { RavenLife } from './raven.js';
import { makeSquirrel, SquirrelLife } from './squirrel.js';
import { makeButterfly, makeCaterpillar, ButterflyLife, FLIES } from './butterfly.js';
import { makeDuck, makeBat, DuckLife, DUCK_STAND } from './duck.js';
import { makeFish, FishLife } from './fish.js';
import { PaceLife } from './pace.js';
import { MoveLife } from './moves.js';
import { FlockLife } from './flock.js';
import { SleepLife } from './sleep.js';
import { PlaceLife } from './places.js';
import { ClimbLife } from './climb.js';
import { FireflyLife } from './fireflies.js';
import { MothLife } from './moths.js';
import { CrookLife } from './crooks.js';
import { makeFrog, makeTadpole, makeLarva, makeDragonfly, makeEggs } from './animals.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
const Z = T.size, GR = T.gravity;
// model units to metres: each body was modelled at its own size
const MODEL = { frog: 1.2, tadpole: 1.5, larva: 1.26, dragonfly: 1.62, lizard: 2.05, mouse: 1.97, bird: 1.22, hawk: 1.27, owl: 1.05, rabbit: .99, fox: 1.9, raven: 1.36, butterfly: 2.1, caterpillar: 1, duck: 1.12, bat: 2.06, bass: 1, minnow: 1 };
export const isRaptor = e => e?.kind === 'hawk' || e?.kind === 'owl' || e?.kind === 'raven';
const HUNTS = new Set(['snake', 'fox', 'raven', 'hawk', 'owl', 'bass']);
const WALK = new Set(['squirrel', 'fox', 'rabbit', 'mouse', 'snake', 'lizard', 'frog', 'bird', 'duck', 'raven', 'hawk', 'owl']);
export function bodyLength(e) { return e.kind === 'spider' ? Z.spider * lerp(.45, 1, e.grow) : e.kind === 'bass' || e.kind === 'minnow' ? lerp(Z[e.kind + 'Young'], Z[e.kind], e.grow) : e.kind === 'duck' ? (e.grow < .6 ? lerp(Z.duckling, .32, e.grow / .6) : lerp(.42, Z.duck, (e.grow - .6) / .4)) : e.kind === 'bat' ? Z.bat * lerp(.6, 1, e.grow) : e.kind === 'butterfly' ? Z.butterfly[e.coat] : e.kind === 'caterpillar' ? Z.caterpillar[e.coat] * lerp(.25, 1, e.grow) : e.kind === 'frog' ? Z.frog * e.size : e.kind === 'tadpole' ? lerp(Z.hatchling, Z.tadpole, e.grow) : e.kind === 'larva' ? lerp(Z.larvaYoung, Z.larva, e.grow) : e.kind === 'dragonfly' ? Z.dragonfly : e.kind === 'snake' ? snakeLen(e) : e.kind === 'lizard' ? lerp(Z.lizardYoung, Z.lizard, e.grow) : e.kind === 'mouse' ? lerp(Z.mouseYoung, Z.mouse, e.grow) : e.kind === 'bird' ? Z[e.coat] * lerp(.62, 1, e.grow) : e.kind === 'rabbit' || e.kind === 'fox' || e.kind === 'squirrel' ? lerp(Z[e.kind + 'Young'], Z[e.kind], e.grow) : isRaptor(e) ? Z[e.kind] * lerp(.75, 1, e.grow) : .1; }
export const NAMES = { spider: 'garden spider', eggs: 'frog eggs', tadpole: 'tadpole', frog: 'frog', larva: 'dragonfly larva', dragonfly: 'dragonfly', snake: 'snake', lizard: 'lizard', clutch: 'eggs', mouse: 'mouse', bird: 'songbird', hawk: 'red-tailed hawk', owl: 'great horned owl', rabbit: 'cottontail rabbit', fox: 'red fox', raven: 'common raven', butterfly: 'butterfly', caterpillar: 'caterpillar', duck: 'mallard', bat: 'little brown bat', bass: 'small bass', minnow: 'minnow', squirrel: 'fox squirrel' };
export const nameOf = e => e.kind === 'duck' ? (e.grow < .6 ? 'duckling' : 'mallard') : e.kind === 'caterpillar' ? COAT_NAMES[e.coat] + (e.climb ? ' chrysalis' : ' caterpillar') : COAT_NAMES[e.coat] || NAMES[e.kind];

export class Sim {
  constructor(scene, W) {
    Object.assign(this, { scene, W, places: W.places, list: [], t: 0, husks: [], layAt: { duck: 0, bird: rr(20, 70), lizard: rr(40, 90), snake: rr(30, 80), raven: rr(50, 110) }, rings: [], on: {}, eaten: 0, check: 0, env: { season: 0, through: .1, dark: false, raining: false } });
    const rg = new THREE.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xdfe8dc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.position.y = .002; m.visible = false; m.renderOrder = 3; scene.add(m); this.rings.push({ m, t: 9 }); }
    const dot = canvas(32, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill(); });
    const dn = 90; this.drops = { p: new Float32Array(dn * 3).fill(-999), v: [], i: 0, n: dn }; for (let i = 0; i < dn; i++) this.drops.v.push(new THREE.Vector3());
    this.drops.o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.drops.p, 3)), new THREE.PointsMaterial({ color: 0xe8f2ee, size: .006, transparent: true, opacity: .85, map: dot, depthWrite: false })); this.drops.o.frustumCulled = false; scene.add(this.drops.o);
    // gnat swarms
    this.gnats = []; const centres = [];
    for (let i = 0; i < 10; i++) { const a = i < 9 ? COVES[i % 4] + rr(-.2, .2) : rr(0, 6.28), r = shoreR(a) + rr(-2.2, .8); centres.push(new THREE.Vector3(Math.cos(a) * r, Math.max(0, landH(Math.cos(a) * r, Math.sin(a) * r)) + rr(.16, .5), Math.sin(a) * r)); }
    for (const k of ['seep', 'seep', 'flowers']) { const q = this.placeOf(k); if (q) { const p = this.spotIn(q, .6); centres.push(p.setY(p.y + rr(.3, .9))); } }
    for (let i = 0; i < centres.length * 18; i++) this.gnats.push({ c: centres[i % centres.length], k: [rr(.6, 2.2), rr(.6, 2.2), rr(.6, 2.2), rr(0, 9), rr(0, 9), rr(0, 9)], pos: new THREE.Vector3(), dead: 0 });
    this.gp = new Float32Array(this.gnats.length * 3);
    this.gnatMesh = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.gp, 3)), new THREE.PointsMaterial({ color: 0x1c1810, size: .005, map: dot, alphaTest: .4 })); this.farDots(this.gnatMesh.material); this.gnatMesh.frustumCulled = false; scene.add(this.gnatMesh);
    for (let i = 0; i < T.start.eggs; i++) this.add('eggs', this.shallow(), { age: rr(.1, .6) });
    for (let i = 0; i < T.start.tadpole; i++) this.add('tadpole', this.inPond(), { grow: rr(0, .7) });
    for (let i = 0; i < T.start.larva; i++) this.add('larva', this.inPond(), { grow: rr(.2, .9), meals: i % 2 });
    for (let i = 0; i < T.start.frog; i++) { const seep = i > 8 && this.placeOf('seep'), l = seep ? seep.sit : W.perches, p = l[Math.floor(Math.random() * l.length)]; this.add('frog', new THREE.Vector3(p.x, seep ? p.y + .3 : 1, p.z), { size: rr(.8, 1) }); }
    for (let i = 0; i < T.start.dragonfly; i++) this.add('dragonfly', this.inPond().setY(rr(.4, 1.8)));
    this.initPace(); this.initLand(); this.initMice(); this.initMammals(); this.initButterflies(); this.initDucks(); this.initFish(); warmNests(); this.initBirds(); this.initHawks(); this.initFireflies(); this.initMoths(); this.initSpiders(); this.initSquirrels();
  }
  of(k) { return this.list.filter(e => e.kind === k && !e.gone); }
  count(k) { let n = 0; for (const e of this.list) if (e.kind === k && !e.gone) n++; return n; }
  coveA(w) { return Math.random() < .9 ? COVES[Math.floor(Math.random() * 4)] + rr(-w, w) * .5 : rr(0, 6.283); }
  inPond() { const a = this.coveA(.36), r = shoreR(a) - rr(.8, 3.6), x = Math.cos(a) * r, z = Math.sin(a) * r; return new THREE.Vector3(x, landH(x, z) * rr(.4, .8), z); }
  shallow() { const a = COVES[Math.floor(Math.random() * 4)] + rr(-.12, .12), r = shoreR(a) - rr(.9, 1.6); return new THREE.Vector3(Math.cos(a) * r, -.05, Math.sin(a) * r); }
  ring(x, z, s = 1) { const r = this.rings.reduce((a, b) => a.t > b.t ? a : b); r.t = 0; r.s = s; r.m.position.x = x; r.m.position.z = z; r.m.visible = true; }
  splash(p, s = 1) { this.ring(p.x, p.z, s); this.ring(p.x, p.z, s * .55); const d = this.drops; for (let i = 0; i < 16 * s; i++) { const k = d.i++ % d.n; d.p[k * 3] = p.x; d.p[k * 3 + 1] = .004; d.p[k * 3 + 2] = p.z; d.v[k].set(rr(-.4, .4), rr(.5, 1.5), rr(-.4, .4)).multiplyScalar(.4 + .6 * s); } this.on.splash?.(p, s); }
  add(kind, pos, o = {}) {
    const e = { kind, pos: pos.clone(), vel: new THREE.Vector3(), move: new THREE.Vector3(), yaw: rr(0, 6.28), pitch: 0, energy: 1, t: rr(0, 9), timer: rr(0, 4), grow: 0, meals: 0, age: 0, cool: 0, player: false, gone: false, hop: 0, ...o };
    e.b = { eggs: makeEggs, tadpole: makeTadpole, frog: makeFrog, larva: makeLarva, dragonfly: makeDragonfly, snake: () => makeSnake(e.coat ||= COATS.snake[0]), lizard: () => makeLizard(e.coat ||= COATS.lizard[0]), clutch: () => makeClutch(e.of, e.coat), mouse: makeMouse, bird: () => makeBird(e.coat ||= BIRDS[0]), hawk: () => makeRaptor('hawk'), owl: () => makeRaptor('owl'), rabbit: makeRabbit, fox: makeFox, squirrel: () => makeSquirrel(e.coat ||= 'rusty'), raven: () => makeRaptor('raven'), butterfly: () => makeButterfly(e.coat ||= FLIES[0]), caterpillar: () => makeCaterpillar(e.coat ||= FLIES[0]), duck: () => makeDuck(e.coat ||= 'hen'), bat: makeBat, bass: () => makeFish('bass'), minnow: () => makeFish('minnow'), spider: () => ({ root: new THREE.Group() }) }[kind](); // the spider you play is drawn by spider.js
    if (kind === 'snake') { e.ph = rr(0, 6); this.layTrail(e); }
    if (kind === 'lizard') e.home ||= this.homeFor(e.coat);
    if (kind === 'frog') { e.size ||= 1; e.fold = 1; e.croak = 0; e.state = 'air'; e.air = 0; this.scene.add(e.b.tongue); }
    if (kind === 'dragonfly') { e.state = 'fly'; e.target = e.pos.clone(); }
    if (kind === 'eggs') e.dur = T.eggs.hatchTime;
    e.parts = []; for (const r of [e.b.root, e.b.tongue]) r?.traverse(o => { if (o.layers.mask === 1) e.parts.push(o); }); e.mirrored = true; // what the pond mirror may show
    this.scene.add(e.b.root); if (!['snake', 'spider', 'eggs', 'clutch'].includes(kind)) this.pack(e); this.list.push(e); this.pose(e, 0); return e;
  }
  // the pond only mirrors animals it could really show: above the water, big enough to see, and near it or up in the air
  mirror(e, far) { const on = e.pos.y > -bodyLength(e) && far < bodyLength(e) * (this.eyeK || 500) * .5 && (e.pos.y > 1.5 || shoreDist(e.pos.x, e.pos.z) < 6); if (on !== e.mirrored) { e.mirrored = on; this.dress(e); } }
  dress(e) { const m = e.mirrored ? 1 : 2; for (const o of e.parts) o.layers.mask = m; }
  layTrail(e) { e.trail = [{ x: e.pos.x, z: e.pos.z }]; const h = e.yaw + Math.PI, l = bodyLength(e); for (let i = 1; i < 75; i++) { const q = e.trail[i - 1], a = h + .55 * Math.cos(e.ph - i * .21); e.trail.push({ x: q.x + Math.sin(a) * l / 70, z: q.z + Math.cos(a) * l / 70 }); } }
  remove(e) { e.gone = true; this.scene.remove(e.b.root); this.unpack(e); if (e.b.tongue) this.scene.remove(e.b.tongue); e.b.dispose?.(); e.b.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
  eat(hunter, prey) {
    if (prey.gone || (prey.safe && prey.safe !== hunter)) { prey.caught = false; return; } hunter.energy = Math.min(1, hunter.energy + WORTH[prey.kind].energy); hunter.meals++; hunter.ate = this.t; this.eaten++; if (hunter.kind === 'frog' || hunter.kind === 'larva') this.witness(hunter); if (hunter.kind === 'snake' || hunter.kind === 'fox' || hunter.kind === 'bird' || hunter.kind === 'lizard' || hunter.kind === 'duck' || hunter.kind === 'bass' || isRaptor(hunter)) this.gain(hunter, prey.kind);
    if (hunter.kind === 'frog') hunter.size = Math.min(1, hunter.size + .2); if (hunter.kind === 'larva') hunter.grow = hunter.grow + 1 / NEED.larva > .995 ? 1 : hunter.grow + 1 / NEED.larva;
    this.remove(prey); this.on.eat?.(hunter, prey);
  }
  // swap an animal for its next life stage, keeping the player inside
  become(e, kind, o) { const n = e.next = this.add(kind, e.pos, { yaw: e.yaw, vel: e.vel.clone(), ...o }); if (e.player) { e.player = false; n.player = true; this.on.stage?.(n, e.kind); } this.remove(e); return n; }

  // late autumn: fewer flowers, leaves, gnats and crickets every day, until a quarter is left when winter comes
  fades(i) { const e = this.env; return e.season === 2 && e.through > .45 && (i * .618034) % 1 < Math.min(1, (e.through - .45) / .5) * .75; }
  step(dt) {
    this.t += dt; this.W.update(dt);
    for (let gi = 0; gi < this.gnats.length; gi++) { const g = this.gnats[gi], i = gi * 3; if (this.env.season === 3 || this.fades(gi)) g.dead = Math.max(g.dead, 1); if (g.dead > 0) { g.dead -= dt; this.gp[i + 1] = -999; continue; } const k = g.k, t = this.t; g.pos.set(g.c.x + Math.sin(t * k[0] + k[3]) * .24 + Math.sin(t * .13 + g.c.x) * .5, g.c.y + Math.sin(t * k[1] * 1.3 + k[4]) * .13, g.c.z + Math.sin(t * k[2] + k[5]) * .24 + Math.cos(t * .11 + g.c.z) * .5); if (g.off) this.swerve(g, dt); g.pos.toArray(this.gp, i); }
    this.gnatMesh.geometry.attributes.position.needsUpdate = true;
    this.stepCrickets(dt); this.stepSeeds(dt); this.stepClovers(dt); this.stepSquirrels(dt); this.stepPlants(dt); this.stepPlaces(); this.stepFlock(dt); this.stepFish(dt); this.stepFireflies(dt); this.stepMoths(dt); this.stepPace(dt);
    for (const e of [...this.list]) if (!e.gone) { e.t += dt; e.cool -= dt * (!e.player && HUNTS.has(e.kind) ? T.hunt.often : 1); e.age += e.kind === 'eggs' || e.kind === 'clutch' ? dt / e.dur : dt; if (!e.player && !e.staged && !e.webbed) { if (e.nurse > 0) this.nursling(e, dt); else if (this.dozes(e)) this.doze(e, dt); else if (!this.rearing(e, dt)) this['ai_' + e.kind]?.(e, dt); if (e.kind === 'fox' || e.kind === 'rabbit' || e.kind === 'mouse' || (e.kind === 'squirrel' && !e.on && !(e.dig > 0))) this.unstick(e, dt); } else e.asleep = false; if (e.gone) continue; if (e.hopY > 0) e.pos.y -= e.hopY; this['up_' + e.kind]?.(e, dt); if (e.hopY > 0) this.stepJump(e, dt); this.inTube(e); if (!e.gone) { const far = this.eye && !e.player ? e.pos.distanceTo(this.eye) : 0; e.b.root.visible = far < bodyLength(e) * (this.eyeK || 500) && !(e.kind === 'bat' && e.state === 'hang' && far > 22) && !(e.nested && !e.player); if (e.b.root.visible) { this.pose(e, dt); if (this.sorted) this.mirror(e, far); } } }
    this.stepSpiders(dt);
    for (const h of this.husks) h.o.visible = !this.eye || h.o.position.distanceTo(this.eye) < 9;
    this.list = this.list.filter(e => !e.gone);
    for (const r of this.rings) if (r.m.visible) { r.t += dt; const k = r.t / 1.8; r.m.scale.setScalar((.02 + r.t * .17) * r.s); r.m.material.opacity = .45 * Math.max(0, 1 - k); if (k > 1) r.m.visible = false; }
    const d = this.drops; for (let i = 0; i < d.n; i++) if (d.p[i * 3 + 1] > -900) { d.v[i].y -= GR * dt; d.p[i * 3] += d.v[i].x * dt; d.p[i * 3 + 1] += d.v[i].y * dt; d.p[i * 3 + 2] += d.v[i].z * dt; if (d.p[i * 3 + 1] < 0) d.p[i * 3 + 1] = -999; } d.o.geometry.attributes.position.needsUpdate = true;
    for (const h of this.husks) { h.t -= dt; if (h.t < 0) this.scene.remove(h.o); } this.husks = this.husks.filter(h => h.t > 0);
    if ((this.check -= dt) < 0) { this.check = 6; this.balance(); this.balanceLand(); this.balanceMice(); this.balanceBirds(); this.balanceHawks(); this.balanceMammals(); this.balanceSquirrels(); this.balanceButterflies(); this.balanceDucks(); this.balanceFish(); this.balanceEggs(); }
  }
  // walking against a rock or a bush: step round it, and after a few tries go somewhere else
  unstick(e, dt) {
    const m = e.move, k = e.sk ||= { x: e.pos.x, z: e.pos.z, t: 0, n: 0, d: 0, a: 0 }; if (Math.hypot(m.x, m.z) < .25 || e.munch > 0 || e.leap || e.stalk || e.rest) { k.t = 0; k.d = 0; k.x = e.pos.x; k.z = e.pos.z; return; }
    if (k.d > 0) { k.d -= dt; const c = Math.cos(k.a), s = Math.sin(k.a), x = m.x; m.x = x * c + m.z * s; m.z = m.z * c - x * s; if (k.d <= 0) { k.t = 0; k.x = e.pos.x; k.z = e.pos.z; } return; }
    if ((k.t += dt) < 1) return; const far = Math.hypot(e.pos.x - k.x, e.pos.z - k.z); k.t = 0; k.x = e.pos.x; k.z = e.pos.z; if (far > .04 + bodyLength(e) * .12) { k.n = Math.max(0, k.n - .34); return; }
    if (++k.n > 4) { k.n = 0; e.goal = e.prey = e.eggs = e.snack = null; e.timer = 0; return; } k.a = (Math.ceil(k.n) % 2 ? 1 : -1) * 1.45; k.d = .5 + k.n * .35;
  }
  // through the hollow log: once in at the broken end or the side hole, it walks on the log's inner floor
  inTube(e) { // W.logWall keeps count of who is inside (pos.lg)
    const p = e.pos, tb = this.W.tube, on = tb && !e.gone && WALK.has(e.kind) && e.state !== 'fly' && e.state !== 'swim' && !e.climb && !e.up && !e.on && !e.fling; p.rad = on ? Math.min(.3, bodyLength(e) * (e.kind === 'snake' ? .04 : .28)) : undefined; if (on) { const s = e.kind === 'snake'; p.hl = s ? p.rad : bodyLength(e) * .5; p.hw = s ? p.rad : bodyLength(e) * .17; if (p.lg) tb.align(e, p.hl); p.fx = Math.sin(e.yaw); p.fz = Math.cos(e.yaw); } else p.hl = 0; // how far its body reaches, and which way
    if (!on) p.lg = false; e.inLog = !!p.lg; if (e.inLog) { p.y = tb.floor(p.x, p.z); if (e.base !== undefined) e.base = p.y; }
  }
  // newcomers arrive from outside if a species gets too rare
  balance() {
    const { season: s, through: p } = this.env, far = e => !this.eye || e.pos.distanceTo(this.eye) > 4;
    if (s < 2 && this.count('tadpole') < T.min.tadpole * 2 && this.count('eggs') < 3) this.add('eggs', this.shallow(), { age: .6 });
    if (s === 2 && p < .7 && this.count('tadpole') < 6) this.add('tadpole', this.inPond(), { grow: rr(.3, .6) }); // a few late ones
    if (this.count('larva') < T.min.larva) this.add('larva', this.inPond(), { grow: .2 });
    if ((s < 2 || (s === 2 && p < .4)) && this.count('dragonfly') < (s === 1 ? T.min.dragonfly : 4)) { const a = rr(0, 6.28); this.add('dragonfly', new THREE.Vector3(Math.cos(a) * 24, 4, Math.sin(a) * 24)); }
    if (s === 2 && p > .6) { const d = this.of('dragonfly').find(e => !e.player && !e.staged && far(e)); if (d) this.remove(d); } // autumn ends the dragonflies
    const fr = this.of('frog').filter(f => !f.player);
    if (s < 3 && this.count('frog') < T.min.frog) { const a = rr(0, 6.28), r = shoreR(a) + 3, x = Math.cos(a) * r, z = Math.sin(a) * r; this.add('frog', new THREE.Vector3(x, landH(x, z) + .1, z)); }
    const seep = this.placeOf('seep'); if (seep && s < 3 && !(s === 2 && p > .7) && (!this.eye || Math.hypot(this.eye.x - seep.x, this.eye.z - seep.z) > 14) && this.count('frog') < T.max.frog && fr.filter(q => Math.hypot(q.pos.x - seep.x, q.pos.z - seep.z) < seep.r + 2).length < 2) { const q = seep.sit[Math.floor(Math.random() * seep.sit.length)]; this.add('frog', new THREE.Vector3(q.x, q.y + .1, q.z), { size: rr(.6, 1) }); } // the seep keeps its own two frogs
    const extra = fr.length - T.max.frog; if (extra > 0) fr.filter(f => !f.staged).sort((a, b) => b.age - a.age).slice(0, extra).forEach(f => { f.leaving = true; });
  }
  // a resting place on the deep bottom
  bed() { const a = rr(0, 6.28), r = rr(3.5, 7), x = Math.cos(a) * r, z = Math.sin(a) * r; return { x, z }; }
  // bring the pond's population in line with a new season
  settle(s, refill) {
    this.settleLand(s, refill); this.settleBirds(s, refill); this.settleButterflies(s, refill); this.settleDucks(s, refill); this.settleFish(s, refill); this.settleSquirrels(s);
    const drop = k => { for (const e of this.of(k)) if (!e.player) this.remove(e); };
    if (s === 3) for (const e of this.of('larva')) if (e.climb) { e.pos.set(e.climb.x, e.climb.y, e.climb.z); e.climb = null; } // too cold to climb out now
    if (s === 3) { drop('dragonfly'); drop('tadpole'); drop('eggs'); while (this.count('frog') < 8) this.add('frog', new THREE.Vector3(0, -1, 0), { size: rr(.6, 1) }); for (const e of this.of('frog')) if (!e.player) { const b = this.bed(); e.pos.set(b.x, landH(b.x, b.z) + .004, b.z); e.state = 'swim'; e.hib = true; e.goal = null; e.vel.set(0, 0, 0); } }
    else for (const e of this.of('frog')) e.hib = false;
    if (s === 2) drop('eggs');
    if (s === 0) for (let i = this.count('eggs'); i < 3; i++) this.add('eggs', this.shallow(), { age: rr(0, .5) });
    if (refill && s < 3) { const want = [{ tadpole: 18, dragonfly: 6, frog: 9 }, { tadpole: 24, dragonfly: 11, frog: 10, eggs: 2 }, { tadpole: 8, dragonfly: 7, frog: 12 }][s]; for (const k in want) for (let i = this.count(k); i < want[k]; i++) { const p = this.W.perches[Math.floor(Math.random() * this.W.perches.length)]; this.add(k, k === 'frog' ? new THREE.Vector3(p.x, .3, p.z) : k === 'eggs' ? this.shallow() : k === 'dragonfly' ? this.inPond().setY(rr(.4, 1.6)) : this.inPond(), k === 'frog' ? { size: rr(.8, 1) } : { grow: rr(.1, .7) }); } }
  }
  nearest(p, kind, range, f) { let b = null, bd = range; for (const e of this.list) if (e.kind === kind && !e.gone && (!f || f(e))) { const d = e.pos.distanceTo(p); if (d < bd) { bd = d; b = e; } } return b; }
  nearGnat(p, range) { let b = null, bd = range; for (const g of this.gnats) if (g.dead <= 0) { const d = g.pos.distanceTo(p); if (d < bd) { bd = d; b = g; } } return b; }
  takeGnat(e, g) { const w = g.moth ? WORTH.moth : WORTH.gnat; g.dead = g.moth ? rr(20, 40) : 16; e.energy = Math.min(1, e.energy + w.energy); e.gn = (e.gn || 0) + w.steps; if (e.kind === 'frog') e.size = Math.min(1, e.size + .04); if (e.kind === 'dragonfly') e.meals++; this.on.gnat?.(e); }

  // ----- eggs -----
  up_eggs(e) { if (e.age >= 1) { const n = e.force || Math.min(T.eggs.hatchlings, T.max.tadpole - this.count('tadpole')); let first = null; e.hatched = []; for (let i = 0; i < n; i++) { const q = this.add('tadpole', V.copy(e.pos).add(V2.set(rr(-.05, .05), rr(-.03, 0), rr(-.05, .05)))); first ||= q; e.hatched.push(q); } if (e.player) { first ||= this.add('tadpole', e.pos); first.player = true; this.on.stage?.(first, 'eggs'); } this.remove(e); } }

  // ----- tadpole -----
  ai_tadpole(e, dt) {
    const foe = this.nearest(e.pos, 'larva', T.tadpole.seeRange, l => l.pos.distanceTo(e.pos) < T.tadpole.seeStalker || l.vel.length() > .16) || this.nearest(e.pos, 'bass', .55, b => b.dash || b.pos.distanceTo(e.pos) < .16);
    if (foe) { e.move.copy(e.pos).sub(foe.pos).normalize().add(V.set(Math.sin(e.t * 7) * .5, .3, Math.cos(e.t * 6) * .5)); e.burst = true; return; }
    e.burst = false; e.timer -= dt;
    if (e.timer < 0 || !e.food || e.food.amt < .12) { e.timer = rr(6, 14); let bd = 1e9; e.food = null; for (let i = 0; i < 26; i++) { const a = this.W.algae[Math.floor(Math.random() * this.W.algae.length)]; const d = Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - a.amt * .7; if (a.amt > .3 && d < bd) { bd = d; e.food = a; } } }
    if (e.food) { V.set(e.food.x - e.pos.x, e.food.y + .022 - e.pos.y, e.food.z - e.pos.z); const d = V.length(); e.move.copy(V).multiplyScalar(d < .05 ? 2 : .62 / d); if (d > .07) e.move.add(V2.set(Math.sin(e.t * .9) * .25, Math.sin(e.t * .7) * .16, Math.cos(e.t * .8) * .25)); else this.graze(e, dt, e.food); }
    else e.move.set(Math.sin(e.t * .5), 0, Math.cos(e.t * .4)).multiplyScalar(.4);
  }
  nearAlgae(e, r = T.tadpole.reach) { let b = null, bd = r; for (const a of this.W.algae) if (a.amt > .08) { const d = Math.hypot(a.x - e.pos.x, a.y + .02 - e.pos.y, a.z - e.pos.z); if (d < bd) { bd = d; b = a; } } return b; }
  graze(e, dt, a) {
    if (!e.player && a.mine > this.t - 1) return; // the player's tuft is theirs
    if (e.player) { // one finished tuft is always exactly one step
      if (!(a.bite > 0) || a.by !== e) { a.by = e; a.bite = Math.max(.15, a.amt); a.from = e.grow; a.done = 0; }
      a.mine = this.t; a.pin = false; const part = Math.min(1 - a.done, T.tadpole.eatRate * dt / (a.bite - .08)); a.done += part; a.amt = a.bite - (a.bite - .08) * a.done; e.grow = Math.min(1, a.from + a.done / NEED.tadpole); e.energy = Math.min(1, e.energy + part * WORTH.algae.energy); e.eating = .15;
      if (a.done > .999) { a.amt = .05; a.bite = 0; e.grow = a.from + 1 / NEED.tadpole; if (e.grow > .995) e.grow = 1; } return;
    } const q = Math.min(a.amt, T.tadpole.eatRate * dt); if (!a.pin) a.amt -= q; e.grow = Math.min(1, e.grow + q * T.tadpole.growPerAlgae); e.energy = Math.min(1, e.energy + q * .5); e.eating = .15; }
  up_tadpole(e, dt) {
    const top = e.burst ? T.tadpole.burst : T.tadpole.speed; e.vel.lerp(V.copy(e.move).clampLength(0, 1).multiplyScalar(top), damp(e.burst ? 7 : 3, dt)); e.pos.addScaledVector(e.vel, dt); e.eating = (e.eating || 0) - dt; this.keepWet(e, .1 * bodyLength(e) + .002);
    const s = e.vel.length(); if (s > .012) { e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(7, dt)); e.pitch = lerp(e.pitch, -Math.asin(clamp(e.vel.y / s, -1, 1)) * .8, damp(5, dt)); } else if (e.eating > 0) e.pitch = lerp(e.pitch, .7, damp(4, dt));
    e.wag = (e.wag || 0) + dt * (5 + s * 62); e.energy -= e.player ? dt * T.energyDrain * (this.env.season === 3 ? 0 : 1) : 0;
    if (e.grow >= 1) this.become(e, 'frog', { size: T.frog.babyScale, state: 'swim' });
  }
  keepWet(e, pad) { for (let i = 0; i < 60 && landH(e.pos.x, e.pos.z) > -.045; i++) { const k = .012 / Math.hypot(e.pos.x, e.pos.z); e.pos.x -= e.pos.x * k; e.pos.z -= e.pos.z * k; } e.pos.y = clamp(e.pos.y, landH(e.pos.x, e.pos.z) + pad, -.012); }

  // ----- larva -----
  ai_larva(e, dt) {
    if (e.climb) return; e.move.set(0, 0, 0); e.timer -= dt;
    if (e.grow >= 1 && this.env.season < 2 && this.count('dragonfly') < T.max.dragonfly) { const r = this.nearReed(e.pos, 30); if (r) { V.set(r.x - e.pos.x, 0, r.z - e.pos.z); if (V.length() < .1) this.startClimb(e, r); else e.move.copy(V.normalize()); return; } }
    if (e.cool > 0) { if (e.timer < 0) { e.timer = rr(2, 6); e.go = Math.random() < .5 ? rr(0, 6.28) : null; } if (e.go != null) e.move.set(Math.sin(e.go), 0, Math.cos(e.go)).multiplyScalar(.3); return; }
    if (e.quarry && (e.quarry.gone || this.spared(e.quarry) || (e.left -= dt) < 0)) { e.quarry = null; e.cool = 8; return; }
    const few = this.count('tadpole') < 10, p = e.quarry || this.nearest(e.pos, 'tadpole', T.larva.sense, t => !this.hush(t, 1.2) && (!few || t.player)); /* when prey is scarce, hunters give up looking */ if (!p) { if (e.timer < 0) { e.timer = rr(3, 7); e.go = rr(0, 6.28); } if (e.go != null) e.move.set(Math.sin(e.go), 0, Math.cos(e.go)).multiplyScalar(.5); return; }
    V.copy(p.pos).sub(e.pos); const d = V.length(); e.yaw = turn(e.yaw, Math.atan2(V.x, V.z), damp(3, dt)); if (e.quarry && d < .4 && d > T.larva.strikeRange * .9 && Math.hypot(V.x, V.z) < .16 && (e.jetT = (e.jetT || 0) - dt) < 0) { e.jetT = T.larva.jetCooldown; e.jet = .5; e.vel.copy(V).multiplyScalar(T.larva.jet / d); } /* up off the bottom on a jet of water */ e.move.copy(V.normalize()).multiplyScalar(d > .3 ? .95 : .7); if (d < T.larva.strikeRange * .9) { this.strike(e, p, Math.random() < T.larva.aiHit); e.cool = e.hit ? T.larva.aiRest : e.quarry ? 20 : 3; e.quarry = null; }
  }
  strike(e, p, hit = true) { if (e.st > 0) return; e.st = .3; e.hit = p && hit ? p : null; e.missed = p && !hit ? p : null; this.on.strike?.(e); if (e.missed) e.missed.vel.add(V.copy(p.pos).sub(e.pos).normalize().multiplyScalar(.6)); }
  nearReed(p, r) { let b = null, bd = r; for (const q of this.W.reeds) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } return b; }
  startClimb(e, r) { e.climb = { r, t: 0, x: e.pos.x, y: e.pos.y, z: e.pos.z }; }
  up_larva(e, dt) {
    e.size = bodyLength(e) / MODEL.larva;
    if (e.climb) { const c = e.climb; c.t += dt / (c.dur || T.larva.climbTime); const k = Math.min(1, c.t * 4), y = lerp(c.y, Math.min(.34, c.r.top - .3), clamp((c.t - .15) / .6, 0, 1)); e.pos.set(lerp(c.x, c.r.x + c.r.lx * (y - c.r.base) + .0165, k), y, lerp(c.z, c.r.z + c.r.lz * (y - c.r.base), k)); e.pitch = -1.5 * k; e.yaw = turn(e.yaw, -1.57, k); e.walk = (e.walk || 0) + dt * 9 * (c.t < .75 ? 1 : 0);
      if (!c.wet && y > -.005) { c.wet = 1; this.ring(e.pos.x, e.pos.z, .6); }
      if (c.t >= 1) { const h = makeLarva(); h.root.position.copy(e.pos); h.root.rotation.copy(e.b.root.rotation); h.root.scale.copy(e.b.root.scale); h.pose(0, 0, 0); h.root.traverse(o => o.layers.set(1)); this.scene.add(h.root); this.husks.push({ o: h.root, t: 90 }); this.become(e, 'dragonfly', { rest: 2.5, yaw: e.yaw + 1.2, pos: V.copy(e.pos).add(V2.set(.014, .035, 0)).clone() }); } return; }
    const g = landH(e.pos.x, e.pos.z) + .16 * e.size; e.jet = (e.jet || 0) - dt;
    if (e.jet > 0) { e.vel.multiplyScalar(1 - dt * 1.5); } else { const sp = T.larva.crawl * (this.env.season === 3 ? .5 : 1); e.vel.x = lerp(e.vel.x, e.move.x * sp, damp(6, dt)); e.vel.z = lerp(e.vel.z, e.move.z * sp, damp(6, dt)); e.vel.y = lerp(e.vel.y, e.pos.y > g + .004 ? -.12 : 0, damp(3, dt)); }
    e.pos.addScaledVector(e.vel, dt); this.keepWet(e, .16 * e.size); const s = Math.hypot(e.vel.x, e.vel.z); if (s > .008 && !(e.player && e.st > 0)) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(6, dt));
    const on = e.pos.y < g + .008; const slope = on ? (landH(e.pos.x + Math.sin(e.yaw) * .02, e.pos.z + Math.cos(e.yaw) * .02) - landH(e.pos.x, e.pos.z)) / .02 : 0; e.pitch = lerp(e.pitch, -Math.atan(slope), damp(8, dt)); e.tuck = lerp(e.tuck || 0, on ? 0 : .8, damp(8, dt)); e.walk = (e.walk || 0) + s * dt * 110;
    if (e.st > 0) { e.st -= dt; if (e.hit && e.st < .3 - T.larva.strikeTime) { if (!e.hit.gone && e.hit.kind === 'tadpole') this.eat(e, e.hit); e.hit = null; } } e.energy -= e.player ? dt * T.energyDrain * (this.env.season === 3 ? 0 : 1) : 0;
  }

  // ----- dragonfly -----
  ai_dragonfly(e, dt) {
    e.timer -= dt; e.dash = false; if (e.rest > 0) { e.rest -= dt; e.state = 'perch'; if (e.rest <= 0) { e.state = 'fly'; e.timer = 0; } return; }
    if (e.timer < 0) { const roost = !e.hunt && (this.env.dark || this.env.raining), q = e.hunt ? 0 : roost ? .55 : Math.random(); e.roost = roost; e.stem = null; e.timer = rr(2.2, 5); e.goal = null;
      if (q < .34) { e.goal = this.nearGnat(e.pos, 7); }
      else if (q < .48 && e.age > 20 && this.count('larva') < T.max.larva) { const p = this.inPond(); e.target.set(p.x, .06, p.z); e.goal = 'lay'; e.timer = 9; }
      else if (q < .64) { let r = null, bd = 1e9; for (let i = 0; i < 8; i++) { const q = this.W.reeds[Math.floor(Math.random() * this.W.reeds.length)], d = Math.hypot(q.x - e.pos.x, q.z - e.pos.z); if (d < bd) { bd = d; r = q; } } { const k = roost ? rr(.4, .72) : 1, y = lerp(Math.max(r.base, 0), r.top, k), x = r.x + r.lx * (y - r.base), z = r.z + r.lz * (y - r.base); e.target.set(x, y + .01, z); if (roost) { const w = Math.atan2(x - e.pos.x, z - e.pos.z), off = r.r + T.size.dragonfly * .115; e.stem = { yaw: w, pitch: -1.5708 + Math.atan(r.lx * Math.sin(w) + r.lz * Math.cos(w)) + .05 }; e.target.set(x - Math.sin(w) * off, y, z - Math.cos(w) * off); } } /* at night it clings along a stem: head up, belly to it */ if (!roost && Math.random() < .6) { let b = null, m = 1e9; for (let i = 0; i < 20; i++) { const p = this.W.perches[Math.floor(Math.random() * this.W.perches.length)], d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z); if (d < m) { m = d; b = p; } } e.target.set(b.x, Math.max(.006, landH(b.x, b.z)) + .035, b.z); } e.goal = 'perch'; e.timer = 9; }
      else if (this.env.season < 2 && e.seepT !== 1 && (e.trip = this.liked('dragonfly'))) { const p = this.spotIn(e.trip, .7); e.target.set(p.x, p.y + rr(.3, 1), p.z); e.timer = 16; } // now and then a flight to the seep
      else { const a = Math.random() < .6 ? this.coveA(.45) : Math.atan2(e.pos.z, e.pos.x) + rr(-.8, .8), r = shoreR(a) + rr(-3.5, 2), x = Math.cos(a) * r, z = Math.sin(a) * r; e.target.set(x, Math.max(0, landH(x, z)) + rr(.12, 1.5), z); } }
    if (e.goal?.k) { if (e.goal.dead > 0) { e.timer = 0; e.goal = null; } else { e.target.copy(e.goal.pos); if (e.pos.distanceTo(e.target) < .12) { this.takeGnat(e, e.goal); e.timer = 0; e.goal = null; } } }
    V.copy(e.target).sub(e.pos); const d = V.length(); e.move.copy(V).multiplyScalar(1 / Math.max(d, .8)); if (d > .3 && Math.sin(e.t * 1.7) < -.35 && !e.goal) e.move.multiplyScalar(.1); // hover in bursts
    if (d < .08) { if (e.goal === 'perch') { e.rest = e.roost ? rr(15, 40) : rr(4, 9); e.pos.copy(e.target); e.vel.set(0, 0, 0); e.goal = null; } if (e.goal === 'lay') { this.layLarvae(e); e.timer = 0; e.goal = null; } }
  }
  layLarvae(e) { this.ring(e.pos.x, e.pos.z, .7); const n = e.player ? 3 : 2; for (let i = 0; i < n; i++) if (e.player || this.count('larva') < T.max.larva) this.add('larva', V.set(e.pos.x + rr(-.1, .1), -.03, e.pos.z + rr(-.1, .1)), { grow: 0 }); }
  up_dragonfly(e, dt) {
    if (e.state === 'perch') { e.flap = lerp(e.flap || 0, 0, damp(8, dt)); e.pitch = lerp(e.pitch, e.stem ? e.stem.pitch : -.15, damp(5, dt)); if (e.stem) e.yaw = turn(e.yaw, e.stem.yaw, damp(6, dt)); e.bank = 0; if (e.player && (e.rest -= dt) < 0 && e.move.lengthSq() > 0) e.state = 'fly'; return; }
    e.flap = lerp(e.flap || 0, 1, damp(9, dt)); V2.copy(e.move).clampLength(0, 1).multiplyScalar(e.dash ? T.dragonfly.dash : T.dragonfly.speed); e.vel.lerp(V2, damp(e.dash ? 6 : 3.4, dt)); e.pos.addScaledVector(e.vel, dt); this.W.block(e.pos);
    const g = Math.max(.03, landH(e.pos.x, e.pos.z) + .03); if (e.pos.y < g) { e.pos.y = g; e.vel.y = Math.max(0, e.vel.y); } if (e.pos.y > 25) e.pos.y = 25; const r = Math.hypot(e.pos.x, e.pos.z); if (r > EDGE) { e.pos.x *= EDGE / r; e.pos.z *= EDGE / r; }
    e.pos.y += Math.sin(e.t * 4) * .0003; const s = Math.hypot(e.vel.x, e.vel.z), y0 = e.yaw; if (s > .12) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(6, dt)); e.bank = lerp(e.bank || 0, clamp(Math.sin(y0 - e.yaw) * 16, -.7, .7), damp(5, dt)); e.pitch = lerp(e.pitch, clamp(s * .06 - e.vel.y * .12, -.6, .5), damp(5, dt)); e.energy -= e.player ? dt * T.energyDrain * (this.env.season === 3 ? 0 : 1) : 0;
  }

  // ----- frog -----
  ai_frog(e, dt) {
    if (e.hib) { if (this.env.season === 3) return; e.hib = false; } if (this.env.season < 2) e.deep = null; // its winter bed is not its bed for the night
    if (this.env.season === 3 || (this.env.season === 2 && this.env.through > .8)) { // time to sleep: swim down and settle on the bottom
      e.deep ||= this.bed(); if (e.state === 'swim') { const dx = e.deep.x - e.pos.x, dz = e.deep.z - e.pos.z, d = Math.hypot(dx, dz); if (d < .25 && e.pos.y < landH(e.pos.x, e.pos.z) + .03) { e.hib = true; e.deep = null; } else e.move.set(dx / Math.max(d, .3) * .5, d < 1.2 ? -.7 : -.3, dz / Math.max(d, .3) * .5); return; }
      e.goal = { x: e.deep.x, z: e.deep.z, r: .1 }; e.timer = 60; e.leaving = false;
    }
    if (e.state === 'sit' && !((e.fear = (e.fear || 0) - dt) > 0)) { const s = this.nearest(e.pos, 'snake', .7, q => q.vel.length() > .2 || q.pos.distanceTo(e.pos) < .16); if (s && Math.random() < dt * 4.5) { e.fear = 3; this.startle(e, s); return; } } // a moving snake sends it leaping
    if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 6) { this.remove(e); return; } // slips away once out of sight
    e.move.set(0, 0, 0); e.timer -= dt; e.croakT = (e.croakT ?? rr(3, 25)) - dt; if (e.croakT < 0 && e.state === 'sit') { e.croakT = this.env.dark || this.env.raining ? rr(3, 11) : rr(9, 30); e.croak = 1.5; this.on.croak?.(e); }
    if (e.wind > 0) { e.wind -= dt; const p = e.aim; if (p.gone || (p.dead > 0)) { e.wind = 0; return; } V.copy(p.pos).sub(e.pos); e.yaw = turn(e.yaw, Math.atan2(V.x, V.z), damp(9, dt)); if (e.wind <= 0) { const err = p.k ? .015 : T.frog.aiError; this.lick(e, V.copy(p.pos).addScaledVector(p.vel || V2.set(0, 0, 0), T.frog.tongueTime).add(V2.set(rr(-err, err), rr(-err, err), rr(-err, err)))); e.cool = T.frog.aiCooldown; } return; }
    if (e.state === 'sit' && e.cool < 0 && !e.leaving) {
      const reach = T.frog.tongueRange * (.55 + .45 * e.size) * .9, p = this.nearest(e.pos, 'dragonfly', T.frog.aiLunge * (.4 + .6 * e.size), d => d.pos.y < e.pos.y + .55 && !this.hush(d, 3)) || this.nearest(e.pos, 'butterfly', T.frog.aiLunge * (.4 + .6 * e.size), d => !d.staged && d.pos.y < e.pos.y + .5 && !this.hush(d, 3)) || (Math.random() < dt * .5 ? this.nearBug(e.pos, reach * 1.6) : null);
      if (p) { e.aim = p; const d = p.pos.distanceTo(e.pos); if (d > reach) { V.copy(p.pos).sub(e.pos); e.yaw = Math.atan2(V.x, V.z); this.jump(e, clamp(d * .8, .15, .8)); e.wind = .17; } else e.wind = T.frog.aiWindup; return; }
    }
    if (e.timer < 0 || !e.goal) { e.timer = rr(9, 22);
      if (e.leaving) { const a = Math.atan2(e.pos.z, e.pos.x); e.goal = { x: Math.cos(a) * 22, z: Math.sin(a) * 22, r: 1 }; e.timer = 99; }
      else if (e.meals + (e.gn || 0) * .34 >= 1 && e.size > .7 && this.env.season < 2 && this.count('eggs') < T.max.eggs && this.count('tadpole') < T.max.tadpole * .6) { const p = this.shallow(); e.goal = { x: p.x, z: p.z, r: .12, lay: true }; e.timer = 60; }
      else { const damp1 = this.placeAt(e.pos, 2); let b = null, bd = 1e9; if (damp1?.kind === 'seep') { b = damp1.sit[Math.floor(Math.random() * damp1.sit.length)]; bd = Math.hypot(b.x - e.pos.x, b.z - e.pos.z); } else for (let i = 0; i < 14; i++) { const p = this.W.perches[Math.floor(Math.random() * this.W.perches.length)], d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z); if (d < bd && d > .3) { bd = d; b = p; } } e.goal = b; e.timer += bd * 4; } }
    const g = e.goal, dx = g.x - e.pos.x, dz = g.z - e.pos.z, d = Math.hypot(dx, dz);
    if (d < g.r + .03) { if (g.lay) { this.layEggs(e); e.goal = null; } if (e.leaving) this.remove(e); return; }
    V.set(dx / d, 0, dz / d); if (e.state === 'swim') { e.move.copy(V); if (d < .62 && d > .25 && !g.lay && landH(g.x, g.z) < -.05) { e.yaw = Math.atan2(dx, dz); e.hop = .01; } }
    else if (e.state === 'sit') { e.yaw = turn(e.yaw, Math.atan2(dx, dz), damp(5, dt)); e.hopT = (e.hopT ?? .5) - dt; if (e.hopT < 0) { e.hopT = rr(.5, 1.6); e.hop = clamp((d - .3) / 1.1, .03, .9); } }
  }
  layEggs(e) { e.meals = 0; e.gn = 0; this.ring(e.pos.x, e.pos.z, 1); const y = Math.max(-.035, landH(e.pos.x, e.pos.z) + .025); return this.add('eggs', V.set(e.pos.x, y, e.pos.z)); }
  mouth(e, o) { const q = bodyLength(e) / MODEL.frog; return o.set(Math.sin(e.yaw) * .55 * q, .38 * q, Math.cos(e.yaw) * .55 * q).add(e.pos); }
  lick(e, to) { if (e.lk) return; const m = this.mouth(e, new THREE.Vector3()), d = to.clone().sub(m).clampLength(0, T.frog.tongueRange * (.55 + .45 * e.size)); e.lk = { t: 0, d, got: null }; this.on.lick?.(e); }
  up_frog(e, dt) {
    if (e.hib) { e.vel.set(0, 0, 0); e.fold = lerp(e.fold, 1, damp(2, dt)); e.pitch = 0; e.croak = 0; e.pos.y = landH(e.pos.x, e.pos.z) + .004; return; }
    const f = T.frog, W = this.W, p = e.pos, k = .6 + .4 * e.size, gy = W.ground(p.x, p.z, p.y), under = -.2 * bodyLength(e) / MODEL.frog; e.croak = Math.max(0, e.croak - dt); e.air -= dt;
    if (e.state === 'swim') {
      const v = V.copy(e.move).clampLength(0, 1).multiplyScalar(f.swim * k); if (e.move.y > -.25 && !(e.player && p.y < -.08 && e.move.lengthSq() > .01)) v.y = clamp((under - p.y) * 2.5, -.1, .22); e.vel.lerp(v, damp(3, dt)); p.addScaledVector(e.vel, dt);
      const g = landH(p.x, p.z); if (p.y < g + .006) p.y = g + .006; if (p.y > under) { p.y = under; if (e.vel.y > 0) e.vel.y = 0; }
      const s = e.vel.length(); if (s > .03) { e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(6, dt)); e.pitch = lerp(e.pitch, -Math.asin(clamp(e.vel.y / s, -1, 1)), damp(5, dt)); } else e.pitch = lerp(e.pitch, -.25, damp(3, dt));
      e.kick = (e.kick || 0) + dt * (1.5 + s * 13); e.fold = s > .04 ? Math.pow(.5 + .5 * Math.sin(e.kick), 1.5) : lerp(e.fold, .55, damp(3, dt));
      if (g > -.02) { e.state = 'sit'; p.y = g; } else if (e.hop > 0 && p.y > under - .04) { this.jump(e, .1 + e.hop * .75); this.splash(p, .6 * k); }
    } else if (e.state === 'air') {
      e.vel.y -= GR * dt; const ox = p.x, oz = p.z; p.addScaledVector(e.vel, dt); W.block(p); const g2 = W.ground(p.x, p.z, p.y); e.fold = lerp(e.fold, e.vel.y > -.5 ? 0 : .7, damp(14, dt)); e.pitch = lerp(e.pitch, clamp(-e.vel.y * .28, -.6, .5), damp(8, dt));
      if (e.vel.y <= 0 || e.air < -.3) { if (g2 < -.02 ? p.y <= under : p.y <= g2) { if (g2 < -.02) { e.state = 'swim'; this.splash(p, clamp(-e.vel.y / 2, .35, 1.3) * k); e.vel.multiplyScalar(.45); } else { e.state = 'sit'; p.y = g2; e.vel.set(0, 0, 0); e.land = .18; this.on.land?.(e); } } }
      const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x = ox; p.z = oz; }
    } else {
      e.vel.x = lerp(e.vel.x, e.move.x * f.crawl * k, damp(8, dt)); e.vel.z = lerp(e.vel.z, e.move.z * f.crawl * k, damp(8, dt)); p.x += e.vel.x * dt; p.z += e.vel.z * dt; W.block(p); const s = Math.hypot(e.vel.x, e.vel.z), g2 = W.ground(p.x, p.z, p.y); if (s > .012) { e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(7, dt)); e.walk = (e.walk || 0) + dt * 10; } else e.walk = 0;
      if (g2 < -.024) { e.state = 'swim'; this.ring(p.x, p.z, .6); } else if (p.y - g2 > .03) { e.state = 'air'; } else p.y = g2;
      e.land = (e.land || 0) - dt; e.fold = lerp(e.fold, 1, damp(16, dt)); const sl = (W.ground(p.x + Math.sin(e.yaw) * .03, p.z + Math.cos(e.yaw) * .03, p.y) - p.y) / .03; e.pitch = lerp(e.pitch, -Math.atan(clamp(sl, -.8, .8)), damp(9, dt)); if (e.hop > 0) this.jump(e, e.hop);
    }
    e.hop = 0; e.energy -= e.player ? dt * T.energyDrain * (this.env.season === 3 ? 0 : 1) : 0;
    const tg = e.b.tongue; if (e.lk) { const l = e.lk; l.t += dt; const a = f.tongueTime, u = l.t < a ? l.t / a : 1 - (l.t - a) / (a * 1.3); this.mouth(e, V); const tip = V2.copy(l.d).multiplyScalar(Math.max(.001, u)).add(V);
      if (!l.got && l.t > a * .5 && l.t < a * 1.5) { const q = this.nearest(tip, 'dragonfly', e.player ? .055 : .07) || this.nearest(tip, 'butterfly', e.player ? .055 : .07); if (q) { l.got = q; q.caught = true; } else { const g = this.nearBug(tip, e.player ? .05 : .07); if (g) { this.takeGnat(e, g); l.got = 1; } } }
      if (l.got?.pos) l.got.pos.copy(tip);
      tg.visible = u > 0; tg.position.copy(V); if (u > 0) { const q = bodyLength(e) / MODEL.frog, L = l.d.length() * u / q; tg.scale.setScalar(q); tg.lookAt(tip); tg.children[0].scale.set(1, 1, L); tg.children[1].position.z = L; }
      if (u <= 0) { if (l.got?.pos) this.eat(e, l.got); e.lk = null; tg.visible = false; } }
  }
  jump(e, pw) { const f = T.frog, k = .65 + .35 * e.size; e.state = 'air'; e.air = .1; const fw = (f.hopForward[0] + f.hopForward[1] * pw) * k * (e.hopK ?? 1); e.hopK = null; e.vel.set(Math.sin(e.yaw) * fw, (f.hopUp[0] + f.hopUp[1] * pw) * k, Math.cos(e.yaw) * fw); e.pos.y += .002; this.on.hop?.(e); }

  pose(e, dt) {
    const r = e.b.root; r.position.copy(e.pos); r.rotation.order = 'YXZ'; const t = e.t;
    if (e.kind === 'snake') { if (!this.eye || e.player || e.pos.distanceTo(this.eye) < 30) e.b.drape(e, bodyLength(e), (x, z) => Math.max(landH(x, z), -.004)); return; }
    if (e.kind === 'spider') return;
    if (e.kind === 'clutch') { r.rotation.y = e.yaw; if (e.b.lod) { r.scale.setScalar(e.b.size); e.b.lod(this.eye ? e.pos.distanceTo(this.eye) : 0); return; } r.scale.setScalar( e.of === 'snake' ? .075 : e.of === 'butterfly' ? .006 : e.of === 'bass' ? .014 : e.of === 'minnow' ? .008 : .03); return; }
    if (e.kind === 'eggs') { r.rotation.set(0, 0, 0); r.scale.setScalar(.055); e.b.pose(this.t, clamp(e.age, 0, 1)); return; }
    const len = bodyLength(e), bl = e.vel.length() / len; if (MODEL[e.kind]) r.scale.setScalar(len / MODEL[e.kind]);
    r.rotation.set(e.kind === 'frog' || e.kind === 'dragonfly' || e.kind === 'bird' || isRaptor(e) ? 0 : e.pitch, e.yaw, 0);
    if (e.kind === 'tadpole') { e.b.pose(e.wag || 0, .22 + Math.min(.3, bl * .014), e.grow); }
    if (e.kind === 'bass' || e.kind === 'minnow') e.b.pose(e.wag || 0, e.sway || .12);
    if (e.kind === 'larva') { e.b.pose(e.walk || 0, e.tuck || 0, e.st > 0 ? Math.sin(clamp(e.st / .3, 0, 1) * Math.PI) : 0); }
    if (e.kind === 'frog') { const cr = e.croak > 0 ? Math.abs(Math.sin(e.croak * 10)) : 0; e.b.pose(e.fold - (e.charge || 0) * -.0, Math.sin(t * 5), cr, e.pitch + (e.charge || 0) * -.12, e.state === 'sit' ? e.walk : 0); e.b.body.position.y -= (e.land > 0 ? .05 : 0) + (e.charge || 0) * .05; }
    // on her eggs a parent lets herself down until her belly rests in the nest
    if (e.kind === 'bird' || e.kind === 'duck' || isRaptor(e)) { const n = e.fam?.nest, on = e.rear === 'tend' && n && !n.gone && !n.hatched && !(e.open > .3) && Math.hypot(n.pos.x - e.pos.x, n.pos.z - e.pos.z) < .1; e.sit = lerp(e.sit || 0, on ? 1 : 0, 1 - Math.exp(-3 * dt)); if (e.sit > .002) r.position.y -= e.sit * { bird: .085, duck: .12 }[e.kind] * len / MODEL[e.kind] || e.sit * .1 * len / MODEL[e.kind]; }
    if (e.kind === 'bird') { e.b.far(this.eye && !e.player ? e.pos.distanceTo(this.eye) : 0); r.position.y += (.235 + (e.fx?.up || 0)) * len / MODEL.bird; e.b.pose(e.open || 0, Math.sin(e.beat || 0) * .85 + .12, e.pitch, e.bank || 0, e.munch > 0 ? Math.max(0, Math.sin(e.munch * 14)) : 0, e.song > 0 ? .5 + .5 * Math.sin(e.song * 22) : 0, e.hopT > 0 && e.hopT < .55 ? 1 : 0, e.fx || undefined); }
    if (isRaptor(e)) { e.b.far(this.eye && !e.player ? e.pos.distanceTo(this.eye) : 0); r.position.y += HAWK_STAND * len / MODEL[e.kind] * (1 - .6 * (e.open || 0)); const pw = e.power || 0, bt = e.beat || 0; e.b.pose({ open: e.open || 0, flap: .1 + Math.sin(bt) * .62 * pw, lag: .04 + Math.sin(bt - .9) * .45 * pw, pitch: e.pitch, bank: e.bank || 0, sweep: e.sweep || 0, claw: e.reach || 0, look: e.open < .5 ? (e.munch > 0 ? 0 : e.gaze || 0) : 0, eat: e.munch > 0 ? .75 + .25 * Math.sin(e.munch * 9) : 0, step: e.step || 0, strut: e.strut || 0, sit: e.sit || 0 }); }
    if (e.kind === 'duck') { e.b.far(this.eye && !e.player ? e.pos.distanceTo(this.eye) : 0); const q = len / MODEL.duck, w = e.state === 'swim', o = e.open || 0; r.rotation.x = 0; r.position.y += (w ? .055 : DUCK_STAND * (1 - o * .6)) * q; e.b.pose({ young: e.grow < .6, open: o, flap: .12 + Math.sin(e.beat || 0) * .75, pitch: (e.lean || 0) + (e.peck && !w ? .5 : 0), bank: e.bank || 0, tip: e.tip || 0, sleep: e.doze || 0, walk: e.walk || 0, amp: e.amp || 0, swim: w, look: e.gaze || 0, under: e.sunk || 0 }); }
    if (e.kind === 'bat') { r.rotation.x = 0; r.position.y -= (e.upside || 0) * .27 * len / MODEL.bat; e.b.pose({ open: e.open || 0, flap: .1 + Math.sin(e.beat || 0) * .85, lag: Math.sin((e.beat || 0) - .9) * .6, pitch: e.lean || 0, bank: e.bank || 0, hang: e.upside || 0 }); }
    if (e.kind === 'butterfly') { r.position.y += .07 * len / MODEL.butterfly; r.rotation.x = 0; e.b.pose({ flap: e.flap ?? 1.3, bank: e.bank || 0, pitch: e.lean || 0, sip: e.drink || 0 }); }
    if (e.kind === 'caterpillar') { r.position.y += .1 * len; r.rotation.x = e.climb ? -1.2 * Math.min(1, e.climb.t * 6) : e.tilt || 0; e.b.pose({ crawl: e.crawl || 0, amp: e.amp || 0, eat: e.munch > 0 ? 1 : 0, pupa: e.climb ? e.climb.t : 0, tick: t, bend: e.bend || 0 }); }
    if (e.kind === 'rabbit') { r.position.y += RABBIT_STAND * len / MODEL.rabbit; e.b.pose({ hop: e.leap01 || 0, amp: e.dash ? 1 : .6, sit: e.sit || 0, flat: e.flat || 0, eat: e.chew || 0, look: e.gaze || 0, tick: t }); }
    if (e.kind === 'squirrel') return this.poseSquirrel(e, len);
    if (e.kind === 'fox') { r.position.y += FOX_STAND * len / MODEL.fox; if (e.leap) r.rotation.x = 0; e.b.pose({ walk: e.walk || 0, amp: e.amp || 0, run: e.gallop || 0, crouch: e.low || 0, air: e.air || 0, pitch: e.tip || 0, look: e.gaze || 0, eat: e.chew || 0, lie: e.down || 0, tick: t, wig: e.wig || 0, doze: e.curl || 0 }); }
    if (e.kind === 'mouse') { r.position.y += .215 * len / MODEL.mouse; e.b.pose(e.walk || 0, Math.min(1, e.vel.length() * 4), e.sit || 0); }
    if (e.kind === 'lizard') { r.position.y += .052 * len / MODEL.lizard; e.b.pose(e.walk || 0, Math.min(1, e.vel.length() * 4), e.vel.length() < .02 ? Math.max(0, Math.sin(t * 5)) * smoothBob(t) : 0); }
    if (e.kind === 'dragonfly') { e.b.pose(t, e.flap ?? 1, e.pitch, e.bank || 0); }
  }
}
const smoothBob = t => Math.max(0, Math.sin(t * .6)) ** 4; // push-ups, as basking lizards do
Object.assign(Sim.prototype, FamilyLife, RouteLife, MothLife, CrookLife, SpiderLife, LandLife, MouseLife, BirdLife, HawkLife, FireflyLife, PaceLife, MammalLife, SquirrelLife, RavenLife, ButterflyLife, DuckLife, ClimbLife, FishLife, PlaceLife, MoveLife, FlockLife, SleepLife, PackLife);
