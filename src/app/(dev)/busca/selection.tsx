"use client";
import { startTransition, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { readCandidateAssessments } from "@/features/build/actions";
import { BuildProductAction } from "@/features/build/build-product-action";
import { useBuildDemoEdits } from "@/features/build/development-build";
import { exclusive } from "@/features/build/operations";
import {
  partChoiceSchema,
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
import { positions } from "@/features/search/selection";
import { useSelectionSession } from "@/features/search/selection-gate";
import { SelectionResults } from "@/features/search/selection-results";
import { recordSearchEvent } from "@/lib/search-metrics";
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
  checking: boolean;
  multiple: boolean;
  temporary: boolean;
  quantity: string;
  onChoose: (choice: Choice) => void;
};
type FreeSelectionProps = {
  children: ReactNode;
  checking: boolean;
  assess: Assess;
};
type ActiveProps = {
  snapshot: BuildSnapshot;
  result: SearchResult;
  entry: SelectionEntry;
  checking: boolean;
  assess: Assess;
  onConflictChange: (value: boolean) => void;
};
export function Selection({ result, tower, children }: SelectionProps) {
  const { snapshot, reference } = useSelectionReference(
    tower,
    result.filters.origin === "guiado",
  );
  const session = useSelectionSession();
  const evaluation = useCandidateAssessments(result, snapshot);
  function assess(build: Build, id: string) {
    if (result.filters.origin === "guiado")
      return simulatedAssessment(build, id, reference.items);
    return (
      evaluation?.[id] ?? {
        status: "unknown" as const,
        evidence: "Sem avaliação completa para este conjunto.",
      }
    );
  }
  // A gravação substitui a revisão e desmonta os controles antes de os preços chegarem.
  const [conflict, setConflict] = useState(false);
  const saved = useSavedSelection(snapshot, session);
  if (saved) return <p role="status">Seleção salva. Atualizando preços…</p>;
  if (!result.filters.origin)
    return (
      <FreeSelection checking={evaluation === undefined} assess={assess}>
        {children}
      </FreeSelection>
    );
  if (!snapshot || snapshot.prices.status === "loading")
    return <p role="status">Conferindo a referência…</p>;
  if (!session || snapshot.prices.status === "unavailable")
    return (
      <p role="alert">Referência indisponível. Volte e tente novamente.</p>
    );
  if (staleSelection(session.entry, snapshot))
    return (
      <p role="alert">
        A montagem mudou em outra aba. Volte à Bancada e escolha novamente.
      </p>
    );
  if (evaluation === null)
    return (
      <p role="alert">
        Falha ao conferir alternativas. Cancele e tente novamente.
      </p>
    );
  return (
    <>
      {conflict && (
        <p role="alert">A montagem mudou. Confira antes de repetir.</p>
      )}
      <ActiveSelection
        checking={evaluation === undefined}
        onConflictChange={setConflict}
        key={snapshot.build.editRevision}
        snapshot={snapshot}
        entry={session.entry}
        result={result}
        assess={assess}
      />
    </>
  );
}
function FreeSelection({ checking, children, assess }: FreeSelectionProps) {
  const edits = useBuildDemoEdits();
  const build = edits?.snapshot.build;
  const notice = (
    <div className="max-h-28 shrink-0 overflow-auto">
      <div ref={edits?.noticeTarget} />
      {edits?.feedback && <p role="status">{edits.feedback}</p>}
    </div>
  );
  return (
    <EvaluationContext
      value={
        build && build.items.length > 0
          ? {
              assess(id) {
                return assess(build, id);
              },
            }
          : null
      }
    >
      <BuildActionContext
        value={{
          action(item, placement) {
            return productAction(
              item,
              placement,
              build && item.kind === "component"
                ? assess(build, item.id)
                : undefined,
              checking,
            );
          },
          notice,
        }}
      >
        {children}
      </BuildActionContext>
    </EvaluationContext>
  );
}
function ActiveSelection(props: ActiveProps) {
  const { snapshot, entry, result, assess, onConflictChange } = props;
  const session = useSelectionSession();
  const { build, prices } = snapshot;
  const position = positionDetails(snapshot, entry);
  const { role, multiple, lines, target, current, quantity } = position;
  const [choice, setChoice] = useState<Choice>();

  const changePosition = usePositionChange(build.editRevision);
  const temporary = entry.origin === "guiado";
  const label = optionLabel("categoria", entry.category);
  function complete(next: Build) {
    setChoice(undefined);
    session?.finish(
      <Preview
        preview={next}
        label={label}
        models={result.items}
        lines={prices.status === "available" ? prices.items : []}
      />,
    );
  }
  return (
    <SelectionResults
      result={result}
      selection={{
        action(item) {
          return (
            <SelectionAction
              checking={props.checking}
              item={item}
              role={role}
              target={target}
              multiple={multiple}
              temporary={temporary}
              quantity={quantity}
              onChoose={(next) => {
                onConflictChange(false);
                setChoice(next);
              }}
            />
          );
        },
        assess(id) {
          return assess(build, id);
        },
      }}
    >
      <h2 className="text-title-lg">
        {temporary ? "Guiado · Torre A simulada" : "Bancada"} · {label}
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
          onConflict={() => onConflictChange(true)}
          key={choice.id}
          onCommitted={() => {
            session.committed(snapshot);
            recordSearchEvent(target ? "replacement" : "addition");
          }}
          onCancel={() => setChoice(undefined)}
          onComplete={complete}
        />
      )}
    </SelectionResults>
  );
}

function SelectionAction({
  checking,
  item,
  role,
  target,
  multiple,
  temporary,
  quantity,
  onChoose,
}: SelectionActionProps) {
  if (item.kind === "configuration" || item.kind === "desktop") return null;
  if (item.id === target && !multiple) return <p>Peça atual</p>;
  const operation = target ? "Substituir" : "Selecionar";
  const candidate = partChoiceSchema.safeParse({
    role,
    subcategory: item.category === "cooling" ? item.subcategory : undefined,
    id: item.id,
    target,
    quantity: Number(quantity),
    offerId: quantity === "1" ? item.offerId : undefined,
  });
  return (
    <Button
      size="sm"
      disabled={checking || !candidate.success}
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        if (candidate.success) onChoose(candidate.data);
      }}
    >
      {temporary ? "Trocar" : operation}
    </Button>
  );
}

function productAction(
  { id, name, kind, category, subcategory, offerId }: ResultItem,
  placement: "card" | "table",
  assessment: ReturnType<Assess> | undefined,
  checking: boolean,
) {
  if (kind === "configuration" || kind === "desktop") return null;
  return (
    <BuildProductAction
      assessment={assessment}
      checking={checking}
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
  const multiple = !exclusive(role === "monitor" ? "peripheral" : role);
  const lines = positionsFor(prices, role);
  const draft = currentDraft(entry, build);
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

function currentDraft(entry: SelectionEntry, build: Build) {
  return entry.draft?.revision === build.editRevision ? entry.draft : undefined;
}
function staleSelection(entry: SelectionEntry, snapshot: BuildSnapshot) {
  return (
    entry.revision !== undefined &&
    entry.revision !== snapshot.build.editRevision
  );
}
function useCandidateAssessments(
  { items }: SearchResult,
  snapshot?: BuildSnapshot,
) {
  const entry = useSelectionSession()?.entry;
  const build = snapshot?.build;
  const { draft, origin } = entry ?? {};
  const { quantity: raw = "1", target } = draft ?? {};
  const quantity = Number(raw);
  const request = useMemo(() => {
    if (
      !build ||
      origin === "guiado" ||
      (!origin && !build.items.length) ||
      !partChoiceSchema.shape.quantity.safeParse(quantity).success
    )
      return;
    const ids = items
      .filter((item) => item.kind === "component")
      .map((item) => item.id);
    if (ids.length) return { build, ids, quantity, target };
  }, [origin, build, items, quantity, target]);
  const [response, setResponse] = useState<{
    request: typeof request;
    data: Awaited<ReturnType<typeof readCandidateAssessments>>;
  }>();
  useEffect(() => {
    if (!request) return;
    let active = true;
    startTransition(async () => {
      const data = await readCandidateAssessments(
        request.build,
        request.ids,
        request.quantity,
        request.target ?? undefined,
      ).catch(() => null);
      if (active) setResponse({ request, data });
    });
    return () => {
      active = false;
    };
  }, [request]);
  if (!request) return {};
  if (response?.request === request) return response.data;
}
function useSavedSelection(
  snapshot: BuildSnapshot | undefined,
  session: ReturnType<typeof useSelectionSession>,
) {
  const saved = session?.savedFrom;
  useEffect(() => {
    if (
      saved !== undefined &&
      snapshot &&
      snapshot !== saved &&
      snapshot.prices.status !== "loading"
    )
      session?.finish();
  }, [saved, session, snapshot]);
  return saved !== undefined;
}
