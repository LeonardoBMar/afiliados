import { z } from "zod";
import { recommendationSchema } from "./schemas";
import { catalogSchema, guidedRequestSchema } from "../catalog/schemas";
import { evaluateTowers, overBudget } from "../catalog/availability";

export function recommendFromAvailability(
  availability: ReturnType<typeof evaluateTowers>,
  budgetCents: number,
) {
  if (availability.status === "unavailable") return availability;
  const { towers } = availability;
  const selected = towers.find(
    (candidate) => candidate.totalCents <= budgetCents,
  );
  if (!selected) return overBudget(towers, budgetCents);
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
    const availability = evaluateTowers(
      catalog,
      request,
      z.date().parse(clock()).getTime(),
    );
    return recommendationSchema.parse(
      recommendFromAvailability(availability, request.budgetCents),
    );
  };
}
