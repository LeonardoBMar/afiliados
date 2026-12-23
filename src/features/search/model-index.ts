import { ZodError } from "zod";
import {
  graphicsSpecsSchema,
  memoryComposition,
  memorySpecsSchema,
} from "@/features/catalog/specifications";
import { parseSearchText, splitCompatibilityClause } from "./normalize";
import type { ParsedText } from "./normalize";

import type {
  SearchableCatalogModel,
  SearchableCatalogRole,
  SearchableCatalogSubcategory,
} from "./schemas";

const roleSynonyms: Record<SearchableCatalogRole, readonly string[]> = {
  cpu: ["processador", "processadores", "cpu", "cpus"],
  motherboard: ["placa", "mae", "placas", "mobo", "motherboard"],
  memory: ["memoria", "memorias", "ram"],
  storage: ["armazenamento"],
  powerSupply: ["fonte", "fontes", "alimentacao", "psu"],
  case: ["gabinete", "gabinetes", "case"],
  graphics: ["placa", "video", "placas", "gpu", "gpus", "vga"],
  cooling: ["refrigeracao"],
};

const subcategorySynonyms: Record<
  SearchableCatalogSubcategory,
  readonly string[]
> = {
  ssd: ["ssd", "ssds"],
  hdd: ["hd", "hds", "hdd", "hdds", "disco", "rigido"],
  "air-cooler": ["cooler", "coolers", "aircooler", "ar"],
  "liquid-cooler": ["cooler", "coolers", "watercooler", "liquida", "aio"],
  fan: ["ventoinha", "ventoinhas", "fan", "fans", "cooler"],
};

export type CategoryRequirement = {
  role: SearchableCatalogRole;
  subcategory?: SearchableCatalogModel["subcategory"];
};

const categoryIndicators: Record<string, CategoryRequirement> = {
  ssd: { role: "storage", subcategory: "ssd" },
  ssds: { role: "storage", subcategory: "ssd" },
  hd: { role: "storage", subcategory: "hdd" },
  hds: { role: "storage", subcategory: "hdd" },
  hdd: { role: "storage", subcategory: "hdd" },
  hdds: { role: "storage", subcategory: "hdd" },
  gpu: { role: "graphics" },
  gpus: { role: "graphics" },
  vga: { role: "graphics" },
  cpu: { role: "cpu" },
  cpus: { role: "cpu" },
  processador: { role: "cpu" },
  processadores: { role: "cpu" },
  psu: { role: "powerSupply" },
  fonte: { role: "powerSupply" },
  fontes: { role: "powerSupply" },
  mobo: { role: "motherboard" },
  motherboard: { role: "motherboard" },
  gabinete: { role: "case" },
  gabinetes: { role: "case" },
  ram: { role: "memory" },
  watercooler: { role: "cooling", subcategory: "liquid-cooler" },
  aio: { role: "cooling", subcategory: "liquid-cooler" },
  aircooler: { role: "cooling", subcategory: "air-cooler" },
  ventoinha: { role: "cooling", subcategory: "fan" },
  ventoinhas: { role: "cooling", subcategory: "fan" },
  fan: { role: "cooling", subcategory: "fan" },
  fans: { role: "cooling", subcategory: "fan" },
};

const lineRoleHints: Record<string, SearchableCatalogRole> = {
  rtx: "graphics",
  gtx: "graphics",
  geforce: "graphics",
  radeon: "graphics",
  rx: "graphics",
  ryzen: "cpu",
  athlon: "cpu",
  celeron: "cpu",
  pentium: "cpu",
  i3: "cpu",
  i5: "cpu",
  i7: "cpu",
  i9: "cpu",
};

export type IndexedCatalogModel = {
  model: SearchableCatalogModel;
  parsedName: ParsedText;
  primaryName: ParsedText;
  parsedAlternatives: readonly ParsedText[];
  categoryTokens: ReadonlySet<string>;
  identityAttributeTokens: ReadonlySet<string>;
  attributeTokens: ReadonlySet<string>;
  capacitiesGb: ReadonlySet<number>;
};

export function extractCategoryRequirements(
  tokens: readonly string[],
): CategoryRequirement[] {
  const requirements: CategoryRequirement[] = [];
  for (const token of tokens) {
    if (!Object.hasOwn(categoryIndicators, token)) continue;
    const match = categoryIndicators[token];
    if (match) requirements.push(match);
  }
  return requirements;
}

export function extractLineRoleHints(
  tokens: readonly string[],
): SearchableCatalogRole[] {
  const roles = new Set<SearchableCatalogRole>();
  for (const token of tokens) {
    if (!Object.hasOwn(lineRoleHints, token)) continue;
    const role = lineRoleHints[token];
    if (role) roles.add(role);
  }
  return [...roles];
}

export function matchesCategoryRequirement(
  model: Pick<SearchableCatalogModel, "role" | "subcategory">,
  requirement: CategoryRequirement,
): boolean {
  if (model.role !== requirement.role) return false;
  if (
    requirement.subcategory !== undefined &&
    model.subcategory !== requirement.subcategory
  ) {
    return false;
  }
  return true;
}

// Só a comparação textual admite a capacidade do nome como alternativa à ficha.
export function memoryCapacities(
  model: SearchableCatalogModel,
  fallback: readonly number[] = [],
) {
  const technical = memorySpecsSchema.parse(model.technical ?? {});
  try {
    const { capacityGb } = memoryComposition(
      { role: "memory", unitsPerKit: model.unitsPerKit, technical },
      1,
    );
    return new Set(capacityGb === undefined ? fallback : [capacityGb]);
  } catch (error) {
    // O total pode exceder o limite seguro mesmo com módulos válidos.
    if (error instanceof ZodError) return new Set<number>();
    throw error;
  }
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

  if (model.role === "graphics" && model.technical) {
    const { videoMemory } = graphicsSpecsSchema.parse(model.technical);
    if ("value" in videoMemory) capacities.add(videoMemory.value);
  }
  if (model.role === "memory" && model.technical) {
    return memoryCapacities(model, parsedName.capacitiesGb);
  }

  if (capacities.size === 0) {
    for (const gb of parsedName.capacitiesGb) capacities.add(gb);
  }

  return capacities;
}

function collectCategoryTokens(
  model: SearchableCatalogModel,
): ReadonlySet<string> {
  const tokens = new Set<string>(roleSynonyms[model.role]);
  if (model.subcategory) {
    for (const token of subcategorySynonyms[model.subcategory] ?? []) {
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

function collectTokensFromFields(rawFields: readonly string[]): Set<string> {
  const tokens = new Set<string>();
  for (const field of rawFields) {
    for (const token of parseSearchText(field).tokens) {
      tokens.add(token);
    }
  }
  return tokens;
}

function collectIdentityAttributeTokens(
  model: SearchableCatalogModel,
): ReadonlySet<string> {
  const rawFields: string[] = [];
  if (model.color) rawFields.push(model.color);
  if (model.brand) rawFields.push(model.brand);
  if (model.hardwareRevision) rawFields.push(model.hardwareRevision);
  return collectTokensFromFields(rawFields);
}

function collectAttributeTokens(
  model: SearchableCatalogModel,
  identityAttributeTokens: ReadonlySet<string>,
): ReadonlySet<string> {
  const rawFields: string[] = [];
  if (model.specifications?.summary) {
    rawFields.push(model.specifications.summary);
  }
  if (model.specifications?.detail) {
    rawFields.push(model.specifications.detail);
  }
  rawFields.push(...extractTechnicalStrings(model.technical));

  const tokens = collectTokensFromFields(rawFields);
  for (const token of identityAttributeTokens) tokens.add(token);
  return tokens;
}

export function indexCatalogModel(
  model: SearchableCatalogModel,
): IndexedCatalogModel {
  const parsedName = parseSearchText(model.name);
  const primaryName = parseSearchText(splitCompatibilityClause(model.name));
  const parsedAlternatives = (model.alternativeNames ?? []).map((name) =>
    parseSearchText(splitCompatibilityClause(name)),
  );
  const identityAttributeTokens = collectIdentityAttributeTokens(model);
  return {
    model,
    parsedName,
    primaryName,
    parsedAlternatives,
    categoryTokens: collectCategoryTokens(model),
    identityAttributeTokens,
    attributeTokens: collectAttributeTokens(model, identityAttributeTokens),
    capacitiesGb: collectModelCapacities(model, primaryName),
  };
}
