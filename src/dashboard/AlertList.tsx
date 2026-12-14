import { Pressable, View } from 'react-native';
import type { VehicleAlert } from '../obd/insights';
import { Muted, T, toneColor } from './primitives';
import { go } from './Shell';
import { useTheme } from './theme';

const ICON: Record<VehicleAlert['source'], string> = { Manutenção: '🔧', 'Código de falha': '∿', Sensor: '🌡', Conexão: 'ᛒ' };

/** Lista de avisos; cada item leva à página onde o aviso é resolvido. */
export function AlertList({ alerts, limit }: { alerts: VehicleAlert[]; limit?: number }) {
  const c = useTheme();
  const shown = limit ? alerts.slice(0, limit) : alerts;
  if (!shown.length) return <Muted style={{ marginTop: 12 }}>Nenhum aviso no momento. Manutenção em dia e nenhum código de falha.</Muted>;
  return (
    <View style={{ marginTop: 8 }}>
      {shown.map((a, i) => {
        const color = toneColor(c, a.tone);
        const soft = a.tone === 'error' ? c.redSoft : a.tone === 'warn' ? c.yellowSoft : c.greenSoft;
        return (
          <Pressable
            key={a.id}
            onPress={() => go(a.page)}
            accessibilityRole="button"
            accessibilityLabel={`${a.title}. ${a.detail}`}
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, borderBottomWidth: i === shown.length - 1 ? 0 : 1, borderBottomColor: c.line },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
              <T style={{ color, fontSize: 16 }}>{ICON[a.source]}</T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontWeight: '700' }}>{a.title}</T>
              <Muted style={{ fontSize: 13, marginTop: 3 }}>{a.detail}</Muted>
            </View>
            <T style={{ color: c.muted, fontSize: 18 }}>→</T>
          </Pressable>
        );
      })}
    </View>
  );
}
