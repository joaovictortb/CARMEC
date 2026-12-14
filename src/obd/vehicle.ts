/**
 * Perfil do veículo usado pela simulação. Valores de ficha técnica pública;
 * os marcados com `confirm` devem ser conferidos no manual do proprietário.
 */
export const FIESTA = {
  make: 'Ford',
  model: 'New Fiesta',
  version: 'SE 1.5 16V',
  year: 2014,
  body: 'Hatchback',
  color: 'Preto',
  engine: '1.5 Sigma Ti-VCT Flex',
  displacementL: 1.499,
  transmission: 'Manual 5 marchas',
  fuel: 'Flex',
  tankL: 51,
  vin: '9BFZF55A3E8XXXXXX',
  plate: 'ABC-1D23',
  protocol: 'ISO 15765-4 CAN (11 bit, 500 kbaud)',
  adapter: { name: 'OBDII', chip: 'ELM327 v1.5', transport: 'Bluetooth' },
  /** Rotações por km/h em cada marcha (relação × diferencial ÷ circunferência). */
  rpmPerKmh: [0, 118, 66, 45, 34, 28] as const,
  idleRpm: 820,
  redlineRpm: 6300,
  /** Combustível de partida da simulação: gasolina comum brasileira (E27). */
  ethanolPct: 27,
  /** Pressão dos pneus registrada pelo dono (o Fiesta 2014 não tem TPMS no OBD). */
  tirePsi: 32,
  initialOdometerKm: 87450,
  confirm: ['Intervalos de manutenção', 'Capacidade do tanque', 'PIDs suportados pela central'],
} as const;

export const vehicleTitle = `${FIESTA.make} ${FIESTA.model} ${FIESTA.engine.split(' ')[0]}`;
