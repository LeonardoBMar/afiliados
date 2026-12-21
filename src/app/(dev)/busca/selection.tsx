"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BuildProductAction } from "@/features/build/build-product-action";
import { useBuildDemoEdits } from "@/features/build/development-build";
import {
  partChoice,
  simulatedAssessment,
} from "@/features/build/part-selection";
import { buildPosition } from "@/features/build/position";
import {
  positionsFor,
  Preview,
  Quantity,
} from "@/features/build/selection-parts";
import {
  ReferenceCost,
  SelectionReview,
} from "@/features/build/selection-review";
import { useSelectionReference } from "@/features/build/use-selection-reference";
import { optionLabel } from "@/features/search/facet-labels";
import {
  BuildActionContext,
  EvaluationContext,
} from "@/features/search/part-evaluation";
import { recordSearchEvent } from "@/features/search/search-metrics";
import { positions } from "@/features/search/selection";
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
        <FreeSelection>{children}</FreeSelection>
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
function FreeSelection({ children }: { children: ReactNode }) {
  const edits = useBuildDemoEdits();
  const notice = (
    <div className="max-h-28 shrink-0 overflow-auto">
      <div ref={edits?.noticeTarget} />
      {edits?.feedback && <p role="status">{edits.feedback}</p>}
    </div>
  );
  return (
    <BuildActionContext value={{ action: productAction, notice }}>
      {children}
    </BuildActionContext>
  );
}
function ActiveSelection({ snapshot, entry, result, assess }: ActiveProps) {
  const session = useSelectionSession();
  const { build, prices } = snapshot;
  const position = positionDetails(snapshot, entry);
  const { role, multiple, lines, target, current, quantity } = position;
  const [choice, setChoice] = useState<Choice>();

  const changePosition = usePositionChange(build.editRevision);
  const temporary = entry.origin === "guiado";
  const label = optionLabel("categoria", entry.category);
  function complete(next: Build) {
    if (!temporary) recordSearchEvent(target ? "replacement" : "addition");
    setChoice(undefined);
    session?.finish(
      temporary ? (
        <Preview
          preview={next}
          label={label}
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
        {temporary ? "Guiado · Torre A" : "Bancada"} simulada · {label}
      </h2>
      <p>Peça atual · {current?.name ?? "Posição livre"}</p>
      <ReferenceCost snapshot={snapshot} />
      {multiple && (
        <Quantity
          lines={lines}
          target={target}
          quantity={quantity}
          onChange={changePosition}
        />
      )}
      {choice && session && (
        <SelectionReview
          snapshot={snapshot}
          choice={choice}
          assessment={assess(build, choice.id)}
          temporary={temporary}
          valid={session.valid}
          committed={session.committed}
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
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        if (candidate.success) setChoice(candidate.data);
      }}
    >
      {temporary ? "Trocar" : operation}
    </Button>
  );
}

function productAction(
  { id, name, kind, category, subcategory, offerId }: ResultItem,
  placement: "card" | "table",
) {
  if (kind === "configuration" || kind === "desktop") return null;
  return (
    <BuildProductAction
      onApplied={() => recordSearchEvent("addition")}
      inlineNotice={placement === "card"}
      id={id}
      name={name}
      kind={kind}
      offerId={offerId}
      position={buildPosition(kind, category, subcategory)}
    />
  );
}
function positionDetails(
  { build, prices }: BuildSnapshot,
  entry: SelectionEntry,
) {
  const role = positions[entry.category];
  const multiple = ["memory", "storage"].includes(role);
  const lines = positionsFor(prices, role);
  const draft =
    entry.draft?.revision === build.editRevision ? entry.draft : undefined;
  const target = draft ? (draft.target ?? undefined) : lines[0]?.modelId;
  const current = lines.find((row) => row.modelId === target);
  const quantity = draft?.quantity ?? String(current?.quantity ?? 1);
  return { role, multiple, lines, target, current, quantity };
}

function usePositionChange(revision: number) {
  const session = useSelectionSession();
  return function changePosition(id: string | undefined, quantity: string) {
    session?.update({ draft: { target: id ?? null, quantity, revision } });
  };
}
