// Peças de formulário do CarMec: rótulo visível, campo alto (≥ 48 px), chips de escolha.

import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { color, display, font } from './theme';

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={color.dim}
        accessibilityLabel={label}
        {...input}
        style={[styles.input, error ? { borderColor: color.red } : null, input.style]}
      />
      {error ? <Text style={[styles.hint, { color: color.red }]}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Choice<T extends string | number>({ label, options, value, onChange, wrap = true }: {
  label?: string; options: { id: T; label: string; sub?: string }[]; value: T | null; onChange: (v: T) => void; wrap?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[{ flexDirection: 'row', gap: 8 }, wrap && { flexWrap: 'wrap' }]}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Pressable key={String(o.id)} onPress={() => onChange(o.id)} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.8 }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <Text style={[styles.chipT, on && { color: '#1a0f04' }]}>{o.label}</Text>
              {o.sub && <Text style={[styles.chipS, on && { color: '#3b2508' }]}>{o.sub}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggleRow} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleL}>{label}</Text>
        {sub && <Text style={styles.hint}>{sub}</Text>}
      </View>
      <View style={[styles.track, value && { backgroundColor: color.lamp }]}>
        <View style={[styles.knob, value && { transform: [{ translateX: 20 }] }]} />
      </View>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.primary, disabled && { opacity: 0.4 }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityState={{ disabled }}>
      <Text style={styles.primaryT}>{label}</Text>
    </Pressable>
  );
}

export function GhostButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      <Text style={styles.ghostT}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.medium, fontSize: 14, color: color.silver },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: color.dim, lineHeight: 18 },
  input: { minHeight: 50, borderRadius: 14, paddingHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: color.line, color: color.text, fontFamily: font.regular, fontSize: 16 },
  chip: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: color.line, justifyContent: 'center' },
  chipOn: { backgroundColor: color.lamp, borderColor: color.lamp },
  chipT: { fontFamily: font.semi, fontSize: 14.5, color: color.text },
  chipS: { fontFamily: font.regular, fontSize: 12, color: color.dim, marginTop: 1 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  toggleL: { fontFamily: font.medium, fontSize: 15, color: color.text },
  track: { width: 48, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  primary: { minHeight: 52, borderRadius: 26, backgroundColor: color.lamp, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  primaryT: { fontFamily: display.bold, fontSize: 21, color: '#1a0f04' },
  ghost: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  ghostT: { fontFamily: font.medium, fontSize: 15, color: color.silver },
});
