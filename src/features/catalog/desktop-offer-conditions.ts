import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import {
  desktopRevisionSchema,
  desktopSourceSchema,
  isDesktopModel,
  revisionKey,
  validateDesktopRevision,
} from "./desktop-composition";
import { catalogItemSchema, modelSchema, offerSchema } from "./schemas";
import { sellerDirectory, sellerIdSchema, storeIdSchema } from "./sellers";
import type { DesktopRevision } from "./desktop-composition";
import type { ProductCatalog } from "./products";
import type { Offer } from "./schemas";
import type { Seller } from "./sellers";

const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;

export const desktopAssemblySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("configured") }),
  z.strictObject({ status: z.literal("without-os") }),
  z.strictObject({
    status: z.literal("partial-assembly"),
    pendingInstallations: z
      .array(modelSchema.shape.role)
      .min(1)
      .refine(hasUniqueValues, "Instalação pendente duplicada"),
    notes: text.optional(),
  }),
  z.strictObject({ status: z.literal("separate-parts") }),
  z.strictObject({ status: z.literal("unconfirmed") }),
]);

export const desktopOperatingSystemSchema = z.discriminatedUnion("installed", [
  z.strictObject({
    installed: z.literal("present"),
    name: text,
    usability: z.enum(["usable", "requires-setup", "unknown"]),
    license: z
      .enum(["licensed", "trial", "unlicensed", "free-open-source", "unknown"])
      .default("unknown"),
    licenseDetail: text.optional(),
  }),
  z.strictObject({
    installed: z.literal("absent"),
    usability: z
      .literal("requires-installation")
      .default("requires-installation"),
    license: z.enum(["not-applicable", "unknown"]).default("not-applicable"),
  }),
  z.strictObject({
    installed: z.literal("unknown"),
    usability: z.literal("unknown").default("unknown"),
    license: z.literal("unknown").default("unknown"),
  }),
]);

export const desktopBundleSlotSchema = z.enum(["monitor", "keyboard", "mouse"]);

export const desktopBundleItemSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("included"),
    modelId: text.optional(),
    description: text.optional(),
  }),
  z.strictObject({ status: z.literal("excluded") }),
  z.strictObject({ status: z.literal("unknown") }),
]);

export const desktopBundleContentsSchema = z.strictObject({
  monitor: desktopBundleItemSchema,
  keyboard: desktopBundleItemSchema,
  mouse: desktopBundleItemSchema,
});

export type DesktopAssembly = z.infer<typeof desktopAssemblySchema>;
export type DesktopOperatingSystem = z.infer<
  typeof desktopOperatingSystemSchema
>;
export type DesktopBundleSlot = z.infer<typeof desktopBundleSlotSchema>;
export type DesktopBundleItem = z.infer<typeof desktopBundleItemSchema>;
export type DesktopBundleContents = z.infer<typeof desktopBundleContentsSchema>;

export const desktopOfferConditionSchema = z
  .strictObject({
    offerId: text,
    desktopId: text,
    revision: positive,
    storeId: storeIdSchema,
    sellerId: sellerIdSchema,
    assembly: desktopAssemblySchema,
    operatingSystem: desktopOperatingSystemSchema,
    bundle: desktopBundleContentsSchema,
    warranty: text.optional(),
    source: desktopSourceSchema
      .extend({ kind: z.literal("seller") })
      .optional(),
  })
  .superRefine(validateOfferConditionCoherence);

export const desktopListingSchema = z.strictObject({
  revision: desktopRevisionSchema,
  baseline: desktopRevisionSchema.optional(),
  conditions: z.array(desktopOfferConditionSchema),
});
export type DesktopOfferCondition = z.infer<typeof desktopOfferConditionSchema>;

export function desktopModelIds(
  listings: readonly z.infer<typeof desktopListingSchema>[],
) {
  const ids = new Set<string>();
  for (const { revision, conditions } of listings) {
    for (const item of revision.composition.items) ids.add(item.modelId);
    const contents = conditions.flatMap(({ bundle }) => Object.values(bundle));
    for (const item of contents) {
      if (item.status === "included" && item.modelId) ids.add(item.modelId);
    }
  }
  return ids;
}

export type DesktopBundlePeripheral = Extract<
  ProductCatalog["models"][number],
  { kind: string }
> & {
  kind: "peripheral";
  category: DesktopBundleSlot;
};

export type ResolvedDesktopBundlePeripheral = {
  slot: DesktopBundleSlot;
  model?: DesktopBundlePeripheral;
  description?: string;
};

export type ResolvedDesktopOfferCondition = {
  offer: Offer;
  seller: Seller;
  condition: DesktopOfferCondition;
  packagePixCents: number;
  includedPeripherals: ResolvedDesktopBundlePeripheral[];
};

type ValidationContext = {
  models: ReadonlyMap<string, ProductCatalog["models"][number]>;
  offers: ReadonlyMap<string, Offer | undefined>;
  findSeller: ReturnType<typeof sellerDirectory>;
  revisions: ReadonlyMap<string, DesktopRevision | undefined>;
};

type IssueReporter = (path: (string | number)[], message: string) => void;

function indexUnique<T>(items: readonly T[], key: (item: T) => string) {
  const index = new Map<string, T | undefined>();
  for (const item of items) {
    const id = key(item);
    index.set(id, index.has(id) ? undefined : item);
  }
  return index;
}

function validateOfferConditionCoherence(
  {
    assembly,
    operatingSystem,
  }: { assembly: DesktopAssembly; operatingSystem: DesktopOperatingSystem },
  ctx: z.RefinementCtx,
) {
  function fail(field: "installed" | "usability", message: string) {
    ctx.addIssue({ code: "custom", path: ["operatingSystem", field], message });
  }
  if (
    assembly.status === "without-os" &&
    operatingSystem.installed !== "absent"
  )
    fail(
      "installed",
      "Montado sem sistema exige ausência de sistema instalado",
    );
  if (assembly.status === "configured") {
    if (operatingSystem.installed !== "present")
      fail("installed", "Montado e configurado exige sistema instalado");
    else if (operatingSystem.usability !== "usable")
      fail("usability", "Montado e configurado exige sistema utilizável");
  }
  if (
    assembly.status === "separate-parts" &&
    operatingSystem.installed === "present"
  )
    fail("installed", "Peças separadas não podem declarar sistema instalado");
}

function createValidationContext(
  catalog: ProductCatalog,
  revisions: readonly DesktopRevision[],
): ValidationContext {
  return {
    models: new Map(catalog.models.map((model) => [model.id, model])),
    offers: indexUnique(catalog.offers, (offer) => offer.id),
    findSeller: sellerDirectory(catalog.stores),
    revisions: indexUnique(revisions, revisionKey),
  };
}

function isSlotPeripheral(
  model: ProductCatalog["models"][number],
  slot: DesktopBundleSlot,
): model is DesktopBundlePeripheral {
  return (
    "kind" in model && model.kind === "peripheral" && model.category === slot
  );
}

function validateOfferAndSeller(
  context: ValidationContext,
  condition: DesktopOfferCondition,
  fail: IssueReporter,
) {
  const seller = context.findSeller({
    storeId: condition.storeId,
    sellerId: condition.sellerId,
  });
  if (!seller) fail(["sellerId"], "Vendedor inexistente na plataforma");
  const offer = context.offers.get(condition.offerId);
  if (!offer) {
    fail(["offerId"], "Oferta inexistente ou duplicada no catálogo");
    return;
  }
  if (offer.modelId !== condition.desktopId)
    fail(["desktopId"], "Oferta não corresponde ao PC montado informado");
  if (offer.storeId !== condition.storeId)
    fail(["storeId"], "Oferta não corresponde à loja informada");
  if (offer.sellerId !== condition.sellerId)
    fail(["sellerId"], "Oferta não corresponde ao vendedor informado");
  if (offer.quantity !== 1)
    fail(["offerId"], "Oferta de PC montado exige quantidade 1");
}

function validateBundlePeripherals(
  models: ReadonlyMap<string, ProductCatalog["models"][number]>,
  bundle: DesktopBundleContents,
  fail: IssueReporter,
) {
  for (const slot of desktopBundleSlotSchema.options) {
    const item = bundle[slot];
    if (item.status !== "included" || item.modelId === undefined) continue;
    const model = models.get(item.modelId);
    const path = ["bundle", slot, "modelId"];
    if (!model) fail(path, "Periférico inexistente no catálogo");
    else if (!isSlotPeripheral(model, slot))
      fail(path, "Modelo não corresponde ao periférico do slot informado");
  }
}

function physicalComponentRoles(
  models: ValidationContext["models"],
  { items, gaps }: DesktopRevision["composition"],
) {
  const roles = new Set([...items, ...gaps].map(({ role }) => role));
  const processor = items.find((item) => item.role === "cpu");
  const cpu = processor && models.get(processor.modelId);
  if (
    cpu &&
    "role" in cpu &&
    cpu.role === "cpu" &&
    cpu.technical.cooler.state === "present" &&
    cpu.included.includes("cooling")
  ) {
    roles.add("cooling");
  }
  return roles;
}

function validateConditionAgainstCatalog(
  context: ValidationContext,
  condition: DesktopOfferCondition,
  ctx: z.RefinementCtx,
) {
  function fail(path: (string | number)[], message: string) {
    ctx.addIssue({ code: "custom", path, message });
  }
  if (!isDesktopModel(context.models.get(condition.desktopId)))
    fail(["desktopId"], "PC montado inexistente no catálogo");
  const revision = context.revisions.get(revisionKey(condition));
  if (!revision)
    fail(["revision"], "Revisão do PC montado inexistente ou duplicada");
  else if (condition.assembly.status === "partial-assembly") {
    const physicalRoles = physicalComponentRoles(
      context.models,
      revision.composition,
    );
    condition.assembly.pendingInstallations.forEach((role, index) => {
      if (!physicalRoles.has(role))
        fail(
          ["assembly", "pendingInstallations", index],
          "Componente pendente ausente da revisão",
        );
    });
  }
  validateOfferAndSeller(context, condition, fail);
  validateBundlePeripherals(context.models, condition.bundle, fail);
}

function conditionValidator(context: ValidationContext) {
  return desktopOfferConditionSchema.superRefine((condition, ctx) =>
    validateConditionAgainstCatalog(context, condition, ctx),
  );
}

export function validateDesktopOfferCondition(
  catalog: ProductCatalog,
  revisions: readonly DesktopRevision[],
  input: unknown,
) {
  const context = createValidationContext(catalog, revisions);
  return conditionValidator(context).safeParse(input);
}

export function validateDesktopOfferConditions(
  catalog: ProductCatalog,
  revisions: readonly DesktopRevision[],
  input: unknown,
) {
  const context = createValidationContext(catalog, revisions);
  return z
    .array(conditionValidator(context))
    .refine(
      (conditions) =>
        hasUniqueValues(conditions.map((condition) => condition.offerId)),
      "Condição duplicada para a mesma oferta",
    )
    .safeParse(input);
}

function resolveIncludedPeripherals(
  models: ReadonlyMap<string, ProductCatalog["models"][number]>,
  bundle: DesktopBundleContents,
): ResolvedDesktopBundlePeripheral[] {
  const resolved: ResolvedDesktopBundlePeripheral[] = [];
  for (const slot of desktopBundleSlotSchema.options) {
    const item = bundle[slot];
    if (item.status !== "included") continue;
    const model = item.modelId ? models.get(item.modelId) : undefined;
    const entry: ResolvedDesktopBundlePeripheral = { slot };
    if (model && isSlotPeripheral(model, slot)) entry.model = model;
    if (item.description !== undefined) entry.description = item.description;
    resolved.push(entry);
  }
  return resolved;
}

export function resolveDesktopOfferCondition(
  catalog: ProductCatalog,
  revisions: readonly DesktopRevision[],
  conditions: readonly DesktopOfferCondition[],
  offerId: string,
): ResolvedDesktopOfferCondition | undefined {
  return indexDesktopOfferConditions(catalog, revisions, conditions)(offerId);
}

export function indexDesktopOfferConditions(
  catalog: ProductCatalog,
  revisions: readonly DesktopRevision[],
  conditions: readonly DesktopOfferCondition[],
) {
  const context = createValidationContext(catalog, revisions);
  const byId = indexUnique(conditions, (condition) => condition.offerId);
  const validator = conditionValidator(context);
  const validated = new Map<DesktopRevision, boolean>();
  return (offerId: string): ResolvedDesktopOfferCondition | undefined => {
    const candidate = byId.get(offerId);
    if (!candidate) return undefined;
    const parsed = validator.safeParse(candidate);
    if (!parsed.success) return undefined;
    const revision = context.revisions.get(revisionKey(parsed.data));
    if (!revision) return undefined;
    if (!validated.has(revision))
      validated.set(
        revision,
        validateDesktopRevision(catalog, revision).success,
      );
    if (!validated.get(revision)) return undefined;
    const parsedOffer = offerSchema.safeParse(context.offers.get(offerId));
    if (!parsedOffer.success) return undefined;
    const offer = parsedOffer.data;
    const seller = context.findSeller(offer);
    if (!seller) return undefined;
    return {
      offer,
      seller,
      condition: parsed.data,
      packagePixCents: offer.pixCents,
      includedPeripherals: resolveIncludedPeripherals(
        context.models,
        parsed.data.bundle,
      ),
    };
  };
}
