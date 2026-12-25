import { z } from "zod";
import { technicalSourceSchema } from "./specifications";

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
  watts: z.number().nonnegative().finite(),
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
  demand?: Demand;
};

type DemandEvidence = {
  modelId: string;
  quantity: number;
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

// A quantidade já está na unidade da evidência, por peça ou conjunto vendido.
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
  let watts = 0;
  for (const { modelId, quantity, demand } of items) {
    if (!demand || demand.scenarioId !== scenario.id) {
      missing.push(modelId);
      continue;
    }

    const itemWatts = demand.watts * quantity;
    evidence.push({ modelId, quantity, demand, watts: itemWatts });
    watts = z
      .number()
      .finite()
      .parse(watts + itemWatts);
  }

  if (evidence.length === 0) {
    return { coverage: "unavailable", missing, evidence };
  }

  return {
    coverage: missing.length === 0 ? "complete" : "partial",
    watts,
    missing,
    evidence,
  };
}
