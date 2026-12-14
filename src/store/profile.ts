// Perfil do motorista, do carro e do mecânico + diário de manutenção.
// Tudo local (AsyncStorage no celular, localStorage na web). Sem servidor.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { specOf } from '../domain/catalog';
import { createStore, useStore } from './createStore';

export interface Profile {
  onboarded: boolean;
  driver: { name: string; nickname: string };
  vehicle: { catalogId: string; year: number; versionId: string; nickname: string; plate: string; odometerKm: number; paint: string; paintLabel: string };
  mechanic: { name: string; style: 'direto' | 'detalhado'; proactive: boolean };
  adapter: { mode: 'simulacao' | 'obd'; deviceName: string | null };
}

export interface MaintenanceEntry {
  id: string;
  kind: 'oleo' | 'filtro-ar' | 'filtro-combustivel' | 'velas' | 'pneus' | 'freios' | 'revisao' | 'outro';
  label: string;
  dateISO: string;
  km: number;
  note: string;
  /** Intervalo informado pelo dono para o próximo lembrete. */
  nextKm?: number;
  nextMonths?: number;
}

export const MAINT_KINDS: { id: MaintenanceEntry['kind']; label: string }[] = [
  { id: 'oleo', label: 'Troca de óleo e filtro' },
  { id: 'filtro-ar', label: 'Filtro de ar' },
  { id: 'filtro-combustivel', label: 'Filtro de combustível' },
  { id: 'velas', label: 'Velas de ignição' },
  { id: 'pneus', label: 'Pneus / alinhamento' },
  { id: 'freios', label: 'Freios' },
  { id: 'revisao', label: 'Revisão geral' },
  { id: 'outro', label: 'Outro' },
];

export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  driver: { name: '', nickname: '' },
  vehicle: { catalogId: 'ford-new-fiesta', year: 2014, versionId: 'se-15', nickname: 'Fiesta', plate: '', odometerKm: 98400, paint: '#3b3f45', paintLabel: 'Cinza grafite' },
  mechanic: { name: 'Beto', style: 'direto', proactive: true },
  adapter: { mode: 'simulacao', deviceName: null },
};

/** Registros de exemplo, marcados como simulados na interface. */
const SAMPLE_MAINT: MaintenanceEntry[] = [
  { id: 'm1', kind: 'oleo', label: 'Troca de óleo e filtro', dateISO: '2026-06-12', km: 93200, note: 'Óleo 5W-30 (registro de exemplo).', nextKm: 5000, nextMonths: 6 },
  { id: 'm2', kind: 'filtro-ar', label: 'Filtro de ar', dateISO: '2026-02-03', km: 89100, note: 'Registro de exemplo.', nextKm: 10000, nextMonths: 12 },
  { id: 'm3', kind: 'pneus', label: 'Pneus / alinhamento', dateISO: '2025-11-20', km: 84500, note: 'Alinhamento e balanceamento (registro de exemplo).', nextKm: 10000, nextMonths: 12 },
];

const KEY = 'carmec.profile.v1';
const KEY_M = 'carmec.maintenance.v1';

export const profileStore = createStore({ loaded: false, profile: DEFAULT_PROFILE, maintenance: SAMPLE_MAINT });

async function save() {
  const s = profileStore.get();
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s.profile));
    await AsyncStorage.setItem(KEY_M, JSON.stringify(s.maintenance));
  } catch { /* sem armazenamento: segue em memória */ }
}

export const profile = {
  async load() {
    try {
      const [p, m] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(KEY_M)]);
      profileStore.set({
        loaded: true,
        profile: p ? { ...DEFAULT_PROFILE, ...JSON.parse(p) } : DEFAULT_PROFILE,
        maintenance: m ? JSON.parse(m) : SAMPLE_MAINT,
      });
    } catch {
      profileStore.set({ loaded: true });
    }
  },
  update(patch: Partial<Profile>) {
    profileStore.set((s) => ({ profile: { ...s.profile, ...patch } }));
    save();
  },
  setVehicle(patch: Partial<Profile['vehicle']>) {
    profileStore.set((s) => ({ profile: { ...s.profile, vehicle: { ...s.profile.vehicle, ...patch } } }));
    save();
  },
  setMechanic(patch: Partial<Profile['mechanic']>) {
    profileStore.set((s) => ({ profile: { ...s.profile, mechanic: { ...s.profile.mechanic, ...patch } } }));
    save();
  },
  addMaintenance(e: Omit<MaintenanceEntry, 'id'>) {
    profileStore.set((s) => ({ maintenance: [{ ...e, id: `m${Date.now().toString(36)}` }, ...s.maintenance] }));
    save();
  },
  removeMaintenance(id: string) {
    profileStore.set((s) => ({ maintenance: s.maintenance.filter((m) => m.id !== id) }));
    save();
  },
  async reset() {
    profileStore.set({ profile: DEFAULT_PROFILE, maintenance: SAMPLE_MAINT });
    try { await AsyncStorage.multiRemove([KEY, KEY_M]); } catch { /* ignora */ }
  },
};

export const useProfile = <R,>(sel: (p: Profile) => R) => useStore(profileStore, (s) => sel(s.profile));
export const useMaintenance = () => useStore(profileStore, (s) => s.maintenance);
export const useProfileLoaded = () => useStore(profileStore, (s) => s.loaded);

/** Nome do carro para exibir: marca + modelo + ano + versão. */
export function vehicleTitle(p: Profile) {
  const spec = specOf(p.vehicle.catalogId);
  const v = spec.versions.find((x) => x.id === p.vehicle.versionId) ?? spec.versions[0];
  return { brand: spec.brand, model: spec.model.replace(' Hatch', ''), year: p.vehicle.year, version: v.label, engine: v.engine, tankL: spec.tankL, tankSource: spec.tankSource, has3D: spec.has3D };
}

/** Próximo lembrete de cada item, pela quilometragem e data informadas. */
export function dueItems(entries: MaintenanceEntry[], odometerKm: number, now = new Date()) {
  const latest = new Map<string, MaintenanceEntry>();
  for (const e of entries) {
    const cur = latest.get(e.kind);
    if (!cur || e.km > cur.km) latest.set(e.kind, e);
  }
  return [...latest.values()].filter((e) => e.nextKm || e.nextMonths).map((e) => {
    const kmLeft = e.nextKm ? e.km + e.nextKm - odometerKm : null;
    const dueDate = e.nextMonths ? new Date(new Date(e.dateISO).setMonth(new Date(e.dateISO).getMonth() + e.nextMonths)) : null;
    const daysLeft = dueDate ? Math.round((dueDate.getTime() - now.getTime()) / 86400000) : null;
    const overdue = (kmLeft !== null && kmLeft <= 0) || (daysLeft !== null && daysLeft <= 0);
    const soon = !overdue && ((kmLeft !== null && kmLeft < 1000) || (daysLeft !== null && daysLeft < 30));
    return { entry: e, kmLeft, daysLeft, dueDate, overdue, soon };
  }).sort((a, b) => Number(b.overdue) - Number(a.overdue) || Number(b.soon) - Number(a.soon));
}
