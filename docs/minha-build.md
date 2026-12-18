# Minha Build

Contrato aprovado na rodada 2 da arquitetura integrada. As 27 decisões abaixo, complementadas pelo [Modo Bancada](bancada.md) na rodada 5, orientam as próximas entregas do [MVP](mvp.md). A montagem compartilhada segue o [ADR 0007](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md).

## Painel e acesso (Q1–Q6)

Usar “Minha Build” no cabeçalho e no painel, “+ Minha Build” na Busca, “Adicionar à Minha Build” no produto e “Personalizar meu PC” no Guiado. O indicador conta modelos distintos escolhidos. Um kit ou várias unidades do mesmo modelo contam uma vez. Vídeo integrado e cooler incluído não aumentam a contagem. Ocultar zero e limitar a exibição a “99+”.

Abrir o painel sobre a página atual, à direita com até 440 px no desktop e em tela inteira no celular. Fixar cabeçalho e rodapé de totais e ações. Rolar a lista separadamente. Nos dois temas, respeitar áreas seguras e movimento reduzido, bloquear rolagem ao fundo, conter o foco e devolvê-lo ao acionador. Fechar por ×, Escape, clique no fundo visível ou Voltar no celular, inclusive por gesto, sem perder a página de origem.

- **Vazio.** Oferecer “Encontrar meu PC ideal”, “Montar peça por peça” e “Explorar produtos”, que levam ao Guiado, à Bancada e à Busca. Não preencher produtos nem preços.
- **Com itens.** Agrupar PC, periféricos e acessórios. Exibir imagem, modelo, loja, quantidade, preço e pendências. Permitir consultar o produto, ajustar quantidades, remover e desfazer. “Continuar explorando” fecha o painel.
- **Abrir na Bancada.** Reservar ao editor completo as trocas, a comparação detalhada entre lojas, a análise de compatibilidade, o orçamento e o consumo estimado. O painel sinaliza os alertas conhecidos.

## Adições, trocas e remoções (Q7–Q13)

Adicionar imediatamente quando não houver conflito. Atualizar contador, totais e compatibilidade sem abrir o painel. Oferecer “Desfazer” e “Ver montagem” no aviso. O botão passa a “Adicionado”. Acioná-lo abre o painel e destaca o item. Cliques ou toques repetidos nunca incrementam a quantidade.

| Política                   | Categorias do MVP                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Um por posição             | Processador, placa-mãe, placa de vídeo dedicada, gabinete, fonte e cooler do processador |
| Vários modelos ou unidades | Memória, SSD, HD, ventoinhas, periféricos e acessórios                                   |

- Confirmar a troca de uma posição ocupada. Mostrar modelo atual e novo, diferença, novo custo quando conhecido, impacto no teto e incompatibilidades comprovadas. Cancelar preserva a montagem.
- Se houver vários modelos possíveis, perguntar se deseja adicionar outro ou substituir um existente. Respeitar a intenção explícita de adicionar ou trocar e identificar o item de destino.
- Ao mudar a quantidade, reavaliar os limites físicos conhecidos e o preço. Exigir uma oferta de um único vendedor na mesma loja para toda a quantidade do modelo. Dois vendedores com um SSD cada não cobrem uma compra de duas unidades. Aplicar as [regras de kits e ofertas](catalogo.md).
- Alertar sobre incompatibilidade comprovada e confirmar antes de manter a escolha. Preservar as outras peças e permitir desfazer a última alteração segura, inclusive troca, quantidade ou “Já possuo”.
- Remover um item imediatamente sem apagar os demais. Oferecer desfazer por 10 segundos e pausar a contagem enquanto houver interação com o aviso. Para limpar a montagem inteira, informar quantos itens sairão e exigir confirmação.

## Persistência e recuperação (Q14–Q18)

Manter uma montagem ativa por perfil de navegador, sem login, até remoção ou limpeza dos dados locais. Múltiplas montagens, compartilhamento por link, nomes, duplicação, comparação e sincronização entre dispositivos ficam para depois do MVP.

Salvar em `localStorage` um registro versionado com IDs de modelos e ofertas escolhidas, quantidades, indicação de reaproveitamento, configuração e revisão de origem, orçamento de referência, perfil de uso e instante da última alteração, conforme disponíveis. Excluir dados pessoais e URLs de afiliados. Validar com Zod ao restaurar, migrar versões conhecidas e recuperar somente os dados válidos. Com armazenamento indisponível, usar memória e avisar “Sua build ficará disponível apenas enquanto esta página estiver aberta”.

Ao retornar, consultar novamente catálogo, ofertas, estoque e compatibilidade. Manter itens removidos do catálogo ou sem oferta sinalizados, com opção de substituir ou remover. Nunca trocar um produto ou loja escolhida silenciosamente. Exigir nova escolha se o preço mudar antes da saída.

Sincronizar abas do mesmo perfil. Preservar adições independentes. Se outra aba alterou o mesmo item ou a base de uma confirmação, reavaliar o impacto sobre a versão atual antes de aplicar. Impedir que uma cópia antiga sobrescreva a montagem inteira.

### Coordenação entre abas (MB06)

Cada aba mantém uma instância de `openBuildStore`. A interface passa ao editor a montagem vista no início da edição. O evento `storage` sinaliza uma alteração e a aba relê o registro atual. Ao encerrar a instância, `close()` remove o ouvinte. A trava da Minha Build cobre a releitura, o planejamento e a gravação. A consulta de preços e a decisão da pessoa ocorrem fora da trava.

```mermaid
stateDiagram-v2
    [*] --> Edicao
    Edicao --> AlteracaoExterna: outra aba gravou
    AlteracaoExterna --> Edicao: aplicar intenção independente
    Edicao --> Confirmacao: substituir ou limpar
    AlteracaoExterna --> Confirmacao: mesmo item mudou
    Confirmacao --> AlteracaoExterna: base mudou antes da decisão
    Confirmacao --> Edicao: confirmar sobre a base atual
    Confirmacao --> Cancelamento: cancelar
    Cancelamento --> Edicao: preservar revisão atual
    Edicao --> Conflito: divergência ao gravar
    AlteracaoExterna --> Conflito: colisão de revisões
    Conflito --> Retomada: rever intenção pendente
    Retomada --> Confirmacao: recalcular impacto
    Edicao --> FalhaGravacao: acesso ou gravação bloqueada
    FalhaGravacao --> Edicao: continuar em memória com aviso
```

Sem Web Locks, comparar o registro antes e depois da escrita detecta divergências, mas não garante exclusão mútua. Ao detectar uma colisão, a aba mantém a intenção em memória. `resume` reavalia a operação sobre a montagem atual. Uma confirmação antiga volta para revisão. Se o alvo sumiu, a intenção permanece disponível até a resolução ou o cancelamento explícito. Desfazer exige a mesma montagem e revisão. Após uma alteração externa, a gravação da montagem inteira exige a base original da edição.

| Transição                                                     | Teste de referência                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Edição, alteração externa e adições independentes             | [E2E-12 com e sem Web Locks](../e2e-dev/minha-build.e2e.ts) e [adições antes da notificação](../src/features/build/coordination.test.ts)         |
| Confirmação, mudança de base, cancelamento e retorno à edição | [Quantidade atual, troca, limpeza e desfazer antigo](../src/features/build/coordination.test.ts)                                                 |
| Conflito, retomada e nova confirmação                         | [Corrida antes da escrita, notificação atrasada, colisão tardia e trava recusada](../src/features/build/coordination.test.ts)                    |
| Falha de gravação e continuidade em memória                   | [E2E-12 com gravação bloqueada](../e2e-dev/minha-build.e2e.ts) e [falhas de acesso, leitura e espaço](../src/features/build/local-store.test.ts) |

## Importação e personalização (Q19–Q23)

Ver uma recomendação não altera a montagem. “Personalizar meu PC” copia modelos, quantidades, origem, revisão, ofertas escolhidas ainda válidas, orçamento e perfil de uso, com jogo, resolução e prioridade apenas para jogos. Preservar periféricos e acessórios opcionais e reavaliar suas dependências. Incluir as ventoinhas internas na comparação de peças substituídas. Uma tentativa do Guiado pode expirar sem apagar a montagem.

| Situação                                           | Comportamento                                                                                                                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Montagem vazia ou só com periféricos ou acessórios | Importar diretamente e abrir a Bancada.                                                                                                                                                            |
| Mesmos modelos e quantidades do PC                 | Abrir a existente sem duplicar itens ou apagar escolhas válidas.                                                                                                                                   |
| PC diferente, mesmo incompleto                     | Comparar quantidades e custos disponíveis. Informar quantos periféricos e acessórios serão mantidos. Confirmar ou cancelar antes de substituir.                                                    |
| Importação concluída                               | Permitir desfazer enquanto não houver outra alteração, inclusive em outra aba.                                                                                                                     |
| Troca iniciada pelo Guiado                         | Abrir a Busca na categoria com a recomendação temporária. Mostrar diferença e impacto no orçamento. Só gravar depois da confirmação, respeitando a montagem existente.                             |
| PC montado                                         | Manter a oferta inteira indivisível. Em [Personalizar na Bancada](pcs-montados.md), exigir composição exata, recalcular peças e confirmar a mudança de modalidade. Identificar a origem e revisão. |

Preservar a origem após editar. Trocar de loja, reaproveitar o mesmo modelo ou acrescentar periféricos ou acessórios opcionais mantém a revisão do PC. Trocar modelo, alterar quantidade ou remover peça necessária retira o selo original. Consultar publicação e disponibilidade atuais ao restaurar ou reconhecer outra revisão exata. Uma revisão retirada perde o selo. Aplicar o [contrato de personalização e desempenho](personalizacao-e-desempenho.md) à composição atual e manter o resultado original do Guiado independente.

## Integração, valores e privacidade (Q24–Q27)

| Origem e intenção                                               | Após a ação                                                          |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Adicionar pela Home, Busca livre, Radar, produto ou Periféricos | Permanecer na página, preservando filtros e rolagem.                 |
| Escolher ou substituir pela Bancada                             | Retornar à posição correspondente na Bancada.                        |
| Personalizar pelo Guiado, vitrine ou PC montado                 | Abrir a Bancada com a montagem resultante.                           |
| Cancelar a troca pelo Guiado                                    | Recuperar recomendação, foco e posição de origem sem gravar a troca. |

Preservar filtros, foco, histórico e rolagem no retorno. A navegação no histórico não reverte alterações da montagem.

Mostrar separadamente PC, periféricos, acessórios opcionais e total combinado. Na Bancada, aplicar o teto apenas às peças do PC a comprar. “Já possuo” mantém as verificações técnicas, dispensa a oferta e exclui a peça do gasto e das pendências de preço. Um PC de R$ 4.420 e periféricos de R$ 850 somam R$ 5.270. Com teto de R$ 4.500 para o PC ainda sobram R$ 80.

- Sem itens, mostrar o estado vazio. Só com periféricos disponíveis, mostrar o total dos periféricos.
- Para PC incompleto com preços disponíveis, mostrar o subtotal das peças escolhidas. Para PC completo com todas as ofertas, mostrar o total do PC.
- Com preço ausente, identificar o subtotal conhecido e quantos itens aguardam preço. Não apresentar a soma parcial como total completo. A recomendação do Guiado continua exigindo cobertura integral.

Alterar tema, buscar, limpar buscas, mudar respostas, iniciar nova consulta ou abrir link alheio preserva a montagem. Limpar a Minha Build afeta só a montagem. Disponibilizar controles de limpeza separados em Privacidade e confirmar a limpeza geral dos dados locais.
