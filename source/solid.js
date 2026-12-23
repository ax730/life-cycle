// What the camera cannot enter: the true surface of every rock, trunk, thick branch, stump and log.
// Triangles in a grid of columns. resolve() keeps a small ball off the surfaces, cast() finds the first one in the way, inside() tells whether a point is in the wood or the stone.
import * as THREE from 'three';

const C = .5, REACH = .08, V = new THREE.Vector3(), Q = [0, 0, 0];
export function makeSolids() {
  const P = [], F = [], grid = new Map(), key = (i, j) => (i + 512) * 1024 + j + 512, at = (x, z) => grid.get(key(Math.floor(x / C), Math.floor(z / C)));
  const tri = (a, b, c, flag) => {
    const n = F.length, x0 = Math.min(a[0], b[0], c[0]) - REACH, x1 = Math.max(a[0], b[0], c[0]) + REACH, z0 = Math.min(a[2], b[2], c[2]) - REACH, z1 = Math.max(a[2], b[2], c[2]) + REACH; P.push(...a, ...b, ...c); F.push(flag);
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(n); }
  };
  // the point of triangle n closest to p, into Q; returns the distance squared
  const closest = (n, x, y, z) => {
    const o = n * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], abx = P[o + 3] - ax, aby = P[o + 4] - ay, abz = P[o + 5] - az, acx = P[o + 6] - ax, acy = P[o + 7] - ay, acz = P[o + 8] - az, apx = x - ax, apy = y - ay, apz = z - az;
    const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let v = 0, w = 0;
    if (!(d1 <= 0 && d2 <= 0)) {
      const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz, cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d3 >= 0 && d4 <= d3) v = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3); else if (d6 >= 0 && d5 <= d6) w = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; }
    }
    Q[0] = ax + abx * v + acx * w; Q[1] = ay + aby * v + acy * w; Q[2] = az + abz * v + acz * w; return (x - Q[0]) ** 2 + (y - Q[1]) ** 2 + (z - Q[2]) ** 2;
  };
  // straight up from p, a hair to one side
  const up = (p, ex, ez) => { const px = p.x + ex, pz = p.z + ez, l = at(px, pz); if (!l) return false; let s = 0; for (const n of l) { if (F[n] & 2) continue; const o = n * 9, ax = P[o] - px, az = P[o + 2] - pz, bx = P[o + 3] - px, bz = P[o + 5] - pz, cx = P[o + 6] - px, cz = P[o + 8] - pz, u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx; if (!((u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0))) continue; if ((u * P[o + 1] + v * P[o + 4] + w * P[o + 7]) / (u + v + w) > p.y) s += u > 0 ? -1 : 1; } return s > 0; };
  const S = {
    // big: something that hides an animal from the camera (not a branch). close: it has open ends. thin: a plate, never counted for inside()
    add(geo, m, big, close = false, thin = false) {
      const p = geo.attributes.position, ix = geo.index, v = []; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); if (m) V.applyMatrix4(m); v.push([V.x, V.y, V.z]); } const N = ix ? ix.count : p.count, g = i => v[ix ? ix.getX(i) : i], flag = (big ? 1 : 0) | (thin ? 2 : 0);
      for (let i = 0; i < N; i += 3) tri(g(i), g(i + 1), g(i + 2), flag);
      if (close) { // a tube is open at its ends: put a lid on every loose edge
        const id = new Map(), w = v.map(q => { const k = Math.round(q[0] * 2e3) + '_' + Math.round(q[1] * 2e3) + '_' + Math.round(q[2] * 2e3); let i = id.get(k); if (i === undefined) id.set(k, i = id.size); return i; }), M = id.size, at3 = [], E = new Map(), i3 = i => { const j = ix ? ix.getX(i) : i; at3[w[j]] = v[j]; return w[j]; };
        for (let i = 0; i < N; i += 3) { const q = [i3(i), i3(i + 1), i3(i + 2)]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (!E.delete(b * M + a)) E.set(a * M + b, [a, b]); } }
        const next = new Map(); for (const [a, b] of E.values()) next.set(a, b);
        while (next.size) { let a = next.keys().next().value; const loop = []; while (next.has(a)) { const b = next.get(a); next.delete(a); loop.push([a, b]); a = b; } if (loop.length < 3) continue; const c = [0, 1, 2].map(k => loop.reduce((s, e) => s + at3[e[0]][k], 0) / loop.length); for (const [p, q] of loop) tri(at3[q], at3[p], c, flag); }
      }
    },
    get count() { return F.length; },
    // push a ball of radius r (at most .07) off everything it touches; true if it touched something
    resolve(p, r) {
      let hit = false; for (let k = 0; k < 4; k++) { const l = at(p.x, p.z); if (!l) return hit; let b = r * r * .9999, x = 0, y = 0, z = 0; for (const n of l) { const o = n * 9; if (p.y - r > Math.max(P[o + 1], P[o + 4], P[o + 7]) || p.y + r < Math.min(P[o + 1], P[o + 4], P[o + 7])) continue; const d = closest(n, p.x, p.y, p.z); if (d < b) { b = d; x = Q[0]; y = Q[1]; z = Q[2]; } }
        if (b >= r * r * .9999) return hit; hit = true; const d = Math.sqrt(b); if (d < 1e-6) { p.y += r; continue; } const q = r / d; p.set(x + (p.x - x) * q, y + (p.y - y) * q, z + (p.z - z) * q); } return hit;
    },
    // straight up from p: how many more times it leaves something solid than it enters one
    inside(p) { if (!up(p, 0, 0)) return false; return up(p, .0031, .0017) || up(p, -.0023, -.0037); }, // asked twice, as a line that just grazes an edge can count wrong
    // along the line from a to b: how far (0 to 1) until the first big solid (all: thick branches count too)
    cast(a, b, all) {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), N = Math.max(1, Math.ceil(L / (C * .45))), seen = new Set(); let best = 1;
      for (let i = 0; i <= N; i++) { const k = i / N; if (k - 1 / N > best) break; const x = a.x + dx * k, z = a.z + dz * k, c = key(Math.floor(x / C), Math.floor(z / C)); if (seen.has(c)) continue; seen.add(c); const l = grid.get(c); if (!l) continue;
        for (const n of l) { if (!all && !(F[n] & 1)) continue; const o = n * 9, ex = P[o + 3] - P[o], ey = P[o + 4] - P[o + 1], ez = P[o + 5] - P[o + 2], fx = P[o + 6] - P[o], fy = P[o + 7] - P[o + 1], fz = P[o + 8] - P[o + 2], hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx, D = ex * hx + ey * hy + ez * hz; if (Math.abs(D) < 1e-12) continue; const tx = a.x - P[o], ty = a.y - P[o + 1], tz = a.z - P[o + 2], u = (tx * hx + ty * hy + tz * hz) / D; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) / D; if (v < 0 || u + v > 1) continue; const t = (fx * qx + fy * qy + fz * qz) / D; if (t > 0 && t < best) best = t; } }
      return best;
    },
    // fly from p by (x, y, z): slides along what it meets and never ends up inside
    slide(p, x, y, z, r) { const L = Math.hypot(x, y, z), n = Math.max(1, Math.ceil(L / (r * .7))); if (S.inside(p)) S.free(p); for (let i = 0; i < n; i++) { const ox = p.x, oy = p.y, oz = p.z; p.x += x / n; p.y += y / n; p.z += z / n; if (S.resolve(p, r) && S.inside(p)) { let ok = false; for (const [a, b, c] of [[x, 0, z], [0, y, 0], [x, 0, 0], [0, 0, z]]) { p.set(ox + a / n, oy + b / n, oz + c / n); S.resolve(p, r); if (!S.inside(p)) { ok = true; break; } } if (!ok) p.set(ox, oy, oz); } } /* caught on an edge: along it, not stuck */ },
    // a point that has to be free: up and out of whatever it is in
    free(p) { for (let i = 0; i < 160 && S.inside(p); i++) p.y += .06; return p; },
    // a camera that wants to be at p and looks at something at eye: in front of what stands between them (when near is set), and never inside anything
    settle(p, eye, r, near, all) { const clear = !S.inside(eye); if (clear && (near || S.inside(p))) { const L = p.distanceTo(eye), t = S.cast(eye, p, all); if (t < 1) p.lerpVectors(eye, p, Math.max(0, t - 2.2 * r / Math.max(L, 1e-4))); } if (S.inside(p)) S.free(p); if (S.resolve(p, r) && S.inside(p)) S.free(p); return p; },
  };
  return S;
}
