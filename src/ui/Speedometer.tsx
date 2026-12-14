// Velocímetro CarMec. Uma única função de ângulo (speedAngle / rpmAngle) gera
// traços, números e a posição do ponteiro, então escala e leitura sempre concordam.
// O ponteiro percorre só o intervalo entre a leitura anterior e a nova (transição
// curta); o número central mostra a leitura recebida, sem interpolar.

import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { formatClock, formatValue } from '../domain/sensors';
import { clockOf, readingOf, useSession } from '../store/session';
import { color, display, font, tnum } from './theme';

const VB = 300;
const C = VB / 2;
// Velocidade: 0–220 km/h num arco de 260°, começando embaixo à esquerda.
export const SPEED_MAX = 220;
const S_START = 140;
const S_SWEEP = 260;
export const speedAngle = (v: number) => S_START + (Math.max(0, Math.min(v, SPEED_MAX)) / SPEED_MAX) * S_SWEEP;
// Rotação: 0–8 mil rpm num arco menor, na metade de baixo do mostrador.
export const RPM_MAX = 8000;
const R_CX = C, R_CY = 284, R_R = 60;
const R_START = 212, R_SWEEP = 116;
const RPM_RED = 6500;
export const rpmAngle = (v: number) => R_START + (Math.max(0, Math.min(v, RPM_MAX)) / RPM_MAX) * R_SWEEP;

const pol = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = pol(cx, cy, r, a0);
  const [x1, y1] = pol(cx, cy, r, a1);
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
};
const nativeDriver = Platform.OS !== 'web';

/** Camadas estáticas: aro, mostrador e escala gravada. Memorizadas: nunca redesenham com a telemetria. */
const Dial = memo(function Dial() {
  const ticks = [];
  for (let v = 0; v <= SPEED_MAX; v += 2) {
    const major = v % 20 === 0, mid = v % 10 === 0;
    if (!mid && v % 2 !== 0) continue;
    const a = speedAngle(v);
    const r0 = 129, r1 = major ? 113 : mid ? 118 : 123;
    const [x0, y0] = pol(C, C, r0, a);
    const [x1, y1] = pol(C, C, r1, a);
    ticks.push(
      <G key={v}>
        {/* gravação: sombra escura deslocada + traço claro */}
        <Line x1={x0} y1={y0 + 0.8} x2={x1} y2={y1 + 0.8} stroke="#000" strokeOpacity={0.7} strokeWidth={major ? 2.6 : mid ? 1.8 : 1} />
        <Line x1={x0} y1={y0} x2={x1} y2={y1} stroke={major ? '#e9edf1' : '#b9c1ca'} strokeOpacity={major ? 1 : 0.75} strokeWidth={major ? 2.2 : mid ? 1.5 : 0.8} strokeLinecap="round" />
      </G>,
    );
    if (major) {
      const [tx, ty] = pol(C, C, 97, a);
      ticks.push(
        <SvgText key={`n${v}`} x={tx} y={ty + 5} textAnchor="middle" fill="#e9edf1" fontSize={15} fontFamily={display.bold}>{v}</SvgText>,
      );
    }
  }
  const rpmTicks = [];
  for (let k = 0; k <= 16; k++) {
    const v = k * 500;
    const a = rpmAngle(v);
    const major = k % 2 === 0;
    const red = v >= RPM_RED;
    const [x0, y0] = pol(R_CX, R_CY, R_R, a);
    const [x1, y1] = pol(R_CX, R_CY, R_R - (major ? 8 : 5), a);
    rpmTicks.push(<Line key={k} x1={x0} y1={y0} x2={x1} y2={y1} stroke={red ? color.red : '#c9d0d8'} strokeOpacity={red ? 0.9 : 0.8} strokeWidth={major ? 1.6 : 0.9} strokeLinecap="round" />);
    if (major) {
      const [tx, ty] = pol(R_CX, R_CY, R_R - 15, a);
      rpmTicks.push(<SvgText key={`r${k}`} x={tx} y={ty + 3.5} textAnchor="middle" fill={red ? color.red : '#c9d0d8'} fontSize={11} fontFamily={display.bold}>{v / 1000}</SvgText>);
    }
  }
  return (
    <>
      <Defs>
        {/* metal escovado: faixas claras alternadas sobre aço */}
        <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#f2f4f6" />
          <Stop offset="0.22" stopColor="#8d949c" />
          <Stop offset="0.42" stopColor="#d7dce1" />
          <Stop offset="0.6" stopColor="#5d636a" />
          <Stop offset="0.82" stopColor="#b8bec5" />
          <Stop offset="1" stopColor="#3c4046" />
        </LinearGradient>
        <RadialGradient id="face" cx="50%" cy="42%" r="60%">
          <Stop offset="0" stopColor="#2a2e34" />
          <Stop offset="0.7" stopColor="#17191d" />
          <Stop offset="1" stopColor="#0c0d10" />
        </RadialGradient>
        <RadialGradient id="hub" cx="50%" cy="35%" r="65%">
          <Stop offset="0" stopColor="#1d2025" />
          <Stop offset="1" stopColor="#08090b" />
        </RadialGradient>
      </Defs>
      <Circle cx={C} cy={C} r={148} fill="url(#ring)" />
      <Circle cx={C} cy={C} r={143.5} fill="#0b0c0e" />
      <Circle cx={C} cy={C} r={141} fill="url(#face)" />
      {/* reflexo do vidro do mostrador */}
      <Path d={arc(C, C, 136, 200, 300)} stroke="#fff" strokeOpacity={0.06} strokeWidth={10} fill="none" strokeLinecap="round" />
      {ticks}
      <Path d={arc(C, C, 131.5, speedAngle(0), speedAngle(SPEED_MAX))} stroke="#e9edf1" strokeOpacity={0.25} strokeWidth={0.8} fill="none" />
      {/* sub-mostrador de rotação */}
      <Path d={arc(R_CX, R_CY, R_R + 3, rpmAngle(0), rpmAngle(RPM_MAX))} stroke="#000" strokeOpacity={0.5} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d={arc(R_CX, R_CY, R_R + 3, rpmAngle(RPM_RED), rpmAngle(RPM_MAX))} stroke={color.red} strokeOpacity={0.75} strokeWidth={2.5} fill="none" />
      {rpmTicks}
      <Circle cx={C} cy={C} r={58} fill="url(#hub)" stroke="#2e3238" strokeWidth={1} />
    </>
  );
});

function useAnimatedNumber(target: number, duration: number) {
  const a = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: target, duration, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start();
  }, [target, a, duration]);
  return a;
}

/** Arco de rotação: anima de forma independente da velocidade. */
function RpmArc({ rpm, dim }: { rpm: number | null; dim: boolean }) {
  const a = useRef(new Animated.Value(rpm ?? 0)).current;
  const [v, setV] = useState(rpm ?? 0);
  useEffect(() => {
    Animated.timing(a, { toValue: rpm ?? 0, duration: 240, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [rpm, a]);
  useEffect(() => { const id = a.addListener(({ value }) => setV(value)); return () => a.removeListener(id); }, [a]);
  if (rpm === null || v < 20) return null;
  return <Path d={arc(R_CX, R_CY, R_R + 3, rpmAngle(0), rpmAngle(v))} stroke={dim ? '#6b727b' : v >= RPM_RED ? color.red : color.amber} strokeWidth={3} fill="none" strokeLinecap="round" />;
}

export function Speedometer({ size = 300 }: { size?: number }) {
  const sp = JSON.parse(useSession((s) => JSON.stringify(readingOf(s, 'speed')))) as ReturnType<typeof readingOf>;
  const rp = JSON.parse(useSession((s) => JSON.stringify(readingOf(s, 'rpm')))) as ReturnType<typeof readingOf>;
  const started = useSession((s) => s.startedAtMs);
  const speed = sp.kind === 'live' || sp.kind === 'stale' ? sp.v : null;
  const rpm = rp.kind === 'live' || rp.kind === 'stale' ? rp.v : null;
  const off = sp.kind !== 'live';
  const angle = useAnimatedNumber(speedAngle(speed ?? 0), 260);
  const rotate = angle.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });
  const k = size / VB;

  const label =
    sp.kind === 'stale' ? `Indisponível. Última amostra às ${formatClock(clockOf({ startedAtMs: started }, sp.t))}`
      : sp.kind === 'unsupported' ? 'O carro não informa velocidade'
        : sp.kind === 'waiting' ? 'Aguardando leitura'
          : `${Math.round(sp.v)} quilômetros por hora, ${rpm === null ? 'rotação indisponível' : `${Math.round(rpm)} rpm`}`;

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={`Velocímetro. ${label}`}>
      <Svg width={size} height={size} viewBox={`0 0 ${VB} ${VB}`}>
        <Dial />
        <RpmArc rpm={rpm} dim={rp.kind !== 'live'} />
      </Svg>
      {/* Ponteiro âmbar: gira em torno do centro; ângulo vem de speedAngle */}
      {speed !== null && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, transform: [{ rotate }], opacity: off ? 0.35 : 1 }}>
          <Svg width={size} height={size} viewBox={`0 0 ${VB} ${VB}`}>
            <Path d={`M${C + 52},${C - 2.6} L${C + 126},${C - 0.8} L${C + 126},${C + 0.8} L${C + 52},${C + 2.6} Z`} fill={off ? '#9aa1a9' : color.amber} />
            <Path d={`M${C + 60},${C - 0.6} L${C + 124},${C - 0.2} L${C + 124},${C + 0.2} L${C + 60},${C + 0.6} Z`} fill="#fff" fillOpacity={off ? 0 : 0.55} />
          </Svg>
        </Animated.View>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (C - 46) * k, height: 92 * k, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[{ fontFamily: display.bold, fontSize: 64 * k, lineHeight: 66 * k, color: off ? color.dim : color.text, letterSpacing: -1 * k }, tnum]}>
          {sp.kind === 'live' ? formatValue('speed', sp.v) : '—'}
        </Text>
        {sp.kind !== 'stale' && <Text style={{ fontFamily: font.medium, fontSize: Math.max(11, 13 * k), color: color.silver, marginTop: -2 * k }}>km/h</Text>}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (R_CY - 20) * k, alignItems: 'center' }}>
        <Text style={[{ fontFamily: font.semi, fontSize: Math.max(11, 14 * k), color: rp.kind === 'live' ? color.text : color.dim }, tnum]}>
          {rp.kind === 'live' ? `${formatValue('rpm', rp.v)} rpm` : rp.kind === 'stale' ? 'rpm indisponível' : '— rpm'}
        </Text>
      </View>
      {sp.kind === 'stale' && (
        <View pointerEvents="none" style={{ position: 'absolute', left: (C - 52) * k, width: 104 * k, top: (C + 22) * k, alignItems: 'center' }}>
          <Text style={{ fontFamily: font.semi, fontSize: Math.max(10, 11 * k), color: color.amber }}>sem sinal</Text>
          <Text style={[{ fontFamily: font.medium, fontSize: Math.max(10, 11 * k), color: color.amber }, tnum]}>{formatClock(clockOf({ startedAtMs: started }, sp.t))}</Text>
        </View>
      )}
    </View>
  );
}
