import { describe, expect, it } from "vitest";
import { z } from "zod";
import { catalogSchema } from "./schemas";
import { createCatalog } from "../../mocks/catalog";
import {
  hasUniqueValues,
  validateCatalogReferences,
} from "./catalog-integrity";

const schema = z
  .strictObject({
    stores: z.array(z.strictObject({ id: z.string() })),
    models: z.array(z.strictObject({ id: z.string() })),
    offers: z.array(
      z.strictObject({
        id: z.string(),
        storeId: z.string(),
        modelId: z.string(),
      }),
    ),
  })
  .superRefine(validateCatalogReferences);

describe("catalog-integrity", () => {
  it("valida o vendedor na plataforma da oferta e identifica o responsável pela entrega", () => {
    const catalog = createCatalog("single");
    const offer = catalog.offers[0];
    const store = catalog.stores[0];
    if (!store || !offer) throw new Error("Loja sem oferta");
    const vendor = {
      id: "partner",
      name: "Vendedor parceiro",
      status: "approved",
    };
    const input = {
      ...catalog,
      offers: [
        {
          ...offer,
          sellerId: "partner",
          fulfilledBy: "platform",
          affiliate: true,
        },
      ],
    };
    const parse = (sellers: unknown[]) =>
      catalogSchema.safeParse({
        ...input,
        stores: [
          { ...store, sellers },
          { ...catalog.stores[1], sellers: [vendor] },
        ],
      });
    expect(parse([]).success).toBe(false);
    expect(parse([vendor, vendor]).success).toBe(false);
    expect(parse([vendor]).data?.offers[0]).toMatchObject({
      storeId: "loja-a",
      sellerId: "partner",
      fulfilledBy: "platform",
      affiliate: true,
    });
  });

  it("distingue SSD e HD com nome e capacidade iguais pela subcategoria", () => {
    const drive = {
      role: "storage",
      name: "Nova",
      capacityGb: 1000,
      capacitySource: { kind: "manufacturer", reference: "Ficha Nova" },
      status: "published",
    };
    const input = {
      stores: [],
      configurations: [],
      offers: [],
      models: [
        { ...drive, familyId: "flash", id: "a", subcategory: "ssd" },
        { ...drive, familyId: "disk", id: "b", subcategory: "hdd" },
      ],
    };
    expect(catalogSchema.parse(input).models).toMatchObject([
      { id: "a", subcategory: "ssd" },
      { id: "b", subcategory: "hdd" },
    ]);
    expect(
      catalogSchema.safeParse({
        ...input,
        models: [{ ...input.models[0], subcategory: "fan" }],
      }).success,
    ).toBe(false);
  });

  it("preserva os IDs da família e dos modelos ao corrigir títulos de variantes", () => {
    const base = {
      familyId: "nova",
      role: "storage",
      subcategory: "ssd",
      name: "SSD Nova",
      status: "published",
      capacityGb: 1000,
      capacitySource: { kind: "manufacturer", reference: "Ficha Nova" },
      color: "black",
      hardwareRevision: "A",
    };
    const catalog = catalogSchema.parse({
      stores: [],
      configurations: [],
      offers: [],
      models: [
        { ...base, id: "m1" },
        { ...base, id: "m2", capacityGb: 2000 },
        { ...base, id: "m3", color: "white" },
        { ...base, id: "m4", hardwareRevision: "B" },
      ],
    });
    const renamed = catalogSchema.parse({
      ...catalog,
      models: catalog.models.map((model) => ({
        ...model,
        name: "SSD Nova NVMe",
      })),
    });
    expect(renamed.models).toMatchObject([
      { id: "m1", familyId: "nova", capacityGb: 1000 },
      { id: "m2", familyId: "nova", capacityGb: 2000 },
      { id: "m3", familyId: "nova", color: "white" },
      { id: "m4", familyId: "nova", hardwareRevision: "B" },
    ]);
  });

  it("aceita identificadores únicos e referências válidas de loja e modelo", () => {
    const parsed = schema.safeParse({
      stores: [{ id: "loja-a" }],
      models: [{ id: "cpu-1" }],
      offers: [{ id: "oferta-1", storeId: "loja-a", modelId: "cpu-1" }],
    });
    expect(parsed.success).toBe(true);
    expect(hasUniqueValues(["a", "b"])).toBe(true);
    expect(hasUniqueValues(["a", "a"])).toBe(false);
  });

  it("rejeita identificadores duplicados em lojas, modelos ou ofertas", () => {
    const parsed = schema.safeParse({
      stores: [{ id: "loja-a" }, { id: "loja-a" }],
      models: [{ id: "cpu-1" }, { id: "cpu-1" }],
      offers: [
        { id: "oferta-1", storeId: "loja-a", modelId: "cpu-1" },
        { id: "oferta-1", storeId: "loja-a", modelId: "cpu-1" },
      ],
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(
      parsed.error.issues.map((issue) => [issue.path, issue.message]),
    ).toEqual([
      [["stores"], "Identificador duplicado"],
      [["models"], "Identificador duplicado"],
      [["offers"], "Identificador duplicado"],
    ]);
  });

  it("rejeita ofertas que apontam para loja ou modelo inexistente", () => {
    const parsed = schema.safeParse({
      stores: [{ id: "loja-a" }],
      models: [{ id: "cpu-1" }],
      offers: [
        { id: "oferta-1", storeId: "loja-x", modelId: "cpu-1" },
        { id: "oferta-2", storeId: "loja-a", modelId: "gpu-x" },
      ],
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(
      parsed.error.issues.map((issue) => [issue.path, issue.message]),
    ).toEqual([
      [["offers", 0], "Loja ou modelo inexistente"],
      [["offers", 1], "Loja ou modelo inexistente"],
    ]);
  });
});
