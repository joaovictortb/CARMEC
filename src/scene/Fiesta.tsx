// Fiesta procedural PROVISÓRIO. Substitui o asset do Sketchfab (Fiesta ST, Ddiaz
// Design, CC BY-NC-SA) até o arquivo ser baixado. Para trocar, devolva outro
// componente com a mesma assinatura em CarModel.tsx; a cena não muda.
// Eixos: +x é a frente do carro, y é para cima, z é a lateral. Unidades em metros.

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type P = [number, number];
const smooth = (a: number) => { const k = Math.min(1, Math.max(0, a)); return k * k * (3 - 2 * k); };

function shapeFrom(points: P[]) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal', 0.5);
  return new THREE.Shape(c.getPoints(140).map((v) => new THREE.Vector2(v.x, v.y)));
}

/** Extruda o perfil lateral e dá largura variável: afunila nas pontas e para o teto. */
function body(points: P[], hw: (x: number, y: number) => number, bevel = 0.05) {
  const depth = 1;
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shapeFrom(points), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 1, steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  const pos = g.attributes.position;
  const half = depth / 2 + bevel;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    pos.setZ(i, (z / half) * hw(x, y));
  }
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  return g;
}

const lowerHW = (x: number, y: number) => {
  const tuck = 0.045 * smooth((0.46 - y) / 0.2);
  const tumble = 0.075 * smooth((y - 0.68) / 0.32);
  const ends = 0.3 * Math.pow(smooth((Math.abs(x) - 1.25) / 0.78), 1.6);
  return (0.87 - tuck - tumble) * (1 - ends);
};
const cabinHW = (x: number, y: number) => {
  const t = smooth((y - 0.96) / 0.5);
  const ends = 0.1 * smooth((Math.abs(x + 0.5) - 0.6) / 0.9);
  return (0.755 - 0.13 * t) * (1 - ends);
};

const LOWER: P[] = [
  [-1.94, 0.3], [-1.99, 0.55], [-1.95, 0.84], [-1.6, 0.95], [-0.4, 0.99], [0.55, 1.0],
  [1.3, 0.93], [1.84, 0.8], [2.0, 0.6], [1.98, 0.33], [1.5, 0.27], [0.0, 0.25], [-1.5, 0.27],
];
const CABIN: P[] = [[0.72, 0.97], [0.05, 1.45], [-1.15, 1.47], [-1.62, 1.18], [-1.8, 0.98], [-0.4, 0.96]];
const ROOF: P[] = [[0.1, 1.43], [0.05, 1.47], [-1.1, 1.49], [-1.2, 1.44], [-0.5, 1.41]];

function Wheel({ x, z }: { x: number; z: number }) {
  const side = Math.sign(z);
  return (
    <group position={[x, 0.31, z]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.31, 0.31, 0.2, 40]} />
        <meshStandardMaterial color="#0a0a0c" roughness={0.92} metalness={0} />
      </mesh>
      <mesh position={[0, side * 0.0, 0]}>
        <torusGeometry args={[0.285, 0.03, 12, 40]} />
        <meshStandardMaterial color="#111114" roughness={0.9} />
      </mesh>
      <mesh position={[0, side * 0.102, 0]}>
        <cylinderGeometry args={[0.215, 0.215, 0.02, 36]} />
        <meshStandardMaterial color="#aab2bc" metalness={1} roughness={0.22} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[0, side * 0.113, 0]} rotation={[0, (i * Math.PI * 2) / 5, 0]}>
          <boxGeometry args={[0.07, 0.014, 0.4]} />
          <meshStandardMaterial color="#cfd6de" metalness={1} roughness={0.18} />
        </mesh>
      ))}
      <mesh position={[0, side * 0.12, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 20]} />
        <meshStandardMaterial color="#20242a" metalness={0.8} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Disco escuro na lateral: lê como a cava da roda sem recortar a carroceria. */
function Arch({ x, side }: { x: number; side: 1 | -1 }) {
  return (
    <mesh position={[x, 0.33, side * (lowerHW(x, 0.4) + 0.012)]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      <circleGeometry args={[0.39, 40]} />
      <meshStandardMaterial color="#050506" roughness={1} />
    </mesh>
  );
}

function Lamp({ x, y, z, w, h, color, emissive = 0 }: { x: number; y: number; z: number; w: number; h: number; color: string; emissive?: number }) {
  return (
    <mesh position={[x, y, z]} rotation={[0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} metalness={0.4} roughness={0.15} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function FiestaProcedural({ paint }: { paint: string }) {
  const g = useMemo(() => ({
    lower: body(LOWER, lowerHW, 0.06),
    cabin: body(CABIN, cabinHW, 0.035),
    roof: body(ROOF, (x, y) => cabinHW(x, y) + 0.004, 0.012),
  }), []);
  return (
    <group>
      <mesh geometry={g.lower}>
        <meshPhysicalMaterial color={paint} metalness={0.6} roughness={0.34} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.35} />
      </mesh>
      <mesh geometry={g.cabin}>
        <meshPhysicalMaterial color="#070a10" metalness={0.9} roughness={0.07} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={1.2} />
      </mesh>
      <mesh geometry={g.roof}>
        <meshPhysicalMaterial color={paint} metalness={0.6} roughness={0.34} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.35} />
      </mesh>

      {/* Frente: grade trapezoidal, entrada inferior de ar e faróis */}
      <mesh position={[1.995, 0.5, 0]} rotation={[0, Math.PI / 2, 0]}>
        <shapeGeometry args={[trapezoid(0.62, 0.46, 0.2)]} />
        <meshStandardMaterial color="#08090b" roughness={0.5} metalness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[1.99, 0.37, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.02, 0.1]} />
        <meshStandardMaterial color="#050506" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <Lamp x={1.93} y={0.74} z={0.58} w={0.36} h={0.12} color="#dfe6ee" emissive={0.5} />
      <Lamp x={1.93} y={0.74} z={-0.58} w={0.36} h={0.12} color="#dfe6ee" emissive={0.5} />
      <Lamp x={-1.975} y={0.78} z={0.62} w={0.3} h={0.14} color="#a3151c" emissive={0.4} />
      <Lamp x={-1.975} y={0.78} z={-0.62} w={0.3} h={0.14} color="#a3151c" emissive={0.4} />
      {/* Para-choque traseiro e saia lateral */}
      <mesh position={[-1.96, 0.38, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.3, 0.12]} />
        <meshStandardMaterial color="#0a0b0d" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 0.3, s * (lowerHW(0, 0.3) + 0.004)]}>
          <boxGeometry args={[1.5, 0.06, 0.012]} />
          <meshStandardMaterial color="#09090b" roughness={0.8} />
        </mesh>
      ))}
      {/* Retrovisores */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.5, 1.02, s * 0.9]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.1, 0.09, 0.14]} />
          <meshPhysicalMaterial color={paint} metalness={0.6} roughness={0.34} clearcoat={1} />
        </mesh>
      ))}
      {[1.27, -1.22].flatMap((x) => [0.745, -0.745].map((z) => <Wheel key={`${x}${z}`} x={x} z={z} />))}
      {[1.27, -1.22].flatMap((x) => ([1, -1] as const).map((s) => <Arch key={`a${x}${s}`} x={x} side={s} />))}
    </group>
  );
}

function trapezoid(wTop: number, wBot: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-wTop / 2, h / 2); s.lineTo(wTop / 2, h / 2); s.lineTo(wBot / 2, -h / 2); s.lineTo(-wBot / 2, -h / 2); s.closePath();
  return s;
}
