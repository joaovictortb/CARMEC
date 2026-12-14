import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SENSORS, SYSTEMS, formatAgo, formatClock, formatValue, type SensorId, type SystemId } from '../domain/sensors';
import { observe, type Observation } from '../mechanic/observe';
import { FiestaScene, type Anchor, type AnchorId, type Quality } from '../scene/FiestaScene';
import type { ScenarioId } from '../sim/scenarios';
import { simulator } from '../sim/simulator';
import { useStore } from '../store/createStore';
import { clockOf, linkOf, readingOf, sessionStore, useSession } from '../store/session';
import { ui, uiStore, type Tab } from '../store/ui';
import { Chat } from '../ui/Chat';
import { Cockpit } from '../ui/Cockpit';
import { Demo } from '../ui/Demo';
import { Evidence } from '../ui/Evidence';
import { Glass } from '../ui/Glass';
import { History } from '../ui/History';
import { Panel } from '../ui/Panel';
import { DriveMode, HealthPanel, ReadingsGrid, TripLine } from '../ui/HomeHud';
import { Maintenance } from '../ui/Maintenance';
import { useProfile, vehicleTitle } from '../store/profile';
import { Speedometer } from '../ui/Speedometer';
import { color, display, font, motion, tnum, WIDE } from '../ui/theme';

const ANCHORS: AnchorId[] = ['arrefecimento', 'eletrica', 'motor', 'combustivel', 'mecanico'];
const SCENARIO_IDS: ScenarioId[] = ['parado', 'normal', 'estrada', 'ocorrencia', 'combustivel', 'falha', 'bateria', 'sinal', 'sensor'];

/** Qualidade da cena: reflexo do piso e animação do mecânico só onde há fôlego. */
function pickQuality(wide: boolean): Quality {
  if (Platform.OS !== 'web') return 'leve';
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4;
  return wide && cores >= 4 ? 'alta' : 'leve';
}

export default function Home() {
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE;
  const insets = useSafeAreaInsets();
  const { auto } = useLocalSearchParams<{ auto?: string }>();

  const focus = useStore(uiStore, (u) => u.focus);
  const chatOpen = useStore(uiStore, (u) => u.chatOpen);
  const demoOpen = useStore(uiStore, (u) => u.demoOpen);
  const tab = useStore(uiStore, (u) => u.tab);
  const paint = useProfile((p) => p.vehicle.paint);
  const onboarded = useProfile((p) => p.onboarded);
  const driveMode = useStore(uiStore, (u) => u.driveMode);
  const evidence = useStore(uiStore, (u) => u.evidence);
  const phase = useSession((s) => s.phase);
  const [sceneReady, setSceneReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const quality = useMemo(() => pickQuality(wide), [wide]);

  const anchors = useMemo(
    () => Object.fromEntries(ANCHORS.map((id) => [id, { x: new Animated.Value(-200), y: new Animated.Value(-200), show: new Animated.Value(0) }])) as Record<AnchorId, Anchor>,
    [],
  );

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!onboarded) return;
    if (auto && SCENARIO_IDS.includes(auto as ScenarioId)) simulator.start(auto as ScenarioId);
    // Sem adaptador: a garagem abre com o motor ligado numa sessão simulada (marcada como tal).
    else if (sessionStore.get().phase === 'idle') simulator.start('parado');
  }, [auto, onboarded]);
  useEffect(() => () => simulator.stop(), []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') ui.back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Painel lateral (desktop) ou folha inferior (celular): sistema, evidência ou conversa.
  const open = phase !== 'idle' && tab === 'garagem' && (focus !== 'garage' || evidence !== null);
  const lastSys = useRef<SystemId>('arrefecimento');
  if (focus !== 'garage') lastSys.current = focus;
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(reveal, { toValue: open ? 1 : 0, duration: open ? motion.select : motion.back, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [open, reveal]);

  const openMechanic = () => {
    const o = observe(sessionStore.get());
    if (o) ui.openEvidence(o);
  };

  const top = insets.top + (wide ? 14 : 10);
  const gap = wide ? 32 : 14;
  const inGarage = tab === 'garagem';
  const showHud = phase !== 'idle' && inGarage && !open;

  if (!onboarded) return <Redirect href="/boas-vindas" />;
  if (driveMode) return <DriveMode onExit={() => uiStore.set({ driveMode: false })} />;

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>
        <FiestaScene
          focus={focus} wide={wide} hasPanel={open} paint={paint} quality={quality} animate={!reduceMotion && quality === 'alta'}
          anchors={anchors} mechanicSelected={evidence !== null}
          onSelectSystem={(id) => { if (sessionStore.get().phase !== 'idle') ui.select(id, SYSTEMS[id].primary); }}
          onMechanic={() => { if (sessionStore.get().phase !== 'idle') openMechanic(); }}
          onReady={() => setSceneReady(true)}
        />
      </View>
      {/* sombras de leitura no topo e na base, sem apagar a oficina */}
      <LinearGradient pointerEvents="none" colors={['rgba(5,6,8,0.75)', 'rgba(5,6,8,0)']} style={[styles.shade, { top: 0, height: top + (wide ? 190 : 200) }]} />
      <LinearGradient pointerEvents="none" colors={['rgba(5,6,8,0)', 'rgba(5,6,8,0.6)']} style={[styles.shade, { bottom: 0, height: wide ? 200 : height * 0.5 }]} />
      {!sceneReady && <Text style={styles.loading} accessibilityLiveRegion="polite">Abrindo a garagem…</Text>}

      <TopBar wide={wide} top={top} gap={gap} tab={tab} />

      {inGarage && (
        <View pointerEvents="none" style={{ position: 'absolute', left: gap, top: top + (wide ? 64 : 94) }}>
          <VehicleTitle wide={wide} />
        </View>
      )}

      {/* Pontos de toque sobre o carro e botão acessível do mecânico */}
      {phase !== 'idle' && inGarage && ANCHORS.map((id) => (
        <Hotspot key={id} id={id} anchor={anchors[id]} focus={focus} hidden={open && id === 'mecanico'} onMechanic={openMechanic} />
      ))}

      {showHud && focus === 'garage' && (wide ? <DesktopHud gap={gap} top={top} onMechanic={openMechanic} /> : <MobileHud insetBottom={insets.bottom} height={height} onMechanic={openMechanic} />)}
      {showHud && focus === 'garage' && wide && <DriveHint wide={wide} top={top} />}

      {/* Painel de sistema, evidência ou conversa */}
      {phase !== 'idle' && inGarage && (
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[
            styles.abs,
            wide
              ? { right: 24, top: top + 64, bottom: 24, width: 440 }
              : { left: 8, right: 8, bottom: Math.max(insets.bottom, 8), height: Math.min(height * 0.6, 580) },
            {
              opacity: reveal,
              transform: [wide ? { translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) } : { translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }],
            },
          ]}
        >
          <Glass variant="stable" tint={color.lamp} radius={wide ? 30 : 28} style={{ flex: 1, padding: 18 }}>
            {chatOpen ? <Chat /> : evidence ? <Evidence o={evidence} /> : <Panel system={lastSys.current} />}
          </Glass>
        </Animated.View>
      )}

      {/* Abas Telemetria e Histórico: a garagem continua aberta atrás */}
      {tab !== 'garagem' && (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingHorizontal: wide ? 32 : 8, paddingBottom: wide ? 24 : Math.max(insets.bottom, 8), paddingTop: top + (wide ? 64 : 96) }]}>
          <Glass variant="stable" tint={color.lamp} radius={wide ? 30 : 26} style={{ flex: 1, padding: wide ? 28 : 18, maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
            {tab === 'manutencao' ? <Maintenance wide={wide} /> : phase === 'idle' ? <Text style={styles.wP}>Inicie uma sessão na garagem para ver as leituras.</Text> : tab === 'telemetria' ? <Cockpit wide={wide} /> : <History />}
          </Glass>
        </View>
      )}

      {phase === 'idle' && inGarage && <Welcome wide={wide} />}
      {phase === 'ended' && inGarage && !open && <Ended />}

      {demoOpen && (
        <View style={[StyleSheet.absoluteFill, styles.demoWrap]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => uiStore.set({ demoOpen: false })} accessibilityLabel="Fechar controles" />
          <Glass variant="stable" radius={28} style={{ width: wide ? 480 : '100%', maxHeight: height - 40 }}>
            <ScrollView contentContainerStyle={{ padding: 18 }}><Demo /></ScrollView>
          </Glass>
        </View>
      )}
    </View>
  );
}

// ---------- Barra superior ----------

function TopBar({ wide, top, gap, tab }: { wide: boolean; top: number; gap: number; tab: Tab }) {
  const tabs: [Tab, string][] = [['garagem', 'Garagem'], ['telemetria', 'Telemetria'], ['historico', 'Viagens'], ['manutencao', 'Manutenção']];
  const Tabs = (
    <View style={[styles.tabs, !wide && { justifyContent: 'space-between', gap: 0 }]} accessibilityRole="tablist">
      {tabs.map(([id, label]) => {
        const on = tab === id;
        return (
          <Pressable key={id} onPress={() => uiStore.set({ tab: id, chatOpen: false })} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text style={[styles.tabT, !wide && { fontSize: 16.5, letterSpacing: 0 }, on && { color: color.text }]}>{label}</Text>
            <View style={[styles.tabLine, on && { backgroundColor: color.lamp }]} />
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <View style={[styles.abs, { top, left: gap, right: gap }]} pointerEvents="box-none">
      <View style={styles.topRow} pointerEvents="box-none">
        <Logo />
        {wide && Tabs}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <SourceBadge />
          <Avatar />
        </View>
      </View>
      {!wide && <View style={{ marginTop: 6 }}>{Tabs}</View>}
    </View>
  );
}

function Avatar() {
  const name = useProfile((p) => p.driver.nickname || p.driver.name);
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  return (
    <Pressable onPress={() => router.push('/ajustes')} style={styles.avatar} accessibilityRole="button" accessibilityLabel="Abrir ajustes: perfil, carro, cor e mecânico" hitSlop={4}>
      <Text style={styles.avatarT}>{initials}</Text>
    </Pressable>
  );
}

/** Sugere o modo condução quando o carro está andando. */
function DriveHint({ wide, top }: { wide: boolean; top: number }) {
  const moving = useSession((s) => { const r = readingOf(s, 'speed'); return r.kind === 'live' && r.v > 20; });
  const dismissed = useStore(uiStore, (u) => u.driveHintDismissed);
  if (!moving || dismissed) return null;
  return (
    <View style={wide ? [styles.abs, { top: top + 112, left: 0, right: 0, alignItems: 'center' }] : undefined} pointerEvents="box-none">
      <Glass radius={20} tint={color.lamp} style={styles.hint}>
        <Text style={styles.hintT}>Carro em movimento</Text>
        <Pressable onPress={() => uiStore.set({ driveMode: true })} style={styles.hintBtn} accessibilityRole="button"><Text style={styles.hintBtnT}>Modo condução</Text></Pressable>
        <Pressable onPress={() => uiStore.set({ driveHintDismissed: true })} style={styles.hintX} accessibilityRole="button" accessibilityLabel="Dispensar sugestão" hitSlop={6}><Text style={styles.hintXT}>Agora não</Text></Pressable>
      </Glass>
    </View>
  );
}

function Logo() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="CarMec">
      <Text style={styles.logo}>CarMec</Text>
      <View style={styles.logoSwoosh} />
    </View>
  );
}

/** Origem e atualização: Simulação, OBD conectado ou Desconectado, sempre com o horário. */
function SourceBadge() {
  const json = useSession((x) => JSON.stringify({ phase: x.phase, origin: x.origin, lastDataT: x.lastDataT, simT: x.simT, startedAtMs: x.startedAtMs, link: linkOf(x) }));
  const s = JSON.parse(json) as { phase: string; origin: string; lastDataT: number | null; simT: number; startedAtMs: number; link: ReturnType<typeof linkOf> };
  const label = s.phase === 'idle' ? 'Sem sessão' : s.link === 'lost' ? 'Desconectado' : s.origin === 'obd' ? 'OBD conectado' : 'Simulação';
  const detail =
    s.phase === 'idle' ? 'nenhum dado chegando'
      : s.link === 'connecting' ? 'conectando…'
        : s.link === 'lost' && s.lastDataT !== null ? `última amostra ${formatClock(clockOf(s, s.lastDataT))}`
          : s.link === 'ended' ? 'sessão encerrada'
            : `${s.origin === 'simulado' ? 'dados simulados' : 'ao vivo'} · há ${formatAgo(s.lastDataT === null ? 0 : s.simT - s.lastDataT)}`;
  const tone = s.link === 'lost' ? color.amber : s.link === 'connected' ? color.ok : color.silver;
  return (
    <Pressable onPress={() => s.phase !== 'idle' && uiStore.set({ demoOpen: true })} accessibilityRole="button" accessibilityLabel={`${label}, ${detail}. Abrir controles da simulação`} hitSlop={6}>
      <Glass radius={22} tint={color.lamp} style={styles.badge}>
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <View>
          <Text style={[styles.badgeA, s.link === 'lost' && { color: color.amber }]}>{label}</Text>
          <Text style={[styles.badgeB, tnum]}>{detail}</Text>
        </View>
      </Glass>
    </Pressable>
  );
}

function VehicleTitle({ wide }: { wide: boolean }) {
  const p = useProfile((x) => x);
  const v = vehicleTitle(p);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const who = p.driver.nickname || p.driver.name.split(' ')[0];
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={styles.titleSlash} />
      <View>
        <Text style={[styles.make, wide && { fontSize: 20 }]}>{v.brand}{who ? `  ·  ${hello}, ${who}` : ''}</Text>
        <Text style={[styles.model, wide ? { fontSize: 60, lineHeight: 60 } : { fontSize: 34, lineHeight: 36 }]} numberOfLines={1}>{v.model}</Text>
        {wide ? <Text style={[styles.year, { fontSize: 21 }]}>{v.year} · {v.version}{p.vehicle.nickname ? ` · "${p.vehicle.nickname}"` : ''}</Text> : <Text style={[styles.year, { fontSize: 14 }]}>{v.year} · {v.version}</Text>}
      </View>
    </View>
  );
}

// ---------- HUD da garagem ----------

function DesktopHud({ gap, top, onMechanic }: { gap: number; top: number; onMechanic: () => void }) {
  return (
    <>
      <View style={[styles.abs, { left: gap, top: top + 196, width: 290 }]}>
        <HealthPanel />
      </View>
      <View style={[styles.abs, { left: 0, right: 0, top: top + 62, alignItems: 'center' }]} pointerEvents="box-none">
        <TripLine />
      </View>
      <View style={[styles.abs, { left: gap - 8, bottom: 22 }]}>
        <Speedometer size={300} />
      </View>
      <View style={[styles.abs, { left: 348, bottom: 26, width: 520 }]}>
        <ReadingsGrid columns={3} />
      </View>
      <View style={[styles.abs, { right: 28, bottom: 26, width: 360, gap: 10 }]}>
        <MechanicCard onMechanic={onMechanic} />
        <Pressable onPress={() => uiStore.set({ driveMode: true })} style={styles.driveBtn} accessibilityRole="button">
          <Text style={styles.driveBtnT}>Modo condução</Text>
        </Pressable>
      </View>
    </>
  );
}

function MobileHud({ insetBottom, height, onMechanic }: { insetBottom: number; height: number; onMechanic: () => void }) {
  return (
    <View style={[styles.abs, { left: 0, right: 0, bottom: 0, top: height * 0.5 }]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: Math.max(insetBottom, 12), gap: 10 }} showsVerticalScrollIndicator={false}>
        <DriveHint wide={false} top={0} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Speedometer size={180} />
          <View style={{ flex: 1 }}>
            <DataStrip vertical />
          </View>
        </View>
        <MechanicCard onMechanic={onMechanic} compact />
        <Glass radius={20} tint={color.lamp} style={{ padding: 14 }}><TripLine stacked /></Glass>
        <ReadingsGrid columns={2} />
        <HealthPanel compact />
        <Pressable onPress={() => uiStore.set({ driveMode: true })} style={styles.driveBtn} accessibilityRole="button">
          <Text style={styles.driveBtnT}>Modo condução</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function StripItem({ id, mark, vertical }: { id: SensorId; mark: string; vertical?: boolean }) {
  const r = JSON.parse(useSession((s) => JSON.stringify(readingOf(s, id)))) as ReturnType<typeof readingOf>;
  const warn = useSession((s) => s.events.some((e) => e.sensor === id));
  const d = SENSORS[id];
  const v = r.kind === 'live' || r.kind === 'stale' ? formatValue(id, r.v) : '—';
  return (
    <Pressable
      onPress={() => ui.select(d.system, id)}
      style={({ pressed }) => [styles.item, vertical && styles.itemV2, pressed && { opacity: 0.7 }]}
      accessibilityRole="button" accessibilityLabel={`${d.label}: ${v} ${d.unit}${r.kind === 'stale' ? ', último valor' : ''}. Abrir histórico do sinal`}
    >
      {!vertical && <Text style={styles.itemMark} aria-hidden>{mark}</Text>}
      <Text style={styles.itemL} numberOfLines={1}>{id === 'coolant' ? 'Arrefecimento' : d.label}</Text>
      <Text style={[styles.itemV, vertical && { marginLeft: 0 }, tnum, r.kind !== 'live' && { color: color.dim }, warn && r.kind === 'live' && { color: color.amber }]}>
        {v}<Text style={styles.itemU}> {r.kind === 'unsupported' ? 'sem suporte' : d.unit}</Text>
      </Text>
    </Pressable>
  );
}

/** Faixa compacta: arrefecimento e carga, com unidade e acesso ao gráfico. */
function DataStrip({ vertical }: { vertical?: boolean }) {
  return (
    <Glass radius={20} tint={color.lamp} style={[styles.strip, vertical && { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 4, paddingHorizontal: 2 }]}>
      <StripItem id="coolant" mark="°" vertical={vertical} />
      <View style={vertical ? styles.hRule : styles.vRule} />
      <StripItem id="load" mark="%" vertical={vertical} />
    </Glass>
  );
}

function MechanicCard({ onMechanic, compact }: { onMechanic: () => void; compact?: boolean }) {
  const json = useSession((s) => JSON.stringify(observe(s)));
  const mech = useProfile((p) => p.mechanic.name);
  const o = JSON.parse(json) as Observation | null;
  if (!o) return null;
  const tone = o.severity === 'alerta' ? color.red : o.severity === 'atencao' ? color.amber : color.lamp;
  return (
    <Glass radius={22} tint={color.lamp} style={{ padding: compact ? 14 : 18, gap: 6 }}>
      <Pressable onPress={onMechanic} accessibilityRole="button" accessibilityLabel={`Mecânico de bordo: ${o.text}`} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.mDot, { backgroundColor: tone }]} />
          <Text style={styles.mTitle}>{mech}<Text style={styles.mRole}>  mecânico de bordo</Text></Text>
        </View>
        <Text style={[styles.mText, compact && { fontSize: 14.5, lineHeight: 20 }]} numberOfLines={compact ? 3 : 4}>{o.text}</Text>
      </Pressable>
      <Pressable onPress={onMechanic} style={styles.mAction} accessibilityRole="button" hitSlop={8}>
        <Text style={[styles.mActionT, { color: tone }]}>{o.hasEvidence ? 'Ver leitura' : 'Acompanhar ao vivo'}</Text>
        <Text style={[styles.mActionT, { color: tone }]} aria-hidden>›</Text>
      </Pressable>
    </Glass>
  );
}

function Hotspot({ id, anchor, focus, hidden, onMechanic }: { id: AnchorId; anchor: Anchor; focus: string; hidden: boolean; onMechanic: () => void }) {
  const mechName = useProfile((p) => p.mechanic.name);
  const warn = useSession((s) => (id === 'mecanico' ? null : s.events.filter((e) => SENSORS[e.sensor].system === id).reduce<string | null>((acc, e) => (e.severity === 'alerta' ? color.red : acc ?? color.amber), null)));
  if (id === 'mecanico') {
    if (focus !== 'garage' || hidden) return null;
    return (
      <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, opacity: anchor.show, transform: [{ translateX: Animated.subtract(anchor.x, 78) }, { translateY: Animated.subtract(anchor.y, 22) }] }}>
        <Pressable onPress={onMechanic} accessibilityRole="button" accessibilityLabel="Mecânico de bordo: abrir a observação mais relevante" style={styles.mechBtn}>
          <View style={[styles.mDot, { backgroundColor: color.lamp }]} />
          <Text style={styles.mechBtnT}>{mechName}</Text>
        </Pressable>
      </Animated.View>
    );
  }
  const sel = focus === id;
  const dim = focus !== 'garage' && !sel;
  const ring = warn ?? color.text;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, top: 0, opacity: Animated.multiply(anchor.show, dim ? 0 : 1), transform: [{ translateX: Animated.subtract(anchor.x, 22) }, { translateY: Animated.subtract(anchor.y, 22) }] }}
    >
      <Pressable onPress={() => ui.select(id, SYSTEMS[id].primary)} accessibilityRole="button" accessibilityLabel={`${SYSTEMS[id].label}, ${SYSTEMS[id].region} do carro`} style={styles.hot}>
        <View style={[styles.hotRing, { borderColor: ring }]}>
          <View style={[styles.hotDot, { backgroundColor: ring }]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ---------- Estados de sessão ----------

function Welcome({ wide }: { wide: boolean }) {
  return (
    <View style={[styles.welcome, wide && { alignItems: 'flex-start', paddingLeft: 32 }]} pointerEvents="box-none">
      <Glass radius={28} tint={color.lamp} style={{ padding: 22, gap: 12, maxWidth: wide ? 460 : 520, width: '100%' }}>
        <Text style={styles.wT}>Nenhuma sessão ativa</Text>
        <Text style={styles.wP}>Escolha uma viagem simulada. Tudo fica marcado como simulação até o adaptador OBD real ser conectado.</Text>
        <Pressable onPress={() => simulator.start('parado')} style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]} accessibilityRole="button">
          <Text style={styles.primaryT}>Ligar o motor na garagem</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pressable onPress={() => simulator.start('normal')} style={styles.ghost} accessibilityRole="button"><Text style={styles.ghostT}>Trajeto normal</Text></Pressable>
          <Pressable onPress={() => simulator.start('ocorrencia')} style={styles.ghost} accessibilityRole="button"><Text style={styles.ghostT}>Trajeto com ocorrência</Text></Pressable>
        </View>
        <Text style={styles.wS}>O adaptador OBD Bluetooth real depende de hardware e ainda não está disponível.</Text>
      </Glass>
    </View>
  );
}

function Ended() {
  return (
    <View style={[styles.abs, { left: 0, right: 0, top: '40%', alignItems: 'center', padding: 14 }]} pointerEvents="box-none">
      <Glass radius={24} tint={color.lamp} style={{ padding: 18, gap: 10, maxWidth: 400, width: '100%' }}>
        <Text style={styles.wT}>Sessão encerrada</Text>
        <Text style={styles.wP}>Nada mais está sendo recebido. As leituras continuam disponíveis em Telemetria e Histórico.</Text>
        <Pressable onPress={() => { uiStore.set({ messages: [], focus: 'garage', evidence: null }); simulator.restart(); }} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryT}>Repetir o cenário</Text>
        </Pressable>
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void, overflow: 'hidden' },
  abs: { position: 'absolute' },
  shade: { position: 'absolute', left: 0, right: 0 },
  loading: { position: 'absolute', alignSelf: 'center', top: '46%', fontFamily: font.medium, fontSize: 14, color: color.dim },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  logo: { fontFamily: display.black, fontSize: 30, color: color.text, letterSpacing: 0.5 },
  logoSwoosh: { height: 2, width: 64, backgroundColor: color.lamp, borderRadius: 1, marginTop: -2, marginLeft: 22, transform: [{ skewX: '-20deg' }] },
  tabs: { flexDirection: 'row', gap: 26 },
  tab: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  tabT: { fontFamily: display.semi, fontSize: 21, color: color.dim, letterSpacing: 0.3 },
  tabLine: { height: 2, width: '100%', marginTop: 3, borderRadius: 1, backgroundColor: 'transparent' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 14, minHeight: 46 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeA: { fontFamily: display.bold, fontSize: 18, color: color.text, lineHeight: 19 },
  badgeB: { fontFamily: font.regular, fontSize: 11.5, color: color.silver },
  titleSlash: { width: 3, borderRadius: 2, backgroundColor: color.lamp, transform: [{ skewX: '-14deg' }], marginVertical: 6 },
  make: { fontFamily: display.semi, fontSize: 16, color: color.silver, letterSpacing: 2 },
  model: { fontFamily: display.black, fontSize: 44, lineHeight: 44, color: color.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  year: { fontFamily: display.semi, fontSize: 18, color: color.silver, letterSpacing: 1 },
  strip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4 },
  item: { flexDirection: 'row', alignItems: 'baseline', gap: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 10 },
  itemV2: { flexDirection: 'column', alignItems: 'flex-start', gap: 0, paddingVertical: 8 },
  itemMark: { fontFamily: display.bold, fontSize: 16, color: color.lamp, width: 14, textAlign: 'center' },
  itemL: { fontFamily: font.medium, fontSize: 14, color: color.silver, flexShrink: 1 },
  itemV: { fontFamily: display.bold, fontSize: 26, color: color.text, marginLeft: 'auto' },
  itemU: { fontFamily: font.medium, fontSize: 13, color: color.silver },
  vRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: 8, backgroundColor: color.line },
  hRule: { height: StyleSheet.hairlineWidth, marginHorizontal: 12, backgroundColor: color.line },
  mDot: { width: 8, height: 8, borderRadius: 4 },
  mTitle: { fontFamily: display.bold, fontSize: 21, color: color.text },
  mText: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: color.text },
  mAction: { flexDirection: 'row', gap: 6, alignSelf: 'flex-end', minHeight: 32, alignItems: 'center' },
  mActionT: { fontFamily: display.bold, fontSize: 19 },
  mechBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(10,11,14,0.72)', borderWidth: 1, borderColor: 'rgba(255,154,46,0.6)' },
  mechBtnT: { fontFamily: display.semi, fontSize: 16, color: color.text },
  hot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hotRing: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10,11,14,0.45)' },
  hotDot: { width: 8, height: 8, borderRadius: 4 },
  welcome: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, paddingBottom: 28, alignItems: 'center' },
  wT: { fontFamily: display.bold, fontSize: 26, color: color.text },
  wP: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: color.silver },
  wS: { fontFamily: font.regular, fontSize: 12.5, color: color.dim, lineHeight: 18 },
  primary: { minHeight: 50, borderRadius: 25, backgroundColor: color.lamp, alignItems: 'center', justifyContent: 'center' },
  primaryT: { fontFamily: display.bold, fontSize: 20, color: '#1a0f04' },
  ghost: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: color.line, justifyContent: 'center' },
  ghostT: { fontFamily: font.medium, fontSize: 14.5, color: color.text },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,154,46,0.18)', borderWidth: 1, borderColor: 'rgba(255,154,46,0.6)', alignItems: 'center', justifyContent: 'center' },
  avatarT: { fontFamily: display.bold, fontSize: 18, color: color.text },
  mRole: { fontFamily: font.regular, fontSize: 13, color: color.silver },
  driveBtn: { minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,154,46,0.55)', backgroundColor: 'rgba(10,11,14,0.6)', alignItems: 'center', justifyContent: 'center' },
  driveBtnT: { fontFamily: display.bold, fontSize: 19, color: color.text },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingLeft: 16, paddingRight: 6 },
  hintT: { fontFamily: font.medium, fontSize: 14, color: color.text, flexShrink: 1 },
  hintBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: color.lamp, justifyContent: 'center' },
  hintBtnT: { fontFamily: display.bold, fontSize: 17, color: '#1a0f04' },
  hintX: { minHeight: 40, paddingHorizontal: 10, justifyContent: 'center' },
  hintXT: { fontFamily: font.medium, fontSize: 13, color: color.silver },
  demoWrap: { justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: 'rgba(0,0,0,0.5)' },
});
