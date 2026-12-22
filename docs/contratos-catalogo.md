# Cenários do catálogo e evidências de jornada

Em [CAT07](https://github.com/LeonardoBMar/afiliados/issues/100), a [matriz do roadmap](roadmap.md#jornadas-de-ponta-a-ponta) identifica os percursos já executáveis. Os códigos locais do Guiado, como E01 e E11, continuam identificando os testes originais.

## Reproduzir uma leitura

O [contrato de recomendações](../src/features/recommendations/source.contract.ts) recebe uma função que prepara uma fonte isolada por estado. A consulta usa CS2, fluidez, 1080p e teto de R$ 4.500. A [ligação com a simulação](../src/server/catalog/recommendation-contract.test.ts) escolhe o cenário na fonte de desenvolvimento. A fonte cria cópias independentes e usa o instante de referência de 13/12/2026 às 15h UTC. A reconferência usa o [relógio do cenário](../src/mocks/catalog-clock.ts) para avançar até o vencimento.

Em M11, passe ao mesmo contrato uma função que prepare registros equivalentes de teste e devolva a leitura da DAL e o relógio controlado. Preserve os IDs, as quantidades, os vendedores, os preços e os prazos dos casos. Deixe os seletores de URL, os atrasos e a apresentação visual nos adaptadores de desenvolvimento.

```sh
npm test -- src/server/catalog/recommendation-contract.test.ts -t "out-of-stock"
npm test -- src/server/catalog src/features/catalog src/mocks src/features/recommendations --sequence.shuffle --sequence.seed=100
```

Troque a semente para variar a ordem. Cada caso prepara seus dados antes da consulta.

| Caso                                           | Evidência                                                                                                                                                                                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vazio, falta de estoque, vencimento e retirada | O [contrato](../src/features/recommendations/source.contract.ts) distingue `empty`, `out-of-stock`, `expired` e `withdrawn`. A [recuperação do Guiado](../e2e-dev/recuperacao-modo-guiado.e2e.ts) inclui `torre-a-sem-estoque`.         |
| Falha, recuperação e lentidão                  | [Fonte de desenvolvimento](../src/server/catalog/development-source.test.ts) e [recuperação](../e2e-dev/recuperacao-modo-guiado.e2e.ts) verificam falha de leitura, resposta inválida, repetição e prazo.                               |
| Imagem ausente e espera                        | [Vitrine](../e2e-dev/showcase-results.e2e.ts) e [Radar](../e2e-dev/radar.e2e.ts) usam `missing-image` e `slow-response`.                                                                                                                |
| Variantes e arquivamento                       | [Disponibilidade](../src/features/catalog/availability.test.ts) distingue SSDs de 1 e 2 TB. O [recorte da seleção](../src/features/catalog/slices.test.ts) recupera o SSD arquivado pela revisão antiga e o exclui do perfil atual.     |
| Vendedores e anúncios equivalentes             | [Seleção de ofertas](../src/features/catalog/offer-selection.test.ts) consolida anúncios após o recorte. O estado `sellers` do contrato usa `comparacao-ofertas` para conferir dois módulos, venda direta, parceiro e ausência de URLs. |
| Preço e validade                               | [Elegibilidade](../src/features/catalog/offer-eligibility.test.ts) cobre as 24 horas e os limites antecipados. O contrato verifica o novo mínimo de R$ 4.530 e a recuperação dos R$ 4.420 originais.                                    |

## Relatório por jornada

Execute `npm run test:e2e:dev` para a suíte completa ou acrescente `-- --grep E2E-10` para repetir um ID. O [relatório](../scripts/journey-report.ts) grava `jornadas.md` no diretório de saída, por padrão `build/playwright-dev`. Cada ID reúne os títulos com rota, cenário e resultado. O CI registra o Markdown no log e no resumo da execução e confere a aprovação de cada [caso obrigatório](../scripts/check-journeys.mjs) da mesma execução, incluindo os três IDs abaixo, E2E-03 da Busca e E2E-11 e E2E-12 da [Minha Build](minha-build.md).

| ID     | Percurso já disponível                                                                                                                                                                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2E-01 | [Home → Guiado](../e2e-dev/integracao-modo-guiado.e2e.ts) com CS2 e Valorant. A [consulta](../e2e-dev/consulta-modo-guiado.e2e.ts) verifica o teto exato, a recarga e um centavo abaixo.                                                                                                                            |
| E2E-09 | [Radar](../e2e-dev/radar.e2e.ts) em `/design-system/radar?cenario=price-change`. Afiliação antes do clique e nova escolha após a troca de oferta.                                                                                                                                                                   |
| E2E-10 | [Saída do Guiado](../e2e-dev/saida-modo-guiado.e2e.ts) em `/modo-guiado` com `guiadoCenario=offer-expires-on-exit`. A saída antiga desaparece e faltam R$ 30 para o novo total. A [recuperação](../e2e-dev/sessao-modo-guiado.e2e.ts) e as [métricas](../e2e-dev/metricas-modo-guiado.e2e.ts) usam o mesmo cenário. |

Os testes de saída e do Radar [bloqueiam e contabilizam pedidos externos](../e2e-dev/local-commerce.ts), inclusive na nova aba. A compra permanece simulada. Para produção, execute `npm run build` e `npm run test:e2e`. O [teste do build](../e2e/public-build.e2e.ts) procura [marcadores](../e2e/demo-markers.ts) no HTML, nas respostas pré-renderizadas e nos scripts públicos. [Vitrine](../e2e/showcase-filters.e2e.ts), [Radar](../e2e/radar.e2e.ts) e [Guiado](../e2e/modo-guiado.e2e.ts) verificam a indisponibilidade dos controles e destinos de demonstração.

Em caso de falha, o relatório lista os arquivos disponíveis em cada tentativa. A [configuração comum](../playwright.shared.ts) descarta capturas e rastros dos sucessos. O [CI](../.github/workflows/ci.yml) mantém somente `test-failed-*.png` e `trace.zip` por três dias. Baixe o artefato da suíte que falhou e abra o rastro com `npx playwright show-trace caminho/trace.zip`. Uma falha antes de criar a página pode não gerar captura.
