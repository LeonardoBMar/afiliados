import { specificationRows } from "./specification-rows";
import type { PublishedProduct } from "./dal";
type ProductSpecificationsProps = { model: PublishedProduct["model"] };

export function ProductSpecifications({ model }: ProductSpecificationsProps) {
  const rows = specificationRows(model);
  const description =
    "specifications" in model ? model.specifications : undefined;
  const sources = groupSources(rows);
  return (
    <section
      aria-labelledby="ficha"
      className="grid min-w-0 gap-4 wrap-anywhere"
    >
      <h2 id="ficha" className="text-title-md">
        Ficha técnica
      </h2>
      <dl className="divide-y divide-outline-variant text-body-sm">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-wrap justify-between gap-2 py-3"
          >
            <dt className="text-on-surface-variant">{label}</dt>
            <dd className="min-w-0">{value ?? "Não informado"}</dd>
          </div>
        ))}
      </dl>
      {description && (
        <p className="text-body-sm">
          {description.summary} {description.detail}
        </p>
      )}
      {sources.size > 0 && (
        <details
          key={model.id}
          className="rounded-md border border-outline-variant bg-surface-container-low px-4 text-body-sm"
        >
          <summary className="min-h-11 cursor-pointer py-3 text-label-lg text-primary">
            Consultar fontes
          </summary>
          <ul className="grid gap-3 pt-3 pb-4">
            {Array.from(sources, ([reference, labels]) => (
              <li key={reference}>
                {reference}
                <p className="text-on-surface-variant">
                  {Array.from(labels).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function groupSources(rows: ReturnType<typeof specificationRows>) {
  const groups = new Map<string, Set<string>>();
  for (const { label, sources } of rows) {
    for (const source of sources ?? []) {
      if (!source) continue;
      const origin = source.kind === "manufacturer" ? "Fabricante" : "Manual";
      const reference = `${origin} · ${source.reference}`;
      const labels = groups.get(reference) ?? new Set<string>();
      groups.set(reference, labels.add(label));
    }
  }
  return groups;
}
