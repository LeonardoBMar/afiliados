import { describe, expect, it } from "vitest";
import {
  createAtlasRevision,
  exactItems,
  listingSource,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import {
  desktopRevisionSchema,
  validateDesktopRevision,
  validateDesktopRevisions,
} from "./desktop-composition";
import {
  compareDesktopRevisions,
  desktopRevisionEvidenceSchema,
  isRevisionEvidenceValid,
} from "./desktop-revision";

const baseRevision = createAtlasRevision();

describe("Revisão do conjunto", () => {
  it("valida revisão técnica positiva separada de campos comerciais de oferta", () => {
    const catalog = createProductCatalog();

    expect(validateDesktopRevision(catalog, baseRevision).success).toBe(true);

    for (const invalid of [
      { ...baseRevision, revision: 0 },
      { ...baseRevision, revision: -1 },
      { ...baseRevision, revision: 1.5 },
      { ...baseRevision, desktopId: " " },
      { ...baseRevision, pixCents: 475_000 },
      { ...baseRevision, offerId: "oferta-atlas-g" },
      { ...baseRevision, storeId: "loja-a" },
      { ...baseRevision, sellerId: "direct" },
    ]) {
      expect(desktopRevisionSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("rejeita desktop inexistente, modelo de outro tipo, revisão duplicada ou duas publicadas", () => {
    const catalog = createProductCatalog();

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        desktopId: "inexistente",
      }).success,
    ).toBe(false);
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        desktopId: "gpu-4060",
      }).success,
    ).toBe(false);
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        desktopId: "arc-24",
      }).success,
    ).toBe(false);

    expect(
      validateDesktopRevisions(catalog, [baseRevision, baseRevision]).success,
    ).toBe(false);

    expect(
      validateDesktopRevisions(catalog, [
        baseRevision,
        { ...baseRevision, revision: 2, status: "published" },
      ]).success,
    ).toBe(false);

    expect(
      validateDesktopRevisions(catalog, [
        { ...baseRevision, status: "archived" },
        { ...baseRevision, revision: 2, status: "published" },
      ]).success,
    ).toBe(true);
  });

  it("preserva a variante e o histórico quando a loja troca a GPU no mesmo anúncio", () => {
    const catalog = createProductCatalog();
    const original = { ...baseRevision, status: "archived" };
    const changed = {
      ...baseRevision,
      composition: {
        ...baseRevision.composition,
        items: exactItems.map((item) =>
          item.role === "graphics" ? { ...item, modelId: "gpu-4060-ti" } : item,
        ),
      },
    };
    expect(validateDesktopRevisions(catalog, [original, changed]).success).toBe(
      false,
    );
    const history = validateDesktopRevisions(catalog, [
      original,
      { ...changed, revision: 2 },
    ]);
    expect(history.success).toBe(true);
    expect(
      history.data?.map((entry) => [
        entry.revision,
        entry.status,
        entry.composition.items.find((item) => item.role === "graphics")
          ?.modelId,
      ]),
    ).toEqual([
      [1, "archived", "gpu-4060"],
      [2, "published", "gpu-4060-ti"],
    ]);
  });

  it("não exige nova revisão técnica quando a composição é idêntica, mas exige após troca técnica", () => {
    const reordered = {
      ...baseRevision,
      composition: {
        ...baseRevision.composition,
        items: [...exactItems].reverse(),
      },
    };
    expect(compareDesktopRevisions(baseRevision, reordered)).toEqual({
      status: "unchanged",
      requiresNewRevision: false,
      changes: [],
    });

    const swapped = {
      ...baseRevision,
      composition: {
        ...baseRevision.composition,
        items: exactItems.map((item) =>
          item.role === "storage" ? { ...item, modelId: "nova-x4" } : item,
        ),
      },
    };
    expect(compareDesktopRevisions(baseRevision, swapped)).toEqual({
      status: "changed",
      requiresNewRevision: true,
      changes: ["items"],
    });

    expect(
      compareDesktopRevisions(baseRevision, {
        ...baseRevision,
        desktopId: "atlas-g-32gb",
      }),
    ).toEqual({
      status: "different-variant",
      requiresNewRevision: false,
      changes: [],
    });
  });

  it("invalida a evidência da revisão anterior quando a revisão muda ou há alteração técnica sem versionamento", () => {
    const evidence = {
      desktopId: "atlas-g",
      revision: 1,
      profiles: [
        {
          game: "cs2" as const,
          priority: "fluidez" as const,
          resolution: "1080p" as const,
          rank: 1,
          source: "https://referencia.example/atlas-g/cs2",
          simulated: true,
          rationale: "Avaliação simulada para CS2 em 1080p.",
        },
      ],
    };

    expect(isRevisionEvidenceValid(evidence, baseRevision, baseRevision)).toBe(
      true,
    );
    expect(
      isRevisionEvidenceValid(
        evidence,
        { ...baseRevision, revision: 2 },
        baseRevision,
      ),
    ).toBe(false);

    const drifted = {
      ...baseRevision,
      composition: {
        ...baseRevision.composition,
        items: exactItems.map((item) =>
          item.role === "graphics" ? { ...item, modelId: "video-b" } : item,
        ),
      },
    };
    expect(isRevisionEvidenceValid(evidence, drifted, undefined)).toBe(false);
    expect(isRevisionEvidenceValid(evidence, drifted, baseRevision)).toBe(
      false,
    );
    expect(
      isRevisionEvidenceValid(evidence, baseRevision, {
        ...baseRevision,
        revision: 2,
      }),
    ).toBe(false);
  });

  it("rejeita perfil duplicado ou benchmark de outra revisão na evidência e aceita estudo e trabalho", () => {
    const studyEvidence = {
      desktopId: "atlas-g",
      revision: 1,
      profiles: [
        {
          purpose: "study-work" as const,
          workload: "cotidiano" as const,
          rank: 1,
          source: "https://referencia.example/atlas-g/cotidiano",
          simulated: true,
          rationale: "Atende uso cotidiano em estudo e trabalho.",
        },
        {
          purpose: "study-work" as const,
          workload: "multitarefa" as const,
          rank: 1,
          source: "https://referencia.example/atlas-g/multitarefa",
          simulated: true,
          rationale: "Atende multitarefa com folga de memória.",
        },
      ],
    };
    expect(desktopRevisionEvidenceSchema.safeParse(studyEvidence).success).toBe(
      true,
    );

    expect(
      desktopRevisionEvidenceSchema.safeParse({
        ...studyEvidence,
        profiles: [studyEvidence.profiles[0], studyEvidence.profiles[0]],
      }).success,
    ).toBe(false);

    expect(
      desktopRevisionEvidenceSchema.safeParse({
        desktopId: "atlas-g",
        revision: 2,
        profiles: [
          {
            game: "cs2",
            priority: "fluidez",
            resolution: "1080p",
            rank: 1,
            source: "https://referencia.example/atlas-g/cs2",
            simulated: true,
            rationale: "Medição da revisão anterior.",
            benchmark: {
              configurationId: "atlas-g",
              revision: 1,
              game: "cs2",
              priority: "fluidez",
              resolution: "1080p",
              metric: "average-fps",
              fps: 180,
              preset: "baixo",
              source: "https://medicao.example/atlas-g/cs2",
              simulated: true,
            },
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("ignora troca apenas da fonte do anúncio e detecta mudanças de kind, gaps e inclusions", () => {
    const otherStoreSource = {
      ...baseRevision,
      source: { kind: "seller" as const, reference: "Anúncio da loja B" },
    };
    expect(compareDesktopRevisions(baseRevision, otherStoreSource)).toEqual({
      status: "unchanged",
      requiresNewRevision: false,
      changes: [],
    });

    const partial = {
      ...baseRevision,
      composition: {
        kind: "partial" as const,
        items: exactItems.filter((item) => item.role !== "powerSupply"),
        gaps: [
          {
            role: "powerSupply" as const,
            kind: "unknown" as const,
            summary: "Fonte 550 W",
            source: listingSource,
          },
        ],
      },
    };
    expect(compareDesktopRevisions(baseRevision, partial)).toEqual({
      status: "changed",
      requiresNewRevision: true,
      changes: ["composition-kind", "items", "gaps"],
    });
  });
});

describe("Composição exata, parcial e variável", () => {
  it("exige modelo, inclusão ou lacuna explícita para cada função essencial", () => {
    const catalog = createProductCatalog();
    const items = exactItems.filter((item) => item.role !== "powerSupply");
    for (const composition of [
      { kind: "exact", items },
      { kind: "exact", items: exactItems.slice(0, 1) },
      { kind: "partial", items: [], gaps: [{ role: "case", kind: "unknown" }] },
    ]) {
      expect(
        validateDesktopRevision(catalog, { ...baseRevision, composition })
          .success,
      ).toBe(false);
    }
  });

  it("aceita composição parcial e variável com lacunas explícitas sem inventar modelo", () => {
    const catalog = createProductCatalog();

    const partial = {
      desktopId: "atlas-g",
      revision: 1,
      status: "in-review" as const,
      composition: {
        kind: "partial" as const,
        items: exactItems.filter(
          (item) => item.role !== "powerSupply" && item.role !== "motherboard",
        ),
        gaps: [
          {
            role: "powerSupply" as const,
            kind: "unknown" as const,
            summary: "Fonte 550 W",
            source: listingSource,
          },
          {
            role: "motherboard" as const,
            kind: "unknown" as const,
          },
        ],
      },
    };
    expect(validateDesktopRevision(catalog, partial).success).toBe(true);

    const variable = {
      desktopId: "atlas-g",
      revision: 2,
      status: "in-review" as const,
      composition: {
        kind: "variable" as const,
        items: exactItems.filter(
          (item) => item.role !== "storage" && item.role !== "powerSupply",
        ),
        gaps: [
          {
            role: "storage" as const,
            kind: "variable" as const,
            summary: "SSD NVMe 1 TB conforme estoque",
            source: listingSource,
          },
          {
            role: "powerSupply" as const,
            kind: "unknown" as const,
            summary: "Fonte 550 W",
            source: listingSource,
          },
        ],
      },
    };
    expect(validateDesktopRevision(catalog, variable).success).toBe(true);
  });

  it("rejeita incoerência entre tipo de composição e lacunas", () => {
    const catalog = createProductCatalog();

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: exactItems.filter((item) => item.role !== "powerSupply"),
          gaps: [{ role: "powerSupply", kind: "unknown" }],
        },
      }).success,
    ).toBe(false);

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "partial",
          items: [...exactItems],
          gaps: [],
        },
      }).success,
    ).toBe(false);

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "partial",
          items: exactItems.filter((item) => item.role !== "storage"),
          gaps: [{ role: "storage", kind: "variable" }],
        },
      }).success,
    ).toBe(false);

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "variable",
          items: exactItems.filter((item) => item.role !== "storage"),
          gaps: [{ role: "storage", kind: "unknown" }],
        },
      }).success,
    ).toBe(false);
  });

  it("rejeita excesso de capacidade por kit ou na soma de módulos", () => {
    const catalog = createProductCatalog();
    const other = { role: "memory", modelId: "memory", quantity: 4 };
    for (const quantity of [2 ** 48, 2 ** 48 - 1]) {
      const items = exactItems.map((item) =>
        item.role === "memory" ? { ...item, quantity } : item,
      );
      const composition = {
        kind: "exact",
        items: quantity === 2 ** 48 ? items : [...items, other],
      };
      expect(
        validateDesktopRevision(catalog, { ...baseRevision, composition })
          .success,
      ).toBe(false);
    }
  });

  it("localiza o modelo inválido na ordem recebida", () => {
    const input = createAtlasRevision();
    const items = [
      ...input.composition.items,
      { role: "storage", modelId: "000-ausente", quantity: 1 },
    ];
    const result = validateDesktopRevision(createProductCatalog(), {
      ...input,
      composition: { ...input.composition, items },
    });
    expect(result.error?.issues).toContainEqual(
      expect.objectContaining({
        path: ["composition", "items", exactItems.length, "modelId"],
      }),
    );
  });

  it("rejeita referência inexistente, papel trocado, não-componente e contagem inválida", () => {
    const catalog = createProductCatalog();

    const invalidCases = [
      // Referência inexistente
      [
        ...exactItems,
        { role: "storage", modelId: "ssd-fantasma", quantity: 1 },
      ],
      // Papel trocado (GPU declarada como CPU)
      exactItems.map((item) =>
        item.role === "cpu" ? { ...item, modelId: "gpu-4060" } : item,
      ),
      // Periférico usado como componente
      exactItems.map((item) =>
        item.role === "case" ? { ...item, modelId: "arc-24" } : item,
      ),
      // Outro desktop usado como componente
      exactItems.map((item) =>
        item.role === "case" ? { ...item, modelId: "atlas-g" } : item,
      ),
      // Contagem inválida (zero)
      exactItems.map((item) =>
        item.role === "memory" ? { ...item, quantity: 0 } : item,
      ),
      // Contagem inválida (fracionária)
      exactItems.map((item) =>
        item.role === "memory" ? { ...item, quantity: 1.5 } : item,
      ),
      // Contagem inválida em papel único (2 CPUs)
      exactItems.map((item) =>
        item.role === "cpu" ? { ...item, quantity: 2 } : item,
      ),
      // Dois coolers de CPU distintos
      exactItems.map((item) =>
        item.role === "cooling" ? { ...item, quantity: 2 } : item,
      ),
      // Modelo duplicado
      [...exactItems, { role: "storage", modelId: "storage", quantity: 1 }],
    ];

    for (const items of invalidCases) {
      expect(
        validateDesktopRevision(catalog, {
          ...baseRevision,
          composition: { kind: "exact", items, gaps: [] },
        }).success,
      ).toBe(false);
    }

    // Ventoinhas adicionais (subcategory === "fan") permitem quantidade > 1 junto ao cooler de CPU
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: [
            ...exactItems,
            { role: "cooling", modelId: "fan-120", quantity: 3 },
          ],
          gaps: [],
        },
      }).success,
    ).toBe(true);
  });

  it("rejeita inclusões incompatíveis com a composição, lacuna sem origem ou papel único duplicado", () => {
    const catalog = createProductCatalog();
    const manual = { kind: "manual" as const, reference: "Manual simulado" };

    // Inclusão de vídeo apontando para CPU inexistente na composição
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: exactItems.filter((item) => item.role !== "graphics"),
          gaps: [],
        },
        inclusions: {
          graphics: {
            cpu: { id: "cpu" },
            motherboard: { id: "motherboard" },
            usable: true,
            source: manual,
          },
        },
      }).success,
    ).toBe(false);

    // Inclusão de cooler quando CPU tem cooler.state = unknown (cpu-5600)
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: exactItems
            .filter((item) => item.role !== "cooling")
            .map((item) =>
              item.role === "cpu" ? { ...item, modelId: "cpu-5600" } : item,
            ),
          gaps: [],
        },
        inclusions: {
          cooling: { cpu: { id: "cpu-5600" }, adequate: true, source: manual },
        },
      }).success,
    ).toBe(false);

    // Lacuna com summary sem source ou com modelId inventado
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "partial",
          items: exactItems.filter((item) => item.role !== "powerSupply"),
          gaps: [{ role: "powerSupply", kind: "unknown", summary: "550 W" }],
        },
      }).success,
    ).toBe(false);

    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "partial",
          items: exactItems.filter((item) => item.role !== "powerSupply"),
          gaps: [
            {
              role: "powerSupply",
              kind: "unknown",
              modelId: "fonte-inventada",
            },
          ],
        },
      }).success,
    ).toBe(false);

    // Dois modelos distintos para o mesmo papel único
    expect(
      validateDesktopRevision(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: [...exactItems, { role: "cpu", modelId: "cpu", quantity: 1 }],
          gaps: [],
        },
      }).success,
    ).toBe(false);
  });
});
