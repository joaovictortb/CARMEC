import { View } from 'react-native';
import { useLive } from '../dashboard/live';
import { Btn, Card, Cell, Grid, Heading, Metric, Muted, Page, T, Table, toneColor } from '../dashboard/primitives';
import { actions, useDashboard } from '../dashboard/store';
import { useResponsive, useTheme } from '../dashboard/theme';
import type { Tone } from '../mock/dashboard';
import { maintenanceStates } from '../obd/insights';
import { formatDate } from '../obd/maintenance';
import { fmt } from '../obd/pids';

const TONE: Record<'overdue' | 'soon' | 'ok', Tone> = { overdue: 'error', soon: 'warn', ok: 'ok' };

export default function Manutencao() {
  const c = useTheme();
  const r = useResponsive();
  const { s } = useLive();
  const services = useDashboard((x) => x.services);
  const plan = maintenanceStates(s);
  const oil = plan.find((m) => m.item.id === 'oil')!;
  const oilKm = oil.kmLeft ?? 0;
  const revisionDays = oil.daysLeft ?? 0;
  const oilTone: Tone = oilKm <= 0 ? 'error' : oilKm <= 1500 ? 'warn' : 'ok';
  const revTone: Tone = revisionDays <= 0 ? 'error' : revisionDays <= 45 ? 'warn' : 'ok';

  return (
    <Page>
      <Heading eyebrow="CUIDADOS E REVISÕES" title="Manutenção" subtitle="Acompanhe os serviços e próximos cuidados" />
      <Grid cols={r.mobile ? 1 : 3}>
        <Metric
          label="Próxima troca de óleo"
          value={oilKm <= 0 ? 'Vencida' : `${fmt(oilKm)} km`}
          tone={oilTone === 'ok' ? undefined : oilTone}
          note={oilKm <= 0 ? `Passou ${fmt(-oilKm)} km do prazo · troque o óleo e o filtro` : 'Previsão da próxima revisão'}
        />
        <Metric
          label="Próxima revisão"
          value={revisionDays <= 0 ? 'Vencida' : `${fmt(revisionDays)} dias`}
          tone={revTone === 'ok' ? undefined : revTone}
          note={revisionDays <= 0 ? `Atrasada há ${fmt(-revisionDays)} dias · agende com a oficina` : 'Agende com antecedência'}
        />
        <Metric label="Serviços registrados" value={String(services.length)} note="Histórico do veículo" />

        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Histórico de manutenção</T>
            <Table
              headers={['Serviço', 'Data', 'Quilometragem', 'Status']}
              rows={services.map((x) => [x.service, x.date, `${fmt(x.km)} km`, <T key="s" style={{ color: toneColor(c, x.tone) }}>{x.status}</T>])}
            />
            <Btn variant="red" label="＋ Adicionar serviço" onPress={actions.addService} style={{ marginTop: 15 }} />
          </Card>
        </Cell>

        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Plano de manutenção</T>
            <Muted style={{ fontSize: 13, marginTop: 4 }}>
              {`Intervalos de referência do Fiesta 1.5 (confirme no manual) · hodômetro ${fmt(s.engine.odometerKm)} km`}
            </Muted>
            <Table
              headers={['Item', 'Intervalo', 'Último serviço', 'Situação', '']}
              flex={[1.4, 1.1, 1.1, 1, 0.7]}
              rows={plan.map((m) => [
                m.item.label,
                [m.item.everyKm ? `${fmt(m.item.everyKm)} km` : '', m.item.everyMonths ? `${m.item.everyMonths} meses` : ''].filter(Boolean).join(' ou '),
                `${formatDate(m.item.lastDate)}${m.item.lastKm ? ` · ${fmt(m.item.lastKm)} km` : ''}`,
                <T key="s" style={{ color: toneColor(c, TONE[m.status]) }}>
                  {m.status === 'ok' ? `Em dia · ${m.due}` : m.due}
                </T>,
                <View key="b">
                  <Btn label="Registrar" variant={m.status === 'ok' ? 'default' : 'red'} onPress={() => actions.markMaintenanceDone(m.item.id)} />
                </View>,
              ])}
            />
          </Card>
        </Cell>
      </Grid>
    </Page>
  );
}
