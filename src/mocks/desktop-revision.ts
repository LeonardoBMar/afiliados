export const listingSource = {
  kind: "seller",
  reference: "Anúncio simulado da loja A",
} as const;

export const exactItems = [
  { role: "cpu", modelId: "cpu-b", quantity: 1 },
  { role: "motherboard", modelId: "motherboard", quantity: 1 },
  { role: "memory", modelId: "flux-d32", quantity: 1 },
  { role: "storage", modelId: "storage", quantity: 1 },
  { role: "powerSupply", modelId: "powerSupply", quantity: 1 },
  { role: "case", modelId: "case", quantity: 1 },
  { role: "graphics", modelId: "gpu-4060", quantity: 1 },
  { role: "cooling", modelId: "cooling", quantity: 1 },
] as const;

export function createAtlasRevision() {
  return {
    desktopId: "atlas-g",
    revision: 1,
    status: "published" as const,
    composition: {
      kind: "exact" as const,
      items: exactItems.map((item) => ({ ...item })),
      gaps: [],
    },
  };
}
export const excludedBundle = {
  monitor: { status: "excluded" as const },
  keyboard: { status: "excluded" as const },
  mouse: { status: "excluded" as const },
};

export function atlasWarranty(months: number) {
  return `Loja A · ${months} meses contra defeitos de fabricação mediante nota fiscal (termo simulado do vendedor).`;
}

export function createAtlasCondition() {
  return {
    offerId: "oferta-atlas-g",
    desktopId: "atlas-g",
    revision: 1,
    storeId: "loja-a",
    sellerId: "direct",
    assembly: { status: "configured" as const },
    operatingSystem: {
      installed: "present" as const,
      name: "Windows 11 Home",
      usability: "usable" as const,
      license: "licensed" as const,
    },
    bundle: structuredClone(excludedBundle),
    source: { ...listingSource },
  };
}
export const manualSource = {
  kind: "manual",
  reference: "Manual técnico simulado",
} as const;

export function createIntegratedAtlasRevision() {
  return {
    desktopId: "atlas-g",
    revision: 1,
    status: "published" as const,
    composition: {
      kind: "exact" as const,
      items: [
        { role: "cpu" as const, modelId: "cpu", quantity: 1 },
        { role: "motherboard" as const, modelId: "motherboard", quantity: 1 },
        { role: "memory" as const, modelId: "flux-d32", quantity: 1 },
        { role: "storage" as const, modelId: "storage", quantity: 1 },
        { role: "powerSupply" as const, modelId: "powerSupply", quantity: 1 },
        { role: "case" as const, modelId: "case", quantity: 1 },
      ],
      gaps: [],
    },
  };
}
