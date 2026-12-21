import { profileKey } from "@/features/catalog/schemas";
import { guidedConsultationResultSchema, matchesBudget } from "../schemas";
import type { GuidedConsultationResult } from "../schemas";
import type { GuidedRequest } from "@/features/catalog/schemas";

export function responseMismatch(
  result: GuidedConsultationResult,
  request: GuidedRequest,
) {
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
  if (!parsed.success || responseMismatch(parsed.data, request))
    return { status: "error", reason: "invalid-response" };
  return parsed.data;
}
