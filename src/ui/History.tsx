import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SENSORS, formatAgo, formatClock, formatValue } from '../domain/sensors';
import { SCENARIOS } from '../sim/scenarios';
import { clockOf, linkOf, useSession } from '../store/session';
import { ui, uiStore } from '../store/ui';
import { color, display, font, tnum } from './theme';
import { TripLine } from './HomeHud';
import { dtcInfo } from '../domain/dtc';

/**
 * Histórico. Por enquanto só existe a sessão atual (sem persistência). Sessões
 * simuladas levam a marca "Simulação" e nunca se misturam com viagens reais.
 */
export function History() {
  const s = useSession((x) => x);
  if (s.phase === 'idle') return <Text style={styles.empty}>Nenhuma sessão ainda. Inicie uma simulação na garagem.</Text>;
  const link = linkOf(s);
  const km = s.series.trip.at(-1)?.v ?? 0;
  return (
    <ScrollView contentContainerStyle={{ gap: 18, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
      <View style={styles.session}>
        <View style={styles.row}>
          <Text style={styles.badge}>{s.origin === 'simulado' ? 'Simulação' : 'OBD'}</Text>
          <Text style={[styles.meta, tnum]}>Iniciada às {formatClock(s.startedAtMs)} · {formatAgo(s.simT)}</Text>
        </View>
        <Text style={styles.name}>{SCENARIOS[s.scenario].label}</Text>
        <Text style={[styles.meta, tnum]}>
          {formatValue('trip', km)} km percorridos · {s.events.length === 0 ? 'nenhuma ocorrência' : `${s.events.length} ocorrência${s.events.length > 1 ? 's' : ''}`} · {link === 'connected' ? 'em andamento' : link === 'lost' ? 'conexão perdida' : 'encerrada'}
        </Text>
      </View>
      <Text style={styles.h}>Computador de bordo</Text>
      <TripLine stacked />
      <Text style={styles.h}>Códigos de falha lidos</Text>
      {s.dtcs.length === 0 && <Text style={styles.empty}>Nenhum código informado pela central nesta sessão.</Text>}
      {s.dtcs.map((d) => (
        <View key={d.code} style={styles.ev}>
          <View style={[styles.dot, { backgroundColor: d.status === 'confirmado' ? color.red : color.amber }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.evT}>{d.code} · {dtcInfo(d.code).title}</Text>
            <Text style={[styles.meta, tnum]}>{d.status === 'confirmado' ? 'Confirmado' : 'Pendente'} · apareceu às {formatClock(clockOf(s, d.firstT))}</Text>
            <Text style={styles.crit}>{dtcInfo(d.code).plain}</Text>
          </View>
        </View>
      ))}
      <Text style={styles.h}>Ocorrências da sessão</Text>
      {s.events.length === 0 && <Text style={styles.empty}>Nenhuma regra disparou nesta sessão.</Text>}
      {s.events.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => { ui.select(SENSORS[e.sensor].system, e.sensor); uiStore.set({ cursorT: e.detectedT }); }}
          style={({ pressed }) => [styles.ev, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
        >
          <View style={[styles.dot, { backgroundColor: e.severity === 'alerta' ? color.red : color.amber }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.evT}>{e.title}</Text>
            <Text style={[styles.meta, tnum]}>
              {formatClock(clockOf(s, e.detectedT))} · {formatValue(e.sensor, e.fromV)} → {formatValue(e.sensor, e.toV)} {SENSORS[e.sensor].unit}
            </Text>
            <Text style={styles.crit}>{e.criterion}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.foot}>Viagens reais vão aparecer separadas das simuladas quando o adaptador OBD estiver conectado. O histórico ainda não é salvo entre aberturas do app.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  session: { gap: 6, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { fontFamily: font.semi, fontSize: 12, color: color.void, backgroundColor: color.lamp, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  name: { fontFamily: display.bold, fontSize: 26, color: color.text },
  meta: { fontFamily: font.regular, fontSize: 13, color: color.silver, lineHeight: 19 },
  h: { fontFamily: display.semi, fontSize: 20, color: color.text },
  ev: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  evT: { fontFamily: font.semi, fontSize: 15, color: color.text },
  crit: { fontFamily: font.regular, fontSize: 12, color: color.dim, marginTop: 2 },
  empty: { fontFamily: font.regular, fontSize: 14, color: color.dim },
  foot: { fontFamily: font.regular, fontSize: 12, color: color.dim, lineHeight: 18 },
});
