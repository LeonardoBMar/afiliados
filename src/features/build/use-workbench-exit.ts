"use client";
import { useOfferExit } from "@/components/catalog/use-offer-exit";
import { requestJson } from "@/lib/http";
import { workbenchExitResponseSchema } from "./workbench-exit-schema";
import type { WorkbenchExitChoice } from "./workbench-exit-schema";
import type { z } from "zod";

export type { WorkbenchExitChoice };
type Changed = Extract<
  z.infer<typeof workbenchExitResponseSchema>,
  { status: "changed" }
>;

export function useWorkbenchExit() {
  const { state, confirm, cancel } = useOfferExit<WorkbenchExitChoice, Changed>(
    checkOffer,
  );
  return { state, confirm, cancel };
}

function checkOffer(body: WorkbenchExitChoice, signal: AbortSignal) {
  const responseSchema = workbenchExitResponseSchema.refine((result) => {
    if (result.status === "changed") return result.offer.id === body.offerId;
    if (result.status !== "confirmed") return true;
    return (
      result.quantity === body.quantity && result.selection === body.selection
    );
  });
  return requestJson("/api/bancada/reconferencia", responseSchema, {
    body,
    signal,
  });
}
