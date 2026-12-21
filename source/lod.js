// Fewer triangles for what is far away, with the same look.
//   smoother(geo, n)  a rounded solid with fewer corners: corners that fall in the same small cube become one
//   thinner(geo, keep) loose blades and leaves: only some of them, each a little broader, so the plant keeps its fullness
//   patches(...)      the ground: fine squares near you, coarse ones far away, in a single draw call
import * as THREE from 'three';

// how eager the game is to simplify: 1 on a fast computer, more on a slow one (main.js raises it)
export const LOD = { k: 1, shadow: 2, grass: 1, mirror: 2 };

export function smoother(geo, n = 30) {
  const P = geo.attributes.position, N = geo.attributes.normal, A = geo.attributes.color, U = geo.attributes.uv, ix = geo.index, cnt = ix ? ix.count : P.count; geo.computeBoundingBox(); const b = geo.boundingBox, c = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / n, id = new Map(), map = new Int32Array(P.count), s = [];
  for (let i = 0; i < P.count; i++) { const nx = N ? Math.round(N.getX(i) * .8) : 0, ny = N ? Math.round(N.getY(i) * .8) : 0, nz = N ? Math.round(N.getZ(i) * .8) : 0, k = Math.floor((P.getX(i) - b.min.x) / c) + 97 * (Math.floor((P.getY(i) - b.min.y) / c) + 97 * (Math.floor((P.getZ(i) - b.min.z) / c) + 97 * (nx + 1 + 3 * (ny + 1 + 3 * (nz + 1))))); let j = id.get(k); if (j === undefined) { id.set(k, j = s.length); s.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } map[i] = j; const q = s[j]; q[0] += P.getX(i); q[1] += P.getY(i); q[2] += P.getZ(i); if (N) { q[3] += N.getX(i); q[4] += N.getY(i); q[5] += N.getZ(i); } if (A) { q[6] += A.getX(i); q[7] += A.getY(i); q[8] += A.getZ(i); } if (U) { q[9] += U.getX(i); q[10] += U.getY(i); } q[11]++; }
  const seen = new Set(), t = []; for (let i = 0; i < cnt; i += 3) { const a = map[ix ? ix.getX(i) : i], d = map[ix ? ix.getX(i + 1) : i + 1], e = map[ix ? ix.getX(i + 2) : i + 2]; if (a === d || d === e || e === a) continue; const m = Math.min(a, d, e), k = m === a ? a + '_' + d + '_' + e : m === d ? d + '_' + e + '_' + a : e + '_' + a + '_' + d; if (seen.has(k)) continue; seen.add(k); t.push(a, d, e); }
  const g = new THREE.BufferGeometry(), f = (o, w, unit) => { const a = new Float32Array(s.length * w); s.forEach((q, i) => { const l = unit ? Math.hypot(q[o], q[o + 1], q[o + 2]) || 1 : q[11]; for (let j = 0; j < w; j++) a[i * w + j] = q[o + j] / l; }); return new THREE.BufferAttribute(a, w); };
  g.setAttribute('position', f(0, 3)); if (N) g.setAttribute('normal', f(3, 3, true)); if (A) g.setAttribute('color', f(6, 3)); if (U) g.setAttribute('uv', f(9, 2)); g.setIndex(t); return g;
}

export function thinner(geo, keep) {
  const s = geo.index ? geo.toNonIndexed() : geo, P = s.attributes.position, T = P.count / 3, pick = [], big = 1 / Math.sqrt(keep); let h = 0; for (let i = 0; i < T; i++) { h = (h + .61803398875) % 1; if (h < keep) pick.push(i); }
  const g = new THREE.BufferGeometry(); for (const k of Object.keys(s.attributes)) { const a = s.attributes[k], w = a.itemSize, o = new Float32Array(pick.length * 3 * w); pick.forEach((t, n) => { for (let j = 0; j < 3; j++) for (let q = 0; q < w; q++) o[(n * 3 + j) * w + q] = a.array[(t * 3 + j) * w + q]; }); if (k === 'position') for (let n = 0; n < pick.length; n++) for (let q = 0; q < 3; q++) { const i = n * 9 + q, m = (o[i] + o[i + 3] + o[i + 6]) / 3; for (const j of [0, 3, 6]) o[i + j] = m + (o[i + j] - m) * big; } g.setAttribute(k, new THREE.BufferAttribute(o, w)); } return g;
}

// The ground is a grid of N x N squares (N a multiple of S). It is cut into patches of S squares, each with four finenesses and a hem hanging down round its edge, so no gap can show between two that differ.
export function patches(geo, N, AX, S = 40) {
  const M = N / S, W = N + 1, P = geo.attributes.position, n0 = P.count, hem = [], back = [], find = new Map(), list = []; const at = (i, j) => j * W + i, hang = v => { let q = find.get(v); if (q === undefined) { q = n0 + hem.length; find.set(v, q); hem.push(v); } return q; };
  for (let pj = 0; pj < M; pj++) for (let pi = 0; pi < M; pi++) { const a = pi * S, b = pj * S, l = []; for (const st of [1, 2, 4, 8]) { const t = []; for (let j = 0; j < S; j += st) for (let i = 0; i < S; i += st) { const p = at(a + i, b + j), q = at(a + i, b + j + st), r = at(a + i + st, b + j + st), s = at(a + i + st, b + j); t.push(p, q, s, q, r, s); }
      if (st > 1 || true) for (let i = 0; i < S; i += st) for (const [u, v] of [[at(a + i + st, b), at(a + i, b)], [at(a + i, b + S), at(a + i + st, b + S)], [at(a, b + i), at(a, b + i + st)], [at(a + S, b + i + st), at(a + S, b + i)]]) { const u2 = hang(u), v2 = hang(v); t.push(u, u2, v, v, u2, v2); } l.push(new Uint32Array(t)); }
    list.push({ l, x: (AX[a] + AX[a + S]) / 2, z: (AX[b] + AX[b + S]) / 2, r: Math.hypot(AX[a + S] - AX[a], AX[b + S] - AX[b]) / 2, cell: Math.max(AX[a + S] - AX[a], AX[b + S] - AX[b]) / S, on: -1 }); }
  for (const k of Object.keys(geo.attributes)) { const a = geo.attributes[k], w = a.itemSize, o = new Float32Array((n0 + hem.length) * w); o.set(a.array); hem.forEach((v, i) => { for (let q = 0; q < w; q++) o[(n0 + i) * w + q] = a.array[v * w + q] - (k === 'position' && q === 1 ? .35 : 0); }); geo.setAttribute(k, new THREE.BufferAttribute(o, w)); }
  const buf = new Uint32Array(list.reduce((s, p) => s + p.l[0].length, 0)); geo.setIndex(new THREE.BufferAttribute(buf, 1)); geo.index.setUsage(THREE.DynamicDrawUsage); geo.computeBoundingSphere(); const last = new THREE.Vector3(1e9, 0, 0); let lk = 0;
  return e => { if (last.distanceTo(e) < 1.2 && lk === LOD.k) return; last.copy(e); lk = LOD.k; let ch = false; for (const p of list) { const d = Math.max(0, Math.hypot(p.x - e.x, p.z - e.z) - p.r) + Math.max(0, e.y - 1) * .8, f = d * .011 * LOD.k / p.cell, on = f < 1 ? 0 : f < 2.2 ? 1 : f < 5 ? 2 : 3; if (on !== p.on) { p.on = on; ch = true; } } if (!ch) return; let n = 0; for (const p of list) { const t = p.l[p.on]; buf.set(t, n); n += t.length; } geo.setDrawRange(0, n); geo.index.clearUpdateRanges(); geo.index.addUpdateRange(0, n); geo.index.needsUpdate = true; };
}

// Small things that come and go (clover, seeds, crickets, water plants). The game keeps writing their places into the old mesh, which is no longer drawn;
// every picture those in view are dealt out over a full and a simple twin, and those too small to see are left out.
const DEALT = [], FR = new THREE.Frustum(), FM = new THREE.Matrix4(), BALL = new THREE.Sphere();
export function deal(scene, store, low, size, px = 26) {
  const mk = (g, cast) => { const m = new THREE.InstancedMesh(g, store.material, store.instanceMatrix.count); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = store.receiveShadow; m.layers.mask = store.layers.mask; scene.add(m); return m; };
  const d = { store, near: mk(store.geometry, store.castShadow), far: mk(low, false), size, px }; store.layers.mask = 0; store.castShadow = false; DEALT.push(d); return d;
}
export function drawDealt(cam, k) {
  FR.setFromProjectionMatrix(FM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = cam.position;
  for (const d of DEALT) { const { near, far } = d, on = d.store.visible; near.visible = far.visible = on; if (!on) continue; const S = d.store.instanceMatrix.array, n = d.store.count, lim = d.size * k * 3 / LOD.k; near.count = far.count = 0; for (let i = 0; i < n; i++) { const o = i * 16, x = S[o + 12], y = S[o + 13], z = S[o + 14]; if (y < -50) continue; const q = Math.hypot(x - e.x, y - e.y, z - e.z); if (q > lim / 1.6) continue; BALL.center.set(x, y, z); BALL.radius = d.size * 1.5; if (!FR.intersectsSphere(BALL)) continue; const m = q < lim / d.px ? near : far; m.instanceMatrix.array.set(S.subarray(o, o + 16), m.count++ * 16); }
    for (const m of [near, far]) if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }
}
