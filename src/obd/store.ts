import { routeMeters, speedLimitAt } from '../mock/route';
import { createStore, useStore } from '../store/createStore';
import { initialEngine, readPids, stepEngine, type EngineState } from './engine';
import { INITIAL_MAINTENANCE, todayIso, type MaintenanceId, type MaintenanceItem } from './maintenance';
import { POLLED, type PidKey } from './pids';
import { applyFaults, drivingPatch, type DrivingMode, type FaultId } from './simulation';
import { FIESTA } from './vehicle';

/**
 * Provedor OBD simulado. Mantém a mesma forma que um provedor real teria:
 * estado do link, log do adaptador, leituras do modo 01, DTCs (modos 03/07),
 * prontidão dos monitores e limpeza de códigos (modo 04).
 */

export type Link = 'disconnected' | 'connecting' | 'connected';
export type DtcState = 'confirmado' | 'pendente';
export type ReadinessStatus = 'completo' | 'incompleto' | 'nao_suportado';

export interface Dtc {
  code: string;
  state: DtcState;
  /** Dados congelados no momento da falha (modo 02). */
  freeze?: Partial<Record<PidKey, number>>;
}

export interface Readiness {
  id: string;
  label: string;
  status: ReadinessStatus;
}

export interface LogLine {
  at: number;
  text: string;
}

export interface ObdState {
  link: Link;
  log: LogLine[];
  packets: number;
  lastUpdate: number | null;
  paused: boolean;
  engine: EngineState;
  values: Record<PidKey, number> | null;
  rpmHistory: number[];
  coolantHistory: number[];
  speedHistory: number[];
  /** Consumo instantâneo (km/l); 0 com o carro parado. */
  kmlHistory: number[];
  dtcs: Dtc[];
  readiness: Readiness[];
  warmups: number;
  clearedAtKm: number;
  maintenance: MaintenanceItem[];
  scanning: boolean;
  lastScanAt: number | null;
  /** Situação de condução simulada ('auto' = ciclo normal). */
  driving: DrivingMode;
  /** Falhas simuladas ativas. */
  faults: FaultId[];
}

const TICK_MS = 500;
const HISTORY = 120; // 60 s
const INITIAL_READINESS: Readiness[] = [
  { id: 'misfire', label: 'Falha de combustão', status: 'completo' },
  { id: 'fuel', label: 'Sistema de combustível', status: 'completo' },
  { id: 'components', label: 'Componentes abrangentes', status: 'completo' },
  { id: 'catalyst', label: 'Catalisador', status: 'completo' },
  { id: 'heatedCat', label: 'Catalisador aquecido', status: 'nao_suportado' },
  { id: 'evap', label: 'Sistema evaporativo (EVAP)', status: 'incompleto' },
  { id: 'o2', label: 'Sonda lambda', status: 'completo' },
  { id: 'o2Heater', label: 'Aquecedor da sonda lambda', status: 'completo' },
  { id: 'egr', label: 'EGR / VVT', status: 'nao_suportado' },
];

const engine0 = initialEngine(FIESTA.initialOdometerKm);

export const obdStore = createStore<ObdState>({
  link: 'disconnected',
  log: [],
  packets: 0,
  lastUpdate: null,
  paused: false,
  engine: engine0,
  values: null,
  rpmHistory: [],
  coolantHistory: [],
  speedHistory: [],
  kmlHistory: [],
  dtcs: [{ code: 'P0456', state: 'pendente', freeze: { rpm: 812, coolant: 91, speed: 0, load: 19, fuelLevel: 64 } }],
  readiness: INITIAL_READINESS,
  warmups: 87,
  clearedAtKm: FIESTA.initialOdometerKm - 3412,
  maintenance: INITIAL_MAINTENANCE,
  scanning: false,
  lastScanAt: null,
  driving: 'auto',
  faults: [],
});

export const useObd = <R,>(select: (s: ObdState) => R) => useStore(obdStore, select);

const push = (arr: number[], v: number) => (arr.length >= HISTORY ? [...arr.slice(1), v] : [...arr, v]);

let timer: ReturnType<typeof setInterval> | null = null;
let pending: ReturnType<typeof setTimeout>[] = [];

function log(text: string) {
  obdStore.set((s) => ({ log: [...s.log.slice(-29), { at: Date.now(), text }] }));
}

function tick() {
  const s = obdStore.get();
  if (s.link !== 'connected' || s.paused) return;
  // O motorista simulado segue o limite da via do trajeto de demonstração (com folga de até 4 km/h).
  const forced = drivingPatch(s.engine, s.driving);
  const engine = forced
    ? stepEngine({ ...s.engine, ...forced }, TICK_MS / 1000)
    : stepEngine(s.engine, TICK_MS / 1000, speedLimitAt(routeMeters(s.engine.tripKm)) + 4);
  const values = applyFaults(
    readPids(engine, {
      milOn: s.dtcs.some((d) => d.state === 'confirmado'),
      warmups: s.warmups,
      distanceClearedKm: engine.odometerKm - s.clearedAtKm,
    }),
    s.faults,
  );
  obdStore.set({
    engine,
    values,
    packets: s.packets + POLLED.length,
    lastUpdate: Date.now(),
    rpmHistory: push(s.rpmHistory, values.rpm),
    coolantHistory: push(s.coolantHistory, values.coolant),
    speedHistory: push(s.speedHistory, values.speed),
    kmlHistory: push(s.kmlHistory, values.speed > 3 ? values.kml : 0),
  });
}

function clearPending() {
  pending.forEach(clearTimeout);
  pending = [];
}

const HANDSHAKE: [number, string][] = [
  [0, 'Procurando adaptador OBD-II via Bluetooth…'],
  [500, `${FIESTA.adapter.chip} encontrado (“${FIESTA.adapter.name}”)`],
  [900, 'ATZ · adaptador reiniciado'],
  [1200, 'ATE0 ATL0 ATS0 · eco e espaços desligados'],
  [1500, 'ATSP0 · protocolo automático'],
  [1900, '0100 · PIDs suportados: BE3FA813'],
  [2200, `Protocolo detectado: ${FIESTA.protocol}`],
  [2500, `0902 · VIN ${FIESTA.vin}`],
  [2800, '0101 · MIL apagada · 1 código pendente'],
];

export const obd = {
  connect() {
    const s = obdStore.get();
    if (s.link !== 'disconnected') return;
    clearPending();
    obdStore.set({ link: 'connecting', log: [] });
    for (const [delay, text] of HANDSHAKE) pending.push(setTimeout(() => log(text), delay));
    pending.push(
      setTimeout(() => {
        obdStore.set({ link: 'connected' });
        log('Conectado · lendo dados ao vivo');
        tick();
      }, 3100),
    );
  },

  disconnect() {
    clearPending();
    obdStore.set({ link: 'disconnected' });
    log('Conexão encerrada pelo usuário');
  },

  setPaused(paused: boolean) {
    obdStore.set({ paused });
  },

  /** Inicia o ciclo de leitura e conecta. Devolve a função de parada. */
  start() {
    if (!timer) timer = setInterval(tick, TICK_MS);
    obd.connect();
    return () => {
      if (timer) clearInterval(timer);
      timer = null;
      clearPending();
    };
  },

  /** Varredura completa: modos 01 (monitores), 03 e 07. */
  scan(): Promise<{ confirmed: number; pending: number } | null> {
    const s = obdStore.get();
    if (s.link !== 'connected' || s.scanning) return Promise.resolve(null);
    obdStore.set({ scanning: true });
    log('03 · lendo códigos confirmados…');
    return new Promise((resolve) => {
      pending.push(setTimeout(() => log('07 · lendo códigos pendentes…'), 800));
      pending.push(setTimeout(() => log('0101 / 0141 · prontidão dos monitores'), 1600));
      pending.push(
        setTimeout(() => {
          const now = obdStore.get();
          const confirmed = now.dtcs.filter((d) => d.state === 'confirmado').length;
          const pend = now.dtcs.length - confirmed;
          obdStore.set({ scanning: false, lastScanAt: Date.now() });
          log(`Varredura concluída · ${confirmed} confirmado(s), ${pend} pendente(s)`);
          resolve({ confirmed, pending: pend });
        }, 2400),
      );
    });
  },

  /** Modo 04: apaga códigos e zera os monitores, como na central real. */
  clearCodes(): boolean {
    const s = obdStore.get();
    if (s.link !== 'connected') return false;
    obdStore.set({
      dtcs: [],
      warmups: 0,
      clearedAtKm: s.engine.odometerKm,
      readiness: s.readiness.map((r) => (r.status === 'nao_suportado' ? r : { ...r, status: r.id === 'components' ? 'completo' : 'incompleto' })),
    });
    log('04 · códigos apagados e monitores reiniciados');
    return true;
  },

  /** Fecha a viagem atual (computador de bordo) e começa outra do zero. */
  endTrip(): { km: number; seconds: number; fuelL: number } {
    const e = obdStore.get().engine;
    const trip = { km: e.tripKm, seconds: e.tripSeconds, fuelL: e.tripFuelL };
    obdStore.set({ engine: { ...e, tripKm: 0, tripSeconds: 0, tripFuelL: 0, maxSpeed: 0 } });
    log('Computador de bordo: nova viagem iniciada');
    return trip;
  },

  /** Escolhe a situação de condução simulada. */
  setDriving(driving: DrivingMode) {
    obdStore.set({ driving });
    log(`Simulação: condução "${driving}"`);
  },

  /** Liga ou desliga uma falha simulada. A falha de ignição também entra na lista de códigos. */
  toggleFault(id: FaultId) {
    const s = obdStore.get();
    const on = !s.faults.includes(id);
    const faults = on ? [...s.faults, id] : s.faults.filter((f) => f !== id);
    const dtcs =
      id !== 'falha-ignicao'
        ? s.dtcs
        : on
          ? [...s.dtcs.filter((d) => d.code !== 'P0300'), { code: 'P0300', state: 'confirmado' as const }]
          : s.dtcs.filter((d) => d.code !== 'P0300');
    obdStore.set({ faults, dtcs });
    log(`Simulação: falha ${on ? 'ligada' : 'desligada'}`);
  },

  reconnect() {
    obd.disconnect();
    obd.connect();
  },

  markMaintenanceDone(id: MaintenanceId) {
    const s = obdStore.get();
    const km = Math.round(s.engine.odometerKm);
    obdStore.set({
      maintenance: s.maintenance.map((m) => (m.id === id ? { ...m, lastKm: km, lastDate: todayIso() } : m)),
    });
    return km;
  },
};
