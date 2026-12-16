# Modelar perfis de uso no Guiado

O fluxo inicial exigia jogo, resolução e prioridade gráfica em todas as consultas. Para também orientar quem estuda ou trabalha, usar um perfil de uso discriminado por finalidade, separado da modalidade de compra e do orçamento. Validar com Zod os campos próprios de cada perfil nas consultas, avaliações, transferências e métricas.

## Consequências

- Manter os quatro perfis de jogo e acrescentar uso cotidiano e multitarefa. Somente jogos usam as referências de FPS do [ADR 0009](0009-separar-medicoes-de-desempenho-da-recomendacao.md).
- Avaliar as modalidades na mesma tentativa. A preferência de compra não multiplica o número de perfis. Alternar os resultados preserva a tentativa do [ADR 0006](0006-recuperacao-da-consulta-guiada.md).
- Aplicar o [contrato de perfis e PCs montados](../pcs-montados.md) ao evoluir o piloto por peças. Preservar as entradas por jogo sem inventar jogo padrão para produtividade.
