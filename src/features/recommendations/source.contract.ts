import { describe, expect, it } from "vitest";
import { CatalogReadError } from "@/features/catalog/read";
import { createRecommendationQuery } from "./queries";
import type { CatalogSource } from "@/features/catalog/read";

const unavailable = [
  ["expired", "no-complete-offers"],
  ["empty", "empty-catalog"],
  ["withdrawn", "no-profile-evidence"],
  ["out-of-stock", "no-complete-offers"],
] as const;
type State =
  | (typeof unavailable)[number][0]
  | "price-change"
  | "available"
  | "failure"
  | "sellers";
const input = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450_000,
};

export function recommendationContract(
  prepare: (state: State) => CatalogSource | Promise<CatalogSource>,
) {
  async function consult(state: State) {
    const { load, clock } = await prepare(state);
    return createRecommendationQuery(load, clock)(input);
  }
  describe("contrato da fonte de recomendações", () => {
    it.each(unavailable)("omite total parcial em %s", async (state, reason) => {
      await expect(consult(state)).resolves.toEqual({
        status: "unavailable",
        reason,
      });
    });
    it("recalcula com a próxima oferta e preserva a leitura original", async () => {
      await expect(consult("price-change")).resolves.toEqual({
        status: "over-budget",
        minimumCents: 453_000,
        missingCents: 3000,
      });
      await expect(consult("available")).resolves.toMatchObject({
        status: "recommended",
        configuration: { id: "torre-a", revision: 1, totalCents: 442_000 },
      });
    });
    it("distingue erro de leitura de indisponibilidade", async () => {
      await expect(consult("failure")).rejects.toBeInstanceOf(CatalogReadError);
    });
    it("preserva os vendedores e omite destinos privados na comparação de dois módulos", async () => {
      const result = await consult("sellers");
      if (result.status !== "recommended")
        throw new Error("Recomendação ausente.");
      const memory = result.configuration.items.find(
        ({ model }) => model.id === "memory",
      );
      expect(memory?.quantity).toBe(2);
      expect(
        memory?.offers.map(({ id, pixCents, directSale, seller }) => [
          id,
          pixCents,
          directSale,
          seller,
        ]),
      ).toEqual([
        ["memoria-b", 56_000, true, "Loja B (simulação)"],
        ["memoria-c", 56_000, true, "Loja C (simulação)"],
        ["oferta-memory", 56_000, true, "Loja A (simulação)"],
        ["memoria-d", 58_000, false, "Parceiro D"],
      ]);
      for (const item of result.configuration.items)
        for (const offer of item.offers)
          expect(offer).not.toHaveProperty("url");
    });
  });
}
