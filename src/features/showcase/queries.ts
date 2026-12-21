import { evaluateTowers, overBudget } from "@/features/catalog/availability";
import { readCatalog } from "@/features/catalog/read";
import { isSimulatedReference } from "@/features/catalog/schemas";
import { profileRequest } from "@/features/catalog/slices";
import { pricedShowcaseSchema, showcaseFiltersSchema } from "./schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { CatalogSource } from "@/features/catalog/read";

const comparisonFields = [
  "methodology",
  "gameVersion",
  "preset",
  "upscaling",
  "frameGeneration",
] as const;

function knownCondition(value?: string) {
  return value !== undefined && value !== "unknown";
}

type GamingTower = AvailableTower & {
  profile: Extract<AvailableTower["profile"], { game: string }>;
};

function highlights(towers: GamingTower[]) {
  const [balanced] = towers;
  if (!balanced) return [];
  const cheapest = towers.reduce((best, tower) =>
    tower.totalCents < best.totalCents ||
    (tower.totalCents === best.totalCents && tower.id < best.id)
      ? tower
      : best,
  );
  const benchmark = balanced.profile.benchmark;
  const comparable =
    benchmark !== undefined &&
    comparisonFields.every((field) => knownCondition(benchmark[field])) &&
    towers.every(
      ({ profile: { benchmark: other } }) =>
        other !== undefined &&
        isSimulatedReference(other) === isSimulatedReference(benchmark) &&
        comparisonFields.every((field) => other[field] === benchmark[field]),
    );
  const cards = [card(balanced, "Equilibrada", comparable)];
  if (cheapest.id !== balanced.id)
    cards.unshift(card(cheapest, "Essencial", comparable));
  if (comparable) {
    function fps(tower: GamingTower) {
      return tower.profile.benchmark?.fps ?? 0;
    }
    const fastest = towers.reduce((best, tower) =>
      fps(tower) > fps(best) ? tower : best,
    );
    if (
      !cards.some((card) => card.id === fastest.id) &&
      towers.every((tower) => tower === fastest || fps(tower) < fps(fastest))
    )
      cards.push(card(fastest, "Desempenho", comparable));
  }
  return cards.length === 1
    ? [card(balanced, "Configuração disponível", comparable)]
    : cards;
}

function card(
  { id, revision, name, profile, totalCents, items }: GamingTower,
  label: string,
  comparable: boolean,
) {
  return {
    id,
    revision,
    name,
    profile: comparable ? profile : { ...profile, benchmark: undefined },
    totalCents,
    label,
    items: items.map(({ model, quantity, offers }) => ({
      model,
      quantity,
      subtotalCents: offers[0]?.pixCents,
    })),
  };
}

export function createShowcaseQuery(
  load: CatalogSource["load"],
  clock: () => Date,
) {
  return async (input: unknown) => {
    const filters = showcaseFiltersSchema.parse(input);
    const { catalog, now } = await readCatalog(
      { load, clock },
      profileRequest(filters),
    );
    const availability = evaluateTowers(catalog, filters, now);
    if (availability.status === "unavailable")
      return pricedShowcaseSchema.parse(
        availability.reason === "empty-catalog"
          ? { status: "empty" }
          : availability,
      );
    const { towers } = availability;
    const { budgetCents } = filters;
    const eligible = towers.filter(
      (tower) => budgetCents === undefined || tower.totalCents <= budgetCents,
    );
    if (!eligible.length && budgetCents !== undefined)
      return pricedShowcaseSchema.parse(overBudget(towers, budgetCents));
    return pricedShowcaseSchema.parse({
      status: "available",
      cards: highlights(
        eligible.filter(
          (tower): tower is GamingTower =>
            tower.profile.purpose !== "study-work",
        ),
      ),
    });
  };
}
