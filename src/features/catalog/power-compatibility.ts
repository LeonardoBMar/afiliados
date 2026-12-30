import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { compareId } from "./availability";
import {
  checkPowerConnections,
  powerInventorySchema,
  powerRequirementsSchema,
} from "./power-connectors";
import {
  demandSchema,
  estimatePowerDemand,
  powerScenarioSchema,
} from "./power-demand";
import { catalogItemSchema, modelSchema } from "./schemas";
import {
  kitSourceEvidenceSchema,
  powerSupplySpecsSchema,
  storageSpecsSchema,
  technicalSourceSchema,
} from "./specifications";
import { storagePowerSource } from "./storage-compatibility";

const id = modelSchema.shape.id;
const supplySchema = z.object({
  id,
  role: z.literal("powerSupply"),
  technical: powerSupplySpecsSchema
    .pick({ power: true })
    .partial()
    .strip()
    .optional(),
  inventory: powerInventorySchema.optional(),
});
const sizingSchema = z.strictObject({
  scenarioId: id,
  watts: z.int().positive(),
  source: technicalSourceSchema,
  items: z
    .array(catalogItemSchema)
    .min(1)
    .refine((items) => hasUniqueValues(items.map((item) => item.modelId))),
});
const itemSchema = z.object({
  model: z.object({
    id,
    role: modelSchema.shape.role
      .exclude(["powerSupply"])
      .or(z.literal("accessory")),
    unitsPerKit: modelSchema.shape.unitsPerKit,
    kitSource: kitSourceEvidenceSchema,
    technical: storageSpecsSchema.pick({ connection: true }).strip().optional(),
  }),
  quantity: catalogItemSchema.shape.quantity,
  includedIn: z
    .strictObject({ modelId: id, source: technicalSourceSchema })
    .optional(),
  demand: demandSchema.optional(),
  supplySource: technicalSourceSchema.optional(),
  requirements: powerRequirementsSchema.optional(),
});
type Item = z.infer<typeof itemSchema>;
function validInclusions(items: Item[]) {
  const sets = new Set(
    items
      .filter((item) => !item.includedIn && item.demand?.scope === "sold-set")
      .map((item) => item.model.id),
  );
  return items.every(
    (item) => !item.includedIn || sets.has(item.includedIn.modelId),
  );
}
const selectionSchema = z
  .strictObject({
    scenario: powerScenarioSchema,
    supply: supplySchema.nullish(),
    sizing: sizingSchema.optional(),
    items: z
      .array(itemSchema)
      .refine(validInclusions, "Conjunto ausente ou sem evidência conjunta"),
  })
  .refine(({ items, supply }) => {
    const ids = items.map((item) => item.model.id);
    if (supply) ids.push(supply.id);
    return hasUniqueValues(ids);
  }, "Identificador duplicado");
type Selection = z.infer<typeof selectionSchema>;
function sizingFor({ scenario, items, sizing }: Selection) {
  if (
    !sizing ||
    scenario.methodology.state !== "validated" ||
    sizing.scenarioId !== scenario.id
  )
    return;
  const quantities = new Map(
    sizing.items.map((item) => [item.modelId, item.quantity]),
  );
  if (
    quantities.size === items.length &&
    items.every((item) => quantities.get(item.model.id) === item.quantity)
  )
    return sizing;
}
function loadItem({ model, quantity, demand }: Item) {
  return {
    modelId: model.id,
    quantity,
    unitsPerKit: model.unitsPerKit,
    kitSource: model.kitSource,
    demand,
  };
}
function connectionsFor({ model, quantity, requirements }: Item) {
  const modelId = model.id;
  if (model.role !== "storage") return { modelId, quantity, requirements };
  const connection = model.technical?.connection;
  if (!connection) return { modelId, quantity };
  const via = storagePowerSource(connection.format);
  return {
    modelId,
    quantity,
    requirements: powerRequirementsSchema.parse({
      source: connection.source,
      connectors: via === "sata-power" ? [{ standard: via, quantity: 1 }] : [],
    }),
  };
}
function capacityCheck(
  supply: Selection["supply"],
  demand: ReturnType<typeof estimatePowerDemand>,
  sizing: Selection["sizing"],
) {
  const power = supply?.technical?.power;
  if (!supply)
    return {
      status: "pending",
      reason: "missing-supply",
      action: "select-supply",
    } as const;
  if (!power || !("value" in power))
    return {
      status: "unverified",
      reason: "unknown-nominal",
      action: "check-supply-specifications",
    } as const;
  return compareCapacity(power.value, demand, sizing);
}
function compareCapacity(
  nominal: number,
  demand: ReturnType<typeof estimatePowerDemand>,
  sizing: Selection["sizing"],
) {
  if (demand.watts !== undefined && nominal < demand.watts)
    return {
      status: "conflict",
      reason: "below-demand",
      action: "review-power-capacity",
    } as const;
  if (sizing && nominal < sizing.watts)
    return {
      status: "attention",
      reason: "below-recommendation",
      action: "review-power-capacity",
    } as const;
  if (demand.coverage !== "complete")
    return {
      status: "unverified",
      reason: "incomplete-demand",
      action: "verify-load-evidence",
    } as const;
  if (!sizing || sizing.watts < demand.watts)
    return {
      status: "unverified",
      reason: "unknown-sizing",
      action: "verify-sizing",
    } as const;
  return {
    status: "satisfied",
    reason: "sufficient-capacity",
    action: "none",
  } as const;
}
export function checkPowerCompatibility(input: unknown) {
  const selection = selectionSchema.parse(input);
  const { scenario, supply, items } = selection;
  items.sort((a, b) => compareId(a.model.id, b.model.id));
  const loads = items.filter((item) => !item.includedIn);
  const demand = estimatePowerDemand(scenario, loads.map(loadItem));
  const sizing = sizingFor(selection);
  const connections = checkPowerConnections({
    supplyId: supply?.id,
    inventory: supply?.inventory,
    items: items.map(connectionsFor),
  });
  return {
    ruleId: "power-supply",
    version: 1,
    scenario,
    demand,
    nominal: supply?.technical?.power,
    accessorySupplies: items
      .filter((item) => item.model.role === "accessory" && item.supplySource)
      .map((item) => ({ modelId: item.model.id, source: item.supplySource })),
    sizing,
    included: items
      .filter((item) => item.includedIn)
      .map((item) => ({
        modelId: item.model.id,
        quantity: item.quantity,
        includedIn: item.includedIn,
      })),
    capacity: {
      requirement: "power-capacity",
      modelIds: [
        ...items.map((item) => item.model.id),
        ...(supply ? [supply.id] : []),
      ],
      ...capacityCheck(supply, demand, sizing),
    },
    connections,
    quality: "unverified",
    qualityAction: "review-protections-platform-and-tests",
  } as const;
}
export { selectionSchema as powerSelectionSchema };
