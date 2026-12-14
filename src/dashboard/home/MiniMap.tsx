import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Polygon, Polyline } from 'react-native-svg';
import { ROUTE, ROUTE_DESTINATION, ROUTE_LENGTH_M, type LngLat } from '../../mock/route';
import { distanceLabel, etaMinutes, nextStep, pointAt, ROUTE_BOUNDS as BOUNDS, routeMeters, tilesFor, worldX, worldY } from './geo';
import { TileLayer } from './TileLayer';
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

const MAX_ZOOM = 17;
const PAD = 26;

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
  const done = routeMeters(tripKm);
  const here = pointAt(done);
  const next = nextStep(done);
  const left = ROUTE_LENGTH_M - done;
  const etaMin = etaMinutes(done);
  const arrival = now ? new Date(now + etaMin * 60_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null;

  let map = null;
  if (size && size.w > 0 && size.h > 0) {
    const { w, h } = size;
    // Zoom fracionário que enquadra a rota inteira; tiles no zoom inteiro abaixo, escalados.
    const zf = Math.min(MAX_ZOOM, Math.log2(Math.min((w - PAD * 2) / (BOUNDS.maxX - BOUNDS.minX), (h - PAD * 2 - 116) / (BOUNDS.maxY - BOUNDS.minY))));
    const k = 2 ** zf;
    // Overlays de ~58 px no topo e na base: o enquadramento reserva essa faixa.
    const ox = ((BOUNDS.minX + BOUNDS.maxX) / 2) * k - w / 2;
    const oy = ((BOUNDS.minY + BOUNDS.maxY) / 2) * k - h / 2;
    const px = ([lng, lat]: LngLat) => `${(worldX(lng, zf) - ox).toFixed(1)},${(worldY(lat, zf) - oy).toFixed(1)}`;
    const xy = ([lng, lat]: LngLat) => [worldX(lng, zf) - ox, worldY(lat, zf) - oy];

    const { tiles, size: tileSize } = tilesFor(dark, zf, ox, oy, w, h);

    const passed = [...ROUTE.slice(0, here.seg), here.p].map(px).join(' ');
    const ahead = [here.p, ...ROUTE.slice(here.seg)].map(px).join(' ');
    const [cx, cy] = xy(here.p);
    const [nx, ny] = xy(ROUTE[Math.min(here.seg, ROUTE.length - 1)]);
    const heading = (Math.atan2(ny - cy, nx - cx) * 180) / Math.PI + 90;
    const [sx, sy] = xy(ROUTE[0]);
    const [ex, ey] = xy(ROUTE[ROUTE.length - 1]);

    map = (
      <>
        <TileLayer tiles={tiles} size={tileSize} dark={dark} />
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Polyline points={passed} stroke={dark ? 'rgba(255,255,255,0.35)' : 'rgba(17,21,32,0.3)'} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Polyline points={ahead} stroke={c.accent} strokeOpacity={0.25} strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Polyline points={ahead} stroke={c.accent} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={sx} cy={sy} r={5} fill={c.side} stroke={c.muted} strokeWidth={2.5} />
          <Circle cx={ex} cy={ey} r={9} fill={c.accent} fillOpacity={0.25} />
          <Circle cx={ex} cy={ey} r={5.5} fill={c.side} stroke={c.accent} strokeWidth={3} />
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
        <View style={[st.turn, { backgroundColor: c.accent }]}>
          <T style={{ color: c.onAccent, fontSize: 22, fontWeight: '800' }}>{next.arrow}</T>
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
            <T style={{ color: c.accent, fontWeight: '800' }}>{etaMin} min</T> · {distanceLabel(left)}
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
