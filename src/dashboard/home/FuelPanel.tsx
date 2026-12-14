import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { monthBase } from '../../mock/dashboard';
import { rangeKm, tripKml } from '../../obd/insights';
import { fmt } from '../../obd/pids';
import { useLive } from '../live';
import { Card, Muted, T } from '../primitives';
import { Dot, linkColor } from '../Shell';
import { themed, useTheme } from '../theme';

/** Arco do medidor (centro 100,105, raio 85), de 0 a 100%. */
function arc(pct: number) {
  const p = Math.min(100, Math.max(0, pct)) / 100;
  const a = Math.PI * (1 - p);
  return `M15 105 A85 85 0 0 1 ${(100 + 85 * Math.cos(a)).toFixed(1)} ${(105 - 85 * Math.sin(a)).toFixed(1)}`;
}

/** Combustível, autonomia, temperatura do motor e bateria (celular: o painel mostra só a faixa central). */
export function FuelPanel() {
  const c = useTheme();
  const st = useStyles();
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
  return <Card>{body}</Card>;
}

const useStyles = themed((c) =>
  StyleSheet.create({
    gauge: { width: 170, height: 104, marginTop: 10, alignSelf: 'center' },
    percent: { position: 'absolute', top: 48, left: 0, right: 0, textAlign: 'center', fontSize: 30, fontWeight: '800', color: c.text },
    minis: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 14, paddingTop: 12, borderTopWidth: 1 },
  }),
);
