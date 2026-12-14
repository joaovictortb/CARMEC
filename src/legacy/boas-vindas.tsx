import { router } from 'expo-router';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from '../ui/Backdrop';
import { GhostButton, PrimaryButton } from '../ui/Form';
import { Glass } from '../ui/Glass';
import { color, display, font, WIDE } from '../ui/theme';

const POINTS: [string, string][] = [
  ['Lê o seu carro', 'Velocidade, rotação, temperatura, bateria, combustível e códigos de falha, direto da porta OBD.'],
  ['Explica com evidência', 'Quando algo muda, o mecânico de bordo mostra qual leitura, em que momento e por quê.'],
  ['Só leitura', 'O CarMec nunca apaga códigos nem envia comandos ao carro.'],
];

export default function BoasVindas() {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Backdrop paint="#3b3f45" wide={wide} panelOpen={wide} dim={0.25} />
      <View style={[styles.wrap, wide ? styles.wrapWide : { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={{ gap: 4 }}>
          <Text style={[styles.logo, wide && { fontSize: 64 }]}>CarMec</Text>
          <View style={styles.swoosh} />
          <Text style={[styles.tag, wide && { fontSize: 26 }]}>Seu mecânico de bordo</Text>
        </View>
        <Glass radius={28} tint={color.lamp} style={[styles.card, wide && { width: 460 }]}>
          {POINTS.map(([t, d], i) => (
            <View key={t} style={[styles.point, i > 0 && styles.rule]}>
              <Text style={styles.pointT}>{t}</Text>
              <Text style={styles.pointD}>{d}</Text>
            </View>
          ))}
          <PrimaryButton label="Começar" onPress={() => router.replace('/cadastro')} />
          <GhostButton label="Leva cerca de um minuto" onPress={() => router.replace('/cadastro')} />
        </Glass>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  wrap: { flex: 1, justifyContent: 'space-between', padding: 16 },
  wrapWide: { flexDirection: 'row', alignItems: 'flex-end', padding: 48 },
  logo: { fontFamily: display.black, fontSize: 48, color: color.text, letterSpacing: 0.5 },
  swoosh: { height: 3, width: 110, backgroundColor: color.lamp, borderRadius: 2, marginLeft: 30, marginTop: -6, transform: [{ skewX: '-20deg' }] },
  tag: { fontFamily: display.semi, fontSize: 22, color: color.silver, marginTop: 6 },
  card: { padding: 22, gap: 12 },
  point: { gap: 4, paddingVertical: 6 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, paddingTop: 12 },
  pointT: { fontFamily: display.bold, fontSize: 21, color: color.text },
  pointD: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: color.silver },
});
