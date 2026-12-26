"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { BuildConfirmationRequest } from "./use-build-panel-editing";
type ConfirmationDetails = Pick<
  BuildConfirmationRequest,
  | "operation"
  | "build"
  | "proposedBuild"
  | "previous"
  | "proposed"
  | "impact"
  | "count"
  | "unavailable"
  | "labels"
>;
type BuildPanelConfirmationProps = {
  request: ConfirmationDetails;
  refreshing?: boolean;
  busy: boolean;
  onDecide: (decision: "confirm" | "cancel") => void;
};
export function BuildPanelConfirmation({
  request,
  refreshing,
  busy,
  onDecide,
}: BuildPanelConfirmationProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const { count, impact, operation } = request;
  const clearing = operation === "clear";
  const [heading, action] = confirmationText(operation);
  useEffect(() => {
    title.current?.focus();
  }, [request]);

  return (
    <section
      className="space-y-gutter-sm"
      aria-label="Confirmação da alteração"
    >
      <h3 ref={title} tabIndex={-1} className="text-title-md">
        {heading}
      </h3>
      {clearing ? (
        <p>
          Remover {count} {count === 1 ? "modelo" : "modelos"} da Minha Build.
        </p>
      ) : (
        <ChangeDetails request={request} />
      )}
      {request.unavailable && (
        <p role="alert">
          {request.unavailable} Cancele e tente novamente para reconferir.
        </p>
      )}
      {refreshing ? (
        <p role="status">Atualizando a montagem…</p>
      ) : (
        <ImpactDetails impact={impact} />
      )}
      <div className="flex flex-wrap gap-gutter-xs">
        <Button
          tone="neutral"
          disabled={busy}
          onClick={() => onDecide("cancel")}
        >
          Cancelar
        </Button>
        <Button
          tone={clearing ? "danger" : "primary"}
          disabled={busy}
          aria-disabled={refreshing || busy}
          onClick={() => {
            if (!refreshing) onDecide("confirm");
          }}
        >
          {action}
        </Button>
      </div>
    </section>
  );
}
function ChangeDetails({ request }: { request: ConfirmationDetails }) {
  const { operation, build, proposedBuild, labels } = request;
  if (operation === "budget") {
    const budget = proposedBuild.budgetCents;
    return (
      <p>
        {budget === undefined
          ? "Remover o teto do PC?"
          : `Definir o teto em ${formatBrlFromCents(budget)}?`}
      </p>
    );
  }
  if (operation !== "restore") return <p>{describeChange(request)}</p>;
  function differences(before: typeof build, after: typeof build) {
    return before.items
      .filter(
        (row) =>
          row.kind === "component" &&
          !after.items.some(
            (other) =>
              row.modelId === other.modelId &&
              row.quantity === other.quantity &&
              row.mode === other.mode,
          ),
      )
      .map((row) => {
        const name = modelLabel(labels, row.modelId);
        return `${row.quantity} × ${name}${row.mode === "reuse" ? " (Já possuo)" : ""}`;
      })
      .join(", ");
  }
  const removed = differences(build, proposedBuild);
  const added = differences(proposedBuild, build);
  return (
    <>
      {removed && <p>Saem da montagem · {removed}</p>}
      {added && <p>Entram na montagem · {added}</p>}
      {!added && !removed && (
        <p>As peças e quantidades permanecem as mesmas.</p>
      )}
      <p>Periféricos e acessórios serão preservados.</p>
    </>
  );
}
function ImpactDetails({
  impact,
}: {
  impact: BuildConfirmationRequest["impact"];
}) {
  return (
    <>
      {impact.totalCents !== undefined && (
        <p>Total estimado: {formatBrlFromCents(impact.totalCents)}</p>
      )}
      {impact.subtotalCents !== undefined && (
        <p>Subtotal conhecido: {formatBrlFromCents(impact.subtotalCents)}</p>
      )}
      {impact.differenceCents !== undefined && (
        <p>Diferença estimada: {formatBrlFromCents(impact.differenceCents)}</p>
      )}
      {impact.balanceCents !== undefined && (
        <p>
          {impact.pc?.status === "subtotal" ? "Saldo parcial" : "Saldo"} em
          relação ao teto: {formatBrlFromCents(impact.balanceCents)}
        </p>
      )}
      {!!impact.pc?.pending && (
        <p>Preços pendentes no PC · {impact.pc.pending}</p>
      )}
      {impact.compatibility === "conflict" && (
        <p>{impact.conflicts.join(" · ")}</p>
      )}
    </>
  );
}
function confirmationText(operation: ConfirmationDetails["operation"]) {
  switch (operation) {
    case "clear":
      return ["Limpar a montagem?", "Confirmar limpeza"];
    case "restore":
      return ["Restaurar configuração recomendada?", "Confirmar restauração"];
    case "budget":
      return ["Alterar o teto do PC?", "Confirmar teto"];
    case "quantity":
      return ["Alterar a quantidade?", "Confirmar quantidade"];
    default:
      return ["Confirmar alteração?", "Confirmar alteração"];
  }
}
function describeChange({
  operation,
  previous,
  proposed,
  labels,
}: ConfirmationDetails) {
  function name(id: string) {
    return modelLabel(labels, id);
  }
  function describe(item: NonNullable<ConfirmationDetails["proposed"]>) {
    return item.quantity > 1
      ? `${item.quantity} × ${name(item.modelId)}`
      : name(item.modelId);
  }
  if (operation === "mode" && proposed)
    return proposed.mode === "reuse"
      ? `Marcar ${describe(proposed)} como Já possuo?`
      : `Voltar a comprar ${describe(proposed)}?`;
  if (previous && proposed) {
    if (previous.modelId === proposed.modelId)
      return `${name(previous.modelId)} · Quantidade de ${previous.quantity} para ${proposed.quantity}.`;
    return `Trocar ${describe(previous)} por ${describe(proposed)}?`;
  }
  if (previous) return `Remover ${name(previous.modelId)}?`;
  if (proposed) return `Adicionar ${describe(proposed)}?`;
}
function modelLabel(labels: ConfirmationDetails["labels"], id: string) {
  return (
    labels?.find((model) => model.id === id)?.name ?? "Modelo sem identificação"
  );
}
