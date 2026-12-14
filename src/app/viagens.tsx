import { useLive } from '../dashboard/live';
import { Btn, Card, Cell, Grid, Heading, Metric, Muted, Page, T, Table } from '../dashboard/primitives';
import { actions, useDashboard } from '../dashboard/store';
import { useResponsive } from '../dashboard/theme';
import { monthBase } from '../mock/dashboard';
import { fmt } from '../obd/pids';

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`;
}

export default function Viagens() {
  const r = useResponsive();
  const { s } = useLive();
  const trips = useDashboard((x) => x.trips);
  const sessionTrips = trips.filter((t) => !t.id.startsWith('seed-'));
  const liveKm = s.engine.tripKm;
  const liveMin = s.engine.tripSeconds / 60;
  const km = monthBase.km + sessionTrips.reduce((a, t) => a + t.km, 0) + liveKm;
  const minutes = monthBase.minutes + sessionTrips.reduce((a, t) => a + t.minutes, 0) + liveMin;
  const count = monthBase.trips + sessionTrips.length + (liveKm >= 0.05 ? 1 : 0);
  const tripKml = s.engine.tripFuelL > 0.05 ? s.engine.tripKm / s.engine.tripFuelL : null;

  return (
    <Page>
      <Heading eyebrow="SEUS TRAJETOS" title="Viagens" subtitle="Resumo de deslocamentos e consumo" />
      <Grid cols={r.mobile ? 1 : 3}>
        <Metric label="Distância no mês" value={`${fmt(km)} km`} note={`${count} trajetos`} />
        <Metric label="Tempo em viagem" value={duration(minutes)} note="Tempo total registrado" />
        <Metric label="Consumo médio" value={`${fmt(tripKml ?? monthBase.kml, 1)} km/L`} note={tripKml ? 'Viagem atual (estimado pelo fluxo de ar)' : 'Estimativa do período'} />

        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Viagem atual</T>
            <Muted style={{ fontSize: 13, marginTop: 4 }}>Computador de bordo calculado a partir da velocidade e do fluxo de ar (OBD)</Muted>
            <Table
              headers={['Distância', 'Tempo', 'Vel. máxima', 'Combustível', 'Consumo']}
              rows={[
                [
                  `${fmt(liveKm, 2)} km`,
                  duration(liveMin),
                  `${fmt(s.engine.maxSpeed)} km/h`,
                  `${fmt(s.engine.tripFuelL, 2)} L`,
                  tripKml ? `${fmt(tripKml, 1)} km/L` : '--',
                ],
              ]}
            />
          </Card>
        </Cell>

        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Viagens recentes</T>
            <Table
              headers={['Origem → Destino', 'Data', 'Distância', 'Duração']}
              rows={trips.map((t) => [t.route, t.date, `${fmt(t.km, 1)} km`, duration(t.minutes)])}
            />
            <Btn variant="red" label="＋ Nova viagem" onPress={actions.newTrip} style={{ marginTop: 15 }} />
          </Card>
        </Cell>
      </Grid>
    </Page>
  );
}
