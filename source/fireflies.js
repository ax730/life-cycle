// Fireflies: small lights over the meadow on dry nights, from late spring through summer. Frogs can catch them; a bat spits them out.
import * as THREE from 'three';
import { canvas, rr, lerp, landH } from './world.js';

const N = 200, PERIOD = 4.6;
export const FireflyLife = {
  initFireflies() {
    this.fireflies = Array.from({ length: N }, (_, i) => { const c = i % 3 ? this.spread('firefly', .95, .3, 11) : this.landSpot(.8, .1, 2.5); c.y = Math.max(0, landH(c.x, c.z)) + (i % 3 ? rr(.35, 1.7) : rr(.12, .5)); return { c, k: [rr(.16, .4), rr(.2, .5), rr(.16, .4), rr(0, 9), rr(0, 9), rr(0, 9)], pos: c.clone(), dead: 1, beat: rr(0, PERIOD), glow: 0 }; });
    this.fp = new Float32Array(N * 3).fill(-999); this.fc = new Float32Array(N * 3); this.glowing = 0;
    const halo = canvas(64, 64, g => { const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, '#fff'); a.addColorStop(.2, 'rgba(255,255,255,.95)'); a.addColorStop(.34, 'rgba(255,255,255,.34)'); a.addColorStop(.62, 'rgba(255,255,255,.1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); });
    this.fireflyMesh = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.fp, 3)).setAttribute('color', new THREE.BufferAttribute(this.fc, 3)), new THREE.PointsMaterial({ size: .34, map: halo, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.fireflyMesh.frustumCulled = false; this.fireflyMesh.visible = false; this.scene.add(this.fireflyMesh);
  },
  fireflyTime() { const e = this.env; return e.dark && !e.raining && (e.season === 1 || (e.season === 0 && e.through > .5)); },
  stepFireflies(dt) {
    const on = this.fireflyTime(); this.glowing = lerp(this.glowing, on ? 1 : 0, 1 - Math.exp(-dt * .9)); if (!on && this.glowing < .02) { this.fireflyMesh.visible = false; for (const f of this.fireflies) f.dead = Math.max(f.dead, .5); return; } this.fireflyMesh.visible = true;
    this.fireflies.forEach((f, i) => {
      if (f.dead > 0) f.dead -= dt; const k = f.k, t = this.t; f.beat = (f.beat + dt) % PERIOD; const u = f.beat / 1.1, lit = u < 1 ? Math.sin(Math.pow(u, .6) * Math.PI) : 0; f.glow = f.dead > 0 ? 0 : lit;
      f.pos.set(f.c.x + Math.sin(t * k[0] + k[3]) * .7, f.c.y + Math.sin(t * k[1] + k[4]) * .1 + (u < 1 ? .1 * (u * u - u) : 0), f.c.z + Math.cos(t * k[2] + k[5]) * .7); if (f.off) this.swerve(f, dt); // each flash dips and climbs, like a J
      const b = (.03 + 2.3 * f.glow) * (f.dead > 0 ? 0 : 1) * this.glowing; f.pos.toArray(this.fp, i * 3); this.fc[i * 3] = .66 * b; this.fc[i * 3 + 1] = b; this.fc[i * 3 + 2] = .04 * b;
    });
    this.fireflyMesh.geometry.attributes.position.needsUpdate = this.fireflyMesh.geometry.attributes.color.needsUpdate = true;
  },
  // what a frog can catch: a gnat or a moth, or a firefly on a summer night
  nearBug(p, range) { let b = this.nearBatFood(p, range), bd = b ? b.pos.distanceTo(p) : range; for (const f of this.fireflies) if (f.dead <= 0) { const d = f.pos.distanceTo(p); if (d < bd) { bd = d; b = f; } } return b; },
};
