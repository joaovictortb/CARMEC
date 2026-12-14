import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SENSORS, SYSTEMS, formatValue, type SystemId } from '../domain/sensors';
import { readingOf, useSession } from '../store/session';
import { ui, uiStore } from '../store/ui';
import { useStore } from '../store/createStore';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { SensorValue } from './Value';
import { color, font, tnum } from './theme';

export function Panel({ system }: { system: SystemId }) {
  const def = SYSTEMS[system];
  const sensor = useStore(uiStore, (s) => s.sensor);
  const cursorT = useStore(uiStore, (s) => s.cursorT);
  const events = useSession((s) => s.events);
  const supported = useSession((s) => s.supported);
  const sd = SENSORS[sensor];
  const ev = events.filter((e) => e.sensor === sensor).at(-1);
  const hasChart = supported.includes(sensor);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <Pressable onPress={ui.back} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar para a garagem" hitSlop={8}>
          <Icon name="back" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{def.label}</Text>
          <Text style={styles.note}>{def.region} do carro · região ilustrativa, não a posição exata da peça</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
        {def.sensors.map((id) => {
          const on = id === sensor;
          const none = !supported.includes(id);
          return (
            <Pressable key={id} onPress={() => ui.setSensor(id)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[styles.chipT, on && { color: color.void }, none && !on && { color: color.dim }]}>{SENSORS[id].label}{none ? ' (sem dado)' : ''}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Text style={styles.plain}>{sd.plain}</Text>
        {!hasChart && <SensorValue id={sensor} size={52} />}
        {hasChart && <Chart sensor={sensor} cursorT={cursorT} onCursor={(t) => uiStore.set({ cursorT: t })} />}

        {ev && (
          <Pressable onPress={() => uiStore.set({ cursorT: ev.detectedT })} style={[styles.event, ev.severity === 'alerta' && { borderColor: color.red }]} accessibilityRole="button" accessibilityLabel="Ver o momento do aviso no gráfico">
            <View style={[styles.bar, { backgroundColor: ev.severity === 'alerta' ? color.red : color.amber }]} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.evT}>{ev.title}</Text>
              <Text style={[styles.evS, tnum]}>
                {formatValue(ev.sensor, ev.fromV)} → {formatValue(ev.sensor, ev.toV)} {SENSORS[ev.sensor].unit}. Toque para ver no gráfico.
              </Text>
              <Text style={styles.evC}>{ev.criterion}</Text>
            </View>
          </Pressable>
        )}
      </ScrollView>

      <Pressable
        onPress={() => uiStore.set({ chatOpen: true })}
        style={({ pressed }) => [styles.ask, pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] }]}
        accessibilityRole="button"
      >
        <Icon name="chat" color={color.void} size={20} />
        <Text style={styles.askT}>Perguntar ao CarMec</Text>
      </Pressable>
    </View>
  );
}

// Evita aviso de import não usado quando o sensor não tem leitura
void readingOf;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  title: { fontFamily: font.semi, fontSize: 22, color: color.text, letterSpacing: -0.4 },
  note: { fontFamily: font.regular, fontSize: 12, color: color.dim, marginTop: 1 },
  chips: { gap: 8, paddingBottom: 12 },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', borderWidth: 1, borderColor: color.line },
  chipOn: { backgroundColor: color.text, borderColor: color.text },
  chipT: { fontFamily: font.medium, fontSize: 14, color: color.silver },
  plain: { fontFamily: font.regular, fontSize: 14, color: color.silver, lineHeight: 20 },
  event: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: color.amber, backgroundColor: 'rgba(255,178,36,0.07)' },
  bar: { width: 3, borderRadius: 2 },
  evT: { fontFamily: font.semi, fontSize: 15, color: color.text },
  evS: { fontFamily: font.regular, fontSize: 13, color: color.silver, lineHeight: 18 },
  evC: { fontFamily: font.regular, fontSize: 12, color: color.dim, lineHeight: 17, marginTop: 2 },
  ask: { minHeight: 50, borderRadius: 25, backgroundColor: color.text, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  askT: { fontFamily: font.semi, fontSize: 16, color: color.void },
});
