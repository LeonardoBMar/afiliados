import { describe, expect, it } from "vitest";
import { z } from "zod";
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
