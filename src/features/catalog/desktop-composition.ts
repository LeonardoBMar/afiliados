import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { compareId } from "./availability";
import { evaluateComposition, inclusionSchema } from "./composition";
import { desktopConnectivitySchema } from "./desktop-connectivity-schema";
import {
  memoryOccupancy,
  memorySelectionSchema,
} from "./memory-slot-compatibility";
import {
  catalogItemSchema,
  modelSchema,
  modelStatusSchema,
  providedRoles,
  reviewConditionsSchema,
} from "./schemas";
import { technicalSourceSchema, unitQuantity } from "./specifications";
import type { ProductCatalog } from "./products";
import type { Catalog, Model } from "./schemas";

const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;
const singleSlotRoles = new Set<Model["role"]>([
  "cpu",
  "motherboard",
  "powerSupply",
  "case",
  "graphics",
]);

export const desktopSourceSchema = technicalSourceSchema.extend({
  kind: technicalSourceSchema.shape.kind.or(z.literal("seller")),
});

export const desktopCompositionItemSchema = z.strictObject({
  role: modelSchema.shape.role,
  modelId: text,
  hardwareRevision: reviewConditionsSchema.shape.hardwareRevision,
  quantity: positive,
});

export const desktopCompositionGapSchema = z
  .strictObject({
    role: modelSchema.shape.role,
    kind: z.enum(["unknown", "variable"]),
    summary: text.optional(),
    source: desktopSourceSchema.optional(),
  })
  .refine((gap) => (gap.summary === undefined) === (gap.source === undefined), {
    message: "Informe o resumo declarado e sua origem juntos",
    path: ["source"],
  });

export const desktopCompositionSchema = z
  .strictObject({
    kind: z.enum(["exact", "partial", "variable"]),
    items: z
      .array(desktopCompositionItemSchema)
      .refine(
        (items) => hasUniqueValues(items.map((item) => item.modelId)),
        "Modelo duplicado na composição",
      ),
    gaps: z
      .array(desktopCompositionGapSchema)
      .refine(
        (gaps) => hasUniqueValues(gaps.map((gap) => gap.role)),
        "Lacuna duplicada para o mesmo papel",
      )
      .default([]),
  })
  .superRefine(validateCompositionShape);

export const desktopRevisionSchema = z.strictObject({
  desktopId: text,
  revision: positive,
  status: modelStatusSchema,
  composition: desktopCompositionSchema,
  connectivity: desktopConnectivitySchema,
  inclusions: inclusionSchema.optional(),
  source: desktopSourceSchema.optional(),
});

export type DesktopSource = z.infer<typeof desktopSourceSchema>;
export type DesktopCompositionItem = z.infer<
  typeof desktopCompositionItemSchema
>;
export type DesktopCompositionGap = z.infer<typeof desktopCompositionGapSchema>;
export type DesktopComposition = z.infer<typeof desktopCompositionSchema>;
export type DesktopRevision = z.infer<typeof desktopRevisionSchema>;

export type DesktopModel = Extract<
  ProductCatalog["models"][number],
  { kind: string }
> & { kind: "desktop"; category: "computador" };

type CatalogModel = ProductCatalog["models"][number];
type ComponentModel = Catalog["models"][number];
type Path = (string | number)[];

function addIssue(ctx: z.RefinementCtx, path: Path, message: string) {
  ctx.addIssue({ code: "custom", path, message });
}

export function isDesktopModel(
  model: CatalogModel | undefined,
): model is DesktopModel {
  return (
    model !== undefined &&
    "kind" in model &&
    model.kind === "desktop" &&
    model.category === "computador"
  );
}

function validateCompositionShape(
  { kind, items, gaps }: DesktopComposition,
  ctx: z.RefinementCtx,
) {
  if (kind === "exact" && (gaps.length > 0 || items.length === 0)) {
    addIssue(
      ctx,
      ["kind"],
      "Composição exata exige peças conhecidas sem lacunas",
    );
  }
  if (
    kind === "partial" &&
    (gaps.length === 0 || gaps.some((gap) => gap.kind === "variable"))
  ) {
    addIssue(
      ctx,
      ["kind"],
      "Composição parcial exige ao menos uma lacuna desconhecida sem itens variáveis",
    );
  }
  if (kind === "variable" && !gaps.some((gap) => gap.kind === "variable")) {
    addIssue(
      ctx,
      ["kind"],
      "Composição variável exige ao menos um item variável",
    );
  }
  validateSingleRoleCounts(items, gaps, ctx);
}

function validateSingleRoleCounts(
  items: DesktopCompositionItem[],
  gaps: DesktopCompositionGap[],
  ctx: z.RefinementCtx,
) {
  const seen = new Set<Model["role"]>();
  const gapRoles = new Set(gaps.map((gap) => gap.role));
  items.forEach((item, index) => {
    if (!singleSlotRoles.has(item.role)) return;
    if (item.quantity !== 1) {
      addIssue(
        ctx,
        ["items", index, "quantity"],
        "Papel único aceita apenas quantidade 1",
      );
    }
    if (seen.has(item.role)) {
      addIssue(
        ctx,
        ["items", index, "role"],
        "Papel único duplicado na composição",
      );
    }
    seen.add(item.role);
    if (gapRoles.has(item.role)) {
      addIssue(
        ctx,
        ["items", index, "role"],
        "Papel único não pode constar como peça e lacuna",
      );
    }
  });
}

function physicalItemUnits(
  item: DesktopCompositionItem,
  model: ComponentModel,
  itemPath: Path,
  ctx: z.RefinementCtx,
) {
  if (!positive.safeParse(item.quantity).success) return undefined;
  try {
    return unitQuantity(item.quantity, model.unitsPerKit);
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    addIssue(
      ctx,
      [...itemPath, "quantity"],
      "Quantidade física fora do intervalo seguro",
    );
    return undefined;
  }
}

function validateCatalogItem(
  model: CatalogModel | undefined,
  item: DesktopCompositionItem,
  itemPath: Path,
  ctx: z.RefinementCtx,
) {
  if (!model) {
    addIssue(
      ctx,
      [...itemPath, "modelId"],
      "Componente inexistente no catálogo",
    );
    return undefined;
  }
  if (!("role" in model) || model.role !== item.role) {
    addIssue(
      ctx,
      [...itemPath, "role"],
      "Modelo não corresponde ao papel declarado",
    );
    return undefined;
  }
  const units = physicalItemUnits(item, model, itemPath, ctx);
  if (units !== undefined && singleSlotRoles.has(model.role) && units !== 1) {
    addIssue(
      ctx,
      [...itemPath, "quantity"],
      "Papel único não aceita kit com mais de uma unidade física",
    );
  }
  return { model, units };
}

function validateCatalogItems(
  models: ReadonlyMap<string, CatalogModel>,
  composition: DesktopComposition,
  ctx: z.RefinementCtx,
) {
  const hasCoolingGap = composition.gaps.some((gap) => gap.role === "cooling");
  const resolved: ComponentModel[] = [];
  const memory: z.input<typeof memorySelectionSchema>["memory"] = [];
  let cpuCoolers = 0;
  composition.items.forEach((item, index) => {
    const itemPath = ["composition", "items", index];
    const checked = validateCatalogItem(
      models.get(item.modelId),
      item,
      itemPath,
      ctx,
    );
    if (!checked) return;
    resolved.push(checked.model);
    if (checked.model.role === "memory")
      memory.push({ model: checked.model, quantity: item.quantity });
    if (
      checked.units === undefined ||
      checked.model.role !== "cooling" ||
      checked.model.subcategory === "fan"
    )
      return;
    cpuCoolers += checked.units;
    if (hasCoolingGap) {
      addIssue(
        ctx,
        [...itemPath, "role"],
        "Refrigeração da CPU não pode constar como peça e lacuna",
      );
    } else if (cpuCoolers > 1) {
      addIssue(
        ctx,
        [...itemPath, "quantity"],
        "Refrigeração da CPU aceita um único cooler",
      );
    }
  });
  return { resolved, memory };
}

function assessDesktopComposition(
  resolved: ComponentModel[],
  revision: DesktopRevision,
  ctx: z.RefinementCtx,
) {
  const { inclusions } = revision;
  const gapRoles = new Set(revision.composition.gaps.map((gap) => gap.role));
  const assessment = evaluateComposition(resolved, inclusions);
  const declared = resolved.flatMap(providedRoles);
  if (
    assessment.missing.some(
      (role) => !gapRoles.has(role) && !declared.includes(role),
    )
  ) {
    addIssue(
      ctx,
      ["composition"],
      "Função essencial sem modelo, inclusão ou lacuna declarada",
    );
  }
  if (
    inclusions?.graphics &&
    (gapRoles.has("graphics") || !assessment.integratedGraphics)
  ) {
    addIssue(
      ctx,
      ["inclusions", "graphics"],
      "Inclusão de vídeo incompatível com a composição declarada",
    );
  }
  if (
    inclusions?.cooling &&
    (gapRoles.has("cooling") || !assessment.includedCooling)
  ) {
    addIssue(
      ctx,
      ["inclusions", "cooling"],
      "Inclusão de cooler incompatível com a CPU ou composição",
    );
  }
  return assessment;
}

function resolveDesktopRevision(
  models: ReadonlyMap<string, CatalogModel>,
  revision: DesktopRevision,
  ctx: z.RefinementCtx,
) {
  if (!isDesktopModel(models.get(revision.desktopId))) {
    addIssue(ctx, ["desktopId"], "PC montado inexistente no catálogo");
  }
  const { resolved, memory } = validateCatalogItems(
    models,
    revision.composition,
    ctx,
  );
  revision.composition.items.sort((a, b) => compareId(a.modelId, b.modelId));
  revision.composition.gaps.sort((a, b) => compareId(a.role, b.role));
  memory.sort((a, b) => compareId(a.model.id, b.model.id));
  const assessment = assessDesktopComposition(resolved, revision, ctx);
  const motherboard = resolved.find((model) => model.role === "motherboard");
  const selection = memorySelectionSchema.safeParse({ motherboard, memory });
  if (!selection.success) {
    addIssue(ctx, ["composition", "items"], "Seleção de memória inválida");
    return z.NEVER;
  }
  try {
    return {
      revision,
      cpu: resolved.find((model) => model.role === "cpu"),
      composition: assessment,
      selection: selection.data,
      occupancy: memoryOccupancy(selection.data.memory),
    };
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    addIssue(
      ctx,
      ["composition", "items"],
      "Quantidade de módulos ou capacidade fora do intervalo seguro",
    );
    return z.NEVER;
  }
}

export function desktopRevisionContextSchema(catalog: ProductCatalog) {
  const models = new Map(catalog.models.map((model) => [model.id, model]));
  return desktopRevisionSchema.transform((revision, ctx) =>
    resolveDesktopRevision(models, revision, ctx),
  );
}

function revisionValidator(catalog: ProductCatalog) {
  return desktopRevisionContextSchema(catalog).transform(
    ({ revision }) => revision,
  );
}

export function validateDesktopRevision(
  catalog: ProductCatalog,
  input: unknown,
) {
  return revisionValidator(catalog).safeParse(input);
}

export function revisionKey({
  desktopId,
  revision,
}: Pick<DesktopRevision, "desktopId" | "revision">) {
  return JSON.stringify([desktopId, revision]);
}

export function validateDesktopRevisions(
  catalog: ProductCatalog,
  input: unknown,
) {
  return z
    .array(revisionValidator(catalog))
    .superRefine((revisions, ctx) => {
      const seen = new Set<string>();
      const published = new Set<string>();
      revisions.forEach((revision, index) => {
        const key = revisionKey(revision);
        if (seen.has(key)) {
          addIssue(
            ctx,
            [index, "revision"],
            "Revisão duplicada para o mesmo PC montado",
          );
        }
        seen.add(key);
        if (revision.status !== "published") return;
        if (published.has(revision.desktopId)) {
          addIssue(
            ctx,
            [index, "status"],
            "Mais de uma revisão publicada para o mesmo PC montado",
          );
        }
        published.add(revision.desktopId);
      });
    })
    .safeParse(input);
}
