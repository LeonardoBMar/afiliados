<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Contrato arquitetural permanente

Codex, Claude e Gemini seguem este arquivo. Mantenha aqui as decisões compartilhadas, inclusive as instruções geradas pelo setup. `CLAUDE.md` e `GEMINI.md` apenas importam este contrato.

### Arquitetura integrada

- Consulte a [arquitetura](docs/architecture.md), o [roadmap](docs/roadmap.md), o [MVP](docs/mvp.md) e os contratos da jornada. Identifique o marco, as dependências e os critérios da entrega. As decisões descrevem a evolução planejada. Confirme a implementação no código e a execução no tracker.
- Mantenha o [monólito modular](docs/adr/0013-monolito-modular-e-limites-entre-funcionalidades.md). Use inglês no código e pt-BR no produto e na documentação. Organize por responsabilidade, evite ciclos e preserve as APIs existentes. Crie módulos e adicione dependências conforme a necessidade da entrega.
- Use o [catálogo unificado](docs/adr/0014-catalogo-unificado-e-identidade-dos-modelos.md) com IDs estáveis, modelo exato, revisão, vendedor, oferta e observação distintos. Compartilhe [regras puras de avaliação](docs/adr/0016-regras-compartilhadas-de-avaliacao-e-compatibilidade.md) entre Home, Guiado, Busca, Bancada e Radar. Separe completude, compatibilidade, preço, desempenho e recomendação. Exija evidência para afirmações e preserve a independência da comissão.
- A [Minha Build](docs/minha-build.md) é compartilhada entre páginas. Reserve à Bancada a edição completa. Verifique os dois perfis sem jogo e os quatro de jogos nas entregas que envolvem finalidade. Preserve a distinção entre comprar um PC montado e importar uma configuração por peças.

### Convenções obrigatórias

- **Prioridade máxima na padronização**. Preserve o comportamento, a segurança, a acessibilidade e os contratos. Rejeite complexidade artificial em Standards, inclusive funções fragmentadas para satisfazer contagens, wrappers sem responsabilidade e generalizações sem consumidor. Em Spec, valide o comportamento preservado. Se o lint induzir uma solução pior, reproduza o falso positivo e corrija a regra com testes do caso válido, da violação e do falso positivo. Siga as [decisões de PAD01](docs/code-conventions.md#decisões-verificáveis-de-pad01) para mapeamentos simples e sinais de revisão. Nunca adicione `[]` automaticamente a um efeito.
- Leia [Convenções de código](docs/code-conventions.md) antes de editar. Use a mesma solução das demais features para o mesmo problema. Localize consumidores, testes e helpers antes de extrair código. Registre no guia a necessidade técnica de qualquer diferença e acrescente uma regressão quando verificável.
- Execute `npm run check` e `npm run security:check`. O primeiro inclui `npm run conventions:check`, com auditoria AST de `src/`. Mantenha ESLint, arquitetura, guia, testes e CI alinhados. Não silencie regras, não aumente limites e não crie listas de tolerância para acomodar uma implementação.
- Em cada revisão, verifique o [roteiro de revisão](docs/code-conventions.md#revisão) na análise de padrões. Cite as evidências de equivalência, foco, concorrência e tratamento de falhas aplicáveis. Uma divergência sem justificativa bloqueia o merge mesmo quando o lint passa.

### Stack ativa

- Next.js 16+ com App Router, Turbopack e React. Use npm e preserve o `package-lock.json`.
- TypeScript com `strict` e `noUncheckedIndexedAccess`. Nunca use `any`. Receba dados desconhecidos como `unknown` e valide-os com Zod.
- Tailwind CSS puro, tokens semânticos para os dois temas, HTML semântico e componentes próprios acessíveis. Não instale nem sugira shadcn/ui ou Radix por padrão.
- Antes de criar ou alterar UI, leia [DESIGN.md](DESIGN.md), o contrato da jornada e as duas versões da tela no [índice de referências visuais](docs/design-references/README.md). Reutilize `src/components/ui/`. Atualize o catálogo de desenvolvimento em `/design-system` ao mudar uma primitiva. Verifique os dois temas, teclado e telas estreitas.
- Valide o ambiente com `@t3-oss/env-nextjs` e Zod em `src/lib/env/schema.ts`. Atualize `.env.example` sem valores sensíveis. Na aplicação, importe `@/lib/env/server` apenas no servidor e centralize credenciais em módulos exclusivos do servidor (`src/lib/env/server.ts` e `src/server/`). O ESLint bloqueia acessos diretos e alternativos ao ambiente (`process.env`, `node:process`, `globalThis.process`, `require`/`import` dinâmico e bypass de `schema.ts`), e primitivas de `src/components/ui/` não podem importar ambiente ou DAL. Só dados públicos declarados podem ter prefixo `NEXT_PUBLIC_`. Nunca envie segredos em props, respostas, logs ou metadados. **Limites da proteção automatizada:** regras estáticas e o build canário reduzem vazamentos acidentais, mas não impedem um Server Component de interpolar um segredo diretamente no HTML, serializar propriedades extras para um Client Component ou burlar o lint com chaves ofuscadas; mantenha DTOs explícitos, revisão de código e testes.

### Frontend First

Siga o [ADR 0004](docs/adr/0004-frontend-first-com-contratos-tipados.md) durante a construção do front-end e a integração posterior.

- Defina contratos Zod e tipos inferidos antes das telas. Valide a entrada antes da consulta e valide também os dados recebidos. Mantenha regras puras e injete a fonte de dados e o relógio.
- Páginas e componentes usam consultas da feature. Reserve importações de `src/mocks/` para testes e adaptadores de desenvolvimento exclusivos do servidor. Identifique simulações na interface. Mantenha ofertas fictícias, autenticação simulada e métricas de exemplo fora de produção.
- Use fixtures determinísticas e independentes por cenário. Use centavos inteiros e instantes com fuso explícito. Represente na interface sucesso, carregamento, vazio, indisponibilidade e erro quando aplicáveis.
- Use URL para estado público compartilhável, React para interações transitórias, cookie para aparência, `localStorage` versionado para a [montagem](docs/adr/0015-persistencia-local-versionada-da-minha-build.md) e buscas recentes separadas, e `sessionStorage` para referências da tentativa na aba. Valide ao restaurar e recalcule preços e condições no servidor. Persistência no banco passa pela DAL.
- M01–M10 usam simulações identificadas. M11 integra Supabase e Drizzle e repete os testes de contrato com a DAL. M12 começa pelo piloto manual autorizado. Preserve o isolamento de demonstrações no build público e só ative destinos funcionais.

### Organização e renderização

- Reserve `src/app/` para rotas, layouts, estados de carregamento e erro e metadados. Separe as rotas públicas e internas em `(marketing)` e `(dashboard)`. Reserve `(dev)` para ferramentas locais. As páginas com sufixo `.dev.tsx` e os Route Handlers `route.dev.ts` entram apenas no servidor de desenvolvimento.
- Reúna componentes, schemas Zod, regras de domínio, queries, `dal.ts` e Server Actions em `src/features/<feature>/`. Coloque utilitários compartilhados em `src/lib/` e infraestrutura exclusiva do servidor em `src/server/`. Marque a DAL e módulos privados com `import "server-only"`.
- Páginas e contêineres são Server Components. Envolva partes assíncronas em `<Suspense>` para streaming. Restrinja `"use client"` às folhas interativas e aos limites de erro que o Next exige.
- Use `next/image` com `sizes` adequado ao layout e `preload` para a imagem LCP conhecida. Evite a prop obsoleta `priority`. Use `next/font` e a Metadata API, com `metadata` estático ou `generateMetadata` para dados dinâmicos. Mantenha `sitemap.ts` e `robots.ts` coerentes com as rotas públicas.

### Cache explícito

- Trate consultas como dinâmicas por padrão. Use `"use cache"` para dados reutilizáveis e `"use cache: remote"` para dados compartilhados custosos com um cache remoto configurado.
- Para resultados por sessão, use `"use cache: private"` com `cacheLife` ou mantenha a leitura por requisição. Nunca compartilhe dados privados entre usuários nem armazene decisões de autorização em cache compartilhado.
- Identifique dados cacheados com `cacheTag(tag)`. Após a mutação, invalide por tag com `revalidateTag(tag, "max")` ou outro perfil para revalidação em segundo plano. Use `updateTag(tag)` exclusivamente em Server Actions quando a leitura seguinte precisar refletir a escrita imediatamente.
- Siga o [ADR 0017](docs/adr/0017-cache-e-validade-comercial.md). Mantenha leituras comerciais dinâmicas inicialmente. Valide a observação na origem, respeite vencimentos antecipados e bloqueios e reconfira no servidor conforme a jornada. Uma leitura em cache nunca renova preço ou autorização. Em Route Handlers que precisem expirar tags imediatamente, use `revalidateTag(tag, { expire: 0 })`.

### Dados e segurança nas próximas features

O [preparo local do M11.1](README.md#postgresql-e-drizzle-no-m111) inclui Drizzle e o driver PostgreSQL. A conexão ao catálogo real e o Supabase Auth continuam pendentes.

- Use PostgreSQL do Supabase, Supabase Auth via `@supabase/ssr` e Storage quando necessário. Drizzle ORM é a camada oficial de schema, migrations e queries tipadas.
- Toda leitura e escrita no banco passa pela DAL em `src/features/<feature>/dal.ts` ou `src/server/`, sempre com `import "server-only"`. Valide a sessão no servidor, confira papéis (RBAC) e a propriedade do recurso em cada operação protegida. Restrinja a consulta ao escopo autorizado e retorne DTOs com tipos explícitos contendo apenas os campos necessários — nunca devolva registros crus do ORM nem credenciais.
- Verifique autenticação e autorização também em Server Components protegidos, Route Handlers e Server Actions. Valide entradas de formulários, ações e handlers com Zod, inclusive parâmetros e payloads, antes de acessar o banco. Nunca confie em permissões ou identificadores de usuário enviados pelo cliente.
- Use `src/proxy.ts` no lugar de `middleware.ts` apenas para roteamento. Mantenha RLS como defesa adicional. Uma conexão direta do Drizzle pode usar um papel que [ignora as políticas do PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) ou não trazer a identidade da sessão do Supabase. Nunca dependa só do proxy ou da RLS.
- Separe permissões da aplicação e de migrations. Versione SQL revisado e teste criação, atualização e recuperação conforme o [ADR 0019](docs/adr/0019-evolucao-versionada-do-banco-de-dados.md). Isole local, homologação e produção. Proteja atualizações concorrentes por revisão e registre autoria.
- Trate [integrações autorizadas](docs/adr/0018-integracoes-comerciais-assincronas.md) fora da navegação com validação, deduplicação, publicação consistente e interrupção por fonte. Mantenha a conferência manual e valide destinos comerciais no servidor.

### Testes e aceite

Vitest, Testing Library, Playwright e Axe estão instalados. Use `/implement` com `tdd` em ciclos de teste falhando, implementação mínima e refatoração. Teste comportamento observável de forma determinística.

- **Unitários com Vitest** são obrigatórios para regras de domínio, cálculos, utilitários críticos e schemas Zod. Isole regras e casos de uso em funções puras, independentes do runtime do Next.js.
- **Integração com Vitest** cobre DAL, queries Drizzle e Server Actions. Exercite contratos e o banco real de teste, incluindo acesso negado e isolamento entre usuários. Evite mocks excessivos do ORM.
- **Componentes com Vitest e Testing Library** cobrem interações reais de Client Components, como formulários, validação, erros e carregamento. Preserve a liberdade de mudar detalhes internos.
- **E2E com Playwright** cobre autenticação, rotas com Server Components assíncronos, Server Actions e mutações críticas.
- Antes de fechar qualquer ticket, exija `npm run typecheck` (`next typegen` e `tsc --noEmit`), `npm run lint`, `npm run format:check`, `npm run security:check`, `npm test` e os testes relevantes da entrega passando. Rode `npm run design:lint` para alterações no design system e `npm run security:build-check` ao alterar variáveis de ambiente ou configuração do Next.js. Valide mudanças de configuração e renderização com `npm run build`.
- Consulte a [matriz de jornadas](docs/roadmap.md#jornadas-de-ponta-a-ponta) e os [critérios comuns](docs/roadmap.md#critérios-comuns-de-conclusão). Verifique produção e desenvolvimento separadamente nas integrações. Registre evidências, bloqueios e medições pendentes.
- Scripts executados fora do Next.js usam módulos independentes do framework. Preserve `server-only` nas fronteiras do Next.js e teste as regras de domínio sem importar esses módulos.

### Git e colaboração entre agentes

- A `main` contém os lotes publicados. A `staging` é permanente e reúne as entregas em integração. Execute `git fetch origin --prune` e crie uma branch por ticket a partir de `origin/staging`, como `codex/162-consulta-produto`. Para execução simultânea, use um worktree por agente com `git worktree add`. Combine antes quem editará arquivos compartilhados.
- Confira `git status` e o diff antes de trabalhar e antes de cada commit. Preserve mudanças de outros agentes, inclua apenas arquivos da entrega e nunca faça force push na `main` ou na `staging`.
- Procure implementações existentes antes de criar abstrações. Preserve a API pública dos componentes e respeite os limites entre features. Justifique novas dependências e registre decisões duradouras em ADRs.
- Faça commits pequenos e atômicos em Conventional Commits. Use tipo em inglês, escopo opcional e descrição em português, como `fix(ofertas): respeitar a validade de 24 horas`. Use `feat`, `fix`, `test`, `refactor`, `docs`, `ci` ou `chore` conforme a intenção.

### Integração e publicação

A regressão integral é obrigatória na integração em `staging`, no encerramento de um marco e na preparação de um lote. `npm run ci:local:full` chama `npm run ci:local`. Execute apenas um deles na mesma árvore e confira `local-full` com estado `passed`. Preserve os cinco jobs do Actions para a publicação na `main`.

Use [`npm run ci:local:fast`](README.md#feedback-rápido) apenas para feedback. Mesmo com regressão integral, esse modo não autoriza merge. Preserve a marcação por caso e revise o [inventário de riscos](docs/ci-smoke.md) e o [mapa de impacto](scripts/ci-impact.mjs) quando mudarem jornadas ou dependências. Em dúvida, execute a suíte integral.

Durante o desenvolvimento, use `npm run lint:cached` e `npm run format:check:cached` para repetir verificações no mesmo worktree. Siga a [política de cache local](README.md#cache-de-desenvolvimento). Preserve os comandos sem cache em `check`, no build e na integração. Nunca compartilhe `node_modules` entre worktrees.

1. Abra o PR da tarefa com `--base staging` e referência simples ao ticket, como #162. Confira o escopo, execute `/code-review` contra a base e resolva os bloqueadores antes de cada merge. Aplique o QA independente às mudanças visuais ou de jornada.
2. Incorpore a base atual na branch da tarefa. Em checkout limpo, rode [`npm run ci:local`](README.md#ci-local) e registre no PR o SHA, a base, resultados e limitações. O comando cobre as verificações de `npm run check` e segurança. Respeite as dependências entre etapas paralelas. Para validações avulsas, use `npm run build` e `npm run security:build-check` com seus controles completos. Use as [medições e evidências da mesma execução](README.md#medição-e-conferência-das-jornadas). Ao alterar casos da matriz E2E, preserve as chaves estáveis e revise o inventário de `scripts/check-journeys.mjs`, incluindo as parametrizações. Não exija checks do Actions nos PRs para `staging`. Sem CI local aprovado, não integre.
3. Serialize merges e confira novamente o HEAD remoto do PR e a base. Se a base avançar, atualize a branch, revise o delta e revalide. Use `gh pr merge <PR> --merge --match-head-commit <SHA>`. Compare os IDs de árvore de `git rev-parse <SHA>^{tree}` e do merge para confirmar a integração. Reutilize a evidência apenas para árvore idêntica. Em divergência, interrompa a publicação, valide a integração e corrija falhas.
4. Para publicar um lote autorizado, confirme que `origin/main` é ancestral de `origin/staging`. Crie uma branch temporária como `codex/lote-m05-1` no SHA validado de `origin/staging`. Abra PR dela para `main` com os PRs e um `Closes #...` por ticket aceito. O GitHub apaga a branch de origem após o merge, por isso nunca use a própria `staging` como origem. Não acrescente tarefas à cópia do lote.
5. Aguarde os cinco jobs do Actions na revisão final contra a `main` atualizada. Não publique se faltar um resultado ou se a base mudar. Correções urgentes podem partir de `origin/main` com PR direto para `main`, revisão, validação local e os mesmos checks remotos. Reintegre a correção em `staging` antes do lote seguinte.

### Limpeza pós-merge

1. Confirme o merge e a validação correspondente ao destino. Execute `git fetch origin --prune`. No checkout principal limpo, use `git switch <destino>` e, somente se funcionar, `git merge --ff-only origin/<destino>`. Em caso de falha, preserve branches e worktrees até resolver a pendência.
2. Após publicar na `main`, confira os tickets e sincronize a `staging` por avanço rápido quando possível. Se já houver novas tarefas, preserve-as e use uma branch de sincronização criada de `origin/staging` com merge de `origin/main` e PR validado para `staging`. Não use reset para descartar trabalho.
3. Confira `git worktree list`, o estado da branch e os PRs abertos. Preserve `main`, `staging`, branches compartilhadas, trabalho em andamento e commits ausentes do destino remoto. Se houver dúvida sobre a integração, mantenha a branch e o worktree para revisão.
4. Antes de remover o worktree da entrega, verifique alterações locais, arquivos não rastreados e ignorados. Preserve arquivos únicos e evidências de QA necessárias. Encerre apenas os processos da entrega. Fora do diretório, use `git worktree remove <caminho>` sem forçar.
5. Na branch de destino, remova a branch local integrada com `git branch -d <branch>`. Confirme a exclusão automática no remoto, investigue exceções antes de agir e execute `git fetch origin --prune`. Confira o resultado com `git status -sb`, `git branch -a` e `git worktree list`.

## Agent skills

Use as versões de `.agents/skills/` registradas em `skills-lock.json`. Restaure os links com `npm run skills:install`. Se o agente não expuser um comando, leia o `SKILL.md` da pasta correspondente quando o usuário o solicitar.

### QA de interface

- Consulte os originais em `docs/design-references/stitch/` antes da implementação. Para `/busca`, abra [Obsidian](docs/design-references/stitch/6._busca_e_filtros/code.html) e [Alabaster](docs/design-references/stitch/6._busca_e_filtros_tema_claro/code.html). Preserve a composição desde a primeira entrega, inclusive lateral de filtros, campo proeminente e grade de produtos. Ative apenas ações funcionais. Em telas sem desenho próprio, identifique a referência mais próxima e registre a escolha.
- Antes de dar uma tela por pronta, compare a página renderizada com as referências nos dois temas, em largura ampla e estreita. Confira hierarquia, proporções, espaçamento, tipografia, imagens, controles e estados. Entregue ao QA os caminhos dos desenhos e registre no PR capturas comparáveis, diferenças justificadas pelo contrato, acessibilidade ou escopo do ticket e eventuais limites de validação. Corrija divergências sem justificativa e repita a comparação.
- Mantenha as referências no Git, fora do produto, durante o desenvolvimento. Ao encerrar o projeto, remova `docs/design-references/`, seus apontamentos e as regras específicas da pasta. Preserve `DESIGN.md` e as referências de regressão dos testes.

Em entregas visuais ou de jornada, use [qa-review](.agents/skills/qa-review/SKILL.md) com o subagente independente `qa_reviewer` antes do merge. Forneça a URL, os critérios de aceite e as referências disponíveis. Registre evidências no PR e repita os cenários corrigidos. A skill é local e versionada diretamente no projeto. O Browse MCP usa uma aba própria no Chrome conectado.

### Issue tracker

Especificações e tickets ficam no GitHub Issues de `LeonardoBMar/afiliados`. Para consultar ou publicar trabalho, siga [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Domain docs

Há um contexto de domínio. Antes de explorar uma feature, leia [GLOSSARY.md](GLOSSARY.md) e os ADRs pertinentes em [docs/adr/](docs/adr/). Siga [docs/agents/domain.md](docs/agents/domain.md) ao nomear conceitos ou registrar decisões.
