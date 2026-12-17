// Streets, sidewalks, landscaping and the surrounding neighbourhood.
import * as THREE from 'three';
import { boxW, mtxW } from './geo.js';
import { rand, rr } from './textures.js';
import { D } from './building.js';

// Road bands (centre lines) shared with the traffic module
export const ROADS = {
  boulevard: { axis: 'x', c: 58, w: 16, lanes: 4 },
  rear: { axis: 'x', c: -73, w: 10, lanes: 2 },
  east: { axis: 'z', c: 67, w: 10, lanes: 2 },
  west: { axis: 'z', c: -67, w: 10, lanes: 2 },
  n1: { axis: 'x', c: 178, w: 10, lanes: 2 },
  s1: { axis: 'x', c: -190, w: 10, lanes: 2 },
  e1: { axis: 'z', c: 190, w: 10, lanes: 2 },
  w1: { axis: 'z', c: -190, w: 10, lanes: 2 },
};
const EXT = 700; // half length of roads

export function buildSite({ B, P, glows, M, scene }) {
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), M.grass); // far edge fully fogged
  ground.receiveShadow = true; ground.matrixAutoUpdate = false;
  scene.add(ground);

  // roads: planes with lane-marking texture, cut at intersections
  const roads = Object.values(ROADS);
  const crossings = (r) => roads.filter((o) => o.axis !== r.axis).map((o) => [o.c - o.w / 2, o.c + o.w / 2]).sort((a, b) => a[0] - b[0]);
  for (const r of roads) {
    let start = -EXT;
    const segs = [];
    for (const [a, b] of crossings(r)) { segs.push([start, a]); start = b; }
    segs.push([start, EXT]);
    const mat = r.lanes === 4 ? 'road4' : 'road2';
    for (const [a, b] of segs) {
      const len = b - a;
      const g = new THREE.PlaneGeometry(r.w, len);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 12));
      g.rotateX(-Math.PI / 2);
      if (r.axis === 'x') g.rotateY(Math.PI / 2);
      const mid = (a + b) / 2;
      g.translate(r.axis === 'x' ? mid : r.c, 0.04, r.axis === 'x' ? r.c : mid);
      B.add(mat, g);
    }
    // curbs along both edges
    for (const s of [-1, 1]) {
      const e = r.c + s * (r.w / 2 + 0.15);
      B.add('curb', r.axis === 'x' ? boxW(-EXT, 0, e - 0.15, EXT, 0.16, e + 0.15) : boxW(e - 0.15, 0, -EXT, e + 0.15, 0.16, EXT));
    }
  }
  // intersections (plain asphalt) + zebra crossings
  for (const a of roads.filter((r) => r.axis === 'x')) for (const b of roads.filter((r) => r.axis === 'z')) {
    B.add('asphalt', boxW(b.c - b.w / 2, 0, a.c - a.w / 2, b.c + b.w / 2, 0.04, a.c + a.w / 2));
    if (Math.abs(a.c) < 100 && Math.abs(b.c) < 100) {
      for (const s of [-1, 1]) {
        const cw = new THREE.PlaneGeometry(b.w, 3.2).rotateX(-Math.PI / 2);
        cw.translate(b.c, 0.06, a.c + s * (a.w / 2 + 2));
        B.add('crosswalk', cw);
        const cw2 = new THREE.PlaneGeometry(a.w, 3.2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
        cw2.translate(b.c + s * (b.w / 2 + 2), 0.06, a.c);
        B.add('crosswalk', cw2);
      }
    }
  }

  // sidewalks around the plot and on the far side of each road near the building
  const SW = 0.15;
  B.add('walk', boxW(-62, 0, D.ZF, 62, SW, 49.85));            // front promenade
  B.add('walk', boxW(-62, 0, -67.85, 62, SW, -63.5));          // rear sidewalk
  B.add('walk', boxW(56.5, 0, -63.5, 61.85, SW, D.ZF));         // side walks
  B.add('walk', boxW(-61.85, 0, -63.5, -56.5, SW, D.ZF));
  B.add('walk', boxW(-140, 0, 66.15, 140, SW, 72));            // across the boulevard
  B.add('walk', boxW(72.15, 0, -140, 77, SW, 49.85));
  B.add('walk', boxW(-77, 0, -140, -72.15, SW, 49.85));
  B.add('walk', boxW(-62, 0, -82, 62, SW, -78.15));
  // side lawns (raised beds) between building and walk
  for (const s of [-1, 1]) {
    B.add('grass', boxW(s > 0 ? D.X : -56.5, 0, -63.5, s > 0 ? 56.5 : -D.X, 0.22, D.ZF));
    for (let z = -56; z < 32; z += 11) P.add('broad', mtxW(s * 59.2, SW, z + rr(-1, 1), rand() * 6, rr(0.95, 1.15)));
    for (let z = -50; z < 30; z += 6.6) P.add('cypress', mtxW(s * 50.2, 0.22, z, rand() * 6, 0.9, rr(0.8, 1.0), 0.9));
  }

  // front promenade: planters, palms, cafe tables under the awnings, lamps
  for (const s of [-1, 1]) {
    for (const x0 of [6, 20, 34, 48]) {
      const x1 = x0 + 10;
      B.add('planter', boxW(s > 0 ? x0 : -x1, SW, 42.4, s > 0 ? x1 : -x0, SW + 0.55, 44.2));
      B.add('hedge', boxW(s > 0 ? x0 + 0.2 : -x1 + 0.2, SW + 0.55, 42.6, s > 0 ? x1 - 0.2 : -x0 - 0.2, SW + 1.05, 44.0));
      for (let x = x0 + 1.5; x < x1; x += 3.5) P.add('bloom', mtxW(s * x, SW + 0.9, 43.3, rand() * 6, 0.6, 0.5, 0.6));
    }
    P.add('palm', mtxW(s * 59, SW, 46, rand() * 6, rr(1.0, 1.1)));
    P.add('palm', mtxW(s * 59, SW, -66, rand() * 6, rr(1.0, 1.1)));
    for (const x of [18, 32, 46]) P.add('broad', mtxW(s * x, SW, 46.8, rand() * 6, rr(0.9, 1.05)));
    for (const k of [0, 2, 4]) {
      const x = -D.X + 6.3 + k * 6.6;
      for (const xx of [x, -x]) {
        if (Math.sign(xx) !== s) continue;
        for (const dx of [-1.5, 1.5]) P.add('tableSet', mtxW(xx + dx, SW, 38.0, rand()));
        P.add('tableSet', mtxW(xx, SW, 40.6, rand()));
      }
    }
    for (const x of [D.X - 6.3 - 6.6, D.X - 6.3 - 6.6 * 3, D.X - 6.3 - 6.6 * 5].map((v) => -v)) {
      P.add('topiary', mtxW(s * Math.abs(x) - 2.6 * s, SW, 37.1, 0, 0.8));
      P.add('topiary', mtxW(s * Math.abs(x) + 2.6 * s, SW, 37.1, 0, 0.8));
    }
    P.add('topiary', mtxW(s * 4.6, SW, 37.2, 0, 1.1));
  }
  // street lamps
  const lamp = (x, z, ry) => {
    P.add('streetLamp', mtxW(x, SW, z, ry));
    glows.push([new THREE.Vector3(x, SW + 5.5, z), 2.6]);
    const g = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
    g.translate(x, 0.2, z);
    B.add('groundGlow', g);
  };
  for (let x = -56; x <= 56; x += 14) lamp(x, 48.9, 0);
  for (let x = -63; x <= 63; x += 18) lamp(x, 71.2, 0);
  for (let z = -56; z <= 36; z += 15) { lamp(61.2, z, 0); lamp(-61.2, z, 0); }
  for (let x = -56; x <= 56; x += 16) lamp(x, -64.3, 0);

  // rear arrival: lawn, forecourt, drives to the two parking portals, hedges
  B.add('walk', boxW(-13, 0, -56, 13, 0.06, D.ZB));
  B.add('walk', boxW(-3.5, 0, -63.5, 3.5, 0.06, -56));
  for (const s of [-1, 1]) {
    B.add('asphalt', boxW(s > 0 ? 34.2 : -41.8, 0, -68, s > 0 ? 41.8 : -34.2, 0.07, D.ZB));
    B.add('curb', boxW(s > 0 ? 33.9 : -42.1, 0, -63.5, s > 0 ? 34.2 : -41.8, 0.14, D.ZB));
    B.add('curb', boxW(s > 0 ? 41.8 : -34.2, 0, -63.5, s > 0 ? 42.1 : -33.9, 0.14, D.ZB));
    B.add('hedge', boxW(s > 0 ? 14 : -33, 0, -42.6, s > 0 ? 33 : -14, 1.1, -41.2));
    B.add('hedge', boxW(s > 0 ? 43 : -47, 0, -42.6, s > 0 ? 47 : -43, 1.1, -41.2));
    for (const x of [16, 21, 26, 31]) P.add('topiary', mtxW(s * x, 0, -44.2, 0, 0.95));
    for (const [x, z] of [[20, -54], [27, -57], [8, -60]]) P.add('olive', mtxW(s * x, 0, z, rand() * 6, 1.4));
    for (const z of [-46, -52, -58]) P.add('cypress', mtxW(s * 45.5, 0, z, rand() * 6, 1, 1.05, 1));
  }

  // neighbourhood: low-rise houses with hip roofs, garden trees
  const houses = [], roofs = [], roofs2 = [];
  const inRoad = (x, z, pad) => roads.some((r) => Math.abs((r.axis === 'x' ? z : x) - r.c) < r.w / 2 + pad);
  for (let x = -380; x <= 380; x += 24) {
    for (let z = -380; z <= 380; z += 26) {
      const jx = x + rr(-2, 2), jz = z + rr(-2, 2);
      if (Math.abs(jx) < 92 && jz > -96 && jz < 88) continue; // the plot and its surrounds
      if (inRoad(jx, jz, 11)) continue;
      const dist = Math.hypot(jx, jz);
      if (dist > 400 || rand() < 0.12) continue;
      const tall = dist > 160 && rand() < 0.12;
      const w = rr(10, 15), d = rr(9, 13), h = tall ? rr(12, 18) : rr(5.8, 8.2);
      const ry = rand() < 0.5 ? 0 : Math.PI / 2;
      houses.push([jx, jz, w, d, h, ry]);
      (rand() < 0.4 ? roofs2 : roofs).push(mtxW(jx, h + 1.3, jz, ry, w * 1.08, rr(2.2, 2.9), d * 1.08));
      if (rand() < 0.8) P.add('broadFar', mtxW(jx + rr(-9, 9), 0, jz + (rand() < 0.5 ? -1 : 1) * rr(8, 11), rand() * 6, rr(0.8, 1.2)));
      if (rand() < 0.7) P.add('broadFar', mtxW(jx + rr(-10, 10), 0, jz + rr(-10, 10), rand() * 6, rr(0.7, 1.0)));
      if (rand() < 0.5) P.add('broadFar', mtxW(jx + (rand() < 0.5 ? -1 : 1) * rr(8, 11), 0, jz + rr(-6, 6), rand() * 6, rr(0.8, 1.2)));
    }
  }
  // street trees along the neighbourhood roads
  for (const r of roads) {
    for (let t = -380; t <= 380; t += rr(13, 19)) {
      for (const s of [-1, 1]) {
        const off = r.c + s * (r.w / 2 + 4);
        const x = r.axis === 'x' ? t : off, z = r.axis === 'x' ? off : t;
        if (Math.abs(x) < 80 && z > -90 && z < 80) continue;
        if (inRoad(x, z, 3)) continue;
        P.add('broadFar', mtxW(x, 0, z, rand() * 6, rr(0.9, 1.2)));
      }
    }
  }
  // distant tree belt so the horizon reads as a leafy suburb
  for (let i = 0; i < 520; i++) {
    const a = rand() * Math.PI * 2, r = rr(400, 900);
    P.add('broadFar', mtxW(Math.cos(a) * r, 0, Math.sin(a) * r, rand() * 6, rr(1.2, 2.2)));
  }

  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bodies = new THREE.InstancedMesh(box, M.house, houses.length);
  const col = new THREE.Color();
  const tints = [0xffffff, 0xf3e9d8, 0xe9e2d4, 0xf6efe4, 0xd9d2c6, 0xefe0c8];
  houses.forEach(([x, z, w, d, h, ry], i) => {
    bodies.setMatrixAt(i, mtxW(x, 0, z, ry, w, h, d));
    bodies.setColorAt(i, col.set(tints[(rand() * tints.length) | 0]));
  });
  bodies.castShadow = true; bodies.receiveShadow = true;
  scene.add(bodies);
  for (const [list, mat] of [[roofs, M.houseRoof], [roofs2, M.houseRoofTerra]]) {
    const cone = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
    const m = new THREE.InstancedMesh(cone, mat, list.length);
    list.forEach((mm, i) => m.setMatrixAt(i, mm));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
}
