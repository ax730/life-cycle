// Yellow garden spiders (Argiope aurantia) in their orb webs.
// Where they would really be: in sun, 30 cm to 1.5 m up, strung between stiff stems where insects fly. Cat-tails at the seep,
// thistles in the wildflower patch, reeds at the pond's edge, and two broken branches on the fallen giant.
// A web catches gnats, moths, fireflies and butterflies; a dragonfly often tears free. Songbirds pick the spider off its web.
// Webs appear in spring with small spiders, are biggest in late summer, and are gone by late autumn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { landH, rr, lerp } from './world.js';

const flat = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; }), false);
const tint = (g, c) => { const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

// ---------- the spider: about 540 triangles, built once ----------
let SP = null;
function spiderParts() {
  if (SP) return SP;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#1a1712'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#d9d4c2'; g.fillRect(0, 0, 256, 18); g.fillStyle = '#f2c21b';
  for (const [v, w] of [[.3, .12], [.52, .1], [.72, .08]]) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 30, v * 128, 22 - v * 10, w * 64, 0, 0, 7); g.fill(); g.globalAlpha = .55; for (const o of [0, 256]) { g.beginPath(); g.ellipse(o + s * 26, v * 128, 9, w * 45, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
  g.fillStyle = '#f7e9a8'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(128 + (i % 2 ? 13 : -13), 30 + i * 15, 3.5, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ab = new THREE.SphereGeometry(1, 8, 6); { const p = ab.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + y * .18; p.setXYZ(i, p.getX(i) * .62 * k, y * 1.05, p.getZ(i) * .5 * k); } ab.computeVertexNormals(); }
  ab.rotateX(Math.PI / 2).translate(0, 0, -1.25); { const p = ab.attributes.position, uv = ab.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.atan2(p.getX(i), p.getY(i)) / 6.283 + .5) % 1, (-p.getZ(i) - .2) / 2.1); }
  const parts = [tint(new THREE.SphereGeometry(.42, 6, 4).scale(1, .55, 1.1).translate(0, .05, .25), '#c9c3b0')];
  for (const s of [-1, 1]) parts.push(tint(new THREE.ConeGeometry(.06, .2, 3).rotateX(Math.PI / 2).translate(s * .08, -.02, .68), '#2a241c'), tint(new THREE.CylinderGeometry(.035, .03, .4, 3).rotateX(Math.PI / 2 - .4).rotateY(s * .35).translate(s * .16, .02, .7), '#3a3025'));
  const leg = (a, b) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), q = new THREE.CylinderGeometry(.045, .06, L, 3, 1).translate(0, L / 2, 0); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return q.translate(a.x, a.y, a.z); };
  for (const [z0, f, l, len] of [[.28, .82, .5, 2.7], [.2, .7, .68, 2.5], [.08, -.05, 1, 1.4], [-.05, -.78, .58, 2.3]]) for (const s of [-1, 1]) { // legs held in an X, in pairs
    const a = new THREE.Vector3(s * .25, .02, z0), dir = new THREE.Vector3(s * l, 0, f).normalize(), knee = a.clone().addScaledVector(dir, len * .42).add(new THREE.Vector3(0, .42, 0)), foot = a.clone().addScaledVector(dir, len).add(new THREE.Vector3(0, -.06, 0));
    parts.push(tint(leg(a, knee), '#3a2e1f'), tint(leg(knee, foot), '#b08a3a'), tint(leg(foot.clone().lerp(knee, .22), foot), '#1c1813'), tint(leg(knee.clone().lerp(foot, .35), knee.clone().lerp(foot, .45)), '#2a2218'));
  }
  return SP = { ab, abM: new THREE.MeshStandardMaterial({ map: tex, roughness: .45 }), rest: flat(parts), restM: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }) };
}
function makeSpider() { const S = spiderParts(), root = new THREE.Group(), inner = new THREE.Group(); inner.add(new THREE.Mesh(S.ab, S.abM), new THREE.Mesh(S.rest, S.restM)); root.add(inner); return { root, inner }; }

// ---------- the web: one 8-sided plane with a see-through painted texture ----------
let WEB = null, FRAME = [];
function webParts() {
  if (WEB) return WEB; const size = 512, c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), C = size / 2, R = size * .43; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = 30, spokes = Array.from({ length: N }, (_, i) => i / N * 6.283 + (rnd() - .5) * .08), edge = a => R * (.9 + .1 * Math.sin(a * 3 + 1));
  FRAME = spokes.map(a => [Math.cos(a) * edge(a) / C, -Math.sin(a) * edge(a) / C]); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= N; i++) { const a = spokes[i % N], r = edge(a); g[i ? 'lineTo' : 'moveTo'](C + Math.cos(a) * r, C + Math.sin(a) * r); } g.stroke();
  g.lineWidth = 1.1; for (const a of spokes) { g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.cos(a) * edge(a), C + Math.sin(a) * edge(a)); g.stroke(); }
  g.lineWidth = .8; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); for (let r = .93, k = 0; r > .16; k++) { const a = spokes[k % N], rr0 = r * edge(a); g[k ? 'lineTo' : 'moveTo'](C + Math.cos(a) * rr0, C + Math.sin(a) * rr0); r -= .033 / N * (1 + .25 * Math.sin(k * .7)) * (r > .5 ? 1.25 : .9); } g.stroke();
  g.lineWidth = .9; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); for (let r = .015, k = 0; r < .07; k++) { const a = spokes[k % N]; g[k ? 'lineTo' : 'moveTo'](C + Math.cos(a) * r * R, C + Math.sin(a) * r * R); r += .0018; } g.stroke();
  g.lineWidth = 2.2; for (const s of [-1, 1]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const y = C + s * (R * .1 + i * R * .022), w = R * (.05 + .02 * Math.sin(i)) * (1 - i / 22); g[i ? 'lineTo' : 'moveTo'](C + (i % 2 ? w : -w), y); } g.stroke(); } // the white zigzag
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return WEB = { geo: new THREE.CircleGeometry(1, 8), mat: new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .35, transparent: true, alphaTest: .05, side: THREE.DoubleSide, depthWrite: false, roughness: .3 }) };
}

const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), FOOD = { gnat: 1, moth: 2, firefly: 1, butterfly: 3, dragonfly: 3 };
export const SpiderLife = {
  initSpiders() {
    const W = this.W, sites = [], used = [], far = p => used.every(u => Math.hypot(u.x - p.x, u.z - p.z) > 2.5), stem = (s, h) => new THREE.Vector3(s.x, s.base + h, s.z);
    const pair = (l, lo, hi) => { const out = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const d = Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z); if (d > lo && d < hi) out.push([l[i], l[j], d]); } return out.sort(() => Math.random() - .5); };
    const take = (l, n, h0, h1, kind) => { for (const [a, b] of l) { if (n <= 0) break; const top = Math.min(a.top, b.top) - .12, h = Math.min(rr(h0, h1), top - Math.min(a.base, b.base)); if (h < .3) continue; const A = stem(a, h), B = stem(b, h); if (!far(A)) continue; sites.push([A, B, false, kind]); used.push(A); n--; } };
    // the seep: between its cat-tails
    take(pair(W.cattails || [], .15, .7), 2, .5, .95);
    // the wildflower patch and the flowers by the seep: between two thistles
    const thistles = (this.plants || []).filter(p => p.type === 'thistle').map(p => ({ x: p.x, z: p.z, base: p.y, top: p.y + .85 * p.h }));
    for (const k of ['flowers', 'seep']) { const q = this.placeOf(k); if (q) take(pair(thistles.filter(t => Math.hypot(t.x - q.x, t.z - q.z) < q.r * 1.4), .22, .9), k === 'flowers' ? 2 : 1, .35, .7); }
    // the pond's edge: between two reeds standing in shallow water, close to the busy corner
    const reeds = W.reeds.filter(r => r.base > -.12 && r.base < .05).map(r => ({ x: r.x, z: r.z, base: Math.max(r.base, 0), top: r.top })); const gn = (this.gnats || []).map(g => g.c), toGnats = r => gn.reduce((b, c) => Math.min(b, Math.hypot(c.x - r.x, c.z - r.z)), 99); take(pair(reeds, .25, .7).sort((a, b) => toGnats(a[0]) - toGnats(b[0])), 1, .45, .85, 'pond'); // where the gnats dance
    // the fallen giant: between two neighbouring broken branches
    const st = (W.logStubs || []).slice().sort((a, b) => a.t - b.t); for (let i = 0; i + 1 < st.length && sites.length < 7; i++) { const a = st[i], b = st[i + 1], d = Math.hypot(a.x - b.x, a.z - b.z); if (d > .5 && d < 2.2) { const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z), y = Math.min(A.y, B.y); A.y = B.y = y; if (far(A)) { sites.push([A, B, true]); used.push(A); } break; } }
    this.webs = []; this.spiders = []; const P = webParts(), lines = [];
    for (const [A, B, high, kind] of sites) {
      const span = A.distanceTo(B), r = Math.min(.24, Math.max(.1, span * .42)), c = A.clone().lerp(B, .5); if (high) c.y -= r * .6; const right = V.subVectors(B, A).setY(0).normalize().clone(), n = new THREE.Vector3().crossVectors(right, UP).normalize();
      const m = new THREE.Mesh(P.geo, P.mat); m.matrixAutoUpdate = false; m.renderOrder = 2; const flip = Math.random() < .5 ? -1 : 1, basis = new THREE.Matrix4().makeBasis(right.clone().multiplyScalar(flip), UP, n); m.userData.basis = basis; this.scene.add(m);
      const w = { c, n, right, r, A, B, m, flip, sway: rr(0, 6), kind }; this.webs.push(w);
      if (kind === 'pond' && this.gnats?.length) { const g = this.gnats.reduce((b, q) => Math.hypot(q.c.x - c.x, q.c.z - c.z) < Math.hypot(b.c.x - c.x, b.c.z - c.z) ? q : b); g.c.set(c.x + n.x * .25, c.y, c.z + n.z * .25); } // a gnat swarm dances right beside it
      // anchor threads: from corners of the web's own frame to the stems, and one down
      const at = (dx, dy) => { const f = FRAME.reduce((b, p) => (p[0] * flip * dx + p[1] * dy > b[0] * flip * dx + b[1] * dy ? p : b), FRAME[0]); return c.clone().addScaledVector(right, f[0] * flip * r).addScaledVector(UP, f[1] * r); };
      for (const [dx, dy, to] of [[-1, .5, A.clone().setY(A.y + r * .5)], [-1, -.5, A.clone().setY(A.y - r * .4)], [1, .5, B.clone().setY(B.y + r * .5)], [1, -.5, B.clone().setY(B.y - r * .4)], [0, -1, null]]) { const p = at(dx, dy), q = to || new THREE.Vector3(p.x + rr(-.1, .1), landH(p.x, p.z) + (high ? .0 : .02), p.z + rr(-.1, .1)); if (!to && high) q.y = this.W.climb(q.x, q.z); lines.push(p, q); }
      const s = { web: w, ...makeSpider(), pos: c.clone(), state: 'hub', dead: 0, t: 0 }; this.scene.add(s.root); this.spiders.push(s); w.spider = s;
    }
    this.threads = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false })); this.scene.add(this.threads);
  },
  // how big the spiders are now: small in spring, full grown in late summer
  spiderSize() { const { season: s, through: p } = this.env; return s === 0 ? lerp(.4, .65, p) : s === 1 ? lerp(.7, 1, p) : 1; },
  webSeason() { const { season: s, through: p } = this.env; return s < 2 || (s === 2 && p < .7); },
  // where a point lies on a web: across, up, and how far off its plane
  onWeb(w, p) { V.subVectors(p, w.c); return { u: V.dot(w.right), v: V.y, off: V.dot(w.n) }; },
  stepSpiders(dt) {
    if (!this.webs) return; const up = this.webSeason(), mine = this.webs.findIndex(w => w.spider.player && !w.spider.player.gone), size = this.spiderSize(), eye = this.eye, t = this.t, wind = .5 + .5 * Math.sin(t * .7);
    this.threads.visible = (up || mine >= 0) && (!eye || this.webs.some(w => w.c.distanceTo(eye) < 30)); up ? this.threads.geometry.setDrawRange(0, Infinity) : this.threads.geometry.setDrawRange(mine * 10, 10);
    for (const w of this.webs) {
      const s = w.spider, on = up || w === this.webs[mine] /* the web you live on stays up until winter comes */, k = w.r * (on ? lerp(.75, 1, size) : 0), see = on && (!eye || w.c.distanceTo(eye) < 30);
      w.m.visible = see; if (see) { const sw = Math.sin(t * 1.7 + w.sway) * .04 * wind; w.m.matrix.copy(w.m.userData.basis).premultiply(new THREE.Matrix4().makeRotationAxis(w.right, sw)).scale(V.set(k, k, k)).setPosition(w.c); }
      if (!on) { s.root.visible = false; s.dead = Math.max(s.dead, 1); if (w.prey) this.freePrey(w); continue; }
      if (s.player && (s.player.gone || !s.player.player)) { const e = s.player; s.player = null; s.state = s.state === 'drop' || s.state === 'down' || s.state === 'climb' ? 'climb' : 'back'; if (!e.gone) this.remove(e); } // you left it: it carries on as a wild spider
      if (s.dead > 0) { s.dead -= dt; s.root.visible = false; if (s.dead <= 0) { s.state = 'hub'; s.pos.copy(w.c); } continue; } // a new spider moves in after a while
      const me = s.player, sz = me ? lerp(.45, 1, me.grow) : size; if (me) this.spiderYou(w, s, me, dt);
      this.spiderCatch(w, s, dt, size); this.spiderBirds(w, s, dt); if (me) { me.pos.copy(s.pos); me.vel.set(0, 0, 0); }
      s.root.visible = !eye || s.pos.distanceTo(eye) < 14; if (s.root.visible) { s.root.position.copy(s.pos).addScaledVector(w.n, .004); s.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(w.n, s.state === 'hub' || s.state === 'eat' ? DOWN : s.face || DOWN), w.n, s.state === 'hub' || s.state === 'eat' ? DOWN : s.face || DOWN)); s.root.scale.setScalar(.01 * sz); s.inner.rotation.z = s.state === 'wrap' ? Math.sin(t * 30) * .25 : 0; }
    }
  },
  // ---------- you, a garden spider ----------
  // a web for you: the nearest one to a place, or any; its spider becomes you
  spiderPlayer(young, near) {
    if (!this.webs?.length || !this.webSeason()) return null; const l = this.webs.filter(w => !w.spider.player); if (!l.length) return null;
    const w = near ? l.slice().sort((a, b) => a.c.distanceTo(near) - b.c.distanceTo(near))[0] : l[Math.floor(Math.random() * l.length)], s = w.spider;
    if (w.prey?.e) this.freePrey(w); w.prey = null; s.dead = 0; s.state = 'hub'; s.pos.copy(w.c); s.luck = rr(6, 12);
    const e = this.add('spider', s.pos.clone(), { grow: young ? .3 : 1, web: w, yaw: 0, state: 'web' }); s.player = e; return e;
  },
  // move across your web with the keys: up, down and sideways as you see it
  spiderMove(me, up, side, camRight, dt) {
    const w = me.web, s = w?.spider; if (!s || s.player !== me || !['hub', 'walk', 'eat'].includes(s.state)) return; const m = Math.hypot(up, side); if (m < .05) { if (s.state === 'walk') s.state = 'hub'; return; }
    const k = Math.sign(camRight.dot(w.right)) || 1, d = V.copy(w.right).multiplyScalar(side * k).addScaledVector(UP, up).normalize(); s.face = d.clone(); s.state = 'walk'; s.pos.addScaledVector(d, .12 * dt);
    const o = this.onWeb(w, s.pos), R = w.r * .9, r = Math.hypot(o.u, o.v); if (r > R) s.pos.copy(w.c).addScaledVector(w.right, o.u * R / r).addScaledVector(UP, o.v * R / r);
    if (w.prey && s.pos.distanceTo(w.prey.at) < .02) { s.state = 'wrap'; s.t = w.prey.small ? .6 : 2.6; } // you walked onto your catch: wrap it
  },
  spiderGo(me) { const s = me.web?.spider; if (s && s.player === me && me.web.prey && ['hub', 'walk', 'eat'].includes(s.state)) { s.state = 'hub'; s.want = true; } },
  spiderCatchOf(me) { return me.web?.prey || null; },
  // Space: drop down on a thread to get away, and climb back up
  spiderDrop(me) { const s = me.web?.spider; if (!s || s.player !== me) return; if (['hub', 'walk', 'eat'].includes(s.state)) { s.anchor = s.pos.clone(); s.state = 'drop'; } else if (s.state === 'drop' || s.state === 'down') s.state = 'climb'; },
  spiderYou(w, s, me, dt) {
    if (s.state === 'drop' || s.state === 'down' || s.state === 'climb') {
      const g = landH(s.pos.x, s.pos.z) + .015, a = s.anchor || w.c;
      if (s.state === 'drop') { s.pos.y -= dt * .7; s.face = DOWN; if (s.pos.y <= g) { s.pos.y = g; s.state = 'down'; s.t = 10; } }
      else if (s.state === 'down') { if ((s.t -= dt) < 0) s.state = 'climb'; }
      else { s.pos.y += dt * .35; s.face = UP; if (s.pos.y >= a.y) { s.pos.copy(a); s.state = 'hub'; } }
      if (!this.dragline) { this.dragline = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .6 })); this.dragline.frustumCulled = false; this.scene.add(this.dragline); }
      this.dragline.visible = true; this.dragline.geometry.setFromPoints([a, s.pos]); return;
    }
    if (this.dragline) this.dragline.visible = false;
    // insects keep flying into your web now and then
    if (!w.prey && (s.luck = (s.luck ?? 10) - dt) < 0) { s.luck = rr(12, 24); const a = rr(0, 6.283), r = w.r * rr(.25, .8); w.prey = { small: true, kind: !this.env.dark ? 'gnat' : Math.random() < .5 ? 'moth' : 'firefly', at: w.c.clone().addScaledVector(w.right, Math.cos(a) * r).addScaledVector(UP, Math.sin(a) * r), t: 0 }; }
  },
  // your egg sac: a small papery ball at the edge of the web, where it stays through the winter
  spiderSac(me) {
    const w = me.web; me.fed = 0; const p = w.c.clone().addScaledVector(w.right, w.r * .7).addScaledVector(UP, w.r * .35);
    const m = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6).scale(1, 1.25, 1), new THREE.MeshStandardMaterial({ color: '#b39a6a', roughness: .95 })); m.position.copy(p); this.scene.add(m); (this.sacs ||= []).push(m); return m;
  },
  // insects that fly into the web stick; the spider runs out, wraps them, and carries them back to the middle to eat
  spiderCatch(w, s, dt, size) {
    const R = w.r * lerp(.75, 1, size), seen = w.seen ||= new Map(), hit = (p, key) => { const o = this.onWeb(w, p), was = seen.get(key); seen.set(key, o.off); return was !== undefined && (Math.sign(was) !== Math.sign(o.off) || Math.abs(o.off) < .02) && Math.abs(was - o.off) < .8 && o.u * o.u + o.v * o.v < R * R * .85 && p.clone().addScaledVector(w.n, -o.off); }; // it flew through the web since the last moment
    if (!w.prey && s.state === 'hub') {
      for (const g of this.gnats) { if (g.dead > 0 || Math.abs(g.pos.x - w.c.x) + Math.abs(g.pos.z - w.c.z) > 1.5) { seen.delete(g); continue; } const at = hit(g.pos, g); if (at) { g.dead = rr(20, 40); w.prey = { small: true, kind: 'gnat', at, t: 0 }; break; } }
      if (!w.prey && this.fireflies && this.env.dark) for (const f of this.fireflies) { if (f.dead > 0 || Math.abs(f.pos.x - w.c.x) + Math.abs(f.pos.z - w.c.z) > 1.5) { seen.delete(f); continue; } const at = hit(f.pos, f); if (at) { f.dead = rr(30, 60); w.prey = { small: true, kind: 'firefly', at, t: 0 }; break; } }
      if (!w.prey && this.mothTime()) for (const f of this.moths) { if (f.dead > 0 || !(f.out > .3) || Math.abs(f.pos.x - w.c.x) + Math.abs(f.pos.z - w.c.z) > 1.5) { seen.delete(f); continue; } const at = hit(f.pos, f); if (at) { f.dead = rr(30, 60); w.prey = { small: true, kind: 'moth', at, t: 0 }; break; } }
      if (!w.prey) for (const e of this.list) { if (e.kind !== 'butterfly' && e.kind !== 'dragonfly') continue; if (e.gone || e.staged || e.state === 'perch' || e.webbed || e.pos.distanceTo(w.c) > R + 1) { seen.delete(e); continue; } const at = hit(e.pos, e); if (!at) continue;
        e.webbed = w; w.prey = { e, at, t: 0, free: e.player ? 2.2 : e.kind === 'dragonfly' ? (Math.random() < .55 ? rr(.6, 1.6) : 0) : (Math.random() < .15 ? rr(.8, 2) : 0) }; this.on.webbed?.(e); break; }
    }
    for (const k of seen.keys()) if (k.gone) seen.delete(k);
    const p = w.prey; if (p) {
      p.t += dt; if (p.e) { if (p.e.gone) { w.prey = null; } else { p.e.pos.copy(p.at); p.e.vel.set(0, 0, 0); p.e.move?.set(0, 0, 0); if (p.free && p.t > p.free) { this.freePrey(w); } } } // it struggles; some tear free
    }
    // the spider: out to the catch, wraps it, back to the middle, eats
    const to = w.prey ? w.prey.at : w.c, d = s.pos.distanceTo(to);
    if (s.state === 'hub' && w.prey && (!s.player || s.want)) { s.state = 'go'; s.want = false; }
    if (s.state === 'go') { if (!w.prey) s.state = 'back'; else if (d < .01) { s.state = 'wrap'; s.t = w.prey.small ? .6 : 2.6; } else { s.face = V.subVectors(to, s.pos).normalize().clone(); s.pos.addScaledVector(s.face, Math.min(d, dt * .3)); } }
    else if (s.state === 'wrap') { if (!w.prey) s.state = 'back'; else if ((s.t -= dt) < 0) { const e = w.prey.e, kind = e ? e.kind : w.prey.kind || 'gnat'; if (e && !e.gone) { if (e.player) { this.freePrey(w); s.state = 'back'; return; } e.webbed = null; this.remove(e); } w.prey = null; if (s.player) { s.player.fed = (s.player.fed || 0) + FOOD[kind]; s.player.munch = 1.2; this.on.gnat?.(s.player); s.state = 'eat'; s.t = 1.2; return; } s.state = 'back'; s.meal = true; } }
    else if (s.state === 'back') { const b = w.c, db = s.pos.distanceTo(b); if (db < .01) { s.state = s.meal ? 'eat' : 'hub'; s.t = rr(15, 30); s.meal = false; } else { s.face = V.subVectors(b, s.pos).normalize().clone(); s.pos.addScaledVector(s.face, Math.min(db, dt * .3)); } }
    else if (s.state === 'eat') { if ((s.t -= dt) < 0) s.state = 'hub'; }
    if (w.prey?.small && s.player && w.prey.t > 25 && s.state !== 'go' && s.state !== 'wrap') w.prey = null; // a small catch you leave too long dries up and falls out
  },
  freePrey(w) { const e = w.prey?.e; if (e && !e.gone) { e.webbed = null; e.pos.addScaledVector(w.n, (Math.random() < .5 ? 1 : -1) * .09); e.vel.set(0, .3, 0); this.on.unwebbed?.(e); } w.prey = null; },
  // songbirds pick spiders off their webs
  spiderBirds(w, s, dt) {
    const quit = () => { const b = s.hunter; if (b && !b.gone) { if (b.plan?.spider === s) b.plan = null; b.aim = null; } s.hunter = null; s.stage = null; };
    if (s.state === 'drop' || s.state === 'down' || s.state === 'climb') return quit(); // you dropped away on your thread: it lost you
    const b = s.hunter; if (b && (b.gone || b.player || b.prey)) return quit();
    if (!b) { // a songbird nearby notices the spider now and then
      if (s.state !== 'hub' && s.state !== 'eat' && s.state !== 'walk') return;
      for (const q of this.list) if (q.kind === 'bird' && !q.player && !q.staged && !q.gone && !q.plan && !q.prey && !q.fam && q.grow >= 1 && q.state !== 'fly' && q.pos.distanceTo(s.pos) < 5 && Math.random() < dt * .007) { s.hunter = q; s.watch = null; s.stage = 'come'; q.aim = s.player || null; break; }
      return;
    }
    // it lands on the nearest perch, eyes the spider for a few seconds (your warning), then darts in
    const side = Math.sign(V.subVectors(b.pos, w.c).dot(w.n)) || 1, seats = w.seats ||= [...this.birdSpots, ...this.hops].map(p => ({ p, d: Math.hypot(p.x - w.c.x, p.y - w.c.y, p.z - w.c.z) })).sort((a, b) => a.d - b.d).slice(0, 4).map(q => q.p), watch = s.watch ||= seats.find(p => !this.list.some(q => q !== b && !q.gone && q.pos.distanceTo(p) < .15)) || seats[0], /* a real perch: a bird cannot sit in the air in front of the web */ strike = { x: s.pos.x + w.n.x * .07 * side, y: s.pos.y - .03, z: s.pos.z + w.n.z * .07 * side };
    if (s.player) b.aim = s.player;
    if (s.stage === 'come') { if (Math.hypot(b.pos.x - watch.x, b.pos.y - watch.y, b.pos.z - watch.z) < .16 && b.state !== 'fly') { s.stage = 'eye'; s.t2 = rr(2.5, 4); b.plan = null; } else if (b.plan?.spider !== s) b.plan = { perch: watch, spider: s }; }
    else if (s.stage === 'eye') { b.plan = null; b.timer = 3; b.yaw = Math.atan2(s.pos.x - b.pos.x, s.pos.z - b.pos.z); if ((s.t2 -= dt) < 0) { s.stage = 'strike'; b.plan = { perch: strike, spider: s }; } }
    else if (s.stage === 'strike') { if (b.plan?.spider !== s) b.plan = { perch: strike, spider: s }; if (Math.hypot(b.pos.x - strike.x, b.pos.y - strike.y, b.pos.z - strike.z) < .14) { const me = s.player; s.dead = rr(80, 150); b.munch = .9; b.state = 'fly'; b.plan = { perch: this.farSpot(b.pos) }; /* off with it, not sitting on thin air */ b.aim = null; s.hunter = null; s.stage = null; this.on.chirp?.(b); if (me) { s.player = null; this.on.eat?.(b, me); this.remove(me); } } }
  },
};
