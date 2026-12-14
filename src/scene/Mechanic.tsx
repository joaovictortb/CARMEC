// Mecânico de bordo provisório, feito de formas simples (cápsulas e caixas) até
// existir um personagem final. Escala humana (1,76 m), mesma luz da oficina e
// sombra de contato. A animação é discreta: ele consulta o tablet e levanta o olhar.

import { useRef } from 'react';
import * as THREE from 'three';
import { ContactShadow } from './Garage';
import { useFrame } from './r3f';

export const MECHANIC_POS: [number, number, number] = [-1.9, 0, -5.0];
/** Ponto acima da cabeça, para o botão acessível "Mecânico de bordo". */
export const MECHANIC_ANCHOR: [number, number, number] = [-1.9, 2.05, -5.0];

const SHIRT = '#17191d';
const PANTS = '#20232a';
const SKIN = '#8a5a3c';

function Capsule({ r, len, pos, rot, color, rough = 0.85 }: { r: number; len: number; pos: [number, number, number]; rot?: [number, number, number]; color: string; rough?: number }) {
  return (
    <mesh position={pos} rotation={rot}>
      <capsuleGeometry args={[r, len, 6, 14]} />
      <meshStandardMaterial color={color} roughness={rough} />
    </mesh>
  );
}

interface Props {
  animate: boolean;
  selected: boolean;
  onSelect?: () => void;
}

export function Mechanic({ animate, selected, onSelect }: Props) {
  const head = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const tablet = useRef<THREE.Group>(null);
  const acc = useRef(0);

  useFrame(({ clock, invalidate }, dt) => {
    if (!animate) return;
    acc.current += dt;
    if (acc.current < 1 / 20) { invalidate(); return; } // ~20 qps bastam para um gesto lento
    acc.current = 0;
    const t = clock.elapsedTime;
    // ciclo de 7 s: olha o tablet, levanta os olhos para o carro, volta
    const phase = (t % 7) / 7;
    const look = phase > 0.62 && phase < 0.82 ? Math.sin(((phase - 0.62) / 0.2) * Math.PI) : 0;
    if (head.current) {
      head.current.rotation.x = 0.42 - look * 0.45 + Math.sin(t * 0.9) * 0.02;
      head.current.rotation.y = -look * 0.5;
    }
    if (torso.current) torso.current.scale.y = 1 + Math.sin(t * 1.6) * 0.006;
    if (tablet.current) tablet.current.rotation.z = Math.sin(t * 0.7) * 0.03;
    invalidate();
  });

  return (
    <group
      position={MECHANIC_POS}
      rotation={[0, 0.9, 0]}
      onClick={onSelect ? (e) => { if ((e as unknown as { delta: number }).delta < 8) { e.stopPropagation(); onSelect(); } } : undefined}
    >
      <ContactShadow pos={[0, 0, 0]} size={[1.1, 0.9]} opacity={0.9} />
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.48, 0.52, 48]} />
          <meshBasicMaterial color={new THREE.Color('#ff9a2e').multiplyScalar(1.6)} toneMapped={false} transparent opacity={0.9} />
        </mesh>
      )}
      {/* botinas */}
      {[-0.11, 0.11].map((x) => (
        <mesh key={x} position={[x, 0.05, 0.04]}>
          <boxGeometry args={[0.12, 0.1, 0.28]} />
          <meshStandardMaterial color="#0d0d0f" roughness={0.6} />
        </mesh>
      ))}
      {/* pernas (calça de brim) */}
      <Capsule r={0.075} len={0.7} pos={[-0.11, 0.5, 0]} color={PANTS} />
      <Capsule r={0.075} len={0.7} pos={[0.11, 0.5, 0]} color={PANTS} />
      <group ref={torso} position={[0, 0.92, 0]}>
        <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.36, 0.14, 0.2]} /><meshStandardMaterial color={PANTS} roughness={0.85} /></mesh>
        {/* camisa da oficina com o logo CarMec no peito */}
        <mesh position={[0, 0.36, 0]} scale={[1, 1, 0.62]}>
          <capsuleGeometry args={[0.19, 0.3, 6, 16]} />
          <meshStandardMaterial color={SHIRT} roughness={0.8} />
        </mesh>
        <mesh position={[0.08, 0.47, 0.118]} rotation={[0, 0, -0.08]}>
          <planeGeometry args={[0.09, 0.022]} />
          <meshBasicMaterial color="#ff9a2e" />
        </mesh>
        {/* braços dobrados segurando o tablet */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Capsule r={0.058} len={0.26} pos={[s * 0.23, 0.45, 0.02]} rot={[0.25, 0, s * 0.12]} color={SHIRT} />
            <Capsule r={0.048} len={0.24} pos={[s * 0.19, 0.27, 0.16]} rot={[1.35, 0, -s * 0.35]} color={SKIN} rough={0.6} />
          </group>
        ))}
        <group ref={tablet} position={[0, 0.3, 0.3]} rotation={[-0.75, 0, 0]}>
          <mesh><boxGeometry args={[0.28, 0.2, 0.014]} /><meshStandardMaterial color="#101215" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, 0, 0.008]}>
            <planeGeometry args={[0.25, 0.17]} />
            <meshStandardMaterial color="#0c1320" emissive="#9cc2ff" emissiveIntensity={0.8} />
          </mesh>
        </group>
        <group ref={head} position={[0, 0.7, 0.02]} rotation={[0.42, 0, 0]}>
          <mesh position={[0, -0.06, 0]}><cylinderGeometry args={[0.05, 0.055, 0.08, 12]} /><meshStandardMaterial color={SKIN} roughness={0.6} /></mesh>
          <mesh position={[0, 0.06, 0]} scale={[0.9, 1.08, 0.98]}>
            <sphereGeometry args={[0.11, 24, 18]} />
            <meshStandardMaterial color={SKIN} roughness={0.55} />
          </mesh>
          {/* cabelo curto */}
          <mesh position={[0, 0.1, -0.012]} scale={[0.95, 0.8, 1]}>
            <sphereGeometry args={[0.112, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#1a1310" roughness={0.9} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
