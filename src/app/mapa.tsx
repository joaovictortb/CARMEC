import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LiveMap } from '../dashboard/home/cluster/LiveMap';
import { clusterColors } from '../dashboard/home/cluster/shared';
import { useLive } from '../dashboard/live';
import { SIDEBAR_W, useResponsive, useTheme } from '../dashboard/theme';

/** Barra inferior do celular (altura fixa do Shell). */
const BOTTOM_BAR_H = 70;

/**
 * Mapa de navegação em tela inteira: ocupa a janela toda, e o menu lateral (ou a barra do celular)
 * fica por cima. Os avisos do mapa recuam para não ficarem sob o menu.
 */
export default function Mapa() {
  const c = useTheme();
  const r = useResponsive();
  const { s } = useLive();
  const { width, height } = useWindowDimensions();
  const k = clusterColors(c.mode === 'dark');

  return (
    <View style={StyleSheet.absoluteFill}>
      <LiveMap
        k={k}
        dark={c.mode === 'dark'}
        width={width}
        height={height}
        now={s.lastUpdate}
        variant="full"
        insetLeft={r.mobile ? 0 : SIDEBAR_W}
        insetBottom={r.mobile ? BOTTOM_BAR_H : 0}
      />
    </View>
  );
}
