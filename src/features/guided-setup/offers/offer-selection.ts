import type { GuidedConsultationResult } from "../schemas";

export type GuidedPart = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"]["items"][number];

export type GuidedOffer = GuidedPart["offers"][number];
export type OfferChoices = ReadonlyMap<string, GuidedOffer>;
export type OfferConfirmation = "pending" | "confirmed" | undefined;

export function selectedOffer(
  part: GuidedPart,
  choices: OfferChoices,
): GuidedOffer {
  return choices.get(part.id) ?? part.offers[0];
}

export function totalOfChoices(
  items: readonly GuidedPart[],
  choices: OfferChoices,
): number {
  return items.reduce(
    (total, part) => total + selectedOffer(part, choices).pixCents,
    0,
  );
}

export function chooseOffer(
  items: readonly GuidedPart[],
  {
    choices,
    confirmation,
  }: { choices: OfferChoices; confirmation?: OfferConfirmation },
  part: GuidedPart,
  offer: GuidedOffer,
): { choices: OfferChoices; confirmation: OfferConfirmation } | null {
  const current = selectedOffer(part, choices);
  if (current.id === offer.id) return { choices, confirmation };

  const nextChoices = new Map(choices).set(part.id, offer);
  const nextTotal = totalOfChoices(items, nextChoices);
  if (!Number.isSafeInteger(nextTotal)) return null;

  if (offer.pixCents > current.pixCents) {
    return { choices: nextChoices, confirmation: "pending" };
  }

  const minimum = items.reduce((total, item) => total + item.subtotalCents, 0);
  return {
    choices: nextChoices,
    confirmation: nextTotal === minimum ? undefined : confirmation,
  };
}

export function cheapestChoices(
  items: readonly GuidedPart[],
  choices: OfferChoices,
): OfferChoices {
  const cheapest = new Map<string, GuidedOffer>();
  for (const part of items) {
    const choice = choices.get(part.id);
    if (choice?.pixCents === part.subtotalCents) cheapest.set(part.id, choice);
  }
  return cheapest;
}
