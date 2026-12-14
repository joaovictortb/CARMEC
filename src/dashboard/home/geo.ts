import { ROUTE, ROUTE_DURATION_S, ROUTE_LENGTH_M, ROUTE_STEPS, type LngLat, type RouteStep } from '../../mock/route';
import { fmt } from '../../obd/pids';

export { routeMeters, speedLimitAt, streetAt } from '../../mock/route';

/*
 * Geometria do trajeto de demonstração e das tiles do mapa (Web Mercator).
 * Compartilhada pelo minimapa da home e pelo mapa ao vivo do painel (versão B).
 */

export const TILE = 256;
/** Zoom máximo servido pela Esri Canvas; acima disso a tile é ampliada. */
export const MAX_TILE_ZOOM = 16;

export const worldX = (lng: number, z: number) => (TILE * 2 ** z * (lng + 180)) / 360;
export function worldY(lat: number, z: number) {
  const s = Math.sin((lat * Math.PI) / 180);
  return TILE * 2 ** z * (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI));
}

function haversine(a: LngLat, b: LngLat) {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLng = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Distância acumulada (m) até cada vértice, normalizada para o comprimento da rota. */
const CUM = (() => {
  const out = [0];
  for (let i = 1; i < ROUTE.length; i++) out.push(out[i - 1] + haversine(ROUTE[i - 1], ROUTE[i]));
  const k = ROUTE_LENGTH_M / out[out.length - 1];
  return out.map((d) => d * k);
})();

/** Caixa do trajeto em coordenadas de mundo no zoom 0. */
export const ROUTE_BOUNDS = ROUTE.reduce(
  (b, [lng, lat]) => ({ minX: Math.min(b.minX, worldX(lng, 0)), maxX: Math.max(b.maxX, worldX(lng, 0)), minY: Math.min(b.minY, worldY(lat, 0)), maxY: Math.max(b.maxY, worldY(lat, 0)) }),
  { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
);

/** Posição na rota a `d` metros do início: ponto interpolado e índice do segmento. */
export function pointAt(d: number): { p: LngLat; seg: number } {
  const m = Math.min(ROUTE_LENGTH_M, Math.max(0, d));
  let i = 1;
  while (i < CUM.length - 1 && CUM[i] < m) i++;
  const t = Math.min(1, Math.max(0, (m - CUM[i - 1]) / (CUM[i] - CUM[i - 1] || 1)));
  const a = ROUTE[i - 1];
  const b = ROUTE[i];
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], seg: i };
}

/** Rumo da via (graus, 0 = norte, horário) olhando `ahead` metros à frente. */
export function headingAt(d: number, ahead = 35): number {
  const a = pointAt(d).p;
  const b = pointAt(Math.min(ROUTE_LENGTH_M, d + ahead)).p;
  const dx = worldX(b[0], 0) - worldX(a[0], 0);
  const dy = worldY(b[1], 0) - worldY(a[1], 0);
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

export function nextStep(d: number): RouteStep {
  return ROUTE_STEPS.find((s) => s.atM > d) ?? ROUTE_STEPS[ROUTE_STEPS.length - 1];
}

/** Tempo restante (min) pelo tempo do roteador, ajustado para trânsito urbano (×1,4). */
export function etaMinutes(d: number): number {
  return Math.max(1, Math.round((((ROUTE_LENGTH_M - d) / ROUTE_LENGTH_M) * ROUTE_DURATION_S * 1.4) / 60));
}

export function distanceLabel(m: number) {
  return m >= 1000 ? `${fmt(m / 1000, 1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`;
}

export const tileUrl = (dark: boolean, layer: 'Base' | 'Reference', z: number, x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${dark ? 'Dark' : 'Light'}_Gray_${layer}/MapServer/tile/${z}/${y}/${x}`;

export interface Tile {
  key: string;
  base: string;
  labels: string;
  left: number;
  top: number;
}

/** Tiles que cobrem o retângulo [ox, oy, w, h] (px no zoom fracionário `zf`). */
export function tilesFor(dark: boolean, zf: number, ox: number, oy: number, w: number, h: number): { tiles: Tile[]; size: number } {
  const zt = Math.min(MAX_TILE_ZOOM, Math.floor(zf));
  const size = TILE * 2 ** (zf - zt);
  const tiles: Tile[] = [];
  for (let tx = Math.floor(ox / size); tx <= Math.floor((ox + w) / size); tx++) {
    for (let ty = Math.floor(oy / size); ty <= Math.floor((oy + h) / size); ty++) {
      tiles.push({ key: `${zt}-${tx}-${ty}`, base: tileUrl(dark, 'Base', zt, tx, ty), labels: tileUrl(dark, 'Reference', zt, tx, ty), left: tx * size - ox, top: ty * size - oy });
    }
  }
  return { tiles, size };
}
