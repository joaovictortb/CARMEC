# CLAUDE.md — CarMec

Contexto, regras e padrões do projeto. Leia antes de qualquer tarefa. Regras globais do usuário (`~/.claude/CLAUDE.md`) continuam valendo; este arquivo detalha o que é específico do CarMec.

## 1. Produto

- **CarMec**: mecânico virtual de bordo para o **Ford New Fiesta 2014 1.5**.
- Alvo: Android, iPhone e navegador (Expo + React Native + TypeScript).
- Nesta fase **tudo é simulado**: não há banco, servidor, login real nem adaptador OBD real.
- O simulador (`src/obd`) expõe a mesma forma de `obdStore` que o provedor real (BLE + ELM327) deve expor depois.
- Idioma da interface: **português do Brasil**. Identificadores de código: **inglês**.

## 2. Stack

- Expo SDK (ver `package.json`), React Native, React Native Web, TypeScript (`strict`).
- Expo Router (rotas em `src/app`).
- Gráficos e cena: `react-native-svg`, `three` + `@react-three/fiber` (shim em `src/scene/r3f*.ts`), modelo `assets/models/fiesta-st.glb`.
- Ícones: `@expo/vector-icons` (**Feather**). Não criar SVG de ícone à mão.
- Persistência local: `@react-native-async-storage/async-storage`, via `src/store/persisted.ts` e `src/store/account.ts`.
- Estado: store próprio (`src/store/createStore.ts`, `useStore` com `useSyncExternalStore`). Não há Redux nem Zustand.
- Mapa: tiles Esri Gray Canvas (sem chave), geometria em `src/dashboard/home/geo.ts`.

## 3. Comandos

```bash
npm install                      # instala dependências
npx expo start --web --port 8099 # navegador (porta 8081 costuma estar ocupada nesta máquina)
npx expo start                   # celular (Expo Go)
npx tsc --noEmit                 # verificação de tipos
npx expo lint                    # lint (ou: npx eslint <pastas>)
npx expo-doctor                  # diagnóstico de dependências
```

- Para adicionar pacote: **sempre** `npx expo install <pacote>` (resolve a versão compatível com o SDK). Não usar `npm install` direto para pacotes do Expo.
- Se `bun.lock` existir, usar `bunx` no lugar de `npx`. Hoje o projeto usa npm (`package-lock.json`).

## 4. Regras obrigatórias (AGENTS.md + global)

- **Expo mudou muito.** Antes de escrever código que toca API do Expo, EAS ou React Native, ler a versão major do `expo` em `package.json` e consultar a documentação versionada (`https://docs.expo.dev/versions/v<major>.0.0/`) ou `https://docs.expo.dev/llms.txt`. Não responder de memória.
- Rotas só em `src/app/`. Cada arquivo ali é uma tela; `_layout.tsx` define o navegador. Componentes, hooks e utilitários ficam fora de `src/app`.
- **Não editar `ios/` nem `android/`.** Eles são gerados (Continuous Native Generation). Configuração nativa vai em `app.json` e plugins.
- Biblioteca com código nativo exige development build (`npx expo run:ios|android` ou `eas build --profile development`); Expo Go não basta.
- Preferir módulos oficiais do Expo a bibliotecas de terceiros.
- Rodar lint e type-check antes de declarar qualquer tarefa pronta. Nunca afirmar que um teste passou sem executá-lo.
- Não fazer commit, push ou qualquer ação irreversível sem pedido explícito do usuário.
- Não registrar senhas, tokens, chaves de API ou dados pessoais em código, docs ou mensagens.

## 5. Arquitetura

Mapa completo em `docs/PLANO-MESTRE.md` (seção "Arquitetura"). Resumo:

| Pasta | Conteúdo |
|---|---|
| `src/app` | Rotas: `index` (início), `painel`, `diagnostico`, `manutencao`, `viagens`, `mapa`, `configuracoes`, `entrar`, `escolher-carro`. `_layout.tsx` monta o `Shell` e faz o portão de conta. |
| `src/dashboard` | `Shell.tsx` (menu lateral no desktop, barra inferior no celular, toast, overlay de alerta), `primitives.tsx` (Card, CardTitle, Pill, Btn, Field, Grid, Stack, Page, Metric, Segmented), `theme.ts` (paleta, `SPACE`, `SIDEBAR_W`, `useResponsive`), `live.ts` (`useLive`: OBD + avisos), `store.ts` (estado da sessão), `CriticalAlert.tsx` (alerta de tela cheia), `BrandLogo.tsx`, `LineChart.tsx`. |
| `src/dashboard/home` | Blocos da home: `Cluster.tsx` (usa `cluster/ClusterA`), `LiveStrip` (telemetria em mostradores), `SimulatorCard`, `FuelPanel`, `HomeCards`, `MiniMap`, `MusicPlayer`, `geo.ts`, `TileLayer.tsx`. |
| `src/dashboard/home/cluster` | Painel de instrumentos. `ClusterA` (ativo: mapa dentro do velocímetro), `ClusterB` (sem uso, mantido), `LiveMap` (mapa com manobra e chegada; modos `panel`, `dial`, `full`), `DrivePanel`, `shared.tsx` (cores, fonte, mensagens do carro). |
| `src/obd` | Provedor OBD simulado: `store.ts` (`obdStore`, tick de 500 ms), `engine.ts` (física do motor), `simulation.ts` (modos de condução e falhas), `pids.ts`, `insights.ts` (avisos, eco-score, troca de marcha), `maintenance.ts`, `vehicle.ts` (constantes do Fiesta). |
| `src/store` | `createStore.ts`, `persisted.ts` (preferência com AsyncStorage), `account.ts` (conta simulada e carro escolhido), `session.ts`, `profile.ts`, `ui.ts`. |
| `src/domain` | `catalog.ts` (modelos, cores de pintura, `paintHex`), `dtc.ts` (códigos de falha). |
| `src/mock` | Dados de demonstração: `route.ts` (trajeto, manobras, `speedLimitAt`), `dashboard.ts` (viagens, playlist). |
| `src/scene` | Carro 3D: `StudioCar.tsx` (cena de estúdio com `paint`), `CarModel.tsx` (material de pintura por instância). |
| `src/detect`, `src/mechanic`, `src/sim`, `src/ui`, `src/legacy` | Fase anterior. Parte é usada por `store/session.ts`, `store/ui.ts` e `domain/sensors.ts`; o restante está fora das rotas. Não expandir sem decisão. |
| `docs/` | `PLANO-MESTRE.md`, `DECISOES.md`, `prints/` (capturas de referência). |

Regra de dependência: `app` → `dashboard` → (`obd`, `store`, `domain`, `mock`). `obd` não importa de `dashboard`.

## 6. Padrões de código

- **TypeScript estrito.** Evitar `any`. Tipar props e retornos de funções exportadas.
- Nomes de variáveis, funções, componentes e tipos em inglês; textos da interface em português.
- Componentes: função nomeada, `export function Nome()`. Um componente por responsabilidade; extrair quando repetir.
- Estilo: `StyleSheet.create` para estrutura estática; cores vêm de `useTheme()` (não hardcode de cor de tema). Para estilo que depende do tema, usar `themed(...)`.
- Espaçamento: usar `SPACE` (xs 6, sm 12, md 16, lg 24) e `Stack`/`Grid` com gap padrão. Não criar `margin` de topo em bloco da página (o `Page` cuida do espaço).
- Responsivo: `useResponsive()` (`mobile`, `compact`). Breakpoint mobile 760 px, compacto 1100 px.
- Tema claro/escuro obrigatório em todo componente novo (`c.mode === 'dark'`). Usar `c.onAccent` sobre `c.accent`.
- Estados de tela: sempre tratar carregamento, sucesso, erro e ausência de dado. Para OBD, o estado `link` (`connected`, `connecting`, `disconnected`) e a ausência de leitura (`values === null`) precisam aparecer na UI.
- Acessibilidade: `accessibilityRole` e `accessibilityLabel` em botões; `accessibilityLiveRegion` em avisos.
- Nada de `console.log` de depuração no código final.
- Remover imports e código morto quando fizer parte do escopo.

### Regras do React Compiler (lint)

- Não chamar `Date.now()` durante o render. Ler o tempo em efeito ou no store.
- Refs terminam em `Ref` (`chartRef`, `timerRef`).
- Não chamar `setState` diretamente no corpo de `useEffect`. Derivar o valor no render (ex.: `dismissedKey` em `CriticalAlert`) ou usar callback.
- Hooks sempre antes de qualquer `return` condicional.

### Padrões que já existem (reutilizar, não duplicar)

- Preferências persistidas: `createPersistedPref` (`src/store/persisted.ts`). Ex.: tema (`carmec.theme`).
- Conta simulada: `account` e `useAccount` (`src/store/account.ts`). Chave `carmec.account`. **Sem senha armazenada**: é simulação no aparelho.
- Avisos: `computeAlerts` (`src/obd/insights.ts`) gera `VehicleAlert` com `tone` (`error`/`warn`), `source` e `page`. A home, o cluster e o overlay consomem essa lista.
- Alerta de tela cheia (`CriticalAlert`): só para `source` `Sensor` ou `Código de falha` com `tone` `error`. Lembretes de manutenção ficam de fora de propósito.
- Cenários de simulação: `DRIVING_MODES` e `FAULTS` em `src/obd/simulation.ts`. Ao criar cenário novo, adicionar ali e tratar em `store.ts`.
- Navegação entre páginas: `PAGES` e `go(id)` em `Shell.tsx`. Página fora do menu (ex.: `mapa`) fica em `PAGES` sem entrar em `ORDER`.
- Unidades: velocidade em km/h, temperatura em °C, tensão em V, consumo em km/L (ou L/h no consumo parado).
- Formatação de números: `fmt(n, casas)` de `src/obd/pids.ts`, com vírgula decimal.

## 7. Estado atual (resumo)

- Fluxo: boas-vindas/entrar → escolher carro → início. Portão em `_layout.tsx`.
- Início: cluster A (velocímetro com mapa dentro), telemetria, simulador de situações, mapa, saúde, viagem, música, avisos.
- Mapa de navegação em tela cheia (`/mapa`), aberto pelo toque no mapa do cluster. Menu lateral por cima.
- Alerta de tela cheia para motor quente e falha confirmada (`CriticalAlert`), com "Lembrar depois" e "Abrir <página>".
- Pintura do carro 3D por instância (cada carro com a cor escolhida).
- Simulação: 6 modos de condução, 4 falhas (superaquecimento 109 °C, bateria 11,9 V, reserva 9%, falha de ignição P0300).
- Pendências conhecidas: ver `docs/PLANO-MESTRE.md`. Em especial: Etapa 2 (garagem, abastecimentos, gastos) e Etapa 3 (modo dirigindo, lembretes, PDF) não iniciadas; manual do proprietário não implementado; física do motor só para o Fiesta; mobile não validado em aparelho físico.

## 8. Testes e validação

- **Gate mínimo antes de dizer que está pronto:** `npx tsc --noEmit` e lint das pastas tocadas. Para mudança de UI, validar no navegador (`localhost:8099`).
- Lint de referência, com a pasta ativa: `npx eslint src/app src/dashboard src/obd src/store src/domain`.
- Erros já existentes fora de escopo (não tratar como regressão): `src/scene/FiestaScene.tsx`, `src/scene/Fiesta.tsx`, `src/scene/Garage.tsx`, `src/scene/Mechanic.tsx` e `src/legacy`. Aviso de `StudioCar.tsx` também pré-existente.
- Não há suíte de testes automatizados ainda. Ao criar lógica pura (ex.: `simulation.ts`, `insights.ts`, `geo.ts`), preferir função pura para facilitar teste futuro.
- Verificação no navegador: para pular o cadastro, gravar em `localStorage` a chave `carmec.account` com `{"accounts":[{"name":"...","email":"..."}],"currentEmail":"...","carId":"ford-new-fiesta","carColor":"branco"}`. Limpar a chave ao terminar.
- Build web: `npx expo export --platform web` (saída em `dist/`, ignorada pelo git). Rodar quando a mudança afetar bundling, rotas ou dependências.
- Reportar fielmente: o que passou, o que falhou (com a saída) e o que não foi possível validar e por quê.

## 9. Documentação (obrigatória ao concluir)

Documentos persistentes em `docs/` (regra global §3):

- `docs/DECISOES.md`: decisões técnicas e de produto, com motivo. Entradas novas no topo, no formato `## AAAA-MM-DD (período), título curto`.
- `docs/PLANO-MESTRE.md`: plano, arquitetura e pendências. Atualizar a seção "Arquitetura" quando um arquivo ou pasta novo mudar a estrutura.
- `docs/CHANGELOG.md`: histórico de mudanças relevantes (criar se ainda não existir, quando houver release).
- `CLAUDE.md` (este arquivo): atualizar quando uma regra, padrão ou comando mudar.

Nunca registrar senha, token, chave de API ou dado pessoal nesses arquivos.

## 10. Git

- Branch de trabalho: `feat/dashboard-obd`. Branch principal: `main`. Remoto: `origin` → `https://github.com/joaovictortb/CARMEC.git`.
- **Commit e push só com pedido explícito** do usuário na conversa. Aprovação em uma tarefa não vale para a próxima.
- Mensagem de commit em Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`), descrição em português, corpo com bullets curtos.
- Terminar mensagens de commit e descrições de PR com a linha de atribuição que o ambiente indicar (ex.: `Co-Authored-By: ...`).
- Não usar `git add .` às cegas: verificar `git status` antes. Arquivos de ambiente (`.env*.local`), `node_modules`, `ios/`, `android/`, `dist/`, `.expo/` já estão no `.gitignore` e não devem ser commitados.
- Não reescrever histórico (`--force`, `reset --hard`, `rebase -i`) sem autorização explícita.
- Quebras de linha: o repositório aceita CRLF do Windows. Os avisos `LF will be replaced by CRLF` são esperados.

## 11. Comunicação com o usuário

- Responder em **português do Brasil**, objetivo e técnico.
- Ao concluir tarefa: o que foi feito, arquivos relevantes, decisões importantes, testes executados e resultados, docs atualizadas, pendências.
- Antes de agir em algo irreversível ou externo (commit, push, publicação, apagar dados): confirmar.
- Se algo não puder ser validado aqui (ex.: aparelho físico, mobile), dizer explicitamente.
