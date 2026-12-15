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

### Stack ativa

- Next.js 16+ com App Router, Turbopack e React. Use npm e preserve o `package-lock.json`.
- TypeScript com `strict` e `noUncheckedIndexedAccess`. Nunca use `any`. Receba dados desconhecidos como `unknown` e valide-os com Zod.
- Tailwind CSS puro, tokens semânticos para os dois temas, HTML semântico e componentes próprios acessíveis. Não instale nem sugira shadcn/ui ou Radix por padrão.
- Antes de criar ou alterar UI, leia [DESIGN.md](DESIGN.md) e reutilize `src/components/ui/`. Atualize o catálogo de desenvolvimento em `/design-system` ao mudar uma primitiva. Verifique os dois temas, teclado e telas estreitas.
- Valide o ambiente com `@t3-oss/env-nextjs` e Zod em `src/lib/env/schema.ts`. Atualize `.env.example` sem valores sensíveis. Na aplicação, importe `@/lib/env/server` apenas no servidor e centralize credenciais em módulos exclusivos do servidor (`src/lib/env/server.ts` e `src/server/`). O ESLint bloqueia acessos diretos e alternativos ao ambiente (`process.env`, `node:process`, `globalThis.process`, `require`/`import` dinâmico e bypass de `schema.ts`), e primitivas de `src/components/ui/` não podem importar ambiente ou DAL. Só dados públicos declarados podem ter prefixo `NEXT_PUBLIC_`. Nunca envie segredos em props, respostas, logs ou metadados. **Limites da proteção automatizada:** regras estáticas e o build canário reduzem vazamentos acidentais, mas não impedem um Server Component de interpolar um segredo diretamente no HTML, serializar propriedades extras para um Client Component ou burlar o lint com chaves ofuscadas; mantenha DTOs explícitos, revisão de código e testes.

### Frontend First

Siga o [ADR 0004](docs/adr/0004-frontend-first-com-contratos-tipados.md) durante a construção do front-end e a integração posterior.

- Defina contratos Zod e tipos inferidos antes das telas. Valide a entrada antes da consulta e valide também os dados recebidos. Mantenha regras puras e injete a fonte de dados e o relógio.
- Páginas e componentes usam consultas da feature. Reserve importações de `src/mocks/` para testes e adaptadores de desenvolvimento exclusivos do servidor. Identifique simulações na interface. Mantenha ofertas fictícias, autenticação simulada e métricas de exemplo fora de produção.
- Use fixtures determinísticas e independentes por cenário. Use centavos inteiros e instantes com fuso explícito. Represente na interface sucesso, carregamento, vazio, indisponibilidade e erro quando aplicáveis.
- Prefira a URL para estado compartilhável da navegação. Use estado local para interações transitórias. A persistência futura cabe à DAL. Preserve o contrato público ao substituir as fixtures e execute os mesmos testes de comportamento com a nova fonte.

### Organização e renderização

- Reserve `src/app/` para rotas, layouts, estados de carregamento e erro e metadados. Separe as rotas públicas e internas em `(marketing)` e `(dashboard)`. Reserve `(dev)` para ferramentas locais. As páginas com sufixo `.dev.tsx` e os Route Handlers `route.dev.ts` entram apenas no servidor de desenvolvimento.
- Reúna componentes, schemas Zod, regras de domínio, queries, `dal.ts` e Server Actions em `src/features/<feature>/`. Coloque utilitários compartilhados em `src/lib/` e infraestrutura exclusiva do servidor em `src/server/`. Marque a DAL e módulos privados com `import "server-only"`.
- Páginas e contêineres são Server Components. Envolva partes assíncronas em `<Suspense>` para streaming. Restrinja `"use client"` às folhas interativas e aos limites de erro que o Next exige.
- Use `next/image` com `sizes` adequado ao layout e `preload` para a imagem LCP conhecida. Evite a prop obsoleta `priority`. Use `next/font` e a Metadata API, com `metadata` estático ou `generateMetadata` para dados dinâmicos. Mantenha `sitemap.ts` e `robots.ts` coerentes com as rotas públicas.

### Cache explícito

- Trate consultas como dinâmicas por padrão. Use `"use cache"` para dados reutilizáveis e `"use cache: remote"` para dados compartilhados custosos com um cache remoto configurado.
- Para resultados por sessão, use `"use cache: private"` com `cacheLife` ou mantenha a leitura por requisição. Nunca compartilhe dados privados entre usuários nem armazene decisões de autorização em cache compartilhado.
- Identifique dados cacheados com `cacheTag(tag)`. Após a mutação, invalide por tag com `revalidateTag(tag, "max")` ou outro perfil para revalidação em segundo plano. Use `updateTag(tag)` exclusivamente em Server Actions quando a leitura seguinte precisar refletir a escrita imediatamente.

### Dados e segurança nas próximas features

Decisões fixas, ainda sem dependências instaladas.

- Use PostgreSQL do Supabase, Supabase Auth via `@supabase/ssr` e Storage quando necessário. Drizzle ORM é a camada oficial de schema, migrations e queries tipadas.
- Toda leitura e escrita passa pela DAL em `src/features/<feature>/dal.ts` ou `src/server/`, sempre com `import "server-only"`. Valide a sessão no servidor, confira papéis (RBAC) e a propriedade do recurso em cada operação protegida. Restrinja a consulta ao escopo autorizado e retorne DTOs com tipos explícitos contendo apenas os campos necessários — nunca devolva registros crus do ORM nem credenciais.
- Verifique autenticação e autorização também em Server Components protegidos, Route Handlers e Server Actions. Valide entradas de formulários, ações e handlers com Zod, inclusive parâmetros e payloads, antes de acessar o banco. Nunca confie em permissões ou identificadores de usuário enviados pelo cliente.
- Use `src/proxy.ts` no lugar de `middleware.ts` apenas para roteamento. Mantenha RLS como defesa adicional. Uma conexão direta do Drizzle pode usar um papel que [ignora as políticas do PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) ou não trazer a identidade da sessão do Supabase. Nunca dependa só do proxy ou da RLS.

### Testes nas próximas features

Vitest está instalado. Adicione Playwright Test na primeira jornada funcional. Use `/implement` com `tdd` em ciclos de teste falhando, implementação mínima e refatoração. Teste comportamento observável de forma determinística.

- **Unitários com Vitest** são obrigatórios para regras de domínio, cálculos, utilitários críticos e schemas Zod. Isole regras e casos de uso em funções puras, independentes do runtime do Next.js.
- **Integração com Vitest** cobre DAL, queries Drizzle e Server Actions. Exercite contratos e o banco real de teste, incluindo acesso negado e isolamento entre usuários. Evite mocks excessivos do ORM.
- **Componentes com Vitest e Testing Library** cobrem interações reais de Client Components, como formulários, validação, erros e carregamento. Preserve a liberdade de mudar detalhes internos.
- **E2E com Playwright** cobre autenticação, rotas com Server Components assíncronos, Server Actions e mutações críticas.
- Antes de fechar qualquer ticket, exija `npm run typecheck` (`next typegen` e `tsc --noEmit`), `npm run lint`, `npm run format:check`, `npm run security:check`, `npm test` e os testes relevantes da entrega passando. Rode `npm run design:lint` para alterações no design system e `npm run security:build-check` ao alterar variáveis de ambiente ou configuração do Next.js. Valide mudanças de configuração e renderização com `npm run build`.
- Scripts executados fora do Next.js usam módulos independentes do framework. Preserve `server-only` nas fronteiras do Next.js e teste as regras de domínio sem importar esses módulos.

### Git e colaboração entre agentes

- Parta da `main` atualizada. Use uma branch por ticket, como `codex/12-catalogo`, `claude/13-ofertas` ou `gemini/14-painel`. Para execução simultânea, use um worktree por agente com `git worktree add`. Combine antes quem editará arquivos compartilhados.
- Confira `git status` e o diff antes de trabalhar e antes de cada commit. Preserve mudanças de outros agentes, inclua apenas arquivos da entrega e nunca faça force push na `main`.
- Procure implementações existentes antes de criar abstrações. Preserve a API pública dos componentes e respeite os limites entre features. Justifique novas dependências e registre decisões duradouras em ADRs.
- Faça commits pequenos e atômicos em Conventional Commits. Use tipo em inglês, escopo opcional e descrição em português, como `fix(ofertas): respeitar a validade de 24 horas`. Use `feat`, `fix`, `test`, `refactor`, `docs`, `ci` ou `chore` conforme a intenção.
- Vincule o PR ao ticket e apresente evidências das verificações. Antes do merge, execute `/code-review` contra a base do PR, resolva bloqueadores e confira o CI do último commit. Registre qualquer validação pendente com o motivo.

### Limpeza pós-merge

Após cada merge, conclua a limpeza da entrega e informe qualquer pendência.

1. Confirme o merge do PR e o CI da `main`. Execute `git fetch origin --prune`. No checkout principal limpo, execute `git switch main` e, somente se a troca funcionar, `git merge --ff-only origin/main`. Se algum passo falhar, preserve os worktrees e as branches até resolver a pendência.
2. Confira `git worktree list`, o estado da branch e os PRs abertos. Preserve a `main`, branches compartilhadas, trabalho em andamento e commits ausentes de `origin/main`. Se houver dúvida sobre a integração, mantenha a branch e o worktree para revisão.
3. Antes de remover o worktree da entrega, verifique alterações locais, arquivos não rastreados e ignorados. Preserve arquivos únicos e evidências de QA necessárias. Encerre apenas os processos da entrega. Fora do diretório, use `git worktree remove <caminho>` sem forçar.
4. Na `main`, remova a branch local integrada com `git branch -d <branch>`. O GitHub está configurado para excluir automaticamente a branch de origem. Confirme a exclusão no remoto, investigue exceções antes de agir e execute `git fetch origin --prune`. Confira o resultado com `git status -sb`, `git branch -a` e `git worktree list`.

## Agent skills

Use as versões de `.agents/skills/` registradas em `skills-lock.json`. Restaure os links com `npm run skills:install`. Se o agente não expuser um comando, leia o `SKILL.md` da pasta correspondente quando o usuário o solicitar.

### QA de interface

Em entregas visuais ou de jornada, use [qa-review](.agents/skills/qa-review/SKILL.md) com o subagente independente `qa_reviewer` antes do merge. Forneça a URL, os critérios de aceite e as referências disponíveis. Registre evidências no PR e repita os cenários corrigidos. A skill é local e versionada diretamente no projeto. O Browse MCP usa uma aba própria no Chrome conectado.

### Issue tracker

Especificações e tickets ficam no GitHub Issues de `LeonardoBMar/afiliados`. Para consultar ou publicar trabalho, siga [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Domain docs

Há um contexto de domínio. Antes de explorar uma feature, leia [GLOSSARY.md](GLOSSARY.md) e os ADRs pertinentes em [docs/adr/](docs/adr/). Siga [docs/agents/domain.md](docs/agents/domain.md) ao nomear conceitos ou registrar decisões.
