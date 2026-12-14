import { dtcInfo } from '../domain/dtc';
import { evaluate, type MaintenanceState } from './maintenance';
import { fmt, type PidKey } from './pids';
import { FIESTA } from './vehicle';
import type { ObdState } from './store';

export type AlertTone = 'error' | 'warn';
export type AlertSource = 'Manutenção' | 'Sensor' | 'Código de falha' | 'Conexão';

export interface VehicleAlert {
  id: string;
  tone: AlertTone;
  source: AlertSource;
  title: string;
  detail: string;
  /** Página onde o usuário resolve o aviso. */
  page: 'manutencao' | 'diagnostico' | 'painel' | 'configuracoes';
}

export interface AlertPrefs {
  tempAlerts: boolean;
  faultNotifications: boolean;
  maintenanceAlerts: boolean;
}

export function maintenanceStates(s: ObdState, now = new Date()): MaintenanceState[] {
  const order = { overdue: 0, soon: 1, ok: 2 } as const;
  return s.maintenance.map((m) => evaluate(m, s.engine.odometerKm, now)).sort((a, b) => order[a.status] - order[b.status]);
}

/** Avisos atuais. Regras de sensor são de demonstração; manutenção segue o plano de referência. */
export function computeAlerts(s: ObdState, prefs: AlertPrefs, now = new Date()): VehicleAlert[] {
  const out: VehicleAlert[] = [];
  const v = s.values;

  if (s.link === 'disconnected') {
    out.push({ id: 'link', tone: 'warn', source: 'Conexão', title: 'Adaptador OBD desconectado', detail: 'Os dados exibidos são a última leitura recebida.', page: 'configuracoes' });
  }

  if (prefs.faultNotifications) {
    for (const d of s.dtcs) {
      const info = dtcInfo(d.code);
      out.push({
        id: `dtc-${d.code}`,
        tone: d.state === 'confirmado' ? 'error' : 'warn',
        source: 'Código de falha',
        title: `${d.code} ${d.state} · ${info.title}`,
        detail: info.plain,
        page: 'diagnostico',
      });
    }
  }

  if (v && s.link === 'connected') {
    if (prefs.tempAlerts && v.coolant >= 105)
      out.push({ id: 'hot', tone: 'error', source: 'Sensor', title: `Motor quente: ${fmt(v.coolant)} °C`, detail: 'Pare em local seguro e deixe o motor esfriar antes de verificar o nível do líquido.', page: 'painel' });
    if (v.fuelLevel < 12)
      out.push({ id: 'fuel', tone: 'warn', source: 'Sensor', title: `Combustível na reserva (${fmt(v.fuelLevel)}%)`, detail: 'Abasteça em breve.', page: 'painel' });
    if (v.rpm > 500 && v.moduleVoltage < 12.6)
      out.push({ id: 'volt', tone: 'warn', source: 'Sensor', title: `Tensão baixa com motor ligado: ${fmt(v.moduleVoltage, 1)} V`, detail: 'O alternador pode não estar carregando a bateria.', page: 'painel' });
    if (Math.abs(v.ltft) > 12)
      out.push({ id: 'ltft', tone: 'warn', source: 'Sensor', title: `Correção de mistura alta: ${fmt(v.ltft, 1)}%`, detail: 'A central está compensando a mistura há bastante tempo.', page: 'painel' });
  }

  for (const m of prefs.maintenanceAlerts ? maintenanceStates(s, now) : []) {
    if (m.status === 'ok') continue;
    const critical = m.status === 'overdue' && (m.item.id === 'oil' || m.item.id === 'timingBelt' || m.item.id === 'brakeFluid');
    out.push({
      id: `mnt-${m.item.id}`,
      tone: critical ? 'error' : 'warn',
      source: 'Manutenção',
      title: m.status === 'overdue' ? `${m.item.label}: ${m.due}` : `${m.item.label}: próxima ${m.due}`,
      detail: m.item.hint,
      page: 'manutencao',
    });
  }

  return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'error' ? -1 : 1));
}

/** Índice ilustrativo de 0 a 100. */
export function healthScore(alerts: VehicleAlert[]): number {
  const penalty = alerts.reduce((acc, a) => acc + (a.source === 'Conexão' ? 0 : a.tone === 'error' ? 12 : 4), 0);
  return Math.max(0, 100 - penalty);
}

export function mechanicSummary(s: ObdState, alerts: VehicleAlert[]): string {
  const v = s.values;
  if (s.link === 'connecting') return 'Conectando ao adaptador OBD-II e lendo a central do motor…';
  if (!v) return 'Sem leitura do carro. Conecte o adaptador OBD-II para começar.';
  const confirmed = s.dtcs.filter((d) => d.state === 'confirmado').length;
  const pending = s.dtcs.length - confirmed;
  const engine = v.coolant >= 105 ? 'Motor acima da temperatura de trabalho.' : 'Motor funcionando normalmente.';
  const codes = confirmed ? `${confirmed} código(s) de falha ativo(s).` : pending ? `Nenhuma falha ativa, ${pending} código pendente.` : 'Nenhum código de falha ativo.';
  const top = alerts.find((a) => a.source !== 'Conexão' && a.source !== 'Código de falha');
  return `${engine} Temperatura do líquido: ${fmt(v.coolant)} °C. ${codes}${top ? ` Atenção: ${top.title.charAt(0).toLowerCase()}${top.title.slice(1)}.` : ''}`;
}

/** Respostas do mecânico demonstrativo, usando as leituras atuais da simulação. */
export function mechanicAnswer(question: string, s: ObdState, alerts: VehicleAlert[]): string {
  const q = question.toLowerCase();
  const v = s.values;
  const live = v
    ? `Agora: ${fmt(v.rpm)} RPM, ${fmt(v.speed)} km/h, líquido a ${fmt(v.coolant)} °C, ${fmt(v.moduleVoltage, 1)} V.`
    : 'Sem leitura ao vivo no momento.';
  if (q.includes('óleo') || q.includes('oleo') || q.includes('manuten') || q.includes('revis')) {
    const m = maintenanceStates(s).filter((x) => x.status !== 'ok');
    if (!m.length) return 'Nenhum item do plano de manutenção vencido ou próximo. Os intervalos são de referência: confirme no manual do proprietário.';
    return `Pendências do plano de manutenção: ${m.map((x) => `${x.item.label} (${x.due})`).join('; ')}. A troca de óleo atrasada acelera o desgaste do motor: priorize esse item. Intervalos de referência, confirme no manual.`;
  }
  const code = q.match(/[pbcu][0-3][0-9a-f]{3}/i)?.[0]?.toUpperCase();
  if (code) {
    const info = dtcInfo(code);
    const here = s.dtcs.find((d) => d.code === code);
    const hyp = info.hypotheses.length ? ` Hipóteses comuns: ${info.hypotheses.join(', ')}.` : '';
    return `${code}: ${info.title}. ${info.plain}${hyp}${here ? ` Este código está ${here.state} no seu carro.` : ' Ele não aparece na leitura atual do seu carro.'} Confirme com testes antes de trocar peças.`;
  }
  if (q.includes('bateria') || q.includes('tensão') || q.includes('tensao'))
    return `${v ? `A central informa ${fmt(v.moduleVoltage, 2)} V com o motor ${v.rpm > 500 ? 'ligado' : 'desligado'}.` : ''} Entre 13,5 e 14,5 V com o motor ligado é compatível com o alternador carregando. Sua bateria foi instalada há mais de 4 anos: vale um teste de carga.`;
  if (q.includes('temperatura') || q.includes('esquent') || q.includes('quente'))
    return `${v ? `Líquido de arrefecimento a ${fmt(v.coolant)} °C.` : ''} No Fiesta 1.5 a válvula termostática abre perto de 90 °C e a ventoinha liga por volta de 98 °C, então oscilar entre 90 e 100 °C parado é normal.`;
  if (q.includes('consumo') || q.includes('km/l') || q.includes('gasto'))
    return `Nesta sessão: ${fmt(s.engine.tripKm, 1)} km com ${fmt(s.engine.tripFuelL, 2)} L (estimado pelo fluxo de ar, ${s.values ? fmt(s.values.ethanol) : '27'}% de etanol). ${s.engine.tripFuelL > 0.01 ? `Média de ${fmt(s.engine.tripKm / s.engine.tripFuelL, 1)} km/l.` : ''}`;
  if (q.includes('viagem') || q.includes('checklist'))
    return `Antes de viajar: pneus (${32} PSI de referência) e estepe, freios, luzes, nível de óleo e do líquido de arrefecimento, limpadores. ${alerts.length ? `Pendências atuais: ${alerts.slice(0, 3).map((a) => a.title).join('; ')}.` : 'Nenhuma pendência registrada.'}`;
  if (q.includes('aviso') || q.includes('alerta') || q.includes('problema'))
    return alerts.length ? `Há ${alerts.length} aviso(s): ${alerts.map((a) => a.title).join('; ')}.` : 'Nenhum aviso no momento.';
  return `${live} Posso explicar códigos de falha (ex.: P0456), consumo, temperatura, bateria e o plano de manutenção. As leituras desta versão vêm de um simulador OBD-II.`;
}

/** Consumo médio da viagem atual (km/L), quando já há combustível suficiente medido. */
export function tripKml(s: ObdState): number | null {
  return s.engine.tripFuelL > 0.05 ? s.engine.tripKm / s.engine.tripFuelL : null;
}

/** Autonomia estimada (km) pelo nível do tanque e o consumo médio informado. */
export function rangeKm(s: ObdState, kml: number): number | null {
  return s.values ? ((FIESTA.tankL * s.values.fuelLevel) / 100) * kml : null;
}

/**
 * Nota de condução econômica (0–100) da última janela de histórico (60 s):
 * parte da janela com giro na faixa eficiente (1.100–2.800 RPM, ou parado),
 * menos penalidade por acelerações/frenagens bruscas (> 4 km/h por amostra de 0,5 s).
 * Heurística de demonstração, não é uma métrica padronizada.
 */
export function ecoScore(s: ObdState): number | null {
  const rpm = s.rpmHistory;
  const speed = s.speedHistory;
  if (rpm.length < 10) return null;
  let good = 0;
  for (let i = 0; i < rpm.length; i++) if (speed[i] < 3 || (rpm[i] >= 1100 && rpm[i] <= 2800)) good++;
  let harsh = 0;
  for (let i = 1; i < speed.length; i++) if (Math.abs(speed[i] - speed[i - 1]) > 4) harsh++;
  return Math.round(Math.max(0, Math.min(100, (good / rpm.length) * 100 - harsh * 6)));
}

export type ShiftAdvice = 'up' | 'down' | 'ok' | 'idle';

/** Indicador de troca de marcha (como o GSI de fábrica), pela rotação e carga atuais. */
export function shiftAdvice(v: Record<PidKey, number> | null): ShiftAdvice {
  if (!v || v.speed < 3 || v.gear === 0) return 'idle';
  if (v.gear < 5 && v.rpm > 2500 && v.load < 70) return 'up';
  if (v.gear > 1 && v.rpm < 1300 && v.speed > 15) return 'down';
  return 'ok';
}
