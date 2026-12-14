import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Polyline, Stop, Text as SvgText } from 'react-native-svg';
import { useResponsive, useTheme } from './theme';

const W = 600;
const H = 180;

const TOP = 30;
const BOTTOM = 160;

/** Reduz a série a no máximo `n` pontos (média por janela). */
function downsample(values: number[], n: number): number[] {
  if (values.length <= n) return values;
  const k = values.length / n;
  return Array.from({ length: n }, (_, i) => {
    const part = values.slice(Math.floor(i * k), Math.floor((i + 1) * k));
    return part.reduce((a, b) => a + b, 0) / part.length;
  });
}

/**
 * Gráfico de linha do HTML (viewBox 600×180, esticado na largura).
 * `values` na unidade real; `min`/`max` definem o eixo Y. A série ocupa a largura toda.
 */
export function LineChart({
  values,
  min,
  max,
  leftLabel,
  rightLabel = 'Últimos 60s',
}: {
  values: number[];
  min: number;
  max: number;
  leftLabel: string;
  rightLabel?: string;
}) {
  const { mobile } = useResponsive();
  const c = useTheme();
  const fillId = `chartfill-${useId().replace(/:/g, '')}`;
  const series = downsample(values.length >= 2 ? values : [values[0] ?? min, values[0] ?? min], 60);
  const step = W / (series.length - 1);
  const y = (v: number) => BOTTOM - ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (BOTTOM - TOP);
  const pts = series.map((v, i) => `${Math.round(i * step)},${y(v).toFixed(1)}`).join(' ');
  // View relativa: no web o <svg> estático ficaria sob o gradiente absoluto do Card.
  return (
    <View>
      <Svg width="100%" height={mobile ? 140 : 180} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" accessibilityLabel={leftLabel}>
        <Defs>
          <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.accent} stopOpacity={0.3} />
            <Stop offset="1" stopColor={c.accent} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M0 25H600M0 65H600M0 105H600M0 145H600" stroke={c.line} strokeWidth={1} fill="none" />
        <Polygon points={`0,${H} ${pts} ${W},${H}`} fill={`url(#${fillId})`} />
        <Polyline points={pts} stroke={c.accent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <SvgText x={6} y={17} fill={c.muted} fontSize={11} fontFamily="Inter, system-ui, Arial">
          {leftLabel}
        </SvgText>
        <SvgText x={594} y={17} textAnchor="end" fill={c.muted} fontSize={11} fontFamily="Inter, system-ui, Arial">
          {rightLabel}
        </SvgText>
      </Svg>
    </View>
  );
}
