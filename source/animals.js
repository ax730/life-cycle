// Procedural animal bodies. All face +Z. Each builder returns { root, pose(...) }.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, paint, fbm, C, clamp, lerp, smooth, U, canvas, rng } from './world.js';

const V = new THREE.Vector3();
// Smooth organic tube. stations: [z, centreY, halfWidth, heightUp, heightDown]
export function loft(st, rings = 28, seg = 24, color) {
  const pos = [], idx = [], curves = [0, 1, 2, 3, 4].map(k => st.map(s => s[k]));
  const cr = (a, t) => { const f = t * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), u = f - i, p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(a.length - 1, i + 2)]; return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); };
  for (let i = 0; i <= rings; i++) { const [z, y, w, hu, hd] = curves.map(c => cr(c, i / rings)); for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, s = Math.sin(a); pos.push(Math.cos(a) * Math.max(.001, w), y + s * Math.max(.001, s > 0 ? hu : hd), z); } }
  const up = st[st.length - 1][0] > st[0][0];
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; up ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return color ? paint(g, color) : g;
}
export const limb = (L, r0, r1, color, bulge = 1.15) => loft([[-r0 * .6, 0, .001, .001, .001], [0, 0, r0, r0, r0], [L * .35, 0, lerp(r0, r1, .3) * bulge, lerp(r0, r1, .3) * bulge, lerp(r0, r1, .3) * bulge], [L, 0, r1, r1, r1], [L + r1 * .6, 0, .001, .001, .001]], 14, 10, color);
export const ball = (x, y, z, r, color, sx = 1, sy = 1, sz = 1, a = 18, b = 14) => { const g = new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z); g.deleteAttribute('uv'); return paint(g, c => c.set(color)); };
export const join = a => mergeGeometries(a.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
// One simple body for an animal so far away that it is only a few pixels tall: all its parts in one piece.
const LITE = new Map(), liteMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }));
export function liteBody(root, key) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), l = [], seen = o => { for (; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };
  root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && seen(o) && !Array.isArray(o.material) && !(o.material.transparent && o.material.opacity < .9)) l.push(o); }); if (!l.length) return null;
  const main = l.reduce((a, b) => a.geometry.attributes.position.count >= b.geometry.attributes.position.count ? a : b); if (main.material.map) return null; const ref = main.material.color;
  if (!LITE.has(key)) LITE.set(key, mergeGeometries(l.map(o => { const s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, n = s.attributes.position.count, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), v = o.material.vertexColors && s.attributes.color, k = o.material.color;
    g.setAttribute('position', s.attributes.position.clone()); g.setAttribute('normal', s.attributes.normal.clone()); for (let i = 0; i < n; i++) { if (o.material.map) { c[i * 3] = .08; c[i * 3 + 1] = .06; c[i * 3 + 2] = .035; } else { c[i * 3] = (v ? v.getX(i) : 1) * k.r / ref.r; c[i * 3 + 1] = (v ? v.getY(i) : 1) * k.g / ref.g; c[i * 3 + 2] = (v ? v.getZ(i) : 1) * k.b / ref.b; } } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); })));
  const m = liteMat.clone(); m.onBeforeCompile = liteMat.onBeforeCompile; m.customProgramCacheKey = liteMat.customProgramCacheKey; m.color.copy(ref); return mesh(LITE.get(key), m);
}
export const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const skinFrag = (k, f) => `diffuseColor.rgb*=1.-${k.toFixed(2)}+${(k * 1.9).toFixed(2)}*texture2D(uNoise,vLP.xz*${f.toFixed(2)}+vLP.y*${(f * .7).toFixed(2)}).r;`;
const local = { vertDecl: 'varying vec3 vLP;', vert: 'vLP=position;' };
export const withLocal = (mat, frag, o = {}) => { patch(mat, { ...local, frag, ...o }); const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;'); }; return mat; };

// ---------- frog ----------
const FG = {};
function frogGeo() {
  if (FG.body) return FG;
  const top = C('#4f7a26'), side = C('#7f9440'), belly = C('#e2dcb4'), dark = C('#2a3814'), band = C('#4d5f26');
  const skin = (c, x, y, z) => {
    const u = smooth(.2, .42, y), n = fbm(x * 5 + 30, z * 5 + 12, 3), m = fbm(Math.abs(x) * 9 + 3, z * 8 + 50, 2);
    c.copy(belly).lerp(side, smooth(.16, .3, y)).lerp(top, u * .9).multiplyScalar(.8 + n * .4);
    c.lerp(dark, smooth(.56, .64, m) * smooth(.22, .36, y) * .85);
    c.lerp(C('#a9b060'), smooth(.035, .0, Math.abs(Math.abs(x) - .17 + z * .05)) * smooth(.34, .44, y) * smooth(-.5, -.2, z) * .7); // back ridges
    if (z > .2) c.lerp(dark, smooth(.016, .004, Math.abs(y - (.375 + (z - .2) * .05))) * .8);
  };
  const body = loft([[-.6, .22, .001, .001, .001], [-.55, .22, .13, .09, .08], [-.36, .27, .25, .18, .16], [-.1, .34, .34, .23, .24], [.14, .4, .345, .2, .25], [.34, .42, .315, .155, .2], [.5, .405, .22, .1, .13], [.585, .39, .1, .045, .06], [.605, .385, .001, .001, .001]], 56, 44, skin);
  const lids = [], eyes = [];
  for (const s of [-1, 1]) {
    lids.push(paint(new THREE.SphereGeometry(.112, 20, 16).scale(.95, 1, 1.1).translate(s * .198, .545, .288), (c, x, y, z) => skin(c, x, .5, z)));
    lids.push(paint(new THREE.SphereGeometry(.055, 16, 12).scale(.35, 1, 1).translate(s * .318, .43, .16), c => c.set('#6b5a2c')));
    eyes.push(new THREE.SphereGeometry(.1, 24, 18).rotateY(s > 0 ? -.5 : Math.PI + .5).translate(s * .232, .557, .312));
  }
  FG.body = join([body, ...lids]); FG.eyes = mergeGeometries(eyes);
  const leg = (c, x, y, z) => { skin(c, x * 2 + 1, .42 + y * 1.3, z * 2); c.lerp(dark, smooth(.2, .7, Math.sin(z * 34)) * .5); };
  FG.thigh = limb(.4, .105, .06, leg, 1.25); FG.shin = limb(.42, .06, .036, leg, 1.35);
  const foot = (L, n, spread, r, web) => { const a = [limb(L * .42, r * 1.1, r, leg)]; const tips = []; for (let i = 0; i < n; i++) { const A = lerp(-spread, spread, i / (n - 1)), l = L * (.62 - Math.abs(i / (n - 1) - .6) * .3); a.push(limb(l, r * .62, r * .42, leg).rotateY(A).translate(0, 0, L * .4)); tips.push([Math.sin(A) * l, Math.cos(A) * l + L * .4]); a.push(ball(tips[i][0], 0, tips[i][1], r * .62, '#8c9450')); }
    if (web) { const p = []; for (let i = 0; i < n - 1; i++) { const [a0, b0] = tips[i], [a1, b1] = tips[i + 1], mx = (a0 + a1) / 2 * .8, mz = ((b0 + b1) / 2 - L * .4) * .8 + L * .4; p.push(0, 0, L * .38, a0 * .95, 0, b0 * .97, mx, 0, mz, 0, 0, L * .38, mx, 0, mz, a1 * .95, 0, b1 * .97); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); a.push(paint(g, c => c.set('#7f8a48'))); }
    return join(a); };
  FG.foot = foot(.5, 5, .55, .034, true); FG.upper = limb(.2, .072, .048, leg); FG.lower = limb(.2, .05, .036, leg); FG.hand = foot(.2, 4, .9, .026, false);
  FG.throat = paint(new THREE.SphereGeometry(.17, 20, 16).scale(1.1, .8, 1), c => c.set('#e6dfae'));
  FG.eyeTex = canvas(256, 128, (g, w, h) => { g.fillStyle = '#20180a'; g.fillRect(0, 0, w, h); const a = g.createRadialGradient(128, 64, 6, 128, 64, 48); a.addColorStop(0, '#f0c650'); a.addColorStop(.6, '#c8922a'); a.addColorStop(1, '#3a260c'); g.fillStyle = a; g.beginPath(); g.ellipse(128, 64, 46, 44, 0, 0, 7); g.fill(); const r = rng(2); g.strokeStyle = 'rgba(60,34,8,.5)'; for (let i = 0; i < 60; i++) { const t = r() * 7; g.beginPath(); g.moveTo(128 + Math.cos(t) * 18, 64 + Math.sin(t) * 14); g.lineTo(128 + Math.cos(t) * 44, 64 + Math.sin(t) * 42); g.stroke(); } g.fillStyle = '#050403'; g.beginPath(); g.ellipse(128, 64, 28, 15, 0, 0, 7); g.fill(); });
  FG.eyeM = patch(new THREE.MeshPhysicalMaterial({ map: FG.eyeTex, roughness: .08, clearcoat: 1, clearcoatRoughness: .04 }));
  FG.skinM = withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .55, clearcoatRoughness: .28, side: THREE.DoubleSide }), skinFrag(.28, 1.9));
  FG.tongueM = patch(new THREE.MeshStandardMaterial({ color: 0xd9657a, roughness: .3 }));
  FG.tongue = new THREE.CylinderGeometry(.03, .045, 1, 8).rotateX(Math.PI / 2).translate(0, 0, .5); FG.tip = new THREE.SphereGeometry(.085, 10, 8);
  return FG;
}
export function makeFrog() {
  const G = frogGeo(), root = new THREE.Group(), tint = .85 + Math.random() * .3, skin = G.skinM.clone(); skin.onBeforeCompile = G.skinM.onBeforeCompile; skin.customProgramCacheKey = G.skinM.customProgramCacheKey; skin.color.setRGB(tint * (.9 + Math.random() * .35), tint, tint * .9);
  const body = new THREE.Group(); root.add(body); body.add(mesh(G.body, skin), mesh(G.eyes, G.eyeM, false));
  const throat = mesh(G.throat, skin, false); throat.position.set(0, .3, .33); body.add(throat);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const j = (g, par, z, x = 0, y = 0) => { const o = new THREE.Group(); o.rotation.order = 'YXZ'; o.position.set(x, y, z); o.add(mesh(g, skin)); par.add(o); return o; };
    const t = j(G.thigh, body, -.4, s * .15, .24), k = j(G.shin, t, .4), f = j(G.foot, k, .42); legs.push([s, t, k, f]);
    const u = j(G.upper, body, .16, s * .24, .27), l = j(G.lower, u, .2), h = j(G.hand, l, .2); arms.push([s, u, l, h]);
  }
  const tongue = new THREE.Group(), tm = mesh(G.tongue, G.tongueM), tp = mesh(G.tip, G.tongueM); tongue.add(tm, tp); tongue.visible = false;
  return {
    root, body, tongue, skin,
    // fold 1 = sitting, 0 = fully stretched
    pose(fold, breath, croak, pitch, walk) {
      for (const [s, t, k, f] of legs) { const q = clamp(fold + (walk ? Math.sin(walk + s) * .16 : 0), 0, 1); t.rotation.set(lerp(.12, .02, q), s * lerp(2.9, .85, q), 0); k.rotation.set(lerp(0, .3, q), s * lerp(-.1, 2.45, q), 0); f.rotation.set(lerp(.1, -.16, q), s * lerp(.15, -2.75, q), 0); }
      for (const [s, u, l, h] of arms) { const w = walk ? Math.sin(walk + s * 1.57) * .35 : 0; u.rotation.set(lerp(.1, .85, fold), s * lerp(2.6, 1.15 + w, fold), 0); l.rotation.set(lerp(0, .5, fold), s * lerp(.1, -.75, fold), 0); h.rotation.set(lerp(0, -1.2, fold), s * -.2, 0); }
      body.position.y = fold * -.03; body.rotation.x = pitch - fold * .16; throat.scale.setScalar(.72 + breath * .12 + croak * .75); throat.position.z = .33 + croak * .05;
    },
  };
}

// ---------- tadpole ----------
const TG = {};
function tadGeo() {
  if (TG.body) return TG;
  const col = (c, x, y, z) => { c.set('#3a3220').lerp(C('#6f6236'), fbm(x * 14 + 5, z * 14 + y * 9 + 20, 2) * .8); if (z > -.1) c.lerp(C('#a39a6a'), smooth(-.02, -.13, y) * .7); };
  TG.body = loft([[.36, 0, .001, .001, .001], [.33, 0, .09, .07, .06], [.2, 0, .175, .14, .14], [.02, 0, .19, .155, .165], [-.14, 0, .12, .12, .12], [-.26, 0, .05, .08, .08], [-.55, .01, .032, .06, .06], [-.85, .02, .018, .035, .035], [-1.1, .02, .001, .001, .001]], 48, 22, col);
  const n = 26, p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, z = lerp(-.12, -1.2, t), h = .19 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .8) + .004; p.push(0, h + .01, z, 0, .01, z, 0, -h * .85, z); if (i < n) { const a = i * 3; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
  TG.fin = new THREE.BufferGeometry(); TG.fin.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); TG.fin.setIndex(ix); TG.fin.computeVertexNormals(); paint(TG.fin, (c, x, y, z) => c.set('#8b8050').multiplyScalar(.6 + fbm(y * 30, z * 18 + 50, 2) * .9));
  TG.eyes = join([-1, 1].flatMap(s => [ball(s * .135, .07, .2, .042, '#c9a04a'), ball(s * .155, .075, .21, .03, '#060504')]));
  const lc = (c, x, y, z) => c.set('#5b5a2c').multiplyScalar(.7 + fbm(z * 20, x * 20, 2) * .6);
  TG.hind = join([limb(.17, .04, .025, lc).rotateY(.9), limb(.17, .026, .017, lc).rotateY(2.9).translate(Math.sin(.9) * .17, 0, Math.cos(.9) * .17), limb(.15, .02, .012, lc).scale(2, .6, 1).rotateY(.9).translate(Math.sin(.9) * .17 + Math.sin(2.9) * .17, 0, Math.cos(.9) * .17 + Math.cos(2.9) * .17)]);
  TG.front = join([limb(.12, .026, .016, lc).rotateY(1.1), limb(.09, .016, .01, lc).scale(1.8, .6, 1).rotateY(.5).translate(Math.sin(1.1) * .12, 0, Math.cos(1.1) * .12)]);
  return TG;
}
export function makeTadpole() {
  const G = tadGeo(), uni = { uWag: { value: 0 }, uAmp: { value: .1 }, uTail: { value: 1 } }, root = new THREE.Group();
  const o = { uniforms: uni, vertDecl: 'varying vec3 vLP; uniform float uWag,uAmp,uTail;', vert: 'vLP=position; { float q=max(0.,-position.z-.1); transformed.x+=sin(uWag-position.z*-5.)*uAmp*pow(q,1.1); if(position.z<-.1){ transformed.z=-.1-q*uTail; transformed.y*=mix(.4,1.,uTail); } }' };
  const bm = withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }), skinFrag(.3, 3), o);
  const fm = withLocal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }), '', o);
  const legM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); patch(legM);
  root.add(mesh(G.body, bm), mesh(G.fin, fm, false), mesh(G.eyes, legM, false));
  const hind = [], front = []; for (const s of [-1, 1]) { const h = new THREE.Group(); h.scale.x = s; h.position.set(s * .07, -.04, -.17); h.add(mesh(G.hind, legM)); const f = new THREE.Group(); f.position.set(s * .13, -.07, .06); f.add(mesh(G.front, legM)); root.add(h, f); hind.push([s, h]); front.push([s, f]); }
  legM.side = THREE.DoubleSide;
  return { root, pose(wag, amp, g) { uni.uWag.value = wag; uni.uAmp.value = amp; uni.uTail.value = 1 - .75 * smooth(.82, 1, g);
    const h = smooth(.45, .75, g), f = smooth(.72, .9, g); hind.forEach(([s, o]) => { o.visible = h > .01; o.scale.set(s * h, h, h); o.rotation.y = s * Math.sin(wag * .5) * .25; }); front.forEach(([s, o]) => { o.visible = f > .01; o.scale.set(s * f, f, f); }); } };
}

// ---------- dragonfly larva ----------
const LG = {};
function larvaGeo() {
  if (LG.body) return LG;
  const col = (c, x, y, z) => { c.set('#4d4426').lerp(C('#8a7a45'), fbm(x * 12 + 8, z * 12 + 30, 3)); if (z < -.02) c.multiplyScalar(.72 + .5 * smooth(-.5, .6, Math.sin(z * 62))); c.lerp(C('#2e2814'), smooth(.05, .02, Math.abs(x)) * smooth(.0, .1, y) * .6); };
  const p = [loft([[-.74, 0, .001, .001, .001], [-.68, 0, .05, .04, .03], [-.5, 0, .15, .085, .05], [-.28, 0, .185, .11, .06], [-.08, 0, .135, .1, .06], [.06, .01, .14, .12, .08], [.2, .01, .12, .11, .08], [.28, 0, .06, .06, .05], [.34, 0, .12, .075, .06], [.43, 0, .125, .07, .055], [.5, 0, .06, .04, .035], [.515, 0, .001, .001, .001]], 60, 26, col)];
  for (const a of [-.3, 0, .3]) p.push(limb(.13, .016, .003, col).rotateY(Math.PI + a).translate(0, 0, -.68));
  for (const s of [-1, 1]) { p.push(ball(s * .11, .04, .42, .055, '#241d0c', 1, .9, 1.1), limb(.12, .009, .004, col).rotateY(s * .5).translate(s * .04, .04, .49)); for (const k of [0, 1]) p.push(loft([[0, 0, .03, .01, .01], [-.12, .01, .05, .014, .01], [-.27, 0, .035, .01, .008], [-.33, 0, .001, .001, .001]], 10, 10, (c) => c.set('#3a321a')).rotateY(s * -.12).translate(s * (.06 + k * .035), .12 - k * .015, .05 - k * .03)); }
  LG.body = join(p);
  LG.up = limb(.24, .026, .017, col); LG.lo = limb(.3, .018, .006, col);
  LG.arm = join([limb(.5, .035, .03, col).scale(1.2, .6, 1), limb(.2, .02, .006, col).rotateY(.5).translate(.03, 0, .48), limb(.2, .02, .006, col).rotateY(-.5).translate(-.03, 0, .48)]);
  LG.m = withLocal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), skinFrag(.4, 3.2));
  return LG;
}
export function makeLarva() {
  const G = larvaGeo(), root = new THREE.Group(), legs = []; root.add(mesh(G.body, G.m));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = new THREE.Group(), b = new THREE.Group(); a.rotation.order = b.rotation.order = 'YXZ'; a.position.set(s * .1, 0, .22 - i * .11); b.position.z = .24; a.add(mesh(G.up, G.m), b); b.add(mesh(G.lo, G.m)); root.add(a); legs.push([s, i, a, b]); }
  const arm = mesh(G.arm, G.m); arm.position.set(0, -.05, .4); root.add(arm);
  return { root, material: G.m, pose(walk, tuck, strike) { for (const [s, i, a, b] of legs) { const w = Math.sin(walk + i * 2.1 + (s > 0 ? 3.14 : 0)); a.rotation.set(lerp(-.45 - Math.max(0, w) * .2, .1, tuck), s * lerp(.75 + i * .65 + w * .28, 2.8, tuck), 0); b.rotation.set(lerp(1.15, .1, tuck), s * .1, 0); } arm.scale.set(1, 1, .12 + strike * 2.4); } };
}

// ---------- dragonfly ----------
const DG = {};
function dragGeo() {
  if (DG.wingT) return DG;
  DG.wingT = canvas(512, 160, (g, w, h) => { const r = rng(6); g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(4, 70); g.bezierCurveTo(120, 18, 330, 10, 470, 34); g.bezierCurveTo(520, 50, 515, 92, 450, 118); g.bezierCurveTo(330, 156, 130, 146, 40, 112); g.closePath(); g.save(); g.clip(); g.fillStyle = 'rgba(222,236,238,.40)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,24,16,.8)'; g.lineWidth = 1.1; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 72 + i * 4); g.bezierCurveTo(150, 34 + i * 14, 330, 22 + i * 15, 512, 40 + i * 12); g.stroke(); } for (let i = 0; i < 150; i++) { const x = 20 + r() * 490, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 8 - 4, y + 15); g.stroke(); } g.fillStyle = 'rgba(60,34,14,.95)'; g.fillRect(405, 18, 34, 13); g.restore(); g.strokeStyle = 'rgba(28,20,12,.95)'; g.lineWidth = 4; g.stroke(); });
  const wing = (L, W) => { const g = new THREE.PlaneGeometry(L, W, 8, 2).rotateX(-Math.PI / 2).translate(L / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) / L * 3.1) * .02); g.computeVertexNormals(); return g; };
  DG.fore = wing(1.02, .3); DG.hind = wing(.96, .37);
  DG.wingM = patch(new THREE.MeshPhysicalMaterial({ map: DG.wingT, transparent: true, side: THREE.DoubleSide, roughness: .15, iridescence: 1, emissive: 0x2a3436, iridescenceIOR: 1.4, depthWrite: false }), { flat: true });
  return DG;
}
const COATS = {
  turquoise: { a: '#16c9ac', b: '#0b6258', thorax: '#1fae98', eye: ['#0b4f48', '#45e0c4'] },
  rust: { a: '#cf6a1c', b: '#6e3210', thorax: '#a8561f', eye: ['#4a220c', '#c8702c'] },
  green: { a: '#18a548', b: '#07402c', thorax: '#1f8f3c', eye: ['#0a3a1c', '#4fd07a'] },
};
function dragBody(name) {
  const K = COATS[name], a = C(K.a), b = C(K.b), k = C('#15130d'), gr = C(K.thorax), e0 = C(K.eye[0]), e1 = C(K.eye[1]);
  const p = [loft([[-1.12, .02, .001, .001, .001], [-1.09, .02, .035, .03, .03], [-.95, .02, .05, .042, .04], [-.6, .01, .036, .036, .034], [-.3, .01, .042, .042, .042], [-.12, .01, .075, .07, .07], [-.02, .01, .07, .07, .07]], 60, 16, (c, x, y, z) => { c.copy(a).lerp(b, smooth(.0, -.05, y)); c.lerp(k, smooth(.8, 1, Math.sin(z * 50)) + smooth(.02, .0, Math.abs(x)) * smooth(.02, .05, y) * .7); }),
    loft([[-.1, 0, .001, .001, .001], [-.06, 0, .08, .08, .08], [.08, .03, .125, .14, .13], [.22, .03, .115, .12, .13], [.32, .02, .05, .05, .05], [.34, .02, .001, .001, .001]], 24, 20, (c, x, y, z) => c.copy(gr).lerp(k, smooth(.7, .95, Math.sin((z + Math.abs(y) * .6) * 46)) * .85)),
    ball(0, .02, .39, .075, '#2b3416'), ball(0, -.025, .44, .05, '#9a9a48')];
  for (const s of [-1, 1]) { p.push(paint(new THREE.SphereGeometry(.098, 20, 16).scale(.95, 1.05, 1).translate(s * .075, .05, .4), (c, x, y) => c.copy(e0).lerp(e1, smooth(.0, .14, y)))); p.push(limb(.07, .012, .004, c => c.set('#15130d')).rotateY(Math.PI).translate(s * .02, .02, -1.09)); for (let i = 0; i < 3; i++) { const g = join([limb(.17, .014, .009, c => c.set('#1b1710')), limb(.17, .009, .004, c => c.set('#1b1710')).rotateX(1.15).translate(0, 0, .17)]); p.push(g.rotateX(.55).rotateY(s * (.35 + i * .55)).translate(s * .05, -.07, .24 - i * .08)); } }
  return join(p);
}
const bodies = {}; let coat = Math.floor(Math.random() * 3);
export function makeDragonfly() {
  const G = dragGeo(), name = Object.keys(COATS)[coat++ % 3], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  DG.bodyM ||= patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .28, metalness: .25, clearcoat: .8, clearcoatRoughness: .15, side: THREE.DoubleSide }));
  // metallic shell whose colour shifts with the viewing angle
  DG.shineM ||= patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .2, metalness: .5, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.5, side: THREE.DoubleSide }), { frag: 'float ir=abs(dot(normalize(vNormal),normalize(vViewPosition))); diffuseColor.rgb*=mix(mix(vec3(1.6,.55,5.5),vec3(.45,1.25,3.2),smoothstep(.1,.38,ir)),mix(vec3(1.,1.35,1.),vec3(3.6,1.35,.35),smoothstep(.72,.98,ir)),smoothstep(.36,.66,ir));' });
  body.add(mesh(bodies[name] ||= dragBody(name), name === 'green' ? DG.shineM : DG.bodyM));
  const wings = []; for (const s of [-1, 1]) for (const f of [0, 1]) { const o = new THREE.Group(); o.rotation.order = 'YZX'; o.position.set(s * .05, .15, f ? .2 : .08); const m = mesh(f ? G.fore : G.hind, G.wingM, true); m.scale.x = s; o.add(m); body.add(o); wings.push([s, f, o]); }
  return { root, body, pose(t, flap, pitch, bank) { for (const [s, f, o] of wings) { const a = flap ? Math.sin(t * 95 + f * 2) * .5 * flap + .12 : .02; o.rotation.set(0, s * (f ? -.14 : .12), s * a); } body.rotation.set(pitch, 0, bank); } };
}

// ---------- eggs ----------
export function makeEggs(n = 170) {
  const root = new THREE.Group(), jelly = new THREE.InstancedMesh(new THREE.SphereGeometry(.085, 12, 8), patch(new THREE.MeshPhysicalMaterial({ color: 0xcfe0c4, transparent: true, opacity: .33, roughness: .05, clearcoat: 1, depthWrite: false })), n), yolk = new THREE.InstancedMesh(new THREE.SphereGeometry(.024, 8, 6), patch(new THREE.MeshStandardMaterial({ color: 0x17130c, roughness: .5 })), n);
  const pts = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .85; pts.push([Math.cos(a) * r, (Math.random() - .5) * .5 * (1.1 - r), Math.sin(a) * r, Math.random() * 6]); }
  root.add(yolk, jelly); jelly.renderOrder = 3; const o = new THREE.Object3D();
  return { root, pose(t, age) { pts.forEach((p, i) => { o.position.set(p[0], p[1] + Math.sin(t + p[3]) * .02, p[2]); o.rotation.set(0, p[3] + Math.sin(t * 2 + p[3]) * age, 0); o.scale.setScalar(1); o.updateMatrix(); jelly.setMatrixAt(i, o.matrix); o.scale.set(1 - age * .25, 1 - age * .2, 1 + age * 1.3); o.updateMatrix(); yolk.setMatrixAt(i, o.matrix); }); jelly.instanceMatrix.needsUpdate = yolk.instanceMatrix.needsUpdate = true; if (!jelly.boundingSphere) { jelly.computeBoundingSphere(); yolk.computeBoundingSphere(); } } };
}
