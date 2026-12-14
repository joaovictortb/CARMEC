import { AlertList } from '../dashboard/AlertList';
import { Cluster } from '../dashboard/home/Cluster';
import { FuelPanel } from '../dashboard/home/FuelPanel';
import { HealthCard, ServiceCard, TripCard } from '../dashboard/home/HomeCards';
import { LiveStrip } from '../dashboard/home/LiveStrip';
import { MiniMap } from '../dashboard/home/MiniMap';
import { MusicPlayer } from '../dashboard/home/MusicPlayer';
import { SimulatorCard } from '../dashboard/home/SimulatorCard';
import { useLive } from '../dashboard/live';
import { Card, CardTitle, Cell, Grid, Pill, Page } from '../dashboard/primitives';
import { HudScope, useResponsive } from '../dashboard/theme';

/** Início: painel de instrumentos com o Fiesta 3D, telemetria ao vivo, navegação, manutenção, saúde, viagem, música e avisos. */
export default function Inicio() {
  const r = useResponsive();
  const { s, alerts } = useLive();
  const cols = r.mobile ? 1 : r.compact ? 2 : 3;
  const errors = alerts.filter((a) => a.tone === 'error').length;
  return (
    <Page>
      <Cluster />
      <HudScope>
        {r.mobile ? (
          <FuelPanel />
        ) : null}
        <LiveStrip />
        <SimulatorCard />
        <Grid cols={cols === 3 ? 2 : cols}>
          <Cell span={cols === 2 ? 2 : 1}>
            <MiniMap tripKm={s.engine.tripKm} now={s.lastUpdate} height={r.mobile ? 280 : 310} />
          </Cell>
          <ServiceCard />
        </Grid>
        <Grid cols={cols}>
          <HealthCard />
          <TripCard />
          <Cell span={cols === 2 ? 2 : 1}>
            <MusicPlayer />
          </Cell>
        </Grid>
        <Card>
          <CardTitle
            icon="⚠"
            title="Avisos do veículo"
            subtitle="Toque em um aviso para resolver"
            right={<Pill tone={errors ? 'error' : alerts.length ? 'warn' : 'ok'}>{alerts.length ? `${alerts.length} aviso(s)` : 'Tudo em dia'}</Pill>}
          />
          <AlertList alerts={alerts} />
        </Card>
      </HudScope>
    </Page>
  );
}
