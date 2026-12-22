import { z } from "zod";
import { offerDestinationSchema, offerSchema } from "./schemas";
import type { Offer } from "./schemas";

export const observedConditionsSchema = offerSchema.omit({
  previousObservationIds: true,
  active: true,
  sellerSuspended: true,
  destinationBlocked: true,
});
const offerObservationSchema = observedConditionsSchema.extend({
  url: offerDestinationSchema,
  observationId: offerSchema.shape.observationId.unwrap(),
  origin: offerSchema.shape.origin.unwrap(),
  confirmedBy: offerSchema.shape.confirmedBy.unwrap(),
  authorized: z.literal(true),
});

const offerIdentity = [
  "id",
  "storeId",
  "sellerId",
  "modelId",
  "quantity",
] as const;

export function confirmOfferObservation(
  current: Offer,
  input: unknown,
  now: number,
): Offer {
  const observation = offerObservationSchema.safeParse(input);
  if (!observation.success) return current;

  const confirmed = observation.data;
  const checkedAt = Date.parse(confirmed.checkedAt);
  if (
    offerIdentity.some((field) => confirmed[field] !== current[field]) ||
    confirmed.observationId === current.observationId ||
    current.previousObservationIds?.includes(confirmed.observationId) ||
    checkedAt <= Date.parse(current.checkedAt) ||
    checkedAt > now
  )
    return current;

  return {
    ...observedConditionsSchema.strip().parse(confirmed),
    previousObservationIds: current.observationId
      ? [...(current.previousObservationIds ?? []), current.observationId]
      : current.previousObservationIds,
    active: current.active,
    sellerSuspended: current.sellerSuspended,
    destinationBlocked: current.destinationBlocked,
  };
}
