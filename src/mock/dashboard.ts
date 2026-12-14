/**
 * Textos e registros iniciais do painel (carmec/index.html). As leituras do
 * carro NÃO ficam aqui: vêm do provedor OBD simulado em `src/obd/`.
 */

export type Tone = 'ok' | 'warn' | 'error';

export interface Trip {
  id: string;
  route: string;
  date: string;
  km: number;
  minutes: number;
}

/** Viagens anteriores (simuladas). A viagem da sessão é somada ao fechar com "Nova viagem". */
export const initialTrips: Trip[] = [
  { id: 'seed-t1', route: 'Casa → Av. das Nações', date: 'Hoje', km: 8.4, minutes: 15 },
  { id: 'seed-t2', route: 'Av. das Nações → Centro', date: 'Ontem', km: 12.6, minutes: 24 },
  { id: 'seed-t3', route: 'Centro → Casa', date: '13/12/2026', km: 10.2, minutes: 19 },
];

/** Totais do mês antes das viagens desta sessão. */
export const monthBase = { km: 684, trips: 18, minutes: 21 * 60 + 40, kml: 11.8 };

export interface Track {
  title: string;
  artist: string;
  album: string;
  durationS: number;
}

/** Fila da multimídia (Bluetooth) mostrada no cartão de música. Sem áudio real nesta versão. */
export const playlist: Track[] = [
  { title: 'Trap Brasil', artist: 'Capital do Grave', album: 'Noite na Marginal', durationS: 194 },
  { title: 'Faixa da Esquerda', artist: 'Capital do Grave', album: 'Noite na Marginal', durationS: 211 },
  { title: 'Ponte Estaiada', artist: 'Linha Amarela', album: 'Sinal Aberto', durationS: 176 },
  { title: 'Rodízio Livre', artist: 'Linha Amarela', album: 'Sinal Aberto', durationS: 229 },
];

export interface VehicleForm {
  make: string;
  model: string;
  year: string;
  engine: string;
}

export const settingsToggles = [
  { id: 'conexao', title: 'Conexão com o adaptador' },
  { id: 'autoUpdate', title: 'Atualização automática' },
  { id: 'tempAlerts', title: 'Alertas de temperatura' },
  { id: 'maintenanceAlerts', title: 'Alertas de manutenção' },
  { id: 'faultNotifications', title: 'Alertas de diagnóstico' },
] as const;

export type ToggleId = (typeof settingsToggles)[number]['id'];

export const toastMessages = {
  scanOk: 'Diagnóstico concluído: nenhum problema encontrado.',
  serviceAdded: 'Serviço adicionado ao histórico.',
  tripStarted: 'Nova viagem iniciada.',
  saved: 'Configurações salvas.',
  reconnected: 'Reconectando ao dispositivo OBD…',
  exported: 'CSV de telemetria exportado.',
} as const;
