"use client";
import { startTransition, useEffect, useMemo, useState } from "react";
import { readCandidateAssessments } from "@/features/build/actions";
import { partChoiceSchema } from "@/features/build/part-selection";
import { useSelectionSession } from "@/features/search/selection-gate";
import type { BuildSnapshot } from "@/features/build/local-store";
import type { SearchResult } from "@/features/search/result-schemas";
export function useCandidateAssessments(
  { items }: SearchResult,
  snapshot?: BuildSnapshot,
) {
  const entry = useSelectionSession()?.entry;
  const build = snapshot?.build;
  const { draft, origin, laboratory } = entry ?? {};
  const { quantity: raw = "1", target } = draft ?? {};
  const quantity = Number(raw);
  const request = useMemo(() => {
    if (
      !build ||
      (origin === "guiado" && laboratory) ||
      (!origin && !build.items.length) ||
      !partChoiceSchema.shape.quantity.safeParse(quantity).success
    )
      return;
    const ids = items
      .filter((item) => item.kind === "component")
      .map((item) => item.id);
    if (ids.length) return { build, ids, quantity, target };
  }, [origin, laboratory, build, items, quantity, target]);
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{
    request: typeof request;
    data: Awaited<ReturnType<typeof readCandidateAssessments>>;
  }>();
  useEffect(() => {
    if (!request) return;
    let active = true;
    startTransition(async () => {
      const data = await readCandidateAssessments(
        request.build,
        request.ids,
        request.quantity,
        request.target ?? undefined,
      ).catch(() => null);
      if (active) setResponse({ request, data });
    });
    return () => {
      active = false;
    };
  }, [request, attempt]);
  function retry() {
    setResponse(undefined);
    setAttempt((value) => value + 1);
  }
  if (!request) return { evaluation: {}, retry };
  const evaluation = response?.request === request ? response.data : undefined;
  return { evaluation, retry };
}
