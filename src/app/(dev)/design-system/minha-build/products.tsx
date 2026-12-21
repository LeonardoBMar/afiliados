"use client";

import { Button } from "@/components/ui/button";
import { useBuildDemoEdits } from "@/features/build/development-build";
import type { BuildItem } from "@/features/build/schemas";
import type { BuildPosition } from "@/features/build/use-build-panel-editing";

const products = [
  {
    id: "cpu",
    name: "Processador A",
    kind: "component",
    position: { role: "cpu" },
  },
  {
    id: "cpu-b",
    name: "Processador B",
    kind: "component",
    position: { role: "cpu" },
  },
  {
    id: "storage",
    name: "SSD NVMe",
    kind: "component",
    position: { role: "storage" },
  },
  {
    id: "memory",
    name: "Memória DDR4",
    kind: "component",
    position: { role: "memory" },
  },
  {
    id: "vector-m2",
    name: "Vector M2 Wireless",
    kind: "peripheral",
    position: { kind: "peripheral" },
  },
] as const satisfies readonly {
  id: string;
  name: string;
  kind: BuildItem["kind"];
  position: BuildPosition;
}[];

export function BuildDemoProducts() {
  const edits = useBuildDemoEdits();
  if (!edits) return null;
  return (
    <ul className="grid gap-gutter-md md:grid-cols-3">
      {products.map(({ id, name, kind, position }) => {
        const added = edits.ids.includes(id);
        return (
          <li
            key={id}
            className="space-y-gutter-sm rounded-lg border border-outline-variant p-gutter-md"
          >
            <h2 className="text-title-md">{name}</h2>
            <Button
              disabled={edits.busy}
              aria-label={added ? `Adicionado: ${name}` : `Adicionar ${name}`}
              onClick={(event) => {
                if (added) edits.open(event.currentTarget, id);
                else
                  edits.add(
                    { modelId: id, kind, mode: "buy", quantity: 1 },
                    position,
                    event.currentTarget,
                  );
              }}
            >
              {added ? "Adicionado" : `Adicionar ${name}`}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
