import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SENSORS, formatClock } from '../domain/sensors';
import type { Observation } from '../mechanic/observe';
import { clockOf, useSession } from '../store/session';
import { useStore } from '../store/createStore';
import { ui, uiStore } from '../store/ui';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { color, display, font, tnum } from './theme';

/** Evidência de uma observação: o trecho exato, o sinal principal e os sinais que dão contexto. */
export function Evidence({ o }: { o: Observation }) {
  const cursorT = useStore(uiStore, (u) => u.cursorT);
  const range = useStore(uiStore, (u) => u.range);
  const started = useSession((s) => s.startedAtMs);
  const origin = useSession((s) => s.origin);
  const tone = o.severity === 'alerta' ? color.red : o.severity === 'atencao' ? color.amber : color.lamp;
  const onCursor = (t: number | null) => uiStore.set({ cursorT: t });

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <Pressable onPress={ui.back} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar para a garagem" hitSlop={8}>
          <Icon name="back" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Mecânico de bordo</Text>
          <Text style={[styles.sub, tnum]}>
            {range ? `${formatClock(clockOf({ startedAtMs: started }, range.from))} – ${formatClock(clockOf({ startedAtMs: started }, range.to))}` : 'Janela ao vivo'}
            {origin === 'simulado' ? ' · sessão simulada' : ''}
          </Text>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 16, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        <View style={styles.obs}>
          <View style={[styles.bar, { backgroundColor: tone }]} />
          <Text style={styles.obsT}>{o.text}</Text>
        </View>
        {!o.hasEvidence && <Text style={styles.note}>Ainda não há um trecho completo para analisar. O gráfico abaixo segue as leituras ao vivo.</Text>}
        <View>
          <Text style={styles.label}>{SENSORS[o.sensor].label}</Text>
          <Chart sensor={o.sensor} cursorT={cursorT} onCursor={onCursor} range={range} height={170} />
        </View>
        {o.companions.map((id) => (
          <View key={id}>
            <Text style={styles.label}>{SENSORS[id].label} no mesmo período</Text>
            <Chart sensor={id} cursorT={cursorT} onCursor={onCursor} range={range} height={86} compact />
          </View>
        ))}
        <Text style={styles.note}>Arraste em qualquer gráfico: o horário e as leituras andam juntos.</Text>
      </ScrollView>
      <Pressable
        onPress={() => uiStore.set({ chatOpen: true, messages: [] })}
        style={({ pressed }) => [styles.ask, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}
        accessibilityRole="button"
      >
        <Icon name="chat" color={color.void} size={20} />
        <Text style={styles.askT}>Perguntar sobre este trecho</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  title: { fontFamily: display.bold, fontSize: 24, color: color.text, letterSpacing: 0.2 },
  sub: { fontFamily: font.regular, fontSize: 12.5, color: color.silver },
  obs: { flexDirection: 'row', gap: 12 },
  bar: { width: 3, borderRadius: 2 },
  obsT: { flex: 1, fontFamily: font.medium, fontSize: 17, lineHeight: 24, color: color.text },
  label: { fontFamily: font.medium, fontSize: 13, color: color.silver, marginBottom: 4 },
  note: { fontFamily: font.regular, fontSize: 12.5, color: color.dim, lineHeight: 18 },
  ask: { minHeight: 50, borderRadius: 25, backgroundColor: color.text, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  askT: { fontFamily: font.semi, fontSize: 16, color: color.void },
});
