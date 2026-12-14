# KuroTech BR — Header, Footer e Homepage

**Especificação aprovada · 13 de dezembro de 2026.** As seis rodadas cobrem 79 decisões. Este documento detalha a experiência pública do [MVP](mvp.md) com os termos do [glossário](../GLOSSARY.md). As regras comerciais e os casos de aceite do Modo Guiado continuam no MVP.

## Problema e resultado esperado

Quem vai montar o primeiro PC gamer precisa descobrir quais peças funcionam em conjunto, quanto custam e onde comprar. Pela Home, a pessoa consegue explorar torres revisadas por jogo e orçamento, entender os critérios de comparação e escolher entre orientação e montagem manual. A exploração é anônima e não gera uma tentativa do Modo Guiado.

**Percurso.** Cabeçalho → “Escolha as peças do seu primeiro PC gamer” → “Informe o jogo e seu orçamento para encontrar uma configuração de torre para jogar em 1080p” → busca → modos → jogos e filtros → vitrine → Radar → confiança → rodapé.

**Limite da entrega.** Inclui navegação, tema, Home, destaques do Radar, rodapé, cinco páginas institucionais e SEO. Busca completa, Modo Guiado, Bancada com Minha Build, periféricos, produto e detalhe de configuração terão especificações próprias. Os contratos de integração abaixo orientam a ativação de cada acesso. Comunidade, contas de visitantes, compartilhamento da montagem, checkout interno e sincronização automática com lojas ficam fora do piloto.

Referências visuais do arquivo `stitch_obsidian_pc_studio.zip` — `1._home_vitrine_bento` e `1._home_tema_claro`. Usar o símbolo K próprio com KuroTech BR no cabeçalho e no rodapé. Iniciar em Obsidian. Lembrar a escolha entre Obsidian e Alabaster antes da primeira pintura.

### Estado da entrega integrada (issue #25)

Enquanto a busca e os destinos de montagem estiverem indisponíveis, usar a área da busca para “Explorar por jogo”. O link leva ao título da vitrine e mantém os filtros. Os dois cards apresentam os modos e indicam que ainda estão em desenvolvimento. Na Home, a cápsula e o menu móvel oferecem atalhos para Jogos, Radar de Ofertas e Como funciona. Ao ativar as integrações, seguir os contratos de busca e navegação abaixo.

As referências de ambos os temas orientam a grade pontilhada, o brilho no topo, o alinhamento da cápsula com os cards, os ícones dos modos e a barra de filtros. A Home mantém as decisões aprovadas para o piloto, incluindo os dois jogos, as informações sobre preços e a curadoria antes do rodapé. As [ilustrações dos jogos e das torres](vitrine-imagens.md) e as [imagens do Radar](imagens-radar.md) têm origem documentada.

## Composição da Home

Usar a mesma estrutura em Obsidian e Alabaster, com os tokens de [DESIGN.md](../DESIGN.md). A vitrine mostra opções para explorar. O Modo Guiado continua entregando uma única recomendação personalizada.

1. **Abertura.** Centralizar título e apoio em até 768 px. Usar o título de 56 px no desktop e a variante móvel em telas menores. Preservar espaço livre ao redor do texto, sem banners rotativos ou imagem de fundo.
2. **Busca.** Limitar o campo central a 672 px. Compartilhar com o cabeçalho as sugestões instantâneas agrupadas, a navegação por teclado, Escape, Ctrl+K ou ⌘K, estado vazio e acesso a todos os resultados.
3. **Modos de montagem.** Exibir dois cards inteiramente clicáveis, de mesma largura no desktop e empilhados no celular. O Modo Guiado vem primeiro, com maior contraste e ação “Começar agora”. O Modo Bancada usa “Abrir bancada”.
4. **Jogos.** Perguntar “Qual jogo você quer rodar?” e mostrar CS2 e Valorant com imagens panorâmicas, nome e seleção visível. Começar com CS2 ativo. Usar duas colunas no desktop e uma em celulares estreitos. Adaptar a grade a quatro colunas quando houver quatro jogos.
5. **Filtros rápidos.** Oferecer qualquer orçamento, tetos de R$ 3 mil, R$ 4 mil e R$ 5 mil ou valor personalizado. Permitir escolher fluidez ou qualidade de imagem em 1080p. Reservar filtros técnicos para a busca avançada.
6. **Configurações por jogo.** Mostrar até três opções revisadas e disponíveis que atendam aos filtros. Essencial prioriza o menor investimento, Equilibrada segue a avaliação editorial de custo-benefício e Desempenho exige comprovação da maior capacidade técnica. Cada opção traz imagem ilustrativa da torre, processador, vídeo, memória, armazenamento, total no PIX e “Ver configuração”. Exibir FPS apenas com medição comparável e fonte.
7. **Radar de Ofertas.** Destacar até dois periféricos e dois componentes, em quatro cards na horizontal no desktop. Em telas menores usar duas colunas ou uma conforme o espaço. Incluir imagem, categoria, modelo, loja, preço no PIX, horário de conferência, identificação de afiliado quando aplicável e acesso à oferta.
8. **Antes do rodapé.** Explicar a curadoria em três blocos curtos, “Configurações revisadas”, “Preços conferidos” e “Compra nas lojas”.

Preferir fotos autorizadas dos modelos, artes autorizadas dos jogos e imagens ilustrativas de torres com iluminação de estúdio. Padronizar proporções por categoria e otimizar os arquivos locais com `next/image`. Identificar simulações conforme o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md).

Usar transições CSS discretas para bordas, superfícies, seleção de jogo, atualização de resultados, sugestões e troca de tema. Aplicar leve ampliação nas imagens de produtos e resposta ao pressionar botões. Respeitar a preferência por movimento reduzido e preservar o foco visível.

## Filtros e seleção da vitrine

Começar com CS2, 1080p, fluidez e qualquer orçamento. A URL representa a seleção confirmada. Omitir padrões e validar com Zod. Normalizar entradas inválidas sem perder filtros válidos. Por exemplo, `/?jogo=valorant&orcamento=4500&prioridade=qualidade` usa reais na URL e 450000 centavos no domínio. Para centavos, usar ponto decimal na URL e vírgula na interface. Limpar filtros restaura os padrões sem alterar tema ou Minha Build.

Aplicar opções predefinidas imediatamente. Atualizar apenas os resultados da vitrine, o título e o estado dos controles. Preservar foco, rolagem e filtros restantes. Voltar, avançar e recarregar restauram a seleção. Ignorar respostas de consultas anteriores que cheguem atrasadas.

“Personalizar” abre um campo monetário contextual no desktop e um diálogo no celular. Aceitar um teto positivo com até duas casas decimais que possa ser representado com segurança em centavos inteiros. Validar enquanto a pessoa digita e explicar que o valor cobre apenas as peças da torre. Enter ou “Aplicar orçamento” confirma. Escape ou “Cancelar” mantém a seleção anterior.

Transferir os filtros confirmados ao Guiado para revisão. Sem teto, solicitar o orçamento antes de permitir o envio. A consulta da vitrine aceita ausência de teto e reutiliza a elegibilidade do Guiado sem alterar o contrato de orçamento obrigatório da recomendação.

### Destaques sem repetição

Usar somente versões publicadas e revisadas para o perfil, com todas as ofertas necessárias válidas e total dentro do teto, quando houver. Aplicar as regras de evidência, quantidades, expiração e total do [MVP](mvp.md) e do [ADR 0003](adr/0003-separar-revisao-tecnica-e-ofertas.md).

1. Determinar os destaques separadamente. Essencial tem o menor total. Em empate, vence o menor identificador persistente da configuração em ordem crescente, antes de remover duplicatas. Equilibrada segue a preferência editorial justificada para o perfil, com desempate por total e identificador estável. Desempenho exige evidência comparável de superioridade técnica. Preço alto não comprova desempenho.
2. Quando a mesma torre vencer em mais de um critério, manter um único card por configuração, com prioridade de rótulo Equilibrada, Essencial e Desempenho, nessa ordem. Não promover outra torre só para completar a grade. Se restar apenas uma, usar “Configuração disponível” e explicar a escolha.
3. Na grade completa, ordenar Essencial, Equilibrada e Desempenho. Destacar Equilibrada com borda de maior contraste, superfície elevada, identificação de custo-benefício e ação principal. Alinhar as alturas. Exibir “Total das peças no PIX, sem frete, montagem ou sistema operacional” junto ao valor.
4. “Ver configuração” abre o detalhe da torre, com composição, justificativa, evidências, ofertas por item, total atualizado e ação para copiar para Minha Build. Mostrar o acesso público quando a página estiver funcional.

### Seleção independente do Radar

Os filtros da vitrine não afetam o Radar. Selecionar a melhor oferta válida por modelo para a quantidade exibida, inclusive sem comissão. Comparar preço no PIX, conferência mais recente e identificador crescente, nessa ordem. Entre modelos, dar preferência a descontos comprovados com histórico comparável, depois à conferência mais recente e ao identificador estável. Nunca usar comissão. Preservar o limite de dois por categoria sem compensar ausências com a outra. “Ver todas” abre `/busca?ofertas=1`.

### Estados e recuperação

Separar consultas, limites de `Suspense` e recuperação de falhas por seção. Reservar espaço para os cards desde o carregamento inicial. Servir o conteúdo principal por Server Components e limitar a interatividade às folhas necessárias.

| Condição                            | Resultado observável                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Carregamento inicial ou atualização | Esqueleto com dimensões próximas ao conteúdo na primeira carga. Nas trocas, indicar atualização sem atribuir resultados antigos ao novo filtro. |
| Orçamento insuficiente              | Mostrar o menor total disponível e a diferença como referência. Oferecer “Alterar orçamento” e “Ver outros jogos”.                              |
| Indisponibilidade                   | Explicar que falta uma opção completa, oferecer alternativas e omitir total parcial e diferença.                                                |
| Catálogo vazio ou Radar vazio       | Explicar a ausência de dados na seção afetada. Preservar o restante da navegação.                                                               |
| Falha temporária                    | Oferecer “Tentar novamente” na seção afetada sem reiniciar os filtros ou as demais consultas.                                                   |
| Imagem ausente                      | Preservar as dimensões e usar ilustração neutra da categoria.                                                                                   |

## Cabeçalho e navegação

- **Cápsula flutuante.** Manter o cabeçalho visível a 16 px do topo, com largura máxima de 1280 px, altura aproximada de 64 px, borda de 1 px, fundo translúcido e desfoque. Aumentar a opacidade ao rolar.
- **Montar PC.** Abrir a lista de Modo Guiado e Modo Bancada por clique, Enter ou Espaço. Passar o ponteiro apenas realça o controle. Marcar a seção ativa. Fechar ao escolher um destino, clicar fora ou pressionar Escape. Escape devolve o foco ao botão.
- **Aparência.** Usar o seletor segmentado de lua e sol do catálogo. Guardar a preferência em cookie e sincronizar tema e `theme-color` em todas as páginas públicas antes da pintura, preservando a pré-renderização e o cache compartilhado.
- **Adaptação.** A partir de 1024 px, usar a navegação completa quando couber. No tablet, manter marca, busca, tema, Minha Build e menu. No celular, mover o tema para o menu e usar ícones com nomes acessíveis para busca, Minha Build e menu. Preservar K e KuroTech BR enquanto houver espaço. Sob zoom intenso, reduzir a marca ao K com nome acessível completo.
- **Menu móvel.** Usar um diálogo nativo lateral à direita de até 360 px, com fundo escurecido, rolagem externa bloqueada e foco contido. Incluir Modo Guiado, Bancada, Periféricos, Radar de Ofertas, Minha Build e aparência. Permitir fechar pelo botão, pelo fundo ou por Escape e devolver o foco ao acionador. Reservar a parte inferior para o total contextual na Bancada, sem barra de navegação fixa.

### Busca compartilhada

Abrir a busca do cabeçalho em diálogo e apresentar as sugestões da Home junto ao campo. No celular, usar tela cheia em ambos. Compartilhar a lógica e os atalhos Ctrl+K e ⌘K. Com o campo vazio, mostrar até cinco buscas recentes locais com opção de limpar, categorias, jogos e sugestões editoriais. Só indicar popularidade com dados reais.

A partir de dois caracteres, aguardar 250 ms após a última edição e apresentar até oito sugestões agrupadas. Aceitar setas para navegar, Enter para escolher ou buscar, Escape para fechar e um botão × para limpar. Normalizar caixa, acentos e espaços, inclusive em “RTX4060” e “RTX 4060”. Abrir todos os resultados em `/busca?q=...`.

Ao buscar pela Bancada, preservar categoria e origem, por exemplo `/busca?categoria=placa-de-video&origem=bancada`. Ao adicionar, voltar à posição anterior na montagem e recalcular valores e verificações de compatibilidade.

### Minha Build

Abrir diretamente a Bancada. Se estiver vazia, oferecer começar do zero ou pelo Modo Guiado. O indicador conta modelos distintos escolhidos, incluindo periféricos. Um kit ou várias unidades do mesmo modelo contam uma vez. Vídeo integrado e cooler incluído não somam itens. Ocultar zero e exibir “99+” acima de 99.

Guardar no `localStorage` um registro versionado com identificador da configuração de origem quando houver, identificadores dos modelos de componentes e periféricos, quantidades e instante da atualização. Validar com Zod ao restaurar e sincronizar entre abas do navegador. Consultar novamente produtos e preços e manter itens indisponíveis sinalizados.

Aplicar adições e mudanças de quantidade imediatamente. Permitir desfazer remoções. Explicar os impactos e pedir confirmação para substituir processador ou placa-mãe, importar sobre uma montagem existente ou limpar tudo. Se o preço mudar antes da saída para a loja, exigir nova escolha.

### Destinos e entrega progressiva

Usar `/`, `/modo-guiado`, `/bancada`, `/perifericos`, `/busca`, `/busca?ofertas=1`, `/produto/[slug]` e `/configuracao/[slug]`. Manter filtros na URL. Reservar `/admin` para a operação interna. Enquanto faltarem destinos, demonstrar a navegação completa apenas no catálogo de desenvolvimento. Verificar links, seção ativa e retorno pelo histórico a cada entrega.

## Rodapé e confiança

Usar o rodapé completo na Home, busca, periféricos, produtos, configurações revisadas e páginas institucionais. No Modo Guiado e na Bancada, usar a variante compacta com marca, copyright, privacidade e transparência comercial. A administração tem layout próprio.

No desktop, distribuir a grade de 12 colunas em 5/2/2/3. Passar para duas colunas no tablet e uma no celular, com os links visíveis, sem acordeões. Limitar a largura a 1280 px, usar 48 px de respiro vertical, 32 px entre grupos, superfície secundária e borda superior de 1 px. Usar títulos de 12 px em seminegrito, links de 14 px com foco visível e transição suave de cor e informações finais monoespaçadas de 12 px.

1. **Identidade.** Símbolo K e KuroTech BR, com link para a Home. “Escolha as peças do seu PC gamer, compare preços e monte com confiança.”
2. **Plataforma.** Modo Guiado, Modo Bancada, Periféricos, Radar de Ofertas e Explorar por jogo.
3. **Transparência.** Como escolhemos, Como comparamos preços, Links de afiliados e Lojas monitoradas. Usar âncoras para as seções correspondentes.
4. **Institucional.** Sobre nós, Contato, Privacidade e Termos de uso.

Após a divisória, mostrar © com o ano corrente e KuroTech BR, “Preços em R$ · PIX à vista” e “Preços conferidos manualmente”. Só contar lojas com dados reais. Em futuras integrações, indicar a última sincronização por fonte ou informar quando a atualização estiver indisponível.

### Transparência comercial

Manter a declaração no rodapé completo e o acesso a `/transparencia` em ambas as variantes.

> O KuroTech BR pode receber comissão por compras realizadas através de links de afiliados. A comissão não influencia a ordem das ofertas nem nossas recomendações.

Em cada oferta com comissão, exibir “Link de afiliado” junto à ação antes do clique. Aplicar `rel="sponsored"` aos links comerciais pertinentes. Identificar a loja e indicar visualmente e de forma acessível que o destino abre em nova aba. Preservar a montagem e os filtros. Conferir a validade antes de encaminhar e pedir nova escolha se as condições mudarem. Destinos internos abrem na mesma aba.

Antes do rodapé da Home, agrupar três blocos em uma linha no desktop, com ícones discretos, superfície sutil e acesso à metodologia em `/como-funciona`.

- **Configurações revisadas** (escudo com verificação) — Avaliamos as peças em conjunto para cada perfil de jogo.
- **Preços conferidos** (relógio) — Confira quando cada oferta foi verificada e compare os valores no PIX.
- **Compra nas lojas** (loja) — Você escolhe a oferta e finaliza a compra diretamente na loja.

### Conteúdo institucional e privacidade

Manter cinco páginas em código, versionadas no Git. Publicar somente canais ativos e informações verificadas. Omitir redes inativas, depoimentos fictícios, contadores sem dados, selos ou marcas sem autorização e newsletter sem operação.

- `/sobre` apresenta propósito, público e identidade. Em `/sobre#contato`, publicar o e-mail institucional quando disponível para correções, sugestões, dúvidas, assuntos comerciais e privacidade. Sem formulário ou central de suporte no piloto.
- `/como-funciona` explica seleção de peças, revisão, personalização, compatibilidade, perfis de jogo e evidência de FPS. Em `#precos`, explicar cálculo, ordenação, validade e indisponibilidade. Incluir exemplos e fontes pertinentes.
- `/transparencia` explica em `#afiliados` como funcionam as comissões e a independência editorial, além de listar as lojas monitoradas.
- `/privacidade` descreve dados, finalidades, armazenamento, retenção, controles e direitos. Permitir limpar buscas e montagem locais. Minimizar métricas no servidor e manter contas administrativas no Supabase Auth. Começar sem rastreadores publicitários próprios ou ferramentas externas de rastreamento.
- `/termos` descreve condições de uso e responsabilidades. Antes do lançamento comercial, revisar termos, privacidade e eventuais mecanismos de consentimento conforme a operação efetiva.

#### Pendências antes do lançamento comercial

- Confirmar o responsável pela operação e publicar um e-mail institucional ativo para correções, sugestões, assuntos comerciais, dúvidas e solicitações de privacidade. Vincular Contato no rodapé após validar o recebimento e definir quem responde.
- Validar as lojas realmente monitoradas e os vínculos de afiliado. Conferir divulgação da comissão, rótulos, destinos e condições contratuais antes de ativar as ofertas. Publicar na Transparência só as lojas verificadas.
- Confirmar a origem pública usada nos metadados. Inventariar o tratamento efetivo de dados, incluindo registros da hospedagem, prestadores, finalidade, retenção e procedimento para atender titulares. Revisar o aviso de privacidade, os termos e eventuais mecanismos de consentimento com base na operação efetiva.
- Quando busca, Minha Build, autenticação administrativa ou métricas forem integradas, atualizar o aviso com os dados e os controles implementados. Confirmar a limpeza de buscas e montagens locais e limitar as métricas aos dados necessários.

## SEO e compartilhamento da Home

- **Título.** Monte seu PC Gamer e Compare Preços | KuroTech BR
- **Descrição.** Escolha as peças do seu primeiro PC gamer, encontre configurações para CS2 e Valorant em 1080p e compare preços em lojas brasileiras.
- **Estrutura.** Renderizar o conteúdo principal no servidor. Usar a chamada da Home como único H1. Usar H2 para “Como você quer montar seu PC?”, “Qual jogo você quer rodar?”, “Configurações para [jogo selecionado]”, “Radar de Ofertas” e “Como funciona o KuroTech BR”. Os modos, as opções de torre e os três blocos de confiança usam H3. Preservar títulos estruturais para leitores de tela quando ocultos visualmente.
- **Indexação.** Incluir a Home pública, entradas públicas do Guiado e da Bancada, Periféricos, produtos reais, configurações revisadas publicadas, Sobre, metodologia e transparência. Excluir busca interna, filtros, resultados personalizados, administração, catálogo de desenvolvimento e ambientes simulados. Usar URLs canônicas, metadados por página e `noindex` quando aplicável. Limitar o sitemap a destinos indexáveis e verificar acesso administrativo independentemente da indexação.
- **Identidade.** Usar JSON-LD `WebSite` com nome e URL oficial e `Organization` com dados verificados. Incluir Open Graph, Twitter Card, favicon K e ícones móveis. Preparar imagem social de 1200 × 630 px em Obsidian com símbolo K, KuroTech BR e torre com iluminação de estúdio. Reservar dados estruturados de produtos e ofertas às páginas correspondentes com conteúdo comercial real.

## Direção visual e responsividade

Seguir o [ADR 0002](adr/0002-design-system-proprio.md) e reutilizar as primitivas do projeto. Usar até 1280 px de conteúdo, 24 px entre cards e 64 px entre seções. Adaptar a grade ao espaço útil e ao zoom, sem carrossel obrigatório ou rolagem horizontal da página.

| Elemento         | Celular     | Tablet              | Desktop   |
| ---------------- | ----------- | ------------------- | --------- |
| Margens          | 16 px       | 24–32 px            | 32 px     |
| Título principal | 32 px       | 56 px quando couber | 56 px     |
| Modos e jogos    | 1 coluna    | 2 colunas           | 2 colunas |
| Vitrine          | 1 coluna    | 2 colunas           | 3 colunas |
| Radar            | 1–2 colunas | 2 colunas           | 4 colunas |
| Confiança        | 1 coluna    | 2–3 colunas         | 3 colunas |
| Rodapé           | 1 coluna    | 2 colunas           | 4 colunas |

Usar artes panorâmicas de jogos em 16:9 e imagens de hardware em 4:3. Torres ilustrativas em três quartos com luz de estúdio, produtos centralizados em fundo neutro e fiéis ao modelo. Identificar ilustrações, evitar excesso de iluminação RGB, reaproveitar arquivos nos dois temas quando possível e registrar origem e autorização dos ativos.

Usar SVG próprio para o K. Adotar `lucide-react` na primeira entrega para uniformizar os ícones funcionais. Referências — Search, PcCase, WandSparkles, Wrench, Tag, Sun, Moon, Menu e ExternalLink. Manter nomes acessíveis nos controles. Usar CSS e tokens de 120 ms para estados, bordas e filtros e 220 ms para menu, diálogo e superfícies. Dispensar biblioteca de animação.

## Plano incremental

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
| `unavailable`, `expired`                      | Ao completar 24 horas, remover a oferta do cálculo. Sem substituta válida, retirar a torre e omitir o total incompleto.                                                                                                                                                                                                                                                                  |
| `empty-radar`, `partial-radar`                | Distinguir ausência de falha. Dois componentes e um periférico elegíveis geram três cards únicos. Trocar o jogo não altera o Radar.                                                                                                                                                                                                                                                      |
| `missing-image`, `slow-response`, `failure`   | Reservar espaço, manter a navegação e permitir recuperar só a seção afetada. Testar também catálogo vazio.                                                                                                                                                                                                                                                                               |
| `price-change`                                | Interromper a saída, explicar a mudança e exigir nova escolha. Simulações não encaminham para compras reais.                                                                                                                                                                                                                                                                             |
| Trocar rapidamente para Valorant e voltar     | A resposta atrasada não substitui a seleção vigente. Histórico e recarga preservam os filtros confirmados.                                                                                                                                                                                                                                                                               |
| Abrir o Guiado sem teto                       | Conservar jogo e prioridade, pedir orçamento e não contar tentativa até o envio válido.                                                                                                                                                                                                                                                                                                  |
| Alternar tema e navegar                       | Recarregar no tema escolhido. Abrir e fechar menus com teclado, conferir foco e acessar todos os destinos publicados.                                                                                                                                                                                                                                                                    |

- **Automação.** Vitest cobre domínio, schemas, filtros, ranking e consultas. Testing Library cobre interações isoladas na primeira necessidade. Introduzir Playwright Test na primeira jornada funcional de tema e navegação. Cobrir carregamento, troca e persistência de tema, teclado, Escape, menu móvel e navegação conforme as entregas. Repetir os testes de comportamento na integração com a DAL.
- **QA visual.** Conferir Obsidian e Alabaster em 320 × 720, 375 × 812, 430 × 932, 768 × 1024, 1366 × 768, 1440 × 900 e 1920 × 1080. Para layout global, incluir 2560 px conforme a skill. Registrar a largura útil, zoom nativo de 200% e 400%, reflow, movimento reduzido, foco, textos longos, preços grandes, estados de erro e carga, persistência e comparação com os designs.
- **Aceite funcional.** Exigir navegação completa por teclado, zero erros de hidratação, erros inesperados no console, links internos quebrados ou rolagem horizontal indevida. Verificar rótulos de afiliado e conteúdo real nos metadados. Sem canal ou ativo autorizado, registrar a pendência antes da publicação correspondente.
- **Metas de laboratório.** Em build de produção, registrar rota, ambiente e condições reproduzíveis. Buscar Lighthouse Performance ≥ 90 e Accessibility, Best Practices e SEO ≥ 95, investigando regressões. Distinguir o que foi medido em produção do que só foi exercitado com simulações.
- **Experiência real.** Acompanhar LCP ≤ 2,5 s, CLS ≤ 0,1 e INP ≤ 200 ms quando houver tráfego suficiente. Registrar medições indisponíveis como pendentes.
