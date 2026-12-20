import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { createDetailedCompositionCatalog } from "../../mocks/catalog";
import {
  interpretSearchQuery,
  removeSearchCriterion,
  matchComponentQuery,
  searchCriteriaSchema,
} from "./search-query";

describe("interpretação da busca", () => {
  it("remove a preposição da capacidade sem perder a geração nem restringir a busca por texto", () => {
    const { models } = createDetailedCompositionCatalog();
    const query = removeSearchCriterion(
      "ram ddr4 de 16 GB",
      "memoryCapacityGb",
    );
    expect(query).toBe("ram ddr4");
    expect(matchComponentQuery(query, models)).toMatchObject({
      mode: "filters",
      modelIds: ["memory", "memory-kit"],
    });
  });
  it("preserva o preço ao remover uma categoria separada dele por outros termos", () => {
    const query = "memória até R$ 400 RAM ddr5 32gb";
    expect(removeSearchCriterion(query, "category")).toBe(
      "memória até R$ 400 ddr5 32gb",
    );
  });
  it.each([
    { memoryGeneration: "GDDR5" },
    { memoryCapacityGb: 0 },
    { maxPriceCents: 1.2 },
    { category: "inventada" },
  ])("rejeita critérios inválidos %j", (criteria) => {
    expect(() => searchCriteriaSchema.parse(criteria)).toThrow(ZodError);
  });
  it("usa a geração documentada do catálogo de M02 e rejeita geração sem fonte", () => {
    const { models } = createDetailedCompositionCatalog();
    expect(matchComponentQuery("ram ddr4 16 GB", models).modelIds).toEqual([
      "memory-kit",
    ]);
    const model = models.find((item) => item.id === "memory-kit");
    expect(() =>
      matchComponentQuery("ram ddr4", [
        { ...model, technical: { generation: { value: "DDR4" } } },
      ]),
    ).toThrow(ZodError);
  });
  it("compõe o teto com o comparador e distingue filtros de texto sem resultado", () => {
    const graphics = { familyId: "rtx", role: "graphics", status: "published" };
    const storage = {
      familyId: "nova",
      role: "storage",
      subcategory: "ssd",
      status: "published",
      name: "Nova",
    };
    const models = [
      { ...graphics, id: "ti", name: "RTX 4060 Ti" },
      { ...graphics, id: "base", name: "RTX 4060" },
      { ...storage, id: "1tb", capacityGb: 1000 },
      { ...storage, id: "2tb", capacityGb: 2000 },
      { ...graphics, id: "old", name: "RTX 4090", status: "archived" },
    ];
    expect(
      matchComponentQuery("RTX 4060 até R$ 2.500,90", models),
    ).toMatchObject({
      modelIds: ["base", "ti"],
      remainingQuery: "RTX 4060",
      criteria: { maxPriceCents: 250090 },
    });
    expect(matchComponentQuery("gpu 4060 Ti até 3000", models)).toMatchObject({
      modelIds: ["ti"],
      criteria: { category: "graphics", maxPriceCents: 300000 },
    });
    expect(matchComponentQuery("SSD 1 TB até 500", models)).toMatchObject({
      modelIds: ["1tb"],
      criteria: { category: "ssd" },
    });
    expect(matchComponentQuery("até 500", models)).toMatchObject({
      mode: "filters",
      modelIds: ["1tb", "2tb", "base", "ti"],
    });
    expect(matchComponentQuery("  ", models)).toMatchObject({
      mode: "browse",
      modelIds: ["1tb", "2tb", "base", "ti"],
    });
    expect(matchComponentQuery("RTX 4090", models)).toMatchObject({
      mode: "text",
      modelIds: [],
    });
    expect(matchComponentQuery("mouse até 300", models).modelIds).toEqual([]);
  });
  it("só confirma geração e total do kit com evidências, independentemente do nome", () => {
    const source = { kind: "manual", reference: "Ficha do kit" };
    const moduleCapacity = { value: 16, unit: "GB", source };
    const generation = { value: "ddr5", source };
    const kit = {
      id: "kit",
      familyId: "orion",
      role: "memory",
      name: "Orion",
      status: "published",
      unitsPerKit: 2,
      technical: { moduleCapacity, generation },
    };
    const models = [
      kit,
      {
        ...kit,
        id: "antiga",
        technical: { moduleCapacity, generation: { value: "DDR4", source } },
      },
      {
        ...kit,
        id: "grande",
        technical: {
          generation,
          moduleCapacity: { ...moduleCapacity, value: 32 },
        },
      },
      { ...kit, id: "sem-total", name: "DDR5 32GB", technical: { generation } },
      {
        ...kit,
        id: "sem-geracao",
        name: "DDR5 32GB",
        technical: { moduleCapacity },
      },
      { ...kit, id: "arquivado", status: "archived" },
    ];
    expect(matchComponentQuery("ram ddr5 32gb", models).modelIds).toEqual([
      "kit",
    ]);
    const withoutCategory = removeSearchCriterion("ram ddr5 32gb", "category");
    expect(matchComponentQuery(withoutCategory, models)).toMatchObject({
      modelIds: ["kit"],
      mode: "filters",
      criteria: { memoryGeneration: "DDR5", memoryCapacityGb: 32 },
    });
    expect(
      interpretSearchQuery(withoutCategory).criteria.category,
    ).toBeUndefined();
    expect(
      matchComponentQuery("ram orion ddr5 32gb até 600", models),
    ).toMatchObject({
      modelIds: ["kit"],
      criteria: { maxPriceCents: 60000 },
    });
  });
  it.each([
    "ram até 32 GB",
    "ram 2 x 16 GB",
    "ram ddr5 2 × 16 GB",
    "ram 16 GB + 32 GB",
    "ram 16 ou 32 GB",
    "ram 32 GB por módulo",
    "ram 32 GB e SSD 1 TB",
    "ram ddr4 ddr5 32gb",
  ])(
    "não impõe capacidade total ou geração em intenção ambígua (%s)",
    (query) => {
      const { criteria, remainingQuery } = interpretSearchQuery(query);
      expect(criteria.memoryCapacityGb).toBeUndefined();
      expect(criteria.memoryGeneration).toBeUndefined();
      expect(remainingQuery).toContain(query.slice(4));
    },
  );
  it("mantém os índices mesmo com espaços iniciais e critérios intercalados", () => {
    const query = "    ram  Orion DDR5   32 GB";
    expect(interpretSearchQuery(query).remainingQuery).toBe("Orion");
  });
  it("preserva a preposição em texto livre mas ignora o conector entre filtros", () => {
    expect(interpretSearchQuery("ram ddr5 de 32gb").mode).toBe("filters");
    expect(interpretSearchQuery("de").mode).toBe("text");
  });
  it("normaliza a geração da ficha e da consulta da mesma forma", () => {
    const generation = {
      value: "DDR 5",
      source: { kind: "manual", reference: "Linha A" },
    };
    expect(
      matchComponentQuery("Memória\tRAM DDR5", [
        {
          id: "modulo",
          familyId: "linha-a",
          role: "memory",
          status: "published",
          name: "Orion",
          technical: { generation },
        },
      ]).modelIds,
    ).toEqual(["modulo"]);
  });
  it("reconhece geração e capacidade total e preserva marca e número na remoção", () => {
    expect(interpretSearchQuery("ram ddr5 32gb")).toMatchObject({
      mode: "filters",
      criteria: {
        category: "memory",
        memoryGeneration: "DDR5",
        memoryCapacityGb: 32,
      },
    });
    const query = "Memória RAM DDR 5 Orion 7200 32 GB até R$ 600";
    expect(interpretSearchQuery(query)).toEqual({
      originalQuery: query,
      remainingQuery: "Orion 7200",
      mode: "text",
      criteria: {
        category: "memory",
        memoryGeneration: "DDR5",
        memoryCapacityGb: 32,
        maxPriceCents: 60_000,
      },
    });
    expect(removeSearchCriterion(query, "memoryGeneration")).toBe(
      "Memória RAM Orion 7200 32 GB até R$ 600",
    );
    expect(removeSearchCriterion(query, "memoryCapacityGb")).toBe(
      "Memória RAM DDR 5 Orion 7200 até R$ 600",
    );
    expect(removeSearchCriterion(query, "category")).toBe(
      "DDR 5 Orion 7200 32 GB até R$ 600",
    );
  });
  it("separa categoria e teto, permitindo remover um sem apagar o outro", () => {
    const query = "mouse até 300";
    expect(interpretSearchQuery(query)).toEqual({
      originalQuery: query,
      remainingQuery: "",
      mode: "filters",
      criteria: { category: "mouse", maxPriceCents: 30_000 },
    });
    expect(removeSearchCriterion(query, "category")).toBe("até 300");
    expect(removeSearchCriterion(query, "maxPriceCents")).toBe("mouse");
  });
});
