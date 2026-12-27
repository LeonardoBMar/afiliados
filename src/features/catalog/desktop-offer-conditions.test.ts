import { describe, expect, it } from "vitest";
import {
  createAtlasCondition,
  createAtlasRevision,
  exactItems,
  excludedBundle,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import { directId, offer as mockOffer, partnerId } from "@/mocks/stores";
import { validateDesktopRevision } from "./desktop-composition";
import {
  desktopAssemblySchema,
  desktopBundleContentsSchema,
  desktopBundleItemSchema,
  desktopBundleSlotSchema,
  desktopOfferConditionSchema,
  desktopOperatingSystemSchema,
  resolveDesktopOfferCondition,
  validateDesktopOfferCondition,
  validateDesktopOfferConditions,
} from "./desktop-offer-conditions";
import { storeIdSchema } from "./sellers";
import type { DesktopRevision } from "./desktop-composition";
import type { DesktopOfferCondition } from "./desktop-offer-conditions";

const atlasRevision: DesktopRevision = createAtlasRevision();
const baseCondition = createAtlasCondition();

function createMultiSellerCatalog() {
  const catalog = createProductCatalog();
  catalog.offers.push(
    {
      ...mockOffer("atlas-g", 1, 449_000),
      id: "oferta-atlas-g-orbital",
      storeId: storeIdSchema.parse("orbital"),
      sellerId: partnerId,
      fulfilledBy: "platform",
      url: "https://orbital.example/atlas-g",
    },
    {
      ...mockOffer("atlas-g", 1, 489_000),
      id: "oferta-atlas-g-loja-b",
      storeId: storeIdSchema.parse("loja-b"),
      sellerId: directId,
      url: "https://loja-b.example/atlas-g",
    },
  );
  return catalog;
}

describe("Montagem e entrega", () => {
  it("aceita os cinco estados de montagem e rejeita campos extras ou pendências inválidas", () => {
    expect(desktopAssemblySchema.parse({ status: "configured" })).toEqual({
      status: "configured",
    });
    expect(desktopAssemblySchema.parse({ status: "without-os" })).toEqual({
      status: "without-os",
    });

    expect(
      desktopAssemblySchema.parse({
        status: "partial-assembly",
        pendingInstallations: ["graphics", "cooling"],
        notes: "Placa de vídeo enviada fora do gabinete para transporte.",
      }),
    ).toEqual({
      status: "partial-assembly",
      pendingInstallations: ["graphics", "cooling"],
      notes: "Placa de vídeo enviada fora do gabinete para transporte.",
    });
    expect(desktopAssemblySchema.parse({ status: "separate-parts" })).toEqual({
      status: "separate-parts",
    });
    expect(desktopAssemblySchema.parse({ status: "unconfirmed" })).toEqual({
      status: "unconfirmed",
    });

    for (const invalidAssembly of [
      { status: "assembled" },
      { status: "partial-assembly" },
      { status: "partial-assembly", pendingInstallations: [] },
      { status: "configured", notes: "Extra" },
      { status: "separate-parts", pendingInstallations: ["cpu"] },
      {
        status: "partial-assembly",
        pendingInstallations: ["graphics", "graphics"],
      },
      { status: "partial-assembly", pendingInstallations: ["monitor"] },
      {
        status: "partial-assembly",
        pendingInstallations: ["cpu"],
        notes: "   ",
      },
    ]) {
      expect(desktopAssemblySchema.safeParse(invalidAssembly).success).toBe(
        false,
      );
    }

    for (const invalidCondition of [
      { ...baseCondition, revision: 0 },
      { ...baseCondition, revision: -1 },
      { ...baseCondition, revision: 1.5 },
      { ...baseCondition, offerId: "   " },
      { ...baseCondition, pixCents: 475_000 },
      { ...baseCondition, url: "https://loja-a.example/atlas-g" },
    ]) {
      expect(
        desktopOfferConditionSchema.safeParse(invalidCondition).success,
      ).toBe(false);
    }
  });

  it("vincula as instalações pendentes aos componentes físicos da revisão da oferta", () => {
    const catalog = createProductCatalog();
    const integrated: DesktopRevision = {
      ...atlasRevision,
      revision: 2,
      status: "archived",
      composition: {
        kind: "exact",
        items: [
          ...exactItems.filter(
            ({ role }) => role !== "graphics" && role !== "cpu",
          ),
          { role: "cpu", modelId: "cpu", quantity: 1 },
        ],
        gaps: [],
      },
      inclusions: {
        graphics: {
          cpu: { id: "cpu" },
          motherboard: { id: "motherboard" },
          usable: true,
          source: { kind: "manual", reference: "Manual técnico simulado" },
        },
      },
    };
    expect(validateDesktopRevision(catalog, integrated).success).toBe(true);
    const pendingGpu = {
      ...baseCondition,
      assembly: {
        status: "partial-assembly",
        pendingInstallations: ["graphics"],
      },
    };
    const revisions = [atlasRevision, integrated];
    expect(
      validateDesktopOfferCondition(catalog, revisions, pendingGpu).success,
    ).toBe(true);
    expect(
      validateDesktopOfferCondition(catalog, revisions, {
        ...pendingGpu,
        revision: 2,
      }).success,
    ).toBe(false);
    expect(
      validateDesktopOfferConditions(catalog, revisions, [
        { ...pendingGpu, revision: 2 },
      ]).success,
    ).toBe(false);
  });

  it("permite condições distintas por oferta e vendedor do mesmo PC e rejeita referências inválidas ou duplicadas", () => {
    const catalog = createMultiSellerCatalog();
    const partnerCondition = {
      offerId: "oferta-atlas-g-orbital",
      desktopId: "atlas-g",
      revision: 1,
      storeId: "orbital",
      sellerId: "partner",
      assembly: {
        status: "partial-assembly" as const,
        pendingInstallations: ["graphics" as const],
        notes: "GPU enviada lacrada na caixa.",
      },
      operatingSystem: { installed: "absent" as const },
      bundle: {
        monitor: { status: "unknown" as const },
        keyboard: { status: "excluded" as const },
        mouse: { status: "excluded" as const },
      },
    };

    const batch = validateDesktopOfferConditions(
      catalog,
      [atlasRevision],
      [baseCondition, partnerCondition],
    );
    expect(batch.success).toBe(true);

    // Duplicidade de offerId no lote é rejeitada
    expect(
      validateDesktopOfferConditions(
        catalog,
        [atlasRevision],
        [baseCondition, baseCondition],
      ).success,
    ).toBe(false);

    // Divergência de oferta, vendedor, revisão, desktop ou quantidade
    const bulkOfferCatalog = createMultiSellerCatalog();
    bulkOfferCatalog.offers.push({
      ...mockOffer("atlas-g", 2, 950_000),
      id: "oferta-atlas-g-lote",
    });

    for (const invalid of [
      { ...baseCondition, offerId: "oferta-inexistente" },
      { ...baseCondition, storeId: "loja-b" },
      { ...baseCondition, sellerId: "partner" },
      { ...baseCondition, sellerId: "vendedor-fantasma" },
      { ...baseCondition, desktopId: "inexistente" },
      { ...baseCondition, desktopId: "gpu-4060", offerId: "oferta-gpu-4060" },
      { ...baseCondition, desktopId: "arc-24", offerId: "oferta-arc-24" },
      { ...baseCondition, revision: 2 },
    ]) {
      expect(
        validateDesktopOfferCondition(catalog, [atlasRevision], invalid)
          .success,
      ).toBe(false);
    }

    expect(
      validateDesktopOfferCondition(bulkOfferCatalog, [atlasRevision], {
        ...baseCondition,
        offerId: "oferta-atlas-g-lote",
      }).success,
    ).toBe(false);
  });

  it("rejeita ofertas e revisões ambíguas mesmo em uma condição isolada", () => {
    const catalog = createProductCatalog();
    expect(
      validateDesktopOfferCondition(
        catalog,
        [atlasRevision, atlasRevision],
        baseCondition,
      ).success,
    ).toBe(false);
    catalog.offers.push(mockOffer("atlas-g", 1, 450_000));
    expect(
      validateDesktopOfferCondition(catalog, [atlasRevision], baseCondition)
        .success,
    ).toBe(false);
  });

  it("resolve a condição exatamente por oferta, loja e vendedor sem reaproveitar outro vendedor", () => {
    const catalog = createMultiSellerCatalog();
    const parsedConditions = validateDesktopOfferConditions(
      catalog,
      [atlasRevision],
      [
        baseCondition,
        {
          offerId: "oferta-atlas-g-orbital",
          desktopId: "atlas-g",
          revision: 1,
          storeId: "orbital",
          sellerId: "partner",
          assembly: { status: "without-os" as const },
          operatingSystem: { installed: "absent" as const },
          bundle: excludedBundle,
        },
      ],
    );
    expect(parsedConditions.success).toBe(true);
    if (!parsedConditions.success) return;

    const directResolved = resolveDesktopOfferCondition(
      catalog,
      [atlasRevision],
      parsedConditions.data,
      "oferta-atlas-g",
    );
    expect(directResolved?.offer.id).toBe("oferta-atlas-g");
    expect(directResolved?.seller.id).toBe(directId);
    expect(directResolved?.condition.assembly.status).toBe("configured");
    expect(directResolved?.packagePixCents).toBe(475_000);
    expect(directResolved?.includedPeripherals).toEqual([]);

    const partnerResolved = resolveDesktopOfferCondition(
      catalog,
      [atlasRevision],
      parsedConditions.data,
      "oferta-atlas-g-orbital",
    );
    expect(partnerResolved?.offer.id).toBe("oferta-atlas-g-orbital");
    expect(partnerResolved?.seller.id).toBe(partnerId);
    expect(partnerResolved?.condition.assembly.status).toBe("without-os");
    expect(partnerResolved?.packagePixCents).toBe(449_000);

    // Oferta sem condição própria nunca herda condição de outro vendedor do mesmo desktop
    expect(
      resolveDesktopOfferCondition(
        catalog,
        [atlasRevision],
        parsedConditions.data,
        "oferta-atlas-g-loja-b",
      ),
    ).toBeUndefined();

    // Oferta inexistente retorna undefined
    expect(
      resolveDesktopOfferCondition(
        catalog,
        [atlasRevision],
        parsedConditions.data,
        "oferta-desconhecida",
      ),
    ).toBeUndefined();

    // Condição adulterada com vendedor divergente para a mesma oferta retorna undefined
    const [firstCondition] = parsedConditions.data;
    expect(firstCondition).toBeDefined();
    if (!firstCondition) return;
    const mismatchedCondition: DesktopOfferCondition = {
      ...firstCondition,
      offerId: "oferta-atlas-g-loja-b",
      storeId: storeIdSchema.parse("loja-a"),
    };
    expect(
      resolveDesktopOfferCondition(
        catalog,
        [atlasRevision],
        [mismatchedCondition],
        "oferta-atlas-g-loja-b",
      ),
    ).toBeUndefined();

    // Duplicidade de offerId no array passado sem validação prévia retorna undefined
    expect(
      resolveDesktopOfferCondition(
        catalog,
        [atlasRevision],
        [firstCondition, firstCondition],
        "oferta-atlas-g",
      ),
    ).toBeUndefined();

    // Oferta com quantidade diferente de 1 não resolve mesmo com condição correspondente
    const bulkCatalog = createMultiSellerCatalog();
    bulkCatalog.offers.push({
      ...mockOffer("atlas-g", 2, 950_000),
      id: "oferta-atlas-g-lote",
    });
    expect(
      resolveDesktopOfferCondition(
        bulkCatalog,
        [atlasRevision],
        [{ ...firstCondition, offerId: "oferta-atlas-g-lote" }],
        "oferta-atlas-g-lote",
      ),
    ).toBeUndefined();

    // Revisão técnica inválida ou ausente impede resolução
    const brokenRevision: DesktopRevision = {
      ...atlasRevision,
      composition: {
        kind: "exact",
        items: [{ role: "cpu", modelId: "cpu-fantasma", quantity: 1 }],
        gaps: [],
      },
    };
    expect(
      resolveDesktopOfferCondition(
        catalog,
        [brokenRevision],
        parsedConditions.data,
        "oferta-atlas-g",
      ),
    ).toBeUndefined();
  });
});

describe("Sistema e licença", () => {
  it("separa presença, condição de uso e licença sem presumir licença pelo nome do sistema", () => {
    const windowsWithoutLicense = desktopOperatingSystemSchema.parse({
      installed: "present",
      name: "Windows 11 Home",
      usability: "usable",
    });
    expect(windowsWithoutLicense).toEqual({
      installed: "present",
      name: "Windows 11 Home",
      usability: "usable",
      license: "unknown",
    });

    const trialWindows = desktopOperatingSystemSchema.parse({
      installed: "present",
      name: "Windows 11 Pro",
      usability: "usable",
      license: "trial",
      licenseDetail: "Versão de avaliação por 30 dias sem chave definitiva",
    });
    expect(trialWindows).toEqual({
      installed: "present",
      name: "Windows 11 Pro",
      usability: "usable",
      license: "trial",
      licenseDetail: "Versão de avaliação por 30 dias sem chave definitiva",
    });

    const unlicensedWindows = desktopOperatingSystemSchema.parse({
      installed: "present",
      name: "Windows 11 Home",
      usability: "usable",
      license: "unlicensed",
      licenseDetail: "Instalado sem ativação comercial",
    });
    expect(unlicensedWindows).toEqual({
      installed: "present",
      name: "Windows 11 Home",
      usability: "usable",
      license: "unlicensed",
      licenseDetail: "Instalado sem ativação comercial",
    });

    const linuxWithoutLicense = desktopOperatingSystemSchema.parse({
      installed: "present",
      name: "Ubuntu 24.04 LTS",
      usability: "usable",
    });
    expect(linuxWithoutLicense.license).toBe("unknown");

    const linux = desktopOperatingSystemSchema.parse({
      installed: "present",
      name: "Ubuntu 24.04 LTS",
      usability: "requires-setup",
      license: "free-open-source",
    });
    expect(linux.license).toBe("free-open-source");
    expect(linux.usability).toBe("requires-setup");

    expect(desktopOperatingSystemSchema.parse({ installed: "absent" })).toEqual(
      {
        installed: "absent",
        usability: "requires-installation",
        license: "not-applicable",
      },
    );

    expect(
      desktopOperatingSystemSchema.parse({
        installed: "absent",
        license: "unknown",
      }),
    ).toEqual({
      installed: "absent",
      usability: "requires-installation",
      license: "unknown",
    });

    expect(
      desktopOperatingSystemSchema.parse({ installed: "unknown" }),
    ).toEqual({
      installed: "unknown",
      usability: "unknown",
      license: "unknown",
    });

    for (const invalidOs of [
      { installed: "present", usability: "usable" },
      { installed: "present", name: "   ", usability: "usable" },
      {
        installed: "present",
        name: "Windows 11",
        usability: "requires-installation",
      },
      {
        installed: "present",
        name: "Windows 11",
        usability: "usable",
        license: "not-applicable",
      },
      { installed: "absent", name: "Windows 11" },
      { installed: "absent", usability: "usable" },
      { installed: "absent", license: "licensed" },
      { installed: "unknown", usability: "usable" },
      { installed: "unknown", license: "licensed" },
    ]) {
      expect(desktopOperatingSystemSchema.safeParse(invalidOs).success).toBe(
        false,
      );
    }
  });

  it("impõe coerência entre montagem e sistema operacional mantendo licença desconhecida permitida em configured", () => {
    // configured + present + usable + license omitida -> válido com license = "unknown"
    const configuredUnknownLicense = desktopOfferConditionSchema.safeParse({
      ...baseCondition,
      assembly: { status: "configured" },
      operatingSystem: {
        installed: "present",
        name: "Windows 11 Home",
        usability: "usable",
      },
    });
    expect(configuredUnknownLicense.success).toBe(true);
    if (configuredUnknownLicense.success) {
      expect(configuredUnknownLicense.data.operatingSystem.license).toBe(
        "unknown",
      );
    }

    // configured rejeita absent, unknown, requires-setup e usability unknown
    for (const incompatibleOs of [
      { installed: "absent" },
      { installed: "unknown" },
      {
        installed: "present",
        name: "Windows 11 Home",
        usability: "requires-setup",
        license: "licensed",
      },
      {
        installed: "present",
        name: "Windows 11 Home",
        usability: "unknown",
        license: "licensed",
      },
    ]) {
      expect(
        desktopOfferConditionSchema.safeParse({
          ...baseCondition,
          assembly: { status: "configured" },
          operatingSystem: incompatibleOs,
        }).success,
      ).toBe(false);
    }

    // without-os exige absent
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
        assembly: { status: "without-os" },
        operatingSystem: { installed: "absent" },
      }).success,
    ).toBe(true);
    for (const incompatibleOs of [
      { installed: "unknown" },
      {
        installed: "present",
        name: "Linux",
        usability: "usable",
        license: "free-open-source",
      },
    ]) {
      expect(
        desktopOfferConditionSchema.safeParse({
          ...baseCondition,
          assembly: { status: "without-os" },
          operatingSystem: incompatibleOs,
        }).success,
      ).toBe(false);
    }

    // separate-parts rejeita present e aceita absent ou unknown
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
        assembly: { status: "separate-parts" },
        operatingSystem: { installed: "absent" },
      }).success,
    ).toBe(true);
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
        assembly: { status: "separate-parts" },
        operatingSystem: { installed: "unknown" },
      }).success,
    ).toBe(true);
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
        assembly: { status: "separate-parts" },
        operatingSystem: {
          installed: "present",
          name: "Windows 11 Home",
          usability: "usable",
          license: "licensed",
        },
      }).success,
    ).toBe(false);

    // partial-assembly e unconfirmed aceitam present, absent ou unknown
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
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
      }).success,
    ).toBe(true);
    expect(
      desktopOfferConditionSchema.safeParse({
        ...baseCondition,
        assembly: { status: "unconfirmed" },
        operatingSystem: { installed: "unknown" },
      }).success,
    ).toBe(true);
  });
});

describe("Conteúdo do pacote", () => {
  it("valida estrutura do pacote e referências de periféricos do catálogo nos slots corretos", () => {
    const catalog = createProductCatalog();

    expect(desktopBundleSlotSchema.options).toEqual([
      "monitor",
      "keyboard",
      "mouse",
    ]);
    expect(
      desktopBundleItemSchema.safeParse({
        status: "excluded",
        modelId: "arc-24",
      }).success,
    ).toBe(false);
    expect(
      desktopBundleItemSchema.safeParse({
        status: "unknown",
        description: "Não informado",
      }).success,
    ).toBe(false);
    expect(
      desktopBundleContentsSchema.safeParse({
        monitor: { status: "excluded" },
        keyboard: { status: "excluded" },
      }).success,
    ).toBe(false);

    // Periféricos identificados do catálogo nos respectivos slots
    const fullBundle = validateDesktopOfferCondition(catalog, [atlasRevision], {
      ...baseCondition,
      bundle: {
        monitor: { status: "included", modelId: "arc-24" },
        keyboard: {
          status: "included",
          modelId: "axis-k75",
          description: "Teclado mecânico ABNT2 incluso",
        },
        mouse: { status: "included", modelId: "vector-m2" },
      },
    });
    expect(fullBundle.success).toBe(true);

    // Periférico incluído sem modelo identificado no catálogo (apenas descrição ou status)
    const genericBundle = validateDesktopOfferCondition(
      catalog,
      [atlasRevision],
      {
        ...baseCondition,
        bundle: {
          monitor: { status: "unknown" },
          keyboard: { status: "included", description: "Teclado USB simples" },
          mouse: { status: "included" },
        },
      },
    );
    expect(genericBundle.success).toBe(true);

    // Rejeita modelo inexistente, categoria errada, componente, acessório ou desktop
    for (const invalidBundle of [
      {
        ...excludedBundle,
        monitor: { status: "included", modelId: "monitor-inexistente" },
      },
      {
        ...excludedBundle,
        monitor: { status: "included", modelId: "vector-m2" },
      },
      {
        ...excludedBundle,
        keyboard: { status: "included", modelId: "arc-24" },
      },
      {
        ...excludedBundle,
        mouse: { status: "included", modelId: "axis-k75" },
      },
      {
        ...excludedBundle,
        monitor: { status: "included", modelId: "gpu-4060" },
      },
      {
        ...excludedBundle,
        monitor: { status: "included", modelId: "arc-base" },
      },
      {
        ...excludedBundle,
        monitor: { status: "included", modelId: "atlas-g" },
      },
    ]) {
      expect(
        validateDesktopOfferCondition(catalog, [atlasRevision], {
          ...baseCondition,
          bundle: invalidBundle,
        }).success,
      ).toBe(false);
    }
  });

  it("resolve periféricos incluídos do catálogo sem somar seus preços ao packagePixCents", () => {
    const catalog = createProductCatalog();
    const parsed = validateDesktopOfferCondition(catalog, [atlasRevision], {
      ...baseCondition,
      bundle: {
        monitor: { status: "included", modelId: "arc-24" },
        keyboard: {
          status: "included",
          modelId: "axis-k75",
          description: "Teclado incluso no kit",
        },
        mouse: { status: "included", modelId: "vector-m2" },
      },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const resolved = resolveDesktopOfferCondition(
      catalog,
      [atlasRevision],
      [parsed.data],
      "oferta-atlas-g",
    );

    expect(resolved).toBeDefined();
    // Oferta do Atlas G custa 475_000; ofertas individuais de arc-24 (79_900),
    // axis-k75 (57_990) e vector-m2 (24_990) jamais podem ser somadas.
    expect(resolved?.packagePixCents).toBe(475_000);
    expect(resolved?.includedPeripherals).toHaveLength(3);
    expect(resolved?.includedPeripherals[0]).toMatchObject({
      slot: "monitor",
      model: { id: "arc-24", kind: "peripheral", category: "monitor" },
    });
    expect(resolved?.includedPeripherals[1]).toMatchObject({
      slot: "keyboard",
      model: { id: "axis-k75", kind: "peripheral", category: "keyboard" },
      description: "Teclado incluso no kit",
    });
    expect(resolved?.includedPeripherals[2]).toMatchObject({
      slot: "mouse",
      model: { id: "vector-m2", kind: "peripheral", category: "mouse" },
    });

    // Periférico incluído apenas com descrição e slots excluídos/desconhecidos
    const partialParsed = validateDesktopOfferCondition(
      catalog,
      [atlasRevision],
      {
        ...baseCondition,
        bundle: {
          monitor: { status: "excluded" },
          keyboard: { status: "included", description: "Teclado básico USB" },
          mouse: { status: "unknown" },
        },
      },
    );
    expect(partialParsed.success).toBe(true);
    if (!partialParsed.success) return;

    const partialResolved = resolveDesktopOfferCondition(
      catalog,
      [atlasRevision],
      [partialParsed.data],
      "oferta-atlas-g",
    );
    expect(partialResolved?.packagePixCents).toBe(475_000);
    expect(partialResolved?.includedPeripherals).toEqual([
      { slot: "keyboard", description: "Teclado básico USB" },
    ]);
  });
});
