import { View } from 'react-native';
import { useLive } from '../dashboard/live';
import { Btn, Card, Cell, Checkbox, Field, Grid, Heading, Muted, Page, Segmented, T } from '../dashboard/primitives';
import { linkColor } from '../dashboard/Shell';
import { actions, useDashboard } from '../dashboard/store';
import { setThemePref, useResponsive, useTheme, useThemePref, type ThemePref } from '../dashboard/theme';
import { FIESTA } from '../obd/vehicle';
import { account, useAccount } from '../store/account';
import { router } from 'expo-router';

export default function Configuracoes() {
  const r = useResponsive();
  const c = useTheme();
  const themePref = useThemePref();
  const { s } = useLive();
  const vehicle = useDashboard((x) => x.vehicle);
  const accountEmail = useAccount((x) => account.current()?.email ?? null);
  const toggles = useDashboard((x) => x.toggles);
  const linkText = s.link === 'connected' ? 'Conectado' : s.link === 'connecting' ? 'Conectando…' : 'Desconectado';
  const sync = s.lastUpdate ? (s.link === 'connected' ? 'agora' : new Date(s.lastUpdate).toLocaleTimeString('pt-BR')) : 'nunca';

  return (
    <Page>
      <Heading eyebrow="PREFERÊNCIAS" title="Configurações" subtitle="Personalize sua experiência no CarMec" />
      <Grid cols={r.mobile ? 1 : 3}>
        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Conta</T>
            <Muted style={{ marginTop: 6 }}>{accountEmail ?? 'Sem conta'}</Muted>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <Btn label="Trocar de carro" onPress={() => router.push('/escolher-carro')} />
              <Btn label="Sair da conta" variant="red" onPress={() => { account.signOut(); router.replace('/entrar'); }} />
            </View>
          </Card>
        </Cell>
        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Veículo cadastrado</T>
            <Grid cols={r.mobile ? 1 : 4} style={{ marginTop: 15 }}>
              <Field label="Marca" value={vehicle.make} onChangeText={(make) => actions.setVehicle({ make })} />
              <Field label="Modelo" value={vehicle.model} onChangeText={(model) => actions.setVehicle({ model })} />
              <Field label="Ano" value={vehicle.year} onChangeText={(year) => actions.setVehicle({ year: year.replace(/\D/g, '').slice(0, 4) })} />
              <Field label="Motorização" value={vehicle.engine} onChangeText={(engine) => actions.setVehicle({ engine })} />
            </Grid>
            <Btn variant="red" label="Salvar alterações" onPress={actions.saveSettings} />
          </Card>
        </Cell>

        <Card>
          <T>Conexão OBD</T>
          <T style={{ fontSize: 34, fontWeight: '800', marginVertical: 12, color: linkColor(c, s.link) }}>{linkText}</T>
          <Muted>Última sincronização: {sync}</Muted>
          <Muted style={{ fontSize: 13, marginTop: 6 }}>
            {FIESTA.adapter.chip} · {FIESTA.adapter.transport} · {s.link === 'connected' ? 'CAN 11 bit 500 kbaud' : 'protocolo automático'}
          </Muted>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <Btn label="Reconectar dispositivo" onPress={actions.reconnect} />
            <Btn label={toggles.conexao ? 'Desconectar' : 'Conectar'} onPress={() => actions.toggle('conexao')} />
          </View>
          <View style={{ marginTop: 12, gap: 2 }}>
            {s.log.slice(-4).map((l, i) => (
              <T key={`${l.at}-${i}`} style={{ fontFamily: 'monospace', fontSize: 11, color: '#7f8896' }} numberOfLines={1}>
                › {l.text}
              </T>
            ))}
          </View>
        </Card>

        <Card>
          <T>Notificações</T>
          <Checkbox label="Alertas de manutenção" checked={toggles.maintenanceAlerts} onPress={() => actions.toggle('maintenanceAlerts')} />
          <Checkbox label="Alertas de diagnóstico" checked={toggles.faultNotifications} onPress={() => actions.toggle('faultNotifications')} />
          <Checkbox label="Alertas de temperatura" checked={toggles.tempAlerts} onPress={() => actions.toggle('tempAlerts')} />
        </Card>

        <Card>
          <T>Leitura dos sensores</T>
          <Checkbox label="Atualização automática (0,5 s)" checked={toggles.autoUpdate} onPress={() => actions.toggle('autoUpdate')} />
          <Muted style={{ fontSize: 13 }}>
            Nesta versão os dados vêm de um simulador OBD-II do Fiesta 1.5. Não substituem inspeção profissional nem constituem diagnóstico mecânico real.
          </Muted>
        </Card>

        <Cell span={r.mobile ? 1 : 3}>
          <Card>
            <T style={{ fontWeight: '700' }}>Aparência</T>
            <Muted style={{ fontSize: 13, marginTop: 4, marginBottom: 14 }}>Tema do painel. “Sistema” acompanha o modo claro/escuro do aparelho.</Muted>
            <Segmented<ThemePref>
              value={themePref}
              onChange={setThemePref}
              options={[
                { value: 'system', label: 'Sistema' },
                { value: 'light', label: '☀  Claro' },
                { value: 'dark', label: '☾  Escuro' },
              ]}
            />
          </Card>
        </Cell>
      </Grid>
    </Page>
  );
}
