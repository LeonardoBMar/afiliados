"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { changes, feedback } from "@/components/catalog/exit-feedback";
import { offerActivation } from "@/components/catalog/offer-activation";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { Button } from "@/components/ui/button";
import {
  detailScenarioSchema,
  reviewedScenario,
} from "@/features/catalog/detail-scenario";
import { cycleDialogFocus, focusWithinViewport } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { productUrl } from "@/lib/product-navigation";
import { useWorkbenchExit } from "./use-workbench-exit";
import { conflictDescriptions } from "./workbench-diagnosis";
import type { BuildSnapshot } from "./local-store";
import type { WorkbenchEditor } from "./use-workbench-editor";
import type { WorkbenchExitChoice } from "./use-workbench-exit";
import type { Diagnosis } from "./workbench-diagnosis";
type Line = Extract<
  BuildSnapshot["prices"],
  { status: "available" }
>["items"][number];
type Offer = NonNullable<Line["offer"]>;
type OtherOffersProps = {
  line: Line;
  editor: WorkbenchEditor;
  report?: Diagnosis;
};
type PurchaseProps = {
  line: Line;
  offer: Offer;
  report?: Diagnosis;
  busy: boolean;
};
type ReviewProps = {
  line: Line;
  offer: Offer;
  report: Diagnosis;
  onClose: () => void;
};
type TermsProps = { offer: Omit<Offer, "selection">; quantity: number };
type ExitFeedbackProps = {
  state: ReturnType<typeof useWorkbenchExit>["state"];
  choice: WorkbenchExitChoice;
};
export function OtherOffers({ line, editor, report }: OtherOffersProps) {
  const { modelId, alternatives } = line;
  const reset = line.mode === "buy" && line.offerId && line.reference;
  if (!alternatives.length && !reset) return null;
  function select(id: string | null, trigger: HTMLButtonElement) {
    editor.onEdit({ type: "offer", modelId, offerId: id }, { trigger });
  }
  return (
    <tr className="block md:table-row">
      <td colSpan={6} className="block px-4 pb-2 md:table-cell">
        {reset && (
          <Button
            tone="neutral"
            size="sm"
            disabled={editor.busy}
            onClick={(event) => select(null, event.currentTarget)}
          >
            {line.offer?.id === reset.id
              ? "Remover preferência de loja"
              : "Voltar ao menor preço"}
          </Button>
        )}
        {alternatives.length > 0 && (
          <details>
            <summary className="cursor-pointer py-3 text-label-md text-info">
              Outras ofertas ({alternatives.length})
              <span className="sr-only"> para {line.name}</span>
            </summary>
            <ul className="divide-y divide-outline-variant rounded-lg bg-surface-container px-4">
              {alternatives.map((offer) => (
                <li
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <Terms quantity={line.quantity} offer={offer} />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      tone="neutral"
                      size="sm"
                      disabled={editor.busy}
                      onClick={(event) => select(offer.id, event.currentTarget)}
                    >
                      Usar este preço
                    </Button>
                    <Purchase
                      line={line}
                      offer={offer}
                      report={report}
                      busy={editor.busy}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </td>
    </tr>
  );
}
export function Purchase({ line, offer, report, busy }: PurchaseProps) {
  const [trigger, setTrigger] = useState<HTMLButtonElement>();
  return (
    <>
      <button
        type="button"
        disabled={busy || !report}
        aria-haspopup="dialog"
        className="min-h-10 rounded-control bg-success px-4 text-label-lg text-on-success disabled:bg-disabled disabled:text-on-disabled"
        onClick={(event) => setTrigger(event.currentTarget)}
      >
        Comprar
        <span className="sr-only">
          {" "}
          {line.name} em {offer.store} de {offer.seller}
        </span>
      </button>
      {trigger && report && (
        <Review
          line={line}
          offer={offer}
          report={report}
          onClose={() => {
            setTrigger(undefined);
            focusWithinViewport(trigger);
          }}
        />
      )}
    </>
  );
}
function Review({ line, offer, report, onClose }: ReviewProps) {
  const { state, confirm, cancel } = useWorkbenchExit();
  const id = useId();
  const { modelId, quantity } = line;
  const conflicts = conflictDescriptions(report, modelId);
  const scenario = detailScenarioSchema.safeParse(
    new URLSearchParams(window.location.search).get("cenario"),
  ).data;
  const choice = {
    modelId,
    quantity,
    offerId: offer.id,
    selection: offer.selection,
    scenario,
  };
  const status = state?.status;
  const retry = status === "failed" || status === "blocked";
  const stopped =
    status === "changed" || status === "unavailable" || status === "opened";
  const label = conflicts.length
    ? "Comprar mesmo com conflito"
    : "Confirmar compra simulada";
  return (
    <dialog
      ref={showReview}
      onKeyDown={cycleDialogFocus}
      onCancel={cancel}
      onClose={onClose}
      aria-labelledby={id}
      className="fixed inset-0 m-auto max-h-dvh w-11/12 max-w-md space-y-4 overflow-y-auto rounded-lg bg-surface-container p-5 text-left text-on-surface backdrop:bg-surface/70"
    >
      <Button
        tone="neutral"
        size="sm"
        onClick={(event) => {
          cancel();
          event.currentTarget.closest("dialog")?.close();
        }}
      >
        Fechar
      </Button>
      <h2 id={id} className="text-title-lg">
        Compra simulada · {line.name}
      </h2>
      <p className="text-body-sm">
        A conferência vale só para esta peça. Ela não garante a compatibilidade
        da montagem.
      </p>
      {conflicts.length > 0 && (
        <div className="text-body-sm text-error-text">
          <strong>Conflito com a montagem</strong>
          {conflicts.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}
      <Terms offer={offer} quantity={quantity} />
      <div role="status">
        <ExitFeedback state={state} choice={choice} />
      </div>
      {!stopped && (
        <Button
          aria-disabled={status === "pending"}
          {...offerActivation(() => void confirm(choice, retry))}
        >
          {retry ? "Conferir novamente" : label}
        </Button>
      )}
    </dialog>
  );
}
function Terms({ offer, quantity }: TermsProps) {
  const id = useId();
  return (
    <div className="text-body-sm wrap-anywhere">
      <strong>
        {offer.store} · {quantity} un. · {formatBrlFromCents(offer.pixCents)} no
        PIX
      </strong>
      <p>Frete não incluído.</p>
      <OfferParties id={id} offer={offer} showDirectSale />
      <OfferDisclosure id={id} offer={offer} />
    </div>
  );
}
function ExitFeedback({ state, choice }: ExitFeedbackProps) {
  if (!state) return null;
  if (state.status === "unavailable")
    return "Oferta vencida ou indisponível para esta quantidade. Escolha outra oferta.";
  if (state.status !== "changed") return feedback[state.status];
  const { scenario, modelId, quantity } = choice;
  return (
    <>
      <strong>{changes[state.reason]} Saída interrompida.</strong>
      <Terms offer={state.offer} quantity={quantity} />
      <Link
        className="underline"
        href={productUrl(modelId, reviewedScenario(scenario))}
      >
        Rever as ofertas do produto
      </Link>
    </>
  );
}
function showReview(node: HTMLDialogElement | null) {
  if (node && !node.open) node.showModal();
}
