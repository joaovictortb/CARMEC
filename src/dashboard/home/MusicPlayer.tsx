import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { playlist } from '../../mock/dashboard';
import { Card, Muted, Pill, T } from '../primitives';
import { actions, useDashboard } from '../store';
import { useTheme } from '../theme';

const COVER = require('../../../assets/carmec/music-cover.jpg');

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function Control({ glyph, label, onPress, primary }: { glyph: string; label: string; onPress: () => void; primary?: boolean }) {
  const c = useTheme();
  const size = primary ? 52 : 40;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? c.accent : c.btn,
        borderWidth: primary ? 0 : 1,
        borderColor: c.line,
        opacity: pressed ? 0.75 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <T style={{ fontSize: primary ? 18 : 14, color: primary ? c.onAccent : c.text, fontWeight: '800' }}>{glyph}</T>
    </Pressable>
  );
}

/** Multimídia (Bluetooth): capa com fundo desfocado, progresso e controles. Sem áudio real nesta versão. */
export function MusicPlayer() {
  const c = useTheme();
  const player = useDashboard((x) => x.player);
  const track = playlist[player.index];
  const nextTrack = playlist[(player.index + 1) % playlist.length];
  useEffect(() => {
    if (!player.playing) return;
    const t = setInterval(actions.tickPlayer, 1000);
    return () => clearInterval(t);
  }, [player.playing]);
  const pct = player.elapsed / track.durationS;
  return (
    <Card style={{ padding: 0 }}>
      <Image source={COVER} blurRadius={40} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: c.mode === 'dark' ? 0.35 : 0.22 }]} />
      <View style={{ padding: 20, flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[st.badge, { backgroundColor: c.accent }]}>
              <T style={{ color: c.onAccent, fontSize: 13, fontWeight: '800' }}>ᛒ</T>
            </View>
            <View>
              <T style={{ color: c.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }}>{player.playing ? 'TOCANDO AGORA' : 'PAUSADO'}</T>
              <T style={{ fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                Bluetooth · {track.album}
              </T>
            </View>
          </View>
          <Pill tone="neutral">♫ Multimídia</Pill>
        </View>
        {/* capa grande no centro, com brilho da cor de destaque (padrão das centrais multimídia) */}
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <Image source={COVER} style={[st.cover, { boxShadow: `0px 10px 34px ${c.accentLine}` }]} accessibilityLabel={`Capa de ${track.album}`} />
          <T style={{ fontSize: 20, fontWeight: '800', marginTop: 14, textAlign: 'center' }} numberOfLines={1}>
            {track.title}
          </T>
          <T style={{ color: c.accent, fontWeight: '600', marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
            {track.artist}
          </T>
        </View>
        <View style={{ marginTop: 16, gap: 6 }} accessible accessibilityLabel={`${clock(player.elapsed)} de ${clock(track.durationS)}`}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: c.track, overflow: 'hidden' }}>
            <View style={{ height: 4, width: `${pct * 100}%`, backgroundColor: c.accent, borderRadius: 2 }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Muted style={{ fontSize: 11, fontVariant: ['tabular-nums'] }}>{clock(player.elapsed)}</Muted>
            <Muted style={{ fontSize: 11, fontVariant: ['tabular-nums'] }}>-{clock(track.durationS - player.elapsed)}</Muted>
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 18, marginTop: 10 }}>
          <Control glyph="⏮" label="Faixa anterior" onPress={() => actions.skipTrack(-1)} />
          <Control glyph={player.playing ? 'Ⅱ' : '▶'} label={player.playing ? 'Pausar' : 'Reproduzir'} onPress={actions.togglePlay} primary />
          <Control glyph="⏭" label="Próxima faixa" onPress={() => actions.skipTrack(1)} />
        </View>
        <Muted style={{ fontSize: 11, textAlign: 'center', marginTop: 'auto', paddingTop: 12 }} numberOfLines={1}>
          A seguir: {nextTrack.title} · {nextTrack.artist}
        </Muted>
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  cover: { width: 112, height: 112, borderRadius: 20 },
  badge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
