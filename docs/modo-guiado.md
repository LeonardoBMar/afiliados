# KuroTech BR — Modo Guiado

**Especificação consolidada em 14 de dezembro de 2026.** As sete rodadas aprovadas reúnem 156 decisões. Este documento detalha o [MVP](mvp.md), a integração com a [Home](home.md) e os termos do [glossário](../GLOSSARY.md). Os critérios abaixo descrevem o comportamento esperado para o aceite de cada entrega.

| Rodada | Decisões | Onde consultar                                                                                                                                                                                    |
| ------ | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      |        8 | [Experiência principal](#experiência-principal) e [entradas](#entradas-e-revisão)                                                                                                                 |
| 2      |       20 | [Composição visual e responsividade](#composição-visual-e-responsividade)                                                                                                                         |
| 3      |       24 | [Comportamento dos controles](#comportamento-dos-controles)                                                                                                                                       |
| 4      |       33 | [Seleção e apresentação da recomendação](#seleção-e-apresentação-da-recomendação)                                                                                                                 |
| 5      |       12 | [Comparação de ofertas e saída para lojas](#comparação-de-ofertas-e-saída-para-lojas)                                                                                                             |
| 6      |       27 | [Histórico](#histórico-e-persistência), [recuperação](#espera-e-recuperação-de-erros) e [métricas](#tentativas-e-métricas)                                                                        |
| 7      |       32 | [SEO](#seo-e-compartilhamento), [arquitetura](#arquitetura-e-desempenho), [acessibilidade](#acessibilidade), [testes e QA](#testes-e-qa-visual) e [plano das 16 entregas](#plano-das-16-entregas) |

## Experiência principal

Para a evolução após o Marco A, consultar as 63 decisões de [personalização e desempenho](personalizacao-e-desempenho.md) e o [ADR 0009](adr/0009-separar-medicoes-de-desempenho-da-recomendacao.md). Distinguir a recomendação original da composição editada na Bancada.

O percurso inicial e os critérios MG01–MG16 abaixo descrevem jogos por peças. No piloto integrado, aplicar o [contrato de perfis de uso e PCs montados](pcs-montados.md) para finalidade, modalidades, cobertura e reconferência. A jornada é anônima.

Perguntar “Para que você vai usar o PC?”. Em Jogar, usar CS2 ou Valorant em 1080p e a prioridade gráfica. Em Estudar e trabalhar, perguntar sobre uso cotidiano ou multitarefa, sem campos de jogo nem FPS. Aceitar teto positivo e preferência de compra. Em Comparar, manter uma tentativa, uma recomendação principal e uma alternativa comercial quando elegível.

Usar uma tela única. No desktop, as escolhas ocupam cinco das doze colunas e o resultado ocupa sete. No celular, o resultado vem depois do formulário. As perguntas numeradas ficam disponíveis para edição em qualquer ordem, sem navegação obrigatória entre etapas.

### Marcos de aceite

A e B identificam etapas locais do Guiado. No [roadmap integrado](roadmap.md), M01 e M02 consolidam os contratos, M07 e M08 ampliam os fluxos, M10 valida a experiência completa simulada e M11 e M12 cobrem homologação e ativação comercial. Os testes MG01–MG16 permanecem referências do primeiro percurso. Aplicar os rótulos e perfis integrados ao evoluí-los.

**Marco A — Front-end validado.** As 16 entregas cobrem o percurso da Home até uma saída simulada, incluindo recuperação, métricas simuladas, acessibilidade e QA integrado nos dois temas. Durante essa fase, disponibilizar `/modo-guiado` por `page.dev.tsx` e identificar os dados de demonstração. O build público mantém a rota indisponível (404), sem acessos na navegação, entrada no sitemap, ofertas fictícias, métricas de exemplo ou encaminhamentos reais do Guiado.

**Marco B — Ativação comercial.** Antes de abrir o piloto, verificar todas as condições a seguir.

- Integrar Supabase e Drizzle pela DAL. Repetir os testes de contrato com a DAL e um banco de teste, incluindo autorização e isolamento das operações protegidas.
- Confirmar uma configuração por peças completa, revisada e disponível em cada um dos seis perfis. Validar as ofertas reais e os destinos comerciais de cada item.
- Validar as jornadas sem jogo, a comparação por modalidade e o [aceite de PCs montados](pcs-montados.md). Confirmar a persistência e a deduplicação das métricas, a retenção dos dados e a atualização do aviso de privacidade.
- Configurar a origem oficial, ativar os acessos da Home, os metadados e o sitemap. Verificar os filtros sem recarregar a Home e a exclusão de resultados individuais do índice.
- Medir o build de produção e concluir o QA da operação comercial, incluindo alteração de preço entre consulta e saída.

O Marco A permite continuar a estratégia Frontend First na Bancada, na busca e nos periféricos. Os acessos a esses destinos dependem da disponibilidade de cada um. Contas de visitantes, compartilhamento da montagem, troca manual de peças no Guiado, checkout interno e integrações automáticas com lojas ficam fora destas entregas.

## Entradas e revisão

| Acesso                                                                  | Escolhas iniciais                                                                         |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Acesso direto a `/modo-guiado`, cabeçalho ou “Encontrar meu PC” na Home | Finalidade e orçamento em aberto. Começar em Comparar. Só exibir 1080p ao escolher Jogar. |
| “Encontrar a melhor opção para mim” na vitrine                          | Trazer a finalidade, o perfil e o teto confirmado, se houver. Começar em Comparar.        |
| Busca por jogo, quando disponível                                       | Jogar e o jogo pesquisado.                                                                |
| Minha Build vazia, quando disponível                                    | Começar do zero.                                                                          |

A [Home integrada](home.md) usa “Encontrar meu PC” no card do Guiado e “Encontrar a melhor opção para mim” junto à vitrine. São as entradas direta e contextual que a demonstração inicial chama de “Montar meu PC” e “Revisar”. Preservar a intenção desses testes ao atualizar os rótulos.

Ao abrir o Guiado pela vitrine, transmitir explicitamente o perfil de uso. Para Jogar, incluir jogo e prioridade, inclusive os padrões omitidos da URL da Home. Para Estudar e trabalhar, enviar uso cotidiano ou multitarefa sem dados de jogo. Incluir o orçamento apenas se confirmado. A abertura da página nunca envia as respostas.

| Exemplo de entrada                                                  | Estado do formulário                                     |
| ------------------------------------------------------------------- | -------------------------------------------------------- |
| `/modo-guiado`                                                      | Perfil e teto em aberto, preferência Comparar            |
| `/modo-guiado?jogo=cs2&prioridade=fluidez`                          | CS2 e fluidez preenchidos, pedir o teto                  |
| `/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=4419.99` | Valorant, qualidade de imagem e R$ 4.419,99              |
| `/modo-guiado?jogo=valorant`                                        | Só Valorant preenchido                                   |
| `/modo-guiado?jogo=valorant&prioridade=ultra&orcamento=4500`        | Valorant e R$ 4.500,00 preenchidos, prioridade em aberto |

Para estudo, usar `/modo-guiado?uso=estudo&perfil=cotidiano&orcamento=4420` ou `/modo-guiado?uso=estudo&perfil=multitarefa`. Com `uso=estudo` único e perfil ausente, inválido ou repetido, manter a finalidade e pedir o perfil. Um perfil sem finalidade, uma finalidade ambígua ou a mistura de parâmetros de estudo e jogo preserva apenas o teto válido.

Validar cada parâmetro com Zod. Se estiver ausente, repetido ou inválido, deixar só essa escolha em aberto. Manter os demais valores válidos. Na URL, expressar o teto em reais, sem separador de milhar e com ponto para decimais. Na interface, seguir o padrão brasileiro. No envio, validar novamente o conjunto completo.

## Confirmação e resultado

Antes do primeiro envio, mostrar “Sua configuração começa aqui”, uma ilustração neutra e uma orientação breve sobre o PC e o total no PIX. Mencionar a disponibilidade de FPS somente na finalidade Jogar. Não antecipar componentes, preços ou desempenho. Isso também vale quando todas as respostas já vierem da vitrine.

“Encontrar meu PC” confirma as escolhas. Após editar as respostas de uma tentativa, usar “Atualizar recomendação”. Apenas um envio explícito e válido gera uma tentativa. A pessoa pode revisar as respostas sem disparar uma nova consulta de recomendação.

Entregar uma recomendação com preço e referência de desempenho quando disponível, orçamento insuficiente ou indisponibilidade conforme as [regras do MVP](mvp.md). Para o mesmo perfil de uso, teto e estado do catálogo, a recomendação por peças deve corresponder à Equilibrada da vitrine. Usar a mesma fonte de dados e a mesma preferência editorial. Mudanças de preço, estoque ou publicação podem alterar o resultado.

## Ofertas e personalização

Incluir na jornada a composição do PC, a comparação de ofertas por item e a nova conferência das condições antes de sair para a loja. Aplicar o [ADR 0003](adr/0003-separar-revisao-tecnica-e-ofertas.md). Durante a [fase de simulações](adr/0004-frontend-first-com-contratos-tipados.md), exercitar o percurso até a saída simulada, com dados identificados apenas em desenvolvimento e testes.

Na integração posterior ao Marco A, “Personalizar meu PC” copia a recomendação para a [Minha Build](minha-build.md) e abre a [Bancada](bancada.md). A troca em uma linha abre a Busca com a categoria e a recomendação como referência temporária. Cancelar devolve a pessoa à peça original sem alterar a montagem. Confirmar aplica a personalização e abre a Bancada na peça trocada. Preservar periféricos e acessórios opcionais e separar subtotais. A saída pela Bancada segue o [ADR 0008](adr/0008-reconferir-a-compra-avulsa-na-bancada.md). A saída pelo Guiado segue o ADR 0005 para peças e o [ADR 0011](adr/0011-reconferir-o-pc-montado-como-produto.md) para o computador inteiro. Se houver uma composição diferente, mostrar o impacto antes de oferecer “Substituir configuração” e “Cancelar”.

Na Minha Build, guardar a configuração e a revisão de origem. A inclusão de periféricos preserva o selo da torre revisada. Alterar um modelo ou quantidade da torre torna a montagem personalizada. Ao retornar à versão de origem, consultar a publicação e a disponibilidade atuais. Se a versão tiver sido retirada, remover o selo e informar “Revisão original indisponível”.

## Composição visual e responsividade

Usar como referências os arquivos do Stitch `2._modo_guiado/code.html` e `2._modo_guiado_tema_claro/code.html`. Aplicar a identidade KuroTech BR e o [design system do projeto](../DESIGN.md). Na comparação visual, considerar as adaptações aprovadas para o piloto, incluindo dois jogos, confirmação explícita antes do resultado e FPS condicionado a evidência.

### Identidade e grade

Seguir a mesma composição em Obsidian e Alabaster. Preservar o fundo técnico da Home, com pontos a cada 24 px, brilho radial mais discreto, superfícies sólidas nos controles, bordas de 1 px e reflexos superiores sutis. Usar os tokens semânticos do projeto, Inter para textos, JetBrains Mono para dados e ícones Lucide. Evitar efeitos RGB e brilho animado.

Alinhar a abertura à esquerda. No Marco A, mostrar “MODO GUIADO · 1080p” acima do título “Como você quer jogar?”. Na jornada integrada, usar “MODO GUIADO” acima do único H1 “Para que você vai usar o PC?”. Acrescentar “· 1080p” apenas ao selecionar Jogar. Usar azul informativo e fonte monoespaçada de 11 px na identificação. Usar 36/42 px no desktop e 28/34 px no celular para tamanho e altura de linha.

| Largura disponível  | Organização                                                    | Margens internas |
| ------------------- | -------------------------------------------------------------- | ---------------- |
| 320–639 px          | Uma coluna                                                     | 16 px            |
| 640–767 px          | Uma coluna                                                     | 32 px            |
| 768–1023 px         | Uma coluna centralizada em até 768 px                          | 32 px            |
| 1024–1279 px        | Grade de 12 colunas, cinco para escolhas e sete para resultado | 32 px            |
| A partir de 1280 px | Mesma grade em contêiner de 1280 px, com 1216 px úteis         | 32 px            |

No desktop, reservar 40 px entre título e grade, 40 px entre colunas, 32 px entre perguntas e 80 px antes do rodapé. Na largura máxima, os painéis medem aproximadamente 483 e 693 px. Alinhar os topos e deixar o conteúdo determinar a altura. Sob zoom ou com texto ampliado, reacomodar nomes, valores e controles sem cortes ou rolagem horizontal da página.

### Cabeçalho e navegação

Reutilizar a cápsula da Home com símbolo K e KuroTech BR, a 16 px do topo, altura mínima de 64 px, desfoque e maior opacidade ao rolar. Compartilhar a preferência de tema entre páginas e preservar a navegação por teclado.

Enquanto o Guiado for o único modo funcional, mostrar “Modo Guiado” como página ativa, “Radar de Ofertas” com destino à seção da Home e “Como funciona” com destino à metodologia. A marca leva à Home. Quando a Bancada estiver funcional, agrupar os modos em “Montar PC”. Ativar Periféricos, Ofertas, busca e Minha Build conforme a disponibilidade dos destinos definidos na [Home](home.md).

- A partir de 1024 px, exibir marca, navegação e tema quando couberem.
- De 768 a 1023 px, manter marca, tema e menu. Abaixo de 768 px, mover o seletor de tema para o menu. Sob zoom intenso, usar somente o símbolo K se necessário, preservando o nome acessível completo.
- Reutilizar o diálogo lateral à direita com até 360 px, fundo escurecido, rolagem externa bloqueada, foco contido e página atual identificada. Fechar pelo botão, fundo ou Escape e devolver o foco ao acionador.

### Perguntas e ação principal

Distribuir os controles diretamente sobre o fundo da página, sem um card envolvendo todo o formulário. A sequência abaixo descreve Jogar. Em Estudar e trabalhar, substituir a escolha do jogo e a prioridade gráfica pela escolha entre uso cotidiano e multitarefa. Validar somente os campos da finalidade ativa. Manter o teto ao trocar de finalidade e a preferência de compra separada do perfil.

1. **“Qual é o seu jogo principal?”** Usar um grupo de opções nativas com intervalo de 12 px entre os controles. Reutilizar as [capas da Home](vitrine-imagens.md) em 16:9, com raio de 12 px na imagem e nomes de 14 px. Manter CS2 e Valorant lado a lado inclusive no celular enquanto os nomes e indicadores couberem. Empilhar quando necessário. Toda a área da opção é acionável. Identificar a seleção por borda de alto contraste e círculo com marca de confirmação.
2. **“Qual é seu orçamento máximo?”** Dar ao campo monetário um card próprio e valor destacado.
3. **“O que você prefere em 1080p?”** Usar um controle segmentado para escolher a prioridade gráfica.

O botão do formulário ocupa toda a largura e mede pelo menos 48 px de altura. Reservar o maior contraste para a próxima ação da jornada.

| Situação                | Ação ou indicação em destaque |
| ----------------------- | ----------------------------- |
| Preenchimento           | Encontrar meu PC              |
| Processamento           | Procurando configuração…      |
| Recomendação disponível | Comprar na linha da peça      |
| Preferências alteradas  | Atualizar recomendação        |
| Orçamento insuficiente  | Alterar orçamento             |
| Falha temporária        | Tentar novamente              |

### Painel de resultado

Usar um card elevado com raio de 16 px, divisórias de 1 px e espaçamento interno de 24 a 28 px no desktop e 16 px no celular. Organizar o conteúdo em quatro áreas.

1. Perfil confirmado, “Editar respostas”, título “Configuração recomendada” e identificação do PC. Na interface, usar “PC” ou “configuração” para o termo técnico “torre”.
2. Total das peças no PIX e diferença para o teto. Para jogos, mostrar FPS médios quando houver medição aplicável. Para estudo e trabalho, destacar RAM, armazenamento e atividades comprovadas.
3. Peças do PC, modelos, quantidades e itens incluídos. A loja principal, o preço e “Comprar” ficam na linha do modelo quando houver espaço.
4. As ofertas secundárias aparecem na expansão, abaixo de todo o bloco da peça, em largura integral. Incluir outros vendedores da mesma loja sem repetir a oferta principal.

Usar JetBrains Mono com números tabulares e duas casas decimais. Alinhar preços à direita nas linhas de componentes e destacar o total em 28 px com peso 600. Informações complementares usam 12 a 14 px. Em telas estreitas, permitir que o preço passe para baixo do modelo e dos detalhes. Manter os nomes técnicos completos.

### Rolagem, foco e movimento

Usar a rolagem natural da página. Só o cabeçalho acompanha a rolagem. Formulário, resultado, total e ações permanecem no fluxo, sem rolagem própria dos painéis.

Após o envio válido, preservar as escolhas e anunciar a consulta. Quando a resposta chegar, focar o título do resultado e mantê-lo visível abaixo da cápsula, inclusive nos estados de orçamento insuficiente e indisponibilidade. “Editar respostas” devolve a pessoa ao formulário. Falhas de preenchimento levam ao primeiro campo inválido.

Aplicar os tokens de movimento em CSS. Usar 120 ms para realce, bordas e seleção, 220 ms para entrada do resultado e transições de superfície e o comportamento compartilhado para o tema. Respeitar movimento reduzido e foco visível. Evitar contadores animados, progresso fictício e atrasos de leitura.

### Rodapé e transparência

Usar apenas o rodapé institucional compacto já existente, com marca, ano corrente, Privacidade e Transparência comercial. Garantir que o layout público não acrescente o rodapé completo à mesma rota. A barra de total e ações pertence ao resultado.

Exibir junto às ofertas o aviso abaixo e identificar cada link de afiliado antes do clique.

> Podemos receber comissão por compras realizadas através de alguns links. Isso não influencia nossa recomendação nem a ordem das ofertas.

## Comportamento dos controles

### Jogo principal

Usar botões de opção nativos em grupo com a pergunta como legenda. Exibir “CS2” e “Valorant” nos cards e usar os nomes acessíveis “CS2 — Counter-Strike 2” e “Valorant”. A seleção é exclusiva. Repetir a escolha a mantém. Trocar o jogo preserva orçamento e prioridade.

No estado inicial, manter borda discreta e imagem levemente atenuada. Ao passar o ponteiro, usar a imagem em intensidade completa. Distinguir o foco externo azul da seleção por borda e marca de confirmação. Se a imagem falhar, preservar a área, o nome, a seleção e a possibilidade de escolher o jogo, com ícone de controle.

Manter duas colunas quando couberem os nomes e indicadores. Prever uma linha para dois jogos, duas para três ou quatro e até três para cinco ou seis. Avaliar pesquisa apenas acima de seis. Só liberar novos jogos quando houver configurações revisadas para as prioridades oferecidas. GTA VI e Warzone ficam fora da primeira entrega.

### Teto do orçamento

O campo editável, a barra de ajuste rápido e os atalhos representam um único teto. O campo é a referência para o valor exato. Abrir sem valor quando não houver teto informado. Usar prefixo visual fixo “R$”, placeholder “Digite o valor”, JetBrains Mono com números tabulares em 28 px no desktop e 22 a 24 px no celular, teclado decimal e foco visível. Preservar a edição e a posição do cursor. Formatar o valor válido em reais ao concluir a edição.

Compartilhar a leitura de valores com a Home, inclusive ao colar o prefixo monetário. Aceitar espaços externos, zeros iniciais, inteiros com ou sem agrupamento brasileiro e uma ou duas casas decimais separadas por vírgula. Calcular em centavos inteiros seguros desde a entrada. Rejeitar formatos inválidos ou ambíguos sem corrigir silenciosamente o valor.

| Entrada                                                       | Resultado esperado                                       |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| `4500`, `4.500`, `0004500`                                    | R$ 4.500,00                                              |
| `4500,5`, `4500,50`, `4.500,50`, `R$ 4.500,50`                | R$ 4.500,50                                              |
| `0,01` até `90.071.992.547.409,91`                            | Intervalo técnico aceito, sem limite comercial adicional |
| `0`, `-4500`, `4500.50`, `4.500,999`, `1e5`, `4k`, `3.00.000` | Entrada inválida                                         |
| `90.071.992.547.409,92`                                       | Excede o maior inteiro seguro em centavos                |

Aceitar o envio de todo teto válido, mesmo que pareça baixo. A ausência de uma torre dentro do teto é um resultado da consulta, separado da validação do formulário.

### Barra de ajuste rápido e atalhos

Usar uma escala linear de R$ 2.500 a R$ 12.000, com passos de R$ 100 e 96 posições de ajuste. Posicionar os rótulos em R$ 2.500, R$ 6.000 e R$ 12.000 conforme a escala. R$ 4.500 corresponde a 21,05% do percurso e R$ 6.000 a 36,84%. A faixa serve apenas para facilitar a escolha.

- Sem valor, mostrar a barra neutra. Com valor exato dentro da faixa, indicar a posição proporcional mesmo entre passos. Focar, sair do campo ou trocar o jogo preserva os centavos.
- Fora da faixa, manter o teto válido e a barra neutra. Mostrar “Valor aceito. A barra ajusta apenas de R$ 2.500 a R$ 12.000.” Somente uma ação deliberada sobre a barra ou um atalho substitui o teto.
- As setas movem para o próximo passo na direção escolhida. A partir de R$ 4.419,99, a seta para a direita leva a R$ 4.500,00 e a esquerda a R$ 4.400,00. Home e End levam aos extremos. Oferecer área confortável de toque, anunciar o valor em reais e manter alternativas ao arraste.
- Usar os atalhos “R$ 3 mil”, “R$ 4 mil” e “R$ 5 mil”. Cada um atualiza campo e barra, sem consultar a recomendação. Destacar apenas a correspondência exata e permitir edição posterior. Omitir “Qualquer orçamento” e “Personalizar” no Guiado.

### Prioridade gráfica

Usar um segundo grupo de opções nativas com seleção exclusiva e aparência segmentada. Manter as descrições acessíveis nos controles e a orientação visual recolhida em “Está em dúvida?”.

- **Mais FPS** — Prioridade de fluidez, com movimentos mais suaves e respostas rápidas durante as partidas.
- **Melhor imagem** — Prioridade de qualidade de imagem, com detalhes visuais e efeitos gráficos, mesmo com menos quadros por segundo.

Oferecer a ajuda opcional “Está em dúvida?” para explicar que partidas competitivas e movimentos suaves favorecem “Mais FPS”, enquanto sombras, efeitos e detalhes do cenário favorecem “Melhor imagem”. A ajuda não seleciona uma opção. Reservar “Equilibrada” para o destaque da vitrine.

Cada prioridade define um perfil com justificativa e ordem de preferência editorial próprias. Uma mesma torre pode vencer nos dois perfis com evidência adequada. Evitar regras automáticas que favoreçam sempre um tipo de componente e promessas de FPS ou ajuste Ultra.

### Validação, teclado e envio

Validar continuamente sem exibir erro em campo intocado ou interromper digitação parcial como `4500,`. Ao sair de um campo inválido ou tentar enviar, mostrar a orientação junto ao controle e associá-la de forma acessível. Preservar o texto, retirar o erro assim que corrigido e focar o primeiro campo inválido no envio. Compartilhar o tratamento monetário com a Home.

| Situação                               | Mensagem                                   |
| -------------------------------------- | ------------------------------------------ |
| Finalidade ausente no piloto integrado | Escolha para que vai usar o PC.            |
| Uso ausente em Estudar e trabalhar     | Escolha entre uso cotidiano e multitarefa. |
| Jogo ausente em Jogar                  | Escolha o jogo principal.                  |
| Teto ausente                           | Informe quanto você pode gastar no PC.     |
| Zero ou negativo                       | Informe um valor maior que zero.           |
| Formato inválido                       | Use um valor em reais, como 4.500,50.      |
| Excesso de casas decimais              | Use no máximo duas casas decimais.         |
| Limite técnico excedido                | O valor informado é alto demais.           |
| Prioridade ausente em Jogar            | Escolha sua prioridade em 1080p.           |

Tab e Shift+Tab percorrem grupos e controles. Setas alteram a seleção dentro de cada grupo. Espaço escolhe a opção em foco. Enter confirma o formulário quando aplicável. Os atalhos de orçamento não enviam o formulário.

Manter “Encontrar meu PC” acionável para revelar pendências. Só consultar com respostas válidas. Bloquear o duplo acionamento do mesmo envio e deduplicar a solicitação no servidor. Uma nova confirmação com respostas diferentes substitui a consulta em andamento. Com a recomendação atual e preferências inalteradas, indicar que a configuração está atualizada. Após edição, permitir “Atualizar recomendação”. Permitir nova execução em caso de falha técnica.

## Seleção e apresentação da recomendação

Escolher uma única torre completa por regras determinísticas e curadoria editorial. Selecionar versões publicadas com avaliação e fonte para o perfil confirmado. Exigir ao menos uma oferta válida por modelo e quantidade de compra. Somar os menores preços no PIX em centavos inteiros e filtrar pelo teto inclusivo. Entre as candidatas restantes, ordenar pela preferência editorial do perfil, menor total e identificador persistente crescente da configuração. A comissão, o identificador da revisão e a ordem de cadastro não participam. O orçamento disponível e o maior FPS não são metas de gasto ou critérios de desempate. O sistema pode substituir uma oferta pelo mesmo modelo e quantidade ou reavaliar outra torre revisada inteira. Trocar o modelo ou a composição exige outra versão revisada.

Com o mesmo perfil, teto e estado do catálogo, Guiado e vitrine devem escolher a mesma configuração e revisão, inclusive quando a vitrine usar o rótulo “Configuração disponível”. Compartilhar a fonte de dados e as regras de seleção. Atualizar o cálculo após mudanças nas ofertas e considerar somente a versão publicada vigente.

Mostrar perfil, “Editar respostas”, título “Configuração recomendada” e nome editorial curto e descritivo, separado do identificador, da revisão e do rótulo da vitrine. Exibir “Configuração revisada” com confirmação visual. Manter o número da revisão nos dados internos. O selo pertence à versão publicada que foi avaliada. Uma cópia personalizada perde o selo quando diverge dessa composição.

### Peças e quantidades

Ordenar por processador, placa de vídeo, placa-mãe, memória, armazenamento, fonte, gabinete e refrigeração. Exibir cada modelo a comprar em uma linha, inclusive modelos diferentes da mesma categoria. Mostrar nome exato, quantidade quando superior a uma unidade e subtotal da quantidade exigida. Distinguir uma unidade de um kit de duas unidades individuais. O preço da oferta já abrange a quantidade anunciada.

Identificar vídeo integrado e cooler incluído junto à peça que fornece a função. Essas funções não geram linha de compra, oferta ou custo adicional. Manter a representação visual padronizada por categoria.

Manter especificações e explicações no catálogo. Na linha da peça, mostrar categoria, modelo e informações de quantidade e inclusão. A expansão mostra apenas as ofertas secundárias.

### Justificativa, fontes e FPS

Em Estudar e trabalhar, omitir qualquer referência a FPS, inclusive o estado de medição indisponível. Aplicar as regras a seguir somente a Jogar.

Destacar primeiro o total no PIX e os FPS médios, lado a lado quando houver espaço. Manter a justificativa no catálogo. A justificativa relaciona a configuração ao jogo e à prioridade, explica a escolha dentro do teto e pode trazer uma limitação relevante e comprovada. A avaliação e a fonte são editoriais e específicas da torre e do perfil. Diferenças monetárias vêm do catálogo atual, calculadas à parte da justificativa armazenada. Afirmações comparativas de desempenho exigem medições equivalentes.

Manter fontes, datas, metodologia e revisão na biblioteca de medições. Oferecer fonte, data e condições sob demanda junto da média aproximada, sem painel permanente de critérios. Identificar medições simuladas.

Para publicar FPS, exigir configuração e revisão avaliadas, jogo, resolução, ajuste gráfico, tipo de métrica, valor e fonte verificável. Registrar data e versão do jogo quando disponíveis e indicar reconstrução de imagem ou geração de quadros quando utilizadas. Exibir apenas FPS médio com identificação explícita na fonte e as condições ao lado do número. Usar apresentação numérica sem barras, notas gerais ou percentuais de gargalo. Omitir 1% low, mínimos, máximos, latência e gráficos de estabilidade na primeira entrega.

A avaliação técnica com fonte sustenta a recomendação mesmo sem medição comparável. Nesse caso, mostrar “FPS indisponível”. Uma medição individual válida pode aparecer no Guiado ainda que a vitrine oculte a comparação entre candidatas. Uma fonte que informe apenas “140 FPS” não sustenta o rótulo de média. Evitar garantias de FPS, compatibilidade absoluta e recomendações de monitor inferidas somente de FPS médio.

### Total, ausência de recomendação e falha

Exibir o total das peças no PIX com a diferença exata para o teto, ou “Total igual ao seu teto”. A diferença para o teto não representa economia em relação a um preço anterior. Adiar gráficos de distribuição do orçamento por categoria.

| Situação                                | Resultado e ação                                                                                                                                                                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orçamento insuficiente                  | Mostrar perfil, teto, menor total completo e diferença. “Alterar orçamento” foca o campo. Oferecer editar outras respostas e preencher voluntariamente o menor total exato como novo teto. Preservar o perfil, atualizar a barra quando aplicável e exigir nova confirmação. |
| Sem configuração revisada para o perfil | Explicar que ainda não há configuração publicada adequada para o perfil e oferecer edição das respostas.                                                                                                                                                                     |
| Sem ofertas completas                   | Explicar que toda torre revisada do perfil tem ao menos uma peça sem oferta válida. Oferecer edição, vitrine ou consulta posterior.                                                                                                                                          |
| Catálogo vazio                          | Informar que as configurações estão sendo preparadas.                                                                                                                                                                                                                        |
| Motivo indeterminado                    | Informar que não foi encontrada uma torre completa disponível. Evitar atribuir a causa a revisão ou estoque sem evidência.                                                                                                                                                   |
| Falha técnica ou catálogo inválido      | Preservar respostas, mostrar “Não conseguimos consultar as configurações” e oferecer “Tentar novamente” e edição. Investigar dados inválidos separadamente.                                                                                                                  |

Quando o orçamento for insuficiente, o menor total é uma referência sem links de compra. Nas indisponibilidades, omitir total parcial, diferença, preços vencidos e sugestão de aumentar o teto sem fundamento. Agrupar os motivos comerciais nas métricas de indisponibilidade. Ausência de avaliação exclui apenas a torre daquele perfil. Falha técnica fica fora dos motivos comerciais.

Se as condições de uma recomendação mudarem, explicar o ocorrido e interromper a saída até nova escolha. Uma oferta substituta do mesmo modelo precisa ser apresentada mesmo a preço idêntico. Recalcular o total. Se nenhuma torre completa couber, apresentar orçamento insuficiente quando houver uma completa acima do teto, ou indisponibilidade quando não houver nenhuma. Se outra torre couber, apresentar a nova recomendação para revisão. Se a conferência falhar, preservar as respostas para recuperar a mesma tentativa.

## Comparação de ofertas e saída para lojas

### Escolher uma loja por peça

Exibir a oferta de menor preço com loja e vendedor na linha do componente, com preço e botão “Comprar”. No celular, permitir que a oferta principal quebre sob o modelo. Com alternativas, mostrar “Ver mais N ofertas”. Expandir as ofertas secundárias, uma por linha na largura integral abaixo de todo o bloco, sem mover ou repetir a oferta principal. Mostrar primeiro a melhor oferta de cada loja, permitindo consultar outros vendedores da mesma plataforma conforme o [catálogo](catalogo.md). Identificar o vendedor e oferecer “Comprar” por oferta, sem seletores. Na demonstração, usar nomes reais, indicar ofertas simuladas e manter a saída local. Só indicar promoção com desconto comprovado.

Selecionar inicialmente a oferta válida de menor preço no PIX para a quantidade exata. Desempatar pela conferência mais recente e depois pelo identificador persistente da oferta em ordem crescente. Usar a mesma ordem na comparação, independentemente de comissão. Cada opção mostra loja, modelo, quantidade coberta, subtotal no PIX, data e hora da conferência no horário de Brasília na descrição acessível e vínculo de afiliado quando houver.

Trocar a loja de uma peça preserva as escolhas das demais. Atualizar o total e a diferença para o teto no topo. Quando o valor subir, mostrar também o mínimo disponível. “Comprar” reconfirma a loja clicada, mesmo sem seleção prévia. Se a compra aumentar o total, pedir “Confirmar e comprar” antes da reconferência. A saída é individual por produto e loja.

Antes de prosseguir com uma alternativa mais cara, mostrar o novo total e pedir confirmação. Quando o menor total da torre ainda cabe no teto, a pessoa pode aceitar explicitamente o excesso da sua escolha ou voltar às ofertas mais baratas. Preservar o teto informado. Se o menor total da própria torre deixar de caber, reavaliar as configurações disponíveis para o perfil.

### Validade e transparência

A oferta vence em até 24 horas desde a última observação comercial válida, conforme o [ADR 0012](adr/0012-renovar-ofertas-por-observacao-comercial.md). Retirá-la do cálculo e impedir a saída por ela. Somente nova confirmação completa, manual ou automatizada por fonte autorizada, renova o prazo, inclusive com preço inalterado. Consultar o catálogo antes de sair não renova o prazo nem garante o valor na loja.

Associar o aviso de comissão à oferta de afiliado. Identificar “Link de afiliado” em texto visível e acessível junto à ação correspondente antes do clique. Aplicar `rel="sponsored"` aos links de afiliado. Em “Comprar”, indicar no nome acessível a abertura em nova aba. O servidor obtém o destino validado do catálogo. Manter as respostas e o identificador da tentativa fora dos dados enviados à loja.

### Reconferência antes de cada saída

No servidor, verificar a versão publicada, o perfil, a composição exata, a oferta de destino, as escolhas das demais peças e os totais atualizados. Conforme o [ADR 0005](adr/0005-reconferir-as-ofertas-selecionadas.md), o total confirmado corresponde às ofertas selecionadas para a torre inteira. O menor total disponível determina a elegibilidade no teto. Preservar alternativas válidas escolhidas pela pessoa. A regra de destaque automático da oferta mais barata no Radar não substitui a seleção do Guiado.

| Mudança desde a apresentação                                                                   | Comportamento                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apenas a data de conferência foi renovada                                                      | Atualizar o horário. Prosseguir se as condições e o total confirmado permanecerem iguais.                                                                                                                           |
| Surgiu uma oferta mais barata que a pessoa não selecionou                                      | Atualizar o menor total disponível. Manter a seleção e prosseguir se as condições escolhidas e o total confirmado permanecerem iguais.                                                                              |
| Mudou o preço, a loja, o vínculo ou o destino de uma oferta selecionada, ou o total confirmado | Interromper a saída e destacar o que mudou, mesmo quando o item clicado continua igual ou o total não mudou.                                                                                                        |
| Uma oferta selecionada perdeu a validade                                                       | Procurar oferta válida do mesmo modelo e quantidade. Mostrar a substituta e o novo total para escolha, inclusive se a nova loja cobrar o mesmo valor.                                                               |
| A versão saiu de publicação ou a torre perdeu a elegibilidade                                  | Reavaliar o perfil e o teto. Se outra torre couber, explicar a troca e pedir revisão da recomendação completa. Caso contrário, aplicar os estados de orçamento insuficiente ou indisponibilidade, sem soma parcial. |
| A reconferência falhou                                                                         | Manter respostas e escolhas para nova conferência. Oferecer “Conferir novamente” sem encaminhar à loja.                                                                                                             |

Quando houver interrupção, focar o aviso e anunciar a mudança. Exigir nova escolha explícita e repetir a conferência no próximo acionamento. Contar uma saída apenas após o encaminhamento efetivo pelo servidor, associado à tentativa original. Várias lojas contam uma única vez para a taxa de saída. Interrupções e falhas não contam como saída. Identificar a demonstração local e manter seus dados fora das métricas reais.

## Histórico e persistência

### Navegação e edição das respostas

Cada nova confirmação válida cria uma entrada no histórico com perfil de uso, preferência de compra e orçamento em reais na URL. Em Estudar e trabalhar, restaurar uso cotidiano ou multitarefa sem jogo ou prioridade gráfica. Em Jogar, preservar os endereços anteriores com jogo e prioridade, por exemplo `/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500`. Omitir a resolução fixa, identificadores da tentativa e da recomendação, lojas, preços calculados e dados pessoais. Associar a referência da tentativa à entrada do histórico da aba. Digitar, mover a barra, escolher uma oferta e trocar o tema preservam a entrada atual.

| Ação                                                              | Comportamento                                                                                                                                               |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Abrir endereço em outra aba ou receber um link                    | Preencher as respostas válidas disponíveis e aguardar confirmação.                                                                                          |
| Voltar, avançar ou recarregar uma entrada confirmada na mesma aba | Recuperar a tentativa quando possível, conferir as condições atuais e preservar as respostas exatas.                                                        |
| Retornar de produto, metodologia, Bancada ou loja                 | Recuperar rolagem e foco no componente, link, recomendação ou oferta de origem. Quando houver mudança comercial, priorizar o aviso.                         |
| Editar uma resposta                                               | Manter o resultado anterior com aviso que identifique o perfil, a preferência de compra e o teto confirmados. Suspender as saídas e a cópia para a Bancada. |
| Descartar alterações ou voltar aos valores confirmados            | Remover o aviso e recuperar as ações conforme a validade das condições.                                                                                     |
| Confirmar “Atualizar recomendação” com mudanças                   | Consultar as novas respostas e focar o título do resultado.                                                                                                 |

Oferecer “Limpar respostas” como ação secundária. Limpar formulário, URL atual, resultado e seleção de ofertas, preservando o tema, a Minha Build e as métricas já registradas. Oferecer “Desfazer” quando havia recomendação ou escolhas de lojas.

### Recuperação na mesma aba

Manter o rascunho apenas durante a edição. A sessão da aba conserva a referência da tentativa no servidor e as escolhas de lojas por até 24 horas desde a confirmação original. Recarregar ou recuperar não reinicia o prazo. A URL pode continuar contendo as respostas no histórico do navegador após esse período.

Conferir novamente versão publicada, modelos, quantidades, ofertas, preços, total e teto antes de reativar as ações. Manter escolhas válidas para a mesma composição e apontar as que mudaram. Uma nova torre começa com as próprias ofertas. A validade efetiva de cada oferta segue o [contrato de ofertas](ofertas.md), independentemente da idade da tentativa.

Após a expiração, mostrar “Sua consulta anterior expirou. Mantivemos suas respostas para você encontrar uma configuração atualizada.” Oferecer “Encontrar meu PC”. Se o armazenamento estiver bloqueado ou contiver dados inválidos ou incompatíveis, descartar somente o que não puder ser recuperado. Permitir a jornada completa na aba e usar as respostas válidas da URL se a recuperação do resultado estiver indisponível.

## Espera e recuperação de erros

Manter o formulário acessível e tratar a falha junto ao painel ou à oferta afetada. Reservar a tela de erro completa para quando a própria jornada não puder ser renderizada. Durante uma atualização, reservar o espaço do resultado anterior. Os tempos abaixo são parâmetros iniciais de experiência, sujeitos a medições.

| Tempo desde o envio | Resposta da interface se a consulta ainda estiver em curso                                   |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Imediato            | Mostrar “Procurando configuração…” e impedir o processamento duplicado da mesma solicitação. |
| Após 300 ms         | Exibir o esqueleto do painel sem modelos ou valores fictícios.                               |
| Após 3 s            | Informar “Ainda estamos consultando as configurações…”.                                      |
| Após 10 s           | Informar a demora e oferecer recuperação manual.                                             |

Permitir uma única repetição automática de leitura em falha transitória, dentro do mesmo limite de espera e com a mesma identificação. Não repetir automaticamente erros de validação ou de contrato, recusas, confirmações comerciais ou redirecionamentos. Se outra consulta for confirmada, cancelar a anterior quando possível e ignorar suas respostas atrasadas, inclusive erros.

| Situação                                | Orientação e recuperação                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Sem conexão                             | “Verifique sua conexão com a internet.” Oferecer “Tentar novamente”.                                                                          |
| Serviço indisponível ou espera excedida | Explicar a falha ou demora, preservar as respostas e oferecer “Tentar novamente”.                                                             |
| Dados inconsistentes                    | “Não conseguimos confirmar esta configuração.” Oferecer “Atualizar consulta”.                                                                 |
| Oferta vencida ou produto sem estoque   | Identificar a peça afetada e oferecer outras opções válidas.                                                                                  |
| Configuração retirada                   | Explicar a retirada e oferecer a recomendação atualizada, quando disponível.                                                                  |
| Falha ao reconferir uma saída           | Preservar a composição e as escolhas, identificar as condições anteriores como referências, suspender saídas e oferecer “Conferir novamente”. |

## Tentativas e métricas

Usar um identificador opaco por envio válido confirmado, sem identificar a pessoa. Deduplicar também no servidor. Consultas independentes com as mesmas respostas podem gerar tentativas distintas. Manter a referência original em recargas, retornos pelo histórico, recuperação de falha técnica, repetição automática, troca de loja e reconferência.

O primeiro resultado comercial apresentado determina a classificação da tentativa. Atualizar o que pode ser comprado agora sem reescrever a classificação histórica. Após orçamento insuficiente ou indisponibilidade, oferecer “Consultar novamente” para uma nova busca explícita, mesmo com as mesmas respostas. Uma nova confirmação após expiração também cria outra tentativa.

Se a pessoa fechar a aba após receber uma mensagem de falha técnica da consulta inicial, preservar a falha como recuperável até o limite de 24 horas da confirmação original. Se a recuperação apresentar um resultado comercial dentro do prazo, contar apenas esse resultado. Se o prazo expirar sem recuperação, contar uma falha definitiva. Uma falha na saída após uma recomendação afeta apenas o diagnóstico da saída.

| Situação da tentativa                       | Tratamento                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Em processamento                            | Contar no total de envios únicos. Excluir dos denominadores que exigem conclusão.                                                                                                       |
| Consulta interrompida                       | Manter no total e contar separadamente o abandono ou a substituição antes da apresentação. Descartar respostas tardias, sem atribuir recomendação, ausência comercial ou falha técnica. |
| Recomendação apresentada                    | Contar como resultado comercial e acompanhar se houve ao menos uma saída efetiva.                                                                                                       |
| Orçamento insuficiente ou indisponibilidade | Contar como resultado comercial e distinguir os dois motivos.                                                                                                                           |
| Falha técnica sem resultado comercial       | Separar das ausências comerciais. Se a recuperação funcionar, concluir a mesma tentativa uma vez.                                                                                       |

Aplicar os [quatro indicadores do MVP](mvp.md#como-medir-o-piloto). Exibir valores absolutos e taxas por perfil de uso e modalidade, deduplicando a saída geral por tentativa, com filtros “Hoje”, “Últimos 7 dias”, “Últimos 30 dias” e “Todo o período disponível”, pelo horário de Brasília. Usar “Sem dados” para denominador zero. Nas taxas, separar as consultas interrompidas das que chegaram a um desfecho comercial ou técnico.

Se a confirmação de Valorant substituir uma consulta de CS2 aceita, mas ainda sem resultado apresentado, manter duas tentativas. Se apenas Valorant exibir uma recomendação, registrar uma consulta interrompida, uma recomendação e nenhuma falha. A cobertura comercial será de 100% (1 de 1). A resposta tardia de CS2 não altera a tela, o foco ou a contagem.

Agregar separadamente os motivos de interrupção da saída para diagnóstico operacional. Distinguir preço alterado, oferta vencida, falta de estoque, mudança de loja, alteração de destino ou vínculo, retirada da configuração, total acima do teto após atualização e falha de reconferência. Nenhuma dessas ocorrências representa uma saída efetiva.

### Privacidade e retenção

Na demonstração, cada tentativa recomendada conta no máximo uma vez por abertura da Bancada, cancelamento explícito, personalização, categoria e sentido da variação. A importação direta conta como abertura. Uma troca ou adição confirmada também conta como personalização. Cancelar uma seleção ou a confirmação não cria uma tentativa. Comparar o custo da peça com a recomendação, sem inferir aumento ou redução quando o preço está pendente. Uma saída posterior da Bancada não entra na taxa do Guiado.

A cobertura de FPS divide recomendações de jogos com medição válida pelas recomendações de jogos apresentadas. O primeiro resultado comercial permanece após a reconferência. O resumo agrega os dados por perfil e por faixa do total recomendado no PIX, com limites superiores inclusivos de R$ 3 mil, R$ 4 mil e R$ 5 mil e uma faixa acima desses valores. As faixas seguem os atalhos do formulário. A telemetria não envia o teto, o preço exato, as lojas ou os modelos escolhidos.

Usar métricas próprias no servidor. Limitar os registros a identificador temporário da tentativa, perfil, horário, resultado, ocorrência de saída e motivo de interrupção quando aplicável. Para análise histórica do orçamento, usar faixas agregadas. Excluir IP das métricas do produto, histórico pessoal, identificadores permanentes de visitantes, impressão digital do dispositivo, gravações de sessão e rastreadores externos.

| Informação                                                      | Prazo inicial                                             |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| Tentativa recuperável com respostas exatas e seleção de ofertas | Até 24 horas desde a confirmação                          |
| Registros individuais mínimos para deduplicação e diagnóstico   | Até 30 dias                                               |
| Agregados diários por perfil                                    | Até 24 meses                                              |
| Minha Build                                                     | Até remoção pela pessoa ou limpeza dos dados do navegador |
| Tema                                                            | Conforme a preferência já implementada                    |

Encerrado o prazo individual, manter apenas os agregados necessários pelo período previsto. Atualizar o aviso de privacidade ao implementar o tratamento e revisar os prazos antes do lançamento comercial, incluindo a distinção entre as métricas do produto e os registros da hospedagem.

## SEO e compartilhamento

A entrada pública do Marco B usa a Metadata API, `SITE_URL` validada no build e uma única URL canônica para `/modo-guiado`. Confirmar o domínio antes de publicar. A URL de exemplo do CI serve apenas aos testes.

| Elemento                  | Conteúdo                                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Título da aba             | Escolha seu PC por Uso e Orçamento \| KuroTech BR                                                                                                                                                                            |
| Descrição                 | Encontre um PC para jogar, estudar ou trabalhar dentro do seu orçamento. Compare peças, PCs montados e ofertas das lojas.                                                                                                    |
| H1                        | Para que você vai usar o PC?                                                                                                                                                                                                 |
| Open Graph e Twitter Card | Imagem própria de 1200 × 630 px em Obsidian, com K, KuroTech BR, torre sob iluminação de estúdio, “Encontre o PC ideal para você.” e referência a jogos, estudo e trabalho. Usar JPEG ou WebP otimizado e texto alternativo. |
| Dados estruturados        | `WebPage` vinculada às identidades `WebSite` e `Organization` da Home. Reservar `Product` e `Offer` às páginas comerciais correspondentes.                                                                                   |

Manter o título e a prévia social estáveis. Omitir orçamento, preços, FPS, lojas e resultado individual dos metadados. A abertura de um endereço compartilhado segue as [regras de entrada](#entradas-e-revisão).

Incluir no HTML inicial o propósito, as finalidades, o critério do teto e o link para `/como-funciona`. Exibir os jogos, 1080p e as prioridades gráficas somente quando a finalidade Jogar estiver selecionada. Preservar o formulário como conteúdo principal. Usar legendas e rótulos para as perguntas. No resultado, usar H2 para “Configuração recomendada”. Usar H3 para desempenho e peças do PC e H4 para os modelos.

| Destino                                  | Desenvolvimento com simulações   | Produção após ativação                                                               |
| ---------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
| Entrada limpa                            | Excluída do índice e do sitemap  | Indexável, com uma entrada no sitemap                                                |
| URLs com parâmetros de consulta          | Excluídas do índice e do sitemap | `noindex, follow` e canônica limpa, inclusive para parâmetros inválidos ou repetidos |
| Resultados individuais e encaminhamentos | Apenas demonstração isolada      | Fora do índice e do sitemap, sem URL pública de tentativa                            |
| Cenários e dados fictícios               | Identificados como demonstração  | Inacessíveis, inclusive por parâmetros e acesso direto às rotas de simulação         |

Conferir o HTML e os cabeçalhos em acesso direto, com JavaScript desativado, além da navegação interna. Para páginas parametrizadas públicas, permitir que o robô leia a [diretiva de exclusão do índice](https://developers.google.com/search/docs/crawling-indexing/block-indexing). O isolamento dos dados individuais e simulados cabe ao servidor.

## Arquitetura e desempenho

### Responsabilidades

Seguir [AGENTS.md](../AGENTS.md) e os ADRs sobre [DAL](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md), [componentes](adr/0002-design-system-proprio.md), [revisão técnica](adr/0003-separar-revisao-tecnica-e-ofertas.md) e [Frontend First](adr/0004-frontend-first-com-contratos-tipados.md).

| Área                                          | Responsabilidade                                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                    | Rotas, layouts, metadados e limites de carregamento e erro. Separar a composição de rodapé compacto da composição com rodapé completo.                                    |
| `src/features/guided/`                        | Coordenar formulário, apresentação, navegação, sessão, recuperação e ações da jornada. Criar módulos conforme a necessidade das entregas.                                 |
| `catalog` e `recommendations`                 | Manter modelos, quantidades, evidências, disponibilidade e regras puras de seleção. Usar a mesma fonte, relógio e ordenação para o Guiado e a vitrine.                    |
| `showcase` e `radar`                          | Explorar torres e destacar ofertas na Home. O Guiado preserva a loja escolhida por item.                                                                                  |
| `navigation`, `footer` e `src/components/ui/` | Reutilizar cabeçalho, navegação, rodapés e primitivas acessíveis. Ao alterar uma primitiva, atualizar o catálogo de desenvolvimento.                                      |
| `src/mocks/`                                  | Fornecer cenários determinísticos e isolados por teste ou sessão de demonstração. Restringir os imports a testes e adaptadores de desenvolvimento exclusivos do servidor. |

Definir contratos Zod e tipos inferidos antes da tela. Validar parâmetros, entradas, respostas, dados restaurados e ações. Executar a seleção, a validação comercial e a reconferência no servidor. Enviar apenas os dados públicos necessários, sem URL de compra no resultado. Na integração com a DAL, trocar a fonte preservando os mesmos contratos e testes.

### Renderização e cache

- Renderizar a estrutura, o cabeçalho, o rodapé, a introdução e o conteúdo de leitura no servidor sempre que possível. Isolar as leituras assíncronas e de parâmetros da requisição em `Suspense`. Concentrar a interação no formulário, na seleção de lojas e na recuperação local.
- Pré-carregar apenas os recursos públicos da rota. Abrir o menu, passar o ponteiro sobre um link, pré-carregar a página, ler os parâmetros ou restaurar a tela não inicia tentativa. A recuperação de uma tentativa existente pode consultar as condições atuais.
- Tratar separadamente um acesso novo e um retorno pelo histórico. Mesmo que o [Next.js preserve o estado da página](https://nextjs.org/docs/app/guides/preserving-ui-state), a entrada direta inicia uma nova consulta e a contextual traz apenas as escolhas confirmadas da vitrine. A restauração deve funcionar também após descarte da página em memória.
- Usar arquivos estáticos para capas. Aplicar cache explícito ao conteúdo editorial reutilizável, às especificações estáveis e às avaliações publicadas, com tags e invalidação após alterações. Ler preços, estoque, versão vigente e relógio atual na consulta e na reconferência. Uma oferta pode vencer sem nova gravação.
- Manter respostas individuais e tentativas fora do cache compartilhado. Na integração, verificar permissões administrativas no servidor em cada operação protegida.
- Reutilizar as capas em 16:9 com `next/image`, `sizes` de acordo com a grade e área reservada. Usar `preload` apenas para a [imagem LCP identificada](https://nextjs.org/docs/app/api-reference/components/image). Carregar miniaturas conforme se aproximam da área visível e manter a dimensão em caso de falha. Preferir ilustração inicial leve e reaproveitar as fontes da aplicação.
- Registrar o tamanho inicial dos recursos e o JavaScript entregue ao navegador. Comparar mudanças relevantes e justificar dependências. Começar com HTML nativo, React, Tailwind, Zod e componentes próprios, sem bibliotecas adicionais de formulário, estado global, slider, animação, gráficos ou rastreamento.

### Metas e evidências

| Medição                                            | Objetivo                                                                                        | Ambiente                                                         |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Interações locais                                  | Seleção e totais com resposta imediata, digitação estável e slider fluido sem consultas remotas | Desenvolvimento e revisão no navegador                           |
| Consulta e reconferência                           | Buscar até 2 s para a recomendação e até 1 s para a reconferência em condições normais          | Medir com infraestrutura real, separando os tempos simulados     |
| Lighthouse                                         | Performance ≥ 90. Acessibilidade, melhores práticas e SEO ≥ 95                                  | Build de produção com a entrada pública disponível               |
| [Core Web Vitals](https://web.dev/articles/vitals) | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1                                                            | Percentil 75 com tráfego suficiente, separando celular e desktop |

Indicar ambiente, versão, rota, aparelho ou emulação, rede e procedimento. Investigar regressões. No Marco A, medir o que estiver disponível, separar tempos artificiais e testar a ausência da rota no build público. Reservar a auditoria da rota em produção para o Marco B e as medições de campo para quando houver amostra suficiente. Registrar medições indisponíveis como pendentes.

## Acessibilidade

Adotar [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) como meta. Conferir os estados reais nos dois temas, incluindo erro, espera, foco, seleção, desabilitação e alteração comercial.

- **Semântica e teclado.** Disponibilizar “Ir para o conteúdo”, uma região principal e títulos em ordem. Usar grupos de opções nativas com legenda para cada escolha aplicável. Permitir compra direta em cada loja pelo teclado. Usar botões para ações, links para destinos, controles de expansão com estado acessível e diálogo com foco contido nas confirmações críticas. Garantir ordem de foco, fechamento por Escape e retorno ao acionador quando aplicável.
- **Orçamento.** Identificar campo e barra separadamente e comunicar o valor em reais. Permitir concluir a jornada apenas com o campo, sem exigir arraste. Testar setas, Home, End, toque e atalhos. Preservar a leitura natural do controle sem um anúncio adicional a cada passo.
- **Leitura e toque.** Manter contraste de pelo menos 4,5 para 1 em texto normal e 3 para 1 em texto grande, limites funcionais e foco. Acompanhar cor com texto ou indicador acessível. Adotar área de toque de 44 × 44 px nos controles principais e altura mínima de 48 px para a ação principal.
- **Adaptação.** Verificar texto ampliado, alto contraste do sistema, movimento reduzido, ausência de imagens e nomes e valores longos. A cápsula não pode esconder o foco, mensagens ou títulos. Em 320 px e sob zoom, manter tudo utilizável sem corte ou rolagem horizontal da página.

| Evento                            | Resposta acessível                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Consulta aceita                   | Anunciar “Procurando uma configuração para suas escolhas.” em região de status. Manter o esqueleto visual fora da leitura.             |
| Resultado apresentado             | Focar o título visível abaixo do cabeçalho. Em orçamento insuficiente, comunicar o valor que falta.                                    |
| Troca de oferta                   | Informar o novo total. Se exceder o teto, comunicar o excesso e solicitar confirmação.                                                 |
| Falha ou mudança na reconferência | Anunciar a causa e a próxima ação. Levar o foco ao aviso que interrompeu a saída. Reservar alertas assertivos para situações urgentes. |
| Link de loja                      | Identificar loja, vínculo de afiliado quando aplicável e abertura em nova aba antes do clique.                                         |

Verificar a jornada com NVDA no Windows e, quando houver dispositivo disponível, com VoiceOver ou TalkBack no celular. Documentar as tecnologias efetivamente usadas e as verificações pendentes. A inspeção automatizada complementa a revisão manual.

## Testes e QA visual

### Estratégia por camada

Desenvolver cada comportamento com `/implement` e `tdd`. Começar com um teste que falha, implementar o mínimo, confirmar o resultado e refatorar. Cobrir uma regressão reproduzível no nível mais simples capaz de detectá-la.

| Camada                      | Cobertura esperada                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitest, domínio e contratos | Centavos e limites, leitura de URL, slider, seis perfis, modalidades, elegibilidade, quantidades, composição, evidências, ordenação, totais, vencimento, estados e denominadores das métricas.                                        |
| Vitest, integração          | Fonte e relógio injetados, paridade com a vitrine, transições antes da saída, repetição da mesma solicitação, isolamento e contratos públicos. Reexecutar contra DAL, ações e banco de teste na integração real.                      |
| Vitest e Testing Library    | Exercitar teclado, toque, foco, validação, edição, reenvio, anúncios e seleção de lojas por comportamento observável nos Client Components.                                                                                           |
| Playwright                  | Em `e2e-dev/`, percorrer a demonstração no navegador. Em `e2e/`, testar o build público de cada marco, a navegação e a ausência de simulações. Usar destinos de teste controlados, sem compras ou lojas reais.                        |
| Acessibilidade automatizada | Executar [axe com Playwright](https://playwright.dev/docs/accessibility-testing) nos estados inicial, preenchido, inválido, resultado, ofertas abertas, aviso de mudança e falha. Verificar também o conteúdo exibido após interação. |

Adicionar como dependências de desenvolvimento `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom` e `@axe-core/playwright` na primeira entrega que precisar de cada ferramenta. Combinar um único responsável pelo lockfile se duas frentes precisarem da mesma instalação.

### Cenários determinísticos

Manter os casos existentes do [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Os nomes abaixo identificam comportamentos de teste. Compartilhar o catálogo e o instante de referência entre o Guiado e a vitrine, isolando alterações entre execuções.

| Grupo                                 | Casos                                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Seleção e orçamento                   | `available`, `multiple-candidates`, `exact-budget`, `over-budget`, `no-profile`, `empty`                                                                                                                     |
| Composição e evidência                | `missing-evidence`, `no-benchmark`, `integrated-graphics`, `multiple-offers`, quantidades e kits, fonte sem tipo de medição                                                                                  |
| Alteração entre apresentação e clique | `offer-expires-on-exit`, `price-increases-on-exit`, `price-decreases-on-exit`, `same-price-new-store`, `other-component-changes`, `configuration-withdrawn`, `affiliate-status-changes` e mudança de destino |
| Recuperação                           | Lentidão, resposta fora de ordem, falha transitória e permanente, reconferência indisponível, armazenamento bloqueado ou inválido, expiração da tentativa, duplo envio e falha de imagem                     |

Nos casos de mudança comercial, apresentar a condição inicial, alterar a fonte ou avançar o relógio e então acionar a saída. Uma consulta iniciada com o preço já alterado cobre apenas a seleção inicial.

### Jornadas obrigatórias no Playwright

| ID  | Percurso e resultado observável                                                                       | Entrega de cobertura integrada |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------ |
| E01 | Home → “Montar meu PC” → formulário vazio → recomendação após confirmação                             | MG15                           |
| E02 | Vitrine → “Revisar” → respostas válidas preenchidas, sem envio automático                             | MG15                           |
| E03 | Revisar CS2 e fluidez com e sem teto, inclusive quando os padrões estão ausentes na URL da Home       | MG15                           |
| E04 | Digitar centavos, focar a barra e ajustar deliberadamente sem arredondamento prévio                   | MG05                           |
| E05 | Enviar formulário incompleto, focar o primeiro erro, corrigir sem perder as outras escolhas           | MG06                           |
| E06 | Receber orçamento insuficiente, preencher voluntariamente o menor total e confirmar de novo           | MG10                           |
| E07 | Perfil sem torre elegível ou sem oferta completa, com mensagem correta e sem soma parcial             | MG10                           |
| E08 | Expandir lojas, comprar em outra loja e preservar as demais seleções                                  | MG11                           |
| E09 | Escolher alternativa acima do teto, revisar o excesso e voltar ao menor total                         | MG11                           |
| E10 | Alterar preço antes da saída, interromper e exigir escolha explícita com nova conferência             | MG12                           |
| E11 | Retirar a revisão durante a jornada e reavaliar a torre inteira                                       | MG12                           |
| E12 | Recuperar uma falha técnica com as mesmas respostas e a mesma solicitação                             | MG10                           |
| E13 | Voltar, avançar, recarregar e abrir o endereço em outra aba, distinguindo restauração de entrada nova | MG13                           |
| E14 | Alternar tema e concluir o percurso por teclado com foco visível e retorno ao acionador               | MG16                           |
| E15 | Efetuar saídas simuladas repetidas e conferir a deduplicação e os indicadores                         | MG14                           |

### Revisão visual e regressão

Executar `/qa-review` com o `qa_reviewer` independente e OpenCode Browse em cada entrega visual ou de jornada. Fornecer URL, critérios e referências. Usar a menor largura e os limites afetados nas mudanças locais. Para mudanças globais e revisão final, cobrir a matriz completa em Obsidian e Alabaster.

| Faixa              | Dimensões em pixels                               |
| ------------------ | ------------------------------------------------- |
| Celular            | 320 × 720, 375 × 812, 390 × 844 e 430 × 932       |
| Tablet             | 768 × 1024 e 1024 × 768                           |
| Notebook e desktop | 1366 × 768, 1440 × 900, 1920 × 1080 e 2560 × 1440 |

Verificar também um pixel abaixo, no limite e um pixel acima de 640, 768, 1024 e 1280 px. Registrar a largura útil, o redimensionamento, a emulação e o zoom nativo de 200% e 400% separadamente. Comparar com o Stitch a cápsula, o fundo técnico, a grade 5/7, as perguntas numeradas, as capas, o orçamento, o seletor segmentado, as divisórias, os preços, a ação principal e o rodapé compacto.

Manter **32 referências visuais** no Playwright. Cruzar 390 × 844 e 1440 × 900 com os dois temas e oito estados — formulário inicial, formulário preenchido, recomendação completa, comparação de ofertas, orçamento insuficiente, indisponibilidade, preço alterado e falha técnica. Fixar ambiente, fontes carregadas, dados e relógio. Estabilizar animações para capturar e revisar toda alteração de referência explicitamente. Nunca atualizar imagens esperadas automaticamente após uma falha.

Para repetir a [matriz com Axe](../e2e-dev/modo-guiado.visual.ts), use Windows, as versões do lockfile e o Chromium do Playwright (`npx playwright install --only-shell chromium`). Encerre o servidor de desenvolvimento deste checkout e execute `npx playwright test -c playwright.visual.config.ts`. A suíte inicia um servidor próprio com a configuração de desenvolvimento e compara as [referências do Windows](../e2e-dev/references/win32/) com escala 1, pt-BR, fuso de Brasília e relógio do catálogo. O portal de desenvolvimento do Next.js fica oculto na captura. Erros do console e da página reprovam o teste. A suíte funcional continua em `npm run test:e2e:dev` em todas as plataformas.

Em caso de diferença, examine as imagens em `build/playwright-visual/` antes de repetir a execução. Após aprovação explícita da mudança, substitua somente a imagem revisada, registre o motivo no PR e rode a comparação novamente sem atualizar as referências.

Exigir jornada por teclado, ausência de erros de hidratação, erros inesperados de console, links internos quebrados e sobreposições que impeçam o uso. Registrar evidências, gravidade e limitações conforme a [skill de QA](../.agents/skills/qa-review/SKILL.md). Falhas críticas ou altas e critérios obrigatórios pendentes bloqueiam o merge. Avaliar as médias pelo impacto e registrar desvios cosméticos no PR. Repetir os passos originais e cenários adjacentes após correções.

## Plano das 16 entregas

Os códigos MG01 a MG16 identificam entregas do [Marco A](#marcos-de-aceite). Usar as dependências da tabela ao preparar os [tickets no GitHub](agents/issue-tracker.md). O ciclo proposto organiza a capacidade da equipe. Só a coluna “Depende de” define os bloqueios. MG03 pode começar assim que houver uma frente livre.

As seis fases agrupam fundamentos (MG01–MG03), formulário (MG04–MG06), recomendação (MG07–MG10), ofertas (MG11–MG12), persistência e métricas (MG13–MG14) e integração e validação final (MG15–MG16).

| ID   | Ciclo | Entrega e critérios de aceite                                                                                        | Depende de             |
| ---- | ----: | -------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| MG01 |     1 | [Transferir respostas e valores da Home](#mg01-transferir-respostas-e-valores-da-home)                               | —                      |
| MG02 |     1 | [Unificar catálogo e contratos da recomendação](#mg02-unificar-catálogo-e-contratos-da-recomendação)                 | —                      |
| MG03 |     2 | [Montar a página e a navegação](#mg03-montar-a-página-e-a-navegação)                                                 | —                      |
| MG04 |     3 | [Selecionar o jogo principal](#mg04-selecionar-o-jogo-principal)                                                     | MG03                   |
| MG05 |     3 | [Editar o teto e usar a barra de ajuste](#mg05-editar-o-teto-e-usar-a-barra-de-ajuste)                               | MG01, MG03             |
| MG06 |     4 | [Validar as respostas e confirmar o formulário](#mg06-validar-as-respostas-e-confirmar-o-formulário)                 | MG04, MG05             |
| MG07 |     5 | [Consultar e selecionar uma torre](#mg07-consultar-e-selecionar-uma-torre)                                           | MG02, MG06             |
| MG08 |     6 | [Apresentar peças e total no PIX](#mg08-apresentar-peças-e-total-no-pix)                                             | MG07                   |
| MG09 |     6 | [Explicar a recomendação e apresentar evidências](#mg09-explicar-a-recomendação-e-apresentar-evidências)             | MG07                   |
| MG10 |     7 | [Tratar ausência de resultado e falhas](#mg10-tratar-ausência-de-resultado-e-falhas)                                 | MG07                   |
| MG11 |     7 | [Comparar lojas e escolher ofertas](#mg11-comparar-lojas-e-escolher-ofertas)                                         | MG08                   |
| MG12 |     8 | [Reconferir condições e simular a saída](#mg12-reconferir-condições-e-simular-a-saída)                               | MG11                   |
| MG13 |     8 | [Restaurar a sessão e controlar consultas concorrentes](#mg13-restaurar-a-sessão-e-controlar-consultas-concorrentes) | MG06, MG07, MG10       |
| MG14 |     9 | [Medir tentativas e saídas simuladas](#mg14-medir-tentativas-e-saídas-simuladas)                                     | MG12, MG13             |
| MG15 |     9 | [Integrar a Home e preparar a publicação](#mg15-integrar-a-home-e-preparar-a-publicação)                             | MG09, MG10, MG12, MG13 |
| MG16 |    10 | [Validar a jornada integrada e concluir o Marco A](#mg16-validar-a-jornada-integrada-e-concluir-o-marco-a)           | MG01 a MG15            |

### Execução e aceite comum

Trabalhar em até duas frentes simultâneas, cada uma com ticket, agente responsável, branch, worktree e PR próprios. Antes de iniciar, verificar a conclusão das dependências e combinar a propriedade dos arquivos compartilhados. Quando houver disputa pelo mesmo contrato, sequenciar as alterações. Por exemplo, MG12 trata a saída e MG13 trata a restauração. Ambas usam os contratos já disponíveis e MG14 verifica os dois fluxos juntos.

1. Implementar com TDD e commits atômicos. Definir o contrato antes da interface. Testar resultados observáveis e conferir acessibilidade e responsividade desde a primeira tela.
2. Executar `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run security:check` e `npm test`. Acrescentar as suítes pertinentes de `npm run test:e2e` e `npm run test:e2e:dev`. Para design, incluir `npm run design:lint`. Para configuração e renderização, validar `npm run build`. Para ambiente e configuração do Next.js, executar também `npm run security:build-check`.
3. Após a revisão do agente principal, executar o QA independente quando houver interface ou jornada. Corrigir e retestar os achados. Registrar no PR as evidências, limitações e vínculo ao ticket.
4. Executar `/code-review` contra a base do PR. Resolver bloqueios, repetir verificações afetadas e conferir o CI no último commit antes de um merge autorizado.

Os critérios por entrega abaixo complementam os requisitos comuns. Para que a ordem de execução possa variar sem novos bloqueios, distinguir o teste do contrato e o teste da tela integrada.

- MG12 usa o resultado da reconferência para comprovar o bloqueio da saída e a diferença de orçamento. Se MG10 ainda estiver pendente, verificar o estado devolvido pela consulta. MG14 verifica a apresentação desse estado no fluxo completo, pois já depende de MG10 por meio de MG13.
- MG13 restaura uma seleção fornecida por dados de teste mesmo se MG11 ainda estiver pendente. Em MG14, escolher a oferta pela interface de MG11, restaurar, reconferir em MG12 e validar a contagem da saída na mesma tentativa.

### MG01 Transferir respostas e valores da Home

- Compartilhar a leitura de reais e a conversão para centavos seguros. Cobrir a tabela de entradas monetárias e a colagem de `R$ 4.500,50`. Manter o formato brasileiro no campo e `4500.50` ou valor decimal equivalente na URL.
- Gerar a revisão de CS2 e fluidez com os dois valores explícitos, mesmo quando a Home omite os padrões. Sem teto confirmado, omitir apenas o orçamento. Preservar o comportamento da URL da própria Home.
- Testar com Vitest as entradas vazia e parcial, Valorant com qualidade e R$ 4.500,00 e parâmetros inválidos ou repetidos. O leitor do Guiado deixa em aberto apenas a resposta afetada. A navegação integrada entra em MG15.

### MG02 Unificar catálogo e contratos da recomendação

- Compartilhar catálogo de teste e relógio entre vitrine e Guiado. Cobrir os quatro perfis de jogos, os estados comerciais e a falha técnica. Diferenciar catálogo vazio, ausência de avaliação e falta de oferta completa quando a fonte permitir.
- Validar com Zod os modelos, quantidades, itens incluídos, fontes, tipo da medição de FPS e dados públicos de oferta. Dados estruturalmente inválidos geram erro. Ausência de avaliação exclui somente a candidata do perfil afetado. O resultado público omite URLs de compra.
- Em Vitest, inverter a ordem do catálogo e variar comissão, preços e empates. Com CS2 e fluidez, usar A a R$ 4.420,00, B preferida a R$ 4.620,00 e C mais rápida a R$ 4.920,00. A vence com teto de R$ 4.500,00 e B com R$ 5.000,00. O último desempate usa o identificador estável da configuração.

### MG03 Montar a página e a navegação

- Acessar `/modo-guiado` em desenvolvimento. Exibir a identificação de demonstração, H1, orientação inicial, área das perguntas, painel inicial sem preços antecipados e um único rodapé compacto. Manter o rodapé completo da Home.
- Comparar a grade 5/7 e a coluna única com as duas referências. Percorrer atalho de conteúdo, cabeçalho, menu e rodapé por teclado. Conferir foco após Escape, persistência de tema, movimento reduzido e ausência de cortes.
- Verificar no build de produção que a rota retorna 404, que nenhum acesso público aponta para ela e que o sitemap permanece inalterado.

### MG04 Selecionar o jogo principal

- Escolher exclusivamente CS2 ou Valorant pelo card inteiro, teclado e toque. Repetir a escolha a mantém. A seleção e o foco têm indicadores distintos nos dois temas.
- Conferir as duas capas da Home em 16:9 e a adaptação em 320 px. Simular imagem ausente e verificar que nome, área, estado e interação continuam disponíveis. Selecionar um jogo não consulta o catálogo.

### MG05 Editar o teto e usar a barra de ajuste

- Começar com campo vazio e barra neutra. Testar digitação parcial, colagem, cursor, formatação ao sair, atalhos e teclado decimal. Preservar valores como R$ 1.800,00 e R$ 15.000,50 fora da escala.
- Verificar as 96 posições, os extremos, Home, End e os três atalhos. A partir de R$ 4.419,99, a seta para a direita leva a R$ 4.500,00 e a esquerda a R$ 4.400,00. Apenas focar a barra preserva os centavos.
- Concluir a edição sem arrastar e conferir o anúncio do valor em reais. Mover a barra nunca envia o formulário nem dispara consultas. Cobrir a interação em E04.

### MG06 Validar as respostas e confirmar o formulário

- Preencher as perguntas em qualquer ordem. Oferecer explicações das duas prioridades na ajuda opcional sem seleção automática. Trocar o jogo preserva o teto e a prioridade. Respostas recebidas são editáveis antes do envio.
- No envio inválido, apresentar o erro específico associado ao primeiro campo inválido e focá-lo. Manter os demais valores, corrigir sem perder a digitação e concluir E05.
- Cobrir com Testing Library o acionamento por Enter, os atalhos e o duplo clique. Um envio válido fornece uma única solicitação com perfil 1080p e centavos exatos para o ponto de integração de MG07. Abertura, edição e envio inválido não confirmam solicitações.

### MG07 Consultar e selecionar uma torre

- Conectar o formulário à consulta no servidor, validar entrada e resposta e proteger a mesma solicitação contra repetição. Exibir processamento e depois uma única torre com nome, perfil confirmado, identificação de revisão e foco no título.
- Com o mesmo catálogo e instante, comparar elegibilidade, configuração, revisão, composição, total e preferência com a Equilibrada da vitrine. Verificar R$ 5.000,00 nos quatro perfis de jogos e o rótulo neutro quando houver uma única candidata. Resolver a divergência entre B na vitrine e A no Guiado.
- Para CS2 e fluidez, aceitar A no teto de R$ 4.420,00 e retornar orçamento insuficiente a R$ 4.419,99. Cobrir também os resultados sem oferta completa. A apresentação detalhada desses estados cabe a MG10.

### MG08 Apresentar peças e total no PIX

- Verificar ordem das categorias, modelo exato, quantidade, subtotal e área de miniatura. Diferenciar duas unidades, um kit e modelos distintos da mesma categoria. Vídeo integrado e cooler incluído aparecem junto à peça correspondente sem cobrança adicional.
- Somar as linhas em centavos e conferir o total e diferença para o teto, inclusive igualdade. Testar nomes longos e preços grandes em ambos os temas, sem cortar dados. A área de ofertas será acionável com MG11.

### MG09 Explicar a recomendação e apresentar evidências

- Validar a evidência do perfil antes de publicar o resultado. Mostrar preço e desempenho sem justificativa, fontes ou explicações de componentes na lista.
- Exibir FPS médio apenas com tipo, configuração, revisão, perfil, ajuste e fonte comparáveis. Cobrir fonte que diz apenas “140 FPS”, ausência de medição e jogo ou versão diferente. Manter a recomendação quando faltar FPS e a avaliação técnica for válida.
- Permitir uma medição individual válida quando a comparação entre torres da vitrine não for sustentada. Omitir promessas e comparações sem evidência.

### MG10 Tratar ausência de resultado e falhas

- Em E06, mostrar falta de R$ 0,01 no teto de R$ 4.419,99. Se A ficar sem estoque e B for a mais barata completa, mostrar falta de R$ 120,00 no teto de R$ 4.500,00. Preencher o menor total apenas a pedido e exigir nova confirmação.
- Em E07, distinguir os motivos de indisponibilidade da falha técnica. Omitir soma parcial, preços vencidos e sugestão de aumentar o teto sem evidência. Preservar a edição e oferecer a recuperação correspondente.
- Em E12, controlar os marcos de 300 ms, 3 s e 10 s. Testar falta de conexão, serviço indisponível, resposta inválida, uma repetição automática permitida e recuperação manual com a mesma identificação. O erro permanece no painel afetado.

### MG11 Comparar lojas e escolher ofertas

- Verificar “Comprar” na oferta principal e em cada oferta secundária. Com dois vendedores da mesma loja, exibir uma loja e duas ofertas distintas, cada uma com seu vendedor e ação de compra. Em E08, comparar opções por modelo e quantidade exatos, conferir loja, PIX, horário de Brasília, indicação de afiliado e aviso de comissão. Verificar teclado, toque, largura total das alternativas e ausência de seletores de loja.
- Para duas memórias, somar a oferta de R$ 560,00 pelas duas uma vez. Excluir a oferta de uma unidade por R$ 280,00. Conferir o desempate por conferência mais recente e identificador, sem influência da comissão.
- Em E09, partir de R$ 4.420,00 com teto de R$ 4.500,00. Escolher uma loja R$ 110,00 mais cara, mostrar R$ 4.530,00 e excesso de R$ 30,00, permitir confirmação ou retorno ao menor total. Preservar as demais escolhas e o teto. A saída depende de MG12.

### MG12 Reconferir condições e simular a saída

- Em E10, acionar a oferta do SSD depois de mudar o preço da memória. Testar aumento, redução, troca de loja pelo mesmo preço, alteração de destino e de vínculo de afiliado. Interromper a saída, focar o aviso e exigir escolha e reconferência. A mera renovação de horário ou a chegada de uma oferta mais barata que a pessoa não escolheu preserva a seleção válida sem exigir novo consentimento.
- Conferir o instante imediatamente anterior e o exato limite de 24 horas da oferta. Sem reposição, reavaliar todas as torres. Se o menor total disponível subir para R$ 4.530,00 com teto de R$ 4.500,00, interromper a saída e indicar orçamento insuficiente. Em E11, retirar a versão e demonstrar substituição completa e ausência de candidata.
- Falha na reconferência impede o encaminhamento. No sucesso, verificar o destino controlado, nova aba, vínculo comercial e ausência de respostas e identificadores enviados à loja. A simulação nunca visita loja real. Entregar o desfecho para contagem em MG14.

### MG13 Restaurar a sessão e controlar consultas concorrentes

- Em E13, confirmar CS2 a R$ 4.500,00 e a R$ 5.000,00, depois Valorant a R$ 5.000,00. Voltar, avançar e recarregar preservam os três envios. Abrir o link em outra aba apenas preenche as respostas. Restaurar foco e rolagem ao retornar dos destinos disponíveis.
- Editar, descartar, limpar e desfazer. Durante a edição identificar o perfil anterior e suspender as ações comerciais. Preservar tema e Minha Build. Testar armazenamento ausente, bloqueado ou inválido, recuperação antes do limite e expiração às 24 horas, com oferta que vence antes da tentativa.
- Conservar escolhas válidas, sinalizar mudanças e testar a recuperação com a fonte injetada. Ao confirmar Valorant antes da resposta de CS2, ignorar a resposta ou o erro tardio. Integrar com a reconferência de MG12 no percurso completo após as duas entregas.

### MG14 Medir tentativas e saídas simuladas

- Em E15, restaurar a seleção feita pela interface e contar uma única tentativa com saída mesmo após encaminhamentos para várias lojas. Se o menor total do perfil passar de R$ 4.420,00 para R$ 4.530,00 com teto de R$ 4.500,00, conferir o aviso de R$ 30,00 de diferença e a preservação do resultado inicial. Falha e interrupção de saída não contam como encaminhamento.
- Reproduzir os exemplos do MVP com 10 e 100 tentativas, duas consultas concorrentes, nova busca após indisponibilidade e denominadores vazios. Comparar abandono em processamento, recuperação após erro e fechamento após erro sem recuperação às 24 horas. Conferir contagens, taxas, períodos de Brasília e separação por perfil.
- Verificar isolamento entre sessões, registros mínimos, prazos de 24 horas, 30 dias e 24 meses com relógio controlado e motivos agregados de interrupção. Excluir dados simulados da operação real.

### MG15 Integrar a Home e preparar a publicação

- Concluir E01, E02 e E03 em desenvolvimento. Ir à Home e clicar novamente em “Montar meu PC” inicia uma tela limpa. “Revisar” traz os valores confirmados, inclusive CS2 e fluidez sem teto ou Valorant, qualidade e R$ 4.500,50. Pré-carregar e abrir a rota não envia respostas.
- Alterar filtros da vitrine sem recarregar. Conferir a torre e a revisão do resultado integrado. Manter acesso à vitrine, cabeçalho ativo e rodapé correto. Verificar que não há ação para um destino ainda indisponível.
- Preparar e testar o HTML inicial, a hierarquia, o título, a descrição, a canônica, a prévia social própria e as regras de indexação. No Marco A, manter o bloqueio de demonstrações no build público. Reservar ao Marco B os testes de ativação pública com a origem real e a atualização das expectativas de navegação e sitemap.

### MG16 Validar a jornada integrada e concluir o Marco A

- Executar E01 a E15 em conjunto, incluindo E14 de tema, teclado e foco. Verificar que a sessão recuperada passa pela reconferência e pelas métricas. Comprovar o isolamento de simulações no build público.
- Revisar as 32 referências visuais e a matriz completa nos dois temas. Registrar acessibilidade, medições de desempenho disponíveis, desvios frente ao Stitch, correções e retestes. Validar critérios obrigatórios e CI da última revisão.
- Registrar o aceite do Marco A e as pendências do Marco B separadamente. Quando a Bancada estiver disponível, testar cancelar e confirmar a substituição da torre com periféricos e acessórios existentes, subtotais, selo, alteração de quantidades e retirada da revisão de origem.
