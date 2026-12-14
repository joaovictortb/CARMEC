// Cena 3D da garagem. Não assina a telemetria: RPM e velocidade nunca remontam
// nada aqui. Recebe só foco, layout, cor e qualidade. A câmera anima por
// amortecimento e o quadro só é redesenhado quando algo se move (frameloop sob
// demanda); a animação do mecânico pede no máximo ~20 quadros por segundo.

import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import * as THREE from 'three';
import type { SystemId } from '../domain/sensors';
import { CarModel } from './CarModel';
import { ContactShadow, GarageEnvironment, GarageFloor, GarageLights, GarageShell } from './Garage';
import { MECHANIC_ANCHOR, Mechanic } from './Mechanic';
import { Canvas, useFrame, useThree } from './r3f';

export type Focus = 'garage' | SystemId;
export type Quality = 'alta' | 'leve';
export type AnchorId = SystemId | 'mecanico';

export interface Anchor { x: Animated.Value; y: Animated.Value; show: Animated.Value }

export const HOTSPOTS: Record<SystemId, [number, number, number]> = {
  arrefecimento: [1.45, 0.98, 0],
  motor: [-0.35, 1.5, 0],
  combustivel: [-1.85, 0.86, 0.3],
  eletrica: [1.72, 0.86, 0.52],
};

interface Pose { az: number; el: number; dist: number; target: [number, number, number] }
const rad = (d: number) => (d * Math.PI) / 180;

function poseFor(focus: Focus, wide: boolean): Pose {
  switch (focus) {
    case 'arrefecimento': return { az: rad(26), el: rad(13), dist: wide ? 7.6 : 8.4, target: [0.9, 0.7, 0] };
    case 'motor': return { az: rad(70), el: rad(12), dist: wide ? 6.8 : 8.2, target: [-0.25, 0.9, 0] };
    case 'eletrica': return { az: rad(42), el: rad(14), dist: wide ? 7.2 : 8.2, target: [1.2, 0.7, 0.2] };
    case 'combustivel': return { az: rad(146), el: rad(12), dist: wide ? 6.6 : 8, target: [-1.5, 0.7, 0.1] };
    // Garagem: três quartos dianteiros, câmera na altura dos faróis.
    default: return { az: rad(33), el: rad(3.5), dist: wide ? 8.6 : 10.4, target: [0, 0.68, 0] };
  }
}

/** Região da carroceria pelo ponto tocado (frente = +x). Regiões ilustrativas. */
function regionAt(p: THREE.Vector3): SystemId {
  if (p.x > 1.45 && p.z > 0.2 && p.y < 0.95) return 'eletrica';
  if (p.x > 0.75) return 'arrefecimento';
  if (p.x < -1.35) return 'combustivel';
  return 'motor';
}

interface RigProps {
  focus: Focus; wide: boolean; hasPanel: boolean;
  yaw: React.MutableRefObject<number>;
  anchors: Record<AnchorId, Anchor>;
  kick: React.MutableRefObject<() => void>;
}

function Rig({ focus, wide, hasPanel, yaw, anchors, kick }: RigProps) {
  const { camera, size, invalidate } = useThree();
  const cur = useRef({ az: rad(33), el: rad(4), dist: 12, tx: 0, ty: 0.68, tz: 0, ox: 0, oy: 0 });
  const garageYaw = useRef(0); // enquadramento escolhido na garagem, restaurado ao voltar
  const prevFocus = useRef<Focus>('garage');
  const v = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => { kick.current = invalidate; invalidate(); }, [invalidate, kick]);
  useEffect(() => {
    if (prevFocus.current === 'garage' && focus !== 'garage') garageYaw.current = yaw.current;
    if (focus === 'garage' && prevFocus.current !== 'garage') yaw.current = garageYaw.current;
    if (focus !== 'garage') yaw.current = 0;
    prevFocus.current = focus;
    invalidate();
  }, [focus, yaw, invalidate]);

  useFrame((_, dt) => {
    const p = poseFor(focus, wide);
    const c = cur.current;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6.5);
    let moving = false;
    const lerp = (a: number, b: number) => { const n = a + (b - a) * k; if (Math.abs(b - n) > 0.0008) moving = true; return n; };
    // Retrato: lente mais aberta e câmera mais longe para o hatch caber na largura.
    const aspect = size.width / size.height;
    const cam = camera as THREE.PerspectiveCamera;
    const fov = aspect < 0.8 ? 40 : 30;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const fit = aspect < 1 ? Math.max(1, 0.62 / aspect) : 1;
    // Limita o giro para a câmera não atravessar as paredes da oficina.
    if (focus === 'garage') yaw.current = Math.max(rad(-95), Math.min(rad(70), yaw.current));
    c.az = lerp(c.az, p.az + yaw.current); c.el = lerp(c.el, p.el); c.dist = lerp(c.dist, p.dist * fit);
    c.tx = lerp(c.tx, p.target[0]); c.ty = lerp(c.ty, p.target[1]); c.tz = lerp(c.tz, p.target[2]);
    // Desloca a janela da câmera (setViewOffset): x positivo leva o carro para a esquerda, y positivo para cima.
    //  desktop, garagem: carro um pouco à direita, longe do velocímetro no canto inferior esquerdo
    //  desktop, painel aberto: carro no espaço livre à esquerda do painel (464 px)
    //  celular: carro na metade de cima
    const oxT = wide ? (hasPanel ? 232 : -size.width * 0.05) : 0;
    const oyT = wide ? (hasPanel ? 0 : size.height * 0.03) : hasPanel ? size.height * 0.26 : size.height * 0.15;
    c.ox = lerp(c.ox, oxT); c.oy = lerp(c.oy, oyT);

    camera.position.set(c.tx + Math.cos(c.az) * Math.cos(c.el) * c.dist, c.ty + Math.sin(c.el) * c.dist, c.tz + Math.sin(c.az) * Math.cos(c.el) * c.dist);
    camera.lookAt(c.tx, c.ty, c.tz);
    cam.setViewOffset(size.width, size.height, c.ox, c.oy, size.width, size.height);
    cam.updateMatrixWorld();

    const project = (id: AnchorId, pos: [number, number, number], normal: [number, number, number]) => {
      v.set(...pos).project(cam);
      const a = anchors[id];
      a.x.setValue((v.x * 0.5 + 0.5) * size.width);
      a.y.setValue((-v.y * 0.5 + 0.5) * size.height);
      tmp.subVectors(cam.position, new THREE.Vector3(...pos)).normalize();
      a.show.setValue(v.z < 1 && tmp.dot(new THREE.Vector3(...normal).normalize()) > -0.15 ? 1 : 0);
    };
    project('arrefecimento', HOTSPOTS.arrefecimento, [0.2, 1, 0]);
    project('motor', HOTSPOTS.motor, [0, 1, 0]);
    project('combustivel', HOTSPOTS.combustivel, [-1, 0.3, 0]);
    project('eletrica', HOTSPOTS.eletrica, [0.6, 0.6, 0.6]);
    project('mecanico', MECHANIC_ANCHOR, [0.5, 0.2, 1]);
    if (moving) invalidate();
  });
  return null;
}

/** Carro + sombra de contato. Toque curto (sem arrastar) seleciona a região. */
function Car({ paint, onSelect }: { paint: string; onSelect?: (id: SystemId) => void }) {
  return (
    <group
      onClick={onSelect ? (e) => { if ((e as unknown as { delta: number }).delta < 8) { e.stopPropagation(); onSelect(regionAt(e.point)); } } : undefined}
    >
      <ContactShadow pos={[0, 0, 0]} size={[5.4, 2.6]} opacity={0.9} />
      {[1.27, -1.22].flatMap((x) => [0.745, -0.745].map((z) => <ContactShadow key={`${x}${z}`} pos={[x, 0.002, z]} size={[0.8, 0.45]} opacity={1} />))}
      <CarModel paint={paint} />
    </group>
  );
}

interface Props {
  focus: Focus; wide: boolean; hasPanel: boolean; paint: string; quality: Quality; animate: boolean;
  anchors: Record<AnchorId, Anchor>;
  mechanicSelected: boolean;
  onSelectSystem: (id: SystemId) => void;
  onMechanic: () => void;
  onReady?: () => void;
}

export function FiestaScene({ focus, wide, hasPanel, paint, quality, animate, anchors, mechanicSelected, onSelectSystem, onMechanic, onReady }: Props) {
  const yaw = useRef(0);
  const kick = useRef<() => void>(() => {});
  const last = useRef(0);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { last.current = 0; },
    onPanResponderMove: (_, g) => { yaw.current += (g.dx - last.current) * 0.008; last.current = g.dx; kick.current(); },
  }), []);
  const wet = quality === 'alta';

  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      <Canvas
        frameloop="demand"
        dpr={quality === 'alta' ? [1, 2] : [1, 1.5]}
        camera={{ fov: 30, near: 0.1, far: 90, position: [8, 1, 6] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.22 }}
        onCreated={() => onReady?.()}
      >
        <color attach="background" args={['#0d0f13']} />
        <fog attach="fog" args={['#0d0f13', 22, 46]} />
        <GarageEnvironment />
        <GarageLights />
        <GarageShell />
        <GarageFloor wet={wet} />
        <Car paint={paint} onSelect={onSelectSystem} />
        <Mechanic animate={animate} selected={mechanicSelected} onSelect={onMechanic} />
        {/* Piso molhado: a oficina espelhada sob o concreto translúcido. Só na qualidade alta. */}
        {wet && (
          <group scale={[1, -1, 1]}>
            <GarageShell />
            <CarModel paint={paint} />
            <Mechanic animate={false} selected={false} />
          </group>
        )}
        <Rig focus={focus} wide={wide} hasPanel={hasPanel} yaw={yaw} anchors={anchors} kick={kick} />
      </Canvas>
    </View>
  );
}
