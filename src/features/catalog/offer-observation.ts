import { z } from "zod";
import { offerDestinationSchema, offerSchema, type Offer } from "./schemas";

export const observedConditions = offerSchema.omit({
  active: true,
  sellerSuspended: true,
  destinationBlocked: true,
});
const offerObservationSchema = observedConditions.extend({
  url: offerDestinationSchema,
  observationId: offerSchema.shape.observationId.unwrap(),
  authorized: z.literal(true),
});

export function confirmOfferObservation(
  current: Offer,
  input: unknown,
  now: number,
): Offer {
  const observation = offerObservationSchema.safeParse(input);
  if (!observation.success) return current;

  const confirmed = observedConditions.strip().parse(observation.data);
  const checkedAt = Date.parse(confirmed.checkedAt);
  if (
    confirmed.id !== current.id ||
    confirmed.storeId !== current.storeId ||
    confirmed.modelId !== current.modelId ||
    confirmed.quantity !== current.quantity ||
    confirmed.observationId === current.observationId ||
    checkedAt <= Date.parse(current.checkedAt) ||
    checkedAt > now
  )
    return current;

  return {
    ...confirmed,
    active: current.active,
    sellerSuspended: current.sellerSuspended,
    destinationBlocked: current.destinationBlocked,
  };
}
