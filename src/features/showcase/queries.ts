import { z } from "zod";
import {
  evaluateTowers,
  overBudget,
  type AvailableTower,
} from "../catalog/availability";
import { catalogSchema, isSimulatedReference } from "../catalog/schemas";
import { showcaseFiltersSchema, showcaseSchema } from "./schemas";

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
    knownCondition(benchmark.methodology) &&
    knownCondition(benchmark.gameVersion) &&
    knownCondition(benchmark.preset) &&
    knownCondition(benchmark.upscaling) &&
    knownCondition(benchmark.frameGeneration) &&
    towers.every(
      ({ profile }) =>
        profile.benchmark?.preset === benchmark.preset &&
        profile.benchmark.gameVersion === benchmark.gameVersion &&
        profile.benchmark.upscaling === benchmark.upscaling &&
        profile.benchmark.frameGeneration === benchmark.frameGeneration &&
        isSimulatedReference(profile.benchmark) ===
          isSimulatedReference(benchmark) &&
        profile.benchmark.methodology === benchmark.methodology,
    );
  const cards = [card(balanced, "Equilibrada", comparable)];
  if (cheapest.id !== balanced.id)
    cards.unshift(card(cheapest, "Essencial", comparable));
  if (comparable) {
    const fps = (tower: GamingTower) => tower.profile.benchmark?.fps ?? 0;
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
    items: items.map(({ model, quantity }) => ({ model, quantity })),
  };
}

export function createShowcaseQuery(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (input: unknown) => {
    const filters = showcaseFiltersSchema.parse(input);
    const catalog = catalogSchema.parse(await load());
    const availability = evaluateTowers(
      catalog,
      filters,
      z.date().parse(clock()).getTime(),
    );
    if (availability.status === "unavailable")
      return showcaseSchema.parse(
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
      return showcaseSchema.parse(overBudget(towers, budgetCents));
    return showcaseSchema.parse({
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
