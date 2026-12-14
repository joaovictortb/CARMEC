// Cenários do simulador. Funções puras de tempo: o mesmo cenário gera sempre os
// mesmos valores, então qualquer alerta é reproduzível. Sensor ausente no objeto
// retornado = o carro não informa esse parâmetro (nunca vale zero).

import type { SensorId } from '../domain/sensors';

export type ScenarioId = 'parado' | 'normal' | 'estrada' | 'ocorrencia' | 'combustivel' | 'falha' | 'bateria' | 'sinal' | 'sensor';

export interface SimDtc { code: string; status: 'pendente' | 'confirmado' }

export interface Scenario {
  id: ScenarioId;
  label: string;
  summary: string;
  duration: number; // segundos simulados
  /** Ponto sugerido para "avançar até a ocorrência". */
  jumpTo?: number;
  sample(t: number): Partial<Record<SensorId, number>>;
  /** false = nenhum dado chega neste instante. */
  linked(t: number): boolean;
  /** Códigos de falha que a central informa neste instante. */
  dtcs(t: number): SimDtc[];
}

const wob = (t: number, a: number, f: number) => a * Math.sin(t * f) * Math.cos(t * f * 0.37 + 1);
const smooth = (k: number) => k * k * (3 - 2 * k);

type Route = 'parado' | 'cidade' | 'estrada';

// Cidade: partida, marcha lenta, saída, trânsito, semáforo, nova saída, parada. Repete a cada 300 s.
const CITY: [number, number][] = [
  [0, 0], [6, 0], [30, 0], [52, 38], [75, 52], [100, 50], [118, 0], [146, 0],
  [172, 46], [205, 58], [236, 40], [258, 0], [300, 0],
];
// Estrada: aquece parado, acelera até a rodovia, cruzeiro com pequenas variações e uma ultrapassagem.
const ROAD: [number, number][] = [
  [0, 0], [25, 0], [45, 40], [70, 80], [95, 102], [160, 108], [175, 118], [190, 106], [300, 104], [360, 98], [420, 106],
];

function keyed(keys: [number, number][], t: number, loop: number) {
  const tt = t % loop;
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (tt <= t1) {
      const [t0, v0] = keys[i - 1];
      const e = smooth((tt - t0) / (t1 - t0));
      return Math.max(0, v0 + (v1 - v0) * e + (v0 + v1 > 0 ? wob(tt, 0.8, 0.9) : 0));
    }
  }
  return keys[keys.length - 1][1];
}

function speedAt(route: Route, t: number) {
  if (route === 'parado') return 0;
  if (route === 'cidade') return keyed(CITY, t, 300);
  return t < 420 ? keyed(ROAD, t, 1e9) : 104 + wob(t, 4, 0.05) + wob(t, 1, 0.7);
}

/** Rotação pela marcha (5 marchas, relações aproximadas de um hatch 1.5). */
function rpmAt(t: number, speed: number) {
  if (t < 3) return 0; // motor desligado: zero real
  if (t < 6) return 1250 - (t - 3) * 60; // partida
  // Marcha lenta: começa alta com o motor frio e assenta em ~840 rpm.
  const idle = 840 + 240 * Math.exp(-(t - 6) / 8) + wob(t, 12, 1.3);
  if (speed < 2) return idle;
  const upshift = [0, 22, 38, 55, 75];
  let g = 1;
  while (g < 5 && speed > upshift[g]) g++;
  const ratio = [0, 108, 66, 46, 35, 24.5][g];
  return Math.max(idle, speed * ratio + 500 + wob(t, 40, 1.7));
}

const coolantBase = (t: number) => 90 - 62 * Math.exp(-t / 85);

interface Opts {
  id: ScenarioId; label: string; summary: string; route: Route;
  duration?: number; jumpTo?: number;
  overheat?: boolean; lossAt?: number; noFuel?: boolean;
  fuelStart?: number; fuelDrainPerS?: number;
  lean?: boolean; alternatorFailAt?: number;
}

function build(o: Opts): Scenario {
  const tripCache: number[] = [0];
  const fuelCache: number[] = [0];
  const tripAt = (t: number) => {
    const n = Math.floor(t);
    for (let i = tripCache.length; i <= n; i++) tripCache[i] = tripCache[i - 1] + speedAt(o.route, i) / 3600;
    return tripCache[n];
  };

  const core = (t: number) => {
    const speed = speedAt(o.route, t);
    const accel = speedAt(o.route, t + 1) - speed;
    const rpm = rpmAt(t, speed);
    const running = t >= 3;
    const load = !running ? 0 : Math.min(95, Math.max(15, 17 + speed * 0.28 + Math.max(0, accel) * 9 + wob(t, 2, 1.1)));
    const maf = running ? Math.max(0, rpm * (load / 100) * 0.0165 + wob(t, 0.15, 2.1)) : 0;
    return { speed, accel, rpm, running, load, maf };
  };
  /** Litros consumidos desde o início: soma do fluxo de ar convertido em gasolina (14,7:1, 745 g/L). */
  const fuelUsedAt = (t: number) => {
    const n = Math.floor(t);
    for (let i = fuelCache.length; i <= n; i++) fuelCache[i] = fuelCache[i - 1] + core(i).maf / 14.7 / 745;
    return fuelCache[n];
  };

  return {
    id: o.id, label: o.label, summary: o.summary, duration: o.duration ?? 3600, jumpTo: o.jumpTo,
    linked: (t) => (o.lossAt === undefined ? true : t < o.lossAt),
    dtcs(t) {
      const out: SimDtc[] = [];
      if (o.lean && t >= 150) out.push({ code: 'P0171', status: t >= 200 ? 'confirmado' : 'pendente' });
      if (o.alternatorFailAt !== undefined && t >= o.alternatorFailAt + 150) out.push({ code: 'P0562', status: 'pendente' });
      return out;
    },
    sample(t) {
      const { speed, accel, rpm, running, load, maf } = core(t);
      const extra = o.overheat && t > 170 ? Math.min(21, (t - 170) * 0.3) : 0;
      const coolant = coolantBase(t) + wob(t, 0.25, 0.5) + extra;
      const throttle = !running ? 0 : speed < 2 && accel <= 0 ? 1.5 + wob(t, 0.4, 2) : Math.min(68, Math.max(3, 6 + speed * 0.16 + Math.max(0, accel) * 11 + wob(t, 1.5, 1.4)));
      const fuelRate = (maf / 14.7 / 745) * 3600; // L/h
      let voltage = !running ? 12.45 : t < 8 ? 13.2 + (t - 3) * 0.16 : 14.15 + wob(t, 0.06, 0.8) - (speed < 2 ? 0.08 : 0);
      if (o.alternatorFailAt !== undefined && t > o.alternatorFailAt) voltage = Math.max(11.6, 14.1 - (t - o.alternatorFailAt) * 0.014) + wob(t, 0.03, 0.9);
      const ltft = o.lean ? 2 + Math.min(15, Math.max(0, t - 60) * 0.125) : 1.6 + wob(t, 0.3, 0.02);
      const out: Partial<Record<SensorId, number>> = {
        rpm, speed, coolant, throttle, maf, voltage, ltft, fuelRate,
        iat: 30 + Math.min(10, t / 30) + load * 0.02,
        runtime: running ? t - 3 : 0,
        trip: tripAt(t),
        kml: speed < 1 ? 0 : Math.min(40, speed / Math.max(0.3, fuelRate)),
        stft: running ? wob(t, 3.2, 1.9) + (o.lean ? 4 : 0) : 0,
      };
      if (o.noFuel) {
        delete out.kml; delete out.fuelRate; delete out.maf;
      } else {
        out.fuel = Math.max(0, (o.fuelStart ?? 62) - (fuelUsedAt(t) / 51) * 100 - (o.fuelDrainPerS ?? 0) * t);
        out.load = load;
        out.oilTemp = 90 - 66 * Math.exp(-t / 150) + extra * 0.55 + wob(t, 0.2, 0.3);
        out.oilLevel = 82 + wob(t, 0.3, 0.05); // simulado: não existe PID padrão para isso
      }
      return out;
    },
  };
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  parado: build({ id: 'parado', route: 'parado', label: 'Parado na garagem', jumpTo: 90, summary: 'Motor em marcha lenta, carro parado. Bom para ver o carro e o mecânico com calma.' }),
  normal: build({ id: 'normal', route: 'cidade', label: 'Trajeto na cidade', summary: 'Partida a frio, trânsito e semáforos, em loop contínuo.' }),
  estrada: build({ id: 'estrada', route: 'estrada', jumpTo: 120, label: 'Estrada', summary: 'Sai da garagem, entra na rodovia e segue a 100–110 km/h em quinta.' }),
  ocorrencia: build({ id: 'ocorrencia', route: 'cidade', duration: 300, jumpTo: 180, overheat: true, label: 'Superaquecimento', summary: 'Depois do segundo semáforo, a temperatura do líquido sobe sem estabilizar.' }),
  combustivel: build({ id: 'combustivel', route: 'estrada', fuelStart: 13.8, fuelDrainPerS: 0.012, jumpTo: 95, label: 'Reserva de combustível', summary: 'Estrada com o tanque quase vazio; o nível entra na reserva.' }),
  falha: build({ id: 'falha', route: 'cidade', lean: true, jumpTo: 190, label: 'Código de falha P0171', summary: 'O ajuste de mistura sobe e a central registra P0171 (mistura pobre).' }),
  bateria: build({ id: 'bateria', route: 'cidade', alternatorFailAt: 60, jumpTo: 150, label: 'Bateria sem carga', summary: 'A partir de 60 s a tensão cai com o motor ligado, como se o alternador parasse.' }),
  sinal: build({ id: 'sinal', route: 'cidade', lossAt: 95, jumpTo: 85, label: 'Perda de conexão', summary: 'O Bluetooth cai aos 95 s e os dados param de chegar.' }),
  sensor: build({ id: 'sensor', route: 'cidade', noFuel: true, label: 'Sensor indisponível', summary: 'O carro não informa combustível, carga, fluxo de ar nem dados do óleo.' }),
};

export const SCENARIO_LIST = Object.values(SCENARIOS);
