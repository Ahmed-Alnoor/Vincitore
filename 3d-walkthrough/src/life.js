// Optional street life: traffic on the roads.
// Hidden by default; the "Traffic" button shows it. Moving things use soft blob
// shadows so the (static, cached) sun shadow map never has to re-render per frame.
import * as THREE from 'three';
import { ROADS } from './site.js';
import { rand, rr } from './textures.js';
import { mergeList } from './geo.js';

const V3 = THREE.Vector3;

function carGeometries() {
  const prof = new THREE.Shape();
  const pts = [[-2.3, 0.32], [2.3, 0.32], [2.32, 0.72], [2.15, 0.86], [1.05, 0.98], [0.35, 1.38], [-0.95, 1.43], [-1.95, 1.02], [-2.32, 0.92]];
  prof.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([x, y]) => prof.lineTo(x, y)); prof.lineTo(pts[0][0], pts[0][1]);
  const body = new THREE.ExtrudeGeometry(prof, { depth: 1.72, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 4 });
  body.translate(0, 0, -0.86);
  const win = new THREE.Shape();
  const wp = [[1.0, 1.0], [0.36, 1.36], [-0.93, 1.405], [-1.88, 1.04], [-1.88, 0.98], [1.0, 0.98]];
  win.moveTo(wp[0][0], wp[0][1]); wp.slice(1).forEach(([x, y]) => win.lineTo(x, y)); win.lineTo(wp[0][0], wp[0][1]);
  const glass = new THREE.ExtrudeGeometry(win, { depth: 1.86, bevelEnabled: false });
  glass.translate(0, 0.015, -0.93);
  const wheels = [];
  for (const x of [-1.45, 1.45]) for (const z of [-0.82, 0.82]) {
    wheels.push(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateX(Math.PI / 2).translate(x, 0.34, z));
  }
  const dark = mergeList([glass, ...wheels]);
  const lightsF = mergeList([-0.62, 0.62].map((z) => new THREE.BoxGeometry(0.06, 0.12, 0.34).translate(2.36, 0.76, z)));
  const lightsR = mergeList([-0.64, 0.64].map((z) => new THREE.BoxGeometry(0.06, 0.1, 0.38).translate(-2.37, 0.8, z)));
  return { body, dark, lightsF, lightsR };
}

export function buildLife(M, scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const paint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 4 });
  const tyreGlass = new THREE.MeshStandardMaterial({ color: 0x0d0f12, metalness: 0.4, roughness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff2d8, emissiveIntensity: 0.3 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xff1a10, emissiveIntensity: 0.3 });
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });

  // ---- cars
  const cars = [];
  const lanesOf = (r) => {
    const n = r.lanes, lw = r.w / n, out = [];
    for (let i = 0; i < n; i++) {
      const off = -r.w / 2 + lw * (i + 0.5);
      out.push({ r, off, dir: off > 0 ? 1 : -1 }); // right-hand traffic
    }
    return out;
  };
  const near = (r) => Math.abs(r.c) < 100;
  for (const r of Object.values(ROADS)) {
    for (const lane of lanesOf(r)) {
      const n = near(r) ? (r.lanes === 4 ? 4 : 3) : 2;
      for (let k = 0; k < n; k++) {
        cars.push({ lane, t: rr(-320, 320), v: rr(9, 13.5) * (r.lanes === 4 ? 1.1 : 0.9) });
      }
    }
  }
  const palette = [0x111316, 0xf2f2f0, 0x8d9399, 0x2b2f36, 0x6b0f1a, 0x1d3557, 0xc9c6bd, 0x0e2a20, 0x3c3c3c, 0xb8b3a6];
  const G = carGeometries();
  const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; group.add(m); return m; };
  const nC = cars.length;
  const carBody = mk(G.body, paint, nC), carDark = mk(G.dark, tyreGlass, nC), carF = mk(G.lightsF, headMat, nC), carR = mk(G.lightsR, tailMat, nC);
  const carBlob = mk(new THREE.PlaneGeometry(5.4, 2.6).rotateX(-Math.PI / 2), blobMat, nC);
  const col = new THREE.Color();
  cars.forEach((c, i) => carBody.setColorAt(i, col.set(palette[(rand() * palette.length) | 0])));
  carBody.castShadow = false;

  // light glows for cars (dynamic points)
  const glowGeo = new THREE.BufferGeometry();
  const gPos = new Float32Array(nC * 4 * 3), gCol = new Float32Array(nC * 4 * 3);
  glowGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3).setUsage(THREE.DynamicDrawUsage));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  for (let i = 0; i < nC; i++) {
    for (let j = 0; j < 4; j++) {
      const k = (i * 4 + j) * 3;
      if (j < 2) { gCol[k] = 1; gCol[k + 1] = 0.93; gCol[k + 2] = 0.8; } else { gCol[k] = 1; gCol[k + 1] = 0.08; gCol[k + 2] = 0.05; }
    }
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new V3(1, 1, 1), p = new V3();
  const setM = (mesh, i, x, y, z, ry, rx = 0) => { q.setFromEuler(e.set(rx, ry, 0, 'YXZ')); m4.compose(p.set(x, y, z), q, s1); mesh.setMatrixAt(i, m4); };

  function update(dt, time, night) {
    if (!group.visible) return;
    // cars
    for (let i = 0; i < nC; i++) {
      const c = cars[i], r = c.lane.r;
      c.t += c.v * dt * c.lane.dir;
      if (c.t > 330) c.t -= 660; else if (c.t < -330) c.t += 660;
      const along = c.t, across = r.c + c.lane.off;
      const x = r.axis === 'x' ? along : across, z = r.axis === 'x' ? across : along;
      let ry = r.axis === 'x' ? (c.lane.dir > 0 ? 0 : Math.PI) : (c.lane.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      for (const m of [carBody, carDark, carF, carR]) setM(m, i, x, 0.05, z, ry);
      setM(carBlob, i, x, 0.07, z, ry);
      const cs = Math.cos(ry), sn = Math.sin(ry);
      const pts = [[2.4, 0.76, -0.62], [2.4, 0.76, 0.62], [-2.4, 0.8, -0.64], [-2.4, 0.8, 0.64]];
      pts.forEach(([lx, ly, lz], j) => {
        const k = (i * 4 + j) * 3;
        gPos[k] = x + lx * cs + lz * sn; gPos[k + 1] = ly; gPos[k + 2] = z - lx * sn + lz * cs;
      });
    }
    glowGeo.attributes.position.needsUpdate = true;
    for (const m of [carBody, carDark, carF, carR, carBlob]) m.instanceMatrix.needsUpdate = true;
    headMat.emissiveIntensity = 0.3 + night * 4;
    tailMat.emissiveIntensity = 0.3 + night * 3;
  }
  return { group, update, glowGeo };
}
