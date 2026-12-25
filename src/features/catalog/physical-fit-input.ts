import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { coolingTypeSchema, modelSchema } from "./schemas";
import {
  caseSpecsSchema,
  coolingSpecsSchema,
  graphicsSpecsSchema,
  memorySpecsSchema,
  motherboardSpecsSchema,
  powerSupplySpecsSchema,
  processorSpecsSchema,
} from "./specifications";

const identity = z.object({ id: modelSchema.shape.id });
const part = z.discriminatedUnion("role", [
  identity.extend({
    role: z.literal("cpu"),
    technical: processorSpecsSchema.optional(),
  }),
  identity.extend({
    role: z.literal("memory"),
    technical: memorySpecsSchema.optional(),
  }),
  identity.extend({
    role: z.literal("cooling"),
    subcategory: coolingTypeSchema.exclude(["fan"]),
    technical: coolingSpecsSchema.partial().optional(),
  }),
  identity.extend({
    role: z.literal("case"),
    technical: caseSpecsSchema.partial().optional(),
  }),
  identity.extend({
    role: z.literal("motherboard"),
    technical: motherboardSpecsSchema.partial().optional(),
  }),
  identity.extend({
    role: z.literal("powerSupply"),
    technical: powerSupplySpecsSchema.partial().optional(),
  }),
  identity.extend({
    role: z.literal("graphics"),
    technical: graphicsSpecsSchema.partial().optional(),
  }),
]);
export const physicalSelectionSchema = z.strictObject({
  fans: z
    .array(
      z.strictObject({
        model: identity.extend({
          role: z.literal("cooling"),
          subcategory: z.literal("fan"),
          technical: coolingSpecsSchema.partial().optional(),
        }),
        position: modelSchema.shape.id,
        origin: z.enum(["included", "additional"]),
        connection: z.enum(["board", "controller"]),
      }),
    )
    .refine((items) =>
      hasUniqueValues(items.map((item) => item.position.toUpperCase())),
    )
    .default([]),
  position: modelSchema.shape.id.optional(),
  parts: z
    .array(part)
    .refine(
      (parts) =>
        hasUniqueValues(parts.map((item) => item.id)) &&
        hasUniqueValues(
          parts
            .filter((item) => item.role !== "memory")
            .map((item) => item.role),
        ),
      "Modelo ou posição duplicada",
    ),
});
export type Parts = z.infer<typeof physicalSelectionSchema>["parts"];
export type Fans = z.infer<typeof physicalSelectionSchema>["fans"];
export type Component<R extends Parts[number]["role"]> = Extract<
  Parts[number],
  { role: R }
>;
