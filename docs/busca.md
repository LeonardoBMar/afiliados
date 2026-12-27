# Busca e Filtros

Contrato aprovado na rodada 4 da arquitetura integrada. A tela 6 é a busca pública em `/busca` e também o seletor de peças do Guiado e da Bancada. Usar o [catálogo](catalogo.md), a [Minha Build](minha-build.md) e as regras do [ADR 0007](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md). Esta especificação descreve a experiência a implementar.

## Composição (Q1–Q5)

Preservar nos temas Obsidian e Alabaster a composição do desenho original, com [cabeçalho flutuante e rodapé completo](home.md), filtros laterais, campo de busca proeminente, contagem, ordenação, filtros ativos e produtos. Usar superfícies e bordas discretas, preços monoespaçados e evitar introduções e banners. Na Busca, o atalho do cabeçalho foca o campo existente.

Usar largura máxima entre 1.440 e 1.536 px, com lateral de 260 a 300 px. Manter os filtros acessíveis abaixo do cabeçalho ao rolar, inclusive quando excederem a altura disponível. Adaptar à largura útil e à legibilidade dos produtos.

| Espaço               | Filtros                    | Colunas da grade                |
| -------------------- | -------------------------- | ------------------------------- |
| Desktop amplo        | Lateral                    | 4                               |
| Desktop convencional | Lateral                    | 3                               |
| Notebook compacto    | Lateral compacta ou painel | 2 ou 3                          |
| Tablet               | Painel                     | 2 ou 3                          |
| Celular              | Painel                     | 2 ou 1 em telas muito estreitas |

Iniciar em grade. Permitir alternar para lista com especificações, preços e lojas alinhados e lembrar a preferência no navegador. No celular, manter acessíveis filtros com contagem, ordenação e visualização.

## Pesquisa compartilhada (Q6–Q12)

Abrir a busca livre em todo o catálogo publicado, sem filtros implícitos de tipo, marca ou preço. Compartilhar pesquisa entre Home, Header, Busca, Bancada e Guiado. Localizar componentes, periféricos, acessórios, PCs montados, configurações revisadas, categorias, marcas e jogos suportados.

- Normalizar caixa, acentos, espaços, abreviações, nomes comerciais, sinônimos e unidades. Reconhecer “rtx4060”, “4060 ti”, “r5 5600”, “gpu”, “ssd 1 tera” e “mouse sem fio”. Preservar diferenças entre modelos, sufixos e capacidades.
- Sugerir correções clicáveis mantendo o original. “ryzem 5600” pode sugerir “Ryzen 5600”. Nunca substituir silenciosamente o número do modelo.
- Aplicar as [sugestões compartilhadas](home.md#busca-compartilhada) a partir de dois caracteres, após 250 ms, com até oito opções agrupadas. Setas navegam, Enter escolhe ou pesquisa e Escape fecha. A seleção de produto abre seus detalhes e preserva a consulta anterior. Oferecer acesso a todos os resultados.
- Interpretar critérios inequívocos com regras determinísticas e atributos estruturados. Em “mouse até 300”, reconhecer categoria e teto. Em “ram ddr5 32gb”, reconhecer categoria, geração e capacidade total. Exibir os critérios reconhecidos e permitir removê-los. Preservar a consulta textual em caso de ambiguidade.
- Para CS2 e Valorant, oferecer configurações adequadas, PCs montados com evidência e “Encontrar meu PC ideal”. Preencher a finalidade Jogar e o jogo no [Guiado](modo-guiado.md). Pesquisar não cria tentativa.

## Filtros (Q13–Q21)

Ordenar os grupos por filtros aplicados, tipo, categoria, faixa de preço, marca, especificações, compatibilidade quando aplicável, disponibilidade, lojas e Radar. Permitir recolher grupos individualmente e abrir inicialmente os mais úteis. Oferecer os tipos Todos, Componentes, Periféricos, Acessórios, PCs montados e Configurações.

- Mostrar até nove marcas relevantes com logotipo, nome acessível e “Ver todas” com pesquisa. Separar fabricante do chip da marca da placa. Uma ASUS Dual com chip NVIDIA atende aos dois filtros simultaneamente.
- Permitir múltiplos valores nos grupos que os admitem. Combinar valores do mesmo grupo com OU e grupos distintos com E. Calcular as contagens com os demais grupos aplicados. Manter opções selecionadas visíveis mesmo com zero resultados.
- Combinar mínimo e máximo inclusivos em reais, campos editáveis, controle deslizante acessível por teclado e atalhos por categoria. Permitir digitar valores fora da faixa visual. Validar com o catálogo atalhos como R$ 100, R$ 200 e R$ 400 para mouse, R$ 1.500, R$ 2.500 e R$ 4.000 para placa de vídeo e R$ 3.000, R$ 5.000 e R$ 8.000 para PC montado.
- Usar os [atributos por categoria](catalogo.md#especificações-e-evidência-q11q16). Priorizar os mais úteis e oferecer “Mais especificações”. Mostrar, por exemplo, soquete e vídeo integrado para processadores, layout e switches para teclados, resolução, painel e frequência para monitores, CPU, GPU, RAM e armazenamento para PCs montados. Dados desconhecidos não confirmam um filtro.
- Remover critérios inaplicáveis ao mudar de categoria, informando a mudança e mantendo os comuns. Mostrar filtros ativos removíveis acima dos resultados. “Limpar filtros” mantém o texto e a categoria obrigatória de uma seleção contextual. O × do campo limpa o texto.

## Oferta representativa (Q22–Q25)

Mostrar um resultado por modelo com o menor PIX elegível e o número de outras lojas. Ao filtrar lojas, recalcular preço, faixa e ordenação somente com as ofertas dessas lojas. Se a oferta geral custa R$ 1.849 e a única loja selecionada cobra R$ 1.899, usar R$ 1.899. Para uma configuração por peças, exigir cobertura de todos os itens pelo conjunto de lojas selecionado.

Entre resultados igualmente relevantes, apresentar indisponíveis após os disponíveis. Preservar detalhes e adição à montagem com preço pendente. Omitir preço vencido e compra. “Em estoque” exige oferta válida. Aplicar faixa de preço exclui preços desconhecidos.

O atalho “Ofertas” e “Ver todas” do Radar abrem `/busca?ofertas=1` com todos os modelos que têm oferta válida, apresentando a melhor de cada modelo sem o limite de quatro da Home. Permitir filtrar por cupom disponível e mínima observada em 30 ou 90 dias quando comprovadas. Distinguir “Em promoção” com redução comprovada, “Destaques do Radar” com seleção automática entre modelos elegíveis pela [curadoria](ofertas.md) e “Menor preço em 90 dias” com histórico suficiente do modelo em condições comparáveis. Ocultar o último filtro sem histórico confiável.

## Resultados e comparação comercial (Q26–Q30)

Priorizar imagem, nome exato, até três atributos, preço no PIX, loja, outras lojas e ações. Exibir somente descontos comprovados. Reservar área quadrada para produtos, com escala consistente por categoria, fundo neutro, margens uniformes e produto inteiro centralizado com `object-contain`. Respeitar as proporções e alternativas do catálogo.

| Ação           | Efeito                                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Imagem ou nome | Abrir detalhes preservando a consulta                                                                                           |
| Comprar        | Reconferir a [oferta](ofertas.md) selecionada antes da saída                                                                    |
| + Minha Build  | Adicionar componente, periférico ou acessório elegível                                                                          |
| Adicionado     | Abrir a Minha Build destacando o item                                                                                           |
| + N lojas      | Abrir painel com vendedor, PIX, conferência, vínculo de afiliado e “Comprar” por oferta, sem seletor. Fechar restaura a posição |

Identificar a comissão antes da ação. Distinguir “PC montado”, com preço do computador, vendedor e “Ver PC”, de “PC para montar”, com soma das peças e “Ver configuração”. Personalizar o primeiro somente se a composição permitir. Oferecer Bancada para o segundo. Exibir FPS apenas com evidência comparável.

O atalho de [PCs montados](pcs-montados.md) abre `/busca?categoria=computador` com a categoria visível e removível. Usar a mesma grade e os filtros laterais ou móveis da tela 6 nos dois temas. Exibir os filtros técnicos e comerciais aplicáveis ao computador. Remover a categoria devolve a busca ao catálogo geral com a consulta e os filtros compatíveis. Preservar o estado público da lista ao recarregar, abrir um detalhe e voltar.

Distinguir o produto vendido inteiro da configuração revisada por peças. Abrir cada um no detalhe correspondente. Comparar até quatro PCs da mesma categoria. Comprar ou comparar preserva a montagem. Converter para peças exige confirmação.

## Seleção contextual (Q31–Q37)

| Entrada | Escopo e referência                             | Ação e retorno                                                                          |
| ------- | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| Livre   | Todas as categorias, Minha Build quando existir | “+ Minha Build” mantém a Busca, filtros, foco e rolagem                                 |
| Bancada | Categoria da posição e montagem ativa           | “Selecionar” ou “Substituir” retorna à posição da Bancada. Cancelar preserva a montagem |
| Guiado  | Categoria da troca e recomendação temporária    | “Trocar” abre a Bancada após confirmação. Cancelar recupera a recomendação sem gravar   |

Mostrar retorno, categoria, peça atual quando houver, custo conhecido e saldo do orçamento para o PC em uma faixa compacta. Na troca, calcular o efeito de substituir o item, incluindo diferença e novo total quando conhecidos. Aplicar as confirmações e as regras de quantidade da [Minha Build](minha-build.md).

Compartilhar com a [Bancada](bancada.md) as verificações de compatibilidade. Diferenciar Compatível, Atenção, Incompatível e Não verificado. Na busca livre, manter a relevância e indicar o resultado das verificações quando existir montagem. Na seleção pela Bancada ou pelo Guiado, começar com “Priorizar compatíveis”. Oferecer separadamente “Mostrar somente compatíveis”, que exige confirmação. Permitir pesquisar alternativas para uma futura troca de plataforma.

Permitir construir o PC por adições sucessivas na Busca, atualizando contador, subtotal e compatibilidade. Oferecer sugestão discreta da próxima peça quando pertinente, junto de “Ver montagem” e “Desfazer”, sem navegar automaticamente. Reservar a edição completa à Bancada.

### Seleção em desenvolvimento

Em `/bancada`, escolha ou troque uma peça na posição desejada. A Busca usa o diagnóstico da Bancada para avaliar a montagem proposta. Um resultado parcial não comprova compatibilidade. O vínculo por aba guarda a revisão da montagem e a confirmação retorna à posição de origem. A Busca livre conserva a ordem por relevância.

O Guiado usa a revisão e as ofertas da consulta nesta aba. A Busca guarda a posição e as chaves de recuperação em `sessionStorage`, recupera a composição apresentada e aplica a avaliação da Bancada sobre essa cópia. Ao escolher outra peça, a prévia compara o preço com a oferta selecionada, mostra pendências, conflitos e itens mantidos. Uma única confirmação importa a composição personalizada e abre a Bancada na linha da peça. A prévia perde a validade se a montagem ou as condições comerciais mudarem antes da confirmação. Cancelar recupera a entrada original do histórico quando disponível. Sem uma referência válida, ofereça recuperação pelo Guiado.

Somente o laboratório em `/design-system/minha-build` inicia os cenários do BUS08 com a Torre A, revisão 1, orçamento fictício de R$ 6.500,00 e pareceres simulados. A troca no laboratório gera uma prévia temporária sem importar a recomendação.

A referência de seleção e a preferência de compatibilidade duram até 30 minutos na aba. Filtrar ou recarregar não renova o prazo. Sem referência válida, a Busca remove a origem e mantém os filtros públicos. Veja as [capturas de seleção e confirmação](design-references/qa/bus08/) nos dois temas.

## Ordenação, comparação e navegação (Q38–Q41)

- Ordenar por relevância, menor preço, maior preço, maior desconto comprovado quando houver referências válidas ou nome de A a Z. Na relevância, priorizar correspondência exata, variante, termos, categoria e disponibilidade. Desempatar deterministicamente e ignorar comissão.
- Comparar até quatro modelos da mesma categoria em seleção independente da montagem. Oferecer controle em cada card elegível e barra inferior para remover, limpar e comparar. Mostrar imagens, modelos, preços, lojas, atributos lado a lado, diferenças destacadas, compatibilidade, compra e adição.
- Paginar em grupos de 24. Voltar à primeira página ao alterar filtros ou ordem. Restaurar página, filtros, posição e foco ao retornar de detalhes.
- Manter consulta, filtros, ordem e página na URL, como `/busca?q=rtx+4060`, `/busca?categoria=mouse&precoMax=300` ou `/busca?categoria=placa-de-video&origem=bancada`. Excluir a montagem, preços calculados, referências privadas e dados pessoais. Sem o contexto de origem, abrir a busca livre equivalente.

## Telas estreitas, estados e acessibilidade (Q42–Q44)

Aplicar filtros diretamente no desktop. No celular, abrir painel de tela cheia com alterações pendentes, limpeza e confirmação “Ver N produtos”. Fechar sem aplicar mantém a pesquisa anterior.

Reservar espaço dos cards no carregamento inicial e manter os resultados anteriores com indicação de atualização durante novas consultas. Distinguir ausência de correspondência, filtros restritivos, falta de estoque, ausência de compatibilidade confirmada, falha técnica e referência arquivada. Oferecer uma ação adequada, como remover o teto, revisar restrições ou tentar novamente sem perder a consulta.

Validar nos dois temas com teclado, toque, zoom de 200% e largura de 320 px. Garantir Ctrl+K e ⌘K, foco e retorno, anúncios de contagem, Escape, setas, campos alternativos ao slider e movimento reduzido. Manter controles acessíveis sem depender de cor ou do ponteiro sobre o item.

## Integração, indexação e métricas (Q45–Q47)

Validar os contratos de pesquisa com Zod e seguir o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Iniciar com simulações, depois PostgreSQL no Supabase com consultas indexadas. Avaliar mecanismo dedicado apenas com volume, latência e qualidade observados.

Excluir da indexação a busca interna, combinações de filtros, seleções contextuais e comparações personalizadas. Destinar a indexação a páginas públicas de produtos, configurações publicadas e categorias editoriais com conteúdo próprio quando existirem.

Agregar pesquisas, consultas sem resultados, filtros, acessos a produtos, adições, substituições iniciadas pela Bancada, comparações, saídas e recuperação após consulta vazia. Minimizar os dados, evitar registrar texto livre indiscriminadamente e manter as métricas separadas das tentativas do Guiado.

Consulte as [evidências de aceite do M04](aceite-m04.md) para rastrear os tickets, as medições e os limites da simulação.
