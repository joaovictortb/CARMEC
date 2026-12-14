# Plano mestre do CarMec

Objetivo da fase: um app completo e demonstrável de ponta a ponta, todo com dados simulados (sem banco, sem backend, sem conta na nuvem), com a estrutura pronta para trocar o simulador pelo OBD real.

## O que a pesquisa mostrou

Apps de referência (Car Scanner, OBD Fusion, OBDLink, OBD Auto Doctor, inCarDoc, OpenOBD feito em Expo) repetem um núcleo:

1. **Painel ao vivo** com instrumentos escolhidos e modo HUD/condução.
2. **Computador de bordo:** consumo instantâneo e médio (km/l ou L/100 km), distância, tempo, velocidade média e máxima, vários contadores de viagem.
3. **Códigos de falha (DTC)** com descrição em linguagem simples, distinção entre pendente e confirmado, e dados congelados no momento da falha.
4. **Prontidão de monitores** (se o carro passaria numa inspeção de emissões).
5. **Histórico de viagens** com revisão de distância, duração, velocidade e combustível.
6. Diferencial que nenhum deles faz bem, e que é o motivo do CarMec existir: **explicar o que aconteceu com base em evidência**.

Dados do carro do dono: Ford New Fiesta SE 1.5 16V 2014. Tanque de **51 L**, segundo fichas técnicas públicas; o app trata como "ficha técnica, confirmar no manual". O volume de óleo do 1.5 brasileiro não foi confirmado e **não** é exibido como dado.

## Jornada completa

1. **Abertura:** carregamento com a marca e o carro, sem tela branca.
2. **Boas-vindas** (primeira abertura): o que o CarMec faz, em três frases, e o botão Começar.
3. **Cadastro em 5 passos**, com progresso e botão de voltar:
   1. **Você:** nome e como quer ser chamado.
   2. **Seu carro:** marca, modelo, ano e versão (catálogo simulado), apelido, placa (opcional) e quilometragem atual.
   3. **Cor:** o Fiesta 3D girando, com troca de pintura ao vivo (cores de catálogo + ajuste fino).
   4. **Mecânico de bordo:** nome (padrão "Beto"), jeito de explicar (direto ou detalhado) e avisos proativos.
   5. **Adaptador:** busca simulada de adaptadores OBD, com explicação de BLE/iPhone; "Usar simulação por enquanto".
4. **Garagem (home)**, que responde em poucos segundos:
   - de onde vêm os dados;
   - o que o carro informa agora: velocímetro + RPM, arrefecimento, carga, bateria, combustível com autonomia e consumo;
   - o estado de cada sistema: códigos de falha, arrefecimento, elétrica e combustível;
   - a viagem em curso: tempo, distância, velocidade média e consumo médio;
   - a observação do mecânico, com evidência.
5. **Modo condução:** números enormes, um aviso por vez, sem chat. Sugerido automaticamente quando o carro passa de 20 km/h.
6. **Telemetria:** todos os sinais com tendência, incluindo os de mistura e o tempo de motor ligado.
7. **Viagens:** a viagem atual com computador de bordo e as ocorrências; viagens simuladas são sempre marcadas.
8. **Manutenção:** diário com trocas e revisões (registros simulados + adicionar novo), próximos itens por km e data informados pelo dono, e relatório para oficina.
9. **Ajustes:** perfil, carro, cor, mecânico, adaptador e "refazer cadastro".

## Simulador (cenários)

| Cenário | Para demonstrar |
|---|---|
| Parado na garagem | Marcha lenta estável (830–860 rpm), 0 km/h real |
| Trajeto na cidade | Semáforos, trocas de marcha, consumo variando |
| Estrada | 100–110 km/h em 5ª, consumo de estrada |
| Superaquecimento | Arrefecimento sobe sem estabilizar (2 avisos) |
| Reserva de combustível | Nível cai para a reserva; autonomia vira aviso |
| Código de falha | P0171 (mistura pobre) com ajuste de longo prazo subindo |
| Bateria sem carga | Tensão com motor ligado caindo abaixo de 12,6 V |
| Perda de conexão | Dados param; última amostra preservada |
| Sensor indisponível | O carro não informa combustível, carga e óleo |

Todas as regras de alerta, exceto a de código de falha (que é um dado do carro), são **regras de demonstração** e dizem isso na tela.

## Arquitetura (onde cada coisa mora)

Interface atual (desde 2026-12-14): painel escuro do `carmec/index.html` (6 páginas) com o Fiesta 3D e OBD simulado ao vivo.

- `src/app`: rotas do Expo Router, uma por página do dashboard; `_layout.tsx` monta o `Shell`.
- `src/dashboard`: shell (topbar, navegação, toast), logo, primitivas visuais, tema claro/escuro (`theme.ts`), gráfico, store da sessão (`store.ts`) e `useLive` (OBD + avisos).
- `src/store/account.ts`: conta simulada no aparelho (criar conta/entrar, carro escolhido). `src/app/entrar.tsx` e `src/app/escolher-carro.tsx`: telas de acesso fora do menu; `src/app/_layout.tsx` faz o portão.
- `src/dashboard/home`: blocos da página inicial (painel de instrumentos com seletor A/B, telemetria ao vivo, minimapa, cards de manutenção/pneus/saúde/viagem, player). `home/cluster/`: versões A (clássico, mapa dentro do velocímetro) e B (navegação), mapa ao vivo e computador de bordo; `home/geo.ts`: geometria da rota e tiles. `home/SimulatorCard.tsx`: botões para simular condução e problemas (lógica em `src/obd/simulation.ts`).
- `src/obd`: provedor OBD simulado: PIDs (`pids.ts`), modelo físico (`engine.ts`), conexão/DTC/prontidão (`store.ts`), manutenção (`maintenance.ts`), avisos e mecânico (`insights.ts`), perfil do Fiesta (`vehicle.ts`). O provedor real (BLE + ELM327) deve expor a mesma forma de `obdStore`.
- `src/mock/dashboard.ts`: textos e registros iniciais (viagens, playlist; sem leituras do carro).
- `src/mock/route.ts`: trajeto de demonstração do minimapa (geometria OSM simplificada + manobras).
- `assets/carmec`: imagens do HTML de referência (mapa, óleo, capa da música).
- `src/scene`: carro 3D (`CarModel`, `StudioCar` com tom claro/escuro e vista três quartos/de cima; garagem noturna antiga sem uso).
- `src/domain/dtc.ts`: catálogo de códigos de falha.
- `src/legacy`: telas da fase anterior (garagem noturna, cadastro, ajustes), fora das rotas.

## Fora desta fase (decidir depois)

- Conexão Bluetooth real (exige development build).
- IA online para o mecânico (sempre via servidor, sem chave no app).
- Conta e nuvem.
- Persistência de viagens entre aberturas.
- Personagem 3D final do mecânico.
