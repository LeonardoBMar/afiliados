import type { ResultItem } from "./result-schemas";
type State = {
  items: ResultItem[];
  status: "ready" | "rejected";
  notice: string;
};
type Action =
  | { type: "restore"; ids: string[]; available: ResultItem[] }
  | { type: "add" | "remove"; item: ResultItem }
  | { type: "clear" };
export function reduceComparison({ items }: State, action: Action): State {
  if (action.type === "restore") {
    const empty: State = { status: "ready", notice: "", items: [] };
    return action.ids.reduce((state, id) => {
      const item = action.available.find((model) => model.id === id);
      if (!item) return state;
      const next = reduceComparison(state, { type: "add", item });
      return next.status === "ready" ? next : state;
    }, empty);
  }
  if (action.type === "clear")
    return { items: [], status: "ready", notice: "" };
  const item = action.item;
  if (action.type === "remove")
    return {
      items: items.filter((model) => model.id !== item.id),
      status: "ready",
      notice: "",
    };
  const notice = restriction(items, item);
  return notice
    ? { items, status: "rejected", notice }
    : { items: [...items, item], status: "ready", notice: "" };
}
export function canCompare(item: ResultItem) {
  if (!item.category || item.kind === "configuration") return false;
  return (
    item.kind !== "desktop" ||
    (item.category === "computador" && !!item.desktopComparison)
  );
}
function restriction(items: ResultItem[], item: ResultItem) {
  if (!canCompare(item)) return "Modelo sem ficha para comparação.";
  if (items.some((model) => model.id === item.id))
    return "Este modelo já está na comparação.";
  const first = items[0];
  if (first && (first.kind !== item.kind || first.category !== item.category))
    return "Compare modelos da mesma categoria. Limpe a seleção para trocar.";
  if (items.length >= 4)
    return "Compare até quatro modelos. Remova um para incluir outro.";
}
