import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { formatValue } from '../domain/sensors';
import { readingOf, useSession } from '../store/session';
import { color, font, tnum } from './theme';

const TICKS = 66; // 0–6500 rpm, de 100 em 100
const W = 300;

/**
 * Faixa de rotação CarMec. Cada marca nasce apagada e ganha altura e brilho
 * conforme a rotação chega perto dela: o giro "desenha" a faixa. Parado, desligado
 * ou sem leitura, a régua continua legível como uma escala vazia.
 */
export function RpmStrip() {
  const r = useSession((s) => JSON.stringify(readingOf(s, 'rpm')));
  const rd = JSON.parse(r) as ReturnType<typeof readingOf>;
  const v = rd.kind === 'live' || rd.kind === 'stale' ? rd.v : null;
  const stale = rd.kind === 'stale';
  const pos = useRef(new Animated.Value(0)).current;
  const [lv, setLv] = useState(0);
  useEffect(() => {
    Animated.timing(pos, { toValue: v ?? 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, pos]);
  useEffect(() => {
    const id = pos.addListener(({ value }) => setLv(value));
    return () => pos.removeListener(id);
  }, [pos]);

  const step = W / TICKS;
  return (
    <View accessible accessibilityLabel={v === null ? 'Rotação indisponível' : `Rotação ${Math.round(v)} rpm${stale ? ', último valor' : ''}`}>
      <View style={styles.head}>
        <Text style={[styles.val, tnum, (v === null || stale) && { color: color.dim }]}>{v === null ? '—' : formatValue('rpm', v)}</Text>
        <Text style={styles.unit}>{rd.kind === 'unsupported' ? 'rpm · sem suporte' : stale ? 'rpm · último valor' : 'rpm'}</Text>
      </View>
      <Svg width="100%" height={34} viewBox={`0 0 ${W} 34`} preserveAspectRatio="none">
        {Array.from({ length: TICKS }, (_, i) => {
          const rpm = i * 100;
          const lit = v !== null && rpm <= lv;
          const near = v !== null ? Math.max(0, 1 - Math.abs(rpm - lv) / 900) : 0;
          const h = lit ? 10 + near * 20 : 6 + (i % 5 === 0 ? 5 : 0);
          return (
            <Line
              key={i} x1={i * step + 1} x2={i * step + 1} y1={34} y2={34 - h}
              stroke={lit ? (rpm >= 5500 ? color.amber : stale ? color.dim : color.text) : color.silver}
              strokeOpacity={lit ? 0.45 + near * 0.55 : 0.2}
              strokeWidth={lit ? 2 : 1.2} strokeLinecap="round"
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 6 },
  val: { fontFamily: font.semi, fontSize: 30, color: color.text, letterSpacing: -0.8 },
  unit: { fontFamily: font.medium, fontSize: 13, color: color.silver },
});
