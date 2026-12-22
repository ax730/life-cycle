// Nests: one woven nest, built once and shared by every bird that nests, scaled to its owner.
// Woven twigs, sticks poking out, dry grass and cat-tail fluff inside, a few leaves. Ducks get a ground nest of grass and down.
// Far away it swaps to a plain cup of a few hundred triangles; further still it is not drawn at all.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patch } from './world.js';

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const vn = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (vn(ix, iy) * (1 - u) + vn(ix + 1, iy) * u) * (1 - v) + (vn(ix, iy + 1) * (1 - u) + vn(ix + 1, iy + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.1 + 5, y * 2.1 + 3) * .3 + noise(x * 4.3, y * 4.3) * .1;
function paint(g, fn) { const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i), i); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }
const place = (g, x, y, z, rx, ry, rz) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));

// In the model the nest is about 1.12 across. Real outer width of each owner's nest, in metres:
const WIDE = { wren: .11, sparrow: .13, robin: .16, raven: .7, hawk: .8, owl: .75, duck: .3 };
export const nestScale = (of, coat) => (WIDE[of === 'bird' ? coat : of] || .14) / 1.12;
// real egg length in metres, how many, and their colour
const EGG = { wren: [.017, 4, '#dcb7a3'], sparrow: [.021, 4, '#d9d4c4'], robin: [.028, 4, '#5db4bd'], raven: [.05, 4, '#a9b896'], hawk: [.06, 2, '#e6e0cf'], owl: [.056, 2, '#f0ece2'], duck: [.057, 7, '#d6d4b4'] };
// the cup's shape: outside from the bottom up to the rim, then the inside down to the middle
const PROF = [[0, -.24], [.2, -.23], [.36, -.17], [.48, -.06], [.55, .06], [.54, .12], [.46, .135], [.41, .1], [.35, .05], [.29, -.01], [.22, -.06], [.12, -.085], [0, -.09]].map(([x, y]) => new THREE.Vector2(x, y));
const BARK = ['#6b5236', '#7d6444', '#5a4630', '#8a7353', '#4a3b2a', '#9b8766', '#736a5c'], GRASS = ['#a8935f', '#b9a676', '#8f7a52', '#c7b88f', '#9d8a5a', '#7f7046'];

function twig(pts, r, tip, seg, tones) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, r, 3, false), p = g.attributes.position;
  for (let j = 0; j <= seg; j++) { const c = curve.getPointAt(j / seg), k = 1 - (1 - tip) * (j / seg); for (let i = 0; i < 4; i++) { const n = j * 4 + i; p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k); } }
  const base = new THREE.Color(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(rr(.8, 1.15)); g.computeVertexNormals();
  return paint(g, (c, x, y, z) => c.copy(base).multiplyScalar(.82 + noise(x * 40, z * 40 + y * 40) * .36));
}
function leaf(len, wid, color) {
  const g = new THREE.BufferGeometry(), v = [], ix = [], N = 4;
  for (let i = 0; i <= N; i++) { const t = i / N, w = Math.sin(t * Math.PI) * wid * (1 - t * .25), y = t * len, bend = -t * t * len * .35; v.push(0, y, bend, w, y, bend + w * .45, -w, y, bend + w * .45); }
  for (let i = 0; i < N; i++) { const a = i * 3, b = a + 3; ix.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, a + 2, b + 2, b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const base = new THREE.Color(color), c = new Float32Array(v.length), col = new THREE.Color(); for (let i = 0; i < v.length / 3; i++) { col.copy(base).multiplyScalar(i % 3 === 0 ? .8 : 1.05); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const flat = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g), false);

// the near nest: 'twig' for tree and bush nests, 'down' for the duck's nest on the ground
function build(type) {
  seed = type === 'down' ? 21 : 7; const down = type === 'down', parts = [], ringR = y => .44 + .12 * Math.sin(Math.min(1, (y + .22) / .34) * Math.PI * .5);
  parts.push(paint(new THREE.LatheGeometry(PROF.slice(0, 5), 32), (c, x, y, z) => c.set(down ? '#6e5c3c' : '#4b3a28').multiplyScalar(.8 + fbm(x * 40, z * 40 + y * 9) * .35)));
  for (let i = 0; i < (down ? 120 : 150); i++) { // woven around the cup
    const y = rr(-.2, .13), a = rr(0, Math.PI * 2), len = rr(.45, .95), R = ringR(y) + rr(-.04, .05), arc = len / R, tilt = rr(-.12, .12), pts = [];
    for (let k = 0; k <= 4; k++) { const t = k / 4, ang = a - arc / 2 + arc * t, rad = R + Math.sin(t * Math.PI) * rr(-.015, .03) + (t - .5) * rr(-.08, .08); pts.push(new THREE.Vector3(Math.cos(ang) * rad, y + (t - .5) * tilt + rr(-.008, .008), Math.sin(ang) * rad)); }
    parts.push(twig(pts, down ? rr(.006, .01) : rr(.008, .016), rr(.35, .7), 5, down ? GRASS : BARK));
  }
  for (let i = 0; i < (down ? 10 : 22); i++) { // sticks or stems poking out
    const a = rr(0, Math.PI * 2), y0 = rr(-.18, .12), r0 = ringR(y0) - .04, out = rr(.18, .42), up = y0 > 0 ? rr(-.02, .16) : rr(-.18, .04), side = rr(-.5, .5), pts = [];
    for (let k = 0; k <= 3; k++) { const t = k / 3, ang = a + side * t * .6, rad = r0 + out * t; pts.push(new THREE.Vector3(Math.cos(ang) * rad, y0 + up * t + Math.sin(t * 3) * .01, Math.sin(ang) * rad)); }
    parts.push(twig(pts, down ? .007 : rr(.009, .015), .2, 4, down ? GRASS : BARK));
    if (!down && rnd() < .4) { const t = rr(.4, .7), b = pts[1].clone().lerp(pts[2], t), dir = new THREE.Vector3(Math.cos(a + 1.2), rr(0, .5), Math.sin(a + 1.2)).multiplyScalar(rr(.07, .13)); parts.push(twig([b, b.clone().addScaledVector(dir, .5), b.clone().add(dir)], .006, .2, 2, BARK)); }
  }
  for (let i = 0; i < 70; i++) { // dry grass and fine stems inside
    const a = rr(0, Math.PI * 2), y = rr(-.07, .12), R = Math.max(.08, .215 + (y + .06) * 1.27 - .012), arc = rr(.5, 1.1) / R, pts = [];
    for (let k = 0; k <= 3; k++) { const t = k / 3, ang = a - arc / 2 + arc * t; pts.push(new THREE.Vector3(Math.cos(ang) * R, y + (t - .5) * rr(-.06, .06), Math.sin(ang) * R)); }
    parts.push(twig(pts, rr(.004, .007), .5, 4, down ? ['#e3ddd0', '#cfc6b4', '#b9ad92'] : GRASS));
  }
  if (down) for (let i = 0; i < 9; i++) { // tufts of soft down over the rim
    const a = rr(0, Math.PI * 2), r = rr(.42, .5), s = rr(.06, .1), g = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position;
    for (let n = 0; n < p.count; n++) { const k = .7 + noise(p.getX(n) * 3 + i, p.getZ(n) * 3 + p.getY(n) * 2) * .5; p.setXYZ(n, p.getX(n) * s * k * 1.4, p.getY(n) * s * k * .5, p.getZ(n) * s * k); }
    g.computeVertexNormals(); place(g, Math.cos(a) * r, rr(.1, .14), Math.sin(a) * r, 0, -a, 0); parts.push(paint(g, (c, x, yy, z) => c.set('#e9e5dc').multiplyScalar(.88 + noise(x * 60, z * 60) * .15)));
  }
  const LEAF = ['#8a6a3a', '#a08048', '#6f7a3c', '#7d5a34', '#5f8a3a', '#9a7444', '#837044'];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + rr(-.3, .3), y = rr(-.16, .06), r = ringR(y) + .02; parts.push(place(leaf(rr(.16, .24), rr(.05, .07), LEAF[i]), Math.cos(a) * r, y, Math.sin(a) * r, rr(.6, 1.4), -a + Math.PI / 2 + rr(-.6, .6), rr(-.5, .5))); }
  if (type === 'stick') for (let i = 0; i < 95; i++) { // big birds pile up sticks in the fork first, wide at the top and narrow at the foot
    const y0 = -.1 - Math.pow(rnd(), 1.3) * .5, r0 = .5 + (y0 + .1) * .7, a = rr(0, 6.283), w = rr(.5, 1.5) * (rnd() < .5 ? 1 : -1), r = rr(.75, 1.05) * Math.max(.1, r0), p = (g, k, y) => new THREE.Vector3(Math.cos(g) * r * k, y, Math.sin(g) * r * k), d = rr(-.1, .1); parts.push(twig([p(a, 1.12, y0 + d), p(a + w * .5, .9, y0), p(a + w, 1.12, y0 - d)], rr(.01, .019), .5, 4, BARK));
  }
  return flat(parts);
}
// the far nest: a rough cup and its lining, a few hundred triangles
function buildFar(type) { const down = type === 'down', g = paint(new THREE.LatheGeometry(PROF, 10), (c, x, y, z, i) => c.set(i % PROF.length >= 6 ? (down ? '#d8d2c2' : '#a8936a') : down ? '#7a6644' : '#5a4630').multiplyScalar(.85 + vn(i, 3) * .3)); if (type !== 'stick') return g.toNonIndexed(); return flat([g, paint(new THREE.CylinderGeometry(.48, .12, .5, 10, 1, true).translate(0, -.36, 0), (c, x, y, z, i) => c.set('#5a4630').multiplyScalar(.75 + vn(i, 5) * .3))]); }
function liningTex(down) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); seed = down ? 77 : 99;
  g.fillStyle = down ? '#c9c0ad' : '#9c875f'; g.fillRect(0, 0, 256, 256);
  const tones = down ? ['#e6e1d6', '#bdb39e', '#d6cfbf', '#a99d84', '#efebe3'] : ['#c9b78c', '#a8925f', '#7e6942', '#d8c9a2', '#8b7650'];
  for (let i = 0; i < 900; i++) { const x = rr(-40, 256), y = rr(0, 256), l = rr(30, 90); g.strokeStyle = tones[i % 5]; g.globalAlpha = rr(.5, .9); g.lineWidth = rr(.8, 2.2); for (const o of [0, -256]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + l / 2, y + rr(-6, 6), x + o + l, y + rr(-5, 5)); g.stroke(); } }
  g.globalAlpha = 1; for (let i = 0; i < (down ? 80 : 45); i++) { const x = rr(0, 256), y = rr(70, 256), r = rr(10, 26), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(238,230,212,.85)'); gr.addColorStop(.6, 'rgba(232,222,200,.45)'); gr.addColorStop(1, 'rgba(232,222,200,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1); t.anisotropy = 8; return t;
}

const SHARED = {}, EGGS = {}; let MAT = null, OLD = null;
function shared(type) {
  if (SHARED[type]) return SHARED[type]; MAT ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }));
  const lin = new THREE.LatheGeometry(PROF.slice(4), 32); lin.deleteAttribute('normal'); lin.computeVertexNormals();
  return SHARED[type] = { near: build(type), far: buildFar(type), lin, linM: patch(new THREE.MeshStandardMaterial({ map: liningTex(type === 'down'), roughness: .95, side: THREE.DoubleSide })) };
}
// the eggs of one kind, at their real size inside a nest of that kind
function eggs(key, k) {
  if (EGGS[key]) return EGGS[key]; const [len, n, color] = EGG[key], e = len / (.273 * k), w = .2 * e, ring = n < 2 ? 0 : w * (.55 + n * .11), l = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .4, inner = n > 5 && i === n - 1, x = inner ? 0 : Math.cos(a) * ring, z = inner ? 0 : Math.sin(a) * ring; const g = new THREE.SphereGeometry(.13 * e, 12, 9).scale(.78, .78, 1.05); g.rotateY(a + 1.2); g.translate(x, -.085 + .1 * e + (inner ? .03 * e : 0), z); l.push(paint(g, c => c.set(color).multiplyScalar(.95 + vn(i, 7) * .1))); }
  return EGGS[key] = flat(l);
}
// build everything once while the game loads, so laying eggs never makes the game stutter
export function warmNests() { shared('twig'); shared('down'); shared('stick'); for (const k of Object.keys(EGG)) eggs(k, nestScale(['wren', 'sparrow', 'robin'].includes(k) ? 'bird' : k, k)); }

export function makeNest(of, coat) {
  const type = of === 'duck' ? 'down' : of === 'bird' ? 'twig' : 'stick', S = shared(type), key = of === 'bird' ? coat : of, k = nestScale(of, coat), root = new THREE.Group();
  if (of === 'owl' && !OLD) { OLD = MAT.clone(); OLD.onBeforeCompile = MAT.onBeforeCompile; OLD.customProgramCacheKey = MAT.customProgramCacheKey; OLD.color.set('#a9a7a0'); OLD.lin = S.linM.clone(); OLD.lin.onBeforeCompile = S.linM.onBeforeCompile; OLD.lin.customProgramCacheKey = S.linM.customProgramCacheKey; OLD.lin.color.set('#8d8270'); } /* an owl builds nothing: it takes over an old nest, grey and flattened by the weather */ const M = of === 'owl' ? OLD : MAT, near = new THREE.Mesh(S.near, M), lining = new THREE.Mesh(S.lin, of === 'owl' ? OLD.lin : S.linM), far = new THREE.Mesh(S.far, M), egg = new THREE.Mesh(eggs(EGG[key] ? key : 'sparrow', k), MAT);
  near.castShadow = true; for (const m of [near, lining, far, egg]) { m.receiveShadow = true; root.add(m); } far.visible = false;
  if (of === 'duck') { for (const m of [near, lining, far]) m.scale.y = .6; egg.position.y = .036; } // a shallow scrape on the ground
  if (of === 'owl') for (const m of [near, lining, far]) { m.scale.y = .86; m.rotation.z = .05; }
  let lod = 0; // 0 near, 1 far, 2 hidden
  return { root, size: k, eggs: egg, lod(d) { const w = k * 1.12, l = d < w * 45 ? 0 : d < w * 260 ? 1 : 2; if (l === lod) return; lod = l; near.visible = lining.visible = l === 0; far.visible = l === 1; egg.visible = l < 2 && !root.userData.hatched; } , hatched() { root.userData.hatched = true; egg.visible = false; } };
}
