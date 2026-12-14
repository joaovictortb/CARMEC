import { View } from 'react-native';
import { useLive } from '../dashboard/live';
import { Btn, Card, Cell, Grid, Heading, Metric, Muted, Page, Status, T, Table, toneColor } from '../dashboard/primitives';
import { actions } from '../dashboard/store';
import { useResponsive, useTheme } from '../dashboard/theme';
import { dtcInfo } from '../domain/dtc';
import type { Tone } from '../mock/dashboard';
import { fmt, formatPid, PIDS, type PidKey } from '../obd/pids';
import type { ReadinessStatus } from '../obd/store';
import { FIESTA } from '../obd/vehicle';

const READY: Record<ReadinessStatus, { label: string; tone: Tone | null }> = {
  completo: { label: 'Pronto', tone: 'ok' },
  incompleto: { label: 'Incompleto', tone: 'warn' },
  nao_suportado: { label: 'Não suportado', tone: null },
};

export default function Diagnostico() {
  const c = useTheme();
  const r = useResponsive();
  const { s } = useLive();
  const v = s.values;
  const confirmed = s.dtcs.filter((d) => d.state === 'confirmado').length;
  const pending = s.dtcs.length - confirmed;
  const codesTone: Tone = confirmed ? 'error' : pending ? 'warn' : 'ok';
  const voltTone: Tone = v && v.moduleVoltage < 12.6 ? 'warn' : 'ok';
  const tempTone: Tone = v && v.coolant >= 105 ? 'error' : 'ok';
  const when = s.lastUpdate && s.link === 'connected' ? 'Agora' : s.lastUpdate ? new Date(s.lastUpdate).toLocaleTimeString('pt-BR') : '--';
  const label = (t: Tone) => (t === 'ok' ? 'Normal' : t === 'warn' ? 'Atenção' : 'Falha');
  const ready = s.readiness.filter((x) => x.status === 'completo').length;
  const supported = s.readiness.filter((x) => x.status !== 'nao_suportado').length;
  const freeze = s.dtcs.find((d) => d.freeze);

  const systems: { name: string; tone: Tone; detail: string }[] = [
    { name: 'Motor e injeção', tone: confirmed ? 'error' : 'ok', detail: v ? `${fmt(v.rpm)} RPM · carga ${fmt(v.load)}%` : '--' },
    { name: 'Sistema elétrico', tone: voltTone, detail: v ? formatPid('moduleVoltage', v.moduleVoltage) : '--' },
    { name: 'Temperatura', tone: tempTone, detail: v ? formatPid('coolant', v.coolant) : '--' },
    { name: 'Emissões (EVAP, sondas)', tone: pending ? 'warn' : 'ok', detail: pending ? `${pending} código pendente` : 'Sem códigos' },
    { name: 'Pressão dos pneus', tone: 'ok', detail: `${FIESTA.tirePsi} PSI (calibragem registrada)` },
  ];

  return (
    <Page>
      <Heading eyebrow="SAÚDE DO VEÍCULO" title="Diagnóstico" subtitle="Leitura dos módulos do veículo pelo adaptador OBD-II" />
      <Grid cols={r.mobile ? 1 : 3}>
        <Metric label="Códigos de falha" value={String(s.dtcs.length)} note={<Status tone={codesTone}>{confirmed ? `${confirmed} ativo(s)` : pending ? `${pending} pendente` : 'Normal'}</Status>} />
        <Metric label="Tensão do sistema" value={v ? `${fmt(v.moduleVoltage, 1)} V` : '--'} note={<Status tone={voltTone}>{label(voltTone)}</Status>} />
        <Metric label="Temperatura" value={v ? `${fmt(v.coolant)} °C` : '--'} note={<Status tone={tempTone}>{label(tempTone)}</Status>} />
        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Verificações do sistema</T>
            <Table
              headers={['Sistema', 'Estado', 'Detalhe', 'Última leitura']}
              flex={[1.2, 0.8, 1.4, 0.8]}
              rows={systems.map((x) => [x.name, <Status key="s" tone={x.tone}>{label(x.tone)}</Status>, x.detail, when])}
            />
            <Btn variant="red" label={s.scanning ? '↻ Analisando…' : '↻ Executar análise'} onPress={actions.runScan} style={{ marginTop: 15 }} />
          </Card>
        </Cell>
        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Códigos de falha (DTC)</T>
            <Muted style={{ fontSize: 13, marginTop: 4 }}>Modos 03 (confirmados) e 07 (pendentes)</Muted>
            {s.dtcs.length ? (
              <Table
                headers={['Código', 'Descrição', 'Hipóteses', 'Estado']}
                flex={[0.6, 1.4, 1.8, 0.7]}
                rows={s.dtcs.map((d) => {
                  const info = dtcInfo(d.code);
                  return [
                    <T key="c" style={{ fontFamily: 'monospace', fontWeight: '800' }}>
                      {d.code}
                    </T>,
                    info.title,
                    info.hypotheses.join(', '),
                    <Status key="s" tone={d.state === 'confirmado' ? 'error' : 'warn'}>
                      {d.state === 'confirmado' ? 'Confirmado' : 'Pendente'}
                    </Status>,
                  ];
                })}
              />
            ) : (
              <Muted style={{ marginVertical: 18 }}>Nenhum código de falha registrado pela central.</Muted>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 15, flexWrap: 'wrap' }}>
              <Btn label="Apagar códigos (modo 04)" onPress={actions.clearCodes} />
              <Muted style={{ fontSize: 13, flexShrink: 1 }}>Também zera a prontidão dos monitores. Só apague depois de corrigir a causa.</Muted>
            </View>
          </Card>
        </Cell>
      </Grid>

      <Grid cols={r.mobile ? 1 : 2} style={{ marginTop: 15 }}>
        <Card>
          <T style={{ fontWeight: '700' }}>
            Prontidão dos monitores <T style={{ color: c.muted }}>{`${ready}/${supported}`}</T>
          </T>
          <Table
            headers={['Monitor', 'Estado']}
            rows={s.readiness.map((m) => {
              const st = READY[m.status];
              return [m.label, <T key="s" style={{ color: st.tone ? toneColor(c, st.tone) : c.muted }}>{st.label}</T>];
            })}
          />
        </Card>
        <Card>
          <T style={{ fontWeight: '700' }}>Dados congelados (freeze frame)</T>
          <Muted style={{ fontSize: 13, marginTop: 4 }}>{freeze ? `Modo 02 · condições no momento do ${freeze.code}` : 'Modo 02 · sem código registrado'}</Muted>
          <Table
            headers={['Parâmetro', 'Valor']}
            rows={[
              ...(freeze?.freeze ? (Object.keys(freeze.freeze) as PidKey[]).map((k) => [PIDS[k].label, formatPid(k, freeze.freeze![k]!)]) : []),
              ['Distância desde a limpeza dos códigos', v ? `${fmt(v.distanceCleared)} km` : '--'],
              ['Aquecimentos desde a limpeza', v ? fmt(v.warmups) : '--'],
            ]}
          />
        </Card>
      </Grid>
    </Page>
  );
}
