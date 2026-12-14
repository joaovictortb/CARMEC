import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { monthBase } from '../../mock/dashboard';
import { rangeKm, tripKml } from '../../obd/insights';
import { fmt } from '../../obd/pids';
import { FIESTA } from '../../obd/vehicle';
import { StudioCar } from '../../scene/StudioCar';
import { useLive } from '../live';
import { Card, Muted, T } from '../primitives';
import { Dot, go, linkColor } from '../Shell';
import { themed, useResponsive, useTheme } from '../theme';

/** Arco do medidor (centro 100,105, raio 85), de 0 a 100%. */
function arc(pct: number) {
  const p = Math.min(100, Math.max(0, pct)) / 100;
  const a = Math.PI * (1 - p);
  return `M15 105 A85 85 0 0 1 ${(100 + 85 * Math.cos(a)).toFixed(1)} ${(105 - 85 * Math.sin(a)).toFixed(1)}`;
}

/** Combustível, autonomia, temperatura do motor e bateria. */
export function FuelPanel({ inline }: { inline?: boolean }) {
  const c = useTheme();
  const st = useStyles();
  const { compact } = useResponsive();
  const { s } = useLive();
  const v = s.values;
  const fuel = v?.fuelLevel ?? 0;
  const fuelColor = fuel < 12 ? c.red : fuel < 25 ? c.yellow : c.green;
  const range = rangeKm(s, tripKml(s) ?? monthBase.kml);
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Dot color={linkColor(c, s.link)} />
        <T style={{ fontWeight: '700' }}>Status do veículo</T>
      </View>
      <View style={st.gauge}>
        <Svg width="100%" height={104} viewBox="0 0 200 120">
          <Path d="M15 105 A85 85 0 0 1 185 105" fill="none" stroke={c.track} strokeWidth={12} strokeLinecap="round" />
          {v ? <Path d={arc(fuel)} fill="none" stroke={fuelColor} strokeWidth={12} strokeLinecap="round" /> : null}
        </Svg>
        <T style={st.percent}>{v ? `${fmt(fuel)}%` : '--'}</T>
      </View>
      <Muted style={{ textAlign: 'center', fontSize: 13 }}>Combustível</Muted>
      <T style={{ textAlign: 'center', fontSize: 13, marginTop: 2, fontWeight: '600' }}>{range ? `≈ ${fmt(range)} km de autonomia` : 'Sem leitura'}</T>
      <View style={[st.minis, { borderTopColor: c.line }]}>
        <View style={{ alignItems: 'center' }}>
          <T style={{ fontWeight: '800' }}>{v ? `${fmt(v.coolant)} °C` : '--'}</T>
          <Muted style={{ fontSize: 11 }}>🌡 Motor</Muted>
        </View>
        <View style={{ alignItems: 'center' }}>
          <T style={{ fontWeight: '800' }}>{v ? `${fmt(v.moduleVoltage, 1)} V` : '--'}</T>
          <Muted style={{ fontSize: 11 }}>▣ Bateria</Muted>
        </View>
        <View style={{ alignItems: 'center' }}>
          <T style={{ fontWeight: '800' }}>{v ? `${fmt(v.iat)} °C` : '--'}</T>
          <Muted style={{ fontSize: 11 }}>≋ Admissão</Muted>
        </View>
      </View>
    </>
  );
  if (inline) return <Card>{body}</Card>;
  return <View style={[st.fuel, { width: compact ? 260 : 290 }]}>{body}</View>;
}

/** Destaque do topo: Fiesta 3D em estúdio, identificação, estado geral e painel de combustível. */
export function Hero() {
  const c = useTheme();
  const st = useStyles();
  const { mobile, compact } = useResponsive();
  const { s, alerts, health } = useLive();
  const errors = alerts.filter((a) => a.tone === 'error');
  const warns = alerts.filter((a) => a.tone === 'warn' && a.source !== 'Conexão');
  const state =
    s.link !== 'connected'
      ? { color: c.yellow, icon: 'ᛒ', title: s.link === 'connecting' ? 'Conectando…' : 'OBD desconectado', text: 'Aguardando leitura da central do motor.' }
      : errors.length
        ? { color: c.red, icon: '!', title: 'Atenção!', text: errors[0].title }
        : warns.length
          ? { color: c.yellow, icon: '!', title: 'Quase tudo certo', text: `${warns.length} item(ns) para acompanhar.` }
          : { color: c.green, icon: '✓', title: 'Tudo certo!', text: 'Seu carro está em boas condições.' };
  const dark = c.mode === 'dark';
  const fade = dark ? '7,9,13' : '255,255,255';
  const chips = [FIESTA.plate, `${fmt(s.engine.odometerKm)} km`, `Flex · E${FIESTA.ethanolPct}`, `Saúde ${health}%`].slice(0, mobile ? 3 : 4);

  return (
    <View style={[st.hero, mobile && { height: 470 }, { borderColor: c.line }]}>
      <LinearGradient colors={[c.heroFrom, c.heroTo]} start={{ x: 0.7, y: 0 }} end={{ x: 0.4, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* Luz de estúdio atrás do carro e reflexo no piso */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="heroGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={c.heroGlow} />
            <Stop offset="1" stopColor={c.heroGlow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="heroFloor" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={dark ? '#ffffff' : '#9aa3b2'} stopOpacity={dark ? 0.12 : 0.35} />
            <Stop offset="1" stopColor={dark ? '#ffffff' : '#9aa3b2'} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={mobile ? '50%' : '56%'} cy={mobile ? '72%' : '45%'} rx={mobile ? '60%' : '30%'} ry={mobile ? '34%' : '62%'} fill="url(#heroGlow)" />
        <Ellipse cx={mobile ? '50%' : '56%'} cy={mobile ? '90%' : '86%'} rx={mobile ? '48%' : '24%'} ry="9%" fill="url(#heroFloor)" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, mobile ? { top: 265 } : compact ? { left: '16%', right: 270 } : { left: '28%', right: 300 }]}>
        <StudioCar tone={c.mode} distance={mobile ? 6.2 : compact ? 7 : 5.3} label="Ford New Fiesta branco em 3D. Arraste para girar." />
      </View>
      <LinearGradient
        pointerEvents="none"
        colors={mobile ? [`rgba(${fade},0.92)`, `rgba(${fade},0.55)`, `rgba(${fade},0)`] : [`rgba(${fade},0.94)`, `rgba(${fade},0.6)`, `rgba(${fade},0)`]}
        locations={mobile ? [0, 0.45, 0.6] : [0, 0.3, 0.5]}
        start={{ x: 0, y: 0 }}
        end={mobile ? { x: 0, y: 1 } : { x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="box-none" style={[st.heroCopy, mobile && { maxWidth: '100%', padding: 22 }]}>
        <View style={st.ford}>
          <T style={st.fordText}>Ford</T>
        </View>
        <T style={[st.h1, mobile && { fontSize: 38 }]}>{FIESTA.model}</T>
        <T style={[st.model, mobile && { fontSize: 20 }]}>1.5 Sigma · {FIESTA.year}</T>
        <View style={st.chips}>
          {chips.map((chip) => (
            <View key={chip} style={[st.chip, { backgroundColor: dark ? 'rgba(255,255,255,0.07)' : 'rgba(17,21,32,0.05)', borderColor: c.line }]}>
              <T style={{ fontSize: 12, fontWeight: '600', color: c.soft }}>{chip}</T>
            </View>
          ))}
        </View>
        <Pressable onPress={() => go(errors[0]?.page ?? warns[0]?.page ?? 'diagnostico')} accessibilityRole="button" style={st.good}>
          <View style={[st.check, { borderColor: state.color }]}>
            <T style={{ color: state.color, fontSize: 20, fontWeight: '800' }}>{state.icon}</T>
          </View>
          <View style={{ flexShrink: 1 }}>
            <T style={{ fontSize: 17, fontWeight: '700' }}>{state.title}</T>
            <Muted style={{ fontSize: 13 }} numberOfLines={1}>
              {state.text}
            </Muted>
          </View>
        </Pressable>
      </View>
      {mobile ? null : <FuelPanel />}
    </View>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    hero: { height: 335, borderWidth: 1, borderRadius: 25, overflow: 'hidden', marginBottom: 16, boxShadow: c.shadow },
    heroCopy: { padding: 28, maxWidth: '46%' },
    ford: {
      alignSelf: 'flex-start',
      backgroundColor: '#124c9b',
      borderWidth: 2,
      borderColor: '#5aa6ff',
      borderRadius: 999,
      paddingVertical: 3,
      paddingHorizontal: 20,
      marginBottom: 8,
    },
    fordText: { fontStyle: 'italic', fontWeight: '700', fontSize: 18, fontFamily: 'Georgia', color: '#fff' },
    h1: { fontSize: 50, fontStyle: 'italic', fontWeight: '800', letterSpacing: -2 },
    model: { fontSize: 22, color: c.soft },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
    chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
    good: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
    check: { borderWidth: 3, borderRadius: 999, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    fuel: {
      position: 'absolute',
      right: 16,
      top: 16,
      bottom: 16,
      backgroundColor: c.overlay,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 22,
      padding: 18,
    },
    gauge: { width: 170, height: 104, marginTop: 10, alignSelf: 'center' },
    percent: { position: 'absolute', top: 48, left: 0, right: 0, textAlign: 'center', fontSize: 30, fontWeight: '800' },
    minis: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 'auto', paddingTop: 12, borderTopWidth: 1 },
  }),
);
