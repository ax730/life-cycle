// Land animals: snakes (3 skins), lizards (2 skins), their egg clutches, and the crickets lizards eat.
// Every skin shares one body and one behaviour; only the colours differ.
import * as THREE from 'three';
import { bare, patch, paint, canvas, rng, fbm, C, clamp, lerp, smooth, rr, landH, shoreR, shoreDist, COVES, EDGE } from './world.js';
import { loft, limb, ball, join, mesh, withLocal } from './animals.js';
import { T, WORTH, NEED } from './tuning.js';
import { makeNest, BIRDS } from './bird.js';

export const COATS = { snake: ['rat', 'king', 'racer'], lizard: ['rock', 'meadow'] };
export const COAT_NAMES = { rat: 'rat snake', king: 'king snake', racer: 'yellow-bellied racer', rock: 'rock lizard', meadow: 'meadow lizard', sparrow: 'common sparrow', wren: 'northern house wren', robin: 'American robin', adonis: 'Adonis blue', swallowtail: 'Old World swallowtail', admiral: 'red admiral' };
const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const damp = (k, dt) => 1 - Math.exp(-k * dt), MID = COVES.reduce((a, b) => a + b) / COVES.length;
const turn = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };

// ---------- snake ----------
const N = 60, M = 12, SK = {};
function snakeSkin(coat) { // along the body left to right; belly at top and bottom edges, spine in the middle
  if (SK[coat]) return SK[coat];
  const tex = canvas(2048, 128, (g, w, h) => {
    const r = rng(coat.length * 31), row = (y0, y1, c) => { g.fillStyle = c; g.fillRect(0, y0 * h, w, (y1 - y0) * h); }, both = (a, b, c) => { row(a, b, c); row(1 - b, 1 - a, c); };
    if (coat === 'rat') { row(0, 1, '#1b1a1c'); for (let i = 0; i < 34; i++) { const x = (i + .5) / 34 * w; g.fillStyle = 'rgba(70,64,56,.55)'; g.fillRect(x - 14, .3 * h, 28, .4 * h); } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 50},${120 + r() * 40},${.25 + r() * .35})`; g.fillRect(r() * w, (.18 + r() * .64) * h, 2, 2); } both(0, .13, '#dcd6c4'); for (let i = 0; i < 160; i++) if (i % 2) { g.fillStyle = '#26252a'; g.fillRect(i / 160 * w, 0, w / 160, .13 * h); g.fillRect((i + .5) / 160 * w, .87 * h, w / 160, .13 * h); } } // the black rat snake: glossy black, the old blotches just showing, pale skin between the scales, a checkered belly
    if (coat === 'king') { row(0, 1, '#14110e'); for (let i = 0; i < 36; i++) { const x = (i + .5) / 36 * w; g.fillStyle = '#ece2c2'; g.beginPath(); g.moveTo(x - 5, .5 * h); g.lineTo(x - 13, 0); g.lineTo(x + 13, 0); g.lineTo(x + 5, .5 * h); g.lineTo(x + 13, h); g.lineTo(x - 13, h); g.fill(); } for (let i = 0; i < 90; i++) if (r() < .5) { g.fillStyle = '#14110e'; g.fillRect(r() * w, 0, 11, .1 * h); g.fillRect(r() * w, .9 * h, 11, .1 * h); } }
    if (coat === 'racer') { const q = g.createLinearGradient(0, 0, 0, h); for (const [p, c] of [[0, '#f0d544'], [.25, '#ecd046'], [.31, '#b9b257'], [.37, '#75805a'], [.5, '#56624e'], [.63, '#75805a'], [.69, '#b9b257'], [.75, '#ecd046'], [1, '#f0d544']]) q.addColorStop(p, c); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; for (let y = .16; y < .85; y += .05) for (let x = 0; x < w; x += 8) { const o = Math.round(y * 20) % 2 * 4; g.beginPath(); g.moveTo(x + o, y * h); g.lineTo(x + o + 4, y * h + 3); g.lineTo(x + o + 8, y * h); g.stroke(); } // scales
  });
  const top = { rat: '#1b1a1c', king: '#14110e', racer: '#56624e' }[coat], low = { rat: '#e4dfcf', king: '#ece2c2', racer: '#ecd24a' }[coat];
  const head = join([loft([[-.55, 0, .17, .13, .12], [-.3, .01, .24, .16, .13], [-.05, .015, .27, .165, .13], [.2, .005, .21, .14, .11], [.4, -.01, .13, .085, .075], [.5, -.015, .05, .03, .03], [.515, -.015, .001, .001, .001]], 26, 20, (c, x, y, z) => { c.set(top).lerp(C(low), smooth(.0, -.05, y)); if (coat === 'king') c.lerp(C(low), smooth(.06, .02, Math.abs(z + .28)) * .9); if (z > .1) c.lerp(C('#0c0b08'), smooth(.014, .004, Math.abs(y + .03)) * .7); }), ...[-1, 1].flatMap(s => [ball(s * .185, .06, .17, .052, coat === 'racer' ? '#a8571c' : '#b98a35'), ball(s * .205, .064, .185, .034, '#060504')])]);
  const tongue = join([limb(.34, .012, .01, c => c.set('#7a1420')), limb(.14, .008, .003, c => c.set('#1b0a0c')).rotateY(.35).translate(0, 0, .34), limb(.14, .008, .003, c => c.set('#1b0a0c')).rotateY(-.35).translate(0, 0, .34)]);
  return SK[coat] = { body: patch(new THREE.MeshPhysicalMaterial({ map: tex, roughness: .42, clearcoat: .35, clearcoatRoughness: .4, side: THREE.DoubleSide }), { flat: true }), headM: patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .4, clearcoatRoughness: .35, side: THREE.DoubleSide })), head, tongue };
}
const girth = t => (t < .035 ? lerp(.44, .62, t / .035) : t < .1 ? lerp(.62, .8, (t - .035) / .065) : t < .4 ? lerp(.8, 1, (t - .1) / .3) : t < .62 ? 1 : lerp(1, .07, Math.pow((t - .62) / .38, .85)));
export function makeSnake(coat) {
  const S = snakeSkin(coat), root = new THREE.Group(), n = (N + 1) * (M + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; uv[k * 2] = i / N; uv[k * 2 + 1] = j / M; if (i < N && j < M) ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.1);
  const body = mesh(g, S.body), head = new THREE.Group(), tongue = mesh(S.tongue, S.headM, false); body.userData.own = true; head.add(mesh(S.head, S.headM), tongue); tongue.position.set(0, -.02, .44); root.add(body, head); head.rotation.order = 'YXZ';
  const Nn = Array.from({ length: N + 1 }, () => new THREE.Vector3(0, 1, 0)), MX = new THREE.Matrix4(), P = Array.from({ length: N + 1 }, () => new THREE.Vector3()), tan = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), o = new THREE.Vector3();
  return { root, dispose: () => g.dispose(),
    // lays the body along the path the head has travelled
    drape(e, len, floor) {
      if (e.high) return this.wrap(e, len, floor);
      const R = len * .0145, ds = len / N, tr = e.trail, hx = e.pos.x + Math.sin(e.yaw) * (e.reach || 0), hz = e.pos.z + Math.cos(e.yaw) * (e.reach || 0); let i = 0, px = hx, pz = hz, k = e.reach > .002 ? -1 : 0, left = 0;
      P[0].set(hx, 0, hz); i = 1; let need = ds; while (i <= N && k < tr.length) { const q = k < 0 ? e.pos : tr[k], dx = q.x - px, dz = q.z - pz, d = Math.hypot(dx, dz); if (d < need) { need -= d; px = q.x; pz = q.z; k++; continue; } px += dx / d * need; pz += dz / d * need; P[i++].set(px, 0, pz); need = ds; }
      for (; i <= N; i++) P[i].copy(P[i - 1]).addScaledVector(o.copy(P[i - 1]).sub(P[Math.max(0, i - 2)]).setY(0).normalize(), ds);
      for (i = 0; i <= N; i++) { const t = i / N, rk = clamp(1 - t / (.17 + .07 * (e.stalking || 0)), 0, 1), rear = (e.rear || 0) * len * .07 * rk * rk * (3 - 2 * rk), /* the neck rises in an S: level at the ground, level again behind the head */ coil = (e.coil || 0) * clamp(1 - t / .42, 0, 1), bend = coil * len * .085 * Math.sin(t / .42 * 7.2 + .25) * Math.min(1, t * 14), pull = coil * len * .1 * (1 - t / .42) - (e.stalking || 0) * len * .012 * Math.sin(e.t * 1.1) * coil; if (coil > 0) { P[i].x += Math.cos(e.yaw) * bend - Math.sin(e.yaw) * pull; P[i].z += -Math.sin(e.yaw) * bend - Math.cos(e.yaw) * pull; } P[i].y = floor(P[i].x, P[i].z) + R * girth(t) * .85 + rear - e.pos.y; P[i].x -= e.pos.x; P[i].z -= e.pos.z; }
      for (i = 1; i < N; i++) P[i].y = P[i].y * .5 + (P[i - 1].y + P[i + 1].y) * .25;
      for (i = 0; i <= N; i++) {
        tan.copy(P[Math.max(0, i - 1)]).sub(P[Math.min(N, i + 1)]).normalize(); side.crossVectors(tan, UP).normalize(); up.crossVectors(side, tan); const t = i / N, r = R * girth(t) * (1 + (e.bulge ? .75 * Math.exp(-Math.pow((t - e.bulge) / .035, 2)) : 0));
        for (let j = 0; j <= M; j++) { const a = j / M * 6.28319 - 1.5708, c = Math.cos(a), s = Math.sin(a), q = (i * (M + 1) + j) * 3; o.copy(side).multiplyScalar(c).addScaledVector(up, s); nor[q] = o.x; nor[q + 1] = o.y; nor[q + 2] = o.z; pos[q] = P[i].x + side.x * c * r + up.x * s * r * .86; pos[q + 1] = P[i].y + side.y * c * r + up.y * s * r * .86; pos[q + 2] = P[i].z + side.z * c * r + up.z * s * r * .86; }
      }
      this.finish(e, len, UP, true);
    },
    // The head turns where the neck enters it, not around its own middle. It follows the line of the neck, and turns only a little from there toward what the snake looks at.
    finish(e, len, n, look) {
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; const hl = len * .037; head.scale.setScalar(hl); tan.copy(P[0]).sub(P[1]).multiplyScalar(2).add(P[1]).sub(P[3]).normalize(); if (look) { const a = Math.atan2(tan.x, tan.z), d = Math.atan2(Math.sin(e.yaw - a), Math.cos(e.yaw - a)), y = a + clamp(d * (.35 + .5 * (e.stalking || 0)), -.5, .5), p = clamp(Math.asin(clamp(tan.y, -1, 1)) * .8 - .12 * (e.stalking || 0), -.6, .6); tan.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); } side.crossVectors(n, tan).normalize(); up.crossVectors(tan, side); head.quaternion.setFromRotationMatrix(MX.makeBasis(side, up, tan)); head.position.copy(P[0]).addScaledVector(tan, hl * .4); const f = (e.t * (.7 + 1.5 * (e.stalking > .5 ? 1 : 0))) % 1; tongue.visible = f < .16; tongue.scale.z = Math.sin(clamp(f / .16, 0, 1) * Math.PI) * 1.2 + .01;
    },
    // the same, for a body that lies over bark and branches instead of flat ground
    wrap(e, len, floor) {
      const R = len * .0145, ds = len / N, tr = e.trail; let k = 0, i = 1, need = ds, high = !!e.up; o.copy(e.pos); P[0].copy(o); Nn[0].copy(e.up ? e.up.n : UP);
      while (i <= N && k < tr.length) { const q = tr[k]; side.set(q.x, q.n ? q.y : floor(q.x, q.z), q.z); const d = side.distanceTo(o); if (d < need) { need -= d; o.copy(side); k++; continue; } o.lerp(side, need / d); P[i].copy(o); Nn[i].copy(q.n || UP); if (q.n) high = true; i++; need = ds; }
      for (; i <= N; i++) { P[i].copy(P[i - 1]).addScaledVector(side.copy(P[i - 1]).sub(P[Math.max(0, i - 2)]).normalize(), ds); Nn[i].copy(Nn[i - 1]); }
      for (let w = 0; w < 2; w++) for (i = 1; i < N; i++) { Nn[i].multiplyScalar(2).add(Nn[i - 1]).add(Nn[i + 1]).normalize(); P[i].multiplyScalar(2).add(P[i - 1]).add(P[i + 1]).multiplyScalar(.25); }
      for (i = 0; i <= N; i++) P[i].addScaledVector(Nn[i], R * girth(i / N) * .9).sub(e.pos);
      for (i = 0; i <= N; i++) {
        tan.copy(P[Math.max(0, i - 1)]).sub(P[Math.min(N, i + 1)]).normalize(); side.crossVectors(tan, Nn[i]).normalize(); up.crossVectors(side, tan); const t = i / N, r = R * girth(t) * (1 + (e.bulge ? .75 * Math.exp(-Math.pow((t - e.bulge) / .035, 2)) : 0));
        for (let j = 0; j <= M; j++) { const a = j / M * 6.28319 - 1.5708, c = Math.cos(a), s = Math.sin(a), q = (i * (M + 1) + j) * 3; o.copy(side).multiplyScalar(c).addScaledVector(up, s); nor[q] = o.x; nor[q + 1] = o.y; nor[q + 2] = o.z; pos[q] = P[i].x + side.x * c * r + up.x * s * r * .86; pos[q + 1] = P[i].y + side.y * c * r + up.y * s * r * .86; pos[q + 2] = P[i].z + side.z * c * r + up.z * s * r * .86; }
      }
      this.finish(e, len, Nn[0], false); if (!high) e.high = false; // all of it is back on the ground
    } };
}

// ---------- lizard ----------
const LZ = {};
function lizardGeo(coat) {
  if (LZ[coat]) return LZ[coat];
  const rock = coat === 'rock', base = C(rock ? '#8e867a' : '#66682f'), dark = C(rock ? '#37322c' : '#33331a'), pale = C(rock ? '#c9c1b2' : '#c4bd7c'), belly = C(rock ? '#cfcabc' : '#b9b98a');
  const col = (c, x, y, z) => { c.copy(base).multiplyScalar(.8 + fbm(x * 16 + 9, z * 16 + 4, 2) * .45); const back = smooth(-.01, .05, y); if (rock) { c.lerp(dark, smooth(.35, .8, Math.sin(z * 21 + Math.abs(x) * 9)) * back * .9); c.lerp(pale, smooth(.62, .7, fbm(x * 30 + 2, z * 30 + 8, 2)) * back * .8); } else { c.lerp(pale, smooth(.028, .012, Math.abs(Math.abs(x) - .085)) * back); c.lerp(dark, smooth(.5, .9, Math.sin(z * 34)) * smooth(.07, .03, Math.abs(x)) * back * .75); } c.lerp(belly, smooth(.0, -.05, y)); if (rock && z > -.2 && z < .12) c.lerp(C('#3f78a8'), smooth(-.02, -.06, y) * smooth(.03, .08, Math.abs(x)) * .7); };
  const body = join([loft([[-1.45, 0, .001, .001, .001], [-1.4, 0, .008, .008, .008], [-1, 0, .026, .026, .024], [-.6, 0, .05, .05, .045], [-.36, .005, .085, .075, .06], [-.2, .01, .135, .095, .075], [0, .015, .15, .105, .08], [.17, .015, .12, .095, .07], [.28, .02, .085, .075, .06], [.38, .03, .115, .085, .06], [.5, .025, .085, .06, .05], [.585, .015, .03, .025, .025], [.6, .015, .001, .001, .001]], 76, 22, col), ...[-1, 1].flatMap(s => [ball(s * .092, .062, .42, .028, '#c79a3c'), ball(s * .104, .064, .426, .018, '#050403')])]);
  const toe = [-.6, -.25, .1, .45].map(a => limb(.085, .009, .004, col).rotateY(a)), foot = join([ball(0, 0, 0, .018, rock ? '#8e867a' : '#66682f', 1.2, .6, 1.2), ...toe]);
  return LZ[coat] = { body, up: limb(.16, .038, .026, col), lo: limb(.15, .027, .016, col), foot };
}
export function makeLizard(coat) {
  const G = lizardGeo(coat), uni = { uWag: { value: 0 }, uAmp: { value: 0 } }, root = new THREE.Group(), legs = [];
  const bm = withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .78 }), '', { uniforms: uni, vertDecl: 'varying vec3 vLP; uniform float uWag,uAmp;', vert: 'vLP=position; { float q=max(0.,-position.z-.1); transformed.x+=sin(uWag+position.z*4.5)*uAmp*pow(q,1.2)+.12*q*q*sin(uWag*.13); }' });
  LZ.leg ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, side: THREE.DoubleSide })); root.add(mesh(G.body, bm));
  for (const s of [-1, 1]) for (const f of [0, 1]) { const a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group(); for (const q of [a, b, c]) q.rotation.order = 'YXZ'; a.position.set(s * .09, .0, f ? .2 : -.19); b.position.z = .16; c.position.z = .15; a.add(mesh(G.up, LZ.leg), b); b.add(mesh(G.lo, LZ.leg), c); c.add(mesh(G.foot, LZ.leg)); root.add(a); legs.push([s, f, a, b, c]); }
  return { root, pose(walk, amp, lift) { uni.uWag.value = walk; uni.uAmp.value = amp * .3; for (const [s, f, a, b, c] of legs) { const w = Math.sin(walk + (s > 0 ? Math.PI : 0) + (f ? 0 : Math.PI)) * amp; a.rotation.set(-.12 - Math.max(0, w) * .3 + lift * .25, s * ((f ? 1.1 : 1.95) - w * .75), 0); b.rotation.set(.72, s * (f ? -.35 : .35), 0); c.rotation.set(-.6, s * (f ? -.5 : -1.2), 0); } } };
}

// ---------- eggs in the soil ----------
let eggM;
export function makeClutch(of, coat) { if (of === 'bird' || of === 'hawk' || of === 'owl' || of === 'raven' || of === 'duck') return makeNest(of, coat); const root = new THREE.Group(), g = join(Array.from({ length: of === 'snake' ? 9 : 7 }, (_, i) => { const a = i * 2.4, r = .36 * Math.sqrt(i); return ball(Math.cos(a) * r, .1 + (i % 2) * .05, Math.sin(a) * r, .2, '#efe8d4', .78, .72, 1.15); })); eggM ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 })); root.add(mesh(g, eggM)); return { root }; }

// ---------- cricket ----------
export const cricketMesh = n => { const leg = (L, r0, r1, k) => loft([[-r0 * .6, 0, .001, .001, .001], [0, 0, r0, r0, r0], [L * .35, 0, lerp(r0, r1, .3) * 1.15, lerp(r0, r1, .3) * 1.15, lerp(r0, r1, .3) * 1.15], [L, 0, r1, r1, r1], [L + r1 * .6, 0, .001, .001, .001]], 7, 5, k); const c = (q, x, y, z) => q.set('#5b4a26').lerp(C('#2c2413'), smooth(.3, .8, Math.sin(z * 22)) * .6); const g = join([loft([[-.5, 0, .001, .001, .001], [-.42, .01, .09, .08, .07], [-.05, .02, .13, .12, .1], [.25, .02, .12, .12, .1], [.42, .01, .1, .1, .09], [.5, 0, .001, .001, .001]], 18, 10, c), ...[-1, 1].flatMap(s => [leg(.42, .05, .025, c).rotateX(-.75).rotateY(Math.PI + s * .25).translate(s * .11, .03, .1), leg(.42, .02, .01, c).rotateX(.85).rotateY(Math.PI).translate(s * .2, .3, -.2), leg(.5, .008, .003, c).rotateX(-.35).rotateY(s * .35).translate(s * .04, .06, .42), leg(.2, .018, .01, c).rotateX(.5).rotateY(s * 1.4).translate(s * .08, 0, .2)])]); const m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide })), n); m.frustumCulled = false; m.castShadow = true; m.layers.set(1); return m; };

// ---------- behaviour, added to the pond simulation ----------
const o3 = new THREE.Object3D();
// the rat snake is the long one: 1.2 m grown, against 75 cm for the others
export const snakeLen = e => T.size.snakeYoung + (T.size.snake * (e.coat === 'rat' ? 1.6 : 1) - T.size.snakeYoung) * e.grow;
export const EGGS = ['duck', 'snake', 'raven', 'bird', 'lizard'];
export const LandLife = {
  initLand() {
    this.crickets = Array.from({ length: 150 }, () => ({ pos: this.cricketSpot(), vel: new THREE.Vector3(), yaw: rr(0, 6), t: rr(0, 8), dead: 0 })); this.cricketM = cricketMesh(this.crickets.length); this.scene.add(this.cricketM);
    this.homes = this.W.rocks.slice().sort((a, b) => Math.hypot(a.x - Math.cos(MID) * 13, a.z - Math.sin(MID) * 13) - Math.hypot(b.x - Math.cos(MID) * 13, b.z - Math.sin(MID) * 13)).slice(0, 9); for (const q of this.places) if (q.rocks) this.homes.push(...q.rocks.slice(0, 5)); // sunny stone and wood to bask on
    this.fields = this.W.open.filter(([x, z]) => shoreDist(x, z) < 9 && Math.abs(Math.atan2(z, x) - MID) < .9 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .12));
    for (let i = 0; i < T.start.snake; i++) this.addSnake(i % 3, { grow: rr(.75, 1) }); for (let i = 0; i < T.start.lizard; i++) this.addLizard(i % 2, { grow: i < 6 ? 1 : rr(.2, .8) });
  },
  landSpot(a0 = .8, near = .4, far = 6) { for (let i = 0; i < 40; i++) { const a = MID + rr(-a0, a0), r = shoreR(a) + rr(near, far), x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .08)) return new THREE.Vector3(x, landH(x, z), z); } return new THREE.Vector3(Math.cos(MID) * 13, landH(Math.cos(MID) * 13, Math.sin(MID) * 13), Math.sin(MID) * 13); },
  cricketSpot() { return this.spread('cricket', .95, .5, 8); },
  addSnake(i, o = {}) { const rat = i % 3 === 0, q = rat && this.placeOf(Math.random() < .5 ? 'berry' : 'pile'); return this.add('snake', o.at || (q ? this.spotIn(q) : this.spread('snake', .8, .3, 6)), /* the rat snake lives where the mice, birds and nests are */ { coat: COATS.snake[i % 3], grow: 1, ...o }); },
  addLizard(i, o = {}) { const coat = COATS.lizard[i % 2], h = this.homeFor(coat); return this.add('lizard', new THREE.Vector3(h.x + rr(-.2, .2), 1, h.z + rr(-.2, .2)), { coat, home: h, grow: 1, ...o }); },
  // near: somewhere it can run to from here
  homeFor(coat, from) {
    if (from) { const l = coat === 'rock' ? this.homes.filter(h => Math.hypot(h.x - from.x, h.z - from.z) < 9) : []; if (l.length) return l[Math.floor(Math.random() * l.length)]; const q = this.placeAt(from, 4); if (q) { const p = this.spotIn(q); return { x: p.x, z: p.z, r: .5 }; } }
    if (coat === 'rock') return this.homes[Math.floor(Math.random() * this.homes.length)]; const place = !from && this.liked('lizard'); if (place) { const p = this.spotIn(place); return { x: p.x, z: p.z, r: .5 }; } const [x, z] = this.fields[Math.floor(Math.random() * this.fields.length)]; return { x, z, r: .5 }; },
  gain(e, food) { const w = WORTH[food]; e.energy = Math.min(1, e.energy + w.energy); e.fed = (e.fed || 0) + w.steps; e.grow = Math.max(e.grow, Math.min(1, e.fed / (NEED[e.kind] * (e.player ? 1 : 1.35)) + 1e-6)); if (e.grow > .999) e.grow = 1; },
  resting() { const v = this.env; return v.dark || v.raining; },

  // ----- crickets -----
  stepCrickets(dt) {
    const winter = this.env.season === 3, show = !this.eye || this.eye.y > -.02; this.cricketM.visible = !winter && show;
    this.crickets.forEach((c, i) => {
      if (winter || (!c.hold && this.fades(i))) c.dead = Math.max(c.dead, 1); if (c.dead > 0) { if ((c.dead -= dt) <= 0) { c.pos.copy(this.cricketSpot()); c.vel.set(0, 0, 0); c.air = false; } }
      else if (c.air) { c.vel.y -= T.gravity * dt; c.pos.addScaledVector(c.vel, dt); this.W.block(c.pos); const g = this.W.climb(c.pos.x, c.pos.z); if (c.pos.y <= g && c.vel.y < 0) { c.pos.y = g; c.air = false; c.t = rr(2, 10); if (landH(c.pos.x, c.pos.z) < .01) c.dead = 3; } }
      else if (!c.hold && (c.t -= dt) < 0) this.hopCricket(c);
      if (this.eye && this.eye.y > 500) return; const gone = c.dead > 0; o3.position.copy(c.pos); if (gone) o3.position.y = -99; else o3.position.y += .006; o3.rotation.set(c.air ? -.4 : 0, c.yaw, 0); o3.scale.setScalar(.024); o3.updateMatrix(); this.cricketM.setMatrixAt(i, o3.matrix);
    }); this.cricketM.instanceMatrix.needsUpdate = true;
  },
  hopCricket(c, from) { c.yaw = from ? Math.atan2(c.pos.x - from.x, c.pos.z - from.z) + rr(-.7, .7) : rr(0, 6.28); const s = rr(.35, .8); c.vel.set(Math.sin(c.yaw) * s, rr(.8, 1.5), Math.cos(c.yaw) * s); c.air = true; },
  nearCricket(p, range) { let b = null, bd = range; for (const c of this.crickets) if (c.dead <= 0) { const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z) + Math.abs(c.pos.y - p.y) * .6; if (d < bd) { bd = d; b = c; } } return b; },
  takeCricket(e, c) { c.dead = rr(14, 24); c.hold = false; this.gain(e, 'cricket'); this.on.gnat?.(e); },

  // ----- clutches -----
  // snakes, foxes and ravens steal the eggs of ducks, snakes, lizards, songbirds and ravens; a fox cannot climb, so it only reaches nests on the ground and in low bushes
  canEgg(e, q) { if (q.kind !== 'clutch') return e.kind === 'snake' && q.nurse > 0 && this.snakeCan(q, e); if (e.kind === 'snake' && e.coat !== 'rat' && this.nestUp(q)) return false; /* only the rat snake climbs to a nest */ return q.kind === 'clutch' && !q.gone && !q.hatched && EGGS.includes(q.of) && q.mom !== e && (e.player || !q.mine) && (e.kind !== 'fox' || (q.of !== 'raven' && (q.of !== 'bird' || q.pos.y - landH(q.pos.x, q.pos.z) < 1.1))); },
  nearEggs(e, r) { let b = null, bd = 1e9; for (const q of this.list) if ((q.kind === 'clutch' || (q.nurse > 0 && e.coat === 'rat')) && this.canEgg(e, q) && (q.of !== 'raven' || e.kind !== 'raven' || this.vacant(q.pos, e))) { const d = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z); if (d < bd && d < (e.kind === 'snake' && q.of === 'raven' ? r * 1.75 : r)) { bd = d; b = q; } } return b; },
  eggReach(e, q) { return e.kind === 'fox' ? (q?.of === 'bird' ? this.nestBush(q.pos).bush.r + .4 : .45) : this.strikeReach(e) * .7; },
  // the parent sits on it, or stands by: a thief keeps its distance and waits
  guarded(q) { const m = q.mom; return !!m && !m.gone && !m.player && !!m.fam && m.rear !== 'away' && m.pos.distanceTo(q.pos) < 1.5; },
  // where a nestling or a young squirrel is, for a climbing snake
  broodUp(q) { if (q.kind === 'squirrel') return q.home?.spot || null; const n = q.fam?.nest; return q.kind === 'bird' && n && !n.gone ? this.nestUp(n) : null; },
  takeEggs(e, q) { if (q.gone) return; if (q.kind !== 'clutch') { e.lastAte = q.kind; q.safe = null; this.eat(e, q); if (e.kind === 'snake') e.bulge = .04; e.eggs = null; return; } this.remove(q); this.eaten++; this.layAt[q.of] = this.t + rr(45, 80); e.lastAte = 'egg'; e.ate = this.t; e.eggs = null; this.gain(e, 'egg'); if (e.kind === 'snake') e.bulge = .04; else e.munch = e.player ? 1.2 : e.kind === 'fox' ? 5 : 1.3; this.on.eat?.(e, q); },
  // snake or fox on its way to a nest; true while it is busy with that
  raid(e, dt) { const q = e.eggs; if (!q) return false; if (!this.canEgg(e, q) || (e.raidT = (e.raidT || 0) + dt) > (e.kind === 'snake' ? 130 : 70)) { e.eggs = null; e.raidT = 0; e.cool = Math.max(e.cool, 8); return false; } const hi = e.kind === 'snake' && (q.kind === 'clutch' ? this.nestUp(q) : this.broodUp(q)), wait = this.guarded(q); if (wait && !hi && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < 2.6) { e.move.set(0, 0, 0); return true; } if (hi ? this.climbTo(e, hi, dt) && !wait : this.toward(e, q.pos) < this.eggReach(e, q)) { e.move.set(0, 0, 0); e.raidT = 0; this.takeEggs(e, q); e.cool = e.kind === 'fox' ? 45 : 50; } return true; },
  // now and then, in spring and summer, a wild snake or raven lays as well
  balanceEggs() {
    if (this.env.season > 1) return; this.wildFamilies(); const room = { snake: 2, lizard: 2, bird: 3, raven: 1 }, free = k => this.t > this.layAt[k] && this.list.filter(q => q.kind === 'clutch' && !q.gone && !q.hatched && q.of === k).length < room[k];
    if (free('snake')) { const e = this.of('snake').find(s => !s.player && !s.staged && !s.leaving && s.grow >= 1 && !s.prey && bare(s.pos.x, s.pos.z) > .5); if (e) { this.layClutch(e).brood = 2; this.layAt.snake = this.t + rr(60, 110); } }
    if (free('raven')) { const e = this.of('raven').find(h => !h.player && !h.staged && !h.leaving && h.grow >= 1 && h.state === 'perch' && this.nearTree(h.pos).d < .6); if (e) { Object.assign(this.layAerie(e), { brood: 1, dur: 110 }); this.layAt.raven = this.t + rr(150, 210); } }
    if (free('lizard')) { const e = this.of('lizard').find(q => !q.player && !q.staged && !q.leaving && q.grow >= 1 && bare(q.pos.x, q.pos.z) > .5 && this.W.climb(q.pos.x, q.pos.z) - landH(q.pos.x, q.pos.z) < .02); if (e) { this.layClutch(e).brood = 2; this.layAt.lizard = this.t + rr(50, 90); } }
    if (free('bird')) { const l = this.of('bird').filter(q => !q.player && !q.staged && !q.leaving && q.grow >= 1), e = l.sort((a, b) => this.nestBush(a.pos).d - this.nestBush(b.pos).d)[0]; if (e) { Object.assign(this.layNest(e), { brood: 2, dur: 100 }); this.layAt.bird = this.t + rr(45, 80); } }
  },
  layClutch(e) {
    e.fed = 0; // (garter snakes bore live young; the rat snake lays eggs)
    const p = V.copy(e.pos); p.y = this.W.climb(p.x, p.z); return this.add('clutch', p, { of: e.kind, coat: e.coat, mom: e, mine: !!e.player, dur: 45, yaw: rr(0, 6) });
  },
  up_clutch(e, dt) { if (e.hatched) { if (!this.kidsOf(e.fam).length && (e.empty = true) && (e.left = (e.left || 0) + dt) > 40 && (!this.eye || e.pos.distanceTo(this.eye) > 6)) this.remove(e); return; } if (e.age < 1) return; if (e.of === 'duck') { for (let i = 0; i < 5; i++) this.addDuck({ grow: .04, mom: e.mom && !e.mom.gone ? e.mom : null, at: e.pos.clone().add(new THREE.Vector3(rr(-.15, .15), 0, rr(-.15, .15))) }); return this.remove(e); } if (e.of === 'bass' || e.of === 'minnow') return this.hatchFish(e); if (e.of === 'butterfly') { for (let i = 0; i < 3; i++) this.addCaterpillar(0, { coat: e.coat, plant: e.plant, grow: .02 }); return this.remove(e); } const n = e.brood ? e.brood : e.of === 'hawk' || e.of === 'owl' || e.of === 'raven' ? 2 : e.of === 'snake' ? 4 : 5; const nest = e.of === 'bird' || e.of === 'hawk' || e.of === 'owl' || e.of === 'raven', kids = []; for (let i = 0; i < n; i++) { const at = V.set(e.pos.x + rr(-.08, .08), e.pos.y, e.pos.z + rr(-.08, .08)); if (e.of === 'hawk' || e.of === 'owl' || e.of === 'raven') kids.push(this.addRaptor(e.of, { at: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, grow: .02, state: 'perch' })); else if (e.of === 'bird') kids.push(this.addBird(BIRDS.indexOf(e.coat), { at: e.pos.clone(), grow: .02 })); else if (e.of === 'snake') this.addSnake(COATS.snake.indexOf(e.coat), { at, grow: .02 }); else this.add('lizard', at, { coat: e.coat, home: this.homeFor(e.coat), grow: .02 }); } if (nest) { e.hatched = true; e.b.hatched?.(); this.family(e.mom, kids, e.pos, e); return; } this.remove(e); },

  // ----- snake -----
  // small enough, and where it can get at it: crickets, young rabbits and ducklings, tadpoles and minnows at the very edge
  snakeCan(q, e) {
    if (!q.kind) return !(q.dead > 0); if (q.gone || q.hib || q.climb) return false; if (q.nurse > 0) return e?.coat === 'rat' && !!this.broodUp(q); const g = landH(q.pos.x, q.pos.z);
    switch (q.kind) { case 'frog': return q.pos.y > -.05 && (q.state === 'sit' || q.player); case 'mouse': return this.cover(q.pos).d > .05; case 'bird': return q.state === 'ground'; case 'lizard': return q.pos.y < g + .08; case 'rabbit': return q.grow < .35 && this.cover(q.pos).d > .05; case 'squirrel': return q.grow < .35 && !q.on && !q.fling; case 'duck': return q.grow < .6 && !(q.dive > 0) && q.state !== 'fly' && g > -.35; default: return false; }
  },
  // the most tempting animal within reach of its senses
  snakePrey(e, r, all) {
    let b = null, bs = 1e9; for (const q of this.list) if (q !== e && !q.staged && !(q.nurse > 0) && this.snakeCan(q, e) && (all || (!this.hush(q, 4) && (q.player || !['minnow', 'tadpole'].includes(q.kind) || this.count(q.kind) > T.min[q.kind] + 1)))) { const d = q.pos.distanceTo(e.pos); if (d > r) continue; const v = d * (q.kind === e.lastAte ? 2.2 : 1) * (T.hunt.likes[q.kind] || 1); /* a varied diet: it tires of the same meal */ if (v < bs) { bs = v; b = q; } }
    if (!b || e.grow < .6) { const c = this.nearCricket(e.pos, Math.min(r, e.grow < .6 ? 1.6 : .8)); if (c && (!b || c.pos.distanceTo(e.pos) * 1.5 < b.pos.distanceTo(e.pos))) b = c; } return b;
  },
  ai_snake(e, dt) {
    if (e.up) { e.move.set(0, 0, 0); e.timer -= dt; if (this.env.dark || this.env.raining) { e.eggs = null; e.up.way = -1; return; } /* night or rain: down again, to sleep under cover */ if (!this.raid(e, dt) && e.up) e.up.way = -1; return; }
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 7) return this.remove(e); if (this.resting() || e.st > 0) return;
    if (this.raid(e, dt)) { e.move.multiplyScalar(.85); return; } if (!e.prey && e.cool < 0 && Math.random() < .5 && (e.eggs = this.nearEggs(e, 14))) return;
    const q0 = e.prey; if (q0 && (!this.snakeCan(q0, e) || q0.staged || (q0.player && q0.safe) || (e.chase += dt) > 34)) { e.prey = null; e.poise = 0; e.cool = 8; }
    if (!e.prey && e.cool < 0) { e.prey = this.snakePrey(e, T.snake.sense); e.chase = e.poise = 0; if (!e.prey) e.cool = 2; }
    if (!e.prey && (e.looked = (e.looked || 0) - dt) < 0) { // something small close by: it stops and lifts its head, and unless it has only just eaten it begins to stalk
      e.looked = .4; const q = this.snakePrey(e, T.snake.notice * .75, true); if (q && q !== e.seenLast) { if (!(this.t - e.ate < 30) && !(q.kind && this.hush(q, 4)) && Math.random() < .75) { e.prey = q; e.chase = e.poise = 0; } else { e.watch = { q, t: rr(2.5, 5) }; e.seenLast = q; } } else if (!q) e.seenLast = null;
    }
    if (e.watch) { const w = e.watch; if ((w.t -= dt) < 0 || e.prey || !this.snakeCan(w.q, e) || w.q.pos.distanceTo(e.pos) > 2.2) e.watch = null; else { e.yaw = turn(e.yaw, Math.atan2(w.q.pos.x - e.pos.x, w.q.pos.z - e.pos.z), damp(2, dt)); return; } }
    if (e.prey) {
      const q = e.prey, d = this.toward(e, q.pos), reach = this.strikeReach(e); if (d > T.snake.notice) { e.move.multiplyScalar(.85); return; }
      // stalking: it creeps while the other looks away, and freezes in between, always too slow to catch the eye
      if (d < reach * .95) { e.move.set(0, 0, 0); e.yaw = turn(e.yaw, Math.atan2(q.pos.x - e.pos.x, q.pos.z - e.pos.z), damp(8, dt)); if ((e.poise = (e.poise || 0) + dt) > .55) { e.poise = 0; this.snakeStrike(e, q, Math.random() < T.snake.aiHit); e.prey = null; e.cool = e.hit ? T.snake.aiRest : 12; } return; }
      e.poise = Math.max(0, (e.poise || 0) - dt); const moving = q.vel && q.vel.length() > .12; e.move.multiplyScalar(moving ? .4 : Math.sin(e.t * 1.9) > -.25 ? .37 : .015); return;
    }
    if (e.timer < 0 || !e.goal) { e.timer = rr(14, 34); e.goal = Math.random() < .3 ? null : this.around(e, 'snake', .85, .1, 6); if (!e.player && Math.random() < .05) { e.goal = this.spread('snake', .85, .1, 6); e.timer = 30 + Math.hypot(e.goal.x - e.pos.x, e.goal.z - e.pos.z) * 5; } } // sometimes it just basks
    if (e.goal && this.toward(e, e.goal) < .2) { e.goal = null; e.timer = rr(5, 14); e.move.set(0, 0, 0); } else e.move.multiplyScalar(.5);
  },
  toward(e, p) { const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz); e.move.set(dx, 0, dz).multiplyScalar(1 / Math.max(d, .01)); return d; },
  strikeReach: e => T.snake.strikeRange * (.45 + .55 * e.grow),
  snakeStrike(e, prey, hit) { if (e.st > 0) return; e.st = T.snake.strikeFull; e.hit = hit ? prey : null; if (prey) e.yaw = Math.atan2(prey.pos.x - e.pos.x, prey.pos.z - e.pos.z); this.witness(e); this.on.strike?.(e); if (prey && !hit) prey.kind ? this.startle(prey, e) : this.hopCricket(prey, e.pos); },
  startle(q, from) { const a = Math.atan2(q.pos.x - from.pos.x, q.pos.z - from.pos.z); if (q.player || q.staged) return; if (q.kind === 'bass' || q.kind === 'minnow') return this.scareFish(q, from); if (q.kind === 'tadpole') q.vel.add(A.copy(q.pos).sub(from.pos).normalize().multiplyScalar(.5)); if (q.kind === 'frog' && q.state === 'sit') { q.yaw = turn(a, Math.atan2(-q.pos.x, -q.pos.z), .45); this.jump(q, .8); q.goal = null; q.timer = 0; } if (q.kind === 'duck') { q.fear = 4; q.munch = 0; q.plan = null; if (q.grow >= 1 && q.state !== 'swim') this.duckUp(q); else if (q.state === 'swim') this.duckDive(q); } if (q.kind === 'bat') { q.bug = null; q.goal = null; q.vel.y += 2; } if (q.kind === 'butterfly') { q.fear = 1.2; q.flee = a; q.state = 'fly'; q.munch = 0; q.plan = null; } if (q.kind === 'lizard') { q.fear = 1.8; q.flee = a; } if (q.kind === 'bird') { q.plan = { perch: this.farSpot(q.pos) }; this.takeOff(q); } if (q.kind === 'squirrel') this.spook(q); if (q.kind === 'rabbit') { q.fear = 4; q.munch = 0; q.home = this.cover(q.pos).bush; } if (q.kind === 'mouse') { q.fear = 3; q.munch = 0; q.home = this.cover(q.pos).bush; } },
  lengthOf: e => snakeLen(e),
  up_snake(e, dt) {
    if (e.up) return this.up_climb(e, dt);
    const len = snakeLen(e), sp = (e.dash ? T.snake.burst : T.snake.speed * (e.pace || 1)) * (.55 + .45 * e.grow), want = Math.min(1, e.move.length()) * sp * (e.st > 0 ? 0 : 1); e.v = lerp(e.v || 0, want, damp(5, dt));
    if (e.move.lengthSq() > 1e-4 && !(e.st > 0)) e.yaw = turn(e.yaw, Math.atan2(e.move.x, e.move.z), damp(4.5, dt)); e.ph = (e.ph || 0) + e.v * dt * 6.283 / (len * .4); const h = e.yaw + .55 * Math.cos(e.ph) * Math.min(1, e.v / .06); e.vel.set(Math.sin(h) * e.v, 0, Math.cos(h) * e.v); e.pos.addScaledVector(e.vel, dt); this.W.block(e.pos, this.thick(e)); const r = Math.hypot(e.pos.x, e.pos.z); if (r > EDGE) { e.pos.x *= EDGE / r; e.pos.z *= EDGE / r; }
    e.pos.y = Math.max(landH(e.pos.x, e.pos.z), -.004); const tr = e.trail, l = tr[0]; if (Math.hypot(l.x - e.pos.x, l.z - e.pos.z) > len / 70) { tr.unshift({ x: e.pos.x, z: e.pos.z }); if (tr.length > 150) tr.pop(); }
    if (e.st > 0) { e.st -= dt; const k = clamp(e.st / T.snake.strikeFull, 0, 1); e.reach = Math.sin(Math.pow(1 - k, .6) * Math.PI) * this.strikeReach(e); if (e.hit && k < .62) { const q = e.hit; e.hit = null; if (!q.kind) { if (!(q.dead > 0)) { this.takeCricket(e, q); e.lastAte = 'cricket'; e.ate = this.t; } } else if (!q.gone) { e.lastAte = q.kind; this.eat(e, q); if (q.gone) e.bulge = .04; } } } else e.reach = 0;
    const aim = e.prey || e.watch?.q || e.near, close = aim && !(aim.gone || aim.dead > 0) ? aim.pos.distanceTo(e.pos) : 9, hunt = close < T.snake.notice * 1.1 || e.ready; e.stalking = lerp(e.stalking || 0, hunt ? 1 : 0, damp(2.6, dt)); e.rear = lerp(e.rear || 0, e.st > 0 ? .6 : hunt ? 1.9 : e.prey ? 1 : .25, damp(2.6, dt)); e.coil = lerp(e.coil || 0, e.st > 0 ? 0 : hunt && close < this.strikeReach(e) * 1.9 ? 1 : hunt ? .35 : 0, damp(e.st > 0 ? 16 : 3.4, dt)); if (e.bulge) { e.bulge += dt * .028; if (e.bulge > .55) e.bulge = 0; } e.energy -= e.player ? dt * T.energyDrain * T.snake.hunger : 0; // a snake lasts long on one meal
  },

  // ----- lizard -----
  ai_lizard(e, dt) {
    e.move.set(0, 0, 0); e.timer -= dt; e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 5) return this.remove(e);
    if (e.fear > 0) { e.fear -= dt; e.move.set(Math.sin(e.flee), 0, Math.cos(e.flee)); e.dash = true; return; }
    const s = this.nearest(e.pos, 'snake', .8, q => q.vel.length() > .19 || q.pos.distanceTo(e.pos) < .17 || q.st > 0); if (s && Math.random() < dt * 5) { e.fear = rr(.8, 1.6); e.flee = Math.atan2(e.pos.x - s.pos.x, e.pos.z - s.pos.z) + rr(-.5, .5); e.home = this.homeFor(e.coat, e.pos); return; }
    const was = e.prey; e.prey = null; if (this.resting()) return; if (e.cool < 0) { const w = was && !this.bugSafe(was) && !(was.player && was.safe) && was.pos.distanceTo(e.pos) < 1.8 ? was : !e.bug && Math.random() < .6 ? this.bugFor(e, 1.2, true) : null; /* it keeps its eye on the one it chose */ if (w) { e.prey = w; e.dash = true; if (this.toward(e, w.pos) < this.biteReach(e) + .03) { this.witness(e); e.prey = null; if (w.player || Math.random() < .6) this.eat(e, w); else this.startle(w, e); e.cool = rr(12, 25); } else if ((e.chase = (e.chase || 0) + dt) > 4) { e.chase = 0; e.cool = 8; } return; } const c = e.bug && e.bug.dead <= 0 ? e.bug : this.nearCricket(e.pos, 1.1); e.bug = c; if (c) { const d = this.toward(e, c.pos); e.dash = true; if (d < this.biteReach(e)) { this.takeCricket(e, c); e.bug = null; e.cool = rr(5, 16); } else if ((e.chase = (e.chase || 0) + dt) > 5) { e.chase = 0; e.bug = null; e.cool = 4; } return; } e.cool = 1.5; }
    if (e.timer < 0) { e.timer = rr(3, 9); const h = e.home, a = rr(0, 6.28), r = Math.sqrt(Math.random()) * h.r * .75; e.goal = { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r }; } // dart, then bask
    if (e.goal) { const d = this.toward(e, e.goal); if (d < .05) { e.goal = null; e.move.set(0, 0, 0); } else e.dash = d > .3; }
  },
  biteReach: e => .022 + .045 * e.grow,
  up_lizard(e, dt) {
    const L = T.lizard, sp = (e.dash ? L.run : L.walk * (e.pace || 1)) * (.5 + .5 * e.grow), p = e.pos, W = this.W; e.vel.x = lerp(e.vel.x, e.move.x * sp, damp(11, dt)); e.vel.z = lerp(e.vel.z, e.move.z * sp, damp(11, dt)); const s = Math.hypot(e.vel.x, e.vel.z);
    if (s > .004) { const y0 = W.climb(p.x, p.z), st = s * dt, nx = p.x + e.vel.x / s * Math.max(st, .006), nz = p.z + e.vel.z / s * Math.max(st, .006), rise = (W.climb(nx, nz) - y0) / Math.max(st, .006), k = dt / Math.sqrt(1 + rise * rise); const ox = p.x, oz = p.z; p.x += e.vel.x * k; p.z += e.vel.z * k; W.block(p, this.thick(e) || true); if (landH(p.x, p.z) < .004 && landH(p.x, p.z) < landH(ox, oz)) { this.dry(p, ox, oz); if (e.fear > 0) e.flee += 1; e.goal = null; } e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(13, dt)); }
    const g = W.climb(p.x, p.z), q = .03, sl = (W.climb(p.x + Math.sin(e.yaw) * q, p.z + Math.cos(e.yaw) * q) - W.climb(p.x - Math.sin(e.yaw) * q, p.z - Math.cos(e.yaw) * q)) / (2 * q); p.y = p.y > g + .3 ? Math.max(g, p.y - 3 * dt) : lerp(p.y, g, damp(26, dt)); e.pitch = lerp(e.pitch, -Math.atan(clamp(sl, -2.5, 2.5)), damp(12, dt)); e.walk = (e.walk || 0) + s * dt * 150 / (.4 + .6 * e.grow); e.energy -= e.player ? dt * T.energyDrain * .65 : 0;
    if (s > .2) { const c = this.nearCricket(p, .16); if (c && !c.hold && !c.air && Math.random() < dt * .7) this.hopCricket(c, p); }
  },

  // ----- keeping numbers steady -----
  balanceLand() {
    const { season: s, through: p } = this.env, late = s === 2 && p > .75, far = e => !this.eye || e.pos.distanceTo(this.eye) > 4; if (s === 3) return;
    if (late) { for (const k of ['snake', 'lizard']) for (const e of this.of(k)) if (!e.player && !e.staged && far(e)) { this.remove(e); break; } return; } // going underground for the winter
    if (this.count('snake') < T.min.snake) { const e = this.addSnake(Math.floor(Math.random() * 3), { at: this.landSpot(1, 7, 11) }); e.goal = null; } if (this.count('lizard') < T.min.lizard) this.addLizard(Math.floor(Math.random() * 2), { grow: rr(.3, 1) });
    for (const k of ['snake', 'lizard']) { const l = this.of(k).filter(e => !e.player && !e.staged), x = l.length - T.max[k]; if (x > 0) l.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; }); }
  },
  settleLand(s, refill) {
    if (s === 3) { for (const k of ['snake', 'lizard', 'clutch']) for (const e of this.of(k)) if (!e.player) this.remove(e); return; }
    if (refill || s === 0) { for (let i = this.count('snake'); i < T.start.snake; i++) this.addSnake(i, { grow: rr(.7, 1) }); for (let i = this.count('lizard'); i < T.start.lizard; i++) this.addLizard(i, { grow: rr(.4, 1) }); }
  },
};
