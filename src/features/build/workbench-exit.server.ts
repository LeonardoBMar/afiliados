import "server-only";
import {
  detailScenarioSchema,
  reviewedScenario,
  sourceScenario,
} from "@/features/catalog/detail-scenario";
import {
  createProductDetailQuery,
  offerReference,
} from "@/features/catalog/product-detail";
import { createProductOfferCheck } from "@/features/catalog/product-offer-check";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import {
  exitRequestSchema,
  workbenchExitResponseSchema,
} from "./workbench-exit-schema";
import type { z } from "zod";

function detailSource(scenario: z.infer<typeof detailScenarioSchema>) {
  return developmentCatalog({
    journey: "detail",
    scenario: sourceScenario(scenario),
    includeMarketplace: true,
  });
}

async function readReference({
  modelId,
  offerId,
  quantity,
  scenario,
}: z.infer<typeof exitRequestSchema>) {
  // Só a simulação determinística permite reconstruir a referência sem persistir a observação.
  // A Bancada só apresenta a revisão original, inclusive ao reabrir o cenário.
  const source = detailSource(
    sourceScenario(scenario) === "variante" ? undefined : scenario,
  );
  const detail = await createProductDetailQuery(source, quantity)({ modelId });
  if (detail.status === "invalid-response" || detail.status === "unavailable")
    return { status: "failure" } as const;
  if (detail.status !== "available") return { status: "unavailable" } as const;
  if ("kind" in detail.model && detail.model.kind === "desktop")
    return { status: "unavailable" } as const;
  const row = detail.offers.find((item) => item.offer.id === offerId);
  if (!row) return { status: "unavailable" } as const;
  return { reference: offerReference(detail, row) };
}

export async function verifyWorkbenchExit(
  input: unknown,
): Promise<z.infer<typeof workbenchExitResponseSchema>> {
  const parsed = exitRequestSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid-input" } as const;
  const { modelId, offerId, quantity, selection, scenario } = parsed.data;
  if (!isDevelopment) return { status: "unavailable" } as const;
  const previous = await readReference(parsed.data);
  if (!previous.reference) return previous;
  const { row } = previous.reference;
  if (row.selection !== selection)
    return {
      status: "changed",
      reason: "conditions",
      offer: row.offer,
      selection: row.selection,
    };
  const reviewed = detailScenarioSchema.parse(reviewedScenario(scenario));
  const result = await createProductOfferCheck(
    detailSource(reviewed),
    quantity,
  )({ modelId, offerId }, previous.reference);
  if (result.status === "changed") {
    if (result.reason === "variant") return { ...result, selection };
    const current = await readReference({ ...parsed.data, scenario: reviewed });
    if (!current.reference) return current;
    const { offer, selection: next } = current.reference.row;
    return { ...result, offer, selection: next };
  }
  if (result.status !== "confirmed") return result;
  return workbenchExitResponseSchema.parse({
    status: "confirmed",
    modelId,
    offerId,
    quantity,
    selection,
    affiliate: result.offer.affiliate,
  });
}
