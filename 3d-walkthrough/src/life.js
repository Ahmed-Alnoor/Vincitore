// Optional street life: traffic on the roads and people on the promenade and pool deck.
// Hidden by default; the "People & cars" button shows it. Moving things use soft blob
// shadows so the (static, cached) sun shadow map never has to re-render per frame.
import * as THREE from 'three';
import { ROADS } from './site.js';
import { D } from './building.js';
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

function personGeometries() {
  const legL = new THREE.CapsuleGeometry(0.075, 0.72, 3, 8).translate(0, -0.43, 0); // pivot at hip
  const torso = mergeList([
    new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).scale(1, 1, 0.62).translate(0, 1.2, 0),
    new THREE.CapsuleGeometry(0.055, 0.52, 3, 6).rotateZ(0.06).translate(-0.23, 1.17, 0),
    new THREE.CapsuleGeometry(0.055, 0.52, 3, 6).rotateZ(-0.06).translate(0.23, 1.17, 0),
  ]);
  const head = new THREE.SphereGeometry(0.105, 12, 10).scale(0.9, 1.1, 1).translate(0, 1.63, 0);
  return { legL, torso, head };
}

export function buildLife(M, scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const paint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 4 });
  const tyreGlass = new THREE.MeshStandardMaterial({ color: 0x0d0f12, metalness: 0.4, roughness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff2d8, emissiveIntensity: 0.3 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xff1a10, emissiveIntensity: 0.3 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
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

  // ---- people
  const people = [];
  const walk = (a, b, n, y = 0.15) => { for (let i = 0; i < n; i++) people.push({ a: new V3(...a), b: new V3(...b), y, t: rand(), v: rr(1.1, 1.5), off: rr(-0.8, 0.8) }); };
  walk([-60, 0, 46.5], [60, 0, 46.5], 10);
  walk([-60, 0, 69.5], [60, 0, 69.5], 5);
  walk([-58, 0, 41.3], [58, 0, 41.3], 6);
  walk([59, 0, -60], [59, 0, 34], 3); walk([-59, 0, -60], [-59, 0, 34], 3);
  walk([-50, 0, -65.5], [50, 0, -65.5], 4);
  walk([-20, 0, 15], [20, 0, 15], 4, D.Y0); walk([-17, 0, -3], [-17, 0, 12], 2, D.Y0); walk([17, 0, -3], [17, 0, 12], 2, D.Y0);
  walk([-30, 0, 5], [-30, 0, -15], 2, D.ROOF); walk([33, 0, -20], [33, 0, 4], 2, D.ROOF);
  walk([-8, 0, -50], [8, 0, -50], 2, 0.06);
  const seated = [];
  for (const x of [-43.2, -40.2, -30, -27, -16.8, -13.8, 13.8, 16.8, 27, 30, 40.2, 43.2]) if (rand() < 0.7) seated.push(new V3(x, 0.15, 38.0 + (rand() < 0.5 ? 0.62 : -0.62)));
  for (const [x, z] of [[-8.5, 17.6], [13.5, 21.5], [-18.5, 21.0], [18.5, 16.4]]) seated.push(new V3(x, D.Y0, z));
  const nP = people.length + seated.length;
  const PG = personGeometries();
  const pTorso = mk(PG.torso, cloth, nP), pHead = mk(PG.head, skin, nP), pL = mk(PG.legL, cloth, nP), pR = mk(PG.legL, cloth, nP);
  const pBlob = mk(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), blobMat, nP);
  const tops = [0xf2efe8, 0x1f2328, 0x7a8a99, 0xc8b89a, 0x2e4a62, 0x8c3b2f, 0xe8dcc8, 0x3d4f3a];
  const bottoms = [0x1b1d22, 0x2c3440, 0xd8cfc0, 0x5a5048, 0x22262c];
  const skins = [0xe8c4a8, 0xc99a78, 0x8d5f43, 0xf1d3bd, 0x6b4430];
  for (let i = 0; i < nP; i++) {
    pTorso.setColorAt(i, col.set(tops[(rand() * tops.length) | 0]));
    const b = bottoms[(rand() * bottoms.length) | 0];
    pL.setColorAt(i, col.set(b)); pR.setColorAt(i, col.set(b));
    pHead.setColorAt(i, col.set(skins[(rand() * skins.length) | 0]));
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
    // people
    let i = 0;
    for (const pp of people) {
      pp.t += (pp.v * dt) / pp.a.distanceTo(pp.b);
      const ph = pp.t % 2, fwd = ph < 1;
      const k = fwd ? ph : 2 - ph;
      const x = pp.a.x + (pp.b.x - pp.a.x) * k, z = pp.a.z + (pp.b.z - pp.a.z) * k + pp.off * (fwd ? 1 : -1);
      const ry = Math.atan2((pp.b.x - pp.a.x) * (fwd ? 1 : -1), (pp.b.z - pp.a.z) * (fwd ? 1 : -1));
      const sw = Math.sin(time * pp.v * 5.2 + i) * 0.42;
      const bob = Math.abs(Math.cos(time * pp.v * 5.2 + i)) * 0.03;
      setM(pTorso, i, x, pp.y + bob, z, ry); setM(pHead, i, x, pp.y + bob, z, ry);
      setM(pL, i, x - Math.cos(ry) * 0.09, pp.y + 0.86 + bob, z + Math.sin(ry) * 0.09, ry, sw);
      setM(pR, i, x + Math.cos(ry) * 0.09, pp.y + 0.86 + bob, z - Math.sin(ry) * 0.09, ry, -sw);
      setM(pBlob, i, x, pp.y + 0.02, z, 0);
      i++;
    }
    for (const sp of seated) {
      const ry = sp.z > 38 && sp.y < 1 ? Math.PI : 0;
      setM(pTorso, i, sp.x, sp.y - 0.42, sp.z, ry); setM(pHead, i, sp.x, sp.y - 0.42, sp.z, ry);
      setM(pL, i, sp.x - 0.09, sp.y + 0.45, sp.z, ry, -1.45); setM(pR, i, sp.x + 0.09, sp.y + 0.45, sp.z, ry, -1.45);
      setM(pBlob, i, sp.x, sp.y + 0.02, sp.z, 0);
      i++;
    }
    for (const m of [carBody, carDark, carF, carR, carBlob, pTorso, pHead, pL, pR, pBlob]) m.instanceMatrix.needsUpdate = true;
    headMat.emissiveIntensity = 0.3 + night * 4;
    tailMat.emissiveIntensity = 0.3 + night * 3;
  }
  return { group, update, glowGeo };
}
