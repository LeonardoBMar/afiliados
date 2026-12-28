import { describe, expect, it } from "vitest";
import { createDesktopMarket } from "@/mocks/desktop-offers";
import { createAtlasCondition } from "@/mocks/desktop-revision";
import { offer } from "@/mocks/stores";
import { evaluateTowers } from "./availability";
import { selectDesktopOffers } from "./desktop-evaluation";
import { desktopOfferConditionSchema } from "./desktop-offer-conditions";
import type { DesktopOfferCondition } from "./desktop-offer-conditions";
import type { ProductCatalog } from "./products";

const direct = "oferta-atlas-g";
const partner = "oferta-atlas-g-orbital";
const unavailable = {
  desktopAvailable: false,
  offers: [],
  eligibleOfferIds: [],
  bestDesktopOfferPixCents: undefined,
};

function componentTowers({
  catalog,
  now,
}: {
  catalog: ProductCatalog;
  now: number;
}) {
  return evaluateTowers(
    { ...catalog, models: catalog.models.filter((model) => "role" in model) },
    { game: "cs2", priority: "fluidez", resolution: "1080p" },
    now,
  );
}

describe("Disponibilidade do conjunto", () => {
  it("preserva a opção comprovada mesmo quando há uma mais barata sem fonte", () => {
    const input = createDesktopMarket();
    input.catalog.offers.push({
      ...offer("atlas-g", 1, 440_000),
      id: "sem-fonte",
    });
    input.conditions.push(
      desktopOfferConditionSchema.parse({
        ...createAtlasCondition(),
        offerId: "sem-fonte",
        source: undefined,
      }),
    );
    for (const conditions of [
      input.conditions,
      [...input.conditions].reverse(),
    ]) {
      const selection = selectDesktopOffers({ ...input, conditions });
      expect(selection.bestDesktopOfferPixCents).toBe(440_000);
      expect(selection.eligibleOfferIds).toEqual(["sem-fonte", direct]);
      expect(
        selection.offers.map(({ condition }) => condition.source?.kind),
      ).toEqual([undefined, "seller"]);
    }
  });
  it("não atribui o menor PIX da revisão arquivada à revisão publicada", () => {
    const input = createDesktopMarket("archived");
    expect(selectDesktopOffers(input)).toMatchObject({
      eligibleOfferIds: [direct],
      bestDesktopOfferPixCents: 475_000,
    });
    expect(selectDesktopOffers({ ...input, revision: 1 })).toEqual(unavailable);
  });

  it("mantém o preço, o vendedor e a condição juntos sem depender da ordem ou da afiliação", () => {
    const input = createDesktopMarket("alternative");
    function summary() {
      return selectDesktopOffers(input).offers.map(
        ({ offer, packagePixCents, condition }) => [
          offer.id,
          packagePixCents,
          condition.assembly.status,
        ],
      );
    }
    const expected = [
      [partner, 449_000, "without-os"],
      [direct, 475_000, "configured"],
    ];
    expect(summary()).toEqual(expected);
    input.catalog.offers.reverse();
    input.conditions.reverse();
    for (const entry of input.catalog.offers)
      entry.affiliate = entry.id === direct;
    expect(summary()).toEqual(expected);
  });

  it.each([
    { inStock: false },
    { active: false },
    { conditional: true },
    { destinationBlocked: true },
    { url: "invalid" },
    { sellerSuspended: true },
    { pixCents: 0 },
    { quantity: 2 },
    { modelId: "atlas-g-plus" },
  ])("ignora só a oferta inválida com %o", (patch) => {
    const input = createDesktopMarket("alternative");
    input.catalog.offers = input.catalog.offers.map((entry) =>
      entry.id === partner ? { ...entry, ...patch } : entry,
    );
    expect(selectDesktopOffers(input)).toMatchObject({
      eligibleOfferIds: [direct],
      bestDesktopOfferPixCents: 475_000,
    });
  });

  it("usa o mesmo instante para o limite de validade antecipado", () => {
    const input = createDesktopMarket("expired");
    expect(
      selectDesktopOffers({ ...input, now: input.now - 1 }).desktopAvailable,
    ).toBe(true);
    expect(selectDesktopOffers(input)).toEqual(unavailable);
  });

  it("descarta vínculos ambíguos sem derrubar outro vendedor", () => {
    const input = createDesktopMarket("alternative");
    input.conditions.push(
      desktopOfferConditionSchema.parse(createAtlasCondition()),
    );
    expect(selectDesktopOffers(input).eligibleOfferIds).toEqual([partner]);
    input.revisions.push(...input.revisions);
    expect(selectDesktopOffers(input)).toEqual(unavailable);
  });

  it.each(["unconfirmed", "separate-parts"])(
    "não vende como montado um conjunto %s",
    (status) => {
      const input = createDesktopMarket();
      input.conditions = [
        desktopOfferConditionSchema.parse({
          ...createAtlasCondition(),
          assembly: { status },
          operatingSystem: { installed: "absent" },
        }),
      ];
      expect(selectDesktopOffers(input)).toEqual(unavailable);
    },
  );

  it("deduplica pendências reordenadas, preservando notas, entrega, licença e conteúdo distintos", () => {
    const input = createDesktopMarket("partial");
    function add(
      id: string,
      pixCents: number,
      changes: Partial<DesktopOfferCondition>,
      fulfilledBy: "seller" | "platform" = "seller",
    ) {
      input.catalog.offers.push({
        ...offer("atlas-g", 1, pixCents),
        id,
        fulfilledBy,
      });
      input.conditions.push(
        desktopOfferConditionSchema.parse({
          ...input.conditions[0],
          offerId: id,
          ...changes,
        }),
      );
    }
    const assembly = {
      status: "partial-assembly",
      pendingInstallations: ["cooling", "graphics"],
    } as const;
    add("b", 470_000, {
      assembly: {
        ...assembly,
        pendingInstallations: [...assembly.pendingInstallations],
      },
    });
    add("a", 470_000, {});
    add("nota", 480_000, {
      assembly: {
        ...assembly,
        pendingInstallations: [...assembly.pendingInstallations],
        notes: "Exige suporte adicional",
      },
    });
    add("entrega", 490_000, {}, "platform");
    add("licenca", 500_000, {
      operatingSystem: {
        ...createAtlasCondition().operatingSystem,
        license: "trial",
      },
    });
    add("conteudo", 510_000, {
      bundle: {
        ...createAtlasCondition().bundle,
        mouse: { status: "included" },
      },
    });
    const expected = ["a", "nota", "entrega", "licenca", "conteudo"];
    expect(selectDesktopOffers(input).eligibleOfferIds).toEqual(expected);
    input.conditions.reverse();
    expect(selectDesktopOffers(input).eligibleOfferIds).toEqual(expected);
  });

  it("retirar peças avulsas impede a torre por peças e preserva o montado", () => {
    const input = createDesktopMarket();
    expect(componentTowers(input).status).toBe("available");
    input.catalog.offers = input.catalog.offers.filter(
      (entry) => entry.modelId !== "storage" && entry.modelId !== "gpu-4060",
    );
    expect(componentTowers(input).status).toBe("unavailable");
    expect(selectDesktopOffers(input).bestDesktopOfferPixCents).toBe(475_000);
  });

  it("sem preço do conjunto a consulta por peças permanece idêntica", () => {
    const input = createDesktopMarket("missing-price");
    expect(selectDesktopOffers(input)).toEqual(unavailable);
    expect(componentTowers(input)).toEqual(
      componentTowers(createDesktopMarket()),
    );
  });
});
