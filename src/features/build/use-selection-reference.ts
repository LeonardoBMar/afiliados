"use client";
import { startTransition, useEffect, useState } from "react";
import { readDevelopmentBuild } from "./actions";
import { useBuildDemoEdits } from "./development-build";
import { buildSchema } from "./schemas";
import type { BuildSnapshot } from "./local-store";
type Part = { modelId: string; quantity: number };
export function useSelectionReference(tower: Part[], temporary: boolean) {
  const edits = useBuildDemoEdits();
  const [reference] = useState(() =>
    buildSchema.parse({
      formatVersion: 1,
      editRevision: 0,
      budgetCents: 650_000,
      items: tower.map(({ modelId, quantity }) => ({
        modelId,
        quantity,
        kind: "component",
        mode: "buy",
      })),
    }),
  );
  const [snapshot, setSnapshot] = useState<BuildSnapshot>({
    build: reference,
    prices: { status: "loading" },
  });
  useEffect(() => {
    if (!temporary) return;
    const controller = new AbortController();
    async function load() {
      try {
        if (!reference.items.length)
          throw new Error("Recomendação indisponível.");
        const prices = await readDevelopmentBuild(reference, []);
        if (!controller.signal.aborted)
          setSnapshot({ build: reference, prices });
      } catch {
        if (!controller.signal.aborted)
          setSnapshot({ build: reference, prices: { status: "unavailable" } });
      }
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) startTransition(load);
    });
    return () => controller.abort();
  }, [reference, temporary]);
  return { snapshot: temporary ? snapshot : edits?.snapshot, reference };
}
