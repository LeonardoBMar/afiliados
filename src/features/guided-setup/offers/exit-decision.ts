import { formatBrlFromCents } from "@/lib/format-currency";
import {
  approvedStore,
  reasons,
  recheckOutcome,
  reconcileChoices,
} from "./offer-recheck";
import { selectedOffer } from "./offer-selection";
import type { GuidedReconfirmationResult } from "../reconfirmation/reconfirmation-schemas";
import type { checkedResponse } from "./offer-recheck";
import type { Configuration, Notice } from "./offer-recheck";
import type { GuidedPart, OfferChoices } from "./offer-selection";

function reviewNotice(
  response: Extract<
    GuidedReconfirmationResult,
    { reason: "conditions-changed" | "tower-replaced" }
  >,
  before: GuidedPart[],
  choices: OfferChoices,
  next: OfferChoices,
): Notice {
  if (response.reason === "tower-replaced")
    return {
      kind: "review",
      title: "A configuração mudou",
      details: [
        "A torre anterior não está mais disponível para estas respostas. Revise a nova configuração completa antes de escolher as lojas.",
      ],
    };
  return {
    kind: "review",
    title: "As condições mudaram",
    details: response.changes.map(({ partId, reason }) => {
      const part = before.find((p) => p.id === partId);
      const updated = response.result.configuration.items.find(
        (item) => item.id === partId,
      );
      if (!part || !updated) throw new Error("Peça divergente.");
      const old = selectedOffer(part, choices);
      const proposal = selectedOffer(updated, next);
      const price = formatBrlFromCents(proposal.pixCents);
      const storeDetail =
        reason === "store"
          ? ` de ${old.store} para ${proposal.store}`
          : `. ${proposal.store} · ${price}`;
      const detail =
        reason === "price"
          ? ` de ${formatBrlFromCents(old.pixCents)} para ${price}`
          : storeDetail;
      return `${part.name} — ${reasons[reason]}${detail}.`;
    }),
  };
}

export function decideExit(
  response: ReturnType<typeof checkedResponse>,
  configuration: Configuration,
  choices: OfferChoices,
  {
    target,
    total,
    verifyOnly,
  }: { target: string; total: number; verifyOnly: boolean },
) {
  if (
    response.status === "blocked" &&
    (response.reason === "over-budget" || response.reason === "unavailable")
  )
    return { outcome: recheckOutcome(response) };
  const approved = response.status === "approved";
  const next =
    !approved && response.reason === "tower-replaced"
      ? new Map<string, GuidedPart["offers"][number]>()
      : reconcileChoices(
          configuration,
          response.result.configuration,
          choices,
          approved,
        );
  if (!approved)
    return {
      choices: next,
      notice: reviewNotice(response, configuration.items, choices, next),
      outcome: recheckOutcome(response),
    };
  const store = approvedStore(next, target, response, total);
  const status = verifyOnly ? ("verified" as const) : ("opened" as const);
  return {
    choices: next,
    notice: { kind: status, target, store },
    outcome: { status },
    approval: verifyOnly ? undefined : response,
  };
}
