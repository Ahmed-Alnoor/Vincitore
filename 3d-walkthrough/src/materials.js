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
};

function triplanar(mat, scale, { glow = null } = {}) {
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
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${glow || ''}`);
  };
  mat.customProgramCacheKey = () => 'tri' + scale + (glow ? glow.length : 0);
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
  const roofMap = T.pavingTexture('#cbbfaa', 5, 'rgba(110,96,76,0.35)');
  [stoneMap, smoothStone, rusticMap, paveMap, walkMap, roofMap].forEach((t) => (t.anisotropy = maxAniso));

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
  M.wall = triplanar(new THREE.MeshStandardMaterial({ map: smoothStone, roughness: 0.78, color: 0xf6efe2 }), 1 / 2.4, {
    glow: `float fl = fract((vWP.y - 7.5) / 3.5);
      float band = smoothstep(0.45, 0.98, fl) * step(7.5, vWP.y) * step(vWP.y, 39.0);
      totalEmissiveRadiance += ${WARM} * uNight * (0.035 + 0.2 * band) * diffuseColor.rgb;`,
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
  M.paving = triplanar(new THREE.MeshStandardMaterial({ map: paveMap, roughness: 0.75 }), 1 / 4);
  M.walk = triplanar(new THREE.MeshStandardMaterial({ map: walkMap, roughness: 0.85 }), 1 / 3);
  M.roofDeck = triplanar(new THREE.MeshStandardMaterial({ map: roofMap, roughness: 0.8 }), 1 / 5);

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
  M.bronze = new THREE.MeshStandardMaterial({ color: 0x3a3024, roughness: 0.4, metalness: 0.8 });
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
  M.glass = makeGlass({ litChance: 0.82, gain: 0.62 });
  M.shopGlass = makeGlass({ litChance: 1.0, gain: 0.95, day: 0.12 });
  M.atrium = makeGlass({ litChance: 1.0, gain: 0.75, day: 0.1, chandelier: true });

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
  const leafOpts = { alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 };
  M.leafBroad = new THREE.MeshStandardMaterial({ map: T.foliageTexture('broad'), ...leafOpts });
  M.leafOlive = new THREE.MeshStandardMaterial({ map: T.foliageTexture('olive'), ...leafOpts });
  M.leafCypress = new THREE.MeshStandardMaterial({ map: T.foliageTexture('cypress'), ...leafOpts });
  M.leafBloom = new THREE.MeshStandardMaterial({ map: T.foliageTexture('bloom'), ...leafOpts });
  M.leafHedge = new THREE.MeshStandardMaterial({ map: T.foliageTexture('hedge'), ...leafOpts });
  M.palmFrond = new THREE.MeshStandardMaterial({ map: T.palmFrondTexture(), ...leafOpts, alphaTest: 0.35 });
  M.bark = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.95 });
  M.palmBark = new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 0.95 });
  const hedgeTex = T.foliageTexture('hedge'); hedgeTex.wrapS = hedgeTex.wrapT = THREE.RepeatWrapping;
  M.hedge = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.9, color: 0xd8e8c8 });
  // Leaves get a gentle sway and a touch of light passing through
  M.leaves = [];
  for (const k of ['leafBroad', 'leafOlive', 'leafCypress', 'leafBloom', 'leafHedge', 'palmFrond']) {
    const m = M[k];
    m.color.setRGB(1.45, 1.5, 1.3);
    m.emissiveMap = m.map; m.emissive.setRGB(0.5, 0.55, 0.35); m.emissiveIntensity = 0.2;
    addSway(m, k === 'palmFrond' ? 0.12 : 0.05);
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

function addSway(mat, amount) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float ph = ip.x * 0.37 + ip.z * 0.21;
        float h = max(position.y, 0.0);
        transformed.x += sin(uTime * 1.3 + ph + position.y * 0.6) * ${amount.toFixed(3)} * h * 0.12;
        transformed.z += cos(uTime * 1.1 + ph * 1.3 + position.x) * ${amount.toFixed(3)} * h * 0.08;`)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>');
    s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>');
  };
  mat.customProgramCacheKey = () => 'sway' + amount;
}

function makeGlass({ litChance, gain, day = 0.05, chandelier = false }) {
  const m = new THREE.MeshStandardMaterial({ color: 0x55606a, roughness: 0.04, metalness: 0.75, envMapIntensity: 4.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uDusk = U.uDusk;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSeed; varying vec4 vSeed; varying vec2 vGU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = aSeed; vGU = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSeed; varying vec2 vGU; uniform float uNight; uniform float uDusk;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lit = step(1.0 - ${litChance.toFixed(3)}, vSeed.x);
        vec3 warm = mix(vec3(1.0, 0.60, 0.30), vec3(1.0, 0.80, 0.55), vSeed.y);
        float ceil = smoothstep(0.15, 1.0, vGU.y);
        float side = abs(vGU.x - 0.5);
        float curtain = 1.0 - 0.6 * smoothstep(0.28, 0.42, side) * step(0.4, vSeed.z);
        float room = (0.30 + 0.95 * ceil) * curtain * (0.55 + 0.6 * vSeed.w);
        ${chandelier ? `
        // chandeliers: bright points stacked up the atrium
        float cy = fract(vGU.y * 6.0);
        float ch = exp(-pow((vGU.x - 0.5) * 7.0, 2.0) - pow((cy - 0.45) * 6.0, 2.0));
        room += ch * 1.6;` : ''}
        float onAmt = max(uNight, uDusk * vSeed.w);
        totalEmissiveRadiance += warm * lit * room * (onAmt * ${gain.toFixed(2)} + ${day.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'glass' + litChance + gain + day + chandelier;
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
