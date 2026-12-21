// One animal, one draw call. An animal is built from many little parts (a fox has 36), each moving on its own.
// Here the parts of one material become a single body whose corners follow "bones", and the bones are the old parts themselves: they are no longer drawn, only moved.
import * as THREE from 'three';
import { LOD, smoother } from './lod.js';

const NEAR = { bird: 14, duck: 14, hawk: 40, owl: 40, raven: 40 }; // beyond this many metres it throws no shadow worth drawing
const CACHE = new Map(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
const cut = (g, level) => { if (!level) return g; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (n < (level > 1 ? 60 : 420)) return g; const s = smoother(g, level > 1 ? (n > 2500 ? 15 : 9) : n > 5000 ? 34 : 24); return s.index.count / 3 < n * .8 && s.index.count > 11 ? s : g; };
// all parts in one shape; level 0 is the full one, 1 and 2 are simpler, for further away
function join(parts, flips, first, level) {
  const key = level + '|' + first.join() + '|' + parts.map((p, i) => p.geometry.uuid + (flips[i] ? 'm' : '')).join(); let g = CACHE.get(key); if (g) return g;
  const src = parts.map(p => cut(p.geometry, level)), nv = src.reduce((s, q) => s + q.attributes.position.count, 0), ni = src.reduce((s, q) => s + (q.index ? q.index.count : q.attributes.position.count), 0), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = parts[0].material.vertexColors ? new Float32Array(nv * 3).fill(1) : null, uv = src.some(q => q.attributes.uv) ? new Float32Array(nv * 2) : null, sk = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), ix = new Uint32Array(ni); let v = 0, k = 0;
  src.forEach((q, i) => { const n = q.attributes.position.count, get = (a, o, w) => { for (let j = 0; j < n; j++) for (let c = 0; c < w; c++) o[(v + j) * w + c] = a.array[(a.isInterleavedBufferAttribute ? j * a.data.stride + a.offset : j * a.itemSize) + c]; }; get(q.attributes.position, pos, 3); if (q.attributes.normal) get(q.attributes.normal, nor, 3); if (col && q.attributes.color) get(q.attributes.color, col, 3); if (uv && q.attributes.uv) get(q.attributes.uv, uv, 2); for (let j = 0; j < n; j++) { sk[(v + j) * 4] = first[i]; sw[(v + j) * 4] = 1; }
    const m = q.index ? q.index.count : n, at = j => q.index ? q.index.getX(j) : j; for (let j = 0; j < m; j += 3) { ix[k++] = v + at(j); ix[k++] = v + at(j + (flips[i] ? 2 : 1)); ix[k++] = v + at(j + (flips[i] ? 1 : 2)); } v += n; });
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); CACHE.set(key, g); return g;
}
export const PackLife = {
  pack(e) {
    const l = e.parts.filter(o => o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.geometry.attributes.position.usage === THREE.StaticDrawUsage); if (l.length < 2) return; for (const r of [e.b.root, e.b.tongue]) r?.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(l, l.map(() => new THREE.Matrix4())), groups = new Map(); sk.computeBoneTexture(); sk.update = () => { };
    l.forEach((o, i) => { const k = o.material.uuid + (o.castShadow ? 1 : 0) + o.renderOrder; (groups.get(k) || groups.set(k, []).get(k)).push(i); });
    e.pack = { sk, l, meshes: [], level: 0, roots: [e.b.root, e.b.tongue].filter(Boolean) };
    for (const g of groups.values()) { const p = g.map(i => l[i]), flips = p.map(o => o.matrixWorld.determinant() < 0), m = new THREE.SkinnedMesh(join(p, flips, g, 0), p[0].material); m.userData = { p, flips, g, cast: p[0].castShadow }; m.bindMode = THREE.DetachedBindMode; m.bind(sk, new THREE.Matrix4()); m.castShadow = p[0].castShadow; m.receiveShadow = p[0].receiveShadow; m.renderOrder = p[0].renderOrder; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); e.pack.meshes.push(m); }
    for (const o of l) o.isMesh = false; // from now on only a bone
    e.parts = [...e.parts.filter(o => !l.includes(o)), ...e.pack.meshes];
    for (const r of e.pack.roots) { let left = false; r.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) left = true; }); if (!left) this.scene.remove(r); } // nothing to draw in it any more: out of the scene, so that nobody walks through it
  },
  unpack(e) { if (e.pack) { for (const m of e.pack.meshes) this.scene.remove(m); e.pack.sk.dispose(); } },
  // after everything has moved: hand the parts' places to the bodies
  drawPacks(len) {
    for (const e of this.list) { const k = e.pack; if (!k) continue; const on = e.b.root.visible && !e.gone, d = this.eye && !e.player ? e.pos.distanceTo(this.eye) : 0, lit = d < (NEAR[e.kind] || 60); for (const m of k.meshes) { m.visible = on; m.castShadow = m.userData.cast && lit; } if (!on) continue;
      const L = len(e), px = L / Math.max(d, .01) * (this.eyeK || 500) * 3 / LOD.k, h = k.level, lv = px > (h ? 170 : 150) ? 0 : px > (h > 1 ? 44 : 38) ? 1 : 2; if (lv !== h) { k.level = lv; for (const m of k.meshes) m.geometry = join(m.userData.p, m.userData.flips, m.userData.g, lv); }
      for (const r of k.roots) r.updateMatrixWorld(true); const a = k.sk.boneMatrices; k.l.forEach((o, i) => { let v = true; for (let q = o; q && q !== this.scene; q = q.parent) if (!q.visible) { v = false; break; } (v ? o.matrixWorld : Z).toArray(a, i * 16); }); k.sk.boneTexture.needsUpdate = true; const p = e.b.root.position; for (const m of k.meshes) m.boundingSphere.set(p, L * 1.6 + .05); }
  },
};
