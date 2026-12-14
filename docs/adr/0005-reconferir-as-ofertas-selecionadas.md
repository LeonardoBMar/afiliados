# Reconferir as condições escolhidas para a torre inteira

O Modo Guiado exibe o menor total disponível e o total com as lojas escolhidas pela pessoa. Para aplicar a reconferência dos [ADRs 0003](0003-separar-revisao-tecnica-e-ofertas.md) e [0004](0004-frontend-first-com-contratos-tipados.md), o servidor verifica a elegibilidade da torre, todas as ofertas selecionadas e o total confirmado dessas escolhas. Essa distinção permite atualizar uma referência de preço sem desfazer uma escolha válida.

## Consequências

- Se uma nova oferta não selecionada reduzir o menor total de R$ 4.420,00 para R$ 4.400,00 e a seleção confirmada de R$ 4.530,00 permanecer válida e inalterada, atualizar a referência e permitir a saída.
- Se o preço de uma oferta selecionada cair ou subir, interromper a saída mesmo que outra peça compense a diferença. Mudança de loja, destino, vínculo de afiliado ou revisão também exige nova escolha.
- Se o menor total da própria torre ultrapassar o teto, reavaliar as candidatas, inclusive quando a pessoa havia aceitado pagar mais por uma loja específica.
