// Small bass and minnows: their bodies, the school the minnows swim in, and how they feed, hunt and hide.
import * as THREE from 'three';
import { C, clamp, lerp, smooth, rr, fbm, paint, landH, shoreR, shoreDist, COVES, canvas } from './world.js';
import { loft, ball, join, mesh, withLocal } from './animals.js';
import { T } from './tuning.js';
import { bodyLength } from './sim.js';
import { makeBass } from './bass.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), MID = COVES.reduce((a, b) => a + b) / COVES.length, PREY = ['minnow', 'tadpole', 'larva'];
const damp = (k, dt) => 1 - Math.exp(-k * dt), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const isFish = e => e.kind === 'bass' || e.kind === 'minnow';

// ---------- bodies, one unit long, nose toward +Z ----------
const GEO = {};
const fan = (pts, col) => { const p = []; for (let i = 1; i < pts.length - 1; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return paint(g, (c, x, y, z) => c.set(col).multiplyScalar(.75 + .4 * Math.abs(Math.sin((y * 1.3 + z) * 70)))); };
function geo(kind) {
  if (GEO[kind]) return GEO[kind]; const bass = kind === 'bass', w = bass ? 1 : .68, k = bass ? 1 : .68;
  const back = C(bass ? '#47552a' : '#6d683c'), side = C(bass ? '#93a05a' : '#b7beae'), belly = C(bass ? '#ecead6' : '#f2f3ec'), dark = C(bass ? '#232b16' : '#33352a');
  const skin = (c, x, y, z) => {
    const v = y / (.11 * k); c.copy(belly).lerp(side, smooth(-.75, -.2, v)).lerp(back, smooth(.2, .75, v)); c.multiplyScalar(.86 + .28 * fbm(z * 46 + 9, y * 60 + 4, 2));
    const band = bass ? smooth(.3, .12, Math.abs(v + .02 + .12 * Math.sin(z * 40))) * smooth(-.44, -.36, z) * smooth(.4, .3, z) : smooth(.13, .05, Math.abs(v - .05)) * smooth(.34, .28, z); c.lerp(dark, band * (bass ? .85 : .75)); // the dark stripe along the side
    if (z > .3) c.lerp(dark, smooth(.016, .006, Math.abs(y + .012 + (z - .46) * .16)) * smooth(.34, .38, z) * .7); // the mouth
  };
  const st = [[.5, -.012, .001, .001, .001], [.485, -.012, .02, .016, .018], [.42, -.004, .042, .042, .046], [.33, .002, .058, .07, .07], [.2, .004, .068, .098, .096], [.05, .002, .068, .11, .112], [-.1, .002, .055, .098, .096], [-.22, .004, .035, .066, .06], [-.31, .006, .019, .042, .038], [-.375, .006, .009, .036, .034], [-.385, .006, .001, .001, .001]].map(s => [s[0], s[1], s[2] * w, s[3] * k, s[4] * k]);
  const fc = bass ? '#7c8650' : '#c4c3a4', fins = [
    fan([[0, .006, -.36], [0, .036 * k + .004, -.375], [0, .12 * k, -.5], [0, .05 * k, -.455], [0, .006, -.44], [0, -.045 * k, -.455], [0, -.11 * k, -.5], [0, -.03 * k, -.375]], fc),
    fan(bass ? [[0, .1, .1], [0, .165, .04], [0, .15, -.05], [0, .12, -.07], [0, .16, -.12], [0, .13, -.2], [0, .07, -.2]] : [[0, .07, .0], [0, .125, -.06], [0, .085, -.12], [0, .055, -.11]], fc),
    fan([[0, -.07 * k, -.13], [0, -.135 * k, -.2], [0, -.09 * k, -.235], [0, -.05 * k, -.23]], fc),
    ...[-1, 1].flatMap(s => [fan([[s * .058 * w, -.02 * k, .2], [s * .12 * w, -.05 * k, .1], [s * .1 * w, -.075 * k, .09], [s * .055 * w, -.045 * k, .17]], fc), fan([[s * .02 * w, -.1 * k, .1], [s * .04 * w, -.15 * k, .02], [s * .015 * w, -.105 * k, .04]], fc)])];
  const ex = .049 * w, eye = [-1, 1].flatMap(s => [ball(s * ex, .022 * k, .385, bass ? .0185 : .021, bass ? '#c9a13c' : '#d9d7bd', .5, 1, 1, 12, 10), ball(s * (ex + .0055), .022 * k, .387, bass ? .0115 : .0135, '#050505', .5, 1, 1, 10, 8)]);
  return GEO[kind] = join([loft(st, 44, 22, skin), ...fins, ...eye]);
}
export function makeFish(kind) {
  if (kind === 'bass') return makeBass();
  const uni = { uWag: { value: 0 }, uAmp: { value: .12 } }, root = new THREE.Group();
  const o = { uniforms: uni, vertDecl: 'varying vec3 vLP; uniform float uWag,uAmp;', vert: 'vLP=position; { float q=max(0.,.26-position.z); transformed.x+=sin(uWag+position.z*6.5)*uAmp*q*q*1.6; }' };
  root.add(mesh(geo(kind), withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .6, clearcoatRoughness: .25, side: THREE.DoubleSide, emissive: 0x20261a, emissiveIntensity: .35 }), '', o)));
  return { root, pose(wag, amp) { uni.uWag.value = wag; uni.uAmp.value = amp; } };
}

// ---------- behaviour ----------
export const FishLife = {
  initFish() {
    this.beds = this.W.algae.filter(a => a.y < -.13 && a.y > -.45); if (!this.beds.length) this.beds = this.W.algae.slice(0, 20);
    this.schools = [0, 1].map(() => { const p = this.schoolSpot(); return { c: p.clone(), p, t: rr(4, 20), dir: new THREE.Vector3(0, 0, 1) }; });
    this.floats = Array.from({ length: 22 }, () => { const f = { pos: new THREE.Vector3(), dead: 0, k: rr(0, 9) }; this.dropFloat(f); return f; }); // gnats that have fallen on the water
    const dot = canvas(32, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 13, 7, .5, 0, 7); g.fill(); }); this.floatP = new Float32Array(this.floats.length * 3);
    this.floatMesh = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.floatP, 3)), new THREE.PointsMaterial({ color: 0x2a2318, size: .007, map: dot, alphaTest: .4 })); this.farDots(this.floatMesh.material); this.floatMesh.frustumCulled = false; this.floatMesh.layers.set(1); this.scene.add(this.floatMesh);
    for (let i = 0; i < T.start.bass; i++) this.addFish('bass', { grow: i ? rr(.6, 1) : 1 }); for (let i = 0; i < T.start.minnow; i++) this.addFish('minnow', { grow: rr(.5, 1) });
  },
  // gnats a few metres off would be less than a dot on the screen: from .9 m on they stay as large as they look there, and past 5 m they shrink away again
  farDots(m) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('gl_PointSize *= ( scale / - mvPosition.z );', '{ float gz = - mvPosition.z; gl_PointSize *= scale / ( gz < .9 ? gz : mix( .9, gz, smoothstep( 5., 14., gz ) ) ); }'); }; m.customProgramCacheKey = () => 'farDots'; },
  dropFloat(f) { for (let i = 0; i < 20; i++) { const a = Math.random() < .8 ? MID + rr(-.5, .5) : rr(0, 6.28), r = shoreR(a) - rr(.6, 4); f.pos.set(Math.cos(a) * r, 0, Math.sin(a) * r); if (landH(f.pos.x, f.pos.z) < -.1) return; } },
  // a place for the school: mostly over the plants, sometimes right at the edge, deep in winter
  schoolSpot() {
    const deep = this.env.season === 3; if (!deep && Math.random() < .68) { const b = this.beds[Math.floor(Math.random() * this.beds.length)]; return new THREE.Vector3(b.x, Math.max(b.y + .06, -rr(.07, .2)), b.z); }
    const a = MID + rr(-.6, .6), r = shoreR(a) - (deep ? rr(5, 8) : rr(.7, 4)), x = Math.cos(a) * r, z = Math.sin(a) * r, g = landH(x, z); return new THREE.Vector3(x, deep ? Math.max(g + .12, -1.2) : g * rr(.3, .7), z);
  },
  fishSpot() {
    const deep = this.env.season === 3, edge = !deep && Math.random() < .5; for (let i = 0; i < 30; i++) { const a = MID + rr(-.8, .8), r = shoreR(a) - (deep ? rr(5, 9) : edge ? rr(.7, 1.5) : rr(1.6, 6)), x = Math.cos(a) * r, z = Math.sin(a) * r, g = landH(x, z); if (g < -.2) return new THREE.Vector3(x, deep ? Math.max(g + .15, -1.4) : Math.max(g * rr(.35, .75), edge || this.env.dark ? -rr(.06, .18) : -1), z); }
    return this.inPond();
  },
  addFish(kind, o = {}) {
    const { at, ...q } = o, p = at ? at.clone() : kind === 'minnow' ? this.schoolSpot() : this.fishSpot();
    if (kind === 'minnow') { const n = [0, 1].map(i => this.list.filter(m => m.kind === 'minnow' && !m.gone && m.sch === i)); q.sch ??= n[0].length <= n[1].length ? 0 : 1; const l = n[q.sch]; q.slot = 0; while (l.some(m => m.slot === q.slot)) q.slot++; if (!at) p.copy(this.schools[q.sch].c).add(V.set(rr(-.15, .15), rr(-.03, .03), rr(-.15, .15))); }
    const e = this.add(kind, p, { grow: 1, cool: rr(5, 35), fed: 0, ...q }); this.keepDeep(e); return e;
  },
  inReeds(q) { return !!this.nearReed(q.pos, .11); },
  // out of reach of anything that hunts from above or from the bank
  fishSafe(q) { const g = landH(q.pos.x, q.pos.z); return this.env.season === 3 || (q.kind === 'bass' ? q.pos.y < -.2 : q.pos.y < -.15 || g < -.5 || this.inReeds(q)); },
  // dry ground all the way to the water's edge beside it
  bankWay(a, b) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / .4); for (let i = 1; i < n; i++) { const k = i / n; if ((1 - k) * d > 1.45 && landH(a.x + dx * k, a.z + dz * k) < .006) return false; } return true; },
  foxReach(q, e) { return q.kind === 'bass' ? !this.fishSafe(q) && shoreDist(q.pos.x, q.pos.z) > -1.15 && (!e || this.bankWay(e.pos, q.pos)) : landH(q.pos.x, q.pos.z) > .01; },
  scareFish(e, from) { const a = Math.atan2(e.pos.x - from.pos.x, e.pos.z - from.pos.z); for (const q of this.list) if (isFish(q) && q.kind === e.kind && !q.player && !q.staged && !q.gone && (q === e || (q.kind === 'minnow' && q.pos.distanceTo(e.pos) < .45))) { q.fear = rr(.7, 1.3); q.flee = a + rr(-.7, .7); q.prey = null; q.lunge = null; } },
  stepFish(dt) {
    const cold = this.env.season === 3; this.floatMesh.visible = !cold;
    this.floats.forEach((f, i) => { if (f.dead > 0 && (f.dead -= dt) <= 0) this.dropFloat(f); if (cold) f.dead = Math.max(f.dead, 1); f.pos.x += Math.sin(this.t * .3 + f.k) * dt * .012; f.pos.z += Math.cos(this.t * .24 + f.k * 2) * dt * .012; this.floatP[i * 3] = f.pos.x; this.floatP[i * 3 + 1] = f.dead > 0 ? -999 : .002; this.floatP[i * 3 + 2] = f.pos.z; }); this.floatMesh.geometry.attributes.position.needsUpdate = true;
    for (const s of this.schools) { if ((s.t -= dt) < 0 && !s.hold) { s.t = cold ? rr(40, 80) : rr(9, 24); s.p = this.schoolSpot(); if (this.env.dark && !cold) { const l = this.reedBeds ||= this.W.reeds.filter(r => r.base < -.15 && r.base > -.5); let r = l[0], bd = 1e9; for (let i = 0; i < 30; i++) { const q = l[Math.floor(Math.random() * l.length)], d = Math.hypot(q.x - s.c.x, q.z - s.c.z); if (d < bd) { bd = d; r = q; } } s.p.set(r.x, r.base * .6, r.z); s.t = 60; } } V.copy(s.p).sub(s.c); const d = V.length(); if (d > .03) { V.divideScalar(d); s.dir.lerp(V, damp(1.2, dt)); s.c.addScaledVector(V, Math.min(d, (cold || this.env.dark ? .05 : .15) * Math.min(1, d / .4 + .2) * dt)); } else s.dir.multiplyScalar(1 - damp(1, dt)); s.c.y = clamp(s.c.y, landH(s.c.x, s.c.z) + .03, -.03); }
  },

  // ----- minnow: keeps its place in the school, darts from danger -----
  ai_minnow(e, dt) {
    e.move.set(0, 0, 0); e.dash = false; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 3) return this.remove(e); e.grow = Math.min(1, e.grow + dt / 500);
    if (e.fear > 0) { e.fear -= dt; e.dash = true; e.move.set(Math.sin(e.flee), -.25, Math.cos(e.flee)); if (landH(e.pos.x, e.pos.z) > -.09) e.flee = turn(e.flee, Math.atan2(-e.pos.x, -e.pos.z), damp(9, dt)); return; }
    const b = this.nearest(e.pos, 'bass', .8, q => q.dash || q.pos.distanceTo(e.pos) < .22); if (b && Math.random() < dt * 5) { this.scareFish(e, b); return; }
    const s = this.schools[e.sch], a = e.slot * 2.4, r = .055 * Math.sqrt(e.slot + .6); V.set(s.c.x + Math.cos(a) * r + Math.sin(e.t * .6) * .02, s.c.y + ((e.slot % 3) - 1) * .022 + Math.sin(e.t * .8) * .008, s.c.z + Math.sin(a) * r + Math.cos(e.t * .5) * .02).sub(e.pos); const d = V.length(); e.move.copy(V).multiplyScalar(Math.min(1, d / .3) / Math.max(d, .01)).addScaledVector(s.dir, .3); if (d > 1.2) e.dash = true;
  },
  up_minnow(e, dt) { this.swim(e, dt, T.minnow); },

  // ----- small bass: patrols, then stalks, holds still and lunges -----
  ai_bass(e, dt) {
    const n = this.env; e.move.set(0, 0, 0); e.dash = false; e.timer -= dt; if (e.leaving && this.eye && e.pos.distanceTo(this.eye) > 4) return this.remove(e); e.grow = Math.min(1, e.grow + dt / 800);
    if (e.fear > 0) { e.fear -= dt; e.dash = true; e.move.set(-e.pos.x, 0, -e.pos.z).normalize(); e.move.y = -.5; e.prey = e.lunge = null; return; } if (e.munch > 0) return;
    if (e.lunge) {
      const l = e.lunge, q = l.q; l.t += dt; e.dash = true; V.copy(l.to).sub(e.pos); const d = V.length(); e.move.copy(V).divideScalar(Math.max(d, .001)); if (d > .05 && l.t < .8) return;
      const L = bodyLength(e), m = q.gone ? 9 : q.pos.distanceTo(e.pos), hit = !q.gone && !(q.player && q.safe) && !this.inReeds(q) && (q.player ? m < L * .5 : m < L * .75 && Math.random() < T.bass.aiHit); e.lunge = e.prey = null; this.witness(e); this.on.strike?.(e);
      if (hit) { this.eat(e, q); e.munch = 1.4; e.cool = T.bass.aiRest; } else { if (!q.gone) this.startle(q, e); e.cool = 16; } return;
    }
    if (e.prey) {
      const q = e.prey; if (q.gone || q.climb || this.spared(q) || this.inReeds(q) || (e.hunt = (e.hunt || 0) + dt) > 16) { e.prey = null; e.aimT = 0; e.cool = 12; return; } V.copy(q.pos).sub(e.pos); const d = V.length(); if (d > .55) { e.move.copy(V).multiplyScalar(.85 / d); e.aimT = 0; return; }
      e.yaw = turn(e.yaw, Math.atan2(V.x, V.z), damp(6, dt)); if ((e.aimT = (e.aimT || 0) + dt) > .5) { e.aimT = 0; const to = q.pos.clone(); if (!q.player) to.addScaledVector(q.vel, .2); e.lunge = { q, to, t: 0 }; } return; // it holds still for a moment first, which is your warning
    }
    if (e.cool < 0 && n.season < 3) { e.cool = 3; let b = null, bd = 2.6; for (const q of this.list) if (PREY.includes(q.kind) && !q.gone && !q.staged && !q.climb && !this.hush(q, 1.4) && (q.player || this.count(q.kind) > T.min[q.kind] + 1) && !this.inReeds(q)) { const d = q.pos.distanceTo(e.pos) * (q.kind === 'minnow' ? .6 : 1) * rr(.8, 1.2); if (d < bd) { bd = d; b = q; } } if (b) { e.prey = b; e.hunt = e.aimT = 0; return; } }
    if (!e.goal || e.timer < 0) { e.goal = this.fishSpot(); e.timer = rr(9, 22); } V.copy(e.goal).sub(e.pos); const d = V.length(); if (d < .15) { if (e.timer > 5) e.timer = rr(2, 5); return; } e.move.copy(V).multiplyScalar((n.season === 3 ? .4 : .55) * Math.min(1, d / .5 + .2) / d);
  },
  up_bass(e, dt) { this.swim(e, dt, T.bass); },
  fishReach: e => .035 + bodyLength(e) * .4,
  // a minnow's bite of a plant, or of a gnat on the water
  nibble(e, o, type) { if (type === 'algae') { o.amt = .05; o.bite = 0; } else o.dead = rr(9, 18); this.gain(e, type); e.munch = .6; this.on.gnat?.(e); },
  nearFloat(p, r) { let b = null, bd = r; for (const f of this.floats) if (!(f.dead > 0)) { const d = f.pos.distanceTo(p); if (d < bd) { bd = d; b = f; } } return b; },

  swim(e, dt, S) {
    const L = bodyLength(e), cold = this.env.season === 3 ? .55 : 1, top = (e.dash ? S.dash : S.swim) * (.55 + .45 * e.grow) * cold; e.munch = Math.max(0, (e.munch || 0) - dt); e.vel.lerp(V.copy(e.move).clampLength(0, 1).multiplyScalar(top), damp(e.dash ? 7 : 2.8, dt)); e.pos.addScaledVector(e.vel, dt); this.keepDeep(e, L);
    const s = e.vel.length(), f = Math.hypot(e.vel.x, e.vel.z); if (f > .02) { e.yaw = turn(e.yaw, Math.atan2(e.vel.x, e.vel.z), damp(e.dash ? 10 : 4.5, dt)); e.pitch = lerp(e.pitch, -Math.atan2(clamp(e.vel.y, -f, f), f) * .8, damp(5, dt)); } else e.pitch = lerp(e.pitch, 0, damp(3, dt));
    const k = Math.min(3, s / L); e.wag = (e.wag || 0) + dt * (4 + k * 9); e.sway = lerp(e.sway ?? .12, .1 + Math.min(.2, k * .07), damp(5, dt)); e.energy -= e.player && this.env.season < 3 ? dt * T.energyDrain * .8 : 0;
  },
  // never aground, never out of the water
  keepDeep(e, L = bodyLength(e)) { const pad = L * (e.kind === 'bass' ? .18 : .115) + .002, need = -(pad * 2 + .035), p = e.pos; for (let i = 0; i < 80 && landH(p.x, p.z) > need; i++) { const k = .015 / Math.max(.1, Math.hypot(p.x, p.z)); p.x -= p.x * k; p.z -= p.z * k; } p.y = clamp(p.y, landH(p.x, p.z) + pad, this.env.season === 3 ? -.12 : -pad); },

  // ----- eggs, and keeping numbers steady -----
  spawnNear(p) { return this.beds.reduce((b, q) => !b || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? q : b, null); },
  layFish(e) { e.fed = 0; return this.add('clutch', new THREE.Vector3(e.pos.x, landH(e.pos.x, e.pos.z) + .003, e.pos.z), { of: e.kind, coat: e.kind, mom: e, mine: !!e.player, dur: 25, yaw: rr(0, 6) }); },
  hatchFish(q) { for (let i = 0; i < (q.mine ? 5 : 4); i++) this.addFish(q.of, { grow: .05, at: V2.set(q.pos.x + rr(-.06, .06), q.pos.y + .03, q.pos.z + rr(-.06, .06)) }); this.remove(q); },
  balanceFish() {
    for (const k of ['bass', 'minnow']) {
      const l = this.of(k), free = l.filter(e => !e.player && !e.staged); if (l.length < T.min[k]) this.addFish(k, { grow: rr(.4, .8) }); else if (l.length < T.start[k] && this.env.season < 2 && !this.list.some(q => q.kind === 'clutch' && !q.gone && q.of === k)) { const m = free.find(e => e.grow >= 1 && landH(e.pos.x, e.pos.z) > -.6); if (m) this.layFish(m); }
      const x = free.length - T.max[k]; if (x > 0) free.sort((a, b) => b.age - a.age).slice(0, x).forEach(e => { e.leaving = true; });
    }
  },
  settleFish(s, refill) {
    for (const q of this.schools) { q.t = 0; if (s === 3) q.c.copy(q.p = this.schoolSpot()); }
    for (const e of [...this.of('bass'), ...this.of('minnow')]) { e.goal = null; if (e.player) continue; e.prey = e.lunge = null; if (s === 3) { e.pos.copy(e.kind === 'minnow' ? this.schools[e.sch].c : this.fishSpot()); this.keepDeep(e); } }
    if (refill) for (const k of ['bass', 'minnow']) for (let i = this.count(k); i < T.start[k]; i++) this.addFish(k, { grow: rr(.5, 1) });
  },
};
