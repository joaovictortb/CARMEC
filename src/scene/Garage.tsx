// Oficina noturna procedural. Carro na origem com a frente em +x; a câmera da
// garagem fica no quadrante +x/+z. Parede da bancada em z = -6.5 (fundo à direita
// na tela), parede do portão em x = -8 (fundo à esquerda). Tudo em metros.
// O fundo tem contraste menor que o carro: paredes escuras, luz só onde conta.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { concrete, hazard, pegboard, slats, softShadow, wetRoughness, windows } from './textures';
import { useThree } from './r3f';

const BACK_Z = -6.5;
const GATE_X = -8;
const H = 4.4;
/** Bancada à direita do carro na tela (≈14° do eixo da câmera da garagem). */
export const BENCH_X = -2.6;

/** Reflexos da pintura: a mesma oficina vista como ambiente (tubos brancos, luz âmbar, portão azul). */
export function GarageEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const room = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.BoxGeometry(20, 9, 20), new THREE.MeshBasicMaterial({ color: '#30343b', side: THREE.BackSide }));
    box.position.y = 4;
    room.add(box);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: '#25272b' }));
    floor.rotation.x = -Math.PI / 2; room.add(floor);
    const strip = (w: number, h: number, pos: [number, number, number], rot: [number, number, number], c: string, k: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }));
      m.position.set(...pos); m.rotation.set(...rot); room.add(m);
    };
    // tubos do teto: linhas compridas que desenham o capô e o teto
    strip(5, 0.4, [-2, 4.3, -1.5], [Math.PI / 2, 0, 0], '#ffffff', 14);
    strip(5, 0.4, [1.5, 4.3, 1.8], [Math.PI / 2, 0, 0], '#ffffff', 14);
    strip(5, 0.4, [0.5, 4.3, 0.2], [Math.PI / 2, 0, 0], '#ffffff', 12);
    strip(4, 0.35, [2.5, 4.3, -3.5], [Math.PI / 2, 0, 0], '#ffffff', 7);
    strip(14, 3, [0, 4.4, 0], [Math.PI / 2, 0, 0], '#cfd8e6', 1.1);
    strip(16, 1.2, [10, 2, 0], [0, -Math.PI / 2, 0], '#c8d2e0', 0.9);
    // softboxes grandes nas laterais: dão corpo às portas e aos para-lamas
    strip(12, 2.2, [0, 1.6, 9], [0, Math.PI, 0], '#e8eef8', 2.2);
    strip(10, 2.2, [9, 1.6, 0], [0, -Math.PI / 2, 0], '#e8eef8', 1.8);
    strip(10, 1.6, [0, 1.6, -9], [0, 0, 0], '#c9d2de', 1.2);
    // luminária âmbar da bancada
    strip(2.5, 0.3, [BENCH_X, 2.6, -6.3], [0, 0, 0], '#ff9a2e', 8);
    strip(6, 1.5, [BENCH_X, 1.2, -6.4], [0, 0, 0], '#ff8a20', 0.5);
    // portão aberto: noite azulada lá fora
    strip(5.5, 3, [-7.9, 1.5, 1.2], [0, Math.PI / 2, 0], '#3a5f9a', 0.9);
    const pmrem = new THREE.PMREMGenerator(gl as unknown as THREE.WebGLRenderer);
    const env = pmrem.fromScene(room, 0.025).texture;
    scene.environment = env;
    return () => { scene.environment = null; env.dispose(); pmrem.dispose(); };
  }, [gl, scene]);
  return null;
}

function Box({ size, pos, color, rough = 0.8, metal = 0, rot, emissive, ei = 0, map }: {
  size: [number, number, number]; pos: [number, number, number]; color: string; rough?: number; metal?: number;
  rot?: [number, number, number]; emissive?: string; ei?: number; map?: THREE.Texture;
}) {
  return (
    <mesh position={pos} rotation={rot}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} emissive={emissive ?? '#000'} emissiveIntensity={ei} map={map} />
    </mesh>
  );
}

/** Parede com faixa escura embaixo, filete laranja e concreto em cima (como as oficinas de bairro). */
function Wall({ w, pos, rotY }: { w: number; pos: [number, number, number]; rotY: number }) {
  const tex = useMemo(() => { const t = concrete(0.8).clone(); t.repeat.set(w / 3, H / 3); t.needsUpdate = true; return t; }, [w]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 1.6 + (H - 1.6) / 2, 0]}>
        <planeGeometry args={[w, H - 1.6]} />
        <meshStandardMaterial map={tex} color="#a29f99" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.6 - 0.11, 0.002]}>
        <planeGeometry args={[w, 0.22]} />
        <meshStandardMaterial color="#c4561a" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.69, 0]}>
        <planeGeometry args={[w, 1.38]} />
        <meshStandardMaterial map={tex} color="#5c5f65" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Tube({ pos, len = 2.2, rotY = 0, warm = false }: { pos: [number, number, number]; len?: number; rotY?: number; warm?: boolean }) {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Box size={[len + 0.1, 0.06, 0.18]} pos={[0, 0.05, 0]} color="#2a2c30" metal={0.6} rough={0.5} />
      <mesh>
        <boxGeometry args={[len, 0.05, 0.09]} />
        <meshBasicMaterial color={warm ? new THREE.Color('#ffa040').multiplyScalar(2.2) : new THREE.Color('#ffffff').multiplyScalar(2.4)} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Flag() {
  // Bandeira do Brasil em geometria simples, pendurada na parede do fundo
  const rhombus = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.74, 0); s.lineTo(0, 0.46); s.lineTo(0.74, 0); s.lineTo(0, -0.46); s.closePath();
    return s;
  }, []);
  return (
    <group position={[BENCH_X - 2.6, 2.95, BACK_Z + 0.02]}>
      <mesh><planeGeometry args={[1.8, 1.26]} /><meshStandardMaterial color="#0b6b35" roughness={0.9} /></mesh>
      <mesh position={[0, 0, 0.003]}><shapeGeometry args={[rhombus]} /><meshStandardMaterial color="#d8b60f" roughness={0.9} /></mesh>
      <mesh position={[0, 0, 0.006]}><circleGeometry args={[0.3, 40]} /><meshStandardMaterial color="#1b2f7a" roughness={0.9} /></mesh>
      <mesh position={[0, 0.02, 0.008]} rotation={[0, 0, -0.18]}><planeGeometry args={[0.6, 0.05]} /><meshStandardMaterial color="#e9e9e4" roughness={0.9} /></mesh>
    </group>
  );
}

function Bench() {
  const tools = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ x: -1.1 + i * 0.15, h: 0.18 + ((i * 37) % 7) * 0.035, red: i % 5 === 3 })), []);
  return (
    <group position={[BENCH_X, 0, BACK_Z]}>
      {/* tampo e pés */}
      <Box size={[2.8, 0.06, 0.75]} pos={[0, 0.92, 0.45]} color="#8a8f95" metal={0.4} rough={0.45} />
      {[-1.3, 1.3].map((x) => [0.15, 0.75].map((z) => <Box key={`${x}${z}`} size={[0.05, 0.9, 0.05]} pos={[x, 0.45, z]} color="#22252a" metal={0.6} rough={0.5} />))}
      <Box size={[2.7, 0.04, 0.6]} pos={[0, 0.25, 0.45]} color="#1d2024" metal={0.4} rough={0.6} />
      <Box size={[0.4, 0.22, 0.3]} pos={[-0.9, 0.38, 0.45]} color="#2b2e33" />
      <Box size={[0.35, 0.18, 0.28]} pos={[0.8, 0.36, 0.45]} color="#6b5034" rough={0.95} />
      {/* notebook aberto e peça de motor na bancada */}
      <Box size={[0.42, 0.02, 0.3]} pos={[-0.7, 0.96, 0.45]} color="#202226" metal={0.5} />
      <Box size={[0.42, 0.28, 0.02]} pos={[-0.7, 1.1, 0.3]} rot={[-0.2, 0, 0]} color="#0e1622" emissive="#5f86c4" ei={0.5} />
      <Box size={[0.36, 0.2, 0.24]} pos={[0.7, 1.05, 0.45]} color="#7b7f84" metal={0.8} rough={0.35} />
      {/* painel perfurado com ferramentas */}
      <mesh position={[0, 1.75, 0.03]}>
        <planeGeometry args={[2.7, 1.2]} />
        <meshStandardMaterial map={pegboard()} color="#ffffff" roughness={0.8} />
      </mesh>
      {tools.map((t) => (
        <Box key={t.x} size={[0.03, t.h, 0.02]} pos={[t.x, 1.95 - t.h / 2, 0.06]} color={t.red ? '#a3271f' : '#b9c0c7'} metal={t.red ? 0.1 : 0.9} rough={0.3} />
      ))}
      {/* luminária âmbar sobre a bancada */}
      <Tube pos={[0, 2.55, 0.35]} len={2.4} warm />
      {/* banqueta */}
      <group position={[-1.6, 0, 1.1]}>
        <mesh position={[0, 0.66, 0]}><cylinderGeometry args={[0.17, 0.17, 0.05, 24]} /><meshStandardMaterial color="#6e5a44" roughness={0.7} /></mesh>
        {[0, 1, 2].map((i) => <Box key={i} size={[0.025, 0.66, 0.025]} pos={[Math.cos(i * 2.1) * 0.13, 0.33, Math.sin(i * 2.1) * 0.13]} color="#9aa0a6" metal={0.9} rough={0.3} />)}
      </group>
    </group>
  );
}

function Cabinet() {
  return (
    <group position={[BENCH_X + 2.15, 0, BACK_Z + 0.4]}>
      <Box size={[1.0, 1.15, 0.6]} pos={[0, 0.65, 0]} color="#9c1d1d" metal={0.4} rough={0.35} />
      {[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} size={[0.92, 0.012, 0.01]} pos={[0, 0.25 + i * 0.17, 0.305]} color="#d9d9d9" metal={1} rough={0.2} />)}
      {[-0.4, 0.4].map((x) => <mesh key={x} position={[x, 0.05, 0.2]}><sphereGeometry args={[0.045, 12, 12]} /><meshStandardMaterial color="#111" /></mesh>)}
    </group>
  );
}

function Shelf() {
  return (
    <group position={[BENCH_X - 2.6, 0, BACK_Z + 0.3]}>
      {[0.1, 0.6, 1.1, 1.6].map((y) => <Box key={y} size={[1.3, 0.03, 0.45]} pos={[0, y, 0]} color="#2a2d31" metal={0.5} rough={0.6} />)}
      {[-0.63, 0.63].map((x) => <Box key={x} size={[0.03, 1.75, 0.45]} pos={[x, 0.87, 0]} color="#2a2d31" metal={0.5} />)}
      {[[-0.3, 0.24, '#6b5034'], [0.25, 0.24, '#2c3138'], [-0.25, 0.74, '#2c3138'], [0.3, 0.74, '#6b5034'], [0, 1.24, '#6b5034'], [-0.35, 1.72, '#2c3138']].map(([x, y, c], i) => (
        <Box key={i} size={[0.42, 0.24, 0.32]} pos={[x as number, y as number, 0]} color={c as string} rough={0.95} />
      ))}
    </group>
  );
}

function Outside() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[GATE_X - 12, -0.01, 1]}>
        <planeGeometry args={[24, 30]} />
        <meshStandardMaterial color="#0c0d10" roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh position={[-34, 7, 1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[60, 16]} />
        <meshBasicMaterial color="#0a1222" />
      </mesh>
      {[[-28, 4, -6, 3, 9], [-30, 3, 0, 4, 12], [-27, 5, 6, 3, 8], [-31, 2, 10, 5, 14], [-29, 3, -11, 4, 10]].map(([x, w, z, d, h], i) => {
        const t = windows().clone(); t.repeat.set(1, h / 8); t.needsUpdate = true;
        return (
          <mesh key={i} position={[x, h / 2, z]}>
            <boxGeometry args={[d, h, w * 1.6]} />
            <meshBasicMaterial map={t} color="#ffffff" />
          </mesh>
        );
      })}
      {/* viaduto com iluminação âmbar */}
      <Box size={[1.2, 0.5, 40]} pos={[-17, 2.1, 0]} color="#1b1c20" />
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-16.3, 2.5, -14 + i * 3.5]}>
          <sphereGeometry args={[0.07, 8, 8]} />
          <meshBasicMaterial color={new THREE.Color('#ffae4a').multiplyScalar(3)} toneMapped={false} />
        </mesh>
      ))}
      {[[-12, -2], [-12, 5]].map(([x, z]) => (
        <group key={z} position={[x, 0, z]}>
          <Box size={[0.08, 3.4, 0.08]} pos={[0, 1.7, 0]} color="#2a2c30" />
          <mesh position={[0, 3.45, 0]}><sphereGeometry args={[0.14, 10, 10]} /><meshBasicMaterial color={new THREE.Color('#ffb25a').multiplyScalar(3)} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Estrutura da oficina (sem piso): paredes, portão, teto, bancada, armário, prateleira, bandeira. */
export function GarageShell() {
  const gateZ0 = -1.4, gateZ1 = 4.2, gateH = 3.1;
  return (
    <group>
      <Wall w={20} pos={[2, 0, BACK_Z]} rotY={0} />
      {/* parede do portão em três partes, deixando a abertura */}
      <Wall w={gateZ0 - BACK_Z} pos={[GATE_X, 0, (BACK_Z + gateZ0) / 2]} rotY={Math.PI / 2} />
      <Wall w={12 - gateZ1} pos={[GATE_X, 0, (gateZ1 + 12) / 2]} rotY={Math.PI / 2} />
      <mesh position={[GATE_X, (gateH + H) / 2, (gateZ0 + gateZ1) / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[gateZ1 - gateZ0, H - gateH]} />
        <meshStandardMaterial map={concrete(0.8)} color="#6a6a68" roughness={0.95} />
      </mesh>
      {/* porta de enrolar meio aberta */}
      <mesh position={[GATE_X + 0.05, gateH - 0.55, (gateZ0 + gateZ1) / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[gateZ1 - gateZ0, 1.1]} />
        <meshStandardMaterial map={slats()} color="#a8adb3" metalness={0.6} roughness={0.5} />
      </mesh>
      {[gateZ0 - 0.15, gateZ1 + 0.15].map((z) => (
        <mesh key={z} position={[GATE_X + 0.16, 0.8, z]}>
          <boxGeometry args={[0.3, 1.6, 0.3]} />
          <meshStandardMaterial map={hazard()} roughness={0.7} />
        </mesh>
      ))}
      {/* teto escuro com vigas e tubos de luz */}
      <mesh position={[2, H, 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 20]} />
        <meshStandardMaterial color="#2a2c30" roughness={1} />
      </mesh>
      {[-4, 0, 4].map((x) => <Box key={x} size={[0.3, 0.4, 20]} pos={[x, H - 0.2, 2]} color="#1a1b1e" />)}
      <Tube pos={[-2, H - 0.45, -1.5]} len={2.4} />
      <Tube pos={[1.5, H - 0.45, 1.8]} len={2.4} />
      <Tube pos={[-2, H - 0.45, -3.5]} len={2.4} />
      <Tube pos={[0.5, H - 0.45, 0.2]} len={2.4} />
      <Flag />
      <Bench />
      <Cabinet />
      <Shelf />
      <Outside />
    </group>
  );
}

/** Piso de concreto com faixa amarela. No modo alto fica translúcido para deixar ver o reflexo "molhado". */
export function GarageFloor({ wet }: { wet: boolean }) {
  const map = useMemo(() => { const t = concrete(1).clone(); t.repeat.set(7, 7); t.needsUpdate = true; return t; }, []);
  const rough = useMemo(() => { const t = wetRoughness().clone(); t.repeat.set(3, 3); t.needsUpdate = true; return t; }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1, 0, 2.5]}>
        <planeGeometry args={[19.9, 18]} />
        <meshStandardMaterial map={map} roughnessMap={rough} color="#6a6b6e" roughness={1} metalness={0.1} transparent={wet} opacity={wet ? 0.86 : 1} envMapIntensity={0.9} />
      </mesh>
      {/* faixa amarela pintada no chão, atravessando a vaga em diagonal */}
      <mesh rotation={[-Math.PI / 2, 0, 0.62]} position={[-1.2, 0.003, 2.8]}>
        <planeGeometry args={[14, 0.13]} />
        <meshStandardMaterial color="#c9a21a" roughness={0.6} transparent={wet} opacity={wet ? 0.85 : 1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BENCH_X + 1, 0.003, -4.3]}>
        <planeGeometry args={[9, 0.1]} />
        <meshStandardMaterial color="#c9a21a" roughness={0.6} transparent={wet} opacity={wet ? 0.85 : 1} />
      </mesh>
    </group>
  );
}

/** Sombra de contato no piso. */
export function ContactShadow({ pos, size, opacity = 0.85 }: { pos: [number, number, number]; size: [number, number]; opacity?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pos[0], 0.006 + pos[1], pos[2]]} renderOrder={2}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={softShadow()} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

/** Luzes reais da cena (o reflexo da pintura vem do ambiente). */
export function GarageLights() {
  return (
    <>
      <ambientLight intensity={0.4} color="#c4cede" />
      <hemisphereLight args={['#b4c2d8', '#3a2a1c', 0.55]} />
      {/* luz principal: vem do lado da câmera, de cima, e desenha a lateral e a frente do carro */}
      <directionalLight position={[8, 7, 6]} intensity={2.6} color="#f4f7ff" />
      <directionalLight position={[-6, 4, 8]} intensity={1.1} color="#cdd8ea" />
      <spotLight position={[0.5, 4.2, 0.5]} angle={1.0} penumbra={0.8} intensity={110} distance={16} decay={1.4} color="#f1f5ff" />
      <spotLight position={[-2, 4.2, -3.5]} angle={1.0} penumbra={0.9} intensity={55} distance={12} decay={1.4} color="#f1f5ff" />
      <pointLight position={[BENCH_X, 2.35, BACK_Z + 0.7]} intensity={40} distance={9} decay={1.2} color="#ff9a2e" />
      <pointLight position={[GATE_X - 1, 2, 1.4]} intensity={8} distance={9} decay={1.5} color="#5d7fb8" />
      <pointLight position={[6, 1.6, 5]} intensity={25} distance={14} decay={1.4} color="#d8e2f0" />
    </>
  );
}
