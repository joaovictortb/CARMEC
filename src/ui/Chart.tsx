import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Pattern, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { SENSORS, formatClock, formatValue, type SensorId } from '../domain/sensors';
import { STALE_AFTER_S, clockOf, useSession } from '../store/session';
import { color, font, tnum } from './theme';

const H_DEFAULT = 190;
const PAD = { l: 8, r: 8, t: 14, b: 22 };
const WINDOW_S = 180;

interface Props {
  sensor: SensorId;
  cursorT: number | null;
  onCursor: (t: number | null) => void;
  /** Intervalo fixo (evidência de uma observação). Sem ele, janela móvel dos últimos 3 min. */
  range?: { from: number; to: number } | null;
  height?: number;
  /** Esconde a leitura grande do cursor (gráfico companheiro). */
  compact?: boolean;
}

/** Gráfico da sessão. Evento em âmbar, queda de conexão hachurada, cursor liga horário e leitura. */
export function Chart({ sensor, cursorT, onCursor, range, height, compact }: Props) {
  const H = height ?? H_DEFAULT;
  const def = SENSORS[sensor];
  const pts = useSession((s) => s.series[sensor]);
  const simT = useSession((s) => s.simT);
  const started = useSession((s) => s.startedAtMs);
  const events = useSession((s) => s.events);
  const phase = useSession((s) => s.phase);
  const [w, setW] = useState(320);
  const wRef = useRef(320);
  wRef.current = w;

  const t1 = range ? Math.max(range.to, range.from + 10) : Math.max(simT, 30);
  const t0 = range ? range.from : Math.max(0, t1 - WINDOW_S);
  const [lo, hi] = useMemo<[number, number]>(() => {
    const vs = pts.filter((p) => p.t >= t0).map((p) => p.v);
    if (!vs.length) return def.axis;
    const a = Math.min(...vs), b = Math.max(...vs);
    const pad = Math.max((b - a) * 0.2, (def.axis[1] - def.axis[0]) * 0.05);
    return [a - pad, b + pad];
  }, [pts, t0, def]);

  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0)) * (w - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);

  const visible = pts.filter((p) => p.t >= t0 - 1 && p.t <= t1 + 1);
  // Quebra a linha onde faltaram dados (conexão caída)
  let d = '';
  let prevT: number | null = null;
  for (const p of visible) {
    const cmd = prevT === null || p.t - prevT > STALE_AFTER_S ? 'M' : 'L';
    d += `${cmd}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
    prevT = p.t;
  }
  const last = visible[visible.length - 1];
  const area = last && visible.length > 1 ? `${d}L${x(last.t).toFixed(1)},${H - PAD.b}L${x(visible[0].t).toFixed(1)},${H - PAD.b}Z` : '';

  // Queda de conexão: decide pela última leitura da sessão inteira, não pela última do trecho exibido.
  const lastAll = pts[pts.length - 1];
  const lostFrom = lastAll && (phase === 'ended' || simT - lastAll.t > STALE_AFTER_S) && lastAll.t <= t1 ? lastAll.t : null;
  const evs = events.filter((e) => e.sensor === sensor);

  const cur = useMemo(() => {
    if (!visible.length) return null;
    const target = cursorT ?? visible[visible.length - 1].t;
    return visible.reduce((b, p) => (Math.abs(p.t - target) < Math.abs(b.t - target) ? p : b), visible[0]);
  }, [visible, cursorT]);

  const dom = useRef({ t0, t1 });
  dom.current = { t0, t1 };
  const pan = useMemo(() => {
    const at = (lx: number) => {
      const { t0: a, t1: b } = dom.current;
      const t = a + ((lx - PAD.l) / (wRef.current - PAD.l - PAD.r)) * (b - a);
      onCursor(Math.min(b, Math.max(a, t)));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => at(e.nativeEvent.locationX),
      onPanResponderMove: (e) => at(e.nativeEvent.locationX),
      onPanResponderTerminationRequest: () => false,
    });
  }, [onCursor]);

  const curStale = !!cur && lostFrom !== null && cur.t >= lostFrom;
  return (
    <View>
      <View style={[styles.readout, compact && { marginBottom: 2 }]} accessibilityLiveRegion="polite">
        <Text style={[compact ? styles.rvc : styles.rv, tnum, curStale && { color: color.amber }]}>
          {cur ? formatValue(sensor, cur.v) : '—'}
          <Text style={styles.ru}> {def.unit}</Text>
        </Text>
        <Text style={[styles.rt, tnum]}>
          {cur ? `${formatClock(clockOf({ startedAtMs: started }, cur.t))}${curStale ? ' · última leitura' : ''}` : 'sem leituras'}
        </Text>
      </View>
      {lostFrom !== null && (
        <Text style={styles.lost}>Sem dados desde {formatClock(clockOf({ startedAtMs: started }, lostFrom))}. O valor atual é desconhecido.</Text>
      )}
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={{ height: H }}
        accessibilityLabel={`Gráfico de ${def.label}. Arraste para escolher um instante.`}
      >
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color.silver} stopOpacity={0.28} />
              <Stop offset="1" stopColor={color.silver} stopOpacity={0} />
            </LinearGradient>
            <Pattern id="hatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
              <Line x1="0" y1="0" x2="0" y2="7" stroke={color.amber} strokeOpacity={0.4} strokeWidth="2" />
            </Pattern>
          </Defs>
          {[0.25, 0.5, 0.75].map((k) => (
            <Line key={k} x1={PAD.l} x2={w - PAD.r} y1={PAD.t + k * (H - PAD.t - PAD.b)} y2={PAD.t + k * (H - PAD.t - PAD.b)} stroke={color.line} strokeWidth={1} strokeDasharray="2 6" />
          ))}
          {evs.map((e) => (
            <G key={e.id}>
              <Rect x={x(Math.max(e.fromT, t0))} y={PAD.t} width={Math.max(2, x(e.detectedT) - x(Math.max(e.fromT, t0)))} height={H - PAD.t - PAD.b} fill={e.severity === 'alerta' ? color.red : color.amber} fillOpacity={0.14} />
              <Line x1={x(e.detectedT)} x2={x(e.detectedT)} y1={PAD.t} y2={H - PAD.b} stroke={e.severity === 'alerta' ? color.red : color.amber} strokeWidth={1.5} />
            </G>
          ))}
          {lostFrom !== null && <Rect x={x(lostFrom)} y={PAD.t} width={Math.max(0, x(t1) - x(lostFrom))} height={H - PAD.t - PAD.b} fill="url(#hatch)" />}
          {area !== '' && <Path d={area} fill="url(#fill)" />}
          {d !== '' && <Path d={d} stroke={color.text} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
          {last && lostFrom !== null && <Circle cx={x(last.t)} cy={y(last.v)} r={5} fill={color.void} stroke={color.amber} strokeWidth={2} />}
          {cur && (
            <G>
              <Line x1={x(cur.t)} x2={x(cur.t)} y1={PAD.t} y2={H - PAD.b} stroke={color.silver} strokeOpacity={0.7} strokeWidth={1} />
              <Circle cx={x(cur.t)} cy={y(cur.v)} r={6} fill={curStale ? color.amber : color.text} stroke={color.void} strokeWidth={2} />
            </G>
          )}
          <SvgText x={PAD.l} y={H - 6} fill={color.dim} fontSize={11} fontFamily={font.regular}>{formatClock(clockOf({ startedAtMs: started }, t0))}</SvgText>
          <SvgText x={w - PAD.r} y={H - 6} fill={color.dim} fontSize={11} fontFamily={font.regular} textAnchor="end">{formatClock(clockOf({ startedAtMs: started }, t1))}</SvgText>
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  rv: { fontFamily: font.semi, fontSize: 40, letterSpacing: -1.2, color: color.text },
  ru: { fontFamily: font.medium, fontSize: 15, color: color.silver },
  rt: { fontFamily: font.medium, fontSize: 14, color: color.silver },
  rvc: { fontFamily: font.semi, fontSize: 20, color: color.text },
  lost: { fontFamily: font.medium, fontSize: 13, color: color.amber, marginBottom: 6 },
});
