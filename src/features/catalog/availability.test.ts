import { sellerIdSchema } from "./sellers";
import { expect, it } from "vitest";
import {
  createCatalog,
  createDetailedCompositionCatalog,
  referenceTime,
} from "../../mocks/catalog";
import { evaluateTowers } from "./availability";
import { catalogSchema } from "./schemas";

const request = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
} as const;

function singleTower() {
  const catalog = createCatalog("single");
  const profile = catalog.configurations[0]?.profiles[0];
  if (!profile?.benchmark) throw new Error("Medição ausente");
  return { catalog, profile, benchmark: profile.benchmark };
}

it.each(["in-review", "restricted", "suspended", "archived"] as const)(
  "retira todas as ofertas do vendedor %s apenas na plataforma afetada",
  (status) => {
    const { catalog } = singleTower();
    const store = catalog.stores[0];
    const seller = store?.sellers[0];
    if (!store || !seller) throw new Error("Vendedor ausente");
    store.sellers.push({
      id: sellerIdSchema.parse("partner"),
      name: "Parceiro",
      status: "approved",
    });
    seller.status = status;
    for (const offer of [...catalog.offers]) {
      if (offer.storeId !== store.id || offer.modelId === "cpu") continue;
      catalog.offers.push(
        {
          ...offer,
          id: "partner-" + offer.id,
          sellerId: sellerIdSchema.parse("partner"),
        },
        {
          ...offer,
          id: "coupon-" + offer.id,
          sellerId: sellerIdSchema.parse("partner"),
          conditional: true,
          pixCents: 1,
        },
      );
    }
    const result = evaluateTowers(
      catalogSchema.parse(catalog),
      request,
      Date.parse(referenceTime),
    );
    if (result.status !== "available") throw new Error("Torre indisponível");
    expect(result.towers[0]?.totalCents).toBe(453000);
    expect(
      result.towers[0]?.items.flatMap((item) => item.offers.map((o) => o.id)),
    ).toEqual([
      "alternativa",
      "partner-oferta-motherboard",
      "partner-oferta-memory",
      "partner-oferta-storage",
      "partner-oferta-powerSupply",
      "partner-oferta-case",
    ]);
  },
);

it("não substitui o SSD de 1 TB sem estoque por outro de 2 TB com mesmo nome e preço", () => {
  const { catalog } = singleTower();
  const ssd = catalog.models.find((model) => model.id === "storage");
  const offer = catalog.offers.find((entry) => entry.modelId === "storage");
  if (ssd?.role !== "storage" || ssd.subcategory !== "ssd" || !offer)
    throw new Error("SSD ou oferta ausente");
  ssd.name = "SSD Nova";
  catalog.models.push({
    ...ssd,
    id: "storage-2",
    capacityGb: 2000,
    capacitySource: { kind: "manufacturer", reference: "Ficha Nova 2 TB" },
    specifications: { summary: "Formato M.2" },
  });
  catalog.offers.push({ ...offer, id: "other", modelId: "storage-2" });
  offer.inStock = false;

  const parsed = catalogSchema.parse(catalog);
  const now = Date.parse(referenceTime);
  expect(parsed.models.find((model) => model.id === "storage")).toMatchObject({
    status: "published",
    capacityGb: 1000,
  });
  expect(evaluateTowers(parsed, request, now)).toEqual({
    status: "unavailable",
    reason: "no-complete-offers",
  });
  offer.inStock = true;
  const result = evaluateTowers(catalog, request, now);
  expect(result.status).toBe("available");
  if (result.status === "available") {
    const item = result.towers[0]?.items.find(
      (item) => item.model.id === "storage",
    );
    expect(item?.offers.map((entry) => entry.id)).toEqual([offer.id]);
  }
});

it.each(["archived", "draft", "in-review"] as const)(
  "preserva a referência ao modelo %s sem permitir uma nova seleção",
  (status) => {
    const { catalog } = singleTower();
    const historical = catalogSchema.parse({
      ...catalog,
      models: catalog.models.map((model) =>
        model.id === "storage" ? { ...model, status } : model,
      ),
    });
    expect(historical.configurations[0]?.items).toContainEqual({
      modelId: "storage",
      quantity: 1,
    });
    expect(
      historical.models.find((model) => model.id === "storage"),
    ).toMatchObject({
      familyId: "series-storage",
      capacityGb: 1000,
      status,
    });
    expect(
      evaluateTowers(historical, request, Date.parse(referenceTime)).status,
    ).toBe("unavailable");
  },
);

it.each([
  ["métrica", { metric: "minimum-fps" }],
  ["torre", { configurationId: "torre-b" }],
  ["revisão", { revision: 2 }],
  ["jogo", { game: "valorant" }],
  ["prioridade", { priority: "qualidade" }],
  ["resolução", { resolution: "1440p" }],
  ["ajuste", { preset: "alto" }],
  ["versão divergente", { gameVersion: "outra" }],
  ["versão ausente", { gameVersion: undefined }],
] as const)(
  "preserva a torre e omite apenas os FPS com %s incompatível",
  (_, change) => {
    const { catalog, benchmark } = singleTower();
    Object.assign(benchmark, change);
    const result = evaluateTowers(catalog, request, Date.parse(referenceTime));
    expect(result).toMatchObject({
      status: "available",
      towers: [
        {
          id: "torre-a",
          totalCents: 442000,
          profile: { ...request, benchmark: undefined },
        },
      ],
    });
  },
);

it("rejeita ajuste desconhecido mesmo quando coincide com o perfil", () => {
  const { catalog, profile, benchmark } = singleTower();
  profile.preset = benchmark.preset = "unknown";
  expect(
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toMatchObject({
    status: "available",
    towers: [{ profile: { benchmark: undefined } }],
  });
});

it("aceita a versão da medição se o perfil não exigir uma versão", () => {
  const { catalog, profile } = singleTower();
  delete profile.gameVersion;
  expect(
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toMatchObject({
    status: "available",
    towers: [
      {
        profile: {
          benchmark: { fps: 100, gameVersion: "Demonstração 2026.12" },
        },
      },
    ],
  });
});

it("soma a menor oferta válida por item e descarta a torre se faltar a quantidade exata", () => {
  const { catalog } = singleTower();
  catalog.offers.reverse();
  const now = Date.parse(referenceTime);
  expect(evaluateTowers(catalog, request, now)).toMatchObject({
    status: "available",
    towers: [{ totalCents: 442000 }],
  });
  const memory = catalog.offers.find((o) => o.modelId === "memory");
  if (!memory) throw new Error("Memória ausente");
  memory.quantity = 1;
  expect(evaluateTowers(catalog, request, now)).toEqual({
    status: "unavailable",
    reason: "no-complete-offers",
  });
});

it("exige uma oferta para dois kits e soma o preço anunciado apenas uma vez", () => {
  const catalog = createDetailedCompositionCatalog();
  const item = catalog.configurations[0]?.items.find(
    (item) => item.modelId === "memory-kit",
  );
  const single = catalog.offers.find((offer) => offer.modelId === "memory-kit");
  if (!item || !single) throw new Error("Kit ausente");
  item.quantity = 2;
  const now = Date.parse(referenceTime);
  expect(evaluateTowers(catalog, request, now)).toEqual({
    status: "unavailable",
    reason: "no-complete-offers",
  });
  catalog.offers.push({
    ...single,
    id: "two-kits",
    quantity: 2,
    pixCents: 20000,
  });
  expect(
    evaluateTowers(catalogSchema.parse(catalog), request, now),
  ).toMatchObject({
    status: "available",
    towers: [{ totalCents: 1_234_568_382_469 }],
  });
});

it("recusa um total que perde precisão mesmo com ofertas individuais seguras", () => {
  const { catalog } = singleTower();
  for (const offer of catalog.offers) offer.pixCents = Number.MAX_SAFE_INTEGER;
  expect(() =>
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toThrow(RangeError);
});
