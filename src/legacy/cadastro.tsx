import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRANDS, CATALOG, PAINT_COLORS, specOf } from '../domain/catalog';
import { profile, useProfile, type Profile } from '../store/profile';
import { Backdrop } from '../ui/Backdrop';
import { Choice, Field, GhostButton, PrimaryButton, Toggle } from '../ui/Form';
import { Glass } from '../ui/Glass';
import { Icon } from '../ui/Icon';
import { color, display, font, WIDE } from '../ui/theme';

const STEPS = ['Você', 'Seu carro', 'Cor', 'Mecânico', 'Adaptador'] as const;

export default function Cadastro() {
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE;
  const insets = useSafeAreaInsets();
  const initial = useProfile((p) => p);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Profile>(initial);
  const set = <K extends keyof Profile>(k: K, patch: Partial<Profile[K]>) => setDraft((d) => ({ ...d, [k]: { ...(d[k] as object), ...patch } }));

  const valid = [
    draft.driver.name.trim().length >= 2,
    !!draft.vehicle.catalogId && !!draft.vehicle.versionId && draft.vehicle.odometerKm >= 0,
    true,
    draft.mechanic.name.trim().length >= 2,
    true,
  ][step];

  const finish = (mode: 'simulacao' | 'obd', device: string | null) => {
    profile.update({ ...draft, onboarded: true, adapter: { mode, deviceName: device } });
    router.replace('/');
  };

  // No passo da cor o carro precisa aparecer: a folha encolhe no celular.
  const sheetH = step === 2 ? Math.min(360, height * 0.46) : height * 0.74;

  return (
    <View style={styles.root}>
      <Backdrop paint={draft.vehicle.paint} wide={wide} panelOpen dim={step === 2 ? 0.05 : 0.3} />
      <View style={[styles.abs, wide ? { right: 32, top: 32, bottom: 32, width: 480 } : { left: 8, right: 8, bottom: Math.max(insets.bottom, 8), height: sheetH }]}>
        <Glass variant="stable" tint={color.lamp} radius={28} style={{ flex: 1, padding: 20 }}>
          <View style={styles.head}>
            {step > 0 ? (
              <Pressable onPress={() => setStep(step - 1)} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar ao passo anterior" hitSlop={8}>
                <Icon name="back" />
              </Pressable>
            ) : <View style={{ width: 44 }} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.stepN}>Passo {step + 1} de {STEPS.length}</Text>
              <Text style={styles.title}>{STEPS[step]}</Text>
            </View>
          </View>
          <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: STEPS.length, now: step + 1 }}>
            {STEPS.map((s, i) => <View key={s} style={[styles.seg, i <= step && { backgroundColor: color.lamp }]} />)}
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 18, paddingVertical: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {step === 0 && <StepYou d={draft} set={set} />}
            {step === 1 && <StepCar d={draft} set={set} />}
            {step === 2 && <StepColor d={draft} set={set} />}
            {step === 3 && <StepMechanic d={draft} set={set} />}
            {step === 4 && <StepAdapter onFinish={finish} mechanic={draft.mechanic.name} />}
          </ScrollView>
          {step < 4 && <PrimaryButton label={step === 3 ? 'Continuar para o adaptador' : 'Continuar'} disabled={!valid} onPress={() => setStep(step + 1)} />}
        </Glass>
      </View>
    </View>
  );
}

type StepProps = { d: Profile; set: <K extends keyof Profile>(k: K, patch: Partial<Profile[K]>) => void };

function StepYou({ d, set }: StepProps) {
  return (
    <>
      <Text style={styles.lead}>O CarMec usa seu nome para falar com você e para identificar o relatório que você leva à oficina.</Text>
      <Field label="Seu nome" value={d.driver.name} onChangeText={(name) => set('driver', { name })} placeholder="Ex.: João Silva" autoComplete="name" textContentType="name" autoFocus />
      <Field label="Como prefere ser chamado (opcional)" value={d.driver.nickname} onChangeText={(nickname) => set('driver', { nickname })} placeholder={d.driver.name.split(' ')[0] || 'Ex.: João'} />
      <Text style={styles.small}>Tudo fica só neste aparelho. Não há conta nem nuvem nesta versão.</Text>
    </>
  );
}

function StepCar({ d, set }: StepProps) {
  const spec = specOf(d.vehicle.catalogId);
  const [brand, setBrand] = useState(spec.brand);
  const models = CATALOG.filter((c) => c.brand === brand);
  return (
    <>
      <Choice label="Marca" options={BRANDS.map((b) => ({ id: b, label: b }))} value={brand} onChange={(b) => { setBrand(b); const m = CATALOG.find((c) => c.brand === b)!; set('vehicle', { catalogId: m.id, year: m.years[0], versionId: m.versions[0].id }); }} />
      <Choice label="Modelo" options={models.map((m) => ({ id: m.id, label: m.model, sub: m.has3D ? 'Modelo 3D próprio' : 'Modelo 3D provisório' }))} value={d.vehicle.catalogId} onChange={(id) => { const m = specOf(id); set('vehicle', { catalogId: id, year: m.years.includes(d.vehicle.year) ? d.vehicle.year : m.years[0], versionId: m.versions[0].id }); }} />
      <Choice label="Ano" options={spec.years.map((y) => ({ id: y, label: String(y) }))} value={d.vehicle.year} onChange={(year) => set('vehicle', { year })} />
      <Choice label="Versão" options={spec.versions.map((v) => ({ id: v.id, label: v.label, sub: `${v.engine} · ${v.fuel}` }))} value={d.vehicle.versionId} onChange={(versionId) => set('vehicle', { versionId })} />
      <Field label="Apelido do carro" value={d.vehicle.nickname} onChangeText={(nickname) => set('vehicle', { nickname })} placeholder="Ex.: Fiestinha" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Placa (opcional)" value={d.vehicle.plate} onChangeText={(plate) => set('vehicle', { plate: plate.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) })} placeholder="ABC1D23" autoCapitalize="characters" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Quilometragem atual" value={String(d.vehicle.odometerKm || '')} onChangeText={(t) => set('vehicle', { odometerKm: Number(t.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" placeholder="98400" hint="Do painel do carro, em km" />
        </View>
      </View>
      <Text style={styles.small}>Tanque considerado: {spec.tankL} L. {spec.tankSource}</Text>
    </>
  );
}

function StepColor({ d, set }: StepProps) {
  const has3D = specOf(d.vehicle.catalogId).has3D;
  return (
    <>
      <Text style={styles.lead}>Escolha a cor que o seu carro tem. Arraste o carro para ver a pintura de outros ângulos.</Text>
      <View style={styles.swatches}>
        {PAINT_COLORS.map((c) => {
          const on = d.vehicle.paint === c.hex;
          return (
            <Pressable key={c.id} onPress={() => set('vehicle', { paint: c.hex, paintLabel: c.label })} style={[styles.swatch, on && { borderColor: color.lamp }]} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={c.label}>
              <View style={[styles.swatchDot, { backgroundColor: c.hex }]} />
              <Text style={styles.swatchT} numberOfLines={1}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!has3D && <Text style={styles.small}>O modelo 3D mostra a carroceria de um Fiesta enquanto não houver um modelo do seu carro.</Text>}
    </>
  );
}

const MECH_NAMES = ['Beto', 'Zé', 'Tonho', 'Lia', 'Duda'];

function StepMechanic({ d, set }: StepProps) {
  const sample = d.mechanic.style === 'direto'
    ? 'A temperatura subiu 8 °C em 45 s. Pare quando der e veja o nível do líquido com o motor frio.'
    : 'A temperatura do líquido foi de 85 para 93 °C em 45 s, com o carro em movimento. Isso pode ter várias causas; com os dados que tenho, não dá para apontar uma peça. Quando puder parar com segurança, espere esfriar e confira o reservatório.';
  return (
    <>
      <Text style={styles.lead}>Este é quem acompanha as leituras e explica o que mudou. Ele fica na bancada da garagem.</Text>
      <Field label="Nome do mecânico" value={d.mechanic.name} onChangeText={(name) => set('mechanic', { name })} />
      <Choice options={MECH_NAMES.map((n) => ({ id: n, label: n }))} value={d.mechanic.name} onChange={(name) => set('mechanic', { name })} />
      <Choice
        label="Jeito de explicar"
        options={[{ id: 'direto', label: 'Direto', sub: 'Frases curtas, melhor ao dirigir' }, { id: 'detalhado', label: 'Detalhado', sub: 'Explica hipóteses e o que falta saber' }]}
        value={d.mechanic.style} onChange={(style) => set('mechanic', { style: style as 'direto' | 'detalhado' })}
      />
      <View style={styles.sample}>
        <Text style={styles.sampleL}>Exemplo</Text>
        <Text style={styles.sampleT}>“{sample}”</Text>
      </View>
      <Toggle label="Avisar sozinho quando algo mudar" sub="Desligado, ele só fala quando você abrir a conversa." value={d.mechanic.proactive} onChange={(proactive) => set('mechanic', { proactive })} />
    </>
  );
}

const DEVICES = [
  { name: 'OBDII BLE', detail: 'Bluetooth LE · funciona no Android e no iPhone', ok: true },
  { name: 'Vgate iCar Pro BLE', detail: 'Bluetooth LE · funciona no Android e no iPhone', ok: true },
  { name: 'OBD-II Classic', detail: 'Bluetooth clássico (2.0) · não aparece no iPhone', ok: false },
];

function StepAdapter({ onFinish, mechanic }: { onFinish: (mode: 'simulacao' | 'obd', device: string | null) => void; mechanic: string }) {
  const [phase, setPhase] = useState<'idle' | 'scan' | 'found'>('idle');
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (phase !== 'scan') return;
    const id = setTimeout(() => setPhase('found'), 2200);
    return () => clearTimeout(id);
  }, [phase]);
  return (
    <>
      <Text style={styles.lead}>O adaptador OBD Bluetooth fica na porta de diagnóstico, embaixo do painel, do lado do motorista. O CarMec só lê dados: não apaga códigos nem envia comandos.</Text>
      {phase === 'idle' && <PrimaryButton label="Procurar adaptadores" onPress={() => setPhase('scan')} />}
      {phase === 'scan' && (
        <View style={styles.scan} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.lamp} />
          <Text style={styles.lead}>Procurando adaptadores por perto (simulação)…</Text>
        </View>
      )}
      {phase === 'found' && (
        <View style={{ gap: 8 }}>
          <Text style={styles.small}>Lista simulada: a conexão Bluetooth real ainda não existe nesta versão.</Text>
          {DEVICES.map((dv) => (
            <Pressable key={dv.name} onPress={() => setPicked(dv.name)} style={[styles.device, picked === dv.name && { borderColor: color.lamp }]} accessibilityRole="radio" accessibilityState={{ selected: picked === dv.name }}>
              <Text style={styles.deviceT}>{dv.name}</Text>
              <Text style={[styles.small, !dv.ok && { color: color.amber }]}>{dv.detail}</Text>
            </Pressable>
          ))}
          {picked && <Text style={[styles.small, { color: color.amber }]}>A conexão real com “{picked}” chega quando o app tiver a versão com Bluetooth. Por enquanto, {mechanic} vai acompanhar uma viagem simulada.</Text>}
        </View>
      )}
      <View style={{ gap: 6, marginTop: 6 }}>
        <PrimaryButton label="Usar simulação por enquanto" onPress={() => onFinish('simulacao', picked)} />
        <GhostButton label="Tudo é marcado como simulação na garagem" onPress={() => onFinish('simulacao', picked)} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  abs: { position: 'absolute' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  stepN: { fontFamily: font.medium, fontSize: 12.5, color: color.silver },
  title: { fontFamily: display.bold, fontSize: 30, color: color.text },
  progress: { flexDirection: 'row', gap: 6, marginTop: 12 },
  seg: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)' },
  lead: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: color.silver },
  small: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: color.dim },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: color.line },
  swatchDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  swatchT: { fontFamily: font.medium, fontSize: 14, color: color.text, flexShrink: 1 },
  sample: { padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,154,46,0.08)', gap: 4 },
  sampleL: { fontFamily: font.semi, fontSize: 12, color: color.lamp },
  sampleT: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: color.text },
  scan: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  device: { padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: color.line, gap: 2 },
  deviceT: { fontFamily: font.semi, fontSize: 15.5, color: color.text },
});

