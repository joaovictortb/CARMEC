// Ponto único de troca do modelo 3D. Carrega o GLB do Fiesta ST (carroceria
// usada só como referência visual; dados mecânicos são do 1.5). Enquanto carrega,
// ou se falhar, mostra o carro procedural: o painel e os dados nunca esperam o 3D.
//
// Crédito obrigatório (CC BY 4.0): "2014 Ford Fiesta ST" por 007
// (https://sketchfab.com/tangwang920). Ver assets/models/fiesta-st.LICENSE.txt.

import { Asset } from 'expo-asset';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FiestaProcedural } from './Fiesta';
import { useThree } from './r3f';

// Web: versão de 25 mil triângulos na carroceria (meshopt + webp, decodificador WASM).
// Nativo: Hermes não tem WebAssembly, então usa o GLB sem compressão (7 mil triângulos)
// com normais suavizadas. Ver docs/DECISOES.md.
const GLB = Platform.OS === 'web' ? require('../../assets/models/fiesta-st-hq.glb') : require('../../assets/models/fiesta-st.glb');
/** Peças que identificam o ST (emblemas, placa "FIESTA ST"). O perfil é do 1.5. */
const HIDE = /badges|manuf/i;
const FRONT_FLIP = Math.PI; // este GLB nasce com a frente em -x depois de alinhar o eixo longo
const LENGTH_M = 3.97; // comprimento do New Fiesta hatch

export const MODEL_CREDIT = '2014 Ford Fiesta ST, por 007 (CC BY 4.0)';

/** Normaliza: frente em +x, centrado, rodas no chão, escala de metros reais. */
function normalize(root: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const wrap = new THREE.Group();
  wrap.add(root);
  if (size.z > size.x) root.rotation.y = Math.PI / 2; // eixo longo vira x
  wrap.updateMatrixWorld(true);
  root.rotation.y += FRONT_FLIP;
  wrap.updateMatrixWorld(true);
  const b3 = new THREE.Box3().setFromObject(wrap);
  const c = b3.getCenter(new THREE.Vector3());
  const s = LENGTH_M / (b3.max.x - b3.min.x);
  wrap.scale.setScalar(s);
  wrap.position.set(-c.x * s, -b3.min.y * s, -c.z * s);
  return wrap;
}

/** Normais suaves na lataria: remove o aspecto facetado, preserva vincos acima de 38°. */
function smoothBody(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const m = mesh.material as THREE.Material | undefined;
    if (mesh.isMesh && m && !Array.isArray(m) && m.name === 'Paint_Color') {
      const g = toCreasedNormals(mesh.geometry.clone(), THREE.MathUtils.degToRad(38));
      mesh.geometry.dispose();
      mesh.geometry = g;
    }
  });
}

/** Pintura metálica com verniz: base com flocos (metalness/roughness) e camada de verniz lisa que pega a faixa de luz. */
const paintMat = new THREE.MeshPhysicalMaterial({
  name: 'Paint_Color', metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.035,
  envMapIntensity: 1.25, side: THREE.DoubleSide,
});

function prepare(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (HIDE.test(mesh.name) || HIDE.test((mesh.material as THREE.Material)?.name ?? '')) mesh.visible = false;
    if ((mesh.material as THREE.Material)?.name === 'Paint_Color') mesh.material = paintMat;
  });
}

/** Cada instância do carro tem a própria pintura, para cores diferentes na mesma tela. */
function applyPaint(root: THREE.Object3D, paint: string, instanceMat: THREE.MeshPhysicalMaterial) {
  instanceMat.color.set(paint);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && (mesh.material as THREE.Material)?.name === 'Paint_Color') mesh.material = instanceMat;
  });
}

function makeInstancePaint() {
  return new THREE.MeshPhysicalMaterial({
    name: 'Paint_Color', metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.035,
    envMapIntensity: 1.25, side: THREE.DoubleSide,
  });
}

let pending: Promise<THREE.Object3D> | null = null;
/** Carrega e prepara o GLB uma vez; cada uso (carro e reflexo no piso) recebe um clone que compartilha geometria e materiais. */
function loadOnce() {
  if (!pending) {
    pending = (async () => {
      const asset = Asset.fromModule(GLB);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const g = await loader.loadAsync(uri);
      smoothBody(g.scene); prepare(g.scene);
      return normalize(g.scene);
    })();
    pending.catch(() => { pending = null; });
  }
  return pending;
}

export function CarModel({ paint }: { paint: string }) {
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  const { invalidate } = useThree();
  const instancePaint = useMemo(() => makeInstancePaint(), []);

  useEffect(() => {
    let dead = false;
    loadOnce().then((base) => { if (!dead) { setObj(base.clone()); invalidate(); } }).catch((e) => console.warn('[CarMec] GLB indisponível, usando carro provisório', e));
    return () => { dead = true; };
  }, [invalidate]);

  useEffect(() => { if (obj) { applyPaint(obj, paint, instancePaint); invalidate(); } }, [obj, paint, instancePaint, invalidate]);

  return obj ? <primitive object={obj} /> : <FiestaProcedural paint={paint} />;
}
