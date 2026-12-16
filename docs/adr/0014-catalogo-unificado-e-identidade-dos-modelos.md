# Unificar o catálogo e manter a identidade do modelo

As simulações da vitrine e do Radar começaram com representações diferentes dos produtos. Para reconhecer a mesma compra em todas as jornadas, compartilhar o [catálogo](../catalogo.md) e usar um identificador estável para cada modelo exato, separado da família, do título, do slug, do anúncio e da oferta.

## Consequências

- A quantidade comercial de um kit difere do número de peças físicas. Preservar ambos, a variante e a revisão aplicável. Modelos arquivados continuam identificáveis em montagens antigas.
- Consultar recortes por perfil, seleção ou página. Para o mesmo instante, modelo, quantidade, vendedores e condições, todas as jornadas devem obter o mesmo preço de referência.
- O Radar passa a selecionar destaques sobre esses dados. Preservar o [contrato com fontes injetadas](0004-frontend-first-com-contratos-tipados.md) em mocks e na DAL. A identidade da oferta continua distinta das [observações comerciais](0012-renovar-ofertas-por-observacao-comercial.md).
