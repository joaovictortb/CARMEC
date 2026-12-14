import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dtcInfo } from '../domain/dtc';
import { SENSORS, formatClock, formatValue } from '../domain/sensors';
import { MAINT_KINDS, dueItems, profile, useMaintenance, useProfile, vehicleTitle, type MaintenanceEntry } from '../store/profile';
import { clockOf, useSession } from '../store/session';
import { Choice, Field, GhostButton, PrimaryButton } from './Form';
import { color, display, font, tnum } from './theme';

const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR');
const km = (n: number) => `${n.toLocaleString('pt-BR')} km`;

/** Diário de manutenção, próximos itens e relatório para levar à oficina. */
export function Maintenance({ wide }: { wide: boolean }) {
  const entries = useMaintenance();
  const odo = useProfile((p) => p.vehicle.odometerKm);
  const due = dueItems(entries, odo);
  const [adding, setAdding] = useState(false);
  const [report, setReport] = useState(false);
  return (
    <ScrollView contentContainerStyle={[{ gap: 22, paddingBottom: 16 }, wide && { flexDirection: 'row', alignItems: 'flex-start', gap: 36 }]} showsVerticalScrollIndicator={false}>
      <View style={[{ gap: 12 }, wide && { flex: 1 }]}>
        <Text style={styles.h}>Próximos itens</Text>
        <Text style={styles.small}>Calculado pelos intervalos que você informou e pela quilometragem atual ({km(odo)}). Não são intervalos de fábrica.</Text>
        {due.length === 0 && <Text style={styles.small}>Nenhum lembrete. Informe um intervalo ao registrar um serviço.</Text>}
        {due.map(({ entry, kmLeft, daysLeft, overdue, soon }) => (
          <View key={entry.id} style={styles.due}>
            <View style={[styles.dot, { backgroundColor: overdue ? color.red : soon ? color.amber : color.ok }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.dueT}>{entry.label}</Text>
              <Text style={[styles.small, tnum, (overdue || soon) && { color: overdue ? color.red : color.amber }]}>
                {overdue ? 'Vencido' : soon ? 'Em breve' : 'Em dia'}
                {kmLeft !== null ? ` · ${kmLeft > 0 ? `faltam ${km(kmLeft)}` : `passou ${km(-kmLeft)}`}` : ''}
                {daysLeft !== null ? ` · ${daysLeft > 0 ? `${daysLeft} dias` : `${-daysLeft} dias atrasado`}` : ''}
              </Text>
            </View>
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          <PrimaryButton label={report ? 'Fechar relatório' : 'Relatório para a oficina'} onPress={() => setReport(!report)} />
        </View>
        {report && <WorkshopReport />}
      </View>
      <View style={[{ gap: 12 }, wide && { flex: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.h}>Diário</Text>
          <GhostButton label={adding ? 'Cancelar' : '+ Registrar serviço'} onPress={() => setAdding(!adding)} />
        </View>
        {adding && <AddEntry odo={odo} onDone={() => setAdding(false)} />}
        {entries.map((e) => (
          <View key={e.id} style={styles.entry}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dueT}>{e.label}</Text>
              <Text style={[styles.small, tnum]}>{fmtDate(e.dateISO)} · {km(e.km)}{e.nextKm ? ` · próximo em +${km(e.nextKm)}` : ''}{e.nextMonths ? ` ou ${e.nextMonths} meses` : ''}</Text>
              {e.note ? <Text style={styles.note}>{e.note}</Text> : null}
            </View>
            <Pressable onPress={() => profile.removeMaintenance(e.id)} accessibilityRole="button" accessibilityLabel={`Remover ${e.label}`} style={styles.remove} hitSlop={6}>
              <Text style={styles.removeT}>Remover</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function AddEntry({ odo, onDone }: { odo: number; onDone: () => void }) {
  const [kind, setKind] = useState<MaintenanceEntry['kind']>('oleo');
  const [kmV, setKm] = useState(String(odo));
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [nextKm, setNextKm] = useState('5000');
  const [nextMonths, setNextMonths] = useState('6');
  const [note, setNote] = useState('');
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  return (
    <View style={styles.form}>
      <Choice options={MAINT_KINDS.map((k) => ({ id: k.id, label: k.label }))} value={kind} onChange={setKind} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Quilometragem" value={kmV} onChangeText={(t) => setKm(t.replace(/\D/g, ''))} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Data" value={date} onChangeText={setDate} placeholder="AAAA-MM-DD" error={validDate ? undefined : 'Use o formato AAAA-MM-DD'} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Próximo em (km)" value={nextKm} onChangeText={(t) => setNextKm(t.replace(/\D/g, ''))} keyboardType="number-pad" hint="Intervalo que você usa" /></View>
        <View style={{ flex: 1 }}><Field label="ou em (meses)" value={nextMonths} onChangeText={(t) => setNextMonths(t.replace(/\D/g, ''))} keyboardType="number-pad" /></View>
      </View>
      <Field label="Observação" value={note} onChangeText={setNote} placeholder="Ex.: óleo 5W-30, oficina do bairro" />
      <PrimaryButton
        label="Salvar registro" disabled={!validDate || !kmV}
        onPress={() => {
          profile.addMaintenance({ kind, label: MAINT_KINDS.find((k) => k.id === kind)!.label, km: Number(kmV), dateISO: date, note, nextKm: Number(nextKm) || undefined, nextMonths: Number(nextMonths) || undefined });
          if (Number(kmV) > odo) profile.setVehicle({ odometerKm: Number(kmV) });
          onDone();
        }}
      />
    </View>
  );
}

/** Relatório para a oficina: carro, motorista, sessão, ocorrências, códigos e leituras observadas. */
function WorkshopReport() {
  const p = useProfile((x) => x);
  const v = vehicleTitle(p);
  const s = useSession((x) => x);
  const lines: string[] = [
    `Relatório CarMec · ${new Date().toLocaleString('pt-BR')}`,
    `${v.brand} ${v.model} ${v.year} ${v.version} (${v.engine})${p.vehicle.plate ? ` · placa ${p.vehicle.plate}` : ''} · ${km(p.vehicle.odometerKm)}`,
    `Motorista: ${p.driver.name || '—'}`,
    `Origem dos dados: ${s.origin === 'simulado' ? 'SIMULAÇÃO (não são dados reais do carro)' : 'OBD'}`,
    '',
    'Ocorrências da sessão:',
    ...(s.events.length ? s.events.map((e) => `• ${formatClock(clockOf(s, e.detectedT))} — ${e.title}: ${formatValue(e.sensor, e.fromV)} → ${formatValue(e.sensor, e.toV)} ${SENSORS[e.sensor].unit}. ${e.criterion}`) : ['• nenhuma']),
    '',
    'Códigos de falha lidos:',
    ...(s.dtcs.length ? s.dtcs.map((d) => `• ${d.code} (${d.status}) — ${dtcInfo(d.code).title}`) : ['• nenhum']),
    '',
    'Um código ou alerta isolado não determina qual peça trocar. Este relatório resume o que foi observado.',
  ];
  return (
    <View style={styles.report} accessibilityLabel="Relatório para a oficina">
      {lines.map((l, i) => <Text key={i} style={[styles.reportT, i === 0 && { fontFamily: font.semi, color: color.text }]}>{l}</Text>)}
      <Text style={styles.small}>Copiar, compartilhar e exportar em PDF entram numa próxima versão.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: display.bold, fontSize: 24, color: color.text },
  small: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: color.dim },
  due: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dueT: { fontFamily: font.semi, fontSize: 15, color: color.text },
  entry: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  note: { fontFamily: font.regular, fontSize: 13, color: color.silver, marginTop: 2 },
  remove: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 8 },
  removeT: { fontFamily: font.medium, fontSize: 13, color: color.dim },
  form: { gap: 12, padding: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.04)' },
  report: { gap: 4, padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)' },
  reportT: { fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: color.silver },
});
