"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { optionLabel } from "./facet-labels";
import { listUrl } from "./navigation";
import { returnId, selectionEntrySchema, startSelection } from "./selection";
import type { SelectionEntry } from "./selection";
export function SelectionStart() {
  const router = useRouter();
  const [error, setError] = useState("");
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (target?.closest("[data-selection-start]")) target.focus();
  }, []);
  function open(
    origin: SelectionEntry["origin"],
    category: SelectionEntry["category"],
  ) {
    try {
      startSelection(origin, category, undefined, { laboratory: true });
      router.push(listUrl("", { origin, facets: { categoria: [category] } }));
    } catch {
      setError("Permita o armazenamento nesta aba para iniciar uma seleção.");
    }
  }
  return (
    <section data-selection-start className="space-y-3">
      <h2 className="text-title-lg">Seleção de peças · Simulação</h2>
      <p>
        Bancada usa a Minha Build ativa. Guiado usa a recomendação temporária
        Torre A, com teto de R$ 6.500,00. Nenhuma importação.
      </p>
      {selectionEntrySchema.shape.origin.options.map((origin) => (
        <div key={origin} className="flex flex-wrap gap-2">
          {(["placa-de-video", "cpu", "memory", "storage"] as const).map(
            (category) => (
              <Button
                key={category}
                id={returnId({ origin, category })}
                tone="neutral"
                onClick={() => open(origin, category)}
              >
                {origin === "guiado" ? "Guiado" : "Bancada"} ·{" "}
                {optionLabel("categoria", category)}
              </Button>
            ),
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
