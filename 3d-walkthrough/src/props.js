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
  // per-card brightness jitter so the crown is not one flat green
  for (const q of list) {
    const k = rr(0.86, 1.12), n = q.getAttribute('position').count;
    q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(k), 3));
  }
  const g = combine(...list);
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), col = g.getAttribute('color');
  const v = new V3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) - c.x, (pos.getY(i) - c.y) * 0.8, pos.getZ(i) - c.z);
    const d = Math.min(1, Math.hypot(v.x / R.x, v.y / R.y, v.z / R.z)); // 0 at the centre, 1 at the skin
    const up = THREE.MathUtils.clamp(0.5 + (pos.getY(i) - c.y) / (2 * R.y), 0, 1);
    // leaves deep inside and underneath the crown get less light (ambient occlusion)
    const ao = THREE.MathUtils.lerp(0.5, 1.0, Math.pow(d, 0.7)) * THREE.MathUtils.lerp(0.78, 1.04, up);
    const k = col.getX(i) * ao;
    col.setXYZ(i, k, k * 1.0, k * 0.96);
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
    [cards({ n: 78, center: [0, 4.8, 0], radii: [2.6, 2.0, 2.6], size: [1.2, 1.9] }), 'leafBroad'],
  ]);
  P.define('broadFar', [
    [new THREE.CylinderGeometry(0.16, 0.3, 3.4, 5, 1, true).translate(0, 1.7, 0), 'bark', { cast: false }],
    [cards({ n: 10, center: [0, 5.0, 0], radii: [2.8, 2.2, 2.8], size: [2.8, 3.6] }), 'leafBroad', { cast: false }],
  ]);
  // olive: gnarled multi-stem trunk, silvery crown made of several clumps
  P.define('olive', [
    [combine(trunk(0.24, 0.14, 1.5, 0.1, 7), trunk(0.11, 0.06, 1.6, 0.65, 5, 1.2), trunk(0.11, 0.06, 1.6, -0.55, 5, 1.3),
      trunk(0.09, 0.05, 1.3, 0.3, 5, 1.4).rotateY(1.6)), 'bark'],
    [combine(
      cards({ n: 34, center: [0, 2.75, 0], radii: [1.5, 0.85, 1.5], size: [0.8, 1.2] }),
      cards({ n: 14, center: [0.9, 2.45, 0.3], radii: [0.9, 0.6, 0.9], size: [0.8, 1.2] }),
      cards({ n: 14, center: [-0.8, 2.55, -0.4], radii: [0.9, 0.6, 0.9], size: [0.8, 1.2] }),
    ), 'leafOlive'],
  ]);
  // Italian stone pine: tall bare trunk and a flat umbrella canopy
  {
    const tr = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0.2, 2.5, 0), new V3(0.5, 5, 0.1), new V3(0.6, 6.6, 0.2)]), 10, 0.26, 7);
    const br = [trunk(0.13, 0.07, 2.4, 0.9, 5, 0).translate(0.6, 5.9, 0.2), trunk(0.13, 0.07, 2.4, -0.85, 5, 0).translate(0.5, 5.8, 0.1),
      trunk(0.11, 0.06, 2.0, 0.8, 5, 0).rotateY(1.8).translate(0.55, 6.0, 0.2)];
    const crown = [];
    for (const [x, z, r] of [[0.6, 0.2, 2.2], [-1.4, 0.3, 1.5], [2.3, -0.4, 1.5], [0.4, 1.9, 1.5], [0.7, -1.7, 1.5]]) {
      crown.push(cards({ n: 16, center: [x, 7.35, z], radii: [r, 0.55, r], size: [1.1, 1.7] }));
    }
    P.define('stonePine', [[combine(tr, ...br), 'bark'], [combine(...crown), 'leafPine']]);
  }
  P.define('datePalm', palmParts({ height: 5.2, r: 0.4, lean: 0.1, n: 34, len: 4.4, crown: 0.5, width: 1.25, nuts: false }));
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
  P.define('palm', palmParts({ n: 30 }));
  // tall coconut palm with a curved trunk and arching fronds (resort courtyard)
  P.define('coco', palmParts({ height: 10.5, r: 0.2, lean: 1.35, n: 34, len: 4.6, crown: 0.32, width: 1.45 }));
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
  // large classical planter: plinth, body, moulded lip (tree sits at y = 0.95)
  P.define('bigPlanter', [
    [combine(
      new THREE.BoxGeometry(2.1, 0.18, 2.1).translate(0, 0.09, 0),
      new THREE.BoxGeometry(1.8, 0.62, 1.8).translate(0, 0.49, 0),
      new THREE.BoxGeometry(2.05, 0.16, 2.05).translate(0, 0.88, 0),
    ), 'planter'],
    [new THREE.BoxGeometry(1.75, 0.05, 1.75).translate(0, 0.94, 0), 'soil', { cast: false }],
  ]);
  // balcony trough with greenery spilling over the railing (local z = outward)
  const trough = (kind) => [
    [new THREE.BoxGeometry(1.5, 0.36, 0.34).translate(0, 0.18, 0), 'planter'],
    [combine(
      cards({ n: 8, center: [0, 0.62, 0], radii: [0.72, 0.3, 0.22], size: [0.42, 0.62] }),
      cards({
        n: 7, center: [0, 0.2, 0.36], radii: [0.7, 0.6, 0.12], size: [0.42, 0.7], vertical: 1,
        shape: () => new V3(rr(-0.7, 0.7), rr(-0.45, 0.9), rr(0.36, 0.44)),
      }),
    ), kind],
  ];
  P.define('trough', trough('leafHedge'));
  P.define('troughBloom', trough('leafBloom'));
  // cornice modillion (local z = outward) and roofline urn
  P.define('modillion', [[new THREE.BoxGeometry(0.22, 0.26, 0.62).translate(0, 0, 0.31), 'cornice', { cast: false }]]);
  const urn = new THREE.LatheGeometry([[0.0, 0], [0.16, 0], [0.16, 0.06], [0.07, 0.12], [0.09, 0.2], [0.22, 0.34], [0.2, 0.5], [0.12, 0.58], [0.15, 0.62], [0.05, 0.72], [0.0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  P.define('urn', [[urn, 'smooth']]);
  // Tuscan column for the courtyard colonnade (3.0 m)
  P.define('colCol', [[combine(
    new THREE.BoxGeometry(0.52, 0.22, 0.52).translate(0, 0.11, 0),
    new THREE.CylinderGeometry(0.24, 0.26, 0.14, 14).translate(0, 0.29, 0),
    new THREE.CylinderGeometry(0.16, 0.2, 2.3, 14).translate(0, 1.51, 0),
    new THREE.CylinderGeometry(0.25, 0.17, 0.16, 14).translate(0, 2.74, 0),
    new THREE.BoxGeometry(0.5, 0.12, 0.5).translate(0, 2.88, 0),
  ), 'smooth']]);
  // hanging lantern (glass core + bronze cage)
  P.define('hangLantern', [
    [new THREE.BoxGeometry(0.2, 0.32, 0.2).translate(0, -0.6, 0), 'lamp', { cast: false }],
    [combine(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 4).translate(0, -0.21, 0), new THREE.ConeGeometry(0.19, 0.16, 4).rotateY(Math.PI / 4).translate(0, -0.37, 0),
      new THREE.BoxGeometry(0.26, 0.04, 0.26).translate(0, -0.78, 0)), 'bronze', { cast: false }],
  ]);
  // floor lantern
  P.define('lantern', [
    [new THREE.BoxGeometry(0.26, 0.46, 0.26).translate(0, 0.38, 0), 'lamp', { cast: false }],
    [combine(new THREE.BoxGeometry(0.36, 0.08, 0.36).translate(0, 0.04, 0), new THREE.BoxGeometry(0.36, 0.06, 0.36).translate(0, 0.64, 0),
      new THREE.ConeGeometry(0.22, 0.2, 4).rotateY(Math.PI / 4).translate(0, 0.77, 0),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.BoxGeometry(0.035, 0.56, 0.035).translate(a * 0.16, 0.36, b * 0.16))), 'bronze'],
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
    [loungerFrame, 'walnut'],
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
  // luxury outdoor lounge: 3-seat sofa, two armchairs, travertine coffee table, rug.
  // The sofa back is at -z; people sit facing +z.
  const sofa = (len) => combine(
    new THREE.BoxGeometry(len, 0.28, 0.95).translate(0, 0.2, 0),
    new THREE.BoxGeometry(len + 0.2, 0.62, 0.2).translate(0, 0.39, -0.48),
    new THREE.BoxGeometry(0.16, 0.5, 0.95).translate(-len / 2 - 0.02, 0.33, 0),
    new THREE.BoxGeometry(0.16, 0.5, 0.95).translate(len / 2 + 0.02, 0.33, 0),
  );
  const seatCush = (len) => {
    const k = Math.round(len / 0.8), w = len / k, out = [];
    for (let i = 0; i < k; i++) {
      out.push(new THREE.BoxGeometry(w - 0.04, 0.16, 0.82).translate(-len / 2 + w * (i + 0.5), 0.42, 0.05));
      out.push(new THREE.BoxGeometry(w - 0.08, 0.46, 0.18).rotateX(-0.2).translate(-len / 2 + w * (i + 0.5), 0.72, -0.3));
    }
    return out;
  };
  const arm = (x, z, ry) => [sofa(0.75).rotateY(ry).translate(x, 0, z), ...seatCush(0.75).map((g) => g.rotateY(ry).translate(x, 0, z))];
  const armA = arm(-1.75, 1.15, Math.PI / 2), armB = arm(1.75, 1.15, -Math.PI / 2);
  P.define('loungeSet', [
    [combine(sofa(2.3), armA[0], armB[0]), 'walnut'],
    [combine(...seatCush(2.3), ...armA.slice(1), ...armB.slice(1)), 'linen'],
    [combine(new THREE.BoxGeometry(0.34, 0.3, 0.1).rotateX(-0.3).translate(-0.7, 0.66, -0.12), new THREE.BoxGeometry(0.34, 0.3, 0.1).rotateX(-0.3).translate(0.72, 0.66, -0.12)), 'accent', { cast: false }],
    [new THREE.CylinderGeometry(0.55, 0.5, 0.36, 20).translate(0, 0.18, 1.2), 'smooth'],
    [new THREE.PlaneGeometry(3.6, 2.9).rotateX(-Math.PI / 2).translate(0, 0.012, 0.75), 'rug', { cast: false }],
  ]);
  // canopy daybed
  const dbPosts = [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].map(([x, z]) => new THREE.BoxGeometry(0.09, 2.3, 0.09).translate(x, 1.15, z));
  const drape = [];
  for (const [x, ry] of [[-1.05, Math.PI / 2], [1.05, Math.PI / 2]]) {
    const c = new THREE.PlaneGeometry(0.7, 2.2, 5, 1);
    const p = c.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 14) * 0.04);
    c.computeVertexNormals();
    for (const z of [-0.75, 0.75]) drape.push(c.clone().rotateY(ry).translate(x, 1.2, z));
  }
  P.define('daybed', [
    [combine(...dbPosts, new THREE.BoxGeometry(2.3, 0.1, 2.3).translate(0, 2.35, 0), new THREE.BoxGeometry(2.1, 0.3, 2.1).translate(0, 0.15, 0)), 'walnut'],
    [combine(new THREE.BoxGeometry(1.95, 0.22, 1.95).translate(0, 0.41, 0), new THREE.BoxGeometry(1.9, 0.4, 0.22).rotateX(-0.25).translate(0, 0.68, -0.8)), 'linen'],
    [combine(new THREE.BoxGeometry(0.45, 0.32, 0.12).rotateX(-0.3).translate(-0.5, 0.66, -0.6), new THREE.BoxGeometry(0.45, 0.32, 0.12).rotateX(-0.3).translate(0.5, 0.66, -0.6)), 'accent', { cast: false }],
    [combine(...drape, new THREE.PlaneGeometry(2.3, 2.3).rotateX(Math.PI / 2).translate(0, 2.3, 0)), 'curtain', { cast: false }],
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

// Tube along a curve with a radius that varies with height (palm trunk with a flared base)
function taperTube(curve, segs, radial, radius, uLen) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [], uv = [], idx = [];
  const P = new V3(), d = new V3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const N = frames.normals[i], B = frames.binormals[i], R = radius(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      pos.push(P.x + d.x * R, P.y + d.y * R, P.z + d.z * R);
      uv.push(t * uLen, (j / radial) * 2);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Coconut-style palm: ringed grey trunk with a flared base, a boot of old frond bases, a cluster
// of nuts and a dense crown of arching pinnate fronds. Each frond is a strip folded into an
// inverted V along its rachis (the leaflets hang down on both sides) that rises and then droops.
// Young fronds stand up in the centre, mature ones arch out, the oldest hang low and a little yellow.
function palmParts({ height = 9, r = 0.2, lean = 0.75, n = 30, len = 4.4, crown: cr = 0.42, width = 1.3, nuts = true }) {
  const H = height, top = new V3(lean, H, lean * 0.27);
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(lean * 0.2, H / 3, 0.05), new V3(lean * 0.6, (2 * H) / 3, 0.1), top]);
  const tr = taperTube(curve, 16, 10, (t) => r * (1 + 0.8 * Math.exp(-t * 16)) * (1 - 0.15 * t), H / 3);
  const boot = new THREE.CylinderGeometry(cr * 0.9, r * 1.05, cr * 1.6, 10, 1).translate(top.x, top.y - cr * 0.55, top.z);
  const fronds = [];
  const SEG = 14, GA = 2.39996; // golden angle spreads fronds evenly around the crown
  for (let i = 0; i < n; i++) {
    const tier = i < n * 0.2 ? 0 : i < n * 0.65 ? 1 : 2; // 0 young (upright), 1 mature, 2 old (hanging)
    const e = tier === 0 ? rr(0.85, 1.2) : tier === 1 ? rr(0.25, 0.6) : rr(-0.15, 0.15);
    const bend = tier === 0 ? rr(0.6, 1.0) : tier === 1 ? rr(1.3, 1.9) : rr(1.6, 2.3);
    const L = len * (tier === 0 ? rr(0.6, 0.8) : rr(0.88, 1.08));
    const Wd = width * (tier === 0 ? 0.8 : 1), fold = tier === 0 ? 0.25 : rr(0.4, 0.55);
    // rachis points: start at elevation e and curve downward
    const pts = [new V3(0, 0, 0)];
    const ang = [];
    for (let k = 0; k < SEG; k++) {
      const a = e - bend * Math.pow((k + 0.5) / SEG, 1.4);
      ang.push(a);
      pts.push(pts[k].clone().add(new V3(Math.cos(a) * (L / SEG), Math.sin(a) * (L / SEG), 0)));
    }
    ang.push(ang[SEG - 1]);
    const pos = [], uv = [], col = [], idx = [];
    const age = tier === 2 ? rr(0.05, 0.25) : 0;
    for (let k = 0; k <= SEG; k++) {
      const s = k / SEG, P = pts[k], a = ang[k];
      const upN = new V3(-Math.sin(a), Math.cos(a), 0);
      for (const side of [-1, 0, 1]) {
        const w = (side * Wd) / 2;
        const p = P.clone().add(new V3(0, 0, w)).addScaledVector(upN, -Math.abs(w) * fold * (0.5 + s));
        pos.push(p.x, p.y, p.z);
        uv.push(s, 0.5 + side * 0.5);
        // darker in the crown, lighter toward the tips; old fronds turn yellowish
        const b = THREE.MathUtils.lerp(0.62, 1.06, Math.pow(s, 0.6));
        col.push(b * (1 + age * 0.6), b * (1 + age * 0.15), b * (1 - age * 0.5));
      }
    }
    for (let k = 0; k < SEG; k++) for (let j = 0; j < 2; j++) {
      const a = k * 3 + j, b = a + 3;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.rotateX(rr(-0.12, 0.12)); // a slight twist
    g.rotateY(i * GA + rr(-0.1, 0.1));
    g.translate(top.x, top.y + 0.1 - tier * 0.12, top.z);
    g.computeVertexNormals();
    // lean the normals upward so the undersides are not black (light passes through leaflets)
    const nor = g.getAttribute('normal'), v = new V3();
    for (let k = 0; k < nor.count; k++) {
      v.set(nor.getX(k), Math.abs(nor.getY(k)) + 0.9, nor.getZ(k)).normalize();
      nor.setXYZ(k, v.x, v.y, v.z);
    }
    fronds.push(g);
  }
  const parts = [[combine(tr, boot), 'palmBark'], [combine(...fronds), 'palmFrond']];
  if (nuts) {
    const ns = [];
    for (let k = 0; k < 7; k++) {
      const a = k * GA, rad = cr * 0.95;
      ns.push(new THREE.SphereGeometry(0.15, 8, 6).scale(1, 1.15, 1).translate(top.x + Math.cos(a) * rad, top.y - cr * 0.5 - (k % 2) * 0.18, top.z + Math.sin(a) * rad));
    }
    parts.push([combine(...ns), 'coconut']);
  }
  return parts;
}

export { mtxW };
