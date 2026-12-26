"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { profileLabel } from "@/features/catalog/profile-labels";
import { optionLabel } from "@/features/search/facet-labels";
import {
  BuildActionContext,
  EvaluationContext,
} from "@/features/search/part-evaluation";
import { positions } from "@/features/search/selection";
import { useSelectionSession } from "@/features/search/selection-gate";
import { SelectionResults } from "@/features/search/selection-results";
import { recordSearchEvent } from "@/lib/search-metrics";
import { useCandidateAssessments } from "./use-candidate-assessments";
import { useSelectionReference } from "./use-selection-reference";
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
  children: ReactNode;
};
type ContentProps = SelectionProps & { snapshot?: BuildSnapshot };
type SelectionActionProps = {
  item: ResultItem;
  position: ReturnType<typeof positionDetails>;
  checking: boolean;
  temporary: boolean;
  onChoose: (choice: Choice) => void;
};
type FreeSelectionProps = {
  children: ReactNode;
  checking: boolean;
  assess: Assess;
};
type ReferenceProps = Pick<ActiveProps, "snapshot" | "entry"> & {
  current?: string;
};
type ActiveProps = {
  snapshot: BuildSnapshot;
  result: SearchResult;
  entry: SelectionEntry;
  checking: boolean;
  assess: Assess;
  conflict: boolean;
  onConflictChange: (value: boolean) => void;
};
export function Selection({ result, children }: SelectionProps) {
  const session = useSelectionSession();
  const snapshot = useSelectionReference(session?.entry);
  if (
    snapshot === null ||
    (snapshot &&
      session?.entry.guided &&
      !validGuidedPosition(snapshot, session.entry))
  )
    return (
      <p role="alert">
        Recomendação indisponível. Cancele a seleção e consulte novamente no
        Guiado.
      </p>
    );
  return (
    <SelectionContent snapshot={snapshot} result={result}>
      {children}
    </SelectionContent>
  );
}
function SelectionContent({ snapshot, result, children }: ContentProps) {
  const session = useSelectionSession();
  const { evaluation, retry } = useCandidateAssessments(result, snapshot);
  function assess(build: Build, id: string) {
    if (session?.entry.laboratory && session.entry.origin === "guiado")
      return simulatedAssessment(build, id, build.items);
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
  const failure =
    evaluation === null ? <AssessmentError retry={retry} /> : null;
  if (!result.filters.origin)
    return (
      <FreeSelection checking={!evaluation} assess={assess}>
        {failure}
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
  if (failure) return failure;
  return (
    <ActiveSelection
      conflict={conflict}
      checking={evaluation === undefined}
      onConflictChange={setConflict}
      key={snapshot.build.editRevision}
      snapshot={snapshot}
      entry={session.entry}
      result={result}
      assess={assess}
    />
  );
}
function AssessmentError({ retry }: { retry: () => void }) {
  return (
    <div role="alert">
      Falha ao conferir alternativas.{" "}
      <Button onClick={retry}>Reavaliar alternativas</Button>
    </div>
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
  const { multiple, lines, target, current, quantity } = position;
  const [choice, setChoice] = useState<Choice>();

  const changePosition = usePositionChange(build.editRevision);
  const temporary = entry.origin === "guiado";
  function complete(next: Build) {
    setChoice(undefined);
    session?.finish(
      <Preview
        preview={next}
        label={optionLabel("categoria", entry.category)}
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
          if (entry.guided)
            return item.id === target ? <p>Peça atual</p> : null;
          return (
            <SelectionAction
              checking={props.checking}
              item={item}
              position={position}
              temporary={temporary}
              onChoose={(next) => {
                onConflictChange(false);
                setChoice(next);
              }}
            />
          );
        },
        assess: (id) => assess(build, id),
      }}
    >
      {props.conflict && (
        <p role="alert">A montagem mudou. Confira antes de repetir.</p>
      )}
      <ReferenceDetails
        snapshot={snapshot}
        entry={entry}
        current={current?.name}
      />
      {multiple && !entry.guided && (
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
            const row = position.returnToRow ? choice.id : undefined;
            session.committed({ snapshot, row });
            recordSearchEvent(target ? "replacement" : "addition");
          }}
          onCancel={() => setChoice(undefined)}
          onComplete={complete}
        />
      )}
    </SelectionResults>
  );
}

function ReferenceDetails({ snapshot, entry, current }: ReferenceProps) {
  const { build } = snapshot;
  const label = optionLabel("categoria", entry.category);
  return (
    <>
      <h2 className="text-title-lg">
        {entry.origin === "guiado" ? "Guiado" : "Bancada"} · {label}
      </h2>
      <p>Peça atual · {current ?? "Posição livre"}</p>
      {entry.guided && build.profile && (
        <p>
          {profileLabel(build.profile)} · Recomendação temporária. A Minha Build
          permanece inalterada.
        </p>
      )}
      <ReferenceCost snapshot={snapshot} />
    </>
  );
}
function SelectionAction({
  checking,
  item,
  position,
  temporary,
  onChoose,
}: SelectionActionProps) {
  const { role, target, multiple, quantity } = position;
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
function validGuidedPosition(snapshot: BuildSnapshot, entry: SelectionEntry) {
  const { lines, target, current, role, quantity } = positionDetails(
    snapshot,
    entry,
  );
  if (target) return current?.quantity === Number(quantity);
  return (
    !lines.length &&
    quantity === "1" &&
    (role === "graphics" || role === "cooling")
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
  const returnToRow = multiple && lines.some((line) => line.modelId !== target);
  return { role, multiple, lines, target, current, quantity, returnToRow };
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
function useSavedSelection(
  snapshot: BuildSnapshot | undefined,
  session: ReturnType<typeof useSelectionSession>,
) {
  const saved = session?.savedFrom;
  useEffect(() => {
    if (
      saved !== undefined &&
      snapshot &&
      snapshot !== saved.snapshot &&
      snapshot.prices.status !== "loading"
    )
      session?.finish();
  }, [saved, session, snapshot]);
  return saved !== undefined;
}
