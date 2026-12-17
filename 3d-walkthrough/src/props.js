// Trees, plants and furniture: geometry built once, then drawn with instancing.
import * as THREE from 'three';
import { Props, combine, mtxW } from './geo.js';
import { rand, rr } from './textures.js';

const V3 = THREE.Vector3;

// Leaf cards: random quads inside an ellipsoid, normals bent outward so the canopy shades as a soft volume
function cards({ n, center, radii, size, vertical = 0, shape = null }) {
  const list = [];
  const c = new V3(...center), R = new V3(...radii);
  for (let i = 0; i < n; i++) {
    const s = rr(size[0], size[1]);
    const g = new THREE.PlaneGeometry(s, s);
    if (vertical) g.rotateX(rr(-0.35, 0.35)); else g.rotateX(rr(-Math.PI, Math.PI));
    g.rotateY(rr(0, Math.PI * 2));
    if (!vertical) g.rotateZ(rr(-0.8, 0.8));
    let p;
    if (shape) p = shape(i / n);
    else {
      // sample biased toward the surface for a fuller silhouette
      const d = new V3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(Math.pow(rand(), 0.35));
      p = new V3(d.x * R.x, d.y * R.y, d.z * R.z).add(c);
    }
    g.translate(p.x, p.y, p.z);
    list.push(g);
  }
  const g = combine(...list);
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  const v = new V3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) - c.x, (pos.getY(i) - c.y) * 0.8, pos.getZ(i) - c.z);
    v.set(v.x / R.x, v.y / R.y + 0.45, v.z / R.z).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

function trunk(r0, r1, h, lean = 0, segs = 6, y0 = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, h, segs);
  g.translate(0, h / 2, 0);
  if (lean) g.rotateZ(lean);
  g.translate(0, y0, 0);
  return g;
}

export function buildProps() {
  const P = new Props();

  // --- trees ---
  P.define('broad', [
    [combine(trunk(0.26, 0.14, 3.4), trunk(0.1, 0.05, 2.2, 0.6, 5, 2.4), trunk(0.1, 0.05, 2.2, -0.55, 5, 2.6)), 'bark'],
    [cards({ n: 48, center: [0, 4.8, 0], radii: [2.6, 2.0, 2.6], size: [1.5, 2.3] }), 'leafBroad'],
  ]);
  P.define('broadFar', [
    [trunk(0.3, 0.16, 3.4, 0, 5), 'bark', { cast: false }],
    [cards({ n: 10, center: [0, 5.0, 0], radii: [2.8, 2.2, 2.8], size: [2.8, 3.6] }), 'leafBroad', { cast: false }],
  ]);
  P.define('olive', [
    [combine(trunk(0.2, 0.12, 1.7, 0.12), trunk(0.08, 0.05, 1.4, 0.7, 5, 1.3), trunk(0.08, 0.05, 1.4, -0.6, 5, 1.4)), 'bark'],
    [cards({ n: 34, center: [0, 2.7, 0], radii: [1.8, 1.05, 1.8], size: [1.0, 1.6] }), 'leafOlive'],
  ]);
  P.define('cypress', [
    [trunk(0.14, 0.1, 1.0), 'bark'],
    [cards({
      n: 46, center: [0, 3.9, 0], radii: [0.85, 3.6, 0.85], size: [0.9, 1.35], vertical: 1,
      shape: () => {
        const y = rr(0.5, 7.6);
        const t = (y - 0.5) / 7.1;
        const r = 0.85 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)), 0.8) * Math.sqrt(rand());
        const a = rand() * Math.PI * 2;
        return new V3(Math.cos(a) * r, y, Math.sin(a) * r);
      },
    }), 'leafCypress'],
  ]);
  P.define('palm', palmParts());
  P.define('bloom', [[cards({ n: 18, center: [0, 0.8, 0], radii: [1.1, 0.75, 1.1], size: [0.7, 1.1] }), 'leafBloom']]);
  P.define('bloomTall', [ // bougainvillea spilling over roof corners
    [cards({ n: 30, center: [0, 1.4, 0], radii: [1.8, 1.3, 1.8], size: [0.9, 1.4] }), 'leafBloom'],
  ]);
  P.define('potShrub', [
    [new THREE.CylinderGeometry(0.24, 0.18, 0.45, 7).translate(0, 0.225, 0), 'planter'],
    [cards({ n: 6, center: [0, 0.75, 0], radii: [0.34, 0.36, 0.34], size: [0.4, 0.6] }), 'leafHedge'],
  ]);
  P.define('topiary', [ // potted cone topiary flanking entrances
    [new THREE.CylinderGeometry(0.4, 0.3, 0.8, 12).translate(0, 0.4, 0), 'planter'],
    [cards({
      n: 26, center: [0, 1.9, 0], radii: [0.5, 1.1, 0.5], size: [0.5, 0.75], vertical: 1,
      shape: () => { const y = rr(0.9, 3.0); const r = 0.5 * (1 - (y - 0.9) / 2.3) * Math.sqrt(rand()); const a = rand() * 6.283; return new V3(Math.cos(a) * r, y, Math.sin(a) * r); },
    }), 'leafCypress'],
  ]);
  P.define('treePlanter', [ // square stone planter for courtyard olives
    [new THREE.BoxGeometry(1.6, 0.7, 1.6).translate(0, 0.35, 0), 'planter'],
    [new THREE.BoxGeometry(1.4, 0.05, 1.4).translate(0, 0.66, 0), 'soil', { cast: false }],
  ]);

  // --- furniture ---
  const loungerFrame = combine(
    new THREE.BoxGeometry(0.72, 0.08, 1.95).translate(0, 0.3, 0),
    ...[[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]].map(([x, z]) => new THREE.BoxGeometry(0.05, 0.3, 0.05).translate(x, 0.15, z)),
  );
  const back = new THREE.BoxGeometry(0.66, 0.08, 0.7); back.rotateX(-0.75); back.translate(0, 0.58, -0.68);
  P.define('lounger', [
    [loungerFrame, 'white'],
    [combine(new THREE.BoxGeometry(0.66, 0.08, 1.25).translate(0, 0.38, 0.33), back), 'cushion'],
  ]);
  const canopy = new THREE.ConeGeometry(1.6, 0.55, 4, 1, true); canopy.rotateY(Math.PI / 4); canopy.translate(0, 2.55, 0);
  const valance = new THREE.CylinderGeometry(1.13, 1.13, 0.18, 4, 1, true); valance.rotateY(Math.PI / 4); valance.translate(0, 2.2, 0);
  P.define('umbrella', [
    [combine(new THREE.CylinderGeometry(0.035, 0.035, 2.75, 6).translate(0, 1.37, 0), new THREE.CylinderGeometry(0.28, 0.3, 0.08, 10).translate(0, 0.04, 0)), 'dark'],
    [combine(canopy, valance), 'fabric'],
  ]);
  const chair = (x, z, ry) => {
    const s = new THREE.BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.45, 0);
    const b = new THREE.BoxGeometry(0.42, 0.45, 0.05).translate(0, 0.7, -0.2);
    const l = new THREE.BoxGeometry(0.4, 0.45, 0.36).translate(0, 0.22, 0);
    const g = combine(s, b, l); g.rotateY(ry); g.translate(x, 0, z); return g;
  };
  P.define('tableSet', [
    [combine(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16).translate(0, 0.74, 0), new THREE.CylinderGeometry(0.04, 0.2, 0.72, 8).translate(0, 0.36, 0)), 'white'],
    [combine(chair(0, 0.62, Math.PI), chair(0, -0.62, 0), chair(0.62, 0, -Math.PI / 2), chair(-0.62, 0, Math.PI / 2)), 'timber'],
  ]);
  P.define('sofaSet', [
    [combine(
      new THREE.BoxGeometry(2.2, 0.42, 0.9).translate(0, 0.21, -1.1), new THREE.BoxGeometry(2.2, 0.4, 0.2).translate(0, 0.6, -1.5),
      new THREE.BoxGeometry(0.9, 0.42, 0.9).translate(-1.5, 0.21, 0.1), new THREE.BoxGeometry(0.9, 0.42, 0.9).translate(1.5, 0.21, 0.1),
    ), 'cushion'],
    [new THREE.BoxGeometry(1.1, 0.35, 0.7).translate(0, 0.18, 0), 'timber'],
  ]);
  const posts = [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([x, z]) => new THREE.BoxGeometry(0.12, 2.6, 0.12).translate(x, 1.3, z));
  const curt = [];
  for (const [x, z, ry] of [[-1.3, 0, Math.PI / 2], [1.3, 0, Math.PI / 2], [0, -1.3, 0]]) {
    const c = new THREE.PlaneGeometry(2.5, 2.4, 6, 1);
    const p = c.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.05);
    c.computeVertexNormals(); c.rotateY(ry); c.translate(x, 1.3, z); curt.push(c);
  }
  P.define('cabana', [
    [combine(...posts, new THREE.BoxGeometry(2.9, 0.18, 2.9).translate(0, 2.68, 0)), 'white'],
    [combine(...curt), 'curtain', { cast: false }],
    [new THREE.BoxGeometry(2.0, 0.45, 1.8).translate(0, 0.23, 0.2), 'cushion'],
  ]);
  P.define('streetLamp', [
    [combine(
      new THREE.CylinderGeometry(0.07, 0.11, 4.6, 8).translate(0, 2.3, 0),
      new THREE.CylinderGeometry(0.2, 0.24, 0.5, 8).translate(0, 0.25, 0),
      new THREE.CylinderGeometry(0.2, 0.08, 0.22, 4).rotateY(Math.PI / 4).translate(0, 5.36, 0),
      new THREE.ConeGeometry(0.28, 0.32, 4).rotateY(Math.PI / 4).translate(0, 5.47 + 0.4, 0),
    ), 'dark'],
    [new THREE.BoxGeometry(0.3, 0.42, 0.3).translate(0, 5.49, 0), 'lamp', { cast: false }],
  ]);
  P.define('sconce', [
    [new THREE.BoxGeometry(0.22, 0.38, 0.22).translate(0, 0, 0.25), 'lamp', { cast: false }],
    [combine(new THREE.BoxGeometry(0.06, 0.06, 0.3).translate(0, -0.15, 0.12), new THREE.ConeGeometry(0.18, 0.18, 4).rotateY(Math.PI / 4).translate(0, 0.27, 0.25)), 'dark'],
  ]);
  P.define('ac', [
    [new THREE.BoxGeometry(1.1, 0.9, 1.1).translate(0, 0.45, 0), 'ac'],
    [new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16).translate(0, 0.92, 0), 'dark'],
  ]);
  P.define('fitness', [ // treadmills behind the gym glass
    [combine(new THREE.BoxGeometry(0.8, 0.25, 1.9).translate(0, 0.12, 0), new THREE.BoxGeometry(0.8, 1.2, 0.1).translate(0, 0.8, -0.9)), 'dark'],
  ]);
  return P;
}

function palmParts() {
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0.15, 3, 0.05), new V3(0.45, 6, 0.1), new V3(0.75, 9, 0.2)]);
  const tr = new THREE.TubeGeometry(curve, 12, 0.2, 7, false);
  const crown = new THREE.SphereGeometry(0.42, 8, 6).translate(0.75, 9.1, 0.2);
  const fronds = [];
  const N = 15;
  for (let i = 0; i < N; i++) {
    const g = new THREE.PlaneGeometry(4.4, 1.0, 10, 1);
    g.translate(2.2, 0, 0);
    const p = g.getAttribute('position');
    const droop = rr(0.07, 0.13);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setZ(k, droop * x * x); }
    g.rotateX(Math.PI / 2 + rr(-0.25, 0.25)); // lay flat, slight twist
    g.rotateZ(rr(0.15, 0.6) * (i % 3 === 0 ? 1.4 : 1)); // elevation
    g.rotateY((i / N) * Math.PI * 2 + rr(-0.15, 0.15));
    g.translate(0.75, 9.15, 0.2);
    const nor = g.getAttribute('normal');
    for (let k = 0; k < nor.count; k++) nor.setXYZ(k, 0, 1, 0);
    fronds.push(g);
  }
  return [[combine(tr, crown), 'palmBark'], [combine(...fronds), 'palmFrond']];
}

export { mtxW };
