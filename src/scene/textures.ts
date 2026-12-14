// Texturas geradas em código (DataTexture): funcionam na web e no nativo sem
// carregar arquivos nem depender de <canvas>.

import * as THREE from 'three';

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; }
  return s;
}

function make(n: number, fill: (x: number, y: number) => [number, number, number, number?], repeat = 1, srgb = true) {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [r, g, b, a = 255] = fill(x / n, y / n);
    const i = (y * n + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const cache = new Map<string, THREE.Texture>();
const once = (k: string, f: () => THREE.Texture) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k)!; };

/** Concreto manchado: base do piso e das paredes. */
export const concrete = (tone = 1) => once(`concrete${tone}`, () => make(256, (u, v) => {
  const n = fbm(u * 8, v * 8, 5);
  const stain = fbm(u * 2 + 9, v * 2 + 3, 3);
  const g = (70 + n * 70 - stain * 30) * tone;
  return [g, g * 0.99, g * 0.97];
}, 1));

/** Rugosidade do piso: poças mais lisas (escuras) espalhadas no concreto. */
export const wetRoughness = () => once('wet', () => make(256, (u, v) => {
  const p = fbm(u * 3 + 4, v * 3 + 1, 4);
  const r = p > 0.52 ? 30 : 30 + (0.52 - p) * 500;
  const c = Math.min(255, r + fbm(u * 20, v * 20, 2) * 40);
  return [c, c, c];
}, 1, false));

/** Faixas de advertência amarelo/preto em diagonal. */
export const hazard = () => once('hazard', () => make(128, (u, v) => (Math.floor((u + v) * 6) % 2 === 0 ? [214, 170, 30] : [20, 20, 22]), 1));

/** Lâminas da porta de enrolar. */
export const slats = () => once('slats', () => make(128, (_u, v) => {
  const s = (v * 18) % 1;
  const g = s < 0.12 ? 30 : 92 + Math.sin(s * Math.PI) * 30;
  return [g, g * 1.01, g * 1.03];
}, 1));

/** Janelas acesas de prédios à noite. */
export const windows = () => once('windows', () => make(256, (u, v) => {
  const cx = Math.floor(u * 24), cy = Math.floor(v * 40);
  const fx = (u * 24) % 1, fy = (v * 40) % 1;
  const lit = hash(cx, cy) > 0.72;
  if (fx < 0.25 || fy < 0.35 || !lit) return [10, 12, 18];
  const warm = hash(cy, cx) > 0.4;
  return warm ? [255, 196, 120] : [170, 200, 255];
}, 1));

/** Painel perfurado da parede de ferramentas. */
export const pegboard = () => once('peg', () => make(128, (u, v) => {
  const fx = (u * 16) % 1 - 0.5, fy = (v * 16) % 1 - 0.5;
  return fx * fx + fy * fy < 0.04 ? [8, 8, 9] : [38, 39, 42];
}, 1));

/** Sombra de contato: gradiente radial suave. */
export const softShadow = () => once('shadow', () => {
  const t = make(128, (u, v) => {
    const dx = u * 2 - 1, dy = v * 2 - 1;
    const d = Math.sqrt(dx * dx + dy * dy);
    return [0, 0, 0, Math.round(Math.pow(Math.max(0, 1 - d), 1.8) * 255)];
  }, 1, false);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
});
