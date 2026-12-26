# KuroTech BR

A Home apresenta a marca e permite escolher entre Obsidian e Alabaster. O [contrato arquitetural](AGENTS.md) separa a stack instalada das decisões para as próximas features.

O [escopo do MVP](docs/mvp.md) define as jornadas e as condições de abertura do piloto. A [arquitetura integrada](docs/architecture.md) reúne os contratos de produto, a divisão de responsabilidades e as decisões técnicas. O [roadmap de 12 marcos](docs/roadmap.md) identifica as dependências, o aceite de cada entrega e as jornadas de teste. Para iniciar a execução, consulte M01 e o [fluxo de issues](docs/agents/issue-tracker.md).

## Primeiro uso

Use a versão do Node.js indicada em [.nvmrc](.nvmrc) e npm 11. Em um clone novo, execute no PowerShell

```powershell
npm ci
Copy-Item -LiteralPath .env.example -Destination .env.local
npm run skills:install
npm run dev
```

Abra [localhost:3000](http://localhost:3000). Se já existir um `.env.local`, preserve-o e confira as chaves de `.env.example`.

Defina `SITE_URL` com a origem HTTP ou HTTPS do site, sem credenciais, caminho ou parâmetros. O build usa essa origem na URL canônica, em `/robots.txt` e em `/sitemap.xml`. Configure o domínio real no ambiente de produção **antes** do build.

O [schema do ambiente](src/lib/env/schema.ts) é validado ao carregar `next.config.ts`. O build rejeita chaves `NEXT_PUBLIC_` da aplicação que não estejam declaradas. Com `VERCEL=1`, a validação também reconhece as [chaves de sistema documentadas para Next.js na Vercel](https://vercel.com/docs/environment-variables/framework-environment-variables). Importe `env` de `@/lib/env/server` apenas no servidor. O ESLint bloqueia leituras diretas e alternativas (`process.env`, `node:process`, `globalThis.process`, `require`/`import` dinâmico e importação direta de `schema.ts`) fora dessa fronteira.

**Limites da proteção automatizada:** o lint e o build canário impedem acessos não autorizados ao ambiente e detectam vazamentos de valores fictícios em bundles públicos e HTML pré-renderizado, mas não impedem um Server Component de interpolar um segredo explicitamente no JSX, repassar campos extras para um Client Component ou usar chaves ofuscadas em tempo de execução. Mantenha credenciais restritas a módulos `server-only`, retorne DTOs com tipos explícitos na DAL e valide fluxos sensíveis com revisão e testes.

## PostgreSQL e Drizzle no M11.1

O catálogo continua simulado. Para desenvolver, testar ou fazer o build, basta manter `SITE_URL`. A [DAL](docs/adr/0001-supabase-drizzle-e-autorizacao-na-dal.md) poderá pedir o [cliente de servidor](src/server/database.ts) com `getDatabase()`. A primeira chamada exige `DATABASE_URL` e inicializa o cliente uma vez por instância do módulo. O driver [Postgres.js com Drizzle](https://supabase.com/docs/guides/database/drizzle) usa `prepare: false` para compatibilidade com o pooler transacional do Supabase. O driver já inclui tipos. O `drizzle-kit` fica nas dependências de desenvolvimento.

### Conexões separadas

Siga o [guia de configuração do Supabase](docs/supabase-m11-1.md) para os formatos de URI, a CA e o SQL de revisão. O [ADR 0019](docs/adr/0019-evolucao-versionada-do-banco-de-dados.md) exige conexões e permissões distintas.

- Com banco, declare os nomes `DATABASE_APP_ROLE` e `DATABASE_MIGRATION_ROLE` nos dois processos, inclusive em PostgreSQL local. Os nomes precisam ser diferentes. A validação compara cada usuário ao papel esperado, sem exigir a senha do outro processo.
- Reserve `DATABASE_URL` ao servidor da aplicação e `MIGRATION_DATABASE_URL` ao processo de migração. Mantenha as variáveis privadas. Os exemplos de [.env.example](.env.example) são fictícios.
- Conexões ao Supabase exigem `sslmode=verify-full`. Informe `DATABASE_CA_PEM` quando a cadeia exigir a CA do projeto. Somente um PostgreSQL de loopback pode operar sem TLS.

### Fluxo de migração

O [núcleo do catálogo v0.2](docs/supabase-m11-1.md#núcleo-do-catálogo-v02) tem migrations locais e testes em memória. Siga o [ADR 0019](docs/adr/0019-evolucao-versionada-do-banco-de-dados.md) e mantenha cada ambiente isolado.

1. Defina as tabelas em `drizzle/schema/**/*.ts`, sem importar o cliente do Next.js. Execute `npm run db:generate` para gerar SQL em `drizzle/migrations/`. O [gerador](drizzle.config.ts) dispensa conexão.
2. Revise o SQL, as restrições, permissões e os metadados. Rode `npm run db:check` para verificar os snapshots localmente. Versione o schema, o SQL e os metadados juntos.
3. **Somente com banco local descartável e migrações revisadas**, confira o destino e injete a variável de migração. `npm run db:migrate:local` aplica as migrações e altera o banco. A [configuração local](drizzle.local.config.ts) aceita apenas `127.0.0.1`, `localhost` ou `[::1]`. Não use túneis para outros ambientes.
4. Teste separadamente a criação do zero e a atualização da versão anterior com dados de teste. Confira preservação dos dados e negação de DDL ao papel da aplicação. Para uma aplicação remota autorizada, siga a [janela de migração no Supabase](docs/supabase-m11-1.md#janela-de-migração-no-supabase) e confira a revogação mesmo em caso de falha.

Para verificar a configuração sem banco, execute `npm test -- scripts/database-env.test.mjs scripts/drizzle.test.mjs scripts/check-env-security.test.mjs src/server/database.test.ts`. O CI executa esses testes na suíte Vitest. Nenhuma migração é aplicada no build ou no início da aplicação.

## Design system

Com `npm run dev`, abra [o catálogo de componentes](http://localhost:3000/design-system). Alterne entre Obsidian e Alabaster, adicione e remova peças e mude a quantidade para conferir a mensagem de validação. Os exemplos usam dados de demonstração e estado local. A rota e seu JavaScript são exclusivos de `next dev`. Em produção, o endereço usa o 404 padrão.

Leia [DESIGN.md](DESIGN.md) antes de editar a interface. Os [tokens CSS](src/styles/tokens.css) alimentam o Tailwind v4. Importe [Button](src/components/ui/button.tsx), [Input](src/components/ui/input.tsx) e [Card](src/components/ui/card.tsx) dos respectivos módulos. Ao alterar uma primitiva, atualize seu exemplo no catálogo. Ao mudar uma cor, atualize também os valores documentados nos dois temas.

A Home e o catálogo compartilham a marca K e o seletor com ícones do `lucide-react`. O navegador guarda a escolha no cookie `kurotech-theme` por um ano. Um script local aplica o tema e a cor do navegador antes de exibir o conteúdo, sem personalizar o HTML pré-renderizado no servidor.

## Verificações

Para a validação local, execute `npm run check` (tipos, ESLint, formatação, arquitetura e Vitest) e os testes da entrega. Se não executar `npm run build` na mesma revisão, rode também `npm run security:check`. O `prebuild` já verifica segurança, versões, ESLint, design e arquitetura.

O `prebuild` executa `npm run versions:check` localmente e no CI. A versão principal do Node.js em execução deve coincidir com a de `.nvmrc`, `engines.node` e `@types/node`. Mantenha `tailwindcss` e `@tailwindcss/turbopack` na mesma versão exata.

| Comando                        | Resultado                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `npm run typecheck`            | Gera os tipos das rotas e executa `tsc --noEmit`.                                              |
| `npm run lint`                 | Executa o ESLint diretamente e falha em avisos.                                                |
| `npm run lint:fix`             | Aplica correções e remove imports sem uso.                                                     |
| `npm run format`               | Aplica o lint com correções e formata com Prettier.                                            |
| `npm run format:check`         | Confere a formatação sem alterar arquivos.                                                     |
| `npm run design:lint`          | Verifica contraste e sincronização bidirecional dos tokens documentados com o CSS.             |
| `npm run architecture:check`   | Verifica fronteiras entre camadas e features, tipos vs. execução e ausência de ciclos.         |
| `npm run security:check`       | Valida o schema de ambiente, bloqueios do ESLint contra bypass e fronteiras server-only.       |
| `npm run security:build-check` | Executa o build canário em uma cópia temporária em `build/` e preserva o `.next` da aplicação. |
| `npm test`                     | Executa a suíte Vitest uma vez, como no CI.                                                    |
| `npm run test:watch`           | Reexecuta os testes afetados durante o desenvolvimento.                                        |
| `npm run test:currency`        | Executa os testes monetários com Vitest.                                                       |
| `npm run build`                | Executa os lints de código, design e segurança e gera o build de produção com Turbopack.       |
| `npm run test:e2e`             | Testa a Home com Playwright Test no Chromium usando o build de produção.                       |

Instale o navegador com `npx playwright install --only-shell chromium`. Execute `npm run build` antes de `npm run test:e2e`. O Playwright inicia um servidor próprio em `127.0.0.1:3413` e verifica a troca de tema pelo teclado, a recarga antes da hidratação e o isolamento entre visitantes.

### Diagnóstico de falhas E2E

Antes de repetir o teste, consulte a pasta dele em `build/playwright/` (produção local) ou `build/playwright-dev/` (desenvolvimento). Copie as evidências que precisar preservar para fora da pasta da suíte. A próxima execução limpa essa pasta mesmo ao testar um único arquivo.

Em falhas com uma página aberta, confira `test-failed-*.png`. Para investigar ações e respostas de rede, execute `npx playwright show-trace <caminho-do-trace.zip>`. No GitHub Actions, baixe e extraia o artefato da suíte que falhou em até três dias. Falhas antes da abertura do navegador podem deixar apenas logs.

Para reproduzir a falha, execute `npm run test:e2e -- <arquivo>` ou `npm run test:e2e:dev -- <arquivo>`. Use apenas dados fictícios nas duas suítes. Rastros e capturas podem conter dados da tela e das requisições. Mantenha credenciais e dados pessoais fora dos testes e revise as evidências antes de compartilhá-las.

### Controle de complexidade

Em todo o código de produção JavaScript e TypeScript de `src/` e nos utilitários de `scripts/`, o ESLint exige complexidade ciclomática de até 10 por função e até 3 níveis de aninhamento. A [contagem de complexidade](docs/code-conventions.md#contagem-de-complexidade) considera o acesso opcional com valor padrão literal uma única operação em mapeamentos simples. Os limites valem também para JSX, TSX e módulos ESM e CommonJS. Nesse escopo, comentários de configuração do ESLint não têm efeito. Arquivos de teste (`.test`, `.spec`, `.e2e`) e declarações de tipos ficam fora desses controles.

Em todo esse escopo, cada função pode ter até 4 parâmetros e 60 linhas efetivas em TS e JS, incluindo módulos ESM e CommonJS, ou 80 linhas efetivas em TSX e JSX. Linhas em branco e comentários não contam.

Nos arquivos de produção `.ts` e `.tsx` de `src/` e nos scripts de `scripts/`, o teto é de 400 linhas efetivas por arquivo, 350 em `src/lib/` e `src/server/` e 250 no Modo Guiado (`src/features/guided-setup/`). Nas refatorações CX, acompanhe também as decisões e o volume agregado por responsabilidade.

### Dependências conhecidas (ESLint 10)

O projeto mantém `eslint@^10.17.0` porque a linha 9 encerrou o [suporte oficial do ESLint](https://eslint.org/version-support/) em 6 de agosto de 2026. Os plugins transitivos `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2` e `eslint-plugin-react@7.37.5` (via `eslint-config-next@16.5.1`) ainda declaram peer dependency até `^9`, o que gera avisos em `npm ci` e faz `npm ci --strict-peer-deps` e `npm ls eslint` reportarem conflito, embora `npm run lint` funcione normalmente. Preserve essa visibilidade — não use `--legacy-peer-deps` nem `overrides` forçados — e revise as versões assim que os plugins e o `eslint-config-next` publicarem releases compatíveis com ESLint 10.

## Integração contínua

### CI local

Para integrar uma tarefa, use a versão de Node de `.nvmrc`, feche os servidores deste worktree, libere as portas 3413 e 3414 e execute `npm run ci:local` na raiz. No Linux, prepare as dependências do navegador com `npx playwright install-deps chromium` se necessário. Use apenas código confiável e um ambiente de teste sem credenciais reais.

Os comandos `npm run ci:local` e `npm run ci:local:full` executam a mesma regressão integral. O segundo chama o primeiro. Use uma única execução aprovada em checkout limpo para integrar na `staging`, encerrar um marco ou preparar um lote na mesma árvore. O relatório deve indicar `local-full` e `passed`. Antes de publicar na `main`, confira também os cinco jobs remotos. O modo rápido serve apenas para desenvolvimento.

O fluxo local usa no máximo dois comandos npm simultâneos. Cada linha da tabela começa após o sucesso da anterior. As duas suítes Playwright usam quatro workers cada. Quando a seleção de desenvolvimento é integral, o Playwright distribui os casos entre os workers com `--fully-parallel` em um único servidor. A produção e as seleções reduzidas preservam a distribuição por arquivo. Mantenha cada caso independente de estado criado por outro teste.

| Etapa                          | Comandos e responsabilidades                                                                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalação                     | `npm ci --prefer-offline` reinstala as dependências.                                                                                                                                        |
| Verificações paralelas         | `ci:quality` executa formatação, convenções, `next typegen`, `tsc` e Vitest. Em paralelo, `prebuild` verifica versões, ESLint, design, segurança e arquitetura.                             |
| Compilação                     | `build:app` executa `next build` após os dois ramos. O comando avulso `npm run build` continua executando o prebuild e a mesma compilação.                                                  |
| Navegador                      | Playwright prepara o Chromium.                                                                                                                                                              |
| Produção e canário em paralelo | `test:e2e` usa o build público na porta 3413. `ci:canary` usa um diretório temporário próprio e executa os builds de segurança sem repetir os controles estáticos já aprovados no prebuild. |
| Desenvolvimento                | `test:e2e:dev` executa a suíte completa na porta 3414.                                                                                                                                      |
| Jornadas                       | `ci:journeys` confere os casos obrigatórios da mesma execução.                                                                                                                              |

Use `npm run security:build-check` para rodar a verificação de segurança completa isoladamente. Os passos internos `build:app` e `ci:canary` dependem das verificações anteriores. Os cinco jobs remotos mantêm seus comandos originais.

Em falha, o outro ramo pode concluir e registrar seus diagnósticos. O CI aguarda os dois e bloqueia a etapa seguinte. Ao receber SIGINT ou SIGTERM, o coordenador encerra as árvores de processos iniciadas por ele. Confira `build/playwright-dev/jornadas.md` e os artefatos locais em caso de falha. O ambiente local pode diferir do Linux do Actions.

#### Feedback rápido

Execute `git fetch origin --prune` e `npm run ci:local:fast` para conferir alterações em andamento. Use as mesmas portas e pré-requisitos do CI local. A instalação, verificações, build, canário e E2E públicos continuam integrais. Somente os testes de desenvolvimento admitem seleção.

- O [seletor](scripts/ci-impact.mjs) compara a árvore de trabalho com o ancestral comum de HEAD e `origin/staging`. Inclui arquivos rastreados e novos não ignorados. Trata renomes como exclusão e adição. Evite editar durante a execução.
- Sem alterações, roda os [40 casos essenciais](docs/ci-smoke.md). Em mudanças mapeadas de Produto, Guiado e telas locais de Busca, soma as especificações relacionadas em um único filtro do Playwright. A saída e as métricas registram a razão e o filtro aplicado.
- Qualquer caminho sem mapeamento, inclusive componente compartilhado, navegação global, infraestrutura ou teste E2E, aciona a suíte completa. O mesmo vale se faltar base ou falhar a consulta ao Git. Revise consumidores ao ampliar o mapa.
- Cada tentativa rápida grava métricas, relatórios, capturas e traces disponíveis em `build/ci-fast/<id>/`. O modo é `local-fast` e o sucesso recebe `feedback`, inclusive quando a seleção é integral. Para integrar, rode `npm run ci:local` em checkout limpo. Uma repetição diagnóstica conserva o relatório rápido anterior.

#### Cache de desenvolvimento

Para repetir uma verificação após editar arquivos, use `npm run lint:cached` ou `npm run format:check:cached`. A primeira execução cria o cache e pode custar mais que o comando normal. Para conferir o resultado sem cache, use `npm run lint` ou `npm run format:check`.

- ESLint e Prettier comparam o conteúdo de cada arquivo. A [chave por ferramenta](scripts/cached-check.mjs) considera Node, plataforma, arquitetura, manifesto, lockfiles, versões instaladas das ferramentas e plugins, estilos do Tailwind e configurações do projeto. Mudanças nos scripts de regras locais invalidam o lint. Ao adicionar configurações ou plugins, atualize a chave e seu teste.
- Cada execução trabalha em uma cópia privada e só substitui o cache em caso de sucesso. Mantenha `node_modules/.cache/kurotech` no próprio worktree. Após uma interrupção pode sobrar uma cópia temporária. Para descartar os caches ou recuperar uma instalação incompleta, encerre os processos desse worktree e rode `npm ci --prefer-offline`. Faça o mesmo ao trocar de runtime ou alterar as dependências.
- O CI local reinstala as dependências em cada integração e mantém o canário separado. O npm pode reaproveitar pacotes baixados. O Playwright continua conferindo o Chromium exigido a cada execução. A suíte Vitest usa threads com isolamento entre arquivos, inclusive para os mocks de ambiente. A medição do catálogo mantém sua configuração própria.

#### Medição e conferência das jornadas

Os dois modos locais conferem os 40 títulos distintos marcados como `@smoke` e exigem essa marca nas 21 jornadas obrigatórias. Mantenha a revisão nominal do inventário, pois a contagem não detecta a substituição por outro título único. No Actions, a conferência de jornadas ocorre apenas no grupo que as reúne. Os demais essenciais estão distribuídos entre os grupos de desenvolvimento.

- Execute `git fetch origin --prune` e use um checkout limpo do SHA a medir. O comando acima cria `build/ci/<uuid>.json` por execução, inclusive em falha de etapa. Registre o SHA, o ID da árvore, a base comum com `origin/staging`, as versões, a máquina, o estado inicial dos caches, o tempo total de parede e a duração de cada etapa. Mantenha o checkout exclusivo durante a execução. O CI integral reconfere SHA, árvore, base comum e limpeza antes de aprovar. A verificação nos dois extremos não detecta edições revertidas entre eles. Uma execução com Git incompleto, estado divergente ou alterações locais fica como `unverified` e não vale para integração. Use `startMs` e `durationMs` para identificar sobreposições. A presença de arquivos de cache não comprova acerto de cache. Os picos de memória em KiB são individuais do coordenador e dos processos principais Playwright. Não incluem toda a árvore de processos.
- O [mesmo reporter](scripts/journey-report.ts) escreve `results.json` em `build/playwright` e `build/playwright-dev`, com um registro por teste e tentativas em ordem. Copie esses arquivos, o Markdown e os rastros necessários antes de repetir a suíte. Uma listagem com `--list` não comprova execução.
- [CI01](https://github.com/LeonardoBMar/afiliados/issues/201) parte de 41 casos públicos e 248 de desenvolvimento. O [inventário obrigatório](scripts/check-journeys.mjs) contém 19 casos, distribuídos entre E2E-01 (3), 03 (1), 09 (1), 10 (3), 11 (5) e 12 (6). Comece o título com o ID e uma chave estável em inglês, como `E2E-01 @budget-limit`. Use chaves diferentes por parametrização e atualize o inventário ao alterar a cobertura. A descrição pode mudar. Casos ausentes, extras da matriz, duplicados, pulados ou sem aprovação em todas as tentativas bloqueiam a integração.
- O orquestrador fornece `CI_RUN_ID`. Para conferir os relatórios separadamente, defina essa variável com um UUID novo antes de rodar `npm run test:e2e:dev` e `npm run ci:journeys` no mesmo terminal. No Actions, o identificador usa a execução e a tentativa do GitHub. O verificador rejeita resultados sem vínculo com a execução esperada.
- Para comparar mudanças, siga o [protocolo de CI01](https://github.com/LeonardoBMar/afiliados/issues/201). Alterne referência e candidato nas mesmas condições, separe cache quente de checkout limpo e publique os tempos individuais, mediana, faixa e proporção até 180 s. Não some durações de tarefas concorrentes.

### Publicação por lote

O [CI](.github/workflows/ci.yml) roda automaticamente apenas em PRs para `main`, inclusive rascunhos e atualizações. Também aceita execução manual. Pushes e PRs para `staging` não disparam o workflow. Siga o [fluxo de integração](AGENTS.md#integração-e-publicação) e envie o lote por uma branch temporária para preservar a `staging`. Os cinco jobs usam a versão de Node da raiz e uma origem fictícia.

- **Produção** verifica formatação, convenções e tipos. Roda o Vitest antes do build e do canário. Executa o build com todas as verificações de prebuild, testa a aplicação compilada e valida o canário.
- **Jornadas** executa todos os E2E de desenvolvimento com ID, mais métricas, recuperação do Guiado e layout da Home. Publica o Markdown e confere todos os casos obrigatórios nesta única partição. Os outros três grupos excluem esse filtro e não precisam agregar relatórios para essa conferência.
- **Demais E2E de desenvolvimento** usam três runners. O grupo da Busca inclui também resultados da vitrine e SEO do Guiado para equilibrar a duração. O grupo Guiado reúne sessão, saída, teclado e SEO geral. O último recebe o complemento dos três filtros. Cada runner usa um processo de testes do Playwright. Assim um novo teste entra automaticamente em um dos grupos. Uma falha não cancela os demais grupos. Os artefatos de falha identificam grupo e tentativa.

Confira os cinco resultados antes da publicação. Para medir o tempo até o resultado, inclua a fila da execução. Para estimar consumo, some as durações dos jobs Linux. Consulte [Usage no GitHub](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-job-execution-time) para conferir o consumo registrado. Ao mudar o paralelismo, compare a listagem integral do Playwright com a união dos grupos usando `--list --reporter=list` e confira que cada caso aparece exatamente uma vez.

O [Dependabot](.github/dependabot.yml) verifica npm e GitHub Actions às segundas, às 9h de São Paulo. Agrupa atualizações menores e correções por família e reúne toda a família Tailwind em um único grupo, inclusive mudanças de versão principal. Atualize a versão principal de `@types/node` manualmente junto com o runtime. Remova a exceção de TypeScript 7 quando o `typescript-eslint` utilizado pelo projeto oferecer suporte.

Siga as [convenções Git](AGENTS.md#git-e-colaboração-entre-agentes) e o [modelo de PR](.github/pull_request_template.md). Confirme o CI local por tarefa e o remoto por lote.

## Agentes

Codex e Gemini CLI usam `.agents/skills/`. O comando `npm run skills:install` usa o [lockfile](skills-lock.json) e recria os links locais do Claude Code. Versione as skills e o lockfile juntos. Os links ficam fora do Git.

O [tracker](docs/agents/issue-tracker.md) é o [GitHub Issues de LeonardoBMar/afiliados](https://github.com/LeonardoBMar/afiliados/issues). Use `gh repo view` para conferir o destino e execute `/code-review` antes do merge. A [convenção de domínio](docs/agents/domain.md) orienta a leitura e manutenção do [glossário](GLOSSARY.md) e dos [ADRs](docs/adr/).

Para uma nova funcionalidade, comece com `/grill-with-docs`. Depois use `/to-spec` para publicar a especificação, `/to-tickets` para dividi-la em sub-issues, `/implement` para trabalhar em um ticket e `/retro` para revisar o processo. Se o comando não aparecer, indique o arquivo `.agents/skills/<nome>/SKILL.md` ao agente. As convenções podem ser editadas diretamente em `docs/agents/`. Refaça o setup se decidir trocar de tracker.

A skill [next-dev-loop](.agents/skills/next-dev-loop/SKILL.md) requer `next dev` em execução e `agent-browser` 0.31.1 ou superior no PATH. Esse utilitário é externo à base do projeto.

## QA no navegador

Inicie `npm run dev`. Use `$qa-review` no Codex ou `/qa-review` no Claude Code e Gemini CLI. Exemplo de pedido para o [revisor](.agents/skills/qa-review/SKILL.md) — “Em http://127.0.0.1:3000/design-system, valide a mudança de tema e a devolução de foco ao desfazer a última adição.”

O [OpenCode Browse](https://github.com/anomalyco/browse) é instalado por usuário. Em uma máquina nova, siga a instalação oficial, conecte a extensão no Chrome e execute `browse install -a codex claude gemini`. Confira `browse status` e recarregue os clientes. A configuração do MCP fica fora do Git. O agente `qa_reviewer` e a skill local são versionados neste projeto, separados do lockfile de skills externas.

Para testar o catálogo, encerre outras instâncias de `next dev` deste mesmo worktree e execute `npm run test:e2e:dev`. O Playwright inicia o servidor em `127.0.0.1:3414` e verifica as demonstrações de desenvolvimento, incluindo a navegação por teclado e o histórico em `/design-system#cabecalho-desktop`. O CI executa as duas suítes separadamente e verifica que o catálogo não está disponível em produção.
