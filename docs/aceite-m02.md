# Evidências para o aceite do M02

A [especificação #93](https://github.com/LeonardoBMar/afiliados/issues/93) prevê uma revisão separada após as oito entregas. Cada linha aponta para o PR e a execução de CI da entrega ou para o ticket em andamento.

| Critério | Entrega                                                                                                                                | Resultado verificado                                                                                                                                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M02.1    | [CAT01](https://github.com/LeonardoBMar/afiliados/pull/102) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50151961994) | SSDs de 1 e 2 TB têm IDs distintos. O [recorte por revisão](../src/features/catalog/slices.test.ts) recupera a referência arquivada sem recolocá-la no perfil atual.                                                                                         |
| M02.1    | [CAT02](https://github.com/LeonardoBMar/afiliados/pull/103) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50173287583) | Os [testes de especificações](../src/features/catalog/specifications.test.ts) distinguem quatro estados. Dois kits de 2 × 8 GB usam quatro slots e somam 32 GB.                                                                                              |
| M02.2    | [CAT03](https://github.com/LeonardoBMar/afiliados/pull/104) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50195347117) | A venda direta e um parceiro da mesma plataforma contam como uma loja.                                                                                                                                                                                       |
| M02.2    | [CAT04](https://github.com/LeonardoBMar/afiliados/pull/105) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50198511821) | A [seleção](../src/features/catalog/offer-selection.test.ts) consolida anúncios equivalentes e preserva a escolha explícita. A [elegibilidade](../src/features/catalog/offer-eligibility.test.ts) exclui suspensões e benefícios condicionais do PIX padrão. |
| M02.3    | [CAT05](https://github.com/LeonardoBMar/afiliados/pull/106) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50287352806) | O [teste entre jornadas](../src/features/guided-setup/catalog-journey.test.ts) confere a GPU `video-b` por R$ 720,00 na vitrine, no Guiado e no Radar sob as mesmas condições de revisão, instante, quantidade e vendedores.                                 |
| M02.3    | [CAT06](https://github.com/LeonardoBMar/afiliados/pull/107) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50293330656) | A [medição por perfil](medicao-catalogo.md) preserva a Torre B, revisão 1, por R$ 4.620,00 com teto de R$ 5.000,00 em CS2, fluidez e 1080p.                                                                                                                  |
| M02.4    | [CAT07](https://github.com/LeonardoBMar/afiliados/pull/108) · [CI](https://github.com/LeonardoBMar/afiliados/actions/runs/50298329756) | Os [cenários independentes e o relatório](contratos-catalogo.md) cobrem as simulações. O [CI da main](https://github.com/LeonardoBMar/afiliados/actions/runs/50299887612) confirmou o isolamento público e os sete testes identificados nas três jornadas.   |
| M02.4    | [CAT08](https://github.com/LeonardoBMar/afiliados/issues/101)                                                                          | Propriedades, mutação e regressão integrada descritas abaixo.                                                                                                                                                                                                |

## Propriedades e mutação

Execute `npm test -- src/features/catalog/offer-eligibility.test.ts src/features/catalog/offer-properties.test.ts`. O [gerador](../src/features/catalog/offer-properties.test.ts) usa a semente 101 e o relógio de 13/12/2026 às 15h UTC. São 256 grupos de seis anúncios. Cada grupo é verificado na ordem original e inversa, com e sem inversão dos indicadores de comissão. As 1.024 configurações cobrem quantidades de uma e duas unidades. A expectativa usa estados de elegibilidade declarados e compara candidatos aos pares por preço, observação mais recente e ID.

Em caso de falha, o teste percorre os subconjuntos em ordem crescente de tamanho e informa a semente, o índice do grupo, o instante e um contraexemplo com o menor número de anúncios daquele grupo.

Para repetir o experimento, extraia `src`, `tsconfig.json` e `vitest.config.mts` do commit de CAT08 com `git archive` em um diretório novo sob `build/`. Dentro dele, execute `../../node_modules/.bin/vitest run src/features/catalog/offer-eligibility.test.ts src/features/catalog/offer-properties.test.ts` antes e depois de trocar `return now >= limit;` por `return now > limit;` apenas na cópia de `src/features/catalog/availability.ts`. No PowerShell, use o executável `vitest.cmd`.

O controle passou nos 25 testes. A alteração provocou 17 falhas, incluindo o teste gerado e o caso existente de vencimento em 24 horas. O grupo 0 foi reduzido a `listing-1`, uma unidade de memória por R$ 550,02 observada em 12/12/2026 às 15h UTC. A alteração aceitou a oferta exatamente 24 horas depois. O teste parametrizado já protege esse limite. A cópia foi descartada antes da regressão no código original.

## Repetição da medição

Em 18/12/2026, `npm run measure:catalog` repetiu o [protocolo de CAT06](medicao-catalogo.md) no Ryzen 7 5700X com Node.js 24.20.0. Após 20 aquecimentos por modalidade, as 100 consultas de cada modalidade tiveram zero erros. O p95 foi de 7,861 ms com 200 modelos e 1.000 ofertas e de 0,680 ms com 10 modelos e 50 ofertas. A medição em memória exclui geração e cópia inicial. Uma execução isolada não comprova regressão nem capacidade de produção.

## QA independente de CAT08

No Chrome local em desenvolvimento, com o código da aplicação de `e9e6492`, o revisor verificou o tema padrão em janela de 1.920 px e emulação de 320 px. Usou Enter, Espaço, Tab e Shift+Tab.

- E2E-01. Vitrine Equilibrada e Guiado indicaram a Torre B por R$ 4.620,00 e 140 FPS simulados nas condições de CAT06. Guiado e Radar exibiram a GPU B por R$ 720,00.
- E2E-09. O Quartz G8 com afiliação explícita passou de R$ 1.699,90 na Orbital para R$ 1.799,90 na Pulso. A interface retirou o destaque e exigiu nova escolha.
- E2E-10. Com o SSD vencido, a saída anterior desapareceu. O foco foi para “Orçamento insuficiente”. O total de R$ 4.530,00 excedeu o teto em R$ 30,00.
- Comparação. Ao escolher duas memórias do Parceiro D por R$ 580,00 em vez de R$ 560,00, a interface manteve o mínimo de R$ 4.420,00 e pediu confirmação de R$ 4.440,00.

Os três últimos cenários não apresentaram transbordamento horizontal na emulação. A primeira captura registrou uma requisição falha sem causa identificada. Na repetição de E2E-09 e E2E-10, as 74 requisições terminaram sem falhas e o console ficou sem avisos ou erros. Esta rodada manual não cobriu Valorant, segundo tema, zoom nativo, movimento reduzido, leitor de tela ou o instante exato de 24 horas. O experimento automatizado cobre esse instante.

## Regressão integrada e pendências

- `npm run check` e `npm run security:check` passaram. O Vitest aprovou 746 testes em 68 arquivos no código original.
- `npm run build` e `npm run test:e2e` passaram com 38 testes de produção, incluindo isolamento das simulações.
- Para reproduzir os 123 testes de desenvolvimento, execute `npm run test:e2e:dev -- --workers=4`. Nesta rodada, `npx playwright test --config build/qa101.config.ts --output=build/cat08-dev --workers=4` reutilizou o servidor do QA na porta 3501 com configuração temporária. O relatório de CAT07 registrou sete sucessos, três em E2E-01, um em E2E-09 e três em E2E-10.

Falta vincular o PR de CAT08 e o CI do último commit no ticket #101. Após a integração, revisar o aceite de #93 separadamente. A repetição dos contratos com a DAL permanece em M11.
