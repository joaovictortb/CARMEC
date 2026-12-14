import { View } from 'react-native';
import { fmt } from '../../obd/pids';
import { useLive } from '../live';
import { Card, CardTitle, Grid, Muted, Pill, T } from '../primitives';
import { useResponsive, useTheme } from '../theme';

interface Tile {
  label: string;
  value: string;
  unit: string;
  /** 0..1 para a barra; null esconde a barra. */
  bar: number | null;
  note: string;
  warn?: boolean;
}

function LiveTile({ t }: { t: Tile }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6, paddingVertical: 4 }} accessible accessibilityLabel={`${t.label}: ${t.value} ${t.unit}. ${t.note}`}>
      <Muted style={{ fontSize: 12 }} numberOfLines={1}>
        {t.label}
      </Muted>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <T style={{ fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'], color: t.warn ? c.yellow : c.text }}>{t.value}</T>
        <Muted style={{ fontSize: 12 }}>{t.unit}</Muted>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: c.track, overflow: 'hidden', opacity: t.bar === null ? 0 : 1 }}>
        <View style={{ height: 4, width: `${Math.round(Math.min(1, Math.max(0, t.bar ?? 0)) * 100)}%`, backgroundColor: t.warn ? c.yellow : c.red, borderRadius: 2 }} />
      </View>
      <Muted style={{ fontSize: 11 }} numberOfLines={1}>
        {t.note}
      </Muted>
    </View>
  );
}

/** Leituras principais do OBD em tempo real (modo 01, 2 Hz). */
export function LiveStrip() {
  const { mobile, compact } = useResponsive();
  const { s } = useLive();
  const v = s.values;
  const live = s.link === 'connected' && !s.paused;
  const dash = '--';
  const moving = (v?.speed ?? 0) > 3;
  const trim = v ? v.stft + v.ltft : 0;
  const tiles: Tile[] = [
    { label: 'Velocidade', value: v ? fmt(v.speed) : dash, unit: 'km/h', bar: v ? v.speed / 180 : null, note: v ? (v.gear ? `${fmt(v.gear)}ª marcha` : 'Neutro / parado') : 'Sem leitura' },
    { label: 'Rotação', value: v ? fmt(v.rpm) : dash, unit: 'RPM', bar: v ? v.rpm / 6500 : null, note: 'Limite 6.500 RPM', warn: !!v && v.rpm > 5000 },
    { label: 'Carga do motor', value: v ? fmt(v.load) : dash, unit: '%', bar: v ? v.load / 100 : null, note: v ? `Pedal ${fmt(v.pedalD)}%` : 'Sem leitura' },
    {
      label: moving ? 'Consumo instantâneo' : 'Consumo parado',
      value: v ? (moving ? fmt(v.kml, 1) : fmt(v.fuelRate, 1)) : dash,
      unit: moving ? 'km/L' : 'L/h',
      bar: v ? (moving ? v.kml / 25 : v.fuelRate / 4) : null,
      note: 'Estimado pelo fluxo de ar',
    },
    { label: 'Ar de admissão', value: v ? fmt(v.iat) : dash, unit: '°C', bar: v ? v.iat / 80 : null, note: v ? `Ambiente ${fmt(v.ambient)} °C` : 'Sem leitura' },
    {
      label: 'Ajuste de mistura',
      value: v ? `${trim > 0 ? '+' : ''}${fmt(trim, 1)}` : dash,
      unit: '%',
      bar: v ? Math.abs(trim) / 25 : null,
      note: Math.abs(trim) > 12 ? 'Fora da faixa (±12%)' : 'Dentro da faixa',
      warn: Math.abs(trim) > 12,
    },
  ];
  return (
    <Card style={{ marginBottom: 16 }}>
      <CardTitle icon="∿" title="Telemetria ao vivo" subtitle="Leituras do adaptador OBD-II a cada 0,5 s" right={<Pill tone={live ? 'ok' : 'warn'}>{live ? '● AO VIVO' : s.link === 'connected' ? 'PAUSADO' : 'SEM SINAL'}</Pill>} />
      <Grid cols={mobile ? 2 : compact ? 3 : 6} gap={mobile ? 14 : 22} style={{ marginTop: 14 }}>
        {tiles.map((t) => (
          <LiveTile key={t.label} t={t} />
        ))}
      </Grid>
    </Card>
  );
}
