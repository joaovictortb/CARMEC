import { View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { fmt } from '../../obd/pids';
import { useLive } from '../live';
import { Card, CardTitle, Grid, Pill, T } from '../primitives';
import { useResponsive, useTheme } from '../theme';
import { clusterColors, FONT, type ClusterColors } from './cluster/shared';

/*
 * Telemetria ao vivo no mesmo desenho do painel de instrumentos: cada leitura é um
 * mini-mostrador (arco de 240°, marcações, arco de valor, ponteiro turquesa com brilho
 * e faixa vermelha de limite), com o número fino em itálico no centro.
 */

interface Dial {
  label: string;
  value: string;
  unit: string;
  /** Posição 0..1 no arco; null = sem leitura (sem ponteiro). */
  pos: number | null;
  /** Origem do arco de valor (0 = início; 0,5 = centro, para leituras com sinal). */
  origin?: number;
  /** Trechos 0..1 pintados de vermelho (limite / fora da faixa). */
  red?: [number, number][];
  note: string;
  warn?: boolean;
}

const W = 132;
const H = 96;
const CX = W / 2;
const CY = 58;
const R = 46;
const A0 = 150; // graus na tela (90° = para baixo): começa embaixo à esquerda
const SWEEP = 240;

const rad = (d: number) => (d * Math.PI) / 180;
const at = (r: number, f: number): [number, number] => {
  const a = rad(A0 + SWEEP * f);
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
function arc(r: number, f0: number, f1: number) {
  const [a, b] = [Math.min(f0, f1), Math.max(f0, f1)];
  const [x0, y0] = at(r, a);
  const [x1, y1] = at(r, b);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${SWEEP * (b - a) > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function MiniDial({ d, k }: { d: Dial; k: ClusterColors }) {
  const pos = d.pos === null ? null : clamp01(d.pos);
  const origin = d.origin ?? 0;
  const color = d.warn ? k.warn : k.accent;
  const ticks = [];
  for (let i = 0; i <= 20; i++) {
    const f = i / 20;
    const major = i % 5 === 0;
    const [x0, y0] = at(major ? R - 9 : R - 6, f);
    const [x1, y1] = at(R - 2, f);
    const red = d.red?.some(([a, b]) => f >= a - 1e-6 && f <= b + 1e-6);
    ticks.push(<Line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={red ? k.alert : major ? k.accent : k.faint} strokeWidth={major ? 2 : 1} />);
  }
  const [n0x, n0y] = pos === null ? [0, 0] : at(R - 20, pos);
  const [n1x, n1y] = pos === null ? [0, 0] : at(R - 3, pos);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      <Path d={arc(R + 4, 0, 1)} stroke={k.faint} strokeWidth={1.5} fill="none" />
      {ticks}
      <Path d={arc(R - 13, 0, 1)} stroke={k.faint} strokeWidth={2} fill="none" />
      {d.red?.map(([a, b]) => <Path key={a} d={arc(R - 13, a, b)} stroke={k.alert} strokeWidth={3} fill="none" />)}
      {pos !== null && Math.abs(pos - origin) > 0.005 ? <Path d={arc(R - 13, origin, pos)} stroke={k.ring} strokeWidth={4} strokeLinecap="round" fill="none" /> : null}
      {pos !== null ? (
        <>
          <Line x1={n0x} y1={n0y} x2={n1x} y2={n1y} stroke={color} strokeOpacity={0.25} strokeWidth={8} strokeLinecap="round" />
          <Line x1={n0x} y1={n0y} x2={n1x} y2={n1y} stroke={color} strokeWidth={3} strokeLinecap="round" />
        </>
      ) : null}
      <SvgText x={CX} y={CY + 8} textAnchor="middle" fontSize={23} fontStyle="italic" fontWeight="300" fill={d.warn ? k.warn : k.text} fontFamily={FONT}>
        {d.value}
      </SvgText>
      <SvgText x={CX} y={CY + 24} textAnchor="middle" fontSize={10} fill={k.dim} fontFamily={FONT} letterSpacing={0.5}>
        {d.unit}
      </SvgText>
    </Svg>
  );
}

function DialCell({ d, k, divider }: { d: Dial; k: ClusterColors; divider: boolean }) {
  return (
    <View
      style={{ alignItems: 'center', gap: 2, paddingHorizontal: 8, borderLeftWidth: divider ? 1 : 0, borderLeftColor: k.faint }}
      accessible
      accessibilityLabel={`${d.label}: ${d.value} ${d.unit}. ${d.note}`}
    >
      <T style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2, color: k.dim }} numberOfLines={1}>
        {d.label.toUpperCase()}
      </T>
      <View style={{ width: '100%', maxWidth: 176, aspectRatio: W / H }}>
        <MiniDial d={d} k={k} />
      </View>
      <T style={{ fontSize: 11, color: d.warn ? k.warn : k.dim, marginTop: -6 }} numberOfLines={1}>
        {d.note}
      </T>
    </View>
  );
}

/** Leituras principais do OBD em tempo real (modo 01, 2 Hz). */
export function LiveStrip() {
  const c = useTheme();
  const k = clusterColors(c.mode === 'dark');
  const { mobile, compact } = useResponsive();
  const { s } = useLive();
  const v = s.values;
  const live = s.link === 'connected' && !s.paused;
  const dash = '--';
  const moving = (v?.speed ?? 0) > 3;
  const trim = v ? v.stft + v.ltft : 0;
  const cols = mobile ? 2 : compact ? 3 : 6;
  const dials: Dial[] = [
    { label: 'Velocidade', value: v ? fmt(v.speed) : dash, unit: 'km/h', pos: v ? v.speed / 180 : null, note: v ? (v.gear ? `${fmt(v.gear)}ª marcha` : 'Neutro / parado') : 'Sem leitura' },
    { label: 'Rotação', value: v ? fmt(v.rpm) : dash, unit: 'rpm', pos: v ? v.rpm / 7000 : null, red: [[6500 / 7000, 1]], note: 'Limite 6.500 rpm', warn: !!v && v.rpm > 5000 },
    { label: 'Carga do motor', value: v ? fmt(v.load) : dash, unit: '%', pos: v ? v.load / 100 : null, note: v ? `Pedal ${fmt(v.pedalD)}%` : 'Sem leitura' },
    {
      label: moving ? 'Consumo' : 'Consumo parado',
      value: v ? (moving ? fmt(v.kml, 1) : fmt(v.fuelRate, 1)) : dash,
      unit: moving ? 'km/l' : 'l/h',
      pos: v ? (moving ? v.kml / 25 : v.fuelRate / 4) : null,
      note: 'Estimado pelo fluxo de ar',
    },
    { label: 'Ar de admissão', value: v ? fmt(v.iat) : dash, unit: '°C', pos: v ? v.iat / 80 : null, note: v ? `Ambiente ${fmt(v.ambient)} °C` : 'Sem leitura' },
    {
      label: 'Ajuste de mistura',
      value: v ? `${trim > 0 ? '+' : ''}${fmt(trim, 1)}` : dash,
      unit: '%',
      // −25% … +25%, zero no topo; fora de ±12% é vermelho.
      pos: v ? 0.5 + trim / 50 : null,
      origin: 0.5,
      red: [
        [0, 0.5 - 12 / 50],
        [0.5 + 12 / 50, 1],
      ],
      note: Math.abs(trim) > 12 ? 'Fora da faixa (±12%)' : 'Dentro da faixa',
      warn: Math.abs(trim) > 12,
    },
  ];
  return (
    <Card>
      <CardTitle icon="∿" title="Telemetria ao vivo" subtitle="Leituras do adaptador OBD-II a cada 0,5 s" right={<Pill tone={live ? 'ok' : 'warn'}>{live ? '● AO VIVO' : s.link === 'connected' ? 'PAUSADO' : 'SEM SINAL'}</Pill>} />
      <Grid cols={cols} gap={mobile ? 10 : 0} style={{ marginTop: 14 }}>
        {dials.map((d, i) => (
          <DialCell key={d.label} d={d} k={k} divider={i % cols !== 0} />
        ))}
      </Grid>
    </Card>
  );
}
