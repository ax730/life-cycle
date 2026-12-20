// The smallmouth bass: traced from a photo. One unit long, nose toward +Z. P(px, py) turns a point in the photo into [height, length].
import * as THREE from 'three';
import { C, clamp, lerp, smooth, fbm, paint } from './world.js';
import { loft, join, mesh, withLocal } from './animals.js';

const P = (x, y) => [(290 - y) / 625, .5 - (x - 100) / 625];
// outline: photo x, top, bottom, half thickness
const OUT = [[100, 309, 313, .008], [101, 300, 321, .026], [108, 293, 328, .036], [122, 284, 335, .043], [150, 264, 350, .051], [200, 236, 367, .06], [250, 207, 379, .07], [300, 186, 386, .077], [345, 176, 388, .078], [400, 174, 385, .074], [450, 181, 375, .064], [500, 197, 356, .049], [540, 216, 338, .036], [580, 239, 326, .023], [612, 251, 323, .0095], [634, 256, 319, .0025], [637, 262, 313, .001]];
const ST = OUT.map(([x, a, b, w]) => { const [t, z] = P(x, a), [u] = P(x, b); return [z, (t + u) / 2, w, (t - u) / 2, (t - u) / 2]; });
const edge = z => { let i = 0; while (i < ST.length - 2 && ST[i + 1][0] > z) i++; const a = ST[i], b = ST[i + 1], k = clamp((a[0] - z) / (a[0] - b[0]), 0, 1); return [lerp(a[1], b[1], k), lerp(a[3], b[3], k)]; };
const gill = (y, z) => Math.hypot((y + .03) * .92, z - .275), GR = .132;
const lip = z => -.026 - (.495 - z) * .56; // the mouth runs back and down to below the eye

// a fin: rays from the base line out to the edge
function fin(base, tip, { cols = 64, rows = 7, sharp, rays = 16, col, rim, dark = .55, x0 = 0, x1 = 0, s = 1 }) {
  const at = (l, u) => { const f = u * (l.length - 1), i = Math.min(l.length - 2, Math.floor(f)), k = f - i, A = l[Math.max(0, i - 1)], B = l[i], D = l[i + 1], E = l[Math.min(l.length - 1, i + 2)]; return [0, 1].map(n => sharp ? lerp(B[n], D[n], k) : .5 * (2 * B[n] + (D[n] - A[n]) * k + (2 * A[n] - 5 * B[n] + 4 * D[n] - E[n]) * k * k + (3 * B[n] - A[n] - 3 * D[n] + E[n]) * k * k * k)); }, pos = [], shade = [], b = base.map(p => P(...p)), t = tip.map(p => P(...p));
  const pt = (i, j) => { const u = i / cols, v = j / rows, p = at(b, u), q = at(t, u); return [[s * lerp(x0, x1, v), lerp(p[0], q[0], v), lerp(p[1], q[1], v)], [u, v]]; };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const [p, q] = pt(i + a, j + c); pos.push(...p); shade.push(q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const A = C(col), B = C(rim);
  return paint(g, (c, x, y, z, i) => { const [u, v] = shade[i], r = .5 + .5 * Math.cos(u * rays * Math.PI * 2); c.copy(A).lerp(B, dark * smooth(.35, 1, v)).multiplyScalar(lerp(1.16, .66, r * smooth(0, .25, v))); });
}
function body() {
  const g = loft(ST, 130, 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = gill(y, z); let k = 1;
    if (z < .33) k += .1 * smooth(GR + .003, GR - .008, d) * smooth(.33, .22, z); // the gill cover stands a little proud
    if (z > .37) { const m = y - lip(z); k -= .2 * smooth(.006, .001, Math.abs(m)) * smooth(.37, .385, z); k += .09 * smooth(.02, .006, Math.abs(m + .001)) * smooth(.37, .4, z); } // lips
    p.setX(i, x * k); }
  g.computeVertexNormals();
  const back = C('#54562a'), side = C('#8f8a44'), low = C('#b0a45c'), pale = C('#e4e1bd'), dark = C('#2b3214');
  return paint(g, (c, x, y, z) => {
    const [m, h] = edge(z), v = (y - m) / Math.max(h, .004), head = smooth(.12, .36, z), n = fbm(z * 34 + 9, y * 40 + 4, 2), n2 = fbm(z * 110 + 3, y * 110 + 7, 2);
    c.copy(low).lerp(side, smooth(-.8, -.25, v)).lerp(back, smooth(.3, .98, v) * .9); c.lerp(pale, smooth(lerp(-.78, -.42, head), lerp(-1, -.86, head), v) * .85); c.multiplyScalar(.82 + .22 * n + .16 * n2);
    c.lerp(dark, .16 * smooth(.45, .8, .5 + .5 * Math.sin(z * 62 + n * 5)) * smooth(-.6, 0, v) * smooth(.2, .1, z)); // faint upright bars
    if (z > .365) { const q = y - lip(z); c.lerp(pale, .4 * smooth(.004, .009, -q) * smooth(.03, .014, -q) * smooth(.38, .4, z)); }
    c.lerp(dark, .75 * smooth(.006, .002, Math.hypot(y - .022, z - .425)) * (Math.abs(x) > .01 ? 1 : 0)); // nostril
  });
}
function eye(s) { // rings painted on one ball: black pupil, thin gold line, red iris, dark rim
  const r = .028, g = new THREE.SphereGeometry(r, 28, 40).rotateZ(Math.PI / 2); g.deleteAttribute('uv'); const red = C('#e0200f'), deep = C('#7c0f08'), gold = C('#f0c469'), black = C('#040404'), rim = C('#3a3d1c');
  return paint(g, (c, x, y, z) => { const q = Math.hypot(y, z); q < .0098 ? c.copy(black) : q < .0125 ? c.copy(gold) : q < .0245 ? c.copy(red).lerp(deep, smooth(.0185, .0245, q)) : c.copy(rim); }).scale(.34, 1, 1).translate(s * .054, .008, .34);
}
let BODY, FINS;
function fins() {
  const O = { col: '#85843f', rim: '#2c341a' }, sb = [], stp = [], TIP = [152, 144, 138, 137, 139, 142, 146, 151, 156, 161];
  TIP.forEach((h, i) => { const x = 340 + i * 12.2, b = 182 + Math.max(0, x - 420) * .12; sb.push([x, b], [x + 6, b]); stp.push([x + 11, h], [x + 13.5, h + 13 - i * .6]); }); // ten spines with the skin dipping between them
  const l = [fin(sb, stp, { ...O, cols: 76, rows: 5, rays: 9.5, sharp: true, dark: .35 }),
    fin([[452, 186], [466, 190], [480, 195], [494, 200], [507, 206], [520, 212], [533, 219], [546, 227], [560, 236]], [[466, 160], [484, 152], [508, 148], [532, 149], [556, 156], [575, 170], [585, 194], [584, 222], [573, 246]], { ...O, rays: 14 }),
    fin([[437, 372], [450, 368], [463, 363], [476, 358], [490, 353], [503, 347], [516, 341], [530, 334]], [[441, 384], [452, 398], [466, 406], [482, 409], [498, 404], [511, 392], [523, 371], [532, 342]], { ...O, rays: 11 }),
    fin([[600, 252], [606, 260], [610, 268], [613, 277], [614, 287], [613, 297], [610, 306], [606, 314], [600, 320]], [[694, 209], [719, 211], [724, 230], [711, 262], [704, 287], [711, 312], [724, 344], [719, 363], [694, 365]], { ...O, cols: 84, rows: 9, rays: 18, dark: .75 })];
  for (const s of [-1, 1]) l.push(fin([[311, 326], [314, 332], [317, 338], [320, 344], [322, 350]], [[306, 398], [319, 409], [333, 403], [343, 386], [346, 364]], { col: '#b09a4c', rim: '#8f8642', cols: 44, rays: 10, x0: .074, x1: .118, s }),
    fin([[312, 378], [318, 380], [326, 380], [335, 378]], [[334, 428], [350, 446], [365, 437], [364, 411]], { col: '#cdc65c', rim: '#a9a548', cols: 36, rays: 8, x0: .022, x1: .05, s }), eye(s));
  return join(l);
}
// drawn per pixel: rows of small scales behind the head, the pale line along the side, the gill cover and the mouth
const SCALES = `{ vec2 q=vLP.zy*vec2(104.,134.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; float far=clamp(1.4-2.2*max(fwidth(vLP.z)*104.,fwidth(vLP.y)*134.),0.,1.);
  float hd=length(vec2((vLP.y+.03)*.92,vLP.z-.275)), on=smoothstep(.134,.15,hd)*(1.-smoothstep(.2,.27,vLP.z))*far;
  float e=smoothstep(.12,.5,-f.x+f.y*f.y*1.2); diffuseColor.rgb*=1.+on*(.09-.3*e);
  vec3 ink=vec3(.035,.045,.012); float gl=(1.-smoothstep(.0008,.0055,abs(hd-.1345)))*(1.-smoothstep(.2,.29,vLP.z))*smoothstep(-.15,-.1,vLP.y)*(1.-smoothstep(.06,.1,vLP.y)); diffuseColor.rgb=mix(diffuseColor.rgb,ink,.7*gl);
  float fo=(1.-smoothstep(.0005,.004,abs(hd-.078)))*(1.-smoothstep(.22,.29,vLP.z))*(1.-smoothstep(-.02,.03,vLP.y)); diffuseColor.rgb=mix(diffuseColor.rgb,ink,.3*fo);
  float mo=(1.-smoothstep(.0006,.0036,abs(vLP.y+.026+(.495-vLP.z)*.56)))*smoothstep(.372,.385,vLP.z); diffuseColor.rgb=mix(diffuseColor.rgb,ink,.9*mo);
  float ly=.083-.85*(vLP.z-.02)*(vLP.z-.02); diffuseColor.rgb*=1.+.17*(1.-smoothstep(.001,.0035,abs(vLP.y-ly)))*(1.-smoothstep(.12,.15,vLP.z)); }`;
export function makeBass() {
  const uni = { uWag: { value: 0 }, uAmp: { value: .12 } }, root = new THREE.Group(), o = { uniforms: uni, vertDecl: 'varying vec3 vLP; uniform float uWag,uAmp;', vert: 'vLP=position; { float q=max(0.,.26-position.z); transformed.x+=sin(uWag+position.z*6.5)*uAmp*q*q*1.6; }' };
  const skin = (rough, frag) => withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: .3, clearcoatRoughness: .4, side: THREE.DoubleSide, emissive: 0x20261a, emissiveIntensity: .3 }), frag, o);
  root.add(mesh(BODY ||= body(), skin(.42, SCALES)), mesh(FINS ||= fins(), skin(.4, '')));
  return { root, pose(wag, amp) { uni.uWag.value = wag; uni.uAmp.value = amp; } };
}
