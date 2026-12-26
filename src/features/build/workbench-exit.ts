import "server-only";
import {
  detailScenarioSchema,
  sourceScenario,
} from "@/features/catalog/detail-scenario";
import {
  createProductDetailQuery,
  offerReference,
} from "@/features/catalog/product-detail";
import {
  createProductOfferCheck,
  productChoiceSchema,
} from "@/features/catalog/product-offer-check";
import { offerSchema, offerSelectionSchema } from "@/features/catalog/schemas";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { workbenchExitResponseSchema } from "./workbench-exit-schema";
import type { z } from "zod";

function detailSource(scenario: z.infer<typeof detailScenarioSchema>) {
  return developmentCatalog({
    journey: "detail",
    scenario: sourceScenario(scenario),
    includeMarketplace: true,
  });
}

const exitRequest = productChoiceSchema.extend({
  quantity: offerSchema.shape.quantity,
  selection: offerSelectionSchema,
  scenario: detailScenarioSchema,
});

async function readReference({
  modelId,
  offerId,
  quantity,
  selection,
  scenario,
}: z.infer<typeof exitRequest>) {
  // Só a simulação determinística permite reconstruir a referência sem persistir a observação.
  const source = detailSource(scenario);
  const detail = await createProductDetailQuery(source, quantity)({ modelId });
  if (detail.status === "invalid-response" || detail.status === "unavailable")
    return { status: "failure" } as const;
  if (detail.status !== "available") return { status: "unavailable" } as const;
  if ("kind" in detail.model && detail.model.kind === "desktop")
    return { status: "unavailable" } as const;
  const row = detail.offers.find((item) => item.offer.id === offerId);
  if (!row) return { status: "unavailable" } as const;
  if (row.selection !== selection)
    return workbenchExitResponseSchema.parse({
      status: "changed",
      reason: "conditions",
      offer: row.offer,
    });
  return { reference: offerReference(detail, row) };
}

export async function verifyWorkbenchExit(input: unknown) {
  const parsed = exitRequest.safeParse(input);
  if (!parsed.success) return { status: "invalid-input" } as const;
  const { modelId, offerId, quantity, selection, scenario } = parsed.data;
  if (!isDevelopment) return { status: "unavailable" } as const;
  const previous = await readReference(parsed.data);
  if ("status" in previous) return previous;
  const reviewed = detailScenarioSchema.parse(
    scenario?.replace(/^troca-/, "atual-"),
  );
  const result = await createProductOfferCheck(
    detailSource(reviewed),
    quantity,
  )({ modelId, offerId }, previous.reference);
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
