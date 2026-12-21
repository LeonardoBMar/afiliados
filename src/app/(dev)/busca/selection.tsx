"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  partChoice,
  simulatedAssessment,
} from "@/features/build/part-selection";
import {
  ReferenceCost,
  SelectionReview,
} from "@/features/build/selection-review";
import { useSelectionReference } from "@/features/build/use-selection-reference";
import { optionLabel } from "@/features/search/facet-labels";
import { EvaluationContext } from "@/features/search/part-evaluation";
import { positions, selectionActive } from "@/features/search/selection";
import { useSelectionSession } from "@/features/search/selection-gate";
import { SelectionResults } from "@/features/search/selection-results";
import type { BuildSnapshot } from "@/features/build/local-store";
import type { Assess, Choice } from "@/features/build/part-selection";
import type { Build } from "@/features/build/schemas";
import type {
  ResultItem,
  SearchResult,
} from "@/features/search/result-schemas";
import type { SelectionEntry } from "@/features/search/selection";
import type { ReactNode } from "react";

type SelectionProps = {
  result: SearchResult;
  tower: { modelId: string; quantity: number }[];
  children: ReactNode;
};
type SelectionActionProps = {
  item: ResultItem;
  role: Choice["role"];
  target?: string;
  multiple: boolean;
  temporary: boolean;
  quantity: string;
  setChoice: (choice: Choice) => void;
};
type ActiveProps = {
  snapshot: BuildSnapshot;
  result: SearchResult;
  entry: SelectionEntry;
  assess: Assess;
};
type Lines = Extract<BuildSnapshot["prices"], { status: "available" }>["items"];
type QuantityProps = {
  lines: Lines;
  target?: string;
  quantity: string;
  setTarget: (value: string | undefined) => void;
  setQuantity: (value: string) => void;
};
type PreviewProps = {
  preview: Build;
  entry: SelectionEntry;
  models: ResultItem[];
  lines: Lines;
};
export function Selection({ result, tower, children }: SelectionProps) {
  const { snapshot, reference } = useSelectionReference(
    tower,
    result.filters.origin === "guiado",
  );
  function assess(build: Build, id: string) {
    return simulatedAssessment(build, id, reference.items);
  }
  const session = useSelectionSession();
  if (!result.filters.origin) {
    const build = snapshot?.build;
    return (
      <EvaluationContext
        value={
          build?.items.length
            ? {
                assess(id) {
                  return assess(build, id);
                },
              }
            : null
        }
      >
        {children}
      </EvaluationContext>
    );
  }
  if (!snapshot || snapshot.prices.status === "loading")
    return <p role="status">Conferindo a referência…</p>;
  const entry = session?.entry;
  if (!entry || snapshot.prices.status === "unavailable")
    return (
      <p role="alert">Referência indisponível. Volte e tente novamente.</p>
    );
  return (
    <ActiveSelection
      key={snapshot.build.editRevision}
      snapshot={snapshot}
      entry={entry}
      result={result}
      assess={assess}
    />
  );
}
function ActiveSelection({ snapshot, entry, result, assess }: ActiveProps) {
  const session = useSelectionSession();
  const { build, prices } = snapshot;
  const role = positions[entry.category];
  const multiple = role === "memory" || role === "storage";
  const lines = positionsFor(prices, role);
  const [target, setTarget] = useState(lines[0]?.modelId);
  const current = lines.find((row) => row.modelId === target);
  const [quantity, setQuantity] = useState(() =>
    String(current?.quantity ?? 1),
  );
  const [choice, setChoice] = useState<Choice>();

  const temporary = entry.origin === "guiado";
  function complete(next: Build) {
    setChoice(undefined);
    session?.finish(
      temporary ? (
        <Preview
          preview={next}
          entry={entry}
          models={result.items}
          lines={prices.status === "available" ? prices.items : []}
        />
      ) : undefined,
    );
  }
  return (
    <SelectionResults
      result={result}
      selection={{
        action(item) {
          return (
            <SelectionAction
              item={item}
              role={role}
              target={target}
              multiple={multiple}
              temporary={temporary}
              quantity={quantity}
              setChoice={setChoice}
            />
          );
        },
        assess(id) {
          return assess(build, id);
        },
      }}
    >
      <h2 className="text-title-lg">
        {temporary ? "Guiado · Torre A" : "Bancada"} simulada ·{" "}
        {optionLabel("categoria", entry.category)}
      </h2>
      <p>Peça atual · {current?.name ?? "Posição livre"}</p>
      <ReferenceCost snapshot={snapshot} />
      {multiple && (
        <Quantity
          lines={lines}
          target={target}
          quantity={quantity}
          setTarget={setTarget}
          setQuantity={setQuantity}
        />
      )}
      {choice && (
        <SelectionReview
          snapshot={snapshot}
          choice={choice}
          assessment={assess(build, choice.id)}
          temporary={temporary}
          valid={() =>
            selectionActive(result.filters)?.expires === entry.expires
          }
          cancel={() => setChoice(undefined)}
          complete={complete}
        />
      )}
    </SelectionResults>
  );
}

function SelectionAction({
  item,
  role,
  target,
  multiple,
  temporary,
  quantity,
  setChoice,
}: SelectionActionProps) {
  if (item.kind !== "component" || item.category !== role) return null;
  if (item.id === target && !multiple) return <p>Peça atual</p>;
  const operation = target ? "Substituir" : "Selecionar";
  const candidate = partChoice.safeParse({
    role,
    id: item.id,
    target,
    quantity: Number(quantity),
    offerId: quantity === "1" ? item.offerId : undefined,
  });
  return (
    <Button
      size="sm"
      disabled={!candidate.success}
      onClick={() => {
        if (candidate.success) setChoice(candidate.data);
      }}
    >
      {temporary ? "Trocar" : operation}
    </Button>
  );
}
function Quantity({
  lines,
  target,
  quantity,
  setTarget,
  setQuantity,
}: QuantityProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <label>
        Posição
        <select
          className="block w-full max-w-full rounded-control border border-outline-control bg-surface p-2"
          value={target ?? ""}
          onChange={(event) => {
            const id = event.currentTarget.value;
            setTarget(id || undefined);
            setQuantity(
              String(lines.find((row) => row.modelId === id)?.quantity ?? 1),
            );
          }}
        >
          <option value="">Adicionar outro modelo</option>
          {lines.map((line) => (
            <option key={line.modelId} value={line.modelId}>
              Trocar {line.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Quantidade
        <input
          className="block w-24 rounded-control border border-outline-control bg-surface p-2"
          type="number"
          min="1"
          step="1"
          value={quantity}
          onChange={(event) => setQuantity(event.currentTarget.value)}
        />
      </label>
    </div>
  );
}
function Preview({ preview, entry, models, lines }: PreviewProps) {
  return (
    <section className="space-y-3 rounded-lg border border-outline-control bg-surface-container-low p-5">
      <h2
        className="text-title-lg"
        ref={(node) => {
          node?.focus();
        }}
        tabIndex={-1}
      >
        Bancada simulada · {optionLabel("categoria", entry.category)}
      </h2>
      <p>Troca temporária. Sua Minha Build foi preservada.</p>
      {preview.items.map((row) => (
        <p key={row.modelId}>
          {row.quantity} ×{" "}
          {models.find((i) => i.id === row.modelId)?.name ??
            lines.find((i) => i.modelId === row.modelId)?.name ??
            row.modelId}
        </p>
      ))}
      <a className="underline" href="/design-system/minha-build">
        Voltar à demonstração
      </a>
    </section>
  );
}
function positionsFor(prices: BuildSnapshot["prices"], role: Choice["role"]) {
  if (prices.status !== "available") return [];
  return prices.items.filter(
    (row) =>
      row.position && "role" in row.position && row.position.role === role,
  );
}
