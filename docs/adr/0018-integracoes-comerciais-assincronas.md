# Processar integrações comerciais fora da navegação

Os parceiros têm permissões, frequências e limites diferentes. Após o piloto manual, processar fontes autorizadas por adaptadores independentes, normalizar as observações e publicar de forma idempotente permite consultar o catálogo sem aguardar cada loja e sem renovar dados repetidos.

## Consequências

- Começar o agendamento com Supabase Cron e usar Supabase Queues quando houver trabalho assíncrono que precise de fila persistente. Separar agendamento, execução, validação e publicação.
- Proteger correções manuais concorrentes. Isolar falhas de fonte, reter anomalias para revisão e aceitar repetições seguras. Uma resposta incompleta não retira o catálogo inteiro.
- Preservar a conferência manual e o [controle de permissões por capacidade](../ofertas.md). Aplicar os ADRs [0012](0012-renovar-ofertas-por-observacao-comercial.md) e [0017](0017-cache-e-validade-comercial.md) a todas as origens.
