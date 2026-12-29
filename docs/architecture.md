# Arquitetura integrada do KuroTech BR

**Decisões aprovadas em 16 de dezembro de 2026.** Este documento consolida a arquitetura de destino. O [roadmap](roadmap.md) identifica o que construir, em que ordem e como demonstrar o aceite. O [MVP](mvp.md) define o produto e as condições de abertura do piloto. Consulte também o [glossário](../GLOSSARY.md), o [design system](../DESIGN.md) e o [contrato dos agentes](../AGENTS.md).

## Guia de leitura

As dez rodadas da arquitetura integrada somam **595 decisões**. A contagem exclui as entrevistas anteriores da primeira Home e do primeiro Guiado. O quadro aponta o contrato vigente por tema. Os números de perguntas são locais a cada rodada.

| Rodada | Decisões | Contrato de referência                                                                                                             |
| ------ | -------: | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1      |       12 | [Escopo, jornadas e relação entre as quatro entradas](mvp.md) e [ADR 0007](adr/0007-montagem-compartilhada-e-edicao-na-bancada.md) |
| 2      |       27 | [Minha Build](minha-build.md)                                                                                                      |
| 3      |       33 | [Catálogo](catalogo.md)                                                                                                            |
| 4      |       47 | [Busca e Filtros](busca.md)                                                                                                        |
| 5      |       66 | [Bancada](bancada.md)                                                                                                              |
| 6      |       63 | [Personalização e desempenho](personalizacao-e-desempenho.md)                                                                      |
| 7      |       65 | [Perfis de uso e PCs montados](pcs-montados.md)                                                                                    |
| 8      |       72 | [Ofertas e operação comercial](ofertas.md)                                                                                         |
| 9      |       90 | [Home e navegação](home.md)                                                                                                        |
| 10     |      120 | Arquitetura, ADRs 0013 a 0019 e [entregas](roadmap.md)                                                                             |

A [especificação inicial do Guiado](modo-guiado.md) preserva MG01–MG16 e seus testes de jogos por peças. Para a experiência integrada, aplicar os perfis e modalidades da rodada 7, a validade da rodada 8 e as entradas da rodada 9. Os planos locais descrevem a evolução de cada área. O roadmap define as dependências entre elas. Em caso de conflito ainda aberto, apontar o ADR e o efeito antes de alterar o contrato.

## Ponto de partida

No levantamento, o projeto usa Next.js 16.5.1, React 19.3.1, TypeScript estrito, Tailwind CSS 4, Zod, T3 Env e npm. Vitest, Testing Library, Playwright e Axe já estão instalados. A Home e as páginas institucionais têm rotas públicas. O Guiado e os dados de demonstração estão isolados no desenvolvimento. Supabase e Drizzle entram em M11. As integrações comerciais dependem de autorização em M12.

| Evidência atual                                                                                                                                                                                                                                                | Mudança necessária                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vitrine](../src/features/showcase/queries.ts) e [recomendações](../src/features/recommendations/queries.ts) já compartilham avaliação. A [ação do Guiado](../src/features/guided-setup/consultation/consultation.server.ts) também lê a simulação para cotar. | Injetar fonte e relógio em todos os caminhos, inclusive cotação e recuperação. Testar a jornada executada pela interface.                                         |
| [Catálogo](../src/features/catalog/schemas.ts) e [Radar](../src/features/radar/schemas.ts) têm estruturas distintas.                                                                                                                                           | Unificar identidade, vendedores e observações. Preservar a seleção editorial do Radar.                                                                            |
| [Disponibilidade](../src/features/catalog/availability.ts) usa o limite fixo do piloto e pressupõe uma configuração completa.                                                                                                                                  | Separar vencimento efetivo, subtotal da montagem e elegibilidade de uma recomendação.                                                                             |
| [Sessão](../src/features/guided-setup/session/guided-session.ts), [métricas](../src/features/guided-setup/metrics/metrics.ts) e [resposta do Guiado](../src/features/guided-setup/consultation/consultation-result.ts) refletem a primeira jornada.            | Estender dos quatro perfis de jogo para os seis de uso. Levar identidade estável e revisão até a importação, distintas do token temporário.                       |
| [Comparação da vitrine](../src/features/showcase/queries.ts) admite igualdade de campos opcionais.                                                                                                                                                             | Exigir evidência positiva do protocolo. Duas ausências não demonstram comparabilidade.                                                                            |
| [Reconferência do Guiado](../src/features/guided-setup/reconfirmation/reconfirmation.ts) e [Radar](../src/features/radar/queries.ts) cobrem duas origens.                                                                                                      | Acrescentar seleção avulsa e computador completo. Separar a política de saída da validação comercial comum.                                                       |
| [CI](../.github/workflows/ci.yml), [canário](../scripts/check-env-security.mjs) e testes de produção protegem o ambiente inicial.                                                                                                                              | Evoluir os testes junto com cada ativação. Substituir mapas locais de tentativas, cotações e métricas por persistência compartilhada antes de operar em produção. |

## Estrutura e limites (Q1–Q15)

Adotar o [monólito modular](adr/0013-monolito-modular-e-limites-entre-funcionalidades.md). Um repositório, um contexto de domínio, uma aplicação Next.js e um PostgreSQL principal. O App Router atende páginas públicas e administrativas, consultas, ações e endpoints. A navegação consulta o catálogo disponível enquanto as integrações executam fora da requisição do visitante.

```mermaid
flowchart TD
  UI["Home · Guiado · Busca · Bancada · Produto · Administração"] --> UC["Consultas e operações de cada funcionalidade"]
  UC --> R["Regras puras de avaliação, preço e seleção"]
  UC --> P["Contratos de leitura e escrita"]
  DEV["Adaptadores de desenvolvimento e testes"] -. implementam .-> P
  DAL["DAL no servidor"] -. implementa .-> P
  DAL --> DB[("PostgreSQL no Supabase")]
  S["Supabase Auth"] --> DAL
  J["Trabalhos assíncronos autorizados"] --> UC
  B["Minha Build no navegador"] --> UI
```

O caso de uso valida a entrada, pede à fonte apenas os dados necessários, valida o retorno, executa as regras e produz um DTO específico. Dependências de infraestrutura são injetadas. Uma função pura nunca abre uma conexão. Um Server Component pode chamar a consulta diretamente. Manter Route Handlers para operações HTTP com contrato próprio, como a [consulta interrompível](adr/0006-recuperacao-da-consulta-guiada.md), e Server Actions para mutações apropriadas.

| Local                                | Responsabilidade                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                           | Rotas, layouts, carregamento, erros e metadados. Grupos `(marketing)`, `(dashboard)` e `(dev)`. Handlers HTTP finos em suas rotas.     |
| `src/components/ui/` e `src/styles/` | Primitivas acessíveis e tokens dos dois temas, conforme [ADR 0002](adr/0002-design-system-proprio.md). Sem DAL ou decisões comerciais. |
| `src/features/<feature>/`            | Regras, contratos, casos de uso, consultas, ações, componentes, DAL e testes pertinentes.                                              |
| `src/lib/`                           | Utilitários reutilizáveis de moeda, datas, URL e validação, além do ambiente centralizado.                                             |
| `src/server/`                        | Infraestrutura privada de banco, autenticação, integrações, trabalhos, armazenamento e observabilidade.                                |
| `src/mocks/`                         | Dados, construtores e cenários determinísticos acessíveis apenas por adaptadores de desenvolvimento e testes.                          |

Usar inglês no código e pt-BR na interface, nos documentos e nos tickets. Começar com poucos arquivos por funcionalidade. Extrair subpastas de domínio, schemas, queries, ações e componentes conforme crescerem. Preservar APIs públicas, mover código sob testes e automatizar verificações de importações proibidas e ciclos conforme os módulos surgirem.

### Responsabilidade dos módulos

| Módulos de destino                                    | Dono da decisão                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `catalog`, `merchants`                                | Identidade e atributos dos produtos. Plataforma, vendedor e permissões comerciais.                   |
| `offers`, `pricing`                                   | Elegibilidade e estoque. Preço de referência, ordenação comercial, totais, descontos e histórico.    |
| `configurations`, `prebuilt-pcs`                      | Revisão editorial de uma composição por peças. Produto vendido inteiro, revisão anunciada e entrega. |
| `compatibility`, `benchmarks`                         | Requisitos e conflitos técnicos. Medições, protocolos, aplicabilidade e comparação.                  |
| `recommendations`                                     | Filtrar candidatas avaliadas e selecionar por perfil, modalidade, teto e preferência editorial.      |
| `build`                                               | Operações e persistência da Minha Build, compartilhadas entre páginas.                               |
| `search`, `product`, `peripherals`                    | Consulta e comparação, detalhe do modelo e experiência especializada de periféricos.                 |
| `product-personalization`                             | Integra a oferta escolhida no Produto com a comparação comercial e a importação da Minha Build.      |
| `guided-personalization`                              | Integra Guiado, Busca, catálogo e Minha Build para importar ou trocar peças.                         |
| `guided-setup`, `workbench`                           | Jornada orientada e editor completo. Os dois usam os mesmos módulos de avaliação.                    |
| `home`, `showcase`, `radar`                           | Descoberta, seleção de configurações por perfil e destaque de ofertas.                               |
| `navigation`, `appearance`, `footer`, `institutional` | Navegação entre jornadas, preferência visual e informação institucional.                             |
| `admin`, `analytics`                                  | Curadoria protegida, auditoria e contagem de eventos permitidos.                                     |

A Busca pode usar `build` sem depender de `workbench`. O catálogo ignora a Home, a elegibilidade de ofertas ignora a tela do Guiado e a compatibilidade ignora o React. Colocar a composição entre módulos no caso de uso consumidor. Extrair uma regra compartilhada no módulo proprietário quando duas jornadas precisarem da mesma decisão.

Preservar um único projeto npm. Adiar monorepo, microsserviços, cache distribuído, mecanismo de busca externo e filas externas até haver demanda medida. Justificar novas bibliotecas de estado, consulta ou UI com um caso concreto. Considerar infraestrutura local de banco em M11. Avaliar extração de serviço quando volume, isolamento de falhas ou implantação independente compensarem o custo.

## Contratos e identidade (Q16–Q32)

Validar entradas externas como `unknown` com Zod e inferir tipos quando o contrato coincidir. Abranger formulários, URLs, ações, handlers, persistência local, mocks, integrações, ambiente e respostas de fontes. Diferenciar registro do banco, modelo de domínio e DTO público. Construir DTOs por seleção explícita. Comissão interna, credenciais, auditoria e destino comercial privado ficam no servidor.

- **Identidade.** Distinguir IDs opacos e tipados de produto, modelo, loja, vendedor, oferta, configuração, revisão, medição e tentativa. Derivar os tipos distintos de schemas validados. Slugs servem à navegação. Um token de cotação não identifica a configuração salva.
- **Valores.** Calcular em centavos inteiros seguros, inclusive multiplicações, totais, igualdade no teto e diferença de um centavo. Definir precisão decimal e regra de arredondamento para percentuais comerciais. Exibir BRL na interface.
- **Tempo.** Transportar instantes com fuso explícito, persistir em `timestamptz`, injetar o relógio e agregar por data de Brasília. Usar o mesmo instante de referência para comparar candidatas em uma consulta.
- **Estados.** Usar uniões discriminadas. Distinguir disponível, acima do teto, indisponível, sem cobertura técnica e falha recuperável ou definitiva. Na contagem comercial do Guiado, registrar falta de cobertura como motivo de indisponibilidade quando a consulta for conclusiva. Manter falha de serviço e interrupção separadas dos três resultados comerciais do [MVP](mvp.md).
- **Evolução.** Versionar formatos persistidos de montagem, tentativa, revisão, observação, importação e métricas. Validar versões conhecidas e prever tratamento explícito para formatos incompatíveis. Modelar atributo confirmado, ausente, desconhecido e inaplicável.

Pelo [ADR 0014](adr/0014-catalogo-unificado-e-identidade-dos-modelos.md), variantes comerciais como SSD de 1 TB e 2 TB têm modelos próprios. Um modelo pode ter várias ofertas. Um vendedor em uma plataforma pode ter vários anúncios. O produto montado tem preço próprio. Arquivar preserva referências antigas e exclui o item de novas seleções. Um modelo publicado sem oferta pode aparecer na Busca livre com preço pendente. O filtro de ofertas exige oferta válida.

Aplicar os [schemas por categoria](catalogo.md) e unidades normalizadas. Usar colunas relacionais para atributos frequentes, tabelas específicas para requisitos críticos, relações próprias para valores múltiplos e JSONB para dados complementares. Conservar fonte e estado do atributo. Consultar o recorte da página, da seleção ou das candidatas do perfil, evitando transportar ou validar todo o acervo a cada navegação.

## Avaliação compartilhada (Q33–Q44)

O [ADR 0016](adr/0016-regras-compartilhadas-de-avaliacao-e-compatibilidade.md) separa a avaliação de uma composição da escolha editorial. Cada função recebe os dados relevantes e devolve resultado determinístico. Ordem de avaliação de uma recomendação:

1. Validar perfil, modalidade e orçamento. Obter candidatas publicadas para o perfil.
2. Verificar composição, compatibilidade, revisão e evidência técnica. Um PC montado exige também situação de entrega e sistema conhecidos nos termos de sua elegibilidade.
3. Calcular disponibilidade e preço no mesmo instante. Usar o PIX incondicional da quantidade exata. Desempatar por conferência mais recente e ID crescente.
4. Aplicar o teto inclusivo por modalidade. Selecionar por preferência editorial justificada, preço e ID estável. Em Comparar, aplicar as [regras de praticidade e adequação](pcs-montados.md).
5. Produzir a recomendação e a alternativa elegível, ou o impedimento. Preservar a correspondência entre Equilibrada e a recomendação por peças sob condições iguais. A comissão fica fora da decisão. A seleção inicial dispensa IA generativa.

| Avaliação       | Garantia                                                                                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Completude      | Contar inclusões e funções cobertas. Dois kits de 2 × 8 GB totalizam 32 GB e ocupam quatro posições.                                                                                                                    |
| Preço           | Separar mínimo disponível, total com escolhas, subtotal conhecido, pendências e saldo. Um item reaproveitado participa da montagem sem custo de compra. Evitar cobrar inclusões duas vezes.                             |
| Compatibilidade | Cada regra tem ID, versão, escopo, requisito, modelos, evidência, resultado e ação. Distinguir compatível, atenção, incompatível e não verificado. Esperar uma posição ausente. Deduplicar um mesmo conflito no resumo. |
| Potência        | Separar demanda, capacidade nominal e recomendação de dimensionamento. Marcar estimativa parcial quando faltarem dados.                                                                                                 |
| Desempenho      | Aplicar [medições e metodologias](personalizacao-e-desempenho.md) à composição completa. Exigir comparabilidade positiva para diferenças de FPS. Para estudo, avaliar atividades sem FPS ou pontuação inventada.        |
| Revisão         | Alterar modelo ou quantidade exige reavaliação. Preservar origem e procurar a revisão aplicável. Alterar apenas loja ou preço mantém a identidade técnica.                                                              |

Começar com recálculo integral das regras aplicáveis. Registrar quais dados cada regra lê, por exemplo soquete, BIOS, memória, espaço e conectores. Otimizar por alterações somente após medir e provar equivalência com o recálculo completo. Reavaliar montagens antigas ao mudar regras ou evidência.

### Reconferência no servidor

Aplicar o [contrato comercial](ofertas.md) a todas as saídas. Resolver o destino autorizado no servidor. Interromper por falha, vencimento, suspensão, alteração relevante ou mudança de afiliação. Mostrar a diferença e exigir nova escolha. Um preço novo na mesma loja também exige reconferência.

| Origem                                                             | O que precisa continuar válido                                                                                                                                |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home e Radar                                                       | Oferta mostrada e condição do destaque.                                                                                                                       |
| Busca, produto ou comparação                                       | Opção escolhida, modelo, variante, quantidade, preço e vendedor.                                                                                              |
| [Bancada](adr/0008-reconferir-a-compra-avulsa-na-bancada.md)       | Item individual e decisão sobre conflitos pertinentes. A falta de preço de outra peça não bloqueia a compra avulsa.                                           |
| [Guiado por peças](adr/0005-reconferir-as-ofertas-selecionadas.md) | Perfil, revisão, composição inteira, elegibilidade, escolhas e total confirmado. Uma melhoria apenas no preço de uma oferta não escolhida preserva a escolha. |
| [PC montado](adr/0011-reconferir-o-pc-montado-como-produto.md)     | Produto inteiro, revisão, estoque, montagem, sistema, entrega e elegibilidade da jornada. Uma peça avulsa indisponível não retira o produto inteiro.          |

## Estado, histórico e persistência (Q45–Q53)

| Local                       | Dados e comportamento                                                                                                                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL                         | Consulta, filtros, finalidade, escolhas públicas, ordem e página. Omitir tentativa, montagem privada, preço calculado, CEP e identidade pessoal. Validar e normalizar sem descartar escolhas válidas. |
| Cookie de aparência         | Aplicar tema antes da pintura preservando o isolamento entre visitantes.                                                                                                                              |
| React                       | Campo em edição, diálogo ativo e interações transitórias. Coordenar foco e retorno entre painéis.                                                                                                     |
| `localStorage`              | Uma montagem ativa versionada por perfil do navegador e buscas recentes com controle separado de limpeza.                                                                                             |
| `sessionStorage` e servidor | Referência temporária da tentativa por aba. Recuperar somente com contexto válido. Um link compartilhado preenche escolhas públicas e aguarda confirmação.                                            |
| Servidor                    | Catálogo, cotação, autorização e métricas. Na operação real, persistir informações que precisam sobreviver à troca de processo.                                                                       |

Pelo [ADR 0015](adr/0015-persistencia-local-versionada-da-minha-build.md), começar com operações de domínio, persistência e assinatura de estado, por exemplo com `useSyncExternalStore`. Manter estado compartilhado restrito às necessidades entre páginas. Avaliar uma biblioteca específica somente com complexidade observada.

- Adicionar, remover, substituir, ajustar quantidade, marcar reaproveitamento, escolher oferta, importar, restaurar, limpar e desfazer passam por operações explícitas. Um clique repetido em “Adicionado” consulta o item. Alterar quantidade exige intenção própria.
- Persistir versões de formato e edição, IDs e quantidades, reaproveitamento, referências das escolhas, origem, revisão, orçamento, perfil e instante de alteração quando aplicáveis. Recalcular preços, estoque, compatibilidade e evidência ao retomar. Validar e migrar antes de substituir o registro. Se falhar, preservar o original, explicar pendências e recuperar o que for válido.
- Coordenar abas por aviso de alteração, releitura da revisão e aplicação por item. Usar [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) quando disponível. Sem garantia de exclusão entre abas, detectar divergências, preservar as intenções pendentes e pedir reconciliação quando necessário. Nunca gravar uma cópia antiga sobre alterações conhecidas. Se o armazenamento falhar, usar memória com aviso.
- Seguir os [casos de importação](minha-build.md) e a [seleção contextual](busca.md). Confirmar substituição de PC diferente, preservar periféricos e acessórios opcionais e reavaliar dependências. Cancelar recupera contexto e foco. O histórico de navegação não desfaz uma alteração confirmada. Expirar uma tentativa não apaga uma montagem.

## Persistência e ambientes (Q54–Q64)

Em M11, integrar PostgreSQL e Auth do Supabase, `@supabase/ssr` e Drizzle pela DAL. Storage entra se houver arquivos sob nossa responsabilidade. Em M12, introduzir agendamento e filas conforme autorização e volume. O desenho físico será definido pelas migrations. Estas são as relações que o modelo precisa suportar.

| Área         | Relações e invariantes                                                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo     | Marca, categoria, família, produto, modelo, variantes, atributos, unidades, fonte, evidência, kits e conteúdos.                                                                                         |
| Comércio     | Plataforma, vendedor, anúncio, oferta, observação e vigência. O estado atual precisa ser reconstruível a partir de evidências permitidas. Histórico, descontos e cupons dependem de direitos por fonte. |
| Configuração | Identidade estável, revisões publicadas imutáveis, modelos internos, quantidades e inclusões. Editar em nova revisão e retirar a anterior imediatamente em caso de erro.                                |
| PC montado   | Produto, revisões de composição, condição de entrega, sistema e variantes, independentes das ofertas avulsas.                                                                                           |
| Adequação    | Perfis, avaliações, preferência editorial, justificativa, medição, protocolo e equivalências aprovadas.                                                                                                 |
| Operação     | Acessos administrativos, auditoria, tentativas, cotações, eventos mínimos, agregados, fontes, permissões, importações e falhas.                                                                         |

Aplicar chaves estrangeiras, unicidade, restrições de valor, transações, autoria e arquivamento onde a referência histórica exigir. Efetuar gravação condicional pela revisão esperada. Uma atualização concorrente que não encontrar a revisão exige releitura. Publicação, mudança de estado e auditoria relacionadas devem permanecer consistentes. Invalidar leituras após confirmar a transação.

Seguir o [ADR 0019](adr/0019-evolucao-versionada-do-banco-de-dados.md). Gerar [SQL com Drizzle](https://orm.drizzle.team/docs/migrations), revisar o diff e testar instalação limpa e atualização com dados anteriores. Para mudanças sensíveis, ampliar, migrar, trocar leituras, validar e remover em outra entrega. Separar conexão da aplicação e de migrations. Dimensionar o pool por ambiente. Em serverless, avaliar o [pooler transacional e suas limitações](https://supabase.com/docs/guides/database/connecting-to-postgres), inclusive suporte a prepared statements do driver.

Isolar local, homologação e produção, inclusive credenciais. Usar simulações ou dados isolados em prévias. Antes da operação comercial, testar restauração e compatibilidade com a aplicação, proteger credenciais e inventariar arquivos. Planejar cópia e restauração dos objetos do Storage separadas dos [backups do banco](https://supabase.com/docs/guides/platform/backups). Ensaiar interrupção e retomada de integrações.

## Busca e escala de leitura (Q65–Q70)

Começar com PostgreSQL, filtros estruturados, índices e testes em volume representativo. Priorizar identificador, modelo e nome exatos, variante, termos normalizados, sinônimos, categoria e similaridade. Preservar diferenças como 4060 e 4060 Ti, 8 GB e 16 GB. Avaliar [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html) para sugestões aproximadas, mantendo correções explícitas.

Consultar em lote os 24 resultados de uma página, imagens, preços e lojas. Medir quantidade de consultas e plano de execução. Filtrar lojas antes de calcular preço representativo, faixa e ordenação. Garantir desempate estável. Reiniciar na primeira página ao alterar filtro ou ordem e recuperar contexto no retorno. Comparar até quatro modelos da mesma categoria.

Medir antes de criar uma projeção específica de modelo, nome, imagem, marca, categoria, atributos, menor preço, lojas e estoque. Considerar cursor se a navegação profunda degradar. Avaliar mecanismo externo somente diante de latência ou custo persistente após otimização, contenção com operações comerciais, crescimento ou lacuna de relevância comprovada. Preservar a regra comercial da [Busca](busca.md) na troca de fonte.

## Renderização, cache e desempenho (Q71–Q78)

Preservar o [NextConfig](../next.config.ts) instalado e consultar os guias locais antes de tocar no código. Server Components compõem páginas e dados. Usar Suspense independente para vitrine, Radar e outras consultas. Isolar menus, slider, montagem e interações em folhas cliente. Recuperar falha por seção sem reiniciar a navegação.

| Leitura                                       | Política inicial                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Categorias, marcas e atributos técnicos       | Cache explícito de duração maior, invalidado por entidade.                                                |
| Revisões, medições e conteúdo editorial       | Cache identificado pela revisão ou evidência. Reavaliar publicação e elegibilidade na consulta comercial. |
| Busca textual livre, preços e disponibilidade | Leitura dinâmica inicialmente. Verificar validade sobre o relógio atual.                                  |
| Autorização, administração e saída            | Conferência atual no servidor. Proibir reutilização de decisões de autorização entre requisições.         |
| Dados privados                                | Leitura por requisição ou cache privado apropriado. Montagem local isolada do cache público.              |

Centralizar tags como `catalog:categories`, `product:{id}`, `model:{id}`, `configuration:{id}`, `benchmark:{id}`, `merchant:{id}`, `offers:model:{id}`, `showcase:{profile}` e `radar`. Associar apenas as tags das dependências reais. Usar `"use cache"` nas consultas reutilizáveis. Adiar `"use cache: remote"` até configurar infraestrutura e medir benefício.

- Para atualizações editoriais que toleram leitura anterior, aplicar [`revalidateTag(tag, "max")`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag).
- Para leitura imediata após publicação em Server Action, usar [`updateTag(tag)`](https://nextjs.org/docs/app/api-reference/functions/updateTag). Em Route Handler, `revalidateTag(tag, { expire: 0 })` permite expiração imediata quando necessária.
- Pelo [ADR 0017](adr/0017-cache-e-validade-comercial.md), suspender na origem antes de invalidar caches. Se a observação expira às 14h, às 14h a oferta sai de destaque, total e compra. Agendar atualização na tela aberta, verificar ao recuperar foco e reconferir no servidor ao sair. O navegador pode estar suspenso. Bloquear a compra se não for possível validar.

### Metas iniciais de engenharia

| Medida                                                                 |     Meta |
| ---------------------------------------------------------------------- | -------: |
| LCP                                                                    |  ≤ 2,5 s |
| INP                                                                    | ≤ 200 ms |
| CLS                                                                    |    ≤ 0,1 |
| Sugestões após envio, p95                                              | ≤ 300 ms |
| Busca filtrada no servidor, p95                                        | ≤ 600 ms |
| Recomendação no servidor, p95                                          | ≤ 800 ms |
| Reconferência comercial interna, p95                                   |    ≤ 1 s |
| Lighthouse Performance                                                 |     ≥ 90 |
| Lighthouse Accessibility, Best Practices e SEO nas páginas pertinentes |     ≥ 95 |

Registrar ambiente, versão, volume, concorrência, cache, amostra e rota. Separar digitação, rede, tempo do servidor e navegação à loja. Medir em build de produção quando aplicável e identificar simulações. Registrar regressões e investigar causas. Deixar explícito quando falta tráfego para avaliar experiência real.

## Atualização comercial (Q79–Q86)

Aplicar os [prazos, permissões e prioridades por fonte](ofertas.md) e o [ADR 0018](adr/0018-integracoes-comerciais-assincronas.md). O piloto manual precede a automação. Somente fontes e capacidades autorizadas podem ser ativadas.

1. Agendar o trabalho devido com [Supabase Cron](https://supabase.com/docs/guides/cron). Introduzir [Supabase Queues](https://supabase.com/docs/guides/queues) se o processamento exigir fila persistente. Respeitar cotas, custo e frequência real.
2. Um adaptador por fonte valida com Zod, normaliza, identifica modelo, variante, quantidade e vendedor. Distinguir observação, geração, coleta e processamento. Repetir o mesmo arquivo não renova o prazo.
3. Deduplicar por origem e identidade da observação, incluindo instante comercial. Rejeitar regressão temporal e conferir revisão concorrente. Reter correspondências incertas, preço de parcela confundido com total e anomalias em massa para revisão.
4. Publicar alterações válidas e consistentes, preservar o histórico autorizado e invalidar leituras. Falha parcial não implica remoção em massa. Manter dados anteriores apenas enquanto confiáveis e válidos.
5. Limitar tentativas, aplicar espera progressiva e encaminhar falhas permanentes para revisão. Registrar o motivo e permitir retomada segura. Manter conferência manual para exceções e produtos sem integração.

## Segurança e administração (Q87–Q94)

Seguir o [ADR 0001](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md). Contas administrativas individuais autorizadas, com o mesmo papel, acesso concedido e revogado fora do painel. Sem cadastro público. Conferir cada operação protegida no ponto de entrada e na [DAL](https://nextjs.org/docs/app/guides/data-security). Usar `server-only`, validar identidade no servidor, permissão atual e propriedade, limitar consulta e selecionar campos explícitos. Proxy apenas para roteamento. Manter [RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) como defesa adicional.

- Para decisões sensíveis à revogação, confirmar a situação da sessão no servidor conforme o [guia SSR do Supabase](https://supabase.com/docs/guides/auth/server-side/advanced-guide). Testar acesso negado e revogação mesmo com sessão anterior.
- Registrar autor, instante, operação, entidade, revisão anterior e nova, origem e motivo pertinente. Excluir segredos e dados pessoais desnecessários. Proteger alterações simultâneas de administradores e importadores.
- Permitir suspender loja, vendedor, oferta, integração, importação, afiliação, publicação e saída. Reaplicar em todos os caminhos de compra. Resolver URLs autorizadas no servidor para produto, vendedor e programa. Recusar destino arbitrário recebido do navegador.
- Evoluir T3 Env, schemas, `.env.example`, ESLint, canário, testes e CI na mesma mudança de ambiente. Preservar a exposição mínima de campos públicos e a separação entre ambientes.

## Frontend First e contratos de teste (Q95–Q100)

Seguir o [ADR 0004](adr/0004-frontend-first-com-contratos-tipados.md). M01 a M10 executam as regras reais com fontes simuladas identificadas. Em `src/mocks/`, reunir dados de catálogo, vendedores, ofertas, configurações, medições, PCs montados, construtores, cenários e adaptadores conforme o uso. Compartilhar IDs e valores de referência. Construir cópia independente para cada cenário e injetar fonte e relógio. As telas consomem consultas da funcionalidade.

Ampliar a amostra por jornada. Como referência de desenvolvimento, buscar 15–25 modelos de cada uma das categorias CPU, GPU e placa-mãe, 10–20 de memória e armazenamento, 10–15 de fonte, gabinete e refrigeração, 30–50 periféricos, 10–20 PCs montados e 12–20 configurações. Esses volumes orientam simulações. A cobertura de lançamento depende de ofertas e evidências reais por perfil. Documentar a procedência de especificações usadas nas conclusões.

Cobrir sucesso, catálogo vazio, imagem ausente, expiração, falta de estoque, aumento e queda de preço, suspensão do vendedor, incompatibilidade, dado desconhecido, medição ausente, montagem parcial, teto insuficiente, lentidão e falha de integração. Executar a mesma suíte de comportamento contra fixtures e depois DAL com banco isolado. Proibir ofertas fictícias, rotas de demonstração, cenários, métricas simuladas e links de teste no build público.

## Qualidade, operação e escala (Q101–Q112)

- Trabalhar com TDD em ciclos curtos. Usar Vitest para domínio, schemas, persistência, consultas e contratos. Cobrir componentes interativos com Testing Library, banco e migrations com PostgreSQL isolado, jornadas com Playwright e acessibilidade automática com Axe. Mapear as [15 jornadas](roadmap.md#jornadas-de-ponta-a-ponta) a entregas.
- Provar invariantes em testes parametrizados. Embaralhar entradas e alterar comissão preserva o vencedor. Expiração retira a oferta. Reaproveitamento exclui o gasto. Montagem parcial não recebe total integral. Desfazer restaura apenas um estado ainda seguro. Protocolo desconhecido não comprova equivalência. Uma inclusão indivisível entra uma única vez.
- Exigir QA independente com OpenCode Browse em entregas visuais. Registrar telas, temas, teclado, zoom, acessibilidade e comparação com o desenho. Introduzir regressão visual em páginas estáveis sob condições controladas. Preservar os testes de isolamento público ao evoluir o [CI](../.github/workflows/ci.yml).
- Separar métricas do produto de diagnósticos operacionais. No produto, contar cobertura, abandono, saídas, pesquisas vazias, adições e personalizações. No serviço, registrar correlação, duração, falhas por módulo, consultas lentas, conexões, saúde das fontes e recursos. Começar com logs estruturados mínimos. Avaliar instrumentação externa conforme necessidade.
- Preservar o primeiro resultado confirmado e deduplicar a tentativa em recargas, alternâncias e recuperação. Distinguir clique, saída, venda atribuída e comissão. Reter tentativa recuperável até 24 horas, diagnóstico individual mínimo até 30 dias e agregados diários até 24 meses. Aplicar a [política de privacidade e retenção](modo-guiado.md#privacidade-e-retenção) e testar a expiração. Rever o aviso antes da abertura comercial.

| Carga sintética   | Modelos |   Ofertas |
| ----------------- | ------: | --------: |
| Desenvolvimento   |     200 |     1.000 |
| Catálogo ampliado |   5.000 |    25.000 |
| Crescimento       |  25.000 |   150.000 |
| Estresse          | 100.000 | 1.000.000 |

Usar volumes progressivos em ambiente isolado para localizar gargalos. Registrar p95, erros, consultas, armazenamento, custo de atualização, tráfego de imagens, crescimento do histórico e conexões. Comparar gastos com receita efetivamente aprovada. Os cenários são testes, sem compromisso de capacidade ou previsão de tráfego.

## Implementação e governança (Q113–Q120)

Seguir os 12 marcos, as dependências por entrega e os critérios comuns do [roadmap](roadmap.md). Desenvolver em paralelo apenas contratos estáveis e responsabilidades separadas, com branch e worktree por agente. Uma entrega vertical reúne comportamento observável, teste, implementação mínima, integração e interface pertinente. A integração comercial segue a validação do front-end.

Para planejar uma rodada de execução, ler os [ADRs](adr/), o contrato de produto e o [fluxo do tracker](agents/issue-tracker.md). Os documentos versionam decisões e dependências. GitHub Issues acompanha a execução. Detalhar o próximo marco em especificação e tickets progressivos após autorização. Manter os identificadores do roadmap ao vincular issues. Uma mudança duradoura deve atualizar contratos afetados e referenciar o ADR anterior quando houver.
