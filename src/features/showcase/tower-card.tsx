import { Gauge } from "lucide-react";
import { categoryIcons } from "@/components/catalog/category-icons";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import { TowerImage } from "./tower-image";
import type { Showcase } from "./schemas";
type Tower = Extract<Showcase, { status: "available" }>["cards"][number];
const components = ["cpu", "graphics", "memory", "storage"] as const;
const reasons = {
  Essencial: "Menor total no PIX",
  Equilibrada: "Melhor custo-benefício",
  Desempenho: "Maior FPS medido para o perfil",
  "Configuração disponível": "",
};
type TowerCardProps = {
  tower: Tower;
  imageSizes: string;
  simulation: boolean;
};
export function TowerCard({ tower, imageSizes, simulation }: TowerCardProps) {
  const { id, label, name, items, profile, totalCents } = tower;
  const { benchmark } = profile;
  const featured = label === "Equilibrada";

  return (
    <article
      className="h-full wrap-anywhere"
      aria-labelledby={`vitrine-${id}-nome`}
    >
      <Card tone={featured ? "highlight" : "default"} className="h-full">
        <CardHeader>
          <p
            className={
              featured
                ? "text-label-lg text-on-surface"
                : "text-label-lg text-on-surface-variant"
            }
          >
            {label}
          </p>
          <h3 className="mt-1 text-title-lg" id={`vitrine-${id}-nome`}>
            {name}
          </h3>
          <p className="text-body-sm text-on-surface-variant">
            {reasons[label] || profile.rationale}
          </p>
        </CardHeader>
        <CardBody className="grid content-start gap-gutter-md">
          <TowerImage
            sizes={imageSizes}
            key={tower.illustration}
            illustration={tower.illustration}
          />
          <TowerParts items={items} />
          {benchmark && (
            <div className="grid gap-1 rounded-md bg-surface-container p-3">
              <p className="flex items-center justify-end gap-2 font-mono text-mono-md tabular-nums">
                <Gauge size={16} aria-hidden="true" /> {benchmark.fps} FPS
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Ajuste {benchmark.preset} · {profile.resolution}
              </p>
              {simulation ? (
                <p className="text-body-sm text-on-surface-variant">
                  Fonte da medição simulada
                </p>
              ) : (
                <a
                  className="w-fit text-body-sm text-on-surface-variant underline underline-offset-2"
                  href={benchmark.source}
                >
                  Fonte da medição
                </a>
              )}
            </div>
          )}
        </CardBody>
        <div className="grid gap-1 border-t border-outline-variant pt-gutter-md text-right">
          <p className="font-mono text-mono-lg wrap-anywhere tabular-nums">
            {formatBrlFromCents(totalCents)}
          </p>
          <p className="text-body-sm text-on-surface-variant">
            Total das peças no PIX, sem frete, montagem ou sistema operacional.
          </p>
        </div>
      </Card>
    </article>
  );
}
function TowerParts({ items }: { items: Tower["items"] }) {
  return (
    <dl className="grid">
      {components.map((role) => {
        const label = role === "graphics" ? "Vídeo" : fullCategoryLabels[role];
        const item = items.find(({ model }) => model.role === role);
        const Icon =
          role === "graphics" && !item
            ? categoryIcons.monitor
            : categoryIcons[role];
        const value = item
          ? `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.model.name}`
          : "Integrado ao processador";
        return (
          <div
            key={role}
            className="grid grid-cols-2 items-start gap-2 border-b border-outline-variant py-2.5 text-body-sm"
          >
            <dt className="flex items-start gap-2 text-on-surface-variant">
              <Icon
                size={16}
                aria-hidden="true"
                className="mt-0.5 hidden shrink-0 sm:block"
              />
              <span className="wrap-anywhere">{label}</span>
            </dt>
            <dd className="text-right wrap-anywhere">{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
