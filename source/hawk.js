// The two big hunters of the air share one frame. The red-tailed hawk owns the day, the great horned owl the night.
// The hawk: watches from tall trees, soars in circles, and dives on what it sees. It stays all year.
import * as THREE from 'three';
import { patch, fbm, C, clamp, lerp, smooth, rr, landH, COVES, EDGE } from './world.js';
import { loft, limb, ball, join, mesh } from './animals.js';
import { sheet } from './bird.js';
import { T } from './tuning.js';
import { RAPTOR_PREY as PREY } from './pace.js';

const V = new THREE.Vector3(), MID = COVES.reduce((a, b) => a + b) / COVES.length, damp = (k, dt) => 1 - Math.exp(-k * dt);
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };
const K = {}, isBig = h => h.kind === 'hawk' || h.kind === 'owl' || h.kind === 'raven', RAVEN_PREY = ['mouse', 'lizard', 'frog', 'minnow'];
function geo(kind) {
  if (K[kind]) return K[kind]; const owl = kind === 'owl', raven = kind === 'raven', black = (c, x, y, z) => c.set('#15161b').lerp(C('#2b3350'), smooth(.45, .75, fbm(x * 26 + 3, z * 14 + y * 20, 2)) * .6).lerp(C('#33264a'), smooth(.55, .8, fbm(x * 20 + 40, z * 18, 2)) * .45), bars = (z, n) => smooth(.1, .75, Math.sin(z * n));
  const back = (c, x, y, z) => raven ? black(c, x, y, z) : owl ? c.set('#74604a').lerp(C('#2f261e'), smooth(.42, .6, fbm(x * 36 + 4, z * 30, 3))).lerp(C('#b39c7c'), smooth(.6, .7, fbm(x * 40 + 40, z * 34 + 9, 2)) * .6) : c.set('#5a3f2a').lerp(C('#33231a'), smooth(.4, .65, fbm(x * 30 + 4, z * 16, 2))).lerp(C('#b59a78'), smooth(.63, .72, fbm(x * 34 + 40, z * 30 + 9, 2)) * .7);
  const plumage = (c, x, y, z) => {
    const top = smooth(.0, .07, y - .25 * Math.max(0, z)); back(c, x, y, z); if (raven) return; if (owl) { const q = C('#d9c4a2').clone().lerp(C('#3c2c20'), bars(z + .02 * Math.sin(x * 40), 84) * .8).lerp(C('#b07a4a'), smooth(.5, .7, fbm(x * 20, z * 12 + 5, 2)) * .35); q.lerp(C('#f4eee2'), smooth(.17, .21, z) * smooth(.3, .26, z)); return c.lerp(q, 1 - top); } const b = C('#ece0cb').clone(), band = smooth(-.16, -.06, z) * smooth(.12, .04, z);
    b.lerp(C('#5b3c26'), smooth(.5, .6, fbm(x * 44 + 7, z * 9 + 3, 2)) * band); b.lerp(C('#b98254'), smooth(.12, .24, z) * .45); c.lerp(b, 1 - top);
  };
  const body = join([loft([[-.36, .02, .001, .001, .001], [-.3, .02, .06, .05, .05], [-.14, .01, .13, .11, .13], [.05, .02, .17, .14, .17], [.18, .05, .155, .13, .145], [.28, .095, .105, .1, .1], [.33, .115, .06, .06, .06], [.35, .12, .001, .001, .001]].map(q => owl ? [q[0], q[1], q[2] * 1.16, q[3] * 1.1, q[4] * 1.16] : q), 60, 32, plumage)]);
  const face = (c, x, y, z) => { // the round face: rusty discs with dark rims, white brows
    back(c, x, y + .2, z); const ex = Math.abs(x) - .062, ey = y - .022, d = Math.hypot(ex, ey * .95), front = smooth(.045, .075, z); c.lerp(C('#b8733d').clone().lerp(C('#8f7a62'), smooth(.02, .075, d)), front * smooth(.1, .088, d)); c.lerp(C('#15100c'), front * smooth(.014, .004, Math.abs(d - .09)) * smooth(-.02, .02, ex)); c.lerp(C('#efe8da'), front * smooth(.016, .006, Math.abs(y - .062 - ex * .55)) * smooth(.07, .03, Math.abs(ex + .012))); c.lerp(C('#f2ece0'), front * smooth(-.055, -.07, y)); };
  const head = raven ? join([loft([[-.1, -.015, .001, .001, .001], [-.08, -.01, .085, .08, .1], [.0, .012, .096, .085, .1], [.07, .02, .088, .078, .08], [.13, .014, .062, .055, .052], [.16, .008, .04, .038, .036], [.17, .006, .001, .001, .001]], 40, 26, black), loft([[.12, .012, .036, .04, .03], [.18, .01, .031, .038, .026], [.24, .002, .024, .031, .019], [.295, -.014, .014, .018, .011], [.325, -.034, .005, .006, .005], [.33, -.04, .001, .001, .001]], 26, 18, c => c.set('#1b1b1f')), ...[0, 1, 2, 3, 4].map(i => limb(.1, .02, .004, black).rotateX(1.1 + i * .08).translate((i - 2) * .025, -.07, .02 + (i % 2) * .02)), ...[-1, 1].flatMap(q => [ball(q * .078, .035, .085, .0155, '#1c0f08'), ball(q * .09, .041, .09, .0035, '#ffffff')])]) : owl ? join([loft([[-.12, -.005, .001, .001, .001], [-.1, 0, .095, .085, .09], [-.02, .018, .145, .122, .12], [.05, .02, .15, .124, .122], [.095, .016, .132, .108, .108], [.118, .012, .088, .07, .072], [.126, .01, .03, .025, .025], [.127, .01, .001, .001, .001]], 48, 40, face),
    loft([[.1, .004, .02, .02, .02], [.13, -.004, .018, .02, .016], [.152, -.022, .012, .016, .014], [.16, -.045, .005, .007, .009], [.161, -.06, .001, .001, .001]], 16, 14, c => c.set('#26221f')),
    ...[-1, 1].flatMap(q => [ball(q * .062, .024, .102, .032, '#f2b21c'), ball(q * .0655, .0245, .1185, .0195, '#050403'), ball(q * .0595, .032, .137, .0035, '#ffffff'), limb(.135, .03, .004, (c, x, y, z) => c.set('#3a2c20').lerp(C('#a8804f'), smooth(.012, .0, Math.abs(x)) * .7)).scale(1, .5, 1).rotateX(-1.2).rotateZ(q * -.42).translate(q * .082, .098, .03)])]) : join([loft([[-.09, -.01, .001, .001, .001], [-.07, -.005, .08, .075, .08], [.01, .015, .1, .09, .092], [.08, .022, .092, .084, .078], [.14, .018, .066, .06, .055], [.175, .008, .036, .034, .032], [.185, .006, .001, .001, .001]], 40, 26, (c, x, y, z) => { c.set('#6b4a30').lerp(C('#3a281b'), smooth(.4, .65, fbm(x * 50, z * 26 + y * 30, 2))); c.lerp(C('#d9c8ae'), smooth(-.02, -.06, y) * .8); c.lerp(C('#33221a'), smooth(.03, .0, Math.abs(y + .03 - z * .1)) * smooth(.05, .09, Math.abs(x)) * .8); }),
    loft([[.15, .008, .034, .034, .03], [.18, .008, .032, .032, .026], [.195, .006, .028, .029, .023]], 8, 18, c => c.set('#e0b43a')),
    loft([[.19, .006, .028, .029, .023], [.215, .0, .023, .025, .019], [.24, -.014, .015, .018, .016], [.253, -.034, .007, .01, .011], [.255, -.052, .001, .001, .001]], 18, 16, c => c.set('#2c2a2b')),
    ...[-1, 1].flatMap(s => [ball(s * .077, .035, .092, .02, '#8f5d20'), ball(s * .088, .035, .099, .0125, '#060403'), limb(.085, .014, .006, c => c.set('#3a281b')).rotateY(s * -.25).rotateX(.18).translate(s * .088, .064, .055)])]);
  const topT = (c, u, v, bar) => { if (raven) return black(c, u, v * .3, v * .6 + u).lerp(C('#07070a'), smooth(.6, 1, Math.abs(Math.sin(v * 22))) * .5); if (owl) return c.set('#7a6650').lerp(C('#33281f'), smooth(.35, .6, fbm(u * 14, v * 12, 3)) * .8).lerp(C('#2a2019'), bars(u, 30) * smooth(.4, .6, v) * .75).lerp(C('#b59d7b'), smooth(.62, .74, fbm(u * 18 + 30, v * 16, 2)) * .6); c.set('#5d422d').lerp(C('#38271c'), smooth(.25, .6, v) * .7); c.lerp(C('#a98e6c'), smooth(.85, 1, Math.sin(u * 34 + v * 3)) * smooth(.16, .3, v) * smooth(.62, .45, v) * .7); c.lerp(C('#241912'), smooth(.3, .9, Math.sin(v * bar)) * smooth(.45, .6, v) * .6); };
  const lowT = (c, u, v) => { if (raven) return c.set('#1a1b21').lerp(C('#2c2e38'), smooth(.4, .9, v) * .6); if (owl) return c.set('#dcc9a9').lerp(C('#5d4836'), bars(u, 30) * smooth(.35, .55, v) * .75).lerp(C('#a77a4e'), smooth(.4, .1, v) * .4); c.set('#e6dac6').lerp(C('#b48a64'), smooth(.45, .1, v) * .55); c.lerp(C('#77604b'), smooth(.4, .95, Math.sin(v * 46)) * smooth(.42, .55, v) * .5); c.lerp(C('#3a2a20'), smooth(.93, .97, v)); };
  const pair = (nu, nv, at, t, l) => [sheet(nu, nv, at, t), sheet(nu, nv, (u, v) => { const p = at(u, v); p[1] -= .003 + .02 * Math.sin(Math.min(1, v * 1.15) * Math.PI); return p; }, l)];
  const arm = join(pair(18, 10, (u, v) => { const lead = .1 + .05 * Math.sin(u * 2.6), ch = lerp(.46, .45, u) * (1 + .03 * Math.abs(Math.sin(u * 22)) * smooth(.6, 1, v)); return [u * .58, .05 * Math.sin(Math.min(1, v * 1.2) * 2.7) * (1 - .4 * u), lead - v * ch]; }, (c, u, v) => topT(c, u, v, 46), (c, u, v) => { lowT(c, u, v); if (!owl && !raven) c.lerp(C('#4b3222'), smooth(.15, .06, v) * smooth(.1, .3, u)); }));
  const palm = pair(12, 10, (u, v) => { const lead = .125 - .03 * u * u; return [u * .36, .03 * Math.sin(Math.min(1, v * 1.2) * 2.7) * (1 - .7 * u), lead - v * lerp(.45, .36, u)]; }, (c, u, v) => topT(c, u + 1, v, 46), lowT);
  const fingers = Array.from({ length: 6 }, (_, i) => { const k = i / 5, th = lerp(-.06, .95, k), L = lerp(owl ? .37 : .46, .3, k * k), bx = lerp(.3, .24, k), bz = lerp(.07, -.2, k); return pair(10, 3, (u, v) => { const w = .088 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 5))) * lerp(owl ? 1.12 : 1, owl ? 1 : .72, smooth(.3, .6, u)), q = (.5 - v) * w; return [bx + Math.cos(th) * u * L + Math.sin(th) * q, .004 * i + .07 * u * u, bz - Math.sin(th) * u * L + Math.cos(th) * q]; }, (c, u) => raven ? c.set('#121318') : owl ? c.set('#80694f').lerp(C('#2a2019'), bars(u, 24) * .85) : c.set('#4c3626').lerp(C('#1f1611'), smooth(.35, .8, u)), (c, u) => raven ? c.set('#23252d') : owl ? c.set('#d8c6a8').lerp(C('#54412f'), bars(u, 24) * .8) : c.set('#d9ccb6').lerp(C('#2a1f18'), smooth(.45, .75, u))); }).flat();
  const tailAt = (u, v) => { const q = v * 2 - 1; return [q * lerp(.05, .17, u), -.025 * q * q, -u * (raven ? .48 : owl ? .31 : .43) * (1 - (raven ? .36 : .07) * q * q)]; };
  const tail = join(pair(16, 12, tailAt, (c, u, v) => { if (raven) return black(c, u, v * .2, u); if (owl) return c.set('#8a7256').lerp(C('#2e231a'), bars(u, 27) * .85); c.set('#b4542a').lerp(C('#8d3c1c'), smooth(.4, 1, Math.abs(Math.sin((v * 2 - 1) * 9))) * .5); c.lerp(C('#5a3f2a'), smooth(.18, .05, u)); c.lerp(C('#24170f'), smooth(.022, .008, Math.abs(u - .9))); c.lerp(C('#ecd9c0'), smooth(.965, .985, u)); }, (c, u) => { if (raven) return c.set('#1d1e25'); if (owl) return c.set('#d9c6a6').lerp(C('#5a4634'), bars(u, 27) * .7); c.set('#e2b99c'); c.lerp(C('#7a5844'), smooth(.02, .008, Math.abs(u - .9)) * .6); }));
  const yel = c => c.set(raven ? '#1a1a1d' : owl ? '#cdb48c' : '#d9b13c'), claw = c => c.set('#1a1715'), toes = [[-.5, .105], [0, .12], [.5, .105], [3.14, .08]];
  const foot = join([limb(.17, .068, .032, (c, x, y, z) => raven ? black(c, x, y, z) : c.set('#e3d3ba').lerp(C('#8a5f3d'), smooth(.4, .9, Math.sin(z * 90)) * .5)), limb(.17, owl ? .032 : .019, owl ? .026 : .016, yel).translate(0, 0, .14), ...toes.flatMap(([a, l]) => [limb(l, owl ? .02 : .015, owl ? .014 : .011, yel).rotateX(-1.5).rotateZ(a).translate(0, 0, .31), limb(.045, .009, .002, claw).rotateX(-.7).translate(0, l, 0).rotateZ(a).translate(0, 0, .305)])]);
  return K[kind] = { body, head, arm, hand: join([...palm, ...fingers]), tail, foot };
}
export const HAWK_STAND = .43;
export function makeRaptor(kind) {
  const q = geo(kind), lean = kind === 'owl' ? 1.12 : kind === 'raven' ? .5 : .88, root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group(), wings = [], legs = [];
  q.feather ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'raven' ? .38 : .8, side: THREE.DoubleSide })); q.leg ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }));
  root.add(body); body.add(mesh(q.body, q.feather), head, tail); head.position.set(0, .115, .3); head.rotation.order = 'XYZ'; head.add(mesh(q.head, q.feather)); tail.position.set(0, .03, -.29); tail.add(mesh(q.tail, q.feather));
  for (const s of [-1, 1]) {
    const side = new THREE.Group(), a = new THREE.Group(), h = new THREE.Group(); side.scale.x = s; side.position.set(s * .1, .09, .13); a.rotation.order = h.rotation.order = 'YZX'; h.position.set(.565, .004, 0); h.add(mesh(q.hand, q.feather)); a.add(mesh(q.arm, q.feather), h); side.add(a); body.add(side); wings.push([a, h]);
    const l = new THREE.Group(); l.position.set(s * .075, -.06, -.02); l.add(mesh(q.foot, q.leg)); root.add(l); legs.push(l);
  }
  const parts = []; root.traverse(o => { if (o.isMesh) parts.push(o); }); let near = true;
  // open 0 = folded and upright, 1 = flying; sweep pulls the wings back for a dive; claw swings the feet forward
  return { root, far(d) { const n = d < 40; if (n !== near) { near = n; for (const o of parts) o.castShadow = n; } }, pose({ open, flap, lag, pitch, bank, sweep, claw, look, eat, step = 0, strut = 0, sit = 0 }) {
    const up = (1 - open) * (1 - eat) * lean * (1 - sit * .8); /* lying on the eggs it does not stand upright */ body.rotation.set(pitch - up + eat * .45, 0, bank); head.rotation.set(up * .95 - pitch * .55 + eat * .5, look, 0); tail.rotation.x = -(1 - open) * .12; tail.scale.x = lerp(.5, 1.25, open) * lerp(1, .55, sweep);
    for (const [a, h] of wings) { a.rotation.set(lerp(-1.5, .03, open), lerp(1.6, .02 - sweep * .35, open), lerp(.05, flap, open)); a.scale.set(lerp(.54, 1, open), 1, lerp(.62, 1, open)); h.rotation.set(0, lerp(0, sweep * 1.15, open), lerp(0, lag, open)); }
    body.position.y = Math.abs(Math.sin(step)) * strut * .02; body.rotation.y = Math.sin(step) * strut * .06; head.position.z = .3 + Math.cos(step * 2) * strut * .025; for (const [i, l] of legs.entries()) { l.rotation.x = lerp(1.57 + Math.sin(step + i * Math.PI) * strut * .5, lerp(3.05, .75, claw), open); l.scale.y = lerp(1, .22, open * (1 - claw)); } /* feet fold flat under the tail in flight */
  } };
}

export const HawkLife = {
  initHawks() {
    const c = { x: Math.cos(MID) * 14, z: Math.sin(MID) * 14 }; { const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); for (const t of this.W.trees) for (const p of t.spots) { ray.set(new THREE.Vector3(p.x, p.y + .4, p.z), down); ray.far = .8; const h = ray.intersectObject(t.wood, false)[0]; if (h) p.y = h.point.y; } } /* on the bark itself, not near it */ this.treeSpots = this.W.trees.flatMap(t => t.spots); this.hawkSpots = this.W.trees.filter(t => t.spots.length > 1).flatMap(t => t.spots).filter(p => Math.hypot(p.x - c.x, p.z - c.z) < 42 && p.y > 4).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)); this.hawkHome = c; const s = this.placeOf('seep')?.stand || []; this.hawkSpots.push(...s, ...s); // the dead tree at the seep: for sitting, not for nesting
    this.initCrooks(); for (const k of ['hawk', 'owl', 'raven']) for (let i = 0; i < T.start[k]; i++) this.addRaptor(k);
  },
  addHawk(o) { return this.addRaptor('hawk', o); }, addOwl(o) { return this.addRaptor('owl', o); },
  // a branch nobody else is sitting on
  roost(e) { const l = this.hawkSpots.filter(p => this.vacant(p, e)); return l[Math.floor(Math.random() * l.length)] || this.hawkSpots[0]; },
  vacant(p, e) { return !(p.way && this.nested(p, e, .8)) && !this.list.some(h => h !== e && !h.gone && isBig(h) && ((h.state === 'perch' && Math.hypot(h.pos.x - p.x, h.pos.y - p.y, h.pos.z - p.z) < .9) || h.plan === p)); },
  // the player wants this branch: whoever sits there flies off
  makeRoom(p, me) { for (const h of this.list) if (h !== me && !h.gone && !h.player && isBig(h)) { if (h.plan === p) h.plan = null; if (h.state === 'perch' && Math.hypot(h.pos.x - p.x, h.pos.y - p.y, h.pos.z - p.z) < .9) { h.prey = null; h.plan = this.roost(h); this.hawkUp(h); } } },
  addRaptor(kind, o = {}) { const p = o.at || this.roost(); return this.add(kind, new THREE.Vector3(p.x, p.y, p.z), { grow: 1, state: 'perch', timer: rr(3, 20), cool: rr(15, 50), open: 0, ...o }); },
  // where a hawk cannot get at an animal
  hidden(q) { if (q.kind === 'bass' || q.kind === 'minnow') return q.gone || this.fishSafe(q); return q.gone || q.hib || q.inLog || (q.kind === 'snake' && !!q.up) || !!q.climb || (q.kind === 'squirrel' && !!(q.on || q.fling || q.nurse > 0)) || (q.kind === 'duck' && (q.dive > 0 || q.state === 'fly')) || (q.kind === 'bat' && q.state === 'hang') || q.pos.y < -.05 || (q.kind === 'bird' && q.state !== 'ground') || (q.kind === 'frog' && q.state === 'swim' && q.pos.y < -.03) || this.cover(q.pos).d < (q.kind === 'rabbit' ? .2 : .12) || !!this.W.roofs?.some(r => q.pos.y < r.lo && Math.hypot(q.pos.x - r.x, q.pos.z - r.z) < r.r * .8); }, // (roofs: the boulders over the covered den)
  nearTree(p, e) { let b = null, bd = 1e9; for (const s of this.treeSpots) { if (e && !this.vacant(s, e)) continue; const d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (d < bd) { bd = d; b = s; } } return { at: b, d: bd }; },
  // the player starts in the air over the busy corner, with a clear view
  launch(e) { const c = this.hawkHome; if (e.state === 'perch') { const a = Math.atan2(c.x - e.pos.x, c.z - e.pos.z); e.pos.x += Math.sin(a) * 5; e.pos.z += Math.cos(a) * 5; e.yaw = a; } this.hawkUp(e); e.open = 1; e.munch = 0; e.hub = { x: c.x, z: c.z, r: 8, h: e.kind === 'owl' ? 6 : 9 }; },
  layAerie(e) { e.fed = 0; const s = this.nearCrook(e.pos, e).at || this.nearCrook(e.pos, e, true).at || this.nearTree(e.pos).at, c = this.add('clutch', new THREE.Vector3(s.cx ?? s.x, s.mid ?? s.y + .03, s.cz ?? s.z), { crook: s, of: e.kind, coat: e.kind, mom: e, mine: !!e.player, dur: 45, yaw: rr(0, 6) }); this.brood(e, c); return c; },
  hawkUp(e) { if (e.state === 'fly') return; e.state = 'fly'; e.jump = e.hopAt = null; e.munch = 0; e.vel.set(Math.sin(e.yaw) * 2, 2.2, Math.cos(e.yaw) * 2); if (e.kind !== 'owl') this.on.flutter?.(e); } /* an owl flies without a sound */,
  // fly to a branch and settle; true once there
  hawkTo(e, p, dt) {
    if (e.state === 'perch' && e.pos.distanceTo(V.set(p.x, p.y, p.z)) < .5) return true; this.hawkUp(e); const dx = p.x - e.pos.x, dz = p.z - e.pos.z, flat = Math.hypot(dx, dz), dy = p.y + (flat > 3 ? Math.min(2, flat * .1) : 0) - e.pos.y, d = Math.hypot(dx, dy, dz);
    if (Math.hypot(dx, p.y - e.pos.y, dz) < .35 + e.vel.length() * dt) { e.pos.set(p.x, p.y, p.z); e.vel.set(0, 0, 0); e.move.set(0, 0, 0); e.state = 'perch'; for (const b of this.list) if (b.kind === 'bird' && !b.player && !b.staged && b.state === 'perch' && b.pos.distanceTo(e.pos) < 2) this.startle(b, e); return true; } // songbirds leave when a big bird lands
    e.move.set(dx, dy, dz).multiplyScalar(Math.min(1, d / 5 + .14) / Math.max(d, .01));
    for (const t of this.W.trees) { const tx = t.x - e.pos.x, tz = t.z - e.pos.z, k = (tx * dx + tz * dz) / Math.max(flat, .01), off = (tx * dz - tz * dx) / Math.max(flat, .01); if (k > -.5 && k < Math.min(flat, 7) && Math.abs(off) < t.r + .8) { const g = (off >= 0 ? -1 : 1) * Math.max(.45, e.move.length()), m = e.move.length(); e.move.x += dz / flat * g; e.move.z -= dx / flat * g; e.move.setLength(Math.max(m, .35)); } } // around a trunk, not into it
    return false;
  },
  circle(e, c, r, h, k = .72) { const a = Math.atan2(e.pos.x - c.x, e.pos.z - c.z) + .55; e.move.set(c.x + Math.sin(a) * r - e.pos.x, (h - e.pos.y) * .8, c.z + Math.cos(a) * r - e.pos.z).clampLength(0, 1).multiplyScalar(k); },
  // one step of a dive; returns 'hit' or 'miss' when it is over
  hawkDive(e, q, dt, sure) {
    this.hawkUp(e); const to = e.lock || q.pos, dx = to.x - e.pos.x, dz = to.z - e.pos.z, flat = Math.hypot(dx, dz), dy = to.y + .06 + (flat > 2.5 ? Math.min(7, (flat - 2.5) * .42) : 0) - e.pos.y, d = Math.hypot(dx, to.y - e.pos.y, dz); e.claw = d < 3.5; e.dash = true; e.move.set(dx, dy, dz).normalize();
    if (q.player && !e.lock && d < 6) e.lock = q.pos.clone(); // committed: a player who moves now gets away
    if (!q.player && !q.staged && d < 3.5 && !e.seen) { e.seen = true; if (Math.random() < T[e.kind].noticed) this.startle(q, e); }
    if (d > .32 + e.vel.length() * dt) return null; const hit = !this.hidden(q) && (q.player ? q.pos.distanceTo(to) < .13 : sure || Math.random() < T[e.kind].aiHit); e.lock = null; e.seen = e.claw = false; e.dash = false; this.witness(e); this.on.strike?.(e); if (landH(to.x, to.z) < -.04) this.splash(to, .9);
    if (hit) { e.lastAte = q.kind; e.pos.copy(q.pos); this.eat(e, q); if (q.gone) { e.state = 'ground'; e.vel.set(0, 0, 0); e.move.set(0, 0, 0); e.munch = e.player ? 1.4 : 6; if (e.pos.y - Math.max(0, landH(e.pos.x, e.pos.z)) > .8 || landH(e.pos.x, e.pos.z) < -.03) { e.state = 'fly'; e.munch = 0; e.vel.y = 2; } /* caught in the air or on the water: carry it off */ return 'hit'; } } else if (!q.player) this.startle(q, e);
    e.vel.y = 3; return 'miss';
  },
  hawkPrey(e) {
    const l = []; for (const q of this.list) if ((e.kind === 'raven' ? RAVEN_PREY : PREY).includes(q.kind) && this.canTake(e.kind, q) && !q.staged && !this.hush(q, 34, true) && (q.player || this.count(q.kind) > Math.max(1, T.min[q.kind] - 2)) && !this.hidden(q)) { const d = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z); if (d < T[e.kind].sense) l.push([d * rr(.4, 1.6) * (q.kind === e.lastAte ? 2.5 : 1) * (q.kind === 'mouse' ? .3 : T.hunt.likes[q.kind] || 1), q]); }
    return l.sort((a, b) => a[0] - b[0])[0]?.[1] || null;
  },
  ai_hawk(e, dt) {
    const n = this.env, owl = e.kind === 'owl', out = n.raining || n.dark !== owl; e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; e.claw = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 25) return this.remove(e); if (e.munch > 0) return;
    if (out) { e.prey = e.lock = null; if (e.state === 'perch' && !e.plan && this.placeOf('seep')?.stand?.some(p => Math.hypot(p.x - e.pos.x, p.y - e.pos.y, p.z - e.pos.z) < .5)) { e.plan = this.nearTree(e.pos, e).at; this.hawkUp(e); } /* not on the bare dead tree */ if (e.state !== 'perch') { e.plan ||= this.nearTree(e.pos, e).at; if (this.hawkTo(e, e.plan, dt)) e.plan = null; } return; }
    if (e.prey) {
      const q = e.prey; e.hunt = (e.hunt || 0) + dt; if ((this.hidden(q) && !e.lock) || q.gone || (q.player && q.safe) || e.hunt > 22) { e.prey = e.lock = null; e.diving = e.seen = false; e.cool = 14; return; }
      if (!e.diving) { this.hawkUp(e); const far = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z); this.circle(e, q.pos, 4.5, Math.max(q.pos.y, 0) + (owl ? 5 : 8), 1); if (far < 8 && (e.aimT = (e.aimT || 0) + dt) > 3) { e.diving = true; e.aimT = 0; this.on[owl ? 'hoot' : 'scream']?.(e); } return; } // it circles first, which is your warning
      const r = this.hawkDive(e, q, dt); if (r) { e.prey = null; e.diving = false; e.cool = r === 'hit' ? T[e.kind].aiRest : 18; } return;
    }
    if (e.cool < 0) { e.prey = this.hawkPrey(e); e.hunt = 0; e.diving = e.seen = false; e.lock = null; e.aimT = 0; e.cool = 3; if (e.prey) { e.plan = null; return; } }
    if (e.plan) { if (this.hawkTo(e, e.plan, dt)) { e.plan = null; e.timer = rr(14, 40); } return; }
    if (e.state === 'perch') { if (owl) { if (Math.random() < dt * .05) this.on.hoot?.(e); if (e.timer < 0) e.plan = this.roost(e); return; } if (e.timer < 0) { e.timer = rr(22, 45); const over = this.liked('hawk') || this.hawkHome; e.soar = { x: over.x + rr(-9, 9), z: over.z + rr(-9, 9), r: rr(6, 10), h: rr(9, 15) }; this.hawkUp(e); } return; }
    if (e.state === 'fly' && e.timer > 0 && e.soar) { this.circle(e, e.soar, e.soar.r, e.soar.h); if (Math.random() < dt * .03) this.on.scream?.(e); return; }
    e.plan = this.roost(e);
  },
  up_hawk(e, dt) {
    const H = T[e.kind], p = e.pos, W = this.W, water = landH(p.x, p.z) < .005, g = water ? .2 : W.climb(p.x, p.z); e.munch = Math.max(0, (e.munch || 0) - dt); if (e.player && e.state !== 'fly' && e.move.lengthSq() > .02 && !(e.munch > 0)) this.hawkUp(e);
    if (e.jump) { this.stepHop(e, dt); e.power = 1; e.sweep = 0; e.energy -= e.player ? dt * T.energyDrain * .55 : 0; return; } // a hop from one perch to the next
    if (e.state === 'fly') {
      const idle = e.player && e.move.lengthSq() < .01; if (idle) { e.hub ||= { x: p.x + Math.cos(e.yaw) * 6, z: p.z - Math.sin(e.yaw) * 6, r: 6, h: Math.max(p.y, g + 6) }; this.circle(e, e.hub, e.hub.r, e.hub.h, .62); } else e.hub = null; // left alone, it circles
      e.vel.lerp(V.copy(e.move).clampLength(0, 1).multiplyScalar(e.dash ? H.dive : H.speed), damp(e.dash ? 5 : 2.4, dt)); p.addScaledVector(e.vel, dt); W.block(p); if (p.y < g) { p.y = g; e.vel.y = Math.max(0, e.vel.y); } if (p.y > 30) p.y = 30; const r = Math.hypot(p.x, p.z); if (r > EDGE) { p.x *= EDGE / r; p.z *= EDGE / r; }
      if (e.player && !idle && !water && !e.dash && p.y < g + .04 && e.move.y <= .02) { e.state = 'ground'; e.vel.multiplyScalar(.2); }
      const s = Math.hypot(e.vel.x, e.vel.z), y0 = e.yaw; if (s > .4) e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(5, dt)); e.bank = lerp(e.bank || 0, clamp(Math.sin(y0 - e.yaw) / Math.max(dt, .004) * .45, -.75, .75), damp(3, dt)); e.pitch = lerp(e.pitch, clamp(-e.vel.y * .085, -.5, 1), damp(5, dt));
      const steep = e.dash && e.vel.y < -1.5 && !e.claw, work = e.vel.y > .5 || s < 3.6 ? 1 : Math.sin(e.t * .7) > .82 ? .6 : 0; e.sweep = lerp(e.sweep || 0, steep ? 1 : 0, damp(6, dt)); e.power = lerp(e.power || 0, steep ? 0 : work, damp(3, dt)); e.open = lerp(e.open || 0, 1, damp(8, dt)); e.beat = (e.beat || 0) + dt * 17;
    } else {
      e.open = lerp(e.open || 0, 0, damp(6, dt)); e.bank = 0; e.sweep = 0; e.pitch = lerp(e.pitch, 0, damp(8, dt)); e.vel.set(0, 0, 0); if (e.state === 'ground') { const slid = this.footing(e, dt); p.y = lerp(p.y, slid ? W.climb(p.x, p.z) : g, damp(20, dt)); } e.gaze = lerp(e.gaze || 0, Math.sin(Math.floor(e.t * .7) * 2.4) * .9, damp(9, dt)); // quick looks around, as hawks do
    }
    e.reach = lerp(e.reach || 0, e.claw ? 1 : 0, damp(12, dt)); e.energy -= e.player ? dt * T.energyDrain * .55 : 0;
  },
  ai_owl(e, dt) { this.ai_hawk(e, dt); }, up_owl(e, dt) { this.up_hawk(e, dt); },
  balanceHawks() { for (const k of ['hawk', 'owl', 'raven']) this.balanceRaptor(k); },
  balanceRaptor(k) { if (this.count(k) < T.min[k]) this.addRaptor(k); const l = this.of(k).filter(e => !e.player && !e.staged && !e.fam && !(e.nurse > 0)), x = l.length - T.max[k]; if (x > 0) l.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; }); },
};
