import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { VehicleAlert } from '../obd/insights';
import { fmt } from '../obd/pids';
import { useLive } from './live';
import { Btn, Muted, T } from './primitives';
import type { PageId } from './Shell';
import { themed, useResponsive, useTheme, type Palette } from './theme';

/** Limite de temperatura do líquido usado no medidor (mesmo critério do alerta de motor quente). */
const COOLANT_LIMIT = 105;
const COOLANT_MIN = 60;
const COOLANT_MAX = 120;

const ACTION_LABEL: Record<PageId, string> = {
  inicio: 'Abrir início',
  painel: 'Abrir painel',
  mapa: 'Abrir mapa',
  diagnostico: 'Abrir diagnóstico',
  manutencao: 'Abrir manutenção',
  viagens: 'Abrir viagens',
  configuracoes: 'Abrir configurações',
};

const SYSTEM_LABEL: Record<VehicleAlert['source'], string> = {
  Sensor: 'Sensor',
  'Código de falha': 'Central do motor',
  Manutenção: 'Manutenção',
  Conexão: 'Conexão',
};

/** Dado principal do aviso: temperatura para motor quente, código para falha. */
interface Hero {
  value: string;
  unit?: string;
  label: string;
  mono: boolean;
}

function heroFor(a: VehicleAlert, coolant: number | null): Hero {
  if (a.id === 'hot' && coolant !== null) return { value: fmt(coolant), unit: '°C', label: 'Líquido de arrefecimento', mono: false };
  if (a.source === 'Código de falha') return { value: a.title.split(' ')[0], label: 'Código de falha', mono: true };
  return { value: '!', label: SYSTEM_LABEL[a.source], mono: false };
}

/** Medidor horizontal com o limite marcado. Só para temperatura. */
function CoolantMeter({ value, c, st }: { value: number; c: Palette; st: ReturnType<typeof useStyles> }) {
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - COOLANT_MIN) / (COOLANT_MAX - COOLANT_MIN)) * 100));
  return (
    <View style={st.meter}>
      <View style={[st.meterTrack, { backgroundColor: c.line }]}>
        <View style={[st.meterFill, { width: `${pct(value)}%`, backgroundColor: c.red }]} />
        <View style={[st.meterTick, { left: `${pct(COOLANT_LIMIT)}%`, backgroundColor: c.text }]} />
        <Muted style={[st.meterLimit, { left: `${pct(COOLANT_LIMIT)}%` }]}>limite {COOLANT_LIMIT} °C</Muted>
      </View>
      <View style={st.meterScale}>
        <Muted style={st.meterText}>{COOLANT_MIN} °C</Muted>
        <Muted style={st.meterText}>{COOLANT_MAX} °C</Muted>
      </View>
    </View>
  );
}

/** Quatro cantos em L, no estilo de painel de veículo. */
function Brackets({ color }: { color: string }) {
  const corner = { position: 'absolute', width: 18, height: 18, borderColor: color } as const;
  return (
    <>
      <View style={[corner, { top: -1, left: -1, borderTopWidth: 2, borderLeftWidth: 2 }]} />
      <View style={[corner, { top: -1, right: -1, borderTopWidth: 2, borderRightWidth: 2 }]} />
      <View style={[corner, { bottom: -1, left: -1, borderBottomWidth: 2, borderLeftWidth: 2 }]} />
      <View style={[corner, { bottom: -1, right: -1, borderBottomWidth: 2, borderRightWidth: 2 }]} />
    </>
  );
}

/**
 * Aviso de tela cheia para problemas graves (erro de sensor, falha confirmada).
 * Reaparece só quando o conjunto de erros muda; "Lembrar depois" fecha até lá.
 */
export function CriticalAlert({ onOpen }: { onOpen: (id: PageId) => void }) {
  const c = useTheme();
  const st = useStyles();
  const r = useResponsive();
  const { alerts, s } = useLive();
  // Só problemas em tempo real do carro; lembretes de manutenção ficam nos avisos da página.
  const errors = alerts.filter((a) => a.tone === 'error' && (a.source === 'Sensor' || a.source === 'Código de falha'));
  const key = errors.map((a) => a.id).join('|');
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const visible = errors.length > 0 && dismissedKey !== key;
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, pulse]);

  if (!visible) return null;
  const [main, ...others] = errors;
  const hero = heroFor(main, s.values?.coolant ?? null);
  const isHot = main.id === 'hot' && s.values !== null;
  const dismiss = () => setDismissedKey(key);

  return (
    <View style={st.overlay} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <RadialGradient id="alert-glow" cx="50%" cy="50%" rx="60%" ry="60%" fx="50%" fy="50%">
            <Stop offset="0" stopColor={c.red} stopOpacity="0.18" />
            <Stop offset="1" stopColor={c.red} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#alert-glow)" />
      </Svg>

      <View style={[st.panel, r.mobile && st.panelMobile, { backgroundColor: c.side, borderColor: isHot ? c.red : c.redLine, borderWidth: isHot ? 2 : 1 }]}>
        <Brackets color={c.red} />

        <View style={st.header}>
          <View style={st.badge}>
            <Animated.View
              style={[
                st.beacon,
                {
                  backgroundColor: c.red,
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }),
                },
              ]}
            />
            <T style={[st.badgeText, { color: c.red }]}>ALERTA CRÍTICO</T>
          </View>
          <Pressable onPress={dismiss} accessibilityRole="button" accessibilityLabel="Fechar aviso" style={st.close}>
            <Feather name="x" size={18} color={c.soft} />
          </Pressable>
        </View>

        <View style={st.hero}>
          <View style={st.heroValueRow}>
            <T style={[st.heroValue, hero.mono && st.heroValueMono, r.mobile && st.heroValueMobile, { color: c.red }]}>{hero.value}</T>
            {hero.unit ? <T style={[st.heroUnit, { color: c.soft }]}>{hero.unit}</T> : null}
          </View>
          <Muted style={st.heroLabel}>{hero.label.toUpperCase()}</Muted>
        </View>

        {isHot && s.values ? <CoolantMeter value={s.values.coolant} c={c} st={st} /> : null}

        <T style={[st.title, isHot && st.titleHot, isHot && { color: c.red }]}>{isHot ? 'Motor superaquecendo' : main.title}</T>
        {isHot ? <Muted style={st.hotSub}>{main.title}</Muted> : null}
        <Muted style={st.detail}>{main.detail}</Muted>

        {others.length ? (
          <View style={[st.list, { borderColor: c.line }]}>
            {others.map((a) => (
              <View key={a.id} style={st.row}>
                <View style={[st.rowBar, { backgroundColor: c.red }]} />
                <T style={st.rowTitle} numberOfLines={1}>
                  {a.title}
                </T>
                <Muted style={st.rowSource}>{SYSTEM_LABEL[a.source]}</Muted>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[st.actions, r.mobile && st.actionsMobile]}>
          <Pressable onPress={dismiss} accessibilityRole="button" style={st.ghost}>
            <T style={[st.ghostText, { color: c.soft }]}>Lembrar depois</T>
          </Pressable>
          <Btn
            label={ACTION_LABEL[main.page]}
            variant="red"
            style={[st.primary, r.mobile && st.primaryMobile]}
            onPress={() => {
              dismiss();
              onOpen(main.page);
            }}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * No web a página rola: o overlay precisa cobrir a janela (fixed), não o conteúdo inteiro.
 * No aparelho a tela não rola, então absolute basta.
 */
const OVERLAY_POSITION = (Platform.OS === 'web' ? 'fixed' : 'absolute') as unknown as 'absolute';

const useStyles = themed(() =>
  StyleSheet.create({
    overlay: {
      position: OVERLAY_POSITION,
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 100,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      backgroundColor: 'rgba(5, 7, 12, 0.78)',
    },
    panel: {
      width: '100%',
      maxWidth: 560,
      padding: 28,
      gap: 18,
      borderWidth: 1,
      borderRadius: 16,
      boxShadow: '0px 24px 60px rgba(0, 0, 0, 0.45)',
    },
    panelMobile: { padding: 20, gap: 14 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    beacon: { width: 8, height: 8, borderRadius: 4 },
    badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 2 },
    close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    hero: { gap: 4 },
    heroValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    heroValue: { fontSize: 72, fontWeight: '300', lineHeight: 76, fontVariant: ['tabular-nums'] },
    heroValueMono: { fontSize: 52, fontWeight: '700', fontFamily: 'monospace', letterSpacing: 1 },
    heroValueMobile: { fontSize: 56, lineHeight: 60 },
    heroUnit: { fontSize: 22, fontWeight: '600', paddingBottom: 12 },
    heroLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6 },
    meter: { gap: 6 },
    meterTrack: { height: 4, borderRadius: 2, overflow: 'visible' },
    meterFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2 },
    meterTick: { position: 'absolute', top: -5, width: 2, height: 14, marginLeft: -1 },
    meterLimit: { position: 'absolute', top: -22, fontSize: 11, fontVariant: ['tabular-nums'], transform: [{ translateX: -50 }] },
    meterScale: { flexDirection: 'row', justifyContent: 'space-between' },
    meterText: { fontSize: 11, fontVariant: ['tabular-nums'] },
    title: { fontSize: 19, fontWeight: '700', lineHeight: 26 },
    titleHot: { fontSize: 30, fontWeight: '900', lineHeight: 34, letterSpacing: 0.5, textTransform: 'uppercase' },
    hotSub: { fontSize: 15, fontWeight: '600', marginTop: -8 },
    detail: { fontSize: 14, lineHeight: 21 },
    list: { gap: 10, paddingTop: 14, borderTopWidth: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    rowBar: { width: 3, height: 16, borderRadius: 2 },
    rowTitle: { flex: 1, fontSize: 13.5 },
    rowSource: { fontSize: 11, letterSpacing: 0.4 },
    actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
    actionsMobile: { flexDirection: 'column-reverse', alignItems: 'stretch' },
    ghost: { paddingVertical: 12, paddingHorizontal: 8 },
    ghostText: { fontSize: 13.5, fontWeight: '600' },
    primary: { paddingVertical: 13, paddingHorizontal: 22 },
    primaryMobile: { alignItems: 'center' },
  }),
);
