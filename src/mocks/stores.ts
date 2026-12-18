import type { Offer } from "../features/catalog/schemas";
import { sellerIdSchema, storeIdSchema } from "../features/catalog/sellers";
export const directId = sellerIdSchema.parse("direct");
export const partnerId = sellerIdSchema.parse("partner");

export function directStore(id: string, name: string) {
  return {
    id: storeIdSchema.parse(id),
    name,
    sellers: [
      { id: directId, name, status: "approved" as const, isPlatform: true },
    ],
  };
}

export function marketplace(id: string, name: string, partner: string) {
  const store = directStore(id, name);
  store.sellers.push({
    id: partnerId,
    name: partner,
    status: "approved",
    isPlatform: false,
  });
  return store;
}

export function offer(
  modelId: string,
  quantity: number,
  pixCents: number,
): Offer {
  return {
    id: "oferta-" + modelId,
    modelId,
    quantity,
    pixCents,
    storeId: storeIdSchema.parse("loja-a"),
    sellerId: directId,
    fulfilledBy: "seller",
    url: "https://loja-a.example/" + modelId,
    affiliate: false,
    active: true,
    inStock: true,
    conditional: false,
    checkedAt: "2026-12-13T14:00:00Z",
  };
}
