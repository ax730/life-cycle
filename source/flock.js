// The ravens: one group of five. They rest, fly and move on together. One or two at a time slip away to hunt or feed, and come back.
import * as THREE from 'three';
import { landH, shoreDist, rr } from './world.js';

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, AWAY = 2;
export const FlockLife = {
  ravens() { return this.list.filter(e => e.kind === 'raven' && !e.gone && !e.staged && !e.leaving && !(e.nurse > 0) && !(e.fam && e.rear !== 'away')); },
  // a place for all of them: real perches first, the ground between them for the rest
  // where they like to be. Together on the dead tree at the seep, for food at the berries (or wherever there is most to eat), and one tall tree for every night
  favourite(why) {
    if (why === 'company') return this.placeOf('seep'); const s = this.env.season; if (s === 1 || s === 2) return this.placeOf('berry');
    const food = q => this.seeds.filter(k => !(k.dead > 0) && Math.hypot(k.pos.x - q.x, k.pos.z - q.z) < q.r + 3).length + this.crickets.filter(k => !(k.dead > 0) && Math.hypot(k.pos.x - q.x, k.pos.z - q.z) < q.r + 3).length; return this.places.filter(q => q.kind !== 'seep').sort((a, b) => food(b) - food(a))[0];
  },
  bedTree() { return this.homeTree ||= this.W.trees.filter(t => this.roosts(t).length >= 5 && Math.hypot(t.x, t.z) < 50).sort((a, b) => Math.hypot(a.x - this.hawkHome.x, a.z - this.hawkHome.z) - Math.hypot(b.x - this.hawkHome.x, b.z - this.hawkHome.z))[0]; },
  flockSite(near, night, fav) {
    const W = this.W, all = this.freePerches ||= this.perches({ kind: 'raven' }).filter(p => !W.solids.some(q => q.top > p.y + .06 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + .05)); /* not the ones tucked in behind a taller stone */ let best = null, bs = -1e9;
    if (fav) { const seats = [], free = q => !this.list.some(h => (h.kind === 'hawk' || h.kind === 'owl') && h.state === 'perch' && Math.hypot(h.pos.x - q.x, h.pos.y - q.y, h.pos.z - q.z) < 1.2), add = (l, gap) => { for (const q of l) if (seats.length < 7 && free(q) && seats.every(o => Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) > gap)) seats.push(q); }; add((fav.stand || []).slice().sort(() => Math.random() - .5), .55); add(all.filter(q => Math.hypot(q.x - fav.x, q.z - fav.z) < 6.5).sort(() => Math.random() - .5), 1); best = { x: fav.x, z: fav.z, seats }; }
    for (let i = 0; i < 26 && !fav; i++) {
      const p = this.places[Math.floor(Math.random() * this.places.length)], c = night || Math.random() < .5 ? all[Math.floor(Math.random() * all.length)] : p, d = near ? Math.hypot(c.x - near.x, c.z - near.z) : 0, old = this.flock ? Math.hypot(c.x - this.flock.x, c.z - this.flock.z) : 99; if (Math.hypot(c.x, c.z) > 50 || shoreDist(c.x, c.z) < 2 || (!near && old < 9)) continue;
      const seats = []; for (const q of all.filter(q => Math.hypot(q.x - c.x, q.z - c.z) < 7).sort(() => Math.random() - .5)) if (seats.length < 7 && seats.every(o => Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) > 1) && !this.list.some(h => (h.kind === 'hawk' || h.kind === 'owl') && h.state === 'perch' && Math.hypot(h.pos.x - q.x, h.pos.y - q.y, h.pos.z - q.z) < 1.2)) seats.push(q);
      const v = Math.min(5, seats.length) * (night ? 3 : 1) + Math.random() * 3 - (near ? d * .35 : 0); if (v > bs) { bs = v; best = { x: c.x, z: c.z, seats }; }
    }
    if (!best) best = { x: this.hawkHome.x, z: this.hawkHome.z, seats: [] };
    for (let i = 0, n = 0; i < 300 && n < 6; i++) { const a = rr(0, 6.283), d = 1 + 3.2 * Math.sqrt(Math.random()), x = best.x + Math.cos(a) * d, z = best.z + Math.sin(a) * d; if (landH(x, z) > .06 && W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .35) && W.trees.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .6) && best.seats.every(q => !q.ground || Math.hypot(q.x - x, q.z - z) > .9)) { best.seats.push({ x, y: landH(x, z), z, ground: true }); n++; } }
    return best;
  },
  // seats along the branches of one tree, close together but not on top of each other
  roosts(t) {
    if (t.roosts) return t.roosts; const l = t.spots.map(p => ({ x: p.x, y: p.y, z: p.z })), ray = this.roostRay ||= new THREE.Raycaster(), p = new THREE.Vector3(), g = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
    for (const s of t.spots) if (s.way?.branch) for (let u = .22; u < .86; u += .08) { const c = s.way.branch; c.getPointAt(u, p); c.getTangentAt(u, g); if (Math.abs(g.y) > .72) continue; ray.set(g.set(p.x, p.y + .8, p.z), down); ray.far = 1.2; const h = ray.intersectObject(t.wood, false)[0]; if (!h || Math.abs(h.point.y - p.y) > s.way.R1 + .12) continue; if (l.every(q => Math.hypot(q.x - h.point.x, q.y - h.point.y, q.z - h.point.z) > .72)) l.push({ x: h.point.x, y: h.point.y, z: h.point.z }); }
    return t.roosts = l;
  },
  // the group settles around one point: in the same tree, or on the ground beside you
  flockBy(p, night = this.env.dark || this.env.raining) {
    const W = this.W, up = p.y - landH(p.x, p.z) > 2.2, me = this.focus?.me, seats = [], free = q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > .7 && seats.every(o => Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) > .7) && !this.list.some(h => (h.kind === 'hawk' || h.kind === 'owl') && h.state === 'perch' && Math.hypot(h.pos.x - q.x, h.pos.y - q.y, h.pos.z - q.z) < 1), far = q => Math.hypot(q.x - p.x, (q.y - p.y) * 1.2, q.z - p.z);
    if (up || night) { for (const t of W.trees.filter(t => t.spots.length).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 3)) { if (seats.length >= 5) break; for (const q of this.roosts(t).slice().sort((a, b) => far(a) - far(b))) if (seats.length < 8 && free(q)) seats.push(q); } seats.sort((a, b) => far(a) - far(b)); }
    if (!night) for (let i = 0, n = seats.length; i < 400 && n < 6; i++) { const a = rr(0, 6.283), d = 1 + 2.6 * Math.sqrt(Math.random()), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, q = { x, y: landH(x, z), z, ground: true }; if (q.y > .06 && W.solids.every(s => Math.hypot(s.x - x, s.z - z) > s.r + .35) && W.trees.every(s => Math.hypot(s.x - x, s.z - z) > s.r + .6) && seats.every(o => Math.hypot(o.x - x, o.z - z) > .8 || !o.ground)) { seats.push(q); n++; } }
    if (!seats.length) return null; this.flock = { x: p.x, z: p.z, seats, night, t: 99, wing: 0, n: (this.flock?.n || 0) + 1, by: !!me && me.kind === 'raven', top: p.y }; for (const e of this.ravens()) if (!e.player) e.seat = null; return this.flock;
  },
  // You are one of them. They roost where you roost and fly along from tree to tree, but when you go after food they leave you to it.
  withYou(me, dt) {
    const f = this.focus, still = me.state === 'perch' || me.state === 'ground'; if (f.hunt || me.munch > 0) { me.lone = 2.5; return; } if ((me.lone = (me.lone || 0) - dt) > 0 && !still) return; me.lone = Math.min(me.lone, 0);
    const F = this.flock, off = q => Math.hypot(q.x - F.x, q.z - F.z);
    if (f.to) { if (F.to !== f.to) { const g = this.flockBy(f.to); if (g) g.to = f.to; } me.calm = 0; return; } // they set off with you
    if (still) { if ((me.calm = (me.calm || 0) + dt) > .4) { if (!F.by || (off(me.pos) > 2.5 && !(F.to && off(me.pos) < 4))) this.flockBy(me.pos); if (me.calm > 3) for (const e of this.ravens()) if (!e.player && this.out(e)) { e.prey = e.forage = e.lock = null; e.diving = false; e.cool = rr(20, 40); } } return; }
    me.calm = 0; if (off(me.pos) > 7) { Object.assign(F, { x: me.pos.x, z: me.pos.z, top: Math.max(me.pos.y - 4, landH(me.pos.x, me.pos.z) + 2), wing: 2.5, by: false, to: null, led: true }); } else F.wing = Math.max(F.wing, 1); // in the air: they fly along
  },
  // the whole group moves on
  flockTo(near) { const night = this.env.dark || this.env.raining; if (night) { const l = this.W.trees.filter(t => this.roosts(t).length >= 5 && Math.hypot(t.x, t.z) < 50), c = near || this.flock || this.hawkHome, t = (!near && this.bedTree()) || l.sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; if (t && this.flockBy(this.roosts(t)[0], true)) return; } /* at night all in one tree */ let why = 'roam', fav = null; if (!near && !night) { const was = this.flock, order = Math.random() < .15 && was ? [] : was?.why === 'company' ? ['food', 'company'] : ['company', 'food']; for (const w of order) { const q = this.favourite(w); if (q && (!was || Math.hypot(q.x - was.x, q.z - was.z) > 9)) { why = w; fav = q; break; } } } /* now and then somewhere new */ const F = this.flock = { ...this.flockSite(near, night, fav), why, night, t: fav ? rr(180, 240) : rr(90, 150), wing: night ? 0 : rr(5, 13), n: (this.flock?.n || 0) + 1 }; F.top = Math.max(...F.seats.map(q => q.y), landH(F.x, F.z)); for (const e of this.ravens()) e.seat = null; const f = this.ravens().find(e => !e.player); if (f && F.n > 1 && !night) this.on.scream?.(f); },
  stepFlock(dt) {
    if (!this.flock) return this.flockTo(); const F = this.flock, me = this.focus?.me; F.t -= dt; F.wing -= dt; const night = this.env.dark || this.env.raining;
    if (me?.kind === 'raven') return this.withYou(me, dt); if (F.led && F.by === false) return this.flockTo(); /* you led them away and let go: they pick a place of their own */ if (night && !F.night) return this.flockTo();
    if (F.t < 0 && !night) { const l = this.ravens().filter(e => !e.player); if (l.filter(e => this.withGroup(e)).length >= Math.min(3, l.length)) this.flockTo(); else F.t = 6; } // it waits for those still out hunting
  },
  withGroup(e) { const F = this.flock; return !!F && Math.hypot(e.pos.x - F.x, e.pos.z - F.z) < 11; },
  out(e) { return !!(e.prey || e.forage); },
  mayLeave(e) { const me = this.focus?.me; if (me?.kind === 'raven' && (!(me.lone > 0) || Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) < 14)) return false; /* around you they stay, and they keep out of your hunt */ return this.withGroup(e) && this.flock.wing < -4 && this.ravens().filter(o => o !== e && !o.player && this.out(o)).length < AWAY; },
  // what a raven does when it is not hunting: be where the others are
  keepUp(e, dt) {
    const F = this.flock; e.move.set(0, 0, 0); e.dash = e.claw = false; if (!F || e.munch > 0 || e.jump) return; const l = this.ravens(), i = l.indexOf(e);
    if (e.fn !== F.n) { e.fn = F.n; e.late = .3 + i * .45 + rr(0, .5); e.hopAt = null; } if (F.why === 'company' && e.state !== 'fly' && Math.random() < dt * .012) this.on.scream?.(e); /* they talk to each other */ if ((e.late -= dt) > 0) return; // one after the other they take off
    const far = Math.hypot(F.x - e.pos.x, F.z - e.pos.z);
    if (!e.seat) { const taken = new Set(l.map(o => o.seat)); e.seat = F.seats.find(q => !taken.has(q) && (q.ground || this.vacant(q, e))) || F.seats[F.seats.length - 1]; }
    if (F.wing > 0 && (e.state === 'fly' || far > 12)) { this.hawkUp(e); if (far > 16) { const d = Math.max(far, .01), h = F.top + 5 + i * .7 - e.pos.y; e.move.set((F.x - e.pos.x) / d, Math.max(-.3, Math.min(.3, h * .2)), (F.z - e.pos.z) / d); } else this.circle(e, F, 5.5 + i * .55, F.top + 4.5 + i * .6, .8); return; } // a round in the air together first
    // a seat it cannot get to: try another
    if (e.state !== 'fly') e.trying = 0; else if (far < 14 && (e.trying = (e.trying || 0) + dt) > 8) { e.trying = 0; F.seats = F.seats.filter(q => q !== e.seat || l.some(o => o !== e && o.seat === q && o.state !== 'fly')); const taken = new Set(l.map(o => o.seat)); e.seat = F.seats.find(q => q.ground && !taken.has(q)) || F.seats.find(q => !taken.has(q)) || { x: F.x, y: landH(F.x, F.z), z: F.z, ground: true }; }
    const s = e.seat; if (!s.ground) { const there = this.hawkTo(e, s, dt); if (there && !F.night && Math.random() < dt * .035) { const p = this.nearPerch(e, 1.8); if (p && !l.some(o => o !== e && (o.seat === p || Math.hypot(o.pos.x - p.x, o.pos.y - p.y, o.pos.z - p.z) < .5))) { e.seat = p; this.hopTo(e, p, true); return; } } /* over to the next rock or branch */ if (there && F.why === 'company') { if (Math.random() < dt * .1) { const o = l[Math.floor(Math.random() * l.length)]; if (o !== e) e.toward = Math.atan2(o.pos.x - e.pos.x, o.pos.z - e.pos.z); } if (e.toward !== undefined) e.yaw = turn(e.yaw, e.toward, 1 - Math.exp(-3 * dt)); } return; }
    if (e.hopAt) { if (e.state === 'perch' && e.timer > 0) return; const q = e.hopAt; e.hopAt = null; if (e.state === 'perch') { this.hopTo(e, q, false); e.timer = rr(1.5, 5); return; } } // up on a rock or a branch for a while, then down again
    if (e.state !== 'ground' || Math.hypot(s.x - e.pos.x, s.z - e.pos.z) > 3) { if (this.settleDown(e, s)) e.timer = rr(1, 3); return; }
    // on the ground: a few steps, a look around, a peck at something
    if (e.step2) { const dx = e.step2.x - e.pos.x, dz = e.step2.z - e.pos.z, d = Math.hypot(dx, dz); if (d < .12 || (e.stepT = (e.stepT || 0) + dt) > 4) { e.step2 = null; e.timer = rr(1.5, 6); if (Math.random() < .35) e.munch = .7; } else e.move.set(dx / d, 0, dz / d); return; }
    if (e.timer < 0 && Math.random() < .4) { const p = this.nearPerch(e, 1.7); if (p && p.y - e.pos.y > .04 && !l.some(o => o !== e && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < .5)) { const back = e.pos.clone(); this.hopTo(e, p, true); e.hopAt = back; e.timer = rr(5, 14); return; } }
    if (e.timer < 0) { e.stepT = 0; const a = rr(0, 6.283), d = rr(.3, 1.1), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (landH(x, z) > .03 && this.W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + .25)) e.step2 = { x, z }; else e.timer = .5; } else if (Math.random() < dt * .12) { const o = l[Math.floor(Math.random() * l.length)]; if (o !== e) e.yaw = turn(e.yaw, Math.atan2(o.pos.x - e.pos.x, o.pos.z - e.pos.z), .8); }
  },
};
