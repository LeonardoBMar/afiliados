import Link from "next/link";
import { formatCapacity } from "@/features/catalog/capacity";
import type { PublishedProduct } from "./dal";

type VariantsProps = { product: PublishedProduct; scenario?: string };
type Variant = PublishedProduct["variants"][number];

export function Variants({ product, scenario }: VariantsProps) {
  const { variants, model } = product;
  if (variants.length < 2) return null;
  const query = scenario
    ? `?${new URLSearchParams({ cenario: scenario })}`
    : "";
  return (
    <nav aria-label="Variantes" className="grid gap-3">
      <h2 className="text-label-lg">Versões do produto</h2>
      <div className="flex flex-wrap gap-2">
        {variants.map((item) => {
          const color = "color" in item ? item.color : undefined;
          return (
            <Link
              key={item.id}
              prefetch={false}
              scroll={false}
              href={`/produto/${encodeURIComponent(item.id)}${query}`}
              aria-current={model.id === item.id ? "page" : undefined}
              className="inline-flex min-h-11 flex-wrap items-center gap-2 rounded-control border border-outline-control px-4 py-2 text-label-lg hover:bg-surface-container-high aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
            >
              {label(item)}
              {color && <span className="text-label-sm">Cor · {color}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function label(item: Variant) {
  const capacity =
    "capacityGb" in item && item.capacityGb
      ? formatCapacity(item.capacityGb)
      : undefined;
  const revision =
    "hardwareRevision" in item && item.hardwareRevision
      ? `Rev. ${item.hardwareRevision}`
      : undefined;
  const layout = "layout" in item ? item.layout?.value : undefined;
  return [capacity ?? item.name, revision, layout].filter(Boolean).join(" · ");
}
