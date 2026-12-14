import { useState } from 'react';
import { Image, Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { monthBase, playlist } from '../../../mock/dashboard';
import { rangeKm, tripKml } from '../../../obd/insights';
import { fmt } from '../../../obd/pids';
import { FIESTA } from '../../../obd/vehicle';
import { StudioCar } from '../../../scene/StudioCar';
import { useLive } from '../../live';
import { actions, useDashboard } from '../../store';
import { paintHex } from '../../../domain/catalog';
import { useAccount } from '../../../store/account';
import { go } from '../../Shell';
import { useResponsive, useTheme } from '../../theme';
import { LiveMap } from './LiveMap';
import { clusterColors, clusterLamps, clusterMessage, FONT, RoadDashes, useClock, type ClusterColors, type RoadGeometry } from './shared';

/*
 * Painel de instrumentos digital: velocímetro com o mapa ao vivo dentro (esq.),
 * conta-giros com a música (dir.),
 * estrada em perspectiva com o Fiesta 3D de traseira no centro, arcos de combustível e
 * temperatura, TRIP, marcha e ODO. Tudo em um SVG de viewBox fixo (1700×540) que escala
 * com a largura; só o 3D e a capa do álbum são posicionados em pixels.
 * No celular mostra só a faixa central (velocidade, estrada, marcha).
 */

const COVER = require('../../../../assets/carmec/music-cover.jpg');

/** Largura do desenho: mais larga que a referência (1430) para o painel ficar mais baixo. */
const VB_W = 1700;
/** Deslocamento do bloco central (estrada, velocidade, base) no desenho mais largo. */
const CENTER_DX = 135;
const VB_H = 540;
const MOBILE_VB = { x: 400 + CENTER_DX, w: 630 };

/* ---------- Geometria ---------- */

const rad = (d: number) => (d * Math.PI) / 180;
const pt = (cx: number, cy: number, r: number, deg: number): [number, number] => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];

/** Arco SVG entre dois ângulos (graus, sentido horário da tela; 90° = para baixo). */
function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const [x0, y0] = pt(cx, cy, r, a0);
  const [x1, y1] = pt(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${large} ${sweep} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

interface GaugeSpec {
  cx: number;
  cy: number;
  /** Ângulo do zero e do máximo (o direito é espelhado: ângulos decrescentes). */
  a0: number;
  a1: number;
  max: number;
  labelStep: number;
  minorStep: number;
  /** A partir daqui o arco fica vermelho (faixa vermelha do conta-giros). */
  redFrom?: number;
}

const SPEED: GaugeSpec = { cx: 300, cy: 278, a0: 98, a1: 312, max: 240, labelStep: 40, minorStep: 10 };
const RPM: GaugeSpec = { cx: 1400, cy: 278, a0: 82, a1: -132, max: 7, labelStep: 1, minorStep: 0.5, redFrom: 6.5 };

/** Escala dos mostradores (e do que fica dentro deles) em torno do próprio centro. */
const GAUGE_SCALE = 0.84;
const gaugeTransform = (g: GaugeSpec) => `translate(${g.cx} ${g.cy}) scale(${GAUGE_SCALE}) translate(${-g.cx} ${-g.cy})`;

/** Raio do mapa redondo dentro do velocímetro (unidades do mostrador, antes da escala). */
const MAP_R = 164;

const angleOf = (g: GaugeSpec, v: number) => g.a0 + (Math.min(g.max, Math.max(0, v)) / g.max) * (g.a1 - g.a0);

function Gauge({ g, value, k }: { g: GaugeSpec; value: number; k: ClusterColors }) {
  const ticks = [];
  for (let v = 0; v <= g.max + 1e-6; v += g.minorStep) {
    const major = Math.abs(v / g.labelStep - Math.round(v / g.labelStep)) < 1e-6;
    const a = angleOf(g, v);
    const [x0, y0] = pt(g.cx, g.cy, major ? 236 : 243, a);
    const [x1, y1] = pt(g.cx, g.cy, 252, a);
    const red = g.redFrom !== undefined && v >= g.redFrom;
    ticks.push(<Line key={`t${v}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={red ? k.alert : major ? k.accent : k.faint} strokeWidth={major ? 3 : 1.5} />);
    if (major) {
      const [lx, ly] = pt(g.cx, g.cy, 196, a);
      ticks.push(
        <SvgText key={`l${v}`} x={lx} y={ly + 8} textAnchor="middle" fontSize={24} fontStyle="italic" fontWeight="600" fill={k.dim} fontFamily={FONT}>
          {String(v)}
        </SvgText>,
      );
    }
  }
  const va = angleOf(g, value);
  const [n0x, n0y] = pt(g.cx, g.cy, 168, va);
  const [n1x, n1y] = pt(g.cx, g.cy, 232, va);
  return (
    <G>
      <Circle cx={g.cx} cy={g.cy} r={262} fill="url(#disc)" />
      <Path d={arc(g.cx, g.cy, 262, g.a0 + (g.a1 > g.a0 ? -6 : 6), g.a1 + (g.a1 > g.a0 ? 6 : -6))} stroke={k.faint} strokeWidth={2} fill="none" />
      {ticks}
      <Path d={arc(g.cx, g.cy, 226, g.a0, g.a1)} stroke={k.faint} strokeWidth={3} fill="none" />
      {g.redFrom !== undefined ? <Path d={arc(g.cx, g.cy, 226, angleOf(g, g.redFrom), g.a1)} stroke={k.alert} strokeWidth={4} fill="none" /> : null}
      {value > 0 ? <Path d={arc(g.cx, g.cy, 226, g.a0, va)} stroke={k.ring} strokeWidth={6} fill="none" strokeLinecap="round" /> : null}
      <Line x1={n0x} y1={n0y} x2={n1x} y2={n1y} stroke={k.accent} strokeOpacity={0.25} strokeWidth={16} strokeLinecap="round" />
      <Line x1={n0x} y1={n0y} x2={n1x} y2={n1y} stroke={k.accent} strokeWidth={6} strokeLinecap="round" />
    </G>
  );
}

/** Arco segmentado externo (combustível à esquerda, temperatura à direita). */
function SideArc({ cx, cy, a0, a1, pct, labels, k, danger }: { cx: number; cy: number; a0: number; a1: number; pct: number; labels: [string, string]; k: ClusterColors; danger: boolean }) {
  const n = 10;
  const filled = Math.round(Math.min(1, Math.max(0, pct)) * n);
  const span = (a1 - a0) / n;
  const segs = Array.from({ length: n }, (_, i) => (
    <Path key={i} d={arc(cx, cy, 274, a0 + span * i + span * 0.12, a0 + span * (i + 1) - span * 0.12)} stroke={i < filled ? (danger ? k.alert : k.ring) : k.faint} strokeWidth={7} fill="none" />
  ));
  const [l0x, l0y] = pt(cx, cy, 298, a0 - (a1 - a0) * 0.06);
  const [l1x, l1y] = pt(cx, cy, 298, a1 + (a1 - a0) * 0.06);
  return (
    <G>
      {segs}
      <SvgText x={l0x} y={l0y + 7} textAnchor="middle" fontSize={20} fill={k.dim} fontFamily={FONT}>
        {labels[0]}
      </SvgText>
      <SvgText x={l1x} y={l1y + 7} textAnchor="middle" fontSize={20} fill={k.dim} fontFamily={FONT}>
        {labels[1]}
      </SvgText>
    </G>
  );
}

/* ---------- Estrada ---------- */

const ROAD: RoadGeometry = { horizon: 212, bottom: VB_H, topL: 692, topR: 738, botL: 420, botR: 1010 };
const HORIZON = ROAD.horizon;

/* ---------- Painel ---------- */

export function ClusterA() {
  const c = useTheme();
  const k = clusterColors(c.mode === 'dark');
  const { mobile } = useResponsive();
  const { s, alerts } = useLive();
  const carColor = useAccount((a) => a.carColor);
  const player = useDashboard((x) => x.player);
  const [width, setWidth] = useState(0);
  const clock = useClock();
  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - width) > 1) setWidth(w);
  };

  const v = s.values;
  const speed = v?.speed ?? 0;
  const rpm = (v?.rpm ?? 0) / 1000;
  const fuel = v?.fuelLevel ?? 0;
  const coolant = v?.coolant ?? 0;
  const gear = v && v.gear > 0 ? String(v.gear) : 'N';
  const track = playlist[player.index];
  const range = rangeKm(s, tripKml(s) ?? monthBase.kml);

  const msg = clusterMessage(s, alerts, k);
  const lamps = clusterLamps(s, k);

  const vbX = mobile ? MOBILE_VB.x : 0;
  const vbW = mobile ? MOBILE_VB.w : VB_W;
  const viewBox = `${vbX} 0 ${vbW} ${VB_H}`;
  const scale = width / vbW;
  const height = width ? VB_H * scale : mobile ? 300 : 480;
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: (x - vbX) * scale, top: y * scale, width: w * scale, height: h * scale });
  /** Como `box`, para algo desenhado dentro de um mostrador (acompanha GAUGE_SCALE). */
  const inGauge = (g: GaugeSpec, x: number, y: number, w: number, h: number) =>
    box(g.cx + (x - g.cx) * GAUGE_SCALE, g.cy + (y - g.cy) * GAUGE_SCALE, w * GAUGE_SCALE, h * GAUGE_SCALE);
  const mapBox = inGauge(SPEED, SPEED.cx - MAP_R, SPEED.cy - MAP_R, MAP_R * 2, MAP_R * 2);

  return (
    <View
      onLayout={onLayout}
      style={{ height, borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: c.line, boxShadow: c.shadow }}
      accessible
      accessibilityLabel={`Painel: ${fmt(speed)} km/h, ${fmt(rpm, 1)} mil RPM, marcha ${gear}, combustível ${fmt(fuel)}%, motor ${fmt(coolant)} °C. ${msg.title}: ${msg.detail}.`}
    >
      {width ? (
        <>
          <Svg width="100%" height="100%" viewBox={viewBox} style={{ position: 'absolute', top: 0, left: 0 }}>
            <Defs>
              <LinearGradient id="clBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={k.bgTop} />
                <Stop offset="1" stopColor={k.bgBottom} />
              </LinearGradient>
              <RadialGradient id="disc" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0.55" stopColor={k.disc} stopOpacity={0} />
                <Stop offset="0.93" stopColor={k.disc} stopOpacity={0.9} />
                <Stop offset="1" stopColor={k.disc} stopOpacity={0} />
              </RadialGradient>
              <LinearGradient id="road" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={k.roadTop} stopOpacity={0.2} />
                <Stop offset="1" stopColor={k.roadBottom} stopOpacity={0.95} />
              </LinearGradient>
              <RadialGradient id="horizon" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={k.accent} stopOpacity={0.22} />
                <Stop offset="1" stopColor={k.accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={VB_W} height={VB_H} fill="url(#clBg)" />

            {/* estrada */}
            <G transform={`translate(${CENTER_DX} 0)`}>
              <Ellipse cx={715} cy={HORIZON + 10} rx={330} ry={90} fill="url(#horizon)" />
              <Polygon points={`${ROAD.topL},${HORIZON} ${ROAD.topR},${HORIZON} ${ROAD.botR},${ROAD.bottom} ${ROAD.botL},${ROAD.bottom}`} fill="url(#road)" />
              <Line x1={ROAD.topL} y1={HORIZON} x2={ROAD.botL} y2={ROAD.bottom} stroke={k.accent} strokeWidth={3} strokeOpacity={0.8} />
              <Line x1={ROAD.topR} y1={HORIZON} x2={ROAD.botR} y2={ROAD.bottom} stroke={k.accent} strokeWidth={3} strokeOpacity={0.8} />
            </G>

            {/* mostradores */}
            <G transform={gaugeTransform(SPEED)}>
              <Gauge g={SPEED} value={speed} k={k} />
              <SideArc cx={SPEED.cx} cy={SPEED.cy} a0={136} a1={196} pct={fuel / 100} labels={['E', 'F']} k={k} danger={!!v && fuel < 12} />
            </G>
            <G transform={gaugeTransform(RPM)}>
              <Gauge g={RPM} value={rpm} k={k} />
              <SideArc cx={RPM.cx} cy={RPM.cy} a0={44} a1={-16} pct={(coolant - 50) / 70} labels={['C', 'H']} k={k} danger={coolant >= 105} />
            </G>

            {/* topo: identificação, data, hora, temperatura externa e luzes-espia */}
            <SvgText x={36} y={44} fontSize={15} fontWeight="700" fill={k.dim} fontFamily={FONT} letterSpacing={1.5}>
              {`FORD ${FIESTA.model.toUpperCase()} · ${FIESTA.plate}`}
            </SvgText>
            <SvgText x={VB_W - 36} y={44} textAnchor="end" fontSize={15} fontWeight="700" fill={s.link === 'connected' ? k.accent : k.warn} fontFamily={FONT} letterSpacing={1.5}>
              {s.link === 'connected' ? 'OBD ● ONLINE' : 'OBD ○ OFFLINE'}
            </SvgText>
            <G transform={`translate(${CENTER_DX} 0)`}>
              <SvgText x={600} y={52} textAnchor="middle" fontSize={26} fontWeight="600" fill={k.text} fontFamily={FONT}>
                {clock.date}
              </SvgText>
              <SvgText x={715} y={52} textAnchor="middle" fontSize={26} fontWeight="600" fill={k.text} fontFamily={FONT}>
                {clock.time}
              </SvgText>
              <SvgText x={830} y={52} textAnchor="middle" fontSize={26} fontWeight="600" fill={k.text} fontFamily={FONT}>
                {v ? `${fmt(v.ambient)} °C` : '-- °C'}
              </SvgText>
              {lamps.map((l, i) => {
                const x = i < 2 ? 452 + i * 62 : 978 - (3 - i) * 62;
                return (
                  <G key={l.label}>
                    <Rect x={x - 27} y={33} width={54} height={24} rx={6} fill="none" stroke={l.on ? l.color : k.faint} strokeWidth={1.5} />
                    <SvgText x={x} y={50} textAnchor="middle" fontSize={11} fontWeight="800" fill={l.on ? l.color : k.faint} fontFamily={FONT}>
                      {l.label}
                    </SvgText>
                  </G>
                );
              })}

              {/* velocidade e rotação */}
              <SvgText x={700} y={160} textAnchor="middle" fontSize={104} fontStyle="italic" fontWeight="300" fill={k.text} fontFamily={FONT}>
                {fmt(speed)}
              </SvgText>
              <SvgText x={800} y={128} fontSize={18} fill={k.text} fontFamily={FONT}>
                km/h
              </SvgText>
              <Line x1={585} y1={176} x2={845} y2={176} stroke={k.faint} strokeWidth={2} />
              <SvgText x={772} y={206} textAnchor="end" fontSize={28} fontWeight="600" fill={k.text} fontFamily={FONT}>
                {fmt(rpm, 1)}
              </SvgText>
              <SvgText x={780} y={206} fontSize={12} fill={k.dim} fontFamily={FONT}>
                x1000 rpm
              </SvgText>
            </G>

            {/* música dentro do conta-giros */}
            {mobile ? null : (
              <G transform={gaugeTransform(RPM)}>
                <SvgText x={RPM.cx} y={306} textAnchor="middle" fontSize={20} fontWeight="600" fill={k.text} fontFamily={FONT}>
                  {track.title}
                </SvgText>
                <Line x1={RPM.cx - 85} y1={318} x2={RPM.cx + 85} y2={318} stroke={k.faint} strokeWidth={1.5} />
                <SvgText x={RPM.cx} y={344} textAnchor="middle" fontSize={17} fill={k.accent} fontFamily={FONT}>
                  {track.artist}
                </SvgText>
                <SvgText x={RPM.cx} y={370} textAnchor="middle" fontSize={13} fill={k.dim} fontFamily={FONT}>
                  {player.playing ? 'Ⅱ  tocando' : '▶  pausado'}
                </SvgText>
              </G>
            )}

            {/* base: TRIP, marcha e ODO */}
            <G transform={`translate(${CENTER_DX} 0)`}>
              <SvgText x={545} y={520} textAnchor="middle" fontSize={20} fill={k.text} fontFamily={FONT}>
                {`TRIP ${fmt(s.engine.tripKm, 1)}km`}
              </SvgText>
              <Line x1={440} y1={532} x2={650} y2={532} stroke={k.faint} strokeWidth={2} />
              <Line x1={666} y1={462} x2={666} y2={540} stroke={k.faint} strokeWidth={2} />
              <Line x1={764} y1={462} x2={764} y2={540} stroke={k.faint} strokeWidth={2} />
              <Rect x={668} y={470} width={94} height={70} fill={k.bgBottom} fillOpacity={0.55} />
              <SvgText x={692} y={500} textAnchor="middle" fontSize={14} fontWeight="700" fill={k.accent} fontFamily={FONT}>
                M
              </SvgText>
              <SvgText x={692} y={522} textAnchor="middle" fontSize={14} fontWeight="700" fill={k.accent} fontFamily={FONT}>
                {v && v.gear > 0 ? `${gear}ª` : '–'}
              </SvgText>
              <SvgText x={728} y={526} textAnchor="middle" fontSize={50} fontWeight="800" fill={k.text} fontFamily={FONT}>
                {gear}
              </SvgText>
              <SvgText x={885} y={520} textAnchor="middle" fontSize={20} fill={k.text} fontFamily={FONT}>
                {`ODO ${fmt(s.engine.odometerKm)}km`}
              </SvgText>
              <Line x1={780} y1={532} x2={990} y2={532} stroke={k.faint} strokeWidth={2} />
            </G>
            {mobile ? null : (
              <G>
                <SvgText x={36} y={524} fontSize={16} fontWeight="700" fill={k.text} fontFamily={FONT}>
                  {`${fmt(fuel)}%`}
                </SvgText>
                <SvgText x={88} y={524} fontSize={14} fill={k.dim} fontFamily={FONT}>
                  {range ? `≈ ${fmt(range)} km` : ''}
                </SvgText>
                <SvgText x={VB_W - 36} y={524} textAnchor="end" fontSize={16} fontWeight="700" fill={coolant >= 105 ? k.alert : k.text} fontFamily={FONT}>
                  {v ? `${fmt(coolant)} °C` : '--'}
                </SvgText>
                <SvgText x={VB_W - 96} y={524} textAnchor="end" fontSize={14} fill={k.dim} fontFamily={FONT}>
                  motor
                </SvgText>
              </G>
            )}
          </Svg>

          <RoadDashes viewBox={viewBox} color={k.accent} road={ROAD} lanes={[1 / 3, 2 / 3]} dx={CENTER_DX} />

          {/* Fiesta na estrada (traseira) */}
          <View style={box(565 + CENTER_DX, 262, 300, 210)} pointerEvents="none">
            <StudioCar tone={c.mode} view="rear" distance={6.6} paint={paintHex(carColor)} label="Fiesta na estrada, visto de trás" />
          </View>

          {mobile ? null : (
            <>
              {/* mapa de navegação ao vivo dentro do velocímetro, com a mensagem do carro */}
              <View style={mapBox}>
                <LiveMap k={k} dark={c.mode === 'dark'} width={mapBox.width} height={mapBox.height} now={s.lastUpdate} variant="dial" msg={msg} onPress={() => go('mapa')} />
              </View>

              {/* capa do álbum no conta-giros; toque para tocar/pausar */}
              <Pressable onPress={actions.togglePlay} accessibilityRole="button" accessibilityLabel={player.playing ? 'Pausar música' : 'Tocar música'} style={inGauge(RPM, RPM.cx - 58, 150, 116, 116)}>
                <Image source={COVER} style={{ width: '100%', height: '100%', borderRadius: 6 * scale }} />
              </Pressable>
            </>
          )}
        </>
      ) : null}
    </View>
  );
}
