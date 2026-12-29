import {
  checkedResponse,
  reasons,
  recheckOutcome,
  selectedConditions,
} from "./offer-recheck";
import { totalOfChoices } from "./offer-selection";
import type { GuidedDemoRead } from "../schemas";
import type { GuidedSavedSelection } from "../session/guided-session";
import type { Configuration, Notice, recheck } from "./offer-recheck";
import type { GuidedOffer, OfferChoices } from "./offer-selection";

type Display = Pick<
  GuidedSavedSelection,
  "visible" | "needsReview" | "expanded" | "confirmation" | "pendingReview"
>;
export type RestoredOffers = Omit<Display, "needsReview"> & {
  choices: OfferChoices;
  review?: Extract<Notice, { kind: "review" }>;
};

export function saveOffers(
  config: Configuration,
  choices: OfferChoices,
  display: Display,
): GuidedSavedSelection | undefined {
  const { revisionToken } = config;
  if (!revisionToken) return;
  return { ...display, revisionToken, ...selectedConditions(config, choices) };
}

export function restoreChoices(
  items: Configuration["items"],
  choices: GuidedSavedSelection["choices"],
  approvedTotalCents: number | undefined,
): OfferChoices {
  const next = new Map<string, GuidedOffer>();
  for (const item of items) {
    const id = choices.find((choice) => choice.partId === item.id)?.offerId;
    const offer = item.offers.find((candidate) => candidate.id === id);
    if (offer) next.set(item.id, offer);
  }
  const total = totalOfChoices(items, next);
  if (
    !Number.isSafeInteger(total) ||
    (approvedTotalCents !== undefined &&
      (next.size !== items.length ||
        next.size !== choices.length ||
        total !== approvedTotalCents))
  )
    throw new Error("Seleção divergente.");
  return next;
}

function restoreReview(
  response: ReturnType<typeof checkedResponse>,
  saved: Display,
): RestoredOffers["review"] {
  const kind = "review";
  const title = "As condições mudaram";
  if (response.status === "approved") {
    if (!saved.needsReview) return;
    const details = ["Há mudanças que ainda precisam da sua confirmação."];
    return { kind, title, details, ...saved.pendingReview };
  }
  if (response.reason === "conditions-changed") {
    const { items } = response.result.configuration;
    const details = response.changes.map(({ partId, reason }) => {
      const part = items.find((item) => item.id === partId);
      if (!part) throw new Error("Peça ausente.");
      return `${part.name} — ${reasons[reason]}.`;
    });
    return { kind, title, details };
  }
  return {
    kind,
    title: "A configuração mudou",
    details: [
      "A torre anterior não está mais disponível. Revise a nova configuração completa.",
    ],
  };
}

export async function restoreOffers(
  { scope, scenario, submission }: GuidedDemoRead,
  previous: Configuration,
  saved: GuidedSavedSelection | undefined,
  { read, signal }: { read: typeof recheck; signal: AbortSignal },
) {
  const initial = { visible: false, expanded: [], needsReview: false };
  const selection = saved ?? saveOffers(previous, new Map(), initial);
  if (!selection?.choices[0]) throw new Error("Referência ausente.");
  const { revisionToken, confirmedTotalCents, choices } = selection;
  const input = {
    scope,
    scenario,
    submission,
    revisionToken,
    confirmedTotalCents,
    choices,
    targetPartId: selection.choices[0].partId,
  };
  const response = checkedResponse(await read(input, signal), submission);
  const { result } = response;
  const outcome = recheckOutcome(response);
  if (result.status !== "recommended")
    return { outcome, result, selection: undefined };
  const { items } = result.configuration;
  const approved = response.status === "approved";
  const replaced = !approved && response.reason === "tower-replaced";
  const kept = replaced ? { choices: [], expanded: [] } : selection;
  const total = approved ? confirmedTotalCents : undefined;
  const next = restoreChoices(items, kept.choices, total);
  const review = restoreReview(response, selection);
  const restored: RestoredOffers = {
    visible: selection.visible || Boolean(review),
    choices: next,
    expanded: kept.expanded,
    confirmation: review ? undefined : selection.confirmation,
    review,
  };
  return { outcome, result, selection: restored };
}
