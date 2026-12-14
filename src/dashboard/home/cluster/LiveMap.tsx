import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Polyline, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { ROUTE, ROUTE_DESTINATION, ROUTE_LENGTH_M, type LngLat } from '../../../mock/route';
import { obdStore } from '../../../obd/store';
import { T } from '../../primitives';
import { go } from '../../Shell';
import { distanceLabel, etaMinutes, headingAt, nextStep, pointAt, routeMeters, streetAt, tilesFor, worldX, worldY } from '../geo';
import { TileLayer } from '../TileLayer';
import { ellipsis, FONT, type ClusterColors, type ClusterMessage } from './shared';

/*
 * Mapa de navegação ao vivo da versão B: segue o carro com a rota "para cima"
 * (heading-up), como nos painéis de navegação de fábrica. A posição é integrada
 * pela velocidade a cada quadro e corrigida pela distância da viagem do OBD,
 * então o carro desliza entre as leituras (500 ms) em vez de pular.
 * O zoom abre conforme a velocidade para mostrar mais da via à frente.
 * Dois formatos: `panel` (retângulo da versão B, com manobra e chegada) e `dial`
 * (círculo dentro do velocímetro da versão A, com manobra e a mensagem do carro).
 */

interface Pose {
  /** Metros percorridos na rota. */
  d: number;
  /** Rumo do carro (graus, 0 = norte, horário). */
  heading: number;
  zoom: number;
}

const zoomFor = (speed: number) => 16.9 - Math.min(1.3, speed / 85);

function initialPose(): Pose {
  const s = obdStore.get();
  const d = routeMeters(s.engine.tripKm);
  return { d, heading: headingAt(d), zoom: zoomFor(s.values?.speed ?? 0) };
}

/** Pose suavizada do carro no mapa, atualizada por rAF (~30 fps) só quando muda. */
function usePose(): Pose {
  const [pose, setPose] = useState(initialPose);
  useEffect(() => {
    let { d, heading, zoom } = initialPose();
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!last) {
        last = t;
        return;
      }
      const dt = (t - last) / 1000;
      if (dt < 1 / 30) return;
      last = t;
      const step = Math.min(dt, 0.25);
      const s = obdStore.get();
      const speed = s.link === 'connected' ? (s.values?.speed ?? 0) : 0;
      const target = routeMeters(s.engine.tripKm);

      const prev = { d, heading, zoom };
      d += (speed / 3.6) * step;
      const err = target - d;
      // Corrige a deriva aos poucos; salta quando a rota recomeça ou a viagem é zerada.
      d = Math.abs(err) > 60 ? target : d + err * Math.min(1, step * 1.5);
      d = Math.min(ROUTE_LENGTH_M, Math.max(0, d));
      const dh = ((((headingAt(d) - heading) % 360) + 540) % 360) - 180;
      heading = (heading + dh * Math.min(1, step * 2.5) + 360) % 360;
      zoom += (zoomFor(speed) - zoom) * Math.min(1, step * 0.8);

      if (Math.abs(d - prev.d) > 0.02 || Math.abs(heading - prev.heading) > 0.02 || Math.abs(zoom - prev.zoom) > 0.0005) setPose({ d, heading, zoom });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return pose;
}

interface LiveMapProps {
  k: ClusterColors;
  dark: boolean;
  width: number;
  height: number;
  /** Horário da última leitura OBD (ms), para a previsão de chegada. */
  now: number | null;
  /** `full`: ocupa a tela toda (sem cantos arredondados). */
  variant?: 'panel' | 'dial' | 'full';
  /** Recuo à esquerda para os avisos não ficarem sob o menu lateral. */
  insetLeft?: number;
  /** Recuo inferior para os avisos não ficarem sob a barra do celular. */
  insetBottom?: number;
  /** Só no `dial`: mensagem do carro exibida na base do círculo (toque abre a página dela). */
  msg?: ClusterMessage;
  /** Toque no mapa. Sem ele, o mapa não reage (usado na própria página do mapa). */
  onPress?: () => void;
}

export function LiveMap({ k, dark, width, height, now, variant = 'panel', msg, onPress, insetLeft = 0, insetBottom = 0 }: LiveMapProps) {
  const { d, heading, zoom } = usePose();
  const dial = variant === 'dial';

  // Âncora do carro abaixo do centro: mais estrada visível à frente.
  const ax = width / 2;
  const ay = height * (dial ? 0.6 : 0.66);
  // Camada quadrada que cobre o retângulo visível em qualquer rotação.
  const R = Math.ceil(Math.hypot(Math.max(ax, width - ax), Math.max(ay, height - ay)));
  const D = R * 2;

  const here = pointAt(d);
  const ox = worldX(here.p[0], zoom) - R;
  const oy = worldY(here.p[1], zoom) - R;
  const { tiles, size } = tilesFor(dark, zoom, ox, oy, D, D);
  const px = ([lng, lat]: LngLat) => `${(worldX(lng, zoom) - ox).toFixed(1)},${(worldY(lat, zoom) - oy).toFixed(1)}`;
  const passed = [...ROUTE.slice(0, here.seg), here.p].map(px).join(' ');
  const ahead = [here.p, ...ROUTE.slice(here.seg)].map(px).join(' ');
  const end = ROUTE[ROUTE.length - 1];
  const ex = worldX(end[0], zoom) - ox;
  const ey = worldY(end[1], zoom) - oy;

  const next = nextStep(d);
  const toNext = Math.max(0, next.atM - d);
  const etaMin = etaMinutes(d);
  const arrival = now
    ? new Date(now + etaMin * 60_000).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;
  const overlay = dark ? 'rgba(3, 14, 19, 0.84)' : 'rgba(255, 255, 255, 0.9)';
  const border = dark ? 'rgba(79, 227, 216, 0.22)' : 'rgba(8, 110, 120, 0.18)';
  const marker = dial ? 44 : 60;

  // O chip da mensagem é um botão próprio: fica fora do Pressable do mapa (sem botão dentro de botão).
  return (
    <View
      style={{
        width,
        height,
        borderRadius: dial ? width / 2 : variant === 'full' ? 0 : 18,
        overflow: 'hidden',
        backgroundColor: dark ? '#0b1418' : '#e9eef0',
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole={onPress ? 'button' : 'none'}
        accessibilityLabel={`Navegação para ${ROUTE_DESTINATION}. ${next.text}, ${next.street}, em ${distanceLabel(toNext)}. Chegada em ${etaMin} minutos.`}
        style={StyleSheet.absoluteFill}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: ax - R,
            top: ay - R,
            width: D,
            height: D,
            transform: [{ rotate: `${-heading}deg` }],
          }}
        >
          <TileLayer tiles={tiles} size={size} dark={dark} />
          <Svg width={D} height={D} style={StyleSheet.absoluteFill}>
            <Polyline points={passed} stroke={dark ? 'rgba(255,255,255,0.3)' : 'rgba(13,31,39,0.28)'} strokeWidth={dial ? 5 : 6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Polyline points={ahead} stroke={k.accent} strokeOpacity={0.28} strokeWidth={dial ? 12 : 16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Polyline points={ahead} stroke={k.accent} strokeWidth={dial ? 4.5 : 6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={ex} cy={ey} r={12} fill={k.accent} fillOpacity={0.25} />
            <Circle cx={ex} cy={ey} r={7} fill={dark ? '#0b1418' : '#fff'} stroke={k.accent} strokeWidth={3.5} />
          </Svg>
        </View>

        {/* no mostrador, a borda do mapa se funde ao disco do velocímetro */}
        {dial ? (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="dialFade" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0.72" stopColor={k.bgTop} stopOpacity={0} />
                <Stop offset="1" stopColor={k.bgTop} stopOpacity={0.9} />
              </RadialGradient>
            </Defs>
            <Circle cx={width / 2} cy={height / 2} r={width / 2} fill="url(#dialFade)" />
            <Circle cx={width / 2} cy={height / 2} r={width / 2 - 1} fill="none" stroke={k.accent} strokeOpacity={0.45} strokeWidth={1.5} />
          </Svg>
        ) : null}

        {/* carro: fixo na tela, sempre apontando para cima */}
        <Svg
          width={marker}
          height={marker}
          viewBox="0 0 60 60"
          style={{
            position: 'absolute',
            left: ax - marker / 2,
            top: ay - marker / 2,
          }}
          pointerEvents="none"
        >
          <Circle cx={30} cy={30} r={26} fill={k.accent} fillOpacity={0.16} />
          <Circle cx={30} cy={30} r={15} fill={dark ? '#eaf7f8' : '#ffffff'} />
          <Path d="M30 19 L38.5 39 L30 34.5 L21.5 39 Z" fill={k.accent} />
        </Svg>

        {dial ? (
          <>
            {/* manobra compacta no topo do círculo */}
            <View
              pointerEvents="none"
              style={[
                st.chip,
                {
                  top: height * 0.13,
                  backgroundColor: overlay,
                  borderColor: border,
                },
              ]}
            >
              <View style={[st.chipTurn, { backgroundColor: k.accent }]}>
                <T
                  style={{
                    color: k.onAccent,
                    fontSize: 13,
                    fontWeight: '800',
                    lineHeight: 15,
                  }}
                >
                  {next.arrow}
                </T>
              </View>
              <T style={{ color: k.text, fontSize: 12, fontWeight: '800' }}>{distanceLabel(toNext)}</T>
              <T style={{ color: k.dim, fontSize: 11 }}>· {etaMin} min</T>
            </View>
          </>
        ) : (
          <>
            {/* bússola: o N gira com o mapa */}
            <Svg width={34} height={34} style={{ position: 'absolute', right: 10, top: 74 }} pointerEvents="none">
              <Circle cx={17} cy={17} r={16} fill={overlay} stroke={border} />
              <G transform={`rotate(${-heading} 17 17)`}>
                <Path d="M17 5 L20.5 15 L13.5 15 Z" fill={k.accent} />
                <SvgText x={17} y={27} textAnchor="middle" fontSize={9} fontWeight="800" fill={k.text} fontFamily={FONT}>
                  N
                </SvgText>
              </G>
            </Svg>

            {/* próxima manobra */}
            <View
              pointerEvents="none"
              style={[
                st.box,
                {
                  top: 10,
                  left: 10 + insetLeft,
                  right: 10,
                  backgroundColor: overlay,
                  borderColor: border,
                },
              ]}
            >
              <View style={[st.turn, { backgroundColor: k.accent }]}>
                <T style={{ color: k.onAccent, fontSize: 24, fontWeight: '800' }}>{next.arrow}</T>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ color: k.text, fontSize: 19, fontWeight: '800' }}>{distanceLabel(toNext)}</T>
                <T style={{ color: k.dim, fontSize: 12 }} numberOfLines={1}>
                  {next.text} · {next.street}
                </T>
              </View>
            </View>

            {/* chegada */}
            <View
              pointerEvents="none"
              style={[
                st.box,
                {
                  bottom: 10 + insetBottom,
                  left: 10 + insetLeft,
                  right: 10,
                  backgroundColor: overlay,
                  borderColor: border,
                  paddingVertical: 9,
                },
              ]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ color: k.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                  <T style={{ color: k.accent, fontWeight: '800', fontSize: 14 }}>{etaMin} min</T> · {distanceLabel(ROUTE_LENGTH_M - d)}
                  {arrival ? ` · ${arrival}` : ''}
                </T>
                <T style={{ color: k.dim, fontSize: 11, marginTop: 2 }} numberOfLines={1}>
                  {streetAt(d)}
                </T>
              </View>
              <T style={{ color: k.dim, fontSize: 9, alignSelf: 'flex-end' }}>© Esri · OSM</T>
            </View>
          </>
        )}
      </Pressable>
      {dial && msg ? (
        <Pressable
          onPress={() => go(msg.page)}
          accessibilityRole="button"
          accessibilityLabel={`${msg.title}: ${msg.detail}`}
          style={[
            st.chip,
            {
              bottom: height * 0.1,
              maxWidth: width * 0.78,
              backgroundColor: overlay,
              borderColor: msg.color,
            },
          ]}
        >
          <View style={[st.dot, { backgroundColor: msg.color }]} />
          <T
            style={{
              color: msg.color,
              fontSize: 11,
              fontWeight: '800',
              flexShrink: 1,
            }}
            numberOfLines={1}
          >
            {msg.title === 'Tudo certo' ? msg.title : ellipsis(msg.detail, 26)}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
  },
  turn: {
    width: 44,
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  chipTurn: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
