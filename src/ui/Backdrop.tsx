// Garagem 3D como fundo das telas de boas-vindas, cadastro e ajustes.
// É a mesma cena da home, em qualidade leve e sem interação de sistemas.

import { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FiestaScene, type Anchor, type AnchorId } from '../scene/FiestaScene';

export function Backdrop({ paint, wide, panelOpen = true, dim = 0.35 }: { paint: string; wide: boolean; panelOpen?: boolean; dim?: number }) {
  const anchors = useMemo(
    () => Object.fromEntries((['arrefecimento', 'eletrica', 'motor', 'combustivel', 'mecanico'] as AnchorId[]).map((id) => [id, { x: new Animated.Value(0), y: new Animated.Value(0), show: new Animated.Value(0) }])) as Record<AnchorId, Anchor>,
    [],
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      <FiestaScene
        focus="garage" wide={wide} hasPanel={panelOpen} paint={paint} quality={wide ? 'alta' : 'leve'} animate={false}
        anchors={anchors} mechanicSelected={false} onSelectSystem={() => {}} onMechanic={() => {}}
      />
      <LinearGradient pointerEvents="none" colors={[`rgba(5,6,8,${dim + 0.4})`, `rgba(5,6,8,${dim})`, `rgba(5,6,8,${dim + 0.3})`]} style={StyleSheet.absoluteFill} />
    </View>
  );
}
