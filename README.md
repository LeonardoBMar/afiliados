# KuroTech BR

Base do App Router sem funcionalidades de produto. O [contrato arquitetural](AGENTS.md) separa a stack instalada das decisões para as próximas features.

O [escopo aprovado do MVP](docs/mvp.md) descreve o Modo Guiado, a manutenção do catálogo e os casos de aceite do piloto.

## Primeiro uso

Ambiente validado com Node.js 24 e npm 11. Em um clone novo, execute no PowerShell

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

## Design system

Com `npm run dev`, abra [o catálogo de componentes](http://localhost:3000/design-system). Alterne entre Obsidian e Alabaster, adicione e remova peças e mude a quantidade para conferir a mensagem de validação. Os exemplos usam dados de demonstração e estado local. Em produção, a rota retorna 404.

Leia [DESIGN.md](DESIGN.md) antes de editar a interface. Os [tokens CSS](src/styles/tokens.css) alimentam o Tailwind v4. Importe [Button](src/components/ui/button.tsx), [Input](src/components/ui/input.tsx) e [Card](src/components/ui/card.tsx) dos respectivos módulos. Ao alterar uma primitiva, atualize seu exemplo no catálogo. Ao mudar uma cor, atualize também os valores documentados nos dois temas.

## Verificações

| Comando                        | Resultado                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `npm run typecheck`            | Gera os tipos das rotas e executa `tsc --noEmit`.                                            |
| `npm run lint`                 | Executa o ESLint diretamente e falha em avisos.                                              |
| `npm run lint:fix`             | Aplica correções e remove imports sem uso.                                                   |
| `npm run format`               | Aplica o lint com correções e formata com Prettier.                                          |
| `npm run format:check`         | Confere a formatação sem alterar arquivos.                                                   |
| `npm run design:lint`          | Verifica contraste e sincronização bidirecional dos tokens documentados com o CSS.           |
| `npm run security:check`       | Valida o schema de ambiente, bloqueios do ESLint contra bypass e fronteiras server-only.     |
| `npm run security:build-check` | Executa build canário com segredos fictícios e confirma ausência de vazamento nos artefatos. |
| `npm run build`                | Executa os lints de código, design e segurança e gera o build de produção com Turbopack.     |

## Agentes

Codex e Gemini CLI usam `.agents/skills/`. O comando `npm run skills:install` usa o [lockfile](skills-lock.json) e recria os links locais do Claude Code. Versione as skills e o lockfile juntos. Os links ficam fora do Git.

O [tracker](docs/agents/issue-tracker.md) é o [GitHub Issues de LeonardoBMar/afiliados](https://github.com/LeonardoBMar/afiliados/issues). Use `gh repo view` para conferir o destino. A [convenção de domínio](docs/agents/domain.md) orienta a leitura e manutenção do [glossário](GLOSSARY.md) e dos [ADRs](docs/adr/).

Para uma nova funcionalidade, comece com `/grill-with-docs`. Depois use `/to-spec` para publicar a especificação, `/to-tickets` para dividi-la em sub-issues, `/implement` para trabalhar em um ticket e `/retro` para revisar o processo. Se o comando não aparecer, indique o arquivo `.agents/skills/<nome>/SKILL.md` ao agente. As convenções podem ser editadas diretamente em `docs/agents/`. Refaça o setup se decidir trocar de tracker.

A skill [next-dev-loop](.agents/skills/next-dev-loop/SKILL.md) requer `next dev` em execução e `agent-browser` 0.31.1 ou superior no PATH. Esse utilitário é externo à base do projeto.
