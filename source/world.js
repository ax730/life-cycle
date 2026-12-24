import * as THREE from 'three';
import { makeSolids } from './solid.js';
import { LOD, smoother, patches } from './lod.js';
import { PERCHES } from './perches.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- helpers ----------
export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const R = rng(4211);
export const rr = (a, b) => a + R() * (b - a);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const C = h => new THREE.Color(h);

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function vnoise(x, y, wrap = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = n => wrap ? ((n % wrap) + wrap) % wrap : n;
  return lerp(lerp(hash(w(xi), w(yi)), hash(w(xi + 1), w(yi)), u), lerp(hash(w(xi), w(yi + 1)), hash(w(xi + 1), w(yi + 1)), u), v);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s / n; };

// ---------- land shape ----------
// Everything is in metres. Pond about 22 m across and 2.3 m deep; meadow 120 m across.
export const EDGE = 60;
export const COVES = [1.86, 1.95, 2.05, 2.14]; // one sunny corner where most pond life gathers
export const shoreR = a => 11 + 1.45 * Math.sin(2 * a + 1) + .95 * Math.sin(3 * a + 2.2) + .45 * Math.sin(5 * a) + .12 * Math.sin(13 * a + 1);
export const shoreDist = (x, z) => Math.hypot(x, z) - shoreR(Math.atan2(z, x)); // negative = in pond
function landRaw(x, z) {
  const d = shoreDist(x, z), r = Math.hypot(x, z);
  if (d < 0) { const t = clamp(-d / 7.5, 0, 1); return -2.15 * Math.pow(t, 1.25) - fbm(x * .5, z * .5, 3) * .2 * Math.min(1, -d / 2); }
  return .5 * (1 - Math.exp(-d / 3)) + fbm(x * .07, z * .07, 3) * 1.5 * Math.min(1, d / 8) + fbm(x * 1.1, z * 1.1, 2) * .08 * Math.min(1, d) + fbm(x * .022 + 5, z * .022, 2) * 4 * smooth(6, 45, d) + Math.pow(clamp(r - 64, 0, 25) / 25, 2) * 4;
}
// Height grid: fine around the pond, coarser far away. Animals walk on exactly what is drawn.
const GN = 400, AX = new Float64Array(GN + 1), GH = new Float32Array((GN + 1) ** 2);
for (let i = 0; i <= GN; i++) { const t = i / GN * 2 - 1, a = Math.abs(t), s = Math.max(0, (a - .55) / .45); AX[i] = Math.sign(t) * (a < .55 ? a / .55 * 16 : 16 + 13.1 * s + 70.9 * s * s); }
for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) GH[j * (GN + 1) + i] = landRaw(AX[i], AX[j]);
const cellOf = v => { let a = 0, b = GN; while (b - a > 1) { const m = a + b >> 1; if (AX[m] <= v) a = m; else b = m; } return a; };
export function landH(x, z) {
  x = clamp(x, -99.9, 99.9); z = clamp(z, -99.9, 99.9); const i = cellOf(x), j = cellOf(z), fx = (x - AX[i]) / (AX[i + 1] - AX[i]), fz = (z - AX[j]) / (AX[j + 1] - AX[j]), k = j * (GN + 1) + i, a = GH[k], d = GH[k + 1], b = GH[k + GN + 1], c = GH[k + GN + 2];
  return fx + fz < 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
export const longGrass = (x, z) => smooth(.44, .58, fbm(x * .15 + 40, z * .15 + 7, 3));
export const bare = (x, z) => smooth(.56, .64, fbm(x * .19 + 90, z * .19 + 60, 3));

// ---------- shared shader state ----------
export const U = {
  uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uMine: { value: new THREE.Vector4() }, uShC: { value: new THREE.Vector3() }, uShS: { value: 5 }, uShX: { value: new THREE.Vector3() }, uShY: { value: new THREE.Vector3() }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 },
  uSun: { value: new THREE.Vector3(.55, .62, -.5).normalize() }, uNoise: { value: null }, uNorm: { value: null },
  // sky, weather and season, driven by sky.js
  uSunD: { value: new THREE.Vector3(0, 1, 0) }, uMoonD: { value: new THREE.Vector3(0, -1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uClLit: { value: new THREE.Color() }, uClDark: { value: new THREE.Color() }, uAirC: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
  uLeafT: { value: new THREE.Vector3(1, 1, 1) }, uGrassT: { value: new THREE.Vector3(1, 1, 1) }, uGroundT: { value: new THREE.Vector3(1, 1, 1) }, uReedT: { value: new THREE.Vector3(1, 1, 1) },
  uDust: { value: 0 }, uDustT: { value: null },
  uLogA: { value: new THREE.Vector4(999, 999, 1, 0) }, uLogB: { value: new THREE.Vector2(1, .5) }, uLogH: { value: 0 },
  ...Object.fromEntries(['uMoonK', 'uStar', 'uCloud', 'uFlash', 'uHaze', 'uLit', 'uSunK', 'uWind', 'uWindT', 'uRain', 'uWet', 'uSnow', 'uIce', 'uLeaf', 'uFall', 'uGrassH', 'uLily'].map(k => [k, { value: ['uLit', 'uSunK', 'uLeaf', 'uGrassH', 'uLily'].includes(k) ? 1 : 0 }])),
};
// FOG with banks and gaps. The same three layers of noise as the clouds, read at places in the world, so a bank stays where it is
// as you walk and only drifts with the wind. Thickest over the water and low ground, thin above the trees.
// It replaces three.js's own fog code, so everything that has fog gets it, animals too; uMist is 0 except on foggy days.
const MIST = { uMist: { value: 0 }, uMistN: U.uNoise, uMistT: U.uWindT };
const MISTFN = `uniform float uMist,uMistT; uniform sampler2D uMistN;
// at a place in the air: clear haze, and banks with a top of their own, ragged where the wind draws them out
float mistAt(vec3 q){ vec2 p=q.xz; float a=texture2D(uMistN,p*.0062+uMistT*vec2(.0030,.0011)).r, b=texture2D(uMistN,p*.0190-uMistT*vec2(.0022,-.0035)).r, c=texture2D(uMistN,vec2(p.x*.031+q.y*.05,p.y*.031+q.y*.21)+uMistT*vec2(.004,.002)).r;
 float n=a*.38+b*.38+c*.24, top=.8+7.5*smoothstep(.36,.68,a*.5+b*.3+c*.2); return .2+1.95*smoothstep(.42,.64,n)*(1.-smoothstep(0.,top,max(q.y,0.))); }
float mistFog(vec3 w,float dens){ vec3 r=w-cameraPosition; float L=max(length(r),.001), ya=max(cameraPosition.y,0.), k=(max(w.y,0.)-ya)*.12, e=exp(-ya*.12)*(abs(k)<.01?1.:(1.-exp(-k))/k); vec3 d=r*min(1.,38./L);
 float n=mistAt(cameraPosition+d*.12)*.2+mistAt(cameraPosition+d*.36)*.3+mistAt(cameraPosition+d*.66)*.28+mistAt(cameraPosition+d*.95)*.22, t=dens*1.45*L*e*n*mix(.72,1.,smoothstep(.4,3.,ya)); return 1.-exp(-t*t); }`;
{ const C3 = THREE.ShaderChunk;
  C3.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWP;\n#endif';
  C3.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vFogWP=cameraPosition+mvPosition.xyz*mat3(viewMatrix);\n#endif';
  C3.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWP; ' + MISTFN + '\n#ifdef FOG_EXP2\n uniform float fogDensity;\n#else\n uniform float fogNear; uniform float fogFar;\n#endif\n#endif';
  C3.fog_fragment = '#ifdef USE_FOG\n#ifdef FOG_EXP2\n float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); if(uMist>.004) fogFactor=mix(fogFactor,mistFog(vFogWP,fogDensity),uMist);\n#else\n float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);\n#endif\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);\n#endif';
  THREE.Material.prototype.onBeforeCompile = function (s) { if (!this.isShaderMaterial) Object.assign(s.uniforms, MIST); }; }
const SHARED = ['uEye', 'uMine', 'uShC', 'uShS', 'uShX', 'uShY', 'uLit', 'uSunK', 'uWind', 'uWindT', 'uWet', 'uSnow', 'uLeaf', 'uFall', 'uGrassH', 'uLily', 'uLeafT', 'uGrassT', 'uGroundT', 'uReedT', 'uLogA', 'uLogB', 'uLogH', 'uDust', 'uDustT'];
const DECL = 'uniform float uDust; uniform sampler2D uDustT; uniform float uLit,uSunK,uWind,uWindT,uWet,uSnow,uLeaf,uFall,uGrassH,uLily; uniform vec3 uLeafT,uGrassT,uGroundT,uReedT; uniform vec4 uLogA; uniform vec2 uLogB; uniform float uLogH; float dryAt(vec3 p){ vec2 d=p.xz-uLogA.xy; float t=dot(d,uLogA.zw), o=abs(dot(d,vec2(-uLogA.w,uLogA.z))); return (1.-smoothstep(uLogB.x-1.3,uLogB.x-.2,abs(t)))*(1.-smoothstep(uLogB.y-.12,uLogB.y+.12,o))*(1.-step(uLogB.y*2.6,p.y-uLogH)); }';
let SCENERY = false; // materials made while the land is being built can get wet and snowy; animals do not
const CAUSTIC = `
float caustic(vec2 p,float t){ p=mod(p*8.,6.28318)-250.; vec2 i=p; float c=1.;
 for(int n=0;n<4;n++){ float s=t*.6*(1.-(3.5/float(n+1))); i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x)); c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005))); }
 c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }`;

U.uShX.value.crossVectors(new THREE.Vector3(0, 1, 0), U.uSun.value).normalize(); U.uShY.value.crossVectors(U.uSun.value, U.uShX.value);
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= UNROLLED_LOOP_INDEX < 2 ? nearW : 1. - nearW;');
if (!LIGHTS.includes('nearW')) console.error('light split missing');
// Adds underwater light, plant sway and optional extras to a standard material.
export function patch(mat, o = {}) {
  const land = SCENERY, snowy = o.flat ? .42 : 1, big = q => o.open ? `tileB(${q})` : `texture2D(uNoise,${q}).r`, small = q => o.open ? `tileS(${q})` : `texture2D(uNoise,${q}).r`;
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, MIST);
    s.uniforms.uTime = U.uTime; s.uniforms.uNoise = U.uNoise; for (const k of SHARED) s.uniforms[k] = U[k];
    if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; uniform vec3 uEye; ${DECL} ${o.vertDecl || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.sway ? `{ float h=max(0.,position.y); vec2 ip=vec2(0.);
        #ifdef USE_INSTANCING
        ip=instanceMatrix[3].xz;
        #endif
        float g=${o.freq ? '1.' : '(.4+.6*uWind)'}*(sin(${o.freq ? 'uTime' : 'uWindT'}*${(o.freq || 1.5).toFixed(2)}+ip.x*.66+ip.y*.46)+.5*sin(${o.freq ? 'uTime' : 'uWindT'}*${((o.freq || 1.5) * 2.3).toFixed(2)}+ip.x*2.+position.x));
        vec2 sw=g*h*h*vec2(${o.sway.toFixed(4)},${(o.sway * .6).toFixed(4)}); transformed.xz+=sw; transformed.y-=dot(sw,sw)*.5/max(h,1e-4); }` : ''}
      ${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vWP=(modelMatrix*w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; uniform sampler2D uNoise; uniform float uShS; uniform vec3 uShC,uShX,uShY; ${DECL} ${o.fragDecl || ''} ${CAUSTIC}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=uLit;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${land && !o.dry ? `if(vWP.y>0.){ diffuseColor.rgb*=1.-${o.flat ? '.18' : '.4'}*uWet; roughnessFactor*=1.-.5*uWet;
        if(uSnow>.001){ float up=inverseTransformDirection(normal,viewMatrix).y, ns=${big('vWP.xz*.6')}*.6+${small('vWP.xz*4.1')}*.4; up-=dryAt(vWP)*2.; float sn=smoothstep(0.,.22,up*.9+ns*.5-1.25+uSnow*1.05)*${snowy.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.93),sn); roughnessFactor=mix(roughnessFactor,.8,sn); }
        if(uDust>.002){ float up=inverseTransformDirection(normal,viewMatrix).y, f=texture2D(uDustT,vWP.xz/112.+.5).r+(${big('vWP.xz*.55')}-.5)*.16+(${small('vWP.xz*3.7')}-.5)*.1-dryAt(vWP), th=mix(1.12,.5,uDust); float sn=smoothstep(th,th+.09,f)*smoothstep(${o.flat ? '-.2,.3' : '.45,.8'},up)*${o.flat ? '.6' : '.94'}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.93),sn); roughnessFactor=mix(roughnessFactor,.8,sn); } }` : ''}`)
      .replace('#include <lights_fragment_begin>', `vec3 shO=vWP-uShC; float nearW=1.-smoothstep(.8,.96,max(abs(dot(shO,uShX)),abs(dot(shO,uShY)))/uShS);
` + LIGHTS)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${o.frag || ''}`)
      .replace('#include <opaque_fragment>', `
      if(vWP.y<0.){ float d=-vWP.y; outgoingLight*=1.15+2.2*uSunK*caustic(vWP.xz,uTime)*exp(-d*.5)*smoothstep(0.,.05,d); outgoingLight+=diffuseColor.rgb*vec3(.34,.42,.28)*exp(-d*.3)*uLit; outgoingLight*=exp(-d*vec3(.5,.19,.36)); }
      #include <opaque_fragment>`);
    if (o.open) s.fragmentShader = s.fragmentShader.replace('#include <bumpmap_pars_fragment>', BUMPS);
    if (o.flat) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const key = JSON.stringify({ ...o, uniforms: 0, land });
  mat.customProgramCacheKey = () => key;
  return mat;
}

// The noise picture is small and lies side by side, so on open ground you would see it repeat. Here each patch of ground takes its own piece of it, turned its own way, and the patches melt
// into each other: tileS for fine grain, tileB for broad spots. gBig is the broad noise itself. The three grids are turned, so they never line up.
const UNTILE = `struct Piece{ vec4 o; mat2 a,b; float f; }; Piece gS,gB; float gBig;
  mat2 turn(float i){ float t=i*2.4, c=cos(t), s=sin(t); return mat2(c,s,-s,c); }
  Piece piece(float k,float e){ float i=floor(k); return Piece(fract(sin(vec4(i,i,i+1.,i+1.)*vec4(12.99,78.23,12.99,78.23)+.7)*437.58),turn(i),turn(i+1.),smoothstep(e,1.-e,k-i)); }
  void untile(vec2 w){ float k=texture2D(uNoise,mat2(.83,.56,-.56,.83)*w*.173).r*7.; gS=piece(k,.25); gBig=texture2D(uNoise,mat2(.42,-.91,.91,.42)*w*.031+.37).r; gB=piece(gBig*9.+20.,.15); }
  float pick(vec2 p,vec2 dx,vec2 dy,Piece q){ return mix(textureGrad(uNoise,q.a*p+q.o.xy,q.a*dx,q.a*dy).r,textureGrad(uNoise,q.b*p+q.o.zw,q.b*dx,q.b*dy).r,q.f); }
  float tileS(vec2 p){ return pick(p,dFdx(p),dFdy(p),gS); }
  float tileB(vec2 p){ return pick(p,dFdx(p),dFdy(p),gB); }`;
const BUMPS = `uniform sampler2D bumpMap; uniform float bumpScale;
  // snow covers the small bumps of the soil: without this, low sun turns them into ripples like water
  float underSnow(){ if(vWP.y<=0.) return 0.; float c=smoothstep(.3,.9,uSnow); if(uDust>.002){ float th=mix(1.12,.5,uDust); c=max(c,smoothstep(th-.04,th+.09,texture2D(uDustT,vWP.xz/112.+.5).r)); } return c; }
  vec2 dHdxy_fwd(){ vec2 p=mat2(.94,-.34,.34,.94)*vBumpMapUv, dx=dFdx(p), dy=dFdy(p); float h=pick(p,dx,dy,gS); return vec2(pick(p+dx,dx,dy,gS)-h,pick(p+dy,dx,dy,gS)-h)*bumpScale*(1.-.88*underSnow()); }
  vec3 perturbNormalArb` + THREE.ShaderChunk.bumpmap_pars_fragment.split('vec3 perturbNormalArb')[1].replace(/#endif\s*$/, '');

// ---------- textures ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export { canvas };
function noiseTextures() {
  const n = 256, H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, a = .5; for (let o = 0; o < 5; o++) { const f = 8 << o; s += a * vnoise(x / n * f, y / n * f, f); a *= .55; } H[y * n + x] = s / 1.07; }
  const a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, h = H[i], dx = H[y * n + (x + 1) % n] - h, dy = H[((y + 1) % n) * n + x] - h;
    a.set([h * 255, h * 255, h * 255, 255], i * 4);
    const v = new THREE.Vector3(-dx * 7, -dy * 7, 1).normalize(); b.set([(v.x * .5 + .5) * 255, (v.y * .5 + .5) * 255, (v.z * .5 + .5) * 255, 255], i * 4);
  }
  const mk = d => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  U.uNoise.value = mk(a); U.uNorm.value = mk(b);
}

export function paint(geo, fn) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i), i); c.set([col.r, col.g, col.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

// Things scattered over the whole place are stored square by square, so that only the squares in view are drawn.
const spread = [], FR = new THREE.Frustum(), FM = new THREE.Matrix4(), BALL = new THREE.Sphere();
export function cullSpread(cam, k, full) {
  FR.setFromProjectionMatrix(FM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = cam.position, C0 = U.uShC.value, SX = U.uShX.value, SY = U.uShY.value, half = U.uShS.value;
  const fill = (s, m, see, sum) => { if (sum === m.sum) return; m.sum = sum; let n = 0; const M = m.instanceMatrix, C = m.instanceColor; m.shade = 0; for (const c of see) { M.array.set(s.m.subarray(c.a * 16, c.b * 16), n * 16); if (C) C.array.set(s.c.subarray(c.a * 3, c.b * 3), n * 3); n += c.b - c.a; if (c.near) m.shade = n; } m.count = n; for (const [q, w] of [[M, 16], [C, 3]]) if (q && n) { q.clearUpdateRanges(); q.addUpdateRange(0, n * w); q.needsUpdate = true; } };
  for (const s of spread) {
    const m = s.mesh; if (s.low) s.low.visible = m.visible; if (!m.visible) continue; const A = s.see, B = s.see2, A2 = s.rest, B2 = s.rest2; A.length = B.length = A2.length = B2.length = 0; let a = 7, b = 7;
    for (let i = 0; i < s.cells.length; i++) { const c = s.cells[i], d = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); let seen = !(s.small && d - 3 > c.size * k * 1.4 / LOD.k) && !(s.max && d - c.r > s.max); if (seen) { BALL.center.set(c.x, c.y, c.z); BALL.radius = c.r; seen = FR.intersectsSphere(BALL); } if (!seen && !(full && !s.small)) continue;
      const dx = c.x - C0.x, dy = c.y - C0.y, dz = c.z - C0.z; c.near = Math.abs(dx * SX.x + dy * SX.y + dz * SX.z) < half + c.r && Math.abs(dx * SY.x + dy * SY.y + dz * SY.z) < half + c.r; const lo = s.low && (!seen || d - c.r * .5 > c.size * k * 3 / s.px * (1 / LOD.k)); if (lo) { (c.near ? B : B2).push(c); b = (b * 31 + i * 2 + 1 + c.near) % 2147483647; } else { (c.near ? A : A2).push(c); a = (a * 31 + i * 2 + 1 + c.near) % 2147483647; } }
    for (const c of A2) A.push(c); fill(s, m, A, a); if (s.low) { for (const c of B2) B.push(c); fill(s, s.low, B, b); }
  }
}
// The near shadow map only needs what stands close by; the wide one (124 metres) needs everything.
const shadeNear = m => { let n = 0; m.onBeforeShadow = (r, o, c, sc) => { n = m.count; if (sc.right - sc.left < 100) m.count = m.shade ?? n; }; m.onAfterShadow = () => { m.count = n; }; };
function instanced(geo, mat, items, scene, opt = {}) {
  let cells = null; { let a = 1e9, b = -1e9; for (const it of items) { const x = it.m.elements[12]; a = Math.min(a, x); b = Math.max(b, x); } if (!opt.whole && (b - a > 16 || opt.cut) && items.length > 12) { geo.computeBoundingSphere(); const R = geo.boundingSphere.radius + geo.boundingSphere.center.length(), map = new Map();
    for (const it of items) { const e = it.m.elements, sz = R * it.m.getMaxScaleOnAxis(), k = Math.floor(e[12] / 4) + '_' + Math.floor(e[14] / 4) + (opt.small ? '_' + Math.round(Math.log2(sz) * 1.5) : ''); (map.get(k) || map.set(k, []).get(k)).push([it, sz]); }
    items = []; cells = []; for (const l of map.values()) { const c = { a: items.length, x: 0, y: 0, z: 0, r: 0, size: 0 }; for (const [it, sz] of l) { const e = it.m.elements; c.x += e[12] / l.length; c.y += e[13] / l.length; c.z += e[14] / l.length; c.size = Math.max(c.size, sz * 2); items.push(it); } for (const [it, sz] of l) { const e = it.m.elements; c.r = Math.max(c.r, Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z) + sz); } c.r += opt.small ? .3 : 4; c.b = items.length; cells.push(c); } } }
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => { m.setMatrixAt(i, it.m); if (it.c) m.setColorAt(i, it.c); });
  m.castShadow = !!opt.cast; m.receiveShadow = opt.receive !== false; if (opt.layer) m.layers.set(opt.layer);
  m.computeBoundingSphere(); scene.add(m); if (cells) { const s = { mesh: m, cells, small: !!opt.small, max: opt.max || 0, px: opt.px || 0, see: [], see2: [], rest: [], rest2: [], m: m.instanceMatrix.array.slice(), c: m.instanceColor?.array.slice() }; if (opt.cast) shadeNear(m);
    if (opt.low) { const l = s.low = new THREE.InstancedMesh(opt.low, mat, items.length); if (m.instanceColor) l.setColorAt(0, items[0].c); l.castShadow = m.castShadow; l.receiveShadow = m.receiveShadow; l.layers.mask = m.layers.mask; l.count = 0; l.boundingSphere = m.boundingSphere; if (opt.cast) shadeNear(l); scene.add(l); } spread.push(s); } return m;
}

// ---------- the world ----------
// the covered den in the boulder pile: where it is, and the boulders over it (see THE COVERED DEN)
const DEN = [-34.546, -22.006], denFloor = (x, z) => 1 - smooth(.95, 1.5, Math.hypot(x - DEN[0] + .15, z - DEN[1] - .1)); // trodden bare
const ROOF = [[.45, .1, 1.62, 1.5, .8, 2.05, .02, .15, .27, 1], [-1.65, -.3, 1.15, .75, 1.1, .8, .1, 1, 0, 0], [-1.05, 1.15, 1.28, .5, .42, .55, .2, 2, .2, 2]];
export function buildWorld(scene, renderer) {
  noiseTextures(); SCENERY = true;
  const W = { stumps: [], trees: [], lilies: [], reeds: [], weeds: [], solids: [], rocks: [], algae: [], perches: [], update: null };
  // The exact top surface of a stone, taken from the triangles you see, on a grid of about 4 cm. Animals stand on this.
  // the height of a shape right above one point (-99 when there is none)
  const topAt = (geo, m, x, z) => { const p = geo.attributes.position, ix = geo.index, N = ix ? ix.count : p.count, q = []; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m); q.push(V.x - x, V.y, V.z - z); } let top = -99; for (let i = 0; i < N; i += 3) { const [a, b, c] = [0, 1, 2].map(k => (ix ? ix.getX(i + k) : i + k) * 3), u = q[b] * q[c + 2] - q[b + 2] * q[c], v = q[c] * q[a + 2] - q[c + 2] * q[a], w = q[a] * q[b + 2] - q[a + 2] * q[b]; if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) { const D = u + v + w; if (Math.abs(D) > 1e-12) top = Math.max(top, (u * q[a + 1] + v * q[b + 1] + w * q[c + 1]) / D); } } return top; };
  const topOf = (geo, m, x, z, win) => {
    const p = geo.attributes.position, ix = geo.index, P = new Float32Array(p.count * 3); let ext = 0, top = -99; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m); P[i * 3] = V.x - x; P[i * 3 + 1] = V.y; P[i * 3 + 2] = V.z - z; ext = Math.max(ext, Math.abs(V.x - x), Math.abs(V.z - z)); top = Math.max(top, V.y); }
    if (win) ext = win; const n = clamp(Math.ceil(ext * 2 / .04) + 3, 12, 260), c = ext * 2 / (n - 3); ext += c; const h = new Float32Array(n * n).fill(-99), N = ix ? ix.count : p.count, at = i => (ix ? ix.getX(i) : i) * 3;
    for (let t = 0; t < N; t += 3) {
      const a = at(t), b = at(t + 1), d = at(t + 2), ax = (P[a] + ext) / c, az = (P[a + 2] + ext) / c, bx = (P[b] + ext) / c, bz = (P[b + 2] + ext) / c, dx = (P[d] + ext) / c, dz = (P[d + 2] + ext) / c, D = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz); if (Math.abs(D) < 1e-9) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(az, bz, dz))), je = Math.min(n - 1, Math.floor(Math.max(az, bz, dz))); j <= je; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, dx))), ie = Math.min(n - 1, Math.floor(Math.max(ax, bx, dx))); i <= ie; i++) { const u = ((bz - dz) * (i - dx) + (dx - bx) * (j - dz)) / D, v = ((dz - az) * (i - dx) + (ax - dx) * (j - dz)) / D; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const y = u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[d + 1]; if (y > h[j * n + i]) h[j * n + i] = y; }
    }
    return { n, ext, h, top };
  };
  W.climb = (x, z) => { let g = landH(x, z); for (const k of W.rocks) { const u = (x - k.x + k.ext) / (2 * k.ext) * (k.n - 1), v = (z - k.z + k.ext) / (2 * k.ext) * (k.n - 1); if (u < 0 || v < 0 || u >= k.n - 1 || v >= k.n - 1) continue; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let t = 0, w = 0; for (const [q, e] of [[j * k.n + i, (1 - a) * (1 - b)], [j * k.n + i + 1, a * (1 - b)], [(j + 1) * k.n + i, (1 - a) * b], [(j + 1) * k.n + i + 1, a * b]]) if (k.h[q] > -90) { t += k.h[q] * e; w += e; } if (w > .5) g = Math.max(g, t / w); } return g; };
  // how steep the surface is here, and which way is down
  W.slope = (x, z, d = .035) => { const a = (W.climb(x + d, z) - W.climb(x - d, z)) / (2 * d), b = (W.climb(x, z + d) - W.climb(x, z - d)) / (2 * d), s = Math.hypot(a, b); return { s, x: s ? -a / s : 0, z: s ? -b / s : 0 }; };
  const noise = U.uNoise.value;

  // sky
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, ...MIST },
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${MISTFN} uniform float uFogD; varying vec3 d; uniform float uTime,uMoonK,uStar,uCloud,uFlash,uHaze,uWindT; uniform vec3 uSunD,uMoonD,uZen,uHor,uSunCol,uClLit,uClDark,uAirC; uniform sampler2D uNoise;
    float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    void main(){ vec3 v=normalize(d); float h=max(v.y,0.); vec3 c=mix(uHor,uZen,pow(h,.5)); float s=max(dot(v,uSunD),0.), m=max(dot(v,uMoonD),0.);
      c+=uSunCol*(pow(s,6.)*.18+pow(s,60.)*.4);
      float k=0.,n=0.; if(v.y>.02){ vec2 p=v.xz/(v.y+.18)*.11; float w=uWindT*.0011; n=texture2D(uNoise,p+w).r*.6+texture2D(uNoise,p*2.7-w*1.4).r*.28+texture2D(uNoise,p*7.).r*.12; float lo=mix(.62,.2,uCloud); k=smoothstep(lo,lo+mix(.15,.2,uCloud),n)*smoothstep(.02,.25,v.y)*mix(.8,.97,uCloud); }
      if(uStar>.01){ vec3 q=v*230., id=floor(q); float r=h3(id); if(r>.982) c+=vec3(.8,.88,1.)*uStar*(1.-k)*smoothstep(.42,.05,length(fract(q)-.5))*(.35+2.2*fract(r*71.))*(.75+.25*sin(uTime*2.+r*900.))*smoothstep(0.,.25,v.y); }
      c+=vec3(.5,.62,.9)*uMoonK*(pow(m,24.)*.05+pow(m,400.)*.16)*(1.-k*.5); if(m>.9992){ vec3 mx=normalize(cross(uMoonD,vec3(0.,1.,0.))); vec2 q=vec2(dot(v,mx),dot(v,cross(mx,uMoonD)))*25.; float cr=texture2D(uNoise,q*.28+.3).r; c=mix(c,vec3(1.05,1.08,1.1)*(.55+.75*cr),uMoonK*smoothstep(.9992,.99935,m)*(1.-k*.85)); }
      c=mix(c,mix(uClDark,uClLit,smoothstep(.36,.7,n)),k); c+=uSunCol*smoothstep(.9994,.9998,s)*16.*(1.-k*.9); c+=vec3(.55,.6,.75)*uFlash*(.35+k);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(uAirC,1.)).rgb,uMist>.004?mix(clamp(uHaze*1.15*exp(-h*mix(9.,1.1,uHaze)),0.,1.),mistFog(cameraPosition+v*220.,uFogD),uMist):clamp(uHaze*1.15*exp(-h*mix(9.,1.1,uHaze)),0.,1.));
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
  { const s2 = W.envScene = new THREE.Scene(); s2.add(new THREE.Mesh(sky.geometry, skyMat)); W.envGround = new THREE.MeshBasicMaterial({ color: 0x39421f }); const g = new THREE.Mesh(new THREE.CircleGeometry(350, 24).rotateX(-Math.PI / 2), W.envGround); g.position.y = -12; s2.add(g); }

  const mkSun = () => { const l = new THREE.DirectionalLight(0xffe2b4, 3.6); l.castShadow = true; l.shadow.bias = -.0004; scene.add(l, l.target); return l; };
  // Close by, two copies of the sun take turns: one holds its shadows still while the sun moves on, then the other fades in a little further along.
  // A shadow redrawn at a new angle every frame makes thin stems and petals flicker.
  const sun = mkSun(), sunB = mkSun(), far = mkSun(), near2 = [sun, sunB].map(l => ({ l, d: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3() })); let turn = 0, fade = -1, frameNo = 0; W.sun = sun; for (const { l } of near2) { l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = 1; l.shadow.camera.far = 140; l.shadow.radius = 2.4; }
  far.shadow.mapSize.set(4096, 4096); far.shadow.normalBias = .05; Object.assign(far.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 }); far.position.copy(U.uSun.value).multiplyScalar(130);
  far.shadow.autoUpdate = false; far.shadow.needsUpdate = true; // redrawn only when the sun or moon has moved enough
  const hemi = new THREE.HemisphereLight(0xbcd6f0, 0x5b5a30, .55); scene.add(hemi); W.L = { sun, sunB, far, hemi }; W.lilyMeshes = []; W.fogAir = C('#c3cdc2'); W.airD = .0062; W.wetDim = 1; W.shaftK = 1;

  // ground
  {
    const g = new THREE.PlaneGeometry(1, 1, GN, GN), p = g.attributes.position;
    for (let j = 0, k = 0; j <= GN; j++) for (let i = 0; i <= GN; i++, k++) p.setXYZ(k, AX[i], GH[k], AX[j]);
    g.computeVertexNormals();
    const grass = C('#5d6b2a'), dry = C('#8a7f45'), dirt = C('#7a5c3c'), mud = C('#4a3a26'), silt = C('#6f6240'), moss = C('#4b5a28');
    paint(g, (c, x, y, z) => {
      const d = shoreDist(x, z), n = fbm(x * .38, z * .38, 3);
      if (d < 0) { c.copy(silt).lerp(moss, smooth(.45, .65, n)).lerp(mud, smooth(-1, 0, d) * .8); }
      else { c.copy(grass).lerp(dry, smooth(.4, .7, n) * .7).lerp(dirt, Math.max(bare(x, z), denFloor(x, z)) * smooth(54, 58, Math.max(Math.abs(x), Math.abs(z)))).lerp(mud, 1 - smooth(0, 1, d)); }
    });
    // where the soil is bare: a picture of how bare it is, and the shader draws the edge itself, frayed by the noise. The colours of the ground's own corners are too far apart for that: they gave square steps
    const BN = 360, bt = new Uint8Array(BN * BN); for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const x = (i + .5) / BN * 120 - 60, z = (j + .5) / BN * 120 - 60, k = lerp(.5, Math.max(fbm(x * .19 + 90, z * .19 + 60, 3), lerp(.5, .7, denFloor(x, z))), smooth(0, 1, shoreDist(x, z))); bt[j * BN + i] = clamp((k - .4) / .4, 0, 1) * 255; }
    const bareT = new THREE.DataTexture(bt, BN, BN, THREE.RedFormat); bareT.magFilter = bareT.minFilter = THREE.LinearFilter; bareT.unpackAlignment = 1; bareT.needsUpdate = true;
    const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, bumpMap: noise, bumpScale: 1.3 }), { open: true, uniforms: { uBareT: { value: bareT } }, fragDecl: 'uniform sampler2D uBareT; ' + UNTILE,
      frag: `{ float far=smoothstep(6.,40.,length(vViewPosition)); untile(vWP.xz); float a=tileS(vWP.xz*1.9), b=tileB(mat2(.77,.64,-.64,.77)*vWP.xz*.27), e=tileS(vWP.zx*9.);
        { float k=texture2D(uBareT,vWP.xz/120.+.5).r*.4+.4+(b-.5)*.13+(a-.5)*.13+(e-.5)*.07; vec2 w=abs(vWP.xz); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${[dirt.r, dirt.g, dirt.b].map(q => q.toFixed(4))}),smoothstep(.565,.635,k)*(1.-smoothstep(54.,58.,max(w.x,w.y)))); }
        a=mix(a,.5,far); e=mix(e,.5,far); diffuseColor.rgb*=(.35+.75*a+.35*b+.35*e)*(.8+.4*gBig); /* fine grain, only close to the eye */ float by=1.-smoothstep(.5,2.5,length(vViewPosition)); vec2 gp=vWP.xz*23., gx=dFdx(gp), gy=dFdy(gp); if(by>0.) diffuseColor.rgb*=1.+by*((pick(gp,gx,gy,gS)-.5)*.75+(pick(gp.yx*3.7,gx.yx*3.7,gy.yx*3.7,gS)-.5)*.45); if(vWP.y>0.) diffuseColor.rgb*=uGroundT; float wet=1.-smoothstep(.0,.06,vWP.y); diffuseColor.rgb*=1.-.35*wet*step(0.,vWP.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.075,.045)*(.35+.9*a+.5*b),dryAt(vWP)); }` });
    noise.repeat.set(1, 1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 2.3, p.getZ(i) * 2.3);
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh); W.ground0 = mesh; W.groundLod = patches(g, GN, AX);
  }

  // distant tree line
  {
    const t = canvas(2048, 256, (g, w, h) => { const r = rng(9); for (let l = 0; l < 3; l++) for (let i = 0; i < 130; i++) { const x = r() * w, s = 16 + r() * 22, y = h - (l === 0 ? 105 : l === 1 ? 70 : 36) - r() * 55, k = r() * 16; for (let j = 0; j < 46; j++) { const a = r() * 6.3, d = Math.sqrt(r()), q = 3 + r() * 6, hi = -Math.sin(a) * d * 14; g.fillStyle = `rgb(${[126, 96, 66][l] + k + hi},${[146, 118, 88][l] + k + hi},${[118, 84, 50][l] + k * .5 + hi})`; for (const o of [-w, 0, w]) { g.beginPath(); g.arc(x + o + Math.cos(a) * d * s, y + s * 1.3 + Math.sin(a) * d * s * 1.35, q, 0, 7); g.fill(); } } g.fillRect(x - s * .8, y + s * 2, s * 1.6, h); } });
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(88, 88, 22, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, alphaTest: .4 })); m.position.y = 14; scene.add(m); W.treeline = m;
    m.material.onBeforeCompile = q => { q.uniforms.uFall = U.uFall; q.uniforms.uSnow = U.uSnow; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFall,uSnow;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)), k=fract(sin(floor(vMapUv.x*90.)*12.9)*437.5); diffuseColor.rgb=mix(diffuseColor.rgb,l*mix(vec3(1.75,.85,.25),vec3(1.6,1.15,.35),k),uFall*(1.-min(1.,uSnow*1.2))*.7); diffuseColor.rgb=mix(diffuseColor.rgb,l*vec3(1.05,1.08,1.16),min(1.,uSnow*1.1)*.9); }'); };
  }

  // bark & leaf textures
  const barkT = canvas(256, 512, (g, w, h) => { g.fillStyle = '#6b5844'; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 90, k = r(); g.strokeStyle = k < .55 ? `rgba(35,26,18,${.25 + r() * .5})` : `rgba(160,140,112,${.1 + r() * .3})`; g.lineWidth = 1 + r() * 4; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r() * 10 - 5, y + l * .3, x + r() * 14 - 7, y + l * .6, x + r() * 8 - 4, y + l); g.stroke(); } });
  barkT.wrapS = barkT.wrapT = THREE.RepeatWrapping;
  const bark = patch(new THREE.MeshStandardMaterial({ map: barkT, bumpMap: barkT, bumpScale: 4, roughness: .95 }));
  const leafT = canvas(512, 512, (g) => { const r = rng(5); g.scale(2, 2); for (let i = 0; i < 190; i++) { const a = r() * 7, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, L = 5.5 + r() * 4, k = r(); g.save(); g.translate(x, y); g.rotate(a + r() * 2 - 1);
    g.fillStyle = `rgb(${70 + k * 60},${98 + k * 55},${32 + k * 18})`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * .75, L, 0); g.quadraticCurveTo(0, L * .75, -L, 0); g.fill(); g.strokeStyle = 'rgba(190,200,120,.45)'; g.lineWidth = .5; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore(); } });
  const HASH = 'float lr=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.99,78.23,37.7)))*43758.5);', LEAFV = HASH + ' float ls=smoothstep(lr*.9,lr*.9+.1,uLeaf);';
  // How much of a bush leaf is left: nothing right in front of the lens, or between your eyes and the animal you play (uMine: its place and its size)
  const GAP = 'uniform vec4 uMine; float bushGap(vec3 p){ vec3 d=uMine.xyz-uEye, e=p-uEye; float k=smoothstep(.28,.5,length(e)); if(uMine.w<=0.) return k; float l=max(length(d),.001), t=dot(e,d)/l, r=uMine.w*(.5+.5*clamp(t/l,0.,1.)); return k*max(smoothstep(r,r+.14,length(e-d/l*t)),smoothstep(l,l+.2,t)); }';
  const LEAF = { flat: true, vertDecl: 'varying float vR;', fragDecl: 'varying float vR;', vert: '{ ' + LEAFV + ' vR=lr; transformed*=ls*smoothstep(1.5,3.,distance(instanceMatrix[3].xyz,uEye)); /* leaves right in front of your eyes step aside */ transformed+=vec3(sin(uWindT*2.1+lr*40.),sin(uWindT*2.7+lr*90.)*.6,cos(uWindT*1.8+lr*60.))*.028*uWind; }', frag: '{ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); float q=fract(vR*13.); vec3 au=q<.4?vec3(5.4,1.55,.12):q<.72?vec3(4.8,2.6,.16):vec3(4.2,.62,.14); diffuseColor.rgb=mix(diffuseColor.rgb*uLeafT,au*l,uFall*(.72+.28*fract(vR*7.))); }' };
  const leafDepth = (map, alphaTest) => { const m = new THREE.MeshDepthMaterial({ map, alphaTest, side: THREE.DoubleSide }); m.onBeforeCompile = q => { q.uniforms.uLeaf = U.uLeaf; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ ' + LEAFV + ' transformed*=ls; }'); }; m.customProgramCacheKey = () => 'leafdepth'; return m; };
  const leafM = patch(new THREE.MeshStandardMaterial({ map: leafT, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .75, color: 0xc8d0b8, emissive: 0x2c3a0c, emissiveIntensity: .3 }), LEAF), leafD = leafDepth(leafT, .35);

  W.hard = makeSolids(); W.hops = []; // what the camera cannot enter, and small things a bird can hop onto
  // where autumn snow stays lying: a map of random patches, thin under the trees
  { const N = 176, d = new Uint8Array(N * N), tex = U.uDustT.value = new THREE.DataTexture(d, N, N, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
    W.snowPatches = () => { const ox = Math.random() * 90, oz = Math.random() * 90, v = new Float32Array(N * N), l = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + .5) / N - .5) * 112, z = ((j + .5) / N - .5) * 112; let k = fbm(x * .085 + ox, z * .085 + oz, 3); for (const t of W.trees) { const q = Math.hypot(t.x - x, t.z - z); if (q < 7) k -= .16 * (1 - q / 7); } v[j * N + i] = k; l.push(k); } l.sort((a, b) => a - b); const lo = l[0], md = l[Math.floor(l.length * .68)], hi = l[l.length - 1]; for (let i = 0; i < v.length; i++) d[i] = 255 * clamp(v[i] < md ? .5 * (v[i] - lo) / (md - lo) : .5 + .5 * (v[i] - md) / (hi - md), 0, 1); tex.needsUpdate = true; }; } // about a third of the meadow at most
  // trees
  // the oak: darker, deeply furrowed bark, lobed leaves that turn russet, and long level branches
  const barkO = (() => { const t = canvas(256, 512, (g, w, h) => { g.fillStyle = '#756a5b'; g.fillRect(0, 0, w, h); const r = rng(31), two = f => { for (const o of [0, -h]) { g.save(); g.translate(0, o); f(); g.restore(); } }; /* drawn twice, so top and bottom meet */ for (let i = 0; i < 300; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 90, q = 6 + r() * 8, k = r(); g.fillStyle = `rgba(${128 + k * 40},${116 + k * 36},${98 + k * 30},.5)`; two(() => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q, y + l * .3, x + q * .5, y + l); g.quadraticCurveTo(x - q, y + l * .6, x, y); g.fill(); }); } for (let i = 0; i < 620; i++) { const x = r() * w, y = r() * h, p = [0, 1, 2, 3].map(() => [r() * 12 - 6, 8 + r() * 16]); g.strokeStyle = `rgba(48,38,29,${.25 + r() * .45})`; g.lineWidth = 1 + r() * 3; two(() => { let a = x, b = y; g.beginPath(); g.moveTo(a, b); for (const [c, d] of p) g.lineTo(a += c, b += d); g.stroke(); }); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return patch(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 7, roughness: .97 })); })();
  const oakT = canvas(512, 512, g => { const r = rng(15); g.scale(2, 2); for (let i = 0; i < 105; i++) { const a = r() * 7, d = Math.sqrt(r()) * 106, L = 10 + r() * 6, k = r(); g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(a + r() * 2 - 1); g.fillStyle = `rgb(${72 + k * 56},${98 + k * 48},${26 + k * 16})`; g.beginPath(); g.moveTo(-L, 0); for (const s of [-1, 1]) { const w = [.16, .34, .2, .46, .26, .5, .28, .34]; const q = s < 0 ? w.map((v, j) => [j, v]) : w.map((v, j) => [j, v]).reverse(); for (const [j, v] of q) g.quadraticCurveTo(L * (-1 + (j + (s < 0 ? .15 : .85)) * .24), s * L * v * 1.15, L * (-1 + (j + .5) * .24), s * L * v); if (s < 0) g.quadraticCurveTo(L * 1.05, -L * .2, L, 0); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(196,200,128,.5)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-L * 1.25, 0); g.lineTo(L * .9, 0); g.stroke(); g.restore(); } });
  const leafO = patch(new THREE.MeshStandardMaterial({ map: oakT, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .7, color: 0xc6cdae, emissive: 0x34400c, emissiveIntensity: .34 }), { ...LEAF, frag: LEAF.frag.replace(/vec3 au=.*?;/, 'vec3 au=q<.45?vec3(3.5,1.45,.4):q<.75?vec3(4.3,2.1,.42):vec3(3.1,1.0,.3);') }), leafOD = leafDepth(oakT, .35);
  function tree(x, z, H, seed, oak) {
    const limbs = [], r = rng(seed), geos = [], thick = [], leaves = [], spots = [], up = new THREE.Vector3(0, 1, 0), base = landH(x, z) - .15;
    const grow = (p, dir, len, rad, depth, from) => {
      const N = depth ? 3 : 6, pts = [p.clone()], d = dir.clone();
      for (let i = 0; i < N; i++) { d.add(new THREE.Vector3(r() - .5, (r() - .3) * .5, r() - .5).multiplyScalar(oak ? (depth ? .5 : .15) : depth ? .35 : .12)).normalize(); pts.push(pts[i].clone().addScaledVector(d, len / N)); }
      const rs = depth === 0 ? 14 : Math.max(4, 9 - depth * 2), tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, 1, rs), pos = tube.attributes.position, uv = tube.attributes.uv, ctr = new THREE.Vector3(), curve = tube.parameters.path;
      for (let i = 0; i <= N * 2; i++) { const t = i / (N * 2); curve.getPointAt(t, ctr); const flare = depth ? 1 : 1 + 1.1 * Math.exp(-t * 14); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; V.fromBufferAttribute(pos, k).sub(ctr); const a = j / rs * 6.283, kn = depth ? 1 : 1 + .12 * Math.sin(a * 5 + seed) * flare; V.multiplyScalar(rad * lerp(1, .55, t) * flare * kn).add(ctr); pos.setXYZ(k, V.x, V.y, V.z); uv.setXY(k, j / rs * Math.max(1, Math.round(rad * 5)), t * len / 2.2); } }
      tube.computeVertexNormals(); geos.push(tube); { const knot = (c, q) => { const s = new THREE.SphereGeometry(q, 12, 8).translate(c.x, c.y, c.z), w = s.attributes.uv; for (let i = 0; i < w.count; i++) w.setXY(i, w.getX(i) * Math.max(1, Math.round(q * 5)), c.y / 2.2 + w.getY(i) * q); geos.push(s); }; if (depth === 0) knot(pts[N], rad * .56); else if (depth < 3) knot(p, rad * .99); } /* the wood is a hollow tube: a round knot closes the joints */ const me = { p: pos.array, N: N * 2, rs, len, rad, depth, kids: [], parent: from?.limb || null, at: from?.at ?? 0 }; limbs.push(me); if (me.parent) me.parent.kids.push(me); if (depth < 2) thick.push(tube); if (depth < 3) W.hard.add(tube, null, depth === 0, true);
      const end = pts[N]; if (depth === 1) { const k = [1, 2].find(n => Math.hypot(pts[n].x - x, pts[n].z - z) > H * .05 + .3); if (k) spots.push({ on: { L: me, t: k / N }, way: { trunk: from.trunk, R0: from.R0, t: from.t, branch: curve, R1: rad, u: k / N }, x: pts[k].x, y: pts[k].y + rad * (k === 1 ? .84 : .7) / Math.sqrt(Math.max(.3, 1 - Math.pow(pts[k + 1].clone().sub(pts[k - 1]).normalize().y, 2))), z: pts[k].z }); } /* bare wood near the trunk, where a hawk can sit */
      if (depth >= 2) for (let i = 0; i < (oak ? depth === 3 ? 30 : 18 : depth === 3 ? 22 : 9); i++) { const q = pts[1 + Math.floor(r() * N)].clone().add(new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(2.1)); leaves.push(q); }
      if (depth < 3) { const n = depth ? 3 : 7; for (let i = 0; i < n; i++) { const lead = oak && !depth && i === n - 1, a = i / n * 6.283 * (oak && !depth ? 2.35 : 1) + r() * (oak ? .5 : 1.2), T0 = lerp(oak ? .36 : .42, 1, i / (n - 1)), at = depth ? pts[N - (i % 2)] : curve.getPointAt(T0); const nd = d.clone().multiplyScalar(lead ? 2.4 : oak ? (depth ? .7 : .25) : depth ? .8 : .55).add(new THREE.Vector3(Math.cos(a), .1 + r() * .45, Math.sin(a)).multiplyScalar(.9)).normalize(); grow(at.clone ? at.clone() : at, nd, len * (oak ? (depth ? .6 : .64) : depth ? .68 : .48) * (.8 + r() * .4), rad * (depth ? .5 : .42), depth + 1, depth ? { limb: me, at: (N - (i % 2)) / N } : { limb: me, at: T0, trunk: curve, R0: rad, t: T0 }); } }
    };
    grow(new THREE.Vector3(x, base, z), up.clone(), H * (oak ? .47 : .62), H * (oak ? .04 : .034), 0);
    const trunk = new THREE.Mesh(mergeGeometries(geos), oak ? barkO : bark); trunk.castShadow = trunk.receiveShadow = true; scene.add(trunk);
    const mid = new THREE.Vector3(); leaves.forEach(q => mid.add(q)); mid.divideScalar(leaves.length);
    const card = mergeGeometries([new THREE.PlaneGeometry(1, 1), new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2)]);
    { const n = card.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    instanced(card, oak ? leafO : leafM, leaves.map(q => { const k = .65 + .5 * clamp((q.y - mid.y) / (H * .4) + .5, 0, 1) * (.8 + r() * .4); return { m: mat4(q.x, q.y, q.z, r() * 1.2 - .6, r() * 6.3, r() * 1.2 - .6, (oak ? 1.5 : 1.35) + r() * .9), c: new THREE.Color(k * (1 + r() * .15), k, k * .9) }; }), scene, { cast: true, whole: true }).customDepthMaterial = oak ? leafOD : leafD; /* never cut up: a crown out of view still throws its shade into view */
    const good = spots.filter(p => { const q = PERCHES.find(q => Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z) < .06); if (q) p.view = q[3]; return !!q; }); if (good.length) { spots.length = 0; spots.push(...good); }
    { const skin = new THREE.Mesh(mergeGeometries(thick), oak ? barkO : bark); for (const p of spots) { p.skin = skin; p.tree = { x, z }; } } // the trunk and its main branches only, to find the way for a climbing snake
    const T = { x, z, r: H * .05 * (oak && x < 0 ? 22 / 21 : 1), oak: !!oak, limbs, spots, wood: trunk, mid, crown: leaves.reduce((n, q) => n + q.distanceTo(mid), 0) / leaves.length * 1.15 }; for (const l of limbs) l.tree = T; W.trees.push(T); if (oak) (W.oaks ||= []).push(T);
  }
  /* two oaks: one by the pond, one beside the boulders */ [[15.5, -10, 19, 11, true], [-23, -11, 21, 22, true], [-17, 23, 17.5, 33], [31, 17, 21, 44], [3, -36, 23, 55], [8, 34, 19.5, 66]].forEach(t => tree(...t)); W.oaks.reverse(); W.oak = W.oaks[0];

  // stumps and logs
  const ringT = canvas(256, 256, g => { g.fillStyle = '#9a8462'; g.fillRect(0, 0, 256, 256); const r = rng(8); for (let i = 1; i < 26; i++) { g.strokeStyle = `rgba(70,48,28,${.25 + r() * .45})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.ellipse(128 + r() * 3, 128 + r() * 3, i * 5, i * 4.8, r(), 0, 7); g.stroke(); } for (let i = 0; i < 9; i++) { const a = r() * 7; g.strokeStyle = 'rgba(35,22,12,.8)'; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 130, 128 + Math.sin(a) * 130); g.stroke(); } });
  const ringM = patch(new THREE.MeshStandardMaterial({ map: ringT, bumpMap: ringT, bumpScale: 3, roughness: .95 }));
  const stump = (x, z, r, h, seed) => {
    const q = rng(seed), g = new THREE.CylinderGeometry(r, r, h, 40, 10, true), p = g.attributes.position, y0 = landH(x, z) - .12;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i) / h + .5, pz = p.getZ(i), a = Math.atan2(pz, px), k = 1 + .9 * Math.exp(-py * 6) * (.6 + .4 * Math.sin(a * 5 + seed)) + .05 * Math.sin(a * 11 + seed); p.setXYZ(i, px * k, py * h, pz * k); }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(r * 6), uv.getY(i) * h / 1.5);
    g.computeVertexNormals(); const a = new THREE.Mesh(g, bark), b = new THREE.Mesh(new THREE.CircleGeometry(r * 1.04, 40).rotateX(-Math.PI / 2), ringM); b.position.y = h - .003;
    const o = new THREE.Group(); o.add(a, b); o.position.set(x, y0, z); o.rotation.y = q() * 6; for (const m of [a, b]) m.castShadow = m.receiveShadow = true; scene.add(o); o.updateMatrixWorld(true); W.hard.add(g, a.matrixWorld, true); W.hard.add(b.geometry, b.matrixWorld, true);
    W.stumps.push({ x, z, r: r * 1.08, top: y0 + h });
  };
  [[-13.6, -3.4, .36, .5], [13.4, 6, .46, .62], [-9, -17, .4, .85], [22, 2, .3, .42], [-3, 16.5, .38, .52], [-24, 8, .5, .75]].forEach((s, i) => stump(...s, i + 2));
  const log = (x, y, z, r, L, ry, rz) => { const g = new THREE.CylinderGeometry(r * .85, r, L, 18, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .14 * (fbm(p.getX(i) * 14 + 5, p.getY(i) * 3 + x, 2) - .5) * 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, [bark, ringM, ringM]); m.position.set(x, y, z); m.rotation.set(0, ry, Math.PI / 2 + rz); m.castShadow = m.receiveShadow = true; scene.add(m); m.updateMatrixWorld(true); W.hard.add(g, m.matrixWorld, true); for (const k of [-.36, 0, .36]) { const c = m.localToWorld(new THREE.Vector3(0, k * L, 0)), y1 = topAt(g, m.matrixWorld, c.x, c.z); if (y1 > .03) W.hops.push({ x: c.x, y: y1, z: c.z, g: r }); } };
  log(-5, landH(-5, -6.5) + .12, -6.5, .17, 3.6, .7, .04); log(19, landH(19, 12) + .17, 12, .22, 5, 2.2, .02); log(-20, landH(-20, 14) + .15, 14, .19, 4, .3, 0); { const a = -.3, r = shoreR(a); log(Math.cos(a) * r, .02, Math.sin(a) * r, .15, 3.4, .3 - a, .1); }

  // rocks, pebbles
  const roundRock = det => { let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = .72 + .5 * fbm(V.x * 1.6 + 9, V.y * 1.6 + V.z * 1.9 + 4, 3); p.setXYZ(i, V.x * k, V.y * k * .7, V.z * k); } g.computeVertexNormals(); return g; }, rockG = roundRock(5);
  const rockM = patch(new THREE.MeshStandardMaterial({ color: 0x8d887c, roughness: .92 }), {
    fragDecl: `float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }`,
    frag: `{ vec3 q=vWP+vec3(100.); float far=distance(vWP,cameraPosition), up=inverseTransformDirection(normalize(vNormal),viewMatrix).y;
      float a=n3(q*.55), b=n3(q*1.7+7.), c=n3(q*5.3+b*2.), d=mix(n3(q*17.),.5,smoothstep(20.,60.,far)), e=mix(n3(q*61.),.5,smoothstep(6.,20.,far));
      diffuseColor.rgb*=.46+1.08*(a*.28+b*.27+c*.22+d*.14+e*.09);
      diffuseColor.rgb*=mix(vec3(1.08,1.,.89),vec3(.91,.98,1.07),smoothstep(.35,.65,n3(q*.8+40.)));
      float w=n3(q*1.1+19.)+.35*n3(q*3.7), k=(1.-smoothstep(0.,.02,abs(w-.68)))*smoothstep(.45,.6,n3(q*.7+60.)); diffuseColor.rgb*=1.-.4*k;
      diffuseColor.rgb*=1.-.2*smoothstep(.55,.8,n3(vec3(q.x*2.6,q.y*.35,q.z*2.6)))*(1.-max(up,0.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.37,.28),.4*smoothstep(.62,.72,n3(q*3.1+80.)*.7+d*.3));
      float m=smoothstep(.12,.55,up*.85+(n3(q*1.3+30.)-.5)*1.5+(c-.5)*.6+(d-.5)*.3-.38); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.085,.12,.03),vec3(.19,.23,.065),d*.6+c*.4),m*.82); }` });
  const rockLow = roundRock(3), rockTiny = roundRock(2);
  const stones = (n, lo, hi, geo, cast, layer) => { const it = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = R() < .6 ? -Math.pow(R(), 1.5) * 7.5 + .8 : R() * 22, r = shoreR(a) + d, x = Math.cos(a) * r, z = Math.sin(a) * r, s = lo * Math.pow(hi / lo, Math.pow(R(), 1.6)), k = rr(.75, 1.2); it.push({ m: mat4(x, landH(x, z) + s * .15, z, rr(-.3, .3), R() * 6, rr(-.3, .3), s, s * rr(.7, 1), s * rr(.8, 1.3)), c: new THREE.Color(k, k * .97, k * .9) }); if (s > .1) { const m = it[it.length - 1].m; W.hard.add(rockLow, m, s > .25); const y = topAt(geo, m, x, z); if (y > .03 && y - landH(x, z) > .05) W.hops.push({ x, y, z, g: s * .5 }); } } instanced(geo, rockM, it, scene, { cast, layer, small: layer === 1, ...(layer === 1 ? {} : { low: rockTiny, px: 60 }) }); };
  let pebG = new THREE.IcosahedronGeometry(1, 1); pebG.deleteAttribute('uv'); pebG.deleteAttribute('normal'); pebG = mergeVertices(pebG, 1e-3); pebG.scale(1, .65, .85); pebG.computeVertexNormals();
  stones(190, .07, .38, rockG, true); stones(3600, .006, .045, pebG, false, 1);

  // ground debris: twigs and fallen leaves, thickest under trees
  const nearTree = () => { const t = W.trees[Math.floor(R() * W.trees.length)], a = R() * 6.3, d = t.r + Math.pow(R(), .7) * 8; return [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d]; };
  const twigs = [], fallen = [];
  const spot = k => { for (let q = 0; q < 20; q++) { const [x, z] = R() < k ? nearTree() : [rr(-30, 30), rr(-30, 30)]; if (shoreDist(x, z) > .25) return [x, z]; } return [26, 26]; };
  for (let i = 0; i < 2600; i++) { const [x, z] = spot(.6), L = .05 * Math.pow(12, R()); twigs.push({ m: mat4(x, landH(x, z) + .006, z, Math.PI / 2 + rr(-.08, .08), 0, R() * 6.3, L * .012 + .001, L, L * .012 + .001), c: C('#6d5840').multiplyScalar(rr(.6, 1.3)) }); }
  instanced(new THREE.CylinderGeometry(.5, 1, 1, 6), patch(new THREE.MeshStandardMaterial({ roughness: .95 })), twigs, scene, { cast: true, layer: 1, small: true });
  const lg = new THREE.PlaneGeometry(1, .62, 4, 2).rotateX(-Math.PI / 2); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z * (1 - 3.2 * x * x)); p.setY(i, x * x * .5 + Math.abs(z) * .3); } lg.computeVertexNormals(); }
  const lc = ['#8a5a2a', '#a5772f', '#6b4423', '#93803a', '#7c3f22'].map(C);
  for (let i = 0; i < 9000; i++) { const [x, z] = spot(.82); fallen.push({ m: mat4(x, landH(x, z) + .006, z, rr(-.2, .2), R() * 6.3, rr(-.2, .2), rr(.05, .11)), c: lc[i % 5].clone().multiplyScalar(rr(.6, 1.1)) }); }
  instanced(lg, patch(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), { flat: true }), fallen, scene, { layer: 1, small: true });

  // grass
  const blades = (n, spread, hMin, hMax, w, bend, segs, c0, c1, r) => {
    const pos = [], col = [], idx = [], a = C(c0), b = C(c1), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const A = r() * 6.3, d = Math.sqrt(r()) * spread, x = Math.cos(A) * d, z = Math.sin(A) * d, h = lerp(hMin, hMax, r()), f = r() * 6.3, B = bend * (.4 + r()), dx = Math.cos(f), dz = Math.sin(f), W2 = w * (.7 + r() * .6), o = pos.length / 3;
      for (let s = 0; s <= segs; s++) { const t = s / segs, y = h * t * (1 - .18 * B * t), ww = W2 * (1 - t * .96), bx = x + dx * B * h * t * t * .6, bz = z + dz * B * h * t * t * .6; pos.push(bx - dz * ww, y, bz + dx * ww, bx + dz * ww, y, bz - dx * ww); c.copy(a).lerp(b, t).multiplyScalar(.85 + r() * .1); col.push(c.r, c.g, c.b, c.r, c.g, c.b); if (s < segs) { const k = o + s * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
  };
  // ---------- boulders, bushes and dead wood on the bare ground ----------
  {
    const r = rng(5150), b = (lo, hi) => lo + r() * (hi - lo), open = [];
    for (let i = 0; i < 40000 && open.length < 5000; i++) { const x = b(-54, 54), z = b(-54, 54); if (bare(x, z) > .55 && shoreDist(x, z) > 1.3 && Math.hypot(x, z) < 56 && W.trees.every(t => Math.hypot(t.x - x, t.z - z) > 1.8) && W.stumps.every(t => Math.hypot(t.x - x, t.z - z) > 1.2)) open.push([x, z]); }
    W.openSpots = open.length; W.open = open; const close = open.filter(([x, z]) => Math.hypot(x, z) < 31), used = [], any = () => { const l = r() < .62 && close.length ? close : open; return l[Math.floor(r() * l.length)]; };
    const free = (x, z, rad) => W.solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + rad), find = (rad, near) => { let best = null, bd = -1; for (let i = 0, ok = 0; i < 90 && ok < 12; i++) { const [x, z] = any(); if (!free(x, z, rad) || (near && !near(x, z))) continue; ok++; let d = 9; for (const u of used) d = Math.min(d, Math.hypot(u[0] - x, u[1] - z)); if (d > bd) { bd = d; best = [x, z]; } } if (best) used.push(best); return best; };
    // boulders: rounded blocks with flat broken faces, half sunk in the soil
    const mkBoulder = (seed, det = 13) => { const q = rng(seed * 97), g0 = new THREE.IcosahedronGeometry(1, det); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-4), p = g.attributes.position, cuts = Array.from({ length: 10 }, () => [new THREE.Vector3(q() * 2 - 1, q() * 1.6 - .5, q() * 2 - 1).normalize(), .6 + q() * .28]);
      for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n0 = fbm(V.x * 1.3 + seed * 9, V.y * 1.3 + V.z * 1.7 + 4, 3); V.multiplyScalar(.86 + .34 * n0); for (const [n, d] of cuts) { const o = V.dot(n) - d; if (o > 0) V.addScaledVector(n, -o * .88); } V.multiplyScalar(1 + (fbm(V.x * 7 + 3, V.y * 7 + V.z * 6, 3) - .5) * .09); p.setXYZ(i, V.x, V.y * .8, V.z); } g.computeVertexNormals(); return g; }, boulderG = [1, 2, 3].map(s => mkBoulder(s)), boulderLow = [1, 2, 3].map(s => mkBoulder(s, 5));
    const boulders = [[], [], []], addB = (x, z, s) => { const y = landH(x, z) + s * .3, k = b(.8, 1.12); const vi = Math.floor(r() * 3), m = mat4(x, y, z, b(-.15, .15), r() * 6.3, b(-.15, .15), s, s * b(.85, 1.1), s * b(.85, 1.15)); boulders[vi].push({ m, c: new THREE.Color(k, k * .97, k * .91) });
      const rk = { x, z, r: s * .86, top: y + s * .6, rock: true }, { n, ext, h } = topOf(boulderG[vi], m, x, z); Object.assign(rk, { n, ext, h }); W.hard.add(boulderLow[vi], m, true);
      W.solids.push(rk); W.rocks.push(rk); };
    for (let i = 0; i < 19; i++) { const big = b(.7, i < 5 ? 1.75 : 1.15), at = find(big + .8); if (!at) continue; addB(at[0], at[1], big); for (let j = Math.floor(b(1, 4)); j > 0; j--) { const a = r() * 6.3, s = b(.28, .62), d = big * .9 + s * b(.8, 1.5), x = at[0] + Math.cos(a) * d, z = at[1] + Math.sin(a) * d; if (shoreDist(x, z) > 1) addB(x, z, s); } }
    boulders.forEach((l, i) => l.length && instanced(boulderG[i], rockM, l, scene, { cast: true, low: boulderLow[i], px: 210 }));
    const chips = []; for (const q of W.solids.slice()) for (let j = 0; j < 14; j++) { const a = r() * 6.3, d = q.r * b(.95, 1.9), s = .02 * Math.pow(5, r()), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = b(.75, 1.1); chips.push({ m: mat4(x, landH(x, z) + s * .2, z, b(-.4, .4), r() * 6.3, b(-.4, .4), s), c: new THREE.Color(k, k * .97, k * .9) }); }
    instanced(pebG, rockM, chips, scene, { layer: 1, small: true });

    // a tapering woody tube through points
    const wood = (pts, r0, r1, rs, fine = 3) => { const c = new THREE.CatmullRomCurve3(pts), n = Math.max(2, Math.round(pts.length * fine)), g = new THREE.TubeGeometry(c, n, 1, rs), p = g.attributes.position, uv = g.attributes.uv, o = new THREE.Vector3(), len = c.getLength(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; V.fromBufferAttribute(p, k).sub(o).multiplyScalar(lerp(r0, r1, i / n) * (1 + .12 * Math.sin(j * 2.1 + i))).add(o); p.setXYZ(k, V.x, V.y, V.z); uv.setXY(k, j / rs, i / n * len * 2); } } g.computeVertexNormals(); return g; };
    const bushT = canvas(256, 256, g => { const q = rng(21); for (let i = 0; i < 46; i++) { const a = q() * 7, d = Math.sqrt(q()) * 98, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 17 + q() * 10, k = q(); g.save(); g.translate(x, y); g.rotate(a + q() * 1.6 - .8); g.fillStyle = `rgb(${84 + k * 58},${112 + k * 52},${44 + k * 26})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .1, -l * .8, l, 0); g.quadraticCurveTo(-l * .1, l * .8, -l, 0); g.fill(); g.strokeStyle = 'rgba(205,215,140,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); } });
    const bushM = patch(new THREE.MeshStandardMaterial({ map: bushT, alphaTest: .3, side: THREE.DoubleSide, roughness: .7, emissive: 0x26330c, emissiveIntensity: .35 }), { ...LEAF, vertDecl: LEAF.vertDecl + GAP, vert: LEAF.vert.replace('smoothstep(1.5,3.,distance(instanceMatrix[3].xyz,uEye))', 'bushGap(instanceMatrix[3].xyz)') }); /* a bush keeps its leaves up close: only those right in front of the lens step aside */
    // bushes: many stems from one root, leaves around the outside
    const stemsG = [], stemsLow = [], tips = []; for (let v = 0; v < 3; v++) { const parts = [], low = [], tp = []; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + b(-.2, .2), lean = b(.15, .85), h = b(.6, 1) * (1.05 - lean * .35), P = [0, .33, .66, 1].map(t => new THREE.Vector3(Math.cos(a) * lean * (t * .35 + t * t * .4) + b(-.03, .03) * t, h * t * (1 - .12 * t * lean), Math.sin(a) * lean * (t * .35 + t * t * .4) + b(-.03, .03) * t)); parts.push(wood(P, .016, .004, 5)); low.push(wood(P, .016, .004, 3, .75)); for (let k = 0; k < 2; k++) { const s = P[1 + k], e = s.clone().add(new THREE.Vector3(b(-.22, .22), b(.08, .26), b(-.22, .22))); parts.push(wood([s, s.clone().lerp(e, .5), e], .008, .003, 4)); low.push(wood([s, s.clone().lerp(e, .5), e], .009, .004, 3, .5)); tp.push(e); } tp.push(P[3], P[2]); } stemsG.push(mergeGeometries(parts)); stemsLow.push(mergeGeometries(low)); tips.push(tp); }
    const stems = [[], [], []], leaves = [], greens = [[.62, .78, .5], [.74, .82, .46], [.52, .7, .5], [.9, .72, .42]], addBush = (x, z, h) => { const v = Math.floor(r() * 3), ry = r() * 6.3, y = landH(x, z) - .03, w = h * b(.95, 1.25), g = greens[r() < .12 ? 3 : Math.floor(r() * 3)]; stems[v].push({ m: mat4(x, y, z, 0, ry, 0, w, h, w) }); const cs = Math.cos(ry), sn = Math.sin(ry);
      for (const t of tips[v]) for (let k = 0; k < 3; k++) { const pull = b(.55, 1.05), lx = (t.x * pull + b(-.13, .13)) * w, lz = (t.z * pull + b(-.13, .13)) * w, ly = (t.y * b(.45, 1.02) + b(-.04, .08)) * h; if (ly < .07) continue; const q = (.55 + .6 * clamp(ly / h, 0, 1)) * b(.85, 1.15); leaves.push({ m: mat4(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs, b(-.7, .7), r() * 6.3, b(-.7, .7), h * b(.34, .52)), c: new THREE.Color(g[0] * q, g[1] * q, g[2] * q) }); } let crown = y + h * .8, near = -99, far = -99; for (const { m } of leaves) { const q = m.elements; const d = Math.hypot(q[12] - x, q[14] - z); if (d < .2) near = Math.max(near, q[13] + h * .05); if (d < .34) far = Math.max(far, q[13]); } crown = near > -90 ? near : far > -90 ? far : crown; W.solids.push({ x, z, r: w * .3, top: y + h * .8, crown, bush: true }); /* crown: where the leaves really end, for perching */ };
    used.length = 0; for (const q of W.solids) used.push([q.x, q.z]); for (let i = 0; i < 46; i++) { const h = b(.7, 1.75), at = find(h * .55); if (!at) continue; addBush(at[0], at[1], h); if (r() < .6) { const a = r() * 6.3, h2 = b(.45, 1), x = at[0] + Math.cos(a) * h * .85, z = at[1] + Math.sin(a) * h * .85; if (shoreDist(x, z) > 1 && free(x, z, .15)) addBush(x, z, h2); } }
    // Four more gathering places, always in the same spot: the fallen giant and the seep (hot zones), the berry thicket right beside the boulder pile, and the wildflower patch.
    W.places = [];
    {
      let M = rng(5150); const hyp = Math.hypot, rnd = (a, z) => a + M() * (z - a), pile = { x: -30.7, z: -22.3 }, corner = { x: -5.8, z: 12.7 };
      const site = (rad, ok, like) => { let b = null, bs = -1e9; for (const need of [17, 12, 8]) { for (let i = 0; i < 900; i++) { const a = M() * 6.283, d = rnd(23, 48), x = Math.cos(a) * d, z = Math.sin(a) * d; if (shoreDist(x, z) < rad + 7 || !W.trees.every(t => hyp(t.x - x, t.z - z) > t.r + rad + .6)) continue; const gap = Math.min(hyp(x - pile.x, z - pile.z) - 7, hyp(x - corner.x, z - corner.z) - 5, ...W.places.map(q => hyp(q.x - x, q.z - z))); if (gap < need) continue; const o = ok(x, z, need); if (!o) continue; const v = Math.min(gap, 30) + (like ? like(x, z) : 0) + M() * 10; if (v > bs) { bs = v; b = { x, z, ...o }; } } if (b) return b; } return null; };
      const roomy = (x, z, d) => W.solids.every(q => hyp(q.x - x, q.z - z) > q.r + d), bushAt = (q, d0, d1, h) => { for (let i = 0; i < 80; i++) { const a = M() * 6.283, d = rnd(d0, d1), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (roomy(x, z, .35) && W.trees.every(t => hyp(t.x - x, t.z - z) > t.r + 1)) { addBush(x, z, h); return W.solids[W.solids.length - 1]; } } return null; }, top = s => ({ x: s.x, y: s.crown, z: s.z });
      const NOISE = `float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }`;

      // -- the fallen giant: hollow at its broken end, its roots torn out of the ground
      { const LEN = 13, along = (x, z) => { for (let k = 0; k < 8; k++) { const a = M() * 6.283, dx = Math.cos(a), dz = Math.sin(a), e = t => [x + dx * t * LEN, z + dz * t * LEN]; let ok = Math.abs(landH(...e(-.5)) - landH(...e(.5))) < 1.5; for (let i = -6; i <= 6 && ok; i++) { const [px, pz] = e(i / 11); ok = roomy(px, pz, 1.15) && shoreDist(px, pz) > 4 && hyp(px, pz) < 54 && W.trees.every(t => hyp(t.x - px, t.z - pz) > t.r + 1.6); } if (ok) return { a }; } return null; };
        const q = site(5.5, along); if (q) {
          const dx = Math.cos(q.a), dz = Math.sin(q.a), at = t => [q.x + dx * (t - .5) * LEN, q.z + dz * (t - .5) * LEN], R = t => lerp(.98, .56, t) * (1 + .4 * Math.exp(-t * 22)), h0 = landH(...at(0)) + .72, h1 = landH(...at(1)) + .4; let lift = 0; for (let i = 1; i < 12; i++) lift = Math.max(lift, landH(...at(i / 12)) + R(i / 12) * .45 - lerp(h0, h1, i / 12)); const RI = t => lerp(.98, .56, clamp(t, 0, 1)) * .74, /* the hollow does not widen with the roots */ Y = t => lerp(h0, h1, t) + lift * Math.sin(t * Math.PI), N = 52, K = 30, parts = [], jag = j => 1 - .035 * Math.abs(Math.sin(j * 2.3)) - .02 * Math.abs(Math.sin(j * 5.1 + 1));
          const hole = (t, w) => { const a = w > Math.PI ? w - 6.283 : w, e = .012 * Math.sin(a * 9) + .01 * Math.sin(t * 90); return t > .08 + e && t < .19 - e && a > -.78 + e * 3 && a < .48 + e * 3; }; // where the old square opening was: only still asked where bracket fungi may grow, so the rest of the world stays as it is
          // THE ROTTED OPENING in the side, near the roots: a lopsided, ragged outline in metres round its middle, x along the log and y up round the bark. The ends of the grain are torn into splinters, the long sides are worn smoother
          const HO = { t: .137, w: -.12, r: .95 }, edge = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), d = (b, w) => { const q = Math.atan2(Math.sin(a - b), Math.cos(a - b)) / w; return Math.exp(-q * q); }; return (1 / (Math.abs(c / .67) ** 2.3 + Math.abs(s / (s > 0 ? .56 : .84)) ** 2.3) ** (1 / 2.3)) * (1 + .5 * (fbm(c * 1.7 + 7, s * 1.7 + 3, 3) - .5)) + .13 * d(.75, .4) - .1 * d(2.2, .35) + k * (.3 * d(.32, .075) + .17 * d(2.86, .06) + .1 * d(1.5, .1) + .09 * c * c * (fbm(s * 13 + 20, c > 0 ? 4 : 9, 2) - .5) * 2 + .05 * (fbm(c * 9 + 30, s * 9 + 12, 2) - .5)); };
          const inHole = (t, w, more = 0) => { const x = (t - HO.t) * LEN, y = ((w > Math.PI ? w - 6.283 : w) - HO.w) * HO.r; return Math.hypot(x, y) < edge(Math.atan2(y, x)) + more; };
          const shell = (t0, Rk, flip, holed) => {
            const p = [], uv = [], full = [], ix = [], I0 = 3, I1 = 12, J0 = -6, J1 = 5, put = (t, w, k = 1) => { const rad = Rk(t) * k * (1 + .13 * (fbm(Math.cos(w) * 1.6 + t * 9, Math.sin(w) * 1.6 + 5, 3) - .5) * 2), [cx, cz] = at(t); p.push(cx - dz * Math.cos(w) * rad, Y(t) + Math.sin(w) * rad, cz + dx * Math.cos(w) * rad); };
            for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const j1 = j % K, t = lerp(t0, jag(j1), i / N), w = j1 / K * 6.283; put(t, w); uv.push(j / K * 5, t * LEN / 2.2); if (i < N && j < K) { const a = i * (K + 1) + j, b = a + 1, c = a + K + 1, d = c + 1, f = flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c], jj = j >= K / 2 ? j - K : j; full.push(...f); if (!(holed && i >= I0 && i < I1 && jj >= J0 && jj < J1)) ix.push(...f); } }
            const g = new THREE.BufferGeometry(), set = () => { g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }; set(); g.setIndex(full); g.computeVertexNormals(); if (!holed) return g;
            // round the opening the bark is much finer: rings from the coarse squares in to the ragged edge
            const nm = [...g.attributes.normal.array], base = p.length / 3, loop = [], D = 6, S = 9, vi = (i, j) => i * (K + 1) + (j + K) % K, tw = (i, j) => [lerp(t0, jag((j + K) % K), i / N), j / K * 6.283], go = (i, j, di, dj, n) => { for (let k = 0; k < n; k++) for (let q = 0; q < D; q++) { const a = [i + di * k, j + dj * k], b = [a[0] + di, a[1] + dj], u = q / D, A = tw(...a), B = tw(...b); loop.push({ a: vi(...a), b: vi(...b), u, t: lerp(A[0], B[0], u), w: lerp(A[1], B[1], u) }); } };
            go(I0, J0, 1, 0, I1 - I0); go(I1, J0, 0, 1, J1 - J0); go(I1, J1, -1, 0, I1 - I0); go(I0, J1, 0, -1, J1 - J0); const n = loop.length, rim = [];
            for (let r = 0; r <= S; r++) for (const l of loop) {
              if (!r) { for (let c = 0; c < 3; c++) p.push(lerp(p[l.a * 3 + c], p[l.b * 3 + c], l.u)); uv.push(l.w / 6.283 * 5, l.t * LEN / 2.2); continue; }
              const x = (l.t - HO.t) * LEN, y = (l.w - HO.w) * HO.r, a = Math.atan2(y, x), e = edge(a, flip ? 1 : .35), u = 1 - (1 - r / S) ** 1.4, t = lerp(l.t, HO.t + e * Math.cos(a) / LEN, u), w = lerp(l.w, HO.w + e * Math.sin(a) / HO.r, u), lip = Math.max(0, u - .72) / .28; // the lip of the bark rolls in a little, more in some places than in others
              put(t, w, 1 + (flip ? -1 : .6) * lip * lip * (.03 + .1 * fbm(Math.cos(a) * 4 + 3, Math.sin(a) * 4 + 8, 2))); uv.push(w / 6.283 * 5, t * LEN / 2.2); if (r === S) rim.push(new THREE.Vector3().fromArray(p, p.length - 3));
            }
            const fine = []; for (let r = 0; r < S; r++) for (let k = 0; k < n; k++) { const a = base + r * n + k, b = base + r * n + (k + 1) % n, c = a + n, d = b + n; flip ? fine.push(a, b, c, b, d, c) : fine.push(a, c, b, b, c, d); }
            set(); g.setIndex(fine); g.computeVertexNormals(); const nn = g.attributes.normal.array; for (let i = 0; i < base * 3; i++) nn[i] = nm[i]; for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) nn[(base + k) * 3 + c] = lerp(nm[loop[k].a * 3 + c], nm[loop[k].b * 3 + c], loop[k].u);
            g.setIndex([...ix, ...fine]); g.rim = rim; return g;
          };
          const out = shell(0, R, true, true), vec = (t, w, rad) => { const [cx, cz] = at(t); return new THREE.Vector3(cx - dz * Math.cos(w) * rad, Y(t) + Math.sin(w) * rad, cz + dx * Math.cos(w) * rad); }; parts.push(out);
          const back = (v, d) => v.add(new THREE.Vector3(-dx * d, 0, -dz * d)); for (let i = 0; i < 17; i++) { const w = i / 17 * 6.283 + rnd(-.15, .15), l = rnd(.8, 1.75), a = vec(.01, w, 1.02), m = back(vec(.0, w + rnd(-.2, .2), .7 + l * .45), rnd(.05, .35)), e = back(vec(.0, w + rnd(-.45, .45), .75 + l), rnd(.1, .8)); { const c = new THREE.CatmullRomCurve3([a, m, e]), th = rnd(.1, .2); parts.push(wood([a, m, e], th, .02, 7)); for (let u = .3; u <= 1; u += .1) { const v = c.getPoint(u), r = lerp(th, .03, u); if (v.y - r - landH(v.x, v.z) < .4 && Math.abs(-(v.x - q.x) * dz + (v.z - q.z) * dx) > .78) W.solids.push({ x: v.x, z: v.z, r: r + .02, top: v.y + r }); } } /* you cannot walk through a root */ if (i % 2) parts.push(wood([m.clone(), m.clone().lerp(e, .5).add(new THREE.Vector3(rnd(-.2, .2), rnd(-.1, .25), rnd(-.2, .2))), back(e.clone(), rnd(.1, .4)).add(new THREE.Vector3(rnd(-.35, .35), rnd(-.2, .4), rnd(-.35, .35)))], .05, .01, 5)); }
          for (const [t, w, l] of [[.36, 1.1, 2.1], [.47, 2.3, 1.5], [.58, .5, 2.6], [.66, 1.8, 1.9], [.75, 2.75, 1.7], [.83, .9, 1.2]]) { const a = vec(t, w, R(t) * .97 * (1 + .26 * (fbm(Math.cos(w) * 1.6 + t * 9, Math.sin(w) * 1.6 + 5, 3) - .5))), /* its foot in the wood, never in the hollow */ o = vec(t, w, 1).sub(vec(t, w, 0)), f = new THREE.Vector3(dx, 0, dz), e = a.clone().addScaledVector(o, l).addScaledVector(f, l * .5), m = a.clone().lerp(e, .5).add(new THREE.Vector3(0, .1, 0)); (W.logStubs ||= []).push({ x: m.x, y: m.y, z: m.z, t }); parts.push(wood([a, m, e], R(t) * .24, .035, 8)); for (let k = 0; k < 2; k++) parts.push(wood([m.clone().lerp(e, k * .5), m.clone().lerp(e, .5 + k * .4).add(new THREE.Vector3(rnd(-.3, .3), rnd(.1, .4), rnd(-.3, .3))), e.clone().add(new THREE.Vector3(rnd(-.7, .7), rnd(.1, .8), rnd(-.7, .7)))], .04, .008, 5)); }
          const mossy = patch(new THREE.MeshStandardMaterial({ map: barkT, bumpMap: barkT, bumpScale: 4, roughness: .95 }), { fragDecl: NOISE, frag: `{ vec3 q=vWP+vec3(60.); float up=inverseTransformDirection(normalize(vNormal),viewMatrix).y, a=n3(q*1.1), b=n3(q*6.), c=n3(q*23.); diffuseColor.rgb*=.72+.5*b; float m=smoothstep(.1,.5,up*.9+(a-.5)*1.7+(b-.5)*.5-.2); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.07,.11,.025),vec3(.2,.27,.07),c*.6+b*.4),m*.86); }` });
          const g = mergeGeometries(parts.map(p => { for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k); return p; })), body = new THREE.Mesh(g, mossy); body.castShadow = body.receiveShadow = true; scene.add(body); parts.forEach((p, i) => W.hard.add(p, null, true, i > 0));
          const inner = new THREE.Mesh(shell(0, t => RI(t) * (1 + .3 * Math.exp(-t * 110)), false, true), patch(new THREE.MeshStandardMaterial({ color: 0x3a2716, roughness: 1, side: THREE.DoubleSide }), { dry: true })); const innerG = inner.geometry; W.hard.add(innerG, null, true); /* dry: no snow or rain in there */ inner.receiveShadow = true; scene.add(inner); // hollow all the way: open at the broken end and between the roots, with a hole in its side as well
          { // the thickness of the wood round the opening: dark, crumbling, torn along the grain, with moss creeping over the top and a few splinters
            const A = out.rim, B = innerG.rim, n = A.length, L = 7, p = [], ix = [], mid = vec(HO.t, HO.w, R(HO.t) * .87), v = new THREE.Vector3(), o = new THREE.Vector3(), ca = i => Math.cos(i / n * 6.283) * 5, sa = i => Math.sin(i / n * 6.283) * 5;
            for (let r = 0; r <= L; r++) for (let k = 0; k < n; k++) { const u = r / L; v.copy(A[k]).lerp(B[k], u); o.copy(v).sub(mid).normalize(); v.addScaledVector(o, Math.sin(u * Math.PI) * (.02 + .16 * (fbm(ca(k) + 20, sa(k) + u * 3 + 20, 3) - .42))); p.push(v.x, v.y, v.z); if (r < L) { const a = r * n + k, b = r * n + (k + 1) % n, c = a + n, d = b + n; ix.push(a, b, c, b, d, c); } }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); W.hard.add(g, null, true); W.logRim = g;
            const bits = [g]; for (const [a, l, h, d] of [[.3, .2, .04, .3], [.52, .27, .1, .5], [.1, .13, -.02, .6], [2.6, .24, .05, .35], [2.95, .17, 0, .55], [2.4, .14, .02, .7], [.95, .12, -.05, .45]]) { const k = A.reduce((m, q, i) => { const s = (q.x - mid.x) * dx + (q.z - mid.z) * dz, y = q.y - mid.y, e = Math.abs(Math.atan2(Math.sin(Math.atan2(y, s) - a), Math.cos(Math.atan2(y, s) - a))); return e < m[1] ? [i, e] : m; }, [0, 9])[0], f = -Math.sign(Math.cos(a)), c = A[k].clone().lerp(B[k], d), e = c.clone().add(new THREE.Vector3(dx * f * l, h, dz * f * l)); c.add(new THREE.Vector3(-dx * f * .08, 0, -dz * f * .08)); const w = wood([c, c.clone().lerp(e, .5).add(new THREE.Vector3(0, -.012, 0)), e], .026, .003, 5); for (const q of Object.keys(w.attributes)) if (!['position', 'normal'].includes(q)) w.deleteAttribute(q); bits.push(w); }
            const m = new THREE.Mesh(mergeGeometries(bits), patch(new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1, side: THREE.DoubleSide }), { fragDecl: NOISE + 'uniform vec4 uRot; uniform vec3 uRotD;', uniforms: { uRot: { value: new THREE.Vector4(mid.x, mid.y, mid.z, R(HO.t)) }, uRotD: { value: new THREE.Vector3(dx, 0, dz) } }, frag: `{ vec3 q=vWP-uRot.xyz; float s=dot(q,uRotD), o=dot(q,vec3(-uRotD.z,0.,uRotD.x)); vec3 g=vec3(s*2.5,q.y*34.,o*34.)+60.; float a=n3(g), b=n3(vWP*9.+60.), c=n3(vWP*30.+60.); diffuseColor.rgb*=(.35+.75*a)*(.6+.7*b); float up=smoothstep(-.1,.35,q.y+(b-.5)*.35); float m=smoothstep(.02,.12,o+(b-.5)*.2+(c-.5)*.08)*(.35+.65*up); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.06,.095,.022),vec3(.17,.23,.06),c*.6+b*.4),clamp(m,0.,1.)*.85); }` })); m.castShadow = m.receiveShadow = true; scene.add(m);
          }
          const rim = []; { const p = [], uv = [], ix = []; for (let j = 0; j <= K; j++) { const j1 = j % K, w = j1 / K * 6.283, t = jag(j1), [cx, cz] = at(t), rr0 = R(t) * (1 + .13 * (fbm(Math.cos(w) * 1.6 + t * 9, Math.sin(w) * 1.6 + 5, 3) - .5) * 2); for (const k of [1, .74]) { p.push(cx - dz * Math.cos(w) * rr0 * k, Y(t) + Math.sin(w) * rr0 * k, cz + dx * Math.cos(w) * rr0 * k); uv.push(j / K * 3, k); } if (j < K) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); e.setIndex(ix); e.computeVertexNormals(); const m = new THREE.Mesh(e, patch(new THREE.MeshStandardMaterial({ color: 0xa98457, roughness: .9, side: THREE.DoubleSide }), { flat: true })); m.receiveShadow = true; scene.add(m); rim.push(m); { const n = e.attributes.normal, s = n.getX(1) * dx + n.getZ(1) * dz; W.hard.add(s > 0 ? e : e.clone().setIndex(ix.map((q, i) => ix[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i])), null, true); } /* the broken face closes the wood, looking outward */ }
          { // the soil the roots still hold: a ragged ring round the opening
            const soil = new THREE.TorusGeometry(1.1, .39, 18, 64), p = soil.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const l = Math.hypot(V.x, V.y), a = Math.atan2(V.y, V.x), n = fbm(Math.cos(a) * 3 + 4, Math.sin(a) * 3 + V.z * 5, 3) - .5, f = fbm(V.x * 7 + 9, V.y * 7 + V.z * 6, 2) - .5, u = clamp((l - .75) / .7, 0, 1), l2 = l + (n * .75 + f * .2) * u; p.setXYZ(i, V.x / l * l2, V.y / l * l2, V.z * (.72 + n * .7 * u) + f * .08 * u); } soil.computeVertexNormals();
            const [cx, cz] = at(-.004), m = new THREE.Mesh(soil, patch(new THREE.MeshStandardMaterial({ color: 0x5b4028, roughness: 1 }), { fragDecl: NOISE, frag: 'diffuseColor.rgb*=.55+.9*(n3(vWP*5.+30.)*.6+n3(vWP*21.+30.)*.4);' })); m.position.set(cx, Y(0), cz); m.lookAt(cx + dx, Y(0), cz + dz); m.castShadow = m.receiveShadow = true; scene.add(m); m.updateMatrixWorld(true); W.hard.add(soil, m.matrixWorld, true); }
          const caps = []; for (let i = 0; i < 46; i++) { const t = rnd(.12, .97), sd = M() < .5 ? -1 : 1, w = sd > 0 ? rnd(-.1, .95) : 3.14 - rnd(-.1, .95), v = vec(t, w, R(t) * .99), k = rnd(.05, .15); if (hole(t, (w + 6.283) % 6.283) || hole(t + .02, (w + 6.283) % 6.283) || hole(t - .02, (w + 6.283) % 6.283)) continue; const cap = ({ m: mat4(v.x, v.y, v.z, 0, Math.atan2(-Math.cos(w) * dz, Math.cos(w) * dx), rnd(-.1, .1), k, k * .28, k), c: C(M() < .6 ? '#e8dcc0' : '#d98a3c').multiplyScalar(rnd(.75, 1.1)) }); if (!inHole(t, w, .08)) caps.push(cap); } instanced(new THREE.SphereGeometry(1, 12, 8), patch(new THREE.MeshStandardMaterial({ roughness: .7 })), caps, scene, { cast: true });
          const rocks = []; for (let i = 0; i < 11; i++) { const t = .05 + i * .078, [cx, cz] = at(t), Rk = R(t), { n, ext, h } = topOf(out, new THREE.Matrix4(), cx, cz, Rk * 1.35); const k = { x: cx, z: cz, r: Rk * .95, top: Y(t) + Rk * .85, rock: true, log: true, n, ext, h }; rocks.push(k); W.solids.push(k); W.rocks.push(k); }
          U.uLogA.value.set(q.x, q.z, dx, dz); U.uLogB.value.set(LEN / 2 + .35, .7); U.uLogH.value = Y(.5) - 1.2; // under it the ground stays free of snow
          { // THE TUNNEL: small and middle-sized animals walk in at either end, or through the hole by the roots
            const along = (x, z) => { const ox = x - q.x, oz = z - q.z; return { t: (ox * dx + oz * dz) / LEN + .5, o: -ox * dz + oz * dx }; }, rin = RI;
            // THE WALLS: one smooth line along the bark as you see it, the root plate at one end, and three ways in
            const bump = (t, sd) => 1 + .26 * (fbm(sd * 1.6 + t * 9, 5, 3) - .5), half = (t, sd) => R(t) * bump(t, sd), DOOR = (() => { const g = landH(...at(HO.t).map((v, i) => v + [-dz, dx][i] * R(HO.t))), m = [9, 9]; for (const l of [out.rim, innerG.rim]) for (const v of l) { if (v.y < g + .15 || v.y > g + .5) continue; const x = ((v.x - q.x) * dx + (v.z - q.z) * dz) - (HO.t - .5) * LEN; if (Math.abs(x) > .25) m[+(x > 0)] = Math.min(m[+(x > 0)], Math.abs(x)); } return W.logDoor = [HO.t - Math.min(m[0], .55) / LEN, HO.t + Math.min(m[1], .55) / LEN]; })(); // as wide as the ragged opening is where animals walk
            W.logWall = (p, climbs) => {
              const { t, o } = along(p.x, p.z), s = t * LEN, ao = Math.abs(o); if (s < -1.4 || s > LEN + .8 || ao > 2.4) { p.lg = false; return; }
              const tc = clamp(t, 0, 1), sd = o < 0 ? -1 : 1, bark = half(tc, sd), inn = RI(tc) * bump(tc, sd), mid = Y(tc), rad = p.rad || 0, ca = p.hl ? Math.abs(p.fx * dx + p.fz * dz) : 0, co = p.hl ? Math.abs(p.fz * dx - p.fx * dz) : 0, eo = p.hl ? co * p.hl + ca * p.hw : rad, ea = p.hl ? ca * p.hl + co * p.hw : rad, m = .03 + Math.max(rad, eo), mi = Math.min(rad * .35 + .02, inn * .5), door = t > DOOR[0] && t < DOOR[1] && o > 0, set = (t2, o2) => { const [cx, cz] = at(t2); p.x = cx - dz * o2; p.z = cz + dx * o2; };
              if (p.lg && (t > 1 || t < 0 || p.y > mid + inn)) p.lg = false;
              if (p.lg) { // inside: held by the hollow, free at both ends and at the hole
                if (door) { p.lo = undefined; if (o > bark) p.lg = false; else if (o > inn - mi) set(clamp(t, DOOR[0] + mi / LEN, DOOR[1] - mi / LEN), o); return; } /* at the opening nothing holds you to the middle: out you go */
                const lim = Math.max(Math.min((p.lo ?? ao) - .02, inn - mi), inn * .68 - eo, .012), t2 = t; // eased in, so nobody jumps sideways
                p.lo = Math.min(ao, lim); if (ao > lim || t2 !== t) set(t2, clamp(o, -lim, lim)); return;
              }
              if (p.y >= mid + R(tc) * .85) return; // on top of it, or flying over
              if (p.rad !== undefined && p.y < mid + inn * .4 && ((t <= 1 && t > 1 - .45 / LEN && ao < inn - mi) || (t >= 0 && t < .45 / LEN && ao < inn - mi) || (door && o <= bark && o > inn * .85))) { p.lg = true; p.lo = undefined; return; }
              if (climbs) return;
              if (t > 1) { if (ao > inn - mi && ao < bark + .03 && s < LEN + .03) set(1 + .03 / LEN, o); return; }
              if (t < 0) { if (s < -.34 - ea || ao > 1.55 + m) return; if (ao < inn - mi) return; if (ao < inn + .15) set(t, sd * (inn - mi)); else if (s + .34 + ea < 1.55 + m - ao) set((-.34 - ea) / LEN, o); else set(t, sd * (1.55 + m)); return; } // the ring of soil: round it, or through the middle
              if (door && p.rad !== undefined && o > bark) return;
              const w = s < .35 ? Math.max(bark, 1.5) : bark, side = w + m - ao, end = s + .5 + m; if (side <= 0 || end <= 0) return;
              if (s < .35 && end < side) set((-.5 - m) / LEN, o); else if ((1 - t) * LEN + .03 < side) set(1 + .03 / LEN, o); else set(t, sd * (w + m));
            };
            W.tube = {
              inside(x, z) { const { t, o } = along(x, z), r = rin(t), w = t > .86 ? lerp(.72, 1.1, clamp((t - .86) / .2, 0, 1)) : .72; return (t > -.05 && t < 1.08 && Math.abs(o) < r * w) || (t > .095 && t < .175 && o > -r * .72 && o < R(t) + .5); }, // wider at the mouth, so you find your way in
              floor(x, z) { const { t, o } = along(x, z), r = rin(t), g = landH(x, z); return Math.abs(o) < r ? Math.max(g, Y(clamp(t, 0, 1)) - Math.sqrt(r * r - o * o) * .93) : g; },
              room(x, z) { return rin(along(x, z).t); },
              // an animal too long to stand across the hollow keeps to its length
              align(e, hl) { const { t } = along(e.pos.x, e.pos.z); if (t < .2 || t > .97) return; const s = Math.min(1, rin(t) * .8 / hl); if (s >= 1) return; const ax = Math.atan2(dx, dz), a = Math.atan2(Math.sin(e.yaw - ax), Math.cos(e.yaw - ax)), lim = Math.asin(s), k = Math.abs(a) > Math.PI / 2 ? Math.PI * Math.sign(a) : 0, off = a - k; if (Math.abs(off) > lim) e.yaw = ax + k + Math.sign(off) * lim; },
              // FLYING FREELY: near an opening, and all along the hollow, you are eased toward the middle, so the walls never catch you. Moves p; returns true while inside
              guide(p, vel, dt, hard) {
                const { t, o } = along(p.x, p.z), s = t * LEN, va = vel.x * dx + vel.z * dz, out = s < 0 ? -s : s > LEN ? s - LEN : 0; if (out > 1.8 || Math.abs(o) > 3 || (out > 0 && (s < 0 ? va < .05 : va > -.05))) return false;
                const tc = clamp(t, .01, .97), r = rin(tc), [cx, cz] = at(tc), lo = Math.max(landH(cx, cz), Y(tc) - r), hh = (Y(tc) + r - lo) / 2, mid = lo + hh, h = p.y - mid; if (Math.abs(o) > r + out * .8 || Math.abs(h) > hh + out * .8) return false;
                const side = vel.z * dx - vel.x * dz; if (out === 0 && t > .04 && t < .28 && side > Math.abs(va) * .6) { // turning off to the hole in the side: eased along to it, then out
                  const q = 1 - Math.exp(-5 * dt), e = clamp(.135 - t, -.05, .05) * LEN * q, y = clamp(Y(.135) - r * .12 - p.y, -.3, .3) * q, far = Math.abs(t - .135) * LEN > .35 ? Math.min(0, r * .5 - o) * q * 2 : 0; hard.slide(p, dx * e - dz * far, y, dz * e + dx * far, .05); return true;
                }
                const wo = r * .35 + out * .6, wh = hh * .3 + out * .6, k = 1 - Math.exp(-(2.5 + 3 * Math.abs(va)) * dt), a = (clamp(o, -wo, wo) - o) * k, b = (clamp(h, -wh, wh) - h) * k; hard.slide(p, -dz * a, b, dx * a, .05); return out === 0;
              },
              // when you are outside, the camera stays outside the log too
              pushOut(v, eye, near = .5) { const hit = () => W.solids.some(s => { if (!s.log) return false; const ax = v.x - eye.x, az = v.z - eye.z, l2 = ax * ax + az * az || 1e-6, k = clamp(((s.x - eye.x) * ax + (s.z - eye.z) * az) / l2, 0, 1); return Math.hypot(eye.x + ax * k - s.x, eye.z + az * k - s.z) < s.r * 1.15 + .05 && eye.y + (v.y - eye.y) * k < s.top + .1; }); for (let i = 0; i < 20 && hit() && v.distanceTo(eye) > near; i++) v.lerp(eye, .15); return v; }, // the log never stands between you and the camera: it comes in closer, but not into you
              // keep the camera inside, low and behind you, looking down the tunnel
              clampIn(v) { const a = along(v.x, v.z), t = clamp(a.t, -.25, 1.25), r = rin(t), o = clamp(a.o, -r * .35, r * .35), [cx, cz] = at(t); v.x = cx - dz * o; v.z = cz + dx * o; if (t < 1 && t > 0) v.y = clamp(v.y, Y(t) - r * .55, Y(t) + r * .45); return v; },
            };
          }
          const [mx, mz] = at(1.005), [ex, ez] = at(-.12), den = (x, z) => ({ x, z, r: .5, top: -99, crown: landH(x, z) + .6, bush: true, den: true }), dens = [den(mx, mz), den(ex - dz * .5, ez + dx * .5)]; W.solids.push(...dens);
          const side = [bushAt({ x: q.x, z: q.z }, 2, 4.5, rnd(.8, 1.3))].filter(Boolean); W.places.push({ kind: 'log', x: q.x, z: q.z, r: 5.5, a: q.a, shelter: [...dens, ...side], rocks: rocks.filter((_, i) => i % 3 === 1), perch: rocks.filter((_, i) => i > 0).map(k => ({ x: k.x, y: W.climb(k.x, k.z) + .004, z: k.z })), noGrass: (x, z) => { const t = (x - q.x) * dx + (z - q.z) * dz, o = Math.abs((x - q.x) * -dz + (z - q.z) * dx); return Math.abs(t) < LEN / 2 + .9 && o < R(clamp(t / LEN + .5, 0, 1)) * 1.12 + (t < -LEN / 2 + .6 ? .9 : 0); } });
        } }

      // -- the muddy seep: water coming up through the soil, in low ground
      { const q = site(3.5, (x, z) => roomy(x, z, 1.9) && Math.abs(landH(x + 2, z) - landH(x - 2, z)) + Math.abs(landH(x, z + 2) - landH(x, z - 2)) < .7 && {}, (x, z) => -landH(x, z) * 5); if (q) {
          const g = new THREE.PlaneGeometry(7, 7, 64, 64).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landH(q.x + p.getX(i), q.z + p.getZ(i)) + .014); g.computeVertexNormals();
          const wet = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .34, transparent: true, depthWrite: false }), { uniforms: { uSeep: { value: new THREE.Vector2(q.x, q.z) } }, fragDecl: 'uniform vec2 uSeep;' + NOISE, frag: `{ vec2 w=vWP.xz; float d=distance(w,uSeep), n=n3(vec3(w*.9+50.,1.)), b=n3(vec3(w*5.+50.,3.)), c=n3(vec3(w*19.+50.,5.)); float a=1.-smoothstep(1.7,2.9,d+(n-.5)*2.2); float pool=smoothstep(.56,.62,n3(vec3(w*1.9+50.,9.))*.75+n3(vec3(w*4.3+50.,4.))*.25+.07*(1.-d/2.4))*(1.-smoothstep(1.1,2.1,d)); vec3 mud=mix(vec3(.052,.034,.018),vec3(.135,.092,.052),b*.6+c*.4); mud=mix(mud,vec3(.055,.072,.028),smoothstep(.55,.75,n3(vec3(w*2.2+50.,14.)))*.5); vec3 V=normalize(cameraPosition-vWP); vec3 sky=mix(vec3(.03,.032,.022),vec3(.26,.31,.33),pow(1.-max(V.y,0.),2.4)); diffuseColor.rgb=mix(mud,sky,pool*.85); diffuseColor.a=a*.97; }` });
          const m = new THREE.Mesh(g, wet); m.position.set(q.x, 0, q.z); m.receiveShadow = true; m.layers.set(1); m.renderOrder = 1; scene.add(m);
          const tufts = []; for (let i = 0; i < 120; i++) { const a = M() * 6.283, d = rnd(1.5, 3.3), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = rnd(.55, 1.15); tufts.push({ m: mat4(x, landH(x, z) - .01, z, rnd(-.1, .1), M() * 6.3, rnd(-.1, .1), k), c: new THREE.Color().setScalar(rnd(.75, 1.15)) }); } instanced(blades(22, .16, .3, .8, .0065, .8, 4, '#3c5a1e', '#a3bd58', rng(8)), patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .75 }), { sway: .05, flat: true }), tufts, scene, { layer: 1, cast: true });
          const peb = []; for (let i = 0; i < 26; i++) { const a = M() * 6.283, d = rnd(.4, 3), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = .03 + .13 * Math.pow(M(), 2.5); peb.push({ m: mat4(x, landH(x, z) + k * .15, z, rnd(-.4, .4), M() * 6, rnd(-.4, .4), k), c: new THREE.Color().setScalar(rnd(.6, .95)) }); } instanced(rockG, rockM, peb, scene, { cast: true });
          const side = [bushAt(q, 3.6, 5, rnd(.9, 1.4)), bushAt(q, 3.6, 5, rnd(.8, 1.2))].filter(Boolean), ring = (n, a, z) => Array.from({ length: n }, () => { const t = M() * 6.283, d = rnd(a, z), x = q.x + Math.cos(t) * d, y = q.z + Math.sin(t) * d; return { x, y: landH(x, y), z: y, r: .1 }; });
          // a small dead tree leaning over the mud, with bare branches for songbirds
          const seats = []; { let a = 0, x = q.x, z = q.z; for (let i = 0; i < 60; i++) { a = M() * 6.283; x = q.x + Math.cos(a) * 2.7; z = q.z + Math.sin(a) * 2.7; if (roomy(x, z, .7)) break; }
            const y = landH(x, z) - .1, ix = -Math.cos(a), iz = -Math.sin(a), T = [[0, 0], [.75, .06], [1.5, .2], [2.3, .34], [3.05, .62]].map(([h, o]) => new THREE.Vector3(x + ix * o + (h ? rnd(-.05, .05) : 0), y + h, z + iz * o + (h ? rnd(-.05, .05) : 0))), curve = new THREE.CatmullRomCurve3(T), parts = [wood(T, .125, .03, 9)];
            for (let i = 0; i < 5; i++) { const w = i / 5 * 6.283 + rnd(-.3, .3), p = T[0].clone().add(new THREE.Vector3(0, .16, 0)); parts.push(wood([p, p.clone().add(new THREE.Vector3(Math.cos(w) * .2, -.08, Math.sin(w) * .2)), p.clone().add(new THREE.Vector3(Math.cos(w) * .5, -.24, Math.sin(w) * .5))], .06, .015, 6)); }
            for (let i = 0; i < 6; i++) { const big = i < 2, t = big ? .42 + i * .13 : .48 + i * .09, w = big ? a + (i ? 1.75 : -1.75) : a + 3.14 + (i % 2 ? 1 : -1) * rnd(.2, .9), l = big ? 1.35 - i * .1 : rnd(.45, .75), /* two strong ones, well clear of the trunk, for the big birds */ b = curve.getPoint(t), d = new THREE.Vector3(Math.cos(w), 0, Math.sin(w)), m = b.clone().addScaledVector(d, l * .5).add(new THREE.Vector3(0, l * (big ? .12 : .16), 0)), e = b.clone().addScaledVector(d, l).add(new THREE.Vector3(0, l * (big ? .2 : rnd(.16, .3)), 0)), c2 = new THREE.CatmullRomCurve3([b, m, e]), r0 = big ? .062 : .045 - i * .003, r1 = big ? .02 : .009, at1 = big ? .7 : .66, seat = c2.getPoint(at1);
              parts.push(wood([b, m, e], r0, r1, 7)); seats.push({ x: seat.x, y: seat.y + lerp(r0, r1, at1) + .004, z: seat.z }); for (const k of [.45, .8]) { const p = c2.getPoint(k), v = w + (k > .6 ? -.8 : .9); parts.push(wood([p, p.clone().add(new THREE.Vector3(Math.cos(v) * .13, .07, Math.sin(v) * .13)), p.clone().add(new THREE.Vector3(Math.cos(v) * .28, rnd(.08, .24), Math.sin(v) * .28))], .012, .003, 4)); } }
            { const w = a + 1.3, f = k => T[4].clone().add(new THREE.Vector3(Math.cos(w) * k, 0, Math.sin(w) * k)); parts.push(wood([f(-.3).setY(T[4].y + .05), f(0).setY(T[4].y - .012), f(.34).setY(T[4].y + .03)], .03, .03, 7), wood([f(-.3).setY(T[4].y + .05), f(-.4).setY(T[4].y + .13), f(-.46).setY(T[4].y + .26)], .028, .006, 6), wood([f(.34).setY(T[4].y + .03), f(.5).setY(T[4].y + .1), f(.62).setY(T[4].y + .2)], .028, .006, 6)); seats.push({ x: T[4].x, y: T[4].y + .012, z: T[4].z }); } // a forked top, broad enough to sit on
            const dead = new THREE.Mesh(mergeGeometries(parts), patch(new THREE.MeshStandardMaterial({ map: barkT, bumpMap: barkT, bumpScale: 3, color: 0xd6cfc4, roughness: .95 }))); dead.castShadow = dead.receiveShadow = true; scene.add(dead); W.hard.add(dead.geometry, null, false, true); { const ray = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(); for (const p of seats) { let b = null, bd = .3; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { ray.set(o.set(p.x + i * .02, p.y + .15, p.z + j * .02), dn); ray.far = .4; const h = ray.intersectObject(dead, false)[0]; if (!h) continue; const d = Math.hypot(h.point.x - p.x, h.point.y - p.y, h.point.z - p.z); if (d < bd) { bd = d; b = h.point; } } if (b) { p.x = b.x; p.y = b.y; p.z = b.z; } } } /* every seat on the bark itself */ W.solids.push({ x, z, r: .13, top: y + 1.9 });
            // and a couple of cat-tails at the water, on the open side
            const stalk = paint(new THREE.CylinderGeometry(.045, .07, 8, 6, 5).translate(0, 4, 0), (c, px, py) => c.set('#5d6e30').multiplyScalar(.6 + py * .07)), head = paint(new THREE.CapsuleGeometry(.11, .95, 3, 10).translate(0, 8, 0), c => c.set('#4e2e18')), tip = paint(new THREE.CylinderGeometry(.012, .03, .8, 5).translate(0, 8.9, 0), c => c.set('#8a7a48')), lv = blades(7, .22, 4.5, 8, .035, .4, 6, '#3b4a1e', '#8c9a4a', rng(12)), tails = [];
            for (const [da, n] of [[1.7, 3], [2.5, 2]]) for (let i = 0; i < n; i++) { const w = a + da + rnd(-.12, .12), d = rnd(1.15, 1.45), cx = q.x + Math.cos(w) * d, cz = q.z + Math.sin(w) * d; tails.push({ m: mat4(cx, landH(cx, cz) - .03, cz, rnd(-.07, .07), M() * 6.3, rnd(-.07, .07), rnd(.15, .21)), c: new THREE.Color().setScalar(rnd(.85, 1.1)) }); const sc = new THREE.Vector3().setFromMatrixScale(tails[tails.length - 1].m).y; (W.cattails ||= []).push({ x: cx, z: cz, base: landH(cx, cz) - .03, top: landH(cx, cz) - .03 + 8 * sc }); } // where they stand, for the spiders' webs
            instanced(mergeGeometries([stalk, head, tip, lv].map(o => o.index ? o.toNonIndexed() : o)), patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), { sway: .0022, flat: true, frag: 'diffuseColor.rgb*=uReedT; diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.4,.5,.1))*vec3(1.75,1.25,.62),uFall*.8);' }), tails, scene, { cast: true }); }
          W.places.push({ kind: 'seep', x: q.x, z: q.z, r: 3.6, shelter: side, perch: [...seats, ...side.map(top)], snag: seats, stand: [seats[seats.length - 1], seats[0], seats[1]], mud: ring(12, .3, 2), sit: ring(9, .8, 2.9), noGrass: (x, z) => hyp(x - q.x, z - q.z) < 1.75 });
        } }

      // -- the berry thicket: close bushes with berries to eat and thorns to hide behind
      { const ok = (x, z) => roomy(x, z, 2.2) && {}, q = (() => { let b = null, bs = -1e9; for (let i = 0; i < 900; i++) { const a = M() * 6.283, d = rnd(11.5, 14.5), x = pile.x + Math.cos(a) * d, z = pile.z + Math.sin(a) * d; if (hyp(x, z) > 46 || shoreDist(x, z) < 9 || !W.trees.every(t => hyp(t.x - x, t.z - z) > t.r + 5.1) || W.places.some(o => hyp(o.x - x, o.z - z) < o.r + 8.5) || !ok(x, z)) continue; const v = -Math.abs(d - 12) + M(); if (v > bs) { bs = v; b = { x, z }; } } return b || site(4.5, ok); })(); if (q) { // beside the boulder pile, so the animals feeding there have rocks to hide among
          const l0 = leaves.length, l = []; for (let i = 0; i < 260 && l.length < 17; i++) { const a = M() * 6.283, d = 3.9 * Math.sqrt(M()), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d * .8; if (l.every(o => hyp(o.x - x, o.z - z) > .95) && roomy(x, z, .1)) { addBush(x, z, rnd(.85, 1.65)); l.push(W.solids[W.solids.length - 1]); } }
          const own = leaves.slice(l0), pick = (n, k) => Array.from({ length: n }, () => { const e = own[Math.floor(M() * own.length)].m.elements, b = l.reduce((p, o) => !p || hyp(o.x - e[12], o.z - e[14]) < hyp(p.x - e[12], p.z - e[14]) ? o : p, null), ux = e[12] - b.x, uz = e[14] - b.z, uy = Math.max(.05, e[13] - landH(b.x, b.z) - .35), ul = Math.hypot(ux, uy, uz) || 1, o = rnd(.12, .27); return { m: mat4(e[12] + ux / ul * o + rnd(-.05, .05), e[13] + uy / ul * o + rnd(-.05, .03), e[14] + uz / ul * o + rnd(-.05, .05), rnd(0, 6), rnd(0, 6), rnd(0, 6), k * rnd(.75, 1.25)), c: null }; }), dot = (x, y, z, r) => { const g = new THREE.IcosahedronGeometry(r, 1).translate(x, y, z); g.deleteAttribute('uv'); return g; };
          const fruit = mergeGeometries([dot(0, 0, 0, .5), dot(.75, .1, .2, .46), dot(.2, -.2, .75, .48), dot(-.5, .25, .5, .42)]), red = pick(900, .027); for (const b of red) b.c = C(M() < .62 ? '#8a1838' : M() < .7 ? '#c8283a' : '#3a1238'); W.berryM = instanced(fruit, patch(new THREE.MeshStandardMaterial({ roughness: .28 }), { vertDecl: GAP, vert: 'transformed*=bushGap(instanceMatrix[3].xyz);' /* they step aside together with the leaves they hang on */ }), red, scene, { layer: 1, cut: true, small: true, low: smoother(fruit, 6), px: 16 });
          const petal = mergeGeometries([0, 1, 2, 3, 4].map(i => { const g = new THREE.CircleGeometry(.42, 6).translate(.48, 0, 0).rotateZ(i * 1.257); g.deleteAttribute('uv'); return g; })), white = pick(800, .034); for (const b of white) b.c = C(M() < .75 ? '#ffffff' : '#f6d9e2'); W.blossomM = instanced(petal, patch(new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide }), { flat: true, vertDecl: GAP, vert: 'transformed*=bushGap(instanceMatrix[3].xyz);' }), white, scene, { layer: 1, cut: true, small: true }); W.blossomM.visible = false;
          const far = l.slice().sort((a, b) => hyp(b.x - q.x, b.z - q.z) - hyp(a.x - q.x, a.z - q.z)), home = []; for (const b of far) if (home.length < 3 && home.every(o => hyp(o.x - b.x, o.z - b.z) > 3)) home.push(b); W.places.push({ kind: 'berry', x: q.x, z: q.z, r: 4.6, bushes: l, shelter: home, nest: far.slice(0, 5), perch: far.slice(0, 6).map(top) });
        } }


      // -- the wildflower patch: the flowers themselves grow in butterfly.js, with the other plants
      { const q = site(5, (x, z) => W.solids.filter(o => hyp(o.x - x, o.z - z) < o.r + 4.5).length < 3 && bare(x, z) < .4 && {}); if (q) { const side = [bushAt(q, 5.2, 7, rnd(.9, 1.4)), bushAt(q, 5.2, 7, rnd(.8, 1.2))].filter(Boolean); W.places.push({ kind: 'flowers', x: q.x, z: q.z, r: 5.4, shelter: side, perch: side.map(top) }); } }
      W.open = W.open.filter(([x, z]) => W.places.every(q => hyp(q.x - x, q.z - z) > (q.kind === 'seep' ? 3 : q.kind === 'log' ? 6.5 : 0)));
    }
    stems.forEach((l, i) => l.length && instanced(stemsG[i], bark, l, scene, { cast: true, low: stemsLow[i], px: 190 })); W.bushes = stems.flat().length;
    { // Close to you the leaves of a bush fade away. So the birds in it need real wood: a middle stem up to the top seat, a fork under the nest (layNest in bird.js puts it there), and three side twigs for the night, on the sides away from the nest.
      const P = (x, y, z) => new THREE.Vector3(x, y, z), na = Math.atan2(.05, .12), turns = [2, 3.14, 4.3].map(t => na + t), seatOf = (rs, f) => mergeGeometries([wood([P(.01, -.42, -.01), P(.016, -.25, .006), P(-.016, -.09, .002), P(0, -.007, 0), P(.05, .008, -.012)], .011, .005, rs, f), wood([P(.012, -.24, .003), P(.06, -.165, .025), P(.1, -.1, .042), P(.12, -.058, .05)], .008, .005, rs, f),
        ...[.6, 2.7, 4.8].map(t => { const c = Math.cos(t), s = Math.sin(t); return wood([P(.1, -.1, .042), P(.12 + c * .045, -.07, .05 + s * .045), P(.12 + c * .068, -.02, .05 + s * .068)], .005, .002, rs, f); }), ...turns.map(t => { const c = Math.cos(t), s = Math.sin(t); return wood([P(.008, -.31, 0), P(c * .075, -.205, s * .075), P(c * .16, -.166, s * .16), P(c * .25, -.15, s * .25)], .008, .003, rs, f); })]);
      const stem = (rs, f) => wood([P(0, 0, 0), P(.05, .35, .02), P(-.03, .7, .03), P(0, 1, 0)], .016, .011, rs, f), l = W.solids.filter(s => s.bush && !s.den), tall = [], tops = [];
      for (const s of l) { const g = landH(s.x, s.z) - .03, L = s.crown - .4 - g; s.beds = turns.map(t => ({ x: s.x + Math.cos(t) * .16, y: s.crown - .16, z: s.z + Math.sin(t) * .16 })); tops.push({ m: mat4(s.x, s.crown, s.z, 0, 0, 0, 1, 1, 1) }); if (L > .02) tall.push({ m: mat4(s.x + .01, g, s.z - .01, 0, 0, 0, 1, L, 1) }); }
      instanced(seatOf(5, 3), bark, tops, scene, { cast: true, low: seatOf(3, 1), px: 190 }); instanced(stem(5, 3), bark, tall, scene, { cast: true, low: stem(3, 1), px: 190 });
    }
    { const q = mergeGeometries([new THREE.PlaneGeometry(1, 1), new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2)]), n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); instanced(q, bushM, leaves, scene, { cast: true, layer: 1 }).customDepthMaterial = leafDepth(bushT, .3); }

    // fallen limbs: crooked, forked, bare of leaves, lying along the slope
    const limbP = [], limbLow = [], limbG = [0, 1, 2, 3].map(() => { const parts = [], low = [], P = []; let y = 0, z = 0; for (let i = 0; i <= 6; i++) { P.push(new THREE.Vector3(i / 6, y, z)); y = Math.max(0, y + b(-.03, .035)); z += b(-.07, .07); } parts.push(wood(P, .03, .009, 8)); low.push(wood(P, .03, .009, 4, 1)); limbP.push([P, parts[0]]);
      for (let i = 0; i < 6; i++) { const s = P[1 + Math.floor(r() * 5)], sd = r() < .5 ? -1 : 1, l = b(.16, .42), d = new THREE.Vector3(b(.45, .9), b(.02, .5), sd * b(.4, .9)).normalize(), m = s.clone().addScaledVector(d, l * .5), e = s.clone().addScaledVector(d, l).add(new THREE.Vector3(b(-.04, .08), b(-.05, .04), b(-.05, .05))); m.y = Math.max(.005, m.y); e.y = Math.max(.005, e.y); parts.push(wood([s, m, e], .014, .004, 6)); low.push(wood([s, m, e], .015, .005, 3, 1)); for (let k = 0; k < 2; k++) { const q = (k ? m : e).clone(), d2 = d.clone().add(new THREE.Vector3(b(-.5, .5), b(-.2, .4), b(-.5, .5))).normalize(), e2 = q.clone().addScaledVector(d2, l * b(.25, .5)); e2.y = Math.max(.004, e2.y); parts.push(wood([q, q.clone().lerp(e2, .5), e2], .006, .002, 4)); low.push(wood([q, q.clone().lerp(e2, .5), e2], .008, .003, 3, .5)); } } limbLow.push(mergeGeometries(low)); return mergeGeometries(parts); });
    W.boughs = []; const limbs = [[], [], [], []], X = new THREE.Vector3(), Y = new THREE.Vector3(), Zv = new THREE.Vector3(); let placed = 0;
    used.length = 0; for (let i = 0; i < 120; i++) { const at = find(.25); if (!at) continue; const l = b(.9, 1.6) * (r() < .35 ? 2.5 : 1), a = r() * 6.3, x1 = at[0] + Math.cos(a) * l, z1 = at[1] + Math.sin(a) * l; if (shoreDist(x1, z1) < .4) continue; const y0 = landH(...at), y1 = landH(x1, z1), mid = landH((at[0] + x1) / 2, (at[1] + z1) / 2); X.set(x1 - at[0], y1 - y0, z1 - at[1]).normalize(); Zv.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Zv, X); const m = new THREE.Matrix4().makeBasis(X, Y, Zv), k = b(.7, 1.15); m.scale(S.set(l, l, l)); m.setPosition(at[0], y0 + l * .022 + Math.max(0, mid - (y0 + y1) / 2), at[1]); { const p0 = V.copy(limbP[i % 4][0][0]).applyMatrix4(m).clone(), p1 = V.copy(limbP[i % 4][0][6]).applyMatrix4(m).clone(); W.boughs.push({ a: p0, b: p1, l, top: Math.max(p0.y, p1.y) + l * .1 }); } /* the film keeps these out of its pictures */ limbs[i % 4].push({ m, c: new THREE.Color(k, k * .97, k * .92) }); { const [P, main] = limbP[i % 4]; if (l > 2) W.hard.add(main, m, false, true); for (const u of [1, 3, 5]) { const g = l * lerp(.03, .009, u / 6); if (g < .008) continue; const c = V.copy(P[u]).applyMatrix4(m), x = c.x, z = c.z, y = topAt(main, m, x, z); if (y > landH(x, z) + .02) W.hops.push({ x, y, z, g }); } } placed++; }
    limbs.forEach((l, i) => l.length && instanced(limbG[i], bark, l, scene, { cast: true, low: limbLow[i], px: 230 })); W.limbs = placed;
    for (let i = 0; i < 13; i++) { const at = find(.9, (x, z) => shoreDist(x, z) > 2.5); if (!at) continue; const l = b(1.4, 3.2), rad = b(.11, .24), a = r() * 6.3, ex = Math.cos(a) * l / 2, ez = -Math.sin(a) * l / 2; log(at[0], (landH(at[0] + ex, at[1] + ez) + landH(at[0] - ex, at[1] - ez)) / 2 + rad * .72, at[1], rad, l, a, Math.atan((landH(at[0] + ex, at[1] + ez) - landH(at[0] - ex, at[1] - ez)) / l)); for (const t of [-.36, -.12, .12, .36]) W.solids.push({ x: at[0] + ex * 2 * t, z: at[1] + ez * 2 * t, r: rad, top: landH(...at) + rad * 1.5 }); }
    // small dead-wood litter: sticks, bark chips, old leaves
    const strew = () => { const [x, z] = any(); return [x + b(-.4, .4), z + b(-.4, .4)]; }, sticks = [], bits = [], old = []; for (let i = 0; i < 2400; i++) { const [x, z] = strew(), l = .04 * Math.pow(16, r()); sticks.push({ m: mat4(x, landH(x, z) + .005 + l * .006, z, Math.PI / 2 + b(-.1, .1), 0, r() * 6.3, l * .011 + .001, l, l * .011 + .001), c: C('#75614a').multiplyScalar(b(.55, 1.25)) }); }
    for (let i = 0; i < 2600; i++) { const [x, z] = strew(), w = b(.01, .05); bits.push({ m: mat4(x, landH(x, z) + .003, z, b(-.2, .2), r() * 6.3, b(-.2, .2), w * b(1, 2.6), w * .16, w), c: C('#5d4935').multiplyScalar(b(.6, 1.3)) }); }
    for (let i = 0; i < 5200; i++) { const [x, z] = strew(); old.push({ m: mat4(x, landH(x, z) + .005, z, b(-.25, .25), r() * 6.3, b(-.25, .25), b(.04, .1)), c: lc[i % 5].clone().multiplyScalar(b(.45, .95)) }); }
    const litter = patch(new THREE.MeshStandardMaterial({ roughness: .95 })); instanced(new THREE.CylinderGeometry(.5, 1, 1, 6), litter, sticks, scene, { layer: 1, small: true }); instanced(new THREE.BoxGeometry(1, 1, 1), litter, bits, scene, { layer: 1, small: true }); instanced(lg, patch(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), { flat: true }), old, scene, { layer: 1, small: true });
    // the boulder pile: a second gathering place, far side of the pond, between three old trees. [x, z, size] measured from its middle; what lies on top rests on what is below
    {
      const P = W.pile = { x: -30.7, z: -22.3, r: 8 }, q = rng(4242), c = (lo, hi) => lo + q() * (hi - lo), G = [...boulderG, ...[11, 12, 14, 17].map(s => mkBoulder(s))], Low = [...boulderLow, ...[11, 12, 14, 17].map(s => mkBoulder(s, 5))], list = G.map(() => []), small = [];
      const rock = (dx, dz, s, sit, calm) => {
        if (Math.hypot(dx + 5.34, dz - .58) < .06) { dx = -6.1; dz = 1.75; } // this one lay in the doorway of the covered den
        const x = P.x + dx, z = P.z + dz; let y = landH(x, z) + s * c(.1, .3); if (sit) { let t = 0; for (const [i, j] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) t += W.climb(x + i * s, z + j * s) / 5; y = t + s * sit; }
        const vi = Math.floor(q() * G.length), k = c(.76, 1.1), tilt = calm ? .16 : 1.1, m = mat4(x, y, z, c(-tilt, tilt), q() * 6.3, c(-tilt, tilt), s * c(.9, 1.2), s * c(.62, 1.05), s * c(.8, 1.1)), it = { m, c: new THREE.Color(k, k * c(.95, .99), k * c(.86, .96)) }; if (s < .42) { small.push(it); if (s < .28) return; } else list[vi].push(it);
        W.hard.add(s < .42 ? rockLow : Low[vi], m, true); const { n, ext, h, top } = topOf(s < .42 ? rockG : G[vi], m, x, z);         const rk = { x, z, r: s * .84, top: top - s * .12, rock: true, n, ext, h }; W.solids.push(rk); W.rocks.push(rk);
      };
      rock(-.7, -.3, 3.5, 0, true); for (const [x, z, s] of [[3.3, 1.5, 2.5], [-3.9, 2.3, 1.75], [1.6, -3.6, 1.95], [-3.6, -3.1, 1.2], [.4, 3.6, 1.45], [4.4, -1.8, 1.1], [-5.3, -.6, .95], [2.6, 4.1, .8], [-1.4, -4.4, .85]]) rock(x, z, s, 0, s > 1.5);
      for (const [x, z, s] of [[1.5, .7, 1.6], [-2.4, 1.2, 1.05], [.9, -1.9, 1.25], [-.6, .5, .95], [3.5, .5, .7], [-2.3, -1.9, .8]]) rock(x, z, s, s > 1.1 ? .3 : .02);
      for (let i = 0; i < 22; i++) { // smaller ones have rolled into the gaps: of many spots, the deepest pocket wins
        const s = .16 + .5 * Math.pow(q(), 1.8); let best = null, bs = -9; for (let k = 0; k < 60; k++) { const t = q() * 6.283, d = 1 + 4 * Math.sqrt(q()), x = P.x + Math.cos(t) * d, z = P.z + Math.sin(t) * d, y = W.climb(x, z), g = s * 1.3; let rim = 0, low = 9; for (let e = 0; e < 8; e++) { const h = W.climb(x + Math.cos(e * .785) * g, z + Math.sin(e * .785) * g) - y; rim += Math.min(h, 1) / 8; low = Math.min(low, h); } const v = rim + Math.min(0, low) * 1.6 - (y - landH(x, z)) * .05; if (v > bs) { bs = v; best = [x - P.x, z - P.z]; } } rock(best[0], best[1], s, -.05);
      }
      for (let i = 0; i < 52; i++) { const t = q() * 6.283, d = 4.6 + 6.5 * Math.pow(q(), 1.6); rock(Math.cos(t) * d, Math.sin(t) * d, .09 + .95 * Math.pow(q(), 3.4), 0); } // and those that rolled away
      // THE COVERED DEN: a hollow against the biggest boulder, roofed over by a few more. They hang above the floor, so they are not in W.rocks: animals walk in under them, only the camera and whoever flies must stay out. [toward +z, away from the big boulder, up, size x y z, tilt, turn, tilt, shape]
      const den = { x: DEN[0], z: DEN[1] }, gy = landH(den.x, den.z); W.roofs = [];
      for (const [s, f, u, sx, sy, sz, rx, ry, rz, vi] of ROOF) { const x = den.x - f, z = den.z + s, m = mat4(x, gy + u, z, rx, ry, rz, sx, sy, sz); list[vi].push({ m, c: new THREE.Color(.95, .92, .86) }); W.hard.add(Low[vi], m, true); W.roofs.push({ x, z, r: Math.min(sx, sz) * .8, lo: gy + u - sy * .7, hi: gy + u + sy * .7 }); }
      list.forEach((l, i) => l.length && instanced(G[i], rockM, l, scene, { cast: true, low: Low[i], px: 210 })); instanced(rockG, rockM, small, scene, { cast: true, low: rockTiny, px: 60 });
      for (const [x, z, H, seed] of [[-11.5, -2.5, 24, 71], [10.5, -9.5, 22.5, 82], [-3, 13, 20, 104]]) tree(P.x + x, P.z + z, H, seed);
      W.open = W.open.filter(([x, z]) => Math.hypot(x - P.x, z - P.z) > 7.5);
      // cracks at the foot of the pile where a small animal can slip in
      const dens = []; for (let i = 0; i < 4000 && dens.length < 3; i++) { const t = q() * 6.283, d = 3.5 + 3 * q(), x = P.x + Math.cos(t) * d, z = P.z + Math.sin(t) * d, gap = W.rocks.map(k => [Math.hypot(k.x - x, k.z - z) - k.r, k.r]); if (gap.every(g => g[0] > .2) && gap.filter(g => g[0] < .9 && g[1] > .6).length > 1 && dens.every(e => Math.hypot(e.x - x, e.z - z) > 3)) dens.push({ x, z, r: .45, top: -99, crown: landH(x, z) + .5, bush: true, den: true }); }
      W.solids.push(...dens); const big = W.rocks.filter(k => Math.hypot(k.x - P.x, k.z - P.z) < 6 && k.r > .75); W.places.push({ kind: 'pile', x: P.x, z: P.z, r: 6.5, shelter: dens, rocks: big, perch: big.slice(0, 5).map(k => ({ x: k.x, y: W.climb(k.x, k.z) + .005, z: k.z })) });
    }
  }

  const gr = rng(77), clear = (x, z) => !W.gap?.(x, z) && !W.places.some(q => q.noGrass?.(x, z)) && W.solids.every(s => Math.hypot(x - s.x, z - s.z) > s.r * .85) && W.stumps.every(s => Math.hypot(x - s.x, z - s.z) > s.r * 1.25) && W.trees.every(s => Math.hypot(x - s.x, z - s.z) > s.r * 1.1);
  const DK = '#33401a', SC = '#38461c', GL = '#93a04a', GS = '#7f9140';
  const grassM = (sway, inn, out) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: 0x1c2606, emissiveIntensity: .5 }), { sway, flat: true, frag: 'diffuseColor.rgb*=uGrassT;', vert: `{ transformed.y*=uGrassH; float q=distance(instanceMatrix[3].xyz,uEye); transformed*=${inn ? `smoothstep(${inn[0].toFixed(1)},${inn[1].toFixed(1)},q)` : '1.'}*${out ? `(1.-smoothstep(${out[0].toFixed(1)},${out[1].toFixed(1)},q))` : '1.'}; }` });
  const LV = [
    { cell: 2.3, rad: 4.6, per: 125, g: [blades(9, .13, .4, 1.05, .0024, .9, 5, DK, GL, gr), blades(13, .11, .04, .17, .0016, 1, 3, SC, GS, gr)], m: [[.1, 0, [3.4, 4.5]], [.7, 0, [3.4, 4.5]]] },
    { cell: 8, rad: 20.5, per: 9, g: [blades(13, .3, .45, 1.1, .0055, .9, 3, DK, GL, gr), blades(16, .32, .05, .2, .005, 1, 2, SC, GS, gr)], m: [[.1, [3.2, 4.4], [17, 20]], [.6, [3.2, 4.4], [17, 20]]] },
    { cell: 15, rad: 47, per: 1.3, g: [blades(16, .85, .5, 1.15, .017, .9, 1, DK, GL, gr), blades(16, .85, .06, .24, .019, 1, 1, SC, GS, gr)], m: [[.08, [16.5, 20], [41, 46]], [.3, [16.5, 20], [41, 46]]] },
    { cell: 42, rad: 130, per: .62, g: [blades(12, 1.2, .5, 1.15, .036, .9, 1, DK, GL, rng(5)), blades(11, 1.2, .06, .26, .042, 1, 1, SC, GS, rng(6))], m: [[.08, [40, 45], 0], [.3, [40, 45], 0]] },
  ];
  const grassG = new THREE.Group(); scene.add(grassG); W.grass = grassG;
  for (const l of LV) { l.m = l.m.map(a => grassM(...a)); l.cap = Math.ceil(l.cell * l.cell * l.per); l.live = new Map(); l.free = []; l.key = ''; l.queue = []; }
  const gcol = new THREE.Color();
  const fillCell = (l, cx, cz) => {
    const c = l.free.pop() || l.g.map((g, i) => { const m = new THREE.InstancedMesh(g, l.m[i], l.cap); m.layers.set(1); m.receiveShadow = true; m.setColorAt(0, gcol); m.boundingSphere = new THREE.Sphere(); grassG.add(m); return m; });
    const r = rng(cx * 7349 + cz * 9151 + l.cell * 31), n = [0, 0], x0 = cx * l.cell, z0 = cz * l.cell;
    for (let i = 0; i < l.cap; i++) {
      const x = x0 + r() * l.cell, z = z0 + r() * l.cell, a = r(), b = r(), q = r(), e = r(), d = shoreDist(x, z); if (d < .12 || Math.hypot(x, z) > 84 || a < bare(x, z) * 1.1 || a < denFloor(x, z) * 1.1 || !clear(x, z)) continue;
      const k = b < longGrass(x, z) * .55 ? 0 : 1, s = (k ? .8 + q * .8 : .7 + q * .5) * Math.min(1, .5 + d), t = .75 + e * .45; c[k].setMatrixAt(n[k], mat4(x, landH(x, z) - .004, z, (q - .5) * .15, a * 63, (e - .5) * .15, s, s * (.75 + e * .4), s)); c[k].setColorAt(n[k]++, gcol.setRGB(t * (.95 + q * .35), t, t * .85));
    }
    const mx = x0 + l.cell / 2, mz = z0 + l.cell / 2; c.forEach((m, k) => { m.full = n[k]; m.count = Math.ceil(n[k] * LOD.grass); m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; m.boundingSphere.center.set(mx, landH(mx, mz) + .4, mz); m.boundingSphere.radius = l.cell * .75 + 1.2; }); return c;
  };
  W.setGrass = () => { for (const m of grassG.children) m.count = Math.ceil((m.full || 0) * LOD.grass); };
  W.growGrass = (p, budget) => {
    const h = Math.max(0, p.y - Math.max(0, landH(p.x, p.z))), t0 = performance.now();
    for (const l of LV) {
      const rad = h > l.rad ? 0 : l.rad, ix = Math.floor(p.x / l.cell * 2), iz = Math.floor(p.z / l.cell * 2), key = l.rad > 99 ? 'all' : ix + '_' + iz + (rad ? '' : 'x');
      if (key !== l.key) { l.key = key; const want = new Map(), c = l.cell, ox = l.rad > 99 ? 0 : p.x, oz = l.rad > 99 ? 0 : p.z, R2 = l.rad > 99 ? 84 : rad; if (rad) for (let i = Math.floor((ox - R2) / c); i <= (ox + R2) / c; i++) for (let j = Math.floor((oz - R2) / c); j <= (oz + R2) / c; j++) { const dx = Math.max(i * c - ox, 0, ox - (i + 1) * c), dz = Math.max(j * c - oz, 0, oz - (j + 1) * c), d = Math.hypot(dx, dz); if (d < R2) want.set(i + '_' + j, [i, j, d]); }
        for (const [k, v] of l.live) if (!want.has(k)) { v.forEach(m => { m.visible = false; }); l.free.push(v); l.live.delete(k); } l.queue = [...want].filter(([k]) => !l.live.has(k)).sort((a, b) => a[1][2] - b[1][2]); }
      while (l.queue.length && performance.now() - t0 < budget) { const [k, [i, j]] = l.queue.shift(); l.live.set(k, fillCell(l, i, j)); }
    }
  };

  // reeds / cattails at the water's edge
  {
    const stalk = paint(new THREE.CylinderGeometry(.045, .07, 8, 6, 5).translate(0, 4, 0), (c, x, y) => c.set('#5d6e30').multiplyScalar(.6 + y * .07));
    const head = paint(new THREE.CapsuleGeometry(.065, .9, 3, 8).translate(0, 8, 0), c => c.set('#4e2e18')), tip = paint(new THREE.CylinderGeometry(.012, .03, .8, 5).translate(0, 8.9, 0), c => c.set('#8a7a48'));
    const lv = blades(8, .22, 5, 9, .035, .4, 6, '#3b4a1e', '#8c9a4a', gr), g = mergeGeometries([stalk, head, tip, lv].map(q => { const n = q.index ? q.toNonIndexed() : q; return n; }));
    const items = [];
    for (let c = 0; c < 26; c++) { const a = c / 26 * 6.283 + rr(-.1, .1); for (let i = 0; i < 15; i++) { const b = a + rr(-.06, .06), r = shoreR(b) + rr(-1.5, .25), x = Math.cos(b) * r, z = Math.sin(b) * r, y = landH(x, z), s = rr(.17, .26); const rx = rr(-.06, .06), rz = rr(-.06, .06); items.push({ m: mat4(x, y - .02, z, rx, R() * 6.3, rz, s), c: new THREE.Color().setScalar(rr(.8, 1.15)) }); if (y < -.04) { const up = new THREE.Vector3(0, 1, 0).transformDirection(items[items.length - 1].m); W.reeds.push({ x, z, base: y, top: y + 8.6 * s, lx: up.x / up.y, lz: up.z / up.y, r: .055 * s }); }; } }
    // thickets of cattails on the bank, each with a hollow in the middle where a duck can nest, open towards the water
    W.thickets = []; { const q = rng(88), b = (lo, hi) => lo + (hi - lo) * q(), M = Math.atan2(COVES.reduce((s, a) => s + Math.sin(a), 0), COVES.reduce((s, a) => s + Math.cos(a), 0));
      for (let i = 0; i < 900 && W.thickets.length < 6; i++) { const a = i < 500 ? M + b(-1.3, 1.3) : b(0, 6.283), r = shoreR(a) + b(.45, .8), x = Math.cos(a) * r, z = Math.sin(a) * r; if (landH(x, z) < .05 || W.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .55) || W.thickets.some(t => Math.hypot(t.x - x, t.z - z) < 3)) continue; W.thickets.push({ x, z });
        for (let n = 0; n < 48; n++) { const w = b(0, 6.283), d = b(.32, .72); if (Math.cos(w - a - Math.PI) > .86) continue; const cx = x + Math.cos(w) * d, cz = z + Math.sin(w) * d, y = landH(cx, cz); items.push({ m: mat4(cx, y - .02, cz, b(-.06, .06), q() * 6.3, b(-.06, .06), b(.13, .22)), c: new THREE.Color().setScalar(b(.8, 1.15)) }); } } }
    const small = mergeGeometries([paint(new THREE.CylinderGeometry(.045, .07, 8, 3, 1, true).translate(0, 4, 0), (c, x, y) => c.set('#5d6e30').multiplyScalar(.6 + y * .07)), paint(new THREE.CylinderGeometry(.06, .06, 1, 4, 1).translate(0, 8, 0), c => c.set('#4e2e18')), blades(7, .22, 5, 9, .045, .4, 2, '#3b4a1e', '#8c9a4a', rng(31))].map(q => q.index ? q.toNonIndexed() : q));
    instanced(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), { sway: .0022, flat: true, frag: 'diffuseColor.rgb*=uReedT; diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.4,.5,.1))*vec3(1.75,1.25,.62),uFall*.8);' }), items, scene, { cast: true, low: small, px: 330 });
  }

  // lily pads
  {
    const g = new THREE.CircleGeometry(1, 40, .16, 6.283 - .32).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, r > .9 ? .035 : 0); }
    const t = canvas(256, 256, q => { const a = q.createRadialGradient(128, 128, 5, 128, 128, 128); a.addColorStop(0, '#9db457'); a.addColorStop(.15, '#5f8534'); a.addColorStop(.9, '#4b7029'); a.addColorStop(1, '#7a5a30'); q.fillStyle = a; q.fillRect(0, 0, 256, 256); q.strokeStyle = 'rgba(170,195,105,.55)'; for (let i = 0; i < 22; i++) { const k = i / 22 * 6.283; q.lineWidth = 1.6; q.beginPath(); q.moveTo(128, 128); q.quadraticCurveTo(128 + Math.cos(k) * 70, 128 + Math.sin(k) * 70, 128 + Math.cos(k + .07) * 126, 128 + Math.sin(k + .07) * 126); q.stroke(); } });
    const items = [];
    for (let c = 0; c < 13; c++) { const a = c < 6 ? COVES[c % 4] + rr(-.25, .25) : R() * 6.283, r = shoreR(a) - rr(1.6, 4.2); for (let i = 0; i < 34; i++) { const q = R() * 6.283, w = Math.sqrt(R()) * 1.15, x = Math.cos(a) * r + Math.cos(q) * w, z = Math.sin(a) * r + Math.sin(q) * w, s = rr(.07, .16); if (landH(x, z) > -.12 || W.lilies.some(l => Math.hypot(l.x - x, l.z - z) < (l.r + s) * .92)) continue; W.lilies.push({ x, z, r: s }); W.perches.push({ x, z, r: s * .4 }); items.push({ m: mat4(x, .004, z, 0, R() * 6.3, 0, s), c: new THREE.Color().setScalar(rr(.8, 1.15)) }); } }
    const LV2 = { vert: '{ float k=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5); transformed*=smoothstep(k*.8,k*.8+.2,uLily); }', frag: 'diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.5))*vec3(1.7,1.15,.35),uFall*.6);' };
    W.lilyMeshes.push(instanced(g, patch(new THREE.MeshPhysicalMaterial({ map: t, side: THREE.DoubleSide, roughness: .45, clearcoat: .4, clearcoatRoughness: .35 }), LV2), items, scene, { cast: true }));
    const stems = W.lilies.map(l => { const b = landH(l.x, l.z); return { m: mat4(l.x, b / 2, l.z, 0, 0, 0, .003, -b, .003) }; });
    W.lilyMeshes.push(instanced(new THREE.CylinderGeometry(1, 1, 1, 6), patch(new THREE.MeshStandardMaterial({ color: 0x6b7a3a })), stems, scene, { layer: 1 }));
    const petals = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 9; i++) { const q = new THREE.SphereGeometry(.5, 8, 6).scale(.32, .07, 1).translate(0, 0, .42).rotateX(-.35 - l * .38).rotateY(i / 9 * 6.283 + l * .3).scale(1 - l * .2, 1, 1 - l * .2); petals.push(paint(q, (c, x, y, z) => c.set('#f3d3e2').lerp(C('#ffffff'), Math.hypot(x, z)))); }
    petals.push(paint(new THREE.SphereGeometry(.2, 10, 8).translate(0, .15, 0), c => c.set('#e8b530')));
    instanced(mergeGeometries(petals), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), { vert: 'transformed*=smoothstep(.82,1.,uLily)*(1.-uFall);' }), W.lilies.filter((_, i) => i % 11 === 1).map(l => ({ m: mat4(l.x + l.r * .85, .012, l.z + l.r * .6, 0, 0, 0, .062) })), scene, { cast: true });
  }

  // underwater weed and algae (tadpole food)
  {
    const g = blades(12, .16, .35, 1, .004, .55, 8, '#1f3314', '#6b8a35', gr), it = [];
    for (let i = 0; i < 1900; i++) { const c = Math.floor(R() * 60), a = c * 2.4 + rr(-.05, .05), r = shoreR(a) - .9 - ((c * 7) % 60) / 60 * 7, x = Math.cos(a) * r + rr(-.6, .6), z = Math.sin(a) * r + rr(-.6, .6), y = landH(x, z); if (y > -.16) continue; const s = Math.min(rr(.5, 1.4), -y / 1.02); W.weeds.push({ x, z, top: y + s, r: .1 * s + .02 }); it.push({ m: mat4(x, y - .01, z, 0, R() * 6.3, 0, s), c: new THREE.Color().setScalar(rr(.7, 1.3)) }); }
    instanced(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 }), { sway: .06, freq: .7, flat: true }), it, scene, { layer: 1, low: blades(8, .16, .35, 1, .007, .55, 2, '#1f3314', '#6b8a35', rng(32)), px: 420, max: 24 });
    const ag = mergeGeometries([blades(70, .045, .012, .038, .0016, 1.2, 2, '#2f5a12', '#a4d93c', gr)]);
    const n = 300, am = new THREE.InstancedMesh(ag, patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .5, emissive: 0x3d6a10, emissiveIntensity: .6 }), { sway: 1.6, freq: 1.1, flat: true }), n);
    am.frustumCulled = false; am.layers.set(1); scene.add(am); W.algaeMesh = am; W.algaeFar = blades(24, .045, .014, .038, .0034, 1.2, 1, '#2f5a12', '#a4d93c', rng(33));
    while (W.algae.length < n) { const a = R() < .78 ? COVES[W.algae.length % 4] + rr(-.2, .2) : R() * 6.283, r = shoreR(a) - rr(.6, 3), x = Math.cos(a) * r, z = Math.sin(a) * r; W.algae.push({ x, z, y: landH(x, z), amt: R() * .6 + .4, ry: R() * 6, shown: -1 }); }
  }

  // ---------- water ----------
  {
    scene.updateMatrixWorld(true); const sets = new Map([[bark, []], [ringM, []]]), gone = [], keep = new Set(W.trees.map(t => t.wood));
    scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || keep.has(o)) return; const ms = [].concat(o.material); if (!ms.every(m => sets.has(m))) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      const parts = Array.isArray(o.material) ? o.geometry.groups.map(q => [q.start, q.count, ms[q.materialIndex]]) : [[0, g.attributes.position.count, ms[0]]];
      for (const [a, n, m] of parts) { const h = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const t = g.attributes[k]; h.setAttribute(k, new THREE.BufferAttribute(t.array.slice(a * t.itemSize, (a + n) * t.itemSize), t.itemSize)); } sets.get(m).push(h); } gone.push(o); });
    for (const o of gone) { const p = o.parent; p.remove(o); if (p !== scene && !p.children.length) p.removeFromParent(); } for (const [m, l] of sets) if (l.length) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; scene.add(o); }
  }
  const size = 30, wg = new THREE.PlaneGeometry(size, size, 150, 150), wp = wg.attributes.position, dep = new Float32Array(wp.count);
  for (let i = 0; i < wp.count; i++) dep[i] = Math.max(0, -landH(wp.getX(i), -wp.getY(i)));
  wg.setAttribute('aDep', new THREE.BufferAttribute(dep, 1));
  const NRM = `uniform float uRain,uWind,uIce,uLit,uSnow; uniform vec3 uSunC,uAmb; uniform sampler2D uNoise;
  vec2 drops(vec2 p){ vec2 o=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(i==0?7.:11.)+float(i)*3.7, c=floor(q), f=fract(q)-.5; float r=fract(sin(dot(c,vec2(127.1,311.7)))*43758.5), t=fract(uTime*(1.1+r*.7)+r*9.); vec2 e=f-(vec2(fract(r*17.),fract(r*53.))-.5)*.4; float l=length(e), w=sin((l-t*.55)*46.)*smoothstep(.12,0.,abs(l-t*.55))*(1.-t); o+=e/max(l,.01)*w*step(r,uRain*.95); } return o; }
  vec3 wn(vec2 p){ vec3 a=texture2D(uNorm,p*.16+vec2(uTime*.012,uTime*.008)).xyz*2.-1., b=texture2D(uNorm,p.yx*.7-vec2(uTime*.03,-uTime*.02)).xyz*2.-1., c=texture2D(uNorm,p*2.3+vec2(-uTime*.05,uTime*.04)).xyz*2.-1.; vec2 q=(a.xy*.9+b.xy*.7+c.xy*.35)*(.1+.15*uWind); if(uRain>.02) q+=drops(p)*.5; return normalize(vec3(q*(1.-uIce),1.)).xzy; }`;
  const water = new Reflector(wg, {
    textureWidth: Math.min(640, innerWidth), textureHeight: Math.min(400, innerHeight), clipBias: .0005, multisample: 0,
    shader: {
      name: 'pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uNorm: { value: null }, uSun: { value: new THREE.Vector3() }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 } },
      vertexShader: `attribute float aDep; uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; varying float vD; void main(){ vD=aDep; vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `${MISTFN} uniform sampler2D tDiffuse,uNorm; uniform float uTime,uFogD;  uniform vec3 uSun,uFogC; varying vec4 vU; varying vec3 vW; varying float vD; ${NRM}
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec3 n=wn(vW.xz); n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(8.,40.,dist)*.6));
        vec2 uv=vU.xy/vU.w+n.xz*.09; vec3 refl=min(texture2D(tDiffuse,uv).rgb,vec3(1.5));
        float F=.02+.98*pow(1.-max(dot(n,V),0.),5.); float a=1.-exp(-vD*1.15/max(V.y,.25)); a=min(a,.93);
        vec3 body=vec3(.035,.062,.032)*1.5*uLit; float sp=pow(max(dot(reflect(-V,n),uSun),0.),500.)*7.;
        float al=F+(1.-F)*a; vec3 c=(refl*F+body*(1.-F)*a)/max(al,.001)+uSunC*1.1*sp; al=clamp(al+sp*dot(uSunC,vec3(.4)),0.,1.)*smoothstep(0.,.012,vD);
        if(uIce>.001){ float n1=texture2D(uNoise,vW.xz*.11).r, n2=texture2D(uNoise,vW.xz*.9).r, m=clamp((uIce*1.9-vD*.42-(n1-.5)*.9)*3.,0.,1.); float ck=smoothstep(.012,.0,abs(texture2D(uNoise,vW.xz*.05+.3).r-.5))+smoothstep(.01,.0,abs(texture2D(uNoise,vW.xz*.13).r-.47))*.6; vec3 light=uAmb*.95+uSunC*max(uSun.y,0.)*1.25; vec3 ic=mix(vec3(.2,.33,.4),vec3(.46,.6,.68),n2*.6+n1*.4)+ck*.22; ic=mix(ic,vec3(.8,.85,.93),smoothstep(.42,.62,n1*.65+n2*.35)*uSnow*.92); ic=ic*light+refl*F*.45; c=mix(c,ic,m); al=mix(al,.95*smoothstep(0.,.01,vD),m); }
        gl_FragColor=vec4(c,al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,sRGBTransferOETF(vec4(uFogC,1.)).rgb,uMist>.004?mix(1.-exp(-uFogD*uFogD*dist*dist),mistFog(vW,uFogD),uMist):1.-exp(-uFogD*uFogD*dist*dist));
      }` } });
  water.rotation.x = -Math.PI / 2; water.material.transparent = true; water.material.depthWrite = false; water.renderOrder = 2;
  for (const k of ['uTime', 'uNorm', 'uNoise', 'uSun', 'uFogC', 'uFogD', 'uRain', 'uWind', 'uIce', 'uLit', 'uSnow', 'uSunC', 'uAmb']) water.material.uniforms[k] = U[k]; Object.assign(water.material.uniforms, MIST);
  { const draw = water.onBeforeRender; water.onBeforeRender = function (...a) { if (!W.mirrorOK || frameNo % LOD.mirror === 0) { W.mirrorOK = true; draw.apply(this, a); } }; } // the mirror picture remembers where it was taken from, so an older one still fits
  scene.add(water); W.water = water;

  const under = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D uNorm; uniform float uTime,uFogD; uniform vec3 uSun,uFogC; varying vec3 vW; ${NRM}
      void main(){ vec3 V=vW-cameraPosition; float dist=length(V); V/=dist; vec3 n=wn(vW.xz*1.3); n=normalize(vec3(n.x*1.3,n.y,n.z*1.3)); float c=max(dot(V,n),0.), s=1.33*sqrt(1.-c*c);
        float win=1.-smoothstep(.86,1.04,s); vec3 rf=refract(V,-n,1.33); float g=pow(max(dot(rf,uSun),0.),40.);
        vec3 sky=mix(vec3(.62,.74,.66),vec3(.95,1.02,1.02),win)*uAmb*1.15+uSunC*g*3.; vec3 mir=uFogC*(1.5+n.x*2.4+n.z*1.8);
        vec3 col=mix(mir,sky,win); float al=mix(.96,.42+g*.5,win); float f=1.-exp(-uFogD*uFogD*dist*dist); if(uIce>.001){ float n1=texture2D(uNoise,vW.xz*.11).r, n2=texture2D(uNoise,vW.xz*.9).r; vec3 ic=(mix(vec3(.3,.46,.5),vec3(.62,.78,.82),n2)*(1.-.45*smoothstep(.42,.62,n1*.65+n2*.35)))*(uAmb+uSunC*.5)*.8; col=mix(col,ic,uIce); al=mix(al,.98,uIce); } al=mix(al,1.,f); gl_FragColor=vec4(col,al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,sRGBTransferOETF(vec4(uFogC,1.)).rgb,f);
      }` }));
  under.rotation.x = -Math.PI / 2; under.renderOrder = 2; scene.add(under); W.under = under;

  // light shafts
  const shaftT = canvas(64, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.pow(Math.sin(x / (w - 1) * Math.PI), 2) * Math.pow(1 - y / h, 1.3) * Math.min(1, y / 12), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a * 255; } g.putImageData(d, 0, 0); });
  const shafts = new THREE.Group();
  for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 9, m = new THREE.Mesh(new THREE.PlaneGeometry(rr(.15, .7), 2.5).translate(0, -1.25, 0), new THREE.MeshBasicMaterial({ map: shaftT, color: 0xd8f0b0, transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.set(Math.cos(a) * r, -.008, Math.sin(a) * r); m.userData.p = R() * 9; m.renderOrder = 3; shafts.add(m); }
  scene.add(shafts);

  // drifting specks (silt below, pollen above)
  const N = 700, mp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) mp[i] = R();
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(mp, 3)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, uC: { value: new THREE.Color() }, uA: { value: .5 }, uPx: { value: innerHeight }, uBox: { value: 2 } },
    vertexShader: `uniform float uTime,uPx,uBox; varying float a; void main(){ vec3 o=position*40.; vec3 p=position*uBox+vec3(sin(uTime*.2+o.y)*.03,-uTime*.008+sin(uTime*.3+o.x)*.012,cos(uTime*.17+o.x)*.03); p=mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition; float l=length(p-cameraPosition)/uBox; a=smoothstep(.5,.22,l)*smoothstep(.01,.05,l);
      vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uPx*.001*uBox/-m.z,1.,6.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uC,a*uA*smoothstep(.5,.1,d)); }` }));
  motes.frustumCulled = false; motes.renderOrder = 4; scene.add(motes);

  scene.fog = new THREE.FogExp2(0xffffff, .004);
  const fogWet = C('#4c6640'), fogIce = C('#3f5c63'), o3 = new THREE.Object3D();

  W.setEye = (cam, focus, S, budget = 4) => {
    frameNo++; const wet = cam.position.y < 0; if (wet !== W.wet) W.mirrorOK = false; W.wet = wet; scene.fog.color.copy(wet ? fogWet : W.fogAir); if (wet) scene.fog.color.lerp(fogIce, U.uIce.value * .8).multiplyScalar(W.wetDim * (1 - .3 * U.uIce.value));
    if (wet) scene.fog.color.multiplyScalar(lerp(1, .42, clamp(-cam.position.y / 2.2, 0, 1)));
    scene.fog.density = wet ? .33 : W.airD; U.uFogC.value.copy(scene.fog.color); U.uFogD.value = scene.fog.density; MIST.uMist.value = wet ? 0 : W.mistK || 0;
    water.visible = !wet; under.visible = wet; shafts.visible = wet; sky.position.copy(cam.position);
    motes.material.uniforms.uC.value.set(wet ? '#b9c48a' : '#fff3c4').multiplyScalar(U.uLit.value); motes.material.uniforms.uA.value = wet ? .55 : .3 * U.uSunK.value * (1 - U.uSnow.value); motes.material.uniforms.uBox.value = wet ? 2 : 5;
    U.uEye.value.copy(cam.position); W.groundLod(cam.position); grassG.visible = !wet; if (!wet) W.growGrass(cam.position, budget);
    const D = U.uSun.value, now = performance.now(), dt = Math.min(.1, (now - (W.shT || now)) / 1000), aim = n => { n.d.copy(D); n.x.set(D.z, 0, -D.x).normalize(); n.y.crossVectors(D, n.x); }; W.shT = now;
    const gap = near2[turn].d.angleTo(D); if (!near2[turn].d.lengthSq() || gap > .06) { aim(near2[turn]); fade = -1; } // the time was changed: no fading, just follow
    else if (fade < 0 && gap > .009) { aim(near2[1 - turn]); fade = 0; } else if (fade >= 0 && (fade += dt / 1.5) >= 1) { fade = -1; turn = 1 - turn; }
    const k = fade < 0 ? 0 : fade * fade * (3 - 2 * fade), t = S / 1024, sized = U.uShS.value !== S || !W.shOK; W.shOK = 1; U.uShS.value = S;
    near2.forEach((n, i) => {
      const { l, x, y, d } = n, on = i === turn || fade >= 0, c = l.target.position, snap = a => { const q = focus.dot(a); return Math.round(q / t) * t - q; }; l.intensity = (W.sunP || 0) * (i === turn ? 1 - k : k); const go = on && (frameNo + i) % (fade >= 0 ? 2 : LOD.shadow) === (fade >= 0 ? 0 : i % LOD.shadow) || sized || l.shadow.fresh !== on; l.shadow.fresh = on; l.shadow.autoUpdate = false; if (on && go) l.shadow.needsUpdate = true;
      if (sized) { Object.assign(l.shadow.camera, { left: -S, right: S, top: S, bottom: -S }); l.shadow.camera.updateProjectionMatrix(); l.shadow.normalBias = S * .0014; l.shadow.bias = -S * .000008; } if (!on || !go) return;
      c.copy(focus).addScaledVector(x, snap(x)).addScaledVector(y, snap(y)); l.position.copy(c).addScaledVector(d, 70); if (i === turn) { U.uShC.value.copy(c); U.uShX.value.copy(x); U.uShY.value.copy(y); }
    });
    shafts.children.forEach(m => { m.rotation.set(0, Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z), 0); m.rotateZ(.22); m.material.opacity = W.shaftK * (.05 + .05 * Math.sin(U.uTime.value * .5 + m.userData.p)); });
  };
  W.update = dt => {
    let ch = false;
    W.algae.forEach((a, i) => { a.amt = Math.min(1, a.amt + dt * .022); if (a.shown < 0) { a.shown = a.size = .9 + R() * .4; /* size never changes, so plants cannot pulse */ o3.position.set(a.x, a.y - .002, a.z); o3.rotation.y = a.ry; o3.scale.setScalar(a.size); o3.updateMatrix(); W.algaeMesh.setMatrixAt(i, o3.matrix); ch = true; } });
    if (ch) W.algaeMesh.instanceMatrix.needsUpdate = true;
  };
  // frog resting places on the bank
  for (let i = 0; i < 80; i++) { const a = i < 48 ? COVES[i % 4] + rr(-.2, .2) : R() * 6.283, r = shoreR(a) + rr(.05, .7); W.perches.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: .08, bank: true }); }

  // walkable height; only counts surfaces the animal can step onto from y
  W.ground = (x, z, y) => { let h = landH(x, z); for (const s of W.stumps) if (s.top <= y + .03 && s.top > h && Math.hypot(x - s.x, z - s.z) < s.r) h = s.top; if (h < 0 && U.uIce.value > .6 && y > -.02) return 0; if (h < .004 && y > -.025 && U.uLily.value > .5) for (const l of W.lilies) if (Math.hypot(x - l.x, z - l.z) < l.r) h = .006; return h; };
  // ground for climbers, boulders included
  W.block = (p, climber) => { for (const s of W.trees) push(p, s, 1e9); for (const s of W.stumps) push(p, s, s.top - .03); for (const s of W.solids) if (!((climber === true || climber === 'squirrel') && s.rock) && !((climber === 'mouse' || climber === 'squirrel') && s.bush) && !s.log) push(p, s, s.top); W.logWall?.(p, climber === true || climber === 'squirrel'); if (W.roofs) for (const s of W.roofs) if (p.y > s.lo) push(p, s, s.hi); };
  const push = (p, s, top) => { if (p.y >= top) return; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), r = s.r + .03; if (d < r && d > .0001) { p.x = s.x + dx / d * r; p.z = s.z + dz / d * r; } };
  SCENERY = false;
  return W;
}
