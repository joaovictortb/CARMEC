import { StyleSheet, View } from 'react-native';
import { LineChart } from '../dashboard/LineChart';
import { useLive } from '../dashboard/live';
import { Btn, Card, Cell, Grid, Heading, Metric, Muted, Page, T } from '../dashboard/primitives';
import { actions } from '../dashboard/store';
import { themed, useResponsive } from '../dashboard/theme';
import { monthBase } from '../mock/dashboard';
import { rangeKm, tripKml } from '../obd/insights';
import { fmt, formatPid, GROUP_LABEL, PIDS, type PidGroup, type PidKey } from '../obd/pids';

const GROUPS: PidGroup[] = ['motor', 'ar', 'combustivel', 'emissoes', 'eletrica', 'status', 'app'];

export default function Painel() {
  const st = useSt();
  const r = useResponsive();
  const { s } = useLive();
  const v = s.values;
  const cols = r.mobile ? 1 : 3;
  const tripAvg = tripKml(s);
  const kml = tripAvg ?? monthBase.kml;
  const range = rangeKm(s, kml);

  return (
    <Page>
      <Heading eyebrow="MONITORAMENTO EM TEMPO REAL" title="Painel do veículo" subtitle="Indicadores principais do seu New Fiesta" />
      <Grid cols={cols}>
        <Metric label="Combustível" value={v ? `${fmt(v.fuelLevel)}%` : '--'} note={range ? `Autonomia estimada: ${fmt(range)} km` : 'Sem leitura'} />
        <Metric
          label="Temperatura do motor"
          value={v ? `${fmt(v.coolant)} °C` : '--'}
          tone={v && v.coolant >= 105 ? 'error' : undefined}
          note={!v ? 'Sem leitura' : v.coolant >= 105 ? 'Acima da faixa normal' : v.coolant >= 97 ? 'Ventoinha ligada · faixa normal' : 'Faixa normal de operação'}
        />
        <Metric
          label="Bateria"
          value={v ? `${fmt(v.moduleVoltage, 1)} V` : '--'}
          tone={v && v.moduleVoltage < 12.6 ? 'warn' : undefined}
          note={!v ? 'Sem leitura' : v.moduleVoltage >= 13.4 ? 'Sistema de carga normal' : 'Tensão baixa'}
        />
        <Metric
          label="Velocidade"
          value={v ? `${fmt(v.speed)} km/h` : '--'}
          note={!v ? 'Sem leitura' : v.speed < 1 ? 'Veículo parado' : `${v.gear}ª marcha · ${fmt(v.rpm)} RPM`}
        />
        <Metric label="Odômetro" value={`${fmt(s.engine.odometerKm)} km`} note={s.lastUpdate ? 'Última leitura sincronizada' : 'Aguardando leitura'} />
        <Metric
          label="Consumo médio"
          value={`${fmt(kml, 1)} km/L`}
          note={tripAvg ? `Viagem atual · ${fmt(s.engine.tripKm, 1)} km` : 'Últimos 30 dias'}
        />
      </Grid>

      <Grid cols={r.mobile ? 1 : 2} style={{ marginTop: 15 }}>
        <Card>
          <T style={{ fontWeight: '700' }}>Rotação do motor</T>
          <Muted style={{ fontSize: 13, marginBottom: 8 }}>RPM · últimos 60 segundos</Muted>
          <LineChart values={s.rpmHistory} min={0} max={4000} leftLabel="RPM" />
        </Card>
        <Card>
          <T style={{ fontWeight: '700' }}>Temperatura do líquido</T>
          <Muted style={{ fontSize: 13, marginBottom: 8 }}>°C · ventoinha liga perto de 98 °C</Muted>
          <LineChart values={s.coolantHistory} min={70} max={110} leftLabel="Temperatura °C" />
        </Card>
      </Grid>

      <Card style={{ marginTop: 15 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <View>
            <T style={{ fontWeight: '700' }}>Todos os parâmetros OBD-II</T>
            <Muted style={{ fontSize: 13, marginTop: 4 }}>
              {`${Object.values(PIDS).filter((p) => p.code).length} PIDs do modo 01 a cada 0,5 s · ${fmt(s.packets)} pacotes recebidos`}
            </Muted>
          </View>
          <Btn label="↓ Exportar CSV" onPress={actions.exportCsv} />
        </View>
        <Grid cols={r.mobile ? 1 : r.compact ? 2 : 3} style={{ marginTop: 10 }}>
          {GROUPS.map((g) => {
            const keys = (Object.keys(PIDS) as PidKey[]).filter((k) => PIDS[k].group === g);
            return (
              <Cell key={g}>
                <View>
                  <T style={st.group}>{GROUP_LABEL[g].toUpperCase()}</T>
                  {keys.map((k) => (
                    <View key={k} style={st.pidRow}>
                      <T style={st.pidCode}>{PIDS[k].code || 'app'}</T>
                      <T style={st.pidLabel}>{PIDS[k].label}</T>
                      <T style={st.pidValue}>{v ? formatPid(k, v[k]) : '--'}</T>
                    </View>
                  ))}
                </View>
              </Cell>
            );
          })}
        </Grid>
        <Muted style={{ fontSize: 12, marginTop: 12 }}>
          Referência para o Fiesta 1.5 Sigma flex (CAN). No carro real, confirme os PIDs suportados com 0100/0120/0140. Nível e temperatura do óleo não
          fazem parte do OBD genérico deste motor.
        </Muted>
      </Card>
    </Page>
  );
}

const useSt = themed((c) =>
  StyleSheet.create({
  group: { fontSize: 11, letterSpacing: 1.4, color: c.green, marginTop: 10, marginBottom: 2 },
  pidRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line },
  pidCode: { fontFamily: 'monospace', fontSize: 10, color: c.muted, width: 40 },
  pidLabel: { fontSize: 13, flex: 1, color: c.soft },
  pidValue: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  }),
);
