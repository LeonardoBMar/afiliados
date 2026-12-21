import { evaluateTowers, overBudget } from "@/features/catalog/availability";
import { readCatalog } from "@/features/catalog/read";
import { guidedRequestSchema } from "@/features/catalog/schemas";
import { profileRequest } from "@/features/catalog/slices";
import { recommendationSchema } from "./schemas";
import type { CatalogSource } from "@/features/catalog/read";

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
