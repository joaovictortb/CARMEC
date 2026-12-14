import { StyleSheet, Text, View } from 'react-native';
import { SENSORS, formatAgo, formatClock, formatValue, type SensorId } from '../domain/sensors';
import { clockOf, useSession, readingOf, type ReadingState } from '../store/session';
import { Icon } from './Icon';
import { color, font, tnum } from './theme';

/**
 * Um número, quatro situações visualmente distintas:
 *  - live: valor recebido agora (inclui zero real, marcado como leitura)
 *  - stale: último valor antes de a conexão cair, esmaecido e com horário
 *  - unsupported: o carro não informa; nunca vira zero
 *  - waiting: ainda sem leitura
 */
export function Value({ id, size = 56, startedAtMs, r }: { id: SensorId; size?: number; startedAtMs: number; r: ReadingState }) {
  const def = SENSORS[id];
  if (r.kind === 'unsupported') {
    return (
      <View style={styles.unsup}>
        <Icon name="slash" size={20} color={color.dim} />
        <View style={{ flex: 1 }}>
          <Text style={styles.unsupT}>O carro não informa este dado</Text>
          <Text style={styles.sub}>Sem leitura, sem estimativa. Isso não é zero.</Text>
        </View>
      </View>
    );
  }
  if (r.kind === 'waiting') {
    return <Text style={[styles.num, { fontSize: size, color: color.dim }]}>—<Text style={styles.sub}>  aguardando leitura</Text></Text>;
  }
  const stale = r.kind === 'stale';
  const isZero = r.v === 0;
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.num, tnum, { fontSize: size, color: stale ? color.dim : color.text }, stale && styles.struck]}>{formatValue(id, r.v)}</Text>
        <Text style={[styles.unit, { fontSize: Math.max(14, size * 0.3), color: stale ? color.dim : color.silver }]}>{def.unit}</Text>
      </View>
      {stale ? (
        <View style={styles.tag}>
          <Icon name="clock" size={14} color={color.amber} />
          <Text style={[styles.sub, { color: color.amber }]}>Última leitura às {formatClock(clockOf({ startedAtMs }, r.t))} · há {formatAgo(r.agoS)}. Estado atual desconhecido.</Text>
        </View>
      ) : (
        <Text style={styles.sub}>{isZero ? 'Zero recebido do carro agora' : `Recebido às ${formatClock(clockOf({ startedAtMs }, r.t))}`}</Text>
      )}
    </View>
  );
}

export function SensorValue({ id, size }: { id: SensorId; size?: number }) {
  const started = useSession((s) => s.startedAtMs);
  const r = useSession((s) => JSON.stringify(readingOf(s, id)));
  return <Value id={id} size={size} startedAtMs={started} r={JSON.parse(r)} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  num: { fontFamily: font.semi, color: color.text, letterSpacing: -1.5 },
  struck: { textDecorationLine: 'line-through', textDecorationColor: 'rgba(255,178,36,0.55)' },
  unit: { fontFamily: font.medium },
  sub: { fontFamily: font.regular, fontSize: 13, color: color.dim, lineHeight: 18 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  unsup: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: color.line },
  unsupT: { fontFamily: font.medium, fontSize: 15, color: color.silver },
});
