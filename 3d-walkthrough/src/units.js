// Residences in 3D: one highlight volume per facade run of every home (one draw call),
// picking with occlusion by the building masses, and the highlight state machine.
import * as THREE from 'three';
import { at } from './geo.js';
import { D } from './building.js';
import { TYPES, CATS, LAYOUT_EAST, VIEWS_BY_FACE } from './data.js';

const MIRROR = { R: ['R', 11], EO: ['WO', 8], EF: ['WF', 2], EC: ['WC', 6], RC: ['RC', 5] };

export function buildUnits(facades, scene) {
  const { X, ZF, ZW, ZB, CX, CZ, Y0, FH, N, TOP } = D;
  const byName = Object.fromEntries(facades.map((F) => [F.name, F]));
  const units = [], parts = [];
  for (let fl = 1; fl <= N; fl++) {
    let n = 0;
    for (const side of ['E', 'W']) {
      for (const [type, runs] of LAYOUT_EAST) {
        n++;
        const u = { id: units.length, no: `${fl}${String(n).padStart(2, '0')}`, floor: fl, type, cat: TYPES[type].cat, parts: [], faces: [] };
        for (const [fn, idx] of runs) {
          const [name, m] = side === 'E' ? [fn, null] : MIRROR[fn];
          const F = byName[name];
          const bays = idx.map((i) => F.bays[side === 'E' ? i : m - i]);
          const u0 = Math.min(...bays.map((b) => b.u0)), u1 = Math.max(...bays.map((b) => b.u0 + b.w));
          u.parts.push(parts.length);
          parts.push({ unit: u.id, f: F.f, u0, u1, floor: fl });
          if (!u.faces.includes(name)) u.faces.push(name);
        }
        u.views = [...new Set(u.faces.map((f) => VIEWS_BY_FACE[f]))];
        units.push(u);
      }
    }
  }

  // highlight volumes: wall to just beyond the balcony railings
  const DEPTH = 1.62;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const col = new Float32Array(parts.length * 4);
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute vec4 aCol; varying vec4 vCol; varying vec2 vUv;
      void main(){
        vCol = aCol; vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; varying vec4 vCol; varying vec2 vUv;
      void main(){
        if (vCol.a < 0.01) discard;
        vec2 d = min(vUv, 1.0 - vUv), w = fwidth(vUv);
        vec2 e = 1.0 - smoothstep(w * 1.2, w * 3.2, d);
        float edge = max(e.x, e.y);
        float sel = step(0.99, vCol.a);
        float pulse = 1.0 + sel * 0.25 * sin(uTime * 4.0);
        float a = min(1.0, vCol.a * (0.62 + 0.38 * edge) * pulse);
        gl_FragColor = vec4(vCol.rgb * (1.0 + 0.6 * edge), a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, parts.length);
  mesh.name = 'units';
  mesh.renderOrder = 4;
  mesh.userData.noAO = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  parts.forEach((p, i) => {
    const y = Y0 + (p.floor - 1) * FH + FH / 2 - 0.04;
    const c = at(p.f, (p.u0 + p.u1) / 2, y, DEPTH / 2 - 0.02);
    p.center = c;
    p.normal = p.f.N.clone();
    m4.compose(c, q.setFromEuler(e.set(0, p.f.th, 0)), sc.set(p.u1 - p.u0 - 0.12, FH - 0.14, DEPTH));
    mesh.setMatrixAt(i, m4);
  });
  mesh.computeBoundingSphere();
  scene.add(mesh);

  // building masses that hide units on the far side
  const occ = [
    new THREE.Box3(new THREE.Vector3(-X, 0, ZB), new THREE.Vector3(-CX, TOP, ZW)),
    new THREE.Box3(new THREE.Vector3(CX, 0, ZB), new THREE.Vector3(X, TOP, ZW)),
    new THREE.Box3(new THREE.Vector3(-CX, 0, ZB), new THREE.Vector3(CX, TOP, CZ)),
    new THREE.Box3(new THREE.Vector3(-X, 0, ZB), new THREE.Vector3(X, Y0, ZF)),
  ];

  const state = { filter: null, hover: -1, selected: -1 };
  const tmp = new THREE.Color();
  const colors = Object.fromEntries(Object.entries(CATS).map(([k, v]) => [k, new THREE.Color(v.color)]));
  const gold = new THREE.Color('#ffe7a8'), white = new THREE.Color('#ffc23d');

  function apply() {
    for (let i = 0; i < parts.length; i++) {
      const u = units[parts[i].unit];
      let a = 0;
      if (u.id === state.selected) { tmp.copy(white); a = 1.0; }
      else if (u.id === state.hover) { tmp.copy(gold); a = 0.8; }
      else if (state.filter && (state.filter === 'all' || state.filter === u.cat)) { tmp.copy(colors[u.cat]); a = state.selected >= 0 ? 0.45 : 0.85; }
      col[i * 4] = tmp.r; col[i * 4 + 1] = tmp.g; col[i * 4 + 2] = tmp.b; col[i * 4 + 3] = a;
    }
    geo.getAttribute('aCol').needsUpdate = true;
  }
  apply();

  const ray = new THREE.Raycaster();
  const hits = [];
  const pv = new THREE.Vector3();
  function pick(ndc, camera) {
    ray.setFromCamera(ndc, camera);
    hits.length = 0;
    mesh.raycast(ray, hits);
    if (!hits.length) return -1;
    hits.sort((a, b) => a.distance - b.distance);
    let block = Infinity;
    for (const b of occ) if (ray.ray.intersectBox(b, pv)) block = Math.min(block, pv.distanceTo(ray.ray.origin));
    const h = hits[0];
    if (h.distance > block + 0.05) return -1;
    return parts[h.instanceId].unit;
  }

  // a camera position that frames a home from outside
  function viewOf(id) {
    const u = units[id];
    const p = parts[u.parts[0]];
    const c = new THREE.Vector3();
    u.parts.forEach((pi) => c.add(parts[pi].center));
    c.divideScalar(u.parts.length);
    const n = new THREE.Vector3();
    u.parts.forEach((pi) => n.add(parts[pi].normal));
    n.normalize();
    const courtyard = ['EC', 'WC', 'RC'].includes(u.faces[0]);
    const dist = courtyard ? 26 : 42;
    const pos = c.clone().addScaledVector(n, dist);
    pos.y = Math.max(c.y + 4, 10);
    return { pos: pos.toArray(), tgt: c.toArray(), fov: 50, floor: p.floor };
  }

  const counts = { studio: 0, one: 0, two: 0 };
  for (const u of units) counts[u.cat]++;

  return {
    units, mesh, counts, pick, viewOf,
    get state() { return state; },
    set(next) { Object.assign(state, next); apply(); },
    tick(t) { mat.uniforms.uTime.value = t; },
  };
}
