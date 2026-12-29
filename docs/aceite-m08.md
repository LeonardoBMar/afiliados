# Aceite de PCs montados no M08

A [especificação #271](https://github.com/LeonardoBMar/afiliados/issues/271) separa integração na staging, publicação na main e encerramento. [PCM12](https://github.com/LeonardoBMar/afiliados/issues/283) verifica as entregas abaixo. Cada tempo corresponde ao CI local integral do respectivo PR.

| Ticket                                                        | PR                                                         | Commit validado | CI local | Evidência                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------- | --------------- | -------- | --------------------------------------------------- |
| [PCM01](https://github.com/LeonardoBMar/afiliados/issues/272) | [#285](https://github.com/LeonardoBMar/afiliados/pull/285) | `f9bdb0fb083c`  | 474 s    | Composição, revisão e prontidão por oferta          |
| [PCM02](https://github.com/LeonardoBMar/afiliados/issues/273) | [#286](https://github.com/LeonardoBMar/afiliados/pull/286) | `804cc308c5b3`  | 514 s    | Preço próprio e vendedores alternativos             |
| [PCM03](https://github.com/LeonardoBMar/afiliados/issues/274) | [#287](https://github.com/LeonardoBMar/afiliados/pull/287) | `e7cc66a64662`  | 523 s    | Detalhe, garantia, variante e aceite parcial        |
| [PCM04](https://github.com/LeonardoBMar/afiliados/issues/275) | [#288](https://github.com/LeonardoBMar/afiliados/pull/288) | `ca0ecea0c055`  | 532 s    | Filtros por oferta, recarga e histórico             |
| [PCM05](https://github.com/LeonardoBMar/afiliados/issues/276) | [#289](https://github.com/LeonardoBMar/afiliados/pull/289) | `570ed0073a09`  | 618 s    | Categoria removível na Busca, contagem e retorno    |
| [PCM06](https://github.com/LeonardoBMar/afiliados/issues/277) | [#290](https://github.com/LeonardoBMar/afiliados/pull/290) | `e1b23e6f4599`  | 598 s    | Comparação de até quatro PCs e substituição         |
| [PCM07](https://github.com/LeonardoBMar/afiliados/issues/278) | [#291](https://github.com/LeonardoBMar/afiliados/pull/291) | `8f434234644c`  | 494 s    | Seis perfis, teto e falhas por modalidade           |
| [PCM08](https://github.com/LeonardoBMar/afiliados/issues/279) | [#292](https://github.com/LeonardoBMar/afiliados/pull/292) | `7207ad460b59`  | 609 s    | Escolha, orçamento insuficiente e recuperação       |
| [PCM09](https://github.com/LeonardoBMar/afiliados/issues/280) | [#293](https://github.com/LeonardoBMar/afiliados/pull/293) | `07307e5b67fd`  | 537 s    | Comparação na mesma tentativa e preço incompleto    |
| [PCM10](https://github.com/LeonardoBMar/afiliados/issues/281) | [#294](https://github.com/LeonardoBMar/afiliados/pull/294) | `2a27376d33f5`  | 439 s    | Prévia, cancelamento, confirmação e desfazer        |
| [PCM11](https://github.com/LeonardoBMar/afiliados/issues/282) | [#295](https://github.com/LeonardoBMar/afiliados/pull/295) | `1e52188c983b`  | 534 s    | Reconferência integral e deduplicação por tentativa |

## Matriz integrada

- **M08.1** — O [catálogo](../src/features/catalog/desktop-independence.test.ts) distingue o conjunto das peças. A ficha e as condições determinam montagem parcial, sistema ausente e prontidão. Em [Produto](../e2e-dev/produto.e2e.ts), trocar de vendedor exige novo aceite da instalação e mudar a revisão bloqueia a compra anterior.
- **M08.2** — A [Busca](../e2e-dev/busca.e2e.ts) usa a categoria removível em `/busca?categoria=computador`, conforme [#284](https://github.com/LeonardoBMar/afiliados/pull/284). Acesso direto, filtros, comparação e retorno pelo histórico reutilizam a mesma pesquisa. A perda de estoque na comparação foi simulada em teste unitário.
- **M08.3** — A [matriz de decisão](../src/features/recommendations/modality-decision.test.ts) e a [avaliação do PC](../src/features/recommendations/modality-desktop.test.ts) cobrem os dois perfis sem jogo e os quatro de jogos, falhas parciais, preferência e prontidão. No [E2E-07](../e2e-dev/saida-modo-guiado.e2e.ts), R$ 4.490 e R$ 4.220 produzem diferença de R$ 270. A troca de loja reduz a diferença a R$ 260 na mesma tentativa. Sem total completo, a diferença desaparece.
- **M08.4** — A [personalização](../e2e-dev/personalizar-modo-guiado.e2e.ts) apresenta oito linhas e duas pendências antes de gravar, permite cancelar e desfazer. [Composição variável ou modelo desconhecido](../src/features/catalog/desktop-composition.test.ts) não autoriza conversão exata. A [reconferência](../src/features/guided-setup/reconfirmation/desktop.server.test.ts) vincula a saída à oferta, tentativa e revisão. As [métricas](../e2e-dev/metricas-modo-guiado.e2e.ts) separam modalidades e deduplicam a intenção geral. Não há venda real.

### Independência nas duas direções

Os dois testes partem de instâncias novas da mesma composição Atlas G. Retirar a única oferta da fonte deixa a torre por peças indisponível, mantendo o PC a R$ 4.750 e sua saída confirmada. No sentido inverso, avançar apenas a revisão e suas referências, mantendo o mesmo PIX, bloqueia a saída por mudança de variante. A lista de ofertas e o resultado da avaliação por peças permanecem idênticos. A [comparação de saída](../src/features/catalog/desktop-exit.test.ts) também distingue alteração de licença com aumento de preço.

### Entrada pela ficha do PC

A ficha permite comparar peças novas com o PC do vendedor escolhido. O Atlas G da Orbital a R$ 4.490 apresenta subtotal de R$ 4.459,01 e duas pendências. Trocar para a Loja A descarta a comparação. Na nova prévia o conjunto custa R$ 4.750. Cancelar devolve o foco sem editar. Confirmar importa oito componentes e preserva a ausência de perfil e teto. A variante Flex informa que a composição é variável e mantém as duas ações indisponíveis. O mesmo diálogo atende a ficha e o Guiado.

## QA e limites

A Busca mantém grade e filtros compartilhados e identifica a compra integral no cartão. A comparação entre modalidades e a prévia de importação acrescentam ao Guiado informações exigidas pelo contrato, sem tela própria no Stitch.

A amostra independente no Chrome em `b27e617` usou as [referências Stitch 2 e 6](design-references/README.md) nos dois temas. Na Busca, voltar do Atlas G restaurou categoria, cartão e foco em 320 e 1920 px. No Guiado, Espaço e Enter alternaram as opções com foco nos títulos em 320 e 1366 px. Cancelar e Escape devolveram o foco ao acionador e preservaram a montagem. A confirmação foi exercitada em E2E isolado.

No Chromium com movimento reduzido e toque emulado, o Axe não encontrou violações na área principal da categoria e da comparação em 320 e 1366 px nos dois temas. O zoom nativo de 200% e 400% sobre 1280 × 960 produziu 640 × 480 e 320 × 240, sem rolagem horizontal. O cartão maior que a janela exigiu rolagem vertical. O centro permaneceu acessível e Enter abriu o detalhe. As capturas locais ficam em `build/` do PCM12 e as do detalhe e da saída em `build/qa-295-pcm11/` do checkout principal. Foco, descrições e regiões de anúncio foram verificados sem leitor de tela real ou toque físico. O aviso de React sobre `use()` durante a personalização também ocorreu antes de PCM11 em `f290a57`. A causa segue pendente.

## Integração e publicação

A base `b27e617` reproduz a árvore de PCM11. Na execução `07b0baa0-1638-4f0e-8f99-18855a69f949` passaram 41 casos públicos e 322 de desenvolvimento. Os testes públicos de [Busca](../e2e/busca.e2e.ts), [Produto](../e2e/produto.e2e.ts) e [Guiado](../e2e/modo-guiado.e2e.ts) exigem isolamento das páginas, APIs e saídas simuladas. O [inventário de riscos](ci-smoke.md) mantém as 33 chaves nos 52 casos essenciais.

Registrar em #283 o SHA, o resultado de `local-full` e o relatório `build/playwright-dev/jornadas.md` da mesma execução. Para o lote, conferir os cinco jobs e o relatório remoto. Avaliar o encerramento de #271 separadamente após os doze tickets na main.
