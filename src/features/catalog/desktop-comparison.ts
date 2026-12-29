import { z } from "zod";
import { fullCategoryLabels } from "./category-labels";
import { assemblyLabels, systemLabel } from "./desktop-labels";
import { centsSchema, offerSchema } from "./schemas";
import type {
  DesktopAssembly,
  ResolvedDesktopOfferCondition,
} from "./desktop-offer-conditions";

const comparisonOfferSchema = z.strictObject({
  id: offerSchema.shape.id,
  pixCents: centsSchema,
  seller: z.string().min(1),
  delivery: z.string().optional(),
  system: z.string().optional(),
  warranty: z.string().optional(),
});

export const desktopComparisonSchema = z.strictObject({
  revision: z.int().positive(),
  composition: z.string().min(1),
  connectivity: z.strictObject({
    wifi: z.string(),
    bluetooth: z.string(),
    ethernet: z.string(),
    ports: z.string(),
  }),
  offers: z.array(comparisonOfferSchema),
});

export function comparisonOffer(
  { offer, condition }: ResolvedDesktopOfferCondition,
  seller: string,
): z.infer<typeof comparisonOfferSchema> {
  const { assembly, operatingSystem, source, warranty } = condition;
  return {
    id: offer.id,
    pixCents: offer.pixCents,
    seller,
    delivery: source ? deliveryLabel(assembly) : undefined,
    system:
      source && operatingSystem.installed !== "unknown"
        ? systemLabel(operatingSystem)
        : undefined,
    warranty: source ? warranty : undefined,
  };
}

export function deliveryLabel(assembly: DesktopAssembly) {
  const label = assemblyLabels[assembly.status];
  if (assembly.status !== "partial-assembly") return label;
  const pending = assembly.pendingInstallations.map(
    (role) => fullCategoryLabels[role],
  );
  return [label, `Instalar: ${pending.join(", ")}`, assembly.notes]
    .filter(Boolean)
    .join(" · ");
}
