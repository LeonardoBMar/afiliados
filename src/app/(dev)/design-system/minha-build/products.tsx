"use client";

import { BuildProductAction } from "@/features/build/build-product-action";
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
  return (
    <ul className="grid gap-gutter-md md:grid-cols-3">
      {products.map(({ id, name, kind, position }) => {
        return (
          <li
            key={id}
            className="space-y-gutter-sm rounded-lg border border-outline-variant p-gutter-md"
          >
            <h2 className="text-title-md">{name}</h2>
            <BuildProductAction
              id={id}
              name={name}
              kind={kind}
              position={position}
              label={`Adicionar ${name}`}
            />
          </li>
        );
      })}
    </ul>
  );
}
