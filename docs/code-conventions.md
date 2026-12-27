# Convenções de código

Este contrato vale para as features, rotas, componentes, biblioteca, servidor e simulações. O produto e os exemplos visíveis usam pt-BR. Nomes no código usam inglês. Consulte também [AGENTS.md](../AGENTS.md).

## Avaliação da padronização

Na [especificação #184](https://github.com/LeonardoBMar/afiliados/issues/184), avalie cada linha separadamente. Atribua dois pontos por critério comprovado e zero quando houver falha. Registre como pendente quando faltar evidência e não feche a nota. As notas antigas são qualitativas e não podem ser recalculadas por esta rubrica.

1. A decisão por cenário está no guia com exemplos e limites.
2. Todos os consumidores inventariados seguem a decisão ou têm diferença técnica demonstrada.
3. O que é objetivo tem fiscalização no CI, com exemplo válido, inválido e falso positivo plausível. Para o restante, há verificação explícita na revisão.
4. Evidências reproduzíveis no SHA avaliado comprovam comportamento e ausência de regressão nos cenários da linha.
5. A revisão independente confirma o contrato e a simplicidade. Fragmentação por contagem, indireção sem benefício, generalização especulativa, falso positivo que induz pior código ou divergência injustificada impedem a aprovação e a nota máxima.

| Dimensão                   | O que conferir                                                                |
| -------------------------- | ----------------------------------------------------------------------------- |
| Hooks                      | Local do contrato, contexto com guarda, inicialização e ciclo de vida de refs |
| Estados e efeitos          | Transições, dependências, foco, desmontagem e concorrência                    |
| Organização de componentes | Responsabilidades, ordem e contratos públicos                                 |
| Funções, handlers e props  | Assinaturas, eventos, complexidade e tipos de props                           |
| JSX e composição           | Semântica, teclado, diálogos, atributos e estados                             |
| Assincronia e erros        | Transporte, cancelamento, falhas e recuperação                                |
| Formulários                | Envio, validação em reais, foco e anúncios                                    |
| TypeScript e imports       | Inferência, retornos, tipos separados, caminhos e isolamento                  |
| Dados e reutilização       | Fontes canônicas, reconferência e duplicação de decisões                      |

### Linha de base de PAD01

O mesmo filtro de aplicação de `scripts/audit-conventions.mjs` em `src/` encontrou 309 arquivos em `0a7869e` e 310 em `5734641`. A auditoria antiga registrava zero violações na segunda árvore. Antes da migração, ambas tinham 7 botões sem tipo, 6 imports de tipos repetidos, 8 funções públicas de módulos privados sem retorno declarado, 3 declarações múltiplas e 2 construtores de array vazio. Na segunda árvore também havia 3 aliases internos, 1 ref com união redundante e 1 efeito sem lista de dependências. Este último requer avaliação do comportamento.

## Decisões verificáveis de PAD01

Use a implementação mais simples que respeite o contrato. A revisão bloqueia divisões por contagem, encaminhamentos sem responsabilidade e generalizações sem consumidor. Ao encontrar um falso positivo, reproduza o caso, corrija a regra e teste que a violação real continua bloqueada. Preserve os limites e as proteções de segurança. Não suprima diagnósticos.

| ID e escopo                              | Correto                                                                  | Incorreto                                               | Verificação e limites                                                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PAD01.1 · Funções em `src/` e `scripts/` | Retornar diretamente `{ name: item?.name ?? "" }`                        | Extrair `readName(item)` apenas para reduzir a contagem | `kuro/complexity` e revisão da necessidade da extração                                                                                                                                                           |
| PAD01.2 · Botões HTML                    | `<button type="submit">` no envio e `<button type="button">` em comandos | `<button>` ou `type={undefined}`                        | `kuro/conventions` exige o atributo. Conferir o valor dinâmico, a finalidade e o envio pelo teclado na revisão. Reservar `reset` ao reset nativo                                                                 |
| PAD01.3 · Imports de aplicação           | `import type { A, B } from "./types"`                                    | Dois imports de tipo do mesmo caminho                   | `no-duplicate-imports` permite separar tipos e valores. Preservar efeitos colaterais e aliases de produção                                                                                                       |
| PAD01.4 · Caminhos internos              | Em `src/lib/a.ts`, usar `./b`                                            | Nesse arquivo, usar `@/lib/b`                           | `kuro/conventions` exige caminho relativo na própria feature, em `lib` e dentro de cada pasta de componentes, como `components/games`                                                                            |
| PAD01.5 · Variáveis e arrays             | Uma declaração por variável e `const items: Item[] = []`                 | `let a = 0, b = 0` ou `Array<Item>()` com ou sem `new`  | `one-var` e `kuro/conventions`. Desestruturação e construção com tamanho explícito têm semântica própria                                                                                                         |
| PAD01.6 · Refs                           | `useRef<Scope>(undefined)`                                               | `useRef<Scope \| undefined>(undefined)`                 | `kuro/conventions` detecta a união explícita com o próprio inicializador nulo ou indefinido. Preservar estados distintos                                                                                         |
| PAD01.7 · Funções públicas de servidor   | `export function read(): Result`                                         | `export function read()` com retorno implícito          | `kuro/conventions` verifica declarações em `dal.ts`, `actions.ts` e `*.server.ts`. Usar o contrato existente e inferir os parâmetros internos por contexto                                                       |
| PAD01.8 · Hooks de contexto              | Ler com `useContext`, validar a presença e devolver o mesmo valor        | Colocar um efeito de rede no leitor de contexto         | `kuro/conventions` reconhece o retorno direto ou a variável inicial com guardas. Conferir a finalidade das guardas na revisão                                                                                    |
| PAD01.9 · Transporte                     | Usar `requestJson` para JSON com schema                                  | Invocar `window.fetch` fora de `src/lib/http.ts`        | `kuro/conventions` reconhece chamadas diretas e globais conhecidas. Um método local `cache.fetch` não indica rede por si só. Conferir aliases e implementações indiretas na revisão                              |
| PAD01.10 · Efeitos                       | Reavaliar o foco quando uma atualização puder remover o alvo             | Adicionar `[]` para silenciar um sinal                  | `conventions:check` lista chamadas diretas de `useEffect` e `useLayoutEffect`, inclusive com `React.`, sem lista ou com `undefined`. Revisar aliases, dependências e necessidade de execução a cada renderização |

### Contagem de complexidade

O limite é 10. Quando uma função tem apenas parâmetros simples (identificadores, inclusive opcionais) e devolve diretamente um objeto de campos simples, cada leitura `item?.campo ?? literal` conta uma vez. Seis campos custam 7 com o caminho inicial. O objeto também pode conter identificadores e literais. Anotações de tipo no objeto como `as const` e `satisfies` preservam a contagem. Uma chamada de recuperação, chave calculada, condição adicional ou outra instrução mantém a contagem normal do ESLint. Profundidade, parâmetros e tamanho continuam independentes.

A regra delega ao contador nativo por `eslint/use-at-your-own-risk`, uma API interna sujeita a mudanças. Ao atualizar ESLint, valide os testes com a configuração real em [eslint-config.test.mjs](../scripts/eslint-config.test.mjs). [conventions.test.mjs](../scripts/conventions.test.mjs) cobre padrões locais e sinais de revisão. [O teste do painel](../src/features/build/build-panel-surface.test.tsx) cobre a preservação e a recuperação do foco. Em `usePanelFocus`, uma lista vazia limitaria a verificação à montagem.

## Organização

1. Em TSX, ordene diretiva, imports, contratos e constantes, funções públicas, componentes privados e auxiliares. Mantenha a ordem de inicialização de constantes. Dê um nome ao tipo de props de cada componente público e dos privados com três ou mais campos. Prefira `NomeProps`. Compartilhe o tipo quando o contrato é o mesmo. Use tipos do App Router nas rotas geradas e contratos locais para arquivos de desenvolvimento que a geração exclui.
2. Declare funções nomeadas com `function nome()`. Não atribua uma expressão de função a uma variável para definir uma função nomeada. Use arrows como callbacks anônimos. Retorne métodos de objetos com sintaxe de método ou referência à função existente. Prefira verbos da jornada, como `confirm`. Use `onConfirm` na API do componente. Use `event.currentTarget` para o controle e `event.target` para identificar a origem em delegação, foco ou backdrop.
3. Use `type`, uniões literais, `as const` e inferência. Declare retornos públicos em DAL, ações e `*.server.ts`. Tipos React são imports nomeados. Reserve default export aos arquivos convencionais do App Router. Sem barrels, enums, asserções não nulas ou `any`. Use camelCase para valores, PascalCase para componentes, tipos e classes, nomes de arquivo em kebab-case, template literals para interpolar e `10_000` para inteiros decimais com cinco ou mais algarismos.
4. Ordene por pacote, alias, relativo e tipo. Ordene pelo caminho dentro do grupo e pelos membros do import. Preserve a sequência de imports de efeito colateral, incluindo CSS e `server-only`. Use caminho relativo dentro da feature, alias ao sair. Use sempre `@/app/build-development-provider` e `@/features/radar/radar-demo-link`. O Turbopack substitui esses dois aliases em produção para isolar as demonstrações.
5. Use `//` para explicar uma decisão local ou uma recuperação de falha. Reserve JSDoc a contratos públicos cujo uso exija conhecer garantias ou restrições ausentes na assinatura, como prazo, validação e erros do transporte HTTP.

```tsx
// Incorreto
import { type Props } from "../outra-feature/view";
const Card = (props: Props) => <span {...{ title: props.title }} />;

// Correto
type CardProps = { title: string };
export function Card({ title }: CardProps) {
  return <span title={title}>{title}</span>;
}
```

## Hooks, estado e efeitos

- Marque com `"use client"` o módulo que chama APIs de cliente ou hooks de cliente e o que conecta callbacks de interação no JSX. Preserve páginas e contêineres no servidor. Mova hooks públicos e processos assíncronos reutilizáveis para `use-*.ts`. Hooks privados de uma única superfície podem ficar com ela. Um hook que apenas lê contexto fica com o contexto, cujo nome termina em `Context`. Não adicione memoização sem evidência de custo.
- Para estado independente use `[value, setValue]`. Para cálculo ou alocação inicial use `useState(() => createStore())`. Use `useRef<T>(null)` para um elemento ou referência mutável sem render. Estado externo observável usa `useSyncExternalStore`. Se várias ações alteram campos relacionados, use reducer puro. Um único snapshot com transições simples pode usar atualização funcional. O Guiado aplica seu reducer de consulta em ref para ler o estado entre eventos no mesmo ciclo.
- Calcule derivados no render. Reinicie uma edição ao mudar sua identidade com `key`. O aviso de desfazer acompanha o portal durante render para preservar o tempo restante. Não copie props para estado por efeito. Modele resultados por `status`, comandos por `type` e variantes de entidade por `kind`. Preserve discriminadores de contratos persistidos. Modele espera, erro e sucesso explicitamente. Na borda legada da vitrine, `undefined` representa o esqueleto e `null` representa falha de leitura.
- Use efeito síncrono com limpeza. Dentro dele, declare `async function load()`, execute `void load()` e cancele no cleanup. Confira o sinal antes de publicar. A recuperação de oferta agenda o início numa microtarefa para evitar duplicação na remontagem. Use `useEffectEvent` para um callback de efeito cuja identidade não é um gatilho. Reserve `useLayoutEffect` para medidas, foco ou persistência necessária antes da pintura. Use um sinal de cancelamento comum para vários listeners. Um listener isolado pode remover a própria referência.
- Server Actions sem cancelamento usam transição. A importação cancelável do Guiado usa trava síncrona e estado pendente local. Envolver a espera pela Web Lock em uma transição também retém a navegação que deve cancelar a operação. Confira a origem dentro da trava e antes de navegar. Em chamadas HTTP canceláveis use AbortController, cancele a anterior e descarte respostas obsoletas. Use uma trava síncrona quando dois eventos no mesmo ciclo puderem confirmar duas vezes. Preserve ordenação e idempotência da fila de métricas.

```tsx
// Incorreto
const [items, update] = useState(new Map());
useEffect(async () => save(items), [items, save]);

// Correto, quando save é uma notificação do efeito
const [items, setItems] = useState(() => new Map<string, number>());
const persist = useEffectEvent(save);
useEffect(() => {
  persist(items);
}, [items]);
```

### Foco e operações pendentes (PAD02)

- Para um aviso recém-montado de Busca ou Produto, use `ref={focusNotice}` e mantenha o mesmo callback entre renderizações. Evite `ref={(node) => focusNotice(node)}`, que pode roubar o foco ao atualizar o texto. Use limpeza da ref quando a remoção do próprio controle exigir devolução de foco, como ao retirar “Cancelar conferência”. Conserve o alinhamento específico do Guiado quando o alvo de rolagem ou a posição forem diferentes.
- Quando a interação depende de uma transição, use o acionador real e a ação compartilhada, como `show(event.currentTarget)`. Evite disparar `click()` em outro componente. Reserve o efeito de layout para abrir o diálogo antes do foco inicial. Ao fechar, respeite um novo foco válido. Em navegação por fragmento, reutilize `FragmentFocus`.
- Em seleção persistida, confira a validade dentro da trava antes de gravar. Invalide a espera na desmontagem, no cancelamento e na expiração. Registre a confirmação e o desfazer na gravação. Só a sessão ativa pode concluir o retorno depois de atualizar os preços. Uma leitura tardia não autoriza outra gravação. Bloqueie apenas as posições que dependem da leitura para detectar uma troca.
- A revisão confere a ordem dos eventos. Exercite Strict Mode e a resposta retida em `selection-review.test.tsx`, além de duas abas, cancelamento, foco e reordenação nos testes de jornada e de comparação. O lint não demonstra que um resultado continua válido.

## Interface e formulários

- Use retorno antecipado para a raiz, condições explícitas para números e ternário simples para duas alternativas. Extraia condições compostas. Use `aria-hidden="true"` em decoração, `data-flag` para presença fixa, `data-flag={condition || undefined}` para presença condicional com expressão booleana, `data-state={value}` para estado e `motion-safe:` para movimento. Passe props nomeadas. Espalhe apenas contratos agrupados como atributos nativos ou controles de diálogo.
- Rotas internas sem fragmento usam Link. Em destinos mistos consulte `isInternalRoute`. Fragmentos e destinos externos usam âncoras. Os filtros de busca usam âncoras para oferecer GET sem JavaScript e interceptar o rascunho ou a transição da lista. O rodapé compacto também usa navegação de documento para que Voltar restaure a seção de origem mesmo quando ela foi aberta por fragmento. Na Busca, os cartões e a comparação usam navegação de documento ao abrir o detalhe de produto ou a prévia de configuração. A restauração de posição e foco depende de `pageshow` e do tipo de navegação `back_forward`. Preserve o texto e a preferência da pessoa.
- Na [troca de variante](../src/features/product/variants.tsx), mantenha `Link` entre rotas de modelos, inclusive com o fragmento `#variante-…`. A troca precisa continuar no App Router para que uma nova escolha possa substituir a transição pendente. O fragmento identifica o controle na ficha de destino. Use `scroll={false}` para que só `FragmentFocus` posicione o controle quando o foco anterior já não estiver visível. Os [testes de produto](../e2e-dev/produto.e2e.ts) verificam resposta atrasada, foco, Tab e histórico. Para saltos dentro da mesma página, mantenha a âncora.
- Use SkipLink e as funções de foco de `src/lib/focus.ts`. Siga PAD04 para diálogos. Para o foco na montagem e nas transições, siga os critérios de PAD02. Reserve flushSync para foco no mesmo evento. Use disabled para bloqueio nativo e aria-disabled quando a ação precisa reter foco, com guarda no handler.
- Se o valor está controlado, valide esse estado. Use FormData para campos nativos ou para serializar o formulário GET completo, incluindo campos ocultos e repetidos. Use noValidate quando a aplicação substituir toda a validação do navegador. A quantidade inteira conserva min, step e required. Mostre o erro junto ao campo e associe a descrição ao controle. Para orçamentos e limites de preço, siga PAD03.

```tsx
// Incorreto
{
  offers.length && <Icon aria-hidden />;
}
// Correto
{
  offers.length > 0 && <Icon aria-hidden="true" />;
}
```

### Diálogos (PAD04)

Abra com `showModal()` e use o evento nativo de fechamento para concluir a transição. O navegador mantém o restante da página inerte e `html:has(dialog:modal)` bloqueia a rolagem do fundo até sair a última camada. Preserve a rolagem interna. Use `cycleDialogFocus` nos extremos e Tab nativo entre os controles. No orçamento os extremos são conhecidos e usam `cycleFocusEdges` apenas em modo modal.

Associe o título visível com `aria-labelledby` e um ID único. Inclua o contexto necessário no nome, como “Ofertas para” antes do modelo. Uma galeria sem título textual usa `aria-label`. Confira o nome calculado na página aberta, pois um atributo isolado não comprova a presença do título.

- Com histórico, grave uma entrada por abertura com `pushDialogEntry`. Escape e o botão pedem `requestDialogClose`. Só volte se a entrada ainda pertencer ao diálogo. Aguarde o evento de navegação antes de liberar o foco. Pedidos repetidos durante a volta não têm efeito. Se o histórico estiver indisponível ou tiver sido substituído, feche localmente. Avançar não recria a camada.
- Use `useSearchDialog` para Busca, Filtros, Comparação e Ofertas. O listener de navegação existe só enquanto o diálogo está aberto. Para invalidar respostas, use `useSearchDialog(afterClose)`. Evite `<dialog {...dialog} onClose={outroHandler}>`, que sobrescreve a restauração original. Ao aplicar filtros sem mudar a URL, use o mesmo callback de uso único para focar os resultados.
- Sem entrada própria, Voltar e Avançar pertencem à página. Respeite a restauração nativa. Se ela falhar, use `restoreDialogTrigger` para localizar o controle equivalente sem retirar o foco de outro destino válido. Ao fechar pelo fundo, use `closedby="any"` com `useDialogBackdrop` para navegadores sem suporte.

| Diálogo                         | Fechamento e foco                                                                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu · NavigationDrawer         | Escape, fundo, botão ou destino. Na passagem para desktop a marca substitui o botão oculto. Abrir Minha Build encerra o menu primeiro.                                                                                        |
| Prévia · HeaderBuildPreview     | Escape e formulário nativo. A prévia do catálogo de desenvolvimento não abre o painel real. Restaura o botão equivalente.                                                                                                     |
| Orçamento · CustomBudget        | Modal no celular e `show()` no desktop para permitir trocar de teto. Aplicar, Cancelar ou Escape devolvem foco a Personalizar. Navegação descarta o rascunho.                                                                 |
| Galeria · ZoomDialog            | Escape, Fechar e fundo. Setas navegam pelas imagens. Sem a última imagem, o foco volta à região Galeria.                                                                                                                      |
| Minha Build · BuildPanelSurface | Botão, Escape, fundo e Voltar. Captura apenas o retorno à origem do painel para preservar a edição do Guiado e a comparação inferior. O efeito de foco avalia cada render porque a atualização pode remover o controle ativo. |
| Seleção · ReviewDialog          | Abre na montagem antes da pintura e fecha ao desmontar. Cancelar ou Escape preservam a montagem e devolvem o foco à escolha. Bloqueie o cancelamento durante a confirmação. O fundo não decide uma troca.                     |
| Busca global · GlobalSearch     | Campo em foco ao abrir. Botão, Escape e Voltar. O cabeçalho substitui o botão da Home se ele desaparecer.                                                                                                                     |
| Filtros · MobileFilters         | Fechar, Cancelar, Escape ou Voltar descartam alterações. Aplicar leva aos resultados. Se a tela passar para desktop e o acionador desaparecer, o foco também retorna aos resultados.                                          |
| Comparação · ComparisonBar      | Voltar à busca, Escape ou Voltar restauram Comparar. Preserve o foco da região rolável e a ordem das colunas.                                                                                                                 |
| Ofertas · OfferPanel            | Fechar ofertas, Escape ou Voltar invalidam a consulta pendente e preservam a comparação inferior.                                                                                                                             |

O fundo não dispensa os quatro diálogos de Busca. Verifique `dialogos-busca`, `pesquisa-global`, `ofertas-busca`, `minha-build-painel`, `selecao`, `produto`, `header` e `showcase-filters` em Playwright. Na revisão, confira toque, altura reduzida, histórico, origem removida e sobreposição de camadas. A análise estática não comprova foco nem distingue sozinha um título condicional de uma galeria sem título.

### Valores em reais (PAD03)

- Guiado, Vitrine e Busca usam `parseBrlBudget` e `brlBudgetErrors` para diagnóstico. Exiba `brlBudgetErrors[error]` quando houver motivo. Não converta com `parseFloat` nem use mensagem genérica para erros distintos. Reserve `readBrlBudget` para consumidores que só precisam dos centavos, como a leitura da URL. Use `formatBrlFromCents` na apresentação e `formatBrlBudget` em campos editáveis e parâmetros da Busca. Atalhos inteiros compactos omitem os centavos zerados.
- Use `Input` na Vitrine e na Busca. Associe instruções comuns por `aria-describedby` e erros por `error`. O Guiado mantém o campo especializado por causa do prefixo monetário variável, valor agrupado no blur e espaço reservado para a mensagem sem deslocar a barra durante o clique. Preserve o texto de teto obrigatório da torre. A Vitrine exige valor ao aplicar o orçamento personalizado.
- Na Busca, só o campo vazio omite o limite. Zero digitado é inválido. O servidor e o formulário usam `commercialSchema` para validar a ordem inclusiva. O texto em reais é a fonte de verdade. A barra opera em centavos e sua escala não restringe o texto. Verifique diagnóstico, foco, GET e recarga em `busca.e2e.ts`, `showcase-details.test.tsx`, `guided-setup.test.tsx` e `brl-budget.test.ts`. A revisão confere a equivalência entre jornadas e a legibilidade nos dois temas, que o lint não comprova.

### Reconferência comercial (PAD05)

- **PAD05.1 · Escolha e divulgação.** Em Radar, Busca, Guiado e Produto, use `OfferParties` e `OfferDisclosure` com os dados da oferta, horário de Brasília e afiliação explícita. Associe horário, partes e aviso ao controle. O Guiado aponta para a explicação de comissão comum às peças via `aria-describedby`. Use `offerActivation` na confirmação e na repetição da conferência. Exemplo correto, `{...offerActivation(pending ? undefined : choose)}`. Incorreto, `onClick={choose}` sem proteção contra Enter mantido e o segundo clique. Preserve a trava da operação durante a espera.
- **PAD05.2 · Validade.** A decisão é do servidor. Valide o retorno pelo schema da jornada e vincule-o à escolha vigente antes de mostrar sucesso, registrar saída ou chamar `openDemo`. Exija nova escolha após mudança comercial, mesmo com preço igual. Exemplo correto, conferir o ID da oferta e a seleção devolvida na Busca. Incorreto, contar qualquer resposta com `status === "confirmed"`. Nunca transporte identificadores privados na URL.
- **PAD05.3 · Cancelamento.** Produto e Guiado podem abrir uma aba simulada. Use POST com sinal e descarte a resposta após cancelamento. Produto usa `requestJson`. O Guiado usa `readJson` uma vez e compartilha a validação vinculada à tentativa com a restauração. Radar e Busca mantêm Server Actions para simulações na própria página. Use `useOfferTransition` para travar a operação antes da renderização. Invalide pelo ciclo do card no Radar e pela geração e abertura efetiva do diálogo na Busca. Fechar impede a aplicação tardia do resultado. Não interrompe a Action no servidor nem desfaz um efeito já confirmado.
- **Fiscalização.** Vitest em `offer-terms` e `offer-panel` cobre substituição e fechamento durante a espera. Reutilize os cenários de ofertas e saída das quatro jornadas no Playwright. Revise a correspondência comercial, o foco e a contagem de saídas em Spec. O lint não prova a ordem das respostas nem a equivalência das condições.

### Vocabulário do catálogo e dia civil (PAD06)

- **PAD06.1 · Categorias.** Use `categoryLabels[model.role]` nas facetas e na identificação compacta de Busca e Produto (GPU e RAM). Prefira `fullCategoryLabels` no Radar e nas explicações do Guiado (Placa de vídeo e Memória). Na Vitrine, “Vídeo” cobre também vídeo integrado. Use o monitor para vídeo integrado e a placa para GPU dedicada. Preserve textos de contexto, como “Placa de vídeo do PC”. Incorreto, `labels[key] ?? "Produto"` para categorias conhecidas. Valide tipo e categoria na entrada do catálogo. Facetas textuais externas desconhecidas preservam o valor original.
- **PAD06.2 · Apresentação.** Use `categoryIcons[role]` de `src/components/catalog/` para categorias, sem importar Lucide no domínio. Uma configuração sem imagem usa a torre. Um resultado sem categoria específica usa o pacote neutro. Não represente uma peça desconhecida com o ícone de CPU. Preserve imagens próprias e estados de falha da galeria. Para jogos, use `gameLabels[game]` em vez de `game === "cs2" ? "CS2" : "Valorant"`. Mantenha a expansão acessível de CS2 e os textos editoriais.
- **PAD06.3 · Calendário.** `brasiliaDay(timestamp)` retorna o índice do dia civil em America/Sao_Paulo. Benefícios consultam dias completos anteriores. Métricas conservam a data da tentativa e sua retenção. Não calcule o dia local com `toISOString().slice(0, 10)` sobre o instante, nem interprete textos de apresentação com `Date.parse`. Expiração de ofertas e cupons continua por instante.
- **Fiscalização.** TypeScript exige cobertura dos mapas tipados e Zod verifica as entradas. Vitest cobre fichas, ilustrações, sugestões, datas, benefícios e métricas. Revise em ambos os temas a adequação do desenho, os rótulos curtos e a leitura assistiva. Tipagem e lint não verificam esses aspectos visuais.

## Dados e falhas

- Use `src/lib/http.ts`. requestJson recebe schema e valida o JSON. readJson entrega unknown se a validação depende da tentativa ou do agendador. sendRequest serve para resposta sem corpo ou classificação que separa falha HTTP de JSON inválido. O transporte aplica no-store e prazo de dez segundos, combinado ao cancelamento do chamador. Não exponha payloads ou segredos em erros. Use `throw new Error(...)`. Capture a causa quando ela mudar a classificação. Sem vínculo de erro, forneça recuperação explícita ou explique o fallback local.
- Use safeParse em entradas externas recuperáveis e parse para invariantes, projeções e saídas internas cuja violação deve interromper a operação. Use strictObject em contratos fechados. Objetos extensíveis são permitidos para APIs do navegador, dados tolerantes de recuperação ou bases extensíveis. Valide tanto a estrutura quanto a correspondência com a tentativa.
- Em features privadas use `*.server.ts` ou `dal.ts` com server-only. Reserve `actions.ts` a Server Actions com `"use server"`. Mantenha HTTP nos handlers. Nas APIs dinâmicas declare headers com Cache-Control no-store em cada resposta, inclusive erros. Use 400 para entrada inválida, 404 para rota indisponível, 503 para indisponibilidade temporária, 204 para sucesso sem corpo e 200 para JSON.
- Reuse regras de catálogo, foco, formatação, HTTP e navegação. Preserve identidade, revisão, disponibilidade e evidências comerciais. O catálogo não contém JSX. Não acople features pela conveniência de compartilhar um tipo.

```ts
// Incorreto
const data = await fetch(url).then((response) => response.json());
// Correto
const data = await requestJson(url, resultSchema, { signal });
```

### Contratos internos (PAD07)

- **PAD07.1 · Dados.** Exporte validadores Zod com sufixo `Schema`, inclusive quando derivados ou reexportados. Use `offerResponseSchema.parse(raw)` em vez de `offerResponse.parse(raw)`. Tabelas de campos como `presentedBenefits`, dados já validados, tipos e fábricas têm nomes próprios. Em `detail-scenario.ts` a tabela de literais liga chaves públicas às fontes de demonstração. O schema de cenário também valida os prefixos de mudança. Mantenha a tradução na fronteira, sem mudar IDs ou valores persistidos. Em páginas de desenvolvimento use `searchParams: Promise<PageSearchParams>` em vez de repetir o Record. Preserve os tipos de rota gerados pelo Next nas páginas públicas.
- **PAD07.2 · Eventos.** Use `onRefresh={report.refresh}` em componentes. O hook expõe `refresh()` e `changePeriod(period)`, em vez de entregar `setVersion` ou `setData` ao consumidor. Predicados, comandos do contexto, refs, componentes injetados, funções de renderização e contratos externos do Next como `retry` preservam suas assinaturas. Reutilize `useEvaluation()` onde o contexto já tem um leitor compartilhado. Para uma leitura isolada prefira `useContext` direto. Compartilhe tipos de eventos repetidos e preserve a inferência de callbacks locais.
- **PAD07.3 · Interação.** Use `const [pending, startTransition] = useTransition()` ou nomes específicos da operação. Evite `start` sem contexto. Preserve a trava síncrona quando houver risco de reentrada. Use refs conforme PAD02 e deixe explícita a possibilidade de desmontagem nos contratos que recebem uma ref. Em microtarefas, confira validade ou cancelamento antes de publicar uma resposta ou mover o foco. Extraia uma decisão coesa, como aplicar filtros ou devolver o foco. Um callback curto pode ficar no JSX. Renderize componentes como `<Preview />`. Uma função injetada como `renderNavigation(access)` recebe dados do chamador e não usa hooks.
- **PAD07.4 · Limites.** A rota `/api/vitrine` preserva o retorno explícito 404 com no-store fora do desenvolvimento e o GET cancelável da simulação. O teste público cobre URL simples e nova tentativa. O controlador privado de sugestões coordena relógio, versões, cancelamento e assinantes. Mantenha a fábrica e a API existente enquanto a troca de classe não trouxer ganho demonstrável.
- **Fiscalização.** O ESLint reconhece a assinatura repetida de parâmetros de página e o nome ambíguo na desestruturação direta de uma transição React. A execução de `conventions:check` usa o tipo TypeScript dos valores exportados em src e a estrutura de Zod 4 (`_zod` e `safeParse`). Reavalie essa detecção ao atualizar Zod. Tipos apagados para unknown, outras grafias equivalentes e a intenção dos callbacks dependem de revisão. Teste as regras em `scripts/conventions.test.mjs`, o relatório em `use-report.test.ts`, o agendamento com relógio controlado e as jornadas de seleção, hidratação e publicação no Playwright.

### Drizzle e Zod

Use `db` para a conexão e `tx` em transações. O [plugin do Drizzle](https://orm.drizzle.team/docs/eslint-plugin) exige `.where(...)` em alterações e exclusões nesses nomes, em `database` e em `getDatabase()`. Confira o escopo real na revisão. A regra sintática não reconhece todo alias, SQL livre ou filtro vazio. Nunca use `.where(undefined)` ou condições opcionais em mutações que precisam de filtro.

```ts
// Correto após validar o acesso e os parâmetros na DAL.
await tx
  .update(models)
  .set({ status: "archived", lockVersion: version + 1 })
  .where(and(eq(models.id, id), eq(models.lockVersion, version)))
  .returning({ id: models.id });

// Incorreto. Altera todos os modelos.
await db.update(models).set({ status: "archived" });
```

Confira o retorno antes de confirmar a edição. Nenhuma linha pode indicar versão desatualizada ou recurso indisponível. Use parâmetros do ORM e projeções explícitas. Reserve SQL estrutural para valores fixos e migrations revisadas. Não registre parâmetros nem objetos de erro com a consulta.

Derive a forma física com `createSelectSchema` ou `createInsertSchema` quando houver validação de linha. Use `.pick(...)` e `.strict()` para restringir entradas. Preserve os contratos de domínio para unidades, evidências e DTOs. Um schema derivado não reproduz automaticamente CHECK, FK, RLS ou autorização. Veja os [testes de contrato](../scripts/catalog-schema.test.mjs).

## Revisão

Na personalização do Guiado, componha os módulos em `src/features/guided-personalization/`. A Busca e o Guiado usam a mesma referência temporária. Mantenha as decisões de preço e edição na Minha Build e a validação de evidência no catálogo. O mapa de impacto trata essa integração entre jornadas como compartilhada e executa a regressão integral.

Execute `npm run check`, `npm run security:check` e os testes de jornada aplicáveis. Execute `npm run security:build-check` em sequência com o Vitest. Durante o build canário, uma cópia temporária de `src/` em `build/` pode duplicar a coleta de testes. O CI executa também build, design e Playwright. Aplique [a revisão em dois eixos](../.agents/skills/code-review/SKILL.md) contra a base. Em Standards, registre a implementação equivalente consultada, qualquer diferença e a razão técnica. Avalie necessidade, proporcionalidade, indireção, fragmentação, reutilização e a alternativa mais simples. Em Spec, confira o comportamento exigido, a preservação das jornadas afetadas e o escopo.

O ESLint verifica sintaxe e padrões locais. O script de convenções verifica ordem TSX, fronteiras e respostas dinâmicas. A arquitetura verifica dependências, ciclos e JSX no catálogo. A revisão decide se uma abstração é necessária, se a origem é confiável, se o efeito é idempotente, se o cancelamento protege o resultado, se os controles mantêm foco e se uma otimização tem evidência. Não aprove divergência injustificada. Ao descobrir um padrão recorrente, escreva um caso negativo e outro positivo, automatize o que for verificável e atualize este guia.
