// All sound is generated live; there are no audio files.
export class Sound {
  start() {
    if (this.c) { this.c.resume(); return; } let c; try { c = this.c = new AudioContext(); } catch { return; }
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .7; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.out); this.out.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.n = n;
    const loop = (f, q, g, type = 'bandpass') => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(b).connect(a).connect(this.lp); s.start(); return a; };
    this.wind = loop(420, .5, .05); this.wet = loop(130, .6, 0, 'lowpass'); this.rain = loop(2600, .35, 0); this.rainLow = loop(700, .4, 0);
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 62; f.type = 'bandpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f).connect(g).connect(this.lp); o.start(); this.buzz = g; this.buzzO = o; this.bird = 3;
  }
  mute() { this.muted = !this.muted; if (this.c) this.out.gain.setTargetAtTime(this.muted ? 0 : .7, this.c.currentTime, .05); }
  tone(f0, f1, t, g, type = 'sine', at = 0) { const c = this.c; if (!c) return; const s = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + t); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .012); a.gain.exponentialRampToValueAtTime(.0001, s + t); o.connect(a).connect(this.lp); o.start(s); o.stop(s + t + .02); }
  hiss(f, t, g) { const c = this.c; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime; s.buffer = this.n; b.type = 'bandpass'; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(f * .35, n + t); a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b).connect(a).connect(this.lp); s.start(n, Math.random() * 3, t + .05); }
  sparrow(k = 1) { for (let i = 0; i < 4; i++) this.tone(3300 + (i % 2) * 500, 2700, .09, .05 * k, 'triangle', i * .24); }
  wren(k = 1) { for (let i = 0; i < 16; i++) this.tone(3600 + 1300 * Math.sin(i * 1.7), 3000 + 900 * Math.cos(i * 2.3), .055, .045 * k, 'sine', i * .075); }
  robin(k = 1) { [2300, 2900, 2500, 3100, 2200, 2800].forEach((f, i) => this.tone(f, f * (i % 2 ? .82 : 1.18), .2, .05 * k, 'sine', i * .27)); }
  flutter(k = 1) { for (let i = 0; i < 5; i++) this.tone(170, 90, .035, .07 * k, 'triangle', i * .045); }
  hawk(k = 1) { this.tone(3100, 1750, 1.5, .05 * k, 'sawtooth'); this.tone(3180, 1800, 1.4, .05 * k, 'triangle', .01); this.hiss(3000, 1.1, .05 * k); }
  // The owl. Far away its hoot loses its edge and picks up a soft echo from the trees. A warning (just before it dives) is shorter, higher and always close
  owl(k = 1, far = 0, warn = false) {
    const c = this.c, dry = this.lp; if (!c) return; let out = dry;
    if (far > .05) { const f = c.createBiquadFilter(), e = c.createDelay(1), g = c.createGain(), w = c.createGain(); f.type = 'lowpass'; f.frequency.value = 2400 * Math.pow(.2, far); e.delayTime.value = .19 + .17 * far; g.gain.value = .34 * far; w.gain.value = .6 * far; f.connect(dry); f.connect(e); e.connect(g).connect(e); e.connect(w).connect(dry); out = f; setTimeout(() => { for (const n of [f, e, g, w]) n.disconnect(); }, 9000); }
    this.lp = out; const l = warn ? [[0, .2], [.27, .2], [.54, .46]] : [[0, .32], [.52, .16], [.72, .42], [1.35, .36], [1.95, .4]], p = warn ? 1.14 : 1;
    l.forEach(([at, d]) => { this.tone(335 * p, 300 * p, d, (warn ? .2 : .13) * k, 'sine', at); this.tone(670 * p, 600 * p, d, .018 * k * (1 - .8 * far), 'sine', at); }); this.lp = dry;
  }
  // on a still night an owl is heard right across the meadow
  hoot(p, cam, wind, warn) { const d = p.distanceTo(cam.position), R = 46 - 22 * Math.min(1, Math.max(0, wind - .3)), k = 1 / (1 + Math.pow(d / R, 2)); if (this.c && k > .02) this.owl(k, Math.min(1, Math.max(0, (d - 12) / 70)), warn); }
  fox(k = 1) { for (let i = 0; i < 3; i++) { this.tone(780, 420, .13, .1 * k, 'sawtooth', i * .34); this.hiss(1300, .12, .05 * k); } }
  raven(k = 1) { for (let i = 0; i < 3; i++) { this.tone(460, 330, .26, .07 * k, 'sawtooth', i * .42); this.tone(232, 170, .26, .07 * k, 'sawtooth', i * .42); } this.hiss(900, .5, .04 * k); }
  quack(k = 1) { for (let i = 0; i < 3; i++) { this.tone(390 - i * 25, 270 - i * 20, .16, .09 * k, 'sawtooth', i * .24); this.tone(780, 540, .12, .03 * k, 'sawtooth', i * .24); } }
  chirp(k = 1) { for (let i = 0; i < 4; i++) this.tone(6800, 4200, .018, .03 * k, 'sine', i * .07); }
  thump(k = 1) { this.tone(95, 45, .09, .3 * k); this.tone(95, 45, .09, .25 * k, 'sine', .2); }
  thunder() { const c = this.c; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime, g = .5 + Math.random() * .5; s.buffer = this.n; s.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(240, n); b.frequency.exponentialRampToValueAtTime(50, n + 4); a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(1.1 * g, n + .12); a.gain.linearRampToValueAtTime(.4 * g, n + .7); a.gain.linearRampToValueAtTime(.7 * g, n + 1.2); a.gain.exponentialRampToValueAtTime(.001, n + 4.6); s.connect(b).connect(a).connect(this.lp); s.start(n, Math.random() * 3); s.stop(n + 4.8); }
  gulp(k = 1) { this.tone(320, 90, .16, .3 * k); this.tone(140, 260, .12, .16 * k, 'sine', .12); }
  splash(k = 1) { this.hiss(1500, .45, .35 * Math.min(1, k)); this.tone(220, 70, .18, .14 * k); }
  croak(k = 1) { for (let i = 0; i < 9; i++) this.tone(175, 118, .05, .2 * k, 'sawtooth', i * .042); }
  lick(k = 1) { this.hiss(2600, .12, .22 * k); }
  tick() { this.tone(900 + Math.random() * 300, 500, .06, .09); }
  soft() { this.tone(330, 440, .35, .1); }
  low() { this.tone(180, 55, .9, .28); }
  chime() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, f, 1.3, .09, 'sine', i * .13)); }
  at(p, cam, name, s = 1) { const k = 1 / (1 + Math.pow(p.distanceTo(cam.position) / (name === 'croak' || name === 'thump' || name === 'quack' ? 5 : name === 'fox' ? 12 : name === 'hawk' || name === 'raven' ? 16 : 1.2), 2)); if (this.c && k > .03) this[name](k * s); }
  update(wet, cam, sim, dt, sky) {
    const c = this.c; if (!c) return; const t = c.currentTime; this.lp.frequency.setTargetAtTime(wet ? 520 : 18000, t, .06); this.wind.gain.setTargetAtTime(wet ? .01 : (.03 + .035 * sky.now.wind) * (1 + .4 * Math.sin(t * .4)), t, .2); this.wet.gain.setTargetAtTime(wet ? .3 : 0, t, .15);
    const d = sim.nearest(cam.position, 'dragonfly', 3, e => e.state !== 'perch'); this.buzz.gain.setTargetAtTime(d ? .1 / (1 + Math.pow(d.pos.distanceTo(cam.position) / .4, 2)) : 0, t, .08); if (d) this.buzzO.frequency.setTargetAtTime(52 + d.vel.length() * 8, t, .1);
    const rn = sky.raining ? sky.now.wet : 0; this.rain.gain.setTargetAtTime(wet ? rn * .02 : rn * .11, t, .3); this.rainLow.gain.setTargetAtTime(wet ? rn * .1 : rn * .07, t, .3);
    // crickets on warm dry nights
    if (!wet && sky.lit < .3 && sky.season < 3 && sky.season > 0 && !sky.raining && (this.cr = (this.cr ?? 1) - dt) < 0) { this.cr = .5 + Math.random() * .9; const f = 4100 + Math.random() * 500; for (let i = 0; i < 3; i++) this.tone(f, f * .985, .035, .012, 'sine', i * .05); }
    if (!wet && sky.lit > .4 && !sky.raining && (this.bird -= dt * (sky.season === 3 ? .25 : 1)) < 0) { this.bird = 3 + Math.random() * 8; const f = 2200 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * .2), f * (.8 + Math.random() * .5), .1, .018, 'sine', i * .15); }
  }
}
