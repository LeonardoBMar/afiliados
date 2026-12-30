import { productAnchor } from "@/lib/product-navigation";
import { CompareToggle } from "./compare-products";
import { groupLabels } from "./facet-labels";
import { itemUrl, listUrl } from "./navigation";
import { PartEvaluation } from "./part-evaluation";
import { Illustration, ItemPrice } from "./product-summary";
import { facetKeys } from "./result-schemas";
import type { ResultItem } from "./result-schemas";

const sections = [
  ["mouse", "Mouses"],
  ["keyboard", "Teclados"],
  ["mousepad", "Mousepads"],
  ["headset", "Headsets"],
  ["monitor", "Monitores"],
] as const;
const shortcuts = [
  ["mouse", "peso"],
  ["keyboard", "layout"],
  ["headset", "microfone"],
  ["monitor", "painel"],
] as const;
type ShowcaseProps = { items: ResultItem[] };

type ProductProps = { item: ResultItem; featured?: boolean; preload?: boolean };
export function PeripheralShowcase({ items }: ShowcaseProps) {
  const pair = items
    .filter((item) => item.category === "mouse" && item.attributes?.peso)
    .slice(0, 2);
  const categories = ["keyboard", "headset", "monitor", "mousepad"];
  if (pair.length < 2) categories.unshift("mouse");
  const studio = categories.flatMap((category) => {
    const options = items.filter(
      (candidate) => candidate.category === category,
    );
    const item =
      options.find(
        (candidate) => Object.keys(candidate.attributes ?? {}).length,
      ) ?? options[0];
    return item ? [item] : [];
  });
  const accessory = items.find((item) => item.kind === "accessory");
  return (
    <div
      data-search-items
      data-return-url="/perifericos"
      className="grid gap-10 pt-6"
    >
      <nav
        aria-label="Categorias de periféricos"
        className="flex flex-wrap gap-2"
      >
        {sections.map(([category, name]) => (
          <a
            key={category}
            href={listUrl("", { facets: { categoria: [category] } })}
            className="inline-flex min-h-11 items-center rounded-full border border-outline-variant bg-surface-container-low px-4 text-label-lg hover:bg-surface-container-high"
          >
            {name}
          </a>
        ))}
        <a
          className="inline-flex min-h-11 items-center rounded-full border border-outline-variant px-4 text-label-lg hover:bg-surface-container-high"
          href={listUrl("", { facets: { tipo: ["accessory"] } })}
        >
          Acessórios
        </a>
      </nav>
      <Shortcuts items={items} />
      {pair.length === 2 && (
        <section
          aria-label="Comparação de mouses"
          className="relative grid gap-1 rounded-lg border border-outline-variant bg-surface-container-low p-1 lg:grid-cols-2"
        >
          <h2 className="sr-only">Comparação de mouses</h2>
          {pair.map((item, index) => (
            <Product key={item.id} item={item} featured preload={index === 0} />
          ))}
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 hidden size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-outline-variant bg-surface-container-high font-mono text-mono-sm lg:grid"
          >
            VS
          </span>
        </section>
      )}
      {studio.length > 0 && (
        <section className="grid gap-6">
          <h2 className="text-headline-md">Objetos de estúdio</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {studio.map((item) => (
              <Product key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
      {accessory && (
        <section className="grid gap-6">
          <h2 className="text-headline-md">Acessório em destaque</h2>
          <Product item={accessory} />
        </section>
      )}
    </div>
  );
}

function Shortcuts({ items }: ShowcaseProps) {
  const links = shortcuts.map(([category, key]) => {
    const value = items.find(
      (item) => item.category === category && item.attributes?.[key],
    )?.attributes?.[key];
    if (!value) return null;
    return (
      <a
        key={key}
        href={listUrl("", {
          facets: { categoria: [category], [key]: [value] },
        })}
        className="inline-flex min-h-11 items-center rounded-full border border-outline-variant bg-surface-container-high px-3 text-label-md hover:border-outline-control"
      >
        {groupLabels[key]} {value}
      </a>
    );
  });
  if (!links.some(Boolean)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-label-md text-on-surface-variant">
        Filtros técnicos
      </span>
      {links}
    </div>
  );
}

function Product({ item, featured, preload }: ProductProps) {
  return (
    <article
      id={productAnchor(item.id)}
      className={`flex min-w-0 scroll-mt-28 flex-col gap-4 rounded-md border border-outline-variant p-4 wrap-anywhere hover:border-outline-control ${featured ? "bg-surface sm:p-8" : "bg-surface-container-low"} ${item.kind === "accessory" ? "lg:flex-row lg:items-center" : ""}`}
    >
      <a
        data-model-id={item.id}
        href={itemUrl("", item)}
        className={`flex grow flex-col gap-4 rounded-md ${item.kind === "accessory" ? "sm:flex-row sm:items-center" : ""}`}
      >
        <div
          className={
            item.kind === "accessory"
              ? "w-24"
              : "order-first mx-auto w-full max-w-60"
          }
        >
          <Illustration item={item} preload={preload} />
        </div>
        <h3 className={featured ? "text-headline-md" : "text-title-md"}>
          {item.name}
        </h3>
        {item.attributes && Object.keys(item.attributes).length > 0 && (
          <dl className="flex flex-wrap gap-2 text-body-sm text-on-surface-variant">
            {facetKeys.map(
              (key) =>
                item.attributes?.[key] && (
                  <div
                    key={key}
                    className="rounded-md bg-surface-container-high px-2 py-1"
                  >
                    <dt className="text-label-sm">{groupLabels[key]}</dt>
                    <dd>{item.attributes[key]}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
        <div className={featured ? "order-first mt-auto" : "mt-auto"}>
          <ItemPrice item={item} />
        </div>
      </a>
      <div className={item.kind === "accessory" ? "lg:w-60" : undefined}>
        <PartEvaluation item={item} />
        <CompareToggle item={item} />
      </div>
    </article>
  );
}
