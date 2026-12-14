import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient as SvgGradient, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { fmt } from '../../../obd/pids';
import { shiftAdvice } from '../../../obd/insights';
import { StudioCar } from '../../../scene/StudioCar';
import { useLive } from '../../live';
import { useResponsive, useTheme } from '../../theme';
import { routeMeters, speedLimitAt, streetAt } from '../geo';
import { DrivePanel } from './DrivePanel';
import { LiveMap } from './LiveMap';
import { clusterColors, clusterLamps, clusterMessage, FONT, roadPoint, RoadDashes, useClock, type RoadGeometry } from './shared';

/*
 * Versão B do painel (estilo navegação): mapa ao vivo à esquerda, estrada com o
 * Fiesta 3D e a velocidade no centro, computador de bordo à direita.
 * O centro é um SVG de viewBox fixo (600×430) alinhado pela base; o 3D é
 * posicionado em pixels com a mesma escala. No celular as três partes empilham.
 */

const VB_W = 600;
const VB_H = 430;
const ROAD: RoadGeometry = { horizon: 222, bottom: VB_H, topL: 281, topR: 319, botL: -10, botR: 610 };
/** Nossa faixa: a do meio (entre 1/3 e 2/3 da largura da via). */
const LANE = [1 / 3, 2 / 3] as const;
const RPM_MAX = 7000;
const RPM_RED = 6500;
const RPM_SEGS = 28;

const PAD = 10;

export function ClusterB() {
  const c = useTheme();
  const dark = c.mode === 'dark';
  const k = clusterColors(dark);
  const { mobile } = useResponsive();
  const { s, alerts } = useLive();
  const clock = useClock();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width - 2; // sem a borda
    if (Math.abs(w - width) > 1) setWidth(w);
  };

  const v = s.values;
  const speed = v?.speed ?? 0;
  const rpm = v?.rpm ?? 0;
  const gear = v && v.gear > 0 ? String(v.gear) : 'N';
  const d = routeMeters(s.engine.tripKm);
  const limit = speedLimitAt(d);
  const over = speed > limit + 2;
  const advice = shiftAdvice(v);
  const msg = clusterMessage(s, alerts, k);
  const lamps = clusterLamps(s, k);

  // Medidas: no desktop o centro mantém a proporção do desenho; mapa e computador dividem o resto.
  const H = mobile ? 0 : Math.round(Math.min(430, Math.max(340, width * 0.33)));
  const centerW = mobile ? width : Math.min(Math.round((H * VB_W) / VB_H), Math.round(width * 0.4));
  const centerH = mobile ? Math.round((width * VB_H) / VB_W) : H;
  const sideW = Math.max(0, width - centerW);
  const mapW = mobile ? width - PAD * 2 : Math.round(sideW * 0.53) - PAD;
  const mapH = mobile ? 230 : H - PAD * 2;
  const panelW = mobile ? width : sideW - mapW - PAD;

  const scale = Math.min(centerW / VB_W, centerH / VB_H);
  const offX = (centerW - VB_W * scale) / 2;
  const offY = centerH - VB_H * scale; // alinhado pela base (xMidYMax)
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: offX + x * scale, top: offY + y * scale, width: w * scale, height: h * scale });

  const lane = (t: number) => [roadPoint(ROAD, LANE[0], t), roadPoint(ROAD, LANE[1], t)];
  const [[l0x, l0y], [r0x, r0y]] = lane(0);
  const [[l1x, l1y], [r1x, r1y]] = lane(1);

  const center = (
    <View style={{ width: centerW, height: centerH }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax meet" style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs>
          <SvgGradient id="bRoad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={k.roadTop} stopOpacity={0.15} />
            <Stop offset="1" stopColor={k.roadBottom} stopOpacity={0.9} />
          </SvgGradient>
          <SvgGradient id="bLane" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={k.accent} stopOpacity={0} />
            <Stop offset="1" stopColor={k.accent} stopOpacity={dark ? 0.32 : 0.26} />
          </SvgGradient>
          <RadialGradient id="bHorizon" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={k.accent} stopOpacity={0.24} />
            <Stop offset="1" stopColor={k.accent} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bShadow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={k.accent} stopOpacity={0.4} />
            <Stop offset="1" stopColor={k.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* estrada: via inteira, nossa faixa em destaque e bordas com brilho */}
        <Ellipse cx={300} cy={ROAD.horizon + 6} rx={230} ry={58} fill="url(#bHorizon)" />
        <Polygon points={`${ROAD.topL},${ROAD.horizon} ${ROAD.topR},${ROAD.horizon} ${ROAD.botR},${ROAD.bottom} ${ROAD.botL},${ROAD.bottom}`} fill="url(#bRoad)" />
        <Polygon points={`${l0x},${l0y} ${r0x},${r0y} ${r1x},${r1y} ${l1x},${l1y}`} fill="url(#bLane)" />
        {[
          [ROAD.topL, ROAD.botL],
          [ROAD.topR, ROAD.botR],
        ].map(([top, bot]) => (
          <G key={top}>
            <Line x1={top} y1={ROAD.horizon} x2={bot} y2={ROAD.bottom} stroke={k.accent} strokeOpacity={0.22} strokeWidth={10} />
            <Line x1={top} y1={ROAD.horizon} x2={bot} y2={ROAD.bottom} stroke={k.accent} strokeWidth={2.5} />
          </G>
        ))}
        <Ellipse cx={300} cy={404} rx={128} ry={22} fill="url(#bShadow)" />

        {/* topo: luzes-espia, hora e temperatura externa */}
        {lamps.map((l, i) => {
          const x = i < 2 ? 46 + i * 58 : VB_W - 46 - (3 - i) * 58;
          return (
            <G key={l.label}>
              <Rect x={x - 25} y={18} width={50} height={22} rx={6} fill="none" stroke={l.on ? l.color : k.faint} strokeWidth={1.5} />
              <SvgText x={x} y={33} textAnchor="middle" fontSize={10} fontWeight="800" fill={l.on ? l.color : k.faint} fontFamily={FONT}>
                {l.label}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={300} y={35} textAnchor="middle" fontSize={17} fontWeight="600" fill={k.text} fontFamily={FONT}>
          {`${clock.time}  ·  ${v ? `${fmt(v.ambient)} °C` : '-- °C'}`}
        </SvgText>

        {/* limite de velocidade da via */}
        <Circle cx={118} cy={112} r={31} fill={dark ? '#f2f6f7' : '#ffffff'} stroke={over ? k.alert : k.ring} strokeWidth={over ? 7 : 5} />
        <SvgText x={118} y={121} textAnchor="middle" fontSize={25} fontWeight="800" fill="#0d1f27" fontFamily={FONT}>
          {String(limit)}
        </SvgText>
        <SvgText x={118} y={160} textAnchor="middle" fontSize={10} fontWeight="700" fill={k.dim} fontFamily={FONT} letterSpacing={1}>
          LIMITE
        </SvgText>

        {/* velocidade */}
        <SvgText x={300} y={140} textAnchor="middle" fontSize={96} fontStyle="italic" fontWeight="300" fill={over ? k.warn : k.text} fontFamily={FONT}>
          {fmt(speed)}
        </SvgText>
        <SvgText x={300} y={164} textAnchor="middle" fontSize={14} fill={k.dim} fontFamily={FONT} letterSpacing={2}>
          KM/H
        </SvgText>

        {/* marcha + indicador de troca */}
        <Rect x={452} y={78} width={60} height={68} rx={12} fill={k.bgBottom} fillOpacity={0.45} stroke={k.faint} strokeWidth={1.5} />
        <SvgText x={482} y={95} textAnchor="middle" fontSize={10} fontWeight="700" fill={k.accent} fontFamily={FONT}>
          M
        </SvgText>
        <SvgText x={482} y={136} textAnchor="middle" fontSize={40} fontWeight="800" fill={k.text} fontFamily={FONT}>
          {gear}
        </SvgText>
        <SvgText x={482} y={164} textAnchor="middle" fontSize={11} fontWeight="800" fill={advice === 'up' || advice === 'down' ? k.accent : k.faint} fontFamily={FONT}>
          {advice === 'up' ? '▲ SUBA' : advice === 'down' ? '▼ REDUZA' : '●'}
        </SvgText>

        {/* conta-giros em barra segmentada */}
        {Array.from({ length: RPM_SEGS }, (_, i) => {
          const from = (i / RPM_SEGS) * RPM_MAX;
          const lit = rpm > from;
          const red = from >= RPM_RED;
          const w = 260 / RPM_SEGS;
          return <Rect key={i} x={170 + i * w + 1} y={182} width={w - 2} height={9} rx={2} fill={red ? k.alert : lit ? k.accent : k.faint} fillOpacity={lit ? 1 : red ? 0.45 : 0.6} />;
        })}
        <SvgText x={162} y={191} textAnchor="end" fontSize={10} fontWeight="700" fill={k.dim} fontFamily={FONT}>
          RPM
        </SvgText>
        <SvgText x={438} y={191} fontSize={12} fontWeight="700" fill={k.text} fontFamily={FONT}>
          {fmt(rpm)}
        </SvgText>

        <SvgText x={300} y={213} textAnchor="middle" fontSize={11} fill={k.dim} fontFamily={FONT}>
          {streetAt(d)}
        </SvgText>
      </Svg>

      <RoadDashes viewBox={`0 0 ${VB_W} ${VB_H}`} color={k.accent} road={ROAD} lanes={[...LANE]} count={6} />

      <View style={box(170, 262, 260, 168)} pointerEvents="none">
        <StudioCar tone={c.mode} view="rear" distance={6.4} label="Fiesta na estrada, visto de trás" />
      </View>
    </View>
  );

  return (
    <View
      onLayout={onLayout}
      style={{ borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: c.line, boxShadow: c.shadow, minHeight: mobile ? undefined : H }}
      accessible
      accessibilityLabel={`Painel de navegação: ${fmt(speed)} km/h, limite da via ${limit} km/h, marcha ${gear}, ${fmt(rpm)} RPM. ${msg.title}: ${msg.detail}.`}
    >
      <LinearGradient colors={[k.bgTop, k.bgBottom]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {width ? (
        mobile ? (
          <View>
            {center}
            <View style={{ padding: PAD, gap: PAD }}>
              <LiveMap k={k} dark={dark} width={mapW} height={mapH} now={s.lastUpdate} />
              <View style={{ padding: 8 }}>
                <DrivePanel k={k} s={s} msg={msg} />
              </View>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', height: H }}>
            <View style={{ padding: PAD, paddingRight: 0 }}>
              <LiveMap k={k} dark={dark} width={mapW} height={mapH} now={s.lastUpdate} />
            </View>
            {center}
            <View style={{ width: panelW, paddingVertical: 18, paddingRight: 20, paddingLeft: 6 }}>
              <DrivePanel k={k} s={s} msg={msg} />
            </View>
          </View>
        )
      ) : null}
    </View>
  );
}
