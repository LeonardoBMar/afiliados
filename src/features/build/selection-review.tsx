"use client";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { readDevelopmentBuildImpact } from "./actions";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
import { useBuildDemoEdits } from "./development-build";
import { planSelection } from "./part-selection";
import type { Command } from "./coordination";
import type { BuildSnapshot } from "./local-store";
import type { Choice } from "./part-selection";
import type { Build } from "./schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";

type Applied = Extract<ReturnType<typeof planSelection>, { status: "applied" }>;
type Review = Extract<
  ReturnType<typeof planSelection>,
  { status: "confirmation" }
>;
type SelectionReviewProps = {
  snapshot: BuildSnapshot;
  choice: Choice;
  assessment: PartAssessment;
  temporary: boolean;
  valid: () => boolean;
  onCommitted: () => void;
  onConflict: () => void;
  onCancel: () => void;
  onComplete: (next: Build) => void;
};
type Quote = Awaited<ReturnType<typeof readDevelopmentBuildImpact>>;
type Request =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; quote: Quote };
type ReferenceCostProps = { snapshot: BuildSnapshot };
type ReviewDialogProps = SelectionReviewProps & {
  review: Exclude<ReturnType<typeof planSelection>, { status: "applied" }>;
};
type ConfirmSelectionProps = SelectionReviewProps & {
  review: Review;
  lock: (busy: boolean) => boolean;
};
type ImmediateSelectionProps = SelectionReviewProps & { result: Applied };
export function ReferenceCost({ snapshot }: ReferenceCostProps) {
  const { build, prices } = snapshot;
  const pc = prices.status === "available" ? prices.pc : undefined;
  const known = pc?.knownCents ?? 0;
  return (
    <p className="font-mono text-mono-sm tabular-nums">
      Custo conhecido do PC · {formatBrlFromCents(known)}{" "}
      {pc?.pending ? pendingLabel(pc.pending) : ""} ·{" "}
      {build.budgetCents === undefined
        ? "Orçamento não informado"
        : `Saldo sobre o custo conhecido · ${formatBrlFromCents(build.budgetCents - known)}`}
    </p>
  );
}

export function SelectionReview(props: SelectionReviewProps) {
  const { snapshot, choice, assessment } = props;

  const [review] = useState(() =>
    planSelection(
      snapshot.build,
      choice,
      (id) =>
        snapshot.prices.status === "available"
          ? snapshot.prices.items.find((item) => item.modelId === id)?.position
          : undefined,
      { assessment, clock: () => new Date(), temporary: props.temporary },
    ),
  );
  if (review.status === "applied")
    return <ImmediateSelection {...props} result={review} />;
  return <ReviewDialog {...props} review={review} />;
}
function ReviewDialog(props: ReviewDialogProps) {
  const { review, onCancel } = props;
  const titleId = useId();
  const running = useRef(false);
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        if (!running.current) onCancel();
      }}
      className="fixed inset-0 m-auto max-h-dvh w-full max-w-md overflow-auto rounded-lg bg-surface-container p-5 text-on-surface"
    >
      <h2 id={titleId} className="mb-2 text-title-lg">
        Revisar seleção
      </h2>
      {review.status === "confirmation" ? (
        <ConfirmSelection
          {...props}
          valid={() => !!ref.current?.open && props.valid()}
          lock={(value) => {
            if (value && running.current) return false;
            running.current = value;
            return true;
          }}
          review={review}
        />
      ) : (
        <>
          <p role="status">
            {review.status === "existing" || review.status === "unchanged"
              ? "Este modelo já está na montagem."
              : "Confira a posição e a quantidade."}
          </p>
          <Button onClick={onCancel}>Voltar</Button>
        </>
      )}
    </dialog>
  );
}
function ConfirmSelection({
  review,
  temporary,
  onComplete,
  onCancel,
  valid,
  onCommitted,
  onConflict,
  choice,
  lock,
}: ConfirmSelectionProps) {
  const store = useBuildDemoEdits();
  const request = useQuote(review);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (request.status !== "ready" || error)
    return (
      <>
        <p role="status">
          {error ||
            (request.status === "loading"
              ? "Conferindo a troca…"
              : "Não foi possível conferir os preços.")}
        </p>
        <Button onClick={onCancel}>Voltar</Button>
      </>
    );
  const { quote } = request;
  const pending = quote.impact.pc?.pending ?? 0;
  async function confirm() {
    if (!lock(true)) return;
    setBusy(true);
    try {
      if (!valid()) return;
      const next = review.decide(review.build, "confirm");
      if (next.status !== "applied") {
        setError("A montagem mudou. Confira antes de repetir.");
        return;
      }
      if (temporary) return onComplete(next.build);
      const failure = await saveChoice(store, review.build, next, {
        choice,
        valid,
        onCommitted,
        onConflict,
      });
      if (failure && valid()) setError(failure);
    } finally {
      lock(false);
      if (valid()) setBusy(false);
    }
  }
  return (
    <>
      {quote.impact.differenceCents === undefined && <p>Diferença pendente</p>}
      {quote.impact.totalCents === undefined && <p>Total pendente</p>}
      {pending > 0 && <p>{pendingLabel(pending)}</p>}
      <BuildPanelConfirmation
        busy={busy}
        request={{
          ...review,
          labels: quote.labels,
          impact: { ...quote.impact, ...review.impact },
        }}
        onDecide={(decision) => {
          if (decision === "cancel") onCancel();
          else void confirm();
        }}
      />
    </>
  );
}

function ImmediateSelection({
  snapshot,
  result,
  choice,
  valid,
  onCommitted,
  onConflict,
  onCancel,
}: ImmediateSelectionProps) {
  const store = useBuildDemoEdits();
  const [failure, setFailure] = useState("");
  const apply = useEffectEvent(async (signal: AbortSignal) => {
    function active() {
      return !signal.aborted && valid();
    }
    if (!active()) return;
    const error = await saveChoice(store, snapshot.build, result, {
      choice,
      valid: active,
      onCommitted,
      onConflict,
    });
    if (error && active()) setFailure(error);
  });
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void apply(controller.signal);
    });
    return () => controller.abort();
  }, [result]);
  if (failure)
    return (
      <p role="alert">
        {failure} <Button onClick={onCancel}>Voltar</Button>
      </p>
    );
  return <p role="status">Salvando seleção…</p>;
}
function useQuote(review: Review) {
  const [request, setRequest] = useState<Request>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const quote = await readDevelopmentBuildImpact(
          review.build,
          review.proposedBuild,
        );
        if (!controller.signal.aborted) setRequest({ status: "ready", quote });
      } catch {
        if (!controller.signal.aborted) setRequest({ status: "failed" });
      }
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) startTransition(load);
    });
    return () => controller.abort();
  }, [review]);
  return request;
}

function pendingLabel(count: number) {
  return count === 1
    ? "· 1 item com preço pendente"
    : `· ${count} itens com preço pendente`;
}
async function saveChoice(
  store: ReturnType<typeof useBuildDemoEdits>,
  base: Build,
  next: Applied,
  {
    choice,
    valid,
    onCommitted,
    onConflict,
  }: Pick<
    SelectionReviewProps,
    "choice" | "valid" | "onCommitted" | "onConflict"
  >,
) {
  const active = store?.getStore();
  const item = next.build.items.find((row) => row.modelId === choice.id);
  if (!active || !store || !item) return "Não foi possível preparar a seleção.";
  const command: Command = choice.target
    ? { type: "replace", modelId: choice.target, item }
    : { type: "add", item };
  try {
    await active.save(next.build, base, {
      valid,
      conflict: onConflict,
      committed() {
        // A gravação já ocorreu. Os preços podem chegar depois de a tela desaparecer.
        onCommitted();
        store.record(
          { ...next, undo: () => active.undoEdit(next.undo) },
          command,
        );
      },
    });
  } catch {
    return "Não foi possível salvar a seleção.";
  }
}
