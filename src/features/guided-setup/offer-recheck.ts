import { profileKey } from "../catalog/schemas";
import {
  selectedOffer,
  totalOfChoices,
  type OfferChoices,
} from "./offer-selection";
import {
  guidedReconfirmationResultSchema,
  type GuidedReconfirmationInput,
  type GuidedReconfirmationChange,
} from "./reconfirmation-schemas";
import {
  matchesBudget,
  type GuidedConsultationResult,
  type GuidedDemoRead,
} from "./schemas";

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
  const { result } = response;
  const { budgetCents } = request;
  if (result.status === "over-budget" && !matchesBudget(result, budgetCents))
    throw new Error("Diferença inválida.");
  if (result.status === "recommended") {
    const { evidence, totalCents } = result.configuration;
    if (
      totalCents > budgetCents ||
      profileKey(evidence) !== profileKey(request)
    )
      throw new Error("Perfil ou teto divergente.");
  }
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
