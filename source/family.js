// Families. Young that stay at home for a while, and parents that keep coming back to them.
// Songbirds, ravens, hawks and owls: the parent sits on the eggs, and once they hatch it flies out and back to feed the nestlings.
// Foxes, rabbits and mice: the young stay at the den or in the bush; the parent comes home to lie down with them, and sleeps there.
// Ducks lead their ducklings themselves (duck.js). An animal you play has its young waiting at home, and they beg when you come back.
import * as THREE from 'three';
import { rr, landH } from './world.js';

// how long the young stay at home (seconds), and how grown they are when they leave
export const NURSE = { duck: 0,  bird: 50, raven: 54, hawk: 54, owl: 54, fox: 54, rabbit: 45, mouse: 40, squirrel: 50 }; // at most a minute of play
const GROWN = { bird: .5, raven: .5, hawk: .5, owl: .5, fox: .35, rabbit: .3, mouse: .35, squirrel: .5 };
// the parent's rhythm: seconds away, then seconds at home. With eggs it is mostly home.
const AWAY = { duck: [16, 26], squirrel: [14, 22], bird: [8, 13], raven: [12, 18], hawk: [12, 18], owl: [12, 18], fox: [14, 20], rabbit: [15, 22], mouse: [12, 18] };
const HOME = { duck: [20, 32], squirrel: [8, 12], bird: [5, 8], raven: [7, 10], hawk: [7, 10], owl: [7, 10], fox: [10, 15], rabbit: [7, 10], mouse: [7, 10] };
const EGGS = { away: [14, 24], home: [20, 34] }; // with the eggs left alone now and then, a thief may find them
const V = new THREE.Vector3(), damp = (k, dt) => 1 - Math.exp(-k * dt);
const flier = e => e.kind === 'bird' || e.kind === 'raven' || e.kind === 'hawk' || e.kind === 'owl';

export const FamilyLife = {
  // a parent starts sitting on its eggs
  brood(mom, nest) { if (!mom || mom.gone || mom.player || !AWAY[mom.kind]) return; mom.fam = { nest, home: nest.pos, kids: [] }; nest.fam = mom.fam; mom.rear = 'back'; mom.rearT = 0; },
  // young born or hatched: they stay home with their parent for a while
  family(mom, kids, home, nest) {
    kids = kids.filter(k => k && !k.gone && NURSE[k.kind]); if (!kids.length) return; if (mom?.gone) mom = null;
    const f = (nest && nest.fam) || (mom && mom.fam && mom.fam.home === home ? mom.fam : null) || { nest, home, kids: [] }; f.nest = nest || f.nest; f.home = home; f.kids.push(...kids); if (nest) nest.fam = f;
    for (const k of kids) { k.nurse = NURSE[k.kind] * rr(.9, 1.1); k.fam = f; k.mom = mom; k.timer = rr(0, 3); }
    if (mom) { mom.fam = f; if (!mom.player) { mom.rear = 'back'; mom.rearT = 0; } }
  },
  kidsOf(f) { return f ? f.kids.filter(k => !k.gone && k.nurse > 0) : []; },
  // the young leave home
  fledge(e) { if (e.kind === 'squirrel') this.outOfNest(e); e.nurse = 0; e.fam = null; e.goal = e.plan = null; e.timer = rr(2, 6); if (e.kind === 'bird' || e.kind === 'raven') e.state = 'perch'; },

  // ----- the young at home -----
  nursling(e, dt) {
    const f = e.fam, mom = e.mom && !e.mom.gone ? e.mom : null; e.nurse -= dt; e.move.set(0, 0, 0); e.dash = false; e.prey = null; e.asleep = false;
    const mine = mom?.player && (e.visits || 0) < 2 && e.nurse > -70; if (!f || (e.nurse <= 0 && !mine) || (f.nest && f.nest.gone)) return this.fledge(e);
    e.grow = Math.min(GROWN[e.kind], e.grow + dt * GROWN[e.kind] / NURSE[e.kind] * .6);
    if (e.kind === 'squirrel') return this.squirrelKid(e);
    const tend = mom && (mom.rear === 'tend' || (mom.player && Math.hypot(mom.pos.x - f.home.x, mom.pos.z - f.home.z) < (flier(mom) ? 1.5 : 1.2)));
    if (f.nest) { // in the nest: sitting still, heads up and mouths open when the parent is there
      const n = f.nest, l = f.kids.filter(k => !k.gone), i = l.indexOf(e), m = l.length, k = n.b.size || .12, a = i / m * 6.283 + n.yaw, r = m > 1 ? .2 * k : 0;
      e.pos.set(n.pos.x + Math.cos(a) * r, n.pos.y - .06 * k, n.pos.z + Math.sin(a) * r); e.vel.set(0, 0, 0); e.state = 'perch'; e.plan = null; e.open = 0;
      const look = tend ? Math.atan2(mom.pos.x - e.pos.x, mom.pos.z - e.pos.z) : a + Math.sin(e.t * .3 + i) * .8; e.yaw += (((look - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * damp(4, dt);
      if (tend && (e.beg = (e.beg || 0) - dt) < 0) { e.beg = rr(.5, 1.1); if (e.kind === 'bird') e.song = .7; else e.gaze = rr(-.4, .4); if (Math.random() < .25) this.on.chirp?.(e); }
      return;
    }
    // at the den or in the bush: close to home, and close to the parent when it is there
    const h = f.home, R = e.kind === 'fox' ? .9 : Math.max(.15, (h.r || .4) * .45); let g = null;
    if (mom && (tend || mom.asleep) && Math.hypot(mom.pos.x - h.x, mom.pos.z - h.z) < R + 1.5) { const i = f.kids.indexOf(e), a = i * 2.3 + (mom.yaw || 0); g = { x: mom.pos.x + Math.sin(a) * bodyR(mom), z: mom.pos.z + Math.cos(a) * bodyR(mom) }; }
    else { if ((e.timer -= dt) < 0) { e.timer = e.kind === 'fox' ? rr(1.5, 4) : rr(4, 9); const a = rr(0, 6.283), d = R * Math.sqrt(Math.random()); e.goal = e.kind === 'fox' || Math.random() < .5 ? { x: h.x + Math.cos(a) * d, z: h.z + Math.sin(a) * d } : null; } g = e.goal; }
    if (g) { const d = this.toward(e, g); if (d < .12) { e.move.set(0, 0, 0); if (!tend) e.goal = null; } else e.move.multiplyScalar(e.kind === 'fox' && !tend ? .9 : .55); }
    if (e.kind === 'fox' || e.kind === 'rabbit') e.rest = !g && tend ? 1 : 0;
  },

  // ----- the parent -----
  // true while it is busy with its family, so its own plans wait
  rearing(e, dt) {
    const f = e.fam; if (!f || e.player || !AWAY[e.kind]) return false; const kids = this.kidsOf(f), eggs = f.nest && !f.nest.gone && !f.nest.hatched;
    if (!kids.length && !eggs) { e.fam = null; e.rear = null; if (f.nest && !f.nest.gone && f.nest.hatched) f.nest.empty = true; return false; }
    if (e.prey || e.fear > 0 || e.leap || e.lunge || e.diving) return false; // hunting or running for its life comes first
    const rest = flier(e) && (e.kind === 'owl' ? !this.env.dark : this.env.dark || this.env.raining), pace = eggs ? EGGS : { away: AWAY[e.kind], home: HOME[e.kind] };
    e.rearT = (e.rearT || 0) + dt; e.rearFor ??= rr(...pace.away);
    if (e.rear === 'away') { if (rest || e.rearT > e.rearFor) { if (e.munch > 0 || e.snack || e.bite) return false; e.rear = 'back'; e.rearT = 0; } else return false; }
    if (e.rear === 'back') {
      if (!flier(e)) { e.rest = 0; e.nap = false; e.dash = false; }
      if (this.goHome(e, f, eggs, dt)) { e.rear = 'tend'; e.rearT = 0; e.rearFor = rr(...pace.home); this.fedKids(e, kids); }
      else if (e.rearT > 40) { const s = this.homeSpot(e, f, eggs); if (!this.inView?.(e.pos) && !this.inView?.(V.set(s.x, s.y, s.z))) { if (e.kind === 'squirrel') { this.sqPut(e, f.home.drey.on.L, f.home.drey.on.t, f.home.drey.on.v); e.rear = 'tend'; e.rearT = 0; return true; } e.pos.set(s.x, s.y, s.z); e.vel.set(0, 0, 0); e.state = flier(e) ? 'perch' : e.state; } else { e.rear = 'away'; e.rearT = 0; } }
      return true;
    }
    // at home
    const s = this.homeSpot(e, f, eggs); e.move.set(0, 0, 0); e.dash = false;
    if (flier(e)) { e.pos.set(s.x, s.y, s.z); e.vel.set(0, 0, 0); e.state = 'perch'; e.plan = null; if (!eggs && kids.length && (e.feed = (e.feed || 0) - dt) < 0) { e.feed = rr(1.6, 3); e.munch = e.kind === 'bird' ? .45 : 1.1; const c = f.nest.pos; e.yaw = Math.atan2(c.x - e.pos.x, c.z - e.pos.z); } }
    else if (e.kind === 'squirrel') { if (!e.nested) this.toNest(e); e.timer = 99; } // in the nest of leaves, with them
    else if (e.kind === 'duck') { e.move.set(0, 0, 0); e.vel.set(0, 0, 0); e.pos.x += (s.x - e.pos.x) * .1; e.pos.z += (s.z - e.pos.z) * .1; e.doze = .6; } // sitting on her eggs
    else { const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z); if (d > Math.max(.3, (f.home.r || 0) * .8)) { this.toward(e, s); e.move.multiplyScalar(.6); e.rest = 0; } else e.rest = 1; }
    if (e.rearT > e.rearFor && !rest) { e.rear = 'away'; e.rearT = 0; e.rearFor = rr(...pace.away); e.rest = 0; e.munch = 0; e.timer = 0; if (e.kind === 'bird') this.takeOff(e); else if (flier(e)) this.hawkUp(e); if (e.kind === 'squirrel') { e.nested = false; e.snug = null; e.plan = null; } if (e.kind === 'duck') e.doze = 0; }
    return true;
  },
  // where the parent sits: on the eggs, on the rim beside the nestlings, or lying down at home
  homeSpot(e, f, eggs) {
    if (f.nest) { const n = f.nest, k = n.b.size || .12; if (eggs) return { x: n.pos.x, y: n.pos.y - .03 * k, z: n.pos.z }; const a = n.yaw + 1.9; return { x: n.pos.x + Math.cos(a) * .47 * k, y: n.pos.y + .12 * k, z: n.pos.z + Math.sin(a) * .47 * k }; }
    const h = f.home; return { x: h.x, y: landH(h.x, h.z), z: h.z };
  },
  goHome(e, f, eggs, dt) {
    if (e.kind === 'squirrel') return this.sqGo(e, f.home.drey.on); const s = this.homeSpot(e, f, eggs); if (e.kind === 'duck') return this.duckGo(e, s, .7) < .3;
    if (e.kind === 'bird') return this.flyTo(e, s, true);
    if (flier(e)) return this.hawkTo(e, s, dt);
    return this.toward(e, s) < Math.max(.35, (f.home.r || 0) * .8);
  },
  fedKids(e, kids) { for (const k of kids) k.grow = Math.min(GROWN[k.kind], k.grow + .03); },

  // the family's beds: a fox, rabbit or mouse with young sleeps at home
  familyBed(e) { const f = e.fam; if (!f || f.nest || (!this.kidsOf(f).length && !(e.nurse > 0))) return null; return { x: f.home.x, z: f.home.z, near: .35 }; },

  // wild families: hawks and owls nest in spring and summer, foxes have kits at the den
  wildFamilies() {
    if (this.env.season > 1) return; this.layAt.fox ??= this.t + rr(60, 120); this.layAt.hawk ??= this.t + rr(40, 90); this.layAt.owl ??= this.t + rr(60, 120);
    const ready = k => this.of(k).find(e => !e.player && !e.staged && !e.leaving && !e.fam && e.grow >= 1);
    for (const k of ['hawk', 'owl']) if (this.t > this.layAt[k] && !this.list.some(q => q.kind === 'clutch' && !q.gone && q.of === k) && !this.of(k).some(e => e.nurse > 0)) { const e = ready(k); if (e && e.state === 'perch') { const c = this.layAerie(e); Object.assign(c, { brood: 1, dur: 110 }); this.layAt[k] = this.t + rr(220, 320); } }
    if (this.t > this.layAt.fox && !this.of('fox').some(e => e.nurse > 0 || e.grow < 1)) { const e = ready('fox'); if (e) { const b = this.bedFor(e), home = { x: b.x, z: b.z, r: .5 }, kids = [0, 1].map(i => this.addFox({ at: new THREE.Vector3(b.x + Math.sin(i * 2.4) * .5, 0, b.z + Math.cos(i * 2.4) * .5), grow: .05, timer: 1 })); for (const q of kids) q.pos.y = landH(q.pos.x, q.pos.z); this.family(e, kids, home); this.layAt.fox = this.t + rr(260, 360); } }
  },
};
const bodyR = m => m.kind === 'fox' ? .45 : m.kind === 'rabbit' ? .22 : .1;
