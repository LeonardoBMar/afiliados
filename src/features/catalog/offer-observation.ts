import { z } from "zod";
import { offerDestinationSchema, offerSchema, type Offer } from "./schemas";

export const observedConditions = offerSchema.omit({
  previousObservationIds: true,
  active: true,
  sellerSuspended: true,
  destinationBlocked: true,
});
const offerObservationSchema = observedConditions.extend({
  url: offerDestinationSchema,
  observationId: offerSchema.shape.observationId.unwrap(),
  origin: offerSchema.shape.origin.unwrap(),
  confirmedBy: offerSchema.shape.confirmedBy.unwrap(),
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
    (current.previousObservationIds ?? []).some(
      (id) => id === confirmed.observationId,
    ) ||
    checkedAt <= Date.parse(current.checkedAt) ||
    checkedAt > now
  )
    return current;

  return {
    ...confirmed,
    previousObservationIds: current.observationId
      ? [...(current.previousObservationIds ?? []), current.observationId]
      : current.previousObservationIds,
    active: current.active,
    sellerSuspended: current.sellerSuspended,
    destinationBlocked: current.destinationBlocked,
  };
}
