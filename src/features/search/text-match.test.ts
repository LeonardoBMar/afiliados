import { describe, expect, it } from "vitest";
import { catalogSchema } from "../catalog/schemas";
import {
  createCatalog,
  createDetailedCompositionCatalog,
  createOfferComparisonCatalog,
} from "../../mocks/catalog";
import { createCatalogSample } from "../../mocks/catalog-sample";
import { matchCatalogModels } from "./text-match";
import {
  searchableCatalogModelsSchema,
  type SearchableCatalogModel,
} from "./schemas";

const graphicsModels: SearchableCatalogModel[] = [
  {
    id: "gpu-rtx-4060-ti-16",
    familyId: "geforce-rtx-4060",
    name: "GeForce RTX 4060 Ti 16 GB",
    role: "graphics",
    status: "published",
  },
  {
    id: "gpu-rtx-4060-ti",
    familyId: "geforce-rtx-4060",
    name: "GeForce RTX 4060 Ti",
    role: "graphics",
    status: "published",
  },
  {
    id: "gpu-rtx-4060-asus",
    familyId: "geforce-rtx-4060",
    name: "ASUS Dual GeForce RTX 4060",
    role: "graphics",
    status: "published",
  },
  {
    id: "gpu-rtx-4060-base",
    familyId: "geforce-rtx-4060",
    name: "GeForce RTX 4060",
    role: "graphics",
    status: "published",
  },
  {
    id: "gpu-rtx-4070",
    familyId: "geforce-rtx-4070",
    name: "GeForce RTX 4070",
    role: "graphics",
    status: "published",
  },
];

const storageModels: SearchableCatalogModel[] = [
  {
    id: "ssd-nova-2tb",
    familyId: "storage-nova",
    name: "SSD Nova",
    role: "storage",
    subcategory: "ssd",
    capacityGb: 2000,
    status: "published",
  },
  {
    id: "ssd-nova-1tb",
    familyId: "storage-nova",
    name: "SSD Nova",
    role: "storage",
    subcategory: "ssd",
    capacityGb: 1000,
    status: "published",
  },
  {
    id: "ssd-nvme-1tb",
    familyId: "storage-nvme",
    name: "SSD NVMe 1 TB",
    role: "storage",
    subcategory: "ssd",
    capacityGb: 1000,
    status: "published",
  },
  {
    id: "ssd-sem-capacidade",
    familyId: "storage-desconhecida",
    name: "SSD Genérico",
    role: "storage",
    subcategory: "ssd",
    status: "published",
  },
  {
    id: "hdd-1tb",
    familyId: "storage-disco",
    name: "HD SATA 1 TB",
    role: "storage",
    subcategory: "hdd",
    capacityGb: 1000,
    status: "published",
  },
];

const ram16GbModel: SearchableCatalogModel = {
  id: "ram-16gb",
  familyId: "ddr5",
  name: "Memória RAM DDR5 16 GB",
  role: "memory",
  status: "published",
};

describe("matchCatalogModels — correspondência textual da Busca livre", () => {
  it("reconhece RTX4060 e RTX 4060 como o mesmo modelo exato e prioriza o exato antes de 4060 Ti", () => {
    const spaced = matchCatalogModels("RTX 4060", graphicsModels);
    const compact = matchCatalogModels("RTX4060", graphicsModels);

    expect(compact.normalizedQuery).toBe("rtx 4060");
    expect(spaced.normalizedQuery).toBe("rtx 4060");
    expect(compact.matches).toEqual(spaced.matches);

    expect(spaced.matches).toEqual([
      {
        modelId: "gpu-rtx-4060-base",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        matchKind: "exact",
      },
      {
        modelId: "gpu-rtx-4060-asus",
        familyId: "geforce-rtx-4060",
        name: "ASUS Dual GeForce RTX 4060",
        role: "graphics",
        matchKind: "exact",
      },
      {
        modelId: "gpu-rtx-4060-ti",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        matchKind: "variant",
      },
      {
        modelId: "gpu-rtx-4060-ti-16",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti 16 GB",
        role: "graphics",
        matchKind: "variant",
      },
    ]);
  });

  it("trata 4060 Ti como busca específica sem incluir o modelo base RTX 4060", () => {
    const byShortName = matchCatalogModels("4060 Ti", graphicsModels);
    const byCompactName = matchCatalogModels("rtx4060ti", graphicsModels);

    expect(
      byShortName.matches.map((item) => [item.modelId, item.matchKind]),
    ).toEqual([
      ["gpu-rtx-4060-ti", "exact"],
      ["gpu-rtx-4060-ti-16", "exact"],
    ]);
    expect(
      byCompactName.matches.map((item) => [item.modelId, item.matchKind]),
    ).toEqual([
      ["gpu-rtx-4060-ti", "exact"],
      ["gpu-rtx-4060-ti-16", "exact"],
    ]);
  });

  it("distingue SSD de 1 TB do modelo de 2 TB nas buscas SSD 1 TB e ssd 1 tera usando a identidade do catálogo", () => {
    const byTb = matchCatalogModels("SSD 1 TB", storageModels);
    const byTera = matchCatalogModels("ssd 1 tera", storageModels);
    const byCompact = matchCatalogModels("SSD 1TB", storageModels);
    const byGb = matchCatalogModels("SSD 1000 GB", storageModels);

    expect(byTb.normalizedQuery).toBe("ssd 1 tb");
    expect(byTera.normalizedQuery).toBe("ssd 1 tb");
    expect(byCompact.normalizedQuery).toBe("ssd 1 tb");
    expect(byGb.normalizedQuery).toBe("ssd 1 tb");

    const expected1TbIds = ["ssd-nova-1tb", "ssd-nvme-1tb"];
    expect(byTb.matches.map((item) => item.modelId)).toEqual(expected1TbIds);
    expect(byTera.matches.map((item) => item.modelId)).toEqual(expected1TbIds);
    expect(byCompact.matches.map((item) => item.modelId)).toEqual(
      expected1TbIds,
    );
    expect(byGb.matches.map((item) => item.modelId)).toEqual(expected1TbIds);

    const by2Tb = matchCatalogModels("ssd 2 teras", storageModels);
    expect(by2Tb.normalizedQuery).toBe("ssd 2 tb");
    expect(by2Tb.matches.map((item) => item.modelId)).toEqual(["ssd-nova-2tb"]);
  });

  it("distingue variantes de memória de vídeo e capacidade total de kit usando campos técnicos", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-4060-ti-8",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        status: "published",
        technical: {
          videoMemory: {
            value: 8,
            unit: "GB",
            source: { kind: "manufacturer", reference: "Ficha 8GB" },
          },
        },
      },
      {
        id: "gpu-4060-ti-16",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        status: "published",
        technical: {
          videoMemory: {
            value: 16,
            unit: "GB",
            source: { kind: "manufacturer", reference: "Ficha 16GB" },
          },
        },
      },
      {
        id: "ram-kit-16",
        familyId: "ddr4-kit",
        name: "Kit Memória DDR4",
        role: "memory",
        unitsPerKit: 2,
        status: "published",
        technical: {
          moduleCapacity: {
            value: 8,
            unit: "GB",
            source: { kind: "manufacturer", reference: "Ficha RAM" },
          },
        },
      },
      {
        id: "ram-modulo-8",
        familyId: "ddr4-kit",
        name: "Módulo Memória DDR4",
        role: "memory",
        status: "published",
        technical: {
          moduleCapacity: {
            value: 8,
            unit: "GB",
            source: { kind: "manufacturer", reference: "Ficha RAM" },
          },
        },
      },
    ];

    expect(
      matchCatalogModels("RTX 4060 Ti 16 GB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["gpu-4060-ti-16"]);

    expect(
      matchCatalogModels("DDR4 16 GB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ram-kit-16"]);
  });

  it("normaliza caixa, acentos, espaços e separadores em consultas e nomes do catálogo", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "mobo-am5",
        familyId: "b650-am5",
        name: "Placa-Mãe B650M AM5",
        role: "motherboard",
        status: "published",
      },
      {
        id: "ram-ddr5",
        familyId: "ram-ddr5-32",
        name: "Memória RAM DDR5 · 32 GB",
        role: "memory",
        status: "published",
      },
      {
        id: "gpu-4060",
        familyId: "geforce-rtx-4060",
        name: "Placa de Vídeo GeForce RTX 4060",
        role: "graphics",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("  PLACA-MÃE   am5 ", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["mobo-am5"]);
    expect(
      matchCatalogModels("placa mae am5", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["mobo-am5"]);
    expect(
      matchCatalogModels("  MEMÓRIA   DDR 5  32GB ", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ram-ddr5"]);
    expect(
      matchCatalogModels(
        "  PLACA   DE   VIDEO   rtx-4060 ",
        models,
      ).matches.map((item) => item.modelId),
    ).toEqual(["gpu-4060"]);
  });

  it("reconhece abreviações comerciais como r5 5600 e preserva variantes de sufixo em processadores", () => {
    const cpus: SearchableCatalogModel[] = [
      {
        id: "cpu-5600gt",
        familyId: "ryzen-5000",
        name: "AMD Ryzen 5 5600GT",
        role: "cpu",
        status: "published",
      },
      {
        id: "cpu-5600x",
        familyId: "ryzen-5000",
        name: "AMD Ryzen 5 5600X",
        role: "cpu",
        status: "published",
      },
      {
        id: "cpu-5600",
        familyId: "ryzen-5000",
        name: "AMD Ryzen 5 5600",
        role: "cpu",
        status: "published",
      },
      {
        id: "cpu-5700x3d",
        familyId: "ryzen-5000",
        name: "AMD Ryzen 7 5700X3D",
        role: "cpu",
        status: "published",
      },
    ];

    const byAbbreviation = matchCatalogModels("r5 5600", cpus);
    const byFullName = matchCatalogModels("Ryzen 5 5600", cpus);

    expect(byAbbreviation.matches).toEqual(byFullName.matches);
    expect(
      byAbbreviation.matches.map((item) => [item.modelId, item.matchKind]),
    ).toEqual([
      ["cpu-5600", "exact"],
      ["cpu-5600gt", "variant"],
      ["cpu-5600x", "variant"],
    ]);

    expect(
      matchCatalogModels("5700x3d", cpus).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([["cpu-5700x3d", "exact"]]);
  });

  it("localiza modelos por sinônimos de categoria, subcategoria, nomes alternativos e especificações", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-rtx-4060",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "published",
        alternativeNames: ["NVIDIA RTX4060 Founders"],
      },
      {
        id: "ssd-m2-1tb",
        familyId: "storage-m2",
        name: "Nova M.2",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        color: "preto",
        status: "published",
        specifications: {
          summary: "NVMe PCIe 4.0",
        },
      },
      {
        id: "ssd-nvme-titulo",
        familyId: "storage-nvme",
        name: "SSD NVMe Nova",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        color: "branco",
        status: "published",
      },
      {
        id: "hdd-m2-1tb",
        familyId: "storage-hd",
        name: "Nova Disco",
        role: "storage",
        subcategory: "hdd",
        capacityGb: 1000,
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("gpu", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([["gpu-rtx-4060", "category"]]);

    expect(
      matchCatalogModels("SSD 1 TB", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([
      ["ssd-nvme-titulo", "exact"],
      ["ssd-m2-1tb", "category"],
    ]);

    expect(
      matchCatalogModels("SSD NVMe 1 TB", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([
      ["ssd-nvme-titulo", "exact"],
      ["ssd-m2-1tb", "terms"],
    ]);

    expect(
      matchCatalogModels("Founders", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["gpu-rtx-4060"]);

    expect(
      matchCatalogModels("SSD Nova branco", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-nvme-titulo"]);
  });

  it("retorna lista vazia para consultas vazias, apenas pontuação ou sem correspondência", () => {
    expect(matchCatalogModels("", graphicsModels)).toEqual({
      query: "",
      normalizedQuery: "",
      matches: [],
    });
    expect(matchCatalogModels("   \t\n  ", graphicsModels)).toEqual({
      query: "   \t\n  ",
      normalizedQuery: "",
      matches: [],
    });
    expect(matchCatalogModels(" --- · / ", graphicsModels)).toEqual({
      query: " --- · / ",
      normalizedQuery: "",
      matches: [],
    });
    expect(matchCatalogModels("RTX 5090", graphicsModels)).toEqual({
      query: "RTX 5090",
      normalizedQuery: "rtx 5090",
      matches: [],
    });
  });

  it("exclui modelos em rascunho, revisão ou arquivados de novas buscas", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-draft",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "draft",
      },
      {
        id: "gpu-review",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "in-review",
      },
      {
        id: "gpu-archived",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "archived",
      },
      {
        id: "gpu-published",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("RTX 4060", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["gpu-published"]);
  });

  it("desempata deterministicamente independente da ordem de entrada e preserva os IDs originais sem mutar os dados", () => {
    const tiedModels: SearchableCatalogModel[] = [
      {
        id: "ssd-rev-b",
        familyId: "nova",
        name: "SSD Nova",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        hardwareRevision: "B",
        status: "published",
      },
      {
        id: "ssd-rev-a",
        familyId: "nova",
        name: "SSD Nova",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        hardwareRevision: "A",
        status: "published",
      },
      {
        id: "ssd-cor-branca",
        familyId: "nova",
        name: "SSD Nova",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        color: "white",
        status: "published",
      },
    ];
    const snapshot = structuredClone(tiedModels);

    const forward = matchCatalogModels("SSD 1 TB", tiedModels);
    const reversed = matchCatalogModels("SSD 1 TB", [...tiedModels].reverse());

    expect(tiedModels).toEqual(snapshot);
    expect(forward.matches).toEqual(reversed.matches);
    expect(forward.matches.map((item) => item.modelId)).toEqual([
      "ssd-cor-branca",
      "ssd-rev-a",
      "ssd-rev-b",
    ]);
  });

  it("prioriza modelo base sobre variante Ti mesmo quando a busca combina nome e atributo e o base tem marca no título", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-4060-ti-white",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        color: "branca",
        status: "published",
      },
      {
        id: "gpu-4060-white",
        familyId: "geforce-rtx-4060",
        name: "ASUS Dual GeForce RTX 4060",
        role: "graphics",
        color: "branca",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("RTX 4060 branca", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["gpu-4060-white", "gpu-4060-ti-white"]);
  });

  it.each(["cpu", "graphics"])(
    "rejeita memória de vídeo sem evidência válida em %s",
    (role) => {
      const model = {
        ...graphicsModels[0],
        role,
        technical: { videoMemory: { value: 16, unit: "GB" } },
      };
      expect(() => matchCatalogModels("16 GB", [model])).toThrow();
    },
  );

  it("rejeita uma ficha de placa de vídeo associada ao processador", () => {
    const cpu = {
      ...graphicsModels[0],
      role: "cpu",
      name: "Ryzen 5600",
      technical: {
        videoMemory: {
          value: 16,
          unit: "GB",
          source: { kind: "manual", reference: "Ficha" },
        },
      },
    };
    expect(() => matchCatalogModels("Ryzen 5600 16 GB", [cpu])).toThrow();
  });

  it.each([
    { name: "GeForce RTX 4060 / RTX 4070 Ti" },
    { name: "GeForce RTX 4060 para PCs com GTX 1050 Ti" },
    { name: "GeForce RTX 4060 para RTX 4060 Ti" },
    { name: "Cooler RTX 4060 Ti", role: "cooling", subcategory: "fan" },
  ])("não atribui o sufixo Ti a outra peça em $name", (fields) => {
    expect(
      matchCatalogModels("4060 Ti", [{ ...graphicsModels[0], ...fields }])
        .matches,
    ).toEqual([]);
  });

  it("não atribui ao produto uma capacidade citada após para", () => {
    expect(
      matchCatalogModels("1 TB", [
        {
          ...graphicsModels[0],
          role: "powerSupply",
          name: "Fonte 650 W para SSD 1 TB",
        },
      ]).matches,
    ).toEqual([]);
  });

  it("reconhece milhares em GB e não arredonda frações de GB", () => {
    expect(matchCatalogModels("SSD 1.000 GB", storageModels).matches).toEqual(
      matchCatalogModels("SSD 1 TB", storageModels).matches,
    );
    expect(matchCatalogModels("SSD 0.9999 TB", storageModels).matches).toEqual(
      [],
    );
  });

  it("trata constructor como texto comum", () => {
    expect(
      matchCatalogModels("constructor", [
        { ...graphicsModels[0], name: "Constructor" },
      ]).matches[0]?.matchKind,
    ).toBe("exact");
  });

  it("mantém a placa base à frente da Ti citada só após para", () => {
    const base = {
      ...graphicsModels[3],
      name: "GeForce RTX 4060 para RTX 4060 Ti",
    };
    const result = matchCatalogModels("RTX4060", [graphicsModels[1], base]);
    expect(
      result.matches.map((item) => [item.modelId, item.matchKind]),
    ).toEqual([
      [base.id, "exact"],
      ["gpu-rtx-4060-ti", "variant"],
    ]);
  });

  it("não usa capacidade insegura do kit nem interrompe outras buscas", () => {
    const kit = {
      ...ram16GbModel,
      unitsPerKit: 2,
      technical: {
        moduleCapacity: {
          value: Number.MAX_SAFE_INTEGER,
          unit: "GB",
          source: { kind: "manual", reference: "Ficha" },
        },
      },
    };
    expect(
      matchCatalogModels("RTX4060", [kit, graphicsModels[3]]).matches,
    ).toHaveLength(1);
    expect(matchCatalogModels("16 GB", [kit]).matches).toEqual([]);
  });

  it("rejeita entradas inválidas e modelos com identificadores duplicados", () => {
    expect(() => matchCatalogModels(4060, graphicsModels)).toThrow();
    expect(() =>
      matchCatalogModels("RTX 4060", [
        graphicsModels[0],
        { ...graphicsModels[1], id: graphicsModels[0]?.id },
      ]),
    ).toThrow("Identificador de modelo duplicado");
  });

  it("aceita diretamente registros validados pelo schema do catálogo unificado em todas as fixtures reais", () => {
    const full = catalogSchema.parse(createCatalog("full"));
    const two = catalogSchema.parse(createCatalog("two"));
    const single = catalogSchema.parse(createCatalog("single"));
    const detailed = catalogSchema.parse(createDetailedCompositionCatalog());
    const comparison = catalogSchema.parse(createOfferComparisonCatalog());
    const sample = catalogSchema.parse(createCatalogSample());

    for (const fixture of [full, two, single, detailed, comparison, sample]) {
      expect(searchableCatalogModelsSchema.parse(fixture.models)).toHaveLength(
        fixture.models.length,
      );
    }

    expect(
      matchCatalogModels("ssd 1 tera", full.models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["storage"]);

    expect(
      matchCatalogModels("placa de video 8 gb", full.models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["video-c"]);

    expect(
      matchCatalogModels("kit ddr4 16 gb", detailed.models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["memory-kit"]);

    expect(
      matchCatalogModels("cooler 120mm", detailed.models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["cooling"]);
  });

  it("rejeita combinações inválidas de papel, estado, subcategoria e capacidade", () => {
    const base = {
      id: "modelo-teste",
      familyId: "familia-teste",
      name: "Modelo Teste",
      status: "published",
    };

    const invalidModels: unknown[] = [
      { ...base, role: "storage" },
      { ...base, role: "storage", subcategory: "air-cooler" },
      { ...base, role: "storage", subcategory: "nvme" },
      { ...base, role: "cooling" },
      { ...base, role: "cooling", subcategory: "ssd" },
      { ...base, role: "cooling", subcategory: "air-cooler", capacityGb: 1000 },
      { ...base, role: "graphics", subcategory: "ssd" },
      { ...base, role: "graphics", capacityGb: 1000 },
      { ...base, role: "peripheral" },
      { ...base, role: "cpu", status: "deleted" },
    ];

    for (const invalidModel of invalidModels) {
      expect(() =>
        matchCatalogModels("Modelo Teste", [invalidModel]),
      ).toThrow();
    }
  });

  it("exclui HD de 1 TB na busca por SSD 1 TB mesmo quando a descrição menciona alternativa a um SSD", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "hdd-1tb-desc-ssd",
        familyId: "storage-disco",
        name: "HD SATA 1 TB",
        role: "storage",
        subcategory: "hdd",
        capacityGb: 1000,
        status: "published",
        specifications: {
          summary: "Disco rígido 7200 RPM",
          detail: "Alternativa a um SSD para arquivos grandes.",
        },
      },
      {
        id: "ssd-1tb-real",
        familyId: "storage-nvme",
        name: "SSD Nova",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("SSD 1 TB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-1tb-real"]);
  });

  it("exclui a RTX 4060 base na busca por 4060 Ti mesmo quando a descrição cita sem o sufixo Ti", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-rtx-4060-desc-ti",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "published",
        specifications: {
          summary: "8 GB GDDR6",
          detail: "Versão base sem o sufixo Ti, indicada para 1080p.",
        },
      },
      {
        id: "gpu-rtx-4060-ti-real",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("4060 Ti", models).matches.map((item) => item.modelId),
    ).toEqual(["gpu-rtx-4060-ti-real"]);

    expect(
      matchCatalogModels("RTX 4060 1080p", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([["gpu-rtx-4060-desc-ti", "terms"]]);
  });

  it("não classifica fonte intitulada Fonte 650 W para RTX 4060 como correspondência exata de RTX4060", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "psu-650-para-4060",
        familyId: "fonte-650",
        name: "Fonte 650 W para RTX 4060",
        role: "powerSupply",
        status: "published",
      },
      {
        id: "gpu-rtx-4060-base",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        status: "published",
      },
      {
        id: "gpu-rtx-4060-ti",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti",
        role: "graphics",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("RTX4060", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([
      ["gpu-rtx-4060-base", "exact"],
      ["gpu-rtx-4060-ti", "variant"],
      ["psu-650-para-4060", "terms"],
    ]);

    expect(
      matchCatalogModels("Fonte 650 W para RTX 4060", models).matches.map(
        (item) => [item.modelId, item.matchKind],
      ),
    ).toEqual([["psu-650-para-4060", "exact"]]);
  });

  it("prioriza RTX 4060 base com color Branca antes de 4060 Ti com Branca no título e preserva buscas explícitas por Ti", () => {
    const models: SearchableCatalogModel[] = [
      {
        id: "gpu-4060-ti-titulo-branca",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060 Ti Branca",
        role: "graphics",
        color: "Branca",
        status: "published",
      },
      {
        id: "gpu-4060-base-marca-branca",
        familyId: "geforce-rtx-4060",
        name: "ASUS Dual GeForce RTX 4060",
        role: "graphics",
        color: "Branca",
        status: "published",
      },
      {
        id: "gpu-4060-base-branca",
        familyId: "geforce-rtx-4060",
        name: "GeForce RTX 4060",
        role: "graphics",
        color: "Branca",
        status: "published",
      },
    ];

    expect(
      matchCatalogModels("RTX 4060 branca", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([
      ["gpu-4060-base-branca", "exact"],
      ["gpu-4060-base-marca-branca", "exact"],
      ["gpu-4060-ti-titulo-branca", "variant"],
    ]);

    expect(
      matchCatalogModels("RTX 4060 Ti branca", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([["gpu-4060-ti-titulo-branca", "exact"]]);

    expect(
      matchCatalogModels("4060 Ti branca", models).matches.map((item) => [
        item.modelId,
        item.matchKind,
      ]),
    ).toEqual([["gpu-4060-ti-titulo-branca", "exact"]]);
  });

  it("retorna resultado vazio sem cair para busca genérica quando a consulta informa capacidade nula ou inválida", () => {
    const models: SearchableCatalogModel[] = [...storageModels, ram16GbModel];

    // Decisão adotada: capacidades nulas/inválidas preservam o termo na consulta normalizada
    // e produzem lista vazia em vez de descartar a capacidade e executar busca genérica.
    expect(matchCatalogModels("SSD 0 TB", models)).toEqual({
      query: "SSD 0 TB",
      normalizedQuery: "ssd 0 tb",
      matches: [],
    });
    expect(matchCatalogModels("ssd 0 tera", models)).toEqual({
      query: "ssd 0 tera",
      normalizedQuery: "ssd 0 tera",
      matches: [],
    });
    expect(matchCatalogModels("SSD 0,0 TB", models).matches).toEqual([]);
    expect(matchCatalogModels("RAM 0 GB", models)).toEqual({
      query: "RAM 0 GB",
      normalizedQuery: "ram 0 gb",
      matches: [],
    });
  });

  it("retorna zero resultados para capacidade negativa explícita preservando frações positivas e hífens em nomes de modelos", () => {
    const models: SearchableCatalogModel[] = [
      ...storageModels,
      {
        id: "ssd-500gb",
        familyId: "storage-compacto",
        name: "SSD NVMe 500 GB",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 500,
        status: "published",
      },
      {
        id: "ssd-sn850x-1tb",
        familyId: "storage-wd-black",
        name: "SSD WD-Black SN850X-1TB",
        role: "storage",
        subcategory: "ssd",
        capacityGb: 1000,
        status: "published",
      },
      ram16GbModel,
    ];

    expect(matchCatalogModels("SSD -1 TB", models)).toEqual({
      query: "SSD -1 TB",
      normalizedQuery: "ssd -1 tb",
      matches: [],
    });
    expect(matchCatalogModels("SSD -1TB", models).matches).toEqual([]);
    expect(matchCatalogModels("SSD -1 tera", models).matches).toEqual([]);
    expect(matchCatalogModels("SSD -0,5 TB", models)).toEqual({
      query: "SSD -0,5 TB",
      normalizedQuery: "ssd -0,5 tb",
      matches: [],
    });
    expect(matchCatalogModels("SSD -1,5 TB", models).matches).toEqual([]);
    expect(matchCatalogModels("SSD -0.5 TB", models).matches).toEqual([]);
    expect(matchCatalogModels("SSD -1 TB 2 TB", models).matches).toEqual([]);
    expect(matchCatalogModels("RAM -16 GB", models).matches).toEqual([]);
    expect(matchCatalogModels("-1 TB", models).matches).toEqual([]);

    // Frações positivas com vírgula ou ponto continuam correspondendo em GB
    const halfTbComma = matchCatalogModels("SSD 0,5 TB", models);
    expect(halfTbComma.normalizedQuery).toBe("ssd 500 gb");
    expect(halfTbComma.matches.map((item) => item.modelId)).toEqual([
      "ssd-500gb",
    ]);
    expect(
      matchCatalogModels("SSD 0.5 TB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-500gb"]);

    // Hífens em nomes de modelos e separadores com espaço não viram capacidade negativa
    expect(
      matchCatalogModels("SN850X-1TB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-sn850x-1tb"]);
    expect(
      matchCatalogModels("WD-Black SN850X-1 TB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-sn850x-1tb"]);
    expect(
      matchCatalogModels("SSD-1TB", models).matches.map((item) => item.modelId),
    ).toEqual(["ssd-nova-1tb", "ssd-nvme-1tb", "ssd-sn850x-1tb"]);
    expect(
      matchCatalogModels("SSD NVMe - 1 TB", models).matches.map(
        (item) => item.modelId,
      ),
    ).toEqual(["ssd-nvme-1tb"]);
  });
});
