import { describe, expect, it } from "vitest";
import {
  createAtlasRevision,
  createIntegratedAtlasRevision,
  exactItems,
  listingSource,
  manualSource,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import { evaluateDesktopInclusions } from "./desktop-inclusions";

const baseRevision = createAtlasRevision();

const integratedBase = createIntegratedAtlasRevision();

describe("Inclusões e kits via avaliação compartilhada", () => {
  it("usa avaliação compartilhada para vídeo integrado, cooler incluído e kit de dois módulos sem duplicar o item", () => {
    const catalog = createProductCatalog();
    const result = evaluateDesktopInclusions(catalog, {
      ...integratedBase,
      inclusions: {
        graphics: {
          cpu: { id: "cpu" },
          motherboard: { id: "motherboard" },
          usable: true,
          source: manualSource,
        },
        cooling: {
          cpu: { id: "cpu" },
          adequate: true,
          source: manualSource,
        },
      },
    });

    expect(result.composition).toMatchObject({
      complete: true,
      missing: [],
      integratedGraphics: true,
      includedCooling: true,
    });
    expect(result.memory.items).toHaveLength(1);
    expect(result.memory.items[0]).toMatchObject({
      modelId: "flux-d32",
      quantity: 1,
      unitsPerKit: 2,
      slots: 2,
      capacityGb: 32,
    });
    expect(result.memory.requiredSlots).toBe(2);
    expect(result.memory.totalGb).toBe(32);
    expect(result.memory.slotCheck.status).toBe("satisfied");
    expect(result.pendingVerifications).toEqual([]);
  });

  it("indica o que falta verificar quando vídeo integrado e cooler incluído não têm comprovação", () => {
    const catalog = createProductCatalog();
    const result = evaluateDesktopInclusions(catalog, integratedBase);

    expect(result.composition.complete).toBe(false);
    expect(result.composition.missing).toEqual(["graphics", "cooling"]);
    expect(result.pendingVerifications).toEqual(
      expect.arrayContaining([
        { area: "graphics", reason: "integrated-graphics-evidence-missing" },
        { area: "cooling", reason: "included-cooler-adequacy-missing" },
      ]),
    );
  });

  it("diferencia cooler desconhecido na CPU, slots desconhecidos e conflito de slots em kits", () => {
    const catalog = createProductCatalog();

    // cpu-5600 tem technical.cooler = unknown
    const unknownCooler = evaluateDesktopInclusions(catalog, {
      ...baseRevision,
      composition: {
        kind: "partial",
        items: exactItems
          .filter((item) => item.role !== "cooling")
          .map((item) =>
            item.role === "cpu" ? { ...item, modelId: "cpu-5600" } : item,
          ),
        gaps: [{ role: "cooling", kind: "unknown" }],
      },
    });
    expect(unknownCooler.pendingVerifications).toContainEqual({
      area: "cooling",
      reason: "unconfirmed-component",
    });

    // Placa com 2 slots vs 2 kits de 2 módulos (4 slots) sem duplicar o item
    const board = catalog.models.find((m) => m.id === "motherboard");
    if (!board || !("role" in board) || board.role !== "motherboard")
      throw new Error("Placa-mãe ausente");
    board.technical = {
      socket: { value: "AM4", source: manualSource },
      memorySlots: { value: 2, unit: "slots", source: manualSource },
    };
    const conflict = evaluateDesktopInclusions(catalog, {
      ...baseRevision,
      composition: {
        kind: "exact",
        items: exactItems.map((item) =>
          item.role === "memory" ? { ...item, quantity: 2 } : item,
        ),
        gaps: [],
      },
    });
    expect(conflict.memory.items).toHaveLength(1);
    expect(conflict.memory.requiredSlots).toBe(4);
    expect(conflict.memory.slotCheck.status).toBe("conflict");
    expect(conflict.pendingVerifications).toContainEqual({
      area: "memory",
      reason: "insufficient-memory-slots",
    });

    // Placa sem especificação de memorySlots deixa ocupação em aberto
    board.technical = { socket: { value: "AM4", source: manualSource } };
    const unverifiedSlots = evaluateDesktopInclusions(catalog, baseRevision);
    expect(unverifiedSlots.memory.slotCheck.status).toBe("unverified");
    expect(unverifiedSlots.pendingVerifications).toContainEqual({
      area: "memory",
      reason: "motherboard-memory-slots-unknown",
    });
  });

  it("sinaliza lacunas parciais e variáveis como verificações pendentes e rejeita entrada inválida", () => {
    const catalog = createProductCatalog();
    const variable = evaluateDesktopInclusions(catalog, {
      desktopId: "atlas-g",
      revision: 1,
      status: "in-review",
      composition: {
        kind: "variable",
        items: exactItems.filter(
          (item) => item.role !== "powerSupply" && item.role !== "storage",
        ),
        gaps: [
          {
            role: "storage",
            kind: "variable",
            summary: "SSD NVMe 1 TB conforme estoque",
            source: listingSource,
          },
          {
            role: "powerSupply",
            kind: "unknown",
            summary: "Fonte 550 W",
            source: listingSource,
          },
        ],
      },
    });
    expect(variable.composition.complete).toBe(false);
    expect(variable.pendingVerifications).toEqual(
      expect.arrayContaining([
        { area: "storage", reason: "variable-component" },
        { area: "powerSupply", reason: "unconfirmed-component" },
      ]),
    );

    expect(() =>
      evaluateDesktopInclusions(catalog, {
        ...baseRevision,
        composition: {
          kind: "exact",
          items: exactItems.map((item) =>
            item.role === "cpu" ? { ...item, modelId: "gpu-4060" } : item,
          ),
          gaps: [],
        },
      }),
    ).toThrow();
  });

  it("indica ausência de vídeo ou cooler, preserva ordem determinística e detecta kit sem fonte mesmo sem placa-mãe", () => {
    const catalog = createProductCatalog();

    // Apenas ventoinha sem cooler de CPU e sem GPU (cpu-b não tem vídeo integrado)
    const missingBoth = evaluateDesktopInclusions(catalog, {
      ...baseRevision,
      composition: {
        kind: "partial",
        items: [
          ...exactItems.filter(
            (item) => item.role !== "graphics" && item.role !== "cooling",
          ),
          { role: "cooling", modelId: "fan-120", quantity: 2 },
        ],
        gaps: [{ role: "graphics", kind: "unknown" }],
      },
    });
    expect(missingBoth.pendingVerifications).toEqual(
      expect.arrayContaining([
        { area: "graphics", reason: "unconfirmed-component" },
        { area: "cooling", reason: "included-cooler-adequacy-missing" },
      ]),
    );

    // Ordem invertida produz exatamente o mesmo resultado
    const reversed = evaluateDesktopInclusions(catalog, {
      ...baseRevision,
      composition: {
        kind: "exact",
        items: [...exactItems].reverse(),
        gaps: [],
      },
    });
    expect(reversed).toEqual(evaluateDesktopInclusions(catalog, baseRevision));

    // Kit com kitSource ausente/inválido ainda aponta memory-kit-evidence-missing mesmo sem placa-mãe
    const kit = catalog.models.find((m) => m.id === "flux-d32");
    if (!kit || !("role" in kit) || kit.role !== "memory")
      throw new Error("Kit ausente");
    kit.kitSource = { kind: "manufacturer", reference: " " };
    const noBoard = evaluateDesktopInclusions(catalog, {
      desktopId: "atlas-g",
      revision: 1,
      status: "in-review",
      composition: {
        kind: "partial",
        items: exactItems.filter((item) => item.role !== "motherboard"),
        gaps: [{ role: "motherboard", kind: "unknown" }],
      },
    });
    expect(noBoard.memory.requiredSlots).toBeUndefined();
    expect(noBoard.pendingVerifications).toContainEqual({
      area: "memory",
      reason: "memory-kit-evidence-missing",
    });
  });
});
