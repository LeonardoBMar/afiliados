import { z } from "zod";
import {
  productCatalogSchema,
  productThumbnail,
  type ProductCatalog,
} from "../catalog/products";
import {
  attributes,
  otherAttributes,
  queryPlan,
  matchesFacets,
  facetResults,
  meetsPrice,
  pageSize,
} from "./facets";
import {
  comparableBenchmark,
  compareId,
  indexOffers,
  referencePrice,
} from "../catalog/availability";
import { gameSchema, type Game } from "../catalog/schemas";
import type { CatalogSource } from "../catalog/read";
import { matchComponentQuery } from "./search-query";

import { parseSearchText } from "./normalize";
import {
  commercialSchema,
  type CommercialFilters,
  storeOptionSchema,
  previewSchema,
  resultSchema,
  searchInput,
  type ResultItem,
} from "./result-schemas";

const labels: Record<string, string> = {
  mouse: "mouse",
  keyboard: "teclado",
  desktop: "PC montado PCs montados",
  peripheral: "periférico periféricos",
  accessory: "acessório acessórios",
};
type Match = ReturnType<typeof matchComponentQuery>;
function includesTerms(text: string, fields: string) {
  if (!text) return true;
  const tokens = new Set(parseSearchText(fields).normalized.split(" "));
  const parsed = parseSearchText(text);
  return (
    !!parsed.normalized &&
    !parsed.hasInvalidCapacity &&
    parsed.normalized.split(" ").every((term) => tokens.has(term))
  );
}

type OtherModel = Extract<ProductCatalog["models"][number], { kind: string }>;
function otherMatch(
  model: OtherModel,
  remainingQuery: string,
  game?: Game,
): ResultItem | undefined {
  const { id, familyId, name, kind, category, brand, terms = [] } = model;
  if (game) {
    const evidence = model.profiles?.find((p) => p.game === game);
    if (kind === "desktop" && evidence)
      return {
        id,
        familyId,
        attributes: otherAttributes(model),
        name,
        kind,
        brand,
        category,
        thumbnail: productThumbnail(kind),
        summary: evidence.rationale,
      };
    return;
  }
  const fields = [
    name,
    brand,
    labels[category] ?? category,
    labels[kind],
    ...terms,
  ].join(" ");
  if (includesTerms(remainingQuery, fields))
    return {
      id,
      familyId,
      attributes: otherAttributes(model),
      name,
      kind,
      brand,
      category,
      summary: terms.join(" · ") || undefined,
      thumbnail: productThumbnail(kind === "desktop" ? kind : category),
    };
}

function otherItems(data: ProductCatalog, match: Match, game?: Game) {
  const { criteria, remainingQuery } = match;
  const items: ResultItem[] = [];
  if (criteria.memoryGeneration || criteria.memoryCapacityGb) return items;
  for (const model of data.models) {
    if (!("kind" in model) || model.status !== "published") continue;
    if (
      criteria.category &&
      criteria.category !== model.category &&
      criteria.category !== model.kind
    )
      continue;
    const item = otherMatch(model, remainingQuery, game);
    if (item) items.push(item);
  }
  return items.sort((a, b) => compareId(a.id, b.id));
}

function matchingTowers(data: ProductCatalog, match: Match, game?: Game) {
  if (
    (match.criteria.category && match.criteria.category !== "configuration") ||
    match.criteria.memoryGeneration ||
    match.criteria.memoryCapacityGb
  )
    return [];
  const result = [];
  for (const tower of data.configurations) {
    const { status, profiles, name } = tower;
    if (status !== "published") continue;
    const evidence = profiles.find(
      (p) => p.purpose !== "study-work" && p.game === game,
    );
    if (
      game
        ? !evidence
        : !includesTerms(
            match.remainingQuery,
            name + " configuração configurações PC para montar",
          )
    )
      continue;
    result.push({ tower, evidence });
  }
  return result;
}

function configurations(
  data: ProductCatalog,
  match: Match,
  select: ReturnType<typeof indexOffers>,
  game?: Game,
) {
  const published = new Set(
    data.models.filter((m) => m.status === "published").map((m) => m.id),
  );
  const result: ResultItem[] = [];
  for (const { tower, evidence } of matchingTowers(data, match, game)) {
    const { id, revision, name, items } = tower;
    const benchmark =
      evidence && evidence.purpose !== "study-work"
        ? comparableBenchmark(tower, evidence)
        : undefined;
    const prices = items.map((i) =>
      published.has(i.modelId)
        ? select(i.modelId, i.quantity).offers[0]?.pixCents
        : undefined,
    );
    const pixCents = prices.every((p) => p !== undefined)
      ? prices.reduce((a, b) => a + b, 0)
      : undefined;
    result.push({
      id,
      revision,
      name,
      kind: "configuration",
      fps: benchmark?.fps,
      preset: benchmark?.preset,
      thumbnail: productThumbnail("desktop"),
      pixCents,
      summary: evidence?.rationale,
    });
  }
  return result.sort((a, b) => compareId(a.id, b.id));
}

export const searchSliceSchema = productCatalogSchema.safeExtend({
  storeOptions: z.array(storeOptionSchema).optional(),
  brands: z.array(z.string().trim().min(1)).optional(),
});
export function matchingIds(data: ProductCatalog, query: string) {
  const parts = data.models.filter((m) => "role" in m);
  const match = matchComponentQuery(query, parts);
  const game = gameSchema.safeParse(
    parseSearchText(match.remainingQuery).normalized,
  ).data;
  const ids = new Set([
    ...match.modelIds,
    ...otherItems(data, match, game).map((item) => item.id),
  ]);
  const towers = matchingTowers(data, match, game).map((m) => m.tower);
  const corrected = query.replace(/\bryzem\b/i, "Ryzen");
  if (!ids.size && !towers.length && corrected !== query)
    for (const id of matchComponentQuery(corrected, parts).modelIds)
      ids.add(id);
  return { ids, towers };
}

export function publishedBrands(models: ProductCatalog["models"]) {
  return Array.from(
    new Set(
      models.flatMap((m) =>
        m.status === "published" && m.brand ? [m.brand] : [],
      ),
    ),
  ).sort();
}

function applyPrices(
  data: ProductCatalog,
  items: ResultItem[],
  select: ReturnType<typeof indexOffers>,
) {
  const stores = new Map(data.stores.map((store) => [store.id, store.name]));
  for (const item of items) {
    const { offers, bestByStore } = select(item.id, 1);
    const best = offers[0];
    item.pixCents = best?.pixCents;
    if (best) {
      item.referenceCents = referencePrice(best);
      item.store = stores.get(best.storeId);
      item.otherStoreCount = bestByStore.size - 1;
    }
  }
}

function browseOrder(items: ResultItem[]) {
  const seen = new Set<string>();
  const first = new Set<ResultItem>();
  for (const item of items) {
    if (item.thumbnail && !seen.has(item.thumbnail)) {
      first.add(item);
      seen.add(item.thumbnail);
    }
  }
  return items.sort((a, b) => Number(first.has(b)) - Number(first.has(a)));
}

function inStores(data: ProductCatalog, { stores }: CommercialFilters) {
  if (!stores?.length) return data;
  const selected = new Set(stores);
  return {
    stores: data.stores,
    offers: data.offers.filter((o) => selected.has(o.storeId)),
  };
}
function storeOptions(data: z.infer<typeof searchSliceSchema>) {
  return data.storeOptions ?? data.stores.map(({ id, name }) => ({ id, name }));
}

function correctionFor(query: string, parts: ProductCatalog["models"]) {
  const candidate = query.replace(/\bryzem\b/i, "Ryzen");
  return candidate !== query &&
    matchComponentQuery(candidate, parts).modelIds.length
    ? candidate
    : undefined;
}
function countStores(
  data: z.infer<typeof searchSliceSchema>,
  items: ResultItem[],
  filters: CommercialFilters,
  { match, now, game }: { match: Match; now: number; game?: Game },
) {
  const candidates = items.filter((i) => matchesFacets(i, filters));
  return Object.fromEntries(
    storeOptions(data).map(({ id }) => {
      const select = indexOffers(inStores(data, { stores: [id] }), now);
      const towers = new Map(
        configurations(data, match, select, game).map((t) => [
          t.id,
          t.pixCents,
        ]),
      );
      const count = candidates.filter((item) => {
        const price =
          item.kind === "configuration"
            ? towers.get(item.id)
            : select(item.id, 1).offers[0]?.pixCents;
        return (
          price !== undefined &&
          meetsPrice(price, filters, match.criteria.maxPriceCents)
        );
      }).length;
      return [id, count];
    }),
  );
}

function emptyReason(
  items: ResultItem[],
  filters: CommercialFilters,
  total: number,
  match: Match,
) {
  if (total) return;
  const candidates = items.filter((i) => matchesFacets(i, filters));
  if (!items.length) return "text";
  if (
    (filters.inStock || filters.offersOnly) &&
    candidates.some((i) => i.pixCents === undefined) &&
    !filters.minPriceCents &&
    !filters.maxPriceCents &&
    !match.criteria.maxPriceCents
  )
    return "stock";
  return "filters";
}
export function searchCatalog(
  data: z.infer<typeof searchSliceSchema>,
  query: string,
  now: number,
  filters: CommercialFilters = {},
) {
  const select = indexOffers(inStores(data, filters), now);
  const parts = data.models.filter((model) => "role" in model);
  const { text, criteria, effective } = queryPlan(query, filters);
  const match = {
    ...matchComponentQuery(text, parts),
    criteria: { maxPriceCents: criteria.maxPriceCents },
  };
  const { modelIds } = match;
  const models = new Map(parts.map((model) => [model.id, model]));
  const items: ResultItem[] = [];
  for (const id of modelIds) {
    const model = models.get(id);
    if (model)
      items.push({
        id,
        name: model.name,
        kind: "component",
        category: model.role,
        subcategory: "subcategory" in model ? model.subcategory : undefined,
        attributes: attributes(model),
        brand: model.brand,
        hardwareRevision: model.hardwareRevision,
        familyId: model.familyId,
        thumbnail: productThumbnail(model.role),
        summary: model.specifications?.summary,
      });
  }
  const game = gameSchema.safeParse(
    parseSearchText(match.remainingQuery).normalized,
  ).data;
  items.push(...otherItems(data, match, game));
  applyPrices(data, items, select);
  if (!filters.offersOnly)
    items.push(...configurations(data, match, select, game));
  if (!query) browseOrder(items);

  const correction = items.length ? undefined : correctionFor(query, parts);
  const { order, ...results } = facetResults(items, effective, match);
  return resultSchema.parse({
    query,
    filters: { ...filters, order },
    stores: storeOptions(data),
    criteria,
    brands: data.brands ?? publishedBrands(data.models),
    correction,
    game,
    ...results,
    emptyReason: emptyReason(items, effective, results.total, match),
    storeCounts: countStores(data, items, effective, { match, now, game }),
  });
}

export function createSearchQuery({ load, clock }: CatalogSource) {
  return async (input: unknown, detail?: unknown, options: unknown = {}) => {
    const query = searchInput.parse(input);
    const filters = commercialSchema.parse(options);
    const preview = previewSchema.optional().parse(detail);
    const data = searchSliceSchema.parse(
      await load({
        kind: "search",
        query: queryPlan(query).text,
        suggestions: false,
        preview,
      }),
    );
    const result = searchCatalog(
      data,
      query,
      z.date().parse(clock()).getTime(),
      filters,
    );
    if (preview)
      result.items = result.items.filter(
        (item) =>
          item.id === preview.item &&
          item.revision ===
            (preview.revisao ? Number(preview.revisao) : undefined),
      );
    else {
      const page = Math.min(
        filters.page ?? 1,
        Math.max(1, Math.ceil(result.total / pageSize)),
      );
      if (filters.page) result.filters.page = page;
      result.items = result.items.slice((page - 1) * pageSize, page * pageSize);
    }
    return result;
  };
}
