import { LinearGradient } from 'expo-linear-gradient';
import { Children, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { TopHeader } from './TopHeader';
import { SIDEBAR_W, SPACE, themed, useHud, useResponsive, useTheme, type Palette } from './theme';
import type { Tone } from '../mock/dashboard';

/* ---------- Texto ---------- */

export function T({ style, children, numberOfLines }: { style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  const c = useTheme();
  return (
    <Text style={[base.text, { color: c.text }, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Muted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useTheme();
  return (
    <T style={[{ color: c.muted }, style]} numberOfLines={numberOfLines}>
      {children}
    </T>
  );
}

export function toneColor(c: Palette, tone: Tone): string {
  return tone === 'ok' ? c.green : tone === 'warn' ? c.yellow : c.red;
}

/** Texto "● Normal" colorido pelo estado, como `.green` no HTML. */
export function Status({ tone = 'ok', children }: { tone?: Tone; children: ReactNode }) {
  const c = useTheme();
  return <T style={{ color: toneColor(c, tone), fontSize: 15 }}>● {children}</T>;
}

/** Etiqueta arredondada com fundo suave na cor do estado. */
export function Pill({ tone, children }: { tone: Tone | 'neutral'; children: ReactNode }) {
  const c = useTheme();
  const fg = tone === 'neutral' ? c.soft : toneColor(c, tone);
  const bg = tone === 'neutral' ? c.btn : tone === 'ok' ? c.greenSoft : tone === 'warn' ? c.yellowSoft : c.redSoft;
  return (
    <View style={[base.pill, { backgroundColor: bg }]}>
      <T style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{children}</T>
    </View>
  );
}

/* ---------- Página ---------- */

/** Área rolável de cada página (`main`), com o mesmo espaçamento e um fade de entrada. */
/** Pilha vertical com o espaçamento padrão entre blocos (`SPACE.md`). Use no lugar de margens soltas. */
export function Stack({ gap = SPACE.md, children, style }: { gap?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

export function Page({ children }: { children: ReactNode }) {
  const r = useResponsive();
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [anim]);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={r.mobile ? base.mainMobile : base.main} keyboardShouldPersistTaps="handled">
      <TopHeader />
      <Animated.View style={{ opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
        <Stack>{children}</Stack>
      </Animated.View>
    </ScrollView>
  );
}

export function Heading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  const { mobile } = useResponsive();
  const c = useTheme();
  return (
    <View style={base.heading}>
      <T style={{ color: c.green, fontSize: 13, fontWeight: '700', letterSpacing: 1.2 }}>{eyebrow}</T>
      <T style={[base.h1, mobile && { fontSize: 28 }]}>{title}</T>
      <Muted>{subtitle}</Muted>
    </View>
  );
}

/* ---------- Cartões ---------- */

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const c = useTheme();
  const hud = useHud();
  const radius = hud ? 28 : 22;
  return (
    <View style={[base.card, { borderColor: c.line, boxShadow: c.shadow, borderRadius: radius }, hud && { padding: 20 }, style]}>
      <LinearGradient colors={[c.cardFrom, c.cardTo]} start={{ x: 0, y: 0 }} end={hud ? { x: 0.3, y: 1 } : { x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
      {/* widget: filete de luz no topo, como o vidro das centrais multimídia */}
      {hud ? <View pointerEvents="none" style={[base.sheen, { backgroundColor: c.accentLine }]} /> : null}
      {children}
    </View>
  );
}

/**
 * Cabeçalho de cartão: ícone, título, subtítulo opcional e um elemento à direita.
 * Dentro do HUD vira cabeçalho de widget: ícone preenchido, rótulo em maiúsculas e o subtítulo como linha principal.
 */
export function CardTitle({ icon, title, subtitle, right }: { icon?: string; title: string; subtitle?: string; right?: ReactNode }) {
  const c = useTheme();
  const hud = useHud();
  if (hud) {
    return (
      <View style={base.cardTitle}>
        {icon ? (
          <View style={[base.cardIcon, { width: 34, height: 34, borderRadius: 11, backgroundColor: c.accent, boxShadow: `0px 4px 14px ${c.accentLine}` }]}>
            <T style={{ color: c.onAccent, fontSize: 15, fontWeight: '800' }}>{icon}</T>
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ color: c.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }} numberOfLines={1}>
            {title.toUpperCase()}
          </T>
          {subtitle ? (
            <T style={{ fontSize: 15, fontWeight: '700', marginTop: 1 }} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </View>
    );
  }
  return (
    <View style={base.cardTitle}>
      {icon ? (
        <View style={[base.cardIcon, { backgroundColor: c.accentSoft }]}>
          <T style={{ color: c.accent, fontSize: 14 }}>{icon}</T>
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontWeight: '700' }} numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <Muted style={{ fontSize: 12, marginTop: 2 }} numberOfLines={1}>
            {subtitle}
          </Muted>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Cartão de métrica (`.card.metric`): rótulo, valor grande e nota. */
export function Metric({ label, value, note, tone, children }: { label: string; value: string; note?: ReactNode; tone?: Tone; children?: ReactNode }) {
  const c = useTheme();
  return (
    <Card>
      <T>{label}</T>
      <T style={[base.value, tone ? { color: toneColor(c, tone) } : null]}>{value}</T>
      {typeof note === 'string' ? <Muted>{note}</Muted> : note}
      {children}
    </Card>
  );
}

/* ---------- Grade ---------- */

export function Cell({ children }: { span?: number; children: ReactNode }) {
  return <>{children}</>;
}

/** Grade de colunas iguais (ou pesos) com suporte a `<Cell span>` (`.wide` = largura total). */
export function Grid({ cols, weights, gap = SPACE.md, children, style }: { cols: number; weights?: number[]; gap?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ span?: number }>[];
  const rows: { el: ReactElement; span: number }[][] = [];
  let row: { el: ReactElement; span: number }[] = [];
  let used = 0;
  for (const el of items) {
    const span = Math.min(el.type === Cell ? (el.props.span ?? 1) : 1, cols);
    if (used + span > cols) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push({ el, span });
    used += span;
  }
  if (row.length) rows.push(row);
  const w = weights && weights.length === cols ? weights : null;
  return (
    <View style={[{ gap }, style]}>
      {rows.map((r, ri) => {
        let col = 0;
        const cells = r.map(({ el, span }, ci) => {
          const flex = w ? w.slice(col, col + span).reduce((a, b) => a + b, 0) : span;
          col += span;
          return (
            <View key={ci} style={{ flex, minWidth: 0 }}>
              {el}
            </View>
          );
        });
        const rest = w ? w.slice(col).reduce((a, b) => a + b, 0) : cols - col;
        return (
          <View key={ri} style={{ flexDirection: 'row', gap }}>
            {cells}
            {rest > 0 ? <View style={{ flex: rest }} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Botões ---------- */

export function Btn({
  label,
  onPress,
  variant = 'default',
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'red';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const c = useTheme();
  const [hover, setHover] = useState(false);
  const red = variant === 'red';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        base.btn,
        { backgroundColor: hover && !red ? c.btnHover : c.btn, borderColor: hover && !red ? c.accentLine : c.line },
        red ? { backgroundColor: c.red, borderWidth: 0 } : null,
        (pressed || disabled) && { opacity: 0.75 },
        style,
      ]}
    >
      <T style={{ fontSize: 13.3, fontWeight: '600', color: red ? '#fff' : c.text }}>{label}</T>
    </Pressable>
  );
}

/* ---------- Tabela ---------- */

export function Table({ headers, rows, flex }: { headers: string[]; rows: ReactNode[][]; flex?: number[] }) {
  const { mobile } = useResponsive();
  const st = useStyles();
  const f = (i: number) => flex?.[i] ?? 1;
  const table = (
    <View style={[{ marginTop: 15 }, mobile ? { minWidth: 560 } : null]}>
      <View style={st.tr}>
        {headers.map((h, i) => (
          <T key={h} style={[st.th, { flex: f(i) }]}>
            {h}
          </T>
        ))}
      </View>
      {rows.map((cells, ri) => (
        <View key={ri} style={[st.tr, ri === rows.length - 1 && { borderBottomWidth: 0 }]}>
          {cells.map((cell, ci) => (
            <View key={ci} style={[base.td, { flex: f(ci) }]}>
              {typeof cell === 'string' ? <T>{cell}</T> : cell}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
  return mobile ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {table}
    </ScrollView>
  ) : (
    table
  );
}

/* ---------- Formulário ---------- */

export function Field({
  label,
  value,
  onChangeText,
  secure,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  /** Campo de senha (texto oculto). */
  secure?: boolean;
  keyboardType?: 'default' | 'email-address';
}) {
  const st = useStyles();
  const c = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 7, marginVertical: 12 }}>
      <T>{label}</T>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        accessibilityLabel={label}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        style={[st.input, focus && { borderColor: c.redLine }]}
      />
    </View>
  );
}

export function Checkbox({ checked, onPress, label }: { checked: boolean; onPress: () => void; label: string }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} style={base.checkRow}>
      <View style={[base.switch, { backgroundColor: checked ? c.green : c.track }]}>
        <View style={[base.knob, checked && { transform: [{ translateX: 16 }] }]} />
      </View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}

/** Controle segmentado (ex.: tema Sistema / Claro / Escuro). */
export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  const c = useTheme();
  return (
    <View style={[base.segment, { backgroundColor: c.input, borderColor: c.line }]} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[base.segmentItem, on && { backgroundColor: c.accent }]}
          >
            <T style={{ fontSize: 13, fontWeight: '600', color: on ? c.onAccent : c.soft }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Estilos ---------- */

const useStyles = themed((c) =>
  StyleSheet.create({
    tr: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.line },
    th: { color: c.muted, fontSize: 12, fontWeight: '700', paddingVertical: 14, paddingHorizontal: 8 },
    input: { backgroundColor: c.input, borderWidth: 1, borderColor: c.line, borderRadius: 12, color: c.text, padding: 13, fontSize: 15, outlineWidth: 0 },
  }),
);

const base = StyleSheet.create({
  text: { fontSize: 15 },
  main: { paddingVertical: 22, paddingLeft: SIDEBAR_W + 26, paddingRight: 26, flexGrow: 1 },
  mainMobile: { paddingTop: 14, paddingHorizontal: 12, paddingBottom: 90 },
  heading: { gap: 4 },
  h1: { fontSize: 34, fontWeight: '700', marginVertical: 4 },
  card: { borderWidth: 1, borderRadius: 22, padding: 19, overflow: 'hidden', flexGrow: 1 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sheen: { position: 'absolute', top: 0, left: 28, right: 28, height: 1, opacity: 0.8 },
  value: { fontSize: 34, fontWeight: '800', marginVertical: 12 },
  pill: { borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10, alignSelf: 'flex-start' },
  btn: { alignSelf: 'flex-start', borderWidth: 1, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 25 },
  td: { paddingVertical: 14, paddingHorizontal: 8, justifyContent: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 10, minHeight: 32 },
  switch: { width: 38, height: 22, borderRadius: 11, padding: 3 },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff' },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 14, padding: 4, gap: 4, alignSelf: 'flex-start' },
  segmentItem: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
});
