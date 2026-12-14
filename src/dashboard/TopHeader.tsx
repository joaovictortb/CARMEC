import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmt } from '../obd/pids';
import { useObd } from '../obd/store';
import { BrandLogo } from './BrandLogo';
import { Muted, T } from './primitives';
import { linkColor } from './Shell';
import { setThemePref, useResponsive, useTheme } from './theme';

function now() {
  const d = new Date();
  return {
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    date: d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, ''),
  };
}

/** Relógio, data, estado do adaptador e troca de tema (`header.top` do HTML). Atualiza a cada 30 s. */
export function TopHeader() {
  const c = useTheme();
  const { mobile } = useResponsive();
  const insets = useSafeAreaInsets();
  const [clock, setClock] = useState(now);
  const link = useObd((s) => s.link);
  const fuel = useObd((s) => s.values?.fuelLevel ?? null);
  useEffect(() => {
    const t = setInterval(() => setClock(now()), 30000);
    return () => clearInterval(t);
  }, []);
  const lc = linkColor(c, link);
  const nextMode = c.mode === 'dark' ? 'light' : 'dark';
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingTop: insets.top, gap: 12 }}>
      {mobile ? (
        <BrandLogo size={18} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
          <T style={{ fontSize: 26, fontWeight: '800' }}>{clock.time}</T>
          <Muted>{clock.date.charAt(0).toUpperCase() + clock.date.slice(1)}</Muted>
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.btn }}
          accessible
          accessibilityLabel={`Adaptador ${link === 'connected' ? 'conectado' : link === 'connecting' ? 'conectando' : 'desconectado'}. Combustível ${fuel === null ? 'sem leitura' : `${fmt(fuel)}%`}`}
        >
          <T style={{ color: lc, fontSize: 13 }}>ᛒ</T>
          <T style={{ fontSize: 13 }}>⛽ {fuel === null ? '--' : `${fmt(fuel)}%`}</T>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lc }} />
          {mobile ? <T style={{ fontSize: 13, fontWeight: '700' }}>{clock.time}</T> : null}
        </View>
        <Pressable
          onPress={() => setThemePref(nextMode)}
          accessibilityRole="button"
          accessibilityLabel={c.mode === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
          style={({ pressed }) => ({
            width: 36,
            height: 36,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.btn,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <T style={{ fontSize: 15 }}>{c.mode === 'dark' ? '☀' : '☾'}</T>
        </Pressable>
      </View>
    </View>
  );
}
