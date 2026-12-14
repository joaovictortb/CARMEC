import type { Answer } from '../mechanic/explain';
import type { Observation } from '../mechanic/observe';
import type { SensorId, SystemId } from '../domain/sensors';
import { createStore } from './createStore';

export type Focus = 'garage' | SystemId;
export type Tab = 'garagem' | 'telemetria' | 'historico' | 'manutencao';

export const PAINTS = [
  { id: 'grafite', label: 'Grafite', hex: '#3b3f45' },
  { id: 'azul', label: 'Azul', hex: '#1D4F9C' },
  { id: 'prata', label: 'Prata', hex: '#9aa1a9' },
  { id: 'branco', label: 'Branco', hex: '#d9dcdf' },
  { id: 'vermelho', label: 'Vermelho', hex: '#8f1d22' },
  { id: 'preto', label: 'Preto', hex: '#121316' },
] as const;

export interface ChatMsg {
  id: string;
  who: 'user' | 'carmec';
  text?: string;
  answer?: Answer;
}

export const uiStore = createStore({
  focus: 'garage' as Focus,
  sensor: 'coolant' as SensorId,
  /** Instante escolhido no gráfico (s da sessão). null = acompanhar o mais recente. */
  cursorT: null as number | null,
  chatOpen: false,
  messages: [] as ChatMsg[],
  demoOpen: false,
  /** Painel com todos os instrumentos. */
  cockpit: false,
  tab: 'garagem' as Tab,
  /** Modo condução: instrumentos grandes, sem conversa. */
  driveMode: false,
  /** Sugestão de modo condução já dispensada nesta sessão. */
  driveHintDismissed: false,
  /** Pintura do Fiesta. Grafite é a proposta inicial; a cor real ainda será confirmada. */
  paint: PAINTS[0].hex as string,
  /** Observação aberta como evidência: o gráfico mostra exatamente o intervalo que a sustenta. */
  evidence: null as Observation | null,
  /** Intervalo fixo do gráfico (s da sessão). null = janela móvel dos últimos minutos. */
  range: null as { from: number; to: number } | null,
});

export const ui = {
  select(system: SystemId, sensor: SensorId) {
    uiStore.set({ focus: system, sensor, cursorT: null, chatOpen: false, messages: [], evidence: null, range: null, tab: 'garagem' });
  },
  setSensor(sensor: SensorId) { uiStore.set({ sensor, cursorT: null, range: null }); },
  /** Abre a evidência de uma observação: sensor e intervalo exatos, sem mover a câmera. */
  openEvidence(o: Observation) {
    uiStore.set({ evidence: o, focus: 'garage', sensor: o.sensor, range: o.hasEvidence ? { from: o.fromT, to: o.toT } : null, cursorT: null, chatOpen: false, messages: [], tab: 'garagem' });
  },
  back() {
    const s = uiStore.get();
    if (s.demoOpen) return uiStore.set({ demoOpen: false });
    if (s.driveMode) return uiStore.set({ driveMode: false });
    if (s.cockpit) return uiStore.set({ cockpit: false });
    if (s.tab !== 'garagem') return uiStore.set({ tab: 'garagem' });
    if (s.chatOpen) return uiStore.set({ chatOpen: false });
    if (s.evidence) return uiStore.set({ evidence: null, range: null, cursorT: null });
    if (s.focus !== 'garage') uiStore.set({ focus: 'garage', cursorT: null, range: null });
  },
};
