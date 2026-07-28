import * as THREE from 'three';

/**
 * Procedural fallback textures for the rocky planets, so the project renders
 * fully without any external asset. If a real NASA map is dropped into
 * `public/textures/<id>.jpg` it is used instead (see `loadPlanetTexture`).
 *
 * The generator paints banded fBm-ish value noise in equirectangular space,
 * tinted around the body's base colour, plus a few darker impact basins.
 */

function hash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq, seed + i * 13);
    freq *= 2;
    amp *= 0.5;
  }
  return value;
}

/**
 * Build an equirectangular colour map for a rocky body.
 * `variance` controls how much the surface deviates from the base colour;
 * `craters` adds dark circular basins (moons/Mercury look better with them).
 */
export function makeRockyTexture(
  baseColor: number,
  opts: { seed?: number; variance?: number; craters?: number; width?: number } = {},
): THREE.Texture {
  const { seed = 1, variance = 0.35, craters = 0, width = 512 } = opts;
  const w = width;
  const h = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const base = new THREE.Color(baseColor);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const tmp = new THREE.Color();

  for (let y = 0; y < h; y++) {
    // Latitude scale factor: compress noise near the poles to reduce the
    // pinching that equirectangular mapping otherwise produces.
    const lat = (y / h) * Math.PI;
    const latScale = Math.max(Math.sin(lat), 0.15);
    for (let x = 0; x < w; x++) {
      const u = (x / w) * 8 * latScale;
      const v = (y / h) * 8;
      const n = fbm(u, v, seed);
      // Bias lightness by the noise field.
      const l = THREE.MathUtils.clamp(hsl.l + (n - 0.5) * variance, 0.04, 0.95);
      const s = THREE.MathUtils.clamp(hsl.s * (0.75 + 0.5 * n), 0, 1);
      tmp.setHSL(hsl.h, s, l);
      const i = (y * w + x) * 4;
      img.data[i + 0] = Math.round(tmp.r * 255);
      img.data[i + 1] = Math.round(tmp.g * 255);
      img.data[i + 2] = Math.round(tmp.b * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Impact basins: soft dark discs with a slightly brighter rim.
  for (let c = 0; c < craters; c++) {
    const cx = hash(c, 7, seed) * w;
    const cy = h * (0.12 + 0.76 * hash(c, 19, seed));
    const r = 3 + 16 * hash(c, 31, seed) ** 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.18)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Try to load `public/textures/<id>.jpg`; fall back to the procedural map if
 * the file is absent. Returns the fallback immediately and swaps in the real
 * texture on the material once it loads, so nothing blocks first paint.
 */
export function loadPlanetTexture(
  id: string,
  baseColor: number,
  material: THREE.MeshStandardMaterial,
  opts: { seed?: number; variance?: number; craters?: number } = {},
): THREE.Texture {
  const fallback = makeRockyTexture(baseColor, opts);
  new THREE.TextureLoader().load(
    `${import.meta.env.BASE_URL}textures/${id}.jpg`,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      material.map = tex;
      material.needsUpdate = true;
      fallback.dispose();
    },
    undefined,
    () => {
      // No texture shipped for this body — the procedural map stands in.
    },
  );
  return fallback;
}
