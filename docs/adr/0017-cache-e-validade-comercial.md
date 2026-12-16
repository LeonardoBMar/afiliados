# Separar a duração do cache da validade comercial

A revalidação em segundo plano pode entregar uma leitura anterior quando o preço já expirou ou o vendedor foi suspenso. Aplicar o [prazo comercial](0012-renovar-ofertas-por-observacao-comercial.md) sobre a observação original, manter leituras comerciais dinâmicas inicialmente e reconferir no servidor antes de cada saída preservam a decisão da pessoa.

## Consequências

- Usar cache explícito e tags para dados técnicos e editoriais reutilizáveis. Uma página aberta retira condições vencidas no limite e reavalia ao retomar a aba. Falha de reconferência impede a saída.
- Bloquear na origem condições suspensas, invalidar as leituras afetadas e preservar o escopo de [peças no Guiado](0005-reconferir-as-ofertas-selecionadas.md), [item na Bancada](0008-reconferir-a-compra-avulsa-na-bancada.md) e [computador inteiro](0011-reconferir-o-pc-montado-como-produto.md).
- Manter autorização e respostas privadas fora do cache compartilhado. A [política de leitura](../architecture.md) diferencia atualização editorial, publicação imediata e verificação comercial.
