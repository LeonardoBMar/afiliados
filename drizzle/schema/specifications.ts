import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  integer,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { modelSchema } from "../../src/features/catalog/schemas";
import {
  catalog,
  category,
  enumValues,
  models,
  technicalSources,
  trimText,
} from "./catalog";

export const factState = catalog.enum("fact_state", [
  "present",
  "absent",
  "not-applicable",
  "unknown",
]);
export const inclusionRole = catalog.enum(
  "inclusion_role",
  enumValues(modelSchema.shape.included.unwrap().element.options),
);

export const modelSpecRevisions = catalog
  .table(
    "model_spec_revisions",
    {
      modelId: text("model_id")
        .notNull()
        .references(() => models.id),
      revision: integer().notNull(),
      createdBy: uuid("created_by").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
      publishedAt: timestamp("published_at", { withTimezone: true }),
      publishedBy: uuid("published_by"),
      withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
      withdrawnBy: uuid("withdrawn_by"),
    },
    (t) => [
      primaryKey({ columns: [t.modelId, t.revision] }),
      check("revision_positive", sql`${t.revision}>0`),
      check(
        "revision_dates",
        sql`isfinite(${t.createdAt}) AND ${t.createdAt} <= statement_timestamp()
        AND (${t.publishedAt} IS NULL OR ${t.publishedAt} BETWEEN ${t.createdAt} AND statement_timestamp())
        AND (${t.withdrawnAt} IS NULL OR (${t.publishedAt} IS NOT NULL
          AND ${t.withdrawnAt} BETWEEN ${t.publishedAt} AND statement_timestamp()))`,
      ),
      check(
        "revision_authors",
        sql`(${t.publishedAt} IS NULL) = (${t.publishedBy} IS NULL)
          AND (${t.withdrawnAt} IS NULL) = (${t.withdrawnBy} IS NULL)`,
      ),
      uniqueIndex("one_current_revision")
        .on(t.modelId)
        .where(sql`${t.publishedAt} IS NOT NULL AND ${t.withdrawnAt} IS NULL`),
    ],
  )
  .enableRLS();

function revisionKey() {
  return { modelId: text("model_id").notNull(), revision: integer().notNull() };
}
type RevisionKey = { modelId: AnyPgColumn; revision: AnyPgColumn };
function revisionReference(t: RevisionKey) {
  return foreignKey({
    columns: [t.modelId, t.revision],
    foreignColumns: [modelSpecRevisions.modelId, modelSpecRevisions.revision],
  });
}
function specKeys(t: RevisionKey & { category: AnyPgColumn }) {
  return [
    primaryKey({ columns: [t.modelId, t.revision] }),
    revisionReference(t),
    foreignKey({
      columns: [t.modelId, t.category],
      foreignColumns: [models.id, models.category],
    }),
  ];
}
function source(name: string) {
  return text(name).references(() => technicalSources.id);
}
function state(name: string) {
  return factState(name).notNull().default("unknown");
}
function evidence(
  value: AnyPgColumn,
  status: AnyPgColumn,
  origin: AnyPgColumn,
) {
  return check(
    value.name + "_evidence",
    sql`(${status} = 'present') = (${value} IS NOT NULL)
 AND (${status} = 'unknown' OR ${origin} IS NOT NULL)`,
  );
}

export const modelInclusions = catalog
  .table(
    "model_inclusions",
    {
      ...revisionKey(),
      role: inclusionRole().notNull(),
      state: state("state"),
      sourceId: source("source_id"),
    },
    (t) => [
      primaryKey({ columns: [t.modelId, t.revision, t.role] }),
      revisionReference(t),
      check(
        "inclusion_source",
        sql`${t.state} = 'unknown' OR ${t.sourceId} IS NOT NULL`,
      ),
    ],
  )
  .enableRLS();

function socketColumns() {
  return {
    socket: text(),
    socketState: state("socket_state"),
    socketSourceId: source("socket_source_id"),
  };
}
export const cpuSpecs = catalog
  .table(
    "cpu_specs",
    {
      ...revisionKey(),
      category: category()
        .generatedAlwaysAs(sql`'cpu'::kurotech.category`)
        .notNull(),
      ...socketColumns(),
    },
    (t) => [
      ...specKeys(t),
      evidence(t.socket, t.socketState, t.socketSourceId),
      check("socket_nonempty", sql`${trimText(t.socket)} <> ''`),
    ],
  )
  .enableRLS();

export const motherboardSpecs = catalog
  .table(
    "motherboard_specs",
    {
      ...revisionKey(),
      category: category()
        .generatedAlwaysAs(sql`'motherboard'::kurotech.category`)
        .notNull(),
      ...socketColumns(),
      memorySlots: integer("memory_slots"),
      memorySlotsState: state("memory_slots_state"),
      memorySlotsSourceId: source("memory_slots_source_id"),
    },
    (t) => [
      ...specKeys(t),
      evidence(t.socket, t.socketState, t.socketSourceId),
      check("socket_nonempty", sql`${trimText(t.socket)} <> ''`),
      evidence(t.memorySlots, t.memorySlotsState, t.memorySlotsSourceId),
      check("positive_slots", sql`${t.memorySlots} > 0`),
    ],
  )
  .enableRLS();

export const memorySpecs = catalog
  .table(
    "memory_specs",
    {
      ...revisionKey(),
      category: category()
        .generatedAlwaysAs(sql`'memory'::kurotech.category`)
        .notNull(),
      generation: text(),
      generationState: state("generation_state"),
      generationSourceId: source("generation_source_id"),
      moduleCapacityGb: integer("module_capacity_gb"),
      moduleCapacityGbState: state("module_capacity_gb_state"),
      moduleCapacityGbSourceId: source("module_capacity_gb_source_id"),
      transferRateMts: integer("transfer_rate_mts"),
      transferRateMtsState: state("transfer_rate_mts_state"),
      transferRateMtsSourceId: source("transfer_rate_mts_source_id"),
    },
    (t) => [
      ...specKeys(t),
      evidence(t.generation, t.generationState, t.generationSourceId),
      evidence(
        t.moduleCapacityGb,
        t.moduleCapacityGbState,
        t.moduleCapacityGbSourceId,
      ),
      evidence(
        t.transferRateMts,
        t.transferRateMtsState,
        t.transferRateMtsSourceId,
      ),
      check(
        "memory_values",
        sql`${trimText(t.generation)} <> '' AND ${t.moduleCapacityGb} > 0 AND ${t.transferRateMts} > 0`,
      ),
    ],
  )
  .enableRLS();
