import { ClusterA } from './cluster/ClusterA';

/*
 * Painel de instrumentos da home: versão A (mostradores clássicos com o mapa ao vivo dentro do velocímetro).
 * A versão B (navegação, em cluster/ClusterB.tsx) segue no código, mas sem seletor na tela.
 */
export function Cluster() {
  return <ClusterA />;
}
