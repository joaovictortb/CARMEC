// Explicação local do CarMec. Recebe o contexto (sessão, sensor e instante
// selecionados) e devolve texto em português com referências tocáveis ao gráfico.
// Não detecta nada: só explica eventos e leituras que já existem na sessão.
// Um modelo de IA real entraria aqui, atrás de um servidor (nunca com chave no app).

import { SENSORS, formatAgo, formatValue, type SensorId } from '../domain/sensors';
import { clockOf, linkOf, readingOf, type SessionState } from '../store/session';
import { dtcInfo } from '../domain/dtc';
import { profileStore, vehicleTitle } from '../store/profile';
import { formatDuration, tripOf } from './insights';

export type Part = string | { t: number; sensor: SensorId };

export interface Answer {
  /** Parágrafos; cada um é uma lista de trechos de texto e referências a instantes. */
  paragraphs: Part[][];
  /** Texto em destaque: a observação que sustenta a explicação. */
  highlight?: Part[];
  nextStep?: string;
  origin: 'local';
  simulated: boolean;
}

export interface Ctx {
  s: SessionState;
  sensor: SensorId;
  /** Instante escolhido no gráfico, em segundos da sessão. */
  cursorT: number | null;
  /** Trecho aberto como evidência de uma observação. */
  range?: { from: number; to: number } | null;
  companions?: SensorId[];
}

const norm = (q: string) => q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmt = (id: SensorId, v: number) => `${formatValue(id, v)} ${SENSORS[id].unit}`;
const min = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;

export function suggestions(c: Ctx): string[] {
  const out: string[] = [];
  if (c.range) out.push('O que aconteceu neste trecho?');
  const hasEvent = c.s.events.length > 0;
  if (c.sensor === 'coolant') out.push(hasEvent ? 'Por que você chamou minha atenção aqui?' : 'Por que a temperatura subiu nesse trecho?');
  else out.push(`Como está ${SENSORS[c.sensor].label.toLowerCase()}?`);
  out.push('Como está o carro agora?');
  if (c.s.dtcs.length) out.unshift(`O que significa ${c.s.dtcs[0].code}?`);
  out.push('Quanto dá pra rodar com o combustível?');
  out.push('Como está a bateria?');
  out.push('Como está o consumo?');
  out.push('Como está o nível do óleo?');
  return Array.from(new Set(out));
}

export function answer(question: string, c: Ctx): Answer {
  const q = norm(question);
  const base = { origin: 'local' as const, simulated: c.s.origin === 'simulado' };

  const style = profileStore.get().profile.mechanic.style;
  const shape = (a: Answer): Answer => (style === 'direto' ? { ...a, paragraphs: a.paragraphs.slice(0, 1) } : a);
  if (/oleo/.test(q)) return shape(oil(c, base));
  if (/codigo|falha|luz|p0\d|injecao/.test(q)) return shape(codes(c, base));
  if (/bateria|tensao|alternador|eletric/.test(q)) return shape(battery(c, base));
  if (/combust|gasolina|tanque|autonomia|reserva|abastec/.test(q)) return shape(fuel(c, base));
  if (/consumo|km\/l|gastando|economi|viagem/.test(q)) return shape(consumption(c, base));
  if (c.range && (/trecho|aconteceu|aqui|nesse|neste|isso/.test(q) || !/agora|situacao/.test(q))) return shape(stretch(c, base));
  if (/agora|situacao|como esta o carro|tudo bem/.test(q)) return shape(now(c, base));
  if (/por que|porque|aviso|atencao|alerta|subiu|subindo|esquent|quente/.test(q)) return shape(why(c, base));
  return {
    ...base,
    paragraphs: [[
      'Nesta versão local eu respondo sobre: o que aconteceu num trecho, por que avisei, como está o carro agora, combustível e autonomia, consumo, bateria, códigos de falha e óleo.',
    ]],
  };
}

function oil(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const lvl = readingOf(c.s, 'oilLevel');
  const tmp = readingOf(c.s, 'oilTemp');
  const paragraphs: Part[][] = [];
  if (lvl.kind === 'live' || lvl.kind === 'stale') {
    paragraphs.push([`Nível do óleo${lvl.kind === 'stale' ? ' (último valor recebido)' : ''}: ${fmt('oilLevel', lvl.v)}, às `, { t: lvl.t, sensor: 'oilLevel' }, '.']);
    paragraphs.push([SENSORS.oilLevel.obdNote ?? '']);
  } else {
    paragraphs.push(['O carro não informou o nível do óleo nesta sessão. Eu não tenho esse número e não vou estimar um.']);
  }
  paragraphs.push([tmp.kind === 'live' || tmp.kind === 'stale' ? `A temperatura do óleo é outra leitura, separada do nível: ${fmt('oilTemp', tmp.v)}.` : 'A temperatura do óleo também não veio da central.']);
  return {
    ...base,
    paragraphs,
    nextStep: 'Para ter certeza do nível, confira a vareta com o motor frio e em piso plano. O registro manual de troca de óleo ainda não existe nesta versão.',
  };
}

function now(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const link = linkOf(c.s);
  if (link === 'lost' || link === 'ended') {
    const last = c.s.lastDataT;
    if (last === null) return { ...base, paragraphs: [['Ainda não recebi nenhuma leitura nesta sessão.']] };
    const at = clockOf(c.s, last);
    return {
      ...base,
      paragraphs: [
        ['O estado atual do carro é desconhecido. A conexão não entrega dados desde ', { t: last, sensor: c.sensor }, `, há ${formatAgo(c.s.simT - last)}.`],
        [`O que eu tenho é o último valor recebido: ${fmt('coolant', c.s.series.coolant.at(-1)?.v ?? NaN)} no arrefecimento, ${fmt('rpm', c.s.series.rpm.at(-1)?.v ?? NaN)} de rotação. Isso não diz como o carro está agora.`],
      ],
      nextStep: `Reconecte o adaptador. Horário da última leitura: ${new Date(at).toLocaleTimeString('pt-BR')}.`,
    };
  }
  const c1 = c.s.series.coolant.at(-1);
  const r = c.s.series.rpm.at(-1);
  const sp = c.s.series.speed.at(-1);
  const ev = c.s.events.at(-1);
  const parts: Part[][] = [[
    `Em ${c.s.origin === 'simulado' ? 'simulação' : 'tempo real'}: motor a ${r ? fmt('rpm', r.v) : '—'}, ${sp ? fmt('speed', sp.v) : '—'}, líquido de arrefecimento a ${c1 ? fmt('coolant', c1.v) : '—'}.`,
  ]];
  if (ev) parts.push(['Houve um aviso nesta sessão: ', ev.title.toLowerCase(), ' (desde ', { t: ev.fromT, sensor: ev.sensor }, '). Pergunte por que eu avisei para ver os dados.']);
  else parts.push(['Nenhuma regra de detecção disparou até agora. Isso quer dizer só que as regras que tenho não encontraram nada, não que o carro está livre de problemas.']);
  return { ...base, paragraphs: parts };
}

function why(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const ev = c.s.events.find((e) => e.sensor === c.sensor) ?? c.s.events.at(-1);
  const sensor = ev?.sensor ?? c.sensor;
  const def = SENSORS[sensor];
  const pts = c.s.series[sensor];
  if (!ev) {
    const to = c.cursorT ?? pts.at(-1)?.t;
    const at = pts.filter((p) => to !== undefined && p.t <= to);
    const last = at.at(-1);
    if (!last) return { ...base, paragraphs: [['Ainda não tenho leituras suficientes para comentar.']] };
    const from = at.find((p) => p.t >= last.t - 30) ?? at[0];
    return {
      ...base,
      highlight: [`${def.label}: ${fmt(sensor, from.v)} → ${fmt(sensor, last.v)} entre `, { t: from.t, sensor }, ' e ', { t: last.t, sensor }, '.'],
      paragraphs: [['Eu não avisei nada sobre este trecho: nenhuma regra disparou. Esta é a variação que o gráfico mostra, sem alerta associado.']],
      nextStep: 'Se algo parecer estranho ao dirigir, anote no relato do motorista (ainda não disponível) e leve a uma oficina.',
    };
  }
  const peak = Math.max(...pts.filter((p) => p.t >= ev.fromT).map((p) => p.v));
  return {
    ...base,
    highlight: [`${def.label} foi de ${fmt(sensor, ev.fromV)} para ${fmt(sensor, ev.toV)} entre `, { t: ev.fromT, sensor }, ' e ', { t: ev.detectedT, sensor }, `. Pico até aqui: ${fmt(sensor, peak)}.`],
    paragraphs: [
      [`Avisei porque ${ev.criterion.replace(/^Regra de demonstração: /, 'a regra de demonstração diz: ')}`],
      [c.s.origin === 'simulado' ? 'Esta é uma ocorrência simulada, criada para demonstrar o fluxo. O limite usado não vem de documentação do Fiesta 1.5.' : 'O limite usado ainda não vem de documentação do Fiesta 1.5.'],
      ['Uma temperatura que sobe e não estabiliza pode ter várias causas, de nível baixo do líquido a ventoinha, termostato ou radiador. Só com os dados não dá para saber qual é, e eu não vou apontar uma peça.'],
    ],
    nextStep: `Se isso acontecer de verdade, pare em local seguro e deixe o motor esfriar antes de abrir o reservatório. Leve a oficina o horário (${min(ev.fromT)} da sessão) e estes valores.`,
  };
}

/** Resume o trecho selecionado: sinal principal e companheiros, com mínimo, máximo e horários. */
function stretch(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const r = c.range!;
  const sum = (id: SensorId) => {
    const pts = c.s.series[id].filter((p) => p.t >= r.from && p.t <= r.to);
    if (!pts.length) return null;
    const vs = pts.map((p) => p.v);
    const lo = Math.min(...vs), hi = Math.max(...vs);
    return { lo, hi, n: pts.length, first: pts[0], last: pts[pts.length - 1] };
  };
  const main = sum(c.sensor);
  const d = SENSORS[c.sensor];
  if (!main) {
    return { ...base, paragraphs: [['Não chegou nenhuma leitura de ', d.label.toLowerCase(), ' entre ', { t: r.from, sensor: c.sensor }, ' e ', { t: r.to, sensor: c.sensor }, '. Sem dado, não tenho o que comentar.']] };
  }
  const paragraphs: Part[][] = [];
  for (const id of c.companions ?? []) {
    const cs = sum(id);
    const cd = SENSORS[id];
    if (!cs) paragraphs.push([`${cd.label}: nenhuma leitura no mesmo intervalo.`]);
    else if (cs.hi < 1 && id === 'speed') paragraphs.push(['No mesmo intervalo a velocidade recebida foi 0 km/h o tempo todo: o carro estava parado, com o motor ligado.']);
    else paragraphs.push([`${cd.label} no mesmo intervalo: de ${fmt(id, cs.lo)} a ${fmt(id, cs.hi)}.`]);
  }
  const gap = c.s.lastDataT !== null && c.s.lastDataT < r.to - 3;
  if (gap) paragraphs.push(['A partir de ', { t: c.s.lastDataT!, sensor: c.sensor }, ' os dados pararam de chegar. Depois disso, o estado é desconhecido.']);
  if (c.sensor === 'rpm' && main.hi - main.lo <= 60 && main.lo > 600) {
    paragraphs.push(['Uma variação pequena assim em marcha lenta é o comportamento esperado de um motor estável. Esta faixa é uma leitura da sessão, não um limite de fábrica do Fiesta 1.5.']);
  }
  return {
    ...base,
    highlight: [`${d.label} entre ${fmt(c.sensor, main.lo)} e ${fmt(c.sensor, main.hi)}, de `, { t: main.first.t, sensor: c.sensor }, ' a ', { t: main.last.t, sensor: c.sensor }, ` (${main.n} leituras).`],
    paragraphs,
  };
}

function codes(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  if (!c.s.dtcs.length) {
    return { ...base, paragraphs: [['Nenhum código de falha foi lido nesta sessão. Isso só vale para o que a central informa pela porta OBD.']] };
  }
  const d = c.s.dtcs[0];
  const info = dtcInfo(d.code);
  return {
    ...base,
    highlight: [`${d.code} (${d.status}): ${info.title}. Apareceu às `, { t: d.firstT, sensor: d.code === 'P0562' ? 'voltage' : 'ltft' }, '.'],
    paragraphs: [
      [info.plain],
      [`Causas comuns para investigar: ${info.hypotheses.join(', ')}. Um código sozinho não diz qual peça trocar.`],
      [d.status === 'pendente' ? 'Pendente quer dizer que a central viu o problema, mas ainda não confirmou em ciclos seguidos.' : 'Confirmado quer dizer que a central viu o problema repetidas vezes.'],
    ],
    nextStep: info.urgency === 'parar' ? 'Evite rodar: pare em local seguro e chame assistência.' : 'Dá para seguir com atenção. Agende uma oficina e leve o relatório da aba Manutenção.',
  };
}

function battery(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const v = readingOf(c.s, 'voltage');
  const rpm = readingOf(c.s, 'rpm');
  if (v.kind !== 'live' && v.kind !== 'stale') return { ...base, paragraphs: [['O carro não informou a tensão nesta sessão.']] };
  const running = rpm.kind === 'live' && rpm.v > 400;
  const pts = c.s.series.voltage.filter((p) => p.t >= c.s.simT - 60);
  const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  return {
    ...base,
    highlight: [`Tensão agora: ${fmt('voltage', v.v)}${running ? ' com o motor ligado' : ' com o motor desligado'}. No último minuto: de ${fmt('voltage', lo)} a ${fmt('voltage', hi)}.`],
    paragraphs: [
      [running ? (v.v >= 13 ? 'Com o motor ligado e acima de 13 V, o alternador está carregando.' : 'Com o motor ligado, uma tensão abaixo de 13 V sugere que o alternador não está carregando a bateria.') : 'Com o motor desligado, a tensão mostra a carga da bateria em repouso.'],
      ['Esse valor vem da central do motor, não do adaptador.'],
    ],
    nextStep: running && v.v < 12.6 ? 'Evite desligar o carro longe de ajuda e leve a uma oficina para testar alternador e bateria.' : undefined,
  };
}

function fuel(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const f = readingOf(c.s, 'fuel');
  const v = vehicleTitle(profileStore.get().profile);
  if (f.kind !== 'live' && f.kind !== 'stale') return { ...base, paragraphs: [['O carro não informou o nível de combustível nesta sessão.']] };
  const trip = tripOf(c.s, v.tankL);
  const liters = (f.v / 100) * v.tankL;
  return {
    ...base,
    highlight: [`Tanque em ${fmt('fuel', f.v)}, cerca de ${liters.toFixed(1).replace('.', ',')} L de ${v.tankL} L. Autonomia estimada: ${Math.round(trip.rangeKm ?? 0)} km.`],
    paragraphs: [
      [trip.rangeBasis === 'sessao' ? `A estimativa usa o consumo médio desta viagem (${trip.avgKml!.toFixed(1).replace('.', ',')} km/l).` : 'A viagem ainda é curta: a estimativa usa 11 km/l como referência do simulador, não um dado da Ford.'],
      [`Capacidade do tanque: ${v.tankSource}`],
    ],
    nextStep: f.v < 15 ? 'Abasteça na próxima oportunidade; a autonomia real varia com trânsito e relevo.' : undefined,
  };
}

function consumption(c: Ctx, base: Pick<Answer, 'origin' | 'simulated'>): Answer {
  const v = vehicleTitle(profileStore.get().profile);
  const t = tripOf(c.s, v.tankL);
  const k = readingOf(c.s, 'kml');
  const r = readingOf(c.s, 'fuelRate');
  return {
    ...base,
    highlight: [`Viagem de ${formatDuration(t.durationS)} e ${t.distanceKm.toFixed(1).replace('.', ',')} km. Consumo médio: ${t.avgKml ? `${t.avgKml.toFixed(1).replace('.', ',')} km/l` : 'ainda calculando'}.`],
    paragraphs: [
      [k.kind === 'live' && k.v > 0 ? `Agora: ${fmt('kml', k.v)}.` : r.kind === 'live' ? `Parado, o motor gasta ${fmt('fuelRate', r.v)}.` : 'Sem leitura de consumo agora.'],
      ['O consumo é estimado pelo app a partir do fluxo de ar informado pela central, considerando gasolina. Com etanol, o consumo real é maior.'],
    ],
  };
}
