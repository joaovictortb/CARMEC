import { Platform } from 'react-native';

export const color = {
  // Fundo: preto mineral → grafite
  void: '#06070A',
  floor: '#0D0F13',
  graphite: '#171A20',
  line: 'rgba(214,224,236,0.14)',
  // Texto: branco suave e prata fria
  text: '#F1F3F5',
  silver: '#B6BFCA',
  dim: '#7E8793',
  // Significado: só aparecem quando a leitura pede
  amber: '#FFB224',
  red: '#FF5A4F',
  ok: '#7BD8A8',
  // Pintura provisória (azul metálico). A cor real do carro depende de decisão do dono.
  paint: '#3b3f45',
  // Luz da bancada / ponteiro: o âmbar da oficina, também usado para atenção.
  lamp: '#FF9A2E',
};

export const font = {
  regular: 'InterTight_400Regular',
  medium: 'InterTight_500Medium',
  semi: 'InterTight_600SemiBold',
  bold: 'InterTight_700Bold',
};

/** Títulos condensados e levemente itálicos (nome do carro, abas, números da escala). */
export const display = {
  semi: 'BarlowCondensed_600SemiBold_Italic',
  bold: 'BarlowCondensed_700Bold_Italic',
  black: 'BarlowCondensed_800ExtraBold_Italic',
  upright: 'BarlowCondensed_600SemiBold',
};

export const tnum = { fontVariant: ['tabular-nums' as const] };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

/** Duração e curva únicas para a ação principal (selecionar → câmera → painel). */
export const motion = { select: 620, back: 460, fast: 160 };

export const isWeb = Platform.OS === 'web';
export const WIDE = 900;
