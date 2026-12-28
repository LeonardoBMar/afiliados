"use client";
import { useId } from "react";
import { Card, CardBody } from "@/components/ui/card";
import { categoryLabels } from "@/features/catalog/category-labels";
import { componentLabel } from "@/features/catalog/desktop-facts";
import { compareCommercialTotals } from "@/features/recommendations/modality-decision";
import { formatBrlFromCents } from "@/lib/format-currency";
import { selectedOffer, totalOfChoices } from "../offers/offer-selection";
import { restoreChoices } from "../offers/restore-offers";
import { EvidenceSource } from "./guided-evidence";
import type { Configuration } from "../offers/offer-recheck";
import type { GuidedChoice } from "../schemas";
import type { GuidedSavedSelection } from "../session/guided-session";

const direction = {
  parts: "a mais pelo PC",
  desktop: "a mais pelas peças",
  tie: "",
};
const relations = {
  exact: "Mesmos componentes",
  similar: "Configuração semelhante",
  goal: "Mesmo objetivo",
};
type Props = {
  desktop: Extract<
    GuidedChoice["desktop"],
    { status: "recommended" }
  >["desktop"];
  configuration: Configuration;
  comparison: NonNullable<GuidedChoice["comparison"]>;
  selection?: GuidedSavedSelection;
};
export function PurchaseComparison(props: Props) {
  const title = useId();
  const { comparison, desktop, configuration } = props;
  const prices = currentPrices(props);
  return (
    <section className="mt-gutter-md min-w-0" aria-labelledby={title}>
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-md text-body-sm wrap-anywhere">
          <div>
            <h3 className="text-title-lg" id={title}>
              PC montado ou peças?
            </h3>
            <p className="text-primary">{relations[comparison.level]}</p>
            {comparison.level === "similar" && (
              <p>
                Armazenamento do mesmo tipo e capacidade, com modelos
                diferentes.
              </p>
            )}
          </div>
          <Prices prices={prices} />
          <Hardware configuration={configuration} comparison={comparison} />
          <p>
            {comparison.delivery} · {comparison.system}
          </p>
          <p>{performanceSummary(props)}</p>
          <details>
            <summary className="cursor-pointer py-2 font-semibold">
              Condições e evidências
            </summary>
            <div className="grid gap-2">
              <p>
                {desktop.name} · Revisão {desktop.revision} · Loja ·{" "}
                {desktop.offer.store} · Vendedor · {desktop.offer.seller}
              </p>
              <p>{comparison.peripherals}</p>
              {desktop.benchmark && (
                <div>
                  <p>
                    PC montado · {desktop.benchmark.fps} FPS médios ·{" "}
                    {desktop.benchmark.preset}
                  </p>
                  <EvidenceSource kind="medição" source={desktop.benchmark} />
                </div>
              )}

              <p>
                Garantia do PC · {comparison.warranty ?? "Não informada."}{" "}
                Consulte prazo, responsável, condições e cobertura na loja.
              </p>
              <p>
                Peças · Somente hardware. Montagem, licença e periféricos ficam
                à parte. Consulte a garantia de cada peça com o vendedor. Custos
                adicionais não informados.
              </p>
              <p>
                PC · {desktop.rationale} {comparison.methodology}{" "}
                {comparison.date}
              </p>
              <p>
                Peças · {configuration.evidence.rationale}{" "}
                {configuration.evidence.methodology}{" "}
                {configuration.evidence.date}
              </p>
            </div>
          </details>
        </CardBody>
      </Card>
    </section>
  );
}
function Prices({ prices }: { prices: ReturnType<typeof currentPrices> }) {
  return prices ? (
    <div role="status" className="grid gap-2">
      <div className="grid grid-cols-2 gap-3">
        <div>
          PC montado
          <strong className="block font-mono">
            {formatBrlFromCents(prices.desktopCents)}
          </strong>
          1 loja · 1 vendedor
        </div>
        <div>
          Peças
          <strong className="block font-mono">
            {formatBrlFromCents(prices.partsCents)}
          </strong>
          {prices.stores} {prices.stores === 1 ? "loja" : "lojas"} ·{" "}
          {prices.sellers === undefined
            ? "Vendedores não confirmados"
            : sellerCount(prices.sellers)}
        </div>
      </div>
      <p className="font-semibold">
        Diferença no PIX · {formatBrlFromCents(prices.differenceCents)}{" "}
        {direction[prices.cheaperModality]}
      </p>
      <p>
        Antes de montagem à parte, serviços e frete por destino. O custo final
        pode mudar.
      </p>
    </div>
  ) : (
    <p>Confirme as ofertas para comparar os dois totais.</p>
  );
}
function Hardware({
  configuration,
  comparison,
}: Pick<Props, "configuration" | "comparison">) {
  const pieces = configuration.items.map(({ role, name, quantity }) => ({
    label: categoryLabels[role],
    value: componentLabel(name, quantity),
  }));
  const labels = new Set([
    categoryLabels.cpu,
    categoryLabels.graphics,
    categoryLabels.memory,
    categoryLabels.storage,
    ...[...comparison.components, ...pieces].map((item) => item.label),
  ]);
  const rows = Array.from(labels, (label) => (
    <div
      key={label}
      className="grid grid-cols-2 gap-x-3 border-t border-outline-variant py-2"
    >
      <dt className="col-span-2 font-semibold">{label}</dt>
      {[comparison.components, pieces].map((items, index) => (
        <dd key={index === 0 ? "pc" : "parts"}>
          <span className="sr-only">
            {index === 0 ? "PC montado" : "Peças"}{" "}
          </span>
          {items
            .filter((item) => item.label === label)
            .map((item) => item.value)
            .join(", ") || "Não discriminado"}
        </dd>
      ))}
    </div>
  ));
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 font-semibold">
        <span>PC montado</span>
        <span>Peças</span>
      </div>
      <dl>{rows.slice(0, 4)}</dl>
      {rows.length > 4 && (
        <details>
          <summary className="cursor-pointer py-2 font-semibold">
            Demais componentes
          </summary>
          <dl>{rows.slice(4)}</dl>
        </details>
      )}
    </div>
  );
}
function currentPrices({ configuration, desktop, selection }: Props) {
  if (
    selection &&
    (selection.needsReview ||
      selection.revisionToken !== configuration.revisionToken)
  )
    return;
  const { items } = configuration;
  try {
    const choices = restoreChoices(
      items,
      selection?.choices ?? [],
      selection?.confirmedTotalCents,
    );
    const offers = items.map((part) => selectedOffer(part, choices));
    const prices = compareCommercialTotals(
      { kind: "complete", totalCents: desktop.pixCents },
      { kind: "complete", totalCents: totalOfChoices(items, choices) },
    );
    if (!prices.comparable) return;
    return {
      ...prices,
      stores: new Set(offers.map((item) => item.storeId)).size,
      sellers: offers.every((item) => item.sellerKey !== undefined)
        ? new Set(
            offers.map((item) =>
              JSON.stringify([item.storeId, item.sellerKey]),
            ),
          ).size
        : undefined,
    };
  } catch {
    return;
  }
}

function performanceSummary({ configuration, desktop, comparison }: Props) {
  if (configuration.evidence.purpose === "study-work")
    return `PC · ${desktop.rationale} Peças · ${
      configuration.evidence.rationale
    }`;
  if (!comparison.measurement)
    return "Sem protocolos comparáveis para afirmar diferença de FPS.";
  return `FPS médios no mesmo protocolo · PC ${
    comparison.measurement.desktop
  } · Peças ${comparison.measurement.parts}`;
}

function sellerCount(count: number) {
  return count === 1 ? "1 vendedor" : `${count} vendedores`;
}
