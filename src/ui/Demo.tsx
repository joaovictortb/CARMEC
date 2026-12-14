import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SCENARIO_LIST, SCENARIOS } from '../sim/scenarios';
import { simulator } from '../sim/simulator';
import { useSession } from '../store/session';
import { uiStore } from '../store/ui';
import { PAINT_COLORS } from '../domain/catalog';
import { profile, useProfile } from '../store/profile';
import { useState } from 'react';
import { Icon } from './Icon';
import { color, font } from './theme';

/** Controles de demonstração: trocar cenário, reiniciar, pular até a ocorrência, derrubar o sinal. */
export function Demo() {
  const scenario = useSession((s) => s.scenario);
  const down = useSession((s) => s.linkForcedDown);
  const [rate, setRate] = useState(simulator.getRate());
  const sc = SCENARIOS[scenario];
  const paint = useProfile((p) => p.vehicle.paint);
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.head}>
        <Text style={styles.title}>Controles da simulação</Text>
        <Pressable onPress={() => uiStore.set({ demoOpen: false })} accessibilityRole="button" accessibilityLabel="Fechar" style={styles.x} hitSlop={8}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <Text style={styles.sub}>Cada cenário gera sempre os mesmos valores, então o mesmo alerta aparece no mesmo instante.</Text>
      <View style={{ gap: 8 }}>
        {SCENARIO_LIST.map((s) => {
          const on = s.id === scenario;
          return (
            <Pressable key={s.id} onPress={() => { uiStore.set({ messages: [], cursorT: null }); simulator.start(s.id); }} style={[styles.row, on && styles.rowOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[styles.rowT, on && { color: color.void }]}>{s.label}</Text>
              <Text style={[styles.rowS, on && { color: '#2a2f38' }]}>{s.summary}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.actions}>
        {sc.jumpTo !== undefined && (
          <Pressable style={styles.btn} onPress={() => simulator.advanceTo(sc.jumpTo!)} accessibilityRole="button">
            <Text style={styles.btnT}>Avançar até a ocorrência</Text>
          </Pressable>
        )}
        <Pressable style={styles.btn} onPress={() => simulator.toggleLink()} accessibilityRole="button">
          <Text style={styles.btnT}>{down ? 'Restaurar sinal' : 'Derrubar sinal'}</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => { uiStore.set({ messages: [], cursorT: null }); simulator.restart(); }} accessibilityRole="button">
          <Text style={styles.btnT}>Reiniciar cenário</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => { const r = rate === 1 ? 4 : 1; simulator.setRate(r); setRate(r); }} accessibilityRole="button">
          <Text style={styles.btnT}>Ritmo ×{rate === 1 ? 4 : 1}</Text>
        </Pressable>
      </View>
      <Text style={styles.sub}>Pintura do Fiesta</Text>
      <View style={styles.actions}>
        {PAINT_COLORS.map((p) => (
          <Pressable key={p.id} onPress={() => profile.setVehicle({ paint: p.hex, paintLabel: p.label })} style={[styles.swatch, paint === p.hex && styles.swatchOn]} accessibilityRole="button" accessibilityLabel={`Pintura ${p.label}`} accessibilityState={{ selected: paint === p.hex }}>
            <View style={[styles.chip, { backgroundColor: p.hex }]} />
            <Text style={styles.btnT}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.semi, fontSize: 20, color: color.text },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: font.regular, fontSize: 13.5, color: color.silver, lineHeight: 19 },
  row: { padding: 12, borderRadius: 14, borderWidth: 1, borderColor: color.line, gap: 2 },
  rowOn: { backgroundColor: color.text, borderColor: color.text },
  rowT: { fontFamily: font.semi, fontSize: 15, color: color.text },
  rowS: { fontFamily: font.regular, fontSize: 13, color: color.dim, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center' },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: color.line },
  swatchOn: { borderColor: color.text },
  chip: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  btnT: { fontFamily: font.medium, fontSize: 14, color: color.text },
});
