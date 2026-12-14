import type { PidKey } from './pids';
import { FIESTA } from './vehicle';

/**
 * Modelo físico simplificado do Fiesta 1.5 em uso urbano/rodoviário.
 * Gera leituras coerentes entre si (RPM × marcha × velocidade, MAP → MAF →
 * consumo, temperatura com termostato e ventoinha, sonda lambda oscilando em
 * malha fechada, corte de combustível na desaceleração).
 */

export type DrivePhase = 'idle' | 'accel' | 'cruise' | 'decel';

export interface EngineState {
  phase: DrivePhase;
  phaseLeft: number;
  targetSpeed: number;
  t: number;
  speed: number;
  rpm: number;
  gear: number;
  throttle: number;
  coolant: number;
  catTemp: number;
  fanOn: boolean;
  stft: number;
  ltft: number;
  fuelL: number;
  odometerKm: number;
  runtime: number;
  tripKm: number;
  tripFuelL: number;
  tripSeconds: number;
  maxSpeed: number;
}

const AMBIENT = 26;
const BARO = 93;
const AFR = 14.7 - 5.7 * (FIESTA.ethanolPct / 100);
const FUEL_DENSITY_G_PER_L = 750;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const approach = (v: number, target: number, k: number) => v + (target - v) * k;

export function initialEngine(odometerKm: number): EngineState {
  return {
    phase: 'idle',
    phaseLeft: 12,
    targetSpeed: 0,
    t: 0,
    speed: 0,
    rpm: FIESTA.idleRpm,
    gear: 0,
    throttle: 4.7,
    coolant: 92,
    catTemp: 430,
    fanOn: false,
    stft: 0.8,
    ltft: 2.3,
    fuelL: FIESTA.tankL * 0.62,
    odometerKm,
    runtime: 245,
    tripKm: 0,
    tripFuelL: 0,
    tripSeconds: 0,
    maxSpeed: 0,
  };
}

/** Decide a próxima fase do ciclo de condução. */
function nextPhase(s: EngineState): Pick<EngineState, 'phase' | 'phaseLeft' | 'targetSpeed'> {
  switch (s.phase) {
    case 'idle': {
      const target = [40, 50, 60, 80, 100][Math.floor(rand(0, 5))];
      return { phase: 'accel', phaseLeft: 60, targetSpeed: target };
    }
    case 'accel':
      return { phase: 'cruise', phaseLeft: rand(18, 40), targetSpeed: s.targetSpeed };
    case 'cruise':
      return Math.random() < 0.35
        ? { phase: 'accel', phaseLeft: 60, targetSpeed: clamp(s.targetSpeed + 20, 40, 110) }
        : { phase: 'decel', phaseLeft: 60, targetSpeed: 0 };
    case 'decel':
      return { phase: 'idle', phaseLeft: rand(10, 25), targetSpeed: 0 };
  }
}

/**
 * Avança a simulação `dt` segundos. `speedCap` (km/h, opcional) é o teto da via atual:
 * o motorista não passa dele ao acelerar e freia ao entrar numa via mais lenta.
 */
export function stepEngine(prev: EngineState, dt: number, speedCap?: number): EngineState {
  const s: EngineState = { ...prev, t: prev.t + dt, runtime: prev.runtime + dt, tripSeconds: prev.tripSeconds + dt };
  s.phaseLeft -= dt;
  const target = speedCap === undefined ? s.targetSpeed : Math.min(s.targetSpeed, speedCap);

  // Velocidade
  if (s.phase === 'accel') {
    // Acima do teto (entrou numa via mais lenta): encerra a aceleração; o cruzeiro freia até o limite.
    s.speed = Math.min(Math.max(target, s.speed), s.speed + rand(4.5, 6.5) * dt * (s.gear <= 2 ? 1 : 0.7));
    if (s.speed >= target - 0.5) s.phaseLeft = 0;
  } else if (s.phase === 'cruise') {
    const cruise = s.speed > target + 3 ? Math.max(target, s.speed - rand(5, 7) * dt) : approach(s.speed, target + rand(-1.5, 1.5), 0.3);
    s.speed = clamp(cruise, 0, 130);
  } else if (s.phase === 'decel') {
    s.speed = Math.max(0, s.speed - rand(6, 8) * dt);
    if (s.speed <= 0.2) s.phaseLeft = 0;
  } else {
    s.speed = 0;
  }

  // Marcha
  const ratio = FIESTA.rpmPerKmh;
  if (s.speed < 3) s.gear = 0;
  else if (s.gear === 0) s.gear = 1;
  else if (s.phase === 'accel') {
    if (s.speed * ratio[s.gear] > 2800 && s.gear < 5) s.gear += 1;
  } else {
    while (s.gear < 5 && s.speed * ratio[s.gear + 1] >= 1500) s.gear += 1;
    while (s.gear > 1 && s.speed * ratio[s.gear] < 1100) s.gear -= 1;
  }

  // Rotação
  const clutchIn = s.gear === 0 || (s.phase === 'decel' && s.speed < 12);
  const rpmTarget = clutchIn ? FIESTA.idleRpm + rand(-12, 12) + (s.fanOn ? 25 : 0) : Math.max(FIESTA.idleRpm + 150, s.speed * ratio[s.gear]);
  s.rpm = clamp(approach(s.rpm, rpmTarget, 0.55), 700, FIESTA.redlineRpm);

  // Borboleta
  const throttleTarget =
    s.phase === 'accel' ? rand(26, 40) : s.phase === 'cruise' ? 8 + s.speed * 0.12 + rand(-1, 1) : s.phase === 'decel' ? 3.9 : 4.7 + rand(-0.2, 0.2);
  s.throttle = clamp(approach(s.throttle, throttleTarget, 0.5), 3.5, 100);

  // Mistura
  s.stft = clamp(s.stft + rand(-0.8, 0.8) - s.stft * 0.2, -8, 8);
  s.ltft = clamp(approach(s.ltft, 2.3, 0.01) + rand(-0.02, 0.02), -10, 10);

  // Temperaturas
  const load = s.phase === 'accel' ? 1 : s.phase === 'cruise' ? 0.5 : 0.2;
  if (s.coolant < 88) s.coolant += 0.06 * dt * (1 + load);
  else if (s.fanOn) s.coolant -= 0.22 * dt;
  else s.coolant += (s.speed > 30 ? -0.03 : 0.07) * dt * (s.speed > 30 ? 1 : 1 + load);
  if (s.coolant > 98) s.fanOn = true;
  if (s.coolant < 93) s.fanOn = false;
  s.coolant = clamp(s.coolant, 20, 120);
  const catTarget = s.phase === 'accel' ? 700 : s.phase === 'cruise' ? 520 + s.speed * 1.5 : s.phase === 'decel' ? 380 : 430;
  s.catTemp = approach(s.catTemp, catTarget, 0.03);

  // Combustível, distância
  const v = derive(s);
  const km = (s.speed * dt) / 3600;
  const litres = (v.fuelRate * dt) / 3600;
  s.fuelL = Math.max(0, s.fuelL - litres);
  s.odometerKm += km;
  s.tripKm += km;
  s.tripFuelL += litres;
  s.maxSpeed = Math.max(s.maxSpeed, s.speed);

  if (s.phaseLeft <= 0) Object.assign(s, nextPhase(s));
  return s;
}

export interface Derived {
  map: number;
  maf: number;
  load: number;
  fuelRate: number;
  fuelCut: boolean;
  iat: number;
}

/** Grandezas que dependem só do estado atual. */
export function derive(s: EngineState): Derived {
  const fuelCut = s.phase === 'decel' && s.rpm > 1300;
  const map =
    s.phase === 'decel' ? 22 + rand(-1, 1) : s.gear === 0 ? 32 + rand(-1, 1) : clamp(24 + s.throttle * 1.45 + rand(-1.5, 1.5), 22, BARO - 2);
  const iat = AMBIENT + (s.speed > 20 ? 4 : 9);
  const maf = (s.rpm / 120) * FIESTA.displacementL * (map / (0.287 * (iat + 273))) * 0.85;
  const load = clamp(((map - 18) / (BARO - 18)) * 100, 0, 100);
  const fuelRate = fuelCut ? 0 : ((maf / AFR / FUEL_DENSITY_G_PER_L) * 3600);
  return { map, maf, load, fuelRate, fuelCut, iat };
}

export interface PidContext {
  milOn: boolean;
  warmups: number;
  distanceClearedKm: number;
}

export function readPids(s: EngineState, ctx: PidContext): Record<PidKey, number> {
  const v = derive(s);
  const closedLoop = !v.fuelCut && s.coolant > 60;
  const o2s1 = v.fuelCut ? 0.06 : 0.45 + 0.38 * Math.sin(s.t * 2 * Math.PI * 1.1) + rand(-0.03, 0.03);
  const timing = v.fuelCut ? 2 + rand(-1, 1) : s.gear === 0 ? 8 + rand(-1.5, 1.5) : s.phase === 'accel' ? 17 + rand(-2, 2) : 30 - v.load * 0.15 + rand(-1, 1);
  const pedal = 15.3 + Math.max(0, s.throttle - 4.7) * 1.6;
  const kml = s.speed > 3 ? (v.fuelRate > 0.05 ? Math.min(s.speed / v.fuelRate, 99.9) : 99.9) : 0;
  return {
    monitorStatus: ctx.milOn ? 1 : 0,
    fuelSystem: v.fuelCut ? 4 : closedLoop ? 2 : 1,
    load: v.load,
    coolant: s.coolant,
    stft: v.fuelCut ? 0 : s.stft,
    ltft: s.ltft,
    map: v.map,
    rpm: s.rpm,
    speed: s.speed,
    timing,
    iat: v.iat,
    maf: v.maf,
    throttle: s.throttle,
    o2s1: clamp(o2s1, 0.02, 0.92),
    o2s2: v.fuelCut ? 0.12 : 0.64 + rand(-0.02, 0.02),
    obdStandard: 6,
    runtime: s.runtime,
    distanceMil: ctx.milOn ? 12 : 0,
    evapPurge: closedLoop && s.speed > 20 ? 25 + rand(-5, 10) : 0,
    fuelLevel: (s.fuelL / FIESTA.tankL) * 100,
    warmups: ctx.warmups,
    distanceCleared: ctx.distanceClearedKm,
    baro: BARO,
    catTemp: s.catTemp,
    moduleVoltage: (s.fanOn ? 13.85 : 14.15) + rand(-0.06, 0.06),
    absLoad: (v.map / BARO) * 90,
    lambda: s.throttle > 70 ? 0.88 : 1,
    relThrottle: Math.max(0, s.throttle - 3.9),
    ambient: AMBIENT,
    throttleB: s.throttle * 0.5 + 40.4,
    pedalD: pedal,
    pedalE: pedal / 2,
    throttleCmd: Math.max(0, s.throttle - 4.2),
    fuelType: 8,
    ethanol: FIESTA.ethanolPct,
    gear: s.gear,
    fuelRate: v.fuelRate,
    kml,
  };
}
