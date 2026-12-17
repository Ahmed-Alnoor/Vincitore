// Procedural textures drawn on canvas, so the page needs no image files.
import * as THREE from 'three';

let seed = 1337;
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
export const rr = (a, b) => a + (b - a) * rand();

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// Speckle + soft blotch noise on top of a base colour
function noise(ctx, w, h, { base, dots = 9000, dotAlpha = 0.05, blotches = 40, blotchAlpha = 0.05, light = 255, dark = 0 }) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < blotches; i++) {
    const x = rand() * w, y = rand() * h, r = rr(w * 0.05, w * 0.25);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = rand() < 0.5 ? dark : light;
    g.addColorStop(0, `rgba(${v},${v},${v},${blotchAlpha})`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = g;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      ctx.save(); ctx.translate(ox, oy); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
  }
  for (let i = 0; i < dots; i++) {
    const v = rand() < 0.5 ? dark : light;
    ctx.fillStyle = `rgba(${v},${v},${v},${dotAlpha * rand()})`;
    const s = rr(0.6, 2.2);
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

// Travertine ashlar: cream stone with fine veins and block joints.
// One texture tile = 2.4 m (set by the triplanar scale in materials.js).
export function stoneTexture(joints = true, rustic = false) {
  const S = 512;
  const [c, x] = canvas(S);
  noise(x, S, S, { base: '#e8d9bd', dots: 16000, dotAlpha: 0.08, blotches: 70, blotchAlpha: 0.07, light: 255, dark: 120 });
  // per-block tone shifts so ashlar reads as individual stones
  if (joints) {
    for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) {
      const off = r % 2 ? S / 4 : 0, v = rr(-12, 12);
      x.fillStyle = v > 0 ? `rgba(255,248,232,${v / 150})` : `rgba(120,96,64,${-v / 150})`;
      x.fillRect((off + (k * S) / 2) % S, (r * S) / 4, S / 2, S / 4);
      if (off) x.fillRect(off + (k * S) / 2 - S, (r * S) / 4, S / 2, S / 4);
    }
  }
  // travertine veins: thin horizontal streaks
  for (let i = 0; i < 180; i++) {
    const y = rand() * S, x0 = rand() * S, len = rr(20, 140);
    x.strokeStyle = `rgba(150,128,96,${rr(0.04, 0.12)})`;
    x.lineWidth = rr(0.5, 1.6);
    x.beginPath(); x.moveTo(x0, y);
    x.bezierCurveTo(x0 + len * 0.3, y + rr(-2, 2), x0 + len * 0.6, y + rr(-2, 2), x0 + len, y + rr(-1, 1));
    x.stroke();
  }
  if (joints) {
    const rows = 4; // 0.6 m courses
    x.strokeStyle = rustic ? 'rgba(90,76,58,0.55)' : 'rgba(120,104,82,0.28)';
    x.lineWidth = rustic ? 5 : 1.6;
    for (let r = 0; r <= rows; r++) {
      const y = (r * S) / rows;
      x.beginPath(); x.moveTo(0, y); x.lineTo(S, y); x.stroke();
      const off = r % 2 ? S / 4 : 0;
      for (let k = 0; k < 2; k++) {
        const xx = (off + (k * S) / 2) % S;
        x.beginPath(); x.moveTo(xx, y); x.lineTo(xx, y + S / rows); x.stroke();
      }
    }
    if (rustic) { // light catch under each joint
      x.strokeStyle = 'rgba(255,248,230,0.35)'; x.lineWidth = 2;
      for (let r = 0; r <= rows; r++) { const y = (r * S) / rows + 4; x.beginPath(); x.moveTo(0, y); x.lineTo(S, y); x.stroke(); }
    }
  }
  return tex(c);
}

// Large-format stone paving, 4 x 4 tiles per texture tile
export function pavingTexture(base = '#d9cdb6', tiles = 4, joint = 'rgba(110,96,76,0.45)') {
  const S = 512;
  const [c, x] = canvas(S);
  noise(x, S, S, { base, dots: 12000, dotAlpha: 0.08, blotches: 30, blotchAlpha: 0.05, dark: 90 });
  const t = S / tiles;
  for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) {
    const v = rr(-14, 14);
    x.fillStyle = v > 0 ? `rgba(255,250,240,${v / 160})` : `rgba(60,50,40,${-v / 160})`;
    x.fillRect(i * t, j * t, t, t);
  }
  x.strokeStyle = joint; x.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    x.beginPath(); x.moveTo(i * t, 0); x.lineTo(i * t, S); x.stroke();
    x.beginPath(); x.moveTo(0, i * t); x.lineTo(S, i * t); x.stroke();
  }
  return tex(c);
}

export function grassTexture() {
  const S = 512;
  const [c, x] = canvas(S);
  noise(x, S, S, { base: '#56703a', dots: 0, blotches: 70, blotchAlpha: 0.12, light: 200, dark: 20 });
  for (let i = 0; i < 26000; i++) {
    const g = rr(70, 140) | 0;
    x.fillStyle = `rgba(${g * 0.55 | 0},${g},${g * 0.35 | 0},${rr(0.15, 0.5)})`;
    x.fillRect(rand() * S, rand() * S, 1, rr(1.5, 4));
  }
  return tex(c);
}

export function asphaltTexture() {
  const S = 512;
  const [c, x] = canvas(S);
  noise(x, S, S, { base: '#3d3f42', dots: 30000, dotAlpha: 0.22, blotches: 40, blotchAlpha: 0.06, light: 200, dark: 0 });
  return tex(c);
}

// Road: asphalt with lane markings. u = across road (0..1), v = along (1 tile = 12 m)
export function roadTexture(lanes = 4) {
  const W = 512, H = 512;
  const [c, x] = canvas(W, H);
  noise(x, W, H, { base: '#37393c', dots: 30000, dotAlpha: 0.22, blotches: 30, blotchAlpha: 0.06, light: 200, dark: 0 });
  // tyre wear bands
  for (let l = 0; l < lanes; l++) {
    const cx = ((l + 0.5) / lanes) * W;
    for (const o of [-0.22, 0.22]) {
      x.fillStyle = 'rgba(20,20,22,0.10)';
      x.fillRect(cx + o * (W / lanes) - 8, 0, 16, H);
    }
  }
  x.fillStyle = 'rgba(235,232,220,0.85)';
  x.fillRect(10, 0, 6, H); x.fillRect(W - 16, 0, 6, H); // edge lines
  for (let l = 1; l < lanes; l++) {
    const cx = (l / lanes) * W;
    if (l === lanes / 2) { // centre: double yellow
      x.fillStyle = 'rgba(214,170,60,0.9)';
      x.fillRect(cx - 9, 0, 5, H); x.fillRect(cx + 4, 0, 5, H);
    } else {
      x.fillStyle = 'rgba(235,232,220,0.8)';
      x.fillRect(cx - 3, 0, 6, H * 0.45);
    }
  }
  return tex(c);
}

export function crosswalkTexture() {
  const [c, x] = canvas(256, 64);
  x.clearRect(0, 0, 256, 64);
  x.fillStyle = 'rgba(240,238,230,0.92)';
  for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 6, 0, 18, 64);
  const t = tex(c, { repeat: false });
  return t;
}

// Small glass mosaic for the pool basin
export function poolTileTexture() {
  const S = 256;
  const [c, x] = canvas(S);
  x.fillStyle = '#7fd3dc'; x.fillRect(0, 0, S, S);
  const n = 16, t = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = rr(-18, 18);
    x.fillStyle = `rgb(${120 + v},${205 + v * 0.6},${215 + v * 0.4})`;
    x.fillRect(i * t + 1, j * t + 1, t - 2, t - 2);
  }
  return tex(c);
}

// Leaf cluster card (RGBA). kind: 'broad' | 'olive' | 'cypress' | 'bloom'
// Leaf-cluster cards (RGBA). Leaves are drawn back to front: twigs first, then shaded inner
// leaves, then sunlit outer leaves, each with a base-to-tip gradient and a midrib, in a natural
// spread of greens. fill=true covers the whole tile and wraps (clipped hedges).
const LEAF_PAL = {
  // [shadow, mid, sunlit, accent] per species, in sRGB
  broad: [[38, 66, 30], [72, 112, 44], [128, 162, 62], [160, 178, 84]],
  olive: [[70, 86, 64], [112, 128, 98], [160, 172, 140], [188, 192, 160]],
  cypress: [[26, 48, 30], [46, 76, 40], [76, 108, 52], [98, 124, 62]],
  pine: [[34, 58, 32], [62, 94, 46], [104, 136, 62], [132, 150, 76]],
  hedge: [[34, 64, 28], [64, 104, 40], [112, 150, 58], [140, 170, 70]],
  bloom: [[176, 14, 112], [222, 34, 146], [244, 82, 176], [252, 140, 204]],
};
export function foliageTexture(kind = 'broad', { fill = false } = {}) {
  const S = 512;
  const [c, x] = canvas(S);
  x.clearRect(0, 0, S, S);
  const pal = LEAF_PAL[kind];
  const green = LEAF_PAL[kind === 'bloom' ? 'broad' : kind];
  const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const shade = (t) => (t < 0.5 ? lerpC(pal[0], pal[1], t * 2) : lerpC(pal[1], pal[2], (t - 0.5) * 2));
  const rgb = (c3, k = 1) => `rgb(${Math.min(255, c3[0] * k) | 0},${Math.min(255, c3[1] * k) | 0},${Math.min(255, c3[2] * k) | 0})`;
  const R = S * 0.46;
  const inside = (px, py) => fill || Math.hypot(px - S / 2, py - S / 2) < R;
  const pt = () => {
    if (fill) return [rand() * S, rand() * S];
    const a = rand() * Math.PI * 2, r = Math.pow(rand(), 0.55) * R * 0.94;
    return [S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r];
  };
  // twigs
  if (kind !== 'hedge') {
    x.lineCap = 'round';
    for (let i = 0; i < (fill ? 0 : 7); i++) {
      const a = rand() * Math.PI * 2, r0 = R * 0.15, r1 = R * rr(0.6, 0.9);
      x.strokeStyle = `rgba(${rr(70, 95) | 0},${rr(58, 72) | 0},${rr(44, 52) | 0},0.9)`;
      x.lineWidth = rr(1.5, 3);
      x.beginPath(); x.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
      x.quadraticCurveTo(S / 2 + Math.cos(a + 0.3) * r1 * 0.6, S / 2 + Math.sin(a + 0.3) * r1 * 0.6, S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1);
      x.stroke();
    }
  }
  const leaf = (px, py, depth) => {
    const isFlower = kind === 'bloom' && rand() < 0.74;
    const P = isFlower ? pal : green;
    const t = Math.min(1, Math.max(0, depth * 0.85 + rr(-0.12, 0.2)));
    const base = t < 0.5 ? lerpC(P[0], P[1], t * 2) : lerpC(P[1], P[2], (t - 0.5) * 2);
    const tip = rand() < 0.12 ? P[3] : lerpC(base, P[2], 0.45);
    let L, W;
    switch (kind) {
      case 'olive': L = rr(13, 22); W = L * rr(0.2, 0.26); break;
      case 'cypress': L = rr(7, 12); W = L * 0.42; break;
      case 'pine': L = rr(16, 26); W = 1.6; break;
      case 'hedge': L = rr(8, 13); W = L * 0.55; break;
      case 'bloom': L = isFlower ? rr(8, 12) : rr(11, 17); W = L * (isFlower ? 0.8 : 0.55); break;
      default: L = rr(14, 22); W = L * rr(0.45, 0.6);
    }
    const ang = rand() * Math.PI * 2;
    for (const ox of fill ? [-S, 0, S] : [0]) for (const oy of fill ? [-S, 0, S] : [0]) {
      x.save(); x.translate(px + ox, py + oy); x.rotate(ang);
      const g = x.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, rgb(base, 0.82)); g.addColorStop(0.55, rgb(base)); g.addColorStop(1, rgb(tip));
      x.fillStyle = g;
      x.beginPath(); x.moveTo(0, 0);
      x.quadraticCurveTo(L * 0.45, -W, L, 0); x.quadraticCurveTo(L * 0.45, W, 0, 0); x.fill();
      if (L > 10 && kind !== 'pine' && !isFlower) { // midrib and a faint sheen on one half
        x.strokeStyle = rgb(base, 1.28); x.globalAlpha = 0.55; x.lineWidth = 0.8;
        x.beginPath(); x.moveTo(1, 0); x.lineTo(L * 0.9, 0); x.stroke();
        x.globalAlpha = 0.12; x.fillStyle = '#fffbe0';
        x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.45, -W, L, 0); x.closePath(); x.fill();
        x.globalAlpha = 1;
      }
      x.restore();
    }
  };
  // a dense, shaded under-layer of bigger leaves keeps the cluster solid when the texture is
  // shrunk for distance (otherwise thin leaves fade below the alpha cut-off and trees go bare)
  if (!fill) {
    for (let i = 0; i < 420; i++) {
      const a = rand() * Math.PI * 2, r = Math.pow(rand(), 0.7) * R * 0.74;
      const px = S / 2 + Math.cos(a) * r, py = S / 2 + Math.sin(a) * r;
      const c3 = lerpC(green[0], green[1], rand() * 0.6);
      x.fillStyle = rgb(c3);
      x.save(); x.translate(px, py); x.rotate(rand() * Math.PI);
      x.beginPath(); x.ellipse(0, 0, rr(14, 24), rr(8, 13), 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  }
  const n = fill ? 2600 : { olive: 1700, cypress: 2600, pine: 1300, bloom: 1900 }[kind] || 1600;
  for (let i = 0; i < n; i++) {
    const [px, py] = pt();
    if (!inside(px, py)) continue;
    // depth: back leaves (drawn first) are shaded; the upper and outer ones catch the light
    const d = i / n;
    const rim = fill ? 0.5 : Math.hypot(px - S / 2, py - S / 2) / R;
    leaf(px, py, 0.55 * d + 0.25 * rim + 0.2 * (1 - py / S));
  }
  return tex(c, { repeat: fill });
}

// Palm frond (RGBA): tapered rachis with curved, pointed leaflets in yellow-greens,
// darker near the stem and sun-bleached toward the tips; a few leaflets are dry at the ends.
export function palmFrondTexture() {
  const W = 1024, H = 192;
  const [c, x] = canvas(W, H);
  x.clearRect(0, 0, W, H);
  const mid = H / 2;
  x.lineCap = 'round';
  for (let i = 10; i < W - 6; i += 6.5) {
    const t = i / W;
    const env = Math.sin(Math.PI * Math.min(1, t * 1.08 + 0.03));
    for (const s of [-1, 1]) {
      const len = (mid - 6) * env * rr(0.82, 1.0);
      if (len < 3) continue;
      const g = rr(0.85, 1.12);
      const c0 = [62 * g, 98 * g, 34 * g], c1 = [118 * g, 150 * g, 52 * g];
      const dry = rand() < 0.05;
      const tipC = dry ? [168, 148, 86] : [150 * g, 172 * g, 70 * g];
      const ex = i + len * 0.62, ey = mid + s * len;
      const grd = x.createLinearGradient(i, mid, ex, ey);
      grd.addColorStop(0, `rgb(${c0[0] | 0},${c0[1] | 0},${c0[2] | 0})`);
      grd.addColorStop(0.6, `rgb(${c1[0] | 0},${c1[1] | 0},${c1[2] | 0})`);
      grd.addColorStop(1, `rgb(${tipC[0] | 0},${tipC[1] | 0},${tipC[2] | 0})`);
      x.fillStyle = grd;
      // a narrow curved blade: wide near the rachis, pointed at the tip
      const w0 = rr(2.2, 3.2), cx = i + len * 0.22, cy = mid + s * len * 0.6;
      x.beginPath();
      x.moveTo(i - w0, mid);
      x.quadraticCurveTo(cx - w0, cy, ex, ey);
      x.quadraticCurveTo(cx + w0 * 1.6, cy, i + w0, mid);
      x.closePath(); x.fill();
    }
  }
  // rachis
  const rg = x.createLinearGradient(0, 0, W, 0);
  rg.addColorStop(0, 'rgb(150,136,84)'); rg.addColorStop(1, 'rgb(128,140,70)');
  x.fillStyle = rg;
  x.beginPath(); x.moveTo(0, mid - 4); x.lineTo(W, mid - 0.6); x.lineTo(W, mid + 0.6); x.lineTo(0, mid + 4); x.closePath(); x.fill();
  return tex(c, { repeat: false });
}

// Palm trunk: grey-beige bark with leaf-scar rings (u runs up the trunk, v around it)
export function palmTrunkTexture() {
  const W = 512, H = 128;
  const [c, x] = canvas(W, H);
  noise(x, W, H, { base: '#bdb5a4', dots: 5000, dotAlpha: 0.08, blotches: 30, blotchAlpha: 0.06, light: 230, dark: 40 });
  // vertical fibres
  for (let i = 0; i < 260; i++) {
    x.strokeStyle = `rgba(${rand() < 0.5 ? '60,54,46' : '210,204,190'},${rr(0.05, 0.14)})`;
    x.lineWidth = rr(0.5, 1.4);
    const y = rand() * H;
    x.beginPath(); x.moveTo(rand() * W, y); x.lineTo(rand() * W, y + rr(-2, 2)); x.stroke();
  }
  // rings: a dark scar with a lighter lip, slightly wavy
  for (let u = 0; u < W; u += rr(7, 12)) {
    const w = rr(1.2, 2.6);
    x.fillStyle = 'rgba(62,56,48,0.55)';
    x.fillRect(u, 0, w, H);
    x.fillStyle = 'rgba(214,208,194,0.35)';
    x.fillRect(u + w, 0, 1.2, H);
  }
  return tex(c);
}

// Wrought-iron balcony railing (RGBA), one tile = 1.2 m wide
export function railingTexture() {
  const W = 256, H = 256;
  const [c, x] = canvas(W, H);
  x.clearRect(0, 0, W, H);
  x.strokeStyle = '#1c1c1e'; x.fillStyle = '#1c1c1e';
  x.lineWidth = 10; x.beginPath(); x.moveTo(0, 8); x.lineTo(W, 8); x.stroke(); // top rail
  x.lineWidth = 7; x.beginPath(); x.moveTo(0, H - 18); x.lineTo(W, H - 18); x.stroke();
  x.lineWidth = 4; x.beginPath(); x.moveTo(0, H - 60); x.lineTo(W, H - 60); x.stroke();
  x.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const px = (i + 0.5) * (W / 12);
    x.beginPath(); x.moveTo(px, 8); x.lineTo(px, H - 18); x.stroke();
  }
  // scroll ornaments in the lower band
  x.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const cx = (i + 0.5) * (W / 6);
    x.beginPath(); x.arc(cx - 6, H - 40, 10, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx + 6, H - 40, 10, 0, Math.PI * 2); x.stroke();
  }
  return tex(c, { srgb: true });
}

export function fabricTexture(base = '#f1e9da', stripe = 'rgba(200,186,160,0.35)') {
  const S = 256;
  const [c, x] = canvas(S);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) { x.fillStyle = stripe; x.fillRect(i * 32, 0, 3, S); }
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(120,100,70,${rand() * 0.06})`; x.fillRect(rand() * S, rand() * S, 1, 1); }
  return tex(c);
}

export function glowTexture(inner = 'rgba(255,214,150,1)', outer = 'rgba(255,170,80,0)') {
  const S = 128;
  const [c, x] = canvas(S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.45)'));
  g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}

// Lettering in brushed gold on transparent background
export function signTexture(text, { w = 1024, h = 160, size = 96, color = '#c9a95f', spacing = 0.42, sub = '' } = {}) {
  const [c, x] = canvas(w, h);
  x.clearRect(0, 0, w, h);
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `300 ${size}px Montserrat, "Helvetica Neue", Arial, sans-serif`;
  if ('letterSpacing' in x) x.letterSpacing = `${size * spacing}px`;
  x.fillText(text, w / 2 + (('letterSpacing' in x) ? size * spacing / 2 : 0), sub ? h * 0.4 : h / 2);
  if (sub) {
    x.font = `400 ${size * 0.32}px Montserrat, Arial, sans-serif`;
    if ('letterSpacing' in x) x.letterSpacing = `${size * 0.1}px`;
    x.fillText(sub, w / 2, h * 0.82);
  }
  return tex(c, { repeat: false });
}

export function parkingSignTexture(label) {
  const [c, x] = canvas(512, 96);
  x.fillStyle = '#16181c'; x.fillRect(0, 0, 512, 96);
  x.strokeStyle = '#3a3d44'; x.lineWidth = 4; x.strokeRect(2, 2, 508, 92);
  x.strokeStyle = '#f2f2f2'; x.lineWidth = 4; x.strokeRect(40, 22, 52, 52);
  x.fillStyle = '#f2f2f2'; x.font = '600 40px Montserrat, Arial, sans-serif';
  x.textBaseline = 'middle'; x.textAlign = 'center';
  x.fillText('P', 66, 50);
  x.textAlign = 'left'; x.font = '600 48px Montserrat, Arial, sans-serif';
  x.fillText(label, 130, 50);
  return tex(c, { repeat: false });
}

// Facade texture for distant neighbourhood houses (with emissive twin)
export function houseTextures() {
  const S = 256;
  const [c, x] = canvas(S);
  const [ce, xe] = canvas(S);
  noise(x, S, S, { base: '#e6dfd2', dots: 4000, dotAlpha: 0.08, blotches: 10, blotchAlpha: 0.05, dark: 90 });
  xe.fillStyle = '#000'; xe.fillRect(0, 0, S, S);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
    const wx = k * 64 + 18, wy = r * 128 + 40;
    x.fillStyle = '#2c3138'; x.fillRect(wx, wy, 28, 52);
    x.strokeStyle = '#f6f2ea'; x.lineWidth = 3; x.strokeRect(wx, wy, 28, 52);
    if (rand() < 0.45) { xe.fillStyle = `rgb(255,${190 + rand() * 30 | 0},${120 + rand() * 40 | 0})`; xe.fillRect(wx + 2, wy + 2, 24, 48); }
  }
  return [tex(c), tex(ce)];
}

// Marble inlay for the colonnade walk: travertine field with a darker diamond pattern and border
export function inlayTexture() {
  const S = 512;
  const [c, x] = canvas(S);
  noise(x, S, S, { base: '#e7dac2', dots: 9000, dotAlpha: 0.06, blotches: 30, blotchAlpha: 0.05, dark: 110 });
  x.fillStyle = 'rgba(150,118,84,0.55)';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const cx = (i + 0.5) * S / 2, cy = (j + 0.5) * S / 2, r = S / 4 - 18;
    x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); x.fill();
    x.fillStyle = 'rgba(238,228,206,0.9)';
    x.beginPath(); x.arc(cx, cy, r * 0.28, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(150,118,84,0.55)';
  }
  x.strokeStyle = 'rgba(120,96,70,0.5)'; x.lineWidth = 3;
  for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * S / 2, 0); x.lineTo(i * S / 2, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 2); x.lineTo(S, i * S / 2); x.stroke(); }
  return tex(c);
}

// Teak decking planks (u across planks)
export function deckTexture() {
  const S = 512;
  const [c, x] = canvas(S);
  x.fillStyle = '#8a6646'; x.fillRect(0, 0, S, S);
  const n = 8, w = S / n;
  for (let i = 0; i < n; i++) {
    const v = rr(-18, 18);
    x.fillStyle = `rgb(${138 + v},${102 + v * 0.8},${70 + v * 0.6})`;
    x.fillRect(i * w + 2, 0, w - 4, S);
    for (let k = 0; k < 40; k++) {
      x.strokeStyle = `rgba(70,46,28,${rr(0.05, 0.16)})`; x.lineWidth = rr(0.5, 1.5);
      const px = i * w + rr(4, w - 4);
      x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + rr(-3, 3), S / 3, px + rr(-3, 3), S * 2 / 3, px + rr(-2, 2), S); x.stroke();
    }
    x.fillStyle = 'rgba(40,28,18,0.6)'; x.fillRect(i * w + 2, rr(0, S), w - 4, 2);
  }
  return tex(c);
}

// Outdoor rug: woven border pattern
export function rugTexture() {
  const S = 256;
  const [c, x] = canvas(S);
  x.fillStyle = '#d8cbb3'; x.fillRect(0, 0, S, S);
  x.strokeStyle = '#8c7556'; x.lineWidth = 10; x.strokeRect(16, 16, S - 32, S - 32);
  x.strokeStyle = '#b9a383'; x.lineWidth = 3; x.strokeRect(34, 34, S - 68, S - 68);
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(90,70,50,${rand() * 0.08})`; x.fillRect(rand() * S, rand() * S, 1, 1); }
  return tex(c, { repeat: false });
}
