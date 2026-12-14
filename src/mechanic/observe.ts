// Observação do mecânico de bordo: a frase mais relevante da sessão agora, sempre
// com o sinal e o intervalo que a sustentam. A UI abre exatamente esse trecho no
// gráfico ("Ver leitura") e leva o mesmo contexto para a conversa.

import { SENSORS, formatClock, formatValue, type SensorId } from '../domain/sensors';
import { clockOf, linkOf, type SessionState } from '../store/session';

export interface Observation {
  id: string;
  kind: 'coletando' | 'sem-sinal' | 'evento' | 'marcha-lenta' | 'conducao';
  severity: 'info' | 'atencao' | 'alerta';
  text: string;
  sensor: SensorId;
  /** Sinais mostrados junto, no mesmo intervalo (ex.: velocidade ao lado da rotação). */
  companions: SensorId[];
  fromT: number;
  toT: number;
  /** false quando ainda não há trecho que valha abrir. */
  hasEvidence: boolean;
}

const WINDOW = 60;
const round10 = (v: number) => Math.round(v / 10) * 10;

export function observe(s: SessionState): Observation | null {
  if (s.phase === 'idle') return null;
  const link = linkOf(s);
  const tag = s.origin === 'simulado' ? ' (simulação)' : '';

  if (link === 'connecting' || s.lastDataT === null) {
    return { id: 'conectando', kind: 'coletando', severity: 'info', text: 'Conectando ao carro. Ainda não chegou nenhuma leitura.', sensor: 'rpm', companions: [], fromT: 0, toT: 0, hasEvidence: false };
  }

  if (link === 'lost' || link === 'ended') {
    const at = formatClock(clockOf(s, s.lastDataT));
    return {
      id: `sem-sinal@${s.lastDataT}`, kind: 'sem-sinal', severity: 'atencao',
      text: `Recebi a última leitura às ${at}. Desde então não sei como o carro está.`,
      sensor: 'rpm', companions: ['speed'], fromT: Math.max(0, s.lastDataT - WINDOW), toT: s.simT, hasEvidence: true,
    };
  }

  const ev = [...s.events].sort((a, b) => (a.severity === b.severity ? b.detectedT - a.detectedT : a.severity === 'alerta' ? -1 : 1))[0];
  if (ev) {
    const d = SENSORS[ev.sensor];
    return {
      id: ev.id, kind: 'evento', severity: ev.severity,
      text: `${d.label} foi de ${formatValue(ev.sensor, ev.fromV)} para ${formatValue(ev.sensor, ev.toV)} ${d.unit} em ${Math.round(ev.detectedT - ev.fromT)} s${tag}.`,
      sensor: ev.sensor, companions: ['speed'], fromT: Math.max(0, ev.fromT - 30), toT: Math.min(s.simT, ev.detectedT + 20), hasEvidence: true,
    };
  }

  const from = s.simT - WINDOW;
  const rpm = s.series.rpm.filter((p) => p.t >= from);
  const speed = s.series.speed.filter((p) => p.t >= from);
  if (s.simT < WINDOW || rpm.length < WINDOW * 0.8) {
    return { id: 'coletando', kind: 'coletando', severity: 'info', text: 'Coletando leituras. Com um minuto de sessão eu comento o que vi.', sensor: 'rpm', companions: ['speed'], fromT: 0, toT: s.simT, hasEvidence: false };
  }

  const parked = speed.length > 0 && speed.every((p) => p.v < 1);
  if (parked) {
    const vs = rpm.map((p) => p.v);
    return {
      id: `marcha-lenta@${s.simT}`, kind: 'marcha-lenta', severity: 'info',
      text: `Com o carro parado, a rotação ficou entre ${round10(Math.min(...vs))} e ${round10(Math.max(...vs))} rpm no último minuto.`,
      sensor: 'rpm', companions: ['speed'], fromT: from, toT: s.simT, hasEvidence: true,
    };
  }

  const cool = s.series.coolant.filter((p) => p.t >= from).map((p) => p.v);
  const vmax = Math.max(...speed.map((p) => p.v));
  return {
    id: `conducao@${s.simT}`, kind: 'conducao', severity: 'info',
    text: cool.length
      ? `Arrefecimento entre ${formatValue('coolant', Math.min(...cool))} e ${formatValue('coolant', Math.max(...cool))} °C no último minuto, com o carro a até ${formatValue('speed', vmax)} km/h.`
      : `O carro andou a até ${formatValue('speed', vmax)} km/h no último minuto.`,
    sensor: cool.length ? 'coolant' : 'speed', companions: cool.length ? ['speed'] : ['rpm'], fromT: from, toT: s.simT, hasEvidence: true,
  };
}
