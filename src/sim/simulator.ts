// Provedor simulado. Um provedor real (OBD) terá a mesma superfície: start, stop,
// e chamadas a session.setSupported / pushReadings / tick.

import { SENSOR_IDS, type SensorId } from '../domain/sensors';
import { session, sessionStore } from '../store/session';
import { SCENARIOS, type ScenarioId } from './scenarios';

let timer: ReturnType<typeof setInterval> | null = null;
let connectTimer: ReturnType<typeof setTimeout> | null = null;
let rate = 1;
let scenarioId: ScenarioId = 'normal';

function step() {
  const s = sessionStore.get();
  if (s.phase !== 'live') return;
  const sc = SCENARIOS[scenarioId];
  const t = s.simT + 1;
  if (t > sc.duration) { stopTimer(); session.end(); return; }
  if (sc.linked(t) && !s.linkForcedDown) { session.pushReadings(t, sc.sample(t)); session.setDtcs(t, sc.dtcs(t)); }
  else session.tick(t);
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function startTimer() {
  stopTimer();
  timer = setInterval(step, 1000 / rate);
}

export const simulator = {
  start(id: ScenarioId) {
    this.stop();
    scenarioId = id;
    session.begin(id);
    connectTimer = setTimeout(() => {
      const probe = SCENARIOS[id].sample(30);
      session.setSupported(SENSOR_IDS.filter((k) => probe[k as SensorId] !== undefined));
      startTimer();
    }, 1400);
  },
  stop() {
    stopTimer();
    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = null;
  },
  restart() { this.start(scenarioId); },
  setRate(r: number) {
    rate = r;
    if (timer) startTimer();
  },
  getRate: () => rate,
  /** Gera as leituras até o instante t de uma vez, para chegar à ocorrência sem esperar. */
  advanceTo(target: number) {
    const sc = SCENARIOS[scenarioId];
    let s = sessionStore.get();
    if (s.phase !== 'live') return;
    for (let t = s.simT + 1; t <= Math.min(target, sc.duration); t++) {
      s = sessionStore.get();
      if (sc.linked(t) && !s.linkForcedDown) { session.pushReadings(t, sc.sample(t)); session.setDtcs(t, sc.dtcs(t)); }
      else session.tick(t);
    }
  },
  toggleLink() {
    session.setLinkForcedDown(!sessionStore.get().linkForcedDown);
  },
};
