import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { BrandLogo } from '../dashboard/BrandLogo';
import { Btn, Card, Field, Muted, Segmented, T } from '../dashboard/primitives';
import { useTheme } from '../dashboard/theme';
import { account } from '../store/account';

type Mode = 'criar' | 'entrar';

/** Entrada da conta simulada: criar conta ou entrar com uma conta do aparelho. */
export default function Entrar() {
  const c = useTheme();
  const [mode, setMode] = useState<Mode>('criar');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const result = mode === 'criar' ? account.signUp(name, email, password) : account.signIn(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    router.replace(account.hasCar() ? '/' : '/escolher-carro');
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }} style={{ backgroundColor: c.bg }}>
      <View style={{ width: '100%', maxWidth: 420, gap: 18 }}>
        <View style={{ alignItems: 'center' }}>
          <BrandLogo size={30} />
          <Muted style={{ marginTop: 10, textAlign: 'center' }}>Sua central do veículo: painel OBD, manutenção e histórico.</Muted>
        </View>
        <Card>
          <Segmented<Mode>
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'criar', label: 'Criar conta' },
              { value: 'entrar', label: 'Entrar' },
            ]}
          />
          {mode === 'criar' ? <Field label="Nome" value={name} onChangeText={setName} /> : null}
          <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <Field label="Senha" value={password} onChangeText={setPassword} secure />
          {error ? <T style={{ color: c.red, fontSize: 13, marginTop: 4 }}>{error}</T> : null}
          <Btn label={mode === 'criar' ? 'Criar conta' : 'Entrar'} onPress={submit} variant="red" style={{ marginTop: 8 }} />
          <Muted style={{ fontSize: 11, marginTop: 14, textAlign: 'center' }}>
            Conta simulada: fica só neste aparelho e a senha não é guardada.
          </Muted>
        </Card>
      </View>
    </ScrollView>
  );
}
