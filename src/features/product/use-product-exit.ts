"use client";
import { useOfferExit } from "@/components/catalog/use-offer-exit";
import { requestJson } from "@/lib/http";
import { recordSearchEvent } from "@/lib/search-metrics";
import { exitResponseSchema } from "./exit-schema";
import type { ExitResponse } from "./exit-schema";

type Choice = {
  modelId: string;
  offerId: string;
  scenario?: string;
  acceptedPartialAssembly?: boolean;
};
type Changed = Extract<ExitResponse, { status: "changed" }>;

export function useProductExit(modelId: string, scenario?: string) {
  const controls = useOfferExit<Choice, Changed>(checkOffer, () =>
    recordSearchEvent("exit"),
  );
  return {
    state: controls.state,
    confirm(
      offerId: string,
      verifyOnly: boolean,
      acceptedPartialAssembly?: boolean,
    ) {
      return controls.confirm(
        { modelId, offerId, scenario, acceptedPartialAssembly },
        verifyOnly,
      );
    },
    cancel: controls.cancelPending,
  };
}

function checkOffer(body: Choice, signal: AbortSignal) {
  return requestJson("/api/produto/reconferencia", exitResponseSchema, {
    body,
    signal,
  });
}
