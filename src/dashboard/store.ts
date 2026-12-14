import { Platform, Share } from 'react-native';
import { initialTrips, playlist, settingsToggles, toastMessages, type ToggleId, type Trip, type Tone, type VehicleForm } from '../mock/dashboard';
import { evaluate, formatDate, INITIAL_MAINTENANCE, todayIso, type MaintenanceId } from '../obd/maintenance';
import { fmt, formatPid, PIDS, type PidKey } from '../obd/pids';
import { obd, obdStore } from '../obd/store';
import { FIESTA } from '../obd/vehicle';
import { createStore, useStore } from '../store/createStore';

export interface ServiceRecord {
  id: string;
  service: string;
  date: string;
  km: number;
  status: string;
  tone: Tone;
}

interface DashboardState {
  services: ServiceRecord[];
  trips: Trip[];
  vehicle: VehicleForm;
  toggles: Record<ToggleId, boolean>;
  player: { index: number; elapsed: number; playing: boolean };
  lastScanOk: boolean | null;
  toast: { id: number; message: string; visible: boolean } | null;
}

let seq = 0;
const nextId = (prefix: string) => `${prefix}${++seq}`;

/** Histórico inicial: os últimos serviços do plano de manutenção simulado, mais recente primeiro. */
const initialServices: ServiceRecord[] = INITIAL_MAINTENANCE.filter((m) => m.lastKm > 0)
  .map((m) => ({ id: `seed-${m.id}`, service: m.label, date: m.lastDate, km: m.lastKm, status: 'Concluído', tone: 'ok' as Tone }))
  .sort((a, b) => b.date.localeCompare(a.date))
  .map((r) => ({ ...r, date: formatDate(r.date) }));

/** Estado só da sessão (como no HTML): nada é persistido. */
export const dashboardStore = createStore<DashboardState>({
  services: initialServices,
  trips: initialTrips,
  vehicle: { make: FIESTA.make, model: FIESTA.model, year: String(FIESTA.year), engine: '1.5' },
  toggles: Object.fromEntries(settingsToggles.map((t) => [t.id, true])) as Record<ToggleId, boolean>,
  player: { index: 0, elapsed: 42, playing: false },
  lastScanOk: null,
  toast: null,
});

export const useDashboard = <R,>(select: (s: DashboardState) => R) => useStore(dashboardStore, select);

export function showToast(message: string) {
  dashboardStore.set({ toast: { id: Date.now(), message, visible: true } });
}

export function hideToast(id: number) {
  dashboardStore.set((s) => (s.toast?.id === id ? { toast: { ...s.toast, visible: false } } : {}));
}

export const actions = {
  async runScan() {
    if (obdStore.get().link !== 'connected') {
      showToast('Conecte o adaptador OBD-II para executar a análise.');
      return;
    }
    if (obdStore.get().scanning) return;
    showToast('Executando análise: lendo códigos e monitores…');
    const r = await obd.scan();
    if (!r) return;
    const ok = r.confirmed === 0 && r.pending === 0;
    dashboardStore.set({ lastScanOk: ok });
    showToast(ok ? toastMessages.scanOk : `Diagnóstico concluído: ${r.confirmed} falha(s) ativa(s), ${r.pending} código(s) pendente(s).`);
  },

  clearCodes() {
    if (!obd.clearCodes()) {
      showToast('Conecte o adaptador OBD-II para apagar os códigos.');
      return;
    }
    showToast('Códigos apagados. Os monitores voltam a ficar prontos após alguns ciclos de condução.');
  },

  markMaintenanceDone(id: MaintenanceId) {
    const km = obd.markMaintenanceDone(id);
    const label = INITIAL_MAINTENANCE.find((m) => m.id === id)?.label ?? 'Manutenção';
    const rec: ServiceRecord = { id: nextId('s'), service: label, date: formatDate(todayIso()), km, status: 'Registrado', tone: 'ok' };
    dashboardStore.set((s) => ({ services: [rec, ...s.services] }));
    showToast(`${label} registrada em ${fmt(km)} km.`);
  },

  /** "+ Adicionar serviço": registra o item mais urgente do plano (ou uma revisão geral). */
  addService() {
    const s = obdStore.get();
    const urgent = s.maintenance.map((m) => evaluate(m, s.engine.odometerKm, new Date())).find((m) => m.status !== 'ok');
    if (urgent) {
      actions.markMaintenanceDone(urgent.item.id);
      return;
    }
    const km = Math.round(s.engine.odometerKm);
    const rec: ServiceRecord = { id: nextId('s'), service: 'Revisão geral', date: formatDate(todayIso()), km, status: 'Registrado', tone: 'ok' };
    dashboardStore.set((st) => ({ services: [rec, ...st.services] }));
    showToast(toastMessages.serviceAdded);
  },

  newTrip() {
    const t = obd.endTrip();
    if (t.km >= 0.05) {
      const trip: Trip = { id: nextId('t'), route: 'Viagem registrada pelo OBD', date: 'Hoje', km: t.km, minutes: Math.max(1, Math.round(t.seconds / 60)) };
      dashboardStore.set((s) => ({ trips: [trip, ...s.trips] }));
    }
    showToast(toastMessages.tripStarted);
  },

  setVehicle(patch: Partial<VehicleForm>) {
    dashboardStore.set((s) => ({ vehicle: { ...s.vehicle, ...patch } }));
  },

  saveSettings() {
    showToast(toastMessages.saved);
  },

  reconnect() {
    dashboardStore.set((s) => ({ toggles: { ...s.toggles, conexao: true } }));
    obd.reconnect();
    showToast(toastMessages.reconnected);
  },

  toggle(id: ToggleId) {
    const on = !dashboardStore.get().toggles[id];
    dashboardStore.set((s) => ({ toggles: { ...s.toggles, [id]: on } }));
    if (id === 'conexao') {
      if (on) obd.connect();
      else obd.disconnect();
    }
    if (id === 'autoUpdate') obd.setPaused(!on);
  },

  togglePlay() {
    dashboardStore.set((s) => ({ player: { ...s.player, playing: !s.player.playing } }));
  },

  skipTrack(step: 1 | -1) {
    dashboardStore.set((s) => {
      // Voltar no meio da faixa reinicia a faixa atual, como nas centrais multimídia.
      if (step === -1 && s.player.elapsed > 3) return { player: { ...s.player, elapsed: 0 } };
      const index = (s.player.index + step + playlist.length) % playlist.length;
      return { player: { ...s.player, index, elapsed: 0 } };
    });
  },

  /** Avança 1 s de reprodução; no fim da faixa passa para a próxima. */
  tickPlayer() {
    dashboardStore.set((s) => {
      if (!s.player.playing) return {};
      const track = playlist[s.player.index];
      if (s.player.elapsed + 1 < track.durationS) return { player: { ...s.player, elapsed: s.player.elapsed + 1 } };
      return { player: { ...s.player, index: (s.player.index + 1) % playlist.length, elapsed: 0 } };
    });
  },

  async exportCsv() {
    const s = obdStore.get();
    if (!s.values) {
      showToast('Ainda não há leituras para exportar.');
      return;
    }
    const values = s.values;
    const rows = [
      ['PID', 'Parametro', 'Valor', 'Origem'],
      ...(Object.keys(PIDS) as PidKey[]).map((k) => [PIDS[k].code || '-', PIDS[k].label, formatPid(k, values[k]), PIDS[k].code ? 'OBD simulado' : 'Calculado']),
      ['-', 'Hodometro (app)', `${fmt(s.engine.odometerKm, 1)} km`, 'App'],
      ...s.dtcs.map((d) => [d.code, 'Codigo de falha', d.state, 'OBD simulado']),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n');
    try {
      if (Platform.OS === 'web') {
        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'carmec-telemetria.csv';
        a.click();
        URL.revokeObjectURL(a.href);
      } else {
        await Share.share({ title: 'carmec-telemetria.csv', message: csv });
      }
      showToast(toastMessages.exported);
    } catch {
      showToast('Não foi possível exportar o CSV.');
    }
  },
};
