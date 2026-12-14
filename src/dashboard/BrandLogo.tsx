import { View } from "react-native";
import { T } from "./primitives";
import { useTheme } from "./theme";

/**
 * Logo CarMec do `html.html`: três barras inclinadas (amarela, escura, cinza) e "CARMEC".
 * No tema escuro a barra do meio usa a cor do texto para continuar visível.
 */
export function BrandLogo({ size = 24 }: { size?: number }) {
  const c = useTheme();
  const k = size / 24;
  const bar = (color: string) => (
    <View style={{ width: 10 * k, height: 26 * k, backgroundColor: color }} />
  );
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: 11 * k }}
      accessible
      accessibilityRole="header"
      accessibilityLabel="CarMec"
    >
      <View
        style={{
          flexDirection: "row",
          gap: 4 * k,
          transform: [{ skewX: "-28deg" }],
          marginLeft: 6 * k,
        }}
      >
        {bar("#ffc928")}
        {bar(c.logoMid)}
        {bar("#858995")}
      </View>
      <T style={{ fontSize: size, fontWeight: "900", letterSpacing: -1.2 * k }}>
        CARMEC
      </T>
    </View>
  );
}
