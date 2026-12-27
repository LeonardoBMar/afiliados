# Roadmap de implementação do KuroTech BR

**Estratégia de 12 marcos aprovada em 16 de dezembro de 2026.** A divisão proposta em 50 entregas traduz a [arquitetura integrada](architecture.md) e o [escopo do piloto](mvp.md) em comportamentos verificáveis. Os IDs são referências locais de planejamento. O estado de execução pertence ao [GitHub Issues](agents/issue-tracker.md).

## Como executar

- **Escolher a próxima entrega.** Conferir no tracker o que falta demonstrar e localizar os testes e comandos existentes. As notas após cada tabela orientam a verificação das entregas indicadas. Os experimentos são opcionais e não bloqueiam o aceite.
- **Ler as dependências por linha.** `M03.1` exige aquela entrega. `M03` exige o marco inteiro, com todos os seus critérios e verificações comuns. Um traço indica ausência de bloqueio dentro deste plano. Cada linha herda o aceite de suas dependências. A conclusão de um marco exige todas as suas linhas.
- **Distinguir contrato e integração.** Um seletor contextual pode ser testado com uma origem controlada antes de existir a Bancada. Só anunciar a jornada completa após testar o retorno no editor real. Ocultar acessos a destinos indisponíveis em produção.
- **Preservar a ordem por risco.** M01–M10 validam o produto com simulações. M11 integra dados reais em ambiente isolado. M12 abre o piloto manual autorizado antes da primeira automação. Histórico, alertas e afirmações comerciais exigem as permissões e evidências correspondentes.

### Aprendizado entre entregas

A partir de M01, usar [`/retro`](../.agents/skills/retro/SKILL.md) para identificar onde foi preciso intervir. Ao planejar o marco seguinte, comparar uma amostra de revisões, falhas de CI, relatos de QA e correções de sessões anteriores do projeto. Registrar no ticket o padrão observado e como reproduzi-lo, sem copiar conversas.

- **Triagem.** Agrupar sintomas por causa provável, procurar uma issue existente e tentar reproduzir na `main` antes de dividir o trabalho. Tratar falhas críticas de imediato. Uma ocorrência isolada pode exigir apenas uma correção local.
- **Prevenção.** Para padrões recorrentes, verificar se uma API mais simples elimina a causa. Usar lint para violações mecânicas, testes para comportamentos e scripts compartilhados para tarefas repetitivas. Reservar às skills as decisões que exigem julgamento. Na próxima entrega semelhante, conferir se a intervenção se repetiu.
- **Autonomia.** Delegar diagnósticos e ensaios reversíveis em ambiente isolado. Para preços, recomendações e compatibilidade, revisar o efeito sobre a decisão de compra. Para permissões, migrações destrutivas e ativações comerciais, explicitar impacto, recuperação e autorização humana antes da execução. Toda integração segue os [critérios comuns](#critérios-comuns-de-conclusão).

## Dependências entre marcos

O diagrama resume o que deve estar pronto para concluir cada marco. As tabelas permitem começar antes as entregas que precisem de apenas parte de outro marco.

```mermaid
flowchart TD
    M01["M01 · Consolidação"] --> M02["M02 · Catálogo e mocks"]
    M02 --> M03["M03 · Minha Build e Header"]
    M02 --> M04["M04 · Busca e Filtros"]
    M02 --> M05["M05 · Produto e ofertas"]
    M03 --> M04
    M03 --> M05
    M03 --> M06["M06 · Compatibilidade e Bancada"]
    M02 --> M06
    M04 --> M06
    M05 --> M06
    M06 --> M07["M07 · Guiado"]
    M05 --> M08["M08 · PCs montados"]
    M04 --> M08
    M07 --> M08
    M03 --> M09["M09 · Periféricos"]
    M04 --> M09
    M05 --> M09
    M07 --> M10["M10 · Home e aceite do front-end"]
    M08 --> M10
    M09 --> M10
    M10 --> M11["M11 · Banco e administração"]
    M11 --> M12["M12 · Piloto e automação"]
```

### Frentes que podem avançar juntas

| Ponto de partida                  | Trabalho independente                                                       | Integração                                                                                         |
| --------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Início                            | Evidência de FPS, perfis e regras comerciais em arquivos separados          | Um responsável integra schemas e fixtures compartilhados antes de M01.4.                           |
| Após M02                          | Montagem, busca livre, detalhe de produto e regras puras de compatibilidade | Compartilhar IDs de modelo e oferta. Integrar adição após M03.1 e painel após M03.3.               |
| Após a base da Busca e do produto | Bancada, catálogo de PCs montados e periféricos                             | A conversão do PC depende da importação segura do Guiado. Periféricos podem terminar antes de M08. |
| Após a estrutura do banco         | Administração protegida e adaptação de leituras do catálogo                 | Coordenar migrations e contas de teste. Validar em conjunto antes da homologação comercial.        |

Combinar dono e versão de cada contrato antes de abrir frentes. Usar branches e worktrees separados. Trabalhar em telas distintas não elimina conflitos no schema, no roteamento ou na fixture comum.

## M01 — Consolidação técnica

Preservar as jornadas de Home e Guiado da primeira entrega. Atacar as [divergências conhecidas](architecture.md#ponto-de-partida) com casos reproduzíveis.

| Entrega                       | Depende de          | Critério de aceite observável                                                                                                                                                                                                |
| ----------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M01.1 Evidência de desempenho | —                   | Duas metodologias ausentes impedem comparação e destaque de superioridade. Com protocolo comprovado, a comparação retorna. Uma média individual válida pode seguir no Guiado.                                                |
| M01.2 Identidade e perfis     | —                   | O resultado por peças fornece ID estável e revisão, separados da cotação. Cada um dos quatro perfis de jogo e dos dois de estudo valida apenas os campos pertinentes. URLs de jogos antigas continuam aceitas.               |
| M01.3 Elegibilidade comercial | —                   | Uma observação é válida imediatamente antes do primeiro limite e inválida no instante exato. Cobrir promoção encerrada antes de 24 horas, data futura, vendedor suspenso, repetição e preço inalterado com nova confirmação. |
| M01.4 Consultas e cotação     | M01.1, M01.2, M01.3 | Substituir a fonte e o relógio do teste muda vitrine, recomendação, cotação e recuperação pelo caminho da interface. Sem importação direta de fixture pela jornada. Preservar desempate e paridade com Equilibrada.          |
| M01.5 Regressão da base       | M01.4               | Com a mesma simulação, R$ 4.420 cabem e R$ 4.419,99 deixam R$ 0,01 de diferença. Testar dependências proibidas nos módulos alterados, isolamento da demonstração e ausência de regressão nos fluxos existentes.              |

**Verificação de M01.5.** Para o [ticket #81](https://github.com/LeonardoBMar/afiliados/issues/81), aproveitar os [limites de complexidade](../README.md#controle-de-complexidade) e o `architecture:check` já incluído em `npm run check` e no `prebuild`. Demonstrar com os [casos negativos](../scripts/check-architecture.test.mjs) quais importações e ciclos são detectados. Revisar os testes de centavos e paridade. Cada jornada deve ser comparada com os valores da tabela para detectar até um erro de cálculo comum à vitrine e ao Guiado. Acrescentar casos apenas para as lacunas encontradas.

## M02 — Catálogo unificado e simulações

Aplicar [catálogo](catalogo.md), [ofertas](ofertas.md) e [ADR 0014](adr/0014-catalogo-unificado-e-identidade-dos-modelos.md).

| Entrega                       | Depende de   | Critério de aceite observável                                                                                                                                                                                             |
| ----------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M02.1 Modelo, categoria e kit | M01          | SSDs de 1 e 2 TB têm IDs distintos. Dois kits de 2 × 8 GB ocupam quatro slots e totalizam 32 GB. Distinguir especificação desconhecida, ausente e inaplicável.                                                            |
| M02.2 Lojas e observações     | M01          | Dois vendedores de uma plataforma contam como uma loja. Eliminar anúncios equivalentes duplicados. Bloquear vendedor suspenso e separar preço condicional do PIX padrão.                                                  |
| M02.3 Fonte comum             | M02.1, M02.2 | A mesma GPU, no mesmo instante, quantidade e conjunto de vendedores, tem ID e preço idênticos no Radar, na vitrine e no Guiado. Consultas pedem recortes e preservam a revisão original.                                  |
| M02.4 Cenários de contrato    | M02.3        | Rodar casos independentes de catálogo vazio, estoque, vencimento, retirada, falha, lentidão, imagem ausente, variantes e mudanças de preço. Arquivar preserva referências antigas. Comprovar isolamento no build público. |

**[Medições em M02.3](medicao-catalogo.md).** Medir a leitura do catálogo simulado com a [carga sintética de desenvolvimento](architecture.md#qualidade-operação-e-escala-q101q112). Registrar a amostra, o instante de referência e os filtros para reutilizá-los na Busca e na homologação com a DAL em M11.6.

**Testes por propriedades em M02.4.** Ampliar os testes parametrizados com combinações geradas de ofertas, quantidades e prazos. Em cada combinação, mudar a ordem e a comissão e conferir se a seleção permanece igual. Guardar a semente usada na geração e reduzir cada falha a um caso reproduzível.

**Experimento em M02.4.** Aplicar testes de mutação à validade comercial. Em uma cópia isolada, permitir a oferta no instante exato do vencimento e verificar se a suíte falha. Investigar alterações incorretas que passaram despercebidas antes de ampliar o experimento. Consulte as [evidências por critério do M02](aceite-m02.md).

## M03 — Minha Build e navegação global

Seguir [Minha Build](minha-build.md) e [navegação da Home](home.md). A interface do editor completo pertence a M06.

| Entrega                     | Depende de   | Critério de aceite observável                                                                                                                                                                                                    |
| --------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M03.1 Operações da montagem | M02          | Adicionar, remover, substituir, escolher oferta, ajustar quantidade, reaproveitar e desfazer. Cliques repetidos não multiplicam o item. Em posição exclusiva, cancelar a troca mantém a versão anterior.                         |
| M03.2 Persistência e abas   | M03.1        | Reabrir restaura escolhas e recalcula preços. Migrar formato antigo sem sobrescrever dados inválidos. Simular armazenamento bloqueado. Duas abas preservam adições independentes e pedem revisão em conflito sobre o mesmo item. |
| M03.3 Header e painel       | M03.1        | Botão global exibe modelos distintos, oculta zero e limita a 99+. Painel de até 440 px ou tela cheia no celular. Retornar foco e rolagem ao fechar. Apenas uma camada interativa ativa.                                          |
| M03.4 Retomada e limpeza    | M03.2, M03.3 | A montagem persiste entre páginas e após expiração do Guiado. Limpar buscas preserva montagem. Limpar montagem preserva tema. Um modelo arquivado mantém identificação e pendência.                                              |

**Estados em M03.2.** Desenhar um diagrama de estados da edição em duas abas e vincular as transições aos testes. Mostrar como a pessoa retoma a edição quando uma aba altera o item enquanto a outra aguarda confirmação.

## M04 — Busca e Filtros

Seguir a [tela 6](busca.md). Testar o contrato de seleção com uma origem simulada. As jornadas reais da Bancada e do Guiado fecham em M06 e M07.

| Entrega                          | Depende de | Critério de aceite observável                                                                                                                                                                                                 |
| -------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M04.1 Busca livre e sugestões    | M02        | Reconhecer “RTX4060” e “RTX 4060” sem misturar Ti ou capacidades. A partir de dois caracteres, aguardar 250 ms e oferecer até oito sugestões. Resposta atrasada não substitui a atual.                                        |
| M04.2 Filtros, ordem e paginação | M04.1      | Com lojas de R$ 1.849 e R$ 1.899, filtrar pela segunda altera preço representativo, faixa e ordem. Paginar em 24, restaurar URL e posição, preservar filtros ao cancelar o painel móvel.                                      |
| M04.3 Comparação e seleção       | M04.2      | Comparar até quatro modelos da mesma categoria sem alterar a montagem. Diferenciar busca livre e posição contextual. Sem contexto recuperável, abrir busca livre. Com origem simulada, cancelar mantém a referência original. |
| M04.4 Integração global          | M04.3, M03 | Ctrl+K ou ⌘K leva ao campo apropriado. Adicionar mantém filtros e rolagem, atualiza o contador e permite desfazer. Busca livre inclui modelos sem preço. `ofertas=1` exige oferta válida e distingue promoção de destaque.    |

**Desempenho em M04.1 e M04.2.** Medir sugestões e filtros com a amostra de M02, separando a espera de digitação do tempo de consulta. Ao detectar regressão, repetir automaticamente a medição nas mesmas condições e registrar a diferença de latência p95 e erros em relação à referência. Testar uma otimização por vez, preservando relevância e acessibilidade. Encerrar ao atingir a [meta](architecture.md#metas-iniciais-de-engenharia) ou o limite de tentativas do ensaio.

## M05 — Produto e ofertas

Usar o [contrato comercial](ofertas.md) e a [identidade de produto](catalogo.md). Abrir o detalhe diretamente deve funcionar sem uma busca ou montagem anterior.

| Entrega                      | Depende de | Critério de aceite observável                                                                                                                                                                   |
| ---------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M05.1 Detalhe do modelo      | M02        | Imagem e nome identificam a variante, galeria mantém proporção e fallback, troca de capacidade atualiza especificações e ofertas. Produto sem estoque não exibe preço vencido.                  |
| M05.2 Comparação entre lojas | M05.1      | Mostrar melhor preço por loja e permitir outros vendedores. Cada oferta revela loja, vendedor, PIX, conferência e vínculo antes de comprar. Expansão fica abaixo do bloco e mantém a principal. |
| M05.3 Saída simulada         | M05.2      | Confirmar o item exato. Preço, vendedor, variante, destino ou afiliação alterados interrompem a saída. Ofertas válidas levam somente a destino controlado nos testes.                           |
| M05.4 Integração da montagem | M05.3, M03 | Adicionar a variante escolhida, reabrir o painel e recuperar o item correto. Comprar avulso deixa a montagem intacta. Ao voltar, restaurar a origem disponível.                                 |

**Reconferência em M05.3.** Simular a troca do vendedor pelo mesmo preço e verificar no navegador que a pessoa vê a mudança e continua na página sem abrir a loja. Reutilizar o cenário nas integrações seguintes, variando [o que reconferir em cada origem](ofertas.md#encaminhamento-à-loja-q58q62).

## M06 — Compatibilidade e Bancada

Aplicar [Bancada](bancada.md), [ADR 0016](adr/0016-regras-compartilhadas-de-avaliacao-e-compatibilidade.md) e [compra avulsa](adr/0008-reconferir-a-compra-avulsa-na-bancada.md).

| Entrega                          | Depende de | Critério de aceite observável                                                                                                                                                                                                                                                                                         |
| -------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M06.1 Regras técnicas e potência | M02        | Testar soquete, BIOS, memória, espaço, conectores, armazenamento e inclusões. Identificar conflito, aviso, falta de evidência ou posição pendente. Distinguir demanda, capacidade e dimensionamento. Contar cada conflito uma vez.                                                                                    |
| M06.2 Editor e resumo            | M06.1, M03 | Abrir diretamente a montagem. PC incompleto mostra subtotal. Marcar “Já possuo” exclui custo e mantém verificação. Vídeo integrado e cooler incluído cobrem funções sem cobrança duplicada.                                                                                                                           |
| M06.3 Seleção contextual real    | M06.2, M04 | Buscar para uma posição, priorizar compatíveis e exigir confirmação para o filtro estrito. Substituir retorna à linha, recalcula valores e expõe conflitos. Na Busca livre com CPU AM5, preservar a relevância e avisar sobre placa AM4. Cancelar mantém a montagem. Confirmar mantém a escolha e o conflito visível. |
| M06.4 Compra e recuperação       | M06.3, M05 | Escolher preço de uma loja sem mudar as demais. Comprar um item confirmado mesmo com pendência de preço em outra peça. Confirmar conflitos aplicáveis. No celular, a barra de totais deixa a última linha alcançável.                                                                                                 |

**Experimento em M06.3.** Gerar sequências curtas de ações entre Busca e Bancada, como trocar, cancelar, reaproveitar e desfazer. A cada passo, verificar se os itens, custos e conflitos correspondem à montagem atual. Preservar a sequência mínima que reproduz uma falha como teste de regressão.

## M07 — Evolução do Guiado

Combinar [Guiado](modo-guiado.md), [personalização e desempenho](personalizacao-e-desempenho.md) e [perfis de uso](pcs-montados.md). A comparação com um computador inteiro entra em M08.

| Entrega                           | Depende de | Critério de aceite observável                                                                                                                                                                                                                                                            |
| --------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M07.1 Seis perfis                 | M06        | Confirmar CS2 e Valorant nas duas prioridades em 1080p e os dois perfis sem jogo. A entrada sem perfil e os dois perfis de estudo omitem jogo, resolução, prioridade e FPS, inclusive no HTML inicial. Distinguir teto insuficiente, ausência de cobertura, oferta indisponível e falha. |
| M07.2 Recomendação e desempenho   | M07.1      | Mostrar preço e FPS apenas quando aplicável. Usar a mesma evidência na vitrine. Uma troca sem teste comparável omite ganho. Recuperar a revisão aplicável quando todos os modelos, quantidades e condições voltarem a coincidir.                                                         |
| M07.3 Importação e personalização | M07.2      | Importar diretamente com PC vazio. Não duplicar uma composição idêntica. Para PC diferente, confirmar ou cancelar mostrando o impacto e preservando periféricos e acessórios. A troca contextual confirmada abre a Bancada na peça.                                                      |
| M07.4 Histórico, métricas e saída | M07.3      | Restaurar a tentativa na aba antes do vencimento, sem renovar o prazo. Ignorar resposta tardia. Recuperar erro sem nova tentativa. Conferir todas as ofertas escolhidas. Uma oferta mais barata fora da seleção atualiza apenas a referência.                                            |

**Estados em M07.4.** Representar os [cenários de recuperação](adr/0006-recuperacao-da-consulta-guiada.md) no diagrama de estados da tentativa. Repetir o [teste de resposta atrasada](../e2e-dev/sessao-modo-guiado.e2e.ts) com erro na consulta anterior. O resultado atual, o foco e a contagem de tentativas devem permanecer intactos.

## M08 — PCs montados

Aplicar [PCs montados](pcs-montados.md) e [ADR 0011](adr/0011-reconferir-o-pc-montado-como-produto.md). A compra de um PC inteiro permanece independente das ofertas de cada peça.

| Entrega                      | Depende de | Critério de aceite observável                                                                                                                                                                                                          |
| ---------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M08.1 Produto e composição   | M05        | Identificar revisão, montagem, conteúdo, sistema e licença. Restringir “Pronto para usar” a condições verificadas. Uma peça avulsa sem estoque não elimina o PC completo disponível.                                                   |
| M08.2 Descoberta de montados | M08.1, M04 | Usar a Busca unificada em `/busca?categoria=computador` com filtro removível. Comparar até quatro elegíveis. Um anúncio com dados suficientes para busca pode continuar inelegível para o Guiado.                                      |
| M08.3 Modalidades no Guiado  | M08.2, M07 | Avaliar as duas opções contra o mesmo teto. Comparar ambas elegíveis, apenas uma, ambas acima, ambas indisponíveis e falha parcial. Alternar não duplica a tentativa. R$ 4.490 e R$ 4.220 diferem em R$ 270 antes de serviços e frete. |
| M08.4 Conversão e saída      | M08.3      | Converter somente composição exata após confirmar o novo orçamento. Em composição parcial ou variável, identificar uma alternativa como tal. Bloquear saída ao mudar composição, mesmo sem mudar preço.                                |

**Modalidades em M08.4.** Partir da mesma composição em dois testes independentes. Retirar a oferta de uma peça avulsa deve manter disponível o PC montado. Mudar a revisão do PC montado deve bloquear a saída para comprar o conjunto sem invalidar as ofertas avulsas.

## M09 — Periféricos

Reutilizar [catálogo](catalogo.md), [comparação](busca.md) e [subtotais da Minha Build](minha-build.md). Pode avançar em paralelo às jornadas do PC.

| Entrega                        | Depende de | Critério de aceite observável                                                                                                                                                     |
| ------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M09.1 Exploração especializada | M04        | Aplicar atributos de monitor, mouse, teclado e headset conforme a categoria. Limpar filtros inaplicáveis ao trocar de tipo. A mesma variante mantém identidade, preço e vendedor. |
| M09.2 Comparação e compra      | M09.1, M05 | Consultar diferenças, detalhes e ofertas do periférico. Comprar sem iniciar um PC. Não contar novamente componentes de um pacote indivisível.                                     |
| M09.3 Integração financeira    | M09.2, M03 | PC de R$ 4.420 e periféricos de R$ 850 somam R$ 5.270. Para teto do PC de R$ 4.500 sobram R$ 80. Somente periféricos formam subtotal próprio e sobrevivem à troca do PC.          |

**Propriedades em M09.3.** Repetir o exemplo de orçamento adicionando os periféricos antes e depois das peças. Para os mesmos itens e quantidades, os subtotais e a margem do PC devem coincidir nas duas sequências.

## M10 — Home integrada e validação do front-end

Seguir a [Home integrada](home.md) e o [design system](../DESIGN.md). Este marco encerra as jornadas simuladas. Nenhum vínculo de afiliado ou dado de produção é necessário para o aceite visual.

| Entrega                      | Depende de    | Critério de aceite observável                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M10.1 Navegação e entradas   | M07, M08, M09 | Cápsula, busca central, dois modos, atalho a montados e painel funcionam em todas as páginas pertinentes. Iniciar Guiado sem escolhas ou continuar a montagem abre o contexto correto.                                                                                                                                                                                                                                           |
| M10.2 Vitrine por finalidade | M10.1         | Alternar uso preserva teto e remove dados de jogo inaplicáveis. Até três linhas sem repetição, preços alinhados e FPS sustentado. Entrada contextual leva perfil e teto ao Guiado em Comparar ou filtra PCs montados. Abrir `/configuracao/[slug]` diretamente, pela Busca e por “Ver configuração” na vitrine. Conferir peças, ofertas, preço atual, evidências sob demanda, montados relacionados e personalização na Bancada. |
| M10.3 Radar, confiança e SEO | M10.1         | Até dois componentes e dois periféricos sem compensação. Adicionar preserva rolagem. Falha do Radar mantém a Busca funcional. Conferir Footer, divulgação, contatos ativos, canônica, sitemap e exclusão dos filtros e resultados privados do índice.                                                                                                                                                                            |
| M10.4 Aceite integrado       | M10.2, M10.3  | Demonstrar E2E-01 a E2E-12 com simulações, testar suspensão no adaptador e comparar as telas com o Stitch. Verificar produção separadamente, sem rotas de demonstração, cadastros fictícios, métricas de exemplo ou compra real em testes.                                                                                                                                                                                       |

**Evidências em M10.4.** Vincular o [parecer de QA](../.agents/skills/qa-review/templates/report.md) aos resultados do CI por jornada. Comparar capturas de telas estáveis sob as mesmas condições e registrar se cada diferença visual é intencional ou requer correção. Reproduzir falhas intermitentes com os registros do Playwright.

## M11 — Backend, administração e homologação

Aplicar os ADRs [0001](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md) e [0019](adr/0019-evolucao-versionada-do-banco-de-dados.md). Substituir fontes progressivamente e reaplicar os contratos de M02. O ambiente de homologação usa contas e dados isolados.

| Entrega                               | Depende de   | Critério de aceite observável                                                                                                                                                                                                            |
| ------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M11.1 Ambientes e migrations          | M10          | Instalar as dependências aprovadas. Validar configuração ausente, isolamento de credenciais, canário e CI. Criar banco limpo e atualizar uma base anterior de teste. Conferir restrições, permissões e conexão separada para migrations. |
| M11.2 Administração protegida         | M11.1        | Usar contas individuais autorizadas. Bloquear anônimo, administrador revogado e leitura ou alteração fora do escopo em entrada e DAL. Registrar autoria e horário. Exercitar chamadas diretas sem passar pela navegação.                 |
| M11.3 Leitura real pela DAL           | M11.1        | Repetir testes de contrato com banco isolado para produtos, ofertas, revisões, medições e montados. Verificar consultas em lote, DTOs mínimos e paridade de seleção com o adaptador simulado.                                            |
| M11.4 Curadoria e concorrência        | M11.2, M11.3 | Cadastrar modelos e vendedores, revisar e publicar composições, gerir evidência e fila de preços. A gravação antiga é recusada. Retirada técnica é imediata. Uma nova conferência legítima pode confirmar preço igual.                   |
| M11.5 Tentativas, cotações e métricas | M11.2, M11.3 | Repetir tentativa após reinício ou em outra instância sem duplicar contagens. Manter escolha e prazo. Deduplicar saídas entre modalidades. Aplicar retenção com relógio controlado e bloquear acesso cruzado.                            |
| M11.6 Homologação operacional         | M11.4, M11.5 | Demonstrar as 15 jornadas com destinos controlados. Suspender vendedor em todas as origens, restaurar banco e arquivos aplicáveis, ensaiar reversão e validar carga sintética inicial com relatórios de latência e erro.                 |

**Experimento em M11.4.** Se os testes concorrentes deixarem dúvidas sobre a ordem das gravações, avaliar verificação formal em um modelo pequeno de E2E-14. Procurar uma sequência que permita sobrescrever uma revisão mais recente. Reproduzir qualquer contraexemplo no banco isolado.

## M12 — Operação comercial e automação

Aplicar [permissões e estratégia comercial](ofertas.md), [validade](adr/0012-renovar-ofertas-por-observacao-comercial.md), [cache](adr/0017-cache-e-validade-comercial.md) e [integrações](adr/0018-integracoes-comerciais-assincronas.md).

| Entrega                         | Depende de | Critério de aceite observável                                                                                                                                                                                                                                           |
| ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M12.1 Pré-abertura              | M11        | Demonstrar uma configuração por peças revisada, publicada e com ofertas completas em cada um dos seis perfis. Verificar autorização por fonte, destinos, imagens, responsável, contato, privacidade, termos, transparência, origem oficial, SEO e plano de interrupção. |
| M12.2 Piloto manual             | M12.1      | Após liberação comercial, ativar apenas destinos verificados. Demonstrar revisão diária, validade efetiva, recuperação de falhas e reconferência em todas as origens. Acompanhar cobertura, saídas e erros sem confundir clique e venda.                                |
| M12.3 Primeira fonte automática | M12.2      | Com acesso autorizado, agendar uma fonte, repetir e atrasar observações, simular arquivo parcial, conflito manual, indisponibilidade e parcela confundida com total. Não publicar duplicatas, regressões ou alteração em massa suspeita.                                |
| M12.4 Monitoramento e retomada  | M12.3      | Medir última execução válida, atraso, falhas, cobertura e custo. Suspender e reativar a fonte sob revisão, provar bloqueio das saídas afetadas e manutenção manual. Liberar histórico e selos apenas com evidência e permissão.                                         |

**Triagem em M12.2 e M12.4.** No piloto manual, cruzar relatos com erros de reconferência e condições da oferta no instante da falha. Reproduzir com dados de teste e destino controlado. Em M12.4, automatizar a triagem inicial agrupando relatos e alertas por jornada e causa provável. Para cada grupo, reunir falhas de CI, evidências de QA e possíveis issues relacionadas. Publicar no GitHub somente após aprovação humana.

**Abertura e expansão são decisões distintas.** M12.1 condiciona a entrada no piloto manual. M12.3 e M12.4 dependem de uma fonte autorizada e não bloqueiam o piloto manual. Não exigir simultaneamente dois formatos de compra ou três parceiros para cada perfil. Se faltar autorização, registrar a dependência externa e manter a capacidade desligada. Adiar otimização de frete, alertas, expansão de lojas e previsões até cumprir os requisitos de dados de cada recurso.

## Jornadas de ponta a ponta

A partir de M02.4, usar a matriz como mapa funcional. Consulte os [cenários e o relatório por jornada](contratos-catalogo.md). Incluir o ID da jornada no título do teste Playwright, com a rota e o cenário no próprio teste. Gerar o relatório por ID com as capturas e, em caso de falha, o registro da execução. Para E2E-10, partir do [cenário de vencimento](adr/0005-reconferir-as-ofertas-selecionadas.md) já exercitado na [saída do Guiado](../e2e-dev/saida-modo-guiado.e2e.ts).

A coluna de referência indica a primeira entrega na qual demonstrar a jornada. Repetir os fluxos afetados no aceite de M10, com a DAL em M11 e antes da ativação aplicável em M12. Usar destinos de teste controlados, sem disparar cliques reais de afiliado.

| ID     | Jornada                           | Referência | Prova mínima                                                                                                                 |
| ------ | --------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| E2E-01 | Home → Guiado → jogo              | M07.1      | O envio válido gera uma recomendação e respeita o teto inclusivo.                                                            |
| E2E-02 | Home → Guiado → estudo            | M07.1      | Uso cotidiano e multitarefa funcionam sem jogo, resolução e FPS.                                                             |
| E2E-03 | Busca → adicionar → Minha Build   | M04.4      | O item entra uma vez e a pessoa continua nos resultados.                                                                     |
| E2E-04 | Minha Build → Bancada → completar | M06.4      | O subtotal só passa a total quando composição e ofertas permitem.                                                            |
| E2E-05 | Bancada → substituir → retornar   | M06.3      | Retorno à posição certa com custo e compatibilidade atualizados.                                                             |
| E2E-06 | Guiado → personalizar → Bancada   | M07.3      | Perfil, origem, revisão, quantidades e escolhas válidas acompanham a importação, inclusive em Multitarefa sem dados de jogo. |
| E2E-07 | PC montado → comparar peças       | M08.3      | Distinguir condições e omitir diferença sem dois valores completos.                                                          |
| E2E-08 | Importar sobre montagem existente | M07.3      | Cancelar mantém tudo. Confirmar preserva periféricos e permite desfazer enquanto seguro.                                     |
| E2E-09 | Radar → oferta → reconferir       | M10.3      | Identificar afiliação antes do clique e revalidar o destaque e o destino.                                                    |
| E2E-10 | Vencimento durante a compra       | M07.4      | Às 24 horas ou antes pelo prazo efetivo, recalcular e bloquear saída nas condições antigas.                                  |
| E2E-11 | Reabrir a montagem                | M03.4      | Recuperar escolhas, apontar itens indisponíveis e descartar preços obsoletos.                                                |
| E2E-12 | Edições em duas abas              | M03.4      | Preservar adições independentes e detectar confirmação baseada em versão antiga.                                             |
| E2E-13 | Administração → publicação        | M11.4      | Revisão liberada por conta autorizada aparece na leitura pública de homologação.                                             |
| E2E-14 | Duas edições administrativas      | M11.4      | A segunda edição desatualizada exige releitura. A auditoria identifica a gravação aceita.                                    |
| E2E-15 | Suspensão de vendedor             | M11.6      | Bloquear novas ofertas e saídas, inclusive em página aberta com preço anterior e em outra instância.                         |

## Critérios comuns de conclusão

1. **Ticket.** Registrar ID local, problema, resultado verificável, dependências, exclusões e estratégia de teste. Publicar especificações e tickets progressivamente pelo [tracker](agents/issue-tracker.md), com aprovação para publicar. Vincular sub-issues e usar bloqueios nativos para pré-requisitos reais. A relação com a issue mãe apenas organiza.
2. **Implementação.** Seguir [AGENTS.md](../AGENTS.md). Usar `/implement` com [TDD](../.agents/skills/tdd/SKILL.md), commits atômicos e testes de domínio e de integração pertinentes. Obter o resultado esperado de um contrato ou exemplo calculado de forma independente. Em mudança de fonte, repetir os testes de contrato. Em mudança de comportamento, atualizar a especificação e os casos observáveis.
3. **Validação local.** Exigir `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run security:check`, `npm test` e os testes relevantes. Validar build de cada marco e mudanças de configuração ou renderização com `npm run build`. Aplicar `npm run design:lint` a mudanças no design system e `npm run security:build-check` a ambiente e Next.js.
4. **Jornadas.** Rodar `npm run test:e2e` com build de produção e `npm run test:e2e:dev` com a demonstração. Atualizar testes de ausência de rota ou botão apenas quando o destino for liberado. Preservar prova negativa de que mocks e ferramentas internas continuam fora do build público.
5. **Interface.** Executar `/qa-review` com revisor independente e OpenCode Browse. Registrar os dois temas, teclado, foco, zoom de 200% e 400%, movimento reduzido, telas estreitas e largas e comparação com a referência. Exercitar carga, vazio, falha e recuperação. Incluir Axe e capturas reproduzíveis de telas estáveis. Repetir os cenários corrigidos.
6. **Aceite.** Anexar evidências ao PR e conferir as [metas de engenharia](architecture.md#metas-iniciais-de-engenharia), distinguindo testes locais de tráfego real. Realizar `/code-review`, resolver bloqueios e confirmar CI do último commit antes de integrar com autorização. Registrar pendências pelo motivo real. Após merge, aplicar a limpeza prevista no contrato dos agentes.

As entregas descrevem o comportamento a demonstrar. O fechamento de uma issue requer evidência da execução. A aprovação deste plano não declara tickets concluídos, capacidade medida ou parceiros contratados.
