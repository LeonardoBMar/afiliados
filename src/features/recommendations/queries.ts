import { profileRequest } from "../catalog/slices";
import { readCatalog, type CatalogSource } from "../catalog/read";
import { recommendationSchema } from "./schemas";
import { guidedRequestSchema } from "../catalog/schemas";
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

export async function readRecommendation(
  input: unknown,
  source: CatalogSource,
) {
  const request = guidedRequestSchema.parse(input);
  const { catalog, now } = await readCatalog(source, profileRequest(request));
  const availability = evaluateTowers(catalog, request, now);
  return {
    catalog,
    recommendation: recommendationSchema.parse(
      recommendFromAvailability(availability, request.budgetCents),
    ),
  };
}

// A DAL futura fornece o mesmo contrato de leitura. A UI recebe só os dados públicos.
export function createRecommendationQuery(
  load: CatalogSource["load"],
  clock: () => Date,
) {
  return async (input: unknown) => {
    const { recommendation } = await readRecommendation(input, { load, clock });
    return recommendation;
  };
}
