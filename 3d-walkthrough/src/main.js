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

// ------------------------------------------------------------------ settings
// URL options for embedding: ?time=0..1  ?view=aerial|boulevard|courtyard|rooftop|arrival|plan
//                            ?life=1 (traffic)  ?quality=low|medium|high  ?ui=0 (hide controls)  ?tour=1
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
buildBuilding({ B, P, glows, detail: tier });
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
      vec3 zen = vec3(0.006, 0.012, 0.035), hor = vec3(0.045, 0.06, 0.12);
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
const state = { t: 0.42 };

function setTime(t, { env = 'throttle' } = {}) {
  state.t = t;
  const elev = -16 + 72 * Math.pow(t, 1.15);           // sun elevation in degrees
  const az = THREE.MathUtils.degToRad(lerp(62, 22, t)); // from the boulevard side, swinging toward noon
  const el = THREE.MathUtils.degToRad(elev);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  SU.sunPosition.value.copy(sunDir);
  SU.turbidity.value = lerp(4.2, 2.4, smooth(4, 35, elev));
  SU.rayleigh.value = lerp(2.2, 1.0, smooth(2, 40, elev));

  const night = 1 - smooth(-7, 2.5, elev);
  const dusk = 1 - smooth(1, 14, elev);
  U.uNight.value = night;
  U.uDusk.value = dusk;

  // key light: sun by day, cool moonlight at night
  if (elev > -3) {
    const warm = smooth(-1, 20, elev);
    sun.color.copy(mixHex(0xffa066, 0xfff2e2, warm));
    sun.intensity = 3.6 * smooth(-3, 6, elev);
    sun.position.copy(sunDir).multiplyScalar(300).add(sun.target.position);
  } else {
    sun.color.set(0x9db4ff);
    sun.intensity = 0.32 * smooth(-3, -10, elev);
    sun.position.set(-0.35, 0.8, 0.5).normalize().multiplyScalar(300).add(sun.target.position);
  }
  hemi.color.copy(mixHex(0x5a6c99, 0xd4e3f2, smooth(-6, 20, elev)));
  hemi.groundColor.copy(mixHex(0x15130f, 0x6a5a44, smooth(-6, 20, elev)));
  hemi.intensity = lerp(0.22, 0.32, smooth(-8, 25, elev));
  scene.environmentIntensity = lerp(0.9, 0.2, smooth(-8, 6, elev));
  renderer.toneMappingExposure = lerp(0.82, 0.62, smooth(-8, 30, elev));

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
  for (const m of M.leaves) m.emissiveIntensity = 0.4 * (1 - night) + (m === M.leafBroad ? 0.03 : m === M.leafHedge ? 0.26 : 0.42) * night;
  if (bloom) bloom.strength = 0.18 + 0.55 * night;

  // labels
  const hours = 12.5 + ((56 - elev) / 72) * 9.5; // 12:30 at noon end, ~22:00 at night end
  const hh = Math.floor(hours), mm = Math.floor((hours - hh) * 60 / 5) * 5;
  $('clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('phase').textContent = elev < -6 ? 'Night' : elev < 1.5 ? 'Blue hour' : elev < 13 ? 'Golden hour' : 'Daylight';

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
  courtyard: { pos: [0, 11.0, 33.6], tgt: [0, 13.5, -14], fov: 62 },
  rooftop: { pos: [-21, 53, -42], tgt: [-37.5, 41, -4], fov: 58 },
  arrival: { pos: [22, 1.75, -87], tgt: [0, 16, -40], fov: 52 },
  plan: { pos: [0, 300, 40], tgt: [0, 0, -4], fov: 40 },
};
const aspectFov = (f) => (camera.aspect < 0.8 ? Math.min(72, f * 1.3) : f);

let anim = null; // active camera flight
function flyTo(name, dur = 2.2, done) {
  const v = VIEWS[name];
  if (!v) return;
  anim = {
    p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov,
    p1: new THREE.Vector3(...v.pos), t1: new THREE.Vector3(...v.tgt), f1: aspectFov(v.fov),
    start: performance.now(), dur: dur * 1000, done,
  };
  // arc the flight upward between distant viewpoints so it never cuts through the building
  anim.lift = Math.min(60, anim.p0.distanceTo(anim.p1) * 0.25);
  setActiveChip(name);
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
const slider = $('time');
slider.addEventListener('input', () => setTime(slider.value / 1000));
slider.addEventListener('change', () => setTime(slider.value / 1000, { env: 'now' }));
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
if (Q.get('ui') === '0') document.querySelectorAll('.top .tools, .bottom, .disclaimer').forEach((e) => (e.style.display = 'none'));

const hint = $('hint');
let hintTimer;
function hideHint() { hint.classList.remove('show'); clearTimeout(hintTimer); }

// ------------------------------------------------------------------ sizing, visibility, adaptive quality
let dpr = CFG.dpr;
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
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

let frames = 0, acc = 0, cooldown = 0;
function adapt(dtMs) {
  frames++; acc += dtMs;
  if (frames < 60) return;
  const avg = acc / frames; frames = 0; acc = 0;
  if (cooldown > 0) { cooldown--; return; }
  if (avg > 24 && dpr > CFG.minDpr) { dpr = Math.max(CFG.minDpr, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); cooldown = 2; }
  else if (avg < 13 && dpr < CFG.dpr) { dpr = Math.min(CFG.dpr, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); cooldown = 4; }
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, clock.getDelta());
  U.uTime.value += dt;
  stepAnim(now);
  controls.update(dt);
  // keep the camera above ground and the pivot near the site
  if (camera.position.y < 1.2) camera.position.y = 1.2;
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -220, 220);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -220, 220);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 80);
  life.update(dt, U.uTime.value, U.uNight.value);
  envTimer += dt; shadowTimer += dt;
  // while the slider is dragged, refresh shadows at most ~20 times a second
  if (shadowDirty && shadowTimer > 0.05) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowTimer = 0; }
  if (envDirty && envTimer > 0.18) { updateEnv(); envDirty = false; envTimer = 0; }
  if (composer) composer.render(); else renderer.render(scene, camera);
  adapt(now - last);
  last = now;
}

// ------------------------------------------------------------------ start
const t0 = Q.has('time') ? THREE.MathUtils.clamp(parseFloat(Q.get('time')) || 0, 0, 1) : 0.42;
slider.value = String(Math.round(t0 * 1000));
setTime(t0, { env: 'now' });
setLife(Q.get('life') === '1');
resize();
jumpTo(VIEWS[Q.get('view')] ? Q.get('view') : 'aerial');

async function start() {
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); } catch (e) { /* compile lazily instead */ }
  renderer.shadowMap.needsUpdate = true;
  setRunning();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loader.classList.add('done');
    if (Q.get('tour') === '1') startTour();
    else { hint.classList.add('show'); hintTimer = setTimeout(hideHint, 4200); }
  }));
}
start();

// expose for debugging and for host pages (postMessage API)
window.aurora = { setTime: (t) => { slider.value = String(t * 1000); setTime(t, { env: "now" }); }, flyTo, jumpTo, setLife, renderer, scene, camera, controls, tier, D, buildMs };
addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'aurora:setTime' && typeof m.value === 'number') window.aurora.setTime(THREE.MathUtils.clamp(m.value, 0, 1));
  if (m.type === 'aurora:view' && VIEWS[m.value]) flyTo(m.value);
  if (m.type === 'aurora:life') setLife(!!m.value);
});
