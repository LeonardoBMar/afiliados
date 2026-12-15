import { recordMetric } from "./metrics-client";
import { formatBrlFromCents } from "@/lib/format-currency";
import { useLayoutEffect, useRef, useState } from "react";
import {
  selectedOffer,
  totalOfChoices,
  type GuidedPart,
  type GuidedOffer,
  type OfferChoices,
} from "./offer-selection";
import {
  type GuidedReconfirmationResult,
  type GuidedReconfirmationChange,
} from "./reconfirmation-schemas";
import {
  type Notice,
  type Configuration,
  reasons,
  selectedConditions,
  checkedResponse,
  recheckOutcome,
  recheck,
} from "./offer-recheck";
import type { GuidedConsultationResult, GuidedDemoRead } from "./schemas";

export type ExitOutcome =
  | { status: "opened" | "verified" }
  | { status: "failed"; reason: "popup" | "reconfirmation" }
  | {
      status: "blocked";
      reasons: Array<
        | GuidedReconfirmationChange["reason"]
        | "tower-replaced"
        | "over-budget"
        | "unavailable"
      >;
    };
export type ExitContext = GuidedDemoRead & {
  apply: (
    attemptId: string,
    result: GuidedConsultationResult,
    exit: ExitOutcome,
  ) => void;
};
function openDemo(
  approval: Extract<GuidedReconfirmationResult, { status: "approved" }>,
) {
  // Só criamos a aba após aprovação. Sem Referer, opener ou parâmetros da tentativa.
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  tab.opener = null;
  const link = tab.document.createElement("a");
  link.href = new URL(approval.destination, window.location.origin).href;
  link.rel = approval.affiliate
    ? "sponsored noopener noreferrer"
    : "noopener noreferrer";
  link.click();
  return true;
}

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
      const detail =
        reason === "price"
          ? " de " + formatBrlFromCents(old.pixCents) + " para " + price
          : reason === "store"
            ? " de " + old.store + " para " + proposal.store
            : ". " + proposal.store + " · " + price;
      return part.name + " — " + reasons[reason] + detail + ".";
    }),
  };
}

function reconcileChoices(
  before: Configuration,
  after: Configuration,
  choices: OfferChoices,
  approved: boolean,
) {
  const next = new Map<string, GuidedOffer>();
  if (
    before.revision !== after.revision ||
    before.name !== after.name ||
    before.items.length !== after.items.length
  )
    throw new Error("Torre divergente.");
  for (const part of after.items) {
    const previous = before.items.find((item) => item.id === part.id);
    if (!previous || previous.quantity !== part.quantity || next.has(part.id))
      throw new Error("Composição divergente.");
    const selected = selectedOffer(previous, choices);
    const updated = part.offers.find((o) => o.id === selected.id);
    if (
      approved &&
      (!updated ||
        updated.storeId !== selected.storeId ||
        updated.store !== selected.store ||
        updated.pixCents !== selected.pixCents ||
        updated.affiliate !== selected.affiliate)
    )
      throw new Error("Condições divergentes.");
    if (updated) next.set(part.id, updated);
  }
  if (!Number.isSafeInteger(totalOfChoices(after.items, next)))
    throw new Error("Total inválido.");
  return next;
}

export function useGuidedExit(
  context: ExitContext | undefined,
  configuration: Configuration,
  choices: OfferChoices,
  disabled: boolean,
  updateChoices: (next: OfferChoices) => void,
  initialReview?: Extract<Notice, { kind: "review" }>,
) {
  const [notice, setNotice] = useState<Notice | undefined>(initialReview);
  const [checking, setChecking] = useState(false);
  const active = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    return () => {
      if (active.current) {
        active.current.abort();
        active.current = null;
        setChecking(false);
      }
    };
  }, [disabled]);
  async function leave(target: string, verifyOnly = false) {
    const { items, revisionToken } = configuration;
    if (
      disabled ||
      active.current ||
      !context ||
      !revisionToken ||
      notice?.kind === "review"
    )
      return;
    const controller = new AbortController();
    active.current = controller;
    setChecking(true);
    const { submission, scope, scenario } = context;
    try {
      const raw = await recheck(
        {
          scope,
          scenario,
          submission,
          revisionToken,
          targetPartId: target,
          ...selectedConditions(configuration, choices),
        },
        AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      );
      if (controller.signal.aborted) return;
      const response = checkedResponse(raw, submission);
      const { result } = response;
      let outcome: ExitOutcome = recheckOutcome(response);
      if (result.status === "recommended") {
        const next =
          response.status === "blocked" && response.reason === "tower-replaced"
            ? new Map<string, GuidedOffer>()
            : reconcileChoices(
                configuration,
                result.configuration,
                choices,
                response.status === "approved",
              );
        if (response.status === "approved") {
          const store = next.get(target);
          if (
            !store ||
            store.affiliate !== response.affiliate ||
            totalOfChoices(items, choices) !==
              totalOfChoices(result.configuration.items, next)
          )
            throw new Error("Oferta divergente.");
          if (!verifyOnly)
            outcome = openDemo(response)
              ? { status: "opened" }
              : { status: "failed", reason: "popup" };
          setNotice(
            outcome.status === "opened" || outcome.status === "verified"
              ? { kind: outcome.status, target, store: store.store }
              : { kind: "failed", target, popupBlocked: true },
          );
        } else if (
          response.reason === "conditions-changed" ||
          response.reason === "tower-replaced"
        ) {
          setNotice(reviewNotice(response, items, choices, next));
        }
        updateChoices(next);
      }
      const { attemptId } = submission;
      if (outcome.status === "opened")
        recordMetric(scope, { type: "exited", attemptId });
      if (outcome.status === "blocked" || outcome.status === "failed") {
        const reasons =
          outcome.status === "blocked" ? outcome.reasons : [outcome.reason];
        for (const reason of new Set(reasons))
          recordMetric(scope, { type: "blocked", attemptId, reason });
      }
      context.apply(attemptId, result, outcome);
    } catch {
      if (!controller.signal.aborted) {
        recordMetric(scope, {
          type: "blocked",
          attemptId: submission.attemptId,
          reason: "reconfirmation",
        });
        context.apply(
          submission.attemptId,
          { status: "recommended", configuration },
          { status: "failed", reason: "reconfirmation" },
        );
        setNotice({ kind: "failed", target, popupBlocked: false });
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setChecking(false);
      }
    }
  }
  return { leave, notice, checking, clearNotice: () => setNotice(undefined) };
}
