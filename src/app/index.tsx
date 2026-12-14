import { View } from 'react-native';
import { AlertList } from '../dashboard/AlertList';
import { FuelPanel, Hero } from '../dashboard/home/Hero';
import { HealthCard, ServiceCard, TireCard, TripCard } from '../dashboard/home/HomeCards';
import { LiveStrip } from '../dashboard/home/LiveStrip';
import { MiniMap } from '../dashboard/home/MiniMap';
import { MusicPlayer } from '../dashboard/home/MusicPlayer';
import { useLive } from '../dashboard/live';
import { Card, CardTitle, Cell, Grid, Pill, Page } from '../dashboard/primitives';
import { useResponsive } from '../dashboard/theme';

/** Início: destaque com o Fiesta 3D, telemetria ao vivo, navegação, manutenção, saúde, viagem, música e avisos. */
export default function Inicio() {
  const r = useResponsive();
  const { s, alerts } = useLive();
  const cols = r.mobile ? 1 : r.compact ? 2 : 3;
  const errors = alerts.filter((a) => a.tone === 'error').length;
  return (
    <Page>
      <Hero />
      {r.mobile ? (
        <View style={{ marginBottom: 16 }}>
          <FuelPanel inline />
        </View>
      ) : null}
      <LiveStrip />
      <Grid cols={cols} weights={cols === 3 ? [1.3, 1, 1] : undefined} gap={16}>
        <Cell span={cols === 2 ? 2 : 1}>
          <MiniMap tripKm={s.engine.tripKm} now={s.lastUpdate} height={r.mobile ? 280 : 310} />
        </Cell>
        <ServiceCard />
        <TireCard />
      </Grid>
      <Grid cols={cols} gap={16} style={{ marginTop: 16 }}>
        <HealthCard />
        <TripCard />
        <Cell span={cols === 2 ? 2 : 1}>
          <MusicPlayer />
        </Cell>
      </Grid>
      <Card style={{ marginTop: 16 }}>
        <CardTitle
          icon="⚠"
          title="Avisos do veículo"
          subtitle="Toque em um aviso para resolver"
          right={<Pill tone={errors ? 'error' : alerts.length ? 'warn' : 'ok'}>{alerts.length ? `${alerts.length} aviso(s)` : 'Tudo em dia'}</Pill>}
        />
        <AlertList alerts={alerts} />
      </Card>
    </Page>
  );
}
