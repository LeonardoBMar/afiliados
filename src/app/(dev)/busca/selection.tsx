"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { BuildProductAction } from "@/features/build/build-product-action";
import { useBuildDemoEdits } from "@/features/build/development-build";
import {
  partChoiceSchema,
  simulatedAssessment,
} from "@/features/build/part-selection";
import { buildPosition } from "@/features/build/position";
import { Preview, Quantity } from "@/features/build/selection-parts";
import {
  ReferenceCost,
  SelectionReview,
} from "@/features/build/selection-review";
import { profileLabel } from "@/features/catalog/profile-labels";
import { GuidedChoice } from "@/features/guided-personalization/guided-choice";
import {
  positionDetails,
  useSelectionReference,
  validGuidedPosition,
} from "@/features/guided-personalization/use-selection-reference";
import { optionLabel } from "@/features/search/facet-labels";
import {
  BuildActionContext,
  EvaluationContext,
} from "@/features/search/part-evaluation";
import { useSelectionSession } from "@/features/search/selection-gate";
import { SelectionResults } from "@/features/search/selection-results";
import { focusNotice } from "@/lib/focus";
import { recordSearchEvent } from "@/lib/search-metrics";
import { useCandidateAssessments } from "./use-candidate-assessments";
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
  checking?: boolean;
  assess?: Assess;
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
      <p role="alert" tabIndex={-1} ref={focusNotice}>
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
export function FreeSelection({
  checking = false,
  children,
  assess,
}: FreeSelectionProps) {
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
        assess && build && build.items.length > 0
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
              assess && build && item.kind === "component"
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
  return (
    <>
      <h2 className="text-title-lg">
        {entry.origin === "guiado" ? "Guiado" : "Bancada"} ·{" "}
        {optionLabel("categoria", entry.category)}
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
  const guided = useSelectionSession()?.entry.guided;
  const { target, multiple } = position;
  if (["configuration", "desktop"].includes(item.kind)) return null;
  if (item.id === target && (!multiple || guided)) return <p>Peça atual</p>;
  const operation = target ? "Substituir" : "Selecionar";
  const candidate = selectionCandidate(item, position, !!guided);
  if (guided)
    return <GuidedChoice candidate={candidate.data} checking={checking} />;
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

function selectionCandidate(
  item: ResultItem,
  { role, target, quantity }: SelectionActionProps["position"],
  guided: boolean,
) {
  return partChoiceSchema.safeParse({
    role,
    subcategory: item.category === "cooling" ? item.subcategory : undefined,
    id: item.id,
    target,
    quantity: Number(quantity),
    offerId: guided || quantity === "1" ? item.offerId : undefined,
  });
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

function usePositionChange(revision: number) {
  const session = useSelectionSession();
  return function changePosition(id: string | undefined, quantity: string) {
    session?.update({ draft: { target: id ?? null, quantity, revision } });
  };
}
