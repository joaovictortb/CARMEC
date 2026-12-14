// Catálogo de sensores. Para adicionar um sensor: inclua aqui, em um sistema, e
// faça o simulador (src/sim/scenarios.ts) ou o provedor real emitir o valor.

export type SensorId =
  | 'rpm' | 'speed' | 'coolant' | 'load' | 'throttle' | 'iat' | 'fuel' | 'oilTemp' | 'oilLevel' | 'voltage' | 'trip'
  | 'maf' | 'fuelRate' | 'kml' | 'stft' | 'ltft' | 'runtime';
export type SystemId = 'arrefecimento' | 'motor' | 'combustivel' | 'eletrica';

export interface SensorDef {
  id: SensorId;
  label: string;
  /** Explicação em linguagem simples, sem sigla. */
  plain: string;
  unit: string;
  decimals: number;
  system: SystemId;
  /** Faixa usada só para desenhar eixos. Não é limite mecânico. */
  axis: [number, number];
  /** Quem informa o valor. */
  source: 'ecu' | 'adaptador' | 'app';
  /** Observação sobre disponibilidade real no OBD-II. */
  obdNote?: string;
}

export const SENSORS: Record<SensorId, SensorDef> = {
  coolant: {
    id: 'coolant', label: 'Líquido de arrefecimento', unit: '°C', decimals: 0, system: 'arrefecimento',
    plain: 'Temperatura do líquido que leva o calor do motor até o radiador.', axis: [20, 120], source: 'ecu',
  },
  iat: {
    id: 'iat', label: 'Ar de admissão', unit: '°C', decimals: 0, system: 'arrefecimento',
    plain: 'Temperatura do ar que entra no motor.', axis: [10, 70], source: 'ecu',
  },
  rpm: {
    id: 'rpm', label: 'Rotação do motor', unit: 'rpm', decimals: 0, system: 'motor',
    plain: 'Quantas voltas por minuto o motor está dando.', axis: [0, 6500], source: 'ecu',
  },
  speed: {
    id: 'speed', label: 'Velocidade', unit: 'km/h', decimals: 0, system: 'motor',
    plain: 'Velocidade do carro informada pela central.', axis: [0, 120], source: 'ecu',
  },
  load: {
    id: 'load', label: 'Carga do motor', unit: '%', decimals: 0, system: 'motor',
    plain: 'Quanto do esforço possível o motor está fazendo agora.', axis: [0, 100], source: 'ecu',
  },
  throttle: {
    id: 'throttle', label: 'Borboleta', unit: '%', decimals: 0, system: 'motor',
    plain: 'Quanto a borboleta de ar está aberta. Acompanha o pedal do acelerador.', axis: [0, 100], source: 'ecu',
  },
  voltage: {
    id: 'voltage', label: 'Tensão do sistema elétrico', unit: 'V', decimals: 1, system: 'eletrica',
    plain: 'Tensão informada pela central do motor. Com o motor ligado, mostra se o alternador está carregando.', axis: [11, 15], source: 'ecu',
    obdNote: 'Lida da central do motor (modo 01, PID 42), não do adaptador.',
  },
  trip: {
    id: 'trip', label: 'Distância na sessão', unit: 'km', decimals: 2, system: 'motor',
    plain: 'Quanto o carro andou nesta sessão, somando a velocidade ao longo do tempo.', axis: [0, 10], source: 'app',
    obdNote: 'Calculada pelo app a partir da velocidade. Não é o hodômetro do carro.',
  },
  maf: {
    id: 'maf', label: 'Fluxo de ar', unit: 'g/s', decimals: 1, system: 'motor',
    plain: 'Quanto ar o motor está aspirando. Base para estimar o consumo.', axis: [0, 40], source: 'ecu',
    obdNote: 'PID 10. Alguns motores informam pressão no coletor (MAP) em vez de fluxo de ar.',
  },
  runtime: {
    id: 'runtime', label: 'Motor ligado há', unit: 's', decimals: 0, system: 'motor',
    plain: 'Tempo desde a última partida, informado pela central.', axis: [0, 3600], source: 'ecu',
  },
  fuelRate: {
    id: 'fuelRate', label: 'Consumo por hora', unit: 'L/h', decimals: 1, system: 'combustivel',
    plain: 'Quantos litros por hora o motor está gastando agora.', axis: [0, 12], source: 'app',
    obdNote: 'Estimado pelo app a partir do fluxo de ar (gasolina, mistura 14,7:1).',
  },
  kml: {
    id: 'kml', label: 'Consumo instantâneo', unit: 'km/l', decimals: 1, system: 'combustivel',
    plain: 'Quantos quilômetros por litro o carro faria se mantivesse este ritmo.', axis: [0, 30], source: 'app',
    obdNote: 'Estimado pelo app a partir da velocidade e do consumo por hora.',
  },
  stft: {
    id: 'stft', label: 'Ajuste de mistura (curto prazo)', unit: '%', decimals: 1, system: 'combustivel',
    plain: 'Correção rápida que a central faz na quantidade de combustível. Varia o tempo todo.', axis: [-25, 25], source: 'ecu',
  },
  ltft: {
    id: 'ltft', label: 'Ajuste de mistura (longo prazo)', unit: '%', decimals: 1, system: 'combustivel',
    plain: 'Correção aprendida pela central ao longo do tempo. Valores altos e constantes indicam que ela compensa algo.', axis: [-25, 25], source: 'ecu',
  },
  fuel: {
    id: 'fuel', label: 'Nível de combustível', unit: '%', decimals: 0, system: 'combustivel',
    plain: 'Quanto combustível resta no tanque, em porcentagem.', axis: [0, 100], source: 'ecu',
  },
  oilTemp: {
    id: 'oilTemp', label: 'Temperatura do óleo', unit: '°C', decimals: 0, system: 'combustivel',
    plain: 'Temperatura do óleo do motor. Sobe mais devagar que a do líquido de arrefecimento.', axis: [20, 140], source: 'ecu',
    obdNote: 'PID padrão (5C), mas muitos carros não informam. Confirmar no Fiesta real.',
  },
  oilLevel: {
    id: 'oilLevel', label: 'Nível do óleo', unit: '%', decimals: 0, system: 'combustivel',
    plain: 'Quanto óleo há no cárter, em relação ao nível ideal.', axis: [0, 100], source: 'ecu',
    obdNote: 'Não existe PID padrão de nível de óleo. No carro real, provavelmente não virá pelo OBD genérico.',
  },
};

export interface SystemDef {
  id: SystemId;
  label: string;
  /** Região ilustrativa no carro. Não indica a posição exata da peça. */
  region: string;
  sensors: SensorId[];
  primary: SensorId;
}

export const SYSTEMS: Record<SystemId, SystemDef> = {
  arrefecimento: { id: 'arrefecimento', label: 'Arrefecimento', region: 'Capô', sensors: ['coolant', 'iat'], primary: 'coolant' },
  motor: { id: 'motor', label: 'Motor e condução', region: 'Cabine', sensors: ['speed', 'rpm', 'throttle', 'load', 'maf', 'runtime', 'trip'], primary: 'speed' },
  combustivel: { id: 'combustivel', label: 'Combustível e mistura', region: 'Traseira', sensors: ['fuel', 'kml', 'fuelRate', 'ltft', 'stft', 'oilTemp', 'oilLevel'], primary: 'fuel' },
  eletrica: { id: 'eletrica', label: 'Bateria e elétrica', region: 'Dianteira esquerda', sensors: ['voltage'], primary: 'voltage' },
};

export const SENSOR_IDS = Object.keys(SENSORS) as SensorId[];

export function formatValue(id: SensorId, v: number): string {
  const d = SENSORS[id].decimals;
  return v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function formatClock(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function formatAgo(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

export const VEHICLE = {
  name: 'Ford New Fiesta',
  detail: '2014 · 1.5',
  // O modelo 3D representa um Fiesta ST. Só a carroceria é usada; o perfil
  // mecânico é o do 1.5. Não importar potência, turbo ou sensores do ST.
  modelNote: 'Modelo 3D provisório (procedural). Asset final: Fiesta ST de Ddiaz Design, CC BY-NC-SA.',
};
