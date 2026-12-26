import { z } from "zod";
import { modelSchema } from "./schemas";
const scenarioMapSchema = z.object({
  beneficios: z.literal("benefits"),
  falha: z.literal("failure"),
  "sem-estoque": z.literal("out-of-stock"),
  "sem-imagem": z.literal("missing-image"),
  vencida: z.literal("expired"),
  marketplace: z.literal("marketplace"),
});
const changeSchema = z.enum([
  "preco",
  "vendedor",
  "destino",
  "afiliacao",
  "variante",
  "estoque",
]);
export const detailScenarioSchema = z
  .union([
    scenarioMapSchema.keyof(),
    z.templateLiteral([z.enum(["troca-", "atual-"]), changeSchema]),
  ])
  .optional();
export const buildDetailSchema = z
  .strictObject({
    modelId: modelSchema.shape.id,
    scenario: detailScenarioSchema,
  })
  .optional();
export type BuildDetail = z.infer<typeof buildDetailSchema>;
export function sourceScenario(key: z.infer<typeof detailScenarioSchema>) {
  if (!key) return;
  const base = scenarioMapSchema.keyof().safeParse(key);
  if (base.success) return scenarioMapSchema.shape[base.data].value;
  if (key.startsWith("atual-")) return changeSchema.parse(key.slice(6));
}
export function reviewedScenario(scenario?: string) {
  return scenario?.replace(/^troca-/, "atual-");
}
