"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useBuildDemoEdits } from "@/features/build/development-build";
import { Workbench } from "@/features/build/workbench";
import { ChoosePosition } from "@/features/build/workbench-choice";
import { ProductQuickView } from "@/features/product/quick-view";
import { listUrl } from "@/features/search/navigation";
import { startSelection } from "@/features/search/selection";
export function Bench() {
  const router = useRouter();
  const [error, setError] = useState(false);
  const edits = useBuildDemoEdits();
  return (
    <ChoosePosition
      value={(slot, target, quantity = 1) => {
        if (!edits) return;
        const category = slot === "graphics" ? "placa-de-video" : slot;
        try {
          startSelection("bancada", category, {
            revision: edits.snapshot.build.editRevision,
            target: target ?? null,
            quantity: String(quantity),
          });
          router.push(
            listUrl("", {
              origin: "bancada",
              facets: { categoria: [category] },
            }),
          );
        } catch {
          setError(true);
        }
      }}
    >
      {error && (
        <p role="alert">
          Permita o armazenamento nesta aba para iniciar uma seleção.
        </p>
      )}
      <Workbench QuickView={ProductQuickView} />
    </ChoosePosition>
  );
}
