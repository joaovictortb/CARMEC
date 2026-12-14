import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { color } from './theme';

interface Props {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** floating: vidro de verdade sobre o carro. stable: superfície mais firme para gráfico e conversa. */
  variant?: 'floating' | 'stable';
  /** Cor da pintura que atravessa o vidro. */
  tint?: string;
}

/**
 * Liquid Glass: desfoque do que está atrás, borda de luz vinda do canto superior
 * esquerdo, luz da pintura difusa dentro do vidro e sombra de profundidade.
 * Em aparelhos sem blur o desfoque some e sobra a tinta mais firme, com a mesma borda.
 */
export function Glass({ children, style, radius = 28, variant = 'floating', tint = color.paint }: Props) {
  const stable = variant === 'stable';
  return (
    <View
      style={[
        styles.shadow,
        {
          borderRadius: radius,
          borderWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.55)',
          borderLeftColor: 'rgba(255,255,255,0.34)',
          borderRightColor: 'rgba(255,255,255,0.10)',
          borderBottomColor: 'rgba(255,255,255,0.16)',
        },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius - 1, overflow: 'hidden' }]} pointerEvents="none">
        <BlurView intensity={stable ? 80 : 42} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: stable ? 'rgba(13,15,20,0.84)' : 'rgba(18,21,27,0.38)' }]} />
        <LinearGradient
          colors={[hexA(tint, stable ? 0.1 : 0.22), 'transparent']}
          start={{ x: 0, y: 1 }} end={{ x: 0.9, y: 0.1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.13)', 'rgba(255,255,255,0)']}
          start={{ x: 0.1, y: 0 }} end={{ x: 0.45, y: 0.55 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      {children}
    </View>
  );
}

export function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const styles = StyleSheet.create({
  shadow: Platform.select({
    web: { boxShadow: '0 18px 50px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.4)' } as ViewStyle,
    default: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  }) as ViewStyle,
});
