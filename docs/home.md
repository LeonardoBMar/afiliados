# KuroTech BR — Header, Footer e Homepage

**Contrato da Home integrada.** A rodada 9 da arquitetura de produto atualiza a especificação de 13 de dezembro de 2026. As 90 decisões registradas aqui descrevem a evolução do [MVP](mvp.md), com os termos do [glossário](../GLOSSARY.md). A entrega original da issue #25 é o ponto de partida. Os destinos entram em produção conforme sua disponibilidade.

## Identidade e posicionamento (Q1–Q6)

Ajudar a descobrir, comparar, montar e comprar computadores, componentes e periféricos. Priorizar o primeiro PC gamer e atender também estudo, trabalho, atualização e compra avulsa. Quem conhece o modelo desejado pode encontrá-lo diretamente. Explorar a Home não cria tentativa no Guiado.

**Percurso.** Cabeçalho → apresentação e busca → modos → vitrine → Radar → confiança → rodapé. Comunidade, contas de visitantes, compartilhamento da montagem e checkout interno ficam fora do piloto. Adiar publicidade, notícias e conteúdo editorial extenso. A sincronização automática com lojas vem após o piloto manual, conforme o [contrato de ofertas](ofertas.md).

Usar “PC”, “peças do PC”, “Quanto quer gastar?”, “Como prefere comprar?”, “Para que vai usar o PC?” e “Comprar”. Reservar detalhes técnicos para quem os solicitar.

Referências visuais do arquivo `stitch_obsidian_pc_studio.zip` — `1._home_vitrine_bento` e `1._home_tema_claro`. Usar o símbolo K próprio com KuroTech BR no cabeçalho e no rodapé. Iniciar em Obsidian. Lembrar a escolha entre Obsidian e Alabaster antes da primeira pintura.

### Ponto de partida da entrega original (issue #25)

A entrega original usou “Explorar por jogo” no espaço da busca, cards informativos e atalhos para Jogos, Radar de Ofertas e Como funciona. Ao ativar os destinos, seguir os contratos de busca e navegação abaixo.

Ao usar um atalho, manter os filtros da URL e o título de destino focado e visível abaixo do cabeçalho, inclusive quando a vitrine termina de carregar. Respeitar a rolagem manual e as mudanças de foco posteriores. Em telas baixas, reservar espaço para títulos de duas linhas.

As referências de ambos os temas orientam a grade pontilhada, o brilho no topo, o alinhamento da cápsula com os cards, os ícones dos modos e a barra de filtros. Manter ícones consistentes, preços monoespaçados e iluminação discreta. A Home preserva as capas dos dois jogos, as informações sobre preços e a curadoria antes do rodapé. As [ilustrações dos jogos e das torres](vitrine-imagens.md) e as [imagens do Radar](imagens-radar.md) têm origem documentada.

## Apresentação e modos (Q26–Q32)

Usar a mesma estrutura em Obsidian e Alabaster com os tokens de [DESIGN.md](../DESIGN.md). Centralizar título e apoio em até 768 px, com título de 56 px no desktop e variante móvel. Manter espaço livre, sem banners rotativos.

> **Encontre o PC ideal para você.**\
> Para jogar, estudar ou trabalhar. Compare preços, escolha um PC montado ou monte peça por peça.

Logo após a [busca central](#busca-compartilhada), usar dois cards inteiramente clicáveis com ícone, seta, foco visível e um único destino semântico. Dispensar rótulos de nível de experiência.

| Ordem | Título       | Apoio                                          | Ação               |
| ----- | ------------ | ---------------------------------------------- | ------------------ |
| 1     | Modo Guiado  | Encontre um PC para seu uso e orçamento.       | Encontrar meu PC → |
| 2     | Modo Bancada | Escolha cada peça e confira a compatibilidade. | Abrir bancada →    |

Dar maior contraste ao Guiado. A entrada direta deixa a finalidade e o teto em aberto. Se houver uma montagem ativa, usar “Continuar montagem” no card da Bancada e atualizar Minha Build no cabeçalho. Evitar outro bloco para retomada. Abaixo dos dois cards oferecer “Prefere um PC montado? Ver opções →” para `/busca?categoria=computador`.

Preferir fotos autorizadas dos modelos, artes autorizadas dos jogos e imagens ilustrativas de torres com iluminação de estúdio. Padronizar proporções por categoria e otimizar os arquivos locais com `next/image`. Identificar simulações conforme o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md).

Usar transições CSS discretas para bordas, superfícies, seleção de jogo, atualização de resultados, sugestões e troca de tema. Aplicar leve ampliação nas imagens de produtos e resposta ao pressionar botões. Respeitar a preferência por movimento reduzido e preservar o foco visível.

## Filtros e seleção da vitrine (Q33–Q43)

Em “Explore configurações”, alternar “Jogar” e “Estudar e trabalhar”. Preservar o orçamento nas trocas, retirando campos inaplicáveis. A exploração tem estado independente da tentativa do Guiado.

- **Jogar.** Reutilizar as capas panorâmicas em 16:9 do Guiado, com altura limitada, recorte por imagem, nome e seleção acessível. Começar com CS2 e Valorant. Usar uma coluna por jogo até quatro quando houver espaço. Para mais de quatro, oferecer acesso a todos. Omitir jogos sem cobertura, rótulos técnicos nas capas e promessas futuras.
- **Estudar e trabalhar.** Oferecer “Uso cotidiano” com “Aulas, vídeos e documentos” e “Multitarefa” com “Reuniões, planilhas e vários aplicativos”. Usar imagens coerentes com os ambientes. Omitir jogo, resolução, prioridade gráfica e FPS.
- **Filtros rápidos.** Usar “Todos”, “Até R$ 3 mil”, “Até R$ 4 mil”, “Até R$ 5 mil” e “Outro valor”. Para jogos, mostrar 1080p e oferecer “Mais FPS” ou “Melhor imagem”. Reservar seleção de GPU e outros filtros técnicos para Busca e Bancada.

Começar em Jogar com CS2, 1080p, Mais FPS e qualquer orçamento. A URL representa a seleção confirmada. Omitir padrões e validar com Zod. Normalizar entradas inválidas sem perder filtros válidos. Por exemplo, `/?jogo=valorant&orcamento=4500&prioridade=qualidade` usa reais na URL e 450000 centavos no domínio. Para centavos, usar ponto decimal na URL e vírgula na interface. Para estudo, um exemplo de estado é `/?uso=estudo&perfil=multitarefa&orcamento=3500`. Validar os parâmetros no mesmo contrato de [perfil de uso](adr/0010-modelar-perfis-de-uso-no-guiado.md) da entrada contextual. Nas páginas filtradas, testar também a exclusão da indexação para os novos parâmetros. Limpar filtros restaura os padrões sem alterar tema ou Minha Build.

Aplicar opções predefinidas imediatamente. Atualizar apenas os resultados da vitrine, o título e o estado dos controles. Preservar foco, rolagem e filtros restantes. Voltar, avançar e recarregar restauram a seleção. Ignorar respostas de consultas anteriores que cheguem atrasadas.

“Outro valor” abre um campo monetário contextual no desktop e um diálogo no celular. Aceitar um teto positivo com até duas casas decimais que possa ser representado com segurança em centavos inteiros. Validar enquanto a pessoa digita e explicar que o valor cobre apenas as peças do PC. Enter ou “Aplicar orçamento” confirma. Escape ou “Cancelar” mantém a seleção anterior.

Após os resultados, “Encontrar a melhor opção para mim →” leva ao [Guiado](modo-guiado.md) com finalidade, perfil, prioridade aplicável, teto confirmado se houver e preferência “Comparar”. Enviar explicitamente os valores padrão da vitrine. Solicitar teto ausente antes de confirmar. Abrir a página não envia respostas. A vitrine aceita exploração sem teto.

### Lista de configurações por peças (Q44–Q55)

Exibir até três configurações em linhas horizontais compactas no desktop e tablet. Alinhar miniatura, nome, resumo de processador, vídeo, RAM e armazenamento, desempenho aplicável, preço e “Ver configuração”. No celular, usar cards compactos com preço e desempenho lado a lado quando couberem. Em estudo e trabalho, destacar RAM, armazenamento e atividades comprovadas, sem pontuação artificial.

Junto ao título contextual, “Ver PCs montados →” abre a [Busca de PCs montados](pcs-montados.md) em `/busca?categoria=computador` com finalidade, perfil, prioridade e teto aplicáveis. Evitar uma segunda lista de PCs na Home.

Aplicar o [contrato de desempenho](personalizacao-e-desempenho.md). Para comparar FPS ou atribuir superioridade, exigir protocolo comparável comprovado entre todas as candidatas elegíveis. Ausências coincidentes de metodologia não bastam. Uma medição individual pode continuar válida no Guiado.

Usar somente versões publicadas e revisadas para o perfil, com todas as ofertas necessárias válidas e total dentro do teto, quando houver. Aplicar as regras de evidência, quantidades, expiração e total do [MVP](mvp.md) e do [ADR 0003](adr/0003-separar-revisao-tecnica-e-ofertas.md).

1. Determinar os destaques separadamente. Essencial tem o menor total. Em empate, vence o menor identificador persistente da configuração em ordem crescente, antes de remover duplicatas. Equilibrada segue a preferência editorial justificada para o perfil, com desempate por total e identificador estável. Desempenho exige evidência comparável de superioridade técnica. Preço alto não comprova desempenho.
2. Quando a mesma torre vencer em mais de um critério, manter um único resultado por configuração, com prioridade de rótulo Equilibrada, Essencial e Desempenho, nessa ordem. Não promover outra torre só para completar a lista. Se restar apenas uma, usar “Configuração disponível”.
3. Ordenar Essencial, Equilibrada e Desempenho. Destacar Equilibrada com borda de maior contraste, superfície elevada, selo “Custo-benefício” e ação principal sem aumentar a altura. Usar uma única legenda “Preço das peças no PIX, sem frete.” perto da lista. Informar as demais condições no detalhe e na transparência.
4. “Ver configuração” abre o detalhe com peças, ofertas, preço atualizado, desempenho aplicável, justificativa e evidências sob demanda, personalização na Bancada e PCs montados relacionados. Oferecer personalização conforme as regras de importação da Minha Build.

### Seleção independente do Radar (Q56–Q62)

Usar o título “Radar de Ofertas” e dois grupos, Periféricos e Componentes. Reservar PCs montados à Busca e à página própria. Em cada card compacto mostrar imagem, modelo, loja, preço no PIX, última conferência e afiliação aplicável. Condicionar percentual, valor anterior, mínima e alegações de atualização à evidência do [contrato de ofertas](ofertas.md).

Imagem e nome abrem o produto. “Comprar” reconfere a oferta e o destaque. “Outras lojas” compara ofertas. “+ Minha Build” aplica as regras da Busca, preserva página e rolagem, atualiza contador e oferece desfazer. Exigir confirmação em conflito.

Os filtros da vitrine não afetam o Radar. Entre os modelos elegíveis pela curadoria, selecionar a melhor oferta válida por modelo para a quantidade exibida, inclusive sem comissão. Comparar preço no PIX, conferência mais recente e identificador crescente, nessa ordem. Entre modelos, dar preferência a descontos comprovados com histórico comparável, depois à conferência mais recente e ao identificador estável. Nunca usar comissão. Preservar o limite de dois por categoria sem compensar ausências com a outra. “Ver todas” abre `/busca?ofertas=1`. A [Busca](busca.md) exibe a melhor oferta válida por modelo sem limite de quatro, com filtros separados de promoção, destaque, mínima de 30 ou 90 dias e cupom.

### Estados e recuperação

Separar consultas, limites de `Suspense` e recuperação de falhas por seção. Reservar espaço para os resultados desde o carregamento inicial. Servir o conteúdo principal por Server Components e limitar a interatividade às folhas necessárias. Adiar o carregamento de comparações avançadas, gráficos, editores e painéis até que sejam necessários. Uma falha comercial preserva a busca e a navegação.

| Condição                            | Resultado observável                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Carregamento inicial ou atualização | Esqueleto com dimensões próximas ao conteúdo na primeira carga. Nas trocas, indicar atualização sem atribuir resultados antigos ao novo filtro. |
| Orçamento insuficiente              | Mostrar o menor total disponível e a diferença como referência. Oferecer “Alterar orçamento” e outros perfis.                                   |
| Indisponibilidade                   | Explicar que falta uma opção completa, oferecer alternativas e omitir total parcial e diferença.                                                |
| Sem cobertura técnica ou medição    | Sugerir outro perfil na ausência de cobertura. Se faltar apenas a medição, manter a configuração adequada e omitir o número.                    |
| Catálogo vazio ou Radar vazio       | Explicar a ausência de dados na seção afetada. Preservar o restante da navegação.                                                               |
| Falha temporária                    | Oferecer “Tentar novamente” na seção afetada sem reiniciar os filtros ou as demais consultas.                                                   |
| Imagem ausente                      | Preservar as dimensões e usar ilustração neutra da categoria.                                                                                   |

## Cabeçalho e navegação (Q7–Q17)

Usar a mesma cápsula nas páginas públicas, inclusive institucionais, centralizada também nas telas mais largas. Ordem no desktop — marca, Montar PC, Periféricos, Ofertas, tema, busca e Minha Build. Periféricos tem destino próprio sobre o catálogo comum. Ofertas abre `/busca?ofertas=1`. Componentes fica nas categorias da Busca. Destacar Minha Build como principal botão visual.

Indicar a marca na Home e Periféricos na seção própria. Marcar Montar PC no Guiado, na Bancada e na Busca filtrada exclusivamente pela categoria de PCs montados. Ao limpar essa categoria, indicar Busca na consulta geral. Na busca de ofertas, manter Ofertas ativo mesmo com filtros de categoria.

- **Cápsula flutuante.** Manter o cabeçalho visível a 16 px do topo, com largura máxima de 1280 px, altura aproximada de 64 px, borda de 1 px, fundo translúcido e desfoque. Aumentar a opacidade ao rolar.
- **Montar PC.** Abrir a lista de Modo Guiado, Modo Bancada e [PCs montados](pcs-montados.md) por clique, Enter ou Espaço. Passar o ponteiro apenas realça o controle. Marcar a seção ativa. Fechar ao escolher um destino, clicar fora ou pressionar Escape. Escape devolve o foco ao botão. Usar ícones e apoios curtos, respectivamente “Encontre o PC ideal para você”, “Escolha peça por peça” e “Compare computadores completos”.
- **Aparência.** Usar o seletor segmentado de lua e sol do catálogo. Guardar a preferência em cookie e sincronizar tema e `theme-color` em todas as páginas públicas antes da pintura, preservando a pré-renderização e o cache compartilhado.
- **Adaptação.** A partir de 1024 px, usar a navegação completa quando couber. No tablet, manter marca, busca, tema, Minha Build e menu. No celular, mover o tema para o menu e usar ícones com nomes acessíveis para busca, Minha Build e menu. Preservar K e KuroTech BR enquanto houver espaço. Sob zoom intenso, reduzir a marca ao K com nome acessível completo.
- **Menu móvel.** Usar um diálogo nativo lateral à direita de até 360 px, com fundo escurecido, rolagem externa bloqueada e foco contido. Incluir Modo Guiado, Bancada, PCs montados, Periféricos, Ofertas, Minha Build, Como funciona e aparência. Permitir fechar pelo botão, pelo fundo, por Escape ou pelo gesto de retorno compatível e devolver o foco ao acionador. Reservar a parte inferior para o total contextual na Bancada, sem barra de navegação fixa.

### Busca compartilhada

**Pesquisa global (Q18–Q25).** Manter o campo central da Home de até 672 px com botão “Buscar”, foco visível e texto “Buscar placa de vídeo, mouse, PC ou jogo...”. No celular, usar “Buscar produtos ou jogos...”. Disponibilizar a busca pelo cabeçalho também no Guiado e na Bancada. A seleção de peça iniciada por uma posição usa a busca contextual.

A [especificação de Busca e Filtros](busca.md) detalha os resultados. Na própria tela de Busca, o atalho do cabeçalho foca o campo principal existente.

A Busca funciona de forma independente e como seletor para a Bancada e o Guiado. Componentes, periféricos, acessórios e PCs montados são produtos do [catálogo](catalogo.md) com ofertas próprias. Configurações revisadas são composições de peças. A consulta e a compra avulsa dispensam uma montagem conforme o [ADR 0007](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md).

Abrir a busca do cabeçalho em diálogo e apresentar as sugestões da Home junto ao campo. No celular, usar tela cheia em ambos. Compartilhar a lógica e os atalhos Ctrl+K e ⌘K. Com o campo vazio, mostrar até cinco buscas recentes locais com opção de limpar, categorias, jogos e sugestões editoriais. Só indicar popularidade com dados reais. Respeitar campos em edição e diálogos ativos. Incluir “Explorar todos os produtos”.

A partir de dois caracteres, aguardar 250 ms após a última edição e apresentar até oito sugestões agrupadas. Aceitar setas para navegar, Enter para escolher ou buscar, Escape para fechar e um botão × para limpar. Normalizar caixa, acentos e espaços, inclusive em “RTX4060” e “RTX 4060”. Abrir todos os resultados em `/busca?q=...`. Usar regras determinísticas para reconhecer modelo, categoria, teto, jogo ou finalidade. Mostrar imagem e preço verificado quando houver. A sugestão de produto abre o detalhe. Reservar ações comerciais, comparação e adição à montagem para os resultados completos.

Ao buscar pela Bancada, preservar categoria e origem, por exemplo `/busca?categoria=placa-de-video&origem=bancada`. Ao adicionar, voltar à posição anterior na montagem e recalcular valores e verificações de compatibilidade.

### Minha Build e navegação integrada (Q63–Q69)

Consultar, comparar, receber recomendação e comprar preservam a montagem. Adicionar, substituir e personalizar seguem as regras de importação e confirmação. O painel único ocupa até 440 px à direita no desktop e a tela inteira no celular. Coordenar menu, busca, montagem, ofertas, visão rápida e confirmações para que só a camada ativa receba interação.

Ao fechar ou voltar, recuperar foco, posição e filtros de origem. Selecionar pela Bancada retorna à posição da peça. Cancelar no Guiado restaura a recomendação. Confirmar personalização abre a Bancada. Voltar da loja preserva a página. O histórico não desfaz edições confirmadas.

O botão do cabeçalho abre o [painel da Minha Build](minha-build.md) sem sair da página. “Abrir na Bancada” leva ao [editor completo](bancada.md). A entrada direta da Bancada continua disponível em “Montar PC”. Com a montagem vazia, oferecer Guiado, Bancada e Busca.

O contador representa modelos distintos, incluindo periféricos. Ocultar zero e exibir “99+” acima de 99. Adicionar um item pela Home atualiza o contador e preserva a navegação. O contrato da Minha Build define quantidades, substituição, persistência e retorno à origem.

### Destinos e entrega progressiva

Usar `/`, `/modo-guiado`, `/bancada`, `/busca?categoria=computador`, `/perifericos`, `/busca`, `/busca?ofertas=1`, `/produto/[slug]` e `/configuracao/[slug]`. Manter filtros na URL. Reservar `/admin` para a operação interna. Enquanto faltarem destinos, demonstrar a navegação completa somente em desenvolvimento. Verificar links, seção ativa e retorno pelo histórico a cada entrega. Cada rota pública deve funcionar por acesso direto.

## Rodapé e confiança (Q75–Q81)

Usar o rodapé completo na Home, busca, periféricos, produtos, PCs montados, configurações revisadas e páginas institucionais. No Modo Guiado e na Bancada, usar a variante compacta com marca, copyright, privacidade e transparência comercial. A administração tem layout próprio.

No desktop, distribuir a grade de 12 colunas em 5/2/2/3. Passar para duas colunas no tablet e uma no celular, com os links visíveis, sem acordeões. Limitar a largura a 1280 px, usar 48 px de respiro vertical, 32 px entre grupos, superfície secundária e borda superior de 1 px. Usar títulos de 12 px em seminegrito, links de 14 px com foco visível e transição suave de cor e informações finais monoespaçadas de 12 px.

1. **Identidade.** Símbolo K e KuroTech BR, com link para a Home. “Compare preços, encontre o PC ideal e monte sua configuração com confiança.”
2. **Plataforma.** Modo Guiado, Modo Bancada, PCs montados, Componentes (Busca filtrada), Periféricos e Radar de Ofertas.
3. **Transparência.** Como escolhemos, Como comparamos preços, Links de afiliados, Lojas monitoradas e Histórico de preços quando disponível. Usar âncoras para as seções correspondentes.
4. **Institucional.** Sobre nós, Contato, Privacidade e Termos de uso.

Após a divisória, mostrar © com o ano corrente e KuroTech BR, seguido de “Brasil · R$ · PIX à vista”. Reservar fontes, horários de conferência e lojas monitoradas à Transparência e às ofertas. Distinguir sincronização e validade conforme o [ADR 0012](adr/0012-renovar-ofertas-por-observacao-comercial.md).

### Transparência comercial

Manter a declaração no rodapé completo e o acesso a `/transparencia` em ambas as variantes.

> O KuroTech BR pode receber comissão por compras realizadas através de links de afiliados. A comissão não influencia a ordem das ofertas nem nossas recomendações.

Em cada oferta com comissão, exibir “Link de afiliado” junto à ação antes do clique. Aplicar `rel="sponsored"` aos links comerciais pertinentes. Identificar a loja e indicar visualmente e de forma acessível que o destino abre em nova aba. Preservar a montagem e os filtros. Conferir a validade antes de encaminhar e pedir nova escolha se as condições mudarem. Destinos internos abrem na mesma aba.

Antes do rodapé da Home, agrupar três blocos em uma linha no desktop, com ícones discretos, superfície sutil e acesso à metodologia em `/como-funciona`.

- **Configurações revisadas** (escudo com verificação) — Peças avaliadas em conjunto.
- **Preços conferidos** (relógio) — Compare ofertas no PIX.
- **Compra nas lojas** (loja) — Finalize diretamente na loja.

### Conteúdo institucional e privacidade

Manter cinco páginas em código, versionadas no Git. Publicar somente canais ativos e informações verificadas. Omitir redes inativas, depoimentos fictícios, contadores sem dados, selos ou marcas sem autorização e newsletter sem operação.

- `/sobre` apresenta propósito, público e identidade. Em `/sobre#contato`, publicar o e-mail institucional quando disponível para correções, sugestões, dúvidas, assuntos comerciais e privacidade. Sem formulário ou central de suporte no piloto.
- `/como-funciona` explica seleção de peças, revisão, personalização, compatibilidade, perfis de uso e evidência de FPS. Em `#precos`, explicar cálculo, ordenação, validade e indisponibilidade. Incluir exemplos e fontes pertinentes.
- `/transparencia` explica em `#afiliados` como funcionam as comissões e a independência editorial, além de listar as lojas monitoradas.
- `/privacidade` descreve dados, finalidades, armazenamento, retenção, controles e direitos. Permitir limpar buscas e montagem locais. Minimizar métricas no servidor e manter contas administrativas no Supabase Auth. Começar sem rastreadores publicitários próprios ou ferramentas externas de rastreamento.
- `/termos` descreve condições de uso e responsabilidades. Antes do lançamento comercial, revisar termos, privacidade e eventuais mecanismos de consentimento conforme a operação efetiva.

#### Pendências antes do lançamento comercial

- Confirmar o responsável pela operação e publicar um e-mail institucional ativo para correções, sugestões, assuntos comerciais, dúvidas e solicitações de privacidade. Vincular Contato no rodapé após validar o recebimento e definir quem responde.
- Validar as lojas realmente monitoradas e os vínculos de afiliado. Conferir divulgação da comissão, rótulos, destinos e condições contratuais antes de ativar as ofertas. Publicar na Transparência só as lojas verificadas.
- Confirmar a origem pública usada nos metadados. Inventariar o tratamento efetivo de dados, incluindo registros da hospedagem, prestadores, finalidade, retenção e procedimento para atender titulares. Revisar o aviso de privacidade, os termos e eventuais mecanismos de consentimento com base na operação efetiva.
- Quando busca, Minha Build, autenticação administrativa ou métricas forem integradas, atualizar o aviso com os dados e os controles implementados. Confirmar a limpeza de buscas e montagens locais e limitar as métricas aos dados necessários.

## SEO, desempenho e medição (Q82–Q87)

- **Título.** Monte seu PC e Compare Preços de Hardware | KuroTech BR
- **Descrição.** Encontre PCs para jogar, estudar ou trabalhar. Compare preços de componentes, periféricos e PCs montados e personalize sua configuração.
- **Estrutura.** Renderizar o conteúdo principal no servidor. Usar a chamada da Home como único H1. Usar H2 para modos, “Explore configurações”, resultados do perfil, “Radar de Ofertas” e confiança. Manter os níveis subordinados e títulos estruturais acessíveis mesmo quando ocultos visualmente.
- **Indexação.** Incluir a Home pública, entradas públicas do Guiado e da Bancada, Periféricos, produtos reais, configurações revisadas publicadas, Sobre, metodologia e transparência. Excluir busca interna, filtros, resultados personalizados, administração, catálogo de desenvolvimento e ambientes simulados. Usar URLs canônicas, metadados por página e `noindex` quando aplicável. Limitar o sitemap a destinos indexáveis e verificar acesso administrativo independentemente da indexação.
- **Identidade.** Usar JSON-LD `WebSite` com nome e URL oficial e `Organization` com dados verificados. Incluir Open Graph, Twitter Card, favicon K e ícones móveis. Preparar imagem social de 1200 × 630 px em Obsidian com símbolo K, KuroTech BR e torre com iluminação de estúdio. Reservar dados estruturados de produtos e ofertas às páginas correspondentes com conteúdo comercial real.

Medir de forma agregada abertura do Guiado, início da Bancada, buscas e buscas vazias, acesso a montados, finalidade escolhida, abertura de configurações, adições, personalização e saídas do Radar. Distinguir interesse, saída e venda atribuída. Preservar a contagem de tentativas do Guiado. Conferir [metas e validação](#testes-e-critérios-de-aceite) em cada entrega.

## Direção visual e responsividade (Q70–Q74)

Seguir o [ADR 0002](adr/0002-design-system-proprio.md) e reutilizar as primitivas do projeto. Usar até 1280 px de conteúdo, 24 px entre cards e 64 px entre seções. Adaptar a grade ao espaço útil e ao zoom, sem carrossel obrigatório ou rolagem horizontal da página.

| Elemento         | Celular                                                  | Tablet              | Desktop            |
| ---------------- | -------------------------------------------------------- | ------------------- | ------------------ |
| Margens          | 16 px                                                    | 24–32 px            | 32 px              |
| Título principal | 32 px                                                    | 56 px quando couber | 56 px              |
| Cabeçalho        | K, nome quando couber, busca, Minha Build e menu lateral | Compacto            | Completo           |
| Busca            | Tela cheia ao interagir                                  | Central             | Central            |
| Modos            | 1 coluna                                                 | 1 ou 2 colunas      | 2 colunas          |
| Jogos iniciais   | 2 ou 1 coluna                                            | 2 colunas           | 2 colunas          |
| Vitrine          | Cards compactos                                          | Linhas adaptadas    | Linhas horizontais |
| Minha Build      | Tela cheia                                               | Lateral             | Lateral            |
| Radar            | 1–2 colunas                                              | 2 colunas           | 4 colunas          |
| Confiança        | 1 coluna                                                 | 2–3 colunas         | 3 colunas          |
| Rodapé           | 1 coluna                                                 | 2 colunas           | 4 colunas          |

Usar artes panorâmicas de jogos em 16:9 e imagens de hardware em 4:3. Torres ilustrativas em três quartos com luz de estúdio, produtos centralizados em fundo neutro e fiéis ao modelo. Identificar ilustrações, evitar excesso de iluminação RGB, reaproveitar arquivos nos dois temas quando possível e registrar origem e autorização dos ativos.

Usar SVG próprio para o K. Adotar `lucide-react` na primeira entrega para uniformizar os ícones funcionais. Referências — Search, PcCase, WandSparkles, Wrench, Tag, Sun, Moon, Menu e ExternalLink. Manter nomes acessíveis nos controles. Usar CSS e tokens de 120 ms para estados, bordas e filtros e 220 ms para menu, diálogo e superfícies. Dispensar biblioteca de animação.

## Integração incremental (Q88–Q90)

Evoluir os contratos, componentes e testes da Home existente. Verificar cada integração com dados simulados em desenvolvimento. Ativar o destino público somente quando funcional e com dados adequados. A sequência local depende das entregas compartilhadas do [roadmap integrado](roadmap.md). M03 e M04 fornecem navegação, painel e busca. M10 reúne esses destinos, a vitrine, o Radar e a validação de ponta a ponta.

1. Cabeçalho global e navegação compartilhada.
2. Minha Build e painel lateral.
3. Busca global e sugestões.
4. Apresentação e cards dos modos.
5. Seleção de finalidade na vitrine.
6. Linhas de configurações e desempenho comprovado.
7. Integração com Guiado e Bancada.
8. Acesso contextual a PCs montados.
9. Radar comercial integrado.
10. Rodapé e conteúdo institucional.
11. SEO, métricas e acessibilidade.
12. QA visual e jornadas completas.

### Histórico do plano inicial da Home

Cada linha descreve uma entrega verificável. A ordem numérica orienta o planejamento. A coluna de dependências permite trabalhar em paralelo. Concluir uma interface com simulações em desenvolvimento não libera dados fictícios nem destinos incompletos ao público.

| Etapa | Resultado a verificar                                                     | Depende de                                  |
| ----- | ------------------------------------------------------------------------- | ------------------------------------------- |
| 01    | K, ícones e tema persistente sem flash ao recarregar                      | Base atual                                  |
| 02    | Cabeçalho desktop com menu operável por teclado e retorno de foco         | 01                                          |
| 03    | Menu móvel com foco contido, fechamento e retorno ao acionador            | 02                                          |
| 04    | Rodapé completo e compacto nos dois temas, com declaração comercial       | 01                                          |
| 05    | Cinco páginas institucionais e navegação pelas âncoras existentes         | 04                                          |
| 06    | Home com chamada, busca integrada quando disponível e cards de montagem   | 02, 03, 04                                  |
| 07    | Contratos Zod, consultas de vitrine e cenários determinísticos com testes | Base atual                                  |
| 08    | Jogos, prioridade e orçamento restauráveis pela URL e pelo histórico      | 06, 07                                      |
| 09    | Vitrine sem duplicatas, com estados alternativos e recuperação de erro    | 08                                          |
| 10    | Radar independente com componentes e periféricos, validade e afiliação    | 06, 07 e contratos de ofertas e periféricos |
| 11    | Blocos de confiança ligados à metodologia                                 | 05, 06                                      |
| 12    | Metadados, indexação e prévia social da Home                              | 06                                          |
| 13    | Validação integrada, evidências e ajustes visuais                         | 01 a 12                                     |

Seguir o [fluxo de issues](agents/issue-tracker.md) após confirmação final. Por ticket, documentar escopo, dependências e aceite, trabalhar em branch própria com `/implement` e TDD, fazer commits atômicos, executar as validações do [AGENTS.md](../AGENTS.md) e registrar evidências. Para interface ou jornada, executar `/qa-review` com o revisor independente e OpenCode Browse. Abrir PR, executar `/code-review`, corrigir e retestar. Conferir CI no último commit e autorização antes do merge.

## Testes e critérios de aceite

Seguir o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Injetar fonte e relógio, validar entradas e respostas com Zod e manter simulações identificadas apenas em desenvolvimento e testes. A configuração simulada atual de R$ 4.420 continua útil para os limites do Guiado. Ampliar a cobertura antes da construção da vitrine.

| Cenário ou ação                               | Aceite                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `full-showcase`, `two-builds`, `single-build` | Três destaques distintos quando comprovados. Se A vence Essencial e Equilibrada e B vence Desempenho, mostrar A como Equilibrada e B como Desempenho. Com um único resultado, usar o título neutro. Se A e B empatarem no menor total, A tiver o menor identificador e vencer Equilibrada, A aparece só uma vez e B não herda Essencial. Inverter a ordem de entrada mantém o resultado. |
| `over-budget`                                 | Uma torre de R$ 4.420 cabe no teto exato. Com R$ 4.419,99, informar que falta R$ 0,01.                                                                                                                                                                                                                                                                                                   |
| `unavailable`, `expired`                      | Ao atingir a validade efetiva, em até 24 horas, remover a oferta do cálculo. Sem substituta válida, retirar a torre e omitir o total incompleto.                                                                                                                                                                                                                                         |
| `empty-radar`, `partial-radar`                | Distinguir ausência de falha. Dois componentes e um periférico elegíveis geram três cards únicos. Trocar o jogo não altera o Radar.                                                                                                                                                                                                                                                      |
| `missing-image`, `slow-response`, `failure`   | Reservar espaço, manter a navegação e permitir recuperar só a seção afetada. Testar também catálogo vazio.                                                                                                                                                                                                                                                                               |
| `price-change`                                | Interromper a saída, explicar a mudança e exigir nova escolha. Simulações não encaminham para compras reais.                                                                                                                                                                                                                                                                             |
| Trocar rapidamente para Valorant e voltar     | A resposta atrasada não substitui a seleção vigente. Histórico e recarga preservam os filtros confirmados.                                                                                                                                                                                                                                                                               |
| Abrir o Guiado sem teto                       | Conservar perfil de uso e prioridade aplicável, pedir orçamento e não contar tentativa até o envio válido.                                                                                                                                                                                                                                                                               |
| Alternar para estudo com orçamento            | Manter o teto, retirar controles e dados de jogos e enviar o perfil correto ao Guiado ou a PCs montados.                                                                                                                                                                                                                                                                                 |
| Duas metodologias desconhecidas               | Omitir a comparação de FPS e o destaque sem evidência de superioridade.                                                                                                                                                                                                                                                                                                                  |
| Abrir “Ver todas” e voltar                    | Ver ofertas válidas fora da seleção do Radar. Recuperar a posição da Home e preservar a montagem.                                                                                                                                                                                                                                                                                        |
| Alternar tema e navegar                       | Recarregar no tema escolhido. Abrir e fechar menus com teclado, conferir foco e acessar todos os destinos publicados.                                                                                                                                                                                                                                                                    |

- **Automação.** Vitest cobre domínio, schemas, filtros, ranking e consultas. Testing Library cobre interações isoladas e Playwright Test cobre as jornadas completas. Cobrir carregamento, troca e persistência de tema, teclado, Escape, menu móvel e navegação conforme as entregas. Repetir os testes de comportamento na integração com a DAL.
- **QA visual.** Conferir Obsidian e Alabaster em 320 × 720, 375 × 812, 430 × 932, 768 × 1024, 1366 × 768, 1440 × 900 e 1920 × 1080. Incluir também larguras de 360, 390, 1024 e 1280 px. Para layout global, incluir 2560 px conforme a skill. Registrar a largura útil, zoom nativo de 200% e 400%, reflow, movimento reduzido, foco, textos longos, preços grandes, estados de erro e carga, persistência e comparação com os designs.
- **Aceite funcional.** Exigir navegação completa por teclado, zero erros de hidratação, erros inesperados no console, links internos quebrados ou rolagem horizontal indevida. Verificar rótulos de afiliado e conteúdo real nos metadados. Sem canal ou ativo autorizado, registrar a pendência antes da publicação correspondente.
- **Metas de laboratório.** Em build de produção, registrar rota, ambiente e condições reproduzíveis. Buscar Lighthouse Performance ≥ 90 e Accessibility, Best Practices e SEO ≥ 95, investigando regressões. Distinguir o que foi medido em produção do que só foi exercitado com simulações.
- **Experiência real.** Acompanhar LCP ≤ 2,5 s, CLS ≤ 0,1 e INP ≤ 200 ms quando houver tráfego suficiente. Registrar medições indisponíveis como pendentes.
