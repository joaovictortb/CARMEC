# Decisões

Registro curto do que foi combinado e do porquê. Mais recente no topo.

## 2026-12-14 (noite 6), simulação de situações, pintura por instância e espaçamento padrão

- **Simular situações na home.** Card `home/SimulatorCard.tsx` com dois grupos de botões: condução (Auto, Parado, Cidade, Estrada, Acelerar, Frear) e problemas (superaquecimento, bateria fraca, reserva baixa, falha de ignição P0300). Cenários em `src/obd/simulation.ts`; o estado (`driving`, `faults`) fica em `src/obd/store.ts`. Os cenários valem para painel, avisos e diagnóstico, para testar sem carro. "Voltar ao normal" zera tudo.
- **Pintura 3D por instância.** `scene/CarModel.tsx` cria um material por carro. Antes, um material compartilhado fazia todos os carros ficarem com a mesma cor. Cor vem de `domain/catalog.ts` (`paintHex`).
- **Cabeçalho desktop sem relógio.** `TopHeader` não renderiza no desktop, a pedido do usuário. No mobile, mostra logo e hora.
- **Espaçamento padronizado.** Escala `SPACE` em `dashboard/theme.ts` (xs 6, sm 12, md 16, lg 24). `Stack` e `Grid` usam o gap padrão. `Page` controla o espaço entre blocos, e os blocos de topo saíram de `margin`. A `maxWidth` do `main` saiu para eliminar a faixa vazia à direita.
- **Pressão dos pneus removida** do diagnóstico e da home, junto com o `TireCard`.
- **Mapa abre página própria.** Tocar no mapa do velocímetro abre `/mapa` (`src/app/mapa.tsx`), em tela cheia, com o mesmo `LiveMap` (rota, manobra, chegada, bússola) e métricas. A rota `mapa` fica fora do menu lateral. Antes o toque abria `/viagens`, que não tem mapa. `LiveMap` recebe `onPress` opcional; sem ele, o mapa não reage.
- **Alerta de tela cheia para problemas graves.** `dashboard/CriticalAlert.tsx`, montado no `Shell` em todas as páginas. Aparece só para erro de sensor (ex.: motor quente) ou falha confirmada. Lembretes de manutenção ficam de fora, para não abrir pop-up a cada carregamento. "Entendi" fecha; o aviso volta só se o conjunto de erros mudar. "Ver detalhes" leva à página do problema. Layout em painel: hero com o valor (temperatura ou código), medidor de temperatura com o limite de 105 °C, título em caixa alta e borda vermelha no motor quente. O overlay usa `position: fixed` no web para cobrir a janela mesmo com a página rolada.

## 2026-12-14 (noite 5), home limpa: painel A fixo e cabeçalho enxuto

- **Painel fixo na versão A.** O seletor "Painel A/B" saiu da tela. `src/dashboard/home/Cluster.tsx` agora só renderiza `ClusterA`. A versão B (`cluster/ClusterB.tsx`) continua no código, sem uso na tela, para ser reativada depois.
- **Home volta ao layout original**: mapa + serviço, saúde + viagem + player. O card de música não é mais substituído.
- **Cabeçalho**: saíram o indicador de Bluetooth/combustível e o botão de tema do canto superior direito. Ficam o relógio e a data. Tema e estado do adaptador ficam no menu lateral.

## 2026-12-14 (noite 4), conta, escolha do carro e menu com ícones Feather

- **Conta simulada** (`src/store/account.ts`): criar conta e entrar, só no aparelho (AsyncStorage). A senha não é guardada: o login só confere se o e-mail foi cadastrado no aparelho. Quando houver backend, troca-se o corpo de `signUp`/`signIn` e as telas ficam.
- **Telas de acesso** fora do menu lateral: `src/app/entrar.tsx` (criar conta / entrar) e `src/app/escolher-carro.tsx`.
  - Lista curta do catálogo (`src/domain/catalog.ts`): 6 modelos.
  - Preview: o Fiesta em 3D com a cor escolhida (`StudioCar` agora recebe `paint`). Os demais mostram um ícone ilustrativo com o selo "modelo 3D em breve".
  - Escolha de ano, versão e cor. Ao confirmar, grava marca, modelo, ano e motor no perfil do painel (`dashboard/store`).
- **Portão de acesso** no `src/app/_layout.tsx`: sem conta vai para `/entrar`; sem carro vai para `/escolher-carro`. As rotas de acesso ficam sem o `Shell`.
- **Configurações**: nova seção "Conta" com "Trocar de carro" e "Sair da conta".
- **Ícones do menu**: trocados para `@expo/vector-icons` (Feather), instalado com `npx expo install`. Antes eram desenhos próprios em SVG. O balão com o nome da página aparece no hover.
- **Pressão dos pneus removida**: o OBD-II padrão não expõe TPMS. Saiu da home (`TireCard`) e do Diagnóstico, e o campo `tirePsi` foi retirado de `src/obd/vehicle.ts`.

**Limites desta etapa**
- A simulação do OBD continua com a física do Fiesta. O carro escolhido só muda o cadastro, não o comportamento do motor (cilindrada, marchas e tanque ainda são do Fiesta).
- O manual do proprietário não foi incluído: falta definir a fonte oficial de cada marca antes de linkar.
- Telas de acesso testadas só no web, em desktop.

## 2026-12-14 (noite 3), painel A/B com mapa ao vivo

- **Seletor A/B** acima do painel (`src/dashboard/home/Cluster.tsx`), salvo em `carmec.cluster` via `createPersistedPref` (`src/store/persisted.ts`, também usado pelo tema). As versões moram em `src/dashboard/home/cluster/`:
  - `shared.tsx`: paleta do painel, relógio, mensagem, luzes-espia e `RoadDashes` com geometria da estrada por parâmetro.
  - `ClusterA.tsx` (clássico): velocímetro e conta-giros. O Fiesta visto de cima saiu do velocímetro; no lugar entrou o **mapa ao vivo redondo**, com a próxima manobra no topo e a mensagem do carro na base (toque abre a página dela).
  - `ClusterB.tsx` (navegação): mapa ao vivo à esquerda; no centro, estrada com o Fiesta 3D de traseira, faixa destacada, limite da via, velocidade (âmbar acima do limite), marcha com indicador de troca e conta-giros em barra; à direita, o computador de bordo (`DrivePanel.tsx`). No celular as partes empilham.
- **`LiveMap.tsx`**: mapa *heading-up* (gira com o rumo do carro). A posição é integrada pela velocidade a cada quadro (rAF, ~30 fps, só re-renderiza quando muda) e corrigida pela distância do OBD. O zoom abre com a velocidade. Há dois formatos: `panel` (retângulo) e `dial` (círculo).
- **Geometria compartilhada** em `src/dashboard/home/geo.ts`: Mercator, ponto/rumo na rota, próxima manobra, ETA e tiles. `TileLayer.tsx` desenha as tiles. O minimapa da home usa as mesmas funções.
- **Dados novos simulados**:
  - `kmlHistory` no store OBD;
  - `ecoScore`: % do tempo em 1.100–2.800 RPM, menos acelerações bruscas, na janela de 60 s (heurística de demonstração);
  - `shiftAdvice`: indicador de troca;
  - `speedLimitAt`: limite por tipo de via, dado de demonstração. Fica em `src/mock/route.ts` para o OBD não depender do dashboard.
- **Coerência da simulação**: `stepEngine` aceita um teto de velocidade. O store passa o limite da via atual do trajeto + 4 km/h, então o carro não anda a 98 km/h numa rua de 40.
- **Home sem repetição**: na versão B o mapa já está no painel, então o primeiro card da home vira o player e a segunda linha fica com Saúde + Viagem.
- Paleta ganhou `onAccent` (texto sobre `accent`); o `Segmented` usa `accent` (vermelho fora do HUD, turquesa dentro).
- **Home com cara de central multimídia (CarPlay-like)**:
  - dentro do `HudScope` (`useHud()`), `Card` vira widget: cantos de 28 px, degradê vertical e filete de luz no topo;
  - `CardTitle` ganha ícone preenchido, rótulo em maiúsculas e o subtítulo como linha principal; fora da home nada muda;
  - a telemetria ao vivo virou seis mini-mostradores no desenho do painel (arco de 240°, ponteiro com brilho, faixa vermelha de limite e ajuste de mistura centrado no zero);
  - o player tem capa grande centralizada com brilho;
  - a viagem atual ganhou arco de velocidade com ponta luminosa e números grandes.

## 2026-12-14 (noite 2), painel de instrumentos digital na home

- O herói da home virou um **painel de instrumentos** (`src/dashboard/home/Cluster.tsx`):
  - velocímetro 0–240 à esquerda, com o Fiesta visto de cima e o aviso principal (clicável);
  - conta-giros 0–7 (faixa vermelha a partir de 6,5) à direita, com capa, faixa e artista (toque na capa: tocar/pausar);
  - arcos segmentados de combustível (E/F) e temperatura do motor (C/H);
  - data, hora, temperatura externa e luzes-espia (motor, bateria, temperatura, combustível);
  - no centro, velocidade e RPM digitais, estrada em perspectiva com o **Fiesta 3D de traseira** (`StudioCar view="rear"`) e faixas que correm conforme a velocidade do OBD;
  - na base, TRIP, marcha estimada e ODO.
- Tudo é um SVG de viewBox fixo (1700×540) que escala com a largura. O desenho é mais largo que a referência para o painel não ficar alto demais. Só os 3D e a capa são posicionados em pixels, porque escalar um canvas WebGL por transform distorce a medição do R3F.
- No celular aparece só a faixa central (velocidade, estrada, marcha), e o cartão de combustível (`FuelPanel.tsx`) fica logo abaixo. O antigo `Hero.tsx` foi removido.
- O painel segue o tema: azul-petróleo escuro ou claro.
- Os mostradores são desenhados em escala 0,84 em torno do centro (`GAUGE_SCALE`). O 3D, a capa e as áreas de toque dentro deles acompanham via `inGauge()`.
- **Visual do painel nos demais cards da home:**
  - `HudScope` (em `theme.ts`) faz `useTheme()` devolver a paleta HUD: fundo azul-petróleo, linhas e destaque turquesa, números em itálico fino.
  - A paleta ganhou `accent`/`accentSoft`/`accentLine` para destaques decorativos (barras, ícones, rota, player, gráficos). Fora do HUD, `accent` continua vermelho; `red` segue reservado para erro/alerta.
  - Só a home usa `HudScope`; as outras páginas não mudaram.

## 2026-12-14 (noite), tema claro/escuro, home completa e minimapa real

- **Tema claro e escuro.** `src/dashboard/theme.ts` tem duas paletas com as mesmas chaves, `useTheme()` e `themed()` (estilos por tema). Preferência Sistema/Claro/Escuro salva no AsyncStorage (`carmec.theme`); padrão "Sistema". Botão ☀/☾ no topo e card "Aparência" em Configurações. `app.json` usa `userInterfaceStyle: automatic`. O tom do Fiesta 3D acompanha o tema.
- **Logo:** volta a logo do `html.html` (três barras inclinadas + "CARMEC") em `BrandLogo.tsx`. No escuro, a barra do meio usa a cor do texto.
- **Home reorganizada** (`src/dashboard/home/`): herói com o 3D iluminado (luz de estúdio e piso), chips (placa, km, flex, saúde) e combustível com autonomia; telemetria ao vivo (velocidade/marcha, RPM, carga/pedal, consumo instantâneo ou L/h parado, ar de admissão, ajuste de mistura STFT+LTFT); minimapa; manutenção com barra da troca de óleo; pneus; saúde (anel + DTC, monitores, carga, próximo serviço); viagem atual (computador de bordo + sparkline); player e avisos. Os botões rápidos saíram (duplicavam a navegação).
- **Minimapa sem SDK nem chave:** tiles raster da Esri Gray Canvas (base + rótulos, clara/escura) em mosaico + rota em SVG. Funciona igual no web e no nativo, sem dependência nova. As tiles da CARTO passaram a exigir chave. O trajeto (Pinheiros → Av. das Nações Unidas, 9 km) foi gerado uma vez com OSRM sobre dados OSM, simplificado e gravado em `src/mock/route.ts`. Não há chamada de rota em tempo de execução. O carro anda no mapa pela distância real da viagem (OBD), com a próxima manobra, o tempo restante e a hora de chegada. Para produção, avaliar os termos de uso da Esri ou um provedor com chave (Mapbox/MapTiler) via servidor.
- **Óleo em PNG:** `assets/carmec/oil-product.png`, com o fundo preto removido por flood fill a partir das bordas e ampliado 3×.
- **Player:** fila de 4 faixas fictícias, progresso, anterior/play/próxima e capa desfocada ao fundo. Sem áudio real.
- `tripKml`/`rangeKm` foram para `src/obd/insights.ts` (home e Painel usam a mesma conta).

## 2026-12-14 (tarde), painel escuro do `carmec/index.html` com o Fiesta 3D

- **Interface = `carmec/index.html`** (substitui o dashboard claro do `html.html`, mesmo dia). Tema escuro (#080a0f, vermelho #f3263c, verde #16e879), barra lateral de 220 px (barra inferior de 70 px abaixo de 760 px) e 6 páginas em `src/app/`: início, painel, diagnóstico, manutenção, viagens e configurações. Quebras: 760 px e 1100 px.
- **Fotos do carro do HTML trocadas pelo Fiesta 3D:** herói (`car-hero.jpg`) → `StudioCar tone="dark"` em três quartos; pneus (`car-topview.jpg`) → `StudioCar view="top"`. Mapa, óleo e capa da música usam as imagens do HTML (`assets/carmec/`).
- **Dados continuam do provedor OBD simulado** (`src/obd/`): status do herói, combustível, avisos, tabelas de diagnóstico/prontidão/dados congelados, plano de manutenção e viagem atual vêm das leituras ao vivo. Texto fixo do HTML só onde não há dado (navegação, música).
- Páginas claras (garagem, telemetria, histórico, assistente) e `DashIcon`/`AiOrb` removidos; o assistente por regras (`mechanicAnswer`) fica sem tela.
- Gráficos SVG ficam dentro de uma `View`: no web o gradiente absoluto do `Card` pintava por cima do `<svg>` estático.
- `app.json` e `StatusBar` voltaram ao modo escuro.
- Pintura do carro 3D: branca (`#eef0f3`), para contrastar com o fundo escuro.

## 2026-12-14, dashboard claro (html.html) com OBD simulado ao vivo

- **Interface = `html.html`.** O app virou o dashboard claro do HTML: barra superior, navegação lateral (barra inferior no celular) e 7 páginas em `src/app/` (visão geral, diagnóstico, garagem, telemetria, histórico, configurações, assistente). Mesmos pontos de quebra (760 px e 1250 px).
- **A garagem noturna, o cadastro e os ajustes antigos saíram das rotas** e foram movidos para `src/legacy/` (não apagados). `src/sim`, `src/detect`, `src/mechanic` e `src/ui` ficam sem uso pela interface atual.
- **Provedor OBD simulado em `src/obd/`** com a forma de um provedor real: handshake ELM327 (ATZ, ATSP0, 0100, VIN), 35 PIDs do modo 01 lidos a cada 0,5 s, DTCs dos modos 03/07, dados congelados (modo 02), prontidão dos monitores e limpeza (modo 04).
  - Modelo físico coerente: marcha × RPM × velocidade, MAP → MAF → consumo (E27, AFR 13,2), termostato/ventoinha, sonda lambda oscilando, corte na desaceleração.
  - Lista de PIDs é referência para o Sigma 1.5 flex (CAN). Confirmar no carro real com 0100/0120/0140. Nível e temperatura do óleo não existem no OBD genérico desse motor.
- **Avisos:** plano de manutenção de referência (10.000 km ou 12 meses) sobre o hodômetro simulado (87.450 km). Começa com óleo vencido, bateria com 4 anos, velas e fluido de freio próximos e P0456 pendente. "Registrar" atualiza o item. Regras de sensor (105 °C, reserva < 12%, tensão < 12,6 V, mistura > ±12%) são de demonstração.
- **Carro 3D em todos os lugares de carro:** `src/scene/StudioCar.tsx` reaproveita `CarModel` (GLB do Fiesta, fallback procedural) em estúdio claro com fundo transparente; arrastar gira. A foto do HTML não é mais usada no app (`assets/dashboard/fiesta-hero.jpg` mantida só como referência).
- **Estado só da sessão** (como no HTML): histórico, conversa e preferências não persistem.
- **Assistente:** respostas por regras locais com as leituras atuais (óleo, DTC, bateria, temperatura, consumo). IA online fica para depois, sempre via servidor.

## 2026-11-24, versão completa simulada

- **Jornada completa:**
  - abertura com a marca;
  - boas-vindas;
  - cadastro em 5 passos (você, carro, cor, mecânico, adaptador);
  - garagem;
  - abas Telemetria, Viagens e Manutenção;
  - Ajustes.

  O perfil fica salvo localmente (AsyncStorage/localStorage). Não há conta nem nuvem.
- **A garagem abre com uma sessão simulada já ligada** (Parado na garagem), sempre marcada como Simulação. Sem adaptador, isso evita a tela vazia de antes.
- **Garagem 3D:** oficina noturna procedural com portão para a cidade, piso molhado (reflexo só na qualidade alta), bancada com luminária âmbar e mecânico provisório com tablet. O mecânico abre a observação mais relevante e tem um botão acessível equivalente.
- **Velocímetro próprio:** escala de 0–220 km/h e arco de RPM de 0–8 mil. Uma única função de ângulo gera traços, números e ponteiro.
- **Mais sinais:**
  - fluxo de ar;
  - consumo por hora e instantâneo (estimados pelo app);
  - ajustes de mistura curto e longo;
  - tempo de motor ligado;
  - códigos de falha (P0171, P0562).
- **Mais cenários:** estrada, reserva de combustível, P0171 e bateria sem carga.
- **Regras novas (todas de demonstração):**
  - reserva abaixo de 12% por 10 s;
  - tensão abaixo de 12,6 V por 20 s com o motor ligado;
  - mistura de longo prazo acima de ±12% por 20 s.

  Código de falha não é regra: é o carro que informa.
- **Tanque de 51 L** para o Fiesta SE 1.5 2014, de fichas técnicas públicas. Marcado na interface para confirmar no manual. O volume de óleo **não** foi confirmado e não aparece como dado.
- **Mecânico com nome** (padrão Beto) e jeito Direto ou Detalhado. Com o carro acima de 5 km/h, a conversa só aceita perguntas rápidas, sem digitação.
- **Modo condução** separado, sugerido acima de 20 km/h.
- **Cores de pintura** com nomes descritivos, não nomes comerciais da Ford.

## 2026-11-24, primeira fatia navegável

**Base técnica.** Expo SDK 58, React Native 0.88, Expo Router com rotas em `src/app/`. O 3D usa three.js com React Three Fiber: o DOM na web e o `expo-gl` no nativo. Os dois caminhos são escolhidos por `src/scene/r3f.ts` e `r3f.native.ts`. Nada de backend, conta ou nuvem por enquanto.

**Modelo 3D.** Usamos o GLB que já estava baixado em `D:\Projetos\2026\agita-club-redesign\assets-src\fiesta-st`. Ele **não é o mesmo asset do briefing**:

- briefing: Ddiaz Design, CC BY-NC-SA, que não permite uso comercial;
- usado: "2014 Ford Fiesta ST" por 007 (tangwang920), CC BY 4.0, que permite uso comercial e exige crédito.

O crédito está no README e em `assets/models/fiesta-st.LICENSE.txt`.

- A web usa `fiesta-st-hq.glb`, com 25 mil triângulos na carroceria, compressão meshopt e texturas webp. A versão bruta (`fiesta-st.glb`, 7 mil triângulos) deixava a lataria facetada.
- O nativo usa a versão bruta, porque o decodificador meshopt depende de WebAssembly e o Hermes não tem. Falta validar em aparelho.
- Emblemas e placa "Fiesta ST" ficam ocultos. A carroceria é só referência visual; o perfil mecânico é o do 1.5.
- A pintura troca o material original por um metálico com verniz, para a faixa de luz do estúdio desenhar o capô.
- Enquanto o GLB carrega, ou se falhar, aparece um Fiesta procedural (`src/scene/Fiesta.tsx`). O painel nunca espera o 3D.

**Cor do carro.** Azul metálico provisório (`color.paint` em `src/ui/theme.ts`). A cor real ainda precisa ser confirmada pelo dono.

**Dados simulados.** O usuário pediu tudo funcionando "como se viesse do OBD". O simulador emite:

- RPM, velocidade e temperatura do líquido de arrefecimento;
- carga do motor e posição da borboleta;
- temperatura do ar de admissão e nível de combustível;
- temperatura e nível do óleo;
- tensão informada pela central;
- distância da sessão, calculada pelo app.

Observações sobre o carro real:

- **Nível do óleo** não tem PID padrão de OBD-II. No Fiesta real, provavelmente não virá.
- **Temperatura do óleo** tem PID (5C), mas muitos carros não informam.
- **Tensão** vem da central do motor (PID 42), não do adaptador.

O cenário "Sensor indisponível" mantém a demonstração de ausência de dado.

**Ausência nunca vale zero.** Cada leitura tem quatro estados: ao vivo, último valor (antigo), sem suporte e aguardando. O valor é considerado antigo depois de 3 s sem dado.

**Detecção e explicação separadas.** As regras (`src/detect/rules.ts`) geram eventos que guardam valores, período e critério. Os dois limites atuais são **regras de demonstração**, não limites do Fiesta 1.5:

- subida de 8 °C em 45 s com o motor aquecido;
- temperatura acima de 105 °C por 10 s.

O mecânico (`src/mechanic/explain.ts`) só explica o que já existe na sessão. É local, sem IA online e sem chave. Ele declara quando a sessão é simulada e não aponta peça.

**Visual.** Garagem de estúdio noturna:

- base em grafite, preto mineral e prata fria; a pintura traz a cor;
- âmbar para atenção e vermelho para alerta, só quando há significado;
- tipografia Inter Tight com números tabulares;
- vidro (expo-blur, borda de luz direcional, tinta da pintura) só sobre o carro, com superfície mais firme para gráfico e conversa.

Os instrumentos próprios são a faixa de rotação, que ganha definição conforme o giro, e o velocímetro em arco. A cena 3D só redesenha quando a câmera se move (`frameloop="demand"`) e não assina a telemetria.

## Em aberto

- Cor real do Fiesta.
- Adaptador OBD: escolher pelo link do anúncio; conferir o tipo de Bluetooth (BLE e iPhone), o protocolo e a documentação.
- Como levar dados reais ao navegador: decisão futura.
- Provedor de IA para o mecânico: opções, custo e funcionamento offline, sempre com a chave fora do app.
- Validação em aparelho físico (3D nativo, blur no Android).
