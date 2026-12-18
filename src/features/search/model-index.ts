import { parseSearchText, type ParsedText } from "./normalize";
import type { SearchableCatalogModel, SearchableCatalogRole } from "./schemas";

const ROLE_SYNONYMS: Record<SearchableCatalogRole, readonly string[]> = {
  cpu: ["processador", "processadores", "cpu", "cpus"],
  motherboard: ["placa", "mae", "placas", "mobo", "motherboard"],
  memory: ["memoria", "memorias", "ram"],
  storage: ["armazenamento"],
  powerSupply: ["fonte", "fontes", "alimentacao", "psu"],
  case: ["gabinete", "gabinetes", "case"],
  graphics: ["placa", "video", "placas", "gpu", "gpus", "vga"],
  cooling: ["refrigeracao"],
};

const SUBCATEGORY_SYNONYMS: Record<string, readonly string[]> = {
  ssd: ["ssd", "ssds"],
  hdd: ["hd", "hds", "hdd", "hdds", "disco", "rigido"],
  "air-cooler": ["cooler", "coolers", "aircooler", "ar"],
  "liquid-cooler": ["cooler", "coolers", "watercooler", "liquida", "aio"],
  fan: ["ventoinha", "ventoinhas", "fan", "fans", "cooler"],
};

export type IndexedCatalogModel = {
  model: SearchableCatalogModel;
  parsedName: ParsedText;
  parsedAlternatives: readonly ParsedText[];
  categoryTokens: ReadonlySet<string>;
  attributeTokens: ReadonlySet<string>;
  capacitiesGb: ReadonlySet<number>;
};

function readPositiveGbMeasurement(
  technical: Record<string, unknown> | undefined,
  key: string,
): number | undefined {
  const entry = technical?.[key];
  if (!entry || typeof entry !== "object") return undefined;
  const record = entry as Record<string, unknown>;
  if (record.unit !== "GB" || typeof record.value !== "number") {
    return undefined;
  }
  return Number.isSafeInteger(record.value) && record.value > 0
    ? record.value
    : undefined;
}

function collectModelCapacities(
  model: SearchableCatalogModel,
  parsedName: ParsedText,
): ReadonlySet<number> {
  const capacities = new Set<number>();

  if (model.capacityGb !== undefined) {
    capacities.add(model.capacityGb);
    return capacities;
  }

  const videoMemory = readPositiveGbMeasurement(model.technical, "videoMemory");
  if (videoMemory !== undefined) capacities.add(videoMemory);

  const moduleCapacity = readPositiveGbMeasurement(
    model.technical,
    "moduleCapacity",
  );
  if (moduleCapacity !== undefined) {
    capacities.add(moduleCapacity * (model.unitsPerKit ?? 1));
  }

  if (capacities.size === 0) {
    for (const gb of parsedName.capacitiesGb) capacities.add(gb);
  }

  return capacities;
}

function collectCategoryTokens(
  model: SearchableCatalogModel,
): ReadonlySet<string> {
  const tokens = new Set<string>(ROLE_SYNONYMS[model.role]);
  if (model.subcategory) {
    for (const token of SUBCATEGORY_SYNONYMS[model.subcategory] ?? []) {
      tokens.add(token);
    }
  }
  return tokens;
}

function extractTechnicalStrings(
  technical: Record<string, unknown> | undefined,
): string[] {
  if (!technical) return [];
  const texts: string[] = [];
  for (const entry of Object.values(technical)) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.value === "string") {
      texts.push(record.value);
    } else if (
      typeof record.value === "number" &&
      typeof record.unit === "string" &&
      record.unit !== "GB"
    ) {
      texts.push(`${record.value} ${record.unit}`);
    }
  }
  return texts;
}

function collectAttributeTokens(
  model: SearchableCatalogModel,
): ReadonlySet<string> {
  const rawFields: string[] = [];
  if (model.color) rawFields.push(model.color);
  if (model.hardwareRevision) rawFields.push(model.hardwareRevision);
  if (model.specifications?.summary) {
    rawFields.push(model.specifications.summary);
  }
  if (model.specifications?.detail) {
    rawFields.push(model.specifications.detail);
  }
  rawFields.push(...extractTechnicalStrings(model.technical));

  const tokens = new Set<string>();
  for (const field of rawFields) {
    for (const token of parseSearchText(field).tokens) {
      tokens.add(token);
    }
  }
  return tokens;
}

export function indexCatalogModel(
  model: SearchableCatalogModel,
): IndexedCatalogModel {
  const parsedName = parseSearchText(model.name);
  const parsedAlternatives = (model.alternativeNames ?? []).map(
    parseSearchText,
  );
  return {
    model,
    parsedName,
    parsedAlternatives,
    categoryTokens: collectCategoryTokens(model),
    attributeTokens: collectAttributeTokens(model),
    capacitiesGb: collectModelCapacities(model, parsedName),
  };
}
