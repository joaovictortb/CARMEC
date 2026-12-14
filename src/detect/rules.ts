// Detecção: regras verificáveis sobre leituras válidas. Cada evento guarda o que
// o motivou. NENHUM limite aqui vem de documentação do Fiesta 1.5: todos são
// "regra de demonstração" até serem substituídos por critério documentado.

import type { SensorId } from '../domain/sensors';
import type { Point } from '../store/session';

export type Severity = 'atencao' | 'alerta';

export interface AlertEvent {
  id: string;
  ruleId: string;
  sensor: SensorId;
  severity: Severity;
  title: string;
  /** Instante (s da sessão) em que a condição começou. */
  fromT: number;
  /** Instante em que a regra confirmou. */
  detectedT: number;
  fromV: number;
  toV: number;
  /** Texto curto do critério usado. */
  criterion: string;
  /** Verdadeiro enquanto o limite for só de demonstração. */
  demo: boolean;
}

interface Rule {
  id: string;
  sensor: SensorId;
  run(pts: Point[], t: number): Omit<AlertEvent, 'id' | 'ruleId' | 'sensor' | 'demo'> | null;
}

const RISE_WINDOW_S = 45;
const RISE_DEG = 8;
const WARM_FLOOR = 75;
const HIGH_DEG = 105;
const HIGH_HOLD_S = 10;

export const RULES: Rule[] = [
  {
    id: 'arrefecimento-subida',
    sensor: 'coolant',
    run(pts, t) {
      const win = pts.filter((p) => p.t >= t - RISE_WINDOW_S);
      if (win.length < 20) return null;
      if (win.some((p) => p.v < WARM_FLOOR)) return null; // ainda aquecendo na partida
      const first = win[0];
      const last = win[win.length - 1];
      if (last.v - first.v < RISE_DEG) return null;
      return {
        severity: 'atencao', title: 'Temperatura subindo rápido',
        fromT: first.t, detectedT: last.t, fromV: first.v, toV: last.v,
        criterion: `Regra de demonstração: subida de ${RISE_DEG} °C ou mais em ${RISE_WINDOW_S} s com o motor já aquecido.`,
      };
    },
  },
  {
    id: 'arrefecimento-alta',
    sensor: 'coolant',
    run(pts, t) {
      const win = pts.filter((p) => p.t >= t - HIGH_HOLD_S);
      if (win.length < HIGH_HOLD_S - 1 || win.some((p) => p.v <= HIGH_DEG)) return null;
      const first = win[0];
      const last = win[win.length - 1];
      return {
        severity: 'alerta', title: 'Temperatura alta e sustentada',
        fromT: first.t, detectedT: last.t, fromV: first.v, toV: last.v,
        criterion: `Regra de demonstração: acima de ${HIGH_DEG} °C por ${HIGH_HOLD_S} s seguidos.`,
      };
    },
  },
];

const sustained = (pts: Point[], t: number, hold: number, ok: (v: number) => boolean) => {
  const win = pts.filter((p) => p.t >= t - hold);
  return win.length >= hold - 1 && win.every((p) => ok(p.v)) ? win : null;
};

RULES.push(
  {
    id: 'combustivel-reserva',
    sensor: 'fuel',
    run(pts, t) {
      const win = sustained(pts, t, 10, (v) => v < 12);
      if (!win) return null;
      return {
        severity: 'atencao', title: 'Combustível na reserva',
        fromT: win[0].t, detectedT: t, fromV: win[0].v, toV: win[win.length - 1].v,
        criterion: 'Regra de demonstração: nível abaixo de 12% por 10 s (cerca de 6 L num tanque de 51 L).',
      };
    },
  },
  {
    id: 'tensao-baixa',
    sensor: 'voltage',
    run(pts, t) {
      const win = sustained(pts, t, 20, (v) => v < 12.6);
      if (!win || t < 30) return null;
      return {
        severity: 'atencao', title: 'Tensão baixa com o motor ligado',
        fromT: win[0].t, detectedT: t, fromV: win[0].v, toV: win[win.length - 1].v,
        criterion: 'Regra de demonstração: abaixo de 12,6 V por 20 s com o motor ligado (com o alternador carregando, costuma ficar acima de 13 V).',
      };
    },
  },
  {
    id: 'mistura-ltft',
    sensor: 'ltft',
    run(pts, t) {
      const win = sustained(pts, t, 20, (v) => Math.abs(v) >= 12);
      if (!win) return null;
      return {
        severity: 'atencao', title: 'Correção de mistura alta',
        fromT: win[0].t, detectedT: t, fromV: win[0].v, toV: win[win.length - 1].v,
        criterion: 'Regra de demonstração: ajuste de longo prazo acima de ±12% por 20 s.',
      };
    },
  },
);

/** Devolve a lista de eventos, acrescida de eventos novos. Cada regra dispara uma vez por sessão. */
export function evaluateRules(series: Record<SensorId, Point[]>, events: AlertEvent[], t: number): AlertEvent[] {
  let out = events;
  for (const r of RULES) {
    if (out.some((e) => e.ruleId === r.id)) continue;
    const hit = r.run(series[r.sensor], t);
    if (hit) out = [...out, { id: `${r.id}@${hit.detectedT}`, ruleId: r.id, sensor: r.sensor, demo: true, ...hit }];
  }
  return out;
}
