import type { GuidedSavedSelection } from "./guided-session";
import {
  totalOfChoices,
  type OfferChoices,
  type GuidedOffer,
} from "./offer-selection";
import { type GuidedReconfirmationInput } from "./reconfirmation-schemas";
import { type GuidedDemoRead } from "./schemas";
import {
  reasons,
  type Configuration,
  type Notice,
  checkedResponse,
  recheckOutcome,
  selectedConditions,
} from "./offer-recheck";

type Display = Pick<
  GuidedSavedSelection,
  "visible" | "needsReview" | "expanded" | "confirmation" | "pendingReview"
>;
export type RestoredOffers = Omit<Display, "needsReview"> & {
  choices: OfferChoices;
  review?: Extract<Notice, { kind: "review" }>;
};

export function saveOffers(
  configuration: Configuration,
  choices: OfferChoices,
  display: Display,
): GuidedSavedSelection | undefined {
  const { revisionToken } = configuration;
  if (!revisionToken) return;
  return {
    ...display,
    revisionToken,
    ...selectedConditions(configuration, choices),
  };
}

export async function restoreOffers(
  binding: GuidedDemoRead,
  previous: Configuration,
  saved: GuidedSavedSelection | undefined,
  read: (
    input: GuidedReconfirmationInput,
    signal: AbortSignal,
  ) => Promise<unknown>,
  signal: AbortSignal,
) {
  const selection =
    saved ??
    saveOffers(previous, new Map(), {
      visible: false,
      expanded: [],
      needsReview: false,
    });
  const target = selection?.choices[0];
  if (!selection || !target) throw new Error("Referência ausente.");
  const { scope, scenario, submission } = binding;
  const { revisionToken, confirmedTotalCents, choices } = selection;
  const response = checkedResponse(
    await read(
      {
        scope,
        scenario,
        submission,
        revisionToken,
        confirmedTotalCents,
        choices,
        targetPartId: target.partId,
      },
      signal,
    ),
    submission,
  );
  const { result } = response;
  const outcome = recheckOutcome(response);
  if (result.status !== "recommended")
    return { outcome, result, selection: undefined };
  const { items } = result.configuration;
  const replaced =
    response.status === "blocked" && response.reason === "tower-replaced";
  const next = new Map<string, GuidedOffer>();
  if (!replaced) {
    for (const item of items) {
      const id = choices.find((choice) => choice.partId === item.id)?.offerId;
      const offer = item.offers.find((candidate) => candidate.id === id);
      if (offer) next.set(item.id, offer);
    }
  }
  const total = totalOfChoices(items, next);
  if (
    !Number.isSafeInteger(total) ||
    (response.status === "approved" &&
      (next.size !== items.length ||
        next.size !== choices.length ||
        total !== confirmedTotalCents))
  )
    throw new Error("Seleção divergente.");
  const review = selection.needsReview || response.status === "blocked";
  const details =
    response.status === "blocked" && response.reason === "conditions-changed"
      ? response.changes.map(({ partId, reason }) => {
          const part = items.find((item) => item.id === partId);
          if (!part) throw new Error("Peça ausente.");
          return part.name + " — " + reasons[reason] + ".";
        })
      : [
          replaced
            ? "A torre anterior não está mais disponível. Revise a nova configuração completa."
            : "Há mudanças que ainda precisam da sua confirmação.",
        ];
  const restored: RestoredOffers = {
    visible: selection.visible || review,
    choices: next,
    expanded: replaced ? [] : selection.expanded,
    confirmation: review ? undefined : selection.confirmation,
    review: review
      ? {
          kind: "review",
          title: replaced ? "A configuração mudou" : "As condições mudaram",
          details,
          ...(response.status === "approved"
            ? selection.pendingReview
            : undefined),
        }
      : undefined,
  };
  return { outcome, result, selection: restored };
}
