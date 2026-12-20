import { z } from "zod";
import type { CatalogSource } from "../catalog/read";
import { productCatalogSchema, type ProductCatalog } from "../catalog/products";
import { parseSearchText } from "./normalize";
import { searchCatalog, publishedBrands } from "./queries";
import { optionSchema, searchInput, type SearchOption } from "./result-schemas";
import { SUGGESTION_MAX_ITEMS } from "./suggestion-scheduler";

const groups = {
  category: "Categorias",
  brand: "Marcas",
  game: "Jogos",
  product: "Produtos",
  configuration: "Configurações",
  correction: "Correção",
};
function matchingGroups(prefix: string, published: ProductCatalog["models"]) {
  const options: SearchOption[] = [];
  function add(kind: SearchOption["kind"], label: string) {
    if (parseSearchText(label).normalized.startsWith(prefix))
      options.push({ id: label, label, kind, group: groups[kind] });
  }
  for (const label of [
    "Mouse",
    "Teclado",
    "GPU",
    "SSD",
    "RAM",
    "Processador",
    "Acessórios",
    "PC montado",
    "Configurações",
  ])
    add("category", label);
  for (const label of ["CS2", "Valorant"]) add("game", label);
  for (const brand of publishedBrands(published)) add("brand", brand);
  return options;
}

function expandPrefix(
  options: SearchOption[],
  published: ProductCatalog["models"],
  prefix: string,
) {
  return (
    options[0]?.label ??
    published.find((m) => parseSearchText(m.name).normalized.startsWith(prefix))
      ?.name
  );
}
export function createSuggestionQuery({ load, clock }: CatalogSource) {
  return async (input: unknown) => {
    const query = searchInput.parse(input);
    const prefix = parseSearchText(query).normalized;
    if (!prefix) return [];
    const catalog = productCatalogSchema.parse(await load());
    const now = z.date().parse(clock()).getTime();
    const published = catalog.models.filter(
      (model) => model.status === "published",
    );
    const options = matchingGroups(prefix, published);
    const result = searchCatalog(catalog, query, now);
    if (result.correction)
      options.unshift({
        id: result.correction,
        label: result.correction,
        kind: "correction",
        group: groups.correction,
      });
    const expansion = result.items.length
      ? undefined
      : expandPrefix(options, published, prefix);
    const items =
      expansion && expansion !== query
        ? searchCatalog(catalog, expansion, now).items
        : result.items;
    for (const { name, id, kind, pixCents, thumbnail } of items) {
      const type = kind === "configuration" ? "configuration" : "product";
      options.push({
        id,
        kind: type,
        label: name,
        group: groups[type],
        pixCents,
        thumbnail,
      });
    }
    return z.array(optionSchema).parse(options.slice(0, SUGGESTION_MAX_ITEMS));
  };
}
