# Personalização do Modo Guiado e desempenho

Contrato da rodada 6 da arquitetura integrada. As 63 decisões orientam a evolução do [Guiado](modo-guiado.md), da [Busca](busca.md) e da [Bancada](bancada.md). A [Minha Build](minha-build.md) é a montagem ativa. O [ADR 0009](adr/0009-separar-medicoes-de-desempenho-da-recomendacao.md) separa medições, avaliações e recomendações.

## Experiência para jogos (Q1–Q6)

No percurso de jogos, manter as perguntas sobre jogo, teto e prioridade. A escolha de finalidade e modalidade segue o [contrato integrado](pcs-montados.md). O ramo de estudo e trabalho dispensa métricas de jogo. Começar com um jogo por consulta entre CS2 e Valorant e 1080p explícito, sem seletor de resolução. Preparar os dados para vários jogos por configuração e futuras resoluções de 1440p e 2160p. Adiar a escolha simultânea de jogos.

Usar “Mais FPS” e “Melhor imagem” em todas as interfaces. Manter fluidez e qualidade de imagem como conceitos de domínio. Apresentar uma recomendação principal, preço no PIX, desempenho, componentes individuais e compra na linha. Oferecer alternativas sob demanda e evitar parágrafos técnicos no resultado.

## Personalização (Q7–Q15)

“Personalizar meu PC” ao final da lista abre a Bancada com uma cópia da recomendação. Na linha de cada peça comercializada separadamente, expor a troca por ícone de setas opostas com nome acessível por categoria, identificável por foco, ponteiro e toque. Para soluções incluídas, oferecer adicionar placa dedicada ou escolher outro cooler.

Abrir diretamente a Busca contextual para trocar uma peça, mantendo temporariamente a composição recomendada, a posição escolhida, o perfil e o orçamento. Filtrar, comparar e consultar detalhes preservam a montagem ativa. Cancelar restaura recomendação, respostas, ofertas, foco e rolagem. A navegação pelo histórico não desfaz a personalização confirmada.

Mostrar diferença sobre a oferta efetivamente selecionada, custo do PC resultante e impacto no teto quando conhecidos. Só mostrar diferença de FPS se existirem medições comparáveis dos dois computadores completos. Um teste isolado da GPU não comprova o ganho no PC. Na ausência de evidência, manter preço e compatibilidade e omitir o ganho.

Unificar troca e importação em uma confirmação. Incluir mudanças de peças, valores conhecidos, conflitos, impacto sobre a montagem anterior e itens preservados. Confirmar abre a Bancada na posição da peça. A recomendação original continua independente, sujeita à reconferência do [ADR 0005](adr/0005-reconferir-as-ofertas-selecionadas.md).

## Transferência e recuperação (Q16–Q20)

Transferir identidade estável da configuração, revisão de origem, modelos, quantidades, kits, inclusões, ofertas escolhidas ainda válidas, perfil de uso, orçamento e referência da avaliação. Em Jogar, preservar jogo, resolução e prioridade. Em Estudar e trabalhar, transferir uso cotidiano ou multitarefa sem dados de jogo. Consultar novamente informações técnicas e comerciais. Excluir URLs de afiliados e preços antigos como verdade. Um identificador de tentativa não concede autorização.

| Estado                                    | Comportamento                                                                                                                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sem peças internas                        | Importar diretamente na ação geral, manter periféricos e acessórios opcionais e oferecer desfazer. A troca específica continua exigindo confirmação.                                            |
| PC idêntico                               | Evitar duplicações. Preservar ofertas válidas, “Já possuo”, periféricos e acessórios. Recuperar a referência de origem aplicável e informar diferenças antes de substituir perfil ou orçamento. |
| PC diferente                              | Comparar quantidades e custos, destacar peças reaproveitadas que sairão e preservar periféricos e acessórios. Reavaliar se outra aba mudou a base da confirmação.                               |
| Recomendação desatualizada antes da cópia | Reconferir e apresentar a situação atual antes de prosseguir.                                                                                                                                   |
| Oferta perdida após a cópia               | Manter o modelo com preço pendente e oferecer nova escolha.                                                                                                                                     |
| Revisão retirada                          | Retirar selo e evidências dependentes dessa revisão.                                                                                                                                            |
| Tentativa expirada ou falha de consulta   | Preservar a montagem importada. Permitir nova consulta sem perder escolhas.                                                                                                                     |

### Contrato da importação por peças

O Guiado e a seleção temporária da Busca usam [a mesma referência](../src/features/build/recommendation-import.ts) para identificar a avaliação pela origem (ID e revisão) e pelo perfil. A referência também contém o teto, o total apresentado e as peças com modelo, função, quantidade, tamanho de kit, inclusões e ID da oferta. O total serve para detectar mudanças. Nenhum preço, URL, identificador de tentativa ou segunda montagem é gravado na Minha Build.

A leitura no servidor recebe a referência e a montagem de base, reconfere o catálogo e calcula o impacto com as consultas da Minha Build. A integração deve fornecer as fontes da jornada e a avaliação das dependências para o conjunto proposto. Use `importRecommendation` para a ação geral. A prévia inclui a base, a proposta, o impacto e as linhas internas substituídas, inclusive alterações de quantidade. A confirmação repete a leitura e recusa uma prévia vencida. Em conflito ou falha de gravação, preserve o conteúdo atual e solicite uma nova prévia. Só avance para a Bancada após sucesso. A restauração exige a mesma origem. A troca específica de uma peça continua exigindo confirmação própria.

## Origem, revisão e desempenho (Q21–Q24)

Separar origem histórica, estado técnico e referência de FPS. A escolha de loja, o preço, o reaproveitamento do mesmo modelo e os periféricos sem impacto no teste preservam a composição. Alterar um componente interno ou quantidade exige reavaliação. Indicar incompletude quando faltar uma função necessária.

Procurar uma revisão publicada que corresponda exatamente aos modelos internos, quantidades, kits, inclusões, condições técnicas e perfil. Ao restaurar a original ou reconhecer outra configuração avaliada, aplicar a revisão correspondente e consultar sua evidência sem apagar a origem histórica. Preços e lojas ficam fora da identidade técnica.

Na simulação, cada revisão registra em `conditions` apenas os modelos com kit, funções incluídas ou revisão de hardware declarada. A ausência de uma entrada corresponde a uma peça avulsa sem inclusões nem revisão de hardware declarada. Compare essas condições com a ficha atual do modelo, independentemente da ordem das inclusões. Se mais de uma publicação corresponder à montagem e ao perfil, preserve a lista e os preços sem atribuir selo ou FPS. A origem não serve como desempate.

Para consultas por jogo sem prioridade explícita, a Busca usa o mesmo perfil inicial da vitrine (1080p, fluidez). A ordem dos perfis no catálogo não define o ajuste gráfico.

Um PC revisado pode não ter medição de FPS. Uma futura equivalência aprovada para desempenho pode sustentar uma referência sem conceder revisão técnica à montagem personalizada.

## Biblioteca de medições (Q25–Q32)

| Nível | Evidência                                           | Uso                                        |
| ----- | --------------------------------------------------- | ------------------------------------------ |
| A     | Teste válido da composição exata                    | FPS médios no piloto                       |
| B     | Equivalência de desempenho explicitamente validada  | Referência identificada em etapa posterior |
| C     | Adequação técnica documentada sem medição aplicável | Recomendar sem número de FPS no piloto     |
| D     | Evidência insuficiente                              | Excluir a candidata daquele perfil         |

Relacionar diversas medições por configuração e perfil. Preservar dados originais antes de selecionar ou consolidar uma referência. Registrar conforme aplicável jogo, versão, atualização, cenário, CPU e limites, GPU e VRAM, RAM e módulos, sistema e drivers, resolução, escala e ajustes, reconstrução e geração de quadros com seus modos, método de captura, ferramenta, duração, execuções, métricas disponíveis, fonte, data, responsável e metodologia.

Priorizar testes próprios reproduzíveis, laboratórios especializados, fabricantes com condições identificadas e criadores independentes verificáveis. Registrar conflitos de interesse. Contadores isolados, comentários, médias sem procedência, calculadoras opacas ou valores gerados por IA são insuficientes.

Seguir o protocolo das repetições de um mesmo teste. Entre testes independentes de fato comparáveis, admitir mediana das médias identificando a agregação e eliminando republicações duplicadas. Divergências relevantes exigem revisão e suspensão de comparações conclusivas. Evitar limite percentual universal sem dados de variabilidade.

Não interpolar desempenho no MVP. Trocar gabinete, fonte, armazenamento, memória, modelo da placa gráfica ou CPU invalida a reutilização automática do teste anterior. Uma equivalência futura exige escopo, critérios, limites e aprovação editorial para aquela medição.

## Apresentação e tecnologias (Q33–Q42)

Mostrar apenas a média explicitamente identificada pela fonte, com aproximação e número inteiro, por exemplo “~290 FPS”. A identificação acessível inclui que é uma referência de FPS médios. Indicar jogo, resolução, ajuste e tecnologias aplicáveis. Oferecer informação discreta sob demanda com contexto, fonte e data, sem painel permanente de explicações. Marcar simulações. Havendo adequação mas sem medição válida, mostrar “FPS indisponível” no Guiado.

Após personalizar, exibir o desempenho antigo somente como referência da configuração original claramente identificada. Mostrar diferença de preço e, quando comparável, de FPS. Sem medição aplicável ao PC atual, omitir o ganho. Não apresentar garantia de FPS, percentual de gargalo ou recomendação automática de monitor com base apenas na média.

Manter ficha dos ajustes por jogo e prioridade. Para CS2 e Valorant, “Competitivo” e “Alto” são nomes editoriais iniciais a validar conforme os testes. Distinguir renderização nativa, reconstrução, resolução dinâmica e geração de quadros. Priorizar testes sem geração de quadros em jogos competitivos. Separar condições diferentes. Guardar, quando fundamentados, 1% low, 0,1% low, tempos de quadro, latência, consumo e uso de CPU e GPU para análises futuras.

## Validade e comparação (Q43–Q46)

A validade técnica é independente das 24 horas comerciais. Distinguir aguardando revisão, validada, revisão necessária, invalidada e substituída. Publicar apenas referências validadas nas condições aprovadas. Suspender conclusões afetadas durante revisão, retirar referências inválidas e preservar histórico. Usar 90 dias como lembrete de curadoria, sem expiração automática.

Reavaliar mudanças relevantes de motor, desempenho, cenário, mapas, ajustes, driver, configuração, revisão, fonte ou método. Uma alteração cosmética isolada não exige invalidar tudo. Comparações exigem protocolo identificado e evidência positiva de equivalência. Distinguir valor conhecido, desativado, inaplicável e desconhecido. Metodologias ausentes nas duas fontes não comprovam comparabilidade.

### Aplicação no catálogo de demonstração (GUI04)

A medição original admite metadados incompletos. Para publicar a média individual, `comparableBenchmark` exige configuração publicada, mesma revisão, perfil e ajuste, versão quando exigida pela avaliação, fonte com URL válida e data, métrica `average-fps`, escopo `complete-system` e revisão técnica da medição `validated`. A curadoria classifica a procedência em `sourceKind` (própria, laboratório, fabricante ou criador independente verificável). Origem ausente ou `unverified` impede o número. O software valida os campos e a decisão registrada. A veracidade da fonte e do ensaio exige revisão editorial. O catálogo de demonstração usa dados simulados e identifica domínios `.example` mesmo sem a marca explícita.

Para comparar médias já aplicáveis, `shareBenchmarkProtocol` exige o mesmo `protocolId` e condições conhecidas e coincidentes de jogo, prioridade, resolução, ajuste, versão, metodologia, reconstrução e geração de quadros. O identificador representa uma versão do protocolo aprovado, incluindo cenário e método de captura. A curadoria deve trocá-lo quando essas condições mudarem. Uma referência individual pode continuar válida sem dados para comparar. Não misturar medições simuladas e reais. A seleção comercial permanece independente dessas verificações.

## Escolha, alternativas e reaproveitamento (Q47–Q53)

Manter adequação, revisão, disponibilidade integral, teto inclusivo, preferência editorial justificada e desempates por menor preço e ID estável. A recomendação não precisa esgotar o teto nem maximizar FPS. Oferecer sob demanda alternativa revisada mais barata para o perfil ou melhoria comprovada dentro do teto. Explorar opções acima dele apenas por alteração explícita de orçamento ou personalização.

Reservar custo por FPS à comparação avançada na Bancada, com condições de teste e base de preços equivalentes. Não comparar custo integral de um PC com o gasto reduzido de quem reaproveita peças. Evitar usar a métrica como único critério.

Manter periféricos fora do teto do PC e oferecer acesso discreto depois do resultado. Quem já possui peças pode começar na Bancada por atalho abaixo do formulário ou marcar “Já possuo” após personalizar. Recalcular o valor a comprar, preservando evidência aplicável à composição idêntica.

## Consistência e operação (Q54–Q60)

Compartilhar a referência entre Home, Guiado, Busca, Bancada e detalhes para as mesmas condições. Preservar nomes, ajuste e resolução ao navegar. Consultar o perfil correspondente se o jogo ou a prioridade mudar. Não atribuir ao produto avulso o desempenho da máquina inteira. Uma média individual válida pode aparecer no Guiado mesmo quando a vitrine precise omitir FPS e classificação de desempenho por falta de comparação entre todas as candidatas elegíveis.

Integrar à revisão técnica do painel o cadastro de fontes, medições, protocolos, equivalências, revisão, invalidação e histórico com autoria e controle de concorrência. Preço, loja, expiração comercial e afiliação não exigem revisão de desempenho.

Agregar aberturas da Bancada pelo Guiado, personalizações, categorias trocadas, cancelamentos, aumentos e reduções do custo, restaurações, cobertura após alterações e saídas posteriores. Separar estas saídas da taxa do Guiado. Calcular cobertura de FPS pela proporção de recomendações de jogos exibidas com FPS válido entre todas as recomendações de jogos exibidas, segmentando por jogo, prioridade e faixa de preço. Acompanhar referências aguardando revisão.

## Validação e entregas (Q61–Q63)

Aplicar TDD às regras e integrações, testes de componentes às confirmações e Playwright às jornadas. Cobrir os casos abaixo com simulações identificadas e restritas ao desenvolvimento e testes conforme o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md).

- Alterar loja ou preço, acrescentar periférico sem impacto e marcar o mesmo item como possuído preservam FPS. Oferta expirada após importar mantém a composição.
- Trocar GPU sem referência ou alterar RAM exige reavaliar. Reconhecer outra revisão exata e restaurar a original recuperam apenas medições válidas. Retirada de revisão remove evidências dependentes.
- Mudar perfil consulta seus próprios dados. FPS máximo não é média. Metodologia ausente ou geração de quadros distinta impede comparação automática.
- Cancelar preserva a montagem. Alteração concorrente exige nova conferência. Expiração da tentativa conserva a cópia. Ausência de benchmark permite editar e comprar conforme disponibilidade.
- Variar jogos, processadores, ajustes, cobertura, fontes divergentes, revisões pendentes, medições incompatíveis e reconhecimento de outras configurações. Preparar exemplos de equivalência sem liberá-los no piloto.

| Etapa | Escopo                                                                                                                                                                      |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Identidade estável, importação, confirmação, abertura da Bancada e restauração                                                                                              |
| 2     | Troca na linha, Busca contextual, compatibilidade, diferenças financeiras, retorno e cancelamento                                                                           |
| 3     | Biblioteca, validação de comparabilidade, reconhecimento de revisões, reavaliação e consistência entre páginas                                                              |
| 4     | Evoluir após o piloto conforme os dados permitirem. Múltiplas fontes, equivalências validadas, comparação de ganhos, alternativas, métricas avançadas e estudo de previsões |
