/**
 * Catálogo dos PIDs OBD-II (SAE J1979) que a central do Ford New Fiesta 1.5 16V
 * Sigma Ti-VCT flex (2014, protocolo ISO 15765-4 CAN 11 bit 500 kbaud) costuma
 * responder no modo 01. Lista de referência para a simulação: confirmar com
 * `0100`/`0120`/`0140` no carro real, pois a resposta varia por calibração.
 */

export type PidKey =
  | 'monitorStatus'
  | 'fuelSystem'
  | 'load'
  | 'coolant'
  | 'stft'
  | 'ltft'
  | 'map'
  | 'rpm'
  | 'speed'
  | 'timing'
  | 'iat'
  | 'maf'
  | 'throttle'
  | 'o2s1'
  | 'o2s2'
  | 'obdStandard'
  | 'runtime'
  | 'distanceMil'
  | 'evapPurge'
  | 'fuelLevel'
  | 'warmups'
  | 'distanceCleared'
  | 'baro'
  | 'catTemp'
  | 'moduleVoltage'
  | 'absLoad'
  | 'lambda'
  | 'relThrottle'
  | 'ambient'
  | 'throttleB'
  | 'pedalD'
  | 'pedalE'
  | 'throttleCmd'
  | 'fuelType'
  | 'ethanol'
  // Calculados pelo app (não são PIDs):
  | 'gear'
  | 'fuelRate'
  | 'kml';

export type PidGroup = 'motor' | 'ar' | 'combustivel' | 'emissoes' | 'eletrica' | 'status' | 'app';

export interface PidDef {
  key: PidKey;
  /** Modo + PID em hexadecimal, ex.: "01 0C". Vazio para valores calculados pelo app. */
  code: string;
  label: string;
  unit: string;
  decimals: number;
  group: PidGroup;
}

const d = (key: PidKey, code: string, label: string, unit: string, decimals: number, group: PidGroup): PidDef => ({
  key,
  code,
  label,
  unit,
  decimals,
  group,
});

export const PIDS: Record<PidKey, PidDef> = {
  monitorStatus: d('monitorStatus', '01 01', 'Status dos monitores (MIL e DTCs)', '', 0, 'status'),
  fuelSystem: d('fuelSystem', '01 03', 'Estado do sistema de combustível', '', 0, 'combustivel'),
  load: d('load', '01 04', 'Carga calculada do motor', '%', 1, 'motor'),
  coolant: d('coolant', '01 05', 'Temperatura do líquido de arrefecimento', '°C', 0, 'motor'),
  stft: d('stft', '01 06', 'Ajuste de combustível curto prazo (banco 1)', '%', 1, 'combustivel'),
  ltft: d('ltft', '01 07', 'Ajuste de combustível longo prazo (banco 1)', '%', 1, 'combustivel'),
  map: d('map', '01 0B', 'Pressão absoluta do coletor (MAP)', 'kPa', 0, 'ar'),
  rpm: d('rpm', '01 0C', 'Rotação do motor', 'RPM', 0, 'motor'),
  speed: d('speed', '01 0D', 'Velocidade do veículo', 'km/h', 0, 'motor'),
  timing: d('timing', '01 0E', 'Avanço de ignição', '°', 1, 'motor'),
  iat: d('iat', '01 0F', 'Temperatura do ar de admissão', '°C', 0, 'ar'),
  maf: d('maf', '01 10', 'Fluxo de ar (MAF)', 'g/s', 1, 'ar'),
  throttle: d('throttle', '01 11', 'Posição absoluta da borboleta', '%', 1, 'motor'),
  o2s1: d('o2s1', '01 14', 'Sonda lambda B1S1 (pré-catalisador)', 'V', 3, 'emissoes'),
  o2s2: d('o2s2', '01 15', 'Sonda lambda B1S2 (pós-catalisador)', 'V', 3, 'emissoes'),
  obdStandard: d('obdStandard', '01 1C', 'Norma OBD do veículo', '', 0, 'status'),
  runtime: d('runtime', '01 1F', 'Tempo desde a partida', 's', 0, 'motor'),
  distanceMil: d('distanceMil', '01 21', 'Distância com luz de anomalia acesa', 'km', 0, 'status'),
  evapPurge: d('evapPurge', '01 2E', 'Purga do canister comandada', '%', 1, 'emissoes'),
  fuelLevel: d('fuelLevel', '01 2F', 'Nível de combustível', '%', 1, 'combustivel'),
  warmups: d('warmups', '01 30', 'Aquecimentos desde a limpeza de códigos', '', 0, 'status'),
  distanceCleared: d('distanceCleared', '01 31', 'Distância desde a limpeza de códigos', 'km', 0, 'status'),
  baro: d('baro', '01 33', 'Pressão barométrica', 'kPa', 0, 'ar'),
  catTemp: d('catTemp', '01 3C', 'Temperatura do catalisador B1S1', '°C', 0, 'emissoes'),
  moduleVoltage: d('moduleVoltage', '01 42', 'Tensão do módulo de controle', 'V', 2, 'eletrica'),
  absLoad: d('absLoad', '01 43', 'Carga absoluta', '%', 1, 'motor'),
  lambda: d('lambda', '01 44', 'Lambda comandado', 'λ', 3, 'combustivel'),
  relThrottle: d('relThrottle', '01 45', 'Posição relativa da borboleta', '%', 1, 'motor'),
  ambient: d('ambient', '01 46', 'Temperatura ambiente', '°C', 0, 'ar'),
  throttleB: d('throttleB', '01 47', 'Posição absoluta da borboleta B', '%', 1, 'motor'),
  pedalD: d('pedalD', '01 49', 'Posição do pedal do acelerador D', '%', 1, 'motor'),
  pedalE: d('pedalE', '01 4A', 'Posição do pedal do acelerador E', '%', 1, 'motor'),
  throttleCmd: d('throttleCmd', '01 4C', 'Atuador da borboleta comandado', '%', 1, 'motor'),
  fuelType: d('fuelType', '01 51', 'Tipo de combustível', '', 0, 'combustivel'),
  ethanol: d('ethanol', '01 52', 'Porcentagem de etanol', '%', 0, 'combustivel'),
  gear: d('gear', '', 'Marcha estimada', '', 0, 'app'),
  fuelRate: d('fuelRate', '', 'Consumo por hora (estimado)', 'L/h', 1, 'app'),
  kml: d('kml', '', 'Consumo instantâneo (estimado)', 'km/l', 1, 'app'),
};

/** Ordem de varredura do adaptador (o que a simulação "pergunta" a cada ciclo). */
export const POLLED: PidKey[] = (Object.keys(PIDS) as PidKey[]).filter((k) => PIDS[k].code.startsWith('01'));

export const GROUP_LABEL: Record<PidGroup, string> = {
  motor: 'Motor',
  ar: 'Admissão de ar',
  combustivel: 'Combustível',
  emissoes: 'Emissões',
  eletrica: 'Elétrica',
  status: 'Estado OBD',
  app: 'Calculado pelo app',
};

export function fmt(n: number, decimals = 0): string {
  // Evita "-0,0" quando o valor arredondado é zero.
  if (Math.abs(n) < 0.5 / 10 ** decimals) n = 0;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Texto exibido para um PID, incluindo os que são enumerações. */
export function formatPid(key: PidKey, value: number): string {
  const def = PIDS[key];
  switch (key) {
    case 'monitorStatus':
      return value ? 'MIL acesa' : 'MIL apagada';
    case 'fuelSystem':
      return value === 2 ? 'Malha fechada' : value === 4 ? 'Malha aberta (corte/desaceleração)' : 'Malha aberta (aquecimento)';
    case 'obdStandard':
      return 'EOBD / OBD-BR2';
    case 'fuelType':
      return 'Flex (gasolina/etanol)';
    case 'gear':
      return value === 0 ? 'Neutro' : `${value}ª`;
    case 'runtime': {
      const m = Math.floor(value / 60);
      return `${m} min ${String(Math.floor(value % 60)).padStart(2, '0')} s`;
    }
    default:
      return def.unit ? `${fmt(value, def.decimals)} ${def.unit}` : fmt(value, def.decimals);
  }
}
