import { Slot, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Shell } from '../dashboard/Shell';
import { account, useAccount } from '../store/account';

/** Telas de acesso: ficam fora do menu lateral. */
const AUTH_ROUTES = ['/entrar', '/escolher-carro'];

/**
 * Dashboard CarMec: navegação lateral (barra inferior no celular), tema claro/escuro e páginas.
 * Sem conta, vai para o cadastro; sem carro escolhido, para a escolha do carro.
 */
export default function RootLayout() {
  const pathname = usePathname();
  const loaded = useAccount((s) => s.loaded);
  const signedIn = useAccount((s) => s.currentEmail !== null);
  const hasCar = useAccount((s) => s.carId !== null);
  const isAuthRoute = AUTH_ROUTES.includes(pathname);

  useEffect(() => {
    void account.load();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (!signedIn && pathname !== '/entrar') router.replace('/entrar');
    else if (signedIn && !hasCar && pathname !== '/escolher-carro') router.replace('/escolher-carro');
    else if (signedIn && hasCar && pathname === '/entrar') router.replace('/');
  }, [loaded, signedIn, hasCar, pathname]);

  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      {isAuthRoute ? <Slot /> : <Shell><Slot /></Shell>}
    </SafeAreaProvider>
  );
}
