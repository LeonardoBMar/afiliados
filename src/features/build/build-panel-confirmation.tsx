"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { BuildConfirmationRequest } from "./use-build-panel-editing";
type ConfirmationDetails = Pick<
  BuildConfirmationRequest,
  "previous" | "proposed" | "impact" | "count" | "labels"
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
  const { count, impact, previous, proposed } = request;
  const clearing = !previous && !proposed;
  useEffect(() => {
    title.current?.focus();
  }, [request]);

  return (
    <section
      className="space-y-gutter-sm"
      aria-label="Confirmação da alteração"
    >
      <h3 ref={title} tabIndex={-1} className="text-title-md">
        {clearing ? "Limpar a montagem?" : "Confirmar alteração?"}
      </h3>
      {clearing ? (
        <p>
          Remover {count} {count === 1 ? "modelo" : "modelos"} da Minha Build.
        </p>
      ) : (
        <p>{describeChange(request)}</p>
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
          {clearing ? "Confirmar limpeza" : "Confirmar alteração"}
        </Button>
      </div>
    </section>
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
          Saldo em relação ao teto: {formatBrlFromCents(impact.balanceCents)}
        </p>
      )}
      {impact.compatibility === "conflict" && (
        <p>{impact.conflicts.join(" · ")}</p>
      )}
    </>
  );
}
function describeChange({ previous, proposed, labels }: ConfirmationDetails) {
  function name(id: string) {
    return labels?.find((model) => model.id === id)?.name ?? id;
  }
  function describe(item: NonNullable<ConfirmationDetails["proposed"]>) {
    return item.quantity > 1
      ? `${item.quantity} × ${name(item.modelId)}`
      : name(item.modelId);
  }
  if (previous && proposed) {
    if (previous.modelId === proposed.modelId)
      return `${name(previous.modelId)} · Quantidade de ${previous.quantity} para ${proposed.quantity}.`;
    return `Trocar ${describe(previous)} por ${describe(proposed)}?`;
  }
  if (previous) return `Remover ${name(previous.modelId)}?`;
  if (proposed) return `Adicionar ${describe(proposed)}?`;
}
