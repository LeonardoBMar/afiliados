import { z } from "zod";
import {
  comparableBenchmark,
  compareId,
  indexOffers,
  reviewedConfigurations,
} from "@/features/catalog/availability";
import { evidenceSchema, verifiedBenefits } from "@/features/catalog/benefits";
import {
  modelThumbnail,
  productCatalogSchema,
  productThumbnail,
} from "@/features/catalog/products";
import {
  defaultGamingProfile,
  gameSchema,
  profileKey,
} from "@/features/catalog/schemas";
import { desktopSearchSchema } from "./desktop-search";
import { emptyReason } from "./empty-reason";
import {
  attributes,
  facetResults,
  matchesBenefits,
  matchesFacets,
  meetsPrice,
  otherAttributes,
  queryPlan,
  resultPage,
} from "./facets";
import { parseSearchText } from "./normalize";
import { pricedCandidates } from "./prices";
import {
  commercialSchema,
  previewSchema,
  resultSchema,
  searchInputSchema,
  storeOptionSchema,
} from "./result-schemas";
import { matchComponentQuery } from "./search-query";
import type { SearchCandidate } from "./facets";
import type { CommercialFilters, ResultItem } from "./result-schemas";
import type { ProductCatalog } from "@/features/catalog/products";
import type { CatalogSource } from "@/features/catalog/read";
import type { Game } from "@/features/catalog/schemas";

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
    const evidence = model.profiles?.find(
      (p) => p.purpose !== "study-work" && p.game === game,
    );
    if (kind === "desktop" && evidence)
      return {
        id,
        familyId,
        attributes: otherAttributes(model),
        name,
        kind,
        brand,
        category,
        thumbnail: modelThumbnail(model),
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
      thumbnail: modelThumbnail(model),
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
  const key = game && profileKey({ ...defaultGamingProfile, game });
  for (const tower of reviewedConfigurations(data)) {
    const { profiles, name } = tower;
    const evidence = profiles.find((p) => profileKey(p) === key);
    if (
      game
        ? !evidence
        : !includesTerms(
            match.remainingQuery,
            `${name} configuração configurações PC para montar`,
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
  const result: ResultItem[] = [];
  for (const { tower, evidence } of matchingTowers(data, match, game)) {
    const { id, revision, name, items } = tower;
    const benchmark = comparableBenchmark(tower, evidence);
    const prices = items.map(
      (i) => select(i.modelId, i.quantity).offers[0]?.pixCents,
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
  ...desktopSearchSchema.shape,
  evidence: z.array(evidenceSchema).optional(),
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

export function inStores(data: ProductCatalog, { stores }: CommercialFilters) {
  if (!stores?.length) return { stores: data.stores, offers: data.offers };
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
  items: SearchCandidate[],
  filters: CommercialFilters,
  { match, now, game }: { match: Match; now: number; game?: Game },
) {
  const candidates = items.filter((i) =>
    matchesFacets(i, filters, "beneficio"),
  );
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
        if (item.kind === "desktop")
          return (
            item.desktopStore === id &&
            matchesBenefits(item.benefits, filters) &&
            meetsPrice(item.pixCents, filters, match.criteria.maxPriceCents)
          );
        const best = select(item.id, 1).offers[0];
        if (
          !matchesBenefits(
            best
              ? verifiedBenefits(data.evidence, best, now).benefits
              : undefined,
            filters,
          )
        )
          return false;
        const price =
          item.kind === "configuration" ? towers.get(item.id) : best?.pixCents;
        return (
          price !== undefined &&
          meetsPrice(price, filters, match.criteria.maxPriceCents)
        );
      });
      return [
        id,
        new Set(count.map((item) => JSON.stringify([item.kind, item.id]))).size,
      ];
    }),
  );
}

function componentItems(
  parts: Extract<ProductCatalog["models"][number], { role: string }>[],
  match: Match,
) {
  const models = new Map(parts.map((model) => [model.id, model]));
  const items: ResultItem[] = [];
  for (const id of match.modelIds) {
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
        thumbnail: modelThumbnail(model),
        summary: model.specifications?.summary,
      });
  }
  return items;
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
  const items = componentItems(parts, match);
  const game = gameSchema.safeParse(
    parseSearchText(match.remainingQuery).normalized,
  ).data;
  items.push(...otherItems(data, match, game));

  if (!filters.offersOnly)
    items.push(...configurations(data, match, select, game));
  if (!query) browseOrder(items);

  const pricing = { now, game, stores: filters.stores };
  const { candidates, visible, sellerLabels } = pricedCandidates(
    data,
    items,
    select,
    pricing,
  );
  const { order, ...results } = facetResults(visible, effective, match);
  return resultSchema.parse({
    query,
    filters: { ...filters, order },
    stores: storeOptions(data),
    sellerLabels,
    criteria,
    brands: data.brands ?? publishedBrands(data.models),
    correction: items.length ? undefined : correctionFor(query, parts),
    game,
    ...results,
    emptyReason: emptyReason(
      visible,
      effective,
      results.total,
      match.criteria.maxPriceCents,
    ),
    storeCounts: countStores(data, candidates, effective, { match, now, game }),
  });
}

export function createSearchQuery({ load, clock }: CatalogSource) {
  return async (input: unknown, detail?: unknown, options: unknown = {}) => {
    const query = searchInputSchema.parse(input);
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
    else if (!filters.origin) return resultPage(result);
    return result;
  };
}

export function markHighlights(items: ResultItem[], offers: readonly string[]) {
  return items.map((item) =>
    item.offerId && offers.includes(item.offerId)
      ? { ...item, highlight: true }
      : item,
  );
}
