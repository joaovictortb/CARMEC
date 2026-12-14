// Trajeto de demonstração (São Paulo, Pinheiros → Av. das Nações Unidas).
// Geometria de rota real gerada uma vez com OSRM sobre dados © OpenStreetMap, simplificada
// (Douglas-Peucker, 6 m). Nenhuma chamada de rota em tempo de execução.

export type LngLat = [number, number];

export interface RouteStep {
  /** Distância (m) do início do trajeto até a manobra. */
  atM: number;
  arrow: string;
  text: string;
  street: string;
}

export const ROUTE_LENGTH_M = 9040;
export const ROUTE_DURATION_S = 698;

export const ROUTE_ORIGIN = 'Pinheiros';
export const ROUTE_DESTINATION = 'Av. das Nações Unidas';

export const ROUTE: LngLat[] = [
  [-46.69360, -23.56719], [-46.69405, -23.56683], [-46.69441, -23.56605], [-46.69448, -23.56472],
  [-46.69444, -23.56440], [-46.69431, -23.56435], [-46.69394, -23.56475], [-46.69395, -23.56490],
  [-46.69540, -23.56500], [-46.69550, -23.56508], [-46.69556, -23.56676], [-46.69540, -23.56700],
  [-46.69501, -23.56726], [-46.69491, -23.56750], [-46.69525, -23.57141], [-46.69554, -23.57150],
  [-46.70210, -23.57229], [-46.70226, -23.57225], [-46.70242, -23.57206], [-46.70312, -23.57081],
  [-46.70304, -23.57074], [-46.70291, -23.57079], [-46.70089, -23.57329], [-46.69798, -23.57597],
  [-46.69732, -23.57681], [-46.69274, -23.58468], [-46.69224, -23.58576], [-46.69208, -23.58656],
  [-46.69215, -23.58733], [-46.69312, -23.59021], [-46.69435, -23.59351], [-46.69515, -23.59502],
  [-46.69542, -23.59569], [-46.69628, -23.59815], [-46.69720, -23.60115], [-46.69892, -23.60574],
  [-46.69955, -23.60818], [-46.70042, -23.61239], [-46.70089, -23.61397], [-46.70122, -23.61470],
  [-46.70168, -23.61747], [-46.70217, -23.61872], [-46.70219, -23.61906], [-46.70207, -23.61950],
  [-46.70160, -23.61995], [-46.69910, -23.62074], [-46.69891, -23.62087], [-46.69878, -23.62124],
  [-46.69987, -23.62345], [-46.69986, -23.62392], [-46.69931, -23.62278],
];

export const ROUTE_STEPS: RouteStep[] = [
  { atM: 6, arrow: '↰', text: 'Vire à esquerda', street: 'Avenida Brigadeiro Faria Lima' },
  { atM: 347, arrow: '↱', text: 'Pegue a saída à direita', street: 'Rua Cristóvão Gonçalves' },
  { atM: 602, arrow: '↰', text: 'Vire à esquerda', street: 'Rua Fernão Dias' },
  { atM: 789, arrow: '↖', text: 'Vire levemente à esquerda', street: 'Rua Berel Izenstein' },
  { atM: 1366, arrow: '↑', text: 'Siga em frente', street: 'Avenida Eusébio Matoso' },
  { atM: 2058, arrow: '↗', text: 'Vire levemente à direita', street: 'Rua Gerivatiba' },
  { atM: 2240, arrow: '↱', text: 'Vire à direita', street: 'Praça Oliveira Penteado' },
  { atM: 2412, arrow: '↑', text: 'Siga em frente', street: 'Marginal Pinheiros (Local)' },
  { atM: 2762, arrow: '↖', text: 'Entre levemente à esquerda', street: 'Marginal Pinheiros (Expressa)' },
  { atM: 7352, arrow: '↗', text: 'Pegue a saída levemente à direita', street: 'via de acesso' },
  { atM: 7768, arrow: '↖', text: 'Pegue a saída levemente à esquerda', street: 'via de acesso' },
  { atM: 8209, arrow: '↑', text: 'Siga em frente', street: 'Ponte do Morumbi Caio Pompeu de Toledo' },
  { atM: 8520, arrow: '↗', text: 'Vire levemente à direita', street: 'via de acesso' },
  { atM: 8577, arrow: '↑', text: 'Siga em frente', street: 'Avenida Doutor Chucri Zaidan' },
  { atM: 9040, arrow: '◉', text: 'Chegada ao destino', street: 'Avenida Doutor Chucri Zaidan' },
];

/** Distância percorrida no trajeto (volta ao início ao chegar). */
export const routeMeters = (tripKm: number) => (tripKm * 1000) % ROUTE_LENGTH_M;

/** Via atual (nome) a `d` metros do início. */
export function streetAt(d: number): string {
  let street = 'Rua Teodoro Sampaio';
  for (const s of ROUTE_STEPS) if (s.atM <= d && s.text !== 'Chegada ao destino') street = s.street;
  return street;
}

/**
 * Limite de velocidade de referência pelo tipo de via (CTB / regras de São Paulo):
 * Marginal expressa 90, Marginal local 70, avenidas e pontes 50, ruas e acessos 40.
 * Dado de demonstração: o app real leria o limite de um provedor de mapas.
 */
export function speedLimitAt(d: number): number {
  const s = streetAt(d);
  if (/Marginal.*Expressa/i.test(s)) return 90;
  if (/Marginal/i.test(s)) return 70;
  if (/^(Avenida|Ponte)/i.test(s)) return 50;
  return 40;
}
