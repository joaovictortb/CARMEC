// Carro 3D do dashboard (Fiesta do projeto, ver CarModel). Fundo transparente:
// o cartão desenha o próprio fundo. `tone` escolhe os reflexos (estúdio claro ou
// noite), `view` a câmera (três quartos dianteiro, vista de cima ou traseira).
// Arraste na horizontal para girar (só em três quartos). Render sob demanda.

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { PanResponder, View } from 'react-native';
import * as THREE from 'three';
import { CarModel } from './CarModel';
import { ContactShadow } from './Garage';
import { Canvas, useFrame, useThree } from './r3f';

export type StudioTone = 'light' | 'dark';
export type StudioView = 'threeQuarter' | 'top' | 'rear';

/** Reflexos da pintura: estúdio claro (softboxes brancos) ou noite urbana (fundo escuro, faixas de luz). */
function Environment({ tone }: { tone: StudioTone }) {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const dark = tone === 'dark';
    const room = new THREE.Scene();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(20, 9, 20),
      new THREE.MeshBasicMaterial({ color: dark ? '#0a0c12' : '#c9ccd3', side: THREE.BackSide }),
    );
    box.position.y = 4;
    room.add(box);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: dark ? '#07080b' : '#e6e8ec' }));
    floor.rotation.x = -Math.PI / 2;
    room.add(floor);
    const panel = (w: number, h: number, pos: [number, number, number], rot: [number, number, number], k: number, color = '#ffffff') => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }),
      );
      m.position.set(...pos);
      m.rotation.set(...rot);
      room.add(m);
    };
    if (dark) {
      // faixas de teto que desenham capô e teto, e um brilho frio lateral
      panel(7, 1.2, [-1.2, 4.3, 1.2], [Math.PI / 2, 0, 0], 9);
      panel(6, 0.5, [1, 4.3, -1.2], [Math.PI / 2, 0, 0], 10);
      panel(12, 2.2, [0, 1.6, -9], [0, 0, 0], 2.6, '#b9c8e6');
      panel(10, 2, [9, 1.6, 0], [0, -Math.PI / 2, 0], 2.4, '#d6def0');
      panel(10, 1.6, [0, 1.4, 9], [0, Math.PI, 0], 1.4, '#c8d4ea');
      panel(4, 1, [-9, 1.2, 2], [0, Math.PI / 2, 0], 1.6, '#f3263c');
    } else {
      panel(8, 3, [0, 4.4, 0], [Math.PI / 2, 0, 0], 6);
      panel(5, 0.5, [-1.5, 4.3, 2], [Math.PI / 2, 0, 0], 12);
      panel(12, 2.4, [0, 1.8, 9], [0, Math.PI, 0], 2.4);
      panel(12, 2.4, [0, 1.8, -9], [0, 0, 0], 2.4);
      panel(10, 2.2, [9, 1.6, 0], [0, -Math.PI / 2, 0], 2);
      panel(10, 2.2, [-9, 1.6, 0], [0, Math.PI / 2, 0], 1.6);
    }
    const pmrem = new THREE.PMREMGenerator(gl as unknown as THREE.WebGLRenderer);
    const env = pmrem.fromScene(room, 0.03).texture;
    // Objetos three.js são mutáveis por natureza (padrão do R3F).
    // eslint-disable-next-line react-hooks/immutability
    scene.environment = env;
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, invalidate, tone]);
  return null;
}

interface RigProps {
  yawRef: MutableRefObject<number>;
  kickRef: MutableRefObject<() => void>;
  distance: number;
  height: number;
  view: StudioView;
  shadow: number;
  paint: string;
}

function Rig({ yawRef, kickRef, distance, height, view, shadow, paint }: RigProps) {
  const group = useRef<THREE.Group>(null);
  const currentRef = useRef(0);
  const { camera, invalidate } = useThree();
  useEffect(() => {
    kickRef.current = invalidate;
    if (view === 'top') {
      // frente do carro (+x) para cima na tela
      camera.up.set(1, 0, 0);
      camera.position.set(0, distance, 0);
      camera.lookAt(0, 0, 0);
    } else if (view === 'rear') {
      // traseira, um pouco de cima (como o carro na estrada de um painel digital)
      camera.up.set(0, 1, 0);
      camera.position.set(-distance * 0.93, distance * 0.36, 0);
      camera.lookAt(0, 0.45, 0);
    } else {
      camera.up.set(0, 1, 0);
      camera.position.set(distance * 0.62, height, -distance * 0.78);
      camera.lookAt(0, 0.55, 0);
    }
    invalidate();
  }, [camera, invalidate, kickRef, distance, height, view]);
  useFrame(() => {
    currentRef.current += (yawRef.current - currentRef.current) * 0.18;
    if (group.current) group.current.rotation.y = currentRef.current;
    if (Math.abs(yawRef.current - currentRef.current) > 0.0005) invalidate();
  });
  return (
    <group ref={group}>
      <CarModel paint={paint} />
      {shadow > 0 ? <ContactShadow pos={[0, 0, 0]} size={[5.2, 2.6]} opacity={shadow} /> : null}
    </group>
  );
}

export function StudioCar({
  distance = 5.6,
  height = 1.7,
  label,
  tone = 'light',
  view = 'threeQuarter',
  exposure,
  paint = '#eef0f3',
}: {
  /** Cor da pintura (hex). */
  paint?: string;
  distance?: number;
  height?: number;
  label: string;
  tone?: StudioTone;
  view?: StudioView;
  exposure?: number;
}) {
  const yawRef = useRef(0);
  const kickRef = useRef<() => void>(() => {});
  const lastRef = useRef(0);
  const draggable = view === 'threeQuarter';
  // Refs só são lidas dentro dos handlers do gesto, nunca durante o render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        lastRef.current = 0;
      },
      onPanResponderMove: (_, g) => {
        yawRef.current += (g.dx - lastRef.current) * 0.008;
        lastRef.current = g.dx;
        kickRef.current();
      },
    }),
  );
  const dark = tone === 'dark';
  return (
    <View style={{ flex: 1 }} accessible accessibilityRole="image" accessibilityLabel={label} {...(draggable ? pan.panHandlers : {})}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: view === 'top' ? 24 : 28, near: 0.1, far: 60, position: [5, 1.7, -6.5] }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure ?? (dark ? 1.25 : 1.05) }}
      >
        <Environment tone={tone} />
        <ambientLight intensity={dark ? 0.45 : 0.6} />
        <directionalLight position={[3, 6, -2]} intensity={dark ? 1.7 : 1.4} />
        <Rig yawRef={yawRef} kickRef={kickRef} distance={distance} height={height} view={view} shadow={dark ? 0.8 : 0.55} paint={paint} />
      </Canvas>
    </View>
  );
}
