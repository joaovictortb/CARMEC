import { Image, StyleSheet, View } from 'react-native';
import type { Tile } from './geo';

/** Mosaico de tiles raster (base + rótulos). No escuro a base fica um pouco mais apagada. */
export function TileLayer({ tiles, size, dark }: { tiles: Tile[]; size: number; dark: boolean }) {
  return (
    <>
      {tiles.map((t) => (
        <View key={t.key} style={{ position: 'absolute', left: t.left, top: t.top, width: size + 0.5, height: size + 0.5 }}>
          <Image source={{ uri: t.base }} fadeDuration={0} style={[StyleSheet.absoluteFill, dark && { opacity: 0.7 }]} accessibilityIgnoresInvertColors />
          <Image source={{ uri: t.labels }} fadeDuration={0} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        </View>
      ))}
    </>
  );
}
