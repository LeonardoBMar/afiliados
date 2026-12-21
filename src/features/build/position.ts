import { coolingTypeSchema, modelSchema } from "@/features/catalog/schemas";
import type { Context } from "./coordination";
import type { BuildItem } from "./schemas";
export function buildPosition(
  kind: BuildItem["kind"],
  category?: string,
  variant?: string,
): ReturnType<Context["modelFor"]> {
  if (kind !== "component") return { kind };
  const role = modelSchema.shape.role.safeParse(category).data;
  if (!role) return;
  if (role !== "cooling") return { role };
  const subcategory = coolingTypeSchema.safeParse(variant).data;
  if (subcategory) return { role, subcategory };
}
