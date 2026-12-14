import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import { createStore, useStore } from '../store/createStore';

export type ThemeMode = 'dark' | 'light';
export type ThemePref = ThemeMode | 'system';

/** Tokens do painel. As duas paletas têm as mesmas chaves; o escuro espelha `carmec/index.html`. */
export interface Palette {
  mode: ThemeMode;
  bg: string;
  bgGlow: string;
  side: string;
  bottomBar: string;
  line: string;
  lineStrong: string;
  text: string;
  soft: string;
  muted: string;
  red: string;
  redSoft: string;
  redLine: string;
  green: string;
  greenSoft: string;
  yellow: string;
  yellowSoft: string;
  blue: string;
  btn: string;
  btnHover: string;
  input: string;
  overlay: string;
  cardFrom: string;
  cardTo: string;
  heroFrom: string;
  heroTo: string;
  heroGlow: string;
  track: string;
  toastBg: string;
  logoMid: string;
  shadow: string;
}

const DARK: Palette = {
  mode: 'dark',
  bg: '#080a0f',
  bgGlow: '#202536',
  side: '#0c0e14',
  bottomBar: 'rgba(11, 14, 21, 0.96)',
  line: 'rgba(255, 255, 255, 0.094)',
  lineStrong: 'rgba(255, 255, 255, 0.16)',
  text: '#f5f6fa',
  soft: '#c5cad4',
  muted: '#9ca5b4',
  red: '#f3263c',
  redSoft: 'rgba(243, 38, 60, 0.13)',
  redLine: 'rgba(243, 38, 60, 0.33)',
  green: '#16e879',
  greenSoft: 'rgba(22, 232, 121, 0.12)',
  yellow: '#ffc928',
  yellowSoft: 'rgba(255, 201, 40, 0.12)',
  blue: '#4c8dff',
  btn: '#202735',
  btnHover: '#2a3243',
  input: '#090c12',
  overlay: 'rgba(8, 10, 14, 0.86)',
  cardFrom: '#1b2230',
  cardTo: '#0d1017',
  heroFrom: '#1a2030',
  heroTo: '#07090d',
  heroGlow: 'rgba(120, 150, 210, 0.35)',
  track: '#262c38',
  toastBg: '#10271d',
  logoMid: '#f5f6fa',
  shadow: '0px 10px 30px rgba(0, 0, 0, 0.35)',
};

const LIGHT: Palette = {
  mode: 'light',
  bg: '#eef0f4',
  bgGlow: '#ffffff',
  side: '#ffffff',
  bottomBar: 'rgba(255, 255, 255, 0.96)',
  line: 'rgba(17, 21, 32, 0.09)',
  lineStrong: 'rgba(17, 21, 32, 0.16)',
  text: '#111520',
  soft: '#3a4150',
  muted: '#6b7280',
  red: '#e11d36',
  redSoft: 'rgba(225, 29, 54, 0.08)',
  redLine: 'rgba(225, 29, 54, 0.3)',
  green: '#0c9a51',
  greenSoft: 'rgba(12, 154, 81, 0.1)',
  yellow: '#c07f00',
  yellowSoft: 'rgba(214, 150, 0, 0.12)',
  blue: '#2563eb',
  btn: '#f1f3f7',
  btnHover: '#e7eaf0',
  input: '#f6f7fa',
  overlay: 'rgba(255, 255, 255, 0.92)',
  cardFrom: '#ffffff',
  cardTo: '#f8f9fb',
  heroFrom: '#ffffff',
  heroTo: '#e4e8ef',
  heroGlow: 'rgba(255, 255, 255, 0.95)',
  track: '#e3e6ec',
  toastBg: '#e7f7ee',
  logoMid: '#181a22',
  shadow: '0px 8px 24px rgba(17, 21, 32, 0.07)',
};

export const PALETTES: Record<ThemeMode, Palette> = { dark: DARK, light: LIGHT };

/* ---------- Preferência (persistida) ---------- */

const KEY = 'carmec.theme';
const themeStore = createStore<{ pref: ThemePref }>({ pref: 'system' });

export async function loadThemePref() {
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === 'dark' || v === 'light' || v === 'system') themeStore.set({ pref: v });
  } catch {
    // sem armazenamento: segue a preferência do sistema
  }
}

export function setThemePref(pref: ThemePref) {
  themeStore.set({ pref });
  AsyncStorage.setItem(KEY, pref).catch(() => {});
}

export const useThemePref = () => useStore(themeStore, (s) => s.pref);

/** Paleta ativa: preferência salva ou, em "sistema", o esquema do aparelho (escuro se desconhecido). */
export function useTheme(): Palette {
  const pref = useThemePref();
  const system = useColorScheme();
  const mode: ThemeMode = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  return PALETTES[mode];
}

/** Cria um hook de estilos dependentes do tema (recalculados só quando o tema muda). */
export function themed<S>(factory: (c: Palette) => S): () => S {
  return function useThemedStyles() {
    const c = useTheme();
    return useMemo(() => factory(c), [c]);
  };
}

/* ---------- Responsivo ---------- */

export const BREAKPOINT = { mobile: 760, compact: 1100 } as const;

export interface Responsive {
  width: number;
  mobile: boolean;
  compact: boolean;
}

/** Mesmos pontos de quebra das media queries do HTML (760px e 1100px). */
export function useResponsive(): Responsive {
  const { width } = useWindowDimensions();
  return { width, mobile: width <= BREAKPOINT.mobile, compact: width <= BREAKPOINT.compact };
}
