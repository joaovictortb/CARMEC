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
        backgroundColor: primary ? c.red : c.btn,
        borderWidth: primary ? 0 : 1,
        borderColor: c.line,
        opacity: pressed ? 0.75 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <T style={{ fontSize: primary ? 18 : 14, color: primary ? '#fff' : c.text, fontWeight: '800' }}>{glyph}</T>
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
      <View style={{ padding: 19, flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pill tone="neutral">ᛒ Bluetooth · Multimídia</Pill>
          <Muted style={{ fontSize: 11 }}>{player.playing ? 'Tocando' : 'Pausado'}</Muted>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 }}>
          <Image source={COVER} style={st.cover} accessibilityLabel={`Capa de ${track.album}`} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontSize: 17, fontWeight: '800' }} numberOfLines={1}>
              {track.title}
            </T>
            <Muted numberOfLines={1}>{track.artist}</Muted>
            <Muted style={{ fontSize: 11, marginTop: 2 }} numberOfLines={1}>
              {track.album}
            </Muted>
          </View>
        </View>
        <View style={{ marginTop: 16, gap: 6 }} accessible accessibilityLabel={`${clock(player.elapsed)} de ${clock(track.durationS)}`}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: c.track, overflow: 'hidden' }}>
            <View style={{ height: 4, width: `${pct * 100}%`, backgroundColor: c.text, borderRadius: 2 }} />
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
  cover: { width: 72, height: 72, borderRadius: 14 },
});
