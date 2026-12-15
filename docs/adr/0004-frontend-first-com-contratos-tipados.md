# Frontend First com contratos de domínio e dados simulados

Queremos validar as jornadas do [MVP](../mvp.md) antes de integrar Supabase e Drizzle. A interface consumirá consultas de feature com contratos Zod e resultados tipados. O domínio aplica as regras reais de elegibilidade, preço e preferência desde a primeira tela. Na fase de desenvolvimento, fixtures determinísticas substituem as leituras externas, com relógio injetado e dados fictícios identificados.

## Consequências

- Organize schemas, regras, consultas e testes junto à feature. Mantenha fixtures em `src/mocks/`. As páginas e componentes consomem os resultados das consultas. A simulação comercial só pode ser acionada em desenvolvimento ou nos testes.
- Em `src/features/recommendations/preview.server.ts`, `previewRecommendation` recebe respostas validadas na entrada da consulta e um cenário. Use `available`, `empty`, `expired`, `out-of-stock`, `price-change`, `withdrawn`, `failure`, `composicao-detalhada` ou `evidencias`. Um teto de 442000 centavos inclui a torre fictícia. Com 441999 falta um centavo. A troca da oferta do processador eleva o total para 453000.
- Para verificar o resultado do Modo Guiado em desenvolvimento, use `guiadoCenario=composicao-detalhada` para modelos extensos, preços altos, módulos avulsos e um kit na mesma torre. Use `guiadoCenario=evidencias` com CS2 e fluidez para distinguir a medição individual da Torre B (teto de R$ 5.000) de uma medição sem tipo de métrica na Torre A (teto de R$ 4.420). A avaliação técnica continua disponível nos dois casos.
- Mantenha contratos independentes do ORM. Na integração, injete uma leitura da DAL e o relógio do servidor em `createRecommendationQuery`. Reutilize os testes de comportamento e acrescente testes de integração com dados reais de teste.
- A separação entre revisão e ofertas segue o [ADR 0003](0003-separar-revisao-tecnica-e-ofertas.md). A consulta pública omite URLs de compra. A saída futura deve reler a publicação e as ofertas, recalcular o total e exigir nova escolha se houver mudança.
- Estados simulados do painel servem para validar a interface. Sessão, autorização, auditoria e concorrência persistente serão aplicadas na DAL conforme o [ADR 0001](0001-supabase-drizzle-e-autorizacao-na-dal.md).
