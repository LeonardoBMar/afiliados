import { z } from "zod";
import { presentedBenefits } from "@/features/catalog/benefits";
import { desktopComparisonSchema } from "@/features/catalog/desktop-comparison";
import {
  centsSchema,
  gameSchema,
  modelSchema,
  offerSchema,
  otherCategorySchema,
  presentedOfferSchema,
} from "@/features/catalog/schemas";
import { storeIdSchema, storeSchema } from "@/features/catalog/sellers";
import { searchRequestSchema } from "@/features/catalog/slices";
import { searchableCatalogSubcategorySchema } from "./schemas";
import { searchCriteriaSchema } from "./search-query";
import { suggestionOptionSchema } from "./suggestion-scheduler";
const thumbnail = z
  .string()
  .regex(/^\/(?:radar|imagens\/vitrine)\/[a-z]+\.webp$/)
  .optional();
export const optionSchema = suggestionOptionSchema.extend({
  thumbnail,
  revision: z.int().positive().optional(),
  kind: z.enum([
    "category",
    "brand",
    "game",
    "product",
    "configuration",
    "correction",
  ]),
  pixCents: centsSchema.optional(),
});
export type SearchOption = z.infer<typeof optionSchema>;

export const previewSchema = searchRequestSchema.shape.preview.unwrap();
export type Preview = z.infer<typeof previewSchema>;
export const searchInputSchema = searchRequestSchema.shape.query;
export const kinds = [
  "component",
  "peripheral",
  "accessory",
  "desktop",
  "configuration",
] as const;
export const facetKeys = [
  "tipo",
  "categoria",
  "marca",
  "chip",
  "geracao",
  "capacidade",
  "soquete",
  "protocolo",
  "video",
  "potencia",
  "formato",
  "diametro",
  "frequencia",
  "layout",
  "switch",
  "tamanho",
  "conexao",
  "rapid-trigger",
  "peso",
  "taxa-consulta",
  "microfone",
  "bateria",
  "tecnologia",
  "transdutores",
  "sensor",
  "formato-mouse",
  "comprimento",
  "largura",
  "altura",
  "conexoes",
  "ajustes",
  "cpu",
  "gpu",
  "ram",
  "armazenamento",
  "diagonal",
  "resolucao",
  "painel",
  "taxa",
  "sincronizacao",
  "montagem",
  "sistema",
  "composicao",
  "conectividade",
  "finalidade",
  "desempenho",
  "vendedor",
  "beneficio",
] as const;
export type FacetKey = (typeof facetKeys)[number];
const selections = z
  .partialRecord(
    z.enum(facetKeys),
    z.array(z.string().trim().min(1).max(96)).max(64),
  )
  .refine(
    (value) =>
      value.tipo?.every((v) => z.enum(kinds).safeParse(v).success) ?? true,
  );
export const selectionOriginSchema = z.enum(["bancada", "guiado"]);
export const commercialSchema = z
  .strictObject({
    scenario: z.literal("comparacao").optional(),
    origin: selectionOriginSchema.optional(),
    stores: z.array(storeIdSchema).optional(),
    facets: selections.optional(),
    page: z.int().positive().optional(),
    minPriceCents: centsSchema.optional(),
    maxPriceCents: centsSchema.optional(),
    inStock: z.boolean().optional(),
    offersOnly: z.boolean().optional(),
    order: z.enum(["price-asc", "price-desc", "name", "discount"]).optional(),
  })
  .refine(
    (f) =>
      !f.minPriceCents ||
      !f.maxPriceCents ||
      f.minPriceCents <= f.maxPriceCents,
    "Faixa inválida",
  );
export type CommercialFilters = z.infer<typeof commercialSchema>;
export const storeOptionSchema = storeSchema.pick({ id: true, name: true });
const resultItem = modelSchema.pick({ id: true, name: true }).extend({
  thumbnail,
  highlight: z.boolean().optional(),
  ...presentedBenefits,
  kind: z.enum(kinds),
  fps: z.number().positive().optional(),
  preset: z.string().optional(),
  referenceCents: centsSchema.optional(),
  attributes: z.partialRecord(z.enum(facetKeys), z.string()).optional(),
  familyId: modelSchema.shape.id.optional(),
  brand: modelSchema.shape.name.optional(),
  category: z.union([modelSchema.shape.role, otherCategorySchema]).optional(),
  subcategory: searchableCatalogSubcategorySchema.optional(),
  otherStoreCount: z.int().nonnegative().optional(),
  offerId: offerSchema.shape.id.optional(),
  offerSelection: presentedOfferSchema.shape.selection.optional(),
  seller: presentedOfferSchema.shape.offer.shape.seller.optional(),
  store: modelSchema.shape.name.optional(),
  desktopComparison: desktopComparisonSchema.optional(),
  hardwareRevision: modelSchema.shape.name.optional(),
  revision: z.int().positive().optional(),
  pixCents: centsSchema.optional(),
  summary: z.string().optional(),
});
export type ResultItem = z.infer<typeof resultItem>;
export const resultSchema = z.strictObject({
  query: searchInputSchema,
  filters: commercialSchema,
  stores: z.array(storeOptionSchema),
  sellerLabels: z.record(z.string(), z.string()).optional(),
  criteria: searchCriteriaSchema,
  items: z.array(resultItem),
  emptyReason: z.enum(["stock", "filters", "text"]).optional(),
  total: z.int().nonnegative(),
  counts: z.partialRecord(
    z.enum(facetKeys),
    z.record(z.string(), z.int().nonnegative()),
  ),
  storeCounts: z.record(z.string(), z.int().nonnegative()),
  stockCount: z.int().nonnegative(),
  hasDiscount: z.boolean(),
  brands: z.array(modelSchema.shape.name),
  game: gameSchema.optional(),
  correction: searchInputSchema.optional(),
});
export type SearchResult = z.infer<typeof resultSchema>;
export const filterPreviewSchema = resultSchema.omit({ items: true });
export type FilterPreview = z.infer<typeof filterPreviewSchema>;
export function filterPreview(result: SearchResult) {
  return filterPreviewSchema.strip().parse(result);
}

export const offerResponseSchema = z.strictObject({
  status: z.enum(["available", "confirmed", "changed", "unavailable"]),
  offers: z.array(presentedOfferSchema),
});
export type OfferResponse = z.infer<typeof offerResponseSchema>;
