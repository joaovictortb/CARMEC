import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import type { Tone } from '../../mock/dashboard';
import { maintenanceStates, tripKml } from '../../obd/insights';
import { fmt } from '../../obd/pids';
import { FIESTA } from '../../obd/vehicle';
import { StudioCar } from '../../scene/StudioCar';
import { useLive } from '../live';
import { Btn, Card, CardTitle, Muted, Pill, T, toneColor } from '../primitives';
import { go } from '../Shell';
import { useDashboard } from '../store';
import { useTheme } from '../theme';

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

/* ---------- Pneus ---------- */

export function TireCard() {
  const c = useTheme();
  // O Fiesta 2014 não tem TPMS no OBD: valores da última calibragem registrada.
  const psi = [FIESTA.tirePsi, FIESTA.tirePsi - 1, FIESTA.tirePsi, FIESTA.tirePsi];
  const names = ['Diant. esq.', 'Tras. esq.', 'Diant. dir.', 'Tras. dir.'];
  const tile = (i: number, right: boolean) => {
    const ok = psi[i] >= 30;
    return (
      <View style={[st.tire, { borderColor: c.line, backgroundColor: c.btn, alignItems: right ? 'flex-start' : 'flex-end' }]}>
        <Muted style={{ fontSize: 11 }}>{names[i]}</Muted>
        <T style={{ fontSize: 18, fontWeight: '800' }}>
          {psi[i]} <T style={{ fontSize: 11, color: c.muted }}>PSI</T>
        </T>
        <T style={{ fontSize: 11, color: ok ? c.green : c.yellow }}>● {ok ? 'Ideal' : 'Calibrar'}</T>
      </View>
    );
  };
  return (
    <Card>
      <CardTitle icon="◉" title="Pressão dos pneus" subtitle="Recomendado: 32 PSI (vazio)" right={<Pill tone="neutral">Manual</Pill>} />
      <View style={st.tireLayout}>
        <View style={st.tireSide}>
          {tile(0, false)}
          {tile(1, false)}
        </View>
        <View style={{ width: 96, height: 176 }}>
          <StudioCar tone={c.mode} view="top" distance={9.5} label="Fiesta visto de cima" />
        </View>
        <View style={st.tireSide}>
          {tile(2, true)}
          {tile(3, true)}
        </View>
      </View>
      <Muted style={{ fontSize: 11, textAlign: 'center', marginTop: 'auto' }}>Sem sensor TPMS no OBD · última calibragem registrada</Muted>
    </Card>
  );
}

/* ---------- Saúde ---------- */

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

function Sparkline({ values, max }: { values: number[]; max: number }) {
  const c = useTheme();
  const pts = values.length > 1 ? values : [0, 0];
  const step = 300 / (pts.length - 1);
  const line = pts.map((v, i) => `${(i * step).toFixed(1)},${(56 - (Math.min(max, v) / max) * 52).toFixed(1)}`).join(' ');
  return (
    <View>
      <Svg width="100%" height={48} viewBox="0 0 300 58" preserveAspectRatio="none">
        <Polyline points={`0,58 ${line} 300,58`} fill={c.red} fillOpacity={0.12} stroke="none" />
        <Polyline points={line} fill="none" stroke={c.red} strokeWidth={2.5} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function TripCard() {
  const { s } = useLive();
  const e = s.engine;
  const hours = e.tripSeconds / 3600;
  const kml = tripKml(s);
  const stats = [
    { label: 'Distância', value: `${fmt(e.tripKm, 1)} km` },
    { label: 'Tempo', value: `${Math.floor(e.tripSeconds / 60)} min` },
    { label: 'Vel. média', value: hours > 0.002 ? `${fmt(e.tripKm / hours)} km/h` : '--' },
    { label: 'Vel. máxima', value: `${fmt(e.maxSpeed)} km/h` },
    { label: 'Combustível', value: `${fmt(e.tripFuelL, 2)} L` },
    { label: 'Consumo médio', value: kml ? `${fmt(kml, 1)} km/L` : '--' },
  ];
  return (
    <Card>
      <CardTitle icon="▱" title="Viagem atual" subtitle="Computador de bordo calculado pelo OBD" />
      <View style={st.stats}>
        {stats.map((x) => (
          <View key={x.label} style={st.stat}>
            <Muted style={{ fontSize: 11 }}>{x.label}</Muted>
            <T style={{ fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{x.value}</T>
          </View>
        ))}
      </View>
      <Muted style={{ fontSize: 11, marginBottom: 2 }}>Velocidade · últimos 60 s</Muted>
      <Sparkline values={s.speedHistory} max={120} />
      <Btn label="Ver viagens　→" onPress={() => go('viagens')} style={{ marginTop: 12 }} />
    </Card>
  );
}

const st = StyleSheet.create({
  service: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 16 },
  tireLayout: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 12 },
  tireSide: { flex: 1, gap: 14 },
  tire: { borderWidth: 1, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10, gap: 1 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, marginVertical: 14 },
  stat: { width: '33.33%', gap: 2 },
});
