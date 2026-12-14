import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';
import { SENSORS, formatClock, formatValue } from '../domain/sensors';
import { answer, suggestions, type Answer, type Ctx, type Part } from '../mechanic/explain';
import { clockOf, sessionStore, useSession } from '../store/session';
import { useStore } from '../store/createStore';
import { uiStore, type ChatMsg } from '../store/ui';
import { Icon } from './Icon';
import { useProfile } from '../store/profile';
import { readingOf } from '../store/session';
import { color, font, tnum } from './theme';

const ctxNow = (): Ctx => {
  const u = uiStore.get();
  return { s: sessionStore.get(), sensor: u.sensor, cursorT: u.cursorT, range: u.range, companions: u.evidence?.companions };
};

function ask(q: string) {
  const c = ctxNow();
  const a = answer(q, c);
  uiStore.set((u) => ({
    messages: [...u.messages, { id: `u${u.messages.length}`, who: 'user', text: q }, { id: `a${u.messages.length}`, who: 'carmec', answer: a }],
  }));
}

export function Chat() {
  const sensor = useStore(uiStore, (u) => u.sensor);
  const cursorT = useStore(uiStore, (u) => u.cursorT);
  const messages = useStore(uiStore, (u) => u.messages);
  const started = useSession((s) => s.startedAtMs);
  const simT = useSession((s) => s.simT);
  const origin = useSession((s) => s.origin);
  const [text, setText] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const def = SENSORS[sensor];
  const mech = useProfile((p) => p.mechanic.name);
  const moving = useSession((s) => { const r = readingOf(s, 'speed'); return r.kind === 'live' && r.v > 5; });

  // Ao abrir pelo gráfico, a conversa já começa com a pergunta contextual respondida.
  useEffect(() => {
    if (uiStore.get().messages.length === 0) ask(suggestions(ctxNow())[0]);
  }, []);
  // Rola até a última pergunta, não até o fim: a evidência em destaque fica no topo da tela.
  const lastQ = useRef(0);
  useEffect(() => { setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, lastQ.current - 4), animated: true }), 80); }, [messages.length]);

  const t = cursorT ?? sessionStore.get().series[sensor].at(-1)?.t ?? null;
  const pt = t === null ? undefined : sessionStore.get().series[sensor].find((p) => p.t >= t) ?? undefined;
  const sugg = suggestions(ctxNow());

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={styles.head}>
        <Pressable onPress={() => uiStore.set({ chatOpen: false })} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar ao gráfico" hitSlop={8}>
          <Icon name="back" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{mech}</Text>
          <Text style={[styles.ctx, tnum]} numberOfLines={2}>
            Olhando {def.label.toLowerCase()}{pt ? ` · ${formatValue(sensor, pt.v)} ${def.unit} às ${formatClock(clockOf({ startedAtMs: started }, pt.t))}` : ''} · {origin === 'simulado' ? 'sessão simulada' : 'sessão real'}
          </Text>
        </View>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
        {messages.map((m, i) => (
          <View key={m.id} onLayout={m.who === 'user' && i >= messages.length - 2 ? (e) => { lastQ.current = e.nativeEvent.layout.y; } : undefined}>
            <Bubble m={m} />
          </View>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginVertical: 8 }} contentContainerStyle={{ gap: 8 }}>
        {sugg.map((q) => (
          <Pressable key={q} onPress={() => ask(q)} style={styles.sugg} accessibilityRole="button">
            <Text style={styles.suggT}>{q}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {moving ? (
        <Text style={styles.moving}>Carro em movimento: toque numa pergunta rápida. Para digitar, pare o carro.</Text>
      ) : (
      <View style={styles.inputRow}>
        <TextInput
          value={text} onChangeText={setText} placeholder={`Pergunte ao ${mech}`}
          placeholderTextColor={color.dim} style={styles.input}
          onSubmitEditing={() => { if (text.trim()) { ask(text.trim()); setText(''); } }}
          returnKeyType="send" accessibilityLabel="Pergunta ao CarMec"
        />
        <Pressable onPress={() => { if (text.trim()) { ask(text.trim()); setText(''); } }} style={styles.send} accessibilityRole="button" accessibilityLabel="Enviar">
          <Icon name="send" color={color.void} size={20} />
        </Pressable>
      </View>
      )}
      {/* nota para leitores de tela e quem lê rápido: a explicação é local */}
      <Text style={styles.foot}>Explicação gerada por regras locais, sem IA online. {simT >= 0 && origin === 'simulado' ? 'Os dados são simulados.' : ''}</Text>
    </KeyboardAvoidingView>
  );
}

function Parts({ parts, style }: { parts: Part[]; style?: object }) {
  const started = useSession((s) => s.startedAtMs);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        typeof p === 'string' ? <Text key={i}>{p}</Text> : (
          <Text
            key={i} accessibilityRole="link" style={[styles.time, tnum]}
            onPress={() => uiStore.set({ chatOpen: false, sensor: p.sensor, cursorT: p.t })}
          >
            {formatClock(clockOf({ startedAtMs: started }, p.t))}
          </Text>
        ),
      )}
    </Text>
  );
}

function Bubble({ m }: { m: ChatMsg }) {
  if (m.who === 'user') {
    return <View style={styles.user}><Text style={styles.userT}>{m.text}</Text></View>;
  }
  const a = m.answer as Answer;
  return (
    <View style={styles.bot}>
      {a.highlight && (
        <View style={styles.hl}>
          <View style={styles.hlBar} />
          <Parts parts={a.highlight} style={styles.hlT} />
        </View>
      )}
      {a.paragraphs.map((p, i) => <Parts key={i} parts={p} style={styles.p} />)}
      {a.nextStep && <Text style={styles.next}><Text style={{ fontFamily: font.semi, color: color.text }}>Próximo passo. </Text>{a.nextStep}</Text>}
      {a.simulated && <Text style={styles.sim}>Comentando dados de uma sessão simulada.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  title: { fontFamily: font.semi, fontSize: 20, color: color.text },
  ctx: { fontFamily: font.regular, fontSize: 12.5, color: color.silver, lineHeight: 17 },
  user: { alignSelf: 'flex-end', maxWidth: '86%', backgroundColor: color.text, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  userT: { fontFamily: font.medium, fontSize: 15, color: color.void, lineHeight: 21 },
  bot: { alignSelf: 'flex-start', maxWidth: '96%', gap: 10 },
  hl: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,178,36,0.09)' },
  hlBar: { width: 3, borderRadius: 2, backgroundColor: color.amber },
  hlT: { flex: 1, fontFamily: font.medium, fontSize: 15, color: color.text, lineHeight: 21 },
  p: { fontFamily: font.regular, fontSize: 15, color: color.silver, lineHeight: 22 },
  next: { fontFamily: font.regular, fontSize: 14.5, color: color.silver, lineHeight: 21, paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: color.line },
  sim: { fontFamily: font.medium, fontSize: 12, color: color.dim },
  time: { fontFamily: font.semi, color: color.amber, textDecorationLine: 'underline' },
  sugg: { minHeight: 38, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 19, borderWidth: 1, borderColor: color.line },
  suggT: { fontFamily: font.medium, fontSize: 14, color: color.silver },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.08)', color: color.text, fontFamily: font.regular, fontSize: 16 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.text, alignItems: 'center', justifyContent: 'center' },
  moving: { fontFamily: font.medium, fontSize: 13, color: color.amber, textAlign: 'center', paddingVertical: 8 },
  foot: { fontFamily: font.regular, fontSize: 11.5, color: color.dim, marginTop: 8, textAlign: 'center' },
});
