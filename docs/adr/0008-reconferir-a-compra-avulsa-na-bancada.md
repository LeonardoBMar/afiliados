# Reconferir a compra avulsa na Bancada

Uma pessoa pode usar a [Bancada](../bancada.md) para comprar só uma peça de um PC incompleto ou reaproveitar as demais. Na saída pela Bancada, o servidor reconfere a oferta escolhida para o modelo e a quantidade exatos, independentemente da disponibilidade das outras peças. A saída vinculada à recomendação do Guiado continua exigindo a composição inteira e as escolhas confirmadas conforme o [ADR 0005](0005-reconferir-as-ofertas-selecionadas.md).

## Consequências

- A jornada que inicia a compra determina o alcance da conferência. A origem da montagem do [ADR 0007](0007-montagem-compartilhada-e-edicao-na-bancada.md) permanece como referência.
- Exigir confirmação se o item conflitar com a montagem atual. Interromper a saída se a oferta mudar, vencer, ficar indisponível ou a conferência falhar. Mostrar as novas condições e exigir nova escolha e reconferência antes de encaminhar. Preservar os demais itens.
- Compartilhar as regras de validade, vínculo de afiliado e destino da oferta. Comprar uma peça na Bancada não comprova a adequação do conjunto nem conta como saída da tentativa do Guiado.
