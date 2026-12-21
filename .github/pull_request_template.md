## Objetivo

<!-- Para staging, use #123. Para main, liste PRs do lote e Closes #123 por ticket concluído. -->
<!-- Resuma o problema e o resultado observável. -->

## Como verificar

<!-- Descreva os passos, os resultados esperados e as evidências dos testes. -->
<!-- Se houve recorrência, vincule o registro da /retro no ticket conforme docs/agents/issue-tracker.md. -->
<!-- Em mudanças visuais, inclua capturas dos dois temas em tela estreita e ampla. -->

## Impacto

<!-- Registre riscos, migrações, mudanças de configuração, novas dependências e como reverter, se aplicável. -->

## Antes do merge

- [ ] Conferi os critérios de aceite e o escopo do diff.
- [ ] Registrei SHA, base e evidências do CI local para staging ou dos cinco jobs do Actions para main.
- [ ] Revisei os achados de `/code-review` e resolvi os bloqueadores.
- [ ] Atualizei a documentação e os ADRs afetados, quando aplicável.
- [ ] Comparei os módulos alterados com [as convenções](../blob/main/docs/code-conventions.md) e procurei uma implementação equivalente antes de criar outra.
- [ ] Revisei estados, cancelamento, acessibilidade e validação nas fronteiras aplicáveis. Registrei a justificativa técnica de cada diferença e o teste que a protege.
