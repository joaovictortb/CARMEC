import type { EngineState } from './engine';
import type { PidKey } from './pids';

/*
 * Situações simuladas para testar painel, avisos e notas sem dirigir de verdade.
 * Condução: força o motor simulado a seguir um perfil. Falhas: alteram as leituras
 * entregues ao app (o carro continua girando normal por baixo).
 */

export type DrivingMode = 'auto' | 'parado' | 'cidade' | 'estrada' | 'acelerar' | 'frear';
export type FaultId = 'superaquecimento' | 'bateria' | 'reserva' | 'falha-ignicao';

export const DRIVING_MODES: { id: DrivingMode; label: string }[] = [
  { id: 'auto', label: 'Automático' },
  { id: 'parado', label: 'Parado' },
  { id: 'cidade', label: 'Cidade' },
  { id: 'estrada', label: 'Estrada' },
  { id: 'acelerar', label: 'Acelerar forte' },
  { id: 'frear', label: 'Frear' },
];

export const FAULTS: { id: FaultId; label: string; detail: string }[] = [
  { id: 'superaquecimento', label: 'Motor esquentando', detail: 'Líquido a 109 °C' },
  { id: 'bateria', label: 'Bateria fraca', detail: 'Tensão de 11,9 V' },
  { id: 'reserva', label: 'Reserva de combustível', detail: 'Tanque em 9%' },
  { id: 'falha-ignicao', label: 'Falha de ignição', detail: 'Código P0300 confirmado' },
];

/** Perfil de velocidade para o modo escolhido, aplicado antes de cada passo da simulação. Null = ciclo normal. */
export function drivingPatch(e: EngineState, mode: DrivingMode): Partial<EngineState> | null {
  // Ciclos de 10 a 12 s alternam ida e parada, para o painel mostrar a variação.
  const cycle = (period: number, go: number) => (Math.floor(e.t / period) % 2 === 0 ? go : 0);
  switch (mode) {
    case 'auto':
      return null;
    case 'parado':
      return { phase: 'idle', phaseLeft: 999, targetSpeed: 0, speed: 0 };
    case 'estrada':
      return { phase: 'cruise', phaseLeft: 999, targetSpeed: 105 };
    case 'frear':
      return { phase: e.speed > 1 ? 'decel' : 'idle', phaseLeft: 999, targetSpeed: 0, ...(e.speed <= 1 ? { speed: 0 } : {}) };
    case 'cidade':
    case 'acelerar': {
      const target = cycle(mode === 'cidade' ? 10 : 12, mode === 'cidade' ? 45 : 110);
      const phase = target > 0 ? (e.speed < target - 2 ? 'accel' : 'cruise') : e.speed > 1 ? 'decel' : 'idle';
      return { phase, phaseLeft: 999, targetSpeed: target, ...(phase === 'idle' ? { speed: 0 } : {}) };
    }
  }
}

/** Aplica as falhas ativas às leituras entregues ao app. */
export function applyFaults(values: Record<PidKey, number>, faults: FaultId[]): Record<PidKey, number> {
  const out = { ...values };
  if (faults.includes('superaquecimento')) out.coolant = Math.max(out.coolant, 109);
  if (faults.includes('bateria')) out.moduleVoltage = 11.9;
  if (faults.includes('reserva')) out.fuelLevel = 9;
  return out;
}
