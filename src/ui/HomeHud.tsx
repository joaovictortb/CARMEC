// Peças da home: saúde dos sistemas, viagem atual, grade de leituras e modo condução.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SENSORS, formatClock, formatValue, type SensorId, type SystemId } from '../domain/sensors';
import { formatDuration, healthOf, tripOf, type Health } from '../mechanic/insights';
import { observe } from '../mechanic/observe';
import { useProfile, vehicleTitle } from '../store/profile';
import { clockOf, readingOf, useSession } from '../store/session';
import { ui, uiStore } from '../store/ui';
import { Glass } from './Glass';
import { RpmStrip } from './Rpm';
import { color, display, font, tnum } from './theme';

export const HEALTH_TONE: Record<Health, string> = { ok: color.ok, atencao: color.amber, alerta: color.red, 'sem-dado': color.dim, desconhecido: color.dim };
const HEALTH_WORD: Record<Health, string> = { ok: 'Sem ocorrência', atencao: 'Atenção', alerta: 'Alerta', 'sem-dado': 'Sem dado', desconhecido: 'Desconhecido' };

/** Estado de cada sistema. Toque abre o sistema; códigos abrem o sistema de combustível/mistura. */
export function HealthPanel({ compact }: { compact?: boolean }) {
  const json = useSession((s) => JSON.stringify(healthOf(s)));
  const rows = JSON.parse(json) as ReturnType<typeof healthOf>;
  return (
    <Glass radius={22} tint={color.lamp} style={{ paddingVertical: 8, paddingHorizontal: compact ? 12 : 14 }}>
      <Text style={styles.panelT}>Estado do carro</Text>
      {rows.map((r, i) => (
        <Pressable
          key={r.id}
          onPress={() => {
            const sys: SystemId = r.id === 'codigos' ? 'combustivel' : r.id;
            ui.select(sys, r.id === 'codigos' ? 'ltft' : SENSOR_FOR[sys]);
          }}
          style={({ pressed }) => [styles.hRow, i > 0 && styles.rule, pressed && { opacity: 0.7 }]}
          accessibilityRole="button" accessibilityLabel={`${r.label}: ${HEALTH_WORD[r.state]}. ${r.detail}`}
        >
          <View style={[styles.hDot, { backgroundColor: HEALTH_TONE[r.state] }, r.state === 'ok' && { opacity: 0.85 }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.hL} numberOfLines={1}>{r.label}</Text>
            <Text style={[styles.hD, (r.state === 'atencao' || r.state === 'alerta') && { color: HEALTH_TONE[r.state] }]} numberOfLines={1}>{r.detail}</Text>
          </View>
        </Pressable>
      ))}
    </Glass>
  );
}

const SENSOR_FOR: Record<SystemId, SensorId> = { arrefecimento: 'coolant', motor: 'rpm', combustivel: 'fuel', eletrica: 'voltage' };

/** Computador de bordo da viagem atual, numa linha. */
export function TripLine({ stacked }: { stacked?: boolean }) {
  const tank = useProfile((p) => vehicleTitle(p).tankL);
  const json = useSession((s) => JSON.stringify(tripOf(s, tank)));
  const t = JSON.parse(json) as ReturnType<typeof tripOf>;
  const items: [string, string][] = [
    ['Viagem', formatDuration(t.durationS)],
    ['Distância', `${formatValue('trip', t.distanceKm)} km`],
    ['Média', t.avgKmh === null ? '—' : `${Math.round(t.avgKmh)} km/h`],
    ['Máxima', t.maxKmh === null ? '—' : `${Math.round(t.maxKmh)} km/h`],
    ['Consumo médio', t.avgKml === null ? 'calculando' : `${t.avgKml.toFixed(1).replace('.', ',')} km/l`],
  ];
  return (
    <View style={[styles.trip, stacked && { flexWrap: 'wrap', rowGap: 8 }]} accessibilityLabel={`Viagem atual: ${items.map(([a, b]) => `${a} ${b}`).join(', ')}`}>
      {items.map(([k, v]) => (
        <View key={k} style={[styles.tripItem, stacked && { width: '30%' }]}>
          <Text style={styles.tripK}>{k}</Text>
          <Text style={[styles.tripV, tnum]}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

function Cell({ id, label, value, unit, sub, warn }: { id: SensorId; label: string; value: string; unit: string; sub?: string; warn?: boolean }) {
  const r = JSON.parse(useSession((s) => JSON.stringify(readingOf(s, id)))) as ReturnType<typeof readingOf>;
  const dim = r.kind !== 'live';
  return (
    <Pressable onPress={() => ui.select(SENSORS[id].system, id)} style={({ pressed }) => [styles.cell, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${label}: ${value} ${unit}${sub ? `, ${sub}` : ''}. Abrir gráfico`}>
      <Text style={styles.cellL} numberOfLines={1}>{label}</Text>
      <Text style={[styles.cellV, tnum, dim && { color: color.dim }, warn && !dim && { color: color.amber }]} numberOfLines={1}>
        {value}<Text style={styles.cellU}> {unit}</Text>
      </Text>
      {sub ? <Text style={[styles.cellS, warn && { color: color.amber }]} numberOfLines={1}>{sub}</Text> : null}
    </Pressable>
  );
}

/** Grade de leituras da base da garagem. */
export function ReadingsGrid({ columns = 3 }: { columns?: number }) {
  const tank = useProfile((p) => vehicleTitle(p).tankL);
  const s = JSON.parse(useSession((x) => JSON.stringify({
    coolant: readingOf(x, 'coolant'), load: readingOf(x, 'load'), voltage: readingOf(x, 'voltage'), fuel: readingOf(x, 'fuel'), kml: readingOf(x, 'kml'), fuelRate: readingOf(x, 'fuelRate'), ltft: readingOf(x, 'ltft'),
    trip: tripOf(x, tank), warn: Array.from(new Set(x.events.map((e) => e.sensor))),
  })));
  const val = (r: ReturnType<typeof readingOf>, id: SensorId) => (r.kind === 'live' || r.kind === 'stale' ? formatValue(id, r.v) : r.kind === 'unsupported' ? 'sem' : '—');
  const w = (id: string) => s.warn.includes(id);
  const moving = s.kml.kind === 'live' && s.kml.v > 0;
  const cells = [
    <Cell key="c" id="coolant" label="Arrefecimento" value={val(s.coolant, 'coolant')} unit="°C" warn={w('coolant')} />,
    <Cell key="l" id="load" label="Carga do motor" value={val(s.load, 'load')} unit="%" />,
    <Cell key="v" id="voltage" label="Bateria" value={val(s.voltage, 'voltage')} unit="V" sub={s.voltage.kind === 'live' ? (s.voltage.v >= 13 ? 'carregando' : 'abaixo da carga') : undefined} warn={w('voltage')} />,
    <Cell key="f" id="fuel" label="Combustível" value={val(s.fuel, 'fuel')} unit="%" sub={s.trip.rangeKm !== null ? `≈ ${Math.round(s.trip.rangeKm)} km de autonomia` : undefined} warn={w('fuel')} />,
    <Cell key="k" id={moving ? 'kml' : 'fuelRate'} label={moving ? 'Consumo agora' : 'Consumo parado'} value={moving ? val(s.kml, 'kml') : val(s.fuelRate, 'fuelRate')} unit={moving ? 'km/l' : 'L/h'} sub={s.trip.avgKml ? `média ${s.trip.avgKml.toFixed(1).replace('.', ',')} km/l` : undefined} />,
    <Cell key="t" id="ltft" label="Mistura (longo)" value={val(s.ltft, 'ltft')} unit="%" warn={w('ltft')} />,
  ];
  return (
    <Glass radius={22} tint={color.lamp} style={{ padding: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((c, i) => <View key={i} style={{ width: `${100 / columns}%` }}>{c}</View>)}
      </View>
    </Glass>
  );
}

/** Modo condução: números enormes, um aviso por vez, sem conversa. */
export function DriveMode({ onExit }: { onExit: () => void }) {
  const tank = useProfile((p) => vehicleTitle(p).tankL);
  const mech = useProfile((p) => p.mechanic.name);
  const json = useSession((x) => JSON.stringify({
    speed: readingOf(x, 'speed'), coolant: readingOf(x, 'coolant'), fuel: readingOf(x, 'fuel'), voltage: readingOf(x, 'voltage'),
    range: tripOf(x, tank).rangeKm, obs: observe(x), started: x.startedAtMs,
  }));
  const s = JSON.parse(json);
  const sp = s.speed as ReturnType<typeof readingOf>;
  const obs = s.obs as ReturnType<typeof observe>;
  const alert = obs && (obs.severity === 'atencao' || obs.severity === 'alerta') ? obs : null;
  const v = (r: ReturnType<typeof readingOf>, id: SensorId) => (r.kind === 'live' ? formatValue(id, r.v) : '—');
  return (
    <View style={styles.drive}>
      {alert && (
        <View style={[styles.driveAlert, { borderColor: alert.severity === 'alerta' ? color.red : color.amber }]} accessibilityLiveRegion="assertive">
          <Text style={[styles.driveAlertT, { color: alert.severity === 'alerta' ? color.red : color.amber }]}>{mech}: {alert.text}</Text>
        </View>
      )}
      <View style={{ alignItems: 'center' }}>
        <Text style={[styles.driveSpeed, tnum, sp.kind !== 'live' && { color: color.dim }]}>{sp.kind === 'live' ? formatValue('speed', sp.v) : '—'}</Text>
        <Text style={styles.driveUnit}>{sp.kind === 'stale' ? `sem sinal desde ${formatClock(clockOf({ startedAtMs: s.started }, sp.t))}` : 'km/h'}</Text>
      </View>
      <View style={{ width: '100%', maxWidth: 720 }}><RpmStrip /></View>
      <View style={styles.driveRow}>
        {([['Arrefecimento', `${v(s.coolant, 'coolant')} °C`], ['Combustível', `${v(s.fuel, 'fuel')} %${s.range ? ` · ${Math.round(s.range)} km` : ''}`], ['Bateria', `${v(s.voltage, 'voltage')} V`]] as [string, string][]).map(([k, val]) => (
          <View key={k} style={{ alignItems: 'center', flex: 1 }}>
            <Text style={styles.driveK}>{k}</Text>
            <Text style={[styles.driveV, tnum]}>{val}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={onExit} style={styles.driveExit} accessibilityRole="button">
        <Text style={styles.driveExitT}>Sair do modo condução</Text>
      </Pressable>
    </View>
  );
}

export function openDriveMode() { uiStore.set({ driveMode: true }); }

const styles = StyleSheet.create({
  panelT: { fontFamily: display.bold, fontSize: 19, color: color.text, paddingTop: 4, paddingBottom: 6 },
  hRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 4 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  hDot: { width: 9, height: 9, borderRadius: 5 },
  hL: { fontFamily: font.medium, fontSize: 14, color: color.text },
  hD: { fontFamily: font.regular, fontSize: 12, color: color.dim },
  trip: { flexDirection: 'row', gap: 22 },
  tripItem: { gap: 1 },
  tripK: { fontFamily: font.regular, fontSize: 11.5, color: color.dim },
  tripV: { fontFamily: display.bold, fontSize: 19, color: color.text },
  cell: { paddingHorizontal: 12, paddingVertical: 9, minHeight: 64 },
  cellL: { fontFamily: font.medium, fontSize: 12.5, color: color.silver },
  cellV: { fontFamily: display.bold, fontSize: 27, color: color.text, lineHeight: 30 },
  cellU: { fontFamily: font.medium, fontSize: 13, color: color.silver },
  cellS: { fontFamily: font.regular, fontSize: 11.5, color: color.dim },
  drive: { flex: 1, backgroundColor: '#030405', alignItems: 'center', justifyContent: 'space-evenly', padding: 24 },
  driveAlert: { borderWidth: 2, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 18, maxWidth: 720, width: '100%' },
  driveAlertT: { fontFamily: font.semi, fontSize: 20, lineHeight: 28, textAlign: 'center' },
  driveSpeed: { fontFamily: display.bold, fontSize: 180, lineHeight: 180, color: color.text },
  driveUnit: { fontFamily: font.medium, fontSize: 22, color: color.silver },
  driveRow: { flexDirection: 'row', width: '100%', maxWidth: 820, gap: 12 },
  driveK: { fontFamily: font.medium, fontSize: 16, color: color.silver },
  driveV: { fontFamily: display.bold, fontSize: 40, color: color.text },
  driveExit: { minHeight: 60, paddingHorizontal: 32, borderRadius: 30, borderWidth: 1.5, borderColor: color.line, justifyContent: 'center' },
  driveExitT: { fontFamily: display.bold, fontSize: 22, color: color.text },
});
