import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Tone } from '../../mock/dashboard';
import { maintenanceStates, tripKml } from '../../obd/insights';
import { fmt } from '../../obd/pids';
import { useLive } from '../live';
import { Btn, Card, CardTitle, Muted, Pill, T, toneColor } from '../primitives';
import { go } from '../Shell';
import { useDashboard } from '../store';
import { useResponsive, useTheme } from '../theme';

const OIL = require('../../../assets/carmec/oil-product.png');

/** Barra de progresso fina. */
function Bar({ pct, color }: { pct: number; color: string }) {
  const c = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: 'hidden' }}>
      <View style={{ height: 6, borderRadius: 3, width: `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%`, backgroundColor: color }} />
    </View>
  );
}

/* ---------- Manutenção ---------- */

export function ServiceCard() {
  const c = useTheme();
  const last = useDashboard((x) => x.services[0]);
  const { s } = useLive();
  const states = maintenanceStates(s);
  const overdue = states.filter((m) => m.status === 'overdue');
  const oil = states.find((m) => m.item.id === 'oil');
  const oilUsed = oil ? (s.engine.odometerKm - oil.item.lastKm) / oil.item.everyKm : 0;
  const oilTone: Tone = oil?.status === 'overdue' ? 'error' : oil?.status === 'soon' ? 'warn' : 'ok';
  return (
    <Card>
      <CardTitle
        icon="🔧"
        title="Manutenção"
        subtitle="Plano de revisão do Fiesta 1.5"
        right={<Pill tone={overdue.length ? 'error' : 'ok'}>{overdue.length ? `${overdue.length} vencida(s)` : 'Em dia'}</Pill>}
      />
      <View style={st.service}>
        <Image source={OIL} resizeMode="contain" style={{ width: 54, height: 92 }} accessibilityLabel="Galão de óleo do motor" />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Muted style={{ fontSize: 12 }}>Último serviço</Muted>
          <T style={{ fontWeight: '700' }} numberOfLines={2}>
            {last?.service ?? '--'}
          </T>
          <Muted style={{ fontSize: 12 }}>{last ? `${last.date} · ${fmt(last.km)} km` : ''}</Muted>
        </View>
      </View>
      {oil ? (
        <View style={{ gap: 7, marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T style={{ fontSize: 13, fontWeight: '600' }}>Troca de óleo</T>
            <T style={{ fontSize: 13, fontWeight: '700', color: toneColor(c, oilTone) }}>{oil.due}</T>
          </View>
          <Bar pct={oilUsed} color={toneColor(c, oilTone)} />
          <Muted style={{ fontSize: 11 }}>
            {fmt(Math.max(0, s.engine.odometerKm - oil.item.lastKm))} de {fmt(oil.item.everyKm)} km desde a última troca
          </Muted>
        </View>
      ) : null}
      <Btn label="Ver histórico　→" onPress={() => go('manutencao')} style={{ marginTop: 'auto' }} />
    </Card>
  );
}

function Ring({ value, color, size = 96 }: { value: number; color: string; size?: number }) {
  const c = useTheme();
  const r = 42;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Circle cx={50} cy={50} r={r} stroke={c.track} strokeWidth={9} fill="none" />
        <Circle
          cx={50}
          cy={50}
          r={r}
          stroke={color}
          strokeWidth={9}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(len * value) / 100} ${len}`}
          transform="rotate(-90 50 50)"
        />
      </Svg>
      <T style={{ fontSize: 24, fontWeight: '800' }}>{value}</T>
      <Muted style={{ fontSize: 10, marginTop: -2 }}>de 100</Muted>
    </View>
  );
}

export function HealthCard() {
  const c = useTheme();
  const { s, health } = useLive();
  const v = s.values;
  const confirmed = s.dtcs.filter((d) => d.state === 'confirmado').length;
  const pending = s.dtcs.length - confirmed;
  const supported = s.readiness.filter((r) => r.status !== 'nao_suportado');
  const ready = supported.filter((r) => r.status === 'completo').length;
  const next = maintenanceStates(s)[0];
  const tone: Tone = health >= 85 ? 'ok' : health >= 65 ? 'warn' : 'error';
  const rows: { label: string; value: string; tone: Tone }[] = [
    { label: 'Códigos de falha', value: confirmed ? `${confirmed} ativo(s)` : pending ? `${pending} pendente` : 'Nenhum', tone: confirmed ? 'error' : pending ? 'warn' : 'ok' },
    { label: 'Monitores de emissão', value: `${ready}/${supported.length} prontos`, tone: ready === supported.length ? 'ok' : 'warn' },
    { label: 'Sistema de carga', value: v ? `${fmt(v.moduleVoltage, 1)} V` : '--', tone: v && v.moduleVoltage < 12.6 ? 'warn' : 'ok' },
    { label: 'Próximo serviço', value: next ? next.due : '--', tone: next?.status === 'overdue' ? 'error' : next?.status === 'soon' ? 'warn' : 'ok' },
  ];
  return (
    <Card>
      <CardTitle icon="♥" title="Saúde do veículo" subtitle="Diagnóstico, emissões, carga e revisão" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 16 }}>
        <Ring value={health} color={toneColor(c, tone)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          {rows.map((r, i) => (
            <View key={r.label} style={[st.kv, i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <Muted style={{ fontSize: 12, flexShrink: 1 }} numberOfLines={1}>
                {r.label}
              </Muted>
              <T style={{ fontSize: 12, fontWeight: '700', color: toneColor(c, r.tone) }} numberOfLines={1}>
                {r.value}
              </T>
            </View>
          ))}
        </View>
      </View>
      <Btn label="Diagnóstico completo　→" onPress={() => go('diagnostico')} style={{ marginTop: 'auto' }} />
    </Card>
  );
}

/* ---------- Viagem atual ---------- */

/** Arco de velocidade com ponta luminosa (estilo central multimídia): 270°, de 0 a 160 km/h. */
function SpeedArc({ speed }: { speed: number }) {
  const c = useTheme();
  const S = 150;
  const r = 60;
  const cx = S / 2;
  const cy = S / 2 + 4;
  const p = Math.min(1, Math.max(0, speed / 160));
  const at = (f: number): [number, number] => {
    const a = ((135 + 270 * f) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const path = (f0: number, f1: number) => {
    const [x0, y0] = at(f0);
    const [x1, y1] = at(f1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${270 * (f1 - f0) > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const [tx, ty] = at(p);
  const ticks = Array.from({ length: 9 }, (_, i) => {
    const f = i / 8;
    const a = ((135 + 270 * f) * Math.PI) / 180;
    return <Line key={i} x1={cx + (r + 9) * Math.cos(a)} y1={cy + (r + 9) * Math.sin(a)} x2={cx + (r + 14) * Math.cos(a)} y2={cy + (r + 14) * Math.sin(a)} stroke={c.muted} strokeOpacity={0.5} strokeWidth={1.5} />;
  });
  return (
    <View style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={S} height={S} style={StyleSheet.absoluteFill}>
        {ticks}
        <Path d={path(0, 1)} stroke={c.track} strokeWidth={10} strokeLinecap="round" fill="none" />
        {p > 0.005 ? (
          <>
            <Path d={path(0, p)} stroke={c.accent} strokeOpacity={0.25} strokeWidth={18} strokeLinecap="round" fill="none" />
            <Path d={path(0, p)} stroke={c.accent} strokeWidth={10} strokeLinecap="round" fill="none" />
          </>
        ) : null}
        <Circle cx={tx} cy={ty} r={9} fill={c.accent} fillOpacity={0.35} />
        <Circle cx={tx} cy={ty} r={5} fill="#ffffff" />
      </Svg>
      <T style={{ fontSize: 40, fontWeight: '300', fontStyle: 'italic', fontVariant: ['tabular-nums'], lineHeight: 44 }}>{fmt(speed)}</T>
      <Muted style={{ fontSize: 11, marginTop: -2 }}>km/h · agora</Muted>
    </View>
  );
}

export function TripCard() {
  const { s } = useLive();
  const { mobile } = useResponsive();
  const e = s.engine;
  const hours = e.tripSeconds / 3600;
  const kml = tripKml(s);
  const min = Math.floor(e.tripSeconds / 60);
  const stats = [
    { label: 'Distância', value: fmt(e.tripKm, 1), unit: 'km' },
    { label: 'Tempo', value: min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : String(min), unit: min >= 60 ? '' : 'min' },
    { label: 'Vel. média', value: hours > 0.002 ? fmt(e.tripKm / hours) : '--', unit: 'km/h' },
    { label: 'Vel. máxima', value: fmt(e.maxSpeed), unit: 'km/h' },
    { label: 'Combustível', value: fmt(e.tripFuelL, 2), unit: 'L' },
    { label: 'Consumo médio', value: kml ? fmt(kml, 1) : '--', unit: 'km/L' },
  ];
  return (
    <Card>
      <CardTitle icon="▱" title="Viagem atual" subtitle="Computador de bordo calculado pelo OBD" />
      <View style={[st.trip, mobile && { flexDirection: 'column' }]}>
        <SpeedArc speed={s.values?.speed ?? 0} />
        <View style={st.stats}>
          {stats.map((x) => (
            <View key={x.label} style={st.stat}>
              <Muted style={{ fontSize: 11 }}>{x.label}</Muted>
              <T style={{ fontSize: 22, fontWeight: '300', fontStyle: 'italic', fontVariant: ['tabular-nums'] }}>
                {x.value}
                <Muted style={{ fontSize: 11, fontStyle: 'normal' }}> {x.unit}</Muted>
              </T>
            </View>
          ))}
        </View>
      </View>
      <Btn label="Ver viagens　→" onPress={() => go('viagens')} style={{ marginTop: 'auto' }} />
    </Card>
  );
}

const st = StyleSheet.create({
  service: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 16 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 8 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 14 },
  stats: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, alignSelf: 'stretch', alignContent: 'center' },
  stat: { width: '50%', gap: 1 },
});
