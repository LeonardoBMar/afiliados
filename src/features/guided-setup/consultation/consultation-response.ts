import { profileKey } from "@/features/catalog/schemas";
import { guidedConsultationResultSchema, matchesBudget } from "../schemas";
import type {
  GuidedChoice,
  GuidedConsultationResult,
  GuidedPurchaseRequest as GuidedRequest,
} from "../schemas";
import type { PurchaseModality } from "@/features/recommendations/modality-schemas";

function matchesDesktop(
  { desktop, preference }: GuidedChoice,
  request: GuidedRequest,
) {
  if (preference !== (request.preference ?? "compare")) return false;
  if (desktop.status === "over-budget")
    return matchesBudget(desktop, request.budgetCents);
  if (desktop.status !== "recommended") return true;
  const pc = desktop.desktop;
  return (
    pc.pixCents <= request.budgetCents &&
    profileKey(pc.profile) === profileKey(request) &&
    (!request.readyOnly || pc.readyToUse)
  );
}

export function responseMismatch(
  result: GuidedConsultationResult,
  request: GuidedRequest,
) {
  if (result.choice && !matchesDesktop(result.choice, request))
    return "Modalidade ou PC divergente.";
  if (result.status === "recommended") {
    const { totalCents, evidence } = result.configuration;
    if (
      totalCents > request.budgetCents ||
      profileKey(evidence) !== profileKey(request)
    )
      return "Perfil ou teto divergente.";
  }
  if (
    result.status === "over-budget" &&
    !matchesBudget(result, request.budgetCents)
  )
    return "Diferença inválida.";
}

export function validateConsultationResponse(
  raw: unknown,
  request: GuidedRequest,
): GuidedConsultationResult {
  const parsed = guidedConsultationResultSchema.safeParse(raw);
  if (
    !parsed.success ||
    responseMismatch(parsed.data, request) ||
    (request.preference === "desktop" &&
      !parsed.data.choice &&
      parsed.data.status !== "error")
  )
    return { status: "error", reason: "invalid-response" };
  return parsed.data;
}

function showDesktop(
  result: GuidedConsultationResult,
  choice: GuidedChoice,
  displayed?: PurchaseModality,
) {
  if (displayed === "parts" && result.status === "recommended") return false;
  if (displayed === "desktop" && choice.desktop.status === "recommended")
    return true;
  if (choice.requiresUserChoiceForAlternative)
    return choice.preference === "desktop";
  if (choice.primaryModality) return choice.primaryModality === "desktop";
  if (choice.preference !== "compare") return choice.preference === "desktop";
  return choice.budgetSummary?.cheapestModality === "desktop";
}

export function presentedResult(
  result: GuidedConsultationResult,
  displayed?: PurchaseModality,
) {
  const { choice } = result;
  return choice && showDesktop(result, choice, displayed)
    ? choice.desktop
    : result;
}
