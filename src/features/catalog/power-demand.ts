import { z } from "zod";
import {
  hasUnitQuantityEvidence,
  technicalSourceSchema,
  unitQuantity,
} from "./specifications";
import type { kitSourceEvidenceSchema } from "./specifications";

const description = z.string().trim().min(1);

export const powerScenarioSchema = z.strictObject({
  id: description,
  load: description,
  methodology: z.discriminatedUnion("state", [
    z.strictObject({
      state: z.literal("validated"),
      description,
      source: technicalSourceSchema,
    }),
    z.strictObject({
      state: z.literal("unverified"),
      description: description.optional(),
      source: technicalSourceSchema.optional(),
    }),
  ]),
});

export const demandSchema = z.strictObject({
  watts: z.number().nonnegative().multipleOf(0.001),
  basis: z.enum(["measured", "declared-limit", "conservative-estimate"]),
  scope: z.enum(["unit", "sold-set"]),
  scenarioId: description,
  source: technicalSourceSchema,
});

type PowerScenario = z.infer<typeof powerScenarioSchema>;
type Demand = z.infer<typeof demandSchema>;

type DemandItem = {
  modelId: string;
  quantity: number;
  unitsPerKit?: number;
  kitSource?: z.infer<typeof kitSourceEvidenceSchema>;
  demand?: Demand;
};

type DemandEvidence = {
  modelId: string;
  quantity: number;
  unitsPerKit?: number;
  kitSource?: z.infer<typeof technicalSourceSchema>;
  demand: Demand;
  watts: number;
};

type PowerDemand = {
  missing: string[];
  evidence: DemandEvidence[];
} & (
  | { coverage: "complete" | "partial"; watts: number }
  | { coverage: "unavailable"; watts?: never }
);

function demandQuantity(item: DemandItem, scope: Demand["scope"]) {
  if (scope === "sold-set") return item.quantity;
  if (hasUnitQuantityEvidence(item))
    return unitQuantity(item.quantity, item.unitsPerKit);
}

export function estimatePowerDemand(
  scenario: PowerScenario,
  items: DemandItem[],
): PowerDemand {
  if (scenario.methodology.state === "unverified") {
    return {
      coverage: "unavailable",
      missing: items.map(({ modelId }) => modelId),
      evidence: [],
    };
  }

  const evidence: DemandEvidence[] = [];
  const missing: string[] = [];
  let milliwatts = 0;
  for (const item of items) {
    const { modelId, quantity, unitsPerKit, kitSource, demand } = item;
    if (!demand || demand.scenarioId !== scenario.id) {
      missing.push(modelId);
      continue;
    }
    const countedQuantity = demandQuantity(item, demand.scope);
    if (countedQuantity === undefined) {
      missing.push(modelId);
      continue;
    }

    const itemMilliwatts = Math.round(demand.watts * 1000) * countedQuantity;
    milliwatts = z.int().parse(milliwatts + itemMilliwatts);
    evidence.push({
      modelId,
      quantity,
      unitsPerKit,
      kitSource: kitSource ?? undefined,
      demand,
      watts: itemMilliwatts / 1000,
    });
  }

  if (evidence.length === 0) {
    return { coverage: "unavailable", missing, evidence };
  }

  return {
    coverage: missing.length === 0 ? "complete" : "partial",
    watts: milliwatts / 1000,
    missing,
    evidence,
  };
}
