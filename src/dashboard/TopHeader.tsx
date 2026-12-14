import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from './BrandLogo';
import { T } from './primitives';
import { useResponsive } from './theme';

function now() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** Cabeçalho do celular: logo e horário. No desktop não há cabeçalho (o painel começa no topo). */
export function TopHeader() {
  const { mobile } = useResponsive();
  const insets = useSafeAreaInsets();
  const [time, setTime] = useState(now);
  useEffect(() => {
    const t = setInterval(() => setTime(now()), 30000);
    return () => clearInterval(t);
  }, []);
  if (!mobile) return null;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingTop: insets.top, gap: 12 }}>
      <BrandLogo size={18} />
      <T style={{ fontSize: 13, fontWeight: '700' }}>{time}</T>
    </View>
  );
}
