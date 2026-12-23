// The way round: when something solid stands between you and where you clicked, the shortest path past it on foot.
import * as THREE from 'three';
import { landH } from './world.js';

const P = new THREE.Vector3(), S2 = Math.SQRT2;
const KIND = e => e.kind === 'lizard' ? true : e.kind === 'mouse' || e.kind === 'rabbit' ? 'mouse' : undefined; // what each may walk through or over, as in its own up_ function
export const RouteLife = {
  walkable(x, z, how, swims) { const y = landH(x, z); if (y < .004 && !swims && this.env.season !== 3) return false; P.set(x, y, z); P.lg = false; P.rad = 0; this.W.block(P, how); return Math.abs(P.x - x) + Math.abs(P.z - z) < .004; },
  // food may lie here: a mouse can stand right at it, with a little room (the wall of the fallen log counts too)
  foodAt(x, z) { P.set(x, landH(x, z), z); P.lg = false; P.rad = .05; this.W.block(P, 'mouse'); P.rad = 0; return Math.abs(P.x - x) + Math.abs(P.z - z) < .004; },
  // nothing solid on the straight line from a to b; the last stretch, inside whatever the goal itself stands in, does not count
  straight(e, a, b, end = 0) { const how = KIND(e), sw = e.kind === 'snake', dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / .08); for (let i = 1; i < n; i++) { const k = i / n; if ((1 - k) * d < end) break; if (!this.walkable(a.x + dx * k, a.z + dz * k, how, sw)) return false; } return true; },
  // corner points from e to the place b, or null if there is no way (or none is needed)
  route(e, b) {
    const how = KIND(e), sw = e.kind === 'snake', ax = e.pos.x, az = e.pos.z, D = Math.hypot(b.x - ax, b.z - az), m = 1.6 + Math.min(3, D * .4), x0 = Math.min(ax, b.x) - m, z0 = Math.min(az, b.z) - m, w = Math.abs(ax - b.x) + 2 * m, h = Math.abs(az - b.z) + 2 * m, s = Math.max(.08, Math.max(w, h) / 90), nx = Math.ceil(w / s) + 1, nz = Math.ceil(h / s) + 1;
    const N = nx * nz, free = new Int8Array(N), f = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), X = i => x0 + i * s, Z = j => z0 + j * s, id = (x, z) => Math.round((x - x0) / s) * nz + Math.round((z - z0) / s), ok = k => free[k] ||= this.walkable(X((k / nz) | 0), Z(k % nz), how, sw) ? 1 : -1;
    const a = id(ax, az); f[a] = 0; free[a] = 1; const A = [(a / nz) | 0, a % nz]; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (ok((A[0] + i) * nz + A[1] + j) < 0) free[(A[0] + i) * nz + A[1] + j] = 1; // pressed against the rock: let it step away first
    let q = [a], best = a, bd = D; while (q.length) { const next = []; for (const c of q) { const i = (c / nz) | 0, j = c % nz, d = Math.hypot(X(i) - b.x, Z(j) - b.z) + f[c] * s * .02; if (d < bd) { bd = d; best = c; } for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const x = i + u, z = j + v; if ((!u && !v) || x < 0 || z < 0 || x >= nx || z >= nz) continue; const k = x * nz + z, g = f[c] + (u && v ? S2 : 1); if (g >= f[k] - 1e-3 || ok(k) < 0 || (u && v && (ok(i * nz + z) < 0 || ok(x * nz + j) < 0))) continue; f[k] = g; from[k] = c; next.push(k); } } q = next; }
    if (best === a) return null; const l = []; for (let c = best; c >= 0 && c !== a; c = from[c]) l.unshift({ x: X((c / nz) | 0), z: Z(c % nz) });
    const out = []; let at = { x: ax, z: az }; for (let i = 0; i < l.length;) { let j = l.length - 1; while (j > i && !this.straight(e, at, l[j])) j = j - i > 8 ? j - 4 : j - 1; out.push(at = l[j]); i = j + 1; } return out; // only the corners
  },
};
