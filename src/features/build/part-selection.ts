import { z } from "zod";
import {
  catalogItemSchema,
  coolingTypeSchema,
  modelSchema,
  offerSchema,
} from "@/features/catalog/schemas";
import { createBuildEditor } from "./operations";
import { buildPosition } from "./position";
import type { Context } from "./coordination";
import type { BuildImpact } from "./operations";
import type { Build } from "./schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";

export const partChoiceSchema = catalogItemSchema
  .omit({ modelId: true })
  .extend({
    role: modelSchema.shape.role.or(
      z.enum(["monitor", "peripheral", "accessory", "fan"]),
    ),
    subcategory: coolingTypeSchema.optional(),
    id: catalogItemSchema.shape.modelId,
    target: catalogItemSchema.shape.modelId.optional(),
    offerId: offerSchema.shape.id.optional(),
  });
export type Choice = z.infer<typeof partChoiceSchema>;

export type Assess = (reference: Build, id: string) => PartAssessment;
export function simulatedAssessment(
  build: Build,
  id: string,
  reference: Build["items"] = [],
): PartAssessment {
  function paired(cpu: string) {
    if (id !== "motherboard" && id !== cpu) return false;
    const other = id === "motherboard" ? cpu : "motherboard";
    return build.items.some((row) => row.modelId === other);
  }
  if (paired("cpu-b"))
    return {
      status: "conflict",
      evidence: "Cenário simulado de conflito · CPU AM5 e placa-mãe B AM4.",
    };
  if (paired("cpu-5600"))
    return {
      status: "attention",
      evidence: "Cenário simulado · confirme a versão da BIOS da placa-mãe B.",
    };
  const tower = build.items.filter((row) => row.kind === "component");
  const complete =
    reference.length > 0 &&
    tower.length === reference.length &&
    reference.every((part) =>
      tower.some(
        (row) => row.modelId === part.modelId && row.quantity === part.quantity,
      ),
    );
  if (complete && ["gpu-4060", "cpu"].includes(id))
    return {
      status: "compatible",
      evidence:
        "Parecer simulado integral da Torre A com este modelo · revisão 1.",
    };
  return {
    status: "unknown",
    evidence: "Sem avaliação completa para este conjunto.",
  };
}

export function assessmentImpact(assessment: PartAssessment): BuildImpact {
  if (assessment.status === "conflict")
    return { compatibility: "conflict", conflicts: [assessment.evidence] };
  return {
    compatibility:
      assessment.status === "compatible" ? "compatible" : "unknown",
  };
}
export function planSelection(
  build: Build,
  choice: Choice,
  lookup: Context["modelFor"],
  {
    assessment,
    clock,
    temporary = false,
  }: {
    assessment: PartAssessment;
    clock: Context["clock"];
    temporary?: boolean;
  },
) {
  const { role, id, quantity, target, offerId, subcategory } =
    partChoiceSchema.parse(choice);
  const kind = choiceKind(role);
  const position = buildPosition(
    kind,
    role === "fan" ? "cooling" : role,
    subcategory,
  );
  const edit = createBuildEditor({
    clock,
    modelFor(model) {
      return model === id ? position : lookup(model);
    },
    assess() {
      return assessmentImpact(assessment);
    },
  });
  const item = {
    kind,
    mode: "buy",
    modelId: id,
    quantity,
    offerId,
  } as const;
  if (target === id)
    return edit(build, { type: "quantity", modelId: id, quantity }, true);
  if (target)
    return edit(build, { type: "replace", modelId: target, item }, true);
  return edit(build, { type: "add", item }, temporary);
}
function choiceKind(role: Choice["role"]) {
  if (role === "peripheral" || role === "monitor") return "peripheral";
  if (role === "accessory") return "accessory";
  return "component";
}
