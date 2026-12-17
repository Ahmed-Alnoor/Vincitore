// Aurora by Vincitore: 3D walkthrough
// Single-page WebGL scene. Built into one self-contained index.html by build.mjs.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { makeMaterials, U } from './materials.js';
import { Buckets } from './geo.js';
import { buildProps } from './props.js';
import { buildBuilding, D } from './building.js';
import { buildSite } from './site.js';
import { buildLife } from './life.js';
import { glowTexture } from './textures.js';
import { buildUnits } from './units.js';
import { TYPES, CATS, CONFIG, AMENITIES } from './data.js';

// Colour grade inside the tone mapper (used by both the direct and the post-processed
// paths): ACES, then a gentle saturation lift for warm, rich colour like a print render.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 ACESFilmicToneMapping( vec3 color ) {', 'vec3 ACESFilmicToneMapping0( vec3 color ) {',
) + `
vec3 ACESFilmicToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping0( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  return max( mix( vec3( l ), c, 1.2 ), 0.0 );
}`;

// ------------------------------------------------------------------ settings
// URL options for embedding: ?mode=day|night  ?view=aerial|boulevard|courtyard|rooftop|arrival|plan
//   ?filter=studio|one|two|all  ?unit=503  ?life=1 (traffic)  ?quality=low|medium|high  ?ui=0  ?tour=1  ?time=0..1 (sun position)
const T0 = performance.now();
const Q = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const mobile = coarse || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const tier = ['low', 'medium', 'high'].includes(Q.get('quality')) ? Q.get('quality') : mobile ? 'medium' : 'high';
const CFG = {
  low: { dpr: 1, minDpr: 0.75, shadow: 1024, bloom: false, aniso: 2 },
  medium: { dpr: Math.min(devicePixelRatio, 1.6), minDpr: 1, shadow: 2048, bloom: false, aniso: 4 },
  high: { dpr: Math.min(devicePixelRatio, 2), minDpr: 1, shadow: 4096, bloom: true, aniso: 8 },
}[tier];

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const loader = $('loader');

function fail(msg) {
  $('loadNote').textContent = '';
  const p = document.createElement('p');
  p.className = 'err';
  p.textContent = msg;
  loader.querySelector('.load-inner').appendChild(p);
  loader.querySelector('.load-line').style.display = 'none';
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !CFG.bloom, powerPreference: 'high-performance', stencil: false });
} catch (e) {
  fail('This 3D view needs WebGL. Please open it in an up-to-date browser such as Safari, Chrome or Edge.');
  throw e;
}
renderer.setPixelRatio(CFG.dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.7;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the scene is static; re-render shadows only when the sun moves

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb8c4cf, 0.0006);
const camera = new THREE.PerspectiveCamera(42, 1, 0.8, 9000);

// ------------------------------------------------------------------ build the world
const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), CFG.aniso);
const M = makeMaterials(maxAniso);
const glows = [];
const B = new Buckets();
const P = buildProps();
const { facades } = buildBuilding({ B, P, glows, detail: tier });
buildSite({ B, P, glows, M, scene });
const buildMs = performance.now() - T0;
const world = new THREE.Group();
world.name = 'world';
scene.add(world);
B.build(M, world, {
  glass: { cast: false }, shopGlass: { cast: false }, atrium: { cast: false }, water: { cast: false, receive: true },
  road4: { cast: false }, road2: { cast: false }, asphalt: { cast: false }, crosswalk: { cast: false, receive: false },
  groundGlow: { cast: false, receive: false }, sign: { cast: false }, walk: { cast: false }, grass: { cast: false },
  curb: { cast: false }, poolTile: { cast: false }, tunnel: { cast: false, receive: false }, lamp: { cast: false },
});
P.build(M, world);
world.traverse((o) => {
  if (o.name === 'water') o.renderOrder = 2;
  // keep alpha-tested foliage and see-through things out of the AO depth pass
  if (o.material && (M.leaves.includes(o.material) || o.material.transparent || o.material === M.railing)) o.userData.noAO = true;
});

// glow sprites (lamps, lanterns, pool lights, crest): one draw call
const glowMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: glowTexture('rgba(255,236,200,1)') }, uNight: U.uNight, uScale: { value: 600 } },
  vertexShader: `
    attribute float size; attribute vec3 tint; varying vec3 vTint;
    uniform float uScale;
    void main(){
      vTint = tint;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(size * uScale / -mv.z, 1.0, 256.0);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform sampler2D map; uniform float uNight; varying vec3 vTint;
    void main(){
      vec4 t = texture2D(map, gl_PointCoord);
      gl_FragColor = vec4(vTint * t.rgb * t.a * uNight, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const n = glows.length, pos = new Float32Array(n * 3), size = new Float32Array(n), tint = new Float32Array(n * 3);
  const tints = { undefined: [1.0, 0.78, 0.5], pool: [0.2, 0.85, 1.0], gold: [1.0, 0.75, 0.35] };
  glows.forEach(([p, s, k], i) => { pos.set([p.x, p.y, p.z], i * 3); size[i] = s; tint.set(tints[k] || tints.undefined, i * 3); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const pts = new THREE.Points(g, glowMat);
  pts.frustumCulled = false; pts.renderOrder = 5;
  scene.add(pts);
}

// residences: highlight volumes and picking
const units = buildUnits(facades, scene);

// traffic (optional)
const life = buildLife(M, scene);
{
  const g = life.glowGeo;
  const n = g.getAttribute('position').count;
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n).fill(0.9), 1));
  g.setAttribute('tint', g.getAttribute('color'));
  const pts = new THREE.Points(g, glowMat);
  pts.frustumCulled = false; pts.renderOrder = 5;
  life.group.add(pts);
}

// ------------------------------------------------------------------ sky, sun, moon, stars
const sky = new Sky();
sky.scale.setScalar(4500);
scene.add(sky);
const SU = sky.material.uniforms;
SU.mieCoefficient.value = 0.004;
SU.mieDirectionalG.value = 0.82;

const moonDir = new THREE.Vector3(-0.42, 0.36, -0.83).normalize();
const nightMat = new THREE.ShaderMaterial({
  uniforms: { uNight: U.uNight, uTime: U.uTime, uMoon: { value: moonDir } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `
    varying vec3 vDir; uniform float uNight; uniform float uTime; uniform vec3 uMoon;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 zen = vec3(0.02, 0.05, 0.15), hor = vec3(0.13, 0.21, 0.4); // deep blue dusk
      vec3 col = mix(hor, zen, pow(h, 0.45));
      col += vec3(0.09, 0.05, 0.035) * exp(-h * 14.0);           // warm city glow on the horizon
      vec3 g = d * 260.0; vec3 c = floor(g); vec3 f = fract(g) - 0.5;
      float r = hash(c);
      float star = step(0.992, r) * smoothstep(0.32, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 80.0));
      col += vec3(0.9, 0.92, 1.0) * star * smoothstep(0.03, 0.25, h) * 1.4;
      float md = dot(d, uMoon);
      col += vec3(1.0, 0.97, 0.9) * smoothstep(0.99975, 0.99985, md) * 3.0;
      col += vec3(0.25, 0.3, 0.45) * pow(max(md, 0.0), 300.0) * 0.6;
      gl_FragColor = vec4(col, uNight);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  side: THREE.BackSide, transparent: true, depthWrite: false,
});
const nightDome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), nightMat);
nightDome.renderOrder = -1;
sky.userData.noAO = nightDome.userData.noAO = true;
scene.add(nightDome);

// lights
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(CFG.shadow, CFG.shadow);
const sc = sun.shadow.camera;
sc.left = -105; sc.right = 105; sc.top = 105; sc.bottom = -105; sc.near = 10; sc.far = 620;
sc.updateProjectionMatrix();
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.035;
sun.target.position.set(0, 10, -2);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x5a5040, 0.35);
scene.add(hemi);

// environment reflections from the sky (regenerated when the time changes)
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky(); envSky.material = sky.material; envSky.scale.setScalar(80);
const envNight = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12), nightMat);
const envGround = new THREE.Mesh(new THREE.CircleGeometry(80, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3a32 }));
envGround.position.y = -2;
envScene.add(envSky, envNight, envGround);
let envRT = null;
function updateEnv() {
  const rt = pmrem.fromScene(envScene, 0.02, 0.5, 300);
  scene.environment = rt.texture;
  if (envRT) envRT.dispose();
  envRT = rt;
}

// ------------------------------------------------------------------ post-processing (desktop)
let composer = null, bloom = null, gtao = null;
if (CFG.bloom) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // ambient occlusion: contact shading in corners, under balconies and furniture
  gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.blendIntensity = 0.9;
  gtao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.6, thickness: 2.0, scale: 1.25, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 12 });
  const ov = gtao.overrideVisibility.bind(gtao);
  gtao.overrideVisibility = function () { ov(); this.scene.traverse((o) => { if (o.userData.noAO) o.visible = false; }); };
  composer.addPass(gtao);
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.55, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

// ------------------------------------------------------------------ time of day
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const cA = new THREE.Color(), cB = new THREE.Color();
const mixHex = (h1, h2, t) => cA.set(h1).lerp(cB.set(h2), t).clone();
const sunDir = new THREE.Vector3();
let envTimer = 0, envDirty = false, shadowDirty = true, shadowTimer = 0;
const state = { t: 0.7 };
const DAY_T = 0.7, NIGHT_T = 0.06; // sun at ~32° (day) and well below the horizon (night)

function setTime(t, { env = 'throttle' } = {}) {
  state.t = t;
  const elev = -16 + 72 * Math.pow(t, 1.15);           // sun elevation in degrees
  // the day sun stands over the boulevard so it reaches down the open courtyard
  const az = THREE.MathUtils.degToRad(lerp(62, 8, Math.min(1, t / DAY_T)));
  const el = THREE.MathUtils.degToRad(elev);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  SU.sunPosition.value.copy(sunDir);
  SU.turbidity.value = lerp(4.2, 1.9, smooth(4, 30, elev));
  SU.rayleigh.value = lerp(2.2, 1.45, smooth(2, 30, elev));

  const night = 1 - smooth(-7, 2.5, elev);
  const dusk = 1 - smooth(1, 14, elev);
  U.uNight.value = night;
  U.uDusk.value = dusk;

  // key light: sun by day, cool moonlight at night
  if (elev > -3) {
    const warm = smooth(-1, 20, elev);
    sun.color.copy(mixHex(0xffa066, 0xffdfb0, warm)); // golden even in full day
    sun.intensity = 4.1 * smooth(-3, 6, elev);
    sun.position.copy(sunDir).multiplyScalar(300).add(sun.target.position);
  } else {
    sun.color.set(0x9db4ff);
    sun.intensity = 0.32 * smooth(-3, -10, elev);
    sun.position.set(-0.35, 0.8, 0.5).normalize().multiplyScalar(300).add(sun.target.position);
  }
  hemi.color.copy(mixHex(0x5a6c99, 0xd4e3f2, smooth(-6, 20, elev)));
  hemi.groundColor.copy(mixHex(0x1a1a24, 0x8a6a46, smooth(-6, 20, elev)));
  hemi.intensity = lerp(0.5, 0.34, smooth(-8, 25, elev));
  scene.environmentIntensity = lerp(0.95, 0.3, smooth(-8, 6, elev));
  renderer.toneMappingExposure = lerp(0.86, 0.6, smooth(-8, 30, elev));
  scene.fog.density = lerp(0.0007, 0.00026, smooth(-6, 20, elev));

  // fog tuned to the horizon colour
  const fog = elev > 12 ? mixHex(0xe8c39e, 0xc3d2df, smooth(12, 35, elev))
    : elev > -2 ? mixHex(0x56506a, 0xe8c39e, smooth(-2, 12, elev))
      : mixHex(0x0b1020, 0x56506a, smooth(-9, -2, elev));
  scene.fog.color.copy(fog);

  // emissive fixtures
  M.lamp.emissiveIntensity = 0.2 + 7 * night;
  M.sign.emissiveIntensity = 0.15 + 1.6 * night;
  M.house.emissive.setRGB(1, 0.72, 0.42).multiplyScalar(night * 0.9);
  M.pEntry.emissiveIntensity = M.pExit.emissiveIntensity = 0.12 + 1.1 * night;
  M.tunnel.emissiveIntensity = 0.06 + 0.9 * night;
  M.gold.emissive.setRGB(1, 0.6, 0.25).multiplyScalar(night * 0.35);
  M.groundGlow.opacity = 0.5 * night;
  // courtyard and promenade planting is uplit at night; street and garden trees stay dark
  U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 0.32);
  for (const m of M.leaves) m.emissiveIntensity = (m === M.leafBloom ? 0.32 : 0.06) * (1 - night) + (m === M.leafBroad ? 0.03 : m === M.leafHedge ? 0.26 : m === M.palmFrond ? 0.16 : 0.42) * night;
  M.palmBark.emissive.setRGB(1, 0.66, 0.36).multiplyScalar(0.11 * night); // uplit trunks
  if (bloom) bloom.strength = 0.18 + 0.55 * night;


  shadowDirty = true;
  if (env === 'now') { updateEnv(); renderer.shadowMap.needsUpdate = true; } else envDirty = true;
}

// ------------------------------------------------------------------ camera, controls, views
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.rotateSpeed = coarse ? 0.55 : 0.6;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.8;
controls.screenSpacePanning = false;
controls.minDistance = 3;
controls.maxDistance = 560;
controls.maxPolarAngle = Math.PI * 0.495;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

const VIEWS = {
  aerial: { pos: [74, 66, 148], tgt: [0, 13, 2], fov: 40 },
  boulevard: { pos: [-31, 1.7, 69.5], tgt: [2, 12, 34], fov: 55 },
  courtyard: { pos: [0, 27, 52], tgt: [0, 9, -6], fov: 52 },
  rooftop: { pos: [-21, 53, -42], tgt: [-37.5, 41, -4], fov: 58 },
  arrival: { pos: [22, 1.75, -87], tgt: [0, 16, -40], fov: 52 },
  plan: { pos: [0, 300, 40], tgt: [0, 0, -4], fov: 40 },
};
const aspectFov = (f) => (camera.aspect < 0.8 ? Math.min(72, f * 1.3) : f);

let anim = null; // active camera flight
function flyTo(name, dur = 2.2, done) {
  const v = typeof name === 'string' ? VIEWS[name] : name;
  if (!v) return;
  anim = {
    p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov,
    p1: new THREE.Vector3(...v.pos), t1: new THREE.Vector3(...v.tgt), f1: aspectFov(v.fov),
    start: performance.now(), dur: dur * 1000, done,
  };
  // arc the flight upward between distant viewpoints so it never cuts through the building
  anim.lift = Math.min(60, anim.p0.distanceTo(anim.p1) * 0.25);
  setActiveChip(typeof name === 'string' ? name : null);
}
function jumpTo(name) {
  const v = VIEWS[name];
  camera.position.set(...v.pos); controls.target.set(...v.tgt);
  camera.fov = aspectFov(v.fov); camera.updateProjectionMatrix();
  setActiveChip(name);
}
function stepAnim(now) {
  if (!anim) return;
  const k = Math.min(1, (now - anim.start) / anim.dur);
  const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  camera.position.lerpVectors(anim.p0, anim.p1, e);
  camera.position.y += Math.sin(Math.PI * e) * anim.lift;
  controls.target.lerpVectors(anim.t0, anim.t1, e);
  camera.fov = lerp(anim.f0, anim.f1, e); camera.updateProjectionMatrix();
  if (k >= 1) { const d = anim.done; anim = null; if (d) d(); }
}

// guided tour
let tour = null;
const TOUR = ['aerial', 'boulevard', 'courtyard', 'rooftop', 'arrival', 'plan'];
function startTour() {
  stopTour();
  tour = { i: 0, timer: 0 };
  $('views').querySelector('[data-tour]').classList.add('on');
  const next = () => {
    if (!tour) return;
    const name = TOUR[tour.i % TOUR.length];
    tour.i++;
    flyTo(name, tour.i === 1 ? 2.0 : 3.2, () => {
      if (!tour) return;
      controls.autoRotate = true;
      controls.autoRotateSpeed = name === 'plan' ? 1.4 : 0.55;
      tour.timer = setTimeout(() => { controls.autoRotate = false; next(); }, 5200);
    });
  };
  next();
}
function stopTour() {
  if (!tour) return;
  clearTimeout(tour.timer);
  tour = null;
  controls.autoRotate = false;
  $('views').querySelector('[data-tour]').classList.remove('on');
}

function setActiveChip(name) {
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
}

// user input cancels flights and the tour
let lastInput = performance.now();
const userInput = () => { lastInput = performance.now(); anim = null; stopTour(); controls.autoRotate = false; hideHint(); };
canvas.addEventListener('pointerdown', userInput);
canvas.addEventListener('wheel', userInput, { passive: true });

// ------------------------------------------------------------------ UI
// one-click day / night with an animated sunrise or sunset
let mode = 'day', tween = null;
function setMode(m, animate = true) {
  mode = m === 'night' ? 'night' : 'day';
  document.querySelectorAll('#dn [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  const target = mode === 'day' ? DAY_T : NIGHT_T;
  if (!animate) { tween = null; setTime(target, { env: 'now' }); return; }
  tween = { from: state.t, to: target, start: performance.now(), dur: 2200 };
}
function stepTween(now) {
  if (!tween) return;
  const k = Math.min(1, (now - tween.start) / tween.dur);
  const e = k * k * (3 - 2 * k);
  setTime(lerp(tween.from, tween.to, e), { env: k >= 1 ? 'now' : 'throttle' });
  if (k >= 1) tween = null;
}
document.querySelectorAll('#dn [data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { stopTour(); flyTo(b.dataset.view); }));
$('views').querySelector('[data-tour]').addEventListener('click', () => (tour ? stopTour() : startTour()));
const btnLife = $('btnLife');
function setLife(on) {
  life.group.visible = on;
  btnLife.setAttribute('aria-pressed', String(on));
  btnLife.setAttribute('aria-label', on ? 'Hide traffic' : 'Show traffic');
}
btnLife.addEventListener('click', () => setLife(!life.group.visible));
const btnFull = $('btnFull');
const fsEl = document.documentElement;
// hidden where full screen is unavailable (iPhone Safari, or an iframe without allow="fullscreen")
const canFs = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
if (!canFs) btnFull.style.display = 'none';
btnFull.addEventListener('click', () => {
  const doc = document;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
  else { const r = (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl); if (r && r.catch) r.catch(() => {}); }
});
if (Q.get('ui') === '0') document.querySelectorAll('.top .tools, .bottom, .disclaimer, .hint').forEach((e) => (e.style.display = 'none'));

const hint = $('hint');
let hintTimer;
function hideHint() { hint.classList.remove('show'); clearTimeout(hintTimer); }

// ------------------------------------------------------------------ residences: hover, tap, filters, card
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtA = (v) => v.toFixed(2);
const fmtFt = (m2) => Math.round(m2 * 10.7639).toLocaleString('en-US');
const embedded = window.parent !== window;
const cfg = { ...CONFIG, prices: { ...CONFIG.prices } };
const tip = $('tip'), card = $('card'), cardBody = card.querySelector('.card-body');
const ndc = new THREE.Vector2();
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
let tab = 'overview';

function priceOf(u) {
  const p = cfg.prices[u.no] ?? cfg.prices[u.type];
  return typeof p === 'number' && p > 0 ? p : null;
}
function money(v) {
  try { return cfg.currency ? new Intl.NumberFormat('en-US', { style: 'currency', currency: cfg.currency, maximumFractionDigits: 0 }).format(v) : Math.round(v).toLocaleString('en-US'); }
  catch (e) { return `${cfg.currency} ${Math.round(v).toLocaleString('en-US')}`; }
}

function setFilter(f) {
  const next = units.state.filter === f ? null : f;
  units.set({ filter: next });
  document.querySelectorAll('#filters [data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === next));
}
document.querySelectorAll('#filters [data-f]').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.f)));
for (const [k, n] of Object.entries(units.counts)) { const el = document.querySelector(`[data-n="${k}"]`); if (el) el.textContent = n; }
document.querySelector('[data-n="all"]').textContent = units.units.length;

function renderCard() {
  const u = units.units[units.state.selected];
  if (!u) return;
  const T = TYPES[u.type], C = CATS[u.cat];
  card.style.setProperty('--c', C.color);
  card.querySelector('h2').textContent = `Residence ${u.no}`;
  card.querySelector('.pl').textContent = `${C.short || C.label} ${T.option} \u00b7 Level ${u.floor} \u00b7 ${fmtA(T.total)} m\u00b2`;
  card.querySelector('.sub').textContent = `${T.name}, option ${T.option} \u2014 ${T.title}`;
  card.querySelector('.meta').innerHTML = `<span class="pill cat" style="--c:${C.color}">${esc(C.label)}</span><span class="pill">${esc(u.views.join(' & '))} view${u.views.length > 1 ? 's' : ''}</span>`;
  card.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  let h = '';
  if (tab === 'overview') {
    h = `<p>${esc(T.desc)}</p>
      <table class="areas"><tr><th>Approximate areas</th><th>m\u00b2</th><th>sq ft</th></tr>
      <tr><td>Interior</td><td>${fmtA(T.interior)}</td><td>${fmtFt(T.interior)}</td></tr>
      <tr><td>${esc(T.outKind)}</td><td>${fmtA(T.outdoor)}</td><td>${fmtFt(T.outdoor)}</td></tr>
      <tr class="tot"><td>Total</td><td>${fmtA(T.total)}</td><td>${T.sqft.toLocaleString('en-US')}</td></tr></table>
      <table class="areas" style="margin-top:18px"><tr><th>Room dimensions</th><th></th><th>W \u00d7 D</th></tr>
      ${T.rooms.map(([r, d]) => `<tr><td colspan="2">${esc(r)}</td><td>${esc(d)}</td></tr>`).join('')}</table>
      <p class="note">Concept plans for design discussion only. Areas include internal partitions; all dimensions and areas are approximate.</p>`;
  } else if (tab === 'plan') {
    h = `<img class="plan" src="${T.plan}" alt="Floor plan: ${esc(T.name)} option ${T.option}, ${esc(T.title)}"><p class="note">Tap the plan to enlarge. Furniture is indicative.</p>`;
  } else {
    const price = priceOf(u);
    const plan = cfg.paymentPlan;
    h = `<div class="price"><span>Price</span><b>${price ? esc(money(price)) : 'On request'}</b></div>
      <div class="bar">${plan.map((st, i) => `<i style="flex:${st.pct}" class="${i === plan.length - 1 ? 'hand' : ''}"></i>`).join('')}</div>
      <ol class="steps">${plan.map((st) => `<li><span class="pc">${st.pct}%</span><span>${esc(st.label)}<small>${esc(st.when)}</small></span><span class="amt">${price ? esc(money((price * st.pct) / 100)) : ''}</span></li>`).join('')}</ol>
      <p class="note">${esc(cfg.planNote)}</p>`;
  }
  cardBody.innerHTML = h;
  cardBody.scrollTop = 0;
  const img = cardBody.querySelector('.plan');
  if (img) img.addEventListener('click', () => { $('lightbox').querySelector('img').src = T.plan; $('lightbox').classList.add('open'); });
  $('btnPay').textContent = tab === 'pay' ? (cfg.enquireUrl || embedded ? 'Enquire' : 'Floor plan') : 'Payment plan';
  placeSheet();
}

// On phones the card is a bottom sheet: it rests low with the residence number and key facts
// ("peek"), and swipes or taps up to the full details. Larger screens keep the side panel.
const sheetMQ = matchMedia('(max-width: 759px)');
const moreBtn = card.querySelector('.more');
let sheetState = 'peek';
function sheetMetrics() {
  const ch = card.offsetHeight;
  const top = card.getBoundingClientRect().top;
  const peekH = card.querySelector('.peekline').getBoundingClientRect().bottom - top + 16 + (parseFloat(getComputedStyle(card).paddingBottom) || 0);
  return { ch, peek: Math.max(0, ch - peekH) };
}
function placeSheet() {
  const full = sheetState === 'full';
  card.classList.toggle('full', full);
  moreBtn.querySelector('span').textContent = full ? 'Less' : 'Details';
  moreBtn.setAttribute('aria-expanded', String(full));
  if (!card.classList.contains('open') || !sheetMQ.matches) { card.style.transform = ''; return; }
  card.style.transform = full ? 'translateY(0px)' : `translateY(${sheetMetrics().peek}px)`;
}
function setSheet(s) { sheetState = s; placeSheet(); }
addEventListener('resize', placeSheet);
sheetMQ.addEventListener?.('change', placeSheet);
let sdrag = null;
function sheetDown(e) {
  if (!sheetMQ.matches || !card.classList.contains('open') || e.target.closest('.x')) return;
  const { ch, peek } = sheetMetrics();
  const base = sheetState === 'full' ? 0 : peek;
  sdrag = { y: e.clientY, base, off: base, ch, peek, moved: false, vy: 0, ly: e.clientY, lt: performance.now() };
  card.style.transition = 'none';
  e.currentTarget.setPointerCapture?.(e.pointerId);
}
function sheetMove(e) {
  if (!sdrag) return;
  const dy = e.clientY - sdrag.y;
  if (Math.abs(dy) > 6) sdrag.moved = true;
  if (!sdrag.moved) return;
  let off = sdrag.base + dy;
  if (off < 0) off *= 0.3; // rubber band above the top
  sdrag.off = Math.min(sdrag.ch, off);
  const now = performance.now();
  if (now > sdrag.lt) { sdrag.vy = 0.7 * sdrag.vy + 0.3 * ((e.clientY - sdrag.ly) / (now - sdrag.lt)); sdrag.ly = e.clientY; sdrag.lt = now; }
  card.style.transform = `translateY(${sdrag.off}px)`;
}
function sheetUp(e) {
  if (!sdrag) return;
  const d = sdrag; sdrag = null;
  card.style.transition = '';
  if (e.type === 'pointercancel') { placeSheet(); return; }
  if (!d.moved) { setSheet(sheetState === 'full' ? 'peek' : 'full'); return; } // a tap toggles
  if (d.off > d.peek + 48 || (d.vy > 0.9 && d.base === d.peek)) { closeCard(); return; }
  if (d.vy < -0.35) setSheet('full');
  else if (d.vy > 0.35) setSheet('peek');
  else if (d.base === d.peek) setSheet(d.off < d.peek - 50 ? 'full' : 'peek');
  else setSheet(d.off > 50 ? 'peek' : 'full');
}
for (const el of [card.querySelector('.grab'), card.querySelector('.card-head')]) {
  el.addEventListener('pointerdown', sheetDown);
  el.addEventListener('pointermove', sheetMove);
  el.addEventListener('pointerup', sheetUp);
  el.addEventListener('pointercancel', sheetUp);
}
// keyboard users: Enter or Space on the Details button
moreBtn.addEventListener('click', (e) => { if (e.detail === 0) setSheet(sheetState === 'full' ? 'peek' : 'full'); });
function select(id, { fly = false } = {}) {
  units.set({ selected: id, hover: -1 });
  hideTip();
  if (id < 0) { closeCard(); return; }
  tab = 'overview';
  if (!card.classList.contains('open')) sheetState = 'peek';
  card.classList.add('open'); card.setAttribute('aria-hidden', 'false');
  renderCard();
  document.body.classList.add('sheet');
  closeAmen();
  if (fly) { stopTour(); flyTo(units.viewOf(id)); }
  if (embedded) parent.postMessage({ type: 'aurora:unit', unit: unitInfo(units.units[id]) }, '*');
}
function closeCard() {
  card.classList.remove('open', 'full'); card.setAttribute('aria-hidden', 'true');
  card.style.transform = ''; sheetState = 'peek';
  document.body.classList.remove('sheet');
  if (units.state.selected >= 0) units.set({ selected: -1 });
}
const unitInfo = (u) => ({ no: u.no, floor: u.floor, type: `${TYPES[u.type].name} ${TYPES[u.type].option}`, title: TYPES[u.type].title, total_m2: TYPES[u.type].total });
card.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; setSheet('full'); renderCard(); }));
card.querySelector('[data-close]').addEventListener('click', closeCard);
$('btnLocate').addEventListener('click', () => { if (units.state.selected >= 0) { stopTour(); setSheet('peek'); flyTo(units.viewOf(units.state.selected)); } });
$('btnPay').addEventListener('click', () => {
  const u = units.units[units.state.selected];
  if (tab !== 'pay') { tab = 'pay'; setSheet('full'); renderCard(); return; }
  if (cfg.enquireUrl) window.open(cfg.enquireUrl.replace('{unit}', encodeURIComponent(u.no)), '_blank', 'noopener');
  else if (embedded) parent.postMessage({ type: 'aurora:enquire', unit: unitInfo(u) }, '*');
  else { tab = 'plan'; renderCard(); }
});
$('lightbox').addEventListener('click', () => $('lightbox').classList.remove('open'));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('lightbox').classList.remove('open'); closeCard(); closeAmen(); } });

function pickAt(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  return units.pick(ndc, camera);
}
function hideTip() { tip.classList.remove('show'); canvas.style.cursor = ''; }
let hoverReq = 0, hoverXY = null, dragging = false;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !finePointer) return;
  if (e.buttons) { dragging = true; return; }
  hoverXY = [e.clientX, e.clientY];
  if (!hoverReq) hoverReq = requestAnimationFrame(() => {
    hoverReq = 0;
    if (!hoverXY || anim) return;
    const id = pickAt(hoverXY[0], hoverXY[1]);
    if (id !== units.state.hover) units.set({ hover: id === units.state.selected ? -1 : id });
    if (id >= 0) {
      const u = units.units[id], T = TYPES[u.type];
      tip.innerHTML = `<b>Residence ${u.no} \u00b7 ${esc(CATS[u.cat].short || CATS[u.cat].label)} ${T.option}</b> \u2014 ${fmtA(T.total)} m\u00b2<span>Click for plan & payment plan</span>`;
      const w = tip.offsetWidth;
      tip.style.transform = `translate(${Math.min(innerWidth - w - 12, hoverXY[0] + 16)}px, ${hoverXY[1] + 18}px)`;
      tip.classList.add('show'); canvas.style.cursor = 'pointer';
    } else hideTip();
  });
});
canvas.addEventListener('pointerleave', () => { hoverXY = null; if (units.state.hover >= 0) units.set({ hover: -1 }); hideTip(); });
// a tap or click (not a drag) selects the home under the pointer
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now(), n: e.isPrimary }; dragging = false; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || !e.isPrimary) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), dt = performance.now() - downAt.t;
  downAt = null;
  if (moved > 8 || dt > 500) return;
  const id = pickAt(e.clientX, e.clientY);
  if (id >= 0) select(id);
  else if (units.state.selected >= 0 && !finePointer) closeCard();
});

// ------------------------------------------------------------------ amenities: pins, card and flights
const pinsEl = $('pins'), amen = $('amen'), btnAmen = $('btnAmen');
const pinV = new THREE.Vector3();
const pins = AMENITIES.map((a, i) => {
  const b = document.createElement('button');
  b.className = 'pin panel';
  b.innerHTML = `<i>${i + 1}</i><span>${esc(a.name)}</span>`;
  b.title = a.name;
  b.addEventListener('click', () => showAmen(a));
  pinsEl.appendChild(b);
  return { a, b, p: new THREE.Vector3(...a.pin) };
});
let pinsOn = false;
function setPins(on) {
  pinsOn = on;
  pinsEl.classList.toggle('off', !on);
  btnAmen.classList.toggle('on', on);
  btnAmen.setAttribute('aria-pressed', String(on));
  if (!on) closeAmen();
}
function showAmen(a) {
  closeCard();
  stopTour();
  amen.querySelector('h3 span').textContent = a.name;
  amen.querySelector('p').textContent = a.text;
  amen.classList.add('open');
  flyTo({ ...a.view, fov: 52 });
}
function closeAmen() { amen.classList.remove('open'); }
amen.querySelector('[data-close]').addEventListener('click', closeAmen);
btnAmen.addEventListener('click', () => { stopTour(); closeCard(); setPins(!pinsOn); if (pinsOn) flyTo('aerial'); });
function updatePins() {
  if (!pinsOn) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // nearest first; a pin whose label would overlap one already placed shows only its number
  for (const P of pins) { pinV.copy(P.p).project(camera); P.x = ((pinV.x + 1) / 2) * w; P.y = ((1 - pinV.y) / 2) * h; P.z = pinV.z; }
  const placed = [];
  for (const P of [...pins].sort((a, b) => a.z - b.z)) {
    const vis = P.z < 1 && P.x > -20 && P.x < w + 20 && P.y > 40 && P.y < h + 20;
    P.b.style.display = vis ? '' : 'none';
    if (!vis) continue;
    const bw = P.full || (P.full = P.b.offsetWidth || 140);
    const r = [P.x - bw / 2, P.y - 32, P.x + bw / 2, P.y];
    const hit = placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    P.b.classList.toggle('mini', hit);
    if (!hit) placed.push(r);
    P.b.style.transform = `translate(${P.x}px, ${P.y}px) translate(-50%, -100%)`;
  }
}

// ------------------------------------------------------------------ sizing, visibility, adaptive quality
// Changing a WebGL canvas's size wipes it. If that happens between frames the screen shows a
// black flash (iOS sends resize events often), so resizes only mark the size dirty and are
// applied at the start of the next frame, right before it is drawn, and only when the size changed.
let dpr = CFG.dpr, sizeDirty = true, lastSize = '';
function resize() { sizeDirty = true; }
function applySize() {
  sizeDirty = false;
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  const key = `${w}x${h}@${dpr}`;
  if (key === lastSize) return;
  lastSize = key;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); }
  glowMat.uniforms.uScale.value = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
new ResizeObserver(resize).observe(canvas);
addEventListener('resize', resize);

let visible = true;
const setRunning = () => renderer.setAnimationLoop(visible && !document.hidden ? frame : null);
document.addEventListener('visibilitychange', setRunning);
if ('IntersectionObserver' in window) {
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; setRunning(); }).observe(canvas);
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  renderer.setAnimationLoop(null);
  loader.classList.remove('done');
  fail('The 3D view was paused by the browser to save memory. Tap to reload.');
  loader.addEventListener('click', () => location.reload(), { once: true });
});

// adaptive resolution: lower it when frames are slow. Once a raise has had to be undone it is
// not raised again, so the resolution cannot keep switching up and down.
let frames = 0, acc = 0, cooldown = 0, lastStep = '', noRaise = false;
function adapt(dtMs) {
  if (dtMs > 250) return; // a stall (tab switch, alert), not a slow frame
  frames++; acc += dtMs;
  if (frames < 90) return;
  const avg = acc / frames; frames = 0; acc = 0;
  if (cooldown > 0) { cooldown--; return; }
  if (avg > 26 && dpr > CFG.minDpr) {
    if (lastStep === 'up') noRaise = true;
    dpr = Math.max(CFG.minDpr, dpr - 0.25); lastStep = 'down'; sizeDirty = true; cooldown = 2;
  } else if (!noRaise && avg < 12 && dpr < CFG.dpr) {
    dpr = Math.min(CFG.dpr, dpr + 0.25); lastStep = 'up'; sizeDirty = true; cooldown = 4;
  }
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let last = performance.now();
function frame(now) {
  if (sizeDirty) applySize();
  const dt = Math.min(0.05, clock.getDelta());
  U.uTime.value += dt;
  stepAnim(now);
  stepTween(now);
  controls.update(dt);
  // keep the camera above ground and the pivot near the site
  if (camera.position.y < 1.2) camera.position.y = 1.2;
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -220, 220);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -220, 220);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 80);
  life.update(dt, U.uTime.value, U.uNight.value);
  envTimer += dt; shadowTimer += dt;
  // while the sun moves, refresh shadows at most ~20 times a second
  if (shadowDirty && shadowTimer > 0.05) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowTimer = 0; }
  if (envDirty && envTimer > 0.18) { updateEnv(); envDirty = false; envTimer = 0; }
  units.tick(U.uTime.value);
  camera.updateMatrixWorld();
  U.uSunView.value.copy(sun.position).sub(sun.target.position).transformDirection(camera.matrixWorldInverse);
  if (composer) composer.render(); else renderer.render(scene, camera);
  updatePins();
  adapt(now - last);
  last = now;
}

// ------------------------------------------------------------------ start
if (Q.has('time')) setTime(THREE.MathUtils.clamp(parseFloat(Q.get('time')) || 0, 0, 1), { env: 'now' });
else setMode(Q.get('mode') === 'night' ? 'night' : 'day', false);
if (Q.has('time')) document.querySelectorAll('#dn [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mode === 'night') === (state.t < 0.35))));
if (['studio', 'one', 'two', 'all'].includes(Q.get('filter'))) setFilter(Q.get('filter'));
setLife(Q.get('life') === '1');
applySize();
jumpTo(VIEWS[Q.get('view')] ? Q.get('view') : 'aerial');

async function start() {
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); } catch (e) { /* compile lazily instead */ }
  renderer.shadowMap.needsUpdate = true;
  setRunning();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loader.classList.add('done');
    if (Q.get('tour') === '1') startTour();
    else { hint.classList.add('show'); hintTimer = setTimeout(hideHint, 4200); }
    const want = Q.get('unit') && units.units.find((u) => u.no === Q.get('unit'));
    if (want) select(want.id, { fly: true });
  }));
}
start();

// expose for debugging and for host pages (postMessage API)
window.aurora = {
  setMode, setTime: (t) => setTime(t, { env: 'now' }), flyTo, jumpTo, setLife, setFilter: (f) => { units.set({ filter: null }); setFilter(f); },
  selectUnit: (no) => { const u = units.units.find((x) => x.no === String(no)); if (u) select(u.id, { fly: true }); }, units: units.units,
  setSheet, renderer, scene, camera, controls, tier, D, buildMs,
};
addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'aurora:mode') setMode(m.value);
  if (m.type === 'aurora:setTime' && typeof m.value === 'number') window.aurora.setTime(THREE.MathUtils.clamp(m.value, 0, 1));
  if (m.type === 'aurora:view' && VIEWS[m.value]) flyTo(m.value);
  if (m.type === 'aurora:life') setLife(!!m.value);
  if (m.type === 'aurora:filter') window.aurora.setFilter(m.value);
  if (m.type === 'aurora:unit') window.aurora.selectUnit(m.value);
  if (m.type === 'aurora:config') {
    if (Array.isArray(m.paymentPlan) && m.paymentPlan.length) cfg.paymentPlan = m.paymentPlan;
    if (m.prices && typeof m.prices === 'object') Object.assign(cfg.prices, m.prices);
    if (typeof m.currency === 'string') cfg.currency = m.currency;
    if (typeof m.enquireUrl === 'string') cfg.enquireUrl = m.enquireUrl;
    if (typeof m.planNote === 'string') cfg.planNote = m.planNote;
    if (units.state.selected >= 0) renderCard();
  }
});
