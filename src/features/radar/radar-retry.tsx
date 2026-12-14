"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { retryRadar } from "./actions";
import { RadarOfferGrid, radarEmptyMessage } from "./offer-grid";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarRequest, RadarResult } from "./schemas";

export function RadarRetry({
  scenario,
  view,
}: {
  scenario: RadarScenario;
  view: RadarRequest["view"];
}) {
  const [result, setResult] = useState<RadarResult>();
  const [failedAgain, setFailedAgain] = useState(false);
  const [pending, startTransition] = useTransition();

  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.focus({ preventScroll: true });
      resultRef.current.scrollIntoView({ block: "start" });
    }
  }, [result]);

  function retry() {
    if (pending) return;
    setFailedAgain(false);
    startTransition(async () => {
      try {
        setResult(await retryRadar({ view }, scenario));
      } catch {
        setFailedAgain(true);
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
          result?.status === "available"
            ? "sr-only"
            : "rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg"
        }
      >
        <p role="status" className="text-body-md text-on-surface-variant">
          {pending
            ? "Conferindo as ofertas do Radar…"
            : result?.status === "available"
              ? "Ofertas carregadas."
              : result?.status === "empty"
                ? radarEmptyMessage
                : failedAgain
                  ? "O Radar continua temporariamente indisponível."
                  : "Não foi possível carregar as ofertas do Radar."}
        </p>
        {!result && (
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
      {result?.status === "available" && (
        <RadarOfferGrid cards={result.cards} scenario={scenario} />
      )}
    </div>
  );
}
