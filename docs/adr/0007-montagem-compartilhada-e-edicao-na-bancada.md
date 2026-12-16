# Compartilhar a Minha Build e concentrar a edição completa na Bancada

Quem pesquisa um produto pode começar uma montagem antes de abrir a Bancada. A Home, a Busca, o Guiado e as páginas de produto usam a mesma Minha Build e as mesmas regras de catálogo, preços e compatibilidade. A Bancada é o único editor completo e a Busca serve também para selecionar peças em contexto.

## Consequências

- A pessoa pode comprar um produto sem começar uma montagem. Uma montagem incompleta continua existindo mesmo quando falta uma oferta válida para algum item.
- O Guiado pode iniciar uma troca sem manter um segundo editor. A personalização preserva a referência à versão de origem e respeita os limites da revisão técnica do [ADR 0003](0003-separar-revisao-tecnica-e-ofertas.md).
- Um PC montado tem oferta própria. Usar sua composição como ponto de partida para escolher peças exige calcular as ofertas dessas peças separadamente.
- O catálogo compartilhado mantém a mesma regra de comparação para o mesmo modelo, quantidade e condições. Uma loja escolhida pode alterar o total, conforme o [ADR 0005](0005-reconferir-as-ofertas-selecionadas.md). A montagem ativa e a tentativa do [ADR 0006](0006-recuperacao-da-consulta-guiada.md) têm ciclos independentes.
