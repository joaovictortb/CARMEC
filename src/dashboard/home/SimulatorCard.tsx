import { Pressable, View } from 'react-native';
import { DRIVING_MODES, FAULTS } from '../../obd/simulation';
import { obd, useObd } from '../../obd/store';
import { Btn, Card, CardTitle, Muted, Pill, T } from '../primitives';
import { useTheme } from '../theme';

/** Botão de escolha: ativo com o destaque do tema. */
function Chip({ label, on, onPress, hint }: { label: string; on: boolean; onPress: () => void; hint?: string }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={hint ? `${label}: ${hint}` : label}
      style={({ pressed }) => ({
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? c.accent : c.line,
        backgroundColor: on ? c.accent : c.btn,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <T style={{ fontSize: 13, fontWeight: '700', color: on ? c.onAccent : c.text }}>{label}</T>
    </Pressable>
  );
}

/** Botões para simular o dia a dia do carro: condução e problemas. Afeta o painel, os avisos e as notas. */
export function SimulatorCard() {
  const driving = useObd((s) => s.driving);
  const faults = useObd((s) => s.faults);
  const link = useObd((s) => s.link);
  const active = faults.length + (driving === 'auto' ? 0 : 1);

  return (
    <Card>
      <CardTitle
        icon="⚙"
        title="Simular situações"
        subtitle="Testa o painel, os avisos e as notas sem sair de casa"
        right={<Pill tone={active ? 'warn' : 'neutral'}>{link === 'connected' ? (active ? `${active} ativa(s)` : 'Normal') : 'OBD desconectado'}</Pill>}
      />
      <View style={{ gap: 14, marginTop: 14 }}>
        <View style={{ gap: 8 }}>
          <Muted style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>CONDUÇÃO</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DRIVING_MODES.map((m) => (
              <Chip key={m.id} label={m.label} on={driving === m.id} onPress={() => obd.setDriving(m.id)} />
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Muted style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>PROBLEMAS</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FAULTS.map((f) => (
              <Chip key={f.id} label={f.label} hint={f.detail} on={faults.includes(f.id)} onPress={() => obd.toggleFault(f.id)} />
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <Muted style={{ fontSize: 12, flexShrink: 1 }}>{faults.length ? `Falhas ativas: ${faults.length}` : 'Nenhuma falha simulada'}</Muted>
          <Btn label="Voltar ao normal" onPress={() => { obd.setDriving('auto'); faults.forEach((f) => obd.toggleFault(f)); }} />
        </View>
      </View>
    </Card>
  );
}
