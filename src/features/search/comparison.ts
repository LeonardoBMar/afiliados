import type { ResultItem } from "./result-schemas";
export function addModel(items: readonly ResultItem[], item: ResultItem) {
  if (items.some((model) => model.id === item.id))
    return "Este modelo já está na comparação.";
  const first = items[0];
  if (first && (first.kind !== item.kind || first.category !== item.category))
    return "Compare modelos da mesma categoria. Limpe a seleção para trocar.";
  if (items.length >= 4)
    return "Compare até quatro modelos. Remova um para incluir outro.";
  return [...items, item];
}
