# Reauditoria das convenções de código

## Escopo e método

A avaliação recebida atribuiu 6,8 à base, com 9,0 na arquitetura e 6,2 na implementação. Repetimos as nove dimensões, examinando a sintaxe de todos os arquivos de produção e desenvolvimento em `src/` com TypeScript e ESLint e revisando os casos que exigiam contexto. Incluímos TS, TSX e MTS. Testes ficam fora das contagens, mas entram nas verificações do projeto.

A revisão `92943f7` reproduz os 229 arquivos e as contagens de useState, useEffect, useRef, imports de tipos em linha e chamadas HTTP do relatório. A auditoria recebida não informa o SHA. Usamos também `dd2461c`, com 238 arquivos após BUS05 e BUS06, para isolar o efeito desta refatoração. A versão final tem 252 arquivos. Extraímos contratos, hooks e responsabilidades comuns.

As notas originais são qualitativas. O documento não fornece pesos nem critérios que convertam uma ocorrência em desconto de pontos. Mantemos as notas como referência histórica e avaliamos cada dimensão com evidência verificável. Uma mesma linha pode produzir vários diagnósticos. Os totais medem ocorrências das regras atuais aplicadas às três árvores.

| Revisão                       | Arquivos | Diagnósticos ESLint | Diagnósticos de módulos |
| ----------------------------- | -------: | ------------------: | ----------------------: |
| Antes de BUS05 · `92943f7`    |      229 |                 906 |                      52 |
| Após BUS06 · `dd2461c`        |      238 |                 989 |                      57 |
| Após padronização · `6842f10` |      252 |                   0 |                       0 |

## Resultado por dimensão

Os números abaixo comparam a base imediata de 238 arquivos com o resultado, para evitar atribuir à refatoração diferenças geradas pelos tickets da Busca.

| Dimensão e nota original          | Evidência de evolução                                                                                                                                                                                                                                                     | Critério de revisão que permanece                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hooks React · 7,0                 | 7 tipos redundantes em refs e 2 exports de hooks fora do padrão caíram para zero. Módulos cliente passaram de 42 a 70. A verificação inclui interação em JSX e chamadas de hooks locais. `useSaveOffers` separa a notificação de salvamento com `useEffectEvent`.         | Manter as fronteiras cliente estreitas e exigir medição para memoização. Nenhum uso de `useMemo` ou `useCallback`.                                                                                                                                             |
| Estado e efeitos · 6,5            | O único setter divergente foi corrigido. Dois usos de `useReducer`, oito de `useSyncExternalStore`. O Guiado lê transições síncronas por referência. A atualização de métricas distingue espera, erro e sucesso.                                                          | Conferir cancelamento, respostas fora de ordem, restauração, histórico e duração do aviso ao mudar de portal.                                                                                                                                                  |
| Estrutura dos componentes · 7,2   | Ordem de funções em TSX e fronteiras de servidor entraram na verificação de módulos. `OfferParties` saiu do catálogo. A arquitetura recusa JSX no catálogo inclusive sem imports.                                                                                         | Validar ordem de inicialização, limites de contexto e responsabilidade de cada extração.                                                                                                                                                                       |
| Funções, eventos e props · 6,3    | 20 arrows nomeadas de módulo, 30 locais, 29 métodos retornados como arrows, 66 contratos inline fora da regra e 2 contratos derivados de hooks passaram a zero. 3 leituras de valor pelo alvo incorreto foram ajustadas.                                                  | Usar a origem do evento em delegação e o controle atual para ler seu próprio valor. Compartilhar tipos só quando os contratos coincidirem.                                                                                                                     |
| JSX · 7,1                         | 16 ternários aninhados, 13 atributos de decoração abreviados, 5 spreads de literais e 3 condições diretas de tamanho passaram a zero. Três variações de atributos de presença e uma de movimento foram unificadas. A contagem da Busca preserva vazio, singular e plural. | Conferir comportamento com teclado, foco, retorno por fragmento, movimento reduzido e nos dois temas.                                                                                                                                                          |
| Assíncrono e erros · 6,4          | 7 chamadas de `fetch` passaram a uma em `src/lib/http.ts`. O transporte combina prazo, cancelamento e no-store. Métricas devolvem estado de domínio e o handler converte para HTTP. O Radar trata entrada inválida antes da DAL.                                          | Os 36 blocos catch sem variável permanecem. Eles recuperam, retornam um estado ou documentam a degradação. Capturar a causa quando a classificação depender dela. O script inline de tema, fora do AST de TypeScript, define o tema escuro se o cookie falhar. |
| Formulários e validação · 6,8     | A Minha Build valida a quantidade controlada sem reler o formulário. A Busca usa FormData para serializar o GET. Orçamentos compartilham leitura, diagnóstico e formatação. `safeParse` passou de 51 a 63 chamadas.                                                       | Revisar entrada recuperável versus invariantes. A contagem de métodos por nome não identifica a biblioteca nem demonstra validade do dado.                                                                                                                     |
| TypeScript, nomes e imports · 6,9 | 188 especificadores de tipo em linha, 2 asserções não nulas, 30 constantes fora da convenção, 89 caminhos relativos saindo de features e 9 aliases internos divergentes passaram a zero. Cinco retornos públicos de fronteira receberam tipos.                            | Manter imports de efeito colateral na sequência correta e os dois aliases de produção do Turbopack.                                                                                                                                                            |
| Dados e reutilização · 7,4        | Quatro telas usam `SkipLink`. Três superfícies usam `cycleDialogFocus` e duas compartilham o fechamento pelo fundo. Radar e conteúdo editorial usam `focusAndScroll`. A Busca reutiliza `formatBrlBudget`.                                                                | A prévia, a gaveta, os filtros em tela cheia e o orçamento têm mecanismos de fechamento distintos. Compartilhar apenas o comportamento comum.                                                                                                                  |

## Como reproduzir

Na raiz da revisão auditada, com as dependências instaladas pelo lockfile, rode `npm run conventions:check` para a árvore atual. Para repetir a comparação, extraia só o código das revisões anteriores fora do repositório. Assim o Vitest não coleta uma segunda cópia dos testes. O exemplo a seguir usa PowerShell.

```powershell
foreach ($revision in @("92943f7", "dd2461c")) {
  $directory = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
  New-Item -ItemType Directory -Path $directory | Out-Null
  git archive -o "$directory/src.tar" $revision src
  tar -xf "$directory/src.tar" -C $directory
  node scripts/compare-conventions.mjs $directory
}
```

O [comparador](../scripts/compare-conventions.mjs) usa os mesmos caminhos lógicos e a configuração ESLint da revisão atual nas duas árvores. O campo `modules` soma os diagnósticos de [política de módulos](../scripts/audit-conventions.mjs). As contagens de `lint` agrupam diagnósticos da regra local pela mensagem e os demais pelo identificador. Não some essas medidas para estimar bugs. A política do catálogo, ciclos e outras dependências são avaliados separadamente por `npm run architecture:check`.

## Revisão e limites

- Em Standards, a revisão independente identificou detalhes de fronteira HTTP, sintaxe de métodos, nomenclatura de callbacks, chaves e condições de JSX. A segunda leitura apontou outra condição numérica que virou teste de regressão. O lint ampliado encontrou mais dois usos. Foram compartilhados também o prazo HTTP e o contrato dos controles da vitrine.
- Em Spec, a revisão encontrou props dependentes da assinatura de hooks, uma diretiva cliente ausente, tratamento inadequado de entrada inválida do Radar e uma asserção que podia aceitar falha pelo motivo errado. A revisão dos quatro ajustes passou nos 36 testes focados.
- O QA independente exercitou teclado, navegação, Minha Build, Busca e Modo Guiado no Chrome. Testou os dois temas e larguras de tela distintas. Não houve nova execução de leitor de tela ou compra real. As verificações visuais por amostragem não cobrem todas as combinações. Mudanças posteriores de contrato, atributos e contagem foram cobertas por testes automatizados.
- Para preservar o histórico via fragmento, o rodapé compacto faz navegação de documento. O build público depende dos aliases de substituição de demonstrações. O teste de retorno à Busca localiza o link acessível, pois uma transição pode manter uma cópia de texto oculta no DOM.
- O [guia](code-conventions.md), [AGENTS.md](../AGENTS.md) e o [modelo de PR](../.github/pull_request_template.md) exigem revisão de equivalência. O [CI](../.github/workflows/ci.yml) falha em violações detectadas. A configuração de proteção da branch no GitHub é externa ao repositório.
- A análise sintática reconhece formas específicas. Por exemplo, a guarda numérica cobre `.length` direto no JSX. A regra de APIs inspeciona construções diretas de Response. Indireções, aliases não reconhecidos, scripts em strings, semântica de erros, duplicação conceitual e regressões de experiência exigem testes ou leitura humana. Zero diagnósticos não certifica uma nota universal de 10/10.

## Evidências locais em 6842f10

- `npm run check` isolado passou em tipos, lint, formatação, arquitetura, convenções e 1.218 testes Vitest em 95 arquivos, incluindo 38 casos de convenções.
- Build de produção com lint sem avisos, design, arquitetura, versões e segurança. O canário examinou 200 artefatos públicos e HTML/RSC sem detectar os segredos de teste.
- Playwright com três workers passou em 40 de 40 cenários públicos e 161 de 161 em desenvolvimento. O Next em desenvolvimento avisou sobre possíveis imagens LCP da vitrine. A identificação de LCP real em campo continua fora desta medição.
- Os dois testes dedicados de moeda e as três medições de catálogo passaram. Comparação local em sequência com Node 24.20.0 no Windows, Ryzen 7 5700X, 20 aquecimentos e 100 execuções por amostra. P95 em milissegundos na última tentativa do script, sem erros.

| Consulta simulada  |  BUS06 | Padronização |
| ------------------ | -----: | -----------: |
| Leitura integral   |  8,339 |        8,698 |
| Leitura por perfil |  0,705 |        0,459 |
| Sugestões          | 16,022 |       15,935 |
| Busca filtrada     | 11,264 |       10,026 |

As metas de sugestões e busca são 300 e 600 ms. A busca ficou acima da referência histórica fixa de 8,595 ms nas duas árvores. O custo da leitura integral variou em 0,359 ms. A amostra local não demonstra ganho ou regressão significativa em produção.

Execute o canário e o Vitest em sequência. A execução simultânea coletou arquivos do diretório temporário do canário e falhou ao resolver imports na cópia. O CI já separa essas etapas. Não foram adicionadas exclusões de testes.
