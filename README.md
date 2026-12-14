# CarMec

Mecânico virtual de bordo para o **Ford New Fiesta 2014 1.5**. Feito em Expo + React Native + TypeScript para Android, iPhone e navegador.

Nesta fase tudo funciona com **dados simulados**: não há banco, servidor nem conta. O simulador alimenta as mesmas telas, alertas e explicações que o adaptador OBD real vai usar depois. O plano completo está em [docs/PLANO-MESTRE.md](docs/PLANO-MESTRE.md) e as decisões em [docs/DECISOES.md](docs/DECISOES.md).

## Como iniciar no Windows (navegador)

```powershell
cd D:\Projetos\CarMec
npm install
npx expo start --web --port 8099
```

Abra `http://localhost:8099`. A porta 8081 costuma estar ocupada por outro projeto nesta máquina; por isso o exemplo usa a 8099.

Na primeira abertura aparecem as boas-vindas e o cadastro. Para começar do zero de novo, use **Ajustes → Apagar meus dados e recomeçar**.

## No celular

```powershell
npx expo start
```

Leia o QR code com o Expo Go (Android) ou com a câmera (iPhone). Ainda **não testado em aparelho físico**; veja "O que foi validado".

## O que o app tem

| Tela | O que faz |
|---|---|
| Abertura | Marca do CarMec enquanto fontes e perfil carregam |
| Boas-vindas | O que o CarMec faz, sobre a garagem 3D |
| Cadastro (5 passos) | Seu nome; marca, modelo, ano, versão, apelido, placa e km; cor com o Fiesta 3D trocando ao vivo; nome e jeito do mecânico; busca simulada de adaptador OBD |
| Garagem | Fiesta 3D na oficina, velocímetro com RPM, estado de cada sistema, computador de bordo, grade de leituras (arrefecimento, carga, bateria, combustível + autonomia, consumo, mistura) e observação do mecânico |
| Sistema | Toque no carro (capô, farol, cabine, traseira) ou numa leitura: gráfico da sessão, eventos e "Perguntar" |
| Mecânico | Toque no personagem ou no cartão: abre o trecho exato que sustenta a observação; "Perguntar sobre este trecho" leva sinal, horários e valores para a conversa |
| Modo condução | Números grandes, um aviso por vez, sem conversa. É sugerido sozinho acima de 20 km/h |
| Telemetria | Todos os 17 sinais com tendência |
| Viagens | Sessão atual (marcada como simulação), computador de bordo, códigos de falha e ocorrências |
| Manutenção | Próximos itens por km e data, diário (com registros de exemplo) e relatório para a oficina |
| Ajustes | Perfil, carro, cor, mecânico, adaptador, créditos e apagar dados |

## Roteiro de demonstração (5 minutos)

1. Abra `http://localhost:8099`. Toque em **Começar** e preencha o cadastro. No passo **Cor**, troque a pintura e veja o carro mudar. No passo **Adaptador**, toque em **Procurar adaptadores** e depois em **Usar simulação por enquanto**.
2. A garagem abre com o motor em marcha lenta (0 km/h, cerca de 840 rpm) e o selo **Simulação**. O mecânico mostra "Coletando leituras".
3. Toque no selo **Simulação** e depois em **Avançar até a ocorrência**. O mecânico diz a faixa de rotação do último minuto.
4. Toque no **mecânico** ou em **Ver leitura**. Abre o gráfico do minuto citado, com a velocidade no mesmo período. Toque em **Perguntar sobre este trecho**.
5. Nos controles, escolha **Estrada** e avance. Aparece a sugestão **Modo condução**; abra e saia com o botão ou com Esc.
6. Escolha **Código de falha P0171** e avance. O estado do carro fica vermelho em Códigos de falha. Pergunte "O que significa P0171?".
7. Escolha **Superaquecimento**, avance e toque no capô. A câmera se aproxima e o gráfico mostra a faixa do aviso.
8. Nos controles, toque em **Derrubar sinal**. O selo muda para **Desconectado** com o horário da última amostra, o velocímetro mostra "sem sinal" e o gráfico ganha a área hachurada.
9. Veja as abas **Telemetria**, **Viagens** e **Manutenção** (toque em **Relatório para a oficina**). Toque no avatar para os **Ajustes**.

Atalho: `http://localhost:8099/?auto=<cenário>` abre direto um cenário. Os nomes são `parado`, `normal`, `estrada`, `ocorrencia`, `combustivel`, `falha`, `bateria`, `sinal` e `sensor`.

## Cenários

| Cenário | O que mostra |
|---|---|
| Parado na garagem | Marcha lenta estável e 0 km/h real |
| Trajeto na cidade | Semáforos, trocas de marcha e consumo variando, em loop |
| Estrada | Rodovia a 100–110 km/h em quinta |
| Superaquecimento | Arrefecimento sobe sem estabilizar e gera dois avisos |
| Reserva de combustível | O nível entra na reserva e a autonomia cai |
| Código de falha P0171 | A mistura (longo prazo) sobe e a central registra P0171 |
| Bateria sem carga | A tensão cai com o motor ligado (alternador) |
| Perda de conexão | Os dados param aos 95 s |
| Sensor indisponível | O carro não informa combustível, carga, fluxo de ar nem óleo |

Os cenários são funções do tempo: o mesmo cenário gera sempre os mesmos valores, e o aviso aparece no mesmo instante.

## Onde mexer

| Quero… | Arquivo |
|---|---|
| Adicionar um sensor | `src/domain/sensors.ts` + emitir em `src/sim/scenarios.ts` |
| Criar um cenário | `src/sim/scenarios.ts` |
| Criar uma regra de alerta | `src/detect/rules.ts` |
| Códigos de falha conhecidos | `src/domain/dtc.ts` |
| Carros e cores do cadastro | `src/domain/catalog.ts` |
| Observação e explicações do mecânico | `src/mechanic/observe.ts`, `src/mechanic/explain.ts` |
| Computador de bordo e estado dos sistemas | `src/mechanic/insights.ts` |
| Perfil, carro e diário (armazenamento local) | `src/store/profile.ts` |
| Garagem, carro e mecânico 3D | `src/scene/` |
| Velocímetro | `src/ui/Speedometer.tsx` |
| Ligar o OBD real | novo provedor ao lado de `src/sim/simulator.ts`, chamando `session.setSupported`, `pushReadings`, `setDtcs` e `tick` |

## O que foi validado

Testado de fato no Chrome do Windows, via automação (agent-browser), em 1440 × 900 e 390 × 844:

- primeira abertura, boas-vindas e os 5 passos do cadastro, com a troca de cor no 3D;
- garagem com o carro parado, toque no mecânico e evidência, conversa sobre o trecho;
- arrefecimento com a câmera aproximando, estrada e modo condução, código P0171;
- perda de conexão, abas Telemetria, Viagens e Manutenção (com relatório).

Prints em [docs/prints/](docs/prints/). O typecheck (`npx tsc --noEmit`) passa sem erros.

**Ainda não testado:**

- iPhone e Android físicos (3D nativo via `expo-gl`; no nativo o modelo usa a versão sem compressão);
- adaptador OBD real (compatibilidade só se comprova com conexão real);
- medição formal de quadros por segundo ao girar o carro. A cena só redesenha quando algo se move, e a telemetria não remonta a cena, mas isso não foi medido.

## Crédito do modelo 3D

This work is based on "2014 Ford Fiesta ST" (https://sketchfab.com/3d-models/2014-ford-fiesta-st-b75493742339401d9f4e557caad7e73d) by 007 (https://sketchfab.com/tangwang920) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).
