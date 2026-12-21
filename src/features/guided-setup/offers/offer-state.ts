import { cheapestChoices, chooseOffer } from "./offer-selection";
import type { Notice } from "./offer-recheck";
import type {
  GuidedOffer,
  GuidedPart,
  OfferChoices,
  OfferConfirmation,
} from "./offer-selection";
import type { RestoredOffers } from "./restore-offers";

type Selection = {
  choices: OfferChoices;
  confirmation?: OfferConfirmation;
  invalidTotal: boolean;
};

type Exit =
  | { phase: "idle"; notice?: Notice }
  | { phase: "checking-exit"; notice?: Exclude<Notice, { kind: "review" }> };
export type OffersState = Selection &
  Exit & { visible: boolean; expanded: string[] };
export type OfferAction =
  | { type: "show" }
  | { type: "toggle"; id: string }
  | {
      type: "choose";
      items: GuidedPart[];
      part: GuidedPart;
      offer: GuidedOffer;
    }
  | { type: "confirm" }
  | { type: "reset"; items: GuidedPart[] }
  | { type: "check" | "cancel" }
  | { type: "response"; notice: Notice; choices?: OfferChoices };

export function initialOffers({
  choices,
  visible,
  expanded,
  confirmation,
  review,
}: RestoredOffers): OffersState {
  return {
    choices,
    visible,
    expanded,
    confirmation,
    notice: review,
    invalidTotal: false,
    phase: "idle",
  };
}

export function offerPermissions(
  state: OffersState,
  editing: boolean,
  revisionToken?: string,
) {
  const checking = state.phase === "checking-exit";
  const review = state.notice?.kind === "review";
  const pending = state.confirmation === "pending";
  const retryDisabled = editing || checking;
  const frozen = retryDisabled || state.notice?.kind === "failed";
  // Bloquear os controles durante a espera não deve cancelar a própria conferência.
  const checkDisabled = editing || review || pending || !revisionToken;
  return {
    checking,
    review,
    pending,
    retryDisabled,
    frozen,
    checkDisabled,
    exitDisabled: frozen || checkDisabled,
  };
}

function select(
  state: OffersState,
  action: Extract<OfferAction, { type: "choose" | "reset" | "confirm" }>,
): OffersState {
  if (state.phase === "checking-exit" || state.notice?.kind === "failed")
    return state;
  if (action.type === "confirm")
    return { ...state, confirmation: "confirmed", notice: undefined };
  const next =
    action.type === "reset"
      ? {
          choices: cheapestChoices(action.items, state.choices),
          confirmation: undefined,
        }
      : chooseOffer(action.items, state, action.part, action.offer);
  if (!next) return { ...state, invalidTotal: true };
  return {
    ...state,
    ...next,
    invalidTotal: false,
    notice: state.notice?.kind === "review" ? state.notice : undefined,
  };
}

export function offersReducer(
  state: OffersState,
  action: OfferAction,
): OffersState {
  switch (action.type) {
    case "show":
      return { ...state, visible: true };
    case "toggle":
      return { ...state, expanded: togglePart(state.expanded, action.id) };
    case "check":
      if (state.notice?.kind === "review" || state.confirmation === "pending")
        return state;
      return { ...state, phase: "checking-exit", notice: state.notice };
    case "cancel":
      return { ...state, phase: "idle" };
    case "response":
      return {
        ...state,
        phase: "idle",
        notice: action.notice,
        ...(action.choices && {
          choices: action.choices,
          confirmation: undefined,
          invalidTotal: false,
        }),
      };
    default:
      return select(state, action);
  }
}

function togglePart(expanded: string[], id: string) {
  return expanded.includes(id)
    ? expanded.filter((part) => part !== id)
    : [...expanded, id];
}
