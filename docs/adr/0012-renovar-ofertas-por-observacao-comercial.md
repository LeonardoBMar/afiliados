# Renovar ofertas por observação comercial

O piloto começou com conferência manual diária. Para aceitar fontes autorizadas sem prolongar preços antigos a cada consulta, a validade de uma oferta passa a depender do instante da última observação comercial completa e confiável, manual ou automatizada. O prazo termina no primeiro limite aplicável entre 24 horas desde a observação, a validade da fonte e o fim da promoção. Preservamos a separação entre revisão técnica e disponibilidade comercial do [ADR 0003](0003-separar-revisao-tecnica-e-ofertas.md).

## Consequências

- Registrar origem, instante da observação, condições e responsável. Uma confirmação nova pode manter o mesmo preço. Reprocessar o mesmo arquivo, editar o cadastro ou consultar o catálogo antes da saída não renova a validade.
- Suspender imediatamente a oferta com indisponibilidade confirmada, destino inválido ou vendedor suspenso. Em falha de atualização, aproveitar a última observação confiável somente enquanto válida e sem evidência contrária.
- Aplicar o [contrato de ofertas](../ofertas.md) antes da conferência específica de cada jornada. Preservar o alcance dos ADRs [0005](0005-reconferir-as-ofertas-selecionadas.md), [0008](0008-reconferir-a-compra-avulsa-na-bancada.md) e [0011](0011-reconferir-o-pc-montado-como-produto.md).
