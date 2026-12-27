# Evidências do M07 · Personalização do Modo Guiado

A [especificação #244](https://github.com/LeonardoBMar/afiliados/issues/244) tem quatro resultados. A integração na staging permite testar o conjunto. A publicação na main e o encerramento da especificação exigem verificações próprias.

## Entregas integradas

Os PRs registram a revisão, o alcance dos testes e as limitações de cada entrega. Os tempos são de execuções integrais locais distintas. A árvore do último commit de cada PR foi comparada com a do respectivo merge.

| Ticket                                                        | PR                                                         | Commit validado | CI local | Evidência                                         |
| ------------------------------------------------------------- | ---------------------------------------------------------- | --------------- | -------- | ------------------------------------------------- |
| [GUI01](https://github.com/LeonardoBMar/afiliados/issues/245) | [#257](https://github.com/LeonardoBMar/afiliados/pull/257) | `ddacddce266d`  | 510 s    | Contratos dos seis perfis                         |
| [GUI02](https://github.com/LeonardoBMar/afiliados/issues/246) | [#258](https://github.com/LeonardoBMar/afiliados/pull/258) | `0f373db72b9b`  | 450 s    | Finalidade, orçamento e respostas sem jogo        |
| [GUI03](https://github.com/LeonardoBMar/afiliados/issues/247) | [#259](https://github.com/LeonardoBMar/afiliados/pull/259) | `adec495d0067`  | 509 s    | Entrada da Home, URL e HTML inicial               |
| [GUI04](https://github.com/LeonardoBMar/afiliados/issues/248) | [#260](https://github.com/LeonardoBMar/afiliados/pull/260) | `95b46f323d08`  | 392 s    | Medições e comparação por protocolo               |
| [GUI05](https://github.com/LeonardoBMar/afiliados/issues/249) | [#261](https://github.com/LeonardoBMar/afiliados/pull/261) | `e44f64ad4526`  | 521 s    | Origem, revisão e FPS atuais                      |
| [GUI06](https://github.com/LeonardoBMar/afiliados/issues/250) | [#262](https://github.com/LeonardoBMar/afiliados/pull/262) | `81bd05e74445`  | 471 s    | Importação em uma edição versionada               |
| [GUI07](https://github.com/LeonardoBMar/afiliados/issues/251) | [#263](https://github.com/LeonardoBMar/afiliados/pull/263) | `9852c21f52a6`  | 496 s    | Personalização direta e desfazer                  |
| [GUI08](https://github.com/LeonardoBMar/afiliados/issues/252) | [#264](https://github.com/LeonardoBMar/afiliados/pull/264) | `b3a2c03bf37c`  | 593 s    | Seleção da torre da consulta na Busca             |
| [GUI09](https://github.com/LeonardoBMar/afiliados/issues/253) | [#265](https://github.com/LeonardoBMar/afiliados/pull/265) | `19fdedd8a1c3`  | 435 s    | Confirmação única, impacto e revisão entre abas   |
| [GUI10](https://github.com/LeonardoBMar/afiliados/issues/254) | [#266](https://github.com/LeonardoBMar/afiliados/pull/266) | `b99cd4b9d030`  | 539 s    | Recuperação e expiração sem renovar o prazo       |
| [GUI11](https://github.com/LeonardoBMar/afiliados/issues/255) | [#267](https://github.com/LeonardoBMar/afiliados/pull/267) | `7b2977c0c15c`  | 488 s    | Métricas por tentativa e reconferência da seleção |

## Cobertura reutilizada

- **M07.1 · E2E-01 e E2E-02.** A [entrada pela Home](../e2e-dev/integracao-modo-guiado.e2e.ts) cobre CS2 em fluidez, Valorant em qualidade e os dois usos sem jogo. As [consultas](../src/features/recommendations/queries.test.ts) cruzam jogos e prioridades. A [leitura sem JavaScript](../e2e-dev/seo-modo-guiado.e2e.ts) verifica a ausência de jogo, resolução, prioridade e FPS no HTML inicial e nos dois perfis de estudo. O [tratamento de falhas](../e2e-dev/recuperacao-modo-guiado.e2e.ts) diferencia indisponibilidade e erro técnico.
- **M07.2 · Evidência.** A [validação de medições](../src/features/catalog/availability.test.ts) verifica revisão, publicação, protocolo e fonte. As [evidências no Guiado](../e2e-dev/evidencias-modo-guiado.e2e.ts) incluem toque a 320 px e navegação por teclado. A [Bancada](../e2e-dev/bancada.e2e.ts) distingue a recomendação de origem da composição atual e verifica a restauração. O PR #260 registra uma falha inicial de tempo limite. O resultado da tabela é da repetição integral.
- **M07.3 · E2E-06 e E2E-08.** A [personalização](../e2e-dev/personalizar-modo-guiado.e2e.ts) cobre importação, preservação de periféricos, retorno da Busca, cancelamento, confirmação, anúncio em região de status, foco na linha, desfazer e alteração concorrente. GUI12 acrescenta Axe ao diálogo de conflito e verifica o anúncio na troca já existente.
- **M07.4 · E2E-10.** [Histórico](../e2e-dev/sessao-modo-guiado.e2e.ts), [métricas](../e2e-dev/metricas-modo-guiado.e2e.ts) e [saída simulada](../e2e-dev/saida-modo-guiado.e2e.ts) cobrem erro tardio, restauração, preço, estoque, promoção, falha de rede e 24 horas. O [ADR 0005](adr/0005-reconferir-as-ofertas-selecionadas.md) define a reconferência da torre inteira e o [ADR 0006](adr/0006-recuperacao-da-consulta-guiada.md) descreve o ciclo da tentativa.

O [inventário](ci-smoke.md) preserva os 51 casos essenciais e as 32 [chaves obrigatórias](../scripts/check-journeys.mjs). O filtro de Guiado já alcança os arquivos terminados em `modo-guiado.e2e.ts`. O [mapa de impacto](../scripts/ci-impact.mjs) passa a selecionar personalização e sessão também quando só a Busca local muda. O [teste do filtro](../scripts/ci-impact.test.mjs) falhou antes da inclusão.

## QA e limites

As [capturas do GUI12](design-references/qa/gui12/) registram as telas 2, 6 e 3 em Obsidian e Alabaster. Os nomes indicam a largura nominal de 1.440 ou 320 px. No Chrome com barra de rolagem, a área útil foi de 1.425 ou 305 px. As três capturas estreitas em Alabaster foram feitas em Chromium com 320 px úteis, toque emulado e movimento reduzido. Nessas três telas, não houve transbordamento horizontal nem violações detectadas pelo Axe, excluído o portal do Next. Nos arquivos de zoom, 200 e 400 indicam porcentagens.

- [Guiado](design-references/README.md) · A composição mantém o formulário e a recomendação lado a lado na tela ampla. A finalidade vem antes do jogo para permitir os dois perfis de estudo. No celular, as perguntas precedem o resultado.
- [Busca](busca.md) · O campo, os filtros e a grade seguem a tela 6. A faixa contextual identifica a peça da recomendação. A lista mostra os processadores da simulação em vez dos produtos ilustrativos do protótipo.
- [Bancada](bancada.md) · A montagem abre na linha do Ryzen 5 5600. A composição ampla mantém a tabela e o resumo. No celular, os grupos são empilhados. O aviso de importação permite desfazer. O diálogo de confirmação nas capturas de zoom usa outro cenário, o conflito AM5 e AM4 do Processador B, cancelado sem gravar.

Na revisão independente em Chrome, Tab, Shift+Tab, Espaço, Enter e Escape funcionaram nos dois temas. Não houve rolagem horizontal. A Bancada ocupa mais largura que o protótipo para acomodar os grupos e ações da montagem. A sessão já tinha uma montagem. Após restaurar a recomendação, a troca reduziu o subtotal de R$ 4.420,00 para R$ 4.049,00. Cancelar recuperou o foco e desfazer restaurou o Processador A. Após duplo clique e recarga, havia apenas um Ryzen. Na recarga, nenhuma das 38 respostas falhou e não houve erro no console. A importação com montagem vazia é coberta pela automação.

A verificação do anúncio confirma o texto na região de status acessível. Não houve teste de áudio com leitor de tela nem uso de celular físico.

Em Chromium isolado, com toque emulado e movimento reduzido a 320 × 720, CS2 em qualidade e Valorant em fluidez exibiram o perfil em 1080p e o resumo de métricas. O Axe não apontou violações nesses dois estados em Obsidian, excluído o portal do Next. O diálogo de troca também passou pela verificação automatizada.

Em uma janela de 1.280 × 960, o zoom nativo do Chromium produziu áreas de 640 × 480 a 200% e 320 × 240 a 400%. Nos dois temas, o controle de troca do processador e a confirmação receberam foco, sem transbordamento horizontal. O centro de cada alvo permaneceu acessível ao ponteiro após rolagem. Escape voltou à escolha e cancelar retornou ao controle original. A primeira automação enviou Enter antes de conferir se a ação estava habilitada e expirou. O percurso passou aguardando a habilitação.

## Integração

A execução `f3acf4ae-5313-4825-9213-c2cec1757fa3` da base `8c3dba1` registrou os cinco caminhos no relatório, 41 testes públicos e 305 de desenvolvimento. O [isolamento público](../e2e/modo-guiado.e2e.ts) exige 404 na página, APIs e destino simulado. A [Busca](../e2e/busca.e2e.ts) também fica fora do build público. As condições e a saída são simulações.

O PR de GUI12 deve registrar sua própria revisão e execução integral, com o mesmo identificador nas medições e em `build/playwright-dev/jornadas.md`. Na publicação do lote, conferir os cinco jobs e o relatório remoto. Revisar o aceite de #244 separadamente após os doze tickets chegarem à main.
