# Modo Bancada

Contrato da rodada 5 da arquitetura integrada. As 66 decisões aprovadas descrevem o editor da [Minha Build](minha-build.md) a implementar conforme os [ADRs 0007](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md) e [0008](adr/0008-reconferir-a-compra-avulsa-na-bancada.md).

## Apresentação (Q1–Q6)

Usar “Modo Bancada” na navegação, “Bancada” em títulos e ações, “Montar peça por peça” para explicar o acesso e `/bancada` como endereço. Seguir os desenhos Obsidian e Alabaster da tela 3, a referência de montagem em tabela e o [design system](../DESIGN.md).

Abrir diretamente na montagem. Ordenar cabeçalho, faixa de resumo, alertas relevantes, tabela única de largura integral, categorias opcionais, resumo financeiro à direita e rodapé compacto. Sem banner ou coluna lateral permanente. A faixa acompanha a rolagem abaixo do cabeçalho com compatibilidade, potência, total ou subtotal, orçamento opcional e ações. Compactar quando houver pouca altura.

Usar como referências para QA largura máxima entre 1.440 e 1.536 px, margens responsivas, linhas preenchidas de 76–88 px e vazias de 52–60 px, miniaturas de 48–56 px, nomes de 14–16 px, informações secundárias de 12–13 px e preços monoespaçados alinhados.

| Coluna     | Conteúdo                                                                       |
| ---------- | ------------------------------------------------------------------------------ |
| Componente | Categoria e eventual pendência                                                 |
| Seleção    | Miniatura, modelo exato, dados essenciais e indisponibilidade quando aplicável |
| Qtd.       | Quantidade comercial                                                           |
| Preço      | Subtotal no PIX e preço anterior riscado apenas com desconto comprovado        |
| Loja       | Logotipo, identificação do vendedor e acesso a alternativas                    |
| Ações      | Comprar, trocar e remover                                                      |

Reservar frete, impostos e condições adicionais aos detalhes comerciais quando disponíveis.

## Posições e reaproveitamento (Q7–Q11)

Manter visíveis as posições principais vazias com “+ Escolher…” e oferecer o Guiado discretamente ao começar do zero. A ordem de seleção é livre e produz as mesmas verificações para as mesmas escolhas.

| Ordem visual | Posições                               | Necessidade                                                                  |
| ------------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| 1–2          | Processador e cooler                   | Processador e solução de refrigeração, inclusive a fornecida quando adequada |
| 3–5          | Placa-mãe, memória RAM e armazenamento | Obrigatórios                                                                 |
| 6            | Placa de vídeo                         | Necessária se não houver vídeo integrado utilizável                          |
| 7–8          | Gabinete e fonte                       | Obrigatórios                                                                 |
| 9            | Ventoinhas                             | Conforme necessidade                                                         |
| 10–12        | Monitor, periféricos e acessórios      | Opcionais                                                                    |

Identificar “Comprar”, “Já possuo” e “Sem oferta disponível”. Uma peça reaproveitada participa da montagem e das verificações, sem exigir oferta ou somar custo de compra. Exigir modelo exato para confirmar compatibilidade. Adiar preço personalizado, histórico de gastos e inclusão manual de modelos ausentes do catálogo.

## Seleção e edição (Q12–Q17)

Usar a [Busca contextual](busca.md) como seletor completo. Confirmar retorna à posição correspondente. Clicar na imagem ou no nome abre visão rápida lateral, em tela cheia no celular, com fotos, nome, especificações, compatibilidade, ofertas, detalhes completos e substituição. Ao fechar, recuperar foco e posição.

Manter Comprar, Trocar e Remover diretamente na linha, com nomes acessíveis e identificação ao receber foco ou ponteiro. Antes de substituir, comparar modelos, preços, diferença, novo custo conhecido, orçamento e conflitos. Oferecer cancelar ou confirmar conscientemente. Preservar as demais peças, inclusive quando a troca exigir outra plataforma.

Permitir desfazer a última adição, remoção, troca, alteração de quantidade ou de “Já possuo” enquanto a reversão for segura, inclusive entre abas. Respeitar os dez segundos e a pausa por interação no aviso de remoção. Adiar histórico de múltiplas etapas.

## Quantidades e inclusões (Q18–Q22)

Admitir um processador, uma placa-mãe, uma solução principal de refrigeração do processador, uma GPU dedicada, um gabinete e uma fonte. Memória, armazenamento, ventoinhas, monitores, periféricos e acessórios admitem vários itens. Manter a ação para adicionar outro abaixo dos escolhidos.

Usar controles compactos de quantidade. Recalcular capacidade, ocupação, compatibilidade e preço. Aplicar o [catálogo](catalogo.md) para cobertura comercial por um único vendedor e identificação de kits. Dois kits de 2 × 8 GB ocupam quatro slots e totalizam 32 GB. Mostrar a composição do kit e a quantidade comercial separadamente.

Identificar o cooler incluído confirmado na versão comercial, sem preço duplicado. Permitir escolher outro e restaurar o incluído ao remover o adicional, se ainda adequado. Mostrar vídeo integrado utilizável na posição da GPU com opção de adicionar placa dedicada. Reavaliar ambas as funções a cada troca de processador.

## Diagnóstico da montagem (Q23–Q28)

Avaliar separadamente completude, compatibilidade e disponibilidade comercial. Uma posição necessária vazia é uma pendência de completude. A verificação que depende dela aguarda a outra peça. Falta de estoque não muda compatibilidade.

| Estado técnico | Critério                                        |
| -------------- | ----------------------------------------------- |
| Compatível     | Requisitos aplicáveis confirmados com evidência |
| Atenção        | Há condição, limitação ou ação necessária       |
| Incompatível   | Conflito comprovado                             |
| Não verificado | Dados insuficientes para concluir               |

Registrar modelos, requisito, valores, fontes, resultado e ação possível por verificação. Identificar cobertura parcial e nunca inferir compatibilidade plena da simples ausência de conflitos. Mostrar a ocorrência nas linhas envolvidas, contando-a uma única vez no resumo. Abrir pelo indicador um painel de conflitos, avisos e verificações com explicações e ações para corrigir cada lado.

Permitir manter uma peça incompatível após avisar, mostrar a consequência, oferecer alternativas e obter confirmação explícita. Manter o conflito visível e a configuração editável. Enquanto houver conflito, não indicar compatibilidade confirmada.

Na avaliação compartilhada, `evaluateBuildCompatibility` recebe modelos do catálogo e quantidades, inclusive das peças reaproveitadas. Cada linha referencia ocorrências identificadas por regra, versão, requisito, modelos e posição da ventoinha quando aplicável. O resumo conta cada conflito uma vez. A precedência é conflito, atenção, pendência, não verificado e compatível. A cobertura parcial permanece visível mesmo quando há conflito. Os resultados das regras preservam valores e fontes.

Vídeo integrado exige prova de uso com a CPU e a placa escolhidas. O cooler precisa constar na versão comercial e ter adequação documentada. As revisões das provas devem coincidir com as cadastradas. Uma peça dedicada substitui a inclusão enquanto estiver selecionada. Sem prova aplicável, a função continua faltando. A avaliação independe de estoque, preço e recomendação.

## Regras técnicas (Q29–Q40)

Para comparar versões diferentes de BIOS, use a sequência de lançamentos documentada para a revisão exata da placa. A ordem alfabética ou numérica dos nomes não basta. A versão informada pelo proprietário só vale para o modelo e a revisão declarados. Sem uma sequência que inclua as duas versões, a comparação fica não verificada.

A placa e o controlador da CPU têm limites próprios. A contagem física de slots é compartilhada com a verificação de ocupação. `maxModules` indica o limite documentado de módulos em uso e `population` indica a taxa máxima a partir de determinada ocupação. Ultrapassar essa taxa exige atenção, sem concluir que os módulos não funcionam.

| Conjunto                      | Verificações                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CPU e placa-mãe               | Soquete, chipset, modelo, revisão da placa, suporte oficial e BIOS mínima. Aceitar versão instalada informada para placa já possuída. BIOS suficiente confirma esse requisito. Versão anterior atualizável ou versão instalada desconhecida com atualização possivelmente necessária gera atenção. Ausência comprovada de suporte gera conflito. Dados oficiais insuficientes ficam sem verificação. |
| Memória                       | Geração, formato DIMM ou SO-DIMM, tipo, slots, capacidade total e por módulo, controlador da CPU e restrições de ocupação. Alertar para mistura de kits e frequências, quatro módulos em condições exigentes ou perfis XMP/EXPO sem validação suficiente. Ausência na lista de memórias validadas, isoladamente, não comprova conflito. Evitar garantir velocidade anunciada.                        |
| Armazenamento                 | Verificar cada SSD SATA, M.2 SATA, M.2 NVMe e HD SATA contra formato físico, protocolo, interface, slots, portas, baias e alimentação. Considerar recursos compartilhados e portas desativadas. Procurar uma disposição válida antes de declarar conflito.                                                                                                                                           |
| GPU e gabinete                | Usar comprimento, altura, espessura, slots e espaço para conectores do modelo exato. Calcular espaço efetivo com radiadores e ventoinhas quando documentado. Sugerir outra posição apenas quando viável.                                                                                                                                                                                             |
| Placa-mãe e fonte no gabinete | Conferir formatos Mini-ITX, Micro-ATX, ATX, E-ATX e medidas admitidas. Verificar fonte ATX, SFX ou SFX-L, comprimento e interferência com baias.                                                                                                                                                                                                                                                     |
| Refrigeração                  | Separar adequação térmica de encaixe mecânico. Verificar soquete, fixação, altura, interferência com RAM e placa-mãe. Para refrigeração líquida incluir posição, dimensões, espessura do conjunto, interferências e conexões.                                                                                                                                                                        |
| Ventoinhas                    | Distinguir unidades incluídas, adicionais e de radiador. Conferir posições, dimensões, conexões e controladores. Evitar prescrever uma quantidade universal.                                                                                                                                                                                                                                         |
| Recursos adicionais           | Ampliar gradualmente a cobertura de USB frontal, USB-C, ventoinhas, iluminação RGB/ARGB, Wi-Fi, saídas de vídeo, resolução e frequência de monitor. Distinguir recurso opcional indisponível de impedimento de funcionamento.                                                                                                                                                                        |

### Leitura das medidas físicas

Em `checkPhysicalFit`, passe os modelos selecionados para gabinete, placa-mãe, fonte, GPU, CPU, memórias e cooler e a posição do radiador quando escolhida. Cada bloco `technical.fit` exige fonte para a variante exata. Use milímetros e listas completas de formatos, fixações, posições e conexões. A indicação antiga de um único formato só confirma esse formato. Uma medida omitida não prova encaixe e um excesso demonstrado pelo limite máximo continua sendo conflito.

Registre em `gpuLengthMm` a folga documentada na configuração de referência. Desconte em `fanIntrusionMm` apenas a ocupação adicional de ventoinhas do gabinete ainda não considerada. Para a fonte, informe a redução pelas baias em `bayIntrusionMm`, inclusive zero quando documentado. Para cada posição de radiador, use o espaço útil após as demais interferências. Some a espessura do radiador e das ventoinhas dele uma única vez. Em `gpuFreeDepthMm`, um número indica quanto dessa pilha cabe antes de invadir a área da GPU, `null` confirma caminhos independentes e a omissão deixa essa interferência desconhecida.

Informe em `fans` cada ventoinha do gabinete por posição, origem e destino da conexão. As incluídas já fazem parte da medida de referência, e a redução fixa `fanIntrusionMm` exclui as unidades selecionadas individualmente. Em posições lado a lado, vale a maior invasão adicional do caminho da GPU. A espessura de ventoinhas do radiador pertence apenas ao conjunto dele. Registre posições de radiador bloqueadas por cada ventoinha, inclusive uma lista vazia quando não houver interferência. Cada entrada de `headers` ou `controllerHeaders` representa um conector disponível. Reserve primeiro ventoinha e bomba do cooler e depois as ventoinhas do gabinete. Iluminação é opcional.

O resultado térmico exige evidência para o par cooler e CPU. A presença do cooler incluído não certifica sua capacidade. `dedicatedGraphicsSelected` indica se as medidas da GPU dedicada se aplicam. BAN06 determina se o vídeo integrado cobre a função.

### Distribuição do armazenamento

`checkStorageCompatibility` recebe placa-mãe, gabinete e linhas de armazenamento com modelo e quantidade. Reutilize o protocolo da ficha. Em `connection`, registre o formato físico (`2.5`, `3.5` ou, por exemplo, `M.2 2280`), a interface e a fonte. SSD e HD de baia usam porta de dados SATA e precisam de alimentação SATA. Módulos M.2 recebem energia do slot, inclusive no modo SATA. BAN05 verifica os cabos e a fonte.

Use inventários completos em `storagePorts` e `storageBays`, com identificadores únicos e evidência da variante. Uma lista vazia documenta ausência. Omita o inventário se a fonte for incompleta. Marque recursos indisponíveis com `disabled`. Cada modo reúne um par de protocolo e interface. Declare em `disables` as portas que deixam de funcionar ao ocupar o recurso ou, dentro de um modo, apenas ao usar aquele modo. Não extrapole uma restrição de M.2 SATA para NVMe.

A regra procura uma disposição para todas as unidades. Uma porta ou baia não pode ser reservada duas vezes. Se a disposição confirmada falhar, a regra considera também as opções sem evidência suficiente. Se só estas puderem resolver, o diagnóstico fica não verificado. A disposição retornada é uma sugestão técnica e não altera a montagem.

## Potência e fonte (Q41–Q45)

Separar demanda estimada em cenário definido, potência nominal da fonte e potência recomendada para dimensionamento. Resumir demanda e capacidade em watts quando houver base suficiente, com detalhes acessíveis. Indicar consumo parcial ou indisponível quando faltarem dados.

Considerar limites aplicáveis da CPU, GPU, placa-mãe, RAM, armazenamento, bombas, ventoinhas e demais dispositivos alimentados pelo PC. Distinguir medições, limites declarados e estimativas conservadoras. Somar TDPs ou aplicar uma margem percentual universal não comprova adequação. Exigir metodologia validada, requisitos dos modelos e condições de carga.

Conferir separadamente alimentação da placa-mãe, CPU, GPU, SATA, quantidade de cabos e conectores, padrões e adaptadores explicitamente suportados. Avaliar eficiência, potência, proteções, conectividade, plataforma, revisão e testes confiáveis. O selo 80 PLUS isolado não sustenta uma avaliação geral de qualidade.

### Evidências elétricas da seleção

`checkPowerCompatibility` recebe um cenário de carga, a fonte e as linhas de consumo da seleção, inclusive itens já possuídos e acessórios alimentados pelo PC. O identificador do cenário deve mudar quando a carga ou a metodologia mudar. Apenas uma metodologia validada com descrição e fonte permite somar valores do mesmo cenário. Preserve a natureza dos valores em watts, distinguindo medição, limite declarado e estimativa conservadora. Os dados técnicos são entradas da regra. A validação da metodologia e das fontes cabe à curadoria.

Use `unit` para consumo por unidade e `sold-set` para o conjunto vendido. A soma usa miliwatts inteiros e aceita até três casas decimais em watts. Se a medição conjunta incluir bomba ou ventoinhas identificadas em outras linhas, registre `includedIn` com o modelo e a fonte da evidência. A exclusão vale para a soma. Declare as conexões ainda necessárias em cada linha, sem repetir as já cobertas. Uma lista de conectores vazia documenta ausência de exigências externas. Omitir a ficha deixa a verificação em aberto. Para armazenamento, o formato do BAN04 determina alimentação por slot ou SATA.

A potência recomendada deve ser documentada para o cenário e a lista exata de modelos e quantidades. Sem essa evidência não há margem automática. Um subtotal acima da potência nominal já demonstra insuficiência. Ficar abaixo apenas da recomendação exige atenção. Consumo parcial não confirma dimensionamento. A cobertura é das linhas informadas. BAN06 determina a completude da montagem.

Cada cabo e cada conector físico têm identificador próprio no inventário da fonte. Requisitos por unidade vendida podem exigir cabos distintos. Um adaptador precisa de fonte, entradas, saída e lista explícita de modelos suportados. Cada adaptador disponível e cada entrada física só podem ser reservados uma vez. A verificação desses requisitos não certifica a qualidade da fonte.

## Orçamento e lojas (Q46–Q52)

Permitir definir teto opcional ou importá-lo do Guiado. Mostrar saldo ou excesso sobre as peças do PC a comprar sem bloquear edições. Com faltas, qualificar o saldo como parcial. Separar no resumo peças a comprar, itens já possuídos, periféricos, acessórios e total combinado no PIX sem frete. Com preços pendentes, mostrar subtotal conhecido e quantidade pendente. Exibir economia comprovada e delimitar os itens cobertos quando a referência for parcial.

Mostrar inicialmente a menor oferta válida na linha. Expandir as secundárias abaixo do bloco inteiro, cada uma com “Comprar”, sem seletores de loja. “Usar este preço” muda somente a escolha daquele item, com opção “Voltar ao menor preço”. Atualizar orçamento e preservar as outras escolhas. Seguir o [ADR 0008](adr/0008-reconferir-a-compra-avulsa-na-bancada.md) na saída individual. Em etapa posterior, “Organizar compras” agrupa por loja e vendedor, antes da otimização de frete prevista no [contrato de ofertas](ofertas.md). Nunca abrir todas as lojas automaticamente.

## Origem e desempenho (Q53–Q56)

Seguir as [regras de personalização e desempenho](personalizacao-e-desempenho.md) ao reconhecer outra revisão após a edição. Manter separadas a origem, a revisão aplicável e a evidência de FPS.

Preservar o teto e o perfil de uso do [Guiado](modo-guiado.md). Manter jogo, resolução e prioridade apenas para jogos. Ao converter um [PC montado](pcs-montados.md), preservar o produto e a revisão de origem, recalculando os preços individuais. Mostrar a origem discretamente e identificar como personalizada a composição alterada. Exibir FPS somente enquanto a evidência se aplicar à composição atual. Retirar estimativas invalidadas. Excluir calculadoras genéricas de gargalo ou FPS.

“Restaurar configuração recomendada” verifica publicação e ofertas, apresenta diferenças e pede confirmação. Se a versão foi retirada, oferecer nova consulta. Preservar monitores, demais periféricos e acessórios opcionais na importação e na restauração, reavaliando dependências. Ventoinhas internas participam da comparação das peças a substituir.

## Celular e ações (Q57–Q62)

Reorganizar cada linha verticalmente, sem rolagem horizontal. Usar barra inferior fixa de custo e pendências apenas na Bancada móvel, respeitando área segura e a última linha. Expandir para orçamento, compatibilidade, potência, preços pendentes e subtotais. “Ir para componente” mostra estados e leva à posição escolhida.

Agrupar em “Mais opções” orçamento, revisão de compatibilidade, restauração quando aplicável, cópia da lista e limpeza confirmada. Copiar texto com peças, quantidades, preços disponíveis, data e pendências. Excluir dados privados, IDs internos, rastreamento e links comerciais temporários. Salvar automaticamente na Minha Build e sinalizar falhas. Adiar links compartilháveis, contas e múltiplas montagens.

## Regras compartilhadas e validação (Q63–Q66)

Usar regras puras, identificáveis e independentes da interface, compartilhadas entre Bancada, Busca, Guiado e Minha Build segundo o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). Definir aplicabilidade, evidências, resultado e motivo por regra. Implementar em níveis de cobertura, sem declarar aprovação geral enquanto faltar verificação crítica aplicável.

1. Essencial. Soquete, suporte da CPU, geração, slots e capacidade de RAM, vídeo e cooler.
2. Física. Gabinete, formatos, dimensões, radiadores e armazenamento.
3. Elétrica. Fonte, potência, conectores e alimentação.
4. Avançada. BIOS, recursos compartilhados, interferências e funcionalidades adicionais.

Usar TDD com Vitest para domínio e contratos, Testing Library para interações e Playwright para jornadas. Exigir os casos abaixo em cada entrega aplicável.

| Cenário                                                                  | Resultado esperado                                                                                                               |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| CPU AM5 e placa AM4, DDR5 e placa DDR4, quatro módulos e dois slots      | Conflito específico                                                                                                              |
| BIOS instalada desconhecida com requisito mínimo documentado             | Atenção                                                                                                                          |
| Dimensão ausente da GPU ou comprimento que excede a folga confirmada     | Não verificado no primeiro caso e incompatível no segundo                                                                        |
| SSD sem conexão viável ou fonte suficiente em watts sem conector exigido | Incompatível                                                                                                                     |
| CPU sem vídeo integrado e sem GPU ou cooler incluído adequado            | Falta vídeo no primeiro caso e refrigeração preenchida no segundo                                                                |
| Peça já possuída ou oferta vencida                                       | Preservar avaliação técnica, excluir a primeira do custo e indicar pendência de preço na segunda se não houver substituta válida |
| Mesmas peças em ordens diferentes ou troca cancelada                     | Resultado técnico idêntico entre ordens e montagem intacta ao cancelar                                                           |

### Experimento de sequências de edição (BAN10)

O [teste de sequências](../src/features/build/workbench-sequences.test.ts) cobre 24 combinações determinísticas. Cada caso parte de uma montagem vazia e usa o catálogo simulado e o relógio fixo do projeto. A ordem em que o Vitest executa os casos pode mudar sem alterar as ações de cada um.

| Escolha                                             | Variações                                                             |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| Primeira inclusão                                   | CPU A ou placa-mãe B, depois a outra peça                             |
| Após incluir dois módulos e cancelar a troca de CPU | Confirmar a troca antes ou depois de aumentar a quantidade para cinco |
| Após marcar a placa como já possuída                | Remover a memória ou a placa                                          |
| Desfazer                                            | Imediato, após outra edição ou com outra edição de mesma revisão      |

Cada sequência tem nove ou dez passos. A cada passo, o teste confere modelos, modo de compra, quantidades, custo conhecido, pendência por modelo e conflitos por requisito. As expectativas usam valores fixos do cenário. CPU A, placa B e a oferta de dois módulos custam R$ 2.400 juntos. A CPU B reduz o total para R$ 1.880 e introduz o conflito AM5 × AM4. Cinco módulos excedem quatro slots e ficam sem oferta para essa quantidade. Com a placa reaproveitada, restam R$ 500 conhecidos, uma pendência e os dois conflitos.

O cancelamento deve preservar a montagem inteira. Para testar a reversão obsoleta, uma segunda edição define o teto de R$ 4.500 a partir da montagem anterior ou posterior à remoção. O conteúdo concorrente precisa permanecer intacto mesmo quando os números de revisão coincidem.

#### Reprodução

Na raiz do projeto, com o ambiente local configurado conforme o README, execute em PowerShell:

```powershell
npm test -- src/features/build/workbench-sequences.test.ts
npm test -- src/features/build/workbench-sequences.test.ts --sequence.shuffle --sequence.seed=225
npm run test:e2e:dev -- bancada.e2e.ts --grep "E2E-05|confirma o impacto dos kits|invalida desfazer obsoleto|rejeita uma revisão antiga|trocas consecutivas" --workers=3 --fully-parallel --repeat-each=2
```

Para reproduzir um caso, acrescente `-t "início cpu · troca primeiro · remover memory · desfazer mesma revisão"` ao primeiro comando. Se surgir um defeito, retire passos dispensáveis até isolar a menor sequência que ainda falha e mantenha essa sequência como regressão.

#### Resultado e limites

Na execução inicial sobre `66cd48e`, passaram as 24 sequências na ordem padrão e as mesmas 24 com a semente 225. Os cinco [percursos existentes](../e2e-dev/bancada.e2e.ts) passaram duas vezes cada. Nenhuma falha funcional exigiu uma regressão adicional.

O Vitest verifica as operações de domínio e suas leituras de preços e diagnóstico. Representa concorrência com duas versões da montagem em memória. O Playwright exercita navegação, foco, confirmações, persistência e abas reais em contextos isolados. O recorte mantém a matriz de jornadas existente e não cobre todas as ordens possíveis, expiração de ofertas ou todos os intercalamentos entre abas.
