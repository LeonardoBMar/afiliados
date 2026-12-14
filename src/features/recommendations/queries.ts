import { z } from "zod";
import { recommendationSchema } from "./schemas";
import {
  catalogSchema,
  guidedRequestSchema,
  type Catalog,
  type GuidedRequest,
} from "../catalog/schemas";
import { evaluateTowers, overBudget } from "../catalog/availability";

function quote(catalog: Catalog, request: GuidedRequest, now: number) {
  const availability = evaluateTowers(catalog, request, now);
  if (availability.status === "unavailable") return availability;
  const { towers } = availability;
  const selected = towers.find(
    (candidate) => candidate.totalCents <= request.budgetCents,
  );
  if (!selected) return overBudget(towers, request.budgetCents);
  return { status: "recommended", configuration: selected } as const;
}

// A DAL futura fornece o mesmo contrato de leitura. A UI recebe só os dados públicos.
export function createRecommendationQuery(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (input: unknown) => {
    const request = guidedRequestSchema.parse(input);
    const catalog = catalogSchema.parse(await load());
    return recommendationSchema.parse(
      quote(catalog, request, z.date().parse(clock()).getTime()),
    );
  };
}
