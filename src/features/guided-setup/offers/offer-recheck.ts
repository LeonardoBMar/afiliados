import { responseMismatch } from "../consultation/consultation-response";
import {
  selectedOffer,
  totalOfChoices,
  type GuidedOffer,
  type OfferChoices,
} from "./offer-selection";
import {
  guidedReconfirmationResultSchema,
  type GuidedReconfirmationInput,
  type GuidedReconfirmationChange,
} from "../reconfirmation/reconfirmation-schemas";
import { type GuidedConsultationResult, type GuidedDemoRead } from "../schemas";

export type Configuration = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];
export type Notice =
  | { kind: "failed"; target: string; popupBlocked: boolean }
  | {
      kind: "review";
      title: "A configuração mudou" | "As condições mudaram";
      details: string[];
    }
  | { kind: "opened" | "verified"; target: string; store: string };
export const reasons: Record<GuidedReconfirmationChange["reason"], string> = {
  price: "o preço mudou",
  store: "a loja mudou",
  seller: "o vendedor mudou",
  delivery: "o responsável pela entrega mudou",
  affiliate: "o vínculo de afiliado mudou",
  destination: "o destino mudou ou ficou indisponível",
  expired: "a oferta venceu",
  "out-of-stock": "a oferta ficou sem estoque",
  "seller-suspended": "o vendedor foi suspenso",
  offer: "a oferta foi substituída",
};

export async function recheck(
  input: GuidedReconfirmationInput,
  signal: AbortSignal,
) {
  const response = await fetch("/api/modo-guiado/reconferencia", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  if (!response.ok) throw new Error("Falha na reconferência.");
  const body: unknown = await response.json();
  return body;
}

export function selectedConditions(
  { items }: Configuration,
  choices: OfferChoices,
) {
  return {
    confirmedTotalCents: totalOfChoices(items, choices),
    choices: items.map((part) => ({
      partId: part.id,
      offerId: selectedOffer(part, choices).id,
    })),
  };
}

export function checkedResponse(
  raw: unknown,
  { request }: GuidedDemoRead["submission"],
) {
  const response = guidedReconfirmationResultSchema.parse(raw);
  if (response.status === "error") throw new Error("Falha na reconferência.");
  const mismatch = responseMismatch(response.result, request);
  if (mismatch) throw new Error(mismatch);
  return response;
}

export function recheckOutcome(response: ReturnType<typeof checkedResponse>) {
  if (response.status === "approved") return { status: "verified" as const };
  const changes = response.changes?.map(({ reason }) => reason) ?? [];
  return {
    status: "blocked" as const,
    reasons: [
      ...new Set(
        response.reason === "conditions-changed"
          ? changes
          : [response.reason, ...changes],
      ),
    ],
  };
}

function sameConditions(
  selected: GuidedOffer,
  updated: GuidedOffer | undefined,
) {
  return (
    updated !== undefined &&
    updated.storeId === selected.storeId &&
    updated.store === selected.store &&
    updated.seller === selected.seller &&
    updated.directSale === selected.directSale &&
    updated.fulfilledBy === selected.fulfilledBy &&
    updated.pixCents === selected.pixCents &&
    updated.affiliate === selected.affiliate
  );
}

function checkTower(before: Configuration, after: Configuration) {
  if (
    before.revision !== after.revision ||
    before.id !== after.id ||
    before.items.length !== after.items.length
  )
    throw new Error("Torre divergente.");
}

export function reconcileChoices(
  before: Configuration,
  after: Configuration,
  choices: OfferChoices,
  approved: boolean,
) {
  checkTower(before, after);
  const next = new Map<string, GuidedOffer>();
  for (const part of after.items) {
    const previous = before.items.find((item) => item.id === part.id);
    if (!previous || previous.quantity !== part.quantity || next.has(part.id))
      throw new Error("Composição divergente.");
    const selected = selectedOffer(previous, choices);
    const updated = part.offers.find((o) => o.id === selected.id);
    if (approved && !sameConditions(selected, updated))
      throw new Error("Condições divergentes.");
    if (updated) next.set(part.id, updated);
  }
  if (!Number.isSafeInteger(totalOfChoices(after.items, next)))
    throw new Error("Total inválido.");
  return next;
}

export function approvedStore(
  choices: OfferChoices,
  target: string,
  response: Extract<ReturnType<typeof checkedResponse>, { status: "approved" }>,
  confirmedTotalCents: number,
) {
  const offer = choices.get(target);
  const total = totalOfChoices(response.result.configuration.items, choices);
  if (
    !offer ||
    offer.affiliate !== response.affiliate ||
    total !== confirmedTotalCents
  )
    throw new Error("Oferta divergente.");
  return offer.store;
}
