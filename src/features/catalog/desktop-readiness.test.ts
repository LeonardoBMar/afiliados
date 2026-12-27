import { describe, expect, it } from "vitest";
import {
  createAtlasCondition,
  createAtlasRevision,
  createIntegratedAtlasRevision,
  exactItems,
  excludedBundle,
  listingSource,
  manualSource,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import { desktopOfferConditionSchema } from "./desktop-offer-conditions";
import { evaluateDesktopReadiness } from "./desktop-readiness";
import type { DesktopRevision } from "./desktop-composition";

const atlasRevision: DesktopRevision = createAtlasRevision();
const baseCondition = desktopOfferConditionSchema.parse(createAtlasCondition());

function makeCondition(overrides: Record<string, unknown>) {
  return desktopOfferConditionSchema.parse({
    ...baseCondition,
    ...overrides,
  });
}

describe("Pronto para usar", () => {
  it("marca pronto para usar mesmo com monitor, teclado e mouse excluídos quando a exclusão é documentada", () => {
    const catalog = createProductCatalog();

    const result = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      baseCondition,
    );

    expect(result).toEqual({
      desktopId: "atlas-g",
      revision: 1,
      readyToUse: true,
      reasons: [],
      missingEssentialRoles: [],
      pendingInstallations: [],
      unknownBundleItems: [],
      includedPeripherals: [],
      excludedPeripherals: ["monitor", "keyboard", "mouse"],
    });
  });

  it("registra a instalação pendente do cooler incluído antes de confirmar a adequação", () => {
    const result = evaluateDesktopReadiness(
      createProductCatalog(),
      createIntegratedAtlasRevision(),
      {
        ...baseCondition,
        assembly: {
          status: "partial-assembly",
          pendingInstallations: ["cooling"],
        },
      },
    );
    expect(result.readyToUse).toBe(false);
    expect(result.pendingInstallations).toEqual(["cooling"]);
    expect(result.reasons).toContain("essential-components-unverified");
  });

  it.each(["manual", "manufacturer"])(
    "rejeita %s como prova da entrega do vendedor",
    (kind) => {
      const condition = { ...baseCondition, source: { ...manualSource, kind } };
      expect(desktopOfferConditionSchema.safeParse(condition).success).toBe(
        false,
      );
      expect(() =>
        evaluateDesktopReadiness(
          createProductCatalog(),
          atlasRevision,
          condition,
        ),
      ).toThrow();
    },
  );

  it("exige evidência da condição da oferta mesmo quando todos os campos parecem suficientes", () => {
    const result = evaluateDesktopReadiness(
      createProductCatalog(),
      atlasRevision,
      { ...baseCondition, source: undefined },
    );
    expect(result.readyToUse).toBe(false);
    expect(result.reasons).toEqual(["condition-source-missing"]);
  });

  it("aceita todas as condições de licença informadas, periféricos incluídos e inclusões verificadas", () => {
    const catalog = createProductCatalog();
    const integratedRevision: DesktopRevision = {
      ...createIntegratedAtlasRevision(),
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
    };

    for (const license of [
      "licensed",
      "trial",
      "unlicensed",
      "free-open-source",
    ] as const) {
      const condition = makeCondition({
        operatingSystem: {
          installed: "present",
          name:
            license === "free-open-source"
              ? "Ubuntu 24.04 LTS"
              : "Windows 11 Home",
          usability: "usable",
          license,
        },
        bundle: {
          monitor: { status: "included", modelId: "arc-24" },
          keyboard: { status: "excluded" },
          mouse: { status: "included", modelId: "vector-m2" },
        },
      });

      const result = evaluateDesktopReadiness(
        catalog,
        integratedRevision,
        condition,
      );

      expect(result.readyToUse).toBe(true);
      expect(result.reasons).toEqual([]);
      expect(result.includedPeripherals).toEqual(["monitor", "mouse"]);
      expect(result.excludedPeripherals).toEqual(["keyboard"]);
      expect(result.unknownBundleItems).toEqual([]);
    }
  });

  it("bloqueia quando a montagem é em peças separadas, não confirmada ou parcial com instalações pendentes", () => {
    const catalog = createProductCatalog();

    const separateParts = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: { status: "separate-parts" },
        operatingSystem: { installed: "absent" },
      }),
    );
    expect(separateParts.readyToUse).toBe(false);
    expect(separateParts.reasons).toEqual(
      expect.arrayContaining([
        "assembly-separate-parts",
        "mandatory-internal-installation",
        "os-absent",
      ]),
    );
    expect(separateParts.pendingInstallations).toEqual([]);

    const unconfirmed = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: { status: "unconfirmed" },
        operatingSystem: { installed: "unknown" },
      }),
    );
    expect(unconfirmed.readyToUse).toBe(false);
    expect(unconfirmed.reasons).toEqual(
      expect.arrayContaining([
        "assembly-unconfirmed",
        "os-unconfirmed",
        "license-unconfirmed",
      ]),
    );

    const partial = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: {
          status: "partial-assembly",
          pendingInstallations: ["graphics", "cooling"],
          notes: "GPU e cooler enviados fora do gabinete.",
        },
      }),
    );
    expect(partial.readyToUse).toBe(false);
    expect(partial.reasons).toEqual([
      "assembly-partial",
      "mandatory-internal-installation",
    ]);
    expect(partial.pendingInstallations).toEqual(["graphics", "cooling"]);
  });

  it("bloqueia quando faltam essenciais, existem lacunas na composição ou há conflito de slots de memória", () => {
    const catalog = createProductCatalog();

    const partialRevision: DesktopRevision = {
      ...atlasRevision,
      composition: {
        kind: "partial",
        items: exactItems.filter((item) => item.role !== "powerSupply"),
        gaps: [
          {
            role: "powerSupply",
            kind: "unknown",
            summary: "Fonte 550 W",
            source: listingSource,
          },
        ],
      },
    };
    const withGap = evaluateDesktopReadiness(
      catalog,
      partialRevision,
      baseCondition,
    );
    expect(withGap.readyToUse).toBe(false);
    expect(withGap.reasons).toEqual(["essential-components-unverified"]);
    expect(withGap.missingEssentialRoles).toEqual(["powerSupply"]);

    // Composição com todos os papéis cobertos mas ainda com lacuna adicional em storage
    const extraGapRevision: DesktopRevision = {
      ...atlasRevision,
      composition: {
        kind: "variable",
        items: [...exactItems],
        gaps: [
          {
            role: "storage",
            kind: "variable",
            summary: "SSD secundário conforme lote",
            source: listingSource,
          },
        ],
      },
    };
    const withExtraGap = evaluateDesktopReadiness(
      catalog,
      extraGapRevision,
      baseCondition,
    );
    expect(withExtraGap.readyToUse).toBe(false);
    expect(withExtraGap.reasons).toEqual(["essential-components-unverified"]);
    expect(withExtraGap.missingEssentialRoles).toEqual(["storage"]);

    // Inclusões não verificadas de vídeo integrado e cooler
    const missingInclusionsRevision = createIntegratedAtlasRevision();
    const missingInclusions = evaluateDesktopReadiness(
      catalog,
      missingInclusionsRevision,
      baseCondition,
    );
    expect(missingInclusions.readyToUse).toBe(false);
    expect(missingInclusions.reasons).toEqual([
      "essential-components-unverified",
    ]);
    expect(missingInclusions.missingEssentialRoles).toEqual([
      "graphics",
      "cooling",
    ]);

    // Conflito de slots de memória (4 módulos em placa de 2 slots)
    const board = catalog.models.find((m) => m.id === "motherboard");
    if (!board || !("role" in board) || board.role !== "motherboard")
      throw new Error("Placa-mãe ausente");
    board.technical = {
      socket: { value: "AM4", source: manualSource },
      memorySlots: { value: 2, unit: "slots", source: manualSource },
    };
    const slotConflict = evaluateDesktopReadiness(
      catalog,
      {
        ...atlasRevision,
        composition: {
          kind: "exact",
          items: exactItems.map((item) =>
            item.role === "memory" ? { ...item, quantity: 2 } : item,
          ),
          gaps: [],
        },
      },
      baseCondition,
    );
    expect(slotConflict.readyToUse).toBe(false);
    expect(slotConflict.reasons).toEqual(["memory-slot-conflict"]);

    // Slots de memória não informados na placa-mãe não bloqueiam prontidão sozinhos
    board.technical = { socket: { value: "AM4", source: manualSource } };
    const unverifiedSlots = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      baseCondition,
    );
    expect(unverifiedSlots.readyToUse).toBe(true);
    expect(unverifiedSlots.reasons).toEqual([]);
  });

  it("bloqueia por sistema ausente, não utilizável, licença desconhecida ou conteúdo de pacote não confirmado", () => {
    const catalog = createProductCatalog();

    const withoutOs = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: { status: "without-os" },
        operatingSystem: { installed: "absent" },
      }),
    );
    expect(withoutOs.readyToUse).toBe(false);
    expect(withoutOs.reasons).toEqual(["os-absent"]);

    const withoutOsUnknownLicense = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: { status: "without-os" },
        operatingSystem: { installed: "absent", license: "unknown" },
      }),
    );
    expect(withoutOsUnknownLicense.readyToUse).toBe(false);
    expect(withoutOsUnknownLicense.reasons).toEqual([
      "os-absent",
      "license-unconfirmed",
    ]);

    const unknownUsability = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: {
          status: "partial-assembly",
          pendingInstallations: ["graphics"],
        },
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "unknown",
          license: "unknown",
        },
      }),
    );
    expect(unknownUsability.readyToUse).toBe(false);
    expect(unknownUsability.reasons).toEqual([
      "assembly-partial",
      "mandatory-internal-installation",
      "os-not-usable",
      "license-unconfirmed",
    ]);

    const notUsable = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        assembly: {
          status: "partial-assembly",
          pendingInstallations: ["graphics"],
        },
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "requires-setup",
          license: "licensed",
        },
      }),
    );
    expect(notUsable.readyToUse).toBe(false);
    expect(notUsable.reasons).toEqual(
      expect.arrayContaining([
        "assembly-partial",
        "mandatory-internal-installation",
        "os-not-usable",
      ]),
    );

    const unknownLicense = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "usable",
          license: "unknown",
        },
      }),
    );
    expect(unknownLicense.readyToUse).toBe(false);
    expect(unknownLicense.reasons).toEqual(["license-unconfirmed"]);

    const unknownBundle = evaluateDesktopReadiness(
      catalog,
      atlasRevision,
      makeCondition({
        bundle: {
          monitor: { status: "unknown" },
          keyboard: { status: "included", modelId: "axis-k75" },
          mouse: { status: "excluded" },
        },
      }),
    );
    expect(unknownBundle.readyToUse).toBe(false);
    expect(unknownBundle.reasons).toEqual(["bundle-contents-unconfirmed"]);
    expect(unknownBundle.unknownBundleItems).toEqual(["monitor"]);
    expect(unknownBundle.includedPeripherals).toEqual(["keyboard"]);
    expect(unknownBundle.excludedPeripherals).toEqual(["mouse"]);
  });

  it("rejeita revisão inválida no catálogo, condição inválida ou divergência entre condição e revisão", () => {
    const catalog = createProductCatalog();

    expect(() =>
      evaluateDesktopReadiness(
        catalog,
        atlasRevision,
        makeCondition({ revision: 2 }),
      ),
    ).toThrow();

    expect(() =>
      evaluateDesktopReadiness(
        catalog,
        atlasRevision,
        makeCondition({ desktopId: "outro-pc" }),
      ),
    ).toThrow();

    expect(() =>
      evaluateDesktopReadiness(
        catalog,
        {
          ...atlasRevision,
          composition: {
            kind: "exact",
            items: [{ role: "cpu", modelId: "cpu-fantasma", quantity: 1 }],
            gaps: [],
          },
        },
        baseCondition,
      ),
    ).toThrow();

    expect(() =>
      evaluateDesktopReadiness(catalog, atlasRevision, {
        ...baseCondition,
        extra: true,
      }),
    ).toThrow();

    expect(() =>
      evaluateDesktopReadiness(
        catalog,
        atlasRevision,
        makeCondition({
          bundle: {
            ...excludedBundle,
            monitor: { status: "included", modelId: "monitor-inexistente" },
          },
        }),
      ),
    ).toThrow();
  });
});
