import { Slot } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Shell } from '../dashboard/Shell';

/** Dashboard CarMec: navegação lateral (barra inferior no celular), tema claro/escuro e páginas. */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Shell>
        <Slot />
      </Shell>
    </SafeAreaProvider>
  );
}
