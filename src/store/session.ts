// Estado da sessão de telemetria. A UI só lê daqui; quem escreve é um provedor
// (simulador hoje, OBD Bluetooth no futuro) via os métodos `push*`.

import { SENSOR_IDS, type SensorId } from '../domain/sensors';
import { evaluateRules, type AlertEvent } from '../detect/rules';
import { createStore, useStore } from './createStore';
import type { ScenarioId, SimDtc } from '../sim/scenarios';
import { dtcInfo } from '../domain/dtc';

export interface Point { t: number; v: number }
export type Phase = 'idle' | 'connecting' | 'live' | 'ended';
export type SessionOrigin = 'simulado' | 'obd';

export interface SessionState {
  id: string;
  origin: SessionOrigin;
  scenario: ScenarioId;
  phase: Phase;
  startedAtMs: number;
  /** Relógio da sessão, em segundos. */
  simT: number;
  /** Último instante em que chegou qualquer leitura. */
  lastDataT: number | null;
  /** Sensores que o carro declarou suportar. */
  supported: SensorId[];
  series: Record<SensorId, Point[]>;
  events: AlertEvent[];
  /** Códigos de falha informados pela central, com o instante em que apareceram. */
  dtcs: { code: string; status: SimDtc['status']; firstT: number }[];
  /** Interruptor manual do simulador (queda de Bluetooth). */
  linkForcedDown: boolean;
}

const emptySeries = () => Object.fromEntries(SENSOR_IDS.map((s) => [s, [] as Point[]])) as Record<SensorId, Point[]>;

const initial = (): SessionState => ({
  id: '', origin: 'simulado', scenario: 'normal', phase: 'idle', startedAtMs: Date.now(),
  simT: 0, lastDataT: null, supported: [], series: emptySeries(), events: [], dtcs: [], linkForcedDown: false,
});

export const sessionStore = createStore<SessionState>(initial());

/** Segundos sem leitura a partir dos quais o dado é considerado antigo. */
export const STALE_AFTER_S = 3;

export const session = {
  begin(scenario: ScenarioId, origin: SessionOrigin = 'simulado') {
    sessionStore.set({ ...initial(), id: `${origin}-${Date.now().toString(36)}`, origin, scenario, phase: 'connecting' });
  },
  setSupported(supported: SensorId[]) {
    sessionStore.set({ supported, phase: 'live' });
  },
  /** Recebe um lote de leituras válidas no instante t. Sensor ausente = sem leitura. */
  pushReadings(t: number, values: Partial<Record<SensorId, number>>) {
    sessionStore.set((s) => {
      const series = { ...s.series };
      for (const id of SENSOR_IDS) {
        const v = values[id];
        if (v === undefined || !Number.isFinite(v)) continue;
        series[id] = [...series[id], { t, v }];
      }
      const events = evaluateRules(series, s.events, t);
      return { series, events, simT: t, lastDataT: t };
    });
  },
  /** Atualiza os códigos de falha lidos. Um código novo vira evento (não é regra do CarMec: é o carro que informa). */
  setDtcs(t: number, list: SimDtc[]) {
    const s = sessionStore.get();
    const same = list.length === s.dtcs.length && list.every((d) => s.dtcs.some((x) => x.code === d.code && x.status === d.status));
    if (same) return;
    const dtcs = list.map((d) => ({ ...d, firstT: s.dtcs.find((x) => x.code === d.code)?.firstT ?? t }));
    let events = s.events;
    for (const d of dtcs) {
      const id = `dtc-${d.code}-${d.status}`;
      if (events.some((e) => e.ruleId === id)) continue;
      const info = dtcInfo(d.code);
      const sensor: SensorId = d.code === 'P0562' ? 'voltage' : d.code === 'P0171' ? 'ltft' : 'rpm';
      const pts = s.series[sensor];
      const from = pts.find((p) => p.t >= t - 90) ?? pts[0];
      const to = pts[pts.length - 1];
      events = [...events, {
        id: `${id}@${t}`, ruleId: id, sensor, severity: info.urgency === 'parar' || d.status === 'confirmado' ? 'alerta' : 'atencao',
        title: `Código ${d.code} ${d.status}: ${info.title.toLowerCase()}`,
        fromT: from?.t ?? t, detectedT: t, fromV: from?.v ?? 0, toV: to?.v ?? 0,
        criterion: 'Código informado pela central do motor. Não é uma regra do CarMec.', demo: false,
      }];
    }
    sessionStore.set({ dtcs, events });
  },
  /** Passa o tempo sem dado novo (conexão caída). */
  tick(t: number) {
    sessionStore.set({ simT: t });
  },
  setLinkForcedDown(down: boolean) {
    sessionStore.set({ linkForcedDown: down });
  },
  end() {
    sessionStore.set({ phase: 'ended' });
  },
  reset() {
    sessionStore.set(initial());
  },
};

// ---- Seletores derivados ----

export type ReadingState =
  | { kind: 'waiting' }
  | { kind: 'unsupported' }
  | { kind: 'live'; v: number; t: number }
  | { kind: 'stale'; v: number; t: number; agoS: number };

export function readingOf(s: SessionState, id: SensorId): ReadingState {
  if (s.phase !== 'live' && s.phase !== 'ended') return { kind: 'waiting' };
  if (!s.supported.includes(id)) return { kind: 'unsupported' };
  const pts = s.series[id];
  const last = pts[pts.length - 1];
  if (!last) return { kind: 'waiting' };
  const ago = s.simT - last.t;
  if (s.phase === 'ended' || ago > STALE_AFTER_S) return { kind: 'stale', v: last.v, t: last.t, agoS: ago };
  return { kind: 'live', v: last.v, t: last.t };
}

export type LinkState = 'idle' | 'connecting' | 'connected' | 'lost' | 'ended';

export function linkOf(s: SessionState): LinkState {
  if (s.phase === 'idle') return 'idle';
  if (s.phase === 'connecting') return 'connecting';
  if (s.phase === 'ended') return 'ended';
  if (s.lastDataT === null || s.simT - s.lastDataT > STALE_AFTER_S) return 'lost';
  return 'connected';
}

export const useSession = <R,>(select: (s: SessionState) => R) => useStore(sessionStore, select);
export const clockOf = (s: Pick<SessionState, 'startedAtMs'>, t: number) => s.startedAtMs + t * 1000;
