import { z } from "zod";
import { modelSchema } from "./schemas";
const scenarios = z.object({
  beneficios: z.literal("benefits"),
  falha: z.literal("failure"),
  "sem-estoque": z.literal("out-of-stock"),
  "sem-imagem": z.literal("missing-image"),
  vencida: z.literal("expired"),
  marketplace: z.literal("marketplace"),
});
const changes = z.enum([
  "preco",
  "vendedor",
  "destino",
  "afiliacao",
  "variante",
  "estoque",
]);
export const detailScenarioSchema = z
  .union([
    scenarios.keyof(),
    z.templateLiteral([z.enum(["troca-", "atual-"]), changes]),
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
  const base = scenarios.keyof().safeParse(key);
  if (base.success) return scenarios.shape[base.data].value;
  if (key.startsWith("atual-")) return changes.parse(key.slice(6));
}
