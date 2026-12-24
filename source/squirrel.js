// The fox squirrel: awake by day and all winter. It runs up trunks and along branches, leaps, eats acorns, seeds and berries,
// buries acorns in autumn and digs them up in winter, and sleeps and raises its young in a nest of leaves high in a tree.
import * as THREE from 'three';
import { seat, DREY } from './crooks.js';
import { patch, paint, fbm, C, clamp, lerp, smooth, rr, landH, EDGE } from './world.js';
import { loft, limb, ball, join, mesh } from './animals.js';
import { deal, smoother } from './lod.js';
import { T } from './tuning.js';

const damp = (k, dt) => 1 - Math.exp(-k * dt), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), X = new THREE.Vector3(), W3 = new THREE.Vector3(), o3 = new THREE.Object3D();
export const SQ_COATS = ['rusty', 'black'], SQ_STAND = .2;

// ---------- the model: 1 unit is about its body without the tail ----------
const K = {}, fur = () => K.fur ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }));
const bare = g => { g.deleteAttribute('uv'); return g; };
function geo(coat) {
  if (K[coat]) return K[coat]; const blk = coat === 'black';
  const back = (c, x, y, z) => { const a = fbm(x * 95 + 3, z * 60 + y * 80, 3), b = fbm(x * 140 + 20, z * 95 + y * 110, 2); if (blk) c.set('#1b1714').lerp(C('#0e0c0b'), smooth(.4, .7, a) * .7).lerp(C('#3a2a1c'), smooth(.55, .78, b) * .45); else c.set('#7c6547').lerp(C('#3b3024'), smooth(.4, .7, a) * .65).lerp(C('#b98d54'), smooth(.5, .75, b) * .6); };
  const coatF = (c, x, y, z) => { back(c, x, y, z); c.lerp(C(blk ? '#2c1d13' : '#c4702f'), smooth(-.02, -.09, y) * (blk ? .7 : .95)); }, rust = c => c.set(blk ? '#231a13' : '#bf6d2e');
  const body = loft([[-.37, .0, .001, .001, .001], [-.345, .01, .085, .09, .085], [-.23, .035, .15, .165, .145], [-.05, .045, .148, .155, .14], [.12, .025, .122, .124, .118], [.23, .045, .1, .102, .1], [.3, .065, .07, .07, .07], [.33, .06, .001, .001, .001]], 50, 26, coatF);
  const face = (c, x, y, z) => { back(c, x, y + .06, z); c.lerp(C(blk ? '#1a1512' : '#c57836'), smooth(.02, -.02, y - smooth(.0, .12, z) * .02) * .9); c.lerp(C(blk ? '#2c241d' : '#d9a566'), smooth(.034, .024, Math.hypot(Math.abs(x) - .077, (y - .04) * 1.1, (z - .055) * .8)) * .9); if (blk) c.lerp(C('#e4ddd0'), smooth(.1, .125, z)); };
  const hair = (s, a) => paint(bare(new THREE.ConeGeometry(.0018, .13, 3, 1, true).translate(0, .065, 0).rotateX(1.571 + a * .6).rotateY(s * (1.15 + a * .4)).translate(s * .035, -.018, .12)), c => c.set(blk ? '#8a8178' : '#2a2018'));
  const head = join([loft([[-.1, 0, .001, .001, .001], [-.07, .005, .08, .08, .072], [.015, .02, .1, .094, .084], [.08, .004, .08, .068, .066], [.125, -.012, .052, .044, .046], [.155, -.02, .026, .023, .024], [.163, -.02, .001, .001, .001]], 36, 24, face), ball(0, -.01, .158, .0145, '#2a1a14'),
    ...[-1, 1].flatMap(s => [ball(s * .078, .04, .056, .0225, '#0c0705', 1, 1, 1, 12, 9), ball(s * .0945, .048, .065, .0045, '#ffffff', 1, 1, 1, 6, 5), hair(s, -.3), hair(s, 0), hair(s, .3)])]);
  const ear = loft([[0, 0, .034, .018, .014], [.03, 0, .04, .012, .011], [.062, .002, .031, .008, .007], [.082, .003, .001, .001, .001]], 14, 14, (c, x, y, z) => { c.set(blk ? '#efe9dd' : '#c57836'); if (y < -.001) c.lerp(C(blk ? '#cdbfae' : '#e2b184'), smooth(.024, .012, Math.abs(x)) * .8); });
  const toes = (z, y, r) => [-.45, -.15, .15, .45].map(a => limb(.045, r, r * .45, rust).rotateY(a).translate(Math.sin(a) * .012, y, z));
  const hind = join([paint(ball(0, .0, .03, .105, '#ffffff', .6, 1.05, 1.12, 16, 12), (c, x, y, z) => coatF(c, x, y + .03, z - .2)), limb(.1, .042, .028, rust).rotateX(2.25).translate(0, -.055, .01), limb(.13, .026, .02, rust).translate(0, -.138, -.05), ...toes(.085, -.142, .0095)]);
  const fore = join([limb(.135, .038, .022, (c, x, y, z) => coatF(c, x, .05 - z * .5, z)).rotateX(1.571), ...toes(.0, -.142, .0085), ball(0, -.139, .004, .021, blk ? '#231a13' : '#bf6d2e', .9, .6, 1.2, 10, 8)]);
  // the tail in five pieces, thick with long hair, the rim brighter than the heart
  let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, fluff = (c, r) => c.set(blk ? '#191410' : '#3a2a1d').lerp(C(blk ? '#3a2819' : '#d0752f'), r);
  const tail = [[.05, .115], [.115, .15], [.15, .165], [.165, .15], [.15, .05]].map(([a, b], i) => {
    const L = .2, l = [loft([[-L - .07, 0, .001, .001, .001], [-L - .03, 0, b * .42, b * .32, b * .32], [-L * .5, 0, (a + b) * .3, (a + b) * .22, (a + b) * .22], [.03, 0, a * .42, a * .32, a * .32], [.07, 0, .001, .001, .001]], 10, 12, (c, x, y, z) => fluff(c, .25 + .35 * fbm(x * 60, z * 30 + i * 9, 2)))];
    for (let k = 0; k < 170; k++) { const t = R(), w = lerp(a, b, t), an = R() * 6.283, h = .1 + R() * .07, far = R() * .15, g = bare(new THREE.ConeGeometry(.011, h, 3, 1, true).translate(0, h / 2, 0).rotateX(-1.571 + .22 + R() * .3).rotateZ(an - 1.571).translate(Math.cos(an) * w * (.35 + .3 * (k % 3) / 2), Math.sin(an) * w * (.28 + .2 * (k % 3) / 2), .03 - t * L * 1.15)); l.push(paint(g, (c, x, y) => fluff(c, clamp(Math.hypot(x, y) / w * .85 - .25 + far, 0, 1)))); }
    return join(l);
  });
  return K[coat] = { body, head, ear, hind, fore, tail };
}
const nutGeo = () => K.nut ||= join([paint(bare(new THREE.SphereGeometry(1, 9, 7).scale(.72, 1, .72)), (c, x, y) => c.set('#a8722f').lerp(C('#6f8a34'), smooth(.0, .9, y) * .25)), paint(bare(new THREE.SphereGeometry(.84, 9, 4, 0, 6.2832, 0, 1.35).scale(1, .72, 1).translate(0, .42, 0)), c => c.set('#5d4327')), paint(bare(new THREE.CylinderGeometry(.07, .09, .5, 5).translate(0, 1.2, 0)), c => c.set('#4a3520'))]);
const flick = t => Math.max(0, Math.sin(t * .9)) ** 12 * Math.sin(t * 26); // now and then it flicks its tail
export function makeSquirrel(coat) {
  const q = geo(coat), m = fur(), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), hind = [], fore = [], tail = []; root.add(body); body.add(mesh(q.body, m), head); head.position.set(0, .105, .3); head.rotation.order = 'YXZ'; head.add(mesh(q.head, m));
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .055, .09, -.015); e.rotation.set(-1.35, 0, s * -.3); e.add(mesh(q.ear, m)); head.add(e); const h = new THREE.Group(); h.position.set(s * .1, -.035, -.2); h.add(mesh(q.hind, m)); body.add(h); hind.push([s, h]); const f = new THREE.Group(); f.position.set(s * .068, -.045, .17); f.add(mesh(q.fore, m)); body.add(f); fore.push([s, f]); }
  let at = body; q.tail.forEach((g, i) => { const t = new THREE.Group(); t.rotation.order = 'YXZ'; t.position.set(0, i ? 0 : .04, i ? -.2 : -.34); t.add(mesh(g, m)); at.add(t); tail.push(t); at = t; });
  const nut = new THREE.Group(); nut.scale.setScalar(.034); nut.position.set(0, -.045, .17); nut.rotation.x = 1.2; nut.add(mesh(nutGeo(), m)); head.add(nut);
  return { root, pose({ hop, amp, sit, eat, dig, splay, look, tick, hold, curl, air }) {
    const up = hop > 0 ? Math.sin(hop * Math.PI) : 0, lean = hop > 0 ? -Math.cos(hop * Math.PI) * .3 * amp : 0, stand = sit * (1 - dig); body.rotation.x = lean - stand * .95 + dig * .22 + curl * .2; body.position.set(0, stand * .055 - splay * .045 - curl * .07 - dig * .02, -stand * .1);
    head.rotation.set(stand * .8 - lean * .6 + dig * (.5 + Math.sin(tick * 19) * .08) + eat * .22 + (eat ? Math.sin(tick * 24) * .035 : 0) + curl * .5, look * (1 - dig), 0); head.position.y = .105 - dig * .05; nut.visible = !!hold;
    for (const [s, h] of hind) { h.rotation.x = up * 1.45 * amp + stand * .95 + air * 1.2; h.rotation.z = s * (splay * .55 + air * .4); }
    for (const [s, f] of fore) { f.rotation.x = -up * 1.25 * amp - air * 1.5 + eat * stand * (-1.35 + Math.sin(tick * 24 + s) * .05) + stand * (1 - eat) * .5 - dig * (.7 + Math.sin(tick * 23 + s * 1.6) * .55); f.rotation.z = s * (splay * .6 + air * .45) - eat * stand * s * .3; }
    // running, the tail streams behind in a wave; sitting, it stands up against the back and curls over at the tip
    const run = Math.min(1, amp * (hop > 0 ? 1 : 0) + air), w = Math.sin(tick * 3.1) * .05, S = [1.75, .3, .1, -.45, -.75];
    tail.forEach((t, i) => { const wave = Math.sin(hop * 6.283 - i * .9) * .2; t.rotation.x = lerp(lerp(i ? .12 : .35, S[i], Math.max(stand, .25 * (1 - run))), wave + (i ? 0 : .08), run) + w * (i + 1) * .5 + curl * (i ? .1 : -.4); t.rotation.y = curl * .62 + Math.sin(tick * 1.4 + i * .5) * .05 * (1 - run) + flick(tick) * (i > 1 ? .25 : 0); });
  } };
}

// ---------- the surface of a tree: every trunk and branch is a grid of N rings with rs points each ----------
const S1 = new THREE.Vector3(), S2 = new THREE.Vector3(), S3 = new THREE.Vector3(), S4 = new THREE.Vector3(), vert = (L, i, j, o) => o.fromArray(L.p, (i * (L.rs + 1) + ((j % L.rs) + L.rs) % L.rs) * 3);
export const heart = (L, t, o) => { if (!L.c) { L.c = new Float32Array((L.N + 1) * 3); for (let i = 0; i <= L.N; i++) { S4.set(0, 0, 0); for (let j = 0; j < L.rs; j++) S4.add(vert(L, i, j, S3)); S4.divideScalar(L.rs).toArray(L.c, i * 3); } } const f = clamp(t, 0, .99999) * L.N, i = Math.floor(f); return o.fromArray(L.c, i * 3).lerp(S3.fromArray(L.c, i * 3 + 3), f - i); };
// a place on it: p the point, n away from the wood, a along the branch, b around it, r how thick it is there
export function surf(L, t, v, o) {
  const f = clamp(t, 0, .99999) * L.N, i = Math.floor(f), k = f - i, g = (v - Math.floor(v)) * L.rs, j = Math.floor(g), m = g - j; for (const q of ['p', 'n', 'a', 'b', 'c']) o[q] ||= new THREE.Vector3();
  vert(L, i, j, S1).lerp(vert(L, i, j + 1, S3), m); vert(L, i + 1, j, S2).lerp(vert(L, i + 1, j + 1, S3), m); o.p.copy(S1).lerp(S2, k); o.a.copy(S2).sub(S1).normalize(); vert(L, i, j + 1, S3).sub(vert(L, i, j, S4)); o.b.copy(S3).normalize();
  heart(L, t, o.c); o.n.copy(o.p).sub(o.c); o.r = o.n.length(); o.n.addScaledVector(o.a, -o.n.dot(o.a)).normalize(); return o;
}
const A = {}, B = {}, SC = new THREE.Vector3(), SD = new THREE.Vector3();
const sideOf = (L, t, q) => { const i = clamp(Math.round(t * L.N), 0, L.N); heart(L, i / L.N, SC); SD.copy(q).sub(SC).normalize(); let b = 0, bd = -9; for (let j = 0; j < L.rs * 3; j++) { surf(L, i / L.N, j / L.rs / 3, B); const k = B.n.dot(SD); if (k > bd) { bd = k; b = j / L.rs / 3; } } return b; };
export const topOf = (L, t) => sideOf(L, t, heart(L, t, W3).add(UP).clone());
// where a branch comes out of what it grows on: how far along it that is, and on which side of the parent
function gate(L) {
  if (L.u0 !== undefined) return L; const P = L.parent, G = {}; surf(P, L.at, 0, G); const R = G.r * 1.04, c = new THREE.Vector3(); L.u0 = 0;
  for (let u = 0; u < .8; u += .02) { heart(L, u, c).sub(G.c); if (!P.depth) c.addScaledVector(G.a, -c.dot(G.a)); L.u0 = u; if (c.length() > R) break; } L.v0 = sideOf(P, L.at, heart(L, Math.max(.12, L.u0), c).clone()); return L;
}
const wrap = d => d - Math.round(d), chainOf = L => { const l = []; for (let q = L; q; q = q.parent) l.push(q); return l; }, TWIG = L => L.depth > 2 ? .8 : 1;

export const SquirrelLife = {
  // ----- things: acorns under the two oaks, buried ones, and the nests of leaves -----
  initSquirrels() {
    const oak = this.W.oak, near = this.W.trees.filter(t => !t.oak && Math.hypot(t.x, t.z) < 52).sort((a, b) => Math.hypot(a.x - oak.x, a.z - oak.z) - Math.hypot(b.x - oak.x, b.z - oak.z)); for (const o of this.W.oaks) o.r = 1.45; // from here on nobody walks into its broad foot
    this.acorns = Array.from({ length: 64 }, (_, i) => ({ nut: true, under: this.W.oaks[i % 2], pos: new THREE.Vector3(), dead: 1, y: 0, v: 0, yaw: rr(0, 6), fresh: true })); this.caches = [];
    const many = (g, n, cast) => { const o = new THREE.InstancedMesh(g, fur(), n); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; o.layers.set(1); this.scene.add(o); return o; };
    this.acornM = many(nutGeo(), 64, true); deal(this.scene, this.acornM, smoother(nutGeo(), 5), .022); this.digM = many(paint(bare(new THREE.SphereGeometry(1, 10, 6).scale(1, .24, 1)), (c, x, y, z) => c.set('#4a3524').lerp(C('#6d5036'), fbm(x * 5, z * 5 + y * 3, 2))), 40, false); this.digM.count = 0;
    // two nests in each oak, or in a tree nearby when an oak has no room, each in the crook where a branch leaves the trunk
    const crooks = (t, n) => t.spots.map(s => seat(t, s, DREY, true)).filter(Boolean).sort((a, b) => b.y - a.y).filter((s, i, l) => l.slice(0, i).every(q => Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) > 1.3)).slice(0, n), drey = c => { const L = c.on.L, at = Math.max(c.on.t, gate(L).u0 + .06); const v = topOf(L, at); surf(L, at, v, A); return { on: { L, t: at, v }, foot: A.p.clone(), tree: c.of, spot: c, x: c.cx, y: c.mid, z: c.cz }; };
    { const [a, b] = this.W.oaks.map(o => crooks(o, 2).map(drey)); this.dreys = [a[0], b[0], a[1], b[1]].filter(Boolean); } for (const t of near) if (this.dreys.length < 4) this.dreys.push(...crooks(t, 1).map(drey)); const taken = s => this.dreys.some(d => d.spot.spot === s); for (const q of this.dreys) this.scene.add(dreyMesh(q)); for (const t of this.W.trees) t.spots = t.spots.filter(s => !taken(s)); this.treeSpots = this.treeSpots?.filter(s => !taken(s)); this.hawkSpots = this.hawkSpots?.filter(s => !taken(s)); // hawks don't sit in a nest of leaves
    for (let i = 0; i < T.start.squirrel; i++) this.addSquirrel({ grow: 1, coat: SQ_COATS[i === 1 ? 1 : 0], home: this.dreys[i % this.dreys.length] }); this.settleSquirrels(this.env.season);
  },
  underOak(p, o = this.W.oak) { for (let i = 0; i < 30; i++) { const a = rr(0, 6.283), d = lerp(o.r + .3, o.crown * .95, Math.sqrt(Math.random())), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (landH(x, z) > .03 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .05)) return p.set(x, landH(x, z), z); } return p.set(o.x + 2.5, landH(o.x + 2.5, o.z), o.z); },
  settleSquirrels(s) { if (!this.acorns) return; for (const a of this.acorns) { a.fresh = true; if (s === 2) { a.dead = Math.random() < .55 ? 0 : rr(2, 60); this.underOak(a.pos, a.under); a.y = a.v = 0; } else a.dead = 1; } if (s === 3) while (this.caches.length < 22) this.buryAt(this.underOak(V, this.W.oaks[this.caches.length % 2])); if (s < 2) this.caches.length = 0; this.digM.fresh = true; },
  buryAt(p, mine) { const c = { pos: new THREE.Vector3(p.x, landH(p.x, p.z), p.z), mine: !!mine, dead: 0 }; this.caches.push(c); if (this.caches.length > 40) this.caches.splice(Math.max(0, this.caches.findIndex(q => !q.mine)), 1); this.digM.fresh = true; return c; },
  stepSquirrels(dt) {
    let ch = false; this.acorns.forEach((a, i) => { // in autumn they drop from the crown, bounce once and lie there
      if (this.env.season === 2 && a.dead > 0 && (a.dead -= dt) <= 0) { this.underOak(a.pos, a.under); a.y = rr(4, 9); a.v = 0; a.fresh = true; } if (a.y > 0) { a.v -= 9.81 * dt; a.y += a.v * dt; if (a.y <= 0) { if (a.v < -2) { a.y = .001; a.v *= -.14; } else a.y = 0; } a.fresh = true; }
      if (!a.fresh) return; a.fresh = false; ch = true; o3.position.copy(a.pos); o3.position.y += a.y + .011; if (a.dead > 0) o3.position.y = -99; o3.rotation.set(1.45, a.yaw, a.y > .01 ? a.y * 7 : 0); o3.scale.setScalar(.013); o3.updateMatrix(); this.acornM.setMatrixAt(i, o3.matrix); }); if (ch) this.acornM.instanceMatrix.needsUpdate = true;
    if (this.digM.fresh) { this.digM.fresh = false; this.caches = this.caches.filter(c => !(c.dead > 0)); this.digM.count = this.caches.length; this.caches.forEach((c, i) => { o3.position.copy(c.pos); o3.rotation.set(0, i * 2.4, 0); o3.scale.setScalar(.055 + (i % 3) * .008); o3.updateMatrix(); this.digM.setMatrixAt(i, o3.matrix); }); this.digM.instanceMatrix.needsUpdate = true; }
  },
  nearAcorn(p, r) { let b = null, bd = r; for (const a of this.acorns) if (a.dead <= 0 && a.y === 0) { const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z); if (d < bd) { bd = d; b = a; } } return b; },
  nearDrey(p) { let b = null, bd = 1e9; for (const q of this.dreys) { const d = Math.min(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), q.foot.distanceTo(p)); /* in the nest, or on the branch beside it */ if (d < bd) { bd = d; b = q; } } return { drey: b, d: bd }; },
  // a duck or a mouse eats an acorn where it lies
  eatAcorn(e, a) { a.dead = rr(20, 50); a.fresh = true; this.gain(e, 'acorn'); e.munch = e.player ? 1.6 : e.kind === 'mouse' ? rr(5, 9) : rr(2.5, 4.5); this.on.gnat?.(e); },
  // picks up an acorn: to eat it, or to carry it off and bury it
  takeAcorn(e, a, keep) { a.dead = rr(20, 50); a.fresh = true; e.hold = true; if (keep) { e.carry = true; return; } this.gain(e, 'acorn'); e.munch = e.player ? 1.8 : rr(5, 8); this.on.gnat?.(e); },
  digUp(e, c) { c.dead = 1; this.digM.fresh = true; e.dig = 0; e.hold = true; this.gain(e, 'acorn'); e.munch = e.player ? 1.8 : rr(5, 8); this.on.gnat?.(e); },
  buryIt(e) { e.hold = e.carry = false; e.dig = 0; this.buryAt(W3.copy(e.pos).addScaledVector(e.f, .16), e.player); },
  burySpot(e) { for (let i = 0; i < 30; i++) { const a = rr(0, 6.283), d = rr(2.5, 6), x = e.pos.x + Math.cos(a) * d, z = e.pos.z + Math.sin(a) * d; if (landH(x, z) > .05 && Math.hypot(x, z) < EDGE - 3 && this.W.trees.every(t => Math.hypot(t.x - x, t.z - z) > t.r + .5) && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .2)) return new THREE.Vector3(x, landH(x, z), z); } return e.pos.clone(); },

  addSquirrel(o = {}) { const n = h => this.of('squirrel').filter(q => q.home === h).length, h = o.home || [...this.dreys].sort((a, b) => n(a) - n(b))[0]; return this.add('squirrel', new THREE.Vector3(h.x, h.y, h.z), { grow: 1, coat: Math.random() < .3 ? 'black' : 'rusty', home: h, n: new THREE.Vector3(0, 1, 0), f: new THREE.Vector3(0, 0, 1), on: { ...h.on }, timer: rr(0, 5), ...o }); },
  // the nearest limb under a ray, to click on
  limbAt(o, d, max = 18) { let b = null, bd = max; for (const t of this.W.trees) { if (Math.hypot(t.x - o.x, t.z - o.z) > max + 6) continue; for (const L of t.limbs) for (let i = 1; i < L.N * TWIG(L); i++) { heart(L, i / L.N, V).sub(o); const k = V.dot(d); if (k < .3 || k > bd) continue; if (V.addScaledVector(d, -k).length() < L.rad * lerp(1, .55, i / L.N) + .05 + k * .012) { bd = k; b = { L, t: i / L.N }; } } } if (!b) return null; surf(b.L, b.t, topOf(b.L, b.t), A); return { x: A.p.x, y: A.p.y, z: A.p.z, on: b }; },

  // ----- getting about -----
  // keeps the picture smooth when it changes from one surface to another
  sqEase(e, was) { (e.off ||= new THREE.Vector3()).copy(was).sub(e.pos); if (e.off.length() > 1.2) e.off.setLength(1.2); },
  sqPut(e, L, t, v) { const was = e.pos.clone(); e.on = { L, t, v }; surf(L, t, v, A); e.pos.copy(A.p); this.sqEase(e, was); },
  sqMount(e, tree) { const L = tree.limbs[0], g = landH(e.pos.x, e.pos.z); let t = .01; for (; t < .2; t += .01) if (heart(L, t, X).y > g + .3) break; e.munch = 0; this.sqPut(e, L, t, sideOf(L, t, new THREE.Vector3(e.pos.x, X.y, e.pos.z))); e.f.copy(UP); },
  sqDismount(e) { const c = e.on.L.tree, was = e.pos.clone(), a = Math.atan2(e.pos.x - c.x, e.pos.z - c.z); e.on = null; e.pos.set(c.x + Math.sin(a) * (c.r + .1), 0, c.z + Math.cos(a) * (c.r + .1)); e.pos.y = landH(e.pos.x, e.pos.z); e.base = e.pos.y; e.yaw = a; e.speed = .5; e.hopT = 0; this.sqEase(e, was); },
  intoKid(e, k) { gate(k); const t = Math.min(.9, k.u0 + .05); this.sqPut(e, k, t, sideOf(k, t, e.pos.clone())); },
  intoParent(e, up) { const k = gate(e.on.L), P = k.parent, d = (k.rad * 1.2 + .09) / P.len, t = clamp(k.at + (up && k.at < .96 ? d : -d), .02, .99); surf(P, t, k.v0, A); const side = wrap(sideOf(P, t, e.pos.clone()) - k.v0) < 0 ? -1 : 1; this.sqPut(e, P, t, P.depth ? topOf(P, t) : k.v0 + (up && k.at < .96 ? side * (k.rad * 1.45 + .14) / (6.283 * A.r) : 0)); }, // coming back to the trunk it steps past the branch, not into it again
  // one step of the way through a tree to a place on it, or down to the ground (to = null); true once it is there
  treeGo(e, to) {
    const o = e.on, L = o.L; surf(L, o.t, o.v, A); const round = A.r * 6.283; let a = 0, b = 0, want = null;
    if (!to) { a = -1; e.goUp = false; }
    else if (L === to.L) { const d = (to.t - o.t) * L.len; if (Math.abs(d) < .07) { e.ab = null; return true; } a = clamp(d * 4, -1, 1); }
    else {
      const ch = chainOf(to.L), k = L.kids.find(q => ch.includes(q));
      if (k) { gate(k); const d = (k.at - o.t) * L.len, dv = wrap(k.v0 - o.v) * round; if (Math.abs(d) < k.rad + .22 && (L.depth || Math.abs(dv) < k.rad + .3)) { this.intoKid(e, k); return false; } a = clamp(d * 3, -1, 1); b = L.depth ? 0 : clamp(dv * 2, -1, 1) * smooth(3, .8, Math.abs(d)); want = k; }
      else { a = -1; const s = L.parent && L.parent.kids.find(q => ch.includes(q)); e.goUp = !!s && s.at >= L.at; }
    }
    if (!L.depth) for (const k of L.kids) if (k !== want) { gate(k); const d = (k.at - o.t) * L.len, dv = wrap(o.v - k.v0) * round, w = k.rad * 1.3 + .12; if (d * a > 0 && Math.abs(d) < w + .5 && Math.abs(dv) < w) { b += (dv < 0 ? -1 : 1) * 1.4; a *= .5; } } // round the foot of a branch that is not on the way
    const l = Math.max(1, Math.hypot(a, b)); e.ab = [a / l, b / l]; return false;
  },
  // anywhere: to a place in a tree {L, t}, or to a spot on the ground {x, z}; true once there
  sqGo(e, to, reach = .1) {
    if (e.fling) return false; const L = to.L;
    if (e.on) { if (L && e.on.L.tree === L.tree) return this.treeGo(e, to); this.treeGo(e, null); return false; }
    const c = L ? L.tree : to, d = this.toward(e, c); if (L ? d < c.r + .34 : d < reach) { if (L) this.sqMount(e, c); return !L; } this.roundTrees(e, L && c, d); return false;
  },
  // a trunk in the way: run past it, on the shorter side
  roundTrees(e, goal, d) { const p = e.pos, mx = e.move.x, mz = e.move.z; for (const t of this.W.trees) { if (t === goal) continue; const x = t.x - p.x, z = t.z - p.z, on = x * mx + z * mz, R = t.r + .3; if (on < 0 || on > Math.min(d, 5)) continue; const off = x * mz - z * mx; if (Math.abs(off) > R) continue; const q = Math.hypot(x, z), a = Math.asin(clamp(R / q, 0, 1)) + .1, s = off > 0 ? -1 : 1, b = Math.atan2(x, z) + s * a; e.move.set(Math.sin(b), 0, Math.cos(b)); return; } },
  // through the air to another branch, a trunk or the ground: a true arc, 9.81 m/s2
  sqFling(e, to, on) { const from = e.pos.clone(), flat = Math.hypot(to.x - from.x, to.z - from.z), dy = to.y - from.y; let dur = Math.max(.26, flat / T.squirrel.leap); if (dy < -.6) dur = Math.max(dur, (1.1 + Math.sqrt(1.21 - 19.62 * dy)) / 9.81); e.fling = { t: 0, dur, from, v: new THREE.Vector3((to.x - from.x) / dur, dy / dur + 4.905 * dur, (to.z - from.z) / dur), on }; e.on = null; e.ab = null; e.munch = 0; e.off?.set(0, 0, 0); },
  // the best thing to land on in that direction
  leapSpot(e, d, far = 3.4) { let b = null, bs = 1e9; const p = e.pos, f = Math.hypot(d.x, d.z) || 1, dx = d.x / f, dz = d.z / f; for (const t of this.W.trees) { if (Math.hypot(t.x - p.x, t.z - p.z) > t.crown + 9) continue; for (const L of t.limbs) if (!e.on || L !== e.on.L) for (let i = 1; i < L.N * TWIG(L); i++) { heart(L, i / L.N, V2); const x = V2.x - p.x, y = V2.y - p.y, z = V2.z - p.z, q = Math.hypot(x, z); if (q < .6 || q > far || y > .7 || y < -2.6) continue; const c = (x * dx + z * dz) / q; if (c < .72) continue; const s = q * .4 + (1 - c) * 6 + Math.abs(y) * .35; if (s < bs) { bs = s; b = { L, t: i / L.N }; } } } if (!b) return null; b.v = topOf(b.L, b.t); surf(b.L, b.t, b.v, A); b.p = A.p.clone(); return b; },
  sqLeap(e, d) {
    if (e.fling || e.leapRest > 0) return; const l = Math.hypot(d.x, d.z) || 1, ux = d.x / l, uz = d.z / l;
    if (!e.on) { const t = this.W.trees.find(t => { const x = t.x - e.pos.x, z = t.z - e.pos.z, q = Math.hypot(x, z); return q < t.r + 1.3 && (x * ux + z * uz) / q > .5; }); if (!t) return this.jumpUp(e); const L = t.limbs[0]; let k = .01; for (; k < .3; k += .01) if (heart(L, k, X).y > e.pos.y + .9) break; const v = sideOf(L, k, new THREE.Vector3(e.pos.x, X.y, e.pos.z)); surf(L, k, v, A); return this.sqFling(e, A.p.clone(), { L, t: k, v }); } // from the ground straight up onto the trunk
    const b = this.leapSpot(e, d); if (b) return this.sqFling(e, b.p, b); const n = e.n, h = e.pos.y - landH(e.pos.x, e.pos.z), q = 1.3 + Math.min(2.2, h * .25), p = new THREE.Vector3(e.pos.x + (ux + n.x * .6) * q, 0, e.pos.z + (uz + n.z * .6) * q); if (landH(p.x, p.z) < .03) return;
    for (const s of this.W.trees) { const r = Math.hypot(p.x - s.x, p.z - s.z); if (r < s.r + .25) { p.x = s.x + (p.x - s.x) / r * (s.r + .3); p.z = s.z + (p.z - s.z) / r * (s.r + .3); } } p.y = landH(p.x, p.z); this.sqFling(e, p, null); // nothing to catch: down to the ground, which does it no harm
  },

  up_squirrel(e, dt) {
    const Q = T.squirrel, p = e.pos, young = .55 + .45 * e.grow, L1 = (k, to, r) => { e[k] = lerp(e[k] || 0, to, damp(r, dt)); };
    e.munch = Math.max(0, (e.munch || 0) - dt); if (!(e.munch > 0) && e.hold && !e.carry) e.hold = false; e.leapRest = (e.leapRest || 0) - dt; e.off?.multiplyScalar(1 - damp(8, dt)); e.energy -= e.player ? dt * T.energyDrain * .75 : 0;
    L1('splay', e.on && e.n.y < .75 ? 1 : 0, 9); L1('airy', e.fling ? 1 : 0, 18); L1('chew', e.munch > 0 ? 1 : 0, 8); L1('digs', e.dig > 0 ? 1 : 0, 8); L1('ball', e.nested ? 1 : 0, 3); if (e.nurse > 0) { e.speed = e.leap01 = 0; return; }
    if (e.fling) {
      const l = e.fling; l.t = Math.min(l.dur, l.t + dt); p.copy(l.from).addScaledVector(l.v, l.t); p.y -= 4.905 * l.t * l.t; e.vel.set(l.v.x, l.v.y - 9.81 * l.t, l.v.z); X.copy(e.vel).normalize(); e.f.lerp(X, damp(14, dt)).normalize(); e.n.lerp(UP, damp(10, dt)).normalize(); e.yaw = Math.atan2(l.v.x, l.v.z); e.leap01 = 0; e.sit = 0;
      if (l.t >= l.dur) { e.fling = null; e.leapRest = .18; this.on.land?.(e); if (l.on) e.on = { L: l.on.L, t: l.on.t, v: l.on.v }; else { this.W.block(p, 'squirrel'); p.y = this.W.climb(p.x, p.z); e.base = p.y; e.speed = 1.2; } } return;
    }
    if (e.on) return this.sqTree(e, dt, young);
    // on the ground it bounds, like the rabbit, but low and quick
    const m = Math.min(1, Math.hypot(e.move.x, e.move.z)), go = m > .05 && (!(e.munch > 0) || e.fear > 0) && !(e.dig > 0); L1('speed', go ? (e.dash ? Q.run : Q.walk * (e.pace || 1)) * young * m : 0, e.dash ? 7 : 9); if (go) e.yaw = turn(e.yaw, Math.atan2(e.move.x, e.move.z), damp(e.dash ? 10 : 8, dt)); const ox = p.x, oz = p.z; e.vel.set(Math.sin(e.yaw) * e.speed, 0, Math.cos(e.yaw) * e.speed); p.x += e.vel.x * dt; p.z += e.vel.z * dt; this.W.block(p, 'squirrel');
    const lo = this.env.season === 3 ? 0 : -9, G = (x, z) => Math.max(this.W.climb(x, z), lo); if (landH(p.x, p.z) < .004 && lo) this.dry(p, ox, oz); const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; } this.gait(e, dt, 2.9 / young, e.dash ? 1 : .6); const g = G(p.x, p.z); e.lift = e.leap01 ? Math.sin(e.leap01 * Math.PI) * (e.dash ? .11 : .035) * young : 0; e.base = e.base === undefined || Math.abs(e.base - g) > .9 ? g : lerp(e.base, g, damp(18, dt)); p.y = e.base;
    const h = .1; e.n.lerp(V.set(-(G(p.x + h, p.z) - G(p.x - h, p.z)) / (2 * h), 1, -(G(p.x, p.z + h) - G(p.x, p.z - h)) / (2 * h)).normalize(), damp(10, dt)).normalize(); X.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)); X.addScaledVector(e.n, -X.dot(e.n)).normalize(); e.f.lerp(X, damp(13, dt)); this.square(e, X); L1('sit', !go && e.speed < .1 && !(e.dig > 0) && (e.munch > 0 || e.hold || Math.sin(e.t * .8) > .2) ? 1 : 0, 6);
  },
  square(e, or) { e.f.addScaledVector(e.n, -e.f.dot(e.n)); if (e.f.lengthSq() < .01) e.f.copy(or).addScaledVector(e.n, -or.dot(e.n)); e.f.normalize(); },
  // on a trunk or a branch
  sqTree(e, dt, young) {
    const Q = T.squirrel, o = e.on, L = o.L, p = e.pos; surf(L, o.t, o.v, A); const w = L.depth ? smooth(.8, .97, Math.abs(A.a.y)) : 1; let a = 0, b = 0; V.set(0, 0, 0);
    if (e.ab) [a, b] = e.ab; else if (e.steer) { const { f, s, fx, fz, rx, rz } = e.steer; V.set(fx * f * (1 - w) + rx * s, f * w, fz * f * (1 - w) + rz * s); a = V.dot(A.a); b = V.dot(A.b); if (L.depth && w < .5 && (f || s)) { b *= .25; if (Math.abs(a) < .5) a = Math.sign(a || 1) * .5; } } if (e.munch > 0 && !(e.fear > 0)) a = b = 0;
    if (L.depth && w < .6 && Math.hypot(a, b) > .05) b += clamp(A.b.y * 2.5, -.7, .7); /* on a branch it keeps to the top side */ const l = Math.hypot(a, b), mv = Math.min(1, l); if (l > 1) { a /= l; b /= l; }
    const sp = (e.dash ? Q.climbRun : Q.climb) * young; e.speed = lerp(e.speed || 0, mv > .05 ? sp * mv : 0, damp(9, dt)); if (mv > .05) { X.copy(A.a).multiplyScalar(a).addScaledVector(A.b, b).normalize(); if (X.dot(e.f) < -.95) X.addScaledVector(A.b, .5).normalize(); e.f.lerp(X, damp(9, dt)).normalize(); const k = e.speed * dt / Math.max(.2, mv); o.t += a * k / L.len; o.v += b * k / (6.283 * A.r); }
    this.gait(e, dt, 4.5 / young, e.dash ? .9 : .6); if (L.parent && a < -.05 && o.t < gate(L).u0 + .02) { this.intoParent(e, e.ab ? e.goUp : !e.wantDown); return; }
    if (!L.parent && a < 0) { surf(L, o.t, o.v, B); if (B.p.y < landH(B.p.x, B.p.z) + .27) { this.sqDismount(e); return; } }
    const top = L.kids.length ? .995 : TWIG(L); if (o.t > top) { o.t = top; if (!e.ab && a > .2 && L.kids.length) { let q = null, bd = -9; for (const k of L.kids) if (k.at > .9) { heart(k, .6, X); heart(k, 0, V2); X.sub(V2).normalize(); const d = X.dot(V) + X.y * .1; if (d > bd) { bd = d; q = k; } } if (q) { this.intoKid(e, q); return; } } }
    surf(L, o.t, o.v, A); if (!e.ab && mv > .05) for (const k of L.kids) { if (L.depth && k.at > .9) continue; gate(k); if (Math.abs(k.at - o.t) * L.len > k.rad * 1.3 + .1) continue; let hit = false; for (let u = k.u0; u < k.u0 + .3; u += .05) if (heart(k, u, X).distanceTo(A.p) < k.rad * .98 + .02) hit = true; if (hit) { this.intoKid(e, k); return; } } // run against a branch and you are on it
    V2.copy(p); p.copy(A.p); e.vel.copy(p).sub(V2).divideScalar(Math.max(dt, .001)).clampLength(0, 5); e.n.lerp(A.n, damp(11, dt)).normalize(); this.square(e, A.a); if (Math.hypot(e.f.x, e.f.z) > .35) e.yaw = Math.atan2(e.f.x, e.f.z); e.lift = e.leap01 ? Math.sin(e.leap01 * Math.PI) * .03 * young : 0;
    e.sit = lerp(e.sit || 0, mv < .05 && e.n.y > .6 && !e.nested ? 1 : 0, damp(5, dt)); e.ab = null; e.base = undefined;
  },
  gait(e, dt, rate, amp) { const go = e.speed > .12; if (go || e.hopT > 0) { e.hopT = (e.hopT || 0) + dt * Math.max(1.4, e.speed * rate * .42); if (e.hopT >= 1) e.hopT = go ? e.hopT % 1 : 0; } e.leap01 = e.hopT > 0 && e.hopT < .68 ? e.hopT / .68 : 0; e.amp = lerp(e.amp || 0, go ? amp : 0, damp(8, dt)); e.gaze = lerp(e.gaze || 0, go || e.munch > 0 ? 0 : Math.sin(Math.floor(e.t * .7) * 2.1) * .6, damp(6, dt)); },
  poseSquirrel(e, len) {
    const r = e.b.root, k = len / 1.72; r.scale.setScalar(k); X.crossVectors(e.n, e.f).normalize(); V.crossVectors(X, e.n); M4.makeBasis(X, e.n, V); r.quaternion.setFromRotationMatrix(M4); r.position.copy(e.pos).addScaledVector(e.n, SQ_STAND * k * (1 - .3 * (e.splay || 0)) + (e.lift || 0)); if (e.off) r.position.add(e.off); if (e.snug) r.position.copy(e.snug);
    e.b.pose({ hop: e.leap01 || 0, amp: e.amp || 0, sit: e.sit || 0, eat: e.chew || 0, dig: e.digs || 0, splay: e.splay || 0, look: e.gaze || 0, tick: e.t, hold: e.hold, curl: e.ball || 0, air: e.airy || 0 });
  },

  // ----- what a wild one does -----
  anyLimb(tree, deep = 2) { const l = tree.limbs.filter(l => l.depth === deep), L = l[Math.floor(Math.random() * l.length)]; return { L, t: rr(.35, .9) }; },
  closestTree(p) { return this.W.trees.reduce((b, t) => !b || Math.hypot(t.x - p.x, t.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? t : b, null); },
  ai_squirrel(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; e.steer = null; if (e.fling) return; const n = this.env; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 20) return this.remove(e);
    if (!e.on && !(e.fear > 0)) { const f = this.nearest(e.pos, 'fox', 8, q => (!q.stalk && q.speed > .3) || q.pos.distanceTo(e.pos) < 2) || this.nearest(e.pos, 'hawk', 12, q => q.diving && q.prey === e); if (f && Math.random() < dt * 4) this.spook(e); }
    if (e.fear > 0) { e.fear -= dt; e.dash = true; e.refuge ||= this.anyLimb(e.on ? e.on.L.tree : this.closestTree(e.pos), 1); if (this.sqGo(e, e.refuge)) e.dash = false; return; } e.refuge = null; // up the nearest tree, and wait there
    if (n.dark || n.raining || (n.season === 3 && (n.t < .1 || n.t > .52))) { e.plan = null; e.carry = e.hold = false; e.dig = 0; if (e.nested) return; e.dash = !n.dark; if (this.sqGo(e, e.home.on)) this.toNest(e); else if (!e.on && !e.fling && !this.inView?.(e.pos) && !this.inView?.(V.set(e.home.x, e.home.y, e.home.z))) { e.on = { ...e.home.on }; this.toNest(e); } return; } // in winter it only comes out in the middle of the day
    if (e.nested) { if (e.timer < 0) { e.nested = false; e.snug = null; } return; }
    if (e.munch > 0) return; let q = e.plan; if (!q || (q.t -= dt) < 0) { q = e.plan = this.squirrelPlan(e); e.dig = 0; }
    if (q.k === 'sit') { if (q.there || this.sqGo(e, q.to)) { q.there = true; if ((q.stay -= dt) < 0) e.plan = null; } else e.dash = !!q.fast; }
    else if (q.k === 'leap') { if (e.on?.L.tree !== q.from.L.tree) e.plan = null; /* it came down, or is in another tree by now */ else if (this.treeGo(e, q.from)) { this.sqFling(e, q.to.p, q.to); e.plan = { k: 'sit', to: { L: q.to.L, t: Math.min(.9, q.to.t + .1) }, stay: rr(3, 7), t: 20 }; } else e.dash = true; }
    else if (q.k === 'bury') { if (e.dig > 0 || this.sqGo(e, q.to, .15)) { e.move.set(0, 0, 0); e.dig = (e.dig || 0) + dt; if (e.dig > 2.6) { this.buryIt(e); e.plan = null; } } else e.dash = Math.sin(e.t * 1.3) > -.4; }
    else {
      const o = q.o; if (o.dead > 0) { e.plan = null; e.dig = 0; return; }
      if (e.dig > 0 || this.sqGo(e, o.pos, q.k === 'cache' ? .17 : .12)) {
        if (q.k === 'cache') { e.move.set(0, 0, 0); e.dig = (e.dig || 0) + dt; if (e.dig > 2.4) { this.digUp(e, o); e.plan = null; } }
        else if (q.k === 'acorn') { const keep = Math.random() < .6; this.takeAcorn(e, o, keep); e.plan = keep ? { k: 'bury', to: this.burySpot(e), t: 25 } : null; }
        else { this.takeSeed(e, o); e.munch = rr(2, 4); e.plan = null; }
      } else if (!e.on) { e.dash = Math.sin(e.t * 1.1) > .1; if (Math.sin(e.t * 1.7) < -.6) e.move.set(0, 0, 0); } // dash, stop, look about
    }
  },
  squirrelPlan(e) {
    const s = this.env.season, d = e.on ? 26 : 16, at = e.on ? { x: e.on.L.tree.x, z: e.on.L.tree.z } : e.pos, pick = l => l[Math.floor(Math.random() * l.length)]; if (e.carry && !e.on) return { k: 'bury', to: this.burySpot(e), t: 25 }; e.carry = false;
    if (Math.random() < (e.on ? .45 : .7)) {
      if (s === 2) { const l = this.acorns.filter(a => a.dead <= 0 && a.y === 0 && Math.hypot(a.pos.x - at.x, a.pos.z - at.z) < 34); if (l.length) return { k: 'acorn', o: pick(l), t: 60 }; }
      if (s === 3) { const c = this.caches.filter(c => !(c.dead > 0) && !c.mine && Math.hypot(c.pos.x - at.x, c.pos.z - at.z) < 40); if (c.length > 3) return { k: 'cache', o: pick(c), t: 70 }; }
      const b = this.nearBerry(at, d) || this.nearSeed(at, d); if (b && Math.random() < .8) return { k: 'seed', o: b, t: 60 };
    }
    const tree = e.on && Math.random() < .8 ? e.on.L.tree : Math.random() < .6 ? this.W.oaks[Math.random() < .5 ? 0 : 1] : e.home.tree; if (e.on && e.on.L.tree === tree && Math.random() < .55) for (let i = 0; i < 24; i++) { const from = this.anyLimb(tree, 2); surf(from.L, from.t, topOf(from.L, from.t), A); const q = A.p.clone(); heart(from.L, 1, X); heart(from.L, 0, V2); const to = this.leapSpot({ pos: q, on: { L: from.L } }, X.clone().sub(V2), 3); if (to) return { k: 'leap', from, to, t: 40 }; }
    return { k: 'sit', to: this.anyLimb(tree, Math.random() < .6 ? 2 : 1), stay: rr(5, 14), t: 70, fast: Math.random() < .5 };
  },
  spook(e) { e.fear = rr(7, 12); e.munch = 0; e.plan = null; e.carry = e.hold = false; e.dig = 0; e.nested = false; e.snug = null; },
  toNest(e) { e.nested = true; e.snug = new THREE.Vector3(e.home.x, e.home.y, e.home.z); e.timer = rr(4, 20); },
  // the young stay in the nest of leaves, heads over the rim
  squirrelKid(e) { const h = e.home, l = this.kidsOf(e.fam), i = Math.max(0, l.indexOf(e)), a = i * 2.2 + 1; e.on ||= { ...h.on }; e.f.set(Math.sin(a), 0, Math.cos(a)); e.n.set(0, 1, 0); e.pos.set(h.x, h.y, h.z); e.snug = new THREE.Vector3(h.x + Math.sin(a) * .13, h.y + .15 + Math.sin(e.t * .5 + i * 2) * .02, h.z + Math.cos(a) * .13); e.steer = e.ab = null; e.vel.set(0, 0, 0); },
  outOfNest(e) { e.snug = null; e.nested = false; e.on = { ...e.home.on }; e.plan = null; },
  litter(e, d, n) { this.family(e, Array.from({ length: n }, () => this.addSquirrel({ grow: .05, home: d, coat: Math.random() < .75 ? e.coat : SQ_COATS[Math.floor(Math.random() * 2)] })), { x: d.x, z: d.z, r: .4, drey: d }); },
  balanceSquirrels() {
    const l = this.of('squirrel'), s = this.env.season; if (l.length < T.min.squirrel) this.addSquirrel({ grow: rr(.6, 1) }); this.layAt.squirrel ??= this.t + rr(40, 110); if (s < 2 && this.t > this.layAt.squirrel && l.length < T.max.squirrel - 1) { const m = l.find(q => q.grow >= 1 && !q.player && !q.staged && !q.leaving && !(q.fear > 0)); if (m) { this.litter(m, m.home, 2); this.layAt.squirrel = this.t + rr(220, 340); } }
    const w = l.filter(q => !q.player && !q.staged && !(q.nurse > 0)), x = w.length - T.max.squirrel; if (x > 0) w.sort((a, b) => b.age - a.age).slice(0, x).forEach(q => { q.leaving = true; });
  },
};
// a ball of leaves and twigs, wedged where the branch forks
function dreyMesh(q) {
  let s = Math.abs(Math.round(q.x * 97 + q.z * 31)) % 9973 + 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, l = [paint(bare(new THREE.SphereGeometry(.2, 14, 10).scale(1.1, .8, 1.1)), c => c.set('#2b2014'))];
  for (let i = 0; i < 330; i++) { const u = R() * 2 - 1, a = R() * 6.283, k = Math.sqrt(1 - u * u), g = bare(new THREE.CircleGeometry(.04 + R() * .025, 5).scale(1.5, .8, 1).rotateZ(R() * 6).rotateX((R() - .5) * 1.1).rotateY((R() - .5) * 1.1)), n = new THREE.Vector3(k * Math.cos(a), u, k * Math.sin(a)); g.lookAt(n); g.translate(n.x * (.235 + R() * .03), n.y * (.175 + R() * .03), n.z * (.235 + R() * .03)); const c0 = ['#7a5a34', '#5d4427', '#8d6c3f', '#4a3a22', '#6b6a34'][Math.floor(R() * 5)]; l.push(paint(g, c => c.set(c0))); }
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, y = R() * .26 - .16; l.push(paint(bare(new THREE.CylinderGeometry(.004, .006, .34, 4).rotateZ(1.571 + R() * .7 - .35).rotateY(a).translate(Math.sin(a) * .22, y, Math.cos(a) * .22)), c => c.set('#3d2d1c'))); }
  const m = new THREE.Mesh(join(l), fur()); m.position.set(q.x, q.y, q.z); m.castShadow = m.receiveShadow = true; return m;
}
