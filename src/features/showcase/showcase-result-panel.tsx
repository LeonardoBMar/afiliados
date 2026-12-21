"use client";
import { useEffect, useState } from "react";
import { requestJson } from "@/lib/http";
import { showcaseSchema } from "./schemas";
import { ShowcaseResults } from "./showcase-results";
import type { Showcase } from "./schemas";
import type { ReactNode } from "react";

export type InitialShowcase =
  | Exclude<Showcase, { status: "available" }>
  | { status: "rendered"; content: ReactNode }
  | null;

type ShowcaseResultPanelProps = {
  initialResult: InitialShowcase | undefined;
  selectionKey: string;
  scenario: string | null;
  simulation: boolean;
  onRetry: () => void;
  onChangeBudget: () => void;
  onViewGames: () => void;
};
export function ShowcaseResultPanel({
  initialResult,
  selectionKey,
  scenario,
  simulation,
  onRetry,
  onChangeBudget,
  onViewGames,
}: ShowcaseResultPanelProps) {
  const [result, setResult] = useState<InitialShowcase | Showcase | undefined>(
    initialResult,
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!simulation || (attempt === 0 && initialResult !== undefined)) return;

    const abort = new AbortController();
    const params = new URLSearchParams(selectionKey);
    if (scenario !== null) params.set("vitrineCenario", scenario);
    if (attempt > 0) params.set("tentarNovamente", "1");

    async function load() {
      try {
        const data = await requestJson(
          `/api/vitrine?${params}`,
          showcaseSchema,
          { signal: abort.signal },
        );
        if (!abort.signal.aborted) setResult(data);
      } catch {
        if (!abort.signal.aborted) setResult(null);
      }
    }

    void load();
    return () => abort.abort();
  }, [attempt, initialResult, scenario, selectionKey, simulation]);

  function retry() {
    onRetry();
    setResult(undefined);
    setAttempt((current) => current + 1);
  }

  if (result?.status === "rendered") return result.content;

  return (
    <ShowcaseResults
      result={result}
      simulation={simulation}
      onRetry={retry}
      onChangeBudget={onChangeBudget}
      onViewGames={onViewGames}
    />
  );
}
