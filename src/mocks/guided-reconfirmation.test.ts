import { expect, it } from "vitest";
import { createGuidedDemoCatalog } from "./guided-reconfirmation";

it.each(["initial", "exit"] as const)(
  "separa a oferta regular da promoção na etapa %s",
  (stage) => {
    const { offers } = createGuidedDemoCatalog("promotion-ends-on-exit", stage);
    const memory = offers.filter(({ modelId }) => modelId === "memory");
    expect(memory).toMatchObject([
      {
        id: "oferta-memory",
        storeId: "loja-a",
        pixCents: 56000,
        promotionEndsAt: "2026-12-13T15:00:00.000Z",
      },
      {
        id: "memoria-sem-promocao",
        storeId: "loja-b",
        pixCents: 57000,
        url: "https://loja-b.example/memoria",
      },
    ]);
    expect(memory[1]).not.toHaveProperty("promotionEndsAt");
  },
);

it("renova a observação só na saída sem alterar o preço ou contaminar a consulta inicial", () => {
  const scenario = "offer-renewed-on-exit";
  const renewed = createGuidedDemoCatalog(scenario, "exit").offers.find(
    ({ id }) => id === "oferta-memory",
  );
  const initial = createGuidedDemoCatalog(scenario, "initial").offers.find(
    ({ id }) => id === "oferta-memory",
  );
  expect(initial).toMatchObject({
    checkedAt: "2026-12-13T14:00:00Z",
    pixCents: 56000,
  });
  expect(initial).not.toHaveProperty("observationId");
  expect(renewed).toMatchObject({
    checkedAt: "2026-12-13T14:30:00Z",
    observationId: "conferencia-memoria-1430",
    origin: "manual",
    confirmedBy: "editor-1",
    pixCents: 56000,
  });
});

it("distingue consulta vazia de reconferência sem oferta de memória", () => {
  expect(createGuidedDemoCatalog("empty", "initial").offers).toEqual([]);
  expect(() => createGuidedDemoCatalog("empty", "exit")).toThrow(
    "Oferta de memória ausente",
  );
});

it.each(["offer-before-expiry-on-exit", "offer-expires-on-exit"] as const)(
  "isola a validade da oferta do processador em %s sem reativar a alternativa",
  (scenario) => {
    for (const stage of ["initial", "exit"] as const) {
      const { offers } = createGuidedDemoCatalog(scenario, stage);
      expect(offers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: "oferta-cpu",
            checkedAt: "2026-12-12T15:00:00.000Z",
          }),
          expect.objectContaining({ id: "alternativa", active: false }),
          expect.objectContaining({ id: "oferta-cpu-b", pixCents: 41000 }),
        ]),
      );
    }
  },
);
