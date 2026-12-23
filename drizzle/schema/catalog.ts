import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import {
  coolingTypeSchema,
  modelSchema,
  modelStatusSchema,
  otherCategorySchema,
  storageTypeSchema,
} from "../../src/features/catalog/schemas";
import { technicalSourceSchema } from "../../src/features/catalog/specifications";

export const catalog = pgSchema("kurotech");
// Drizzle Kit 0.31 drops the schema qualifier for object-based enums.
export function enumValues<T extends string>([first, ...rest]: T[]): [
  T,
  ...T[],
] {
  if (first === undefined) throw new Error("Empty catalog enum");
  return [first, ...rest];
}
export const sourceKind = catalog.enum(
  "source_kind",
  enumValues(technicalSourceSchema.shape.kind.options),
);
export const category = catalog.enum(
  "category",
  enumValues([
    ...modelSchema.shape.role.options,
    ...otherCategorySchema.options.flatMap((group) => group.options),
  ]),
);
export const subcategory = catalog.enum(
  "subcategory",
  enumValues([...storageTypeSchema.options, ...coolingTypeSchema.options]),
);
export const status = catalog.enum(
  "model_status",
  enumValues(modelStatusSchema.options),
);
export const identifierKind = catalog.enum("identifier_kind", ["mpn", "gtin"]);

export const technicalSources = catalog
  .table(
    "technical_sources",
    {
      id: text().primaryKey(),
      kind: sourceKind().notNull(),
      reference: text().notNull(),
      locator: text().notNull(),
      version: text(),
      retrievedAt: timestamp("retrieved_at", { withTimezone: true }),
    },
    (t) => [
      check(
        "source_required_text",
        sql`btrim(${t.id}) <> '' AND btrim(${t.reference}) <> '' AND btrim(${t.locator}) <> ''`,
      ),
      check(
        "source_traceability",
        sql`btrim(${t.version}) <> '' AND (${t.version} IS NOT NULL OR ${t.retrievedAt} IS NOT NULL)`,
      ),
    ],
  )
  .enableRLS();

export const productFamilies = catalog
  .table(
    "product_families",
    {
      id: text().primaryKey(),
      brand: text(),
      name: text().notNull(),
    },
    (t) => [
      check(
        "family_text",
        sql`btrim(${t.id}) <> '' AND btrim(${t.name}) <> '' AND btrim(${t.brand}) <> ''`,
      ),
    ],
  )
  .enableRLS();

export const models = catalog
  .table(
    "models",
    {
      id: text().primaryKey(),
      familyId: text("family_id")
        .notNull()
        .references(() => productFamilies.id),
      category: category().notNull(),
      subcategory: subcategory(),
      title: text().notNull(),
      hardwareRevision: text("hardware_revision"),
      color: text(),
      status: status().notNull().default("draft"),
      lockVersion: integer("lock_version").notNull().default(1),
      unitsPerKit: integer("units_per_kit"),
      kitSourceId: text("kit_source_id").references(() => technicalSources.id),
    },
    (t) => [
      unique("model_identity_category").on(t.id, t.category),
      index("models_family_status").on(t.familyId, t.status),
      check(
        "model_text",
        sql`btrim(${t.id}) <> '' AND btrim(${t.title}) <> '' AND btrim(${t.hardwareRevision}) <> '' AND btrim(${t.color}) <> ''`,
      ),
      check("model_version", sql`${t.lockVersion} > 0`),
      check(
        "model_kit",
        sql`(${t.unitsPerKit} IS NULL) = (${t.kitSourceId} IS NULL) AND ${t.unitsPerKit} >= 2`,
      ),
      check(
        "model_subcategory",
        sql`CASE ${t.category}
 WHEN 'storage' THEN ${t.subcategory} IS NOT NULL AND ${t.subcategory} IN ('ssd','hdd')
 WHEN 'cooling' THEN ${t.subcategory} IS NOT NULL AND ${t.subcategory} IN ('air-cooler','liquid-cooler','fan')
 ELSE ${t.subcategory} IS NULL END`,
      ),
    ],
  )
  .enableRLS();

export const modelIdentifiers = catalog
  .table(
    "model_identifiers",
    {
      modelId: text("model_id")
        .notNull()
        .references(() => models.id),
      kind: identifierKind().notNull(),
      value: text().notNull(),
      normalized: text()
        .generatedAlwaysAs(sql`upper(btrim(value))`)
        .notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.modelId, t.kind, t.normalized] }),
      check("identifier_nonempty", sql`${t.normalized} <> ''`),
      index("identifier_lookup").on(t.kind, t.normalized),
    ],
  )
  .enableRLS();
