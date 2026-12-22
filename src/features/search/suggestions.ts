import { z } from "zod";
import { categoryLabels } from "@/features/catalog/category-labels";
import { gameLabels } from "@/features/catalog/profile-labels";
import { queryPlan } from "./facets";
import { parseSearchText } from "./normalize";
import { publishedBrands, searchCatalog, searchSliceSchema } from "./queries";
import {
  commercialSchema,
  optionSchema,
  searchInputSchema,
} from "./result-schemas";
import { suggestionMaxItems } from "./suggestion-scheduler";
import type { CommercialFilters, SearchOption } from "./result-schemas";
import type { ProductCatalog } from "@/features/catalog/products";
import type { CatalogSource } from "@/features/catalog/read";

const groups = {
  category: "Categorias",
  brand: "Marcas",
  game: "Jogos",
  product: "Produtos",
  configuration: "Configurações",
  correction: "Correção",
};
function matchingGroups(prefix: string, brands: string[]) {
  const options: SearchOption[] = [];
  function add(kind: SearchOption["kind"], label: string) {
    if (parseSearchText(label).normalized.startsWith(prefix))
      options.push({ id: label, label, kind, group: groups[kind] });
  }
  for (const category of [
    "mouse",
    "keyboard",
    "graphics",
    "ssd",
    "memory",
    "cpu",
    "accessory",
    "computador",
    "configuration",
  ] as const)
    add("category", categoryLabels[category]);
  for (const label of Object.values(gameLabels)) add("game", label);
  for (const brand of brands) add("brand", brand);
  return options;
}

export function suggestionExpansion(query: string, data: ProductCatalog) {
  const prefix = parseSearchText(query).normalized;
  return expandPrefix(
    matchingGroups(prefix, publishedBrands(data.models)),
    data.models.filter((m) => m.status === "published"),
    prefix,
  );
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
  return async (input: unknown, optionsInput: unknown = {}) => {
    const filters = commercialSchema.parse(optionsInput);
    const query = searchInputSchema.parse(input);
    const prefix = parseSearchText(query).normalized;
    if (!prefix) return [];
    const catalog = searchSliceSchema.parse(
      await load({
        kind: "search",
        query: suggestionQueryText(query, filters),
        suggestions: true,
      }),
    );
    const now = z.date().parse(clock()).getTime();
    const published = catalog.models.filter(
      (model) => model.status === "published",
    );
    const options = matchingGroups(
      prefix,
      catalog.brands ?? publishedBrands(published),
    );
    const result = searchCatalog(catalog, query, now, filters);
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
        ? searchCatalog(catalog, expansion, now, filters).items
        : result.items;
    for (const { name, id, kind, revision, pixCents, thumbnail } of items) {
      const type = kind === "configuration" ? "configuration" : "product";
      options.push({
        id,
        kind: type,
        label: name,
        revision,
        group: groups[type],
        pixCents,
        thumbnail,
      });
    }
    return z.array(optionSchema).parse(options.slice(0, suggestionMaxItems));
  };
}
function suggestionQueryText(query: string, filters: CommercialFilters) {
  return filters.facets ? queryPlan(query).text : query;
}
