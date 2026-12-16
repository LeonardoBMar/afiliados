# Ofertas, preços e operação comercial

Contrato aprovado na rodada 8 da arquitetura integrada. As 72 decisões complementam o [MVP](mvp.md), o [catálogo](catalogo.md) e o [ADR 0012](adr/0012-renovar-ofertas-por-observacao-comercial.md). As integrações e cadências são propostas de operação condicionadas à autorização e à capacidade de cada fonte. Nenhum parceiro ou acesso é presumido.

## Modelo comercial (Q1–Q5)

Manter o acesso gratuito, sem assinatura. Priorizar receita de afiliados. A pessoa finaliza a compra na loja, responsável por pedido, pagamento e entrega. Incluir ofertas sem comissão nas mesmas condições, inclusive quando ganharem por preço.

Isolar remuneração de seleção, sugestão, filtros, compatibilidade, recomendações, comparação e Radar. Adiar espaços pagos até validar o produto. Qualquer publicidade futura deve ser reconhecível e separada da classificação editorial.

## Lojas e permissões (Q6–Q9)

| Etapa | Avaliação de integração                                                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | KaBuM! via Awin, condicionada ao acesso ao feed. Negociar dados com a Pichau para vendas próprias. Avaliar Terabyte com conferência manual autorizada, sem presumir API.                               |
| 2     | Mercado Livre após validar acesso e qualidade dos vendedores. Amazon Brasil apenas se as permissões forem compatíveis com o funcionamento de todo o site, inclusive monitoramento de preços e alertas. |
| 3     | Outras lojas nacionais conforme qualidade dos dados, cobertura e capacidade operacional.                                                                                                               |

Buscar pelo menos três lojas e duas ofertas por produto prioritário. Uma oferta válida basta para exibir o produto com preço. Evitar dependência de um parceiro.

Registrar por integração os termos oficiais, aprovação, data de revisão, canais, domínios, afiliação, atribuição, coleta manual, API, feed, armazenamento, histórico, alertas, imagens, frete e cupons. Manter cada capacidade desligada até confirmar permissão. Credenciais ficam no servidor.

## Lojas e vendedores (Q10–Q14)

Distinguir plataforma, vendedor e responsável pela entrega. Admitir vendedores revisados, começando por vendas próprias, depois lojas oficiais, especialistas e demais vendedores avaliados. Essa sequência orienta a entrada no catálogo. Entre ofertas elegíveis prevalece a regra de preço.

Verificar identidade, reputação e histórico de atendimento, procedência nacional, produto novo, entrega, condições comerciais, garantia adequada à categoria e consistência dos anúncios. Usar os estados em avaliação, aprovado, restrito, suspenso e arquivado. Publicar apenas dentro do escopo aprovado. A suspensão bloqueia de imediato classificação e saídas, preservando apenas histórico permitido. Descrever fatos verificáveis como “Vendido por” e “Entregue por”. Evitar garantias genéricas de segurança.

## Identidade e correspondência (Q15–Q19)

Uma oferta mantém identidade por plataforma, vendedor, anúncio, variante e quantidade. O endereço comercial pode mudar. Separar a referência estável das observações datadas.

- Vincular modelo exato, variante, unidades, estoque, preço no PIX, cartão, parcelas, cupons, cashback, frete e restrições aplicáveis.
- Conservar origem, observação, expiração, destino, afiliação, evidência permitida e responsável pela conferência, administrador ou integração.
- Cruzar GTIN, código do fabricante (MPN), marca, atributos, variante e quantidade. Títulos parecidos são insuficientes. Vincular correspondências confirmadas, revisar as prováveis e manter anúncios sem correspondência como candidatos fora da publicação.

## Atualização e validade (Q20–Q30)

Priorizar API oficial autorizada, feed de afiliados, feed da loja e conferência manual, nessa ordem, respeitando permissão, qualidade e atualidade. Excluir coleta sem autorização. Cada fonte tem um adaptador no servidor. Validar e normalizar com Zod, identificar o produto e validar as condições comerciais antes de publicar.

Executar importações em segundo plano. A leitura pública usa a DAL sobre PostgreSQL do Supabase. Invalidar as tags afetadas após a gravação. A reconferência antes da compra é independente da importação. No marco M12, agendar com Supabase Cron e adotar Supabase Queues quando houver trabalho que exija fila persistente, conforme o [ADR 0018](adr/0018-integracoes-comerciais-assincronas.md).

| Prioridade                       | Intervalo pretendido entre conferências |
| -------------------------------- | --------------------------------------- |
| Radar e ofertas de curta duração | 5 a 15 minutos                          |
| Produtos populares               | 30 a 60 minutos                         |
| Itens de recomendações           | 1 a 3 horas                             |
| Demais itens ativos              | 6 a 12 horas                            |
| Sem estoque                      | 12 a 24 horas                           |
| Arquivados                       | Sem atualização periódica               |
| Conferência manual               | Diária                                  |

Adaptar os intervalos à cota, ao custo e à frequência real de atualização. Processar apenas alterações dos feeds. Distinguir o instante da observação da condição comercial, a geração do arquivo, a coleta, o processamento e a última validação local.

Pelo [ADR 0012](adr/0012-renovar-ofertas-por-observacao-comercial.md), aceitar uma observação confiável com idade igual ou superior a zero e inferior a 24 horas, respeitando limites anteriores da fonte ou promoção. No instante do primeiro vencimento, excluir do cálculo e impedir a saída. Interromper antes disso se houver perda de estoque, suspensão ou outra condição impeditiva confirmada.

Uma nova confirmação completa e autorizada pode renovar a validade mesmo com preço igual. Uma resposta bem-sucedida, um arquivo repetido, uma observação incompleta, uma visita, uma releitura ou uma edição administrativa alheia à conferência não renovam o prazo.

Encaminhar anomalias para revisão considerando histórico, divergência entre vendedores, variante, quantidade, confusão entre parcela e total e origem da promoção. Evitar um percentual universal e impedir a troca automática por valor suspeito. Tratar repetições de forma idempotente, rejeitar regressões por eventos atrasados e proteger correções manuais concorrentes. Reconciliar ausências em arquivos incompletos sem apagar o catálogo em massa. Em falha, manter somente condições anteriores ainda válidas e confiáveis. Impedir publicação parcial inconsistente.

## Preço de comparação (Q31–Q40)

- **PIX à vista.** Comparar e somar por padrão o preço verificado disponível a qualquer comprador para a quantidade exata. Incluir desconto automático apenas se for universal e confirmado. Desempatar por conferência mais recente e identificador crescente.
- **Cartão.** Registrar à parte o total, quantidade e valor das parcelas, juros e condições. Só declarar ausência de juros quando confirmada. Oferecer alternância de pagamento quando houver cobertura, mantendo os totais de cada modalidade separados.
- **Cupons.** Registrar código autorizado, lojas, vendedores, modelos, tipo, mínimo, limite, vigência, regras de combinação, permissão e atribuição. Permitir copiar e mostrar condições e preço condicional separadamente. No futuro, calcular na Bancada por carrinho elegível, aplicando cada benefício uma vez e combinando apenas quando permitido.
- **Benefícios.** Separar cashback, pontos, assinatura, cartões específicos e primeira compra do preço usado na comparação padrão.
- **Desconto.** Exigir evidência para preço riscado e percentual. Identificar se a referência é preço anterior verificado em condições comparáveis, referência anunciada pela loja, mínima ou mediana histórica. Preço sugerido pelo fabricante não comprova redução. Distinguir preços condicionais.

## Histórico de preços (Q41–Q46)

Guardar histórico apenas quando permitido, por vendedor e plataforma, e agregado por modelo com variante, quantidade e pagamento equivalentes. Registrar estoque, horário e condições. Iniciar a coleta real permitida após integrar a fonte, antes de publicar gráficos. Isolar simulações.

Liberar janelas de 30, 90, 180 e 365 dias progressivamente, com tabela acessível. Distinguir falta de estoque confirmada de falha de coleta. Indicar lacunas, sem inventar zero ou repetir o último valor.

“Menor preço observado em 90 dias” exige permissão, pelo menos 90 dias completos de observações válidas diárias comparáveis no conjunto monitorado, sem lacunas relevantes, e preço atual válido igual à mínima observada. Aplicar o mesmo rigor ao período de 30 dias. Explicitar o período e a cobertura.

## Radar de Ofertas (Q47–Q51)

A curadoria define os modelos elegíveis. Selecionar automaticamente a melhor oferta válida por modelo. Entre modelos, priorizar queda comprovada com referência comparável, depois conferência mais recente e identificador estável. Evoluir com distância da mínima e da mediana, diversidade, relevância e estoque verificado. Excluir comissão de todas as etapas.

Na [Home](home.md), usar até dois componentes e dois periféricos, sem compensar ausências com outra categoria. A vitrine de configurações tem filtros independentes. “Ver todas” abre a [Busca](busca.md) em `/busca?ofertas=1`. Usar “Oferta em destaque”, “Queda de preço”, “Menor preço observado em 30 dias” ou “em 90 dias”, “Cupom disponível” e “Novo no catálogo” apenas com a respectiva evidência.

## Alertas, frete e organização das compras (Q52–Q57)

Adiar alertas para quando houver contato opcional e permissão. Acompanhar um item ou o total da [Minha Build](minha-build.md) dentro do teto, respeitando modelos, variantes e quantidades. Exigir todas as ofertas necessárias para alertar pelo total. Nunca substituir um item silenciosamente.

Excluir o frete da comparação padrão. Só informar frete verificado para destino, vendedor, quantidades e mínimos aplicáveis. Futuramente aceitar CEP opcional, sem armazenamento por padrão. Somar o total entregue apenas com todas as cotações. Comparar estratégias de menor preço das peças, menos lojas e menor total com frete quando os dados permitirem.

Antes da integração de frete, “Organizar compras” pode agrupar itens por loja e vendedor. Manter compras individuais explícitas, sem abertura automática de abas ou promessa de carrinho unificado.

## Encaminhamento à loja (Q58–Q62)

Resolver no servidor o destino comercial autorizado para produto, vendedor, programa e campanha. Nunca aceitar uma URL arbitrária do navegador. Usar link direto, redirecionamento aprovado ou etapa explícita adicional conforme as regras do programa. Identificar loja e vendedor antes de sair. Mostrar “Link de afiliado” junto à ação quando aplicável, usar `rel="sponsored"` e explicar o vínculo no rodapé.

| Origem           | O que reconferir além da validade comercial                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Home e Radar     | Oferta apresentada e condições do destaque                                                                                             |
| Busca e detalhe  | Oferta escolhida, variante, quantidade e vendedor                                                                                      |
| Guiado por peças | Composição, elegibilidade, escolhas e totais conforme o [ADR 0005](adr/0005-reconferir-as-ofertas-selecionadas.md)                     |
| PC montado       | Produto inteiro, composição, entrega e elegibilidade aplicável conforme o [ADR 0011](adr/0011-reconferir-o-pc-montado-como-produto.md) |
| Bancada          | Item escolhido e conflitos da montagem conforme o [ADR 0008](adr/0008-reconferir-a-compra-avulsa-na-bancada.md)                        |
| Comparação       | Opção selecionada e condições apresentadas para essa compra                                                                            |

Se preço, variante, vendedor, composição, destino, afiliação ou outra condição relevante mudar, interromper, explicar a diferença e exigir nova escolha e reconferência. Limitar campanhas permitidas à origem agregada da navegação. Excluir nome, e-mail, CEP, identificador de tentativa, montagem privada e identificadores entre sessões.

## Operação e falhas (Q63–Q66)

Ampliar gradualmente o painel de catálogo, configurações, PCs e desempenho. Incluir ofertas ativas, próximas do vencimento, vencidas, sem estoque ou em revisão, vendedores, fontes, sincronizações, correspondências pendentes, divergências, falhas, Radar e métricas.

Priorizar falhas amplas e links incorretos. Em seguida tratar a última oferta de uma recomendação e os destaques suspeitos, depois expirações, correspondências e itens de baixa procura. Acompanhar horário do último sucesso, idade das ofertas, erros, itens sem correspondência, anomalias, vencimentos, cobertura, cotas e latência.

Permitir suspender coleta, publicação, saídas e afiliação por fonte. Conservar somente dados permitidos. Exigir revisão antes de reativar.

## Medição e sustentabilidade (Q67–Q70)

Distinguir clique, saída, pedido atribuído, pedido validado, comissão aprovada e valor recebido. Medir cobertura e saída, cliques por categoria e produto, conversão, comissão aprovada por clique elegível, receita por mil visitas, cancelamentos, estornos e concentração por parceiro. Registrar denominador, período e janela de atribuição conforme os relatórios disponíveis. Preservar a deduplicação da tentativa do Guiado. Diversificar fontes de receita entre parceiros.

Exercício de sensibilidade em reais. Multiplicar visitas pela média de saídas elegíveis por visita, conversão por saída elegível, valor elegível por compra e taxa de comissão. Uma visita pode gerar várias saídas. A [taxa de saída para loja do Guiado](mvp.md#como-medir-o-piloto) usa tentativas com recomendação como denominador e fica fora desta projeção.

| Visitas | Saídas elegíveis por visita | Conversão | Valor elegível | Comissão | Comissão bruta hipotética |
| ------: | --------------------------: | --------: | -------------: | -------: | ------------------------: |
|  10.000 |                        0,15 |        1% |       R$ 1.000 |       2% |                    R$ 300 |
|  50.000 |                        0,20 |        2% |       R$ 1.200 |     2,5% |                  R$ 6.000 |
| 200.000 |                        0,25 |        3% |       R$ 1.500 |       3% |                 R$ 67.500 |

Esses exemplos ilustram hipóteses. Não representam taxas acordadas, previsão de receita ou resultado líquido. Descontar recusas, estornos e custos para avaliar a operação real.

## Validação e ordem de entrega (Q71–Q72)

A sequência abaixo detalha o domínio comercial. No [roadmap integrado](roadmap.md), M01–M10 validam os contratos e as jornadas simuladas, M11 prepara a operação persistente e M12 libera o piloto manual antes da automação. Usar TDD com relógio controlado. Cobrir oferta inválida, variante ou quantidade incorreta, duplicação, atraso, anomalia, falha e recuperação de fonte, suspensão, lacuna de histórico, falta de permissão, vencimento exato e antecipado, cupom e frete desconhecido. Testar bloqueio de destinos e mudança de afiliação. Verificar contratos e jornadas de ponta a ponta com destinos controlados, sem cliques comerciais reais.

1. Contratos de domínio e regras de elegibilidade.
2. Cenários simulados e adaptadores de desenvolvimento.
3. Comparação, detalhes e saídas simuladas no front-end.
4. Persistência e DAL.
5. Administração e conferência manual.
6. Coleta de histórico autorizado.
7. Piloto com links reais autorizados.
8. Primeira fonte automatizada e monitoramento.
9. Expansão gradual de fontes.
10. Gráficos e evolução do Radar.
11. CEP, frete e otimização das compras.
12. Alertas.

Seguir o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Não antecipar integrações ou SDKs aos contratos e permissões.
