import "server-only";
import { compareDesktopExit } from "@/features/catalog/desktop-exit";
import { readCatalog } from "@/features/catalog/read";
import { profileRequest } from "@/features/catalog/slices";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  guidedDesktopCatalog,
} from "@/server/catalog/development-source";
import { evaluateGuidedModalities } from "@/server/catalog/guided-modalities";
import { guidedReadFailureReason } from "../consultation/consultation";
import { partsRequest } from "../schemas";
import {
  guidedDemoExitDestination,
  guidedDesktopExitInputSchema,
} from "./reconfirmation-schemas";
import { guidedQuoteStore } from "./reconfirmation.server";
import type { GuidedDesktopExitResult } from "./reconfirmation-schemas";
import type { DesktopExitSnapshot } from "@/features/catalog/desktop-exit";
import type { ModalityDecision } from "@/features/recommendations/modality-schemas";

const rejected = { status: "error", reason: "rejected" } as const;
export async function checkGuidedDesktop(
  raw: unknown,
  signal: AbortSignal,
  quotes = guidedQuoteStore,
  readDesktops = guidedDesktopCatalog,
): Promise<GuidedDesktopExitResult> {
  const selection = confirmedSelection(raw, quotes);
  if (!selection) return rejected;
  const { input, previous } = selection;
  const {
    scenario,
    revisionToken,
    submission: { request },
  } = input;
  try {
    signal.throwIfAborted();
    const source = developmentCatalog({
      journey: "guided",
      stage: "exit",
      scenario,
    });
    const read = await readCatalog(
      source,
      profileRequest(partsRequest(request)),
    );
    const decision = await evaluateGuidedModalities(
      { ...read, previous },
      request,
      scenario,
      readDesktops,
    );
    signal.throwIfAborted();
    if (!quotes.recoverDesktop(input, revisionToken)) return rejected;
    if (decision.modalities.desktop.status === "error")
      return { status: "error", reason: "service-unavailable" };
    const result = compareDesktopExit(previous, decision.desktopSnapshot);
    if (
      result.status === "confirmed" &&
      stillRecommended(decision.modalities.desktop, previous)
    ) {
      return {
        status: "approved",
        modelId: previous.revision.desktopId,
        offerId: previous.row.offer.id,
        revisionToken,
        destination: guidedDemoExitDestination,
        affiliate: result.affiliate,
      };
    }
    quotes.invalidateDesktop(revisionToken);
    return result.status === "confirmed" ? { status: "unavailable" } : result;
  } catch (error: unknown) {
    return { status: "error", reason: guidedReadFailureReason(error) };
  }
}

function confirmedSelection(raw: unknown, quotes: typeof guidedQuoteStore) {
  if (!isDevelopment) return;
  const input = guidedDesktopExitInputSchema.safeParse(raw).data;
  if (!input) return;
  const revisionToken = input.revisionToken;
  const previous = quotes.recoverDesktop(input, revisionToken);
  if (
    !previous ||
    previous.revision.desktopId !== input.desktopId ||
    previous.row.offer.id !== input.offerId
  )
    return;
  if (
    previous.condition.assembly.status === "partial-assembly" &&
    !input.acceptedPartialAssembly
  )
    return;
  return { input, previous };
}

function stillRecommended(
  result: ModalityDecision["modalities"]["desktop"],
  previous: DesktopExitSnapshot,
) {
  return (
    result.status === "recommended" &&
    result.desktop.id === previous.revision.desktopId &&
    result.desktop.offer.id === previous.row.offer.id
  );
}
