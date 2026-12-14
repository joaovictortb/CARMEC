import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import { createPersistedPref } from '../store/persisted';

export type ThemeMode = 'dark' | 'light';

/** Escala de espaçamento: entre blocos da página (md), dentro de cards (sm) e respiros maiores (lg). */
export const SPACE = { xs: 6, sm: 12, md: 16, lg: 24 } as const;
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
  /** Destaque decorativo (barras, ícones, rotas). Vermelho no padrão, turquesa no HUD. */
  accent: string;
  accentSoft: string;
  accentLine: string;
  /** Texto/ícone sobre fundo `accent`. */
  onAccent: string;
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
  accent: '#f3263c',
  accentSoft: 'rgba(243, 38, 60, 0.13)',
  accentLine: 'rgba(243, 38, 60, 0.33)',
  onAccent: '#ffffff',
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
  accent: '#e11d36',
  accentSoft: 'rgba(225, 29, 54, 0.08)',
  accentLine: 'rgba(225, 29, 54, 0.3)',
  onAccent: '#ffffff',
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

/**
 * Paletas "HUD": o visual do painel de instrumentos (azul-petróleo, destaque turquesa)
 * aplicado aos cartões da home. Cores de estado (verde/amarelo/vermelho) continuam as mesmas.
 */
const HUD: Record<ThemeMode, Palette> = {
  dark: {
    ...DARK,
    line: 'rgba(79, 227, 216, 0.16)',
    lineStrong: 'rgba(79, 227, 216, 0.3)',
    text: '#eef8f9',
    soft: '#c9e3e6',
    muted: 'rgba(220, 240, 244, 0.6)',
    accent: '#4fe3d8',
    accentSoft: 'rgba(79, 227, 216, 0.13)',
    accentLine: 'rgba(79, 227, 216, 0.45)',
    onAccent: '#03141a',
    btn: 'rgba(79, 227, 216, 0.07)',
    btnHover: 'rgba(79, 227, 216, 0.15)',
    cardFrom: '#0a2530',
    cardTo: '#040c11',
    track: 'rgba(120, 200, 210, 0.16)',
    overlay: 'rgba(3, 14, 19, 0.88)',
    side: '#06161d',
    shadow: '0px 12px 30px rgba(0, 0, 0, 0.4)',
  },
  light: {
    ...LIGHT,
    line: 'rgba(8, 110, 120, 0.18)',
    lineStrong: 'rgba(8, 110, 120, 0.3)',
    text: '#0d1f27',
    soft: '#2a4650',
    muted: 'rgba(13, 31, 39, 0.6)',
    accent: '#08a399',
    accentSoft: 'rgba(8, 163, 153, 0.1)',
    accentLine: 'rgba(8, 163, 153, 0.4)',
    onAccent: '#ffffff',
    btn: 'rgba(8, 163, 153, 0.07)',
    btnHover: 'rgba(8, 163, 153, 0.14)',
    cardFrom: '#f5f9fb',
    cardTo: '#dfeaee',
    track: 'rgba(8, 110, 120, 0.14)',
    overlay: 'rgba(245, 249, 251, 0.92)',
    side: '#f5f9fb',
    shadow: '0px 8px 24px rgba(8, 60, 70, 0.08)',
  },
};

const HudContext = createContext(false);

/** Tudo dentro usa a paleta HUD (visual do painel de instrumentos). */
export function HudScope({ children }: { children: ReactNode }) {
  return createElement(HudContext.Provider, { value: true }, children);
}

/** Verdadeiro dentro de `HudScope`: cartões viram widgets no estilo de central multimídia. */
export const useHud = () => useContext(HudContext);

/* ---------- Preferência (persistida) ---------- */

const themePref = createPersistedPref<ThemePref>('carmec.theme', 'system', ['system', 'light', 'dark']);

export const loadThemePref = themePref.load;
export const setThemePref = themePref.set;
export const useThemePref = themePref.usePref;

/** Paleta ativa: preferência salva ou, em "sistema", o esquema do aparelho (escuro se desconhecido). */
export function useTheme(): Palette {
  const pref = useThemePref();
  const system = useColorScheme();
  const hud = useContext(HudContext);
  const mode: ThemeMode = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  return hud ? HUD[mode] : PALETTES[mode];
}

/** Cria um hook de estilos dependentes do tema (recalculados só quando o tema muda). */
export function themed<S>(factory: (c: Palette) => S): () => S {
  return function useThemedStyles() {
    const c = useTheme();
    return useMemo(() => factory(c), [c]);
  };
}

/* ---------- Responsivo ---------- */

/** Largura do trilho de navegação lateral (só ícones) no tablet/desktop. */
export const SIDEBAR_W = 84;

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
