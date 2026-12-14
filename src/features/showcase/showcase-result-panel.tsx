import { useEffect, useState, type ReactNode } from "react";
import { showcaseSchema, type Showcase } from "./schemas";
import { ShowcaseResults } from "./showcase-results";

export type InitialShowcase =
  | Exclude<Showcase, { status: "available" }>
  | { status: "rendered"; content: ReactNode }
  | null;

export function ShowcaseResultPanel({
  initialResult,
  selectionKey,
  scenario,
  simulation,
  onRetry,
  onChangeBudget,
  onViewGames,
}: {
  initialResult: InitialShowcase | undefined;
  selectionKey: string;
  scenario: string | null;
  simulation: boolean;
  onRetry: () => void;
  onChangeBudget: () => void;
  onViewGames: () => void;
}) {
  const [result, setResult] = useState<InitialShowcase | Showcase | undefined>(
    initialResult,
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!simulation || (attempt === 0 && initialResult !== undefined)) return;

    const abort = new AbortController();
    const params = new URLSearchParams(selectionKey);
    if (scenario !== null) params.set("vitrineCenario", scenario);
    if (attempt > 0 && scenario === "failure")
      params.set("tentarNovamente", "1");

    async function load() {
      try {
        const response = await fetch(`/api/vitrine?${params}`, {
          signal: abort.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Resposta da vitrine indisponível");
        const data = showcaseSchema.parse(await response.json());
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
