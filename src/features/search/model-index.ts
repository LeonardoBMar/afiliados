import {
  parseSearchText,
  splitCompatibilityClause,
  type ParsedText,
} from "./normalize";
import type {
  SearchableCatalogModel,
  SearchableCatalogRole,
  SearchableCatalogSubcategory,
} from "./schemas";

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

const SUBCATEGORY_SYNONYMS: Record<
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

const CATEGORY_INDICATORS: Record<string, CategoryRequirement> = {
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

const LINE_ROLE_HINTS: Record<string, SearchableCatalogRole> = {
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
  primaryNameTokens: ReadonlySet<string>;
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
    const match = CATEGORY_INDICATORS[token];
    if (match) requirements.push(match);
  }
  return requirements;
}

export function extractLineRoleHints(
  tokens: readonly string[],
): SearchableCatalogRole[] {
  const roles = new Set<SearchableCatalogRole>();
  for (const token of tokens) {
    const role = LINE_ROLE_HINTS[token];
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
  const primaryNameTokens = new Set(
    parseSearchText(splitCompatibilityClause(model.name)).tokens,
  );
  const parsedAlternatives = (model.alternativeNames ?? []).map(
    parseSearchText,
  );
  const identityAttributeTokens = collectIdentityAttributeTokens(model);
  return {
    model,
    parsedName,
    primaryNameTokens,
    parsedAlternatives,
    categoryTokens: collectCategoryTokens(model),
    identityAttributeTokens,
    attributeTokens: collectAttributeTokens(model, identityAttributeTokens),
    capacitiesGb: collectModelCapacities(model, parsedName),
  };
}
