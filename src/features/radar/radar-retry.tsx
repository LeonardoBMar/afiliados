"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { focusAndScroll } from "@/lib/focus";
import { retryRadar } from "./actions";
import { radarEmptyMessage, RadarOfferGrid } from "./offer-grid";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarRequest, RadarResult } from "./schemas";

type RetryState = RadarResult | { status: "initial" | "failed" };

const messages = {
  initial: "Não foi possível carregar as ofertas do Radar.",
  failed: "O Radar continua temporariamente indisponível.",
  empty: radarEmptyMessage,
  available: "Ofertas carregadas.",
} satisfies Record<RetryState["status"], string>;

type RadarRetryProps = {
  scenario: RadarScenario;
  view: RadarRequest["view"];
};
export function RadarRetry({ scenario, view }: RadarRetryProps) {
  const [result, setResult] = useState<RetryState>(() => ({
    status: "initial",
  }));
  const [pending, startTransition] = useTransition();

  const canRetry = result.status === "initial" || result.status === "failed";
  const available = result.status === "available";
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canRetry && resultRef.current) {
      focusAndScroll(resultRef.current, "start");
    }
  }, [canRetry]);

  function retry() {
    if (pending) return;
    startTransition(async () => {
      try {
        setResult(await retryRadar({ view }, scenario));
      } catch {
        setResult({ status: "failed" });
      }
    });
  }

  return (
    <div
      ref={resultRef}
      role="group"
      aria-label="Resultados do Radar"
      tabIndex={-1}
      className="grid scroll-mt-28 gap-gutter-md rounded-lg"
    >
      <div
        className={
          available
            ? "sr-only"
            : "rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg"
        }
      >
        <p role="status" className="text-body-md text-on-surface-variant">
          {pending
            ? "Conferindo as ofertas do Radar…"
            : messages[result.status]}
        </p>
        {canRetry && (
          <Button
            tone="neutral"
            className="mt-gutter-sm"
            onClick={retry}
            aria-disabled={pending}
          >
            Tentar novamente
          </Button>
        )}
      </div>
      {available && <RadarOfferGrid cards={result.cards} scenario={scenario} />}
    </div>
  );
}
