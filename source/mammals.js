// The cottontail rabbit and the red fox. The rabbit eats clover, listens, and bolts for a bush.
// The fox stalks, then pounces in a high leap onto the spot it aimed at. Both stay awake all winter.
import * as THREE from 'three';
import { patch, paint, fbm, C, clamp, lerp, smooth, rr, landH, shoreR, shoreDist, COVES, EDGE } from './world.js';
import { loft, limb, ball, join, mesh } from './animals.js';
import { T } from './tuning.js';

const V = new THREE.Vector3(), o3 = new THREE.Object3D(), MID = COVES.reduce((a, b) => a + b) / COVES.length, damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
export const FOX_PREY = ['bass', 'duck', 'squirrel', 'rabbit', 'mouse', 'bird', 'frog'];
const K = {}; const fur = () => K.fur ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide }));

// ---------- rabbit ----------
export const RABBIT_STAND = .222;
function rabbitGeo() {
  if (K.rabbit) return K.rabbit;
  const coat = (c, x, y, z) => { c.set('#8d7558').lerp(C('#4c3d2d'), smooth(.35, .75, fbm(x * 110 + 3, z * 80 + y * 95, 3)) * .5).lerp(C('#b59d7c'), smooth(.5, .75, fbm(x * 130 + 20, z * 100 + y * 90, 2)) * .4); c.lerp(C('#a3683c'), smooth(.1, .2, z) * smooth(.34, .24, z) * smooth(.1, .2, y) * .7); c.lerp(C('#ece5d8'), smooth(-.04, -.12, y)); };
  const body = join([loft([[-.475, 0, .001, .001, .001], [-.445, .02, .1, .11, .1], [-.32, .06, .17, .19, .17], [-.12, .065, .18, .19, .175], [.08, .03, .148, .15, .15], [.2, .045, .112, .12, .125], [.28, .09, .08, .08, .09], [.32, .11, .001, .001, .001]], 60, 32, coat), ...[0, 1, 2, 3, 4].map(i => ball(Math.sin(i * 2.4) * .025, .06 + Math.cos(i * 2.4) * .025, -.475 - (i % 2) * .018, .058, '#f7f3ea'))]);
  const face = (c, x, y, z) => { coat(c, x, y + .12, z); c.lerp(C('#e9dfcd'), smooth(.036, .026, Math.hypot(Math.abs(x) - .086, (y - .045) * 1.1, (z - .08) * .8)) * .85); c.lerp(C('#efe8db'), smooth(-.025, -.05, y)); c.lerp(C('#c99a8c'), smooth(.2, .212, z) * smooth(.03, .0, Math.abs(y + .004))); };
  const head = join([loft([[-.08, 0, .001, .001, .001], [-.055, .01, .082, .08, .08], [.03, .03, .1, .094, .086], [.12, .014, .075, .07, .066], [.185, -.01, .047, .046, .042], [.213, -.014, .02, .02, .02], [.222, -.014, .001, .001, .001]], 40, 28, face), ...[-1, 1].flatMap(s => [ball(s * .0855, .046, .078, .025, '#120a06'), ball(s * .1045, .054, .087, .0045, '#ffffff'), ...[-.3, 0, .3].map(a => limb(.15, .0028, .001, c => c.set('#d8cdbb')).rotateX(a * .6).rotateY(s * (1.1 + a * .5)).translate(s * .035, -.012, .18))])]);
  const ear = loft([[0, 0, .022, .016, .012], [.06, 0, .043, .012, .012], [.17, .004, .048, .009, .009], [.26, .008, .03, .006, .006], [.3, .01, .001, .001, .001]], 24, 18, (c, x, y, z) => { c.set('#8d7558').lerp(C('#3d3025'), smooth(.2, .29, z)); if (y < .003) c.lerp(C('#d9a796'), smooth(.042, .026, Math.abs(x)) * .85); });
  const hind = join([ball(0, .03, .04, .13, '#86704f', .58, 1.02, 1.12), limb(.13, .05, .034, (c, x, y, z) => c.set('#86704f')).rotateX(2.3).translate(0, -.04, .0), limb(.25, .034, .025, (c, x, y, z) => c.set('#cbbba0').lerp(C('#efe9dc'), smooth(.1, .22, z))).translate(0, -.137, -.07)]); const tone = (g, f) => paint(g, f);
  tone(hind, (c, x, y, z) => { coat(c, x * .6, y + .12, z - .2); if (y < -.09) c.set('#d3c5ab').lerp(C('#f0eadd'), smooth(.05, .16, z)); });
  const fore = join([limb(.15, .038, .025, (c, x, y, z) => coat(c, x, .05, z)).rotateX(1.57), ball(0, -.146, .016, .03, '#d8ccb6', .9, .7, 1.5)]);
  return K.rabbit = { body, head, ear, hind, fore };
}
export function makeRabbit() {
  const q = rabbitGeo(), m = fur(), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), ears = [], hind = [], fore = []; root.add(body); body.add(mesh(q.body, m), head); head.position.set(0, .115, .27); head.rotation.order = 'YXZ'; head.add(mesh(q.head, m));
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .036, .098, -.005); e.rotation.order = 'YXZ'; e.add(mesh(q.ear, m)); head.add(e); ears.push([s, e]); const h = new THREE.Group(); h.position.set(s * .112, -.05, -.2); h.add(mesh(q.hind, m)); body.add(h); hind.push(h); const f = new THREE.Group(); f.position.set(s * .062, -.07, .16); f.add(mesh(q.fore, m)); body.add(f); fore.push(f); }
  // hop 0 to 1 through one bound; sit lifts the front; flat lays the ears back
  return { root, pose({ hop, amp, sit, flat, eat, look, tick }) {
    const air = hop > 0 ? Math.sin(hop * Math.PI) : 0, lean = hop > 0 ? -Math.cos(hop * Math.PI) * .3 * amp : 0; body.rotation.x = lean - sit * .62; body.position.y = sit * .05; body.position.z = -sit * .06; head.rotation.set(sit * .55 - lean * .7 + eat * .85 + (eat ? Math.sin(tick * 16) * .04 : 0), look, 0); head.position.y = .115 - eat * .1;
    for (const [s, e] of ears) e.rotation.set(lerp(-1.75, -2.75, flat) - eat * .35 + Math.sin(tick * 1.7 + s) * .05, s * lerp(-.1, -.02, flat), 0);
    for (const h of hind) { h.rotation.x = air * 1.5 * amp + sit * .62; } for (const f of fore) f.rotation.x = -air * 1.1 * amp + sit * .9;
  } };
}

// ---------- fox ----------
export const FOX_STAND = .425; const L1 = .2, L2 = .215;
function foxGeo() {
  if (K.fox) return K.fox;
  const coat = (c, x, y, z) => { c.set('#bd5c2a').lerp(C('#8a3d1b'), smooth(.35, .75, fbm(x * 80 + 3, z * 34 + y * 60, 3)) * .45).lerp(C('#d98a50'), smooth(.5, .75, fbm(x * 90 + 9, z * 44, 2)) * .35); c.lerp(C('#7a3a1e'), smooth(.1, .16, y) * .35); c.lerp(C('#f0e8dc'), smooth(-.055, -.1, y) * smooth(-.4, -.1, z)); c.lerp(C('#f3ece2'), smooth(.14, .28, z) * smooth(.03, -.03, y - (z - .2) * .5)); };
  const body = loft([[-.53, .04, .001, .001, .001], [-.495, .04, .085, .085, .085], [-.36, .04, .126, .118, .125], [-.12, .03, .118, .112, .12], [.12, .03, .132, .124, .16], [.27, .06, .104, .11, .135], [.38, .13, .082, .085, .095], [.46, .18, .06, .06, .06], [.48, .19, .001, .001, .001]], 70, 32, coat);
  const face = (c, x, y, z) => { c.set('#c4632e').lerp(C('#8f421f'), smooth(.45, .7, fbm(x * 50, z * 30 + y * 30, 2)) * .4); c.lerp(C('#f5efe6'), smooth(.0, -.02, y - smooth(.16, .0, z) * .016 + Math.abs(x) * -.12) * smooth(-.02, .05, z)); c.lerp(C('#3b241a'), smooth(.02, .0, Math.abs(Math.abs(x) - .04 + (z - .13) * .2)) * smooth(.09, .13, z) * smooth(.2, .15, z) * smooth(-.03, .0, y) * .8); };
  const head = join([loft([[-.09, 0, .001, .001, .001], [-.065, .0, .072, .075, .07], [.015, .014, .108, .085, .076], [.085, .0, .084, .062, .056], [.14, -.018, .047, .037, .036], [.23, -.033, .028, .024, .022], [.28, -.036, .018, .017, .014], [.288, -.036, .001, .001, .001]], 48, 30, face), ball(0, -.03, .29, .0235, '#0d0908', 1, .85, .9),
    ...[-1, 1].flatMap(s => [ball(s * .061, .03, .092, .0185, '#c98a26'), ball(s * .0665, .0315, .105, .0105, '#070403', .6, 1.15, 1), ball(s * .066, .037, .113, .003, '#ffffff')])]);
  const ear = loft([[0, 0, .05, .022, .016], [.04, 0, .046, .015, .012], [.1, .004, .025, .009, .008], [.15, .008, .004, .003, .003], [.153, .008, .001, .001, .001]], 20, 16, (c, x, y, z) => { c.set('#241813').lerp(C('#c4632e'), smooth(.04, .0, z)); if (y < -.001) c.set('#efe4d4').lerp(C('#c4632e'), smooth(.02, .035, Math.abs(x) + z * .12)); });
  const tail = loft([[.02, 0, .001, .001, .001], [0, 0, .035, .035, .035], [-.14, 0, .062, .062, .062], [-.34, 0, .092, .09, .09], [-.5, 0, .085, .083, .083], [-.62, 0, .045, .045, .045], [-.67, 0, .001, .001, .001]].reverse(), 44, 22, (c, x, y, z) => { coat(c, x, .08, z); c.lerp(C('#5a2c1a'), smooth(.45, .7, fbm(x * 30, z * 20 + y * 30, 2)) * .5); c.lerp(C('#f7f2ea'), smooth(-.49, -.54, z)); });
  const sock = (lo) => (c, x, y, z) => { coat(c, x, .08, z); c.lerp(C('#1b1411'), lo ? 1 : smooth(.08, .18, z)); };
  return K.fox = { body, head, ear, tail, up: [limb(L1, .052, .032, sock(0)), limb(L1, .078, .034, sock(0))], low: limb(L2, .03, .02, sock(1)), paw: join([ball(0, -.004, .028, .03, '#17110e', .85, .62, 1.45)]) };
}
export function makeFox() {
  const q = foxGeo(), m = fur(), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group(), ears = [], legs = []; root.add(body); body.add(mesh(q.body, m), head, tail); head.position.set(0, .2, .44); head.rotation.order = 'YXZ'; head.add(mesh(q.head, m)); tail.position.set(0, .06, -.5); tail.rotation.order = 'YXZ'; tail.add(mesh(q.tail, m));
  const lids = mesh(join([-1, 1].map(s => ball(s * .0625, .031, .0945, .0208, '#8f421f'))), m, false); lids.visible = false; head.add(lids); // closed eyes
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .062, .07, -.005); e.rotation.order = 'ZYX'; e.add(mesh(q.ear, m)); head.add(e); ears.push([s, e]); for (const f of [0, 1]) { const a = new THREE.Group(), b = new THREE.Group(), p = new THREE.Group(); a.position.set(s * (f ? .075 : .078), -.01, f ? .17 : -.37); b.position.z = L1; p.position.z = L2; a.add(mesh(q.up[f ? 0 : 1], m), b); b.add(mesh(q.low, m), p); p.add(mesh(q.paw, m)); body.add(a); legs.push({ s, f, a, b, p }); } }
  const reach = (l, dz, dy) => { const D = clamp(Math.hypot(dz, dy), .06, L1 + L2 - .002), base = Math.atan2(-dy, dz), k = l.f ? 1 : -1, a1 = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), a2 = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)); l.a.rotation.x = base + k * a1; l.b.rotation.x = -k * a2; l.p.rotation.x = -(l.a.rotation.x + l.b.rotation.x); };
  return { root, pose({ walk, amp, run, crouch, air, pitch, look, eat, lie, tick, wig = 0, doze = 0 }) {
    // crouched, the whole animal sinks: chest lowest, shoulder blades working one after the other, head stretched forward and held dead level, tail low and straight
    const drop = crouch * .165 + lie * .29, bound = run * amp, sway = Math.sin(walk) * amp * crouch, shake = Math.sin(tick * 17) * wig; body.position.y = -drop + Math.abs(Math.sin(walk)) * amp * .014 * (1 - crouch * .8) + Math.sin(walk) * bound * .035 + wig * .02; body.position.x = sway * .012; body.rotation.set(pitch + Math.cos(walk) * bound * .13 + eat * .16 + crouch * .07 + wig * .06, sway * .05 + shake * .07, sway * .07 + shake * .05);
    head.position.y = .2 - crouch * .125 - eat * .16 - lie * .02; head.position.z = .44 + crouch * .075; head.rotation.set(-pitch * .55 + eat * 1.0 + (eat ? Math.sin(tick * 11) * .08 : 0) - crouch * .05 - wig * .06 - air * .1, look * (1 - crouch * .75) - (sway * .05 + shake * .07), -(sway * .07 + shake * .05)); tail.rotation.set(-.42 + crouch * .28 + bound * .45 + air * .5 + lie * .36, Math.sin(tick * 1.3) * .12 * (1 - crouch * .7) + Math.sin(walk) * amp * .12 * (1 - crouch * .6) + crouch * Math.sin(tick * 6.1) * .05 + shake * .22 + lie * 1.5, 0);
    // asleep: curled up, chin down toward the tail, eyes closed, breathing slowly
    lids.visible = doze > .5; if (doze > 0) { const br = Math.sin(tick * 1.5) * .006 * doze; body.position.y += br; body.rotation.x += .13 * doze; head.position.y -= .085 * doze; head.position.z -= .015 * doze; head.position.x = -.03 * doze; head.rotation.set(lerp(head.rotation.x, .3, doze), lerp(head.rotation.y, -1.35, doze), lerp(head.rotation.z, -.12, doze)); tail.rotation.y += 1.0 * doze; tail.rotation.x = lerp(tail.rotation.x, -.17, doze); } else head.position.x = 0;
    for (const [s, e] of ears) e.rotation.set(-1.42 + crouch * .2 - bound * .5 - doze * .45, 0, s * (-.24 + crouch * .1 - doze * .2));
    for (const l of legs) {
      const trot = walk + (l.f ? 0 : Math.PI) + (l.s > 0 ? 0 : Math.PI), gal = walk + (l.f ? 0 : 2.6) + l.s * .25, ph = lerp(trot, gal, run), st = amp * lerp(.115 + crouch * .045, .23, run); let z = Math.cos(ph) * st + crouch * (l.f ? .045 : -.015), y = -(FOX_STAND - drop) + .032 + .01 + Math.max(0, -Math.sin(ph)) * amp * lerp(.065 - crouch * .02, .13, run);
      if (air > 0) { z = lerp(z, l.f ? .24 : -.26, air); y = lerp(y, l.f ? -.2 : -.27, air); } if (lie > 0) { z = lerp(z, l.f ? .2 : .13, lie); } reach(l, z, y); if (air > 0) l.p.rotation.x += air * (l.f ? .9 : 1.3);
    }
  } };
}

// ---------- clover ----------
function cloverMesh(n) {
  const parts = [], leafC = ['#4f8a34', '#5f9a3d', '#3f7a2c']; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .27 * Math.sqrt(i), x = Math.cos(a) * r, z = Math.sin(a) * r, h = .42 - r * .25 + (i % 3) * .08; for (let k = 0; k < 3; k++) { const b = a + k * 2.094; parts.push(paint(new THREE.CircleGeometry(.15, 7).rotateX(-1.35 - (k % 2) * .25).translate(0, 0, .13).rotateY(b).translate(x, h, z), c => c.set(leafC[(i + k) % 3]))); } }
  for (const [x, z] of [[.2, .15], [-.35, .2], [.05, -.4]]) parts.push(paint(new THREE.IcosahedronGeometry(.1, 1).translate(x, .68, z), (c, px, y) => c.set('#f3e9ee').lerp(C('#d38fae'), smooth(.7, .6, y) * .7))); const g = join(parts), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * .3, 1, nn.getZ(i) * .3);
  const m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })), n); m.frustumCulled = false; m.receiveShadow = true; m.layers.set(1); return m;
}

// winter food: a low shoot with brown twigs and red buds, sticking out of the snow
function twigGeo() {
  const parts = [], up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(); const stick = (x0, y0, z0, x1, y1, z1, r) => { a.set(x0, y0, z0); b.set(x1, y1, z1); const d = b.clone().sub(a), l = d.length(); parts.push(paint(new THREE.CylinderGeometry(r * .55, r, l, 5).applyQuaternion(q.setFromUnitVectors(up, d.divideScalar(l))).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c => c.set('#5d4231'))); };
  const bud = (x, y, z) => parts.push(paint(new THREE.IcosahedronGeometry(.045, 1).scale(.8, 1.5, .8).translate(x, y, z), (c, px, py) => c.set('#7c3a2c').lerp(C('#8f9a4a'), smooth(y, y + .07, py) * .6)));
  for (let i = 0; i < 6; i++) { const w = i * 1.9, r = .3 + (i % 3) * .14, h = 1 + (i % 4) * .22, x = Math.cos(w) * r, z = Math.sin(w) * r; stick(x * .15, -.1, z * .15, x, h, z, .03); bud(x, h + .03, z); for (let k = 0; k < 2; k++) { const f = .45 + k * .25, v = w + (k ? -1.1 : 1.2), px = x * (.15 + .85 * f), py = h * f, pz = z * (.15 + .85 * f), ex = px + Math.cos(v) * .2, ez = pz + Math.sin(v) * .2; stick(px, py, pz, ex, py + .22, ez, .017); bud(ex, py + .24, ez); } }
  return join(parts);
}

export const MammalLife = {
  initMammals() {
    this.clovers = Array.from({ length: 130 }, (_, i) => { const by = i % 3 ? this.bushes[i % this.bushes.length] : null; return { by, pos: this.seedSpot(by), dead: 0, fresh: true, yaw: rr(0, 6), k: rr(.8, 1.25) }; }); this.cloverM = cloverMesh(this.clovers.length); this.scene.add(this.cloverM); this.twigG = twigGeo();
    for (let i = 0; i < T.start.rabbit; i++) this.addRabbit({ grow: i < 4 ? 1 : rr(.4, .8) }); for (let i = 0; i < T.start.fox; i++) this.addFox();
  },
  stepClovers(dt) { let ch = false; const w = this.env.season === 3; if (w !== this.twigsOn) { this.twigsOn = w; this.cloverLook?.(w); } this.clovers.forEach((s, i) => { if (s.dead > 0 && (s.dead -= dt) <= 0) { s.pos.copy(this.seedSpot(s.by)); s.fresh = true; } if (!s.fresh) return; s.fresh = false; ch = true; o3.position.copy(s.pos); if (s.dead > 0) o3.position.y = -99; o3.rotation.set(0, s.yaw, 0); o3.scale.setScalar(.12 * s.k); o3.updateMatrix(); this.cloverM.setMatrixAt(i, o3.matrix); }); if (ch) this.cloverM.instanceMatrix.needsUpdate = true; },
  nearClover(p, range) { let b = null, bd = range; for (const s of this.clovers) if (s.dead <= 0) { const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z); if (d < bd) { bd = d; b = s; } } return b; },
  takeClover(e, s) { s.dead = rr(20, 36); s.fresh = true; this.gain(e, 'clover'); e.munch = e.player ? 1.2 : 3; this.on.gnat?.(e); },
  cloverReach: e => .07 + .13 * e.grow,

  // ----- rabbit -----
  addRabbit(o = {}) { const n = b => this.of('rabbit').filter(m => m.home === b).length, h = o.home || [...this.bushes].sort((a, b) => n(a) - n(b) || Math.random() - .5)[0], a = rr(0, 6.28), at = o.at || new THREE.Vector3(h.x + Math.cos(a) * (h.r + .35), 0, h.z + Math.sin(a) * (h.r + .35)); at.y = landH(at.x, at.z); return this.add('rabbit', at, { grow: 1, home: h, ...o }); },
  ai_rabbit(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 9) return this.remove(e);
    if (e.fear > 0) { e.fear -= dt; e.munch = 0; e.dash = true; const d = this.toward(e, e.home); if (d < e.home.r * .6) { e.move.set(0, 0, 0); e.timer = rr(5, 10); e.out = false; } else if (d > 1.2) { const z = Math.sin(e.t * 5) * .75, x0 = e.move.x, z0 = e.move.z; e.move.x = x0 * Math.cos(z) - z0 * Math.sin(z); e.move.z = z0 * Math.cos(z) + x0 * Math.sin(z); } return; } // zigzags for the bush
    if (e.munch > 0) return; if (e.timer < 0) { e.timer = rr(8, 18); e.out = !this.env.raining && Math.random() < (this.env.dark || this.env.season === 3 ? .85 : .62); e.bite = null; }
    if (!e.out) { const d = Math.hypot(e.home.x - e.pos.x, e.home.z - e.pos.z); if (d > e.home.r * .8) { this.toward(e, e.home); e.move.multiplyScalar(.8); } return; }
    if (Math.sin(e.t * .7) > .55) return; // stops to sit up and listen
    const b = e.bite && e.bite.dead <= 0 ? e.bite : this.nearClover(e.pos, 6); e.bite = b; if (!b) { e.out = false; return; } const d = this.toward(e, b.pos); if (d < this.cloverReach(e)) { this.takeClover(e, b); e.bite = null; }
  },
  up_rabbit(e, dt) {
    const R = T.rabbit, p = e.pos, young = .5 + .5 * e.grow, m = Math.min(1, Math.hypot(e.move.x, e.move.z)), go = m > .05 && (!(e.munch > 0) || e.fear > 0); e.munch = Math.max(0, (e.munch || 0) - dt); const rate = e.dash ? 3.1 : 2.1;
    if (go || e.hopT > 0) { e.hopT = (e.hopT || 0) + dt * rate; if (e.hopT >= 1) e.hopT = go ? e.hopT - 1 : 0; } const airT = .62, inAir = e.hopT > 0 && e.hopT < airT, want = go && inAir ? (e.dash ? R.run : R.hop * (e.pace || 1)) * young * m / airT : 0; e.speed = lerp(e.speed || 0, want, damp(inAir ? 30 : 16, dt)); if (m > .05) e.yaw = turn(e.yaw, Math.atan2(e.move.x, e.move.z), damp(e.dash ? 9 : 7, dt));
    const ox = p.x, oz = p.z; e.vel.set(Math.sin(e.yaw) * e.speed, 0, Math.cos(e.yaw) * e.speed); p.x += e.vel.x * dt; p.z += e.vel.z * dt; this.W.block(p, 'mouse'); if (landH(p.x, p.z) < .004 && this.env.season !== 3) this.dry(p, ox, oz); const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
    e.leap01 = inAir ? e.hopT / airT : 0; const g = Math.max(landH(p.x, p.z), this.env.season === 3 ? 0 : -9); e.lift = inAir ? Math.sin(e.leap01 * Math.PI) * (e.dash ? .16 : .055) * young : 0; e.base = e.base === undefined || Math.abs(e.base - g) > .6 ? g : lerp(e.base, g, damp(22, dt)); p.y = e.base + e.lift; e.pitch = 0;
    e.sit = lerp(e.sit || 0, !go && !(e.munch > 0) && !e.hopT && Math.sin(e.t * .7) > .55 ? 1 : 0, damp(6, dt)); e.flat = lerp(e.flat || 0, e.dash && go ? 1 : 0, damp(9, dt)); e.chew = lerp(e.chew || 0, e.munch > 0 ? 1 : 0, damp(8, dt)); e.gaze = lerp(e.gaze || 0, go ? 0 : Math.sin(Math.floor(e.t * .6) * 2.1) * .5, damp(6, dt)); e.energy -= e.player ? dt * T.energyDrain * .75 : 0;
  },

  // ----- fox -----
  addFox(o = {}) { return this.add('fox', o.at || this.spread('fox', 1.3, 8, 15), { grow: 1, cool: rr(15, 40), timer: rr(0, 8), ...o }); },
  foxPrey(e) { const l = []; for (const q of this.list) if (FOX_PREY.includes(q.kind) && !q.gone && !q.staged && !this.hush(q, 14, true) && (q.player || this.count(q.kind) > Math.max(1, T.min[q.kind] - 2)) && !this.hidden(q) && this.foxReach(q, e)) { const d = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z); if (d < T.fox.sense) l.push([d * rr(.5, 1.5) * (T.hunt.likes[q.kind] || 1) * (q.kind === e.lastAte ? 1.8 : 1) * (q.kind === 'rabbit' ? .6 : 1), q]); } return l.sort((a, b) => a[0] - b[0])[0]?.[1] || null; },
  ai_fox(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = e.stalk = false; e.rest = 0; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 14) return this.remove(e); if (e.munch > 0 || e.leap) return;
    if (this.env.raining) { e.prey = e.eggs = null; e.rest = 1; return; }
    if (e.prey) {
      const q = e.prey; e.hunt = (e.hunt || 0) + dt; if (q.gone || this.hidden(q) || (q.player && q.safe) || e.hunt > 26 || (e.chase || 0) > 4.5 || !this.foxReach(q)) { e.prey = null; e.cool = 16; return; }
      const d = this.toward(e, q.pos), ran = q.fear > 0 || (q.player && q.vel.length() > 2); if (d < 1.9) { e.stalk = true; e.move.set(0, 0, 0); e.yaw = turn(e.yaw, Math.atan2(q.pos.x - e.pos.x, q.pos.z - e.pos.z), damp(7, dt)); if ((e.poise = (e.poise || 0) + dt) > .75) { e.poise = 0; if (!this.foxPounce(e, q)) { e.prey = null; e.cool = 8; } } return; } e.poise = 0; if (ran && d < 9) { e.dash = true; e.chase += dt; } else if (d < 6) e.stalk = true; else e.dash = d > 12; return;
    }
    if (this.raid(e, dt)) return; if (e.cool < 0 && Math.random() < .5 && (e.eggs = this.nearEggs(e, T.fox.sense))) { e.nap = false; return; }
    if (e.cool < 0) { e.prey = this.foxPrey(e); e.hunt = e.chase = 0; e.cool = 4; if (e.prey) return; }
    if (e.timer < 0 || (!e.goal && !e.nap)) { e.timer = rr(14, 30); e.nap = Math.random() < .25; e.goal = e.nap ? null : this.spread('fox', 1.2, .8, 13); if (e.goal) e.timer += Math.hypot(e.goal.x - e.pos.x, e.goal.z - e.pos.z) * .9; const b = !e.nap && this.nearBerry(e.pos, 9); if (b && Math.random() < .6) e.snack = b; } // it walks from place to place, and likes berries
    if (e.snack) { if (e.snack.dead > 0) e.snack = null; else { if (this.toward(e, e.snack.pos) < .4) { this.takeSeed(e, e.snack); e.munch = 2.5; e.snack = this.nearBerry(e.pos, 3); } return; } } if (e.nap) { e.rest = 1; return; } if (e.goal && this.toward(e, e.goal) < .5) { e.goal = null; e.nap = true; }
  },
  // leaps at the spot where the animal is now; one that has moved on gets away
  foxPounce(e, q, sure) { if (e.leap) return true; const fish = q.kind === 'bass'; if (!this.foxReach(q)) return false; const d = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z), dur = .38 + d * .09, to = q.pos.clone(); if (!q.player && !q.staged) { V.copy(q.vel).setY(0).multiplyScalar(dur * .85).clampLength(0, 1.1); to.add(V); } if (fish) for (let i = 0; i < 24 && landH(to.x, to.z) < .012; i++) to.lerp(e.pos, .12); else if (landH(to.x, to.z) < .01) to.copy(q.pos); /* it fishes from the bank, without getting wet */ to.y = landH(to.x, to.z); e.leap = { at: fish ? q.pos.clone() : null, t: 0, dur, from: e.pos.clone(), to, q, sure, h: .42 + d * .14 }; e.yaw = Math.atan2(to.x - e.pos.x, to.z - e.pos.z); e.vel.set(0, 0, 0); e.landed = null; this.on.strike?.(e); return true; },
  up_fox(e, dt) {
    const F = T.fox, p = e.pos, young = .55 + .45 * e.grow; e.munch = Math.max(0, (e.munch || 0) - dt); e.energy -= e.player ? dt * T.energyDrain * .6 : 0;
    if (e.leap) {
      const l = e.leap; l.t = Math.min(1, l.t + dt / l.dur); p.lerpVectors(l.from, l.to, l.t); p.y = lerp(l.from.y, l.to.y, l.t) + Math.sin(l.t * Math.PI) * l.h * young; e.air = lerp(e.air || 0, l.t < .85 ? 1 : .3, damp(16, dt)); e.tip = lerp(e.tip || 0, lerp(-.75, 1.0, l.t), damp(14, dt)); if (l.t < 1) return;
      e.leap = null; this.W.block(p); p.y = landH(p.x, p.z); const q = l.q, d = l.at ? q.pos.distanceTo(l.at) : Math.hypot(q.pos.x - p.x, q.pos.z - p.z); if (l.at) this.splash(l.at, 1); const hit = !this.hidden(q) && (q.player ? d < .2 : l.sure ? d < .95 : d < .95 && Math.random() < F.aiHit); this.witness(e);
      if (hit) { e.lastAte = q.kind; this.eat(e, q); if (q.gone) { e.munch = e.player ? 1.4 : 7; e.landed = 'hit'; e.prey = null; e.cool = F.aiRest; return; } } else if (!q.player) this.startle(q, e); e.landed = 'miss'; if (!e.player) { e.prey = null; e.cool = 20; } return;
    }
    e.air = lerp(e.air || 0, 0, damp(12, dt)); e.tip = lerp(e.tip || 0, 0, damp(12, dt)); const m = Math.min(1, Math.hypot(e.move.x, e.move.z)), sp = e.munch > 0 ? 0 : (e.dash ? F.run : e.stalk ? F.stalk * (.12 + 1.5 * Math.pow(.5 + .5 * Math.sin(e.t * 2.6), 1.6)) : F.trot * (e.player ? 1.25 : 1)) * young * m; e.speed = lerp(e.speed || 0, sp, damp(e.dash ? 4 : 6, dt)); if (m > .05 && sp) e.yaw = turn(e.yaw, Math.atan2(e.move.x, e.move.z), damp(6, dt));
    const ox = p.x, oz = p.z; e.vel.set(Math.sin(e.yaw) * e.speed, 0, Math.cos(e.yaw) * e.speed); p.x += e.vel.x * dt; p.z += e.vel.z * dt; this.W.block(p, this.thick(e)); if (landH(p.x, p.z) < .004 && this.env.season !== 3) { this.dry(p, ox, oz); if (!e.player) e.goal = null; } const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
    const floor = this.env.season === 3 ? 0 : -9, h = .28 * young, g = Math.max(landH(p.x, p.z), floor), f = Math.max(landH(p.x + Math.sin(e.yaw) * h, p.z + Math.cos(e.yaw) * h), floor), b = Math.max(landH(p.x - Math.sin(e.yaw) * h, p.z - Math.cos(e.yaw) * h), floor); p.y = lerp(p.y, g, damp(22, dt)); e.pitch = lerp(e.pitch, -Math.atan(clamp((f - b) / (2 * h), -.8, .8)), damp(9, dt));
    e.walk = (e.walk || 0) + e.speed * dt * (e.speed > 2.6 ? 4.6 : 9.5) / young; e.amp = lerp(e.amp || 0, Math.min(1, e.speed * 1.4), damp(9, dt)); e.gallop = lerp(e.gallop || 0, e.speed > 2.6 ? 1 : 0, damp(5, dt)); e.low = lerp(e.low || 0, e.stalk && !(e.munch > 0) ? 1 : 0, damp(e.stalk ? 4.5 : 7, dt)); e.wig = lerp(e.wig || 0, e.poise > .12 ? 1 : 0, damp(8, dt)); e.down = lerp(e.down || 0, e.rest && e.speed < .05 && !e.player ? 1 : 0, damp(2.5, dt)); e.curl = e.asleep && e.down > .9 ? lerp(e.curl || 0, 1, damp(1.2, dt)) : lerp(e.curl || 0, 0, damp(4, dt)); if (e.curl < .01) e.curl = 0; e.chew = lerp(e.chew || 0, e.munch > 0 ? 1 : 0, damp(7, dt)); e.gaze = lerp(e.gaze || 0, m > .05 ? 0 : Math.sin(Math.floor(e.t * .5) * 2.3) * .6, damp(5, dt));
    // animals nearby may hear it: a running fox easily, a stalking one rarely
    const loud = e.speed > 2 ? 1.5 : e.speed > 1 ? .5 : e.speed > .15 ? .1 : 0; if (loud) for (const q of this.list) if (FOX_PREY.includes(q.kind) && !q.player && !q.staged && !(q.fear > 0) && !this.hidden(q) && Math.abs(q.pos.x - p.x) < 4 && q.pos.distanceTo(p) < 4 && Math.random() < dt * loud) { q.fear = q.kind === 'frog' ? 3 : q.fear; this.startle(q, e); }
  },
  balanceMammals() {
    const l = this.of('rabbit'), mum = l.find(r => r.grow >= 1 && !r.player && !r.staged && !r.leaving && !(r.fear > 0)); if (this.env.season < 3 && mum && this.t > (this.layAt.rabbit ??= this.t + rr(20, 60)) && l.length < T.max.rabbit && !l.some(r => r.grow < .35)) { this.layAt.rabbit = this.t + rr(100, 170); this.family(mum, [0, 1].map(i => this.addRabbit({ grow: .04 + i * .05, home: mum.home })), mum.home); } for (const k of ['rabbit', 'fox']) { if (this.count(k) < T.min[k]) k === 'fox' ? this.addFox() : this.addRabbit({ grow: rr(.4, 1) }); const l = this.of(k).filter(e => !e.player && !e.staged && !e.fam && !(e.nurse > 0)), x = l.length - T.max[k]; if (x > 0) l.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; }); } },
};
