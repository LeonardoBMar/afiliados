import { z } from "zod";
import { centsSchema, modelSchema, offerSchema } from "./schemas";
import type { Offer } from "./schemas";
export const benefitSchema = z.enum(["cupom", "minima-30", "minima-90"]);
export const presentedBenefits = {
  benefits: z.array(benefitSchema).optional(),
  coverage: z.string().optional(),
};
const instant = z.iso.datetime({ offset: true });
export const evidenceSchema = z.strictObject({
  modelId: modelSchema.shape.id,
  quantity: z.int().positive(),
  payment: z.enum(["pix", "card"]),
  coupon: z
    .strictObject({
      offerId: offerSchema.shape.id,
      verifiedAt: instant,
      expiresAt: instant,
    })
    .optional(),
  history: z
    .strictObject({
      authorized: z.boolean(),
      coverage: z.string().trim().min(1).max(120),
      daily: z
        .array(
          z.strictObject({ date: z.iso.date(), minimumCents: centsSchema }),
        )
        .max(90),
    })
    .optional(),
});
export type Evidence = z.infer<typeof evidenceSchema>;
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function minimumPeriods(
  history: Evidence["history"],
  price: number,
  now: number,
) {
  if (!history?.authorized) return [];
  const daily = new Map(
    history.daily.map((row) => [row.date, row.minimumCents]),
  );
  if (daily.size !== history.daily.length) return [];
  const today = Date.parse(calendar.format(now));
  let minimum = Infinity;
  const periods = new Array<"minima-30" | "minima-90">();
  for (let offset = 1; offset <= 90; offset++) {
    const date = new Date(today - offset * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const value = daily.get(date);
    if (value === undefined || value < price) break;
    minimum = Math.min(minimum, value);
    if (minimum !== price) continue;
    if (offset === 30) periods.push("minima-30");
    if (offset === 90) periods.push("minima-90");
  }
  return periods;
}
export function verifiedBenefits(
  evidence: Evidence[] | undefined,
  offer: Offer,
  now: number,
) {
  const proofs = evidence?.filter(
    (row) =>
      row.modelId === offer.modelId &&
      row.quantity === offer.quantity &&
      row.payment === "pix",
  );
  if (!proofs?.length) return {};
  const histories = proofs.flatMap((row) => (row.history ? [row.history] : []));
  const history = histories.length === 1 ? histories[0] : undefined;
  const benefits = new Array<z.infer<typeof benefitSchema>>();
  if (proofs.some(({ coupon }) => hasCoupon(coupon, offer.id, now)))
    benefits.push("cupom");
  const periods = minimumPeriods(history, offer.pixCents, now);
  benefits.push(...periods);
  if (!benefits.length) return {};
  return { benefits, coverage: periods.length ? history?.coverage : undefined };
}

function hasCoupon(coupon: Evidence["coupon"], id: string, now: number) {
  return (
    coupon?.offerId === id &&
    Date.parse(coupon.verifiedAt) <= now &&
    now < Date.parse(coupon.expiresAt)
  );
}
