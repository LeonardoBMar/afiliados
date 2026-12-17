import type { GuidedSavedSelection } from "../session/guided-session";
import { saveOffers, type RestoredOffers } from "./restore-offers";
import { useLayoutEffect, useId, useRef, useReducer } from "react";
import { flushSync } from "react-dom";
import { useGuidedExit, type ExitContext } from "./use-guided-exit";
import { focusAndScroll } from "@/lib/focus";
import { offerPermissions, initialOffers, offersReducer } from "./offer-state";
import { totalOfChoices, type GuidedOffer } from "./offer-selection";
import type { Configuration, Notice } from "./offer-recheck";

const emptyOffers: RestoredOffers = {
  visible: false,
  expanded: [],
  choices: new Map<string, GuidedOffer>(),
};

export const focusAndReveal = (element: HTMLElement | null) =>
  focusAndScroll(element, "start");
const restoreExitFocus = (element: HTMLElement | null) =>
  focusAndScroll(element, "nearest");
export function useOfferHeading() {
  const id = useId();
  const ref = useRef<HTMLHeadingElement>(null);
  const reveal = () => focusAndReveal(ref.current);
  function updateAndReveal(update: () => void) {
    flushSync(update);
    reveal();
  }
  return { id, props: { id, ref, tabIndex: -1 }, reveal, updateAndReveal };
}

export function isApproval(
  notice: Notice | undefined,
): notice is Extract<Notice, { kind: "verified" | "opened" }> {
  return notice?.kind === "opened" || notice?.kind === "verified";
}

export type Props = {
  configuration: Configuration;
  budgetCents: number;
  exitContext?: ExitContext;
  restored?: RestoredOffers;
  onSaveSelection?: (selection: GuidedSavedSelection) => void;
  disabled: boolean;
};

export function useOffers({
  configuration: config,
  exitContext,
  disabled: editing,
  restored = emptyOffers,
  onSaveSelection: save,
}: Props) {
  const [state, dispatch] = useReducer(offersReducer, restored, initialOffers);
  const { choices, notice } = state;
  const { items, totalCents, revisionToken } = config;
  const permissions = offerPermissions(state, editing, revisionToken);
  const leave = useGuidedExit({
    configuration: config,
    context: exitContext,
    choices,
    disabled: permissions.checkDisabled,
    dispatch,
  });
  useSaveOffers(config, state, save);
  function exitFor(id: string) {
    if (!exitContext) return;
    const restore =
      !permissions.checking && isApproval(notice) && notice.target === id;
    return {
      ref: restore ? restoreExitFocus : undefined,
      blocked: permissions.exitDisabled,
      run: () => leave(id),
    };
  }

  return {
    state,
    dispatch,
    ...permissions,
    notice,
    leave,
    exitFor,
    items,
    totalCents,
    selectedTotal: totalOfChoices(items, choices),
  };
}

function useSaveOffers(
  config: Configuration,
  state: ReturnType<typeof initialOffers>,
  save: Props["onSaveSelection"],
) {
  const { visible, expanded, confirmation, choices, notice } = state;
  const review = notice?.kind === "review";
  useLayoutEffect(() => {
    if (!save) return;
    const snapshot = saveOffers(config, choices, {
      visible,
      expanded,
      confirmation,
      needsReview: review,
      pendingReview: review
        ? { title: notice.title, details: notice.details }
        : undefined,
    });
    if (snapshot) save(snapshot);
  }, [config, choices, visible, expanded, confirmation, notice, review, save]);
}
