import { z } from "zod";
export const offerChange = z.enum([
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
