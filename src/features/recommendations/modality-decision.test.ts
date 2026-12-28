import { describe, expect, it, vi } from "vitest";
import { evaluateTowers } from "@/features/catalog/availability";
import { desktopOfferConditionSchema } from "@/features/catalog/desktop-offer-conditions";
import { productCatalogSchema } from "@/features/catalog/products";
import { CatalogReadError } from "@/features/catalog/read";
import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import { storeIdSchema } from "@/features/catalog/sellers";
import { createCatalog, referenceTime } from "@/mocks/catalog";
import {
  createAtlasRevision,
  listingSource,
  excludedBundle,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import { offer as mockOffer, partnerId } from "@/mocks/stores";
import {
  compareCommercialTotals,
  decidePurchaseModality,
} from "./modality-decision";
import { evaluatePurchaseModalities } from "./modality-evaluation";
import { evaluateDesktopModality } from "./modality-desktop";
import { recommendFromAvailability } from "./queries";
import type { z } from "zod";
import type { DesktopRevision } from "@/features/catalog/desktop-composition";
import type { DesktopOfferCondition } from "@/features/catalog/desktop-offer-conditions";
import type { DesktopRevisionEvidence } from "@/features/catalog/desktop-revision";

const referenceNow = Date.parse(referenceTime);
function createModalityScenario(
  options: {
    desktopPixCents?: number;
    desktopAssembly?: z.input<typeof desktopOfferConditionSchema>["assembly"];
    desktopOs?: z.input<typeof desktopOfferConditionSchema>["operatingSystem"];
    desktopBundle?: z.input<typeof desktopOfferConditionSchema>["bundle"];
  } = {},
) {
  const base = createProductCatalog();
  const desktopPixCents = options.desktopPixCents ?? 449_000;
  const catalog = productCatalogSchema.parse({
    ...base,
    offers: base.offers.map((entry) =>
      entry.id === "oferta-atlas-g"
        ? { ...entry, pixCents: desktopPixCents }
        : entry,
    ),
  });
  const revisions: DesktopRevision[] = [
    { ...createAtlasRevision(), revision: 2 },
  ];
  const conditions: DesktopOfferCondition[] = [
    desktopOfferConditionSchema.parse({
      offerId: "oferta-atlas-g",
      desktopId: "atlas-g",
      revision: 2,
      storeId: "loja-a",
      sellerId: "direct",
      assembly: options.desktopAssembly ?? { status: "configured" },
      operatingSystem: options.desktopOs ?? {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
        license: "licensed",
      },
      bundle: options.desktopBundle ?? excludedBundle,
      source: listingSource,
    }),
  ];
  const evidence: DesktopRevisionEvidence[] = [
    {
      desktopId: "atlas-g",
      revision: 2,
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          rank: 1,
          source: "https://referencia.example/atlas-g/rev2/cs2-fluidez",
          simulated: true,
          rationale: "Adequado para CS2 1080p com foco em fluidez.",
        },
      ],
    },
  ];
  return {
    catalog,
    baselines: structuredClone(revisions),
    revisions,
    conditions,
    evidence,
    now: referenceNow,
  };
}

describe("G35 · Mesmo teto inclusivo aplicado independentemente ao PIX do conjunto e ao total por peças", () => {
  const cs2Profile = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it("consome o resultado de recommendFromAvailability e aplica teto inclusivo exato e um centavo abaixo", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const partsCatalog = createCatalog("single"); // Torre A: R$ 4.420,00 (442_000)

    // No teto exato de R$ 4.420,00: peças cabem (442_000 <= 442_000), montado excede em R$ 70,00 (7_000)
    const partsAt442 = recommendFromAvailability(
      evaluateTowers(partsCatalog, cs2Profile, referenceNow),
      442_000,
    );
    const desktopAt442 = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 442_000,
    });
    const at442 = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 442_000, preference: "compare" },
      desktop: desktopAt442,
      parts: partsAt442,
    });
    expect(at442.status).toBe("single-eligible");
    expect(at442.primaryModality).toBe("parts");
    expect(at442.modalities.parts.status).toBe("recommended");
    expect(at442.modalities.desktop).toEqual({
      status: "over-budget",
      minimumCents: 449_000,
      missingCents: 7000,
    });

    // Um centavo abaixo de R$ 4.420,00 (441_999): ambas acima do teto, faltando 1 centavo nas peças
    const partsAt441999 = recommendFromAvailability(
      evaluateTowers(partsCatalog, cs2Profile, referenceNow),
      441_999,
    );
    const desktopAt441999 = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 441_999,
    });
    const at441999 = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 441_999, preference: "compare" },
      desktop: desktopAt441999,
      parts: partsAt441999,
    });
    expect(at441999.status).toBe("both-over-budget");
    expect(at441999.modalities.parts).toEqual({
      status: "over-budget",
      minimumCents: 442_000,
      missingCents: 1,
    });
    expect(at441999.modalities.desktop).toEqual({
      status: "over-budget",
      minimumCents: 449_000,
      missingCents: 7001,
    });

    // No teto exato do montado (449_000): ambas cabem; um centavo abaixo (448_999): só peças cabem
    const at449 = evaluatePurchaseModalities({
      ...scenario,
      request: { ...cs2Profile, budgetCents: 449_000, preference: "compare" },
    });
    expect(at449.status).toBe("both-eligible");
    expect(at449.availableModalities).toEqual(["desktop", "parts"]);

    const at448999 = evaluatePurchaseModalities({
      ...scenario,
      request: { ...cs2Profile, budgetCents: 448_999, preference: "compare" },
    });
    expect(at448999.status).toBe("single-eligible");
    expect(at448999.primaryModality).toBe("parts");
    expect(at448999.modalities.desktop).toEqual({
      status: "over-budget",
      minimumCents: 449_000,
      missingCents: 1,
    });
  });

  it("rejeita entrada incoerente cujo total recomendado excede o teto ou diverge de missingCents", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const desktop449 = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 449_000,
    });
    const parts442 = recommendFromAvailability(
      evaluateTowers(createCatalog("single"), cs2Profile, referenceNow),
      442_000,
    );

    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 448_000, preference: "compare" },
        desktop: desktop449,
        parts: parts442,
      }),
    ).toThrow();

    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 440_000, preference: "compare" },
        desktop: {
          status: "over-budget",
          minimumCents: 449_000,
          missingCents: 1000,
        },
        parts: {
          status: "over-budget",
          minimumCents: 442_000,
          missingCents: 2000,
        },
      }),
    ).toThrow();

    // Perfil da recomendação divergente do perfil solicitado é rejeitado
    expect(() =>
      decidePurchaseModality({
        request: {
          game: "valorant",
          priority: "qualidade",
          resolution: "1080p",
          budgetCents: 450_000,
          preference: "compare",
        },
        desktop: desktop449,
        parts: { status: "unavailable", reason: "no-profile-evidence" },
      }),
    ).toThrow();
  });

  it("rejeita total por peças adulterado para baixo ou para cima, quantidade duplicada, preço ausente ou subtotal incompleto", () => {
    const partsCatalog = createCatalog("single"); // Torre A: R$ 4.420 (inclui memory quantity: 2 já precificada em R$ 560)
    const validParts = recommendFromAvailability(
      evaluateTowers(partsCatalog, cs2Profile, referenceNow),
      442_000,
    );
    if (validParts.status !== "recommended")
      throw new Error("Recomendação de peças esperada");
    expect(
      validParts.configuration.items.find((item) => item.model.id === "memory"),
    ).toMatchObject({
      quantity: 2,
      offers: [{ pixCents: 56_000 }],
    });

    // Contraexemplo exato da revisão: adulterar totalCents para baixo (400_000) com teto 400_000 e montado 449_000
    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
        desktop: {
          status: "over-budget",
          minimumCents: 449_000,
          missingCents: 49_000,
        },
        parts: {
          status: "recommended",
          configuration: { ...validParts.configuration, totalCents: 400_000 },
        },
      }),
    ).toThrow();

    // Adulterar totalCents para cima (460_000) ou multiplicar novamente quantity: 2 (+56_000 = 498_000)
    for (const tamperedTotal of [460_000, 498_000]) {
      expect(() =>
        decidePurchaseModality({
          request: {
            ...cs2Profile,
            budgetCents: 500_000,
            preference: "compare",
          },
          desktop: { status: "unavailable", reason: "no-complete-offers" },
          parts: {
            status: "recommended",
            configuration: {
              ...validParts.configuration,
              totalCents: tamperedTotal,
            },
          },
        }),
      ).toThrow();
    }

    // Oferta mais cara colocada primeiro para inflar o total também é rejeitada
    const swappedOffersItems = validParts.configuration.items.map((item) =>
      item.model.id === "cpu"
        ? { ...item, offers: [...item.offers].reverse() }
        : item,
    );
    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
        desktop: { status: "unavailable", reason: "no-complete-offers" },
        parts: {
          status: "recommended",
          configuration: {
            ...validParts.configuration,
            items: swappedOffersItems,
            totalCents: 453_000,
          },
        },
      }),
    ).toThrow();

    // Preço ausente em um item (offers: []) é rejeitado
    const missingOfferItems = validParts.configuration.items.map((item) =>
      item.model.id === "storage" ? { ...item, offers: [] } : item,
    );
    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
        desktop: { status: "unavailable", reason: "no-complete-offers" },
        parts: {
          status: "recommended",
          configuration: {
            ...validParts.configuration,
            items: missingOfferItems,
            totalCents: 402_000,
          },
        },
      }),
    ).toThrow();

    // Subtotal de composição incompleta (sem storage) nunca é aceito como total completo
    const subtotalItems = validParts.configuration.items.filter(
      (item) => item.model.id !== "storage",
    );
    const subtotalCents = subtotalItems.reduce(
      (sum, item) => sum + (item.offers[0]?.pixCents ?? 0),
      0,
    );
    expect(() =>
      decidePurchaseModality({
        request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
        desktop: { status: "unavailable", reason: "no-complete-offers" },
        parts: {
          status: "recommended",
          configuration: {
            ...validParts.configuration,
            items: subtotalItems,
            totalCents: subtotalCents,
          },
        },
      }),
    ).toThrow();
  });
});

describe("G36 · Decisão principal em Comparar por praticidade, limitações e instalação", () => {
  const cs2Profile = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it.each([442_000, 442_001])(
    "mantém a praticidade no teto de %i sem parecer, em qualquer ordem",
    (budgetCents) => {
      const input = {
        ...createModalityScenario({ desktopPixCents: budgetCents }),
        request: { ...cs2Profile, budgetCents },
      };
      const decision = evaluatePurchaseModalities(input);
      expect(decision).toMatchObject({
        status: "both-eligible",
        primaryReason: "desktop-practicality",
        priceComparison: {
          comparable: true,
          differenceCents: budgetCents - 442_000,
        },
      });
      input.catalog.offers.reverse();
      input.catalog.models.reverse();
      expect(evaluatePurchaseModalities(input)).toEqual(decision);
    },
  );

  it.each(["soquete", "revisão física"])(
    "retira o PC por %s e mantém a alternativa por peças",
    (reason) => {
      const input = createModalityScenario();
      for (const model of input.catalog.models) {
        if (!("role" in model)) continue;
        if (
          reason === "soquete" &&
          ((model.role === "cpu" && model.id === "cpu-b") ||
            (model.role === "motherboard" && model.id === "motherboard"))
        ) {
          Object.assign(model, {
            technical: {
              ...model.technical,
              socket: {
                value: model.role === "cpu" ? "AM5" : "AM4",
                source: { kind: "manufacturer", reference: "Ficha técnica" },
              },
            },
          });
        }
        if (reason === "revisão física" && model.id === "flux-d32")
          model.hardwareRevision = "v2";
      }
      expect(
        evaluatePurchaseModalities({
          ...input,
          request: { ...cs2Profile, budgetCents: 449_000 },
        }),
      ).toMatchObject({
        primaryModality: "parts",
        modalities: { desktop: { status: "unavailable" } },
      });
    },
  );

  it("isola o estouro do total das peças sem ocultar o PC", () => {
    const input = createModalityScenario();
    for (const offer of input.catalog.offers)
      if (offer.modelId === "motherboard")
        offer.pixCents = Number.MAX_SAFE_INTEGER;
    expect(
      evaluatePurchaseModalities({
        ...input,
        request: { ...cs2Profile, budgetCents: 449_000 },
      }),
    ).toMatchObject({
      primaryModality: "desktop",
      partialFailure: { modality: "parts", reason: "invalid-response" },
    });
  });

  it("isola o preço inválido do PC e recupera a comparação após correção da fonte", () => {
    const input = {
      ...createModalityScenario(),
      request: { ...cs2Profile, budgetCents: 449_000 },
    };
    const offer = input.catalog.offers.find(
      (item) => item.modelId === "atlas-g",
    );
    if (!offer) throw new Error("PC sem oferta");
    offer.pixCents = -1;
    expect(evaluatePurchaseModalities(input)).toMatchObject({
      primaryModality: "parts",
      partialFailure: { modality: "desktop", reason: "invalid-response" },
    });
    offer.pixCents = 449_000;
    expect(evaluatePurchaseModalities(input).status).toBe("both-eligible");
  });

  it("só destaca a diferença comercial com parecer aplicável às duas ofertas atuais", () => {
    const input = {
      ...createModalityScenario({ desktopPixCents: 520_000 }),
      request: { ...cs2Profile, budgetCents: 550_000 },
    };
    const { desktop, parts } = evaluatePurchaseModalities(input).modalities;
    if (desktop.status !== "recommended" || parts.status !== "recommended")
      throw new Error("Cenário sem duas opções");
    const pc = desktop.desktop;
    const tower = parts.configuration;
    const review = {
      source: "https://referencia.example/comparacao",
      simulated: true,
      rationale:
        "A diferença no PIX cobre a montagem cotada para esta configuração.",
      profile: cs2Profile,
      desktop: {
        id: pc.id,
        revision: pc.revision,
        offerId: pc.offer.id,
        pixCents: pc.pixCents,
      },
      parts: {
        id: tower.id,
        revision: tower.revision,
        totalCents: tower.totalCents,
        offerIds: tower.items.map((item) => item.offers[0]?.id).reverse(),
      },
    };
    expect(evaluatePurchaseModalities({ ...input, review })).toMatchObject({
      primaryModality: "parts",
      primaryReason: "commercial-difference",
      review,
    });
    for (const invalid of [
      { ...review, rationale: " " },
      { ...review, source: "sem fonte" },
      { ...review, commission: 500 },
      { ...review, profile: { ...cs2Profile, game: "valorant" } },
      { ...review, desktop: { ...review.desktop, revision: pc.revision + 1 } },
      { ...review, desktop: { ...review.desktop, offerId: "outra" } },
      {
        ...review,
        parts: { ...review.parts, totalCents: tower.totalCents + 1 },
      },
      {
        ...review,
        parts: { ...review.parts, offerIds: review.parts.offerIds.slice(1) },
      },
    ]) {
      const decision = evaluatePurchaseModalities({
        ...input,
        review: invalid,
      });
      expect(decision.primaryReason).toBe("desktop-practicality");
      expect(decision).not.toHaveProperty("review");
    }
    expect(
      evaluatePurchaseModalities({
        ...input,
        review,
        request: { ...input.request, preference: "desktop" },
      }).primaryModality,
    ).toBe("desktop");
  });
  it("favorece o PC montado pronto para usar pela praticidade sem aplicar limiar arbitrário de preço", () => {
    // Mesmo com montado bem mais caro (R$ 5.200 vs R$ 4.420), não inventa limiar percentual arbitrário
    const scenario = createModalityScenario({ desktopPixCents: 520_000 });
    const decision = evaluatePurchaseModalities({
      ...scenario,
      request: { ...cs2Profile, budgetCents: 550_000, preference: "compare" },
    });

    expect(decision.status).toBe("both-eligible");
    expect(decision.primaryModality).toBe("desktop");
    expect(decision.primaryReason).toBe("desktop-practicality");
    expect(decision.alternativeModality).toBe("parts");
    expect(decision.availableModalities).toEqual(["desktop", "parts"]);
    expect(decision.requiresUserChoiceForAlternative).toBe(false);
  });

  it("destaca peças quando o PC montado exige instalação interna obrigatória (montagem parcial)", () => {
    const scenario = createModalityScenario({
      desktopPixCents: 430_000,
      desktopAssembly: {
        status: "partial-assembly",
        pendingInstallations: ["graphics"],
        notes: "Placa de vídeo enviada fora do gabinete.",
      },
    });
    const decision = evaluatePurchaseModalities({
      ...scenario,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });

    expect(decision.status).toBe("both-eligible");
    expect(decision.primaryModality).toBe("parts");
    expect(decision.primaryReason).toBe(
      "desktop-requires-internal-installation",
    );
    expect(decision.alternativeModality).toBe("desktop");
    expect(decision.availableModalities).toEqual(["parts", "desktop"]);
  });

  it("destaca peças quando o PC montado tem limitações relevantes (sem sistema ou conteúdo não confirmado)", () => {
    const withoutOs = createModalityScenario({
      desktopPixCents: 430_000,
      desktopAssembly: { status: "without-os" },
      desktopOs: { installed: "absent" },
    });
    const decisionWithoutOs = evaluatePurchaseModalities({
      ...withoutOs,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(decisionWithoutOs.status).toBe("both-eligible");
    expect(decisionWithoutOs.primaryModality).toBe("parts");
    expect(decisionWithoutOs.primaryReason).toBe("desktop-has-limitations");
    expect(decisionWithoutOs.alternativeModality).toBe("desktop");

    const unknownBundle = createModalityScenario({
      desktopPixCents: 430_000,
      desktopBundle: {
        monitor: { status: "unknown" },
        keyboard: { status: "excluded" },
        mouse: { status: "excluded" },
      },
    });
    const decisionUnknownBundle = evaluatePurchaseModalities({
      ...unknownBundle,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(decisionUnknownBundle.status).toBe("both-eligible");
    expect(decisionUnknownBundle.primaryModality).toBe("parts");
    expect(decisionUnknownBundle.primaryReason).toBe("desktop-has-limitations");
    expect(decisionUnknownBundle.alternativeModality).toBe("desktop");

    // Com duas lojas para o mesmo PC (configured 475k e without-os 449k), em Comparar
    // o teto de 500k prioriza a oferta pronta pela praticidade e o teto de 460k cai para without-os
    const dualOfferScenario = createModalityScenario({
      desktopPixCents: 475_000,
    });
    dualOfferScenario.catalog.offers.push({
      ...mockOffer("atlas-g", 1, 449_000),
      id: "oferta-atlas-g-orbital",
      storeId: storeIdSchema.parse("orbital"),
      sellerId: partnerId,
      fulfilledBy: "platform",
      url: "https://orbital.example/atlas-g",
    });
    dualOfferScenario.conditions.push(
      desktopOfferConditionSchema.parse({
        offerId: "oferta-atlas-g-orbital",
        desktopId: "atlas-g",
        revision: 2,
        storeId: "orbital",
        sellerId: "partner",
        assembly: { status: "without-os" },
        operatingSystem: { installed: "absent" },
        bundle: excludedBundle,
        source: listingSource,
      }),
    );

    const compareAt500 = evaluatePurchaseModalities({
      ...dualOfferScenario,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(compareAt500.primaryModality).toBe("desktop");
    expect(compareAt500.primaryReason).toBe("desktop-practicality");
    expect(compareAt500.modalities.desktop).toMatchObject({
      status: "recommended",
      desktop: { offer: { id: "oferta-atlas-g" }, readyToUse: true },
    });

    const compareAt460 = evaluatePurchaseModalities({
      ...dualOfferScenario,
      request: { ...cs2Profile, budgetCents: 460_000, preference: "compare" },
    });
    expect(compareAt460.primaryModality).toBe("parts");
    expect(compareAt460.primaryReason).toBe("desktop-has-limitations");
    expect(compareAt460.alternativeModality).toBe("desktop");
    expect(compareAt460.modalities.desktop).toMatchObject({
      status: "recommended",
      desktop: { offer: { id: "oferta-atlas-g-orbital" }, readyToUse: false },
    });
  });

  it("rejeita contradições entre assembly, sistema, pacote, readyToUse, limitations e readinessReasons impedindo falsa praticidade", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const validDesktop = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 500_000,
    });
    const validParts = recommendFromAvailability(
      evaluateTowers(createCatalog("single"), cs2Profile, referenceNow),
      500_000,
    );
    if (validDesktop.status !== "recommended")
      throw new Error("Montado recomendado esperado");

    // Contraexemplos exatos da revisão: alterar apenas assembly mantendo readyToUse: true
    const tamperedAssemblies = [
      {
        status: "partial-assembly" as const,
        pendingInstallations: ["graphics" as const],
      },
      { status: "separate-parts" as const },
      { status: "unconfirmed" as const },
    ];
    for (const assembly of tamperedAssemblies) {
      expect(() =>
        decidePurchaseModality({
          request: {
            ...cs2Profile,
            budgetCents: 500_000,
            preference: "compare",
          },
          desktop: {
            status: "recommended",
            desktop: { ...validDesktop.desktop, assembly },
          },
          parts: validParts,
        }),
      ).toThrow();
    }

    // Demais contradições: montagem parcial sem peças pendentes, composição parcial,
    // licença desconhecida, sem sistema com readyToUse: true, ou omissão de limitations/readinessReasons
    const contradictoryDesktops = [
      {
        ...validDesktop.desktop,
        assembly: {
          status: "partial-assembly" as const,
          pendingInstallations: [],
        },
        readyToUse: false,
        requiresInternalInstallation: true,
        readinessReasons: [
          "assembly-partial" as const,
          "mandatory-internal-installation" as const,
        ],
        limitations: ["requires-internal-installation" as const],
      },
      {
        ...validDesktop.desktop,
        compositionKind: "partial" as const,
      },
      {
        ...validDesktop.desktop,
        operatingSystem: {
          installed: "present" as const,
          name: "Windows 11 Home",
          usability: "usable" as const,
          license: "unknown" as const,
        },
      },
      {
        ...validDesktop.desktop,
        assembly: { status: "without-os" as const },
        operatingSystem: {
          installed: "absent" as const,
          usability: "requires-installation" as const,
          license: "not-applicable" as const,
        },
        readyToUse: true,
        readinessReasons: [],
        limitations: [],
      },
      {
        ...validDesktop.desktop,
        assembly: {
          status: "partial-assembly" as const,
          pendingInstallations: ["graphics" as const],
        },
        readyToUse: false,
        requiresInternalInstallation: false,
        readinessReasons: [
          "assembly-partial" as const,
          "mandatory-internal-installation" as const,
        ],
        limitations: ["requires-internal-installation" as const],
      },
      {
        ...validDesktop.desktop,
        bundle: {
          monitor: { status: "unknown" as const },
          keyboard: { status: "excluded" as const },
          mouse: { status: "excluded" as const },
        },
        readyToUse: true,
      },
    ];
    for (const desktop of contradictoryDesktops) {
      expect(() =>
        decidePurchaseModality({
          request: {
            ...cs2Profile,
            budgetCents: 500_000,
            preference: "compare",
          },
          desktop: { status: "recommended", desktop },
          parts: validParts,
        }),
      ).toThrow();
    }
  });
});

describe("G37 · Estados de uma elegível, ambas acima, ambas indisponíveis e mista acima/indisponível", () => {
  const cs2Profile = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it("identifica a modalidade elegível e o motivo da outra sem preencher budgetSummary", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const desktop449 = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 449_000,
    });

    const desktopOnlyPartsUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 449_000, preference: "compare" },
      desktop: desktop449,
      parts: { status: "unavailable", reason: "no-complete-offers" },
    });
    expect(desktopOnlyPartsUnavailable).toMatchObject({
      status: "single-eligible",
      primaryModality: "desktop",
      primaryReason: "only-eligible-modality",
      availableModalities: ["desktop"],
      unavailableModality: "parts",
    });
    expect(desktopOnlyPartsUnavailable.budgetSummary).toBeUndefined();
    expect(desktopOnlyPartsUnavailable.overBudgetModality).toBeUndefined();

    const desktopOnlyPartsOver = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 449_000, preference: "compare" },
      desktop: desktop449,
      parts: {
        status: "over-budget",
        minimumCents: 462_000,
        missingCents: 13_000,
      },
    });
    expect(desktopOnlyPartsOver).toMatchObject({
      status: "single-eligible",
      primaryModality: "desktop",
      primaryReason: "only-eligible-modality",
      overBudgetModality: "parts",
    });
    expect(desktopOnlyPartsOver.budgetSummary).toBeUndefined();
    expect(desktopOnlyPartsOver.unavailableModality).toBeUndefined();
  });

  it("retorna menor valor completo e valor faltante quando ambas estão acima do teto (incluindo empate)", () => {
    const partsCheaper = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
      parts: {
        status: "over-budget",
        minimumCents: 422_000,
        missingCents: 22_000,
      },
    });
    expect(partsCheaper).toMatchObject({
      status: "both-over-budget",
      availableModalities: [],
      budgetSummary: {
        minimumCents: 422_000,
        missingCents: 22_000,
        cheapestModality: "parts",
      },
    });
    expect(partsCheaper.primaryModality).toBeUndefined();

    const tied = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
      parts: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
    });
    expect(tied.budgetSummary).toEqual({
      minimumCents: 449_000,
      missingCents: 49_000,
      cheapestModality: "tie",
    });
  });

  it("omite menor valor e valor faltante quando ambas estão indisponíveis", () => {
    const bothUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "compare" },
      desktop: { status: "unavailable", reason: "no-complete-offers" },
      parts: { status: "unavailable", reason: "no-profile-evidence" },
    });
    expect(bothUnavailable).toMatchObject({
      status: "both-unavailable",
      availableModalities: [],
    });
    expect(bothUnavailable.primaryModality).toBeUndefined();
    expect(bothUnavailable.budgetSummary).toBeUndefined();
    expect(bothUnavailable.overBudgetModality).toBeUndefined();
  });

  it("mostra menor valor conhecido e aponta a modalidade indisponível no estado misto acima/indisponível", () => {
    const desktopOverPartsUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 420_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 29_000,
      },
      parts: { status: "unavailable", reason: "no-complete-offers" },
    });
    expect(desktopOverPartsUnavailable).toMatchObject({
      status: "over-budget-and-unavailable",
      availableModalities: [],
      overBudgetModality: "desktop",
      unavailableModality: "parts",
      budgetSummary: {
        minimumCents: 449_000,
        missingCents: 29_000,
        cheapestModality: "desktop",
      },
    });

    const partsOverDesktopUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 420_000, preference: "compare" },
      desktop: { status: "unavailable", reason: "no-profile-evidence" },
      parts: {
        status: "over-budget",
        minimumCents: 442_000,
        missingCents: 22_000,
      },
    });
    expect(partsOverDesktopUnavailable).toMatchObject({
      status: "over-budget-and-unavailable",
      availableModalities: [],
      overBudgetModality: "parts",
      unavailableModality: "desktop",
      budgetSummary: {
        minimumCents: 442_000,
        missingCents: 22_000,
        cheapestModality: "parts",
      },
    });
  });
});

describe("G38 · Preferência explícita e falha parcial sem troca silenciosa nem confusão com estoque", () => {
  const cs2Profile = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it("respeita preferência explícita quando elegível e exige escolha explícita quando impedida", () => {
    const withoutOsScenario = createModalityScenario({
      desktopPixCents: 449_000,
      desktopAssembly: { status: "without-os" },
      desktopOs: { installed: "absent" },
    });

    // Preferência explícita por montado mantém montado como principal mesmo sem sistema operacional
    const explicitDesktop = evaluatePurchaseModalities({
      ...withoutOsScenario,
      request: { ...cs2Profile, budgetCents: 460_000, preference: "desktop" },
    });
    expect(explicitDesktop).toMatchObject({
      preference: "desktop",
      status: "preferred-eligible",
      primaryModality: "desktop",
      primaryReason: "explicit-preference",
      alternativeModality: "parts",
      requiresUserChoiceForAlternative: false,
      availableModalities: ["desktop", "parts"],
    });

    // Preferência explícita por montado acima do teto: informa impedimento e oferece peças SEM trocar silenciosamente
    const desktopOverBudget = evaluatePurchaseModalities({
      ...withoutOsScenario,
      request: { ...cs2Profile, budgetCents: 445_000, preference: "desktop" },
    });
    expect(desktopOverBudget).toMatchObject({
      preference: "desktop",
      status: "preferred-blocked-alternative-available",
      alternativeModality: "parts",
      requiresUserChoiceForAlternative: true,
      availableModalities: ["parts"],
      overBudgetModality: "desktop",
      preferredBlocker: {
        modality: "desktop",
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 4000,
      },
    });
    expect(desktopOverBudget.primaryModality).toBeUndefined();
    expect(desktopOverBudget.primaryReason).toBeUndefined();

    // Preferência explícita por peças indisponíveis: informa indisponibilidade e oferece montado mediante escolha
    const desktop449 = evaluateDesktopModality({
      ...withoutOsScenario,
      profile: cs2Profile,
      budgetCents: 450_000,
    });
    const partsUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "parts" },
      desktop: desktop449,
      parts: { status: "unavailable", reason: "no-complete-offers" },
    });
    expect(partsUnavailable).toMatchObject({
      preference: "parts",
      status: "preferred-blocked-alternative-available",
      alternativeModality: "desktop",
      requiresUserChoiceForAlternative: true,
      availableModalities: ["desktop"],
      unavailableModality: "parts",
      preferredBlocker: {
        modality: "parts",
        status: "unavailable",
        reason: "no-complete-offers",
      },
    });
    expect(partsUnavailable.primaryModality).toBeUndefined();
  });

  it("preserva falha técnica parcial sem confundi-la com indisponibilidade de estoque", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const desktop449 = evaluateDesktopModality({
      ...scenario,
      profile: cs2Profile,
      budgetCents: 450_000,
    });
    const parts442 = recommendFromAvailability(
      evaluateTowers(createCatalog("single"), cs2Profile, referenceNow),
      450_000,
    );

    // Em Comparar: falha nas peças permite seguir com o montado válido, informando partialFailure (não unavailable)
    const comparePartialError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "compare" },
      desktop: desktop449,
      parts: { status: "error", reason: "timeout" },
    });
    expect(comparePartialError).toMatchObject({
      status: "single-eligible",
      primaryModality: "desktop",
      primaryReason: "only-eligible-modality",
      partialFailure: { modality: "parts", reason: "timeout" },
    });
    expect(comparePartialError.unavailableModality).toBeUndefined();
    expect(comparePartialError.modalities.parts).toEqual({
      status: "error",
      reason: "timeout",
    });

    // Preferência explícita com falha técnica na preferida: oferece alternativa mediante escolha, sem chamar de sem estoque
    const explicitError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "desktop" },
      desktop: { status: "error", reason: "service-unavailable" },
      parts: parts442,
    });
    expect(explicitError).toMatchObject({
      preference: "desktop",
      status: "preferred-blocked-alternative-available",
      alternativeModality: "parts",
      requiresUserChoiceForAlternative: true,
      partialFailure: { modality: "desktop", reason: "service-unavailable" },
      preferredBlocker: {
        modality: "desktop",
        status: "error",
        reason: "service-unavailable",
      },
    });
    expect(explicitError.primaryModality).toBeUndefined();
    expect(explicitError.unavailableModality).toBeUndefined();

    // Uma acima do teto + outra com falha técnica -> partial-failure com budgetSummary conhecido
    const overAndError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
      parts: { status: "error", reason: "offline" },
    });
    expect(overAndError).toMatchObject({
      status: "partial-failure",
      overBudgetModality: "desktop",
      partialFailure: { modality: "parts", reason: "offline" },
      budgetSummary: {
        minimumCents: 449_000,
        missingCents: 49_000,
        cheapestModality: "desktop",
      },
    });
    expect(overAndError.unavailableModality).toBeUndefined();

    // Uma indisponível + outra com falha técnica -> partial-failure sem budgetSummary
    const unavailableAndError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "compare" },
      desktop: { status: "unavailable", reason: "no-complete-offers" },
      parts: { status: "error", reason: "invalid-response" },
    });
    expect(unavailableAndError).toMatchObject({
      status: "partial-failure",
      unavailableModality: "desktop",
      partialFailure: { modality: "parts", reason: "invalid-response" },
    });
    expect(unavailableAndError.budgetSummary).toBeUndefined();

    // Ambas com falha técnica -> status error sem budgetSummary nem indisponibilidade falsa
    const bothError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "compare" },
      desktop: { status: "error", reason: "timeout" },
      parts: { status: "error", reason: "service-unavailable" },
    });
    expect(bothError).toMatchObject({
      status: "error",
      availableModalities: [],
    });
    expect(bothError.budgetSummary).toBeUndefined();
    expect(bothError.unavailableModality).toBeUndefined();

    // Preferência explícita com ambas bloqueadas/falhando preserva preferredBlocker e estados sem troca silenciosa
    const explicitOverAndUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 420_000, preference: "desktop" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 29_000,
      },
      parts: { status: "unavailable", reason: "no-complete-offers" },
    });
    expect(explicitOverAndUnavailable).toMatchObject({
      preference: "desktop",
      status: "over-budget-and-unavailable",
      preferredBlocker: {
        modality: "desktop",
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 29_000,
      },
      budgetSummary: {
        minimumCents: 449_000,
        missingCents: 29_000,
        cheapestModality: "desktop",
      },
    });
    expect(explicitOverAndUnavailable.primaryModality).toBeUndefined();

    const explicitErrorAndOver = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 420_000, preference: "desktop" },
      desktop: { status: "error", reason: "timeout" },
      parts: {
        status: "over-budget",
        minimumCents: 442_000,
        missingCents: 22_000,
      },
    });
    expect(explicitErrorAndOver).toMatchObject({
      preference: "desktop",
      status: "partial-failure",
      partialFailure: { modality: "desktop", reason: "timeout" },
      preferredBlocker: {
        modality: "desktop",
        status: "error",
        reason: "timeout",
      },
      budgetSummary: {
        minimumCents: 442_000,
        missingCents: 22_000,
        cheapestModality: "parts",
      },
    });

    const explicitBothError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "parts" },
      desktop: { status: "error", reason: "timeout" },
      parts: { status: "error", reason: "offline" },
    });
    expect(explicitBothError).toMatchObject({
      preference: "parts",
      status: "error",
      preferredBlocker: {
        modality: "parts",
        status: "error",
        reason: "offline",
      },
    });

    // Preferência explícita elegível com a alternativa em falha técnica preserva partialFailure
    const explicitEligibleOtherError = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 450_000, preference: "desktop" },
      desktop: desktop449,
      parts: { status: "error", reason: "timeout" },
    });
    expect(explicitEligibleOtherError).toMatchObject({
      preference: "desktop",
      status: "preferred-eligible",
      primaryModality: "desktop",
      primaryReason: "explicit-preference",
      partialFailure: { modality: "parts", reason: "timeout" },
    });
    expect(explicitEligibleOtherError.alternativeModality).toBeUndefined();
  });

  it("isola falhas previstas por modalidade em evaluatePurchaseModalities (ambos sentidos, preferência explícita e falha dupla)", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const firstEvidence = scenario.evidence[0];
    const firstTower = scenario.catalog.configurations[0];
    if (!firstEvidence || !firstTower) throw new Error("Fixture incompleta");

    // Contraexemplo exato da revisão: evidência duplicada no montado preserva recomendação de peças
    const desktopDuplicateEvidence = evaluatePurchaseModalities({
      ...scenario,
      evidence: [...scenario.evidence, firstEvidence],
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(desktopDuplicateEvidence).toMatchObject({
      status: "single-eligible",
      primaryModality: "parts",
      primaryReason: "only-eligible-modality",
      availableModalities: ["parts"],
      partialFailure: { modality: "desktop", reason: "invalid-response" },
      modalities: {
        desktop: { status: "error", reason: "invalid-response" },
        parts: { status: "recommended" },
      },
    });
    expect(desktopDuplicateEvidence.unavailableModality).toBeUndefined();

    // Evidência órfã no montado também isola falha e preserva peças
    const desktopOrphanEvidence = evaluatePurchaseModalities({
      ...scenario,
      evidence: [...scenario.evidence, { ...firstEvidence, revision: 99 }],
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(desktopOrphanEvidence).toMatchObject({
      status: "single-eligible",
      primaryModality: "parts",
      partialFailure: { modality: "desktop", reason: "invalid-response" },
    });

    // Preferência explícita por montado com falha prevista: oferece peças mediante escolha sem troca silenciosa
    const explicitDesktopError = evaluatePurchaseModalities({
      ...scenario,
      evidence: [...scenario.evidence, firstEvidence],
      request: { ...cs2Profile, budgetCents: 500_000, preference: "desktop" },
    });
    expect(explicitDesktopError).toMatchObject({
      preference: "desktop",
      status: "preferred-blocked-alternative-available",
      alternativeModality: "parts",
      requiresUserChoiceForAlternative: true,
      availableModalities: ["parts"],
      partialFailure: { modality: "desktop", reason: "invalid-response" },
      preferredBlocker: {
        modality: "desktop",
        status: "error",
        reason: "invalid-response",
      },
    });
    expect(explicitDesktopError.primaryModality).toBeUndefined();

    // Sentido inverso: corrupção no catálogo de peças preserva recomendação do montado
    const corruptedPartsCatalog = {
      ...scenario.catalog,
      configurations: [
        {
          ...firstTower,
          items: [
            ...firstTower.items,
            { modelId: "modelo-inexistente", quantity: 1 },
          ],
        },
        ...scenario.catalog.configurations.slice(1),
      ],
    };
    const partsCorruptedCompare = evaluatePurchaseModalities({
      ...scenario,
      catalog: corruptedPartsCatalog,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(partsCorruptedCompare).toMatchObject({
      status: "single-eligible",
      primaryModality: "desktop",
      primaryReason: "only-eligible-modality",
      availableModalities: ["desktop"],
      partialFailure: { modality: "parts", reason: "invalid-response" },
      modalities: {
        desktop: { status: "recommended" },
        parts: { status: "error", reason: "invalid-response" },
      },
    });
    expect(partsCorruptedCompare.unavailableModality).toBeUndefined();

    // Preferência explícita por peças corrompidas: bloqueia preferida e oferece montado mediante escolha
    const explicitPartsError = evaluatePurchaseModalities({
      ...scenario,
      catalog: corruptedPartsCatalog,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "parts" },
    });
    expect(explicitPartsError).toMatchObject({
      preference: "parts",
      status: "preferred-blocked-alternative-available",
      alternativeModality: "desktop",
      requiresUserChoiceForAlternative: true,
      availableModalities: ["desktop"],
      partialFailure: { modality: "parts", reason: "invalid-response" },
      preferredBlocker: {
        modality: "parts",
        status: "error",
        reason: "invalid-response",
      },
    });
    expect(explicitPartsError.primaryModality).toBeUndefined();

    // Falha dupla prevista em ambas as origens -> status error sem indisponibilidade falsa
    const doubleFailure = evaluatePurchaseModalities({
      ...scenario,
      catalog: corruptedPartsCatalog,
      evidence: [...scenario.evidence, firstEvidence],
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    });
    expect(doubleFailure).toMatchObject({
      status: "error",
      availableModalities: [],
      modalities: {
        desktop: { status: "error", reason: "invalid-response" },
        parts: { status: "error", reason: "invalid-response" },
      },
    });
    expect(doubleFailure.primaryModality).toBeUndefined();
    expect(doubleFailure.unavailableModality).toBeUndefined();
  });

  it("mantém rejeição de pedido inválido e não captura erros inesperados de programação em evaluatePurchaseModalities", () => {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });

    // Pedido ou relógio inválido continua rejeitado imediatamente
    expect(() =>
      evaluatePurchaseModalities({
        ...scenario,
        request: { ...cs2Profile, budgetCents: 0, preference: "compare" },
      }),
    ).toThrow();
    expect(() =>
      evaluatePurchaseModalities({
        ...scenario,
        now: Number.NaN,
        request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
      }),
    ).toThrow();

    // Falha prevista de leitura do catálogo (CatalogReadError) é isolada como service-unavailable
    const desktopReadFailureInput = {
      ...scenario,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    };
    Object.defineProperty(desktopReadFailureInput, "evidence", {
      get() {
        throw new CatalogReadError("Serviço de montados indisponível");
      },
    });
    const isolatedReadFailure = evaluatePurchaseModalities(
      desktopReadFailureInput,
    );
    expect(isolatedReadFailure).toMatchObject({
      status: "single-eligible",
      primaryModality: "parts",
      partialFailure: { modality: "desktop", reason: "service-unavailable" },
    });

    // Erros inesperados de programação (TypeError ou Error genérico) nunca são engolidos
    const typeErrorInput = {
      ...scenario,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    };
    Object.defineProperty(typeErrorInput, "evidence", {
      get() {
        throw new TypeError("Erro inesperado de programação");
      },
    });
    expect(() => evaluatePurchaseModalities(typeErrorInput)).toThrow(TypeError);

    const genericErrorInput = {
      ...scenario,
      request: { ...cs2Profile, budgetCents: 500_000, preference: "compare" },
    };
    Object.defineProperty(genericErrorInput, "evidence", {
      get() {
        throw new Error("Bug não previsto");
      },
    });
    expect(() => evaluatePurchaseModalities(genericErrorInput)).toThrow(
      "Bug não previsto",
    );
  });
});

describe("G39 · Diferença comercial calculada apenas entre dois totais completos", () => {
  const cs2Profile = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };
  const allAdditionalCosts = [
    "assembly",
    "operating-system-license",
    "shipping",
    "monitor",
    "keyboard",
    "mouse",
  ];

  it("calcula R$ 270 entre R$ 4.490 e R$ 4.220 distinguindo itens no pacote, custos fora da conta e desconhecidos, sem prometer economia", () => {
    // Sem contexto do pacote montado: só hardware é confirmado no PIX; adicionais permanecem desconhecidos
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 449_000 },
        { kind: "complete", totalCents: 422_000 },
      ),
    ).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 422_000,
      differenceCents: 27_000,
      cheaperModality: "parts",
      includedInDesktopPackage: ["hardware"],
      outsideDesktopTotal: ["shipping"],
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: allAdditionalCosts,
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Com contexto do montado: licença, montagem e monitor inclusos no pacote; frete desconhecido nunca é subtraído
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 449_000 },
        { kind: "complete", totalCents: 422_000 },
        {
          assembly: { status: "configured" },
          operatingSystem: {
            installed: "present",
            name: "Windows 11 Home",
            usability: "usable",
            license: "licensed",
          },
          bundle: {
            monitor: { status: "included", modelId: "arc-24" },
            keyboard: { status: "excluded" },
            mouse: { status: "excluded" },
          },
        },
      ),
    ).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 422_000,
      differenceCents: 27_000,
      cheaperModality: "parts",
      includedInDesktopPackage: [
        "hardware",
        "assembly",
        "operating-system-license",
        "monitor",
      ],
      outsideDesktopTotal: ["shipping", "keyboard", "mouse"],
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: ["shipping"],
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Empate exato
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 449_000 },
        { kind: "complete", totalCents: 449_000 },
      ),
    ).toMatchObject({
      comparable: true,
      differenceCents: 0,
      cheaperModality: "tie",
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Sentido inverso (PC montado mais barato)
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 422_000 },
        { kind: "complete", totalCents: 449_000 },
      ),
    ).toMatchObject({
      comparable: true,
      desktopCents: 422_000,
      partsCents: 449_000,
      differenceCents: 27_000,
      cheaperModality: "desktop",
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Subtotal conhecido nunca produz diferença comercial
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 449_000 },
        { kind: "subtotal", knownSubtotalCents: 380_000 },
      ),
    ).toEqual({ comparable: false, reason: "subtotal-incomplete" });
    expect(
      compareCommercialTotals(
        { kind: "subtotal", knownSubtotalCents: 449_000 },
        { kind: "complete", totalCents: 422_000 },
      ),
    ).toEqual({ comparable: false, reason: "subtotal-incomplete" });

    // Falta de total em qualquer modalidade omite diferença
    expect(
      compareCommercialTotals(
        { kind: "complete", totalCents: 449_000 },
        { kind: "unknown" },
      ),
    ).toEqual({ comparable: false, reason: "missing-total" });
  });

  it("propaga inclusões do pacote montado e custos fora da conta na decisão sem subtrair valores desconhecidos", () => {
    // Montado com licença, monitor incluso (arc-24) e frete desconhecido: diferença preserva PIX exato sem descontar monitor
    const licensedWithMonitor = createModalityScenario({
      desktopPixCents: 449_000,
      desktopBundle: {
        monitor: { status: "included", modelId: "arc-24" },
        keyboard: { status: "excluded" },
        mouse: { status: "excluded" },
      },
    });
    const decisionWithMonitor = evaluatePurchaseModalities({
      ...licensedWithMonitor,
      request: { ...cs2Profile, budgetCents: 460_000, preference: "compare" },
    });
    expect(decisionWithMonitor.priceComparison).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 442_000,
      differenceCents: 7000,
      cheaperModality: "parts",
      includedInDesktopPackage: [
        "hardware",
        "assembly",
        "operating-system-license",
        "monitor",
      ],
      outsideDesktopTotal: ["shipping", "keyboard", "mouse"],
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: ["shipping"],
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Montado sem sistema e com monitor desconhecido: montagem no pacote, licença fora, frete e monitor desconhecidos
    const withoutOsUnknownMonitor = createModalityScenario({
      desktopPixCents: 449_000,
      desktopAssembly: { status: "without-os" },
      desktopOs: { installed: "absent" },
      desktopBundle: {
        monitor: { status: "unknown" },
        keyboard: { status: "excluded" },
        mouse: { status: "excluded" },
      },
    });
    const decisionWithoutOs = evaluatePurchaseModalities({
      ...withoutOsUnknownMonitor,
      request: { ...cs2Profile, budgetCents: 460_000, preference: "compare" },
    });
    expect(decisionWithoutOs.priceComparison).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 442_000,
      differenceCents: 7000,
      cheaperModality: "parts",
      includedInDesktopPackage: ["hardware", "assembly"],
      outsideDesktopTotal: [
        "operating-system-license",
        "shipping",
        "keyboard",
        "mouse",
      ],
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: ["shipping", "monitor"],
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Montagem parcial com licença trial: montagem completa e licença definitiva ficam fora do total do montado
    const partialWithTrial = createModalityScenario({
      desktopPixCents: 449_000,
      desktopAssembly: {
        status: "partial-assembly",
        pendingInstallations: ["graphics"],
      },
      desktopOs: {
        installed: "present",
        name: "Windows 11 Home (avaliação)",
        usability: "usable",
        license: "trial",
      },
    });
    const decisionPartialTrial = evaluatePurchaseModalities({
      ...partialWithTrial,
      request: { ...cs2Profile, budgetCents: 460_000, preference: "compare" },
    });
    expect(decisionPartialTrial.priceComparison).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 442_000,
      differenceCents: 7000,
      cheaperModality: "parts",
      includedInDesktopPackage: ["hardware"],
      outsideDesktopTotal: allAdditionalCosts,
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: ["shipping"],
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Ambas acima do teto ainda têm dois totais completos verificados, sem oferta selecionada para presumir inclusões
    const bothOver = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
      parts: {
        status: "over-budget",
        minimumCents: 422_000,
        missingCents: 22_000,
      },
    });
    expect(bothOver.priceComparison).toEqual({
      comparable: true,
      desktopCents: 449_000,
      partsCents: 422_000,
      differenceCents: 27_000,
      cheaperModality: "parts",
      includedInDesktopPackage: ["hardware"],
      outsideDesktopTotal: ["shipping"],
      outsidePartsTotal: allAdditionalCosts,
      unknownCosts: allAdditionalCosts,
      promisesFinalSavings: false,
      impliesHardwareEquivalence: false,
      impliesPerformanceEquivalence: false,
    });

    // Indisponível ou erro em um dos lados omite diferença
    const oneUnavailable = decidePurchaseModality({
      request: { ...cs2Profile, budgetCents: 400_000, preference: "compare" },
      desktop: {
        status: "over-budget",
        minimumCents: 449_000,
        missingCents: 49_000,
      },
      parts: { status: "unavailable", reason: "no-complete-offers" },
    });
    expect(oneUnavailable.priceComparison).toEqual({
      comparable: false,
      reason: "missing-total",
    });
  });
});

describe("G40 · Seis perfis, independência da comissão, ausência de FPS em estudo e pureza sem efeitos colaterais", () => {
  function createSixProfilesScenario() {
    const scenario = createModalityScenario({ desktopPixCents: 449_000 });
    const studyProfiles = [
      {
        purpose: "study-work" as const,
        workload: "cotidiano" as const,
        rank: 1,
        source: "https://referencia.example/estudo/cotidiano",
        simulated: true,
        rationale: "Adequado para navegação, aulas, documentos e reuniões.",
      },
      {
        purpose: "study-work" as const,
        workload: "multitarefa" as const,
        rank: 1,
        source: "https://referencia.example/estudo/multitarefa",
        simulated: true,
        rationale:
          "Adequado para planilhas, reuniões e várias abas simultâneas.",
      },
    ];
    const gamingProfiles = gameSchema.options.flatMap((game) =>
      prioritySchema.options.map((priority) => ({
        game,
        priority,
        resolution: "1080p" as const,
        rank: 1,
        source: `https://referencia.example/atlas-g/rev2/${game}-${priority}`,
        simulated: true,
        rationale: `Avaliação simulada para ${game} com foco em ${priority}.`,
      })),
    );
    const evidence: DesktopRevisionEvidence[] = [
      {
        desktopId: "atlas-g",
        revision: 2,
        profiles: [...gamingProfiles, ...studyProfiles],
      },
    ];
    return { ...scenario, evidence };
  }

  const gamingCases = gameSchema.options.flatMap((game) =>
    prioritySchema.options.map((priority) => [game, priority] as const),
  );

  it.each(gamingCases)(
    "exercita o perfil de jogo %s com prioridade %s em ambas as modalidades",
    (game, priority) => {
      const scenario = createSixProfilesScenario();
      const decision = evaluatePurchaseModalities({
        ...scenario,
        request: {
          purpose: "gaming",
          game,
          priority,
          resolution: "1080p",
          budgetCents: 450_000,
          preference: "compare",
        },
      });

      expect(decision.status).toBe("both-eligible");
      expect(decision.primaryModality).toBe("desktop");
      expect(decision.primaryReason).toBe("desktop-practicality");
      expect(decision.priceComparison).toMatchObject({
        comparable: true,
        desktopCents: 449_000,
        partsCents: 442_000,
        differenceCents: 7000,
        cheaperModality: "parts",
      });
      if (
        decision.modalities.desktop.status !== "recommended" ||
        decision.modalities.parts.status !== "recommended"
      ) {
        throw new Error("Ambas as modalidades deveriam estar recomendadas");
      }
      expect(decision.modalities.desktop.desktop.profile).toMatchObject({
        game,
        priority,
        resolution: "1080p",
      });
      expect(decision.modalities.parts.configuration.profile).toMatchObject({
        game,
        priority,
        resolution: "1080p",
      });
      expect(decision.modalities.desktop.desktop.offer).not.toHaveProperty(
        "url",
      );
    },
  );

  it.each(["cotidiano", "multitarefa"] as const)(
    "exercita o perfil de estudo %s omitindo completamente dados de jogo e FPS em ambas as modalidades",
    (workload) => {
      const scenario = createSixProfilesScenario();
      const decision = evaluatePurchaseModalities({
        ...scenario,
        request: {
          purpose: "study-work",
          workload,
          budgetCents: 500_000,
          preference: "compare",
        },
      });

      expect(decision.status).toBe("both-eligible");
      expect(decision.primaryModality).toBe("desktop");
      expect(decision.primaryReason).toBe("desktop-practicality");
      if (
        decision.modalities.desktop.status !== "recommended" ||
        decision.modalities.parts.status !== "recommended"
      ) {
        throw new Error("Ambas as modalidades deveriam estar recomendadas");
      }

      const desktopProfile = decision.modalities.desktop.desktop.profile;
      const partsProfile = decision.modalities.parts.configuration.profile;
      expect(desktopProfile).toMatchObject({
        purpose: "study-work",
        workload,
      });
      expect(partsProfile).toMatchObject({
        purpose: "study-work",
        workload,
      });

      for (const forbidden of [
        "game",
        "priority",
        "resolution",
        "benchmark",
        "fps",
      ]) {
        expect(desktopProfile).not.toHaveProperty(forbidden);
        expect(partsProfile).not.toHaveProperty(forbidden);
      }
      expect(JSON.stringify(decision)).not.toContain('"fps"');
      expect(JSON.stringify(decision)).not.toContain('"benchmark"');
    },
  );

  it("independe da comissão em ambas as modalidades e não grava dados, muta entradas nem cria tentativa", () => {
    const scenario = createSixProfilesScenario();
    const snapshot = structuredClone(scenario);

    const setItem = vi.fn();
    const storageMock = { setItem, getItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal("localStorage", storageMock);
    vi.stubGlobal("sessionStorage", storageMock);
    try {
      const request = {
        purpose: "study-work" as const,
        workload: "multitarefa" as const,
        budgetCents: 500_000,
        preference: "compare" as const,
      };
      const first = evaluatePurchaseModalities({ ...scenario, request });
      expect(setItem).not.toHaveBeenCalled();
      expect(storageMock.getItem).not.toHaveBeenCalled();
      expect(storageMock.removeItem).not.toHaveBeenCalled();
      expect(first).not.toHaveProperty("attemptId");
      expect(scenario).toEqual(snapshot);

      // Inverter comissão (affiliate) em todas as ofertas nunca muda a decisão nem escolhas comerciais
      for (const offer of scenario.catalog.offers) offer.affiliate = false;
      const withoutCommission = evaluatePurchaseModalities({
        ...scenario,
        request,
      });
      for (const offer of scenario.catalog.offers) offer.affiliate = true;
      const withCommission = evaluatePurchaseModalities({
        ...scenario,
        request,
      });

      expect(withoutCommission.status).toBe(withCommission.status);
      expect(withoutCommission.primaryModality).toBe(
        withCommission.primaryModality,
      );
      expect(withoutCommission.primaryReason).toBe(
        withCommission.primaryReason,
      );
      expect(withoutCommission.alternativeModality).toBe(
        withCommission.alternativeModality,
      );
      expect(withoutCommission.priceComparison).toEqual(
        withCommission.priceComparison,
      );
      if (
        withoutCommission.modalities.desktop.status !== "recommended" ||
        withCommission.modalities.desktop.status !== "recommended" ||
        withoutCommission.modalities.parts.status !== "recommended" ||
        withCommission.modalities.parts.status !== "recommended"
      ) {
        throw new Error("Ambas deveriam permanecer recomendadas");
      }
      expect(withoutCommission.modalities.desktop.desktop.id).toBe(
        withCommission.modalities.desktop.desktop.id,
      );
      expect(withoutCommission.modalities.desktop.desktop.offer.id).toBe(
        withCommission.modalities.desktop.desktop.offer.id,
      );
      expect(withoutCommission.modalities.parts.configuration.id).toBe(
        withCommission.modalities.parts.configuration.id,
      );
      expect(withoutCommission.modalities.parts.configuration.totalCents).toBe(
        withCommission.modalities.parts.configuration.totalCents,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
