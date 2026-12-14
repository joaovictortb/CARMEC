// Conta simulada no aparelho (sem servidor). Guarda nome, e-mail e o carro escolhido.
// A senha NÃO é armazenada: o login só confere se o e-mail foi cadastrado neste aparelho.
// Quando houver backend, troca-se o corpo de `signIn`/`signUp` mantendo as telas.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStore, useStore } from './createStore';

const KEY = 'carmec.account';

export interface Account {
  name: string;
  email: string;
}

export interface AccountState {
  loaded: boolean;
  accounts: Account[];
  /** E-mail da conta com sessão ativa. */
  currentEmail: string | null;
  /** Carro escolhido na conta (id do catálogo) e cor da pintura. */
  carId: string | null;
  carColor: string;
}

interface Persisted {
  accounts: Account[];
  currentEmail: string | null;
  carId: string | null;
  carColor: string;
}

export const accountStore = createStore<AccountState>({ loaded: false, accounts: [], currentEmail: null, carId: null, carColor: 'branco' });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function persist() {
  const s = accountStore.get();
  const data: Persisted = { accounts: s.accounts, currentEmail: s.currentEmail, carId: s.carId, carColor: s.carColor };
  AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
}

export type AuthResult = { ok: true } | { ok: false; error: string };

export const account = {
  async load() {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const d = raw ? (JSON.parse(raw) as Partial<Persisted>) : {};
      accountStore.set({
        loaded: true,
        accounts: Array.isArray(d.accounts) ? d.accounts : [],
        currentEmail: d.currentEmail ?? null,
        carId: d.carId ?? null,
        carColor: d.carColor ?? 'branco',
      });
    } catch {
      accountStore.set({ loaded: true });
    }
  },

  signUp(name: string, email: string, password: string): AuthResult {
    const n = name.trim();
    const e = email.trim().toLowerCase();
    if (n.length < 2) return { ok: false, error: 'Informe seu nome.' };
    if (!EMAIL.test(e)) return { ok: false, error: 'Informe um e-mail válido.' };
    if (password.length < 6) return { ok: false, error: 'A senha precisa de pelo menos 6 caracteres.' };
    const s = accountStore.get();
    if (s.accounts.some((a) => a.email === e)) return { ok: false, error: 'Já existe uma conta com este e-mail neste aparelho.' };
    accountStore.set({ accounts: [...s.accounts, { name: n, email: e }], currentEmail: e, carId: null });
    persist();
    return { ok: true };
  },

  signIn(email: string, password: string): AuthResult {
    const e = email.trim().toLowerCase();
    if (!EMAIL.test(e)) return { ok: false, error: 'Informe um e-mail válido.' };
    if (!password) return { ok: false, error: 'Informe a senha.' };
    if (!accountStore.get().accounts.some((a) => a.email === e)) return { ok: false, error: 'Conta não encontrada neste aparelho. Crie uma conta.' };
    accountStore.set({ currentEmail: e });
    persist();
    return { ok: true };
  },

  signOut() {
    accountStore.set({ currentEmail: null });
    persist();
  },

  chooseCar(carId: string, carColor: string) {
    accountStore.set({ carId, carColor });
    persist();
  },

  hasCar(): boolean {
    return accountStore.get().carId !== null;
  },

  /** Conta atual (ou null). */
  current(): Account | null {
    const s = accountStore.get();
    return s.accounts.find((a) => a.email === s.currentEmail) ?? null;
  },
};

export const useAccount = <R,>(select: (s: AccountState) => R) => useStore(accountStore, select);
