import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAINT_COLORS } from '../domain/catalog';
import { simulator } from '../sim/simulator';
import { profile, useProfile, vehicleTitle } from '../store/profile';
import { sessionStore } from '../store/session';
import { uiStore } from '../store/ui';
import { Backdrop } from '../ui/Backdrop';
import { Choice, Field, GhostButton, Toggle } from '../ui/Form';
import { Glass } from '../ui/Glass';
import { Icon } from '../ui/Icon';
import { color, display, font, WIDE } from '../ui/theme';

export default function Ajustes() {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const insets = useSafeAreaInsets();
  const p = useProfile((x) => x);
  const v = vehicleTitle(p);
  return (
    <View style={{ flex: 1, backgroundColor: color.void }}>
      <Backdrop paint={p.vehicle.paint} wide={wide} panelOpen dim={0.2} />
      <View style={[styles.abs, wide ? { right: 32, top: 32, bottom: 32, width: 500 } : { left: 8, right: 8, top: insets.top + 8, bottom: Math.max(insets.bottom, 8) }]}>
        <Glass variant="stable" tint={color.lamp} radius={28} style={{ flex: 1, padding: 20 }}>
          <View style={styles.head}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar para a garagem" hitSlop={8}>
              <Icon name="back" />
            </Pressable>
            <Text style={styles.title}>Ajustes</Text>
          </View>
          <ScrollView contentContainerStyle={{ gap: 26, paddingVertical: 16 }} showsVerticalScrollIndicator={false}>
            <Section title="Você">
              <Field label="Nome" value={p.driver.name} onChangeText={(name) => profile.update({ driver: { ...p.driver, name } })} />
              <Field label="Como prefere ser chamado" value={p.driver.nickname} onChangeText={(nickname) => profile.update({ driver: { ...p.driver, nickname } })} />
            </Section>
            <Section title="Carro">
              <Text style={styles.line}>{v.brand} {v.model} {v.year} · {v.version}</Text>
              <Text style={styles.small}>{v.engine} · tanque de {v.tankL} L ({v.tankSource})</Text>
              <Field label="Apelido" value={p.vehicle.nickname} onChangeText={(nickname) => profile.setVehicle({ nickname })} />
              <Field label="Quilometragem atual" value={String(p.vehicle.odometerKm)} onChangeText={(t) => profile.setVehicle({ odometerKm: Number(t.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" />
              <Text style={styles.label}>Cor da pintura</Text>
              <View style={styles.swatches}>
                {PAINT_COLORS.map((c) => (
                  <Pressable key={c.id} onPress={() => profile.setVehicle({ paint: c.hex, paintLabel: c.label })} style={[styles.swatch, p.vehicle.paint === c.hex && { borderColor: color.lamp }]} accessibilityRole="radio" accessibilityState={{ selected: p.vehicle.paint === c.hex }} accessibilityLabel={c.label}>
                    <View style={[styles.dot, { backgroundColor: c.hex }]} />
                  </Pressable>
                ))}
              </View>
              <GhostButton label="Trocar marca, modelo ou ano (refazer cadastro)" onPress={() => router.push('/cadastro')} />
            </Section>
            <Section title="Mecânico de bordo">
              <Field label="Nome" value={p.mechanic.name} onChangeText={(name) => profile.setMechanic({ name })} />
              <Choice options={[{ id: 'direto', label: 'Direto' }, { id: 'detalhado', label: 'Detalhado' }]} value={p.mechanic.style} onChange={(style) => profile.setMechanic({ style: style as 'direto' | 'detalhado' })} />
              <Toggle label="Avisar sozinho quando algo mudar" value={p.mechanic.proactive} onChange={(proactive) => profile.setMechanic({ proactive })} />
            </Section>
            <Section title="Adaptador e dados">
              <Text style={styles.line}>Origem atual: simulação{p.adapter.deviceName ? ` (adaptador escolhido: ${p.adapter.deviceName})` : ''}</Text>
              <Text style={styles.small}>A conexão Bluetooth real exige a versão nativa do app (development build) e um adaptador BLE para funcionar também no iPhone.</Text>
              <GhostButton label="Abrir controles da simulação" onPress={() => { uiStore.set({ demoOpen: true }); router.replace('/'); }} />
            </Section>
            <Section title="Créditos">
              <Text style={styles.small}>Modelo 3D baseado em "2014 Ford Fiesta ST" por 007 (sketchfab.com/tangwang920), licença CC BY 4.0. A carroceria é referência visual; os dados mecânicos são os do seu carro.</Text>
              <Text style={styles.small}>Mecânico 3D e garagem: modelos provisórios feitos em código.</Text>
            </Section>
            <Section title="Dados deste aparelho">
              <Text style={styles.small}>Perfil, carro e diário ficam só aqui. Não há conta nem nuvem.</Text>
              <GhostButton
                label="Apagar meus dados e recomeçar"
                onPress={async () => { simulator.stop(); sessionStore.set({ phase: 'idle' }); await profile.reset(); router.replace('/boas-vindas'); }}
              />
            </Section>
          </ScrollView>
        </Glass>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.sec}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  title: { fontFamily: display.bold, fontSize: 30, color: color.text },
  sec: { fontFamily: display.bold, fontSize: 22, color: color.text },
  line: { fontFamily: font.medium, fontSize: 15, color: color.text },
  label: { fontFamily: font.medium, fontSize: 14, color: color.silver },
  small: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: color.dim },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
