// Computador de bordo e estado dos sistemas, derivados só das leituras da sessão.

import { dtcInfo } from '../domain/dtc';
import type { SystemId } from '../domain/sensors';
import { linkOf, readingOf, type SessionState } from '../store/session';

export interface Trip {
  durationS: number;
  distanceKm: number;
  avgKmh: number | null;
  maxKmh: number | null;
  fuelUsedL: number | null;
  avgKml: number | null;
  /** Autonomia estimada em km. null quando não há nível de combustível. */
  rangeKm: number | null;
  rangeBasis: 'sessao' | 'referencia';
}

/** Consumo de referência quando a sessão ainda é curta (valor do simulador, não da Ford). */
const REF_KML = 11;

export function tripOf(s: SessionState, tankL: number): Trip {
  const durationS = s.simT;
  const distanceKm = s.series.trip.at(-1)?.v ?? 0;
  const speeds = s.series.speed;
  const maxKmh = speeds.length ? Math.max(...speeds.map((p) => p.v)) : null;
  const avgKmh = durationS > 0 && speeds.length ? (distanceKm / durationS) * 3600 : null;
  const fr = s.series.fuelRate;
  const fuelUsedL = fr.length ? fr.reduce((a, p) => a + p.v / 3600, 0) : null;
  const avgKml = fuelUsedL && fuelUsedL > 0.02 && distanceKm > 0.3 ? distanceKm / fuelUsedL : null;
  const fuel = s.series.fuel.at(-1)?.v;
  const kml = avgKml ?? REF_KML;
  return {
    durationS, distanceKm, avgKmh, maxKmh, fuelUsedL, avgKml,
    rangeKm: fuel === undefined ? null : (fuel / 100) * tankL * kml,
    rangeBasis: avgKml ? 'sessao' : 'referencia',
  };
}

export type Health = 'ok' | 'atencao' | 'alerta' | 'sem-dado' | 'desconhecido';

export interface SystemHealth { id: SystemId | 'codigos'; label: string; state: Health; detail: string }

const worst = (a: Health, b: Health): Health => {
  const order: Health[] = ['ok', 'sem-dado', 'desconhecido', 'atencao', 'alerta'];
  return order.indexOf(b) > order.indexOf(a) ? b : a;
};

/** Estado por sistema: só diz "sem ocorrência" (nunca "saudável"), porque o CarMec só sabe o que as regras viram. */
export function healthOf(s: SessionState): SystemHealth[] {
  const lost = linkOf(s) === 'lost';
  const byEvents = (ids: string[]): Health =>
    s.events.filter((e) => ids.includes(e.sensor)).reduce<Health>((h, e) => worst(h, e.severity === 'alerta' ? 'alerta' : 'atencao'), 'ok');
  const sys = (id: SystemId, label: string, sensors: string[], okDetail: string): SystemHealth => {
    const supported = sensors.some((x) => s.supported.includes(x as never));
    let state: Health = supported ? byEvents(sensors) : 'sem-dado';
    if (lost && state === 'ok') state = 'desconhecido';
    const ev = s.events.filter((e) => sensors.includes(e.sensor)).at(-1);
    return { id, label, state, detail: !supported ? 'O carro não informa' : ev ? ev.title : lost ? 'Sem dados agora' : okDetail };
  };
  const confirmed = s.dtcs.filter((d) => d.status === 'confirmado');
  const codes: SystemHealth = {
    id: 'codigos', label: 'Códigos de falha',
    state: s.dtcs.length === 0 ? (lost ? 'desconhecido' : 'ok') : confirmed.length ? 'alerta' : 'atencao',
    detail: s.dtcs.length === 0 ? 'Nenhum código lido' : s.dtcs.map((d) => `${d.code} ${d.status} · ${dtcInfo(d.code).title.toLowerCase()}`).join('; '),
  };
  const v = readingOf(s, 'voltage');
  return [
    codes,
    sys('arrefecimento', 'Arrefecimento', ['coolant', 'iat'], 'Sem ocorrência'),
    sys('eletrica', 'Bateria e elétrica', ['voltage'], v.kind === 'live' ? (v.v >= 13 ? 'Alternador carregando' : 'Sem ocorrência') : 'Sem ocorrência'),
    sys('combustivel', 'Combustível e mistura', ['fuel', 'ltft', 'stft'], 'Sem ocorrência'),
    sys('motor', 'Motor e condução', ['rpm', 'load', 'maf'], 'Sem ocorrência'),
  ];
}

export function formatDuration(s: number) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  if (m < 60) return `${m}:${String(sec).padStart(2, '0')}`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}
