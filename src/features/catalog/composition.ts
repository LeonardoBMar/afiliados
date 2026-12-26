import { z } from "zod";
import { coversRequiredRoles, modelSchema, providedRoles } from "./schemas";
import { technicalSourceSchema } from "./specifications";
import type { Catalog } from "./schemas";

const modelIdentitySchema = z.strictObject({
  id: modelSchema.shape.id,
  hardwareRevision: modelSchema.shape.id.optional(),
});

export const inclusionSchema = z.strictObject({
  graphics: z
    .strictObject({
      cpu: modelIdentitySchema,
      motherboard: modelIdentitySchema,
      usable: z.literal(true),
      source: technicalSourceSchema,
    })
    .optional(),
  cooling: z
    .strictObject({
      cpu: modelIdentitySchema,
      adequate: z.literal(true),
      source: technicalSourceSchema,
    })
    .optional(),
});

type Inclusions = z.infer<typeof inclusionSchema>;
type Identity = z.infer<typeof modelIdentitySchema>;
type Processor = Extract<Catalog["models"][number], { role: "cpu" }>;

export function evaluateComposition(
  models: Catalog["models"],
  inclusions?: Inclusions,
) {
  const roles = models.flatMap((model) =>
    providedRoles({ ...model, included: [] }),
  );
  const cpu = models.find((model) => model.role === "cpu");
  const motherboard = models.find((model) => model.role === "motherboard");
  const graphics = inclusions?.graphics;
  const graphicsEvidence =
    graphics &&
    !roles.includes("graphics") &&
    matchesIdentity(cpu, graphics.cpu) &&
    matchesIdentity(motherboard, graphics.motherboard)
      ? graphics
      : undefined;
  const coolingEvidence = roles.includes("cooling")
    ? undefined
    : applicableCooling(cpu, inclusions?.cooling);

  if (graphicsEvidence) roles.push("graphics");
  if (coolingEvidence) roles.push("cooling");

  return {
    complete: coversRequiredRoles(roles),
    missing: modelSchema.shape.role.options.filter(
      (role) => !roles.includes(role),
    ),
    integratedGraphics: graphicsEvidence !== undefined,
    includedCooling: coolingEvidence !== undefined,
    graphicsEvidence,
    coolingEvidence,
  };
}

function matchesIdentity(model: Identity | undefined, evidence: Identity) {
  return (
    model?.id === evidence.id &&
    model.hardwareRevision === evidence.hardwareRevision
  );
}

function applicableCooling(
  cpu: Processor | undefined,
  evidence: Inclusions["cooling"],
) {
  const cooler = cpu?.technical.cooler;
  if (
    evidence &&
    cooler?.state === "present" &&
    cpu?.included.includes("cooling") &&
    matchesIdentity(cpu, evidence.cpu)
  ) {
    return { ...evidence, inclusionSource: cooler.source };
  }
}
