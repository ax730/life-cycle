// Time of day, weather and seasons. Everything changes by itself, or can be held at a chosen setting.
import * as THREE from 'three';
import { U, clamp, lerp, smooth, landH, shoreDist, C } from './world.js';

export const CLOCK = {
  day: 20 * 60,          // real seconds for one full day
  daysPerSeason: 3,
  parts: { dawn: [0, .1], day: [.1, .6], twilight: [.6, .7], night: [.7, 1] }, // share of the day
  start: { season: 1, t: .2, clearFor: 8 * 60 }, // a clear summer morning; the weather holds for the rest of that day
};
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TIMES = { Dawn: .065, Day: .3, Twilight: .635, Night: .85 };
// cloud cover, sun blocked, fog density, rain or snow, wind
export const WEATHER = {
  Clear: { cloud: .3, grey: 0, fog: .0062, wet: 0, wind: .6 },
  Cloudy: { cloud: .85, grey: .6, fog: .0075, wet: 0, wind: 1 },
  Rain: { cloud: 1, grey: .9, fog: .014, wet: .6, wind: 1.3 },
  Storm: { cloud: 1, grey: 1, fog: .018, wet: 1, wind: 2.5, storm: 1 },
  Fog: { cloud: .7, grey: .75, fog: .062, wet: 0, wind: .2, mist: 1 },
};
const ODDS = [ // per season: clear, cloudy, rain, storm, fog
  [.38, .24, .24, .06, .08], [.55, .2, .1, .11, .04], [.32, .28, .2, .05, .15], [.36, .28, .28, 0, .08]];
// grass tint, grass height, ground tint, leaf amount, autumn colour, leaf tint, lily pads, reed tint, snow and ice, sun tilt, far trees
const LOOK = [
  { grass: [.82, 1.16, .62], h: .85, ground: [.9, 1.08, .82], leaf: .85, fall: 0, leafT: [1.12, 1.22, .7], lily: .8, reed: [.95, 1.1, .8], cold: 0, tilt: 34, trees: [1.02, 1.12, .84], drop: 0 },
  { grass: [1, 1, 1], h: 1, ground: [1, 1, 1], leaf: 1, fall: 0, leafT: [1, 1, 1], lily: 1, reed: [1, 1, 1], cold: 0, tilt: 27, trees: [1, 1, 1], drop: 0 },
  { grass: [1.45, 1.02, .6], h: .95, ground: [1.2, .98, .78], leaf: .72, fall: 1, leafT: [1, 1, 1], lily: .55, reed: [1.5, 1.02, .6], cold: 0, tilt: 44, trees: [1, 1, 1], drop: 1 },
  { grass: [1.5, 1.2, .86], h: .55, ground: [1.02, .98, .95], leaf: 0, fall: 1, leafT: [1, 1, 1], lily: 0, reed: [1.45, 1.1, .78], cold: 1, tilt: 57, trees: [1, 1, 1], drop: 0 },
];
// by sun height in degrees: top of sky, horizon, haze colour, sunlight colour, daylight
const K = [
  [-14, [.006, .011, .03], [.016, .026, .052], '#111a28', [1, .4, .2], 0],
  [-6, [.02, .04, .11], [.1, .1, .17], '#2b3142', [1, .4, .2], .12],
  [-1, [.05, .11, .26], [.62, .33, .22], '#7d6a68', [1, .36, .14], .34],
  [5, [.08, .2, .46], [.98, .66, .4], '#c7a58a', [1, .52, .24], .64],
  [16, [.1, .27, .66], [.86, .86, .82], '#c6c8ba', [1, .7, .42], .9],
  [30, [.1, .3, .74], [.78, .88, .92], '#c3cdc2', [1, .76, .46], 1]].map(k => [k[0], new THREE.Color(...k[1]), new THREE.Color(...k[2]), C(k[3]), new THREE.Color(...k[4]), k[5]]);
const lum = c => c.r * .25 + c.g * .65 + c.b * .1, rnd = (a, b) => a + Math.random() * (b - a), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Sky {
  constructor(scene, renderer, W) {
    Object.assign(this, { scene, renderer, W, t: CLOCK.start.t, dayN: CLOCK.start.season * CLOCK.daysPerSeason, hold: { season: null, time: null, weather: null }, weather: 'Clear', left: CLOCK.start.clearFor, w: [1, 0, 0, 0], now: { ...WEATHER.Clear, storm: 0, mist: 0 }, flash: 0, bolt: 8, thunder: [], dir: new THREE.Vector3(), farDir: new THREE.Vector3(), farAge: 9, envAge: 99, envKey: 0, frame: 0, on: {}, seasonNow: CLOCK.start.season, goal: null, chill: 0, dusted: 0 });
    this.pm = new THREE.PMREMGenerator(renderer); this.zen = new THREE.Color(); this.hor = new THREE.Color(); this.sunC = new THREE.Color(); this.tmp = new THREE.Color(); this.air = new THREE.Color();
    this.particles(); this.w = this.weights(); this.update(0, null, true);
  }
  // ----- where we are -----
  get season() { return this.hold.season ?? Math.floor(this.dayN / CLOCK.daysPerSeason) % 4; }
  get through() { return this.hold.season === null ? ((this.dayN % CLOCK.daysPerSeason) + this.t) / CLOCK.daysPerSeason : .4; } // 0 to 1 through the season
  get part() { for (const k in CLOCK.parts) if (this.t < CLOCK.parts[k][1]) return k; return 'night'; }
  get clock() { const p = CLOCK.parts, t = this.t, f = (a, h0, h1) => h0 + (t - a[0]) / (a[1] - a[0]) * (h1 - h0), h = (t < .1 ? f(p.dawn, 5, 7) : t < .6 ? f(p.day, 7, 19) : t < .7 ? f(p.twilight, 19, 21) : f(p.night, 21, 29)) % 24, m = Math.floor(h * 6) * 10 % 60; return ((Math.floor(h) + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); }
  get wetName() { return (this.season === 3 || this.flurry) && (this.weather === 'Rain' || this.weather === 'Storm') ? 'Snow' : this.weather; }
  get label() { return SEASONS[this.season] + (this.hold.season === null ? ', day ' + (this.dayN % CLOCK.daysPerSeason + 1) : '') + ' · ' + this.clock + ' · ' + this.wetName; }
  get dark() { return this.lit < .3; }
  get raining() { return this.now.wet > .25 && this.cold < .5 && this.chill < .5; }
  // ----- choosing -----
  setSeason(i) { const was = this.season; if (i !== null && i !== undefined) { this.hold.season = i; this.dayN = i * CLOCK.daysPerSeason + 1; } else this.hold.season = null; this.quick = 4; if (this.season !== was) { this.seasonNow = this.season; this.on.season?.(this.season, true); } }
  setTime(t) { this.hold.time = t; this.goal = t; }
  setWeather(k) { this.hold.weather = k; this.flurry = false; if (k) this.weather = k; else this.left = rnd(50, 110); this.quick = 4; }
  // a short snowfall in autumn: it whitens the open meadow in patches, somewhere else each time, and is soon gone
  snowfall() { this.flurry = true; this.weather = 'Rain'; this.left = rnd(50, 80); this.W.snowPatches(); }
  weights() { const w = [0, 0, 0, 0], s = this.season; if (this.hold.season !== null) { w[s] = 1; return w; } const k = smooth(.84, 1, this.through); w[s] = 1 - k; w[(s + 1) % 4] = k; return w; }

  update(dt, cam, first = false) {
    this.frame++; this.quick = Math.max(0, (this.quick || 0) - dt);
    // time
    if (this.goal !== null) { let d = this.goal - this.t; if (d < 0) d += 1; const s = Math.max(.12, d * 1.6) * dt; if (d <= s || d > .9995) { this.t = this.goal; this.goal = null; } else this.t = (this.t + s) % 1; }
    else if (this.hold.time === null) { this.t += dt / CLOCK.day; if (this.t >= 1) { this.t -= 1; if (this.hold.season === null) this.dayN = (this.dayN + 1) % (CLOCK.daysPerSeason * 4); this.on.day?.(); } }
    if (this.season !== this.seasonNow) { this.seasonNow = this.season; this.on.season?.(this.season, false); }
    // weather
    if (this.hold.weather === null && (this.left -= dt) < 0) { let r = Math.random(); const o = ODDS[this.season], n = Object.keys(WEATHER); let i = 0; while (i < 4 && (r -= o[i]) > 0) i++; this.weather = n[i]; this.left = rnd(80, 200); if (this.flurry) { this.flurry = false; if (this.weather === 'Rain' || this.weather === 'Storm') this.weather = 'Cloudy'; } else if (this.season === 2 && (this.hold.season === 2 || this.through > .35) && Math.random() < .17) this.snowfall(); }
    const tg = WEATHER[this.weather], k = first ? 1e9 : this.quick > 0 ? 1.4 : .12, now = this.now; for (const p of ['cloud', 'grey', 'fog', 'wet', 'wind']) now[p] = ease(now[p], tg[p], k, dt || 1); for (const p of ['storm', 'mist']) now[p] = ease(now[p], tg[p] || 0, k, dt || 1);
    if (this.flurry && this.season !== 2) this.flurry = false; this.chill = ease(this.chill, this.flurry ? 1 : now.wet < .08 || this.weather === 'Rain' || this.weather === 'Storm' ? 0 : this.chill, .5, dt); const down = this.chill > .5 && now.wet > .25; this.dusted = clamp(this.dusted + dt * (down ? 1 / 45 : this.cold > .5 ? 0 : -1 / 70), 0, 1);
    const w2 = this.weights(); for (let i = 0; i < 4; i++) this.w[i] = first ? w2[i] : this.quick > 0 ? ease(this.w[i], w2[i], 1.5, dt) : ease(this.w[i], w2[i], .5, dt);
    const mix = key => LOOK.reduce((s, l, i) => s + l[key] * this.w[i], 0), mix3 = (key, o) => o.set(...[0, 1, 2].map(j => LOOK.reduce((s, l, i) => s + l[key][j] * this.w[i], 0)));
    // sun and moon
    const P = CLOCK.parts, t = this.t, seg = (a, x, y) => x + (t - a[0]) / (a[1] - a[0]) * (y - x), a = (t < .1 ? seg(P.dawn, -12, 12) : t < .6 ? seg(P.day, 12, 168) : t < .7 ? seg(P.twilight, 168, 192) : seg(P.night, 192, 348)) * Math.PI / 180, tilt = mix('tilt') * Math.PI / 180;
    const path = (ang, tl, out) => { const c = Math.cos(ang), s = Math.sin(ang), n = s * Math.sin(tl); return out.set(.965 * c - .264 * n, s * Math.cos(tl), -.264 * c - .965 * n).normalize(); };
    path(a, tilt, U.uSunD.value); path(a + Math.PI, .6, U.uMoonD.value); const e = Math.asin(U.uSunD.value.y) * 57.3, em = Math.asin(U.uMoonD.value.y) * 57.3;
    let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++; const f = clamp((e - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), A = K[i], B = K[i + 1];
    this.zen.copy(A[1]).lerp(B[1], f); this.hor.copy(A[2]).lerp(B[2], f); this.air.copy(A[3]).lerp(B[3], f); this.sunC.copy(A[4]).lerp(B[4], f); let lit = lerp(A[5], B[5], f);
    const g = now.grey, st = now.storm, cold = this.cold = mix('cold'), L = lum(this.hor) * (.68 - .42 * st), tmp = this.tmp;
    this.zen.lerp(tmp.setRGB(L * .8, L * .86, L * .95), g * .95); this.hor.lerp(tmp.setRGB(L * .97, L, L * 1.03), g * .9); const al = lum(this.air) * (.84 - .5 * st); this.air.lerp(tmp.setRGB(al * .97, al, al * 1.02), g * .7);
    const open = 1 - .97 * smooth(.3, .92, g), sunK = smooth(-1.5, 14, e) * open, moonK = smooth(2, 14, em) * smooth(-2, -5, e) * lerp(1, .25, g); lit *= 1 - .32 * g - .3 * st; this.lit = lit; this.sunK = sunK; this.night = 1 - smooth(-8, 0, e);
    // the one light that casts shadows is the sun by day and the moon by night
    const day = e > -2, d = this.dir.copy(day ? U.uSunD.value : U.uMoonD.value); d.y = Math.max(d.y, .075); d.normalize(); U.uSun.value.copy(d); U.uShX.value.set(d.z, 0, -d.x).normalize(); U.uShY.value.crossVectors(d, U.uShX.value);
    const { sun, sunB, far, hemi } = this.W.L, power = day ? 3.6 * sunK : .95 * moonK; this.W.sunP = far.intensity = power; for (const l of [sun, sunB, far]) { day ? l.color.copy(this.sunC) : l.color.setRGB(.5, .66, 1); }
    this.farAge += dt; const moved = this.farDir.angleTo(d) > .0055, leafy = Math.abs((this.leafShown ?? -1) - mix('leaf')) > .04; if (first || ((moved || leafy) && this.frame % 4 === 0 && (power > .02 || leafy))) { this.farDir.copy(d); this.leafShown = mix('leaf'); far.position.copy(d).multiplyScalar(130); far.shadow.needsUpdate = true; this.farAge = 0; }
    // lightning: one soft flash at a time, never a strobe
    this.flash *= Math.exp(-dt * 5); if (st > .6 && cold < .5 && (this.bolt -= dt) < 0) { this.bolt = rnd(7, 17); this.flash = 1; this.strike(cam); this.thunder.push(rnd(.5, 2.6)); } this.boltMesh.visible = this.flash > .35; this.thunder = this.thunder.filter(x => { if (x - dt <= 0) { this.on.thunder?.(); return false; } return true; }).map(x => x - dt);
    const fl = this.flash * .9; hemi.intensity = lerp(.34, .55, smooth(0, .6, lit)) * (1 + .7 * g * smooth(.1, .6, lit)) + fl * 1.6 + cold * .25 * lit; hemi.color.setRGB(lerp(.3, .5, lit), lerp(.42, .67, lit), lerp(.75, .87, lit)); hemi.groundColor.setRGB(lerp(.05, .105, lit) + cold * .3 * lit, lerp(.06, .102, lit) + cold * .34 * lit, lerp(.08, .03, lit) + cold * .4 * lit);
    this.renderer.toneMappingExposure = lerp(1.95, 1.2, smooth(.05, .55, lit)) * (1 - .12 * st * smooth(.1, .4, lit));
    // shader values
    const S = (k, v) => { U[k].value = v; }; U.uZen.value.copy(this.zen); U.uHor.value.copy(this.hor); U.uSunCol.value.copy(this.sunC).multiplyScalar(smooth(-3, 1, e) * open); S('uMoonK', smooth(-3, 4, em) * smooth(0, -5, e)); S('uStar', this.night * (1 - smooth(.3, .9, g))); S('uCloud', now.cloud); S('uFlash', fl);
    const cl = lum(this.hor); U.uClLit.value.copy(this.hor).lerp(tmp.setRGB(1.12, 1.07, 1), lit * (1 - g)).multiplyScalar(lerp(.85, 1.02, lit) * (1 - .25 * st)); U.uClDark.value.setRGB(cl * .8, cl * .84, cl * .92).multiplyScalar(lerp(1, .62, g * lit) * (1 - .35 * st));
    const haze = clamp((now.fog - .006) * 17, .08, 1); S('uHaze', haze); this.W.fogAir.copy(this.air); if (fl > .01) this.W.fogAir.lerp(tmp.setRGB(.6, .65, .75), fl * .45); this.W.mistK = now.mist || 0; this.W.airD = now.fog + .004 * (this.part === 'dawn' ? 1 : 0); U.uAirC.value.copy(this.W.fogAir);
    S('uLit', Math.max(.035, lit) + fl * .4); S('uSunK', sunK); U.uSunC.value.copy(day ? this.sunC : tmp.setRGB(.5, .66, 1)).multiplyScalar(day ? sunK : moonK * .28); U.uAmb.value.copy(this.zen).lerp(this.hor, .6).multiplyScalar(1.05).addScalar(fl * .5);
    S('uWind', now.wind); U.uWindT.value += dt * (.75 + .65 * now.wind); S('uRain', this.cold < .5 ? now.wet * (1 - this.chill) : 0); S('uDust', smooth(0, 1, this.dusted)); S('uWet', ease(U.uWet.value, this.raining ? 1 : 0, this.raining ? .12 : .03, dt));
    const snowing = cold > .5 && now.wet > .25; S('uSnow', cold * (snowing ? 1 : .86)); S('uIce', smooth(.35, 1, cold)); S('uLeaf', mix('leaf')); S('uFall', clamp(mix('fall'), 0, 1)); mix3('leafT', U.uLeafT.value); mix3('grass', U.uGrassT.value); S('uGrassH', mix('h')); mix3('ground', U.uGroundT.value); S('uLily', mix('lily')); mix3('reed', U.uReedT.value);
    const tr = this.W.treeline.material.color, v3 = mix3('trees', this.v3 ||= new THREE.Vector3()), tl2 = lerp(.07, 1, lit) * (1 - .15 * g); tr.setRGB(v3.x * tl2, v3.y * tl2, v3.z * tl2); this.W.wetDim = lerp(.13, 1, smooth(0, .9, lit)); this.W.shaftK = sunK * (1 - U.uIce.value); for (const m of this.W.lilyMeshes) m.visible = U.uLily.value > .04;
    // soft light from the sky is redrawn only when it has really changed
    this.envAge += dt; const key = lum(this.zen) + lum(this.hor) * 2 + cold + now.cloud * .3; if (first || (this.envAge > (this.quick > 0 || this.goal !== null ? .35 : 2) && Math.abs(key - this.envKey) > .012 * (key + .05))) { this.envAge = 0; this.envKey = key; this.W.envGround.color.setRGB(lerp(.041, .5, cold) * lit, lerp(.054, .54, cold) * lit, lerp(.014, .6, cold) * lit); const old = this.env; this.env = this.pm.fromScene(this.W.envScene, 0, 1, 1000); this.scene.environment = this.env.texture; old?.dispose(); } this.scene.environmentIntensity = lerp(.9, .55, lit);
    if (cam) this.fallParticles(dt, cam, snowing, lit, mix('drop'));
  }

  // ----- falling things -----
  particles() {
    const mk = (n, box, geoLines, vert, frag) => { const p = new Float32Array(n * 3), e = new Float32Array(n); for (let i = 0; i < n; i++) { if (geoLines && i % 2) { p.copyWithin(i * 3, i * 3 - 3, i * 3); e[i] = 1; } else for (let j = 0; j < 3; j++) p[i * 3 + j] = Math.random(); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('aE', new THREE.BufferAttribute(e, 1)), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uLit: U.uLit, uWind: U.uWind, uPx: { value: innerHeight }, uBox: { value: new THREE.Vector3(...box) } }, vertexShader: `attribute float aE; uniform float uT,uAmt,uWind,uPx; uniform vec3 uBox; varying float vA,vY,vR; ${vert}`, fragmentShader: `uniform float uLit; varying float vA,vY,vR; void main(){ if(vY<0.||vA<.003) discard; ${frag}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), o = geoLines ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; o.layers.set(1); this.scene.add(o); return o; };
    const wrap = `vec3 wr(vec3 p){ return mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition; }`;
    this.rain = mk(9000, [11, 8, 11], true, `${wrap} void main(){ vec3 vel=vec3(-1.1*uWind,-8.5,.5*uWind); vR=fract(position.x*91.7+position.z*37.); vec3 p=wr(position*uBox+vel*uT*(.85+.3*vR)); float l=length(p-cameraPosition); p+=aE*vel*.024; vY=p.y; vA=step(vR,uAmt)*smoothstep(6.,2.,l)*smoothstep(.15,.6,l)*.4; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `gl_FragColor=vec4(vec3(.72,.8,.88)*(.12+.88*uLit),vA);`);
    this.snow = mk(7000, [10, 7, 10], false, `${wrap} void main(){ vR=fract(position.x*91.7+position.z*37.); vec3 p=wr(position*uBox+vec3(-.5*uWind*uT+sin(uT*.9+vR*40.)*.16,-(.75+.4*vR)*uT,sin(uT*.7+vR*70.)*.16)); float l=length(p-cameraPosition); vY=p.y; vA=step(vR,uAmt)*smoothstep(5.,2.5,l)*smoothstep(.1,.5,l); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uPx*(.006+.006*vR)/-m.z,1.5,12.); }`, `float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.93,.96,1.)*(.12+.88*uLit),vA*smoothstep(.5,.2,d)*.95);`);
    this.leaf = mk(170, [18, 9, 18], false, `${wrap} void main(){ vR=fract(position.x*91.7+position.z*37.); vec3 p=wr(position*uBox+vec3(-.7*uWind*uT+sin(uT*1.3+vR*40.)*.5,-(.5+.35*vR)*uT,cos(uT*1.1+vR*70.)*.5)); float l=length(p-cameraPosition); vY=p.y; vA=step(vR,uAmt)*smoothstep(9.,6.,l)*smoothstep(.3,.9,l); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uPx*.075/-m.z,2.,60.); vR+=floor(uT*0.); }`, `vec2 q=gl_PointCoord-.5; float a=vR*40.+vA*0.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; if(abs(q.y)>.2*(1.-4.*q.x*q.x)) discard; vec3 c=mix(vec3(.62,.2,.03),vec3(.78,.5,.06),fract(vR*7.3)); gl_FragColor=vec4(c*(.1+.9*uLit),min(1.,vA*1.4));`);
    // droplets bouncing where rain lands
    this.hit = { n: 130, p: new Float32Array(130 * 3).fill(-999), life: new Float32Array(130) }; this.hits = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.hit.p, 3)), new THREE.PointsMaterial({ color: 0xcfdde6, size: .012, transparent: true, opacity: .6, depthWrite: false })); this.hits.frustumCulled = false; this.hits.visible = false; this.hits.layers.set(1); this.scene.add(this.hits);
    this.boltMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 6.5), side: THREE.DoubleSide, fog: false })); this.boltMesh.frustumCulled = false; this.boltMesh.visible = false; this.scene.add(this.boltMesh);
  }
  strike(cam) { // a jagged branching ribbon far beyond the trees
    const a = cam ? Math.atan2(-cam.matrixWorld.elements[10], -cam.matrixWorld.elements[8]) + rnd(-.7, .7) : 0, R = 150, x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, tx = -Math.sin(a), tz = Math.cos(a), v = [], rib = (u, y, u1, y1, w, n) => { for (let i = 0; i < n; i++) { const k = (i + 1) / n, nu = lerp(u, u1, 1 / (n - i)) + rnd(-3, 3) * (i < n - 1), ny = lerp(y, y1, 1 / (n - i)), q = (U2, Y, s) => [x0 + tx * (U2 + s * w), Y, z0 + tz * (U2 + s * w)]; v.push(...q(u, y, -1), ...q(u, y, 1), ...q(nu, ny, 1), ...q(u, y, -1), ...q(nu, ny, 1), ...q(nu, ny, -1)); if (w > .2 && i > 2 && Math.random() < .28) rib(nu, ny, nu + rnd(-16, 16), ny - rnd(10, 24), w * .4, 5); u = nu; y = ny; } };
    rib(0, 95, rnd(-14, 14), 2, .34, 16); this.boltMesh.geometry.dispose(); this.boltMesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  }
  fallParticles(dt, cam, snowing, lit, drop) {
    const dry = cam.position.y > 0, set = (o, a) => { o.material.uniforms.uT.value += dt; o.material.uniforms.uAmt.value = a; o.visible = dry && a > .01; }; const wet = this.now.wet;
    set(this.rain, this.cold < .5 ? wet * (1 - this.chill) : 0); set(this.snow, Math.min(1, wet * 1.3) * (this.cold >= .5 ? 1 : this.chill)); set(this.leaf, drop * (.25 + .3 * this.now.wind));
    const h = this.hit, on = dry && this.raining; this.hits.visible = on; if (!on) return; for (let i = 0; i < h.n; i++) if ((h.life[i] -= dt) < 0) { h.life[i] = rnd(.05, .16); const r = .3 + Math.pow(Math.random(), .7) * 4, a = Math.random() * 6.283, x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r, y = this.W.ground(x, z, 0); h.p[i * 3] = x; h.p[i * 3 + 1] = (shoreDist(x, z) < 0 && y < 0 ? 0 : y) + rnd(.003, .02); h.p[i * 3 + 2] = z; } this.hits.geometry.attributes.position.needsUpdate = true; this.hits.material.color.setRGB(.6, .7, .78).multiplyScalar(.15 + .85 * lit);
  }
}
