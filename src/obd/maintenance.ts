/**
 * Plano de manutenção de referência do Fiesta 1.5 (revisões a cada 10.000 km ou
 * 12 meses). Intervalos são referência e devem ser confirmados no manual.
 * Os registros iniciais são simulados.
 */

export type MaintenanceId = 'oil' | 'airFilter' | 'fuelFilter' | 'sparkPlugs' | 'brakeFluid' | 'coolantFluid' | 'timingBelt' | 'tireRotation' | 'battery';

export interface MaintenanceItem {
  id: MaintenanceId;
  label: string;
  /** Intervalo em km (0 = só por tempo). */
  everyKm: number;
  /** Intervalo em meses (0 = só por km). */
  everyMonths: number;
  lastKm: number;
  /** Data ISO (yyyy-mm-dd). */
  lastDate: string;
  hint: string;
}

export const INITIAL_MAINTENANCE: MaintenanceItem[] = [
  { id: 'oil', label: 'Óleo do motor e filtro', everyKm: 10000, everyMonths: 12, lastKm: 77200, lastDate: '2025-11-20', hint: 'Óleo 5W-20 ou 5W-30 conforme manual. Trocar o filtro junto.' },
  { id: 'sparkPlugs', label: 'Velas de ignição', everyKm: 30000, everyMonths: 0, lastKm: 60000, lastDate: '2023-12-02', hint: 'Desgaste aumenta consumo e pode causar falha de combustão (P0300–P0304).' },
  { id: 'brakeFluid', label: 'Fluido de freio', everyKm: 0, everyMonths: 24, lastKm: 74800, lastDate: '2025-01-15', hint: 'O fluido absorve umidade e perde eficiência com o tempo.' },
  { id: 'battery', label: 'Bateria (teste de carga)', everyKm: 0, everyMonths: 48, lastKm: 58900, lastDate: '2022-03-10', hint: 'Baterias com mais de 4 anos devem passar por teste de carga.' },
  { id: 'airFilter', label: 'Filtro de ar do motor', everyKm: 20000, everyMonths: 24, lastKm: 77200, lastDate: '2025-11-20', hint: 'Filtro sujo reduz o fluxo de ar e o desempenho.' },
  { id: 'fuelFilter', label: 'Filtro de combustível', everyKm: 20000, everyMonths: 24, lastKm: 74000, lastDate: '2025-03-01', hint: 'Importante em carros flex abastecidos com etanol.' },
  { id: 'tireRotation', label: 'Rodízio e calibragem dos pneus', everyKm: 10000, everyMonths: 12, lastKm: 82000, lastDate: '2026-03-18', hint: 'Calibragem de referência: 32 PSI (confira a etiqueta da porta).' },
  { id: 'coolantFluid', label: 'Líquido de arrefecimento', everyKm: 50000, everyMonths: 60, lastKm: 60000, lastDate: '2023-12-02', hint: 'Usar aditivo especificado pela Ford, nunca só água.' },
  { id: 'timingBelt', label: 'Correia dentada', everyKm: 100000, everyMonths: 72, lastKm: 0, lastDate: '2021-06-01', hint: 'Motor Sigma usa correia. Rompimento causa dano grave. Confirmar intervalo no manual.' },
];

export type MaintenanceStatus = 'overdue' | 'soon' | 'ok';

export interface MaintenanceState {
  item: MaintenanceItem;
  status: MaintenanceStatus;
  kmLeft: number | null;
  daysLeft: number | null;
  /** Texto curto: "vencida há 250 km", "em 2.550 km", "em 32 dias". */
  due: string;
}

const SOON_KM = 3000;
const SOON_DAYS = 45;
const DAY = 86_400_000;

function addMonths(iso: string, months: number): Date {
  const d = new Date(`${iso}T12:00:00`);
  d.setMonth(d.getMonth() + months);
  return d;
}

const n = (v: number) => Math.round(Math.abs(v)).toLocaleString('pt-BR');

export function evaluate(item: MaintenanceItem, odometerKm: number, now: Date): MaintenanceState {
  const kmLeft = item.everyKm ? item.lastKm + item.everyKm - odometerKm : null;
  const daysLeft = item.everyMonths ? Math.round((addMonths(item.lastDate, item.everyMonths).getTime() - now.getTime()) / DAY) : null;
  const overdueKm = kmLeft !== null && kmLeft <= 0;
  const overdueDays = daysLeft !== null && daysLeft <= 0;
  let status: MaintenanceStatus = 'ok';
  if (overdueKm || overdueDays) status = 'overdue';
  else if ((kmLeft !== null && kmLeft <= SOON_KM) || (daysLeft !== null && daysLeft <= SOON_DAYS)) status = 'soon';

  let due: string;
  if (overdueKm) due = `vencida há ${n(kmLeft!)} km`;
  else if (overdueDays) due = `vencida há ${n(daysLeft!)} dias`;
  else if (kmLeft !== null && (daysLeft === null || kmLeft / 40 <= daysLeft)) due = `em ${n(kmLeft)} km`;
  else due = `em ${n(daysLeft ?? 0)} dias`;
  return { item, status, kmLeft, daysLeft, due };
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function todayIso(now = new Date()): string {
  const p = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
