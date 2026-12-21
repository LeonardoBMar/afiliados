"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { readDevelopmentBuildImpact } from "./actions";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
import { sameSnapshot } from "./coordination";
import { useBuildDemoEdits } from "./development-build";
import { planSelection } from "./part-selection";
import type { BuildSnapshot } from "./local-store";
import type { Choice } from "./part-selection";
import type { Build } from "./schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";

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
  cancel: () => void;
  complete: (next: Build) => void;
};
type Quote = Awaited<ReturnType<typeof readDevelopmentBuildImpact>>;
type Request =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; quote: Quote };
type ReferenceCostProps = { snapshot: BuildSnapshot };
export function ReferenceCost({ snapshot }: ReferenceCostProps) {
  const { build, prices } = snapshot;
  const pc = prices.status === "available" ? prices.pc : undefined;
  const known = pc?.knownCents ?? 0;
  return (
    <p className="font-mono text-mono-sm tabular-nums">
      Custo conhecido do PC · {formatBrlFromCents(known)}{" "}
      {pc?.pending ? "· Preço pendente" : ""} ·{" "}
      {build.budgetCents === undefined
        ? "Orçamento não informado"
        : `Saldo sobre o custo conhecido · ${formatBrlFromCents(build.budgetCents - known)}`}
    </p>
  );
}

export function SelectionReview(props: SelectionReviewProps) {
  const { snapshot, choice, assessment, cancel } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const [review] = useState(() =>
    planSelection(
      snapshot.build,
      choice,
      (id) =>
        snapshot.prices.status === "available"
          ? snapshot.prices.items.find((item) => item.modelId === id)?.position
          : undefined,
      assessment,
    ),
  );
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Revisar seleção"
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      className="fixed inset-0 m-auto max-h-dvh w-full max-w-md overflow-auto rounded-lg bg-surface-container p-5 text-on-surface"
    >
      {review.status === "confirmation" ? (
        <ConfirmSelection {...props} review={review} />
      ) : (
        <>
          <p role="status">
            {review.status === "existing" || review.status === "unchanged"
              ? "Este modelo já está na montagem."
              : "Confira a posição e a quantidade."}
          </p>
          <Button onClick={cancel}>Voltar</Button>
        </>
      )}
    </dialog>
  );
}
function ConfirmSelection({
  review,
  temporary,
  complete,
  cancel,
  valid,
}: SelectionReviewProps & { review: Review }) {
  const store = useBuildDemoEdits();
  const request = useQuote(review);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  if (request.status !== "ready" || error)
    return (
      <>
        <p role="status">
          {error ||
            (request.status === "loading"
              ? "Conferindo a troca…"
              : "Não foi possível conferir os preços.")}
        </p>
        <Button onClick={cancel}>Voltar</Button>
      </>
    );
  const { quote } = request;
  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      if (!valid()) throw new Error();
      const next = review.decide(review.build, "confirm");
      if (next.status !== "applied") throw new Error();
      if (!temporary) {
        const active = store?.getStore();
        if (!active || !sameSnapshot(active.getSnapshot().build, review.build))
          throw new Error();
        const result = await active.save(next.build, review.build);
        if (result.status !== "applied") throw new Error();
      }
      complete(next.build);
    } catch {
      setError(
        "A seleção expirou ou a montagem mudou. Confira antes de repetir.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {quote.impact.differenceCents === undefined && <p>Diferença pendente</p>}
      {quote.impact.totalCents === undefined && <p>Total pendente</p>}
      <BuildPanelConfirmation
        busy={busy}
        request={{
          ...review,
          labels: quote.labels,
          impact: { ...quote.impact, ...review.impact },
        }}
        onDecide={(decision) => {
          if (decision === "cancel") cancel();
          else void confirm();
        }}
      />
    </>
  );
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
      if (!controller.signal.aborted) void load();
    });
    return () => controller.abort();
  }, [review]);
  return request;
}
