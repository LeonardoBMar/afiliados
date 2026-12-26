"use client";
import { Box } from "lucide-react";
import Image from "next/image";
import { FragmentFocus } from "@/components/fragment-focus";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import { BuildLineActions, lineStatus } from "./build-panel-content";
import { exclusive, slotFor } from "./operations";
import { Choose } from "./workbench-choice";
import { OtherOffers, Purchase } from "./workbench-offers";
import type { BuildSnapshot } from "./local-store";
import type { WorkbenchEditor } from "./use-workbench-editor";
import type { Slot } from "./workbench-choice";
import type { Diagnosis } from "./workbench-diagnosis";
export type Prices = Extract<BuildSnapshot["prices"], { status: "available" }>;
type Line = Prices["items"][number];
const order = [
  "cpu",
  "cooling",
  "motherboard",
  "memory",
  "storage",
  "graphics",
  "case",
  "powerSupply",
  "fan",
  "monitor",
  "peripheral",
  "accessory",
  "unknown",
] as const satisfies readonly Slot[];
const labels = {
  ...fullCategoryLabels,
  cooling: "Cooler",
  memory: "Memória RAM",
  peripheral: "Periféricos",
  unknown: "Sem categoria",
};
type TableProps = {
  editor: WorkbenchEditor;
  items: Line[];
  report?: Diagnosis;
  onPreview: (id: string, trigger: HTMLButtonElement) => void;
  onCheck: (id: string) => void;
};
type MemoryKitProps = {
  kit?: Diagnosis["evidence"]["memory"]["memory"][number];
};
type PriceCellsProps = { line: Line; offer: Line["offer"] };
type RowProps = Pick<TableProps, "editor" | "onPreview" | "onCheck"> & {
  canCheck: boolean;
  line: Line;
  slot: Slot;
  report?: Diagnosis;
  conflict: boolean;
};
const cell = "px-4 py-3";
const columns = [
  "Componente",
  "Seleção",
  "Qtd.",
  "Preço no PIX",
  "Loja",
  "Ações",
];
type PositionLinksProps = { grouped: Map<Slot, Line[]>; report?: Diagnosis };
export function unpriced(
  { build }: BuildSnapshot,
  report?: Diagnosis | null,
): Prices["items"] {
  const models = new Map(
    report?.identities?.map((model) => [model.modelId, model]),
  );
  return build.items.map((item) => {
    const model = models.get(item.modelId);
    return {
      ...item,
      ...model,
      alternatives: [],
      name: model?.name,
      status: item.mode === "reuse" ? "owned" : "unpriced",
    };
  });
}
export function WorkbenchTable({
  items,
  editor,
  report,
  onPreview,
  onCheck,
}: TableProps) {
  const grouped = Map.groupBy(items, slotOf);
  const assessed = new Set(report?.occurrences.flatMap((c) => c.modelIds));
  const conflicts = new Set(
    report?.occurrences
      .filter((c) => c.status === "conflict")
      .flatMap((c) => c.modelIds),
  );
  return (
    <>
      <FragmentFocus
        sectionIds={[
          ...order.map((slot) => `posicao-${slot}`),
          ...items.map(({ modelId }) => `linha-${modelId}`),
        ]}
      />
      <PositionLinks grouped={grouped} report={report} />
      <div className="overflow-clip rounded-lg border border-outline-variant bg-surface-container-low">
        <table
          aria-label="Componentes da montagem"
          className="block w-full text-left text-body-md md:table"
        >
          <TableHead />
          {order.map((slot) => {
            const lines = grouped.get(slot);
            if (!lines && slot === "unknown") return null;
            return (
              <tbody
                key={slot}
                id={`posicao-${slot}`}
                tabIndex={-1}
                className="block scroll-mt-48 md:table-row-group"
              >
                {slot === "fan" && (
                  <tr className="block md:table-row">
                    <th
                      colSpan={6}
                      scope="rowgroup"
                      className="block bg-surface-container px-4 py-3 text-label-sm text-on-surface-variant md:table-cell"
                    >
                      Opcionais
                    </th>
                  </tr>
                )}
                {lines ? (
                  lines.map((line) => (
                    <SelectedRow
                      key={line.modelId}
                      editor={editor}
                      canCheck={
                        line.kind === "component" && assessed.has(line.modelId)
                      }
                      line={line}
                      slot={slot}
                      report={report}
                      conflict={conflicts.has(line.modelId)}
                      onPreview={onPreview}
                      onCheck={onCheck}
                    />
                  ))
                ) : (
                  <EmptyRow slot={slot} report={report} />
                )}
                {lines && <AddAnother slot={slot} />}
              </tbody>
            );
          })}
        </table>
      </div>
    </>
  );
}
function ProductName({
  line,
  onPreview,
}: Pick<RowProps, "line" | "onPreview">) {
  const { name, status, thumbnail, modelId } = line;
  const available = name && status !== "archived" && status !== "missing";
  return (
    <>
      {" "}
      {available ? (
        <button
          type="button"
          data-preview={modelId}
          aria-label={`Visão rápida de ${name}`}
          className="flex w-full items-center gap-3 text-left text-label-lg hover:underline"
          onClick={(event) => onPreview(modelId, event.currentTarget)}
        >
          <span className="grid size-13 shrink-0 place-items-center rounded-md bg-surface-container-high">
            {thumbnail ? (
              <Image
                src={thumbnail}
                alt=""
                width={52}
                height={52}
                className="object-contain"
              />
            ) : (
              <Box size={22} aria-hidden="true" />
            )}
          </span>
          {name}
        </button>
      ) : (
        (name ?? "Item da montagem")
      )}
    </>
  );
}
function SelectedRow({
  editor,
  canCheck,
  line,
  slot,
  onPreview,
  onCheck,
  conflict,
  report,
}: RowProps) {
  const { modelId, status } = line;
  const offer = status === "priced" ? line.offer : undefined;

  return (
    <>
      <tr
        id={`linha-${modelId}`}
        tabIndex={-1}
        className="grid scroll-mt-48 grid-cols-2 items-center border-t border-outline-variant bg-surface-container-low md:table-row"
      >
        <th
          scope="row"
          className={`${cell} col-span-2 text-left text-label-md text-info`}
        >
          {labels[slot]}
        </th>
        <td className={`${cell} col-span-2 wrap-anywhere`}>
          <ProductName line={line} onPreview={onPreview} />
          <MemoryKit
            kit={report?.evidence.memory.memory.find(
              (part) => part.modelId === modelId,
            )}
          />
          {!offer && (
            <span className="block text-body-sm text-on-surface-variant">
              {lineStatus[status]}
            </span>
          )}
        </td>
        <PriceCells line={line} offer={offer} />
        <td
          className={`${cell} col-span-2 text-right md:w-48 lg:w-72 xl:w-80 [&>div]:md:justify-end`}
        >
          <BuildLineActions
            {...editor}
            item={line}
            name={line.name ?? labels[slot]}
            allowReuse
            allowQuantity={allowsMultiple(slot)}
          />
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            {" "}
            {offer && (
              <Purchase
                line={line}
                offer={offer}
                report={report}
                busy={editor.busy}
              />
            )}
            <Choose slot={slot} target={line} label={labels[slot]} />
            {canCheck && (
              <button
                type="button"
                className="min-h-11 text-label-md underline underline-offset-4"
                onClick={() => onCheck(modelId)}
              >
                {conflict ? "Conflito" : "Verificar"}
              </button>
            )}
          </div>{" "}
        </td>
      </tr>
      <OtherOffers line={line} editor={editor} report={report} />
    </>
  );
}
function EmptyRow({ slot, report }: { slot: Slot; report?: Diagnosis }) {
  const graphics =
    slot === "graphics" && report?.composition.integratedGraphics;
  const cooler = slot === "cooling" && report?.composition.includedCooling;
  return (
    <tr className="grid grid-cols-1 items-center border-t border-outline-variant md:table-row">
      <th
        scope="row"
        className="px-4 pt-3 text-left text-label-md text-info md:py-3"
      >
        {labels[slot]}
      </th>
      <td colSpan={5} className="px-4 py-1.5">
        {graphics && <span className="mr-4">Vídeo integrado</span>}
        {cooler && <span className="mr-4">Cooler incluído</span>}
        {slot !== "unknown" && (
          <Choose
            slot={slot}
            label={`${graphics || cooler ? "Alternativas" : "Escolher"} ${labels[slot]}`}
          />
        )}
      </td>
    </tr>
  );
}
function PositionLinks({ grouped, report }: PositionLinksProps) {
  function label(slot: Slot) {
    if (slot === "cooling" && report?.composition.includedCooling)
      return "Incluído";
    if (slot === "graphics" && report?.composition.integratedGraphics)
      return "Integrada";
    return grouped.get(slot)?.length ?? "Vazio";
  }
  return (
    <details className="md:hidden">
      <summary className="cursor-pointer py-3 text-label-lg">
        Ir para componente
      </summary>
      <nav aria-label="Posições da montagem" className="grid grid-cols-2 gap-2">
        {order
          .filter((slot) => slot !== "unknown" || grouped.has(slot))
          .map((slot) => (
            <a
              className="flex min-h-11 items-center rounded-control border border-outline-variant px-2 text-body-sm wrap-anywhere"
              key={slot}
              href={`#posicao-${slot}`}
            >
              {labels[slot]} · {label(slot)}
            </a>
          ))}
      </nav>
    </details>
  );
}
function TableHead() {
  return (
    <thead className="sr-only bg-surface-container text-label-sm text-on-surface-variant md:not-sr-only md:table-header-group">
      <tr>
        {columns.map((title) => (
          <th
            key={title}
            scope="col"
            className="px-4 py-3 last:text-right nth-4:text-right"
          >
            {title}
          </th>
        ))}
      </tr>
    </thead>
  );
}
function AddAnother({ slot }: Pick<RowProps, "slot">) {
  if (!allowsMultiple(slot)) return null;
  return (
    <tr className="block md:table-row">
      <td colSpan={6} className="block px-4 md:table-cell">
        {slot !== "unknown" && (
          <Choose slot={slot} label={`Adicionar outro · ${labels[slot]}`} />
        )}
      </td>
    </tr>
  );
}
function MemoryKit({ kit }: MemoryKitProps) {
  if (kit?.slots === undefined) return null;
  return (
    <p className="text-body-sm">
      {kit.quantity} × {kit.unitsPerKit} módulos · {kit.slots} slots
      {kit.capacityGb !== undefined && ` · ${kit.capacityGb} GB`}
    </p>
  );
}
function PriceCells({ line, offer }: PriceCellsProps) {
  return (
    <>
      <td className={cell}>
        <span className="md:hidden">Qtd. </span>
        {line.quantity}
      </td>
      <td className={`${cell} text-right font-mono wrap-anywhere tabular-nums`}>
        {offer ? formatBrlFromCents(offer.pixCents) : "—"}
      </td>
      <td
        className={`${cell} text-body-sm wrap-anywhere text-on-surface-variant`}
      >
        {offer?.store}
        {offer && !offer.directSale && (
          <span className="block">{offer.seller}</span>
        )}
      </td>
    </>
  );
}
function slotOf(line: Line): Slot {
  if (line.category === "monitor") return "monitor";
  return line.position ? slotFor(line.position) : "unknown";
}
function allowsMultiple(slot: Slot) {
  return (
    slot !== "unknown" && !exclusive(slot === "monitor" ? "peripheral" : slot)
  );
}
