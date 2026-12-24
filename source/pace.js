// Pacing: about once every T.pace.every seconds something happens near the player.
// If it has been quiet, a hunter that is already out there comes their way. After a close call they are left alone for a while.
import * as THREE from 'three';
import { T } from './tuning.js';
import { landH, rr } from './world.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), LEAD = 4; // a little early, as a hunter takes a moment to arrive
export const RAPTOR_PREY = ['mouse', 'rabbit', 'squirrel', 'snake', 'lizard', 'frog', 'bird', 'duck', 'bat', 'bass'], FOX = ['bass', 'duck', 'rabbit', 'squirrel', 'mouse', 'bird', 'frog'], SNAKE_PREY = ['frog', 'mouse', 'lizard', 'bird', 'rabbit', 'duck', 'squirrel'], WET = ['tadpole', 'larva', 'bass', 'minnow'];
export const PaceLife = {
  initPace() { this.pace = { quiet: 0, calm: 0, turn: 0, threat: false, log: [] }; this.focus = null; },
  startPace() { Object.assign(this.pace, { quiet: 0, calm: 0, threat: false }); },
  // the player, while safe or just after a close call
  spared(q) { return q.player && (!!q.safe || this.pace.calm > 0); },
  // too soon after the last thing that happened: hunters choosing for themselves look elsewhere
  hush(q, reach = 0, always = false) { if (always && this.focus) return q.player || q.pos.distanceTo(this.focus.pos) < reach; /* near the player, only the pacing sends a hawk or owl */ if (q.player) return this.spared(q) || this.pace.quiet < T.pace.every * .8; const f = this.focus; return !!f && reach > 0 && this.pace.quiet < T.pace.every * .9 && q.pos.distanceTo(f.pos) < reach; },
  note(what) { this.pace.quiet = 0; this.pace.log.push({ t: this.t, what }); if (this.pace.log.length > 200) this.pace.log.shift(); },
  // a strike close enough for the player to see
  witness(h) {
    const f = this.focus; if (!f || h.player || h.prey === f.me || h.staged) return;
    // a bird or a lizard after an insect, or a snake after a cricket, is everyday life: it does not count, or real danger would never get its turn. To an insect it is danger
    if ((h.kind === 'bird' || h.kind === 'lizard' || (h.kind === 'snake' && h.prey && !h.prey.kind)) && !['butterfly', 'caterpillar', 'dragonfly', 'spider'].includes(f.me?.kind)) return; const wet = landH(f.pos.x, f.pos.z) < 0 && f.pos.y < .05; const low = h.kind === 'larva' || h.kind === 'bass'; if (low !== wet && (low || WET.includes(f.me?.kind))) return; // from under water you only see what happens under water
    if (h.pos.distanceTo(f.pos) < { hawk: 20, owl: 20, raven: 16, bird: 4, lizard: 2, fox: 14, snake: 4, frog: 3, larva: .7, bass: .8 }[h.kind]) this.note('seen ' + h.kind);
  },
  stepPace(dt) {
    const f = this.focus, P = this.pace; if (!f) return; const me = f.me; P.quiet += dt; P.calm -= dt;
    const threat = !!me && this.list.some(h => !h.player && !h.gone && (h.prey === me || h.aim === me && h.wind > 0 || h.quarry === me));
    if (threat) { if (!P.threat) this.note('hunted'); P.quiet = 0; } else if (P.threat) { P.calm = T.pace.calm; P.quiet = 0; } P.threat = threat;
    if (P.quiet > T.pace.every - LEAD && P.calm <= 0) { const r = this.bring(me, f.pos); P.quiet = r === 'now' ? 0 : T.pace.every - LEAD - (r ? 32 : 1.5); } // and if nothing comes of it, try again
  },
  bring(me, pos) {
    const e = this.env, P = this.pace, dry = !e.raining, sky = dry ? (e.dark ? 'owl' : 'hawk') : null, snakes = dry && !e.dark && this.count('snake') > 0, at = [], show = [];
    if (me && !this.spared(me)) {
      if (sky && RAPTOR_PREY.includes(me.kind) && this.canTake(sky, me) && !this.hidden(me)) at.push(() => this.callRaptor(sky, me));
      if (snakes && SNAKE_PREY.includes(me.kind) && this.snakeCan(me) && (me.kind === 'tadpole' || !this.hidden(me)) && (['minnow', 'tadpole', 'duck'].includes(me.kind) || landH(me.pos.x, me.pos.z) > .01)) at.push(() => this.callSnake(me));
      if (dry && !e.dark && ['mouse', 'lizard', 'frog', 'minnow'].includes(me.kind) && !this.hidden(me)) at.push(() => this.callRaptor('raven', me));
      if (dry && FOX.includes(me.kind) && !this.hidden(me) && this.foxReach(me)) at.push(() => this.callFox(me));
      if (dry && !e.dark && e.season < 3 && (me.kind === 'butterfly' || me.kind === 'caterpillar') && !me.climb) at.push(() => this.callBird(me));
      if (e.season < 3 && WET.includes(me.kind) && me.kind !== 'bass' && !me.climb) at.push(() => this.callBass(me));
      if (me.kind === 'tadpole') at.push(() => this.callLarva(me)); if (me.kind === 'dragonfly') at.push(() => this.callFrog(me));
    }
    if (me && ['hawk', 'owl', 'raven', 'fox', 'snake', 'larva', 'bass'].includes(me.kind)) show.push(() => this.callPrey(me));
    const near = (kinds, r) => { const l = this.list.filter(q => kinds.includes(q.kind) && !q.gone && !q.player && !q.staged && q.pos.distanceTo(pos) < r && !this.hidden(q)); return l[Math.floor(Math.random() * l.length)]; };
    const wet = me && WET.includes(me.kind); /* under water, hunts up here go unseen */
    if (sky && !wet && sky !== me?.kind) show.push(() => { const q = near(RAPTOR_PREY, 16); return q && this.canTake(sky, q) && this.callRaptor(sky, q); });
    if (snakes && !wet && me?.kind !== 'snake') show.push(() => { const q = near(['frog', 'mouse', 'lizard'], 3.5); return q && this.callSnake(q); });
    if (dry && !e.dark && !wet) show.push(() => { const q = this.list.find(q => (q.kind === 'butterfly' || q.kind === 'caterpillar') && !q.player && !q.staged && !this.bugSafe(q) && q.pos.distanceTo(pos) < 4); return q && this.callBird(q); });
    if (dry && !wet && me?.kind !== 'fox') show.push(() => { const q = near(FOX, 11); return q && this.foxReach(q) && this.callFox(q); });
    const mix = l => l.sort(() => Math.random() - .5), order = P.turn++ % 2 ? [...mix(show), ...mix(at)] : [...mix(at), ...mix(show)]; for (const go of order) { const r = go(); if (r) return r; } return false;
  },
  free(kind, p, f) { return this.nearest(p, kind, 200, h => !h.player && !h.staged && !h.prey && !h.asleep && !h.leaving && !h.hib && !(h.munch > 0) && (!f || f(h))); },
  callRaptor(kind, q) { const h = this.free(kind, q.pos); if (!h) return false; Object.assign(h, { prey: q, plan: null, lock: null, diving: false, seen: false, aimT: 0, hunt: -Math.min(20, h.pos.distanceTo(q.pos) / 5) }); return true; },
  callBird(q) { const h = this.free('bird', q.pos); if (!h) return false; Object.assign(h, { prey: q, plan: null, hunt: -h.pos.distanceTo(q.pos) / 2.5 }); return true; },
  // ducklings but not grown ducks; bats only at night, by the owl
  canTake(kind, q) { return q.kind === 'duck' ? q.grow < .6 && kind !== 'raven' : q.kind === 'bat' || q.kind === 'bass' ? kind === 'owl' : q.kind === 'minnow' ? kind === 'raven' : true; },
  callBass(me) {
    const b = this.free('bass', me.pos, h => h.grow > .5 && (h.pos.distanceTo(me.pos) < 2.5 || !this.inView?.(h.pos))); if (!b) return false;
    if (b.pos.distanceTo(me.pos) > 2.5) { const to = this.unseen(me.pos, 1.3, 2.2, p => p.y < -.28); if (!to) return false; to.y = Math.max(to.y * .6, me.pos.y - .3); b.pos.copy(to); b.vel.set(0, 0, 0); }
    Object.assign(b, { prey: me, hunt: 0, aimT: 0, lunge: null, goal: null, fear: 0 }); return true;
  },
  callFox(q) { const h = this.free('fox', q.pos); if (!h || h.leap) return false; Object.assign(h, { prey: q, hunt: -Math.min(30, h.pos.distanceTo(q.pos) / 2), chase: 0, nap: false, goal: null }); return true; },
  // a spot of the wanted distance from an animal that the player cannot see
  unseen(p, near, far, ok) { for (let i = 0; i < 40; i++) { const a = rr(0, 6.283), r = rr(near, far), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; V.set(x, landH(x, z), z); if (ok(V) && !this.inView?.(V)) return V.clone(); } return null; },
  callSnake(q) {
    const s = this.free('snake', q.pos); if (!s || s.grow < .5 || s.up) return false;
    if (s.pos.distanceTo(q.pos) > 3) { if (this.inView?.(s.pos)) return false; const to = this.unseen(q.pos, 1.9, 2.9, p => p.y > .01 && this.W.solids.every(w => Math.hypot(w.x - p.x, w.z - p.z) > w.r + .1)); if (!to) return false; s.pos.copy(to); s.yaw = Math.atan2(q.pos.x - to.x, q.pos.z - to.z); this.layTrail(s); }
    Object.assign(s, { prey: q, chase: 0, cool: -1, goal: null }); return true;
  },
  callLarva(me) {
    const l = this.free('larva', me.pos, h => !h.climb && h.grow < 1 && (h.pos.distanceTo(me.pos) < 1 || !this.inView?.(h.pos))); if (!l) return false;
    if (l.pos.distanceTo(me.pos) > 1) { const to = this.unseen(me.pos, .5, .95, p => p.y < -.06); if (!to) return false; l.pos.copy(to); l.vel.set(0, 0, 0); } Object.assign(l, { quarry: me, left: 14, cool: 0 }); return true;
  },
  callFrog(me) { // a frog on the bank or a lily pad, right below
    let b = null, bd = 1.1; for (const p of this.W.perches) { const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); if (d < bd) { bd = d; b = p; } } if (!b || me.pos.y > Math.max(0, landH(b.x, b.z)) + .9) return false;
    const f = this.free('frog', me.pos, h => h.state === 'sit' && h.size > .7); if (!f) return false; if (f.pos.distanceTo(me.pos) > 1.2) { V.set(b.x, Math.max(.006, landH(b.x, b.z)), b.z); if (this.inView?.(f.pos) || this.inView?.(V)) return false; f.pos.copy(V); f.vel.set(0, 0, 0); } f.cool = -1; f.goal = null; f.timer = 12; return true;
  },
  callPrey(me) {
    if (me.kind === 'bass') { // a school of minnows comes by
      const s = this.schools[Math.random() < .5 ? 0 : 1]; V.copy(me.pos).addScaledVector(V2.set(Math.sin(me.yaw), 0, Math.cos(me.yaw)), 1.2); if (landH(V.x, V.z) > -.15) return false; s.p = V.clone(); s.t = 25;
      if (s.c.distanceTo(me.pos) > 5 && !this.inView?.(s.c)) { const to = this.unseen(me.pos, 2.2, 3.5, p => p.y < -.2); if (to) { to.y *= .5; s.c.copy(to); for (const m of this.of('minnow')) if (m.sch === this.schools.indexOf(s) && !m.player && !m.staged && !this.inView?.(m.pos)) m.pos.copy(to); } } this.note('prey'); return 'now';
    }
    if (me.kind === 'larva') { const l = this.of('tadpole').filter(t => !t.staged).sort((a, b) => a.pos.distanceTo(me.pos) - b.pos.distanceTo(me.pos)).slice(0, 3), a = this.nearAlgae(me, 1.5); if (!l.length || !a) return false; for (const t of l) { t.food = a; t.timer = 16; } this.note('prey'); return 'now'; }
    const l = [...this.of('mouse'), ...(me.kind === 'snake' || me.kind === 'raven' ? [] : this.of('rabbit'))].filter(m => !m.staged && !m.player && !(m.fear > 0)).sort((a, b) => a.pos.distanceTo(me.pos) - b.pos.distanceTo(me.pos)).slice(0, 2); if (!l.length) return false; for (const m of l) { m.wake = this.t + 24; m.out = true; m.timer = 18; m.munch = 0; } this.note('prey'); return 'now';
  },
};
