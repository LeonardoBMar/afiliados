import Link from "next/link";
import { FragmentFocus } from "@/components/fragment-focus";
import { formatCapacity } from "@/features/catalog/capacity";
import { formatTechnicalValue } from "@/features/catalog/specifications";
import { productUrl } from "@/lib/product-navigation";
import type { PublishedProduct } from "./dal";

type VariantsProps = {
  product: PublishedProduct;
  scenario?: string;
  returnId?: string;
};
type Variant = PublishedProduct["variants"][number];

export function Variants({ product, scenario, returnId }: VariantsProps) {
  const { variants, model } = product;
  if (variants.length < 2) return null;
  return (
    <nav aria-label="Variantes" className="grid gap-3">
      <FragmentFocus sectionIds={[variantAnchor(model.id)]} />
      <h2 className="text-label-lg">Versões do produto</h2>
      <div className="flex flex-wrap gap-2">
        {variants.map((item) => {
          const active = model.id === item.id;
          const selection =
            active && product.searchOffer
              ? product.offerGroups[0]?.best.selection
              : undefined;
          const href = productUrl(item.id, scenario, returnId, selection);
          const color = "color" in item ? item.color : undefined;
          return (
            <Link
              key={item.id}
              prefetch={false}
              scroll={false}
              id={active ? variantAnchor(model.id) : undefined}
              href={active ? href : `${href}#${variantAnchor(item.id)}`}
              aria-current={active ? "page" : undefined}
              className="inline-flex min-h-11 scroll-mt-24 flex-wrap items-center gap-2 rounded-control border border-outline-control px-4 py-2 text-label-lg hover:bg-surface-container-high aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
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

function variantAnchor(modelId: string) {
  return `variante-${encodeURIComponent(modelId)}`;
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
  const layout =
    "layout" in item ? formatTechnicalValue(item.layout) : undefined;
  return [capacity ?? item.name, revision, layout].filter(Boolean).join(" · ");
}
