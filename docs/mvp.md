# KuroTech BR — escopo do MVP

**Escopo inicial de 13 de dezembro de 2026, consolidado nas dez rodadas da arquitetura integrada em 16 de dezembro de 2026.** O piloto prioriza o primeiro PC gamer e também atende quem estuda, trabalha, atualiza o computador ou compra um produto avulso. As jornadas públicas dispensam cadastro. A compra acontece nas lojas externas, que podem remunerar o KuroTech BR por links de afiliado.

## Arquitetura integrada do produto

A primeira rodada fixou o escopo das jornadas. A [arquitetura integrada](architecture.md) reúne os dez contratos e as responsabilidades técnicas. O [roadmap](roadmap.md) define as entregas, dependências e provas de aceite. A aprovação do escopo é independente da implementação e da abertura comercial.

A Home permite descobrir opções. O Modo Guiado recomenda por perfil de uso, preferência de compra e orçamento. A Bancada oferece edição completa. A Busca e Filtros permite pesquisar, comparar e comprar sem precisar começar uma montagem. A [Minha Build compartilhada](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md) conecta essas quatro páginas. Detalhes de produtos, periféricos, Radar e configurações complementam as jornadas.

Todas as páginas usam o mesmo [catálogo de produtos e ofertas](catalogo.md) e aplicam as mesmas regras de disponibilidade e preço para condições equivalentes. Exigir evidências para desempenho, compatibilidade, economia e qualidade. A comissão não determina a recomendação ou a ordenação. Distinguir publicidade da curadoria editorial. O [contrato de ofertas](ofertas.md) define permissões, preços, atualização, histórico, saídas e indicadores comerciais.

### PCs montados

Incluir uma seleção manual de desktops novos para jogos, estudo e trabalho doméstico. Aplicar o [contrato de perfis de uso e PCs montados](pcs-montados.md) à identificação da composição, entrega, elegibilidade, comparação, conversão para a Bancada e aceite.

A oferta do computador inteiro e a soma das peças têm preços e condições independentes. Aplicar o [ADR 0011](adr/0011-reconferir-o-pc-montado-como-produto.md) à compra do computador inteiro e o ADR 0005 à recomendação por peças.

## Jornada do Modo Guiado

A [especificação do Modo Guiado](modo-guiado.md) detalha a jornada e os [critérios de aceite das 16 entregas](modo-guiado.md#plano-das-16-entregas). O Marco A do Guiado cobre a primeira jornada de jogos por peças com simulações identificadas. A evolução integrada ocupa M07 e M08 e o aceite conjunto do front-end ocorre em M10. A abertura do piloto depende da integração comercial e das condições abaixo.

1. **Home.** A chamada leva ao Guiado. Uma entrada específica pode preencher finalidade, jogo ou preferência de compra.
2. **Modo Guiado.** A pessoa confirma o [perfil de uso](adr/0010-modelar-perfis-de-uso-no-guiado.md), qualquer teto positivo em reais e a preferência entre PC montado, peças separadas e Comparar. Usar Comparar por padrão salvo entrada explícita.
3. **Resultado.** Apresentar uma recomendação principal ou explicar o impedimento. Em Comparar, avaliar cada modalidade contra o teto e mostrar a alternativa quando elegível, favorecendo a praticidade do montado adequado. Pode editar as respostas e enviar uma nova tentativa.
4. **Ofertas.** Para cada item a comprar, a pessoa compara loja, preço no PIX, data e hora da conferência e vínculo de afiliado antes de escolher o link. Pode comprar as peças em lojas diferentes.

A jornada é anônima. A pessoa pode personalizar na Bancada uma configuração por peças ou converter um PC de composição exata após conferir o novo orçamento. Ao substituir uma montagem existente, pedir confirmação para trocar as peças internas e manter periféricos e acessórios opcionais. Preservar a referência à revisão de origem e retirar o selo se a revisão sair de publicação ou a composição mudar. Contas de visitantes e compartilhamento de configurações por link ficam fora do MVP. Enviar o endereço do Guiado permite reproduzir as respostas, sem transferir uma tentativa.

O teto aceita centavos, como R$ 4.500,50. Compare os valores em centavos inteiros desde a entrada até o cálculo do total e da diferença.

### Condição de abertura do piloto

O piloto inclui **CS2 e Valorant em 1080p** com duas prioridades por jogo, além de **uso cotidiano e multitarefa** para estudo e trabalho. Esses dois perfis dispensam jogo, resolução, prioridade gráfica e FPS.

Cada um dos seis perfis deve ter pelo menos uma configuração por peças completa, revisada, publicada e com todas as ofertas necessárias válidas. Priorizar PCs montados sem exigir cobertura simultânea nas duas modalidades para abrir o piloto. Uma torre pode atender a vários perfis quando houver justificativa e fonte para cada um. A cobertura inicial por perfil não garante uma opção em todo orçamento.

## Escopo público do lançamento

Consolidar a base e o catálogo comum. Integrar Minha Build, Busca e detalhe de produto à Bancada. Evoluir o Guiado e os PCs montados, desenvolver periféricos sobre o catálogo e concluir Home, navegação e Radar. A validação comercial exige a homologação do backend em M11 e a pré-abertura em M12.1. Validar com simulações antes de integrar dados reais conforme o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Mostrar cada destino público quando estiver funcional. A comunidade fica fora do lançamento.

- **Identidade.** Símbolo K e KuroTech BR no cabeçalho e no rodapé. Começar em Obsidian e aplicar a preferência por Obsidian ou Alabaster antes da primeira pintura nas próximas visitas pelo mesmo navegador.
- **Cabeçalho.** “Montar PC” reúne Modo Guiado, Bancada e PCs montados. Incluir “Periféricos”, “Ofertas”, busca, seletor de tema e “Minha Build”.
- **Home.** “Encontre o PC ideal para você.” Usar o apoio “Para jogar, estudar ou trabalhar. Compare preços, escolha um PC montado ou monte peça por peça.” Incluir busca central, dois modos, atalho para PCs montados e vitrine por perfil de uso.
- **Bancada e Minha Build.** A [Minha Build](minha-build.md) oferece um painel global de acesso rápido e uma montagem ativa por perfil do navegador. A [Bancada](bancada.md) concentra a edição completa. Permitir começar do zero, reaproveitar peças ou copiar uma recomendação. Preservar periféricos e acessórios opcionais e confirmar substituições. Recalcular preços ao reabrir. Avaliar completude, compatibilidade e disponibilidade separadamente. A revisão original segue o ADR 0003. A compra avulsa segue o [ADR 0008](adr/0008-reconferir-a-compra-avulsa-na-bancada.md).
- **Busca.** A [Busca e Filtros](busca.md) reúne componentes, periféricos, acessórios, PCs montados e configurações revisadas. Permitir pesquisa livre, seleção contextual, filtros técnicos e comerciais e comparação de até quatro modelos da mesma categoria. Uma busca por jogo apresenta configurações adequadas e acesso ao Guiado com o jogo selecionado.
- **Periféricos.** Permitir comparar e adicionar à Minha Build, mostrando o subtotal separado e o total combinado. Periféricos avulsos ficam fora do teto do PC. Identificar os itens já incluídos em uma oferta indivisível.
- **Radar de Ofertas.** Destacar ofertas válidas e última conferência na Home. “Ver todas” abre a busca de ofertas válidas por modelo. Destaque e promoção são filtros separados. Descontos e mínimas de 90 dias exigem histórico suficiente.
- **Rodapé.** Explicar preços no PIX, origem das conferências, compra externa e possível comissão. Identificar cada link de afiliado antes do clique.

Os dois temas e os componentes seguem o [design system](../DESIGN.md). Os preços das telas são exemplos. Quantidade de lojas sincronizadas, mínima de 90 dias, “100% compatível” e “zero gargalo” não são promessas do piloto.

Consulte a [especificação do Header, Footer e Homepage](home.md) para comportamento, critérios de aceite, integrações e plano de entrega. A vitrine e o Radar são exploratórios. Somente o envio confirmado no Modo Guiado conta como tentativa, e apenas saídas vinculadas ao resultado dessa tentativa entram na taxa de saída.

## Como escolher a torre no Modo Guiado

As regras desta seção valem para a modalidade por peças. Avaliar o PC montado separadamente.

### 1. Verificar a composição e a evidência

Partimos apenas de versões publicadas para o perfil escolhido. A equipe revisa processador, placa-mãe, memória, armazenamento, fonte, gabinete, vídeo e refrigeração em conjunto. Vídeo integrado e cooler incluído podem cumprir essas funções quando aprovados. O resultado identifica o que vem incluído e evita cobrar duas vezes.

Cada associação entre torre e perfil precisa de justificativa técnica e fonte registrada. Sem evidência de adequação, a torre fica fora da seleção para aquele perfil. Aplicar as [regras de personalização e desempenho](personalizacao-e-desempenho.md) para a média individual, a comparação entre PCs e a gestão das medições no painel de revisão.

### 2. Calcular o custo comparável

Uma oferta precisa de link ativo, estoque, modelo e quantidade exatos e preço à vista no PIX sem depender de cupom, assinatura ou primeira compra. A observação comercial confiável deve ter ocorrido há **menos de 24 horas**. Respeitar vencimento antecipado e suspensão conforme o [ADR 0012](adr/0012-renovar-ofertas-por-observacao-comercial.md).

Ordenamos as ofertas válidas de cada item pelo menor preço para a quantidade necessária, incluindo ofertas sem comissão. A comissão não influencia a posição da loja nem da torre. Somamos o menor valor válido de cada item a comprar. Se faltar qualquer item, a torre sai do cálculo.

Em empate de preço, mostramos primeiro a oferta conferida mais recentemente. Se a data e a hora também empatarem, usamos o identificador persistente da oferta em ordem crescente.

Identificar o **total das peças no PIX** e permitir consultar junto ao valor as exclusões de frete, montagem, sistema operacional e periféricos. O preço de um PC montado é uma alternativa de compra e nunca entra na soma das peças.

### 3. Aplicar o teto e explicar o resultado

| Situação para o perfil escolhido                            | O que mostrar                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Uma ou mais torres disponíveis custam até o teto, inclusive | Uma recomendação. Entre as que cabem, seguir a ordem de preferência editorial justificada para o perfil. Em caso de empate, escolher o menor total. |
| Há torres disponíveis, todas acima do teto                  | **Orçamento insuficiente.** Exibir o menor total disponível e quanto falta como referência, sem recomendar uma compra acima do teto.                |
| Nenhuma torre adequada está disponível por inteiro          | **Indisponibilidade.** Explicar a ausência de uma opção completa. Omitir total parcial e diferença de orçamento.                                    |

Se a preferência editorial e o total no PIX empatarem, usamos o identificador persistente da configuração em ordem crescente. Uma nova revisão da mesma configuração não muda esse desempate.

### 4. Conferir antes da saída para a loja

Antes de encaminhar o visitante, conferir a versão publicada e as ofertas atuais do catálogo. A conferência indica a última condição conhecida. A loja pode ter alterado o preço desde então.

Se uma oferta vencer ou faltar, tentar a próxima válida do mesmo modelo e quantidade e recalcular o resultado. Se mudar qualquer oferta selecionada, o total confirmado com essas escolhas ou a versão publicada, interromper a saída, mostrar a situação atual e pedir nova escolha. Reavaliar a torre se perder a elegibilidade. Se apenas surgir uma oferta mais barata não selecionada, atualizar o menor total disponível e preservar a saída nas condições confirmadas, conforme o [ADR 0005](adr/0005-reconferir-as-ofertas-selecionadas.md).

Se a pessoa escolher uma oferta alternativa mais cara, mostrar o total com essa escolha, compará-lo novamente ao teto e aguardar confirmação antes de prosseguir. Uma alternativa acima do teto não invalida a opção original se ela continua disponível.

## Operação do catálogo

Vários administradores usam contas individuais do Supabase Auth, com o mesmo papel e permissão para editar e publicar. O responsável pelo projeto concede e revoga acesso pelo Supabase, fora do painel. Não há cadastro público nem gestão de equipe na aplicação. O servidor verifica a permissão em cada operação protegida conforme o [ADR 0001](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md).

O painel reúne três tarefas de manutenção e um resumo de métricas.

1. **Manter lojas e modelos.** Cadastrar lojas, vendedores e modelos exatos das categorias do [catálogo](catalogo.md), incluindo os que aparecem no Radar. Manter as ofertas na fila de conferência.
2. **Revisar configurações e PCs montados.** Para montados, registrar composição, revisão, variantes e entrega. Montar um rascunho, definir quantidades, perfis, preferência editorial, justificativas e fontes, revisar e publicar. Arquivar versões retiradas. Trocar modelo, quantidade ou perfil exige nova revisão. Enquanto ela ocorre, a versão publicada continua elegível se ainda for válida. Um erro técnico permite retirada imediata.
3. **Conferir ofertas.** Revisar diariamente uma fila que destaque ofertas vencidas ou próximas de vencer. A nova observação completa, manual ou automatizada e autorizada, renova a validade por até 24 horas mesmo com preço inalterado. Apenas editar o registro não renova esse prazo. Alterações comerciais recalculam disponibilidade e preço sem exigir nova revisão técnica, conforme o [ADR 0003](adr/0003-separar-revisao-tecnica-e-ofertas.md).

Se dois administradores abrirem a mesma oferta ou torre, a primeira gravação prevalece. Quem tentar salvar uma versão desatualizada precisa conferir os dados atuais antes de salvar novamente. Cada conferência, mudança de preço e publicação registra autor e horário para consulta interna.

Com as integrações, incluir as filas de revisão, permissões e monitoramento das fontes previstas no [contrato de ofertas](ofertas.md). A edição da Home, a importação por CSV e a gestão de pedidos, pagamentos e entregas ficam fora do piloto.

## Como medir o piloto

**Critérios atualizados em 14 de dezembro de 2026.** Cada envio válido e confirmado conta uma tentativa. Deduplicar o mesmo envio, inclusive após falha técnica. Recarregar, voltar pelo histórico, alternar modalidades, comparar, restaurar uma seleção ou abrir várias lojas não cria outra tentativa. Uma nova consulta explícita após um resultado comercial concluído ou a expiração da tentativa inicia outra.

Preservar o primeiro resultado comercial apresentado em cada tentativa. Em consulta conclusiva sem cobertura técnica, identificar o motivo na indisponibilidade e distingui-lo da ausência de oferta. Recomendação, orçamento insuficiente e indisponibilidade são os três desfechos comerciais. Uma mudança posterior de preço ou estoque altera a disponibilidade atual sem reescrever esse resultado. Acompanhar falhas técnicas separadamente para distinguir problemas de serviço da cobertura do catálogo.

Se a pessoa abandonar ou substituir uma consulta ainda em processamento, contar uma consulta interrompida no total de tentativas e ignorar respostas atrasadas. Após uma falha técnica informada, permitir a recuperação da mesma tentativa até completar 24 horas da confirmação original. Se esse prazo terminar sem resultado comercial, a falha passa a ser definitiva. Para as taxas, considerar encerradas as tentativas com resultado comercial ou falha técnica definitiva. Manter uma contagem separada das consultas interrompidas. Uma saída interrompida após a recomendação mantém o resultado já apresentado.

| Indicador                                    | Cálculo                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Taxa de saída para loja, indicador principal | Tentativas com pelo menos uma saída para loja divididas pelas tentativas que exibiram uma recomendação |
| Tentativas                                   | Total de envios válidos únicos, incluindo os que ainda estão em processamento                          |
| Cobertura comercial                          | Tentativas com recomendação divididas pelas tentativas com resultado comercial                         |
| Taxa de falha técnica                        | Tentativas encerradas com falha técnica divididas pelas tentativas encerradas                          |

Contar apenas encaminhamentos efetivos. Um clique interrompido para conferir uma mudança de preço ainda não é uma saída. A métrica mede intenção de compra e não comprova venda. Manter contagens por perfil de uso e modalidade, incluindo os dois motivos comerciais de ausência de recomendação. Deduplicar a saída geral por tentativa mesmo havendo saídas em ambas as modalidades. Com denominador zero, exibir “Sem dados”. Ver os [critérios de recuperação, métricas e retenção do Modo Guiado](modo-guiado.md#tentativas-e-métricas).

## Casos de aceite

Os valores abaixo são simulações para verificar as regras.

| Cenário                                                                                                                                                | Resultado esperado                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O catálogo cobre os dois perfis de estudo e trabalho, CS2 nas duas prioridades e Valorant só em fluidez.                                               | A abertura do piloto aguarda uma torre disponível para Valorant com prioridade para qualidade de imagem.                                                                                |
| Há justificativa e fonte para o perfil de jogo, mas falta uma medição comparável de FPS.                                                               | O Guiado mostra “FPS indisponível” e preserva a recomendação. Sem fonte para a adequação, a configuração não participa da seleção.                                                      |
| A pessoa escolhe multitarefa para estudo e trabalho.                                                                                                   | Exigir apenas os dados do perfil, orçamento e preferência de compra. Omitir campos de jogo e FPS.                                                                                       |
| Em Comparar, com teto de R$ 4.500, o PC montado custa R$ 4.750 e a configuração por peças custa R$ 4.420.                                              | Recomendar as peças e identificar o montado acima do teto. Alternar os resultados mantém uma única tentativa.                                                                           |
| A composição do PC montado mudou sem alteração de preço.                                                                                               | Interromper a saída e reavaliar a composição antes de recomendar novamente.                                                                                                             |
| A torre inclui vídeo integrado e cooler aprovado. Uma peça tem ofertas válidas de R$ 300 sem comissão e R$ 320 com comissão.                           | O resultado identifica as funções incluídas, sem custo duplicado. A oferta de R$ 300 vem primeiro e entra no cálculo.                                                                   |
| O teto é R$ 4.500. A favorita custa R$ 4.530 e as duas seguintes empatam na preferência com R$ 4.500 e R$ 4.420.                                       | A favorita fica fora e vence a de R$ 4.420. Se a de R$ 4.500 tiver preferência maior que a de R$ 4.420, vence a de R$ 4.500.                                                            |
| Peças custam R$ 4.420, frete custa R$ 110 e o teto é R$ 4.500.                                                                                         | A torre cabe no teto das peças. O texto junto ao total explicita que o frete fica de fora.                                                                                              |
| Ao sair para a loja, a oferta completa 24 horas e a próxima eleva o menor total disponível de R$ 4.420 para R$ 4.530, com teto de R$ 4.500.            | O visitante permanece na página, vê que faltam R$ 30 e pode rever suas escolhas. Sem reposição e sem outra torre disponível, a página informa indisponibilidade e omite a soma parcial. |
| A oferta escolhida expira. Outra loja oferece o mesmo modelo e a mesma quantidade pelo mesmo preço.                                                    | Mesmo com total idêntico, a página identifica a nova loja e aguarda nova escolha antes de encaminhar o visitante.                                                                       |
| A pessoa escolhe outra loja que cobra R$ 110 a mais, mantendo disponível a torre original de R$ 4.420.                                                 | Antes da saída, a pessoa vê o total alternativo de R$ 4.530 e o excesso de R$ 30 sobre o teto de R$ 4.500. Pode voltar à oferta original.                                               |
| Dois administradores abrem a mesma oferta. Um confirma o preço inalterado e o outro tenta gravar os dados antigos.                                     | A conferência renova a validade por até 24 horas e registra autor e horário. A segunda gravação fica bloqueada até a revisão dos dados atuais. A mesma proteção vale para torres.       |
| Um administrador muda a quantidade de memória de uma torre publicada.                                                                                  | A versão anterior válida continua elegível durante a revisão da nova. Se retirada por erro, deixa de aparecer imediatamente. A publicação registra autor e horário.                     |
| Uma conta sem permissão tenta editar ou publicar diretamente.                                                                                          | O servidor recusa a operação e preserva o catálogo.                                                                                                                                     |
| Em dez tentativas, seis recebem recomendação, três excedem o teto e uma fica sem oferta. Duas das seis geram saídas, com cliques repetidos e recargas. | A cobertura comercial é 60% e a taxa de saída é 33,3%. O painel conta duas tentativas com saída e distingue as duas causas de ausência.                                                 |
| Em 100 tentativas encerradas, há 60 recomendações, 25 orçamentos insuficientes, 10 indisponibilidades e 5 falhas técnicas. Das 60, 18 geram saídas.    | A cobertura comercial é 63,2% (60 de 95), a taxa de saída é 30% (18 de 60) e a taxa de falha técnica é 5% (5 de 100).                                                                   |
| Antes da resposta de CS2, a pessoa confirma Valorant e recebe uma recomendação. A resposta de CS2 chega depois.                                        | Contar duas tentativas, uma consulta interrompida e uma recomendação. A cobertura comercial é 100% (1 de 1). Não houve falha técnica.                                                   |

Consulte o [glossário](../GLOSSARY.md) para o significado dos termos usados nas telas, especificações e testes.

Para testar os desempates, use duas ofertas de mesmo preço e de lojas com vínculos de afiliado diferentes. A oferta conferida por último vem primeiro. Com horário igual, prevalece o menor identificador persistente. Em um empate entre duas torres com o mesmo total de R$ 4.500,50 e a mesma preferência editorial, o teto de R$ 4.500,50 inclui ambas e vence o menor identificador de configuração. Um teto de R$ 4.500,49 deixa as duas acima do orçamento.
