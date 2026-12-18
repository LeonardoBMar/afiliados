import { z } from "zod";
import { hasUniqueValues } from "./catalog-integrity";

const text = z.string().trim().min(1);
export const sellerIdSchema = text.brand<"SellerId">();
export const storeIdSchema = text.brand<"StoreId">();
const seller = z.strictObject({
  id: sellerIdSchema,
  isPlatform: z.boolean().optional(),
  name: text,
  status: z.enum([
    "in-review",
    "approved",
    "restricted",
    "suspended",
    "archived",
  ]),
});

export const storeSchema = z.strictObject({
  id: storeIdSchema,
  name: text,
  sellers: z
    .array(seller)
    .refine(
      (rows) => hasUniqueValues(rows.map((row) => row.id)),
      "Vendedor duplicado na plataforma",
    ),
});

export type Seller = z.infer<typeof seller>;
type Listing = { storeId: Store["id"]; sellerId: Seller["id"] };
type Store = z.infer<typeof storeSchema>;

export function sellerDirectory(stores: Store[]) {
  const platforms = new Map(
    stores.map((store) => [
      store.id,
      new Map(store.sellers.map((row) => [row.id, row])),
    ]),
  );
  return ({ storeId, sellerId }: Listing) =>
    platforms.get(storeId)?.get(sellerId);
}

export function validateSellers(
  data: { stores: Store[]; offers: Listing[] },
  ctx: z.RefinementCtx,
) {
  const find = sellerDirectory(data.stores);
  data.offers.forEach((offer, index) => {
    if (!find(offer))
      ctx.addIssue({
        code: "custom",
        path: ["offers", index, "sellerId"],
        message: "Vendedor inexistente na plataforma",
      });
  });
}
