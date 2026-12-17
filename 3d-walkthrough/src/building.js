// The palazzo, laid out from the concept floor plans:
//  U-shaped G+9 block, retail arcade podium at the front, raised pool deck (Level 1)
//  in the courtyard, 9 residential floors, rooftop sky club, rear arrival with two
//  parking ramps at the rear corners. Front (boulevard) faces +z, rear road is -z.
import * as THREE from 'three';
import {
  face, at, place, mtx, mtxW, boxF, boxW, planeF, archShape, archPath, rectPath, shapeGeo, extrudeAlong, seed,
} from './geo.js';
import { rand, rr } from './textures.js';

export const D = {
  X: 48,      // half width (east-west), metres
  ZF: 36,     // podium front face (boulevard side)
  ZW: 28,     // front face of the two residential wings
  ZB: -40,    // rear facade
  CX: 26,     // courtyard half width
  CZ: -24,    // courtyard rear face
  Y0: 8,      // podium roof = pool deck = Level 1 floor
  FH: 3.5,    // floor height
  N: 9,       // residential floors (L1..L9) -> 9 x 20 = 180 homes
};
D.TOP = D.Y0 + D.N * D.FH; // 39.5
D.ROOF = D.TOP + 0.5;      // roof deck level

const W = { Pc: 1.7, P: 1.1, A: 2.6, B2: 5.2, B3: 7.4 };

function pattern(L, sc, ec) {
  const head = sc ? ['Pc', 'B2', 'P', 'A', 'P'] : ['P', 'A', 'P'];
  const tail = ec ? ['P', 'A', 'P', 'B2', 'Pc'] : ['P', 'A', 'P'];
  const sum = (a) => a.reduce((s, t) => s + W[t], 0);
  let tokens;
  const fixed = sum(head) + sum(tail);
  if (L < fixed + 4) {
    tokens = sc && ec ? ['Pc', 'B2', 'P', 'A', 'P', 'B2', 'Pc'] : [sc ? 'Pc' : 'P', 'B2', 'P', 'A', 'P', 'B2', ec ? 'Pc' : 'P'];
  } else {
    const n = Math.max(1, Math.round((L - fixed + W.P) / (W.B3 + W.P)));
    const mid = ['B3'];
    for (let i = 1; i < n; i++) mid.push('P', 'B3');
    tokens = [...head, ...mid, ...tail];
  }
  const k = L / sum(tokens);
  let u = 0;
  return tokens.map((t) => { const w = W[t] * k; const o = { t, u0: u, w }; u += w; return o; });
}

export function buildBuilding({ B, P, glows, detail = 'high' }) {
  const { X, ZF, ZW, ZB, CX, CZ, Y0, FH, N, TOP, ROOF } = D;

  // classic vase baluster; fewer facets on phones (there are ~2000 of them)
  const lathe = new THREE.LatheGeometry((detail === 'high'
    ? [[0.09, 0], [0.09, 0.05], [0.05, 0.16], [0.1, 0.4], [0.045, 0.66], [0.075, 0.74], [0.075, 0.79]]
    : [[0.08, 0], [0.05, 0.16], [0.1, 0.4], [0.045, 0.68], [0.075, 0.79]]
  ).map(([x, y]) => new THREE.Vector2(x, y)), detail === 'high' ? 6 : 4);
  P.define('baluster', [[lathe, 'smooth']]);

  const glassSeed = (g, lit = rand(), warm = rand(), cur = rand(), bright = rand()) => seed(g, lit, warm, cur, bright);

  // ---------------------------------------------------------------- masses
  B.add('stone', boxW(-X + 0.8, 0, -30, X - 0.8, 6.4, ZF - 0.8));
  B.add('stone', boxW(-X + 0.8, 0, ZB + 0.8, -42.2, Y0, -30));
  B.add('stone', boxW(-33.8, 0, ZB + 0.8, 33.8, Y0, -30));
  B.add('stone', boxW(42.2, 0, ZB + 0.8, X - 0.8, Y0, -30));
  B.add('stone', boxW(-X + 0.8, 6.4, -30, X - 0.8, Y0, CZ)); // under the rear block
  B.add('wall', boxW(-X, Y0, ZB, -CX, TOP, ZW));
  B.add('wall', boxW(CX, Y0, ZB, X, TOP, ZW));
  B.add('wall', boxW(-CX, Y0, ZB, CX, TOP, CZ));
  for (const [x0, x1, z0, z1] of [[-X, -CX, ZB, ZW], [CX, X, ZB, ZW], [-CX, CX, ZB, CZ]]) {
    B.add('roofDeck', boxW(x0 + 0.05, TOP, z0 + 0.05, x1 - 0.05, ROOF, z1 - 0.05));
  }

  // ---------------------------------------------------------------- podium (ground floor)
  const cornice = corniceProfile(0.7, 0.55);
  function arcadeWall(f, openings, mat, { H = Y0, thick = 0.8 } = {}) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(f.L, 0); s.lineTo(f.L, H); s.lineTo(0, H); s.lineTo(0, 0);
    for (const o of openings) {
      s.holes.push(o.kind === 'rect' ? rectPath(o.u - o.w / 2, o.sill || 0, o.w, o.h) : archPath(o.w, o.h, o.u - o.w / 2, o.sill || 0));
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, -thick);
    B.add(mat, place(g, f, 0, 0, 0));
    for (const o of openings) dressOpening(f, o);
    // plinth, frieze and cornice
    B.add('rustic', boxF(f, f.L / 2, 0.3, 0.06, f.L + 0.1, 0.6, 0.12));
    B.add('smooth', boxF(f, f.L / 2, 6.95, 0.07, f.L + 0.1, 0.7, 0.14));
    B.add('cornice', extrudeAlong(cornice, f, -0.6, f.L + 0.6, Y0 - 0.7));
  }
  function dressOpening(f, o) {
    const sill = o.sill || 0;
    if (o.kind === 'rect') {
      if (o.glass) {
        B.add(o.glass, glassSeed(planeF(f, o.u, sill + o.h / 2, -0.45, o.w, o.h), 1, rand(), 0, rr(0.6, 1)));
        B.add('dark', boxF(f, o.u, sill + o.h * 0.72, -0.4, o.w, 0.07, 0.08));
        B.add('dark', boxF(f, o.u, sill + o.h / 2, -0.4, 0.07, o.h, 0.08));
      }
      // stone surround + small cornice
      B.add('smooth', boxF(f, o.u - o.w / 2 - 0.12, sill + o.h / 2, 0.03, 0.24, o.h, 0.1));
      B.add('smooth', boxF(f, o.u + o.w / 2 + 0.12, sill + o.h / 2, 0.03, 0.24, o.h, 0.1));
      B.add('smooth', boxF(f, o.u, sill + o.h + 0.2, 0.08, o.w + 0.8, 0.28, 0.22));
      B.add('smooth', boxF(f, o.u, sill - 0.08, 0.06, o.w + 0.5, 0.16, 0.16));
      return;
    }
    const r = o.w / 2, spring = sill + o.h - r;
    if (o.glass) {
      const gg = shapeGeo(archShape(o.w, o.h));
      B.add(o.glass, glassSeed(place(gg, f, o.u, sill, -0.5), 1, rand(), 0, rr(0.55, 1)));
      // mullions: transom at the spring line, centre post, two radial bars
      B.add('dark', boxF(f, o.u, spring, -0.45, o.w, 0.09, 0.1));
      B.add('dark', boxF(f, o.u, sill + (o.h - r) / 2, -0.45, 0.08, o.h - r, 0.1));
      for (const a of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
        const bar = new THREE.BoxGeometry(0.07, r, 0.1);
        bar.translate(0, r / 2, 0); bar.rotateZ(a - Math.PI / 2);
        B.add('dark', place(bar, f, o.u, spring, -0.45));
      }
      B.add('dark', boxF(f, o.u - o.w / 2 + 0.04, sill + (o.h - r) / 2, -0.45, 0.08, o.h - r, 0.1));
      B.add('dark', boxF(f, o.u + o.w / 2 - 0.04, sill + (o.h - r) / 2, -0.45, 0.08, o.h - r, 0.1));
    }
    // archivolt moulding and keystone
    const R = r + 0.32;
    const ring = new THREE.Shape();
    ring.moveTo(R, 0); ring.absarc(0, 0, R, 0, Math.PI, false); ring.lineTo(-r, 0); ring.absarc(0, 0, r, Math.PI, 0, true); ring.lineTo(R, 0);
    const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: false, curveSegments: 16 });
    B.add('pier', place(rg, f, o.u, spring, 0));
    B.add('pier', boxF(f, o.u, spring + r + 0.15, 0.12, 0.5, 0.75, 0.24));
    // impost blocks
    B.add('pier', boxF(f, o.u - r - 0.12, spring, 0.06, 0.5, 0.22, 0.16));
    B.add('pier', boxF(f, o.u + r + 0.12, spring, 0.06, 0.5, 0.22, 0.16));
  }

  // Front: 6 + 6 arched retail bays and the grand central arch
  const fFront = face([-X, ZF], [0, 0, 1], 2 * X);
  const frontOpen = [{ u: X, w: 6.4, h: 6.1, glass: 'shopGlass', grand: true }];
  const awnings = [];
  for (let k = 0; k < 6; k++) {
    const wide = k % 2 === 0;
    const u = 6.3 + k * 6.6;
    for (const uu of [u, 2 * X - u]) {
      frontOpen.push({ u: uu, w: wide ? 5.0 : 3.4, h: wide ? 5.9 : 5.3, glass: 'shopGlass', cafe: wide });
      if (wide) awnings.push(uu);
    }
  }
  arcadeWall(fFront, frontOpen, 'stone');
  // pilaster strips between bays
  const strips = [];
  for (let k = 0; k <= 6; k++) { const u = 3.0 + k * 6.6; if (u < X - 4) strips.push(u, 2 * X - u); }
  strips.push(X - 4.4, X + 4.4);
  for (const u of strips) {
    B.add('pier', boxF(fFront, u, 3.3, 0.12, 0.9, 6.0, 0.24));
    P.add('sconce', mtx(fFront, u, 3.7, 0.24));
    glows.push([at(fFront, u, 3.75, 0.55), 1.6]);
  }
  // awnings with scalloped valance
  for (const u of awnings) {
    const w = 5.6, d = 2.7;
    const a = new THREE.PlaneGeometry(w, Math.hypot(d, 0.8), 1, 1);
    a.rotateX(-Math.PI / 2 + Math.atan2(0.8, d)); a.translate(0, -0.4, d / 2);
    B.add('fabric', place(a, fFront, u, 4.3, 0));
    B.add('fabric', planeF(fFront, u, 3.72, d, w, 0.36));
    B.add('fabric', place(new THREE.PlaneGeometry(d, 0.9).rotateY(Math.PI / 2).translate(-w / 2, -0.25, d / 2), fFront, u, 4.3, 0));
    B.add('fabric', place(new THREE.PlaneGeometry(d, 0.9).rotateY(Math.PI / 2).translate(w / 2, -0.25, d / 2), fFront, u, 4.3, 0));
  }
  // brand lettering above the central arch
  B.add('sign', planeF(fFront, X, 6.98, 0.16, 3.9, 0.6));

  // Sides: arcade continues for the front 7 bays, then rear windows
  const fWestP = face([-X, ZB], [-1, 0, 0], ZF - ZB);
  const fEastP = face([X, ZF], [1, 0, 0], ZF - ZB);
  const sideOpen = (frontAtEnd) => {
    const L = ZF - ZB, out = [];
    for (let k = 0; k < 7; k++) {
      const d = 5 + k * 6.6;
      out.push({ u: frontAtEnd ? L - d : d, w: k % 2 ? 3.4 : 4.6, h: k % 2 ? 5.3 : 5.8, glass: 'shopGlass' });
    }
    for (let k = 0; k < 5; k++) {
      const d = L - 8 - k * 5.2;
      out.push({ u: frontAtEnd ? L - d : d, w: 1.8, h: 3.8, sill: 1.3, kind: 'rect', glass: 'glass' });
    }
    return out;
  };
  arcadeWall(fWestP, sideOpen(true), 'stone');
  arcadeWall(fEastP, sideOpen(false), 'stone');
  for (const [f, fe] of [[fWestP, true], [fEastP, false]]) {
    for (let k = 0; k < 7; k++) {
      const d = 5 + k * 6.6 + 3.3;
      const u = fe ? f.L - d : d;
      B.add('pier', boxF(f, u, 3.3, 0.12, 0.9, 6.0, 0.24));
      P.add('sconce', mtx(f, u, 3.7, 0.24));
      glows.push([at(f, u, 3.75, 0.55), 1.6]);
    }
  }

  // Rear: rusticated base, central private lobby entrance, parking ENTRY/EXIT portals
  const fRearP = face([X, ZB], [0, 0, -1], 2 * X);
  const rearOpen = [
    { u: 10, w: 7.6, h: 5.9, portal: true },
    { u: 2 * X - 10, w: 7.6, h: 5.9, portal: true },
    { u: X, w: 4.6, h: 6.1, glass: 'shopGlass' },
  ];
  for (const u of [17.5, 22.5, 27.5, 32.5, 37.5]) {
    rearOpen.push({ u, w: 1.7, h: 3.8, sill: 1.3, kind: 'rect', glass: 'glass' });
    rearOpen.push({ u: 2 * X - u, w: 1.7, h: 3.8, sill: 1.3, kind: 'rect', glass: 'glass' });
  }
  arcadeWall(fRearP, rearOpen, 'rustic');
  // parking tunnels behind the portals
  for (const [u, label] of [[10, 'pEntry'], [2 * X - 10, 'pExit']]) {
    const c = at(fRearP, u, 0, 0);
    const t = new THREE.BoxGeometry(7.5, 8.4, 10.5);
    t.scale(-1, 1, 1); // inside faces
    t.translate(c.x, 1.7, ZB + 5.2);
    B.add('tunnel', t);
    const ramp = new THREE.PlaneGeometry(7.4, 10.8);
    ramp.rotateX(-Math.PI / 2 + Math.atan2(2.4, 10.5));
    ramp.translate(c.x, -1.2, ZB + 5.2);
    B.add('asphalt', ramp);
    for (let k = 0; k < 4; k++) B.add('lamp', boxW(c.x - 2.6, 5.7 - k * 0.6, ZB + 1 + k * 2.6, c.x + 2.6, 5.8 - k * 0.6, ZB + 1.25 + k * 2.6));
    B.add(label, planeF(fRearP, u, 6.55, 0.18, 3.6, 0.68));
    P.add('sconce', mtx(fRearP, u - 4.6, 3.4, 0.05));
    P.add('sconce', mtx(fRearP, u + 4.6, 3.4, 0.05));
    glows.push([at(fRearP, u - 4.6, 3.45, 0.4), 1.6], [at(fRearP, u + 4.6, 3.45, 0.4), 1.6]);
    P.add('topiary', mtx(fRearP, u - 5.8, 0, 0.9));
    P.add('topiary', mtx(fRearP, u + 5.8, 0, 0.9));
  }

  // ---------------------------------------------------------------- Level 1 pool deck
  const deck = new THREE.Shape();
  deck.moveTo(-X + 0.8, -CZ + 0); // shape in (x, -z) plane
  deck.lineTo(X - 0.8, -CZ); deck.lineTo(X - 0.8, -(ZF - 0.8)); deck.lineTo(-X + 0.8, -(ZF - 0.8)); deck.lineTo(-X + 0.8, -CZ);
  const PX = 14, PZ0 = -2, PZ1 = 10; // pool 28 x 12 m
  deck.holes.push(rectPath(-PX, -PZ1, 2 * PX, PZ1 - PZ0));
  const dg = new THREE.ExtrudeGeometry(deck, { depth: 1.6, bevelEnabled: false });
  dg.rotateX(-Math.PI / 2); dg.translate(0, 6.4, 0);
  B.add('paving', dg);
  // basin
  const PY = 6.6;
  B.add('poolTile', boxW(-PX, PY - 0.1, PZ0, PX, PY, PZ1));
  for (const [x0, z0, x1, z1] of [[-PX, PZ0, PX, PZ0 + 0.05], [-PX, PZ1 - 0.05, PX, PZ1], [-PX, PZ0, -PX + 0.05, PZ1], [PX - 0.05, PZ0, PX, PZ1]]) {
    B.add('poolTile', boxW(x0, PY, z0, x1, Y0 - 0.02, z1));
  }
  B.add('poolTile', boxW(-PX, PY, PZ0 + 0.05, -PX + 3, PY + 0.45, PZ1 - 0.05)); // entry step
  const water = new THREE.PlaneGeometry(2 * PX, PZ1 - PZ0);
  water.rotateX(-Math.PI / 2); water.translate(0, Y0 - 0.16, (PZ0 + PZ1) / 2);
  B.add('water', water);
  // coping
  for (const [x0, z0, x1, z1] of [[-PX - 0.5, PZ0 - 0.5, PX + 0.5, PZ0], [-PX - 0.5, PZ1, PX + 0.5, PZ1 + 0.5], [-PX - 0.5, PZ0, -PX, PZ1], [PX, PZ0, PX + 0.5, PZ1]]) {
    B.add('smooth', boxW(x0, Y0, z0, x1, Y0 + 0.06, z1));
  }
  // underwater lights (glow sprites just under the surface along the long sides)
  for (let x = -12; x <= 12; x += 4) { glows.push([new THREE.Vector3(x, Y0 - 0.5, PZ0 + 0.3), 2.2, 'pool'], [new THREE.Vector3(x, Y0 - 0.5, PZ1 - 0.3), 2.2, 'pool']); }

  // ---------------------------------------------------------------- residential facades
  const outer = [
    { f: face([X, ZB], [0, 0, -1], 2 * X), segs: [[0, X - 7, true, false], [X + 7, 2 * X, false, true]], outer: true },
    { f: face([-X, ZB], [-1, 0, 0], ZW - ZB), segs: [[0, ZW - ZB, true, true]], outer: true },
    { f: face([X, ZW], [1, 0, 0], ZW - ZB), segs: [[0, ZW - ZB, true, true]], outer: true },
    { f: face([-X, ZW], [0, 0, 1], X - CX), segs: [[0, X - CX, true, true]], terrace: true },
    { f: face([CX, ZW], [0, 0, 1], X - CX), segs: [[0, X - CX, true, true]], terrace: true },
    { f: face([-CX, ZW], [1, 0, 0], ZW - CZ), segs: [[0, ZW - CZ, true, false]], terrace: true },
    { f: face([CX, CZ], [-1, 0, 0], ZW - CZ), segs: [[0, ZW - CZ, false, true]], terrace: true },
    { f: face([-CX, CZ], [0, 0, 1], 2 * CX), segs: [[0, CX - 6, false, false], [CX + 6, 2 * CX, false, false]], terrace: true },
  ];
  const topCornice = corniceProfile(1.2, 1.05);
  for (const F of outer) {
    for (const [u0, u1, sc, ec] of F.segs) {
      for (const tk of pattern(u1 - u0, sc, ec)) bay(F.f, u0 + tk.u0, tk.w, tk.t, F);
    }
    B.add('cornice', extrudeAlong(topCornice, F.f, -1.05, F.f.L + 1.05, TOP - 0.2));
    balustrade(F.f, 0.3, F.f.L - 0.3, TOP + 1.0, -0.25, { piers: 6 });
  }

  function bay(f, u0, w, t, F) {
    const uc = u0 + w / 2, H = TOP - Y0;
    if (t === 'P' || t === 'Pc') {
      const d = t === 'Pc' ? 0.6 : 0.45;
      B.add('pier', boxF(f, uc, Y0 + H / 2, d / 2, w, H, d));
      B.add('pier', boxF(f, uc, TOP - 0.45, d / 2 + 0.08, w + 0.3, 0.5, d + 0.16));
      B.add('pier', boxF(f, uc, TOP - 0.85, d / 2 + 0.04, w + 0.12, 0.3, d + 0.08));
      B.add('pier', boxF(f, uc, Y0 + 0.35, d / 2 + 0.06, w + 0.2, 0.7, d + 0.12));
      if (t === 'Pc') for (let y = Y0 + 1.6; y < TOP - 1.5; y += 1.4) B.add('pier', boxF(f, uc, y, d + 0.04, w + 0.08, 0.6, 0.1)); // quoins
      return;
    }
    if (t === 'A') {
      B.add('dark', boxF(f, uc, Y0 + H / 2, 0.03, w - 0.25, H, 0.06));
      const ww = w * 0.64;
      for (let i = 0; i < N; i++) {
        const base = Y0 + i * FH;
        const top = i === N - 1;
        const hh = FH * 0.74;
        let g;
        if (top) g = place(shapeGeo(archShape(ww, hh + ww * 0.25)), f, uc, base + 0.45, 0.075);
        else g = planeF(f, uc, base + 0.45 + hh / 2, 0.075, ww, hh);
        B.add('glass', glassSeed(g));
        B.add('dark', boxF(f, uc, base + 0.45 + hh * 0.7, 0.1, ww, 0.06, 0.06));
        B.add('dark', boxF(f, uc, base + 0.45 + hh / 2, 0.1, 0.06, hh, 0.06));
        if (i > 0) {
          B.add('railing', planeF(f, uc, base + 0.62, 0.32, ww + 0.2, 0.95, (ww + 0.2) / 1.2, 1));
          B.add('dark', boxF(f, uc, base + 1.1, 0.32, ww + 0.25, 0.05, 0.07));
        }
      }
      return;
    }
    // balcony bays
    const k = t === 'B3' ? 3 : 2;
    const dw = Math.min(1.75, (w - 0.6) / k - 0.5);
    const dh = 2.6;
    for (let i = 0; i < N; i++) {
      const base = Y0 + i * FH;
      const lit = rand(), warm = rand(), cur = rand(), br = rand(); // one apartment, one mood
      for (let j = 0; j < k; j++) {
        const u = u0 + (w * (j + 0.5)) / k;
        B.add('glass', glassSeed(planeF(f, u, base + 0.12 + dh / 2, 0.05, dw, dh), lit, warm, cur, br));
        // frame
        B.add('dark', boxF(f, u - dw / 2, base + 0.12 + dh / 2, 0.08, 0.08, dh, 0.08));
        B.add('dark', boxF(f, u + dw / 2, base + 0.12 + dh / 2, 0.08, 0.08, dh, 0.08));
        B.add('dark', boxF(f, u, base + 0.12 + dh, 0.08, dw + 0.08, 0.08, 0.08));
        B.add('dark', boxF(f, u, base + 0.12 + dh / 2, 0.08, 0.05, dh, 0.07));
        B.add('dark', boxF(f, u, base + 0.12 + dh * 0.78, 0.08, dw, 0.05, 0.07));
        // stone architrave with a small cornice
        B.add('smooth', boxF(f, u - dw / 2 - 0.1, base + 0.12 + dh / 2, 0.04, 0.18, dh + 0.1, 0.08));
        B.add('smooth', boxF(f, u + dw / 2 + 0.1, base + 0.12 + dh / 2, 0.04, 0.18, dh + 0.1, 0.08));
        B.add('smooth', boxF(f, u, base + dh + 0.32, 0.08, dw + 0.55, 0.2, 0.16));
      }
      const noBalcony = i === 0 && F.terrace;
      if (!noBalcony) {
        const bw = w - 0.3, bd = 1.45;
        B.add('balconySoffit', boxF(f, uc, base - 0.1, bd / 2, bw, 0.2, bd));
        B.add('smooth', boxF(f, uc, base + 0.02, bd + 0.02, bw + 0.06, 0.08, 0.08));
        for (const s of [-1, 1]) B.add('smooth', boxF(f, uc + s * (bw / 2 - 0.25), base - 0.4, 0.3, 0.22, 0.4, 0.6)); // corbels
        B.add('railing', planeF(f, uc, base + 0.53, bd - 0.04, bw - 0.1, 1.0, (bw - 0.1) / 1.2, 1));
        B.add('dark', boxF(f, uc, base + 1.04, bd - 0.04, bw - 0.05, 0.05, 0.07));
        for (const s of [-1, 1]) {
          const side = new THREE.PlaneGeometry(bd - 0.1, 1.0);
          const uv = side.getAttribute('uv'); for (let q = 0; q < uv.count; q++) uv.setX(q, uv.getX(q) * (bd / 1.2));
          side.rotateY(Math.PI / 2); side.translate(s * (bw / 2 - 0.06), 0, (bd - 0.1) / 2);
          B.add('railing', place(side, f, uc, base + 0.53, 0));
        }
        if (rand() < 0.75) P.add('potShrub', mtx(f, uc - bw / 2 + 0.45, base, 0.45, rr(0.9, 1.2), rr(0.9, 1.3), rr(0.9, 1.2)));
        if (rand() < 0.55) P.add('potShrub', mtx(f, uc + bw / 2 - 0.45, base, 0.45, rr(0.9, 1.2), rr(0.9, 1.3), rr(0.9, 1.2)));
      } else {
        // terrace homes at deck level: planters for privacy
        B.add('planter', boxF(f, uc, Y0 + 0.35, 1.9, w - 0.6, 0.7, 0.8));
        B.add('hedge', boxF(f, uc, Y0 + 0.95, 1.9, w - 0.8, 0.6, 0.6));
      }
    }
  }

  // ---------------------------------------------------------------- porticoes
  portico(face([X, ZB], [0, 0, -1], 2 * X), X, { rear: true });
  portico(face([-CX, CZ], [0, 0, 1], 2 * CX), CX, { rear: false });

  function portico(f, uc, { rear }) {
    const pw = 14, pd = 1.6, top = TOP + 2.0;
    B.add('smooth', boxF(f, uc, (Y0 + top) / 2, pd / 2, pw, top - Y0, pd));
    B.add('cornice', extrudeAlong(topCornice, f, uc - pw / 2 - 1.2, uc + pw / 2 + 1.2, top - 0.2).translate(f.N.x * pd, 0, f.N.z * pd));
    // tall arched atrium window
    const gw = 5.2, gy0 = Y0 + 0.15, gh = 27.4;
    B.add('atrium', glassSeed(place(shapeGeo(archShape(gw, gh), 20), f, uc, gy0, pd + 0.03), 1, 0.7, 0, 1));
    const spring = gy0 + gh - gw / 2;
    for (const du of [-gw / 4, 0, gw / 4]) B.add('dark', boxF(f, uc + du, (gy0 + spring) / 2, pd + 0.07, 0.09, spring - gy0, 0.1));
    for (let y = gy0 + FH - 0.15; y < spring; y += FH) B.add('dark', boxF(f, uc, y, pd + 0.07, gw, 0.22, 0.12));
    for (const a of [0.35, 0.8, 1.25, 1.57, 1.89, 2.34, 2.79]) {
      const bar = new THREE.BoxGeometry(0.08, gw / 2, 0.1); bar.translate(0, gw / 4, 0); bar.rotateZ(a - Math.PI / 2);
      B.add('dark', place(bar, f, uc, spring, pd + 0.07));
    }
    B.add('dark', boxF(f, uc, spring, pd + 0.07, gw, 0.1, 0.1));
    // moulded surround
    const R = gw / 2 + 0.55, r = gw / 2;
    const ring = new THREE.Shape();
    ring.moveTo(R, 0); ring.absarc(0, 0, R, 0, Math.PI, false); ring.lineTo(-r, 0); ring.absarc(0, 0, r, Math.PI, 0, true); ring.lineTo(R, 0);
    B.add('pier', place(new THREE.ExtrudeGeometry(ring, { depth: 0.2, bevelEnabled: false, curveSegments: 20 }), f, uc, spring, pd));
    for (const s of [-1, 1]) B.add('pier', boxF(f, uc + s * (r + 0.27), (gy0 + spring) / 2, pd + 0.1, 0.55, spring - gy0, 0.2));
    // paired giant-order columns
    const cTop = TOP - 2.6;
    for (const s of [-1, 1]) for (const off of [3.9, 5.6]) {
      column(f, uc + s * off, Y0, cTop, pd + 0.65, 0.48);
    }
    B.add('pier', boxF(f, uc, cTop + 0.75, pd + 0.6, pw + 0.4, 1.5, 1.4)); // entablature
    B.add('cornice', boxF(f, uc, cTop + 1.6, pd + 0.7, pw + 0.9, 0.3, 1.6));
    // crown: pediment above the roofline with gilded crest
    if (rear) {
      const tri = new THREE.Shape();
      tri.moveTo(-pw / 2 - 0.5, 0); tri.lineTo(pw / 2 + 0.5, 0); tri.lineTo(0, 3.6); tri.lineTo(-pw / 2 - 0.5, 0);
      B.add('smooth', place(new THREE.ExtrudeGeometry(tri, { depth: pd + 0.6, bevelEnabled: false }), f, uc, top + 1.0, 0));
      const triIn = new THREE.Shape();
      triIn.moveTo(-pw / 2 + 0.3, 0); triIn.lineTo(pw / 2 - 0.3, 0); triIn.lineTo(0, 3.0); triIn.lineTo(-pw / 2 + 0.3, 0);
      B.add('cornice', place(new THREE.ExtrudeGeometry(triIn, { depth: 0.18, bevelEnabled: false }), f, uc, top + 1.15, pd + 0.6));
    } else {
      const seg = new THREE.Shape();
      const half = pw / 2 + 0.3, sag = 3.2, rad = (half * half + sag * sag) / (2 * sag);
      seg.moveTo(-half, 0); seg.lineTo(half, 0);
      seg.absarc(0, sag - rad, rad, Math.atan2(rad - sag, half), Math.PI - Math.atan2(rad - sag, half), false);
      B.add('smooth', place(new THREE.ExtrudeGeometry(seg, { depth: pd + 0.6, bevelEnabled: false, curveSegments: 20 }), f, uc, top + 1.0, 0));
      B.add('cornice', boxF(f, uc, top + 1.12, pd + 0.75, pw + 1.0, 0.25, 0.3));
    }
    const crest = new THREE.TorusGeometry(0.85, 0.12, 8, 28);
    B.add('gold', place(crest, f, uc, top + 2.45, pd + 0.7));
    B.add('gold', place(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 20).rotateX(Math.PI / 2), f, uc, top + 2.45, pd + 0.66));
    glows.push([at(f, uc, top + 2.45, pd + 1.2), 1.4, 'gold']);

    if (rear) {
      // ground-floor entrance: columns, balcony, lanterns, brand plate, topiaries
      for (const s of [-1, 1]) {
        column(f, uc + s * 3.4, 0.0, 6.0, 1.2, 0.34);
        P.add('sconce', mtx(f, uc + s * 4.7, 3.6, 0.05));
        glows.push([at(f, uc + s * 4.7, 3.65, 0.4), 1.8]);
        P.add('topiary', mtx(f, uc + s * 6.2, 0, 1.4));
      }
      B.add('pier', boxF(f, uc, 6.55, 1.2, 8.6, 1.0, 2.6));
      B.add('sign', planeF(f, uc, 6.55, 2.52, 4.2, 0.66));
      balustrade(f, uc - 4.2, uc + 4.2, 7.05, 2.3, { piers: 3 });
      // canopy steps
      B.add('smooth', boxF(f, uc, 0.08, 2.2, 9, 0.16, 4.4));
      B.add('smooth', boxF(f, uc, 0.2, 1.5, 7, 0.16, 3));
    } else {
      // courtyard: pergola lounge in front of the atrium doors
    }
  }

  function column(f, u, y0, y1, n, r) {
    const h = y1 - y0 - 1.3;
    B.add('pier', boxF(f, u, y0 + 0.3, n, r * 2.6, 0.6, r * 2.6));
    B.add('pier', place(new THREE.CylinderGeometry(r * 1.15, r * 1.25, 0.3, 18), f, u, y0 + 0.75, n));
    B.add('pier', place(new THREE.CylinderGeometry(r * 0.88, r, h, 18), f, u, y0 + 0.9 + h / 2, n));
    B.add('pier', place(new THREE.CylinderGeometry(r * 1.45, r * 0.88, 0.5, 18), f, u, y1 - 0.1, n));
    B.add('pier', boxF(f, u, y1 + 0.25, n, r * 3.2, 0.3, r * 3.2));
  }

  // ---------------------------------------------------------------- balustrades
  function balustrade(f, u0, u1, y, n, { piers = 5 } = {}) {
    const len = u1 - u0;
    B.add('smooth', boxF(f, (u0 + u1) / 2, y + 0.08, n, len, 0.16, 0.42));
    B.add('smooth', boxF(f, (u0 + u1) / 2, y + 1.02, n, len, 0.14, 0.38));
    const step = 0.34;
    const cnt = Math.floor(len / step);
    for (let i = 0; i < cnt; i++) {
      const u = u0 + (i + 0.5) * (len / cnt);
      P.add('baluster', mtx(f, u, y + 0.16, n));
    }
    const np = Math.max(2, Math.round(len / piers) + 1);
    for (let i = 0; i < np; i++) {
      const u = u0 + (i * len) / (np - 1);
      B.add('smooth', boxF(f, u, y + 0.55, n, 0.46, 1.1, 0.46));
    }
  }

  // terrace balustrade along the boulevard edge of the pool deck
  balustrade(fFront, 0.8, 2 * X - 0.8, Y0, -0.3, { piers: 6 });
  for (const f of [fWestP, fEastP]) balustrade(f, f === fWestP ? 68.3 : 0.8, f === fWestP ? 75.2 : 7.7, Y0, -0.3, { piers: 3 });

  // ---------------------------------------------------------------- courtyard landscape (Level 1)
  // pergola + lounge between pool and atrium
  pergola(-7, Y0, -11.5, 7, Y0, -5.5, 3.2);
  P.add('sofaSet', mtxW(0, Y0, -8.4, 0));
  for (const x of [-6.2, -2, 2, 6.2]) P.add('bloomTall', mtxW(x, Y0 + 3.0, rr(-11, -6), rand() * 6, 0.7, 0.45, 0.7));
  // loungers
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) P.add('lounger', mtxW(s * (4.2 + i * 1.9), Y0, PZ0 - 2.6, 0));
    for (let i = 0; i < 6; i++) P.add('lounger', mtxW(s * (PX + 2.4), Y0, PZ0 + 0.4 + i * 1.95, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    for (const z of [PZ0 + 1.4, PZ0 + 5.3, PZ0 + 9.2]) P.add('umbrella', mtxW(s * (PX + 4.4), Y0, z, 0));
    P.add('cabana', mtxW(s * 20.5, Y0, -6, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    P.add('cabana', mtxW(s * 20.5, Y0, 13, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    P.add('umbrella', mtxW(s * 9, Y0, PZ0 - 4.2, 0));
    // dining terrace toward the boulevard
    for (const x of [8.5, 13.5, 18.5]) for (const z of [17, 21.5]) P.add('tableSet', mtxW(s * x, Y0, z, rand()));
    for (const x of [11, 18.5]) P.add('umbrella', mtxW(s * x, Y0, 19.2, 0));
    // olive trees in stone planters
    for (const [x, z] of [[6, 14], [20, 26], [21.5, 2.5], [11, -14.5], [22, -17]]) {
      P.add('treePlanter', mtxW(s * x, Y0, z, 0));
      P.add('olive', mtxW(s * x, Y0 + 0.65, z, rand() * 6, rr(0.95, 1.25)));
    }
    // cypress pairs on the central axis
    for (const z of [13.5, 27]) P.add('cypress', mtxW(s * 2.6, Y0, z, rand() * 6, 0.9, rr(0.85, 1.0), 0.9));
    // privacy hedges along the wing facades
    B.add('planter', boxW(s > 0 ? CX - 3.4 : -CX + 0.2, Y0, -22, s > 0 ? CX - 0.2 : -CX + 3.4, Y0 + 0.5, -19));
  }
  // planting bed behind the front balustrade
  for (const s of [-1, 1]) {
    B.add('planter', boxW(s > 0 ? 4 : -CX, Y0, ZF - 3.6, s > 0 ? CX : -4, Y0 + 0.55, ZF - 1.4));
    B.add('hedge', boxW(s > 0 ? 4.2 : -CX + 0.2, Y0 + 0.55, ZF - 3.4, s > 0 ? CX - 0.2 : -4.2, Y0 + 1.25, ZF - 1.6));
    for (let x = 6; x < CX; x += 4.2) P.add('bloom', mtxW(s * x, Y0 + 0.9, ZF - 2.5, rand() * 6, 0.8, 0.7, 0.8));
    // terrace in front of the wings
    for (const x of [30, 36, 42]) { P.add('tableSet', mtxW(s * x, Y0, ZW + 3.2, rand())); P.add('potShrub', mtxW(s * (x + 3), Y0, ZW + 1.2, 0, 1.6, 1.8, 1.6)); }
    P.add('umbrella', mtxW(s * 33, Y0, ZW + 3.4, 0)); P.add('umbrella', mtxW(s * 39, Y0, ZW + 3.4, 0));
  }

  // ---------------------------------------------------------------- roof: sky club
  const R = ROOF;
  for (const s of [-1, 1]) {
    // glass pavilion at the front of each wing (restaurant west, gym east)
    const x0 = s < 0 ? -46.5 : 27.5, x1 = s < 0 ? -27.5 : 46.5, z0 = 11, z1 = 26.5;
    pavilion(x0, z0, x1, z1, 4.0);
    if (s < 0) { for (let x = x0 + 2; x < x1 - 1; x += 3) for (let z = z0 + 2.5; z < z1 - 1; z += 3.5) P.add('tableSet', mtxW(x, R, z, rand())); }
    else { for (let x = x0 + 2; x < x1 - 1; x += 2.2) P.add('fitness', mtxW(x, R, z1 - 3, 0)); for (let x = x0 + 2.5; x < x1 - 1; x += 3) P.add('fitness', mtxW(x, R, z0 + 4, Math.PI)); }
    // lounge terraces along the wing
    const cx = s * (X + CX) / 2;
    pergola(cx - 6.5, R, -19, cx + 6.5, R, -11, 3.0);
    P.add('sofaSet', mtxW(cx - 3, R, -15, 0)); P.add('sofaSet', mtxW(cx + 3.4, R, -15, 0));
    for (const z of [-4, 3]) { P.add('sofaSet', mtxW(cx, R, z, s > 0 ? -Math.PI / 2 : Math.PI / 2)); }
    for (const z of [-6, 0, 6]) { P.add('umbrella', mtxW(cx + s * 4.5, R, z, 0)); P.add('tableSet', mtxW(cx + s * 4.5, R, z, rand())); }
    for (const z of [-8.5, 8.5, -22]) { P.add('treePlanter', mtxW(cx - s * 6.5, R, z, 0)); P.add('olive', mtxW(cx - s * 6.5, R + 0.65, z, rand() * 6, 1.1)); }
    // service corner: AC condensers and bougainvillea
    for (let i = 0; i < 4; i++) P.add('ac', mtxW(s * (44.5 - (i % 2) * 1.6), R, -37.5 + Math.floor(i / 2) * 1.6, 0));
    P.add('bloomTall', mtxW(s * 38.5, R, -36.5, rand() * 6, 1.1));
    P.add('bloomTall', mtxW(s * 46, R, 8.5, rand() * 6, 0.9));
    P.add('bloomTall', mtxW(s * 28, R, 8.5, rand() * 6, 0.9));
  }
  // rear block: hip-roofed sky lounge over the portico, flanking lounges
  B.add('smooth', boxW(-8.5, R, -39, 8.5, R + 4.6, -27.5));
  B.add('atrium', glassSeed(planeF(face([-CX, -27.5], [0, 0, 1], 2 * CX), CX, R + 2.2, 0.02, 13, 3.6), 1, 0.6, 0, 0.9));
  const hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); hip.rotateY(Math.PI / 4); hip.scale(18.4, 3.4, 13.0); hip.translate(0, R + 4.6 + 1.7, -33.25);
  B.add('zinc', hip);
  B.add('cornice', boxW(-9.2, R + 4.5, -39.6, 9.2, R + 4.75, -26.9));
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -23.5 : 9.8, x1 = s < 0 ? -9.8 : 23.5;
    B.add('smooth', boxW(x0, R, -39, x1, R + 3.6, -31));
    B.add('zinc', boxW(x0 - 0.4, R + 3.6, -39.4, x1 + 0.4, R + 3.9, -30.4));
    B.add('shopGlass', glassSeed(planeF(face([-CX, -31], [0, 0, 1], 2 * CX), (x0 + x1) / 2 + CX, R + 1.7, 0.02, x1 - x0 - 1, 3.0), 1, 0.4, 0, 0.8));
    for (const x of [s * 12.5, s * 17, s * 21.5]) { P.add('umbrella', mtxW(x, R, -28, 0)); P.add('tableSet', mtxW(x, R, -28, rand())); }
    P.add('bloomTall', mtxW(s * 24.5, R, -26.5, rand() * 6, 0.9));
  }

  function pergola(x0, y, z0, x1, _y, z1, h) {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1]]) {
      B.add('white', boxW(x - 0.14, y, z - 0.14, x + 0.14, y + h, z + 0.14));
    }
    B.add('white', boxW(x0 - 0.3, y + h, z0 - 0.15, x1 + 0.3, y + h + 0.3, z0 + 0.15));
    B.add('white', boxW(x0 - 0.3, y + h, z1 - 0.15, x1 + 0.3, y + h + 0.3, z1 + 0.15));
    for (let x = x0; x <= x1 + 0.01; x += 0.6) B.add('white', boxW(x - 0.05, y + h + 0.3, z0 - 0.6, x + 0.05, y + h + 0.5, z1 + 0.6));
  }
  function pavilion(x0, z0, x1, z1, h) {
    const y = R;
    const fs = [face([x0, z1], [0, 0, 1], x1 - x0), face([x1, z0], [0, 0, -1], x1 - x0), face([x0, z0], [-1, 0, 0], z1 - z0), face([x1, z1], [1, 0, 0], z1 - z0)];
    for (const f of fs) {
      B.add('shopGlass', glassSeed(planeF(f, f.L / 2, y + h / 2, 0, f.L, h), 1, 0.5, 0, 0.75));
      const nPost = Math.round(f.L / 3);
      for (let i = 0; i <= nPost; i++) B.add('dark', boxF(f, (i * f.L) / nPost, y + h / 2, 0.02, 0.14, h, 0.14));
      B.add('dark', boxF(f, f.L / 2, y + 0.06, 0.02, f.L, 0.12, 0.16));
    }
    // roof frame with louvres (pergola style)
    B.add('dark', boxW(x0 - 0.6, y + h, z0 - 0.6, x1 + 0.6, y + h + 0.45, z0 - 0.2));
    B.add('dark', boxW(x0 - 0.6, y + h, z1 + 0.2, x1 + 0.6, y + h + 0.45, z1 + 0.6));
    B.add('dark', boxW(x0 - 0.6, y + h, z0 - 0.6, x0 - 0.2, y + h + 0.45, z1 + 0.6));
    B.add('dark', boxW(x1 + 0.2, y + h, z0 - 0.6, x1 + 0.6, y + h + 0.45, z1 + 0.6));
    for (let x = x0; x <= x1; x += 0.55) B.add('white', boxW(x - 0.06, y + h + 0.05, z0 - 0.2, x + 0.06, y + h + 0.4, z1 + 0.2));
    B.add('roofDeck', boxW(x0, y, z0, x1, y + 0.04, z1));
    for (let x = x0 + 3; x < x1; x += 5) glows.push([new THREE.Vector3(x, y + h - 0.3, (z0 + z1) / 2), 2.5]);
  }
}

// Classical cornice profile in (outward, up) coordinates
function corniceProfile(h, d) {
  const s = new THREE.Shape();
  const p = [
    [0, 0], [0.12 * d, 0], [0.12 * d, 0.18 * h], [0.28 * d, 0.26 * h], [0.38 * d, 0.3 * h], [0.38 * d, 0.46 * h],
    [0.5 * d, 0.5 * h], [0.62 * d, 0.58 * h], [0.92 * d, 0.7 * h], [d, 0.72 * h], [d, 0.92 * h], [1.06 * d, 0.95 * h], [1.06 * d, h], [0, h],
  ];
  s.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) s.lineTo(p[i][0], p[i][1]);
  s.lineTo(0, 0);
  return s;
}
