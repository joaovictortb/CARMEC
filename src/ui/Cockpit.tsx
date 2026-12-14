import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SENSORS, formatAgo, formatValue, type SensorId } from '../domain/sensors';
import { readingOf, useSession } from '../store/session';
import { ui, uiStore } from '../store/ui';
import { Icon } from './Icon';
import { RpmStrip } from './Rpm';
import { Speedometer } from './Speedometer';
import { color, font, tnum } from './theme';

/** Ordem por importância para quem dirige: calor, combustível, depois o resto. */
const ROWS: SensorId[] = ['coolant', 'voltage', 'fuel', 'kml', 'fuelRate', 'load', 'throttle', 'maf', 'ltft', 'stft', 'iat', 'oilTemp', 'oilLevel', 'runtime', 'trip'];

/** Painel com todos os sinais ao vivo. Instrumentos grandes à esquerda, leituras com tendência à direita. */
export function Cockpit({ wide }: { wide: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <Pressable onPress={() => uiStore.set({ tab: 'garagem' })} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar para a garagem" hitSlop={8}>
          <Icon name="back" />
        </Pressable>
        <Text style={styles.title}>Telemetria</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[wide ? styles.wideBody : { gap: 18 }, { paddingBottom: 16 }]} showsVerticalScrollIndicator={false}>
        <View style={[wide ? { width: 340 } : null, { alignItems: 'center', gap: 18 }]}>
          <Speedometer size={wide ? 320 : 250} />
          <View style={{ alignSelf: 'stretch' }}><RpmStrip /></View>
        </View>
        <View style={wide ? { flex: 1 } : null}>
          {ROWS.map((id, i) => <Row key={id} id={id} first={i === 0} />)}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ id, first }: { id: SensorId; first: boolean }) {
  const def = SENSORS[id];
  const json = useSession((s) => JSON.stringify(readingOf(s, id)));
  const r = JSON.parse(json) as ReturnType<typeof readingOf>;
  const warn = useSession((s) => s.events.some((e) => e.sensor === id));
  const has = r.kind === 'live' || r.kind === 'stale';
  return (
    <Pressable
      onPress={() => ui.select(def.system, id)}
      style={({ pressed }) => [styles.row, !first && styles.rule, pressed && { opacity: 0.7 }]}
      accessibilityRole="button" accessibilityLabel={`${def.label}. Abrir detalhe`}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.label, warn && { color: color.amber }]} numberOfLines={1}>{def.label}</Text>
        <Text style={styles.note} numberOfLines={1}>
          {r.kind === 'unsupported' ? 'O carro não informa' : r.kind === 'stale' ? `Último valor, há ${formatAgo(r.agoS)}` : def.source === 'app' ? 'Calculado pelo app' : id === 'voltage' ? 'Tensão informada pela ECU' : 'Simulado como leitura OBD'}
        </Text>
      </View>
      <Spark id={id} warn={warn} />
      <Text style={[styles.val, tnum, !has && { color: color.dim }, r.kind === 'stale' && { color: color.dim }, warn && { color: color.amber }]}>
        {has ? formatValue(id, r.v) : '—'}<Text style={styles.unit}> {def.unit}</Text>
      </Text>
    </Pressable>
  );
}

/** Tendência dos últimos 90 s. Linha some onde faltou dado. */
function Spark({ id, warn }: { id: SensorId; warn: boolean }) {
  const pts = useSession((s) => s.series[id]);
  const simT = useSession((s) => s.simT);
  const W = 84, H = 26;
  const win = pts.filter((p) => p.t >= simT - 90);
  if (win.length < 2) return <View style={{ width: W, height: H }} />;
  const vs = win.map((p) => p.v);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const span = hi - lo || 1;
  const x = (t: number) => ((t - (simT - 90)) / 90) * W;
  const y = (v: number) => H - 3 - ((v - lo) / span) * (H - 6);
  let d = '';
  let prev: number | null = null;
  for (const p of win) {
    d += `${prev === null || p.t - prev > 3 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
    prev = p.t;
  }
  return (
    <Svg width={W} height={H} aria-hidden>
      <Path d={d} stroke={warn ? color.amber : color.silver} strokeOpacity={0.85} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  title: { fontFamily: 'BarlowCondensed_700Bold_Italic', fontSize: 28, color: color.text },
  wideBody: { flexDirection: 'row', gap: 40, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 8 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  label: { fontFamily: font.medium, fontSize: 15, color: color.text },
  note: { fontFamily: font.regular, fontSize: 12, color: color.dim, marginTop: 1 },
  val: { fontFamily: font.semi, fontSize: 22, color: color.text, minWidth: 96, textAlign: 'right', letterSpacing: -0.4 },
  unit: { fontFamily: font.medium, fontSize: 13, color: color.silver },
});
