// Códigos de falha OBD-II genéricos (SAE J2012) usados pelo simulador. O
// significado é o padrão do código; a causa real depende de diagnóstico.

export interface DtcInfo {
  code: string;
  title: string;
  plain: string;
  /** Causas comuns, todas hipóteses. Nunca conclusão. */
  hypotheses: string[];
  /** Pode seguir viagem com cuidado? Orientação genérica. */
  urgency: 'acompanhar' | 'agendar' | 'parar';
}

export const DTC: Record<string, DtcInfo> = {
  P0171: {
    code: 'P0171', title: 'Mistura pobre (banco 1)',
    plain: 'A central percebeu mais ar do que combustível na mistura e está adicionando combustível para compensar.',
    hypotheses: ['entrada falsa de ar (mangueira ou junta)', 'sensor de fluxo de ar sujo', 'pressão de combustível baixa', 'bico injetor com vazão baixa'],
    urgency: 'agendar',
  },
  P0128: {
    code: 'P0128', title: 'Temperatura do líquido abaixo da de trabalho',
    plain: 'O motor demorou mais que o esperado para chegar à temperatura de trabalho.',
    hypotheses: ['válvula termostática presa aberta', 'sensor de temperatura com leitura errada'],
    urgency: 'agendar',
  },
  P0562: {
    code: 'P0562', title: 'Tensão do sistema baixa',
    plain: 'A central registrou tensão elétrica abaixo do esperado.',
    hypotheses: ['alternador não está carregando', 'correia do alternador', 'bateria no fim da vida', 'mau contato nos terminais'],
    urgency: 'agendar',
  },
  P0456: {
    code: 'P0456', title: 'Vazamento muito pequeno no sistema EVAP',
    plain: 'O teste do sistema que recolhe os vapores do tanque encontrou um vazamento muito pequeno.',
    hypotheses: ['tampa do tanque mal fechada ou com vedação gasta', 'mangueira do canister ressecada', 'válvula de purga do canister'],
    urgency: 'acompanhar',
  },
  P0300: {
    code: 'P0300', title: 'Falha de combustão detectada',
    plain: 'A central detectou falhas de queima em um ou mais cilindros.',
    hypotheses: ['vela ou cabo de ignição', 'bobina', 'bico injetor', 'entrada falsa de ar'],
    urgency: 'parar',
  },
};

export const dtcInfo = (code: string): DtcInfo =>
  DTC[code] ?? { code, title: 'Código não catalogado', plain: 'Este código ainda não está na base do CarMec.', hypotheses: [], urgency: 'agendar' };
