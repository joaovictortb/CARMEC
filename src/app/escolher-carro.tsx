import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { actions } from '../dashboard/store';
import { Btn, Card, Muted, Pill, Segmented, T } from '../dashboard/primitives';
import { useResponsive, useTheme } from '../dashboard/theme';
import { CATALOG, PAINT_COLORS, paintHex, specOf, type VehicleSpec } from '../domain/catalog';
import { account, useAccount } from '../store/account';
import { StudioCar } from '../scene/StudioCar';

/** Escolha do carro: lista curta do catálogo, preview com cor e versão, e confirmação. */
export default function EscolherCarro() {
  const c = useTheme();
  const { mobile } = useResponsive();
  const savedCar = useAccount((s) => s.carId);
  const savedColor = useAccount((s) => s.carColor);
  const [carId, setCarId] = useState(savedCar ?? CATALOG[0].id);
  const spec = specOf(carId);
  const [year, setYear] = useState(spec.years[spec.years.length - 1]);
  const [versionId, setVersionId] = useState(spec.versions[0].id);
  const [color, setColor] = useState(savedColor);
  const paint = paintHex(color);
  const version = spec.versions.find((v) => v.id === versionId) ?? spec.versions[0];

  const pick = (s: VehicleSpec) => {
    setCarId(s.id);
    setYear(s.years[s.years.length - 1]);
    setVersionId(s.versions[0].id);
  };

  const confirm = () => {
    actions.setVehicle({ make: spec.brand, model: spec.model, year: String(year), engine: version.engine });
    account.chooseCar(spec.id, color);
    router.replace('/');
  };

  return (
    <ScrollView contentContainerStyle={{ padding: mobile ? 16 : 32, gap: 18 }} style={{ backgroundColor: c.bg }}>
      <View style={{ gap: 4 }}>
        <T style={{ color: c.green, fontSize: 13, fontWeight: '700', letterSpacing: 1.2 }}>PRIMEIRO USO</T>
        <T style={{ fontSize: mobile ? 26 : 32, fontWeight: '800' }}>Qual carro é o seu?</T>
        <Muted>Escolha o modelo, a versão e a cor. Você pode trocar depois em Configurações.</Muted>
      </View>

      <View style={{ flexDirection: mobile ? 'column' : 'row', gap: 18 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Card>
            <View style={{ height: mobile ? 220 : 300, borderRadius: 16, backgroundColor: c.btn, overflow: 'hidden' }}>
              {spec.has3D ? (
                <StudioCar tone={c.mode} view="threeQuarter" distance={5.6} paint={paint} label={`${spec.brand} ${spec.model} na cor ${color}`} />
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                  <Feather name="truck" size={80} color={paint} />
                  <Muted style={{ fontSize: 12 }}>Modelo 3D em breve · preview ilustrativo</Muted>
                </View>
              )}
            </View>
            <T style={{ fontSize: 20, fontWeight: '800', marginTop: 14 }}>
              {spec.brand} {spec.model}
            </T>
            <Muted style={{ fontSize: 12, marginTop: 2 }}>
              {version.label} · {version.engine} · {version.fuel}
            </Muted>
          </Card>
        </View>

        <View style={{ width: mobile ? undefined : 360, gap: 18 }}>
          <Card>
            <T style={{ fontWeight: '700', marginBottom: 10 }}>Modelo</T>
            <View style={{ gap: 8 }}>
              {CATALOG.map((s) => {
                const on = s.id === carId;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => pick(s)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.redLine : c.line, backgroundColor: on ? c.redSoft : c.btn }}
                  >
                    <Feather name="truck" size={18} color={on ? c.red : c.soft} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontWeight: '700' }}>
                        {s.brand} {s.model}
                      </T>
                      <Muted style={{ fontSize: 11 }}>
                        {s.years[0]}–{s.years[s.years.length - 1]}
                      </Muted>
                    </View>
                    {s.has3D ? <Pill tone="ok">3D</Pill> : null}
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Card>
            <T style={{ fontWeight: '700' }}>Ano</T>
            <View style={{ marginTop: 10 }}>
              <Segmented<string>
                value={String(year)}
                onChange={(v) => setYear(Number(v))}
                options={spec.years.map((y) => ({ value: String(y), label: String(y) }))}
              />
            </View>
            <T style={{ fontWeight: '700', marginTop: 16 }}>Versão</T>
            <View style={{ gap: 8, marginTop: 10 }}>
              {spec.versions.map((v) => (
                <Pressable key={v.id} onPress={() => setVersionId(v.id)} accessibilityRole="radio" accessibilityState={{ selected: v.id === versionId }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Feather name={v.id === versionId ? 'check-circle' : 'circle'} size={16} color={v.id === versionId ? c.green : c.muted} />
                  <T style={{ fontSize: 14 }}>{v.label}</T>
                </Pressable>
              ))}
            </View>
            <T style={{ fontWeight: '700', marginTop: 16 }}>Cor</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {PAINT_COLORS.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setColor(p.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={p.label}
                  accessibilityState={{ selected: p.id === color }}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: p.hex, borderWidth: p.id === color ? 3 : 1, borderColor: p.id === color ? c.red : c.line }}
                />
              ))}
            </View>
            <Muted style={{ fontSize: 11, marginTop: 8 }}>{PAINT_COLORS.find((p) => p.id === color)?.label}</Muted>
          </Card>

          <Btn label="Usar este carro" onPress={confirm} variant="red" />
        </View>
      </View>
    </ScrollView>
  );
}
