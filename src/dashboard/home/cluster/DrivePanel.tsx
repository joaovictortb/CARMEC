import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { monthBase } from '../../../mock/dashboard';
import { ecoScore, rangeKm, shiftAdvice, tripKml, type ShiftAdvice } from '../../../obd/insights';
import { fmt } from '../../../obd/pids';
import type { ObdState } from '../../../obd/store';
import { T } from '../../primitives';
import { go } from '../../Shell';
import { ellipsis, type ClusterColors, type ClusterMessage } from './shared';

/*
 * Computador de bordo da versão B (lado direito): mensagem do carro, nota de
 * condução econômica com indicador de troca de marcha, consumo instantâneo com
 * histórico de 60 s e média da viagem, resumo da viagem e sinais vitais.
 */

const ADVICE: Record<ShiftAdvice, (gear: number) => string> = {
  up: (g) => `▲ Suba para ${g + 1}ª`,
  down: (g) => `▼ Reduza para ${g - 1}ª`,
  ok: () => 'Marcha ideal',
  idle: () => 'Parado',
};

function duration(seconds: number) {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

/** Barras do consumo instantâneo (amostras agrupadas de 3 em 3) com a média da viagem tracejada. */
function KmlBars({ data, avg, width, k }: { data: number[]; avg: number | null; width: number; k: ClusterColors }) {
  const H = 46;
  const MAX = 25; // km/l: topo da escala
  const groups: number[] = [];
  for (let i = 0; i < data.length; i += 3) {
    const g = data.slice(i, i + 3);
    groups.push(g.reduce((a, b) => a + b, 0) / g.length);
  }
  const n = 40;
  const bw = width / n;
  const offset = n - groups.length;
  const y = (v: number) => H - (Math.min(MAX, v) / MAX) * (H - 2);
  return (
    <Svg width={width} height={H}>
      <Line x1={0} y1={H - 0.5} x2={width} y2={H - 0.5} stroke={k.faint} />
      {groups.map((v, i) => (
        <Rect key={i} x={(i + offset) * bw + 1} y={y(v)} width={Math.max(1, bw - 2)} height={H - y(v)} rx={1.5} fill={k.accent} fillOpacity={i === groups.length - 1 ? 1 : 0.55} />
      ))}
      {avg ? <Line x1={0} y1={y(avg)} x2={width} y2={y(avg)} stroke={k.text} strokeOpacity={0.6} strokeDasharray="4 4" /> : null}
    </Svg>
  );
}

function EcoRing({ score, k }: { score: number | null; k: ClusterColors }) {
  const r = 27;
  const len = 2 * Math.PI * r;
  const pct = (score ?? 0) / 100;
  const color = score === null ? k.faint : score >= 70 ? k.accent : score >= 45 ? k.warn : k.alert;
  return (
    <View style={{ width: 66, height: 66, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={66} height={66} style={StyleSheet.absoluteFill}>
        <Circle cx={33} cy={33} r={r} stroke={k.faint} strokeWidth={6} fill="none" />
        <Circle cx={33} cy={33} r={r} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={`${len * pct} ${len}`} transform="rotate(-90 33 33)" />
      </Svg>
      <T style={{ color: k.text, fontSize: 19, fontWeight: '800' }}>{score === null ? '--' : score}</T>
    </View>
  );
}

function Stat({ label, value, k }: { label: string; value: string; k: ClusterColors }) {
  return (
    <View style={{ flexBasis: '46%', flexGrow: 1 }}>
      <T style={[st.label, { color: k.dim }]}>{label}</T>
      <T style={{ color: k.text, fontSize: 16, fontWeight: '700', marginTop: 1 }}>{value}</T>
    </View>
  );
}

function Vital({ label, value, warn, k }: { label: string; value: string; warn: boolean; k: ClusterColors }) {
  return (
    <View style={[st.vital, { borderColor: warn ? k.alert : k.faint }]}>
      <T style={[st.label, { color: warn ? k.alert : k.dim }]}>{label}</T>
      <T style={{ color: warn ? k.alert : k.text, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

export function DrivePanel({ k, s, msg }: { k: ClusterColors; s: ObdState; msg: ClusterMessage }) {
  const [barsW, setBarsW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - barsW) > 1) setBarsW(w);
  };
  const v = s.values;
  const e = s.engine;
  const score = ecoScore(s);
  const advice = shiftAdvice(v);
  const avg = tripKml(s);
  const range = rangeKm(s, avg ?? monthBase.kml);
  const moving = !!v && v.speed > 3;
  const avgSpeed = e.tripSeconds > 30 ? (e.tripKm / e.tripSeconds) * 3600 : null;

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <Pressable onPress={() => go(msg.page)} accessibilityRole="button" accessibilityLabel={`${msg.title}: ${msg.detail}`} style={[st.msg, { borderColor: msg.color }]}>
        <View style={[st.dot, { backgroundColor: msg.color }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ color: msg.color, fontSize: 13, fontWeight: '800' }}>{msg.title}</T>
          <T style={{ color: k.dim, fontSize: 11 }} numberOfLines={1}>
            {ellipsis(msg.detail, 48)}
          </T>
        </View>
        <T style={{ color: k.dim, fontSize: 16 }}>›</T>
      </Pressable>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <EcoRing score={score} k={k} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={[st.label, { color: k.dim }]}>CONDUÇÃO ECONÔMICA · 60 s</T>
          <T style={{ color: advice === 'up' || advice === 'down' ? k.accent : k.text, fontSize: 15, fontWeight: '700', marginTop: 3 }}>{ADVICE[advice](v?.gear ?? 0)}</T>
          <T style={{ color: k.dim, fontSize: 11, marginTop: 1 }} numberOfLines={1}>
            {v ? `${fmt(v.load)}% de carga · ${fmt(v.rpm)} rpm` : 'sem leitura'}
          </T>
        </View>
      </View>

      <View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <T style={[st.label, { color: k.dim }]}>CONSUMO</T>
            <T style={{ color: k.text, fontSize: 28, fontWeight: '300', fontStyle: 'italic', lineHeight: 32 }}>
              {moving && v ? fmt(v.kml, 1) : '--'}
              <T style={{ color: k.dim, fontSize: 12, fontStyle: 'normal' }}> km/l agora</T>
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T style={[st.label, { color: k.dim }]}>MÉDIA DA VIAGEM</T>
            <T style={{ color: k.accent, fontSize: 16, fontWeight: '800' }}>{avg ? `${fmt(avg, 1)} km/l` : '--'}</T>
          </View>
        </View>
        <View onLayout={onLayout} style={{ marginTop: 6 }}>
          {barsW ? <KmlBars data={s.kmlHistory} avg={avg} width={barsW} k={k} /> : <View style={{ height: 46 }} />}
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, columnGap: 10 }}>
        <Stat label="TEMPO" value={duration(e.tripSeconds)} k={k} />
        <Stat label="DISTÂNCIA" value={`${fmt(e.tripKm, 1)} km`} k={k} />
        <Stat label="VEL. MÉDIA" value={avgSpeed ? `${fmt(avgSpeed)} km/h` : '--'} k={k} />
        <Stat label="VEL. MÁXIMA" value={`${fmt(e.maxSpeed)} km/h`} k={k} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 'auto' }}>
        <Vital label="TANQUE" value={v ? `${fmt(v.fuelLevel)}%${range ? ` · ${fmt(range)} km` : ''}` : '--'} warn={!!v && v.fuelLevel < 12} k={k} />
        <Vital label="MOTOR" value={v ? `${fmt(v.coolant)} °C` : '--'} warn={!!v && v.coolant >= 105} k={k} />
        <Vital label="BATERIA" value={v ? `${fmt(v.moduleVoltage, 1)} V` : '--'} warn={!!v && v.rpm > 500 && v.moduleVoltage < 12.6} k={k} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  msg: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  vital: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 8 },
});
