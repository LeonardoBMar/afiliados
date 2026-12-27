# Reconferir as condições escolhidas para a torre inteira

O Modo Guiado exibe o menor total disponível e o total com as lojas escolhidas pela pessoa. Para aplicar a reconferência dos [ADRs 0003](0003-separar-revisao-tecnica-e-ofertas.md) e [0004](0004-frontend-first-com-contratos-tipados.md), o servidor verifica a elegibilidade da torre, todas as ofertas selecionadas e o total confirmado dessas escolhas. Essa distinção permite atualizar uma referência de preço sem desfazer uma escolha válida.

## Consequências

- Se uma nova oferta não selecionada reduzir o menor total de R$ 4.420,00 para R$ 4.400,00 e a seleção confirmada de R$ 4.530,00 permanecer válida e inalterada, atualizar a referência e permitir a saída.
- Se o preço de uma oferta selecionada cair ou subir, interromper a saída mesmo que outra peça compense a diferença. Mudança de loja, destino, vínculo de afiliado ou revisão também exige nova escolha.
- Se o menor total da própria torre ultrapassar o teto, reavaliar as candidatas, inclusive quando a pessoa havia aceitado pagar mais por uma loja específica.

## Demonstração em desenvolvimento

Use `/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500` com um dos valores de `guiadoCenario` abaixo. Abra a comparação e acione a oferta do SSD.

| Cenário                                                                           | Resultado esperado                                                               |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `price-increases-on-exit`, `price-decreases-on-exit`                              | O preço da memória mudou. Revisar o total e confirmar antes de tentar novamente. |
| `same-price-new-store`, `destination-changes-on-exit`, `affiliate-status-changes` | Interromper mesmo sem mudança de total.                                          |
| `offer-renewed-on-exit`, `cheaper-unselected-offer`                               | Atualizar horário ou mínimo sem trocar a seleção.                                |
| `stock-lost-on-exit`, `promotion-ends-on-exit`                                    | Bloquear a saída quando a memória esgota ou a promoção termina.                  |
| `offer-before-expiry-on-exit`, `offer-expires-on-exit`                            | Permitir um milissegundo antes do limite. Às 24 horas, faltam R$ 30.             |
| `configuration-withdrawn`, `all-configurations-withdrawn`                         | Revisar a torre substituta ou informar indisponibilidade.                        |
| `reconfirmation-failure`                                                          | Preservar a seleção como referência e permitir nova conferência.                 |

O POST de desenvolvimento em `/api/modo-guiado/reconferencia` compara a seleção com uma referência temporária do servidor. Reiniciar o processo ou esgotar a capacidade pode invalidar essa referência. Os endereços comerciais ficam no servidor. Somente uma aprovação permite abrir `/modo-guiado/saida` em nova aba, sem parâmetros ou referência à página de origem.

A tentativa mantém o último desfecho com seu motivo em `lastExit`. Uma falha de abertura produz `failed` e uma mudança comercial produz `blocked`. “Conferir novamente” após uma falha apenas verifica as condições (`verified`). Para abrir a aba, acione a oferta novamente. Só `opened` marca `hasOpened` na tentativa, e falhas posteriores preservam essa marca. A agregação de eventos e a deduplicação das métricas pertencem a MG14.
