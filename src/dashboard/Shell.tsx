import { router, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { obd, useObd, type Link } from '../obd/store';
import { BrandLogo } from './BrandLogo';
import { CriticalAlert } from './CriticalAlert';
import { T } from './primitives';
import { hideToast, useDashboard } from './store';
import { loadThemePref, setThemePref, SIDEBAR_W, themed, useResponsive, useTheme, type Palette } from './theme';

type FeatherName = keyof typeof Feather.glyphMap;

export type PageId = 'inicio' | 'painel' | 'mapa' | 'diagnostico' | 'manutencao' | 'viagens' | 'configuracoes';

interface PageDef {
  id: PageId;
  href: Href;
  icon: NavIconName;
  label: string;
  /** Rótulo da barra inferior do celular. */
  short: string;
  title: string;
}

export const PAGES: Record<PageId, PageDef> = {
  inicio: { id: 'inicio', href: '/', icon: 'home', label: 'Início', short: 'Início', title: 'Central do Veículo' },
  painel: { id: 'painel', href: '/painel', icon: 'disc', label: 'Painel', short: 'Painel', title: 'Painel do veículo' },
  // Fora do menu: abre pelo toque no mapa do painel.
  mapa: { id: 'mapa', href: '/mapa', icon: 'map', label: 'Mapa', short: 'Mapa', title: 'Mapa de navegação' },
  diagnostico: { id: 'diagnostico', href: '/diagnostico', icon: 'activity', label: 'Diagnóstico', short: 'Diagnóstico', title: 'Diagnóstico' },
  manutencao: { id: 'manutencao', href: '/manutencao', icon: 'tool', label: 'Manutenção', short: 'Manutenção', title: 'Manutenção' },
  viagens: { id: 'viagens', href: '/viagens', icon: 'map', label: 'Viagens', short: 'Viagens', title: 'Viagens' },
  configuracoes: { id: 'configuracoes', href: '/configuracoes', icon: 'settings', label: 'Configurações', short: 'Ajustes', title: 'Configurações' },
};

const ORDER: PageId[] = ['inicio', 'painel', 'diagnostico', 'manutencao', 'viagens', 'configuracoes'];

export function go(id: PageId) {
  router.navigate(PAGES[id].href);
}

export function useActivePage(): PageId {
  const seg = usePathname().replace(/^\//, '').split('/')[0];
  return (seg && seg in PAGES ? seg : 'inicio') as PageId;
}

export function Dot({ size = 9, color }: { size?: number; color?: string }) {
  const c = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? c.green }} />;
}

export function linkColor(c: Palette, link: Link): string {
  return link === 'connected' ? c.green : link === 'connecting' ? c.yellow : c.red;
}
export const LINK_TEXT: Record<Link, string> = { connected: 'OBD Conectado', connecting: 'Conectando ao OBD…', disconnected: 'OBD Desconectado' };

/* ---------- Fundo ---------- */

function Background() {
  const c = useTheme();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <RadialGradient id="bg" cx="55%" cy="-20%" rx="80%" ry="110%" fx="55%" fy="-20%">
          <Stop offset="0" stopColor={c.bgGlow} />
          <Stop offset="0.55" stopColor={c.bg} />
          <Stop offset="1" stopColor={c.bg} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bg)" />
    </Svg>
  );
}

/* ---------- Navegação ---------- */

export type NavIconName = FeatherName;

/** Ícones do menu (Feather, traço uniforme). */
function NavIcon({ name, size, color }: { name: NavIconName; size: number; color: string }) {
  return <Feather name={name} size={size} color={color} />;
}

/** Dica com o nome da página ao passar o mouse no trilho de ícones. */
function Tip({ label }: { label: string }) {
  const c = useTheme();
  const st = useStyles();
  return (
    <View pointerEvents="none" style={[st.tip, { backgroundColor: c.toastBg, borderColor: c.line }]}>
      <T style={{ fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

function NavButton({ id, active, mobile }: { id: PageId; active: boolean; mobile: boolean }) {
  const c = useTheme();
  const st = useStyles();
  const [hover, setHover] = useState(false);
  const def = PAGES[id];
  const on = active || (hover && !mobile);
  return (
    <Pressable
      onPress={() => go(id)}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={def.label}
      accessibilityState={{ selected: active }}
      style={[
        mobile ? st.navMobile : st.nav,
        on && { backgroundColor: c.redSoft, borderColor: c.redLine },
        active && (mobile ? { boxShadow: `inset 0px 2px 0px ${c.red}` } : { boxShadow: `inset 3px 0px 0px ${c.red}` }),
      ]}
    >
      {mobile ? (
        <>
          <NavIcon name={def.icon} size={24} color={active ? c.red : c.soft} />
          <T style={{ fontSize: 10, color: on ? c.text : c.soft, textAlign: 'center', marginTop: 2 }} numberOfLines={1}>
            {def.short}
          </T>
        </>
      ) : (
        <>
          <NavIcon name={def.icon} size={28} color={active ? c.red : on ? c.text : c.soft} />
          {hover ? <Tip label={def.label} /> : null}
        </>
      )}
    </Pressable>
  );
}

function Sidebar() {
  const c = useTheme();
  const st = useStyles();
  const { mobile } = useResponsive();
  const insets = useSafeAreaInsets();
  const active = useActivePage();
  const link = useObd((s) => s.link);
  if (mobile) {
    return (
      <View style={[st.bottomBar, { height: 70 + insets.bottom, paddingBottom: 5 + insets.bottom }]}>
        {ORDER.map((id) => (
          <NavButton key={id} id={id} active={active === id} mobile />
        ))}
      </View>
    );
  }
  const linkLabel = `${LINK_TEXT[link]}${link === 'connected' ? ' · ELM327 Bluetooth' : link === 'connecting' ? ' · negociando protocolo' : ' · toque para conectar'}`;
  return (
    <View style={[st.side, { paddingTop: 26 + insets.top }]}>
      <View style={{ alignItems: 'center', marginBottom: 40 }}>
        <BrandLogo size={22} markOnly />
      </View>
      <View style={{ gap: 10, alignItems: 'center' }}>
        {ORDER.map((id) => (
          <NavButton key={id} id={id} active={active === id} mobile={false} />
        ))}
      </View>
      <ThemeToggle />
      <LinkStatus label={linkLabel} color={linkColor(c, link)} />
    </View>
  );
}

/** Alterna claro/escuro pelo menu (a preferência fica salva). */
function ThemeToggle() {
  const c = useTheme();
  const st = useStyles();
  const [hover, setHover] = useState(false);
  const toLight = c.mode === 'dark';
  const label = toLight ? 'Usar tema claro' : 'Usar tema escuro';
  return (
    <Pressable
      onPress={() => setThemePref(toLight ? 'light' : 'dark')}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[st.online, { borderColor: c.line, backgroundColor: c.btn, marginTop: 'auto' }, hover && { borderColor: c.redLine }]}
    >
      <Feather name={toLight ? 'sun' : 'moon'} size={20} color={hover ? c.red : c.soft} />
      {hover ? <Tip label={label} /> : null}
    </Pressable>
  );
}

/** Estado do adaptador OBD no pé do trilho: só o ponto colorido; o texto aparece no hover. */
function LinkStatus({ label, color }: { label: string; color: string }) {
  const c = useTheme();
  const st = useStyles();
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={() => go('configuracoes')}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[st.online, { borderColor: c.line, backgroundColor: c.btn, marginTop: 12 }]}
    >
      <Dot size={12} color={color} />
      {hover ? <Tip label={label} /> : null}
    </Pressable>
  );
}

/* ---------- Toast ---------- */

function Toast() {
  const c = useTheme();
  const st = useStyles();
  const toast = useDashboard((s) => s.toast);
  const insets = useSafeAreaInsets();
  const { mobile } = useResponsive();
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const visible = !!toast?.visible;
    Animated.timing(anim, { toValue: visible ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    if (!toast || !visible) return;
    const t = setTimeout(() => hideToast(toast.id), 2600);
    return () => clearTimeout(t);
  }, [toast, anim]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[st.toast, { bottom: (mobile ? 82 : 22) + insets.bottom, opacity: anim, backgroundColor: c.toastBg }, mobile && { left: 12, right: 12 }]}
    >
      <T>{toast?.message ?? ''}</T>
    </Animated.View>
  );
}

/* ---------- Shell ---------- */

export function Shell({ children }: { children: ReactNode }) {
  const c = useTheme();
  const active = useActivePage();
  useEffect(() => obd.start(), []);
  useEffect(() => {
    loadThemePref();
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = `CarMec — ${PAGES[active].title}`;
      document.body.style.backgroundColor = c.bg;
    }
  }, [active, c.bg]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.mode === 'dark' ? 'light' : 'dark'} />
      <Background />
      <View style={{ flex: 1 }}>{children}</View>
      <Sidebar />
      <Toast />
      <CriticalAlert onOpen={go} />
    </View>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    side: {
      position: 'absolute',
      zIndex: 5,
      top: 0,
      bottom: 0,
      left: 0,
      width: SIDEBAR_W,
      paddingHorizontal: 12,
      paddingBottom: 24,
      backgroundColor: c.side,
      borderRightWidth: 1,
      borderRightColor: c.line,
    },
    nav: { width: 66, height: 66, borderWidth: 1, borderColor: 'transparent', borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    tip: { position: 'absolute', left: 66, top: 14, zIndex: 20, borderWidth: 1, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10, boxShadow: c.shadow },
    navMobile: {
      flex: 1,
      borderWidth: 1,
      borderColor: 'transparent',
      paddingVertical: 6,
      paddingHorizontal: 2,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    online: { alignSelf: 'center', width: 44, height: 44, borderWidth: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    bottomBar: {
      position: 'absolute',
      zIndex: 5,
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: 'row',
      gap: 2,
      padding: 5,
      backgroundColor: c.bottomBar,
      borderTopWidth: 1,
      borderTopColor: c.line,
    },
    toast: {
      position: 'absolute',
      zIndex: 50,
      right: 22,
      maxWidth: 440,
      borderWidth: 1,
      borderColor: c.green,
      paddingVertical: 15,
      paddingHorizontal: 20,
      borderRadius: 12,
    },
  }),
);
