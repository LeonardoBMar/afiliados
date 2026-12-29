# Perfis de uso, PCs montados e comparação com peças

Contrato de produto aprovado na rodada 7. As 65 decisões ampliam o [MVP](mvp.md) e a jornada inicial de [jogos por peças](modo-guiado.md). Descrevem a evolução a implementar conforme os ADRs [0010](adr/0010-modelar-perfis-de-uso-no-guiado.md) e [0011](adr/0011-reconferir-o-pc-montado-como-produto.md).

## Perfis de uso (Q1–Q12)

Priorizar o público gamer e incluir estudo e trabalho doméstico. Perguntar “Para que você vai usar o PC?” no próprio Guiado. Mostrar progressivamente apenas os campos aplicáveis. Preencher o contexto quando a origem já identificar jogo, finalidade ou preferência de compra. Permitir mudar de perfil sem exigir conhecimento técnico.

| Finalidade          | Necessidades iniciais                                   | Apresentação                                                                                                                                               |
| ------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jogar               | CS2 ou Valorant em 1080p, com Mais FPS ou Melhor imagem | Quatro perfis. Preservar as capas e as [regras de evidência](personalizacao-e-desempenho.md).                                                              |
| Estudar e trabalhar | Uso cotidiano ou multitarefa                            | Dois perfis. Mostrar preço, RAM, armazenamento e atividades comprovadas. Omitir jogo, resolução, prioridade gráfica e FPS inclusive no estado sem medição. |

Uso cotidiano abrange navegação, aulas, documentos, vídeos e e-mail. Multitarefa considera reuniões, planilhas, várias abas e aplicativos simultâneos. Admitir programação básica apenas com evidência. Avaliar processamento, memória, armazenamento, saídas de vídeo, conectividade, sistema pretendido, expansão e limitações. Priorizar vídeo integrado adequado quando dispensar uma GPU dedicada. Evitar notas de produtividade arbitrárias.

Usar contratos discriminados com Zod e TypeScript. Preparar expansão para criação de conteúdo, cargas profissionais especializadas e uso misto com jogos ocasionais. No piloto, expor só as duas finalidades atendidas e selecionar uma finalidade principal por consulta.

## Produto, entrega e prontidão (Q13–Q18)

Incluir PCs de mesa novos para jogos, estudo e trabalho. Excluir notebooks, servidores, estações profissionais especializadas, usados, recondicionados e compras corporativas em volume. Manter o PC vendido em conjunto como produto próprio do [catálogo](catalogo.md), com identificador, nome, fabricante ou integrador, modelo, imagens, composição, garantia, ofertas e avaliações. O preço da loja independe da soma das peças.

| Condição por oferta e vendedor | Interpretação                                                          |
| ------------------------------ | ---------------------------------------------------------------------- |
| Montado e configurado          | Componentes instalados e sistema utilizável nas condições anunciadas   |
| Montado sem sistema            | Hardware montado, instalação de sistema necessária                     |
| Montagem parcial               | Identificar o componente cuja instalação cabe ao comprador             |
| Peças separadas                | Produtos para montar depois. Não apresentar como computador já montado |
| Montagem não confirmada        | Informação insuficiente. Impedir promessa de prontidão                 |

Reservar “Pronto para usar” aos casos verificados de montagem física concluída, componentes essenciais instalados, sistema utilizável com condição da licença informada, nenhuma instalação interna obrigatória e conteúdo conhecido. Indicar se inclui monitor, teclado e mouse. Priorizar montado e configurado, depois montado sem sistema. Montagem parcial exige aviso claro e aceitação. Respeitar a exigência explícita de um computador pronto.

## Composição e elegibilidade (Q19–Q25)

Referenciar os modelos do catálogo para processador, GPU ou vídeo integrado, placa-mãe, RAM e kits, armazenamento, fonte, gabinete e refrigeração. Registrar quantidades e inclusões. Distinguir composição exata, parcial e variável conforme possibilidade de substituição pela loja.

- **Publicar na Busca.** Exigir identificação suficiente de CPU, vídeo, RAM, armazenamento, informações mínimas de fonte e placa-mãe, condição de montagem, vendedor e oferta identificados. Sinalizar dados não confirmados. Manter sem publicação anúncios insuficientes para estabelecer os requisitos principais.
- **Recomendar no Guiado.** Exigir composição crítica verificada, adequação documentada ao perfil, oferta válida dentro do teto, montagem e situação do sistema conhecidas, vendedor aprovado e ausência de impedimento técnico conhecido. Priorizar composição exata ou garantias que sustentem todas as afirmações. Uma fonte identificada apenas pela potência não sustenta recomendação quando faltar confirmação dos requisitos relevantes.
- **Versionar.** Preservar o histórico da composição mesmo se o nome e o endereço comercial forem mantidos. Mudança técnica relevante exige nova revisão. Separar variantes selecionáveis, preços, ofertas e disponibilidade. Informar a seleção necessária quando o link não preservar a variante. Não prometer encaminhamento exato sem confirmação.

## Modalidades no Guiado (Q26–Q32)

Perguntar “Como prefere comprar?” com “PC montado”, “Peças separadas” e “Comparar”. Começar em Comparar, salvo origem explícita. Avaliar o mesmo teto inclusivo separadamente pelo PIX do computador e pelo total das peças. Mostrar uma recomendação principal e, quando elegível, uma alternativa comercial acessível sem duplicar listas na primeira tela.

Em Comparar, favorecer inicialmente o PC montado adequado pela praticidade. Destacar a opção por peças diante de limitações relevantes, instalação interna ou diferença comercial importante. Evitar percentuais arbitrários para conveniência. Com preferência explícita, informar o impedimento naquela modalidade e oferecer a outra mediante escolha.

No PCM07, a instalação interna obrigatória e as limitações de prontidão do catálogo têm precedência sobre o argumento de preço. Se o PC estiver pronto e sem limitações, um PIX menor nas peças só muda o destaque com parecer editorial da fonte de dados, separado das respostas do usuário. Exigir fonte consultável e justificativa para o mesmo perfil, IDs e revisões do PC e da configuração, ofertas selecionadas e totais atuais. Por exemplo, o parecer pode documentar que a diferença cobre a montagem cotada para aquelas peças. A ordem das ofertas não interfere. Desconsiderar parecer ausente, inválido ou divergente, empate e comissão. A validação confere referências e valores, enquanto a revisão editorial confirma o conteúdo da fonte e a relevância para a pessoa. A diferença não garante economia final.

| Em Comparar                     | Resultado                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| Ambas elegíveis dentro do teto  | Oferecer as duas. Identificar a principal e permitir alternar                                       |
| Apenas uma dentro do teto       | Recomendar a elegível. Identificar a outra como indisponível ou acima do teto conforme o motivo     |
| Ambas acima do teto             | Informar orçamento insuficiente, menor valor disponível e diferença                                 |
| Ambas indisponíveis             | Informar indisponibilidade sem total parcial                                                        |
| Uma acima e outra indisponível  | Mostrar o menor valor conhecido e indicar qual modalidade está indisponível                         |
| Falha técnica em uma modalidade | Informar falha e permitir seguir com a outra quando válida. Não concluir falta de oferta pela falha |

## Comparação (Q33–Q39)

Na visão compacta, destacar diferenças de preço, CPU, GPU, memória, armazenamento, montagem, sistema, número de lojas e desempenho ou atividades aplicáveis. Oferecer detalhamento por componente, evidência e condição comercial. Classificar a relação entre os PCs.

- **Mesmos componentes** exige correspondência exata dos modelos internos e quantidades.
- **Configuração semelhante** exige características técnicas comparáveis verificadas, mesmo com modelos diferentes.
- **Mesmo objetivo** indica adequação ao mesmo perfil, sem presumir equivalência de hardware.

Comparar valores verificáveis no PIX. Distinguir hardware, serviços incluídos, licença, montagem, fretes por destino, periféricos, custos separados e valores desconhecidos. Com R$ 4.490 pelo PC e R$ 4.220 pelas peças, informar diferença de R$ 270 antes de montagem e frete. Não prometer economia final. Omitir a diferença se faltar um preço. Atualizar contagem de lojas pelas escolhas, distinguindo vendedores quando relevante.

Mostrar prazo, responsável, cobertura e condições de garantia comercial apenas quando documentados e indicar onde consultar lacunas. Comparar FPS só com evidência aplicável a ambas as composições e testes comparáveis. Preservar uma referência individual válida sem alegar ganho. Avaliar atividades nos perfis sem jogo.

## Personalização (Q40–Q45)

“Personalizar na Bancada” cria uma configuração por peças. Mostrar valores atuais do PC e das peças e informar a mudança da modalidade de compra antes de confirmar. Aplicar as proteções de importação da [Minha Build](minha-build.md). Comprar ou comparar o PC e cancelar uma importação preservam a montagem.

| Composição   | Ação permitida                                                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Exata        | Copiar modelos conhecidos. Com oferta individual ausente, mostrar subtotal e pendências, permitindo abrir a Bancada sem calcular economia |
| Parcial      | Oferecer configuração semelhante somente com referência revisada                                                                          |
| Variável     | Explorar configurações semelhantes identificadas como alternativas próprias                                                               |
| Insuficiente | Consultar detalhes ou a loja quando houver publicação elegível. Nunca preencher modelos por suposição                                     |

Separar “Comprar PC”, “Personalizar na loja” quando o configurador e o destino forem confirmados e a conversão para peças. Preservar a identificação histórica do produto e da revisão, diferenças, preço atual e acesso ao original. Permitir restaurar a composição exata após conferência. Indicar retirada ou mudança de revisão.

## Produto, navegação e comparação técnica (Q46–Q54)

Especializar `/produto/[slug]`. Apresentar nome, imagens, preço, compra, montagem e sistema, adequação ao perfil, desempenho aplicável, principais componentes, comparação entre vendedores e com peças, personalização, especificações e garantia. Usar galeria comercial quadrada com fotos autorizadas do modelo, frente, lateral, interior, conexões e embalagem quando disponíveis. Identificar ilustrações. Basear possibilidades de expansão nas mesmas regras da [Bancada](bancada.md).

Na ficha, “Comparar com peças” recota a composição exata como peças novas e mantém a oferta do vendedor escolhido. A comparação não grava dados na Minha Build. Se faltar preço, mostrar o subtotal e as pendências sem calcular diferença. A troca de vendedor descarta a comparação anterior. “Personalizar na Bancada” preserva perfil, teto e itens reaproveitados aplicáveis da Minha Build. Se não houver perfil ou teto, manter a ausência. A prévia mostra as condições recalculadas antes de confirmar. A compra integral continua independente.

No M08, “PCs montados” em “Montar PC” abre a [Busca](busca.md) em `/busca?categoria=computador`. O mesmo filtro de categoria está disponível na pesquisa geral. Usar a mesma consulta, grade, ordenação, paginação e comparação. Preservar a finalidade, o perfil e o teto aplicáveis nas entradas contextuais. Manter a Busca e seus filtros fora da indexação e do sitemap.

Adiar a rota `/pcs-montados` e dispensar redirecionamento no M08. Reavaliar uma página editorial indexável quando houver cobertura real e conteúdo próprio, como seleções por perfil com critérios documentados.

Filtrar finalidade, preço, CPU, vídeo, RAM, armazenamento, montagem, sistema, composição, conectividade, lojas, vendedores, disponibilidade e desempenho comprovado. Comparar até quatro PCs com opção de destacar diferenças e marcar campos desconhecidos. Tratar o PC inteiro como indivisível. Apenas a conversão confirmada importa componentes para a montagem. Adiar favoritos.

## Avaliação e cobertura (Q55–Q57)

Verificar produto, revisão, composição, perfil, entrega, oferta e teto. Ordenar candidatos da modalidade por preferência editorial justificada, preço e ID estável. Considerar montagem, sistema, identificação das peças, qualidade documentada, expansão, conectividade, condições comerciais e custo. Comissão, preço isolado e maior FPS isolado não definem a recomendação.

Para abrir o piloto, cobrir os seis perfis com pelo menos uma configuração por peças revisada, publicada e comercialmente disponível por perfil. Permitir reutilizar a composição com avaliação própria para cada necessidade. Priorizar cobertura também com PCs montados, sem condicionar o lançamento à presença dos dois formatos. Promover comparação onde houver cobertura real.

## Reconferência e painel (Q58–Q61)

Aplicar o [ADR 0011](adr/0011-reconferir-o-pc-montado-como-produto.md) e a [validade efetiva da oferta](ofertas.md), limitada a 24 horas desde a observação comercial. Conferir diariamente na operação manual. Mudança de composição interrompe a saída mesmo pelo mesmo preço. Suspender a recomendação afetada até nova avaliação. Preço novo por si só dispensa repetir testes técnicos.

Usar a mesma administração para identificação, composição, variantes, entrega, avaliações por perfil, desempenho, vendedores e ofertas. Preservar autoria, concorrência e histórico de revisão.

## Métricas e aceite (Q62–Q64)

Contar uma tentativa por consulta confirmada. Alternar resultados, abrir comparação, consultar peças ou visitar várias lojas preserva a tentativa. Novo perfil ou teto confirmado em nova consulta inicia outra. Separar preferência inicial, comparação, alternâncias, desfechos, saídas e abandono por modalidade. Deduplicar a saída geral por tentativa, mesmo com saídas nas duas opções. Medir cobertura por finalidade e personalização de montados. Separar intenção de compra e vendas atribuídas.

Na demonstração, contar a preferência na confirmação e a comparação quando apresentada. A importação confirmada registra abertura da Bancada na modalidade de origem. Registrar abandono por modalidade quando a pessoa interrompe uma consulta com preferência explícita ou quando a tentativa vence após 24 horas sem saída nem importação da recomendação visitada. Cancelar a prévia não encerra a tentativa.

Validar com simulações determinísticas, testes de domínio, componentes e jornadas. Cobrir entrada sem jogo e sem FPS, entrada direta por jogo, todas as combinações de teto, indisponibilidade e falha parcial, ausência de sistema, montagem parcial, composição variável ou alterada, modelo desconhecido, falta de preço, conversão com recálculo, cancelamento sem alteração e deduplicação entre modalidades.

## Sequência de entregas (Q65)

Esta sequência descreve a jornada do produto. O [roadmap integrado](roadmap.md) distribui a base de perfil em M01, o uso sem jogo em M07, as jornadas de montados em M08 e a validação conjunta em M10. Administração persistente e ativação real pertencem a M11 e M12.

1. Contratos de perfil de uso.
2. Fluxo de estudo e trabalho com simulações.
3. Produto montado, composição, revisão e oferta.
4. Busca e detalhes do computador.
5. Seleção de PCs montados elegíveis para recomendação por perfil.
6. Preferência de compra no Guiado.
7. Comparação comercial entre modalidades.
8. Personalização na Bancada.
9. Administração, reconferência e métricas.
10. Validação integrada de jornadas, temas e responsividade.
