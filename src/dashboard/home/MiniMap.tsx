import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Polygon, Polyline } from 'react-native-svg';
import { ROUTE, ROUTE_DESTINATION, ROUTE_DURATION_S, ROUTE_LENGTH_M, ROUTE_STEPS, type LngLat } from '../../mock/route';
import { fmt } from '../../obd/pids';
import { Card, Muted, T } from '../primitives';
import { go } from '../Shell';
import { useTheme } from '../theme';

/*
 * Minimapa sem SDK nem chave: mosaico de tiles raster públicos da Esri (Gray Canvas,
 * base + rótulos, variante clara/escura conforme o tema) + trajeto em SVG.
 * (As tiles da CARTO passaram a exigir chave; a Esri Canvas segue aberta com atribuição.)
 * Funciona igual no web e no nativo. O carro avança pela distância real da viagem
 * (OBD: velocidade integrada), então anda no mapa enquanto o motor simulado roda.
 */

const TILE = 256;
const MAX_ZOOM = 17;
/** Zoom máximo servido pela Esri Canvas; acima disso a tile é ampliada. */
const MAX_TILE_ZOOM = 16;
const PAD = 26;

const worldX = (lng: number, z: number) => (TILE * 2 ** z * (lng + 180)) / 360;
function worldY(lat: number, z: number) {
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

const BOUNDS = ROUTE.reduce(
  (b, [lng, lat]) => ({ minX: Math.min(b.minX, worldX(lng, 0)), maxX: Math.max(b.maxX, worldX(lng, 0)), minY: Math.min(b.minY, worldY(lat, 0)), maxY: Math.max(b.maxY, worldY(lat, 0)) }),
  { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
);

/** Posição na rota a `d` metros do início: ponto interpolado e índice do segmento. */
function pointAt(d: number): { p: LngLat; seg: number } {
  let i = 1;
  while (i < CUM.length - 1 && CUM[i] < d) i++;
  const t = Math.min(1, Math.max(0, (d - CUM[i - 1]) / (CUM[i] - CUM[i - 1] || 1)));
  const a = ROUTE[i - 1];
  const b = ROUTE[i];
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], seg: i };
}

function distanceLabel(m: number) {
  return m >= 1000 ? `${fmt(m / 1000, 1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`;
}

const tileUrl = (dark: boolean, layer: 'Base' | 'Reference', z: number, x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${dark ? 'Dark' : 'Light'}_Gray_${layer}/MapServer/tile/${z}/${y}/${x}`;

/** `now`: horário da última leitura OBD (ms), usado para a previsão de chegada. */
export function MiniMap({ tripKm, now, height }: { tripKm: number; now: number | null; height: number }) {
  const c = useTheme();
  const dark = c.mode === 'dark';
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (!size || Math.abs(size.w - width) > 1 || Math.abs(size.h - h) > 1) setSize({ w: width, h });
  };

  // Progresso na rota pela distância da viagem (volta ao início ao chegar).
  const done = (tripKm * 1000) % ROUTE_LENGTH_M;
  const here = pointAt(done);
  const next = ROUTE_STEPS.find((s) => s.atM > done) ?? ROUTE_STEPS[ROUTE_STEPS.length - 1];
  const left = ROUTE_LENGTH_M - done;
  // Tempo do roteador ajustado para trânsito urbano (×1,4).
  const etaMin = Math.max(1, Math.round(((left / ROUTE_LENGTH_M) * ROUTE_DURATION_S * 1.4) / 60));
  const arrival = now ? new Date(now + etaMin * 60_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null;

  let map = null;
  if (size && size.w > 0 && size.h > 0) {
    const { w, h } = size;
    // Zoom fracionário que enquadra a rota inteira; tiles no zoom inteiro abaixo, escalados.
    const zf = Math.min(MAX_ZOOM, Math.log2(Math.min((w - PAD * 2) / (BOUNDS.maxX - BOUNDS.minX), (h - PAD * 2 - 116) / (BOUNDS.maxY - BOUNDS.minY))));
    const zt = Math.min(MAX_TILE_ZOOM, Math.floor(zf));
    const tileSize = TILE * 2 ** (zf - zt);
    const k = 2 ** zf;
    // Overlays de ~58 px no topo e na base: o enquadramento reserva essa faixa.
    const ox = ((BOUNDS.minX + BOUNDS.maxX) / 2) * k - w / 2;
    const oy = ((BOUNDS.minY + BOUNDS.maxY) / 2) * k - h / 2;
    const px = ([lng, lat]: LngLat) => `${(worldX(lng, zf) - ox).toFixed(1)},${(worldY(lat, zf) - oy).toFixed(1)}`;
    const xy = ([lng, lat]: LngLat) => [worldX(lng, zf) - ox, worldY(lat, zf) - oy];

    const tiles: { key: string; base: string; labels: string; left: number; top: number }[] = [];
    for (let tx = Math.floor(ox / tileSize); tx <= Math.floor((ox + w) / tileSize); tx++) {
      for (let ty = Math.floor(oy / tileSize); ty <= Math.floor((oy + h) / tileSize); ty++) {
        tiles.push({ key: `${zt}-${tx}-${ty}`, base: tileUrl(dark, 'Base', zt, tx, ty), labels: tileUrl(dark, 'Reference', zt, tx, ty), left: tx * tileSize - ox, top: ty * tileSize - oy });
      }
    }

    const passed = [...ROUTE.slice(0, here.seg), here.p].map(px).join(' ');
    const ahead = [here.p, ...ROUTE.slice(here.seg)].map(px).join(' ');
    const [cx, cy] = xy(here.p);
    const [nx, ny] = xy(ROUTE[Math.min(here.seg, ROUTE.length - 1)]);
    const heading = (Math.atan2(ny - cy, nx - cx) * 180) / Math.PI + 90;
    const [sx, sy] = xy(ROUTE[0]);
    const [ex, ey] = xy(ROUTE[ROUTE.length - 1]);

    map = (
      <>
        {tiles.map((t) => (
          <View key={t.key} style={{ position: 'absolute', left: t.left, top: t.top, width: tileSize + 0.5, height: tileSize + 0.5 }}>
            <Image source={{ uri: t.base }} fadeDuration={0} style={[StyleSheet.absoluteFill, dark && { opacity: 0.7 }]} accessibilityIgnoresInvertColors />
            <Image source={{ uri: t.labels }} fadeDuration={0} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
          </View>
        ))}
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Polyline points={passed} stroke={dark ? 'rgba(255,255,255,0.35)' : 'rgba(17,21,32,0.3)'} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Polyline points={ahead} stroke={c.red} strokeOpacity={0.25} strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Polyline points={ahead} stroke={c.red} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={sx} cy={sy} r={5} fill={c.side} stroke={c.muted} strokeWidth={2.5} />
          <Circle cx={ex} cy={ey} r={9} fill={c.red} fillOpacity={0.25} />
          <Circle cx={ex} cy={ey} r={5.5} fill={c.side} stroke={c.red} strokeWidth={3} />
          <Circle cx={cx} cy={cy} r={17} fill={c.blue} fillOpacity={0.18} />
          <G transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${heading.toFixed(0)})`}>
            <Circle r={10} fill="#ffffff" />
            <Polygon points="0,-6.5 5,5 0,2.6 -5,5" fill={c.blue} />
          </G>
        </Svg>
      </>
    );
  }

  return (
    <Card style={{ minHeight: height, padding: 0 }}>
      <Pressable
        onPress={() => go('viagens')}
        accessibilityRole="button"
        accessibilityLabel={`Navegação para ${ROUTE_DESTINATION}. ${next.text}, ${next.street}, em ${distanceLabel(next.atM - done)}. Chegada em ${etaMin} minutos.`}
        style={[StyleSheet.absoluteFill, { backgroundColor: dark ? '#0e1117' : '#eef0f3' }]}
        onLayout={onLayout}
      >
        {map}
      </Pressable>

      <View pointerEvents="none" style={[st.box, { top: 12, left: 12, right: 12, backgroundColor: c.overlay, borderColor: c.line }]}>
        <View style={[st.turn, { backgroundColor: c.red }]}>
          <T style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{next.arrow}</T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 18, fontWeight: '800' }}>{distanceLabel(next.atM - done)}</T>
          <Muted style={{ fontSize: 12 }} numberOfLines={1}>
            {next.text} · {next.street}
          </Muted>
        </View>
      </View>

      <View pointerEvents="none" style={[st.box, { bottom: 12, left: 12, right: 12, backgroundColor: c.overlay, borderColor: c.line, paddingVertical: 10 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontWeight: '700' }}>
            <T style={{ color: c.green, fontWeight: '800' }}>{etaMin} min</T> · {distanceLabel(left)}
            {arrival ? ` · chegada ${arrival}` : ''}
          </T>
          <Muted style={{ fontSize: 11, marginTop: 2 }} numberOfLines={1}>
            Destino: {ROUTE_DESTINATION}
          </Muted>
        </View>
        <Muted style={{ fontSize: 9, alignSelf: 'flex-end' }}>© Esri · OpenStreetMap</Muted>
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  box: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 8 },
  turn: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
