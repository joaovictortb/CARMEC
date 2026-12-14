// Catálogo simulado de veículos. Só o Fiesta tem modelo 3D próprio; os demais
// usam o mesmo carro como substituto visual, identificado na interface.

export interface VehicleSpec {
  id: string;
  brand: string;
  model: string;
  years: number[];
  versions: { id: string; label: string; engine: string; fuel: 'Gasolina' | 'Flex' }[];
  /** Capacidade do tanque em litros, com a fonte. */
  tankL: number;
  tankSource: string;
  has3D: boolean;
}

export const CATALOG: VehicleSpec[] = [
  {
    id: 'ford-new-fiesta', brand: 'Ford', model: 'New Fiesta Hatch', years: [2013, 2014, 2015, 2016, 2017],
    versions: [
      { id: 's-15', label: 'S 1.5 16V', engine: '1.5 Sigma 16V', fuel: 'Gasolina' },
      { id: 'se-15', label: 'SE 1.5 16V', engine: '1.5 Sigma 16V', fuel: 'Flex' },
      { id: 'se-16', label: 'SE 1.6 16V', engine: '1.6 Sigma 16V', fuel: 'Flex' },
      { id: 'titanium-16', label: 'Titanium 1.6 16V', engine: '1.6 Sigma 16V', fuel: 'Flex' },
    ],
    tankL: 51, tankSource: 'Ficha técnica pública do Fiesta SE 1.5 2014. Confirmar no manual.', has3D: true,
  },
  {
    id: 'ford-ka', brand: 'Ford', model: 'Ka Hatch', years: [2015, 2016, 2017, 2018, 2019, 2020, 2021],
    versions: [{ id: 'se-10', label: 'SE 1.0 12V', engine: '1.0 Ti-VCT 3 cil.', fuel: 'Flex' }, { id: 'se-15', label: 'SE 1.5 12V', engine: '1.5 Ti-VCT 3 cil.', fuel: 'Flex' }],
    tankL: 51, tankSource: 'Valor de referência do simulador. Confirmar no manual.', has3D: false,
  },
  {
    id: 'ford-ecosport', brand: 'Ford', model: 'EcoSport', years: [2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021],
    versions: [{ id: 'se-16', label: 'SE 1.6 16V', engine: '1.6 Sigma 16V', fuel: 'Flex' }, { id: 'freestyle-20', label: 'Freestyle 2.0 16V', engine: '2.0 Duratec', fuel: 'Flex' }],
    tankL: 52, tankSource: 'Valor de referência do simulador. Confirmar no manual.', has3D: false,
  },
  {
    id: 'chevrolet-onix', brand: 'Chevrolet', model: 'Onix', years: [2014, 2015, 2016, 2017, 2018, 2019],
    versions: [{ id: 'lt-14', label: 'LT 1.4 8V', engine: '1.4 SPE/4', fuel: 'Flex' }],
    tankL: 54, tankSource: 'Valor de referência do simulador. Confirmar no manual.', has3D: false,
  },
  {
    id: 'vw-gol', brand: 'Volkswagen', model: 'Gol', years: [2014, 2015, 2016, 2017, 2018, 2019, 2020],
    versions: [{ id: 'trend-16', label: 'Trendline 1.6', engine: '1.6 MSI', fuel: 'Flex' }],
    tankL: 55, tankSource: 'Valor de referência do simulador. Confirmar no manual.', has3D: false,
  },
  {
    id: 'hyundai-hb20', brand: 'Hyundai', model: 'HB20', years: [2013, 2014, 2015, 2016, 2017, 2018, 2019],
    versions: [{ id: 'comfort-16', label: 'Comfort 1.6', engine: '1.6 Gamma', fuel: 'Flex' }],
    tankL: 50, tankSource: 'Valor de referência do simulador. Confirmar no manual.', has3D: false,
  },
];

export const BRANDS = Array.from(new Set(CATALOG.map((c) => c.brand)));

/** Cores de pintura. Nomes descritivos; não são nomes comerciais oficiais da Ford. */
export const PAINT_COLORS = [
  { id: 'grafite', label: 'Cinza grafite', hex: '#3b3f45' },
  { id: 'prata', label: 'Prata', hex: '#9aa1a9' },
  { id: 'branco', label: 'Branco', hex: '#dcdfe2' },
  { id: 'preto', label: 'Preto', hex: '#121316' },
  { id: 'vermelho', label: 'Vermelho', hex: '#8f1d22' },
  { id: 'azul', label: 'Azul metálico', hex: '#1d4f9c' },
  { id: 'azul-claro', label: 'Azul claro', hex: '#4f7fb3' },
  { id: 'laranja', label: 'Laranja', hex: '#c8561c' },
] as const;

export function specOf(id: string) {
  return CATALOG.find((c) => c.id === id) ?? CATALOG[0];
}

/** Cor hex da pintura pelo id (cinza claro se não achar). */
export function paintHex(id: string): string {
  return PAINT_COLORS.find((p) => p.id === id)?.hex ?? '#dcdfe2';
}
