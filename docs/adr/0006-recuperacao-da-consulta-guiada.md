# Recuperação da consulta guiada

Consultas do [Modo Guiado](../modo-guiado.md#espera-e-recuperação-de-erros) podem demorar mais do que a pessoa deseja esperar. Uma confirmação com novas respostas precisa avançar mesmo quando a leitura anterior ainda está em andamento. Durante o Marco A, usamos um Route Handler de desenvolvimento para permitir que o navegador interrompa a espera sem enfileirar a nova consulta atrás da anterior.

## Consequências

- A demonstração envia as respostas por POST a `/api/modo-guiado/consulta`. O identificador opaco da tentativa fica fora da URL. O servidor valida os dados e deduplica as solicitações. Os identificadores da demonstração não concedem acesso a dados privados.
- Uma leitura transitória pode ser repetida uma vez dentro dos dez segundos originais. A recuperação manual de uma falha técnica reaproveita a identificação e as respostas confirmadas. Uma nova consulta após um resultado comercial recebe outra identificação.
- Interromper a espera no navegador não garante o cancelamento do processamento no servidor. A interface deve ignorar respostas atrasadas, inclusive erros, sem alterar o painel atual ou mover o foco.
- O arquivo `route.dev.ts` é reconhecido apenas no servidor de desenvolvimento. O build público deve responder 404 à consulta. A persistência entre visitas e as métricas têm entregas próprias.

## Histórico da aba

Cada envio confirmado cria uma entrada com jogo, prioridade e orçamento na URL. A chave da entrada da Navigation API identifica a consulta mesmo quando o App Router substitui o estado. Sem essa API, usamos o identificador opaco em `history.state`. Se o navegador perder a chave, só preenchemos o formulário, como ao abrir o link em outra aba.

Guardamos a tentativa, referências das ofertas escolhidas, confirmação e posição em `sessionStorage` sob o prefixo `kurotech:guided:v1:`. Se o armazenamento falhar, a memória da página ainda serve à navegação. A validade de 24 horas conta desde o envio e a restauração não a renova. O tema e Minha Build ficam fora desse ciclo.

O servidor conserva o primeiro desfecho da tentativa e a tela consulta as condições atuais. Uma recomendação restaurada passa pela reconferência do [ADR 0005](0005-reconferir-as-ofertas-selecionadas.md) antes de liberar ações. A recuperação não abre uma loja nem confirma mudanças pendentes.

## Verificação em desenvolvimento

Em `/modo-guiado`, selecione um jogo, uma prioridade e um teto e confirme a consulta. O parâmetro `guiadoCenario` permite exercitar a recuperação com os seguintes valores.

| Cenário                | Comportamento                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `demora`               | A primeira leitura leva quatro segundos e exibe o aviso de demora.                   |
| `timeout`              | A espera inicial atinge dez segundos. A recuperação manual pode concluir a consulta. |
| `falha-transitoria`    | A repetição automática resolve a primeira falha.                                     |
| `recuperacao-manual`   | A leitura inicial e a repetição falham. “Tentar novamente” recupera a tentativa.     |
| `servico-indisponivel` | A falha persiste mesmo após a recuperação manual.                                    |
| `failure`              | A consulta falha por dados inválidos e oferece atualização manual.                   |

Para testar a falta de conexão, ative o modo offline do navegador após carregar a página. Reconecte antes de tentar novamente. As janelas de 24 horas são simuladas em memória, sujeitas aos limites de capacidade e ao reinício do servidor local.
