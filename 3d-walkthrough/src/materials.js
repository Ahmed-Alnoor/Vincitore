// Materials. Most are MeshStandardMaterial with small shader patches for:
//  - triplanar mapping (stone and paving need no UVs, scale is in metres)
//  - night lighting (window interiors, facade uplights, balcony soffit glow)
import * as THREE from 'three';
import * as T from './textures.js';

// Shared uniforms, updated by the time-of-day slider and the clock
export const U = {
  uNight: { value: 0 },   // 0 day .. 1 full night
  uDusk: { value: 0 },    // 0..1 lights switching on (window glow during blue hour)
  uTime: { value: 0 },
  uSunView: { value: new THREE.Vector3(0, 1, 0) }, // sun direction in view space (updated each frame)
  uSunCol: { value: new THREE.Color(1, 1, 1) },     // sun colour x intensity, for light through leaves
};

function triplanar(mat, scale, { glow = null, ao = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTri = { value: scale };
    s.uniforms.uNight = U.uNight;
    s.uniforms.uDusk = U.uDusk;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWP = (modelMatrix * wp4).xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTri; uniform float uNight; uniform float uDusk;')
      .replace('#include <map_fragment>', `
        vec3 bw = pow(abs(vWN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec4 tx = texture2D(map, vWP.zy * uTri);
        vec4 ty = texture2D(map, vWP.xz * uTri);
        vec4 tz = texture2D(map, vWP.xy * uTri);
        vec4 texel = tx * bw.x + ty * bw.y + tz * bw.z;
        // large-scale tonal variation so big walls do not look flat
        float lv = sin(vWP.x * 0.07 + vWP.z * 0.05) * sin(vWP.y * 0.11 + vWP.x * 0.03);
        diffuseColor.rgb *= texel.rgb * (1.0 + 0.05 * lv);
        // soft grounding: slightly darker near street level
        diffuseColor.rgb *= mix(0.82, 1.0, smoothstep(0.0, 2.5, vWP.y));
        ${ao}
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${glow || ''}`);
  };
  mat.customProgramCacheKey = () => 'tri' + scale + (glow ? glow.length : 0) + '_' + ao.length;
  return mat;
}

// Warm architectural lighting colour
const WARM = 'vec3(1.0, 0.66, 0.34)';

export function makeMaterials(maxAniso = 8) {
  const stoneMap = T.stoneTexture(true);
  const smoothStone = T.stoneTexture(false);
  const rusticMap = T.stoneTexture(true, true);
  const paveMap = T.pavingTexture();
  const walkMap = T.pavingTexture('#cfc6b6', 3, 'rgba(90,84,74,0.5)');
  const roofMap = T.pavingTexture('#d6c8ae', 5, 'rgba(110,96,76,0.4)');
  const inlayMap = T.inlayTexture();
  const deckMap = T.deckTexture();
  [stoneMap, smoothStone, rusticMap, paveMap, walkMap, roofMap, inlayMap, deckMap].forEach((t) => (t.anisotropy = maxAniso));

  const M = {};

  // Plain stone (cornices, podium, ornaments): faint ambient wash at night
  M.stone = triplanar(new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.82, color: 0xffffff }), 1 / 2.4, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.035 * diffuseColor.rgb;`,
  });
  M.smooth = triplanar(new THREE.MeshStandardMaterial({ map: smoothStone, roughness: 0.7 }), 1 / 2.4, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.04 * diffuseColor.rgb;`,
  });
  M.rustic = triplanar(new THREE.MeshStandardMaterial({ map: rusticMap, roughness: 0.86 }), 1 / 2.4, {
    glow: `// uplight washing the base from the ground
      float up = exp(-max(vWP.y, 0.0) / 3.5);
      totalEmissiveRadiance += ${WARM} * uNight * (0.04 + 0.30 * up) * diffuseColor.rgb;`,
  });
  // Residential wall behind balconies: warm band under each balcony soffit at night
  M.wall = triplanar(new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.8, color: 0xfff8ee }), 1 / 2.4, {
    ao: `float flA = fract((vWP.y - 8.0) / 3.5);
      float inRes = step(8.2, vWP.y) * step(vWP.y, 39.3);
      // contact shading just under each balcony slab and in the corner above it
      diffuseColor.rgb *= 1.0 - inRes * (0.22 * smoothstep(0.80, 1.0, flA) + 0.12 * (1.0 - smoothstep(0.0, 0.08, flA)));`,
    glow: `float fl = fract((vWP.y - 7.5) / 3.5);
      float band = smoothstep(0.45, 0.98, fl) * step(7.5, vWP.y) * step(vWP.y, 39.0);
      totalEmissiveRadiance += ${WARM} * uNight * (0.075 + 0.3 * band) * diffuseColor.rgb;`,
  });
  // Pilasters and columns: grazing uplights from their base (as in the night render)
  M.pier = triplanar(new THREE.MeshStandardMaterial({ map: smoothStone, roughness: 0.66, color: 0xfaf3e6 }), 1 / 2.4, {
    glow: `float baseY = vWP.y < 7.6 ? 0.0 : 7.5;
      float h = vWP.y - baseY;
      float up = exp(-h / 8.0) * 0.75 + 0.08 + 0.25 * smoothstep(33.0, 38.5, vWP.y);
      totalEmissiveRadiance += ${WARM} * uNight * up * diffuseColor.rgb;`,
  });
  // Cornice: lit from below along the top of the facade
  M.cornice = triplanar(new THREE.MeshStandardMaterial({ map: smoothStone, roughness: 0.7, color: 0xfbf5ea }), 1 / 2.4, {
    glow: `float under = clamp(-vWN.y, 0.0, 1.0);
      totalEmissiveRadiance += ${WARM} * uNight * (0.12 + 0.4 * under) * diffuseColor.rgb;`,
  });
  M.paving = triplanar(new THREE.MeshStandardMaterial({ map: paveMap, roughness: 0.6 }), 1 / 4, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.05 * diffuseColor.rgb;`,
  });
  M.walk = triplanar(new THREE.MeshStandardMaterial({ map: walkMap, roughness: 0.85 }), 1 / 3);
  M.roofDeck = triplanar(new THREE.MeshStandardMaterial({ map: roofMap, roughness: 0.78 }), 1 / 5, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.06 * diffuseColor.rgb;`,
  });
  M.inlay = triplanar(new THREE.MeshStandardMaterial({ map: inlayMap, roughness: 0.45 }), 1 / 2.2, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.07 * diffuseColor.rgb;`,
  });
  M.deck = triplanar(new THREE.MeshStandardMaterial({ map: deckMap, roughness: 0.7 }), 1 / 2.4, {
    glow: `totalEmissiveRadiance += ${WARM} * uNight * 0.05 * diffuseColor.rgb;`,
  });
  M.rug = new THREE.MeshStandardMaterial({ map: T.rugTexture(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 });

  M.balconySoffit = new THREE.MeshStandardMaterial({ color: 0xf3ecdf, roughness: 0.7 });
  M.balconySoffit.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // downlights in balcony ceilings: only the underside glows
        totalEmissiveRadiance += ${WARM} * uNight * (0.04 + 0.5 * step(0.5, -(vec4(normal,0.0)*viewMatrix).y));`);
  };
  M.balconySoffit.customProgramCacheKey = () => 'soffit';

  M.dark = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.45, metalness: 0.6 }); // window frames, iron
  M.bronze = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.38, metalness: 0.85 }); // window frames
  M.walnut = new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 0.62 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.32, metalness: 1.0 });
  M.linen = new THREE.MeshStandardMaterial({ color: 0xe9e0cf, roughness: 0.95 });
  M.accent = new THREE.MeshStandardMaterial({ color: 0x6f7c63, roughness: 0.9 }); // sage cushions
  M.gold = new THREE.MeshStandardMaterial({ color: 0xc9a14f, roughness: 0.3, metalness: 1.0, emissive: 0x000000 });
  M.zinc = new THREE.MeshStandardMaterial({ color: 0x8c949a, roughness: 0.45, metalness: 0.7 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 });
  M.timber = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.7 });
  M.cushion = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.9 });
  M.fabric = new THREE.MeshStandardMaterial({ map: T.fabricTexture(), roughness: 0.92, side: THREE.DoubleSide });
  M.curtain = new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  M.soil = new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 1 });
  M.planter = triplanar(new THREE.MeshStandardMaterial({ map: smoothStone, roughness: 0.75, color: 0xefe6d6 }), 1 / 2.4);
  M.ac = new THREE.MeshStandardMaterial({ color: 0xb9bcbe, roughness: 0.55, metalness: 0.3 });

  const rail = T.railingTexture();
  M.railing = new THREE.MeshStandardMaterial({ map: rail, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.7, color: 0xffffff });

  // Glass with fake interiors: reflective by day, warm lit rooms at night.
  // Per-instance attribute aSeed (x: lit?, y: warmth, z: curtains, w: brightness)
  M.glass = makeGlass({ litChance: 0.9, gain: 0.7 });
  M.shopGlass = makeGlass({ litChance: 1.0, gain: 0.85, day: 0.16, chandelier: 1 });
  M.atrium = makeGlass({ litChance: 1.0, gain: 0.7, day: 0.12, chandelier: 6 });
  M.pavGlass = makeGlass({ litChance: 1.0, gain: 0.34, day: 0.07, interior: true });

  M.water = makeWater();
  M.poolTile = new THREE.MeshStandardMaterial({ map: T.poolTileTexture(), roughness: 0.25 });
  M.poolTile.map.repeat.set(1, 1);
  M.poolTile.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform float uNight; uniform float uTime;
        float caust(vec2 p, float t){
          float c = 0.0;
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            vec2 q = p * (1.3 + fi * 0.7) + vec2(t * (0.35 + fi * 0.1), -t * (0.27 - fi * 0.05));
            c += abs(sin(q.x + sin(q.y * 1.7 + t)) * sin(q.y + sin(q.x * 1.3 - t)));
          }
          return pow(1.0 - c / 3.0, 3.0);
        }`)
      .replace('#include <map_fragment>', `
        vec4 texel = texture2D(map, vWP.xz * 0.5 + vWP.y * 0.5);
        diffuseColor.rgb *= texel.rgb;
        float cs = caust(vWP.xz * 0.9, uTime * 0.9);
        diffuseColor.rgb += cs * 0.5 * (1.0 - uNight * 0.7);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // underwater lights at night
        totalEmissiveRadiance += vec3(0.15, 0.78, 0.9) * uNight * (0.55 + 0.9 * cs) * diffuseColor.rgb;`);
  };
  M.poolTile.customProgramCacheKey = () => 'pooltile';

  // Vegetation
  // leaves: brightened and given a little self-light to fake light passing through them
  const leafOpts = { alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true, envMapIntensity: 0.55 };
  M.leafBroad = new THREE.MeshStandardMaterial({ map: T.foliageTexture('broad'), ...leafOpts });
  M.leafOlive = new THREE.MeshStandardMaterial({ map: T.foliageTexture('olive'), ...leafOpts });
  M.leafCypress = new THREE.MeshStandardMaterial({ map: T.foliageTexture('cypress'), ...leafOpts });
  M.leafPine = new THREE.MeshStandardMaterial({ map: T.foliageTexture('pine'), ...leafOpts });
  M.leafBloom = new THREE.MeshStandardMaterial({ map: T.foliageTexture('bloom'), ...leafOpts });
  M.leafHedge = new THREE.MeshStandardMaterial({ map: T.foliageTexture('hedge'), ...leafOpts });
  M.palmFrond = new THREE.MeshStandardMaterial({ map: T.palmFrondTexture(), ...leafOpts, alphaTest: 0.3 });
  M.bark = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.95 });
  M.palmBark = new THREE.MeshStandardMaterial({ map: T.palmTrunkTexture(), roughness: 0.92, color: 0xf2eee6 });
  M.coconut = new THREE.MeshStandardMaterial({ color: 0x6f7a3a, roughness: 0.6 });
  const hedgeTex = T.foliageTexture('hedge', { fill: true });
  M.hedge = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.9, color: 0xd8e8c8 });
  // Leaves get a gentle sway and a touch of light passing through
  M.leaves = [];
  for (const k of ['leafBroad', 'leafOlive', 'leafCypress', 'leafPine', 'leafBloom', 'leafHedge', 'palmFrond']) {
    const m = M[k];
    m.color.setRGB(1.12, 1.12, 1.05);
    m.emissiveMap = m.map; m.emissive.setRGB(0.5, 0.55, 0.35); m.emissiveIntensity = 0.06;
    addSway(m, k === 'palmFrond' ? 0.12 : 0.05, k !== 'leafBloom');
    M.leaves.push(m);
  }

  // Ground and streets
  const grass = T.grassTexture(); grass.anisotropy = maxAniso;
  M.grass = triplanar(new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: 0xdde8c8 }), 1 / 6);
  const road = T.roadTexture(4); road.anisotropy = maxAniso;
  M.road4 = new THREE.MeshStandardMaterial({ map: road, roughness: 0.9 });
  const road2 = T.roadTexture(2); road2.anisotropy = maxAniso;
  M.road2 = new THREE.MeshStandardMaterial({ map: road2, roughness: 0.9 });
  const asphalt = T.asphaltTexture(); asphalt.anisotropy = maxAniso;
  M.asphalt = triplanar(new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92 }), 1 / 8);
  M.crosswalk = new THREE.MeshStandardMaterial({ map: T.crosswalkTexture(), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  M.curb = new THREE.MeshStandardMaterial({ color: 0xbdb7ac, roughness: 0.85 });

  const [hTex, hEm] = T.houseTextures();
  M.house = new THREE.MeshStandardMaterial({ map: hTex, emissiveMap: hEm, emissive: 0x000000, roughness: 0.85 });
  M.houseRoof = new THREE.MeshStandardMaterial({ color: 0x5b5e63, roughness: 0.8 });
  M.houseRoofTerra = new THREE.MeshStandardMaterial({ color: 0x9a5c44, roughness: 0.85 });

  // Light sources (emissive, brightened at night)
  M.lamp = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc070, emissiveIntensity: 0.2 });
  M.glow = new THREE.MeshBasicMaterial({ map: T.glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  M.groundGlow = new THREE.MeshBasicMaterial({ map: T.glowTexture('rgba(255,190,120,0.9)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 });

  M.sign = new THREE.MeshStandardMaterial({ map: T.signTexture('AURORA', { sub: 'BY VINCITORE' }), transparent: true, metalness: 0.9, roughness: 0.35, emissive: 0xffc87a, emissiveIntensity: 0, depthWrite: false });
  M.signMap = M.sign.map; M.sign.emissiveMap = M.sign.map;
  M.pEntry = new THREE.MeshStandardMaterial({ map: T.parkingSignTexture('ENTRY'), emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.5 });
  M.pEntry.emissiveMap = M.pEntry.map;
  M.pExit = new THREE.MeshStandardMaterial({ map: T.parkingSignTexture('EXIT'), emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.5 });
  M.pExit.emissiveMap = M.pExit.map;
  M.tunnel = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9, emissive: 0xffb060, emissiveIntensity: 0.25 });

  return M;
}

// Foliage shader: wind sway, a per-tree tint (no two trees the same green), and light passing
// through the leaves: a bright, warm glow when looking toward the sun plus soft wrap lighting,
// so crowns read as living leaves rather than solid plastic.
function addSway(mat, amount, tint = true) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.uniforms.uSunView = U.uSunView;
    s.uniforms.uSunCol = U.uSunCol;
    s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vTint;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float ph = ip.x * 0.37 + ip.z * 0.21;
        float hs = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vTint = ${tint ? 'mix(vec3(0.88, 0.97, 0.84), vec3(1.1, 1.06, 0.84), hs)' : 'vec3(1.0)'};
        float h = max(position.y, 0.0);
        transformed.x += sin(uTime * 1.3 + ph + position.y * 0.6) * ${amount.toFixed(3)} * h * 0.12;
        transformed.z += cos(uTime * 1.1 + ph * 1.3 + position.x) * ${amount.toFixed(3)} * h * 0.08;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunView; uniform vec3 uSunCol; uniform float uNight; varying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vTint;')
      // foliage is lit the same from both sides: undo the back-face normal flip
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  #ifdef DOUBLE_SIDED\n  normal *= faceDirection; nonPerturbedNormal *= faceDirection;\n  #endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 Ls = normalize(uSunView);
          float back = pow(max(dot(normalize(-vViewPosition), Ls), 0.0), 3.0);
          float wrap = 0.5 + 0.5 * dot(normal, Ls);
          vec3 thru = diffuseColor.rgb * ${tint ? 'vec3(1.05, 1.1, 0.7)' : 'vec3(1.0)'};
          totalEmissiveRadiance += thru * uSunCol * (0.5 * back + 0.1 * wrap) * (1.0 - uNight);
        }`);
  };
  mat.customProgramCacheKey = () => 'leaf' + amount + tint;
}

function makeGlass({ litChance, gain, day = 0.05, chandelier = 0, interior = false }) {
  const m = new THREE.MeshStandardMaterial({ color: 0x4f5860, roughness: 0.05, metalness: 0.75, envMapIntensity: 4.0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uDusk = U.uDusk;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSeed; varying vec4 vSeed; varying vec2 vGU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = aSeed; vGU = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSeed; varying vec2 vGU; uniform float uNight; uniform float uDusk;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lit = step(1.0 - ${litChance.toFixed(3)}, vSeed.x);
        vec3 warm = mix(vec3(1.0, 0.56, 0.26), vec3(1.0, 0.74, 0.46), vSeed.y);
        float ceil = smoothstep(0.1, 1.0, vGU.y);
        float side = abs(vGU.x - 0.5);
        // sheer curtains drawn to the sides, a darker floor band, a pendant light glow
        float curtain = 1.0 - 0.55 * smoothstep(0.26, 0.42, side) * step(0.35, vSeed.z);
        float floorBand = 0.55 + 0.45 * smoothstep(0.0, 0.28, vGU.y);
        float pend = exp(-pow((vGU.x - 0.5) * 5.0, 2.0) - pow((vGU.y - 0.82) * 7.0, 2.0)) * step(0.5, vSeed.w);
        float room = (0.32 + 0.8 * ceil) * curtain * floorBand * (0.5 + 0.6 * vSeed.w) + pend * 0.9;
        ${interior ? `
        // lounge interior: lit ceiling slats and the warm backs of furniture
        room *= 0.75 + 0.25 * step(0.5, fract(vGU.x * 9.0));
        room += 0.5 * smoothstep(0.15, 0.0, abs(vGU.y - 0.22));` : ''}
        ${chandelier ? `
        float cy = fract(vGU.y * ${chandelier.toFixed(1)});
        float ch = exp(-pow((vGU.x - 0.5) * 7.0, 2.0) - pow((cy - 0.55) * 6.0, 2.0));
        room += ch * 1.6;` : ''}
        float onAmt = max(uNight, uDusk * vSeed.w);
        totalEmissiveRadiance += warm * lit * room * (onAmt * ${gain.toFixed(2)} + ${day.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'glass' + litChance + gain + day + chandelier + interior;
  return m;
}

function makeWater() {
  const m = new THREE.MeshStandardMaterial({
    color: 0x2fb4c2, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.62, envMapIntensity: 5,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; uniform float uNight;')
      .replace('#include <normal_fragment_maps>', `
        // procedural ripples
        vec2 p = vWP.xz;
        float t = uTime;
        vec2 d = vec2(0.0);
        d += vec2(cos(p.x * 1.7 + t * 1.3), sin(p.y * 1.9 + t * 1.1)) * 0.045;
        d += vec2(cos(p.y * 3.3 - t * 1.7 + p.x), sin(p.x * 3.1 + t * 1.5)) * 0.03;
        d += vec2(sin(p.x * 7.1 + p.y * 3.0 + t * 2.3), cos(p.y * 6.3 - t * 2.1)) * 0.015;
        vec3 nW = normalize(vec3(d.x, 1.0, d.y));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.05, 0.55, 0.65) * uNight * 0.55;`);
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}
