// Where the big tree nests sit: in the crook where a branch leaves the thicker trunk, touching both.
// The nest rests on the branch and leans on the trunk; places with other wood in the way are not used.
import * as THREE from 'three';
import { lerp } from './world.js';
import { heart } from './squirrel.js';

const V = new THREE.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// the underside of a nest: how far below its middle it is, at a share r of its half width
const CUP = [[0, -.24], [.2, -.23], [.36, -.17], [.48, -.06], [.56, .06]];
const cup = r => { for (let i = 1; i < CUP.length; i++) if (r <= CUP[i][0]) { const [a, y] = CUP[i - 1], [b, z] = CUP[i]; return lerp(y, z, (r - a) / (b - a)); } return null; };
const ball = r => r < .56 ? -.4 * Math.sqrt(1 - Math.pow(r / .56, 2)) : null;
export const AERIE = .71, DREY = .42; // full size of the shapes: a nest of sticks 80 cm across, a ball of leaves 47 cm
// the wood of a tree as a row of balls along every limb
const wood = t => t.beads ||= t.limbs.filter(l => l.depth < 4).flatMap(L => { const n = Math.ceil(L.len / (L.depth ? .07 : .12)), l = []; for (let i = 0; i <= n; i++) { const u = i / n, p = heart(L, u, V); l.push({ L, u, x: p.x, y: p.y, z: p.z, r: L.rad * lerp(1, .55, u) * (L.depth ? 1 : 1 + 1.1 * Math.exp(-u * 14)) }); } return l; });

// the best seat for a nest of size k where the branch of this perch leaves the trunk; null if there is none
export function seat(tree, spot, k, round) {
  const L = spot.on?.L, P = L?.parent; if (!L || !P || !spot.way) return null; const all = wood(tree), trunk = all.filter(b => b.L === P), own = all.filter(b => b.L === L), rest = all.filter(b => b.L !== L && b.L !== P), foot = heart(L, 0, new THREE.Vector3()), out = heart(L, .4, new THREE.Vector3()).sub(foot), a0 = Math.atan2(out.x, out.z), under = round ? ball : cup; let best = null;
  for (const da of [0, .18, -.18, .36, -.36]) for (const lean of [.5, .44, .56]) {
    const sx = Math.sin(a0 + da), sz = Math.cos(a0 + da); let y = foot.y + .3, x = 0, z = 0, ok = true;
    for (let i = 0; i < 6; i++) { const b = trunk.reduce((m, q) => Math.abs(q.y - y) < Math.abs(m.y - y) ? q : m); x = b.x + sx * (b.r + lean * k); z = b.z + sz * (b.r + lean * k); let need = -1e9; for (const q of own) { const r = Math.hypot(q.x - x, q.z - z), u = under(Math.max(0, r - q.r * .7) / k); if (u !== null) need = Math.max(need, q.y + q.r - u * k); } if (need < -1e8) { ok = false; break; } y = need - .05 * k; }
    if (!ok) continue; let bad = 0; for (const q of rest) { const r = Math.hypot(q.x - x, q.z - z) - q.r; if (r < .5 * k && q.y > y - .18 * k && q.y < y + (round ? .5 : 1) * k) bad++; } for (const q of trunk) if (q.y > y - .1 * k && q.y < y + .5 * k && Math.hypot(q.x - x, q.z - z) - q.r < .3 * k) bad++;
    const high = y - foot.y, score = bad * 10 + Math.max(0, high) + Math.abs(da) * .3; if (!best || score < best.score) best = { x, y, z, bad, high, score };
  }
  if (!best || best.bad || best.high > 1.5) return null;
  const under0 = own.reduce((m, q) => Math.hypot(q.x - best.x, q.z - best.z) < Math.hypot(m.x - best.x, m.z - best.z) ? q : m), u = clamp(under0.u, .04, .6);
  // it can be used like a perch: a bird lands in it, a snake climbs to it
  return { x: under0.x, y: under0.y + under0.r, z: under0.z, mid: best.y, cx: best.x, cz: best.z, high: best.high, of: tree, on: { L, t: u }, spot, view: spot.view, skin: spot.skin, tree: spot.tree, way: { ...spot.way, u }, crook: true };
}

export const CrookLife = {
  initCrooks() { this.crooks = this.W.trees.flatMap(t => t.spots.map(s => seat(t, s, AERIE))).filter(c => c && c.y > 4); },
  // the nearest crook with no nest in it, away from the squirrels' nests; e: whoever is asking
  nearCrook(p, e, any) {
    let b = null, bd = 1e9; for (const c of this.crooks) { if (!any && (this.dreys?.some(d => Math.hypot(d.x - c.x, d.y - c.y, d.z - c.z) < 1.2) || this.nested(c, e) || (e && !this.vacant(c, e)))) continue; const d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d < bd) { bd = d; b = c; } } return { at: b, d: bd };
  },
  // a nest that is not e's own, right there
  nested(p, e, r = 1) { return this.list.some(q => q.kind === 'clutch' && !q.gone && !(e && q.mom === e) && (q.of === 'raven' || q.of === 'hawk' || q.of === 'owl') && Math.hypot(q.pos.x - p.x, q.pos.y - p.y, q.pos.z - p.z) < r); },
};
