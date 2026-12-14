import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { LiveMap } from '../dashboard/home/cluster/LiveMap';
import { clusterColors } from '../dashboard/home/cluster/shared';
import { useLive } from '../dashboard/live';
import { Grid, Heading, Metric, Page } from '../dashboard/primitives';
import { useResponsive, useTheme } from '../dashboard/theme';
import { ROUTE_DESTINATION } from '../mock/route';
import { fmt } from '../obd/pids';

/** Mapa de navegação em tela cheia: mesmo mapa ao vivo do painel, com manobra, chegada e bússola. */
export default function Mapa() {
  const c = useTheme();
  const r = useResponsive();
  const { s, alerts } = useLive();
  const [width, setWidth] = useState(0);
  const height = r.mobile ? 460 : 620;
  const k = clusterColors(c.mode === 'dark');
  const speed = s.values?.speed ?? 0;
  const linked = s.link === 'connected';

  return (
    <Page>
      <Heading eyebrow="NAVEGAÇÃO" title="Mapa" subtitle={`Rota para ${ROUTE_DESTINATION}`} />
      <Grid cols={r.mobile ? 1 : 3}>
        <Metric label="Velocidade" value={linked ? `${fmt(speed)} km/h` : '--'} note={linked ? 'Ao vivo pelo OBD' : 'OBD desconectado'} />
        <Metric label="Distância da viagem" value={`${fmt(s.engine.tripKm, 1)} km`} note="Desde o início da sessão" />
        <Metric label="Avisos" value={String(alerts.length)} note={alerts.length ? 'Veja na home' : 'Nenhum aviso agora'} />
      </Grid>
      <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', height }}>
        {width > 0 ? <LiveMap k={k} dark={c.mode === 'dark'} width={width} height={height} now={s.lastUpdate} /> : null}
      </View>
    </Page>
  );
}
