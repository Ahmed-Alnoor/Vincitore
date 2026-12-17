// Geometry helpers: facade frames, merged buckets (one draw call per material), instancing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;

// A facade "face": origin O on the wall plane (y = 0), outward normal N, length L.
// Local coordinates on a face: u along the wall, y up, n outward.
export function face(O, N, L) {
  const th = Math.atan2(N[0], N[2]);
  return { O: new V3(O[0], 0, O[1]), N: new V3(N[0], 0, N[2]), L, th, T: new V3(Math.cos(th), 0, -Math.sin(th)) };
}
export function at(f, u, y, n) {
  return new V3(f.O.x + f.T.x * u + f.N.x * n, y, f.O.z + f.T.z * u + f.N.z * n);
}
export function place(g, f, u, y, n) {
  g.rotateY(f.th);
  const p = at(f, u, y, n);
  g.translate(p.x, p.y, p.z);
  return g;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3();
export function mtx(f, u, y, n, sx = 1, sy = 1, sz = 1, extraRot = 0) {
  const p = at(f, u, y, n);
  _q.setFromEuler(_e.set(0, f.th + extraRot, 0));
  return new THREE.Matrix4().compose(p, _q, _s.set(sx, sy, sz));
}
export function mtxW(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
  _q.setFromEuler(_e.set(0, ry, 0));
  return new THREE.Matrix4().compose(new V3(x, y, z), _q, _s.set(sx, sy, sz));
}

// Box centred at (u, y, n) in face coordinates; w along the wall, d outward
// The face toward the wall (local -z) is never seen, so it is dropped.
export function boxF(f, u, y, n, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.setIndex(Array.from(g.index.array).slice(0, 30));
  return place(g, f, u, y, n);
}
// World-space axis-aligned box by min/max
export function boxW(x0, y0, z0, x1, y1, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export class Buckets {
  constructor() { this.map = new Map(); }
  add(key, g) {
    if (!this.map.has(key)) this.map.set(key, []);
    this.map.get(key).push(g);
    return g;
  }
  build(M, parent, opts = {}) {
    for (const [key, list] of this.map) {
      const mat = M[key];
      if (!mat) { console.warn('missing material', key); continue; }
      const geo = mergeList(list);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, mat);
      const o = opts[key] || {};
      mesh.castShadow = o.cast !== undefined ? o.cast : true;
      mesh.receiveShadow = o.receive !== undefined ? o.receive : true;
      mesh.name = key;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.map.clear();
  }
}

export function mergeList(list) {
  if (!list.length) return null;
  const extra = ['aSeed', 'color'].filter((k) => list[0].getAttribute(k));
  const keep = ['position', 'normal', 'uv', ...extra];
  const mixed = list.some((g) => g.index) && list.some((g) => !g.index);
  const clean = list.map((g) => {
    if (mixed && g.index) g = g.toNonIndexed();
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    g.morphAttributes = {};
    g.clearGroups();
    return g;
  });
  const out = mergeGeometries(clean, false);
  list.forEach((g) => g.dispose());
  if (out) { out.computeBoundingSphere(); out.computeBoundingBox(); }
  return out;
}

// Instanced groups: a "prop" may have several parts (geometry + material key) sharing transforms.
export class Props {
  constructor() { this.defs = new Map(); }
  define(name, parts) { this.defs.set(name, { parts, list: [] }); }
  add(name, m) { this.defs.get(name).list.push(m); }
  count(name) { return this.defs.get(name).list.length; }
  build(M, parent, { cast = true, receive = true } = {}) {
    const meshes = [];
    for (const [name, d] of this.defs) {
      if (!d.list.length) continue;
      for (const [geo, matKey, o = {}] of d.parts) {
        const mesh = new THREE.InstancedMesh(geo, M[matKey], d.list.length);
        d.list.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = o.cast !== undefined ? o.cast : cast;
        mesh.receiveShadow = receive;
        mesh.name = name;
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
        parent.add(mesh);
        meshes.push(mesh);
      }
    }
    return meshes;
  }
}

// Merge part geometries (already positioned) into one, for prop parts
export function combine(...gs) { return mergeList(gs); }

// Constant per-vertex vec4 attribute (window glow seeds)
export function seed(g, a, b, c, d) {
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { arr[i * 4] = a; arr[i * 4 + 1] = b; arr[i * 4 + 2] = c; arr[i * 4 + 3] = d; }
  g.setAttribute('aSeed', new THREE.BufferAttribute(arr, 4));
  return g;
}

// Plane facing local +z (outward), centred, sized w x h, with uv scale (for tiling textures)
export function planeF(f, u, y, n, w, h, us = 1, vs = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  if (us !== 1 || vs !== 1) {
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * us, uv.getY(i) * vs);
  }
  return place(g, f, u, y, n);
}

// Arch-topped shape (bottom at y = 0, width w, total height h incl. semicircle)
export function archShape(w, h, x0 = -w / 2, y0 = 0) {
  const r = w / 2, spring = h - r;
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x0 + w, y0);
  s.lineTo(x0 + w, y0 + spring);
  s.absarc(x0 + r, y0 + spring, r, 0, Math.PI, false);
  s.lineTo(x0, y0);
  return s;
}
export function archPath(w, h, x0, y0) { // same outline as a Path (for holes)
  const r = w / 2, spring = h - r;
  const p = new THREE.Path();
  p.moveTo(x0, y0);
  p.lineTo(x0 + w, y0);
  p.lineTo(x0 + w, y0 + spring);
  p.absarc(x0 + r, y0 + spring, r, 0, Math.PI, false);
  p.lineTo(x0, y0);
  return p;
}
export function rectPath(x0, y0, w, h) {
  const p = new THREE.Path();
  p.moveTo(x0, y0); p.lineTo(x0 + w, y0); p.lineTo(x0 + w, y0 + h); p.lineTo(x0, y0 + h); p.lineTo(x0, y0);
  return p;
}

// Shape geometry with uv normalised to its bounding box (needed by the glass shader)
export function shapeGeo(shape, segs = 12) {
  const g = new THREE.ShapeGeometry(shape, segs);
  g.computeBoundingBox();
  const bb = g.boundingBox, uv = g.getAttribute('uv'), p = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  }
  return g;
}

// Extrude a 2D profile (x = outward, y = up) along a face from u0 to u1
export function extrudeAlong(profile, f, u0, u1, y) {
  const g = new THREE.ExtrudeGeometry(profile, { depth: u1 - u0, bevelEnabled: false, steps: 1 });
  // extrusion runs along +z: rotate so it runs along local +x (u), profile x -> outward (local +z)
  g.rotateY(-Math.PI / 2); // x' = -z (spans -(u1-u0)..0), z' = x (outward)
  g.translate(u1, 0, 0);    // now spans u0..u1
  return place(g, f, 0, y, 0);
}
