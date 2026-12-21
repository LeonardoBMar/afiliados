# Convenções de código

Este contrato vale para as features, rotas, componentes, biblioteca, servidor e simulações. O produto e os exemplos visíveis usam pt-BR. Nomes no código usam inglês. Consulte também [AGENTS.md](../AGENTS.md).

## Organização

1. Em TSX, ordene diretiva, imports, contratos e constantes, funções públicas, componentes privados e auxiliares. Mantenha a ordem de inicialização de constantes. Dê um nome ao tipo de props de cada componente público e dos privados com três ou mais campos. Prefira `NomeProps`. Compartilhe o tipo quando o contrato é o mesmo. Use tipos do App Router nas rotas geradas e contratos locais para arquivos de desenvolvimento que a geração exclui.
2. Declare funções nomeadas com `function`. Use arrows como callbacks anônimos. Retorne métodos de objetos com sintaxe de método ou referência à função existente. Prefira verbos da jornada, como `confirm`. Use `onConfirm` na API do componente. Use `event.currentTarget` para o controle e `event.target` para identificar a origem em delegação, foco ou backdrop.
3. Use `type`, uniões literais, `as const` e inferência. Declare retornos públicos em DAL e ações. Tipos React são imports nomeados. Reserve default export aos arquivos convencionais do App Router. Sem barrels, enums, asserções não nulas ou `any`. Use camelCase para valores, PascalCase para componentes, tipos e classes, nomes de arquivo em kebab-case, template literals para interpolar e `10_000` para inteiros decimais com cinco ou mais algarismos.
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
- Server Actions sem cancelamento usam transição. Em chamadas HTTP canceláveis use AbortController, cancele a anterior e descarte respostas obsoletas. Use uma trava síncrona quando dois eventos no mesmo ciclo puderem confirmar duas vezes. Preserve ordenação e idempotência da fila de métricas.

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

## Interface e formulários

- Use retorno antecipado para a raiz, condições explícitas para números e ternário simples para duas alternativas. Extraia condições compostas. Use `aria-hidden="true"` em decoração, `data-flag` para presença fixa, `data-flag={condition || undefined}` para presença condicional com expressão booleana, `data-state={value}` para estado e `motion-safe:` para movimento. Passe props nomeadas. Espalhe apenas contratos agrupados como atributos nativos ou controles de diálogo.
- Rotas internas sem fragmento usam Link. Em destinos mistos consulte `isInternalRoute`. Fragmentos e destinos externos usam âncoras. Os filtros de busca usam âncoras para oferecer GET sem JavaScript e interceptar o rascunho ou a transição da lista. O rodapé compacto também usa navegação de documento para que Voltar restaure a seção de origem mesmo quando ela foi aberta por fragmento. A prévia simulada usa navegação de documento para restaurar histórico, posição e foco. Preserve o texto e a preferência da pessoa.
- Use SkipLink, foco de `src/lib/focus.ts`, `cycleDialogFocus` nas gavetas e `useDialogBackdrop` onde o fundo fecha o diálogo. Modal de orçamento tem extremos conhecidos. Filtros e comparação da Busca fecham pelos controles, Escape ou Voltar. Preserve o fundo sem ação. Use `cycleDialogFocus` apenas para ligar os extremos e mantenha a ordem nativa de `summary` e da região rolável entre eles. Use `pushDialogEntry` e confira o identificador antes de voltar pelo histórico. Se a gravação falhar ou a entrada mudar, feche localmente. Prefira ref e efeito para o foco recém-montado. Reserve flushSync para foco no mesmo evento. Use disabled para bloqueio nativo e aria-disabled quando a ação precisa reter foco, com guarda no handler.
- Se o valor está controlado, valide esse estado. Use FormData para campos nativos ou para serializar o formulário GET completo, incluindo campos ocultos e repetidos. Use noValidate quando a aplicação substituir toda a validação do navegador. A quantidade inteira conserva min, step e required. Mostre o erro junto ao campo e associe a descrição ao controle. Orçamentos usam parseBrlBudget para diagnóstico, readBrlBudget para valor opcional e formatBrlBudget para edição.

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

## Revisão

Execute `npm run check`, `npm run security:check` e os testes de jornada aplicáveis. Execute `npm run security:build-check` em sequência com o Vitest. Durante o build canário, uma cópia temporária de `src/` em `build/` pode duplicar a coleta de testes. O CI executa também build, design e Playwright. Aplique [a revisão em dois eixos](../.agents/skills/code-review/SKILL.md) contra a base. Em Standards, registre a implementação equivalente consultada, qualquer diferença e a razão técnica. Em Spec, confira o comportamento exigido e a ausência de expansão de escopo.

O ESLint verifica sintaxe e padrões locais. O script de convenções verifica ordem TSX, fronteiras e respostas dinâmicas. A arquitetura verifica dependências, ciclos e JSX no catálogo. A revisão decide se uma abstração é necessária, se a origem é confiável, se o efeito é idempotente, se o cancelamento protege o resultado, se os controles mantêm foco e se uma otimização tem evidência. Não aprove divergência injustificada. Ao descobrir um padrão recorrente, escreva um caso negativo e outro positivo, automatize o que for verificável e atualize este guia.
