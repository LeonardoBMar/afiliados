# GitHub Issues do KuroTech BR

Use [LeonardoBMar/afiliados](https://github.com/LeonardoBMar/afiliados/issues). Escreva em pt-BR e use o vocabulário do [glossário](../../GLOSSARY.md). Antes de publicar, confira `gh repo view --json nameWithOwner,hasIssuesEnabled` e procure trabalho existente. Se o repositório divergir, interrompa a publicação.

## Fluxo

1. `/grill-with-docs` esclarece o problema, os termos e as decisões relevantes.
2. `/to-spec` publica uma issue de especificação com problema, resultado esperado, escopo, exclusões e estratégia de testes. Guarde a URL da issue.
3. `/to-tickets` apresenta entregas verticais com critérios observáveis de aceite. Após aprovação, crie uma sub-issue por entrega, começando pelas que desbloqueiam as demais. Registre as dependências nativas do GitHub. O vínculo com a issue mãe organiza o trabalho e não representa um bloqueio.
4. `/implement` lê o ticket, seus comentários e a especificação antes de começar. Confira as dependências. Durante a integração do lote, um pré-requisito aberto pode ser usado após confirmar o PR integrado e validado em `origin/staging`. Cubra os critérios de aceite com TDD e valide conforme [AGENTS.md](../../AGENTS.md). Ao concluir, registre o resultado e as verificações. Trate o fechamento da especificação separadamente.
5. `/code-review` compara a mudança com a base do PR antes do merge. Resolva os bloqueadores e confira o CI local no PR para `staging`. Registre o PR e a evidência no ticket, mantendo-o aberto até o lote chegar à `main`. Use `Closes #...` apenas no PR de publicação aprovado pelo CI remoto.
6. Ao concluir a entrega, use `/retro` e siga [Aprendizado entre entregas](../roadmap.md#aprendizado-entre-entregas). Procure a mesma causa em tickets, revisões, falhas de CI e relatos de QA anteriores. Para uma recorrência relevante, registre no ticket existente como reproduzir, um link para a evidência e a proteção escolhida. Evite copiar conversas ou anexar rastros brutos.
7. Na próxima entrega comparável, recupere o registro e anote se foi preciso intervir novamente. Se a proteção foi uma skill, compare a decisão que exigiu correção antes e depois de usá-la. Sem caso comparável, deixe a eficácia em aberto.

## Operações com a CLI

Execute `gh` na raiz do projeto. Os identificadores abaixo são exemplos. Para textos longos, passe o Markdown pelo stdin com `--body-file -`.

| Operação                               | Comando                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| Listar trabalho aberto                 | `gh issue list --state open --json number,title,url`                                    |
| Ler uma especificação ou um ticket     | `gh issue view 12 --json number,title,body,comments,state,parent,subIssues,blockedBy`   |
| Criar uma especificação                | `gh issue create --title "Título da especificação" --body-file -`                       |
| Criar entrega de #12 bloqueada por #13 | `gh issue create --parent 12 --blocked-by 13 --title "Título da entrega" --body-file -` |
| Relacionar um ticket existente         | `gh issue edit 14 --parent 12 --add-blocked-by 13`                                      |
| Registrar uma atualização              | `gh issue comment 14 --body-file -`                                                     |
| Fechar o ticket concluído              | `gh issue close 14 --reason completed`                                                  |

Omita `--blocked-by` nas entregas independentes. Se a integração não aceitar dependências nativas, registre os bloqueadores com links no corpo do ticket. Verifique o estado de cada dependência antes de iniciar.

**PRs as a request surface: no.** O projeto usa issues para solicitações. A skill `triage` não está instalada. Ignore a etapa de aplicar `ready-for-agent` e outras labels de triagem.
