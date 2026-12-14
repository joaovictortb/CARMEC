import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStore, useStore } from './createStore';

/**
 * Preferência simples (string de um conjunto fechado) salva no AsyncStorage.
 * `load()` lê o valor salvo no início; valores desconhecidos são ignorados.
 */
export function createPersistedPref<T extends string>(key: string, initial: T, allowed: readonly T[]) {
  const store = createStore<{ value: T }>({ value: initial });
  return {
    async load() {
      try {
        const v = await AsyncStorage.getItem(key);
        if (v !== null && (allowed as readonly string[]).includes(v)) store.set({ value: v as T });
      } catch {
        // sem armazenamento disponível: fica o valor inicial
      }
    },
    set(value: T) {
      store.set({ value });
      AsyncStorage.setItem(key, value).catch(() => {});
    },
    get: () => store.get().value,
    usePref: () => useStore(store, (s) => s.value),
  };
}
