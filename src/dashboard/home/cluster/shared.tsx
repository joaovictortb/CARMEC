import { useEffect, useState } from 'react';
import Svg, { G, Line } from 'react-native-svg';
import type { VehicleAlert } from '../../../obd/insights';
import { obdStore, type ObdState } from '../../../obd/store';

/*
 * Peças comuns às duas versões do painel de instrumentos (A: mostradores redondos,
 * B: mapa + estrada + computador de bordo): paleta, relógio, mensagem, luzes-espia
 * e as faixas da estrada que correm com a velocidade.
 */

export const FONT = 'Inter, system-ui, Arial';

export function clusterColors(dark: boolean) {
  return dark
    ? {
        bgTop: '#08202a',
        bgBottom: '#03090d',
        disc: '#0b2430',
        ring: '#eaf7f8',
        accent: '#4fe3d8',
        onAccent: '#03141a',
        text: '#eef8f9',
        dim: 'rgba(220,240,244,0.55)',
        faint: 'rgba(120,200,210,0.28)',
        roadTop: '#0c2530',
        roadBottom: '#2d5866',
        warn: '#ffc928',
        alert: '#f3263c',
      }
    : {
        bgTop: '#f5f9fb',
        bgBottom: '#d9e6eb',
        disc: '#e6f0f3',
        ring: '#12323d',
        accent: '#08a399',
        onAccent: '#ffffff',
        text: '#0d1f27',
        dim: 'rgba(13,31,39,0.58)',
        faint: 'rgba(8,110,120,0.28)',
        roadTop: '#dbe7ec',
        roadBottom: '#97b2bd',
        warn: '#c07f00',
        alert: '#e11d36',
      };
}
export type ClusterColors = ReturnType<typeof clusterColors>;

/* ---------- Relógio ---------- */

function clockNow() {
  const d = new Date();
  return {
    date: `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  };
}

/** Data e hora do painel, atualizadas a cada 15 s. */
export function useClock() {
  const [clock, setClock] = useState(clockNow);
  useEffect(() => {
    const t = setInterval(() => setClock(clockNow()), 15000);
    return () => clearInterval(t);
  }, []);
  return clock;
}

/* ---------- Mensagem e luzes-espia ---------- */

export type ClusterPage = VehicleAlert['page'];

export interface ClusterMessage {
  title: string;
  detail: string;
  color: string;
  page: ClusterPage;
}

/** Mensagem principal do painel: conexão, depois erro, depois aviso, senão “tudo certo”. */
export function clusterMessage(s: ObdState, alerts: VehicleAlert[], k: ClusterColors): ClusterMessage {
  if (s.link !== 'connected') return { title: s.link === 'connecting' ? 'Conectando ao OBD…' : 'OBD desconectado', detail: 'aguardando leitura', color: k.warn, page: 'configuracoes' };
  const error = alerts.find((a) => a.tone === 'error');
  if (error) return { title: 'Atenção', detail: error.title, color: k.alert, page: error.page };
  const warn = alerts.find((a) => a.tone === 'warn' && a.source !== 'Conexão');
  if (warn) return { title: 'Quase tudo certo', detail: warn.title, color: k.warn, page: warn.page };
  return { title: 'Tudo certo', detail: 'boa viagem', color: k.accent, page: 'diagnostico' };
}

export const ellipsis = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export interface Lamp {
  label: string;
  on: boolean;
  color: string;
}

export function clusterLamps(s: ObdState, k: ClusterColors): Lamp[] {
  const v = s.values;
  return [
    { label: 'MOTOR', on: s.dtcs.some((d) => d.state === 'confirmado'), color: k.warn },
    { label: 'BAT', on: !!v && v.moduleVoltage < 12.6, color: k.alert },
    { label: 'TEMP', on: !!v && v.coolant >= 105, color: k.alert },
    { label: 'COMB', on: !!v && v.fuelLevel < 12, color: k.warn },
  ];
}

/* ---------- Estrada ---------- */

/** Trapézio da estrada em perspectiva, em unidades do viewBox. */
export interface RoadGeometry {
  horizon: number;
  bottom: number;
  topL: number;
  topR: number;
  botL: number;
  botR: number;
}

/** Ponto da estrada: `frac` 0..1 da esquerda para a direita, `t` 0..1 do horizonte para baixo. */
export function roadPoint(r: RoadGeometry, frac: number, t: number): [number, number] {
  const l = r.topL + (r.botL - r.topL) * t;
  const rr = r.topR + (r.botR - r.topR) * t;
  return [l + (rr - l) * frac, r.horizon + (r.bottom - r.horizon) * t];
}

/**
 * Faixas tracejadas que correm conforme a velocidade, lida do provedor OBD a cada quadro
 * (~30 fps, um traço a cada 9 m). Desenhadas num SVG próprio sobreposto ao painel,
 * para só esta camada re-renderizar na animação.
 */
export function RoadDashes({ viewBox, color, road, lanes, dx = 0, count = 7 }: { viewBox: string; color: string; road: RoadGeometry; lanes: number[]; dx?: number; count?: number }) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let acc = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!last) last = t;
      const dt = (t - last) / 1000;
      if (dt < 1 / 30) return;
      last = t;
      const speed = obdStore.get().values?.speed ?? 0; // km/h
      acc = (acc + Math.min(dt, 0.25) * (speed / 3.6) / 9) % 1;
      setPhase(acc);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const lines = [];
  for (const frac of lanes) {
    for (let i = 0; i < count; i++) {
      const u0 = (i + phase) / count;
      const u1 = Math.min(1, u0 + 0.42 / count);
      // quadrático: os traços crescem e se espaçam ao se aproximar (perspectiva)
      const [x0, y0] = roadPoint(road, frac, u0 * u0);
      const [x1, y1] = roadPoint(road, frac, u1 * u1);
      lines.push(<Line key={`${frac}-${i}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeOpacity={0.25 + 0.6 * u1 * u1} strokeWidth={1 + 5 * u1 * u1} />);
    }
  }
  return (
    <Svg width="100%" height="100%" viewBox={viewBox} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
      <G transform={`translate(${dx} 0)`}>{lines}</G>
    </Svg>
  );
}
