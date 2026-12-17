import { expect, it } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { validateConsultationResponse } from "./consultation-response";
import { toGuidedConsultationResult } from "./consultation-result";

const request = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 500000,
} as const;

it("recusa uma recomendação válida para outro jogo com o mesmo teto", async () => {
  const result = toGuidedConsultationResult(await createMockQuery()(request));
  expect(result.status).toBe("recommended");
  expect(validateConsultationResponse(result, request)).toEqual(result);
  expect(
    validateConsultationResponse(result, { ...request, game: "valorant" }),
  ).toEqual({ status: "error", reason: "invalid-response" });
});

it("recusa uma diferença de orçamento incorreta por um centavo", () => {
  const result = {
    status: "over-budget",
    minimumCents: 500001,
    missingCents: 1,
  };
  expect(validateConsultationResponse(result, request)).toEqual(result);
  expect(
    validateConsultationResponse({ ...result, missingCents: 2 }, request),
  ).toEqual({ status: "error", reason: "invalid-response" });
});
