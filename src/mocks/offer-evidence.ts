import { catalogClock } from "./catalog-clock";
import type { Offer } from "@/features/catalog/schemas";
export function graphicsEvidence(offers: Offer[], minimumCents = 189_900) {
  const modelId = "gpu-4060";
  const base = { modelId, quantity: 1, payment: "pix" };
  const proofs = offers
    .filter((o) => o.modelId === modelId)
    .map((o) => ({
      ...base,
      coupon: {
        offerId: o.id,
        verifiedAt: "2026-12-13T14:00:00Z",
        expiresAt: "2026-12-13T16:00:00Z",
      },
    }));
  const history = {
    ...base,
    history: {
      authorized: true,
      coverage: "Lojas monitoradas",
      daily: Array.from({ length: 30 }, (_, i) => ({
        date: new Date(catalogClock().getTime() - (i + 1) * 86_400_000)
          .toISOString()
          .slice(0, 10),
        minimumCents,
      })),
    },
  };
  const evidence = [...proofs, history];
  return { modelId, proofs, evidence };
}
