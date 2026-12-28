import { describe, expect, it } from "vitest";
import { discoverDesktop } from "@/features/catalog/desktop-discovery";
import { desktopOfferConditionSchema } from "@/features/catalog/desktop-offer-conditions";
import { productCatalogSchema } from "@/features/catalog/products";
import { storeIdSchema } from "@/features/catalog/sellers";
import { expiredAtBoundary, referenceTime } from "@/mocks/catalog";
import { createProductCatalog } from "@/mocks/products";
import { directId, offer as mockOffer, partnerId } from "@/mocks/stores";
import {
  evaluateDesktopModality,
  rankEligibleDesktopCandidates,
  recommendDesktopFromAvailability,
} from "./modality-desktop";
import {
  commercialTotalSchema,
  desktopModalityOutcomeSchema,
  modalityRequestSchema,
  partsModalityOutcomeSchema,
  purchasePreferenceSchema,
} from "./modality-schemas";
import type { DesktopRevision } from "@/features/catalog/desktop-composition";
import type { DesktopOfferCondition } from "@/features/catalog/desktop-offer-conditions";
import type { DesktopRevisionEvidence } from "@/features/catalog/desktop-revision";

describe("G32 · Contratos Zod de entrada e resultado das modalidades de compra", () => {
  it("valida entrada de jogo e estudo separando preferências explícitas do padrão Comparar", () => {
    const defaultCompare = modalityRequestSchema.parse({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 450_000,
    });
    expect(defaultCompare).toEqual({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 450_000,
      preference: "compare",
    });

    const explicitDesktop = modalityRequestSchema.parse({
      purpose: "gaming",
      game: "valorant",
      priority: "qualidade",
      resolution: "1080p",
      budgetCents: 520_000,
      preference: "desktop",
    });
    expect(explicitDesktop.preference).toBe("desktop");

    const explicitPartsStudy = modalityRequestSchema.parse({
      purpose: "study-work",
      workload: "multitarefa",
      budgetCents: 380_000,
      preference: "parts",
    });
    expect(explicitPartsStudy).toEqual({
      purpose: "study-work",
      workload: "multitarefa",
      budgetCents: 380_000,
      preference: "parts",
    });

    expect(purchasePreferenceSchema.options).toEqual([
      "compare",
      "desktop",
      "parts",
    ]);
  });

  it("rejeita preferências inválidas, orçamento inválido, campos extras e mistura de jogo com estudo", () => {
    const invalidRequests = [
      {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450_000,
        preference: "ambos",
      },
      {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 0,
      },
      {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450_000.5,
      },
      {
        purpose: "study-work",
        workload: "cotidiano",
        budgetCents: 350_000,
        game: "cs2",
      },
      {
        purpose: "study-work",
        workload: "cotidiano",
        budgetCents: 350_000,
        extra: true,
      },
    ];
    for (const candidate of invalidRequests) {
      expect(modalityRequestSchema.safeParse(candidate).success).toBe(false);
    }
  });

  it("reutiliza estados de indisponibilidade, acima do teto, erro técnico e totais comerciais", () => {
    expect(
      partsModalityOutcomeSchema.safeParse({
        status: "over-budget",
        minimumCents: 442_000,
        missingCents: 2000,
      }).success,
    ).toBe(true);
    expect(
      desktopModalityOutcomeSchema.safeParse({
        status: "unavailable",
        reason: "no-profile-evidence",
      }).success,
    ).toBe(true);
    expect(
      desktopModalityOutcomeSchema.safeParse({
        status: "error",
        reason: "timeout",
      }).success,
    ).toBe(true);
    expect(
      desktopModalityOutcomeSchema.safeParse({
        status: "error",
        reason: "no-stock",
      }).success,
    ).toBe(false);

    expect(
      commercialTotalSchema.safeParse({
        kind: "complete",
        totalCents: 449_000,
      }).success,
    ).toBe(true);
    expect(
      commercialTotalSchema.safeParse({
        kind: "subtotal",
        knownSubtotalCents: 310_000,
      }).success,
    ).toBe(true);
    expect(commercialTotalSchema.safeParse({ kind: "unknown" }).success).toBe(
      true,
    );
    expect(
      commercialTotalSchema.safeParse({
        kind: "complete",
        totalCents: -100,
      }).success,
    ).toBe(false);
  });
});

const referenceNow = Date.parse(referenceTime);
const listingSource = {
  kind: "seller",
  reference: "Anúncio simulado de PCs montados",
} as const;
const excludedBundle = {
  monitor: { status: "excluded" as const },
  keyboard: { status: "excluded" as const },
  mouse: { status: "excluded" as const },
};
const atlasExactItems = [
  { role: "cpu", modelId: "cpu-b", quantity: 1 },
  { role: "motherboard", modelId: "motherboard", quantity: 1 },
  { role: "memory", modelId: "flux-d32", quantity: 1 },
  { role: "storage", modelId: "storage", quantity: 1 },
  { role: "powerSupply", modelId: "powerSupply", quantity: 1 },
  { role: "case", modelId: "case", quantity: 1 },
  { role: "graphics", modelId: "gpu-4060", quantity: 1 },
  { role: "cooling", modelId: "cooling", quantity: 1 },
] as const;

function createDesktopModalityFixture() {
  const base = createProductCatalog();
  const catalog = productCatalogSchema.parse({
    ...base,
    models: [
      ...base.models,
      {
        id: "atlas-pro",
        familyId: "atlas",
        brand: "Atlas",
        name: "Atlas Pro",
        status: "published",
        kind: "desktop",
        category: "computador",
      },
      {
        id: "atlas-parcial",
        familyId: "atlas",
        brand: "Atlas",
        name: "Atlas Parcial",
        status: "published",
        kind: "desktop",
        category: "computador",
      },
      {
        id: "atlas-draft",
        familyId: "atlas",
        brand: "Atlas",
        name: "Atlas Rascunho",
        status: "draft",
        kind: "desktop",
        category: "computador",
      },
    ],
    offers: [
      ...base.offers,
      {
        ...mockOffer("atlas-g", 1, 449_000),
        id: "oferta-atlas-g-orbital",
        storeId: storeIdSchema.parse("orbital"),
        sellerId: partnerId,
        fulfilledBy: "platform",
        url: "https://orbital.example/atlas-g",
      },
      {
        ...mockOffer("atlas-pro", 1, 469_000),
        id: "oferta-atlas-pro",
        storeId: storeIdSchema.parse("loja-b"),
        sellerId: directId,
        url: "https://loja-b.example/atlas-pro",
      },
      {
        ...mockOffer("atlas-parcial", 1, 399_000),
        id: "oferta-atlas-parcial",
        storeId: storeIdSchema.parse("loja-a"),
        sellerId: directId,
        url: "https://loja-a.example/atlas-parcial",
      },
      {
        ...mockOffer("atlas-draft", 1, 350_000),
        id: "oferta-atlas-draft",
        storeId: storeIdSchema.parse("loja-a"),
        sellerId: directId,
        url: "https://loja-a.example/atlas-draft",
      },
    ],
  });

  const revisions: DesktopRevision[] = [
    {
      desktopId: "atlas-g",
      revision: 1,
      status: "archived",
      composition: {
        kind: "exact",
        items: atlasExactItems.map((item) =>
          item.role === "storage" ? { ...item, modelId: "nova-x4" } : item,
        ),
        gaps: [],
      },
      source: listingSource,
    },
    {
      desktopId: "atlas-g",
      revision: 2,
      status: "published",
      composition: { kind: "exact", items: [...atlasExactItems], gaps: [] },
      source: listingSource,
    },
    {
      desktopId: "atlas-pro",
      revision: 1,
      status: "published",
      composition: { kind: "exact", items: [...atlasExactItems], gaps: [] },
      source: listingSource,
    },
    {
      desktopId: "atlas-parcial",
      revision: 1,
      status: "published",
      composition: {
        kind: "partial",
        items: atlasExactItems.filter((item) => item.role !== "case"),
        gaps: [
          {
            role: "case",
            kind: "unknown",
            summary: "Gabinete não confirmado",
            source: listingSource,
          },
        ],
      },
      source: listingSource,
    },
    {
      desktopId: "atlas-draft",
      revision: 1,
      status: "published",
      composition: { kind: "exact", items: [...atlasExactItems], gaps: [] },
      source: listingSource,
    },
  ];

  const conditions: DesktopOfferCondition[] = [
    desktopOfferConditionSchema.parse({
      offerId: "oferta-atlas-g",
      desktopId: "atlas-g",
      revision: 2,
      storeId: "loja-a",
      sellerId: "direct",
      assembly: { status: "configured" },
      operatingSystem: {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
        license: "licensed",
      },
      bundle: excludedBundle,
      source: listingSource,
    }),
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
    desktopOfferConditionSchema.parse({
      offerId: "oferta-atlas-pro",
      desktopId: "atlas-pro",
      revision: 1,
      storeId: "loja-b",
      sellerId: "direct",
      assembly: { status: "configured" },
      operatingSystem: {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
        license: "licensed",
      },
      bundle: excludedBundle,
      source: listingSource,
    }),
    desktopOfferConditionSchema.parse({
      offerId: "oferta-atlas-parcial",
      desktopId: "atlas-parcial",
      revision: 1,
      storeId: "loja-a",
      sellerId: "direct",
      assembly: { status: "configured" },
      operatingSystem: {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
        license: "licensed",
      },
      bundle: excludedBundle,
      source: listingSource,
    }),
    desktopOfferConditionSchema.parse({
      offerId: "oferta-atlas-draft",
      desktopId: "atlas-draft",
      revision: 1,
      storeId: "loja-a",
      sellerId: "direct",
      assembly: { status: "configured" },
      operatingSystem: {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
        license: "licensed",
      },
      bundle: excludedBundle,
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
          rank: 2,
          source: "https://referencia.example/atlas-g/rev2/cs2",
          simulated: true,
          rationale: "Adequado para CS2 em 1080p com foco em fluidez.",
        },
        {
          purpose: "study-work",
          workload: "cotidiano",
          rank: 1,
          source: "https://referencia.example/atlas-g/rev2/estudo",
          simulated: true,
          rationale: "Adequado para uso cotidiano em estudo e trabalho.",
        },
      ],
    },
    {
      desktopId: "atlas-pro",
      revision: 1,
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          rank: 1,
          source: "https://referencia.example/atlas-pro/rev1/cs2",
          simulated: true,
          rationale: "Preferência editorial para CS2 em 1080p.",
        },
      ],
    },
    {
      desktopId: "atlas-parcial",
      revision: 1,
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          rank: 1,
          source: "https://referencia.example/atlas-parcial/rev1/cs2",
          simulated: true,
          rationale: "Evidência simulada em composição parcial.",
        },
      ],
    },
    {
      desktopId: "atlas-draft",
      revision: 1,
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          rank: 1,
          source: "https://referencia.example/atlas-draft/rev1/cs2",
          simulated: true,
          rationale: "Evidência em produto rascunho.",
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

describe("G33 · Elegibilidade de PCs montados para o Modo Guiado", () => {
  const cs2Fluidez = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it("exige revisão publicada, evidência do perfil, entrega e oferta elegível, rejeitando item apenas pesquisável na Busca", () => {
    const fixture = createDesktopModalityFixture();

    const revision = fixture.revisions.find(
      (item) => item.desktopId === "atlas-parcial",
    );
    if (!revision) throw new Error("Revisão parcial ausente");
    expect(discoverDesktop({ ...fixture, revision })?.offers).toHaveLength(1);

    for (const entry of fixture.catalog.offers) {
      if (
        ["cpu-b", "gpu-4060", "storage", "motherboard"].includes(entry.modelId)
      ) {
        entry.inStock = false;
      }
    }

    const availability = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    expect(availability.status).toBe("available");
    if (availability.status !== "available")
      throw new Error("Montados elegíveis esperados");

    // atlas-parcial (composição parcial) e atlas-draft (rascunho) ficam de fora
    expect(availability.desktops.map((item) => item.id)).toEqual([
      "atlas-pro",
      "atlas-g",
    ]);
    for (const desktop of availability.desktops) {
      expect(desktop.offer).not.toHaveProperty("url");
    }
  });

  it("retorna indisponibilidade específica quando faltam montados, evidência do perfil ou ofertas válidas", () => {
    const fixture = createDesktopModalityFixture();

    expect(
      evaluateDesktopModality({
        ...fixture,
        revisions: [],
        conditions: [],
        evidence: [],
        profile: cs2Fluidez,
        budgetCents: 500_000,
      }),
    ).toEqual({ status: "unavailable", reason: "empty-catalog" });

    // Sem evidência para valorant/qualidade
    expect(
      evaluateDesktopModality({
        ...fixture,
        profile: {
          game: "valorant",
          priority: "qualidade",
          resolution: "1080p",
        },
        budgetCents: 500_000,
      }),
    ).toEqual({ status: "unavailable", reason: "no-profile-evidence" });

    // Ofertas válidas expiradas para todos os montados elegíveis em study-work/cotidiano
    for (const entry of fixture.catalog.offers) {
      if (entry.modelId === "atlas-g") entry.checkedAt = expiredAtBoundary;
    }
    expect(
      evaluateDesktopModality({
        ...fixture,
        profile: { purpose: "study-work", workload: "cotidiano" },
        budgetCents: 500_000,
      }),
    ).toEqual({ status: "unavailable", reason: "no-complete-offers" });
  });

  it("rejeita oferta associada a uma condição quando duplicada ou malformada", () => {
    const fixture = createDesktopModalityFixture();
    const offer = fixture.catalog.offers.find(
      (item) => item.id === "oferta-atlas-g",
    );
    if (!offer) throw new Error("Oferta ausente");
    fixture.catalog.offers.push({ ...offer });
    expect(() =>
      rankEligibleDesktopCandidates({ ...fixture, profile: cs2Fluidez }),
    ).toThrow(/duplicada/);
    fixture.catalog.offers.pop();
    offer.pixCents = -1;
    expect(() =>
      rankEligibleDesktopCandidates({ ...fixture, profile: cs2Fluidez }),
    ).toThrow();
  });

  it("rejeita evidência órfã vinculada a revisão inexistente e evidência duplicada, alinhado à descoberta", () => {
    const fixture = createDesktopModalityFixture();
    const firstEvidence = fixture.evidence[0];
    if (!firstEvidence) throw new Error("Evidência ausente");

    expect(() =>
      rankEligibleDesktopCandidates({
        ...fixture,
        evidence: [...fixture.evidence, { ...firstEvidence, revision: 99 }],
        profile: cs2Fluidez,
      }),
    ).toThrow(/revisão inexistente/i);

    expect(() =>
      rankEligibleDesktopCandidates({
        ...fixture,
        evidence: [...fixture.evidence, firstEvidence],
        profile: cs2Fluidez,
      }),
    ).toThrow(/duplicada/i);
  });
});

describe("G34 · Ordenação editorial, preço, ID estável, deduplicação e independência da comissão", () => {
  const cs2Fluidez = {
    game: "cs2" as const,
    priority: "fluidez" as const,
    resolution: "1080p" as const,
  };

  it("ordena por preferência editorial, preço e ID estável sem duplicar modelo/revisão por vendedor", () => {
    const fixture = createDesktopModalityFixture();

    // Terceiro montado elegível empatando em rank e preço com atlas-pro para testar desempate por ID estável
    fixture.catalog.models.push({
      id: "atlas-alpha",
      familyId: "atlas",
      brand: "Atlas",
      name: "Atlas Alpha",
      status: "published",
      kind: "desktop",
      category: "computador",
    });
    fixture.catalog.offers.push({
      ...mockOffer("atlas-alpha", 1, 469_000),
      id: "oferta-atlas-alpha",
      storeId: storeIdSchema.parse("loja-a"),
      sellerId: directId,
      url: "https://loja-a.example/atlas-alpha",
    });
    fixture.revisions.push({
      desktopId: "atlas-alpha",
      revision: 1,
      status: "published",
      composition: { kind: "exact", items: [...atlasExactItems], gaps: [] },
      source: listingSource,
    });
    fixture.conditions.push(
      desktopOfferConditionSchema.parse({
        offerId: "oferta-atlas-alpha",
        desktopId: "atlas-alpha",
        revision: 1,
        storeId: "loja-a",
        sellerId: "direct",
        assembly: { status: "configured" },
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "usable",
          license: "licensed",
        },
        bundle: excludedBundle,
        source: listingSource,
      }),
    );
    fixture.evidence.push({
      desktopId: "atlas-alpha",
      revision: 1,
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          rank: 1,
          source: "https://referencia.example/atlas-alpha/rev1/cs2",
          simulated: true,
          rationale: "Empate de rank e preço com Atlas Pro.",
        },
      ],
    });

    fixture.baselines = structuredClone(fixture.revisions);
    const baseline = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    expect(baseline.status).toBe("available");
    if (baseline.status !== "available")
      throw new Error("Candidatos montados esperados");

    // Ordem: atlas-alpha (rank 1, 469k, id menor) -> atlas-pro (rank 1, 469k) -> atlas-g (rank 2, 449k, deduplicado de 2 vendedores)
    expect(baseline.desktops.map((item) => item.id)).toEqual([
      "atlas-alpha",
      "atlas-pro",
      "atlas-g",
    ]);
    const atlasG = baseline.desktops.find((item) => item.id === "atlas-g");
    expect(atlasG).toMatchObject({
      id: "atlas-g",
      revision: 2,
      pixCents: 449_000,
      storeCount: 2,
      offerCount: 2,
      offer: { id: "oferta-atlas-g-orbital" },
    });

    // Inversão completa das listas de entrada produz resultado idêntico
    const reversed = rankEligibleDesktopCandidates({
      catalog: {
        ...fixture.catalog,
        models: [...fixture.catalog.models].reverse(),
        offers: [...fixture.catalog.offers].reverse(),
        stores: [...fixture.catalog.stores].reverse().map((store) => ({
          ...store,
          sellers: [...store.sellers].reverse(),
        })),
      },
      revisions: [...fixture.revisions].reverse(),
      baselines: [...fixture.baselines].reverse(),
      conditions: [...fixture.conditions].reverse(),
      evidence: [...fixture.evidence].reverse(),
      profile: cs2Fluidez,
      now: fixture.now,
    });
    expect(reversed).toEqual(baseline);

    // Inverter comissão (affiliate) em todas as ofertas nunca altera ranking nem oferta escolhida
    for (const offer of fixture.catalog.offers) offer.affiliate = false;
    const noCommission = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    for (const offer of fixture.catalog.offers) offer.affiliate = true;
    const allCommission = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    expect(
      noCommission.status === "available" &&
        noCommission.desktops.map((d) => [d.id, d.offer.id, d.pixCents]),
    ).toEqual(
      allCommission.status === "available" &&
        allCommission.desktops.map((d) => [d.id, d.offer.id, d.pixCents]),
    );
  });

  it("desempata ofertas de mesmo preço pela melhor condição de entrega e ignora oferta mais barata inelegível", () => {
    const fixture = createDesktopModalityFixture();

    // Iguala o preço das duas lojas do Atlas G (loja-a configured vs orbital without-os)
    const lojaAOffer = fixture.catalog.offers.find(
      (entry) => entry.id === "oferta-atlas-g",
    );
    const orbitalOffer = fixture.catalog.offers.find(
      (entry) => entry.id === "oferta-atlas-g-orbital",
    );
    if (!lojaAOffer || !orbitalOffer) throw new Error("Ofertas ausentes");
    lojaAOffer.pixCents = 449_000;
    orbitalOffer.pixCents = 449_000;
    lojaAOffer.affiliate = false;
    orbitalOffer.affiliate = true;

    // Oferta mais barata com separate-parts não mascara a oferta elegível
    fixture.catalog.offers.push({
      ...mockOffer("atlas-g", 1, 310_000),
      id: "oferta-atlas-g-pecas",
      storeId: storeIdSchema.parse("loja-a"),
      sellerId: directId,
      url: "https://loja-a.example/atlas-g-pecas",
    });
    fixture.conditions.push(
      desktopOfferConditionSchema.parse({
        offerId: "oferta-atlas-g-pecas",
        desktopId: "atlas-g",
        revision: 2,
        storeId: "loja-a",
        sellerId: "direct",
        assembly: { status: "separate-parts" },
        operatingSystem: { installed: "absent" },
        bundle: excludedBundle,
      }),
    );

    const ranked = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    expect(ranked.status).toBe("available");
    if (ranked.status !== "available") throw new Error("Candidatos esperados");

    const atlasG = ranked.desktops.find((item) => item.id === "atlas-g");
    expect(atlasG).toMatchObject({
      pixCents: 449_000,
      offer: { id: "oferta-atlas-g" },
      assembly: { status: "configured" },
      readyToUse: true,
      storeCount: 2,
      offerCount: 2,
    });
  });

  it("aplica comparableBenchmark em montados de jogo, omitindo FPS com preset unknown e preservando medição comparável", () => {
    const fixture = createDesktopModalityFixture();
    const validBenchmark = {
      fps: 185,
      metric: "average-fps" as const,
      scope: "complete-system" as const,
      reviewStatus: "validated" as const,
      sourceKind: "laboratory" as const,
      source: "https://medicao.example/atlas-pro/cs2",
      date: "2026-12-10",
      configurationId: "atlas-pro",
      revision: 1,
      game: "cs2" as const,
      priority: "fluidez" as const,
      resolution: "1080p" as const,
      preset: "baixo",
    };

    const atlasProEv = fixture.evidence.find(
      (entry) => entry.desktopId === "atlas-pro",
    );
    const atlasGEv = fixture.evidence.find(
      (entry) => entry.desktopId === "atlas-g",
    );
    if (!atlasProEv || !atlasGEv) throw new Error("Evidências ausentes");

    // Atlas Pro: benchmark comparável completo -> preservado
    atlasProEv.profiles = [
      {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        rank: 1,
        preset: "baixo",
        source: "https://referencia.example/atlas-pro/rev1/cs2",
        simulated: true,
        rationale: "Medição comparável de CS2.",
        benchmark: validBenchmark,
      },
    ];
    // Atlas G: benchmark com preset unknown -> omitido por comparableBenchmark
    atlasGEv.profiles = [
      {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        rank: 2,
        preset: "unknown",
        source: "https://referencia.example/atlas-g/rev2/cs2",
        simulated: true,
        rationale: "Adequado para CS2 sem ajuste gráfico comparável.",
        benchmark: {
          ...validBenchmark,
          configurationId: "atlas-g",
          revision: 2,
          preset: "unknown",
        },
      },
    ];

    const ranked = rankEligibleDesktopCandidates({
      ...fixture,
      profile: cs2Fluidez,
    });
    expect(ranked.status).toBe("available");
    if (ranked.status !== "available") throw new Error("Candidatos esperados");

    const atlasPro = ranked.desktops.find((item) => item.id === "atlas-pro");
    const atlasG = ranked.desktops.find((item) => item.id === "atlas-g");
    expect(atlasPro?.profile).toMatchObject({
      benchmark: { fps: 185, preset: "baixo", simulated: true },
    });
    expect(atlasG?.profile).not.toHaveProperty("benchmark.fps");
  });

  it("prioriza montado configurado e pronto para usar dentro do teto sem ocultar oferta sem sistema mais barata nem distorcer minimumCents", () => {
    const fixture = createDesktopModalityFixture();
    const studyCotidiano = {
      purpose: "study-work" as const,
      workload: "cotidiano" as const,
    };

    // Adiciona oferta configured com bundle unknown pelo mesmo preço (475_000) em loja-b:
    // loja-a (configured + readyToUse: true) deve vencer loja-b (configured + readyToUse: false) e orbital (without-os 449_000)
    fixture.catalog.offers.push({
      ...mockOffer("atlas-g", 1, 475_000),
      id: "oferta-atlas-g-bundle-unknown",
      storeId: storeIdSchema.parse("loja-b"),
      sellerId: directId,
      url: "https://loja-b.example/atlas-g-unknown",
    });
    fixture.conditions.push(
      desktopOfferConditionSchema.parse({
        offerId: "oferta-atlas-g-bundle-unknown",
        source: listingSource,
        desktopId: "atlas-g",
        revision: 2,
        storeId: "loja-b",
        sellerId: "direct",
        assembly: { status: "configured" },
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "usable",
          license: "licensed",
        },
        bundle: {
          monitor: { status: "unknown" },
          keyboard: { status: "excluded" },
          mouse: { status: "excluded" },
        },
      }),
    );

    // Teto R$ 5.000: todas cabem -> escolhe loja-a (configured + readyToUse: true, 475_000)
    const at500 = evaluateDesktopModality({
      ...fixture,
      profile: studyCotidiano,
      budgetCents: 500_000,
    });
    expect(at500).toMatchObject({
      status: "recommended",
      desktop: {
        id: "atlas-g",
        pixCents: 475_000,
        offer: { id: "oferta-atlas-g" },
        assembly: { status: "configured" },
        readyToUse: true,
        storeCount: 3,
        offerCount: 3,
      },
    });

    // Teto R$ 4.600: apenas orbital (without-os, 449_000) cabe -> oferta mais barata não fica oculta
    const at460 = evaluateDesktopModality({
      ...fixture,
      profile: studyCotidiano,
      budgetCents: 460_000,
    });
    expect(at460).toMatchObject({
      status: "recommended",
      desktop: {
        id: "atlas-g",
        pixCents: 449_000,
        offer: { id: "oferta-atlas-g-orbital" },
        assembly: { status: "without-os" },
        readyToUse: false,
        storeCount: 3,
        offerCount: 3,
      },
    });

    // Teto R$ 4.000: nenhuma cabe -> minimumCents reporta o menor PIX real (449_000)
    const at400 = evaluateDesktopModality({
      ...fixture,
      profile: studyCotidiano,
      budgetCents: 400_000,
    });
    expect(at400).toEqual({
      status: "over-budget",
      minimumCents: 449_000,
      missingCents: 49_000,
    });
  });

  it("não reaproveita evidência após mudança da composição com a mesma revisão", () => {
    const fixture = createDesktopModalityFixture();
    const revision = fixture.revisions.find(
      (item) => item.desktopId === "atlas-g" && item.revision === 2,
    );
    if (!revision) throw new Error("Revisão ausente");
    revision.composition.items = revision.composition.items.map((item) =>
      item.role === "storage" ? { ...item, modelId: "nova-x4" } : item,
    );
    expect(
      rankEligibleDesktopCandidates({
        ...fixture,
        profile: { purpose: "study-work", workload: "cotidiano" },
      }),
    ).toEqual({ status: "unavailable", reason: "no-profile-evidence" });
  });

  it("rejeita respostas parciais ou divergentes antes de decidir pelo teto", () => {
    const ranked = rankEligibleDesktopCandidates({
      ...createDesktopModalityFixture(),
      profile: { purpose: "study-work", workload: "cotidiano" },
    });
    if (ranked.status !== "available") throw new Error("Candidatos esperados");
    const [cheap, expensive] = ranked.offersByDesktop.get("atlas-g") ?? [];
    if (!cheap || !expensive) throw new Error("Duas ofertas esperadas");
    for (const variants of [
      [expensive],
      [expensive, expensive],
      [cheap, { ...expensive, revision: 1 }],
      [cheap, { ...expensive, id: "outro-pc" }],
      [cheap, { ...expensive, offerCount: 1 }],
      [
        cheap,
        { ...expensive, offer: { ...expensive.offer, id: "outra-oferta" } },
      ],
    ]) {
      expect(() =>
        recommendDesktopFromAvailability(
          { ...ranked, offersByDesktop: new Map([["atlas-g", variants]]) },
          449_000,
        ),
      ).toThrow(expect.objectContaining({ reason: "invalid-response" }));
    }
    expect(
      recommendDesktopFromAvailability(
        {
          ...ranked,
          offersByDesktop: new Map([["atlas-g", [expensive, cheap]]]),
        },
        449_000,
      ),
    ).toMatchObject({ status: "recommended", desktop: cheap });
  });

  it("exige offersByDesktop completo e não vazio para cada candidato em recommendDesktopFromAvailability", () => {
    const fixture = createDesktopModalityFixture();
    const ranked = rankEligibleDesktopCandidates({
      ...fixture,
      profile: { purpose: "study-work", workload: "cotidiano" },
    });
    expect(ranked.status).toBe("available");
    if (ranked.status !== "available") throw new Error("Candidatos esperados");

    expect(() =>
      recommendDesktopFromAvailability(
        {
          ...ranked,
          offersByDesktop: new Map(),
        },
        500_000,
      ),
    ).toThrow(/ofertas elegíveis ausentes/i);

    expect(() =>
      recommendDesktopFromAvailability(
        {
          ...ranked,
          offersByDesktop: new Map([["atlas-g", []]]),
        },
        500_000,
      ),
    ).toThrow(/ofertas elegíveis ausentes/i);
  });
});
