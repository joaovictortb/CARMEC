import { BarlowCondensed_600SemiBold, BarlowCondensed_600SemiBold_Italic, BarlowCondensed_700Bold_Italic, BarlowCondensed_800ExtraBold_Italic } from '@expo-google-fonts/barlow-condensed';
import { InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold, useFonts } from '@expo-google-fonts/inter-tight';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { profile, useProfileLoaded } from '../store/profile';
import { color } from '../ui/theme';

/** Abertura: marca e progresso enquanto fontes e perfil carregam. Nunca tela branca. */
function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: color.void, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Text style={{ fontSize: 44, fontWeight: '800', fontStyle: 'italic', color: color.text, letterSpacing: 0.5 }}>CarMec</Text>
      <View style={{ height: 3, width: 90, backgroundColor: color.lamp, borderRadius: 2, marginTop: -16, marginLeft: 30, transform: [{ skewX: '-20deg' }] }} />
      <ActivityIndicator color={color.lamp} />
    </View>
  );
}

export default function Layout() {
  const [fonts] = useFonts({
    BarlowCondensed_600SemiBold, BarlowCondensed_600SemiBold_Italic, BarlowCondensed_700Bold_Italic, BarlowCondensed_800ExtraBold_Italic,
    InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold,
  });
  const loaded = useProfileLoaded();
  useEffect(() => { profile.load(); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: color.void }}>
      <StatusBar style="light" />
      {fonts && loaded ? <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.void }, animation: 'fade' }} /> : <Splash />}
    </View>
  );
}
