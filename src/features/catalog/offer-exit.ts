import { z } from "zod";
import { modelSchema, offerSchema } from "./schemas";
export const detailModelIdSchema = z
  .string()
  .regex(/^[^\\/]+$/)
  .refine((value) => value === value.trim())
  .pipe(modelSchema.shape.id);
export const productChoiceSchema = z.strictObject({
  modelId: detailModelIdSchema,
  offerId: z
    .string()
    .refine((value) => value === value.trim())
    .pipe(offerSchema.shape.id),
});
export const offerChangeSchema = z.enum([
  "price-increased",
  "price-decreased",
  "seller",
  "store",
  "delivery",
  "affiliate",
  "destination",
  "conditions",
  "variant",
]);

const sponsored = "Link de afiliado. Podemos receber comissão.";
const direct = "Sem link de afiliado.";
export const offerDisclosureSchema = z.enum([sponsored, direct]);
export function offerDisclosure(
  affiliate: boolean,
): z.infer<typeof offerDisclosureSchema> {
  return affiliate ? sponsored : direct;
}
