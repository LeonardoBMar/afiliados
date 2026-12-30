# Catálogo de produtos e ofertas

Contrato aprovado na rodada 3 da arquitetura integrada. Estas 33 decisões orientam o [MVP](mvp.md) e a evolução dos contratos simulados do [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md).

## Identidade compartilhada (Q1–Q5)

Home, Guiado, Bancada, Busca, Minha Build, Radar, Periféricos, páginas de detalhe e administração consultam o mesmo catálogo. Cada tela apresenta apenas os dados necessários. Uma configuração revisada referencia componentes. Um PC montado tem identidade e ofertas próprias.

- A família reúne modelos relacionados. Cada combinação comercial distinta de variantes corresponde a um modelo exato. Ofertas e itens da [Minha Build](minha-build.md) apontam para esse modelo. Uma variante dispensa um segundo cadastro quando o próprio modelo já identifica a combinação.
- Usar identificador interno estável. Corrigir o título ou mudar o endereço legível da página preserva as referências. Registrar separadamente código do fabricante (MPN), GTIN (incluindo EAN e UPC) quando disponíveis e código do anúncio na loja (SKU).
- Conferir marca, códigos, atributos técnicos e variante antes de unir cadastros. Títulos iguais ou parecidos são pistas insuficientes. Encaminhar divergências para revisão manual.
- Separar marca do produto, fabricante, fornecedor do chip e tecnologias. Uma ASUS Dual GeForce RTX 4060 é encontrada pela marca ASUS, pelo chip NVIDIA e pelas tecnologias confirmadas para o modelo.

## Cobertura e categorias (Q6–Q10)

| Grupo                | Incluir no MVP                                                                                                                  | Deixar para expansão                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Componentes          | Processadores, placas-mãe, placas de vídeo, memória RAM, SSDs, HDs, fontes, gabinetes, coolers a ar, water coolers e ventoinhas | Placas de rede e Wi-Fi, placas de som, controladoras e armazenamento externo                            |
| Periféricos          | Mouses, teclados, mousepads, headsets, fones de ouvido, inclusive intra-auriculares (IEMs), e monitores                         | Microfones, webcams, controles, caixas de som, conversores de áudio, amplificadores e braços de monitor |
| Acessórios opcionais | Pasta térmica, cabos, suportes, adaptadores, extensões, hubs, iluminação e organizadores                                        | Ampliar conforme a curadoria                                                                            |

Usar poucos níveis, como Hardware → Armazenamento → SSD, Hardware → Refrigeração → Ventoinha e Periféricos → Áudio → Headset. Tratar DDR4, DDR5, NVMe, OLED e efeito Hall como atributos. Acessórios opcionais têm subtotal próprio e ficam fora do orçamento do PC.

No M09, monitor, mouse, teclado e headset têm atributos técnicos especializados. Mousepads, fones de ouvido, IEMs e os acessórios opcionais da tabela usam inicialmente a ficha básica de identidade, categoria e ofertas. Classificar como IEM apenas quando o modelo estiver identificado como tal. Fones e IEMs não herdam atributos de headset. A ausência de informação técnica não implica ausência de um recurso e não gera filtro técnico.

Excluir notebooks, celulares, consoles, TVs, cadeiras, mesas, usados, recondicionados, programas e licenças de sistema operacional. Aplicar aos [PCs montados](pcs-montados.md) a seleção própria do piloto. Distinguir variante, revisão de composição e entrega por oferta. Registrar o sistema incluído como condição comercial do PC.

## Especificações e evidência (Q11–Q16)

Definir e validar os atributos por categoria. Usar campos estruturados para pesquisa, comparação, filtros e compatibilidade. Um termo no título comercial por si só não comprova uma característica.

| Categoria      | Dados a registrar quando aplicáveis                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| Processador    | Soquete, geração, núcleos, threads, frequências, vídeo integrado, potência e cooler incluído                   |
| Placa-mãe      | Soquete, chipset, formato, memória aceita, slots, M.2, PCIe, BIOS e conectividade                              |
| Placa de vídeo | Chip, capacidade e tipo de memória, dimensões, potência, conectores e saídas de vídeo                          |
| Memória        | Geração, capacidade total e por módulo, número de módulos, taxa de transferência, latência, tensão, XMP e EXPO |
| SSD            | Capacidade, interface, formato, protocolo, velocidades e resistência à escrita                                 |
| HD             | Capacidade, formato, interface e rotação                                                                       |
| Fonte          | Potência, formato, eficiência, modularidade, conectores e proteções                                            |
| Gabinete       | Formatos de placa-mãe, limites de placa de vídeo e cooler, posições e dimensões de ventoinhas e radiadores     |
| Cooler         | Soquetes, fixação, dimensões e ventoinhas. Para refrigeração líquida, dimensões e espessura do radiador        |
| Ventoinha      | Dimensões, conexão, rotação e iluminação                                                                       |
| Mouse          | Sensor, peso, dimensões, formato, conexão, taxa de consulta e bateria                                          |
| Teclado        | Layout, tamanho, switches, tecnologia, Rapid Trigger, conexão e taxa de consulta                               |
| Mousepad       | Dimensões, espessura, material, superfície e deslizamento                                                      |
| Headset e fone | Conexão, peso, transdutores, microfone e bateria. Para IEM, incluir impedância, sensibilidade, conector e cabo |
| Monitor        | Diagonal, resolução, painel, frequência, sincronização, conexões e ajustes                                     |

Guardar preços em centavos inteiros de real. Normalizar medidas em mm, g, W, MHz, MT/s, Hz, ms e RPM conforme a grandeza. Usar polegadas para diagonal, GB para capacidade nominal e distinguir medidas decimais de binárias. Exibir TB, GHz ou kHz quando facilitarem a leitura, sem perder precisão nos filtros.

Distinguir presença confirmada, ausência confirmada, dado desconhecido e atributo inaplicável. Se o manual omitir o cooler, a inclusão segue desconhecida. Guardar a origem de cada afirmação. Usar fabricante e manuais para especificações, medições independentes com metodologia para desempenho, vendedor para condições comerciais e curadoria para avaliações justificadas. Preservar divergências para revisão em vez de sobrescrevê-las automaticamente.

## Variantes, kits e substituições (Q17–Q21)

Separar modelos por cor, capacidade, overclock de fábrica, layout, acessórios de fábrica ou revisão de hardware, mesmo com títulos e preços iguais. Agrupar visualmente apenas variações estéticas de modelos tecnicamente iguais. Ao trocar a cor, atualizar imagem, identidade, disponibilidade e ofertas juntas. Aplicar os filtros à variante exibida. Manter diferenças técnicas em resultados distintos.

O kit homogêneo é uma unidade de venda. Distinguir quantidade comprada, capacidade e ocupação física. Combos heterogêneos, como processador com placa-mãe, ficam para etapa posterior.

Na Bancada, conte os módulos com `memoryComposition`. Uma placa com zero slots documentados gera conflito com memória avulsa. Uma contagem desconhecida deixa a verificação em aberto. Na futura integração da DAL, a ausência comprovada de slots na ficha física (`memory_slots_state = 'absent'` com fonte) corresponde a zero no domínio. Preserve a fonte e nunca converta uma informação desconhecida em zero.

| Compra                              | Quantidade comercial | Módulos | Capacidade | Oferta exigida        |
| ----------------------------------- | -------------------- | ------- | ---------- | --------------------- |
| Dois módulos avulsos iguais de 8 GB | 2                    | 2       | 16 GB      | Duas unidades avulsas |
| Um kit de 2 × 8 GB                  | 1                    | 2       | 16 GB      | Um kit                |
| Dois kits iguais de 2 × 8 GB        | 2                    | 4       | 32 GB      | Dois kits             |

Somente o modelo idêntico compartilha ofertas. Uma variante pertence à mesma família. Um equivalente atende aos critérios explicitados para aquele uso. Uma alternativa é outra opção a avaliar. Classificar uma troca como melhoria ou redução apenas com direção, critério e evidência, pois ganhar capacidade pode significar perder velocidade. Toda substituição segue a confirmação da Minha Build.

## Ofertas de múltiplas lojas (Q22–Q28)

Distinguir a plataforma do vendedor efetivo. Registrar responsável pela entrega, procedência, garantia, condições de pagamento e vínculo de afiliado por oferta. Usar apenas vendedores avaliados pela curadoria. KaBuM!, Amazon Brasil, Pichau, Terabyte e Mercado Livre são exemplos possíveis, sem pressupor parceria ou aprovação de todos os vendedores.

1. Para cada modelo e quantidade, exigir uma oferta que cubra sozinha a compra exata. Exigir estoque, vendedor aprovado, link ativo e [validade efetiva da oferta](ofertas.md), de no máximo 24 horas. Comparar pelo PIX incondicional, depois pela conferência mais recente e pelo menor identificador persistente. Comissão não afeta a ordem.
2. Consolidar anúncios repetidos do mesmo vendedor na mesma plataforma para modelo, quantidade e condições iguais. Manter o melhor elegível. Buscar por modelo retorna um resultado mesmo quando várias lojas o vendem.
3. Apresentar primeiro a melhor oferta de cada plataforma. Permitir expandir as demais, identificando vendedor e eventual comissão antes da ação. Contar plataformas e ofertas separadamente. Duas ofertas de vendedores diferentes da Amazon representam uma loja e duas ofertas.
4. Mostrar cartão, parcelas, cupom, cashback, assinatura ou primeira compra somente quando verificados e separados do preço padrão. Esses benefícios não alteram a ordem pelo PIX.
5. No lançamento, aceitar somente ofertas nacionais. Uma expansão internacional exigirá filtro próprio, origem explícita e custo total verificado.
6. Um modelo publicado sem oferta válida continua pesquisável, sem preço vencido ou compra ativa. Oferecer alternativas e permitir adicionar itens avulsos à montagem com preço pendente. Para o PC inteiro, seguir a conversão de composição confirmada. A [recomendação do Guiado](modo-guiado.md) exige cobertura comercial completa.

## Apresentação, publicação e manutenção (Q29–Q33)

- **Imagens.** Usar área quadrada para produtos e miniaturas comerciais, 4:3 para configurações e 16:9 para jogos. Permitir composições editoriais próprias. Centralizar o produto inteiro, preferir fundo transparente, registrar procedência e direito de uso, usar `next/image` e reservar a área com uma imagem de categoria quando faltar a foto.
- **Nomes.** Manter título canônico, versão compacta que identifique a variante e nomes alternativos usados pelas lojas para ajudar na busca.
- **Dados necessários por uso.** Avaliar se o cadastro sustenta cada finalidade. A busca exige identidade, categoria e dados essenciais. Filtros exigem atributos estruturados. A comparação comercial exige modelo exato e ofertas verificadas. Compatibilidade exige dados suficientes para cada regra. O Guiado exige revisão e evidência de adequação. FPS exige medição comparável e rastreável. Destaques de desconto ou mínima no Radar exigem referência válida.
- **Publicação.** Separar rascunho, em revisão, publicado e arquivado da disponibilidade comercial, conforme o [ADR 0003](adr/0003-separar-revisao-tecnica-e-ofertas.md). Preservar as referências de montagens existentes. Excluir arquivados de novas buscas e recomendações, manter identificação histórica e exigir revisão para republicar.
- **Manutenção.** Começar por curadoria manual. Aplicar a mesma validação, normalização, identificação de modelos e revisão humana de conflitos às futuras importações por arquivos, APIs e feeds. Na etapa Frontend First, simular esses contratos sem integração comercial.
